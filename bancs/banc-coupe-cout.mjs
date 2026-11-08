/**
 * BANC DU COÛT DE LA RECOUPE AU RELÂCHÉ (coupe exacte, tranche 2-bis, garde : B1-B3).
 *
 * `classerEncreVisible` juge, au relâché du lasso, l'encre VISIBLE de chaque morceau à
 * région que le bord approche. Son coût doit être BORNÉ par la taille du lasso à
 * l'écran — jamais par la longueur du tracé ou des contours en px ÉCRAN, qui croît
 * comme le zoom. Ce banc mesure le relâché (`coutLasso().ms`, et la plus longue tâche
 * déclarée par le navigateur) :
 *  Z  24 morceaux (12 traits coupés par la porte de banc), un lasso qui les traverse,
 *     à ×1, ×10, ×100 et ×10⁶ (au-delà de la loupe : le refus « zoom profond » passe
 *     par le même juge) ;
 *  Q  une LIGNE longue à deux points (le tracé d'une QuickShape : des segments cuits
 *     immenses), fine (Stylo 2 px), en diagonale, coupée, lassée à ×100 ;
 *  G  (garde 2-bis, passe 3, bloquant) un trait de 3 000 points bruts en zigzag serré,
 *     fin, coupé deux fois (un contour en dents de scie de 1 200 sommets, puis un
 *     rectangle), lassé près du bord à ×10 : sa ligne lissée dépasse le plafond de la
 *     grille des segments — le repli LINÉAIRE d'avant (contre-preuve) y passait 1,7 s ;
 *  P  (passe 3, majeur) un contour de recoupe qui LONGE le lasso : 24 morceaux coupés
 *     par un peigne de ~1 200 sommets, puis lassés par le même peigne — chaque
 *     échantillon du juge est voisin du bord du lasso (le `pointInPoly` en O(L) d'avant).
 * Seuils : relâché ≤ `MS_MAX`, aucune longtask ≥ `TACHE_MAX` — du même ordre qu'à ×1 ;
 * G ≤ `G_MS_MAX` ; P est une MESURE bornée par `P_MS_MAX` (le budget du relâché l'arrête).
 * Un relâché qui ne rend pas la main en `GEL_MS` est un GEL (la page est alors fermée).
 * CONTRE-PREUVE : la version d'avant le correctif (échantillonnage du segment ENTIER)
 * doit faire tomber ce banc — jouée au témoin.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT npm run banc:coupe-cout (CC_CAS=GP : ces sections seules)
 */
import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, contour, reglerTaille } from './pilote.mjs'

process.env.ENCRE_HEADED = '0'
if (process.env.ENCRE_URL === undefined) throw new Error('ENCRE_URL requis (un Vite de banc à part, jamais 5173/4180)')
const MS_MAX = 60
const TACHE_MAX = 120
const GEL_MS = 30000
/** Les sections jouées (toutes par défaut). */
const CAS = process.env.CC_CAS ?? 'ZWQGP'
/** G : le relâché d'un trait de 3 000 points coupé deux fois, à ×10 (témoin linéaire : ~1 700 ms). */
const G_MS_MAX = 150
/** P : le peigne qui longe le lasso, budget du relâché épuisé (témoin O(L) : ~850 ms de juge). */
const P_MS_MAX = 600

/** Un geste PIPELINÉ (les événements envoyés sans attendre chaque réponse, dans l'ordre
 * de la session CDP) : un trait de 3 000 points en ~1 s au lieu de ~50 s. Pour poser
 * l'encre seulement — les lassos mesurés passent par `relache`. */
async function gesteRapide(cdp, pts) {
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', modifiers: 0 }
  const tb = Date.now() / 1000
  const e = [cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: pts[0][0], y: pts[0][1], force: 0.6, timestamp: tb })]
  for (let i = 1; i < pts.length; i++) {
    e.push(cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: pts[i][0], y: pts[i][1], force: 0.6, timestamp: tb + i / 240 }))
  }
  e.push(cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: pts.at(-1)[0], y: pts.at(-1)[1], force: 0, timestamp: tb + pts.length / 240 }))
  await Promise.all(e)
}

/** Un zigzag de `n` points sur [x0, x0 + 600] × [y0, y0 + h], `per` points par aller-retour. */
function zigzag(n, x0, y0, h, per) {
  const pts = []
  for (let k = 0; k < n; k++) {
    const ph = (k % per) / (per / 2)
    pts.push([x0 + (600 * k) / (n - 1), y0 + h * (ph <= 1 ? ph : 2 - ph)])
  }
  return pts
}

/** Un PEIGNE de ~1 200 sommets : dents de 3 px, fentes de 3 px profondes de 350 px, côtés
 * verticaux subdivisés (le tracé d'un lasso qui les suit). */
function peigne() {
  const p = [[450, 560], [450, 150]]
  const vert = (x, ya, yb) => { for (let k = 1; k <= 8; k++) p.push([x, ya + ((yb - ya) * k) / 8]) }
  for (let x = 450; x + 6 <= 850; x += 6) {
    p.push([x + 3, 150])
    vert(x + 3, 150, 500)
    p.push([x + 6, 500])
    vert(x + 6, 500, 150)
  }
  p.push([850, 150], [850, 560])
  return p
}

async function observerTaches(page) {
  await page.evaluate(() => {
    window.__lt = []
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration) }).observe({ type: 'longtask' })
  })
}

/** Le relâché d'un lasso, mesuré ; `null` si la page ne rend pas la main (GEL). */
async function relache(page, cdp, L) {
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'lasso')
  await page.evaluate(() => { window.__lt = [] })
  const pts = L.length > 8 ? [...L, L[0]].map(([x, y]) => [x, y, 0.5]) : contour([...L, L[0]], 24)
  // Le chronomètre du GEL part au RELÂCHÉ : le tracé d'un lasso de 1 200 points, envoyé
  // événement par événement, peut prendre plus de 30 s sur une machine chargée.
  await geste(cdp, pts, { type: 'pen', sansRelache: true })
  const fait = relacher(cdp, pts.at(-1)[0], pts.at(-1)[1]).then(() => frame(page, 3)).then(() => true)
  const ok = await Promise.race([fait, new Promise((r) => setTimeout(() => r(false), GEL_MS))])
  if (!ok) return null
  return page.evaluate(() => ({
    ms: +window.__encre.coutLasso().ms.toFixed(1),
    tache: Math.round(Math.max(0, ...window.__lt)),
    candidats: window.__encre.coutLasso().candidats,
    juges: window.__encre.coutLasso().regionsJuges,
    echantillons: window.__encre.coutLasso().regionsEchantillons,
    jugeMs: +(window.__encre.coutLasso().regionsMs ?? 0).toFixed(1),
    tri: (({ horsPortee, aCheval, enfermes, dehorsProches, payants }) => ({ horsPortee, aCheval, enfermes, dehorsProches, payants }))(window.__encre.coutLasso()),
    pris: window.__encre.selectionIds().length,
    attente: window.__encre.decoupeEnAttente().length,
  }))
}

async function page12(zoom) {
  const o = await ouvrir({ query: '?seed=1&coupe=exacte' })
  const { page, cdp } = o
  await frame(page, 4)
  await page.evaluate(() => {
    window.__lt = []
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration) }).observe({ type: 'longtask' })
  })
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 32)
  for (let i = 0; i < 12; i++) await geste(cdp, segment(300, 140 + i * 38, 900, 140 + i * 38, 40, 0.6), { type: 'pen' })
  await page.waitForTimeout(600)
  await frame(page, 4)
  const pieces = await page.evaluate(() => {
    const E = window.__encre
    let n = 0
    for (const s of E.strokes.filter((t) => !t.deleted && t.id !== 0)) {
      const r = E.coupeExacte(s.id, [600, 100, 1000, 100, 1000, 700, 600, 700], false)
      if (r.ok) n += r.ids.length
    }
    return n
  })
  if (zoom !== 1) {
    await page.evaluate((z) => window.__encre.camera.zoomAtDirect(605, 330, z), zoom)
    await page.waitForTimeout(800)
  }
  await frame(page, 6)
  return { ...o, pieces }
}

await jouer('COUPE EXACTE 2-bis — le coût du relâché ne croît pas avec le zoom', async (j) => {
  for (const z of CAS.includes('Z') ? [1, 10, 100, 1e6] : []) {
    const { page, cdp, erreurs, fermer, pieces } = await page12(z)
    try {
      // Le lasso traverse le pied du contour de coupe (x = 600 à ×1), à l'écran.
      const r = await relache(page, cdp, [[450, 110], [750, 110], [750, 600], [450, 600]])
      j.cas(`Z · ×${z} · 24 morceaux, un lasso qui les traverse : relâché borné`, `≤ ${MS_MAX} ms, tâche < ${TACHE_MAX} ms, pas de gel`,
        r === null ? `GEL (> ${GEL_MS / 1000} s)` : JSON.stringify({ pieces, ...r }),
        r !== null && r.ms <= MS_MAX && r.tache < TACHE_MAX)
      j.cas(`Z · ×${z} · aucune erreur de page`, '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
  // W : le PIRE CAS de la garde (passe 2, majeur) — 24 morceaux de chaîne k = 2 dont
  // les contours ont ~1 200 sommets, et un lasso de ~1 200 sommets, à ×1 et à ×10.
  for (const z of CAS.includes('W') ? [1, 10] : []) {
    const o = await ouvrir({ query: '?seed=1&coupe=exacte' })
    const { page, cdp, erreurs, fermer } = o
    try {
      await frame(page, 4)
      await page.evaluate(() => {
        window.__lt = []
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration) }).observe({ type: 'longtask' })
      })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 32)
      for (let i = 0; i < 12; i++) await geste(cdp, segment(300, 140 + i * 38, 900, 140 + i * 38, 40, 0.6), { type: 'pen' })
      await page.waitForTimeout(600)
      await frame(page, 4)
      const pieces = await page.evaluate(() => {
        const E = window.__encre
        // Un contour ondulé de 1 200 sommets autour d'un rectangle (le tracé d'un lasso).
        const onde = (x0, y0, x1, y1, ph) => {
          const p = []
          const N = 300
          const cote = (ax, ay, bx, by, nx, ny) => {
            for (let k = 0; k < N; k++) {
              const u = k / N
              const a = 3 * Math.sin(u * 40 + ph)
              p.push(ax + (bx - ax) * u + nx * a, ay + (by - ay) * u + ny * a)
            }
          }
          cote(x0, y0, x1, y0, 0, -1); cote(x1, y0, x1, y1, 1, 0); cote(x1, y1, x0, y1, 0, 1); cote(x0, y1, x0, y0, -1, 0)
          return p
        }
        let n = 0
        // Six traits, deux coupes chacun : 6 × 4 = 24 morceaux à chaîne de 2.
        for (const s of E.strokes.filter((t) => !t.deleted && t.id !== 0).slice(0, 6)) {
          const r1 = E.coupeExacte(s.id, onde(560, 60, 1100, 760, 0), false)
          if (!r1.ok) continue
          for (const id of r1.ids) {
            const r2 = E.coupeExacte(id, onde(640, 60, 1180, 760, 1), false)
            if (r2.ok) n += r2.ids.length
          }
        }
        let k = 0
        for (const s of E.strokes.filter((t) => !t.deleted && t.region)) { let q = 0; for (let m = s.region; m; m = m.suite) q++; k = Math.max(k, q) }
        return { n, k }
      })
      if (z !== 1) {
        await page.evaluate((zz) => window.__encre.camera.zoomAtDirect(605, 330, zz), z)
        await page.waitForTimeout(800)
      }
      await frame(page, 6)
      const L = []
      const coins = [[450, 110], [750, 110], [750, 600], [450, 600]]
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = coins[i]
        const [bx, by] = coins[(i + 1) % 4]
        for (let k = 0; k < 300; k++) { const u = k / 300; L.push([ax + (bx - ax) * u + 2 * Math.sin(u * 30), ay + (by - ay) * u + 2 * Math.cos(u * 30)]) }
      }
      const r = await relache(page, cdp, L)
      j.cas(`W · ×${z} · pire cas : ${pieces.n} morceaux, k = ${pieces.k}, contours et lasso de ~1 200 sommets : relâché borné`,
        `≤ ${MS_MAX} ms, tâche < ${TACHE_MAX} ms, pas de gel`,
        r === null ? `GEL (> ${GEL_MS / 1000} s)` : JSON.stringify({ ...pieces, ...r }),
        pieces.k === 2 && r !== null && r.ms <= MS_MAX && r.tache < TACHE_MAX)
      j.cas(`W · ×${z} · aucune erreur de page`, '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
  // Q : une ligne LONGUE, presque sans points (le tracé d'une QuickShape : trois points,
  // des segments cuits immenses), FINE (Stylo technique 1 px), en diagonale. Une bande
  // de 1 px de long en est coupée autour de son point du milieu ; à ×100, un lasso
  // l'entoure ENTIÈRE : rien de visible dehors, donc le juge va jusqu'aux CONTOURS et
  // remplit la grille des segments (B3) — dont une cellule par 2 r de diagonale.
  if (CAS.includes('Q')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1&coupe=exacte' })
    try {
      await frame(page, 4)
      await page.evaluate(() => {
        window.__lt = []
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration) }).observe({ type: 'longtask' })
      })
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 1)
      await geste(cdp, [[300, 150, 0.6], [625, 375, 0.6], [950, 600, 0.6]], { type: 'pen' })
      await page.waitForTimeout(500)
      // Le point du MILIEU tel que le tracé l'a gardé (le lissage d'entrée le déplace) :
      // c'est autour de lui que la bande est coupée et que la vue zoome — un lasso loin
      // de tout point du tracé serait « hors de portée » avant même le juge.
      const coupe = await page.evaluate(() => {
        const E = window.__encre
        const c = E.camera
        const s = E.strokes.filter((t) => !t.deleted).at(-1)
        const n = s.points.length / 3
        let best = 0
        let bd = Infinity
        for (let i = 0; i < n; i++) {
          const x = c.worldToScreenX(s.originX + s.points[i * 3] / s.drawZoom, s.originY + s.points[i * 3 + 1] / s.drawZoom)
          const y = c.worldToScreenY(s.originX + s.points[i * 3] / s.drawZoom, s.originY + s.points[i * 3 + 1] / s.drawZoom)
          const d = Math.hypot(x - 625, y - 375)
          if (d < bd) { bd = d; best = i }
        }
        const mx = c.worldToScreenX(s.originX + s.points[best * 3] / s.drawZoom, s.originY + s.points[best * 3 + 1] / s.drawZoom)
        const my = c.worldToScreenY(s.originX + s.points[best * 3] / s.drawZoom, s.originY + s.points[best * 3 + 1] / s.drawZoom)
        const r = E.coupeExacte(s.id, [mx - 0.5, -2000, mx + 0.5, -2000, mx + 0.5, 3000, mx - 0.5, 3000], false)
        return { ok: r.ok, n, bande: r.ok ? r.ids[0] : null, mx, my }
      })
      await page.evaluate(([x, y]) => window.__encre.camera.zoomAtDirect(x, y, 100), [coupe.mx, coupe.my])
      await page.waitForTimeout(800)
      await frame(page, 6)
      const [qx, qy] = [coupe.mx, coupe.my]
      const r = await relache(page, cdp, [[qx - 85, qy - 125], [qx + 85, qy - 125], [qx + 85, qy + 125], [qx - 85, qy + 125]])
      j.cas('Q · ×100 · ligne à trois points, fine, diagonale : la bande du milieu, entourée, est prise (entière ou par attente) ; relâché borné',
        `bande prise ou en attente, juge appelé ; ≤ ${MS_MAX} ms, tâche < ${TACHE_MAX} ms, pas de gel`,
        r === null ? `GEL (> ${GEL_MS / 1000} s)` : JSON.stringify({ coupe, ...r }),
        coupe.ok && r !== null && (r.pris === 1 || r.attente >= 1) && r.juges >= 1 && r.ms <= MS_MAX && r.tache < TACHE_MAX)
      j.cas('Q · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
  // G : la grille des segments sans repli LINÉAIRE (passe 3, bloquant).
  if (CAS.includes('G')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1&coupe=exacte' })
    try {
      await frame(page, 4)
      await observerTaches(page)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 2)
      await gesteRapide(cdp, zigzag(3000, 300, 100, 700, 20))
      await page.waitForTimeout(800)
      await frame(page, 4)
      const coupe = await page.evaluate(() => {
        const E = window.__encre
        const s = E.strokes.filter((t) => !t.deleted && t.id !== 0).at(-1)
        // A : x ≥ 600, bord gauche en dents de scie (1 200 sommets) ; B : x ≥ 580, y ≤ 700 —
        // le morceau A ∩ hors-B n'est visible qu'au-delà de y = 700 : près du lasso, le juge
        // ne le voit nulle part et parcourt tous ses contours dans l'encre.
        const A = []
        for (let k = 0; k < 1200; k++) A.push(k % 2 ? 595 : 605, 860 - (800 * k) / 1199)
        A.push(1100, 60, 1100, 860)
        const r1 = E.coupeExacte(s.id, A, false)
        if (!r1.ok) return { n: s.points.length / 3, ok: false }
        let ok = true
        for (const id of r1.ids) {
          if (E.strokes[id].region.dedans) ok = ok && E.coupeExacte(id, [580, 60, 1100, 60, 1100, 700, 580, 700], false).ok
        }
        return { n: s.points.length / 3, ok }
      })
      await page.evaluate(() => window.__encre.camera.zoomAtDirect(605, 330, 10))
      await page.waitForTimeout(800)
      await frame(page, 6)
      const r = await relache(page, cdp, [[450, 110], [750, 110], [750, 600], [450, 600]])
      j.cas('G · ×10 · trait de 3 000 points coupé deux fois, lassé près du bord : relâché borné (jamais de parcours linéaire des segments)',
        `3 000 points, coupes faites, juge appelé (≥ 2) ; ≤ ${G_MS_MAX} ms, tâche < ${TACHE_MAX} ms, pas de gel`,
        r === null ? `GEL (> ${GEL_MS / 1000} s)` : JSON.stringify({ coupe, ...r }),
        // (Deux juges au moins : depuis la tranche 3c, le morceau visible seulement au-delà
        // de y = 700 a la boîte de SON encre visible et n'est plus candidat de ce lasso.)
        coupe.n === 3000 && coupe.ok && r !== null && r.juges >= 2 && r.ms <= G_MS_MAX && r.tache < TACHE_MAX)
      j.cas('G · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
  // P : un contour de recoupe qui LONGE le lasso (passe 3, majeur).
  if (CAS.includes('P')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1&coupe=exacte' })
    try {
      await frame(page, 4)
      await observerTaches(page)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 8)
      for (let i = 0; i < 12; i++) {
        await gesteRapide(cdp, zigzag(250, 300 + i * 2, 100, 600, 20))
        await frame(page, 2)
      }
      // Un 13e trait, horizontal, qui traverse le peigne, coupé par un petit rectangle LOIN
      // du lasso : son morceau du dedans n'est visible que là (mineur 2, ci-dessous).
      await geste(cdp, segment(300, 330, 900, 330, 40, 0.6), { type: 'pen' })
      await page.waitForTimeout(600)
      await frame(page, 4)
      const C = peigne()
      const { n, loin } = await page.evaluate((C) => {
        const E = window.__encre
        const tous = E.strokes.filter((t) => !t.deleted && t.id !== 0)
        let k = 0
        for (const s of tous.slice(0, 12)) { const r = E.coupeExacte(s.id, C, false); if (r.ok) k += r.ids.length }
        const r13 = E.coupeExacte(tous[12].id, [300, 300, 340, 300, 340, 360, 300, 360], false)
        const loin = r13.ok ? r13.ids.find((id) => E.strokes[id].region.dedans) : null
        return { n: k + (r13.ok ? r13.ids.length : 0), loin }
      }, C.flat())
      await frame(page, 6)
      const r = await relache(page, cdp, C)
      j.cas(`P · ×1 · ${n} morceaux coupés par un peigne de ${C.length} sommets, lassés par le même peigne : relâché borné`,
        `26 morceaux ; budget du relâché tenu ; ≤ ${P_MS_MAX} ms (MESURE), pas de gel`,
        r === null ? `GEL (> ${GEL_MS / 1000} s)` : JSON.stringify({ n, sommets: C.length, ...r }),
        n === 26 && r !== null && r.echantillons <= 300_000 + 26 && r.ms <= P_MS_MAX)
      // MINEUR 2 (passe 3) : budget du relâché épuisé, un morceau dont la boîte de l'encre
      // visible possible ne rencontre pas le lasso est SAUTÉ — ni attente (frère vide) ni
      // boîte (M4), ni pris.
      const etat = r === null ? null : await page.evaluate((id) => ({
        enAttente: window.__encre.decoupeEnAttente().some((d) => d.id === id),
        pris: window.__encre.selectionIds().includes(id),
      }), loin)
      j.cas('P · mineur 2 · budget épuisé : le morceau visible LOIN du lasso est sauté (ni attente, ni pris)',
        'budget épuisé ; morceau ni en attente ni pris',
        JSON.stringify({ loin, echantillons: r?.echantillons, ...etat }),
        loin !== null && r !== null && r.echantillons >= 300_000 && etat !== null && !etat.enAttente && !etat.pris)
      j.cas('P · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
