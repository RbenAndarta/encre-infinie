/**
 * banc:mur-f64 — BANC-TÉMOIN du mur f64 de la loupe (enquête enq2, 2026-08-22).
 *
 * ⚠️ ROUGE DE RÉFÉRENCE : sur 66a8039 (et sur tout arbre où le mur existe), les
 * cas 2 et 3 sont KO — C'EST LE BUG, mesuré et voulu visible. Ils passeront au
 * VERT après la tranche corrective, sans réécrire ce fichier : les attendus
 * sont les attendus SAINS (« l'encre survit au zoom », « la sonde voit »).
 *
 * LE MÉCANISME (trouvé in-situ par le lead, reproduit ici) : pour un trait à
 * drawZoom ≪ 1, la tessellation de loupe soustrait en f64 des grandeurs en px
 * de DESSIN d'ordre |coord| (`buildProfile`, tessellate.ts:1237 :
 * `rawX[i] = p.point[0]! − ax`) : les résidus sont quantifiés sur
 * ulp(|coord|) ≈ 2^-47 pour l'ordre 50. Quand la fenêtre de clip
 * (demi-côté 8·W/zoomₐ px de dessin) passe sous ~l'ulp/2, les sommets
 * s'écrasent (quad d'aire nulle) : l'encre disparaît, le papier fait surface —
 * pendant que `precisionEcran()` (qui ne mesure que l'ANCRE et l'ÉTENDUE,
 * jamais l'aire) reste à ~7e-4 px. Casse mesurée : zoomₐ ≈ 3,3e18 pour
 * coord = 50 (fenêtre ≈ 0,4 ulp), loi ∝ drawZoom/coord.
 *
 * Usage : ENCRE_URL=http://localhost:<port> node banc-mur-f64.mjs
 * (worktree avec serveur vite ; jeton de mesure pris par l'appelant)
 */

import { frame, geste, jouer, ouvrir } from './harnais.mjs'

const W = 1200
const H = 800
const DZ = 1e-9        // drawZoom du trait de test
const COORD = 50       // px de dessin entre l'origine du trait et le point regardé
const ZOOM_SAIN = 4.8e7   // zoomₐ 4,8e16 — 70× sous la casse mesurée (3,3e18)
const ZOOM_CASSE = 5e9    // zoomₐ 5e18 — 1,5× au-dessus de la casse mesurée

const teleporter = async (page, x, y, z) => {
  await page.evaluate(([a, b, c]) => {
    const cam = window.__encre.camera
    cam.stopGlide()
    cam.tx = a; cam.ty = b; cam.tzoom = c
    cam.x = a; cam.y = b; cam.zoom = c
    cam.dirty = true
  }, [x, y, z])
  await frame(page, 12)
}

const segH = (x0, x1, y, n = 30) => {
  const out = []
  for (let i = 0; i <= n; i++) out.push([x0 + ((x1 - x0) * i) / n, y, 0.9])
  return out
}

/** L'aire bbox de la géométrie du mesh + le pixel du centre à l'export. */
const MESURE = async (page, id) => {
  const geo = await page.evaluate((id) => {
    const s = window.__encre.strokes[id]
    if (!s || !s.mesh) return { mesh: false }
    const pos = s.mesh.geometry?.positions
    if (!pos || pos.length < 4) return { mesh: true, sommets: 0, aire: 0 }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (let i = 0; i < pos.length; i += 2) {
      if (pos[i] < x0) x0 = pos[i]
      if (pos[i] > x1) x1 = pos[i]
      if (pos[i + 1] < y0) y0 = pos[i + 1]
      if (pos[i + 1] > y1) y1 = pos[i + 1]
    }
    return { mesh: true, sommets: pos.length / 2, aire: (x1 - x0) * (y1 - y0), loupe: !!s.loupe }
  }, id)
  const px = await page.evaluate(async () => {
    // l'export remonte la caméra (dette B14) : l'appelant re-téléporte après.
    const b = await window.__encre.exporter({ cadre: 'vue', telecharger: false })
    if (!b.ok) return { erreur: b.refus }
    const t = window.__encre.exportTaille()
    const p = window.__encre.exportPixel(Math.round(t.w / 2), Math.round(t.h / 2))
    if (p === null) return { erreur: 'pixel null' }
    const lum = 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]
    return { rgb: p.slice(0, 3), lum, encre: lum < 128 }
  })
  const sonde = await page.evaluate(() => {
    const r = window.__encre.reancrage()
    /**
     * ⚠️ **CETTE CLEF S'APPELLE `loupes` ET NE COMPTE PAS QUE DES LOUPES** — le
     * nom est CONSERVÉ délibérément, la réserve est ici (T-B27b).
     *
     * `reancrage().actifs` vaut `ancresLoupe.size`, qui compte les loupes ET
     * les arêtes exactes. Aux deux paliers de ce banc (zoomₐ 4,8e16 et 5e18,
     * soit 171× et 17 764× au-dessus du seuil d'arête), le trait est ancré
     * **EN ARÊTE** : la ligne de mesure annonce donc « 1 loupe(s) » pour ZÉRO
     * loupe. C'est le défaut d'homogénéité que T-B27b a corrigé au HUD (n°50
     * sur un NOM), présent ici aussi.
     *
     * POURQUOI NE PAS LE RENOMMER : ce banc est le **rouge de référence
     * PERMANENT** du mur f64, et son sha de sortie (`8524e5d4`) sert de témoin
     * de non-régression bit-identique à toutes les tranches du chantier.
     * Renommer déplacerait cette référence pour une raison d'étiquette, et
     * obligerait chaque comparaison future avec les archives à porter
     * l'exception. Un commentaire, lui, ne change pas la sortie : le prochain
     * lecteur n'est pas trompé et l'archive reste comparable.
     * ⚠️ Ne PAS lire ce champ comme un compte de loupes. Depuis T-B27b, le
     * partage se lit sur `reancrage().aretes`, ou sur les deux ratios du HUD.
     */
    return { erreurPx: r.precision.erreurPx, loupes: r.actifs, vus: r.precision.vus }
  })
  return { geo, px, sonde }
}

await jouer('banc:mur-f64 — témoin du mur (ROUGE attendu tant que le mur existe)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H })
  try {
    // compagnon (butée levée à 4,7e19 comme un document multi-échelles réel)
    await teleporter(page, 9000, 0, 4.7e8)
    await geste(cdp, segH(560, 640, 400, 10), { type: 'pen' })
    await frame(page, 8)
    // le trait de test, né à drawZoom 1e-9
    await teleporter(page, 0, 0, DZ)
    await geste(cdp, segH(480, 1120, 400), { type: 'pen' })
    await frame(page, 20)
    await page.evaluate(() => new Promise((r) => setTimeout(r, 350)))
    const info = await page.evaluate(() => {
      const v = window.__encre.strokes.filter((s) => !s.deleted)
      const t = v[v.length - 1]
      return { id: t.id, dz: t.drawZoom, ox: t.originX, oy: t.originY }
    })
    j.cas('prémisse — drawZoom du trait', '≈1e-9', info.dz.toExponential(2),
      Math.abs(Math.log10(info.dz / DZ)) < 0.1)
    /**
     * ⚠️ LA POSITION DU PALIER SE RE-DÉRIVE DU MONDE À CHAQUE SAUT (leçon
     * n°46), jamais d'une coordonnée mémorisée : les paliers de ce banc
     * franchissent le seuil du rite de rebasage (|x|·zoom ≥ 1e12), qui décale
     * TOUT le monde racine — un `xM` calculé avant le rite envoyait le saut
     * suivant dans un désert (`vus = 0`), et le « papier » mesuré au palier
     * cassé était celui d'un endroit VIDE, sur l'arbre sain comme sur le
     * cassé (l'instrument qui ne voit plus son sujet, n°126 — v1 du banc,
     * erratum tranche A). La PRÉMISSE `vus ≥ 1` ci-dessous est la garde.
     */
    const posDe = async (id, dz) => {
      const o = await page.evaluate(
        (i) => ({ ox: window.__encre.strokes[i].originX, oy: window.__encre.strokes[i].originY }),
        id,
      )
      return { x: o.ox + COORD / dz, y: o.oy }
    }

    // ── palier SAIN (70× sous la casse) : l'instrument voit l'encre ──
    const pSain = await posDe(info.id, info.dz)
    await teleporter(page, pSain.x, pSain.y, ZOOM_SAIN)
    const sain = await MESURE(page, info.id)
    j.cas('prémisse — la vue du palier sain PÈSE le trait (vus ≥ 1)',
      'vus ≥ 1', `vus ${sain.sonde.vus}`, sain.sonde.vus >= 1)
    j.cas('palier sain ×4,8e7 (zoomₐ 4,8e16) — géométrie vivante',
      'aire > 0, mesh loupe', `aire ${sain.geo.aire?.toExponential(1)} · ${sain.geo.sommets} sommets`,
      sain.geo.mesh === true && sain.geo.aire > 0)
    j.cas('palier sain — le centre de la vue est de l\'ENCRE',
      'pixel sombre', JSON.stringify(sain.px.rgb ?? sain.px.erreur), sain.px.encre === true)
    // CONTRE-PREUVE (doit tomber) : « l'aire est nulle au palier sain »
    j.cas('contre-preuve — aire nulle au palier sain', 'doit tomber',
      `aire ${sain.geo.aire?.toExponential(1)}`, sain.geo.aire === 0, { contrePreuve: true })

    // ── palier CASSÉ (1,5× au-dessus de la casse mesurée 3,3e18) ──
    const pCasse = await posDe(info.id, info.dz)
    await teleporter(page, pCasse.x, pCasse.y, ZOOM_CASSE)
    const casse = await MESURE(page, info.id)
    j.cas('prémisse — la vue du palier cassé PÈSE le trait (vus ≥ 1)',
      'vus ≥ 1', `vus ${casse.sonde.vus}`, casse.sonde.vus >= 1)
    // LE ROUGE DE RÉFÉRENCE n°1 : l'encre doit survivre — elle ne survit pas.
    j.cas('×5e9 (zoomₐ 5e18) — L\'ENCRE SURVIT AU ZOOM (le mur, s\'il est KO)',
      'aire > 0 ET pixel du centre sombre',
      `aire ${casse.geo.aire?.toExponential(1)} · ${casse.geo.sommets} sommets · pixel ${JSON.stringify(casse.px.rgb ?? casse.px.erreur)}`,
      casse.geo.aire > 0 && casse.px.encre === true)
    // LE ROUGE DE RÉFÉRENCE n°2 : la sonde du moteur doit VOIR la casse.
    const sondeVoit = casse.geo.aire > 0 || casse.sonde.erreurPx > 1
    j.cas('×5e9 — la sonde du moteur VOIT la casse (pire écart > 1 px si l\'aire est nulle)',
      'erreurPx > 1 px quand la géométrie est morte',
      `aire ${casse.geo.aire?.toExponential(1)} · erreurPx ${casse.sonde.erreurPx.toExponential(1)} · ${casse.sonde.loupes} loupe(s)`,
      sondeVoit)

    // ── LA SPÉCIFICITÉ AU drawZoom MINUSCULE (le « sabotage-vert » du lead) :
    // le MÊME montage à drawZoom 1, poussé à ×9e14 (zoomₐ 9e14), garde sa
    // géométrie et son encre : le mur n'existe que pour l'encre du dézoom
    // profond. Marge réelle de ce témoin : avec l'ancre re-ancrée près de la
    // vue, le `coord` effectif est l'ordre des points du trait (10²-10³ px de
    // dessin — il s'étend sur ~640), soit un mur à 1,7e17-1,7e18 par la loi
    // 1,7e20/coord : ~2,3-3,3 décades de marge (le « 4,5 décades sous
    // ~3,4e19 » d'une première version supposait coord ~5 — corrigé, garde
    // banc de la tranche A ; le TITRE du cas garde l'ancien chiffre pour que
    // la sortie reste comparable au bit aux références archivées). Ce cas est
    // VERT sur tout arbre — c'est lui qui prouve que le rouge n'accuse pas le
    // zoom en général, mais bien le facteur drawZoom.
    await teleporter(page, 50000, 0, 1)
    await geste(cdp, segH(480, 1120, 400), { type: 'pen' })
    await frame(page, 20)
    await page.evaluate(() => new Promise((r) => setTimeout(r, 350)))
    const t1 = await page.evaluate(() => {
      const v = window.__encre.strokes.filter((s) => !s.deleted)
      const t = v[v.length - 1]
      return { id: t.id, dz: t.drawZoom, ox: t.originX, oy: t.originY }
    })
    await teleporter(page, t1.ox + COORD / t1.dz, t1.oy, 9e14)
    const temoin = await MESURE(page, t1.id)
    j.cas('témoin drawZoom 1 à ×9e14 (zoomₐ 9e14, 4,5 décades sous SON mur) — l\'encre tient',
      'aire > 0 ET pixel sombre (le mur est spécifique au drawZoom ≪ 1)',
      `drawZoom ${t1.dz.toExponential(1)} · aire ${temoin.geo.aire?.toExponential(1)} · pixel ${JSON.stringify(temoin.px.rgb ?? temoin.px.erreur)}`,
      temoin.geo.aire > 0 && temoin.px.encre === true)

    if (erreurs.length) j.note(`erreurs de page : ${erreurs.join(' | ')}`)
    j.note('ROUGE = le mur existe (66a8039 et tout arbre non corrigé) ; VERT = la tranche corrective a rendu l\'uni exact.')
  } finally { await fermer() }
})
