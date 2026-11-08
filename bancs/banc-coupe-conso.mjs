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
 * Usage : ENCRE_URL=http://127.0.0.1:PORT npm run banc:coupe-conso (CONSO_CAS=A : ces
 * sections seules). Headless, au premier plan, jamais 5173/4180.
 */
import { gunzipSync, gzipSync } from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, contour, reglerTaille } from './pilote.mjs'

process.env.ENCRE_HEADED = '0'
if (process.env.ENCRE_URL === undefined) throw new Error('ENCRE_URL requis (un Vite de banc à part, jamais 5173/4180)')
const CAS = process.env.CONSO_CAS ?? 'AKC'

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
})
