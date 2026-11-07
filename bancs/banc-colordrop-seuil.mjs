/**
 * BANC DU RÉGLAGE AU MAINTIEN DU POT DE PEINTURE (ColorDrop, tranche T5 —
 * `docs/remplissage/spec.md` § 1.2 étapes 4b-6, § 1.4, plan § 4 T5).
 *
 * Le geste est JOUÉ (pointeur de confiance CDP, un mouvement toutes les 16 ms) :
 * appui sur la pastille `#btn-couleur`, glisser dans la zone, goutte TENUE
 * immobile (au tremblement de 0,5 px près), puis la pointe glisse pour régler —
 * horizontalement le SEUIL, verticalement la FERMETURE — et relâche. L'aplat se
 * lit au DOCUMENT (`__encre.aplat`, leçon n°48), les valeurs aux préférences
 * (`__encre.prefsValeurs`, la clef `localStorage`).
 *
 *  T. LE SEUIL. Un carré d'encre noire coupé en deux par une ligne GRISE de
 *     contraste ≈ 0,3 avec le papier (mesuré à la capture : prémisse). La
 *     goutte tenue dans la moitié gauche :
 *     T0 un dépôt SANS maintien (lâché avant 350 ms) n'ouvre pas le réglage et
 *        remplit au seuil d'usine (40 % : la ligne grise ne fait pas barrière) ;
 *     T1 tenue, glissée de −80 px (40 → 20 %) : la barre le dit, aucun pas
 *        d'historique pendant le réglage, l'aperçu est la moitié gauche ; au
 *        relâché UN aplat de la moitié GAUCHE seule (la ligne fait barrière),
 *        UN ⌘Z le retire ; 20 % mémorisé ; frames ≤ 8,33 ms, recalculs ≤ 10 Hz ;
 *     T2 tenue, glissée de +120 px (20 → 50 %) : l'aplat TRAVERSE la ligne grise
 *        (les deux moitiés), le contour noir tient toujours ;
 *     T3 Échap pendant le réglage : rien de posé, rien de mémorisé, barre cachée ;
 *     T5 la molette pendant le réglage le FERME sans le valider (valeurs d'avant
 *        rendues, barre cachée), rien de mémorisé ;
 *     T8 la molette pendant un recalcul EN VOL : le maintien suivant rouvre le
 *        réglage, qui règle encore (aucun drapeau « en vol » resté levé) ;
 *     T6 au STYLET, une pointe tenue qui tremble sous le pixel à chaque mouvement
 *        ouvre le réglage quand même ;
 *     T7 les bornes : seuil plafonné à 97,6 %, fermeture arrêtée à 0 ;
 *     T4 rechargé : 50 % relu, et le geste suivant PART de 50 %.
 *  F. LA FERMETURE. Le même carré, OUVERT d'un trou de 3 px (calibré à la
 *     capture : prémisse) :
 *     F0 au défaut (3 px), le trou est fermé — l'aperçu est une zone ;
 *     F1 tenue, glissée de 24 px vers le BAS (3 → 0) : l'aperçu passe à la FUITE,
 *        rien n'est posé au relâché, 0 mémorisé ;
 *     F2 tenue, glissée de 32 px vers le HAUT (0 → 4) : le trou est fermé, UN
 *        aplat posé, 4 mémorisé ;
 *     F3 rechargé : 4 relu, le seuil resté à son défaut.
 *
 *  R. (T6c) LE RÉGLAGE TENU SUR UN APLAT (ligne grise sous le carré, aplat bleu) : sa couleur pour graine ; à 65 % il est
 *     RECOLORÉ (la ligne grise ne borne plus), à 20 % sa sous-zone reçoit un aplat
 *     neuf ; sur une LIGNE, le maintien n'ouvre rien et le relâché la recolore
 *     (un toast le dit) ; R5 la marge de BORD : une bande de ~3 % retranchée par
 *     une ligne donne un aplat neuf ; R6 sous Alpha Lock, le toast le dit.
 *  E. « LA ZONE EST-ELLE L'APLAT ? » par ÉROSION (garde T6c) : un canal mince
 *     coupé → aplat neuf ; une dentelle (anneau mince, un quart détaché) → aplat
 *     neuf ; posé à ×1, redéposé à ×4 → reconnu, recoloré.
 *  C. LA CONSOLE d'un profil d'avant T5 : les champs ABSENTS sont complétés en
 *     silence et le profil réécrit complet ; un champ PRÉSENT illisible reste
 *     nommé (n°80) ; l'auto-test des préférences est vert.
 *
 * ROUGE sur le témoin (base sans T5) : le maintien n'y règle rien — à 20 % le
 * carré se remplit en entier, à « fermeture 0 » le trou reste fermé. Headless
 * OBLIGATOIRE ; `ENCRE_URL` obligatoire (le harnais refuse 5173 et 4180).
 * `SEUIL_SESSIONS` (ex. `T`) joue un sous-ensemble ; absent, toutes.
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { champHexCouleurs, choisirOutil, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
const W = 1280
const H = 800
const FILL = '#1f6fd6'
/** Session R (T6c) : la couleur qui RECOLORE ou remplit par-dessus l'aplat bleu. */
const FILL2 = '#d6531f'
const ENCRE = '#1c1c1e'
/** Une ligne GRISE dont le contraste avec le papier (#f7f5f0) est ≈ 0,30 :
 * |171 − 247| / 255 = 0,298 au canal le plus écarté. */
const GRIS = '#aba9a4'
const SESSIONS = process.env.SEUIL_SESSIONS ?? null
const joue = (s) => SESSIONS === null || SESSIONS.includes(s)
const CARRE = { x0: 240, y0: 200, x1: 640, y1: 600 }
const XG = 440
const GAUCHE = [340, 400]
const DROITE = [540, 400]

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
const rgb = (hex) => {
  const v = parseInt(hex.replace('#', ''), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}
const pixel = (img, x, y) => {
  const i = (Math.round(y) * img.w + Math.round(x)) * img.bpp
  return [img.px[i], img.px[i + 1], img.px[i + 2]]
}
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))
const attendre = (ms) => new Promise((r) => setTimeout(r, ms))
const p95 = (v) => {
  if (v.length === 0) return NaN
  const s = [...v].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(0.95 * s.length))]
}
const cacherToast = (page) => page.addStyleTag({ content: '#toast { visibility: hidden !important; }' })

/** Le relevé du rAF (la durée de chaque callback d'image), posé AVANT l'app. */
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
  // LE RÉGLAGE RETARDÉ (T8) — par le BANC, au `postMessage` : une demande
  // `reglage` part au Worker `__cdRetardReglage` ms plus tard (0 : aussitôt). Une
  // demande partie après une carte neuve porte une génération périmée : le
  // Worker l'ignore, aucune réponse ne revient jamais.
  window.__cdRetardReglage = 0
  const poster = Worker.prototype.postMessage
  Worker.prototype.postMessage = function (m, t) {
    const r = window.__cdRetardReglage
    if (r > 0 && m !== null && typeof m === 'object' && m.type === 'reglage') {
      setTimeout(() => poster.call(this, m, t), r)
      return
    }
    return poster.call(this, m, t)
  }
}

/** Le carré d'un trait, refermé en dépassant son départ. */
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

async function choisirCouleur(page, hex) {
  const estOuverte = () => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
  if (await estOuverte()) {
    await page.click('#btn-couleur')
    await frame(page, 2)
  }
  await page.click('#btn-couleur')
  await frame(page, 2)
  if (await estOuverte()) {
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

const nbObjets = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
const sonde = (page) => page.evaluate(() => (typeof window.__encre.colorDrop === 'function' ? window.__encre.colorDrop() : null))
const prefs = (page) => page.evaluate(() => {
  const v = window.__encre.prefsValeurs?.() ?? {}
  return { seuil: v.colorDropSeuil, fermeture: v.colorDropFermeture }
})
const barre = (page) => page.evaluate(() => {
  const b = document.getElementById('barre-colordrop')
  return b === null || b.hidden ? null : b.textContent
})
const toastVu = (page) => page.evaluate(() => {
  const t = document.getElementById('toast')
  return t !== null && t.classList.contains('visible') ? t.textContent : ''
})
const dernierAplat = (page) =>
  page.evaluate(() => {
    const S = window.__encre.strokes
    for (let i = S.length - 1; i >= 0; i--) if (S[i].forme === 'aplat' && !S[i].deleted) return window.__encre.aplat(i)
    return null
  })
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
/** Le point ÉCRAN `(x, y)` est-il dans l'aplat (lu au document) ? */
async function couvre(page, a, x, y) {
  if (a === null) return false
  const [wx, wy] = await page.evaluate(([px, py]) => {
    const c = window.__encre.camera
    c.ecranVersNoeud(px, py, c.node)
    return [c.ptX, c.ptY]
  }, [x, y])
  return pointDans(a, (wx - a.originX) * a.drawZoom, (wy - a.originY) * a.drawZoom)
}

/** Attend la fin du geste (la zone revenue du Worker), 12 s au plus. */
async function attendrePose(page) {
  for (let k = 0; k < 240; k++) {
    const s = await sonde(page)
    if (s === null || s.geste === null) break
    await attendre(50)
  }
  await frame(page, 6)
  await page.waitForTimeout(250)
}

/** Le plus long trou entre deux mouvements du GLISSER vers la cible (ms). Au-delà
 * de 350 ms la pointe est « tenue » EN ROUTE et le réglage s'ouvre là — c'est
 * voulu (comme Procreate), mais sous une machine affamée le banc le provoque
 * sans le vouloir : relevé à chaque session pour qu'un rouge de ce genre se lise
 * (mesuré le 07/11 sous une charge de 14-20 : T3 « réglé 0 », ancre en route). */
let trouGlisserMax = 0

/**
 * LE GESTE DU RÉGLAGE : appui sur la pastille, glisser jusqu'à `(tx, ty)`, goutte
 * TENUE `tenir` ms (tremblement de 0,5 px), puis la pointe parcourt
 * `(dx, dy)` à 2 px par mouvement (16 ms), attend `apres` ms (la carte refaite
 * revient), et finit : `fin = 'relacher'` (le relâché valide) ou `'echap'`.
 * Rend les sondes au maintien et après le réglage, la barre à chacun, les
 * frames du réglage et le nombre de recalculs partis.
 */
async function regler(page, cdp, tx, ty, { tenir = 600, dx = 0, dy = 0, apres = 700, fin = 'relacher', pendant = null, stylet = false } = {}) {
  const bt = await page.evaluate(() => {
    const r = document.getElementById('btn-couleur').getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  })
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: stylet ? 'pen' : 'mouse', ...(stylet ? { force: 0.5 } : {}) }
  const bouger = (x, y) => cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x, y })
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: bt[0], y: bt[1] })
  let tPrec = Date.now()
  for (let i = 1; i <= 36; i++) {
    const u = i / 36
    await bouger(bt[0] + (tx - bt[0]) * u, bt[1] + (ty - bt[1]) * u)
    const t = Date.now()
    trouGlisserMax = Math.max(trouGlisserMax, t - tPrec)
    tPrec = t
    await attendre(16)
  }
  const t0 = Date.now()
  let k = 0
  while (Date.now() - t0 < tenir) {
    // la souris tremble entre deux points ; le STYLET, lui, ne repasse jamais
    // par le même : des coordonnées sous-pixel qui changent à chaque mouvement,
    // à ~200 Hz (une tablette) — chaque frame en voit au moins un neuf
    if (stylet) await bouger(tx + 0.4 * Math.sin(++k * 1.7), ty + 0.4 * Math.cos(k * 2.3))
    else await bouger(tx + ((Date.now() / 16) % 2 < 1 ? 0.5 : 0), ty)
    await attendre(stylet ? 4 : 16)
  }
  const auMaintien = await sonde(page)
  const barreMaintien = await barre(page)
  const n0 = await nbObjets(page)
  await page.evaluate(() => {
    window.__cdFrames.length = 0
    window.__cdMesure = true
  })
  const envois0 = auMaintien?.reglagesEnvoyes ?? 0
  const pas = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 2))
  const tReg = Date.now()
  for (let i = 1; i <= pas; i++) {
    await bouger(tx + (dx * i) / pas, ty + (dy * i) / pas)
    await attendre(16)
  }
  const dureeReglage = Date.now() - tReg
  const t1 = Date.now()
  while (Date.now() - t1 < apres) {
    await bouger(tx + dx + ((Date.now() / 16) % 2 < 1 ? 0.5 : 0), ty + dy)
    await attendre(16)
  }
  const frames = await page.evaluate(() => {
    window.__cdMesure = false
    return window.__cdFrames.slice()
  })
  // un crochet PENDANT le réglage (la caméra qui bouge…), la pointe toujours tenue
  if (pendant !== null) await pendant(commun, tx + dx, ty + dy)
  const apresReglage = await sonde(page)
  const barreReglage = await barre(page)
  const nPendant = await nbObjets(page)
  if (fin === 'echap') {
    await page.keyboard.press('Escape')
    await frame(page, 3)
  }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: tx + dx, y: ty + dy })
  return {
    auMaintien, barreMaintien, apresReglage, barreReglage, frames,
    envois: (apresReglage?.reglagesEnvoyes ?? 0) - envois0, dureeReglage,
    pasPendant: nPendant - n0,
  }
}

/** Un dépôt SANS maintien : glisser puis lâcher 120 ms après l'arrivée. */
async function deposerVite(page, cdp, tx, ty) {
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
  const s = await sonde(page)
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: tx, y: ty })
  return s
}

async function recharger(page) {
  await page.evaluate(() => window.__encre.flushEcritures?.())
  await page.waitForTimeout(300)
  await page.reload({ waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
  await cacherToast(page)
  await frame(page, 8)
  await page.waitForTimeout(400)
}

const fmtS = (s) => s === null || s?.geste == null ? 'aucun geste' :
  `réglage ${s.geste.reglage} · seuil ${s.geste.seuil} · fermeture ${s.geste.fermeture} · aperçu ${s.geste.apercu}${s.apercuVisible ? ' (visible)' : ''}`

/** Contraste au canal le plus écarté, la formule du noyau (`a · max |c − graine|`). */
const contraste = (c, p) => Math.max(Math.abs(c[0] - p[0]), Math.abs(c[1] - p[1]), Math.abs(c[2] - p[2])) / 255

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU RÉGLAGE AU MAINTIEN DU POT DE PEINTURE (ColorDrop, T5)', async (j) => {
  j.note(`build testé ${URL_TESTE}`)

  /* ═════ SESSION T — le seuil ═════ */
  if (joue('T')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      // la ligne grise D'ABORD, le carré noir par-dessus : à leurs croisements le
      // contour reste noir (dessus, le gris l'ouvrirait d'une porte de contraste
      // 0,3 — une fuite au seuil d'usine, mesurée au premier jet)
      await choisirCouleur(page, GRIS)
      await geste(cdp, segment(XG, CARRE.y0 - 30, XG, CARRE.y1 + 30, 48), { type: 'mouse' })
      await frame(page, 4)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, carre(CARRE), { type: 'mouse' })
      await frame(page, 6)
      await choisirCouleur(page, FILL)
      const papier = await page.evaluate(() => window.__encre.stack.background.color)
      const img = await capture(page)
      const cGris = contraste(pixel(img, XG, 400), rgb(papier))
      j.cas('prémisse · la ligne grise a un contraste ≈ 0,3 avec le papier (au centre de son trait, à la capture)',
        '0,25 ≤ c ≤ 0,35', `${cGris.toFixed(3)} (pixel ${pixel(img, XG, 400)} · papier ${papier})`, cGris >= 0.25 && cGris <= 0.35)
      const p0 = await prefs(page)
      j.note(`T · préférences au départ : ${JSON.stringify(p0)}`)

      // T0 — un dépôt sans maintien : le seuil d'usine, aucun réglage ouvert
      const n0 = await nbObjets(page)
      const s0 = await deposerVite(page, cdp, ...GAUCHE)
      await attendrePose(page)
      const a0 = await dernierAplat(page)
      const s0b = await sonde(page)
      const g0 = await couvre(page, a0, ...GAUCHE)
      const d0 = await couvre(page, a0, ...DROITE)
      j.cas('T0 · un dépôt lâché AVANT 350 ms n’ouvre pas le réglage ; au seuil d’usine (40 %) la ligne grise ne fait pas barrière : les deux moitiés',
        'réglage false · 0 ouverture · +1 · gauche · droite',
        `${fmtS(s0)} · ouvertures ${s0b?.reglages} · +${(await nbObjets(page)) - n0} · gauche ${g0} · droite ${d0}`,
        s0?.geste?.reglage === false && s0b?.reglages === 0 && (await nbObjets(page)) - n0 === 1 && g0 && d0)
      j.note(`T0 · toast : « ${await toastVu(page)} »`)
      // ⌘Z SEULEMENT si un aplat a été posé : sinon il retirerait la ligne grise
      // et fausserait tout le reste de la session
      const annulerAplat = async (n) => {
        if ((await nbObjets(page)) === n) return
        await page.evaluate(() => document.activeElement?.blur())
        await page.keyboard.press('Meta+z')
        await frame(page, 4)
      }
      await annulerAplat(n0)

      // T1 — 40 → 20 % : la ligne grise fait barrière
      const n1 = await nbObjets(page)
      const r1 = await regler(page, cdp, ...GAUCHE, { dx: -80 })
      j.cas('T1 · goutte tenue ≥ 350 ms : le réglage s’ouvre, la barre bleue dit « Seuil 40 % » et « Fermer les trous 3 px »',
        'réglage true · seuil 0,4 · fermeture 3 · barre', `${fmtS(r1.auMaintien)} · barre « ${r1.barreMaintien} »`,
        r1.auMaintien?.geste?.reglage === true && r1.auMaintien.geste.seuil === 0.4 && r1.auMaintien.geste.fermeture === 3 &&
          /Seuil 40 %/.test(r1.barreMaintien ?? '') && /Fermer les trous 3 px/.test(r1.barreMaintien ?? ''))
      j.cas('T1 · glissée de −80 px : seuil 20 %, la barre le dit, l’aperçu PLEIN reste à l’écran, aucun objet ni pas posé pendant le réglage',
        'seuil 0,2 · « Seuil 20 % » · aperçu · +0', `${fmtS(r1.apresReglage)} · barre « ${r1.barreReglage} » · +${r1.pasPendant}`,
        r1.apresReglage?.geste?.seuil === 0.2 && /Seuil 20 %/.test(r1.barreReglage ?? '') && r1.apresReglage.apercuVisible === true && r1.pasPendant === 0)
      const hz = r1.envois / ((r1.dureeReglage + 700) / 1000)
      j.cas('T1 · frame p95 ≤ 8,33 ms pendant le réglage (callbacks d’image) ; recalculs au Worker ≤ 10 par seconde',
        'p95 ≤ 8,33 · ≤ 10 Hz', `${r1.frames.length} frames · p95 ${p95(r1.frames).toFixed(2)} ms · max ${Math.max(...r1.frames).toFixed(2)} · ${r1.envois} recalculs en ${r1.dureeReglage + 700} ms (${hz.toFixed(1)} Hz) · carte ${r1.apresReglage?.reglageCarteMs?.toFixed?.(1)} ms au Worker`,
        r1.frames.length >= 10 && p95(r1.frames) <= 8.33 && r1.envois >= 1 && hz <= 10)
      await attendrePose(page)
      const a1 = await dernierAplat(page)
      const g1 = await couvre(page, a1, ...GAUCHE)
      const d1 = await couvre(page, a1, ...DROITE)
      j.cas('T1 · au relâché : UN aplat, la moitié GAUCHE seule (la ligne grise fait barrière à 20 %), barre cachée',
        '+1 · gauche · pas droite · barre cachée', `+${(await nbObjets(page)) - n1} · gauche ${g1} · droite ${d1} · barre « ${await barre(page)} »`,
        (await nbObjets(page)) - n1 === 1 && g1 && !d1 && (await barre(page)) === null)
      // CONTRE-PREUVE : le même oracle (« gauche seule ») sur l'aplat de T0 (posé
      // au seuil d'usine, sans réglage) DOIT tomber — sinon il ne distingue rien
      j.cas('T1 · l’oracle « la moitié gauche seule » appliqué à l’aplat de T0 (40 %, sans réglage)', 'gauche · pas droite',
        `gauche ${g0} · droite ${d0}`, a0 !== null && g0 && !d0, { contrePreuve: true })
      const p1 = await prefs(page)
      j.cas('T1 · 20 % mémorisé au relâché (la fermeture inchangée)', 'seuil 20 · fermeture 3', JSON.stringify(p1), p1.seuil === 20 && p1.fermeture === 3)
      await annulerAplat(n1)
      j.cas('T1 · UN ⌘Z retire l’aplat (le carré et la ligne restent)', `${n1} objets`, `${await nbObjets(page)} objets`, (await nbObjets(page)) === n1)

      // T2 — 20 → 50 % : la ligne grise est traversée, le contour noir tient
      const r2 = await regler(page, cdp, ...GAUCHE, { dx: 120 })
      await attendrePose(page)
      const a2 = await dernierAplat(page)
      const g2 = await couvre(page, a2, ...GAUCHE)
      const d2 = await couvre(page, a2, ...DROITE)
      const dehors = await couvre(page, a2, 140, 400)
      j.cas('T2 · réglé de 20 à 50 % (il PART de la valeur mémorisée) : l’aplat traverse la ligne grise — les deux moitiés —, le carré noir tient',
        'départ 0,2 · réglé 0,5 · gauche · droite · pas dehors',
        `départ ${r2.auMaintien?.geste?.seuil} · réglé ${r2.apresReglage?.geste?.seuil} · gauche ${g2} · droite ${d2} · dehors ${dehors}`,
        r2.auMaintien?.geste?.seuil === 0.2 && r2.apresReglage?.geste?.seuil === 0.5 && g2 && d2 && !dehors)
      // (seulement si l'aplat de T1 est celui d'un seuil de 20 % : sur le témoin,
      // qui ne règle rien, il couvre les deux moitiés — c'est son rouge, pas un
      // banc complaisant)
      if (g1 && !d1) {
        j.cas('T2 · l’oracle « traverse la ligne grise » appliqué à l’aplat de T1 (20 %)', 'gauche · droite · pas dehors',
          `gauche ${g1} · droite ${d1}`, a1 !== null && g1 && d1, { contrePreuve: true })
      } else j.nonJoue('contre-preuve de T2', 'l’aplat de T1 n’est pas celui de 20 % (témoin)')
      const p2 = await prefs(page)
      j.cas('T2 · 50 % mémorisé', 'seuil 50', JSON.stringify(p2), p2.seuil === 50)

      // T3 — Échap pendant le réglage : rien de posé, rien de mémorisé (l'aplat de
      // T2 retiré d'abord : la goutte posée sur un aplat ne règle pas, elle le vise)
      await annulerAplat(n1)
      const n3 = await nbObjets(page)
      const r3 = await regler(page, cdp, ...GAUCHE, { dx: -40, fin: 'echap' })
      await attendrePose(page)
      const p3 = await prefs(page)
      const s3 = await sonde(page)
      j.cas('T3 · Échap pendant le réglage (seuil réglé à 40 %) : rien n’est posé, 50 % reste mémorisé, la barre est cachée, aucun geste levé',
        'réglé 0,4 · +0 · seuil 50 · barre cachée · geste null',
        `réglé ${r3.apresReglage?.geste?.seuil} · +${(await nbObjets(page)) - n3} · ${JSON.stringify(p3)} · barre « ${await barre(page)} » · geste ${JSON.stringify(s3?.geste ?? null)}`,
        r3.apresReglage?.geste?.seuil === 0.4 && (await nbObjets(page)) === n3 && p3.seuil === 50 && (await barre(page)) === null && s3?.geste === null)

      // T5 — la caméra bouge pendant le réglage (molette) : le réglage se ferme,
      // la barre disparaît, la goutte reprend la pointe ; le relâché ne mémorise rien
      const n5 = await nbObjets(page)
      const r5 = await regler(page, cdp, ...GAUCHE, {
        dx: -40,
        fin: 'echap',
        pendant: async (commun, x, y) => {
          for (let k = 0; k < 4; k++) {
            await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseWheel', x, y, deltaX: 0, deltaY: -60 })
            await attendre(16)
          }
          await attendre(300)
        },
      })
      await attendrePose(page)
      const p5 = await prefs(page)
      j.cas('T5 · la molette pendant le réglage : il se FERME sans être validé (les valeurs d’avant reviennent : 0,5), barre cachée, rien n’est posé ni mémorisé',
        'ouvert au maintien · fermé après la molette · seuil 0,5 rendu · barre cachée · +0 · seuil 50',
        `maintien ${r5.auMaintien?.geste?.reglage} · après ${fmtS(r5.apresReglage)} · barre « ${r5.barreReglage} » · +${(await nbObjets(page)) - n5} · ${JSON.stringify(p5)}`,
        r5.auMaintien?.geste?.reglage === true && r5.apresReglage?.geste?.reglage === false && r5.apresReglage.geste.seuil === 0.5 &&
          r5.barreReglage === null && (await nbObjets(page)) === n5 && p5.seuil === 50)

      // T8 — la molette AU MILIEU d'un recalcul (la pointe vient de bouger, la
      // demande est retardée de 1,5 s par le banc : elle est en vol quand la
      // caméra se pose et que la carte neuve part) : la carte neuve change de génération, la réponse est
      // jetée ; le maintien suivant ROUVRE le réglage, et il règle encore — un
      // drapeau « en vol » resté levé figerait l'aperçu (garde T5, point 1)
      let t8 = null
      await page.evaluate(() => { window.__cdRetardReglage = 1500 })
      const r8 = await regler(page, cdp, ...GAUCHE, {
        dx: -20,
        apres: 0,
        fin: 'echap',
        pendant: async (commun, x, y) => {
          const envoisAvant = (await sonde(page))?.reglagesEnvoyes ?? 0
          for (let k = 0; k < 2; k++) {
            await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseWheel', x, y, deltaX: 0, deltaY: -60 })
            await attendre(8)
          }
          const t0 = Date.now()
          while (Date.now() - t0 < 2600) {
            await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: x + ((Date.now() / 16) % 2 < 1 ? 0.5 : 0), y })
            await attendre(16)
          }
          const rouvert = await sonde(page)
          const envoisRouvert = rouvert?.reglagesEnvoyes ?? 0
          for (let i = 1; i <= 20; i++) {
            await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: x - 2 * i, y })
            await attendre(16)
          }
          const t1 = Date.now()
          while (Date.now() - t1 < 900) {
            await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: x - 40, y })
            await attendre(16)
          }
          t8 = { envoisAvant, rouvert, envoisRouvert, regle: await sonde(page) }
        },
      })
      await page.evaluate(() => { window.__cdRetardReglage = 0 })
      await attendrePose(page)
      j.cas('T8 · molette pendant un recalcul en vol, puis la goutte retenue : le réglage se ROUVRE et règle encore (un recalcul repart)',
        'rouvert · seuil 0,5 → 0,4 · ≥ 1 recalcul après réouverture',
        t8 === null ? 'aucune mesure' : `rouvert ${t8.rouvert?.geste?.reglage} (seuil ${t8.rouvert?.geste?.seuil}) · réglé ${t8.regle?.geste?.seuil} · recalculs après réouverture ${(t8.regle?.reglagesEnvoyes ?? 0) - t8.envoisRouvert} · aperçu ${t8.regle?.geste?.apercu}`,
        t8 !== null && t8.rouvert?.geste?.reglage === true && t8.regle?.geste?.reglage === true && t8.regle.geste.seuil === 0.4 &&
          (t8.regle.reglagesEnvoyes ?? 0) - t8.envoisRouvert >= 1)
      j.note(`T8 · à la fin du crochet : ${fmtS(r8.apresReglage)}`)
      // T6 — le STYLET tenu « immobile » tremble sous le pixel à chaque mouvement :
      // le réglage s'ouvre quand même (la pointe à un tremblement de l'aperçu)
      const r6 = await regler(page, cdp, ...GAUCHE, { stylet: true, tenir: 900, dx: -40, fin: 'echap' })
      await attendrePose(page)
      j.cas('T6 · au STYLET, la pointe tenue tremble sous le pixel (jamais deux fois le même point) : le réglage s’ouvre, et règle',
        'réglage true au maintien · seuil 0,4 après −40 px', `${fmtS(r6.auMaintien)} · après ${r6.apresReglage?.geste?.seuil}`,
        r6.auMaintien?.geste?.reglage === true && r6.apresReglage?.geste?.seuil === 0.4)

      // T7 — les BORNES : très loin à droite, le seuil plafonne à 97,6 % (celui de
      // Procreate) ; très loin vers le bas, la fermeture s'arrête à 0 (Échap :
      // rien de mémorisé)
      const r7 = await regler(page, cdp, ...GAUCHE, { dx: 240, dy: 200, fin: 'echap' })
      await attendrePose(page)
      const p7 = await prefs(page)
      j.cas('T7 · glissée de +240 px à droite et 200 px vers le bas : seuil plafonné à 97,6 %, fermeture à 0, la barre le dit ; Échap ne mémorise rien',
        'seuil 0,976 · fermeture 0 · « Seuil 97,6 % » · seuil 50 gardé',
        `${fmtS(r7.apresReglage)} · barre « ${r7.barreReglage} » · ${JSON.stringify(p7)}`,
        r7.apresReglage?.geste?.seuil === 0.976 && r7.apresReglage.geste.fermeture === 0 && /Seuil 97,6 %/.test(r7.barreReglage ?? '') && p7.seuil === 50)

      // T4 — rechargé : 50 % relu, le geste suivant en part
      await recharger(page)
      const p4 = await prefs(page)
      const brut = await page.evaluate(() => {
        try { return JSON.parse(localStorage.getItem('encre-prefs-v1') ?? '{}').colorDropSeuil } catch { return 'illisible' }
      })
      const s4 = await deposerVite(page, cdp, ...GAUCHE)
      await attendrePose(page)
      j.cas('T4 · rechargé : 50 % relu (préférences et disque), et le geste suivant PART de 0,5',
        'seuil 50 · disque 50 · geste 0,5', `${JSON.stringify(p4)} · disque ${brut} · geste ${s4?.geste?.seuil}`,
        p4.seuil === 50 && brut === 50 && s4?.geste?.seuil === 0.5)
      j.note(`trou max entre deux mouvements du glisser : ${trouGlisserMax} ms (≥ 350 : réglage ouvert en route possible)`)
      trouGlisserMax = 0
      j.cas('T · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION R — le réglage tenu sur un APLAT (T6c) ═════ */
  // Un carré noir rempli de BLEU, puis une ligne GRISE par-dessus qui le coupe.
  // Graine = le bleu de l'aplat (spec § 1.8) : contraste du gris ≈ 0,55, du noir
  // ≈ 0,72. À 40 % (défaut) la ligne fait barrière ; à 65 % elle ne la fait plus
  // (le noir, si) : la zone redevient l'aplat entier → il est RECOLORÉ ; à 20 %,
  // la sous-zone gauche reçoit un aplat neuf. Sur la LIGNE, le maintien n'ouvre
  // rien (option (a) du lead) : le relâché la recolore, comme en T4.
  if (joue('R')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      // la ligne grise D'ABORD, sous le carré (session T : posée dessus, elle
      // ouvrirait le contour noir à ses croisements dès qu'elle ne borne plus)
      await choisirCouleur(page, GRIS)
      await geste(cdp, segment(XG, CARRE.y0 - 30, XG, CARRE.y1 + 30, 48), { type: 'mouse' })
      await frame(page, 4)
      await choisirCouleur(page, ENCRE)
      await geste(cdp, carre(CARRE), { type: 'mouse' })
      await frame(page, 4)
      const idCarre = (await page.evaluate(() => window.__encre.strokes.length)) - 1
      // l'aplat bleu, au seuil d'usine sur le papier (la ligne grise, 0,3 contre
      // le papier, ne borne pas) : il couvre le carré entier
      await choisirCouleur(page, FILL)
      await deposerVite(page, cdp, ...GAUCHE)
      await attendrePose(page)
      const bleu = await dernierAplat(page)
      await choisirCouleur(page, FILL2)
      j.cas('prémisse R · un aplat BLEU couvre tout le carré, coupé par la ligne grise', `aplat ${FILL} · gauche · droite`,
        bleu === null ? 'aucun aplat' : `aplat ${bleu.id} ${bleu.color} · gauche ${await couvre(page, bleu, ...GAUCHE)} · droite ${await couvre(page, bleu, ...DROITE)}`,
        bleu !== null && bleu.color === FILL && (await couvre(page, bleu, ...GAUCHE)) && (await couvre(page, bleu, ...DROITE)))
      const pc = async () => (await prefs(page)).seuil

      // R1 + R2 — tenue sur l'aplat, montée à 65 % : il est RECOLORÉ (aucun objet de plus)
      const n1 = await nbObjets(page)
      const r1 = await regler(page, cdp, ...GAUCHE, { dx: (65 - (await pc())) * 4 })
      await attendrePose(page)
      const a1 = await page.evaluate((i) => window.__encre.aplat(i), bleu.id)
      j.note(`R2 · toast « ${await toastVu(page)} » · bilan ${(await sonde(page))?.bilan ?? '—'}`)
      j.cas('R1 · goutte TENUE sur un APLAT : le réglage s’ouvre (la barre), sa couleur pour graine', 'réglage true · barre',
        `${fmtS(r1.auMaintien)} · barre « ${r1.barreMaintien} »`, r1.auMaintien?.geste?.reglage === true && r1.barreMaintien !== null)
      j.cas('R2 · réglé à 65 % : la ligne grise (0,55 contre le bleu) ne borne plus — la zone est l’aplat entier, il est RECOLORÉ, aucun objet de plus',
        `réglé 0,65 · +0 · aplat ${FILL2}`, `réglé ${r1.apresReglage?.geste?.seuil} · +${(await nbObjets(page)) - n1} · aplat ${a1?.color}`,
        r1.apresReglage?.geste?.seuil === 0.65 && (await nbObjets(page)) === n1 && a1?.color === FILL2)
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('Meta+z')
      await frame(page, 4)
      const bleuRendu = (await page.evaluate((i) => window.__encre.aplat(i), bleu.id))?.color

      // R3 — tenue sur l'aplat, descendue à 20 % : la SOUS-ZONE gauche reçoit un aplat neuf
      const n3 = await nbObjets(page)
      const r3 = await regler(page, cdp, ...GAUCHE, { dx: (20 - (await pc())) * 4 })
      await attendrePose(page)
      const a3 = await dernierAplat(page)
      const g3 = await couvre(page, a3, ...GAUCHE)
      const d3 = await couvre(page, a3, ...DROITE)
      j.cas('R3 · réglé à 20 % : la ligne borne — UN aplat NEUF de la sous-zone gauche, l’aplat bleu intact (⌘Z l’avait rendu bleu)',
        `bleu rendu · réglé 0,2 · +1 · neuf ${FILL2} · gauche · pas droite`,
        `bleu ${bleuRendu} · réglé ${r3.apresReglage?.geste?.seuil} · +${(await nbObjets(page)) - n3} · neuf ${a3?.id === bleu.id ? '(le même)' : a3?.color} · gauche ${g3} · droite ${d3}`,
        bleuRendu === FILL && r3.apresReglage?.geste?.seuil === 0.2 && (await nbObjets(page)) - n3 === 1 && a3 !== null && a3.id !== bleu.id &&
          a3.color === FILL2 && g3 && !d3)
      // CONTRE-PREUVE : l'oracle de R2 (« recoloré, aucun objet de plus ») sur R3
      j.cas('R3 · l’oracle de R2 (« +0, l’aplat recoloré ») appliqué à R3', '+0 · aplat recoloré',
        `+${(await nbObjets(page)) - n3}`, (await nbObjets(page)) === n3, { contrePreuve: true })
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('Meta+z')
      await frame(page, 4)

      // R4 — sur une LIGNE (le bord noir du carré : de l'encre à tout seuil), le
      // maintien n'ouvre rien ; le relâché la recolore (T4)
      const r4 = await regler(page, cdp, CARRE.x0, 400, { dx: 0, apres: 200 })
      const toast4 = await toastVu(page)
      await attendrePose(page)
      const c4 = await page.evaluate((i) => window.__encre.strokes[i].color, idCarre)
      j.cas('R4 · goutte TENUE sur une LIGNE (le bord noir) : aucun réglage (une recoloration n’a pas de seuil) mais un toast le DIT, et la ligne est recolorée au relâché',
        `réglage false · barre absente · toast « sans seuil » · ligne ${FILL2}`, `réglage ${r4.auMaintien?.geste?.reglage} · barre « ${r4.barreMaintien} » · toast « ${toast4} » · ligne ${c4}`,
        r4.auMaintien?.geste?.reglage === false && r4.barreMaintien === null && /sans seuil/.test(toast4) && c4 === FILL2)
      // R5 — la marge de BORD (garde T6c) : une ligne NOIRE près du bord droit
      // retranche une bande de ~3 % de l'aplat (12 px × 400) ; à 65 % elle borne
      // (0,72 contre le bleu), la ligne grise non. Une marge RELATIVE de 5 %
      // RECOLORAIT l'aplat entier — l'aperçu montrait la sous-zone ; la marge de
      // bord (1,5 px × le périmètre, ~2 400 px < 4 800) pose un aplat NEUF
      await choisirCouleur(page, ENCRE)
      await geste(cdp, segment(618, CARRE.y0 - 30, 618, CARRE.y1 + 30, 48), { type: 'mouse' })
      await frame(page, 4)
      await choisirCouleur(page, FILL2)
      const n5 = await nbObjets(page)
      const r5 = await regler(page, cdp, ...GAUCHE, { dx: (65 - (await pc())) * 4 })
      await attendrePose(page)
      const a5 = await dernierAplat(page)
      const bleu5 = (await page.evaluate((i) => window.__encre.aplat(i), bleu.id))?.color
      const g5 = await couvre(page, a5, ...GAUCHE)
      const bande5 = await couvre(page, a5, 629, 400)
      j.cas('R5 · une ligne noire retranche une bande de ~3 % de l’aplat (elle borne à 65 %) : UN aplat NEUF sans la bande, l’aplat bleu NON recoloré',
        `réglé 0,65 · +1 · neuf ${FILL2} · gauche · pas la bande · bleu ${FILL}`,
        `réglé ${r5.apresReglage?.geste?.seuil} · +${(await nbObjets(page)) - n5} · neuf ${a5?.id === bleu.id ? '(le bleu)' : a5?.color} · gauche ${g5} · bande ${bande5} · bleu ${bleu5}`,
        r5.apresReglage?.geste?.seuil === 0.65 && (await nbObjets(page)) - n5 === 1 && a5 !== null && a5.id !== bleu.id && g5 && !bande5 && bleu5 === FILL)
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('Meta+z')
      await frame(page, 4)

      // R6 — sous ALPHA LOCK, la goutte tenue sur l'aplat n'ouvre pas de réglage
      // (le relâché recolore) : le toast le dit
      await page.evaluate(() => window.__encre.stack.setAlphaLock(window.__encre.stack.activeId, true))
      const r6 = await regler(page, cdp, ...GAUCHE, { dx: 0, apres: 200, fin: 'echap' })
      const toast6 = await toastVu(page)
      await attendrePose(page)
      await page.evaluate(() => window.__encre.stack.setAlphaLock(window.__encre.stack.activeId, false))
      j.cas('R6 · sous ALPHA LOCK, goutte tenue sur l’aplat : aucun réglage, et le toast le dit (« Alpha Lock : recoloration, sans seuil »)',
        'réglage false · toast « Alpha Lock »', `réglage ${r6.auMaintien?.geste?.reglage} · toast « ${toast6} »`,
        r6.auMaintien?.geste?.reglage === false && /Alpha Lock : recoloration/.test(toast6))
      j.cas('R · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION E — « la zone est-elle l'aplat ? » par ÉROSION (garde T6c passe 2) ═════ */
  // Un écart ne compte que PROFOND (> 2 px de masque du bord de l'aplat, × le
  // grossissement depuis sa pose), sous un plancher de 16 px. Une marge
  // proportionnelle se trompait d'échelle sur les aplats MINCES : un canal coupé
  // par une ligne était recoloré d'un bout à l'autre.
  if (joue('E')) {
    const scene = async () => {
      const o = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
      await cacherToast(o.page)
      await frame(o.page, 6)
      await reglerTaille(o.page, 10)
      await choisirCouleur(o.page, ENCRE)
      return o
    }
    const cercleN = (cx, cy, R, n = 96) => {
      const pts = []
      for (let k = 0; k <= n + 6; k++) {
        const t = (k / n) * 2 * Math.PI
        pts.push([cx + R * Math.cos(t), cy + R * Math.sin(t), 0.5])
      }
      return pts
    }
    const aplatEn = (page, x, y) => page.evaluate(async ([px, py]) => {
      const c = window.__encre.camera
      c.ecranVersNoeud(px, py, c.node)
      return [c.ptX, c.ptY]
    }, [x, y])
    const contient = async (page, a, x, y) => {
      if (a === null) return false
      const [wx, wy] = await aplatEn(page, x, y)
      return pointDans(a, (wx - a.originX) * a.drawZoom, (wy - a.originY) * a.drawZoom)
    }
    // E1 — un CANAL de 10 px (400 de long) rempli, puis coupé par une ligne à 25 %
    // de sa longueur : la goutte sur la grande partie remplit UN aplat NEUF
    {
      const { page, cdp, erreurs, fermer } = await scene()
      try {
        await geste(cdp, segment(290, 380, 710, 380, 60), { type: 'mouse' })
        await geste(cdp, segment(290, 400, 710, 400, 60), { type: 'mouse' })
        await geste(cdp, segment(300, 365, 300, 415, 12), { type: 'mouse' })
        await geste(cdp, segment(700, 365, 700, 415, 12), { type: 'mouse' })
        await frame(page, 4)
        await choisirCouleur(page, FILL)
        await deposerVite(page, cdp, 500, 390)
        await attendrePose(page)
        const canal = await dernierAplat(page)
        const premisse = canal !== null && (await contient(page, canal, 400, 390)) && (await contient(page, canal, 650, 390))
        j.cas('prémisse E1 · le canal (400 × 10 px) est rempli d’un bout à l’autre', 'aplat · x 400 · x 650', `aplat ${canal?.id} · ${premisse}`, premisse)
        await choisirCouleur(page, ENCRE)
        await geste(cdp, segment(600, 355, 600, 425, 12), { type: 'mouse' })
        await frame(page, 4)
        await choisirCouleur(page, FILL2)
        const n1 = await nbObjets(page)
        await deposerVite(page, cdp, 400, 390)
        await attendrePose(page)
        const a1 = await dernierAplat(page)
        const canalApres = (await page.evaluate((i) => window.__encre.aplat(i), canal.id))?.color
        const g1 = await contient(page, a1, 400, 390)
        const d1 = await contient(page, a1, 650, 390)
        j.cas('E1 · le canal MINCE coupé par une ligne (25 % détachés) : la goutte sur la grande partie pose UN aplat NEUF, la petite partie n’est pas prise, le canal n’est pas recoloré',
          `+1 · neuf ${FILL2} · x 400 · pas x 650 · canal ${FILL}`, `+${(await nbObjets(page)) - n1} · ${a1?.id === canal.id ? '(le canal)' : a1?.color} · x400 ${g1} · x650 ${d1} · canal ${canalApres} · ${(await sonde(page))?.bilan ?? '—'}`,
          (await nbObjets(page)) - n1 === 1 && a1 !== null && a1.id !== canal.id && a1.color === FILL2 && g1 && !d1 && canalApres === FILL)
        // CONTRE-PREUVE : l'oracle de E3 (« recoloré, aucun objet de plus ») ici
        j.cas('E1 · l’oracle de E3 (« +0, l’aplat recoloré ») appliqué à E1', '+0 · recoloré', `+${(await nbObjets(page)) - n1} · canal ${canalApres}`,
          (await nbObjets(page)) === n1 && canalApres === FILL2, { contrePreuve: true })
        j.cas('E1 · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
      } catch (e) {
        j.cas('exception E1', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }
    // E2 — DENTELLE : un ANNEAU de 10 px rempli, puis deux coupes radiales en
    // détachent un quart : la goutte sur le reste pose UN aplat NEUF
    {
      const { page, cdp, erreurs, fermer } = await scene()
      try {
        await geste(cdp, cercleN(640, 400, 140), { type: 'mouse' })
        await geste(cdp, cercleN(640, 400, 160), { type: 'mouse' })
        await frame(page, 4)
        await choisirCouleur(page, FILL)
        await deposerVite(page, cdp, 640 + 150, 400)
        await attendrePose(page)
        const anneau = await dernierAplat(page)
        const pA = [640 + 150 * Math.cos(Math.PI * 1.1), 400 + 150 * Math.sin(Math.PI * 1.1)]
        const pB = [640 + 150 * Math.cos(Math.PI * 0.42), 400 + 150 * Math.sin(Math.PI * 0.42)]
        const premisse = anneau !== null && (await contient(page, anneau, ...pA)) && (await contient(page, anneau, ...pB))
        j.cas('prémisse E2 · l’anneau (10 px de large) est rempli tout autour', 'aplat · deux points opposés', `aplat ${anneau?.id} · ${premisse}`, premisse)
        await choisirCouleur(page, ENCRE)
        for (const t of [Math.PI / 6, (2 * Math.PI) / 3]) {
          await geste(cdp, segment(640 + 120 * Math.cos(t), 400 + 120 * Math.sin(t), 640 + 180 * Math.cos(t), 400 + 180 * Math.sin(t), 16), { type: 'mouse' })
        }
        await frame(page, 4)
        await choisirCouleur(page, FILL2)
        const n2 = await nbObjets(page)
        await deposerVite(page, cdp, ...pA)
        await attendrePose(page)
        const a2 = await dernierAplat(page)
        const anneauApres = (await page.evaluate((i) => window.__encre.aplat(i), anneau.id))?.color
        const g2 = await contient(page, a2, ...pA)
        const d2 = await contient(page, a2, ...pB)
        j.cas('E2 · DENTELLE (anneau mince, un quart détaché par deux coupes) : UN aplat NEUF du reste, le quart n’est pas pris, l’anneau n’est pas recoloré',
          `+1 · neuf ${FILL2} · reste · pas le quart · anneau ${FILL}`, `+${(await nbObjets(page)) - n2} · ${a2?.id === anneau.id ? '(l’anneau)' : a2?.color} · reste ${g2} · quart ${d2} · anneau ${anneauApres}`,
          (await nbObjets(page)) - n2 === 1 && a2 !== null && a2.id !== anneau.id && a2.color === FILL2 && g2 && !d2 && anneauApres === FILL)
        j.cas('E2 · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
      } catch (e) {
        j.cas('exception E2', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }
    // E3 — posé à ×1, REDÉPOSÉ après un zoom (molette) : l'aplat est reconnu, RECOLORÉ
    const ZOOM_E3_CRANS = Number(process.env.E3_CRANS ?? 6)
    {
      const { page, cdp, erreurs, fermer } = await scene()
      try {
        await geste(cdp, carre({ x0: 600, y0: 360, x1: 680, y1: 440 }, 16), { type: 'mouse' })
        await frame(page, 4)
        await choisirCouleur(page, FILL)
        await deposerVite(page, cdp, 640, 400)
        await attendrePose(page)
        const petit = await dernierAplat(page)
        const z0 = await page.evaluate(() => window.__encre.camera.zoom)
        for (let k = 0; k < ZOOM_E3_CRANS; k++) {
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 400, deltaX: 0, deltaY: -120 })
          await attendre(30)
        }
        await frame(page, 10)
        await page.waitForTimeout(600)
        const z1 = await page.evaluate(() => window.__encre.camera.zoom)
        await choisirCouleur(page, FILL2)
        const n3 = await nbObjets(page)
        await deposerVite(page, cdp, 640, 400)
        await attendrePose(page)
        const petitApres = (await page.evaluate((i) => window.__encre.aplat(i), petit.id))?.color
        j.cas('E3 · un aplat posé à ×1, REDÉPOSÉ après un zoom d’environ ×4 : il est RECONNU (la profondeur suit le grossissement) et RECOLORÉ, aucun objet de plus',
          `zoom ×≥ 3 · +0 · recoloré ${FILL2}`, `zoom ${z0} → ${z1.toFixed(2)} (×${(z1 / z0).toFixed(2)}) · +${(await nbObjets(page)) - n3} · ${petitApres} · ${(await sonde(page))?.bilan ?? '—'}`,
          z1 / z0 >= 3 && (await nbObjets(page)) === n3 && petitApres === FILL2)
        j.cas('E3 · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
      } catch (e) {
        j.cas('exception E3', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }
  }

  if (joue('E')) {
    const scene = async () => {
      const o = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
      await cacherToast(o.page)
      await frame(o.page, 6)
      await reglerTaille(o.page, 10)
      await choisirCouleur(o.page, ENCRE)
      return o
    }
    const contientE = async (page, a, x, y) => {
      if (a === null) return false
      const [wx, wy] = await page.evaluate(([px, py]) => {
        const c = window.__encre.camera
        c.ecranVersNoeud(px, py, c.node)
        return [c.ptX, c.ptY]
      }, [x, y])
      return pointDans(a, (wx - a.originX) * a.drawZoom, (wy - a.originY) * a.drawZoom)
    }
    // (CY4 : l'ordonnée du milieu du canal de E4, posée à la mesure)
    let CY4 = 388
    // E4 — un aplat TRÈS MINCE : un canal de 2 px de papier entre deux traits
    // FINS (taille 2) — le polygone de l'aplat (jusqu'à la médiane des traits) ne
    // fait que ~5 px : AUCUN de ses pixels n'est profond. Coupé en DEUX, la goutte
    // sur une moitié doit poser UN aplat NEUF (l'écart TOTAL est la moitié).
    // « Fermer les trous » à 0 (préférence posée avant le chargement) : sinon la
    // fermeture de 3 px avalerait le canal
    {
      const { page, cdp, erreurs, fermer } = await scene()
      try {
        await page.evaluate(() => {
          const v = { v: 1, ...window.__encre.prefsValeurs(), colorDropFermeture: 0 }
          localStorage.setItem('encre-prefs-v1', JSON.stringify(v))
        })
        await page.reload({ waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await cacherToast(page)
        await frame(page, 6)
        await reglerTaille(page, Number(process.env.E4_TAILLE ?? 1))
        await choisirCouleur(page, ENCRE)
        await geste(cdp, segment(290, 380, 710, 380, 60), { type: 'mouse' })
        await frame(page, 4)
        // la LARGEUR réelle de l'encre, lue à la capture (le trait de la souris
        // n'a pas exactement la taille réglée) : le second côté est posé pour
        // laisser un canal de 2 px de papier (deux rangées libres)
        const papE4 = rgb(await page.evaluate(() => window.__encre.stack.background.color))
        const imgE4 = await capture(page)
        let haut4 = -1
        let bas4 = -1
        for (let y = 360; y <= 400; y++) {
          if (contraste(pixel(imgE4, 500, y), papE4) > 0.5) {
            if (haut4 < 0) haut4 = y
            bas4 = y
          }
        }
        const larg4 = bas4 - haut4 + 1
        const y2 = 380 + larg4 + Number(process.env.E4_PAPIER ?? 2)
        j.note(`E4 · encre ${larg4} px de large (${haut4}-${bas4}) : second côté à y = ${y2}`)
        await geste(cdp, segment(290, y2, 710, y2, 60), { type: 'mouse' })
        CY4 = Math.round((bas4 + y2 - larg4 / 2) / 2)
        await geste(cdp, segment(300, 365, 300, 410, 12), { type: 'mouse' })
        await geste(cdp, segment(700, 365, 700, 410, 12), { type: 'mouse' })
        await frame(page, 4)
        await choisirCouleur(page, FILL)
        await deposerVite(page, cdp, 500, CY4)
        await attendrePose(page)
        const canal = await dernierAplat(page)
        j.note(`E4 · premier dépôt : toast « ${await toastVu(page)} »`)
        const premisse = canal !== null && (await contientE(page, canal, 400, CY4)) && (await contientE(page, canal, 600, CY4))
        j.cas('prémisse E4 · le canal mince (traits fins, 2 px de papier) est rempli d’un bout à l’autre', 'aplat · x 400 · x 600', `aplat ${canal?.id} · ${premisse} · ${(await sonde(page))?.bilan ?? '—'}`, premisse)
        await choisirCouleur(page, ENCRE)
        await geste(cdp, segment(500, 365, 500, 410, 12), { type: 'mouse' })
        await frame(page, 4)
        await choisirCouleur(page, FILL2)
        const n4 = await nbObjets(page)
        await deposerVite(page, cdp, 400, CY4)
        await attendrePose(page)
        const a4 = await dernierAplat(page)
        const canalApres = canal === null ? null : (await page.evaluate((i) => window.__encre.aplat(i), canal.id))?.color
        j.cas('E4 · l’aplat TRÈS MINCE (~4 px, aucun pixel profond) coupé en deux : la goutte sur une moitié pose UN aplat NEUF, l’autre moitié n’est pas prise, le canal n’est pas recoloré',
          `+1 · neuf ${FILL2} · x 400 · pas x 600 · canal ${FILL}`,
          `+${(await nbObjets(page)) - n4} · ${a4?.id === canal?.id ? '(le canal)' : a4?.color} · x400 ${await contientE(page, a4, 400, CY4)} · x600 ${await contientE(page, a4, 600, CY4)} · canal ${canalApres}`,
          (await nbObjets(page)) - n4 === 1 && a4 !== null && a4.id !== canal?.id && a4.color === FILL2 &&
            (await contientE(page, a4, 400, CY4)) && !(await contientE(page, a4, 600, CY4)) && canalApres === FILL)
        j.cas('E4 · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
      } catch (e) {
        j.cas('exception E4', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }
    // E5 — un aplat dont le bord n'est PAS de l'encre : posé « au bord » (une gomme
    // plus récente que le contour couvre la zone : créneau vide, frontière au BORD
    // de l'encre), puis REDÉPOSÉ après un zoom de ×4 environ, sans changement de
    // zone : il doit être RECONNU. C'est le cas qui départage le facteur de
    // grossissement de la profondeur — sans lui, le bord grossi ×4 sort de la
    // bande de 2 px
    {
      const { page, cdp, erreurs, fermer } = await scene()
      try {
        await geste(cdp, carre({ x0: 600, y0: 360, x1: 680, y1: 440 }, 16), { type: 'mouse' })
        await frame(page, 3)
        await choisirOutil(page, 'gomme')
        await reglerTaille(page, 6)
        // la gomme MORD le bord intérieur du côté gauche (encre 595-605, gomme
        // 603-609) sans le couper : le contour reste fermé, mais une gomme plus
        // récente que lui couvre la zone
        await geste(cdp, segment(606, 375, 606, 425, 12), { type: 'mouse' })
        await frame(page, 3)
        await choisirOutil(page, 'stylo')
        await reglerTaille(page, 10)
        await choisirCouleur(page, FILL)
        await deposerVite(page, cdp, 640, 380)
        await attendrePose(page)
        const bord = await dernierAplat(page)
        const bilan5 = (await sonde(page))?.bilan ?? ''
        j.cas('prémisse E5 · l’aplat est posé AU BORD de l’encre (une gomme plus récente couvre la zone : créneau vide)', 'aplat · « créneau VIDE »',
          `aplat ${bord?.id} · ${bilan5.slice(0, 160)}`, bord !== null && /créneau VIDE/.test(bilan5))
        const z0 = await page.evaluate(() => window.__encre.camera.zoom)
        // 9 crans (≈ ×6) : à ×3,8 le bord grossi tient encore dans la bande de
        // 2 px ; à ×6, SANS le facteur, l'aplat n'est plus reconnu (mesuré)
        for (let k = 0; k < Number(process.env.E5_CRANS ?? 9); k++) {
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 400, deltaX: 0, deltaY: -120 })
          await attendre(30)
        }
        await frame(page, 10)
        await page.waitForTimeout(600)
        const z1 = await page.evaluate(() => window.__encre.camera.zoom)
        await choisirCouleur(page, FILL2)
        const n5 = await nbObjets(page)
        await deposerVite(page, cdp, 640, 330)
        await attendrePose(page)
        const bordApres = bord === null ? null : (await page.evaluate((i) => window.__encre.aplat(i), bord.id))?.color
        j.cas('E5 · l’aplat AU BORD, redéposé après un zoom ×4 environ (sans changement de zone) : RECONNU et RECOLORÉ, aucun objet de plus',
          `zoom ×≥ 3 · +0 · recoloré ${FILL2}`, `zoom ×${(z1 / z0).toFixed(2)} · +${(await nbObjets(page)) - n5} · ${bordApres} · ${((await sonde(page))?.bilan ?? '—').slice(0, 120)}`,
          z1 / z0 >= 3 && (await nbObjets(page)) === n5 && bordApres === FILL2)
        j.cas('E5 · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
      } catch (e) {
        j.cas('exception E5', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
      } finally {
        await fermer()
      }
    }
  }

  /* ═════ SESSION C — la console d'un profil d'AVANT T5 ═════ */
  if (joue('C')) {
    const { page, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      const avis = []
      page.on('console', (m) => { if (/Préférences/.test(m.text())) avis.push(m.text()) })
      await frame(page, 4)
      // un profil complet, puis amputé des deux champs de T5 (un utilisateur d'avant)
      await page.evaluate(() => {
        const v = { v: 1, ...window.__encre.prefsValeurs() }
        delete v.colorDropSeuil
        delete v.colorDropFermeture
        localStorage.setItem('encre-prefs-v1', JSON.stringify(v))
      })
      avis.length = 0
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await frame(page, 6)
      const avisAbsents = avis.slice()
      const p1 = await prefs(page)
      // le profil est réécrit complet dès le chargement ; relu après un rechargement
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await frame(page, 4)
      const disque = await page.evaluate(() => {
        const o = JSON.parse(localStorage.getItem('encre-prefs-v1') ?? '{}')
        return { seuil: o.colorDropSeuil, fermeture: o.colorDropFermeture }
      })
      j.cas('C1 · un profil d’AVANT T5 (les deux champs absents) : aucun avertissement en console, l’usine appliquée, le profil réécrit complet',
        '0 avertissement · 40 / 3 · disque 40 / 3', `${avisAbsents.length} avertissement(s) ${avisAbsents.join(' | ').slice(0, 200)} · ${JSON.stringify(p1)} · disque ${JSON.stringify(disque)}`,
        avisAbsents.length === 0 && p1.seuil === 40 && p1.fermeture === 3 && disque.seuil === 40 && disque.fermeture === 3)
      // un champ PRÉSENT mais illisible reste NOMMÉ (n°80)
      await page.evaluate(() => {
        const o = JSON.parse(localStorage.getItem('encre-prefs-v1') ?? '{}')
        o.colorDropSeuil = 'x'
        localStorage.setItem('encre-prefs-v1', JSON.stringify(o))
      })
      avis.length = 0
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await frame(page, 4)
      j.cas('C2 · un champ PRÉSENT mais illisible (« x ») est NOMMÉ en console, et retombe sur l’usine', '1 avertissement nommant colorDropSeuil · 40',
        `${avis.length} · ${avis.join(' | ').slice(0, 200)} · ${(await prefs(page)).seuil}`,
        avis.length === 1 && /colorDropSeuil/.test(avis[0]) && (await prefs(page)).seuil === 40)
      const auto = await page.evaluate(() => window.__encre.prefs())
      j.cas('C3 · l’auto-test des préférences (absent en silence, illisible nommé)', '0 échec',
        `${auto.echecs} échec(s) sur ${auto.total} ${auto.details.filter((d) => !d.ok).map((d) => d.cas).join(' | ')}`, auto.echecs === 0)
      const sabote = await page.evaluate(() => window.__encre.prefs(1))
      j.cas('C3 · l’auto-test SABOTÉ (balayage désarmé) passe', '0 échec', `${sabote.echecs} échec(s) sur ${sabote.total}`,
        sabote.echecs === 0, { contrePreuve: true })
      j.cas('C · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION F — la fermeture ═════ */
  if (joue('F')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
    try {
      await cacherToast(page)
      await frame(page, 6)
      await reglerTaille(page, 10)
      await choisirCouleur(page, ENCRE)
      const papier = rgb(await page.evaluate(() => window.__encre.stack.background.color))
      const { x0, y0, x1, y1 } = CARRE
      // trois côtés fermés (droite, bas, gauche), puis le HAUT, qui s'arrête court
      // du côté droit : le trou est entre son bout et le bord du côté droit
      await geste(cdp, segment(x1, y0 - 20, x1, y1 + 10, 40), { type: 'mouse' })
      await geste(cdp, segment(x1 + 10, y1, x0 - 10, y1, 40), { type: 'mouse' })
      await geste(cdp, segment(x0, y1 + 10, x0, y0 - 20, 40), { type: 'mouse' })
      await frame(page, 4)
      /** La largeur du trou, en px de papier-équivalent sur la ligne du haut. */
      const mesurerTrou = async (xe) => {
        const img = await capture(page)
        const K = rgb(ENCRE)
        let s = 0
        for (let x = Math.floor(xe); x <= x1; x++) {
          const c = pixel(img, x, y0)
          const f = Math.max(0, Math.min(1, contraste(c, K) / contraste(papier, K)))
          s += f
        }
        return s
      }
      // CALIBRAGE : le bout du haut est avancé jusqu'à ce que le trou mesure 3 px
      let xe = x1 - 14
      let trou = NaN
      for (let essai = 0; essai < 6; essai++) {
        await geste(cdp, segment(x0 - 10, y0, xe, y0, 40), { type: 'mouse' })
        await frame(page, 4)
        trou = await mesurerTrou(xe - 20)
        if (Math.abs(trou - 3) <= 0.4) break
        await page.evaluate(() => document.activeElement?.blur())
        await page.keyboard.press('Meta+z')
        await frame(page, 4)
        xe += trou - 3
      }
      j.cas('prémisse · le côté haut s’arrête à un trou de 3 px du côté droit (papier-équivalent sur sa ligne)', '3 ± 0,4 px',
        `${trou.toFixed(2)} px (bout à x = ${xe.toFixed(1)})`, Math.abs(trou - 3) <= 0.4)
      await choisirCouleur(page, FILL)

      // F0 — au défaut, le trou de 3 px est fermé : l'aperçu est une zone
      const r0 = await regler(page, cdp, 440, 400, { tenir: 600, apres: 0, fin: 'echap' })
      await attendrePose(page)
      j.cas('F0 · au défaut (3 px), le trou de 3 px est fermé : l’aperçu au maintien est une zone', 'fermeture 3 · zone',
        fmtS(r0.auMaintien), r0.auMaintien?.geste?.fermeture === 3 && r0.auMaintien.geste.apercu === 'zone')

      j.cas('F0 · l’oracle de F1 (« l’aperçu est une FUITE ») appliqué au maintien de F0 (3 px)', 'fuite',
        fmtS(r0.auMaintien), r0.auMaintien?.geste?.apercu === 'fuite', { contrePreuve: true })

      // F1 — 3 → 0 : la fuite
      const n1 = await nbObjets(page)
      const r1 = await regler(page, cdp, 440, 400, { dy: 24 })
      await attendrePose(page)
      const t1 = await toastVu(page)
      const p1 = await prefs(page)
      j.cas('F1 · glissée de 24 px vers le BAS (3 → 0 px) : l’aperçu passe à la FUITE, la barre dit « Fermer les trous 0 px »',
        'fermeture 0 · fuite · barre', `${fmtS(r1.apresReglage)} · barre « ${r1.barreReglage} »`,
        r1.apresReglage?.geste?.fermeture === 0 && r1.apresReglage.geste.apercu === 'fuite' && /Fermer les trous 0 px/.test(r1.barreReglage ?? ''))
      j.cas('F1 · au relâché : rien n’est posé, le toast de la fuite le dit (et nomme « Fermer les trous »), 0 px mémorisé',
        '+0 · toast · fermeture 0', `+${(await nbObjets(page)) - n1} · « ${t1} » · ${JSON.stringify(p1)}`,
        (await nbObjets(page)) === n1 && /non fermée/.test(t1) && /Fermer les trous/.test(t1) && p1.fermeture === 0)

      // F2 — 0 → 4 : le trou est fermé
      const r2 = await regler(page, cdp, 440, 400, { dy: -32 })
      await attendrePose(page)
      const a2 = await dernierAplat(page)
      const dedans = await couvre(page, a2, 440, 400)
      const dehors = await couvre(page, a2, 840, 400)
      const p2 = await prefs(page)
      j.cas('F2 · réglée de 0 à 4 px (glissée de 32 px vers le HAUT) : le trou est fermé, UN aplat posé dans le carré, 4 mémorisé',
        'départ 0 · zone · +1 · dedans · pas dehors · fermeture 4',
        `départ ${r2.auMaintien?.geste?.fermeture} · ${fmtS(r2.apresReglage)} · +${(await nbObjets(page)) - n1} · dedans ${dedans} · dehors ${dehors} · ${JSON.stringify(p2)}`,
        r2.auMaintien?.geste?.fermeture === 0 && r2.apresReglage?.geste?.fermeture === 4 && r2.apresReglage.geste.apercu === 'zone' &&
          (await nbObjets(page)) - n1 === 1 && dedans && !dehors && p2.fermeture === 4)

      // F3 — rechargé
      await recharger(page)
      const p3 = await prefs(page)
      j.cas('F3 · rechargé : 4 px relus, le seuil resté à son défaut (40 %)', 'fermeture 4 · seuil 40', JSON.stringify(p3), p3.fermeture === 4 && p3.seuil === 40)
      j.note(`trou max entre deux mouvements du glisser : ${trouGlisserMax} ms (≥ 350 : réglage ouvert en route possible)`)
      trouGlisserMax = 0
      j.cas('F · aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
    } catch (e) {
      j.cas('exception de session', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
    } finally {
      await fermer()
    }
  }
})
