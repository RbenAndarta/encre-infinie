/**
 * Retour d'une sélection découpée : comparaison de la MÊME encre avant/après.
 * Chrome headless, contexte éphémère, ?seed=1 ; aucun accès au profil de Reda.
 * Les mouvements et le lasso sont des gestes CDP de confiance. Les sondes
 * lisent le document ; les fixtures longues et le rechargement passent par
 * le vrai import .encre. Les invalidations utilisent des opérations natives.
 *
 * ENCRE_URL=http://127.0.0.1:4193 BANC_CAS=c BANC_OUTILS=pinceau
 * BANC_TAILLES=35 npm run banc:lasso-retour
 * Sans filtres : trois brosses, 35 et 4 px, et les scènes
 *   a, b      témoins (lasso seul ; saisie sans mouvement) : rien ne change ;
 *   c, c1     aller-retour de 100 px exact (deux gestes ; un seul geste tenu) ;
 *   aimant, sans-aimant   retour à la main à +4 px : la place d'origine aimante,
 *             aimant allumé OU éteint ;
 *   loin      retour à +30 px (hors seuil) : contre-preuve, morceaux gardés ;
 *   petit     ajustement fin +12 → +4 px au premier glissé : la place d'origine
 *             n'est pas armée, la sélection reste à +4 ;
 *   gomme     une bande de gomme à cheval sur le lasso : au champ DÈS le relâché.
 * Contrat (constat A84, leçon n°205) : au retour exact, l'image est celle d'avant
 * au pixel ET la sélection est celle du lâcher du lasso (mêmes découpes en
 * attente, mêmes traits entiers). Options : nudge0, nudge2, rotation, ordre,
 * couleur, verrou-zoom. La coupe d'un déplacement réel reste mesurée, hors
 * contrat de cette tranche (tranche 2).
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { gunzipSync, gzipSync } from 'node:zlib'
import { ouvrir, geste, frame, segment, relacher, journal } from './harnais.mjs'
import { choisirOutil, choisirModeSelection, cliquerBarreSelection, reglerTaille, reglerOpacite, reglerMagnetisme, verrouEpaisseur, obstacle, recharger } from './pilote.mjs'

// Même si le shell porte ENCRE_HEADED=1, ce banc ne peut ouvrir de fenêtre.
process.env.ENCRE_HEADED = '0'
const out = process.env.BANC_OUT ?? '/private/tmp/encre-lasso-retour'
const base = process.env.ENCRE_URL ?? 'http://127.0.0.1:4194'
const query = process.env.BANC_QUERY ?? '?seed=1'
if (new URLSearchParams(query).get('seed') !== '1') throw new Error('Ce banc exige ?seed=1 (persistance coupée)')
const outils = (process.env.BANC_OUTILS ?? 'pinceau,stylo,surligneur').split(',')
const tailles = (process.env.BANC_TAILLES ?? '35,4').split(',').map(Number)
const casDemandes = (process.env.BANC_CAS ?? 'a,b,c,c1,aimant,sans-aimant,loin,petit,gomme').split(',')
const N = Number(process.env.BANC_NOMBRE ?? 16)
const ZOOM = Number(process.env.BANC_ZOOM ?? 1)
const POINTS = Number(process.env.BANC_POINTS ?? 0)
const LOCK = process.env.BANC_LOCK === '1'
const W = 1720, H = 1280, CX = 860, CY = 640, R = 380
const ROI = [340, 140, 1380, 1140]
const ANGLES = [90, 75, 60, 45, 30, 15, 0, 10, 5, 2, 90, 60, 45, 30, 15, 5]
const cercle = Array.from({ length: 257 }, (_, i) => {
  const a = i / 256 * Math.PI * 2
  return [CX + R * Math.cos(a), CY + R * Math.sin(a), .5]
})
const geometrie = Array.from({ length: N }, (_, i) => {
  const angle = ANGLES[i % ANGLES.length]
  const phi = (i + .5) * Math.PI * 2 / N
  const n = [Math.cos(phi), Math.sin(phi)], t = [-n[1], n[0]], a = angle * Math.PI / 180
  const u = [Math.cos(a) * t[0] + Math.sin(a) * n[0], Math.cos(a) * t[1] + Math.sin(a) * n[1]]
  const p = [CX + R * n[0], CY + R * n[1]], bout = N === 16 && i >= 10
  return { angle, bout, A: [p[0] - 55 * u[0], p[1] - 55 * u[1]], B: [p[0] + (bout ? 3 : 55) * u[0], p[1] + (bout ? 3 : 55) * u[1]] }
})
await fs.mkdir(out, { recursive: true })
const j = journal('LASSO — retour à l’origine')
const { page, cdp, fermer, erreurs } = await ouvrir({ base, query, w: W, h: H, init: () => {
  let t0 = 0
  window.__bancPointerups = []
  document.addEventListener('pointerup', () => {
    t0 = performance.now(); window.__bancUpAt = t0
    window.__bancJoinAt = null; window.__bancJoinRenduAt = null
  }, true)
  document.addEventListener('pointerup', () => { window.__bancPointerups.push(performance.now() - t0) })
  // DANS l'événement du relâché, après le gestionnaire de la surface (remontée) :
  // toute bande de gomme vivante doit être au CHAMP, où son depth efface. Une
  // bande restituée sans montage serait remontée plus tard par la file, AVEC
  // fondu — invisible à toute mesure prise après une pause (leçons 41/43).
  document.addEventListener('pointerup', () => {
    const E = window.__encre
    if (!E?.stack) return
    window.__bancGommesHorsChamp = E.strokes
      .filter(s => !s.deleted && s.erase && !E.stack.fieldFor(s.layerId, s.nd ?? 0).has(s.id)).map(s => s.id)
  })
} })
const res = []
const scenesSauvees = new Map()
const pause = async () => { await page.waitForTimeout(140); await frame(page, 3) }
const trace = async (pts, options = {}) => {
  const gene = await obstacle(page, pts)
  if (gene) throw new Error(gene)
  await geste(cdp, pts, { type: 'pen', ...options }); await pause()
}
const touche = async k => { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press(k); await pause() }
const capture = async n => {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1540, y: 120, pointerType: 'pen' })
  await pause(); await page.screenshot({ path: path.join(out, `${n}.png`) })
}
const captureExport = async n => {
  // L’export natif retire teinte et guides sans désélectionner les morceaux.
  // Deux exports se comparent entre eux, jamais à un screenshot du viewport.
  const attente = page.waitForEvent('download', { timeout: 15000 })
  const bilan = await page.evaluate(() => window.__encre.exporter({ cadre: 'vue', taille: 1, fond: true, telecharger: true }))
  if (bilan.refus) throw new Error(`Export de mesure : ${bilan.refus}`)
  await (await attente).saveAs(path.join(out, `${n}.png`))
}
const lire = () => page.evaluate(() => {
  const E = window.__encre
  return {
    ids: E.selectionIds(), pending: E.decoupeEnAttente(), camera: { x: E.camera.x, y: E.camera.y, zoom: E.camera.zoom, nd: E.camera.nd ?? 0 },
    accrochage: E.accrochage(), poignees: E.poignees(),
    recs: E.strokes.map(s => ({ id: s.id, deleted: s.deleted, erase: s.erase, order: s.order, couleur: s.color, alpha: s.alpha, layer: s.layerId, nd: s.nd ?? 0,
      origine: [s.originX, s.originY], drawZoom: s.drawZoom, points: [...s.points], brush: { ...s.brush }, bbox: [s.wx0, s.wy0, s.wx1, s.wy1] })),
    toast: document.getElementById('toast')?.textContent,
    pointerupMs: window.__bancPointerups?.at(-1) ?? null,
    joinApresUpMs: window.__bancJoinAt == null ? null : window.__bancJoinAt - window.__bancUpAt,
    joinPremiereFrameMs: window.__bancJoinRenduAt == null ? null : window.__bancJoinRenduAt - window.__bancUpAt,
  }
})
const compte = s => s.recs.filter(r => !r.deleted && r.id !== 0).length
function densifier(b64, nombre) {
  // Fixture longue : interpolation des points CDP, puis VRAI import natif.
  // Pas 50 000 événements CDP ni écriture directe dans un trait vivant.
  const brut = gunzipSync(Buffer.from(b64, 'base64')), len = brut.readUInt32LE(8)
  const m = JSON.parse(brut.subarray(12, 12 + len).toString()), region = brut.subarray(12 + len)
  const morceaux = []; let off = 0
  for (let si = 0; si < m.strokes.length; si++) {
    const s = m.strokes[si], vieux = region.subarray(s.off, s.off + s.n * 4)
    let neuf = vieux
    if (si > 0 && s.forme === undefined) {
      neuf = Buffer.alloc(nombre * 12)
      for (let i = 0; i < nombre; i++) {
        const t = i / (nombre - 1) * (s.n / 3 - 1), k = Math.min(s.n / 3 - 2, Math.floor(t)), f = t - k
        for (let a = 0; a < 3; a++) neuf.writeFloatLE(vieux.readFloatLE((k * 3 + a) * 4) * (1 - f) + vieux.readFloatLE(((k + 1) * 3 + a) * 4) * f, (i * 3 + a) * 4)
      }
    }
    s.off = off; s.n = neuf.length / 4; off += neuf.length; morceaux.push(neuf)
  }
  const points = Buffer.concat(morceaux); let hash = 2166136261
  for (const b of points) hash = Math.imul(hash ^ b, 16777619) >>> 0
  m.pointsFnv = hash.toString(16)
  let json = Buffer.from(JSON.stringify(m)); json = Buffer.concat([json, Buffer.alloc((4 - ((12 + json.length) % 4)) % 4, 32)])
  const h = Buffer.alloc(12); h.write('ENCREDOC'); h.writeUInt32LE(json.length, 8)
  return gzipSync(Buffer.concat([h, json, points])).toString('base64')
}
// Comparer des prises de la même scène évite le bruit du rééchantillonnage
// de nouveaux traits entre deux serveurs (horloge CDP ±0,1 ms).
const python = String.raw`
import json,sys
from PIL import Image,ImageChops
a=Image.open(sys.argv[1]).convert('RGB').crop(tuple(json.loads(sys.argv[3])))
b=Image.open(sys.argv[2]).convert('RGB').crop(tuple(json.loads(sys.argv[3])))
aa=a.convert('L');bb=b.convert('L');d=ImageChops.difference(a,b)
mx=ImageChops.lighter(ImageChops.lighter(*d.split()[:2]),d.split()[2])
n=lambda im: im.histogram()[255]
mk=lambda im,t: im.point(lambda v:255 if v<t else 0)
inkA=mk(aa,230);inkB=mk(bb,230)
lost=ImageChops.subtract(inkA,inkB);gain=ImageChops.subtract(inkB,inkA)
strong=mx.point(lambda v:255 if v>8 else 0)
print(json.dumps({'perdus':n(lost),'gagnes':n(gain),'pixels_hors_aa':n(strong),'max_ecart_rgb':mx.getextrema()[1],
 'perdus_hors_aa':n(ImageChops.multiply(lost,strong)),'gagnes_hors_aa':n(ImageChops.multiply(gain,strong)),
 'seuil_encre':230,'tolerance_aa_par_canal':8}))
`
const pixels = (a, b) => {
  const r = spawnSync('python3', ['-c', python, path.join(out, `${a}.png`), path.join(out, `${b}.png`), JSON.stringify(ROI)], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`Mesure PIL : ${r.stderr}`)
  return JSON.parse(r.stdout)
}
const coupeReelle = nom => {
  // Oracle binaire indépendant du moteur : l’encre initiale est partagée par
  // le polygone CDP exact, puis sa partie intérieure est décalée de 100 px.
  // Une couronne de 2 px au bord absorbe seulement le sampling de l’AA.
  const r = spawnSync('python3', ['-c', String.raw`
import sys,json
from PIL import Image,ImageDraw,ImageChops,ImageFilter
a=Image.open(sys.argv[1]).convert('L');b=Image.open(sys.argv[2]).convert('L')
poly=json.loads(sys.argv[3]);roi=tuple(json.loads(sys.argv[4]))
ink=lambda im:im.point(lambda v:255 if v<230 else 0)
p=Image.new('L',a.size,0);ImageDraw.Draw(p).polygon([tuple(q[:2]) for q in poly],fill=255)
inside=ImageChops.multiply(ink(a),p);outside=ImageChops.subtract(ink(a),inside)
expected=ImageChops.lighter(outside,ImageChops.offset(inside,100,0));actual=ink(b)
halo=ImageChops.subtract(p.filter(ImageFilter.MaxFilter(5)),p.filter(ImageFilter.MinFilter(5)))
halo=ImageChops.lighter(halo,ImageChops.offset(halo,100,0));keep=ImageChops.invert(halo)
lost=ImageChops.subtract(expected,actual);gain=ImageChops.subtract(actual,expected)
n=lambda im:im.crop(roi).histogram()[255]
print(json.dumps({'perdus_attendus':n(lost),'pris_hors_lasso':n(gain),'perdus_hors_halo_2px':n(ImageChops.multiply(lost,keep)),
 'pris_hors_halo_2px':n(ImageChops.multiply(gain,keep)),'seuil_encre':230,'halo_anticrenelage_px':2}))
`, path.join(out, `${nom}-avant-encre.png`), path.join(out, `${nom}-deplace-encre.png`), JSON.stringify(cercle), JSON.stringify(ROI)], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`Oracle coupe : ${r.stderr}`)
  return JSON.parse(r.stdout)
}
try {
  for (const outil of outils) for (const taille of tailles) for (const cas of casDemandes) {
    if (res.length) await recharger(page, { query })
    const nom = `${outil}-${taille}-${cas}`
    await reglerMagnetisme(page, false)
    if (ZOOM !== 1) {
      await page.evaluate(z => { const c = window.__encre.camera; c.zoomAtDirect(860, 640, z / c.tzoom) }, ZOOM)
      await pause()
    }
    await choisirOutil(page, outil); await reglerTaille(page, taille)
    await verrouEpaisseur(page, LOCK)
    await reglerOpacite(page, outil === 'surligneur' ? .45 : 1); await touche('1')
    let geo
    const cle = `${outil}-${taille}`
    const sauve = scenesSauvees.get(cle)
    if (sauve) {
      await page.evaluate(b64 => window.__encre.encreImporter(b64), sauve.octets)
      await page.waitForTimeout(450); await frame(page, 4)
      geo = sauve.geo
    } else {
      geo = []
      for (const s of geometrie) {
        await trace(segment(...s.A, ...s.B, 35, .9))
        geo.push({ ...s, id: await page.evaluate(() => window.__encre.strokes.length - 1) })
      }
      let octets = await page.evaluate(async () => { await window.__encre.encreExporter(false); return window.__encre.encreOctets() })
      if (POINTS) {
        octets = densifier(octets, POINTS)
        const r = await page.evaluate(b64 => window.__encre.encreImporter(b64), octets)
        if (!r.ok) throw new Error(`Fixture longue refusée : ${JSON.stringify(r)}`)
        await page.waitForTimeout(450); await frame(page, 4)
      }
      scenesSauvees.set(cle, { octets, geo })
    }
    if (cas === 'gomme') {
      // Une GOMME à cheval sur le lasso, qui mord aussi deux traits : la bande
      // est en attente SANS aperçu (son depth efface depuis le champ). Après
      // l'aller-retour, l'encre qu'elle efface ne doit pas réapparaître.
      await choisirOutil(page, 'gomme'); await reglerTaille(page, 24)
      await trace(segment(CX + R - 8, CY - 130, CX + R + 8, CY + 130, 30, .9))
      await pause()
    }
    const avant = await lire(); await capture(`${nom}-avant`)
    if (cas === 'c') await captureExport(`${nom}-avant-encre`)
    // Compte attendu : la gomme ajoute sa bande (et ses morceaux éventuels).
    const NA = cas === 'gomme' ? compte(avant) : N
    if (cas !== 'gomme' && compte(avant) !== N) throw new Error(`${nom} : scène à ${compte(avant)} traits, attendu ${N}`)
    if (cas === 'gomme' && !avant.recs.some(s => !s.deleted && s.erase)) throw new Error(`${nom} : aucune bande de gomme posée`)
    await page.evaluate(() => {
      const E = window.__encre, parents = E.strokes.filter(s => !s.deleted && s.id !== 0)
      const tousVivants = () => parents.every(s => !s.deleted)
      for (const s of parents) {
        let deleted = s.deleted
        Object.defineProperty(s, 'deleted', { configurable: true, enumerable: true, get: () => deleted, set: v => {
          deleted = v
          if (!v && window.__bancUpAt && tousVivants()) window.__bancJoinAt = performance.now()
        } })
      }
      E.app.ticker.add(() => {
        if (window.__bancJoinAt != null && window.__bancJoinRenduAt == null && tousVivants()) window.__bancJoinRenduAt = performance.now()
      }, null, -100)
    })
    await choisirOutil(page, 'selection'); await choisirModeSelection(page, 'lasso'); await trace(cercle)
    const selection = await lire()
    // Une sélection composée uniquement d’aperçus partiels peut avoir ids=[]
    // avant matérialisation : pendingSplits est aussi une sélection réelle.
    if (!selection.pending.length) throw new Error(`${nom} : aucune sélection partielle`)
    const q = { nom, outil, taille, cas, geometrie: geo, avant, selection }
    res.push(q)
    if (cas !== 'a') await choisirOutil(page, 'transform')
    if (cas === 'b') await trace([[CX, CY, .5], [CX, CY, .5]])
    else if (cas === 'c1') await trace([...segment(CX, CY, CX + 100, CY, 25, .5), ...segment(CX + 100, CY, CX, CY, 25, .5).slice(1)])
    else if (cas === 'nudge0' || cas === 'nudge2') {
      await page.evaluate(() => document.activeElement?.blur())
      for (let i = 0; i < 10; i++) await page.keyboard.press('Shift+ArrowRight')
      if (cas === 'nudge2') {
        await page.waitForTimeout(350); await frame(page, 3)
        q.deplace = await lire(); await captureExport(`${nom}-deplace-encre`)
      }
      for (let i = 0; i < 10; i++) await page.keyboard.press('Shift+ArrowLeft')
      q.nudgeFinBrut = await lire()
      await page.waitForTimeout(350); await frame(page, 3)
    }
    else if (cas === 'rotation') {
      const tourner = (p, c, a) => [c[0] + Math.cos(a) * (p[0] - c[0]) - Math.sin(a) * (p[1] - c[1]), c[1] + Math.sin(a) * (p[0] - c[0]) + Math.cos(a) * (p[1] - c[1])]
      for (const signe of [1, -1]) {
        const h = (await lire()).poignees
        if (!h?.rotate || !h?.nw || !h?.se) throw new Error(`${nom} : poignées de rotation absentes`)
        const c = [(h.nw[0] + h.se[0]) / 2, (h.nw[1] + h.se[1]) / 2]
        await trace(Array.from({ length: 25 }, (_, i) => [...tourner(h.rotate, c, signe * Math.PI / 6 * i / 24), .5]))
      }
    } else if (cas === 'petit') {
      // Ajustement FIN au premier glissé (C5 de la garde) : +12 puis +4 px dans
      // le même geste. La place d'origine n'est pas armée (< 3 seuils) : la
      // sélection doit rester à +4, jamais se recoller à son départ.
      await trace([...segment(CX, CY, CX + 12, CY, 8, .5), ...segment(CX + 12, CY, CX + 4, CY, 6, .5).slice(1)])
    } else if (cas !== 'a' && cas !== 'b') {
      await trace(segment(CX, CY, CX + 100, CY, 25, .5))
      q.deplace = await lire(); await capture(`${nom}-deplace`)
      if (cas === 'c') {
        await captureExport(`${nom}-deplace-encre`)
        q.coupeReelle = coupeReelle(nom)
        j.note(`${nom} · coupe réelle (tranche 2, observation) : ${JSON.stringify(q.coupeReelle)}`)
      }
      // Les 100 px initiaux sont libres ; seul le retour teste l’aimant.
      if (cas === 'aimant') {
        const m = await reglerMagnetisme(page, true)
        if (!m.ok) throw new Error(`${nom} : aimant non activé`)
      }
      if (cas === 'ordre') {
        await choisirOutil(page, 'selection')
        // Le semis est SOUS nos traits : Premier plan serait un faux test
        // neutre. Arrière-plan les passe sous lui et change vraiment order.
        await cliquerBarreSelection(page, 'btn-sel-arr-arriere')
        if (await page.evaluate(() => document.getElementById('sel-plus').classList.contains('ouvert'))) await touche('Escape')
        await choisirOutil(page, 'transform')
        q.modification = await lire()
        if (!q.modification.ids.length || !q.modification.recs.some(s => !s.deleted && s.order !== q.deplace.recs[s.id]?.order)) throw new Error(`${nom} : changement d’ordre non joué`)
      }
      if (cas === 'couleur') {
        // Opération native de recoloration (même écrivain que le panneau et
        // l’API), sans mutation directe de strokes ni nouveau chemin moteur.
        await page.evaluate(() => {
          const E = window.__encre, ids = E.selectionIds()
          const op = { type: 'recolor', ids: Uint32Array.from(ids), before: Uint32Array.from(ids.map(id => parseInt(E.strokes[id].color.slice(1), 16))), after: new Uint32Array(ids.length).fill(0xd02020) }
          E.history.apply(op, false); E.history.push(op)
        })
        q.modification = await lire()
        if (!q.modification.ids.length || !q.modification.recs.some(s => !s.deleted && s.couleur === '#d02020')) throw new Error(`${nom} : recoloration non jouée`)
      }
      if (cas === 'verrou-zoom') {
        if (!LOCK || ZOOM !== 1) throw new Error('verrou-zoom exige BANC_LOCK=1 et BANC_ZOOM=1')
        await page.evaluate(() => { const c = window.__encre.camera; c.zoomAtDirect(860, 640, 2 / c.tzoom) })
        await pause()
      }
      const retourX = CX + (cas === 'aimant' || cas === 'sans-aimant' ? 4 : cas === 'loin' ? 30 : 0)
      await trace(segment(CX + (cas === 'verrou-zoom' ? 200 : 100), CY, retourX, CY, 25, .5), { sansRelache: true })
      q.guideAvantRelache = (await lire()).accrochage
      await relacher(cdp, retourX, CY, 'pen'); await pause()
    }
    q.retourImmediate = await lire()
    if (['c', 'c1', 'aimant', 'sans-aimant', 'gomme', 'nudge0', 'nudge2', 'verrou-zoom'].includes(cas)) {
      // La restitution est SYNCHRONE au relâché (aucune pré-cuisson) : cette
      // attente ne doit jamais servir, elle borne seulement une régression.
      const parents = avant.recs.filter(s => !s.deleted && s.id !== 0).map(s => s.id)
      await page.waitForFunction(ids => ids.every(id => !window.__encre.strokes[id]?.deleted), parents, { timeout: 2000 }).catch(() => {})
      await frame(page, 2)
    }
    q.retour = await lire()
    if (cas === 'gomme' && !new URLSearchParams(query).has('legacy')) {
      q.gommesHorsChamp = await page.evaluate(() => window.__bancGommesHorsChamp ?? null)
      j.cas(`${nom} · gomme au champ dès le relâché`, 'aucune bande de gomme hors du champ dans l’événement du relâché', q.gommesHorsChamp,
        Array.isArray(q.gommesHorsChamp) && q.gommesHorsChamp.length === 0)
    }
    await touche('Escape'); await touche('Escape'); await capture(`${nom}-apres`)
    q.apres = await lire()
    let reference = `${nom}-avant`
    if (cas === 'verrou-zoom') {
      // Oracle : les vrais parents originaux au MÊME zoom, depuis leur .encre
      // antérieur au lasso ; ni restitution du moteur ni zoom de screenshot.
      await page.evaluate(b64 => window.__encre.encreImporter(b64), scenesSauvees.get(cle).octets)
      await page.waitForTimeout(450); await frame(page, 4)
      await page.evaluate(() => { const c = window.__encre.camera; c.zoomAtDirect(860, 640, 2 / c.tzoom) })
      await pause(); reference = `${nom}-source-zoom`; await capture(reference)
    }
    q.pixels = pixels(reference, `${nom}-apres`)
    const exact = q.pixels.pixels_hors_aa === 0 && compte(q.apres) === NA
    if (cas === 'rotation') {
      j.cas(`${nom} · observation inverse`, 'rotation réellement jouée, mesure sans promesse de restitution', { ...q.pixels, traits: compte(q.apres) }, true)
    } else if (cas === 'loin' || cas === 'petit' || cas === 'ordre' || cas === 'couleur') {
      const attendu = cas === 'ordre' ? 'morceaux conservés après changement d’ordre' : cas === 'couleur' ? 'morceaux conservés après recoloration' : cas === 'petit' ? 'ajustement fin gardé à +4 px (origine non armée)' : 'morceaux conservés, retour à +30 px (hors seuil)'
      j.cas(nom, attendu, { ...q.pixels, traits: compte(q.apres) }, compte(q.apres) > NA && (cas !== 'couleur' || q.apres.recs.some(s => !s.deleted && s.couleur === '#d02020')))
    } else {
      j.cas(nom, `${NA}→${NA}, 0 pixel hors tolérance AA ±8`, { ...q.pixels, traits: compte(q.apres), selectionActive: q.retour.ids.length }, exact)
      if (['c', 'c1', 'aimant', 'sans-aimant', 'gomme', 'nudge0', 'nudge2', 'verrou-zoom'].includes(cas)) {
        // B1 de la garde : jamais le trait ENTIER en sélection après le retour.
        // L'état doit être CELUI DU LÂCHER DU LASSO — mêmes découpes en attente,
        // mêmes traits entiers — pour que Suppr ne prenne que l'entouré.
        const ens = a => JSON.stringify([...a].sort((x, y) => x - y))
        const enAttente = q.retour.pending.map(p => p.id), lasso = q.selection.pending.map(p => p.id)
        j.cas(`${nom} · sélection = celle du lasso`, 'mêmes découpes en attente et mêmes traits entiers qu’au lâcher du lasso',
          { enAttente: enAttente.length, auLasso: lasso.length, entiers: q.retour.ids.length, entiersAuLasso: q.selection.ids.length },
          enAttente.length > 0 && ens(enAttente) === ens(lasso) && ens(q.retour.ids) === ens(q.selection.ids))
      }
    }
    if (cas === 'nudge0' || cas === 'nudge2') {
      await touche('Meta+z'); q.undo = await lire(); await touche('Escape')
      if (cas === 'nudge2') {
        await captureExport(`${nom}-undo-encre`)
        q.undoPixels = pixels(`${nom}-deplace-encre`, `${nom}-undo-encre`)
        j.cas(`${nom} · undo`, 'morceaux à +100 px au pixel', q.undoPixels, q.undoPixels.pixels_hors_aa === 0 && compte(q.undo) > NA)
      } else {
        const geometries = s => s.recs.filter(r => !r.deleted && r.id !== 0).map(r => [r.id, r.origine, r.points, r.drawZoom, r.order, r.layer, r.nd])
        q.undoIdentiqueAuBrut = JSON.stringify(geometries(q.undo)) === JSON.stringify(geometries(q.nudgeFinBrut))
        j.cas(`${nom} · undo`, 'morceaux à leur dernière place', { traits: compte(q.undo), geometrieIdentique: q.undoIdentiqueAuBrut }, compte(q.undo) > NA && q.undoIdentiqueAuBrut)
      }
      await touche('Meta+Shift+z'); await touche('Escape'); q.redo = await lire(); await capture(`${nom}-redo`)
      q.redoPixels = pixels(`${nom}-avant`, `${nom}-redo`)
      j.cas(`${nom} · redo`, 'parents au pixel', q.redoPixels, q.redoPixels.pixels_hors_aa === 0 && compte(q.redo) === NA)
    }
    if (cas === 'c') {
      await touche('Meta+z'); q.undo = await lire(); await touche('Escape'); await capture(`${nom}-undo`)
      await captureExport(`${nom}-undo-encre`)
      q.undoPixels = pixels(`${nom}-deplace-encre`, `${nom}-undo-encre`)
      j.cas(`${nom} · undo`, 'morceaux à la dernière place +100 px', q.undoPixels, q.undoPixels.pixels_hors_aa === 0 && compte(q.undo) === compte(q.deplace))
      await touche('Meta+Shift+z'); await touche('Escape'); q.redo = await lire(); await capture(`${nom}-redo`)
      q.redoPixels = pixels(`${nom}-avant`, `${nom}-redo`)
      j.cas(`${nom} · redo`, 'parents au pixel', { ...q.redoPixels, traits: compte(q.redo) }, q.redoPixels.pixels_hors_aa === 0 && compte(q.redo) === NA)
      const exportEtat = await page.evaluate(async () => { const E = window.__encre; return { resultat: await E.encreExporter(false), octets: E.encreOctets() } })
      if (!exportEtat.octets) throw new Error(`${nom} : export natif sans octets`)
      await fs.writeFile(path.join(out, `${nom}.encre`), Buffer.from(exportEtat.octets, 'base64'))
      await recharger(page, { query })
      q.import = await page.evaluate(b64 => window.__encre.encreImporter(b64), exportEtat.octets)
      await page.waitForTimeout(450); await frame(page, 6); await capture(`${nom}-recharge`); q.recharge = await lire()
      q.rechargePixels = pixels(`${nom}-avant`, `${nom}-recharge`)
      // Les ids peuvent être compactés à l’import : le compteur du semis se
      // lit sur le document avant/après import, pas sur l’id 0 arbitraire.
      const nImport = q.recharge.recs.filter(s => !s.deleted).length
      j.cas(`${nom} · recharge .encre`, `${N + 1} traits dont semis, parents au pixel`, { ...q.rechargePixels, traitsDocument: nImport, import: q.import }, q.rechargePixels.pixels_hors_aa === 0 && nImport === N + 1)
      // Contre-preuve physique : la capture d’un déplacement réel NE DOIT
      // PAS passer pour la capture d’origine avec le même comparateur.
      const p = pixels(`${nom}-avant`, `${nom}-deplace`)
      j.cas(`${nom} · déplacement réel contre-preuve`, '0 pixel modifié', p, p.pixels_hors_aa === 0, { contrePreuve: true })
    }
    await fs.writeFile(path.join(out, 'resultats.json'), JSON.stringify({ base, query, nombre: N, pointsFixture: POINTS || 35, verrou: LOCK, zoomDemande: ZOOM, roi: ROI, res, erreurs }, null, 2))
  }
  j.cas('exécution', '0 erreur JavaScript', erreurs, erreurs.length === 0)
} finally {
  await reglerMagnetisme(page, false).catch(() => {})
  await fs.writeFile(path.join(out, 'resultats.json'), JSON.stringify({ base, query, nombre: N, pointsFixture: POINTS || 35, verrou: LOCK, zoomDemande: ZOOM, roi: ROI, res, erreurs }, null, 2))
  await fermer()
}
const bilan = j.bilan()
console.log(bilan.texte)
await fs.writeFile(path.join(out, 'bilan.json'), JSON.stringify(bilan, null, 2))
process.exitCode = bilan.code
