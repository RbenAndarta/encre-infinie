/**
 * BANC DE LA GOMME COMME PROCREATE (bloc 7, P1 de `docs/ui-procreate/1-brosses-studio-gomme.md` § C)
 * — Peindre et Gomme ouvrent LA MÊME bibliothèque ; chaque outil retient SA brosse.
 *
 * Sous la gomme, le panneau « Gomme » (bandeau Pixel | Trait entier de TG) montre
 * les familles et les cartes de brosses, avec le rayon « Gomme » en tête (la carte
 * Gomme, le défaut). Choisir une carte donne sa FORME à la gomme (embout,
 * effilage, pointe, réponse à la pression, lissage) sans quitter l'outil ni
 * toucher la brosse de peinture ; la gomme garde sa TAILLE. Brosse et mode de la
 * gomme sont persistés. En Trait entier, la forme ne s'applique pas (disque) : les
 * cartes sont atténuées et une note le dit.
 *
 * Par les VRAIS contrôles (bouton Gomme, onglets de famille, cartes, bandeau,
 * barre latérale, Studio), Chrome headless, lu AU DOCUMENT et AUX PIXELS EXPORTÉS :
 *  (A) PANNEAU — sous la gomme : familles de brosses visibles, « Gomme » en tête
 *      et ouverte, carte Gomme active ;
 *  (B) CHOIX — une carte tapée sous la gomme : l'outil reste la gomme, la carte
 *      s'allume, la brosse de PEINTURE (réglages, dernière brosse, brosse active
 *      persistée, récentes) ne bouge pas ; chaque carte de deux familles, tapée :
 *      jamais d'outil changé (le piège de TG ne revient pas) ;
 *  (C) MOTEUR — au bout d'un passage logé dans l'encre : l'embout
 *      « Rectangulaire » du Studio de la gomme creuse un bout DROIT ; le Marqueur
 *      emprunté (carte plate) un bout ARRONDI — sous la gomme, une carte plate est
 *      arrondie (l'export vectoriel ne sait pas gommer un bout carré) — ; la carte
 *      Gomme (ronde), un bout ARRONDI ; la hauteur de l'encoche est la taille de la
 *      GOMME (30), pas celle du Marqueur (18) ; la gomme qui emprunte le STYLO
 *      (fuseaux) s'EFFILE vers le bout, la carte Gomme non ; au relâché, jamais
 *      moins effacé que l'aperçu ;
 *  (Q) COIN DU CAP CARRÉ — une touche d'encre dans un coin du cap, hors du
 *      disque : l'aperçu l'efface, et elle NE REVIENT PAS au relâché (refus
 *      « embout plat », bande gardée) — par l'embout du Studio, le seul chemin
 *      plat restant ; le même coin sous une gomme RONDE est découpé sans refus ;
 *  (U) ⌘Z / ⇧⌘Z du passage plat ;
 *  (M) LE REFUS « EMBOUT PLAT » NE DÉBORDE PAS — une traversée pleine à la gomme
 *      RONDE (carte Gomme, Stylo technique, Marqueur arrondi) se matérialise comme
 *      avant (découpe, aucune bande) ; à l'embout du Studio, la bande est gardée ;
 *      au PDF (Quartz), l'encoche du Marqueur change, celle de la bande non ;
 *  (N) NOTE — « Bout arrondi sous la gomme… » au panneau et au Studio sous une
 *      carte plate, pas sous une ronde ;
 *  (D) PEINTURE — après le choix, la Brosse rend le Stylo, et son trait est rond,
 *      à sa taille ;
 *  (S) BOUT GOMME du stylet — sous le pinceau, il gomme avec la forme empruntée ;
 *  (K) PERSISTANCE — brosse et mode de la gomme reviennent au rechargement
 *      (modèle, carte allumée, Studio) ;
 *  (T) TRAIT ENTIER — note visible, liste atténuée (0,45), cartes encore
 *      cliquables, et la zone de touche est le disque de la gomme quelle que soit
 *      la forme (le même coup retire le même trait, à 25 px ; rien à 45 px) ;
 *  (R) STUDIO — sous une forme empruntée, les réglages de forme de la carte Gomme
 *      sont atténués et la note nomme la brosse ; la section Gomme lit la forme.
 *
 * ⚠️ LE BOUT PLAT SE MESURE SUR UN GESTE SANS PAUSE. Un trait (de peinture aussi)
 * qui finit sur une pause a un bout rond : la ligne lissée de l'échantillonnage v2
 * rejoint la main par une file de sous-points qui posent chacun leur disque —
 * défaut distinct, signalé, hors de ce banc. Les passages ici finissent en mouvement.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : le bout droit lu sur la carte
 * Gomme ; la touche du coin mordue par la gomme RONDE (elle est hors du disque) ; l'outil gardé lu sous une brosse ; la persistance lue après le retour à
 * la carte Gomme ; l'atténuation lue en Pixel.
 *
 * ROUGE SUR LA BASE (2bf32b9) : pas de bibliothèque sous la gomme, pas de forme
 * empruntée, mode non persisté, et le coin du cap carré REVIENT au relâché.
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4286/ npm run banc:gomme-bibliotheque
 *   ENCRE_CAPTURES=dossier …   captures (panneau, encoches, Studio)
 *
 * `?seed=1` : persistance du document coupée. Le stockage local (réglages de la
 * gomme) est celui d'un profil Chrome JETABLE, vidé avant chaque bloc.
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { frame, geste, jouer, ouvrir, refuserPortProtege, segment } from './harnais.mjs'
import { choisirOutil, obstacle, recharger, reglerTaille, verrouEpaisseur } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-gomme-bibliotheque')
if (new URL(BASE).port === '7331') throw new Error('banc-gomme-bibliotheque : port protégé')
const CAPTURES = process.env.ENCRE_CAPTURES ?? null
if (CAPTURES !== null) mkdirSync(CAPTURES, { recursive: true })

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

const SEMIS = '?seed=1'
const TITRE_PIXEL = 'Efface au passage, comme un pinceau (façon Procreate)'
const TITRE_TRAIT = 'Retire le trait entier touché (gomme vectorielle)'
/** La gomme : 30 px. Le Marqueur d'usine en fait 18 — l'encoche dit laquelle sert. */
const GOMME = 30
const MARQUEUR_USINE = 18
/** Le bloc d'encre : trois traits de Pinceau verticaux, 32 px, jointifs. */
const BLOC_X = [690, 710, 730]
/** Le passage horizontal qui finit DANS le bloc, en mouvement (pas de pause). */
const PASSE_Y = 430
const PASSE_X0 = 560
const PASSE_X1 = 712
/** Les rangées où se lit le bout de l'encoche : à ±12 px de l'axe (rayon 15). */
const BOUT_DY = 12
/** Écart maximal des abscisses de bout pour un bout DROIT, minimal pour un ROND
 * (un demi-disque de rayon 15 recule de 6 px à 12 px de l'axe). */
const DROIT_MAX = 2
const ROND_MIN = 4
/** La colonne où se mesure la HAUTEUR de l'encoche (dans le bloc, hors du bout). */
const HAUTEUR_X = 690
/** La colonne de l'EFFILAGE : 6 px avant le bout du passage. Le Stylo d'usine y a
 * un fuseau de fin de 1,4 × 30 = 42 px — l'encoche n'y garde qu'une fraction de sa
 * hauteur ; une forme sans fuseau, sa hauteur pleine. */
const EFFILE_X = 706
const EFFILE_MAX = 0.5
/** Tolérance de hauteur, en px (anticrénelage, pression de la carte Gomme). */
const HAUTEUR_TOL = 4
/** « Jamais moins effacé que l'aperçu » : px effacés à l'aperçu et encrés après. */
const REVENU_MAX = 6
/** L'encre : un pixel SOMBRE (somme RGB < 150 ; l'anneau gris 0x666666 vaut 306). */
const SOMBRE = 150
/** Le papier, à l'APERÇU : un pixel CLAIR (somme > 600). Entre les deux — l'anneau
 * du curseur, posé sur l'encre comme sur le papier — le pixel n'est ni l'un ni
 * l'autre, et ne compte pas : l'anneau passerait sinon pour de l'encre effacée. */
const CLAIR = 600

/* ─────────────────────────────── outillage ─────────────────────────────── */

const reposer = async (page, ms = 400) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}
const panneauOuvert = (page) => page.evaluate(() => document.getElementById('brosses')?.classList.contains('ouvert') ?? false)
const studioOuvert = (page) => page.evaluate(() => document.getElementById('studio')?.classList.contains('ouvert') ?? false)
const vu = (page, sel) =>
  page.evaluate((s) => {
    const e = document.querySelector(s)
    return e !== null && e.getClientRects().length > 0
  }, sel)

/** Un document neuf ET un stockage local vide (réglages de la gomme compris). */
async function neuf(page) {
  await page.evaluate(() => localStorage.clear())
  await recharger(page, { query: SEMIS })
}

/** Le panneau de la gomme ouvert (la gomme choisie, puis un second tap). */
async function ouvrirPanneauGomme(page) {
  if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'eraser') {
    await page.click('#btn-gomme')
    await page.waitForTimeout(120)
  }
  for (let i = 0; i < 3 && !(await panneauOuvert(page)); i++) {
    await page.click('#btn-gomme')
    await page.waitForTimeout(150)
  }
  if (!(await panneauOuvert(page))) throw new Error('le panneau de la gomme ne s’ouvre pas')
  await frame(page, 2)
}
async function fermerPanneau(page) {
  for (let i = 0; i < 2 && (await panneauOuvert(page)); i++) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(120)
  }
}

/** Sous la gomme, panneau OUVERT : ouvre la famille puis tape la carte (par son
 * titre exact). Rend `true` si la carte a pu être tapée. */
async function taperCarteGomme(page, famille, titre) {
  const onglet = `#bib-rayon-${famille}`
  if (!(await vu(page, onglet))) return false
  await page.click(onglet)
  await page.waitForTimeout(120)
  const sel = titre === null ? '#bib-carte-gomme' : `#brosses .grille button[title="${titre}"]`
  if (!(await vu(page, sel))) return false
  // Déjà allumée : la retoucher ouvrirait le Studio (convention de TL) — rien à faire.
  if (await page.evaluate((s) => document.querySelector(s).classList.contains('actif'), sel)) return true
  await page.click(sel)
  await page.waitForTimeout(150)
  await frame(page, 2)
  return true
}

/** La forme de la gomme choisie par ses contrôles : panneau ouvert, famille,
 * carte, panneau refermé. `titre` null = la carte Gomme. */
async function formeGomme(page, famille, titre) {
  await ouvrirPanneauGomme(page)
  const ok = await taperCarteGomme(page, famille, titre)
  await fermerPanneau(page)
  return ok
}

/** Le mode au BANDEAU, panneau ouvert puis refermé. */
async function modeGomme(page, titre) {
  await ouvrirPanneauGomme(page)
  await page.click(`#bib-gomme-bandeau button[title="${titre}"]`)
  await page.waitForTimeout(120)
  await fermerPanneau(page)
  return page.evaluate(() => window.__encre.tools.eraserMode)
}

/** Ce que le modèle porte de la gomme et de la peinture. */
const modele = (page) =>
  page.evaluate(() => {
    const t = window.__encre.tools
    return {
      outil: t.tool,
      brosseGomme: t.eraserBrush ?? null,
      forme: typeof t.formeGomme === 'function' ? t.formeGomme() : null,
      mode: t.eraserMode,
      derniere: t.lastBrush,
      reglagesPeinture: JSON.stringify(t.settings),
      active: localStorage.getItem('encre-brosse-active-v1'),
      recentes: localStorage.getItem('encre-brosses-recentes-v1'),
      gommeAllumee: document.getElementById('btn-gomme').classList.contains('actif'),
    }
  })

/** Ce que le panneau montre, lu au RENDU. */
const lirePanneau = (page) =>
  page.evaluate(() => {
    const vu = (e) => e !== null && e.getClientRects().length > 0
    const p = document.getElementById('brosses')
    const onglets = [...p.querySelectorAll('.bib-colonnes [role="tab"]')].filter(vu)
    const cartes = [...p.querySelectorAll('.grille button')].filter(vu)
    const g = document.getElementById('bib-carte-gomme')
    return {
      titre: document.getElementById('bib-titre')?.textContent ?? null,
      familles: onglets.map((o) => o.dataset.rayon),
      ouverte: onglets.find((o) => o.classList.contains('actif'))?.dataset.rayon ?? null,
      cartes: cartes.map((c) => c.id || c.title),
      allumees: cartes.filter((c) => c.classList.contains('actif')).map((c) => c.id || c.title),
      carteGomme: vu(g),
      carteGommeActive: g?.classList.contains('actif') ?? false,
      note: vu(document.getElementById('bib-gomme-note')),
      opaciteListe: Number(getComputedStyle(document.getElementById('bib-cartes') ?? p).opacity),
    }
  })

/** Un trait de Pinceau par le vrai chemin (barre, taille), au stylet de confiance. */
async function pinceau(page, cdp, pts, taille) {
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, taille)
  await verrouEpaisseur(page, false)
  const g = await obstacle(page, pts)
  if (g !== null) throw new Error(`le trait ne va pas au canvas : ${g}`)
  await geste(cdp, pts, { type: 'pen' })
  await reposer(page, 250)
}

/** Le bloc d'encre : trois Pinceaux verticaux de 32 px, jointifs. */
async function bloc(page, cdp) {
  for (const x of BLOC_X) await pinceau(page, cdp, segment(x, 330, x, 530, 24, 1), 32)
}

/** Le MASQUE D'ENCRE d'une fenêtre [x0,y0,x1,y1] par l'EXPORT (le document). */
const masqueExport = (page, f) =>
  page.evaluate(
    async ([f, seuil]) => {
      const E = window.__encre
      const b = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!b.ok) return null
      const out = []
      for (let y = f[1]; y <= f[3]; y++) {
        for (let x = f[0]; x <= f[2]; x++) {
          const p = E.exportPixel(x, y)
          out.push(p !== null && p[0] + p[1] + p[2] < seuil ? 1 : 0)
        }
      }
      return out
    },
    [f, SOMBRE],
  )

/** Le même masque par la CAPTURE — le seul instrument qui voie l'APERÇU d'un coup
 * de gomme (leçon n°160 : l'export re-rend sans le ruban vif). Trois classes :
 * 1 encre (sombre), 0 papier (clair), 2 ni l'un ni l'autre (l'anneau). */
async function masqueEcran(page, f) {
  const w = f[2] - f[0] + 1
  const h = f[3] - f[1] + 1
  const buf = await page.screenshot({ type: 'png', clip: { x: f[0], y: f[1], width: w, height: h } })
  return page.evaluate(
    async ([b64, w, h, seuil, clair]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d', { willReadFrequently: true })
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, c.width, c.height).data
      const k = c.width / w
      const out = []
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (Math.min(c.height - 1, Math.round(y * k)) * c.width + Math.min(c.width - 1, Math.round(x * k))) * 4
          const v = d[i] + d[i + 1] + d[i + 2]
          out.push(v < seuil ? 1 : v > clair ? 0 : 2)
        }
      }
      return out
    },
    [buf.toString('base64'), w, h, SOMBRE, CLAIR],
  )
}
const compte = (m) => (m === null ? -1 : m.reduce((a, b) => a + (b === 1 ? 1 : 0), 0))
/** L'encre REVENUE : papier à l'aperçu (capture), encre après (export). */
function revenue(apercu, apres) {
  let n = 0
  for (let i = 0; i < apercu.length; i++) if (apercu[i] === 0 && apres !== null && apres[i] === 1) n++
  return n
}

/** La fenêtre du BOUT de l'encoche, et celle de sa HAUTEUR. */
const FEN_BOUT = [690, PASSE_Y - BOUT_DY, 740, PASSE_Y + BOUT_DY]
const FEN_HAUT = [HAUTEUR_X, PASSE_Y - 30, HAUTEUR_X, PASSE_Y + 30]
const FEN_EFFILE = [EFFILE_X, PASSE_Y - 30, EFFILE_X, PASSE_Y + 30]

/** Sur chaque rangée de la fenêtre du bout, la PREMIÈRE abscisse encrée à droite
 * du papier de l'encoche ; rend l'étendue (max − min) et la médiane. */
function bout(m) {
  const w = FEN_BOUT[2] - FEN_BOUT[0] + 1
  const xs = []
  for (let r = 0; r < m.length / w; r++) {
    let x = -1
    for (let c = 0; c < w; c++) {
      if (m[r * w + c] === 0) x = c
      else if (x >= 0) break
    }
    if (x >= 0) xs.push(FEN_BOUT[0] + x + 1)
  }
  if (xs.length === 0) return { etendue: -1, mediane: -1, n: 0 }
  const tri = [...xs].sort((a, b) => a - b)
  return { etendue: tri[tri.length - 1] - tri[0], mediane: tri[Math.floor(tri.length / 2)], n: xs.length }
}
/** La plus longue plage de papier d'une colonne (la hauteur de l'encoche). */
function plage(m) {
  let best = 0
  let cur = 0
  for (const v of m) {
    cur = v === 0 ? cur + 1 : 0
    if (cur > best) best = cur
  }
  return best
}

/** Le passage horizontal, posé SANS relâché, puis relâché : rend les masques
 * d'aperçu (capture) et d'après (export) du bout, et la hauteur exportée. */
async function passage(page, cdp, tag) {
  const pts = segment(PASSE_X0, PASSE_Y, PASSE_X1, PASSE_Y, 30, 0.6)
  const g = await obstacle(page, pts)
  if (g !== null) throw new Error(`le passage ne va pas au canvas : ${g}`)
  await geste(cdp, pts, { type: 'pen', sansRelache: true })
  await frame(page, 4)
  const apercu = await masqueEcran(page, FEN_BOUT)
  if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/encoche-${tag}-apercu.png`, clip: { x: 640, y: 380, width: 130, height: 100 } })
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: PASSE_X1, y: PASSE_Y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
  await reposer(page, 500)
  await page.mouse.move(100, 760)
  await frame(page, 3)
  if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/encoche-${tag}-apres.png`, clip: { x: 640, y: 380, width: 130, height: 100 } })
  const apres = await masqueExport(page, FEN_BOUT)
  const haut = await masqueExport(page, FEN_HAUT)
  const eff = await masqueExport(page, FEN_EFFILE)
  const bilan = await page.evaluate(() => window.__encre.gomme())
  return { apercu, apres, hauteur: haut === null ? -1 : plage(haut), effile: eff === null ? -1 : plage(eff), revenu: revenue(apercu, apres), bilan }
}

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

/** Le Studio ouvert sous la gomme, par le résumé du bandeau (section Gomme). */
async function studioGomme(page) {
  await ouvrirPanneauGomme(page)
  await page.click('#bib-studio-gomme')
  await page.waitForTimeout(250)
  if (!(await studioOuvert(page))) throw new Error('le Studio de la gomme ne s’ouvre pas')
}
async function sectionStudio(page, id) {
  await page.click(`#studio-sections [data-section="${id}"]`)
  await page.waitForTimeout(150)
}
async function fermerStudio(page) {
  if (await studioOuvert(page)) {
    await page.click('#studio-fermer')
    await page.waitForTimeout(150)
  }
}

/** L'embout « Rectangulaire » de la GOMME (sa forme à elle), par son contrôle du
 * Studio — le seul chemin qui donne encore un bout plat sous la gomme : une carte
 * plate empruntée y est ARRONDIE (`tipGomme`). */
async function rectangulaireStudio(page) {
  await studioGomme(page)
  await sectionStudio(page, 'forme')
  const ok = await page.evaluate(() => {
    const b = [...document.querySelectorAll('#studio-reglages button')].find((x) => x.textContent.trim() === 'Rectangulaire' && x.getClientRects().length > 0)
    b?.setAttribute('data-banc', 'plat')
    return b !== undefined
  })
  if (!ok) throw new Error('prémisse : « Rectangulaire » absent du Studio')
  await page.click('[data-banc="plat"]')
  await page.waitForTimeout(120)
  await fermerStudio(page)
}

/** Le PDF de la vue, rendu par Quartz (`sips`, macOS) : le masque d'encre d'une
 * fenêtre, tel qu'un lecteur PDF l'affiche. `null` sans `sips` (le cas est alors
 * NON JOUÉ, jamais vert par défaut). */
async function masquePdf(page, f, nom) {
  const r = await page.evaluate(async () => {
    const p = await window.__encre.pdfOctets('vue', true)
    return p === null ? null : { b64: p.b64, w: innerWidth, h: innerHeight }
  })
  if (r === null) return null
  const dir = mkdtempSync(join(tmpdir(), 'gomme-pdf-'))
  const pdf = join(dir, `${nom}.pdf`)
  const png = join(dir, `${nom}.png`)
  writeFileSync(pdf, Buffer.from(r.b64, 'base64'))
  try {
    execFileSync('sips', ['-s', 'format', 'png', '-z', String(r.h), String(r.w), pdf, '--out', png], { stdio: 'ignore' })
  } catch {
    return null
  }
  if (CAPTURES !== null) writeFileSync(`${CAPTURES}/pdf-${nom}.png`, readFileSync(png))
  const b64 = readFileSync(png).toString('base64')
  return page.evaluate(
    async ([b64, f, seuil]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d', { willReadFrequently: true })
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, c.width, c.height).data
      const out = []
      for (let y = f[1]; y <= f[3]; y++) for (let x = f[0]; x <= f[2]; x++) {
        const i = (y * c.width + x) * 4
        out.push(d[i] + d[i + 1] + d[i + 2] < seuil ? 1 : 0)
      }
      return out
    },
    [b64, f, SOMBRE],
  )
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('GOMME COMME PROCREATE (bloc 7) — la bibliothèque partagée sous la gomme', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: SEMIS, w: 1320, h: 840 })
  try {
    /* ══ (A) LE PANNEAU ══ */
    await section(j, '(A)', async () => {
      await neuf(page)
      await ouvrirPanneauGomme(page)
      const p = await lirePanneau(page)
      if (CAPTURES !== null) {
        const r = await page.evaluate(() => { const b = document.getElementById('brosses').getBoundingClientRect(); return { x: b.x - 8, y: Math.max(0, b.y - 12), width: b.width + 16, height: b.height + 20 } })
        await page.screenshot({ path: `${CAPTURES}/panneau-gomme.png`, clip: r })
      }
      j.cas(
        '(A) sous la gomme : « Gomme », puis les familles de BROSSES ; « Gomme » ouverte, sa carte seule et allumée',
        'familles gomme + ≥ 4 · ouverte gomme · carte Gomme allumée',
        { titre: p.titre, familles: p.familles.join(','), ouverte: p.ouverte, cartes: p.cartes.join(','), allumee: p.carteGommeActive },
        p.titre === 'Gomme' && p.familles[0] === 'gomme' && p.familles.length >= 5 && p.ouverte === 'gomme' &&
          p.carteGomme && p.carteGommeActive && p.cartes.length === 1,
      )
      await fermerPanneau(page)
      await choisirOutil(page, 'pinceau')
      for (let i = 0; i < 3 && !(await panneauOuvert(page)); i++) {
        await page.click('#btn-brosse')
        await page.waitForTimeout(150)
      }
      const q = await lirePanneau(page)
      j.cas('(A) sous une brosse : ni famille ni carte « Gomme »', 'pas de gomme', { familles: q.familles.join(','), carteGomme: q.carteGomme },
        !q.familles.includes('gomme') && !q.carteGomme)
      await fermerPanneau(page)
    })

    /* ══ (B) LE CHOIX D'UNE CARTE SOUS LA GOMME ══ */
    await section(j, '(B)', async () => {
      await neuf(page)
      await choisirOutil(page, 'stylo')
      await reglerTaille(page, 7)
      const avant = await modele(page)
      await ouvrirPanneauGomme(page)
      const ok = await taperCarteGomme(page, 'marqueurs', 'Marqueur')
      const p = await lirePanneau(page)
      await fermerPanneau(page)
      const apres = await modele(page)
      j.cas(
        '(B) la carte Marqueur tapée sous la gomme : l’outil RESTE la gomme, la carte s’allume, la gomme emprunte sa forme',
        'eraser · bouton Gomme allumé · brosse gomme marqueur · carte Marqueur seule allumée',
        { tapee: ok, outil: apres.outil, gomme: apres.gommeAllumee, brosse: apres.brosseGomme, allumees: p.allumees.join(',') },
        ok && apres.outil === 'eraser' && apres.gommeAllumee && apres.brosseGomme === 'marqueur' && apres.forme === 'marqueur' &&
          p.allumees.length === 1 && p.allumees[0] === 'Marqueur' && !p.carteGommeActive,
      )
      j.cas(
        '(B) la brosse de PEINTURE n’a pas bougé : réglages des brosses, dernière brosse, brosse active persistée, récentes',
        'identiques',
        {
          reglages: avant.reglagesPeinture === apres.reglagesPeinture ? 'identiques' : 'CHANGÉS',
          derniere: `${avant.derniere} → ${apres.derniere}`,
          active: `${avant.active} → ${apres.active}`,
          recentes: avant.recentes === apres.recentes ? 'identiques' : `${avant.recentes} → ${apres.recentes}`,
        },
        avant.reglagesPeinture === apres.reglagesPeinture && avant.derniere === apres.derniere && avant.derniere === 'pen' &&
          avant.active === apres.active && avant.recentes === apres.recentes,
      )
      // LE PIÈGE (TG) NE REVIENT PAS : chaque carte de deux familles, tapée.
      await ouvrirPanneauGomme(page)
      const vus = []
      for (const fam of ['encrage', 'croquis']) {
        await page.click(`#bib-rayon-${fam}`)
        await page.waitForTimeout(120)
        const titres = await page.evaluate(() =>
          [...document.querySelectorAll('#brosses .grille button')].filter((b) => b.getClientRects().length > 0 && b.id !== 'bib-carte-gomme').map((b) => b.title))
        for (const t of titres) {
          await page.click(`#brosses .grille button[title="${t}"]`)
          await page.waitForTimeout(100)
          const m = await page.evaluate(() => ({ o: window.__encre.tools.tool, b: window.__encre.tools.eraserBrush }))
          vus.push(`${t}:${m.o}`)
          if (m.o !== 'eraser') break
        }
      }
      await fermerPanneau(page)
      j.cas('(B) PIÈGE RETIRÉ — chaque carte d’Encrage et de Croquis, tapée sous la gomme : l’outil reste la gomme',
        '≥ 6 cartes · toutes eraser', vus.join(' · '), vus.length >= 6 && vus.every((v) => v.endsWith(':eraser')))
      // Contre-preuve : le MÊME tap sous une brosse change l'outil.
      await choisirOutil(page, 'stylo')
      for (let i = 0; i < 3 && !(await panneauOuvert(page)); i++) {
        await page.click('#btn-brosse')
        await page.waitForTimeout(150)
      }
      await page.click('#bib-rayon-marqueurs')
      await page.waitForTimeout(120)
      await page.click('#brosses .grille button[title="Marqueur"]')
      await page.waitForTimeout(150)
      const sous = await page.evaluate(() => window.__encre.tools.tool)
      await fermerPanneau(page)
      j.cas('(B) contre-preuve — sous une brosse, le même tap garde l’outil', 'doit tomber', sous, sous === 'eraser' || sous === 'pen', { contrePreuve: true })
    })

    /* ══ (C) LE MOTEUR : bout ARRONDI avec le Marqueur emprunté, DROIT avec l'embout
     *   « Rectangulaire » du Studio, ROND avec la carte Gomme, EFFILÉ avec le Stylo ══ */
    const encoches = {}
    for (const [tag, famille, titre] of [['stylo', 'encrage', 'Stylo (p)'], ['gomme', 'gomme', null], ['marqueur', 'marqueurs', 'Marqueur'], ['studio-plat', null, null]]) {
      await section(j, `(C) ${tag}`, async () => {
        await neuf(page)
        await bloc(page, cdp)
        await choisirOutil(page, 'gomme')
        const t = await reglerTaille(page, GOMME)
        if (famille === null) await rectangulaireStudio(page)
        else if (!(await formeGomme(page, famille, titre))) throw new Error(`prémisse : la carte « ${titre ?? 'Gomme'} » ne se tape pas sous la gomme`)
        const m = await modele(page)
        if (m.outil !== 'eraser' || m.mode !== 'pixel') throw new Error(`prémisse : ${JSON.stringify({ t, outil: m.outil, mode: m.mode })}`)
        const r = await passage(page, cdp, tag)
        const b = bout(r.apres)
        const bande = await page.evaluate(() => {
          const S = window.__encre.strokes
          const s = [...S].reverse().find((x) => x.erase && !x.deleted)
          return s ? { tip: s.brush.tip, size: s.brush.size } : null
        })
        encoches[tag] = { ...r, b, bande }
        j.note(`(C) ${tag} : bout étendue ${b.etendue} px, médiane x ${b.mediane} (${b.n} rangées) · hauteur ${r.hauteur} · à 6 px du bout ${r.effile} · revenu ${r.revenu} · bande ${JSON.stringify(bande)} · refus ${r.bilan.refus}`)
      })
    }
    {
      const g = encoches.gomme
      const mq = encoches.marqueur
      const sp = encoches['studio-plat']
      if (sp !== undefined) {
        j.cas(
          '(C) l’embout « Rectangulaire » du Studio de la gomme : l’encoche finit par un bout DROIT dans les pixels exportés',
          `étendue du bout ≤ ${DROIT_MAX} px sur ±${BOUT_DY} px · bande tip flat`,
          { etendue: sp.b.etendue, rangees: sp.b.n, bande: sp.bande },
          sp.b.n >= 2 * BOUT_DY - 2 && sp.b.etendue >= 0 && sp.b.etendue <= DROIT_MAX && sp.bande?.tip === 'flat',
        )
        j.cas('(C) Studio rectangulaire — au relâché, jamais moins effacé que l’aperçu', `≤ ${REVENU_MAX} px revenus`, `${sp.revenu} px`, sp.revenu <= REVENU_MAX)
      } else j.cas('(C) Studio rectangulaire — mesuré', 'mesuré', 'non mesuré', false)
      if (mq !== undefined) {
        j.cas(
          '(C) la gomme qui emprunte le MARQUEUR (carte plate) : son bout est ARRONDI sous la gomme (le reste de la forme passe)',
          `étendue du bout ≥ ${ROND_MIN} px · bande tip round`,
          { etendue: mq.b.etendue, rangees: mq.b.n, bande: mq.bande },
          mq.b.etendue >= ROND_MIN && mq.bande?.tip === 'round',
        )
        j.cas(
          '(C) sa HAUTEUR est celle de la GOMME, pas du Marqueur',
          `${GOMME} ± ${HAUTEUR_TOL} px (le Marqueur d’usine : ${MARQUEUR_USINE})`,
          `${mq.hauteur} px · bande size ${mq.bande?.size}`,
          Math.abs(mq.hauteur - GOMME) <= HAUTEUR_TOL && mq.bande?.size === GOMME,
        )
        j.cas('(C) Marqueur — au relâché, jamais moins effacé que l’aperçu', `≤ ${REVENU_MAX} px revenus`, `${mq.revenu} px (aperçu ${compte(mq.apercu)} encrés, après ${compte(mq.apres)})`, mq.revenu <= REVENU_MAX)
      } else j.cas('(C) Marqueur — mesuré', 'mesuré', 'non mesuré', false)
      if (g !== undefined) {
        j.cas('(C) la carte Gomme (ronde) : le bout est ARRONDI', `étendue ≥ ${ROND_MIN} px · bande tip round`, { etendue: g.b.etendue, bande: g.bande },
          g.b.etendue >= ROND_MIN && g.bande?.tip === 'round')
        j.cas('(C) contre-preuve — le bout DROIT lu sur la carte Gomme', 'doit tomber', g.b.etendue, g.b.etendue >= 0 && g.b.etendue <= DROIT_MAX, { contrePreuve: true })
        j.cas('(C) carte Gomme — au relâché, jamais moins effacé que l’aperçu', `≤ ${REVENU_MAX} px revenus`, `${g.revenu} px`, g.revenu <= REVENU_MAX)
      } else j.cas('(C) carte Gomme — mesurée', 'mesurée', 'non mesurée', false)
      const st = encoches.stylo
      if (st !== undefined && g !== undefined) {
        j.cas(
          '(C) la gomme qui emprunte le STYLO s’EFFILE vers le bout (son fuseau de fin, en multiples de la taille de la GOMME) ; la carte Gomme, sans fuseau, non',
          `à 6 px du bout : Stylo ≤ ${EFFILE_MAX} × la carte Gomme · carte Gomme ≥ ${GOMME - HAUTEUR_TOL}`,
          { stylo: st.effile, gomme: g.effile },
          st.effile >= 0 && g.effile >= GOMME - HAUTEUR_TOL && st.effile <= EFFILE_MAX * g.effile,
        )
        j.cas('(C) Stylo — au relâché, jamais moins effacé que l’aperçu', `≤ ${REVENU_MAX} px revenus`, `${st.revenu} px`, st.revenu <= REVENU_MAX)
      } else j.cas('(C) Stylo — mesuré', 'mesuré', 'non mesuré', false)
    }

    /* ══ (U) ⌘Z / ⇧⌘Z du passage plat ══ */
    await section(j, '(U)', async () => {
      // Suite immédiate de (C) Studio rectangulaire : le document porte le passage (bande gardée).
      const n0 = await page.evaluate(() => window.__encre.strokes.filter((s) => s.erase && !s.deleted).length)
      await page.keyboard.press('Meta+z')
      await reposer(page, 600)
      const annule = compte(await masqueExport(page, FEN_BOUT))
      const n1 = await page.evaluate(() => window.__encre.strokes.filter((s) => s.erase && !s.deleted).length)
      await page.keyboard.press('Meta+Shift+z')
      await reposer(page, 600)
      const refait = compte(await masqueExport(page, FEN_BOUT))
      const total = (FEN_BOUT[2] - FEN_BOUT[0] + 1) * (FEN_BOUT[3] - FEN_BOUT[1] + 1)
      const avant = compte(encoches['studio-plat']?.apres ?? null)
      j.cas('(U) ⌘Z rend toute l’encre du bout, ⇧⌘Z la regomme au pixel près', `bandes ${n0}→${n0 - 1} · ⌘Z ≥ 98 % de ${total} · ⇧⌘Z = ${avant} ± 4`,
        { bandes: `${n0}→${n1}`, annule, refait },
        n0 >= 1 && n1 === n0 - 1 && annule >= 0.98 * total && Math.abs(refait - avant) <= 4)
    })

    /* ══ (Q) LE COIN DU CAP CARRÉ : l'encre de l'aperçu ne revient pas ══ */
    // La troisième voie est la CONTRE-PREUVE : la carte Gomme (ronde) dans la MÊME
    // scène. La touche est hors de son disque : l'aperçu ne doit pas la mordre —
    // sinon la touche ne serait pas dans le seul COIN du cap, et le cas ne
    // prouverait rien du cap carré.
    // Le Marqueur emprunté n'y figure plus : sous la gomme, son bout est arrondi.
    for (const voie of ['Studio (embout de la gomme)', 'contre-preuve ronde (carte Gomme)']) {
      await section(j, `(Q) ${voie}`, async () => {
        await neuf(page)
        await pinceau(page, cdp, segment(420, 420, 980, 420, 24, 0.9), 24)
        await choisirOutil(page, 'technique')
        await reglerTaille(page, 5)
        await geste(cdp, [[713, 483, 0.9], [713.5, 483, 0.9]], { type: 'pen' })
        await reposer(page, 300)
        await choisirOutil(page, 'gomme')
        await reglerTaille(page, GOMME)
        if (voie.startsWith('Studio')) await rectangulaireStudio(page)
        const tip = await page.evaluate(() => window.__encre.tools.brushParams('eraser').tip)
        const FEN = [711, 480, 716, 487]
        const avant = compte(await masqueExport(page, FEN))
        const pts = segment(700, 340, 700, 470, 30, 0.6)
        await geste(cdp, pts, { type: 'pen', sansRelache: true })
        await frame(page, 4)
        const mp = await masqueEcran(page, FEN)
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 700, y: 470, button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0 })
        await reposer(page, 500)
        const ma = await masqueExport(page, FEN)
        const pendant = compte(mp)
        const revenu = revenue(mp, ma)
        const bilan = await page.evaluate(() => window.__encre.gomme())
        if (voie.startsWith('contre')) {
          j.cas('(Q) contre-preuve — la carte Gomme (ronde) mordrait la touche du coin', 'doit tomber',
            `embout ${tip} · encrés avant ${avant} · à l’aperçu ${pendant}`, avant > 0 && pendant < avant, { contrePreuve: true })
          return
        }
        j.cas(
          `(Q) ${voie} — la touche dans le COIN du cap carré : mordue à l’aperçu, et RIEN de ce que l’aperçu a effacé ne revient au relâché`,
          'embout flat · encrés avant > encrés à l’aperçu · revenus 0 · refus « embout plat » nommé',
          `embout ${tip} · encrés avant ${avant} · à l’aperçu ${pendant} · après ${compte(ma)} · revenus ${revenu} · refus ${bilan.refus}`,
          tip === 'flat' && avant > 0 && pendant < avant && revenu === 0 && String(bilan.refus).includes('embout plat'),
        )
      })
    }

    /* ══ (Q-rond) LE MÊME COIN, EMBOUT ROND : effacé SANS refus ══
     * La gomme RONDE (carte Gomme) finit SUR la touche du coin : son disque la
     * couvre entière. Elle doit l'effacer en DÉCOUPANT (matérialisée, aucun refus,
     * aucune bande) — le refus « embout plat » ne s'applique pas au rond. La
     * contre-preuve rejoue l'assertion de (Q) (« refus embout plat nommé ») sur
     * ce geste rond : elle doit tomber. */
    await section(j, '(Q-rond)', async () => {
      await neuf(page)
      await pinceau(page, cdp, segment(420, 420, 980, 420, 24, 0.9), 24)
      await choisirOutil(page, 'technique')
      await reglerTaille(page, 5)
      await geste(cdp, [[713, 483, 0.9], [713.5, 483, 0.9]], { type: 'pen' })
      await reposer(page, 300)
      await choisirOutil(page, 'gomme')
      await reglerTaille(page, GOMME)
      const tip = await page.evaluate(() => window.__encre.tools.brushParams('eraser').tip)
      const FEN = [711, 480, 716, 487]
      const avant = compte(await masqueExport(page, FEN))
      await geste(cdp, segment(713, 340, 713, 483, 30, 0.6), { type: 'pen' })
      await reposer(page, 500)
      const apres = compte(await masqueExport(page, FEN))
      const r = await page.evaluate(() => ({ bilan: window.__encre.gomme(), bandes: window.__encre.strokes.filter((s) => s.erase && !s.deleted).length }))
      j.cas('(Q-rond) le même coin sous une gomme RONDE : effacé par la DÉCOUPE, sans refus ni bande',
        'embout round · avant > 0 · après 0 · matérialisée · refus null · 0 bande',
        `embout ${tip} · avant ${avant} · après ${apres} · matérialisée ${r.bilan.materialisee} · refus ${r.bilan.refus} · bandes ${r.bandes}`,
        tip === 'round' && avant > 0 && apres === 0 && r.bilan.materialisee === true && r.bilan.refus === null && r.bandes === 0)
      j.cas('(Q-rond) contre-preuve — l’assertion de (Q) (« refus embout plat nommé ») lue sur ce geste rond', 'doit tomber',
        `refus ${r.bilan.refus}`, String(r.bilan.refus).includes('embout plat'), { contrePreuve: true })
    })

    /* ══ (M) LE REFUS « EMBOUT PLAT » NE DÉBORDE PAS SUR LE ROND ══
     * Une traversée PLEINE d'un trait opaque par une gomme RONDE se matérialise
     * (la découpe, aucune bande) — avec la carte Gomme, une forme ronde empruntée
     * (Stylo technique : rond, sans fuseau) et le MARQUEUR emprunté, arrondi sous
     * la gomme. La même traversée à l'embout « Rectangulaire » du Studio garde
     * sa bande : c'est le refus, nommé — le filet du seul chemin plat restant.
     * Au PDF (rendu par Quartz), l'encoche du Marqueur DIFFÈRE du trait d'avant
     * la gomme ; celle de la bande gardée en est la copie (« encre NON GOMMÉE »). */
    const pdfM = {}
    const FEN_PDF = [692, 414, 708, 426]
    for (const [tag, famille, titre] of [['carte Gomme', 'gomme', null], ['Stylo technique emprunté', 'encrage', 'Stylo technique (t)'], ['Marqueur emprunté', 'marqueurs', 'Marqueur'], ['Studio rectangulaire', null, null]]) {
      await section(j, `(M) ${tag}`, async () => {
        await neuf(page)
        await pinceau(page, cdp, segment(420, 420, 980, 420, 24, 0.9), 24)
        await choisirOutil(page, 'gomme')
        await reglerTaille(page, GOMME)
        // La carte Gomme est l'état d'un stockage vidé : rien à taper (et la base,
        // qui n'a pas de carte, joue ainsi le même cas — « comme avant »).
        if (famille === null) await rectangulaireStudio(page)
        else if (titre !== null && !(await formeGomme(page, famille, titre))) throw new Error(`prémisse : la carte « ${titre} » ne se tape pas sous la gomme`)
        const tip = await page.evaluate(() => window.__encre.tools.brushParams('eraser').tip)
        const pdf0 = tag === 'Marqueur emprunté' || famille === null ? await masquePdf(page, FEN_PDF, `${famille ?? 'studio'}-avant`) : null
        await geste(cdp, segment(700, 340, 700, 510, 30, 0.6), { type: 'pen' })
        await reposer(page, 500)
        const r = await page.evaluate(() => ({
          bilan: window.__encre.gomme(),
          bandes: window.__encre.strokes.filter((s) => s.erase && !s.deleted).length,
        }))
        if (pdf0 !== null) {
          const pdf1 = await masquePdf(page, FEN_PDF, `${famille ?? 'studio'}-apres`)
          if (pdf1 !== null) {
            let d = 0
            for (let i = 0; i < pdf0.length; i++) if (pdf0[i] !== pdf1[i]) d++
            pdfM[tag] = { d, n: pdf0.length, encreAvant: compte(pdf0), encreApres: compte(pdf1) }
          }
        }
        const plat = tip === 'flat'
        j.cas(
          plat
            ? `(M) ${tag} (plat) — la traversée pleine GARDE sa bande, refus « embout plat »`
            : `(M) ${tag} (rond) — la traversée pleine se MATÉRIALISE comme avant : découpe, aucune bande`,
          plat ? 'refus embout plat · 1 bande' : 'matérialisée · refus null · coupes ≥ 1 · 0 bande',
          `embout ${tip} · matérialisée ${r.bilan.materialisee} · refus ${r.bilan.refus} · coupes ${r.bilan.coupes} · bandes ${r.bandes}`,
          plat
            ? r.bilan.refus?.startsWith('embout plat') === true && r.bandes === 1
            : r.bilan.materialisee === true && r.bilan.refus === null && r.bilan.coupes >= 1 && r.bandes === 0,
        )
      })
    }
    {
      const mq = pdfM['Marqueur emprunté']
      const sp = pdfM['Studio rectangulaire']
      if (mq === undefined || sp === undefined) j.nonJoue('(M) PDF', 'PDF non rendu (sips absent, ou section en échec)')
      else {
        // Ce cas était VERT par complicité (leçon 214) : le trait d'avant était
        // troué de lentilles, et les bouts ronds des morceaux les comblaient — le
        // « changement » mesuré était celui des trous, pas la découpe. Lentilles
        // corrigées, la découpe est réellement INVISIBLE au PDF dans cette
        // fenêtre : c'est B58, donc la propriété voulue passe en dette.
        j.cas('(M) PDF — la DÉCOUPE du Marqueur arrondi atteint le PDF (l’encoche change, ≥ 30 % des pixels) ; la bande gardée, non',
          '≥ 30 %', `${mq.d} / ${mq.n} px`, mq.d >= 0.3 * mq.n, { dette: 'B58 — PDF : bouts de découpe non tranchés' })
        j.cas('(M) contre-preuve — la même mesure sur la bande GARDÉE (Studio rectangulaire : « encre NON GOMMÉE » au PDF)', 'doit tomber',
          `${sp.d} / ${sp.n} px`, sp.d >= 0.3 * sp.n, { contrePreuve: true })
        // ⚠️ Ce qu'un lecteur PDF MONTRE de cette encoche : de l'encre, pas du
        // papier. Les bouts des morceaux découpés y remplissent l'encoche (Quartz
        // comme poppler ; constaté sur la base aussi, gomme RONDE découpée), en
        // plus des « lentilles » de tout trait au PDF. Défaut distinct, hors de
        // la tranche : la propriété voulue est écrite, en dette.
        j.cas('(M) PDF — l’encoche découpée par le Marqueur arrondi se lit comme du PAPIER dans un lecteur PDF',
          'encre après < 10 % de la fenêtre', `encre avant ${mq.encreAvant} · après ${mq.encreApres} / ${mq.n} px`,
          mq.encreApres < 0.1 * mq.n, { dette: 'B58 — PDF : bouts de découpe non tranchés' })
      }
    }

    /* ══ (N) LA NOTE DU BOUT ARRONDI — panneau et Studio, sous une carte PLATE seule ══ */
    await section(j, '(N)', async () => {
      await neuf(page)
      await choisirOutil(page, 'gomme')
      const lireNotes = async () => {
        await ouvrirPanneauGomme(page)
        const panneau = await page.evaluate(() => {
          const n = document.getElementById('bib-gomme-note')
          return n !== null && n.getClientRects().length > 0 ? n.textContent : null
        })
        await page.click('#bib-studio-gomme')
        await page.waitForTimeout(250)
        const studio = await page.evaluate(() => {
          const n = [...document.querySelectorAll('#studio-reglages .sous-libelle')].find((e) => e.getClientRects().length > 0 && e.textContent.includes('Bout arrondi'))
          return n?.textContent ?? null
        })
        await fermerStudio(page)
        return { panneau, studio }
      }
      if (!(await formeGomme(page, 'marqueurs', 'Marqueur'))) throw new Error('prémisse : carte Marqueur')
      const plat = await lireNotes()
      if (!(await formeGomme(page, 'encrage', 'Stylo technique (t)'))) throw new Error('prémisse : carte Stylo technique')
      const rond = await lireNotes()
      j.cas('(N) sous le Marqueur emprunté, en Pixel : la note « Bout arrondi » se lit au panneau ET au Studio de la gomme',
        '« Bout arrondi… » des deux côtés', plat,
        (plat.panneau ?? '').startsWith('Bout arrondi') && (plat.studio ?? '').startsWith('Bout arrondi'))
      j.cas('(N) contre-preuve — la note lue sous une carte RONDE (Stylo technique)', 'doit tomber', rond,
        (rond.panneau ?? '').startsWith('Bout arrondi') || (rond.studio ?? '').startsWith('Bout arrondi'), { contrePreuve: true })
    })

    /* ══ (D) LA PEINTURE APRÈS LE CHOIX ══ */
    await section(j, '(D)', async () => {
      await neuf(page)
      await choisirOutil(page, 'stylo')
      await reglerTaille(page, 7)
      await choisirOutil(page, 'gomme')
      if (!(await formeGomme(page, 'marqueurs', 'Marqueur'))) throw new Error('prémisse : carte Marqueur')
      await page.click('#btn-brosse')
      await page.waitForTimeout(150)
      await fermerPanneau(page)
      const pts = segment(400, 600, 900, 600, 24, 0.7)
      const g = await obstacle(page, pts)
      if (g !== null) throw new Error(`obstacle : ${g}`)
      await geste(cdp, pts, { type: 'pen' })
      await reposer(page, 300)
      const t = await page.evaluate(() => {
        const S = window.__encre.strokes
        const s = S[S.length - 1]
        return { outil: window.__encre.tools.tool, erase: s.erase === true, tip: s.brush.tip, size: s.brush.size, gomme: window.__encre.tools.eraserBrush }
      })
      j.cas('(D) la Brosse rend le STYLO, son trait est rond et à sa taille ; la gomme garde le Marqueur', 'pen · trait rond 7 · gomme marqueur', t,
        t.outil === 'pen' && !t.erase && t.tip === 'round' && t.size === 7 && t.gomme === 'marqueur')
    })

    /* ══ (S) LE BOUT GOMME DU STYLET emprunte la même forme ══ */
    await section(j, '(S)', async () => {
      await neuf(page)
      await page.evaluate(() => {
        let dernier = 0
        window.horlogeFabriquee = (ev) => {
          dernier = Math.max(performance.now(), dernier + 1000 / 240)
          Object.defineProperty(ev, 'timeStamp', { value: dernier })
          return ev
        }
      })
      await bloc(page, cdp)
      await choisirOutil(page, 'gomme')
      await reglerTaille(page, GOMME)
      if (!(await formeGomme(page, 'marqueurs', 'Marqueur'))) throw new Error('prémisse : carte Marqueur')
      await choisirOutil(page, 'pinceau')
      const pts = segment(PASSE_X0, PASSE_Y, PASSE_X1, PASSE_Y, 30, 0.6).map((p) => [p[0], p[1]])
      await page.evaluate((pp) => {
        const cv = window.__encre.app.canvas
        const all = [...pp, pp[pp.length - 1]]
        all.forEach((p, i) => {
          const t = i === 0 ? 'pointerdown' : i === all.length - 1 ? 'pointerup' : 'pointermove'
          const leve = t === 'pointerup'
          cv.dispatchEvent(window.horlogeFabriquee(new PointerEvent(t, {
            bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType: 'pen', isPrimary: true,
            clientX: p[0], clientY: p[1], pressure: leve ? 0 : 0.6, button: t === 'pointermove' ? -1 : 5, buttons: leve ? 0 : 32,
          })))
        })
      }, pts)
      await reposer(page, 500)
      const r = await page.evaluate(() => {
        const S = window.__encre.strokes
        const s = [...S].reverse().find((x) => x.erase && !x.deleted)
        return { outil: window.__encre.tools.tool, bande: s ? { tip: s.brush.tip, size: s.brush.size } : null }
      })
      const b = bout(await masqueExport(page, FEN_BOUT))
      j.cas('(S) bout gomme du stylet sous le Pinceau : il gomme avec la forme du Marqueur (bout ARRONDI sous la gomme), à la taille de la gomme, et rend le Pinceau',
        `bande round ${GOMME} · bout arrondi ≥ ${ROND_MIN} · paint`, { ...r, etendue: b.etendue },
        r.outil === 'paint' && r.bande?.tip === 'round' && r.bande?.size === GOMME && b.etendue >= ROND_MIN)
    })

    /* ══ (K) LA PERSISTANCE ══ */
    await section(j, '(K)', async () => {
      await neuf(page)
      await choisirOutil(page, 'gomme')
      if (!(await formeGomme(page, 'marqueurs', 'Marqueur'))) throw new Error('prémisse : carte Marqueur')
      const m0 = await modeGomme(page, TITRE_TRAIT)
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'gomme')
      await ouvrirPanneauGomme(page)
      const p = await lirePanneau(page)
      await fermerPanneau(page)
      const m = await modele(page)
      j.cas('(K) au rechargement : la gomme reprend le Marqueur et « Trait entier » — au modèle et au panneau (carte allumée, segment)',
        'marqueur · stroke · Marqueur allumée · Trait entier pressé',
        { posé: m0, brosse: m.brosseGomme, mode: m.mode, allumees: p.allumees.join(','), ouverte: p.ouverte,
          segment: await page.evaluate((t) => document.querySelector(`#bib-gomme-bandeau button[title="${t}"]`)?.getAttribute('aria-pressed'), TITRE_TRAIT) },
        m0 === 'stroke' && m.brosseGomme === 'marqueur' && m.forme === 'marqueur' && m.mode === 'stroke' && p.allumees.includes('Marqueur') && p.ouverte === 'marqueurs')
      await studioGomme(page)
      await sectionStudio(page, 'gomme')
      const lec = await page.evaluate(() => {
        const r = [...document.querySelectorAll('#studio-reglages .lecture')].find((e) => e.querySelector('span')?.textContent === 'Forme' && e.getClientRects().length > 0)
        return r?.querySelector('b')?.textContent ?? null
      })
      await fermerStudio(page)
      j.cas('(K) le Studio de la gomme lit la forme : « Marqueur »', 'Marqueur', lec, lec === 'Marqueur')
      // Retour à la carte Gomme et à Pixel, puis rechargement : le défaut revient.
      if (!(await formeGomme(page, 'gomme', null))) throw new Error('prémisse : carte Gomme')
      await modeGomme(page, TITRE_PIXEL)
      await recharger(page, { query: SEMIS })
      const m2 = await modele(page)
      j.cas('(K) la carte Gomme et « Pixel » choisies, puis rechargées : elles reviennent aussi', 'null · pixel', { brosse: m2.brosseGomme, mode: m2.mode },
        m2.brosseGomme === null && m2.mode === 'pixel')
      j.cas('(K) contre-preuve — le Marqueur lu après le retour à la carte Gomme', 'doit tomber', m2.brosseGomme, m2.brosseGomme === 'marqueur', { contrePreuve: true })
    })

    /* ══ (T) TRAIT ENTIER : la forme ne s'applique pas, et c'est dit ══ */
    await section(j, '(T)', async () => {
      const res = {}
      for (const [tag, famille, titre] of [['gomme', 'gomme', null], ['marqueur', 'marqueurs', 'Marqueur']]) {
        await neuf(page)
        await pinceau(page, cdp, segment(420, 420, 980, 420, 24, 0.9), 8)
        await pinceau(page, cdp, segment(420, 560, 980, 560, 24, 0.9), 8)
        await choisirOutil(page, 'gomme')
        await reglerTaille(page, GOMME)
        if (!(await formeGomme(page, famille, titre))) throw new Error(`prémisse : carte ${titre ?? 'Gomme'}`)
        await modeGomme(page, TITRE_TRAIT)
        const ids = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.id))
        // Un tap à 25 px du premier trait (dans le disque de 30), un à 45 px du second (hors du disque).
        await geste(cdp, [[700, 445, 0.6], [700.5, 445, 0.6]], { type: 'pen' })
        await geste(cdp, [[700, 605, 0.6], [700.5, 605, 0.6]], { type: 'pen' })
        await reposer(page, 300)
        res[tag] = await page.evaluate((ii) => ii.filter((i) => window.__encre.strokes[i].deleted), ids)
        if (tag === 'marqueur') {
          await ouvrirPanneauGomme(page)
          const p = await lirePanneau(page)
          if (CAPTURES !== null) {
            const r = await page.evaluate(() => { const b = document.getElementById('brosses').getBoundingClientRect(); return { x: b.x - 8, y: Math.max(0, b.y - 12), width: b.width + 16, height: b.height + 20 } })
            await page.screenshot({ path: `${CAPTURES}/panneau-trait-entier.png`, clip: r })
          }
          // Les cartes restent cliquables : le choix vaut pour le retour en Pixel.
          const arme = await taperCarteGomme(page, 'gomme', null)
          const b = await page.evaluate(() => window.__encre.tools.eraserBrush)
          await page.click(`#bib-gomme-bandeau button[title="${TITRE_PIXEL}"]`)
          await page.waitForTimeout(120)
          const px = await lirePanneau(page)
          await fermerPanneau(page)
          j.cas('(T) en Trait entier : la note se voit, la liste est atténuée (0,45), une carte tapée y choisit encore (la carte Gomme)',
            'note · 0,45 · null', { note: p.note, opacite: p.opaciteListe, tapee: arme, brosse: b },
            p.note && Math.abs(p.opaciteListe - 0.45) < 0.01 && arme && b === null)
          j.cas('(T) contre-preuve — l’atténuation lue en Pixel', 'doit tomber', { note: px.note, opacite: px.opaciteListe },
            px.note || Math.abs(px.opaciteListe - 0.45) < 0.01, { contrePreuve: true })
        }
      }
      j.cas('(T) le même coup en Trait entier retire le MÊME trait avec la carte Gomme et le Marqueur : le disque de la gomme (25 px oui, 45 px non)',
        'un trait, le même, des deux côtés', res,
        (res.gomme?.length ?? 0) === 1 && JSON.stringify(res.gomme) === JSON.stringify(res.marqueur))
    })

    /* ══ (R) LE STUDIO SOUS UNE FORME EMPRUNTÉE ══ */
    await section(j, '(R)', async () => {
      await neuf(page)
      await choisirOutil(page, 'gomme')
      const lire = () =>
        page.evaluate(() => {
          const host = document.getElementById('studio-reglages')
          const rangees = [...host.querySelectorAll('.reglage')].filter((r) => r.getClientRects().length > 0)
          const note = [...host.querySelectorAll('.sous-libelle')].find((n) => n.getClientRects().length > 0 && n.textContent.includes('la gomme suit'))
          return { hors: rangees.filter((r) => r.classList.contains('hors-outil')).length, rangees: rangees.length, note: note?.textContent ?? null }
        })
      await studioGomme(page)
      await sectionStudio(page, 'effilage')
      const propre = await lire()
      await fermerStudio(page)
      if (!(await formeGomme(page, 'marqueurs', 'Marqueur'))) throw new Error('prémisse : carte Marqueur')
      await studioGomme(page)
      await sectionStudio(page, 'effilage')
      const emprunt = await lire()
      if (CAPTURES !== null) await page.screenshot({ path: `${CAPTURES}/studio-effilage-emprunt.png` })
      await fermerStudio(page)
      j.cas('(R) Studio › Effilage : sous le Marqueur emprunté, les rangées de la carte Gomme sont atténuées et la note nomme la brosse ; rien sous la carte Gomme',
        'carte Gomme : 0 · Marqueur : ≥ 4 atténuées, note « Marqueur »', { propre, emprunt },
        propre.hors === 0 && propre.note === null && emprunt.hors >= 4 && (emprunt.note ?? '').includes('Marqueur'))
    })

    j.cas('aucune erreur de page', '0', erreurs.length === 0 ? 0 : erreurs.slice(0, 2).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
