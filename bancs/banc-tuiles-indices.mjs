/**
 * BANC DES INDICES DE TUILE NON COMPTABLES — l'onglet ne GÈLE pas en vol loin
 * de l'origine (garde de `TileField.update`, trouvée avec A90).
 *
 * LE DÉFAUT : `TileField.update` parcourt la grille de la vue par `tx++`. Au-delà
 * de 2⁵², `tx + 1 === tx` : la boucle ne finit jamais, l'onglet est gelé (pile
 * capturée au débogueur : `update` de tiles.ts sous le ticker). Le rite de
 * rebasage tient d'ordinaire |x|·zoom sous 10¹² (indices ≤ ~4·10⁹) — mais un VOL
 * le refuse en route (« envol »). Il suffit donc d'un vol de racine vers une vue
 * à la fois LOIN de l'origine et zoomée : indices ~ |x|·zoom / 256.
 *
 * LE MONTAGE (sans aucun nœud, sans A90) : un repère de racine posé à
 * l'origine, ×10⁷ ; le rite FORCÉ par la sonde (`rebaser(1,5)` : caméra à
 * 1,5·10¹² — le repère suit le rite, il est désormais à −1,5·10¹²) ; puis le
 * clic du repère. Le vol finit à |x| = 1,5·10¹² et ×10⁷ : 1,5·10¹⁹ / 256 ≈
 * 6·10¹⁶ > 2⁵². ORACLE : la page RÉPOND tout au long du vol (chaque lecture en
 * moins de 4 s) et le vol ARRIVE (inactif, zoom ≈ celui du repère).
 *
 * CONTRE-PREUVE : le même scénario sur le TÉMOIN sans la garde
 * (`ENCRE_URL_TEMOIN`) doit geler — mesuré sur 57d1804 : lecture en délai à
 * ×1,7·10⁵, vol jamais arrivé. Pas de sabotage dans le moteur : c'est un gel,
 * le témoin suffit à le montrer. Sans témoin, la contre-preuve est déclarée
 * NON JOUÉE.
 *
 * ⚠️ `?seed=1` : persistance coupée. Un gel ne doit pas bloquer le banc : chaque
 * lecture et la fermeture ont un délai, et le processus sort de lui-même.
 * Usage : ENCRE_URL=http://localhost:PORT [ENCRE_URL_TEMOIN=http://localhost:PORT2] node bancs/banc-tuiles-indices.mjs
 */

import { frame, jouer, ouvrir } from './harnais.mjs'

const Z_REPERE = 1e7
const delai = (p, ms, nom) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`DÉLAI (${ms} ms) : ${nom}`)), ms))])

/** Le scénario sur un serveur : prémisse, gel éventuel, dernier relevé. */
async function scenario(base) {
  const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1280, h: 800, ...(base ? { base } : {}) })
  try {
    await page.evaluate((z) => {
      const c = window.__encre.camera
      c.stopGlide()
      c.zoomAtDirect(640, 400, z / c.tzoom)
    }, Z_REPERE)
    await page.evaluate(() => new Promise((r) => setTimeout(r, 400)))
    await frame(page, 6)
    const rep = await page.evaluate(() => {
      const r = window.__encre.reperesOps.ajouter('loin')
      return r === null ? null : { id: r.id, nd: r.nd ?? 0, x: r.x, zoom: r.zoom }
    })
    await page.evaluate(() => window.__encre.teleporter(0, 0, 0, 1))
    await page.evaluate(() => new Promise((r) => setTimeout(r, 300)))
    const rb = await page.evaluate(() => window.__encre.rebaser(1.5))
    // Les repères APRÈS le rite, tels que la sonde les rend (`rebaser`).
    const repApres = rb.reperes.find((q) => q.id === rep?.id) ?? null
    const premisse = {
      ok: rep !== null && rep.nd === 0 && rb.rebase === true && repApres !== null && Math.abs(repApres.x) >= 1e12,
      texte: `repère ${JSON.stringify(rep)} · rite ${rb.rebase} (${rb.raison}) · repère après ${JSON.stringify(repApres)}`,
    }
    if (!premisse.ok) return { premisse, gel: null, releves: [], fin: null, erreurs }
    await page.evaluate((id) => window.__encre.reperesOps.aller(id), rep.id)
    const releves = []
    let gel = null
    for (let i = 0; i < 14; i++) {
      try {
        releves.push(
          await delai(
            page.evaluate(() => {
              const X = window.__encre
              const e = X.etageCam()
              return { zoom: e.zoomTotal, x: X.camera.x, vol: typeof X.vol === 'function' ? X.vol().actif : null }
            }),
            4000,
            `lecture ${i}`,
          ),
        )
      } catch (err) {
        gel = err.message
        break
      }
      await new Promise((r) => setTimeout(r, 500))
    }
    return { premisse, gel, releves, fin: releves[releves.length - 1] ?? null, erreurs }
  } finally {
    await delai(fermer(), 10000, 'fermeture').catch(() => {})
  }
}

const repond = (r) => r.gel === null
const arrive = (r) => r.gel === null && r.fin !== null && r.fin.vol === false && r.fin.zoom >= Z_REPERE / 2 && r.fin.zoom <= Z_REPERE * 2
const fmtR = (r) => (r.gel === null ? `${r.releves.length} lectures · fin ${JSON.stringify(r.fin)}` : `${r.gel} après ${r.releves.length} lecture(s) — dernière ${JSON.stringify(r.fin)}`)

await jouer('BANC DES INDICES DE TUILE (garde de TileField.update)', async (j) => {
  const r = await scenario(null)
  const premisse = j.cas(
    'prémisse · repère de racine à ×10⁷, rite forcé : le repère est désormais à ~1,5·10¹² de l’origine',
    'repère posé (nd 0) ; rite vrai ; |x du repère| ≥ 10¹² après le rite',
    r.premisse.texte,
    r.premisse.ok,
  )
  if (premisse) {
    j.cas('la page RÉPOND pendant tout le vol (aucune lecture ne dépasse 4 s)', '14 lectures en ≤ 4 s chacune', fmtR(r), repond(r))
    j.cas('le vol ARRIVE : inactif, au zoom du repère (à ×2 près)', `vol inactif ; zoom dans [${Z_REPERE / 2}, ${Z_REPERE * 2}]`, fmtR(r), arrive(r))
  }
  j.cas('aucune erreur de page', '0 pageerror', r.erreurs.length === 0 ? '0' : r.erreurs.slice(0, 3).join(' | '), r.erreurs.length === 0)
  const temoin = process.env.ENCRE_URL_TEMOIN
  if (!temoin) j.nonJoue('contre-preuve · témoin sans la garde', 'ENCRE_URL_TEMOIN absent')
  else {
    const t = await scenario(temoin)
    j.cas('prémisse · témoin · même montage', 'prémisse tenue', t.premisse.texte, t.premisse.ok)
    j.cas('contre-preuve · TÉMOIN sans la garde : la page doit GELER en vol', 'page qui répond (doit tomber)', fmtR(t), repond(t), { contrePreuve: true })
  }
})
process.exit(process.exitCode ?? 0)
