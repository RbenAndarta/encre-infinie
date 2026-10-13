/**
 * BANC DES GESTES AUTOUR DU TRAIT DOUX (moteur de brosses, tranche D1) — ce qui
 * ne devait PAS casser en aval (brief D1, point 6), joué au vrai Chrome, par de
 * vrais gestes (CDP, stylet), lu au TAMPON PRÉSENTÉ.
 *
 *  (P) PERSISTANCE : un Aérographe posé survit au RECHARGEMENT (IndexedDB) et à
 *      l'aller-retour `.encre`, AU PIXEL — et le trait relu porte sa dureté.
 *  (U) ANNULER → BLANC → RÉTABLIR identique au pixel (leçon n°41).
 *  (G) GOMME : une bande de gomme pixel plus récente PERCE le trait doux plus
 *      ancien (papier sous la bande, encre intacte à côté) ; un trait doux plus
 *      récent que la bande passe PAR-DESSUS (la gomme ne mord que le plus ancien).
 *  (F) ORDRE DU FLUX : un surligneur plus récent se mélange PAR-DESSUS le trait
 *      doux (pixel = over(surligneur, pixel doux) à 2/255), et un trait doux plus
 *      récent PAR-DESSUS un surligneur — les coupures du flux (`coupesFlux`) :
 *      un surligneur ANCIEN, puis un trait doux, puis un surligneur RÉCENT qui
 *      aurait rejoint le chunk de l'ancien sans coupure — l'ancien passerait
 *      alors PAR-DESSUS le trait doux. Le pixel du croisement ancien × doux ne
 *      doit pas bouger quand le récent arrive (et le mauvais ordre, calculé,
 *      doit en différer : sinon le cas ne verrait rien).
 *  (S) SÉLECTION : ⌘A puis glisser à l'outil Transformation déplace le trait
 *      doux au pixel (l'encre suit la boîte), ⌘Z le ramène au pixel.
 *  (R) ROTATION (barre, « 45° ») : le trait doux TOURNE et se re-rend en
 *      couverture (pas en ruban) ; huit quarts de tour le ramènent à 2/255, et
 *      huit ⌘Z au pixel.
 *  (T) CHAMP LOINTAIN : en vue DENSE dézoomée (tuiles), le trait doux reste
 *      VISIBLE (masse perçue, leçon n°14) — jamais un trou.
 *  (E) EXPORT PNG : le pixel exporté = le pixel de l'écran (même shader, cible
 *      mesurée = celle de l'export, leçon n°137), à 2/255.
 *
 *  (C) COUVERTURE ILLISIBLE : un `.encre` dont le trait porte `couverture: null`,
 *      `{}` ou une dureté de 2 s'importe SANS exception ; le champ est retiré et
 *      NOMMÉ (avertissement d'import), le trait se lit comme un RUBAN.
 *  (X) LE DRAPEAU EXPÉRIMENTAL : sans lui, seize tuiles et pas d'Aérographe ; la
 *      case des Préférences l'ajoute à chaud et survit au rechargement ;
 *      `?labo=1` l'active sans l'écrire. Un trait doux déjà posé s'affiche
 *      TOUJOURS, drapeau ou non (le `.encre` du (P) est relu SANS drapeau).
 *  (Y) SYMÉTRIE : la réplique du trait doux VIF (miroir exact), puis la réplique
 *      posée à sa place, sans double.
 *  (D) CALQUE SUPPRIMÉ en plein trait doux (façade) : aucune exception, et le
 *      trait doux suivant naît et s'affiche.
 *  (F4) ORDRES FRACTIONNAIRES (le contrat admet des multiples de 1/1024) : un
 *      surligneur plus récent d'`order` 0,25 au-dessus d'un trait doux d'`order`
 *      0 (fichier `.encre` réécrit) passe PAR-DESSUS, comme avec des ordres
 *      entiers — le mesh doux est posé à un DEMI-CRÉNEAU au-dessus de son order.
 *  (F3) ARRANGER : « Reculer » un trait doux au-dessus de trois surligneurs — la
 *      coupure du flux suit son nouvel `order` : les deux surligneurs plus
 *      anciens restent SOUS lui, le troisième passe dessus.
 *  (G) et les découpeurs lisent le PROFIL ENTIER : gomme destructive (au
 *      relâché, jamais moins effacé que l'aperçu), lame et ciseaux (le trait doux
 *      est épargné et c'est dit, rien ne change au pixel), lasso partiel (pris
 *      entier, rabat compté).
 *
 * L'Aérographe se choisit à la bibliothèque : les pages qui le tracent portent
 * `labo=1` (cf. (X)) `BANC_SEUL=P,G2,K` ne joue que ces sections.
 *
 * CONTRE-PREUVES : un rechargement comparé à une scène d'un pixel décalée ; un
 * « par-dessus » calculé dans le mauvais ordre doit tomber.
 *
 *     ENCRE_URL=http://localhost:5231/ npm run banc:couverture-geste
 */

import { gunzipSync, gzipSync } from 'node:zlib'
import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, cliquerBarreSelection } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
/** `BANC_SEUL=P,K` : ne jouer que ces sections (itération, diagnostic). */
const SEUL = process.env.BANC_SEUL?.split(',') ?? null
const joue = (k) => SEUL === null || SEUL.includes(k)
const W = 1200
const H = 800
const R = { x: 200, y: 180, w: 800, h: 460 }

async function capturer(page, r = R) {
  // En base64 et non `Array.from` : 1,5 Mo d'octets deviennent 2 Mo de texte au
  // lieu d'un tableau JSON de ~8 Mo — sous une machine chargée (mémoire paginée),
  // le transfert d'un tel tableau par CDP calait le banc des minutes.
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
const attendre = async (page, ms) => {
  await page.waitForTimeout(ms)
  await frame(page, 3)
}
/** Converge : trois captures identiques de suite (montage, fondus, recuisson). */
async function stable(page, r = R) {
  let prec = null
  for (let k = 0; k < 40; k++) {
    await attendre(page, 120)
    const c = await capturer(page, r)
    if (prec !== null && differents(c, prec, 0, r) === 0) return c
    prec = c
  }
  return prec
}
/** Ordonnée de la ligne du geste `douxParGeste` à l'abscisse `x` (le centre du trait, au lissage près). */
const yDoux = (x0, y0, x1, y1, x) => {
  const t = (x - x0) / (x1 - x0)
  return Math.round(y0 + (y1 - y0) * t + 40 * Math.sin(t * Math.PI * 2))
}
/** Une pastille de la palette (le surligneur doit porter une AUTRE couleur que le
 * trait doux : deux « over » de même couleur commutent, l'ordre ne se verrait pas). */
async function choisirPastille(page, index) {
  const ouverte = () => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
  for (let i = 0; i < 3 && !(await ouverte()); i++) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(150)
  }
  const info = await page.evaluate((k) => {
    let bs = [...document.querySelectorAll('#palette .pastilles button')]
    if (bs.length === 0) bs = [...document.querySelectorAll('.pastilles button')]
    const b = bs[k]
    if (!b) return null
    const r = b.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, index)
  if (info === null) throw new Error(`pastille ${index} absente`)
  await page.mouse.click(info.x, info.y)
  await page.waitForTimeout(100)
  for (let i = 0; i < 3 && (await ouverte()); i++) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(150)
  }
}
const douxParGeste = (x0, y0, x1, y1) => {
  const pts = []
  for (let i = 0; i <= 60; i++) {
    const t = i / 60
    pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + 40 * Math.sin(t * Math.PI * 2), 0.6])
  }
  return pts
}

await jouer('BANC DES GESTES AUTOUR DU TRAIT DOUX (D1)', async (j) => {
  /* ─────────────── (P) persistance : rechargement et .encre ─────────────── */
  if (joue('P')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?labo=1', w: W, h: H })
    try {
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => window.__encre.tools.setDurete(0.3))
      await geste(cdp, douxParGeste(300, 400, 900, 420), { type: 'pen' })
      const avant = await stable(page)
      const pose = await page.evaluate(() => window.__encre.pose())
      const ecrit = await page.evaluate(() => window.__encre.flushEcritures())
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      const apres = await stable(page)
      const relu = await page.evaluate(() => {
        const s = window.__encre.strokes.filter((t) => !t.deleted)
        return { n: s.length, couverture: s[0]?.brush.couverture ?? null, mesh: s[0]?.mesh?.constructor?.name ?? null }
      })
      const poseApres = await page.evaluate(() => window.__encre.pose())
      j.cas('(P) rechargement : le trait doux revient, avec sa dureté', '1 trait, durete 0,3, MaillageCouverture',
        { relu, ecrit: typeof ecrit }, relu.n === 1 && relu.couverture?.durete === 0.3 && relu.mesh === 'MaillageCouverture')
      const d = differents(avant, apres)
      j.cas('(P) rechargement : identique au pixel', '0 px', { px: d, poseAvant: [pose.x, pose.y, pose.zoom], poseApres: [poseApres.x, poseApres.y, poseApres.zoom] }, d === 0)
      j.cas('(P) contre-preuve : décalée d’un pixel', '0 px', differents(avant, apres, 1), differents(avant, apres, 1) === 0, { contrePreuve: true })

      // .encre : écrit, puis relu dans un document vierge, à la même pose.
      const ex = await page.evaluate(() => window.__encre.encreExporter(false))
      const b64 = await page.evaluate(() => window.__encre.encreOctets())
      const B = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
      try {
        const imp = await B.page.evaluate((b) => window.__encre.encreImporter(b), b64)
        await B.page.evaluate((p) => window.__encre.teleporter(0, p.x, p.y, p.zoom), poseApres)
        const relueEncre = await stable(B.page)
        const s = await B.page.evaluate(() => window.__encre.strokes.filter((t) => !t.deleted).map((t) => t.brush.couverture ?? null))
        const d2 = differents(apres, relueEncre)
        j.cas('(P) aller-retour .encre : identique au pixel, dureté relue', '0 px, [{durete:0.3}]', { px: d2, couverture: s, export: ex?.ok, import: imp?.ok }, d2 === 0 && s.length === 1 && s[0]?.durete === 0.3)
        // Cette page n'a PAS le drapeau expérimental : le trait doux s'y affiche quand même.
        const tuiles = await B.page.evaluate(() => [...document.querySelectorAll('#brosses .grille button')].map((b) => b.title))
        j.cas('(X) sans le drapeau, un trait doux déjà posé s’affiche (le .encre relu ci-dessus), et la bibliothèque n’a pas l’Aérographe',
          'identique au pixel, 16 tuiles sans Aérographe', { px: d2, tuiles: tuiles.length, aero: tuiles.includes('Aérographe') },
          d2 === 0 && tuiles.length === 16 && !tuiles.includes('Aérographe'))
        // (C) : le même fichier, champ `couverture` abîmé À LONGUEUR ÉGALE (le
        // manifeste garde sa taille, donc l'adresse des points ne bouge pas).
        const brut = gunzipSync(Buffer.from(b64, 'base64'))
        const sain = '"couverture":{"durete":0.3}'
        const at = brut.indexOf(Buffer.from(sain))
        for (const [nom, abime] of [['null', '"couverture":null          '], ['{}', '"couverture":{}            '], ['dureté 2', '"couverture":{"durete":2.0}']]) {
          if (at < 0 || abime.length !== sain.length) {
            j.cas(`(C) couverture ${nom} : prémisse`, 'champ trouvé dans le manifeste', { at }, false)
            continue
          }
          const copie = Buffer.from(brut)
          copie.write(abime, at, 'utf8')
          const b64Abime = gzipSync(copie).toString('base64')
          const C = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
          try {
            const r = await C.page.evaluate((b) => window.__encre.encreImporter(b), b64Abime)
            await C.page.evaluate((p) => window.__encre.teleporter(0, p.x, p.y, p.zoom), poseApres)
            const img = await stable(C.page)
            const t = await C.page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted).map((x) => ({ couverture: x.brush.couverture ?? null, mesh: x.mesh?.constructor?.name ?? null })))
            let encre = 0
            for (let k = 0; k < img.length; k += 4) if (img[k] < 200) encre++
            const nomme = (r?.avertissements ?? []).some((a) => a.includes('couverture illisible'))
            j.cas(`(C) couverture ${nom} : import sans exception, champ retiré et NOMMÉ, trait lu comme un ruban`,
              'ok, 1 trait sans couverture, avertissement, encre > 0, 0 erreur',
              { ok: r?.ok, traits: t, nomme, encre, erreurs: C.erreurs },
              r?.ok === true && t.length === 1 && t[0].couverture === null && t[0].mesh !== 'MaillageCouverture' && nomme && encre > 1000 && C.erreurs.length === 0)
          } finally {
            await C.fermer()
          }
        }
      } finally {
        await B.fermer()
      }
      j.cas('(P) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ───────── (U) annuler → blanc → rétablir, (G) gomme, (F) ordre du flux ───────── */
  if (joue('U')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      const blanc = await stable(page)
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => window.__encre.tools.setDurete(0))
      await geste(cdp, douxParGeste(300, 380, 900, 400), { type: 'pen' })
      const pose = await stable(page)
      await page.evaluate(() => window.__encre.history.undo())
      const annule = await stable(page)
      await page.evaluate(() => window.__encre.history.redo())
      const retabli = await stable(page)
      j.cas('(U) annuler → blanc au pixel', '0 px', differents(annule, blanc), differents(annule, blanc) === 0)
      j.cas('(U) rétablir → le posé au pixel', '0 px', differents(retabli, pose), differents(retabli, pose) === 0)

      /* (G) gomme pixel verticale à x = 600 sur le trait doux, puis un trait doux par-dessus la bande. */
      const xG = 600
      const yG = yDoux(300, 380, 900, 400, xG)
      const xA = 450 // à côté de la bande, sur le trait
      const yA = yDoux(300, 380, 900, 400, xA)
      const avantGomme = px(pose, xG, yG)
      await choisirOutil(page, 'gomme')
      await geste(cdp, segment(xG, 250, xG, 560, 40, 0.8), { type: 'pen' })
      const gomme = await stable(page)
      const fond = px(blanc, xG, yG)
      const sousBande = px(gomme, xG, yG)
      const aCote = px(gomme, xA, yA)
      j.cas('(G) la gomme perce le trait doux plus ancien (papier sous la bande)', '≤ 2/255 du papier',
        { avant: avantGomme, sous: sousBande, papier: fond }, ecart(sousBande, fond) <= 2 && ecart(avantGomme, fond) > 20)
      // ≤ 2 et non 0 : la gomme pixel fait passer le document en COMPOSITE (un
      // render target par calque, leçon n°52), dont la quantification propre
      // déplace chaque pixel d'au plus un niveau.
      j.cas('(G) à côté de la bande, l’encre est intacte', '≤ 2/255, encre', { avant: px(pose, xA, yA), apres: aCote }, ecart(aCote, px(pose, xA, yA)) <= 2 && ecart(aCote, fond) > 20)
      await choisirOutil(page, 'aerographe')
      await geste(cdp, douxParGeste(500, 470, 700, 470), { type: 'pen' })
      const recouvre = await stable(page)
      const pRec = px(recouvre, xG, 470)
      j.cas('(G) un trait doux PLUS RÉCENT que la bande passe par-dessus', 'encre sous la bande', { pixel: pRec, papier: fond }, ecart(pRec, fond) > 20)

      /*
       * (F) surligneur plus récent PAR-DESSUS le trait doux ; trait doux plus
       * récent par-dessus un surligneur. Le point de mesure est sur le BORD
       * doux (M ≈ ½) : au cœur M = 1 et les deux ordres rendraient la même
       * chose ; et le surligneur prend une autre couleur que le trait doux.
       */
      const xF = xA
      const yF = yA + 14
      const douxSeul = px(recouvre, xF, yF)
      const encreDoux = px(recouvre, xA, yA)
      await choisirOutil(page, 'surligneur')
      await choisirPastille(page, 4)
      const surl = await page.evaluate(() => {
        const t = window.__encre.tools
        const p = t.brushParams()
        return { alpha: p.alpha }
      })
      await geste(cdp, segment(xF, 250, xF, 560, 30, 0.6), { type: 'pen' })
      const avecSurl = await stable(page)
      const surlSeulPapier = px(avecSurl, xF, 300) // hors du trait doux : surligneur sur papier
      const auCroisement = px(avecSurl, xF, yF)
      // Couleur du surligneur retrouvée depuis sa trace sur le papier : s = papier + (c − papier)·α.
      const c = surlSeulPapier.map((s, k) => fond[k] + (s - fond[k]) / surl.alpha)
      const attendu = douxSeul.map((d, k) => d + (c[k] - d) * surl.alpha)
      // L'ordre inverse : le trait doux (couverture M lue sur le bord) par-dessus le surligneur.
      const kM = [0, 1, 2].reduce((a, k) => (Math.abs(fond[k] - encreDoux[k]) > Math.abs(fond[a] - encreDoux[a]) ? k : a), 0)
      const Mbord = (fond[kM] - douxSeul[kM]) / (fond[kM] - encreDoux[kM])
      const fauxOrdre = surlSeulPapier.map((h, k) => h + (encreDoux[k] - h) * Mbord)
      j.cas('(F) surligneur plus récent : over(surligneur, doux) au croisement', '≤ 3/255, sur de l’encre douce',
        { croisement: auCroisement, attendu: attendu.map(Math.round), douxSeul, M: +Mbord.toFixed(3) },
        ecart(auCroisement, attendu) <= 3 && Mbord > 0.2 && Mbord < 0.8)
      j.cas('(F) contre-preuve : « le doux par-dessus » (l’ordre inverse)', '≤ 3/255', { croisement: auCroisement, fauxOrdre: fauxOrdre.map(Math.round) }, ecart(auCroisement, fauxOrdre) <= 3, { contrePreuve: true })
      await choisirOutil(page, 'aerographe')
      await geste(cdp, douxParGeste(xF - 60, 300, xF + 60, 300), { type: 'pen' })
      const douxSurSurl = await stable(page)
      const pDs = px(douxSurSurl, xF, 300)
      const hex = await page.evaluate(() => { const S = window.__encre.strokes; return S[S.length - 1].color })
      const couleurDoux = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16))
      // Son CŒUR (M = 1) couvre entièrement : la couleur du trait doux, pas celle du surligneur.
      j.cas('(F) trait doux plus récent : son cœur couvre le surligneur', 'la couleur du doux (≤ 3/255)',
        { pixel: pDs, couleurDoux, surligneurSeul: surlSeulPapier }, ecart(pDs, couleurDoux) <= 3 && ecart(surlSeulPapier, couleurDoux) > 20)
      /* (F2) la coupure du flux : surligneur ANCIEN → trait doux → surligneur RÉCENT. */
      await choisirOutil(page, 'surligneur') // couleur : la pastille 4, toujours
      await geste(cdp, segment(800, 250, 800, 700, 40, 0.6), { type: 'pen' })
      await choisirOutil(page, 'aerographe')
      await choisirPastille(page, 1)
      // Le trait doux, et son JUMEAU sur le papier 170 px plus bas (hors du surligneur) :
      // le même geste, pour lire « doux seul » au point homologue.
      await geste(cdp, douxParGeste(700, 400, 900, 400), { type: 'pen' })
      await geste(cdp, douxParGeste(1000, 400, 1120, 400).map(([x, y, p]) => [x, y + 170, p]), { type: 'pen' })
      await geste(cdp, douxParGeste(700, 570, 900, 570).map(([x, y, p]) => [x - 180, y, p]), { type: 'pen' })
      const R2 = { x: 400, y: 250, w: 700, h: 470 }
      const avantRecent = await stable(page, R2)
      const X = [800, 400 + 14]
      const croisement = px(avantRecent, X[0], X[1], R2)
      const surlPapier = px(avantRecent, 800, 300, R2)
      const douxPapier = px(avantRecent, 800 - 180, 570 + 14, R2)
      await choisirOutil(page, 'surligneur')
      await choisirPastille(page, 4)
      await geste(cdp, segment(450, 690, 700, 690, 20, 0.6), { type: 'pen' })
      const apresRecent = await stable(page, R2)
      const croisementApres = px(apresRecent, X[0], X[1], R2)
      const cH = surlPapier.map((s, k) => fond[k] + (s - fond[k]) / surl.alpha)
      const mauvais = douxPapier.map((d, k) => d + (cH[k] - d) * surl.alpha) // l'ancien surligneur PAR-DESSUS le doux
      j.cas('(F2) prémisse : le mauvais ordre se verrait (≥ 10/255 du bon)', '≥ 10', { bon: croisement, mauvais: mauvais.map(Math.round) }, ecart(croisement, mauvais) >= 10)
      j.cas('(F2) un surligneur RÉCENT ne fait pas passer l’ANCIEN par-dessus le trait doux', '≤ 1/255',
        { avant: croisement, apres: croisementApres }, ecart(croisement, croisementApres) <= 1)
      const chunks = await page.evaluate(() => window.__encre.stack?.layers ? null : null)
      void chunks
      j.cas('(U/G/F) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────────── (S) sélection : glisser et annuler ─────────────────── */
  if (joue('S')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      await choisirOutil(page, 'aerographe')
      await geste(cdp, douxParGeste(350, 330, 650, 330), { type: 'pen' })
      const avant = await stable(page)
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      const sel = await page.evaluate(() => window.__encre.state().selection)
      await choisirOutil(page, 'transform')
      const b0 = await page.evaluate(() => window.__encre.poignees())
      const c0 = b0 === null ? [500, 330] : [Math.round((b0.nw[0] + b0.se[0]) / 2), Math.round((b0.nw[1] + b0.se[1]) / 2)]
      const DX = 150
      await geste(cdp, segment(c0[0], c0[1], c0[0] + DX, c0[1], 30, 0.6), { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const pendant = await capturer(page)
      await relacher(cdp, c0[0] + DX, c0[1])
      await frame(page, 3)
      await page.keyboard.press('Escape') // désélectionne : la teinte de sélection tombe
      const apres = await stable(page)
      const selApres = await page.evaluate(() => window.__encre.state().selection)
      // L'encre a suivi : le pixel à (x + DX) après = le pixel à x avant, hors bord de la région.
      let pire = 0
      for (let y = 280; y <= 380; y += 5) {
        for (let x = 330; x <= 680; x += 5) pire = Math.max(pire, ecart(px(apres, x + DX, y), px(avant, x, y)))
      }
      j.cas('(S) ⌘A → le trait doux est sélectionné', '1', sel, sel === 1)
      j.cas('(S) glisser de 150 px : l’encre suit, au pixel (désélectionnée)', '≤ 2/255', { pire, selectionApres: selApres, pendantEncre: differents(pendant, avant) > 0 }, pire <= 2 && selApres === 0)
      await page.evaluate(() => window.__encre.history.undo())
      const annule = await stable(page)
      j.cas('(S) ⌘Z ramène le trait au pixel', '0 px', differents(annule, avant), differents(annule, avant) === 0)
      j.cas('(S) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────────── (R) sélection : rotation par la barre ─────────────────── */
  if (joue('R')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      await choisirOutil(page, 'aerographe')
      await geste(cdp, douxParGeste(350, 330, 650, 330), { type: 'pen' })
      const avant = await stable(page)
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      await cliquerBarreSelection(page, 'btn-sel-rot45')
      await page.keyboard.press('Escape') // désélectionne : la teinte de sélection tombe
      const quart = await stable(page)
      const mesh = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.brush.couverture).map((s) => s.mesh?.constructor?.name ?? null))
      j.cas('(R) 45° : le trait doux a tourné, et se rend en COUVERTURE', 'encre changée, mesh MaillageCouverture',
        { pxChanges: differents(quart, avant), mesh }, differents(quart, avant) > 1000 && mesh.length === 1 && mesh[0] === 'MaillageCouverture')
      await page.keyboard.press('Meta+a')
      await frame(page, 3)
      for (let k = 1; k < 8; k++) await cliquerBarreSelection(page, 'btn-sel-rot45')
      await page.keyboard.press('Escape')
      const tour = await stable(page)
      let pire = 0
      for (let y = 200; y <= 460; y += 4) {
        for (let x = 280; x <= 720; x += 4) pire = Math.max(pire, ecart(px(tour, x, y), px(avant, x, y)))
      }
      j.cas('(R) huit fois 45° : le trait revient à sa place', '≤ 2/255', pire, pire <= 2)
      for (let k = 0; k < 8; k++) await page.evaluate(() => window.__encre.history.undo())
      const annule = await stable(page)
      j.cas('(R) huit ⌘Z ramènent le trait au pixel', '0 px', differents(annule, avant), differents(annule, avant) === 0)
      j.cas('(R) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /*
   * ─────────────── (F4) ordres fractionnaires ───────────────
   * Un trait doux (order d) et un surligneur plus récent qui le croise. On relit
   * le même dessin avec des ordres réécrits dans le `.encre` : (0 ; 0,25) — le
   * surligneur, plus récent de moins d'un demi-ordre, doit rester DESSUS, au
   * pixel de la scène d'origine ; contre-preuve (1 ; 0,75) — plus ancien, il
   * passe dessous et le croisement change (le cas voit l'ordre).
   */
  if (joue('F4')) {
    const A = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      await choisirOutil(A.page, 'aerographe')
      await choisirPastille(A.page, 1)
      await A.page.evaluate(() => { window.__encre.tools.setFacet('size', 48); window.__encre.tools.setDurete(0.5) })
      await geste(A.cdp, segment(300, 400, 900, 400, 60, 0.8), { type: 'pen' })
      await choisirOutil(A.page, 'surligneur')
      await choisirPastille(A.page, 4)
      await geste(A.cdp, segment(600, 300, 600, 500, 20, 0.6), { type: 'pen' })
      const imgA = await stable(A.page)
      const pose = await A.page.evaluate(() => window.__encre.pose())
      await A.page.evaluate(() => window.__encre.encreExporter(false))
      const b64 = await A.page.evaluate(() => window.__encre.encreOctets())
      const brut = gunzipSync(Buffer.from(b64, 'base64'))
      const len = brut.readUInt32LE(8)
      const manifeste = JSON.parse(brut.subarray(12, 12 + len).toString('utf8'))
      const binaire = brut.subarray(12 + len)
      const reecrire = (od, ot) => {
        const m = JSON.parse(JSON.stringify(manifeste))
        for (const r of m.strokes) r.order = r.brush?.couverture ? od : ot
        m.nextOrder = 2
        let j2 = Buffer.from(JSON.stringify(m), 'utf8')
        const bourre = (4 - ((12 + j2.length) % 4)) % 4
        if (bourre > 0) j2 = Buffer.concat([j2, Buffer.alloc(bourre, 0x20)])
        const tete = Buffer.alloc(12)
        brut.copy(tete, 0, 0, 8)
        tete.writeUInt32LE(j2.length, 8)
        return gzipSync(Buffer.concat([tete, j2, binaire])).toString('base64')
      }
      const relire = async (od, ot) => {
        const B = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
        try {
          const r = await B.page.evaluate((b) => window.__encre.encreImporter(b), reecrire(od, ot))
          await B.page.evaluate((p) => window.__encre.teleporter(0, p.x, p.y, p.zoom), pose)
          const img = await stable(B.page)
          const ordres = await B.page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.order))
          return { ok: r?.ok, img, ordres, erreurs: B.erreurs }
        } finally {
          await B.fermer()
        }
      }
      const X = [600, 400]
      const pA = px(imgA, X[0], X[1])
      const recent = await relire(0, 0.25)
      const ancien = await relire(1, 0.75)
      const pR = px(recent.img, X[0], X[1])
      const pAn = px(ancien.img, X[0], X[1])
      j.cas('(F4) surligneur d’order 0,25 au-dessus d’un trait doux d’order 0 : il reste DESSUS, au pixel de la scène d’origine',
        '≤ 2/255 au croisement ; ordres relus [0, 0.25]', { ok: recent.ok, ordres: recent.ordres, origine: pA, relu: pR, erreurs: recent.erreurs },
        recent.ok === true && recent.ordres.includes(0.25) && ecart(pR, pA) <= 2 && recent.erreurs.length === 0)
      j.cas('(F4) contre-preuve : plus ANCIEN (0,75 sous 1), il passerait encore dessus', '≤ 2/255 au croisement',
        { ordres: ancien.ordres, origine: pA, relu: pAn }, ecart(pAn, pA) <= 2, { contrePreuve: true })
    } finally {
      await A.fermer()
    }
  }

  /* ─────────────── (F3) Arranger : « Reculer » un trait doux ─────────────── */
  if (joue('F3')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      await choisirOutil(page, 'surligneur')
      await choisirPastille(page, 4)
      for (const x of [400, 500, 600]) await geste(cdp, segment(x, 360, x, 440, 6, 0.6), { type: 'pen' })
      await choisirOutil(page, 'aerographe')
      await choisirPastille(page, 1)
      await page.evaluate(() => { window.__encre.tools.setFacet('size', 48); window.__encre.tools.setDurete(0.5) })
      await geste(cdp, segment(300, 400, 900, 400, 60, 0.8), { type: 'pen' })
      const avant = await stable(page)
      await choisirOutil(page, 'selection')
      await geste(cdp, [[850, 400, 0.5]], { type: 'mouse' })
      await frame(page, 4)
      const sel = await page.evaluate(() => window.__encre.selectionIds())
      await page.keyboard.press('Meta+BracketLeft')
      await frame(page, 4)
      await page.keyboard.press('Escape')
      const apres = await stable(page)
      const ordres = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => ({ doux: !!s.brush.couverture, order: s.order })))
      const d = ordres.find((o) => o.doux)
      const t = ordres.filter((o) => !o.doux).map((o) => o.order).sort((a, b) => a - b)
      const e = (x) => ecart(px(apres, x, 400), px(avant, x, 400))
      j.cas('(F3) prémisse : le trait doux seul est sélectionné, puis reculé d’un rang', '1 sélectionné ; T1 < T2 < D < T3',
        { sel, ordres }, sel.length === 1 && d !== undefined && t[1] < d.order && d.order < t[2])
      j.cas('(F3) « Reculer » : les deux surligneurs plus anciens restent SOUS le doux, le troisième passe DESSUS',
        'T1, T2 ≤ 2/255 ; T3 change (> 10)', { t1: e(400), t2: e(500), t3: e(600) }, e(400) <= 2 && e(500) <= 2 && e(600) > 10)
      j.cas('(F3) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /*
   * ─────────────── (G2) la gomme lue sur le PROFIL ENTIER ───────────────
   * La règle : au relâché, JAMAIS moins effacé que l'aperçu. Lue le long du trait
   * à travers la bande (et 10 px à côté de l'axe), pas seulement en son centre :
   * une découpe à bouts ronds et doux laissait le centre clair et rebouchait les
   * bords de la bande (garde D1).
   */
  if (joue('G2')) for (const [tailleA, tailleG] of [[48, 20], [48, 40], [120, 40]]) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      const blanc = await stable(page)
      await choisirOutil(page, 'aerographe')
      await page.evaluate((t) => { window.__encre.tools.setFacet('size', t); window.__encre.tools.setDurete(0) }, tailleA)
      await geste(cdp, segment(300, 400, 900, 400, 60, 0.8), { type: 'pen' })
      const pose = await stable(page)
      await choisirOutil(page, 'gomme')
      await page.evaluate((t) => window.__encre.tools.setFacet('size', t), tailleG)
      const seg = segment(600, 300, 600, 500, 40, 0.8)
      await geste(cdp, seg, { type: 'pen', sansRelache: true })
      await frame(page, 5)
      const apercu = await capturer(page)
      const fin = seg[seg.length - 1]
      await relacher(cdp, fin[0], fin[1])
      const relache = await stable(page)
      const bilan = await page.evaluate(() => window.__encre.gomme())
      let pire = 0
      let lieu = null
      // Contre-preuve : la même mesure si le relâché n'avait RIEN effacé (le posé).
      let pireSiRien = 0
      for (const y of [400, 410]) {
        for (let x = 600 - tailleG; x <= 600 + tailleG; x++) {
          const fond = px(blanc, x, y)
          const reste = ecart(px(relache, x, y), fond) - ecart(px(apercu, x, y), fond)
          pireSiRien = Math.max(pireSiRien, ecart(px(pose, x, y), fond) - ecart(px(apercu, x, y), fond))
          if (reste > pire) {
            pire = reste
            lieu = [x, y]
          }
        }
      }
      const papierAuCentre = ecart(px(relache, 600, 400), px(blanc, 600, 400))
      const loin = ecart(px(relache, 450, 400), px(pose, 450, 400))
      j.cas(`(G2) Aérographe ${tailleA} / gomme ${tailleG} : au relâché, jamais moins effacé que l’aperçu, sur tout le profil`,
        'excès d’encre ≤ 2/255 ; refus « trait doux » ; papier au centre ; intact loin de la bande',
        { pire, lieu, refus: bilan.refus, papierAuCentre, loin }, pire <= 2 && bilan.refus === 'trait doux' && papierAuCentre <= 2 && loin <= 2)
      j.cas(`(G2) ${tailleA}/${tailleG} contre-preuve : un relâché qui n’efface rien passerait`, '≤ 2/255', pireSiRien, pireSiRien <= 2, { contrePreuve: true })
      j.cas(`(G2) ${tailleA}/${tailleG} : aucune erreur de page`, '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /*
   * ─────────────── (K) lame, ciseaux, lasso partiel ───────────────
   * Le trait doux est ÉPARGNÉ (rien ne change au pixel, sur le profil entier
   * autour de la coupe) et c'est DIT (toast, compteur) ; le lasso partiel le
   * PREND ENTIER, et le rabat est compté.
   */
  if (joue('K')) for (const outil of ['cutter', 'ciseaux', 'lasso']) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => { window.__encre.tools.setFacet('size', 48); window.__encre.tools.setDurete(0) })
      await geste(cdp, segment(300, 400, 900, 400, 60, 0.8), { type: 'pen' })
      const pose = await stable(page)
      if (outil === 'lasso') {
        await choisirOutil(page, 'selection')
        await choisirModeSelection(page, 'lasso')
        const tour = [[250, 300], [600, 300], [600, 500], [250, 500], [250, 300]]
        const pts = []
        for (let k = 0; k + 1 < tour.length; k++) {
          for (let i = 0; i < 20; i++) {
            const t = i / 20
            pts.push([tour[k][0] + (tour[k + 1][0] - tour[k][0]) * t, tour[k][1] + (tour[k + 1][1] - tour[k][1]) * t, 0.5])
          }
        }
        pts.push([250, 300, 0.5])
        await geste(cdp, pts, { type: 'mouse' })
      } else {
        await choisirOutil(page, outil)
        if (outil === 'ciseaux') await geste(cdp, [[600, 400, 0.5]], { type: 'mouse' })
        else await geste(cdp, segment(600, 320, 600, 480, 20, 0.5), { type: 'mouse' })
      }
      await frame(page, 6)
      const toast = await page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
      const etat = await page.evaluate(() => ({
        vivants: window.__encre.strokes.filter((s) => !s.deleted).length,
        sel: window.__encre.selectionIds(),
        epargnes: window.__encre.vifDoux().epargnes,
        lame: window.__encre.lame().doux,
      }))
      await page.keyboard.press('Escape')
      const apres = await stable(page)
      let pire = 0
      for (const y of [400, 410, 415]) for (let x = 560; x <= 640; x++) pire = Math.max(pire, ecart(px(apres, x, y), px(pose, x, y)))
      const compte = outil === 'cutter' ? etat.epargnes.lame === 1 && etat.lame >= 1 : outil === 'ciseaux' ? etat.epargnes.ciseaux === 1 : etat.epargnes.lasso === 1 && etat.sel.length === 1
      j.cas(`(K) ${outil} sur un trait doux : épargné (profil identique autour de la coupe), un seul trait, compté et DIT`,
        '0/255 ; 1 trait vivant ; compteur ; toast « doux »', { pire, etat, toast }, pire === 0 && etat.vivants === 1 && compte && toast.includes('doux'))
      j.cas(`(K) ${outil} : aucune erreur de page`, '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (X) le drapeau expérimental ─────────────── */
  if (joue('X')) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
    const tuiles = () => page.evaluate(() => [...document.querySelectorAll('#brosses .grille button')].map((b) => b.title))
    const basculer = async () => {
      await page.click('#btn-actions')
      await page.waitForTimeout(200)
      await page.click('#hub-tab-prefs')
      await page.waitForTimeout(200)
      await page.click('#pref-experimental')
      await page.waitForTimeout(150)
      await page.click('#btn-actions')
      await page.waitForTimeout(200)
    }
    const recharger = async () => {
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await frame(page, 3)
    }
    try {
      const t0 = await tuiles()
      await basculer()
      const t1 = await tuiles()
      await recharger()
      const t2 = await tuiles()
      // L'Aérographe ACTIF quand la case tombe : l'outil revient à la brosse
      // d'avant (le Stylo, outil d'ouverture), et c'est DIT (règle UX de Reda).
      await choisirOutil(page, 'aerographe')
      const outilAvant = await page.evaluate(() => window.__encre.tools.tool)
      await basculer()
      const outilApres = await page.evaluate(() => window.__encre.tools.tool)
      const toastRetour = await page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
      const t3 = await tuiles()
      await recharger()
      const t4 = await tuiles()
      const n = (t) => `${t.length}${t.includes('Aérographe') ? ' + Aérographe' : ''}`
      j.cas('(X) sans drapeau 16 tuiles ; la case l’ajoute à chaud, survit au rechargement ; décochée, elle le retire, et c’est gardé',
        '16 → 17 → 17 → 16 → 16', [t0, t1, t2, t3, t4].map(n).join(' → '),
        t0.length === 16 && !t0.includes('Aérographe') && t1.length === 17 && t1.includes('Aérographe') && t2.length === 17 &&
          t3.length === 16 && !t3.includes('Aérographe') && t4.length === 16)
      j.cas('(X) décocher pendant que l’Aérographe est l’outil actif : retour à la brosse d’avant, et c’est DIT',
        'aerographe → pen, toast « retour à « Stylo » » (TL : le nom, jamais la lettre de raccourci)', { outilAvant, outilApres, toast: toastRetour },
        outilAvant === 'aerographe' && outilApres === 'pen' && toastRetour.includes('retour à « Stylo »') && !/\([a-z]\)/.test(toastRetour))
      j.cas('(X) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
    const L = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      const t = await L.page.evaluate(() => [...document.querySelectorAll('#brosses .grille button')].map((b) => b.title))
      const coche = await L.page.evaluate(() => document.getElementById('pref-experimental')?.checked ?? null)
      j.cas('(X) `?labo=1` : l’Aérographe sans écrire le réglage', '17 tuiles, case décochée', { tuiles: t.length, aero: t.includes('Aérographe'), coche },
        t.length === 17 && t.includes('Aérographe') && coche === false)
    } finally {
      await L.fermer()
    }
  }

  /*
   * ─────────────── (Y) symétrie : les répliques du trait doux VIF ───────────────
   * Axe vertical au centre de l'écran. Pendant le tracé, la réplique vive du
   * trait doux est à l'écran (miroir du vif) ; après le relâché, la réplique
   * POSÉE la remplace sans saut, et les répliques vives ont disparu (sinon le
   * côté miroir serait plus foncé que l'original).
   */
  if (joue('Y')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      await page.evaluate(({ w, h }) => {
        const [wx, wy] = window.__encre.camera.screenToWorld(w / 2, h / 2)
        window.__encre.guidesOps.mode('symetrie', { x: wx, y: wy })
        window.__encre.guidesOps.sym('v')
      }, { w: W, h: H })
      await frame(page, 6)
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => { window.__encre.tools.setFacet('size', 48); window.__encre.tools.setDurete(0) })
      const pts = segment(260, 400, 540, 430, 50, 0.7)
      await geste(cdp, pts, { type: 'pen', sansRelache: true })
      await frame(page, 4)
      const pendant = await capturer(page)
      const fin = pts[pts.length - 1]
      await relacher(cdp, fin[0], fin[1])
      const apres = await stable(page)
      const doux = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted && s.brush.couverture).length)
      let miroirVif = 0
      let miroirPose = 0
      let vifPose = 0
      let encre = 0
      for (const [x, y] of [[300, 404], [400, 415], [500, 425], [400, 425], [400, 405]]) {
        const xm = W - x
        miroirVif = Math.max(miroirVif, ecart(px(pendant, x, y), px(pendant, xm, y)))
        miroirPose = Math.max(miroirPose, ecart(px(apres, x, y), px(apres, xm, y)))
        vifPose = Math.max(vifPose, ecart(px(pendant, xm, y), px(apres, xm, y)))
        encre = Math.max(encre, 247 - px(pendant, xm, y)[0])
      }
      j.cas('(Y) symétrie : la réplique du trait doux VIF est à l’écran, en miroir exact ; après le relâché, la réplique posée, sans saut ni double',
        'encre au miroir pendant ; miroir ≤ 3/255 pendant et après ; vif → posé au miroir ≤ 3/255 ; 2 traits doux',
        { encre, miroirVif, miroirPose, vifPose, doux }, encre > 50 && miroirVif <= 3 && miroirPose <= 3 && vifPose <= 3 && doux === 2)
      j.cas('(Y) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /*
   * ─────────────── (D) un calque supprimé EN PLEIN trait doux ───────────────
   * (façade, MCP : le panneau ne le permet pas pendant un geste). Le calque
   * emporte le mesh vif avec ses enfants : la frame suivante ne doit pas jeter
   * (`charger` sur un mort), et le trait doux suivant doit naître et s'afficher.
   */
  if (joue('D')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      await page.evaluate(() => window.__encre.stack.addLayer())
      await frame(page, 3)
      await choisirOutil(page, 'aerographe')
      const pts = segment(300, 300, 900, 320, 40, 0.7)
      await geste(cdp, pts.slice(0, 20), { type: 'pen', sansRelache: true })
      await frame(page, 3)
      const supprime = await page.evaluate(() => {
        const st = window.__encre.stack
        const id = st.activeId
        return st.deleteLayer(id) !== null
      })
      await frame(page, 3)
      // Le geste continue sur le calque qui reste, puis se lève.
      for (const p of pts.slice(20)) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1], button: 'left', buttons: 1, pointerType: 'pen', force: p[2] })
      }
      await frame(page, 3)
      const fin = pts[pts.length - 1]
      await relacher(cdp, fin[0], fin[1])
      await frame(page, 4)
      await geste(cdp, douxParGeste(300, 500, 900, 520), { type: 'pen' })
      const img = await stable(page)
      const vif = await page.evaluate(() => window.__encre.vifDoux())
      j.cas('(D) calque supprimé en plein trait doux : aucune exception, et le trait doux suivant s’affiche',
        '0 erreur de page ; encre du second trait', { supprime, erreurs, encre: 247 - px(img, 600, 510)[0], vif },
        supprime && erreurs.length === 0 && 247 - px(img, 600, yDoux(300, 500, 900, 520, 600))[0] > 50)
    } finally {
      await fermer()
    }
  }

  /*
   * ─────────────── (E) export PNG ───────────────
   * L'export de la vue et l'écran ne coïncident PAS au pixel, et c'est
   * PRÉEXISTANT : un ruban de Stylo y diffère de 62/255 sur son bord
   * d'antialiasing, à HEAD comme dans l'arbre (mesuré au témoin, D1). Le cas
   * juge donc le trait doux CONTRE le ruban, dans la même séance : même shader,
   * pas pire que l'existant. L'oracle mesuré À LA CIBLE de l'export (leçon
   * n°137) est une tranche à part (D1b), consignée au rapport.
   */
  if (joue('E')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      const mesurer = async (x0, x1, y0, y1) => {
        const ici = await stable(page)
        await page.evaluate(() => window.__encre.exporter({ cadre: 'vue', taille: 1 }))
        let pire = 0
        let n = 0
        for (let y = y0; y <= y1; y += 7) {
          for (let x = x0; x <= x1; x += 11) {
            const e = await page.evaluate(({ x, y }) => window.__encre.exportPixel(x, y), { x, y })
            if (e === null) continue
            n++
            pire = Math.max(pire, ecart([e[0], e[1], e[2]], px(ici, x, y)))
          }
        }
        return { pire, n }
      }
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => window.__encre.tools.setFacet('size', 160))
      await geste(cdp, douxParGeste(300, 330, 900, 330), { type: 'pen' })
      const doux = await mesurer(300, 900, 240, 420)
      await choisirOutil(page, 'stylo')
      await geste(cdp, douxParGeste(300, 540, 900, 540), { type: 'pen' })
      const ruban = await mesurer(300, 900, 500, 600)
      j.cas('(E) export PNG : le trait doux n’y est pas moins fidèle que le ruban', 'écart doux ≤ écart ruban',
        { doux, ruban }, doux.n > 50 && ruban.n > 50 && doux.pire <= ruban.pire)
      j.cas('(E) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (T) champ lointain ─────────────── */
  if (joue('T')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=8000&labo=1', w: W, h: H })
    try {
      await choisirOutil(page, 'aerographe')
      await page.evaluate(() => window.__encre.tools.setFacet('size', 160))
      await geste(cdp, douxParGeste(300, 400, 900, 400), { type: 'pen' })
      await stable(page)
      // (T) dézoom jusqu'au champ lointain.
      const o = await page.evaluate(() => {
        const E = window.__encre
        const s = E.strokes[E.strokes.length - 1]
        return { x: (s.wx0 + s.wx1) / 2, y: (s.wy0 + s.wy1) / 2 }
      })
      await page.evaluate((o) => window.__encre.teleporter(0, o.x, o.y, 0.05), o)
      await stable(page)
      const loin = await page.evaluate(() => window.__encre.state().farMode)
      const cadre = { x: W / 2 - 40, y: H / 2 - 20, w: 80, h: 40 }
      const avecDoux = await capturer(page, cadre)
      await page.evaluate(() => window.__encre.history.undo())
      await stable(page, cadre)
      const sansDoux = await capturer(page, cadre)
      const d = differents(avecDoux, sansDoux, 0, cadre)
      j.cas('(T) prémisse : la vue dézoomée est en champ lointain (tuiles)', 'farMode', loin, loin === true)
      j.cas('(T) champ lointain : le trait doux reste visible (masse perçue)', '> 0 px de différence avec/sans', d, d > 50)
      j.cas('(T) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
