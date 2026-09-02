/**
 * BANC A3 — le rite de rebasage décale les ancres de loupe ET leur fenêtre de clip.
 *
 * Dette A3 (docs/dettes-zoom-phase2.md) : `a.x/a.y` étaient décalés par le rite,
 * les quatre bornes `a.fx0/fy0/fx1/fy1` (la fenêtre RANGÉE, en unités du nœud —
 * la racine pour un trait de racine) ne l'étaient pas. Après un rebasage,
 * `fenetreCouvre` comparait une vue en nouvelles coordonnées à une fenêtre en
 * anciennes : re-tessellation pour rien (mesuré : retessFenetre 0→4 au palier
 * du rebasage), ou — l'autre sens — couverture affirmée à tort et encre manquante.
 *
 * Le fait à asserter est simple : une fenêtre posée CONTIENT son ancre. Sur
 * l'arbre nu, après le rite, l'ancre a bougé de dx et la fenêtre non.
 *
 *   ENCRE_URL=http://localhost:5174 npm run banc:a3
 */
import { ouvrir, geste, segment, frame, jouer } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const W = 1280, H = 800, CX = W / 2, CY = H / 2

await jouer('BANC A3 — la fenêtre de clip d’une loupe suit le rite de rebasage', async (j) => {
  const s = await ouvrir({ query: '?seed=1', w: W, h: H })
  const { page, cdp } = s
  try {
    // L'ENCRE À 10⁶ DU MONDE : c'est elle qui rend le rite atteignable SANS quitter
    // la loupe — à zoom 10⁶ sur cette encre, |centre| × zoom = 10¹² pile.
    await page.evaluate(() => { const c = window.__encre.camera; c.tx = 1e6; c.ty = 0; c.x = 1e6; c.y = 0; c.dirty = true })
    await frame(page, 4)
    await choisirOutil(page, 'pinceau')
    await geste(cdp, segment(CX - 200, CY, CX + 200, CY, 30, 0.8))
    await frame(page, 3)
    const zoomer = async (f, n) => { for (let i = 0; i < n; i++) { await page.evaluate(([x, y, k]) => window.__encre.camera.zoomAtDirect(x, y, k), [CX + 150, CY, f]); await frame(page, 3) } }
    await zoomer(10, 5) // ×1e5 → produit 1e11, SOUS le seuil
    await zoomer(3, 2) // ×9e5 → 9e11, toujours sous
    await frame(page, 20)
    const cam0 = await page.evaluate(() => window.__encre.etageCam())
    j.cas('prémisse · sous le seuil de rebasage, loupe montée', 'produit < 1e12', `produit ${cam0.produitRebase.toExponential(2)} · zoom ${cam0.zoomTotal.toExponential(1)}`, cam0.produitRebase < cam0.seuilRebase)
    const r0 = await page.evaluate(() => window.__encre.reancrage())
    const racine0 = r0.fenetres.filter((f) => f.nd === 0 && !f.arete && f.fx0 <= f.fx1)
    j.cas('prémisse · au moins une loupe de RACINE avec une fenêtre POSÉE', '≥ 1', `${racine0.length} (actifs ${r0.actifs}, arête ${r0.aretes})`, racine0.length >= 1)
    const contient = (f) => f.fx0 <= f.x && f.x <= f.fx1 && f.fy0 <= f.y && f.y <= f.fy1
    j.cas('prémisse · avant le rite, chaque fenêtre contient son ancre', 'toutes', `${racine0.filter(contient).length}/${racine0.length}`, racine0.every(contient))

    // Un cran de plus : le produit franchit 10¹², le rite se joue, la loupe reste à l'écran.
    const retess0 = r0.retessFenetre
    await zoomer(1.12, 1) // ×1,12 : reste dans l'hystérésis de LOD de la loupe (aucune re-tessellation de LOD), produit 1,008e12
    await frame(page, 12)
    const cam1 = await page.evaluate(() => window.__encre.etageCam())
    j.cas('le rite a eu lieu (le produit est retombé, la caméra est proche de la nouvelle origine)', 'produit ≪ 1e12', `produit ${cam1.produitRebase.toExponential(2)} · refus ${cam1.rebaseRefuse}`, cam1.produitRebase < 1e11)
    const r1 = await page.evaluate(() => window.__encre.reancrage())
    const racine1 = r1.fenetres.filter((f) => f.nd === 0 && !f.arete && f.fx0 <= f.fx1)
    j.cas('prémisse · la loupe est ENCORE montée après le rite', '≥ 1', `${racine1.length}`, racine1.length >= 1)
    const bouge = racine1.length > 0 && racine0.length > 0 && Math.abs(racine1[0].x - racine0[0].x) > 1e5
    j.cas('contre-preuve · les ancres n’ont PAS bougé au rite', 'doit tomber : |Δx| < 1e5', `Δx ≈ ${racine1[0] && racine0[0] ? (racine1[0].x - racine0[0].x).toExponential(2) : '?'}`, !bouge, { contrePreuve: true })
    // LA MESURE DE LA DETTE : sur l'arbre nu la fenêtre n'est pas décalée, donc
    // `fenetreCouvre` rend faux et la loupe est RE-TESSELLÉE pour rien (compteur
    // `retessFenetre`) — puis re-posée, ce qui rend la fenêtre à nouveau
    // cohérente : le test de contenance seul ne voit que le résultat réparé.
    j.note(`compteurs · retess LOD ${r0.retess} → ${r1.retess} · retessFenetre ${retess0} → ${r1.retessFenetre} · poses ${r0.poses} → ${r1.poses}`)
    // (Le compteur de LOD, lui, bouge à chaque cran de zoom quel que soit le rite :
    // ce n'est pas un oracle d'A3 — noté, pas asserté.)
    j.cas('A3 · le rite ne force AUCUNE re-tessellation de fenêtre (la fenêtre a suivi l’ancre)', 'retessFenetre inchangé', `${retess0} → ${r1.retessFenetre}`, r1.retessFenetre === retess0)
    j.cas('A3 · après le rite, chaque fenêtre de RACINE contient encore son ancre (décalée du même dx)', 'toutes',
      `${racine1.filter(contient).length}/${racine1.length}` + (racine1[0] ? ` · x ${racine1[0].x.toExponential(2)} fenêtre [${racine1[0].fx0.toExponential(2)}, ${racine1[0].fx1.toExponential(2)}]` : ''),
      racine1.length > 0 && racine1.every(contient))
    j.cas('aucune erreur de page', 0, s.erreurs.length, s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
})
