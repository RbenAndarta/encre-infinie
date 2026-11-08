/**
 * BANC DE image-T8b-2 — LE GESTE DES AJUSTEMENTS SUR LES PHOTOS (calque-image ;
 * `docs/calque-image/spec.md` § 1.4 et § 10 ; décisions du lead du 08/11).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * image-T8b-1 a posé le MOTEUR (une liste d'opérations par photo, cuite dans ses
 * niveaux). Mais le menu Ajustements laissait les photos de côté : « leur
 * ajustement de couleur viendra plus tard ». T8b-2 branche la coquille de
 * `ajust.ts` (voie V) sur ce moteur : ce que l'encre d'un calque reçoit, ses
 * photos le reçoivent aussi —
 *  - un APERÇU de près pendant le glissé, cuit à niveau RÉDUIT (≤ 512 px), la
 *    dernière demande seulement (les intermédiaires annulés) ;
 *  - « Appliquer » AJOUTE une opération à chaque photo, en UN pas avec l'encre ;
 *    la pleine résolution vient à l'engagement ;
 *  - Échap / « Annuler » rendent la liste d'ouverture au bit ;
 *  - une photo qui porte déjà 8 opérations est laissée et NOMMÉE (« Pixelliser ») ;
 *  - une photo verrouillée est laissée, comptée avec les verrouillés ;
 *  - en vue dense, l'aperçu reste invisible jusqu'à « Appliquer », comme l'encre.
 *
 * ═══════════════════ CE QU'IL MESURE (headless, Chrome caché) ═══════════════════
 *
 * Session A (`?seed=1`, ×1) — sur le calque actif : la grille des 512 couleurs
 * (32 × 16 texels de 20 px, filtre Net), un trait d'encre, une photo à 8
 * opérations, une photo verrouillée.
 *  G. HSB par le GLISSÉ RÉEL sur la toile : la grille à l'écran ≡ la fonction de
 *     l'encre pour le réglage courant (`__encre.ajustCouleur`), au bit ; l'encre
 *     suit. « Appliquer » : la liste de la grille = [l'op], UN pas d'annulation.
 *  K. la gardée de la grille est la liste d'OUVERTURE, jamais un aperçu.
 *  U. ⌘Z : encre ET photo d'avant, au bit ; ⇧⌘Z : les deux.
 *  E. Échap pendant l'aperçu : la liste d'ouverture rendue, au bit.
 *  C. Courbes (une courbe tirée) et Carte de dégradé (un préréglage), appliquées :
 *     la grille ≡ la fonction de l'encre, au bit.
 *  8. la photo à 8 opérations : intacte, et la barre la NOMME (« Pixelliser »).
 *  V. la photo verrouillée : intacte, comptée avec les verrouillés.
 * Session P (`?seed=1`) — un calque qui ne porte QUE des photos : l'ajustement
 *  s'ouvre et s'applique.
 * Session R (`?seed=1`, ×1) — une photo de 12 Mpx :
 *  R. l'aperçu cuit à ≤ 512 px ; « Appliquer » monte au niveau plein, sans trou ;
 *     le temps de l'aperçu réduit et de la pleine résolution, MESURÉS.
 *  D. dix crans de glissé : une seule cuisson d'aperçu menée au bout par cran
 *     final, les intermédiaires annulés (sonde).
 * Session M (`?seed=8000`, ×0,05) — dix photos de 1 200 × 800 en vue dense :
 *  M. un glissé de 2 s : médiane et max des frames AVEC photos contre SANS
 *     (calque d'encre seule) ; 0 cuisson de tuile due aux photos pendant le glissé.
 *
 * Contre-preuves : `imageSabotage.ajustPhotoSansAnnulation` (E tombe),
 * `ajustPhotoSansLot` (U tombe : l'encre revient seule), `ajustPhotoSansPlafond`
 * (8 tombe), `apercuPleineResolution` (R tombe : l'aperçu cuit le niveau plein).
 * Témoin : `ENCRE_URL_TEMOIN` (image-T8b-1, le moteur sans geste) — ROUGE.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] [ENCRE_SESSIONS=APRM] node bancs/banc-image-ajust-geste.mjs
 */
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:image-ajust-geste — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const SESSIONS = process.env.ENCRE_SESSIONS ?? 'APSRM'
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

/* ─────────────── la grille, ANNONCÉE ─────────────── */

const NIV = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => Math.round((k * 255) / 7))
const couleurDe = (i) => [NIV[(i >> 6) & 7], NIV[(i >> 3) & 7], NIV[i & 7]]
const GRILLE = png(32, 16, (x, y) => [...couleurDe(y * 32 + x), 255], { alpha: false })
/** La grille : 20 px par texel, centrée en (400, 300) — x 80 → 720, y 140 → 460. */
const M_GRILLE = [20, 0, 400 - 320, 0, 20, 300 - 160, 0, 0, 1]

/* ───────────────────────────── outillage ───────────────────────────── */

const b64 = (buf) => buf.toString('base64')
const sabotage = (page, o) => page.evaluate((s) => Object.assign(window.__encre.imageSabotage, s), o)
const vue = (page, x, y, z) => page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])

async function poser(page, buf, nom, m, o = {}) {
  const r = await page.evaluate(([b, n]) => window.__encre.images.importer(b, n, 'image/png'), [b64(buf), nom])
  if (!r.ok) throw new Error('import refusé : ' + r.raison)
  const p = await page.evaluate((x) => window.__encre.poserImage(x), { img: r.img, m, ...o })
  if (!p.ok) throw new Error('pose refusée : ' + p.raison)
  return p.id
}
const image = (page, id) => page.evaluate((i) => window.__encre.image(i), id)
/** Le centre ÉCRAN des texels (x, y) de la photo `id`. */
const centres = (page, id, texels) =>
  page.evaluate(([i, ts]) => {
    const E = window.__encre
    const im = E.image(i)
    const m = im.m
    return ts.map(([x, y]) => {
      const u = x + 0.5
      const v = y + 0.5
      const q = m[6] * u + m[7] * v + m[8]
      const wx = im.originX + (m[0] * u + m[1] * v + m[2]) / q / im.drawZoom
      const wy = im.originY + (m[3] * u + m[4] * v + m[5]) / q / im.drawZoom
      return [E.camera.worldToScreenX(wx, wy), E.camera.worldToScreenY(wx, wy)]
    })
  }, [id, texels])
/** UNE capture de la vue, lue en ces points. */
async function ecranEn(page, pts) {
  const buf = await page.screenshot({ type: 'png' })
  return page.evaluate(async ([b, p]) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const g = cv.getContext('2d', { willReadFrequently: true })
    g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, cv.width, cv.height).data
    const k = cv.width / window.innerWidth
    return p.map(([x, y]) => {
      const o = (Math.round(y * k) * cv.width + Math.round(x * k)) * 4
      return [d[o], d[o + 1], d[o + 2]]
    })
  }, [buf.toString('base64'), pts])
}
const pireEcart = (a, b) => {
  let p = 0
  let n = 0
  for (let i = 0; i < a.length; i++) {
    const e = Math.max(...a[i].map((v, k) => Math.abs(v - b[i][k])))
    p = Math.max(p, e)
    if (e > 0) n++
  }
  return { pire: p, differents: n, n: a.length }
}
/** L'ORACLE : la fonction de l'ENCRE pour le réglage courant du menu, sur chaque
 * couleur (`__encre.ajustCouleur`, la même que la passe de l'encre). Témoin : absent
 * → l'identité, ses cas rougissent. */
const oracleMenu = (page, cols) =>
  page.evaluate((cs) => cs.map((c) => {
    const v = (c[0] << 16) | (c[1] << 8) | c[2]
    const o = window.__encre.ajustCouleur ? window.__encre.ajustCouleur(v) : v
    return [(o >> 16) & 255, (o >> 8) & 255, o & 255]
  }), cols)
/** La relève faite : la photo montre sa clef voulue, d'au moins `coteMin`. */
async function attendreReleve(page, id, coteMin = 1, maxMs = 30000) {
  const t0 = Date.now()
  for (;;) {
    const im = await image(page, id)
    if (im === null || im.niveauCle === undefined) return { ok: false, temoin: true }
    if (im.niveauMontre === im.niveauCle && im.niveauCote >= coteMin) return { ok: true, ms: Date.now() - t0, cote: im.niveauCote }
    if (Date.now() - t0 > maxMs) return { ok: false, ms: Date.now() - t0, cote: im.niveauCote }
    await frame(page, 2)
  }
}
const pas = (page) => page.evaluate(() => window.__encre.history.done.length)
const ajust = (page) => page.evaluate(() => window.__encre.ajust())
const portee = (page) => page.evaluate(() => document.getElementById('ajust-portee')?.textContent ?? '')
/** Le GLISSÉ RÉEL sur la toile, barre ouverte (le canal actif suit). */
async function glisser(cdp, x0, x1, y, n = 16) {
  await geste(cdp, segment(x0, y, x1, y, n, 0.5), { type: 'mouse' })
}
/** Couleur de document d'un trait (`#rrggbb` → [r, v, b]). */
const couleurTrait = (page, id) =>
  page.evaluate((i) => {
    const h = window.__encre.strokes[i].color
    const v = parseInt(h.slice(1), 16)
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
  }, id)

/* ───────────────────────────── session A ───────────────────────────── */

async function sessionA(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page, cdp } = s
  const erreurs = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  try {
    await frame(page, 6)
    await vue(page, W / 2, H / 2, 1)
    // L'encre d'abord (au pinceau, sur le calque actif), puis les photos.
    await geste(cdp, segment(150, 600, 700, 620, 24, 0.8), { type: 'pen' })
    await frame(page, 4)
    const trait = await page.evaluate(() => {
      const t = window.__encre.strokes.filter((x) => !x.deleted && x.forme !== 'image')
      return t.length ? t[t.length - 1].id : null
    })
    const id = await poser(page, GRILLE, 'grille.png', M_GRILLE, { filtre: 'net' })
    const id8 = await poser(page, png(8, 6, () => [200, 120, 40, 255], { alpha: false }), 'huit.png', [10, 0, 900, 0, 10, 150, 0, 0, 1])
    const idV = await poser(page, png(8, 6, () => [40, 120, 200, 255], { alpha: false }), 'verrou.png', [10, 0, 900, 0, 10, 400, 0, 0, 1])
    const HUIT = Array.from({ length: 8 }, () => ({ g: 'inverser' }))
    await page.evaluate(([a, b, h]) => {
      const E = window.__encre
      E.ajustementsPhotos?.([a], h)
      E.strokes[b].locked = true
    }, [id8, idV, HUIT])
    await attendreReleve(page, id)
    await frame(page, 4)
    const texels = []
    for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) texels.push([x, y])
    const pts = await centres(page, id, texels)
    const cols = pts.map((_, i) => couleurDe(i))
    const e0 = pireEcart(await ecranEn(page, pts), cols)
    const encre0 = trait === null ? null : await couleurTrait(page, trait)
    j.cas(`${tag} · prémisse · la grille ≡ ses 512 couleurs, un trait d'encre, une photo à 8 ops, une verrouillée`, '0 écart · trait',
      { e0, trait, huit: (await image(page, id8))?.ajustements?.length ?? null }, e0.pire === 0 && trait !== null)

    // G : HSB par le glissé réel.
    const pas0 = await pas(page)
    await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
    await frame(page, 3)
    const ouvert = (await ajust(page)).actif === true
    await glisser(cdp, 300, 420, 720)
    await frame(page, 4)
    const reg = (await ajust(page)).reglage
    const relG = await attendreReleve(page, id)
    await frame(page, 3)
    const orG = await oracleMenu(page, cols)
    // La BARRE d'ajustement et le toast sont ouverts par-dessus la toile (ombre et
    // flou d'arrière-plan compris) : MASQUÉS le temps de la capture — la toile, elle,
    // ne change pas — puis rendus.
    await page.evaluate(() => {
      const st = document.createElement('style')
      st.id = 'banc-sans-surcouche'
      st.textContent = '#ajust-barre, #toast { visibility: hidden !important; }'
      document.head.append(st)
    })
    const luG = pireEcart(await ecranEn(page, pts), orG)
    await page.evaluate(() => document.getElementById('banc-sans-surcouche')?.remove())
    const encreG = trait === null ? null : await couleurTrait(page, trait)
    const encreAttendue = (await oracleMenu(page, [encre0]))[0]
    const portG = await portee(page)
    j.cas(`${tag} · G · HSB au glissé réel : la grille à l'écran ≡ la fonction de l'encre (aperçu), au bit, et l'encre suit`, '0 écart · encre ≡',
      { ouvert, reglage: reg, releve: relG.ok, ecart: luG, encre: encreG, encreAttendue },
      ouvert && reg?.h !== 0 && relG.ok && luG.pire === 0 && encreG?.join() === encreAttendue?.join())
    // La barre DIT la portée : les photos ajustées, la pleine, la verrouillée.
    j.cas(`${tag} · 8 · la barre NOMME la photo à 8 opérations (« Pixelliser ») et compte la verrouillée`, '8 · Pixelliser · verrouillé',
      portG, /8/.test(portG) && /Pixelliser/i.test(portG) && /verrouill/i.test(portG))
    await page.evaluate(() => window.__encre.ajustAppliquer())
    await frame(page, 4)
    const imG = await image(page, id)
    const pas1 = await pas(page)
    const relG2 = await attendreReleve(page, id)
    await frame(page, 3)
    const luG2 = pireEcart(await ecranEn(page, pts), orG)
    j.cas(`${tag} · G · « Appliquer » : la liste de la grille = [l'op HSB], UN pas d'annulation, l'écran inchangé au bit`, '1 op hsb · 1 pas · 0 écart',
      { liste: imG?.ajustements ?? null, pas: pas1 - pas0, ecart: luG2 },
      imG?.ajustements?.length === 1 && imG.ajustements[0].g === 'hsb' && imG.ajustements[0].h === reg?.h && pas1 - pas0 === 1 && relG2.ok && luG2.pire === 0)
    const im8 = await image(page, id8)
    const imV = await image(page, idV)
    j.cas(`${tag} · 8/V · la photo à 8 opérations et la photo verrouillée sont INTACTES`, '8 ops · aucune',
      { huit: im8?.ajustements?.length, verrou: imV?.ajustements }, im8?.ajustements?.length === 8 && imV?.ajustements === null)
    // K : la gardée de la grille est sa liste d'OUVERTURE (la neutre), pas un aperçu.
    j.cas(`${tag} · K · la clef gardée de la grille est celle de l'ouverture (neutre), jamais un aperçu`, 'gardée = empreinte seule',
      { garde: imG?.niveauGarde ?? null, img: imG?.img }, imG?.niveauGarde === imG?.img)

    // U : ⌘Z / ⇧⌘Z — l'encre ET la photo.
    await page.keyboard.press('Meta+z')
    const rU1 = await attendreReleve(page, id)
    await frame(page, 3)
    const u1 = pireEcart(await ecranEn(page, pts), cols)
    const encreU1 = trait === null ? null : await couleurTrait(page, trait)
    await page.keyboard.press('Meta+Shift+z')
    const rU2 = await attendreReleve(page, id)
    await frame(page, 3)
    const u2 = pireEcart(await ecranEn(page, pts), orG)
    const encreU2 = trait === null ? null : await couleurTrait(page, trait)
    j.cas(`${tag} · U · ⌘Z rend l'encre ET la photo d'avant (au bit), ⇧⌘Z les deux`, 'origine · aperçu',
      { undo: u1, encreU1, redo: u2, encreU2, releves: [rU1.ok, rU2.ok] },
      rU1.ok && rU2.ok && u1.pire === 0 && encreU1?.join() === encre0?.join() && u2.pire === 0 && encreU2?.join() === encreAttendue?.join())

    // X : un EXPORT PNG pendant l'aperçu sort la liste ENGAGÉE (garde T8b-2, mineur 1) ;
    // le DOCUMENT, lui, ne porte jamais l'aperçu (majeur).
    {
      const engage = await ecranEn(page, pts)
      const listeEngagee = JSON.stringify((await image(page, id))?.ajustements ?? null)
      await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
      await page.evaluate(() => window.__encre.ajustRegler({ h: -90, s: 20, b: 0 }))
      await attendreReleve(page, id)
      await frame(page, 3)
      const doc = JSON.stringify((await image(page, id))?.ajustements ?? null)
      const apercu = (await image(page, id))?.apercu ?? null
      const sous = pts.filter((_, i) => i % 37 === 0)
      const engSous = engage.filter((_, i) => i % 37 === 0)
      const png = await page.evaluate(async (p) => {
        const E = window.__encre
        const d = { cadre: 'vue', taille: 1, format: 'png', fond: true, qualite: 0.92, telecharger: false }
        const b = E.exporterPhotos ? await E.exporterPhotos(d) : E.exporter(d)
        if (!b.ok) return null
        return p.map(([x, y]) => E.exportPixel(x, y).slice(0, 3))
      }, sous)
      await page.evaluate(() => window.__encre.ajustAnnuler())
      await attendreReleve(page, id)
      await frame(page, 3)
      const ex = png === null ? null : pireEcart(png, engSous)
      j.cas(`${tag} · X · pendant l'aperçu : le document garde la liste engagée, un export PNG la sort (pas l'aperçu)`, 'document = engagée · aperçu à part · PNG ≡ engagé',
        { documentInchange: doc === listeEngagee, apercu: apercu !== null, png: ex },
        doc === listeEngagee && apercu !== null && ex !== null && ex.pire === 0)
    }
    // E : Échap pendant l'aperçu — la liste d'ouverture (celle d'après G) rendue.
    const avantE = (await image(page, id))?.ajustements ?? null
    const ecranAvantE = await ecranEn(page, pts)
    const echap = async (sab) => {
      if (sab) await sabotage(page, sab)
      try {
        await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
        await page.evaluate(() => window.__encre.ajustRegler({ h: 77, s: 30, b: 0 }))
        await attendreReleve(page, id)
        await frame(page, 3)
        await page.keyboard.press('Escape')
        await frame(page, 3)
        const rel = await attendreReleve(page, id)
        await frame(page, 3)
        const im = await image(page, id)
        return { actif: (await ajust(page)).actif, releve: rel.ok, memeListe: JSON.stringify(im?.ajustements ?? null) === JSON.stringify(avantE), ecart: pireEcart(await ecranEn(page, pts), ecranAvantE) }
      } finally {
        if (sab) await sabotage(page, Object.fromEntries(Object.keys(sab).map((k) => [k, false])))
      }
    }
    const e1 = await echap(null)
    j.cas(`${tag} · E · Échap pendant l'aperçu : la liste d'ouverture rendue, l'écran d'avant au bit`, 'même liste · 0 écart',
      e1, e1.actif === false && e1.releve && e1.memeListe && e1.ecart.pire === 0)
    if (!temoin) {
      const c = await echap({ ajustPhotoSansAnnulation: true })
      j.cas('CP · ajustPhotoSansAnnulation : Échap rend la liste d\'ouverture', 'même liste', c, c.memeListe && c.ecart.pire === 0, { contrePreuve: true })
      // Remise : la liste d'ouverture reposée à la main si le sabotage l'a laissée, et
      // l'aperçu resté en place effacé par une ouverture-annulation normale.
      await page.evaluate(([i, l]) => {
        const E = window.__encre
        if (JSON.stringify(E.image(i).ajustements) !== JSON.stringify(l)) E.ajustementsPhotos([i], l)
        E.ajustOuvrir('hsb')
        E.ajustAnnuler()
      }, [id, avantE])
      await attendreReleve(page, id)
      await frame(page, 3)
    }

    // C : Courbes puis Carte de dégradé, appliquées.
    for (const [effet, regler, nom] of [
      ['curves', (p) => p.evaluate(() => window.__encre.ajustCourbe('r', [{ x: 0, y: 0 }, { x: 128, y: 200 }, { x: 255, y: 255 }])), 'Courbes'],
      ['gradient', (p) => p.evaluate(() => window.__encre.ajustPreset(window.__encre.ajustPresets()[2])), 'Carte de dégradé'],
    ]) {
      const avant = await ecranEn(page, pts)
      await page.evaluate((e) => window.__encre.ajustOuvrir(e), effet)
      await regler(page)
      await frame(page, 3)
      // L'oracle : la fonction de l'encre appliquée à ce que l'écran montrait.
      const or = await oracleMenu(page, avant)
      await page.evaluate(() => window.__encre.ajustAppliquer())
      const rel = await attendreReleve(page, id)
      await frame(page, 3)
      const lu = pireEcart(await ecranEn(page, pts), or)
      const im = await image(page, id)
      const derniere = im?.ajustements?.[im.ajustements.length - 1]?.g ?? null
      j.cas(`${tag} · C · ${nom} appliquée : la grille ≡ la fonction de l'encre, au bit ; une op AJOUTÉE`, `0 écart · ${effet === 'curves' ? 'lut-canaux' : 'lut-luma'}`,
        { releve: rel.ok, ecart: lu, ops: im?.ajustements?.length ?? null, derniere },
        rel.ok && lu.pire === 0 && derniere === (effet === 'curves' ? 'lut-canaux' : 'lut-luma'))
    }
    j.cas(`${tag} · A · aucune exception dans la page`, '0', erreurs.slice(0, 3), erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

/* ───────────── session A′ : le plafond (contre-preuve) et le lot ───────────── */

async function sessionCP(j, base) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page, cdp } = s
  try {
    await frame(page, 6)
    await vue(page, W / 2, H / 2, 1)
    await geste(cdp, segment(150, 600, 700, 620, 24, 0.8), { type: 'pen' })
    await frame(page, 4)
    const id = await poser(page, GRILLE, 'grille.png', M_GRILLE, { filtre: 'net' })
    const id8 = await poser(page, png(8, 6, () => [200, 120, 40, 255], { alpha: false }), 'huit.png', [10, 0, 900, 0, 10, 150, 0, 0, 1])
    await page.evaluate(([a, h]) => window.__encre.ajustementsPhotos([a], h), [id8, Array.from({ length: 8 }, () => ({ g: 'inverser' }))])
    await attendreReleve(page, id)
    // Plafond saboté : la 9e s'ajoute.
    await sabotage(page, { ajustPhotoSansPlafond: true })
    await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
    await page.evaluate(() => window.__encre.ajustRegler({ h: 40, s: 0, b: 0 }))
    await frame(page, 3)
    await page.evaluate(() => window.__encre.ajustAppliquer())
    await sabotage(page, { ajustPhotoSansPlafond: false })
    const n8 = (await image(page, id8))?.ajustements?.length ?? null
    j.cas('CP · ajustPhotoSansPlafond : la photo à 8 opérations reste à 8', '8', n8, n8 === 8, { contrePreuve: true })
    // Lot saboté : ⌘Z ne rend que l'encre.
    await sabotage(page, { ajustPhotoSansLot: true })
    // La liste ENGAGÉE avant le menu (l'aperçu, lui, en porte une de plus).
    const avant = (await image(page, id))?.ajustements?.length ?? 0
    await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
    await page.evaluate(() => window.__encre.ajustRegler({ h: -60, s: 0, b: 0 }))
    await frame(page, 3)
    await page.evaluate(() => window.__encre.ajustAppliquer())
    await sabotage(page, { ajustPhotoSansLot: false })
    await frame(page, 3)
    await page.keyboard.press('Meta+z')
    await frame(page, 4)
    const apres = (await image(page, id))?.ajustements?.length ?? 0
    j.cas('CP · ajustPhotoSansLot : ⌘Z rend aussi la liste de la photo', `${avant} op(s)`, { avant, apres }, apres === avant, { contrePreuve: true })
  } finally {
    await s.fermer()
  }
}

/* ───────────────────────────── session S ───────────────────────────── */

/** S : une ÉCRITURE DISQUE pendant le mode (un vol, un pagehide écrivent les objets
 * qu'ils touchent), puis le rechargement : la photo revient avec sa liste ENGAGÉE,
 * jamais l'aperçu (garde T8b-2, majeur). Base réelle (persistance active). */
async function sessionS(j, base, tag, temoin) {
  const tour = async (sab) => {
    const s = await ouvrir({ base, w: W, h: H })
    const { page } = s
    try {
      await frame(page, 6)
      await vue(page, W / 2, H / 2, 1)
      if (sab) await sabotage(page, sab)
      // Un contenu NEUF par tour : la photo se retrouve par son EMPREINTE après le
      // rechargement (les ids du document relu ne sont pas promis).
      const g = Math.floor(Math.random() * 250)
      const buf = png(32, 16, (x, y) => [...couleurDe(y * 32 + x).slice(0, 2), (couleurDe(y * 32 + x)[2] + g) & 255, 255], { alpha: false })
      const id = await poser(page, buf, `s-${g}.png`, M_GRILLE, { filtre: 'net' })
      const img = (await image(page, id)).img
      await attendreReleve(page, id)
      await page.evaluate(() => window.__encre.flushEcritures())
      await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
      await page.evaluate(() => window.__encre.ajustRegler({ h: 60, s: 0, b: 0 }))
      await attendreReleve(page, id)
      await frame(page, 3)
      // L'écriture forcée PENDANT le mode, puis le rechargement sans sortir du mode.
      await page.evaluate((i) => window.__encre.ecrireTrait?.(i), id)
      await dodo(1200)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await frame(page, 6)
      // Le document se recharge de la base en différé : la photo attendue ≤ 10 s.
      const trouver = () => page.evaluate((im) => {
        const s = window.__encre.strokes.find((x) => !x.deleted && x.forme === 'image' && x.img === im)
        return s === undefined ? 'absente' : (s.ajustements ?? null)
      }, img)
      let relu = await trouver()
      for (let k = 0; k < 50 && relu === 'absente'; k++) {
        await dodo(200)
        relu = await trouver()
      }
      return { relu }
    } finally {
      await s.fermer()
    }
  }
  const r = await tour(null)
  j.cas(`${tag} · S · écriture disque PENDANT l'aperçu puis rechargement : la photo revient SANS l'aperçu (liste engagée = aucune)`, 'null', r, r.relu === null)
  if (!temoin) {
    const c = await tour({ apercuDansLeDocument: true })
    j.cas('CP · apercuDansLeDocument : rechargée, la photo revient sans l\'aperçu', 'null', c, c.relu === null, { contrePreuve: true })
  }
}

/* ───────────────────────────── session P ───────────────────────────── */

async function sessionP(j, base, tag) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page } = s
  try {
    await frame(page, 6)
    await vue(page, W / 2, H / 2, 1)
    await page.evaluate(() => window.__encre.stack.addLayer())
    const id = await poser(page, GRILLE, 'grille.png', M_GRILLE, { filtre: 'net' })
    await attendreReleve(page, id)
    await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
    const ouvert = (await ajust(page)).actif === true
    await page.evaluate(() => window.__encre.ajustRegler({ h: 50, s: 0, b: 0 }))
    await frame(page, 3)
    await page.evaluate(() => window.__encre.ajustAppliquer?.())
    await frame(page, 3)
    const im = await image(page, id)
    j.cas(`${tag} · P · un calque de photos SEULES : l'ajustement s'ouvre et s'applique`, 'ouvert · 1 op',
      { ouvert, liste: im?.ajustements ?? null }, ouvert && im?.ajustements?.length === 1)
  } finally {
    await s.fermer()
  }
}

/* ───────────────────────────── session R ───────────────────────────── */

const importerDouze = (page) =>
  page.evaluate(async () => {
    const w = 4000
    const h = 3000
    const cv = new OffscreenCanvas(w, h)
    const g = cv.getContext('2d')
    const d = g.createImageData(w, h)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 4
        d.data[k] = (x * 7 + y) & 255
        d.data[k + 1] = (y * 5 + (x >> 3)) & 255
        d.data[k + 2] = (x ^ y) & 255
        d.data[k + 3] = 255
      }
    }
    g.putImageData(d, 0, 0)
    const b = await cv.convertToBlob({ type: 'image/jpeg', quality: 0.92 })
    const b64 = await new Promise((ok) => {
      const fr = new FileReader()
      fr.onload = () => ok(String(fr.result).split(',')[1])
      fr.readAsDataURL(b)
    })
    return window.__encre.images.importer(b64, 'douze-mpx.jpg', 'image/jpeg')
  })

async function sessionR(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page, cdp } = s
  try {
    await frame(page, 6)
    await vue(page, 0, 0, 1)
    const r = await importerDouze(page)
    if (!r.ok) throw new Error('import 12 Mpx refusé : ' + r.raison)
    const p = await page.evaluate((o) => window.__encre.poserImage(o), { img: r.img, m: [1, 0, -2000, 0, 1, -1500, 0, 0, 1] })
    const id = p.id
    const plein = await attendreReleve(page, id, 4000, 90000)
    const pts = []
    for (let a = 1; a <= 5; a++) for (let b = 1; b <= 3; b++) pts.push([(W * a) / 6 + 0.5, (H * b) / 4 + 0.5])
    const tour = async (sab) => {
      if (sab) await sabotage(page, sab)
      try {
        await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
        const t0 = Date.now()
        await page.evaluate(() => window.__encre.ajustRegler({ h: 33, s: 0, b: 0 }))
        // L'aperçu : sa première relève (temps de l'aperçu réduit), puis 3 s pour
        // voir jusqu'où il monte — ≤ 512 tant qu'on n'a pas appliqué.
        let apercu = null
        for (let k = 0; k < 400; k++) {
          const im = await image(page, id)
          if (im?.niveauCle !== undefined && im.niveauMontre === im.niveauCle) {
            apercu = { cote: im.niveauCote, ms: Date.now() - t0, coteMax: im.niveauCote }
            break
          }
          await frame(page, 1)
        }
        const tm = Date.now()
        while (apercu !== null && Date.now() - tm < 3000) {
          await dodo(150)
          const im = await image(page, id)
          if (im.niveauMontre === im.niveauCle) apercu.coteMax = Math.max(apercu.coteMax, im.niveauCote)
        }
        // Les surcouches (toast, barre) masquées pour les captures : seule la toile compte.
        await page.evaluate(() => {
          const st = document.createElement('style')
          st.id = 'banc-sans-surcouche'
          st.textContent = '#ajust-barre, #toast { visibility: hidden !important; }'
          document.head.append(st)
        })
        const avant = await ecranEn(page, pts)
        const t1 = Date.now()
        await page.evaluate(() => window.__encre.ajustAppliquer())
        const vus = []
        let fait = false
        for (let k = 0; k < 300 && !fait; k++) {
          vus.push(await ecranEn(page, pts))
          const im = await image(page, id)
          fait = im?.niveauCle !== undefined && im.niveauMontre === im.niveauCle && im.niveauCote >= 4000
          if (Date.now() - t1 > 90000) break
          await frame(page, 1)
        }
        const pleineMs = Date.now() - t1
        await frame(page, 4)
        const apres = await ecranEn(page, pts)
        const egales = (a, b) => a.every((c, i) => c.join() === b[i].join())
        const etrangeres = vus.filter((v) => !egales(v, avant) && !egales(v, apres)).length
        await page.evaluate(() => document.getElementById('banc-sans-surcouche')?.remove())
        return { apercu, pleine: { fait, ms: pleineMs }, captures: vus.length, etrangeres }
      } finally {
        if (sab) await sabotage(page, Object.fromEntries(Object.keys(sab).map((k) => [k, false])))
      }
    }
    const t = await tour(null)
    j.cas(`${tag} · R · 12 Mpx : l'aperçu cuit à ≤ 512 px, « Appliquer » monte au plein sans trou — temps MESURÉS`, 'aperçu ≤ 512 · plein 4 000 · 0 capture étrangère',
      { prealable: plein.ok, ...t }, plein.ok && t.apercu !== null && t.apercu.coteMax <= 512 && t.pleine.fait && t.etrangeres === 0)
    if (!temoin) {
      await page.keyboard.press('Meta+z')
      await attendreReleve(page, id, 4000, 90000)
      const c = await tour({ apercuPleineResolution: true })
      j.cas('CP · apercuPleineResolution : l\'aperçu cuit à ≤ 512 px', '≤ 512', c.apercu, c.apercu !== null && c.apercu.coteMax <= 512, { contrePreuve: true })
    }
    // D : DIX CRANS dans la même frame (un glissé rapide) — l'aperçu ne suit que le
    // dernier : UNE cuisson d'aperçu haute (512) menée au bout, aucune pour les autres.
    // Puis dix crans une frame sur deux : MESURÉ (faites, annulées) — sur une machine
    // rapide, chaque aperçu de 512 finit avant le cran suivant, rien à annuler.
    const c0 = await page.evaluate(() => window.__encre.imagesRendu().cuisson ?? null)
    await page.evaluate(() => {
      const E = window.__encre
      E.ajustOuvrir('hsb')
      for (let k = 0; k < 10; k++) E.ajustRegler({ h: 10 + k * 7, s: 0, b: 0 })
    })
    const relD = await attendreReleve(page, id, 1, 60000)
    await dodo(500)
    const c1 = await page.evaluate(() => window.__encre.imagesRendu().cuisson ?? null)
    const d = c0 === null || c1 === null ? null : { faitesHautes: c1.faitesHautes - c0.faitesHautes, annulees: c1.annulees - c0.annulees, h: (await image(page, id))?.apercu?.at(-1)?.h ?? null }
    await page.evaluate(() => window.__encre.ajustAnnuler())
    await attendreReleve(page, id, 1, 60000)
    j.cas(`${tag} · D · dix crans dans une frame : l'aperçu ne cuit que le DERNIER (une cuisson haute)`, '1 cuisson haute · h = 73',
      { releve: relD.ok, ...d }, relD.ok && d !== null && d.faitesHautes === 1 && d.h === 73)
    const c2 = await page.evaluate(() => window.__encre.imagesRendu().cuisson ?? null)
    await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
    for (let k = 0; k < 10; k++) {
      await page.evaluate((h) => window.__encre.ajustRegler({ h, s: 0, b: 0 }), 15 + k * 7)
      await frame(page, 2)
    }
    await attendreReleve(page, id, 1, 60000)
    await dodo(500)
    const c3 = await page.evaluate(() => window.__encre.imagesRendu().cuisson ?? null)
    await page.evaluate(() => window.__encre.ajustAnnuler())
    j.cas(`${tag} · D′ · dix crans une frame sur deux : cuissons d'aperçu faites / annulées (MESURE)`, 'mesure déclarée',
      c2 === null || c3 === null ? null : { faites: c3.faites - c2.faites, annulees: c3.annulees - c2.annulees }, c2 !== null && c3 !== null)
  } finally {
    await s.fermer()
  }
}

/* ───────────────────────────── session M ───────────────────────────── */

async function sessionM(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=8000' })
  const { page, cdp } = s
  try {
    await frame(page, 6)
    const couvrir = async () => {
      await vue(page, 0, 0, 0.05)
      for (let k = 0; k < 120; k++) {
        await dodo(250)
        if (await page.evaluate(() => window.__encre.stack.chunksCaches && window.__encre.tiles.coverageComplete)) break
      }
      await frame(page, 6)
    }
    /** Un glissé de ~2 s (120 crans), frames lues par rAF ; cuissons de tuiles comptées. */
    const mesure = async () => {
      await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
      await page.evaluate(() => {
        const m = (window.__bancM = { dts: [], fin: false })
        let t = performance.now()
        const tic = (n) => {
          m.dts.push(n - t)
          t = n
          if (!m.fin) requestAnimationFrame(tic)
        }
        requestAnimationFrame(tic)
      })
      const cu0 = await page.evaluate(() => window.__encre.tiles.cuissons)
      await glisser(cdp, 300, 900, 760, 120)
      await frame(page, 4)
      const cu1 = await page.evaluate(() => window.__encre.tiles.cuissons)
      const m = await page.evaluate(() => {
        const x = window.__bancM
        x.fin = true
        const d = x.dts.slice(2).sort((a, b) => a - b)
        return { n: d.length, mediane: +d[Math.floor(d.length / 2)].toFixed(1), max: +d[d.length - 1].toFixed(1) }
      })
      // PRÉMISSE : les photos suivaient bien l'aperçu (une liste posée en mémoire).
      const enApercu = await page.evaluate(() => {
        const E = window.__encre
        return E.strokes.filter((x) => !x.deleted && x.forme === 'image' && (E.image(x.id).apercu ?? x.ajustements) !== null).length
      })
      await page.evaluate(() => window.__encre.ajustAnnuler())
      await frame(page, 4)
      return { ...m, cuissonsTuiles: cu1 - cu0, enApercu }
    }
    // SANS photos d'abord : le même calque d'encre (8 000 traits), le même glissé.
    await couvrir()
    const sans = await mesure()
    // Puis dix photos de 1 200 × 800 posées sur ce calque, en vue dense — UNIES par
    // bandes de 100 texels (une lecture à ±1 texel près ne change pas de couleur).
    const ids = []
    for (let k = 0; k < 10; k++) {
      const buf = png(1200, 800, (x, y) => [(Math.floor(x / 100) * 20 + k * 20) & 255, (Math.floor(y / 100) * 30) & 255, (k * 25) & 255, 255], { alpha: false })
      ids.push(await poser(page, buf, `m${k}.png`, [4, 0, -24000 + (k % 5) * 10000, 0, 4, -8000 + Math.floor(k / 5) * 6000, 0, 0, 1]))
    }
    await couvrir()
    const avec = await mesure()
    // X-DENSE : un export PNG (densité ×2 : ses tuiles se CUISENT pour la capture)
    // pendant un aperçu ≡ l'écran ENGAGÉ — jamais l'aperçu à 512.
    const xDense = async (sab) => {
      if (sab) await sabotage(page, sab)
      try {
        // La photo 7 est en plein écran à ×0,05 (x 440-680, y 300-460 px).
        const pts = await centres(page, ids[7], [[650, 450], [250, 150], [950, 650]])
        const engage = await ecranEn(page, pts)
        await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
        await page.evaluate(() => window.__encre.ajustRegler({ h: 120, s: 0, b: 0 }))
        await frame(page, 4)
        await dodo(1500)
        const exp = await page.evaluate(async (p) => {
          const E = window.__encre
          const d = { cadre: 'vue', taille: 2, format: 'png', fond: true, qualite: 0.92, telecharger: false }
          const b = E.exporterPhotos ? await E.exporterPhotos(d) : E.exporter(d)
          if (!b.ok) return null
          return p.map(([x, y]) => E.exportPixel(x * 2, y * 2).slice(0, 3))
        }, pts)
        await page.evaluate(() => window.__encre.ajustAnnuler())
        await frame(page, 4)
        return { engage, exp, ecart: exp === null ? null : pireEcart(exp, engage) }
      } finally {
        if (sab) await sabotage(page, Object.fromEntries(Object.keys(sab).map((k) => [k, false])))
      }
    }
    const xd = await xDense(null)
    j.cas(`${tag} · X-dense · un PNG exporté en vue dense pendant l'aperçu ≡ l'écran ENGAGÉ`, '≤ 3/255', xd, xd.ecart !== null && xd.ecart.pire <= 3)
    if (!temoin) {
      const c = await xDense({ tuileCaptureMontree: true })
      j.cas('CP · tuileCaptureMontree : le PNG en vue dense ≡ l\'écran engagé', '≤ 3/255', c, c.ecart !== null && c.ecart.pire <= 3, { contrePreuve: true })
    }
    j.cas(`${tag} · M · vue dense, glissé de 2 s : frames AVEC photos contre SANS (médiane, max) ; 0 cuisson de tuile due aux photos`, 'médiane +≤ 2 ms · cuissons comme sans',
      { avec, sans }, avec.enApercu === 10 && avec.mediane - sans.mediane <= 2 && avec.cuissonsTuiles <= sans.cuissonsTuiles)
  } finally {
    await s.fermer()
  }
}

async function jouerSur(j, base, tag, temoin) {
  if (SESSIONS.includes('A')) {
    await sessionA(j, base, tag, temoin)
    if (!temoin) await sessionCP(j, base)
  }
  if (SESSIONS.includes('P')) await sessionP(j, base, tag)
  if (SESSIONS.includes('S')) await sessionS(j, base, tag, temoin)
  if (SESSIONS.includes('R')) await sessionR(j, base, tag, temoin)
  if (SESSIONS.includes('M')) await sessionM(j, base, tag, temoin)
}

await jouer('banc:image-ajust-geste — image-T8b-2, le menu Ajustements sur les photos', async (j) => {
  await jouerSur(j, URL_TESTE, 'patch', false)
})
if (URL_TEMOIN !== null) {
  await jouer('banc:image-ajust-geste — TÉMOIN (doit être ROUGE)', async (j) => {
    await jouerSur(j, URL_TEMOIN, 'témoin', true)
  })
}
