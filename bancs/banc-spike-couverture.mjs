/**
 * BANC — SPIKE D0′ DU MOTEUR DE BROSSES : le shader de couverture analytique
 * sur le GPU RÉEL de la machine plancher (`docs/moteur-brosses/spec.md` § 6).
 *
 * Avant toute plomberie dans le moteur, on MESURE ce que coûte la voie D sur
 * l'Air M2 : la page `bancs/spike-couverture/` (WebGL2 brut, sans Pixi) importe
 * LE module de cellules (`src/couverture/modele.ts`) et LE GLSL de production
 * (`src/couverture/shader.ts`), et l'oracle f64 (`oracle.ts`) juge le GPU.
 *
 * ═══════════════════ CE QU'IL MESURE ═══════════════════
 *
 *  (a) écart GPU / oracle ≤ 2/255 HORS BANDE (la bande = là où une décision
 *      discrète du modèle, déplacée d'un pixel, change M de plus d'un
 *      demi-niveau : f32 et f64 y tranchent légitimement différemment) — sur le
 *      zigzag de référence (×1, ×8 sur l'encoche d'un virage, ×100 et ×10 000 sur
 *      un croisement), et sur 20 000 pixels de la scène de 2 000 traits ;
 *  (b) le temps GPU d'une frame ×1 (2 000 traits, 8 draw calls, cible
 *      2 880 × 1 800) : `EXT_disjoint_timer_query_webgl2` si Chrome l'expose,
 *      sinon p95 sur 600 frames synchronisées par relecture d'un pixel —
 *      CRITÈRE p95 < 8 ms, jugé sur la série la PLUS CALME des trois ;
 *  (c) K (éléments par cellule) à ×1, ×10, ×100, ×1000 : p95 ≤ 16 à ×1 et ≤ 48
 *      à ×100 ;
 *  (d) mémoire des textures de données, temps JS de construction de la scène,
 *      et le trait VIF de 600 points reconstruit en entier (~1 ms visé).
 *
 * ═══════════════════ CONTRE-PREUVES (leçon n°95) ═══════════════════
 *
 *  • texture de données laissée aux filtres PAR DÉFAUT (incomplète) : le texel
 *    lu doit être faux (§ 6 f) ;
 *  • shader faussé de 3 % sur l'opacité : l'oracle doit le voir ;
 *  • sans décimation : K doit exploser au-delà de 16 ;
 *  • (santé) la scène dessinée deux fois doit coûter ≥ 1,6 fois plus : un
 *    chronomètre qui ne voit pas la charge ne mesure rien.
 *
 * ═══════════════════ MACHINE CALME ═══════════════════
 *
 * D'autres agents font tourner des bancs Chrome au vrai GPU. Avant CHAQUE
 * série : `pgrep -fl "node bancs|Google Chrome for Testing|Chrome.*remote-debugging"`
 * (les lignes de CE banc exclues) et `uptime`. Trois séries espacées ; le
 * critère se juge sur la plus calme (le moins d'autres processus, puis la
 * charge la plus basse) ; les deux autres sont rendues avec leur contexte.
 *
 * Serveur Vite À LUI sur 5196 (jamais 5173/4180/4181), sans HMR ni
 * surveillance de fichiers, isolé (COOP/COEP : horloge à 5 µs). Chrome VISIBLE
 * (`headless: false`) : le GPU réel, pas le rendu logiciel du headless. La
 * fenêtre doit rester au premier plan.
 *
 *   npm run banc:spike-couverture
 *   npm run banc:spike-couverture -- --series 1 --pause 0 --frames 300
 *   npm run banc:spike-couverture -- --chrono-seul        (les séries seules)
 *   npm run banc:spike-couverture -- --chrono-seul --sans-diagnostic --series 1 --pause 0
 *   npm run banc:spike-couverture -- --uniforme           (répartition pessimiste)
 *   npm run banc:spike-couverture -- --vif-ubo --series 3 --pause 0
 *        (D1 : éléments lus dans un UBO contre la texture, GLSL de production,
 *         un trait vif plein écran et 50 posés — `window.__spike.vifUbo`)
 *
 * `ENCRE_SPIKE_PORT` remplace le port 5196 quand un autre banc le tient.
 */

import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { deflateSync } from 'node:zlib'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

import { jouer } from './harnais.mjs'

const RACINE = path.resolve(import.meta.dirname, '..')
const PORT = Number(process.env.ENCRE_SPIKE_PORT ?? 5196)
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const SORTIES = path.join(RACINE, 'bancs/sorties/spike-couverture')

const args = process.argv.slice(2)
const opt = (nom, defaut) => {
  const i = args.indexOf(`--${nom}`)
  return i >= 0 && i + 1 < args.length ? Number(args[i + 1]) : defaut
}
const SERIES = opt('series', 3)
const PAUSE_S = opt('pause', 60)
const FRAMES = opt('frames', 600)
const CHRONO_SEUL = args.includes('--chrono-seul')
const UNIFORME = args.includes('--uniforme')
const SANS_DIAGNOSTIC = args.includes('--sans-diagnostic')
const VIF_UBO = args.includes('--vif-ubo')

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

/* ───────────────────────────── contexte machine ───────────────────────────── */

/**
 * La commande de la consigne, telle quelle, puis les lignes de CE banc retirées
 * (le processus node, son shell npm, le Chrome qu'il pilote) : ce qui reste est
 * la concurrence réelle pour le GPU.
 */
function contexte(pidsAMoi) {
  const r = spawnSync('pgrep', ['-fl', 'node bancs|Google Chrome for Testing|Chrome.*remote-debugging'], { encoding: 'utf8' })
  const lignes = (r.stdout || '').trim().split('\n').filter(Boolean)
  const autres = lignes.filter((l) => !pidsAMoi.includes(Number(l.split(' ')[0])))
  const uptime = spawnSync('uptime', [], { encoding: 'utf8' }).stdout.trim()
  const charge = Number((uptime.match(/load averages?: ([\d.,]+)/) || [])[1]?.replace(',', '.') ?? NaN)
  const batt = spawnSync('pmset', ['-g', 'batt'], { encoding: 'utf8' }).stdout.split('\n')[0]?.trim() ?? ''
  return {
    pgrepWc: lignes.length,
    autres: autres.length,
    autresDetail: autres.map((l) => l.slice(0, 110)),
    uptime,
    charge1: charge,
    alimentation: batt,
    heure: new Date().toLocaleTimeString('fr-FR'),
  }
}

/* ───────────────────────────── PNG ───────────────────────────── */

const TABLE_CRC = (() => {
  const t = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c
  }
  return t
})()

function png(w, h, rgba) {
  const crc = (b) => {
    let c = -1
    for (const x of b) c = TABLE_CRC[(c ^ x) & 255] ^ (c >>> 8)
    return (c ^ -1) >>> 0
  }
  const morceau = (type, donnees) => {
    const l = Buffer.alloc(4)
    l.writeUInt32BE(donnees.length)
    const td = Buffer.concat([Buffer.from(type), donnees])
    const c = Buffer.alloc(4)
    c.writeUInt32BE(crc(td))
    return Buffer.concat([l, td, c])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const brut = Buffer.alloc((w * 4 + 1) * h)
  for (let j = 0; j < h; j++) rgba.copy(brut, j * (w * 4 + 1) + 1, j * w * 4, (j + 1) * w * 4)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    morceau('IHDR', ihdr),
    morceau('IDAT', deflateSync(brut)),
    morceau('IEND', Buffer.alloc(0)),
  ])
}

function ecrireImages(res, prefixe, reference = null) {
  const im = res.images
  mkdirSync(SORTIES, { recursive: true })
  for (const cle of ['oracle', 'gpu', 'ecart']) {
    writeFileSync(path.join(SORTIES, `${prefixe}-${cle}.png`), png(im.w, im.h, Buffer.from(im[cle], 'base64')))
  }
  if (reference !== null) writeFileSync(reference, png(im.w, im.h, Buffer.from(im.oracle, 'base64')))
  delete res.images
}

/* ───────────────────────────── le banc ───────────────────────────── */

const mesures = { debut: new Date().toISOString(), series: [] }

await jouer('Spike D0′ — couverture analytique sur le GPU réel (Air M2)', async (j) => {
  const serveur = await createServer({
    root: RACINE,
    configFile: false,
    logLevel: 'error',
    server: {
      port: PORT,
      strictPort: true,
      hmr: false,
      watch: null,
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      },
    },
    esbuild: { target: 'es2022' },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  await serveur.listen()
  let nav = null
  try {
    nav = await chromium.launch({
      executablePath: CHROME,
      headless: false,
      args: ['--window-position=0,0', '--window-size=1280,900'],
    })
    // Le Chrome piloté DESCEND de ce processus node (Playwright le lance, et
    // ses processus de rendu et GPU sont ses propres enfants) : toute la
    // descendance est retirée du décompte, pas seulement les enfants directs.
    const descendance = (pid) => {
      const enfants = (spawnSync('pgrep', ['-P', String(pid)], { encoding: 'utf8' }).stdout || '')
        .trim().split('\n').filter(Boolean).map(Number)
      return enfants.flatMap((e) => [e, ...descendance(e)])
    }
    const pidsAMoi = [process.pid, process.ppid, ...descendance(process.pid)]
    const ctx = await nav.newContext({ viewport: { width: 1200, height: 780 } })
    const page = await ctx.newPage()
    const erreurs = []
    page.on('pageerror', (e) => erreurs.push(String(e)))
    await page.goto(`http://localhost:${PORT}/bancs/spike-couverture/index.html${UNIFORME ? '?repartition=uniforme' : ''}`)
    await page.waitForFunction(() => window.__spike?.pret === true, null, { timeout: 120000 })
    const vis = await page.evaluate(() => document.visibilityState)
    if (vis !== 'visible') throw new Error(`fenêtre occluse (${vis}) : les mesures GPU seraient fausses`)

    const info = await page.evaluate(() => window.__spike.info())
    mesures.info = info
    j.note(`GPU : ${info.rendu} · ${info.version} · highp fragment ${JSON.stringify(info.precisionFragmentHighp)}`)
    j.note(`extensions : ${JSON.stringify(info.extensions)} · varyings ${info.maxVaryings} · attributs ${info.maxAttributs} · bloc uniforme ${info.maxBlocUniforme} o · répartition ${info.repartition} · scène générée en ${info.msGenerationScene} ms`)
    j.cas('fragment highp réel (≥ 23 bits de mantisse)', '≥ 23', info.precisionFragmentHighp?.precision, (info.precisionFragmentHighp?.precision ?? 0) >= 23)

    /* — D1 : UBO contre texture (le vif, puis 50 posés) ; rien d'autre n'est joué — */
    if (VIF_UBO) {
      mesures.vifUbo = []
      for (let s = 0; s < SERIES; s++) {
        if (s > 0 && PAUSE_S > 0) await dormir(PAUSE_S * 1000)
        const ctxMachine = contexte(pidsAMoi)
        const r = await page.evaluate((f) => window.__spike.vifUbo(f), Math.max(60, Math.floor(FRAMES / 3)))
        mesures.vifUbo.push({ contexte: ctxMachine, ...r })
        j.note(`série ${s + 1} [${ctxMachine.heure}] autres ${ctxMachine.autres} · ${ctxMachine.uptime}`)
        for (const nom of ['vif', 'remplissage']) {
          const m = r[nom]
          const p50 = (k) => [m[`${k}0`].p50, m[`${k}1`].p50].join('/')
          const p95 = (k) => [m[`${k}0`].p95, m[`${k}1`].p95].join('/')
          j.note(`   ${nom} : ${m.traits} trait(s), ${m.elements} éléments, ${m.cellules} cellules, ${Math.round(m.evaluations / 1e6)} M évaluations · p50 vide ${p50('vide')} · texture ${p50('texture')} · UBO ${p50('ubo')} ms (p95 texture ${p95('texture')} · UBO ${p95('ubo')})`)
          if (s === 0) j.cas(`${nom} : UBO et texture rendent les mêmes octets`, '0 octet différent, encre > 0', { differents: m.octetsDifferents, pxEncre: m.pxEncre }, m.octetsDifferents === 0 && m.pxEncre > 0)
        }
      }
      if (erreurs.length > 0) j.cas('aucune erreur de page', '[]', erreurs.slice(0, 3), false)
      return
    }

    if (!CHRONO_SEUL) {
      /* — § 6 f : le texel — */
      const tx = await page.evaluate(() => window.__spike.verifierTexel(false))
      j.cas('texel de données relu = texel écrit (nearest, sans mipmaps)', 'non nul et égal', tx, tx.nonNul && tx.egal)
      const txCp = await page.evaluate(() => window.__spike.verifierTexel(true))
      j.cas('texel avec les filtres PAR DÉFAUT (texture incomplète)', 'relu = écrit', txCp, txCp.nonNul && txCp.egal, { contrePreuve: true })

      /* — (a) zigzag — */
      const ref = path.join(RACINE, 'bancs/spike-couverture/zigzag-oracle.png')
      const z1 = await page.evaluate(() => window.__spike.exactitudeZigzag(1, 700, 600, 1400, 1200, null, true))
      ecrireImages(z1, 'zigzag-x1', ref)
      mesures.zigzag = { x1: z1 }
      j.cas('zigzag ×1 : écart GPU/oracle hors bande', '≤ 2/255', z1.ecarts, z1.ecarts.horsBande.max <= 2)
      j.note(`zigzag ×1 : ${z1.elements} éléments, ${z1.cellules} cellules de ${z1.taille}, ${z1.pxEncre} px encrés, bande ${z1.ecarts.bande.n} px (max ${z1.ecarts.bande.max}/255), oracle ${z1.msOracle} ms`)
      const zs = await page.evaluate(() => window.__spike.exactitudeZigzag(1, 700, 600, 1400, 1200, 1.03, false))
      j.cas('zigzag ×1, shader faussé de 3 % sur l’opacité', 'hors bande ≤ 2/255', zs.ecarts.horsBande, zs.ecarts.horsBande.max <= 2, { contrePreuve: true })
      // L'encoche du virage (discontinuité de la règle des passages), grossie ×8.
      const z8 = await page.evaluate(() => window.__spike.exactitudeZigzag(8, 420, 762, 1400, 1200, null, true))
      ecrireImages(z8, 'encoche-x8')
      mesures.zigzag.x8encoche = z8
      j.cas('zigzag ×8 sur l’encoche d’un virage : hors bande', '≤ 2/255', z8.ecarts, z8.ecarts.horsBande.max <= 2)
      for (const zoom of [100, 10000]) {
        const zz = await page.evaluate((zm) => window.__spike.exactitudeZigzag(zm, 842, 498, 1400, 1200, null, false), zoom)
        mesures.zigzag[`x${zoom}croisement`] = zz
        j.cas(`zigzag ×${zoom} sur un croisement : hors bande`, '≤ 2/255', { ...zz.ecarts, cellules: zz.cellules, taille: zz.taille }, zz.ecarts.horsBande.max <= 2 && zz.pxEncre > 0)
      }

      /* — (a) scène — */
      const sc = await page.evaluate(() => window.__spike.exactitudeScene(20000))
      mkdirSync(SORTIES, { recursive: true })
      writeFileSync(path.join(SORTIES, 'scene-x1-rgba8-demi.png'), png(sc.image.w, sc.image.h, Buffer.from(sc.image.rgba, 'base64')))
      delete sc.image
      mesures.scene = sc
      j.cas(`scène, 20 000 px (cible ${sc.format}) : écart hors bande`, '≤ 2/255', { max: sc.horsBande.max, p99: sc.horsBande.p99, nSup2: sc.horsBande.nSup2, n: sc.horsBande.n }, sc.horsBande.max <= 2)
      j.note(`scène : bande ${sc.bande.n} px (max ${sc.bande.max ?? 0}/255) · chemin RGBA8 réel hors bande : max ${sc.rgba8HorsBande.max}, p99 ${sc.rgba8HorsBande.p99} niveaux`)
      j.note(`profondeur (traits à M > 0) : ${JSON.stringify(sc.profondeur)}`)
      j.cas('disposition : profondeur ≥ 3 sur la majorité des px encrés', '> 50 %', sc.profondeur.partProfondeur3ParmiEncres, sc.profondeur.partProfondeur3ParmiEncres > 0.5)
      j.note(`point dense (centile 99 de profondeur) : ${JSON.stringify(sc.pointDense)}`)

      /* — (c) K — */
      mesures.k = {}
      for (const zoom of [1, 10, 100, 1000]) {
        const k = await page.evaluate((zm) => window.__spike.statsK(zm, true, 1, 0), zoom)
        mesures.k[`x${zoom}`] = k
        const seuil = zoom === 1 ? 16 : zoom === 100 ? 48 : null
        const ligne = { parCellule: k.kParCellule, parSurface: k.kParSurface, traits: k.traits, cellules: k.cellules }
        if (seuil !== null) j.cas(`K ×${zoom} : p95 par cellule`, `≤ ${seuil}`, ligne, k.kParCellule.p95 <= seuil)
        else j.note(`K ×${zoom} (pas de critère) : ${JSON.stringify(ligne)}`)
      }
      const kSans = await page.evaluate(() => window.__spike.statsK(1, false, 1, 250))
      const kAvec = await page.evaluate(() => window.__spike.statsK(1, true, 1, 250))
      mesures.k.sansDecimation250 = kSans
      mesures.k.avecDecimation250 = kAvec
      j.cas('K ×1 SANS décimation (250 premiers traits)', 'p95 ≤ 16', kSans.kParCellule, kSans.kParCellule.p95 <= 16, { contrePreuve: true })
      j.note(`mêmes 250 traits AVEC décimation : K p95 ${kAvec.kParCellule.p95}, éléments ${kAvec.elements} contre ${kSans.elements}`)

      /* — (d) mémoire, construction, trait vif — */
      const cons = await page.evaluate(() => window.__spike.construction())
      mesures.construction = cons
      j.note(`construction ×1 : ${JSON.stringify(cons)}`)
      j.cas('mémoire des données ×1 : ≤ 3 Mo par lot de 256 traits (§ 6 h)', '≤ 3 Mo', (cons.octetsTexture + cons.octetsInstances) / cons.lots / 1e6,
        (cons.octetsTexture + cons.octetsInstances) / cons.lots <= 3e6)
      const vif = await page.evaluate(() => window.__spike.traitVif(600, 300))
      const vif4 = await page.evaluate(() => window.__spike.traitVif(2400, 150))
      mesures.traitVif = { p600: vif, p2400: vif4 }
      j.cas('trait vif 600 points reconstruit en entier : p50 (téléversement compris)', '≤ 1 ms', vif.msAvecTeleversement, vif.msAvecTeleversement.p50 <= 1)
      j.note(`trait vif 600 pts : ${vif.elements} éléments, ${vif.cellules} cellules ; p95 ${vif.msAvecTeleversement.p95} ms · 2 400 pts : p50 ${vif4.msAvecTeleversement.p50} ms, p95 ${vif4.msAvecTeleversement.p95} ms`)
    }

    /* — (b) les séries de chronométrage — */
    for (let s = 0; s < SERIES; s++) {
      if (s > 0 && PAUSE_S > 0) await dormir(PAUSE_S * 1000)
      const ctxMachine = contexte(pidsAMoi)
      const r = await page.evaluate((f) => window.__spike.chrono(f), FRAMES)
      if (s === 0 && !SANS_DIAGNOSTIC) {
        r.cellules = await page.evaluate((f) => window.__spike.chronoCellules(f), Math.floor(FRAMES / 6))
        r.diagnostic = await page.evaluate((f) => window.__spike.diagnostic(f), Math.floor(FRAMES / 8))
      }
      mesures.series.push({ contexte: ctxMachine, ...r })
      j.note(`série ${s + 1} [${ctxMachine.heure}] autres ${ctxMachine.autres} (pgrep|wc ${ctxMachine.pgrepWc}) · ${ctxMachine.uptime}`)
      j.note(`   ×1 sync p50 ${r.x1.p50} p95 ${r.x1.p95} max ${r.x1.max} ms · finish p95 ${r.x1Finish.p95} · vide p95 ${r.vide.p95} · double p50 ${r.x1Double.p50} · MSAA4 p95 ${r.x1Msaa4.p95} · requêtes ${r.x1Requetes ? `p50 ${r.x1Requetes.p50} (×${r.x1Requetes.rapportAuSync} le sync)` : 'absentes'}`)
      j.note(`   évaluations ×1 : ${JSON.stringify(r.evaluationsX1)} → ${Math.round((r.x1.p50 - r.vide.p50) * 1e6 / r.evaluationsX1.evaluations * 100) / 100} ns/évaluation`)
      j.note(`   plongée (${r.x10.ou}) : ×10 p95 ${r.x10.p95} ms (${r.x10.traits} traits, ${r.x10.evaluations} év.) · ×100 p95 ${r.x100.p95} ms (${r.x100.traits} traits, ${r.x100.evaluations} év.)`)
      if (r.cellules) j.note(`   taille de cellule : ${JSON.stringify(r.cellules)}`)
      if (r.diagnostic) j.note(`   diagnostic (p50 ms) : ${Object.entries(r.diagnostic).map(([k, v]) => `${k} ${v.p50}`).join(' · ')}`)
    }
    // La plus calme : le moins d'autres processus GPU, puis la charge la plus basse.
    const calme = [...mesures.series.keys()].sort((a, b) => {
      const A = mesures.series[a].contexte
      const B = mesures.series[b].contexte
      return A.autres - B.autres || A.charge1 - B.charge1
    })[0]
    const S = mesures.series[calme]
    mesures.serieCalme = calme + 1
    // VERDICT SUR LA MESURE SYNCHRONISÉE, et c'est mesuré, pas un goût :
    //  • `gl.finish()` ne bloque PAS dans Chrome (p95 ≈ 0,015 ms pour une frame
    //    de ~60-90 ms au premier passage) — le repli de la consigne ne mesure rien ;
    //  • `EXT_disjoint_timer_query_webgl2` est exposée par ANGLE-Metal mais rend
    //    26 à 54 fois le temps synchronisé, rapport VARIABLE d'une série à
    //    l'autre : inutilisable comme verdict (rendue brute pour mémoire).
    // La relecture d'un pixel ne rend la main qu'une fois la cible finie : temps
    // mur CPU + GPU, donc borne HAUTE du temps GPU (le coût fixe est `vide`).
    const gpu = S.x1
    const source = 'sync par relecture d’1 px, borne haute'
    j.cas(`temps GPU ×1, 2 000 traits, 2 880 × 1 800 — série ${calme + 1} (la plus calme : ${S.contexte.autres} autres, charge ${S.contexte.charge1}) [${source}]`,
      'p95 < 8 ms', { p50: gpu.p50, p95: gpu.p95, max: gpu.max }, gpu.p95 < 8)
    const ratio = (S.x1Double.p50 - S.vide.p50) / Math.max(1e-6, S.x1.p50 - S.vide.p50)
    j.cas('le chronomètre voit la charge : scène ×2', '≥ 1,6 × (fixe retiré)', Math.round(ratio * 100) / 100, ratio >= 1.6)
    if (erreurs.length > 0) j.cas('aucune erreur de page', '[]', erreurs.slice(0, 3), false)
  } finally {
    mkdirSync(SORTIES, { recursive: true })
    const fichier = path.join(SORTIES, `mesures-${Date.now()}.json`)
    writeFileSync(fichier, JSON.stringify(mesures, null, 2))
    console.error(`mesures complètes : ${fichier}`)
    if (nav !== null) await nav.close()
    await serveur.close()
  }
})
