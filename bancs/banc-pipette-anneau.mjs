/**
 * BANC DE LA PIPETTE ANNULAIRE (bloc 7, T4) — `docs/ui-procreate/2-calques-
 * couleurs.md` § C : la loupe devient un ANNEAU de 112 px, épais de 18, au
 * centre ÉVIDÉ de 76 (le pixel visé reste visible), réticule de 1 px blanc ombré
 * aux bras de 6, moitié HAUTE = la couleur visée, moitié BASSE = la couleur
 * courante, étiquette hexa conservée ; ⇧ tenu = bandeau de 28 px « Prélèvement :
 * calque actif » centré sous la barre haute, aucun bandeau en portée par défaut.
 *
 * Par les vrais contrôles (`⌥` et `⇧` tenus au clavier réel, souris réelle de
 * Chrome headless), lu AU RENDU :
 *  (P) PIXELS — une capture avec la loupe, comparée à la même sans loupe : DANS
 *      le centre évidé, l'écran est celui du dessin (au-dessus du trait comme
 *      sur le papier) ; le pixel visé lui-même est intact ; dans l'anneau, la
 *      moitié haute est la couleur lue par la pipette, la moitié basse la
 *      couleur courante ; les bras du réticule sont blancs, le liseré extérieur
 *      clair ;
 *  (G) GÉOMÉTRIE — loupe 112 × 112 centrée sur la pointe, masque radial
 *      présent, réticule 19 × 19 dont le centre est le pixel de la pointe,
 *      étiquette hexa sous l'anneau qui dit la couleur lue ;
 *  (B) BANDEAU — absent sans ⇧ ; ⇧ tenu : visible, 28 px, centré sous la barre
 *      haute, texte exact ; ⇧ relâché : parti ; `⌥` relâché : loupe et bandeau
 *      partis ;
 *  (C) CHEMIN CHAUD — un balayage de 60 `pointermove` sous `⌥` : par frame, au
 *      plus UN `transform` écrit et au plus UN `background`, aucune autre
 *      propriété ; au plus une lecture GPU par frame ; coût du gestionnaire par
 *      événement (médiane), noté base contre patch.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : masque de l'anneau retiré
 * (le centre se couvre) ; bandeau lu « visible » ⇧ relâché ; un second
 * `transform` écrit par événement (la borne T10 doit le voir) ; moitiés
 * inversées.
 *
 * ROUGE SUR LA BASE (77c838e) : disque PLEIN de 84 px qui couvre le pixel visé,
 * pas de réticule, pas de bandeau.
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4266/ npm run banc:pipette-anneau
 *   ENCRE_CAPTURES=dossier ENCRE_ETIQUETTE=patch …   captures sombre + clair
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { mkdirSync } from 'node:fs'
import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-pipette-anneau')
if (new URL(BASE).port === '7331') throw new Error('banc-pipette-anneau : port protégé')
const CAPTURES = process.env.ENCRE_CAPTURES ?? null
const ETIQUETTE = process.env.ENCRE_ETIQUETTE ?? 'sous-test'
if (CAPTURES !== null) mkdirSync(CAPTURES, { recursive: true })
const W = 1320
const H = 840
/** La SPEC, en px écran. */
const DIAMETRE = 112
const R_INT = 38
const BRAS = 6

/* ───────────────────────────── pixels ───────────────────────────── */

/** Le décodeur de `banc-stage-repos.mjs` (lui-même d'`aplat-rendu`), recopié. */
function decoderPng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('capture : ce n’est pas un PNG')
  let o = 8
  let w = 0
  let h = 0
  let prof = 0
  let type = 0
  let entrelace = 0
  const idat = []
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o)
    const nom = buf.toString('latin1', o + 4, o + 8)
    const d = buf.subarray(o + 8, o + 8 + len)
    if (nom === 'IHDR') {
      w = d.readUInt32BE(0)
      h = d.readUInt32BE(4)
      prof = d[8]
      type = d[9]
      entrelace = d[12]
    } else if (nom === 'IDAT') idat.push(d)
    else if (nom === 'IEND') break
    o += 12 + len
  }
  if (prof !== 8 || entrelace !== 0 || (type !== 6 && type !== 2)) {
    throw new Error(`capture : PNG non géré (profondeur ${prof}, type ${type}, entrelacement ${entrelace})`)
  }
  const bpp = type === 6 ? 4 : 3
  const brut = zlib.inflateSync(Buffer.concat(idat))
  const out = Buffer.alloc(w * h * bpp)
  let p = 0
  for (let y = 0; y < h; y++) {
    const filtre = brut[p++]
    const lig = y * w * bpp
    const prec = (y - 1) * w * bpp
    for (let i = 0; i < w * bpp; i++) {
      const x = brut[p + i]
      const a = i >= bpp ? out[lig + i - bpp] : 0
      const b = y > 0 ? out[prec + i] : 0
      const c = i >= bpp && y > 0 ? out[prec + i - bpp] : 0
      let v
      if (filtre === 0) v = x
      else if (filtre === 1) v = x + a
      else if (filtre === 2) v = x + b
      else if (filtre === 3) v = x + ((a + b) >> 1)
      else {
        const pa = Math.abs(b - c)
        const pb = Math.abs(a - c)
        const pc = Math.abs(a + b - 2 * c)
        v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)
      }
      out[lig + i] = v & 255
    }
    p += w * bpp
  }
  const px = (x, y) => {
    const k = (y * w + x) * bpp
    return [out[k], out[k + 1], out[k + 2]]
  }
  return { w, h, px }
}
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const rgbCss = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c ?? ''); return m === null ? null : m[1].split(',').slice(0, 3).map(Number) }

/** Capture carrée de 2 × M px centrée sur (x, y), décodée. */
const M = 70
async function zone(page, x, y) {
  const buf = await page.screenshot({ clip: { x: x - M, y: y - M, width: 2 * M, height: 2 * M } })
  return decoderPng(buf)
}

/* ─────────────────────────── outillage ─────────────────────────── */

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

/** Ce que la loupe et le bandeau montrent, lu au rendu. */
const lireLoupe = (page) =>
  page.evaluate(() => {
    const l = document.getElementById('loupe')
    const b = (e) => { if (e === null || e.getClientRects().length === 0) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 } }
    const a = l.querySelector('.loupe-anneau')
    const ret = l.querySelector('.loupe-reticule')
    const hx = document.getElementById('loupe-hexa')
    const p = document.getElementById('pipette-portee')
    const tb = document.getElementById('topbar')?.getBoundingClientRect()
    return {
      visible: getComputedStyle(l).display !== 'none',
      loupe: b(l),
      masque: a === null ? null : (getComputedStyle(a).maskImage || getComputedStyle(a).webkitMaskImage || ''),
      reticule: b(ret),
      hexa: { t: hx?.textContent ?? null, b: b(hx) },
      bandeau: p === null ? null : { visible: getComputedStyle(p).display !== 'none', b: b(p), t: p.textContent.trim() },
      barreBas: tb?.bottom ?? null,
      pipette: window.__encre.pipette(),
      courante: getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor,
    }
  })

/** Un trait épais, panneau fermé : une ENCRE à viser sur un papier clair. */
async function tracer(page, cdp, x0, y0, x1, y1) {
  const pts = segment(x0, y0, x1, y1, 30, 0.9)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
}

async function capture(page, x, y, nom) {
  if (CAPTURES === null) return
  for (const app of ['sombre', 'clair']) {
    await page.evaluate((a) => { if (a === 'clair') document.documentElement.dataset.apparence = 'clair'; else delete document.documentElement.dataset.apparence }, app)
    await frame(page, 2)
    await page.screenshot({ path: `${CAPTURES}/${ETIQUETTE}-${nom}-${app}.png`, clip: { x: x - 110, y: y - 110, width: 220, height: 240 } })
  }
  await page.evaluate(() => { delete document.documentElement.dataset.apparence })
  await frame(page, 2)
}

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('PIPETTE ANNULAIRE (bloc 7, T4)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
  try {
    // Un trait BLEU épais (y 370 → 430), puis la couleur courante ROUGE.
    await choisirOutil(page, 'pinceau')
    await reglerTaille(page, 60)
    await page.keyboard.press('3')
    await tracer(page, cdp, 300, 400, 1000, 400)
    await page.keyboard.press('2')
    await frame(page, 2)
    // Le bord HAUT du trait sous la pointe : le centre évidé voit le papier en
    // haut et l'encre en bas.
    const X = 640
    // Trouve le bord haut réel du trait à x = X : premier pixel d'encre en descendant.
    const sans0 = await zone(page, X, 400)
    let bordHaut = null
    for (let y = 0; y < 2 * M; y++) {
      const c = sans0.px(M, y)
      if (c[2] > c[0] + 60) { bordHaut = 400 - M + y; break }
    }
    if (bordHaut === null) throw new Error('prémisse : aucun trait bleu sous la pointe')
    const Y = bordHaut + 6 // la pointe 6 px dans l'encre, le papier à 6 px au-dessus
    j.cas('PRÉMISSE — un trait bleu sous la pointe, papier au-dessus', 'bord trouvé', `bord haut y = ${bordHaut}`, true)

    await section(j, '(P)(G) l’anneau', async () => {
      await page.mouse.move(X - 200, Y - 200)
      await frame(page, 2)
      const sans = await zone(page, X, Y)
      await page.keyboard.down('Alt')
      await page.mouse.move(X - 2, Y, { steps: 3 })
      await page.mouse.move(X, Y)
      await page.waitForTimeout(250)
      await frame(page, 4)
      const avec = await zone(page, X, Y)
      const l = await lireLoupe(page)
      const hex = l.pipette.hex
      const courante = rgbCss(l.courante)
      j.cas('(G) loupe visible, 112 × 112, centrée sur la pointe', `${DIAMETRE}² · centre (${X}, ${Y})`,
        l.loupe, l.visible && l.loupe !== null && Math.abs(l.loupe.w - DIAMETRE) < 0.6 && Math.abs(l.loupe.h - DIAMETRE) < 0.6 && Math.abs(l.loupe.cx - X) <= 0.6 && Math.abs(l.loupe.cy - Y) <= 0.6)
      j.cas('(G) l’anneau porte un masque RADIAL (centre évidé)', 'radial-gradient', l.masque, /radial-gradient/.test(l.masque ?? ''))
      j.cas('(G) réticule 19 × 19 dont le centre est le PIXEL de la pointe', `centre (${X + 0.5}, ${Y + 0.5})`, l.reticule,
        l.reticule !== null && Math.abs(l.reticule.w - 19) < 0.6 && Math.abs(l.reticule.cx - (X + 0.5)) <= 0.6 && Math.abs(l.reticule.cy - (Y + 0.5)) <= 0.6)
      j.cas('(G) étiquette hexa SOUS l’anneau, qui dit la couleur lue', `« ${hex} » sous y ${Y + DIAMETRE / 2}`, l.hexa,
        typeof hex === 'string' && hex !== '' && (l.hexa.t ?? '').startsWith(hex) && l.hexa.b !== null && l.hexa.b.y >= Y + DIAMETRE / 2 - 0.5)
      // (P) DANS le centre évidé : l'écran est celui du dessin, papier ET encre.
      const sondes = [[0, 0, 'le pixel visé'], [0, -20, 'papier au-dessus'], [0, 22, 'encre au-dessous'], [-22, 8, 'à gauche'], [22, 8, 'à droite'], [-14, -24, 'en haut à gauche']]
      const mesures = sondes.map(([dx, dy, nom]) => ({ nom, sans: sans.px(M + dx, M + dy), avec: avec.px(M + dx, M + dy), e: ecart(sans.px(M + dx, M + dy), avec.px(M + dx, M + dy)) }))
      const pixelVise = mesures[0]
      j.cas('(P) le PIXEL VISÉ est intact sous la loupe', 'écart ≤ 24 (réticule ombré à 3 px)', pixelVise, pixelVise.e <= 24)
      j.cas('(P) le CENTRE ÉVIDÉ montre le dessin : papier au-dessus du trait, encre au-dessous', 'écart ≤ 6 partout', mesures.slice(1).map((m) => [m.nom, m.e]),
        mesures.slice(1).every((m) => m.e <= 6) && ecart(mesures[1].sans, mesures[2].sans) > 60)
      // (P) l'ANNEAU : r = 47 (milieu de 38 → 56), en haut et en bas.
      const haut = [[0, -47], [-30, -36], [30, -36]].map(([dx, dy]) => avec.px(M + dx, M + dy))
      const bas = [[0, 47], [-30, 36], [30, 36]].map(([dx, dy]) => avec.px(M + dx, M + dy))
      const vise = hex === '' ? null : hexRgb(hex)
      j.cas('(P) moitié HAUTE de l’anneau = la couleur VISÉE (lue par la pipette)', hex, haut, vise !== null && haut.every((c) => ecart(c, vise) <= 8))
      j.cas('(P) moitié BASSE de l’anneau = la couleur COURANTE', l.courante, bas, courante !== null && bas.every((c) => ecart(c, courante) <= 8))
      j.cas('CONTRE-PREUVE — moitiés inversées (haut lu = courante)', 'courante', haut, courante !== null && haut.every((c) => ecart(c, courante) <= 8), { contrePreuve: true })
      // (P) réticule : bras blancs ; liseré extérieur clair.
      const bras = [[0, -8], [0, 8], [-8, 0], [8, 0]].map(([dx, dy]) => avec.px(M + dx, M + dy))
      j.cas('(P) les quatre BRAS du réticule sont blancs (6 px, à 3 px du centre)', '≥ 225 sur R, V et B', bras, bras.every((c) => Math.min(...c) >= 225))
      const lisere = avec.px(M, M - 55)
      j.cas('(P) liseré extérieur CLAIR au bord de l’anneau', 'luminosité ≥ 200', lisere, Math.min(...lisere) >= 200)
      await capture(page, X, Y, 'anneau')
      // CONTRE-PREUVE sur le PRODUIT : masque retiré, le centre se couvre.
      await page.evaluate(() => { const a = document.querySelector('#loupe .loupe-anneau'); if (a) { a.style.mask = 'none'; a.style.webkitMask = 'none' } else { const l = document.getElementById('loupe'); l.style.outline = '0' } })
      await frame(page, 2)
      const sab = await zone(page, X, Y)
      const sabE = sondes.slice(1).map(([dx, dy]) => ecart(sans.px(M + dx, M + dy), sab.px(M + dx, M + dy)))
      j.cas('CONTRE-PREUVE — masque de l’anneau retiré : le centre lu « montre le dessin »', 'écart ≤ 6 partout', sabE, sabE.every((e) => e <= 6), { contrePreuve: true })
      await page.evaluate(() => { const a = document.querySelector('#loupe .loupe-anneau'); if (a) { a.style.mask = ''; a.style.webkitMask = '' } })
      await page.keyboard.up('Alt')
      await page.mouse.move(X + 1, Y)
      await frame(page, 3)
    })

    await section(j, '(B) le bandeau de portée', async () => {
      // Sans ⇧ : pas de bandeau.
      await page.keyboard.down('Alt')
      await page.mouse.move(X + 4, Y, { steps: 2 })
      await page.waitForTimeout(150)
      let l = await lireLoupe(page)
      j.cas('(B) portée par défaut (⌥ seul) : AUCUN bandeau', 'absent', l.bandeau, l.visible && (l.bandeau === null || !l.bandeau.visible))
      // ⇧ tenu.
      await page.keyboard.down('Shift')
      await page.mouse.move(X + 6, Y, { steps: 2 })
      await page.waitForTimeout(200)
      await frame(page, 2)
      l = await lireLoupe(page)
      const bd = l.bandeau
      j.cas('(B) ⇧ tenu : bandeau « Prélèvement : calque actif », 28 px, centré, 8 px sous la barre haute', `visible · 28 · centre ${W / 2} · haut ${l.barreBas + 8}`,
        bd, bd !== null && bd.visible && bd.t === 'Prélèvement : calque actif' && Math.abs(bd.b.h - 28) < 0.6 && Math.abs(bd.b.cx - W / 2) <= 1 && Math.abs(bd.b.y - (l.barreBas + 8)) <= 1)
      j.cas('(B) ⇧ tenu : la sonde dit la même portée', 'calque actif', l.pipette.portee, l.pipette.portee === 'calque actif')
      await capture(page, X, Y, 'portee')
      if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/${ETIQUETTE}-bandeau.png`, clip: { x: W / 2 - 220, y: 0, width: 440, height: 110 } })
      // ⇧ relâché.
      await page.keyboard.up('Shift')
      await page.mouse.move(X + 4, Y, { steps: 2 })
      await page.waitForTimeout(200)
      l = await lireLoupe(page)
      j.cas('(B) ⇧ relâché : le bandeau part, la loupe reste', 'loupe · pas de bandeau', { loupe: l.visible, bandeau: l.bandeau?.visible }, l.visible && (l.bandeau === null || !l.bandeau.visible))
      j.cas('CONTRE-PREUVE — le bandeau lu « visible » ⇧ relâché', 'visible', l.bandeau?.visible, l.bandeau?.visible === true, { contrePreuve: true })
      // ⇧ puis ⌥ relâché : tout part.
      await page.keyboard.down('Shift')
      await page.mouse.move(X + 6, Y, { steps: 2 })
      await page.waitForTimeout(150)
      await page.keyboard.up('Alt')
      await page.mouse.move(X + 8, Y, { steps: 2 })
      await page.waitForTimeout(200)
      l = await lireLoupe(page)
      await page.keyboard.up('Shift')
      j.cas('(B) ⌥ relâché ⇧ tenu : loupe ET bandeau partis', 'rien', { loupe: l.visible, bandeau: l.bandeau?.visible }, !l.visible && (l.bandeau === null || !l.bandeau.visible))
    })

    await section(j, '(C) chemin chaud', async () => {
      await page.keyboard.down('Alt')
      await page.mouse.move(X, Y)
      await page.waitForTimeout(200)
      // Sonde : mutations de style par frame, et coût du gestionnaire par événement.
      const balayage = async (saboter, shift = false) => {
        await page.evaluate((sab) => {
          const l = document.getElementById('loupe')
          const s = { frames: [], courant: { transform: 0, background: 0, autres: 0 }, couts: [] }
          window.__sondeLoupe = s
          let avant = new Map()
          const lire = (e) => ({ transform: e.style.transform, background: e.style.background, reste: e.style.cssText.replace(/transform:[^;]*;?|background[^;]*;?/g, '') })
          const cibles = [l, ...l.querySelectorAll('*'), document.getElementById('pipette-portee')].filter(Boolean)
          for (const e of cibles) avant.set(e, lire(e))
          const mo = new MutationObserver((ms) => {
            for (const m of ms) {
              if (m.attributeName !== 'style') { s.courant.autres++; continue }
              const v = lire(m.target)
              const a = avant.get(m.target) ?? {}
              if (v.transform !== a.transform) s.courant.transform++
              if (v.background !== a.background) s.courant.background++
              if (v.reste !== a.reste) s.courant.autres++
              avant.set(m.target, v)
            }
          })
          mo.observe(l, { attributes: true, subtree: true })
          const p = document.getElementById('pipette-portee')
          if (p) mo.observe(p, { attributes: true })
          s.mo = mo
          const tick = () => {
            mo.takeRecords().forEach(() => {})
            s.frames.push({ ...s.courant })
            s.courant = { transform: 0, background: 0, autres: 0 }
            if (!s.fini) requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
          if (sab) {
            s.sab = (ev) => { l.style.transform = `translate(${ev.clientX + 0.25}px, ${ev.clientY}px)` }
            window.addEventListener('pointermove', s.sab, true)
          }
        }, saboter)
        const l0 = (await page.evaluate(() => window.__encre.pipette().lectures))
        // 60 pointermove FABRIQUÉS sur la surface, chronométrés UN PAR UN : le coût
        // du gestionnaire, pas celui de la frame.
        const res = await page.evaluate(async ([x, y, sh]) => {
          const cv = document.querySelector('#app canvas')
          const couts = []
          for (let i = 0; i < 60; i++) {
            const t0 = performance.now()
            // Le bord du trait traversé toutes les DEUX frames (papier ↔ encre) : la
            // couleur visée change, le `background` de l'anneau doit s'écrire.
            cv.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x + (i % 20) * 3, clientY: y + ((i >> 2) % 2 === 0 ? -20 : 10), altKey: true, shiftKey: sh, pointerType: 'mouse', pointerId: 1, isPrimary: true }))
            couts.push(performance.now() - t0)
            if (i % 2 === 1) await new Promise((r) => requestAnimationFrame(r))
          }
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
          const s = window.__sondeLoupe
          s.fini = true
          s.mo.disconnect()
          if (s.sab) window.removeEventListener('pointermove', s.sab, true)
          couts.sort((a, b) => a - b)
          const f = s.frames.filter((x) => x.transform + x.background + x.autres > 0)
          return {
            frames: s.frames.length,
            framesEcrites: f.length,
            maxTransform: Math.max(0, ...s.frames.map((x) => x.transform)),
            maxBackground: Math.max(0, ...s.frames.map((x) => x.background)),
            backgrounds: s.frames.reduce((n, x) => n + x.background, 0),
            autres: s.frames.reduce((n, x) => n + x.autres, 0),
            coutMedian: +couts[couts.length >> 1].toFixed(4),
            coutP90: +couts[Math.floor(couts.length * 0.9)].toFixed(4),
          }
        }, [X - 30, Y, shift])
        const l1 = await page.evaluate(() => window.__encre.pipette().lectures)
        return { ...res, lectures: l1 - l0 }
      }
      const r = await balayage(false)
      j.cas('(C) 60 pointermove (bord du trait traversé) : au plus UN transform et UN background écrits par frame, rien d’autre', '≤ 1 · ≤ 1 · 0 autre · des backgrounds écrits',
        r, r.framesEcrites > 0 && r.maxTransform <= 1 && r.maxBackground <= 1 && r.autres === 0 && r.backgrounds > 0)
      j.cas('(C) au plus une lecture GPU par frame (borne T10)', `lectures ≤ frames (${r.frames})`, r.lectures, r.lectures >= 1 && r.lectures <= r.frames)
      j.note(`coût du gestionnaire pointermove sous ⌥ : médiane ${r.coutMedian} ms · p90 ${r.coutP90} ms (${r.frames} frames, ${r.framesEcrites} écrites)`)
      const rs = await balayage(true)
      j.cas('CONTRE-PREUVE — un second transform écrit par événement : la borne doit le voir', '≤ 1 transform par frame', rs.maxTransform, rs.maxTransform <= 1, { contrePreuve: true })
      // La même borne ⇧ TENU (portée « calque actif », bandeau affiché).
      await page.keyboard.down('Shift')
      await page.mouse.move(X + 1, Y)
      await page.waitForTimeout(200)
      const rsh = await balayage(false, true)
      await page.keyboard.up('Shift')
      j.cas('(C) la même borne ⇧ TENU : au plus UN transform et UN background par frame, rien d’autre, lectures ≤ frames', '≤ 1 · ≤ 1 · 0 autre · lectures ≤ frames',
        rsh, rsh.framesEcrites > 0 && rsh.maxTransform <= 1 && rsh.maxBackground <= 1 && rsh.autres === 0 && rsh.lectures >= 1 && rsh.lectures <= rsh.frames)
      j.note(`⇧ tenu — coût du gestionnaire : médiane ${rsh.coutMedian} ms · p90 ${rsh.coutP90} ms`)
      await page.keyboard.up('Alt')
      await page.mouse.move(X + 1, Y)
    })
    await section(j, '(D) ⇧ sans bouger', async () => {
      // Un calque ACTIF VIDE par-dessus le trait : composite = encre, calque actif = rien.
      // La portée change donc VRAIMENT ce que la pipette lit.
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      await frame(page, 2)
      const Xd = X + 10
      const Yd = Y + 20
      await page.mouse.move(Xd - 3, Yd)
      await page.keyboard.down('Alt')
      await page.mouse.move(Xd, Yd, { steps: 2 })
      await page.waitForTimeout(250)
      let l = await lireLoupe(page)
      j.cas('(D) PRÉMISSE — ⌥ seul sur le trait, calque actif vide au-dessus : composite lu, pas de bandeau', 'hex bleu · composite · pas de bandeau',
        { hex: l.pipette.hex, portee: l.pipette.portee, bandeau: l.bandeau?.visible }, l.pipette.hex !== '' && l.pipette.portee === 'composite' && l.bandeau?.visible !== true)
      const hexComposite = l.pipette.hex
      // ⇧ PRESSÉ, la souris IMMOBILE.
      await page.keyboard.down('Shift')
      await page.waitForTimeout(250)
      await frame(page, 3)
      l = await lireLoupe(page)
      j.cas('(D) ⇧ pressé SANS bouger : le bandeau s’allume, la portée passe au calque actif (rien ici)', 'bandeau · calque actif · hex vide · étiquette « rien ici »',
        { bandeau: l.bandeau?.visible, portee: l.pipette.portee, hex: l.pipette.hex, etiquette: l.hexa.t },
        l.bandeau?.visible === true && l.pipette.portee === 'calque actif' && l.pipette.hex === '' && /rien ici/.test(l.hexa.t ?? ''))
      j.cas('CONTRE-PREUVE — le bandeau lu « éteint » après ⇧ pressé sans bouger', 'éteint', l.bandeau?.visible, l.bandeau?.visible !== true, { contrePreuve: true })
      // ⇧ RELÂCHÉ, la souris IMMOBILE.
      await page.keyboard.up('Shift')
      await page.waitForTimeout(250)
      await frame(page, 3)
      l = await lireLoupe(page)
      j.cas('(D) ⇧ relâché SANS bouger : le bandeau s’éteint, le composite est relu', `pas de bandeau · composite · ${hexComposite}`,
        { bandeau: l.bandeau?.visible, portee: l.pipette.portee, hex: l.pipette.hex }, l.bandeau?.visible !== true && l.pipette.portee === 'composite' && l.pipette.hex === hexComposite)
      // ⌥+⇧+CLIC sans mouvement : prélevé sur le calque ACTIF (vide) → refus dit, couleur inchangée.
      await page.keyboard.down('Shift')
      await page.waitForTimeout(200)
      const avantCouleur = (await lireLoupe(page)).courante
      await page.mouse.down()
      await page.mouse.up()
      await page.waitForTimeout(200)
      const toast = await page.evaluate(() => { const t = document.getElementById('toast'); return t?.classList.contains('visible') ? t.textContent : '' })
      const apres = await lireLoupe(page)
      await page.keyboard.up('Shift')
      await page.keyboard.up('Alt')
      j.cas('(D) ⌥+⇧+clic SANS mouvement : prélevé sur le calque actif (vide) — refus dit, couleur courante inchangée', 'toast « Rien à prélever » · couleur identique',
        { toast, avant: avantCouleur, apres: apres.courante }, /Rien à prélever/.test(toast) && apres.courante === avantCouleur)
    })
    await section(j, '(E) ⇧ hors loupe et en autorépétition', async () => {
      const Xe = X + 30
      // ⌥ relâché AVANT ⇧ : la loupe s'éteint, ⇧ ne rallume rien.
      await page.mouse.move(Xe - 3, Y)
      await page.keyboard.down('Alt')
      await page.mouse.move(Xe, Y, { steps: 2 })
      await page.waitForTimeout(200)
      const vue = (await lireLoupe(page)).visible
      await page.keyboard.up('Alt')
      await page.waitForTimeout(150)
      const l0 = (await lireLoupe(page)).pipette.lectures
      await page.keyboard.down('Shift')
      await page.waitForTimeout(250)
      await frame(page, 3)
      const l = await lireLoupe(page)
      await page.keyboard.up('Shift')
      j.cas('(E) ⌥ relâché AVANT ⇧ : rien ne se rallume (ni loupe, ni bandeau, ni lecture)', 'loupe vue puis éteinte · rien après ⇧',
        { vueAvant: vue, loupe: l.visible, bandeau: l.bandeau?.visible, lectures: l.pipette.lectures - l0 },
        vue && !l.visible && l.bandeau?.visible !== true && l.pipette.lectures === l0)
      // ⇧ en AUTORÉPÉTITION, souris immobile : une seule lecture (le changement de portée).
      await page.keyboard.down('Alt')
      await page.mouse.move(Xe + 2, Y, { steps: 2 })
      await page.waitForTimeout(300)
      await frame(page, 3)
      const r0 = (await lireLoupe(page)).pipette.lectures
      await page.keyboard.down('Shift')
      await page.evaluate(async () => {
        for (let i = 0; i < 20; i++) {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey: true, repeat: true }))
          await new Promise((r) => setTimeout(r, 16))
        }
      })
      await page.waitForTimeout(250)
      await frame(page, 3)
      const r = await lireLoupe(page)
      await page.keyboard.up('Shift')
      await page.keyboard.up('Alt')
      j.cas('(E) ⇧ tenu en AUTORÉPÉTITION (1 + 20 keydown), souris immobile : au plus UNE lecture, bandeau allumé', '≤ 1 lecture · bandeau',
        { lectures: r.pipette.lectures - r0, bandeau: r.bandeau?.visible, portee: r.pipette.portee }, r.pipette.lectures - r0 <= 1 && r.bandeau?.visible === true)
    })
    j.cas('aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
