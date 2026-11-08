/**
 * BANC DES CONSOMMATEURS DE LA COUPE EXACTE (tranche 3, `docs/conception-coupe-exacte.md`
 * § 8-9) — chaque section, ROUGE avant sa sous-tranche, en est le juge.
 *
 *  A  (3a, constat A95) LE TRI DU LASSO PAR SEGMENTS. Une ligne à TROIS points (le tracé
 *     d'une QuickShape : des segments immenses), un lasso posé au MILIEU d'un segment, à
 *     plus de 150 px de tout point : le tronçon doit être pris (découpe en attente,
 *     classique ou par région). Avant 3a, le tri ne regarde que les POINTS : tous hors
 *     de la boîte du lasso → « hors de portée », rien n'est pris. Joué en classique, en
 *     coupe exacte (`?coupe=exacte`), en legacy (`?legacy=1`), au Stylo fin et au Pinceau
 *     32, et sur un MORCEAU À RÉGION (même cas, recoupe) ; puis une BANDE de 20 px qui
 *     traverse le segment à 4 px d'un point (« dehors proche » : la passe transverse ne
 *     lit que les sections aux points). Le tronçon pris est vérifié sur l'ARC (coupe
 *     classique) ou par région (coupe exacte). Contrôle : un lasso à côté de
 *     la ligne (au-delà de sa largeur) ne prend RIEN — le correctif ne doit pas tout
 *     prendre. Résidu NOMMÉ (décision du lead) : la corde seule — la flèche du spline
 *     d'un trait courbe à points espacés n'est pas couverte.
 *
 *  K  (3a, garde : bloquant) LA LIGNE CUITE, PAS LA CORDE BRUTE. Un trait de l'ancienne
 *     géométrie (v1, rendu par `getStrokePoints` : le StreamLine 0,45 TRAÎNE derrière des
 *     points espacés), en zigzag rapide ; un petit lasso posé sur la CORDE des points
 *     bruts, à plus d'un rayon de la polyligne CUITE (`__encre.traitCuit`) — celle que la
 *     coupe découpe et que l'écran montre. Rien ne doit être pris (ni entier, ni attente),
 *     sans drapeau comme avec. Contre-preuve : le test sur la corde brute prend le trait.
 *
 *  C  (3a-bis) LE BORD DU LASSO SUR LA MÉDIANE, en CLASSIQUE (sans drapeau) puis sous le
 *     drapeau : un trait droit (Pinceau 32, Fusain 60), un lasso dont le bord court SUR
 *     la ligne du tracé (la moitié haute du tiers central, comme `banc:a39-moteur`) — la
 *     cuite « croise » ce bord au flottant près. Attendu : la morsure de la LARGEUR est
 *     prise (attente transverse en classique, par région sous le drapeau), JAMAIS le
 *     trait entier. Variante « plateau » (A28) : un trait COURT (30 px), le bord bas du
 *     lasso sur sa médiane et son bord vertical traversé au COIN (la cuite le « croise »
 *     là, sans rien garder dedans) — rien n'est pris ENTIER : en classique le test du
 *     plateau le prenait par ce faux « dedans » (7d83eca, contre-preuve), sous le drapeau
 *     la morsure de largeur ouvre l'attente par région.
 *
 *  B  (3c) LA BOÎTE D'UN MORCEAU = CELLE DE SON ENCRE VISIBLE, au majorant des traits
 *     classiques (capsules de rayon `brush.size` le long des points bruts) coupé par sa
 *     région, élargi de `size` (la marge d'un morceau classique coupé au même endroit :
 *     M3 de la garde 2-bis) et coupé par la boîte du parent. ORACLE indépendant, calculé
 *     ICI : la trame (pas ½ px écran) de « à moins de `size` des points bruts ET dans la
 *     région », lue sur le document, élargie de même, à 1,5 px près.
 *     Lue par `__encre.poignees()` (la boîte du moteur, attentes comprises), par
 *     `cadreMonde('selection')` et `etendue()` (« tout voir »). Cas : le morceau droit
 *     (dedans) et le gauche (dehors) ; une ATTENTE par région, puis le même morceau
 *     matérialisé au premier ⇧↓ (la boîte ne doit que se translater) ; « tout voir »
 *     après Suppr du droit ; un lasso sur la partie CACHÉE ne compte plus le morceau en
 *     candidat ; ⇧↓ × 8, ⌘Z, ⌘⇧Z (la boîte suit au px) ; rechargement (même boîte) ; le
 *     coût de naissance (24 morceaux) et du premier glissement. Contrôle : la boîte d'un
 *     trait classique reste celle de ses points ± `size`, au bit.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT npm run banc:coupe-conso (CONSO_CAS=A : ces
 * sections seules). Headless, au premier plan, jamais 5173/4180.
 */
import { gunzipSync, gzipSync } from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, contour, reglerTaille } from './pilote.mjs'

process.env.ENCRE_HEADED = '0'
if (process.env.ENCRE_URL === undefined) throw new Error('ENCRE_URL requis (un Vite de banc à part, jamais 5173/4180)')
const CAS = process.env.CONSO_CAS ?? 'AKCB'

/** La ligne à trois points : 150 → 650 → 1150, à y = 400. */
const LIGNE = [[150, 400, 0.6], [650, 400, 0.6], [1150, 400, 0.6]]

/** Un lasso tracé (rectangle, côtés subdivisés), relâché ; l'état du trait `id` ensuite. */
async function lasser(page, cdp, R, id) {
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'lasso')
  await geste(cdp, contour([...R, R[0]], 24).map(([x, y]) => [x, y, 0.5]), { type: 'pen' })
  await frame(page, 3)
  return page.evaluate((id) => {
    const E = window.__encre
    const att = E.decoupeEnAttente()
    const c = E.coutLasso()
    return {
      pris: E.selectionIds().includes(id),
      enAttente: att.some((d) => d.id === id),
      attente: att.find((d) => d.id === id) ?? null,
      attentes: att.length,
      selection: E.selectionIds().length,
      tri: { candidats: c.candidats, horsPortee: c.horsPortee, aCheval: c.aCheval, enfermes: c.enfermes, dehorsProches: c.dehorsProches },
    }
  }, id)
}

/** Pose la ligne à trois points ; son id, ses points À L'ÉCRAN tels que le document les
 * garde (le lissage d'entrée les déplace), et le MILIEU de son plus long segment — c'est
 * là que les lassos se posent, loin de tout point (la prémisse `loin`). */
async function poserLigne(page, cdp, outil, taille) {
  await choisirOutil(page, outil)
  await reglerTaille(page, taille)
  await geste(cdp, LIGNE, { type: 'pen' })
  await page.waitForTimeout(500)
  await frame(page, 3)
  return page.evaluate(() => {
    const E = window.__encre
    const c = E.camera
    const s = E.strokes.filter((t) => !t.deleted).at(-1)
    const n = s.points.length / 3
    const pe = []
    for (let i = 0; i < n; i++) {
      const wx = s.originX + s.points[i * 3] / s.drawZoom
      const wy = s.originY + s.points[i * 3 + 1] / s.drawZoom
      pe.push([Math.round(c.worldToScreenX(wx, wy)), Math.round(c.worldToScreenY(wx, wy))])
    }
    let k = 0
    for (let i = 1; i + 1 < n; i++) if (Math.hypot(pe[i + 1][0] - pe[i][0], pe[i + 1][1] - pe[i][1]) > Math.hypot(pe[k + 1][0] - pe[k][0], pe[k + 1][1] - pe[k][1])) k = i
    const mx = (pe[k][0] + pe[k + 1][0]) / 2
    const my = (pe[k][1] + pe[k + 1][1]) / 2
    const loin = Math.round(Math.min(...pe.map(([x, y]) => Math.hypot(x - mx, y - my))))
    return { id: s.id, n, pe, mx, my, loin }
  })
}
/** Le lasso qui traverse la ligne en son milieu, et le contrôle à côté (hors largeur). */
const travers = (L) => [[L.mx - 40, L.my - 70], [L.mx + 40, L.my - 70], [L.mx + 40, L.my + 70], [L.mx - 40, L.my + 70]]
const aCote = (L) => [[L.mx - 40, L.my - 100], [L.mx + 40, L.my - 100], [L.mx + 40, L.my - 60], [L.mx - 40, L.my - 60]]

/** L'ORACLE de la boîte (px écran) : la trame au pas `h` de { p : distance aux segments
 * bruts ≤ `r` } ∩ `garde(p)`, dans la boîte `b` (celle du parent). `null` si vide. */
function oracleBoite(pts, r, garde, b, h = 0.5) {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let y = b[1]; y <= b[3]; y += h) {
    for (let x = b[0]; x <= b[2]; x += h) {
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) continue
      if (!garde(x, y)) continue
      let dans = false
      for (let i = 0; i + 1 < pts.length && !dans; i++) {
        const [ax, ay] = pts[i]
        const [bx, by] = pts[i + 1]
        const dx = bx - ax
        const dy = by - ay
        const dd = dx * dx + dy * dy
        const t = dd > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / dd)) : 0
        dans = Math.hypot(x - ax - dx * t, y - ay - dy * t) <= r
      }
      if (pts.length === 1) dans = Math.hypot(x - pts[0][0], y - pts[0][1]) <= r
      if (!dans) continue
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  return x0 > x1 ? null : [x0, y0, x1, y1]
}
/** Dedans le polygone (règle non nulle, comme `pointInPoly`). */
function dansPoly(x, y, P) {
  let wn = 0
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xj, yj] = P[j]
    const [xi, yi] = P[i]
    if (yj <= y) { if (yi > y && (xi - xj) * (y - yj) - (x - xj) * (yi - yj) > 0) wn++ }
    else if (yi <= y && (xi - xj) * (y - yj) - (x - xj) * (yi - yj) < 0) wn--
  }
  return wn !== 0
}
/** La boîte écran des poignées du moteur (`null` sans sélection). */
async function boitePoignees(page) {
  return page.evaluate(() => {
    const p = window.__encre.poignees()
    if (p === null) return null
    const xs = [p.nw[0], p.ne[0], p.se[0], p.sw[0]]
    const ys = [p.nw[1], p.ne[1], p.se[1], p.sw[1]]
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  })
}
/** Une boîte MONDE en px écran (vue sans rotation). */
async function versEcran(page, b) {
  if (b === null) return null
  return page.evaluate((b) => {
    const c = window.__encre.camera
    return [c.worldToScreenX(b.x0, b.y0), c.worldToScreenY(b.x0, b.y0), c.worldToScreenX(b.x1, b.y1), c.worldToScreenY(b.x1, b.y1)]
  }, b)
}
/** La règle de 3c : l'oracle ÉLARGI de `r` (la marge d'un morceau classique coupé au
 * même endroit, M3 de la garde 2-bis), coupé par la boîte du parent. */
const elargir = (o, r, bp) => (o === null ? null : [Math.max(o[0] - r, bp[0]), Math.max(o[1] - r, bp[1]), Math.min(o[2] + r, bp[2]), Math.min(o[3] + r, bp[3])])
const ecartBoite = (a, b) => (a === null || b === null ? Infinity : Math.max(...a.map((v, k) => Math.abs(v - b[k]))))
const r1 = (b) => (b === null ? null : b.map((v) => +v.toFixed(1)))
/** Le dernier trait : ses points bruts À L'ÉCRAN, son rayon majorant (`size`) en px écran. */
async function lireTrait(page, id = null) {
  return page.evaluate((id) => {
    const E = window.__encre
    const c = E.camera
    const s = id === null ? E.strokes.filter((x) => !x.deleted && !x.region).at(-1) : E.strokes[id]
    const pts = []
    for (let i = 0; i < s.points.length / 3; i++) {
      const wx = s.originX + s.points[i * 3] / s.drawZoom
      const wy = s.originY + s.points[i * 3 + 1] / s.drawZoom
      pts.push([c.worldToScreenX(wx, wy), c.worldToScreenY(wx, wy)])
    }
    return { id: s.id, pts, r: (s.brush.size * c.zoom) / s.drawZoom, w: [s.wx0, s.wy0, s.wx1, s.wy1] }
  }, id)
}
const boiteParent = (T) => {
  const xs = T.pts.map((p) => p[0])
  const ys = T.pts.map((p) => p[1])
  return [Math.min(...xs) - T.r, Math.min(...ys) - T.r, Math.max(...xs) + T.r, Math.max(...ys) + T.r]
}
const dodo = (page, ms) => page.waitForTimeout(ms)

/** Démonter/remonter un `.encre` (idiome de `banc-coupe-disque`). */
const ENTETE = 12
function ouvrirEncre(b64) {
  const buf = gunzipSync(Buffer.from(b64, 'base64'))
  const lenJson = buf.readUInt32LE(8)
  return { manifeste: JSON.parse(buf.subarray(ENTETE, ENTETE + lenJson).toString('utf8')), points: buf.subarray(ENTETE + lenJson) }
}
function fermerEncre(manifeste, points) {
  let json = Buffer.from(JSON.stringify(manifeste), 'utf8')
  const bourre = (4 - ((ENTETE + json.length) % 4)) % 4
  if (bourre > 0) json = Buffer.concat([json, Buffer.alloc(bourre, 0x20)])
  const buf = Buffer.alloc(ENTETE + json.length + points.length)
  buf.write('ENCREDOC', 0, 'latin1')
  buf.writeUInt32LE(json.length, 8)
  json.copy(buf, ENTETE)
  points.copy(buf, ENTETE + json.length)
  return gzipSync(buf).toString('base64')
}

await jouer('COUPE EXACTE tranche 3 — les consommateurs de la région', async (j) => {
  if (CAS.includes('A')) {
    const modes = [
      { nom: 'classique', query: '?seed=1' },
      { nom: 'coupe exacte', query: '?seed=1&coupe=exacte' },
      { nom: 'legacy', query: '?seed=1&legacy=1' },
    ]
    const brosses = [{ outil: 'technique', taille: 6, nom: 'Stylo 6' }, { outil: 'pinceau', taille: 32, nom: 'Pinceau 32' }]
    for (const m of modes) {
      for (const b of brosses) {
        const { page, cdp, erreurs, fermer } = await ouvrir({ query: m.query })
        try {
          await frame(page, 4)
          const L = await poserLigne(page, cdp, b.outil, b.taille)
          // Au milieu du plus long segment, à `loin` px de tout point : le lasso traverse
          // la ligne de part en part.
          const r = await lasser(page, cdp, travers(L), L.id)
          j.cas(`A · ${m.nom} · ${b.nom} · ligne à ${L.n} points, lasso au milieu d'un segment (à ${L.loin} px de tout point) : le tronçon est pris`,
            '3 points, lasso à ≥ 150 px de tout point ; trait en attente de découpe (ou pris)', JSON.stringify({ L, ...r }),
            L.n === 3 && L.loin >= 150 && (r.enAttente || r.pris))
          // LE BON TRONÇON : la découpe en attente garde ce que le lasso couvre — en coupe
          // classique, l'intervalle d'arc attendu est celui de [mx − 40, mx + 40] sur la
          // ligne (± 2 % d'arc : lissage d'entrée et embouts) ; en coupe exacte, une
          // attente PAR RÉGION (le contour du lasso, juste par construction).
          const lg = L.pe[L.n - 1][0] - L.pe[0][0]
          const attendu = [((L.mx - 40 - L.pe[0][0]) / lg) * 100, ((L.mx + 40 - L.pe[0][0]) / lg) * 100]
          const a = r.attente
          const bon = a !== null && (a.region
            ? m.query.includes('coupe=exacte')
            : a.pris !== null && a.pris.length === 2 && Math.abs(a.pris[0] - attendu[0]) <= 2 && Math.abs(a.pris[1] - attendu[1]) <= 2)
          j.cas(`A · ${m.nom} · ${b.nom} · le tronçon en attente est celui que le lasso couvre`,
            m.query.includes('coupe=exacte') ? 'attente par région' : `intervalle d'arc ≈ [${attendu.map((v) => v.toFixed(1)).join(', ')}] % (± 2)`,
            JSON.stringify(a), bon)
          await page.keyboard.press('Escape')
          await frame(page, 3)
          // PRÈS D'UN POINT : une bande de 20 px qui traverse le segment à 4 px du point du
          // milieu — ce point est « proche » (dans la boîte élargie du rayon) sans être
          // dedans, la passe des points ne voit donc aucun point DANS le lasso.
          const [cx, cy] = L.pe[1]
          const k = L.pe[2][0] - cx > cx - L.pe[0][0] ? 1 : -1
          const xa = cx + k * 4
          const xb = cx + k * 24
          const pres = await lasser(page, cdp, [[Math.min(xa, xb), cy - 70], [Math.max(xa, xb), cy - 70], [Math.max(xa, xb), cy + 70], [Math.min(xa, xb), cy + 70]], L.id)
          j.cas(`A · ${m.nom} · ${b.nom} · bande de 20 px à travers le segment, à 4 px d'un point : le tronçon est pris`,
            'trait en attente ; en coupe classique, un tronçon de 20 px (± 1 % d\'arc), par région sinon',
            JSON.stringify(pres), pres.enAttente && pres.attente !== null && (pres.attente.region
              ? m.query.includes('coupe=exacte')
              : pres.attente.pris !== null && pres.attente.pris.length === 2 &&
                Math.abs(pres.attente.pris[1] - pres.attente.pris[0] - (20 / (L.pe[L.n - 1][0] - L.pe[0][0])) * 100) <= 1))
          await page.keyboard.press('Escape')
          await frame(page, 3)
          // CONTRÔLE : un lasso au-dessus de la ligne, hors de sa largeur (60 px du centre)
          // — rien n'est pris.
          const t = await lasser(page, cdp, aCote(L), L.id)
          j.cas(`A · ${m.nom} · ${b.nom} · contrôle : un lasso à côté de la ligne, hors de sa largeur, ne prend rien`,
            'ni attente ni sélection', JSON.stringify(t), !t.enAttente && !t.pris && t.selection === 0)
          j.cas(`A · ${m.nom} · ${b.nom} · aucune erreur de page`, '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
        } finally {
          await fermer()
        }
      }
    }
    // Un MORCEAU À RÉGION au milieu d'un segment : la ligne coupée au-delà de son dernier
    // point moins 40 px, son morceau « dehors » porte le milieu ; le lasso au milieu doit le
    // prendre (recoupe).
    for (const b of brosses) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1&coupe=exacte' })
      try {
        await frame(page, 4)
        const L = await poserLigne(page, cdp, b.outil, b.taille)
        const x0 = L.pe[L.n - 1][0] - 40
        const morceau = await page.evaluate(([id, x0, y]) => {
          const E = window.__encre
          const r = E.coupeExacte(id, [x0, y - 100, x0 + 300, y - 100, x0 + 300, y + 100, x0, y + 100], false)
          return r.ok ? r.ids.find((q) => !E.strokes[q].region.dedans) ?? null : null
        }, [L.id, x0, L.pe[L.n - 1][1]])
        await frame(page, 3)
        const r = await lasser(page, cdp, travers(L), morceau)
        j.cas(`A · morceau à région · ${b.nom} · lasso au milieu d'un segment (à ${L.loin} px de tout point) : le morceau est pris (attente par région)`,
          'morceau « dehors » portant le milieu ; en attente (ou pris)', JSON.stringify({ L, morceau, ...r }),
          L.n === 3 && L.loin >= 150 && L.mx + 40 < x0 && morceau !== null && (r.enAttente || r.pris))
        j.cas(`A · morceau à région · ${b.nom} · aucune erreur de page`, '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
  }
  if (CAS.includes('K')) {
    for (const m of [{ nom: 'classique', query: '?seed=1' }, { nom: 'coupe exacte', query: '?seed=1&coupe=exacte' }]) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: m.query })
      try {
        await frame(page, 4)
        await choisirOutil(page, 'pinceau')
        await reglerTaille(page, 12)
        // Un zigzag RAPIDE : sept points, 160 px d'amplitude.
        await geste(cdp, [[200, 450, 0.6], [260, 290, 0.6], [320, 450, 0.6], [380, 290, 0.6], [440, 450, 0.6], [500, 290, 0.6], [560, 450, 0.6]], { type: 'pen' })
        await page.waitForTimeout(500)
        // Repassé par le fichier en ANCIENNE géométrie, StreamLine 0,45.
        const ex = await page.evaluate(async () => { await window.__encre.encreExporter(false); return window.__encre.encreOctets() })
        const { manifeste, points } = ouvrirEncre(ex)
        const t = manifeste.strokes.find((x) => x.forme === undefined && x.brush && x.brush.size === 12)
        const brosse = { ...t.brush, streamline: 0.45 }
        delete brosse.echantillonnage
        t.brush = brosse
        await page.evaluate((b) => window.__encre.encreImporter(b), fermerEncre(manifeste, points))
        await page.waitForTimeout(700)
        await frame(page, 3)
        // Le point de la CORDE brute le plus loin de l'encre cuite (rayon compris), loin
        // des points bruts ; le lasso, un carré de 8 px autour de lui.
        const q = await page.evaluate(() => {
          const E = window.__encre
          const c = E.camera
          const s = E.strokes.filter((x) => !x.deleted).at(-1)
          const ec = (lx, ly) => {
            const wx = s.originX + lx / s.drawZoom
            const wy = s.originY + ly / s.drawZoom
            return [c.worldToScreenX(wx, wy), c.worldToScreenY(wx, wy)]
          }
          const raw = []
          for (let i = 0; i < s.points.length / 3; i++) raw.push(ec(s.points[i * 3], s.points[i * 3 + 1]))
          const b = E.traitCuit(s.id)
          const cuit = []
          for (let i = 0; i < b.length / 3; i++) cuit.push([...ec(b[i * 3], b[i * 3 + 1]), (b[i * 3 + 2] * c.zoom) / s.drawZoom])
          const dSeg = (px, py, a, bb) => {
            const dx = bb[0] - a[0]
            const dy = bb[1] - a[1]
            const dd = dx * dx + dy * dy
            const t = dd > 0 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / dd)) : 0
            return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t) - (a[2] + (bb[2] - a[2]) * t)
          }
          let best = null
          for (let i = 0; i + 1 < raw.length; i++) {
            for (let k = 1; k < 50; k++) {
              const u = k / 50
              const px = raw[i][0] + (raw[i + 1][0] - raw[i][0]) * u
              const py = raw[i][1] + (raw[i + 1][1] - raw[i][1]) * u
              let dc = Infinity
              for (let j = 0; j + 1 < cuit.length; j++) dc = Math.min(dc, dSeg(px, py, cuit[j], cuit[j + 1]))
              const dr = Math.min(...raw.map(([x, y]) => Math.hypot(x - px, y - py)))
              if (dr > 12 && (best === null || dc > best.dc)) best = { px, py, dc: +dc.toFixed(1), dr: +dr.toFixed(1) }
            }
          }
          return { id: s.id, v1: s.brush.echantillonnage === undefined, sl: s.brush.streamline, nRaw: raw.length, nCuit: cuit.length, best }
        })
        const P = q.best
        const L = P === null ? null : [[P.px - 4, P.py - 4], [P.px + 4, P.py - 4], [P.px + 4, P.py + 4], [P.px - 4, P.py + 4]]
        const r = L === null ? null : await lasser(page, cdp, L, q.id)
        j.cas(`K · ${m.nom} · lasso sur la corde BRUTE, à ${P?.dc} px de l'encre cuite : rien n'est pris`,
          'trait v1 StreamLine 0,45 ; lasso à ≥ 10 px de l\'encre cuite ; ni pris, ni en attente, sélection vide',
          JSON.stringify({ q, r }),
          q.v1 && q.sl === 0.45 && P !== null && P.dc >= 10 && r !== null && !r.pris && !r.enAttente && r.selection === 0)
        j.cas(`K · ${m.nom} · aucune erreur de page`, '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
  }
  if (CAS.includes('C')) {
    for (const m of [{ nom: 'classique', query: '?seed=1' }, { nom: 'coupe exacte', query: '?seed=1&coupe=exacte' }]) {
      for (const b of [{ outil: 'pinceau', taille: 32, nom: 'Pinceau 32' }, { outil: 'fusain', taille: 60, nom: 'Fusain 60' }]) {
        for (const v of ['morsure', 'plateau']) {
          const { page, cdp, erreurs, fermer } = await ouvrir({ query: m.query })
          try {
            await frame(page, 4)
            await choisirOutil(page, b.outil)
            await reglerTaille(page, b.taille)
            await geste(cdp, v === 'morsure' ? segment(300, 400, 900, 400, 40, 0.6) : segment(590, 400, 620, 400, 10, 0.6), { type: 'pen' })
            await page.waitForTimeout(500)
            const T = await page.evaluate(() => {
              const s = window.__encre.strokes.filter((t) => !t.deleted && t.id !== 0).at(-1)
              return { id: s.id, size: s.brush.size }
            })
            // Le bord bas du lasso SUR la médiane (y = 400), le lasso au-dessus, d'une
            // hauteur de size + 20 : le tiers central (morsure) ou le bout (plateau).
            const e = T.size + 20
            const [xa, xb] = v === 'morsure' ? [500, 700] : [560, 605]
            const r = await lasser(page, cdp, [[xa, 400], [xb, 400], [xb, 400 - e], [xa, 400 - e]], T.id)
            const a = r.attente
            const ok = v === 'morsure'
              ? !r.pris && r.enAttente && a !== null && (m.query.includes('coupe=exacte') ? a.region === true : a.transverse === true)
              : !r.pris
            j.cas(`C · ${m.nom} · ${b.nom} · bord du lasso SUR la médiane, ${v === 'morsure' ? 'tiers central : la morsure de largeur est prise' : 'trait COURT (plateau) : rien de pris ENTIER'}`,
              v === 'morsure' ? `en attente (${m.query.includes('coupe=exacte') ? 'par région' : 'transverse'}), jamais le trait entier` : 'le trait n\'est pas pris entier',
              JSON.stringify(r), ok)
            j.cas(`C · ${m.nom} · ${b.nom} · ${v} · aucune erreur de page`, '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
          } finally {
            await fermer()
          }
        }
      }
    }
  }
  if (CAS.includes('B')) {
    const TOL = 1.5
    /** Le rectangle de coupe (écran) : dedans = x ≥ 600. */
    const R = [[600, 200], [1100, 200], [1100, 600], [600, 600]]
    const dansR = (x, y) => x >= 600 && x <= 1100 && y >= 200 && y <= 600
    const poser = async (page, cdp) => {
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 32)
      await geste(cdp, segment(300, 400, 900, 400, 40, 0.6), { type: 'pen' })
      await dodo(page, 500)
      return lireTrait(page)
    }
    // B1 + B3 + B4 + B5 + B6 : un trait coupé par R (porte de banc), sans semis (base fraîche).
    {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?coupe=exacte' })
      try {
        await frame(page, 4)
        const T = await poser(page, cdp)
        const bp = boiteParent(T)
        // Contrôle : la boîte d'un trait CLASSIQUE = ses points ± size (au bit, en monde).
        const coupe = await page.evaluate(([id, R]) => window.__encre.coupeExacte(id, R.flat(), true), [T.id, R])
        await frame(page, 3)
        const [idDedans, idDehors] = coupe.ok ? coupe.ids : [null, null]
        const oDroit = elargir(oracleBoite(T.pts, T.r, dansR, bp), T.r, bp)
        const oGauche = elargir(oracleBoite(T.pts, T.r, (x, y) => !dansR(x, y), bp), T.r, bp)
        const bDroit = await boitePoignees(page)
        j.cas('B1 · morceau DEDANS pris (porte) : la boîte de sélection = son encre visible',
          `oracle ${JSON.stringify(r1(oDroit))} à ${TOL} px`, JSON.stringify({ coupe, poignees: r1(bDroit), parent: r1(bp) }),
          coupe.ok && ecartBoite(bDroit, oDroit) <= TOL)
        const cSel = await versEcran(page, await page.evaluate(() => window.__encre.cadreMonde('selection')))
        j.cas('B1 · le cadre d\'export « sélection » = la même boîte', `oracle à ${TOL} px`, JSON.stringify(r1(cSel)), ecartBoite(cSel, oDroit) <= TOL)
        // Le morceau DEHORS (gauche), pris au TAP (mode rectangle : un tap = la pioche).
        await page.keyboard.press('Escape')
        await frame(page, 2)
        await choisirOutil(page, 'selection')
        await choisirModeSelection(page, 'rect')
        await geste(cdp, [[400, 400, 0.5], [400, 400, 0.5]], { type: 'pen' })
        await frame(page, 3)
        const selG = await page.evaluate(() => window.__encre.selectionIds())
        const bGauche = await boitePoignees(page)
        j.cas('B1 · morceau DEHORS pris au tap : la boîte de sélection = son encre visible',
          `sélection = [dehors] ; oracle ${JSON.stringify(r1(oGauche))} à ${TOL} px`, JSON.stringify({ selG, idDehors, poignees: r1(bGauche) }),
          selG.length === 1 && selG[0] === idDehors && ecartBoite(bGauche, oGauche) <= TOL)
        // B5 : ⇧↓ (10 px), ⌘Z, ⌘⇧Z — la boîte suit au px.
        await page.keyboard.press('Shift+ArrowDown')
        await frame(page, 3)
        const bBas = await boitePoignees(page)
        await page.keyboard.press('Meta+z')
        await frame(page, 3)
        const bZ = await boitePoignees(page)
        await page.keyboard.press('Meta+Shift+z')
        await frame(page, 3)
        const bRe = await boitePoignees(page)
        const attenduBas = oGauche === null ? null : [oGauche[0], oGauche[1] + 10, oGauche[2], oGauche[3] + 10]
        j.cas('B5 · ⇧↓ puis ⌘Z puis ⌘⇧Z : la boîte du morceau suit au px',
          'descendue de 10 px, revenue, redescendue — à 1,5 px de l\'oracle translaté',
          JSON.stringify({ bas: r1(bBas), z: r1(bZ), re: r1(bRe) }),
          ecartBoite(bBas, attenduBas) <= TOL && ecartBoite(bZ, oGauche) <= TOL && ecartBoite(bRe, attenduBas) <= TOL)
        await page.keyboard.press('Meta+z')
        await page.keyboard.press('Escape')
        await frame(page, 3)
        // B4 : un lasso sur la partie CACHÉE du morceau DEHORS (x ∈ [700, 800], là où seul
        // le dedans est visible) : le dehors n'est plus candidat.
        await choisirModeSelection(page, 'lasso')
        const L4 = [[700, 380], [800, 380], [800, 420], [700, 420]]
        await geste(cdp, contour([...L4, L4[0]], 24).map(([x, y]) => [x, y, 0.5]), { type: 'pen' })
        await frame(page, 3)
        const c4 = await page.evaluate(() => ({ ...window.__encre.coutLasso(), sel: window.__encre.selectionIds(), att: window.__encre.decoupeEnAttente().map((d) => d.id) }))
        j.cas('B4 · un lasso sur la seule partie CACHÉE d\'un morceau ne le compte plus en candidat',
          '1 candidat (le dedans, visible là)', JSON.stringify(c4), c4.candidats === 1)
        await page.keyboard.press('Escape')
        await frame(page, 3)
        // B6 : rechargement — même boîte (le dehors, au tap).
        await page.evaluate(async () => { await window.__encre.flushEcritures() })
        await dodo(page, 600)
        await page.evaluate(async () => { await window.__encre.flushEcritures() })
        await page.reload({ waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await dodo(page, 900)
        await choisirOutil(page, 'selection')
        await choisirModeSelection(page, 'rect')
        await geste(cdp, [[400, 400, 0.5], [400, 400, 0.5]], { type: 'pen' })
        await frame(page, 3)
        const bRecharge = await boitePoignees(page)
        const etatR = await page.evaluate(() => ({ sel: window.__encre.selectionIds(), traits: window.__encre.strokes.filter((x) => !x.deleted).map((x) => [x.id, !!x.region]) }))
        j.cas('B6 · rechargé : la boîte du morceau dehors est la même', `oracle à ${TOL} px`, JSON.stringify({ b: r1(bRecharge), etatR }), ecartBoite(bRecharge, oGauche) <= TOL)
        await page.keyboard.press('Escape')
        await frame(page, 2)
        // B3 : Suppr du morceau droit (pris au tap sur sa partie visible), puis « tout voir ».
        await geste(cdp, [[800, 400, 0.5], [800, 400, 0.5]], { type: 'pen' })
        await frame(page, 3)
        // (Les ids sont renumérotés au rechargement : le morceau se reconnaît à sa région.)
        const supp = await page.evaluate(() => {
          const E = window.__encre
          const ids = E.selectionIds()
          return ids.length === 1 && E.strokes[ids[0]].region?.dedans === true ? 'ok' : `sélection ${JSON.stringify(ids)}`
        })
        if (supp === 'ok') await page.keyboard.press('Backspace')
        await frame(page, 3)
        const tout = await versEcran(page, await page.evaluate(() => window.__encre.cadreMonde('tout')))
        j.cas('B3 · « tout voir » après Suppr du morceau droit : le cadre s\'arrête à l\'encre visible du gauche',
          `étendue = oracle du gauche à ${TOL} px`, JSON.stringify({ supp, tout: r1(tout) }), supp === 'ok' && ecartBoite(tout, oGauche) <= TOL)
        // Contrôle : un trait classique garde la boîte « points ± size », au bit.
        const T2 = await poser(page, cdp)
        const attenduT2 = await page.evaluate((id) => {
          const s = window.__encre.strokes[id]
          let x0 = 0, y0 = 0, x1 = 0, y1 = 0
          for (let i = 0; i < s.points.length; i += 3) {
            x0 = Math.min(x0, s.points[i]); x1 = Math.max(x1, s.points[i])
            y0 = Math.min(y0, s.points[i + 1]); y1 = Math.max(y1, s.points[i + 1])
          }
          const m = s.brush.size
          return [s.originX + (x0 - m) / s.drawZoom, s.originY + (y0 - m) / s.drawZoom, s.originX + (x1 + m) / s.drawZoom, s.originY + (y1 + m) / s.drawZoom]
        }, T2.id)
        j.cas('B · contrôle : un trait classique garde la boîte « points ± size »', 'monde, au bit',
          JSON.stringify({ w: T2.w, attendu: attenduT2 }), T2.w.every((v, k) => v === attenduT2[k]))
        j.cas('B · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
    // B2 : une ATTENTE par région (lasso), puis le même morceau matérialisé au premier ⇧↓.
    {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?coupe=exacte' })
      try {
        await frame(page, 4)
        const T = await poser(page, cdp)
        const bp = boiteParent(T)
        const L = [[500, 300], [1000, 300], [1000, 500], [500, 500]]
        const Lp = contour([...L, L[0]], 24)
        const r = await lasser(page, cdp, L, T.id)
        const oL = elargir(oracleBoite(T.pts, T.r, (x, y) => dansPoly(x, y, Lp), bp), T.r, bp)
        const bAtt = await boitePoignees(page)
        j.cas('B2 · ATTENTE par région : la boîte de transformation = l\'encre visible du dedans',
          `en attente ; oracle ${JSON.stringify(r1(oL))} à ${TOL} px`, JSON.stringify({ attente: r.enAttente, poignees: r1(bAtt) }),
          r.enAttente && ecartBoite(bAtt, oL) <= TOL)
        await page.keyboard.press('Shift+ArrowDown')
        await frame(page, 3)
        const bMat = await boitePoignees(page)
        const attendu = bAtt === null ? null : [bAtt[0], bAtt[1] + 10, bAtt[2], bAtt[3] + 10]
        j.cas('B2 · matérialisée au premier ⇧↓ : la boîte ne fait que se translater (10 px)',
          'écart ≤ 1 px avec la boîte de l\'attente translatée', JSON.stringify({ attente: r1(bAtt), materialisee: r1(bMat) }),
          ecartBoite(bMat, attendu) <= 1)
        j.cas('B2 · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
    // B9 (garde 3c, bloquant) : une composante visible ISOLÉE, plus petite que le pas.
    // Le trait est coupé quatre fois (porte) : dedans(x ≤ 703) ∩ hors(x ∈ [520, 697,5]) ∩
    // hors(x ∈ [697, 710], y ≤ 411,3) ∩ hors(x ∈ [697, 710], y ≥ 412,2) — sa partie gauche
    // et un ÉCLAT de 0,9 × 0,9 px en (700,2…701,1, 411,3…412,2), dans l'encre, qu'aucun
    // échantillon d'arête GARDÉ ne touche (vérifié : l'ancienne règle rend une boîte qui
    // s'arrête à x = 552). La boîte doit le contenir : le cadre d'export de
    // la sélection, le tap sur l'éclat, « tout voir » une fois les autres morceaux
    // supprimés. Contre-preuve : l'ancienne règle (échantillon d'arête GARDÉ) — le cadre et
    // le tap tombent. (Le pas × 8 ne la fait pas tomber : sous la règle « dans l'encre », les
    // bouts de chaque arête qui traverse l'encre suffisent à couvrir l'éclat.)
    const FRAG = [700.2, 411.3, 701.1, 412.2]
    const contient = (b, f) => b !== null && b[0] <= f[0] + 0.5 && b[1] <= f[1] + 0.5 && b[2] >= f[2] - 0.5 && b[3] >= f[3] - 0.5
    for (const sab of [null, { garde: true }]) {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?coupe=exacte' })
      try {
        await frame(page, 4)
        if (sab !== null) await page.evaluate((o) => window.__encre.sabotageBoites(o), sab)
        const T = await poser(page, cdp)
        const ids = await page.evaluate((id) => {
          const E = window.__encre
          const c1 = E.coupeExacte(id, [0, 0, 701.1, 0, 701.1, 800, 0, 800], false)
          const c2 = E.coupeExacte(c1.ids[0], [520, 0, 700.2, 0, 700.2, 800, 520, 800], false)
          const c3 = E.coupeExacte(c2.ids[1], [697, 0, 710, 0, 710, 411.3, 697, 411.3], false)
          const c4 = E.coupeExacte(c3.ids[1], [697, 412.2, 710, 412.2, 710, 800, 697, 800], false)
          return { cible: c4.ids[1], autres: [c1.ids[1], c2.ids[0], c3.ids[0], c4.ids[0]], ok: c1.ok && c2.ok && c3.ok && c4.ok }
        }, T.id)
        await frame(page, 3)
        await choisirOutil(page, 'selection')
        await choisirModeSelection(page, 'rect')
        // (a) le morceau pris au tap sur sa partie GAUCHE : le cadre d'export contient l'éclat.
        await geste(cdp, [[400, 400, 0.5], [400, 400, 0.5]], { type: 'pen' })
        await frame(page, 3)
        const sel = await page.evaluate(() => window.__encre.selectionIds())
        const cadre = await versEcran(page, await page.evaluate(() => window.__encre.cadreMonde('selection')))
        const okA = ids.ok && sel.length === 1 && sel[0] === ids.cible && contient(cadre, FRAG)
        await page.keyboard.press('Escape')
        await frame(page, 2)
        // (b) le tap SUR l'éclat prend le morceau.
        await geste(cdp, [[700.65, 411.75, 0.5], [700.65, 411.75, 0.5]], { type: 'pen' })
        await frame(page, 3)
        const selB = await page.evaluate(() => window.__encre.selectionIds())
        const okB = selB.length === 1 && selB[0] === ids.cible
        await page.keyboard.press('Escape')
        await frame(page, 2)
        // (c) les autres morceaux supprimés : « tout voir » contient l'éclat.
        // (L'outil remis à neuf : un tap qui n'a rien pris, sous la contre-preuve, laisse le
        // lasso dans un état où les taps suivants ne piochent plus.)
        await choisirOutil(page, 'pinceau')
        await choisirOutil(page, 'selection')
        await choisirModeSelection(page, 'rect')
        const taps = []
        for (const [x, y] of [[800, 400], [600, 400], [700.65, 390], [700.65, 414.5]]) {
          await geste(cdp, [[x, y, 0.5], [x, y, 0.5]], { type: 'pen' })
          await frame(page, 2)
          const v0 = await page.evaluate(() => window.__encre.selectionIds())
          taps.push(v0)
          const ok = v0.length === 1 && v0[0] !== ids.cible
          if (ok) await page.keyboard.press('Backspace')
          else await page.keyboard.press('Escape')
          await frame(page, 2)
        }
        const restants = await page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).map((t) => t.id))
        const tout = await versEcran(page, await page.evaluate(() => window.__encre.cadreMonde('tout')))
        const okC = restants.length === 1 && restants[0] === ids.cible && contient(tout, FRAG)
        const nom = sab === null ? '' : ` — CONTRE-PREUVE ${JSON.stringify(sab)}`
        const o = sab === null ? undefined : { contrePreuve: true }
        j.cas(`B9 · éclat visible ISOLÉ : le cadre de la sélection le contient${nom}`, `éclat ${JSON.stringify(FRAG)} dans le cadre`,
          JSON.stringify({ ids, sel, cadre: r1(cadre) }), okA, o)
        if (sab === null) {
          j.cas('B9 · le tap SUR l\'éclat prend le morceau', `sélection = [${ids.cible}]`, JSON.stringify(selB), okB)
          j.cas('B9 · « tout voir », seul le morceau restant : le cadre contient l\'éclat', 'éclat dans l\'étendue', JSON.stringify({ taps, restants, tout: r1(tout) }), okC)
          j.cas('B9 · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
        } else {
          j.cas(`B9 · le tap SUR l'éclat prend le morceau${nom}`, `sélection = [${ids.cible}]`, JSON.stringify(selB), okB, o)
          j.cas(`B9 · « tout voir »${nom}`, 'éclat dans l\'étendue', JSON.stringify({ taps, restants, tout: r1(tout) }), okC, o)
        }
      } finally {
        await fermer()
      }
    }
    // B10 (garde 3c, majeur) : la coupe MATÉRIALISÉE par un geste ne calcule aucune boîte
    // pendant le geste — 64 attentes (le plafond d'aperçus), le premier ⇧↓ les
    // matérialise : la tâche reste bornée ; APRÈS, au repos, les morceaux « dehors »
    // reçoivent la boîte de leur encre visible (rétrécissement différé).
    {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?coupe=exacte' })
      try {
        await frame(page, 4)
        await choisirOutil(page, 'pinceau')
        await reglerTaille(page, 8)
        for (let i = 0; i < 64; i++) await geste(cdp, segment(300, 90 + i * 10, 900, 90 + i * 10, 20, 0.6), { type: 'pen' })
        await dodo(page, 600)
        await page.evaluate(() => {
          window.__lt = []
          new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration) }).observe({ type: 'longtask' })
        })
        const r = await lasser(page, cdp, [[600, 80], [1000, 80], [1000, 740], [600, 740]], -1)
        const avant = await page.evaluate(() => ({ att: window.__encre.decoupeEnAttente().length, diff: window.__encre.regions().boitesDiffereesTraitees }))
        await page.evaluate(() => { window.__lt = [] })
        const t0 = Date.now()
        await page.keyboard.press('Shift+ArrowDown')
        await frame(page, 2)
        const geste1 = { mur: Date.now() - t0, tache: Math.round(Math.max(0, ...(await page.evaluate(() => window.__lt)))) }
        await dodo(page, 800)
        await frame(page, 3)
        const apres = await page.evaluate(() => {
          const E = window.__encre
          const R = E.regions()
          // Un morceau « dehors » (le gauche de chaque trait) : sa boîte ne dépasse plus la coupe.
          const dehors = E.strokes.filter((t) => !t.deleted && t.region && !t.region.dedans)
          const c = E.camera
          const x1 = dehors.map((t) => c.worldToScreenX(t.wx1, t.wy0))
          return { traitees: R.boitesDiffereesTraitees, n: dehors.length, x1Max: Math.round(Math.max(...x1)) }
        })
        j.cas('B10 · 64 attentes matérialisées au premier ⇧↓ : aucune longtask ≥ 120 ms (MESURE)',
          '64 attentes ; tâche < 120 ms', JSON.stringify({ attentes: avant.att, lasso: r.tri, geste1 }), avant.att === 64 && geste1.tache < 120)
        j.cas('B10 · après le geste, au repos : les morceaux « dehors » ont la boîte de leur encre visible',
          '≥ 64 boîtes rétrécies après coup ; bord droit des « dehors » ≤ coupe + size (600 + 8)', JSON.stringify({ avant, apres }),
          apres.traitees - avant.diff >= 64 && apres.n >= 64 && apres.x1Max <= 609)
        j.cas('B10 · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
    // B7 : le coût de naissance — 12 traits coupés (24 morceaux) par la porte, et le
    // premier glissement d'un lasso qui en matérialise 12.
    {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?coupe=exacte' })
      try {
        await frame(page, 4)
        await choisirOutil(page, 'pinceau')
        await reglerTaille(page, 32)
        for (let i = 0; i < 24; i++) await geste(cdp, segment(300, 60 + i * 30, 900, 60 + i * 30, 40, 0.6), { type: 'pen' })
        await dodo(page, 600)
        const naissance = await page.evaluate(() => {
          const E = window.__encre
          const tous = E.strokes.filter((t) => !t.deleted)
          const ms = []
          for (const s of tous.slice(0, 12)) {
            const t0 = performance.now()
            E.coupeExacte(s.id, [600, 0, 1100, 0, 1100, 800, 600, 800], false)
            ms.push(performance.now() - t0)
          }
          ms.sort((a, b) => a - b)
          return { mediane: +ms[6].toFixed(2), max: +ms[11].toFixed(2) }
        })
        await page.evaluate(() => {
          window.__lt = []
          new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration) }).observe({ type: 'longtask' })
        })
        // Le lasso sur les 12 traits restants (non coupés), en travers : 12 attentes.
        await lasser(page, cdp, [[450, 400], [750, 400], [750, 790], [450, 790]], -1)
        await page.evaluate(() => { window.__lt = [] })
        const t0 = Date.now()
        await page.keyboard.press('Shift+ArrowDown')
        await frame(page, 3)
        const glisse = { mur: Date.now() - t0, tache: Math.round(Math.max(0, ...(await page.evaluate(() => window.__lt)))) }
        j.cas('B7 · coût de naissance : médiane ≤ 0,5 ms par morceau ; premier glissement sans longtask ≥ 120 ms (MESURE)',
          'médiane par coupe (2 morceaux) ≤ 1 ms ; tâche < 120 ms', JSON.stringify({ naissance, glisse }),
          naissance.mediane <= 1 && glisse.tache < 120)
        j.cas('B7 · aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
  }
})
