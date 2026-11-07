/**
 * BANC DU SWATCHDROP (ColorDrop, tranche T6b — `docs/remplissage/spec.md` § 1.7,
 * plan § 4 T6 ; Q5 : la couleur active ne change pas).
 *
 * Un carré d'encre noire, la couleur active F. Le panneau de couleur OUVERT ; les
 * pastilles de palette sont appuyées par un pointeur de confiance (CDP) :
 *
 *  N1 un TAP sur une pastille de palette (le pied) la choisit — rien n'est posé.
 *  N2 la même, GLISSÉE hors du panneau jusque dans le carré : le panneau
 *     s'ESTOMPE pendant le dépôt (opacité 0,25, sans pointeur), la goutte est de
 *     SA couleur ; au relâché, UN aplat de cette couleur, UN pas ; la couleur
 *     active n'a PAS changé ; la couleur entre à l'History ; le panneau revient.
 *  N3 depuis la GRILLE de l'onglet Palettes (une carte), même dépôt.
 *  N4 un glisser qui reste DANS le panneau puis relâche : c'est un tap (choisir),
 *     ni dépôt ni estompe.
 *  N5 Échap pendant le dépôt : rien n'est posé, le panneau revient, la couleur
 *     active ne change pas.
 *  Corrections de la garde T6b :
 *  N6 un TAP de nuance pendant le calcul d'un dépôt choisit la couleur et ne
 *     l'abandonne pas ; N7 relâchée au-dessus du panneau estompé : annulée ;
 *  N8 un tap de nuance ne lance aucun calcul de carte ; N9 « Continuer à remplir »
 *     après un SwatchDrop prend la couleur du DÉPÔT, puis toute nuance adoptée ;
 *  N10 un défilement au doigt sur une nuance ; N11 un second doigt et N12 un blur
 *     pendant un dépôt de nuance (panneau rendu) ; N13 le clic droit retire ;
 *  N14 le SwatchDrop AU DOIGT va jusqu'au bout (pastilles en `pan-y`).
 *  Passe 2 : N15 armé, une couleur choisie pendant le calcul d'un posé gagne pour
 *  le posé suivant (et la pastille la montre) ; N16 pas de SwatchDrop en mode ciblé.
 *  (Le glisser de RANGÉE des palettes, par l'en-tête d'une carte : son banc à
 *  lui, `banc:palettes-cartes`, rejoué en voisin.)
 *
 * ROUGE sur le témoin (base sans T6b) : la pastille adopte à l'appui et le
 * glisser ne remplit rien. Headless OBLIGATOIRE ; `ENCRE_URL` obligatoire.
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { champHexCouleurs, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
const W = 1280
const H = 800
const ENCRE = '#1c1c1e'
const F = '#1f6fd6'
const CARRE = { x0: 240, y0: 200, x1: 640, y1: 600 }
const DEDANS = [440, 400]
/** N9 : trois petites cases fermées à droite (le dépôt, puis deux posés armés). */
const CASES = [{ x0: 760, y0: 160, x1: 900, y1: 300 }, { x0: 760, y0: 340, x1: 900, y1: 480 }, { x0: 760, y0: 520, x1: 900, y1: 660 }]
const C1 = [830, 230]
const C2 = [830, 410]
const C3 = [830, 590]

/* ─────────────────────────────── l'instrument ─────────────────────────────── */

function decoderPng(buf) {
  // Le décodeur de `banc-aplat-rendu.mjs`, recopié (ce banc-là joue au chargement
  // de son module : l'importer rejouerait ses cas).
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
  return { w, h, bpp, px: out }
}

const capture = async (page) => decoderPng(await page.screenshot({ type: 'png' }))
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))
const p95 = (v) => {
  if (v.length === 0) return NaN
  const s = [...v].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(0.95 * s.length))]
}
const cacherToast = (page) => page.addStyleTag({ content: '#toast { visibility: hidden !important; }' })

/** Le relevé du rAF, posé AVANT l'app ; et la GRAINE RETARDÉE (K4) — par le banc,
 * au `postMessage` : `__cdRetardGraine` ms (0 : aussitôt). */
function instrumenterFrames() {
  const raf = window.requestAnimationFrame.bind(window)
  window.__cdFrames = []
  window.__cdMesure = false
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      const t0 = performance.now()
      cb(t)
      if (window.__cdMesure) window.__cdFrames.push(performance.now() - t0)
    })
  window.__cdRetardGraine = 0
  const poster = Worker.prototype.postMessage
  Worker.prototype.postMessage = function (m, t) {
    const r = window.__cdRetardGraine
    if (r > 0 && m !== null && typeof m === 'object' && m.type === 'graine') {
      setTimeout(() => poster.call(this, m, t), r)
      return
    }
    return poster.call(this, m, t)
  }
  // le texte de CHAQUE toast (le banc cache la pilule : il lit sa trace)
  window.__cdToasts = []
  document.addEventListener('DOMContentLoaded', () => {
    let dernier = ''
    new MutationObserver(() => {
      const t = document.getElementById('toast')
      const v = t !== null && t.classList.contains('visible') ? t.textContent : ''
      if (v !== '' && v !== dernier) window.__cdToasts.push(v)
      dernier = v
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true, characterData: true })
  })
}

function carre({ x0, y0, x1, y1 }, parCote = 30) {
  const coins = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]
  const pts = []
  for (let c = 0; c < 4; c++) {
    const [ax, ay] = coins[c]
    const [bx, by] = coins[c + 1]
    for (let i = 0; i < parCote; i++) pts.push([ax + ((bx - ax) * i) / parCote, ay + ((by - ay) * i) / parCote, 0.5])
  }
  for (let i = 0; i <= 6; i++) pts.push([x0 + (40 * i) / 6, y0, 0.5])
  return pts
}

const estOuverte = (page) => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
async function choisirCouleur(page, hex) {
  if (await estOuverte(page)) {
    await page.click('#btn-couleur')
    await frame(page, 2)
  }
  await page.click('#btn-couleur')
  await frame(page, 2)
  if (await estOuverte(page)) {
    const sel = await champHexCouleurs(page)
    if (sel === null) throw new Error('choisirCouleur : aucun champ hexadécimal rendu dans le panneau Couleurs')
    const champ = page.locator(sel).first()
    await champ.fill(hex)
    await champ.press('Enter')
    await page.evaluate(() => document.activeElement?.blur())
    await page.click('#btn-couleur')
    await frame(page, 2)
  }
}

const objets = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
const aplats = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'aplat').length)
const sonde = (page) => page.evaluate(() => (typeof window.__encre.colorDrop === 'function' ? window.__encre.colorDrop() : null))
const pastille = (page) => page.evaluate(() => {
  const el = document.getElementById('pastille-continuer')
  return el === null || el.hidden ? null : { actif: el.classList.contains('actif'), texte: el.textContent }
})
const barreReglage = (page) => page.evaluate(() => {
  const b = document.getElementById('barre-colordrop')
  return b === null || b.hidden ? null : b.textContent
})
const curseur = (page) => page.evaluate(() => getComputedStyle(document.elementFromPoint(640, 700)).cursor)
const toasts = (page) => page.evaluate(() => window.__cdToasts.splice(0))
const pointDans = (a, x, y) => {
  let dedans = false
  for (let k = 0; k + 1 < a.debuts.length; k++) {
    for (let i = a.debuts[k], j = a.debuts[k + 1] - 1; i < a.debuts[k + 1]; j = i++) {
      const xi = a.anneaux[i * 2]
      const yi = a.anneaux[i * 2 + 1]
      const xj = a.anneaux[j * 2]
      const yj = a.anneaux[j * 2 + 1]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans
    }
  }
  return dedans
}
/** Les aplats VIVANTS qui couvrent le point écran `(x, y)` : leurs couleurs. */
async function couleursSous(page, x, y) {
  const r = await page.evaluate(([px, py]) => {
    const c = window.__encre.camera
    c.ecranVersNoeud(px, py, c.node)
    const S = window.__encre.strokes
    const out = []
    for (let i = 0; i < S.length; i++) if (!S[i].deleted && S[i].forme === 'aplat') out.push(window.__encre.aplat(i))
    return { w: [c.ptX, c.ptY], aplats: out }
  }, [x, y])
  return r.aplats.filter((a) => pointDans(a, (r.w[0] - a.originX) * a.drawZoom, (r.w[1] - a.originY) * a.drawZoom)).map((a) => a.color)
}

async function attendrePose(page) {
  for (let k = 0; k < 240; k++) {
    const s = await sonde(page)
    if (s === null || s.geste === null) break
    await attendre(50)
  }
  await frame(page, 6)
  await page.waitForTimeout(200)
}

/** Un TAP (ou un appui tenu `tenir` ms, au tremblement de 0,5 px) à `(x, y)`. */
async function taper(page, cdp, x, y, { tenir = 60, avantRelache = null } = {}) {
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x, y })
  const t0 = Date.now()
  while (Date.now() - t0 < tenir) {
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: x + ((Date.now() / 16) % 2 < 1 ? 0.5 : 0), y })
    await attendre(16)
  }
  const pendant = avantRelache !== null ? await avantRelache() : null
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x, y })
  return pendant
}

/** Un dépôt depuis la pastille (glisser, lâcher 120 ms après l'arrivée). */
async function deposer(page, cdp, tx, ty) {
  const bt = await page.evaluate(() => {
    const r = document.getElementById('btn-couleur').getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  })
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: bt[0], y: bt[1] })
  for (let i = 1; i <= 36; i++) {
    const u = i / 36
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: bt[0] + (tx - bt[0]) * u, y: bt[1] + (ty - bt[1]) * u })
    await attendre(16)
  }
  await attendre(120)
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: tx, y: ty })
}

async function touche(page, k) {
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 4)
}

/** Arme le mode par la pastille : un remplissage réussi (recoloration de A, même
 * couleur : rien ne change au document) la fait paraître, puis un tap. */
async function armer(page, cdp) {
  await deposer(page, cdp, ...A)
  await attendrePose(page)
  const p = await pastille(page)
  if (p !== null && !p.actif) await page.click('#pastille-continuer button')
  await frame(page, 3)
  return p
}

const etat = async (page) => ({ continuer: (await sonde(page))?.continuer, pastille: await pastille(page), curseur: (await curseur(page)).slice(0, 30) })
const eteint = (e) => e.continuer === false && e.pastille === null && !/^url\(/.test(e.curseur)

const couleurActive = (page) => page.evaluate(() => window.__encre.prefsValeurs && document.getElementById('pastille-couleur').style.background)
const rgbVersHex = (s) => {
  const m = /rgb\((\d+), (\d+), (\d+)\)/.exec(s ?? '')
  return m === null ? s : '#' + [m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, '0')).join('')
}
const active = async (page) => rgbVersHex(await couleurActive(page))
const estompe = (page) => page.evaluate(() => {
  const p = document.getElementById('palette')
  return p !== null && p.classList.contains('estompe') ? getComputedStyle(p).opacity : null
})
const historique = (page) => page.evaluate(() => [...document.querySelectorAll('#selecteur-couleur .cc-history button[title]')].map((b) => b.title.split(' ')[0]).filter((t) => t.startsWith('#')))

/** Appui sur l'élément `sel` (son centre), glisser jusqu'à `(tx, ty)` à cadence de
 * main, `pendant` juste avant le relâché, puis relâché (ou Échap). */
async function glisserDe(page, cdp, sel, tx, ty, { echap = false, tenir = 150 } = {}) {
  const r = await page.evaluate((s) => {
    const b = document.querySelector(s).getBoundingClientRect()
    return [b.left + b.width / 2, b.top + b.height / 2]
  }, sel)
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: r[0], y: r[1] })
  for (let i = 1; i <= 36; i++) {
    const u = i / 36
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: r[0] + (tx - r[0]) * u, y: r[1] + (ty - r[1]) * u })
    await attendre(16)
  }
  await attendre(tenir)
  const pendant = { estompe: await estompe(page), s: await sonde(page) }
  if (echap) {
    await page.keyboard.press('Escape')
    await frame(page, 3)
  }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: tx, y: ty })
  return { depart: r, pendant }
}

/** Un glisser de souris sur un CHEMIN de points (le premier = l'appui), avec
 * `avant(commun)` juste avant le relâché (rien relâché si `relacher` est faux). */
async function chemin(page, cdp, pts, { avant = null, relacher = true } = {}) {
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: pts[0][0], y: pts[0][1] })
  for (let k = 1; k < pts.length; k++) {
    const [ax, ay] = pts[k - 1]
    const [bx, by] = pts[k]
    for (let i = 1; i <= 18; i++) {
      await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: ax + ((bx - ax) * i) / 18, y: ay + ((by - ay) * i) / 18 })
      await attendre(16)
    }
  }
  await attendre(120)
  const pendant = avant !== null ? await avant(commun) : null
  const fin = pts[pts.length - 1]
  if (relacher) await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: fin[0], y: fin[1] })
  return pendant
}
const centre = (page, sel) => page.evaluate((s) => {
  const b = document.querySelector(s).getBoundingClientRect()
  return [b.left + b.width / 2, b.top + b.height / 2]
}, sel)
/** LES DOIGTS (CDP `Input.dispatchTouchEvent`, le motif de banc-gestes-interrompus). */
function main(cdp) {
  const doigts = new Map()
  const envoyer = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...doigts.values()] })
  return {
    async poser(id, x, y) { doigts.set(id, { x, y, id }); await envoyer('touchStart') },
    async bouger(id, x, y) { doigts.set(id, { x, y, id }); await envoyer('touchMove') },
    async lever(id) { doigts.delete(id); await envoyer('touchEnd') },
  }
}
/** Les pastilles VISIBLES du pied, sauf l'encre : leur sélecteur et leur hex. */
const nuancesDuPied = (page) => page.evaluate(() => {
  const bs = [...document.querySelectorAll('#selecteur-couleur .pastilles button:not(.vide)')]
  return bs.map((b, i) => ({ sel: `#selecteur-couleur .pastilles button:not(.vide):nth-child(${i + 1})`, hex: (b.title.split(' — ')[1] ?? '').slice(0, 7) }))
    .filter((x) => x.hex !== '' && x.hex !== '#1c1c1e')
})

async function ouvrirPanneau(page) {
  if (!(await estOuverte(page))) await page.click('#btn-couleur')
  await frame(page, 3)
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU SWATCHDROP (ColorDrop, T6b)', async (j) => {
  j.note(`build testé ${URL_TESTE}`)
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
  try {
    await cacherToast(page)
    await frame(page, 6)
    await reglerTaille(page, 10)
    await choisirCouleur(page, ENCRE)
    await geste(cdp, carre(CARRE), { type: 'mouse' })
    for (const c of CASES) await geste(cdp, carre(c, 16), { type: 'mouse' })
    await frame(page, 4)
    await choisirCouleur(page, F)
    const n0 = await objets(page)
    await ouvrirPanneau(page)
    // une pastille du PIED (la palette active, « Défaut ») qui n'est ni F ni l'encre
    const pied = await page.evaluate(() => {
      const bs = [...document.querySelectorAll('#selecteur-couleur .pastilles button:not(.vide)')]
      const i = bs.findIndex((b) => !/#1c1c1e/.test(b.title))
      return i < 0 ? null : { sel: `#selecteur-couleur .pastilles button:not(.vide):nth-child(${i + 1})`, hex: bs[i].title.split(' — ')[1] }
    })
    j.note(`pastille du pied : ${JSON.stringify(pied)}`)

    // N1 — un tap la choisit
    await page.click(pied.sel)
    await frame(page, 3)
    j.cas('N1 · un TAP sur une pastille de palette la choisit — rien n’est posé', `active ${pied.hex} · +0`,
      `active ${await active(page)} · +${(await objets(page)) - n0}`, (await active(page)) === pied.hex && (await objets(page)) === n0)
    // CONTRE-PREUVE : l'oracle de N2 (« la couleur active n'a pas changé ») sur le
    // tap, qui la change, DOIT tomber
    j.cas('N1 · l’oracle « l’active n’a pas changé » appliqué au tap', `active ${F}`, `active ${await active(page)}`,
      (await active(page)) === F, { contrePreuve: true })
    await choisirCouleur(page, F)
    await ouvrirPanneau(page)

    // N2 — glissée hors du panneau jusque dans le carré
    const a2 = await active(page)
    const r2 = await glisserDe(page, cdp, pied.sel, ...DEDANS)
    await attendrePose(page)
    const c2 = await couleursSous(page, ...DEDANS)
    const fin2 = await estompe(page)
    j.cas('N2 · la pastille GLISSÉE hors du panneau : panneau estompé (0,25) pendant le dépôt, goutte de SA couleur ; au relâché UN aplat de cette couleur, le panneau revient',
      `estompé 0.25 · goutte ${pied.hex} · +1 · aplat ${pied.hex} · panneau rendu`,
      `estompé ${r2.pendant.estompe} · glisse ${r2.pendant.s?.geste?.glisse} · +${(await objets(page)) - n0} · aplat ${JSON.stringify(c2)} · panneau ${fin2 === null ? 'rendu' : fin2}`,
      r2.pendant.estompe === '0.25' && r2.pendant.s?.geste?.glisse === true && (await objets(page)) - n0 === 1 && c2.length === 1 && c2[0] === pied.hex && fin2 === null)
    await ouvrirPanneau(page)
    const h2 = await historique(page)
    j.cas('N2 · la couleur ACTIVE n’a pas changé (Q5) ; la couleur déposée est entrée à l’History', `active ${a2} · History ∋ ${pied.hex}`,
      `active ${await active(page)} · History ${JSON.stringify(h2)}`, (await active(page)) === a2 && h2[0] === pied.hex)
    await page.evaluate(() => document.activeElement?.blur())
    await page.keyboard.press('Meta+z')
    await frame(page, 4)
    j.cas('N2 · UN ⌘Z retire l’aplat', `${n0} objets`, `${await objets(page)} objets`, (await objets(page)) === n0)

    // N3 — depuis la grille de l'onglet Palettes
    await ouvrirPanneau(page)
    await page.click('#selecteur-couleur .cc-onglets button[title="Onglet Palettes"]')
    await frame(page, 3)
    const grille = await page.evaluate(() => {
      const bs = [...document.querySelectorAll('#selecteur-couleur .pal-carte .cc-swatch, #selecteur-couleur .pal-carte .cc-card button')]
      const i = bs.findIndex((b) => !/#1c1c1e/i.test(b.title) && !/#1f6fd6/i.test(b.title))
      if (i < 0) return null
      bs[i].setAttribute('data-banc-n3', '1')
      return { hex: /#[0-9a-f]{6}/i.exec(bs[i].title)[0].toLowerCase() }
    })
    const n3 = await objets(page)
    const r3 = await glisserDe(page, cdp, '[data-banc-n3]', ...DEDANS)
    await attendrePose(page)
    const c3 = await couleursSous(page, ...DEDANS)
    j.cas('N3 · depuis la GRILLE d’une carte de l’onglet Palettes : même dépôt, de sa couleur ; l’active ne change pas',
      `estompé · +1 · aplat ${grille?.hex} · active ${F}`, `estompé ${r3.pendant.estompe} · +${(await objets(page)) - n3} · aplat ${JSON.stringify(c3)} · active ${await active(page)}`,
      grille !== null && r3.pendant.estompe === '0.25' && (await objets(page)) - n3 === 1 && c3[0] === grille.hex && (await active(page)) === F)
    await page.evaluate(() => document.activeElement?.blur())
    await page.keyboard.press('Meta+z')
    await frame(page, 4)

    // N4 — un glisser qui reste dans le panneau = un tap
    await ouvrirPanneau(page)
    const sel4 = '[data-banc-n3]'
    const existe4 = await page.evaluate((s) => document.querySelector(s) !== null, sel4)
    let r4 = null
    if (existe4) {
      const b = await page.evaluate((s) => {
        const r = document.querySelector(s).getBoundingClientRect()
        return [r.left + r.width / 2, r.top + r.height / 2]
      }, sel4)
      r4 = await glisserDe(page, cdp, sel4, b[0] + 14, b[1] + 6)
      await attendrePose(page)
    }
    j.cas('N4 · un glisser qui RESTE dans le panneau puis relâche : un tap — la couleur choisie, ni dépôt ni estompe',
      `estompe non · +0 · active ${grille?.hex}`, existe4 ? `estompe ${r4.pendant.estompe} · glisse ${r4.pendant.s?.geste?.glisse} · +${(await objets(page)) - n3} · active ${await active(page)}` : 'pastille introuvable (vue redessinée)',
      existe4 && r4.pendant.estompe === null && (await objets(page)) === n3 && (await active(page)) === grille?.hex)
    j.cas('N4 · l’oracle de N2 (« panneau estompé pendant ») appliqué au glisser resté dedans', 'estompé 0.25',
      `estompé ${r4?.pendant?.estompe}`, r4?.pendant?.estompe === '0.25', { contrePreuve: true })
    await choisirCouleur(page, F)

    // N5 — Échap pendant le dépôt
    await ouvrirPanneau(page)
    await page.click('#selecteur-couleur .cc-onglets button[title="Onglet Disque"]').catch(() => {})
    await frame(page, 3)
    const r5 = await glisserDe(page, cdp, pied.sel, ...DEDANS, { echap: true })
    await attendrePose(page)
    j.cas('N5 · Échap pendant le dépôt : rien n’est posé, le panneau revient, l’active ne change pas', `estompé pendant · +0 · panneau rendu · active ${F}`,
      `estompé ${r5.pendant.estompe} · +${(await objets(page)) - n3} · panneau ${(await estompe(page)) ?? 'rendu'} · active ${await active(page)}`,
      r5.pendant.estompe === '0.25' && (await objets(page)) === n3 && (await estompe(page)) === null && (await active(page)) === F)
    // ── corrections de la garde T6b ──
    await ouvrirPanneau(page)
    await page.click('#selecteur-couleur .cc-onglets button[title="Onglet Disque"]').catch(() => {})
    await frame(page, 3)
    const nu = await nuancesDuPied(page)
    const X = nu[0]
    const Y = nu[1]
    j.note(`nuances du pied : X ${JSON.stringify(X)} · Y ${JSON.stringify(Y)}`)

    // N6 — un tap de nuance PENDANT le calcul d'un dépôt : il choisit la couleur,
    // il n'abandonne pas le remplissage
    const n6 = await objets(page)
    await page.evaluate(() => { window.__cdRetardGraine = 900 })
    await glisserDe(page, cdp, X.sel, ...DEDANS)
    await attendre(120)
    const phase6 = (await sonde(page))?.geste?.phase
    await page.click(Y.sel)
    await page.evaluate(() => { window.__cdRetardGraine = 0 })
    await attendrePose(page)
    const c6 = await couleursSous(page, ...DEDANS)
    j.cas('N6 · un TAP de nuance (Y) pendant le CALCUL d’un dépôt (X, graine retardée) : Y devient la couleur active, ET le remplissage X est posé',
      `en attente · +1 · aplat ${X.hex} · active ${Y.hex}`, `${phase6} · +${(await objets(page)) - n6} · aplat ${JSON.stringify(c6)} · active ${await active(page)}`,
      phase6 === 'attente' && (await objets(page)) - n6 === 1 && c6[0] === X.hex && (await active(page)) === Y.hex)
    await touche(page, 'Meta+z')
    await choisirCouleur(page, F)
    await ouvrirPanneau(page)

    // N7 — glissée hors du panneau, revenue DEDANS et relâchée : annulée en silence.
    // Sous le panneau, une case FERMÉE (tracée panneau replié) : sans la règle,
    // le relâché tomberait sur la toile au travers du panneau estompé et la
    // remplirait — le cas discrimine.
    const rP = await page.evaluate(() => {
      const r = document.getElementById('palette').getBoundingClientRect()
      return { x0: r.left + 20, y0: r.top + 20, x1: r.right - 20, y1: r.bottom - 20 }
    })
    await page.click('#btn-couleur')
    await frame(page, 2)
    await choisirCouleur(page, ENCRE)
    await geste(cdp, carre(rP, 20), { type: 'mouse' })
    await frame(page, 3)
    await choisirCouleur(page, F)
    await ouvrirPanneau(page)
    const n7 = await objets(page)
    const pX = await centre(page, X.sel)
    const sous = [(rP.x0 + rP.x1) / 2, (rP.y0 + rP.y1) / 2]
    await chemin(page, cdp, [pX, DEDANS, sous])
    await attendrePose(page)
    j.cas('N7 · glissée hors du panneau puis RELÂCHÉE au-dessus du panneau estompé (une case fermée dessous) : annulée en silence — rien posé, rien adopté, panneau rendu',
      `+0 · active ${F} · panneau rendu · geste null`, `+${(await objets(page)) - n7} · active ${await active(page)} · panneau ${(await estompe(page)) ?? 'rendu'} · geste ${JSON.stringify((await sonde(page))?.geste ?? null)}`,
      (await objets(page)) === n7 && (await active(page)) === F && (await estompe(page)) === null && (await sonde(page))?.geste === null)

    // N8 — un TAP de nuance ne lance AUCUN calcul de carte
    const lots0 = (await sonde(page))?.lots
    await page.click(X.sel)
    await frame(page, 4)
    const lots1 = (await sonde(page))?.lots
    j.cas('N8 · un TAP de nuance ne lance aucun calcul de carte (le calcul part au début du dépôt)', 'lots +0 · adoptée',
      `lots ${lots0} → ${lots1} · active ${await active(page)}`, typeof lots0 === 'number' && lots1 === lots0 && (await active(page)) === X.hex)
    await choisirCouleur(page, F)
    await ouvrirPanneau(page)

    // N9 — « Continuer à remplir » après un SwatchDrop : la couleur du DÉPÔT ; une
    // nuance tapée ensuite la remplace
    await page.click('#selecteur-couleur .cc-onglets button[title="Onglet Disque"]').catch(() => {})
    await frame(page, 2)
    await glisserDe(page, cdp, X.sel, ...C1)
    await attendrePose(page)
    const pil = await page.evaluate(() => { const el = document.getElementById('pastille-continuer'); return el !== null && !el.hidden })
    if (pil) await page.click('#pastille-continuer button')
    await frame(page, 3)
    // le panneau, resté ouvert après le dépôt, se referme d'abord (un posé qui
    // referme un panneau ne remplit pas — constat n°32)
    if (await estOuverte(page)) await page.click('#btn-couleur')
    await frame(page, 2)
    await taper(page, cdp, ...C2)
    await attendrePose(page)
    const c9a = await couleursSous(page, ...C2)
    await ouvrirPanneau(page)
    await page.click(Y.sel)
    await frame(page, 2)
    await page.click('#btn-couleur') // referme la palette (le mode reste armé)
    await frame(page, 2)
    await taper(page, cdp, ...C3)
    await attendrePose(page)
    const c9b = await couleursSous(page, ...C3)
    j.cas('N9 · après un SwatchDrop (X), « Continuer à remplir » remplit de X (pas de l’active) ; une nuance Y tapée ensuite : le posé suivant prend Y',
      `pastille · C2 ${X.hex} · C3 ${Y.hex} · active ${F} puis ${Y.hex}`, `pastille ${pil} · C2 ${JSON.stringify(c9a)} · C3 ${JSON.stringify(c9b)} · active ${await active(page)}`,
      pil && c9a[0] === X.hex && c9b[0] === Y.hex)
    // N15 — armé, une couleur choisie PENDANT le calcul d'un posé (touche 4) : le
    // posé garde la sienne, mais il ne réécrit pas la couleur de « Continuer » à
    // sa réponse — le posé SUIVANT remplit de la couleur choisie (garde T6b passe 2)
    await touche(page, 'Meta+z')
    await touche(page, 'Meta+z')
    const vides15 = { C2: (await couleursSous(page, ...C2)).length, C3: (await couleursSous(page, ...C3)).length }
    await page.evaluate(() => { window.__cdRetardGraine = 900 })
    await taper(page, cdp, ...C2)
    await attendre(150)
    const phase15 = (await sonde(page))?.geste?.phase
    await touche(page, '4')
    const Z = await active(page)
    await page.evaluate(() => { window.__cdRetardGraine = 0 })
    await attendrePose(page)
    await taper(page, cdp, ...C3)
    await attendrePose(page)
    const c15 = { C2: await couleursSous(page, ...C2), C3: await couleursSous(page, ...C3) }
    const pot15 = await page.evaluate(() => {
      const el = document.querySelector('#pastille-continuer .pot')
      // VISIBLE : une boîte de 0 × 0 ne montre rien (garde T6b passe 3)
      return el === null ? 'absente' : el.getBoundingClientRect().width > 0 ? getComputedStyle(el).backgroundColor : 'invisible (0 px)'
    })
    j.cas('N15 · armé, couleur Z choisie (touche 4) PENDANT le calcul du posé dans C2 : C2 garde Y, le posé suivant (C3) prend Z, la pastille « Continuer » montre Z',
      `C2 C3 vides · en attente · C2 ${Y.hex} · C3 Z · pot Z`,
      `${JSON.stringify(vides15)} · ${phase15} · C2 ${JSON.stringify(c15.C2)} · C3 ${JSON.stringify(c15.C3)} · Z ${Z} · pot ${rgbVersHex(pot15)}`,
      vides15.C2 === 0 && vides15.C3 === 0 && phase15 === 'attente' && c15.C2[0] === Y.hex && Z !== Y.hex && c15.C3[0] === Z && rgbVersHex(pot15) === Z)
    // N17 — armé, un TAP sur la pastille de couleur pendant le calcul d'un posé :
    // la palette s'ouvre, le remplissage se pose (il n'est pas abandonné) ; un
    // GLISSER tenté de la pastille pendant le calcul est refusé, et dit
    await touche(page, 'Meta+z')
    const n17 = await objets(page)
    await toasts(page)
    await page.evaluate(() => { window.__cdRetardGraine = 1800 })
    await taper(page, cdp, ...C3)
    await attendre(120)
    const phase17 = (await sonde(page))?.geste?.phase
    await page.click('#btn-couleur')
    await frame(page, 2)
    const ouverte17 = await estOuverte(page)
    await page.click('#btn-couleur') // referme
    await frame(page, 2)
    const bt17 = await centre(page, '#btn-couleur')
    await chemin(page, cdp, [bt17, [bt17[0] - 120, bt17[1] + 200]])
    const encore17 = (await sonde(page))?.geste?.phase
    await page.evaluate(() => { window.__cdRetardGraine = 0 })
    await attendrePose(page)
    const t17 = await toasts(page)
    j.cas('N17 · armé, un TAP sur la pastille de couleur pendant le calcul : la palette s’ouvre, le remplissage se pose ; un glisser tenté est refusé et dit',
      'en attente · palette ouverte · +1 · C3 rempli · toast « en cours »',
      `${phase17} · palette ${ouverte17} · après le glisser ${encore17} · +${(await objets(page)) - n17} · C3 ${JSON.stringify(await couleursSous(page, ...C3))} · toasts ${JSON.stringify(t17)}`,
      phase17 === 'attente' && ouverte17 && (await objets(page)) - n17 === 1 && (await couleursSous(page, ...C3)).length === 1 && t17.some((t) => /en cours/.test(t)))
    await touche(page, 'Escape')
    await choisirCouleur(page, F)
    await ouvrirPanneau(page)

    // N10 — un DÉFILEMENT au doigt qui commence sur une nuance : ni dépôt, ni estompe
    const doigt = main(cdp)
    const n10 = await objets(page)
    const p10 = await centre(page, X.sel)
    await doigt.poser(1, ...p10)
    for (let i = 1; i <= 8; i++) {
      await doigt.bouger(1, p10[0], p10[1] + 5 * i)
      await attendre(16)
    }
    const e10 = await estompe(page)
    await doigt.lever(1)
    await attendrePose(page)
    j.cas('N10 · un défilement AU DOIGT qui commence sur une nuance (40 px dans le panneau) : ni dépôt, ni estompe, aucun geste resté levé',
      '+0 · estompe non · geste null', `+${(await objets(page)) - n10} · estompe ${e10} · geste ${JSON.stringify((await sonde(page))?.geste ?? null)} · active ${await active(page)}`,
      (await objets(page)) === n10 && e10 === null && (await sonde(page))?.geste === null)
    await choisirCouleur(page, F)
    await ouvrirPanneau(page)

    // N11 — un SECOND doigt pendant un dépôt de nuance au doigt : annulé, panneau rendu
    const n11 = await objets(page)
    const p11 = await centre(page, X.sel)
    await doigt.poser(2, ...p11)
    for (let i = 1; i <= 18; i++) {
      await doigt.bouger(2, p11[0] + ((DEDANS[0] - p11[0]) * i) / 18, p11[1] + ((DEDANS[1] - p11[1]) * i) / 18)
      await attendre(16)
    }
    const e11 = await estompe(page)
    await doigt.poser(3, 1100, 650)
    await frame(page, 3)
    const g11 = (await sonde(page))?.geste ?? null
    const e11b = await estompe(page)
    await doigt.lever(3)
    await doigt.lever(2)
    await attendrePose(page)
    j.cas('N11 · un SECOND doigt pendant un dépôt de nuance au doigt : annulé (règle de T4), le panneau n’est plus estompé, rien posé',
      'estompé pendant · geste null · panneau rendu · +0', `estompé ${e11} · geste ${JSON.stringify(g11)} · panneau ${e11b ?? 'rendu'} · +${(await objets(page)) - n11}`,
      e11 === '0.25' && g11 === null && e11b === null && (await objets(page)) === n11)

    // N14 — le SwatchDrop AU DOIGT va jusqu'au bout (la pastille est en
    // `touch-action: pan-y` : un glisser vers la toile n'est plus pris pour un
    // défilement — sans quoi `pointercancel` au premier mouvement, mesuré)
    await ouvrirPanneau(page)
    const n14 = await objets(page)
    const p14 = await centre(page, X.sel)
    await doigt.poser(4, ...p14)
    for (let i = 1; i <= 18; i++) {
      await doigt.bouger(4, p14[0] + ((DEDANS[0] - p14[0]) * i) / 18, p14[1] + ((DEDANS[1] - 44 - p14[1]) * i) / 18 + 44 * (i / 18))
      await attendre(16)
    }
    await attendre(150)
    await doigt.lever(4)
    await attendrePose(page)
    // au doigt, la goutte se tient 44 px AU-DESSUS de la pointe : la pointe est
    // relâchée en (DEDANS.x, DEDANS.y), la zone visée est celle de la goutte
    const c14 = await couleursSous(page, DEDANS[0], DEDANS[1] - 44)
    j.cas('N14 · le SwatchDrop AU DOIGT (glisser vers la toile) : UN aplat de la couleur de la nuance, l’active inchangée',
      `+1 · aplat ${X.hex} · active ${F}`, `+${(await objets(page)) - n14} · aplat ${JSON.stringify(c14)} · active ${await active(page)}`,
      (await objets(page)) - n14 === 1 && c14[0] === X.hex && (await active(page)) === F)
    await touche(page, 'Meta+z')

    // N12 — l'onglet quitté (blur) pendant un dépôt de nuance : annulé, panneau rendu
    await ouvrirPanneau(page)
    const n12 = await objets(page)
    const r12 = await chemin(page, cdp, [await centre(page, X.sel), DEDANS], {
      avant: async () => {
        const e = await estompe(page)
        await page.evaluate(() => window.dispatchEvent(new Event('blur')))
        await frame(page, 2)
        return { e, g: (await sonde(page))?.geste ?? null, apres: await estompe(page) }
      },
    })
    await attendrePose(page)
    j.cas('N12 · l’onglet quitté (blur) pendant un dépôt de nuance : annulé, panneau rendu, rien posé au relâché',
      'estompé pendant · geste null · panneau rendu · +0', `estompé ${r12.e} · geste ${JSON.stringify(r12.g)} · panneau ${r12.apres ?? 'rendu'} · +${(await objets(page)) - n12}`,
      r12.e === '0.25' && r12.g === null && r12.apres === null && (await objets(page)) === n12)

    // N13 — le CLIC DROIT retire toujours une couleur d'une palette modifiable
    await ouvrirPanneau(page)
    await page.click('#selecteur-couleur .pastilles button.vide') // « Défaut » est fixe : F part dans une palette neuve
    await frame(page, 3)
    const avant13 = await page.evaluate(() => [...document.querySelectorAll('#selecteur-couleur .pastilles button:not(.vide)')].map((b) => b.title))
    const selF = '#selecteur-couleur .pastilles button:not(.vide)'
    const pF = await centre(page, selF)
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pF[0], y: pF[1], button: 'right', buttons: 2, clickCount: 1 })
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pF[0], y: pF[1], button: 'right', buttons: 0, clickCount: 1 })
    await frame(page, 3)
    const apres13 = await page.evaluate(() => [...document.querySelectorAll('#selecteur-couleur .pastilles button:not(.vide)')].map((b) => b.title))
    j.cas('N13 · le CLIC DROIT sur une nuance d’une palette modifiable la RETIRE (aucun geste de pot)', '1 → 0 nuance · geste null',
      `${avant13.length} → ${apres13.length} · geste ${JSON.stringify((await sonde(page))?.geste ?? null)}`,
      avant13.length === 1 && apres13.length === 0 && (await sonde(page))?.geste === null)

    // N16 — en MODE CIBLÉ (la couleur du fond, par sa rangée du panneau Calques),
    // une nuance choisit pour la cible, à l'appui : pas de SwatchDrop
    await touche(page, 'Escape')
    for (let i = 0; i < 3 && !(await page.evaluate(() => document.getElementById('calques')?.classList.contains('ouvert'))); i++) {
      await page.click('#btn-calques')
      await page.waitForTimeout(140)
    }
    await page.click('#calques .rangée.fond')
    await frame(page, 3)
    // la nuance dans la GRILLE de la palette « Défaut » (onglet Palettes) : le pied
    // montre la palette active, devenue « Ma palette » (vide) en N13
    await page.click('#selecteur-couleur .cc-onglets button[title="Onglet Palettes"]')
    await frame(page, 3)
    const n16 = await objets(page)
    const fond0 = await page.evaluate(() => window.__encre.stack.background.color)
    const sel16 = await page.evaluate(() => {
      const b = [...document.querySelectorAll('#selecteur-couleur .pal-carte .cc-swatch, #selecteur-couleur .pal-carte .cc-card > button')].find((x) => /#e04a3f/i.test(x.title))
      if (b === undefined) return null
      b.setAttribute('data-banc-n16', '1')
      return '[data-banc-n16]'
    })
    let r16 = null
    if (sel16 !== null) {
      r16 = await glisserDe(page, cdp, sel16, ...DEDANS)
      await attendrePose(page)
    }
    const fond1 = await page.evaluate(() => window.__encre.stack.background.color)
    j.cas('N16 · en MODE CIBLÉ (couleur du fond), une nuance glissée vers la toile ne dépose rien : elle choisit pour la CIBLE (le fond), ni estompe ni aplat',
      `nuance trouvée · estompe non · +0 · fond ${fond0} → #e04a3f`, `${sel16 !== null} · estompe ${r16?.pendant?.estompe} · +${(await objets(page)) - n16} · fond ${fond0} → ${fond1}`,
      sel16 !== null && r16?.pendant?.estompe === null && (await objets(page)) === n16 && fond1 === '#e04a3f')
    await touche(page, 'Escape')

    j.cas('aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
  } catch (e) {
    j.cas('exception', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
  } finally {
    await fermer()
  }
})
