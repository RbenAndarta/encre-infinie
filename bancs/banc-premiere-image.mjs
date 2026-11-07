/**
 * BANC DE LA PREMIÈRE IMAGE — l'encre SOUS LA POINTE dès la première image d'un
 * trait (critère n°2 du produit fini, feuille de route § P1).
 *
 * LE CONSTAT : au début d'un trait EFFILÉ, environ quatre images passent sans
 * encre sous la pointe (la main a bougé, l'écran est encore blanc) — le fuseau
 * de départ part d'un rayon nul, et le ruban vif ne montre rien tant que la
 * rampe n'a pas atteint un pixel.
 *
 * CE QU'IL MESURE, DANS LE MOTEUR, FRAME PAR FRAME DEPUIS LE POSÉ : le geste est
 * rejoué par CDP comme une main (stylet à 240 Hz : 4 échantillons par image à
 * 60 Hz d'écran ; souris à 60 Hz : 1 par image), horodaté à sa cadence ; après
 * le posé puis après chaque paquet d'échantillons, UNE image est rendue et l'on
 * compte les pixels d'ENCRE dans un carré centré sur la POINTE courante (demi-
 * côté = max(10 px, taille de la brosse)). Encre = luminance sous celle du
 * papier de plus de 40. Image n° 0 = la première image après le posé.
 *
 * LA GRILLE : les onze brosses à fuseau de départ (+ le Stylo technique, sans
 * fuseau, témoin) × entrée {stylet pression 0,3 ; stylet 0,7 ; souris} × vitesse
 * {300 ; 1 500 px/s}. Pour chaque cas : la PREMIÈRE image encrée sous la pointe
 * et la série des comptes (12 images).
 *
 * VERDICT (la cible de P1) : encre sous la pointe dès l'IMAGE 0 (le posé seul).
 * Mesuré sur 4da83ae : image 1 au stylet et image 3 à la souris pour les cinq
 * brosses à pointe de fuseau nulle (Stylo, Pinceau, Plume d'encrage, Plume
 * calligraphique, Pinceau souple) ; image 0 pour celles à pointe non nulle.
 *
 * ET SANS RIEN CASSER, sur le même geste (masques de la zone du trait entier,
 * à chaque image puis après le relâché) :
 *  - aucune ENCRE FANTÔME : rien de ce qu'une image a montré n'est absent du
 *    trait posé (à 1 px près, l'antialiasing) ;
 *  - VIF ≡ POSÉ : la dernière image et le trait posé ne diffèrent que d'un
 *    liseré ;
 *  - le départ reste EFFILÉ une fois posé : la colonne du point de pose ne
 *    s'épaissit pas de plus de 4 px contre l'ARBRE D'AVANT (`ENCRE_URL_TEMOIN`,
 *    le même geste rejoué) — la goutte du plancher (cf. `DEPART_PLUS`). Un critère
 *    absolu ne tient pas : le Feutre, au fuseau raide et à pointe 0,2, a un
 *    départ à 75 % du corps sur l'arbre d'avant aussi.
 *
 * CONTRE-PREUVE (`ENCRE_URL_TEMOIN`) : le premier cas où l'arbre d'avant n'avait
 * pas d'encre à l'image 0, jugé par le même verdict — il doit tomber. Sans
 * témoin, départ et contre-preuve sont déclarés NON JOUÉS.
 *
 * ⚠️ `?seed=1` : persistance coupée, le document de Reda n'est jamais touché.
 * Usage : ENCRE_URL=http://localhost:PORT node bancs/banc-premiere-image.mjs
 *         (`PREMIERE_BROSSES=Stylo (p),Pinceau (b)` pour un sous-ensemble)
 */

import { frame, jouer, outilCourant, ouvrir, refermerApresTuile, taperCarte } from './harnais.mjs'
import { recharger } from './pilote.mjs'

const W = 1280
const H = 800
const X0 = 300
const Y0 = 400
const IMAGES = 12
/** Seuil de luminance sous le papier pour qu'un pixel compte comme de l'encre. */
const SEUIL_LUM = 40
/** Image la plus tardive tolérée pour la première encre sous la pointe. */
const IMAGE_MAX = 0
/** Encre FANTÔME tolérée (px montrés par une image, absents du posé à 1 px près). */
const FANTOME_MAX = 2
/** Écart toléré entre la dernière image du ruban vif et le posé (px, à 1 px près). */
const SAUT_MAX = 4
/**
 * Un départ qui reste EFFILÉ : la colonne du point de pose ne s'épaissit pas de
 * plus de `DEPART_PLUS` px contre l'arbre d'avant. Le plancher fait partir la
 * rampe d'une goutte de rayon `m` (0,75) ; la borne `r ≤ r₀ + s` la laisse
 * alors border le point de pose sur `2·√(m² + 2·m·s)` au lieu de `2·√(2·r₀·s)`.
 * Mesuré (72 cas, contre 4da83ae) : +2 px le plus souvent, +4 au pire (Pinceau
 * souple 20 appuyé, 10 px contre 6 sur un corps de 20). C'est le PRIX de la
 * rampe concave (sans crans, `banc:harmonie` A38-1a 6 contre 18) — arbitrage à
 * soumettre à Reda ; le seuil attrape tout élargissement au-delà de ce dessin.
 */
const DEPART_PLUS = 4

const BROSSES = [
  'Stylo (p)', 'Pinceau (b)', 'Crayon sec', 'Crayon gras', 'Fusain', 'Stylo bille',
  "Plume d'encrage", 'Plume calligraphique', 'Feutre à pointe souple', 'Pinceau souple', 'Pinceau sec',
  // Témoin : sans fuseau de départ.
  'Stylo technique (t)',
]
const ENTREES = [
  { nom: 'stylet 0,3', type: 'pen', pression: 0.3, hz: 240 },
  { nom: 'stylet 0,7', type: 'pen', pression: 0.7, hz: 240 },
  { nom: 'souris', type: 'mouse', pression: 0.5, hz: 60 },
]
const VITESSES = [300, 1500]

const visible = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }, sel)

/** Choisit une brosse par la VRAIE bibliothèque (motif de `banc-harmonie`). */
async function choisirBrosse(page, titre) {
  for (let i = 0; i < 3 && !(await visible(page, '#brosses')); i++) {
    await page.click('#btn-brosse')
    await page.waitForTimeout(120)
  }
  if (!(await visible(page, '#brosses'))) throw new Error('la bibliothèque de brosses ne s’ouvre pas')
  const avant = await outilCourant(page)
  await taperCarte(page, titre)
  await page.waitForTimeout(80)
  await refermerApresTuile(page, avant)
  await page.waitForTimeout(120)
  await frame(page, 2)
  return page.evaluate(() => {
    const X = window.__encre
    return { tool: X.tools.tool, taille: X.tools.settings[X.tools.tool]?.size ?? null }
  })
}

/** Pixels d'encre dans un carré de demi-côté `h` centré en (x, y), et le papier. */
async function encreAutour(page, x, y, h) {
  const clip = { x: Math.round(x - h), y: Math.round(y - h), width: Math.round(2 * h), height: Math.round(2 * h) }
  const buf = await page.screenshot({ type: 'png', clip })
  return page.evaluate(
    async ([b64, seuil]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d')
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data
      const hex = window.__encre.stack.background.color
      const n = parseInt(hex.slice(1), 16)
      const papier = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)
      let k = 0
      for (let i = 0; i < d.length; i += 4) {
        const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
        if (papier - l > seuil) k++
      }
      return k
    },
    [buf.toString('base64'), SEUIL_LUM],
  )
}

/**
 * Le MASQUE d'encre d'un rectangle d'écran (1 = luminance sous le papier de plus
 * de `SEUIL_LUM`), en chaîne de '0'/'1' ligne par ligne.
 */
async function masque(page, r) {
  const buf = await page.screenshot({ type: 'png', clip: r })
  return page.evaluate(
    async ([b64, seuil]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d')
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data
      const hex = window.__encre.stack.background.color
      const n = parseInt(hex.slice(1), 16)
      const papier = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)
      let out = ''
      for (let i = 0; i < d.length; i += 4) out += papier - (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) > seuil ? '1' : '0'
      return out
    },
    [buf.toString('base64'), SEUIL_LUM],
  )
}

/** Pixels de `a` à plus d'UN pixel (Tchebychev) de tout pixel de `b` — la
 * tolérance d'un liseré d'antialiasing. */
function horsDe(a, b, w, h) {
  let k = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (a[y * w + x] !== '1') continue
      let pres = false
      for (let dy = -1; dy <= 1 && !pres; dy++)
        for (let dx = -1; dx <= 1 && !pres; dx++) {
          const xx = x + dx
          const yy = y + dy
          if (xx >= 0 && yy >= 0 && xx < w && yy < h && b[yy * w + xx] === '1') pres = true
        }
      if (!pres) k++
    }
  return k
}

/**
 * Un trait horizontal vers la droite, mesuré image par image. Rend la série des
 * comptes d'encre sous la pointe (image 0 = après le posé seul) et la largeur
 * de la brosse.
 */
async function trait(cdp, page, entree, vitesse) {
  const taille = await page.evaluate(() => {
    const X = window.__encre
    return X.tools.settings[X.tools.tool]?.size ?? 12
  })
  const h = Math.max(10, Number(taille) || 12)
  const parImage = Math.max(1, Math.round(entree.hz / 60))
  const dt = 1 / entree.hz
  const pas = vitesse * dt
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: entree.type }
  const force = entree.type === 'pen' ? entree.pression : 0
  let t = Date.now() / 1000
  let x = X0
  // La zone du trait ENTIER, pour les masques de chaque image et du posé.
  const zone = { x: X0 - h - 4, y: Y0 - h - 4, width: Math.round((IMAGES - 1) * parImage * pas + 2 * h + 8), height: 2 * h + 8 }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x, y: Y0, force, timestamp: t })
  await frame(page, 1)
  const serie = [await encreAutour(page, x, Y0, h)]
  const images = [await masque(page, zone)]
  for (let im = 1; im < IMAGES; im++) {
    for (let k = 0; k < parImage; k++) {
      t += dt
      x += pas
      await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x, y: Y0, force, timestamp: t })
    }
    await frame(page, 1)
    serie.push(await encreAutour(page, x, Y0, h))
    images.push(await masque(page, zone))
  }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x, y: Y0, force: 0, timestamp: t + dt })
  // Le posé se monte sans fondu (geste de la main) ; quelques images pour qu'il
  // soit en place.
  await page.evaluate(() => new Promise((r) => setTimeout(r, 300)))
  await frame(page, 4)
  const pose = await masque(page, zone)
  const w = zone.width
  const hh = zone.height
  // FANTÔME : l'encre qu'une image a montrée et que le posé n'a pas.
  let fantome = 0
  for (const m of images) fantome = Math.max(fantome, horsDe(m, pose, w, hh))
  // VIF ≡ POSÉ : la dernière image contre le posé, dans les deux sens.
  const derniere = images[images.length - 1]
  const saut = horsDe(derniere, pose, w, hh) + horsDe(pose, derniere, w, hh)
  // DÉPART EFFILÉ : la hauteur d'encre de la colonne du posé, puis le maximum
  // sur toute la longueur (le corps).
  const colonne = (cx) => {
    let k = 0
    for (let y = 0; y < hh; y++) if (pose[y * w + cx] === '1') k++
    return k
  }
  const cx0 = X0 - zone.x
  let corps = 0
  for (let cx = 0; cx < w; cx++) corps = Math.max(corps, colonne(cx))
  return { serie, h, premiere: serie.findIndex((k) => k > 0), fantome, saut, depart: colonne(cx0), corps }
}

await jouer('BANC DE LA PREMIÈRE IMAGE — l’encre sous la pointe dès le posé (P1)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H })
  const base = process.env.ENCRE_URL_TEMOIN ?? null
  const T = base === null ? null : await ouvrir({ query: '?seed=1', w: W, h: H, base })
  const filtre = process.env.PREMIERE_BROSSES?.split(',').map((s) => s.trim()) ?? null
  const brosses = filtre === null ? BROSSES : BROSSES.filter((b) => filtre.includes(b))
  if (T === null) j.nonJoue('départ effilé et contre-preuve', 'ENCRE_URL_TEMOIN absent — le départ se juge CONTRE l’arbre d’avant')
  try {
    let contrePreuve = null
    for (const titre of brosses) {
      for (const entree of ENTREES) {
        for (const v of VITESSES) {
          await recharger(page, { query: '?seed=1' })
          const ch = await choisirBrosse(page, titre)
          const r = await trait(cdp, page, entree, v)
          let t = null
          if (T !== null) {
            await recharger(T.page, { query: '?seed=1' })
            await choisirBrosse(T.page, titre)
            t = await trait(T.cdp, T.page, entree, v)
            if (contrePreuve === null && t.premiere > IMAGE_MAX) contrePreuve = { cfg: `${titre} · ${entree.nom} · ${v} px/s`, t }
          }
          const sansFuseau = titre === 'Stylo technique (t)'
          const cfg = `${titre} · ${entree.nom} · ${v} px/s`
          j.cas(
            `${cfg} — encre sous la pointe à l’image ≤ ${IMAGE_MAX}`,
            `première image encrée ≤ ${IMAGE_MAX}${sansFuseau ? ' (témoin sans fuseau)' : ''}`,
            `première ${r.premiere < 0 ? 'JAMAIS' : r.premiere}${t ? ` (avant : ${t.premiere < 0 ? 'jamais' : t.premiere})` : ''} · série ${r.serie.join(' ')} · carré ±${r.h} px · outil ${ch.tool} (taille ${ch.taille})`,
            r.premiere >= 0 && r.premiere <= IMAGE_MAX,
          )
          j.cas(
            `${cfg} — aucune encre fantôme, aucun saut au relâché`,
            `fantôme ≤ ${FANTOME_MAX} px (à 1 px près) ; dernière image ≡ posé à ${SAUT_MAX} px près`,
            `fantôme ${r.fantome} px · saut ${r.saut} px${t ? ` (avant : ${t.fantome} · ${t.saut})` : ''}`,
            r.fantome <= FANTOME_MAX && r.saut <= SAUT_MAX,
          )
          if (t !== null)
            j.cas(
              `${cfg} — le départ reste EFFILÉ une fois posé`,
              `colonne du point de pose ≤ celle d’avant + ${DEPART_PLUS} px (la goutte du plancher)`,
              `départ ${r.depart} px (avant ${t.depart}) · corps ${r.corps} px (avant ${t.corps})`,
              r.depart <= t.depart + DEPART_PLUS,
            )
        }
      }
    }
    j.cas('aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    if (T !== null) {
      // CONTRE-PREUVE : le premier cas où l'arbre d'avant n'avait PAS d'encre à
      // l'image 0, jugé par le même verdict — il doit tomber.
      j.cas(
        `contre-preuve · TÉMOIN · ${contrePreuve?.cfg ?? 'aucun cas rouge'} — encre sous la pointe à l’image ≤ ${IMAGE_MAX} (doit tomber)`,
        `première image encrée ≤ ${IMAGE_MAX}`,
        contrePreuve === null ? 'aucun cas du témoin sans encre à l’image 0 (filtre ?)' : `première ${contrePreuve.t.premiere} · série ${contrePreuve.t.serie.join(' ')}`,
        contrePreuve === null || (contrePreuve.t.premiere >= 0 && contrePreuve.t.premiere <= IMAGE_MAX),
        { contrePreuve: true },
      )
    }
  } finally {
    await fermer()
    if (T !== null) await T.fermer()
  }
})
