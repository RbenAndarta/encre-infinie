/**
 * BANC DU GESTE DU DÉGRADÉ (tranche G3a, `docs/degrade/spec.md` § 5 et § 8) — le
 * MODE et la SÉANCE, cible « La vue ».
 *
 * L'ORACLE est le DOCUMENT après Terminé : l'aplat né, sa peinture, son repère
 * (A = origine + (e, f) / drawZoom, B = A + (a, b) / drawZoom, dans les unités de
 * son nœud), projetés à l'écran par `camera.noeudVersEcran` et comparés aux points
 * où la pointe s'est posée et relevée (vrais gestes CDP, cadence de main).
 *
 * ═══ LES CAS ═══
 *  D. LE DRAPEAU (Q16, décision du lead) : sans `?labo=1`, aucune entrée (menu
 *     caché), `G` inerte ; avec, `G` ouvre le mode et sa barre se voit.
 *  1. ×1 : A et B à ±0,5 px de l'appui et du relâché ; peinture = couleur courante
 *     → couleur précédente, opaques (Q3) ; Terminé (⏎) = UN pas (un ⌘Z : plus
 *     d'aplat ; ⇧⌘Z : revenu) ; le mode reste ouvert.
 *  2. Échap pendant la séance : rien au document ; le mode reste ouvert ; Échap
 *     sans séance : le mode se ferme.
 *  3. ⇧ : l'angle A→B est un multiple de 15°.
 *  4. Les POIGNÉES : après le relâché, glisser B le déplace (±0,5 px), A ne bouge
 *     pas.
 *  5. La MOLETTE pendant le glisser : la vue bouge, A reste au point MONDE de
 *     l'appui, B finit sous la pointe.
 *  6. ZOOM PROFOND ×10⁹ et ×10²⁰ : A et B à ±0,5 px, la zone = la vue + 32 px, le
 *     nœud de l'aplat = celui du regard. CONTRE-PREUVE `sabotageDegradeGesteRacine`
 *     (poignées en unités de racine) : elle TOMBE par le nœud (racine au lieu du
 *     nœud profond) — MESURÉ, la caméra garde A et B à 10⁻³ px même en unités de
 *     racine (loin de l'origine) : le décrochement prévu par la spec n'a pas lieu.
 *  5′. CONTRE-PREUVE `sabotageDegradeGesteEcran` (A collée à son px d'écran) : la
 *     molette pendant le glisser la fait glisser — le défaut que la leçon n°177 vise.
 *  7. Les SORTIES (leçon n°49) : changer d'outil pendant la séance = Terminé
 *     implicite, mode fermé ; ⌘Z pendant la séance = Annuler ; aucune séance ne
 *     survit.
 *  8. Le CHEMIN CHAUD : `degradeSaisir` mode FERMÉ, chronométré (≤ 50 ns par appel).
 *  9. L'OVERLAY BORNÉ à ×10²⁰ : ses tracés restent dans la vue élargie.
 * GARDE DE G3a (passe 1) :
 * 10. Le PINCEMENT (défaut 1) : un doigt crée la séance, un second la commence en
 *     navigation — la séance née du premier doigt est ANNULÉE ; un doigt qui tire une
 *     poignée, puis un second : la poignée REVIENT à sa place.
 * 11. Le CALQUE ACTIF SUPPRIMÉ en séance (défaut 2) : aucune erreur de page, l'aperçu
 *     reconstruit dans le nouveau calque actif, Terminé y pose l'aplat.
 * 12. R7 : le labo COUPÉ (case des Préférences) en séance = Terminé implicite, mode fermé.
 * 13. ALPHA LOCK du calque (décision du lead) : l'aplat naît verrouillé, il ne teinte
 *     que l'encre (hors de l'encre : le papier).
 * 14. LES CAPTURES (garde de G3a) : un export PNG pris EN SÉANCE n'a ni l'aperçu ni
 *     les poignées (le papier où l'écran les montre) ; après lui, l'aperçu revient.
 * 15. DEUX CAPTURES IMBRIQUÉES (passe éclair) : l'aperçu revient après elles ; et après
 *     une nouvelle séance, il est visible (le compteur ne reste pas collé).
 * ROUGE SUR HEAD (G2a) : aucun mode.
 *
 *   ENCRE_URL=http://localhost:4295/ npm run banc:degrade-geste
 */
import { frame, geste, jouer, ouvrir, relacher } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const W = 1280
const H = 800
const TOL = 0.5

const dodo = async (page, ms = 250) => {
  await page.waitForTimeout(ms)
  await frame(page, 4)
}
const etat = (page) => page.evaluate(() => (typeof window.__encre.degradeGeste === 'function' ? window.__encre.degradeGeste() : null))
const nbObjets = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
const droite = (x0, y0, x1, y1, n = 24) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 0.5])

/** Le dernier aplat dégradé du document : A et B projetés à l'écran, sa peinture. */
const dernier = (page) => page.evaluate(() => {
  const E = window.__encre
  const s = [...E.strokes].reverse().find((x) => !x.deleted && x.forme === 'aplat' && x.peinture.genre === 'degrade')
  if (s === undefined) return null
  const [a, b, , , e, f] = s.peinture.repere
  const nd = s.nd ?? 0
  const c = E.camera
  const ax = s.originX + e / s.drawZoom
  const ay = s.originY + f / s.drawZoom
  const bx = s.originX + (e + a) / s.drawZoom
  const by = s.originY + (f + b) / s.drawZoom
  if (!c.noeudVersEcran(ax, ay, nd)) return { id: s.id, injoignable: true }
  const A = [c.ecrX, c.ecrY]
  c.noeudVersEcran(bx, by, nd)
  const B = [c.ecrX, c.ecrY]
  // La ZONE « La vue » : ses quatre coins projetés (attendus aux coins de l'écran ± 32 px).
  const coins = []
  for (let k = 0; k < s.anneaux.length; k += 2) {
    c.noeudVersEcran(s.originX + s.anneaux[k] / s.drawZoom, s.originY + s.anneaux[k + 1] / s.drawZoom, nd)
    coins.push([c.ecrX, c.ecrY])
  }
  const W = c.viewW
  const H = c.viewH
  const attendus = [[-32, -32], [W + 32, -32], [W + 32, H + 32], [-32, H + 32]]
  const ecartZone = coins.length === 4 ? Math.max(...coins.map((q, i) => Math.hypot(q[0] - attendus[i][0], q[1] - attendus[i][1]))) : Infinity
  return { id: s.id, nd, A, B, ecartZone, angle: (Math.atan2(b, a) * 180) / Math.PI, couleurs: s.peinture.couleurs.map((k) => k.hex), opacites: s.peinture.opacites.map((k) => k.a) }
})
const ecart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])

async function ouvrirMode(page) {
  await page.keyboard.press('g')
  await dodo(page)
}
/** Le geste A→B, puis Terminé (⏎). */
async function poser(page, cdp, A, B, o = {}) {
  await geste(cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen', ...o })
  await dodo(page)
  await page.keyboard.press('Enter')
  await dodo(page, 300)
}

/** Zoom ×f autour du centre, par pas ≤ ×100, l'étage basculé entre deux pas. */
async function zoomerCentre(page, f) {
  let reste = f
  while (reste > 1.0000001) {
    const pas = Math.min(100, reste)
    await page.evaluate((k) => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(c.viewW / 2, c.viewH / 2, k) }, pas)
    reste /= pas
    await dodo(page, 120)
    for (let i = 0; i < 30; i++) {
      const e = await page.evaluate(() => window.__encre.etageCam())
      if (e.zoomLocal < 2 ** 32 && e.zoomLocal >= 2 ** -4) break
      await frame(page, 4)
    }
  }
}
/** Les doigts tactiles par CDP (`banc-gestes-interrompus.mjs`) : chaque événement porte
 * TOUS les contacts actifs. */
function main(cdp) {
  const doigts = new Map()
  const envoyer = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...doigts.values()] })
  return {
    async poser(id, x, y) {
      doigts.set(id, { x, y, id })
      await envoyer('touchStart')
    },
    async bouger(id, x, y) {
      doigts.set(id, { x, y, id })
      await envoyer('touchMove')
    },
    async lever(id) {
      doigts.delete(id)
      await envoyer('touchEnd')
    },
  }
}
/** Le pixel ÉCRAN (x, y) lu sur une CAPTURE (le composité réel). */
async function pixel(page, x, y) {
  const cap = await page.screenshot({ type: 'png', clip: { x: x - 1, y: y - 1, width: 4, height: 4 } })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = 4
    cv.height = 4
    const ctx = cv.getContext('2d')
    ctx.drawImage(img, 0, 0)
    return [...ctx.getImageData(1, 1, 1, 1).data.slice(0, 3)]
  }, cap.toString('base64'))
}
const papierDe = (page) => page.evaluate(() => { const c = window.__encre.stack.background.color; return typeof c === 'number' ? [(c >> 16) & 255, (c >> 8) & 255, c & 255] : [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)) })
const ecartRvb = (p, q) => Math.max(...p.map((v, k) => Math.abs(v - q[k])))
/** Un trait opaque entre deux points ÉCRAN (écart < 800 px à ×1), par l'API : un cadre de 1 000 unités = 1 000 px monde de la racine. */
async function traitEcran(page, P, Q, taille = 40) {
  await page.evaluate(([p, q, t]) => {
    const c = window.__encre.camera
    c.ecranVersNoeud(p[0], p[1], 0)
    const a = [c.ptX, c.ptY]
    c.ecranVersNoeud(q[0], q[1], 0)
    const b = [c.ptX, c.ptY]
    const x0 = Math.min(a[0], b[0]) - 100
    const y0 = Math.min(a[1], b[1]) - 100
    return window.encre.appeler('dessin.chemins', {
      cadre: { type: 'boite', x: x0, y: y0, w: 1000, h: 1000, nd: 0 },
      chemins: [{ d: `M ${a[0] - x0} ${a[1] - y0} L ${b[0] - x0} ${b[1] - y0}`, brosse: 'tech', taille: t / c.zoom, couleur: '#203040', opacite: 1 }],
    })
  }, [P, Q, taille])
  await dodo(page)
}
/** Plonge à `z` (relève le plafond de zoom par un aplat témoin minuscule à ×10¹⁰). */
async function plonger(page, z) {
  if (z > 1e10) {
    await zoomerCentre(page, 1e10)
    await page.evaluate(() => window.__encre.poserAplat({ anneaux: [3000, 3000, 3004, 3000, 3004, 3004], debuts: [0, 3], couleur: '#808080', ici: true }))
    await zoomerCentre(page, z / 1e10)
  } else await zoomerCentre(page, z)
  return page.evaluate(() => window.__encre.etageCam().zoomTotal)
}

await jouer('BANC DU GESTE DU DÉGRADÉ (G3a)', async (j) => {
  /* ── D. le drapeau ── */
  {
    const o = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: W, h: H })
    try {
      await ouvrirMode(o.page)
      const e = await etat(o.page)
      const menu = await o.page.evaluate(() => { const b = document.getElementById('ajust-degrade'); return b === null ? 'absent' : getComputedStyle(b).display === 'none' || b.hidden ? 'caché' : 'visible' })
      j.cas('D · sans `labo=1` : aucune entrée (menu caché), G inerte', 'mode fermé · menu caché ou absent', { mode: e?.mode ?? null, menu },
        (e === null || e.mode === 'ferme') && menu !== 'visible')
    } finally {
      await o.fermer()
    }
  }

  const o = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
  const { page, cdp } = o
  try {
    const crochets = await page.evaluate(() => typeof window.__encre.degradeGeste === 'function')
    j.cas('prémisse · le geste existe (`__encre.degradeGeste`)', 'présent', crochets ? 'présent' : 'ABSENT', crochets)
    if (!crochets) return
    await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 0; c.y = c.ty = 0 })
    await dodo(page)
    const menu = await page.evaluate(() => { const b = document.getElementById('ajust-degrade'); return b !== null && !b.hidden && getComputedStyle(b).display !== 'none' })
    await ouvrirMode(page)
    const e0 = await etat(page)
    const barre = await page.evaluate(() => { const b = document.getElementById('degrade-barre'); return b !== null && b.getBoundingClientRect().height > 0 })
    j.cas('D · avec `labo=1` : l’entrée du menu existe, G ouvre le mode, sa barre se voit', 'menu · ouvert · barre', { menu, mode: e0.mode, barre }, menu && e0.mode === 'ouvert' && barre)

    /* ── 1. ×1 : A, B, un pas, le mode reste ouvert ── */
    {
      const n0 = await nbObjets(page)
      const A = [420, 380]
      const B = [860, 470]
      await geste(cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen' })
      await dodo(page)
      const es = await etat(page)
      // L'APERÇU VIVANT : à mi-chemin, la toile montre le dégradé (pas le papier) — lu
      // à la CAPTURE (ce que l'artiste voit).
      // (40 px sous la ligne A→B : la ligne de l'overlay passe au milieu exact.)
      const capt = await page.screenshot({ type: 'png', clip: { x: Math.round((A[0] + B[0]) / 2) - 2, y: Math.round((A[1] + B[1]) / 2) + 38, width: 5, height: 5 } })
      const mi = await page.evaluate(async (b64) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + b64
        await img.decode()
        const cv = document.createElement('canvas')
        cv.width = img.width
        cv.height = img.height
        const ctx = cv.getContext('2d')
        ctx.drawImage(img, 0, 0)
        const d = ctx.getImageData(2, 2, 1, 1).data
        return [d[0], d[1], d[2]]
      }, capt.toString('base64'))
      const papier = await page.evaluate(() => { const c = window.__encre.stack.background.color; return typeof c === 'number' ? [(c >> 16) & 255, (c >> 8) & 255, c & 255] : [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)) })
      j.cas('1 · l’APERÇU vivant pendant la séance : à mi-chemin, la toile n’est plus le papier', '≠ papier (> 20)', { mi, papier }, Math.max(...mi.map((v, k) => Math.abs(v - papier[k]))) > 20)
      await page.keyboard.press('Enter')
      await dodo(page, 300)
      const d = await dernier(page)
      const n1 = await nbObjets(page)
      const couleurs = await page.evaluate(() => window.__encre.state().couleurs ?? null)
      j.cas('1 · ×1 : séance ouverte au relâché, puis Terminé : UN aplat né, A et B à ±0,5 px de la pointe',
        `séance · +1 objet · |A| ≤ ${TOL} · |B| ≤ ${TOL}`, { seance: es.mode, n: n1 - n0, A: d?.A, B: d?.B, eA: d && ecart(d.A, A), eB: d && ecart(d.B, B) },
        es.mode === 'seance' && n1 - n0 === 1 && d !== null && ecart(d.A, A) <= TOL && ecart(d.B, B) <= TOL)
      j.cas('1 · la peinture : deux arrêts de couleur (courante → précédente), opaques (Q3)', '2 couleurs · opacités 1', { couleurs: d?.couleurs, opacites: d?.opacites, outil: couleurs },
        d !== null && d.couleurs.length === 2 && d.opacites.every((a) => a === 1))
      const eApres = await etat(page)
      j.cas('1 · après Terminé, le mode reste OUVERT, prêt pour un autre', 'ouvert', eApres.mode, eApres.mode === 'ouvert')
      await page.keyboard.press('Meta+z')
      await dodo(page)
      const nU = await nbObjets(page)
      await page.keyboard.press('Meta+Shift+z')
      await dodo(page)
      const nR = await nbObjets(page)
      j.cas('1 · Terminé = UN pas : un ⌘Z retire l’aplat, ⇧⌘Z le rend', `${n0} · ${n1}`, { annule: nU, retabli: nR }, nU === n0 && nR === n1)
    }

    /* ── 2. Échap ── */
    {
      const n0 = await nbObjets(page)
      await geste(cdp, droite(400, 300, 700, 500), { type: 'pen' })
      await dodo(page)
      await page.keyboard.press('Escape')
      await dodo(page)
      const e1 = await etat(page)
      const n1 = await nbObjets(page)
      j.cas('2 · Échap pendant la séance : rien au document, le mode reste ouvert', `${n0} objets · ouvert`, { n: n1, mode: e1.mode }, n1 === n0 && e1.mode === 'ouvert')
      await page.keyboard.press('Escape')
      await dodo(page)
      const e2 = await etat(page)
      j.cas('2 · Échap sans séance : le mode se ferme', 'fermé', e2.mode, e2.mode === 'ferme')
      await ouvrirMode(page)
    }

    /* ── 3. ⇧ : pas de 15° ── */
    {
      await geste(cdp, droite(400, 400, 800, 400 + 400 * Math.tan((37 * Math.PI) / 180)), { type: 'pen', modif: { shift: true } })
      await dodo(page)
      await page.keyboard.press('Enter')
      await dodo(page, 300)
      const d = await dernier(page)
      const r = d === null ? null : ((d.angle % 15) + 15) % 15
      j.cas('3 · ⇧ : l’angle A→B est un multiple de 15° (geste à 37°)', 'angle ≡ 0 (mod 15) à 10⁻⁶ près', { angle: d?.angle }, r !== null && (r < 1e-6 || 15 - r < 1e-6) && Math.abs(d.angle - 37) > 1)
    }

    /* ── 4. les poignées ── */
    {
      const A = [380, 520]
      const B = [700, 560]
      await geste(cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen' })
      await dodo(page)
      const B2 = [760, 420]
      await geste(cdp, droite(B[0], B[1], B2[0], B2[1], 16), { type: 'pen' })
      await dodo(page)
      const es = await etat(page)
      await page.keyboard.press('Enter')
      await dodo(page, 300)
      const d = await dernier(page)
      j.cas('4 · glisser la poignée B la déplace (A ne bouge pas), toujours en séance', `|A| ≤ ${TOL} · |B′| ≤ ${TOL}`, { seance: es.mode, eA: d && ecart(d.A, A), eB: d && ecart(d.B, B2) },
        es.mode === 'seance' && d !== null && ecart(d.A, A) <= TOL && ecart(d.B, B2) <= TOL)
    }

    /* ── 5. la molette pendant le glisser (et sa contre-preuve : A collée à l'écran) ── */
    for (const sabotage of [false, true]) {
      await page.evaluate((v) => window.__encre.sabotageDegradeGesteEcran?.(v), sabotage)
      const A = [500, 400]
      const monde = await page.evaluate(([x, y]) => { const c = window.__encre.camera; c.ecranVersNoeud(x, y, c.node); return [c.ptX, c.ptY, c.node] }, A)
      await geste(cdp, droite(A[0], A[1], 600, 450, 8), { type: 'pen', sansRelache: true })
      await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(640, 400, 1.5) })
      await dodo(page, 200)
      const B = [700, 500]
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: B[0], y: B[1], button: 'left', buttons: 1, pointerType: 'pen', force: 0.5 })
      await frame(page, 2)
      await relacher(cdp, B[0], B[1])
      await dodo(page)
      await page.keyboard.press('Enter')
      await dodo(page, 300)
      const d = await dernier(page)
      const Aecran = await page.evaluate(([x, y, nd]) => { const c = window.__encre.camera; c.noeudVersEcran(x, y, nd); return [c.ecrX, c.ecrY] }, monde)
      j.cas(`${sabotage ? 'CP · A collée à l’écran · ' : ''}5 · molette pendant le glisser : A reste au point MONDE de l’appui, B finit sous la pointe`, `|A| ≤ ${TOL} · |B| ≤ ${TOL}`, { eA: d && ecart(d.A, Aecran), eB: d && ecart(d.B, B) },
        d !== null && ecart(d.A, Aecran) <= TOL && ecart(d.B, B) <= TOL, sabotage ? { contrePreuve: true } : {})
      await page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.zoomAtDirect(640, 400, 1 / 1.5) })
      await dodo(page)
    }
    await page.evaluate(() => window.__encre.sabotageDegradeGesteEcran?.(false))

    /* ── 7. les sorties ── */
    {
      const n0 = await nbObjets(page)
      await geste(cdp, droite(400, 300, 650, 380), { type: 'pen' })
      await dodo(page)
      await page.keyboard.press('Meta+z')
      await dodo(page)
      const eZ = await etat(page)
      const nZ = await nbObjets(page)
      j.cas('7 · ⌘Z pendant la séance = Annuler : rien au document, le mode reste ouvert', `${n0} · ouvert`, { n: nZ, mode: eZ.mode }, nZ === n0 && eZ.mode === 'ouvert')
      await geste(cdp, droite(400, 300, 650, 380), { type: 'pen' })
      await dodo(page)
      await choisirOutil(page, 'technique')
      await dodo(page)
      const eT = await etat(page)
      const nT = await nbObjets(page)
      j.cas('7 · changer d’outil pendant la séance = Terminé implicite : l’aplat né, le mode fermé', `${n0 + 1} · fermé`, { n: nT, mode: eT.mode }, nT === n0 + 1 && eT.mode === 'ferme')
      // R7 : ouvrir un AJUSTEMENT pendant la séance = Terminé implicite, puis l'ajustement.
      await ouvrirMode(page)
      await geste(cdp, droite(420, 320, 680, 400), { type: 'pen' })
      await dodo(page)
      await page.evaluate(() => document.getElementById('btn-ajust').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })))
      await dodo(page)
      await page.click('#ajust-hsb')
      await dodo(page)
      const eR = await etat(page)
      const nR = await nbObjets(page)
      const ajust = await page.evaluate(() => { const b = document.getElementById('ajust-barre'); return b !== null && getComputedStyle(b).display !== 'none' })
      j.cas('7 · R7 : ouvrir un ajustement pendant la séance = Terminé implicite (l’aplat né, le dégradé fermé), l’ajustement ouvert', `${nT + 1} · fermé · ajustement`, { n: nR, mode: eR.mode, ajust },
        nR === nT + 1 && eR.mode === 'ferme' && ajust)
      await page.keyboard.press('Escape')
      await dodo(page)
    }

    /* ── 8. le chemin chaud ── */
    {
      const c = await page.evaluate(() => window.__encre.degradeSaisirCout?.(200000) ?? null)
      j.cas('8 · `degradeSaisir` mode FERMÉ : une comparaison de booléen', '≤ 50 ns par appel', c, c !== null && c.mode === 'ferme' && c.nsParAppel <= 50)
    }
    j.cas('aucune erreur de page (×1)', '0', o.erreurs.slice(0, 3).join(' | ') || '0', o.erreurs.length === 0)
  } finally {
    await o.fermer()
  }

  /* ── 6. le zoom profond, et 9. l'overlay borné ── */
  for (const [z, sabotage] of [[1e9, false], [1e20, false], [1e20, true]]) {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      if (!(await p.page.evaluate(() => typeof window.__encre.degradeGeste === 'function'))) {
        j.cas(`6 · ×${z.toExponential(0)} : le geste existe`, 'présent', 'ABSENT', false)
        continue
      }
      if (sabotage) await p.page.evaluate(() => window.__encre.sabotageDegradeGesteRacine(true))
      // LOIN de l'origine (12 345,678 ; −9 876,5) : en unités de RACINE, le pas f64 y
      // vaut ~2·10⁻¹² unité, soit ~10⁸ px à ×10²⁰ — la contre-preuve DÉCROCHE.
      await p.page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 12345.678; c.y = c.ty = -9876.5 })
      const atteint = await plonger(p.page, z)
      await ouvrirMode(p.page)
      const A = [430, 360]
      const B = [880, 480]
      await geste(p.cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen' })
      await dodo(p.page)
      const ov = await p.page.evaluate(() => window.__encre.degradeGeste().overlay ?? null)
      await p.page.keyboard.press('Enter')
      await dodo(p.page, 300)
      const d = await dernier(p.page)
      const nCam = await p.page.evaluate(() => window.__encre.camera.node)
      const nom = `6 · ×${z.toExponential(0)} (atteint ×${atteint.toExponential(1)}) : A et B à ±0,5 px, la zone = la vue + 32 px (±1 px), le nœud de l’aplat = celui du regard`
      const ok = d !== null && !d.injoignable && ecart(d.A, A) <= TOL && ecart(d.B, B) <= TOL && d.nd === nCam && d.ecartZone <= 1 && atteint >= z / 2
      j.cas(`${sabotage ? 'CP · poignées en unités de racine · ' : ''}${nom}`, `|A|, |B| ≤ ${TOL} · nd ${nCam}`, { eA: d && d.A && ecart(d.A, A), eB: d && d.B && ecart(d.B, B), nd: d?.nd, ecartZone: d?.ecartZone }, ok, sabotage ? { contrePreuve: true } : {})
      if (!sabotage) {
        j.cas(`9 · ×${z.toExponential(0)} : l’overlay de la séance BORNÉ (dans la vue élargie de 64 px)`, 'x ∈ [−64, W+64], y ∈ [−64, H+64]', ov,
          ov !== null && ov.x0 >= -64 && ov.y0 >= -64 && ov.x1 <= W + 64 && ov.y1 <= H + 64)
      }
      j.cas(`×${z.toExponential(0)} : aucune erreur de page`, '0', p.erreurs.slice(0, 3).join(' | ') || '0', p.erreurs.length === 0)
    } finally {
      await p.fermer()
    }
  }

  /* ── 10. le pincement : la saisie du premier doigt est abandonnée ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
      const m = main(p.cdp)
      await ouvrirMode(p.page)
      const n0 = await nbObjets(p.page)
      // (a) un doigt pose une séance neuve, un second commence le pincement.
      await m.poser(1, 500, 400)
      for (let i = 1; i <= 6; i++) await m.bouger(1, 500 + 15 * i, 400 + 8 * i)
      await dodo(p.page)
      const e1 = await etat(p.page)
      await m.poser(2, 900, 300)
      await m.bouger(2, 880, 310)
      await m.bouger(1, 600, 460)
      await dodo(p.page)
      const e2 = await etat(p.page)
      await m.lever(2)
      await m.lever(1)
      await dodo(p.page)
      const e3 = await etat(p.page)
      j.cas('10 · prémisse : le premier doigt crée une séance', 'séance', e1.mode, e1.mode === 'seance')
      j.cas('10 · le second doigt (pincement) ANNULE la séance née du premier, rien au document', `ouvert · ${n0} objets`,
        { pendant: e2.mode, apres: e3.mode, n: await nbObjets(p.page) }, e2.mode === 'ouvert' && e3.mode === 'ouvert' && (await nbObjets(p.page)) === n0)
      // (b) une séance posée au stylet, puis un doigt tire B et un second arrive.
      const A = [400, 300]
      const B = [700, 450]
      await geste(p.cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen' })
      await dodo(p.page)
      const s0 = (await etat(p.page)).seance
      await m.poser(1, B[0], B[1])
      for (let i = 1; i <= 6; i++) await m.bouger(1, B[0] + 12 * i, B[1] - 10 * i)
      await dodo(p.page)
      const s1 = (await etat(p.page)).seance
      await m.poser(2, 300, 650)
      await m.bouger(2, 320, 640)
      await dodo(p.page)
      const e4 = await etat(p.page)
      await m.lever(2)
      await m.lever(1)
      await dodo(p.page)
      const e5 = await etat(p.page)
      const bouge = s0 !== null && s1 !== null && Math.hypot(s1.bx - s0.bx, s1.by - s0.by) > 0
      const revenu = s0 !== null && e5.seance !== null && e5.seance.bx === s0.bx && e5.seance.by === s0.by && e5.seance.ax === s0.ax && e5.seance.ay === s0.ay
      j.cas('10 · un doigt tire B, un second arrive : la poignée REVIENT à sa place d’avant, la séance reste', 'B bougé puis rendu au bit · séance · saisie nulle',
        { bouge, revenu, mode: e5.mode, saisie: e4.saisie }, bouge && revenu && e5.mode === 'seance' && e4.saisie === null)
      j.cas('10 · aucune erreur de page', '0', p.erreurs.slice(0, 3).join(' | ') || '0', p.erreurs.length === 0)
    } finally {
      await p.fermer()
    }
  }

  /* ── 11. le calque actif supprimé pendant la séance ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.page.evaluate(() => window.__encre.layerHooks.onAdd())
      await dodo(p.page)
      const avant = await p.page.evaluate(() => ({ actif: window.__encre.stack.activeId, n: window.__encre.stack.layers().length }))
      await ouvrirMode(p.page)
      await geste(p.cdp, droite(400, 300, 800, 450), { type: 'pen' })
      await dodo(p.page)
      await p.page.evaluate((id) => window.__encre.layerHooks.onDelete(id), avant.actif)
      await dodo(p.page, 400)
      // La sonde elle-même lit l'aperçu : un mesh détruit la fait lever — un KO, pas un plantage du banc.
      const e = await etat(p.page).catch((err) => ({ mode: null, apercu: null, sonde: String(err).slice(0, 120) }))
      const apres = await p.page.evaluate(() => ({ actif: window.__encre.stack.activeId, n: window.__encre.stack.layers().length }))
      j.cas('11 · calque actif supprimé en séance : l’aperçu reconstruit dans le NOUVEAU calque actif, aucune erreur',
        `${avant.n - 1} calques · aperçu monté, visible, dans le calque actif · 0 erreur`, { apres, apercu: e.apercu, mode: e.mode, sonde: e.sonde, erreurs: p.erreurs.slice(0, 2) },
        apres.n === avant.n - 1 && e.mode === 'seance' && e.apercu !== null && e.apercu.monte && e.apercu.visible && !e.apercu.detruit && e.apercu.dansCalqueActif && p.erreurs.length === 0)
      await p.page.keyboard.press('Enter')
      await dodo(p.page, 300)
      const d = await p.page.evaluate(() => { const s = [...window.__encre.strokes].reverse().find((x) => !x.deleted && x.forme === 'aplat'); return s === undefined ? null : s.layerId })
      j.cas('11 · Terminé pose l’aplat dans le calque actif, sans erreur', `calque ${apres.actif} · 0`, { calque: d, erreurs: p.erreurs.length }, d === apres.actif && p.erreurs.length === 0)
    } finally {
      await p.fermer()
    }
  }

  /* ── 12. R7 : le labo coupé pendant la séance ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: W, h: H })
    try {
      const drapeau = (v) => p.page.evaluate((v) => {
        const e = document.getElementById('pref-experimental')
        if (e === null) return false
        e.checked = v
        e.dispatchEvent(new Event('change', { bubbles: true }))
        return true
      }, v)
      const okD = await drapeau(true)
      await dodo(p.page)
      await ouvrirMode(p.page)
      const n0 = await nbObjets(p.page)
      await geste(p.cdp, droite(400, 300, 800, 450), { type: 'pen' })
      await dodo(p.page)
      const e0 = await etat(p.page)
      await drapeau(false)
      await dodo(p.page)
      const e1 = await etat(p.page)
      j.cas('12 · R7 : le labo coupé en séance = Terminé implicite (l’aplat né), le mode fermé', `case · séance → fermé · ${n0 + 1} objets`,
        { okD, avant: e0.mode, apres: e1.mode, n: await nbObjets(p.page) }, okD && e0.mode === 'seance' && e1.mode === 'ferme' && (await nbObjets(p.page)) === n0 + 1)
    } finally {
      await p.fermer()
    }
  }

  /* ── 13. Alpha Lock du calque : l'aplat naît verrouillé ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await p.page.evaluate(() => { const c = window.__encre.camera; c.stopGlide(); c.x = c.tx = 0; c.y = c.ty = 0 })
      await traitEcran(p.page, [200, 312], [1000, 312], 40)
      await p.page.evaluate(() => window.__encre.layerHooks.onAlphaLock(window.__encre.stack.activeId))
      await ouvrirMode(p.page)
      await geste(p.cdp, droite(300, 250, 900, 500), { type: 'pen' })
      await dodo(p.page)
      const papier = await papierDe(p.page)
      const apercuHors = await pixel(p.page, 601, 601)
      await p.page.keyboard.press('Enter')
      await dodo(p.page, 300)
      const d = await p.page.evaluate(() => { const s = [...window.__encre.strokes].reverse().find((x) => !x.deleted && x.forme === 'aplat'); return s === undefined ? null : { alock: s.alphaLocked } })
      const hors = await pixel(p.page, 601, 601)
      const sur = await pixel(p.page, 601, 312)
      j.cas('13 · Alpha Lock du calque : l’aplat naît VERROUILLÉ, l’aperçu et la pose ne teintent que l’encre',
        'alphaLocked · hors de l’encre = papier (≤ 3), aperçu compris · sur l’encre ≠ #203040', { d, apercuHors, hors, sur, papier },
        d?.alock === true && ecartRvb(hors, papier) <= 3 && ecartRvb(apercuHors, papier) <= 3 && ecartRvb(sur, [0x20, 0x30, 0x40]) > 20)
    } finally {
      await p.fermer()
    }
  }

  /* ── 14. un export pris en séance : ni aperçu ni poignées ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await ouvrirMode(p.page)
      const A = [400, 300]
      const B = [800, 450]
      await geste(p.cdp, droite(A[0], A[1], B[0], B[1]), { type: 'pen' })
      await dodo(p.page)
      const papier = await papierDe(p.page)
      const ecranApercu = await pixel(p.page, 350, 450)
      const ecranPoignee = await pixel(p.page, A[0], A[1])
      const ex = await p.page.evaluate(([a, b]) => {
        const E = window.__encre
        E.exporter({})
        return { apercu: E.exportPixel(350, 450), poignee: E.exportPixel(a, b), taille: E.exportTaille?.() ?? null }
      }, A)
      await dodo(p.page)
      const e = await etat(p.page)
      const rvb = (q) => (q === null ? null : q.slice(0, 3))
      j.cas('14 · prémisse : à l’écran, l’aperçu et la poignée A se voient (≠ papier)', 'aperçu ≠ papier · poignée ≠ papier', { ecranApercu, ecranPoignee, papier },
        ecartRvb(ecranApercu, papier) > 20 && ecartRvb(ecranPoignee, papier) > 20)
      j.cas('14 · un export PNG pris EN SÉANCE n’a ni l’aperçu ni les poignées (le papier), et l’aperçu revient après',
        'export = papier (≤ 3) aux deux points · aperçu visible après', { export: { apercu: rvb(ex.apercu), poignee: rvb(ex.poignee) }, papier, apres: e.apercu?.visible, mode: e.mode },
        ex.apercu !== null && ex.poignee !== null && ecartRvb(rvb(ex.apercu), papier) <= 3 && ecartRvb(rvb(ex.poignee), papier) <= 3 && e.apercu?.visible === true && e.mode === 'seance')
      j.cas('14 · aucune erreur de page', '0', p.erreurs.slice(0, 3).join(' | ') || '0', p.erreurs.length === 0)
    } finally {
      await p.fermer()
    }
  }

  /* ── 15. deux captures imbriquées : le compteur ne reste pas collé ── */
  {
    const p = await ouvrir({ base: URL_TESTE, query: '?seed=1&labo=1', w: W, h: H })
    try {
      await ouvrirMode(p.page)
      await geste(p.cdp, droite(400, 300, 800, 450), { type: 'pen' })
      await dodo(p.page)
      const imbrique = await p.page.evaluate(() => {
        const E = window.__encre
        if (typeof E.surcouchesCapture !== 'function') return null
        E.surcouchesCapture(false)
        E.surcouchesCapture(false)
        const pendant = E.degradeGeste().apercu?.visible ?? null
        E.surcouchesCapture(true)
        return { pendant, apres: E.degradeGeste().apercu?.visible ?? null }
      })
      await dodo(p.page)
      const meme = (await etat(p.page)).apercu?.visible ?? null
      await p.page.keyboard.press('Escape')
      await dodo(p.page)
      await geste(p.cdp, droite(420, 320, 820, 470), { type: 'pen' })
      await dodo(p.page)
      const e = await etat(p.page)
      j.cas('15 · deux captures imbriquées : l’aperçu caché pendant, visible après ; une nouvelle séance le montre',
        'pendant caché · après visible · nouvelle séance visible', { imbrique, meme, nouvelle: e.apercu?.visible ?? null, mode: e.mode },
        imbrique !== null && imbrique.pendant === false && imbrique.apres === true && meme === true && e.mode === 'seance' && e.apercu?.visible === true)
      j.cas('15 · aucune erreur de page', '0', p.erreurs.slice(0, 3).join(' | ') || '0', p.erreurs.length === 0)
    } finally {
      await p.fermer()
    }
  }
})
