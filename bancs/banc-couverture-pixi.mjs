/**
 * BANC DU TRAIT DOUX DANS PIXI (moteur de brosses, tranche D1) — l'oracle f64
 * contre le canvas de l'APP, l'identité vif → posé, les zooms.
 *
 * ═══ CE QU'IL PROUVE ═══
 *
 *  (O) ÉCART À L'ORACLE ≤ 2/255 HORS BANDE, MESURÉ DANS PIXI : un trait tracé à
 *      l'Aérographe par un vrai geste (CDP, stylet), relu au TAMPON PRÉSENTÉ
 *      (rendu puis `readPixels` dans la même tâche : le composite réel, MSAA et
 *      papier compris), contre M(x) recalculé en f64 (`couverture`, modele.ts)
 *      au centre de chaque pixel d'APPAREIL, sur les éléments EXACTS que le mesh
 *      porte (`__encre.doux`, qui les reconstruit par la porte du posé) et
 *      composé sur le papier LU dans la même capture. La bande (oracle.ts) est
 *      comptée à part. Joué à ×1, ×8 et ×100 (sur un virage), à deux duretés.
 *  (I) IDENTITÉ VIF → POSÉ : 0 px différent entre la dernière frame du trait en
 *      cours (pointe posée, main arrêtée, prédiction éteinte) et la frame qui
 *      suit le relâché — et le posé a REPRIS le mesh du vif (compteur de
 *      transferts), il ne l'a pas reconstruit.
 *  (T) TEXEL : la première ligne de la texture de données relue AU GPU égale ce
 *      que le CPU y a écrit (angle mort f : filtre par défaut = texels noirs).
 *
 * CONTRE-PREUVES (leçon n°95) : l'oracle faussé de 3 % sur le plafond doit
 * tomber sur (O) ; une frame où le trait est décalé d'un pixel doit tomber sur
 * (I).
 *
 * CIBLE MESURÉE (leçon n°137) : l'ÉCRAN — le tampon que l'utilisateur voit —,
 * parce que la question est l'exactitude du rendu à l'écran ; un seul calque,
 * donc chemin direct, sans surcouche dans la région lue (le milieu du canvas).
 *
 * MODES DE COMPOSITION (leçon n°27 : une règle se teste dans CHAQUE mode) :
 * `ENCRE_MODE=direct` (défaut : un calque, le tampon de l'écran), `composite`
 * (un second calque ajouté AVANT de peindre : le calque passe par son render
 * target MSAA puis l'accumulateur), `legacy` (`?legacy=1` : pas de flux, le
 * trait doux vit dans le conteneur des meshes).
 *
 *     ENCRE_URL=http://localhost:5231/ npm run banc:couverture-pixi
 *     ENCRE_DPR=2 …   (écran Retina ; défaut 1)
 *     ENCRE_MODE=composite …
 */

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const DPR = Number(process.env.ENCRE_DPR ?? 1)
const MODE = process.env.ENCRE_MODE ?? 'direct'
const SORTIES = join(RACINE, 'bancs/sorties/couverture')
const W = 1200
const H = 800

async function modele() {
  const tmp = mkdtempSync(join(tmpdir(), 'banc-couverture-pixi-'))
  const pont = join(tmp, 'pont.ts')
  writeFileSync(pont, `export * from '${join(RACINE, 'src/couverture/oracle')}'\nexport * from '${join(RACINE, 'src/couverture/modele')}'\n`)
  const esbuild = await import('esbuild')
  await esbuild.build({ entryPoints: [pont], bundle: true, format: 'esm', platform: 'node', outfile: join(tmp, 'm.mjs'), logLevel: 'warning' })
  return import(join(tmp, 'm.mjs'))
}

function png(w, h, rgba) {
  const brut = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(brut, y * (w * 4 + 1) + 1)
  const crcT = new Int32Array(256).map((_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c
  })
  const crc = (b) => {
    let c = -1
    for (const o of b) c = crcT[(c ^ o) & 255] ^ (c >>> 8)
    return (c ^ -1) >>> 0
  }
  const bloc = (type, data) => {
    const t = Buffer.from(type, 'ascii')
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const c = Buffer.alloc(4)
    c.writeUInt32BE(crc(Buffer.concat([t, data])))
    return Buffer.concat([len, t, data, c])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(brut)), bloc('IEND', Buffer.alloc(0))])
}

/** Rend la scène puis lit le TAMPON PRÉSENTÉ sur une région en px d'APPAREIL
 * (origine en haut à gauche) — dans la même tâche, donc la frame elle-même. */
async function capturer(page, r) {
  const brut = await page.evaluate((r) => {
    const E = window.__encre
    const gl = E.gl
    E.app.render()
    const px = new Uint8Array(r.w * r.h * 4)
    gl.readPixels(r.x, gl.drawingBufferHeight - r.y - r.h, r.w, r.h, gl.RGBA, gl.UNSIGNED_BYTE, px)
    // En base64 et non `Array.from` : sous une machine chargée (mémoire
    // paginée), un tableau JSON de plusieurs Mo par CDP calait le banc.
    let s = ''
    for (let i = 0; i < px.length; i += 0x8000) s += String.fromCharCode(...px.subarray(i, i + 0x8000))
    return btoa(s)
  }, r).then((b64) => Buffer.from(b64, 'base64'))
  // readPixels part du BAS : on remet la région à l'endroit.
  const out = new Uint8ClampedArray(r.w * r.h * 4)
  for (let j = 0; j < r.h; j++) {
    const src = (r.h - 1 - j) * r.w * 4
    for (let k = 0; k < r.w * 4; k++) out[j * r.w * 4 + k] = brut[src + k]
  }
  return out
}

/** L'oracle sur une région capturée : écarts en niveaux (×255) hors bande et dans la bande. */
function juger(Mod, sonde, r, img, plafondFausse = 1, fondConnu = null) {
  const el = { n: sonde.n, d: Float64Array.from(sonde.d), corde: sonde.corde }
  const rendu = { durete: sonde.durete, plafond: sonde.plafond * plafondFausse, accumulation: sonde.accumulation }
  const res = sonde.resolution
  const k = sonde.echelle * res // px d'appareil par unité locale
  const pixel = 1 / k
  const cos = Math.cos(-sonde.rotation)
  const sin = Math.sin(-sonde.rotation)
  const col = [(sonde.teinte >> 16) & 255, (sonde.teinte >> 8) & 255, sonde.teinte & 255].map((v) => v / 255)
  // Le papier : un pixel de la région où l'oracle dit M = 0, lu dans la MÊME
  // capture ; à fort zoom la région peut être toute encrée — on reprend alors
  // le papier lu à ×1 sur le même document (`fondConnu`).
  const Ms = new Float64Array(r.w * r.h)
  let fond = null
  for (let j = 0; j < r.h; j++) {
    for (let i = 0; i < r.w; i++) {
      const cx = (r.x + i + 0.5) / res - sonde.pos[0]
      const cy = (r.y + j + 0.5) / res - sonde.pos[1]
      const lx = (cx * cos - cy * sin) / sonde.echelle
      const ly = (cx * sin + cy * cos) / sonde.echelle
      const m = Mod.couverture(el, null, 0, el.n, lx, ly, pixel, rendu)
      Ms[j * r.w + i] = m
      if (m === 0 && fond === null) {
        const p = (j * r.w + i) * 4
        fond = [img[p] / 255, img[p + 1] / 255, img[p + 2] / 255]
      }
    }
  }
  if (fond === null && fondConnu !== null) fond = fondConnu.map((v) => v / 255)
  if (fond === null) return { erreur: 'aucun pixel de papier dans la région', horsBande: { max: Infinity } }
  const e = { horsBande: { max: 0, nSup2: 0, n: 0 }, bande: { max: 0, n: 0 }, encre: 0, fond: fond.map((v) => Math.round(v * 255)) }
  let lieu = null
  for (let j = 0; j < r.h; j++) {
    for (let i = 0; i < r.w; i++) {
      const m = Ms[j * r.w + i]
      if (m > 0) e.encre++
      const p = (j * r.w + i) * 4
      let d = 0
      for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(img[p + c] - (fond[c] + (col[c] - fond[c]) * m) * 255))
      const cx = (r.x + i + 0.5) / res - sonde.pos[0]
      const cy = (r.y + j + 0.5) / res - sonde.pos[1]
      const lx = (cx * cos - cy * sin) / sonde.echelle
      const ly = (cx * sin + cy * cos) / sonde.echelle
      const bande = (m > 0 || Mod.couverture(el, null, 0, el.n, lx, ly, pixel, rendu, 1) > 0) && Mod.oracleBande(el, rendu, lx, ly, pixel)
      const b = bande ? e.bande : e.horsBande
      b.n++
      if (d > b.max) {
        b.max = d
        if (!bande) lieu = [r.x + i, r.y + j, +m.toFixed(4)]
      }
      if (!bande && d > 2) e.horsBande.nSup2++
    }
  }
  e.horsBande.max = +e.horsBande.max.toFixed(3)
  e.bande.max = +e.bande.max.toFixed(3)
  e.lieu = lieu
  return e
}

await jouer(`BANC DU TRAIT DOUX DANS PIXI — oracle f64, identité vif → posé (dpr ${DPR}, ${MODE})`, async (j) => {
  const Mod = await modele()
  mkdirSync(SORTIES, { recursive: true })
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: MODE === 'legacy' ? '?seed=0&legacy=1&labo=1' : '?seed=0&labo=1', w: W, h: H, dpr: DPR })
  try {
    if (MODE === 'composite') {
      await page.evaluate(() => window.__encre.layerHooks.onAdd())
      await frame(page, 3)
    }
    const composite = await page.evaluate(() => window.__encre.state().composite)
    j.cas(`prémisse · mode ${MODE}`, MODE === 'composite' ? 'composite' : 'direct', composite ? 'composite' : 'direct', composite === (MODE === 'composite'))
    const gpu = await page.evaluate(() => {
      const gl = window.__encre.gl
      const x = gl.getExtension('WEBGL_debug_renderer_info')
      return x === null ? gl.getParameter(gl.RENDERER) : gl.getParameter(x.UNMASKED_RENDERER_WEBGL)
    })
    j.note(`GPU : ${gpu}`)
    await choisirOutil(page, 'aerographe')
    const outil = await page.evaluate(() => window.__encre.tools.tool)
    j.cas('prémisse · l’Aérographe est l’outil courant', 'aerographe', outil, outil === 'aerographe')

    // Un geste qui se RECROISE et qui tourne serré — le motif de la capture
    // n°13 en petit : trois allers-retours bombés, stylet à pression variable.
    const pts = []
    for (let i = 0; i <= 160; i++) {
      const t = i / 160
      const phi = t * Math.PI * 3
      const x = 360 + 480 * t + 70 * Math.sin(phi * 2)
      const y = 400 - 150 * Math.cos(phi)
      pts.push([x, y, 0.45 + 0.3 * Math.sin(t * Math.PI)])
    }

    for (const durete of [0, 0.6]) {
      await page.evaluate((d) => window.__encre.tools.setDurete(d), durete)
      let fondX1 = null
      const avant = await page.evaluate(() => window.__encre.vifDoux().transferts)

      /* — (I) identité vif → posé — */
      await geste(cdp, pts, { type: 'pen', sansRelache: true })
      await frame(page, 2)
      await page.waitForTimeout(160) // la prédiction s'éteint en 50 ms (`suffixePrediction`)
      await frame(page, 3)
      const region = { x: Math.round(250 * DPR), y: Math.round(200 * DPR), w: Math.round(700 * DPR), h: Math.round(400 * DPR) }
      const vif = await capturer(page, region)
      const etatVif = await page.evaluate(() => window.__encre.vifDoux())
      const d = pts[pts.length - 1]
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: d[0], y: d[1], button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
      await frame(page, 3)
      const pose = await capturer(page, region)
      let diff = 0
      for (let k = 0; k < vif.length; k += 4) {
        if (vif[k] !== pose[k] || vif[k + 1] !== pose[k + 1] || vif[k + 2] !== pose[k + 2]) diff++
      }
      const apres = await page.evaluate(() => window.__encre.vifDoux().transferts)
      j.cas(`(I) dureté ${durete} · identité vif → posé`, '0 px, 1 transfert', { px: diff, transferts: apres - avant, vif: etatVif }, diff === 0 && apres - avant === 1 && etatVif.visible)
      // Contre-preuve de l'instrument : la même comparaison, décalée d'UN pixel.
      let diffDecale = 0
      for (let jj = 0; jj < region.h; jj++) {
        for (let ii = 1; ii < region.w; ii++) {
          const a = (jj * region.w + ii) * 4
          const b = (jj * region.w + ii - 1) * 4
          if (vif[a] !== pose[b] || vif[a + 1] !== pose[b + 1] || vif[a + 2] !== pose[b + 2]) diffDecale++
        }
      }
      j.cas(`(I) dureté ${durete} · un décalage d’un pixel se voit`, '0 px', diffDecale, diffDecale === 0, { contrePreuve: true })

      const id = await page.evaluate(() => window.__encre.strokes.length - 1)

      /*
       * — (O) l'oracle à ×1, ×8, ×100 —
       * Les CIBLES se prennent une fois, à ×1 : le virage le plus bas du tracé
       * (le point rangé le plus proche de (600, 550) écran), et, pour ×100, un
       * point de son BORD DOUX (décalé de 0,75 rayon sur la normale) — à ce
       * grossissement la vue ne couvre que 4 × 3 px de dessin, et au cœur du
       * trait M y serait plat.
       */
      const cibles = await page.evaluate((id) => {
        const E = window.__encre
        const s = E.strokes[id]
        let best = 1
        let bd = Infinity
        const n = s.points.length / 3
        for (let k = 1; k < n - 1; k++) {
          const wx = s.originX + s.points[k * 3] / s.drawZoom
          const wy = s.originY + s.points[k * 3 + 1] / s.drawZoom
          const dd = (E.camera.worldToScreenX(wx, wy) - 600) ** 2 + (E.camera.worldToScreenY(wx, wy) - 550) ** 2
          if (dd < bd) {
            bd = dd
            best = k
          }
        }
        const x = s.originX + s.points[best * 3] / s.drawZoom
        const y = s.originY + s.points[best * 3 + 1] / s.drawZoom
        const tx = s.points[(best + 1) * 3] - s.points[(best - 1) * 3]
        const ty = s.points[(best + 1) * 3 + 1] - s.points[(best - 1) * 3 + 1]
        const l = Math.hypot(tx, ty) || 1
        const r = (0.75 * s.brush.size * 0.5) / s.drawZoom
        return { virage: { x, y }, bord: { x: x - (ty / l) * r, y: y + (tx / l) * r } }
      }, id)
      for (const zoom of [1, 8, 100, 1e6]) {
        const cible = zoom >= 100 ? cibles.bord : cibles.virage
        if (zoom !== 1) await page.evaluate((c) => window.__encre.teleporter(0, c.x, c.y, c.zoom), { ...cible, zoom })
        await frame(page, 6)
        const loupe = await page.evaluate((id) => window.__encre.strokes[id].loupe, id)
        if (zoom === 1e6) j.note(`×1e6 : le trait ${loupe ? 'porte une LOUPE (ré-ancré, fenêtre)' : 'est hors loupe'}`)
        const sonde = await page.evaluate((id) => window.__encre.doux(id), id)
        if (sonde === null) {
          j.cas(`(O) dureté ${durete} · ×${zoom}`, 'une sonde', null, false)
          continue
        }
        await frame(page, 2)
        const r = zoom === 1
          ? region
          : { x: Math.round((W / 2 - 200) * DPR), y: Math.round((H / 2 - 150) * DPR), w: Math.round(400 * DPR), h: Math.round(300 * DPR) }
        const img = await capturer(page, r)
        const e = juger(Mod, sonde, r, img, 1, fondX1)
        if (zoom === 1 && e.fond !== undefined) fondX1 = e.fond
        writeFileSync(join(SORTIES, `pixi-${MODE}-d${durete}-x${zoom}-dpr${DPR}.png`), png(r.w, r.h, img))
        j.cas(`(O) dureté ${durete} · ×${zoom} · écart à l’oracle hors bande`, '≤ 2/255',
          { ...e, elements: sonde.n, cellules: sonde.cellules, taille: sonde.taille },
          e.horsBande !== undefined && e.horsBande.max <= 2 && e.encre > 500)
        if (zoom === 8) {
          const f = juger(Mod, sonde, r, img, 0.97, fondX1)
          j.cas(`(O) dureté ${durete} · ×8 · oracle faussé de 3 % sur le plafond`, '≤ 2/255', f.horsBande, f.horsBande.max <= 2, { contrePreuve: true })
        }
        if (zoom === 1 && sonde.texel !== null) {
          const ok = sonde.texel.every((v, k) => Object.is(v, sonde.premiersFlottants[k]))
          j.cas(`(T) dureté ${durete} · texel relu au GPU = texel écrit`, 'égaux, non nuls', { gpu: sonde.texel.slice(0, 8), cpu: sonde.premiersFlottants.slice(0, 8) }, ok && sonde.texel.some((v) => v !== 0))
        } else if (zoom === 1) {
          j.nonJoue(`(T) dureté ${durete} · texel relu au GPU`, 'EXT_color_buffer_float absent : la texture flottante ne se relit pas')
        }
      }
      // Retour à ×1 pour le trait suivant, plus loin (une zone vierge).
      await page.evaluate(() => {
        const E = window.__encre
        E.teleporter(0, E.camera.x, E.camera.y + 900, 1)
      })
      await frame(page, 6)
    }
    j.cas('aucune erreur de page', '[]', erreurs, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
