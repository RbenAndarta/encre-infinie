/**
 * BANC TÉMOIN DU TRAIT DOUX (moteur de brosses, D1) — AUCUN TRAIT EXISTANT NE
 * CHANGE (spec § 3.6) : le corpus rendu par l'arbre et par le témoin (HEAD
 * d'avant la tranche), identique AU PIXEL.
 *
 * Deux serveurs : `ENCRE_URL` sert l'arbre, `ENCRE_TEMOIN_URL` le témoin (un
 * export de HEAD, `git archive`). Chaque scène est jouée à l'identique des deux
 * côtés, on attend la CONVERGENCE (montage différé, recuisson, tuiles — trois
 * empreintes identiques de suite), puis on compare l'empreinte du TAMPON
 * PRÉSENTÉ (rendu puis `readPixels`, même tâche). Une différence, même d'un
 * octet, est un rouge (leçon n°76) ; le banc compte alors les pixels.
 *
 * Scènes : `?seed=100000` (vue d'ouverture, zoom ×6 au centre, dézoom lointain),
 * `?seed=8000` dézoomé (tuiles), le document de Reda du corpus
 * (`docs/archives-campagnes/chantier-mur-f64/sauvegarde-reda-2026-08-22-0437.encre`)
 * importé, une séance au ruban (stylo, surligneur translucide par-dessus,
 * gomme pixel) jouée par CDP, `?seed=3000&legacy=1` (tout en meshes individuels :
 * `layoutStroke`, dont D1 a extrait la pose dans `placerMeshTrait`), et des
 * traits à épaisseur VERROUILLÉE (meshes aussi) repris après un zoom ×3.
 *
 * CONTRE-PREUVE : la même comparaison entre deux scènes qui diffèrent d'un seul
 * trait doit tomber.
 *
 *     ENCRE_URL=http://localhost:5231/ ENCRE_TEMOIN_URL=http://localhost:5232/ npm run banc:couverture-temoin
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, verrouEpaisseur } from './pilote.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const ARBRE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const TEMOIN = process.env.ENCRE_TEMOIN_URL
const W = 1200
const H = 800
const CORPUS = join(RACINE, 'docs/archives-campagnes/chantier-mur-f64/sauvegarde-reda-2026-08-22-0437.encre')

/** Empreinte du tampon présenté (FNV-1a 32 bits sur les octets), rendue dans la même tâche. */
async function empreinte(page) {
  return page.evaluate(() => {
    const E = window.__encre
    const gl = E.gl
    E.app.render()
    const w = gl.drawingBufferWidth
    const h = gl.drawingBufferHeight
    const px = new Uint8Array(w * h * 4)
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
    let hsh = 0x811c9dc5
    for (let i = 0; i < px.length; i++) {
      hsh ^= px[i]
      hsh = Math.imul(hsh, 0x01000193)
    }
    return `${w}x${h}:${(hsh >>> 0).toString(16)}`
  })
}

/** Attend trois empreintes identiques de suite (montage, recuisson, tuiles convergés). */
async function converger(page, maxEssais = 80) {
  let prec = null
  let stables = 0
  for (let k = 0; k < maxEssais; k++) {
    await frame(page, 4)
    await page.waitForTimeout(120)
    const e = await empreinte(page)
    stables = e === prec ? stables + 1 : 0
    prec = e
    if (stables >= 2) return { empreinte: e, essais: k + 1 }
  }
  return { empreinte: prec, essais: maxEssais, instable: true }
}

async function pixelsDifferents(pageA, pageB) {
  const lire = (p) => p.evaluate(() => {
    const E = window.__encre
    const gl = E.gl
    E.app.render()
    const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
    gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px)
    return Array.from(px)
  })
  const a = await lire(pageA)
  const b = await lire(pageB)
  let n = 0
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++
  return n
}

/** Une scène jouée par `jouerScene(page)` dans les deux serveurs, comparée. */
async function comparer(j, nom, query, jouerScene) {
  const A = await ouvrir({ base: ARBRE, query, w: W, h: H })
  const B = await ouvrir({ base: TEMOIN, query, w: W, h: H })
  try {
    await jouerScene(A.page, A.cdp)
    await jouerScene(B.page, B.cdp)
    const ea = await converger(A.page)
    const eb = await converger(B.page)
    const egal = ea.empreinte === eb.empreinte && !ea.instable && !eb.instable
    const diff = egal ? 0 : await pixelsDifferents(A.page, B.page)
    j.cas(`${nom} · arbre ≡ témoin au pixel`, 'empreintes égales', { arbre: ea, temoin: eb, pxDifferents: diff }, egal)
    j.cas(`${nom} · aucune erreur de page`, '[] []', [A.erreurs, B.erreurs], A.erreurs.length === 0 && B.erreurs.length === 0)
    return { A, B }
  } finally {
    await A.fermer()
    await B.fermer()
  }
}

await jouer('BANC TÉMOIN DU TRAIT DOUX — le corpus existant identique au pixel', async (j) => {
  if (!TEMOIN) {
    j.nonJoue('tout le banc', 'ENCRE_TEMOIN_URL absent : servir un export de HEAD (git archive) sur un second port')
    return
  }
  const pose = (x, y, zoom) => async (page) => {
    await page.evaluate(({ x, y, zoom }) => window.__encre.teleporter(0, x, y, zoom), { x, y, zoom })
  }
  const origine = async (page) => page.evaluate(() => ({ x: window.__encre.camera.x, y: window.__encre.camera.y }))

  await comparer(j, 'seed 100000 · vue d’ouverture', '?seed=100000', async () => {})
  await comparer(j, 'seed 100000 · ×6 au centre', '?seed=100000', async (page) => {
    const o = await origine(page)
    await pose(o.x, o.y, 6)(page)
  })
  await comparer(j, 'seed 100000 · dézoom lointain (tuiles)', '?seed=100000', async (page) => {
    const o = await origine(page)
    await pose(o.x, o.y, 0.02)(page)
  })
  await comparer(j, 'seed 8000 · dézoom (tuiles)', '?seed=8000', async (page) => {
    const o = await origine(page)
    await pose(o.x, o.y, 0.05)(page)
  })
  const b64 = readFileSync(CORPUS).toString('base64')
  await comparer(j, 'corpus · document de Reda (.encre) importé', '?seed=0', async (page) => {
    const r = await page.evaluate((b) => window.__encre.encreImporter(b), b64)
    if (!r || r.ok !== true) throw new Error(`import refusé : ${JSON.stringify(r).slice(0, 200)}`)
  })
  const seance = async (page, cdp) => {
    await choisirOutil(page, 'stylo')
    await geste(cdp, segment(250, 300, 950, 360, 40, 0.7), { type: 'pen' })
    await choisirOutil(page, 'surligneur')
    await geste(cdp, segment(300, 250, 900, 480, 40, 0.6), { type: 'pen' })
    await geste(cdp, segment(300, 480, 900, 250, 40, 0.6), { type: 'pen' })
    await choisirOutil(page, 'gomme')
    await geste(cdp, segment(600, 200, 620, 560, 30, 0.8), { type: 'pen' })
    await frame(page, 4)
  }
  await comparer(j, 'séance au ruban (stylo, surligneur, gomme)', '?seed=0', seance)
  await comparer(j, 'legacy · seed 3000 · vue d’ouverture', '?seed=3000&legacy=1', async () => {})
  await comparer(j, 'legacy · seed 3000 · ×4 au centre', '?seed=3000&legacy=1', async (page) => {
    const o = await origine(page)
    await pose(o.x, o.y, 4)(page)
  })
  await comparer(j, 'épaisseur verrouillée · deux traits puis zoom ×3', '?seed=0', async (page, cdp) => {
    await choisirOutil(page, 'pinceau')
    await verrouEpaisseur(page, true)
    await geste(cdp, segment(300, 300, 900, 380, 40, 0.7), { type: 'pen' })
    await geste(cdp, segment(300, 500, 900, 420, 40, 0.5), { type: 'pen' })
    await verrouEpaisseur(page, false)
    const o = await origine(page)
    await pose(o.x, o.y, 3)(page)
  })

  // CONTRE-PREUVE : la même séance, plus UN trait doux côté arbre seulement.
  {
    // `labo=1` : l'Aérographe n'est dans la bibliothèque qu'avec le drapeau expérimental.
    const A = await ouvrir({ base: ARBRE, query: '?seed=0&labo=1', w: W, h: H })
    const B = await ouvrir({ base: TEMOIN, query: '?seed=0', w: W, h: H })
    try {
      await seance(A.page, A.cdp)
      await choisirOutil(A.page, 'aerographe')
      await geste(A.cdp, segment(300, 600, 900, 620, 30, 0.6), { type: 'pen' })
      await seance(B.page, B.cdp)
      const ea = await converger(A.page)
      const eb = await converger(B.page)
      j.cas('contre-preuve · un trait doux de plus se voit', 'empreintes égales', { arbre: ea.empreinte, temoin: eb.empreinte }, ea.empreinte === eb.empreinte, { contrePreuve: true })
    } finally {
      await A.fermer()
      await B.fermer()
    }
  }
})
