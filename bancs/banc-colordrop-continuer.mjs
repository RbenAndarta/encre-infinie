/**
 * BANC DE « CONTINUER À REMPLIR » (ColorDrop, tranche T6a — `docs/remplissage/spec.md`
 * § 1.5, plan § 4 T6).
 *
 * Trois cases d'encre noire (un carré coupé par deux lignes) : A, B, C. Les gestes
 * sont JOUÉS (CDP), les aplats lus au DOCUMENT (`strokes[]`, `__encre.aplat`).
 *
 *  K0 après un dépôt depuis la pastille, la pastille « Seuil 40 % · Continuer à
 *     remplir » paraît, NON armée ; 2 s plus tard elle est partie.
 *  K1 un tap sur « Continuer à remplir » ARME le mode : pastille allumée, curseur
 *     pot sur la toile, un toast dit les sorties.
 *  K2 n taps = n aplats = n pas : un tap dans B, un dans C — chaque case remplie
 *     seule ; ⌘Z deux fois retire C puis B, un par un ; ⇧⌘Z les rend.
 *  K3 un appui TENU dans une case vide rouvre le réglage de T5 (barre bleue, la
 *     pastille s'efface le temps du réglage) ; le relâché remplit ; frames.
 *  K4 un tap pendant que le précédent CALCULE (graine retardée par le banc) est
 *     refusé et dit — le précédent n'est pas abandonné : un aplat, pas zéro.
 *  K5 la palette ouverte : le tap sur la toile la REFERME sans remplir ; changer
 *     de couleur ne sort pas du mode, le tap suivant remplit de la couleur neuve.
 *  K6 les SORTIES : la pastille retapée, Échap, un autre outil, la pipette armée —
 *     chacune éteint la pastille et le curseur ; désarmé, un tap DESSINE.
 *  K7 AU DOIGT : un tap remplit, la navigation ne garde aucun contact fantôme ;
 *     désarmé ensuite, un doigt DESSINE (un fantôme l'aurait fait panoramiquer).
 *  K8 armé, deux doigts qui PINCENT : la navigation zoome, rien n'est rempli.
 *  K9 armé, un doigt ANNULÉ (touchCancel) : rien de posé, aucun contact.
 *  K10 armé, le BOUT GOMME du stylet : il ne remplit pas ; pas de goutte pour
 *     curseur pendant son geste.
 *  K11 une sélection vivante est terminée à l'armement.
 *  K12 armé, un ⌥+clic garde la goutte pour curseur.
 *  K13 armé, le premier doigt glisse puis un second pince : pas de saut.
 *  CP les mêmes taps, mode désarmé, ne remplissent rien (l'oracle de K2 tombe).
 *
 * ROUGE sur le témoin (base sans T6a) : pas de pastille, pas de mode. Headless
 * OBLIGATOIRE ; `ENCRE_URL` obligatoire (le harnais refuse 5173 et 4180).
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { champHexCouleurs, choisirOutil, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
const W = 1280
const H = 800
const FILL = '#1f6fd6'
const FILL2 = '#d6531f'
const ENCRE = '#1c1c1e'
const CARRE = { x0: 240, y0: 200, x1: 840, y1: 600 }
const A = [340, 400]
const B = [540, 400]
const C = [740, 400]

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

/** Le plus long trou entre deux mouvements du glisser des dépôts (ms) : au-delà de
 * 350 ms, la goutte est « tenue » EN ROUTE et le réglage de T5 s'ouvre là — sous
 * une machine affamée, le dépôt part alors ailleurs (relevé le 07/11 : K0 rouge
 * une fois sous une charge de 13-14, vert au passage suivant). */
let trouGlisserMax = 0

/** Un dépôt depuis la pastille (glisser, lâcher 120 ms après l'arrivée). */
async function deposer(page, cdp, tx, ty) {
  const bt = await page.evaluate(() => {
    const r = document.getElementById('btn-couleur').getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  })
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: bt[0], y: bt[1] })
  let tPrec = Date.now()
  for (let i = 1; i <= 36; i++) {
    const u = i / 36
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: bt[0] + (tx - bt[0]) * u, y: bt[1] + (ty - bt[1]) * u })
    trouGlisserMax = Math.max(trouGlisserMax, Date.now() - tPrec)
    tPrec = Date.now()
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

/** LES DOIGTS, en vrai (CDP `Input.dispatchTouchEvent`, le motif de
 * `banc-gestes-interrompus.mjs`) : des pointeurs `touch` de confiance, chacun le
 * sien ; chaque événement porte TOUS les contacts actifs. */
function main(cdp) {
  const doigts = new Map()
  const envoyer = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...doigts.values()] })
  return {
    async poser(id, x, y) {
      doigts.set(id, { x, y, id })
      await envoyer('touchStart')
    },
    async bouger(id, x, y) {
      doigts.set(id, { x, y, id })
      await envoyer('touchMove')
    },
    async lever(id) {
      doigts.delete(id)
      await envoyer('touchEnd')
    },
    async annuler() {
      doigts.clear()
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    },
    /** Plusieurs doigts bougés dans UN SEUL événement (un pincement réel). */
    async bougerTous(pos) {
      for (const [id, x, y] of pos) doigts.set(id, { x, y, id })
      await envoyer('touchMove')
    },
  }
}
const contacts = (page) => page.evaluate(() => (typeof window.__encre.navContacts === 'function' ? window.__encre.navContacts() : 'sonde absente'))
const zoom = (page) => page.evaluate(() => window.__encre.camera.zoom)
const traits = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.forme === undefined).length)

/** Le BOUT GOMME du stylet, fabriqué en page (`banc-gomme-stylet.mjs` : CDP n'en
 * a pas) — un événement par frame, pour que les horodatages s'espacent. */
async function boutGomme(page, type, x, y) {
  await page.evaluate(([t, px, py]) => {
    const leve = t === 'pointerup' || t === 'pointercancel'
    window.__encre.app.canvas.dispatchEvent(new PointerEvent(t, {
      bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType: 'pen', isPrimary: true,
      clientX: px, clientY: py, pressure: leve ? 0 : 0.6,
      button: t === 'pointermove' ? -1 : 5, buttons: leve ? 0 : 32,
    }))
  }, [type, x, y])
  await frame(page, 1)
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DE « CONTINUER À REMPLIR » (ColorDrop, T6a)', async (j) => {
  j.note(`build testé ${URL_TESTE}`)
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, init: instrumenterFrames })
  try {
    await cacherToast(page)
    await frame(page, 6)
    await reglerTaille(page, 10)
    await choisirCouleur(page, ENCRE)
    await geste(cdp, carre(CARRE), { type: 'mouse' })
    await geste(cdp, segment(440, CARRE.y0 - 20, 440, CARRE.y1 + 20, 40), { type: 'mouse' })
    await geste(cdp, segment(640, CARRE.y0 - 20, 640, CARRE.y1 + 20, 40), { type: 'mouse' })
    await frame(page, 4)
    await choisirCouleur(page, FILL)
    const nTraits = await objets(page)

    // K0 — la pastille paraît après un dépôt, non armée, et s'en va
    await deposer(page, cdp, ...A)
    await attendrePose(page)
    const p0 = await pastille(page)
    const a0 = await couleursSous(page, ...A)
    j.cas('K0 · après un remplissage depuis la pastille : « Seuil 40 % · Continuer à remplir » paraît, NON armée',
      `A rempli · pastille « Seuil 40 % … Continuer à remplir » · non armée`, `A ${JSON.stringify(a0)} · ${JSON.stringify(p0)}`,
      a0.length === 1 && p0 !== null && /Seuil 40 %/.test(p0.texte) && /Continuer à remplir/.test(p0.texte) && p0.actif === false)
    await page.waitForTimeout(2400)
    j.cas('K0 · 2 s plus tard, sans tap, la pastille est partie (le mode n’est pas armé)', 'pastille absente · continuer false',
      JSON.stringify(await etat(page)), eteint(await etat(page)))

    // K1 — armer
    await toasts(page)
    const pa = await armer(page, cdp)
    const e1 = await etat(page)
    const t1 = await toasts(page)
    j.cas('K1 · un tap sur « Continuer à remplir » ARME le mode : pastille allumée, curseur pot sur la toile, un toast dit les sorties',
      'continuer true · pastille actif · curseur url(…) · toast « Échap »', `pastille avant ${JSON.stringify(pa)} · ${JSON.stringify(e1)} · toasts ${JSON.stringify(t1)}`,
      e1.continuer === true && e1.pastille?.actif === true && /^url\(/.test(e1.curseur) && t1.some((t) => /Continuer à remplir/.test(t) && /Échap/.test(t)))

    // K2 — n taps = n aplats = n pas
    const n2 = await objets(page)
    await taper(page, cdp, ...B)
    await attendrePose(page)
    await taper(page, cdp, ...C)
    await attendrePose(page)
    const cA = await couleursSous(page, ...A)
    const cB = await couleursSous(page, ...B)
    const cC = await couleursSous(page, ...C)
    const ajoutes = (await objets(page)) - n2
    j.cas('K2 · deux taps (B puis C) : DEUX aplats, chacun sa case seule ; le mode reste armé',
      '+2 · A 1 · B 1 · C 1 · armé', `+${ajoutes} · A ${cA.length} · B ${JSON.stringify(cB)} · C ${JSON.stringify(cC)} · ${JSON.stringify(await etat(page))}`,
      ajoutes === 2 && cA.length === 1 && cB.length === 1 && cB[0] === FILL && cC.length === 1 && cC[0] === FILL && (await sonde(page))?.continuer === true)
    await touche(page, 'Meta+z')
    const apres1 = { n: await objets(page), C: (await couleursSous(page, ...C)).length, B: (await couleursSous(page, ...B)).length }
    await touche(page, 'Meta+z')
    const apres2 = { n: await objets(page), C: (await couleursSous(page, ...C)).length, B: (await couleursSous(page, ...B)).length }
    await touche(page, 'Meta+Shift+z')
    await touche(page, 'Meta+Shift+z')
    const retabli = { n: await objets(page), C: (await couleursSous(page, ...C)).length, B: (await couleursSous(page, ...B)).length }
    j.cas('K2 · un pas par tap : ⌘Z retire C, puis B ; ⇧⌘Z ×2 les rend',
      `C 0 B 1 (${n2 + 1}) · C 0 B 0 (${n2}) · C 1 B 1 (${n2 + 2})`, `${JSON.stringify(apres1)} · ${JSON.stringify(apres2)} · ${JSON.stringify(retabli)}`,
      apres1.n === n2 + 1 && apres1.C === 0 && apres1.B === 1 && apres2.n === n2 && apres2.B === 0 && retabli.n === n2 + 2 && retabli.B === 1 && retabli.C === 1)

    // K3 — un appui tenu rouvre le réglage (C vidée d'abord)
    await touche(page, 'Meta+z')
    const n3 = await objets(page)
    await page.evaluate(() => {
      window.__cdFrames.length = 0
      window.__cdMesure = true
    })
    const pendant = await taper(page, cdp, ...C, {
      tenir: 700,
      avantRelache: async () => ({ s: await sonde(page), barre: await barreReglage(page), pastille: await pastille(page) }),
    })
    const fr = await page.evaluate(() => {
      window.__cdMesure = false
      return window.__cdFrames.slice()
    })
    await attendrePose(page)
    const cC3 = await couleursSous(page, ...C)
    j.cas('K3 · un appui TENU dans une case vide rouvre le réglage (barre bleue, la pastille s’efface pendant) ; le relâché remplit la case, la pastille revient allumée',
      'réglage true · barre · pastille cachée · +1 · C rempli · pastille actif',
      `réglage ${pendant?.s?.geste?.reglage} · barre « ${pendant?.barre} » · pastille ${JSON.stringify(pendant?.pastille)} · +${(await objets(page)) - n3} · C ${JSON.stringify(cC3)} · ${JSON.stringify(await pastille(page))}`,
      pendant?.s?.geste?.reglage === true && pendant.barre !== null && pendant.pastille === null && (await objets(page)) - n3 === 1 &&
        cC3.length === 1 && (await pastille(page))?.actif === true)
    j.cas('K3 · frame p95 ≤ 8,33 ms pendant le posé tenu (callbacks d’image)', 'p95 ≤ 8,33',
      `${fr.length} frames · p95 ${p95(fr).toFixed(2)} ms · max ${Math.max(...fr).toFixed(2)}`, fr.length >= 10 && p95(fr) <= 8.33)

    // K4 — un tap pendant le calcul du précédent : refusé, dit, le précédent tient.
    // DEUX cases VIDES (C, puis B vidée elle aussi) : un tap refusé laisse B vide,
    // un abandon du précédent laisserait C vide, un tap accepté remplirait les deux.
    await touche(page, 'Meta+z')
    await touche(page, 'Meta+z')
    const vides4 = { B: (await couleursSous(page, ...B)).length, C: (await couleursSous(page, ...C)).length }
    const n4 = await objets(page)
    await toasts(page)
    await page.evaluate(() => { window.__cdRetardGraine = 900 })
    await taper(page, cdp, ...C)
    await attendre(150)
    const enCours = (await sonde(page))?.geste?.phase
    await taper(page, cdp, ...B)
    await page.evaluate(() => { window.__cdRetardGraine = 0 })
    await attendrePose(page)
    const t4 = await toasts(page)
    const r4 = { B: (await couleursSous(page, ...B)).length, C: (await couleursSous(page, ...C)).length }
    j.cas('K4 · B et C vides ; un tap dans C (graine retardée de 900 ms) puis, pendant son calcul, un tap dans B : B est refusé et dit, C remplit quand même',
      'B 0 C 0 avant · précédent en attente · +1 · C 1 · B 0 · toast « en cours »',
      `avant ${JSON.stringify(vides4)} · précédent ${enCours} · +${(await objets(page)) - n4} · ${JSON.stringify(r4)} · toasts ${JSON.stringify(t4)}`,
      vides4.B === 0 && vides4.C === 0 && enCours === 'attente' && (await objets(page)) - n4 === 1 && r4.C === 1 && r4.B === 0 && t4.some((t) => /en cours/.test(t)))

    // K5 — la palette : le tap qui la referme ne remplit pas ; la couleur neuve sert
    await touche(page, 'Meta+z')
    const n5 = await objets(page)
    await choisirCouleur(page, FILL2)
    const armeApresCouleur = (await sonde(page))?.continuer
    await page.click('#btn-couleur')
    await frame(page, 3)
    const ouverte = await estOuverte(page)
    await taper(page, cdp, ...C)
    await attendrePose(page)
    const ferme = { ouverte: await estOuverte(page), n: (await objets(page)) - n5 }
    await taper(page, cdp, ...C)
    await attendrePose(page)
    const cC5 = await couleursSous(page, ...C)
    j.cas('K5 · changer de couleur ne sort pas du mode ; palette ouverte, le tap la REFERME sans remplir ; le tap suivant remplit de la couleur NEUVE',
      `armé · ouverte → fermée, +0 · puis C ${FILL2}`, `armé ${armeApresCouleur} · ouverte ${ouverte} → ${JSON.stringify(ferme)} · puis C ${JSON.stringify(cC5)}`,
      armeApresCouleur === true && ouverte && !ferme.ouverte && ferme.n === 0 && cC5.length === 1 && cC5[0] === FILL2)

    // K6 — les sorties
    const e6a0 = await etat(page)
    await page.click('#pastille-continuer button')
    await frame(page, 3)
    const e6a = await etat(page)
    j.cas('K6 · sortie 1 — la pastille retapée : mode, pastille et curseur éteints', 'armé avant · éteint après',
      `${JSON.stringify(e6a0)} → ${JSON.stringify(e6a)}`, e6a0.continuer === true && eteint(e6a))
    await armer(page, cdp)
    const e6b0 = await etat(page)
    await touche(page, 'Escape')
    const e6b = await etat(page)
    j.cas('K6 · sortie 2 — Échap', 'armé avant · éteint après', `${JSON.stringify(e6b0)} → ${JSON.stringify(e6b)}`, e6b0.continuer === true && eteint(e6b))
    await armer(page, cdp)
    const e6c0 = await etat(page)
    await choisirOutil(page, 'gomme')
    await frame(page, 3)
    const e6c = await etat(page)
    j.cas('K6 · sortie 3 — un autre outil (la gomme)', 'armé avant · éteint après', `${JSON.stringify(e6c0)} → ${JSON.stringify(e6c)}`, e6c0.continuer === true && eteint(e6c))
    await choisirOutil(page, 'stylo')
    await armer(page, cdp)
    const e6d0 = await etat(page)
    // la pipette armée par son bouton (le carré de la barre latérale)
    await page.click('#btn-modify')
    await frame(page, 3)
    const e6d = await etat(page)
    j.cas('K6 · sortie 4 — la pipette armée (un seul mode tient le posé ; son curseur à elle)', 'armé avant · mode et pastille éteints après',
      `${JSON.stringify(e6d0)} → ${JSON.stringify(e6d)}`, e6d0.continuer === true && e6d.continuer === false && e6d.pastille === null)
    await touche(page, 'Escape')

    // K7 — AU DOIGT : un tap remplit, et la navigation ne garde AUCUN contact
    // fantôme (le relâché est parti vers la pastille, qui avait la capture)
    const doigt = main(cdp)
    await armer(page, cdp)
    const n7 = await objets(page)
    const vide7 = (await couleursSous(page, ...B)).length // B : restée vide depuis K4
    await doigt.poser(1, ...B)
    await attendre(60)
    await doigt.lever(1)
    await attendrePose(page)
    const c7 = await contacts(page)
    j.cas('K7 · au DOIGT, armé : un tap remplit la case (B, vide), et la navigation ne garde aucun contact (pas de doigt fantôme)',
      'B 0 avant · +1 · B rempli · contacts 0', `B ${vide7} avant · +${(await objets(page)) - n7} · B ${JSON.stringify(await couleursSous(page, ...B))} · contacts ${c7}`,
      vide7 === 0 && (await objets(page)) - n7 === 1 && (await couleursSous(page, ...B)).length === 1 && c7 === 0)
    // la conséquence : désarmé, UN doigt doit DESSINER, pas panoramiquer
    await touche(page, 'Escape')
    const z7 = await zoom(page)
    const cam7 = await page.evaluate(() => [window.__encre.camera.x, window.__encre.camera.y])
    const t7 = await traits(page)
    await doigt.poser(2, 900, 700)
    for (let i = 1; i <= 12; i++) {
      await doigt.bouger(2, 900 + 15 * i, 700)
      await attendre(16)
    }
    await doigt.lever(2)
    await frame(page, 6)
    const cam7b = await page.evaluate(() => [window.__encre.camera.x, window.__encre.camera.y])
    j.cas('K7 · ensuite, désarmé, UN doigt qui glisse DESSINE (un trait de plus, la caméra immobile) — un fantôme l’aurait fait panoramiquer',
      '+1 trait · caméra immobile', `+${(await traits(page)) - t7} trait · caméra ${JSON.stringify(cam7)} → ${JSON.stringify(cam7b)} · zoom ${z7} → ${await zoom(page)}`,
      (await traits(page)) - t7 === 1 && cam7b[0] === cam7[0] && cam7b[1] === cam7[1] && (await contacts(page)) === 0)
    await touche(page, 'Meta+z') // le trait du doigt retiré

    // K8 — armé, DEUX doigts qui pincent : la navigation prend la main (zoom), rien
    // n'est rempli, aucun contact ne reste
    await armer(page, cdp)
    const n8 = await objets(page)
    const z8 = await zoom(page)
    const pose8 = await page.evaluate(() => ({ nd: window.__encre.camera.node, x: window.__encre.camera.x, y: window.__encre.camera.y, zoom: window.__encre.camera.zoom }))
    await doigt.poser(3, 700, 400)
    await attendre(30)
    await doigt.poser(4, 780, 400)
    for (let i = 1; i <= 12; i++) {
      await doigt.bouger(3, 700 - 8 * i, 400)
      await doigt.bouger(4, 780 + 8 * i, 400)
      await attendre(16)
    }
    await doigt.lever(4)
    await doigt.lever(3)
    await attendrePose(page)
    await page.waitForTimeout(300)
    const z8b = await zoom(page)
    j.cas('K8 · armé, deux doigts qui PINCENT : le zoom change (la navigation a les deux doigts), rien n’est rempli, aucun contact ne reste, le mode reste armé',
      'zoom ≠ · +0 · contacts 0 · armé', `zoom ${z8} → ${z8b} · +${(await objets(page)) - n8} · contacts ${await contacts(page)} · armé ${(await sonde(page))?.continuer}`,
      Math.abs(z8b / z8 - 1) > 0.05 && (await objets(page)) === n8 && (await contacts(page)) === 0 && (await sonde(page))?.continuer === true)
    await touche(page, 'Escape')
    // la vue rendue à sa pose d'avant le pincement (les cases sont en px écran)
    await page.evaluate((p) => window.__encre.teleporter(p.nd, p.x, p.y, p.zoom), pose8)
    await frame(page, 8)
    await page.waitForTimeout(350)
    await frame(page, 6)

    // K9 — armé, un doigt ANNULÉ par le système (touchCancel) : rien n'est posé,
    // aucun geste ne reste levé, aucun contact ne reste
    await touche(page, 'Meta+z') // B vidée : un posé non annulé la remplirait
    await armer(page, cdp)
    const n9 = await objets(page)
    const vide9 = (await couleursSous(page, ...B)).length
    await doigt.poser(5, ...B)
    await attendre(60)
    await doigt.annuler()
    await attendrePose(page)
    j.cas('K9 · armé, un doigt ANNULÉ (pointercancel) dans B vide : rien n’est posé, aucun geste levé, aucun contact', 'B 0 avant · +0 · geste null · contacts 0',
      `B ${vide9} avant · +${(await objets(page)) - n9} · geste ${JSON.stringify((await sonde(page))?.geste ?? null)} · contacts ${await contacts(page)}`,
      vide9 === 0 && (await objets(page)) === n9 && (await sonde(page))?.geste === null && (await contacts(page)) === 0)

    // K10 — armé, le BOUT GOMME du stylet : il gomme (pas de remplissage), et le
    // curseur n'est pas la goutte pendant son geste ; la goutte revient après
    const n10 = await aplats(page)
    await boutGomme(page, 'pointerdown', 900, 300)
    const cPendant = await curseur(page)
    for (let i = 1; i <= 6; i++) await boutGomme(page, 'pointermove', 900 + 10 * i, 300)
    const geste10 = (await sonde(page))?.geste ?? null
    await boutGomme(page, 'pointerup', 960, 300)
    await frame(page, 3)
    const cApres = await curseur(page)
    j.cas('K10 · armé, le BOUT GOMME : aucun remplissage (aucun geste de pot), le curseur n’est PAS la goutte pendant son geste, elle revient après',
      '+0 aplat · geste null · curseur normal pendant · goutte après',
      `+${(await aplats(page)) - n10} aplat · geste ${JSON.stringify(geste10)} · pendant « ${cPendant.slice(0, 24)} » · après « ${cApres.slice(0, 24)} »`,
      (await aplats(page)) === n10 && geste10 === null && !/^url\(/.test(cPendant) && /^url\(/.test(cApres))
    await touche(page, 'Escape')

    // K11 — une SÉLECTION vivante est terminée à l'armement (décision du lead)
    // un trait à part, puis pris au lasso
    await geste(cdp, segment(920, 700, 1080, 700, 20), { type: 'mouse' })
    await frame(page, 3)
    await choisirOutil(page, 'lasso')
    const lasso = []
    for (let i = 0; i <= 40; i++) {
      const t = (i / 40) * 2 * Math.PI
      lasso.push([1000 + 130 * Math.cos(t), 700 + 50 * Math.sin(t), 0.5])
    }
    await geste(cdp, lasso, { type: 'mouse' })
    await frame(page, 4)
    const nSel = () => page.evaluate(() => window.__encre.state().selection)
    const avant11 = await nSel()
    // armé par la pastille « Continuer » : elle paraît après un remplissage —
    // une goutte de la pastille de couleur dans A (le lasso ne la prend pas)
    await armer(page, cdp)
    const apres11 = await nSel()
    const n11 = await objets(page)
    await taper(page, cdp, ...B)
    await attendrePose(page)
    j.cas('K11 · une SÉLECTION vivante (un trait pris au lasso) est TERMINÉE à l’armement ; le tap qui suit remplit (B, vide)',
      'sélection ≥ 1 avant · 0 après · +1', `sélection ${avant11} → ${apres11} · +${(await objets(page)) - n11} · armé ${(await sonde(page))?.continuer}`,
      avant11 >= 1 && apres11 === 0 && (await objets(page)) - n11 === 1)
    await touche(page, 'Meta+z')
    await touche(page, 'Escape')
    await choisirOutil(page, 'stylo')

    // K12 — armé, ⌥+clic (la pipette d'un coup) : la goutte reste le curseur
    await armer(page, cdp)
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 900, y: 120, button: 'left', buttons: 1, clickCount: 1, modifiers: 1 })
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 900, y: 120, button: 'left', buttons: 0, clickCount: 1, modifiers: 1 })
    await frame(page, 3)
    const e12 = await etat(page)
    j.cas('K12 · armé, un ⌥+clic (prélèvement de pipette) : le mode reste armé, et le curseur reste la GOUTTE', 'armé · curseur url(…)',
      JSON.stringify(e12), e12.continuer === true && /^url\(/.test(e12.curseur))

    // K13 — armé, le premier doigt GLISSE de 80 px (vers la pastille, qui a sa
    // capture), puis le second se pose et pince : la navigation reprend le premier
    // doigt là où il est — pas de saut au premier mouvement
    const pose13 = await page.evaluate(() => ({ nd: window.__encre.camera.node, x: window.__encre.camera.x, y: window.__encre.camera.y, zoom: window.__encre.camera.zoom }))
    await doigt.poser(6, 700, 400)
    for (let i = 1; i <= 8; i++) {
      await doigt.bouger(6, 700 + 10 * i, 400)
      await attendre(16)
    }
    await doigt.poser(7, 900, 400)
    await frame(page, 2)
    const z13 = await zoom(page)
    await doigt.bougerTous([[6, 775, 400], [7, 905, 400]])
    await frame(page, 4)
    await page.waitForTimeout(250)
    const z13b = await zoom(page)
    await doigt.lever(7)
    await doigt.lever(6)
    await attendrePose(page)
    const r13 = z13b / z13
    j.cas('K13 · armé, le doigt 1 glisse de 80 px puis le doigt 2 pince (écart 120 → 130 px) : le zoom suit l’écart RÉEL (×1,08), sans saut — depuis la position du posé, il aurait lu 200 → 130 (×0,65)',
      'rapport ∈ ]1 ; 1,2[ · 0 contact', `zoom ${z13} → ${z13b} (×${r13.toFixed(3)}) · contacts ${await contacts(page)}`,
      r13 > 1 && r13 < 1.2 && (await contacts(page)) === 0)
    await touche(page, 'Escape')
    await page.evaluate((p) => window.__encre.teleporter(p.nd, p.x, p.y, p.zoom), pose13)
    await frame(page, 8)
    await page.waitForTimeout(350)

    // CP — désarmé, les mêmes taps DESSINENT et ne remplissent rien
    await touche(page, 'Escape')
    await touche(page, 'Meta+z')
    await touche(page, 'Meta+z')
    const nCP = await aplats(page)
    const oCP = await objets(page)
    await taper(page, cdp, ...B)
    await frame(page, 4)
    await taper(page, cdp, ...C)
    await attendrePose(page)
    const ajCP = (await aplats(page)) - nCP
    j.cas('CP · mode désarmé, deux taps (B, C) : l’oracle de K2 (« deux aplats ») DOIT tomber', '+2 aplats',
      `+${ajCP} aplats · +${(await objets(page)) - oCP} objets (des points d’encre)`, ajCP === 2, { contrePreuve: true })
    j.cas('désarmé, un tap DESSINE (un point d’encre), il ne remplit pas', '+0 aplat · ≥ 1 objet', `+${ajCP} aplats · +${(await objets(page)) - oCP} objets`,
      ajCP === 0 && (await objets(page)) - oCP >= 1)
    j.note(`traits de la scène : ${nTraits}`)
    j.note(`trou max entre deux mouvements du glisser des dépôts : ${trouGlisserMax} ms (≥ 350 : réglage ouvert en route possible)`)
    j.cas('aucune erreur de page', '0', String(erreurs.length ? erreurs.join(' | ').slice(0, 300) : 0), erreurs.length === 0)
  } catch (e) {
    j.cas('exception', 'aucune', String(e && e.message ? e.message : e).split('\n')[0], false)
  } finally {
    await fermer()
  }
})
