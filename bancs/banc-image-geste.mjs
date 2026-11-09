/**
 * BANC DU GESTE D'INSERTION D'UNE PHOTO (calque-image, tranche T5 ;
 * `docs/calque-image/spec.md` § 1.2, § 1.3, § 1.5, § 1.6, § 6, § 9 T5).
 *
 * Ce que T5 promet, mesuré par de VRAIS gestes (headless) : le menu Actions ›
 * Ajouter (sélecteur de fichiers de Chrome, `filechooser`), un dépôt (`drop` à
 * `DataTransfer` synthétique), un collage (`paste` à `DataTransfer` synthétique),
 * ⌘Z / ⇧⌘Z au clavier.
 *  M. LE MENU : la photo arrive dans un calque NEUF au-dessus de l'actif, nommé
 *     d'après le fichier, actif ; dans le nœud du regard ; centrée sur la vue
 *     (≤ 1 px) et ajustée aux 2/3 ; sélectionnée, barre Transformation ouverte ;
 *     visible au pixel ; UN pas d'annulation — ⌘Z retire calque ET image, ⇧⌘Z les
 *     rend. Canevas tourné de 30° : la photo arrive DROITE à l'écran.
 *  T. TROIS FICHIERS : trois calques, un seul pas, la dernière sélectionnée.
 *  D. LE DÉPÔT : deux fichiers lâchés — le premier centré sur le point de dépôt
 *     (≤ 1 px), le second décalé de 24 px.
 *  C. LE COLLAGE : une image du presse-papiers → au centre de la vue, calque
 *     « Image collée » ; un collage sans image dit « Rien à coller ».
 *  H. LES REFUS NOMMÉS, rien de créé : HEIC (nommé), geste en cours.
 *  P. LE FOND DU ZOOM : à ×10¹² (la caméra a basculé de nœud), la photo naît dans le
 *     nœud du REGARD, à la même taille à l'écran — donc la même densité de
 *     texels — qu'à ×1, et visible.
 *  L. LES PLAFONDS : 128 images, puis 64 calques — refus nommé, rien de créé.
 * Contre-preuves (`__encre.imageSabotage`) : `insertionSansLot` (⌘Z laisse le
 * calque), `depotAuCentre` (le centre loin du dépôt), `insertionALaRacine` (la
 * photo profonde hors du nœud du regard).
 *
 * Témoin : `ENCRE_URL_TEMOIN` (57d1804, sans T5) — doit être ROUGE (aucune
 * entrée, dépôt ignoré, ⌘V « rien à coller »).
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-image-geste.mjs
 */
import { frame, geste, jouer, ouvrir, relacher } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'
import { png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:image-geste — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
/**
 * LE FOND DU ZOOM : ×10¹², et pas ×10⁹ — la caméra ne quitte la racine qu'au-delà
 * de 2³² ≈ 4,3·10⁹ de zoom local (`camera.ts`, la bande d'étage) ; à ×10⁹ le nœud
 * du regard EST la racine, et le cas ne prouverait rien (mesuré : nœud 0).
 */
const ZOOM_PROFOND = 1e12
const ecart = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))

/* ─────────────── les photos, ANNONCÉES avant toute mesure ─────────────── */

/** Une photo k : 400 × 300 opaque, uni d'une couleur propre à k (une empreinte chacune). */
const couleurDe = (k) => [40 + ((k * 53) % 180), 200 - ((k * 37) % 150), 60 + ((k * 91) % 170)]
const photo = (k, w = 400, h = 300) => png(w, h, () => [...couleurDe(k), 255], { alpha: false })
const fichier = (k, nom, w, h) => ({ name: nom, mimeType: 'image/png', buffer: photo(k, w, h) })
/** Un HEIC : l'en-tête `ftyp heic` puis du remplissage — Chrome ne le décode pas. */
const HEIC = {
  name: 'IMG_0042.heic',
  mimeType: 'image/heic',
  buffer: Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic', 'latin1'), Buffer.alloc(4), Buffer.from('mif1heic', 'latin1'), Buffer.alloc(4000, 7)]),
}

/* ───────────────────────────── outillage ───────────────────────────── */

const etat = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const ims = E.strokes.filter((s) => !s.deleted && s.forme === 'image')
    return {
      calques: E.stack.layers().length,
      actif: E.stack.activeId,
      ordre: E.stack.layers().map((l) => l.id),
      noms: E.stack.layers().map((l) => l.name),
      images: ims.map((s) => s.id),
      pas: E.history.done.length,
      selection: E.state().selection,
      outil: E.tools.tool,
      barre: E.tools.selBarre,
      noeud: E.camera.node,
    }
  })
const toastLu = (page) => page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
const viderToast = (page) => page.evaluate(() => {
  const t = document.getElementById('toast')
  if (t) t.textContent = ''
})

/** L'image `id` à l'écran : son centre et ses quatre coins, en px de la vue
 * (le nœud de l'image ramené à l'écran par la caméra — `noeudVersEcran`). */
const ecranImage = (page, id) =>
  page.evaluate((i) => {
    const E = window.__encre
    const s = E.image(i)
    const c = E.camera
    const pt = (u, v) => {
      const m = s.m
      const q = m[6] * u + m[7] * v + m[8]
      const x = s.originX + (m[0] * u + m[1] * v + m[2]) / q / s.drawZoom
      const y = s.originY + (m[3] * u + m[4] * v + m[5]) / q / s.drawZoom
      if (!c.noeudVersEcran(x, y, s.nd)) return null
      return [c.ecrX, c.ecrY]
    }
    return { nd: s.nd, layerId: s.layerId, drawZoom: s.drawZoom, centre: pt(s.w / 2, s.h / 2), coins: [pt(0, 0), pt(s.w, 0), pt(s.w, s.h), pt(0, s.h)] }
  }, id)

async function patch(page, x, y) {
  const b = await page.screenshot({ clip: { x: Math.round(x) - 2, y: Math.round(y) - 2, width: 5, height: 5 } })
  return page.evaluate(async (s) => {
    const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob())
    const cv = new OffscreenCanvas(bmp.width, bmp.height)
    const g = cv.getContext('2d')
    g.drawImage(bmp, 0, 0)
    const d = g.getImageData(0, 0, bmp.width, bmp.height).data
    const t = [0, 0, 0]
    for (let k = 0; k < d.length; k += 4) for (let c = 0; c < 3; c++) t[c] += d[k + c]
    return t.map((v) => Math.round(v / (d.length / 4)))
  }, b.toString('base64'))
}

/** Attend (ms RÉELLES) que le document porte `n` images vivantes. */
async function attendreImages(page, n, ms = 8000) {
  const fin = Date.now() + ms
  while (Date.now() < fin) {
    if ((await etat(page)).images.length === n) return true
    await dodo(100)
  }
  return false
}

/**
 * LE GESTE DU MENU : Actions › Ajouter › « Insérer un fichier », le sélecteur de
 * Chrome reçoit `fichiers`. `false` : la rangée n'existe pas (témoin).
 */
async function insererParMenu(page, fichiers, rangee = '#act-image-fichier') {
  if ((await page.$(rangee)) === null) return false
  if (!(await page.evaluate(() => document.getElementById('actions')?.classList.contains('ouvert')))) await page.click('#btn-actions')
  await page.click('#hub-tab-ajouter')
  const [fc] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null), page.click(rangee)])
  if (fc === null) return false
  await fc.setFiles(fichiers)
  return true
}

/** UN DÉPÔT sur la toile : `drop` au point (x, y), fichiers dans un `DataTransfer`. */
const deposer = (page, fichiers, x, y) =>
  page.evaluate(([fs, px, py]) => {
    const dt = new DataTransfer()
    for (const f of fs) dt.items.add(new File([Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0))], f.name, { type: f.type }))
    const cible = window.__encre.app.canvas
    cible.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, clientX: px, clientY: py, bubbles: true, cancelable: true }))
    cible.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: px, clientY: py, bubbles: true, cancelable: true }))
  }, [fichiers.map((f) => ({ name: f.name, type: f.mimeType, b64: f.buffer.toString('base64') })), x, y])

/** UN COLLAGE : `paste` sur le document, une image (ou rien) dans le presse-papiers. */
const coller = (page, f) =>
  page.evaluate((x) => {
    const dt = new DataTransfer()
    if (x !== null) dt.items.add(new File([Uint8Array.from(atob(x.b64), (c) => c.charCodeAt(0))], x.name, { type: x.type }))
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
  }, f === null ? null : { name: f.name, type: f.mimeType, b64: f.buffer.toString('base64') })

const appeler = (page, nom, entree) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])

/**
 * LE VERROU D'IMPORT : `File.prototype.arrayBuffer` (lu par l'empreinte du
 * magasin) est retenu pour les fichiers dont le nom commence par `prefixe`,
 * jusqu'à `window.__liberer()` — de quoi faire tomber un événement PENDANT
 * l'import d'un lot, à coup sûr. `window.__retenu` dit qu'il est atteint.
 */
const retenir = (page, prefixe) =>
  page.evaluate((p) => {
    const orig = window.__abOrig ?? File.prototype.arrayBuffer
    window.__abOrig = orig
    window.__retenu = false
    let liberer
    const porte = new Promise((r) => { liberer = r })
    window.__liberer = () => liberer()
    File.prototype.arrayBuffer = function () {
      if (this.name.startsWith(p)) {
        window.__retenu = true
        return porte.then(() => orig.call(this))
      }
      return orig.call(this)
    }
  }, prefixe)
const lacher = (page) => page.evaluate(() => {
  window.__liberer?.()
  if (window.__abOrig) File.prototype.arrayBuffer = window.__abOrig
})
async function attendreRetenu(page, ms = 8000) {
  const fin = Date.now() + ms
  while (Date.now() < fin) {
    if (await page.evaluate(() => window.__retenu === true)) return true
    await dodo(50)
  }
  return false
}

const sabotage = (page, o) => page.evaluate((s) => Object.assign(window.__encre.imageSabotage ?? {}, s), o)
const poserVue = (page, z = 1, angle = 0) =>
  page.evaluate(([zz, a]) => {
    window.__encre.teleporter(0, 500, 400, zz)
    if (a !== 0) window.__encre.camera.setAngle(a)
  }, [z, angle])

/* ───────────────────────────── les phases ───────────────────────────── */

async function phaseMenu(j, page, tag, temoin) {
  await poserVue(page)
  await frame(page, 4)
  const e0 = await etat(page)
  const ok = await insererParMenu(page, [fichier(1, 'Chat roux.png')])
  j.cas(`${tag} · M · Actions › Ajouter › « Insérer un fichier » existe et ouvre le sélecteur`, 'vrai', ok, ok)
  const arrivee = ok && (await attendreImages(page, e0.images.length + 1))
  const e1 = await etat(page)
  j.cas(`${tag} · M · une photo insérée`, `${e0.images.length + 1} image(s)`, e1.images.length, arrivee)
  if (!arrivee) return null
  const id = e1.images.at(-1)
  const iAvant = e0.ordre.indexOf(e0.actif)
  const nouveau = e1.ordre.find((l) => !e0.ordre.includes(l))
  j.cas(`${tag} · M · un calque NEUF juste au-dessus de l'actif, nommé d'après le fichier, actif`, `index ${iAvant + 1}, « Chat roux », actif`,
    { index: e1.ordre.indexOf(nouveau), nom: e1.noms[e1.ordre.indexOf(nouveau)], actif: e1.actif === nouveau },
    e1.calques === e0.calques + 1 && e1.ordre.indexOf(nouveau) === iAvant + 1 && e1.noms[e1.ordre.indexOf(nouveau)] === 'Chat roux' && e1.actif === nouveau)
  const g = await ecranImage(page, id)
  const lw = Math.hypot(g.coins[1][0] - g.coins[0][0], g.coins[1][1] - g.coins[0][1])
  const lh = Math.hypot(g.coins[3][0] - g.coins[0][0], g.coins[3][1] - g.coins[0][1])
  const ajuste = Math.max(lw / (0.66 * W), lh / (0.66 * H))
  j.cas(`${tag} · M · dans le nœud du regard, centrée sur la vue (≤ 1 px), ajustée aux 2/3`, 'nd = caméra · ≤ 1 px · 2/3',
    { nd: g.nd, camera: e1.noeud, centre: g.centre.map((v) => +v.toFixed(2)), ajuste: +ajuste.toFixed(4), calque: g.layerId === nouveau },
    g.nd === e1.noeud && Math.hypot(g.centre[0] - W / 2, g.centre[1] - H / 2) <= 1 && Math.abs(ajuste - 1) < 1e-3 && g.layerId === nouveau)
  j.cas(`${tag} · M · sélectionnée, barre Transformation ouverte`, 'sélection 1 · lasso · transform', { selection: e1.selection, outil: e1.outil, barre: e1.barre },
    e1.selection === 1 && e1.outil === 'lasso' && e1.barre === 'transform')
  j.cas(`${tag} · M · UN pas d'annulation`, `+1 pas`, e1.pas - e0.pas, e1.pas === e0.pas + 1)
  // Désélectionnée (sinon la teinte de sélection colore la mesure), son niveau arrivé.
  await page.keyboard.press('Escape')
  await dodo(800)
  await frame(page, 4)
  const c = await patch(page, W / 2 + 60, H / 2 + 40)
  j.cas(`${tag} · M · la photo est À L'ÉCRAN`, `≈ ${couleurDe(1)}`, c, ecart(c, couleurDe(1)) <= 3)
  await page.keyboard.press('Meta+z')
  await frame(page, 4)
  const e2 = await etat(page)
  j.cas(`${tag} · M · ⌘Z retire le calque ET la photo`, `${e0.calques} calques, ${e0.images.length} image(s)`, { calques: e2.calques, images: e2.images.length },
    e2.calques === e0.calques && e2.images.length === e0.images.length)
  await page.keyboard.press('Meta+Shift+z')
  await frame(page, 4)
  const e3 = await etat(page)
  j.cas(`${tag} · M · ⇧⌘Z les rend`, `${e1.calques} calques, ${e1.images.length} image(s)`, { calques: e3.calques, images: e3.images.length },
    e3.calques === e1.calques && e3.images.length === e1.images.length)
  if (temoin) return id
  // Canevas TOURNÉ de 30° : la photo arrive droite à l'écran.
  const tourne = await page.evaluate(() => {
    const c = window.__encre.camera
    c.setAngle(Math.PI / 6)
    return c.angle
  })
  await frame(page, 3)
  const n0 = (await etat(page)).images.length
  await insererParMenu(page, [fichier(2, 'Tournée.png')])
  await attendreImages(page, n0 + 1)
  const id2 = (await etat(page)).images.at(-1)
  const g2 = await ecranImage(page, id2)
  const pente = (g2.coins[1][1] - g2.coins[0][1]) / (g2.coins[1][0] - g2.coins[0][0])
  j.cas(`${tag} · M · canevas tourné (${(tourne * 180 / Math.PI).toFixed(0)}°) : la photo arrive DROITE à l'écran`, 'pente du bord haut ≈ 0, angle ≠ 0',
    { angle: +tourne.toFixed(3), pente: +pente.toExponential(2) }, Math.abs(tourne) > 0.1 && Math.abs(pente) < 1e-6)
  await page.evaluate(() => {
    const c = window.__encre.camera
    c.setAngle(0)
  })
  await page.keyboard.press('Escape')
  return id
}

async function phaseTrois(j, page, tag) {
  await poserVue(page)
  const e0 = await etat(page)
  const ok = await insererParMenu(page, [fichier(3, 'Un.png'), fichier(4, 'Deux.png'), fichier(5, 'Trois.png')])
  const arrivee = ok && (await attendreImages(page, e0.images.length + 3))
  const e1 = await etat(page)
  j.cas(`${tag} · T · trois fichiers → trois calques, UN pas, la dernière sélectionnée`, '+3 calques · +3 images · +1 pas · sélection 1',
    { calques: e1.calques - e0.calques, images: e1.images.length - e0.images.length, pas: e1.pas - e0.pas, selection: e1.selection, noms: e1.noms.slice(-3) },
    arrivee && e1.calques === e0.calques + 3 && e1.pas === e0.pas + 1 && e1.selection === 1)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Meta+z')
  await frame(page, 4)
  const e2 = await etat(page)
  j.cas(`${tag} · T · un ⌘Z retire les trois`, `${e0.calques} calques`, { calques: e2.calques, images: e2.images.length }, e2.calques === e0.calques && e2.images.length === e0.images.length)
}

async function phaseDepot(j, page, tag, sab = false) {
  await poserVue(page)
  const e0 = await etat(page)
  const [x, y] = [400, 300]
  await deposer(page, [fichier(6 + (sab ? 10 : 0), 'Dépôt 1.png'), fichier(7 + (sab ? 10 : 0), 'Dépôt 2.png')], x, y)
  const arrivee = await attendreImages(page, e0.images.length + 2)
  const e1 = await etat(page)
  if (!arrivee) {
    j.cas(`${tag} · D · deux fichiers lâchés → deux photos`, '+2', e1.images.length - e0.images.length, false, sab ? { contrePreuve: true } : {})
    return
  }
  const g1 = await ecranImage(page, e1.images.at(-2))
  const g2 = await ecranImage(page, e1.images.at(-1))
  const d1 = Math.hypot(g1.centre[0] - x, g1.centre[1] - y)
  const d2 = Math.hypot(g2.centre[0] - x - 24, g2.centre[1] - y - 24)
  if (sab) {
    j.cas('CP · depotAuCentre : centre de la photo au point de dépôt', '≤ 1 px', +d1.toFixed(2), d1 <= 1, { contrePreuve: true })
  } else {
    j.cas(`${tag} · D · centrée sur le point de dépôt (≤ 1 px), la seconde en cascade de 24 px`, '≤ 1 px · ≤ 1 px', { d1: +d1.toFixed(3), d2: +d2.toFixed(3) }, d1 <= 1 && d2 <= 1)
  }
  await page.keyboard.press('Escape')
  await page.keyboard.press('Meta+z')
  await frame(page, 3)
}

async function phaseColler(j, page, tag) {
  await poserVue(page)
  const e0 = await etat(page)
  await viderToast(page)
  await coller(page, { ...fichier(8, 'image.png') })
  const arrivee = await attendreImages(page, e0.images.length + 1)
  const e1 = await etat(page)
  const g = arrivee ? await ecranImage(page, e1.images.at(-1)) : null
  j.cas(`${tag} · C · une image collée → calque « Image collée », au centre de la vue (≤ 1 px)`, '« Image collée » · ≤ 1 px',
    { arrivee, nom: e1.noms.at(e1.ordre.indexOf(e1.actif)), centre: g?.centre.map((v) => +v.toFixed(2)) ?? null },
    arrivee && e1.noms[e1.ordre.indexOf(e1.actif)] === 'Image collée' && Math.hypot(g.centre[0] - W / 2, g.centre[1] - H / 2) <= 1)
  if (arrivee) {
    await page.keyboard.press('Escape')
    await page.keyboard.press('Meta+z')
    await frame(page, 3)
  }
  await viderToast(page)
  await coller(page, null)
  await dodo(300)
  const t = await toastLu(page)
  j.cas(`${tag} · C · un collage SANS image le dit`, '« Rien à coller »', t, /Rien à coller/.test(t))
}

async function phaseRefus(j, page, tag) {
  await poserVue(page)
  // Une sélection vivante (tout le calque actif) : un refus ne doit pas la perdre.
  await page.keyboard.press('Meta+a')
  await frame(page, 2)
  const e0 = await etat(page)
  await viderToast(page)
  await insererParMenu(page, [HEIC])
  await dodo(1500)
  const t = await toastLu(page)
  const e1 = await etat(page)
  j.cas(`${tag} · H · un HEIC est refusé EN LE NOMMANT, rien de créé`, '« IMG_0042.heic » · 0 calque · 0 image',
    { toast: t, calques: e1.calques - e0.calques, images: e1.images.length - e0.images.length },
    t.includes('IMG_0042.heic') && e1.calques === e0.calques && e1.images.length === e0.images.length)
  j.cas(`${tag} · H · la sélection en cours SURVIT au refus`, `sélection ${e0.selection}`, e1.selection, e0.selection > 0 && e1.selection === e0.selection)
  await page.keyboard.press('Escape')
  // Deux refus et une photo : UN toast pour les refus, la photo posée.
  await viderToast(page)
  const n0 = (await etat(page)).images.length
  await insererParMenu(page, [HEIC, { ...HEIC, name: 'IMG_0043.heic' }, fichier(12, 'Seule bonne.png')])
  await attendreImages(page, n0 + 1)
  await dodo(300)
  const t3 = await toastLu(page)
  const e3 = await etat(page)
  j.cas(`${tag} · H · deux refus sur trois : UN toast qui les compte, la bonne posée`, '« 2 photos sur 3 refusées » · +1 image', { toast: t3, images: e3.images.length - n0 },
    /2 photos sur 3 refusées/.test(t3) && t3.includes('IMG_0043.heic') && e3.images.length === n0 + 1)
  if (e3.images.length === n0 + 1) {
    await page.keyboard.press('Escape')
    await page.keyboard.press('Meta+z')
    await frame(page, 3)
  }
  // Un geste en cours : l'insertion est refusée et le dit.
  const outil = await choisirOutil(page, 'stylo')
  void outil
  const s = page.__cdp
  await geste(s, [[300, 600], [340, 610], [380, 620]], { type: 'mouse', sansRelache: true })
  await viderToast(page)
  if ((await page.$('#act-image-fichier-entree')) !== null) {
    await page.setInputFiles('#act-image-fichier-entree', [fichier(9, 'Pendant.png')])
  }
  await dodo(800)
  const t2 = await toastLu(page)
  await relacher(s, 380, 620, 'mouse')
  await frame(page, 3)
  const e2 = await etat(page)
  j.cas(`${tag} · H · pendant un tracé, l'insertion est refusée et le dit`, '« Terminez le geste » · 0 image', { toast: t2, images: e2.images.length - e0.images.length },
    /Terminez le geste/.test(t2) && e2.images.length === e0.images.length)
  await page.keyboard.press('Meta+z') // le trait du refus
  await frame(page, 3)
}

async function phaseProfond(j, page, tag, sab = false) {
  // Référence : la taille à l'écran d'une photo insérée à ×1.
  await poserVue(page)
  await page.evaluate((z) => {
    const c = window.__encre.camera
    c.zoomAtDirect(640, 400, z / c.tzoom)
  }, ZOOM_PROFOND)
  await frame(page, 6)
  await dodo(300)
  const cam = await page.evaluate(() => ({ node: window.__encre.camera.node, zoom: window.__encre.camera.zoom }))
  if (!sab) j.cas(`${tag} · P · prémisse : à ×10¹² la caméra a basculé de nœud`, 'nœud ≠ 0', cam, cam.node !== 0)
  const e0 = await etat(page)
  await insererParMenu(page, [fichier(sab ? 21 : 11, sab ? 'Profonde CP.png' : 'Profonde.png')])
  const arrivee = await attendreImages(page, e0.images.length + 1)
  if (!arrivee) {
    j.cas(`${tag} · P · insertion à ×10¹²`, 'une photo', 'aucune', false, sab ? { contrePreuve: true } : {})
    return
  }
  const id = (await etat(page)).images.at(-1)
  const g = await ecranImage(page, id)
  if (sab) {
    j.cas('CP · insertionALaRacine : la photo profonde dans le nœud du regard', `nd ${cam.node}`, { nd: g.nd }, g.nd === cam.node, { contrePreuve: true })
  } else {
    const lw = Math.hypot(g.coins[1][0] - g.coins[0][0], g.coins[1][1] - g.coins[0][1])
    const lh = Math.hypot(g.coins[3][0] - g.coins[0][0], g.coins[3][1] - g.coins[0][1])
    j.cas(`${tag} · P · à ×10¹² : dans le nœud du REGARD, même taille à l'écran qu'à ×1 (même densité de texels), centrée`,
      `nd ${cam.node} · ${(0.66 * H * 4 / 3).toFixed(1)} × ${(0.66 * H).toFixed(1)} px ± 1 · ≤ 1 px`,
      { nd: g.nd, drawZoom: +g.drawZoom.toPrecision(4), taille: [+lw.toFixed(2), +lh.toFixed(2)], centre: g.centre?.map((v) => +v.toFixed(2)) },
      g.nd === cam.node && Math.abs(lw - 0.66 * H * 4 / 3) <= 1 && Math.abs(lh - 0.66 * H) <= 1 && Math.hypot(g.centre[0] - W / 2, g.centre[1] - H / 2) <= 1)
    await page.keyboard.press('Escape')
    await dodo(800)
    await frame(page, 4)
    const c = await patch(page, W / 2 + 50, H / 2 + 30)
    j.cas(`${tag} · P · la photo profonde est À L'ÉCRAN`, `≈ ${couleurDe(11)}`, c, ecart(c, couleurDe(11)) <= 3)
  }
  await page.keyboard.press('Escape')
  await page.keyboard.press('Meta+z')
  await frame(page, 3)
  await poserVue(page)
}

/**
 * LE DOCUMENT CHANGE PENDANT L'IMPORT D'UN LOT (garde T5, bloquant) : le 1er
 * fichier est rangé, le 2e retenu ; un `.encre` est importé (le document est
 * REMPLACÉ) ; le 2e lâché. Rien ne doit être posé — ni dans le nouveau document,
 * ni dans l'ancien (il n'est plus). Contre-preuve : `insertionSansEpoque`.
 */
async function phaseBascule(j, page, tag, sab = false) {
  await poserVue(page)
  const exp = await appeler(page, 'fichiers.exporter', { format: 'encre' })
  if (!exp.ok) {
    j.cas(`${tag} · B · prémisse : export .encre`, 'ok', JSON.stringify(exp.erreur), false)
    return
  }
  await sabotage(page, { insertionSansEpoque: sab })
  await retenir(page, 'Bascule 2')
  const k = sab ? 60 : 50
  await viderToast(page)
  const lance = insererParMenu(page, [fichier(k, 'Bascule 1.png'), fichier(k + 1, 'Bascule 2.png'), fichier(k + 2, 'Bascule 3.png')])
  await lance
  const retenu = await attendreRetenu(page)
  const imp = await appeler(page, 'fichiers.importer', { encre: exp.sortie.base64 })
  await lacher(page)
  await dodo(2000)
  await frame(page, 4)
  const t = await toastLu(page)
  const poses = await page.evaluate(() => {
    const E = window.__encre
    return E.stack.layers().filter((l) => l.name.startsWith('Bascule')).length +
      E.strokes.filter((x) => !x.deleted && x.forme === 'image' && E.stack.layers().find((l) => l.id === x.layerId)?.name.startsWith('Bascule')).length
  })
  await sabotage(page, { insertionSansEpoque: false })
  const nom = sab ? 'CP · insertionSansEpoque : rien de posé après un changement de document en vol' : `${tag} · B · le document change pendant l'import d'un lot de 3 : RIEN n'est posé, et c'est dit`
  j.cas(nom, '0 calque « Bascule », « Le document a changé »', { retenu, importe: imp.ok, poses, toast: t },
    retenu && imp.ok && poses === 0 && (sab || /Le document a changé/.test(t)), sab ? { contrePreuve: true } : {})
}

/** ÉCHAP PENDANT UN IMPORT (garde T5, 3) : l'import long se DIT (toast au-delà de
 * 300 ms, avec sa sortie), et Échap le quitte — rien de posé, et c'est dit. */
async function phaseEchap(j, page, tag) {
  await poserVue(page)
  const n0 = (await etat(page)).images.length
  await retenir(page, 'Échap')
  await viderToast(page)
  await insererParMenu(page, [fichier(70, 'Échap 1.png')])
  const retenu = await attendreRetenu(page)
  await dodo(600)
  const annonce = await toastLu(page)
  await page.keyboard.press('Escape')
  await lacher(page)
  await dodo(800)
  const t = await toastLu(page)
  const n1 = (await etat(page)).images.length
  j.cas(`${tag} · E · un import long se dit (« Import de… — Échap »), Échap le quitte, rien de posé`, 'annonce · « Import annulé » · +0 image',
    { retenu, annonce, toast: t, images: n1 - n0 }, retenu && /Import de la photo/.test(annonce) && /Échap/.test(annonce) && /Import annulé/.test(t) && n1 === n0)
  // Un CHANGEMENT D'OUTIL par l'utilisateur pendant l'import l'abandonne aussi.
  await retenir(page, 'Outil')
  await viderToast(page)
  await insererParMenu(page, [fichier(71, 'Outil 1.png')])
  const retenu2 = await attendreRetenu(page)
  const avant = await page.evaluate(() => window.__encre.tools.tool)
  await page.keyboard.press('e')
  const apres = await page.evaluate(() => window.__encre.tools.tool)
  await lacher(page)
  await dodo(800)
  const t2 = await toastLu(page)
  const n2 = (await etat(page)).images.length
  j.cas(`${tag} · E · un changement d'outil pendant l'import l'abandonne`, 'outil changé · « Import annulé » · +0 image', { retenu: retenu2, avant, apres, toast: t2, images: n2 - n1 },
    retenu2 && avant !== apres && /Import annulé/.test(t2) && n2 === n1)
  // PENDANT UN REJEU (le film du dessin) : refus nommé.
  const lance = await page.evaluate(() => window.__encre.rejouer(6, false) !== null)
  await dodo(300)
  const enCours = await page.evaluate(() => window.__encre.rejeuProgres() !== null)
  await viderToast(page)
  await coller(page, fichier(72, 'Pendant le film.png'))
  await dodo(500)
  const t3 = await toastLu(page)
  await page.evaluate(() => window.__encre.rejeuAnnuler())
  await dodo(500)
  const n3 = (await etat(page)).images.length
  j.cas(`${tag} · E · pendant le film du dessin, l'insertion est refusée et le dit`, '« film du dessin » · +0 image', { lance, enCours, toast: t3, images: n3 - n2 },
    enCours && /film du dessin/.test(t3) && n3 === n2)
}

async function phasePlafonds(j, page, tag) {
  await poserVue(page)
  // 128 images : posées par le crochet de banc (même original, un calque).
  const n = await page.evaluate(async (b64) => {
    const E = window.__encre
    const r = await E.images.importer(b64, 'plafond.png', 'image/png')
    let k = E.strokes.filter((s) => !s.deleted && s.forme === 'image').length
    while (k < 128) {
      const p = E.poserImage({ img: r.img, m: [0.05, 0, 900, 0, 0.05, 700, 0, 0, 1] })
      if (!p.ok) break
      k++
    }
    return k
  }, photo(30, 40, 30).toString('base64'))
  const e0 = await etat(page)
  await viderToast(page)
  await insererParMenu(page, [fichier(31, 'Une de trop.png')])
  await dodo(800)
  const t = await toastLu(page)
  const e1 = await etat(page)
  j.cas(`${tag} · L · 128 images : refus nommé, rien de créé`, '« 128 images » · 0 calque · 0 image', { avant: n, toast: t, calques: e1.calques - e0.calques, images: e1.images.length - e0.images.length },
    n === 128 && /128 images/.test(t) && e1.calques === e0.calques && e1.images.length === e0.images.length)
  // 64 calques.
  const c = await page.evaluate(async () => {
    let k = window.__encre.stack.layers().length
    while (k < 64) {
      const r = await window.encre.appeler('calques.creer', {})
      if (!r.ok) break
      k++
    }
    return k
  })
  const e2 = await etat(page)
  await viderToast(page)
  await insererParMenu(page, [fichier(32, 'Un calque de trop.png')])
  await dodo(800)
  const t2 = await toastLu(page)
  const e3 = await etat(page)
  j.cas(`${tag} · L · 64 calques : refus nommé, rien de créé`, '« 64 calques » · 0 calque', { avant: c, toast: t2, calques: e3.calques - e2.calques },
    c === 64 && /64 calques/.test(t2) && e3.calques === e2.calques && e3.images.length === e2.images.length)
}

async function phaseContrePreuves(j, page) {
  // insertionSansLot : ⌘Z laisse le calque.
  await sabotage(page, { insertionSansLot: true })
  await poserVue(page)
  const e0 = await etat(page)
  await insererParMenu(page, [fichier(40, 'Sans lot.png')])
  await attendreImages(page, e0.images.length + 1)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Meta+z')
  await frame(page, 4)
  const e1 = await etat(page)
  j.cas('CP · insertionSansLot : un ⌘Z retire calque ET photo', `${e0.calques} calques, ${e0.images.length} image(s)`, { calques: e1.calques, images: e1.images.length },
    e1.calques === e0.calques && e1.images.length === e0.images.length, { contrePreuve: true })
  await page.keyboard.press('Meta+z')
  await frame(page, 3)
  await sabotage(page, { insertionSansLot: false, depotAuCentre: true })
  await phaseDepot(j, page, 'CP', true)
  await sabotage(page, { depotAuCentre: false, insertionALaRacine: true })
  await phaseProfond(j, page, 'CP', true)
  await sabotage(page, { insertionALaRacine: false })
}

/**
 * ⌘V PENDANT L'OUVERTURE (garde T5, passe 2) — sans `?seed`, le démarrage attend la
 * Galerie, le verrou d'écriture et la base. Un script d'amorce RETARDE le verrou
 * (`navigator.locks.request` de `encre-ecrivain:…`, 1,5 s) et colle une image
 * À CET INSTANT — les portes de l'insertion sont posées, le document pas encore
 * chargé. Attendu : refus nommé, document chargé intact (aucun calque ni image
 * « Pendant ouverture »), aucune exception. Contre-preuve : le refus éteint
 * (`globalThis.__encreSabotageOuverture`, lu par l'app à sa naissance).
 */
function amorceOuverture(arg) {
  window.__toasts = []
  window.__erreursOuverture = []
  window.addEventListener('error', (e) => window.__erreursOuverture.push(String(e.message)))
  window.addEventListener('unhandledrejection', (e) => window.__erreursOuverture.push(String(e.reason)))
  if (arg.sabotage) globalThis.__encreSabotageOuverture = true
  const octets = Uint8Array.from(atob(arg.b64), (c) => c.charCodeAt(0))
  const req = navigator.locks.request.bind(navigator.locks)
  let fait = false
  navigator.locks.request = (nom, ...reste) => {
    if (!fait && String(nom).startsWith('encre-ecrivain:')) {
      fait = true
      window.__colleAOuverture = true
      const el = document.getElementById('toast')
      if (el) new MutationObserver(() => window.__toasts.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true })
      const dt = new DataTransfer()
      dt.items.add(new File([octets], 'Pendant ouverture.png', { type: 'image/png' }))
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
      return new Promise((r) => setTimeout(r, 1500)).then(() => req(nom, ...reste))
    }
    return req(nom, ...reste)
  }
}

async function phaseOuverture(j, base, tag, sab = false) {
  const s = await ouvrir({ base, w: W, h: H, query: '', init: amorceOuverture, initArg: { b64: photo(80).toString('base64'), sabotage: sab } })
  const { page } = s
  try {
    await dodo(1500)
    await frame(page, 4)
    const r = await page.evaluate(() => {
      const E = window.__encre
      return {
        colle: window.__colleAOuverture === true,
        refus: window.__toasts.some((t) => /Le document s’ouvre/.test(t)),
        toasts: window.__toasts.slice(0, 4),
        calques: E.stack.layers().map((l) => l.name).filter((n) => n.startsWith('Pendant')),
        images: E.strokes.filter((x) => !x.deleted && x.forme === 'image').length,
        erreurs: window.__erreursOuverture.slice(0, 3),
      }
    })
    if (sab) {
      j.cas('CP · insertionPendantOuverture : ⌘V pendant l’ouverture refusé en le nommant', '« Le document s’ouvre »', r, r.colle && r.refus, { contrePreuve: true })
    } else {
      j.cas(`${tag} · O · ⌘V PENDANT L'OUVERTURE : refus nommé, document chargé intact, aucune exception`,
        '« Le document s’ouvre » · 0 calque · 0 image · 0 erreur', r, r.colle && r.refus && r.calques.length === 0 && r.images === 0 && r.erreurs.length === 0)
    }
  } finally {
    await s.fermer()
  }
}

/* ───────────────────────────── l'exécution ───────────────────────────── */

async function jouerSur(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page, cdp } = s
  page.__cdp = cdp
  const erreurs = []
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
  try {
    await frame(page, 6)
    await phaseMenu(j, page, tag, temoin)
    await phaseTrois(j, page, tag)
    await phaseDepot(j, page, tag)
    await phaseColler(j, page, tag)
    await phaseRefus(j, page, tag)
    await phaseProfond(j, page, tag)
    if (!temoin) {
      await phaseEchap(j, page, tag)
      await phaseContrePreuves(j, page)
      await phaseBascule(j, page, tag)
      await phaseBascule(j, page, tag, true)
      await phasePlafonds(j, page, tag)
      j.cas(`${tag} · console sans erreur`, '0', erreurs.length ? erreurs.slice(0, 3).join(' | ') : '0', erreurs.length === 0)
    }
  } finally {
    await s.fermer()
  }
}

await jouer('banc:image-geste — insérer une photo (T5)', async (j) => {
  await jouerSur(j, URL_TESTE, 'patch', false)
  await phaseOuverture(j, URL_TESTE, 'patch')
  await phaseOuverture(j, URL_TESTE, 'patch', true)
})
if (URL_TEMOIN !== null) {
  await jouer('banc:image-geste — TÉMOIN (doit être ROUGE : aucune entrée)', async (j) => {
    await jouerSur(j, URL_TEMOIN, 'témoin', true)
  })
}
