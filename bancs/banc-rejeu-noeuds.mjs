/**
 * BANC DU REJEU AUX CHAMPS DE NŒUD (A116-0).
 *
 * LE SUSPECT : `rejeuMonter` range chaque trait dans `stack.fieldFor(s.layerId,
 * s.nd)`, mais `stack.rejeuDebut` ne troque que le champ RACINE de chaque calque
 * contre un champ neuf ; les champs de NŒUD (`chunksParNoeud`) sont seulement
 * ÉTEINTS. Un trait tracé au-delà de la bascule de nœud (nd ≠ 0) serait donc
 * remonté dans le champ de nœud VIVANT, caché — absent de la vidéo — et, sans garde
 * `has()`, inséré une SECONDE fois dans ce champ, qui revient après le rejeu.
 *
 * TROIS QUESTIONS, sur un document VIDE (aucun semis : l'étendue du rejeu est
 * celle des deux traits du nœud, sinon ils y seraient sous-pixel) où l'on trace,
 * au nœud 1, un pinceau OPAQUE et un surligneur TRANSLUCIDE qui le croise :
 *  (a) PRÉSENCE DANS LA VIDÉO — l'image que le rejeu capture (lue par
 *      `gl.readPixels` dans le ticker, APRÈS le rendu, comme la capture du rejeu)
 *      pendant la queue : encre sombre ET orange comptées ;
 *  (b) LA TOILE AVANT / APRÈS le rejeu, au pixel (croisement, pinceau seul,
 *      surligneur seul) — un doublon translucide se verrait au surligneur ;
 *  (c) LE CHAMP DE NŒUD VIVANT : nombre de créneaux (`slots`) avant / après, et
 *      l'entrée de chaque trait.
 * TÉMOIN DE L'INSTRUMENT : la même scène tracée à la RACINE (nd 0), où le rejeu
 * marche — (a) doit y compter l'encre, sinon (a) ne prouve rien.
 * CONTRE-PREUVE : `stack.sabotageRejeuNoeudsVivants` (le troc d'avant, champ
 * racine seul) — (c) doit y retomber (géométrie cuite deux fois).
 * (e) rejeu ANNULÉ en cours et (f) deux rejeux d'affilée : la map de travail
 * revient, le champ de nœud du rejeu est détruit, les indices cuits restent.
 * ROUGE CONNU : (a) au nœud, tant que l'étendue du rejeu mêle les unités des
 * nœuds (A116-0b) ; le correctif de cette tranche seul ne suffit pas à l'image.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT node bancs/banc-rejeu-noeuds.mjs
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, reglerTaille } from './pilote.mjs'

const XG = 640
const Y_AXE = 400

const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/** Zoom ×`f` vers un point d'écran, puis attente de la bascule d'étage (cf. `banc:ordre-champs`). */
async function zoomer(page, x, y, f) {
  await page.evaluate(([a, b, ff]) => {
    const c = window.__encre.camera
    c.stopGlide()
    c.zoomAtDirect(a, b, ff)
  }, [x, y, f])
  await dodo(page, 250)
  for (let i = 0; i < 30; i++) {
    const e = await page.evaluate(() => window.__encre.etageCam())
    if (e.zoomLocal < 2 ** 32 && e.zoomLocal >= 2 ** -4) break
    await frame(page, 4)
  }
}

/** L'outil, lissage nul (les points rangés sont les points envoyés — cf. `banc:ordre-champs`). */
async function outil(page, nom) {
  await choisirOutil(page, nom)
  const lu = await page.evaluate(() => {
    const T = window.__encre.tools
    T.setFacet('streamline', 0)
    return T.brushParams().streamline
  })
  if (lu !== 0) throw new Error(`lissage de « ${nom} » : ${lu} au lieu de 0`)
}

async function touche(page, k) {
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 2)
}

/** Couleur moyenne [r, g, b] d'un carré d'écran 8 × 8. */
async function couleur(page, x, y) {
  const buf = await page.screenshot({ type: 'png', clip: { x, y, width: 8, height: 8 } })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + b64
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.width
    cv.height = img.height
    const ctx = cv.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data
    const m = [0, 0, 0]
    for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) m[c] += d[i + c]
    return m.map((v) => Math.round(v / (d.length / 4)))
  }, buf.toString('base64'))
}
const ecart = (u, v) => Math.max(...u.map((x, c) => Math.abs(x - v[c])))

/** Le champ du nœud `nd` du calque actif, tel qu'il VIT (jamais créé ici). */
const lireChamp = (page, nd) => page.evaluate((n) => {
  const X = window.__encre
  const f = X.stack.champExistant(X.layers.activeId, n)
  if (f === null) return null
  let slots = 0
  let indices = 0
  for (const l of f.entries.values()) for (const e of l) if (!e.dead) { slots += e.slots.size; indices += e.chunk.usedIdx }
  const v = X.strokes.filter((s) => !s.deleted && !s.erase)
  return { slots, indices, entrees: v.map((s) => (f.byStroke.get(s.id) ? 1 : 0)) }
}, nd)

/**
 * La scène : document vide, caméra à l'origine, ×1 ; `profond` → ×5·10⁹ (nœud 1).
 * Un pinceau sombre horizontal, puis un surligneur orange vertical qui le croise.
 */
async function scene(page, cdp, profond) {
  await page.evaluate(() => {
    const c = window.__encre.camera
    c.stopGlide()
    c.zoomAtDirect(640, 400, 1 / c.tzoom)
    c.x = 0
    c.y = 0
    c.tx = 0
    c.ty = 0
  })
  await dodo(page, 250)
  if (profond) {
    for (let k = 0; k < 4; k++) await zoomer(page, XG, Y_AXE, 100)
    await zoomer(page, XG, Y_AXE, 50)
  }
  await outil(page, 'pinceau')
  await touche(page, '1')
  await reglerTaille(page, 30)
  await geste(cdp, segment(200, Y_AXE, 1100, Y_AXE, 45, 0.9), { type: 'pen' })
  await dodo(page, 300)
  await outil(page, 'surligneur')
  await touche(page, '5')
  await reglerTaille(page, 30)
  await geste(cdp, segment(XG, 150, XG, 650, 30, 0.9), { type: 'pen' })
  await dodo(page, 600)
  return page.evaluate(() => {
    const X = window.__encre
    return {
      node: X.etageCam().node,
      traits: X.strokes.filter((s) => !s.deleted && !s.erase).map((s) => ({ nd: s.nd ?? 0, alpha: s.alpha })),
    }
  })
}

/** Les trois sondes de la toile : croisement, pinceau seul, surligneur seul. */
const sondes = async (page) => [await couleur(page, XG - 4, Y_AXE - 4), await couleur(page, 1000, Y_AXE - 4), await couleur(page, XG - 4, 250)]

/**
 * LE REJEU, et ce qu'il CAPTURE : un relevé `gl.readPixels` posé dans le ticker
 * après le rendu (priorité sous `UTILITY`), relu pendant la QUEUE (tout est
 * remonté, l'image finale est tenue). Compte des pixels d'encre sombre et des
 * pixels orange.
 */
async function rejouer(page, nd) {
  await page.evaluate((n) => {
    const X = window.__encre
    const gl = X.app.renderer.gl
    X.__releveRejeu = null
    const vivant = X.stack.champExistant(X.layers.activeId, n)
    const releve = () => {
      const p = X.rejeuProgres()
      if (p === null || !p.actif || p.traits < p.total) return
      const w = gl.drawingBufferWidth
      const h = gl.drawingBufferHeight
      const px = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
      let sombre = 0
      let orange = 0
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i], g = px[i + 1], b = px[i + 2]
        if (r < 90 && g < 90 && b < 90) sombre++
        else if (r > 180 && r - b > 60 && g > 110) orange++
      }
      // Le champ du nœud OÙ LE REJEU A REMONTÉ ses traits (A116-0) : un champ
      // NEUF (pas le vivant), dans la scène, allumé, qui les porte tous les deux.
      const f = X.stack.champExistant(X.layers.activeId, n)
      let slots = 0
      if (f !== null) for (const l of f.entries.values()) for (const e of l) if (!e.dead) slots += e.slots.size
      const champ = f === null ? null : { neuf: f !== vivant, slots, allume: f.layer.visible, dansLaScene: f.layer.parent !== null }
      X.__releveRejeu = { sombre, orange, w, h, champ }
      X.app.ticker.remove(releve)
    }
    X.app.ticker.add(releve, undefined, -100)
  }, nd)
  const dem = await page.evaluate(() => window.__encre.rejouer(2, false))
  // Le bilan de CE rejeu : on attend qu'il ne soit plus actif (`rejeuBilan` garde
  // celui du rejeu précédent tant que celui-ci tourne).
  let bilan = null
  for (let i = 0; i < 120 && bilan === null; i++) {
    await dodo(page, 250)
    bilan = await page.evaluate(() => {
      if (window.__encre.rejeuProgres()?.actif === true) return null
      const b = window.__encre.rejeuBilan()
      return b === null ? null : { ok: b.ok, images: b.images, traits: b.traits, refus: b.refus ?? null }
    })
  }
  await dodo(page, 400)
  const releve = await page.evaluate(() => window.__encre.__releveRejeu)
  return { demarre: dem?.ok ?? dem, bilan, releve }
}

await jouer('banc:rejeu-noeuds — A116-0, le rejeu et les champs de NŒUD', async (j) => {
  for (const [profond, sabotage] of [[false, false], [true, false], [true, true]]) {
    const nom = sabotage ? 'NŒUD 1 · SABOTAGE' : profond ? 'NŒUD 1' : 'RACINE (témoin)'
    const { page, cdp, fermer } = await ouvrir({ query: '' })
    try {
      if (sabotage) await page.evaluate(() => { window.__encre.stack.sabotageRejeuNoeudsVivants = true })
      const vide = await page.evaluate(() => window.__encre.strokes.length)
      const sc = await scene(page, cdp, profond)
      const nd = profond ? 1 : 0
      j.cas(`prémisse · ${nom} · document vide, deux traits tracés au nœud ${nd}`,
        `0 trait au départ · caméra au nœud ${nd} · 2 traits nd ${nd}, le second translucide`,
        { vide, ...sc },
        vide === 0 && sc.node === nd && sc.traits.length === 2 && sc.traits.every((t) => t.nd === nd) && sc.traits[0].alpha === 1 && sc.traits[1].alpha < 1)
      const avant = await sondes(page)
      const champAvant = await lireChamp(page, nd)
      const rj = await rejouer(page, nd)
      const apres = await sondes(page)
      const champApres = await lireChamp(page, nd)
      j.cas(`${nom} · le rejeu se lance et se clôt`, 'démarré · bilan ok · ≥ 1 image', { demarre: rj.demarre, bilan: rj.bilan },
        rj.demarre === true && rj.bilan !== null && rj.bilan.ok === true && rj.bilan.images > 0)
      if (profond) {
        const c = rj.releve?.champ ?? null
        j.cas(`${nom} · (a′) pendant la queue, les traits du nœud 1 sont dans un champ de nœud DU REJEU (neuf, dans la scène, allumé)`,
          'champ neuf ≠ vivant · 2 créneaux · allumé · dans la scène', c,
          c !== null && c.neuf && c.slots === 2 && c.allume && c.dansLaScene, sabotage ? { contrePreuve: true } : {})
      }
      const presents = rj.releve !== null && rj.releve.sombre >= 200 && rj.releve.orange >= 200
      // Au NŒUD, la présence exige AUSSI l'étendue du rejeu en unités de racine
      // (`bboxEncreVisible` unit des bornes de nœuds différents) : A116-0b.
      if (!sabotage) {
        j.cas(`${nom} · (a) les deux traits sont DANS la vidéo (image capturée pendant la queue)`,
          '≥ 200 px d’encre sombre ET ≥ 200 px orange', rj.releve, presents, profond ? { dette: 'A116-0b' } : {})
      }
      const ecarts = avant.map((c, i) => ecart(c, apres[i]))
      j.cas(`${nom} · (b) la toile après le rejeu est celle d’avant (croisement, pinceau seul, surligneur seul)`,
        '≤ 2 par canal aux trois sondes', { avant, apres, ecarts }, ecarts.every((e) => e <= 2))
      j.cas(`${nom} · (c) le champ VIVANT du nœud ${nd} n’a pas grossi`,
        'même nombre de créneaux ET d’indices cuits · chaque trait y a son entrée', { avant: champAvant, apres: champApres },
        champAvant !== null && champApres !== null && champApres.slots === champAvant.slots && champApres.indices === champAvant.indices &&
          champApres.entrees.every((e) => e === 1),
        sabotage ? { contrePreuve: true } : {})
      if (sabotage) continue
      if (profond) {
        // (e) REJEU ANNULÉ EN COURS (Échap / Annuler passent par le même
        // `interrompre`) : la map de TRAVAIL est rendue (le champ vivant du nœud,
        // au même objet), le champ de nœud du rejeu DÉTRUIT, la toile intacte.
        const ann = await page.evaluate(async (n) => {
          const X = window.__encre
          const vivant = X.stack.champExistant(X.layers.activeId, n)
          // 6 s pour 2 traits : le premier est remonté à 3 s (le champ de nœud du
          // rejeu naît alors), le second à 6 s — on annule entre les deux.
          X.rejouer(6, false)
          await new Promise((r) => setTimeout(r, 4000))
          const pendant = X.stack.champExistant(X.layers.activeId, n)
          const p = X.rejeuProgres()
          X.rejeuAnnuler()
          await new Promise((r) => setTimeout(r, 300))
          const apres = X.stack.champExistant(X.layers.activeId, n)
          return {
            enCours: p?.actif === true && p.traits === 1,
            pendantNeuf: pendant !== null && pendant !== vivant,
            rendu: apres === vivant,
            rejeuDetruit: pendant !== null && pendant !== vivant ? pendant.entries.size === 0 && pendant.layer.parent === null : null,
            actifApres: X.rejeuProgres()?.actif ?? null,
          }
        }, nd)
        await dodo(page, 300)
        const champAnn = await lireChamp(page, nd)
        const sondesAnn = await sondes(page)
        const ecAnn = avant.map((c, i) => ecart(c, sondesAnn[i]))
        j.cas(`${nom} · (e) rejeu ANNULÉ en cours : map de travail rendue, champ de nœud du rejeu détruit, toile et champ vivant intacts`,
          'annulé en cours · champ du rejeu neuf puis détruit · champ vivant rendu (même objet) · indices identiques · toile ≤ 2',
          { ...ann, champ: champAnn, ecarts: ecAnn },
          ann.enCours && ann.pendantNeuf && ann.rendu && ann.rejeuDetruit === true && ann.actifApres === false &&
            champAnn !== null && champAnn.indices === champAvant.indices && champAnn.slots === champAvant.slots && ecAnn.every((e) => e <= 2))
        // (f) DEUX REJEUX D'AFFILÉE : le champ vivant ne grossit à aucun des deux.
        const r1 = await rejouer(page, nd)
        const c1 = await lireChamp(page, nd)
        const r2 = await rejouer(page, nd)
        const c2 = await lireChamp(page, nd)
        j.cas(`${nom} · (f) deux rejeux d’affilée : indices cuits du champ vivant STABLES`,
          'deux rejeux clos · indices = avant aux deux', { avant: champAvant.indices, apres1: c1?.indices, apres2: c2?.indices, bilans: [r1.bilan?.ok, r2.bilan?.ok] },
          r1.bilan?.ok === true && r2.bilan?.ok === true && c1?.indices === champAvant.indices && c2?.indices === champAvant.indices)
      }
      // (d) LA CONSÉQUENCE VISIBLE d'une géométrie cuite deux fois : ⌘Z retire le
      // surligneur (son créneau COURANT) — une copie orpheline resterait dessinée.
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('Meta+z')
      await frame(page, 3)
      const tot = await couleur(page, XG - 4, 250)
      await dodo(page, 1000)
      const tard = await couleur(page, XG - 4, 250)
      const papier = await page.evaluate(() => {
        const n = window.__encre.stack.background.color
        const v = typeof n === 'string' ? parseInt(n.slice(1), 16) : n
        return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
      })
      j.cas(`${nom} · (d) ⌘Z après le rejeu retire le surligneur : plus d’orange (3 frames, puis 1 s)`,
        'surligneur seul ≈ papier (≤ 6)', { papier, tot, tard }, ecart(tot, papier) <= 6 && ecart(tard, papier) <= 6)
    } finally {
      await fermer()
    }
  }
})
