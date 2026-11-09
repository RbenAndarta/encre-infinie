/**
 * banc:a3-vignette-profonde — A3 : la vignette d'un calque montre son encre DANS LA
 * VUE COURANTE, profondeur comprise.
 *
 * Avant : un calque portant de l'encre dans un champ de NŒUD était SAUTÉ par
 * `updateThumbs` (pas d'union de bbox entre nœuds, n°50) — sa vignette ne se
 * rafraîchissait plus jamais : VIDE si toute son encre était en profondeur, FIGÉE
 * sur la dernière racine sinon.
 *
 *  P.  Un calque NEUF (vignette vide), actif.
 *  1.  ENCRE TOUTE EN PROFONDEUR : un bloc d'aplats posé dans un étage (×5·10⁹) —
 *      la vignette n'est plus vide.
 *  2.  RACINE PUIS PROFONDE : un bloc à la racine (vignette prise), puis un bloc
 *      dans un étage où la racine n'est pas dans la vue — la vignette SUIT la vue
 *      (elle change, et n'est pas vide).
 *  3.  HORS DE TOUTE ENCRE : la caméra, dans l'étage, loin du bloc — la vignette
 *      garde la DERNIÈRE BONNE (inchangée, jamais vide à tort).
 *  4.  LE SYMÉTRIQUE (garde A3, m1) : toute l'encre de nœud du calque 1 COUPÉE
 *      (lasso + ⌘X dans l'étage) — la vignette redevient VIERGE.
 *  CP. `a3Sabotage({ sauterNoeuds })` — l'avant : 1 et 2 doivent tomber.
 *
 * La vignette se lit au PIXEL (le canevas du panneau, `.actif .vignette canvas`),
 * en ms RÉELLES (débit de 400 ms, champ au calme 300 ms). Jamais 5173 ni 4180.
 */
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE)) {
  console.error('banc:a3-vignette-profonde — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const query = '?seed=1' + (process.env.A3_MODE === 'legacy' ? '&legacy=1' : '')

const appeler = (page, nom, entree) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])
async function exiger(page, nom, entree) {
  const r = await appeler(page, nom, entree)
  if (!r.ok) throw new Error(`${nom} : ${JSON.stringify(r.erreur)}`)
  return r.sortie
}
/** La vignette du calque ACTIF : part de pixels opaques et empreinte (FNV des alphas). */
const lireVignette = (page) => page.evaluate(() => {
  const cv = document.querySelector('.actif .vignette canvas')
  if (!cv) return { canvas: false, part: null, sig: null }
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data
  let n = 0
  let tot = 0
  let h = 2166136261
  for (let i = 0; i < d.length; i += 4) {
    tot++
    const a = d[i + 3] > 200 ? 1 : 0
    n += a
    h ^= a + (i << 1)
    h = Math.imul(h, 16777619)
  }
  return { canvas: true, w: cv.width, h: cv.height, part: tot ? +(n / tot).toFixed(3) : null, sig: (h >>> 0).toString(16) }
})
/** Attend que la vignette réponde au prédicat, au plus `ms` RÉELLES. */
async function attendre(page, ok, ms = 8000) {
  const fin = Date.now() + ms
  let v = await lireVignette(page)
  while (Date.now() < fin && !ok(v)) {
    await dodo(300)
    await frame(page, 2)
    v = await lireVignette(page)
  }
  return v
}
/** Un bloc d'aplats (couleur pleine) au centre de la vue, dans le nœud de la caméra ;
 * `cols` colonnes (20 : un CARRÉ ; 40 : un BANDEAU — deux formes que la vignette,
 * cadrée sur le contenu, distingue). */
const bloc = (page, calque, dx = 0, cols = 20) => page.evaluate(([calque, dx, cols]) => {
  let ok = 0
  for (let k = 0; k < 400; k++) {
    const x = dx + (k % cols) * 6 - 60
    const y = Math.floor(k / cols) * 6 - 60
    if (window.__encre.poserAplat({ anneaux: [x, y, x + 5, y, x + 5, y + 5, x, y + 5], couleur: '#1a1a1a', calque, ici: true }).ok) ok++
  }
  return ok
}, [calque, dx, cols])

await jouer(`banc:a3-vignette-profonde — la vignette suit l'encre de la vue courante (${process.env.A3_MODE ?? 'direct'})`, async (j) => {
  // `A3_SANS_CP=1` : le TÉMOIN (un build d'avant, sans le crochet de la contre-preuve)
  for (const cp of process.env.A3_SANS_CP === '1' ? [false] : [false, true]) {
    const { page, cdp, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, query })
    const tag = cp ? ' (sous la CP « sauterNoeuds »)' : ''
    try {
      await frame(page, 6)
      if (cp) await page.evaluate(() => window.__encre.a3Sabotage({ sauterNoeuds: true }))
      // 1 — ENCRE TOUTE EN PROFONDEUR, dans un calque neuf
      const id1 = (await exiger(page, 'calques.creer', { nom: 'Profond' })).id
      await exiger(page, 'calques.modifier', { id: id1, actif: true })
      await frame(page, 4)
      const v0 = await lireVignette(page)
      await page.evaluate(() => window.__encre.teleporter(0, 3456.789, 123.25, 5e9))
      await frame(page, 10)
      const e1 = await page.evaluate(() => window.__encre.etageCam().etage)
      const n1 = await bloc(page, id1)
      await frame(page, 6)
      const v1 = await attendre(page, (v) => v.part !== null && v.part >= 0.05)
      j.cas(`prémisse · 1${tag} : calque neuf à vignette vide, 400 aplats dans l’étage ${e1}`, 'vignette vide · 400 · étage ≥ 1',
        { v0, n1, e1 }, v0.canvas && (v0.part ?? 0) < 0.01 && n1 === 400 && e1 >= 1)
      j.cas(`${cp ? 'CP · ' : ''}1 · encre TOUTE en profondeur : la vignette n’est plus vide`, 'part ≥ 0,05', v1,
        v1.part !== null && v1.part >= 0.05, cp ? { contrePreuve: true } : undefined)
      // 4 — LE SYMÉTRIQUE : l'encre de nœud du calque 1 COUPÉE (lasso + ⌘X) → vierge
      if (!cp) {
        await choisirOutil(page, 'lasso')
        const tour = []
        for (const [ax, ay, bx, by] of [[540, 300, 740, 300], [740, 300, 740, 500], [740, 500, 540, 500], [540, 500, 540, 300]]) {
          for (let t = 0; t < 10; t++) tour.push([ax + ((bx - ax) * t) / 10, ay + ((by - ay) * t) / 10, 0.5])
        }
        tour.push([540, 300, 0.5])
        await geste(cdp, tour, { type: 'pen' })
        await frame(page, 6)
        const sel = await page.evaluate(() => window.encre.appeler('document.selection', {}))
        await page.keyboard.press('Meta+x')
        await frame(page, 6)
        const encre1 = await page.evaluate((lid) => window.__encre.strokes.filter((x) => !x.deleted && x.layerId === lid).length, id1)
        const v4 = await attendre(page, (v) => v.part !== null && v.part < 0.01)
        j.cas('prémisse · 4 : le bloc de l’étage SÉLECTIONNÉ puis coupé (⌘X) — plus aucune encre au calque',
          '400 sélectionnés · 0 au document', { selection: sel?.sortie?.ids?.length ?? sel, encre1 }, (sel?.sortie?.ids?.length ?? 0) === 400 && encre1 === 0)
        j.cas('4 · toute l’encre de nœud coupée : la vignette redevient VIERGE (le symétrique du cas 3)', 'part < 0,01', v4, v4.part !== null && v4.part < 0.01)
      }

      // 2 — RACINE PUIS PROFONDE, dans un second calque neuf
      await page.evaluate(() => window.__encre.teleporter(0, 900, 900, 1))
      await frame(page, 10)
      const id2 = (await exiger(page, 'calques.creer', { nom: 'Racine puis profond' })).id
      await exiger(page, 'calques.modifier', { id: id2, actif: true })
      await frame(page, 4)
      const n2r = await bloc(page, id2, -150) // un bloc à GAUCHE, à la racine
      await frame(page, 6)
      const v2r = await attendre(page, (v) => v.part !== null && v.part >= 0.05)
      // un étage LOIN du bloc racine (la racine n'y est pas dans la vue), un bloc à DROITE
      await page.evaluate(() => window.__encre.teleporter(0, 5000.25, 5000.5, 5e9))
      await frame(page, 10)
      const e2 = await page.evaluate(() => window.__encre.etageCam().etage)
      const n2p = await bloc(page, id2, 150, 40) // un BANDEAU (le bloc racine est un carré)
      await frame(page, 6)
      const v2p = await attendre(page, (v) => v.sig !== v2r.sig && v.part !== null && v.part >= 0.05)
      j.cas(`prémisse · 2${tag} : un bloc racine (vignette prise), puis un bloc dans l’étage ${e2}, loin`, 'vignette racine non vide · 400 + 400 · étage ≥ 1',
        { n2r, v2r, n2p, e2 }, n2r === 400 && v2r.part !== null && v2r.part >= 0.05 && n2p === 400 && e2 >= 1)
      j.cas(`${cp ? 'CP · ' : ''}2 · racine PUIS profonde : la vignette SUIT la vue (elle change, non vide)`, 'empreinte ≠ celle de la racine · part ≥ 0,05',
        { racine: v2r.sig, profonde: v2p.sig, part: v2p.part }, v2p.sig !== v2r.sig && v2p.part !== null && v2p.part >= 0.05, cp ? { contrePreuve: true } : undefined)

      // 3 — HORS DE TOUTE ENCRE : la dernière bonne, jamais vide à tort
      if (!cp) {
        await page.evaluate(() => {
          const E = window.__encre
          E.teleporter(E.camera.node, 90000, 90000, 1.164)
        })
        await frame(page, 10)
        await dodo(1500)
        await frame(page, 4)
        const v3 = await lireVignette(page)
        j.cas('3 · hors de toute encre (même étage, loin) : la vignette garde la DERNIÈRE BONNE', 'empreinte inchangée · part ≥ 0,05',
          { avant: v2p.sig, apres: v3.sig, part: v3.part }, v3.sig === v2p.sig && v3.part !== null && v3.part >= 0.05)
      }
    } finally {
      if (cp) await page.evaluate(() => window.__encre.a3Sabotage({})).catch(() => {})
      await fermer()
    }
  }
})
