/**
 * banc:a99-etage-dense — A99 : un étage DENSE vu depuis lui-même n'est jamais un
 * écran vide (constat A99, `docs/zoom-profond.md` § 6.5 bis).
 *
 * La scène : un bloc d'aplats VERTS (#00b400, 1,4 unité au pas de 1,6, 60 colonnes)
 * autour de (3 800, 0) dans le nœud de la caméra, zoom local 1,164 — à la RACINE
 * (le CONTRÔLE), dans un étage (×5·10⁹), dans un étage d'étage. On lit l'ÉCRAN
 * (capture de la page, frames pilotées), jamais une structure de rendu (n°48).
 *
 *  P.  PRÉMISSE : 3 400 aplats, sous `MAX_MOUNTED` — `farMode` faux, le bloc vert
 *      est là (fraction verte F₀ dans son rectangle).
 *  Q.  FRANCHIR EN POSANT : +200 aplats par lots de 50, une frame par lot —
 *      `farMode` vrai ; à CHACUNE des 30 frames qui suivent, la fraction verte du
 *      rectangle des 3 400 premiers reste ≥ 0,8 F₀ (aucun trou à la bascule), et
 *      600 ms réelles plus tard elle est à ±25 % de F₀.
 *  Z.  FRANCHIR EN DÉZOOMANT : zoomé ×12 (une PARTIE du bloc dans la vue, sous le
 *      plafond), puis des crans ×0,8 jusqu'à voir tout le bloc — à chaque cran la
 *      fraction verte du rectangle attendu (∩ fenêtre) reste ≥ 0,5, ET après le
 *      dernier cran, la cuisson finie (800 ms réelles) : pendant les crans, la
 *      grille change de niveau à chaque fois, ne couvre jamais, et les chunks
 *      restent montrés (A56) — c'est au repos que l'écran vide se voit.
 *  CP. L'INSTRUMENT : l'oracle de Q appliqué à un rectangle de PAPIER (à côté du
 *      bloc) doit tomber — le vert ne se lit que là où est l'encre.
 *  CONTRÔLE : la même scène à la RACINE — vert au NU (les tuiles racine savent la
 *      porter). C'est lui qui étalonne les seuils : rouge à la racine, l'oracle
 *      est faux, pas le moteur.
 *  R1. LES ANCÊTRES (étage 1) — un lavis BLEU de la racine sous l'étage dense.
 *      ⌛ TOUS ROUGES CONNUS en a2-1 (dette A99-ancetres, levée en a2-2) : la vue
 *      dense d'un étage n'affiche pas encore ses ancêtres ;
 *      Le lavis seul se lit HORS du bloc (le jour entre deux aplats fait 0,23 px) :
 *      - COUVRANT, plus ancien : le vert sur le bloc, le bleu partout autour ;
 *      - TRAVERSANT, plus RÉCENT : à droite de son bord, le bleu COUVRE les
 *        aplats ; à gauche, vert et papier ;
 *      - TRAVERSANT, plus ANCIEN : à droite du bord, vert sur bleu — ⌛ LIMITE
 *        NOMMÉE de a2 (« bord de lavis ancien dessus », dette A99-lavis, levée
 *        en a2b).
 *
 *  CP racineSeule (garde a2-1, m2) : les tuiles ne servent que la racine (l'avant-
 *      a2) — Q et Z de l'étage 1 doivent tomber.
 *  PH. UNE PHOTO D'ÉTAGE (garde a2-1, B1) reste visible en vue dense d'étage — sa
 *      maille n'est retirée que si la tuile du nœud servi la porte (jamais en étage).
 *  PH-ordre (garde a2-1 v2, B1′) : un trait VERT plus RÉCENT posé SUR la photo reste
 *      visible en vue dense d'étage — la photo reste dans son champ, à sa
 *      profondeur (l'intérim (b) : la tuile d'étage ne couvre pas une vue que coupe
 *      une photo qu'elle ne porte pas). CP « horsChamp » : l'état v2 refusé (photo
 *      rangée au-dessus des tuiles) — le vert disparaît sous la photo.
 *  PH-froid (garde a2-1 v3, B1″) : la même scène REOUVERTE (aller-retour .encre :
 *      rien n'est monté) — le vert reste visible sur la photo : une photo de la
 *      chaîne dans la vue relève le plafond (CAPTURE_ETAGE_MAX), toute l'encre
 *      monte dans les champs. CP « plafondPhoto » (la v3) : l'encre froide n'est que
 *      dans la tuile, SOUS la photo. Et, DÉCLARÉE (pas jugée), la frame p95 d'un pan
 *      dans une vue d'étage montée près de 4 × MAX_MOUNTED : le prix de l'intérim.
 *  EX. L'EXPORT d'une vue d'étage dense (garde a2-1, B2) : par le chemin NON dense —
 *      l'encre, la photo d'étage ET le lavis ancêtre sont dans le fichier ; CP
 *      `captureTuiles` (l'avant-B2 : un fichier partiel) ; au-delà du plafond de
 *      capture (14 000), le REFUS NOMMÉ, jamais un fichier.
 *
 * `A99_MODE=composite` : un calque neuf à 70 % ; `A99_MODE=legacy` : `?legacy=1`.
 * Jamais 5173 ni 4180.
 */
import { frame, jouer, ouvrir } from './harnais.mjs'
import { png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE)) {
  console.error('banc:a99-etage-dense — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const W = 1280
const H = 800
const MODE = process.env.A99_MODE ?? 'direct'
const query = '?seed=1' + (MODE === 'legacy' ? '&legacy=1' : '')
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const Z0 = 1.164
/** La fenêtre de mesure : hors barre haute et hors barre latérale. */
const FEN = { x0: 200, y0: 120, x1: 1080, y1: 690 }

/** Le bloc : `n` aplats, ligne par ligne, 60 par ligne, à partir de `k0`. */
const poserBloc = (page, k0, n) => page.evaluate(([k0, n]) => {
  let ok = 0
  for (let k = k0; k < k0 + n; k++) {
    const x = (k % 60) * 1.6 - 48
    const y = Math.floor(k / 60) * 1.6 - 48
    if (window.__encre.poserAplat({ anneaux: [x, y, x + 1.4, y, x + 1.4, y + 1.4, x, y + 1.4], couleur: '#00b400', ici: true }).ok) ok++
  }
  return ok
}, [k0, n])

/** Le rectangle ÉCRAN des lignes [0, lignes) du bloc, au zoom local `z` (caméra
 * centrée sur (3 800, 0) du nœud — le centre de la vue). */
const rectBloc = (z, lignes) => ({
  x0: W / 2 + (-48) * z, x1: W / 2 + (-48 + 60 * 1.6) * z,
  y0: H / 2 + (-48) * z, y1: H / 2 + (-48 + lignes * 1.6) * z,
})

/** Capture de l'ÉCRAN, puis les fractions vert / bleu / papier d'un rectangle
 * (∩ FEN), échantillonné tous les 2 px. */
async function lire(page, rect) {
  const r = { x0: Math.max(FEN.x0, Math.ceil(rect.x0) + 2), y0: Math.max(FEN.y0, Math.ceil(rect.y0) + 2), x1: Math.min(FEN.x1, Math.floor(rect.x1) - 2), y1: Math.min(FEN.y1, Math.floor(rect.y1) - 2) }
  if (r.x1 <= r.x0 || r.y1 <= r.y0) return { vert: 0, bleu: 0, papier: 0, n: 0, r }
  const png = await page.screenshot({ type: 'png', clip: { x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0 } })
  return page.evaluate(async ([src, w, h, r]) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + src
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const ctx = cv.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, w, h)
    const d = ctx.getImageData(0, 0, w, h).data
    let n = 0
    let vert = 0
    let bleu = 0
    let papier = 0
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const i = (y * w + x) * 4
        const R = d[i]
        const G = d[i + 1]
        const B = d[i + 2]
        n++
        if (G - R > 60 && G - B > 40) vert++
        else if (B - R > 60 && B - G > 60) bleu++
        else if (R + G + B > 600 && Math.abs(R - B) < 25) papier++
      }
    }
    return { vert: vert / n, bleu: bleu / n, papier: papier / n, n, r }
  }, [png.toString('base64'), r.x1 - r.x0, r.y1 - r.y0, r])
}

const etat = (page) => page.evaluate(() => {
  const E = window.__encre
  const e = E.etageCam()
  return { node: e.node, etage: e.etage, far: E.voisinsMontes().farMode }
})

/** Ouvre la page, le calque du mode, et pose la caméra à la PROFONDEUR voulue,
 * centrée sur (3 800, 0) du nœud, zoom local 1,164. Rend l'origine du nœud 1. */
async function preparer(prof) {
  const s = await ouvrir({ base: URL_TESTE, w: W, h: H, query })
  const p = s.page
  await frame(p, 6)
  if (MODE === 'composite') {
    await p.evaluate(() => {
      const E = window.__encre
      E.layerHooks.onAdd()
      E.layers.setOpacity(E.layers.activeId, 0.7)
    })
    await frame(p, 4)
  }
  let o1 = null
  if (prof === 0) {
    await p.evaluate((z) => window.__encre.teleporter(0, 3800, 0, z), Z0)
  } else {
    await p.evaluate(() => window.__encre.teleporter(0, 3456.789, 123.25, 5e9))
    await frame(p, 10)
    o1 = await p.evaluate(() => { const c = window.__encre.camera; const t = c.table.get(c.node); return { nd: c.node, ox: t.ox, oy: t.oy } })
    if (prof === 2) {
      await p.evaluate((n) => window.__encre.teleporter(n, 1234.567, 89.5, 5e9), o1.nd)
      await frame(p, 10)
    }
    const nd = await p.evaluate(() => window.__encre.camera.node)
    await p.evaluate(([n, z]) => window.__encre.teleporter(n, 3800, 0, z), [nd, Z0])
  }
  await frame(p, 10)
  return { ...s, o1 }
}

await jouer(`banc:a99-etage-dense — un étage dense vu depuis lui-même n'est jamais vide (${MODE})`, async (j) => {
  // ── P, Q, Z : contrôle racine, étage 1, étage 2 ─────────────────────────────
  for (const [prof, cpRacine] of [[0, false], [1, false], [2, false], [1, true]]) {
    const nom = (prof === 0 ? 'CONTRÔLE racine' : `étage ${prof}`) + (cpRacine ? ' (sous la CP « racineSeule »)' : '')
    const s = await preparer(prof)
    try {
      const p = s.page
      if (cpRacine) await p.evaluate(() => window.__encre.a99Sabotage({ racineSeule: true }))
      const n0 = await poserBloc(p, 0, 3400)
      for (let i = 0; i < 20; i++) await frame(p, 2)
      await dodo(600)
      await frame(p, 6)
      const e0 = await etat(p)
      const R56 = rectBloc(Z0, 56) // les 56 lignes pleines des 3 400 premiers
      const F0 = await lire(p, R56)
      j.cas(`prémisse · P · ${nom} : 3 400 aplats sous le plafond, le bloc vert est là`,
        `étage ${prof} · farMode faux · vert ≥ 0,5`, { n0, e0, F0: F0.vert.toFixed(3) },
        n0 === 3400 && e0.etage === prof && e0.far === false && F0.vert >= 0.5)
      // Q — franchir en posant, une frame par lot
      let n1 = 0
      for (let l = 0; l < 4; l++) {
        n1 += await poserBloc(p, 3400 + l * 50, 50)
        await frame(p, 1)
      }
      const fr = []
      let farQ = false
      for (let i = 0; i < 30; i++) {
        await frame(p, 1)
        const m = await lire(p, R56)
        fr.push(Math.round(m.vert * 1000) / 1000)
        if (i === 0) farQ = (await etat(p)).far
      }
      await dodo(600)
      await frame(p, 6)
      const Ff = await lire(p, R56)
      const eQ = await etat(p)
      const min = Math.min(...fr)
      j.cas(`prémisse · Q · ${nom} : +200 aplats → farMode vrai`, 'farMode vrai', { n1, farQ, eQ }, n1 === 200 && eQ.far === true)
      j.cas(`${cpRacine ? 'CP · ' : ''}Q · ${nom} : le franchissement EN POSANT ne fait aucun trou (30 frames ≥ 0,8 F₀) et la fin est à ±25 % de F₀`,
        `min ≥ ${(0.8 * F0.vert).toFixed(3)} · fin ∈ [${(0.75 * F0.vert).toFixed(3)}, ${(1.25 * F0.vert).toFixed(3)}]`,
        { F0: F0.vert.toFixed(3), min, fin: Ff.vert.toFixed(3), frames: fr.join(' ') },
        min >= 0.8 * F0.vert && Ff.vert >= 0.75 * F0.vert && Ff.vert <= 1.25 * F0.vert, cpRacine ? { contrePreuve: true } : undefined)
      // Z — zoomé ×12 (vue partielle, sous le plafond), puis des crans ×0,8
      await p.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 12))
      for (let i = 0; i < 20; i++) await frame(p, 2)
      await dodo(600)
      await frame(p, 6)
      const eZ0 = await etat(p)
      let z = await p.evaluate(() => { const c = window.__encre.camera; c.poserVue(c.node); return c.vueZoom })
      const crans = []
      let farVu = false
      for (let c = 0; c < 12 && z > Z0 * 1.05; c++) {
        await p.evaluate(() => window.__encre.camera.zoomAtDirect(640, 400, 0.8))
        await frame(p, 3)
        z = await p.evaluate(() => { const c = window.__encre.camera; c.poserVue(c.node); return c.vueZoom })
        const m = await lire(p, rectBloc(z, 60))
        const ee = await etat(p)
        farVu ||= ee.far
        crans.push({ z: Math.round(z * 100) / 100, vert: Math.round(m.vert * 1000) / 1000, far: ee.far, etage: ee.etage })
      }
      await dodo(800)
      await frame(p, 6)
      const zFin = await lire(p, rectBloc(z, 60))
      j.cas(`prémisse · Z · ${nom} : vue partielle hors farMode au départ, farMode atteint en dézoomant, même étage`,
        'farMode faux puis vrai · étage constant', { eZ0, farVu, etages: [...new Set(crans.map((c) => c.etage))] },
        eZ0.far === false && farVu && crans.every((c) => c.etage === prof))
      j.cas(`${cpRacine ? 'CP · ' : ''}Z · ${nom} : à CHAQUE cran du dézoom, et au repos après le dernier, le rectangle du bloc reste vert (≥ 0,5)`,
        'tous les crans ≥ 0,5 · repos ≥ 0,5', `${crans.map((c) => `×${c.z}${c.far ? '·far' : ''} ${c.vert}`).join(' · ')} · REPOS ${zFin.vert.toFixed(3)}`,
        crans.length > 0 && crans.every((c) => c.vert >= 0.5) && zFin.vert >= 0.5, cpRacine ? { contrePreuve: true } : undefined)
      if (prof === 0) {
        // CP — l'instrument : un rectangle de PAPIER, à droite du bloc
        const Rp = rectBloc(z, 60)
        const papier = await lire(p, { x0: Rp.x1 + 60, x1: Rp.x1 + 60 + (Rp.x1 - Rp.x0), y0: Rp.y0, y1: Rp.y1 })
        j.cas('CP · l’oracle « vert ≥ 0,8 F₀ » sur un rectangle de PAPIER à côté du bloc doit tomber',
          `vert ≥ ${(0.8 * F0.vert).toFixed(3)}`, { vert: papier.vert.toFixed(3), papier: papier.papier.toFixed(3), r: papier.r }, papier.vert >= 0.8 * F0.vert, { contrePreuve: true })
      }
    } finally {
      if (cpRacine) await s.page.evaluate(() => window.__encre.a99Sabotage({})).catch(() => {})
      await s.fermer()
    }
  }

  // ── R1 : les ancêtres sous l'étage dense (étage 1) ──────────────────────────
  // Le lavis est un aplat de la RACINE, origine posée au point du nœud (3 820, 0)
  // ou (3 800, 0) et `drawZoom` = 2³² : ses sommets sont PETITS en unités de
  // dessin (le bord exact, sans l'erreur f32 d'A98).
  const lavis = (page, o1, bordX, couvrant) => page.evaluate(([o, bx, couvrant]) => {
    const ox = o.ox + bx * 2 ** -32
    const oy = o.oy
    const a = couvrant ? [-5000, -5000, 5000, -5000, 5000, 5000, -5000, 5000] : [0, -5000, 10000, -5000, 10000, 5000, 0, 5000]
    return window.__encre.poserAplat({ anneaux: a, ox, oy, drawZoom: 2 ** 32, couleur: '#3050ff' })
  }, [o1, bordX, couvrant])
  const BORD = W / 2 + 20 * Z0 // x écran du bord (nœud 3 820)
  for (const cas of ['couvrant-ancien', 'traversant-recent', 'traversant-ancien']) {
    const s = await preparer(1)
    try {
      const p = s.page
      const ancien = cas !== 'traversant-recent'
      const couvrant = cas === 'couvrant-ancien'
      let rl = null
      if (ancien) rl = await lavis(p, s.o1, couvrant ? 0 : 20, couvrant)
      const n = await poserBloc(p, 0, 3600)
      if (!ancien) rl = await lavis(p, s.o1, 20, false)
      for (let i = 0; i < 20; i++) await frame(p, 2)
      await dodo(800)
      await frame(p, 6)
      const e = await etat(p)
      const R = rectBloc(Z0, 60)
      // DANS le bloc, de part et d'autre du bord ; HORS du bloc (dessous), idem — le
      // lavis seul se lit hors du bloc (le jour entre deux aplats fait 0,23 px)
      const blocG = await lire(p, { ...R, x1: BORD - 4 })
      const blocD = await lire(p, { ...R, x0: BORD + 4 })
      const horsG = await lire(p, { x0: 500, x1: BORD - 4, y0: R.y1 + 24, y1: R.y1 + 104 })
      const horsD = await lire(p, { x0: BORD + 4, x1: 800, y0: R.y1 + 24, y1: R.y1 + 104 })
      const f = (m) => ({ vert: +m.vert.toFixed(3), bleu: +m.bleu.toFixed(3), papier: +m.papier.toFixed(3) })
      const mesure = { lavis: rl, n, e, blocG: f(blocG), blocD: f(blocD), horsG: f(horsG), horsD: f(horsD) }
      const prem = rl?.ok === true && n === 3600 && e.etage === 1 && e.far === true
      j.cas(`prémisse · R1 ${cas} : lavis racine posé, étage 1 dense (farMode)`, 'lavis ok · 3 600 · farMode', { rl, n, e }, prem)
      if (cas === 'couvrant-ancien') {
        // entre les aplats : le BLEU du lavis, pas le papier ; sur les aplats : le vert
        j.cas('R1 · lavis COUVRANT plus ancien : sous l’étage dense — le vert sur le bloc, le bleu partout hors du bloc',
          'bloc : vert ≥ 0,5 · hors bloc : bleu ≥ 0,8 des deux côtés', mesure,
          prem && blocG.vert >= 0.5 && blocD.vert >= 0.5 && horsG.bleu >= 0.8 && horsD.bleu >= 0.8,
          { dette: 'A99-ancetres' })
      } else if (cas === 'traversant-recent') {
        // à droite du bord, le lavis RÉCENT couvre les aplats ; à gauche, vert et papier
        j.cas('R1 · lavis TRAVERSANT plus récent : à droite de son bord il couvre les aplats, à gauche le vert et le papier',
          'bloc droit : bleu ≥ 0,9 · bloc gauche : vert ≥ 0,5 · hors droit : bleu ≥ 0,8 · hors gauche : papier ≥ 0,8', mesure,
          prem && blocD.bleu >= 0.9 && blocG.vert >= 0.5 && horsD.bleu >= 0.8 && horsG.papier >= 0.8,
          { dette: 'A99-ancetres' })
      } else {
        // la vérité : à droite, vert sur bleu ; la LIMITE NOMMÉE de a2 la contredit
        j.cas('R1 · lavis TRAVERSANT plus ancien : à droite de son bord, le vert SUR le bleu (⌛ limite nommée de a2 : « bord de lavis ancien dessus »)',
          'bloc droit : vert ≥ 0,5 · bloc gauche : vert ≥ 0,5 · hors droit : bleu ≥ 0,8 · hors gauche : papier ≥ 0,8', mesure,
          prem && blocD.vert >= 0.5 && blocG.vert >= 0.5 && horsD.bleu >= 0.8 && horsG.papier >= 0.8,
          { dette: 'A99-lavis' })
      }
    } finally {
      await s.fermer()
    }
  }

  // ── PH, EX : la photo d'étage et l'export d'une vue d'étage dense ───────────
  const ROUGE = png(64, 64, () => [230, 30, 30, 255], { alpha: false })
  const b64 = (buf) => Buffer.from(buf).toString('base64')
  /** Une photo ROUGE de 100 px posée DANS l'étage, à gauche du bloc (écran 280-380 × 350-450). */
  const poserPhoto = async (page) => {
    const r = await page.evaluate(([b]) => window.__encre.images.importer(b, 'rouge.png', 'image/png'), [b64(ROUGE)])
    if (!r.ok) return { ok: false, raison: r.raison }
    const sc = 100 / 64
    return page.evaluate((o) => window.__encre.poserImage(o), { img: r.img, m: [sc, 0, -360, 0, sc, -50, 0, 0, 1], ici: true })
  }
  const RPH = { x0: 280, y0: 350, x1: 380, y1: 450 }
  /** Fraction ROUGE (photo) d'un rectangle, à l'écran. */
  async function rouge(page, rect) {
    const png2 = await page.screenshot({ type: 'png', clip: { x: rect.x0 + 4, y: rect.y0 + 4, width: rect.x1 - rect.x0 - 8, height: rect.y1 - rect.y0 - 8 } })
    return page.evaluate(async ([src]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + src
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const d = ctx.getImageData(0, 0, img.width, img.height).data
      let n = 0
      let k = 0
      for (let i = 0; i < d.length; i += 8) { n++; if (d[i] - d[i + 1] > 100 && d[i] - d[i + 2] > 100) k++ }
      return k / n
    }, [png2.toString('base64')])
  }
  // PH — la photo d'étage reste visible en vue dense d'étage ; CP « imagesEtage »
  for (const cpPH of [false, true]) {
    const s = await preparer(1)
    try {
      const p = s.page
      if (cpPH) await p.evaluate(() => window.__encre.a99Sabotage({ imagesEtage: true }))
      const ph = await poserPhoto(p)
      for (let i = 0; i < 10; i++) await frame(p, 2)
      await dodo(400)
      const avant = await rouge(p, RPH)
      const n = await poserBloc(p, 0, 3600)
      for (let i = 0; i < 20; i++) await frame(p, 2)
      await dodo(800)
      await frame(p, 6)
      const e = await etat(p)
      const apres = await rouge(p, RPH)
      const papierPH = await rouge(p, { x0: RPH.x0, y0: RPH.y0 + 160, x1: RPH.x1, y1: RPH.y1 + 160 })
      const tag = cpPH ? ' (sous la CP « imagesEtage »)' : ''
      // (B1″) une photo de la chaîne dans la vue relève le plafond : `farMode` n'est
      // vrai que sous les contre-preuves qui rendent l'état d'avant
      j.cas(`prémisse · PH${tag} : photo posée dans l’étage 1 et visible, puis 3 600 aplats (au-delà de MAX_MOUNTED)`,
        `pose ok · rouge ≥ 0,8 avant · farMode ${cpPH ? 'vrai' : 'faux (plafond relevé)'}`, { ph, avant: avant.toFixed(3), n, e },
        ph.ok === true && avant >= 0.8 && n === 3600 && e.etage === 1 && e.far === cpPH)
      if (!cpPH) {
        j.cas('PH · la photo d’étage reste VISIBLE en vue dense d’étage (sa maille n’est pas retirée)',
          'rouge ≥ 0,8', { apres: apres.toFixed(3) }, apres >= 0.8)
        j.cas('CP · PH : l’oracle « rouge ≥ 0,8 » sur un rectangle SANS photo doit tomber',
          'rouge ≥ 0,8', { rouge: papierPH.toFixed(3) }, papierPH >= 0.8, { contrePreuve: true })
      } else {
        j.cas('CP · PH : la maille retirée en vue couverte (l’avant-B1) — l’oracle « photo visible » doit tomber',
          'rouge ≥ 0,8', { apres: apres.toFixed(3) }, apres >= 0.8, { contrePreuve: true })
      }
    } finally {
      if (cpPH) await s.page.evaluate(() => window.__encre.a99Sabotage({})).catch(() => {})
      await s.fermer()
    }
  }
  // PH-ordre — un trait vert PLUS RÉCENT sur la photo reste visible ; CP « horsChamp » (l'état v2)
  const RVERT = { x0: 300, y0: 370, x1: 360, y1: 430 } // au milieu de la photo (280-380 × 350-450)
  for (const cpHC of [false, true]) {
    const s = await preparer(1)
    try {
      const p = s.page
      if (cpHC) await p.evaluate(() => window.__encre.a99Sabotage({ horsChamp: true }))
      const ph = await poserPhoto(p)
      // le trait VERT, PLUS RÉCENT que la photo, posé dessus (dessin px = écran px)
      const tv = await p.evaluate(() => window.__encre.poserAplat({ anneaux: [-340, -30, -280, -30, -280, 30, -340, 30], couleur: '#00b400', ici: true }))
      const n = await poserBloc(p, 0, 3600)
      for (let i = 0; i < 20; i++) await frame(p, 2)
      await dodo(800)
      await frame(p, 6)
      const e = await etat(p)
      const v = await lire(p, RVERT)
      const autour = await rouge(p, { x0: 282, y0: 432, x1: 378, y1: 448 })
      const tag = cpHC ? ' (sous la CP « horsChamp »)' : ''
      j.cas(`prémisse · PH-ordre${tag} : photo d’étage, un trait vert plus récent dessus, 3 600 aplats`,
        `pose ok · trait ok · 3 600 · farMode ${cpHC ? 'vrai' : 'faux (plafond relevé)'}`, { ph, tv, n, e }, ph.ok === true && tv.ok === true && n === 3600 && e.far === cpHC)
      const oracle = v.vert >= 0.8
      if (!cpHC) {
        j.cas('PH-ordre · le trait VERT plus récent reste visible SUR la photo en vue dense d’étage (la photo reste à sa profondeur)',
          'vert ≥ 0,8 sur la photo', { vert: v.vert.toFixed(3), rougeAutour: autour.toFixed(3) }, oracle)
      } else {
        j.cas('CP · PH-ordre : la photo rangée au-dessus des tuiles (l’état v2) — le vert passe sous la photo, l’oracle doit tomber',
          'vert ≥ 0,8 sur la photo', { vert: v.vert.toFixed(3), rougeAutour: autour.toFixed(3) }, oracle, { contrePreuve: true })
      }
    } finally {
      if (cpHC) await s.page.evaluate(() => window.__encre.a99Sabotage({})).catch(() => {})
      await s.fermer()
    }
  }
  // PH-froid — la scène rouverte (rien de monté) ; CP « plafondPhoto » (la v3)
  for (const cpPF of [false, true]) {
    const s = await preparer(1)
    try {
      const p = s.page
      const ph = await poserPhoto(p)
      const tv = await p.evaluate(() => window.__encre.poserAplat({ anneaux: [-340, -30, -280, -30, -280, 30, -340, 30], couleur: '#00b400', ici: true }))
      const n = await poserBloc(p, 0, 3600)
      await frame(p, 6)
      // L'ALLER-RETOUR .encre : nœuds, `nd`, photos et calques voyagent, RIEN n'est monté
      const b64e = await p.evaluate(async () => { await window.__encre.encreExporter(false); return window.__encre.encreOctets() })
      const imp = await p.evaluate(async (b) => (await window.__encre.encreImporter(b)).ok === true, b64e)
      await frame(p, 6)
      const nd = await p.evaluate(() => {
        const S = window.__encre.strokes.filter((x) => !x.deleted && x.color === '#00b400')
        return S.length > 0 ? (S[0].nd ?? 0) : -1
      })
      if (cpPF) await p.evaluate(() => window.__encre.a99Sabotage({ plafondPhoto: true }))
      await p.evaluate(([n, z]) => window.__encre.teleporter(n, 3800, 0, z), [nd, Z0])
      for (let i = 0; i < 30; i++) await frame(p, 2)
      await dodo(1000)
      await frame(p, 6)
      const e = await etat(p)
      const v = await lire(p, RVERT)
      const r = await rouge(p, { x0: 282, y0: 432, x1: 378, y1: 448 })
      const tag = cpPF ? ' (sous la CP « plafondPhoto »)' : ''
      j.cas(`prémisse · PH-froid${tag} : photo, trait vert plus récent, 3 600 aplats, document ROUVERT (.encre), caméra dans l’étage`,
        'poses ok · import ok · étage 1', { ph, tv, n, imp, nd, e }, ph.ok === true && tv.ok === true && n === 3600 && imp && nd > 0 && e.etage === 1)
      if (!cpPF) {
        j.cas('PH-froid · rouverte, la vue d’étage dense avec une photo monte TOUTE son encre : le vert plus récent reste SUR la photo',
          'vert ≥ 0,8 sur la photo · photo visible autour', { vert: v.vert.toFixed(3), rougeAutour: r.toFixed(3), far: e.far }, v.vert >= 0.8 && r >= 0.8)
      } else {
        j.cas('CP · PH-froid : la photo ne relève pas le plafond (la v3) — l’encre froide n’est que dans la tuile, sous la photo : l’oracle doit tomber',
          'vert ≥ 0,8 sur la photo · photo visible autour', { vert: v.vert.toFixed(3), rougeAutour: r.toFixed(3), far: e.far }, v.vert >= 0.8 && r >= 0.8, { contrePreuve: true })
      }
    } finally {
      if (cpPF) await s.page.evaluate(() => window.__encre.a99Sabotage({})).catch(() => {})
      await s.fermer()
    }
  }
  // DÉCLARÉ — le prix de l'intérim sur la machine : la frame p95 d'un pan dans une
  // vue d'étage montée près de 4 × MAX_MOUNTED (photo + 13 900 aplats, tout monté)
  {
    const s = await preparer(1)
    try {
      const p = s.page
      const ph = await poserPhoto(p)
      const n = await poserBloc(p, 0, 13900)
      for (let i = 0; i < 60; i++) await frame(p, 2)
      await dodo(1500)
      const e = await etat(p)
      const dts = await p.evaluate(async () => {
        const E = window.__encre
        const t = []
        let prev = await new Promise((ok) => requestAnimationFrame(ok))
        for (let i = 0; i < 60; i++) {
          E.camera.panDirect(i % 2 ? 6 : -6, 0)
          const now = await new Promise((ok) => requestAnimationFrame(ok))
          t.push(now - prev)
          prev = now
        }
        return t
      })
      dts.sort((a, b) => a - b)
      const p95 = dts[Math.floor(dts.length * 0.95)]
      j.note(`⚑ DÉCLARÉ · PH-prix · pan de 60 frames, vue d’étage avec photo et ${n} aplats montés (farMode ${e.far}) : frame p50 ${dts[30].toFixed(1)} ms · p95 ${p95.toFixed(1)} ms · max ${dts[dts.length - 1].toFixed(1)} ms (headless, photo ${ph.ok ? 'posée' : 'REFUSÉE'})`)
    } finally {
      await s.fermer()
    }
  }
  // EX — l'export d'une vue d'étage dense : encre + photo + lavis, ou le refus nommé
  const exporter = (page) => page.evaluate(async () => {
    const E = window.__encre
    const b = await E.exporterPhotos({ cadre: 'vue', taille: 1, format: 'png', fond: true, qualite: 0.92, telecharger: false })
    if (!b.ok) return { ok: false, refus: b.refus ?? b.message ?? JSON.stringify(b).slice(0, 200) }
    const zone = (r, f) => {
      let n = 0
      let k = 0
      for (let y = r.y0 + 4; y < r.y1 - 4; y += 2) for (let x = r.x0 + 4; x < r.x1 - 4; x += 2) { n++; if (f(E.exportPixel(x, y))) k++ }
      return k / n
    }
    const bloc = { x0: 590, y0: 350, x1: 690, y1: 450 }
    // le LAVIS se lit HORS du bloc : entre deux aplats (1,4 au pas de 1,6) le jour
    // fait 0,23 px — aucun pixel n'y est du lavis seul
    const hors = { x0: 500, y0: 480, x1: 800, y1: 560 }
    return {
      ok: true,
      vert: zone(bloc, (p) => p[1] - p[0] > 60 && p[1] - p[2] > 40),
      bleuHors: zone(hors, (p) => p[2] - p[0] > 60 && p[2] - p[1] > 60),
      rouge: zone({ x0: 280, y0: 350, x1: 380, y1: 450 }, (p) => p[0] - p[1] > 100 && p[0] - p[2] > 100),
    }
  })
  for (const cp of [false, true]) {
    if (cp && MODE === 'legacy') {
      // (B1″) une photo dans la vue relève le plafond : l'écran n'est pas dense, ses
      // meshes legacy sont montés — et la capture par les tuiles les GARDE (sa première
      // passe tourne avant la cuisson, dette A59/A56 (d)) : le fichier partiel de
      // l'avant-B2 n'est pas atteignable dans CETTE scène en legacy
      j.note('CP · EX « captureTuiles » : sans objet en legacy (la scène à photo n’est pas dense à l’écran ; les meshes montés restent dans la capture)')
      continue
    }
    const s = await preparer(1)
    try {
      const p = s.page
      const rl = await lavis(p, s.o1, 0, true)
      const ph = await poserPhoto(p)
      const n = await poserBloc(p, 0, 3600)
      for (let i = 0; i < 20; i++) await frame(p, 2)
      await dodo(800)
      await frame(p, 6)
      const e = await etat(p)
      if (cp) await p.evaluate(() => window.__encre.a99Sabotage({ captureTuiles: true }))
      let x
      try {
        x = await exporter(p)
      } finally {
        if (cp) await p.evaluate(() => window.__encre.a99Sabotage({}))
      }
      const tag = cp ? ' (sous la CP « captureTuiles »)' : ''
      j.cas(`prémisse · EX${tag} : lavis racine, photo d’étage, 3 600 aplats dans l’étage`,
        'lavis · photo · 3 600 · étage 1', { rl, ph, n, e }, rl.ok === true && ph.ok === true && n === 3600 && e.etage === 1)
      // (garde a2-1 v2, ii) chaque terme nommé : sous la CP, on lit LEQUEL tombe
      const termes = { fichier: x.ok === true, encre: x.vert >= 0.5, lavis: x.bleuHors >= 0.8, photo: x.rouge >= 0.8 }
      x.termes = termes
      const oracle = termes.fichier && termes.encre && termes.lavis && termes.photo
      if (!cp) {
        j.cas('EX · l’export PNG d’une vue d’étage dense contient l’encre (vert), le lavis ANCÊTRE (bleu, hors du bloc) et la photo d’étage (rouge)',
          'vert ≥ 0,5 · bleu hors bloc ≥ 0,8 · rouge ≥ 0,8', x, oracle)
      } else {
        j.cas('CP · EX : la capture d’étage par les TUILES (l’avant-B2) — l’oracle doit tomber (fichier partiel)',
          'vert ≥ 0,5 · bleu hors bloc ≥ 0,8 · rouge ≥ 0,8', x, oracle, { contrePreuve: true })
      }
    } finally {
      await s.fermer()
    }
  }
  // EX — au-delà du plafond de capture : le REFUS NOMMÉ, jamais un fichier
  {
    const s = await preparer(1)
    try {
      const p = s.page
      const n = await poserBloc(p, 0, 14100)
      for (let i = 0; i < 20; i++) await frame(p, 2)
      await dodo(600)
      const e = await etat(p)
      const x = await exporter(p)
      j.cas('prémisse · EX refus : 14 100 aplats dans l’étage, dans la vue (au-delà du plafond de capture 14 000)', '14 100 · farMode', { n, e }, n === 14100 && e.far === true)
      j.cas('EX · au-delà du plafond de capture, l’export d’une vue d’étage est REFUSÉ, nommé — aucun fichier',
        'refus « vue d’étage très dense »', x, x.ok === false && /vue d.étage très dense/.test(String(x.refus)))
    } finally {
      await s.fermer()
    }
  }
})
