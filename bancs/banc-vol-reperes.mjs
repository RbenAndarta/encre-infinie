/**
 * BANC DU VOL ENTRE REPÈRES (A36 + P1 + P4 bis, et A43).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * Reda, 29/09 à 23:00, devant la peinture de l'atelier : le saut « La pièce
 * derrière la fenêtre » (×38) → « Rue sous la pluie » (×1) est « vraiment
 * perturbant ». Le saut était l'amorti exponentiel de la molette (90 % du chemin
 * en 200 ms) et la vue d'ensemble arrivait avant d'être cuite. Mesuré au témoin,
 * frames pilotées : 46 frames sur 48 à plus de 90 % de FOND SEUL — et en
 * composite (≥ 2 calques), les tuiles déjà cuites étaient CACHÉES sous la base
 * opaque de l'accumulateur tant que la couverture n'était pas complète.
 *
 * ═══════════════════ CE QU'IL MESURE ═══════════════════
 *
 * Sur la peinture de l'atelier (`ENCRE_DOC`, 24 596 traits, 25 calques) et ses
 * repères (×1, ×38, ×1 695, ×183 839), plus trois repères posés par le banc :
 * « Phare » ×2·10⁹ (racine), « Étage 1 » ×10¹² et « Étage 2 » ×10²⁰ (encre
 * tracée au stylet dans chacun, pour que l'arrivée ait de l'encre).
 *
 * PHASE F — FILM (frames PILOTÉES, `ticker.update` à 1/60 s, leçons n°21/44) :
 * chaque saut, du départ cuit à fond jusqu'à 20 frames après l'arrivée. Par
 * frame : la pose (nœud, zoom LOCAL — dans la bande stable ?), et le masque
 * « fond seul » (pixels à ±2 de la couleur du fond, grille de 4 px). Puis la
 * RÉFÉRENCE : sept frames du film (réparties, arrivée comprise) sont re-posées
 * à l'identique et laissées cuire en temps réel ; un TROU est un pixel « fond
 * seul » dans le film là où la référence a de l'encre. Critères :
 *  (1) trous ≤ SEUIL_TROUS de l'encre de la référence, à CHAQUE frame
 *      échantillonnée — la vue d'ensemble n'arrive plus par morceaux ;
 *  (2) vol : durée dans [0,6 ; 3] s ;
 *  (3) arrivée à la pose EXACTE du repère, au bit, dans son nœud ;
 *  (4) la caméra ne quitte jamais la bande stable de son étage (A43) ;
 *  (5) la destination est PRÉCUITE (tuiles de l'arrivée cuites, ou traits
 *      montés pendant le vol).
 *  (1 ter) LES NIVEAUX INTERMÉDIAIRES PÉRIMÉS (garde A36, B3) : `?seed=40000`
 *      en composite (un calque vide de plus : les chunks non montés s'y voient
 *      comme du papier), la vue globale cuite et marquée, puis CHAQUE niveau
 *      dense intermédiaire cuit à son tour — l'état normal du cache après une
 *      navigation à la molette : ces tuiles sont en cache, revenues à alpha 0.
 *      Le vol ×0,125 → vue globale doit rester en TUILES SEULES à chaque frame
 *      dense (chunks cachés), et ses frames échantillonnées sans trou (1). Le
 *      correctif d'avant rendait le 1er ancêtre trouvé, même à alpha 0 : chunks
 *      seuls sur le papier 1,1 s sur 1,7. Contre-preuve : le même vol, chunks
 *      forcés visibles (`setFarHidden(false)`), DOIT ouvrir des trous.
 * PHASE B — LA BASCULE D'UNE PLONGÉE À FROID (A59) : rue → pièce sur une page
 *  neuve ; de la bascule tuiles → chunks jusqu'à 10 frames après l'arrivée,
 *  CHAQUE frame contre sa référence cuite, ≤ SEUIL_TROUS ; charge notée, et les
 *  ms de papier visible du vol contre celles du SAUT du témoin (dossier de gate).
 *  Et le FONDU (garde D1, `?seed=40000`) : une plongée au cache de tuiles vidé
 *  montre ses chunks en vue dense — tout trait précuit y naît en fondu (`birth`
 *  lu dans la géométrie) ; contre-preuve : sous tuiles couvrantes, secs.
 * PHASE C, cas A56 : la 1re frame d'un dézoom DIRECT vers une vue dense (hors
 *  vol) juge ses quatre sondes comme les autres frames — contre-preuve : le
 *  drapeau de couverture forcé périmé.
 * PHASE T — TEMPS RÉEL (Chrome VISIBLE, `ENCRE_HEADED=1`) : intervalles rAF
 *  pendant chaque vol → (6) p95 ≤ celui de la même page AU REPOS (+0,5 ms) :
 *  au repos, sur ce Mac, les horodatages rAF donnent déjà 18,5 ms au p95 (la
 *  gigue de l'affichage, 0 frame manquée) — le « 16,7 » littéral n'est tenu
 *  par rien. Une frame MANQUÉE vaut 33 ms ; plus de 5 % en déplacent le p95.
 *  Charge de la machine publiée (d'autres agents partagent l'Air).
 * PHASE I — INTERRUPTION : molette, posé de pointeur (clic molette), Échap →
 *  (7) le vol s'arrête LÀ OÙ IL EST (pose de la dernière frame, au bit, dans sa
 *  bande), aucune pose incohérente.
 * PHASE P — LA TRAJECTOIRE PURE (Node, `src/vol.ts` bundlé) : chaque vol au pas
 *  de 1 ms, bouts au bit, bande stable, aucun pic de déplacement (cf. `phaseP`).
 * PHASE Z — A43 : `zoomAtDirect` ×10⁶ → ×10²⁰, UNE frame → (8) bande stable.
 * PHASE A — la façade : `camera.allerRepere` sans `instantane` VOLE et rend la
 *  pose visée ; avec, il saute.
 *
 * SEUIL_TROUS = 5 % : le bruit mesuré entre deux rendus du même instant n'est pas
 * nul — la tuile floue d'un ancêtre n'a pas la silhouette exacte de l'encre nette (1-2
 * px de liseré par bord, grille de 4 px), et une frame de vol montre des traits
 * pas encore au détail de l'arrivée. Le témoin est à 70-99 % sur les frames du
 * dézoom : le seuil sépare « image complète, floue par endroits » de « image
 * par morceaux » avec un ordre de grandeur de marge des deux côtés.
 *
 * Contre-preuves : le témoin (`ENCRE_URL_TEMOIN`, le build d'avant) DOIT faire
 * tomber (1) sur le dézoom ×38 → ×1 et (8) ; un vol NON interrompu est encore
 * en cours au même instant ; le comparateur voit les trous d'une frame où l'on
 * a masqué tous les calques.
 *
 * Usage : ENCRE_URL=http://localhost:5402/ ENCRE_URL_TEMOIN=http://localhost:5401/
 *   ENCRE_HEADED=1 ENCRE_DOC=…/atelier-seance-1-final.encre node bancs/banc-vol-reperes.mjs
 *   VOL_PHASES=FTIZA (défaut), VOL_PLANCHES=<dossier> pour les planches-contact.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { loadavg, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const PHASES = process.env.VOL_PHASES ?? 'PCFBTIZA'
const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const PLANCHES = process.env.VOL_PLANCHES ?? null
const W = 1280
const H = 800
const SEUIL_TROUS = 0.05
const P95_MAX = 1000 / 60
const ICI = dirname(fileURLToPath(import.meta.url))
/** Le document : `ENCRE_DOC`, sinon celui de l'atelier à côté du dépôt (un
 * worktree le cherche trois dossiers plus haut — `.atelier/` est hors dépôt). */
const DOC = [
  process.env.ENCRE_DOC,
  join(ICI, '..', '.atelier', 'seance-1', 'atelier-seance-1-final.encre'),
  join(ICI, '..', '..', '..', '..', '.atelier', 'seance-1', 'atelier-seance-1-final.encre'),
].find((p) => p !== undefined && existsSync(p)) ?? null

const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const r3 = (v) => Math.round(v * 1000) / 1000

/** Attend que la vue soit CUITE : couverture des tuiles en vue dense, file de
 * montage vide sinon, aucun vol en cours — puis le fondu (temps RÉEL, n°46). */
async function cuire(page, maxMs = 12000) {
  const t0 = Date.now()
  await page.waitForFunction(() => {
    const E = window.__encre
    const st = E.state()
    const enVol = E.vol ? E.vol().actif : !E.camera.auRepos
    return !enVol && (st.farMode ? E.tiles.coverageComplete : st.queue === 0)
  }, null, { timeout: maxMs, polling: 100 }).catch(() => {})
  await dodo(700)
  return Date.now() - t0
}

/** Pose instantanée, par la sonde de téléportation (le MÊME chemin que le clic
 * d'un repère inter-étage : `allerEtage` instantané, ou les setters à la racine). */
const poser = (page, p) => page.evaluate((q) => window.__encre.teleporter(q.nd ?? 0, q.x, q.y, q.zoom), p)

/**
 * LE FILM D'UN SAUT, frames pilotées. Rend les frames (pose, bande, fond) et
 * range dans la page le masque « fond seul » de chaque frame (grille de 4 px).
 */
async function filmer(page, repId, n = 260) {
  return page.evaluate(async ({ repId, n, W, H }) => {
    const E = window.__encre
    const app = E.app
    const gl = E.gl
    const m = /^#?([0-9a-f]{6})$/i.exec(E.layers.background.color)
    const v = parseInt(m[1], 16)
    const FR = (v >> 16) & 255, FG = (v >> 8) & 255, FB = v & 255
    const GW = gl.drawingBufferWidth, GH = gl.drawingBufferHeight
    const buf = new Uint8Array(GW * GH * 4)
    const MW = W / 4, MH = H / 4
    const TW = 128, TH = 80, COLS = 10
    const planche = document.createElement('canvas')
    planche.width = TW * COLS
    planche.height = TH * Math.ceil(n / 2 / COLS)
    const ctx = planche.getContext('2d')
    const img = ctx.createImageData(TW, TH)
    const masques = []
    const frames = []
    const enVol = () => (E.vol ? E.vol().actif : !E.camera.auRepos)
    app.ticker.stop()
    let t = performance.now()
    app.ticker.update(t)
    const lancesAvant = E.vol ? E.vol().lances : 0
    // Le compteur de précuisson est CUMULÉ depuis le chargement : on mesure ce
    // que CE vol a monté, pas ce que les précédents avaient monté.
    const precuitsAvant = E.vol ? E.vol().precuitsMontes : 0
    E.reperesOps.aller(repId)
    const lance = E.vol ? E.vol().lances > lancesAvant : null
    const duree = E.vol && E.vol().etat ? E.vol().etat.duree : null
    // Ce que la précuisson avait À FAIRE au lancement : des traits de l'arrivée
    // pas encore montés (0 = déjà résidents), ou des tuiles (vue dense).
    const aFaire = E.vol ? { traits: E.vol().precuissonTraits, tuiles: E.vol().precuissonTuiles } : null
    let apres = 0
    let precuitsMax = 0
    let manquantesFin = null
    let restantsFin = null
    for (let i = 0; i < n && apres < 20; i++) {
      t += 1000 / 60
      app.ticker.update(t)
      gl.readPixels(0, 0, GW, GH, gl.RGBA, gl.UNSIGNED_BYTE, buf)
      const masque = new Uint8Array(MW * MH)
      let fond = 0
      for (let y = 0; y < MH; y++) {
        for (let x = 0; x < MW; x++) {
          const sx = Math.floor(((x * 4 + 2) * GW) / W), sy = GH - 1 - Math.floor(((y * 4 + 2) * GH) / H)
          const k = (sy * GW + sx) * 4
          const f = Math.abs(buf[k] - FR) <= 2 && Math.abs(buf[k + 1] - FG) <= 2 && Math.abs(buf[k + 2] - FB) <= 2
          masque[y * MW + x] = f ? 1 : 0
          if (f) fond++
        }
      }
      masques.push(masque)
      if (i % 2 === 0) {
        for (let y = 0; y < TH; y++) {
          for (let x = 0; x < TW; x++) {
            const sx = Math.floor((x * GW) / TW), sy = GH - 1 - Math.floor((y * GH) / TH)
            const k = (sy * GW + sx) * 4, o = (y * TW + x) * 4
            img.data[o] = buf[k]; img.data[o + 1] = buf[k + 1]; img.data[o + 2] = buf[k + 2]; img.data[o + 3] = 255
          }
        }
        const j = i / 2
        ctx.putImageData(img, (j % COLS) * TW, Math.floor(j / COLS) * TH)
      }
      const p = E.camera.poseLocale()
      const c = E.etageCam()
      const vv = E.vol ? E.vol() : null
      if (vv) {
        precuitsMax = Math.max(precuitsMax, vv.precuitsMontes - precuitsAvant)
        if (vv.actif) {
          manquantesFin = vv.precuissonTuiles === null ? null : vv.tuilesManquantes
          restantsFin = vv.precuissonTraits
        }
      }
      frames.push({
        i, nd: p.nd, x: p.x, y: p.y, z: p.z, etage: c.etage,
        bande: p.nd === 0 ? p.z < 2 ** 32 : p.z >= 2 ** -4 && p.z < 2 ** 32,
        fond: fond / (MW * MH), far: E.state().farMode, vol: enVol(),
        // Ce que la frame a RENDU : chunks cachés (tuiles seules) ou non — le
        // drapeau de la pile au moment du rendu, pas un prédicat recalculé.
        cache: E.layers.farMode === true, cvol: vv ? vv.couvertureVol === true : null,
      })
      if (!enVol()) apres++
    }
    app.ticker.start()
    window.__bancVol = { masques, MW, MH, FR, FG, FB }
    const vv = E.vol ? E.vol() : null
    return {
      frames, lance, duree, precuitsMontes: vv ? vv.precuitsMontes : null, precuitsMax, aFaire,
      manquantesFin, restantsFin, png: planche.toDataURL('image/png'),
    }
  }, { repId, n, W, H })
}

/** Le masque de la vue COURANTE, cuite (une frame rendue à la main, lue aussitôt). */
async function masqueReference(page) {
  return page.evaluate(({ W, H }) => {
    const E = window.__encre
    const app = E.app
    const gl = E.gl
    const b = window.__bancVol
    app.ticker.stop()
    app.ticker.update(performance.now())
    const GW = gl.drawingBufferWidth, GH = gl.drawingBufferHeight
    const buf = new Uint8Array(GW * GH * 4)
    gl.readPixels(0, 0, GW, GH, gl.RGBA, gl.UNSIGNED_BYTE, buf)
    app.ticker.start()
    const masque = new Uint8Array(b.MW * b.MH)
    for (let y = 0; y < b.MH; y++) {
      for (let x = 0; x < b.MW; x++) {
        const sx = Math.floor(((x * 4 + 2) * GW) / W), sy = GH - 1 - Math.floor(((y * 4 + 2) * GH) / H)
        const k = (sy * GW + sx) * 4
        masque[y * b.MW + x] = Math.abs(buf[k] - b.FR) <= 2 && Math.abs(buf[k + 1] - b.FG) <= 2 && Math.abs(buf[k + 2] - b.FB) <= 2 ? 1 : 0
      }
    }
    b.reference = masque
    return true
  }, { W, H })
}

/** Trous de la frame `i` du film contre la référence rangée : fond seul dans le
 * film là où la référence a de l'encre, rapporté à l'encre de la référence. */
const trous = (page, i) => page.evaluate((i) => {
  const b = window.__bancVol
  const f = b.masques[i]
  let encre = 0, trou = 0
  for (let k = 0; k < f.length; k++) {
    if (b.reference[k] === 0) {
      encre++
      if (f[k] === 1) trou++
    }
  }
  return { encre, trou, part: encre === 0 ? 0 : trou / encre }
}, i)

/** Les repères du document, et ceux que le banc pose (encre tracée au stylet). */
async function preparer(page, cdp, j) {
  const b64 = readFileSync(DOC).toString('base64')
  const imp = await page.evaluate((b) => window.__encre.encreImporter(b), b64)
  j.cas('prémisse · la peinture de l\'atelier est importée', 'ok, > 20 000 traits', `${imp.ok} · ${imp.traits} traits`, imp.ok === true && imp.traits > 20000)
  await dodo(800)
  const liste = await page.evaluate(() => window.__encre.reperes().reperes)
  const rep = (debut) => liste.find((r) => r.nom.startsWith(debut)) ?? null
  const R = { rue: rep('Rue'), piece: rep('La pièce'), livre: rep('Le livre'), signature: rep('La signature') }
  j.cas('prémisse · les quatre repères de la séance 1', 'rue, pièce, livre, signature', Object.entries(R).map(([k, v]) => `${k} ${v ? `×${r3(v.zoom)}` : 'ABSENT'}`).join(' · '),
    Object.values(R).every((v) => v !== null))
  const s = R.signature
  // Phare ×2·10⁹ : la racine, au fond de la bande (log₂ ≈ 31).
  await poser(page, { nd: 0, x: s.x, y: s.y, zoom: 2e9 })
  await frame(page, 4)
  R.phare = await page.evaluate(() => window.__encre.reperesOps.ajouter('Phare (banc)'))
  // Étage 1 puis étage 2, par le pincement (`zoomAtDirect`, le seul écrivain qui
  // exerce la bascule) — un trait à chaque palier relève le plafond du document
  // (`RATIO_MAX × drawZoom`) et donne de l'encre à l'arrivée.
  const trait = async () => {
    await geste(cdp, segment(560, 360, 720, 440, 16, 0.6), { type: 'pen' })
    await dodo(250)
    await frame(page, 3)
  }
  await trait()
  for (const [cle, z] of [['etage1', 1e12], ['etage2', 1e20]]) {
    await page.evaluate((zz) => { const c = window.__encre.camera; c.zoomAtDirect(640, 400, zz / c.zoom) }, z)
    await frame(page, 4)
    await trait()
    R[cle] = await page.evaluate((nom) => window.__encre.reperesOps.ajouter(nom), cle === 'etage1' ? 'Étage 1 (banc)' : 'Étage 2 (banc)')
  }
  const et = await page.evaluate((ids) => ids.map((id) => {
    const r = window.__encre.reperes().reperes.find((q) => q.id === id)
    return r ? { nd: r.nd ?? 0, etage: r.nd ? window.__encre.camera.table.etage(r.nd) : 0 } : null
  }), [R.etage1?.id, R.etage2?.id])
  j.cas('prémisse · repères posés à l\'étage 1 (×10¹²) et à l\'étage 2 (×10²⁰)', 'étages 1 et 2', JSON.stringify(et),
    et[0]?.etage === 1 && et[1]?.etage === 2)
  return R
}

const SAUTS = [
  ['rue → pièce (à froid)', 'rue', 'piece'],
  ['pièce → rue', 'piece', 'rue'],
  ['rue → livre', 'rue', 'livre'],
  ['livre → rue', 'livre', 'rue'],
  ['rue → phare ×2·10⁹', 'rue', 'phare'],
  ['phare → rue', 'phare', 'rue'],
  ['rue → étage 1 ×10¹²', 'rue', 'etage1'],
  ['étage 1 → étage 2 ×10²⁰', 'etage1', 'etage2'],
  ['étage 2 → pièce', 'etage2', 'piece'],
]

async function phaseF(base, jBanc, estTemoin) {
  // LE TÉMOIN NE VOTE PAS, il TÉMOIGNE : ses mesures sont des notes (le build
  // d'avant n'a pas à tenir les critères du vol), sauf les deux contre-preuves
  // nommées, qui DOIVENT tomber. Mêmes lignes, même ordre : la comparaison se lit
  // ligne à ligne.
  const j = estTemoin
    ? {
        cas: (nom, attendu, mesure, verdict, o = {}) =>
          o.contrePreuve ? jBanc.cas(`témoin · ${nom}`, attendu, mesure, verdict, o) : (jBanc.note(`témoin · ${nom} | ${mesure} | ${verdict ? 'tiendrait' : 'ne tient pas'}`), verdict),
        note: (t) => jBanc.note(t),
        nonJoue: (n, r) => jBanc.nonJoue(n, r),
      }
    : jBanc
  const s = await ouvrir({ base, w: W, h: H })
  try {
    const R = await preparer(s.page, s.cdp, j)
    const tag = estTemoin ? 'témoin' : 'patch'
    for (const [nom, de, vers] of SAUTS) {
      if (R[de] === null || R[vers] === null) continue
      await poser(s.page, R[de])
      await cuire(s.page)
      const film = await filmer(s.page, R[vers].id)
      if (PLANCHES !== null) {
        mkdirSync(PLANCHES, { recursive: true })
        writeFileSync(join(PLANCHES, `planche-${tag}-${nom.replace(/[^a-z0-9éèàâîôû×·⁰¹²³⁴⁵⁶⁷⁸⁹]+/gi, '-')}.png`), Buffer.from(film.png.split(',')[1], 'base64'))
      }
      const F = film.frames
      const nVol = F.filter((f) => f.vol).length
      const fin = F[F.length - 1]
      const cible = await s.page.evaluate((id) => window.__encre.reperes().reperes.find((r) => r.id === id), R[vers].id)
      if (!estTemoin) {
        j.cas(`${nom} · c'est un VOL (panneau Repères)`, 'lancé', `lancé ${film.lance}`, film.lance === true)
        j.cas(`${nom} · (2) durée dans [0,6 ; 3] s`, '600-3000 ms', `plan ${r3(film.duree)} ms · ${nVol} frames en vol (${Math.round((nVol * 1000) / 60)} ms)`,
          film.duree >= 600 && film.duree <= 3000 && Math.abs((nVol * 1000) / 60 - film.duree) <= 40)
      }
      j.cas(`${nom} · (3) arrivée à la pose du repère, au bit`, `nd ${cible.nd ?? 0} · ${cible.x}, ${cible.y} ×${cible.zoom}`,
        `nd ${fin.nd} · ${fin.x}, ${fin.y} ×${fin.z}`,
        fin.nd === (cible.nd ?? 0) && fin.x === cible.x && fin.y === cible.y && fin.z === cible.zoom)
      const hors = F.filter((f) => !f.bande)
      j.cas(`${nom} · (4) jamais hors de la bande stable de l'étage`, '0 frame', `${hors.length} frame(s)${hors.length ? ` — 1re : étage ${hors[0].etage}, zoom local ${hors[0].z.toExponential(2)}` : ''}`,
        hors.length === 0)
      // Leçon n°138 : un saut de repère profond → racine laissait des loupes
      // ORPHELINES (mesh posé hors de `mounted`, encre figée plein écran). Un vol
      // traverse tous les régimes de loupe d'un coup : l'invariant se sonde.
      const orph = await s.page.evaluate(() => { const a = window.__encre.reancrage(); return { o: a.orphelins, om: a.orphelinsMesh ?? null } })
      j.cas(`${nom} · (4 bis) aucune loupe orpheline à l'arrivée (leçon n°138)`, '0', `orphelins ${orph.o} · meshes orphelins ${orph.om}`,
        orph.o === 0 && (orph.om === null || orph.om === 0))
      if (!estTemoin) {
        const a = film.aFaire
        const precuit = a !== null && (a.tuiles !== null ? film.manquantesFin === 0 : film.restantsFin === 0)
        j.cas(`${nom} · (5) la destination est précuite pendant le vol`,
          'vue dense : ses tuiles toutes cuites avant l\'arrivée · sinon : tous ses traits non résidents montés',
          a === null ? 'pas de précuisson' : a.tuiles !== null
            ? `tuiles niveau ${a.tuiles.L} (${(a.tuiles.tx1 - a.tuiles.tx0 + 1) * (a.tuiles.ty1 - a.tuiles.ty0 + 1)}) · manquantes à la dernière frame du vol ${film.manquantesFin}`
            : `traits à monter au lancement ${a.traits} · montés par la précuisson ${film.precuitsMax} · restants à la dernière frame du vol ${film.restantsFin}`,
          precuit)
      }
      // (1) LES TROUS : sept frames du film, re-posées et cuites.
      const idx = []
      const dernier = F.length - 1
      for (let k = 1; k <= 6; k++) idx.push(Math.round(((Math.max(nVol, 6) - 1) * k) / 6))
      idx.push(dernier)
      let pire = { part: 0, i: -1, encre: 0 }
      const parts = []
      for (const i of [...new Set(idx)].filter((i) => i >= 0 && i <= dernier)) {
        const f = F[i]
        await poser(s.page, { nd: f.nd, x: f.x, y: f.y, zoom: f.z })
        await cuire(s.page)
        await masqueReference(s.page)
        const t = await trous(s.page, i)
        parts.push(`${i}:${(t.part * 100).toFixed(1)}%`)
        if (t.part > pire.part) pire = { ...t, i }
      }
      j.cas(`${nom} · (1) trous ≤ ${SEUIL_TROUS * 100} % de l'encre, à chaque frame échantillonnée`,
        `≤ ${SEUIL_TROUS * 100} %`, `${pire.i < 0 ? 'aucun trou' : `pire ${(pire.part * 100).toFixed(1)} % (frame ${pire.i}, zoom ${r3(F[pire.i].z)}, étage ${F[pire.i].etage})`} · frame:trous ${parts.join(' ')}`,
        pire.part <= SEUIL_TROUS, estTemoin && nom === 'pièce → rue' ? { contrePreuve: true } : {})
    }
    // Contre-preuve du comparateur : une frame où tous les calques sont masqués
    // est un TROU partout où la référence a de l'encre.
    const cp = await s.page.evaluate(() => {
      const E = window.__encre
      const b = window.__bancVol
      const gl = E.gl
      const ids = E.state().calques.map((c) => c.id)
      for (const id of ids) E.layers.setVisible(id, false)
      E.app.ticker.stop()
      E.app.ticker.update(performance.now())
      const GW = gl.drawingBufferWidth, GH = gl.drawingBufferHeight
      const buf = new Uint8Array(GW * GH * 4)
      gl.readPixels(0, 0, GW, GH, gl.RGBA, gl.UNSIGNED_BYTE, buf)
      for (const id of ids) E.layers.setVisible(id, true)
      E.app.ticker.start()
      let encre = 0, trou = 0
      for (let y = 0; y < b.MH; y++) {
        for (let x = 0; x < b.MW; x++) {
          const sx = Math.floor(((x * 4 + 2) * GW) / 1280), sy = GH - 1 - Math.floor(((y * 4 + 2) * GH) / 800)
          const k = (sy * GW + sx) * 4
          const f = Math.abs(buf[k] - b.FR) <= 2 && Math.abs(buf[k + 1] - b.FG) <= 2 && Math.abs(buf[k + 2] - b.FB) <= 2
          if (b.reference[y * b.MW + x] === 0) {
            encre++
            if (f) trou++
          }
        }
      }
      return encre === 0 ? 0 : trou / encre
    })
    j.cas(`contre-preuve (${tag}) · le comparateur voit les trous de calques tous masqués`, `trous ≤ ${SEUIL_TROUS * 100} %`,
      `${(cp * 100).toFixed(1)} %`, cp <= SEUIL_TROUS, { contrePreuve: true })
    j.cas(`${tag} · aucune erreur de page`, '0', s.erreurs.length === 0 ? '0' : s.erreurs.slice(0, 3).join(' | '), s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

/**
 * (1 ter) LES NIVEAUX INTERMÉDIAIRES PÉRIMÉS (garde A36, B3) — cf. l'en-tête.
 * Une frame DENSE du vol est couverte quand la pile l'a RENDUE chunks cachés
 * (`cache`, relevé par `filmer`) ; sinon elle montre les chunks — non montés à
 * ces zooms — sur le papier. Les trous se mesurent en plus contre la référence
 * cuite de huit frames, comme (1).
 */
async function phaseFPerimes(base, j) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=40000' })
  const { page } = s
  const appeler = (nom, entree) => page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])
  /** Trous de `k` frames du film courant (réparties sur `de..a`), re-posées et cuites. */
  const trousFilm = async (F, de, a, k) => {
    const idx = [...new Set(Array.from({ length: k }, (_, q) => Math.round(de + ((a - de) * q) / Math.max(1, k - 1))))]
    let pire = { part: 0, i: -1 }
    const parts = []
    for (const i of idx) {
      const f = F[i]
      await poser(page, { nd: f.nd, x: f.x, y: f.y, zoom: f.z })
      await cuire(page, 20000)
      await masqueReference(page)
      const t = await trous(page, i)
      parts.push(`${i}:${(t.part * 100).toFixed(1)}%`)
      if (t.part > pire.part) pire = { part: t.part, i }
    }
    return { pire, parts }
  }
  try {
    await dodo(1500)
    const c = await appeler('calques.creer', { nom: 'Vide (banc)' })
    const info = await page.evaluate(() => {
      const E = window.__encre
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, n = 0
      for (const t of E.strokes) {
        if (!t || t.deleted) continue
        n++
        x0 = Math.min(x0, t.wx0); y0 = Math.min(y0, t.wy0); x1 = Math.max(x1, t.wx1); y1 = Math.max(y1, t.wy1)
      }
      return { n, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, composite: E.state().composite }
    })
    j.cas('F · niveaux périmés · prémisse · ?seed=40000 en COMPOSITE (un calque vide de plus)', '40 000 traits · composite',
      `${info.n} traits · composite ${info.composite} · calque ${c.ok}`, info.n >= 40000 && info.composite === true && c.ok === true)
    // Les zooms DENSES (tuiles) au centre, par octaves.
    const denses = []
    for (let z = 1 / 1024; z < 64; z *= 2) {
      await poser(page, { nd: 0, x: info.cx, y: info.cy, zoom: z })
      await frame(page, 4)
      if (await page.evaluate(() => window.__encre.state().farMode)) denses.push(z)
    }
    const zg = denses[0]
    const zd = denses[denses.length - 1]
    await poser(page, { nd: 0, x: info.cx, y: info.cy, zoom: zg })
    await cuire(page, 20000)
    const G = await page.evaluate(() => window.__encre.reperesOps.ajouter('Vue globale (banc)'))
    // Chaque niveau intermédiaire cuit, PUIS le départ : ils restent en cache,
    // revenus à alpha 0 — l'état d'après une navigation à la molette.
    const inter = denses.slice(1, -1)
    for (const z of inter) {
      await poser(page, { nd: 0, x: info.cx, y: info.cy, zoom: z })
      await cuire(page, 20000)
    }
    await poser(page, { nd: 0, x: info.cx, y: info.cy, zoom: zd })
    await cuire(page, 20000)
    const cache = await page.evaluate((zs) => {
      const T = window.__encre.tiles
      const par = new Map()
      for (const t of T.tiles.values()) {
        const e = par.get(t.level) ?? { n: 0, max: 0 }
        e.n++
        e.max = Math.max(e.max, t.alpha)
        par.set(t.level, e)
      }
      return zs.map((z) => {
        const L = T.constructor.levelFor(z)
        const e = par.get(L)
        return { L, n: e ? e.n : 0, max: e ? e.max : null }
      })
    }, inter)
    j.cas('F · niveaux périmés · prémisse · dense de ×' + r3(zd) + ' à ×' + zg.toPrecision(3) + ', niveaux intermédiaires EN CACHE et à alpha 0',
      '≥ 3 niveaux intermédiaires, tous présents, tous à alpha 0',
      cache.map((e) => `L${e.L}:${e.n} tuile(s) α≤${e.max}`).join(' · '),
      cache.length >= 3 && cache.every((e) => e.n > 0 && e.max === 0))
    const film = await filmer(page, G.id, 320)
    const F = film.frames
    const nVol = F.filter((f) => f.vol).length
    const denseVol = F.filter((f) => f.vol && f.far)
    const ouvertes = denseVol.filter((f) => !f.cache)
    j.cas('F · niveaux périmés · (1 ter) chaque frame DENSE du vol est rendue en TUILES SEULES (chunks cachés)', '0 frame',
      `vol ${film.lance ? 'lancé' : 'NON lancé'} · ${ouvertes.length}/${denseVol.length} frame(s) dense(s) chunks montrés` +
        (ouvertes.length ? ` — de la frame ${ouvertes[0].i} (×${ouvertes[0].z.toPrecision(3)}, fond ${(ouvertes[0].fond * 100).toFixed(1)} %) à la ${ouvertes[ouvertes.length - 1].i}` : ''),
      film.lance === true && denseVol.length > 0 && ouvertes.length === 0)
    const t1 = await trousFilm(F, 1, Math.max(1, nVol - 1), 8)
    j.cas(`F · niveaux périmés · (1) trous ≤ ${SEUIL_TROUS * 100} % de l'encre, huit frames du vol`, `≤ ${SEUIL_TROUS * 100} %`,
      `${t1.pire.i < 0 ? 'aucun trou' : `pire ${(t1.pire.part * 100).toFixed(1)} % (frame ${t1.pire.i}, ×${F[t1.pire.i].z.toPrecision(3)})`} · frame:trous ${t1.parts.join(' ')}`,
      t1.pire.part <= SEUIL_TROUS)
    // CONTRE-PREUVE : le même vol, les chunks FORCÉS visibles (le défaut B3 à
    // l'état pur) — le comparateur doit y voir les trous.
    await poser(page, { nd: 0, x: info.cx, y: info.cy, zoom: zd })
    await cuire(page, 20000)
    await page.evaluate(() => {
      const st = window.__encre.layers
      const proto = Object.getPrototypeOf(st).setFarHidden
      st.setFarHidden = function () { proto.call(this, false) }
    })
    let filmCP
    try {
      filmCP = await filmer(page, G.id, 320)
    } finally {
      // Retiré AVANT les références : sabotées, elles seraient du papier aussi.
      await page.evaluate(() => { delete window.__encre.layers.setFarHidden })
    }
    const nCP = filmCP.frames.filter((f) => f.vol).length
    const cp = await trousFilm(filmCP.frames, Math.round(nCP * 0.2), Math.round(nCP * 0.8), 4)
    j.cas('contre-preuve · F · niveaux périmés · chunks forcés visibles pendant le vol : le comparateur voit les trous', `trous ≤ ${SEUIL_TROUS * 100} %`,
      `pire ${(cp.pire.part * 100).toFixed(1)} % · frame:trous ${cp.parts.join(' ')}`, cp.pire.part <= SEUIL_TROUS, { contrePreuve: true })
    j.cas('F · niveaux périmés · aucune erreur de page', '0', s.erreurs.length === 0 ? '0' : s.erreurs.slice(0, 3).join(' | '), s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

/**
 * PHASE B — LA BASCULE D'UNE PLONGÉE, À FROID (A59). Page neuve, peinture
 * importée, « Rue » cuite, puis rue → « La pièce » filmée en frames pilotées.
 * De la BASCULE (1re frame non dense après une frame dense : la vue repasse en
 * chunks) jusqu'à 10 frames après l'arrivée, CHAQUE frame est re-posée, cuite
 * et comparée à sa référence (trous = fond seul là où la référence a de
 * l'encre). Critère : ≤ SEUIL_TROUS à chaque frame. La charge est notée : la
 * précuisson et la file de montage ont des budgets en temps RÉEL. Pour le
 * dossier de gate : les ms de papier visible (frames > SEUIL × 1/60 s).
 * Le témoin d'avant le vol SAUTE (pas de bascule) : ses frames sont jugées de
 * la première à 10 après l'immobilité — mêmes ms, même charge, en notes.
 */
async function phaseB(base, jBanc, estTemoin) {
  const j = estTemoin
    ? {
        cas: (nom, attendu, mesure, verdict, o = {}) =>
          o.contrePreuve ? jBanc.cas(`témoin · ${nom}`, attendu, mesure, verdict, o) : (jBanc.note(`témoin · ${nom} | ${mesure} | ${verdict ? 'tiendrait' : 'ne tient pas'}`), verdict),
        note: (t) => jBanc.note(t),
        nonJoue: (n, r) => jBanc.nonJoue(n, r),
      }
    : jBanc
  const tag = estTemoin ? 'témoin' : 'patch'
  const s = await ouvrir({ base, w: W, h: H })
  try {
    const imp = await s.page.evaluate((b) => window.__encre.encreImporter(b), readFileSync(DOC).toString('base64'))
    await dodo(800)
    const liste = await s.page.evaluate(() => window.__encre.reperes().reperes)
    const rue = liste.find((r) => r.nom.startsWith('Rue')) ?? null
    const piece = liste.find((r) => r.nom.startsWith('La pièce')) ?? null
    if (!j.cas(`B · prémisse (${tag}) · la peinture et ses repères « Rue » et « La pièce »`, 'importée, deux repères', `${imp.ok} · ${imp.traits} traits · rue ${rue !== null} · pièce ${piece !== null}`,
      imp.ok === true && rue !== null && piece !== null)) return
    await poser(s.page, rue)
    await cuire(s.page)
    const charge = loadavg()[0]
    const lancesAvant = await s.page.evaluate(() => (window.__encre.vol ? window.__encre.vol().lances : 0))
    const film = await filmer(s.page, piece.id, 260)
    const F = film.frames
    // La bascule : la 1re frame non dense qui suit une frame dense. Sans vue
    // dense (le saut du témoin), la 1re frame du film.
    let b = F.findIndex((f, i) => i > 0 && !f.far && F[i - 1].far)
    const aBascule = b >= 0
    if (!aBascule) b = 0
    let finVol = -1
    for (let i = 0; i < F.length; i++) if (F[i].vol) finVol = i
    const dernier = Math.min(F.length - 1, Math.max(finVol, b) + 10)
    if (!estTemoin) {
      j.cas(`B · prémisse (${tag}) · c'est un vol, et il bascule de tuiles en chunks`, 'vol lancé, une bascule dense → chunks',
        `vol ${film.lance} · bascule ${aBascule ? `frame ${b} (×${r3(F[b].z)})` : 'AUCUNE'} · arrivée frame ${finVol}`, film.lance === true && aBascule)
    }
    const parts = []
    let pire = { part: 0, i: -1 }
    let trouees = 0
    for (let i = b; i <= dernier; i++) {
      const f = F[i]
      await poser(s.page, { nd: f.nd, x: f.x, y: f.y, zoom: f.z })
      await cuire(s.page)
      await masqueReference(s.page)
      const t = await trous(s.page, i)
      if (t.part > SEUIL_TROUS) trouees++
      if (t.part > pire.part) pire = { part: t.part, i }
      if (t.part > SEUIL_TROUS || (i - b) % 8 === 0) parts.push(`${i}:${(t.part * 100).toFixed(1)}%`)
    }
    const ms = Math.round((trouees * 1000) / 60)
    j.cas(`B · rue → pièce à froid · de la ${aBascule ? 'bascule' : '1re frame'} à 10 frames après l'arrivée, CHAQUE frame ≤ ${SEUIL_TROUS * 100} % de trous (${tag})`,
      `≤ ${SEUIL_TROUS * 100} % sur ${dernier - b + 1} frames`,
      `${pire.i < 0 ? 'aucun trou' : `pire ${(pire.part * 100).toFixed(1)} % (frame ${pire.i}, ×${r3(F[pire.i].z)})`} · ${trouees} frame(s) trouée(s) ≈ ${ms} ms de papier · frame:trous ${parts.join(' ')} · charge ${charge.toFixed(1)}`,
      pire.part <= SEUIL_TROUS)
    j.note(`B · ${tag} · ${estTemoin ? 'SAUT' : 'VOL'} rue → pièce à froid : ${ms} ms de papier visible (${trouees} frame(s) > ${SEUIL_TROUS * 100} %) sur ${dernier - b + 1} frames jugées · charge ${charge.toFixed(1)}${estTemoin ? '' : ` · vols lancés ${lancesAvant} → +1`}`)
    // CONTRE-PREUVE du comparateur : la dernière référence, calques masqués.
    if (!estTemoin) {
      const cp = await s.page.evaluate(() => {
        const E = window.__encre
        const b = window.__bancVol
        const gl = E.gl
        const ids = E.state().calques.map((c) => c.id)
        for (const id of ids) E.layers.setVisible(id, false)
        E.app.ticker.stop()
        E.app.ticker.update(performance.now())
        const GW = gl.drawingBufferWidth, GH = gl.drawingBufferHeight
        const buf = new Uint8Array(GW * GH * 4)
        gl.readPixels(0, 0, GW, GH, gl.RGBA, gl.UNSIGNED_BYTE, buf)
        for (const id of ids) E.layers.setVisible(id, true)
        E.app.ticker.start()
        let encre = 0, trou = 0
        for (let y = 0; y < b.MH; y++) {
          for (let x = 0; x < b.MW; x++) {
            const sx = Math.floor(((x * 4 + 2) * GW) / 1280), sy = GH - 1 - Math.floor(((y * 4 + 2) * GH) / 800)
            const k = (sy * GW + sx) * 4
            const fo = Math.abs(buf[k] - b.FR) <= 2 && Math.abs(buf[k + 1] - b.FG) <= 2 && Math.abs(buf[k + 2] - b.FB) <= 2
            if (b.reference[y * b.MW + x] === 0) {
              encre++
              if (fo) trou++
            }
          }
        }
        return encre === 0 ? 0 : trou / encre
      })
      j.cas('contre-preuve · B · le comparateur voit les trous de calques tous masqués', `trous ≤ ${SEUIL_TROUS * 100} %`, `${(cp * 100).toFixed(1)} %`, cp <= SEUIL_TROUS, { contrePreuve: true })
    }
    j.cas(`B · aucune erreur de page (${tag})`, '0', s.erreurs.length === 0 ? '0' : s.erreurs.slice(0, 3).join(' | '), s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

/**
 * PHASE B, FONDU DES TRAITS PRÉCUITS (A59, garde D1) — `?seed=40000` : une
 * plongée ×0,125 → ×4 dont le cache de tuiles est VIDÉ au départ (1er vol dans
 * une zone jamais cuite, rebasage, `clear`, éviction) : ses frames denses n'ont
 * aucune couverture, leurs chunks sont VISIBLES. Chaque trait monté pendant ces
 * frames APPARAÎT : il doit naître en fondu (`birth` > 0 dans son slot de
 * chunk, lu dans la géométrie — l'effet, pas la décision). Contre-preuve : la
 * même plongée vers une autre arrivée, départ cuit et COUVERT (chunks cachés) —
 * là les traits naissent secs, et l'instrument doit le voir.
 */
async function phaseBFondu(base, j) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=40000' })
  const { page } = s
  try {
    await dodo(1500)
    await page.evaluate(() => window.encre.appeler('calques.creer', { nom: 'Vide (banc)' }))
    const c = await page.evaluate(() => {
      const E = window.__encre
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
      for (const t of E.strokes) {
        if (!t || t.deleted) continue
        x0 = Math.min(x0, t.wx0); y0 = Math.min(y0, t.wy0); x1 = Math.max(x1, t.wx1); y1 = Math.max(y1, t.wy1)
      }
      return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
    })
    // Deux arrivées non denses, loin l'une de l'autre (leurs vues de bascule
    // se recouvrent peu) : A pour le cas, B pour la contre-preuve.
    const arrivees = {}
    for (const [cle, dx] of [['A', 0], ['B', -6000]]) {
      await poser(page, { nd: 0, x: c.x + dx, y: c.y + dx, zoom: 4 })
      await frame(page, 4)
      arrivees[cle] = await page.evaluate((n) => ({ ...window.__encre.reperesOps.ajouter(n), far: window.__encre.state().farMode }), `arrivée ${cle} (banc)`)
    }
    /** Une plongée ×0,125 → arrivée, frames pilotées ; par frame DENSE du vol,
     * les traits NOUVEAUX dans les champs de chunks, secs ou en fondu, selon que
     * la pile a rendu la frame chunks cachés ou visibles. */
    const plonger = async (arr, dx, vider) => {
      await poser(page, { nd: 0, x: c.x + dx, y: c.y + dx, zoom: 0.125 })
      await cuire(page, 20000)
      return page.evaluate(({ id, vider }) => {
        const E = window.__encre
        const app = E.app
        const lire = () => {
          const m = new Map()
          for (const sc of E.layers.scenes) {
            for (const f of [sc.chunks, ...sc.chunksParNoeud.values()]) {
              for (const list of f.entries.values()) for (const e of list) for (const [sid, slot] of e.slots) m.set(sid, slot.birth)
            }
          }
          return m
        }
        app.ticker.stop()
        let t = performance.now()
        app.ticker.update(t)
        let vus = lire()
        if (vider) E.tiles.clear()
        E.reperesOps.aller(id)
        const r = { secsVisibles: 0, fondusVisibles: 0, secsCaches: 0, fondusCaches: 0, densesVisibles: 0, densesCaches: 0, lance: E.vol().actif }
        for (let i = 0; i < 260; i++) {
          t += 1000 / 60
          app.ticker.update(t)
          const actif = E.vol().actif
          const far = E.state().farMode
          const cache = E.layers.farMode === true
          const m = lire()
          if (actif && far) {
            if (cache) r.densesCaches++
            else r.densesVisibles++
            for (const [sid, b] of m) {
              if (vus.has(sid)) continue
              if (cache) { if (b === 0) r.secsCaches++; else r.fondusCaches++ }
              else if (b === 0) r.secsVisibles++
              else r.fondusVisibles++
            }
          }
          vus = m
          if (!actif) break
        }
        app.ticker.start()
        return r
      }, { id: arr.id, vider })
    }
    const a = await plonger(arrivees.A, 0, true)
    j.cas('B · fondu · prémisse · plongée ×0,125 → ×4, cache vidé : des frames denses aux chunks VISIBLES où la précuisson monte',
      'vol lancé · arrivée non dense · ≥ 1 frame dense visible · des traits montés',
      `vol ${a.lance} · arrivée dense ${arrivees.A.far} · ${a.densesVisibles} frame(s) dense(s) visible(s), ${a.densesCaches} cachée(s) · ${a.secsVisibles + a.fondusVisibles} trait(s) monté(s) visibles`,
      a.lance === true && arrivees.A.far === false && a.densesVisibles > 0 && a.secsVisibles + a.fondusVisibles > 0)
    j.cas('B · fondu · (D1) tout trait précuit dans des chunks VISIBLES naît en FONDU (n°47)', '0 trait sec',
      `${a.secsVisibles} sec(s) · ${a.fondusVisibles} en fondu`, a.secsVisibles === 0)
    const b = await plonger(arrivees.B, -6000, false)
    j.cas('contre-preuve · B · fondu · sous tuiles COUVRANTES (chunks cachés) les traits naissent secs, et l\'instrument le voit',
      'doit tomber : 0 trait sec',
      `${b.densesCaches} frame(s) dense(s) cachée(s) · ${b.secsCaches} sec(s) · ${b.fondusCaches} en fondu · (visibles : ${b.secsVisibles} secs, ${b.fondusVisibles} fondus)`,
      b.secsCaches === 0, { contrePreuve: true })
    j.cas('B · fondu · aucune erreur de page', '0', s.erreurs.length === 0 ? '0' : s.erreurs.slice(0, 3).join(' | '), s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

async function phaseT(base, jBanc, estTemoin) {
  // Le témoin TÉMOIGNE ici aussi (cf. phase F) : il ne vole pas — il saute puis
  // glisse —, ses cadences sont des notes lues ligne à ligne contre le patch.
  const j = estTemoin
    ? {
        cas: (nom, attendu, mesure, verdict) => (jBanc.note(`témoin · ${nom} | ${mesure} | ${verdict ? 'tiendrait' : 'ne tient pas'}`), verdict),
        note: (t) => jBanc.note(t),
        nonJoue: (n, r) => jBanc.nonJoue(n, r),
      }
    : jBanc
  if (process.env.ENCRE_HEADED !== '1') {
    j.nonJoue(`T · p95 des frames (${estTemoin ? 'témoin' : 'patch'})`, 'Chrome VISIBLE requis (ENCRE_HEADED=1) : en headless le rAF plafonne à 30 Hz et le GPU est logiciel')
    return
  }
  const s = await ouvrir({ base, w: W, h: H })
  try {
    const R = await preparer(s.page, s.cdp, j)
    const tag = estTemoin ? 'témoin' : 'patch'
    /**
     * LA CADENCE AU REPOS, MESURÉE D'ABORD : les horodatages rAF de Chrome sur
     * macOS oscillent autour de 16,7 ms (mesuré 16,7 de médiane, 18,5-18,6 au
     * p95 sur une vue IMMOBILE, 0 frame manquée). « p95 ≤ 16,7 » au sens
     * littéral n'est donc tenu par RIEN, pas même une page au repos. Le critère
     * (6) exige que le vol tienne la cadence de la même page au repos : p95 des
     * intervalles ≤ p95 au repos + 0,5 ms — une frame MANQUÉE vaut 33 ms, et il
     * en faudrait plus de 5 % pour déplacer le p95.
     */
    await poser(s.page, R.rue)
    await cuire(s.page)
    const repos = await s.page.evaluate(async () => {
      const out = []
      let prev = performance.now()
      await new Promise((fin) => {
        const t0 = prev
        const f = (t) => { out.push(t - prev); prev = t; if (t - t0 < 2000) requestAnimationFrame(f); else fin() }
        requestAnimationFrame(f)
      })
      return out.slice(1).sort((a, b) => a - b)
    })
    const p95Repos = repos[Math.min(repos.length - 1, Math.floor(0.95 * repos.length))]
    j.note(`${tag} · cadence AU REPOS (rue, 2 s) : médiane ${r3(repos[repos.length >> 1])} · p95 ${r3(p95Repos)} ms · charge machine ${loadavg()[0].toFixed(1)}`)
    for (const [nom, de, vers] of SAUTS) {
      if (R[de] === null || R[vers] === null) continue
      await poser(s.page, R[de])
      await cuire(s.page)
      const charge = loadavg()[0]
      const dts = await s.page.evaluate(async (id) => {
        const E = window.__encre
        const enVol = () => (E.vol ? E.vol().actif : !E.camera.auRepos)
        const out = []
        let prev = performance.now()
        E.reperesOps.aller(id)
        await new Promise((fin) => {
          const t0 = performance.now()
          const f = (t) => {
            out.push(t - prev)
            prev = t
            if (enVol() && t - t0 < 5000) requestAnimationFrame(f)
            else fin()
          }
          requestAnimationFrame(f)
        })
        return out.slice(1)
      }, R[vers].id)
      const tri = [...dts].sort((a, b) => a - b)
      const q = (p) => tri[Math.min(tri.length - 1, Math.floor(p * tri.length))] ?? NaN
      const manquees = tri.filter((v) => v > 1.5 * P95_MAX).length
      j.cas(`${nom} · (6) p95 des frames du vol ≤ celui du repos (${tag}, Chrome visible)`, `≤ ${r3(Math.max(P95_MAX, p95Repos) + 0.5)} ms`,
        `${tri.length} frames · médiane ${r3(q(0.5))} · p95 ${r3(q(0.95))} · max ${r3(tri[tri.length - 1])} ms · manquées (> 25 ms) ${manquees} · charge machine ${charge.toFixed(1)}`,
        q(0.95) <= Math.max(P95_MAX, p95Repos) + 0.5)
    }
    // CONTRE-PREUVE de l'instrument : le même vol avec 25 ms de travail volé à
    // CHAQUE frame (une attente active dans le ticker) doit faire tomber (6).
    if (!estTemoin) {
      await poser(s.page, R.piece)
      await cuire(s.page)
      const p95Lourd = await s.page.evaluate(async (id) => {
        const E = window.__encre
        const lourd = () => { const t = performance.now(); while (performance.now() - t < 25); }
        E.app.ticker.add(lourd)
        const out = []
        let prev = performance.now()
        E.reperesOps.aller(id)
        await new Promise((fin) => {
          const f = (t) => { out.push(t - prev); prev = t; if (E.vol().actif) requestAnimationFrame(f); else fin() }
          requestAnimationFrame(f)
        })
        E.app.ticker.remove(lourd)
        const tri = out.slice(1).sort((a, b) => a - b)
        return tri[Math.min(tri.length - 1, Math.floor(0.95 * tri.length))]
      }, R.rue.id)
      j.cas('contre-preuve · 25 ms volées à chaque frame font tomber (6)', `p95 ≤ ${r3(Math.max(P95_MAX, p95Repos) + 0.5)} ms`,
        `p95 ${r3(p95Lourd)} ms`, p95Lourd <= Math.max(P95_MAX, p95Repos) + 0.5, { contrePreuve: true })
    }
  } finally {
    await s.fermer()
  }
}

async function phaseI(base, j) {
  const s = await ouvrir({ base, w: W, h: H })
  try {
    const R = await preparer(s.page, s.cdp, j)
    /** Lance le vol pièce → rue, laisse `k` frames pilotées, joue l'entrée,
     * puis 3 frames : rend la pose avant l'entrée et celle d'après. */
    const couper = async (entree, k = 30) => {
      await poser(s.page, R.piece)
      await cuire(s.page, 6000)
      await s.page.evaluate(({ id, k }) => {
        const E = window.__encre
        E.app.ticker.stop()
        let t = performance.now()
        E.app.ticker.update(t)
        E.reperesOps.aller(id)
        for (let i = 0; i < k; i++) {
          t += 1000 / 60
          E.app.ticker.update(t)
        }
        window.__bancT = t
      }, { id: R.rue.id, k })
      const avant = await s.page.evaluate(() => ({ ...window.__encre.camera.poseLocale(), actif: window.__encre.vol().actif }))
      if (entree === 'molette') {
        await s.cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 400, deltaX: 0, deltaY: -100 })
      } else if (entree === 'pointeur') {
        await s.cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 400, button: 'middle', buttons: 4, clickCount: 1 })
        await s.cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 640, y: 400, button: 'middle', buttons: 0, clickCount: 1 })
      } else if (entree === 'echap') {
        await s.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
        await s.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      }
      const apres = await s.page.evaluate(() => {
        const E = window.__encre
        let t = window.__bancT
        for (let i = 0; i < 3; i++) {
          t += 1000 / 60
          E.app.ticker.update(t)
        }
        E.app.ticker.start()
        const c = E.etageCam()
        return { ...E.camera.poseLocale(), actif: E.vol().actif, etage: c.etage }
      })
      return { avant, apres }
    }
    for (const entree of ['pointeur', 'echap', 'molette']) {
      const { avant, apres } = await couper(entree)
      const bande = apres.nd === 0 ? apres.z < 2 ** 32 : apres.z >= 2 ** -4 && apres.z < 2 ** 32
      const meme = apres.nd === avant.nd && apres.x === avant.x && apres.y === avant.y && apres.z === avant.z
      // La molette ZOOME ensuite (c'est son rôle) : on exige l'arrêt, le même
      // nœud, un zoom à au plus un cran (×1,3) de la pose d'arrêt, et le centre
      // à moins d'un écran de celle-ci.
      const cran = apres.nd === avant.nd && Math.abs(Math.log(apres.z / avant.z)) <= Math.log(1.3) + 1e-9 &&
        Math.hypot(apres.x - avant.x, apres.y - avant.y) * avant.z < W
      j.cas(`I · ${entree} pendant le vol : le vol s'arrête là où il est, pose cohérente`,
        entree === 'molette' ? 'arrêté · même nœud · ≤ 1 cran · dans la bande' : 'arrêté · pose de la dernière frame au bit · dans la bande',
        `vol ${avant.actif} → ${apres.actif} · nd ${avant.nd} → ${apres.nd} · zoom ${r3(avant.z)} → ${r3(apres.z)} · bande ${bande}`,
        avant.actif === true && apres.actif === false && bande && (entree === 'molette' ? cran : meme))
    }
    const { apres } = await couper('rien')
    j.cas('contre-preuve · sans entrée, le vol est encore en cours au même instant', 'vol arrêté', `vol ${apres.actif}`,
      apres.actif === false, { contrePreuve: true })
    j.cas('I · aucune erreur de page', '0', s.erreurs.length === 0 ? '0' : s.erreurs.slice(0, 3).join(' | '), s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

async function phaseZ(base, j, estTemoin) {
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  try {
    // Plafond du document relevé (FIXTURE du banc) : `?seed=1` est tracé à ×1,
    // sa butée est 10¹¹ — A43 parle d'un saut ×10⁶ → ×10²⁰ sur un document
    // tracé profond.
    const r = await s.page.evaluate(async () => {
      const E = window.__encre
      E.camera.plafondZoom = Number.MAX_VALUE
      E.teleporter(0, 460, 10, 1e6)
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
      E.camera.zoomAtDirect(640, 400, 1e20 / E.camera.zoom)
      await new Promise((ok) => requestAnimationFrame(ok))
      const c = E.etageCam()
      return { etage: c.etage, local: c.zoomLocal, log2: c.log2 }
    })
    const bande = r.local >= 2 ** -4 && r.local < 2 ** 32
    j.cas(`Z · (8) A43 : ×10⁶ → ×10²⁰ direct, UNE frame → dans la bande (${estTemoin ? 'témoin' : 'patch'})`,
      'étage 2, zoom local dans [2⁻⁴, 2³²)', `étage ${r.etage} · zoom local ${r.local.toExponential(3)} · log₂ total ${r3(r.log2)}`,
      bande && r.etage === 2, estTemoin ? { contrePreuve: true } : {})
  } finally {
    await s.fermer()
  }
}

async function phaseA(base, j) {
  const s = await ouvrir({ base, w: W, h: H })
  try {
    const R = await preparer(s.page, s.cdp, j)
    await poser(s.page, R.rue)
    await cuire(s.page, 6000)
    const r = await s.page.evaluate(async (id) => {
      const E = window.__encre
      const avant = E.vol().lances
      const glisse = await window.encre.appeler('camera.allerRepere', { id, instantane: false })
      const vole = E.vol().lances > avant && E.vol().actif
      // La FIN du vol, pas une attente fixe : sous charge, 3 s de vol durent plus.
      for (let i = 0; i < 100 && E.vol().actif; i++) await new Promise((ok) => setTimeout(ok, 100))
      await new Promise((ok) => setTimeout(ok, 200))
      const arrive = await window.encre.appeler('camera.pose')
      const saut = await window.encre.appeler('camera.allerRepere', { id, instantane: true })
      return { glisse: glisse.sortie, vole, arrive: arrive.sortie, saut: saut.sortie, actifApresSaut: E.vol().actif, lances: E.vol().lances - avant }
    }, R.livre.id)
    j.cas('A · camera.allerRepere sans instantane : VOLE, rend la pose visée et enCoursDAtteinte',
      `vol · zoom ${R.livre.zoom} · enCoursDAtteinte`, `vol ${r.vole} · zoom ${r.glisse?.zoom} · enCoursDAtteinte ${r.glisse?.enCoursDAtteinte}`,
      r.vole && r.glisse?.zoom === R.livre.zoom && r.glisse?.enCoursDAtteinte === true)
    j.cas('A · …et la caméra y arrive', `zoom ${R.livre.zoom}`, `zoom ${r.arrive?.zoom}`, r.arrive?.zoom === R.livre.zoom)
    j.cas('A · camera.allerRepere instantane : SAUTE (aucun vol)', '1 vol lancé en tout, aucun en cours', `${r.lances} · en cours ${r.actifApresSaut}`,
      r.lances === 1 && r.actifApresSaut === false && r.saut?.enCoursDAtteinte === false)
    // 🌍 VUE GLOBALE (panneau Repères) vole aussi, depuis l'étage 2 : la cible
    // est le cadrage de `F` (`poseCadrage`), atteinte au bit ; un second clic ne
    // vole plus (même pose) et ne bouge rien.
    await poser(s.page, R.etage2)
    await cuire(s.page, 6000)
    const g = await s.page.evaluate(async () => {
      const E = window.__encre
      const avant = E.vol().lances
      E.reperesOps.allerPredefini('globale')
      const vole = E.vol().lances === avant + 1
      const vise = E.vol().etat?.arrivee ?? null
      // La FIN du vol, pas une attente fixe : sous charge, 3 s de vol durent plus.
      for (let i = 0; i < 100 && E.vol().actif; i++) await new Promise((ok) => setTimeout(ok, 100))
      await new Promise((ok) => setTimeout(ok, 200))
      const p = E.camera.poseLocale()
      E.reperesOps.allerPredefini('globale')
      const encore = E.vol().lances - avant
      await new Promise((ok) => setTimeout(ok, 500))
      const q = E.camera.poseLocale()
      return { vole, vise, p, q, encore }
    })
    j.cas('A · 🌍 Vue globale VOLE depuis l\'étage 2 et arrive au cadrage de F, au bit',
      'vol lancé · arrivée = la cible du vol (racine) · un 2e clic ne vole plus et ne bouge rien',
      `vol ${g.vole} · cible ${g.vise ? `nd ${g.vise.nd} ×${r3(g.vise.zoom)}` : '—'} · arrivée nd ${g.p.nd} ×${r3(g.p.z)} · 2e clic : vols ${g.encore} · ${g.q.x === g.p.x && g.q.z === g.p.z ? 'immobile' : 'A BOUGÉ'}`,
      g.vole && g.vise !== null && g.vise.nd === 0 && g.p.nd === 0 && g.p.x === g.vise.x && g.p.y === g.vise.y && g.p.z === g.vise.zoom &&
        g.encore === 1 && g.q.x === g.p.x && g.q.y === g.p.y && g.q.z === g.p.z)
  } finally {
    await s.fermer()
  }
}

/**
 * PHASE P — LA TRAJECTOIRE, EN ARITHMÉTIQUE PURE (sans navigateur) : `src/vol.ts`
 * et `src/etage.ts` bundlés par esbuild, le vol rejoué au pas de 1 ms sur les
 * mêmes sauts que le film (plus deux branches sœurs et un repère composé d'avant
 * T5c). Pour chaque vol : départ et arrivée AU BIT, jamais hors de la bande, et
 * aucune DISCONTINUITÉ — le déplacement à l'écran d'un point témoin (l'arrivée
 * ou le départ, celui qui est à l'écran) d'un pas au suivant n'a jamais de pic
 * isolé (> 3 × ses voisins + 0,5 px). Une bascule d'étage, un changement de
 * chaîne ou de formule mal raccordés s'y voient ; la vitesse, elle, varie
 * lentement. Contre-preuve : un saut de 5 px glissé dans une trajectoire.
 */
async function phaseP(j) {
  const tmp = mkdtempSync(join(tmpdir(), 'banc-vol-'))
  let M
  try {
    const esbuild = await import('esbuild')
    const entree = join(tmp, 'entree.ts')
    writeFileSync(entree,
      `export { planifierVol, poserVol } from ${JSON.stringify(join(RACINE, 'src/vol.ts'))}\n` +
      `export { TableNoeuds, normaliserPose, E, ZOOM_BAS, ZOOM_HAUT } from ${JSON.stringify(join(RACINE, 'src/etage.ts'))}\n`)
    await esbuild.build({ entryPoints: [entree], bundle: true, format: 'esm', platform: 'neutral', outfile: join(tmp, 'vol.mjs'), logLevel: 'warning', absWorkingDir: RACINE, nodePaths: [join(RACINE, 'node_modules')] })
    M = await import(join(tmp, 'vol.mjs'))
  } catch (e) {
    j.nonJoue('P · trajectoire pure', `module non bundlable : ${e.message}`)
    rmSync(tmp, { recursive: true, force: true })
    return
  }
  rmSync(tmp, { recursive: true, force: true })
  const { planifierVol, poserVol, TableNoeuds, normaliserPose, E: ETAGE, ZOOM_BAS, ZOOM_HAUT } = M
  // Un point de `nd`, vu depuis la pose `p`, en px écran (centre = 0) : on
  // compose vers le HAUT le plus profond des deux, jamais vers le bas.
  const ecran = (t, p, nd, px, py) => {
    let ax = px, ay = py, an = nd, bx = p.x, by = p.y, bn = p.nd, z = p.zoom
    while (t.etage(an) > t.etage(bn)) { const n = t.get(an); ax = n.ox + ax * 2 ** -ETAGE; ay = n.oy + ay * 2 ** -ETAGE; an = n.parent }
    while (t.etage(bn) > t.etage(an)) { const n = t.get(bn); bx = n.ox + bx * 2 ** -ETAGE; by = n.oy + by * 2 ** -ETAGE; z *= 2 ** ETAGE; bn = n.parent }
    while (an !== bn) {
      const na = t.get(an); ax = na.ox + ax * 2 ** -ETAGE; ay = na.oy + ay * 2 ** -ETAGE; an = na.parent
      const nb = t.get(bn); bx = nb.ox + bx * 2 ** -ETAGE; by = nb.oy + by * 2 ** -ETAGE; z *= 2 ** ETAGE; bn = nb.parent
    }
    return [(ax - bx) * z, (ay - by) * z]
  }
  // Un pic = un déplacement plus de 3 × la MÉDIANE de ses six voisins (+0,5 px) :
  // une marche (décalage qui reste) fait un pic isolé, un accroc d'une frame
  // (aller-retour) en fait deux de suite — la médiane les voit tous deux.
  const pics = (deltas) => {
    let n = 0
    let premier = ''
    for (let i = 3; i < deltas.length - 3; i++) {
      const b = deltas[i]
      const v = [deltas[i - 3], deltas[i - 2], deltas[i - 1], deltas[i + 1], deltas[i + 2], deltas[i + 3]]
      if (!(b === b) || !v.every((x) => x === x)) continue
      v.sort((x, y) => x - y)
      const med = (v[2] + v[3]) / 2
      if (b > 3 * med + 0.5) {
        n++
        if (premier === '') premier = ` · 1er à ${i + 1} ms : ${b.toFixed(2)} px (médiane voisine ${med.toFixed(2)})`
      }
    }
    return { n, premier }
  }
  /** Rejoue un vol au pas de 1 ms ; `saboter(t, p)` peut altérer la pose. */
  const rejouer = (t, v, d, f, saboter = null) => {
    let prec = { ...poserVol(v, 0) }
    let hors = 0
    const deltas = []
    for (let ms = 1; ms <= v.duree; ms++) {
      const p = { ...poserVol(v, ms) }
      if (saboter) saboter(ms, p)
      if (p.nd !== 0 ? p.zoom < ZOOM_BAS || p.zoom >= ZOOM_HAUT : p.zoom >= ZOOM_HAUT) hors++
      let dd = NaN
      for (const [nd, x, y] of [[f.nd, f.x, f.y], [d.nd, d.x, d.y]]) {
        const [ax, ay] = ecran(t, prec, nd, x, y)
        const [bx, by] = ecran(t, p, nd, x, y)
        if (Math.abs(ax) < W / 2 && Math.abs(ay) < H / 2 && Math.abs(bx) < W / 2 && Math.abs(by) < H / 2) {
          dd = Math.hypot(bx - ax, by - ay)
          break
        }
      }
      deltas.push(dd)
      prec = p
    }
    return { hors, ...pics(deltas) }
  }
  const t = new TableNoeuds()
  const P = {
    rue: { nd: 0, x: 0, y: 0, zoom: 1 },
    piece: { nd: 0, x: 422, y: -257, zoom: 38.18181818181818 },
    livre: { nd: 0, x: 429.2962049424784, y: -253.9279137084301, zoom: 1695.6133467002387 },
    phare: { nd: 0, x: 429.03209341, y: -253.903372371, zoom: 2e9 },
  }
  P.e1 = normaliserPose(t, { nd: 0, x: 460.123456, y: 10.654321, zoom: 1e12 })
  P.e2 = normaliserPose(t, { nd: 0, x: 460.123456, y: 10.654321, zoom: 1e20 })
  P.s1 = normaliserPose(t, { nd: 0, x: -300.5, y: 20.25, zoom: 1e11 })
  P.s2 = normaliserPose(t, { nd: 0, x: 300.5, y: -20.25, zoom: 3e10 })
  const cas = [['pièce → rue', 'piece', 'rue'], ['rue → pièce', 'rue', 'piece'], ['rue → livre', 'rue', 'livre'], ['livre → rue', 'livre', 'rue'],
    ['rue → phare', 'rue', 'phare'], ['phare → rue', 'phare', 'rue'], ['rue → étage 1', 'rue', 'e1'], ['étage 1 → étage 2', 'e1', 'e2'],
    ['étage 2 → rue', 'e2', 'rue'], ['branche sœur → branche sœur', 's1', 's2']]
  for (const [nom, de, vers] of cas) {
    const d = normaliserPose(t, P[de])
    const f = normaliserPose(t, P[vers])
    const v = planifierVol(t, d, f, W)
    if (v === null) {
      j.cas(`P · ${nom} · le vol se planifie`, 'un plan', 'null', false)
      continue
    }
    const p0 = poserVol(v, 0)
    const b0 = p0.nd === d.nd && p0.x === d.x && p0.y === d.y && p0.zoom === d.zoom
    const pT = poserVol(v, v.duree)
    const bT = pT.nd === f.nd && pT.x === f.x && pT.y === f.y && pT.zoom === f.zoom
    const r = rejouer(t, v, d, f)
    j.cas(`P · ${nom} · bouts au bit, bande stable, aucun saut d'image (pas 1 ms)`, 'départ et arrivée au bit · 0 ms hors bande · 0 pic',
      `durée ${Math.round(v.duree)} ms · S ${r3(v.S)} · départ ${b0 ? 'au bit' : 'DIFFÈRE'} · arrivée ${bT ? 'au bit' : 'DIFFÈRE'} · hors bande ${r.hors} ms · ${r.n} pic(s)${r.premier}`,
      b0 && bT && r.hors === 0 && r.n === 0)
  }
  const pareil = planifierVol(t, P.rue, P.rue, W)
  j.cas('P · même pose : pas de vol (le saut d\'avant, qui ne bouge rien)', 'null', String(pareil), pareil === null)
  // Contre-preuves : une MARCHE de 30 px (le décalage d'un raccord de chaîne ou
  // de formule mal fait) et un ACCROC d'une frame, glissés dans un vol — le
  // détecteur DOIT les voir.
  {
    const d = P.piece, f = P.rue
    const v = planifierVol(t, d, f, W)
    const milieu = Math.round(v.duree * 0.8)
    const marche = rejouer(t, v, d, f, (ms, p) => { if (ms >= milieu) p.x += 30 / p.zoom })
    j.cas('contre-preuve · une marche de 30 px (une frame de mouvement à 60 Hz) glissée dans le vol pièce → rue', '0 pic', `${marche.n} pic(s)${marche.premier}`, marche.n === 0, { contrePreuve: true })
    const accroc = rejouer(t, v, d, f, (ms, p) => { if (ms === milieu) p.x += 5 / p.zoom })
    j.cas('contre-preuve · un accroc d\'une frame (5 px) glissé dans le vol pièce → rue', '0 pic', `${accroc.n} pic(s)${accroc.premier}`, accroc.n === 0, { contrePreuve: true })
  }
}

/**
 * PHASE C — LA FIDÉLITÉ DE COULEUR (garde A36, B1/B2 du premier jet : un calque
 * PRODUIT rendu NOIR et un calque à 40 % rendu à ~64 % sur une base
 * d'accumulateur transparente — le critère « fond seul » ne voyait ni l'un ni
 * l'autre). Document construit ici (`?seed=1`, cadre = monde 0..1000) : une
 * bande OPAQUE grise sous la moitié gauche, un calque Produit (#d04040) et un
 * calque à 40 % (#2040c0) en larges traits qui la traversent et débordent sur
 * le papier, et 5 000 petits traits hors des sondes pour que la vue d'ensemble
 * soit DENSE (tuiles). Quatre sondes monde au CŒUR des traits de 60 px :
 * Produit/40 % × bande/papier.
 *
 * Chaque sonde n'a que DEUX couleurs justes, et le banc les calcule : le rendu
 * EXACT des chunks (Produit = papier·rouge ou gris·rouge ; 40 % = mélange à 0,4)
 * et l'APPROXIMATION documentée des tuiles (modes en Normal, opacité pré-mêlée
 * vers le papier : docs/vague3-calques.md §1.7). Une frame est fidèle si chaque
 * sonde à l'écran, hors fond seul (c'est l'autre critère), est à ≤ `TOL_COULEUR`
 * de l'une des deux. Joué : vol proche → global, vol global → proche, et HORS
 * VOL un dézoom direct vers la vue dense filmé pendant la cuisson des tuiles.
 * Contre-preuve : le calque à 40 % passé à 64 % (le défaut B2) doit tomber.
 */
const TOL_COULEUR = 12
async function phaseC(base, jBanc, estTemoin) {
  const tag = estTemoin ? 'témoin' : 'patch'
  // Le témoin TÉMOIGNE (notes), comme en phase F.
  const j = estTemoin
    ? { cas: (nom, attendu, mesure, verdict) => (jBanc.note(`témoin · ${nom} | ${mesure} | ${verdict ? 'tiendrait' : 'ne tient pas'}`), verdict), note: (t) => jBanc.note(t) }
    : jBanc
  const s = await ouvrir({ base, w: W, h: H, query: '?seed=1' })
  const appeler = (nom, entree) => s.page.evaluate(([n, e]) => window.encre.appeler(n, e), [nom, entree])
  try {
    const CADRE = { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }
    // Loin de la vue pendant l'envoi : aucune cuisson ne court après les lots.
    await s.page.evaluate(() => window.__encre.teleporter(0, 5e5, 5e5, 1))
    const tr = (x0, x1, y, couleur, taille = 60) => ({ d: `M ${x0} ${y} L ${x1} ${y}`, brosse: 'tech', taille, couleur, opacite: 1 })
    const bande = []
    for (let y = 280; y <= 620; y += 40) bande.push(tr(100, 480, y, '#909090'))
    let r = await appeler('dessin.chemins', { cadre: CADRE, chemins: bande })
    let ok = r.ok
    // Le remplissage DENSE, hors des sondes (bandes haute et basse).
    let graine = 7
    const alea = () => { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 2 ** 32 }
    for (let lot = 0; lot < 5000 && ok; lot += 64) {
      const ch = []
      for (let i = 0; i < 64; i++) {
        const x = 10 + alea() * 980
        const y = alea() < 0.5 ? 10 + alea() * 130 : 810 + alea() * 180
        ch.push({ d: `M ${x.toFixed(1)} ${y.toFixed(1)} L ${(x + 5).toFixed(1)} ${(y + 3).toFixed(1)}`, brosse: 'tech', taille: 2, couleur: '#556070', opacite: 1 })
      }
      r = await appeler('dessin.chemins', { cadre: CADRE, chemins: ch })
      ok = ok && r.ok
    }
    const c1 = await appeler('calques.creer', { nom: 'Produit' })
    ok = ok && c1.ok && (await appeler('calques.modifier', { id: c1.sortie.id, fusion: 'multiply' })).ok
    ok = ok && (await appeler('dessin.chemins', { cadre: CADRE, chemins: [tr(100, 900, 300, '#d04040')] })).ok
    const c2 = await appeler('calques.creer', { nom: 'Quarante' })
    ok = ok && c2.ok && (await appeler('calques.modifier', { id: c2.sortie.id, opacite: 0.4 })).ok
    ok = ok && (await appeler('dessin.chemins', { cadre: CADRE, chemins: [tr(100, 900, 600, '#2040c0')] })).ok
    if (!j.cas(`C · prémisse (${tag}) · le document de couleur est posé`, 'bande, 5 000 traits, Produit, 40 %', `ok ${ok}`, ok)) return
    // Repères : « proche » (×2, chunks, les quatre sondes à l'écran) et
    // « global » (la vue d'ensemble, dense). Les deux vues sont visitées et
    // cuites AVANT de filmer : un montage à froid montrerait un Produit sans sa
    // bande dessous — juste, mais pas ce qu'on mesure ici.
    await s.page.evaluate(() => window.__encre.teleporter(0, 400, 450, 2))
    await cuire(s.page)
    const proche = await s.page.evaluate(() => window.__encre.reperesOps.ajouter('proche'))
    await s.page.evaluate(() => window.__encre.reperesOps.allerPredefini('globale'))
    await s.page.waitForFunction(() => !window.__encre.vol?.().actif && window.__encre.camera.auRepos, null, { timeout: 8000 }).catch(() => {})
    await cuire(s.page)
    const global = await s.page.evaluate(() => ({ ...window.__encre.reperesOps.ajouter('global'), far: window.__encre.state().farMode }))
    j.cas(`C · prémisse (${tag}) · la vue globale est DENSE (tuiles)`, 'farMode', `farMode ${global.far} · ×${r3(global.zoom)}`, global.far === true)
    // Les couleurs justes, calculées depuis le papier du document.
    const fondHex = await s.page.evaluate(() => window.__encre.layers.background.color)
    const P = [1, 3, 5].map((i) => parseInt(fondHex.replace('#', '').slice(i - 1, i + 1), 16))
    const G = [0x90, 0x90, 0x90], ROUGE = [0xd0, 0x40, 0x40], BLEU = [0x20, 0x40, 0xc0]
    const mul = (a, b) => a.map((v, k) => Math.round((v * b[k]) / 255))
    const mix = (a, b, t) => a.map((v, k) => Math.round(v * t + b[k] * (1 - t)))
    const sondes = [
      { nom: 'Produit/bande', x: 300, y: 300, justes: [mul(G, ROUGE), ROUGE] },
      { nom: 'Produit/papier', x: 700, y: 300, justes: [mul(P, ROUGE), ROUGE] },
      { nom: '40 %/bande', x: 300, y: 600, justes: [mix(BLEU, G, 0.4), mix(BLEU, P, 0.4)] },
      { nom: '40 %/papier', x: 700, y: 600, justes: [mix(BLEU, P, 0.4)] },
    ]
    /** Filme `n` frames pilotées après `amorce` (code évalué dans la page) et
     * rend, par frame, la couleur des quatre sondes à l'écran. */
    const filmer = (amorce, n) => s.page.evaluate(({ amorce, n, sondes }) => {
      const E = window.__encre
      const gl = E.gl
      const px = new Uint8Array(4)
      const GH = gl.drawingBufferHeight
      const ratio = gl.drawingBufferWidth / E.camera.viewW
      E.app.ticker.stop()
      let t = performance.now()
      E.app.ticker.update(t)
      // eslint-disable-next-line no-new-func
      new Function('E', amorce)(E)
      const out = []
      let apres = 0
      for (let i = 0; i < n && apres < 10; i++) {
        t += 1000 / 60
        E.app.ticker.update(t)
        const f = []
        for (const so of sondes) {
          const sx = E.camera.worldToScreenX(so.x, so.y)
          const sy = E.camera.worldToScreenY(so.x, so.y)
          if (!(sx >= 2 && sy >= 2 && sx < E.camera.viewW - 2 && sy < E.camera.viewH - 2)) { f.push(null); continue }
          gl.readPixels(Math.floor(sx * ratio), GH - 1 - Math.floor(sy * ratio), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
          f.push([px[0], px[1], px[2]])
        }
        out.push({ i, z: E.camera.zoom, f })
        const vol = E.vol ? E.vol().actif : !E.camera.auRepos
        if (!vol) apres++
      }
      E.app.ticker.start()
      return out
    }, { amorce, n, sondes: sondes.map(({ x, y }) => ({ x, y })) })
    const juger = (frames) => {
      let vues = 0, trous = 0, fautes = 0
      let pire = null
      for (const fr of frames) {
        fr.f.forEach((c, k) => {
          if (c === null) return
          if (Math.max(...c.map((v, q) => Math.abs(v - P[q]))) <= 2) { trous++; return }
          vues++
          const d = Math.min(...sondes[k].justes.map((ju) => Math.max(...c.map((v, q) => Math.abs(v - ju[q])))))
          if (d > TOL_COULEUR) {
            fautes++
            if (pire === null || d > pire.d) pire = { d, frame: fr.i, zoom: fr.z, sonde: sondes[k].nom, lu: c, justes: sondes[k].justes }
          }
        })
      }
      return { vues, trous, fautes, pire }
    }
    const dire = (r) => `${r.vues} sondes lues · ${r.fautes} hors tolérance · ${r.trous} fond seul` +
      (r.pire ? ` · pire ${r.pire.d}/255 (${r.pire.sonde}, frame ${r.pire.frame}, ×${r3(r.pire.zoom)} : lu ${r.pire.lu} au lieu de ${r.pire.justes.map((c) => `(${c})`).join(' ou ')})` : '')
    for (const [nom, de, vers] of [['vol proche → global', proche, global], ['vol global → proche', global, proche]]) {
      await s.page.evaluate((p) => window.__encre.teleporter(0, p.x, p.y, p.zoom), de)
      await cuire(s.page)
      const res = juger(await filmer(`E.reperesOps.aller(${vers.id})`, 240))
      j.cas(`C · ${nom} · (9) fidélité de couleur, chaque frame (${tag})`, `≤ ${TOL_COULEUR}/255 de l'exact ou de l'approximation des tuiles`, dire(res), res.fautes === 0 && res.vues > 0)
    }
    // HORS VOL : un dézoom DIRECT (pincement) vers la vue dense, filmé pendant
    // que les tuiles cuisent — couverture incomplète, le cas de la garde.
    await s.page.evaluate((p) => window.__encre.teleporter(0, p.x, p.y, p.zoom), proche)
    await cuire(s.page)
    const film = await filmer(`E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, ${global.zoom} / E.camera.zoom)`, 40)
    // LA PREMIÈRE FRAME, jugée À PART (A56) : `tiles.coverageComplete` n'était
    // écrit que tuiles ACTIVES, donc il gardait la réponse de la dernière vue
    // dense visitée ; à la première frame dense d'après, `setFarHidden` le lisait
    // périmé (vrai) et cachait les chunks sur des tuiles encore éteintes — 4
    // sondes sur 4 fausses, 161/255. Corrigé : faux tuiles inactives.
    const f0 = juger(film.slice(0, 1))
    j.cas(`C · A56 · hors vol, 1re frame du dézoom direct vers la vue dense · (9) fidélité de couleur (${tag})`, `≤ ${TOL_COULEUR}/255, aucune sonde sur le fond seul`,
      dire(f0), f0.fautes === 0 && f0.trous === 0 && f0.vues > 0)
    const hv = juger(film.slice(1))
    j.cas(`C · hors vol, dézoom direct vers la vue dense · (9) fidélité de couleur pendant la cuisson, dès la 2e frame (${tag})`, `≤ ${TOL_COULEUR}/255`, dire(hv), hv.fautes === 0 && hv.vues > 0)
    // CONTRE-PREUVE d'A56 : le même dézoom, le drapeau REMIS à vrai à la main
    // juste avant (le périmé d'avant le correctif) — la 1re frame doit retomber.
    if (!estTemoin) {
      await s.page.evaluate((p) => window.__encre.teleporter(0, p.x, p.y, p.zoom), proche)
      await cuire(s.page)
      const filmCP = await filmer(`E.tiles.coverageComplete = true; E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, ${global.zoom} / E.camera.zoom)`, 3)
      const cp0 = juger(filmCP.slice(0, 1))
      j.cas('contre-preuve · A56 · le drapeau de couverture forcé PÉRIMÉ refait tomber la 1re frame', `≤ ${TOL_COULEUR}/255, aucune sonde sur le fond seul`,
        dire(cp0), cp0.fautes === 0 && cp0.trous === 0 && cp0.vues > 0, { contrePreuve: true })
    }
    // CONTRE-PREUVE : le calque à 40 % passé à 64 % (le défaut B2) — la sonde
    // 40 %/papier doit sortir des deux couleurs justes.
    if (!estTemoin) {
      await appeler('calques.modifier', { id: c2.sortie.id, opacite: 0.64 })
      await s.page.evaluate((p) => window.__encre.teleporter(0, p.x, p.y, p.zoom), proche)
      await cuire(s.page)
      const cp = juger(await filmer('', 3))
      j.cas('contre-preuve · un calque à 40 % rendu à 64 % est vu', `0 hors tolérance`, dire(cp), cp.fautes === 0, { contrePreuve: true })
      await appeler('calques.modifier', { id: c2.sortie.id, opacite: 0.4 })
    }
    j.cas(`C · aucune erreur de page (${tag})`, '0', s.erreurs.length === 0 ? '0' : s.erreurs.slice(0, 3).join(' | '), s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

await jouer(`banc:vol-reperes — ${BASE}${TEMOIN ? ` (témoin ${TEMOIN})` : ''}`, async (j) => {
  if (PHASES.includes('C')) {
    await phaseC(BASE, j, false)
    if (TEMOIN) await phaseC(TEMOIN, j, true)
  }
  if (PHASES.includes('P')) await phaseP(j)
  if (DOC === null) {
    j.nonJoue('F, T, I, A — document', 'ENCRE_DOC introuvable : donner le chemin de atelier-seance-1-final.encre (hors dépôt, .atelier/seance-1/)')
  }
  if (PHASES.includes('Z')) {
    await phaseZ(BASE, j, false)
    if (TEMOIN) await phaseZ(TEMOIN, j, true)
    else j.nonJoue('Z · témoin', 'ENCRE_URL_TEMOIN absent')
  }
  if (DOC === null) return
  if (PHASES.includes('F')) {
    // `VOL_F_TEMOIN_SEUL=1` : le film du témoin seul (deux films dépassent les
    // 10 min d'un banc au premier plan — on les joue en deux fois).
    // `VOL_F_PERIMES_SEUL=1` : le seul cas (1 ter), sans les films de l'atelier.
    if (process.env.VOL_F_PERIMES_SEUL !== '1') {
      if (process.env.VOL_F_TEMOIN_SEUL !== '1') await phaseF(BASE, j, false)
      if (TEMOIN) await phaseF(TEMOIN, j, true)
      else j.nonJoue('F · témoin', 'ENCRE_URL_TEMOIN absent')
    }
    if (process.env.VOL_F_TEMOIN_SEUL !== '1') await phaseFPerimes(BASE, j)
  }
  if (PHASES.includes('B')) {
    await phaseBFondu(BASE, j)
    await phaseB(BASE, j, false)
    if (TEMOIN) await phaseB(TEMOIN, j, true)
    else j.nonJoue('B · témoin (le saut, pour le dossier de gate)', 'ENCRE_URL_TEMOIN absent')
  }
  if (PHASES.includes('I')) await phaseI(BASE, j)
  if (PHASES.includes('A')) await phaseA(BASE, j)
  if (PHASES.includes('T')) {
    await phaseT(BASE, j, false)
    if (TEMOIN && process.env.VOL_T_TEMOIN === '1') await phaseT(TEMOIN, j, true)
  }
})
