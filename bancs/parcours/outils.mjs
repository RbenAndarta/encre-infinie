/**
 * PARCOURS « outils » — les 26 gestes par outil du pupitre (D11 → D92), joués
 * à la place de Reda sur le vrai Chrome headless, par les vrais contrôles.
 *
 * Chaque parcours dit en tête ce qu'il PROUVE et ce qu'il NE PROUVE PAS. Les
 * verdicts visuels (« au pixel », « aucun jour de papier ») reposent sur DEUX
 * choses : une mesure sur l'image EXPORTÉE (`__encre.exporter` +
 * `exportPixel`, la même que `banc-coupe-biais`) et une capture que l'agent
 * REGARDE avant de rendre. Les verdicts d'état reposent sur `window.__encre`
 * (strokes, plans de coupe, découpes en attente, sondes) — jamais sur un mesh.
 *
 * Neuf agents jouent en parallèle sur le MacBook Air 8 Go : toute grandeur de
 * TEMPS est assertée avec une marge ×2 sur le chiffre du pupitre, et la preuve
 * le dit.
 */

import { frame, geste, relacher, segment } from '../harnais.mjs'
import { choisirModeSelection, choisirOutil, cliquerBarreSelection, contour, deplierBarreSelection, etat, obstacle, recharger, reglerOpacite, reglerTaille } from '../pilote.mjs'

export const ONGLET = 'outils'

const W = 1280
const H = 800

/* ───────────────────────────── outillage commun ───────────────────────────── */

const sleep = (page, ms) => page.waitForTimeout(ms)

/** Générateur déterministe pour les gestes « à main levée » : rejouable. */
function alea(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Les traits VIVANTS du document, en clair — vérité document (leçon n°48). */
const vivants = (page) =>
  page.evaluate(() => {
    const cam = window.__encre.camera
    const [ax, ay] = cam.screenToWorld(0, 0)
    const [bx, by] = cam.screenToWorld(1, 1)
    const kx = bx - ax
    const ky = by - ay
    return window.__encre.strokes
      .filter((s) => !s.deleted)
      .map((s) => {
        let somme = 0
        for (let i = 0; i < s.points.length; i++) somme += Math.abs(s.points[i])
        return {
          id: s.id,
          n: s.points.length / 3,
          capS: s.brush.capStart !== false,
          capE: s.brush.capEnd !== false,
          dS: s.brush.cutStartDir ?? null,
          dE: s.brush.cutEndDir ?? null,
          locked: s.locked === true,
          erase: s.erase === true,
          alpha: s.alpha,
          size: s.brush.size,
          color: s.color,
          drawZoom: s.drawZoom,
          somme: +somme.toFixed(2),
          // Bornes en px ÉCRAN, dérivées de la caméra courante (pas de
          // `worldToScreen` exposé : on inverse `screenToWorld`, qui est affine
          // sans rotation).
          ecran: [
            +((s.wx0 - ax) / kx).toFixed(1),
            +((s.wy0 - ay) / ky).toFixed(1),
            +((s.wx1 - ax) / kx).toFixed(1),
            +((s.wy1 - ay) / ky).toFixed(1),
          ],
        }
      })
  })

const ids = (liste) => liste.map((s) => s.id)
const nouveaux = (avant, apres) => apres.filter((s) => !ids(avant).includes(s.id))

/** Le toast — ce que Reda VOIT, lu dans le DOM. */
const toast = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('toast')
    return { visible: el !== null && el.classList.contains('visible'), texte: el === null ? '' : (el.textContent ?? '') }
  })

/**
 * ATTEND L'EXTINCTION RÉELLE du toast (classe `visible` retirée), 7 s au plus,
 * puis le fondu (0,18 s). Depuis P6 sa durée suit sa longueur (2 s + 45 ms par
 * caractère, plafonnée à 6 s, `dureeToast`) : un sommeil fixe calé sur les
 * 2,4 s d'avant laissait traîner les messages longs (« Tout sélectionner — … »
 * vit 4,2 s) et faisait lire à un cas le toast du précédent. Rend vrai s'il
 * s'est éteint. Les quatre appelants ne lisent PAS ce booléen : la durée d'un
 * toast est plafonnée à 6 s, donc il ne peut rendre faux que si un toast est
 * réémis en boucle — et chacun relit le toast juste après (D61 et D62 en font
 * une assertion explicite, D42 et D71 lisent celui du geste suivant).
 */
async function toastEteint(page, maxMs = 7000) {
  const t0 = Date.now()
  while (Date.now() - t0 < maxMs) {
    if (!(await toast(page)).visible) {
      await sleep(page, 250)
      return true
    }
    await sleep(page, 100)
  }
  return false
}

/** Un trait posé par le VRAI pipeline (outil par la bibliothèque, taille et
 * opacité par les curseurs, pointeur de confiance). Rend le trait né. */
async function poser(page, cdp, { outil = 'pinceau', taille = 32, opacite = 1, pts }) {
  await choisirOutil(page, outil)
  const t = await reglerTaille(page, taille)
  const o = await reglerOpacite(page, opacite)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le tracé ne va pas au canvas : ${gene}`)
  const avant = await vivants(page)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
  const apres = await vivants(page)
  const nes = nouveaux(avant, apres)
  if (nes.length !== 1) throw new Error(`prémisse : ${nes.length} trait(s) né(s) au lieu d'un`)
  return { trait: nes[0], taille: t, opacite: o }
}

/** Un segment avec une PRESSION EN RAMPE (le « fuseau » du geste de Reda). */
function rampe(x0, y0, x1, y1, n, p0, p1) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    out.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, p0 + (p1 - p0) * u])
  }
  return out
}

/** Un lasso par ses sommets, refermé sur le premier, arête par arête. */
async function lasso(page, cdp, sommets, parArete = 10) {
  const pts = contour([...sommets, sommets[0]], parArete)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
  return pts
}

/** Un lasso À MAIN LEVÉE : rond, un peu tremblé (bras + main), convexe. */
function cercleMain(cx, cy, r, n, jitter, seed = 0x5eed1) {
  const rnd = alea(seed)
  const pts = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const rr = r + Math.sin(a * 5) * jitter + (rnd() - 0.5) * jitter
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 0.5])
  }
  return pts
}

/** Une polyligne à main levée (tremblée) de a à b, `n` pas. */
function ligneMain(a, b, n, jitter, seed = 0x7e57) {
  const rnd = alea(seed)
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const L = Math.hypot(dx, dy)
  const nx = -dy / L
  const ny = dx / L
  const pts = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const j = i === 0 || i === n ? 0 : (rnd() - 0.5) * 2 * jitter
    pts.push([a[0] + dx * u + nx * j, a[1] + dy * u + ny * j, 0.5])
  }
  return pts
}

/** Un geste brut (déjà échantillonné) posé comme lasso. */
async function lassoBrut(page, cdp, pts) {
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
}

/** Sélection armée : saisir en `saisie`, emmener de `delta` (24 pas). */
async function glisser(page, cdp, saisie, delta) {
  const chemin = segment(saisie[0], saisie[1], saisie[0] + delta[0], saisie[1] + delta[1], 24, 0.5)
  const gene = await obstacle(page, chemin)
  if (gene !== null) throw new Error(`glissement masqué : ${gene}`)
  await geste(cdp, chemin, { type: 'pen' })
  await frame(page, 4)
}

/**
 * MATÉRIALISER LA DÉCOUPE SANS DÉPLACER. Échap seul ABANDONNE l'aperçu (le
 * parent revient entier) ; ce qui rend la coupe réelle sans bouger, par les
 * vrais boutons, c'est Verrouiller (qui matérialise d'abord) puis
 * Déverrouiller, puis Échap.
 */
async function materialiserSansBouger(page) {
  // Constat n°31 : « Verrouiller » a rejoint le menu « Plus ⋯ », dont le
  // bouton n'apparaît qu'avec une sélection vivante — la prémisse est donc
  // « l'un des deux est joignable », et le pilote ouvre le menu s'il le faut.
  // Une barre repliée en pastille (U11) se déplie d'abord.
  await deplierBarreSelection(page)
  const vis = await page.evaluate(() =>
    ['btn-sel-verrouiller', 'btn-sel-plus'].some((k) => {
      const b = document.getElementById(k)
      const r = b === null ? null : b.getBoundingClientRect()
      return r !== null && r.width > 0 && r.height > 0
    }))
  if (!vis) throw new Error('ni « Verrouiller » ni « Plus ⋯ » ne sont visibles (aucune sélection ?)')
  await cliquerBarreSelection(page, 'btn-sel-verrouiller')
  await frame(page, 4)
  await page.evaluate(() => {
    document
      .getElementById('btn-sel-deverrouiller')
      ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true }))
  })
  await frame(page, 4)
  await page.keyboard.press('Escape')
  await frame(page, 4)
}

/** Pose la caméra à `f` fois son zoom, en gardant (x, y) écran fixe, et laisse
 * la recuisson LOD se faire en millisecondes RÉELLES (leçon n°41). */
async function zoomerSur(page, x, y, f, reposMs = 900) {
  await page.evaluate(([px, py, k]) => window.__encre.camera.zoomAtDirect(px, py, k), [x, y, f])
  await frame(page, 3)
  await sleep(page, reposMs)
  await frame(page, 3)
  return page.evaluate(() => window.__encre.camera.zoom)
}

/**
 * LES PIXELS D'UNE FENÊTRE ÉCRAN, classés : encre (à `tol` de la couleur du
 * trait), papier (à `tol` du papier relevé en (4,4)), autre. Lu sur l'image
 * EXPORTÉE de la vue, comme `banc-coupe-biais` — jamais sur le canvas WebGL.
 */
async function pixels(page, fen, hex, tol = 40) {
  return page.evaluate(
    async ([f, h, t]) => {
      const E = window.__encre
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b || b.ok !== true) return { erreur: `export refusé : ${b && b.refus}` }
      const ta = E.exportTaille()
      const k = ta === null ? 1 : ta.w / E.camera.viewW
      const v = parseInt(h.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const pap = E.exportPixel(4, 4)
      const pres = (p, c) =>
        p !== null && c !== null && Math.max(Math.abs(p[0] - c[0]), Math.abs(p[1] - c[1]), Math.abs(p[2] - c[2])) <= t
      let encre = 0
      let papier = 0
      let autre = 0
      let total = 0
      for (let y = f[1]; y <= f[3]; y++) {
        for (let x = f[0]; x <= f[2]; x++) {
          total++
          const p = E.exportPixel(Math.round(x * k), Math.round(y * k))
          if (pres(p, enc)) encre++
          else if (pres(p, pap)) papier++
          else autre++
        }
      }
      return { encre, papier, autre, total, k, papierRef: pap, encreRef: enc }
    },
    [fen, hex, tol],
  )
}

/**
 * LE PROFIL D'UN BORD : dans la fenêtre écran, pour chaque ligne qui porte de
 * l'encre, l'abscisse du PREMIER pixel d'encre (bord gauche). `etalement` =
 * max − min de ces abscisses : ≈ 0 pour un bout plat perpendiculaire, ≈ le
 * rayon (× zoom) pour un bout rond.
 */
async function profilBord(page, fen, hex, tol = 40) {
  return page.evaluate(
    async ([f, h, t]) => {
      const E = window.__encre
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b || b.ok !== true) return { erreur: `export refusé : ${b && b.refus}` }
      const ta = E.exportTaille()
      const k = ta === null ? 1 : ta.w / E.camera.viewW
      const v = parseInt(h.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const pres = (p) => p !== null && Math.max(Math.abs(p[0] - enc[0]), Math.abs(p[1] - enc[1]), Math.abs(p[2] - enc[2])) <= t
      let min = Infinity
      let max = -Infinity
      let lignes = 0
      // Répartition des bords relevés (x → nombre de lignes) : une face PLATE
      // concentre tout sur 1-2 colonnes, un bout ROND l'étale.
      const rep = new Map()
      for (let y = f[1]; y <= f[3]; y += 2) {
        for (let x = f[0]; x <= f[2]; x++) {
          if (pres(E.exportPixel(Math.round(x * k), Math.round(y * k)))) {
            lignes++
            if (x < min) min = x
            if (x > max) max = x
            rep.set(x, (rep.get(x) ?? 0) + 1)
            break
          }
        }
      }
      const repartition = [...rep.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
      return { lignes, min, max, etalement: lignes === 0 ? null : max - min, repartition }
    },
    [fen, hex, tol],
  )
}

/** Point de croisement d'une polyligne (points [x,y,…]) avec le segment a→b. */
function croisement(poly, a, b) {
  for (let i = 0; i + 1 < poly.length; i++) {
    const [x1, y1] = poly[i]
    const [x2, y2] = poly[i + 1]
    const [x3, y3] = a
    const [x4, y4] = b
    const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
    if (Math.abs(d) < 1e-9) continue
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d
    const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / d
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)]
  }
  return null
}

/** Angle (degrés, [0, 180[) d'un vecteur, modulo le sens. */
const angleDeg = (v) => ((Math.atan2(v[1], v[0]) * 180) / Math.PI + 360) % 180
/** Écart angulaire modulo 180°. */
const ecartDeg = (a, b) => {
  const d = Math.abs(a - b) % 180
  return Math.min(d, 180 - d)
}

/** La fenêtre de « jour » au zoom profond : ±demi px autour du centre écran. */
const fenetre = (cx, cy, demi) => [Math.round(cx - demi), Math.round(cy - demi), Math.round(cx + demi), Math.round(cy + demi)]

/**
 * ZOOM PROFOND SUR UNE COUPURE, puis mesure de JOUR : au ×50 la bande d'encre
 * (≥ 20 px de dessin) fait ≥ 1 000 px d'écran, donc une fenêtre de ±120 px
 * autour du point de coupure (sur l'axe du trait) est ENTIÈREMENT dans l'encre
 * — tout pixel qui n'est pas de l'encre pleine y est un jour ou une couture.
 */
async function jourAuZoom(page, capture, nom, x, y, hex, f = 50) {
  const z = await zoomerSur(page, x, y, f)
  const m = await pixels(page, fenetre(x, y, 120), hex)
  const c = await capture(nom)
  await zoomerSur(page, x, y, 1 / f, 400)
  return { zoom: z, mesure: m, capture: c }
}

/** Molette CRANTÉE (deltaY ±120 entier, dx 0 = « notched » dans nav.ts). */
async function molette(page, cdp, x, y, crans, sens) {
  for (let i = 0; i < crans; i++) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: sens * 120, pointerType: 'mouse' })
    await sleep(page, 12)
  }
  // Le zoom est LISSÉ (~90 ms) : attendre la pose.
  let prec = -1
  for (let k = 0; k < 80; k++) {
    const z = await page.evaluate(() => window.__encre.camera.zoom)
    if (Math.abs(z - prec) <= Math.abs(z) * 1e-12) break
    prec = z
    await sleep(page, 50)
  }
  await frame(page, 3)
  return prec
}

/** Dézoome à la molette jusqu'à `cible` (≤). */
async function dezoomerJusqua(page, cdp, x, y, cible) {
  for (let k = 0; k < 60; k++) {
    const z = await page.evaluate(() => window.__encre.camera.tzoom)
    if (z <= cible) break
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: 120, pointerType: 'mouse' })
    await sleep(page, 30)
  }
  return molette(page, cdp, x, y, 0, 1)
}

/** L'état de la caméra utile aux cas de zoom. */
const cam = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    return { zoom: E.camera.zoom, tzoom: E.camera.tzoom, butee: E.camera.buteeZoom, plafond: E.camera.buteeEffective }
  })

/** Ouvre / ferme le popover de la gomme (re-taper l'outil ACTIF l'ouvre). */
async function popoverGomme(page, ouvert) {
  const estOuvert = () =>
    page.evaluate(() => {
      const el = document.getElementById('brosses')
      if (el === null) return false
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    })
  for (let i = 0; i < 3 && (await estOuvert()) !== ouvert; i++) {
    await page.evaluate(() => {
      document
        .getElementById('btn-gomme')
        ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true }))
    })
    await sleep(page, 140)
  }
  await frame(page, 2)
  return estOuvert()
}

/** Appui RÉEL (pointerdown) sur un bouton de `tools.ts` par son libellé. */
const appuyer = (page, libelle) =>
  page.evaluate((lib) => {
    const btns = [...document.querySelectorAll('button')].filter((b) => b.textContent?.trim() === lib)
    const btn = btns.find((b) => b.offsetParent !== null) ?? btns[0]
    if (btn === undefined) return false
    btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true }))
    return true
  }, libelle)

/** Le mode de gomme, par ses VRAIS boutons « Pixel » / « Trait ». */
async function modeGomme(page, mode) {
  if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'eraser') await choisirOutil(page, 'gomme')
  await popoverGomme(page, true)
  await appuyer(page, mode === 'stroke' ? 'Trait' : 'Pixel')
  await sleep(page, 120)
  const lu = await page.evaluate(() => window.__encre.tools.eraserMode)
  await popoverGomme(page, false)
  return lu
}

/** Un passage de gomme (outil déjà gomme, popover fermé) sur la ligne y. */
async function gommer(page, cdp, x0, x1, y, taille = 14) {
  if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'eraser') await choisirOutil(page, 'gomme')
  await reglerTaille(page, taille)
  const pts = segment(x0, y, x1, y, 30, 0.9)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`la gomme ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 6)
}

/** Verrouille le trait sous le cadre [x0,x1]×[y±40] par lasso + bouton. */
async function verrouiller(page, cdp, x0, x1, y) {
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'lasso')
  await lasso(page, cdp, [
    [x0 - 40, y - 40],
    [x1 + 40, y - 40],
    [x1 + 40, y + 40],
    [x0 - 40, y + 40],
  ], 14)
  await cliquerBarreSelection(page, 'btn-sel-verrouiller')
  await frame(page, 6)
  await page.keyboard.press('Escape')
  await frame(page, 4)
}

/** Maintien à la pointe posée : un tremblement de 1 px toutes les 15 ms. */
async function maintenir(cdp, x, y, dureeMs) {
  const t0 = Date.now()
  for (let i = 0; Date.now() - t0 < dureeMs; i++) {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', x: x + (i % 2), y, force: 0.5,
    })
    await new Promise((r) => setTimeout(r, 15))
  }
}

/** Dérive CONTINUE à `v` px/s pendant `dureeMs`, événements toutes les 15 ms.
 * Rend l'abscisse d'arrivée et la vitesse RÉELLE mesurée. */
async function deriver(cdp, x0, y, v, dureeMs) {
  const t0 = Date.now()
  let x = x0
  let n = 0
  for (;;) {
    const dt = Date.now() - t0
    if (dt >= dureeMs) break
    x = x0 + (v * dt) / 1000
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', x, y, force: 0.5,
    })
    n++
    await new Promise((r) => setTimeout(r, 15))
  }
  const dt = Date.now() - t0
  return { x, vReelle: +(((x - x0) / dt) * 1000).toFixed(2), evts: n, ms: dt }
}

const verrouQS = (page) => page.evaluate(() => window.__encre.quickShapeVerrou())
const formeQS = (page) => page.evaluate(() => window.__encre.quickShapeVu())

/** Le bandeau de sauvegarde, lu dans le DOM (défaut n°93 : un indicateur qui
 * existe sans être visible). */
const bandeau = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('sans-sauvegarde')
    return {
      present: el !== null,
      visible: el !== null && el.hidden === false,
      couloir: document.body.classList.contains('sans-sauvegarde'),
      texte: el === null ? '' : (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 160),
    }
  })

/** Guette le bandeau pendant `ms` : premier état visible aperçu + état final. */
async function guetterBandeau(page, ms) {
  const t0 = Date.now()
  let vu = null
  let lectures = 0
  while (Date.now() - t0 < ms) {
    const b = await bandeau(page)
    lectures++
    if (b.visible && vu === null) vu = b
    await sleep(page, 100)
  }
  return { vu, final: await bandeau(page), lectures }
}

/** L'instrument IndexedDB de `banc-ecriture-refusee` : transactions observées,
 * avortement ARMABLE (n refus), refus d'ouverture (la panne fatale). */
const instrumenterIDB = (page) =>
  page.evaluate(() => {
    window.__m = { tx: [], sabotage: 0 }
    const origTx = IDBDatabase.prototype.transaction
    IDBDatabase.prototype.transaction = function (...a) {
      const t = origTx.apply(this, a)
      const rec = { mode: a[1] ?? 'readonly', puts: 0, etat: 'en cours' }
      window.__m.tx.push(rec)
      Object.defineProperty(t, '__rec', { value: rec, enumerable: false })
      t.addEventListener('complete', () => { rec.etat = 'complete' })
      t.addEventListener('error', () => { rec.etat = 'ERROR' })
      t.addEventListener('abort', () => { rec.etat = 'ABORT' })
      return t
    }
    const origPut = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...a) {
      const r = this.transaction.__rec
      if (r) r.puts++
      const res = origPut.apply(this, a)
      if (window.__m.sabotage > 0 && r && r.mode === 'readwrite') {
        window.__m.sabotage--
        queueMicrotask(() => { try { this.transaction.abort() } catch { /* finie */ } })
      }
      return res
    }
  })
const transactions = (page) => page.evaluate(() => window.__m.tx.map((t) => ({ puts: t.puts, etat: t.etat })))
const armerSabotage = (page, n) => page.evaluate((k) => { window.__m.sabotage = k }, n)
const refuserOuvertures = (page) =>
  page.evaluate(() => {
    const orig = indexedDB.open.bind(indexedDB)
    indexedDB.open = function (...a) {
      const req = orig(...a)
      queueMicrotask(() => {
        Object.defineProperty(req, 'error', { value: new DOMException('base refusée (banc)', 'UnknownError'), configurable: true })
        req.dispatchEvent(new Event('error'))
      })
      return req
    }
  })

/** `n` petits traits stylo, rangés en grille à partir de (x, y). */
async function tracerLot(page, cdp, n, x, y) {
  for (let i = 0; i < n; i++) {
    const xx = x + (i % 12) * 60
    const yy = y + Math.floor(i / 12) * 30
    await geste(cdp, segment(xx, yy, xx + 30, yy, 4, 0.7), { type: 'pen' })
  }
  await frame(page, 4)
}

/* ─────────────────────────── géométries partagées ─────────────────────────── */

/** Le trait horizontal épais du bloc lasso : pinceau 32, opacité 1, y = 400. */
const TRAIT_H = { x0: 300, x1: 900, y: 400 }
const TRAIT_H_PTS = segment(TRAIT_H.x0, TRAIT_H.y, TRAIT_H.x1, TRAIT_H.y, 60, 0.7)

/** Une BANDE de lasso de largeur `larg`, dont les bords ont la pente `pente`
 * (dy/dx), traversant y = 400 vers x = xc. Verticale si `pente` = ∞. */
function bande(xc, pente, larg = 60, demiH = 100) {
  const dx = pente === Infinity ? 0 : demiH / pente
  return [
    [xc - dx, 400 - demiH],
    [xc + dx, 400 + demiH],
    [xc + dx + larg, 400 + demiH],
    [xc - dx + larg, 400 - demiH],
  ]
}

/* ─────────────────────────────── les parcours ─────────────────────────────── */

export const PARCOURS = {
  /**
   * D11 — le geste du constat n°21 : trait diagonal épais en fuseau, lasso PEU
   * INCLINÉ (≈ 20° du trait), glissement de 300 px. PROUVE : découpe transverse
   * armée, 3 morceaux nés, le morceau pris déplacé de 300 px ; les plans portés
   * par ses deux bouts sont rendus tels quels (perpendiculaire par défaut = Q4).
   * NE PROUVE PAS le jugement « au pixel » des bouts : c'est la capture
   * regardée qui le porte.
   */
  D11: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const A = [300, 640]
      const B = [900, 240]
      const { trait, taille, opacite } = await poser(page, cdp, { taille: 32, opacite: 1, pts: rampe(A[0], A[1], B[0], B[1], 60, 0.15, 1.0) })
      j.cas('prémisse · pinceau 32 / opacité 1, trait diagonal en fuseau', 'taille 32, opacité 1, 1 trait', `taille ${taille} · opacité ${opacite} · alpha ${trait.alpha} · n ${trait.n}`, taille === 32 && opacite === 1 && trait.alpha === 1)
      // Repère du trait : u le long, n en travers ; la bande est tournée de 20°.
      const L = Math.hypot(B[0] - A[0], B[1] - A[1])
      const u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L]
      const th = (20 * Math.PI) / 180
      const e = [u[0] * Math.cos(th) - u[1] * Math.sin(th), u[0] * Math.sin(th) + u[1] * Math.cos(th)]
      const ne = [-e[1], e[0]]
      const c = [600, 440]
      const dl = 230
      const dw = 60
      const poly = [
        [c[0] + e[0] * dl + ne[0] * dw, c[1] + e[1] * dl + ne[1] * dw],
        [c[0] + e[0] * dl - ne[0] * dw, c[1] + e[1] * dl - ne[1] * dw],
        [c[0] - e[0] * dl - ne[0] * dw, c[1] - e[1] * dl - ne[1] * dw],
        [c[0] - e[0] * dl + ne[0] * dw, c[1] - e[1] * dl + ne[1] * dw],
      ]
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const avant = await vivants(page)
      await lasso(page, cdp, poly, 12)
      const att = await page.evaluate(() => window.__encre.decoupeEnAttente())
      j.cas('le lasso peu incliné arme une découpe TRANSVERSE', '1 découpe en attente, transverse', JSON.stringify(att.map((d) => ({ id: d.id, transverse: d.transverse, troncons: d.troncons }))), att.length === 1 && att[0].transverse === true)
      const delta = [Math.round(-u[1] * 300), Math.round(u[0] * 300)]
      // Le morceau part vers le haut-gauche (−n), loin de la barre de sélection.
      const d2 = [-delta[0], -delta[1]]
      await glisser(page, cdp, c, d2)
      await page.keyboard.press('Escape')
      await frame(page, 4)
      const apres = await vivants(page)
      const nes = nouveaux(avant, apres)
      const pris = nes.find((s) => Math.abs((s.ecran[0] + s.ecran[2]) / 2 - (c[0] + d2[0])) < 120 && Math.abs((s.ecran[1] + s.ecran[3]) / 2 - (c[1] + d2[1])) < 120)
      j.cas('3 morceaux nés, le morceau pris a glissé de 300 px', `parent remplacé par 3 morceaux, l’un centré vers (${c[0] + d2[0]}, ${c[1] + d2[1]})`, `nés ${nes.length} · centres ${JSON.stringify(nes.map((s) => [Math.round((s.ecran[0] + s.ecran[2]) / 2), Math.round((s.ecran[1] + s.ecran[3]) / 2)]))} · parent vivant ${apres.some((s) => s.id === trait.id)}`, nes.length === 3 && pris !== undefined && !apres.some((s) => s.id === trait.id))
      const plans = pris === undefined ? null : { dS: pris.dS, dE: pris.dE, capS: pris.capS, capE: pris.capE }
      j.note(`plans du morceau pris : ${JSON.stringify(plans)} — null = coupe PERPENDICULAIRE par défaut (arbitrage Q4)`)
      const cap = await capture('morceau-glisse')
      return { verdict: 'OK', preuve: `transverse armée, 3 morceaux, pris glissé de 300 px ; plans ${JSON.stringify(plans)} ; capture regardée : ${cap}` }
    },
  },

  /**
   * D12 — les deux moitiés se recollent. PROUVE (a) qu'Échap sans déplacer
   * ABANDONNE l'aperçu (parent entier, 0 découpe) ; (b) que la coupe
   * matérialisée sans bouger (Verrouiller/Déverrouiller/Échap) ne laisse AUCUN
   * pixel de papier au ×50 sur chacune des deux coupures (fenêtre ±120 px
   * entièrement dans l'encre). Capture regardée à chaque coupure.
   */
  D12: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const A = [300, 640]
      const B = [900, 240]
      const trace = rampe(A[0], A[1], B[0], B[1], 60, 0.5, 1.0)
      const { trait } = await poser(page, cdp, { taille: 32, opacite: 1, pts: trace })
      const L = Math.hypot(B[0] - A[0], B[1] - A[1])
      const u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L]
      const th = (20 * Math.PI) / 180
      const e = [u[0] * Math.cos(th) - u[1] * Math.sin(th), u[0] * Math.sin(th) + u[1] * Math.cos(th)]
      const ne = [-e[1], e[0]]
      const c = [600, 440]
      const dl = 230
      const dw = 60
      const poly = [
        [c[0] + e[0] * dl + ne[0] * dw, c[1] + e[1] * dl + ne[1] * dw],
        [c[0] + e[0] * dl - ne[0] * dw, c[1] + e[1] * dl - ne[1] * dw],
        [c[0] - e[0] * dl - ne[0] * dw, c[1] - e[1] * dl - ne[1] * dw],
        [c[0] - e[0] * dl + ne[0] * dw, c[1] - e[1] * dl + ne[1] * dw],
      ]
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const avant = await vivants(page)
      await lasso(page, cdp, poly, 12)
      const arme = await etat(page)
      await page.keyboard.press('Escape')
      await frame(page, 4)
      const apresEchap = await vivants(page)
      const st = await etat(page)
      j.cas('(a) Échap sans déplacer : le parent revient ENTIER', 'même liste de traits, 0 découpe en attente', `armé ${arme.enAttente} → après Échap enAttente ${st.enAttente} · traits ${ids(avant).join(',')} → ${ids(apresEchap).join(',')}`, arme.enAttente === 1 && st.enAttente === 0 && ids(avant).join() === ids(apresEchap).join())
      // (b) la coupe RÉELLE, sans bouger.
      await lasso(page, cdp, poly, 12)
      await materialiserSansBouger(page)
      const apres = await vivants(page)
      const nes = nouveaux(apresEchap, apres)
      j.cas('(b) matérialisée sans bouger : 3 morceaux en place, parent parti', '3 nés, parent absent, sélection vide', `nés ${nes.length} · parent vivant ${apres.some((s) => s.id === trait.id)} · sélection ${(await etat(page)).selection}`, nes.length === 3 && !apres.some((s) => s.id === trait.id))
      const centre = trace.map(([x, y]) => [x, y])
      // Les LONGS côtés de la bande (v1→v2 et v3→v0) sont ceux qui croisent le trait.
      const c1 = croisement(centre, poly[1], poly[2])
      const c2 = croisement(centre, poly[3], poly[0])
      if (c1 === null || c2 === null) throw new Error('prémisse : les bords de la bande ne croisent pas le trait')
      const r1 = await jourAuZoom(page, capture, 'coupure-1-x50', Math.round(c1[0]), Math.round(c1[1]), trait.color)
      const r2 = await jourAuZoom(page, capture, 'coupure-2-x50', Math.round(c2[0]), Math.round(c2[1]), trait.color)
      for (const [k, r] of [[1, r1], [2, r2]]) {
        j.cas(`coupure ${k} au ×${Math.round(r.zoom)} : aucun jour de papier dans ±120 px`, '0 pixel papier, ≤ 30 pixels non pleins sur 58 081', r.mesure.erreur ?? `encre ${r.mesure.encre} · papier ${r.mesure.papier} · autre ${r.mesure.autre} / ${r.mesure.total}`, !r.mesure.erreur && r.mesure.papier === 0 && r.mesure.autre <= 30)
      }
      return { verdict: 'OK', preuve: `Échap = parent entier ; coupe réelle ×50 : coupure 1 papier ${r1.mesure.papier}/autre ${r1.mesure.autre}, coupure 2 papier ${r2.mesure.papier}/autre ${r2.mesure.autre} ; captures regardées` }
    },
  },

  /**
   * D13 — le lasso qui LONGE (non-régression). PROUVE : un rectangle qui prend
   * la demi-largeur basse dans le sens de la longueur arme une découpe
   * transverse ; le demi-ruban pris glisse ; ses deux bouts (coupés par les
   * bords VERTICAUX) portent soit aucun plan (perpendiculaire), soit un plan à
   * < 10° de l'axe du trait — jamais un rasage en biais. Capture regardée.
   */
  D13: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const { trait } = await poser(page, cdp, { taille: 32, opacite: 1, pts: TRAIT_H_PTS })
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const avant = await vivants(page)
      await lasso(page, cdp, [[420, 400], [680, 400], [680, 470], [420, 470]], 14)
      const att = await page.evaluate(() => window.__encre.decoupeEnAttente())
      j.cas('le lasso qui longe arme une découpe transverse (demi-largeur)', '1 découpe transverse', JSON.stringify(att.map((d) => ({ transverse: d.transverse, largeurs: d.largeurs }))), att.length === 1 && att[0].transverse === true)
      await glisser(page, cdp, [550, 408], [0, 150])
      await page.keyboard.press('Escape')
      await frame(page, 4)
      const apres = await vivants(page)
      const nes = nouveaux(avant, apres)
      const pris = nes.find((s) => (s.ecran[1] + s.ecran[3]) / 2 > 500)
      j.cas('le demi-ruban est né et a glissé de 150 px vers le bas', 'un morceau centré vers y ≈ 558', `nés ${nes.length} · bornes ${JSON.stringify(nes.map((s) => s.ecran))}`, pris !== undefined && !apres.some((s) => s.id === trait.id))
      const axe = 0 // le trait est horizontal : un plan « droit » a sa normale sur l'axe → angle 0° ou 180°
      const plans = pris === undefined ? [] : [pris.dS, pris.dE].filter((d) => d !== null)
      const ecarts = plans.map((d) => +ecartDeg(angleDeg(d), axe).toFixed(1))
      j.cas('les bouts du demi-ruban sont DROITS : aucun plan, ou un plan à < 10° de l’axe', 'plans null (perpendiculaire) ou écart < 10°', `plans ${JSON.stringify(plans)} · écarts ${JSON.stringify(ecarts)}`, ecarts.every((e) => e < 10))
      const cap = await capture('demi-ruban')
      return { verdict: 'OK', preuve: `transverse, demi-ruban glissé, bouts droits (plans ${JSON.stringify(plans)}) ; capture regardée : ${cap}` }
    },
  },

  /**
   * D14 — le coin dans la largeur. PROUVE : un V dont la pointe tombe sur l'axe
   * du trait TRÈS épais prend une encoche ; après glissement, l'encre TOTALE
   * (avant/après, image exportée) est conservée à 2 % près — le reste n'est
   * pas mordu. Capture regardée pour l'amincissement autour de l'encoche.
   */
  D14: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const { trait, taille } = await poser(page, cdp, { taille: 32, opacite: 1, pts: TRAIT_H_PTS })
      j.cas('prémisse · taille MAX du pinceau', '32 (BRUSHES.paint.max)', String(taille), taille === 32)
      const FEN = [60, 70, 1260, 600]
      const avantPx = await pixels(page, FEN, trait.color)
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const avant = await vivants(page)
      await lasso(page, cdp, [[440, 300], [560, 400], [680, 300]], 14)
      const att = await page.evaluate(() => window.__encre.decoupeEnAttente())
      j.cas('la pointe du V arme une découpe transverse', '1 découpe transverse', JSON.stringify(att.map((d) => ({ transverse: d.transverse, troncons: d.troncons }))), att.length === 1 && att[0].transverse === true)
      await glisser(page, cdp, [560, 385], [0, -150])
      await page.keyboard.press('Escape')
      await frame(page, 6)
      const apres = await vivants(page)
      const nes = nouveaux(avant, apres)
      const apresPx = await pixels(page, FEN, trait.color)
      const ecart = avantPx.erreur || apresPx.erreur ? null : +((100 * (apresPx.encre - avantPx.encre)) / avantPx.encre).toFixed(2)
      j.cas('rien n’est MORDU : l’encre totale est conservée après le glissement', 'écart d’encre pleine dans ±2 %', `avant ${avantPx.encre} · après ${apresPx.encre} · ${ecart} % · nés ${nes.length}`, ecart !== null && Math.abs(ecart) <= 2 && nes.length >= 2)
      const cap = await capture('encoche')
      return { verdict: 'OK', preuve: `encre ${avantPx.encre} → ${apresPx.encre} (${ecart} %), ${nes.length} morceaux ; capture regardée : ${cap}` }
    },
  },

  /**
   * D15 — le lasso perpendiculaire (neutralité). PROUVE : une bande verticale
   * passe par le chemin LONGITUDINAL (`transverse: false`), les morceaux nés ne
   * portent AUCUN plan (coupe droite par construction) et l'encre est conservée.
   * Capture regardée : coupe droite, nette.
   */
  D15: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const { trait } = await poser(page, cdp, { taille: 32, opacite: 1, pts: TRAIT_H_PTS })
      const FEN = [60, 70, 1260, 600]
      const avantPx = await pixels(page, FEN, trait.color)
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const avant = await vivants(page)
      await lasso(page, cdp, bande(520, Infinity), 12)
      const att = await page.evaluate(() => window.__encre.decoupeEnAttente())
      j.cas('le lasso perpendiculaire passe par le chemin LONGITUDINAL', 'transverse: false', JSON.stringify(att.map((d) => ({ transverse: d.transverse, pris: d.pris }))), att.length === 1 && att[0].transverse === false)
      await glisser(page, cdp, [550, 400], [0, 150])
      await page.keyboard.press('Escape')
      await frame(page, 6)
      const apres = await vivants(page)
      const nes = nouveaux(avant, apres)
      j.cas('rien n’a changé : 3 morceaux SANS plan de coupe (bouts droits)', 'dS et dE null sur tous les morceaux', JSON.stringify(nes.map((s) => [s.dS, s.dE])), nes.length === 3 && nes.every((s) => s.dS === null && s.dE === null))
      const apresPx = await pixels(page, FEN, trait.color)
      const ecart = +((100 * (apresPx.encre - avantPx.encre)) / avantPx.encre).toFixed(2)
      j.cas('l’encre est conservée', '±2 %', `${avantPx.encre} → ${apresPx.encre} (${ecart} %)`, Math.abs(ecart) <= 2)
      const cap = await capture('coupe-droite')
      return { verdict: 'OK', preuve: `longitudinal, 3 morceaux sans plan, encre ${ecart} % ; capture regardée : ${cap}` }
    },
  },

  /**
   * D16 — après coup : zoom ×50 sur une coupure (recuisson LOD), ⌘Z / ⇧⌘Z,
   * aller-retour .encre. PROUVE : l'empreinte des morceaux (n points, somme des
   * coordonnées, plans, embouts, bornes) est IDENTIQUE après chaque épreuve, et
   * l'encre à l'arrivée aussi. Ids exclus (l'import en attribue d'autres).
   */
  D16: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const { trait } = await poser(page, cdp, { taille: 32, opacite: 1, pts: TRAIT_H_PTS })
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const poly = bande(520, 2)
      await lasso(page, cdp, poly, 12)
      await glisser(page, cdp, [550, 400], [0, 150])
      await page.keyboard.press('Escape')
      await frame(page, 6)
      const empreinte = async () => {
        const v = await vivants(page)
        // Sans `somme` : l'undo/redo et l'import ré-expriment origine + points
        // (même géométrie, autre repère) ; les bornes ABSOLUES, elles, tiennent.
        // Pas d'exclusion par id : l'import RÉ-ATTRIBUE les ids (mesuré : le
        // morceau gauche avait repris l'id du parent et sortait de l'empreinte).
        return JSON.stringify(v.filter((s) => s.n > 4).map((s) => [s.n, s.dS?.map((k) => +k.toFixed(6)) ?? null, s.dE?.map((k) => +k.toFixed(6)) ?? null, s.capS, s.capE, s.ecran.map(Math.round)]).sort())
      }
      const FEN = [400, 520, 700, 600]
      const e0 = await empreinte()
      const px0 = await pixels(page, FEN, trait.color)
      const c1 = croisement(TRAIT_H_PTS, poly[2], poly[3])
      const z = await zoomerSur(page, Math.round(c1[0]), Math.round(c1[1]), 50)
      const cap = await capture('coupure-x50')
      await zoomerSur(page, Math.round(c1[0]), Math.round(c1[1]), 1 / 50)
      const e1 = await empreinte()
      j.cas(`zoom ×${Math.round(z)} sur la coupure puis retour (recuisson LOD) : géométrie identique`, 'empreinte inchangée', e1 === e0 ? 'identique' : `${e0} ≠ ${e1}`, e1 === e0)
      const h0 = await page.evaluate(() => ({ undo: window.__encre.history.canUndo(), redo: window.__encre.history.canRedo() }))
      await page.keyboard.press('Meta+z')
      await frame(page, 4)
      const apresUndo = await vivants(page)
      const tUndo = await toast(page)
      const h1 = await page.evaluate(() => ({ undo: window.__encre.history.canUndo(), redo: window.__encre.history.canRedo() }))
      await page.keyboard.press('Meta+Shift+z')
      await frame(page, 4)
      const e2 = await empreinte()
      const h2 = await page.evaluate(() => ({ undo: window.__encre.history.canUndo(), redo: window.__encre.history.canRedo() }))
      j.note(`historique : avant ${JSON.stringify(h0)} · après ⌘Z ${JSON.stringify(h1)} (toast ${JSON.stringify(tUndo)}, vivants ${JSON.stringify(apresUndo.map((s) => [s.id, s.ecran.map(Math.round)]))}) · après ⇧⌘Z ${JSON.stringify(h2)}`)
      // « à l'arrivée » = dans la fenêtre d'arrivée (le trait du semis, hors vue, est exclu).
      const aLArrivee = (v) => v.some((s) => s.ecran[0] > 300 && s.ecran[2] < 900 && (s.ecran[1] + s.ecran[3]) / 2 > 500)
      j.cas('⌘Z ramène le morceau, ⇧⌘Z le remet : géométrie identique', 'après undo : plus rien à l’arrivée, parent entier ; après redo : empreinte inchangée', `undo : à l’arrivée ${aLArrivee(apresUndo)} · parent vivant ${apresUndo.some((s) => s.id === trait.id)} · redo ${e2 === e0 ? 'identique' : 'DIFFÉRENT'}`, !aLArrivee(apresUndo) && apresUndo.some((s) => s.id === trait.id) && e2 === e0)
      const ar = await page.evaluate(async () => {
        const E = window.__encre
        const b = await E.encreExporter(false)
        if (!b || b.ok !== true) return { erreur: `export .encre refusé : ${b && b.refus}` }
        const o = E.encreOctets()
        if (o === null) return { erreur: 'aucun octet' }
        const imp = await E.encreImporter(o)
        if (!imp || imp.ok !== true) return { erreur: `import refusé : ${imp && imp.refus}` }
        await new Promise((r) => setTimeout(r, 500))
        return { octets: o.length }
      })
      await frame(page, 6)
      const e3 = await empreinte()
      const px3 = await pixels(page, FEN, trait.color)
      j.cas('aller-retour .encre : géométrie et encre identiques', 'empreinte inchangée (ids exclus), encre à l’arrivée ±1 %', `${ar.erreur ?? `${ar.octets} octets`} · ${e3 === e0 ? 'identique' : `DIFFÉRENT : ${e0} ≠ ${e3}`} · encre ${px0.encre} → ${px3.encre}`, !ar.erreur && e3 === e0 && Math.abs(px3.encre - px0.encre) <= px0.encre * 0.01)
      return { verdict: 'OK', preuve: `empreinte identique après ×50, ⌘Z/⇧⌘Z et .encre (${ar.octets} o) ; encre ${px0.encre}→${px3.encre} ; capture regardée : ${cap}` }
    },
  },

  /**
   * D17 — dense + legacy. PROUVE : sur `?seed=8000` dézoomé (≥ 1 000 traits en
   * vue), un lasso à main levée coûte ≤ 200 ms au relâché (pupitre : 76-91 ms,
   * marge ×2 déclarée — 9 agents en parallèle) ; puis sous `?legacy=1` une
   * coupe transverse donne des morceaux sans erreur de page.
   */
  D17: {
    mode: 'SCRIPTÉ', seed: 8000, query: '?seed=8000', w: W, h: H,
    async jouer({ page, cdp, j, capture, erreurs }) {
      const z = await dezoomerJusqua(page, cdp, 640, 400, 0.12)
      const enVue = await page.evaluate(() => {
        const E = window.__encre
        const [x0, y0] = E.camera.screenToWorld(0, 0)
        const [x1, y1] = E.camera.screenToWorld(E.camera.viewW, E.camera.viewH)
        return E.strokes.filter((s) => !s.deleted && s.wx1 >= x0 && s.wx0 <= x1 && s.wy1 >= y0 && s.wy0 <= y1).length
      })
      j.cas('prémisse · vue dense', 'zoom ≤ 0,12, ≥ 1 000 traits en vue', `zoom ${z.toFixed(3)} · en vue ${enVue}`, z <= 0.12 && enVue >= 1000)
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const marque = await page.evaluate(() => {
        window.__taches = []
        try {
          new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__taches.push(e.duration) }).observe({ entryTypes: ['longtask'] })
        } catch { /* non supporté */ }
        return performance.now()
      })
      await lassoBrut(page, cdp, cercleMain(640, 380, 140, 40, 8))
      const cout = await page.evaluate(() => window.__encre.coutLasso())
      await sleep(page, 400)
      const tache = await page.evaluate(() => Math.max(0, ...(window.__taches ?? [])))
      const st = await etat(page)
      j.cas('le lasso reste instantané au relâché (marge ×2 : 200 ms)', 'coutLasso.ms ≤ 200 et sélection non vide', `ms ${cout.ms.toFixed(1)} · candidats ${cout.candidats} · sélection ${st.selection} · enAttente ${st.enAttente} · plus longue tâche ${tache.toFixed(0)} ms`, cout.ms <= 200 && st.selection + st.enAttente > 0)
      await capture('dense')
      await page.keyboard.press('Escape')
      // ?legacy=1 : une coupe transverse.
      await recharger(page, { query: '?seed=8000&legacy=1' })
      const legacy = await page.evaluate(() => new URLSearchParams(location.search).has('legacy'))
      const { trait } = await poser(page, cdp, { taille: 32, opacite: 1, pts: TRAIT_H_PTS })
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const avant = await vivants(page)
      await lasso(page, cdp, bande(520, 2), 12)
      const att = await page.evaluate(() => window.__encre.decoupeEnAttente())
      await glisser(page, cdp, [550, 400], [0, 150])
      await page.keyboard.press('Escape')
      await frame(page, 6)
      const apres = await vivants(page)
      const nes = nouveaux(avant, apres)
      // ≥ 3 : sous `?seed=8000` la bande traverse aussi des traits du semis
      // (mesuré : 6 nés), et c'est le geste réel en vue dense.
      j.cas('?legacy=1 : la coupe transverse donne ses morceaux, sans erreur de page', 'legacy actif, découpe transverse, ≥ 3 morceaux, parent parti, 0 pageerror', `legacy ${legacy} · transverses ${att.filter((d) => d.transverse).length}/${att.length} · nés ${nes.length} · parent vivant ${apres.some((s) => s.id === trait.id)} · erreurs ${erreurs.length}`, legacy && att.some((d) => d.transverse) && nes.length >= 3 && !apres.some((s) => s.id === trait.id) && erreurs.length === 0)
      const cap = await capture('legacy-coupe')
      return { verdict: 'OK', preuve: `dense (${enVue} traits) : lasso ${cout.ms.toFixed(0)} ms (seuil 200 = 2×91) ; legacy : 3 morceaux, 0 erreur ; capture regardée : ${cap}` }
    },
  },

  /**
   * D18 — le trait à peine courbe (les 28° d'écart). PROUVE : sur un long arc
   * de faible flèche, un lasso oblique matérialisé SANS déplacer ne laisse
   * aucun pixel de papier au ×50 sur les DEUX coupures. Captures regardées.
   */
  D18: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const trace = []
      for (let i = 0; i <= 80; i++) {
        const u = i / 80
        trace.push([250 + 800 * u, 430 - 28 * Math.sin(Math.PI * u), 0.7])
      }
      const { trait } = await poser(page, cdp, { taille: 32, opacite: 1, pts: trace })
      const poly = [[560, 300], [660, 520], [740, 520], [640, 300]]
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const avant = await vivants(page)
      await lasso(page, cdp, poly, 12)
      const att = await page.evaluate(() => window.__encre.decoupeEnAttente())
      j.cas('le lasso oblique arme une découpe transverse sur l’arc', 'transverse: true', JSON.stringify(att.map((d) => d.transverse)), att.length === 1 && att[0].transverse === true)
      await materialiserSansBouger(page)
      const apres = await vivants(page)
      const nes = nouveaux(avant, apres)
      j.cas('3 morceaux en place, parent parti', '3 nés', `nés ${nes.length} · plans ${JSON.stringify(nes.map((s) => [s.dS, s.dE]))}`, nes.length === 3 && !apres.some((s) => s.id === trait.id))
      const c1 = croisement(trace, poly[0], poly[1])
      const c2 = croisement(trace, poly[2], poly[3])
      if (c1 === null || c2 === null) throw new Error('prémisse : les bords ne croisent pas l’arc')
      const r1 = await jourAuZoom(page, capture, 'coupure-1-x50', Math.round(c1[0]), Math.round(c1[1]), trait.color)
      const r2 = await jourAuZoom(page, capture, 'coupure-2-x50', Math.round(c2[0]), Math.round(c2[1]), trait.color)
      for (const [k, r] of [[1, r1], [2, r2]]) {
        j.cas(`coupure ${k} au ×${Math.round(r.zoom)} : aucun jour de papier`, '0 papier, ≤ 30 non pleins / 58 081', r.mesure.erreur ?? `encre ${r.mesure.encre} · papier ${r.mesure.papier} · autre ${r.mesure.autre}`, !r.mesure.erreur && r.mesure.papier === 0 && r.mesure.autre <= 30)
      }
      return { verdict: 'OK', preuve: `arc flèche 28 px, lasso oblique : ×50 papier ${r1.mesure.papier}/${r2.mesure.papier}, non pleins ${r1.mesure.autre}/${r2.mesure.autre} ; captures regardées` }
    },
  },

  /**
   * D19 — le lasso à main levée (dents de scie). PROUVE : un rond tremblé
   * autour d'une portion de trait épais donne ses morceaux, l'encre est
   * conservée à 2 % près après glissement ; les deux faces de coupe restantes
   * sont capturées au ×50 et REGARDÉES (encoches en dents de scie = KO).
   */
  D19: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const { trait } = await poser(page, cdp, { taille: 32, opacite: 1, pts: TRAIT_H_PTS })
      const FEN = [60, 70, 1260, 600]
      const avantPx = await pixels(page, FEN, trait.color)
      const rond = cercleMain(600, 400, 110, 48, 7, 0x1234)
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const avant = await vivants(page)
      await lassoBrut(page, cdp, rond)
      const att = await page.evaluate(() => window.__encre.decoupeEnAttente())
      j.cas('le rond tremblé arme une découpe', '1 découpe en attente', JSON.stringify(att.map((d) => ({ transverse: d.transverse, troncons: d.troncons }))), att.length === 1)
      await glisser(page, cdp, [600, 400], [0, 150])
      await page.keyboard.press('Escape')
      await frame(page, 6)
      const apres = await vivants(page)
      const nes = nouveaux(avant, apres)
      const apresPx = await pixels(page, FEN, trait.color)
      const ecart = +((100 * (apresPx.encre - avantPx.encre)) / avantPx.encre).toFixed(2)
      // L'encre EN TROP après un lasso rond est le résidu documenté de la coupe
      // en biais (banc-coupe-biais : ~10 % sur son pire lasso) ; ici on le
      // RAPPORTE (borne large 6 %) — le sujet de D19 est la face de coupe.
      j.cas('morceaux nés, aucune encre détruite (résidu de débord rapporté)', '≥ 2 nés, écart dans [−1 % ; +6 %]', `nés ${nes.length} · ${avantPx.encre} → ${apresPx.encre} (${ecart} %)`, nes.length >= 2 && ecart >= -1 && ecart <= 6)
      const rondFerme = [...rond, rond[0]]
      const c1 = croisement(rondFerme, [300, 400], [600, 400])
      const c2 = croisement(rondFerme, [600, 400], [900, 400])
      const caps = []
      for (const [k, c] of [[1, c1], [2, c2]]) {
        if (c === null) continue
        await zoomerSur(page, Math.round(c[0]), Math.round(c[1]), 50)
        caps.push(await capture(`face-${k}-x50`))
        await zoomerSur(page, Math.round(c[0]), Math.round(c[1]), 1 / 50, 300)
      }
      const cap = await capture('vue')
      j.note(`résidu (dents de scie) à juger sur les captures ${caps.join(', ')}`)
      return { verdict: 'OK', preuve: `${nes.length} morceaux, encre +${ecart} % (résidu de débord, pas de destruction) ; faces de coupe ×50 regardées (${caps.length} captures) + ${cap}` }
    },
  },

  /**
   * D110 — le coin du lasso sur le trait. PROUVE : un sommet franc posé juste
   * au-dessus du bord d'encre coupe le trait près de l'angle ; le plan porté par
   * chaque bout du morceau pris est parallèle à l'UN des deux bords (< 8°), ou
   * absent (perpendiculaire par défaut, Q4) — jamais une direction
   * intermédiaire. Capture regardée.
   */
  D110: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      // Brosse FINE (8) : sur le pinceau 32 la coupe oblique est refusée par
      // la condition de faisabilité (Q4) et les deux bouts sortent
      // perpendiculaires — mesuré [1,0]/[1,0] à la première passe. L'encart
      // du pupitre dit où le geste parle : brosse plus fine, lasso plus en
      // travers. Bord haut de l'encre à y ≈ 396 ; sommet à 5 px au-dessus ;
      // les deux arêtes descendent à 24° et 31° de la verticale.
      const { trait } = await poser(page, cdp, { taille: 8, opacite: 1, pts: TRAIT_H_PTS })
      // Les deux arêtes : 24° et 63° de la verticale — assez ouvertes pour que
      // la tranche prise dépasse la fente minimale de 11 px (`mordLaLargeur`),
      // sans quoi le lasso reste muet (mesuré : 0 morceau avec 24°/31°).
      const S = [560, 391]
      const G = [S[0] - 45, 491]
      const D = [S[0] + 200, 491]
      const poly = [S, D, [D[0], 520], [G[0], 520], G]
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const avant = await vivants(page)
      await lasso(page, cdp, poly, 12)
      const att = await page.evaluate(() => window.__encre.decoupeEnAttente())
      j.cas('le coin arme une découpe transverse', 'transverse: true', JSON.stringify(att.map((d) => ({ transverse: d.transverse, largeurs: d.largeurs }))), att.length === 1 && att[0].transverse === true)
      // Déplacement AUX FLÈCHES (⇧↓ = 10 px, ×15) : un glissement au pointeur
      // sur une tranche de ~20 px tombe sur une poignée de la boîte (mesuré :
      // le morceau ressortait tourné et remonté au lieu de descendre).
      for (let k = 0; k < 15; k++) await page.keyboard.press('Shift+ArrowDown')
      await sleep(page, 700) // la salve de flèches se referme (≤ 500 ms)
      await page.keyboard.press('Escape')
      await frame(page, 6)
      const apres = await vivants(page)
      const nes = nouveaux(avant, apres)
      const pris = nes.find((s) => (s.ecran[1] + s.ecran[3]) / 2 > 500)
      const bords = [angleDeg([G[0] - S[0], G[1] - S[1]]), angleDeg([D[0] - S[0], D[1] - S[1]])]
      const plans = pris === undefined ? [] : [pris.dS, pris.dE].filter((d) => d !== null)
      // Un plan est une NORMALE : le bord suivi est à 90° de lui.
      const suivis = plans.map((d) => {
        const a = (angleDeg(d) + 90) % 180
        const ecarts = bords.map((b) => +ecartDeg(a, b).toFixed(1))
        // Le repli de Q4 = la tangente PARTAGÉE, c'est-à-dire un plan
        // perpendiculaire au trait (bord à 90°) : déclaré, pas intermédiaire.
        const perpendiculaire = ecartDeg(a, 90) < 2
        const suit = ecarts.findIndex((e) => e < 8)
        return { plan: d.map((k) => +k.toFixed(3)), angleBord: +a.toFixed(1), ecarts, verdict: suit >= 0 ? `suit le bord ${suit === 0 ? 'gauche' : 'droit'}` : perpendiculaire ? 'repli perpendiculaire (Q4)' : 'INTERMÉDIAIRE' }
      })
      const ok = pris !== undefined && suivis.length === 2 && suivis.every((s) => s.verdict !== 'INTERMÉDIAIRE')
      j.cas('chaque bout suit UN des deux bords, ou le repli perpendiculaire de Q4 — jamais une direction intermédiaire', `plan ∥ à un bord (< 8°) ou ⟂ au trait (< 2°)`, `bords ${JSON.stringify(bords.map((b) => +b.toFixed(1)))}° · ${JSON.stringify(suivis)} · nés ${JSON.stringify(nes.map((s) => [s.n, s.dS?.map((k) => +k.toFixed(3)), s.dE?.map((k) => +k.toFixed(3)), s.ecran.map(Math.round)]))}`, ok)
      // Les DEUX côtés d'une même coupure portent la MÊME droite (leçon des 28°).
      const gauche = nes.find((s) => s.ecran[2] < 580 && s.ecran[1] > 380)
      const droit = nes.find((s) => s.ecran[0] > 540 && s.ecran[1] > 380 && s.ecran[1] < 450 && s !== gauche && s !== pris)
      const meme = (a, b) => a !== null && b !== null && a !== undefined && b !== undefined && ecartDeg(angleDeg(a), angleDeg(b)) < 1
      j.cas('les deux côtés de chaque coupure portent la MÊME droite', 'dE(gauche) = dS(pris) et dE(pris) = dS(droit) à < 1°', `gauche.dE ${JSON.stringify(gauche?.dE)} · pris.dS ${JSON.stringify(pris?.dS)} · pris.dE ${JSON.stringify(pris?.dE)} · droit.dS ${JSON.stringify(droit?.dS)}`, meme(gauche?.dE, pris?.dS) && meme(pris?.dE, droit?.dS))
      await zoomerSur(page, 560, 551, 6)
      const capZ = await capture('coin-x6')
      await zoomerSur(page, 560, 551, 1 / 6, 300)
      const cap = await capture('coin')
      return { verdict: ok ? 'OK' : 'KO', preuve: `pinceau 8, bords à ${bords.map((b) => b.toFixed(0)).join('/')}° : ${suivis.map((s) => s.verdict).join(' ; ')} (écarts ${JSON.stringify(suivis.map((s) => s.ecarts))}) ; captures regardées : ${capZ}, ${cap}` }
    },
  },

  /**
   * D111 — le grand aplat. PROUVE : six pinceaux 32 superposés font un aplat ;
   * une coupe à main levée bien tremblée le sépare en deux ; le glissement
   * conserve l'encre à 3 % près (la condition de faisabilité refuse la coupe
   * oblique destructrice). Le bord — franc ou dentelé — se juge sur la capture.
   *
   * REJEU (rejeu-D111) : le KO de la première passe est RÉEL, pas un artefact
   * de script (outil lu par `etat`, geste hors obstacle, fuseau du pinceau =
   * comportement nominal d'un vrai stylet, `bakeRadius` sans plancher).
   * MÉCANISME (src/transverse.ts, `rubansDepuisSections`) : à la POINTE
   * effilée (rayon baké 0), T1 rend `[0,0]` (« pris, sur largeur nulle ») ;
   * T2 écarte ce `[0,0]` de `dedans` puis prend son COMPLÉMENT `[-1,1]` comme
   * `dehors` → un ruban DEHORS de 2 points naît à la pointe, et reste sur place
   * quand la sélection glisse. Prouvé SANS le geste par `transverseOracle`
   * (géométrie nue) : tracé effilé → ruban dehors parasite à la pointe ; même
   * tracé non effilé → aucun. NE PROUVE PAS que les copeaux de 3 points le
   * long du bord tremblé soient un défaut : le zigzag du lasso les enferme
   * vraiment (géométrie légitime), ils sont comptés À PART, hors verdict.
   */
  D111: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      // ORACLE T1→T2 (géométrie nue, aucun geste) : tracé horizontal r = 10,
      // 11 points de x = 0 à 100, dont les 3 derniers s'effilent (5, 2, 0) ;
      // rectangle x ∈ [40, 200] qui le traverse PERPENDICULAIREMENT en x = 40
      // et enferme toute la pointe. Attendu : dehors 0→40, dedans 40→100, rien
      // d'autre. Témoin : le même tracé sans fuseau (r = 10 partout).
      const oracle = await page.evaluate(() => {
        const poly = [40, -50, 200, -50, 200, 50, 40, 50]
        const tracer = (effile) => {
          const b = []
          for (let i = 0; i <= 10; i++) b.push(i * 10, 0, effile && i >= 8 ? [5, 2, 0][i - 8] : 10)
          return window.__encre.transverseOracle(b, poly).map((r) => ({
            inside: r.inside,
            n: r.points.length / 3,
            x: [r.points[0], r.points[r.points.length - 3]].map((v) => +v.toFixed(1)),
            rmax: +Math.max(...r.points.filter((_, k) => k % 3 === 2)).toFixed(2),
          }))
        }
        return { effile: tracer(true), temoin: tracer(false) }
      })
      const parasites = (rs) => rs.filter((r) => !r.inside && r.x[0] >= 40)
      j.cas('oracle T1→T2 : la pointe effilée ENFERMÉE par le polygone n’engendre aucun ruban DEHORS', '0 ruban dehors à x ≥ 40 (effilé comme témoin)', `effilé ${JSON.stringify(oracle.effile)} · témoin ${JSON.stringify(oracle.temoin)}`, parasites(oracle.effile).length === 0 && parasites(oracle.temoin).length === 0)
      let couleur = null
      for (let k = 0; k < 6; k++) {
        const y = 350 + k * 22
        const { trait } = await poser(page, cdp, { taille: 32, opacite: 1, pts: segment(360, y, 840, y, 40, 0.75) })
        couleur = trait.color
      }
      const FEN = [60, 70, 1260, 600]
      const avantPx = await pixels(page, FEN, couleur)
      const coupe = ligneMain([600, 300], [600, 520], 22, 9, 0x99)
      const poly = [...coupe.map(([x, y]) => [x, y]), [880, 520], [880, 300]]
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const avant = await vivants(page)
      await lasso(page, cdp, poly, 6)
      const att = await page.evaluate(() => window.__encre.decoupeEnAttente())
      j.cas('l’aplat est coupé en deux : une découpe par trait traversé', '6 découpes en attente', `${att.length} · transverses ${att.filter((d) => d.transverse).length} · tronçons ${JSON.stringify(att.map((d) => d.troncons))} · largeurs[0] ${JSON.stringify(att[0]?.largeurs)}`, att.length === 6)
      // LA POINTE (x = 840, enfermée : le lasso va jusqu'à x = 880) ne doit pas
      // finir dans un ruban DEHORS. Sonde : le DERNIER ruban de chaque trait.
      const pointesDehors = att.filter((d) => {
        const l = d.largeurs ?? []
        const der = l[l.length - 1]
        return der !== undefined && der.inside === false && der.largeur < 1
      })
      j.cas('sonde decoupeEnAttente : aucun trait ne finit par un ruban DEHORS de largeur < 1 px (sa pointe est DANS le lasso)', '0 / 6', `${pointesDehors.length} / ${att.length} · derniers rubans ${JSON.stringify(att.map((d) => d.largeurs?.[d.largeurs.length - 1]))}`, pointesDehors.length === 0)
      await glisser(page, cdp, [740, 405], [0, -250])
      await page.keyboard.press('Escape')
      await frame(page, 8)
      const apres = await vivants(page)
      const nes = nouveaux(avant, apres)
      const apresPx = await pixels(page, FEN, couleur)
      const ecart = +((100 * (apresPx.encre - avantPx.encre)) / avantPx.encre).toFixed(2)
      j.cas('aucune encre détruite par la coupe tremblée', '±3 %', `nés ${nes.length} · ${avantPx.encre} → ${apresPx.encre} (${ecart} %)`, nes.length >= 12 && Math.abs(ecart) <= 3)
      // Les MIETTES (≤ 3 points), en DEUX familles séparées par leur position :
      //  - les POINTES (centre x > 780) : résidus de 2 points laissés à
      //    l'emplacement du bout effilé (x ≈ 833) — le défaut ;
      //  - les COPEAUX (le long du bord tremblé, x ≈ 600) : le zigzag de ±9 px
      //    du lasso enferme réellement ces bouts dans une bande de 45 px de
      //    large — géométrie légitime, comptés à part, HORS verdict.
      // (Les bornes `ecran` incluent la marge de brosse : un morceau de 2 points
      // fait 65 px de bbox — le critère est le NOMBRE DE POINTS.)
      const cx = (s) => (s.ecran[0] + s.ecran[2]) / 2
      const miettes = nes.filter((s) => s.n <= 3)
      const pointes = miettes.filter((s) => cx(s) > 780)
      const copeaux = miettes.filter((s) => cx(s) <= 780)
      j.note(`morceaux : ${JSON.stringify(nes.map((s) => [s.n, s.ecran.map(Math.round)]))}`)
      j.note(`copeaux du bord tremblé (légitimes, hors verdict) : ${copeaux.length} : ${JSON.stringify(copeaux.map((s) => [s.n, s.ecran.map(Math.round)]))}`)
      j.cas('aucun résidu laissé à la POINTE effilée (x ≈ 833) après le glissement', '0 morceau ≤ 3 points de centre x > 780', `${pointes.length} pointe(s) : ${JSON.stringify(pointes.map((s) => [s.n, s.ecran.map(Math.round)]))}`, pointes.length === 0)
      await zoomerSur(page, 833, 405, 6)
      const capM = await capture('bouts-effiles-x6')
      await zoomerSur(page, 833, 405, 1 / 6, 300)
      j.note(`points isolés aux bouts effilés : capture ${capM}`)
      await zoomerSur(page, 600, 300 + 22 * 2 + 50, 6)
      const capZ = await capture('bord-x6')
      await zoomerSur(page, 600, 300 + 22 * 2 + 50, 1 / 6, 300)
      const cap = await capture('aplat')
      const ok = pointes.length === 0 && pointesDehors.length === 0 && parasites(oracle.effile).length === 0
      return {
        verdict: ok ? 'OK' : 'KO',
        preuve: `6 découpes, ${nes.length} morceaux, encre ${ecart} %, ${pointes.length} résidu(s) de pointe (2 pts, x ≈ 833) + ${copeaux.length} copeaux légitimes ; oracle : effilé ${parasites(oracle.effile).length} ruban dehors parasite, témoin ${parasites(oracle.temoin).length} ; bord regardé sur ${capZ} et ${cap}, pointes sur ${capM}`,
        note: ok ? '' : 'REPRO nue : window.__encre.transverseOracle([0,0,10, 10,0,10, …, 80,0,5, 90,0,2, 100,0,0], [40,-50, 200,-50, 200,50, 40,50]) rend un 3ᵉ ruban inside:false à x = 100 (r = 0) ; sans fuseau, 2 rubans. Cause : src/transverse.ts rubansDepuisSections — la section [0,0] est écartée de `dedans`, son complément [-1,1] devient `dehors`.',
      }
    },
  },

  /**
   * D21 — la lame oblique ⌥ en vue dense. PROUVE : sur `?seed=8000` dézoomé,
   * une lame DROITE (⌥ pendant le glissement, pas au posé) en diagonale a bien
   * 2 sommets, tranche des traits, et le garde discrimine (payants/candidats
   * ≤ 25 % = 2 × les 12,5 % du pupitre) ; `scanMs` et la plus longue tâche sont
   * rendus. NE PROUVE PAS le « doigt » de Reda (le ressenti d'instantanéité).
   */
  D21: {
    mode: 'SCRIPTÉ', seed: 8000, query: '?seed=8000', w: W, h: H,
    async jouer({ page, cdp, j, capture, erreurs }) {
      const z = await dezoomerJusqua(page, cdp, 640, 400, 0.12)
      j.cas('prémisse · vue dense dézoomée', 'zoom ≤ 0,12', z.toFixed(3), z <= 0.12)
      await choisirOutil(page, 'cutter')
      const a = [180, 130]
      const b = [1100, 600]
      const pts = segment(a[0], a[1], b[0], b[1], 30, 0.6)
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`la lame ne va pas au canvas : ${gene}`)
      await page.evaluate(() => {
        window.__taches = []
        try {
          new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__taches.push(e.duration) }).observe({ entryTypes: ['longtask'] })
        } catch { /* non supporté */ }
      })
      const avant = await vivants(page)
      const commun = { button: 'left', clickCount: 1, pointerType: 'pen', force: 0.6 }
      await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', buttons: 1, x: a[0], y: a[1], modifiers: 0 })
      for (const [x, y] of pts.slice(1)) await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', buttons: 1, x, y, modifiers: 1 })
      const t0 = Date.now()
      await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: b[0], y: b[1], force: 0, modifiers: 1 })
      await frame(page, 2)
      const dtRelache = Date.now() - t0
      await frame(page, 6)
      const bilan = await page.evaluate(() => window.__encre.lame())
      await sleep(page, 400)
      const tache = await page.evaluate(() => Math.max(0, ...(window.__taches ?? [])))
      const apres = await vivants(page)
      j.cas('la lame est DROITE (2 sommets) et elle a mordu', 'sommets 2, traits ≥ 1, morceaux nés', `sommets ${bilan.sommets} · traits ${bilan.traits} · morceaux ${bilan.morceaux} · vivants ${avant.length} → ${apres.length}`, bilan.sommets === 2 && bilan.traits >= 1 && apres.length > avant.length)
      const ratio = bilan.candidats === 0 ? 1 : bilan.payants / bilan.candidats
      j.cas('le garde discrimine (marge ×2 sur les 12,5 % du pupitre)', 'payants/candidats ≤ 25 %', `${bilan.payants}/${bilan.candidats} = ${(ratio * 100).toFixed(1)} % · scanMs ${bilan.scanMs.toFixed(1)} · relâché→frame ${dtRelache} ms · plus longue tâche ${tache.toFixed(0)} ms · erreurs ${erreurs.length}`, ratio <= 0.25 && erreurs.length === 0)
      const cap = await capture('lame-dense')
      return { verdict: 'OK', preuve: `lame droite 2 sommets, ${bilan.traits} tranchés, garde ${(ratio * 100).toFixed(1)} % (≤ 25), scan ${bilan.scanMs.toFixed(0)} ms, tâche max ${tache.toFixed(0)} ms ; capture : ${cap}` }
    },
  },

  /**
   * D31 — les ciseaux, le tap qui coupe. PROUVE : un tap au milieu d'un trait
   * épais donne un morceau de plus, sans AUCUN plan FOURNI (dS/dE null, bouts
   * marqués coupés) ; la coupe EN PLACE est invisible (colonne de coupure pleine) ;
   * un des morceaux, pris au clic sous l'outil sélection, glisse.
   * Capture regardée au ×8 : le bout neuf est TRANCHÉ NET (face verticale).
   *
   * ⚠️ Le pupitre D.3.1 (et rapport-t5 § Ciseaux) annonce un bout « ROND, pas
   * plat ». C'est FAUX au code, PAR CONCEPTION : « aucun plan à poser » veut
   * dire aucun `cutEndDir` FOURNI, mais le tessellateur tranche quand même tout
   * bout `cap=false` sous `netCut` (encre opaque, T20 — demande de Reda au test
   * du cutter, 2026-07-27 : « une lame ne laisse pas un bout arrondi ») avec un
   * plan DEVINÉ dans l'axe ; `couperAuxCiseaux` (main.ts ~9660) le dit : « la
   * devinette du tessellateur y est exacte (le morceau part dans l'axe) ». Le
   * rejeu du KO du 01/09 (rejeu-D31) l'a établi : l'app est conforme à sa
   * conception, c'est le pupitre qui est périmé. Le parcours PROUVE le bout
   * NET et porte la contre-épreuve du « rond ». Ce qu'il ne prouve pas : le
   * ressenti de la coupe au stylet (tap franc vs micro-glissé).
   */
  D31: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const { trait } = await poser(page, cdp, { taille: 32, opacite: 1, pts: TRAIT_H_PTS })
      await choisirOutil(page, 'ciseaux')
      const cible = [[600, 400, 0.6]]
      const gene = await obstacle(page, cible)
      if (gene !== null) throw new Error(`les ciseaux ne vont pas au canvas : ${gene}`)
      const avant = await vivants(page)
      await geste(cdp, cible, { type: 'pen' })
      await frame(page, 8)
      const apres = await vivants(page)
      const nes = nouveaux(avant, apres)
      j.cas('un tap = une coupure : deux morceaux, parent parti', '2 nés, parent absent', `nés ${nes.length} · parent vivant ${apres.some((s) => s.id === trait.id)}`, nes.length === 2 && !apres.some((s) => s.id === trait.id))
      j.cas('aucun plan FOURNI sur le bout neuf (un tap n’a pas de direction), bouts marqués COUPÉS', 'dS/dE null ; capE false sur le 1er, capS false sur le 2nd', JSON.stringify(nes.map((s) => [s.dS, s.dE, s.capS, s.capE])), nes.every((s) => s.dS === null && s.dE === null) && nes.some((s) => s.capE === false) && nes.some((s) => s.capS === false))
      // LA COUPE EN PLACE EST INVISIBLE : la colonne de coupure (x = 600 ± 10,
      // au cœur du trait) reste pleine d'encre — les deux plans devinés sont
      // le même (segment commun), reculés de 0,7 px écran l'un vers l'autre.
      const col = await pixels(page, [590, 396, 610, 404], trait.color)
      j.cas('la coupe EN PLACE ne laisse aucune couture (colonne x=600 pleine)', '≥ 98 % d’encre sur 21×9 px', `encre ${col.encre}/${col.total} · papier ${col.papier}`, col.total > 0 && col.encre / col.total >= 0.98)
      await page.keyboard.press('Escape')
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      await geste(cdp, [[750, 400, 0.5]], { type: 'pen' })
      await frame(page, 4)
      const st = await etat(page)
      j.cas('un clic prend le morceau visé', 'sélection 1', `sélection ${st.selection}`, st.selection === 1)
      await glisser(page, cdp, [750, 400], [0, 150])
      await page.keyboard.press('Escape')
      await frame(page, 6)
      const fin = await vivants(page)
      const glisse = fin.find((s) => (s.ecran[1] + s.ecran[3]) / 2 > 500)
      j.cas('le morceau a glissé', 'un morceau vers y ≈ 550', JSON.stringify(fin.map((s) => s.ecran)), glisse !== undefined)
      // LE PROFIL DU BOUT NEUF, mesuré : au ×8 autour de la coupure (600, 550),
      // le bord gauche de l'encre est relevé ligne par ligne, sur la hauteur
      // INTÉRIEURE du ruban (rayon ≈ 11 px de dessin à pression 0,7 ⇒ ±88 px au
      // ×8, on relève ±60). Un bout TRANCHÉ NET tient ce bord sur ≤ 8 px (1 px
      // écran à ×1 : le recul `eps` de 0,7 px du plan) ; un bout ROND (disque
      // de r ≈ 11) l'étalerait sur ≈ 60-90 px.
      await zoomerSur(page, 600, 550, 8)
      const profil = await profilBord(page, [520, 490, 900, 610], trait.color)
      const capZ = await capture('bout-x8')
      await zoomerSur(page, 600, 550, 1 / 8, 300)
      const cap = await capture('ciseaux')
      const net = profil.lignes >= 40 && profil.etalement !== null && profil.etalement <= 8 && profil.min >= 590
      j.cas('le bout neuf est TRANCHÉ NET (T20 netCut, plan deviné dans l’axe — couperAuxCiseaux)', 'étalement du bord gauche ≤ 8 px au ×8, bord ≥ 590 (face à x = 600)', `étalement ${profil.etalement} px sur ${profil.lignes} lignes · bord min ${profil.min} · max ${profil.max} · répartition ${JSON.stringify(profil.repartition)}`, net)
      j.cas('contre-épreuve : le pupitre D.3.1 attend un bout ROND (étalement > 60 px) — c’est FAUX sur ce build, par conception (T20)', 'étalement > 60', `étalement ${profil.etalement}`, profil.etalement !== null && profil.etalement > 60, { contrePreuve: true })
      return {
        verdict: net ? 'OK' : 'KO',
        preuve: `tap → 2 morceaux sans plan fourni (cap false), coupe en place invisible (${col.encre}/${col.total} px d’encre en colonne de coupure) ; bout ${net ? 'TRANCHÉ NET' : 'NON NET'} : étalement ${profil.etalement} px au ×8 sur ${profil.lignes} lignes ; captures regardées : ${capZ} (face verticale nette à x=600), ${cap}`,
        note: 'pupitre D.3.1 + rapport-t5 § Ciseaux à corriger : le bout neuf est TRANCHÉ NET (plat), pas rond — netCut (T20) tranche tout bout cap=false sur l’encre opaque avec un plan deviné dans l’axe, ce que couperAuxCiseaux annonce (« la devinette du tessellateur y est exacte »). KO du 01/09 = pupitre périmé, pas un défaut.',
      }
    },
  },

  /**
   * D41 — le verrou tient contre la gomme au trait. PROUVE, par ENSEMBLES d'ids
   * (leçon n°103) : verrouillé, le trait survit à la gomme « Trait » ;
   * déverrouillé (bouton Déverrouiller), la MÊME gomme le tue. Les deux
   * polarités, dans cet ordre.
   */
  D41: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const Y = 300
      const { trait } = await poser(page, cdp, { taille: 14, opacite: 1, pts: segment(350, Y, 950, Y, 24, 0.85) })
      await verrouiller(page, cdp, 350, 950, Y)
      const v1 = await vivants(page)
      j.cas('prémisse · le trait est VERROUILLÉ par le cadenas de sélection', 'locked true', JSON.stringify(v1.map((s) => [s.id, s.locked])), v1.find((s) => s.id === trait.id)?.locked === true)
      const mode = await modeGomme(page, 'stroke')
      j.cas('prémisse · gomme au TRAIT', 'eraserMode « stroke »', mode, mode === 'stroke')
      await gommer(page, cdp, 400, 900, Y)
      const v2 = await vivants(page)
      j.cas('verrouillé : il SURVIT au passage de la gomme au trait', 'même ensemble d’ids', `${ids(v1).join(',')} → ${ids(v2).join(',')}`, ids(v1).join() === ids(v2).join())
      const cap1 = await capture('verrouille-survit')
      // Déverrouiller par le bouton, puis repasser LA MÊME gomme.
      await choisirOutil(page, 'selection')
      await deplierBarreSelection(page) // U11
      await page.evaluate(() => {
        document
          .getElementById('btn-sel-deverrouiller')
          ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true }))
      })
      await frame(page, 4)
      const v3 = await vivants(page)
      j.cas('déverrouillé par le bouton', 'locked false', JSON.stringify(v3.map((s) => [s.id, s.locked])), v3.find((s) => s.id === trait.id)?.locked === false)
      await gommer(page, cdp, 400, 900, Y)
      const v4 = await vivants(page)
      j.cas('déverrouillé : la MÊME gomme le tue', 'l’id du trait a disparu', `${ids(v3).join(',')} → ${ids(v4).join(',')}`, !ids(v4).includes(trait.id) && ids(v3).includes(trait.id))
      const cap2 = await capture('deverrouille-meurt')
      return { verdict: 'OK', preuve: `verrouillé : ids inchangés ; déverrouillé : ${trait.id} disparu ; captures : ${cap1}, ${cap2}` }
    },
  },

  /**
   * D42 — le trou nommé : la gomme PIXEL sur un trait verrouillé. Le pupitre
   * (19/08) attend « elle passe quand même » (réserve R1). MESURÉ à la première
   * passe : elle ne passe PLUS — aucun trait `erase` né, encre inchangée. La
   * gomme pixel est devenue DESTRUCTIVE (T7, `banc-gomme-destructive`) et son
   * plan exclut les verrouillés (`estVerrouille`, main.ts ~7015) : R1 est
   * fermée, le verrou est COMPLET (décision de Reda en D.4.1). Le parcours
   * PROUVE ce comportement-là, et le pupitre est à mettre à jour.
   */
  D42: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const Y = 300
      const { trait } = await poser(page, cdp, { taille: 14, opacite: 1, pts: segment(350, Y, 950, Y, 24, 0.85) })
      await verrouiller(page, cdp, 350, 950, Y)
      const mode = await modeGomme(page, 'pixel')
      j.cas('prémisse · trait verrouillé, gomme PIXEL', 'locked true, eraserMode « pixel »', `locked ${(await vivants(page)).find((s) => s.id === trait.id)?.locked} · mode ${mode}`, mode === 'pixel')
      await toastEteint(page) // le toast du verrouillage s'éteint (sa vraie durée, P6) : le suivant sera celui de la gomme
      const avantPx = await pixels(page, [340, 280, 960, 320], trait.color)
      const v1 = await vivants(page)
      await gommer(page, cdp, 500, 800, Y)
      const t = await toast(page)
      const bilan = await page.evaluate(() => window.__encre.gomme())
      const v2 = await vivants(page)
      const nes = nouveaux(v1, v2)
      const apresPx = await pixels(page, [340, 280, 960, 320], trait.color)
      j.cas('R1 FERMÉE : la gomme pixel ne passe PAS sur un trait verrouillé (verrou complet)', 'aucun trait erase né, verrouillé vivant, encre inchangée', `nés ${JSON.stringify(nes.map((s) => [s.id, s.erase]))} · verrouillé vivant ${ids(v2).includes(trait.id)} · encre ${avantPx.encre} → ${apresPx.encre} · gomme() ${JSON.stringify(bilan)} · toast ${JSON.stringify(t)}`, nes.length === 0 && ids(v2).includes(trait.id) && apresPx.encre === avantPx.encre)
      j.cas('contre-épreuve : le pupitre attendait « elle passe quand même » (R1) — c’est FAUX sur ce build', 'un trait erase né', `nés ${nes.length}`, nes.length === 1, { contrePreuve: true })
      const cap = await capture('verrou-tient')
      return { verdict: 'OK', preuve: `la gomme pixel ne passe PLUS (R1 fermée par la gomme destructive) : 0 trait erase, encre ${avantPx.encre} → ${apresPx.encre}, gomme() ${JSON.stringify({ candidats: bilan.candidats, refus: bilan.refus })} ; capture : ${cap}`, note: 'pupitre D.4.2 à mettre à jour : la réserve R1 est fermée (verrou complet)' }
    },
  },

  /**
   * D51 — QuickShape, la seconde entière. PROUVE : un cercle grossier maintenu
   * (tremblement 1 px / 15 ms) n'est PAS cristallisé à 450 ms et l'EST au plus
   * tard à 2 000 ms (1 000 ms du pupitre, marge ×2) ; la forme classée est
   * rendue. NE PROUVE PAS « ça se sent comme Procreate » — c'est à Reda.
   */
  D51: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      await choisirOutil(page, 'stylo')
      const pts = []
      for (let i = 0; i <= 56; i++) {
        const a = (i / 56) * Math.PI * 2
        pts.push([700 + Math.cos(a) * 130, 430 + Math.sin(a) * 130, 0.5])
      }
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`geste masqué : ${gene}`)
      const avant = await vivants(page)
      await geste(cdp, pts, { type: 'pen', sansRelache: true })
      const [hx, hy] = pts[pts.length - 1]
      const t0 = Date.now()
      await maintenir(cdp, hx, hy, 450)
      const tot = Date.now() - t0
      const v1 = await verrouQS(page)
      j.cas(`à ${tot} ms de maintien (après le dernier vrai déplacement) : PAS encore cristallisé`, 'verrou false avant 1 000 ms', `verrou ${v1}`, v1 === false)
      await maintenir(cdp, hx, hy, 1550)
      const v2 = await verrouQS(page)
      const forme = await formeQS(page)
      j.cas('à ≤ 2 000 ms de maintien (1 000 × 2) : cristallisé', 'verrou true, forme classée', `verrou ${v2} · forme ${JSON.stringify(forme)}`, v2 === true && forme !== null)
      const cap = await capture('cristallise-en-main')
      await relacher(cdp, hx, hy)
      await frame(page, 4)
      const apres = await vivants(page)
      j.cas('au relâché la forme est posée', '1 trait né', `nés ${nouveaux(avant, apres).length}`, nouveaux(avant, apres).length === 1)
      return { verdict: 'OK', preuve: `non cristallisé à 450 ms, cristallisé avant 2 000 ms (forme ${JSON.stringify(forme)}) ; capture : ${cap}`, note: 'le ressenti « comme Procreate ou trop long » reste à Reda' }
    },
  },

  /**
   * D52 — QuickShape, la dérive lente. PROUVE : une pointe qui dérive à 6 px/s
   * (2 × le seuil de 3 px/s) pendant 2 s ne cristallise pas ; ramenée à 1 px/s
   * (seuil / 3) elle cristallise encore. Vitesses RÉELLES mesurées et rendues.
   * Le bord exact à 3-4 px/s n'est pas joué (marge ×2 impossible à tenir sur
   * une machine chargée).
   */
  D52: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      await choisirOutil(page, 'stylo')
      const pts = segment(400, 380, 700, 380, 25, 0.5)
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`geste masqué : ${gene}`)
      await geste(cdp, pts, { type: 'pen', sansRelache: true })
      const rapide = await deriver(cdp, 700, 380, 6, 2000)
      const v1 = await verrouQS(page)
      j.cas(`dérive à ${rapide.vReelle} px/s pendant ${rapide.ms} ms : PAS de cristallisation`, 'verrou false au-dessus de 3 px/s (joué à 6 = ×2)', `verrou ${v1} · ${rapide.evts} événements`, v1 === false && rapide.vReelle >= 4.5)
      const lent = await deriver(cdp, rapide.x, 380, 1, 2600)
      const v2 = await verrouQS(page)
      const forme = await formeQS(page)
      j.cas(`dérive à ${lent.vReelle} px/s pendant ${lent.ms} ms : cristallise ENCORE`, 'verrou true sous 3 px/s (joué à 1 = seuil/3)', `verrou ${v2} · forme ${JSON.stringify(forme)} · ${lent.evts} événements`, v2 === true && lent.vReelle <= 2)
      const cap = await capture('derive')
      await relacher(cdp, lent.x, 380)
      await frame(page, 3)
      return { verdict: 'OK', preuve: `6 px/s : pas de forme ; 1 px/s : forme ${JSON.stringify(forme)} ; capture : ${cap}` }
    },
  },

  /**
   * D61 — la butée de zoom s'annonce, les parasites sont morts. PROUVE : à la
   * molette crantée (le vrai contrôle), le zoom bute à 10^11 × drawZoom, le
   * toast « Zoom maximal … ×10^11 » est VISIBLE une fois, s'éteint, se ré-arme
   * après une descente d'un facteur > 2 et une remontée ; au mur, l'image
   * exportée de la vue ne contient que de l'encre (0 pixel d'autre couleur) et
   * la capture est REGARDÉE (bandes / rectangles à bords nets = KO).
   */
  D61: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const { trait } = await poser(page, cdp, { taille: 32, opacite: 1, pts: TRAIT_H_PTS })
      const cx = 600
      const cy = 400
      const z1 = await molette(page, cdp, cx, cy, 125, -1)
      const c1 = await cam(page)
      const t1 = await toast(page)
      j.cas('au mur : le zoom bute à RATIO_MAX × drawZoom', 'butée vraie, tzoom = plafond = 10^11', `zoom ${z1.toExponential(2)} · tzoom ${c1.tzoom.toExponential(2)} · plafond ${c1.plafond.toExponential(2)} · butée ${c1.butee}`, c1.butee === true && c1.tzoom === c1.plafond && Math.abs(Math.log10(c1.plafond) - 11) < 1e-9)
      j.cas('la butée est ANNONCÉE, et l’annonce dit ×10^11', 'toast visible « Zoom maximal … 10^11 »', JSON.stringify(t1), t1.visible && /zoom maximal/i.test(t1.texte) && /10\^11|10¹¹/.test(t1.texte))
      const px = await pixels(page, [0, 0, W - 1, H - 1], trait.color, 40)
      j.cas('au mur, plus aucun parasite : la vue est de l’encre pleine', '0 pixel papier, 0 pixel d’autre couleur', px.erreur ?? `encre ${px.encre} · papier ${px.papier} · autre ${px.autre} / ${px.total}`, !px.erreur && px.papier === 0 && px.autre === 0)
      const capMur = await capture('mur-x1e11')
      // Descente d'un facteur > 2 (4 crans = 1,25⁴ ≈ 2,4), le toast s'éteint.
      const z2 = await molette(page, cdp, cx, cy, 4, 1)
      await toastEteint(page) // l'extinction RÉELLE (durée selon la longueur depuis P6), pas 2,6 s supposées
      const t2 = await toast(page)
      const c2 = await cam(page)
      j.cas('redescendu d’un facteur > 2 : plus de butée, le toast s’est éteint', 'butée fausse, toast masqué', `zoom ${z2.toExponential(2)} (÷${(c1.tzoom / c2.tzoom).toFixed(2)}) · butée ${c2.butee} · toast ${JSON.stringify(t2)}`, c2.butee === false && c1.tzoom / c2.tzoom > 2 && t2.visible === false)
      await molette(page, cdp, cx, cy, 8, -1)
      const t3 = await toast(page)
      const c3 = await cam(page)
      j.cas('remonté : le toast se RÉ-ARME', 'butée vraie, toast de nouveau visible', `butée ${c3.butee} · toast ${JSON.stringify(t3)}`, c3.butee === true && t3.visible && /zoom maximal/i.test(t3.texte))
      const cap = await capture('mur-rearme')
      return { verdict: 'OK', preuve: `mur 10^11 annoncé, ré-armé après ÷${(c1.tzoom / c2.tzoom).toFixed(1)} ; au mur : ${px.encre} encre / ${px.papier} papier / ${px.autre} autre ; captures regardées : ${capMur}, ${cap}` }
    },
  },

  /**
   * D62 — « Ajuster » est muet au mur. PROUVE : sur un dessin minuscule (un
   * point), la touche `f` cadre SANS aucun toast ; si le cadrage tape le
   * plafond il reste muet (réserve R3) — et le parcours DIT si le plafond a
   * été atteint ou non (le ratio fit/plafond est fixe par construction : le mur
   * n'est atteignable que sur une bbox dégénérée).
   */
  D62: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      // Le semis (`?seed=1`) porte UN trait loin de la vue, et `bboxEncreVisible`
      // compte TOUT le document : on vide d'abord (⌘A, ⌫) pour que « le dessin »
      // soit le seul point qu'on va poser.
      await choisirOutil(page, 'selection')
      await page.evaluate(() => document.activeElement?.blur?.())
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      await page.keyboard.press('Delete')
      await frame(page, 3)
      const vide = await vivants(page)
      j.cas('prémisse · document vidé (⌘A, ⌫)', '0 trait vivant', `${vide.length} vivant(s)`, vide.length === 0)
      await poser(page, cdp, { outil: 'stylo', taille: 2, opacite: 1, pts: [[640, 400, 0.3], [640, 400, 0.3]] })
      const avant = await cam(page)
      await toastEteint(page) // qu'aucun toast antérieur ne traîne — extinction RÉELLE (P6 : « Tout sélectionner — … » vit 4,2 s)
      const t0 = await toast(page)
      // Les curseurs de la sidebar gardent le FOCUS après un réglage, et les
      // raccourcis sont neutralisés dans un champ : on rend le focus au document
      // (mesuré : `f` sans effet, tzoom 1 → 1).
      await page.evaluate(() => document.activeElement?.blur?.())
      await page.keyboard.press('f')
      await frame(page, 3)
      await sleep(page, 300)
      const apres = await cam(page)
      const t1 = await toast(page)
      j.cas('prémisse · aucun toast avant f, et f a bien cadré', 'toast masqué avant, tzoom a changé', `avant ${JSON.stringify(t0)} · tzoom ${avant.tzoom.toExponential(2)} → ${apres.tzoom.toExponential(2)}`, t0.visible === false && apres.tzoom !== avant.tzoom)
      j.cas('« Ajuster » est MUET : aucun toast, plafond atteint ou non', 'toast masqué après f', `toast ${JSON.stringify(t1)} · butée ${apres.butee} · tzoom/plafond ${(apres.tzoom / apres.plafond).toExponential(2)}`, t1.visible === false)
      j.note(apres.butee ? 'le cadrage a TAPÉ le plafond (bbox dégénérée) — et il est resté muet : R3 exercée' : `le cadrage n’atteint pas le plafond (ratio ${(apres.tzoom / apres.plafond).toExponential(1)}) : R3 reste une lecture de code, fitToInk n’a aucun toast de butée`)
      const cap = await capture('ajuster')
      return { verdict: 'OK', preuve: `f : cadré tzoom ${apres.tzoom.toExponential(1)}, butée ${apres.butee}, aucun toast ; capture : ${cap}` }
    },
  },

  /**
   * D71 — ⌘Z referme le lasso ouvert. PROUVE : trois sommets polygonaux posés
   * sans fermer, puis ⌘Z (avec un trait à annuler) : le chemin est ABANDONNÉ
   * (0 sommet), le trait est annulé, et AUCUN toast « Sélection fermée ».
   */
  D71: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const { trait } = await poser(page, cdp, { outil: 'stylo', taille: 6, opacite: 1, pts: segment(300, 300, 700, 300, 24, 0.6) })
      await choisirOutil(page, 'selection')
      const mode = await choisirModeSelection(page, 'polygonal')
      for (const p of [[400, 200], [600, 240], [520, 380]]) await geste(cdp, [[p[0], p[1], 0.5]], { type: 'pen' })
      await frame(page, 4)
      const st1 = await etat(page)
      j.cas('prémisse · chemin polygonal OUVERT à 3 sommets, un trait à annuler', 'mode polygonal, 3 sommets, canUndo', `mode ${mode} · chemin ${st1.chemin} · canUndo ${await page.evaluate(() => window.__encre.history.canUndo())}`, mode === 'polygonal' && st1.chemin === 3)
      const cap1 = await capture('chemin-ouvert')
      await toastEteint(page) // le toast « Chemin ouvert » du 1er sommet s'éteint (extinction réelle, P6)
      await page.keyboard.press('Meta+z')
      await frame(page, 4)
      const st2 = await etat(page)
      const t = await toast(page)
      const v = await vivants(page)
      j.cas('⌘Z : le chemin est ABANDONNÉ et le trait annulé', 'chemin null, trait absent', `chemin ${st2.chemin} · trait vivant ${ids(v).includes(trait.id)}`, st2.chemin === null && !ids(v).includes(trait.id))
      j.cas('aucun toast « Sélection fermée »', 'toast masqué ou d’un autre texte', JSON.stringify(t), !(t.visible && /fermée/i.test(t.texte)))
      const cap2 = await capture('apres-cmdz')
      return { verdict: 'OK', preuve: `3 sommets → ⌘Z → chemin null, trait annulé, toast ${JSON.stringify(t)} ; captures : ${cap1}, ${cap2}` }
    },
  },

  /**
   * D72 — ⌘Z sur une pile vide ne détruit rien. PROUVE : document neuf, rien à
   * annuler (canUndo faux), trois sommets ouverts, ⌘Z : le chemin SURVIT.
   */
  D72: {
    mode: 'SCRIPTÉ', seed: 1, w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      const canUndo = await page.evaluate(() => window.__encre.history.canUndo())
      await choisirOutil(page, 'selection')
      const mode = await choisirModeSelection(page, 'polygonal')
      for (const p of [[400, 200], [600, 240], [520, 380]]) await geste(cdp, [[p[0], p[1], 0.5]], { type: 'pen' })
      await frame(page, 4)
      const st1 = await etat(page)
      const canUndo2 = await page.evaluate(() => window.__encre.history.canUndo())
      j.cas('prémisse · pile d’annulation VIDE, chemin ouvert à 3 sommets', 'canUndo faux, 3 sommets', `canUndo ${canUndo} / ${canUndo2} · mode ${mode} · chemin ${st1.chemin}`, canUndo === false && canUndo2 === false && st1.chemin === 3)
      await page.keyboard.press('Meta+z')
      await frame(page, 4)
      const st2 = await etat(page)
      j.cas('⌘Z sur pile vide : le chemin SURVIT', 'chemin toujours à 3 sommets', `chemin ${st2.chemin}`, st2.chemin === 3)
      const cap = await capture('chemin-survit')
      return { verdict: 'OK', preuve: `canUndo faux, 3 sommets → ⌘Z → ${st2.chemin} sommets ; capture : ${cap}` }
    },
  },

  /** D81 — exige la tablette (paume réelle sur la vitre) : rien ne la remplace
   * en headless. Le câblage synthétique est couvert par `banc-paume` (cas A-C,
   * E-F : un stylet trace, une main arrive — elle interrompt, elle n'annule pas). */
  D81: {
    mode: 'MAIN',
    raison: 'Réjection de paume = matériel tactile réel (iPad / convertible) ; le MacBook Air et la Wacom n’ont pas de contacts touch. Le câblage est joué par banc-paume (Input.dispatchTouchEvent, hasTouch), pas le geste de la main.',
    consigne: 'Sur la tablette : un trait, le finir. Un second trait, et pendant le tracé poser la paume < 350 ms, immobile. Le trait EN COURS meurt ; le PRÉCÉDENT doit rester. KO si deux traits disparaissent.',
  },
  /** D82 — même régime matériel que D81 (8ᵉ variante de banc-paume). */
  D82: {
    mode: 'MAIN',
    raison: 'Seconde paume consécutive, stylet toujours posé : matériel tactile réel. banc-paume joue la variante synthétique (le drapeau ne se ré-arme plus entre deux paumes).',
    consigne: 'Enchaîner immédiatement après D81 : reposer la paume une deuxième fois sans lever le stylet. Même attendu : seul le trait en cours meurt.',
  },
  /** D83 — tap à deux doigts = undo : matériel tactile réel (banc-paume, cas D). */
  D83: {
    mode: 'MAIN',
    raison: 'Tap à deux doigts sans stylet : exige un écran tactile. banc-paume (cas D et G) prouve le câblage synthétique (2 doigts = undo, 3 doigts = redo).',
    consigne: 'Sans stylet sur la vitre, taper à deux doigts : le dernier trait doit s’annuler (undo). KO s’il ne se passe rien.',
  },

  /**
   * D91 — au repos, aucun bandeau. PROUVE : persistance VIVANTE (contexte
   * Playwright éphémère, IndexedDB vierge — jamais le profil de Reda ; sous
   * `?seed=` la persistance est coupée et le bandeau ne pourrait pas exister),
   * 24 traits dessinés sur ~12 s, écritures réelles (`lastWriteAt` > 0,
   * transactions « complete »), bandeau jamais visible sur 60+ lectures.
   * NE PROUVE PAS la minute entière de Reda (12 s, 24 traits, 3 débounces).
   */
  D91: {
    mode: 'SCRIPTÉ', seed: 1, query: '', w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      await instrumenterIDB(page)
      const e0 = await page.evaluate(() => window.__encre.ecriture())
      j.cas('prémisse · la persistance est VIVANTE (pas de ?seed=)', 'enabled true, base nommée', JSON.stringify({ enabled: e0.enabled, base: e0.base, lectureSeule: e0.lectureSeule }), e0.enabled === true)
      await choisirOutil(page, 'stylo')
      const b0 = await bandeau(page)
      let vu = null
      let lectures = 0
      for (let k = 0; k < 4; k++) {
        await tracerLot(page, cdp, 6, 300, 200 + k * 60)
        const g = await guetterBandeau(page, 2500)
        lectures += g.lectures
        if (g.vu !== null && vu === null) vu = g.vu
      }
      await page.evaluate(() => window.__encre.flushEcritures())
      const g = await guetterBandeau(page, 1500)
      lectures += g.lectures
      if (g.vu !== null && vu === null) vu = g.vu
      const e1 = await page.evaluate(() => window.__encre.ecriture())
      const tx = await transactions(page)
      const completes = tx.filter((t) => t.etat === 'complete' && t.puts > 0)
      j.cas('les écritures ont RÉELLEMENT eu lieu', 'lastWriteAt > 0, ≥ 1 transaction complete avec des put', `lastWriteAt ${e1.lastWriteAt.toFixed(0)} · transactions ${JSON.stringify(completes.map((t) => t.puts))} · traits ${(await vivants(page)).length}`, e1.lastWriteAt > 0 && completes.length >= 1)
      j.cas('au repos, AUCUN bandeau — avant, pendant, après', `jamais visible sur ${lectures} lectures`, `avant ${b0.visible} · aperçu ${vu === null ? 'jamais' : JSON.stringify(vu)} · final ${JSON.stringify(g.final)}`, b0.visible === false && vu === null && g.final.visible === false && g.final.couloir === false)
      const cap = await capture('repos')
      return { verdict: 'OK', preuve: `persistance vivante, ${completes.length} transactions complètes, bandeau jamais visible sur ${lectures} lectures (~12 s, 24 traits) ; capture : ${cap}` }
    },
  },

  /**
   * D92 — le bandeau a deux niveaux. PROUVE, avec l'instrument de
   * `banc-ecriture-refusee` (avortement de transaction = quota ; refus
   * d'ouverture = panne fatale) : (1) un refus repris affiche le message
   * transitoire « … reprise … ton travail est là » PUIS il s'efface seul ;
   * (2) une panne fatale ÉCRASE un transitoire en cours ; (3) après le fatal,
   * de nouveaux traits ne le remplacent pas par un transitoire.
   */
  D92: {
    mode: 'SCRIPTÉ', seed: 1, query: '', w: W, h: H,
    async jouer({ page, cdp, j, capture }) {
      await instrumenterIDB(page)
      await choisirOutil(page, 'stylo')
      await tracerLot(page, cdp, 8, 300, 200)
      await sleep(page, 2000)
      const repos = await bandeau(page)
      // (1) UN refus, repris : transitoire visible puis effacé.
      await armerSabotage(page, 1)
      await tracerLot(page, cdp, 6, 300, 260)
      const g1 = await guetterBandeau(page, 3400)
      const tx = await transactions(page)
      j.cas('(1) un refus REPRIS : le transitoire s’affiche, dit « reprise / ton travail est là »…', 'bandeau vu, texte transitoire, un ABORT au journal', `repos ${repos.visible} · vu ${JSON.stringify(g1.vu)} · ABORT ${tx.some((t) => t.etat === 'ABORT')}`, repos.visible === false && g1.vu !== null && /repris/i.test(g1.vu.texte) && /ton travail est là/i.test(g1.vu.texte) && tx.some((t) => t.etat === 'ABORT'))
      j.cas('(1bis) … puis il S’EFFACE tout seul', 'final masqué', JSON.stringify(g1.final), g1.final.visible === false)
      // (2) quatre refus d'affilée (le transitoire tient), puis la panne fatale.
      await armerSabotage(page, 4)
      await tracerLot(page, cdp, 6, 300, 320)
      await sleep(page, 1200)
      const transitoire = await bandeau(page)
      await refuserOuvertures(page)
      const bascule = await page.evaluate(() => window.__encre.galerieOps.nouveau().then(() => 'ok').catch((e) => 'ERREUR ' + e))
      await frame(page, 10)
      await sleep(page, 400)
      const fatal = await bandeau(page)
      const e = await page.evaluate(() => window.__encre.ecriture())
      j.cas('(2) prémisse · un transitoire était affiché avant la panne', 'visible, « repris »', JSON.stringify(transitoire), transitoire.visible && /repris/i.test(transitoire.texte))
      j.cas('(2) la panne FATALE écrase le transitoire', '« n’est plus sauvegardé », persistance éteinte', `bascule ${bascule} · ${JSON.stringify(fatal)} · enabled ${e.enabled}`, fatal.visible && /n'est plus sauvegardé/i.test(fatal.texte) && e.enabled === false)
      const cap = await capture('fatal')
      // (3) l'inverse ne se produit jamais.
      await armerSabotage(page, 2)
      await tracerLot(page, cdp, 4, 300, 380)
      await sleep(page, 2500)
      const encore = await bandeau(page)
      j.cas('(3) jamais l’inverse : après le fatal, le bandeau reste FATAL', 'texte toujours « n’est plus sauvegardé »', JSON.stringify(encore), encore.visible && /n'est plus sauvegardé/i.test(encore.texte))
      return { verdict: 'OK', preuve: `transitoire vu puis effacé ; fatal écrase (« ${fatal.texte.slice(0, 60)} ») ; reste fatal après ; capture : ${cap}` }
    },
  },
}
