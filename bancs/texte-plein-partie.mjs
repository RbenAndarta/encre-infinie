/**
 * BANC TEXTE — PARTIE « LETTRES PLEINES » (décision de Reda du 15/11), jouée par
 * `banc-texte.mjs` (seule : `ENCRE_TEXTE_PARTIE=plein`).
 *
 * LA QUESTION, lue à l'ÉCRAN (capture PNG de la page, jamais une structure de
 * rendu — leçon n°48) : l'intérieur d'une lettre est-il ENCRÉ, le trou d'un « o »
 * est-il du PAPIER — pendant la saisie (l'aperçu) ET une fois posé, à ×1, en
 * `?legacy=1`, en vue dense, au fond du zoom (étage ≥ ×10¹²), après ⌘Z/⇧⌘Z, après
 * un aller-retour `.encre` et un rechargement, à l'export, et sous la gomme, la
 * sélection, le déplacement, la rotation, l'échelle et la recoloration.
 *
 * LES SONDES NE VIENNENT PAS DE L'APP. Elles sont calculées ICI, en Node, sur la
 * fonte même (`public/polices/DejaVuSans.ttf`, lue par `src/police.ts`
 * transpilé) avec un oracle INDÉPENDANT de la règle de classement : le nombre
 * d'enroulement (non nul) sur une grille, puis les composantes connexes de
 * l'encre (un point par îlot : le plus éloigné de tout bord) et du papier ENCLOS
 * (un point par trou). La page ne fournit que la MISE EN PAGE (ancre de la boîte,
 * abscisse du glyphe, ligne de base) — la même sur la base et sur le correctif,
 * si bien que ce banc se joue tel quel contre l'une et l'autre.
 */

import { readFileSync } from 'node:fs'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

import { frame, geste, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, contour } from './pilote.mjs'
import { appuyerTexte } from './barre-pilote.mjs'

const RACINE = fileURLToPath(new URL('..', import.meta.url))
const SORTIES = fileURLToPath(new URL('./sorties/', import.meta.url))

async function importerTs(rel) {
  const src = readFileSync(`${RACINE}${rel}`, 'utf8')
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`)
}

/* ─────────────────────────── l'oracle de fonte ─────────────────────────── */

const { lirePolice } = await importerTs('src/police.ts')
const octetsFonte = readFileSync(`${RACINE}public/polices/DejaVuSans.ttf`)
const FONTE = (() => {
  const lu = lirePolice(octetsFonte.buffer.slice(octetsFonte.byteOffset, octetsFonte.byteOffset + octetsFonte.byteLength), 'banc')
  if (!Array.isArray(lu)) throw new Error(`fonte illisible : ${lu.erreur}`)
  return lu[0]
})()

const utiles = (c) => {
  let n = c.length >> 1
  if (n >= 2 && c[0] === c[(n - 1) * 2] && c[1] === c[(n - 1) * 2 + 1]) n--
  return n
}

function enroulement(x, y, contours) {
  let w = 0
  for (const c of contours) {
    const n = utiles(c)
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = c[i * 2], yi = c[i * 2 + 1], xj = c[j * 2], yj = c[j * 2 + 1]
      if (yj <= y) {
        if (yi > y && (xi - xj) * (y - yj) - (x - xj) * (yi - yj) > 0) w++
      } else if (yi <= y && (xi - xj) * (y - yj) - (x - xj) * (yi - yj) < 0) w--
    }
  }
  return w
}

function distanceBord(x, y, contours) {
  let best = Infinity
  for (const c of contours) {
    const n = utiles(c)
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = c[j * 2], ay = c[j * 2 + 1], vx = c[i * 2] - ax, vy = c[i * 2 + 1] - ay
      const l2 = vx * vx + vy * vy
      let t = l2 > 0 ? ((x - ax) * vx + (y - ay) * vy) / l2 : 0
      t = Math.max(0, Math.min(1, t))
      best = Math.min(best, Math.hypot(x - ax - vx * t, y - ay - vy * t))
    }
  }
  return best
}

/**
 * LES SONDES D'UN GLYPHE, en unités de fonte (y vers le HAUT) : un point
 * d'encre par composante encrée, un point de papier par composante de papier
 * ENCLOSE (un trou), chacun le plus éloigné de tout bord, avec cette distance.
 */
function sondesGlyphe(car) {
  const gid = FONTE.gid(car.codePointAt(0))
  const contours = FONTE.glyphe(gid, 0.5).contours
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const c of contours) for (let i = 0; i < c.length; i += 2) {
    x0 = Math.min(x0, c[i]); x1 = Math.max(x1, c[i]); y0 = Math.min(y0, c[i + 1]); y1 = Math.max(y1, c[i + 1])
  }
  const N = 140
  const pasX = (x1 - x0) / N, pasY = (y1 - y0) / N
  const encre = new Uint8Array(N * N)
  for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
    encre[b * N + a] = enroulement(x0 + (a + 0.5) * pasX, y0 + (b + 0.5) * pasY, contours) !== 0 ? 1 : 0
  }
  const vu = new Int32Array(N * N).fill(-1)
  const composantes = []
  for (let k = 0; k < N * N; k++) {
    if (vu[k] >= 0) continue
    const v = encre[k]
    const pile = [k]
    vu[k] = composantes.length
    const cellules = []
    let bord = false
    while (pile.length > 0) {
      const q = pile.pop()
      cellules.push(q)
      const a = q % N, b = (q / N) | 0
      if (a === 0 || b === 0 || a === N - 1 || b === N - 1) bord = true
      for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const na = a + da, nb = b + db
        if (na < 0 || nb < 0 || na >= N || nb >= N) continue
        const nq = nb * N + na
        if (vu[nq] < 0 && encre[nq] === v) { vu[nq] = composantes.length; pile.push(nq) }
      }
    }
    composantes.push({ v, bord, cellules })
  }
  const meilleur = (cellules) => {
    let m = null
    for (const q of cellules) {
      const x = x0 + ((q % N) + 0.5) * pasX, y = y0 + (((q / N) | 0) + 0.5) * pasY
      const d = distanceBord(x, y, contours)
      if (m === null || d > m.d) m = { fx: x, fy: y, d }
    }
    return m
  }
  return {
    car,
    encre: composantes.filter((c) => c.v === 1).map((c) => meilleur(c.cellules)),
    // Papier enclos (ne touche pas le cadre) ET pas une rognure de grille.
    trous: composantes.filter((c) => c.v === 0 && !c.bord && c.cellules.length >= 6).map((c) => meilleur(c.cellules)),
  }
}

/* ─────────────────────────── l'écran ─────────────────────────── */

function decoderPng(buf) {
  let o = 8, w = 0, h = 0, type = 0
  const idat = []
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o)
    const nom = buf.toString('latin1', o + 4, o + 8)
    const d = buf.subarray(o + 8, o + 8 + len)
    if (nom === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); type = d[9] } else if (nom === 'IDAT') idat.push(d)
    else if (nom === 'IEND') break
    o += 12 + len
  }
  const bpp = type === 6 ? 4 : 3
  const brut = zlib.inflateSync(Buffer.concat(idat))
  const out = Buffer.alloc(w * h * bpp)
  let p = 0
  for (let y = 0; y < h; y++) {
    const f = brut[p++]
    const lig = y * w * bpp, prec = (y - 1) * w * bpp
    for (let i = 0; i < w * bpp; i++) {
      const x = brut[p + i]
      const a = i >= bpp ? out[lig + i - bpp] : 0
      const b = y > 0 ? out[prec + i] : 0
      const c = i >= bpp && y > 0 ? out[prec + i - bpp] : 0
      let v
      if (f === 0) v = x
      else if (f === 1) v = x + a
      else if (f === 2) v = x + b
      else if (f === 3) v = x + ((a + b) >> 1)
      else { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) }
      out[lig + i] = v & 255
    }
    p += w * bpp
  }
  return { w, h, bpp, px: out }
}
const capture = async (page, nom = null) => {
  const buf = await page.screenshot({ type: 'png', ...(nom !== null ? { path: `${SORTIES}${nom}.png` } : {}) })
  return decoderPng(buf)
}
const pixel = (img, x, y) => {
  const i = (Math.round(y) * img.w + Math.round(x)) * img.bpp
  return [img.px[i], img.px[i + 1], img.px[i + 2]]
}
const rgb = (hex) => { const v = parseInt(hex.replace('#', ''), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255] }
const ecart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]))
/** Tolérance d'une sonde : loin de tout bord, un pixel est la couleur pure à
 * l'arrondi près ; 48 laisse la marge d'une teinte de sélection légère. */
const TOL = 48
/** Une sonde doit être à ≥ 3 px ÉCRAN de tout bord (sinon l'antialias la ment). */
const MARGE_PX = 3

/* ─────────────────────────── la page ─────────────────────────── */

/** Les sondes d'un bloc mono-glyphe COMPOSÉ, à l'écran : lit la composition
 * (ancre, abscisse du glyphe, ligne de base, nœud) et projette par la vue du
 * nœud de la boîte. Rend `null` sans composition. */
async function sondesEcran(page, sg, taille) {
  const c = await page.evaluate(() => {
    const k = window.__encre.texte().composition
    return k === null ? null : { bx: k.bx, by: k.by, zb: k.zoomBase, nd: k.nd, x: k.premierX, y: k.lignesPos[0]?.y ?? null }
  })
  if (c === null || c.y === null) return null
  const s = taille / FONTE.upem
  const proj = (l) => l.map((p) => ({ X: c.x + p.fx * s, Y: c.y - p.fy * s, dpx: p.d * s }))
  const pts = await page.evaluate(([k, enc, tr]) => {
    const cam = window.__encre.camera
    if (!cam.poserVue(k.nd)) return null
    const e = (P) => {
      const wx = k.bx + P.X / k.zb, wy = k.by + P.Y / k.zb
      return { x: (wx - cam.vueX) * cam.vueZoom * cam.cosA - (wy - cam.vueY) * cam.vueZoom * cam.sinA + cam.viewW / 2,
        y: (wx - cam.vueX) * cam.vueZoom * cam.sinA + (wy - cam.vueY) * cam.vueZoom * cam.cosA + cam.viewH / 2,
        dpx: P.dpx * (cam.vueZoom / k.zb) }
    }
    return { encre: enc.map(e), trous: tr.map(e), zoomRel: cam.vueZoom / k.zb }
  }, [c, proj(sg.encre), proj(sg.trous)])
  return pts === null ? null : { ...pts, compo: c }
}

/** Le verdict d'une capture sur des sondes : chaque encre ≈ couleur, chaque trou ≈ papier. */
function lire(img, sd, couleur, papier) {
  const enc = sd.encre.map((p) => ({ px: pixel(img, p.x, p.y), d: +p.dpx.toFixed(1) }))
  const tr = sd.trous.map((p) => ({ px: pixel(img, p.x, p.y), d: +p.dpx.toFixed(1) }))
  const encreOk = enc.every((e) => ecart(e.px, couleur) <= TOL)
  const trousOk = tr.every((e) => ecart(e.px, papier) <= TOL)
  const margeOk = [...sd.encre, ...sd.trous].every((p) => p.dpx >= MARGE_PX)
  return { encreOk, trousOk, margeOk, encre: enc.map((e) => e.px.join(',')), trous: tr.map((e) => e.px.join(',')) }
}

const pause = (page, ms) => page.waitForTimeout(ms)
/** Une pose ou un ⌘Z apparaît par le FONDU de montage (≤ 220 ms, sur
 * `performance.now`) : on attend des millisecondes RÉELLES (leçon n°41). */
const apresFondu = async (page) => { await frame(page, 3); await pause(page, 420); await frame(page, 3) }

/** Un bloc d'UN glyphe ouvert par la porte de banc au point MONDE (x, y), tapé ;
 * rend les sondes de l'aperçu. */
async function composerGlyphe(page, car, taille, x, y) {
  await page.evaluate(([t, X, Y, ch]) => {
    const E = window.__encre
    E.texteOps.ouvrir(X, Y)
    E.texteOps.taille(t)
    E.texteOps.taper(ch)
  }, [taille, x, y, car])
  await frame(page, 3)
}

/** Les objets vivants nés depuis `n0`, lus sur le DOCUMENT. */
const nes = (page, n0) => page.evaluate((n) => window.__encre.strokes.slice(n).filter((s) => !s.deleted)
  .map((s) => ({ id: s.id, forme: s.forme ?? 'trait', color: s.color, nd: s.nd ?? 0, anneaux: s.debutsAnneaux ? s.debutsAnneaux.length - 1 : 0 })), n0)

/**
 * LA PRÉCISION f32 DES ANNEAUX (constat A98) — un « @ » posé à 64 puis à 400 px
 * de corps. Référence f64 calculée ICI depuis la fonte : chaque sommet RELATIF
 * au premier sommet de l'extérieur, `(c − c₀) × s` (y retourné) — la grandeur
 * même que l'aplat range en Float32. L'écart est donc celui du Float32 seul,
 * borné par E·2⁻²⁴ (E = étendue locale) ; à l'écran il vaut écart × Z, Z le
 * zoom de lecture rapporté au zoom de pose.
 */
async function mesurerF32(page, j, lieu, ouvrirBoite) {
  for (const t of [64, 400]) {
    await ouvrirBoite()
    const r = await page.evaluate(([taille]) => {
      const E = window.__encre
      if (E.texte().composition?.vierge) E.texteOps.touche('Backspace')
      E.texteOps.taille(taille)
      E.texteOps.taper('@')
      const n0 = E.strokes.length
      E.texteOps.poser()
      return E.strokes.slice(n0).filter((s) => !s.deleted && s.forme === 'aplat')
        .map((s) => ({ anneaux: Array.from(s.anneaux), debuts: Array.from(s.debutsAnneaux), nd: s.nd ?? 0, dz: s.drawZoom }))
    }, [t])
    await page.keyboard.press('Meta+z')
    await apresFondu(page)
    if (r.length === 0) { j.cas(`A98 ${lieu} · ${t} px`, 'aplats posés', 'aucun', false); continue }
    const s = t / FONTE.upem
    const contours = FONTE.glyphe(FONTE.gid(64), 0.004 / s).contours
    let pire = 0, etendue = 0, sommets = 0, apparies = true
    for (const a of r) {
      const nAnn = a.debuts.length - 1
      const n0 = a.debuts[1]
      const ext = contours.find((c) => utiles(c) === n0)
      if (ext === undefined) { apparies = false; continue }
      for (let k = 0; k < nAnn; k++) {
        const d0 = a.debuts[k], n = a.debuts[k + 1] - d0
        const cands = contours.filter((c) => utiles(c) === n)
        let meilleur = Infinity
        for (const c of cands) {
          let m = 0
          for (let i = 0; i < n; i++) {
            const rx = (c[i * 2] - ext[0]) * s, ry = -(c[i * 2 + 1] - ext[1]) * s
            m = Math.max(m, Math.abs(a.anneaux[(d0 + i) * 2] - rx), Math.abs(a.anneaux[(d0 + i) * 2 + 1] - ry))
          }
          meilleur = Math.min(meilleur, m)
        }
        if (!Number.isFinite(meilleur)) apparies = false
        else pire = Math.max(pire, meilleur)
        for (let i = 0; i < n; i++) etendue = Math.max(etendue, Math.abs(a.anneaux[(d0 + i) * 2]), Math.abs(a.anneaux[(d0 + i) * 2 + 1]))
        sommets += n
      }
    }
    const borne = etendue * 2 ** -24 * 1.0001
    j.note(`A98 ${lieu} · corps ${t} px : ${r.length} aplat(s) au nœud ${r[0].nd} (drawZoom ${r[0].dz.toExponential(3)}), ${sommets} sommets, étendue locale E = ${etendue.toFixed(1)} px de dessin → erreur f32 mesurée ${pire.toExponential(2)} px de dessin (borne E·2⁻²⁴ = ${(etendue * 2 ** -24).toExponential(2)}) ; à l’écran : ${pire.toExponential(2)} px lu au zoom de pose, ${(pire * 1e3).toExponential(2)} px ×10³ plus près, ${(pire * 1e6).toExponential(2)} px ×10⁶ plus près`)
    j.cas(`A98 ${lieu} · corps ${t} px : l’erreur des anneaux est celle du Float32 seul (≤ E·2⁻²⁴)`,
      `≤ ${borne.toExponential(2)} px de dessin, chaque anneau apparié à un contour de la fonte`,
      { pire: pire.toExponential(3), etendue: +etendue.toFixed(2), apparies }, apparies && pire <= borne)
  }
}

/** Le mode « Trait » de la gomme, par son vrai bouton (le pilote de
 * `banc-aplat-document`). Rend le mode atteint. */
async function gommeAuTrait(page) {
  if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'eraser') await choisirOutil(page, 'gomme')
  const ouvert = () => page.evaluate(() => {
    const el = document.getElementById('brosses')
    const r = el?.getBoundingClientRect()
    return r !== undefined && r.width > 0 && r.height > 0
  })
  const basculer = () => page.evaluate(() => document.getElementById('btn-gomme')
    ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true })))
  for (let i = 0; i < 3 && !(await ouvert()); i++) { await basculer(); await page.waitForTimeout(140) }
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => ['Trait', 'Trait entier'].includes(x.textContent?.trim()) && x.offsetParent !== null)
    b?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true }))
  })
  await page.waitForTimeout(120)
  for (let i = 0; i < 3 && (await ouvert()); i++) { await basculer(); await page.waitForTimeout(140) }
  await frame(page, 2)
  return page.evaluate(() => window.__encre.tools.eraserMode)
}

/* ═══════════════════════════════ la partie ═══════════════════════════════ */

export async function lettresPleines(j) {
  const GLYPHES = ['o', 'B', '8', 'é', '@']
  const SONDES = Object.fromEntries(GLYPHES.map((g) => [g, sondesGlyphe(g)]))
  const TAILLE = 160
  j.note(`sondes (unités de fonte) : ${GLYPHES.map((g) => `${g} ${SONDES[g].encre.length} encre / ${SONDES[g].trous.length} trou(s)`).join(' · ')}`)
  j.cas('PRÉMISSE · l’oracle de fonte voit les trous et les composantes',
    'o 1/1 · B 1/2 · 8 1/2 · é 2/1 · @ 1/1 (encre/trous)',
    GLYPHES.map((g) => `${g} ${SONDES[g].encre.length}/${SONDES[g].trous.length}`).join(' · '),
    SONDES.o.encre.length === 1 && SONDES.o.trous.length === 1 && SONDES.B.trous.length === 2 && SONDES['8'].trous.length === 2 &&
      SONDES['é'].encre.length === 2 && SONDES['é'].trous.length === 1 && SONDES['@'].trous.length >= 1)

  /* ══ A. ×1, ?seed=1 — aperçu, pose, ⌘Z / ⇧⌘Z, contre-preuve ══ */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
    try {
      await page.evaluate(async () => {
        const E = window.__encre
        await E.texteOps.pretes()
        E.texteOps.reset()
      })
      const papier = rgb(await page.evaluate(() => window.__encre.layers.background.color))
      const mesures = []
      let couleur = null
      for (let i = 0; i < GLYPHES.length; i++) {
        const g = GLYPHES[i]
        const [wx, wy] = await page.evaluate((k) => {
          const c = window.__encre.camera
          return c.screenToWorld(260 + k * 170, 330)
        }, i)
        await composerGlyphe(page, g, TAILLE, wx, wy)
        const sd = await sondesEcran(page, SONDES[g], TAILLE)
        const imgApercu = await capture(page, i === 0 ? 'texte-plein-apercu-x1' : null)
        const n0 = await page.evaluate(() => window.__encre.strokes.length)
        await page.evaluate(() => window.__encre.texteOps.poser())
        await apresFondu(page)
        const poses = await nes(page, n0)
        couleur ??= poses[0] !== undefined ? rgb(poses[0].color) : null
        const imgPose = await capture(page, i === GLYPHES.length - 1 ? 'texte-plein-pose-x1' : null)
        mesures.push({ g, sd, imgApercu, imgPose, poses })
      }
      if (couleur === null) throw new Error('aucun objet posé : couleur inconnue')
      j.cas('A · prémisse · la couleur du texte se distingue du papier', 'écart > 100',
        { couleur: couleur.join(','), papier: papier.join(',') }, ecart(couleur, papier) > 100)
      for (const m of mesures) {
        const ap = lire(m.imgApercu, m.sd, couleur, papier)
        const po = lire(m.imgPose, m.sd, couleur, papier)
        j.cas(`A · « ${m.g} » PENDANT LA SAISIE : l’intérieur est encré, le trou est du papier`,
          `encre ≈ ${couleur.join(',')} · trous ≈ papier · sondes à ≥ ${MARGE_PX} px des bords`, ap,
          ap.encreOk && ap.trousOk && ap.margeOk)
        j.cas(`A · « ${m.g} » POSÉ : l’intérieur est encré, le trou est du papier`,
          `encre ≈ couleur · trous ≈ papier · objets du document : des aplats`,
          { ...po, objets: m.poses.map((p) => `${p.forme}:${p.anneaux}`).join(' ') },
          po.encreOk && po.trousOk && po.margeOk && m.poses.length > 0 && m.poses.every((p) => p.forme === 'aplat'))
      }

      /* ── ⌘Z retire tout le bloc, ⇧⌘Z le rend au pixel ── */
      const [wx, wy] = await page.evaluate(() => window.__encre.camera.screenToWorld(300, 560))
      await page.evaluate(([X, Y]) => {
        const E = window.__encre
        E.texteOps.ouvrir(X, Y)
        E.texteOps.taille(120)
        E.texteOps.taper('oé@ B8')
      }, [wx, wy])
      await frame(page, 3)
      const n1 = await page.evaluate(() => window.__encre.strokes.length)
      const pas0 = await page.evaluate(() => window.__encre.history.done.length)
      await page.evaluate(() => window.__encre.texteOps.poser())
      await apresFondu(page)
      const bloc = await nes(page, n1)
      const pas1 = await page.evaluate(() => window.__encre.history.done.length)
      // Région du bloc à l'écran, lue sur le document (bbox monde des aplats).
      const region = await page.evaluate((ids) => {
        const E = window.__encre
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
        for (const id of ids) {
          const s = E.strokes[id]
          for (const [X, Y] of [[s.wx0, s.wy0], [s.wx1, s.wy1]]) {
            const x = E.camera.worldToScreenX(X, Y), y = E.camera.worldToScreenY(X, Y)
            x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
          }
        }
        return [Math.floor(x0), Math.floor(y0), Math.ceil(x1), Math.ceil(y1)]
      }, bloc.map((b) => b.id))
      const encreDans = (img) => {
        let n = 0
        for (let y = region[1]; y <= region[3]; y++) for (let x = region[0]; x <= region[2]; x++) if (ecart(pixel(img, x, y), couleur) <= TOL) n++
        return n
      }
      const avantZ = await capture(page)
      await page.keyboard.press('Meta+z')
      await apresFondu(page)
      const apresZ = await capture(page)
      const vivantsZ = await nes(page, n1)
      await page.keyboard.press('Meta+Shift+z')
      await apresFondu(page)
      const apresRedo = await capture(page)
      const vivantsRedo = await nes(page, n1)
      let diff = 0
      for (let y = region[1]; y <= region[3]; y++) for (let x = region[0]; x <= region[2]; x++) if (ecart(pixel(avantZ, x, y), pixel(apresRedo, x, y)) > 2) diff++
      j.cas('A · « oé@ B8 » posé en UN pas d’historique', '+1 pas · aplats > 0',
        { pas: [pas0, pas1], aplats: bloc.length, formes: [...new Set(bloc.map((b) => b.forme))] },
        pas1 === pas0 + 1 && bloc.length > 0 && bloc.every((b) => b.forme === 'aplat'))
      j.cas('A · UN ⌘Z retire tout le bloc : document vide de lui, plus un pixel d’encre dans sa région',
        '0 objet vivant · 0 pixel encré', { vivants: vivantsZ.length, encre: [encreDans(avantZ), encreDans(apresZ)], region },
        vivantsZ.length === 0 && encreDans(avantZ) > 500 && encreDans(apresZ) === 0)
      j.cas('A · ⇧⌘Z le rend AU PIXEL', `${bloc.length} objets · 0 pixel différent (> 2) dans la région`,
        { vivants: vivantsRedo.length, pixelsDifferents: diff }, vivantsRedo.length === bloc.length && diff === 0)

      /* ── CONTRE-PREUVE « trous ignorés » : l'extérieur du « o » seul, reposé
       *    par la porte des aplats, doit faire tomber le verdict du trou ── */
      const mo = mesures[0]
      const idO = mo.poses.find((p) => p.forme === 'aplat')?.id ?? null
      if (idO !== null) {
        const r = await page.evaluate((id) => {
          const E = window.__encre
          const a = E.aplat(id)
          const n = a.debuts[1]
          return E.poserAplat({ anneaux: a.anneaux.slice(0, n * 2), debuts: [0, n], ox: a.originX, oy: a.originY, drawZoom: a.drawZoom, couleur: a.color })
        }, idO)
        await apresFondu(page)
        const imgCp = await capture(page)
        const cp = lire(imgCp, mo.sd, couleur, papier)
        j.cas('CP · « trous ignorés » (le « o » reposé sans sa contreforme)', 'trou ≈ papier', { pose: r.ok, ...cp }, r.ok && cp.trousOk, { contrePreuve: true })
        await page.keyboard.press('Meta+z')
        await apresFondu(page)
      } else {
        j.note('CP « trous ignorés » non jouée : aucun aplat posé (base ?)')
        j.cas('CP · « trous ignorés »', 'aplat du « o » disponible', 'aucun aplat', false)
      }

      /* ── LA PRÉCISION f32 DES ANNEAUX (A98) : 64 et 400 px de corps ── */
      await mesurerF32(page, j, '×1', async () => {
        await page.evaluate(() => {
          const E = window.__encre
          const [X, Y] = E.camera.screenToWorld(200, 200)
          E.texteOps.ouvrir(X, Y)
        })
      })
      j.cas('A · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ B. ?legacy=1 — le moteur par meshes individuels ══ */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1&legacy=1', w: 1280, h: 800 })
    try {
      await page.evaluate(async () => { const E = window.__encre; await E.texteOps.pretes(); E.texteOps.reset() })
      const papier = rgb(await page.evaluate(() => window.__encre.layers.background.color))
      for (const [i, g] of [['o', 0], ['B', 1]].map(([g, k]) => [k, g])) {
        const [wx, wy] = await page.evaluate((k) => window.__encre.camera.screenToWorld(320 + k * 220, 360), i)
        await composerGlyphe(page, g, TAILLE, wx, wy)
        const sd = await sondesEcran(page, SONDES[g], TAILLE)
        const n0 = await page.evaluate(() => window.__encre.strokes.length)
        await page.evaluate(() => window.__encre.texteOps.poser())
        await apresFondu(page)
        const poses = await nes(page, n0)
        const couleur = poses[0] ? rgb(poses[0].color) : [0, 0, 0]
        const v = lire(await capture(page, i === 1 ? 'texte-plein-legacy' : null), sd, couleur, papier)
        j.cas(`B · ?legacy=1 · « ${g} » posé plein, trou percé`, 'encre ≈ couleur · trous ≈ papier', v, v.encreOk && v.trousOk && poses.length > 0)
      }
      j.cas('B · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ C. ?seed=8000 — la vue dense, puis dézoomée ══ */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=8000', w: 1280, h: 800 })
    try {
      await page.evaluate(async () => { const E = window.__encre; await E.texteOps.pretes(); E.texteOps.reset() })
      await frame(page, 10)
      const [wx, wy] = await page.evaluate(() => window.__encre.camera.screenToWorld(520, 380))
      await composerGlyphe(page, 'o', 200, wx, wy)
      const sd = await sondesEcran(page, SONDES.o, 200)
      const n0 = await page.evaluate(() => window.__encre.strokes.length)
      await page.evaluate(() => window.__encre.texteOps.poser())
      await apresFondu(page)
      const poses = await nes(page, n0)
      const couleur = poses[0] ? rgb(poses[0].color) : [0, 0, 0]
      const img = await capture(page, 'texte-plein-dense')
      const enc = sd.encre.map((p) => pixel(img, p.x, p.y))
      j.cas('C · ?seed=8000 · le « o » posé sur la vue dense est PLEIN (encre au-dessus du décor)', 'encre ≈ couleur',
        { encre: enc.map((e) => e.join(',')), objets: poses.length }, poses.length > 0 && enc.every((e) => ecart(e, couleur) <= TOL))
      // Dézoom : la vue lointaine (tuiles) doit encore montrer l'encre du « o ».
      await page.evaluate(() => { const c = window.__encre.camera; c.zoomAtDirect(c.viewW / 2, c.viewH / 2, 1 / 16) })
      await frame(page, 30)
      await pause(page, 600)
      await frame(page, 10)
      const [cx, cy] = await page.evaluate((id) => {
        const E = window.__encre, s = E.strokes[id]
        const X = (s.wx0 + s.wx1) / 2, Y = (s.wy0 + s.wy1) / 2
        return [E.camera.worldToScreenX(X, Y), E.camera.worldToScreenY(X, Y)]
      }, poses[0]?.id ?? 0)
      const loin = await capture(page, 'texte-plein-dense-loin')
      let n = 0
      for (let y = Math.floor(cy) - 10; y <= cy + 10; y++) for (let x = Math.floor(cx) - 10; x <= cx + 10; x++) if (ecart(pixel(loin, x, y), couleur) <= 60) n++
      j.cas('C · dézoomé ×1/16, le texte se voit encore à sa place', '≥ 4 pixels de sa couleur autour de son centre', { centre: [Math.round(cx), Math.round(cy)], pixels: n }, n >= 4)
      j.cas('C · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ D. LE FOND DU ZOOM — un mot posé dans un étage ≥ ×10¹² ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
    try {
      await page.evaluate(async () => { const E = window.__encre; await E.texteOps.pretes(); E.texteOps.reset() })
      const papier = rgb(await page.evaluate(() => window.__encre.layers.background.color))
      // Le plafond de zoom suit l'encre la plus profonde du document (×10¹⁰
      // au-delà) : un ÉCHELON — un petit trait posé au fond atteint — rouvre la
      // descente, comme `poserEchelons` (banc overlays-zoom).
      await choisirOutil(page, 'stylo')
      const zoomerJusqua = async (cible) => {
        for (let k = 0; k < 40; k++) {
          const z = await page.evaluate((c) => {
            const cam = window.__encre.camera
            cam.zoomAtDirect(cam.viewW / 2, cam.viewH / 2, Math.min(100, c / cam.zoom))
            return cam.zoom
          }, cible)
          await frame(page, 3)
          if (z >= cible * 0.999) return
        }
      }
      await zoomerJusqua(1e9)
      const ECHELON = segment(1080, 160, 1120, 160, 6, 0.5)
      if ((await obstacle(page, ECHELON)) !== null) throw new Error('échelon masqué')
      await geste(cdp, ECHELON, { type: 'pen' })
      await frame(page, 4)
      await zoomerJusqua(3e12)
      const cam = await page.evaluate(() => ({ zoom: window.__encre.camera.zoom, node: window.__encre.camera.node }))
      j.cas('D · prémisse · la caméra est au fond (≥ ×10¹²) dans un étage', 'zoom ≥ 1e12 · nœud ≠ 0', { zoom: cam.zoom.toExponential(2), node: cam.node }, cam.zoom >= 1e12 && cam.node !== 0)
      await appuyerTexte(page)
      await pause(page, 200)
      const TAP = [420, 420]
      if ((await obstacle(page, [[TAP[0], TAP[1], 0.5]])) !== null) throw new Error('posé du texte masqué au fond du zoom')
      await geste(cdp, [[TAP[0], TAP[1], 0.5]], { type: 'pen' })
      await pause(page, 200)
      await page.evaluate(() => { const E = window.__encre; if (E.texte().composition?.vierge) E.texteOps.touche('Backspace'); E.texteOps.taille(160); E.texteOps.taper('o') })
      await frame(page, 3)
      const sd = await sondesEcran(page, SONDES.o, 160)
      if (sd === null) throw new Error('aucune composition ouverte au fond du zoom')
      const imgAp = await capture(page)
      const n0 = await page.evaluate(() => window.__encre.strokes.length)
      await page.evaluate(() => window.__encre.texteOps.poser())
      await apresFondu(page)
      const poses = await nes(page, n0)
      const couleur = poses[0] ? rgb(poses[0].color) : [0, 0, 0]
      const imgPo = await capture(page, 'texte-plein-profond')
      const ap = lire(imgAp, sd, couleur, papier)
      const po = lire(imgPo, sd, couleur, papier)
      j.cas('D · au fond du zoom, l’APERÇU du « o » est plein et percé', 'encre ≈ couleur · trou ≈ papier', { ...ap, nd: sd.compo.nd }, ap.encreOk && ap.trousOk)
      j.cas('D · au fond du zoom, le « o » POSÉ est plein et percé, dans le nœud de la boîte', 'encre ≈ couleur · trou ≈ papier · aplats au nœud de la boîte',
        { ...po, nds: [...new Set(poses.map((p) => p.nd))], boite: sd.compo.nd }, po.encreOk && po.trousOk && poses.length > 0 && poses.every((p) => p.nd === sd.compo.nd))
      await mesurerF32(page, j, `étage ${sd.compo.nd} (×${cam.zoom.toExponential(1)})`, async () => {
        if (!(await page.evaluate(() => window.__encre.texte().arme))) await appuyerTexte(page)
        await pause(page, 150)
        await geste(cdp, [[640, 260, 0.5]], { type: 'pen' })
        await pause(page, 150)
      })
      j.cas('D · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ F. L'APERÇU HORS DE LA GARDE DU TRACÉ — une boîte ouverte à ×1, regardée
   *    ×5·10⁴ plus près pendant la saisie : le repli par triangles rognés ══ */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
    try {
      await page.evaluate(async () => { const E = window.__encre; await E.texteOps.pretes(); E.texteOps.reset() })
      const papier = rgb(await page.evaluate(() => window.__encre.layers.background.color))
      const [wx, wy] = await page.evaluate(() => window.__encre.camera.screenToWorld(640, 360))
      await composerGlyphe(page, 'o', TAILLE, wx, wy)
      const sd = await sondesEcran(page, SONDES.o, TAILLE)
      const couleur = rgb(await page.evaluate(() => window.__encre.palette?.getColor?.() ?? '#1c1c1e'))
      const regarder = async (p) => {
        await page.evaluate(([x, y]) => {
          const c = window.__encre.camera
          c.zoomAtDirect(x, y, 5e4)
        }, [p.x, p.y])
        await frame(page, 3)
        const img = await capture(page)
        const r = await page.evaluate(() => {
          const E = window.__encre
          // La boîte ET le corps du texte (A117 : les glyphes vivent dans leur
          // propre Graphics) — chacun lu PAR NOM, s'il existe.
          const S = E.surcouches?.() ?? {}
          let max = 0, nonFinis = 0
          for (const g of [S.texte, S.texteCorps]) {
            for (const i of g?.context?.instructions ?? []) for (const q of i.data?.path?.instructions ?? []) for (const v of q.data) {
              if (typeof v !== 'number') continue
              if (!Number.isFinite(v)) nonFinis++
              else max = Math.max(max, Math.abs(v))
            }
          }
          return { ilots: E.texte().overlay.ilots, mode: E.texte().overlay.corpsMode ?? null, max, nonFinis, zoom: E.camera.zoom }
        })
        const px = pixel(img, p.x, p.y)
        await page.evaluate(([x, y]) => { const c = window.__encre.camera; c.zoomAtDirect(x, y, 1 / 5e4) }, [p.x, p.y])
        await frame(page, 3)
        return { px, ...r }
      }
      const surEncre = await regarder(sd.encre[0])
      const surTrou = await regarder(sd.trous[0])
      j.cas('F · boîte ouverte à ×1, regardée ×5·10⁴ sur l’ANNEAU du « o » : l’aperçu (repli par triangles) encre l’écran',
        'pixel ≈ couleur · îlot tracé · coordonnées finies et ≤ 10⁶ px', { px: surEncre.px.join(','), ilots: surEncre.ilots, max: +surEncre.max.toExponential(2), nonFinis: surEncre.nonFinis, zoom: surEncre.zoom },
        ecart(surEncre.px, couleur) <= TOL && surEncre.ilots > 0 && surEncre.nonFinis === 0 && surEncre.max <= 1e6 + 64)
      j.cas('F · … et sur le TROU : du papier (aucun triangle n’y tombe)',
        'pixel ≈ papier · coordonnées finies', { px: surTrou.px.join(','), ilots: surTrou.ilots, max: +surTrou.max.toExponential(2), nonFinis: surTrou.nonFinis },
        ecart(surTrou.px, papier) <= TOL && surTrou.nonFinis === 0 && surTrou.max <= 1e6 + 64)
      j.cas('F · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ H. A117 — L'APERÇU NE SE RETRACE PLUS À CHAQUE PAN NI À CHAQUE CLIGNEMENT :
   *    le corps (glyphes) est construit une fois en px de dessin et suit la caméra
   *    par son transform ; le curseur vit dans son propre Graphics. Prouvé au
   *    COMPTEUR de travail ET à l'écran (les sondes recalculées après chaque
   *    mouvement de caméra tombent sur l'encre et sur les trous) — sur un « B »,
   *    ASYMÉTRIQUE (deux trous inégaux, un dos plat) : une rotation de mauvais
   *    signe, ou une pose qui ne suit pas, déplace ses sondes hors de l'encre ═══ */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
    try {
      await page.evaluate(async () => { const E = window.__encre; await E.texteOps.pretes(); E.texteOps.reset() })
      const papier = rgb(await page.evaluate(() => window.__encre.layers.background.color))
      const [wx, wy] = await page.evaluate(() => window.__encre.camera.screenToWorld(560, 420))
      // SOULIGNÉ : il vit dans le corps transformé lui aussi (A117) — la sonde
      // du milieu de son trait doit voir l'encre après chaque mouvement.
      await page.evaluate(() => window.__encre.texteOps.souligne(true))
      await composerGlyphe(page, 'B', TAILLE, wx, wy)
      await frame(page, 3)
      const lireO = () => page.evaluate(() => window.__encre.texte().overlay)
      /** Le milieu du souligné à l'écran (px de dessin → écran par la vue du nœud). */
      const sondeSouligne = () => page.evaluate(([sy, t, upem]) => {
        const E = window.__encre
        const k = E.texte().composition
        const l = k.lignesPos[0]
        const cam = E.camera
        cam.poserVue(k.nd)
        const X = l.x0 + l.largeur / 2, Y = l.y - sy * (t / upem)
        const wx = k.bx + X / k.zoomBase, wy = k.by + Y / k.zoomBase
        return [(wx - cam.vueX) * cam.vueZoom * cam.cosA - (wy - cam.vueY) * cam.vueZoom * cam.sinA + cam.viewW / 2,
          (wx - cam.vueX) * cam.vueZoom * cam.sinA + (wy - cam.vueY) * cam.vueZoom * cam.cosA + cam.viewH / 2]
      }, [FONTE.souligneY, TAILLE, FONTE.upem])
      const couleur = [28, 28, 30]
      /** Le PIVOT des zooms et rotations : HORS du glyphe, 150 px à sa droite —
       * tourner autour d'un point de l'encre laisserait ce point en place quel que
       * soit le signe. */
      const pivotDe = (sd) => [sd.encre[0].x + 150, sd.encre[0].y]
      const tourner = (pivot, a) => page.evaluate(([x, y, a]) => {
        const c = window.__encre.camera
        const [wx, wy] = c.screenToWorld(x, y)
        c.setAngleAround(a, x, y, wx, wy)
      }, [...pivot, a])
      /** Les 30 frames de pan de H, et le verdict à l'écran sur les sondes recalculées. */
      const panner = async () => {
        for (let i = 0; i < 30; i++) {
          await page.evaluate(() => window.__encre.camera.panDirect(3, -2))
          await frame(page, 1)
        }
        await frame(page, 2)
        const sd = await sondesEcran(page, SONDES.B, TAILLE)
        const img = await capture(page)
        const su = await sondeSouligne()
        return { sd, img, v: lire(img, sd, couleur, papier), souligne: pixel(img, su[0], su[1]) }
      }
      const o0 = await lireO()
      const disponible = o0.corpsRebuilds !== undefined
      if (!disponible) {
        j.cas('H · A117 · le compteur de tracés du corps existe', '`overlay.corpsRebuilds` lu', 'absent (arbre d’avant A117)', false)
      } else {
        // ── 30 frames de PAN : le corps ne se retrace pas, son transform suit.
        const sd0 = await sondesEcran(page, SONDES.B, TAILLE)
        const pan = await panner()
        const o1 = await lireO()
        j.cas('H · A117 · 30 frames de pan : le corps n’est PAS retracé (transform seul), et l’aperçu est juste à l’écran',
          'corpsRebuilds inchangé · mode local · encre ≈ couleur, deux trous ≈ papier aux sondes RECALCULÉES · souligné encré',
          { rebuilds: [o0.corpsRebuilds, o1.corpsRebuilds], mode: o1.corpsMode, ...pan.v, souligne: pan.souligne.join(',') },
          o1.corpsRebuilds === o0.corpsRebuilds && o1.corpsMode === 'local' && pan.v.encreOk && pan.v.trousOk && ecart(pan.souligne, couleur) <= TOL)
        // CONTRE-PREUVE : les sondes d'AVANT le pan (90 px plus loin) ne doivent
        // plus voir l'encre — sinon l'écran ne dit rien du mouvement.
        const vStale = lire(pan.img, sd0, couleur, papier)
        j.cas('CP · « les sondes d’avant le pan voient encore l’encre »', 'encre ≈ couleur aux anciennes sondes', vStale.encre, vStale.encreOk, { contrePreuve: true })
        // ── ZOOM ×1,7 puis ROTATION du canevas de 30°, autour d'un pivot HORS du
        // glyphe : toujours sans retracé, et le « B » (et son souligné) là où la
        // caméra les met — une rotation de signe faux le jetterait ~250 px plus loin.
        const pivot = pivotDe(pan.sd)
        await page.evaluate(([x, y]) => { window.__encre.camera.zoomAtDirect(x, y, 1.7) }, pivot)
        await frame(page, 3)
        await tourner(pivot, Math.PI / 6)
        await frame(page, 3)
        const o2 = await lireO()
        const sd2 = await sondesEcran(page, SONDES.B, TAILLE)
        const imgRot = await capture(page, 'texte-plein-a117-rotation')
        const vRot = lire(imgRot, sd2, couleur, papier)
        const su2 = await sondeSouligne()
        const pxSu2 = pixel(imgRot, su2[0], su2[1])
        j.cas('H · A117 · zoom ×1,7 et canevas tourné de 30° autour d’un pivot hors du glyphe : sans retracé, encre, trous et souligné où la caméra les met',
          'corpsRebuilds inchangé · encre ≈ couleur, deux trous ≈ papier · souligné encré',
          { rebuilds: o2.corpsRebuilds, mode: o2.corpsMode, ...vRot, souligne: pxSu2.join(','), sonde: su2.map((v) => Math.round(v)) },
          o2.corpsRebuilds === o0.corpsRebuilds && o2.corpsMode === 'local' && vRot.encreOk && vRot.trousOk && ecart(pxSu2, couleur) <= TOL)
        // Retour à l'angle 0 autour du MÊME pivot : le « B » revient où le zoom
        // l'a mis, dans la vue (les contre-preuves plus bas s'y jouent).
        await tourner(pivot, 0)
        await frame(page, 3)
        // ── LE CLIGNEMENT : boîte immobile, 1,6 s réelles = 3 battements.
        const avantCl = await lireO()
        // Le curseur DOIT clignoter, dans SON Graphics : relevé toutes les 100 ms,
        // il passe par « tracé » et « vide » (sinon la mesure ne prouverait rien).
        const etatsCurseur = new Set()
        for (let t = 0; t < 16; t++) {
          await pause(page, 100)
          await frame(page, 1)
          etatsCurseur.add(await page.evaluate(() => (window.__encre.surcouches().texteCurseur?.context?.instructions?.length ?? -1) > 0))
        }
        const apresCl = await lireO()
        j.cas('H · A117 · 1,6 s de clignement, boîte immobile : le curseur clignote dans SON Graphics, ni le corps ni la boîte ne sont retracés',
          'curseur vu tracé ET vide · corpsRebuilds et rebuilds (boîte) inchangés',
          { corps: [avantCl.corpsRebuilds, apresCl.corpsRebuilds], boite: [avantCl.rebuilds, apresCl.rebuilds], curseur: [...etatsCurseur] },
          etatsCurseur.has(true) && etatsCurseur.has(false) && apresCl.corpsRebuilds === avantCl.corpsRebuilds && apresCl.rebuilds === avantCl.rebuilds)
        // GARDE DE PRÉMISSE : le compteur VOIT un vrai changement de contenu.
        await page.evaluate(() => window.__encre.texteOps.taper('x'))
        await frame(page, 3)
        const apresFrappe = await lireO()
        j.cas('H · A117 · prémisse — une frappe RETRACE le corps (le compteur n’est pas aveugle)',
          'corpsRebuilds + 1', { avant: apresCl.corpsRebuilds, apres: apresFrappe.corpsRebuilds },
          apresFrappe.corpsRebuilds === apresCl.corpsRebuilds + 1)
        // ── CONTRE-PREUVES DU DÉFAUT (garde A117) : le corps qui GARDE la pose de son
        // dernier tracé (`corpsSansTransform`) doit faire rougir le pan ET la rotation.
        // Le « B » est d'abord RECENTRÉ (`panDirect(d)` décale le contenu de −d ; le
        // pan de 90 px qui suit doit le garder dans la vue — prémisse vérifiée plus
        // bas). Le sabotage retrace le corps
        // à la pose courante, puis le fige.
        const sdC = await sondesEcran(page, SONDES.B, TAILLE)
        await page.evaluate(([dx, dy]) => window.__encre.camera.panDirect(dx, dy), [sdC.encre[0].x - 600, sdC.encre[0].y - 400])
        await frame(page, 3)
        await page.evaluate(() => window.__encre.texteOps.sabotage('corpsSansTransform', true))
        await frame(page, 3)
        const panS = await panner()
        /** Une contre-preuve qui tombe parce que ses sondes sont HORS de la vue ne
         * prouverait rien : la prémisse le vérifie, sondes du souligné comprises. */
        const dansLaVue = (pts) => pts.every(([x, y]) => x >= 70 && x <= 1270 && y >= 110 && y <= 790)
        const pointsDe = async (sd) => [...sd.encre, ...sd.trous].map((q) => [q.x, q.y]).concat([await sondeSouligne()])
        const ptsPan = await pointsDe(panS.sd)
        const vuePan = dansLaVue(ptsPan)
        j.cas('CP · sabotage `corpsSansTransform` — « le pan reste juste à l’écran »',
          'encre, trous et souligné justes aux sondes recalculées', { ...panS.v, souligne: panS.souligne.join(',') },
          panS.v.encreOk && panS.v.trousOk && ecart(panS.souligne, couleur) <= TOL, { contrePreuve: true })
        await page.evaluate(() => window.__encre.texteOps.sabotage('corpsSansTransform', true)) // retracé ici, figé ici
        await frame(page, 3)
        const sdS = await sondesEcran(page, SONDES.B, TAILLE)
        await tourner(pivotDe(sdS), Math.PI / 6)
        await frame(page, 3)
        const sdS2 = await sondesEcran(page, SONDES.B, TAILLE)
        const imgS = await capture(page)
        const vS = lire(imgS, sdS2, couleur, papier)
        const suS = await sondeSouligne()
        const pxSuS = pixel(imgS, suS[0], suS[1])
        j.cas('CP · sabotage `corpsSansTransform` — « la rotation reste juste à l’écran »',
          'encre, trous et souligné justes aux sondes recalculées', { ...vS, souligne: pxSuS.join(',') },
          vS.encreOk && vS.trousOk && ecart(pxSuS, couleur) <= TOL, { contrePreuve: true })
        const ptsRot = await pointsDe(sdS2)
        const vueRot = dansLaVue(ptsRot)
        const arrondis = (pts) => pts.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(' ')
        j.cas('H · A117 · prémisse des deux contre-preuves : leurs sondes (encre, trous, souligné) sont DANS la vue',
          'x ∈ [70, 1270] · y ∈ [110, 790]', { pan: vuePan, rotation: vueRot, ptsPan: arrondis(ptsPan), ptsRot: arrondis(ptsRot) }, vuePan && vueRot)
        await page.evaluate(() => { const E = window.__encre; E.texteOps.sabotage('corpsSansTransform', false); E.camera.setAngle(0) })
        await frame(page, 3)
      }
      j.cas('H · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ H2. A117, garde — LE PLANCHER À L'ÉCRAN DE L'APERÇU AU DÉZOOM : contour
   *    (0,5 px) et souligné (1 px), comme le chemin d'avant. Des apostrophes
   *    soulignées en Contour : leur encre est loin au-dessus du souligné, la
   *    sonde du souligné ne lit que lui. Lu sur les INSTRUCTIONS du Graphics du
   *    corps × son échelle monde (ce qui part au GPU) ET à l'écran ═══ */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
    try {
      await page.evaluate(async () => { const E = window.__encre; await E.texteOps.pretes(); E.texteOps.reset() })
      const papier = rgb(await page.evaluate(() => window.__encre.layers.background.color))
      const [wx, wy] = await page.evaluate(() => window.__encre.camera.screenToWorld(560, 420))
      await page.evaluate(() => { const E = window.__encre; E.texteOps.souligne(true); E.texteOps.contour(true) })
      await composerGlyphe(page, "''''", TAILLE, wx, wy)
      await frame(page, 3)
      const couleur = [28, 28, 30]
      /** Le milieu du souligné à l'écran, comme en H. */
      const sondeSouligne = () => page.evaluate(([sy, t, upem]) => {
        const E = window.__encre
        const k = E.texte().composition
        const l = k.lignesPos[0]
        const cam = E.camera
        cam.poserVue(k.nd)
        const X = l.x0 + l.largeur / 2, Y = l.y - sy * (t / upem)
        const wx = k.bx + X / k.zoomBase, wy = k.by + Y / k.zoomBase
        return [(wx - cam.vueX) * cam.vueZoom * cam.cosA - (wy - cam.vueY) * cam.vueZoom * cam.sinA + cam.viewW / 2,
          (wx - cam.vueX) * cam.vueZoom * cam.sinA + (wy - cam.vueY) * cam.vueZoom * cam.cosA + cam.viewH / 2]
      }, [FONTE.souligneY, TAILLE, FONTE.upem])
      /** Les largeurs À L'ÉCRAN des traits du corps : largeur de chaque `stroke`
       * des instructions × l'échelle monde du Graphics. Deux traits : le contour
       * (d'abord) puis le souligné. */
      const largeurs = () => page.evaluate(() => {
        const g = window.__encre.surcouches().texteCorps
        const m = g.worldTransform
        const ech = Math.hypot(m.a, m.b)
        const w = []
        for (const i of g.context.instructions) if (i.action === 'stroke') w.push(i.data.style.width * ech)
        return { w, ech, mode: window.__encre.texte().overlay.corpsMode, rebuilds: window.__encre.texte().overlay.corpsRebuilds }
      })
      /**
       * L'ÉPAISSEUR DU SOULIGNÉ MESURÉE À L'ÉCRAN, en px : au milieu du souligné, la
       * somme, sur 5 px de haut, de ce que le CORPS seul ajoute (capture moins la
       * même capture corps caché), rapportée à l'écart encre/papier — le MSAA rend
       * une couverture par quarts de pixel. Le cadre et les poignées de la boîte
       * COUVRENT un bloc de quelques px à ce dézoom : ils sont cachés pour les deux
       * captures (ce cas lit le corps, la boîte a ses propres bancs).
       */
      const epaisseurSouligne = async () => {
        const su = await sondeSouligne()
        const montrer = (corps) => page.evaluate((c) => {
          const S = window.__encre.surcouches()
          S.texte.visible = false
          S.texteCorps.visible = c
        }, corps)
        await montrer(true)
        await frame(page, 2)
        const avec = await capture(page)
        await montrer(false)
        await frame(page, 2)
        const sans = await capture(page)
        await page.evaluate(() => { const S = window.__encre.surcouches(); S.texte.visible = true; S.texteCorps.visible = true })
        await frame(page, 2)
        const plein = ecart(couleur, papier)
        let max = 0
        for (let dx = -1; dx <= 1; dx++) {
          let somme = 0
          for (let dy = -2; dy <= 2; dy++) somme += ecart(pixel(avec, su[0] + dx, su[1] + dy), pixel(sans, su[0] + dx, su[1] + dy))
          max = Math.max(max, somme / plein)
        }
        return +max.toFixed(2)
      }
      const x1 = await largeurs()
      // Le facteur qui met le souligné de la POSE à 0,25 px d'écran (le contour,
      // 2 px de dessin, tombe alors bien sous 0,5 px) — 40 frames de dézoom.
      const facteur = 0.25 / x1.w[1]
      const su0 = await sondeSouligne()
      for (let i = 0; i < 40; i++) {
        await page.evaluate(([x, y, f]) => window.__encre.camera.zoomAtDirect(x, y, f), [su0[0], su0[1], facteur ** (1 / 40)])
        await frame(page, 1)
      }
      await frame(page, 3)
      const xd = await largeurs()
      const nd = await epaisseurSouligne()
      const octaves = Math.ceil(Math.log2(1 / facteur)) + 1
      const PLANCHER_OK = (l) => l.w.length === 2 && l.w[0] >= 0.5 - 1e-6 && l.w[1] >= 1 - 1e-6
      j.cas('H2 · A117 · boîte dézoomée (souligné de la pose à 0,25 px) : contour et souligné de l’aperçu gardent leur plancher à l’écran',
        'mode local · contour ≥ 0,5 px · souligné ≥ 1 px (instructions × échelle) · souligné MESURÉ à l’écran ≥ 0,75 px (quarts de pixel du MSAA)',
        { x1: x1.w.map((v) => +v.toFixed(3)), dezoome: xd.w.map((v) => +v.toFixed(3)), ech: +xd.ech.toExponential(3), mode: xd.mode, mesure: nd },
        xd.mode === 'local' && PLANCHER_OK(xd) && nd >= 0.75)
      j.cas('H2 · A117 · … et le plancher ne retrace qu’au changement d’OCTAVE, pas à chaque frame du dézoom',
        `≤ ${octaves} retracés sur 40 frames`, { retraces: xd.rebuilds - x1.rebuilds },
        xd.rebuilds - x1.rebuilds <= octaves)
      // CONTRE-PREUVE : sans plancher, la même vue doit rougir (largeurs ET écran).
      await page.evaluate(() => window.__encre.texteOps.sabotage('sansPlancher', true))
      await frame(page, 3)
      const xs = await largeurs()
      const ns = await epaisseurSouligne()
      j.cas('CP · sabotage `sansPlancher` — « contour et souligné gardent leur plancher au dézoom »',
        'contour ≥ 0,5 px · souligné ≥ 1 px · souligné mesuré ≥ 0,75 px', { w: xs.w.map((v) => +v.toFixed(3)), mesure: ns },
        xs.mode === 'local' && PLANCHER_OK(xs) && ns >= 0.75, { contrePreuve: true })
      // La mesure d'écran SEULE doit aussi tomber sans plancher : sinon elle ne
      // distinguerait rien, et le cas ne tiendrait qu'aux instructions.
      j.cas('CP · sabotage `sansPlancher` — « le souligné MESURÉ à l’écran garde ses 0,75 px »', 'mesure ≥ 0,75 px', ns, ns >= 0.75, { contrePreuve: true })
      await page.evaluate(() => window.__encre.texteOps.sabotage('sansPlancher', false))
      await frame(page, 3)
      j.cas('H2 · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ G. L'ATTRIBUT CONTOUR (arbitrage du lead, 15/11) — la bascule du
   *    panneau, l'épaisseur qui n'apparaît qu'avec elle, l'aperçu et la pose qui
   *    la suivent, la relecture d'un état ancien (plein) et d'un état récent ══ */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800 })
    try {
      await page.evaluate(async () => { const E = window.__encre; await E.texteOps.pretes(); E.texteOps.reset() })
      const papier = rgb(await page.evaluate(() => window.__encre.layers.background.color))
      await appuyerTexte(page)
      await pause(page, 200)
      // Une composition ouverte : les réglages du panneau ne se montrent qu'avec
      // elle (`#tx-corps`).
      const [wx, wy] = await page.evaluate(() => window.__encre.camera.screenToWorld(700, 380))
      await composerGlyphe(page, 'o', TAILLE, wx, wy)
      const vis = () => page.evaluate(() => {
        const v = (id) => { const el = document.getElementById(id); return el !== null && el.checkVisibility() }
        return { bascule: v('tx-contour'), coche: document.getElementById('tx-contour')?.checked ?? null, epaisseur: v('tx-epaisseur-rangee'), etat: window.__encre.texte().etat.contour }
      })
      const v0 = await vis()
      j.cas('G · panneau ouvert : la bascule « Contour » est là, ÉTEINTE, et l’épaisseur CACHÉE', 'bascule visible, décochée · épaisseur invisible · état plein',
        v0, v0.bascule && v0.coche === false && v0.epaisseur === false && v0.etat === false)
      await page.click('#tx-contour')
      await pause(page, 120)
      const v1 = await vis()
      j.cas('G · un clic l’ALLUME : l’épaisseur apparaît', 'cochée · épaisseur visible · état contour', v1, v1.coche === true && v1.epaisseur === true && v1.etat === true)
      // Un « o » composé en contour : son intérieur profond est du PAPIER (seuls
      // les bords sont tracés), un sommet de son extérieur est ENCRÉ.
      await page.evaluate(() => window.__encre.texteOps.epaisseur(6))
      await frame(page, 3)
      const sd = await sondesEcran(page, SONDES.o, TAILLE)
      const c = FONTE.glyphe(FONTE.gid(111), 0.5).contours[0]
      const bord = await page.evaluate(([k, X, Y]) => {
        const cam = window.__encre.camera
        const wx = k.bx + X / k.zb, wy = k.by + Y / k.zb
        return { x: cam.worldToScreenX(wx, wy), y: cam.worldToScreenY(wx, wy) }
      }, [sd.compo, sd.compo.x + c[0] * (TAILLE / FONTE.upem), sd.compo.y - c[1] * (TAILLE / FONTE.upem)])
      const imgAp = await capture(page, 'texte-plein-contour-apercu')
      const n0 = await page.evaluate(() => window.__encre.strokes.length)
      await page.evaluate(() => window.__encre.texteOps.poser())
      await apresFondu(page)
      const poses = await page.evaluate((n) => window.__encre.strokes.slice(n).filter((s) => !s.deleted)
        .map((s) => ({ forme: s.forme ?? 'trait', size: s.brush?.size, alpha: s.alpha, color: s.color })), n0)
      const imgPo = await capture(page, 'texte-plein-contour-pose')
      const coul = poses[0] ? rgb(poses[0].color) : [0, 0, 0]
      const lit = (img) => ({ interieur: pixel(img, sd.encre[0].x, sd.encre[0].y).join(','), bord: pixel(img, bord.x, bord.y).join(',') })
      const la = lit(imgAp), lp = lit(imgPo)
      const okLu = (l) => ecart(l.interieur.split(',').map(Number), papier) <= TOL && ecart(l.bord.split(',').map(Number), coul) <= TOL
      j.cas('G · en CONTOUR, l’aperçu ne trace que les bords (intérieur papier, sommet encré)', 'intérieur ≈ papier · bord ≈ couleur', la, okLu(la))
      j.cas('G · … et la pose rend des TRAITS (un par contour), épaisseur 6, opaques, au même rendu', '2 traits · size 6 · alpha 1 · intérieur papier, bord encré',
        { objets: poses, ...lp }, poses.length === 2 && poses.every((o) => o.forme === 'trait' && o.size === 6 && o.alpha === 1) && okLu(lp))
      // Les réglages vivent avec une composition : on en rouvre une.
      await composerGlyphe(page, 'o', TAILLE, wx, wy)
      await page.click('#tx-contour')
      await pause(page, 120)
      const v2 = await vis()
      await page.evaluate(() => window.__encre.texteOps.annuler())
      j.cas('G · un second clic l’ÉTEINT : l’épaisseur disparaît', 'décochée · épaisseur invisible · état plein', v2, v2.coche === false && v2.epaisseur === false && v2.etat === false)

      /* ── relecture : un enregistrement d'AVANT (v 1, sans `contour`) se lit
       *    PLEIN sans un mot ; un enregistrement récent (v 2) rend la bascule ── */
      const importerAvecTexte = async (rec) => {
        await page.evaluate(() => window.__encre.encreExporter(false))
        const b64 = await page.evaluate(() => window.__encre.encreOctets())
        const brut = zlib.gunzipSync(Buffer.from(b64, 'base64'))
        const len = brut.readUInt32LE(8)
        const m = JSON.parse(brut.subarray(12, 12 + len).toString('utf8'))
        m.texte = rec
        let json = Buffer.from(JSON.stringify(m), 'utf8')
        json = Buffer.concat([json, Buffer.alloc((4 - ((12 + json.length) % 4)) % 4, 0x20)])
        const tete = Buffer.alloc(12)
        tete.write('ENCREDOC', 0, 'latin1')
        tete.writeUInt32LE(json.length, 8)
        const neuf = zlib.gzipSync(Buffer.concat([tete, json, brut.subarray(12 + len)])).toString('base64')
        const r = await page.evaluate((b) => window.__encre.encreImporter(b), neuf)
        await apresFondu(page)
        return { ok: r?.ok, avertissements: r?.avertissements ?? [], etat: await page.evaluate(() => window.__encre.texte().etat) }
      }
      const ancien = await importerAvecTexte({ v: 1, taille: 80 })
      j.cas('G · un état ANCIEN (v 1, sans « contour ») se relit PLEIN, sans avertissement sur ce champ',
        'import ok · taille 80 relue · contour false · aucun avertissement « contour »',
        { ok: ancien.ok, taille: ancien.etat.taille, contour: ancien.etat.contour, avertissements: ancien.avertissements },
        ancien.ok === true && ancien.etat.taille === 80 && ancien.etat.contour === false && !ancien.avertissements.some((a) => /contour/.test(a)))
      const recent = await importerAvecTexte({ v: 2, taille: 80, contour: true, epaisseur: 5 })
      if (!(await page.evaluate(() => document.getElementById('texte')?.classList.contains('ouvert')))) await appuyerTexte(page)
      await pause(page, 150)
      await composerGlyphe(page, 'o', TAILLE, wx, wy)
      const v3 = await vis()
      await page.evaluate(() => window.__encre.texteOps.annuler())
      j.cas('G · un état récent (v 2, contour: true) rend la bascule ALLUMÉE et son épaisseur',
        'contour true · épaisseur 5 · bascule cochée · rangée visible',
        { ok: recent.ok, contour: recent.etat.contour, epaisseurPx: recent.etat.epaisseur, rangee: v3.epaisseur, coche: v3.coche },
        recent.ok === true && recent.etat.contour === true && recent.etat.epaisseur === 5 && v3.coche === true && v3.epaisseur === true)
      j.cas('G · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ E. Consommateurs : export, .encre, rechargement, sélection, transform,
   *      gomme, recoloration — un mot posé par la façade (`dessin.texte`,
   *      nommé), sans ?seed pour que la persistance soit RÉELLE ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '', w: 1280, h: 800 })
    const api = (nom, e = {}) => page.evaluate(([n, x]) => window.encre.appeler(n, x), [nom, e])
    try {
      await page.evaluate(async () => { await window.__encre.texteOps.pretes() })
      const papier = rgb(await page.evaluate(() => window.__encre.layers.background.color))
      const ROUGE = '#c0392b'
      const r = await api('dessin.texte', { cadre: { type: 'vue' }, x: 480, y: 300, texte: 'oB', taille: TAILLE, couleur: ROUGE, objet: 'mot', alignement: 'gauche', largeur: 600 })
      await apresFondu(page)
      const ids = r.ok ? r.sortie.ids : []
      const formes = await page.evaluate((l) => l.map((id) => window.__encre.strokes[id].forme ?? 'trait'), ids)
      j.cas('E · dessin.texte (façade MCP) pose PLEIN', 'ok · aplats seulement', { ok: r.ok, ids: ids.length, formes: [...new Set(formes)], refus: r.erreur?.message },
        r.ok === true && ids.length > 0 && formes.every((f) => f === 'aplat'))
      /* ── L'API : en plein, `opacite` et `epaisseur` IGNORÉES et DITES ; en
       *    `contour: true`, l'ancien chemin, qui les honore ── */
      const ign = await api('dessin.texte', { cadre: { type: 'vue' }, x: 480, y: 620, texte: 'x', taille: 40, opacite: 0.5, epaisseur: 3 })
      const ignFormes = ign.ok ? await page.evaluate((l) => l.map((id) => window.__encre.strokes[id].forme ?? 'trait'), ign.sortie.ids) : []
      const avs = ign.sortie?.avertissements ?? []
      j.cas('E · dessin.texte PLEIN avec opacite et epaisseur : posé, et les deux sont déclarées ignorées',
        'ok · aplats · 2 avertissements nommant opacite et epaisseur',
        { ok: ign.ok, formes: ignFormes, avertissements: avs },
        ign.ok === true && ignFormes.length > 0 && ignFormes.every((f) => f === 'aplat') && avs.length === 2 &&
          avs.some((a) => /^opacite ignorée/.test(a)) && avs.some((a) => /^epaisseur ignorée/.test(a)))
      if (ign.ok) { await api('historique.annuler'); await apresFondu(page) }
      const ctr = await api('dessin.texte', { cadre: { type: 'vue' }, x: 480, y: 620, texte: 'o', taille: 64, contour: true, epaisseur: 3, opacite: 0.5 })
      const ctrObj = ctr.ok ? await page.evaluate((l) => l.map((id) => { const s = window.__encre.strokes[id]; return { forme: s.forme ?? 'trait', alpha: s.alpha, size: s.brush?.size, exact: s.brush?.exactCenterline === true } }), ctr.sortie.ids) : []
      // Cadre « vue » : 1 000 unités sur la largeur de la vue (`fabriquer`,
      // `cadre.ts`), donc 3 unités = 3 × largeur/1000 px d'écran = px de dessin
      // au zoom de pose.
      const pxParUnite = await page.evaluate(() => window.__encre.camera.viewW / 1000)
      const zoomE = 1
      const attendue = 3 * pxParUnite * zoomE
      j.cas('E · dessin.texte contour: true : l’ancien chemin — un TRAIT par contour, épaisseur et opacité honorées, aucun avertissement',
        `2 traits · alpha 0,5 · size ${attendue} (3 unités de cadre) · exactCenterline`,
        { ok: ctr.ok, objets: ctrObj, avertissements: ctr.sortie?.avertissements ?? null },
        ctr.ok === true && ctrObj.length === 2 && ctrObj.every((o) => o.forme === 'trait' && o.alpha === 0.5 && Math.abs(o.size - attendue) < 1e-6 && o.exact) &&
          ctr.sortie.avertissements === undefined)
      if (ctr.ok) { await api('historique.annuler'); await apresFondu(page) }
      // Une opacité SOUS la borne du texte (0,05) — le schéma accepte 0,01 :
      // ramenée, et la réponse le DIT (garde, mineur de l'état figé).
      const basse = await api('dessin.texte', { cadre: { type: 'vue' }, x: 480, y: 620, texte: 'o', taille: 64, contour: true, opacite: 0.02 })
      const basseAlpha = basse.ok ? await page.evaluate((l) => l.map((id) => window.__encre.strokes[id].alpha), basse.sortie.ids) : []
      const basseAv = basse.sortie?.avertissements ?? []
      j.cas('E · contour: true avec opacite 0,02 (sous la borne 0,05) : ramenée à 0,05 ET dit dans la réponse',
        'traits à alpha 0,05 · 1 avertissement « opacite ramenée à 0.05 »',
        { ok: basse.ok, alphas: basseAlpha, avertissements: basseAv },
        basse.ok === true && basseAlpha.length === 2 && basseAlpha.every((a) => a === 0.05) &&
          basseAv.length === 1 && /^opacite ramenée à 0\.05/.test(basseAv[0]))
      if (basse.ok) { await api('historique.annuler'); await apresFondu(page) }

      /** Les sondes du mot à l'écran, par aplat : le premier sommet de l'extérieur
       * ne suffit pas — on prend les sondes de fonte par glyphe, placées sur la
       * BOÎTE des aplats du glyphe (o à gauche, B à droite). */
      const boites = await page.evaluate((l) => l.map((id) => {
        const s = window.__encre.strokes[id]
        return { id, wx0: s.wx0, wy0: s.wy0, wx1: s.wx1, wy1: s.wy1 }
      }), ids)
      boites.sort((a, b) => a.wx0 - b.wx0)
      const sondeSurBoite = async (car, b) => {
        // Bbox de l'ENCRE du glyphe en unités de fonte ↔ bbox monde de son aplat.
        const c = FONTE.glyphe(FONTE.gid(car.codePointAt(0)), 0.5).contours
        let fx0 = Infinity, fy0 = Infinity, fx1 = -Infinity, fy1 = -Infinity
        for (const k of c) for (let i = 0; i < k.length; i += 2) { fx0 = Math.min(fx0, k[i]); fx1 = Math.max(fx1, k[i]); fy0 = Math.min(fy0, k[i + 1]); fy1 = Math.max(fy1, k[i + 1]) }
        const m = (p) => [b.wx0 + ((p.fx - fx0) / (fx1 - fx0)) * (b.wx1 - b.wx0), b.wy0 + ((fy1 - p.fy) / (fy1 - fy0)) * (b.wy1 - b.wy0)]
        const S = SONDES[car]
        return page.evaluate(([enc, tr]) => {
          const c2 = window.__encre.camera
          const e = ([x, y]) => ({ x: c2.worldToScreenX(x, y), y: c2.worldToScreenY(x, y), dpx: 99 })
          return { encre: enc.map(e), trous: tr.map(e) }
        }, [S.encre.map(m), S.trous.map(m)])
      }
      const lireMot = async (img, coul = rgb(ROUGE)) => {
        const bs = await page.evaluate((l) => l.filter((id) => !window.__encre.strokes[id].deleted).map((id) => {
          const s = window.__encre.strokes[id]
          return { id, wx0: s.wx0, wy0: s.wy0, wx1: s.wx1, wy1: s.wy1 }
        }), ids)
        bs.sort((a, b) => a.wx0 - b.wx0)
        if (bs.length !== 2) return { encreOk: false, trousOk: false, objets: bs.length }
        const o = lire(img, await sondeSurBoite('o', bs[0]), coul, papier)
        const B = lire(img, await sondeSurBoite('B', bs[1]), coul, papier)
        return { encreOk: o.encreOk && B.encreOk, trousOk: o.trousOk && B.trousOk, o: [o.encre, o.trous], B: [B.encre, B.trous] }
      }
      const v0 = await lireMot(await capture(page, 'texte-plein-mot'))
      j.cas('E · le mot « oB » posé par la façade : plein, trous percés', 'encre ≈ #c0392b · trous ≈ papier', v0, v0.encreOk && v0.trousOk)

      /* ── export PNG (le vrai composite), SVG et PDF (pair-impair) ── */
      const px = await page.evaluate(async (l) => {
        const E = window.__encre
        await E.exporter({ cadre: 'vue' })
        const s = E.strokes[l[0]]
        const cx = (s.wx0 + s.wx1) / 2, cy = (s.wy0 + s.wy1) / 2
        return E.exportPixel(Math.round(E.camera.worldToScreenX(cx, cy)), Math.round(E.camera.worldToScreenY(cx, cy)))
      }, [boites[0].id])
      j.cas('E · export PNG : le centre du « o » (son trou) est du PAPIER dans l’image exportée', 'papier',
        { pixel: px }, Array.isArray(px) && ecart(px.slice(0, 3), papier) <= TOL)
      const svg = await page.evaluate(() => window.__encre.svgTexte('vue', true))
      const pairImpair = (svg.match(/evenodd/g) ?? []).length
      j.cas('E · export SVG : un chemin pair-impair par aplat', `≥ ${ids.length} « evenodd »`, { evenodd: pairImpair, octets: svg.length }, pairImpair >= ids.length)
      const pdf = await page.evaluate(async () => { const p = await window.__encre.pdfOctets('vue', true); return p?.b64 ?? null })
      // Les flux du PDF, décompressés s'ils sont en Flate : on y compte les
      // remplissages PAIR-IMPAIR (`f*`), un par aplat attendu.
      let fEtoile = -1
      if (pdf !== null) {
        const bin = Buffer.from(pdf, 'base64')
        const txt = bin.toString('latin1')
        let flux = txt
        for (const m of txt.matchAll(/stream\r?\n/g)) {
          const debut = m.index + m[0].length
          const fin = txt.indexOf('endstream', debut)
          try { flux += zlib.inflateSync(bin.subarray(debut, fin)).toString('latin1') } catch { /* flux non compressé : déjà dans `txt` */ }
        }
        fEtoile = (flux.match(/(^|\s)f\*(\s|$)/g) ?? []).length
      }
      j.cas('E · export PDF : un remplissage pair-impair (f*) par aplat', `≥ ${ids.length}`, { fEtoile }, fEtoile >= ids.length)

      /* ── aller-retour .encre, puis rechargement ── */
      await page.evaluate(() => window.__encre.encreExporter(false))
      const b64 = await page.evaluate(() => window.__encre.encreOctets())
      const imp = await page.evaluate((b) => window.__encre.encreImporter(b), b64)
      await apresFondu(page)
      const apresEncre = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'aplat').length)
      j.cas('E · aller-retour .encre : les aplats du mot reviennent', `${ids.length} aplats`, { import: imp?.ok ?? imp, aplats: apresEncre }, apresEncre === ids.length)
      await page.evaluate(() => window.__encre.flushEcritures())
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await apresFondu(page)
      await frame(page, 10)
      const vivantsR = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.forme === 'aplat').map((s) => s.id))
      j.cas('E · rechargement : les aplats du mot sont relus du disque', `${ids.length} aplats`, { aplats: vivantsR.length }, vivantsR.length === ids.length)
      // Après rechargement et import les ids peuvent changer : on relit le mot par son nom.
      ids.length = 0
      ids.push(...vivantsR)
      const vR = await lireMot(await capture(page))
      j.cas('E · après rechargement, le mot est plein et percé à l’écran', 'encre ≈ couleur · trous ≈ papier', vR, vR.encreOk && vR.trousOk)

      /* ── sélection au lasso de la MOITIÉ d'un mot TAPÉ (le « o » seul), puis
       *    glissée à la main : le mot nommé par la façade est un OBJET, qu'un
       *    lasso prend entier — le mot tapé, lui, est fait d'aplats libres ── */
      const [tx, ty] = await page.evaluate(() => window.__encre.camera.screenToWorld(560, 560))
      await page.evaluate(([X, Y]) => {
        const E = window.__encre
        E.texteOps.ouvrir(X, Y)
        E.texteOps.taille(140)
        E.texteOps.taper('oB')
      }, [tx, ty])
      await frame(page, 3)
      const nT = await page.evaluate(() => window.__encre.strokes.length)
      await page.evaluate(() => window.__encre.texteOps.poser())
      await apresFondu(page)
      const tape = await page.evaluate((n) => window.__encre.strokes.slice(n).filter((s) => !s.deleted)
        .map((s) => ({ id: s.id, wx0: s.wx0, wy0: s.wy0, wx1: s.wx1, wy1: s.wy1, color: s.color })), nT)
      tape.sort((a, b) => a.wx0 - b.wx0)
      // AVANT toute sélection (sa teinte changerait la couleur lue).
      const coulT = rgb(tape[0].color)
      const avantGl = await capture(page)
      const sAvant = await sondeSurBoite('o', tape[0])
      const coins = await page.evaluate((b) => {
        const c = window.__encre.camera
        const m = 4 / c.zoom
        return [[b.wx0 - m, b.wy0 - m], [b.wx1 + m, b.wy0 - m], [b.wx1 + m, b.wy1 + m], [b.wx0 - m, b.wy1 + m]].map(([x, y]) => [c.worldToScreenX(x, y), c.worldToScreenY(x, y)])
      }, tape[0])
      const t = await choisirOutil(page, 'selection')
      const lasso = contour(coins, 10)
      const geneL = await obstacle(page, lasso)
      if (t !== 'lasso' || geneL !== null) throw new Error(`lasso impossible : outil ${t}, obstacle ${geneL}, coins ${JSON.stringify(coins.map((c) => c.map(Math.round)))}`)
      await geste(cdp, lasso, { type: 'pen' })
      await frame(page, 4)
      const sel = await api('document.selection')
      const selIds = sel?.ok ? sel.sortie.ids : []
      j.cas('E · un lasso autour du « o » d’un mot tapé ne prend QUE le « o »', `[${tape[0]?.id}] (sur ${tape.length} aplats)`, JSON.stringify(selIds), tape.length === 2 && selIds.length === 1 && selIds[0] === tape[0].id)
      // Le GLISSER de la sélection, au doigt : du centre du « o » vers la
      // GAUCHE (du papier libre ; vers la droite, il recouvrirait le B).
      const cO = [(coins[0][0] + coins[2][0]) / 2, (coins[0][1] + coins[2][1]) / 2]
      const DX = -150
      const glisse = segment(cO[0], cO[1], cO[0] + DX, cO[1], 14, 0.5)
      if ((await obstacle(page, glisse)) !== null) throw new Error('glisser masqué')
      await geste(cdp, glisse, { type: 'pen' })
      await apresFondu(page)
      await page.keyboard.press('Escape')
      await apresFondu(page)
      const apresGl = await capture(page, 'texte-plein-glisse')
      const boiteO = await page.evaluate((id) => { const s = window.__encre.strokes[id]; return { wx0: s.wx0, wy0: s.wy0, wx1: s.wx1, wy1: s.wy1 } }, tape[0].id)
      const boiteB = await page.evaluate((id) => window.__encre.strokes[id].wx0, tape[1].id)
      const sApres = await sondeSurBoite('o', boiteO)
      const vAv = lire(avantGl, sAvant, coulT, papier)
      const vAp = lire(apresGl, sApres, coulT, papier)
      // L'ancienne place de l'encre du « o » : du papier, désormais.
      const ancienne = sAvant.encre.map((p) => pixel(apresGl, p.x, p.y).join(','))
      j.cas('E · glissé à la main : le « o » arrive PLEIN et PERCÉ, sa place d’avant est vide, le B n’a pas bougé',
        'avant et après : encre ≈ couleur, trou ≈ papier · ancienne encre → papier · B immobile',
        { avant: [vAv.encre, vAv.trous], apres: [vAp.encre, vAp.trous], ancienne, dxMonde: +(boiteO.wx0 - tape[0].wx0).toFixed(2), bBouge: +(boiteB - tape[1].wx0).toFixed(3) },
        vAv.encreOk && vAv.trousOk && vAp.encreOk && vAp.trousOk && ancienne.every((c) => ecart(c.split(',').map(Number), papier) <= TOL) &&
          boiteO.wx0 - tape[0].wx0 < -100 && boiteB === tape[1].wx0)

      /* ── déplacement, rotation, échelle, recoloration (façade, par le nom) ── */
      const encreTotale = (img) => {
        let n = 0
        for (let y = 0; y < img.h; y += 1) for (let x = 0; x < img.w; x += 1) if (ecart(pixel(img, x, y), rgb(ROUGE)) <= TOL) n++
        return n
      }
      const aire0 = encreTotale(await capture(page))
      const mv = await api('objets.modifier', { nom: 'mot', deplacer: { dx: 60, dy: 40 } })
      await apresFondu(page)
      const vMv = await lireMot(await capture(page))
      j.cas('E · déplacé de (60, 40) : toujours plein et percé, à sa nouvelle place', 'ok · encre · trous', { ok: mv.ok, ...vMv }, mv.ok && vMv.encreOk && vMv.trousOk)
      const rot = await api('objets.modifier', { nom: 'mot', rotation: 90 })
      await apresFondu(page)
      const imgRot = await capture(page, 'texte-plein-rotation')
      const aireRot = encreTotale(imgRot)
      j.cas('E · tourné de 90° : la surface encrée est conservée (±4 %)', `≈ ${aire0} px`, { ok: rot.ok, aire: aireRot }, rot.ok && Math.abs(aireRot - aire0) / aire0 <= 0.04)
      await api('objets.modifier', { nom: 'mot', rotation: -90 })
      await apresFondu(page)
      const ech = await api('objets.modifier', { nom: 'mot', echelle: { k: 1.5 } })
      await apresFondu(page)
      const imgEch = await capture(page, 'texte-plein-echelle')
      const aireEch = encreTotale(imgEch)
      const vEch = await lireMot(imgEch)
      j.cas('E · mis à l’échelle ×1,5 : surface ×2,25 (±5 %), toujours percé', `≈ ${Math.round(aire0 * 2.25)} px`,
        { ok: ech.ok, aire: aireEch, ...vEch }, ech.ok && Math.abs(aireEch / aire0 - 2.25) <= 0.11 && vEch.trousOk && vEch.encreOk)
      const VERT = '#1e8449'
      const rec = await api('objets.modifier', { nom: 'mot', couleur: VERT })
      await apresFondu(page)
      const vCol = await lireMot(await capture(page), rgb(VERT))
      j.cas('E · recoloré : la nouvelle couleur remplit les lettres, les trous restent du papier', 'encre ≈ #1e8449 · trous ≈ papier', { ok: rec.ok, ...vCol }, rec.ok && vCol.encreOk && vCol.trousOk)

      /* ── gomme au passage (mode Trait) à travers le « o » ; gomme pixel dans le B ── */
      const bsG = await page.evaluate((l) => l.map((id) => { const s = window.__encre.strokes[id]; return { id, wx0: s.wx0, wy0: s.wy0, wx1: s.wx1, wy1: s.wy1 } }), ids)
      bsG.sort((a, b) => a.wx0 - b.wx0)
      await choisirOutil(page, 'gomme')
      const modePixel = await page.evaluate(() => window.__encre.tools.eraserMode)
      // Gomme PIXEL : un passage horizontal à mi-hauteur du B.
      const segB = await page.evaluate((b) => {
        const c = window.__encre.camera
        const y = (b.wy0 + b.wy1) / 2
        const xa = b.wx0 - 20 / c.zoom, xb = b.wx1 + 20 / c.zoom
        return [[c.worldToScreenX(xa, y), c.worldToScreenY(xa, y)], [c.worldToScreenX(xb, y), c.worldToScreenY(xb, y)]]
      }, bsG[1])
      const ptsB = segment(segB[0][0], segB[0][1], segB[1][0], segB[1][1], 24, 0.8)
      if ((await obstacle(page, ptsB)) !== null) throw new Error('gomme bloquée')
      const avantG = await capture(page)
      await geste(cdp, ptsB, { type: 'pen' })
      await apresFondu(page)
      const apresG = await capture(page, 'texte-plein-gomme-pixel')
      const surLigne = (img) => {
        let n = 0
        const y = Math.round(segB[0][1])
        for (let x = Math.round(segB[0][0]); x <= segB[1][0]; x++) if (ecart(pixel(img, x, y), rgb(VERT)) <= TOL) n++
        return n
      }
      const vivantB = await page.evaluate((id) => !window.__encre.strokes[id].deleted, bsG[1].id)
      j.cas(`E · gomme ${modePixel} à travers le B : l’encre est mordue sur son passage, l’aplat reste`, 'pixels verts sur la ligne : avant > 0, après 0 · aplat vivant',
        { mode: modePixel, avant: surLigne(avantG), apres: surLigne(apresG), vivant: vivantB }, surLigne(avantG) > 0 && surLigne(apresG) === 0 && vivantB)
      /* ── gomme au passage (mode « Trait ») à travers le B TAPÉ : l'aplat part
       *    entier, ⌘Z le rend ── */
      const modeTrait = await gommeAuTrait(page)
      const bT = await page.evaluate((id) => { const s = window.__encre.strokes[id]; return { wx0: s.wx0, wy0: s.wy0, wx1: s.wx1, wy1: s.wy1 } }, tape[1].id)
      const sB = await sondeSurBoite('B', bT)
      const segT = await page.evaluate((b) => {
        const c = window.__encre.camera
        const y = b.wy0 + (b.wy1 - b.wy0) * 0.25
        const xa = b.wx0 - 15 / c.zoom, xb = b.wx1 + 15 / c.zoom
        return [[c.worldToScreenX(xa, y), c.worldToScreenY(xa, y)], [c.worldToScreenX(xb, y), c.worldToScreenY(xb, y)]]
      }, bT)
      const ptsT = segment(segT[0][0], segT[0][1], segT[1][0], segT[1][1], 24, 0.8)
      if ((await obstacle(page, ptsT)) !== null) throw new Error('gomme au trait bloquée')
      await geste(cdp, ptsT, { type: 'pen' })
      await apresFondu(page)
      const gT = lire(await capture(page), sB, coulT, papier)
      const mortB = await page.evaluate((id) => window.__encre.strokes[id].deleted, tape[1].id)
      await page.keyboard.press('Meta+z')
      await apresFondu(page)
      const gZ = lire(await capture(page), sB, coulT, papier)
      const vivantZ = await page.evaluate((id) => !window.__encre.strokes[id].deleted, tape[1].id)
      j.cas(`E · gomme « ${modeTrait} » à travers le B tapé : il part ENTIER (écran : papier), ⌘Z le rend plein et percé`,
        'effacé · encre → papier · après ⌘Z : vivant, encre ≈ couleur, trous ≈ papier',
        { mode: modeTrait, efface: mortB, apresGomme: gT.encre, apresZ: [gZ.encre, gZ.trous], vivantZ },
        mortB === true && gT.encre.every((c) => ecart(c.split(',').map(Number), papier) <= TOL) && vivantZ && gZ.encreOk && gZ.trousOk)
      j.cas('E · zéro erreur page', 'aucune', erreurs.length === 0 ? 'aucune' : erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
}
