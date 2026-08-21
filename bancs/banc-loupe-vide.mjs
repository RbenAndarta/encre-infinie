/**
 * BANC DE LA LOUPE VIDE — « une loupe qui ne pose rien n'a pas d'étendue
 * d'écran » (zoom ∞, phase 2, T2b-2/T3, dette D5).
 *
 * Quatre sites rendent le verdict « le clip au visible n'a rien laissé »
 * (`poserLoupe`, `mountStroke`, `recalerLoupe`, `retessVisible`) et un seul
 * remettait `etendue` à 0. Or `etendueEcran` lit `etendue` de PRÉFÉRENCE à la
 * bbox — c'est tout l'objet du constat n°23 : sous loupe, c'est la géométrie
 * ÉMISE qui fait foi, pas la boîte du trait. Une étendue périmée fait donc
 * publier par `precisionEcran()` l'étendue d'un mesh qui n'existe plus, ce qui
 * est l'indicateur menteur de la n°43 retourné vers le pessimisme.
 *
 * ─────────────────────────────── L'ORACLE ───────────────────────────────
 *
 * On construit l'état que la garde de la T3 avait construit à la main : un trait
 * en **V** dont la BBOX couvre le centre de l'écran pendant que son ENCRE passe
 * à côté. Zoom profond au centre → le quadtree rend le trait visible (il range
 * par bbox), la loupe se pose, et le clip ne rend AUCUN triangle. Le trait ne
 * pose alors rien à l'écran, et l'étendue publiée doit le dire.
 *
 * Grandeur assertée : `reancrage().precision.pireEtendue`, en px ÉCRAN. Elle
 * doit rester de l'ordre de l'écran (aucune géométrie posée) et non de l'ordre
 * de la bbox × zoom, qui vaut ici 10¹³.
 *
 * ⚠️ LA GARDE DE PRÉMISSE (n°101) EST UN CAS À PART ENTIÈRE, et elle a déjà
 * servi : la première version de ce banc lisait `precision.*` sans avoir sali la
 * caméra. Ces compteurs sont relevés PAR `refreshVisible`, qui ne tourne que sur
 * une caméra sale — le banc lisait donc une passe qui n'avait jamais eu lieu
 * (`vus 0 · pireEtendue 0`), et sa contre-preuve PASSAIT des deux côtés. Le
 * `panDirect` du cas 1 est ce correctif, et son chiffre (`vus 2`) est ce qui
 * prouve que l'instrument regarde encore son sujet.
 */

import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

/** Le V : deux branches qui partent du haut et s'écartent — le centre de
 * l'écran est DANS la bbox et HORS de l'encre. */
function brancheV(x0, y0, x1, y1, n = 20) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0.9])
  }
  return pts
}

/** Plafond de l'oracle : la diagonale de la fenêtre, arrondie large. Aucune
 * géométrie n'étant posée, l'étendue publiée ne peut pas dépasser l'écran. */
const PLAFOND = 2000

await jouer('BANC — une loupe VIDE n’a pas d’étendue d’écran (zoom ∞, T2b-2/T3)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=0' })
  try {
    await choisirOutil(page, 'pinceau')
    // Sommet en haut au centre, branches vers les deux coins du bas : la bbox
    // couvre (600, 400), l'encre n'y passe pas (les branches y sont à ~250 px).
    await geste(cdp, brancheV(600, 60, 80, 760), { type: 'pen' })
    await geste(cdp, brancheV(600, 60, 1120, 760), { type: 'pen' })
    await frame(page, 4)

    /* ── prémisse 1 : au zoom ordinaire, l'instrument voit quelque chose ── */
    await page.evaluate(() => window.__encre.camera.panDirect(2, 0))
    await frame(page, 3)
    const base = await page.evaluate(() => {
      const a = window.__encre.reancrage()
      return {
        etendue: a.precision.pireEtendue,
        actifs: a.actifs,
        vus: a.precision.vus,
        traits: window.__encre.strokes.filter((s) => !s.deleted).length,
      }
    })
    j.cas('prémisse · deux traits, et l’instrument les mesure',
      '2 traits · pireEtendue > 100 px · 0 loupe',
      `${base.traits} traits · pireEtendue ${base.etendue.toFixed(1)} px · ${base.actifs} loupe(s) · vus ${base.vus}`,
      base.traits === 2 && base.etendue > 100 && base.actifs === 0)

    /* ── plongée au centre du V ── */
    const fond = await page.evaluate(async () => {
      const E = window.__encre
      for (let k = 0; k < 12; k++) {
        E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 10)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      }
      await new Promise((r) => setTimeout(r, 300))
      const a = E.reancrage()
      return {
        zoom: E.camera.zoom,
        actifs: a.actifs,
        triangles: a.triangles,
        vides: a.vides,
        etendue: a.precision.pireEtendue,
        pireA: a.precision.pireA,
        source: a.precision.source,
        vus: a.precision.vus,
      }
    })

    /* ── prémisse 2 (la garde n°101) : l'état visé est bien atteint ── */
    j.cas('prémisse · l’état « loupe posée, clip vide » est ATTEINT',
      '≥ 1 loupe active et 0 triangle tenu — sinon le banc ne regarde pas son sujet',
      `zoom ${fond.zoom.toExponential(1)} · ${fond.actifs} loupe(s) · ${fond.triangles} triangle(s) · vides ${fond.vides} · vus ${fond.vus}`,
      fond.actifs >= 1 && fond.triangles === 0)

    /* ── l'oracle ── */
    j.cas('une loupe VIDE ne publie pas l’étendue d’un mesh qui n’existe pas',
      `pireEtendue ≤ ${PLAFOND} px écran (rien n’est posé)`,
      `${fond.etendue.toExponential(3)} px · source « ${fond.source} » · pireA ${fond.pireA.toExponential(2)}`,
      fond.etendue <= PLAFOND)

    /* ── contre-preuve : l'instrument sait dire non ── */
    j.cas('CP · l’étendue ne peut pas être nulle AU ZOOM ORDINAIRE',
      'pireEtendue ≤ 1 px avant la plongée (ce serait un instrument mort)',
      `${base.etendue.toFixed(1)} px`, base.etendue <= 1, { contrePreuve: true })

    j.cas('aucune erreur de page', '0 pageerror',
      erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
