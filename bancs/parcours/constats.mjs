/**
 * PARCOURS « constats » — les constats n°28, 29, 30 et 32 du gate manuel de
 * Reda (2026-08-26, `docs/gate-manuel-constats.md` L2228-2310), REJOUÉS en
 * scripté sur le vrai Chrome headless, par les vrais contrôles (panneau de
 * calques au clic droit, palette par ses pastilles, barre haute, poignées de la
 * boîte de sélection lues sur `__encre.poignees()`).
 *
 * Le but est INVERSE des autres onglets : un KO ici est un SUCCÈS de
 * reproduction — il donne à la correction une repro scriptée. Chaque parcours
 * rend « reproduit / non reproduit » avec la mesure qui le dit.
 *
 * Les pixels de l'écran sont lus par `app.renderer.extract.pixels` sur la
 * scène (le MÊME chemin que la pipette, main.ts `lireLoupe`) : c'est ce que
 * l'œil voit, calques composés, meshes de glissement compris — l'export PNG,
 * lui, ne passe pas par les meshes du geste. Les captures sont regardées en plus.
 */

import { frame, geste, relacher, segment } from '../harnais.mjs'
import { choisirModeSelection, choisirOutil, contour, etat, obstacle, reglerTaille } from '../pilote.mjs'

export const ONGLET = 'constats'

const sleep = (page, ms) => page.waitForTimeout(ms)

/* ───────────────────────────── outillage commun ───────────────────────────── */

/** Un tracé au canvas : garde de prémisse (obstacle) puis geste de confiance. */
async function tracer(ctx, pts, o = {}) {
  const g = await obstacle(ctx.page, pts)
  if (g !== null) throw new Error(`geste masqué : ${g}`)
  await geste(ctx.cdp, pts, { type: 'pen', ...o })
  await frame(ctx.page, 4)
}

/** Les traits VIVANTS, avec leurs deux extrémités en MONDE et leur calque. */
const vivants = (page) =>
  page.evaluate(() =>
    window.__encre.strokes
      .filter((s) => !s.deleted)
      .map((s) => {
        const n = s.points.length / 3
        const p = (i) => [s.originX + s.points[i * 3] / s.drawZoom, s.originY + s.points[i * 3 + 1] / s.drawZoom]
        return {
          id: s.id,
          layerId: s.layerId,
          color: s.color,
          alock: s.alphaLocked === true,
          erase: s.erase === true,
          n,
          a: p(0),
          b: p(n - 1),
          ox: s.originX,
          oy: s.originY,
          bbox: [s.wx0, s.wy0, s.wx1, s.wy1],
        }
      }),
  )

/** Angle (degrés, (−180, 180]) du vecteur a→b. */
const angleDeg = (a, b) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
const normDeg = (d) => ((((d + 180) % 360) + 360) % 360) - 180

/** Les calques tels que le document les porte. */
const calques = (page) => page.evaluate(() => window.__encre.state().calques.map((l) => ({ id: l.id, name: l.name, alphaLock: l.alphaLock === true, visible: l.visible })))
const actif = (page) => page.evaluate(() => window.__encre.state().actif)

/* ───── panneau de calques, par ses VRAIS contrôles (clic, clic droit, menu) ───── */

async function ouvrirCalques(page, ouvert = true) {
  const est = () => page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
  for (let i = 0; i < 3 && (await est()) !== ouvert; i++) {
    await page.click('#btn-calques')
    await sleep(page, 150)
  }
  if ((await est()) !== ouvert) throw new Error(`le panneau Calques ne ${ouvert ? 's’ouvre' : 'se ferme'} pas`)
  await frame(page, 2)
}

/** Sélecteur de la rangée d'un calque (data-stack = index d'empilement). */
async function rangee(page, layerId) {
  await ouvrirCalques(page) // un geste sur le canvas referme le panneau : on le rouvre à chaque lecture
  const idx = await page.evaluate((id) => window.__encre.stack.orderIndex(id), layerId)
  const sel = `#calques .rangée[data-stack="${idx}"]`
  if ((await page.$(sel)) === null) throw new Error(`rangée du calque ${layerId} introuvable (${sel})`)
  return sel
}

/** Active un calque en cliquant sa rangée. */
async function activerCalque(page, layerId) {
  const sel = await rangee(page, layerId)
  await page.click(`${sel} .nom`)
  await sleep(page, 120)
  await frame(page, 2)
  return actif(page)
}

/** Le bouton ＋ de l'entête : ajoute un calque, rend le nouvel id. */
async function ajouterCalque(page) {
  await ouvrirCalques(page)
  const avant = (await calques(page)).map((l) => l.id)
  const ok = await page.evaluate(() => {
    const b = [...document.querySelectorAll('#calques .entete button')].find((x) => x.textContent.trim() === '＋')
    if (!b) return false
    const r = b.getBoundingClientRect()
    return [r.x + r.width / 2, r.y + r.height / 2]
  })
  if (!ok) throw new Error('bouton ＋ du panneau introuvable')
  await page.mouse.click(ok[0], ok[1])
  await sleep(page, 150)
  await frame(page, 2)
  const apres = (await calques(page)).map((l) => l.id)
  const neuf = apres.filter((id) => !avant.includes(id))
  if (neuf.length !== 1) throw new Error(`＋ : ${neuf.length} calque(s) né(s)`)
  return neuf[0]
}

/** Clic droit sur la rangée d'un calque puis un item du menu, par son libellé. */
async function menuCalque(page, layerId, libelle) {
  const sel = await rangee(page, layerId)
  await page.click(`${sel} .nom`, { button: 'right' })
  await sleep(page, 120)
  const pos = await page.evaluate((lib) => {
    const m = document.getElementById('calque-menu')
    if (!m || m.style.display === 'none') return { erreur: 'menu fermé' }
    const b = [...m.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(lib))
    if (!b) return { erreur: `item « ${lib} » absent : ${[...m.querySelectorAll('button')].map((x) => x.textContent.trim()).join(' | ')}` }
    if (b.disabled) return { erreur: `item « ${lib} » désactivé` }
    const r = b.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, texte: b.textContent.trim() }
  }, libelle)
  if (pos.erreur) throw new Error(`menu calque : ${pos.erreur}`)
  await page.mouse.click(pos.x, pos.y)
  await sleep(page, 150)
  await frame(page, 3)
  return pos.texte
}

/** La vignette d'un calque : compte d'encre, empreinte, et un ASCII 44×15 à REGARDER. */
async function vignette(page, layerId) {
  const sel = await rangee(page, layerId)
  return page.evaluate((s) => {
    const cv = document.querySelector(`${s} .vignette canvas`)
    if (!cv) return null
    const w = cv.width
    const h = cv.height
    const d = cv.getContext('2d').getImageData(0, 0, w, h).data
    let n = 0
    let hash = 2166136261
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const a = d[(y * w + x) * 4 + 3]
        hash = Math.imul(hash ^ a, 16777619) >>> 0
        if (a > 40) { n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y }
      }
    }
    let angle = null
    if (n > 2) {
      const mx = sx / n, my = sy / n
      const cxx = sxx / n - mx * mx, cyy = syy / n - my * my, cxy = sxy / n - mx * my
      angle = +((0.5 * Math.atan2(2 * cxy, cxx - cyy) * 180) / Math.PI).toFixed(1)
    }
    const lignes = []
    const cw = 44, ch = 15
    for (let j = 0; j < ch; j++) {
      let l = ''
      for (let i = 0; i < cw; i++) {
        let enc = 0, tot = 0
        for (let y = Math.floor((j * h) / ch); y < Math.floor(((j + 1) * h) / ch); y++)
          for (let x = Math.floor((i * w) / cw); x < Math.floor(((i + 1) * w) / cw); x++) { tot++; if (d[(y * w + x) * 4 + 3] > 40) enc++ }
        l += enc === 0 ? '·' : enc * 2 >= tot ? '█' : '▒'
      }
      lignes.push(l)
    }
    return { w, h, n, hash: hash.toString(16), angle, ascii: lignes.join(' ⏎ ') }
  }, sel)
}

/* ───────────────────────── palette : une pastille RÉELLE ───────────────────────── */

/** Choisit une couleur par une pastille du panneau Couleur, rend son hex. */
async function choisirPastille(page, index) {
  const est = () => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
  for (let i = 0; i < 3 && !(await est()); i++) { await page.click('#btn-couleur'); await sleep(page, 150) }
  if (!(await est())) throw new Error('le panneau Couleur ne s’ouvre pas')
  const info = await page.evaluate((k) => {
    let bs = [...document.querySelectorAll('#palette .pastilles button')]
    if (bs.length === 0) bs = [...document.querySelectorAll('.pastilles button')]
    const b = bs[k]
    if (!b) return { erreur: `pastille ${k} absente (${bs.length} pastilles)` }
    const r = b.getBoundingClientRect()
    const m = /#[0-9a-fA-F]{6}/.exec(b.title ?? '')
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, hex: m ? m[0].toLowerCase() : null }
  }, index)
  if (info.erreur) throw new Error(info.erreur)
  await page.mouse.click(info.x, info.y)
  await sleep(page, 100)
  for (let i = 0; i < 3 && (await est()); i++) { await page.click('#btn-couleur'); await sleep(page, 150) }
  await frame(page, 2)
  const dot = await page.evaluate(() => getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
  return { hex: info.hex, dot }
}

/* ───────────────────── pixels de l'ÉCRAN (scène composée) ───────────────────── */

/**
 * Classe les pixels d'une fenêtre écran : `cibles` = { nom: '#rrggbb' } ; rend
 * un compte par cible, le papier (couleur du coin haut-gauche de la fenêtre),
 * « autre », et la bbox des pixels de chaque cible.
 */
async function pixels(page, fen, cibles, tol = 48) {
  return page.evaluate(
    ([f, c, t]) => {
      const E = window.__encre
      const app = E.app
      const R = app.screen.constructor
      const w0 = f[2] - f[0]
      const h0 = f[3] - f[1]
      let out
      try {
        out = app.renderer.extract.pixels({ target: app.stage, frame: new R(f[0], f[1], w0, h0), resolution: 1 })
      } catch (e) {
        return { erreur: String(e) }
      }
      const d = out.pixels
      const w = out.width
      const h = out.height
      const k = w / w0
      const hexs = Object.entries(c).map(([nom, hx]) => {
        const v = parseInt(hx.replace('#', ''), 16)
        return [nom, (v >> 16) & 255, (v >> 8) & 255, v & 255]
      })
      const pap = [d[0], d[1], d[2]]
      const res = { total: w * h, papier: 0, autre: 0, k, papierRef: pap }
      const bb = {}
      const cm = {}
      for (const [nom] of hexs) { res[nom] = 0; bb[nom] = [Infinity, Infinity, -Infinity, -Infinity]; cm[nom] = [0, 0] }
      const pres = (i, r, g, b) => Math.max(Math.abs(d[i] - r), Math.abs(d[i + 1] - g), Math.abs(d[i + 2] - b)) <= t
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4
          let pris = false
          for (const [nom, r, g, b] of hexs) {
            if (pres(i, r, g, b)) {
              res[nom]++
              const B = bb[nom]
              const sx = f[0] + x / k, sy = f[1] + y / k
              if (sx < B[0]) B[0] = sx
              if (sy < B[1]) B[1] = sy
              if (sx > B[2]) B[2] = sx
              if (sy > B[3]) B[3] = sy
              cm[nom][0] += sx
              cm[nom][1] += sy
              pris = true
              break
            }
          }
          if (pris) continue
          if (pres(i, pap[0], pap[1], pap[2])) res.papier++
          else res.autre++
        }
      }
      res.bbox = {}
      res.centre = {}
      for (const nom in bb) {
        res.bbox[nom] = bb[nom][0] === Infinity ? null : bb[nom].map((v) => Math.round(v))
        res.centre[nom] = res[nom] === 0 ? null : [Math.round(cm[nom][0] / res[nom]), Math.round(cm[nom][1] / res[nom])]
      }
      return res
    },
    [fen, cibles, tol],
  )
}

/** Une LIGNE de l'écran, en plages : « papier 250-299 · noir 300-420 · fill 421-880 » — pour lire où est quoi. */
async function ligneScan(page, y, x0, x1, cibles, tol = 30) {
  return page.evaluate(
    ([yy, a, b, c, t]) => {
      const E = window.__encre
      const app = E.app
      const R = app.screen.constructor
      const out = app.renderer.extract.pixels({ target: app.stage, frame: new R(a, yy, b - a, 1), resolution: 1 })
      const d = out.pixels, w = out.width, k = w / (b - a)
      const hexs = Object.entries(c).map(([nom, hx]) => { const v = parseInt(hx.replace('#', ''), 16); return [nom, (v >> 16) & 255, (v >> 8) & 255, v & 255] })
      const pap = [d[0], d[1], d[2]]
      const classe = (i) => {
        for (const [nom, r, g, bl] of hexs) if (Math.max(Math.abs(d[i] - r), Math.abs(d[i + 1] - g), Math.abs(d[i + 2] - bl)) <= t) return nom
        if (Math.max(Math.abs(d[i] - pap[0]), Math.abs(d[i + 1] - pap[1]), Math.abs(d[i + 2] - pap[2])) <= t) return 'papier'
        return 'autre'
      }
      const plages = []
      let cur = null, debut = 0
      for (let x = 0; x < w; x++) {
        const cl = classe(x * 4)
        if (cl !== cur) { if (cur !== null) plages.push(`${cur} ${Math.round(a + debut / k)}-${Math.round(a + (x - 1) / k)}`); cur = cl; debut = x }
      }
      plages.push(`${cur} ${Math.round(a + debut / k)}-${Math.round(a + (w - 1) / k)}`)
      // les plages « autre » d'un pixel (antialiasing) sont fondues pour la lisibilité
      return plages.filter((p) => !/^autre (\d+)-\1$/.test(p)).join(' · ')
    },
    [y, x0, x1, cibles, tol],
  )
}

/** Axe principal (degrés écran) des pixels d'une couleur dans une fenêtre. */
async function axeEncre(page, fen, hex, tol = 48) {
  return page.evaluate(
    ([f, hx, t]) => {
      const E = window.__encre
      const app = E.app
      const R = app.screen.constructor
      const w0 = f[2] - f[0]
      const h0 = f[3] - f[1]
      const out = app.renderer.extract.pixels({ target: app.stage, frame: new R(f[0], f[1], w0, h0), resolution: 1 })
      const d = out.pixels, w = out.width, h = out.height, k = w / w0
      const v = parseInt(hx.replace('#', ''), 16)
      const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255
      let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        if (Math.max(Math.abs(d[i] - r), Math.abs(d[i + 1] - g), Math.abs(d[i + 2] - b)) <= t) {
          const px = f[0] + x / k, py = f[1] + y / k
          n++; sx += px; sy += py; sxx += px * px; syy += py * py; sxy += px * py
        }
      }
      if (n < 3) return { n, angle: null, centre: null }
      const mx = sx / n, my = sy / n
      const cxx = sxx / n - mx * mx, cyy = syy / n - my * my, cxy = sxy / n - mx * my
      return { n, angle: +((0.5 * Math.atan2(2 * cxy, cxx - cyy) * 180) / Math.PI).toFixed(1), centre: [Math.round(mx), Math.round(my)] }
    },
    [fen, hex, tol],
  )
}

/** La couleur que le trait a À L'ÉCRAN : sa teinte de sélection s'il est sélectionné, sinon sa couleur. */
const couleurEcran = (page, id) => page.evaluate((k) => { const s = window.__encre.strokes[k]; return (s.selTint ?? s.color).toLowerCase() }, id)

/** Les poignées + le centre et l'angle de la boîte (arête nw→ne), en px écran. */
async function boite(page) {
  const p = await page.evaluate(() => window.__encre.poignees())
  if (p === null) return null
  const c = [(p.nw[0] + p.se[0]) / 2, (p.nw[1] + p.se[1]) / 2]
  return { ...p, centre: c, angle: +angleDeg(p.nw, p.ne).toFixed(1), largeur: +Math.hypot(p.ne[0] - p.nw[0], p.ne[1] - p.nw[1]).toFixed(1), hauteur: +Math.hypot(p.sw[0] - p.nw[0], p.sw[1] - p.nw[1]).toFixed(1) }
}

/** Un point écran est-il dans la boîte (tournée) ? Projection sur les axes nw→ne / nw→sw. */
function dansBoite(b, pt, marge = 3) {
  const ux = b.ne[0] - b.nw[0], uy = b.ne[1] - b.nw[1]
  const vx = b.sw[0] - b.nw[0], vy = b.sw[1] - b.nw[1]
  const L = Math.hypot(ux, uy), H = Math.hypot(vx, vy)
  const dx = pt[0] - b.nw[0], dy = pt[1] - b.nw[1]
  const s = (dx * ux + dy * uy) / L
  const t = (dx * vx + dy * vy) / H
  return s >= -marge && s <= L + marge && t >= -marge && t <= H + marge
}

/** Un arc de cercle échantillonné (px écran) autour de `c`, de a0 à a1 (radians). */
function arc(c, r, a0, a1, n = 30) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n
    out.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, 0.5])
  }
  return out
}

/**
 * Le champ d'angle de la barre, son MARQUEUR et la bulle de lecture.
 *
 * `marque: null` = le nœud n'existe pas dans le DOM (arbre d'avant le correctif
 * du n°28) : c'est une MESURE, pas une exception — une sonde qui lève emporte
 * les cas suivants et le rouge ne nomme plus rien.
 */
const lectureAngle = (page) =>
  page.evaluate(() => {
    const m = document.getElementById('sel-angle-marque')
    return {
      champ: document.getElementById('sel-angle').value,
      marque: m === null ? null : m.textContent,
      bulle: (() => { const e = document.getElementById('xform-angle'); return e && e.style.display !== 'none' ? e.textContent : null })(),
    }
  })

/** Le toast visible. */
const toast = (page) => page.evaluate(() => { const el = document.getElementById('toast'); return el && el.classList.contains('visible') ? el.textContent : null })

/** Le semis ?seed=1 pose UN trait loin du centre : on le laisse sur son calque. */
async function traitsDeCalque(page, layerId) {
  return (await vivants(page)).filter((s) => s.layerId === layerId)
}

/** Mode transformation : le bouton, puis vérifie que la sélection a survécu. */
async function outilTransform(page) {
  await page.click('#btn-transform')
  await sleep(page, 120)
  await frame(page, 2)
  return etat(page)
}

/* ───────────────────────────── les parcours ───────────────────────────── */

export const PARCOURS = {
  /**
   * N28 — « Bug rotation d'une sélection » (capture 01-rotation-selection.png :
   * boîte à −25°, trait fin gris, vignette). Prouve : ce que fait le nœud VERT
   * (rotation du contenu) et le nœud JAUNE (rotation du cadre seul) sur un trait
   * fin isolé sur son calque — angle de l'encre à l'écran (axe principal des
   * pixels), angle de la boîte (poignées), inclusion du trait dans la boîte,
   * champ d'angle, vignette du calque (empreinte + ASCII) — PENDANT le glisser
   * et après. Ne prouve PAS : quel nœud Reda a saisi (sa capture est au repos).
   */
  N28: {
    seed: 1,
    w: 1280, h: 1000,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      const GRIS = 3 // index de pastille à confirmer par son hex rendu

      // ─ Décor : un calque « tag » (traits noirs épais) + un calque du trait fin.
      await ouvrirCalques(page)
      const tag = await ajouterCalque(page)
      j.cas('calque tag actif', tag, await activerCalque(page, tag), (await actif(page)) === tag)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 28)
      for (const [a, b] of [[[300, 200], [700, 430]], [[320, 420], [690, 210]], [[500, 190], [520, 450]]]) {
        await tracer(ctx, segment(a[0], a[1], b[0], b[1], 24, 0.8))
      }
      const fin = await ajouterCalque(page)
      await activerCalque(page, fin)
      const coul = await choisirPastille(page, GRIS)
      j.cas('pastille choisie', 'hex lu sur le bouton = pastille de la sidebar', coul, coul.hex !== null)
      await choisirOutil(page, 'stylo')
      const taille = await reglerTaille(page, 3)
      // Le trait FIN : quasi horizontal, légèrement montant, à part du tag.
      const A = [380, 600], B = [620, 570]
      await tracer(ctx, segment(A[0], A[1], B[0], B[1], 30, 0.6))
      const t0 = await traitsDeCalque(page, fin)
      j.cas('trait fin posé sur son calque', 'un trait, taille 3, couleur de la pastille', { n: t0.length, taille, color: t0[0]?.color, hex: coul.hex }, t0.length === 1 && t0[0].color === coul.hex)
      const trait = t0[0]
      const angle0 = normDeg(angleDeg(trait.a, trait.b))
      const FEN = [200, 480, 800, 690]
      const enc0 = await axeEncre(page, FEN, coul.hex)
      j.cas('encre du trait fin à l’écran', `axe ≈ ${angle0.toFixed(1)}°`, enc0, enc0.n > 50 && Math.abs(normDeg(enc0.angle - angle0)) < 4)
      // Vignette au repos.
      await sleep(page, 1300); await frame(page, 3)
      const v0 = await vignette(page, fin)
      j.cas('vignette du calque du trait (repos)', 'encrée', { n: v0?.n, hash: v0?.hash, angle: v0?.angle }, !!v0 && v0.n > 10)
      j.note(`vignette AVANT : ${v0?.ascii}`)

      /**
       * LE PANNEAU SE REFERME AVANT TOUT GESTE AU CANVAS.
       *
       * `vignette()` passe par `rangee()`, qui OUVRE le panneau Calques ; et
       * depuis le constat n°32, le premier posé sur le canvas est CONSOMMÉ pour
       * refermer un popover ouvert. Sans cette ligne, le lasso ne traçait rien
       * et le parcours mesurait « sélection 0 » — un défaut de l'INSTRUMENT
       * lisible comme un défaut du moteur (leçon n°126).
       */
      await ouvrirCalques(page, false)
      j.cas('panneau Calques refermé avant le lasso', 'fermé (le 1er posé sur le canvas est consommé sinon, n°32)', await page.evaluate(() => document.getElementById('calques').classList.contains('ouvert')), (await page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))) === false)

      // ─ Lasso autour du trait fin, puis outil Transformation.
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      await tracer(ctx, contour([[340, 540], [660, 540], [660, 640], [340, 640], [340, 540]], 10))
      let e = await etat(page)
      j.cas('lasso → sélection du trait fin', 'sélection 1', { selection: e.selection, enAttente: e.enAttente }, e.selection === 1 && e.enAttente === 0)
      e = await outilTransform(page)
      j.cas('outil Transformation garde la sélection', 'sélection 1', { outilModele: e.outilModele, selection: e.selection }, e.selection === 1)
      const b0 = await boite(page)
      j.cas('boîte au repos', 'angle 0, contient les deux bouts', { angle: b0?.angle, centre: b0?.centre, rotate: b0?.rotate, boxrot: b0?.boxrot }, !!b0 && Math.abs(b0.angle) < 0.5)
      // Sélectionné, le trait est TEINTÉ à l'écran : c'est cette couleur qu'on cherche désormais.
      const TEINTE = await couleurEcran(page, trait.id)
      const encS = await axeEncre(page, FEN, TEINTE, 30)
      j.cas('trait sélectionné : sa teinte est visible à l’écran', `axe ≈ ${angle0.toFixed(1)}°`, { teinte: TEINTE, ...encS }, encS.n > 50 && Math.abs(normDeg(encS.angle - angle0)) < 4)
      await ctx.capture('avant')

      // ─ NŒUD VERT : rotation du contenu, −25° (sens antihoraire à l'écran).
      const rG = Math.hypot(b0.rotate[0] - b0.centre[0], b0.rotate[1] - b0.centre[1])
      const aG = Math.atan2(b0.rotate[1] - b0.centre[1], b0.rotate[0] - b0.centre[0])
      const cheminG = arc(b0.centre, rG, aG, aG - (25 * Math.PI) / 180, 30)
      const gene = await obstacle(page, cheminG)
      if (gene !== null) throw new Error(`arc du nœud vert masqué : ${gene}`)
      await geste(cdp, cheminG, { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const lecG = await lectureAngle(page)
      const bG = await boite(page)
      const encG = await axeEncre(page, FEN, TEINTE, 30)
      await ctx.capture('vert-pendant')
      j.cas('nœud vert PENDANT : lecture d’angle', '≈ −25°', lecG, Math.abs(Number(lecG.champ) + 25) <= 2)
      j.cas('nœud vert PENDANT : l’encre tourne avec le geste', `axe ≈ ${normDeg(angle0 - 25).toFixed(1)}°`, encG, encG.n > 50 && Math.abs(normDeg(encG.angle - (angle0 - 25))) < 4)
      j.note(`nœud vert PENDANT : la sonde poignees() rend la boîte de DÉPART (angle ${bG?.angle}) — elle ne porte pas la matrice du geste ; le cadre dessiné suit l'encre (capture vert-pendant)`)
      const fin1 = cheminG[cheminG.length - 1]
      await relacher(cdp, fin1[0], fin1[1])
      await frame(page, 4)
      const t1 = await traitsDeCalque(page, fin)
      const angle1 = normDeg(angleDeg(t1[0].a, t1[0].b))
      const b1 = await boite(page)
      const lec1 = await lectureAngle(page)
      const enc1 = await axeEncre(page, FEN, TEINTE, 30)
      await ctx.capture('vert-apres')
      j.cas('nœud vert APRÈS : le document est tourné', `≈ ${normDeg(angle0 - 25).toFixed(1)}°`, { avant: +angle0.toFixed(1), apres: +angle1.toFixed(1) }, Math.abs(normDeg(angle1 - (angle0 - 25))) <= 2.5)
      j.cas('nœud vert APRÈS : encre écran = document', `axe ≈ ${angle1.toFixed(1)}°`, enc1, enc1.n > 50 && Math.abs(normDeg(enc1.angle - angle1)) < 4)
      const boutsDedans = !!b1 && enc1.centre !== null && dansBoite(b1, enc1.centre) // centre de l'encre dans la boîte
      j.cas('nœud vert APRÈS : boîte et trait coïncident', 'centre de l’encre dans la boîte ; boîte = AABB ou boîte tournée', { boite: b1 && { angle: b1.angle, nw: b1.nw.map(Math.round), se: b1.se.map(Math.round), largeur: b1.largeur, hauteur: b1.hauteur }, encre: enc1.centre, champ: lec1.champ }, boutsDedans)
      await sleep(page, 1500); await frame(page, 3)
      const v1 = await vignette(page, fin)
      j.cas('nœud vert APRÈS : la vignette a changé', 'empreinte ≠ avant', { avant: v0?.hash, apres: v1?.hash, n: v1?.n }, !!v1 && v1.hash !== v0.hash)
      j.note(`vignette APRÈS nœud vert : ${v1?.ascii}`)
      await ouvrirCalques(page, false) // même raison qu'avant le premier lasso (n°32)
      const vert = { angle1, boite: b1, vignetteChangee: !!v1 && v1.hash !== v0.hash, champ: lec1.champ }

      // ─ ⌘Z : retour à l'angle initial (pour rejouer proprement le nœud jaune).
      await page.keyboard.press('Meta+z'); await frame(page, 4)
      const tz = await traitsDeCalque(page, fin)
      const angleZ = normDeg(angleDeg(tz[0].a, tz[0].b))
      j.cas('⌘Z rend l’angle initial', +angle0.toFixed(1), +angleZ.toFixed(1), Math.abs(normDeg(angleZ - angle0)) < 0.5)
      e = await etat(page)
      if (e.selection !== 1) {
        await choisirOutil(page, 'selection'); await choisirModeSelection(page, 'lasso')
        await tracer(ctx, contour([[340, 540], [660, 540], [660, 640], [340, 640], [340, 540]], 10))
        e = await outilTransform(page)
      }
      j.cas('sélection prête pour le nœud jaune', 'sélection 1', e.selection, e.selection === 1)

      // ─ NŒUD JAUNE : le cadre seul, −25° — c'est l'état de la capture de Reda.
      const bY0 = await boite(page)
      // PLACEMENT (cible du n°28) : le jaune est SOUS la boîte, le vert
      // AU-DESSUS — donc plus d'attrape « en premier en venant du haut ».
      const jauneSous = bY0.boxrot[1] > bY0.se[1] && bY0.boxrot[1] > bY0.sw[1]
      const vertSur = bY0.rotate[1] < bY0.nw[1] && bY0.rotate[1] < bY0.ne[1]
      j.cas(
        'nœud jaune SOUS la boîte, vert au-dessus (Procreate, handbook § 2)',
        'jaune au-delà du bord bas, vert au-delà du bord haut',
        { jaune: bY0.boxrot.map(Math.round), vert: bY0.rotate.map(Math.round), n: bY0.n.map(Math.round), s: bY0.s.map(Math.round) },
        jauneSous && vertSur,
      )
      const rY = Math.hypot(bY0.boxrot[0] - bY0.centre[0], bY0.boxrot[1] - bY0.centre[1])
      const aY = Math.atan2(bY0.boxrot[1] - bY0.centre[1], bY0.boxrot[0] - bY0.centre[0])
      const cheminY = arc(bY0.centre, rY, aY, aY - (25 * Math.PI) / 180, 30)
      const geneY = await obstacle(page, cheminY)
      if (geneY !== null) throw new Error(`arc du nœud jaune masqué : ${geneY}`)
      await geste(cdp, cheminY, { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const lecY = await lectureAngle(page)
      const bY = await boite(page)
      const encY = await axeEncre(page, FEN, await couleurEcran(page, trait.id), 30)
      await ctx.capture('jaune-pendant')
      const finY = cheminY[cheminY.length - 1]
      await relacher(cdp, finY[0], finY[1])
      await frame(page, 4)
      const tY = await traitsDeCalque(page, fin)
      const angleY = normDeg(angleDeg(tY[0].a, tY[0].b))
      const bY1 = await boite(page)
      const lecY1 = await lectureAngle(page)
      await sleep(page, 1500); await frame(page, 3)
      const vY = await vignette(page, fin)
      await ctx.capture('jaune-apres')
      const boutsY = await page.evaluate(([a, b]) => { const c = window.__encre.camera; return [[c.worldToScreenX(a[0], a[1]), c.worldToScreenY(a[0], a[1])], [c.worldToScreenX(b[0], b[1]), c.worldToScreenY(b[0], b[1])]] }, [tY[0].a, tY[0].b])
      const boutsDansJaune = !!bY1 && dansBoite(bY1, boutsY[0], 4) && dansBoite(bY1, boutsY[1], 4)
      // CIBLE 1 — LE CADRE RESTE ENGLOBANT : c'est le pixel que Reda a entouré
      // d'une flèche rouge. Le cadre est RE-CADRÉ sur le contenu dans sa
      // nouvelle orientation (boîte orientée), au lieu d'être la bbox droite
      // tournée autour de son centre, d'où l'encre sortait.
      j.cas('nœud jaune : le cadre tourné ENGLOBE encore le trait', 'les deux bouts dans la boîte tournée', { bouts: boutsY.map((p) => p.map(Math.round)), nw: bY1?.nw.map(Math.round), ne: bY1?.ne.map(Math.round), se: bY1?.se.map(Math.round), sw: bY1?.sw.map(Math.round) }, boutsDansJaune)
      // CONTRE-PREUVE de l'inclusion : décalés de (200, −150) px, les mêmes
      // bouts doivent être HORS du cadre — sans elle, « dedans » pourrait être
      // vrai de n'importe quel point et le cas ne prouverait rien.
      const boutsLoin = boutsY.map((p) => [p[0] + 200, p[1] - 150])
      j.cas('« tout point est dans le cadre »', 'des bouts décalés de (200, −150) px comptés DANS le cadre', { decales: boutsLoin.map((p) => p.map(Math.round)), dedans: boutsLoin.filter((p) => dansBoite(bY1, p, 4)).length }, !!bY1 && boutsLoin.every((p) => dansBoite(bY1, p, 4)), { contrePreuve: true })
      j.cas('nœud jaune : le CADRE tourne', 'boîte ≈ −25° pendant et après', { pendant: bY?.angle, apres: bY1?.angle, champ: lecY1.champ, bulle: lecY.bulle }, !!bY1 && Math.abs(normDeg(bY1.angle + 25)) < 3)
      const encreImmobile = Math.abs(normDeg(angleY - angleZ)) < 0.5 && Math.abs(normDeg(encY.angle - angleZ)) < 4
      j.cas('nœud jaune : l’ENCRE ne bouge pas (par conception T17)', 'angle du trait inchangé', { doc: +angleY.toFixed(1), ecranPendant: encY.angle, vignetteChangee: vY?.hash !== v0?.hash }, encreImmobile)
      // CIBLE 2 — L'INDICATEUR : le champ dit −25° ET dit de QUOI il parle.
      const marque = lecY.marque === 'Cadre' && lecY1.marque === 'Cadre'
      j.cas('nœud jaune : le champ d’angle est MARQUÉ « Cadre »', 'marqueur « Cadre » pendant le geste ET après', { pendant: lecY.marque, apres: lecY1.marque, champ: lecY1.champ }, marque)

      // Le défaut de Reda, dans les termes où il l'a vu : un champ à −25°, une
      // encre droite, un cadre penché — ET l'encre DEHORS, ET rien qui le dise.
      const constatJaune = !!bY1 && Math.abs(normDeg(bY1.angle + 25)) < 3 && encreImmobile &&
        Math.abs(Number(lecY1.champ) + 25) <= 2 && (!boutsDansJaune || !marque)
      j.note(`vignette APRÈS nœud jaune : ${vY?.ascii}`)

      // ─ Verdict : KO = le défaut se reproduit (nœud vert incohérent, jaune mal
      // placé, OU l'état de la capture de Reda atteint SANS cadre englobant ni
      // indicateur).
      const vertCoherent = Math.abs(normDeg(vert.angle1 - (angle0 - 25))) <= 2.5 && boutsDedans && vert.vignetteChangee
      const reproduit = !vertCoherent || !(jauneSous && vertSur) || constatJaune
      return {
        verdict: reproduit ? 'KO' : 'OK',
        preuve: `vert : encre ${angle0.toFixed(0)}°→${vert.angle1.toFixed(0)}° (attendu ${(angle0 - 25).toFixed(0)}°), boîte ${vert.boite?.angle}°, champ ${vert.champ}, vignette ${vert.vignetteChangee ? 'changée' : 'FIGÉE'} · jaune ${jauneSous ? 'SOUS' : 'AU-DESSUS DE'} la boîte : boîte ${bY1?.angle}°, champ ${lecY1.champ} marqué « ${lecY1.marque} », encre ${angleY.toFixed(0)}° (immobile), bouts ${boutsDansJaune ? 'DANS' : 'HORS'} cadre — capture de Reda ${constatJaune ? 'REPRODUITE' : 'non atteinte'}`,
        note: vertCoherent
          ? 'Le nœud vert tourne encre + boîte + vignette de façon cohérente. L’état de la capture (boîte à −25°, trait droit, vignette droite) est celui du nœud JAUNE (rotation du cadre seul, T17) : c’est ce que Reda a saisi, le jaune étant alors AU-DESSUS du vert (52 px contre 28), donc le premier attrapé en venant du haut. Cible du correctif : jaune SOUS la boîte, cadre RE-CADRÉ sur le contenu (l’encre ne sort plus), champ MARQUÉ « Cadre », sortie par « Réinitialiser ».'
          : 'Le nœud vert est incohérent : voir les lignes KO du journal.',
      }
    },
  },

  /**
   * N29 — calque dupliqué + Alpha Lock + recoloré, puis « tout sélectionner »
   * et déplacer : « tout le bruit des traits » + « l'aperçu ne suit pas ».
   * Prouve, au pixel de la scène composée : (a) la part de la fenêtre couverte
   * par la couleur de remplissage AU REPOS vs PENDANT le glisser (le remplissage
   * sous Alpha Lock est un RECTANGLE-trait : s'il perd son blend pendant le
   * geste, il devient un pavé plein) ; (b) le déplacement de la bbox de la
   * couleur PENDANT le glisser (l'aperçu suit ?) ; l'état après relâché.
   * Ne prouve PAS : le ressenti de la latence de l'aperçu.
   */
  N29: {
    seed: 1,
    w: 1280, h: 1000,
    async jouer(ctx) {
      const { page, cdp, j } = ctx
      await ouvrirCalques(page)
      const A = await ajouterCalque(page)
      await activerCalque(page, A)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 30)
      // Le « tag » : cinq traits noirs épais qui se croisent.
      const traits = [[[300, 260], [700, 470]], [[320, 460], [690, 270]], [[500, 240], [520, 500]], [[340, 360], [660, 380]], [[420, 250], [600, 490]]]
      for (const [a, b] of traits) await tracer(ctx, segment(a[0], a[1], b[0], b[1], 24, 0.85))
      const tA = await traitsDeCalque(page, A)
      j.cas('tag posé sur le calque A', '5 traits noirs', { n: tA.length, color: tA[0]?.color }, tA.length === 5)
      const NOIR = tA[0].color

      // ─ Dupliquer A → A′ (au-dessus), l'activer.
      const avant = (await calques(page)).map((l) => l.id)
      const item = await menuCalque(page, A, 'Dupliquer')
      const Ap = (await calques(page)).map((l) => l.id).find((id) => !avant.includes(id))
      j.cas('Dupliquer (menu clic droit)', 'un calque neuf, 5 traits copiés', { item, Ap, copies: Ap === undefined ? 0 : (await traitsDeCalque(page, Ap)).length }, Ap !== undefined && (await traitsDeCalque(page, Ap)).length === 5)
      await activerCalque(page, Ap)
      j.cas('A′ actif', Ap, await actif(page), (await actif(page)) === Ap)

      // ─ Alpha Lock sur A′ (menu), puis recolorer par « Remplir l’encre (Alpha Lock) ».
      await menuCalque(page, Ap, 'Verrou alpha')
      const cq = (await calques(page)).find((l) => l.id === Ap)
      j.cas('Alpha Lock sur A′', 'alphaLock true, mot « Verrou alpha »', { alphaLock: cq?.alphaLock, badge: await page.evaluate(async (s) => !!document.querySelector(`${s} .etat[data-etat="alpha"]`), await rangee(page, Ap)) }, cq?.alphaLock === true)
      const coul = await choisirPastille(page, 4)
      const itemFill = await menuCalque(page, Ap, 'Remplir')
      const tAp = await traitsDeCalque(page, Ap)
      const fill = tAp.find((s) => s.alock && s.color === coul.hex)
      j.cas('Remplir sous Alpha Lock → un trait-rectangle verrouillé alpha', 'item « Remplir l’encre (verrou alpha) », 6 traits sur A′ dont 1 alock de la couleur', { itemFill, n: tAp.length, fill: fill && { id: fill.id, bbox: fill.bbox.map(Math.round) }, toast: await toast(page) }, !!fill && tAp.length === 6)
      const FILL = coul.hex
      await sleep(page, 900); await frame(page, 3)
      // Fenêtre de mesure = le bloc du tag + marge, et sa translation de +150 px.
      const FEN = [250, 200, 760, 540]
      const p0 = await pixels(page, FEN, { fill: FILL, noir: NOIR })
      const part0 = p0.fill / p0.total
      j.cas('repos : l’encre du tag est recolorée, le papier reste papier', 'fill > 3 % de la fenêtre, noir ≈ 0 (recouvert), papier majoritaire', { fill: p0.fill, noir: p0.noir, papier: p0.papier, autre: p0.autre, total: p0.total, part: +part0.toFixed(3) }, p0.fill > p0.total * 0.03 && p0.papier > p0.total * 0.4)
      await ctx.capture('repos')

      /**
       * LE PANNEAU SE REFERME AVANT TOUT GESTE AU CANVAS — la MÊME dette que
       * N28, et c'est elle qui rendait ce parcours KO (« PENDANT : centre dx
       * 0 px (FIGÉ) »).
       *
       * `menuCalque`/`rangee` passent par `ouvrirCalques`, donc le panneau
       * Calques est encore ouvert au moment du glisser ; et depuis le constat
       * n°32 le premier posé sur le canvas est CONSOMMÉ pour refermer un
       * popover. Le glissement n'avait donc jamais lieu, et le parcours
       * mesurait « l'aperçu ne suit pas » — un défaut de l'INSTRUMENT lisible
       * comme le défaut du moteur qu'il cherchait (leçon n°126).
       *
       * Refermé ICI, avant ⌘A, et pas juste avant le glisser : c'est le dernier
       * point du parcours où le panneau sert encore à quelque chose. Ne change
       * aucune mesure de pixels — `pixels()` lit la scène Pixi, où aucun
       * panneau DOM n'entre.
       */
      await ouvrirCalques(page, false)
      j.cas(
        'panneau Calques refermé avant le glisser',
        'fermé (le 1er posé sur le canvas est consommé sinon, n°32)',
        await page.evaluate(() => document.getElementById('calques').classList.contains('ouvert')),
        (await page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))) === false,
      )

      // ─ Tout sélectionner (⌘A) sur A′, outil Transformation.
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      let e = await etat(page)
      j.cas('⌘A → toute l’encre de A′', 'sélection 6', { selection: e.selection, toast: await toast(page) }, e.selection === 6)
      e = await outilTransform(page)
      j.cas('outil Transformation garde la sélection', 'sélection 6', e.selection, e.selection === 6)
      const b0 = await boite(page)
      j.cas('boîte de sélection autour du tag', 'centre dans la fenêtre', b0 && { centre: b0.centre.map(Math.round), largeur: b0.largeur, hauteur: b0.hauteur }, !!b0)
      // Sélectionnée, l'encre est TEINTÉE : on cherche la teinte du remplissage et celle du noir.
      const FILL_T = await couleurEcran(page, fill.id)
      const NOIR_T = await couleurEcran(page, tAp.find((s) => !s.alock).id)
      const pS = await pixels(page, FEN, { fill: FILL_T, noir: NOIR_T }, 30)
      const partS = pS.fill / pS.total
      j.cas('sélectionné, au repos : la teinte couvre la même part que la couleur', `≈ ${(part0 * 100).toFixed(1)} %`, { teinteFill: FILL_T, teinteNoir: NOIR_T, part: +partS.toFixed(3), fill: pS.fill, noir: pS.noir }, pS.fill > 0 && partS <= part0 * 1.5 + 0.01)

      j.note(`scan y=370 REPOS (sélectionné) : ${await ligneScan(page, 370, 250, 910, { fill: FILL_T, noir: NOIR_T, noirA: NOIR })}`)
      // ─ Glisser de +150 px vers la droite, SANS relâcher : capture + mesure.
      const dep = [Math.round(b0.centre[0]), Math.round(b0.centre[1])]
      const chemin = segment(dep[0], dep[1], dep[0] + 150, dep[1], 30, 0.6)
      const gene = await obstacle(page, chemin)
      if (gene !== null) throw new Error(`glissement masqué : ${gene}`)
      await geste(cdp, chemin, { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const FEN2 = [FEN[0], FEN[1], FEN[2] + 150, FEN[3]]
      const pD = await pixels(page, FEN2, { fill: FILL_T, noir: NOIR_T }, 30)
      const bD = await boite(page)
      await ctx.capture('pendant')
      const dxBbox = pD.centre.fill && pS.centre.fill ? pD.centre.fill[0] - pS.centre.fill[0] : NaN
      const partD = pD.fill / pD.total
      // (b) l'aperçu suit : le centre de masse de la couleur a avancé de ~150 px.
      const suit = Number.isFinite(dxBbox) && dxBbox >= 100
      j.cas('PENDANT (b) : l’aperçu suit la pointe', 'centre de masse de la couleur décalé de ≈ +150 px', { dx: dxBbox, centreRepos: pS.centre.fill, centrePendant: pD.centre.fill, bboxRepos: pS.bbox.fill, bboxPendant: pD.bbox.fill, boite: bD && bD.centre.map(Math.round) }, suit)
      j.note(`scan y=370 PENDANT : ${await ligneScan(page, 370, 250, 910, { fill: FILL_T, noir: NOIR_T, noirA: NOIR })}`)
      j.note(`scan y=300 PENDANT : ${await ligneScan(page, 300, 250, 910, { fill: FILL_T, noir: NOIR_T, noirA: NOIR })}`)
      // (a) le bruit : la couleur ne doit couvrir que l'encre du tag (même part qu'au repos, à ×1,5 près), jamais le pavé du rectangle.
      const airePave = fill ? ((fill.bbox[2] - fill.bbox[0]) * (fill.bbox[3] - fill.bbox[1])) : NaN
      const propre = partD <= part0 * 1.5 + 0.01
      j.cas('PENDANT (a) : pas de bruit — la couleur reste confinée à l’encre', `part ≤ ${(part0 * 1.5).toFixed(3)} (repos ×1,5)`, { partRepos: +part0.toFixed(3), partPendant: +partD.toFixed(3), fillPendant: pD.fill, noirPendant: pD.noir, autrePendant: pD.autre, airePaveMonde: Math.round(airePave) }, propre)
      const dernier = chemin[chemin.length - 1]
      await relacher(cdp, dernier[0], dernier[1])
      await frame(page, 4)
      await sleep(page, 400); await frame(page, 3)
      const pA = await pixels(page, FEN2, { fill: FILL_T, noir: NOIR_T }, 30)
      const tApres = await traitsDeCalque(page, Ap)
      const s0 = tAp[0]
      const s1 = tApres.find((s) => s.id === s0.id)
      const dxDoc = s1 ? s1.ox - s0.ox : NaN
      await ctx.capture('apres')
      j.cas('APRÈS : l’encre de A′ a bougé dans le document', 'originX +≈150/zoom', { dxDocMonde: +dxDoc.toFixed(1), zoom: await page.evaluate(() => window.__encre.camera.zoom) }, Number.isFinite(dxDoc) && dxDoc !== 0)
      j.cas('APRÈS : la couleur est revenue confinée à l’encre', 'part ≈ repos', { partApres: +(pA.fill / pA.total).toFixed(3), partRepos: +part0.toFixed(3), bbox: pA.bbox.fill, centre: pA.centre.fill }, pA.fill / pA.total <= part0 * 1.5 + 0.01)
      j.note(`scan y=370 APRÈS : ${await ligneScan(page, 370, 250, 910, { fill: FILL_T, noir: NOIR_T, noirA: NOIR })}`)
      // Contre-preuve : la fenêtre décalée ne contient plus l'original A que sous forme de noir (le dessous), jamais de fill à l'ancienne place.
      const pOrig = await pixels(page, [FEN[0], FEN[1], FEN[0] + 120, FEN[3]], { fill: FILL_T, noir: NOIR })
      j.cas('CP · à l’ancienne place ne reste que l’original noir (A dessous)', 'fill ≈ 0 là où seule la copie a bougé', { fill: pOrig.fill, noir: pOrig.noir }, pOrig.fill > pOrig.noir, { contrePreuve: true })

      const reproduit = !suit || !propre
      return {
        verdict: reproduit ? 'KO' : 'OK',
        preuve: `repos : couleur ${(part0 * 100).toFixed(1)} % de la fenêtre · PENDANT : ${(partD * 100).toFixed(1)} % (${propre ? 'confinée' : 'PAVÉ / BRUIT'}), centre dx ${dxBbox} px (${suit ? 'suit' : 'FIGÉ'}) · après : ${((pA.fill / pA.total) * 100).toFixed(1)} %`,
        note: reproduit
          ? `Constat n°29 reproduit : ${!propre ? '(a) pendant le glisser, le trait-rectangle du remplissage Alpha Lock perd son blend « alpha-lock » (mesh individuel du glissement, main.ts poserMeshDeTrait/meshFromGeo sans blendMode) et couvre la fenêtre en pavé plein ; ' : ''}${!suit ? '(b) l’aperçu ne suit pas la pointe ; ' : ''}voir captures pendant/apres.`
          : 'Aucun des deux défauts ne se reproduit en headless sur ce montage (5 traits + remplissage) ; si Reda le revoit, préciser le nombre de traits et la brosse.',
      }
    },
  },

  /**
   * N30 — Entrée valide, désélectionne et revient à la pointe. La DEMANDE de
   * Reda est désormais CODÉE : ce parcours asserte donc le comportement CIBLE
   * (déplacement conservé, sélection 0, outil = la brosse PRÉCÉDENTE, ici le
   * pinceau), et non plus le défaut.
   *
   * La contre-preuve est lue sur le décor EXACT moins la touche, juste avant de
   * la presser : si le relâché du glissement vidait déjà la sélection, les trois
   * assertions seraient vertes sans rien prouver d'⏎ (leçon n°104).
   */
  N30: {
    seed: 1,
    async jouer(ctx) {
      const { page, j } = ctx
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 24)
      await tracer(ctx, segment(400, 400, 800, 420, 24, 0.8))
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      await tracer(ctx, contour([[360, 340], [840, 340], [840, 480], [360, 480], [360, 340]], 10))
      let e = await outilTransform(page)
      j.cas('sélection 1 sous Transformation', 1, e.selection, e.selection === 1)
      await tracer(ctx, segment(600, 410, 600, 300, 20, 0.6))
      const av = (await vivants(page)).at(-1)
      const sans = await etat(page)
      j.cas('CP · « sans ⏎, le glissement a déjà vidé la sélection et rendu la brosse »',
        'sélection 0 et outil ≠ lasso AVANT toute touche',
        { selection: sans.selection, outilModele: sans.outilModele },
        sans.selection === 0 && sans.outilModele !== 'lasso',
        { contrePreuve: true })
      await page.keyboard.press('Enter')
      await frame(page, 4)
      e = await etat(page)
      const ap = (await vivants(page)).at(-1)
      await ctx.capture('apres-entree')
      const garde = Math.abs(ap.ox - av.ox) < 1e-6 && Math.abs(ap.oy - av.oy) < 1e-6
      const deselect = e.selection === 0
      // « la brosse PRÉCÉDENTE », pas « une brosse » : le pinceau choisi en tête
      // de parcours. `!== 'lasso'` aurait aussi été vrai d'une gomme.
      const pointe = e.outilModele === 'paint'
      j.cas('⏎ après déplacement : le déplacement reste appliqué', 'même géométrie qu’avant ⏎', { ox: [+av.ox.toFixed(1), +ap.ox.toFixed(1)], oy: [+av.oy.toFixed(1), +ap.oy.toFixed(1)] }, garde)
      j.cas('⏎ désélectionne (demande n°30)', 'sélection 0', e.selection, deselect)
      j.cas('⏎ revient à la pointe (demande n°30)', 'outil = paint (le pinceau d’avant)', e.outilModele, pointe)
      const ok = garde && deselect && pointe
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `⏎ : sélection ${e.selection}, outil ${e.outilModele} (bouton ${e.outil}), déplacement ${garde ? 'conservé' : 'PERDU'} — demande ${ok ? 'CODÉE' : 'NON codée'}`,
        note: 'Constat n°30 codé le 2026-09-02 : ⏎ valide (rien n’est défait), vide la sélection et rend la dernière brosse ; Échap en pleine transformation annule le geste et GARDE la sélection (banc-gestes-interrompus, cas 22 et 23).',
      }
    },
  },

  /**
   * N32 — on peut dessiner avec un popover ouvert (brosses, couleur). Observe,
   * pour chacun : un geste sur le canvas hors du popover pose-t-il un trait ?
   * le popover reste-t-il ouvert ? Cible Procreate : le geste ferme et ne
   * dessine pas. KO = constat reproduit (trait posé et/ou popover toujours ouvert).
   *
   * CODÉ (impl-n32) : la cible est désormais la propriété ATTENDUE et non plus
   * une dette — `fermerPopoversAuGeste` (tools.ts) est appelé au posé du canvas.
   * La CONTRE-PREUVE ci-dessous est ce qui empêche ce parcours de virer au vert
   * facile : sur le décor EXACT, popover fermé, le même geste DOIT poser son
   * trait — sans elle, un geste avalé (zone masquée, outil inerte) rendrait
   * « trait +0 » pour de mauvaises raisons (leçon n°104).
   */
  N32: {
    seed: 1,
    async jouer(ctx) {
      const { page, j } = ctx
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 20)
      const ouvert = (id) => page.evaluate((k) => document.getElementById(k).classList.contains('ouvert'), id)
      // Un geste loin du popover — la garde d'obstacle choisit la zone.
      const zone = async () => {
        let pts = segment(420, 620, 760, 640, 24, 0.7)
        if ((await obstacle(page, pts)) !== null) pts = segment(700, 560, 1000, 600, 24, 0.7)
        const gene = await obstacle(page, pts)
        if (gene !== null) throw new Error(`aucune zone libre sur le canvas : ${gene}`)
        return pts
      }
      const res = {}
      for (const [nom, id, bouton] of [['brosses', 'brosses', '#btn-brosse'], ['couleur', 'palette', '#btn-couleur']]) {
        for (let i = 0; i < 3 && !(await ouvert(id)); i++) { await page.click(bouton); await sleep(page, 150) }
        j.cas(`popover ${nom} ouvert`, true, await ouvert(id), await ouvert(id))
        const t0 = (await etat(page)).traits
        await geste(ctx.cdp, await zone(), { type: 'pen' })
        await frame(page, 4)
        const t1 = (await etat(page)).traits
        const encore = await ouvert(id)
        await ctx.capture(nom)
        res[nom] = { traitPose: t1 - t0, popoverEncoreOuvert: encore }
        j.cas(`${nom} : le geste sur le canvas ne dessine pas et ferme le popover (cible Procreate)`, 'trait +0, popover fermé', res[nom], t1 - t0 === 0 && !encore)
        for (let i = 0; i < 3 && (await ouvert(id)); i++) { await page.click(bouton); await sleep(page, 150) }
      }
      // Le décor des deux cas MOINS le popover : le geste suivant doit dessiner.
      const t0 = (await etat(page)).traits
      await geste(ctx.cdp, await zone(), { type: 'pen' })
      await frame(page, 4)
      const nu = { traitPose: (await etat(page)).traits - t0 }
      j.cas('CP · « aucun popover ouvert, et ce même geste ne pose toujours aucun trait »',
        'trait +0 sans popover', nu, nu.traitPose === 0, { contrePreuve: true })
      const reproduit = Object.values(res).some((r) => r.traitPose > 0 || r.popoverEncoreOuvert)
      return {
        verdict: reproduit || nu.traitPose !== 1 ? 'KO' : 'OK',
        preuve: `brosses : trait +${res.brosses.traitPose}, popover ${res.brosses.popoverEncoreOuvert ? 'RESTE ouvert' : 'fermé'} · couleur : trait +${res.couleur.traitPose}, popover ${res.couleur.popoverEncoreOuvert ? 'RESTE ouvert' : 'fermé'} · contre-preuve sans popover : trait +${nu.traitPose}`,
        note: 'Constat n°32 CODÉ (impl-n32) : le posé du canvas ferme les popovers NON flottants et est consommé (aucun trait, aucun drapeau). Le compagnon couleur DÉTACHÉ garde son contrat — cas 6 de `npm run banc:popover`.',
      }
    },
  },
}
