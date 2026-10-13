/**
 * BANC PELLICULE DES REPÈRES (TP1, bloc 7) — « une pellicule en bas, jamais
 * devant le dessin » (`docs/ui-procreate/5-audit-captures-reda-05-10.md` § 4
 * point 2 et § 5 : Reda, « fais ce qui te semble bon pour que je puisse
 * l'utiliser facilement sans masquer le canvas »).
 *
 * Ce qui est prouvé, au RENDU et sur l'ÉTAT (leçon n°83), à 1320×840 et à
 * 1470×800, sur `?seed=300` et trois repères posés à trois vues (API) :
 *
 *  A. L'icône Repères ouvre et ferme la pellicule, Échap la ferme ; l'icône
 *     est allumée (`.ouvert` + `.actif`) EXACTEMENT tant qu'elle est ouverte.
 *     Un trait tracé pellicule ouverte est posé (elle n'avale pas le geste) et
 *     elle reste ouverte.
 *  B. Pellicule ouverte, AUCUN élément d'interface visible ne couvre la zone
 *     centrale de l'écran (la moitié centrale en largeur et en hauteur) ; la
 *     pellicule tient dans la bande basse (≤ 80 px, collée au bas, dans la
 *     largeur) et ne chevauche ni la barre latérale ni la barre haute.
 *  C. Les cartes : trois prédéfinis + un par repère, ~112×56, nom à 13 px ;
 *     « + » ajoute une carte, avec sa vignette, et c'est elle qui est bleue —
 *     une seule carte bleue, celle du repère où l'on est. Aucun
 *     « ×<nombre de 5 chiffres ou plus> » visible ; l'échelle est au survol, en
 *     clair (« ×3,0·10⁸ »).
 *  D. Taper une carte lance le VOL (A36/P1) ; pendant le vol la pellicule est
 *     effacée (opacité ≈ 0 et un tap au centre d'une carte ne la touche pas),
 *     elle revient à l'arrivée, la caméra est sur le repère (même nœud, à 1 px
 *     écran près, même zoom) et la carte bleue est la sienne ; un pan l'éteint.
 *  E. ← / → vont au repère voisin (ordre de la bande) ; ignorés dans un champ
 *     de saisie, et pellicule fermée.
 *  F. ⚙ ouvre le panneau de gestion, DANS l'écran, au-dessus de la pellicule ;
 *     ⚙ porte la pastille ; le panneau garde toute la gestion (poser, dossier,
 *     lien de la vue, et par rangée recentrer · lien · supprimer). DEPUIS TP2,
 *     ⚙ et le panneau sont retirés : la gestion est le MENU de la carte (clic
 *     droit / appui long), dans l'écran, au-dessus de la pellicule ; la carte
 *     porte l'indicateur (`aria-expanded`) ; rien ne se perd (le menu, « + »,
 *     les prédéfinis, le lien de la vue dans Actions › Partager) ; Échap ferme
 *     le menu, un second la pellicule. Le détail est à `banc:pellicule-gestion`.
 *  G. Molette verticale sur la pellicule = défilement horizontal (la toile ne
 *     zoome pas) ; défilement au doigt permis (`touch-action: pan-x`).
 *  H. Repos : 0 mutation de la pellicule sur 1 s pellicule ouverte, 0 pendant
 *     un trait (rien ne l'écrit dans la frame).
 *
 * Contre-preuves (leçon n°95) : une pellicule forcée à 400 px DOIT faire tomber
 * l'oracle de couverture ET celui de la bande ; un effacement neutralisé DOIT
 * faire tomber l'oracle « invisible pendant le vol » ; une seconde carte forcée
 * bleue DOIT faire tomber l'oracle « une seule, la bonne » ; un « ×298896681 »
 * glissé dans la pellicule DOIT faire tomber l'oracle des nombres longs.
 *
 * Rouge sur la base 01c6321 (le panneau au milieu, aucune pellicule), vert sur
 * TP1. Captures : `ENCRE_PEL_CAPTURES=<dossier>` (+ `ENCRE_PEL_ETIQUETTE`).
 *
 *   ENCRE_URL=http://127.0.0.1:4272 npm run banc:pellicule
 */

import { geste, jouer, ouvrir, segment } from './harnais.mjs'

const QUERY = process.env.BANC_QUERY ?? '?seed=300'
const TAILLES = [[1320, 840], [1470, 800]]
const CAPTURES = process.env.ENCRE_PEL_CAPTURES ?? null
const ETIQUETTE = process.env.ENCRE_PEL_ETIQUETTE ?? 'banc'

const attendre = (page, ms) => page.waitForTimeout(ms)
const existe = (page, sel) => page.evaluate((s) => document.querySelector(s) !== null, sel)
async function capture(page, T, nom) {
  if (CAPTURES === null) return
  await page.screenshot({ path: `${CAPTURES}/${ETIQUETTE}-${T}-${nom}.png` })
}

/** L'état de la pellicule et de son icône, tel qu'on le VOIT. */
const etat = (page) => page.evaluate(() => {
  const p = document.getElementById('pellicule')
  const b = document.getElementById('btn-reperes')
  const r = p?.getBoundingClientRect()
  return {
    existe: p !== null,
    ouverte: p !== null && p.classList.contains('ouvert'),
    rendue: r !== undefined && r.width > 0 && r.height > 0,
    opacite: p === null ? null : Number(getComputedStyle(p).opacity),
    btnOuvert: b?.classList.contains('ouvert') === true,
    btnActif: b?.classList.contains('actif') === true,
  }
})
const allumeeSiOuverte = (e) => e.ouverte === e.btnOuvert && e.ouverte === e.btnActif

/**
 * LA COUVERTURE DU CENTRE : tout élément VISIBLE (opacité, visibilité, rendu)
 * hors du canvas dont la boîte touche la zone centrale. Un élément vide et
 * transparent (fond, bordure, ombre et texte absents) ne couvre rien : il est
 * écarté, avec son nom dans `ecartes` pour qu'on voie ce qui l'a été.
 */
const couverture = (page) => page.evaluate(() => {
  const W = innerWidth, H = innerHeight
  const z = { x0: W * 0.25, y0: H * 0.25, x1: W * 0.75, y1: H * 0.75 }
  const app = document.getElementById('app')
  const nom = (e) => e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')
  const couvre = []
  const ecartes = []
  for (const e of document.body.querySelectorAll('*')) {
    if (app !== null && (e === app || app.contains(e))) continue
    const r = e.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) continue
    if (r.right <= z.x0 || r.left >= z.x1 || r.bottom <= z.y0 || r.top >= z.y1) continue
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const s = getComputedStyle(e)
    const peint = (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') ||
      s.backgroundImage !== 'none' || s.boxShadow !== 'none' ||
      (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none') ||
      [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() !== '') ||
      ['IMG', 'SVG', 'CANVAS', 'INPUT', 'BUTTON', 'svg'].includes(e.tagName)
    if (!peint) {
      if (ecartes.length < 6) ecartes.push(nom(e))
      continue
    }
    if (couvre.length < 6) couvre.push(nom(e))
  }
  return { couvre, ecartes }
})

/** La pellicule tient-elle dans la bande basse, sans chevaucher les barres ? */
const bande = (page) => page.evaluate(() => {
  const p = document.getElementById('pellicule')
  if (p === null) return null
  const r = p.getBoundingClientRect()
  const inter = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  const side = document.getElementById('sidebar').getBoundingClientRect()
  const top = document.getElementById('topbar').getBoundingClientRect()
  return {
    haut: Math.round(r.top), bas: Math.round(r.bottom), h: Math.round(r.height), gauche: Math.round(r.left), droite: Math.round(r.right),
    H: innerHeight, W: innerWidth, surSidebar: inter(r, side), surTopbar: inter(r, top),
  }
})
const bandeOk = (b) => b !== null && b.h > 0 && b.h <= 80 && Math.abs(b.bas - b.H) <= 1 && b.haut >= b.H - 80 &&
  b.gauche >= 0 && b.droite <= b.W && !b.surSidebar && !b.surTopbar

/** Les cartes de la bande, dans l'ordre. */
const cartes = (page) => page.evaluate(() => [...document.querySelectorAll('#pel-defile .pel-carte')].map((c) => {
  const r = c.getBoundingClientRect()
  const n = c.querySelector('.pel-nom')
  return {
    cle: c.dataset.cle, id: c.dataset.id === undefined ? null : Number(c.dataset.id), w: Math.round(r.width), h: Math.round(r.height),
    ici: c.classList.contains('ici'), img: c.querySelector('img')?.getAttribute('src')?.slice(0, 15) ?? null,
    police: n === null ? null : getComputedStyle(n).fontSize, titre: c.title,
    contour: getComputedStyle(c).outlineColor, contourW: getComputedStyle(c).outlineWidth,
  }
}))

/** La pose de la caméra dans son nœud, et le repère `id`. */
const surLeRepere = (page, id) => page.evaluate((i) => {
  const E = window.__encre
  const r = E.reperes().reperes.find((x) => x.id === i)
  const p = E.camera.poseLocale()
  if (!r) return { ok: false, raison: 'repère absent' }
  const nd = r.nd ?? 0
  const dx = Math.abs(p.x - r.x) * p.z, dy = Math.abs(p.y - r.y) * p.z
  return { ok: p.nd === nd && dx <= 1 && dy <= 1 && Math.abs(p.z / r.zoom - 1) < 1e-3, nd: p.nd, dxPx: +dx.toFixed(3), dyPx: +dy.toFixed(3), z: p.z, rz: r.zoom }
}, id)

/**
 * LA POSE DE L'ÉCRAN : caméra (pose locale, angle, viewport) ET renderer
 * (taille logique, résolution, taille du tampon). La capture d'une vignette
 * passe par un `resize` du renderer et une pose posée puis reposée : tout doit
 * revenir au bit.
 */
const poseEcran = (page) => page.evaluate(() => {
  const E = window.__encre, c = E.camera, r = E.app.renderer
  return JSON.stringify({ p: c.poseLocale(), a: c.angle, vw: c.viewW, vh: c.viewH, sw: r.screen.width, sh: r.screen.height, res: r.resolution, cw: r.canvas.width, ch: r.canvas.height })
})

/** Une vignette DÉCODÉE : combien de teintes distinctes (quantifiées à 16
 * niveaux par canal) et la part de la plus fréquente. Une image uniforme (le
 * papier seul, un aplat) en a une, à 100 %. */
const teintesVignette = (page, id) => page.evaluate(async (i) => {
  const img = document.querySelector(`#pel-defile .pel-carte[data-id="${i}"] img`)
  if (img === null) return null
  const im = new Image()
  im.src = img.getAttribute('src')
  await im.decode()
  const c = document.createElement('canvas')
  c.width = im.naturalWidth
  c.height = im.naturalHeight
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(im, 0, 0)
  const d = g.getImageData(0, 0, c.width, c.height).data
  const n = new Map()
  for (let k = 0; k < d.length; k += 4) {
    const cle = ((d[k] >> 4) << 8) | ((d[k + 1] >> 4) << 4) | (d[k + 2] >> 4)
    n.set(cle, (n.get(cle) ?? 0) + 1)
  }
  const max = Math.max(...n.values())
  return { w: c.width, h: c.height, teintes: n.size, dominante: +(max / (d.length / 4)).toFixed(4) }
}, id)
const nonUniforme = (t) => t !== null && t.w >= 200 && t.teintes >= 3 && t.dominante < 0.995

/** Combien de vols lancés depuis le chargement (sonde `__encre.vol().lances`). */
const vols = (page) => page.evaluate(() => window.__encre.vol().lances)
const enVol = (page) => page.evaluate(() => window.__encre.vol().actif)
async function attendreArrivee(page) {
  await page.waitForFunction(() => !window.__encre.vol().actif, null, { timeout: 10000 })
  await attendre(page, 450) // fondu de retour (0,2 s) + un pas de suivi (0,1 s), en ms RÉELLES
}

/** Pellicule ouverte, quel que soit son état de départ (rien si elle n'existe pas). */
async function ouvrirPellicule(page) {
  const e = await etat(page)
  if (e.existe && !e.ouverte) await page.click('#btn-reperes')
  await attendre(page, 150)
}

/** Les nombres longs VISIBLES : `×` suivi de cinq chiffres ou plus. */
const nombresLongs = (page, racine) => page.evaluate((sel) => {
  const out = []
  for (const r of document.querySelectorAll(sel)) {
    if (!r.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const m = r.innerText.match(/×\s?\d[\d\s ]{4,}/g)
    if (m) out.push(...m)
  }
  return out
}, racine)

await jouer('BANC PELLICULE DES REPÈRES (TP1) — une bande basse, le canvas jamais couvert, le vol vu en entier', async (j) => {
  for (const [W, H] of TAILLES) {
    const T = `${W}×${H}`
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await attendre(page, 500)
      /* ── le décor : trois repères à trois vues (API, sans vignette) ── */
      const decor = await page.evaluate(([w, h]) => {
        const E = window.__encre, c = E.camera
        E.reperesOps.ajouter('Départ')
        c.zoomAtDirect(w * 0.3, h * 0.35, 6)
        E.reperesOps.ajouter('Coin')
        c.zoomAtDirect(w * 0.7, h * 0.6, 1 / 30)
        E.reperesOps.ajouter('Loin')
        return E.reperes().reperes.map((r) => ({ id: r.id, nom: r.nom, zoom: r.zoom }))
      }, [W, H])
      if (decor.length !== 3) throw new Error(`décor : 3 repères attendus, ${decor.length} mesurés`)
      const [loin, coin, depart] = decor // ordre de la bande : le dernier posé en tête
      await attendre(page, 300)

      /* ══ A. OUVRIR / FERMER ══ */
      const e0 = await etat(page)
      j.cas(`${T} · A0 · prémisse : fermée au démarrage, icône éteinte`, 'fermée, éteinte', e0, !e0.ouverte && !e0.btnOuvert && !e0.btnActif)
      await page.click('#btn-reperes')
      await attendre(page, 200)
      const e1 = await etat(page)
      j.cas(`${T} · A1 · l'icône OUVRE la pellicule, rendue, et s'allume`, 'ouverte + rendue + .ouvert + .actif', e1, e1.existe && e1.ouverte && e1.rendue && e1.btnOuvert && e1.btnActif)
      await capture(page, T, '1-ouverte')
      await page.click('#btn-reperes')
      await attendre(page, 150)
      const e2 = await etat(page)
      j.cas(`${T} · A2 · un nouveau tap la FERME, l'icône s'éteint`, 'fermée, éteinte', e2, e2.existe && !e2.ouverte && allumeeSiOuverte(e2))
      await ouvrirPellicule(page)
      await page.keyboard.press('Escape')
      await attendre(page, 150)
      const e3 = await etat(page)
      j.cas(`${T} · A3 · Échap la ferme, l'icône s'éteint`, 'fermée, éteinte', e3, e3.existe && !e3.ouverte && allumeeSiOuverte(e3))
      // Un trait pellicule ouverte : posé, et elle reste là.
      await ouvrirPellicule(page)
      const n0 = await page.evaluate(() => window.__encre.strokes.length)
      await geste(cdp, segment(W * 0.4, H * 0.45, W * 0.55, H * 0.5, 24, 0.6), { type: 'pen' })
      await attendre(page, 200)
      const n1 = await page.evaluate(() => window.__encre.strokes.length)
      const e4 = await etat(page)
      j.cas(`${T} · A4 · un trait pellicule ouverte est POSÉ (elle n'avale pas le geste), et elle reste ouverte`, '+1 trait, ouverte',
        { traits: n1 - n0, ouverte: e4.ouverte }, n1 - n0 === 1 && e4.ouverte && e4.existe)

      /* ══ B. LE CANVAS N'EST PAS COUVERT ══ */
      // Ce que l'icône Repères ouvre, QUEL QU'IL SOIT (la base : le panneau au
      // milieu) — c'est cette ouverture-là que Reda a vue masquer le canvas.
      const pelExiste = (await etat(page)).existe
      if (pelExiste) await ouvrirPellicule(page)
      else {
        await page.click('#btn-reperes')
        await attendre(page, 200)
      }
      const ouvertParIcone = await page.evaluate(() => document.getElementById('pellicule')?.classList.contains('ouvert') === true ||
        document.getElementById('reperes').classList.contains('ouvert'))
      const cv = await couverture(page)
      j.cas(`${T} · B1 · ce que l'icône Repères ouvre ne couvre RIEN de la zone centrale (½ × ½)`, 'aucun élément', { ...cv, ouvert: ouvertParIcone },
        cv.couvre.length === 0 && ouvertParIcone)
      await capture(page, T, '0-icone-ouverte')
      if (!pelExiste) {
        await page.keyboard.press('Escape')
        await attendre(page, 150)
      }
      const bd = await bande(page)
      j.cas(`${T} · B2 · la pellicule tient dans la bande basse (≤ 80 px, au bas, dans la largeur, hors des barres)`, 'bande basse', bd, bandeOk(bd))

      /* ══ C. LES CARTES ══ */
      const c0 = await cartes(page)
      const tailles = c0.every((c) => Math.abs(c.w - 112) <= 4 && Math.abs(c.h - 56) <= 4)
      j.cas(`${T} · C1 · 3 prédéfinis + 3 repères, cartes ~112×56, nom à 13 px`, '6 cartes, 112×56, 13px',
        { n: c0.length, tailles: c0.map((c) => `${c.w}×${c.h}`).join(' '), police: [...new Set(c0.map((c) => c.police))] },
        c0.length === 6 && tailles && c0.every((c) => c.police === '13px'))
      j.cas(`${T} · C2 · ordre de la bande : Origine · Session · Vue globale · Loin · Coin · Départ`, 'origine,session,globale,r' + loin.id + ',r' + coin.id + ',r' + depart.id,
        c0.map((c) => c.cle).join(), c0.map((c) => c.cle).join() === `origine,session,globale,r${loin.id},r${coin.id},r${depart.id}`)
      // La vue courante est celle de « Loin » (posé en dernier) : c'est elle, la bleue.
      const ici0 = c0.filter((c) => c.ici).map((c) => c.cle)
      j.cas(`${T} · C3 · une seule carte bleue, celle du repère où l'on est (Loin)`, `[r${loin.id}]`, ici0, ici0.length === 1 && ici0[0] === `r${loin.id}`)
      const bleu = c0.find((c) => c.ici)
      j.cas(`${T} · C4 · la carte « ici » est BLEUE (liseré accent 2 px)`, 'rgb(10, 132, 255) 2px', bleu ? `${bleu.contour} ${bleu.contourW}` : null,
        bleu !== undefined && bleu.contour === 'rgb(10, 132, 255)' && bleu.contourW === '2px')
      // « + » : une carte de plus, avec sa vignette, et c'est elle la bleue.
      const avantPlus = (await page.evaluate(() => window.__encre.reperes().reperes.length))
      const poseAvantPlus = await poseEcran(page)
      const msPlus = await page.evaluate(() => {
        const b = document.getElementById('pel-ajouter')
        if (b === null) return null
        const t = performance.now()
        b.click()
        return +(performance.now() - t).toFixed(1)
      })
      await attendre(page, 250)
      const c1 = await cartes(page)
      const apresPlus = await page.evaluate(() => window.__encre.reperes().reperes)
      const neuf = apresPlus[0]
      const carteNeuve = neuf === undefined ? undefined : c1.find((c) => c.id === neuf.id)
      j.cas(`${T} · C5 · « + » pose un repère sur la vue : une carte de plus, en tête des repères, avec sa vignette`, '+1 repère, +1 carte, image',
        { reperes: apresPlus.length - avantPlus, cartes: c1.length - c0.length, vignette: carteNeuve?.img ?? null, ms: msPlus },
        apresPlus.length - avantPlus === 1 && c1.length - c0.length === 1 && carteNeuve?.img === 'data:image/jpeg' && c1[3]?.id === neuf?.id)
      j.note(`${T} · coût du « + » (pose + vignette, synchrone, dans la page) : ${msPlus} ms`)
      const tv = neuf === undefined ? null : await teintesVignette(page, neuf.id)
      j.cas(`${T} · C5b · la vignette DÉCODÉE est la vue (≥ 224 px, plusieurs teintes, aucune à 99,5 %)`, '≥ 3 teintes, dominante < 0,995', tv, nonUniforme(tv))
      const poseApresPlus = await poseEcran(page)
      j.cas(`${T} · C5c · la capture rend l'écran tel quel : caméra ET renderer identiques au bit avant/après le « + »`, 'identiques',
        poseApresPlus === poseAvantPlus ? 'identiques' : { avant: poseAvantPlus, apres: poseApresPlus }, poseApresPlus === poseAvantPlus && (await existe(page, '#pellicule')))
      const ici1 = c1.filter((c) => c.ici).map((c) => c.cle)
      j.cas(`${T} · C6 · après « + », la bleue est le repère NEUF (pas « Loin », posé au même endroit)`, neuf ? `[r${neuf.id}]` : '?', ici1,
        neuf !== undefined && ici1.length === 1 && ici1[0] === `r${neuf.id}`)
      const longs = await nombresLongs(page, '#pellicule, #topbar, #reperes')
      j.cas(`${T} · C7 · aucun « ×<nombre long> » visible (pellicule, barre)`, '[]', longs, longs.length === 0 && (await existe(page, '#pellicule')))
      // L'échelle au survol, en clair, sur un repère profond.
      await page.evaluate(([w, h]) => {
        const c = window.__encre.camera
        c.zoomAtDirect(w / 2, h / 2, 298896681 / c.tzoom)
        window.__encre.reperesOps.ajouter('Profond')
      }, [W, H])
      await attendre(page, 250)
      const prof = (await cartes(page)).find((c) => c.titre.startsWith('Profond'))
      j.cas(`${T} · C8 · l'échelle d'un repère ×298 896 681 est au survol, en clair (« ×3,0·10⁸ »)`, 'title contient ×3,0·10⁸', prof?.titre ?? null,
        prof !== undefined && prof.titre.includes('×3,0·10⁸'))
      const longs2 = await nombresLongs(page, '#pellicule, #topbar')
      j.cas(`${T} · C9 · … et aucun « ×298896681 » n'est visible`, '[]', longs2, longs2.length === 0 && prof !== undefined)
      await capture(page, T, '2-cartes')

      /* ══ D. LE VOL ══ */
      // Captures seulement (AVANT, sans pellicule) : le même voyage depuis la
      // rangée du panneau, pour voir ce qu'il masque pendant le vol.
      if (!pelExiste && CAPTURES !== null) {
        if (!(await page.evaluate(() => document.getElementById('reperes').classList.contains('ouvert')))) await page.click('#btn-reperes')
        await attendre(page, 200)
        const rangee = page.locator('#rep-liste .rep-rangee[data-stack] .rep-nom', { hasText: 'Départ' }).first()
        if (await rangee.count() > 0) {
          await rangee.click()
          await attendre(page, 300)
          await capture(page, T, '3-vol')
          await attendreArrivee(page)
          await capture(page, T, '4-arrivee')
        }
        await page.keyboard.press('Escape')
        await attendre(page, 150)
      }
      const lances0 = await vols(page)
      const okCarte = await existe(page, `#pel-defile .pel-carte[data-id="${depart.id}"]`)
      if (okCarte) await page.click(`#pel-defile .pel-carte[data-id="${depart.id}"]`)
      await attendre(page, 30)
      const lances1 = await vols(page)
      const volD = await enVol(page)
      j.cas(`${T} · D1 · taper une carte LANCE le vol (A36/P1)`, 'vol actif, +1 vol lancé', { vol: volD, lances: lances1 - lances0 }, okCarte && volD && lances1 - lances0 === 1)
      await attendre(page, 300)
      const pendant = await page.evaluate((id) => {
        const p = document.getElementById('pellicule')
        const c = document.querySelector(`#pel-defile .pel-carte[data-id="${id}"]`)
        if (p === null || c === null) return null
        const r = c.getBoundingClientRect()
        const sous = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return { opacite: Number(getComputedStyle(p).opacity), touche: sous !== null && p.contains(sous), vol: window.__encre.vol().actif }
      }, depart.id)
      j.cas(`${T} · D2 · PENDANT le vol la pellicule est effacée (opacité ≈ 0) et un tap ne la touche pas`, 'opacité ≤ 0,05, pas de hit, vol en cours',
        pendant, pendant !== null && pendant.vol && pendant.opacite <= 0.05 && !pendant.touche)
      if (pelExiste) await capture(page, T, '3-vol')
      await attendreArrivee(page)
      const apres = await page.evaluate((id) => {
        const p = document.getElementById('pellicule')
        const c = document.querySelector(`#pel-defile .pel-carte[data-id="${id}"]`)
        if (p === null || c === null) return null
        const r = c.getBoundingClientRect()
        const sous = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return { opacite: Number(getComputedStyle(p).opacity), touche: sous !== null && p.contains(sous) }
      }, depart.id)
      j.cas(`${T} · D3 · à l'ARRIVÉE elle revient (opacité 1, on peut la toucher)`, 'opacité 1, hit', apres, apres !== null && apres.opacite >= 0.99 && apres.touche)
      const pose = await surLeRepere(page, depart.id)
      j.cas(`${T} · D4 · la caméra est arrivée sur le repère (nœud, ≤ 1 px écran, zoom)`, 'sur « Départ »', pose, pose.ok)
      const iciD = (await cartes(page)).filter((c) => c.ici).map((c) => c.cle)
      j.cas(`${T} · D5 · la carte bleue est celle du repère atteint, et elle seule`, `[r${depart.id}]`, iciD, iciD.length === 1 && iciD[0] === `r${depart.id}`)
      if (pelExiste) await capture(page, T, '4-arrivee')
      await page.evaluate(() => window.__encre.camera.panBy(240, 0))
      await attendre(page, 700)
      const iciP = (await cartes(page)).filter((c) => c.ici).map((c) => c.cle)
      j.cas(`${T} · D6 · après un pan de la main, plus aucune carte bleue (l'indicateur ne ment pas)`, '[]', iciP, iciP.length === 0 && (await existe(page, '#pellicule')))

      /* ══ E. LE CLAVIER ══ */
      // Retour sur « Coin » (au milieu de la bande des repères), puis ← / →.
      if (await existe(page, `#pel-defile .pel-carte[data-id="${coin.id}"]`)) {
        await page.click(`#pel-defile .pel-carte[data-id="${coin.id}"]`)
        await attendreArrivee(page)
      }
      const ordre = (await cartes(page)).filter((c) => c.id !== null).map((c) => c.id)
      const k = ordre.indexOf(coin.id)
      const l0 = await vols(page)
      await page.keyboard.press('ArrowRight')
      await attendre(page, 40)
      const l1 = await vols(page)
      await attendreArrivee(page)
      const versD = ordre[k + 1]
      const poseD = versD === undefined ? { ok: false } : await surLeRepere(page, versD)
      const iciD2 = (await cartes(page)).filter((c) => c.ici).map((c) => c.id)
      j.cas(`${T} · E1 · → va au repère SUIVANT de la bande (vol, arrivée, carte bleue)`, { repere: versD },
        { vols: l1 - l0, arrivee: poseD.ok, ici: iciD2 }, k >= 0 && l1 - l0 === 1 && poseD.ok && iciD2.length === 1 && iciD2[0] === versD)
      await page.keyboard.press('ArrowLeft')
      await attendre(page, 40)
      await attendreArrivee(page)
      const poseG = await surLeRepere(page, coin.id)
      j.cas(`${T} · E2 · ← revient au repère PRÉCÉDENT`, { repere: coin.id }, poseG, k >= 0 && poseG.ok)
      // ← ← RAPIDE (garde TP1) : la 2e flèche tombe PENDANT le vol de la 1re,
      // la base est la destination — on finit sur le 2e voisin, pas le 1er.
      if (await existe(page, `#pel-defile .pel-carte[data-id="${depart.id}"]`)) {
        await page.click(`#pel-defile .pel-carte[data-id="${depart.id}"]`)
        await attendreArrivee(page)
      }
      const ordre2 = (await cartes(page)).filter((c) => c.id !== null).map((c) => c.id)
      const kD = ordre2.indexOf(depart.id)
      const lD = await vols(page)
      await page.keyboard.press('ArrowLeft')
      await attendre(page, 200)
      const volPendant = await enVol(page)
      await page.keyboard.press('ArrowLeft')
      await attendre(page, 40)
      const lD2 = await vols(page)
      await attendreArrivee(page)
      const vise2 = ordre2[kD - 2]
      const pose2 = vise2 === undefined ? { ok: false } : await surLeRepere(page, vise2)
      j.cas(`${T} · E5 · ← ← à 200 ms (la 2e PENDANT le vol) : on finit sur le 2e voisin`, { repere: vise2, prémisse: 'vol en cours à la 2e flèche' },
        { volALa2e: volPendant, vols: lD2 - lD, arrivee: pose2 }, kD >= 2 && volPendant && lD2 - lD === 2 && pose2.ok)
      // « + » EN PLEIN VOL (clic programmatique : le chemin d'un Entrée au
      // clavier ou d'un script) : jamais la vue du vol comme vignette.
      const nPV = await page.evaluate(() => window.__encre.reperes().reperes.length)
      // Vers « Départ » : jamais la vue où E5 a fini (Loin, ou Coin si E5 a
      // échoué) — sinon le vol se refuserait et le cas ne prouverait rien.
      if (await existe(page, `#pel-defile .pel-carte[data-id="${depart.id}"]`)) await page.click(`#pel-defile .pel-carte[data-id="${depart.id}"]`)
      await attendre(page, 200)
      const plusVol = await page.evaluate(() => {
        const vol = window.__encre.vol().actif
        document.getElementById('pel-ajouter')?.click()
        const r = window.__encre.reperes().reperes
        return { vol, id: r[0]?.id ?? null }
      })
      await attendre(page, 100)
      const carteVol = plusVol.id === null ? null : (await cartes(page)).find((c) => c.id === plusVol.id) ?? null
      const nPV2 = await page.evaluate(() => window.__encre.reperes().reperes.length)
      j.cas(`${T} · E6 · « + » en plein vol : pas de vignette (aplat), jamais la vue du vol`, 'vol en cours · carte sans image (ou refus)',
        { vol: plusVol.vol, poses: nPV2 - nPV, image: carteVol?.img ?? null },
        plusVol.vol && (nPV2 === nPV || (carteVol !== null && carteVol.img === null)))
      await attendreArrivee(page)
      // Dans un champ de saisie : la flèche est au champ.
      const l2 = await vols(page)
      await page.evaluate(() => {
        const i = document.createElement('input')
        i.type = 'text'
        i.id = 'banc-champ'
        i.value = 'abc'
        i.style.cssText = 'position:fixed;left:50%;top:40%;z-index:99'
        document.body.appendChild(i)
        i.focus()
        i.setSelectionRange(1, 1)
      })
      await page.keyboard.press('ArrowRight')
      await attendre(page, 80)
      const champ = await page.evaluate(() => {
        const i = document.getElementById('banc-champ')
        const r = { caret: i.selectionStart, focus: document.activeElement === i }
        i.remove()
        return r
      })
      const l3 = await vols(page)
      j.cas(`${T} · E3 · dans un champ de saisie, → reste au champ (aucun vol)`, 'caret 1→2, 0 vol', { ...champ, vols: l3 - l2 },
        champ.caret === 2 && champ.focus && l3 - l2 === 0 && (await existe(page, '#pellicule')))
      // Pellicule fermée : les flèches ne volent pas.
      await page.keyboard.press('Escape')
      await attendre(page, 120)
      const l4 = await vols(page)
      await page.keyboard.press('ArrowRight')
      await attendre(page, 80)
      const l5 = await vols(page)
      j.cas(`${T} · E4 · pellicule fermée, → ne change pas de repère`, '0 vol', { vols: l5 - l4, ouverte: (await etat(page)).ouverte },
        l5 - l4 === 0 && (await existe(page, '#pellicule')))

      /* ══ F. ⚙ — LA GESTION ══ */
      await ouvrirPellicule(page)
      if (!(await existe(page, '#pel-gerer')) && (await existe(page, '#pel-menu'))) {
        // TP2 : la gestion est le MENU de la carte, ouvert par le clic droit.
        const okCarte = await existe(page, `#pel-defile .pel-carte[data-id="${depart.id}"]`)
        if (okCarte) await page.click(`#pel-defile .pel-carte[data-id="${depart.id}"]`, { button: 'right' })
        await attendre(page, 250)
        const g = await page.evaluate((id) => {
          const m = document.getElementById('pel-menu')
          const pel = document.getElementById('pellicule')
          const r = m.getBoundingClientRect()
          const rp = pel.getBoundingClientRect()
          const c = document.querySelector(`#pel-defile .pel-carte[data-id="${id}"]`)
          return {
            ouvert: !m.hidden && r.width > 0,
            dedans: r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth,
            auDessus: r.bottom <= rp.top + 1,
            pellicule: pel.classList.contains('ouvert'),
            indicateur: c?.getAttribute('aria-expanded') === 'true',
            gerer: document.getElementById('pel-gerer') !== null || document.getElementById('reperes') !== null,
            rangees: [...m.querySelectorAll('button')].map((b) => b.textContent.trim()),
            poser: document.getElementById('pel-ajouter')?.checkVisibility() === true,
            predefinis: document.querySelectorAll('#pel-defile .pel-carte.predefini').length,
            lienVue: document.querySelector('#hub-vue-partager #rep-lien') !== null,
          }
        }, depart.id)
        j.cas(`${T} · F1 · (TP2) le clic droit sur une carte ouvre son MENU de gestion, DANS l'écran, au-dessus de la pellicule restée ouverte`, 'ouvert, dedans, au-dessus, pellicule ouverte',
          g, okCarte && g.ouvert && g.dedans && g.auDessus && g.pellicule)
        j.cas(`${T} · F2 · (TP2) ⚙ et l'ancien panneau sont retirés ; la carte porte l'indicateur tant que son menu est ouvert`, 'aria-expanded · pas de ⚙', { indicateur: g.indicateur, gerer: g.gerer }, g.indicateur && !g.gerer)
        j.cas(`${T} · F3 · (TP2) rien ne se perd : menu (renommer, mettre à jour, dupliquer, lien, ranger, supprimer), « + », 3 prédéfinis, lien de la vue dans Partager`, 'tout présent',
          g, ['Renommer', 'Mettre à jour avec la vue', 'Dupliquer', 'Copier le lien', 'Ranger dans… ›', 'Supprimer'].every((x) => g.rangees.includes(x)) && g.poser && g.predefinis === 3 && g.lienVue)
        await capture(page, T, '5-gestion')
        await page.keyboard.press('Escape')
        await attendre(page, 150)
        const ef1 = await page.evaluate(() => ({ menu: document.getElementById('pel-menu').hidden === false, pellicule: document.getElementById('pellicule').classList.contains('ouvert') }))
        await page.keyboard.press('Escape')
        await attendre(page, 150)
        const ef2 = await page.evaluate(() => ({ menu: document.getElementById('pel-menu').hidden === false, pellicule: document.getElementById('pellicule').classList.contains('ouvert') }))
        const ebtn = await etat(page)
        j.cas(`${T} · F4 · (TP2) Échap ferme le menu SEUL, un second Échap la pellicule ; l'icône s'éteint`, 'menu fermé + pellicule ouverte, puis tout fermé',
          { premier: ef1, second: ef2, btn: ebtn.btnOuvert || ebtn.btnActif }, !ef1.menu && ef1.pellicule && !ef2.menu && !ef2.pellicule && !ebtn.btnOuvert && !ebtn.btnActif)
      } else {
        await ouvrirPellicule(page)
        const okGerer = await existe(page, '#pel-gerer')
        if (okGerer) await page.click('#pel-gerer')
        await attendre(page, 250)
        const g = await page.evaluate(() => {
          const p = document.getElementById('reperes')
          const pel = document.getElementById('pellicule')
          const r = p.getBoundingClientRect()
          const rp = pel?.getBoundingClientRect()
          const rangees = [...p.querySelectorAll('#rep-liste .rep-rangee:not(.predefini)')]
          return {
            ouvert: p.classList.contains('ouvert'),
            dedans: r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth,
            auDessus: rp !== undefined && r.bottom <= rp.top + 1,
            pellicule: pel?.classList.contains('ouvert') === true,
            pastille: document.getElementById('pel-gerer')?.classList.contains('ouvert') === true,
            gestion: ['rep-ajouter', 'rep-dossier', 'rep-lien'].every((id) => document.getElementById(id)?.checkVisibility() === true),
            rangees: rangees.length,
            boutons: rangees.every((x) => x.querySelectorAll('.rep-actions button').length === 3),
            predefinis: p.querySelectorAll('#rep-liste .rep-rangee.predefini').length,
          }
        })
        j.cas(`${T} · F1 · ⚙ ouvre le panneau de gestion, DANS l'écran, au-dessus de la pellicule restée ouverte`, 'ouvert, dedans, au-dessus, pellicule ouverte',
          g, okGerer && g.ouvert && g.dedans && g.auDessus && g.pellicule)
        j.cas(`${T} · F2 · ⚙ porte la pastille tant que la gestion est ouverte`, '.ouvert', g.pastille, okGerer && g.pastille)
        j.cas(`${T} · F3 · rien ne se perd : poser, dossier, lien de la vue ; 3 prédéfinis ; par rangée recentrer · lien · supprimer`, 'tout présent',
          g, g.gestion && g.predefinis === 3 && g.rangees >= 4 && g.boutons)
        await capture(page, T, '5-gestion')
        await page.keyboard.press('Escape')
        await attendre(page, 150)
        const ef = await page.evaluate(() => ({ panneau: document.getElementById('reperes').classList.contains('ouvert'), pellicule: document.getElementById('pellicule')?.classList.contains('ouvert') ?? null }))
        const ebtn = await etat(page)
        j.cas(`${T} · F4 · Échap ferme la gestion ET la pellicule, l'icône s'éteint`, 'tout fermé', { ...ef, btn: ebtn.btnOuvert || ebtn.btnActif },
          !ef.panneau && ef.pellicule === false && !ebtn.btnOuvert && !ebtn.btnActif)

      }

      /* ══ G. LE DÉFILEMENT ══ */
      await page.evaluate(() => { for (let i = 0; i < 24; i++) window.__encre.reperesOps.ajouter('Rangée ' + i) })
      await ouvrirPellicule(page)
      await attendre(page, 150)
      const d0 = await page.evaluate(() => {
        const d = document.getElementById('pel-defile')
        if (d === null) return null
        const s = getComputedStyle(d)
        return { deborde: d.scrollWidth > d.clientWidth, x: d.scrollLeft, touch: s.touchAction, ox: s.overflowX, zoom: window.__encre.camera.tzoom }
      })
      if (d0 !== null) {
        const r = await page.evaluate(() => { const b = document.getElementById('pel-defile').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2] })
        await page.mouse.move(r[0], r[1])
        await page.mouse.wheel(0, 300)
        await attendre(page, 250)
      }
      const d1 = await page.evaluate(() => {
        const d = document.getElementById('pel-defile')
        return d === null ? null : { x: d.scrollLeft, zoom: window.__encre.camera.tzoom }
      })
      j.cas(`${T} · G1 · molette verticale sur la pellicule = défilement HORIZONTAL, la toile ne zoome pas`, 'scrollLeft > 0, zoom inchangé',
        { avant: d0, apres: d1 }, d0 !== null && d0.deborde && d1.x > d0.x && d1.zoom === d0.zoom)
      j.cas(`${T} · G2 · défilement au doigt permis (touch-action: pan-x, overflow-x: auto)`, 'pan-x · auto', d0 === null ? null : `${d0.touch} · ${d0.ox}`,
        d0 !== null && d0.touch === 'pan-x' && d0.ox === 'auto')

      /* ══ H. LE REPOS ══ */
      const repos = await page.evaluate(() => new Promise((ok) => {
        const p = document.getElementById('pellicule')
        if (p === null) return ok(null)
        let n = 0
        const mo = new MutationObserver((l) => { n += l.length })
        mo.observe(p, { subtree: true, childList: true, attributes: true, characterData: true })
        setTimeout(() => { mo.disconnect(); ok(n) }, 1000)
      }))
      j.cas(`${T} · H1 · pellicule ouverte au repos : 0 mutation en 1 s`, 0, repos, repos === 0)
      await page.evaluate(() => {
        const p = document.getElementById('pellicule')
        window.__mutPel = 0
        if (p === null) return
        window.__moPel = new MutationObserver((l) => { window.__mutPel += l.length })
        window.__moPel.observe(p, { subtree: true, childList: true, attributes: true, characterData: true })
      })
      await geste(cdp, segment(W * 0.35, H * 0.4, W * 0.6, H * 0.45, 40, 0.6), { type: 'pen' })
      await attendre(page, 150)
      const mutTrait = await page.evaluate(() => { window.__moPel?.disconnect(); return window.__mutPel })
      j.cas(`${T} · H2 · pendant un trait, pellicule ouverte : 0 mutation de la pellicule`, 0, mutTrait, mutTrait === 0 && (await existe(page, '#pellicule')))
      // Pan et zoom CONTINUS, pellicule ouverte (et une carte bleue à éteindre) :
      // les écritures restent bornées (suivi ≤ 10 Hz, écrites au changement).
      if (await existe(page, `#pel-defile .pel-carte[data-id="${coin.id}"]`)) {
        await page.click(`#pel-defile .pel-carte[data-id="${coin.id}"]`)
        await attendreArrivee(page)
      }
      await page.evaluate(() => {
        const p = document.getElementById('pellicule')
        window.__mutPan = 0
        if (p === null) return
        window.__moPan = new MutationObserver((l) => { window.__mutPan += l.length })
        window.__moPan.observe(p, { subtree: true, childList: true, attributes: true, characterData: true })
      })
      const camPan0 = await page.evaluate(() => ({ x: window.__encre.camera.tx, z: window.__encre.camera.tzoom }))
      const tPan = Date.now()
      await page.mouse.move(W * 0.5, H * 0.45)
      for (let i = 0; i < 40; i++) {
        if (i % 2 === 0) await page.mouse.wheel(14, 9)
        else {
          await page.keyboard.down('Control')
          await page.mouse.wheel(0, i % 4 === 1 ? -6 : 6)
          await page.keyboard.up('Control')
        }
        await attendre(page, 30)
      }
      await attendre(page, 300)
      const dureePan = (Date.now() - tPan) / 1000
      const pan = await page.evaluate(() => { window.__moPan?.disconnect(); return { mut: window.__mutPan, x: window.__encre.camera.tx, z: window.__encre.camera.tzoom } })
      const parS = +(pan.mut / dureePan).toFixed(1)
      j.cas(`${T} · H3 · pan + zoom continus ${dureePan.toFixed(1)} s, pellicule ouverte : mutations bornées (≤ 10/s)`, '≤ 10/s, caméra déplacée',
        { mutations: pan.mut, parS, dx: +(pan.x - camPan0.x).toFixed(2), z: [camPan0.z, pan.z] },
        parS <= 10 && (pan.x !== camPan0.x || pan.z !== camPan0.z) && (await existe(page, '#pellicule')))

      /* ══ I. LA PASTILLE DE ROTATION, au coin bas : elle monte au-dessus ══ */
      // Le canevas penché par le geste de la main (R tenu + glisser), pas par
      // l'API : c'est le geste qui allume la pastille.
      await ouvrirPellicule(page)
      // Ancre au centre, bras de 200 px balayé sur 0,5 rad (le geste de
      // `banc-rotation-selection`) : l'angle suit le bras autour du posé.
      {
        const cx = W / 2, cy = H / 2, R = 200
        await page.keyboard.down('r')
        await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' })
        for (let i = 0; i <= 20; i++) {
          const t = (i / 20) * 0.5
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx + Math.cos(t) * R, y: cy + Math.sin(t) * R, button: 'left', buttons: 1, pointerType: 'mouse' })
        }
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx + Math.cos(0.5) * R, y: cy + Math.sin(0.5) * R, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' })
        await page.keyboard.up('r')
      }
      await attendre(page, 200)
      const releveRot = () => page.evaluate(() => {
        const pr = document.getElementById('pastille-rot').getBoundingClientRect()
        const pel = document.getElementById('pellicule')
        // TP2 : ⚙ retiré — c'est le BOUT de la bande (ses dernières cartes) qui
        // doit rester touchable sous la pastille.
        const g = document.getElementById('pel-gerer')
        const d = document.getElementById('pel-defile')
        const a = document.getElementById('pel-ajouter')
        if (pel === null || (g === null && d === null) || a === null) return { penche: !window.__encre.rotation().droit, pellicule: false }
        const r = pel.getBoundingClientRect()
        const touche = (b) => { const x = b.getBoundingClientRect(); const s = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2); return s !== null && b.contains(s) }
        const toucheBout = (b) => { const x = b.getBoundingClientRect(); const s = document.elementFromPoint(x.right - 12, x.top + x.height / 2); return s !== null && b.contains(s) }
        return {
          penche: !window.__encre.rotation().droit,
          visible: window.__encre.rotation().pastilleVisible,
          chevauche: pr.width > 0 && pr.left < r.right && r.left < pr.right && pr.top < r.bottom && r.top < pr.bottom,
          gerer: g !== null ? touche(g) : toucheBout(d), ajouter: touche(a), pellicule: pel.classList.contains('ouvert'),
        }
      })
      const rotOk = (r) => r.penche && r.visible && r.pellicule && !r.chevauche && r.gerer && r.ajouter
      const rot = await releveRot()
      j.cas(`${T} · I1 · canevas penché, pellicule ouverte : la pastille de rotation est AU-DESSUS de la bande, ⚙ et « + » restent touchables`,
        'pastille visible, hors de la pellicule, ⚙ et + touchables', rot, rotOk(rot))
      // Contre-preuve : la pastille rendue à son coin d'avant (14 px du bas).
      await page.evaluate(() => {
        const st = document.createElement('style')
        st.id = 'banc-sabot-rot'
        st.textContent = '#pastille-rot { bottom: 14px !important; }'
        document.head.appendChild(st)
      })
      const rotS = await releveRot()
      await page.evaluate(() => document.getElementById('banc-sabot-rot')?.remove())
      j.cas(`${T} · ⊘6 · pastille rendue à son coin d'avant : l'oracle I1`, 'hors de la pellicule, ⚙ et + touchables', rotS, rotOk(rotS), { contrePreuve: true })
      await page.evaluate(() => window.__encre.redresser())
      await attendre(page, 100)

      /* ══ CONTRE-PREUVES ══ */
      await page.evaluate(() => {
        const s = document.createElement('style')
        s.id = 'banc-sabot'
        s.textContent = '#pellicule { height: 400px !important; }'
        document.head.appendChild(s)
      })
      await attendre(page, 100)
      const cvS = await couverture(page)
      j.cas(`${T} · ⊘1 · pellicule forcée à 400 px : l'oracle de couverture`, 'aucun élément', cvS, cvS.couvre.length === 0, { contrePreuve: true })
      const bdS = await bande(page)
      j.cas(`${T} · ⊘2 · pellicule forcée à 400 px : l'oracle de la bande basse`, 'bande basse', bdS, bandeOk(bdS), { contrePreuve: true })
      await page.evaluate(() => {
        document.getElementById('banc-sabot').textContent = '#pellicule.en-vol { opacity: 1 !important; pointer-events: auto !important; transition: none !important; }'
      })
      const okC = await existe(page, `#pel-defile .pel-carte[data-id="${depart.id}"]`)
      if (okC) await page.click(`#pel-defile .pel-carte[data-id="${depart.id}"]`)
      await attendre(page, 300)
      const pS = await page.evaluate((id) => {
        const p = document.getElementById('pellicule')
        const c = document.querySelector(`#pel-defile .pel-carte[data-id="${id}"]`)
        if (p === null || c === null) return null
        const r = c.getBoundingClientRect()
        const sous = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return { opacite: Number(getComputedStyle(p).opacity), touche: sous !== null && p.contains(sous), vol: window.__encre.vol().actif }
      }, depart.id)
      j.cas(`${T} · ⊘3 · effacement neutralisé : l'oracle « invisible pendant le vol »`, 'opacité ≤ 0,05, pas de hit', pS,
        pS !== null && pS.vol && pS.opacite <= 0.05 && !pS.touche, { contrePreuve: true })
      await page.evaluate(() => document.getElementById('banc-sabot').remove())
      await attendreArrivee(page)
      const iciS = await page.evaluate(() => {
        const c = [...document.querySelectorAll('#pel-defile .pel-carte[data-id]')]
        const libre = c.find((x) => !x.classList.contains('ici'))
        libre?.classList.add('ici')
        return [...document.querySelectorAll('#pel-defile .pel-carte.ici')].map((x) => x.dataset.cle)
      })
      j.cas(`${T} · ⊘4 · une seconde carte forcée bleue : l'oracle « une seule, la bonne »`, `[r${depart.id}]`, iciS,
        iciS.length === 1 && iciS[0] === `r${depart.id}`, { contrePreuve: true })
      const longS = await page.evaluate(() => {
        const s = document.createElement('span')
        s.textContent = '×298896681'
        s.className = 'pel-nom'
        document.querySelector('#pel-defile .pel-carte')?.appendChild(s)
        return null
      })
      void longS
      const longsS = await nombresLongs(page, '#pellicule, #topbar')
      j.cas(`${T} · ⊘5 · « ×298896681 » glissé dans la pellicule : l'oracle des nombres longs`, '[]', longsS, longsS.length === 0, { contrePreuve: true })

      // Contre-preuve d'ÉTAT : une restauration de caméra faussée d'un pas
      // (5 unités) pendant la capture du « + » — l'oracle C5c doit le voir.
      await page.evaluate(() => {
        const c = window.__encre.camera
        window.__restaurerVrai = c.restaurerPose
        c.restaurerPose = function (p) { return window.__restaurerVrai.call(this, { ...p, x: p.x + 5, tx: p.tx + 5 }) }
      })
      const poseS0 = await poseEcran(page)
      await page.evaluate(() => document.getElementById('pel-ajouter')?.click())
      await attendre(page, 100)
      const poseS1 = await poseEcran(page)
      await page.evaluate(() => { window.__encre.camera.restaurerPose = window.__restaurerVrai })
      j.cas(`${T} · ⊘7 · restauration de caméra faussée pendant le « + » : l'oracle C5c`, 'identiques',
        poseS1 === poseS0 ? 'identiques' : 'différentes', poseS1 === poseS0 && (await existe(page, '#pellicule')), { contrePreuve: true })

      j.cas(`${T} · Z · aucune erreur de page`, '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
