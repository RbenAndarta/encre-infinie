/**
 * PARCOURS — onglet « jour » du pupitre (les six tranches du 22 août,
 * docs/tests-2026-08-22.md). Joué à la place de Reda sur le Chrome headless :
 * gestes CDP de confiance, pilotage par les VRAIS contrôles, oracles sur le
 * DOCUMENT (`window.__encre`) et le DOM des contrôles, captures regardées.
 *
 * Techniques reprises des bancs voisins : `banc-drag-rangees.mjs` (J1/J2),
 * `banc-import-panneaux.mjs` (J3/J4 — fabrication d'un `.encre` patché),
 * `banc-persistance-profonde.mjs` §4-5 (J5/J6/J7 — verrou Web Locks, `?ro=1`),
 * `banc-uni-sous-loupe.mjs` (J9 — montage B54).
 *
 * J5/J6/J7 se jouent SANS `?seed=` (avec, le verrou n'est jamais pris) — mais
 * dans le contexte Playwright, dont l'IndexedDB est VIERGE et ÉPHÉMÈRE : le
 * document de Reda (profil Chrome) n'est jamais touché. Le « second onglet »
 * est une seconde page du même contexte (même origine, même IndexedDB, mêmes
 * Web Locks).
 */

import zlib from 'node:zlib'

export const ONGLET = 'jour'

const ENCRE = '#1c1c1e'
const ROUGE = '#e04a3f'
const TOL = 1.5

/* ───────────────────────────── outillage commun ───────────────────────────── */

const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
}

const presser = (cdp, x, y) =>
  cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' })
const bouger = (cdp, x, y) =>
  cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1, pointerType: 'mouse' })
const relacher = (cdp, x, y) =>
  cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' })
const molette = (cdp, x, y, dx, dy) =>
  cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: dx, deltaY: dy, pointerType: 'mouse' })

/** Centre d'un élément du DOM, en px de viewport — ou `null`. */
const centre = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el === null) return null
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) return null
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }, sel)

/** Un clic « humain » (pointerdown + up, souris) sur un contrôle. */
async function clic(ctx, sel) {
  const c = await centre(ctx.page, sel)
  if (c === null) throw new Error(`clic : ${sel} absent ou invisible`)
  await presser(ctx.cdp, c.x, c.y)
  await relacher(ctx.cdp, c.x, c.y)
  await ctx.harnais.frame(ctx.page, 2)
}

/** L'état du panneau des repères, tel que l'écran le montre.
 *
 * TP2 (bloc 7) : le panneau est retiré, la liste des repères EST la pellicule
 * — mêmes champs, lus sur ses cartes (`tp2: true`) : une « rangée » est une
 * carte (son centre pour la viser), le fantôme et le trait de dépôt sont ceux
 * du glisser de la bande, l'étage et l'échelle se lisent dans le survol de la
 * carte (TP1 : plus de badge ni de chiffre sur elle). */
const panneau = (page) =>
  page.evaluate(() => {
    const p = document.getElementById('reperes')
    if (p === null) {
      const d = document.getElementById('pel-defile')
      if (d === null) return null
      const r = d.getBoundingClientRect()
      const g = document.querySelector('#pel-fantome .pel-carte')
      const t = document.getElementById('pel-depot')
      const rangees = [...d.querySelectorAll('.pel-carte[data-id]')].map((c, i) => {
        const b = c.getBoundingClientRect()
        const et = /étage (\d+|inconnu)/.exec(c.title)
        return {
          stack: i, id: Number(c.dataset.id), nom: c.querySelector('.pel-nom')?.textContent ?? '',
          top: b.top, bottom: b.bottom, h: b.height, left: b.left, w: b.width, nomX: b.left + b.width / 2,
          etage: et === null ? null : (et[1] === 'inconnu' ? 'é?' : `é${et[1]}`),
          zoom: c.title.split(' · ')[1] ?? null,
        }
      })
      return {
        tp2: true,
        ouvert: document.getElementById('pellicule').classList.contains('ouvert'),
        rect: { x: r.left, y: r.top, w: r.width, h: r.height },
        scrollLeft: d.scrollLeft, scrollWidth: d.scrollWidth, clientWidth: d.clientWidth,
        ghost: g === null ? null : { left: g.getBoundingClientRect().left, top: g.getBoundingClientRect().top },
        trait: t === null || t.hidden ? null : { left: t.getBoundingClientRect().left },
        glisse: d.querySelectorAll('.glisse').length,
        nbGhost: document.querySelectorAll('#pel-fantome').length,
        nbGap: document.querySelectorAll('#pel-depot').length,
        rangees,
        ordre: rangees.map((x) => x.nom),
        entetes: [...d.querySelectorAll('.pel-dossier-titre')].map((e) => e.textContent.replace(/^[▾▸] /, '')),
        doc: window.__encre.reperes().reperes.map((x) => x.nom),
      }
    }
    const r = p.getBoundingClientRect()
    const g = p.querySelector('.drag-ghost')
    const gap = p.querySelector('.drop-gap')
    const rangees = [...p.querySelectorAll('#rep-liste .rep-rangee[data-stack]')].map((e) => {
      const b = e.getBoundingClientRect()
      const n = e.querySelector('.rep-nom')
      const nb = n === null ? b : n.getBoundingClientRect()
      return {
        stack: Number(e.dataset.stack), nom: n?.textContent ?? '',
        top: b.top, bottom: b.bottom, h: b.height, nomX: nb.left + Math.min(20, nb.width / 2),
        etage: e.querySelector('.rep-etage')?.textContent ?? null,
        zoom: e.querySelector('.rep-zoom')?.textContent ?? null,
      }
    })
    let avantGap = null
    if (gap !== null) {
      avantGap = 0
      for (const e of p.querySelectorAll('#rep-liste > *')) {
        if (e === gap) break
        if (e.dataset.stack !== undefined && !e.classList.contains('glisse')) avantGap++
      }
    }
    return {
      ouvert: p.classList.contains('ouvert'),
      rect: { x: r.left, y: r.top, w: r.width, h: r.height },
      scrollTop: p.scrollTop, scrollHeight: p.scrollHeight, clientHeight: p.clientHeight,
      ghost: g === null ? null : { top: g.getBoundingClientRect().top },
      gap: gap === null ? null : { top: gap.getBoundingClientRect().top, avant: avantGap },
      glisse: p.querySelectorAll('.glisse').length,
      nbGhost: p.querySelectorAll('.drag-ghost').length,
      nbGap: p.querySelectorAll('.drop-gap').length,
      rangees,
      ordre: rangees.map((x) => x.nom),
      entetes: [...p.querySelectorAll('#rep-liste .rep-dossier .rep-nom')].map((e) => e.textContent),
      doc: window.__encre.reperes().reperes.map((r) => r.nom),
    }
  })

async function ouvrirReperes(ctx) {
  const e = await panneau(ctx.page)
  if (e !== null && e.ouvert) return e
  // TP1 : l'icône ouvre la PELLICULE (la retaper la FERMERAIT : elle survit à
  // l'ouverture d'un autre panneau) ; le panneau s'ouvre par son ⚙. Sans
  // pellicule (base), l'icône ouvre le panneau, comme avant.
  const pellicule = await ctx.page.evaluate(() => {
    const p = document.getElementById('pellicule')
    return p === null ? null : p.classList.contains('ouvert')
  })
  if (pellicule !== true) await clic(ctx, '#btn-reperes')
  // TP2 : pas de ⚙ — la pellicule EST la liste.
  if (pellicule !== null && (await centre(ctx.page, '#pel-gerer')) !== null) await clic(ctx, '#pel-gerer')
  return panneau(ctx.page)
}

/** Sème des repères par le vrai bouton « ＋ » jusqu'à ce que le panneau déborde
 * (TP2 : le « + » de la pellicule, jusqu'à ce que la BANDE déborde). */
async function semer(ctx, min = 15, max = 40, deborder = true) {
  let e = await ouvrirReperes(ctx)
  let n = 0
  const deborde = (x) => (x.tp2 ? x.scrollWidth > x.clientWidth + 120 : x.scrollHeight > x.clientHeight + 120)
  while (n < max && (n < min || (deborder && !deborde(e)))) {
    await ctx.page.click(e.tp2 ? '#pel-ajouter' : '#rep-ajouter')
    n++
    e = await panneau(ctx.page)
  }
  await ctx.harnais.frame(ctx.page, 2)
  return { n, e: await panneau(ctx.page) }
}

/** Une rangée entièrement visible, à distance des bords, d'index ≥ `minStack`. */
const rangeeSaisissable = (e, minStack = 0) =>
  // `+ 140` (G20, 2026-09-02) : depuis que lâcher HORS du panneau ANNULE, le geste de −100 px
  // doit rester dans la liste — on prend une rangée plus basse, les 7 étapes sont conservées.
  e.rangees.find((r) => r.stack >= minStack && r.top > e.rect.y + 140 && r.bottom < e.rect.y + e.rect.h - 120) ?? null

/** TP2 : une carte de la bande ENTIÈREMENT visible, loin des bords qui la font
 * défiler, d'index ≥ `min`. */
const carteSaisissable = (e, min = 0) =>
  e.rangees.find((c) => c.stack >= min && c.left >= e.rect.x + 60 && c.left + c.w <= e.rect.x + e.rect.w - 60) ?? null

/** TP2 : l'appui long qui SOULÈVE une carte (tenu 650 ms réelles, puis un
 * premier mouvement) — le pendant de « presser puis bouger » d'une rangée. */
async function soulever(ctx, c, dx = 40) {
  await presser(ctx.cdp, c.nomX, c.top + c.h / 2)
  await dodo(ctx.page, 650)
  await bouger(ctx.cdp, c.nomX + dx, c.top + c.h / 2)
  await ctx.harnais.frame(ctx.page, 1)
}

/** TP2 : le repère que le trait de dépôt annonce (la 1re carte non soulevée à
 * sa droite), ou `null` (fin de bande). */
const annonceBande = (page) => page.evaluate(() => {
  const t = document.getElementById('pel-depot')
  if (t === null || t.hidden) return undefined
  const x = t.getBoundingClientRect().left
  const c = [...document.querySelectorAll('#pel-defile .pel-carte[data-id]:not(.glisse)')].find((e) => e.getBoundingClientRect().left >= x - 1)
  return c === undefined ? null : c.querySelector('.pel-nom')?.textContent ?? null
})

const docReperes = (page) =>
  page.evaluate(() =>
    window.__encre.reperes().reperes.map((r) => `${r.nom}${r.dossierId === undefined ? '' : '@' + r.dossierId}`))

const arr = (v) => Math.round(v * 10) / 10

/** Attend que la caméra ait CONVERGÉ (pose = cible) — par sondage, jamais par
 * un délai fixe : neuf agents se partagent la machine, et l'interpolation
 * court par frame. Rend la pose finale et le temps attendu. */
async function converger(page, maxMs = 8000) {
  const t0 = Date.now()
  let stable = 0, p = null
  while (Date.now() - t0 < maxMs) {
    // Un VOL entre repères (A36) pose sa cible égale à sa pose à chaque frame :
    // « pose = cible » n'est l'arrivée qu'une fois le vol fini.
    p = await page.evaluate(() => ({ ...window.__encre.camera.poseLocale(), vol: typeof window.__encre.vol === 'function' && window.__encre.vol().actif }))
    if (!p.vol && p.x === p.tx && p.y === p.ty && p.z === p.tz) { if (++stable >= 2) break } else stable = 0
    await dodo(page, 100)
  }
  return { ...p, ms: Date.now() - t0 }
}

/**
 * Fabrique un `.encre` à partir de l'export réel du document courant, en
 * patchant son manifeste (noms discernables, un dossier peuplé, une caméra
 * distincte) — le format se décrit dans `src/encre.ts` (gzip · ENCREDOC ·
 * uint32LE · JSON paddé aux espaces). Rend `{ buffer, manifeste }`.
 */
async function fabriquerEncre(page, prefixe, camera) {
  const b64 = await page.evaluate(async () => {
    const r = await window.__encre.encreExporter(false)
    return r.ok ? window.__encre.encreOctets() : null
  })
  if (b64 === null) return null
  const brut = zlib.gunzipSync(Buffer.from(b64, 'base64'))
  const magie = brut.subarray(0, 8).toString('latin1')
  const lon = brut.readUInt32LE(8)
  const man = JSON.parse(brut.subarray(12, 12 + lon).toString('utf8'))
  if (magie !== 'ENCREDOC' || !Array.isArray(man.bookmarks?.reperes)) return null
  man.bookmarks.dossiers = [{ id: 900, nom: `Dossier ${prefixe}`, replie: false }]
  // Noms ET positions discernables : les repères du document abandonné sont
  // tous à (0, 0) ×1 — un clic « vers le bon repère » ne se prouverait pas.
  man.bookmarks.reperes.forEach((r, i) => {
    r.nom = `${prefixe}${String.fromCharCode(65 + i)}`
    r.x = 5000 + 111 * i
    r.y = -4000 + 77 * i
    r.zoom = 1.5
  })
  if (man.bookmarks.reperes.length > 2) {
    man.bookmarks.reperes[1].dossierId = 900
    man.bookmarks.reperes[2].dossierId = 900
  }
  man.bookmarks.nextId = 1000
  man.camera = camera
  const nj = Buffer.from(JSON.stringify(man), 'utf8')
  const pad = (4 - (nj.length % 4)) % 4
  const ent = Buffer.alloc(12)
  ent.write('ENCREDOC', 0, 'latin1')
  ent.writeUInt32LE(nj.length + pad, 8)
  const pts = brut.subarray(12 + lon + ((4 - (lon % 4)) % 4))
  return { buffer: zlib.gzipSync(Buffer.concat([ent, nj, Buffer.alloc(pad, 0x20), pts])), manifeste: man }
}

/** Import par le VRAI champ de fichier du panneau Actions (`#exp-fichier`) :
 * c'est l'événement `change` qu'écoute main.ts, comme après le sélecteur. */
async function importerParFichier(ctx, buffer, nom = 'importe.encre') {
  await ctx.page.setInputFiles('#exp-fichier', { name: nom, mimeType: 'application/octet-stream', buffer })
  await dodo(ctx.page, 400)
  await ctx.harnais.frame(ctx.page, 3)
}

const ecriture = (page) => page.evaluate(() => window.__encre.ecriture())
const bandeau = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('sans-sauvegarde')
    return { visible: el !== null && el.hidden === false, texte: document.getElementById('sans-sauvegarde-texte')?.textContent ?? '' }
  })
const toastTexte = (page) => page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
const nbTraits = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
const nomBase = (page) => page.evaluate(() => window.__encre.galerieDoc().base)
const flush = async (page) => {
  await page.evaluate(async () => { await window.__encre.flushEcritures() })
  await dodo(page, 150)
}
/** Empreinte de la base IndexedDB (traits + meta) — deux lectures d'une base
 * inchangée rendent la même chaîne. */
const baseBrute = (page, nom) =>
  page.evaluate(async (base) => {
    const db = await new Promise((res, rej) => {
      const rq = indexedDB.open(base)
      rq.onsuccess = () => res(rq.result)
      rq.onerror = () => rej(rq.error)
    })
    const lire = (store) =>
      new Promise((res, rej) => {
        const tx = db.transaction(store, 'readonly')
        const v = tx.objectStore(store).getAll()
        const k = tx.objectStore(store).getAllKeys()
        tx.oncomplete = () => res({ valeurs: v.result, clefs: k.result })
        tx.onerror = () => rej(tx.error)
      })
    const strokes = await lire('strokes')
    const meta = await lire('meta')
    db.close()
    const traits = strokes.valeurs.map((s) => ({ id: s.id, deleted: s.deleted === true, ox: s.ox, oy: s.oy, n: s.points?.length ?? 0 }))
    const metaObj = {}
    for (let i = 0; i < meta.clefs.length; i++) metaObj[String(meta.clefs[i])] = meta.valeurs[i]
    return { vivants: traits.filter((t) => !t.deleted).length, empreinte: JSON.stringify({ traits, meta: metaObj }) }
  }, nom)

/** Ouvre une SECONDE page du même contexte (même origine, même IndexedDB,
 * mêmes Web Locks) et attend l'app. */
async function secondePage(ctx, query) {
  const p = await ctx.page.context().newPage()
  const erreurs = []
  p.on('pageerror', (e) => erreurs.push(String(e)))
  await p.goto(ctx.base + query, { waitUntil: 'load' })
  await p.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  await dodo(p, 600)
  const cdp = await ctx.page.context().newCDPSession(p)
  return { page: p, cdp, erreurs }
}

async function rechargerVers(page, url) {
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  await dodo(page, 600)
}

/** Un point du canvas LIBRE (aucun panneau dessus), parmi des candidats. */
async function pointLibre(ctx, candidats) {
  for (const [x, y] of candidats) {
    if ((await ctx.pilote.obstacle(ctx.page, [[x, y]])) === null) return { x, y }
  }
  return null
}

/** Choisit une couleur par le VRAI panneau (swatch de la palette). */
async function choisirCouleur(page, hex) {
  await page.click('#btn-couleur')
  await dodo(page, 200)
  const onglet = page.locator('button[title="Onglet Palettes"]')
  if ((await onglet.count()) > 0) { await onglet.first().click(); await dodo(page, 200) }
  const sw = page.locator(`.cc-swatch[title*="${hex}"]`)
  if ((await sw.count()) === 0) { await page.keyboard.press('Escape'); return false }
  await sw.first().click()
  await dodo(page, 200)
  await page.keyboard.press('Escape')
  await dodo(page, 160)
  return true
}

/** Pixels d'une teinte dans l'EXPORT PNG de la vue (sonde `exportPixel`). */
const pxExport = (page, hex) =>
  page.evaluate(async (h) => {
    const E = window.__encre
    const r = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!r.ok) return -1
    const c = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
    let n = 0
    for (let y = 200; y < 600; y += 4) for (let x = 440; x < 1240; x += 4) {
      const q = E.exportPixel(x, y)
      if (q && Math.max(Math.abs(q[0] - c[0]), Math.abs(q[1] - c[1]), Math.abs(q[2] - c[2])) <= 40) n++
    }
    return n
  }, hex)

/** Pixels d'une teinte à l'ÉCRAN (capture Playwright, même fenêtre centrale). */
async function pxEcran(page, hex) {
  const buf = await page.screenshot({ type: 'png' })
  return page.evaluate(async ([b64, h]) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const cx = cv.getContext('2d', { willReadFrequently: true })
    cx.drawImage(img, 0, 0)
    const d = cx.getImageData(0, 0, cv.width, cv.height).data
    const c = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
    let n = 0
    const x0 = Math.floor(cv.width * 0.25), x1 = Math.floor(cv.width * 0.75)
    const y0 = Math.floor(cv.height * 0.25), y1 = Math.floor(cv.height * 0.75)
    for (let y = y0; y < y1; y += 4) for (let x = x0; x < x1; x += 4) {
      const k = (y * cv.width + x) * 4
      if (Math.max(Math.abs(d[k] - c[0]), Math.abs(d[k + 1] - c[1]), Math.abs(d[k + 2] - c[2])) <= 40) n++
    }
    return n
  }, [buf.toString('base64'), hex])
}

/**
 * J1 SUR TP2 — le même contrat, sur la BANDE : semée par son « + » jusqu'à
 * déborder, défilée à la molette, une carte soulevée à l'appui long et glissée
 * de côté en 7 étapes ; le fantôme sous la pointe (|gauche − (pointeur −
 * grabDX)| ≤ 1,5 px), le dépôt là où le trait l'annonçait, liste = document,
 * sortie propre ; et la contre-preuve du fantôme poussé de 30 px.
 */
async function jouerJ1Bande(ctx, n, e0) {
  const { page, cdp, j } = ctx
  j.note(`TP2 · semis : ${n} repères · bande ${e0.scrollWidth} px pour ${e0.clientWidth} px`)
  if (!j.cas('PRÉMISSE — bande ouverte et débordante', 'scrollWidth > clientWidth', `${e0.scrollWidth} / ${e0.clientWidth}`, e0.ouvert && e0.scrollWidth > e0.clientWidth)) return { verdict: 'KO', preuve: 'la scène ne se monte pas' }
  for (let i = 0; i < 3; i++) await molette(cdp, e0.rect.x + e0.rect.w / 2, e0.rect.y + e0.rect.h / 2, 0, 120)
  await ctx.harnais.frame(page, 2)
  await dodo(page, 150)
  const e1 = await panneau(page)
  if (!j.cas('PRÉMISSE — la molette a défilé la bande', 'scrollLeft > 0', `scrollLeft ${arr(e1.scrollLeft)}`, e1.scrollLeft > 0)) return { verdict: 'KO', preuve: 'la bande ne défile pas à la molette' }
  const cible = carteSaisissable(e1)
  if (cible === null) { j.cas('PRÉMISSE — une carte saisissable', 'une', 'aucune', false); return { verdict: 'KO', preuve: 'aucune carte visible à saisir' } }
  const x0 = cible.nomX
  const y = cible.top + cible.h / 2
  const grabDX = x0 - cible.left
  await presser(cdp, x0, y)
  await dodo(page, 650)
  let ecartMax = 0, dernierX = x0, dernier = null
  // La première étape DÉPASSE le seuil d'armement (8 px de tolérance de l'appui
  // long, contre 6 px au glisser des rangées) — comme le -8 d'avant dépassait le sien.
  for (const dx of [10, 20, 35, 50, 65, 80, 100]) {
    const px = x0 + dx
    await bouger(cdp, px, y)
    await ctx.harnais.frame(page, 1)
    const e = await panneau(page)
    dernier = e; dernierX = px
    if (e.ghost === null) { j.cas(`dx=${dx} — un fantôme existe`, 'un', 'aucun', false); continue }
    const ecart = e.ghost.left - (px - grabDX)
    ecartMax = Math.max(ecartMax, Math.abs(ecart))
    j.cas(`dx=${dx} — le fantôme est sous la pointe`, `écart ≤ ${TOL} px`, `écart ${arr(ecart)} px (scrollLeft ${arr(e.scrollLeft)})`, Math.abs(ecart) <= TOL)
    if (dx === 65) await ctx.capture('glisser')
  }
  const sabote = await page.evaluate(() => {
    const g = document.getElementById('pel-fantome')
    if (g === null) return null
    g.style.translate = '30px 0'
    const l = g.querySelector('.pel-carte').getBoundingClientRect().left
    g.style.translate = ''
    return l
  })
  j.cas('CONTRE-PREUVE — fantôme poussé de 30 px', `écart ≤ ${TOL}`, sabote === null ? 'aucun fantôme' : `écart ${arr(sabote - (dernierX - grabDX))}`, sabote !== null && Math.abs(sabote - (dernierX - grabDX)) <= TOL, { contrePreuve: true })
  const annonce = await annonceBande(page)
  await relacher(cdp, dernierX, y)
  await ctx.harnais.frame(page, 2)
  const apres = await panneau(page)
  const i = apres.doc.indexOf(cible.nom)
  const suivant = apres.doc[i + 1] ?? null
  j.cas('dépôt — la carte atterrit dans le DOCUMENT là où le trait l’annonçait', `avant « ${annonce} »`, `avant « ${suivant} »`, annonce !== undefined && suivant === annonce && dernier !== null)
  j.cas('dépôt — liste rendue = document', 'identiques', apres.ordre.join(',') === apres.doc.join(',') ? 'identiques' : 'DIFFÈRENT', apres.ordre.join(',') === apres.doc.join(','))
  j.cas('sortie propre après le lâché', '0 fantôme · 0 trait · 0 estompée', `${apres.nbGhost} · ${apres.nbGap} · ${apres.glisse}`, apres.nbGhost === 0 && apres.nbGap === 0 && apres.glisse === 0)
  await ctx.capture('apres-depot')
  return {
    verdict: 'OK',
    preuve: `TP2 · bande défilée de ${arr(e1.scrollLeft)} px, 7 étapes : écart max ${arr(ecartMax)} px ; « ${cible.nom} » déposée avant « ${suivant} », annoncé par le trait ; capture glisser : fantôme sous le curseur, trait de dépôt`,
    note: 'TP2 : le panneau est retiré, la liste est la pellicule. Non couvert : stylet Wacom, deux doigts.',
  }
}

/* ───────────────────────────────── J1 ───────────────────────────────── */

export const PARCOURS = {
  /** J1 — le fantôme reste sous la pointe dans un panneau DÉFILÉ (constat n°25).
   * Prouve : écart |haut du fantôme − (pointeur − grabDY)| ≤ 1,5 px sur 7 étapes,
   * dépôt là où le pointillé l'annonçait, liste propre après. Ne prouve pas :
   * stylet Wacom, deux doigts, le même geste dans Calques/Palettes. */
  J1: {
    mode: 'SCRIPTÉ', seed: 1, w: 1280, h: 800,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const { n, e: e0 } = await semer(ctx)
      if (e0.tp2) return jouerJ1Bande(ctx, n, e0)
      j.note(`semis : ${n} repères · contenu ${e0.scrollHeight} px pour ${e0.clientHeight} px`)
      if (!j.cas('PRÉMISSE — panneau ouvert et débordant', 'scrollHeight > clientHeight', `${e0.scrollHeight} / ${e0.clientHeight}`, e0.ouvert && e0.scrollHeight > e0.clientHeight)) return { verdict: 'KO', preuve: 'la scène ne se monte pas' }
      // Deux crans de molette DANS le panneau (défilement natif).
      for (let i = 0; i < 3; i++) await molette(cdp, e0.rect.x + e0.rect.w / 2, e0.rect.y + e0.rect.h / 2, 0, 120)
      await ctx.harnais.frame(page, 2)
      const e1 = await panneau(page)
      if (!j.cas('PRÉMISSE — la molette a défilé le panneau', 'scrollTop > 0', `scrollTop ${arr(e1.scrollTop)}`, e1.scrollTop > 0)) return { verdict: 'KO', preuve: 'le panneau ne défile pas à la molette' }
      const cible = rangeeSaisissable(e1)
      if (cible === null) { j.cas('PRÉMISSE — une rangée saisissable', 'une', 'aucune', false); return { verdict: 'KO', preuve: 'aucune rangée visible à saisir' } }
      const px = cible.nomX
      const y0 = cible.top + cible.h / 2
      const grabDY = y0 - cible.top
      await presser(cdp, px, y0)
      let ecartMax = 0, dernierY = y0, dernier = null
      for (const dy of [-8, -20, -35, -50, -65, -80, -100]) {
        const py = y0 + dy
        await bouger(cdp, px, py)
        await ctx.harnais.frame(page, 1)
        const e = await panneau(page)
        dernier = e; dernierY = py
        if (e.ghost === null) { j.cas(`dy=${dy} — un fantôme existe`, 'un', 'aucun', false); continue }
        const ecart = e.ghost.top - (py - grabDY)
        ecartMax = Math.max(ecartMax, Math.abs(ecart))
        j.cas(`dy=${dy} — le fantôme est sous la pointe`, `écart ≤ ${TOL} px`, `écart ${arr(ecart)} px (scrollTop ${arr(e.scrollTop)})`, Math.abs(ecart) <= TOL)
        if (dy === -65) await ctx.capture('glisser')
      }
      // Contre-preuve d'instrument : le fantôme poussé de 30 px doit être vu.
      const sabote = await page.evaluate(() => {
        const g = document.querySelector('#reperes .drag-ghost')
        if (g === null) return null
        g.style.top = `${parseFloat(g.style.top) + 30}px`
        return g.getBoundingClientRect().top
      })
      j.cas('CONTRE-PREUVE — fantôme poussé de 30 px', `écart ≤ ${TOL}`, sabote === null ? 'aucun fantôme' : `écart ${arr(sabote - (dernierY - grabDY))}`, sabote !== null && Math.abs(sabote - (dernierY - grabDY)) <= TOL, { contrePreuve: true })
      const annonce = dernier?.gap?.avant ?? null
      await relacher(cdp, px, dernierY)
      await ctx.harnais.frame(page, 2)
      const apres = await panneau(page)
      const arrivee = apres.doc.indexOf(cible.nom)
      j.cas('dépôt — la rangée atterrit dans le DOCUMENT là où le pointillé l’annonçait', `index ${annonce}`, `index ${arrivee}`, annonce !== null && arrivee === annonce)
      j.cas('dépôt — liste rendue = document', 'identiques', apres.ordre.join(',') === apres.doc.join(',') ? 'identiques' : 'DIFFÈRENT', apres.ordre.join(',') === apres.doc.join(','))
      j.cas('sortie propre après le lâché', '0 fantôme · 0 espace · 0 dimmée', `${apres.nbGhost} · ${apres.nbGap} · ${apres.glisse}`, apres.nbGhost === 0 && apres.nbGap === 0 && apres.glisse === 0)
      await ctx.capture('apres-depot')
      return {
        verdict: 'OK',
        preuve: `panneau défilé de ${arr(e1.scrollTop)} px, 7 étapes : écart max ${arr(ecartMax)} px ; « ${cible.nom} » déposée à l’index ${arrivee} annoncé par le pointillé ; capture glisser : fantôme sous le curseur, pointillé ouvert`,
        note: 'Non couvert : stylet Wacom, deux doigts, Calques/Palettes défilés.',
      }
    },
  },

  /* ───────────────────────────────── J2 ───────────────────────────────── */

  /** J2 — le geste interrompu : Échap, fermeture du panneau, relâché ailleurs,
   * Échap sur les calques. Prouve : rien à l'écran ET document inchangé dans
   * les 4 cas, plus une garde de non-vacuité (un glisser mené à terme déplace).
   * Ne prouve pas : stylet/multi-touch, bascule d'application bouton enfoncé. */
  J2: {
    mode: 'SCRIPTÉ', seed: 1, w: 1280, h: 800,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const { n } = await semer(ctx, 12, 20, false)
      j.note(`semis : ${n} repères`)
      const armer = async () => {
        const e = await ouvrirReperes(ctx)
        if (e.tp2) {
          // TP2 : la carte se soulève à l'appui long, puis glisse de côté.
          const c = carteSaisissable(e, 3)
          if (c === null) return null
          await soulever(ctx, c)
          return { x: c.nomX + 40, y: c.top + c.h / 2, nom: c.nom, stack: c.stack, pend: await panneau(page), tp2: true }
        }
        const r = rangeeSaisissable(e, 3)
        if (r === null) return null
        await presser(cdp, r.nomX, r.top + r.h / 2)
        await bouger(cdp, r.nomX, r.top + r.h / 2 - 40)
        await ctx.harnais.frame(page, 1)
        return { x: r.nomX, y: r.top + r.h / 2, nom: r.nom, stack: r.stack, pend: await panneau(page) }
      }
      const resume = []

      // 1 · ÉCHAP sans relâcher
      let doc0 = await docReperes(page)
      let a = await armer()
      if (a === null || a.pend.nbGhost !== 1) j.cas('PRÉMISSE Échap — glisser armé', '1 fantôme', a === null ? 'aucune rangée' : `${a.pend.nbGhost}`, false)
      else {
        await page.keyboard.press('Escape')
        await ctx.harnais.frame(page, 2)
        const e = await panneau(page)
        await ctx.capture('apres-echap')
        j.cas('Échap — plus rien à l’écran', '0 · 0 · 0', `${e.nbGhost} · ${e.nbGap} · ${e.glisse}`, e.nbGhost === 0 && e.nbGap === 0 && e.glisse === 0)
        await relacher(cdp, a.x, a.y - 40)
        await ctx.harnais.frame(page, 2)
        const d = await docReperes(page)
        j.cas('Échap — document inchangé', 'identique', d.join(',') === doc0.join(',') ? 'identique' : 'CHANGÉ', d.join(',') === doc0.join(','))
        j.note(`Échap referme aussi le panneau : ${e.ouvert ? 'non (resté ouvert)' : 'oui (Q2)'}`)
        resume.push(`Échap ${d.join(',') === doc0.join(',') ? 'ok' : 'KO'}`)
      }

      // 2 · FERMETURE du panneau sous le geste, relâché ensuite
      doc0 = await docReperes(page)
      a = await armer()
      if (a === null || a.pend.nbGhost !== 1) j.cas('PRÉMISSE fermeture — glisser armé', '1 fantôme', a === null ? 'aucune rangée' : `${a.pend.nbGhost}`, false)
      else {
        const b = await centre(page, '#btn-reperes')
        await presser(cdp, b.x, b.y)
        await relacher(cdp, b.x, b.y)
        await ctx.harnais.frame(page, 2)
        const e = await panneau(page)
        const d = await docReperes(page)
        j.cas('fermeture — rien n’est déposé', 'identique', d.join(',') === doc0.join(',') ? 'identique' : 'CHANGÉ', d.join(',') === doc0.join(','))
        j.cas('fermeture — liste propre', '0 · 0 · 0', `${e.nbGhost} · ${e.nbGap} · ${e.glisse}`, e.nbGhost === 0 && e.nbGap === 0 && e.glisse === 0)
        resume.push(`fermeture ${d.join(',') === doc0.join(',') ? 'ok' : 'KO'}`)
      }

      // 3 · RELÂCHÉ AILLEURS : le retour est un mouvement bouton relevé
      doc0 = await docReperes(page)
      a = await armer()
      if (a === null || a.pend.nbGhost !== 1) j.cas('PRÉMISSE relâché ailleurs — glisser armé', '1 fantôme', a === null ? 'aucune rangée' : `${a.pend.nbGhost}`, false)
      else {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: a.x, y: a.y - 80, buttons: 0, pointerType: 'mouse' })
        await ctx.harnais.frame(page, 1)
        const e = await panneau(page)
        j.cas('relâché ailleurs — le geste ne suit plus (mouvement bouton relevé)', '0 · 0 · 0', `${e.nbGhost} · ${e.nbGap} · ${e.glisse}`, e.nbGhost === 0 && e.nbGap === 0 && e.glisse === 0)
        await relacher(cdp, a.x, a.y - 80)
        await ctx.harnais.frame(page, 2)
        const d = await docReperes(page)
        j.cas('relâché ailleurs — document inchangé', 'identique', d.join(',') === doc0.join(',') ? 'identique' : 'CHANGÉ', d.join(',') === doc0.join(','))
        resume.push(`dehors ${d.join(',') === doc0.join(',') ? 'ok' : 'KO'}`)
      }

      // 4 · GARDE DE NON-VACUITÉ : un glisser mené à terme DÉPLACE
      doc0 = await docReperes(page)
      a = await armer()
      if (a !== null) {
        // TP2 : la bande se range de côté — trois cartes plus loin.
        const fin = a.tp2 ? { x: a.x + 360, y: a.y } : { x: a.x, y: a.y - 200 }
        await bouger(cdp, fin.x, fin.y)
        await ctx.harnais.frame(page, 1)
        await relacher(cdp, fin.x, fin.y)
        await ctx.harnais.frame(page, 2)
        const d = await docReperes(page)
        j.cas('garde — un glisser mené à terme déplace bien', 'document changé', d.join(',') !== doc0.join(',') ? 'changé' : 'IDENTIQUE (oracle aveugle)', d.join(',') !== doc0.join(','))
      }

      // 5 · LES CALQUES : ＋ ×4, rangée du BAS traînée, Échap, relâché
      const e = await panneau(page)
      if (e.ouvert) await clic(ctx, '#btn-reperes')
      await clic(ctx, '#btn-calques')
      const calquesOuvert = await page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
      if (!calquesOuvert) j.cas('PRÉMISSE calques — le panneau s’ouvre', 'ouvert', 'fermé', false)
      else {
        for (let i = 0; i < 4; i++) {
          const plus = await page.evaluate(() => {
            const b = [...document.querySelectorAll('#calques .entete button')].find((x) => x.textContent === '＋')
            if (b === undefined || b.disabled) return null
            const r = b.getBoundingClientRect()
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
          })
          if (plus === null) break
          await presser(cdp, plus.x, plus.y); await relacher(cdp, plus.x, plus.y)
          await ctx.harnais.frame(page, 2)
        }
        const ordreC = () => page.evaluate(() => window.__encre.layers.layers().map((l) => l.id))
        const av = await ordreC()
        const bas = await page.evaluate(() => {
          for (const el of document.querySelectorAll('#calques .rangée[data-stack]')) {
            if (Number(el.dataset.stack) !== 0) continue
            const b = el.getBoundingClientRect()
            return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
          }
          return null
        })
        if (av.length < 3 || bas === null) j.cas('PRÉMISSE calques — ≥ 3 calques et rangée du bas visible', '≥ 3', `${av.length} · ${bas === null ? 'absente' : 'ok'}`, false)
        else {
          await presser(cdp, bas.x, bas.y)
          await bouger(cdp, bas.x, bas.y - 30)
          await ctx.harnais.frame(page, 1)
          const arme = await page.evaluate(() => document.querySelectorAll('#calques .drag-ghost').length)
          await page.keyboard.press('Escape')
          await ctx.harnais.frame(page, 2)
          const net = await page.evaluate(() => {
            const p = document.getElementById('calques')
            return { ghost: p.querySelectorAll('.drag-ghost').length, gap: p.querySelectorAll('.drop-gap').length, glisse: p.querySelectorAll('.glisse').length }
          })
          await relacher(cdp, bas.x, bas.y - 30)
          await ctx.harnais.frame(page, 2)
          const ap = await ordreC()
          j.cas('PRÉMISSE calques — glisser armé', '1 fantôme', `${arme}`, arme === 1)
          j.cas('calques · Échap — rien à l’écran', '0 · 0 · 0', `${net.ghost} · ${net.gap} · ${net.glisse}`, net.ghost === 0 && net.gap === 0 && net.glisse === 0)
          j.cas('calques · Échap — le calque du bas ne part pas en haut de la pile', JSON.stringify(av), JSON.stringify(ap), ap.join(',') === av.join(','))
          resume.push(`calques ${ap.join(',') === av.join(',') ? 'ok' : 'KO'}`)
        }
      }
      return {
        verdict: 'OK',
        preuve: `4 interruptions, document inchangé et 0 fantôme/pointillé à chaque fois (${resume.join(' · ')}) ; un glisser mené à terme déplace bien (garde) ; capture après Échap : liste nette`,
        note: 'Échap referme aussi le panneau (Q2, comportement conservé). Non couvert : stylet, multi-touch, bascule d’application.',
      }
    },
  },

  /* ───────────────────────────────── J3 ───────────────────────────────── */

  /** J3 — le panneau des repères resté OUVERT montre le document importé
   * (constat n°27). Fichier : export réel patché (noms IA.., un dossier peuplé,
   * caméra distincte) importé par le VRAI champ `#exp-fichier`. Prouve : DOM =
   * document, entêtes de dossier, aucune rangée périmée, rangées vivantes.
   * Ne prouve pas : Guides/Texte/grain (hors fiche). */
  J3: {
    mode: 'SCRIPTÉ', seed: 1, w: 1280, h: 900,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const { n } = await semer(ctx, 4, 4, false)
      const avant = await panneau(page)
      if (!j.cas('PRÉMISSE — panneau ouvert, 4 repères, liste = document', '4 = 4', `ouvert ${avant.ouvert} · DOM ${avant.ordre.length} · doc ${avant.doc.length}`, avant.ouvert && avant.ordre.length === 4 && avant.ordre.join(',') === avant.doc.join(','))) return { verdict: 'KO', preuve: 'scène impossible' }
      const f = await fabriquerEncre(page, 'I', { x: 12345, y: 6789, zoom: 2, angle: 0 })
      if (f === null) { j.cas('PRÉMISSE — un .encre se fabrique depuis l’export', 'ok', 'refus', false); return { verdict: 'KO', preuve: 'export .encre refusé' } }
      // Le geste humain : Actions → « Importer un .encre… » (le sélecteur s'ouvre).
      await clic(ctx, '#btn-actions')
      const pendantActions = await panneau(page)
      j.note(`après l’ouverture d’Actions, le panneau Repères est ${pendantActions.ouvert ? 'TOUJOURS OUVERT' : 'REFERMÉ (exclusion des popovers)'}`)
      const btnImp = await centre(page, '#exp-import')
      j.cas('Actions — le bouton « Importer un .encre… » est visible', 'visible', btnImp === null ? 'absent' : 'visible', btnImp !== null)
      // Le sélecteur de fichier natif n'existe pas en headless : on remplit le
      // même champ (`#exp-fichier`) — c'est son `change` que main.ts écoute.
      await importerParFichier(ctx, f.buffer)
      let apres = await panneau(page)
      const importe = apres.doc.length === 4 && apres.doc[0] === 'IA'
      j.cas('l’import est accepté (le document porte IA…ID)', 'IA,IB,IC,ID', apres.doc.join(','), importe)
      if (!importe) return { verdict: 'KO', preuve: `import refusé ou sans effet : doc ${apres.doc.join(',')}` }
      if (!apres.ouvert) {
        // Le geste dit « reviens au panneau sans l'avoir refermé » : si Actions
        // l'a refermé, on le rouvre (chemin humain) ET on rejoue l'import
        // panneau ouvert — c'est CE chemin que le constat n°27 corrige.
        await ouvrirReperes(ctx)
        const f2 = await fabriquerEncre(page, 'K', { x: 12345, y: 6789, zoom: 2, angle: 0 })
        await importerParFichier(ctx, f2.buffer, 'importe2.encre')
        apres = await panneau(page)
        j.cas('second import, panneau OUVERT pendant l’import', 'KA,KB,KC,KD', apres.doc.join(','), apres.doc.join(',') === 'KA,KB,KC,KD')
      }
      await ctx.capture('panneau-apres-import')
      j.cas('le panneau est ouvert après l’import', 'ouvert', `${apres.ouvert}`, apres.ouvert)
      j.cas('le panneau affiche les repères DU DOCUMENT importé', `[${apres.doc.join(', ')}]`, `[${apres.ordre.join(', ')}]`, apres.ordre.join(',') === apres.doc.join(','))
      const docDossiers = await page.evaluate(() => window.__encre.reperes().dossiers.map((d) => d.nom))
      j.cas('les dossiers du fichier ont leur entête', `${docDossiers.length} : ${docDossiers.join(', ')}`, `${apres.entetes.length} : ${apres.entetes.join(', ') || '—'}`, apres.entetes.length === docDossiers.length && docDossiers.length === 1)
      const perimees = apres.ordre.filter((x) => !apres.doc.includes(x))
      j.cas('aucune rangée du document abandonné', '0', `${perimees.length}`, perimees.length === 0)
      j.cas('CONTRE-PREUVE — une liste délibérément fausse est vue fausse', 'DOM = doc', 'RANGÉE FANTÔME injectée', ['RANGÉE FANTÔME', ...apres.ordre.slice(1)].join(',') === apres.doc.join(','), { contrePreuve: true })
      // Vivantes : cliquer une rangée déplace la caméra vers SON repère ; la
      // traîner change l'ordre du document.
      const e = await panneau(page)
      const derniere = e.rangees[e.rangees.length - 1]
      const premiere = e.rangees[0]
      const ordreAvant = (await docReperes(page)).join(',')
      if (e.tp2) {
        // TP2 : la dernière carte soulevée à l'appui long, glissée avant la première.
        await soulever(ctx, derniere, -20)
        for (let k = 1; k <= 6; k++) {
          await bouger(cdp, derniere.nomX + ((premiere.left + 6 - derniere.nomX) * k) / 6, derniere.top + derniere.h / 2)
          await ctx.harnais.frame(page, 1)
        }
        await relacher(cdp, premiere.left + 6, derniere.top + derniere.h / 2)
      } else {
        await presser(cdp, derniere.nomX, derniere.top + derniere.h / 2)
        await bouger(cdp, derniere.nomX, derniere.top + derniere.h / 2 - 20)
        await bouger(cdp, derniere.nomX, premiere.top + 4)
        await ctx.harnais.frame(page, 1)
        await relacher(cdp, derniere.nomX, premiere.top + 4)
      }
      await ctx.harnais.frame(page, 2)
      const ordreApres = (await docReperes(page)).join(',')
      j.cas('les rangées rafraîchies sont VIVANTES (un glisser change l’ordre)', 'ordre changé', ordreApres === ordreAvant ? 'inchangé' : `→ ${ordreApres}`, ordreApres !== ordreAvant)
      const e2 = await panneau(page)
      const cibleClic = e2.rangees[1]
      const repere = await page.evaluate((nom) => window.__encre.reperes().reperes.find((r) => r.nom === nom), cibleClic.nom)
      await presser(cdp, cibleClic.nomX, cibleClic.top + cibleClic.h / 2)
      await relacher(cdp, cibleClic.nomX, cibleClic.top + cibleClic.h / 2)
      await dodo(page, 900)
      const cam = await page.evaluate(() => ({ x: window.__encre.camera.tx, y: window.__encre.camera.ty, z: window.__encre.camera.tzoom }))
      j.cas('un clic sur une rangée emmène la caméra vers CE repère (pas un repère disparu)', `(${arr(repere.x)}, ${arr(repere.y)}) ×${repere.zoom}`, `(${arr(cam.x)}, ${arr(cam.y)}) ×${cam.z}`, Math.abs(cam.x - repere.x) < 1e-6 && Math.abs(cam.y - repere.y) < 1e-6 && cam.z === repere.zoom)
      return {
        verdict: 'OK',
        preuve: `${n} repères puis import (.encre patché) par #exp-fichier : liste = document [${apres.doc.join(',')}], 1 entête de dossier, 0 rangée périmée, rangées vivantes (glisser + clic caméra) ; capture : liste importée avec son dossier`,
        note: pendantActions.ouvert ? '' : 'Ouvrir Actions referme le panneau Repères (exclusion des popovers) : le geste « reviens sans l’avoir refermé » est impossible tel quel ; l’import panneau ouvert a été rejoué par le champ de fichier directement.',
      }
    },
  },

  /* ───────────────────────────────── J4 ───────────────────────────────── */

  /** J4 — 🏠 Session après un import ramène à la vue d'ouverture du document
   * IMPORTÉ (caméra du fichier : 12345/6789/×2). Prouve aussi 🐣 Origine (premier
   * trait) et 🌍 Vue globale (= touche f). Ne prouve pas : 🏠 après la Galerie. */
  J4: {
    mode: 'SCRIPTÉ', seed: 1, w: 1280, h: 900,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await semer(ctx, 3, 3, false)
      const sessionAvant = await page.evaluate(() => JSON.stringify(window.__encre.reperes().session))
      const f = await fabriquerEncre(page, 'I', { x: 12345, y: 6789, zoom: 2, angle: 0 })
      if (f === null) { j.cas('PRÉMISSE — .encre fabriqué', 'ok', 'refus', false); return { verdict: 'KO', preuve: 'export refusé' } }
      await importerParFichier(ctx, f.buffer)
      const cam0 = await page.evaluate(() => ({ x: window.__encre.camera.tx, y: window.__encre.camera.ty, z: window.__encre.camera.tzoom }))
      if (!j.cas('PRÉMISSE — la caméra du fichier est restaurée', 'x 12345 · y 6789 · ×2', `x ${arr(cam0.x)} · y ${arr(cam0.y)} · ×${cam0.z}`, Math.round(cam0.x) === 12345 && Math.round(cam0.y) === 6789 && cam0.z === 2)) return { verdict: 'KO', preuve: 'import sans caméra restaurée' }
      const ses = await page.evaluate(() => window.__encre.reperes().session)
      j.cas('🏠 Session vaut la pose du document IMPORTÉ (pas celle d’avant)', 'x 12345 · ×2', ses === null ? 'null' : `x ${arr(ses.x)} · ×${ses.zoom} (avant : ${sessionAvant})`, ses !== null && Math.round(ses.x) === 12345 && ses.zoom === 2)
      // On déplace la caméra n'importe où (molette = pan sur le canvas), panneau ouvert.
      await ouvrirReperes(ctx)
      const libre = await pointLibre(ctx, [[1000, 600], [900, 700], [1100, 400], [700, 750]])
      if (libre === null) { j.cas('PRÉMISSE — un point de canvas libre', 'un', 'aucun', false); return { verdict: 'KO', preuve: 'pas de canvas libre' } }
      for (let i = 0; i < 6; i++) await molette(cdp, libre.x, libre.y, 140, 90)
      for (let i = 0; i < 3; i++) await molette(cdp, libre.x, libre.y, 0, -120)
      await dodo(page, 500)
      const cam1 = await page.evaluate(() => ({ x: window.__encre.camera.tx, y: window.__encre.camera.ty, z: window.__encre.camera.tzoom }))
      if (!j.cas('PRÉMISSE — la caméra a été déplacée', 'différente de 12345/6789/×2', `x ${arr(cam1.x)} · y ${arr(cam1.y)} · ×${arr(cam1.z)}`, Math.abs(cam1.x - 12345) > 5 || Math.abs(cam1.z - 2) > 0.01)) return { verdict: 'KO', preuve: 'la molette n’a pas déplacé la caméra' }
      const cliquerPredefini = async (mot) => {
        const c = await page.evaluate((m) => {
          // TP2 : les prédéfinis sont les trois premières cartes de la pellicule.
          for (const el of document.querySelectorAll('#rep-liste .rep-rangee.predefini, #pel-defile .pel-carte.predefini')) {
            if (!el.textContent.includes(m)) continue
            const r = el.getBoundingClientRect()
            return { x: r.left + Math.min(40, r.width / 2), y: r.top + r.height / 2 }
          }
          return null
        }, mot)
        if (c === null) return false
        await presser(cdp, c.x, c.y)
        await relacher(cdp, c.x, c.y)
        await converger(page)
        return true
      }
      const okS = await cliquerPredefini('Session')
      const cam2 = await page.evaluate(() => ({ x: window.__encre.camera.tx, y: window.__encre.camera.ty, z: window.__encre.camera.tzoom, cx: window.__encre.camera.x, cz: window.__encre.camera.zoom }))
      j.cas('🏠 Session — la caméra revient à la vue d’ouverture du document importé', 'x 12345 · y 6789 · ×2', okS ? `x ${arr(cam2.x)} · y ${arr(cam2.y)} · ×${cam2.z} (rendu ×${arr(cam2.cz)})` : 'ligne Session introuvable', okS && Math.round(cam2.x) === 12345 && Math.round(cam2.y) === 6789 && cam2.z === 2)
      await ctx.capture('session')
      // 🐣 Origine = le premier trait de la pile.
      const origine = await page.evaluate(() => {
        let p = null
        for (const s of window.__encre.strokes) { if (s.deleted || s.erase) continue; if (p === null || s.order < p.order) p = s }
        return p === null ? null : { x: p.originX, y: p.originY }
      })
      const okO = await cliquerPredefini('Origine')
      const cam3 = await page.evaluate(() => ({ x: window.__encre.camera.tx, y: window.__encre.camera.ty, z: window.__encre.camera.tzoom }))
      j.cas('🐣 Origine — va au premier trait, zoom 1', origine === null ? 'aucun trait' : `(${arr(origine.x)}, ${arr(origine.y)}) ×1`, okO ? `(${arr(cam3.x)}, ${arr(cam3.y)}) ×${cam3.z}` : 'ligne introuvable', okO && origine !== null && Math.abs(cam3.x - origine.x) < 1e-6 && Math.abs(cam3.y - origine.y) < 1e-6 && cam3.z === 1)
      // 🌍 Vue globale = le même calcul que la touche f.
      const okG = await cliquerPredefini('Vue globale')
      const cam4 = await page.evaluate(() => ({ x: window.__encre.camera.tx, y: window.__encre.camera.ty, z: window.__encre.camera.tzoom }))
      for (let i = 0; i < 4; i++) await molette(cdp, libre.x, libre.y, 100, 60)
      await dodo(page, 300)
      await page.keyboard.press('f')
      await converger(page)
      const cam5 = await page.evaluate(() => ({ x: window.__encre.camera.tx, y: window.__encre.camera.ty, z: window.__encre.camera.tzoom }))
      j.cas('🌍 Vue globale — même cadre que la touche f', `(${arr(cam5.x)}, ${arr(cam5.y)}) ×${arr(cam5.z)}`, okG ? `(${arr(cam4.x)}, ${arr(cam4.y)}) ×${arr(cam4.z)}` : 'ligne introuvable', okG && Math.abs(cam4.x - cam5.x) < 1e-6 && Math.abs(cam4.y - cam5.y) < 1e-6 && Math.abs(cam4.z - cam5.z) < 1e-9)
      return {
        verdict: 'OK',
        preuve: `import (caméra fichier 12345/6789/×2) → caméra déplacée (${arr(cam1.x)}, ${arr(cam1.y)}) → 🏠 Session ramène à (${arr(cam2.x)}, ${arr(cam2.y)}) ×${cam2.z} ; 🐣 = premier trait ; 🌍 = touche f au bit ; capture : vue après 🏠`,
      }
    },
  },

  /* ───────────────────────────────── J5 ───────────────────────────────── */

  /** J5 — le second onglet prend la lecture seule. Sans `?seed=`, dans
   * l'IndexedDB vierge du contexte Playwright (le document de Reda n'est pas
   * touché). L'onglet du banc (`ctx.page`) est mis de côté, une page A prend
   * la main, puis `ctx.page` revient sur l'adresse = « second onglet ».
   * Prouve : A écrivain + verrou ; second onglet lecteur annoncé, sans verrou,
   * posé refusé en le disant, base au bit ; A écrit toujours après sa fermeture.
   * Ne prouve pas : l'index de la Galerie, le bandeau de préservation, B36. */
  J5: {
    mode: 'SCRIPTÉ', seed: 1, query: '', w: 1280, h: 800,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await page.goto('about:blank')
      const A = await secondePage(ctx, '')
      const ecrA = await ecriture(A.page)
      const bdA = await bandeau(A.page)
      j.cas('premier onglet (A) — écrivain, verrou détenu, pas de bandeau', 'enabled · !lectureSeule · verrou · bandeau caché', `enabled ${ecrA.enabled} · lectureSeule ${ecrA.lectureSeule} · verrou ${ecrA.verrou} · bandeau ${bdA.visible}`, ecrA.enabled === true && ecrA.lectureSeule === false && ecrA.verrou === true && bdA.visible === false)
      await ctx.harnais.geste(A.cdp, ctx.harnais.segment(300, 300, 900, 300, 24), { type: 'pen' })
      await dodo(A.page, 300)
      await flush(A.page)
      const base = await nomBase(A.page)
      const b0 = await baseBrute(A.page, base)
      j.cas('A — son trait est en base', '1 vivant', `${b0.vivants}`, b0.vivants === 1)
      // LE SECOND ONGLET : la page du banc, sur la même adresse.
      await rechargerVers(page, ctx.base + '')
      const ecrB = await ecriture(page)
      const bdB = await bandeau(page)
      await ctx.capture('second-onglet-bandeau')
      j.cas('second onglet — LECTEUR annoncé par le bandeau, sans verrou', 'lectureSeule · !enabled · !verrou · bandeau visible « autre onglet »', `lectureSeule ${ecrB.lectureSeule} · enabled ${ecrB.enabled} · verrou ${ecrB.verrou} · bandeau ${bdB.visible} « ${bdB.texte.slice(0, 60)} »`, ecrB.lectureSeule === true && ecrB.enabled === false && ecrB.verrou === false && bdB.visible && /autre onglet/.test(bdB.texte))
      const n0 = await nbTraits(page)
      await ctx.harnais.geste(cdp, ctx.harnais.segment(300, 500, 900, 500, 24), { type: 'pen' })
      await ctx.harnais.frame(page, 2)
      const t = await toastTexte(page)
      await ctx.capture('second-onglet-refus')
      await dodo(page, 300)
      const n1 = await nbTraits(page)
      j.cas('second onglet — le posé est REFUSÉ en le disant', `${n0} trait(s), toast « Lecture seule — rien ne sera modifié ni enregistré »`, `${n1} trait(s) · toast « ${t.slice(0, 70)} »`, n1 === n0 && /Lecture seule/.test(t))
      await dodo(page, 1000)
      const b1 = await baseBrute(page, base)
      j.cas('second onglet — la base est identique AU BIT après le geste', 'empreinte inchangée', b1.empreinte === b0.empreinte ? 'identique' : 'CHANGÉE', b1.empreinte === b0.empreinte)
      // On ferme le second onglet et on retourne au premier : il écrit toujours.
      await page.goto('about:blank')
      const ecrA2 = await ecriture(A.page)
      await ctx.harnais.geste(A.cdp, ctx.harnais.segment(300, 600, 900, 600, 24), { type: 'pen' })
      await dodo(A.page, 300)
      await flush(A.page)
      const b2 = await baseBrute(A.page, base)
      j.cas('retour au premier — A a gardé la main et écrit', 'verrou · 2 vivants en base', `verrou ${ecrA2.verrou} · ${b2.vivants} vivants`, ecrA2.verrou === true && b2.vivants === 2)
      j.cas('CONTRE-PREUVE — le comparateur de base voit une écriture réelle', 'empreintes égales malgré un trait de plus', b2.empreinte === b0.empreinte ? 'égales' : 'différentes', b2.empreinte === b0.empreinte, { contrePreuve: true })
      j.cas('aucune erreur de page (A)', '0', `${A.erreurs.length}`, A.erreurs.length === 0)
      return {
        verdict: 'OK',
        preuve: `A écrivain (verrou) ; 2e onglet : lectureSeule, bandeau « ${bdB.texte.slice(0, 40)}… », geste refusé (toast Lecture seule), base au bit ; après fermeture A écrit (2 traits) ; captures : bandeau + toast vus`,
        note: 'Joué dans une IndexedDB éphémère (contexte Playwright), pas sur le document de Reda — même mécanisme (Web Locks). Le rejeu sur son vrai document reste à lui (prio réel).',
      }
    },
  },

  /* ───────────────────────────────── J6 ───────────────────────────────── */

  /** J6 — `?ro=1` : l'onglet d'instrument ne prend PAS le verrou, refuse le
   * dessin, laisse libres pan/zoom/panneaux/pipette. Prouve : ro lecteur annoncé
   * sans verrou ; un onglet normal ouvert APRÈS lui devient écrivain ; posé
   * refusé ; pan/zoom/panneau/pipette agissent. */
  J6: {
    mode: 'SCRIPTÉ', seed: 1, query: '?ro=1', w: 1280, h: 800,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const ecr0 = await ecriture(page)
      const bd0 = await bandeau(page)
      await ctx.capture('ro-bandeau')
      j.cas('?ro=1 — lecteur annoncé, AUCUN verrou pris', 'lectureSeule · !enabled · !verrou · bandeau « ro=1 »', `lectureSeule ${ecr0.lectureSeule} · enabled ${ecr0.enabled} · verrou ${ecr0.verrou} · « ${bd0.texte.slice(0, 60)} »`, ecr0.lectureSeule === true && ecr0.enabled === false && ecr0.verrou === false && bd0.visible && /ro=1/.test(bd0.texte))
      // Un onglet de travail ouvert APRÈS lui prend la main : ro n'a rien volé.
      const A = await secondePage(ctx, '')
      const ecrA = await ecriture(A.page)
      j.cas('un onglet normal ouvert ensuite est ÉCRIVAIN (ro ne vole jamais la main)', 'enabled · verrou', `enabled ${ecrA.enabled} · lectureSeule ${ecrA.lectureSeule} · verrou ${ecrA.verrou}`, ecrA.enabled === true && ecrA.verrou === true && ecrA.lectureSeule === false)
      await ctx.harnais.geste(A.cdp, ctx.harnais.segment(300, 300, 900, 300, 24), { type: 'pen' })
      await dodo(A.page, 300)
      await flush(A.page)
      // ro recharge : il voit l'encre de A (lecture), mais n'écrit rien.
      await rechargerVers(page, ctx.base + '?ro=1')
      const n0 = await nbTraits(page)
      j.cas('PRÉMISSE — ro lit l’encre écrite par l’onglet de travail', '1 trait', `${n0}`, n0 === 1)
      await ctx.harnais.geste(cdp, ctx.harnais.segment(300, 500, 900, 500, 24), { type: 'pen' })
      await ctx.harnais.frame(page, 2)
      const t = await toastTexte(page)
      await dodo(page, 300)
      j.cas('ro — le dessin est refusé en le disant', `${n0} trait(s) · toast Lecture seule`, `${await nbTraits(page)} · « ${t.slice(0, 60)} »`, (await nbTraits(page)) === n0 && /Lecture seule/.test(t))
      // Navigation : pan (molette non crantée), zoom (molette crantée).
      const c0 = await page.evaluate(() => ({ x: window.__encre.camera.tx, z: window.__encre.camera.tzoom }))
      for (let i = 0; i < 4; i++) await molette(cdp, 640, 450, 120, 40)
      await dodo(page, 400)
      const c1 = await page.evaluate(() => ({ x: window.__encre.camera.tx, z: window.__encre.camera.tzoom }))
      for (let i = 0; i < 3; i++) await molette(cdp, 640, 450, 0, -120)
      await dodo(page, 400)
      const c2 = await page.evaluate(() => ({ x: window.__encre.camera.tx, z: window.__encre.camera.tzoom }))
      j.cas('ro — le pan reste libre', 'tx change', `Δx ${arr(c1.x - c0.x)}`, Math.abs(c1.x - c0.x) > 1)
      j.cas('ro — le zoom reste libre', 'tzoom monte', `×${arr(c1.z)} → ×${arr(c2.z)}`, c2.z > c1.z * 1.2)
      // Panneaux.
      await ouvrirReperes(ctx)
      // TP2 : la gestion des Repères est la pellicule.
      const ouvert = await page.evaluate(() => (document.getElementById('reperes') ?? document.getElementById('pellicule')).classList.contains('ouvert'))
      j.cas('ro — un panneau s’ouvre', 'Repères ouvert', `${ouvert}`, ouvert)
      await clic(ctx, '#btn-reperes')
      // Pipette : alt + clic sur l'encre de A (après retour à la vue initiale).
      await page.keyboard.press('f')
      await converger(page)
      const pip0 = await page.evaluate(() => window.__encre.pipette().lectures)
      const cible = await page.evaluate(() => {
        const s = window.__encre.strokes.find((x) => !x.deleted)
        if (!s) return null
        const c = window.__encre.camera
        // premier point du trait, en écran (pose de racine, trait de racine)
        const wx = s.originX + s.points[0] / s.drawZoom
        const wy = s.originY + s.points[1] / s.drawZoom
        return { x: (wx - c.x) * c.zoom + c.viewW / 2, y: (wy - c.y) * c.zoom + c.viewH / 2, color: s.color }
      })
      let pipOk = false, pipHex = null
      if (cible !== null && Number.isFinite(cible.x)) {
        // On vise le MILIEU du trait à l'écran plutôt que son premier point
        // (le disque de naissance est fin) : le trait est horizontal.
        await ctx.harnais.geste(cdp, [[640, 400]], { type: 'mouse', modif: { alt: true } })
        await dodo(page, 400)
        const pip = await page.evaluate(() => window.__encre.pipette())
        pipHex = pip.hex
        pipOk = pip.lectures > pip0 && typeof pip.hex === 'string'
      }
      // Repli de visée : si le milieu de l'écran n'est pas sur l'encre après f,
      // on tente le point calculé.
      if (!pipOk && cible !== null && Number.isFinite(cible.x)) {
        await ctx.harnais.geste(cdp, [[cible.x, cible.y]], { type: 'mouse', modif: { alt: true } })
        await dodo(page, 400)
        const pip = await page.evaluate(() => window.__encre.pipette())
        pipHex = pip.hex
        pipOk = pip.lectures > pip0 && typeof pip.hex === 'string'
      }
      j.cas('ro — la pipette (alt+clic) lit une couleur', 'lectures +1, hex lu', `hex ${pipHex} (encre ${cible?.color ?? '?'})`, pipOk)
      await ctx.capture('ro-apres-navigation')
      const ecrFin = await ecriture(page)
      const ecrAFin = await ecriture(A.page)
      j.cas('ro — toujours sans verrou à la fin, A toujours écrivain', 'ro !verrou · A verrou', `ro ${ecrFin.verrou} · A ${ecrAFin.verrou}`, ecrFin.verrou === false && ecrAFin.verrou === true)
      j.cas('aucune erreur de page (A)', '0', `${A.erreurs.length}`, A.erreurs.length === 0)
      return {
        verdict: 'OK',
        preuve: `ro : lectureSeule, verrou non pris (un onglet ouvert après devient écrivain), dessin refusé (toast Lecture seule), pan Δx ${arr(c1.x - c0.x)}, zoom ×${arr(c1.z)}→×${arr(c2.z)}, panneau ouvert, pipette hex ${pipHex} ; capture : bandeau ro=1 vu`,
        note: 'IndexedDB éphémère du contexte Playwright ; rejeu sur le vrai document = Reda (prio réel).',
      }
    },
  },

  /* ───────────────────────────────── J7 ───────────────────────────────── */

  /** J7 — la reprise par « Recharger » : second onglet lecteur, premier fermé,
   * clic sur le bouton du bandeau → il reprend la main. Prouve : bandeau visible
   * avant, caché après ; enabled/verrou après ; l'encre est chargée ; il écrit. */
  J7: {
    mode: 'SCRIPTÉ', seed: 1, query: '', w: 1280, h: 800,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await page.goto('about:blank')
      const A = await secondePage(ctx, '')
      await ctx.harnais.geste(A.cdp, ctx.harnais.segment(300, 300, 900, 300, 24), { type: 'pen' })
      await dodo(A.page, 300)
      await flush(A.page)
      const base = await nomBase(A.page)
      await rechargerVers(page, ctx.base + '')
      const ecrB = await ecriture(page)
      const bdB = await bandeau(page)
      if (!j.cas('PRÉMISSE — l’onglet du banc est lecteur (A a la main)', 'lectureSeule · bandeau', `lectureSeule ${ecrB.lectureSeule} · bandeau ${bdB.visible}`, ecrB.lectureSeule === true && bdB.visible)) return { verdict: 'KO', preuve: 'le second onglet n’est pas lecteur' }
      const boutons = await page.evaluate(() => [...document.querySelectorAll('#sans-sauvegarde button')].map((b) => b.textContent.trim()))
      j.cas('le bandeau porte ses deux boutons', 'Exporter maintenant · Recharger', boutons.join(' · '), boutons.includes('Recharger') && boutons.some((b) => /Exporter/.test(b)))
      await ctx.capture('avant-recharger')
      // Fermeture de A (le verrou meurt avec l'onglet), puis « Recharger ».
      await A.page.close()
      await dodo(page, 300)
      await page.click('#sans-sauvegarde-recharger')
      await page.waitForLoadState('load')
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 800)
      const ecr2 = await ecriture(page)
      const bd2 = await bandeau(page)
      const n = await nbTraits(page)
      await ctx.capture('apres-recharger')
      j.cas('« Recharger » — l’onglet reprend la main', 'enabled · !lectureSeule · verrou · bandeau caché · 1 trait', `enabled ${ecr2.enabled} · lectureSeule ${ecr2.lectureSeule} · verrou ${ecr2.verrou} · bandeau ${bd2.visible} · ${n} trait`, ecr2.enabled === true && ecr2.lectureSeule === false && ecr2.verrou === true && bd2.visible === false && n === 1)
      await ctx.harnais.geste(cdp, ctx.harnais.segment(300, 500, 900, 500, 24), { type: 'pen' })
      await dodo(page, 300)
      await flush(page)
      const b = await baseBrute(page, base)
      j.cas('le nouvel écrivain ÉCRIT', '2 vivants en base', `${b.vivants}`, b.vivants === 2)
      return {
        verdict: 'OK',
        preuve: `lecteur (bandeau, 2 boutons) → A fermé → clic Recharger → enabled, verrou détenu, bandeau caché, 1 trait chargé, puis un trait écrit (2 en base) ; captures avant/après : bandeau présent puis absent`,
        note: 'IndexedDB éphémère du contexte Playwright ; rejeu sur le vrai document = Reda (prio réel).',
      }
    },
  },

  /* ───────────────────────────────── J8 ───────────────────────────────── */

  /** J8 — repères en profondeur : overlay `d` (ligne d'étage), zoom à la
   * molette jusqu'à l'étage 1, badge « é1 », retour par `f`, clic = SAUT NET
   * entre étages, glissement dans le même étage. Ne prouve pas : « é? » (étage
   * inconnu — demande un fichier trafiqué), « ≈ », « n'écrit rien » (en ?seed=
   * la persistance est coupée), le ressenti du saut. */
  J8: {
    mode: 'SCRIPTÉ', seed: 1, w: 1280, h: 800,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const nSeed = await nbTraits(page)
      await page.keyboard.press('d')
      await ctx.harnais.frame(page, 2)
      const overlay = () => page.evaluate(() => {
        const el = document.getElementById('debug')
        const m = /étage\s+(.+)/.exec(el?.textContent ?? '')
        return { visible: el !== null && el.style.display !== 'none' && el.getBoundingClientRect().height > 0, ligne: m === null ? null : m[1].trim() }
      })
      const o0 = await overlay()
      j.cas('touche d — l’overlay porte la ligne d’étage, à 0 (racine)', '0 (racine) · zoom local · total 2^n · bascules', `${o0.ligne}`, o0.visible && /^0 \(racine\)/.test(o0.ligne ?? ''))
      await ctx.harnais.geste(cdp, ctx.harnais.segment(600, 400, 660, 420, 12), { type: 'pen' })
      await dodo(page, 300)
      const n0 = await nbTraits(page)
      j.cas('un petit trait est posé (racine)', `${nSeed + 1} (semis ${nSeed} + 1)`, `${n0}`, n0 === nSeed + 1)
      // Zoom à la molette (crans ×1,25) sur le trait, jusqu'à l'étage 1.
      let crans = 0, cam = null
      for (let k = 0; k < 8 && (cam === null || cam.node !== 1); k++) {
        for (let i = 0; i < 20; i++) { await molette(cdp, 630, 410, 0, -120); crans++; await ctx.harnais.frame(page, 1) }
        await dodo(page, 500)
        cam = await page.evaluate(() => window.__encre.etageCam())
      }
      const o1 = await overlay()
      await ctx.capture('etage1')
      j.cas('molette longue — la caméra est descendue à l’étage 1', 'node 1, overlay « 1 · … »', `node ${cam.node} après ${crans} crans · overlay « ${o1.ligne} »`, cam.node === 1 && /^1 ·/.test(o1.ligne ?? ''))
      if (cam.node !== 1) return { verdict: 'KO', preuve: `pas d’étage 1 après ${crans} crans (node ${cam.node})` }
      // Poser un repère, lire sa ligne.
      const ePose = await ouvrirReperes(ctx)
      // TP2 : le « + » de la pellicule.
      const POSER = ePose.tp2 ? '#pel-ajouter' : '#rep-ajouter'
      await page.click(POSER)
      await ctx.harnais.frame(page, 2)
      const e1 = await panneau(page)
      // Le repère POSÉ s'insère en tête (index 0 du document = haut de la liste).
      const rep = e1.rangees[0]
      const docRep = await page.evaluate(() => window.__encre.reperes().reperes[0])
      // L'overlay `d` couvre le panneau (z-order) : on le masque le temps de la
      // capture pour que le badge se lise, puis on le rallume.
      await page.keyboard.press('d'); await ctx.harnais.frame(page, 2)
      await ctx.capture('badge')
      await page.keyboard.press('d'); await ctx.harnais.frame(page, 2)
      j.cas('le repère profond porte le badge « é1 » et un zoom LOCAL', 'é1 · zoom local (petit)', `« ${rep.zoom} » (nd ${docRep.nd}, zoom doc ×${arr(docRep.zoom)})`, rep.etage?.trim() === 'é1' && docRep.nd !== 0 && docRep.zoom < 2 ** 33)
      // Retour sur tout le dessin par f : la caméra remonte à la racine.
      await page.keyboard.press('f')
      const cvF = await converger(page)
      const camF = await page.evaluate(() => window.__encre.etageCam())
      j.cas('touche f — retour à la racine', 'node 0', `node ${camF.node} (convergé en ${cvF.ms} ms)`, camF.node === 0)
      // Reclic du repère : SAUT NET entre étages (pose ET cible posées d'un coup).
      const eR = await panneau(page)
      const r = eR.rangees.find((x) => x.nom === rep.nom)
      await presser(cdp, r.nomX, r.top + r.h / 2)
      await relacher(cdp, r.nomX, r.top + r.h / 2)
      await ctx.harnais.frame(page, 1)
      const p1 = await page.evaluate(() => window.__encre.camera.poseLocale())
      j.cas('clic du repère — SAUT NET vers l’étage 1 (pose = cible dès la 1re frame)', 'nd 1, x=tx, y=ty, z=tz', `nd ${p1.nd} · ${p1.x === p1.tx && p1.y === p1.ty && p1.z === p1.tz ? 'pose = cible' : 'pose ≠ cible'}`, p1.nd === 1 && p1.x === p1.tx && p1.y === p1.ty && p1.z === p1.tz)
      j.cas('clic du repère — la pose est celle du repère', `(${arr(docRep.x)}, ${arr(docRep.y)}) ×${arr(docRep.zoom)}`, `(${arr(p1.x)}, ${arr(p1.y)}) ×${arr(p1.z)}`, Math.abs(p1.x - docRep.x) < 1e-9 && Math.abs(p1.y - docRep.y) < 1e-9 && p1.z === docRep.zoom)
      await dodo(page, 400)
      await ctx.capture('retour-repere')
      // Dans le MÊME étage : glissement (interpolation), pas de saut.
      const libre = await pointLibre(ctx, [[1000, 600], [900, 700], [1100, 400]])
      if (libre !== null) {
        for (let i = 0; i < 4; i++) await molette(cdp, libre.x, libre.y, 160, 50)
        await dodo(page, 500)
        const pp = await page.evaluate(() => window.__encre.camera.poseLocale())
        const eR2 = await panneau(page)
        const r2 = eR2.rangees.find((x) => x.nom === rep.nom)
        await presser(cdp, r2.nomX, r2.top + r2.h / 2)
        await relacher(cdp, r2.nomX, r2.top + r2.h / 2)
        await ctx.harnais.frame(page, 1)
        const g1 = await page.evaluate(() => window.__encre.camera.poseLocale())
        const g2 = await converger(page)
        j.cas('PRÉMISSE — la caméra a été déplacée dans l’étage 1', 'nd 1, x ≠ repère', `nd ${pp.nd} · Δx ${arr(pp.x - docRep.x)}`, pp.nd === 1 && Math.abs(pp.x - docRep.x) > 1)
        j.cas('même étage — le clic GLISSE (1re frame : pose ≠ cible), puis converge', 'frame 1 : x ≠ tx · ensuite : x = tx', `frame 1 : Δ ${arr(g1.x - g1.tx)} px · convergé en ${g2.ms} ms : Δ ${g2.x - g2.tx}`, g1.nd === 1 && g1.x !== g1.tx && g2.x === g2.tx && g2.nd === 1)
      }
      // Contraste : un repère posé à la RACINE n'a pas de badge.
      await page.keyboard.press('f')
      await converger(page)
      const camF2 = await page.evaluate(() => window.__encre.etageCam().node)
      j.cas('f (bis) — retour à la racine avant de poser le repère de contraste', 'node 0', `node ${camF2}`, camF2 === 0)
      await page.click(POSER)
      await ctx.harnais.frame(page, 2)
      const e3 = await panneau(page)
      const racine = e3.rangees[0]
      j.cas('contraste — un repère posé à la racine ne porte AUCUN badge d’étage', 'pas de badge (autre repère que le profond)', `« ${racine.nom} » : ${racine.etage === null ? 'aucun badge' : '« ' + racine.etage + ' »'}`, racine.nom !== rep.nom && racine.etage === null)
      return {
        verdict: 'OK',
        preuve: `overlay d « ${o0.ligne?.slice(0, 12)}… » → ${crans} crans → « ${o1.ligne?.slice(0, 20)}… » ; repère badge é1 (nd ${docRep.nd}) ; f → racine ; clic = saut net (pose = cible frame 1) ; même étage = glissement ; capture badge : « é1 » visible dans la liste`,
        note: 'Non prouvé ici : « é? » (étage inconnu), « ≈ », « n’écrit rien » (persistance coupée en ?seed=), le style du saut (ressenti).',
      }
    },
  },

  /* ───────────────────────────────── J9 ───────────────────────────────── */

  /** J9 — l'export PNG au zoom profond (dette B54) : on rejoue le montage M1 de
   * banc-uni-sous-loupe (trait ancien passé sous loupe, trait frais rouge) et on
   * compte la teinte rouge dans l'EXPORT et à l'ÉCRAN. Prouve l'écart (ou son
   * absence). Ne prouve pas : le PDF (banc dédié), le geste d'export du bouton. */
  J9: {
    mode: 'SCRIPTÉ', seed: 1, w: 1280, h: 800,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const tracer = async () => { await ctx.harnais.geste(cdp, ctx.harnais.segment(400, 300, 880, 300, 12), { type: 'pen' }); await dodo(page, 300) }
      // Garde de non-vacuité, à zoom 1 : les deux oracles voient le rouge.
      await page.evaluate(() => { window.__encre.teleporter(0, 2e5, 2e5, 1) })
      await dodo(page, 350)
      const okRouge = await choisirCouleur(page, ROUGE)
      if (!okRouge) { j.nonJoue('choix de la couleur rouge par la palette', 'swatch #e04a3f absent du panneau Couleur'); return { verdict: 'MAIN', preuve: 'palette sans le swatch rouge : montage impossible' } }
      await tracer()
      const couleurFrais = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).at(-1).color)
      const gE = await pxExport(page, ROUGE)
      const gS = await pxEcran(page, ROUGE)
      const garde = j.cas('GARDE zoom 1 — export et écran voient tous deux le trait rouge', 'export > 0 · écran > 0 · rapport ∈ [0,5 ; 2]', `couleur ${couleurFrais} · export ${gE} · écran ${gS}`, couleurFrais === ROUGE && gE > 0 && gS > 0 && gS / gE > 0.5 && gS / gE < 2)
      if (!garde) return { verdict: 'KO', preuve: 'les oracles ne voient pas le rouge à zoom 1 — montage invalide' }
      // Montage M1 : ancien (encre) posé, puis zoom ×10^6 pivoté sur son EXTRÉMITÉ.
      await page.evaluate(() => { window.__encre.teleporter(0, 1e5, 1e5, 1) })
      await dodo(page, 350)
      await choisirCouleur(page, ENCRE)
      await tracer()
      const idAncien = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).at(-1).id)
      for (let i = 0; i < 6; i++) { await page.evaluate(() => { window.__encre.camera.zoomAtDirect(850, 300, 10) }); await dodo(page, 220) }
      const regime = await page.evaluate((id) => ({ loupe: window.__encre.strokes[id]?.loupe === true, zoom: window.__encre.camera.zoom }), idAncien)
      const uni = await pxExport(page, ENCRE)
      const premisse = j.cas('PRÉMISSE — l’écran est dans l’uni et le trait ancien est SOUS LOUPE', 'uni > 15000 px · loupe', `uni ${uni} · loupe ${regime.loupe} · zoom ×${regime.zoom.toExponential(1)}`, uni > 15000 && regime.loupe)
      if (!premisse) return { verdict: 'KO', preuve: 'montage non atteint (pas de loupe ou pas d’uni)' }
      // Anti-artefact 1 (rejeu) : l'« uni » compté en teinte ENCRE ne doit pas
      // être le PAPIER lui-même (un thème sombre rendrait le montage creux).
      const papier = await page.evaluate(() => window.__encre.layers.background.color)
      const ecart = (a, b) => Math.max(...[1, 3, 5].map((i) => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16))))
      j.cas('ANTI-ARTEFACT — l’uni compté est de l’ENCRE, pas le papier', 'papier à > 40/canal de l’encre', `papier ${papier} · encre ${ENCRE} · écart ${ecart(papier, ENCRE)}`, ecart(papier, ENCRE) > 40)
      await choisirCouleur(page, ROUGE)
      await tracer()
      // Anti-artefact 2 : le trait frais est bien DEVANT (order plus grand) — un
      // export sans rouge n'est donc pas un recouvrement légitime.
      const ordre = await page.evaluate((id) => {
        const frais = window.__encre.strokes.filter((s) => !s.deleted).at(-1)
        const ancien = window.__encre.strokes[id]
        return { fraisId: frais.id, fraisOrder: frais.order, fraisColor: frais.color, ancienOrder: ancien.order, fraisLoupe: frais.loupe === true }
      }, idAncien)
      j.cas('ANTI-ARTEFACT — le trait frais rouge est DEVANT l’ancien (order plus grand)', 'frais.order > ancien.order · couleur rouge', `frais #${ordre.fraisId} order ${ordre.fraisOrder} (${ordre.fraisColor}, loupe ${ordre.fraisLoupe}) · ancien order ${ordre.ancienOrder}`, ordre.fraisOrder > ordre.ancienOrder && ordre.fraisColor === ROUGE)
      const rougeExport = await pxExport(page, ROUGE)
      // Anti-artefact 3 : ce que l'export met À LA PLACE du rouge (encre = le
      // mesh de loupe recouvre le trait frais ; papier = trait absent).
      const encreExportApres = await pxExport(page, ENCRE)
      const rougeEcran = await pxEcran(page, ROUGE)
      await ctx.capture('ecran-zoom-profond')
      j.cas('le DESSIN va bien — le trait frais est rendu à l’ÉCRAN sous la loupe', 'écran > 0', `écran ${rougeEcran} px`, rougeEcran > 0)
      const identique = rougeExport > 0 && rougeExport / Math.max(1, rougeEcran) > 0.5
      j.cas('B54 — l’export PNG rend ce que l’écran rend', 'export ≈ écran (rouge > 0 des deux côtés)', `export ${rougeExport} px · écran ${rougeEcran} px · à la place du rouge : encre ${encreExportApres}/20000 échantillons`, identique)
      return {
        verdict: identique ? 'OK' : 'KO',
        preuve: `montage B54 (ancien sous loupe, zoom ×${regime.zoom.toExponential(1)}, papier ${papier}) : trait frais rouge (order ${ordre.fraisOrder} > ${ordre.ancienOrder}) → ÉCRAN ${rougeEcran} px, EXPORT PNG ${rougeExport} px (export = encre sur ${encreExportApres}/20000) ; capture : fond uni sombre = l’encre ancienne, trait rouge net dessus`,
        note: identique ? 'La dette B54 semble soldée : à reclasser.' : 'Dette B54 CONNUE (registre docs/dettes-zoom-phase2.md), reproduite au rejeu (rejeu-J9, 3 gardes anti-artefact vertes) : ce n’est pas un défaut de dessin ni un recouvrement légitime — l’export recouvre le trait frais par le mesh de loupe (cible d’extraction sans depth buffer, src/exporter.ts → r.extract.canvas). PDF non mesuré par ce parcours.',
      }
    },
  },
}
