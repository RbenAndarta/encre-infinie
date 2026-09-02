/**
 * BANC — AUCUNE LOUPE ORPHELINE après avoir quitté une pose profonde.
 *
 * Bug de Reda (2026-09-02, « quand je me déplace entre repères, des fois ça ne
 * fonctionne pas et la couleur de fond a changé sur DALIA ONE ») : la purge de
 * `refreshVisible` parcourait `mounted` pendant que `retirerLoupe` y faisait un
 * `splice` — l'élément SUIVANT était sauté, gardait sa loupe et son mesh, et
 * n'était plus jamais ni posé ni retiré : de l'encre figée plein écran à
 * l'échelle de l'étage quitté (rouge, blanc, noir selon le trait sauté).
 *
 * Recette : trois traits qui se croisent au centre → plongée au centre (les
 * trois prennent une loupe) → sortie en UNE frame (zoom rendu + pan loin) : la
 * purge doit rendre les trois loupes dans la même passe. Sur l'arbre nu, une
 * loupe sur deux survit avec son mesh (orpheline) et son encre reste à l'écran.
 */
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

function segment(x0, y0, x1, y1, n = 24) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0.9])
  }
  return pts
}

await jouer('BANC — aucune loupe orpheline après un saut hors d’une pose profonde', async (j) => {
  // LES DEUX MOTEURS : chunké (défaut) et `?legacy=1` — en legacy, le remontage
  // d'une loupe rendue pose un mesh individuel, et c'est un second chemin vers
  // l'orphelin (réserve de la garde du 02/09, `retirerLoupe(s, true)`).
  for (const moteur of ['chunké', 'legacy']) {
  const cas = j.cas.bind(j)
  j.cas = (nom, ...reste) => cas(`[${moteur}] ${nom}`, ...reste)
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: moteur === 'legacy' ? '?seed=0&legacy=1' : '?seed=0' })
  try {
    await choisirOutil(page, 'pinceau')
    // trois traits qui passent tous par le centre (640, 400)
    await geste(cdp, segment(200, 400, 1080, 400), { type: 'pen' })
    await geste(cdp, segment(640, 80, 640, 720), { type: 'pen' })
    await geste(cdp, segment(300, 120, 980, 680), { type: 'pen' })
    await frame(page, 4)

    const lire = () => page.evaluate(() => {
      const E = window.__encre
      const a = E.reancrage()
      // LE TAMPON PRÉSENTÉ, pas une extraction de la scène (qui n'a pas de fond
      // en chemin direct) : on rend puis on lit le pixel du centre au GL.
      const gl = E.app.canvas.getContext('webgl2') || E.app.canvas.getContext('webgl')
      E.app.render()
      const px = new Uint8Array(4)
      gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      return {
        zoom: E.camera.zoom, actifs: a.actifs, orphelins: a.orphelins,
        // sonde absente (arbre d'avant) : borne inférieure honnête — plus de
        // meshes posés que d'entrées dans `mounted`, c'est au moins un orphelin
        orphelinsMesh: a.orphelinsMesh ?? Math.max(0, E.strokes.filter((s) => s.mesh !== null && !s.deleted).length - E.state().mounted),
        mounted: E.state().mounted,
        loupesAvecMesh: E.strokes.filter((s) => s.loupe && s.mesh !== null).length,
        centre: [px[0], px[1], px[2]],
      }
    })

    /* ── plongée au centre : les trois traits prennent une loupe ── */
    await page.evaluate(async () => {
      const E = window.__encre
      for (let k = 0; k < 12; k++) {
        E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 10)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      }
      await new Promise((r) => setTimeout(r, 300))
    })
    await frame(page, 3)
    const fond = await lire()
    j.cas('prémisse · au fond de la plongée, au moins DEUX loupes actives (sinon la purge n’a rien à sauter)',
      'actifs ≥ 2 · zoom ≥ 1e10',
      `actifs ${fond.actifs} · zoom ${fond.zoom.toExponential(2)} · mounted ${fond.mounted}`,
      fond.actifs >= 2 && fond.zoom >= 1e10)
    j.cas('contre-preuve · au fond, l’invariant tient déjà (0 orphelin) — « il y aurait un orphelin » doit tomber',
      'orphelins > 0', `orphelins ${fond.orphelins}`, fond.orphelins > 0, { contrePreuve: true })

    /* ── dézoom PROGRESSIF, traits à l'écran : les loupes sont RENDUES puis
       REMONTÉES (`retirerLoupe(s, true)`) — en legacy, le remontage pose un
       mesh individuel qui doit être réinscrit dans `mounted` ── */
    await page.evaluate(async () => {
      const E = window.__encre
      for (let k = 0; k < 12; k++) {
        E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 0.1)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      }
      await new Promise((r) => setTimeout(r, 300))
    })
    await frame(page, 6)
    const remonte = await lire()
    j.cas('après un dézoom progressif (traits toujours à l’écran), les loupes sont rendues ET aucun mesh individuel orphelin',
      'actifs 0 · orphelins 0 · orphelinsMesh 0 · centre encré',
      `actifs ${remonte.actifs} · orphelins ${remonte.orphelins} · orphelinsMesh ${remonte.orphelinsMesh} · mounted ${remonte.mounted} · rgb(${remonte.centre.join(',')})`,
      remonte.actifs === 0 && remonte.orphelins === 0 && remonte.orphelinsMesh === 0 && Math.max(...remonte.centre.map((v, i) => Math.abs(v - [247, 245, 240][i]))) > 40)
    // on replonge pour que la sortie en une frame trouve des loupes à rendre
    await page.evaluate(async () => {
      const E = window.__encre
      for (let k = 0; k < 12; k++) {
        E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 10)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      }
      await new Promise((r) => setTimeout(r, 300))
    })
    await frame(page, 3)

    /* ── sortie en UNE frame : zoom rendu, puis pan loin des traits ── */
    await page.evaluate(async () => {
      const E = window.__encre
      E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 1 / E.camera.zoom)
      E.camera.panDirect(-20000, -20000)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    })
    await frame(page, 6)
    const loin = await lire()
    j.cas('après la sortie, AUCUNE loupe orpheline (mesh posé mais hors de `mounted`)',
      'orphelins 0 · loupes avec mesh 0',
      `orphelins ${loin.orphelins} · loupes avec mesh ${loin.loupesAvecMesh} · actifs ${loin.actifs} · mounted ${loin.mounted}`,
      loin.orphelins === 0 && loin.loupesAvecMesh === 0)
    j.cas('aucun MESH INDIVIDUEL orphelin non plus (toutes causes, loupe rendue puis remontée comprise)',
      'orphelinsMesh 0', `orphelinsMesh ${loin.orphelinsMesh}`, loin.orphelinsMesh === 0)
    j.cas('toutes les loupes sont RENDUES (les traits sont hors écran)',
      'actifs 0', `actifs ${loin.actifs}`, loin.actifs === 0)
    // LE RENDU PRIME SUR LE TEXTE : loin des traits, le centre de l'écran est
    // le papier — une loupe orpheline y laisserait son encre figée.
    const papier = [247, 245, 240]
    const dPapier = Math.max(...loin.centre.map((v, i) => Math.abs(v - papier[i])))
    j.cas('à l’écran, loin de l’encre, le centre est le PAPIER (aucune encre figée)',
      `≈ rgb(${papier.join(',')})`, `rgb(${loin.centre.join(',')}) · Δmax ${dPapier}`, dPapier <= 6)
    j.cas('contre-preuve · loin de l’encre, « le centre serait encré » doit tomber (c’est ce que l’orphelin faisait)',
      'centre ≠ papier', `Δmax ${dPapier}`, dPapier > 40, { contrePreuve: true })

    /* ── retour au centre : les traits réapparaissent par le chemin normal ── */
    await page.evaluate(async () => {
      const E = window.__encre
      E.camera.panDirect(20000, 20000)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    })
    await frame(page, 6)
    const retour = await lire()
    j.cas('au retour, les traits sont là (centre encré) et toujours 0 orphelin',
      'centre ≠ papier · orphelins 0',
      `rgb(${retour.centre.join(',')}) · orphelins ${retour.orphelins}`,
      Math.max(...retour.centre.map((v, i) => Math.abs(v - papier[i]))) > 40 && retour.orphelins === 0 && retour.orphelinsMesh === 0)

    j.cas('page saine', '0 erreur JS remontée', String(erreurs.length), erreurs.length === 0)
  } finally {
    await fermer()
    j.cas = cas
  }
  }
})
