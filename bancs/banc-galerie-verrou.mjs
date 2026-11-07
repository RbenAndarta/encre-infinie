/**
 * A93 — « lockedStrokes n'est jamais vidé par viderDocument » : un trait à épaisseur
 * verrouillée du document A se remonte-t-il dans le document B après une bascule de
 * Galerie ? Navigateur neuf, SANS ?seed (persistance et Galerie vivantes, IndexedDB
 * éphémère). Lu sur le DOCUMENT de B (vivants), sur la scène (meshes montés, sonde
 * mounted) et sur l'ÉCRAN (pixels d'encre aux places de A) — les trois, parce que
 * le soupçon est justement un écart entre le document et le rendu (n°48).
 * Témoin : la même bascule avec un trait NON verrouillé (doit rester vide).
 */
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, reglerTaille, verrouEpaisseur } from './pilote.mjs'
process.env.ENCRE_HEADED = '0'
const dodo = async (page, ms = 500) => { await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms); await frame(page, 6) }
/** Pixels d'encre à l'écran sur la bande du trait (y ± 20, x 300..900), contre le papier. */
async function encreEcran(page, y) {
  const png = await page.screenshot({ clip: { x: 300, y: y - 20, width: 600, height: 40 } })
  const b64 = png.toString('base64')
  return page.evaluate(async ([b64, papierHex]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
    const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext('2d'); g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, img.width, img.height).data
    const v = parseInt(papierHex.slice(1), 16), p = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
    let n = 0
    for (let i = 0; i < d.length; i += 4) if (Math.max(Math.abs(d[i] - p[0]), Math.abs(d[i + 1] - p[1]), Math.abs(d[i + 2] - p[2])) > 60) n++
    return n
  }, [b64, await page.evaluate(() => window.__encre.stack.background.color)])
}
const etat = (page) => page.evaluate(() => {
  const E = window.__encre
  const v = E.strokes.filter((s) => !s.deleted)
  return { doc: E.galerie().courant, vivants: v.length, verrouilles: v.filter((s) => s.thicknessLocked).length, mounted: E.mounted() }
})
await jouer('A93 — un trait verrouillé de A remonte-t-il dans B après une bascule de Galerie ?', async (j) => {
  for (const verrou of [true, false]) {
    const quoi = verrou ? 'trait VERROUILLÉ' : 'TÉMOIN trait non verrouillé'
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: process.env.ENCRE_URL, query: '' })
    try {
      await frame(page, 4)
      await choisirOutil(page, 'pinceau'); await reglerTaille(page, 32)
      const v = await verrouEpaisseur(page, verrou)
      await geste(cdp, segment(320, 300, 880, 300, 40, 0.6), { type: 'pen' })
      await dodo(page, 700)
      const a = await etat(page)
      const encreA = await encreEcran(page, 300)
      j.cas(`prémisse · ${quoi} · A porte le trait, visible`, `1 vivant, verrouillé ${verrou}, encre > 1000 px`,
        JSON.stringify({ ...a, verrouBouton: v, encreA }), a.vivants === 1 && a.verrouilles === (verrou ? 1 : 0) && encreA > 1000)
      await page.evaluate(() => window.__encre.flushEcritures())
      await page.evaluate(() => window.__encre.galerieOps.nouveau())
      await dodo(page, 1200)
      // Un petit pan aller-retour : refreshVisible repasse sur ses listes.
      await page.evaluate(() => { window.__encre.camera.panBy(30, 0); window.__encre.camera.dirty = true })
      await dodo(page, 300)
      await page.evaluate(() => { window.__encre.camera.panBy(-30, 0); window.__encre.camera.dirty = true })
      await dodo(page, 800)
      const b = await etat(page)
      const encreB = await encreEcran(page, 300)
      j.cas(`${quoi} · B, document neuf : rien de A n'y est monté ni visible`, 'doc ≠ A, 0 vivant, 0 mesh monté, 0 px d’encre',
        JSON.stringify({ ...b, encreB }), b.doc !== a.doc && b.vivants === 0 && b.mounted === 0 && encreB === 0)
      // Retour dans A : le trait y est UNE fois.
      await page.evaluate((id) => window.__encre.galerieOps.ouvrir(id), a.doc)
      await dodo(page, 1200)
      const a2 = await etat(page)
      const encreA2 = await encreEcran(page, 300)
      j.cas(`${quoi} · retour dans A : le trait, une fois`, `1 vivant, encre ≈ ${encreA}`, JSON.stringify({ ...a2, encreA2 }),
        a2.vivants === 1 && Math.abs(encreA2 - encreA) <= 20)
      j.cas(`${quoi} · aucune erreur de page`, '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally { await fermer() }
  }
})
