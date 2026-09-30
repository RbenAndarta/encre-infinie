/**
 * BANC DE L'OPACITÉ DU TRAIT DOUX (moteur de brosses, tranche D2) — pression →
 * opacité, vitesse → opacité, fondus d'extrémité et atténuation, FIGÉS par point
 * dans le canal `opa` du trait. Joué au vrai Chrome (headless), par de vrais
 * gestes (CDP, stylet), lu au TAMPON PRÉSENTÉ ; la partie (L) est géométrique,
 * en Node.
 *
 *  (O) L'OPACITÉ SUIT LA PRESSION — sur le DOCUMENT (le canal existe, un nombre
 *      par point, égal à la pression courbée rangée au point) ET au RENDU : la
 *      couverture lue au centre du trait (dureté 0 : M = o au cœur) suit le canal
 *      à 0,03 près, du léger au plein ; et l'écart à l'ORACLE f64 (`couverture`,
 *      sur les éléments exacts que le mesh porte, `__encre.doux`) ≤ 2/255 hors
 *      bande. ROUGE SUR LA BASE : aucune brosse n'y fait varier l'opacité.
 *  (V) VIF ≡ POSÉ : pression, fondus et atténuation armés, un trait long — 0 px
 *      entre la dernière frame du trait en cours et le posé, et le mesh du vif
 *      est CÉDÉ (un transfert). Un trait COURT avec fondus : au relâché, jamais
 *      moins d'encre que la dernière frame (les fondus se proportionnent au trait
 *      — leçon n°166 — et n'ajoutent que de l'encre), et pas de transfert.
 *  (C) COUPÉ AU LASSO PUIS RECOLLÉ : lasso partiel (le trait doux est pris
 *      ENTIER, D1), « Couper → calque » : l'encre recollée sur le nouveau calque
 *      est celle d'avant AU PIXEL (composite des deux côtés), le canal de la
 *      copie est celui du trait ; ⌘Z au pixel. Puis ⌘A, huit rotations de 45° :
 *      le canal est le MÊME objet tout du long (une transformation ne le
 *      recalcule pas), huit ⌘Z au pixel.
 *  (P) PERSISTANCE : rechargement (IndexedDB) et aller-retour `.encre` AU PIXEL,
 *      canal relu égal au bit. Un trait à canal fait monter la base en V2 et
 *      écrire le `.encre` en V2 (doctrine R9 : refuser plutôt que perdre en
 *      silence — comme un aplat, ColorDrop T2). Un canal abîmé dans le fichier
 *      (`opaOff` mal aligné) s'importe sans exception, écarté et NOMMÉ. Le RÉSIDU
 *      nommé — `d046684`, T2 seul, accepte la v2 sans connaître le canal — est
 *      imprimé, jamais un vert.
 *  (M) LE BUILD D'AVANT LES GENRES REFUSE (même origine, donc même IndexedDB) :
 *      servi sous `/avant/` à côté de l'arbre sous `/patch/`, il REFUSE la base v2
 *      (écriture coupée, rien chargé, bandeau) sans rien y écrire, et refuse le
 *      `.encre` v2 « version plus récente » ; l'arbre rouvre ensuite le document
 *      intact, canal compris.
 *  (T) AUCUN TRAIT DOUX EXISTANT NE CHANGE : des traits doux de D1 tracés sur le
 *      TÉMOIN (HEAD d'avant la tranche), exportés, importés des deux côtés —
 *      empreintes égales ; et un trait doux NEUF aux réglages d'usine ne porte
 *      ni canal ni `opacite` (sa brosse est celle de D1, champ pour champ).
 *  (L) LE COÛT DE LA FRAME DU VIF (Node) : ligne centrale → éléments → cellules
 *      → lot, sur un geste de 1 000 points, avec et sans canal — p95 ≤ 2 ms (le
 *      critère A3 de D1), et le nombre d'éléments ; un canal constant rend une
 *      opacité constante sur la ligne lissée, une rampe une rampe. Et la MASSE
 *      PERÇUE du champ lointain (`opaciteMoyenne`, tiles.ts) contre l'opacité du
 *      mesh le long de sa ligne lissée, sur des gestes « minimum jerk » à 120 Hz
 *      (départ et arrivée lents) : ≤ 3 % d'écart — la moyenne PAR POINT (la
 *      formule d'avant la garde) doit y tomber.
 *
 * CONTRE-PREUVES (leçon n°95) : un décalage d'un pixel se voit (V, C, P) ; un
 * canal inversé ne suit pas la couverture lue (O) ; l'oracle faussé de 3 % tombe
 * (O) ; la queue d'un canal constant ne vaut pas une rampe (L). Le SABOTAGE
 * « canal recalculé à la relecture au lieu d'être relu » se joue en servant un
 * arbre saboté sur `ENCRE_URL` : (P) doit y tomber.
 *
 *     ENCRE_URL=http://localhost:5481/ ENCRE_TEMOIN_URL=http://localhost:5480/ npm run banc:couverture-opacite
 *     ENCRE_MO_PATCH=http://127.0.0.1:5483/patch/ ENCRE_MO_AVANT=http://127.0.0.1:5483/avant/ …   ((M) : deux builds, UNE origine)
 *     BANC_SEUL=O,V …   (sections)
 *     ENCRE_MODE=composite | legacy …   ((O) dans chaque mode de composition, leçon n°27)
 */

import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'
import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, cliquerBarreSelection } from './pilote.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const TEMOIN = process.env.ENCRE_TEMOIN_URL ?? null
/** (M) : l'arbre et le build d'AVANT LES GENRES (bbcef8b), servis sur la MÊME origine (même IndexedDB). */
const MO_PATCH = process.env.ENCRE_MO_PATCH ?? null
const MO_AVANT = process.env.ENCRE_MO_AVANT ?? null
const SEUL = process.env.BANC_SEUL?.split(',') ?? null
/** `ENCRE_MODE=direct` (défaut) | `composite` | `legacy` — pour (O), comme `banc:couverture-pixi`. */
const MODE = process.env.ENCRE_MODE ?? 'direct'
const joue = (k) => SEUL === null || SEUL.includes(k)
const W = 1200
const H = 800
const R = { x: 150, y: 250, w: 900, h: 300 }

/* ───────────────────────────── instruments ───────────────────────────── */

async function capturer(page, r = R) {
  const b64 = await page.evaluate((r) => {
    const E = window.__encre
    const gl = E.gl
    E.app.render()
    const px = new Uint8Array(r.w * r.h * 4)
    gl.readPixels(r.x, gl.drawingBufferHeight - r.y - r.h, r.w, r.h, gl.RGBA, gl.UNSIGNED_BYTE, px)
    let s = ''
    for (let i = 0; i < px.length; i += 0x8000) s += String.fromCharCode(...px.subarray(i, i + 0x8000))
    return btoa(s)
  }, r)
  const brut = Buffer.from(b64, 'base64')
  const out = new Uint8ClampedArray(r.w * r.h * 4)
  for (let j = 0; j < r.h; j++) {
    const src = (r.h - 1 - j) * r.w * 4
    for (let k = 0; k < r.w * 4; k++) out[j * r.w * 4 + k] = brut[src + k]
  }
  return out
}
const px = (img, x, y, r = R) => {
  const p = ((y - r.y) * r.w + (x - r.x)) * 4
  return [img[p], img[p + 1], img[p + 2]]
}
function differents(a, b, decalage = 0, r = R) {
  let n = 0
  for (let j = 0; j < r.h; j++) {
    for (let i = decalage; i < r.w; i++) {
      const p = (j * r.w + i) * 4
      const q = (j * r.w + i - decalage) * 4
      if (a[p] !== b[q] || a[p + 1] !== b[q + 1] || a[p + 2] !== b[q + 2]) n++
    }
  }
  return n
}
const ecart = (a, b) => Math.max(...a.map((v, k) => Math.abs(v - b[k])))
async function stable(page, r = R) {
  let prec = null
  for (let k = 0; k < 40; k++) {
    await page.waitForTimeout(120)
    await frame(page, 3)
    const c = await capturer(page, r)
    if (prec !== null && differents(c, prec, 0, r) === 0) return c
    prec = c
  }
  return prec
}
/** Couverture LUE à l'écran : (papier − pixel) / (papier − encre), sur la composante la plus contrastée. */
function couvertureLue(pixel, papier, encre) {
  let k = 0
  for (let c = 1; c < 3; c++) if (Math.abs(papier[c] - encre[c]) > Math.abs(papier[k] - encre[k])) k = c
  return (papier[k] - pixel[k]) / (papier[k] - encre[k])
}
const hexRgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))

/** Réglages d'opacité par la façade du modèle (le Studio écrit par le même setter). Rend faux si la tranche est absente (témoin). */
async function reglerOpacite(page, r) {
  return page.evaluate((r) => {
    const t = window.__encre.tools
    if (typeof t.setOpacite !== 'function') return false
    for (const [k, v] of Object.entries(r)) t.setOpacite(k, v)
    return true
  }, r)
}

/** Le dernier trait vivant, lu sur le DOCUMENT (leçon n°48). */
const dernierTrait = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const vivants = E.strokes.filter((s) => !s.deleted)
    const s = vivants[vivants.length - 1]
    if (!s) return null
    return {
      id: s.id,
      n: s.points.length / 3,
      opa: s.opa === undefined ? null : Array.from(s.opa),
      pression: Array.from({ length: s.points.length / 3 }, (_, i) => s.points[i * 3 + 2]),
      couverture: s.brush.couverture ?? null,
      couleur: s.color,
      mesh: s.mesh?.constructor?.name ?? null,
    }
  })

/** Le trait doux à la pression en RAMPE (du léger au plein), horizontal, stylet. */
const rampe = (x0, x1, y, n, p0, p1) => {
  const pts = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    pts.push([x0 + (x1 - x0) * t, y, p0 + (p1 - p0) * t])
  }
  return pts
}
/** Un geste courbe à pression ondulante (le glacis d'une main réelle). */
const ondule = (x0, y0, x1, n) => {
  const pts = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    pts.push([x0 + (x1 - x0) * t, y0 + 40 * Math.sin(t * Math.PI * 2), 0.55 + 0.35 * Math.sin(t * Math.PI * 3)])
  }
  return pts
}

/**
 * Le module de couverture en Node (l'oracle, et la chaîne du vif pour (L)).
 * `BANC_SOURCES` : l'arbre dont on lit `src/` (défaut : celui de ce banc) — le
 * TÉMOIN pour jouer (L) rouge sur la base, où le module d'opacité n'existe pas.
 */
async function modules() {
  const src = process.env.BANC_SOURCES ?? RACINE
  const tmp = mkdtempSync(join(tmpdir(), 'banc-couverture-opacite-'))
  const pont = join(tmp, 'pont.ts')
  const opacite = existsSync(join(src, 'src/couverture/opacite.ts'))
  writeFileSync(
    pont,
    `export * from '${join(src, 'src/couverture/oracle')}'\nexport * from '${join(src, 'src/couverture/modele')}'\n` +
      (opacite ? `export * as Opa from '${join(src, 'src/couverture/opacite')}'\n` : 'export const Opa = null\n') +
      `export { ligneCentraleDans } from '${join(src, 'src/tessellate')}'\n` +
      `export { avancerSuivi, debut as debutSuivi, nouveauSuivi } from '${join(src, 'src/dynamics')}'\n`,
  )
  const esbuild = await import('esbuild')
  await esbuild.build({ entryPoints: [pont], bundle: true, format: 'esm', platform: 'node', outfile: join(tmp, 'm.mjs'), logLevel: 'warning' })
  return import(join(tmp, 'm.mjs'))
}

/** L'oracle sur une région capturée (repris de `banc:couverture-pixi`) : écarts en niveaux hors bande. */
function juger(Mod, sonde, r, img, plafondFausse = 1, fondConnu = null) {
  const el = { n: sonde.n, d: Float64Array.from(sonde.d), corde: sonde.corde }
  const rendu = { durete: sonde.durete, plafond: sonde.plafond * plafondFausse, accumulation: sonde.accumulation }
  const res = sonde.resolution
  const pixel = 1 / (sonde.echelle * res)
  const cos = Math.cos(-sonde.rotation)
  const sin = Math.sin(-sonde.rotation)
  const col = [(sonde.teinte >> 16) & 255, (sonde.teinte >> 8) & 255, sonde.teinte & 255].map((v) => v / 255)
  const local = (i, j) => {
    const cx = (r.x + i + 0.5) / res - sonde.pos[0]
    const cy = (r.y + j + 0.5) / res - sonde.pos[1]
    return [(cx * cos - cy * sin) / sonde.echelle, (cx * sin + cy * cos) / sonde.echelle]
  }
  const Ms = new Float64Array(r.w * r.h)
  let fond = null
  for (let j = 0; j < r.h; j++) {
    for (let i = 0; i < r.w; i++) {
      const [lx, ly] = local(i, j)
      const m = Mod.couverture(el, null, 0, el.n, lx, ly, pixel, rendu)
      Ms[j * r.w + i] = m
      if (m === 0 && fond === null) {
        const p = (j * r.w + i) * 4
        fond = [img[p] / 255, img[p + 1] / 255, img[p + 2] / 255]
      }
    }
  }
  // En plongée la région peut être toute encrée : le papier lu à ×1 sur le même document.
  if (fond === null && fondConnu !== null) fond = fondConnu.map((v) => v / 255)
  if (fond === null) return { erreur: 'aucun pixel de papier', horsBande: { max: Infinity } }
  const e = { horsBande: { max: 0, nSup2: 0 }, bande: { max: 0 }, encre: 0 }
  for (let j = 0; j < r.h; j++) {
    for (let i = 0; i < r.w; i++) {
      const m = Ms[j * r.w + i]
      if (m > 0) e.encre++
      const p = (j * r.w + i) * 4
      let d = 0
      for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(img[p + c] - (fond[c] + (col[c] - fond[c]) * m) * 255))
      const [lx, ly] = local(i, j)
      const bande = (m > 0 || Mod.couverture(el, null, 0, el.n, lx, ly, pixel, rendu, 1) > 0) && Mod.oracleBande(el, rendu, lx, ly, pixel)
      const b = bande ? e.bande : e.horsBande
      if (d > b.max) b.max = d
      if (!bande && d > 2) e.horsBande.nSup2++
    }
  }
  e.horsBande.max = +e.horsBande.max.toFixed(3)
  e.bande.max = +e.bande.max.toFixed(3)
  return e
}

/** Empreinte du tampon présenté entier (FNV-1a), rendue dans la même tâche — `banc:couverture-temoin`. */
const empreinte = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const gl = E.gl
    E.app.render()
    const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
    gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px)
    let h = 0x811c9dc5
    for (let i = 0; i < px.length; i++) {
      h ^= px[i]
      h = Math.imul(h, 0x01000193)
    }
    return (h >>> 0).toString(16)
  })
async function converger(page) {
  let prec = null
  let stables = 0
  for (let k = 0; k < 80; k++) {
    await frame(page, 4)
    await page.waitForTimeout(120)
    const e = await empreinte(page)
    stables = e === prec ? stables + 1 : 0
    prec = e
    if (stables >= 2) return e
  }
  return `instable:${prec}`
}

await jouer('BANC DE L’OPACITÉ DU TRAIT DOUX (D2)', async (j) => {
  const Mod = await modules()

  /* ─────────────── (O) l'opacité suit la pression : document, rendu, oracle ─────────────── */
  if (joue('O')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: MODE === 'legacy' ? '?seed=0&legacy=1&labo=1' : '?seed=0&labo=1', w: W, h: H })
    try {
      // MODES DE COMPOSITION (leçon n°27) : `ENCRE_MODE=composite` ajoute un calque
      // AVANT de peindre, `legacy` sert `?legacy=1` (le trait doux dans le
      // conteneur des meshes, sans flux).
      if (MODE === 'composite') {
        await page.evaluate(() => window.__encre.layerHooks.onAdd())
        await frame(page, 3)
      }
      const composite = await page.evaluate(() => window.__encre.state().composite)
      j.cas(`(O) prémisse · mode ${MODE}`, MODE === 'composite' ? 'composite' : 'direct', composite ? 'composite' : 'direct', composite === (MODE === 'composite'))
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => {
        window.__encre.tools.setFacet('size', 40)
        window.__encre.tools.setDurete(0)
      })
      const regle = await reglerOpacite(page, { pression: 1 })
      j.note(regle ? 'Pression → opacité réglée à 100 %' : 'setOpacite ABSENT (témoin ?) : aucun réglage d’opacité')
      const papier = px(await stable(page), 600, 400)
      await geste(cdp, rampe(250, 950, 400, 120, 0.15, 1), { type: 'pen' })
      const img = await stable(page)
      const t = await dernierTrait(page)
      const aCanal = t !== null && t.opa !== null && t.opa.length === t.n
      let pireCanal = Infinity
      if (aCanal) {
        pireCanal = 0
        for (let i = 0; i < t.n; i++) pireCanal = Math.max(pireCanal, Math.abs(t.opa[i] - t.pression[i]))
      }
      j.cas('(O) document : le trait porte un canal d’opacité, un nombre par point, égal à la pression courbée rangée au point (100 %)',
        'canal de n valeurs, écart ≤ 1e-6', { n: t?.n, canal: t?.opa?.length ?? null, pire: pireCanal }, aCanal && pireCanal <= 1e-6)
      // Rendu : la couverture au CENTRE du trait (M = o, dureté 0) contre le canal interpolé à la même abscisse d'écran.
      const attendus = await page.evaluate((id) => {
        const E = window.__encre
        const s = E.strokes[id]
        const n = s.points.length / 3
        const xs = []
        for (let i = 0; i < n; i++) xs.push(E.camera.worldToScreenX(s.originX + s.points[i * 3] / s.drawZoom, s.originY + s.points[i * 3 + 1] / s.drawZoom))
        const at = (x) => {
          if (s.opa === undefined) return 1
          let i = 0
          while (i + 2 < n && xs[i + 1] < x) i++
          const t = Math.max(0, Math.min(1, (x - xs[i]) / (xs[i + 1] - xs[i] || 1)))
          return s.opa[i] + (s.opa[i + 1] - s.opa[i]) * t
        }
        const out = []
        for (let x = 320; x <= 880; x += 70) out.push([x, at(x)])
        return out
      }, t.id)
      const encre = hexRgb(t.couleur)
      const lus = attendus.map(([x, o]) => ({ x, attendu: +o.toFixed(3), lu: +couvertureLue(px(img, x, 400), papier, encre).toFixed(3) }))
      const pire = Math.max(...lus.map((l) => Math.abs(l.lu - l.attendu)))
      const croissant = lus.every((l, k) => k === 0 || l.lu >= lus[k - 1].lu - 0.01)
      const rapport = lus[lus.length - 1].lu / Math.max(1e-3, lus[0].lu)
      j.cas('(O) rendu : la couverture au cœur suit le canal, du léger au plein (écart ≤ 0,03, croissante, ×2,5 au moins)',
        'écart ≤ 0,03 · croissante · fin/début ≥ 2,5', { pire: +pire.toFixed(3), rapport: +rapport.toFixed(2), lus }, pire <= 0.03 && croissant && rapport >= 2.5)
      // Contre-preuve de l'instrument : le canal INVERSÉ ne suit pas la couverture lue.
      const pireInverse = Math.max(...lus.map((l, k) => Math.abs(l.lu - lus[lus.length - 1 - k].attendu)))
      j.cas('(O) contre-preuve : le canal inversé suit la couverture lue', 'écart ≤ 0,03', +pireInverse.toFixed(3), pireInverse <= 0.03, { contrePreuve: true })
      // L'oracle f64 sur les éléments EXACTS du mesh (opacités des deux bouts comprises).
      const sonde = await page.evaluate((id) => window.__encre.doux(id), t.id)
      await frame(page, 3)
      const r = { x: 240, y: 360, w: 720, h: 80 }
      const cap = await capturer(page, r)
      const e = sonde === null ? { horsBande: { max: Infinity } } : juger(Mod, sonde, r, cap)
      const opacitesVariees = sonde === null ? 0 : new Set(Array.from({ length: sonde.n }, (_, k) => sonde.d[k * 9 + 6])).size
      j.cas('(O) écart à l’ORACLE f64 hors bande (éléments à opacités variées)', '≤ 2/255, > 3 opacités distinctes',
        { ...e, elements: sonde?.n, opacitesDistinctes: opacitesVariees }, e.horsBande.max <= 2 && e.encre > 5000 && opacitesVariees > 3)
      const f = sonde === null ? { horsBande: { max: 0 } } : juger(Mod, sonde, r, cap, 0.97)
      j.cas('(O) contre-preuve : l’oracle faussé de 3 % sur le plafond', '≤ 2/255', f.horsBande, f.horsBande.max <= 2, { contrePreuve: true })
      /*
       * En PLONGÉE : ×8 et ×100 sur le bord doux, ×10⁶ où le trait prend une
       * LOUPE (ré-ancré, `originShift` : le canal passe sur un profil DÉCALÉ,
       * cf. `opaciteProfil`). Le point visé est au quart de la rampe (canal ≈ 0,4),
       * décalé de 0,6 rayon sur la normale : au cœur, M serait plat.
       */
      const cible = await page.evaluate((id) => {
        const E = window.__encre
        const s = E.strokes[id]
        const k = Math.floor(s.points.length / 3 / 4)
        return {
          x: s.originX + s.points[k * 3] / s.drawZoom,
          y: s.originY + (s.points[k * 3 + 1] + 0.6 * s.brush.size * 0.5) / s.drawZoom,
        }
      }, t.id)
      for (const zoom of [8, 100, 1e6]) {
        await page.evaluate((c) => window.__encre.teleporter(0, c.x, c.y, c.zoom), { ...cible, zoom })
        await frame(page, 6)
        const s2 = await page.evaluate((id) => window.__encre.doux(id), t.id)
        await frame(page, 2)
        const r2 = { x: W / 2 - 200, y: H / 2 - 150, w: 400, h: 300 }
        const img2 = await capturer(page, r2)
        const e2 = s2 === null ? { horsBande: { max: Infinity } } : juger(Mod, s2, r2, img2, 1, papier)
        const loupe = await page.evaluate((id) => window.__encre.strokes[id].loupe, t.id)
        j.cas(`(O) ×${zoom}${loupe ? ' (loupe)' : ''} · écart à l’oracle hors bande, canal porté`, '≤ 2/255, opacités < 1 aux éléments',
          { horsBande: e2.horsBande, encre: e2.encre, elements: s2?.n, oMax: s2 === null ? null : Math.max(...Array.from({ length: s2.n }, (_, q) => s2.d[q * 9 + 6])) },
          e2.horsBande.max <= 2 && e2.encre > 1000 && s2 !== null && Math.max(...Array.from({ length: s2.n }, (_, q) => s2.d[q * 9 + 6])) < 1)
      }
      j.cas('(O) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (V) vif ≡ posé ; au relâché, jamais moins d'encre ─────────────── */
  if (joue('V')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => {
        window.__encre.tools.setFacet('size', 40)
        window.__encre.tools.setDurete(0.2)
      })
      const regle = await reglerOpacite(page, { pression: 1, fonduDebut: 1, fonduFin: 1.5, attenuation: 0.15 })
      j.note(regle ? 'réglages : pression 100 %, fondus ×1 / ×1,5, atténuation 15 %' : 'setOpacite ABSENT (témoin ?)')
      const jouerVif = async (pts) => {
        const avant = await page.evaluate(() => window.__encre.vifDoux().transferts)
        await geste(cdp, pts, { type: 'pen', sansRelache: true })
        await frame(page, 2)
        await page.waitForTimeout(160) // la prédiction s'éteint en 50 ms
        await frame(page, 3)
        const vif = await capturer(page)
        const etat = await page.evaluate(() => window.__encre.vifDoux())
        const d = pts[pts.length - 1]
        await relacher(cdp, d[0], d[1])
        await frame(page, 3)
        const pose = await capturer(page)
        const apres = await page.evaluate(() => window.__encre.vifDoux().transferts)
        return { vif, pose, etat, transferts: apres - avant }
      }
      const long = await jouerVif(ondule(250, 400, 950, 140))
      const tLong = await dernierTrait(page)
      j.cas('(V) trait long, canal armé : vif ≡ posé au pixel, et le mesh du vif est CÉDÉ',
        '0 px, 1 transfert, canal au vif et au posé',
        { px: differents(long.vif, long.pose), transferts: long.transferts, opaVif: long.etat.opaVif, canal: tLong?.opa?.length ?? null },
        differents(long.vif, long.pose) === 0 && long.transferts === 1 && long.etat.opaVif > 0 && tLong?.opa?.length === tLong?.n)
      j.cas('(V) contre-preuve : décalée d’un pixel', '0 px', differents(long.vif, long.pose, 1), differents(long.vif, long.pose, 1) === 0, { contrePreuve: true })
      // Un trait COURT (60 px, fondus de 40 et 60 px) : ses fondus se proportionnent
      // au relâché — ramenés à 40 % du trait, profondeur 60 / 100 — et l'encre ne
      // fait qu'augmenter.
      await page.evaluate(() => { const E = window.__encre; E.teleporter(0, E.camera.x, E.camera.y + 700, 1) })
      await frame(page, 4)
      const court = await jouerVif(rampe(560, 620, 400, 13, 0.6, 0.8))
      let moins = 0
      let plus = 0
      const papier = px(court.vif, R.x + 5, R.y + 5)
      for (let y = R.y; y < R.y + R.h; y++) {
        for (let x = R.x; x < R.x + R.w; x++) {
          const a = couvertureLue(px(court.vif, x, y), papier, [0, 0, 0])
          const b = couvertureLue(px(court.pose, x, y), papier, [0, 0, 0])
          if (b < a - 1.5 / 255) moins++
          if (b > a + 1.5 / 255) plus++
        }
      }
      j.cas('(V) trait court à fondus : au relâché, AUCUN pixel ne s’éclaircit (l’encre est ajoutée), et le mesh n’est pas cédé',
        '0 px plus clair, > 0 px plus sombres, 0 transfert', { plusClairs: moins, plusSombres: plus, transferts: court.transferts },
        moins === 0 && plus > 0 && court.transferts === 0)
      j.cas('(V) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (C) coupé au lasso puis recollé ; transformations ─────────────── */
  if (joue('C')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      // Deux calques d'emblée : « Couper → calque » en ajoute un, et le mode de
      // composition ne doit pas changer entre les deux captures comparées
      // (leçon n°57 : ne comparer que des pixels lus dans le MÊME mode).
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      await frame(page, 3)
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => {
        window.__encre.tools.setFacet('size', 40)
        window.__encre.tools.setDurete(0)
      })
      await reglerOpacite(page, { pression: 1, fonduFin: 1.5 })
      await geste(cdp, rampe(300, 900, 400, 100, 0.2, 1), { type: 'pen' })
      const avant = await stable(page)
      const t0 = await dernierTrait(page)
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const tour = [[250, 320], [600, 320], [600, 480], [250, 480], [250, 320]]
      const pts = []
      for (let k = 0; k + 1 < tour.length; k++) {
        for (let i = 0; i < 20; i++) {
          const u = i / 20
          pts.push([tour[k][0] + (tour[k + 1][0] - tour[k][0]) * u, tour[k][1] + (tour[k + 1][1] - tour[k][1]) * u, 0.5])
        }
      }
      pts.push([250, 320, 0.5])
      await geste(cdp, pts, { type: 'mouse' })
      await frame(page, 4)
      const pris = await page.evaluate(() => window.__encre.selectionIds().length)
      await cliquerBarreSelection(page, 'btn-sel-couper')
      await page.keyboard.press('Escape')
      const colle = await stable(page)
      const doc = await page.evaluate((id0) => {
        const E = window.__encre
        const vivants = E.strokes.filter((s) => !s.deleted)
        const c = vivants[vivants.length - 1]
        const o = E.strokes[id0]
        return {
          vivants: vivants.length,
          calques: E.state().layers ?? null,
          memeCanal: c?.opa !== undefined && o?.opa !== undefined && c.opa.length === o.opa.length && c.opa.every((v, k) => v === o.opa[k]),
          origineEffacee: o?.deleted === true,
          calqueCopie: c?.layerId,
          calqueOrigine: o?.layerId,
        }
      }, t0.id)
      j.cas('(C) lasso partiel sur le trait doux : pris ENTIER', '1 trait sélectionné', pris, pris === 1)
      j.cas('(C) « Couper → calque » : la copie porte le canal du trait, au bit, sur un autre calque', 'même canal, origine effacée',
        doc, doc.memeCanal && doc.origineEffacee && doc.calqueCopie !== doc.calqueOrigine && doc.vivants === 1)
      j.cas('(C) recollé : l’encre est celle d’avant AU PIXEL', '0 px', differents(colle, avant), differents(colle, avant) === 0)
      j.cas('(C) contre-preuve : décalée d’un pixel', '0 px', differents(colle, avant, 1), differents(colle, avant, 1) === 0, { contrePreuve: true })
      await page.evaluate(() => window.__encre.history.undo())
      const annule = await stable(page)
      j.cas('(C) ⌘Z : le trait revient au pixel', '0 px', differents(annule, avant), differents(annule, avant) === 0)
      // Transformations : le canal est le MÊME objet tout du long — jamais recalculé.
      await page.evaluate(() => { window.__trace = window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.opa) })
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      await cliquerBarreSelection(page, 'btn-sel-rot45')
      await page.keyboard.press('Escape')
      const quart = await stable(page)
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      for (let k = 1; k < 8; k++) await cliquerBarreSelection(page, 'btn-sel-rot45')
      await page.keyboard.press('Escape')
      const tour8 = await stable(page)
      const meme = await page.evaluate(() => {
        const v = window.__encre.strokes.filter((s) => !s.deleted)
        return v.length === window.__trace.length && v.every((s, k) => s.opa !== undefined && s.opa === window.__trace[k])
      })
      let pire = 0
      for (let y = 300; y <= 500; y += 3) for (let x = 250; x <= 950; x += 3) pire = Math.max(pire, ecart(px(tour8, x, y), px(avant, x, y)))
      j.cas('(C) rotation 45° puis huit : le trait a tourné, revient à sa place, et son canal est le MÊME objet', 'changé, ≤ 2/255, même canal',
        { changes: differents(quart, avant), pire, memeCanal: meme }, differents(quart, avant) > 1000 && pire <= 2 && meme)
      for (let k = 0; k < 8; k++) await page.evaluate(() => window.__encre.history.undo())
      const annule8 = await stable(page)
      j.cas('(C) huit ⌘Z : au pixel', '0 px', differents(annule8, avant), differents(annule8, avant) === 0)
      // SIMPLIFIER retire des points : un trait à canal est ÉPARGNÉ (son canal
      // compte un flottant par point), et c'est DIT — rien ne change au document.
      const avantSimp = await page.evaluate(() => {
        const s = window.__encre.strokes.filter((t) => !t.deleted)[0]
        window.__trace = s.opa
        return s.points.length
      })
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      await cliquerBarreSelection(page, 'btn-sel-simplifier')
      await page.click('#sel-simp-appliquer')
      await frame(page, 3)
      const simp = await page.evaluate(() => {
        const s = window.__encre.strokes.filter((t) => !t.deleted)[0]
        return { points: s.points.length, memeCanal: s.opa === window.__trace, toast: document.getElementById('toast')?.textContent ?? '' }
      })
      await page.keyboard.press('Escape')
      j.cas('(C) Simplifier : le trait à canal est ÉPARGNÉ et c’est DIT', 'mêmes points, même canal, toast « épargné »',
        { ...simp, avant: avantSimp }, simp.points === avantSimp && simp.memeCanal && simp.toast.includes('opacité variable épargné'))
      j.cas('(C) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (P) persistance : IndexedDB et .encre au pixel ─────────────── */
  if (joue('P')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?labo=1', w: W, h: H })
    try {
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => {
        window.__encre.tools.setFacet('size', 36)
        window.__encre.tools.setDurete(0.3)
      })
      await reglerOpacite(page, { pression: 0.8, vitesse: 0.6, fonduDebut: 0.8, fonduFin: 1.2, attenuation: 0.1 })
      await geste(cdp, ondule(260, 400, 940, 150), { type: 'pen' })
      const avant = await stable(page)
      const t0 = await dernierTrait(page)
      await page.evaluate(() => window.__encre.flushEcritures())
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      const apres = await stable(page)
      const t1 = await dernierTrait(page)
      const egal = (a, b) => a !== null && b !== null && a.length === b.length && a.every((v, k) => Object.is(v, b[k]))
      j.cas('(P) rechargement : le canal relu est celui du posé, AU BIT', 'égal, un nombre par point',
        { avant: t0?.opa?.length ?? null, apres: t1?.opa?.length ?? null, n: t1?.n }, egal(t0?.opa ?? null, t1?.opa ?? null) && t1?.opa?.length === t1?.n)
      j.cas('(P) rechargement : identique au pixel', '0 px', differents(avant, apres), differents(avant, apres) === 0)
      // La base relue BRUTE (ouverte sans numéro, refermée aussitôt : une connexion
      // laissée ouverte bloquerait une montée) : le canal ne fait PAS monter la
      // base en v2 (réservée aux genres non-traits, ColorDrop T2), et seule la
      // clef du trait doux à canal porte `opa`.
      const brute = await page.evaluate(async () => {
        const noms = (await indexedDB.databases()).map((d) => d.name)
        if (!noms.includes('encre-infinie')) return null
        const db = await new Promise((res, rej) => {
          const r = indexedDB.open('encre-infinie')
          r.onsuccess = () => res(r.result)
          r.onerror = () => rej(r.error)
        })
        try {
          const recs = await new Promise((res, rej) => {
            const tx = db.transaction('strokes', 'readonly')
            const q = tx.objectStore('strokes').getAll()
            tx.oncomplete = () => res(q.result)
            tx.onerror = () => rej(tx.error)
          })
          const vivants = recs.filter((r) => !r.deleted)
          return {
            version: db.version,
            stores: Array.from(db.objectStoreNames).sort(),
            v: vivants.map((r) => r.v),
            forme: vivants.filter((r) => 'forme' in r).length,
            opa: vivants.map((r) => (r.opa instanceof Float32Array ? r.opa.length : 'opa' in r ? 'clef vide' : 'absente')),
          }
        } finally {
          db.close()
        }
      })
      j.cas('(P) un trait à canal fait MONTER la base en v2 (celle des genres, ColorDrop T2) ; l’enregistrement reste un trait v:3, canal en Float32Array',
        'version 2, [images, meta, strokes], v 3, 0 forme, opa = n', brute,
        brute !== null && brute.version === 2 && JSON.stringify(brute.stores) === '["images","meta","strokes"]' &&
          brute.v.every((v) => v === 3) && brute.forme === 0 && brute.opa.length === 1 && brute.opa[0] === t0?.n)
      j.cas('(P) contre-preuve : décalée d’un pixel', '0 px', differents(avant, apres, 1), differents(avant, apres, 1) === 0, { contrePreuve: true })
      const pose = await page.evaluate(() => window.__encre.pose())
      await page.evaluate(() => window.__encre.encreExporter(false))
      const b64 = await page.evaluate(() => window.__encre.encreOctets())
      {
        const f = gunzipSync(Buffer.from(b64, 'base64'))
        const man = JSON.parse(f.subarray(12, 12 + f.readUInt32LE(8)).toString('utf8'))
        j.cas('(P) le .encre d’un trait à canal est écrit en VERSION 2 (un lecteur d’avant les genres le refusera)', 'version 2, opaOff présent',
          { version: man.version, opaOff: man.strokes?.[0]?.opaOff ?? null }, man.version === 2 && typeof man.strokes?.[0]?.opaOff === 'number')
      }
      const B = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
      try {
        const imp = await B.page.evaluate((b) => window.__encre.encreImporter(b), b64)
        await B.page.evaluate((p) => window.__encre.teleporter(0, p.x, p.y, p.zoom), pose)
        const relue = await stable(B.page)
        const t2 = await dernierTrait(B.page)
        j.cas('(P) aller-retour .encre : canal égal au bit, identique au pixel', '0 px, canal égal',
          { px: differents(apres, relue), import: imp?.ok, canal: t2?.opa?.length ?? null }, imp?.ok === true && egal(t0?.opa ?? null, t2?.opa ?? null) && differents(apres, relue) === 0)
        j.cas('(P) aucune erreur de page (import)', '[]', B.erreurs, B.erreurs.length === 0)
      } finally {
        await B.fermer()
      }
      // Canal ABÎMÉ dans le fichier : `opaOff` décalé de 2 octets, à longueur de manifeste égale.
      const brut = gunzipSync(Buffer.from(b64, 'base64'))
      const texte = brut.toString('latin1')
      const m = /"opaOff":(\d+)/.exec(texte)
      if (m === null) {
        j.cas('(P) .encre : la clef `opaOff` est écrite pour un trait à canal', 'présente', 'absente', false)
      } else {
        const v = String(Number(m[1]) + 2)
        if (v.length !== m[1].length) {
          j.nonJoue('(P) canal abîmé', `décalage impossible à longueur égale (${m[1]})`)
        } else {
          const copie = Buffer.from(brut)
          copie.write(`"opaOff":${v}`, m.index, 'latin1')
          const C = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
          try {
            const r = await C.page.evaluate((b) => window.__encre.encreImporter(b), gzipSync(copie).toString('base64'))
            const t3 = await dernierTrait(C.page)
            const nomme = (r?.avertissements ?? []).some((a) => a.includes("canal d'opacité"))
            j.cas('(P) canal mal aligné dans le fichier : import sans exception, canal écarté et NOMMÉ, trait gardé',
              'ok, avertissement, 1 trait sans canal, 0 erreur', { ok: r?.ok, nomme, canal: t3?.opa ?? 'aucun', erreurs: C.erreurs },
              r?.ok === true && nomme && t3 !== null && t3.opa === null && C.erreurs.length === 0)
          } finally {
            await C.fermer()
          }
        }
      }
      // LE RÉSIDU NOMMÉ : le témoin `d046684` (ColorDrop T2 seul, jamais publié)
      // accepte la v2 sans connaître le canal. Imprimé, jamais un vert ; le refus
      // du build d'avant les genres est prouvé en (M).
      if (TEMOIN !== null) {
        const T = await ouvrir({ base: TEMOIN, query: '?seed=0', w: W, h: H })
        try {
          const r = await T.page.evaluate((b) => window.__encre.encreImporter(b), b64)
          const lu = await T.page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => (s.opa === undefined ? 'sans canal' : 'canal')))
          j.note(`(P) RÉSIDU NOMMÉ — le témoin (T2 seul) ouvre le .encre v2 : ok ${r?.ok}, traits ${JSON.stringify(lu)} (opacité pleine : il ne connaît pas le canal)`)
        } finally {
          await T.fermer()
        }
      }
      j.cas('(P) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (M) le build d'avant les genres refuse (même origine) ─────────────── */
  if (joue('M')) {
    if (MO_PATCH === null || MO_AVANT === null) {
      j.nonJoue('(M) build d’avant les genres', 'ENCRE_MO_PATCH / ENCRE_MO_AVANT absents : servir l’arbre et bbcef8b sous deux préfixes de la MÊME origine')
    } else {
      const lireBrute = (page) =>
        page.evaluate(async () => {
          const noms = (await indexedDB.databases()).map((d) => d.name)
          if (!noms.includes('encre-infinie')) return null
          const db = await new Promise((res, rej) => {
            const r = indexedDB.open('encre-infinie')
            r.onsuccess = () => res(r.result)
            r.onerror = () => rej(r.error)
          })
          try {
            const recs = await new Promise((res, rej) => {
              const tx = db.transaction('strokes', 'readonly')
              const q = tx.objectStore('strokes').getAll()
              tx.oncomplete = () => res(q.result)
              tx.onerror = () => rej(tx.error)
            })
            return {
              version: db.version,
              recs: recs.sort((x, y) => x.id - y.id).map((r) => `${r.id}:${r.v}:${r.deleted}:${r.opa instanceof Float32Array ? Array.from(r.opa).join(',') : '-'}`),
            }
          } finally {
            db.close()
          }
        })
      const aller = async (page, url) => {
        await page.goto(url, { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 6)
        await page.waitForTimeout(1500)
      }
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: MO_PATCH, query: '?labo=1', w: W, h: H })
      try {
        await choisirOutil(page, 'aerographe')
        await reglerOpacite(page, { pression: 1, fonduFin: 1 })
        await geste(cdp, rampe(300, 900, 400, 80, 0.2, 1), { type: 'pen' })
        const t0 = await dernierTrait(page)
        const avant = await stable(page)
        await page.evaluate(() => window.__encre.flushEcritures())
        await page.waitForTimeout(600)
        await page.evaluate(() => window.__encre.flushEcritures())
        const b0 = await lireBrute(page)
        await page.evaluate(() => window.__encre.encreExporter(false))
        const b64 = await page.evaluate(() => window.__encre.encreOctets())
        j.cas('(M) prémisse : le trait à canal est en base, la base est en v2', 'version 2, 1 enregistrement à canal',
          b0 === null ? 'base absente' : { version: b0.version, recs: b0.recs.length, canal: t0?.opa?.length ?? null },
          b0 !== null && b0.version === 2 && b0.recs.length === 1 && !b0.recs[0].endsWith(':-'))
        // Le build d'AVANT LES GENRES, même origine, même base.
        await aller(page, MO_AVANT + '?labo=1')
        const vieux = await page.evaluate(() => ({
          enabled: window.__encre.ecriture?.().enabled ?? null,
          traits: window.__encre.strokes.length,
          bandeau: document.getElementById('sans-sauvegarde-texte')?.textContent ?? '',
        }))
        const b1 = await lireBrute(page)
        j.cas('(M) le build d’AVANT les genres REFUSE la base v2 : écriture coupée, rien chargé, bandeau',
          'enabled false · 0 trait · bandeau', { ...vieux, bandeau: vieux.bandeau.slice(0, 90) },
          vieux.enabled === false && vieux.traits === 0 && vieux.bandeau.length > 0)
        j.cas('(M) …et il n’a RIEN écrit : base identique (version, enregistrements, canal)', 'identique',
          { version: b1?.version, identique: JSON.stringify(b1) === JSON.stringify(b0) }, b1 !== null && JSON.stringify(b1) === JSON.stringify(b0))
        const r = await page.evaluate((b) => window.__encre.encreImporter(b), b64)
        const texte = JSON.stringify(r)
        j.cas('(M) le build d’AVANT refuse le .encre v2 « version plus récente », document intact', 'refus, « plus récente »',
          { ok: r?.ok, raison: texte.slice(0, 160) }, r?.ok !== true && /plus récente/i.test(texte))
        // Retour de l'arbre : le document est intact, canal compris.
        await aller(page, MO_PATCH + '?labo=1')
        const apres = await stable(page)
        const t1 = await dernierTrait(page)
        const egal = t0?.opa != null && t1?.opa != null && t0.opa.length === t1.opa.length && t0.opa.every((v, q) => Object.is(v, t1.opa[q]))
        j.cas('(M) l’arbre rouvre le document intact après le passage du build d’avant : même canal, même image', 'canal égal, 0 px',
          { canal: egal, px: differents(avant, apres) }, egal && differents(avant, apres) === 0)
        j.cas('(M) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
  }

  /* ─────────────── (T) aucun trait doux existant ne change ─────────────── */
  if (joue('T')) {
    if (TEMOIN === null) {
      j.nonJoue('(T) témoin', 'ENCRE_TEMOIN_URL absent : servir un export de HEAD (git archive) sur un second port')
    } else {
      // Des traits doux de D1, tracés sur le TÉMOIN (deux duretés, stylet à pression variable), exportés.
      const T = await ouvrir({ base: TEMOIN, query: '?seed=0&labo=1', w: W, h: H })
      let b64 = null
      try {
        await choisirOutil(T.page, 'stylo')
        await geste(T.cdp, ondule(260, 400, 940, 80), { type: 'pen' })
        await choisirOutil(T.page, 'aerographe')
        for (const [d, y] of [[0, 330], [0.6, 470]]) {
          await T.page.evaluate((d) => window.__encre.tools.setDurete(d), d)
          await geste(T.cdp, ondule(260, y, 940, 120), { type: 'pen' })
        }
        await T.page.evaluate(() => window.__encre.encreExporter(false))
        b64 = await T.page.evaluate(() => window.__encre.encreOctets())
      } finally {
        await T.fermer()
      }
      const A = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
      const B = await ouvrir({ base: TEMOIN, query: '?seed=0&labo=1', w: W, h: H })
      try {
        for (const P of [A, B]) await P.page.evaluate((b) => window.__encre.encreImporter(b), b64)
        const ea = await converger(A.page)
        const eb = await converger(B.page)
        const canaux = await A.page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.opa !== undefined).length)
        j.cas('(T) traits doux de D1 (tracés sur le témoin) : arbre ≡ témoin au pixel, aucun canal inventé', 'empreintes égales, 0 canal',
          { arbre: ea, temoin: eb, canaux }, ea === eb && !ea.startsWith('instable') && canaux === 0)
        // Contre-preuve : un trait doux À CANAL de plus côté arbre.
        await choisirOutil(A.page, 'aerographe')
        await reglerOpacite(A.page, { pression: 1 })
        await geste(A.cdp, rampe(300, 900, 620, 60, 0.2, 1), { type: 'pen' })
        const ea2 = await converger(A.page)
        j.cas('(T) contre-preuve : un trait doux à canal de plus se voit', 'empreintes égales', { arbre: ea2, temoin: eb }, ea2 === eb, { contrePreuve: true })
        j.cas('(T) aucune erreur de page', '[] []', [A.erreurs, B.erreurs], A.erreurs.length === 0 && B.erreurs.length === 0)
      } finally {
        await A.fermer()
        await B.fermer()
      }
      /*
       * À L'OCTET : le même document (ruban + traits doux de D1), importé des deux
       * côtés SANS `?seed` (la persistance écrit), puis relu BRUT dans IndexedDB
       * (version, magasins, clefs et `v` de chaque enregistrement) et réexporté en
       * `.encre` (manifeste sans `date`/`build`, région binaire) — l'arbre doit
       * écrire EXACTEMENT ce qu'écrit le témoin : aucune clef `opa`/`opaOff`,
       * aucune montée de version.
       */
      const baseBrute = (page) =>
        page.evaluate(async () => {
          await window.__encre.flushEcritures()
          const db = await new Promise((res, rej) => {
            const r = indexedDB.open('encre-infinie')
            r.onsuccess = () => res(r.result)
            r.onerror = () => rej(r.error)
          })
          try {
            const recs = await new Promise((res, rej) => {
              const tx = db.transaction('strokes', 'readonly')
              const q = tx.objectStore('strokes').getAll()
              tx.oncomplete = () => res(q.result)
              tx.onerror = () => rej(tx.error)
            })
            return {
              version: db.version,
              stores: Array.from(db.objectStoreNames).sort(),
              recs: recs.filter((r) => !r.deleted).sort((x, y) => x.id - y.id).map((r) => `${r.v}:${Object.keys(r).sort().join(',')}`),
            }
          } finally {
            db.close()
          }
        })
      const fichier = async (page) => {
        await page.evaluate(() => window.__encre.encreExporter(false))
        const brut = gunzipSync(Buffer.from(await page.evaluate(() => window.__encre.encreOctets()), 'base64'))
        const lm = brut.readUInt32LE(8)
        const m = JSON.parse(brut.subarray(12, 12 + lm).toString('utf8'))
        delete m.date
        delete m.build
        return { manifeste: JSON.stringify(m), region: brut.subarray(12 + lm).toString('base64') }
      }
      const A2 = await ouvrir({ base: BASE, query: '?labo=1', w: W, h: H })
      const B2 = await ouvrir({ base: TEMOIN, query: '?labo=1', w: W, h: H })
      try {
        for (const P of [A2, B2]) await P.page.evaluate((b) => window.__encre.encreImporter(b), b64)
        const ba = await baseBrute(A2.page)
        const bb = await baseBrute(B2.page)
        j.cas('(T) IndexedDB à l’octet des clefs : arbre ≡ témoin (version, magasins, v et clefs de chaque enregistrement)', 'identiques, v1',
          { arbre: ba, egal: JSON.stringify(ba) === JSON.stringify(bb) }, JSON.stringify(ba) === JSON.stringify(bb) && ba.version === 1 && ba.recs.length === 3)
        const fa = await fichier(A2.page)
        const fb = await fichier(B2.page)
        j.cas('(T) .encre réexporté : manifeste (hors date et build) et région binaire identiques à l’octet', 'identiques, version 1',
          { manifeste: fa.manifeste === fb.manifeste, region: fa.region === fb.region, version: JSON.parse(fa.manifeste).version, opaOff: fa.manifeste.includes('opaOff') },
          fa.manifeste === fb.manifeste && fa.region === fb.region && JSON.parse(fa.manifeste).version === 1 && !fa.manifeste.includes('opaOff'))
        j.cas('(T) aucune erreur de page (octet)', '[] []', [A2.erreurs, B2.erreurs], A2.erreurs.length === 0 && B2.erreurs.length === 0)
      } finally {
        await A2.fermer()
        await B2.fermer()
      }
    }
    // Un trait doux NEUF aux réglages d'usine : ni canal, ni `opacite` — la brosse de D1, champ pour champ.
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      await choisirOutil(page, 'aerographe')
      await geste(cdp, rampe(300, 900, 400, 60, 0.2, 1), { type: 'pen' })
      await frame(page, 3)
      const t = await dernierTrait(page)
      j.cas('(T) trait doux neuf, réglages d’usine : aucun canal, `couverture` = { durete } seule', 'opa absent, clefs [durete]',
        { opa: t?.opa, clefs: t?.couverture === null ? null : Object.keys(t.couverture) },
        t !== null && t.opa === null && JSON.stringify(Object.keys(t.couverture ?? {})) === '["durete"]')
      j.cas('(T) aucune erreur de page (usine)', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (L) le coût de la frame du vif, et la ligne lissée (Node) ─────────────── */
  if (joue('L')) {
    if (typeof Mod.Opa?.opaciteTrait !== 'function') {
      j.cas('(L) prémisse : le module d’opacité existe', 'src/couverture/opacite.ts', 'ABSENT', false)
    } else {
      const opts = { size: 48, thinning: 0.45, streamline: 0.3, simulatePressure: false, echantillonnage: 2, couverture: { durete: 0 }, taperStart: 0, taperEnd: 0 }
      const N = 1000
      const pts = []
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1)
        pts.push([Math.fround(1400 * t), Math.fround(180 * Math.sin(t * Math.PI * 6)), 0.5 + 0.4 * Math.sin(t * 37) + 0.02 * Math.sin(i * 12.9898)])
      }
      const reg = { pression: 1, vitesse: 0, fonduDebut: 48, fonduFin: 72, attenuation: 0 }
      const base = new Float32Array(N)
      for (let i = 0; i < N; i++) base[i] = Mod.Opa.opaciteSaisie(pts[i][2], -1, reg)
      const vue = { n: 0, x: null, y: null, r: null, o: null }
      const el = Mod.nouveauxElements(256)
      const cel = Mod.nouvellesCellules(256)
      const lot = Mod.empaqueter([])
      const ligne = { n: 0, x: null, y: null, r: null, o: null }
      const opa = new Float32Array(N)
      const frameVif = (n, avecCanal) => {
        const pre = pts.slice(0, n)
        let o = null
        if (avecCanal) {
          for (let i = 0; i < n; i++) opa[i] = base[i]
          if (Mod.Opa.opaciteTrait(pre, n, opa, reg, true, opa)) o = opa
        }
        Mod.ligneCentraleDans(pre, opts, true, vue, o)
        ligne.n = vue.n
        ligne.x = vue.x
        ligne.y = vue.y
        ligne.r = vue.r
        ligne.o = vue.o
        Mod.decimer(ligne, Mod.tolerancesPour(1, opts.size), el)
        Mod.construireCellules(el, Mod.tailleCellule(el, 1), 2, null, cel)
        Mod.empaqueterDans([{ elements: el, cellules: cel, rendu: { durete: 0, plafond: 1, accumulation: 1 }, couleur: [1, 1, 1] }], lot)
        return el.n
      }
      /**
       * Chaque frame (préfixe de 8 en 8 points) est prise au MINIMUM de cinq
       * répétitions : sur une machine partagée (plusieurs agents, charge 20 à
       * 40), un seul passage mesure la charge, pas la frame. Le p95 porte
       * ensuite sur les frames du geste, comme le critère A3 de D1.
       */
      const mesurer = (avecCanal) => {
        const t = []
        let sansO = 0
        for (let n = 8; n <= N; n += 8) {
          let m = Infinity
          for (let r = 0; r < 5; r++) {
            const t0 = performance.now()
            frameVif(n, avecCanal)
            m = Math.min(m, performance.now() - t0)
          }
          t.push(m)
          if (avecCanal && vue.o === null) sansO++
        }
        t.sort((a, b) => a - b)
        return { p50: +t[t.length >> 1].toFixed(3), p95: +t[Math.floor(t.length * 0.95)].toFixed(3), max: +t[t.length - 1].toFixed(3), elements: frameVif(N, avecCanal), sansO }
      }
      mesurer(false)
      mesurer(true) // échauffement
      const sans = mesurer(false)
      const avec = mesurer(true)
      const mesure = { sans, avec, ratioP50: +(avec.p50 / sans.p50).toFixed(2) }
      j.cas('(L) la ligne lissée porte l’opacité à CHAQUE frame du vif armé', '0 frame sans opacité', avec.sansO, avec.sansO === 0)
      if (sans.p95 > 2) {
        j.nonJoue('(L) frame du vif sur 1 000 points, canal armé : p95 ≤ 2 ms (critère A3 de D1)',
          `machine trop chargée pour juger : la frame SANS canal dépasse déjà 2 ms au p95 (${JSON.stringify(mesure)})`)
      } else {
        j.cas('(L) frame du vif sur 1 000 points, canal armé : p95 ≤ 2 ms (critère A3 de D1) — surcoût imprimé',
          'p95 ≤ 2 ms', mesure, avec.p95 <= 2)
      }
      // La spline de l'opacité : une constante reste constante, une rampe reste une rampe.
      const c = new Float32Array(N).fill(0.37)
      Mod.ligneCentraleDans(pts, opts, false, vue, c)
      let pireC = 0
      for (let k = 0; k < vue.n; k++) pireC = Math.max(pireC, Math.abs(vue.o[k] - 0.37))
      const nC = vue.n
      const rampeO = new Float32Array(N)
      let arc = 0
      const S = [0]
      for (let i = 1; i < N; i++) {
        arc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
        S.push(arc)
      }
      for (let i = 0; i < N; i++) rampeO[i] = S[i] / arc
      Mod.ligneCentraleDans(pts, opts, false, vue, rampeO)
      let croissante = true
      for (let k = 1; k < vue.n; k++) if (vue.o[k] < vue.o[k - 1] - 1e-6) croissante = false
      const bouts = [+vue.o[0].toFixed(4), +vue.o[vue.n - 1].toFixed(4)]
      j.cas('(L) ligne lissée : canal constant → opacité constante (1e-6), rampe → croissante de 0 à 1, autant de sous-points que les rayons',
        'constante, croissante, bouts 0 et 1', { pireConstante: pireC, croissante, bouts, sousPoints: [nC, vue.n] },
        pireC <= 1e-6 && croissante && bouts[0] === 0 && bouts[1] === 1 && nC === vue.n)
      // Contre-preuve : la ligne d'un canal CONSTANT n'est pas une rampe.
      Mod.ligneCentraleDans(pts, opts, false, vue, c)
      j.cas('(L) contre-preuve : un canal constant rend une rampe de 0 à 1', 'bouts 0 et 1', [+vue.o[0].toFixed(4), +vue.o[vue.n - 1].toFixed(4)],
        vue.o[0] === 0 && vue.o[vue.n - 1] === 1, { contrePreuve: true })

      /*
       * LA MASSE PERÇUE DU CHAMP LOINTAIN (garde D2) — la tuile rend le trait doux
       * en ruban de largeur constante, à l'opacité `opaciteMoyenne(opa, points)`
       * (tiles.ts) ; le mesh montre l'opacité de sa ligne lissée. Les deux doivent
       * s'égaler le long du trait, sinon la bascule mesh → tuile fait un saut de
       * teinte (leçon n°14). Gestes « minimum jerk » à 120 Hz — départ et arrivée
       * LENTS, là où les points se serrent : c'est ce régime qu'une moyenne par
       * point ne voit pas (leçon n°59 : tout banc de tracé a un départ lent).
       */
      const srcTuiles = readFileSync(join(process.env.BANC_SOURCES ?? RACINE, 'src/tiles.ts'), 'utf8')
      const cable = srcTuiles.includes('opaciteMoyenne(rec.opa, rec.points)')
      j.cas('(L) prémisse : les tuiles prennent la moyenne LE LONG DU TRAIT (tiles.ts)', 'opaciteMoyenne(rec.opa, rec.points)',
        cable ? 'câblage relu' : 'ABSENT', cable)
      const mj = (L, T, hz = 120) => {
        const g = []
        const n = Math.round(T * hz)
        for (let i = 0; i <= n; i++) {
          const u = i / n
          g.push([L * (10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5), 12 * Math.sin(u * Math.PI), (i * 1000) / hz, 0.25 + 0.7 * u])
        }
        return g
      }
      const optsM = { size: 48, thinning: 0.45, streamline: 0.3, simulatePressure: false, echantillonnage: 2, couverture: { durete: 0 }, taperStart: 0, taperEnd: 0 }
      const vueM = { n: 0, x: null, y: null, r: null, o: null }
      const masse = (nom, g, o) => {
        const suivi = Mod.nouveauSuivi()
        Mod.debutSuivi(suivi, g[0][0], g[0][1], g[0][2])
        const nP = g.length
        const pts = new Float32Array(nP * 3)
        const opa = new Float32Array(nP)
        for (let i = 0; i < nP; i++) {
          pts[i * 3] = g[i][0]
          pts[i * 3 + 1] = g[i][1]
          pts[i * 3 + 2] = g[i][3]
          const v = o.vitesse !== 0 ? Mod.avancerSuivi(suivi, g[i][0], g[i][1], g[i][2]) : -1
          opa[i] = Mod.Opa.opaciteSaisie(g[i][3], v, o)
        }
        Mod.Opa.opaciteTrait(pts, nP, opa, o, false, opa)
        // Le MESH : l'opacité de la ligne lissée, le long de l'arc — et, à titre
        // d'information, pondérée aussi par le rayon (la tuile a une largeur fixe).
        Mod.ligneCentraleDans(pts, optsM, false, vueM, opa)
        let sOL = 0
        let sL = 0
        let sORa = 0
        let sRa = 0
        for (let q = 1; q < vueM.n; q++) {
          const l = Math.hypot(vueM.x[q] - vueM.x[q - 1], vueM.y[q] - vueM.y[q - 1])
          const oMoy = (vueM.o[q] + vueM.o[q - 1]) / 2
          const rMoy = (vueM.r[q] + vueM.r[q - 1]) / 2
          sOL += oMoy * l
          sL += l
          sORa += oMoy * rMoy * l
          sRa += rMoy * l
        }
        const mesh = sOL / sL
        const tuile = Mod.Opa.opaciteMoyenne(opa, pts)
        let parPoint = 0
        for (let i = 0; i < nP; i++) parPoint += opa[i]
        parPoint /= nP
        return {
          nom,
          points: nP,
          mesh: +mesh.toFixed(4),
          tuile: +tuile.toFixed(4),
          rapport: +(tuile / mesh).toFixed(3),
          parPoint: +(parPoint / mesh).toFixed(3),
          avecRayon: +(sORa / sRa / mesh).toFixed(3),
        }
      }
      const N0 = { pression: 0, vitesse: 0, fonduDebut: 0, fonduFin: 0, attenuation: 0 }
      const jeux = [
        masse('fondus ×1', mj(600, 0.4), { ...N0, fonduDebut: 48, fonduFin: 48 }),
        masse('fondus ×2', mj(400, 0.5), { ...N0, fonduDebut: 96, fonduFin: 96 }),
        masse('vitesse +100 %', mj(600, 0.4), { ...N0, vitesse: 1 }),
        masse('vitesse −100 %', mj(600, 0.4), { ...N0, vitesse: -1 }),
        masse('atténuation 480 px', mj(600, 0.4), { ...N0, attenuation: 480 }),
        masse('pression 100 % (rampe)', mj(600, 0.6), { ...N0, pression: 1 }),
      ]
      const pire = Math.max(...jeux.map((x) => Math.abs(x.rapport - 1)))
      j.cas('(L) masse perçue : tuile / mesh le long du trait, gestes à départ et arrivée lents (120 Hz)', '|écart| ≤ 3 % sur chaque jeu',
        { pire: +pire.toFixed(3), jeux }, pire <= 0.03)
      const pireParPoint = Math.max(...jeux.map((x) => Math.abs(x.parPoint - 1)))
      j.cas('(L) contre-preuve : la moyenne PAR POINT (la formule d’avant la garde) tient les 3 %', '|écart| ≤ 3 %',
        +pireParPoint.toFixed(3), pireParPoint <= 0.03, { contrePreuve: true })
      j.note(`(L) écart résiduel au mesh pondéré AUSSI par le rayon (la tuile a une largeur fixe, dette nommée) : ${jeux.map((x) => `${x.nom} ×${x.avecRayon}`).join(' · ')}`)
    }
  }
})
