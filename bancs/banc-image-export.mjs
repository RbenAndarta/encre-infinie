/**
 * BANC DE L'EXPORT DES PHOTOS — PNG (calque-image, tranche T7a ;
 * `docs/calque-image/spec.md` § 4.6, § 9 T7).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * Avant T7, la capture d'export prenait le niveau d'une photo tel que l'ÉCRAN
 * l'avait fait monter : une photo d'une zone jamais visitée sortait ABSENTE (aucun
 * niveau) ou à sa vignette 256 (floue), un export ×4 sortait la densité de
 * l'écran — « une photo floue qui ment », le mur n°1 de l'export. Et en vue dense,
 * la boucle de capture des tuiles gardait le plafond de 2 passes d'image d'une
 * frame peinte (dette de la garde T4), et capturait une tuile PÉRIMÉE (cuite avant
 * le niveau de la photo) sans l'attendre.
 *
 * ═══════════════════ CE QU'IL MESURE (headless, Chrome caché) ═══════════════════
 *
 *  J. ZONE JAMAIS VISITÉE : une photo 1 024² en damier de 2 texels (30 / 220),
 *     posée à (2·10⁵, 2·10⁵), caméra AILLEURS — aucun niveau, pas même la
 *     vignette. Export « Tout le dessin » à 1 024 px (1 texel = 1 px) par le
 *     chemin du bouton (`exporterPhotos`) : chaque pixel d'une grille de 4 096 ≡ le
 *     damier (écart moyen ≤ 3/255) — à la vignette il serait gris (≈ 95/255).
 *  R. LE REFUS CHIFFRÉ : une photo dont tout niveau ≥ 512 échoue au décodage
 *     (`imageSabotage.echecNiveau`) : l'export REFUSE, en nommant la photo et la
 *     taille — aucun fichier.
 *  A. ÉCHAP ANNULE LA PRÉPARATION (règle UX de Reda : l'indicateur ET la sortie) :
 *     deux photos jamais visitées, un export lancé ; pendant la préparation (le
 *     toast le dit, « Échap pour annuler »), une VRAIE touche Échap : l'export ne
 *     sort pas, aucun fichier, et c'est dit (« Export annulé »). Le décodage est
 *     retardé de 400 ms par photo (`retardPreparation`, réglage de banc) pour que
 *     la fenêtre soit sûre.
 *  T. JAMAIS SOUS LA POINTE (garde M1) : un export lancé, puis un TRACÉ continu de
 *     2 s (vrais événements CDP) pendant toute la préparation : la seconde
 *     capture (celle qui fige la page) n'a lieu qu'APRÈS le relâché, toile au repos
 *     (≥ 400 ms sans entrée) — instant relu au journal des captures.
 *  V. LA VUE DU CLIC (garde m1) : export « Vue actuelle » sur une photo, caméra
 *     déplacée AILLEURS pendant la préparation : le fichier montre la photo.
 *  X. LA DENSITÉ DU FICHIER EN TUILES (garde M2) : la même photo (damier de 32
 *     texels), la même pose (×0,02, 800 × 600), exportée ×4 en VUE DENSE (tuiles,
 *     `?seed=8000`) et en VUE CLAIRE (maille) : même netteté — écart moyen ≤ 6/255
 *     sur l'intérieur de la photo (mesuré 3,9 ; 12,7 à la densité de l'écran).
 *  B. LA TOILE RECENTRÉE PENDANT LA PRÉPARATION (garde passe 2) : export « vue »,
 *     puis un rebasage de l'origine flottante (`__encre.rebaser`) pendant la
 *     préparation : l'export REFUSE en le disant (la vue du clic est en coordonnées
 *     de racine) — aucun fichier.
 *  S. LES TUILES DE L'ÉCRAN INTACTES (garde passe 2) : vue dense (`?seed=8000`,
 *     ×0,02), export « vue » ×2 (le niveau de capture ≠ celui de l'écran) : à la
 *     première frame d'après, chaque tuile d'écran visible avant est toujours là,
 *     à alpha 1 — ni éteinte, ni évincée.
 *  W. UNE SUITE DE 20 CAPTURES SANS FRAME (gardes passes 3 et 4, la façade dans
 *     un onglet masqué) : vue dense (800 × 600), TICKER ARRÊTÉ (prémisse : 0 frame
 *     entre deux captures), 20 captures comme `capturerCadre` les fait — pose de
 *     capture épinglée (3 zooms × 3 densités ×1/×2/×4, 20 endroits du semis, cinq
 *     niveaux de tuile), `repeindre: false`, pose de l'ÉCRAN rendue, puis la
 *     repeinture d'entretien : le cache reste ≤ MAX_TILES + 8 après chacune, et
 *     les tuiles de l'écran sont intactes à la frame d'après.
 *  Q. LA REPEINTURE D'APRÈS CAPTURE EN VUE DENSE (garde passe 5) : export « vue »
 *     en vue dense couverte, la repeinture d'entretien tombant plus de 400 ms
 *     après le début du drain (`drainLong`, réglage de banc) : à sa sortie, dans
 *     la même tâche, les tuiles couvrent et les chunks restent cachés — aucun
 *     rendu du champ dense, aucun éclair.
 *  D. LE DEVIS : avant le clic, le plan d'export dit les photos du cadre et la
 *     mémoire de niveaux qu'elles demanderont.
 *  E. PNG ≡ ÉCRAN, LA PROFONDEUR DÉCIDE (n°137) : dans un calque, un aplat rouge
 *     opaque PLUS ANCIEN, la photo par-dessus, puis une bande de GOMME pixel plus
 *     récente (vrai geste) qui traverse les deux. L'export de la vue ≡ le tampon
 *     GL de l'écran sur toute la zone (écart moyen ≤ 2/255), et aux quatre points :
 *     photo, rouge sous la photo (la photo), gomme sur la photo et gomme sur le
 *     rouge (le papier).
 *  L. VUE DENSE (`?seed=8000`) : 8 photos neuves, caméra ailleurs, export « Tout
 *     le dessin » en champ lointain : chaque photo est DANS le fichier (sa
 *     couleur au centre), plus de 2 passes d'image par `update` pendant la
 *     capture (le plafond d'une frame est levé).
 * Contre-preuves (`__encre.imageSabotage`) : `exportSansPreparation` (J tombe : la
 * photo reste à sa vignette), `exportSansAnnulation` (A : Échap ignoré, le fichier sort),
 * `exportSansRepos` (T : la capture tombe pendant le tracé), `exportSansRebasage` (B),
 * `captureEteintEcran` (S : la capture éteint les tuiles de l'écran),
 * `captureProtegeVisible` (W : les restes à alpha 1 de chaque capture s'accumulent),
 * `repeintureSansTicker` (Q : la repeinture lit une activité échue, les chunks se démasquent), `tuileCaptureSansResolution`
 * (X : la tuile à la densité de l'écran, agrandie ×4), et `exportSabotageEpingle` (V), `captureSansPerimees` (L : une photo manque),
 * `capturePlafonnee` (L : ≤ 2 passes par `update`).
 * Témoin : `ENCRE_URL_TEMOIN` (50bdca0, sans T7) — J, D, L ROUGES.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-image-export.mjs
 */
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'
import { png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:image-export — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

/* ─────────────── les photos, ANNONCÉES avant toute mesure ─────────────── */

/** Le damier de 2 texels : 30 ou 220 sur les trois canaux. */
const damier = (x, y) => (((x >> 1) + (y >> 1)) & 1 ? 220 : 30)
const imgDamier = (k) => png(1024, 1024, (x, y) => { const v = damier(x, y); return [v, v, Math.min(255, v + k), 255] }, { alpha: false })
/** E : 300 × 200, bleu uni. */
const BLEU = [40, 90, 210]
const IMG_E = png(300, 200, () => [...BLEU, 255], { alpha: false })
/** L : 512², magenta uni (une empreinte par photo : k). */
const MAGENTA = [230, 30, 200]
const imgL = (k) => png(512, 512, () => [MAGENTA[0], MAGENTA[1] + k, MAGENTA[2], 255], { alpha: false })
const ROUGE = '#d02020'

/* ───────────────────────────── outillage ───────────────────────────── */

const b64 = (buf) => buf.toString('base64')
const appeler = (page, nom, entree) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])
async function exiger(page, nom, entree) {
  const r = await appeler(page, nom, entree)
  if (!r.ok) throw new Error(`${nom} : ${JSON.stringify(r.erreur)}`)
  return r.sortie
}
const importer = (page, buf, nom) => page.evaluate(([b, n]) => window.__encre.images.importer(b, n, 'image/png'), [b64(buf), nom])
async function poserPhoto(page, buf, nom, calque, x0, y0, echelle) {
  const r = await importer(page, buf, nom)
  if (!r.ok) throw new Error('import refusé : ' + r.raison)
  const p = await page.evaluate((o) => window.__encre.poserImage(o), { img: r.img, m: [echelle, 0, x0, 0, echelle, y0, 0, 0, 1], calque })
  if (!p.ok) throw new Error('pose refusée : ' + p.raison)
  return { id: p.id, img: r.img }
}
const vue = (page, x, y, z) => page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])
const sabotage = (page, o) => page.evaluate((s) => Object.assign(window.__encre.imageSabotage, s), o)
const niveauDe = (page, img) =>
  page.evaluate((i) => window.__encre.imagesRendu().residence?.niveaux.find((n) => n.img === i)?.cote ?? 0, img)
const toastLu = (page) => page.evaluate(() => document.getElementById('toast')?.textContent ?? '')

/** L'export d'un clic : le chemin du bouton (`exporterPhotos`, T7), sinon (témoin)
 * la capture directe — ce que le bouton faisait avant T7. */
const exporter = (page, o) =>
  page.evaluate(async (d) => {
    const E = window.__encre
    const b = E.exporterPhotos ? await E.exporterPhotos(d) : E.exporter(d)
    return { ok: b.ok, refus: b.refus, w: b.w, h: b.h, tuiles: b.tuiles, drainMs: b.drainMs }
  }, o)

/** Pixels de la DERNIÈRE image exportée, aux points demandés (coordonnées d'image). */
const pixelsExport = (page, pts) => page.evaluate((p) => p.map(([x, y]) => window.__encre.exportPixel(x, y)), pts)

/** Calques : un calque neuf au-dessus, et la base (le semis) MASQUÉE — « Tout le
 * dessin » ne cadre alors que ce que le banc pose. */
async function calqueSeul(page, nom) {
  const l = await exiger(page, 'calques.lister', {})
  const base = l.actif
  const id = (await exiger(page, 'calques.creer', { nom, auDessusDe: base })).id
  await exiger(page, 'calques.modifier', { id: base, visible: false })
  await exiger(page, 'calques.modifier', { id, actif: true })
  return id
}

/* ───────────────────────────── les phases ───────────────────────────── */

async function phaseJ(j, page, tag, cp = false) {
  const calque = await calqueSeul(page, cp ? 'J-cp' : 'J')
  await vue(page, 500, 400, 1)
  await frame(page, 3)
  const X0 = cp ? 3e5 : 2e5
  const p = await poserPhoto(page, imgDamier(cp ? 7 : 0), cp ? 'J-cp.png' : 'J.png', calque, X0, X0, 1)
  await frame(page, 3)
  const avant = await niveauDe(page, p.img)
  if (cp) await sabotage(page, { exportSansPreparation: true })
  let b
  try {
    b = await exporter(page, { cadre: 'tout', taille: 1024, format: 'png' })
  } finally {
    if (cp) await sabotage(page, { exportSansPreparation: false })
  }
  const pts = []
  for (let y = 3; y < 1021; y += 16) for (let x = 5; x < 1019; x += 16) pts.push([x, y])
  let ecart = 255
  if (b.ok) {
    const px = await pixelsExport(page, pts)
    let s = 0
    for (let i = 0; i < pts.length; i++) {
      const v = damier(pts[i][0], pts[i][1])
      const q = px[i]
      s += q === null ? 255 : (Math.abs(q[0] - v) + Math.abs(q[1] - v)) / 2
    }
    ecart = s / pts.length
  }
  const apres = await niveauDe(page, p.img)
  await exiger(page, 'calques.modifier', { id: calque, visible: false })
  if (cp) {
    j.cas('CP · exportSansPreparation : la photo jamais visitée sort au damier', '≤ 3/255', { ok: b.ok, refus: b.refus, ecart: +ecart.toFixed(2) }, b.ok && ecart <= 3, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · J · prémisse : la photo n'a AUCUN niveau avant l'export (zone jamais visitée)`, '0', avant, avant === 0)
  j.cas(`${tag} · J · zone jamais visitée, « Tout le dessin » à 1 024 px : le damier de 2 texels AU PIXEL (4 096 points)`, 'ok · ≤ 3/255 · niveau 1 024',
    { ok: b.ok, refus: b.refus, w: b.w, ecart: +ecart.toFixed(2), niveau: apres }, b.ok && b.w === 1024 && ecart <= 3 && apres >= 1024)
}

async function phaseR(j, page, tag) {
  const calque = await calqueSeul(page, 'R')
  await vue(page, 500, 400, 1)
  const p = await poserPhoto(page, imgDamier(13), 'Refus.png', calque, 4e5, 4e5, 1)
  await frame(page, 3)
  await sabotage(page, { echecNiveau: 512 })
  let b
  let fichier = null
  try {
    await page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.textContent = '' })
    b = await exporter(page, { cadre: 'tout', taille: 1024, format: 'png' })
    fichier = await page.evaluate(() => window.__encre.exportPixel(10, 10))
  } finally {
    await sabotage(page, { echecNiveau: 0 })
  }
  const t = await toastLu(page)
  await exiger(page, 'calques.modifier', { id: calque, visible: false })
  j.cas(`${tag} · R · un niveau illisible : export REFUSÉ, la photo et la taille nommées, aucun fichier`, 'refus « Refus.png » · 1 024 px · rien',
    { ok: b.ok, refus: b.refus, toast: t, fichier }, !b.ok && /Refus\.png/.test(b.refus ?? '') && /1\s?024/.test(b.refus ?? '') && fichier === null)
  void p
}

async function phaseA(j, page, tag, cp = false) {
  const calque = await calqueSeul(page, cp ? 'A-cp' : 'A')
  await vue(page, 500, 400, 1)
  const k = cp ? 40 : 30
  await poserPhoto(page, imgDamier(k), `A${k}.png`, calque, 8e5, 8e5, 1)
  await poserPhoto(page, imgDamier(k + 1), `A${k + 1}.png`, calque, 8e5 + 1100, 8e5, 1)
  await frame(page, 3)
  await sabotage(page, { retardPreparation: 400, ...(cp ? { exportSansAnnulation: true } : {}) })
  let b
  let annonce = ''
  try {
    await page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.textContent = '' })
    await page.evaluate((d) => {
      const E = window.__encre
      window.__exportEnCours = E.exporterPhotos ? E.exporterPhotos(d) : Promise.resolve(E.exporter(d))
    }, { cadre: 'tout', taille: 1024, format: 'png' })
    for (let i = 0; i < 60 && !/Préparation/.test(annonce); i++) {
      await dodo(50)
      annonce = await toastLu(page)
    }
    await page.keyboard.press('Escape')
    b = await page.evaluate(async () => {
      const r = await window.__exportEnCours
      return { ok: r.ok, refus: r.refus, fichier: window.__encre.exportPixel(10, 10) !== null }
    })
  } finally {
    await sabotage(page, { retardPreparation: 0, exportSansAnnulation: false })
  }
  const t = await toastLu(page)
  await exiger(page, 'calques.modifier', { id: calque, visible: false })
  const tenu = !b.ok && !b.fichier && /annulé/.test(b.refus ?? '') && /annulé/.test(t)
  if (cp) {
    j.cas('CP · exportSansAnnulation : Échap pendant la préparation → aucun fichier, « annulé »', 'refus « annulé » · rien', { ...b, toast: t }, tenu, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · A · le toast de préparation DIT la sortie`, '« Préparation … Échap pour annuler »', annonce, /Préparation.*Échap pour annuler/.test(annonce))
  j.cas(`${tag} · A · Échap pendant la préparation : l'export ne sort pas, aucun fichier, et c'est dit`, 'refus « annulé » · rien · toast « annulé »', { ...b, toast: t }, tenu)
}

/** T : un tracé continu PENDANT la préparation — la capture attend le repos. */
async function phaseT(j, page, cdp, tag, cp = false) {
  const calque = await calqueSeul(page, cp ? 'T-cp' : 'T')
  await vue(page, 500, 400, 1)
  const k = cp ? 60 : 50
  await poserPhoto(page, imgDamier(k), `T${k}.png`, calque, 9e5, 9e5, 1)
  await poserPhoto(page, imgDamier(k + 1), `T${k + 1}.png`, calque, 9e5 + 1100, 9e5, 1)
  await frame(page, 3)
  await choisirOutil(page, 'technique')
  await sabotage(page, { retardPreparation: 300, ...(cp ? { exportSansRepos: true } : {}) })
  let r
  try {
    await page.evaluate((d) => {
      const E = window.__encre
      window.__exportEnCours = E.exporterPhotos ? E.exporterPhotos(d) : Promise.resolve(E.exporter(d))
    }, { cadre: 'tout', taille: 1024, format: 'png' })
    // LE TRACÉ : 2 s de vrais événements, la pointe ne se lève pas.
    const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', modifiers: 0, force: 0.5 }
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: 300, y: 300 })
    const tDebut = await page.evaluate(() => performance.now())
    for (let i = 0; i < 80; i++) {
      await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: 300 + (i % 40) * 10, y: 300 + Math.floor(i / 40) * 40 })
      await dodo(25)
    }
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, force: 0, x: 690, y: 340 })
    const tRelache = await page.evaluate(() => performance.now())
    r = await page.evaluate(async ([a, z]) => {
      const b = await window.__exportEnCours
      const inst = window.__encre.exportInstants ? window.__encre.exportInstants() : []
      const derniere = inst.at(-1) ?? 0
      return { ok: b.ok, refus: b.refus, captureApresRelache: Math.round(derniere - z), captureApresDebut: Math.round(derniere - a) }
    }, [tDebut, tRelache])
  } finally {
    await sabotage(page, { retardPreparation: 0, exportSansRepos: false })
  }
  await exiger(page, 'calques.modifier', { id: calque, visible: false })
  const tenu = r.ok && r.captureApresRelache >= 300
  if (cp) {
    j.cas('CP · exportSansRepos : la capture attend la fin du tracé', '≥ 300 ms après le relâché', r, tenu, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · T · un tracé continu pendant la préparation : la seconde capture n'a lieu qu'au REPOS (après le relâché)`, 'ok · ≥ 300 ms après le relâché', r, tenu)
}

/** V : la vue du clic, épinglée pendant que la caméra bouge. */
async function phaseV(j, page, tag, cp = false) {
  const calque = await calqueSeul(page, cp ? 'V-cp' : 'V')
  const X = cp ? 1.2e6 : 1.1e6
  await poserPhoto(page, imgDamier(cp ? 80 : 70), `V${cp ? 80 : 70}.png`, calque, X, X, 1)
  await sabotage(page, { retardPreparation: 400 })
  if (cp) await page.evaluate(() => window.__encre.exportSabotageEpingle?.(true))
  let r
  try {
    // La pose et le clic dans la MÊME tâche : aucun niveau n'a pu monter.
    await page.evaluate(([x, d]) => {
      const E = window.__encre
      E.teleporter(0, x + 512, x + 512, 1)
      window.__exportEnCours = E.exporterPhotos ? E.exporterPhotos(d) : Promise.resolve(E.exporter(d))
    }, [X, { cadre: 'vue', taille: 1, format: 'png' }])
    await dodo(100)
    await vue(page, 500, 400, 1)
    r = await page.evaluate(async () => {
      const b = await window.__exportEnCours
      return { ok: b.ok, refus: b.refus }
    })
  } finally {
    await sabotage(page, { retardPreparation: 0 })
    if (cp) await page.evaluate(() => window.__encre.exportSabotageEpingle?.(false))
  }
  // Le centre de la vue du clic = texel (512, 512) du damier ; on lit une grille autour.
  const pts = []
  for (let y = -60; y <= 60; y += 15) for (let x = -60; x <= 60; x += 15) pts.push([640 + x, 400 + y])
  const px = r.ok ? await pixelsExport(page, pts) : []
  let s = 0
  for (let i = 0; i < px.length; i++) {
    const v = damier(512 + pts[i][0] - 640, 512 + pts[i][1] - 400)
    s += px[i] === null ? 255 : Math.abs(px[i][0] - v)
  }
  const ecart = px.length > 0 ? s / px.length : 255
  await exiger(page, 'calques.modifier', { id: calque, visible: false })
  if (cp) {
    j.cas('CP · exportSabotageEpingle : la vue du clic dans le fichier', '≤ 3/255', { ...r, ecart: +ecart.toFixed(1) }, r.ok && ecart <= 3, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · V · « Vue actuelle », caméra déplacée pendant la préparation : le fichier montre la vue DU CLIC`, 'ok · damier ≤ 3/255', { ...r, ecart: +ecart.toFixed(1) }, r.ok && ecart <= 3)
}

/** B : un rebasage de la racine pendant la préparation d'un export « vue ». */
async function phaseB(j, page, tag, cp = false) {
  const calque = await calqueSeul(page, cp ? 'B-cp' : 'B')
  const X = cp ? 1.4e6 : 1.3e6
  await poserPhoto(page, imgDamier(cp ? 100 : 90), `B${cp ? 100 : 90}.png`, calque, X, X, 1)
  await sabotage(page, { retardPreparation: 400, ...(cp ? { exportSansRebasage: true } : {}) })
  let r
  try {
    const avant = await page.evaluate(() => window.__encre.rebasages?.() ?? 0)
    await page.evaluate(([x, d]) => {
      const E = window.__encre
      E.teleporter(0, x + 512, x + 512, 1)
      window.__exportEnCours = E.exporterPhotos ? E.exporterPhotos(d) : Promise.resolve(E.exporter(d))
    }, [X, { cadre: 'vue', taille: 1, format: 'png' }])
    await dodo(100)
    await page.evaluate(() => window.__encre.rebaser())
    r = await page.evaluate(async () => {
      const b = await window.__exportEnCours
      return { ok: b.ok, refus: b.refus, fichier: window.__encre.exportPixel(10, 10) !== null }
    })
    r.rebasages = (await page.evaluate(() => window.__encre.rebasages?.() ?? 0)) - avant
  } finally {
    await sabotage(page, { retardPreparation: 0, exportSansRebasage: false })
  }
  await vue(page, 500, 400, 1)
  await frame(page, 3)
  await exiger(page, 'calques.modifier', { id: calque, visible: false })
  const tenu = !r.ok && !r.fichier && /recentrée/.test(r.refus ?? '')
  if (cp) {
    j.cas('CP · exportSansRebasage : un rebasage pendant la préparation fait refuser l\'export « vue »', 'refus « recentrée »', r, tenu, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · B · prémisse : un rebasage a eu lieu pendant la préparation`, '≥ 1', r.rebasages, r.rebasages >= 1)
  j.cas(`${tag} · B · la toile recentrée pendant la préparation : l'export « vue » REFUSE en le disant, aucun fichier`, 'refus « recentrée » · rien', r, tenu)
}

/** S : un export « vue » ×2 en vue dense laisse les tuiles de l'écran intactes. */
async function phaseS(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=8000' })
  const { page } = s
  try {
    await frame(page, 6)
    const jouerS = async (sab) => {
      await vue(page, 0, 0, 0.02)
      for (let i = 0; i < 80; i++) {
        await frame(page, 4)
        if (await page.evaluate(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete)) break
      }
      await dodo(400)
      await frame(page, 6)
      const avant = await page.evaluate(() =>
        [...window.__encre.tiles.tiles.values()].filter((t) => t.sprite.visible && t.alpha >= 1).map((t) => t.key))
      if (sab) await sabotage(page, sab)
      let r
      try {
        // L'export et la lecture dans la MÊME tâche : aucune frame ordinaire entre
        // eux ne rattrape un fondu — on lit ce que la capture a laissé, après la
        // repeinture d'entretien (qui pose les tuiles à la pose rendue, dt = 0).
        r = await page.evaluate(async (cles) => {
          const E = window.__encre
          const d = { cadre: 'vue', taille: 2, format: 'png', fond: true, qualite: 0.92, telecharger: false }
          const b = E.exporterPhotos ? await E.exporterPhotos(d) : E.exporter(d)
          let evincees = 0
          let eteintes = 0
          for (const k of cles) {
            const t = E.tiles.tiles.get(k)
            if (t === undefined) evincees++
            else if (t.alpha < 1 || !t.sprite.visible) eteintes++
          }
          return { ok: b.ok, tuiles: b.tuiles, evincees, eteintes }
        }, avant)
      } finally {
        if (sab) await sabotage(page, { captureEteintEcran: false })
      }
      return { tuilesEcran: avant.length, ...r }
    }
    const r = await jouerS(null)
    j.cas(`${tag} · S · export « vue » ×2 en vue dense : les tuiles de l'écran ni éteintes ni évincées (à la sortie de l'export)`, 'ok · tuiles · 0 éteinte · 0 évincée', r,
      r.ok && r.tuiles && r.tuilesEcran > 0 && r.eteintes === 0 && r.evincees === 0)
    if (!temoin) {
      const c = await jouerS({ captureEteintEcran: true })
      j.cas('CP · captureEteintEcran : les tuiles de l\'écran intactes après l\'export', '0 · 0', c, c.ok && c.eteintes === 0 && c.evincees === 0, { contrePreuve: true })
    }
  } finally {
    await s.fermer()
  }
}

/** Q : la repeinture d'après capture garde la vue dense couverte. */
async function phaseQ(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=8000' })
  const { page } = s
  try {
    await frame(page, 6)
    const jouerQ = async (sab) => {
      await vue(page, 0, 0, 0.02)
      for (let i = 0; i < 80; i++) {
        await frame(page, 4)
        if (await page.evaluate(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete)) break
      }
      await dodo(400)
      await frame(page, 6)
      return page.evaluate(async (sab) => {
        const E = window.__encre
        Object.assign(E.imageSabotage, { drainLong: true }, sab ?? {})
        try {
          const avant = { couvert: E.stack.chunksCaches, couverture: E.tiles.coverageComplete }
          const d = { cadre: 'vue', taille: 1, format: 'png', fond: true, qualite: 0.92, telecharger: false }
          const b = E.exporterPhotos ? await E.exporterPhotos(d) : E.exporter(d)
          // La MÊME tâche : ce que la repeinture d'entretien a laissé.
          return { ok: b.ok, tuiles: b.tuiles, avant, couvert: E.stack.chunksCaches, couverture: E.tiles.coverageComplete }
        } finally {
          Object.assign(E.imageSabotage, { drainLong: false, repeintureSansTicker: false })
        }
      }, sab)
    }
    const r = await jouerQ(null)
    j.cas(`${tag} · Q · repeinture d'après capture > 400 ms après le drain, vue dense : tuiles couvrantes, chunks toujours cachés`, 'ok · avant couvert · après couvert', r,
      r.ok && r.tuiles && r.avant.couvert && r.couvert && r.couverture)
    if (!temoin) {
      const c = await jouerQ({ repeintureSansTicker: true })
      j.cas('CP · repeintureSansTicker : la vue dense reste couverte après la repeinture', 'couvert', c, c.ok && c.couvert && c.couverture, { contrePreuve: true })
    }
  } finally {
    await s.fermer()
  }
}

/** W : 20 captures sans frame entre elles — le cache de tuiles reste borné. */
const MAX_TILES = 128
async function phaseW(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: 800, h: 600, query: '?seed=8000' })
  const { page } = s
  try {
    await frame(page, 6)
    const jouerW = async (sab) => {
      await vue(page, 0, 0, 0.02)
      for (let i = 0; i < 80; i++) {
        await frame(page, 4)
        if (await page.evaluate(() => window.__encre.state().farMode && window.__encre.tiles.coverageComplete)) break
      }
      await dodo(400)
      await frame(page, 6)
      if (sab) await sabotage(page, sab)
      try {
        return await page.evaluate(() => {
          const E = window.__encre
          const app = E.app
          const ecran = [...E.tiles.tiles.values()].filter((t) => t.sprite.visible && t.alpha >= 1).map((t) => t.key)
          app.ticker.stop()
          // La PRÉMISSE : aucune frame entre deux captures.
          let frames = 0
          const compter = () => { frames++ }
          app.ticker.add(compter)
          let max = E.tiles.tiles.size
          let ok = 0
          let tuiles = 0
          let framesEntre = 0
          try {
            for (let k = 0; k < 20; k++) {
              // Vingt poses du semis, à trois zooms et trois densités de fichier :
              // cinq niveaux de tuile, des tuiles presque toujours neuves.
              const z = [0.01, 0.02, 0.04][k % 3]
              const taille = [1, 2, 4][Math.floor(k / 3) % 3]
              // Comme `capturerCadre` : la pose de capture épinglée, l'export sans
              // repeinture, la pose de l'ÉCRAN rendue, puis UNE repeinture d'entretien.
              E.teleporter(0, -4000 + (k % 5) * 2000, -3000 + Math.floor(k / 5) * 2000, z)
              const b = E.exporter({ cadre: 'vue', taille, format: 'png', repeindre: false })
              E.teleporter(0, 0, 0, 0.02)
              E.repeindreApresCapture?.()
              if (b.ok) ok++
              if (b.tuiles) tuiles++
              max = Math.max(max, E.tiles.tiles.size)
            }
            framesEntre = frames
            app.ticker.update(performance.now())
          } finally {
            app.ticker.remove(compter)
            app.ticker.lastTime = performance.now()
            app.ticker.start()
          }
          let evincees = 0
          let eteintes = 0
          for (const k of ecran) {
            const t = E.tiles.tiles.get(k)
            if (t === undefined) evincees++
            else if (t.alpha < 1 || !t.sprite.visible) eteintes++
          }
          return { framesEntre, ok, tuiles, max, fin: E.tiles.tiles.size, tuilesEcran: ecran.length, evincees, eteintes }
        })
      } finally {
        if (sab) await sabotage(page, { captureProtegeVisible: false })
      }
    }
    const r = await jouerW(null)
    j.cas(`${tag} · W · prémisse : 0 frame entre les 20 captures (ticker arrêté)`, '0', r.framesEntre, r.framesEntre === 0)
    j.cas(`${tag} · W · 20 captures sans frame, comme la façade : cache de tuiles ≤ ${MAX_TILES} + 8 après chacune, tuiles de l'écran intactes`,
      `20 ok · max ≤ ${MAX_TILES + 8} · 0 éteinte · 0 évincée`, r, r.ok === 20 && r.tuiles >= 10 && r.max <= MAX_TILES + 8 && r.tuilesEcran > 0 && r.eteintes === 0 && r.evincees === 0)
    if (!temoin) {
      const c = await jouerW({ captureProtegeVisible: true })
      j.cas(`CP · captureProtegeVisible : le cache reste ≤ ${MAX_TILES} + 8`, `≤ ${MAX_TILES + 8}`, c, c.max <= MAX_TILES + 8, { contrePreuve: true })
    }
  } finally {
    await s.fermer()
  }
}

async function phaseD(j, page, tag) {
  const calque = await calqueSeul(page, 'D')
  await poserPhoto(page, imgDamier(21), 'Devis.png', calque, 6e5, 6e5, 1)
  const plan = await page.evaluate(() => window.__encre.exportPlan({ cadre: 'tout', taille: 1024 }))
  await exiger(page, 'calques.modifier', { id: calque, visible: false })
  j.cas(`${tag} · D · le devis (avant le clic) dit la photo du cadre et la mémoire de ses niveaux`, '« 1 photo » · « Mo »', plan.photos ?? null,
    typeof plan.photos === 'string' && /1 photo\b/.test(plan.photos) && /Mo/.test(plan.photos))
}

async function phaseE(j, page, cdp, tag) {
  const calque = await calqueSeul(page, 'E')
  await vue(page, 500, 400, 1)
  await frame(page, 3)
  // Le rouge PLUS ANCIEN, la photo par-dessus (350..650 × 300..500), puis la gomme.
  await exiger(page, 'dessin.chemins', { cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }, calqueId: calque, chemins: [{ d: 'M 300 420 L 700 420', brosse: 'tech', taille: 50, couleur: ROUGE, opacite: 1 }] })
  await poserPhoto(page, IMG_E, 'E.png', calque, 350, 300, 1)
  await dodo(400)
  await frame(page, 6)
  await choisirOutil(page, 'gomme')
  const modeGomme = await page.evaluate(() => window.__encre.tools.eraserMode)
  await reglerTaille(page, 40)
  const toScr = (x, y) => [640 + (x - 500), 400 + (y - 400)]
  const [ax, ay] = toScr(520, 250)
  const [bx, by] = toScr(520, 560)
  const seg = segment(ax, ay, bx, by, 40, 0.6)
  const gene = await obstacle(page, seg)
  if (gene !== null) throw new Error(`gomme masquée : ${gene}`)
  await geste(cdp, seg)
  await frame(page, 4)
  await choisirOutil(page, 'technique')
  await page.mouse.move(5, 795)
  await dodo(300)
  await frame(page, 8)
  // L'écran : le tampon GL de la frame (pas une capture d'écran, qui porte l'UI).
  const R = { x0: 280, y0: 230, x1: 720, y1: 580 }
  const ecran = await page.evaluate((R) => {
    const E = window.__encre
    const gl = E.gl
    E.app.ticker.update(performance.now())
    const k = gl.drawingBufferWidth / E.app.renderer.screen.width
    const w = Math.round((R.x1 - R.x0) * k)
    const h = Math.round((R.y1 - R.y0) * k)
    const buf = new Uint8Array(w * h * 4)
    gl.readPixels(Math.round(R.x0 * k), gl.drawingBufferHeight - Math.round(R.y1 * k), w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf)
    return { w, h, k, px: Array.from(buf) }
  }, R)
  const b = await exporter(page, { cadre: 'vue', taille: 1, format: 'png' })
  const pts = []
  for (let y = 0; y < ecran.h; y += 3) for (let x = 0; x < ecran.w; x += 3) pts.push([x, y])
  const ex = b.ok ? await pixelsExport(page, pts.map(([x, y]) => [R.x0 * ecran.k + x, R.y0 * ecran.k + y])) : []
  let s = 0
  let n = 0
  for (let i = 0; i < ex.length; i++) {
    const [x, y] = pts[i]
    const o = ((ecran.h - 1 - y) * ecran.w + x) * 4
    const q = ex[i]
    if (q === null) continue
    s += (Math.abs(q[0] - ecran.px[o]) + Math.abs(q[1] - ecran.px[o + 1]) + Math.abs(q[2] - ecran.px[o + 2])) / 3
    n++
  }
  const moyen = n > 0 ? s / n : 255
  const lire = async (wx, wy) => (await pixelsExport(page, [toScr(wx, wy)]))[0]?.slice(0, 3) ?? null
  const proche = (a, c, t = 8) => a !== null && Math.max(...a.map((v, i) => Math.abs(v - c[i]))) <= t
  const papier = await page.evaluate(() => {
    const c = window.__encre.stack.background.color
    return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  })
  const P = { photo: await lire(420, 350), rougeSousPhoto: await lire(420, 420), gommePhoto: await lire(520, 350), gommeRouge: await lire(520, 440) }
  await exiger(page, 'calques.modifier', { id: calque, visible: false })
  j.cas(`${tag} · E · PNG ≡ ÉCRAN (gomme récente, rouge ancien sous la photo) : écart moyen sur 440 × 350 px`, '≤ 2/255', { ok: b.ok, moyen: +moyen.toFixed(2), points: n, gomme: modeGomme },
    b.ok && n > 1000 && moyen <= 2)
  j.cas(`${tag} · E · la PROFONDEUR décide dans le fichier : photo, rouge sous la photo → photo, gomme sur photo et sur rouge → papier`, 'bleu · bleu · papier · papier', P,
    proche(P.photo, BLEU) && proche(P.rougeSousPhoto, BLEU) && proche(P.gommePhoto, papier) && proche(P.gommeRouge, papier))
}

/** X : un damier de 32 texels — seize cases par côté, des bords nets à mesurer. */
const IMG_X = png(512, 512, (x, y) => { const v = (((x >> 5) + (y >> 5)) & 1) ? 230 : 25; return [v, v, v, 255] }, { alpha: false })

/** La photo X exportée ×4, vue ×0,02 (800 × 600) : l'intérieur de la photo dans le fichier. */
async function exportX(base, query, sab) {
  const s = await ouvrir({ base, w: 800, h: 600, query })
  const { page } = s
  try {
    await frame(page, 6)
    const l = await exiger(page, 'calques.lister', {})
    const id = (await exiger(page, 'calques.creer', { nom: 'X', auDessusDe: l.actif })).id
    await poserPhoto(page, IMG_X, 'X.png', id, -1024, -1024, 4)
    await vue(page, 0, 0, 0.02)
    await dodo(600)
    await frame(page, 20)
    if (sab) await sabotage(page, sab)
    let b
    try {
      b = await exporter(page, { cadre: 'vue', taille: 4, format: 'png' })
    } finally {
      if (sab) await sabotage(page, { tuileCaptureSansResolution: false })
    }
    // Centre de la photo au centre de la vue ; 2 048 unités × 0,02 × 4 = 164 px ; l'intérieur ±64.
    const pts = []
    for (let y = -64; y <= 64; y += 2) for (let x = -64; x <= 64; x += 2) pts.push([1600 + x, 1200 + y])
    const px = b.ok ? await pixelsExport(page, pts) : []
    return { ok: b.ok, refus: b.refus, tuiles: b.tuiles, px: px.map((q) => (q === null ? -1 : q[0])) }
  } finally {
    await s.fermer()
  }
}

async function phaseX(j, base, tag, temoin) {
  const claire = await exportX(base, '?seed=1', null)
  const dense = await exportX(base, '?seed=8000', null)
  const ecart = (a, b) => {
    if (a.px.length === 0 || a.px.length !== b.px.length) return 255
    let s = 0
    for (let i = 0; i < a.px.length; i++) s += Math.abs(a.px[i] - b.px[i])
    return s / a.px.length
  }
  const e = ecart(dense, claire)
  j.cas(`${tag} · X · export ×4 d'une photo : en VUE DENSE (tuiles) la même netteté qu'en vue claire (maille)`, 'tuiles · claire · ≤ 6/255',
    { dense: { ok: dense.ok, tuiles: dense.tuiles }, claire: { ok: claire.ok, tuiles: claire.tuiles }, ecart: +e.toFixed(2) }, dense.ok && claire.ok && dense.tuiles && !claire.tuiles && e <= 6)
  if (!temoin) {
    const sab = await exportX(base, '?seed=8000', { tuileCaptureSansResolution: true })
    const es = ecart(sab, claire)
    j.cas('CP · tuileCaptureSansResolution : en tuiles la même netteté qu\'en vue claire', '≤ 6/255', { ok: sab.ok, tuiles: sab.tuiles, ecart: +es.toFixed(2) }, sab.ok && sab.tuiles && es <= 6, { contrePreuve: true })
  }
}

/** L : 8 photos neuves dans un semis dense, export « Tout le dessin » en tuiles. */
async function phaseL(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=8000' })
  const { page } = s
  try {
    await frame(page, 6)
    const jouerL = async (k0, sab) => {
      const l = await exiger(page, 'calques.lister', {})
      const id = (await exiger(page, 'calques.creer', { nom: `L${k0}`, auDessusDe: l.actif })).id
      // Caméra AILLEURS : aucune tuile de la pose d'export n'existe avant elle.
      await vue(page, 1e6, 1e6, 1)
      await frame(page, 3)
      const centres = []
      for (let k = 0; k < 8; k++) {
        const x = -4000 + (k % 4) * 2200
        const y = -1500 + Math.floor(k / 4) * 2600
        await poserPhoto(page, imgL(k0 + k), `L${k0 + k}.png`, id, x, y, 2000 / 512)
        centres.push([x + 1000, y + 1000])
      }
      await page.evaluate(() => { window.__encre.tiles.passesImageMax = 0 })
      if (sab) await sabotage(page, sab)
      let b
      try {
        b = await exporter(page, { cadre: 'tout', taille: 1024, format: 'png' })
      } finally {
        if (sab) await sabotage(page, { captureSansPerimees: false, capturePlafonnee: false })
      }
      const passes = await page.evaluate(() => window.__encre.tiles.passesImageMax)
      const plan = await page.evaluate(() => window.__encre.exportPlan({ cadre: 'tout', taille: 1024 }))
      const m = plan.monde
      const f = 1024 / Math.max(m.x1 - m.x0, m.y1 - m.y0)
      const px = b.ok ? await pixelsExport(page, centres.map(([x, y]) => [(x - m.x0) * f, (y - m.y0) * f])) : []
      const presentes = px.filter((q) => q !== null && Math.abs(q[0] - MAGENTA[0]) <= 10 && Math.abs(q[2] - MAGENTA[2]) <= 10).length
      await exiger(page, 'calques.supprimer', { id })
      return { ok: b.ok, refus: b.refus, tuiles: b.tuiles, presentes, passes }
    }
    const r = await jouerL(0, null)
    j.cas(`${tag} · L · vue dense (?seed=8000), 8 photos neuves, « Tout le dessin » EN TUILES : les 8 dans le fichier`, 'ok · tuiles · 8/8', r, r.ok && r.tuiles && r.presentes === 8)
    j.cas(`${tag} · L · le plafond de 2 passes d'image d'une frame est LEVÉ pendant la capture`, '> 2 passes / update', r.passes, r.passes > 2)
    if (!temoin) {
      const a = await jouerL(20, { captureSansPerimees: true })
      j.cas('CP · captureSansPerimees : les 8 photos dans le fichier', '8/8', a, a.ok && a.presentes === 8, { contrePreuve: true })
      const c = await jouerL(40, { capturePlafonnee: true })
      j.cas('CP · capturePlafonnee : plus de 2 passes d\'image par update', '> 2', c.passes, c.passes > 2, { contrePreuve: true })
    }
  } finally {
    await s.fermer()
  }
}

/* ───────────────────────────── l'exécution ───────────────────────────── */

async function jouerSur(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page, cdp } = s
  const erreurs = []
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
  page.on('pageerror', (e) => erreurs.push(String(e)))
  try {
    await frame(page, 6)
    await phaseJ(j, page, tag)
    await phaseR(j, page, tag)
    await phaseA(j, page, tag)
    await phaseT(j, page, cdp, tag)
    await phaseV(j, page, tag)
    await phaseD(j, page, tag)
    await phaseE(j, page, cdp, tag)
    if (!temoin) {
      await phaseJ(j, page, tag, true)
      await phaseA(j, page, tag, true)
      await phaseT(j, page, cdp, tag, true)
      await phaseV(j, page, tag, true)
    }
    // Le REBASAGE en dernier : il translate toute la racine du document.
    await phaseB(j, page, tag)
    if (!temoin) await phaseB(j, page, tag, true)
    j.cas(`${tag} · console sans erreur`, '0', erreurs.length ? erreurs.slice(0, 3).join(' | ') : '0', erreurs.length === 0)
  } finally {
    await s.fermer()
  }
  await phaseL(j, base, tag, temoin)
  await phaseX(j, base, tag, temoin)
  await phaseS(j, base, tag, temoin)
  await phaseW(j, base, tag, temoin)
  await phaseQ(j, base, tag, temoin)
}

await jouer('banc:image-export — l\'export PNG des photos (T7a)', async (j) => {
  await jouerSur(j, URL_TESTE, 'patch', false)
})
if (URL_TEMOIN !== null) {
  await jouer('banc:image-export — TÉMOIN (doit être ROUGE)', async (j) => {
    await jouerSur(j, URL_TEMOIN, 'témoin', true)
  })
}
