/**
 * BANC A34 — LES EFFETS À RAYON RÉGLÉS AU GLISSÉ, EN ZOOM PROFOND.
 *
 * Le défaut (docs/atelier/constats.md, A34, atelier S1 — la lumière de la lampe
 * à ×38) : Ajustements → Flou réglé au glissé EN ZOOM PROFOND dissout le dessin.
 * Le rayon est STOCKÉ en unités MONDE (voulu : le flou suit le dessin —
 * `layers.ts`, `rayon × camera.zoom`), mais le glissé écrivait des unités monde
 * comme si c'étaient des px : le même glissé qui rend 18 px à ×1 rendait
 * 18 × 38 = 684 px à ×38.
 *
 * ─────────────────────────── CE QUE LE BANC FAIT ───────────────────────────
 *
 * Un document `?seed=1` (persistance coupée), une BANDE d'encre opaque tracée au
 * vrai Pinceau à ×1 (douze traits parallèles, ~190 px d'épaisseur : son bord
 * haut est une droite, et à 18 px de rayon les deux bords ne se voient pas).
 * La caméra plonge à ×1, ×38, ×10⁴, ×10⁹ et ×10¹⁰ — ce dernier SOUS la racine
 * (bascule d'étage à 2³², `etage.ts`), c'est le cas « zoom local ≠ zoom
 * composé » — TOUJOURS ancrée sur le bord haut de la bande, qui reste donc au
 * même pixel. À chaque zoom, le MÊME geste, par les VRAIES portes (bouton
 * Ajustements, entrée du menu, glissé CDP de confiance sur le canvas) :
 *
 *  (i)   la VALEUR STOCKÉE (`__encre.ajust().reglage`), en unités monde ;
 *  (ii)  le RAYON ÉCRAN EFFECTIF = valeur stockée × `camera.zoom`, ET le rayon
 *        que la passe a réellement reçu (`__encre.fx().derniere.rayonEcran`,
 *        mesuré DANS `PasseFlou.appliquer`) ;
 *  (iii) l'ÉTALEMENT AU PIXEL du bord flouté : largeur de la rampe de
 *        luminance entre 25 % et 75 % du chemin papier → encre, sur l'écran
 *        composé (`extract.pixels` sur le stage — le sprite du composite, donc
 *        APRÈS les passes d'effet).
 *
 * Critère : même rayon écran (18 px) ±10 % à tous les zooms, et même rampe
 * qu'à ×1 ±10 %. Flou gaussien (glissé horizontal), Flou de mouvement (glissé
 * VERTICAL de même longueur : la trainée traverse le bord horizontal, sa rampe
 * est celle d'une gaussienne 1D de même rayon), Lueur (Bloom, canal Size).
 *
 * ⚠️ LA LUEUR N'A PAS DE RAMPE AU PIXEL, et c'est dit plutôt que maquillé : une
 * encre sombre sur papier blanc n'émet rien sous son seuil, et une lueur
 * ADDITIVE sur du blanc sature au blanc — il n'y a rien à mesurer à l'œil sur
 * ce document. Sa preuve est (i) + (ii) : la valeur stockée et le rayon que la
 * passe de flou de la lueur a reçu, lu dans la passe elle-même.
 *
 * Et les deux propriétés de la RE-ÉDITION : rouvrir à ×38 un flou posé à ×1 ne
 * change PAS la valeur stockée (aucune migration, aucun écrêtage) et la lecture
 * dit les px à l'écran du zoom courant ; zoomer barre ouverte fait suivre la
 * lecture.
 *
 * Et les trois trous que la garde a trouvés sur la 1re version (joués rouges
 * sur elle avant correction) : § 4, un flou rouvert à ×0,01,
 * ×0,3 et ×37,9 puis un geste NUL (1 px aller-retour) et « Appliquer » — la
 * valeur monde doit rester AU BIT (l'arrondi de la valeur absolue la recalait
 * sur la grille des px : 0, 16,67, 17,9947) ; § 5, l'aller-retour `.encre` d'un
 * rayon de 900 u (la relecture le bornait à 360) ; § 6, une caméra au-delà de
 * l'étage 32 (document fabriqué, 33 nœuds) où le zoom composé est infini : le
 * glissé n'écrit RIEN et la lecture le dit, au lieu de « NaN px » et d'un effet
 * effacé.
 *
 * CONTRE-PREUVE (leçon n°95) : à ×38, le rayon posé en UNITÉS MONDE comme le
 * faisait l'ancien glissé (`ajustRegler({ rayon: 18 })`) — les critères de
 * rayon écran ET de rampe DOIVENT tomber. C'est ce qui prouve que l'instrument
 * voit l'écart de la base, et pas seulement qu'il rend des nombres.
 *
 * Joué sur l'arbre NU, ce banc doit être ROUGE à ×38 et au-delà (leçon « un
 * banc de non-régression se joue d'abord rouge », registre § 6).
 *
 * Serveur : `ENCRE_URL` (défaut 5173, comme tout le harnais).
 */

import { gunzipSync, gzipSync } from 'node:zlib'

import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'

const W = 1280
const H = 800
/** `A34_QUERY='?seed=1&legacy=1'` rejoue le même banc sous l'ancien moteur par
 * meshes (leçon n°27 : une règle se teste dans chaque mode de rendu). */
const QUERY = process.env.A34_QUERY ?? '?seed=1'
/** Le glissé : 384 px sur une fenêtre de 1 280 balaient 384/1280 de la course
 * du canal (0 → 60), soit 18 — l'unité dépend de l'arbre, c'est tout le sujet. */
const GLISSE = 384
const CIBLE_PX = 18
const TOL = 0.1
/** Zooms du geste frais. ×0,3 et ×37,9 : sous 1 et NON entiers (la garde de la
 * 1re version a vu ce que ×38 cachait). ×0,01 n'y est pas : la bande y fait
 * 1,9 px, il n'y a plus de bord à mesurer — il sert à la réouverture (§ 4). */
const ZOOMS = [1, 0.3, 37.9, 38, 1e4, 1e9, 1e10]
/** Réouverture + geste NUL : un flou posé à ×1, rouvert à ces zooms. */
const ZOOMS_REOUVERTURE = [0.01, 0.3, 37.9]
/** Zoom du flou à plus de 360 u (18 px à ×0,02 = 900 u) pour l'aller-retour `.encre`. */
const ZOOM_ENCRE = 0.02
/** Colonnes moyennées pour la rampe — au milieu de la bande, loin des bouts. */
const COL = [600, 680]
/** Le glissé horizontal (flou, lueur) et le vertical (flou de mouvement), en bas
 * à gauche : ni la barre d'ajustement (en haut, centrée), ni la sidebar. */
const G_H = segment(200, 660, 200 + GLISSE, 660, 24)
const G_V = segment(220, 240, 220, 240 + GLISSE, 24)

/* ─────────────────────────────── outils ─────────────────────────────── */

const E = (page, fn, arg) => page.evaluate(fn, arg)
const pause = (page, ms) => page.waitForTimeout(ms)

/**
 * Luminance moyenne par RANGÉE d'une bande de colonnes de l'écran composé.
 *
 * ⚠️ LE PAPIER N'EST PAS TOUJOURS DANS L'IMAGE EXTRAITE, et c'est mesuré : en
 * chemin DIRECT (un calque neutre, pas d'effet), le papier est la couleur de
 * fond du renderer, hors du stage — l'extraction y rend l'encre sur du
 * TRANSPARENT (premier essai : « papier : 0 »). Dès qu'un effet est posé, le
 * composite accumule le papier et l'alpha vaut 255 partout. Chaque pixel est
 * donc recomposé sur la couleur du fond LUE DANS LE DOCUMENT
 * (`stack.background`) : `lum(rgb prémultiplié) + (1 − a) × lum(fond)`, ce qui
 * est l'identité quand a = 1.
 */
async function profil(page, ya, yb) {
  return E(page, ([xa, xb, y0, y1]) => {
    const e = window.__encre
    const app = e.app
    const R = app.screen.constructor
    const hex = parseInt(String(e.stack.background.color).replace('#', ''), 16)
    const Lf = 0.2126 * ((hex >> 16) & 255) + 0.7152 * ((hex >> 8) & 255) + 0.0722 * (hex & 255)
    const o = app.renderer.extract.pixels({ target: app.stage, frame: new R(xa, y0, xb - xa, y1 - y0), resolution: 1 })
    const d = o.pixels
    const w = o.width
    const out = []
    for (let y = 0; y < o.height; y++) {
      let s = 0
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2] + (1 - d[i + 3] / 255) * Lf
      }
      out.push(s / w)
    }
    return out
  }, [COL[0], COL[1], ya, yb])
}

/** Premier franchissement (depuis le HAUT) du niveau `n` du chemin papier → encre,
 * interpolé au sous-pixel. `null` s'il n'y en a pas dans la fenêtre. */
function franchit(L, y0, Lp, Li, n, depuis = 0) {
  const f = (y) => (Lp - L[y]) / (Lp - Li)
  for (let y = Math.max(1, depuis); y < L.length; y++) {
    if (f(y) >= n && f(y - 1) < n) {
      const a = f(y - 1)
      const b = f(y)
      return y0 + y - 1 + (n - a) / (b - a)
    }
  }
  return null
}

/** Rampe 25 → 75 % du bord haut, en px écran. */
function rampe(L, y0, Lp, Li) {
  const a = franchit(L, y0, Lp, Li, 0.25)
  if (a === null) return { y25: null, y75: null, w: Infinity }
  const b = franchit(L, y0, Lp, Li, 0.75, Math.ceil(a - y0))
  return { y25: +a.toFixed(2), y75: b === null ? null : +b.toFixed(2), w: b === null ? Infinity : +(b - a).toFixed(2) }
}

/** Zoom ABSOLU, ancré sur un point écran (le bord de la bande) : on repasse par
 * ×1 d'abord, pour que chaque niveau parte de la même pose. */
async function zoomer(page, z, ax, ay) {
  await E(page, ([x, y]) => window.__encre.camera.zoomAtDirect(x, y, 1 / window.__encre.camera.zoom), [ax, ay])
  await frame(page, 3)
  if (z !== 1) await E(page, ([x, y, k]) => window.__encre.camera.zoomAtDirect(x, y, k), [ax, ay, z])
  // Le fondu de naissance court sur performance.now (leçon n°41) : des ms RÉELLES.
  await pause(page, 450)
  await frame(page, 8)
  return E(page, () => ({ zoom: window.__encre.camera.zoom, etage: window.__encre.camera.profondeur().etage }))
}

async function ouvrirEffet(page, id) {
  await page.click('#btn-ajust')
  await pause(page, 120)
  await page.click(`#ajust-${id}`)
  await frame(page, 3)
  return E(page, () => window.__encre.ajust())
}

async function annuler(page) {
  await page.click('#ajust-annuler')
  await frame(page, 3)
}

async function lecture(page) {
  return E(page, () => document.getElementById('ajust-lecture')?.textContent ?? '')
}

/** Le rayon écran lu dans la lecture de la barre : « … 18 px … » (l'arbre patché),
 * absent (l'arbre nu dit « u »). */
function pxLu(txt, nom) {
  const m = new RegExp(`${nom} +\\+?(\\d+) px`).exec(txt)
  return m === null ? null : +m[1]
}

const pres = (v, cible) => Number.isFinite(v) && Math.abs(v / cible - 1) <= TOL

/* Démonter/refermer un `.encre` — l'idiome de `banc:profondeur` (qui le tient de
 * `banc:encre-noeuds`), pour FABRIQUER un document à plus de 32 étages : on ne
 * peut pas y descendre en zoomant, la butée du document s'y oppose. */
const ENTETE = 12
const MAGIE = 'ENCREDOC'
function ouvrirEncre(b64) {
  const buf = gunzipSync(Buffer.from(b64, 'base64'))
  const lenJson = buf.readUInt32LE(8)
  if (buf.subarray(0, 8).toString('latin1') !== MAGIE) throw new Error('signature .encre inattendue')
  return { manifeste: JSON.parse(buf.subarray(ENTETE, ENTETE + lenJson).toString('utf8')), points: buf.subarray(ENTETE + lenJson) }
}
function fermerEncre(manifeste, points) {
  let json = Buffer.from(JSON.stringify(manifeste), 'utf8')
  const bourre = (4 - ((ENTETE + json.length) % 4)) % 4
  if (bourre > 0) json = Buffer.concat([json, Buffer.alloc(bourre, 0x20)])
  const buf = Buffer.alloc(ENTETE + json.length + points.length)
  buf.write(MAGIE, 0, 'latin1')
  buf.writeUInt32LE(json.length, 8)
  json.copy(buf, ENTETE)
  points.copy(buf, ENTETE + json.length)
  return gzipSync(buf).toString('base64')
}

/** Un geste NUL : posé, 1 px à droite, retour au point de départ, relâché — le
 * tremblement d'une main qui touche sans vouloir régler. */
async function gesteNul(cdp, x, y) {
  const c = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse', modifiers: 0 }
  await cdp.send('Input.dispatchMouseEvent', { ...c, type: 'mousePressed', x, y })
  await cdp.send('Input.dispatchMouseEvent', { ...c, type: 'mouseMoved', x: x + 1, y })
  await cdp.send('Input.dispatchMouseEvent', { ...c, type: 'mouseMoved', x, y })
  await relacher(cdp, x, y, 'mouse')
}

const rayonDoc = (page) => E(page, () => window.__encre.fxDoc()[0]?.passes.find((p) => p.passe === 'flou')?.r.rayon ?? null)
const toastLu = (page) => E(page, () => document.getElementById('toast')?.textContent?.trim() ?? '')

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer(`BANC A34 — effets à rayon réglés au glissé en zoom profond (rayon ÉCRAN constant) ${QUERY}`, async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
  try {
    /* ── 0. La bande d'encre, au vrai Pinceau, à ×1 ── */
    await choisirOutil(page, 'pinceau')
    const taille = await reglerTaille(page, 32)
    for (let i = 0; i < 12; i++) {
      const pts = segment(340, 420 + 14 * i, 940, 420 + 14 * i, 30, 0.5)
      const g = await obstacle(page, pts)
      if (g !== null) throw new Error(`le tracé de la bande est masqué : ${g}`)
      await geste(cdp, pts, { type: 'pen' })
      await frame(page, 2)
    }
    await pause(page, 450)
    await frame(page, 6)

    // Papier et encre, mesurés NETS à ×1 : les deux niveaux de la rampe.
    const Y0 = 20
    const Y1 = H - 20
    const L0 = await profil(page, Y0, Y1)
    const Lp = L0.slice(0, 10).reduce((a, b) => a + b, 0) / 10
    // Le bord haut net : premier franchissement de 50 % vers le plus sombre de
    // la colonne ; le bas de la bande est le premier retour au-dessus de ce
    // milieu. L'encre se relit ensuite au CŒUR de la bande, pas au bord.
    const noir = Math.min(...L0)
    const brut = franchit(L0, Y0, Lp, noir, 0.5)
    const iHaut = brut === null ? null : Math.ceil(brut - Y0)
    let iBas = null
    if (iHaut !== null) {
      for (let y = iHaut + 4; y < L0.length; y++) if (L0[y] > (Lp + noir) / 2) { iBas = y; break }
    }
    const coeur = iHaut === null ? null : iBas === null ? iHaut + 60 : Math.round((iHaut + iBas) / 2)
    const Li = coeur === null ? null : L0.slice(coeur - 8, coeur + 8).reduce((a, b) => a + b, 0) / 16
    const yBord = brut === null ? null : Math.round(brut)
    j.cas('0 · prémisse : une bande d’encre opaque, bord haut net au milieu de l’écran',
      'bord trouvé, épaisseur ≥ 120 px, écart papier/encre ≥ 150 niveaux',
      { taille, yBord, papier: +Lp.toFixed(1), encre: Li === null ? null : +Li.toFixed(1), epaisseur: iBas === null || iHaut === null ? null : iBas - iHaut },
      yBord !== null && Li !== null && iBas !== null && iBas - iHaut >= 120 && Lp - Li >= 150)
    if (yBord === null || Li === null) return
    const AX = (COL[0] + COL[1]) / 2
    const AY = yBord

    /** Mesure complète d'un effet déjà réglé : valeur, rayon écran, passe, rampe. */
    const mesurer = async (clef) => {
      await frame(page, 4)
      const s = await E(page, (k) => {
        const e = window.__encre
        const st = e.ajust()
        const fx = e.fx()
        return {
          stocke: st.reglage[k],
          zoom: e.camera.zoom,
          passe: fx.derniere === null ? null : fx.derniere.rayonEcran,
          niveaux: fx.derniere === null ? null : fx.derniere.niveaux,
        }
      }, clef)
      const L = await profil(page, Y0, Y1)
      const r = rampe(L, Y0, Lp, Li)
      return { ...s, ecran: s.stocke * s.zoom, rampe: r, lecture: await lecture(page) }
    }

    /* ── 1. Flou gaussien : la rampe de référence à ×1 ── */
    const reference = {}
    for (const z of ZOOMS) {
      const cam = await zoomer(page, z, AX, AY)
      const net = rampe(await profil(page, Y0, Y1), Y0, Lp, Li)
      const enPlace = net.y25 !== null && Math.abs(net.y25 - AY) <= 3 && net.w <= 3 && Math.abs(cam.zoom / z - 1) < 0.01
      j.cas(`1.${z} · prémisse : ×${z} atteint, bord NET en place`, `zoom = ${z} ±1 %, bord à y ${AY} ±3, rampe nette ≤ 3 px`,
        { zoom: cam.zoom, etage: cam.etage, bord: net.y25, rampeNette: net.w }, enPlace)

      for (const [effet, clef, nom, g] of [['blur', 'rayon', 'Flou', G_H], ['motion', 'longueur', 'Course', G_V]]) {
        const st = await ouvrirEffet(page, effet)
        if (!st.actif || st.effet !== effet) {
          j.cas(`${effet} ×${z} · ouverture`, 'mode ouvert sur l’effet', { actif: st.actif, effet: st.effet }, false)
          continue
        }
        const gene = await obstacle(page, g)
        if (gene !== null) throw new Error(`le glissé est masqué : ${gene}`)
        await geste(cdp, g, { type: 'mouse' })
        const m = await mesurer(clef)
        if (z === 1) reference[effet] = m.rampe.w
        j.cas(`${effet} ×${z} · (i) valeur stockée / (ii) rayon écran = stocké × zoom`, `${CIBLE_PX} px ±10 %`,
          { stocke: m.stocke, zoom: m.zoom, ecran: +m.ecran.toFixed(3) }, pres(m.ecran, CIBLE_PX))
        j.cas(`${effet} ×${z} · (ii) rayon reçu par la passe`, `${CIBLE_PX} px ±10 %`,
          { passe: m.passe, niveaux: m.niveaux }, pres(m.passe, CIBLE_PX))
        j.cas(`${effet} ×${z} · (iii) rampe au pixel du bord flouté`, `= rampe à ×1 (${reference[effet]} px) ±10 %, et ≥ 5× la rampe nette`,
          m.rampe, pres(m.rampe.w, reference[effet]) && m.rampe.w >= 5 * Math.max(1, net.w))
        j.cas(`${effet} ×${z} · la lecture dit le rayon ÉCRAN`, `« ${nom} +${CIBLE_PX} px »`,
          m.lecture.slice(0, 90), pxLu(m.lecture, nom) === CIBLE_PX)
        await annuler(page)
      }

      // Lueur : Burn à 50 % (sans intensité, la passe ne tourne pas), puis Size.
      const sb = await ouvrirEffet(page, 'bloom')
      if (sb.actif && sb.effet === 'bloom') {
        const gb = segment(200, 660, 200 + 640, 660, 24)
        const geneB = await obstacle(page, gb)
        if (geneB !== null) throw new Error(`le glissé de Burn est masqué : ${geneB}`)
        await geste(cdp, gb, { type: 'mouse' })
        await page.click('#ajust-canaux button:text-is("Size")')
        await frame(page, 2)
        await geste(cdp, G_H, { type: 'mouse' })
        const m = await mesurer('size')
        j.cas(`bloom ×${z} · (i) valeur stockée / (ii) rayon écran = stocké × zoom`, `${CIBLE_PX} px ±10 %`,
          { stocke: m.stocke, zoom: m.zoom, ecran: +m.ecran.toFixed(3), burn: (await E(page, () => window.__encre.ajust().reglage.burn)) },
          pres(m.ecran, CIBLE_PX))
        j.cas(`bloom ×${z} · (ii) rayon reçu par la passe de la lueur`, `${CIBLE_PX} px ±10 %`,
          { passe: m.passe, niveaux: m.niveaux }, pres(m.passe, CIBLE_PX))
        j.cas(`bloom ×${z} · la lecture dit le rayon ÉCRAN`, `« Size +${CIBLE_PX} px »`,
          m.lecture.slice(0, 120), pxLu(m.lecture, 'Size') === CIBLE_PX)
        await annuler(page)
      } else {
        j.cas(`bloom ×${z} · ouverture`, 'mode ouvert sur la lueur', { actif: sb.actif, effet: sb.effet }, false)
      }
    }

    /* ── 2. RE-ÉDITION : un flou posé à ×1, rouvert à ×38 ── */
    await zoomer(page, 1, AX, AY)
    await ouvrirEffet(page, 'blur')
    await geste(cdp, G_H, { type: 'mouse' })
    await frame(page, 2)
    await page.click('#ajust-appliquer')
    await frame(page, 3)
    const pose = await E(page, () => window.__encre.fxDoc())
    const rayonPose = pose[0]?.passes.find((p) => p.passe === 'flou')?.r.rayon ?? null
    const cam38 = await zoomer(page, 38, AX, AY)
    const re = await ouvrirEffet(page, 'blur')
    const lu = await lecture(page)
    const attendu = rayonPose === null ? null : Math.round(rayonPose * cam38.zoom)
    j.cas('2 · rouvert à ×38, la valeur STOCKÉE ne bouge pas', 'reglage.rayon = rayon posé à ×1 (ni écrêté ni arrondi)',
      { pose: rayonPose, rouvert: re.reglage.rayon }, rayonPose !== null && re.reglage.rayon === rayonPose)
    j.cas('2 · rouvert à ×38, la lecture dit les px du zoom COURANT', `« Flou +${attendu} px »`,
      lu.slice(0, 90), attendu !== null && pxLu(lu, 'Flou') === attendu)
    await page.click('#ajust-appliquer')
    await frame(page, 3)
    const apres = await E(page, () => window.__encre.fxDoc())
    const toast = await E(page, () => document.getElementById('toast')?.textContent?.trim() ?? '')
    j.cas('2 · Appliquer sans geste n’écrit rien (aucune migration)', 'fxDoc identique, « Réglage inchangé »',
      { avant: rayonPose, apres: apres[0]?.passes.find((p) => p.passe === 'flou')?.r.rayon ?? null, toast: toast.slice(0, 50) },
      JSON.stringify(apres) === JSON.stringify(pose))
    // Au-dessus de la course : la largeur de fenêtre balaie [0, 684 px] (et non
    // la course de 60) — glisser de 128 px vers la GAUCHE retire
    // round(128 × 684/1280) = 68 px au rayon en place : ni saut à 60 px au
    // premier cran, ni onze largeurs d'écran pour revenir dans la course.
    await ouvrirEffet(page, 'blur')
    await geste(cdp, segment(600, 660, 600 - 128, 660, 16), { type: 'mouse' })
    await frame(page, 2)
    const descendu = pxLu(await lecture(page), 'Flou')
    const cible2 = attendu === null ? null : attendu - Math.round((128 * attendu) / W)
    j.cas('2 · au-dessus de la course, le glissé part du rayon en place (pas de saut, course ∝ départ)', `${cible2} px`,
      { avant: attendu, apres: descendu }, cible2 !== null && descendu === cible2 && descendu > 60)
    await annuler(page)
    await E(page, () => document.activeElement?.blur?.())
    await page.keyboard.press('Meta+z')
    await frame(page, 3)
    j.cas('2 · ⌘Z retire le flou posé', 'aucun calque à effet', await E(page, () => window.__encre.fxDoc().length), (await E(page, () => window.__encre.fxDoc().length)) === 0)

    /* ── 2 bis. Posé à ×38, le libellé du document ne l'arrondit pas à zéro ── */
    await ouvrirEffet(page, 'blur')
    await geste(cdp, G_H, { type: 'mouse' })
    await frame(page, 2)
    await page.click('#ajust-appliquer')
    await frame(page, 3)
    const toast38 = await E(page, () => document.getElementById('toast')?.textContent?.trim() ?? '')
    const doc38 = await E(page, () => window.__encre.fxDoc()[0]?.passes.find((p) => p.passe === 'flou')?.r.rayon ?? null)
    j.cas('2 bis · posé à ×38 : le document garde 18/38 u, le toast le dit', '« flou gaussien 0,47 u posé »',
      { doc: doc38, toast: toast38.slice(0, 50) }, doc38 !== null && Math.abs(doc38 * 38 - CIBLE_PX) < 1e-9 && toast38.startsWith('flou gaussien 0,47 u'))
    await E(page, () => document.activeElement?.blur?.())
    await page.keyboard.press('Meta+z')
    await frame(page, 3)
    await zoomer(page, 1, AX, AY)

    /* ── 3. ZOOMER BARRE OUVERTE : la lecture suit ── */
    await ouvrirEffet(page, 'blur')
    await geste(cdp, G_H, { type: 'mouse' })
    await frame(page, 2)
    const avantZ = pxLu(await lecture(page), 'Flou')
    await E(page, ([x, y]) => window.__encre.camera.zoomAtDirect(x, y, 2), [AX, AY])
    await frame(page, 4)
    const apresZ = pxLu(await lecture(page), 'Flou')
    j.cas('3 · zoomer ×2 barre ouverte : la lecture suit le zoom', `${CIBLE_PX} px puis ${2 * CIBLE_PX} px`,
      { avant: avantZ, apres: apresZ }, avantZ === CIBLE_PX && apresZ === 2 * CIBLE_PX)
    await annuler(page)

    /* ── CP · le rayon posé en UNITÉS MONDE à ×38 (ce qu'écrivait l'ancien glissé) ── */
    await zoomer(page, 38, AX, AY)
    await ouvrirEffet(page, 'blur')
    await E(page, (v) => window.__encre.ajustRegler({ rayon: v }), CIBLE_PX)
    const cp = await mesurer('rayon')
    j.cas('CP · rayon monde à ×38 : rayon écran à 18 px ±10 %', `${CIBLE_PX} px (doit tomber)`,
      { stocke: cp.stocke, ecran: +cp.ecran.toFixed(1) }, pres(cp.ecran, CIBLE_PX), { contrePreuve: true })
    j.cas('CP · rayon monde à ×38 : rampe = rampe à ×1', `${reference.blur} px (doit tomber)`,
      cp.rampe, pres(cp.rampe.w, reference.blur), { contrePreuve: true })
    await annuler(page)

    /* ── 4. RÉOUVERTURE + GESTE NUL, puis Appliquer : la valeur monde au bit ── */
    await zoomer(page, 1, AX, AY)
    await ouvrirEffet(page, 'blur')
    await geste(cdp, G_H, { type: 'mouse' })
    await frame(page, 2)
    await page.click('#ajust-appliquer')
    await frame(page, 3)
    const pose4 = await rayonDoc(page)
    for (const z of ZOOMS_REOUVERTURE) {
      await zoomer(page, z, AX, AY)
      const st = await ouvrirEffet(page, 'blur')
      await gesteNul(cdp, 400, 660)
      await frame(page, 2)
      const apresNul = await E(page, () => window.__encre.ajust().reglage.rayon)
      await page.click('#ajust-appliquer')
      await frame(page, 3)
      const doc = await rayonDoc(page)
      const t = await toastLu(page)
      j.cas(`4 · rouvert à ×${z}, geste NUL puis Appliquer : la valeur monde reste au bit`,
        `${pose4} u avant et après, « Réglage inchangé »`,
        { pose: pose4, rouvert: st.reglage.rayon, apresGesteNul: apresNul, doc, toast: t.slice(0, 40) },
        pose4 !== null && st.reglage.rayon === pose4 && apresNul === pose4 && doc === pose4 && t.startsWith('Réglage inchangé'))
      // Un rouge a ENGAGÉ une valeur recalée : on la retire, sinon le zoom
      // suivant partirait de la valeur fausse et le cas ne dirait plus rien.
      if (doc !== pose4) {
        await E(page, () => document.activeElement?.blur?.())
        await page.keyboard.press('Meta+z')
        await frame(page, 3)
      }
    }
    await zoomer(page, 1, AX, AY)
    await E(page, () => document.activeElement?.blur?.())
    await page.keyboard.press('Meta+z')
    await frame(page, 3)

    j.cas('aucune erreur de page', '0', erreurs.slice(0, 3), erreurs.length === 0)
    const erreursAvantDomaine = erreurs.length

    /* ── 5. ALLER-RETOUR `.encre` d'un rayon > 360 u ── */
    await zoomer(page, ZOOM_ENCRE, AX, AY)
    await ouvrirEffet(page, 'blur')
    await geste(cdp, G_H, { type: 'mouse' })
    await frame(page, 2)
    await page.click('#ajust-appliquer')
    await frame(page, 3)
    const avantEncre = await rayonDoc(page)
    const b64 = await E(page, async () => {
      const e = window.__encre
      await e.encreExporter(false)
      return e.encreOctets()
    })
    const imp = b64 === null ? null : await E(page, async (b) => {
      const r = await window.__encre.encreImporter(b)
      return { ok: r.ok, refus: r.refus }
    }, b64)
    await pause(page, 300)
    await frame(page, 4)
    const apresEncre = await rayonDoc(page)
    j.cas(`5 · aller-retour .encre d'un rayon posé à ×${ZOOM_ENCRE} (> 360 u)`, 'rayon relu identique au bit',
      { avant: avantEncre, apres: apresEncre, import: imp },
      avantEncre !== null && avantEncre > 360 && imp?.ok === true && apresEncre === avantEncre)

    /* ── 6. AU-DELÀ DE L'ÉTAGE 32 : aucun geste n'écrit, la lecture le dit ── */
    const b64b = await E(page, async () => {
      const e = window.__encre
      await e.encreExporter(false)
      return e.encreOctets()
    })
    let domaine = null
    if (b64b !== null) {
      const { manifeste, points } = ouvrirEncre(b64b)
      manifeste.noeuds = manifeste.noeuds ?? []
      const deja = manifeste.noeuds.length
      const PROF = 33
      for (let i = 1; i <= PROF; i++) {
        manifeste.noeuds.push({ id: deja + i, parent: i === 1 ? 0 : deja + i - 1, ox: 0.5, oy: -0.25 })
      }
      const dernier = manifeste.strokes[manifeste.strokes.length - 1]
      dernier.nd = deja + PROF
      dernier.drawZoom = 1
      // Le flou du § 5 est retiré : au-delà du domaine, `rayon × camera.zoom`
      // serait infini — c'est le GESTE qu'on éprouve ici, pas le rendu.
      for (const l of manifeste.layers ?? []) delete l.fx
      domaine = await E(page, async ([b, nd]) => {
        const e = window.__encre
        const imp = await e.encreImporter(b)
        const va = e.camera.allerEtage(nd, 0, 0, 1, true)
        e.camera.dirty = true
        return { import: imp.ok, allerEtage: va }
      }, [fermerEncre(manifeste, points), deja + PROF])
      await pause(page, 300)
      await frame(page, 4)
      const cam = await E(page, () => ({ zoom: window.__encre.camera.zoom, etage: window.__encre.camera.profondeur().etage }))
      domaine = { ...domaine, ...cam, zoom: String(cam.zoom) }
    }
    const horsDomaine = domaine !== null && domaine.etage >= 32 && domaine.zoom === 'Infinity'
    j.cas('6 · prémisse : caméra au-delà de l’étage 32 (zoom composé infini)', 'étage ≥ 32, camera.zoom = Infinity',
      domaine, horsDomaine)
    if (horsDomaine) {
      await ouvrirEffet(page, 'blur')
      await E(page, (v) => window.__encre.ajustRegler({ rayon: v }), CIBLE_PX)
      await frame(page, 2)
      await geste(cdp, G_H, { type: 'mouse' })
      await frame(page, 3)
      const apres6 = await E(page, () => window.__encre.ajust().reglage.rayon)
      const lu6 = await lecture(page)
      j.cas('6 · au-delà de l’étage 32, le glissé n’écrit RIEN', `rayon posé (${CIBLE_PX} u) intact`,
        { rayon: apres6 }, apres6 === CIBLE_PX)
      j.cas('6 · au-delà de l’étage 32, la lecture est honnête', 'ni « NaN » ni « Infinity », dit « hors d’échelle »',
        lu6.slice(0, 110), !/NaN|Infinity/.test(lu6) && lu6.includes('hors d’échelle'))
      await annuler(page)
    }
    if (erreurs.length > erreursAvantDomaine) {
      j.note(`erreurs de page APRÈS l'aller-retour .encre / la caméra hors domaine (rendu hors du domaine du f64, préexistant) : ${erreurs.slice(erreursAvantDomaine, erreursAvantDomaine + 2).join(' | ').slice(0, 200)}`)
    }
  } finally {
    await fermer()
  }
})
