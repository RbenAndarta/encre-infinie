/**
 * BANC DE L'APERÇU DE LA GOMME PIXEL « TOUS LES CALQUES » (constat A41).
 *
 * ═══ CE QU'IL ÉPINGLE ═══
 *
 * Pendant le geste, l'aperçu de la gomme pixel ne creusait que le calque ACTIF
 * (mesuré au banc du bout gomme : encoches 289/289/0 px à l'écran), alors que le
 * relâché effaçait les trois calques de la portée — l'aperçu promettait MOINS
 * que le résultat. Voulu : l'aperçu creuse EXACTEMENT les calques que le relâché
 * effacera, et le relâché rend la dernière frame de l'aperçu, ni moins ni plus.
 *
 * ═══ LES ORACLES ═══
 *
 *  - l'APERÇU par la CAPTURE (`page.screenshot`) : il creuse par le tampon de
 *    PROFONDEUR, que l'export ne rend pas (leçon n°160 — seule la capture
 *    mesure un aperçu) ; la MÊME capture après le relâché, pour comparer à
 *    instrument égal ;
 *  - le DOCUMENT par l'EXPORT (`exporter({cadre:'vue'})`), jamais l'écran :
 *    l'anneau du curseur y serait compté (banc-gomme-destructive) ;
 *  - la PORTÉE par `__encre.porteeGomme()` : ce que le posé a latché (`geste`).
 *
 * Les trois calques portent chacun UN trait horizontal à une hauteur propre
 * (y = 380 haut, 420 milieu, 460 bas, calque du BAS actif) : une seule capture
 * lit les trois calques séparément, sans masquer personne. La gomme les
 * traverse verticalement en x = 700 ; la pointe s'arrête en y = 540, sous la
 * dernière fenêtre — l'anneau du curseur (≈ 23 px de rayon, MESURÉ : arrêtée en
 * y = 510, la pointe en mettait 31 px dans la fenêtre du bas) ne touche aucune
 * mesure.
 *
 * ⚠️ `?seed=1` : persistance coupée, le document de Reda n'est jamais touché.
 */

import { frame, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, recharger, reglerTaille, verrouEpaisseur } from './pilote.mjs'
import { cliquerReglageGomme } from './barre-pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

const SEMIS = '?seed=1'
/** Le Pinceau (opaque) à 24 px ; la gomme de 40 px le traverse de part en part. */
const TAILLE = 24
const GOMME = 40
/** Tolérance de couleur du relevé, en niveaux par canal. */
const TOL = 40
const X0 = 420
const X1 = 980
/** Les trois traits, du calque du HAUT (rang 2) au calque du BAS (rang 0, actif). */
const Y3 = [380, 420, 460]
/** Le passage de la gomme, vertical, et son jumeau miroir (axe en x = 640). */
const XG = 700
const XM = 580
const YG0 = 340
const YG1 = 540
/** Ce qui doit rester d'une encoche effacée (fraction de l'avant). */
const RESTE_MAX = 0.02
/** Ce qu'un calque épargné doit garder (fraction de l'avant). */
const GARDE_MIN = 0.95
/**
 * « Le relâché rend la dernière frame de l'aperçu » : écart permis, en px, sur
 * la ligne d'axe (201 px) et sur la fenêtre (289 px) d'un même calque.
 *
 * MESURÉ, PAS CHOISI : sur le calque ACTIF de la base (avant le correctif), la
 * ligne d'axe passe de 157 px d'encre à l'aperçu à 160-161 au relâché — une
 * encoche de 44 px à l'écran pendant le geste, de 40-41 px après la DÉCOUPE
 * (le bord MSAA d'un rejet de profondeur se lit « papier » sur ~2 px de chaque
 * côté, le bout plat d'un morceau découpé se lit « encre »). Sur le chemin de
 * BANDE (symétrie), l'écart est nul. 5 = cet écart d'anticrénelage + 1 ; une
 * encoche qui changerait de FORME le dépasse de loin (une encoche absente vaut
 * 40 px d'écart).
 */
const ECART_MAX = 5

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** Des MILLISECONDES RÉELLES : le fondu court sur l'horloge murale (n°47). */
const reposer = async (page, ms = 500) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/** Les zones d'un calque : la fenêtre au cœur de l'encoche, la ligne d'axe. */
const zonesDe = (y, xc = XG) => ({ fen: [xc - 8, y - 8, xc + 8, y + 8], axe: [xc - 100, y, xc + 100, y] })

/**
 * L'ÉCRAN — UNE capture couvrant toutes les zones, comptée en page. C'est la
 * seule sonde de l'aperçu (profondeur) ; elle sert aussi après le relâché, pour
 * que la comparaison se fasse à instrument égal.
 */
async function ecran(page, hex, zones) {
  const x0 = Math.min(...zones.map((z) => z[0]))
  const y0 = Math.min(...zones.map((z) => z[1]))
  const x1 = Math.max(...zones.map((z) => z[2]))
  const y1 = Math.max(...zones.map((z) => z[3]))
  const w = x1 - x0 + 1
  const h = y1 - y0 + 1
  const buf = await page.screenshot({ type: 'png', clip: { x: x0, y: y0, width: w, height: h } })
  return page.evaluate(
    async ([b64, larg, haut, ox, oy, zz, hx, tol]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data
      const v = parseInt(hx.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const k = cv.width / larg
      const encre = (x, y) => {
        const i = (Math.min(cv.height - 1, Math.round((y - oy) * k)) * cv.width + Math.min(cv.width - 1, Math.round((x - ox) * k))) * 4
        let m = 0
        for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(d[i + c] - enc[c]))
        return m <= tol
      }
      return zz.map((z) => {
        let n = 0
        for (let y = z[1]; y <= z[3]; y++) for (let x = z[0]; x <= z[2]; x++) if (encre(x, y)) n++
        return n
      })
    },
    [buf.toString('base64'), w, h, x0, y0, zones, hex, TOL],
  )
}

/** Le DOCUMENT dans les mêmes zones, par l'EXPORT. */
const docu = (page, hex, zones) =>
  page.evaluate(
    async ([zz, h, tol]) => {
      const E = window.__encre
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b.ok) return zz.map(() => -1)
      const v = parseInt(h.replace('#', ''), 16)
      const enc = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      const plein = (p) =>
        p !== null && Math.max(Math.abs(p[0] - enc[0]), Math.abs(p[1] - enc[1]), Math.abs(p[2] - enc[2])) <= tol
      return zz.map((f) => {
        let n = 0
        for (let y = f[1]; y <= f[3]; y++) for (let x = f[0]; x <= f[2]; x++) if (plein(E.exportPixel(x, y))) n++
        return n
      })
    },
    [zones, hex, TOL],
  )

/**
 * UN GESTE À CADENCE DE MAIN, DE CONFIANCE (CDP) : posé, puis des `mouseMoved`
 * horodatés à 240 Hz, une frame rendue tous les quatre événements (≈ 60 Hz
 * d'affichage pour 240 Hz d'entrée) — le ruban vif est donc refait au fil du
 * tracé, comme sous la main, et pas une seule fois à la fin. Pas de relâché.
 */
async function poserGeste(page, cdp, pts) {
  const t0 = Date.now() / 1000
  const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', modifiers: 0 }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', x: pts[0][0], y: pts[0][1], force: 0.6, timestamp: t0 })
  for (let i = 1; i < pts.length; i++) {
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', x: pts[i][0], y: pts[i][1], force: 0.6, timestamp: t0 + i / 240 })
    if (i % 4 === 0) await frame(page, 1)
  }
  await frame(page, 3)
  return t0 + pts.length / 240
}
async function leverGeste(cdp, x, y, t) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0, timestamp: t })
}

/* ─────────────────────────── la scène : trois calques ─────────────────────────── */

const ouvertCalques = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('calques')
    return el !== null && !el.hidden && el.getBoundingClientRect().width > 0
  })
async function panneauCalques(page, veut) {
  for (let i = 0; i < 3 && (await ouvertCalques(page)) !== veut; i++) {
    await page.click('#btn-calques')
    await page.waitForTimeout(140)
  }
  if ((await ouvertCalques(page)) !== veut) throw new Error(`le panneau Calques refuse de ${veut ? 's’ouvrir' : 'se fermer'}`)
  await frame(page, 2)
}
async function ajouterCalque(page) {
  await page.click('#calques .entete button:last-child')
  await page.waitForTimeout(160)
  await frame(page, 2)
}
async function activerCalque(page, rang) {
  await page.click(`#calques .rangée[data-stack="${rang}"]`)
  await page.waitForTimeout(140)
  await frame(page, 2)
}
const TITRE_PIXEL = 'Efface au passage, comme un pinceau (façon Procreate)'
const TITRE_TOUS =
  'La gomme mord tous les calques VISIBLES et NON VERROUILLÉS — un calque masqué ou verrouillé est épargné en silence'

/**
 * TROIS CALQUES, UN TRAIT DE PINCEAU PAR CALQUE, puis la GOMME PIXEL « tous les
 * calques » de 40 px choisie par ses contrôles, calque du BAS actif. `zoom` :
 * profondeur posée AVANT les traits, autour du centre (la gomme trace donc à la
 * même profondeur qu'eux). Rend les calques (haut → bas) et la couleur.
 */
async function troisCalques(page, { query = SEMIS, zoom = 1 } = {}) {
  await recharger(page, { query })
  if (zoom !== 1) {
    await page.evaluate((k) => {
      const c = window.__encre.camera
      c.zoomAtDirect(640, 400, k / c.zoom)
    }, zoom)
    await frame(page, 4)
  }
  await panneauCalques(page, true)
  await ajouterCalque(page)
  await ajouterCalque(page)
  await panneauCalques(page, false)
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, TAILLE)
  await verrouEpaisseur(page, false)
  const cdp = page.__cdp
  const calques = []
  for (let k = 0; k < 3; k++) {
    if (k > 0) {
      await panneauCalques(page, true)
      await activerCalque(page, 2 - k)
      await panneauCalques(page, false)
    }
    const pts = segment(X0, Y3[k], X1, Y3[k], 24, 0.9)
    const g = await obstacle(page, pts)
    if (g !== null) throw new Error(`le trait ne va pas au canvas : ${g}`)
    const t = await poserGeste(page, cdp, pts)
    await leverGeste(cdp, X1, Y3[k], t)
    await reposer(page, 300)
    calques.push(await page.evaluate(() => window.__encre.stack.activeId))
  }
  await choisirOutil(page, 'gomme')
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${TITRE_PIXEL}"]`)
  await page.waitForTimeout(120)
  // TG : la portée est au Studio, section Gomme (`cliquerReglageGomme` y va, et referme).
  await cliquerReglageGomme(page, TITRE_TOUS)
  await reglerTaille(page, GOMME)
  await frame(page, 2)
  const hex = await page.evaluate(() => {
    const S = window.__encre.strokes
    return `#${(S[S.length - 1].color >>> 0).toString(16).padStart(6, '0')}`
  })
  return { calques, hex }
}

/* ─────────────────────────────── un cas ─────────────────────────────── */

/**
 * UN COUP DE GOMME « tous les calques », mesuré à trois instants : avant, à la
 * DERNIÈRE frame de l'aperçu (pointe encore posée), et après le relâché.
 *
 * `prep(page, calques)` modifie la scène (verrou, œil, Alpha Lock, symétrie) et
 * rend les rangs (0 = haut, 1 = milieu, 2 = bas) que la portée doit MORDRE, ceux
 * qui sont MASQUÉS (absents de l'écran, mesurés au document après coup), et —
 * s'il diffère de la portée — l'EFFET attendu (rangs réellement effacés).
 */
async function unCoup(j, page, nom, { query, zoom, prep, miroir = false, instrument = false, cp = false }) {
  const { calques, hex } = await troisCalques(page, { query, zoom })
  const { mord: portee, masques = [], effet } = await prep(page, calques)
  const mord = effet ?? portee
  await frame(page, 4)
  const p = await page.evaluate(() => {
    const E = window.__encre
    const g = E.porteeGomme()
    return { mode: g.mode, reglage: g.reglage, portee: g.portee, actif: E.stack.activeId, composite: E.stack.isComposite }
  })
  const porteeAttendue = portee.map((r) => calques[r]).sort((a, b) => a - b)
  const porteeVue = [...(p.portee ?? [p.actif])].sort((a, b) => a - b)
  const premisse = p.mode === 'pixel' && p.reglage === 'tous' && p.actif === calques[2] &&
    JSON.stringify(porteeVue) === JSON.stringify(porteeAttendue)
  j.cas(`${nom} · prémisse (gomme pixel « tous », calque du bas actif, portée = rangs ${portee.join(',')})`,
    `portée ${JSON.stringify(porteeAttendue)}`, { ...p, porteeVue }, premisse)
  if (!premisse) return

  const xs = miroir ? [XG, XM] : [XG]
  const zones = []
  for (const y of Y3) for (const xc of xs) { const z = zonesDe(y, xc); zones.push(z.fen, z.axe) }
  /** Rang r, passage i : indices de ses deux zones dans `zones`. */
  const iz = (r, i) => (r * xs.length + i) * 2

  /** `A41_CAPTURES=<dossier>` : la scène aux trois instants, en PNG, pour l'œil. */
  const cliche = async (quand) => {
    const dir = process.env.A41_CAPTURES
    if (dir === undefined) return
    const fichier = `${dir}/${nom.replace(/[^\p{L}\p{N}]+/gu, '-')}-${quand}.png`
    await page.screenshot({ path: fichier, clip: { x: 540, y: 330, width: 320, height: 200 } })
  }
  const av = await ecran(page, hex, zones)
  await cliche('1-avant')
  const pts = segment(XG, YG0, XG, YG1, 30, 0.6)
  const g = await obstacle(page, pts)
  if (g !== null) throw new Error(`la gomme ne va pas au canvas : ${g}`)
  const t = await poserGeste(page, page.__cdp, pts)
  const latch = await page.evaluate(() => window.__encre.porteeGomme().geste)
  const vu = await ecran(page, hex, zones)
  await cliche('2-apercu')
  await leverGeste(page.__cdp, XG, YG1, t)
  await reposer(page, 600)
  const ap = await ecran(page, hex, zones)
  await cliche('3-relache')
  // Le document : les calques masqués sont rallumés AVANT l'export (l'export
  // « vue » ne rend que le visible) — c'est ce qui prouve qu'ils sont épargnés.
  if (masques.length > 0) {
    await page.evaluate((ids) => { for (const id of ids) window.__encre.stack.setVisible(id, true) }, masques.map((r) => calques[r]))
    await reposer(page, 300)
  }
  const dc = await docu(page, hex, zones)

  /**
   * LE JUGEMENT, séparé des mesures : la contre-preuve d'instrument le rejoue
   * sur les MÊMES mesures avec une portée fausse (premier cas de `CAS`).
   */
  const efface = (n, ref) => n >= 0 && n <= RESTE_MAX * ref
  const garde = (n, ref) => n >= GARDE_MIN * ref
  const juger = (mordus) => {
    let apercu = true
    let doc = true
    let egal = true
    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < xs.length; i++) {
        const f = iz(r, i)
        const a = f + 1
        const doitMordre = mordus.includes(r)
        if (!masques.includes(r)) {
          if (doitMordre ? !efface(vu[f], av[f]) : !garde(vu[f], av[f])) apercu = false
          if (Math.abs(ap[f] - vu[f]) > ECART_MAX || Math.abs(ap[a] - vu[a]) > ECART_MAX) egal = false
        }
        // Un calque masqué n'a pas d'« avant » à l'écran : sa fenêtre pleine
        // (17 × 17) est la référence.
        const refDoc = masques.includes(r) ? 289 : av[f]
        if (doitMordre ? !efface(dc[f], refDoc) : !garde(dc[f], refDoc)) doc = false
      }
    }
    return { apercu, doc, egal }
  }
  const lignes = []
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < xs.length; i++) {
      const f = iz(r, i)
      const a = f + 1
      const lieu = `${['haut', 'milieu', 'bas'][r]}${xs.length > 1 ? (i === 0 ? '·x700' : '·x580') : ''}`
      const vus = masques.includes(r) ? 'masqué' : `${av[f]}→${vu[f]}→${ap[f]} (axe ${av[a]}→${vu[a]}→${ap[a]})`
      lignes.push(`${lieu} ${vus} doc ${dc[f]}`)
    }
  }
  const v = juger(mord)
  const latchOk = JSON.stringify([...(latch ?? [p.actif])].sort((x, y) => x - y)) === JSON.stringify(porteeAttendue)
  const o = cp ? { contrePreuve: true } : {}
  j.note(`${nom} : fenêtre avant→aperçu→relâché (ligne d’axe) · ${lignes.join(' · ')}`)
  j.cas(`${nom} · pendant le geste, l’APERÇU creuse exactement les calques de la portée`,
    `rangs ${mord.join(',')} effacés (≤ ${RESTE_MAX * 100} %), les autres gardés (≥ ${GARDE_MIN * 100} %) · latch ${JSON.stringify(porteeAttendue)}`,
    { latch, apercu: vu.filter((_, k) => k % 2 === 0) }, v.apercu && latchOk, o)
  /**
   * LA FORME DE L'ENCOCHE, pas seulement sa présence : sur chaque autre calque
   * mordu, la ligne d'axe de l'aperçu doit valoir celle du calque ACTIF (même
   * géométrie partagée, même profondeur) à 1 px près. C'est ce qui dit que le
   * calque voisin voit LE ruban, pas un ruban à peu près.
   */
  if (mord.includes(2) && mord.length > 1) {
    let forme = true
    for (const r of mord) {
      if (r === 2 || masques.includes(r)) continue
      for (let i = 0; i < xs.length; i++) if (Math.abs(vu[iz(r, i) + 1] - vu[iz(2, i) + 1]) > 1) forme = false
    }
    j.cas(`${nom} · l’aperçu creuse sur chaque calque la MÊME encoche que sur le calque actif`,
      'ligne d’axe = celle de l’actif ± 1 px', { axes: vu.filter((_, k) => k % 2 === 1) }, forme)
  }
  j.cas(`${nom} · au relâché, le DOCUMENT efface exactement les mêmes calques`,
    `rangs ${mord.join(',')} effacés, les autres intacts`, { doc: dc.filter((_, k) => k % 2 === 0) }, v.doc)
  j.cas(`${nom} · au relâché, l’écran rend la DERNIÈRE frame de l’aperçu (ni moins, ni plus)`,
    `|relâché − aperçu| ≤ ${ECART_MAX} px par fenêtre et par ligne d’axe`,
    { apercu: vu, relache: ap }, v.egal, o)
  /**
   * CONTRE-PREUVE D'INSTRUMENT : les MÊMES mesures, jugées contre la promesse
   * d'avant le correctif — « l'aperçu ne creuse que le calque ACTIF ». Si
   * l'oracle l'acceptait aussi, il ne distinguerait pas le défaut de sa cure.
   */
  if (instrument) {
    j.cas(`${nom} · l’oracle d’aperçu REFUSE « seul le calque actif est creusé »`, 'aperçu jugé faux',
      { apercu: vu.filter((_, k) => k % 2 === 0) }, juger([2]).apercu, { contrePreuve: true })
  }
}

/* ─────────────────────────── les sorties du geste ─────────────────────────── */

/** Les trois fenêtres (une par calque), sur l'axe du passage. */
const FENETRES = Y3.map((y) => zonesDe(y).fen)
const tous = (ns, refs, pred) => ns.every((n, k) => pred(n, refs[k]))
const efface3 = (n, ref) => n >= 0 && n <= RESTE_MAX * ref
const garde3 = (n, ref) => n >= GARDE_MIN * ref

/**
 * ÉCHAP PENDANT LE GESTE (leçon n°49 : un état de geste se remet à faux sur
 * CHAQUE sortie). `cancelStroke` éteint le ruban ; les sœurs doivent s'éteindre
 * avec lui, sur les trois calques — une sœur oubliée laisserait un trou VIF sur
 * un calque voisin, sans rien au document.
 */
async function sortieEchap(j, page, cp = false) {
  const nom = 'Échap pendant le geste'
  const { hex } = await troisCalques(page)
  const av = await ecran(page, hex, FENETRES)
  const pts = segment(XG, YG0, XG, YG1, 30, 0.6)
  const t = await poserGeste(page, page.__cdp, pts)
  const vu = await ecran(page, hex, FENETRES)
  await page.keyboard.press('Escape')
  await frame(page, 4)
  const ec = await ecran(page, hex, FENETRES)
  await leverGeste(page.__cdp, XG, YG1, t)
  await reposer(page, 400)
  const ap = await ecran(page, hex, FENETRES)
  const dc = await docu(page, hex, FENETRES)
  const d = await page.evaluate(() => ({ bandes: window.__encre.strokes.filter((s) => !s.deleted && s.erase).length }))
  j.note(`${nom} : avant ${av.join('/')} → aperçu ${vu.join('/')} → Échap ${ec.join('/')} → relâché ${ap.join('/')} · doc ${dc.join('/')} · bandes ${d.bandes}`)
  j.cas(`${nom} · prémisse : l’aperçu creusait les trois calques`, 'trois encoches vides', vu, tous(vu, av, efface3))
  j.cas(`${nom} · l’aperçu s’éteint sur les TROIS calques, le relâché qui suit ne pose rien`,
    'trois fenêtres pleines à l’écran (Échap, relâché) et au document · 0 bande',
    { echap: ec, relache: ap, doc: dc, bandes: d.bandes },
    tous(ec, av, garde3) && tous(ap, av, garde3) && tous(dc, av, garde3) && d.bandes === 0,
    cp ? { contrePreuve: true } : {})
}

/**
 * ⌘Z / ⇧⌘Z APRÈS LE RELÂCHÉ — le relâché est inchangé par ce correctif, mais le
 * protocole (n°41) le rejoue : UN pas rend l'encre des trois calques, le pas
 * suivant la ré-efface, au pixel de l'écran comme au document.
 */
async function annulerRetablir(j, page) {
  const nom = '⌘Z puis ⇧⌘Z'
  const { hex } = await troisCalques(page)
  const av = await ecran(page, hex, FENETRES)
  const pts = segment(XG, YG0, XG, YG1, 30, 0.6)
  const t = await poserGeste(page, page.__cdp, pts)
  await leverGeste(page.__cdp, XG, YG1, t)
  await reposer(page, 600)
  const ap = await ecran(page, hex, FENETRES)
  await page.keyboard.press('Meta+z')
  await reposer(page, 600)
  const un = await ecran(page, hex, FENETRES)
  const unDoc = await docu(page, hex, FENETRES)
  await page.keyboard.press('Meta+Shift+z')
  await reposer(page, 600)
  const re = await ecran(page, hex, FENETRES)
  const reDoc = await docu(page, hex, FENETRES)
  j.note(`${nom} : avant ${av.join('/')} → relâché ${ap.join('/')} → ⌘Z ${un.join('/')} (doc ${unDoc.join('/')}) → ⇧⌘Z ${re.join('/')} (doc ${reDoc.join('/')})`)
  j.cas(`${nom} · prémisse : le relâché a effacé les trois calques`, 'trois encoches vides', ap, tous(ap, av, efface3))
  j.cas(`${nom} · UN ⌘Z rend l’encre des TROIS calques (écran et document)`, 'trois fenêtres pleines',
    { ecran: un, doc: unDoc }, tous(un, av, garde3) && tous(unDoc, av, garde3))
  j.cas(`${nom} · ⇧⌘Z ré-efface les TROIS calques (écran et document)`, 'trois encoches vides',
    { ecran: re, doc: reDoc }, tous(re, av, efface3) && tous(reDoc, av, efface3))
}

/* ─────────────────────────────── les cas ─────────────────────────────── */

const setStack = (page, op, rangs, calques, v) =>
  page.evaluate(([o, ids, val]) => { for (const id of ids) window.__encre.stack[o](id, val) }, [op, rangs.map((r) => calques[r]), v])

const CAS = [
  ['trois calques ×1', { instrument: true, prep: async () => ({ mord: [0, 1, 2] }) }],
  ['calque du HAUT verrouillé', {
    prep: async (page, c) => { await setStack(page, 'setLocked', [0], c, true); return { mord: [1, 2] } },
  }],
  ['calque du MILIEU masqué', {
    prep: async (page, c) => { await setStack(page, 'setVisible', [1], c, false); return { mord: [0, 2], masques: [1] } },
  }],
  // L'Alpha Lock N'EXCLUT PAS un calque de la portée (`porteeGomme` ne lit que le
  // verrou et l'œil) : il est mordu au relâché, il doit l'être dans l'aperçu.
  ['calque du HAUT sous Alpha Lock', {
    prep: async (page, c) => { await setStack(page, 'setAlphaLock', [0], c, true); return { mord: [0, 1, 2] } },
  }],
  ['zoom ×10⁶', { zoom: 1e6, prep: async () => ({ mord: [0, 1, 2] }) }],
  // DENSE : les trois calques posés par-dessus un document de 8 000 traits.
  ['dense (?seed=8000)', { query: '?seed=8000', prep: async () => ({ mord: [0, 1, 2] }) }],
  // LEGACY : la gomme pixel y est INERTE par construction (`mountStroke` ne monte
  // pas ses bandes, faute de profondeur — main.ts). La portée est la même, mais
  // l'effet attendu est NUL, au relâché comme dans l'aperçu : rien de promis,
  // rien d'effacé, sur aucun calque — les sœurs n'y ajoutent aucune promesse.
  ['legacy (?legacy=1)', { query: '?seed=1&legacy=1', prep: async () => ({ mord: [0, 1, 2], effet: [] }) }],
  // SYMÉTRIE : axe vertical au centre (x = 640) — la gomme en x = 700 creuse son
  // jumeau en x = 580, sur les trois calques au relâché (`emettreRepliques` →
  // `bandesSoeurs`) ; l'aperçu doit creuser les deux passages sur les trois.
  ['symétrie verticale', {
    miroir: true,
    prep: async (page) => {
      await page.evaluate(() => {
        const [wx, wy] = window.__encre.camera.screenToWorld(640, 400)
        window.__encre.guidesOps.mode('symetrie', { x: wx, y: wy })
        window.__encre.guidesOps.sym('v')
      })
      await frame(page, 6)
      return { mord: [0, 1, 2] }
    },
  }],
]

const filtre = process.env.A41_CAS ?? ''
/**
 * `A41_CONTRE_PREUVE=<sabotage>` : le banc est joué contre un build SABOTÉ, et
 * les cas que ce sabotage doit faire tomber deviennent des contre-preuves.
 *  - `portee` : l'aperçu décide sa portée par SA PROPRE règle (tous les calques
 *    visibles) au lieu du latch qu'il partage avec le relâché → les cas du
 *    calque VERROUILLÉ ;
 *  - `echap` : `cancelStroke` n'éteint plus les sœurs → le cas Échap.
 */
const saboteur = process.env.A41_CONTRE_PREUVE ?? ''

await jouer('BANC — l’aperçu de la gomme pixel « tous les calques » (A41)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS })
  page.__cdp = cdp
  try {
    for (const [nom, o] of CAS) {
      if (filtre !== '' && !nom.includes(filtre)) continue
      await unCoup(j, page, nom, { ...o, cp: saboteur === 'portee' && nom.includes('verrouillé') })
    }
    if (filtre === '' || 'Échap'.includes(filtre)) await sortieEchap(j, page, saboteur === 'echap')
    if (filtre === '' || '⌘Z'.includes(filtre)) await annulerRetablir(j, page)
    j.cas('aucune erreur de page', '0', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
