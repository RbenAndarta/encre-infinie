/**
 * BANC « LA GOMME DU DESSUS NE MORD PAS LE DESSOUS » (constat A40, leçon n°53).
 *
 * LE DÉFAUT ÉPINGLÉ. Une bande de gomme pixel mord, par le tampon de profondeur,
 * toute l'encre PLUS ANCIENNE de son calque (`order` inférieur) dessinée après
 * elle. « Fusionner vers le bas » recopie les traits du dessus EN TÊTE du dessous
 * (`order` neufs, au-dessus de tout) : une bande gardée dans le dessus (morsure
 * partielle, règle unique de la n°161) se retrouvait au-dessus de l'encre du
 * dessous et la perçait jusqu'au papier — 950 px changés, max 209/255 sur le
 * scénario du constat, pixel bleu → papier.
 *
 * LA CURE MESURÉE ICI : un PLANCHER par bande (`TraitRec.plancher`), sous lequel
 * elle ne mord plus, rendu par des ÈRES de dessin (`ereDe`, `order.ts`) — la
 * profondeur seule ne peut pas l'exprimer (l'encre qu'elle ne doit pas mordre est
 * SOUS celle qu'elle doit mordre). Chaque chemin qui dessine une bande doit donc
 * honorer l'ère : le champ de chunks, les meshes individuels (glissement, loupe),
 * les tuiles du champ lointain.
 *
 * ═══ LES SESSIONS ═══
 *  A. Document PERSISTANT (sans `?seed=` : la persistance est ouverte, profil
 *     neuf) — le scénario du constat : deux barres bleues dans le dessous, une
 *     verticale orange dans le dessus, une gomme qui mord l'orange EN PARTIE et
 *     passe sur le bleu. Fusion : rendu inchangé (au lissage près), sondes ; ⌘Z
 *     et ⇧⌘Z stricts ; rechargement (disque v2, clef `plancher`) ; aller-retour
 *     `.encre` (fichier v2, clef relue) ; les opérations VOISINES qui recopient
 *     une bande à plancher — duplication, copie vers un calque, re-fusion sur un
 *     calque encré — et les deux chemins hors champ : le GLISSEMENT d'une
 *     sélection et la LOUPE du zoom profond.
 *  B. Vue dense (`?seed=100000`) : la même scène, épaisse, regardée au champ
 *     lointain (`farMode`, tuiles) avant et après la fusion.
 *  C. `?legacy=1` : la gomme pixel y est inerte — la fusion n'y change rien, ni
 *     avant ni après la cure (non-régression).
 *  D. Témoin (`ENCRE_URL_TEMOIN`, le build d'avant) : `?seed=100000` doit rester
 *     IDENTIQUE AU BIT entre les deux builds à trois poses (aucune ère sans
 *     plancher). Sans témoin : NON JOUÉ (code 3), jamais passé sous silence.
 *  P. ARRANGER dans le calque fusionné (garde A40, P1) — Arranger redistribue
 *     les `order` de TOUTES les unités du calque, à travers un plancher : P1a
 *     « Premier plan » d'une barre du dessous (représentable : le plancher est
 *     RECALÉ, l'orange reste gommé, la barre passe dessus), et ⌘Z/⇧⌘Z ; P1b
 *     « Arrière-plan » de l'orange (aucun plancher ne sépare plus son encre de
 *     celle du dessous : REFUS NOMMÉ, rien ne bouge) ; P1c « Avancer » d'une
 *     barre DANS son ère (témoin : rien à recaler, 0 px).
 *  F. Coût des tuiles à planchers (garde A40, P2) : `gommesEnTete` sur 60 000
 *     traits, 0 → 50 ères — 20 ères ≤ 1,5 × le coût sans ère, et la suite
 *     produite IDENTIQUE à la triple boucle de référence (ère, passage, trait).
 *
 * L'ORACLE EST LA CAPTURE D'ÉCRAN (ce que l'artiste voit), décodée dans la page
 * — jamais `extract.pixels`, qui re-rend sans profondeur et ne voit donc AUCUNE
 * gomme (leçon n°160, famille du B40).
 *
 * « IDENTIQUE » APRÈS UNE FUSION = au lissage près, la tolérance de
 * `banc-fusion-bas` : ≤ 32 px changés (> 8/255) et moyenne ≤ 0,02/255 — un bord du
 * dessus qui croise un bord du dessous dans le même pixel est résolu calque par
 * calque avant, ensemble après. Sans fusion (⌘Z, ⇧⌘Z) : écart max ≤ 3/255.
 *
 * Usage : `ENCRE_URL=http://localhost:54xx/ [ENCRE_URL_TEMOIN=…] node bancs/banc-gomme-fusion.mjs`
 */

import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirOutil, cliquerBarreSelection, etat, obstacle, recharger, reglerOpacite, reglerTaille } from './pilote.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE) throw new Error('ENCRE_URL obligatoire (jamais 5173 ni 4180)')
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const W = 1280
const H = 800

/* ─────────────── la géométrie d'essai, ANNONCÉE avant toute mesure ─────────────── */

/** La fenêtre de mesure (px écran) — elle contient toute la scène. */
const FEN = { x: 380, y: 250, width: 520, height: 310 }
/** Le dessous : deux barres horizontales (couleur 3, bleue). */
const DESSOUS = [[400, 330, 880, 330], [400, 470, 880, 470]]
/** Le dessus : une verticale (couleur 5, orange). */
const ORANGE = [520, 270, 520, 540]
/** La gomme : elle passe sur la barre bleue du dessous et MORD L'ORANGE EN PARTIE
 * (elle s'arrête dans son épaisseur) — la morsure partielle garde la bande. */
const GOMME = [455, 330, 512, 330]
const TAILLE = 25
/** Les sondes : le bleu sous la bande, hors orange ; l'orange mordu (le bleu du
 * dessous y transparaît) ; l'orange intact, loin de la bande. */
const P_BLEU = [475, 330]
const P_MORSURE = [510, 330]
const P_ORANGE = [520, 420]
/** Un point vide de la fenêtre (contre-preuve de la sonde). */
const P_VIDE = [700, 400]
/** Le fondu de naissance court en ms RÉELLES (leçon n°47) : on l'attend. */
const FONDU_MS = 450
/** Seuils d'écart (/255, canaux RVB) — cf. l'en-tête. */
const SEUIL_PX = 8
const PX_LISSAGE = 32
const MOY_LISSAGE = 0.02
const TOL = 3
/** Le glissement de sélection : un pas franc, en px écran. */
const DX = 60
/** La loupe : au-delà de `LOUPE_A_HAUT` (8,4·10⁵) un trait prend un mesh individuel. */
const ZOOM_LOUPE = 2e6

const E = (page, fn, arg) => page.evaluate(fn, arg)

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** Pose un trait par un geste DE CONFIANCE, en vérifiant que rien ne le masque. */
async function tracer(page, cdp, [x0, y0, x1, y1]) {
  const pts = segment(x0, y0, x1, y1, 24, 0.5)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
}

/** Capture la fenêtre : RGBA brut (Buffer), pointe écartée, fondu fini. */
async function capture(page, cdp, fen = FEN) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1240, y: 780, button: 'none', buttons: 0, pointerType: 'mouse' })
  await page.waitForTimeout(FONDU_MS)
  await frame(page, 4)
  const png = await page.screenshot({ type: 'png', clip: fen })
  const b64 = await page.evaluate(async ([src, w, h]) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + src
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, w, h)
    const d = ctx.getImageData(0, 0, w, h).data
    let s = ''
    for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000))
    return btoa(s)
  }, [png.toString('base64'), fen.width, fen.height])
  return { px: Buffer.from(b64, 'base64'), fen }
}

/** Écart entre deux captures de même fenêtre : max et moyenne /255, pixels changés. */
function ecart(a, b) {
  let max = 0, somme = 0, px = 0
  for (let i = 0; i < a.px.length; i += 4) {
    let m = 0
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(a.px[i + c] - b.px[i + c])
      somme += d
      if (d > m) m = d
    }
    if (m > max) max = m
    if (m > SEUIL_PX) px++
  }
  return { max, moy: Math.round((somme / ((a.px.length / 4) * 3)) * 1000) / 1000, px }
}
const strict = (e) => e.max <= TOL
const auLissage = (e) => e.px <= PX_LISSAGE && e.moy <= MOY_LISSAGE
const fmt = (e) => `max ${e.max}/255 · moy ${e.moy}/255 · ${e.px} px changés`

/** Le pixel d'une capture au point ÉCRAN (x, y). */
function pixel(cap, [x, y]) {
  const i = ((y - cap.fen.y) * cap.fen.width + (x - cap.fen.x)) * 4
  return [cap.px[i], cap.px[i + 1], cap.px[i + 2]]
}
/** La nature d'un pixel : `bleu`, `orange`, `papier` ou `autre` (seuils larges :
 * on distingue des ENCRES, pas des nuances). */
function nature([r, g, b]) {
  if (Math.abs(r - 0xf7) + Math.abs(g - 0xf5) + Math.abs(b - 0xf0) <= 30) return 'papier'
  if (b > r + 60) return 'bleu'
  if (r > b + 60) return 'orange'
  return 'autre'
}
const sondes = (cap, decal = [0, 0]) => {
  const p = (q) => nature(pixel(cap, [q[0] + decal[0], q[1] + decal[1]]))
  return { bleu: p(P_BLEU), morsure: p(P_MORSURE), orange: p(P_ORANGE) }
}
const sondesAttendues = (s) => s.bleu === 'bleu' && s.morsure === 'bleu' && s.orange === 'orange'

/** Le document en un relevé : calques (bas → haut) et traits vivants. */
const doc = (page) => E(page, () => {
  const X = window.__encre
  return {
    calques: X.layers.layers().map((l) => ({ id: l.id, nom: l.name, visible: l.visible })),
    traits: X.strokes.filter((s) => !s.deleted).map((s) => ({ id: s.id, calque: s.layerId, order: s.order, gomme: s.erase, plancher: s.plancher ?? null })),
  }
})
/** Les planchers d'un calque — `[]` sur un build qui n'en connaît pas (le rouge
 * du build d'avant se lit alors jusqu'au bout, cas par cas). */
const planchers = (page, id) => E(page, (i) => {
  const L = window.__encre.layers
  return typeof L.planchersDe === 'function' ? [...L.planchersDe(i)] : []
}, id)

/** Fusionne par la commande du panneau ; rend le verdict lu AU DOCUMENT. */
const fusionner = (page, haut) => E(page, (id) => {
  const X = window.__encre
  X.layerHooks.onMergeDown(id)
  return !X.layers.layers().some((l) => l.id === id)
}, haut)

/** ⌘Z / ⇧⌘Z / ⌘A au CLAVIER (le vrai raccourci), focus rendu au document d'abord. */
async function touche(page, k) {
  await E(page, () => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 2)
}

/**
 * CONSTRUIT LA SCÈNE DU CONSTAT sur le document ouvert : un calque ajouté par le
 * panneau = DESSOUS (deux barres bleues), un autre = DESSUS (l'orange, puis la
 * gomme). `taille` et `zoom` (caméra au tracé) servent la vue dense (B).
 */
async function scene(page, cdp, { taille = TAILLE, gomme = null } = {}) {
  await choisirOutil(page, 'technique')
  await reglerTaille(page, taille)
  await reglerOpacite(page, 1)
  await E(page, () => window.__encre.layerHooks.onAdd())
  const bas = await E(page, () => window.__encre.layers.activeId)
  await touche(page, '3')
  for (const t of DESSOUS) await tracer(page, cdp, t)
  await E(page, () => window.__encre.layerHooks.onAdd())
  const haut = await E(page, () => window.__encre.layers.activeId)
  await touche(page, '5')
  await tracer(page, cdp, ORANGE)
  await choisirOutil(page, 'gomme')
  if (gomme !== null) await reglerTaille(page, gomme)
  await tracer(page, cdp, GOMME)
  await choisirOutil(page, 'technique')
  return { bas, haut }
}

/** La base IndexedDB relue BRUTE : version, et les clefs des bandes. */
const lireBase = (page) => E(page, async () => {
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
    return { version: db.version, bandes: recs.filter((r) => r.erase === true && !r.deleted).map((r) => ({ id: r.id, order: r.order, plancher: r.plancher ?? null })) }
  } finally {
    db.close()
  }
})

/** Le manifeste d'un `.encre` (gzip → « ENCREDOC » | u32 | JSON), lu ICI, en Node. */
function manifesteEncre(b64) {
  const brut = zlib.gunzipSync(Buffer.from(b64, 'base64'))
  const n = brut.readUInt32LE(8)
  return JSON.parse(brut.subarray(12, 12 + n).toString('utf8'))
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC « LA GOMME DU DESSUS NE MORD PAS LE DESSOUS » (A40)', async (j) => {
  j.note(`build testé ${URL_TESTE} · témoin ${URL_TEMOIN ?? '—'}`)

  /* ═════ SESSION A — document persistant, le scénario du constat ═════ */
  {
    const { page, cdp, fermer, erreurs } = await ouvrir({ base: URL_TESTE, query: '', w: W, h: H })
    try {
      await frame(page, 4)
      const { bas, haut } = await scene(page, cdp)
      const d0 = await doc(page)
      const bandes0 = d0.traits.filter((t) => t.calque === haut && t.gomme)
      const avant = await capture(page, cdp)
      const s0 = sondes(avant)
      j.cas('prémisse · une bande GARDÉE dans le dessus, sans plancher', '1 bande, plancher absent',
        bandes0, bandes0.length === 1 && bandes0[0].plancher === null)
      j.cas('prémisse · la bande mord l’orange (le bleu y transparaît), le bleu du dessous est intact',
        'bleu · bleu · orange', s0, sondesAttendues(s0))
      j.cas('contre-preuve · la sonde voit le papier hors encre', 'papier',
        nature(pixel(avant, P_VIDE)), nature(pixel(avant, P_VIDE)) !== 'papier', { contrePreuve: true })
      // Une bande SANS plancher ne fait pas monter la base : le format ne bouge
      // que pour ce qui le demande (un document de traits reste en v1, à l'octet).
      await E(page, () => window.__encre.flushEcritures())
      const base0 = await lireBase(page)
      j.cas('A0 · avant fusion : la base reste en v1, la bande écrite sans plancher', 'v1 · plancher absent', base0,
        base0.version === 1 && base0.bandes.length === 1 && base0.bandes[0].plancher === null)

      // Contre-preuve d'instrument : le dessus masqué SANS fusion doit compter comme un changement.
      await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), haut)
      const masque = await capture(page, cdp)
      await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), haut)
      const eM = ecart(avant, masque)
      j.cas('contre-preuve · le dessus masqué (sans fusion) est vu comme un changement', 'au lissage près', fmt(eM),
        auLissage(eM), { contrePreuve: true })

      /* ── LA FUSION ── */
      const fusionne = await fusionner(page, haut)
      const apres = await capture(page, cdp)
      const e1 = ecart(avant, apres)
      const s1 = sondes(apres)
      const d1 = await doc(page)
      const copies = d1.traits.filter((t) => t.calque === bas && t.order > Math.max(...d0.traits.filter((x) => x.calque === bas).map((x) => x.order)))
      const bande1 = copies.find((t) => t.gomme)
      const premiere = copies.reduce((m, t) => Math.min(m, t.order), Infinity)
      j.cas('A1 · la fusion a lieu (le dessus disparaît)', 'fusionné', { fusionne, calques: d1.calques.map((c) => c.nom) }, fusionne)
      j.cas('A2 · la fusion ne change PAS le dessin', 'au lissage près', fmt(e1), auLissage(e1))
      j.cas('A3 · sondes après fusion : le bleu sous la bande reste bleu, l’orange reste mordu', 'bleu · bleu · orange', s1, sondesAttendues(s1))
      j.cas('A4 · la bande recopiée porte un PLANCHER = la première copie', `plancher ${premiere}`,
        { bande: bande1, planchers: await planchers(page, bas) },
        bande1 !== undefined && bande1.plancher === premiere && (await planchers(page, bas)).includes(premiere))

      /* ── ⌘Z / ⇧⌘Z ── */
      await touche(page, 'Meta+z')
      const annule = await capture(page, cdp)
      const eZ = ecart(avant, annule)
      j.cas('A5 · ⌘Z rend le dessin d’avant la fusion', `≤ ${TOL}/255`, fmt(eZ), strict(eZ))
      await touche(page, 'Meta+Shift+z')
      const retabli = await capture(page, cdp)
      const eY = ecart(apres, retabli)
      j.cas('A6 · ⇧⌘Z rend le dessin de la fusion', `≤ ${TOL}/255`, fmt(eY), strict(eY))

      /* ── LE REJEU VIDÉO : il troque le champ du calque, dont les ÈRES vivent
       * ailleurs dans la scène — elles doivent s'éteindre avec lui, et revenir.
       * La sonde attend le PREMIER trait rejoué (les deux barres bleues passent
       * avant l'orange) : à zéro trait, le calque n'est pas composé du tout
       * (`sceneDrawable`), et le cas serait vert à vide — mesuré, sabotage S6. ── */
      const dem = await E(page, () => window.__encre.rejouer(4, false))
      let tot = null
      for (let k = 0; k < 80 && dem?.ok === true; k++) {
        const p = await E(page, () => window.__encre.rejeuProgres())
        if (p?.actif === true && p.traits >= 1 && p.traits <= 2) {
          const png = await page.screenshot({ type: 'png' })
          tot = { traits: p.traits, orange: await E(page, async (src) => {
            const img = new Image()
            img.src = 'data:image/png;base64,' + src
            await img.decode()
            const cv = document.createElement('canvas')
            cv.width = img.width
            cv.height = img.height
            const ctx = cv.getContext('2d', { willReadFrequently: true })
            ctx.drawImage(img, 0, 0)
            // La TOILE seulement : la barre du haut (pastille de couleur, orange
            // ici) et la barre latérale ne sont pas du dessin.
            const d = ctx.getImageData(0, 0, img.width, img.height).data
            let n = 0
            for (let i = 0; i < d.length; i += 4) {
              const x = (i / 4) % img.width
              const y = Math.floor(i / 4 / img.width)
              if (y < 100 || x < 60) continue
              if (d[i] > 150 && d[i] > d[i + 2] + 60 && d[i + 1] > 100) n++
            }
            return n
          }, png.toString('base64')) }
          break
        }
        await page.waitForTimeout(30)
      }
      await page.waitForFunction(() => window.__encre.rejeuProgres()?.actif === false, null, { timeout: 30000, polling: 200 }).catch(() => null)
      await frame(page, 6)
      const rejoue = await capture(page, cdp)
      const eV = ecart(apres, rejoue)
      j.cas('A6b · REJEU : au début, l’orange (ère du plancher) n’est pas encore là ; à la fin, le dessin revient',
        'orange 0 px à 1-2 traits rejoués (le bleu) · au lissage près ensuite',
        { demarre: dem?.ok ?? dem, debut: tot, fin: fmt(eV) },
        dem?.ok === true && tot !== null && tot.orange === 0 && auLissage(eV))

      /* ── LE RECHARGEMENT ── */
      await E(page, () => window.__encre.flushEcritures())
      const base = await lireBase(page)
      j.cas('A7 · disque : base en v2, la bande écrite AVEC son plancher', 'v2 · plancher posé', base,
        base.version >= 2 && base.bandes.length === 1 && base.bandes[0].plancher !== null)
      await recharger(page, { query: '' })
      await frame(page, 6)
      const relu = await capture(page, cdp)
      const eR = ecart(apres, relu)
      const dR = await doc(page)
      const bandeR = dR.traits.find((t) => t.gomme)
      j.cas('A8 · rechargé : même dessin que la fusion', 'au lissage près', fmt(eR), auLissage(eR))
      j.cas('A9 · rechargé : la bande garde son plancher, le calque ses ères', 'plancher relu',
        { bande: bandeR, planchers: bandeR ? await planchers(page, bandeR.calque) : null },
        bandeR !== undefined && bandeR.plancher !== null && (await planchers(page, bandeR.calque)).includes(bandeR.plancher))

      /* ── LA COMPACTION DES ORDRES (« Compress ZIndexes ») : rechargé, le
       * document a des TROUS d'`order` (les originaux du dessus, purgés) ; la
       * compaction les referme et doit recaler le plancher avec eux. ── */
      const cmp = await E(page, () => window.__encre.compressOrders(false))
      await frame(page, 6)
      const compacte = await capture(page, cdp)
      const eK = ecart(apres, compacte)
      const dK = await doc(page)
      const bandeK = dK.traits.find((t) => t.gomme)
      const encreK = dK.traits.filter((t) => !t.gomme && t.calque === bandeK?.calque).map((t) => t.order).sort((a, b) => a - b)
      j.cas('A9b · COMPACTION des ordres : même dessin, plancher recalé sur l’orange compacté', 'au lissage près · plancher = order de l’orange',
        { gagne: cmp.gagne, ecart: fmt(eK), sondes: sondes(compacte), plancher: bandeK?.plancher ?? null, encre: encreK, planchers: bandeK ? await planchers(page, bandeK.calque) : null },
        cmp.gagne > 0 && auLissage(eK) && sondesAttendues(sondes(compacte)) && bandeK !== undefined &&
          bandeK.plancher === encreK[encreK.length - 1] && (await planchers(page, bandeK.calque)).includes(bandeK.plancher))

      /* ── L'ALLER-RETOUR .encre ── */
      const ex = await E(page, () => window.__encre.encreExporter(false))
      const b64 = await E(page, () => window.__encre.encreOctets())
      const man = b64 ? manifesteEncre(b64) : null
      const bandeF = man?.strokes?.find((s) => s.erase === true) ?? null
      j.cas('A10 · .encre : fichier v2, la bande écrite avec son plancher', 'version 2 · plancher',
        { ok: ex.ok, version: man?.version, bande: bandeF && { order: bandeF.order, plancher: bandeF.plancher ?? null } },
        ex.ok && man?.version === 2 && bandeF !== null && typeof bandeF.plancher === 'number')
      const im = await E(page, (b) => window.__encre.encreImporter(b), b64)
      await frame(page, 6)
      const importe = await capture(page, cdp)
      const eI = ecart(apres, importe)
      const dI = await doc(page)
      const bandeI = dI.traits.find((t) => t.gomme)
      j.cas('A11 · .encre réimporté : même dessin, plancher relu', 'au lissage près · plancher',
        { import: im.ok, ecart: fmt(eI), plancher: bandeI?.plancher ?? null },
        im.ok && auLissage(eI) && bandeI !== undefined && bandeI.plancher !== null)

      // Le calque fusionné, relu par son NOM (les ids ne survivent pas à l'import).
      const fus = dI.calques.find((c) => c.id === bandeI?.calque)?.id ?? bas

      /* ── DUPLIQUER le calque fusionné (bande à plancher recopiée) ── */
      await E(page, (id) => window.__encre.layerHooks.onDuplicate(id), fus)
      const dD = await doc(page)
      const copie = dD.calques[dD.calques.length - 1]
      await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), fus)
      const dup = await capture(page, cdp)
      await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), fus)
      const eD = ecart(apres, dup)
      const bandeD = dD.traits.find((t) => t.gomme && t.calque === copie.id)
      j.cas('B1 · DUPLIQUER : la copie seule rend le dessin fusionné (plancher recalé)', 'au lissage près',
        { ecart: fmt(eD), sondes: sondes(dup), plancher: bandeD?.plancher ?? null },
        auLissage(eD) && sondesAttendues(sondes(dup)) && bandeD !== undefined && bandeD.plancher !== null)
      await touche(page, 'Meta+z')

      /* ── COPIER la sélection vers un calque ── */
      await E(page, (id) => window.__encre.layerHooks.onActivate(id), fus)
      await choisirOutil(page, 'selection')
      await touche(page, 'Meta+a')
      const sel = (await etat(page)).selection
      await cliquerBarreSelection(page, 'btn-sel-copier')
      const dC = await doc(page)
      const neuf = dC.calques.find((c) => c.nom.startsWith('De la sélection'))
      await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), fus)
      const cop = await capture(page, cdp)
      await E(page, (id) => window.__encre.layerHooks.onToggleVisible(id), fus)
      const eC = ecart(apres, cop)
      const bandeC = neuf ? dC.traits.find((t) => t.gomme && t.calque === neuf.id) : undefined
      j.cas('B2 · COPIER vers un calque : la copie seule rend le dessin fusionné', 'au lissage près · bande copiée',
        { selection: sel, calque: neuf?.nom ?? null, ecart: fmt(eC), sondes: sondes(cop), plancher: bandeC?.plancher ?? null },
        neuf !== undefined && auLissage(eC) && sondesAttendues(sondes(cop)) && bandeC !== undefined && bandeC.plancher !== null)
      await touche(page, 'Meta+z')
      await touche(page, 'Escape')

      /* ── GLISSER la sélection (meshes individuels, sans relâcher) ── */
      await E(page, (id) => window.__encre.layerHooks.onActivate(id), fus)
      await choisirOutil(page, 'selection')
      await touche(page, 'Meta+a')
      await choisirOutil(page, 'transform')
      const repos = await capture(page, cdp)
      const sRepos = sondes(repos)
      const centre = await E(page, () => {
        const p = window.__encre.poignees()
        return p === null ? null : [(p.nw[0] + p.se[0]) / 2, (p.nw[1] + p.se[1]) / 2]
      })
      if (centre !== null) {
        const dep = [Math.round(centre[0]), Math.round(centre[1])]
        const chemin = segment(dep[0], dep[1], dep[0] + DX, dep[1], 8, 0.6)
        await geste(cdp, chemin, { type: 'pen', sansRelache: true })
        await frame(page, 3)
        const pendant = await capture(page, cdp)
        await relacher(cdp, dep[0] + DX, dep[1])
        await frame(page, 4)
        const lache = await capture(page, cdp)
        const sP = sondes(pendant, [DX, 0])
        const sL = sondes(lache, [DX, 0])
        j.cas('B3 · GLISSER : pendant le geste, la bande à plancher ne mord pas le bleu', `${JSON.stringify(sRepos)} décalé de ${DX}`,
          { repos: sRepos, pendant: sP }, JSON.stringify(sP) === JSON.stringify(sRepos) && sRepos.bleu !== 'papier')
        j.cas('B4 · GLISSER : au relâché, idem', JSON.stringify(sRepos), sL, JSON.stringify(sL) === JSON.stringify(sRepos))
        await touche(page, 'Meta+z')
      } else {
        j.cas('B3 · GLISSER : boîte de sélection', 'poignées lisibles', centre, false)
      }
      await touche(page, 'Escape')
      await choisirOutil(page, 'technique')

      /* ── LA LOUPE du zoom profond (meshes individuels hors champ) ── */
      const monde = await E(page, (pts) => pts.map(([x, y]) => window.__encre.camera.screenToWorld(x, y)), [P_BLEU, P_MORSURE, P_ORANGE])
      const loupe = []
      for (const [wx, wy] of monde) {
        await E(page, ([x, y, z]) => {
          const c = window.__encre.camera
          c.x = c.tx = x
          c.y = c.ty = y
          c.zoom = c.tzoom = z
          c.dirty = true
        }, [wx, wy, ZOOM_LOUPE])
        await frame(page, 12)
        const cap = await capture(page, cdp, { x: W / 2 - 4, y: H / 2 - 4, width: 8, height: 8 })
        const nLoupes = await E(page, () => window.__encre.strokes.filter((s) => !s.deleted && s.loupe).length)
        loupe.push({ nature: nature(pixel(cap, [W / 2, H / 2])), loupes: nLoupes })
      }
      await E(page, () => { const c = window.__encre.camera; c.x = c.tx = 0; c.y = c.ty = 0; c.zoom = c.tzoom = 1; c.dirty = true })
      await frame(page, 6)
      j.cas('B5 · LOUPE ×2·10⁶ : bleu sous la bande, bleu dans l’orange mordu, orange intact', 'bleu · bleu · orange (en loupe)',
        loupe, loupe[0].nature === 'bleu' && loupe[1].nature === 'bleu' && loupe[2].nature === 'orange' && loupe.every((l) => l.loupes > 0))

      /* ── RE-FUSIONNER le calque à plancher sur un calque ENCRÉ ──
       * L'encre d'accueil (une barre sous la barre bleue) est cachée par le bleu :
       * une bande au plancher mal recalé mordrait le bleu recopié ET elle — la
       * sonde du bleu tombe alors au vert ou au papier. L'écart GLOBAL n'est pas
       * le verdict ici : la fusion d'une encre posée SUR l'encre du dessous perd,
       * avant comme après cette tranche, la frange d'antialiasing du dessus
       * (954 px ≤ 50/255 sans aucune gomme, mesuré sur le build d'avant — constat
       * hors A40) ; il est NOTÉ, pas jugé. */
      const dV = await doc(page)
      const dessous2 = dV.calques[dV.calques.findIndex((c) => c.id === fus) - 1]
      await E(page, (id) => window.__encre.layerHooks.onActivate(id), dessous2.id)
      await choisirOutil(page, 'technique')
      await touche(page, '4')
      await tracer(page, cdp, [400, 330, 880, 330])
      const vert = (await doc(page)).traits.filter((t) => !t.gomme && t.calque === dessous2.id).reduce((m, t) => Math.max(m, t.order), -Infinity)
      const avant2 = await capture(page, cdp)
      const f2 = await fusionner(page, fus)
      const apres2 = await capture(page, cdp)
      const e2 = ecart(avant2, apres2)
      const d2 = await doc(page)
      const bande2 = d2.traits.find((t) => t.gomme)
      const s2a = sondes(avant2)
      const s2 = sondes(apres2)
      j.note(`B6 · écart global de la re-fusion (non jugé, frange d'antialiasing hors A40) : ${fmt(e2)}`)
      j.cas('B6 · RE-FUSION sur un calque encré : sondes intactes, plancher recalé au-dessus de l’encre d’accueil',
        'bleu · bleu · orange · plancher > encre du dessous',
        { fusionne: f2, avant: s2a, apres: s2, plancher: bande2?.plancher ?? null, encreDessousMax: vert },
        f2 && sondesAttendues(s2a) && sondesAttendues(s2) && bande2 !== undefined && bande2.plancher !== null && bande2.plancher > vert)
      await touche(page, 'Meta+z')
      const annule2 = await capture(page, cdp)
      j.cas('B7 · ⌘Z de la re-fusion', `≤ ${TOL}/255`, fmt(ecart(avant2, annule2)), strict(ecart(avant2, annule2)))

      j.cas('A · aucune erreur de page', 0, erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION P — ARRANGER à travers un plancher (garde A40, P1) ═════
   * Après la fusion, le calque porte (ordres croissants) : la barre bleue du
   * haut B1 (sous la gomme), la barre du bas B2, l'orange O, la gomme G (plancher
   * = l'ordre de O). La sélection d'UN trait se fait par un TAP de l'outil de
   * sélection sur un point où il est seul (`selectAt`) — un lasso couperait
   * l'orange qui croise les deux barres. */
  {
    const { page, cdp, fermer, erreurs } = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: W, h: H })
    // Le filet des ères d'`appliquerOrdres` parle quand il sert : il doit se TAIRE
    // ici (démontré inatteignable par Arranger à une bande).
    const filet = []
    page.on('console', (m) => { if (/changé d'ère/.test(m.text())) filet.push(m.text()) })
    try {
      await frame(page, 4)
      const { bas, haut } = await scene(page, cdp)
      await fusionner(page, haut)
      /** Le croisement de B2 et de l'orange : orange tant que O est dessus. */
      const P_CROIX = [520, 470]
      const toast = () => E(page, () => {
        const t = document.getElementById('toast')
        return t !== null && t.classList.contains('visible') ? t.textContent : ''
      })
      const etatDoc = async () => {
        const d = await doc(page)
        return { ordres: d.traits.filter((t) => t.calque === bas).map((t) => [t.id, t.order]), bande: d.traits.find((t) => t.gomme) }
      }
      /** Sélectionne le trait seul sous (x, y) par un TAP, puis joue le raccourci. */
      const arranger = async ([x, y], touche_) => {
        await choisirOutil(page, 'selection')
        await geste(cdp, [[x, y, 0.5], [x, y, 0.5]], { type: 'pen' })
        await frame(page, 3)
        const sel = (await etat(page)).selection
        await E(page, () => { document.getElementById('toast')?.classList.remove('visible') })
        await touche(page, touche_)
        const t = await toast()
        await touche(page, 'Escape')
        await choisirOutil(page, 'technique')
        return { sel, toast: t }
      }
      const pBleu = (cap) => nature(pixel(cap, P_BLEU))
      const pMors = (cap) => nature(pixel(cap, P_MORSURE))
      const pCroix = (cap) => nature(pixel(cap, P_CROIX))

      const ref = await capture(page, cdp)
      const d0 = await etatDoc()
      j.cas('prémisse P · après fusion : bleu sous la gomme, orange mordu, orange DESSUS au croisement du bas',
        'bleu · bleu · orange', { bleu: pBleu(ref), morsure: pMors(ref), croix: pCroix(ref), bande: d0.bande },
        pBleu(ref) === 'bleu' && pMors(ref) === 'bleu' && pCroix(ref) === 'orange' && d0.bande?.plancher !== null)

      /* P1c — « Avancer » B1 : il ne quitte pas son ère (témoin). */
      const c1 = await arranger([700, 330], 'Meta+BracketRight')
      const cC = await capture(page, cdp)
      const dC = await etatDoc()
      const eC = ecart(ref, cC)
      j.cas('P1c · « Avancer » une barre du dessous DANS son ère : ordre changé, plancher inchangé, dessin identique',
        `≤ ${TOL}/255 · plancher ${d0.bande?.plancher}`,
        { selection: c1.sel, ordres: dC.ordres, plancher: dC.bande?.plancher, ecart: fmt(eC) },
        c1.sel === 1 && JSON.stringify(dC.ordres) !== JSON.stringify(d0.ordres) && dC.bande?.plancher === d0.bande?.plancher && strict(eC))
      await touche(page, 'Meta+z')

      /* P1a — « Premier plan » B2 : représentable, le plancher est recalé. */
      const avantA = await capture(page, cdp)
      const a1 = await arranger([700, 470], 'Meta+Shift+BracketRight')
      const apresA = await capture(page, cdp)
      const dA = await etatDoc()
      const ordreO = dA.ordres.find(([id]) => id === d0.ordres[2][0])?.[1]
      j.cas('P1a · « Premier plan » de la barre du bas : elle passe SUR l’orange, l’orange RESTE gommé (plancher recalé sur lui)',
        'croix bleue · morsure bleue · bleu intact · plancher = order de O',
        { selection: a1.sel, croix: pCroix(apresA), morsure: pMors(apresA), bleu: pBleu(apresA), plancher: dA.bande?.plancher, ordreO, toast: a1.toast },
        a1.sel === 1 && pCroix(apresA) === 'bleu' && pMors(apresA) === 'bleu' && pBleu(apresA) === 'bleu' && dA.bande?.plancher === ordreO)
      await touche(page, 'Meta+z')
      const zA = await capture(page, cdp)
      const dZ = await etatDoc()
      j.cas('P1a · ⌘Z : dessin, ordres ET plancher d’avant', `≤ ${TOL}/255 · plancher ${d0.bande?.plancher}`,
        { ecart: fmt(ecart(avantA, zA)), plancher: dZ.bande?.plancher }, strict(ecart(avantA, zA)) && dZ.bande?.plancher === d0.bande?.plancher)
      await touche(page, 'Meta+Shift+z')
      const yA = await capture(page, cdp)
      const dY = await etatDoc()
      j.cas('P1a · ⇧⌘Z : le dessin et le plancher recalé reviennent', `≤ ${TOL}/255 · plancher ${dA.bande?.plancher}`,
        { ecart: fmt(ecart(apresA, yA)), plancher: dY.bande?.plancher }, strict(ecart(apresA, yA)) && dY.bande?.plancher === dA.bande?.plancher)
      await touche(page, 'Meta+z')

      /* P1b — « Arrière-plan » de l'orange : non représentable, refus nommé. */
      const avantB = await capture(page, cdp)
      const b1 = await arranger([520, 420], 'Meta+Shift+BracketLeft')
      const apresB = await capture(page, cdp)
      const dB = await etatDoc()
      const eB = ecart(avantB, apresB)
      j.cas('P1b · « Arrière-plan » de l’orange : REFUSÉ et nommé — ordres, plancher et dessin inchangés',
        `toast « refusé … gommes » · ≤ ${TOL}/255 · ordres d’avant`,
        { selection: b1.sel, toast: b1.toast, ecart: fmt(eB), morsure: pMors(apresB), ordres: dB.ordres },
        b1.sel === 1 && /refusé/.test(b1.toast) && /gomme/.test(b1.toast) && strict(eB) &&
          JSON.stringify(dB.ordres) === JSON.stringify(d0.ordres) && dB.bande?.plancher === d0.bande?.plancher)
      j.cas('P · le filet des ères (trait immobile qui change d’ère) ne s’est jamais déclenché', 0, filet, filet.length === 0)
      j.cas('P · aucune erreur de page', 0, erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION F — le coût des tuiles à planchers (garde A40, P2) ═════
   * `gommesEnTete` est appelé SUR LA SONDE (`__encre.tiles`, méthode privée au
   * typage seulement) avec une tuile synthétique : les 60 000 traits du semis,
   * une bande tous les 97, et 0 → 50 planchers posés DIRECTEMENT dans le tableau
   * du calque (page jetable : `?seed=` coupe la persistance). Médianes de 9
   * passages entrelacés ; et la suite (ids, profondeurs) comparée à la triple
   * boucle de référence « ère, passage, trait » écrite ici. */
  {
    const { page, fermer, erreurs } = await ouvrir({ base: URL_TESTE, query: '?seed=60000', w: W, h: H })
    try {
      await frame(page, 4)
      const r = await E(page, () => {
        const X = window.__encre
        const S = X.strokes
        const n = S.length
        const T = X.tiles
        if (typeof T.gommesEnTete !== 'function' || typeof X.layers.planchersDe !== 'function') return { absent: true }
        for (let i = 0; i < n; i += 97) S[i].erase = true
        const pl = X.layers.planchersDe(0)
        const ERES = [0, 1, 5, 20, 50]
        const sous = (q, c) => { let lo = 0, hi = q.length; while (lo < hi) { const m = (lo + hi) >> 1; if (q[m] <= c) lo = m + 1; else hi = m } return lo }
        const poser = (e) => {
          pl.length = 0
          for (let k = 1; k <= e; k++) pl.push(Math.floor((k * n) / (e + 1)))
          // Les bandes prennent pour plancher celui de leur ère (variété des ères).
          for (let i = 0; i < n; i += 97) {
            const kk = sous(pl, S[i].order)
            if (kk > 0 && i % 2 === 0) S[i].plancher = pl[kk - 1]
            else delete S[i].plancher
          }
        }
        const job = () => ({ ids: Array.from({ length: n }, (_, i) => i), prof: null, etat: null })
        const refEre = (s) => sous(pl, s.erase ? (s.plancher ?? 0) : s.order)
        // LA RÉFÉRENCE : la triple boucle d'avant la cure, pour une seule plage.
        const reference = () => {
          const ids = []
          const prof = []
          const nE = pl.length + 1
          let r0 = 0
          for (let e = 0; e < nE; e++) for (let pass = 0; pass < 3; pass++) {
            r0 = 0
            for (let i = 0; i < n; i++) {
              const s = S[i]
              if (i > 0 && s.order !== S[i - 1].order) r0++
              if ((s.erase ? 0 : s.alphaLocked ? 2 : 1) !== pass) continue
              if (refEre(s) !== e) continue
              ids.push(i)
              prof.push(65534 - r0)
            }
          }
          return { ids, prof }
        }
        const egal = {}
        for (const e of [5, 20]) {
          poser(e)
          const jb = job()
          T.gommesEnTete(jb)
          const ref = reference()
          egal[e] = jb.ids.length === ref.ids.length && jb.ids.every((v, i) => v === ref.ids[i] && jb.prof[i] === ref.prof[i])
        }
        const temps = Object.fromEntries(ERES.map((e) => [e, []]))
        for (let rep = 0; rep < 9; rep++) {
          for (const e of ERES) {
            poser(e)
            const jb = job()
            const t0 = performance.now()
            T.gommesEnTete(jb)
            temps[e].push(performance.now() - t0)
          }
        }
        const med = (a) => { const b = [...a].sort((x, y) => x - y); return +b[b.length >> 1].toFixed(2) }
        pl.length = 0
        return { n, egal, ms: Object.fromEntries(ERES.map((e) => [e, med(temps[e])])) }
      })
      if (r.absent) {
        j.cas('F · la sonde expose `tiles.gommesEnTete` et `layers.planchersDe`', 'présentes', r, false)
      } else {
        j.cas('F1 · tri par ère : la suite (ids, profondeurs) est celle de la triple boucle de référence', '5 et 20 ères identiques',
          r.egal, r.egal[5] === true && r.egal[20] === true)
        j.cas('F2 · coût `gommesEnTete` à 60 000 traits : 20 ères ≤ 1,5 × sans ère', `ms par ère ${JSON.stringify(r.ms)}`,
          { n: r.n, ms: r.ms, ratio20: +(r.ms[20] / r.ms[0]).toFixed(2), ratio50: +(r.ms[50] / r.ms[0]).toFixed(2) },
          r.ms[20] <= 1.5 * r.ms[0])
      }
      j.cas('F · aucune erreur de page', 0, erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION B — la vue dense : le champ lointain (tuiles) ═════ */
  {
    const { page, cdp, fermer, erreurs } = await ouvrir({ base: URL_TESTE, query: '?seed=100000', w: W, h: H })
    try {
      await frame(page, 4)
      const { haut } = await scene(page, cdp, { taille: 60, gomme: 60 })
      const loin = async () => {
        await E(page, () => { const c = window.__encre.camera; c.zoom = c.tzoom = 0.2; c.dirty = true })
        await frame(page, 30)
        await page.waitForTimeout(600)
        await frame(page, 30)
        const far = await E(page, () => window.__encre.state().farMode)
        const cap = await capture(page, cdp, { x: 560, y: 340, width: 160, height: 120 })
        await E(page, () => { const c = window.__encre.camera; c.zoom = c.tzoom = 1; c.dirty = true })
        await frame(page, 10)
        return { far, cap }
      }
      const av = await loin()
      const fus = await fusionner(page, haut)
      const ap = await loin()
      const eF = ecart(av.cap, ap.cap)
      j.cas('C1 · CHAMP LOINTAIN (tuiles, ×0,2) : la fusion ne change pas le dessin', 'farMode · au lissage près',
        { farMode: [av.far, ap.far], fusionne: fus, ecart: fmt(eF) }, av.far && ap.far && fus && auLissage(eF))
      j.cas('C · aucune erreur de page', 0, erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION C — `?legacy=1` (gomme pixel inerte) ═════ */
  {
    const { page, cdp, fermer, erreurs } = await ouvrir({ base: URL_TESTE, query: '?seed=1&legacy=1', w: W, h: H })
    try {
      await frame(page, 4)
      const { haut } = await scene(page, cdp)
      const av = await capture(page, cdp)
      const fus = await fusionner(page, haut)
      const ap = await capture(page, cdp)
      const eL = ecart(av, ap)
      j.cas('D1 · ?legacy=1 : la fusion ne change pas le dessin', 'au lissage près', { fusionne: fus, ecart: fmt(eL) }, fus && auLissage(eL))
      j.cas('D · aucune erreur de page', 0, erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════ SESSION D — ?seed=100000 identique au BIT au témoin ═════ */
  if (URL_TEMOIN === null) {
    j.nonJoue('E1 · ?seed=100000 identique au bit au build d’avant', 'ENCRE_URL_TEMOIN absent — servir le build d’avant à part et le passer')
  } else {
    const poses = [{ x: 0, y: 0, zoom: 1 }, { x: 0, y: 0, zoom: 0.2 }, { x: 1500, y: -900, zoom: 6 }]
    const prendre = async (url) => {
      const { page, cdp, fermer } = await ouvrir({ base: url, query: '?seed=100000', w: W, h: H })
      try {
        await frame(page, 4)
        const out = []
        for (const p of poses) {
          await E(page, (q) => { const c = window.__encre.camera; c.x = c.tx = q.x; c.y = c.ty = q.y; c.zoom = c.tzoom = q.zoom; c.dirty = true }, p)
          await frame(page, 30)
          await page.waitForTimeout(800)
          await frame(page, 30)
          out.push(await capture(page, cdp, { x: 100, y: 60, width: 1080, height: 700 }))
        }
        return out
      } finally {
        await fermer()
      }
    }
    const t = await prendre(URL_TESTE)
    const r = await prendre(URL_TEMOIN)
    const ecarts = t.map((c, i) => ecart(r[i], c))
    j.cas('E1 · ?seed=100000 identique AU BIT au build d’avant (×1, ×0,2 champ lointain, ×6)', 'max 0/255 aux trois poses',
      ecarts.map(fmt), ecarts.every((e) => e.max === 0))
  }
})
