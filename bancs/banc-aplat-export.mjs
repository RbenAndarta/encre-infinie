/**
 * BANC DES APLATS DANS LES EXPORTS VECTORIELS (ColorDrop T8a ;
 * `docs/remplissage/spec.md` § 4, T8).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * Avant T8a, un aplat (pot de peinture) était COMPTÉ par le devis vectoriel puis
 * ANNONCÉ absent : le SVG et le PDF sortaient sans lui. Il s'écrit désormais à SA
 * place dans la pile de son calque (l'`order` : SOUS ses lignes, comme à l'écran),
 * en chemin PAIR-IMPAIR (`fill-rule="evenodd"`, `f*`) — un sous-chemin par anneau,
 * les trous compris.
 *
 * ═══════════════════ CE QU'IL MESURE (headless, Chrome caché) ═══════════════════
 *
 * Fenêtre 1 280 × 800, vue ×1. Deux cercles d'encre (R 200 et R 80) et la goutte
 * dans l'anneau : un aplat à TROU, posé par le vrai geste (sous ses lignes par la
 * règle d'ordre). Les fichiers sont rastérisés par des lecteurs réels et comparés
 * à l'export PNG du même cadre (`exportPixel`, le vrai composite) :
 *  S. SVG (Chrome) ≡ PNG : écart moyen ≤ 4/255 sur la boîte de l'anneau ; le TROU
 *     est du papier, l'anneau de la couleur de l'aplat ; dans le fichier, le
 *     chemin de l'aplat est `evenodd` et vient AVANT les cercles.
 *  L. SOUS SES LIGNES : sur 32 points des deux cercles, le fichier montre l'encre
 *     là où le PNG la montre — aucun point de ligne recouvert par l'aplat.
 *  P. PDF (Quartz, `sips`) : mêmes points — trou papier, anneau rempli, lignes
 *     intactes, et écart moyen ≤ 8/255 sur la boîte (l'antialiasing de Quartz).
 *  G. DÉGRADÉ : l'aplat porte un dégradé (G0) — il sort à son repli UNI (le
 *     premier arrêt, `color`), et le devis le DIT.
 *  D. DEVIS ≡ FICHIER : un calque d'aplats seuls (trois de 1 500 sommets) — la
 *     taille annoncée tient la taille écrite à ±15 % (SVG) et ±25 % (PDF,
 *     compressé), et un document d'aplats seuls n'est plus refusé.
 * Contre-preuves (`__encre.exportAplatSabotage`) : `nonzero` (le trou se remplit :
 * S tombe), `dessus` (l'aplat écrit en fin de calque : L tombe).
 * Témoin : `ENCRE_URL_TEMOIN` (le build d'avant T8a) — S, L, P, G, D ROUGES.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-aplat-export.mjs
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { frame, jouer, ouvrir } from './harnais.mjs'
import { champHexCouleurs } from './pilote.mjs'
import { png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:aplat-export — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const FILL = '#1f6fd6'
const ENCRE = '#1c1c1e'
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const TMP = mkdtempSync(join(tmpdir(), 'banc-aplat-export-'))

/* ───────────────────────────── outillage ───────────────────────────── */

const appeler = (page, nom, entree) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])
async function exiger(page, nom, entree) {
  const r = await appeler(page, nom, entree)
  if (!r.ok) throw new Error(`${nom} : ${JSON.stringify(r.erreur)}`)
  return r.sortie
}
const vue = (page, x, y, z) => page.evaluate(([a, b, c]) => window.__encre.teleporter(0, a, b, c), [x, y, z])
/** Monde → écran pour la vue ×1 centrée en (500, 400). */
const ecr = (x, y) => [640 + (x - 500), 400 + (y - 400)]
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const proche = (a, c, t = 30) => a !== null && a !== undefined && Math.max(...c.map((v, i) => Math.abs(a[i] - v))) <= t
function ecartMoyen(a, b) {
  if (a === null || b === null || a.length !== b.length) return 255
  let s = 0
  for (let i = 0; i < a.length; i++) s += (Math.abs(a[i][0] - b[i][0]) + Math.abs(a[i][1] - b[i][1]) + Math.abs(a[i][2] - b[i][2])) / 3
  return s / a.length
}
const grille = (x0, y0, x1, y1, pas) => {
  const pts = []
  for (let y = y0; y <= y1; y += pas) for (let x = x0; x <= x1; x += pas) pts.push([x, y])
  return pts
}

async function calqueSeul(page, nom) {
  const l = await exiger(page, 'calques.lister', {})
  for (const c of l.calques ?? []) if (c.visible !== false) await exiger(page, 'calques.modifier', { id: c.id, visible: false })
  const id = (await exiger(page, 'calques.creer', { nom, auDessusDe: l.actif })).id
  await exiger(page, 'calques.modifier', { id, actif: true, visible: true })
  return id
}

/** La couleur courante, par le champ hexadécimal du panneau Couleurs. */
async function choisirCouleur(page, hex) {
  const ouverte = () => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
  if (await ouverte()) await page.click('#btn-couleur')
  await page.click('#btn-couleur')
  await frame(page, 2)
  if (await ouverte()) {
    const sel = await champHexCouleurs(page)
    if (sel === null) throw new Error('choisirCouleur : aucun champ hexadécimal')
    const champ = page.locator(sel).first()
    await champ.fill(hex)
    await champ.press('Enter')
    await page.evaluate(() => document.activeElement?.blur())
    await page.click('#btn-couleur')
    await frame(page, 2)
  }
}

/** La goutte : glisser de la pastille jusqu'au point, à cadence de main. */
async function deposer(page, cdp, tx, ty) {
  const bt = await page.evaluate(() => {
    const r = document.getElementById('btn-couleur').getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  })
  const c = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }
  await cdp.send('Input.dispatchMouseEvent', { ...c, type: 'mousePressed', x: bt[0], y: bt[1] })
  for (let i = 1; i <= 30; i++) {
    const u = i / 30
    await cdp.send('Input.dispatchMouseEvent', { ...c, type: 'mouseMoved', x: bt[0] + (tx - bt[0]) * u, y: bt[1] + (ty - bt[1]) * u })
    await dodo(16)
  }
  await dodo(120)
  await cdp.send('Input.dispatchMouseEvent', { ...c, type: 'mouseReleased', buttons: 0, x: tx, y: ty })
  for (let k = 0; k < 240; k++) {
    const g = await page.evaluate(() => (typeof window.__encre.colorDrop === 'function' ? window.__encre.colorDrop().geste : null))
    if (g === null) break
    await dodo(50)
  }
  await frame(page, 8)
  await dodo(250)
}

const svgDe = (page) => page.evaluate(() => window.__encre.svgTexte('vue', true))

/** Le SVG RASTÉRISÉ PAR CHROME, aux points demandés (px de la vue). */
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
      return p.map(([x, y]) => Array.from(g.getImageData(Math.round(x), Math.round(y), 1, 1).data))
    } finally {
      URL.revokeObjectURL(url)
    }
  }, [texte, pts, W, H])

/** Un PNG (octets) décodé dans la page, aux points demandés. */
const pixelsPngOctets = (page, buf, pts) =>
  page.evaluate(async ([b64, p]) => {
    const bin = atob(b64)
    const u = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
    const bmp = await createImageBitmap(new Blob([u], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    const c = new OffscreenCanvas(bmp.width, bmp.height)
    const g = c.getContext('2d', { willReadFrequently: true })
    g.drawImage(bmp, 0, 0)
    return p.map(([x, y]) => Array.from(g.getImageData(Math.round(x), Math.round(y), 1, 1).data))
  }, [buf.toString('base64'), pts])

/** Le PDF du cadre, peint par Quartz (`sips`) à la taille de la vue. */
async function pixelsPdf(page, pts, nom) {
  const p = await page.evaluate(() => window.__encre.pdfOctets('vue', true))
  if (p === null) return { px: null, octets: 0 }
  const f = join(TMP, `${nom}.pdf`)
  writeFileSync(f, Buffer.from(p.b64, 'base64'))
  execFileSync('/usr/bin/sips', ['-s', 'format', 'png', '-z', String(H), String(W), f, '--out', `${f}.png`], { stdio: 'pipe' })
  return { px: await pixelsPngOctets(page, readFileSync(`${f}.png`), pts), octets: p.octets }
}

/** Le PNG de la vue (le vrai composite), aux mêmes points. */
async function pixelsPng(page, pts) {
  return page.evaluate(async (p) => {
    const E = window.__encre
    const d = { cadre: 'vue', taille: 1, format: 'png', fond: true, qualite: 0.92, telecharger: false }
    const b = E.exporterPhotos ? await E.exporterPhotos(d) : E.exporter(d)
    if (!b.ok) return null
    return p.map(([x, y]) => E.exportPixel(x, y))
  }, pts)
}

const sabotage = (page, o) => page.evaluate((s) => (typeof window.__encre.exportAplatSabotage === 'function' ? window.__encre.exportAplatSabotage(s) : null), o)

/* ───────────────────────────── la scène ───────────────────────────── */

const cercle = (cx, cy, r) => `M ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy} Z`

/** L'anneau : deux cercles d'encre, la goutte entre eux — un aplat à TROU. */
async function anneau(page, cdp) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'anneau')
  const cadre = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }
  await exiger(page, 'dessin.chemins', {
    cadre, calqueId: calque,
    chemins: [
      { d: cercle(500, 400, 200), brosse: 'tech', taille: 10, couleur: ENCRE, opacite: 1 },
      { d: cercle(500, 400, 80), brosse: 'tech', taille: 10, couleur: ENCRE, opacite: 1 },
    ],
  })
  await frame(page, 6)
  await choisirCouleur(page, FILL)
  const n0 = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
  await deposer(page, cdp, ...ecr(640, 400))
  const a = await page.evaluate(() => {
    const S = window.__encre.strokes
    for (let i = S.length - 1; i >= 0; i--) if (!S[i].deleted && S[i].forme === 'aplat') return { id: i, anneaux: S[i].debutsAnneaux.length - 1, order: S[i].order, color: S[i].color }
    return null
  })
  const ordres = await page.evaluate((c) => window.__encre.strokes.filter((s) => !s.deleted && s.layerId === c && s.forme === undefined).map((s) => s.order), calque)
  const n1 = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
  return { calque, aplat: a, ordres, pose: n1 - n0 }
}

const BOITE = grille(...ecr(290, 190), ...ecr(710, 610), 10)
const TROU = ecr(500, 400)
const PLEIN = [ecr(640, 400), ecr(360, 400), ecr(500, 260), ecr(500, 540)]
/** 16 points sur chaque cercle, au milieu de la ligne. */
const LIGNES = (() => {
  const p = []
  for (const r of [200, 80]) for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + 0.1
    p.push(ecr(500 + r * Math.cos(a), 400 + r * Math.sin(a)))
  }
  return p
})()

/** Les points de ligne où le fichier montre la couleur de l'aplat alors que le
 * PNG y montre l'encre : l'aplat a recouvert sa ligne. */
function lignesMangees(f, png) {
  const n = BOITE.length + 1 + PLEIN.length
  let k = 0
  for (let i = 0; i < LIGNES.length; i++) {
    const a = f?.[n + i]
    const b = png?.[n + i]
    if (!proche(b, rgb(ENCRE), 60)) continue
    if (!proche(a, rgb(ENCRE), 60)) k++
  }
  return k
}

/* ───────────────────────────── les phases ───────────────────────────── */

async function phaseS(j, page, cdp, tag) {
  const sc = await anneau(page, cdp)
  j.cas(`${tag} · prémisse · la goutte dans l'anneau pose UN aplat à TROU (2 anneaux), SOUS ses deux cercles`, '+1 · 2 anneaux · order < cercles',
    sc, sc.pose === 1 && sc.aplat?.anneaux === 2 && sc.ordres.length === 2 && sc.ordres.every((o) => o > sc.aplat.order))
  const pts = [...BOITE, TROU, ...PLEIN, ...LIGNES]
  const png = await pixelsPng(page, pts)
  const svg = await svgDe(page)
  const f = svg === null ? null : await pixelsSvg(page, svg, pts)
  const e = ecartMoyen(f?.slice(0, BOITE.length) ?? null, png?.slice(0, BOITE.length) ?? null)
  const papier = png?.[BOITE.length]
  const trouOk = f !== null && proche(f[BOITE.length], papier ?? [255, 255, 255], 12)
  const pleinOk = f !== null && PLEIN.every((_, i) => proche(f[BOITE.length + 1 + i], rgb(FILL), 12))
  j.cas(`${tag} · S · SVG (Chrome) ≡ PNG sur l'anneau : écart moyen ≤ 4/255, le TROU est du papier, l'anneau de la couleur de l'aplat`, '≤ 4/255 · trou papier · 4/4 remplis',
    { ecart: +e.toFixed(2), trou: f?.[BOITE.length]?.slice(0, 3), papier: papier?.slice(0, 3), plein: f?.slice(BOITE.length + 1, BOITE.length + 1 + PLEIN.length).map((p) => p.slice(0, 3)) },
    e <= 4 && trouOk && pleinOk)
  const iAplat = svg === null ? -1 : svg.indexOf('fill-rule="evenodd"')
  const iCercle = svg === null ? -1 : svg.indexOf('fill-rule="nonzero"')
  j.cas(`${tag} · S · dans le fichier : le chemin de l'aplat est PAIR-IMPAIR (evenodd), de sa couleur, et vient AVANT les cercles (sa place dans la pile)`,
    'evenodd · couleur · avant', { evenodd: iAplat, premierTrait: iCercle, couleur: svg?.includes(`fill="${FILL}"`) ?? false },
    iAplat >= 0 && iCercle > iAplat && svg.includes(`fill="${FILL}"`))
  const mangees = lignesMangees(f, png)
  j.cas(`${tag} · L · l'aplat sort SOUS ses lignes : sur les ${LIGNES.length} points des deux cercles, le SVG montre l'encre où le PNG la montre`, '0 point mangé',
    { mangees }, f !== null && mangees === 0)
  return { sc, pts, png }
}

async function phaseP(j, page, tag, s) {
  const { px: f } = await pixelsPdf(page, s.pts, 'anneau')
  const e = ecartMoyen(f?.slice(0, BOITE.length) ?? null, s.png?.slice(0, BOITE.length) ?? null)
  const papier = s.png?.[BOITE.length]
  const trouOk = f !== null && proche(f[BOITE.length], papier ?? [255, 255, 255], 16)
  // Quartz gère la couleur (DeviceRGB → écran) : l'aplat y sort à ~25/255 de sa
  // valeur — la tolérance de 30 le sépare encore du papier (≥ 140 d'écart)
  const pleinOk = f !== null && PLEIN.every((_, i) => proche(f[BOITE.length + 1 + i], rgb(FILL), 30))
  const mangees = lignesMangees(f, s.png)
  j.cas(`${tag} · P · PDF (Quartz) ≡ PNG : écart moyen ≤ 8/255, trou papier, anneau rempli, lignes intactes`, '≤ 8/255 · trou · 4/4 · 0 mangé',
    { ecart: +e.toFixed(2), trou: f?.[BOITE.length]?.slice(0, 3), plein: f?.slice(BOITE.length + 1, BOITE.length + 1 + PLEIN.length).map((p) => p.slice(0, 3)), mangees },
    e <= 8 && trouOk && pleinOk && mangees === 0)
}

async function phaseG(j, page, tag, s) {
  if (s.sc.aplat === null) {
    j.cas(`${tag} · G · dégradé`, 'un aplat', 'aucun aplat posé', false)
    return
  }
  const r = await page.evaluate((id) => window.__encre.poserDegrade(id, {
    genre: 'degrade', forme: 'lineaire', repere: [400, 0, 0, 400, -200, 0], etendue: 'prolonger', espace: 'srgb', role: 'peindre',
    couleurs: [{ t: 0, hex: '#ff8000' }, { t: 1, hex: '#00c0ff' }], opacites: [{ t: 0, a: 1 }],
  }), s.sc.aplat.id)
  await frame(page, 6)
  const svg = await svgDe(page)
  const plan = await page.evaluate(() => window.__encre.svgPlan('vue'))
  const dit = (plan.avertissements ?? []).some((x) => /dégradé/i.test(x) && /uni/i.test(x))
  const uni = svg !== null && /fill-rule="evenodd"/.test(svg) && svg.includes('fill="#ff8000"')
  j.cas(`${tag} · G · un aplat en DÉGRADÉ sort à son repli UNI (le premier arrêt), et le devis le DIT`, 'evenodd #ff8000 · dit',
    { pose: r, uni, dit, avertissements: plan.avertissements }, r?.ok === true && uni && dit)
  await page.keyboard.press('Meta+z')
  await frame(page, 4)
}

async function phaseD(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'devis')
  const ids = await page.evaluate((c) => {
    const out = []
    for (let k = 0; k < 3; k++) {
      const n = 1500
      const anneaux = []
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2
        // un bord IRRÉGULIER (bruit déterministe) : la compression du PDF ne
        // doit pas être flattée par une courbe trop régulière
        const r = 90 + 6 * Math.sin(a * 17 + k) + 2.5 * Math.sin(i * 12.9898 + k * 78.233) * Math.sin(i * 4.1414)
        anneaux.push(-300 + 300 * k + r * Math.cos(a), -100 + 60 * k + r * Math.sin(a))
      }
      const p = window.__encre.poserAplat({ anneaux, couleur: ['#2a9d3a', '#c2185b', '#e0b000'][k], calque: c, ici: true })
      if (p.ok) out.push(p.id)
    }
    return out
  }, calque)
  await frame(page, 6)
  const planS = await page.evaluate(() => window.__encre.svgPlan('vue'))
  const svg = await svgDe(page)
  const planP = await page.evaluate(() => window.__encre.pdfPlan('vue'))
  const pdf = await page.evaluate(() => window.__encre.pdfOctets('vue', true))
  const octS = svg === null ? 0 : new TextEncoder().encode(svg).length
  const relS = planS.octets / Math.max(1, octS)
  const relP = planP.octets / Math.max(1, pdf?.octets ?? 1)
  const chemins = svg === null ? 0 : (svg.match(/fill-rule="evenodd"/g) ?? []).length
  j.cas(`${tag} · D · un calque d'APLATS SEULS (3 × 1 500 sommets) : écrit (3 chemins), pas refusé, et le devis SVG tient le fichier à ±15 %`,
    '3 · pas de refus · 0,85 ≤ devis/fichier ≤ 1,15', { poses: ids.length, chemins, refus: planS.refus, devis: planS.octets, fichier: octS, rapport: +relS.toFixed(3) },
    ids.length === 3 && chemins === 3 && planS.refus === null && relS >= 0.85 && relS <= 1.15)
  j.cas(`${tag} · D · le devis PDF tient le fichier (compressé) à ±25 %`, '0,75 ≤ devis/fichier ≤ 1,25',
    { refus: planP.refus, devis: planP.octets, fichier: pdf?.octets ?? null, rapport: +relP.toFixed(3) },
    planP.refus === null && relP >= 0.75 && relP <= 1.25)
}

/** M · UN TROU PARCOURU DANS LE MÊME SENS que son contour (posé par le crochet de
 * banc) : l'écran le creuse (le document est pair-impair, `FORME_APLAT`) — le
 * fichier aussi. C'est la scène où la règle NON NULLE se trompe. */
async function sceneMemeSens(page) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'meme-sens')
  const r = await page.evaluate((c) => window.__encre.poserAplat({
    // contour 300 × 300 et trou 120 × 120, tous deux dans le MÊME sens
    anneaux: [-150, -150, 150, -150, 150, 150, -150, 150, -60, -60, 60, -60, 60, 60, -60, 60],
    debuts: [0, 4, 8], couleur: '#c2185b', calque: c, ici: true,
  }), calque)
  await frame(page, 6)
  const pts = [[640, 400], [640 - 105, 400]]
  return { pose: r, pts, png: await pixelsPng(page, pts) }
}

async function phaseM(j, page, tag) {
  const m = await sceneMemeSens(page)
  const svg = await svgDe(page)
  const f = svg === null ? null : await pixelsSvg(page, svg, m.pts)
  const { px: p } = await pixelsPdf(page, m.pts, 'meme-sens')
  j.cas(`${tag} · M · un TROU parcouru dans le même sens que son contour : creusé à l'écran, dans le SVG et dans le PDF ; le reste rempli`,
    'trou papier ×3 · plein ×3', { pose: m.pose?.ok, png: m.png?.map((x) => x?.slice(0, 3)), svg: f?.map((x) => x.slice(0, 3)), pdf: p?.map((x) => x.slice(0, 3)) },
    m.pose?.ok === true && m.png !== null && proche(f?.[0], m.png[0], 12) && proche(p?.[0], m.png[0], 16) && proche(f?.[1], rgb('#c2185b'), 12) &&
      proche(p?.[1], rgb('#c2185b'), 30) && !proche(m.png[0], rgb('#c2185b'), 60))
  return m
}

/** Les deux contre-preuves : `nonzero` sur le trou de même sens, `dessus` sur
 * l'anneau. */
async function contrePreuves(j, page, tag, s, m, liste) {
  for (const [cle, oracle] of liste) {
    const pts = oracle === 'S' ? m.pts : s.pts
    const sab = await sabotage(page, { [cle]: true })
    if (sab === null) {
      j.nonJoue(`CP · ${cle}`, 'sabotage `exportAplatSabotage` absent (témoin)')
      continue
    }
    let svg
    try {
      svg = await svgDe(page)
    } finally {
      await sabotage(page, {})
    }
    const f = svg === null ? null : await pixelsSvg(page, svg, pts)
    if (oracle === 'S') {
      const trouOk = f !== null && proche(f[0], m.png?.[0] ?? [255, 255, 255], 12)
      j.cas('CP · nonzero : l\'oracle « le TROU est du papier » sous la règle NON NULLE (trou de même sens)', 'trou papier', { trou: f?.[0]?.slice(0, 3) }, trouOk, { contrePreuve: true })
    } else {
      const mangees = lignesMangees(f, s.png)
      j.cas('CP · dessus : l\'oracle « 0 point de ligne mangé » avec l\'aplat écrit en fin de calque', '0 mangé', { mangees }, f !== null && mangees === 0, { contrePreuve: true })
    }
  }
}

/**
 * Z · ZOOM PROFOND (garde T8a, B1 — B59 pour les aplats) : un carré posé à ×1
 * (sans encre : son BORD se voit), exporté depuis ×10⁶ et ×10⁹ avec la vue
 * centrée sur son bord droit — moitié aplat, moitié papier. Le fichier doit
 * peindre le bord où le PNG le peint : écart moyen ≤ 4/255 sur une ligne de
 * 64 points, bord à ≤ 2 px. Sabotage `sans-recalage` (l'origine où elle était,
 * 10⁸ à 10¹¹ unités de page) : l'oracle tombe.
 */
async function phaseZ(j, page, tag, sab = null) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, sab ? 'Z-cp' : 'Z')
  const r = await page.evaluate((c) => window.__encre.poserAplat({
    anneaux: [-100, -100, 100, -100, 100, 100, -100, 100], couleur: '#2a9d3a', calque: c, ici: true,
  }), calque)
  const pts = []
  for (let x = 320; x <= 960; x += 10) pts.push([x, 400])
  const bord = (px) => {
    // la première colonne de PAPIER en partant de la gauche (le carré est à gauche)
    if (px === null) return null
    for (let i = 0; i < px.length; i++) if (!proche(px[i], rgb('#2a9d3a'), 60)) return pts[i][0]
    return null
  }
  const res = []
  for (const z of sab ? [1e9] : [1e6, 1e9]) {
    await vue(page, 600, 400, z)
    await frame(page, 6)
    if (sab) await page.evaluate((m) => window.__encre.exportOriginesSabotage(m), sab)
    let svg
    try {
      svg = await svgDe(page)
    } finally {
      if (sab) await page.evaluate(() => window.__encre.exportOriginesSabotage('aucun'))
    }
    const png = await pixelsPng(page, pts)
    const f = svg === null ? null : await pixelsSvg(page, svg, pts)
    const e = ecartMoyen(f, png)
    const bp = bord(png)
    const bf = bord(f)
    res.push({ z, ecart: +e.toFixed(2), bordPng: bp, bordSvg: bf, ok: r.ok === true && e <= 4 && bp !== null && bf !== null && Math.abs(bp - bf) <= 2 && bp > 320 && bp < 960 })
  }
  if (sab) {
    j.cas(`CP · ${sab} : l'oracle « le bord de l'aplat à ≤ 2 px, écart ≤ 4/255 » à ×10⁹`, 'bord juste', res[0], res[0].ok, { contrePreuve: true })
    return
  }
  for (const x of res) {
    j.cas(`${tag} · Z · un aplat posé à ×1, exporté depuis ×${x.z === 1e6 ? '10⁶' : '10⁹'} centré sur son bord : le SVG peint le bord où le PNG le peint`,
      'écart ≤ 4/255 · bord à ≤ 2 px', x, x.ok)
  }
}

/**
 * ZD · LE DEVIS DU PANNEAU AU FOND DU ZOOM (garde T8a passe 2) : au régime 2, le
 * panneau compte un MAJORANT (sans recopier ni découper chaque aplat à chaque
 * réglage), l'écrivain le compte exact. Un cercle de 4 000 sommets posé à ×1,
 * exporté depuis ×10⁹ sur son bord : devis du panneau ≥ fichier écrit.
 */
async function phaseZD(j, page, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'ZD')
  const r = await page.evaluate((c) => {
    const n = 4000
    const anneaux = []
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      anneaux.push(150 * Math.cos(a), 150 * Math.sin(a))
    }
    return window.__encre.poserAplat({ anneaux, couleur: '#e0b000', calque: c, ici: true })
  }, calque)
  await vue(page, 650, 400, 1e9)
  await frame(page, 6)
  const plan = await page.evaluate(() => window.__encre.svgPlan('vue'))
  const svg = await svgDe(page)
  const fichier = svg === null ? 0 : new TextEncoder().encode(svg).length
  const chemin = svg === null ? '' : (svg.split('\n').find((l) => l.includes('evenodd')) ?? '')
  const sommetsEcrits = (chemin.match(/[ML]/g) ?? []).length
  j.cas(`${tag} · ZD · au régime 2 (×10⁹, sur le bord d'un cercle de 4 000 sommets), le devis du PANNEAU majore le fichier`,
    'devis ≥ fichier · aplat écrit', { pose: r.ok, devis: plan.octets, fichier, sommetsEcrits, refus: plan.refus },
    r.ok === true && sommetsEcrits >= 3 && plan.octets >= fichier && plan.refus === null)
}

/**
 * N · NŒUD PROFOND (garde T8a, m3) : un aplat ET un trait du même nœud profond
 * (insertion à ×10¹²), cadre « vue » dans ce nœud. On mesure les deux, dans le
 * SVG, contre le PNG : si les deux sont faux, c'est une dette préexistante de
 * l'export des nœuds profonds, nommée pour les deux ; si seul l'aplat l'est,
 * c'est T8a.
 */
async function phaseN(j, page, cdp, tag) {
  await vue(page, 500, 400, 1)
  const calque = await calqueSeul(page, 'N')
  await page.evaluate(() => {
    const c = window.__encre.camera
    c.zoomAtDirect(640, 400, 1e12 / c.tzoom)
  })
  await frame(page, 6)
  const nd = await page.evaluate(() => window.__encre.camera.node)
  const r = await page.evaluate((c) => window.__encre.poserAplat({
    anneaux: [-300, -60, -100, -60, -100, 60, -300, 60], couleur: '#c2185b', calque: c, ici: true,
  }), calque)
  // le trait, à la main (outil pinceau courant), à droite de l'aplat
  const c0 = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }
  await cdp.send('Input.dispatchMouseEvent', { ...c0, type: 'mousePressed', x: 760, y: 360 })
  for (let i = 1; i <= 20; i++) {
    await cdp.send('Input.dispatchMouseEvent', { ...c0, type: 'mouseMoved', x: 760 + 6 * i, y: 360 + 4 * i })
    await dodo(16)
  }
  await cdp.send('Input.dispatchMouseEvent', { ...c0, type: 'mouseReleased', buttons: 0, x: 880, y: 440 })
  await frame(page, 6)
  const nds = await page.evaluate((c) => window.__encre.strokes.filter((s) => !s.deleted && s.layerId === c).map((s) => ({ forme: s.forme ?? 'trait', nd: s.nd ?? 0 })), calque)
  const pts = [[440, 400], [820, 400]]
  const png = await pixelsPng(page, pts)
  const svg = await svgDe(page)
  const f = svg === null ? null : await pixelsSvg(page, svg, pts)
  const aplatJuste = png !== null && f !== null && proche(f[0], png[0], 16) && proche(png[0], rgb('#c2185b'), 30)
  const traitJuste = png !== null && f !== null && proche(f[1], png[1], 30) && !proche(png[1], png[0], 30)
  j.note(`${tag} · N · nœud ${nd} · objets ${JSON.stringify(nds)} · aplat ${aplatJuste ? 'JUSTE' : 'FAUX'} (svg ${JSON.stringify(f?.[0]?.slice(0, 3))} / png ${JSON.stringify(png?.[0]?.slice(0, 3))}) · trait ${traitJuste ? 'JUSTE' : 'FAUX'} (svg ${JSON.stringify(f?.[1]?.slice(0, 3))} / png ${JSON.stringify(png?.[1]?.slice(0, 3))})`)
  j.cas(`${tag} · N · un aplat d'un nœud profond, cadre « vue » dans ce nœud : le SVG le peint comme le PNG — ou, si le TRAIT du même nœud est faux aussi, la dette est celle de l'export profond (nommée)`,
    'aplat juste, ou trait faux aussi', { pose: r.ok, nd, aplatJuste, traitJuste }, r.ok === true && nd !== 0 && (aplatJuste || !traitJuste))
}

/**
 * R · LE BUDGET DU PDF COMPTE LES APLATS (passe éclair de la garde, T8a) : un
 * calque d'aplats lourds et un PNG de bruit (réductible) dont l'estimation tombe
 * à la MOITIÉ du poids des aplats SOUS le budget (24 Mo). Avec les aplats, le PDF
 * pleine taille dépasse : la photo doit être RÉDUITE et le PDF ÉCRIT. Sous la
 * contre-preuve `budgetSansAplats` (l'ancienne somme de la règle de réduction),
 * la photo n'est pas réduite et le devis refuse : l'oracle tombe.
 */
const etatR = { img: null, aplats: 0, poidsAplats: 0 }
function bruit(w, h) {
  let g = 0x2b7e1516
  const alea = () => {
    g ^= g << 13
    g ^= g >>> 17
    g ^= g << 5
    return g & 255
  }
  return png(w, h, () => [alea(), alea(), alea()], { alpha: false })
}
async function phaseR(j, page, tag, sab = null) {
  await vue(page, 500, 400, 1)
  const plan = () => page.evaluate(() => window.__encre.pdfPlan('vue'))
  const calque = await calqueSeul(page, sab ? 'R-cp' : 'R')
  const avant = (await plan()).octets
  // les APLATS LOURDS : 40 cercles de 5 000 sommets, empilés dans un coin
  await page.evaluate((c) => {
    const n = 5000
    const anneaux = []
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      anneaux.push(-520 + 40 * Math.cos(a) + 0.3 * Math.sin(i * 7.31), -300 + 40 * Math.sin(a) + 0.3 * Math.cos(i * 3.17))
    }
    for (let k = 0; k < 40; k++) window.__encre.poserAplat({ anneaux, couleur: '#2a9d3a', calque: c, ici: true })
  }, calque)
  await frame(page, 4)
  const poids = (await plan()).octets - avant
  if (etatR.img === null) {
    // Le PNG dont l'estimation (taille × 1,3 + 300, cf. banc image-export-pdf B)
    // tombe à poids/2 SOUS le budget.
    const BUDGET = 24 * 1024 * 1024
    const cible = (BUDGET - poids / 2 - 300) / 1.3
    const W2 = 2400
    let h = Math.round(cible / (3 * W2 + 1))
    let img = bruit(W2, h)
    h += Math.round((cible - img.length) / (3 * W2 + 1))
    img = bruit(W2, h)
    const r = await page.evaluate(([b, n]) => window.__encre.images.importer(b, n, 'image/png'), [img.toString('base64'), 'R.png'])
    if (!r.ok) throw new Error('import refusé : ' + r.raison)
    etatR.img = r.img
  }
  const p = await page.evaluate((o) => window.__encre.poserImage(o), { img: etatR.img, m: [0.2, 0, 260, 0, 0.2, 100, 0, 0, 1], calque })
  if (!p.ok) throw new Error('pose refusée : ' + p.raison)
  await dodo(300)
  await frame(page, 4)
  if (sab) await sabotage(page, sab)
  let pdf
  let pl
  try {
    pl = await plan()
    pdf = await page.evaluate(async () => {
      const E = window.__encre
      const r = E.pdfOctetsPhotos ? await E.pdfOctetsPhotos('vue', true) : null
      return r === null ? null : { refus: r.refus, octets: r.octets }
    })
  } finally {
    if (sab) await sabotage(page, {})
  }
  const reduite = (pl.avertissements ?? []).some((x) => /réduite/.test(x))
  const mesure = { poidsAplats: poids, devis: Math.round(pl.octets), refusDevis: pl.refus, reduite, pdf }
  const ok = poids > 100000 && pl.refus === null && reduite && pdf !== null && pdf.refus === null && pdf.octets > 0
  if (sab) {
    j.cas('CP · budgetSansAplats : l\'oracle « photo réduite, PDF écrit » sous l\'ancienne somme de la règle de réduction', 'réduite · écrit', mesure, ok, { contrePreuve: true })
    return
  }
  j.cas(`${tag} · R · des aplats lourds + un PNG réductible, au-delà du budget du PDF à pleine taille : la photo est RÉDUITE et le PDF ÉCRIT (devis et écrivain d'accord)`,
    'poids des aplats > 100 Ko · réduite · écrit', mesure, ok)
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
    const sc = await phaseS(j, page, cdp, tag)
    await phaseP(j, page, tag, sc)
    // la contre-preuve `dessus` tant que l'anneau est le calque visible
    if (!temoin) await contrePreuves(j, page, tag, sc, null, [['dessus', 'L']])
    await phaseG(j, page, tag, sc)
    const m = await phaseM(j, page, tag)
    if (!temoin) await contrePreuves(j, page, tag, sc, m, [['nonzero', 'S']])
    await phaseZ(j, page, tag)
    if (!temoin) await phaseZ(j, page, tag, 'sans-recalage')
    await phaseZD(j, page, tag)
    await phaseN(j, page, cdp, tag)
    await phaseR(j, page, tag)
    if (!temoin) await phaseR(j, page, tag, { budgetSansAplats: true })
    await phaseD(j, page, tag)
    j.cas(`${tag} · console sans erreur`, '0', erreurs.length ? erreurs.slice(0, 3).join(' | ') : '0', erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

try {
  await jouer('banc:aplat-export — les aplats dans le SVG et le PDF (ColorDrop T8a)', async (j) => {
    await jouerSur(j, URL_TESTE, 'patch', false)
  })
  if (URL_TEMOIN !== null) {
    await jouer('banc:aplat-export — TÉMOIN (doit être ROUGE)', async (j) => {
      await jouerSur(j, URL_TEMOIN, 'témoin', true)
    })
  }
} finally {
  rmSync(TMP, { recursive: true, force: true })
}
