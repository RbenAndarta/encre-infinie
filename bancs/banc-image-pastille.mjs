/**
 * BANC DE image-T8c — LA PASTILLE « VERROUILLER LA PHOTO ? » ET L'OPACITÉ RAPIDE
 * D'UN CALQUE PHOTO (calque-image ; `docs/calque-image/spec.md` § 7.1, § 10 —
 * décisions du 08/11 : une fois par photo, 4 s).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * L'accident n° 1 du calque de mise en place : déplacer sa photo en dessinant.
 * À la VALIDATION de la transformation ouverte par l'insertion (Échap, clic dans le
 * vide, changement d'outil — toute sortie de la sélection sauf l'annulation et la
 * suppression), une pastille « Verrouiller la photo ? » paraît 4 s ; un tap pose le
 * verrou d'OBJET (T15) sur la photo, un pas d'annulation. Elle ne revient jamais pour
 * cette photo.
 *
 * ═══════════════════ CE QU'IL MESURE (headless, Chrome caché, `?seed=1`) ═══════════════════
 *  P1. Insertion (T5), Échap : la pastille paraît, porte « Verrouiller la photo ? »,
 *      toujours là à 3 s, partie à 4,6 s ; la photo n'est PAS verrouillée.
 *  P2. Insertion, Échap, tap sur la pastille : la photo est verrouillée (verrou d'objet),
 *      la pastille part ; ⌘Z la déverrouille, ⇧⌘Z la reverrouille.
 *  P3. Une fois par photo : la photo de P1 resélectionnée (tap de l'outil Sélection),
 *      Échap — aucune pastille.
 *  P4. Insertion puis ⌘Z (l'insertion annulée) : aucune pastille.
 *  P5. Insertion puis Suppr : aucune pastille.
 *  O.  Opacité rapide sur le calque photo : « o » tenu + glisser de −60 px → le calque à
 *      85 %, et la photo à l'écran ≡ 0,85 × photo + 0,15 × papier (±3/255).
 * Contre-preuve (`__encre.imageSabotage`) : `pastilleRepete` (P3 tombe : la pastille
 * revient).
 * Témoin : `ENCRE_URL_TEMOIN` (bfd6537, avant image-T8c) — P1, P2 ROUGES.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-image-pastille.mjs
 */
import { frame, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'
import { png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:image-pastille — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

/** Une photo unie (l'oracle d'opacité se lit partout dessus). */
const COUL = [40, 120, 200]
const IMG = png(96, 64, () => [...COUL, 255], { alpha: false })

const sabotage = (page, o) => page.evaluate((s) => Object.assign(window.__encre.imageSabotage, s), o)
const image = (page, id) => page.evaluate((i) => window.__encre.image(i), id)
const pastille = (page) =>
  page.evaluate(() => {
    const b = document.getElementById('pastille-verrou-photo')
    if (b === null) return { existe: false, visible: false, texte: null }
    const r = b.getBoundingClientRect()
    return { existe: true, visible: !b.hidden && getComputedStyle(b).display !== 'none' && r.width > 0, texte: b.textContent?.trim() ?? '' }
  })

async function inserer(page, nom) {
  const n0 = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'image').length)
  await page.setInputFiles('#act-image-fichier-entree', [{ name: nom, mimeType: 'image/png', buffer: IMG }])
  for (let k = 0; k < 80; k++) {
    const ids = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'image').map((s) => s.id))
    if (ids.length > n0) {
      await frame(page, 4)
      return ids.at(-1)
    }
    await dodo(100)
  }
  return null
}
/** Le centre ÉCRAN d'une photo. */
const centre = (page, id) =>
  page.evaluate((i) => {
    const E = window.__encre
    const im = E.image(i)
    const m = im.m
    const u = im.w / 2
    const v = im.h / 2
    const q = m[6] * u + m[7] * v + m[8]
    const wx = im.originX + (m[0] * u + m[1] * v + m[2]) / q / im.drawZoom
    const wy = im.originY + (m[3] * u + m[4] * v + m[5]) / q / im.drawZoom
    return [E.camera.worldToScreenX(wx, wy), E.camera.worldToScreenY(wx, wy)]
  }, id)
async function ecranEn(page, x, y) {
  const buf = await page.screenshot({ type: 'png', clip: { x: Math.round(x) - 3, y: Math.round(y) - 3, width: 6, height: 6 } })
  return page.evaluate(async (b) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const g = cv.getContext('2d', { willReadFrequently: true })
    g.drawImage(img, 0, 0)
    const d = g.getImageData(2, 2, 1, 1).data
    return [d[0], d[1], d[2]]
  }, buf.toString('base64'))
}
const proche = (a, b, t) => a.every((_, i) => Math.abs(a[i] - b[i]) <= t)

async function jouerSur(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const { page } = s
  const erreurs = []
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()) })
  page.on('pageerror', (e) => erreurs.push(String(e)))
  try {
    await frame(page, 6)
    await page.evaluate(() => window.__encre.teleporter(0, 500, 400, 1))
    // P1
    const id1 = await inserer(page, 'P1.png')
    const avant = await pastille(page)
    await page.keyboard.press('Escape')
    await frame(page, 3)
    const p0 = await pastille(page)
    await dodo(3000)
    const p3 = await pastille(page)
    await dodo(1600)
    const p46 = await pastille(page)
    const i1 = await image(page, id1)
    j.cas(`${tag} · P1 · insertion puis Échap : la pastille « Verrouiller la photo ? » paraît, tient 3 s, part à 4,6 s ; rien de verrouillé`,
      'cachée pendant la transformation · visible · « Verrouiller la photo ? » · visible à 3 s · partie à 4,6 s · photo libre',
      { pendant: avant.visible, apres: p0, a3s: p3.visible, a46s: p46.visible, verrouillee: i1?.locked ?? null },
      !avant.visible && p0.visible && /Verrouiller la photo/.test(p0.texte ?? '') && p3.visible && !p46.visible && i1?.locked === false)
    // P3 : une fois par photo — la photo de P1 resélectionnée (avant que P2 ne se pose
    // dessus) ; la contre-preuve, sur une photo neuve posée SOUS le sabotage.
    const p3c = async (cible) => {
      await choisirOutil(page, 'selection')
      const [x, y] = await centre(page, cible)
      await page.mouse.click(x, y)
      await frame(page, 3)
      const sel = await page.evaluate(() => window.__encre.state().selection)
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const r = { selection: sel, pastille: (await pastille(page)).visible }
      await dodo(4600)
      return r
    }
    const r3 = await p3c(id1)
    j.cas(`${tag} · P3 · une fois par photo : la photo de P1 resélectionnée puis Échap — aucune pastille`, 'sélectionnée · aucune pastille', r3,
      r3.selection > 0 && !r3.pastille)
    // P2
    const id2 = await inserer(page, 'P2.png')
    await page.keyboard.press('Escape')
    await frame(page, 3)
    let tape = false
    if ((await pastille(page)).visible) {
      await page.click('#pastille-verrou-photo')
      await frame(page, 3)
      tape = true
    }
    const i2 = await image(page, id2)
    const pp = await pastille(page)
    await page.keyboard.press('Meta+z')
    await frame(page, 3)
    const i2u = await image(page, id2)
    await page.keyboard.press('Meta+Shift+z')
    await frame(page, 3)
    const i2r = await image(page, id2)
    j.cas(`${tag} · P2 · tap sur la pastille : la photo VERROUILLÉE (verrou d'objet), la pastille part ; ⌘Z déverrouille, ⇧⌘Z reverrouille`,
      'tapée · verrouillée · partie · libre · verrouillée',
      { tape, verrou: i2?.locked ?? null, pastille: pp.visible, undo: i2u?.locked ?? null, redo: i2r?.locked ?? null },
      tape && i2?.locked === true && !pp.visible && i2u?.locked === false && i2r?.locked === true)
    if (!temoin) {
      await page.evaluate(() => window.__encre.teleporter(0, -6000, -6000, 1))
      await frame(page, 4)
      await sabotage(page, { pastilleRepete: true })
      let rc
      try {
        const idc = await inserer(page, 'CP.png')
        await page.keyboard.press('Escape')
        await frame(page, 3)
        await dodo(4600)
        rc = await p3c(idc)
      } finally {
        await sabotage(page, { pastilleRepete: false })
      }
      j.cas('CP · pastilleRepete : aucune pastille à la seconde sortie de la photo', 'aucune', rc, !rc.pastille, { contrePreuve: true })
      await page.evaluate(() => window.__encre.teleporter(0, 500, 400, 1))
      await frame(page, 4)
      // Le reste du sabotage (la photo jamais consommée) s'éteint : une sortie, 4,6 s.
      await page.keyboard.press('Escape')
      await dodo(4600)
    }
    // P4 : insertion annulée ; P5 : insertion supprimée.
    const p45 = async (sab) => {
      if (sab) await sabotage(page, sab)
      try {
        await choisirOutil(page, 'selection')
        await inserer(page, 'P4.png')
        await page.keyboard.press('Meta+z')
        await frame(page, 6)
        const p4 = await pastille(page)
        await dodo(4600)
        await inserer(page, 'P5.png')
        await page.keyboard.press('Delete')
        await frame(page, 6)
        const p5 = await pastille(page)
        await dodo(4600)
        return { annulee: p4.visible, supprimee: p5.visible }
      } finally {
        if (sab) await sabotage(page, { pastilleSurSupprimee: false })
      }
    }
    const r45 = await p45(null)
    j.cas(`${tag} · P4/P5 · insertion annulée (⌘Z) ou supprimée (Suppr) : aucune pastille`, 'aucune · aucune', r45, !r45.annulee && !r45.supprimee)
    if (!temoin) {
      const c45 = await p45({ pastilleSurSupprimee: true })
      j.cas('CP · pastilleSurSupprimee : aucune pastille pour une photo annulée ou supprimée', 'aucune · aucune', c45, !c45.annulee && !c45.supprimee, { contrePreuve: true })
    }
    // N : une NOUVELLE insertion pendant la transformation de la première (garde, mineur 1)
    // — la sortie de R1 ouvre la sélection de R2 : aucune pastille sur sa barre.
    await page.evaluate(() => window.__encre.teleporter(0, 9000, 9000, 1))
    await frame(page, 4)
    await choisirOutil(page, 'selection')
    await inserer(page, 'R1.png')
    await inserer(page, 'R2.png')
    await frame(page, 4)
    const n2 = await pastille(page)
    j.cas(`${tag} · N · une seconde insertion pendant la transformation de la première : aucune pastille sur la barre qui s'ouvre`, 'aucune', { pastille: n2.visible }, !n2.visible)
    // E : Échap ferme la pastille ; G : pendant un geste, elle ne prend pas les pointeurs.
    await page.keyboard.press('Escape')
    await frame(page, 3)
    const e1 = await pastille(page)
    await page.keyboard.press('Escape')
    await frame(page, 3)
    const e2 = await pastille(page)
    j.cas(`${tag} · E · la pastille (sortie de R2) se ferme à Échap`, 'visible puis fermée', { avant: e1.visible, apres: e2.visible }, e1.visible && !e2.visible)
    const idG = await inserer(page, 'G.png')
    await page.keyboard.press('Escape')
    await frame(page, 3)
    await choisirOutil(page, 'technique')
    const g0 = await pastille(page)
    await page.mouse.move(200, 150)
    await page.mouse.down()
    await page.mouse.move(260, 170, { steps: 6 })
    await frame(page, 3)
    const pendantGeste = await page.evaluate(() => {
      const b = document.getElementById('pastille-verrou-photo')
      return { geste: b?.classList.contains('geste') ?? null, pe: b ? getComputedStyle(b).pointerEvents : null }
    })
    await page.mouse.up()
    await frame(page, 3)
    const apresGeste = await page.evaluate(() => document.getElementById('pastille-verrou-photo')?.classList.contains('geste') ?? null)
    j.cas(`${tag} · G · pendant un trait, la pastille ne prend pas les pointeurs (classe « geste ») ; rendue au relâché`, 'visible · geste · aucun pointeur · rendue',
      { visible: g0.visible, ...pendantGeste, apres: apresGeste, photo: idG !== null },
      g0.visible && pendantGeste.geste === true && pendantGeste.pe === 'none' && apresGeste === false)
    await page.keyboard.press('Escape')
    await dodo(4600)
    // O : opacité rapide du calque photo — AILLEURS (les photos de P1-P5, de la même
    // couleur, sont sous la vue d'origine : l'oracle veut le papier dessous).
    await page.evaluate(() => window.__encre.teleporter(0, 6000, 6000, 1))
    await frame(page, 4)
    const idO = await inserer(page, 'O.png')
    await page.keyboard.press('Escape')
    await frame(page, 3)
    await dodo(4600)
    const [cx, cy] = await centre(page, idO)
    const papier = await page.evaluate(() => {
      const v = parseInt(window.__encre.stack.background.color.slice(1), 16)
      return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
    })
    await page.keyboard.down('o')
    await page.waitForTimeout(40)
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    await page.mouse.move(cx - 60, cy, { steps: 8 })
    await page.mouse.up()
    await page.waitForTimeout(80)
    await page.keyboard.up('o')
    await frame(page, 6)
    const op = await page.evaluate(() => {
      const st = window.__encre.stack
      return Math.round(st.layers().find((l) => l.id === st.activeId).opacity * 100) / 100
    })
    const lu = await ecranEn(page, cx + 20, cy + 15)
    const attendu = COUL.map((v, i) => Math.round(op * v + (1 - op) * papier[i]))
    j.cas(`${tag} · O · « o » + glisser −60 px sur le calque photo : 85 %, et la photo à l'écran ≡ op × photo + (1 − op) × papier`, 'op 0,85 · ±3/255',
      { op, lu, attendu }, op === 0.85 && proche(lu, attendu, 3))
    j.cas(`${tag} · console sans erreur`, '0', erreurs.length ? erreurs.slice(0, 3).join(' | ') : '0', erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

/**
 * B : LA BASCULE DE DOCUMENT par la Galerie pendant la pastille (garde t4, bloquant)
 * — `strokes` y est remplacé sans marquer `deleted` : la pastille disparaît, et aucun
 * objet du nouveau document n'est verrouillé (la photo et le trait du nouveau ont le
 * MÊME id : 0). Contre-preuve `pastilleSansBascule` : le trait 0 de B est verrouillé.
 */
async function sessionB(j, base, tag, temoin) {
  const s = await ouvrir({ base, w: W, h: H })
  const { page } = s
  try {
    await frame(page, 6)
    const tour = async (sab) => {
      // Deux documents NEUFS : A (vide, la photo y naît avec l'id 0), B (un trait, id 0).
      await page.evaluate(() => window.__encre.galerieOps.nouveau())
      await frame(page, 6)
      const idA = (await page.evaluate(() => window.__encre.galerie())).courant
      await page.evaluate(() => window.__encre.galerieOps.nouveau())
      await frame(page, 6)
      const idB = (await page.evaluate(() => window.__encre.galerie())).courant
      await page.evaluate(() => window.encre.appeler('dessin.chemins', { cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }, chemins: [{ d: 'M 300 300 L 700 400', brosse: 'tech', taille: 12, couleur: '#203040', opacite: 1 }] }))
      await page.evaluate(() => window.__encre.flushEcritures())
      await page.evaluate((i) => window.__encre.galerieOps.ouvrir(i), idA)
      await frame(page, 6)
      if (sab) await sabotage(page, sab)
      let r
      try {
        const idP = await inserer(page, 'B.png')
        await page.keyboard.press('Escape')
        await frame(page, 3)
        const avant = (await pastille(page)).visible
        await page.evaluate((i) => window.__encre.galerieOps.ouvrir(i), idB)
        await frame(page, 4)
        const apres = (await pastille(page)).visible
        if (apres) {
          await page.click('#pastille-verrou-photo')
          await frame(page, 3)
        }
        const verrous = await page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted && x.locked === true).map((x) => x.id))
        r = { idPhoto: idP, avant, apres, verrousDansB: verrous }
      } finally {
        if (sab) await sabotage(page, { pastilleSansBascule: false })
      }
      return r
    }
    const r = await tour(null)
    j.cas(`${tag} · B · bascule de document (Galerie) pendant la pastille : elle disparaît, aucun objet du nouveau document verrouillé`, 'visible avant · partie · 0 verrou',
      r, r.avant && !r.apres && r.verrousDansB.length === 0)
    if (!temoin) {
      const c = await tour({ pastilleSansBascule: true })
      j.cas('CP · pastilleSansBascule : aucun objet du nouveau document verrouillé', '0 verrou', c, c.verrousDansB.length === 0, { contrePreuve: true })
    }
  } finally {
    await s.fermer()
  }
}

await jouer('banc:image-pastille — image-T8c, « Verrouiller la photo ? » et l’opacité rapide', async (j) => {
  await jouerSur(j, URL_TESTE, 'patch', false)
  await sessionB(j, URL_TESTE, 'patch', false)
})
if (URL_TEMOIN !== null) {
  await jouer('banc:image-pastille — TÉMOIN (doit être ROUGE)', async (j) => {
    await jouerSur(j, URL_TEMOIN, 'témoin', true)
    await sessionB(j, URL_TEMOIN, 'témoin', true)
  })
}
