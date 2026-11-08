/**
 * BANC DE image-T8b-1 — LES AJUSTEMENTS EXACTS D'UNE PHOTO, CUITS DANS SES NIVEAUX
 * (calque-image ; `docs/calque-image/spec.md` § 1.4 et § 10, décision du 08/11
 * révisée après la garde : EXACTS AU BIT, cuits au Worker).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * Une photo n'était pas ajustable (« leur ajustement de couleur viendra plus
 * tard »). image-T8b-1 pose le MOTEUR : une liste d'opérations par photo (HSB,
 * Balance, Inverser, Courbes, Carte de dégradé), CUITE dans les niveaux de la
 * photo par le Worker du décodeur, texel par texel, avec les formules MÊMES de
 * l'encre (`ajust-pur.ts`, une seule écriture — leçon n°66). L'oracle est donc la
 * même fonction que la cuisson : l'écart attendu est NUL, HSB compris.
 *
 * ═══════════════════ CE QU'IL MESURE (headless, Chrome caché) ═══════════════════
 *
 * Session A (`?seed=1`, ×1) — une photo de 32 × 16 texels : les 512 couleurs de la
 * grille 8 × 8 × 8 (0, 36, 73, … 255 par canal), un texel chacune, filtre Net :
 *  N. NEUTRE : la photo sans ajustement ≡ ses couleurs AU BIT, et la capture de sa
 *     boîte ≡ celle du TÉMOIN au bit (octets PNG identiques) ; après un ajustement
 *     annulé (⌘Z), ≡ la capture d'avant au bit.
 *  O. ORACLE : pour chaque opération (HSB ×4 réglages dont le pire de la version
 *     shader, Balance, Inverser, Courbes par LUT, Carte de dégradé par LUT) et une
 *     COMPOSITION de trois, les 512 texels lus à l'écran ≡ la fonction JS
 *     (`__encre.ajustOracle`) — écart 0 sur les 512, après la RELÈVE (le niveau
 *     cuit arrivé et montré).
 *  U. ⌘Z rend les couleurs d'origine au bit, ⇧⌘Z la composition au bit.
 *  E. EXPORTS : PNG ≡ oracle au bit ; SVG (photo ajustée rastérisée, dite au
 *     devis) — rééchantillonnée par la rastérisation, mesurée.
 * Session B (`?seed=8000`, ×0,05, champ lointain) :
 *  T. TUILE : la photo ajustée ≡ oracle dans le champ lointain, au bit.
 * Session C (base réelle) :
 *  P. PERSISTANCE : la liste relue après rechargement ; la photo sans ajustement n'a
 *     PAS de clef `ajustements` sur le disque.
 *  F. `.encre` exporté, réimporté : la liste relue.
 * Session D (`?seed=1`, ×1) — une photo de 12 Mpx (4 000 × 3 000, JPEG fait dans la
 * page, bruitée : presque chaque texel est une couleur neuve, le PIRE cas du cache) :
 *  M. LA CUISSON au Worker, mesurée : le niveau plein décodé sans liste, avec HSB
 *     seul, avec la composition (une MESURE déclarée, pas un seuil).
 *  R. LA RELÈVE SANS TROU : de l'engagement à l'arrivée du niveau cuit, chaque
 *     capture montre l'ancien niveau ou le neuf — jamais le papier, jamais une
 *     vignette floue (aucun fondu, aucun trou).
 *  L. Aucune tâche > 50 ms sur le fil principal de l'engagement à la relève.
 * Contre-preuves : `imageSabotage.ajustSansRecuisson` (O tombe : le niveau n'est
 * pas recuit), `ajustSansTuile` (T tombe), `ajustSansPersistance` (P tombe),
 * `ajustSansReleve` (R tombe : la clef neuve montrée avant son niveau).
 * Témoin : `ENCRE_URL_TEMOIN` (c3d282e, avant image-T8b) — ROUGE (aucun ajustement),
 * et la référence du neutre au bit.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-image-ajustements.mjs
 */
import { frame, jouer, ouvrir } from './harnais.mjs'
import { png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:image-ajustements — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

/* ─────────────── la grille et les opérations, ANNONCÉES ─────────────── */

const NIV = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => Math.round((k * 255) / 7))
/** Le texel (x, y) de la photo : couleur n° y·32 + x de la grille. */
function couleurDe(i) {
  return [NIV[(i >> 6) & 7], NIV[(i >> 3) & 7], NIV[i & 7]]
}
const IMG = png(32, 16, (x, y) => [...couleurDe(y * 32 + x), 255], { alpha: false })
/** Une LUT de 768 octets, trois courbes différentes (Courbes). */
const LUT_CANAUX = [
  ...Array.from({ length: 256 }, (_, x) => Math.round(255 * Math.pow(x / 255, 0.6))),
  ...Array.from({ length: 256 }, (_, x) => 255 - x),
  ...Array.from({ length: 256 }, (_, x) => Math.min(255, Math.round(x * 1.4))),
]
/** Une carte de dégradé : bleu nuit → orange → crème, par luminance. */
const LUT_LUMA = (() => {
  const a = [20, 30, 80]
  const b = [230, 120, 40]
  const c = [250, 240, 220]
  const r = [[], [], []]
  for (let x = 0; x < 256; x++) {
    const t = x / 255
    const [p, q, u] = t < 0.5 ? [a, b, t * 2] : [b, c, (t - 0.5) * 2]
    for (let k = 0; k < 3; k++) r[k].push(Math.round(p[k] + (q[k] - p[k]) * u))
  }
  return [...r[0], ...r[1], ...r[2]]
})()
const CAS = [
  { nom: 'HSB h +37° s −40 %', ops: [{ g: 'hsb', h: 37, s: -40, b: 0 }] },
  { nom: 'HSB h −120° s +55 % b +25 %', ops: [{ g: 'hsb', h: -120, s: 55, b: 25 }] },
  { nom: 'HSB b −60 %', ops: [{ g: 'hsb', h: 0, s: 0, b: -60 }] },
  { nom: 'Balance (9 canaux)', ops: [{ g: 'balance', v: [40, -20, 10, -35, 25, 0, 15, -50, 30] }] },
  { nom: 'Inverser', ops: [{ g: 'inverser' }] },
  { nom: 'Courbes (LUT par canal)', ops: [{ g: 'lut-canaux', lut: LUT_CANAUX }] },
  { nom: 'Carte de dégradé (LUT par luminance)', ops: [{ g: 'lut-luma', lut: LUT_LUMA }] },
  { nom: 'HSB h +90° s +30 % b −10 % (le pire de la version shader)', ops: [{ g: 'hsb', h: 90, s: 30, b: -10 }] },
  {
    nom: 'COMPOSITION HSB → Balance → Courbes',
    ops: [{ g: 'hsb', h: 90, s: 30, b: -10 }, { g: 'balance', v: [0, 30, 0, 0, 0, -40, 20, 0, 0] }, { g: 'lut-canaux', lut: LUT_CANAUX }],
  },
]

/* ───────────────────────────── outillage ───────────────────────────── */

const b64 = (buf) => buf.toString('base64')
const sabotage = (page, nom, o) => page.evaluate(([n, s]) => Object.assign(window.__encre[n], s), [nom, o])
const vue = (page, x, y, z) => page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])

async function poser(page, buf, nom, m, filtre) {
  const r = await page.evaluate(([b, n]) => window.__encre.images.importer(b, n, 'image/png'), [b64(buf), nom])
  if (!r.ok) throw new Error('import refusé : ' + r.raison)
  const p = await page.evaluate((o) => window.__encre.poserImage(o), { img: r.img, m, ...(filtre ? { filtre } : {}) })
  if (!p.ok) throw new Error('pose refusée : ' + p.raison)
  return p.id
}
/** Le centre ÉCRAN des texels (x, y) donnés de la photo `id`. */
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
/** L'oracle : les opérations appliquées EN JS — la fonction même que le Worker
 * cuit (`ajust-pur.ts`, `__encre.ajustOracle`). */
const oracle = (page, ops, cols) =>
  page.evaluate(([o, cs]) => cs.map((c) => {
    let v = (c[0] << 16) | (c[1] << 8) | c[2]
    // Témoin (avant image-T8b) : pas d'oracle — l'identité, ses cas rougissent.
    for (const op of o) v = window.__encre.ajustOracle ? window.__encre.ajustOracle(op, v) : v
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
  }), [ops, cols])
/** Le pire écart (en 1/255) entre deux listes de couleurs, et combien diffèrent. */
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
const egales = (a, b) => a.length === b.length && a.every((c, i) => c[0] === b[i][0] && c[1] === b[i][1] && c[2] === b[i][2])
/**
 * LA RELÈVE FAITE : la photo montre sa clef VOULUE (le niveau cuit de sa liste est
 * arrivé), d'au moins `coteMin` texels de côté. Le témoin n'a pas de clef : rendu
 * tout de suite, ses cas rougissent d'eux-mêmes.
 */
async function attendreReleve(page, id, coteMin = 1, maxMs = 30000) {
  const t0 = Date.now()
  for (;;) {
    const im = await page.evaluate((i) => window.__encre.image(i), id)
    if (im === null || im.niveauCle === undefined) return { ok: false, temoin: true }
    if (im.niveauMontre === im.niveauCle && im.niveauCote >= coteMin) return { ok: true, ms: Date.now() - t0 }
    if (Date.now() - t0 > maxMs) return { ok: false, ms: Date.now() - t0, cle: im.niveauCle, montre: im.niveauMontre, cote: im.niveauCote }
    await frame(page, 2)
  }
}
async function pixelsPng(page, pts) {
  return page.evaluate(async (p) => {
    const E = window.__encre
    const d = { cadre: 'vue', taille: 1, format: 'png', fond: true, qualite: 0.92, telecharger: false }
    const b = E.exporterPhotos ? await E.exporterPhotos(d) : E.exporter(d)
    if (!b.ok) return null
    return p.map(([x, y]) => E.exportPixel(x, y).slice(0, 3))
  }, pts)
}
const pixelsSvg = (page, texte, pts) =>
  page.evaluate(async ([t, p, w, h]) => {
    const url = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }))
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = w
      cv.height = h
      const g = cv.getContext('2d', { willReadFrequently: true })
      g.drawImage(img, 0, 0, w, h)
      return p.map(([x, y]) => Array.from(g.getImageData(Math.round(x), Math.round(y), 1, 1).data).slice(0, 3))
    } finally {
      URL.revokeObjectURL(url)
    }
  }, [texte, pts, W, H])
const ajuster = (page, id, ops) => page.evaluate(([i, o]) => (window.__encre.ajustementsPhotos ? window.__encre.ajustementsPhotos([i], o) : { ok: false, raison: 'absent' }), [id, ops])

/**
 * UNE ANNULATION MESURÉE (⌘Z ou ⇧⌘Z au clavier) : combien de frames de la touche
 * à la relève (la photo montre sa clef voulue), et combien de DÉCODAGES le Worker
 * a reçus entre-temps (0 = la clef était gardée en résidence, aucune recuisson).
 */
async function annulerMesure(page, id, touche) {
  const decodages = () => page.evaluate(() => window.__encre.imagesRendu().residence?.decodages ?? null)
  const d0 = await decodages()
  await page.evaluate((i) => {
    const E = window.__encre
    const m = (window.__bancU = { f: 0, kd: -1, rel: -1 })
    const tic = () => {
      m.f++
      const im = E.image(i)
      if (m.kd >= 0 && m.rel < 0 && im.niveauCle !== undefined && im.niveauMontre === im.niveauCle) m.rel = m.f
      if (m.f < 900 && m.rel < 0) requestAnimationFrame(tic)
    }
    addEventListener('keydown', () => { if (m.kd < 0) m.kd = m.f }, { capture: true, once: true })
    requestAnimationFrame(tic)
  }, id)
  await page.keyboard.press(touche)
  const rel = await attendreReleve(page, id)
  await frame(page, 2)
  const m = await page.evaluate(() => window.__bancU)
  const d1 = await decodages()
  return { releve: rel.ok, frames: m.rel >= 0 && m.kd >= 0 ? m.rel - m.kd : null, decodages: d0 === null || d1 === null ? null : d1 - d0 }
}

/* ───────────────────────────── session A ───────────────────────────── */

/** La scène de la session A (patch ou témoin) : la grille posée, ses 512 centres. */
async function sceneGrille(page) {
  await frame(page, 6)
  await vue(page, 500, 400, 1)
  // 32 × 16 texels de 36 px, centrés en (500, 400).
  const id = await poser(page, IMG, 'grille.png', [36, 0, 500 - 576, 0, 36, 400 - 288, 0, 0, 1], 'net')
  await dodo(600)
  await frame(page, 6)
  const texels = []
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) texels.push([x, y])
  const pts = await centres(page, id, texels)
  return { id, pts }
}
/** La boîte de la grille à l'écran (32 × 36 par 16 × 36 px autour de (500, 400)), en PNG. */
// Sans la barre latérale (x < 100) : ses boutons Annuler / Rétablir changent d'état
// avec l'historique, la photo non.
const CLIP = { x: 100, y: 400 - 288 + 2, width: 500 + 576 - 100 - 2, height: 576 - 4 }
const capturerBoite = async (page) => (await page.screenshot({ type: 'png', clip: CLIP })).toString('base64')

/** LA CAPTURE NEUTRE DU TÉMOIN : la même scène, au bit — la référence du cas N. */
async function neutreTemoin() {
  const s = await ouvrir({ base: URL_TEMOIN, w: W, h: H, query: '?seed=1' })
  try {
    await sceneGrille(s.page)
    return await capturerBoite(s.page)
  } finally {
    await s.fermer()
  }
}

async function sessionA(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page } = s
  const erreurs = []
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
  page.on('pageerror', (e) => erreurs.push(String(e)))
  try {
    const { id, pts } = await sceneGrille(page)
    const cols = pts.map((_, i) => couleurDe(i))
    const base0 = await ecranEn(page, pts)
    const e0 = pireEcart(base0, cols)
    j.cas(`${tag} · N · prémisse : les 512 texels lus à l'écran sans ajustement ≡ leurs couleurs, AU BIT`, '0 écart', e0, e0.pire === 0)
    const boite0 = await capturerBoite(page)
    if (!temoin) {
      if (URL_TEMOIN === null) j.nonJoue(`${tag} · N · photo neutre ≡ témoin au bit`, 'ENCRE_URL_TEMOIN absent')
      else {
        const bt = await neutreTemoin()
        j.cas(`${tag} · N · la boîte de la photo NEUTRE ≡ celle du témoin (c3d282e), octets PNG identiques`, 'identiques', { egales: bt === boite0, octets: [boite0.length, bt.length] }, bt === boite0)
      }
    }
    /** Un tour : la liste posée, la relève attendue, l'écran lu, l'oracle, la liste ôtée. */
    const tour = async (ops, sab) => {
      if (sab) await sabotage(page, 'imageSabotage', sab)
      try {
        const r = await ajuster(page, id, ops)
        const rel = sab ? (await frame(page, 6), { ok: true }) : await attendreReleve(page, id)
        await frame(page, 3)
        const lu = await ecranEn(page, pts)
        const or = await oracle(page, ops, cols)
        await ajuster(page, id, null)
        if (sab) await sabotage(page, 'imageSabotage', Object.fromEntries(Object.keys(sab).map((k) => [k, false])))
        await attendreReleve(page, id)
        await frame(page, 3)
        return { pose: r.ok === true, releve: rel.ok, releveMs: rel.ms, ...pireEcart(lu, or) }
      } finally {
        if (sab) await sabotage(page, 'imageSabotage', Object.fromEntries(Object.keys(sab).map((k) => [k, false])))
      }
    }
    for (const c of CAS) {
      const r = await tour(c.ops, null)
      j.cas(`${tag} · O · ${c.nom} : les 512 texels à l'écran ≡ la fonction de l'encre (ajust-pur.ts)`, '0 écart sur 512 · relève', r, r.pose && r.releve && r.pire === 0)
    }
    // K : deux listes de suite — la seconde UNE frame après la première, avant sa
    // relève (son niveau est en route) — puis la relève : la résidence ne garde, pour
    // cet original, que la clef MONTRÉE (ni la neutre, ni la première, oubliées).
    {
      const img = (await page.evaluate((i) => window.__encre.image(i), id)).img
      const deux = await page.evaluate(([i, a, b]) => new Promise((ok) => {
        const E = window.__encre
        if (!E.ajustementsPhotos) return ok(false)
        E.ajustementsPhotos([i], a)
        // UNE frame : l'entrée de la première est créée et sa vignette demandée au
        // Worker, qui n'a pas encore répondu (la prémisse le vérifie).
        requestAnimationFrame(() => {
          const premiere = E.image(i).niveauCle
          const r = E.imagesRendu().residence
          const enRoute = (r?.niveaux ?? []).some((n) => n.cle === premiere && n.cote === 0 && (n.demande > 0 || n.attente > 0))
          E.ajustementsPhotos([i], b)
          ok({ premiere, montreAvant: E.image(i).niveauMontre, enRoute })
        })
      }), [id, CAS[0].ops, CAS[3].ops])
      const rel = await attendreReleve(page, id)
      await frame(page, 4)
      const st = await page.evaluate(([i, im]) => {
        const E = window.__encre
        const r = E.imagesRendu().residence
        return { montre: E.image(i).niveauMontre, garde: E.image(i).niveauGarde, cles: r ? r.niveaux.filter((n) => n.img === im).map((n) => n.cle) : null, oublis: r?.oublis ?? null }
      }, [id, img])
      // La montrée et la DERNIÈRE quittée (gardée pour un ⌘Z instantané) — jamais la
      // première liste, voulue puis remplacée sans avoir été montrée.
      j.cas(`${tag} · K · deux listes de suite (la seconde avant la relève de la première) : la résidence ne garde que la clef montrée et la quittée`, 'clefs = {montrée, gardée}, sans la première',
        { deux, releve: rel.ok, ...st }, deux !== false && deux.enRoute && deux.montreAvant !== deux.premiere && rel.ok && st.cles !== null && st.cles.length === 2 && st.cles.includes(st.montre) && st.cles.includes(st.garde) &&
          deux.premiere !== st.montre && !st.cles.includes(deux.premiere))
      await ajuster(page, id, null)
      await attendreReleve(page, id)
      await frame(page, 3)
    }
    if (!temoin) {
      const r = await tour(CAS[0].ops, { ajustSansRecuisson: true })
      j.cas('CP · ajustSansRecuisson (le niveau n\'est pas recuit) : les 512 texels ≡ l\'oracle', '0 écart', r, r.pose && r.pire === 0, { contrePreuve: true })
    }
    // U : ⌘Z / ⇧⌘Z sur la composition — au bit contre les couleurs, puis l'oracle.
    const C = CAS.find((c) => c.ops.length > 1)
    await ajuster(page, id, C.ops)
    await attendreReleve(page, id)
    await frame(page, 3)
    const orC = await oracle(page, C.ops, cols)
    const a1 = await annulerMesure(page, id, 'Meta+z')
    const r1 = { ok: a1.releve }
    await frame(page, 1)
    const u1 = pireEcart(await ecranEn(page, pts), cols)
    // La pilule « Annuler : Ajustement de la photo » passe sur la boîte : la capture
    // au bit attend qu'elle soit partie (au plus 8 s).
    let boite1 = await capturerBoite(page)
    const tb = Date.now()
    while (boite1 !== boite0 && Date.now() - tb < 8000) {
      await dodo(400)
      boite1 = await capturerBoite(page)
    }
    const imU = await page.evaluate((i) => window.__encre.image(i).ajustements, id)
    const a2 = await annulerMesure(page, id, 'Meta+Shift+z')
    const r2 = { ok: a2.releve }
    await frame(page, 1)
    const u2 = pireEcart(await ecranEn(page, pts), orC)
    j.cas(`${tag} · U · ⌘Z rend les couleurs d'origine au bit (la boîte ≡ celle d'avant, octets PNG), ⇧⌘Z la composition au bit`, 'original · null · oracle',
      { undo: u1, boiteIdentique: boite1 === boite0, liste: imU, redo: u2, releves: [r1.ok, r2.ok] },
      r1.ok && r2.ok && u1.pire === 0 && boite1 === boite0 && imU === null && u2.pire === 0)
    // U′ : l'annulation est INSTANTANÉE — la clef quittée est gardée en résidence :
    // relève en ≤ 2 frames de la touche, 0 décodage, dans les deux sens.
    j.cas(`${tag} · U′ · ⌘Z puis ⇧⌘Z : relève en ≤ 2 frames de la touche, sans recuisson (0 décodage)`, '≤ 2 frames · 0 décodage, ×2',
      { annuler: a1, retablir: a2 }, [a1, a2].every((a) => a.releve && a.frames !== null && a.frames <= 2 && a.decodages === 0))
    if (!temoin) {
      // CP : la clef quittée n'est pas gardée — la liste posée sous sabotage, puis ⌘Z.
      await sabotage(page, 'imageSabotage', { ajustSansGarde: true })
      let cp
      try {
        await ajuster(page, id, CAS[4].ops)
        await attendreReleve(page, id)
        await frame(page, 4)
        cp = await annulerMesure(page, id, 'Meta+z')
      } finally {
        await sabotage(page, 'imageSabotage', { ajustSansGarde: false })
      }
      j.cas('CP · ajustSansGarde : ⌘Z relève en ≤ 2 frames sans recuisson', '≤ 2 frames · 0 décodage', cp,
        cp.releve && cp.frames !== null && cp.frames <= 2 && cp.decodages === 0, { contrePreuve: true })
      await frame(page, 4)
    }
    // E : PNG ≡ oracle au bit ; SVG (rastérisée) mesurée.
    const k37 = (_, i) => i % 37 === 0
    const sous = pts.filter(k37)
    const orSous = orC.filter(k37)
    const pn = await pixelsPng(page, sous)
    const ep = pn === null ? null : pireEcart(pn, orSous)
    j.cas(`${tag} · E · PNG de la photo ajustée ≡ l'oracle au bit (${sous.length} texels)`, '0 écart', ep, ep !== null && ep.pire === 0)
    const svg = await page.evaluate(async () => (window.__encre.svgTextePhotos ? await window.__encre.svgTextePhotos('vue', true) : { texte: null }))
    const plan = await page.evaluate(() => window.__encre.svgPlan('vue'))
    const sv = svg.texte === null ? null : await pixelsSvg(page, svg.texte, sous)
    const es = sv === null ? null : pireEcart(sv, orSous)
    const dit = (plan.avertissements ?? []).some((x) => /AJUSTÉE/.test(x))
    j.cas(`${tag} · E · SVG : la photo ajustée rastérisée (niveau cuit), dite au devis, ≡ l'oracle`, '0 écart · dit',
      { ecart: es, dit, raster: svg.texte !== null && /<image id="d\d+"/.test(svg.texte) },
      es !== null && es.pire === 0 && dit && /<image id="d\d+"/.test(svg.texte ?? ''))
    j.cas(`${tag} · A · console sans erreur`, '0', erreurs.length ? erreurs.slice(0, 3).join(' | ') : '0', erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

/* ───────────────────────────── session B ───────────────────────────── */

async function sessionB(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=8000' })
  const { page } = s
  try {
    await frame(page, 6)
    // 8 × 4 blocs de 16 texels (128 × 64), 100 unités par texel : 80 px par bloc à ×0,05.
    const bloc = (x, y) => couleurDe(((y * 8 + x) * 13) % 512)
    const img = png(128, 64, (x, y) => [...bloc(x >> 4, y >> 4), 255], { alpha: false })
    const id = await poser(page, img, 'tuile.png', [100, 0, -6400, 0, 100, -3200, 0, 0, 1])
    const lus = [[1, 1], [3, 2], [6, 1], [5, 3]]
    const tex = lus.map(([x, y]) => [x * 16 + 7.5, y * 16 + 7.5])
    const ops = [{ g: 'balance', v: [40, -20, 10, -35, 25, 0, 15, -50, 30] }, { g: 'hsb', h: 90, s: 30, b: -10 }]
    const tour = async (sab) => {
      await vue(page, 0, 0, 0.05)
      let couvert = false
      for (let k = 0; k < 120 && !couvert; k++) {
        await dodo(250)
        couvert = await page.evaluate(() => window.__encre.stack.chunksCaches && window.__encre.tiles.coverageComplete)
      }
      await frame(page, 4)
      const pts = await centres(page, id, tex)
      if (sab) await sabotage(page, 'imageSabotage', sab)
      let lu
      let rel
      try {
        await ajuster(page, id, ops)
        rel = await attendreReleve(page, id)
        // La recuisson DOUCE de la tuile (au plus deux : la provisoire, puis la relève).
        for (let k = 0; k < 40; k++) {
          await dodo(100)
          await frame(page, 2)
          if (await page.evaluate(() => window.__encre.tiles.perimeesVues === 0)) break
        }
        await dodo(400)
        await frame(page, 4)
        lu = await ecranEn(page, pts)
      } finally {
        if (sab) await sabotage(page, 'imageSabotage', { ajustSansTuile: false })
      }
      const or = await oracle(page, ops, lus.map(([x, y]) => bloc(x, y)))
      await ajuster(page, id, null)
      await attendreReleve(page, id)
      await dodo(800)
      return { couvert, releve: rel.ok, ...pireEcart(lu, or) }
    }
    const t = await tour(null)
    j.cas(`${tag} · T · champ lointain (×0,05, vue dense) : la photo ajustée (Balance puis HSB) ≡ l'oracle`, 'tuiles · relève · 0 écart', t, t.couvert && t.releve && t.pire === 0)
    if (!temoin) {
      const c = await tour({ ajustSansTuile: true })
      j.cas('CP · ajustSansTuile : la photo ajustée ≡ l\'oracle en tuile', '0 écart', c, c.pire === 0, { contrePreuve: true })
    }
  } finally {
    await s.fermer()
  }
}

/* ───────────────────────────── session C ───────────────────────────── */

async function sessionC(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H })
  const { page } = s
  const OPS = CAS.find((c) => c.ops.length > 1).ops
  const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  try {
    await frame(page, 6)
    const recharger = async () => {
      await page.evaluate(() => window.__encre.flushEcritures())
      await dodo(1200)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await frame(page, 6)
    }
    const poses = async () => {
      const a = await poser(page, png(4, 4, () => [200, 90, 40, 255], { alpha: false }), 'P0.png', [10, 0, 0, 0, 10, 0, 0, 0, 1])
      const b = await poser(page, png(4, 4, () => [40, 90, 200, 255], { alpha: false }), 'P1.png', [10, 0, 100, 0, 10, 0, 0, 0, 1])
      await ajuster(page, b, OPS)
      return [a, b]
    }
    const lire = (i) => page.evaluate((k) => window.__encre.image(k)?.ajustements ?? null, i)
    const [a, b] = await poses()
    await recharger()
    const ra = await lire(a)
    const rb = await lire(b)
    const clefs = await page.evaluate(async (liste) => {
      const db = await new Promise((res, rej) => {
        const q = indexedDB.open('encre-infinie')
        q.onsuccess = () => res(q.result)
        q.onerror = () => rej(q.error)
      })
      try {
        const st = db.transaction('strokes', 'readonly').objectStore('strokes')
        const out = []
        for (const i of liste) out.push(await new Promise((res) => { const g = st.get(i); g.onsuccess = () => res(g.result ? Object.prototype.hasOwnProperty.call(g.result, 'ajustements') : null) }))
        return out
      } finally {
        db.close()
      }
    }, [a, b])
    j.cas(`${tag} · P · la liste relue après rechargement ; la photo sans ajustement n'a pas de clef sur le disque`, 'null · liste identique · clefs [non, oui]',
      { a: ra, bIdentique: egal(rb, OPS), clefs }, ra === null && egal(rb, OPS) && clefs[0] === false && clefs[1] === true)
    const ex = await page.evaluate(async () => {
      await window.__encre.encreExporter(false)
      return window.__encre.encreOctets()
    })
    let rf = null
    if (ex) {
      await page.evaluate((x) => window.__encre.encreImporter(x), ex)
      await frame(page, 6)
      const ids = await page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted && x.forme === 'image').map((x) => x.id))
      rf = []
      for (const i of ids) rf.push(await lire(i))
    }
    j.cas(`${tag} · F · .encre exporté puis réimporté : la liste relue`, 'null · liste identique', { relu: rf?.map((x) => (x === null ? null : x.length)) ?? null },
      rf !== null && rf.length === 2 && rf[0] === null && egal(rf[1], OPS))
    if (!temoin) {
      await sabotage(page, 'imageSabotage', { ajustSansPersistance: true })
      let ids2
      try {
        ids2 = await poses()
        await page.evaluate(() => window.__encre.flushEcritures())
        await dodo(1200)
      } finally {
        await sabotage(page, 'imageSabotage', { ajustSansPersistance: false })
      }
      await recharger()
      const rc = await lire(ids2[1])
      j.cas('CP · ajustSansPersistance : la liste relue après rechargement', 'liste identique', { relu: rc }, egal(rc, OPS), { contrePreuve: true })
    }
  } finally {
    await s.fermer()
  }
}

/* ───────────────────────────── session D ───────────────────────────── */

/** Une photo de 12 Mpx (4 000 × 3 000) BRUITÉE, faite et importée DANS la page
 * (JPEG) : presque chaque texel est une couleur neuve — le pire cas du cache de
 * cuisson. Rend l'empreinte. */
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

async function sessionD(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page } = s
  try {
    await frame(page, 6)
    await vue(page, 0, 0, 1)
    const r = await importerDouze(page)
    if (!r.ok) throw new Error('import 12 Mpx refusé : ' + r.raison)
    const p = await page.evaluate((o) => window.__encre.poserImage(o), { img: r.img, m: [1, 0, -2000, 0, 1, -1500, 0, 0, 1] })
    if (!p.ok) throw new Error('pose refusée : ' + p.raison)
    const id = p.id
    // Le niveau PLEIN (4 000 × 3 000 : 1 texel par px) montré avant tout.
    const plein = await attendreReleve(page, id, 4000, 90000)
    const COMPO = CAS.find((c) => c.ops.length > 1).ops
    // M : la cuisson mesurée au Worker (hors résidence) — une mesure DÉCLARÉE.
    const m = await page.evaluate(async ([i, h, c]) => {
      const E = window.__encre
      if (!E.cuissonPhoto) return null
      const sans = await E.cuissonPhoto(i, null)
      const hsb = await E.cuissonPhoto(i, h)
      const compo = await E.cuissonPhoto(i, c)
      return { niveau: sans && `${sans.lw}×${sans.lh}`, decodageMs: sans && Math.round(sans.totalMs), hsbCuissonMs: hsb && Math.round(hsb.cuissonMs), compoCuissonMs: compo && Math.round(compo.cuissonMs), compoTotalMs: compo && Math.round(compo.totalMs) }
    }, [id, [{ g: 'hsb', h: 90, s: 30, b: -10 }], COMPO])
    j.cas(`${tag} · M · cuisson au Worker d'une photo de 12 Mpx bruitée (le pire cas), MESURÉE`, 'mesure déclarée', m, m !== null && m.compoCuissonMs !== null)
    // Les points lus : une grille de 5 × 3 sur la vue.
    const pts = []
    for (let a = 1; a <= 5; a++) for (let b = 1; b <= 3; b++) pts.push([(W * a) / 6 + 0.5, (H * b) / 4 + 0.5])
    /** R : la liste `ops` engagée ; chaque capture jusqu'à la relève ≡ avant OU après. */
    const releve = async (ops, sab) => {
      if (sab) await sabotage(page, 'imageSabotage', sab)
      try {
        await frame(page, 3)
        const avant = await ecranEn(page, pts)
        const t0 = Date.now()
        const pose = await ajuster(page, id, ops)
        const vus = []
        let fait = false
        for (let k = 0; k < 400 && !fait; k++) {
          vus.push(await ecranEn(page, pts))
          const im = await page.evaluate((i) => window.__encre.image(i), id)
          fait = im?.niveauCle !== undefined && im.niveauMontre === im.niveauCle && im.niveauCote >= 4000
          if (Date.now() - t0 > 90000) break
          await frame(page, 1)
        }
        const ms = Date.now() - t0
        await frame(page, 4)
        const apres = await ecranEn(page, pts)
        const etrangeres = vus.filter((v) => !egales(v, avant) && !egales(v, apres)).length
        return { pose: pose.ok === true, fait, ms, captures: vus.length, ni_avant_ni_apres: etrangeres, change: !egales(avant, apres) }
      } finally {
        if (sab) await sabotage(page, 'imageSabotage', Object.fromEntries(Object.keys(sab).map((k) => [k, false])))
      }
    }
    const rr = await releve(COMPO, null)
    j.cas(`${tag} · R · 12 Mpx : de l'engagement à la relève, chaque capture montre l'ancien niveau ou le neuf (jamais le papier ni une vignette)`, `0 capture étrangère · relève`,
      { prealable: plein, ...rr }, plein.ok && rr.pose && rr.fait && rr.change && rr.ni_avant_ni_apres === 0)
    // L : les tâches longues, de l'engagement à la relève (aucune capture d'écran pendant).
    await page.evaluate(() => {
      window.__bancLongues = { max: 0, n50: 0, liste: [] }
      try {
        new PerformanceObserver((l) => {
          const m = window.__bancLongues
          if (m === null) return
          for (const e of l.getEntries()) {
            m.max = Math.max(m.max, e.duration)
            if (e.duration > 50) m.n50++
            if (m.liste.length < 12) m.liste.push(Math.round(e.duration))
          }
        }).observe({ type: 'longtask', buffered: false })
      } catch {}
    })
    // PRÉMISSE : l'observateur voit une tâche longue (80 ms bloqués exprès), sans
    // quoi « 0 tâche » ne prouverait rien.
    await frame(page, 6)
    // (Dans une tâche de la page, pas dans l'évaluation du pilote : celle-ci n'est pas
    // comptée comme une tâche longue.)
    await page.evaluate(() => new Promise((ok) => setTimeout(() => { const t = performance.now(); while (performance.now() - t < 80) {} ok() }, 0)))
    await frame(page, 4)
    await dodo(200)
    const premisse = await page.evaluate(() => window.__bancLongues.n50)
    await page.evaluate(() => { window.__bancLongues = { max: 0, n50: 0, liste: [] } })
    const t0 = Date.now()
    const poseL = await ajuster(page, id, [{ g: 'balance', v: [40, -20, 10, -35, 25, 0, 15, -50, 30] }])
    const relL = await attendreReleve(page, id, 4000, 90000)
    await frame(page, 10)
    const lg = await page.evaluate(() => {
      const m = window.__bancLongues
      window.__bancLongues = null
      return m
    })
    j.cas(`${tag} · L · 12 Mpx : aucune tâche > 50 ms sur le fil principal de l'engagement à la relève`, '0 tâche > 50 ms',
      { premisse, releve: relL.ok, ms: Date.now() - t0, ...lg }, premisse >= 1 && poseL.ok === true && relL.ok && lg.n50 === 0)
    // C10 : DIX listes de suite (400 ms entre deux : chaque cuisson du niveau plein a
    // le temps de partir) — une SEULE cuisson haute menée au bout, la dernière ; les
    // autres annulées au Worker. Puis I : un import pendant une cuisson n'attend pas.
    const dixListes = async () => {
      const c0 = await page.evaluate(() => window.__encre.imagesRendu().cuisson ?? null)
      for (let k = 1; k <= 10; k++) {
        await ajuster(page, id, [{ g: 'hsb', h: 10 * k, s: 0, b: 0 }])
        await dodo(400)
      }
      const rel = await attendreReleve(page, id, 4000, 90000)
      await dodo(500)
      const c1 = await page.evaluate(() => window.__encre.imagesRendu().cuisson ?? null)
      return c0 === null || c1 === null ? { releve: rel.ok, cuisson: null }
        : { releve: rel.ok, faitesHautes: c1.faitesHautes - c0.faitesHautes, annuleesHautes: c1.annuleesHautes - c0.annuleesHautes, annulees: c1.annulees - c0.annulees }
    }
    const c10 = await dixListes()
    j.cas(`${tag} · C10 · 12 Mpx : dix listes de suite → UNE cuisson haute menée au bout, les autres annulées`, '1 faite · ≥ 1 annulée en route',
      c10, c10.releve && c10.faitesHautes === 1 && c10.annuleesHautes >= 1)
    if (!temoin) {
      await sabotage(page, 'imageSabotage', { cuissonSansAnnulation: true })
      let cp
      try {
        cp = await dixListes()
      } finally {
        await sabotage(page, 'imageSabotage', { cuissonSansAnnulation: false })
      }
      j.cas('CP · cuissonSansAnnulation : dix listes → une seule cuisson haute au bout', '1 faite', cp, cp.releve && cp.faitesHautes === 1, { contrePreuve: true })
    }
    /** I : une liste neuve (cuisson de secondes), puis un import 300 ms après — rendu
     * AVANT la relève (la cuisson n'est pas finie) : il ne l'a pas attendue. */
    const importPendant = async (memeVoie) => {
      if (memeVoie) await page.evaluate(() => window.__encre.images.cuissonMemeVoie(true))
      try {
        await ajuster(page, id, [{ g: 'hsb', h: 77, s: 20, b: 0 }])
        await dodo(300)
        // Un contenu NEUF à chaque fois : le même fichier serait reconnu sans Worker.
        const graine = Math.floor(Math.random() * 256)
        const petit = b64(png(64, 64, (x, y) => [x * 4, y * 4, graine, 255], { alpha: false }))
        const r = await page.evaluate(async ([b, i]) => {
          const E = window.__encre
          const t0 = performance.now()
          const im = await E.images.importer(b, `petit-${Math.random()}.png`, 'image/png')
          // La cuisson est-elle ENCORE au Worker (sa demande haute pas rendue) ?
          const c = E.image(i).niveauCle
          const enRoute = (E.imagesRendu().residence?.niveaux ?? []).some((n) => n.cle === c && n.demande > 256)
          return { ok: im.ok, ms: Math.round(performance.now() - t0), cuissonEnRoute: enRoute }
        }, [petit, id])
        const rel = await attendreReleve(page, id, 4000, 90000)
        return { ...r, releve: rel.ok, cuissonMs: rel.ms }
      } finally {
        if (memeVoie) await page.evaluate(() => window.__encre.images.cuissonMemeVoie(false))
      }
    }
    // Le critère : l'import aboutit la cuisson ENCORE au Worker (sa demande haute pas
    // rendue) — indépendant de la vitesse de la machine.
    const sansAttente = (r) => r.ok && r.cuissonEnRoute
    const imp = await importPendant(false)
    j.cas(`${tag} · I · un import lancé pendant une cuisson de 12 Mpx aboutit sans l'attendre (la voie des cuissons est à part)`, 'cuisson encore au Worker',
      imp, sansAttente(imp) && imp.releve)
    if (!temoin) {
      const cp = await importPendant(true)
      j.cas('CP · cuissonMemeVoie : l\'import aboutit sans attendre la cuisson', 'cuisson encore au Worker', cp, sansAttente(cp), { contrePreuve: true })
    }
    // U12 : ⌘Z sur la photo de 12 Mpx (la liste d'avant, gardée) : instantané.
    await dodo(1500)
    const u12 = await annulerMesure(page, id, 'Meta+z')
    j.cas(`${tag} · U12 · 12 Mpx : ⌘Z relève en ≤ 2 frames de la touche, sans recuisson (la clef quittée gardée)`, '≤ 2 frames · 0 décodage', u12,
      u12.releve && u12.frames !== null && u12.frames <= 2 && u12.decodages === 0)
    if (!temoin) {
      const cp = await releve([{ g: 'inverser' }], { ajustSansReleve: true })
      j.cas('CP · ajustSansReleve (la clef neuve montrée avant son niveau) : aucune capture étrangère', '0', cp, cp.ni_avant_ni_apres === 0, { contrePreuve: true })
    }
    // S : LE SÉMAPHORE DU DÉCODAGE LOURD — une cuisson de 12 Mpx et l'import d'une
    // photo de 48 Mpx lancés ensemble : leurs décodages lourds (les bitmaps originaux,
    // intervalles rapportés par les deux Workers) ne se chevauchent JAMAIS ; et
    // l'import n'attend pas la CUISSON — le sémaphore est rendu dès l'extraction.
    const lourds = async (sans, alaReponse = false) => {
      // La photo de 48 Mpx, faite AVANT (contenu neuf à chaque tour : pas de doublon).
      await page.evaluate(async () => {
        const cv = new OffscreenCanvas(8000, 6000)
        const g = cv.getContext('2d')
        const gr = g.createLinearGradient(0, 0, 8000, 6000)
        gr.addColorStop(0, `rgb(${Math.floor(Math.random() * 255)},40,90)`)
        gr.addColorStop(1, 'rgb(240,200,60)')
        g.fillStyle = gr
        g.fillRect(0, 0, 8000, 6000)
        const b = await cv.convertToBlob({ type: 'image/jpeg', quality: 0.9 })
        window.__bancGros = await new Promise((ok) => {
          const fr = new FileReader()
          fr.onload = () => ok(String(fr.result).split(',')[1])
          fr.readAsDataURL(b)
        })
      })
      if (sans) await page.evaluate(() => window.__encre.images.sansSemaphoreLourd(true))
      if (alaReponse) await page.evaluate(() => window.__encre.images.lourdRenduALaReponse(true))
      try {
        const t0 = await page.evaluate(() => performance.timeOrigin + performance.now())
        await ajuster(page, id, [{ g: 'hsb', h: Math.floor(Math.random() * 300) - 150, s: 10, b: 0 }])
        // Le niveau plein est demandé une fois la vignette cuite montrée : on attend que
        // la cuisson haute soit EN ROUTE, puis l'import part.
        for (let k = 0; k < 100; k++) {
          const enRoute = await page.evaluate((i) => {
            const E = window.__encre
            const c = E.image(i).niveauCle
            return (E.imagesRendu().residence?.niveaux ?? []).some((n) => n.cle === c && n.demande > 256)
          }, id)
          if (enRoute) break
          await frame(page, 1)
        }
        // À l'aboutissement de l'import : la cuisson est-elle encore au Worker ?
        const fini = await page.evaluate(async (i) => {
          const E = window.__encre
          const r = await E.images.importer(window.__bancGros, `gros-${Math.random()}.jpg`, 'image/jpeg')
          const c = E.image(i).niveauCle
          const enRoute = (E.imagesRendu().residence?.niveaux ?? []).some((n) => n.cle === c && n.demande > 256)
          return { ok: r.ok, cuissonEnRoute: enRoute }
        }, id)
        const imp = fini.ok
        const rel = await attendreReleve(page, id, 4000, 90000)
        const iv = await page.evaluate((d) => (window.__encre.imagesRendu().lourd ?? []).filter((x) => x.t1 >= d), t0)
        let chevauchements = 0
        for (let a = 0; a < iv.length; a++) for (let b = a + 1; b < iv.length; b++) if (iv[a].t0 < iv[b].t1 && iv[b].t0 < iv[a].t1) chevauchements++
        return { importe: imp, cuissonEnRoute: fini.cuissonEnRoute, releve: rel.ok, lourds: iv.length, chevauchements, ms: iv.map((x) => Math.round(x.t1 - x.t0)) }
      } finally {
        if (sans) await page.evaluate(() => window.__encre.images.sansSemaphoreLourd(false))
        if (alaReponse) await page.evaluate(() => window.__encre.images.lourdRenduALaReponse(false))
      }
    }
    const sm = await lourds(false)
    j.cas(`${tag} · S · cuisson 12 Mpx + import 48 Mpx simultanés : les décodages lourds ne se chevauchent jamais, et l'import aboutit la cuisson encore en route`,
      '≥ 2 lourds · 0 chevauchement · cuisson en route', sm, sm.importe && sm.releve && sm.lourds >= 2 && sm.chevauchements === 0 && sm.cuissonEnRoute)
    if (!temoin) {
      const cp = await lourds(true)
      j.cas('CP · sansSemaphoreLourd : les décodages lourds ne se chevauchent jamais', '0 chevauchement', cp, cp.lourds >= 2 && cp.chevauchements === 0, { contrePreuve: true })
      const cr = await lourds(false, true)
      j.cas('CP · lourdRenduALaReponse : l\'import lourd aboutit la cuisson encore en route', 'cuisson en route', cr, cr.importe && cr.cuissonEnRoute, { contrePreuve: true })
    }
    // V : LA VEILLE — sans demande, la voie des cuissons se ferme (~30 s).
    const tv = Date.now()
    let fermee = false
    while (!fermee && Date.now() - tv < 45000) {
      await dodo(1000)
      fermee = await page.evaluate(() => window.__encre.imagesRendu().cuisineOuverte === false)
    }
    j.cas(`${tag} · V · sans cuisson, le Worker des cuissons se ferme (veille ~30 s)`, 'fermé en ≤ 45 s', { fermee, ms: Date.now() - tv }, fermee)
  } finally {
    await s.fermer()
  }
}

/* ───────────────────────────── session G ───────────────────────────── */

/** G : le PLAFOND DES GARDÉES — trois photos (1 024 × 768, côté 512 à l'écran),
 * ajustées l'une après l'autre : la clef quittée de chacune est gardée, mais seules
 * les DEUX plus récentes tiennent leur niveau haut ; la première retombe à sa
 * vignette, qui reste. */
async function sessionG(j, base, tag, temoin) {
  /** Un tour, sur une page NEUVE (aucune gardée d'avant ne compte au plafond). */
  const tour = async (sab) => {
    const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
    const { page } = s
    try {
      await frame(page, 6)
      await vue(page, 0, 0, 1)
      if (sab) await sabotage(page, 'imageSabotage', sab)
      const ids = []
      const imgs = []
      for (let k = 0; k < 3; k++) {
        const teinte = [[200, 60, 40], [40, 160, 70], [50, 80, 200]][k]
        const buf = png(1024, 768, (x, y) => [(teinte[0] + x / 8) & 255, (teinte[1] + y / 6) & 255, teinte[2], 255], { alpha: false })
        const id = await poser(page, buf, `g${k}.png`, [0.35, 0, (k - 1) * 420 - 0.35 * 512, 0, 0.35, -0.35 * 384, 0, 0, 1])
        ids.push(id)
        imgs.push((await page.evaluate((i) => window.__encre.image(i), id)).img)
      }
      const prets = []
      for (const id of ids) prets.push((await attendreReleve(page, id, 512)).ok)
      for (const id of ids) {
        await ajuster(page, id, [{ g: 'inverser' }])
        await attendreReleve(page, id, 512)
      }
      await frame(page, 4)
      const st = await page.evaluate((ims) => {
        const R = window.__encre.imagesRendu()
        const n = R.residence?.niveaux ?? []
        return { gardeesHautes: (R.gardeesHautes ?? []).map((c) => ims.indexOf(c)), cotes: ims.map((im) => n.find((x) => x.cle === im)?.cote ?? null) }
      }, imgs)
      return { prets, ...st }
    } finally {
      await s.fermer()
    }
  }
  const g = await tour(null)
  j.cas(`${tag} · G · trois photos ajustées : les 2 dernières gardées tiennent leur niveau haut, la 1re retombe à sa vignette (gardée)`, 'côtés [256, 512, 512]',
    g, g.prets.every(Boolean) && g.cotes[0] === 256 && g.cotes[1] === 512 && g.cotes[2] === 512)
  if (!temoin) {
    const c = await tour({ ajustSansPlafondGardees: true })
    j.cas('CP · ajustSansPlafondGardees : la 1re gardée retombe à sa vignette', 'côté 256', c, c.cotes[0] === 256, { contrePreuve: true })
  }
}

/** H : LA GARDÉE D'UNE PHOTO MORTE (garde T8b-1, passe 2) — elle survit au ⌘Z de la
 * suppression joué dans la même tâche (mort puis renaissance), puis, la photo morte
 * pour de bon, elle est délaissée à la passe : sa clef quitte la résidence. */
async function sessionH(j, base, tag, temoin) {
  const tour = async (sab) => {
    const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
    const { page } = s
    try {
      await frame(page, 6)
      await vue(page, 0, 0, 1)
      if (sab) await sabotage(page, 'imageSabotage', sab)
      const id = await poser(page, png(64, 48, (x, y) => [x * 4, y * 5, 90, 255], { alpha: false }), 'h.png', [4, 0, -128, 0, 4, -96, 0, 0, 1])
      await attendreReleve(page, id)
      await ajuster(page, id, [{ g: 'inverser' }])
      await attendreReleve(page, id)
      // ⌘Z de l'ajustement : la neutre remontrée, la liste inversée devient la GARDÉE.
      await page.evaluate(() => window.__encre.history.undo())
      await attendreReleve(page, id)
      await frame(page, 3)
      const cles = () => page.evaluate((i) => {
        const E = window.__encre
        return { garde: E.image(i)?.niveauGarde ?? null, cles: (E.imagesRendu().residence?.niveaux ?? []).map((n) => n.cle) }
      }, id)
      const k0 = await cles()
      // Mort puis renaissance DANS LA MÊME TÂCHE (⌘Z de la pose, ⇧⌘Z).
      await page.evaluate(() => {
        window.__encre.history.undo()
        window.__encre.history.redo()
      })
      await frame(page, 4)
      const k1 = await cles()
      // Mort pour de bon.
      await page.evaluate(() => window.__encre.history.undo())
      await frame(page, 6)
      const k2 = await cles()
      const g = k0.garde
      return { garde: g, avant: g !== null && k0.cles.includes(g), apresRenaissance: g !== null && k1.cles.includes(g), apresMort: g !== null && k2.cles.includes(g) }
    } finally {
      await s.fermer()
    }
  }
  const h = await tour(null)
  j.cas(`${tag} · H · la gardée d'une photo survit au ⌘Z de sa suppression (même tâche), puis la photo morte, elle est délaissée`, 'gardée · présente · absente',
    h, h.avant && h.apresRenaissance && !h.apresMort)
  if (!temoin) {
    const c = await tour({ gardeeSurvitMort: true })
    j.cas('CP · gardeeSurvitMort : la gardée de la photo morte est délaissée', 'absente', c, c.avant && !c.apresMort, { contrePreuve: true })
  }
}

/** `ENCRE_SESSIONS=AD` : les seules sessions nommées (défaut : toutes). */
const SESSIONS = process.env.ENCRE_SESSIONS ?? 'ABCDGH'
async function jouerSur(j, base, tag, temoin) {
  if (SESSIONS.includes('A')) await sessionA(j, base, tag, temoin)
  if (SESSIONS.includes('B')) await sessionB(j, base, tag, temoin)
  if (SESSIONS.includes('C')) await sessionC(j, base, tag, temoin)
  if (SESSIONS.includes('D')) await sessionD(j, base, tag, temoin)
  if (SESSIONS.includes('G')) await sessionG(j, base, tag, temoin)
  if (SESSIONS.includes('H')) await sessionH(j, base, tag, temoin)
}

await jouer('banc:image-ajustements — image-T8b-1, les ajustements EXACTS d’une photo, cuits dans ses niveaux', async (j) => {
  await jouerSur(j, URL_TESTE, 'patch', false)
})
if (URL_TEMOIN !== null) {
  await jouer('banc:image-ajustements — TÉMOIN (doit être ROUGE)', async (j) => {
    await jouerSur(j, URL_TEMOIN, 'témoin', true)
  })
}
