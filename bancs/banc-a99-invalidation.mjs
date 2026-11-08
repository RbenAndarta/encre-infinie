/**
 * banc:a99-invalidation — A99 a1 : une invalidation de tuiles ne touche que les
 * tuiles de SON nœud.
 *
 * Avant a1, les 33 appels de `tiles.invalidate` passaient la bbox d'un objet
 * (unités de SON nœud, ×2³² par étage) à la grille de la RACINE : un trait posé
 * dans un étage faisait tomber des tuiles racine SANS RAPPORT — celles dont la
 * grille recoupait ses coordonnées de nœud lues comme des coordonnées de racine —
 * et abandonnait la cuisson en cours (n°50, constat A99).
 *
 *  P.  PRÉMISSE : à la racine, 3 600 aplats autour de (3 800, 0) — `farMode`, les
 *      tuiles cuisent et restent en cache ; on plonge dans un étage, les tuiles
 *      racine y sont toujours (cache LRU).
 *  N.  Un aplat posé dans l'étage à (3 800, 0) EN UNITÉS DU NŒUD : l'appel compte
 *      (+1 invalidation) mais aucune tuile n'est RETIRÉE.
 *  I.  L'INSTRUMENT : un aplat posé à la RACINE au même endroit RETIRE des tuiles.
 *  CP. `a99Sabotage({ndIgnore})` — l'avant-a1, la bbox lue comme de la racine :
 *      l'oracle de N doit tomber, par des tuiles RETIRÉES.
 *
 * ⚠️ RETIRÉES, PAS « EN BAISSE » (rejeu d'intégration du lead, 08/11) : la cuisson
 * CONTINUE en fond entre deux relevés, et le compte en cache monte pendant qu'une
 * invalidation en retire — un oracle sur le compte seul rougissait sans retrait
 * (40 → 43) et faisait « tomber » la contre-preuve en HAUSSE (40 → 41). Les
 * retirées se lisent par le bilan : Δcuissons (tuiles ajoutées au cache) −
 * Δen cache. Juste ici parce que rien d'autre ne retire ni ne remplace en place
 * pendant la mesure : pas d'image (recuisson douce), moins de 128 tuiles
 * (éviction LRU). Et on attend la STABILITÉ de la cuisson avant chaque « avant ».
 *
 * `A99_MODE=legacy` : `?legacy=1`. Jamais 5173 ni 4180.
 */
import { frame, jouer, ouvrir } from './harnais.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE)) {
  console.error('banc:a99-invalidation — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const mode = process.env.A99_MODE === 'legacy' ? '&legacy=1' : ''

/** Les compteurs du cache de tuiles : en cache (tous nœuds), racine, cuissons. */
const releve = (page) => page.evaluate(() => {
  const t = window.__encre.tuiles()
  return { enCache: t.enCache[0] + t.enCache[1], racine: t.enCache[0], cuissons: t.cuissons, cuissonsRacine: t.cuissonsRacine ?? t.cuissons, invalidations: t.invalidations, abandons: t.jobsAbandonnes }
})
/** Attend que la cuisson se taise : `cuissons` immobile sur 15 frames (≤ 6 s). */
async function cuissonStable(page) {
  let r = await releve(page)
  for (let essai = 0; essai < 40; essai++) {
    await frame(page, 15)
    const r2 = await releve(page)
    if (r2.cuissons === r.cuissons && r2.enCache === r.enCache) return { stable: true, ...r2 }
    r = r2
  }
  return { stable: false, ...r }
}
/** Les tuiles RACINE retirées entre deux relevés : ajoutées à la racine
 * (Δcuissons racine) − Δen cache racine. Depuis a2 des tuiles d'ÉTAGE cuisent
 * aussi — et un aplat posé dans l'étage retire, À BON DROIT, celles de SON nœud :
 * l'oracle ne parle que de la racine. */
const retirees = (av, ap) => ap.cuissonsRacine - av.cuissonsRacine - (ap.racine - av.racine)

await jouer(`banc:a99-invalidation — une invalidation ne touche que les tuiles de son nœud (${process.env.A99_MODE ?? 'direct'})`, async (j) => {
  for (const cp of [false, true]) {
    const { page, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H, query: '?seed=1' + mode })
    try {
      await frame(page, 6)
      // P — la racine DENSE autour de (3 800, 0)
      await page.evaluate(() => window.__encre.teleporter(0, 3800, 0, 1.164))
      await frame(page, 6)
      const poses = await page.evaluate(() => {
        let ok = 0
        for (let k = 0; k < 3600; k++) {
          const x = (k % 60) * 1.6 - 48
          const y = Math.floor(k / 60) * 1.6 - 48
          if (window.__encre.poserAplat({ anneaux: [x, y, x + 1.4, y, x + 1.4, y + 1.4, x, y + 1.4], couleur: '#2a9d3a', ici: true }).ok) ok++
        }
        return ok
      })
      for (let i = 0; i < 40; i++) await frame(page, 2)
      await dodo(600) // les fondus d'apparition : des ms RÉELLES (n°47)
      await frame(page, 10)
      const racine = await page.evaluate(() => ({ t: window.__encre.tuiles(), far: window.__encre.voisinsMontes().farMode }))
      // plonger dans un étage, un peu à côté (l'ancre de l'étage n'est pas la vue racine)
      await page.evaluate(() => window.__encre.teleporter(0, 3456.789, 123.25, 5e9))
      await frame(page, 10)
      const nd = await page.evaluate(() => window.__encre.camera.node)
      await page.evaluate((n) => window.__encre.teleporter(n, 3800, 0, 1.164), nd)
      await frame(page, 10)
      const avant = await cuissonStable(page)
      const tag = cp ? ' (sous la CP « ndIgnore »)' : ''
      j.cas(`prémisse · P${tag} : la racine dense a des tuiles, toujours en cache depuis l'étage`,
        '3 600 posés · farMode · tuiles racine > 0 avant et après la plongée',
        { poses, farRacine: racine.far, enCacheRacine: racine.t.enCache, nd, avant },
        poses === 3600 && racine.far === true && racine.t.enCache[0] > 0 && nd > 0 && avant.racine > 0)
      if (cp) await page.evaluate(() => window.__encre.a99Sabotage({ ndIgnore: true }))
      try {
        // N — un aplat dans l'ÉTAGE, à (3 800, 0) en unités du nœud
        const r = await page.evaluate(() => window.__encre.poserAplat({ anneaux: [0, 0, 1, 0, 1, 1, 0, 1], couleur: '#ff00ff', ici: true }))
        await frame(page, 4)
        const apres = await releve(page)
        const ret = retirees(avant, apres)
        const oracle = apres.invalidations === avant.invalidations + 1 && ret === 0
        const mesure = { pose: r, stableAvant: avant.stable, retirees: ret, invalidations: `${avant.invalidations} → ${apres.invalidations}`, enCache: `${avant.enCache} → ${apres.enCache}`, cuissons: `${avant.cuissons} → ${apres.cuissons}`, racine: `${avant.racine} → ${apres.racine}`, cuissonsRacine: `${avant.cuissonsRacine} → ${apres.cuissonsRacine}`, abandons: `${avant.abandons} → ${apres.abandons}` }
        if (!cp) {
          j.cas('N · un aplat posé dans l’ÉTAGE invalide (+1 appel) sans RETIRER aucune tuile RACINE',
            '+1 invalidation · 0 tuile RACINE retirée (Δcuissons racine − Δen cache racine)', mesure, r.ok === true && oracle)
        } else {
          // ne « tombe » que par des tuiles RETIRÉES (garde du lead) — jamais par un
          // compte qui varie : l'appel a bien eu lieu, et au moins une tuile est partie
          j.cas('CP · N : la bbox lue comme de la racine (l’avant-a1) — l’oracle « aucune tuile retirée » doit tomber, par des tuiles RETIRÉES',
            '0 tuile retirée', mesure, !(apres.invalidations === avant.invalidations + 1 && ret > 0), { contrePreuve: true })
        }
      } finally {
        if (cp) await page.evaluate(() => window.__encre.a99Sabotage({}))
      }
      if (!cp) {
        // I — l'INSTRUMENT : une bbox RACINE au même endroit fait tomber des tuiles
        const av = await cuissonStable(page)
        const r2 = await page.evaluate(() => window.__encre.poserAplat({ anneaux: [0, 0, 1, 0, 1, 1, 0, 1], ox: 3800, oy: 0, drawZoom: 1, couleur: '#ff00ff' }))
        await frame(page, 4)
        const ap = await releve(page)
        const ret2 = retirees(av, ap)
        j.cas('I · l’instrument : un aplat posé à la RACINE au même endroit RETIRE des tuiles',
          '≥ 1 tuile retirée', { pose: r2, stableAvant: av.stable, retirees: ret2, enCache: `${av.enCache} → ${ap.enCache}`, cuissons: `${av.cuissons} → ${ap.cuissons}` }, r2.ok === true && ret2 > 0)
      }
    } finally {
      await fermer()
    }
  }
})
