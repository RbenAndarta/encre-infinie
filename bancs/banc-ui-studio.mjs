/**
 * BANC DU BRUSH STUDIO — UI-1 (sans prose, 02/10) puis UI-2 (plein écran, 05/10).
 *
 * Reda : « les pages qu'on a sont ridicules ». UI-1 a retiré la prose ; UI-2 met
 * le Studio en PLEIN ÉCRAN comme celui de Procreate (nav 232 / réglages 440 /
 * bloc d'essai), avec une nav à icônes et l'aperçu du trait, la barre du bloc
 * (pastille « Bloc d'essai » et son menu, « Annuler », « Terminé » jaune-orangé),
 * un bloc d'essai sur le papier du document, et Annuler qui rend la brosse
 * d'avant l'ouverture. Les deux réglages GLOBAUX (courbe de toutes les brosses,
 * prédiction) passent aux Préférences. Parties :
 *
 *  (S) STRUCTURE (UI-1) — sur cinq outils et CHAQUE section visible : aucun
 *      nœud de texte affiché de plus de 80 caractères, et (A82 n°2) un TOTAL par
 *      section borné à 400 (le plus long mesuré : 315, Aérographe › Stylet) —
 *      une prose découpée en nœuds courts passait sous la première borne ;
 *      aucun `<p>` ; chaque curseur a libellé ET valeur ; en-têtes en casse
 *      normale ≥ 14 px ; capsules sans chasse fixe ; on/off en interrupteurs,
 *      choix à deux en segmentés.
 *
 *  (P) PLEIN ÉCRAN (UI-2) — à 1320×840 : le Studio couvre la fenêtre, opaque ;
 *      trois zones de 232 / 440 / le reste ; la nav (titre 24 px/700, aperçu
 *      ≈ 200×44 ENCRÉ et qui suit un réglage, nom, sections à glyphe 18 px +
 *      libellé 14 px, rangées 44 px, l'active en accent, l'ordre de Procreate,
 *      aucune section vide, aucun emoji) ; la barre du bloc (56 px, pastille,
 *      Annuler en texte doux, Terminé #EBA243 à texte foncé ≥ 4,5:1 et cette
 *      couleur NULLE PART ailleurs) ; le bloc pleine hauteur sans marge, sur le
 *      papier du DOCUMENT (thème Chalkboard compris), trait à la couleur
 *      courante ; à 1000×700 la nav réduite à 64 px (icônes + infobulles) et le
 *      nom de la brosse dans la barre.
 *
 *  (D) DÉBORDEMENT (constat de Reda du 03/10) — à 1320×840 ET 1470×800, sur
 *      trois outils et CHAQUE section : la colonne des réglages tient dans la
 *      fenêtre ou DÉFILE, et aucun nœud de la coquille n'est visible hors d'elle.
 *
 *  (A) ANNULER / TERMINÉ / ÉCHAP — neuf familles de réglages tournées au vrai
 *      pointeur, puis « Annuler » : le MODÈLE revient à l'identique, le trait
 *      d'après est celui d'avant AU PIXEL, et le rechargement le confirme ;
 *      « Terminé » et Échap ferment en gardant ; la gomme retrouve son mode.
 *
 *  (M) MENU DU BLOC — la pastille ouvre le menu ; « Effacer le bloc » vide le
 *      bloc ; « Réinitialiser tous les réglages » rend l'usine, et Annuler la
 *      défait encore.
 *
 *  (G) GLOBAUX — ni « Toutes » ni « Prédiction » au Studio ; dans Préférences :
 *      l'éditeur de la courbe globale (glisser = une poignée, Réinitialiser),
 *      la prédiction, et « Valeurs d'usine » qui les remet tous deux.
 *
 *  (X) LES SUITES A82 — n°1 la capsule de la taille du motif suit son curseur
 *      (dans F) ; n°2 seuil FIXE au pixel + borne par section (S) ; n°3 le refus
 *      du grain garde son remède ; n°4 l'aperçu de la dynamique de couleur
 *      n'est plus rangé sous « Pression → couleur » ; n°5 la limite de la
 *      courbe à la souris se LIT (plus seulement au survol).
 *
 *  (F) FONCTION (UI-1, migrée) — chaque contrôle du Studio au vrai pointeur
 *      règle le modèle et sa capsule ; au pixel, un trait d'après réglage
 *      diffère du trait d'avant ; ⌘Z, fermeture/réouverture, rechargement.
 *
 *  (K) MODAL (corrections de la garde UI-2, décision du lead) — Studio ouvert,
 *      `l` / `c` / `b` / `e` / `q` / `?` / `s` ne changent ni l'outil ni les
 *      panneaux, focus dans la nav comme hors de tout contrôle ; Échap, menu
 *      du bloc ouvert, ne ferme QUE le menu (le second Échap ferme le Studio) ;
 *      un changement d'outil par l'API (qui ne passe pas par le clavier) ferme
 *      le Studio par « Terminé ». Contre-preuve : la garde neutralisée
 *      (`__encre.studioGardeClavier(1)`), `l` ouvre les Calques DERRIÈRE lui.
 *
 *  (C) CLAVIER — rôle `dialog`, focus sur la section active à l'ouverture, ↑↓
 *      dans la nav, `aria-valuetext` = la capsule, Tab parcourt la section sans
 *      piège, Espace, flèches, Échap depuis un curseur/interrupteur/segment.
 *
 * CONTRE-PREUVES : un paragraphe, puis une prose découpée en nœuds courts,
 * injectés DOIVENT faire tomber (S) ; « Terminé » ne doit PAS rendre la brosse
 * d'avant (A) ; un même trait rejoué sans réglage n'est pas « différent » (F) ;
 * un clic hors piste ne règle rien (F) ; Maj ne ferme pas le Studio (C) ; une
 * colonne de réglages forcée à `overflow: visible` doit faire tomber (D).
 *
 *     ENCRE_URL=http://127.0.0.1:4302 npm run banc:ui-studio
 *     BANC_SEUL=S,P,D,A,M,G,X,K,F,C …   (parties)
 */

import { ouvrirPreferences, montrerPreference } from './prefs-pilote.mjs'
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { ouvrirStudio as porteStudio } from './barre-pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'
const SEUL = process.env.BANC_SEUL?.split(',') ?? null
const joue = (k) => SEUL === null || SEUL.includes(k)
/** Borne d'un texte affiché, en caractères. Voir l'en-tête. */
const BORNE = 80
/** Borne du texte affiché d'UNE section, en caractères (A82 n°2). */
const BORNE_SECTION = 400
/**
 * SEUIL FIXE au pixel (A82 n°2) — l'ancien `max(40, 3·bruit)` rendait la
 * contre-preuve « bruit > seuil » fausse par construction. Mesuré sur HEAD
 * (02/10) : bruit d'un même trait rejoué 6 à 33 échantillons, effets de
 * réglage 474 à 2 941. 150 ≈ 4,5 × le plus grand bruit et un tiers du plus
 * petit effet : la marge est des deux côtés.
 */
const SEUIL = 150
/** L'ordre de Procreate, restreint à ce qui existe (UI-2). */
const ORDRE_BROSSE = ['Stabilisation', 'Effilage', 'Forme', 'Grain', 'Dynamique de couleur', 'Dynamique', 'Stylet', 'Propriétés']
const ORDRE_GOMME = ['Gomme', ...ORDRE_BROSSE]
/** Le jaune-orangé de « Terminé » (choix de Reda du 05/10). */
const VALIDER = 'rgb(235, 162, 67)'

/* ─────────────────────────── outillage ─────────────────────────── */

const studioOuvert = (page) => page.evaluate(() => document.getElementById('studio')?.classList.contains('ouvert') ?? false)

/** Par sa porte (TL2 : la carte active, ou « Studio de la gomme » ; le carré
 * sur un arbre d'avant) — `barre-pilote.mjs`. */
async function ouvrirStudio(page) {
  for (let i = 0; i < 2 && !(await studioOuvert(page)); i++) await porteStudio(page)
  return studioOuvert(page)
}

/** Ferme par Échap (le geste de la main), et vérifie. */
async function fermerStudio(page) {
  if (!(await studioOuvert(page))) return true
  await page.keyboard.press('Escape')
  await page.waitForTimeout(150)
  return !(await studioOuvert(page))
}

/** Choisit la section par son libellé EXACT (le geste : `pointerdown`). */
async function section(page, nom) {
  const ok = await page.evaluate((nom) => {
    const b = [...document.querySelectorAll('#studio-sections button')].find((x) => x.textContent.trim() === nom)
    if (b === undefined || b.getBoundingClientRect().width === 0) return false
    const r = b.getBoundingClientRect()
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + 4, clientY: r.y + 4 }))
    return true
  }, nom)
  await page.waitForTimeout(80)
  return ok
}

/** Sections visibles pour l'outil courant. */
const sectionsVisibles = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('#studio-sections button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => b.textContent.trim()),
  )

/** Clique un élément par sélecteur s'il existe et se voit — sinon rend faux
 * (un banc qui attend 30 s un bouton absent sur HEAD ne dit rien de plus). */
async function cliquer(page, sel) {
  const r = await page.evaluate((sel) => {
    const e = document.querySelector(sel)
    if (e === null) return null
    const b = e.getBoundingClientRect()
    return b.width > 0 && b.height > 0 ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null
  }, sel)
  if (r === null) return false
  await page.mouse.click(r.x, r.y)
  await frame(page, 1)
  return true
}

/** LE MODÈLE, à plat — lu là où il est APPLIQUÉ, jamais au DOM. */
const lireModele = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const T = E.tools
    const f = T.facets()
    const p = T.instantane()
    const o = {
      outil: T.tool,
      size: f.size.value,
      opacity: f.opacity.value,
      streamline: f.streamline.value,
      pressure: f.pressure.value,
      taperDebut: f.taperMul.debut,
      taperFin: f.taperMul.fin,
      pointe: f.pointe.value,
      lie: f.taperLie,
      tip: f.tip,
      grain: f.grain.value,
      durete: f.durete.value,
      opaPression: f.opacite.pression.value,
      opaVitesse: f.opacite.vitesse.value,
      fonduDebut: f.opacite.fonduDebut.value,
      fonduFin: f.opacite.fonduFin.value,
      attenuation: f.opacite.attenuation.value,
      eraserMode: f.eraserMode,
      grainTaille: E.grain().taille,
      prediction: E.prediction().reglage.horizonMs,
    }
    if (p !== null) {
      o.courbe = JSON.stringify(p.courbe)
      o.dyn = p.dyn
      o.stab = p.stab[0]
      o.filtre = p.stab[1]
      o.expression = p.stab[2]
      o.tiltAmount = p.tilt?.[0]
      o.tiltSeuil = p.tilt?.[1]
      ;(p.couleur ?? []).forEach((v, i) => (o['cd' + i] = v))
    }
    const n = E.pression(16).noeuds
    o.noeudsGlobale = n.globale
    o.noeudsBrosse = n.brosse
    return o
  })

/** Les clés qui diffèrent entre deux lectures du modèle. */
const diffModele = (a, b, sauf = []) => Object.keys(a).filter((k) => !sauf.includes(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k]))

/** La rangée d'un réglage, par le texte EXACT d'un de ses libellés candidats
 * (HEAD et patché ne nomment pas les on/off pareil). Ramenée dans la vue. */
const rangee = (page, libelles) =>
  page.evaluate((libelles) => {
    const row = [...document.querySelectorAll('#studio-reglages .reglage')].find(
      (r) => libelles.includes(r.querySelector('label')?.textContent ?? '') && r.getBoundingClientRect().height > 0,
    )
    if (!row) return null
    const i = row.querySelector("input[type='range']")
    const bascule = row.querySelector('[role="switch"]') ?? (i ? null : row.querySelector('button'))
    const cible = i ?? bascule
    if (!cible) return null
    cible.scrollIntoView({ block: 'center' })
    const r = cible.getBoundingClientRect()
    const etat = bascule ? (bascule.hasAttribute('aria-checked') ? bascule.getAttribute('aria-checked') === 'true' : bascule.classList.contains('actif')) : null
    return {
      x: r.x, y: r.y, w: r.width, h: r.height,
      curseur: !!i, desactive: cible.disabled, v: i ? i.value : null, min: i ? +i.min : null, max: i ? +i.max : null,
      cap: row.querySelector('.valeur')?.textContent ?? null, etat,
    }
  }, libelles)

/** Un segment, par son texte exact, dans la section visible. */
/** Le libellé du segment « trait entier » de la section Gomme : « Trait
 * entier » depuis TG (le mot du bandeau du panneau), « Trait » avant. Lu au
 * DOM, la section n'a pas besoin d'être affichée. */
const libTrait = (page) =>
  page.evaluate(() => ([...document.querySelectorAll('#studio-section-gomme button')].some((b) => b.textContent.trim() === 'Trait entier') ? 'Trait entier' : 'Trait'))

const segment = (page, texte) =>
  page.evaluate((texte) => {
    const b = [...document.querySelectorAll('#studio-reglages button')].find((x) => x.textContent.trim() === texte && x.getBoundingClientRect().width > 0)
    if (!b) return null
    b.scrollIntoView({ block: 'center' })
    const r = b.getBoundingClientRect()
    const etat = b.hasAttribute('aria-pressed') ? b.getAttribute('aria-pressed') === 'true' : b.classList.contains('actif')
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, etat, desactive: b.disabled }
  }, texte)

/** Un clic sur la piste d'un curseur, du côté opposé à son bouton (ou à
 * `frac` imposé). Rend vrai si le curseur existe et est vivant. */
async function cliquerCurseur(page, libelle, frac = null) {
  const r = await rangee(page, [libelle])
  if (r === null || !r.curseur || r.desactive) return false
  const pos = (Number(r.v) - r.min) / (r.max - r.min)
  const f = frac ?? (pos > 0.5 ? 0.15 : 0.85)
  await page.mouse.click(r.x + 8 + (r.w - 16) * f, r.y + r.h / 2)
  await frame(page, 1)
  return true
}

/** Glisse une poignée d'une courbe (des respirations : sans elles, les
 * mouvements CDP se perdent — banc:vignettes). `hote` : le conteneur. */
async function glisserCourbe(page, cdp, hote = '#studio-reglages') {
  const b = await page.evaluate((hote) => {
    const c = [...document.querySelectorAll(`${hote} canvas.courbe-pression`)].find((x) => x.getBoundingClientRect().width > 20)
    if (!c) return null
    c.scrollIntoView({ block: 'center' })
    const r = c.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  }, hote)
  if (b === null) return false
  const cx = b.x + b.w * 0.5
  const cy = b.y + b.h * 0.5
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1, buttons: 1 })
  await page.waitForTimeout(60)
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx, y: cy - (b.h * 0.3 * i) / 8, button: 'left', buttons: 1 })
    await page.waitForTimeout(25)
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy - b.h * 0.3, button: 'left', clickCount: 1, buttons: 0 })
  await page.waitForTimeout(150)
  return true
}

/** Contraste WCAG entre deux `rgb(…)` calculés. */
function contraste(a, b) {
  const lum = (s) => {
    const m = s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((c) => {
      const v = c / 255
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
    })
    return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]
  }
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

/* ───────────────────── la structure d'une section ───────────────────── */

const auditer = (page) =>
  page.evaluate((BORNE) => {
    const host = document.getElementById('studio-reglages')
    const vu = (el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
    }
    const w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT)
    const longs = []
    let total = 0
    let n
    while ((n = w.nextNode())) {
      const t = n.textContent.replace(/\s+/g, ' ').trim()
      if (t === '' || !vu(n.parentElement)) continue
      total += t.length
      if (t.length > BORNE) longs.push(`${t.slice(0, 50)}…(${t.length})`)
    }
    const paragraphes = [...host.querySelectorAll('p')].filter(vu).length
    const curseurs = [...host.querySelectorAll("input[type='range']")].filter(vu)
    const sansLibelle = curseurs.filter((i) => {
      const row = i.closest('.reglage')
      return !(row?.querySelector('label')?.textContent.trim()) || !(row?.querySelector('.valeur')?.textContent.trim())
    }).length
    const h3 = [...host.querySelectorAll('h3')].filter(vu)
    const crient = h3.filter((h) => {
      const cs = getComputedStyle(h)
      return cs.textTransform === 'uppercase' || parseFloat(cs.fontSize) < 14
    }).length
    const caps = [...host.querySelectorAll('.valeur')].filter(vu)
    const capsMono = caps.filter((c) => /mono|menlo|courier/i.test(getComputedStyle(c).fontFamily)).length
    const interrupteurs = [...host.querySelectorAll('[role="switch"][aria-checked]')].filter(vu).length
    const segments = [...host.querySelectorAll('[role="group"] button[aria-pressed]')].filter(vu).length
    return { total, longs, paragraphes, curseurs: curseurs.length, sansLibelle, h3: h3.length, crient, caps: caps.length, capsMono, interrupteurs, segments }
  }, BORNE)

/** Interrupteurs et segmentés ATTENDUS par section. Le Stylet n'a plus de
 * segmenté depuis UI-2 (« Cette brosse | Toutes » : la globale est aux
 * Préférences). */
const ATTENDUS = {
  Stylet: { interrupteurs: 1, segments: 0 },
  Effilage: { interrupteurs: 1, segments: 0 },
  Forme: { interrupteurs: 0, segments: 2 },
  Gomme: { interrupteurs: 0, segments: 2 },
}

/* ─────────────────────────── le pixel ─────────────────────────── */

/** Le geste d'essai : une ligne qui ondule ET tremble (le lissage doit avoir de
 * quoi lisser), à pression montante (la pression doit avoir de quoi piloter). */
function gesteEssai() {
  const pts = []
  for (let i = 0; i <= 60; i++) {
    const u = i / 60
    pts.push([330 + 560 * u, 430 + 40 * Math.sin(u * Math.PI * 3) + (i % 2 ? 5 : -5), 0.12 + 0.88 * u])
  }
  return pts
}

/** Échantillon de l'image EXPORTÉE (le chemin du bouton d'export) sur la bande du geste. */
const signature = (page) =>
  page.evaluate(async () => {
    const E = window.__encre
    const b = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!b.ok) return null
    const out = []
    for (let y = 360; y < 500; y += 2) for (let x = 300; x < 920; x += 2) {
      const p = E.exportPixel(x, y)
      out.push(p === null ? 0 : p[0], p === null ? 0 : p[1], p === null ? 0 : p[2])
    }
    return out
  })

/** Nombre d'échantillons qui diffèrent de plus de 10 sur un canal. */
function ecart(a, b) {
  if (a === null || b === null || a.length !== b.length) return -1
  let n = 0
  for (let k = 0; k < a.length; k += 3) {
    if (Math.abs(a[k] - b[k]) > 10 || Math.abs(a[k + 1] - b[k + 1]) > 10 || Math.abs(a[k + 2] - b[k + 2]) > 10) n++
  }
  return n
}

/** Pose le geste d'essai, mesure, annule. Studio FERMÉ (le trait va au canvas). */
async function tracerEtMesurer(page, cdp) {
  await geste(cdp, gesteEssai(), { type: 'pen' })
  await frame(page, 4)
  // Fondu de naissance : des millisecondes RÉELLES (leçon n°41).
  await page.waitForTimeout(400)
  const sig = await signature(page)
  await page.evaluate(() => window.__encre.history.undo())
  await frame(page, 3)
  return sig
}

/** Un geste dans le BLOC D'ESSAI (proportionnel à sa boîte). */
async function essaiPad(page, cdp) {
  const b = await page.evaluate(() => {
    const c = document.getElementById('studio-pad')
    const r = c?.getBoundingClientRect()
    return r && r.width > 1 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null
  })
  if (b === null) return false
  const pts = []
  for (let i = 0; i <= 30; i++) {
    const t = i / 30
    pts.push([b.x + b.w * (0.15 + 0.7 * t), b.y + b.h * (0.5 - 0.2 * Math.sin(2 * Math.PI * t)), 0.4 + 0.5 * Math.sin(Math.PI * t)])
  }
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 3)
  return true
}

/** Encre du bloc : pixels non transparents, et la teinte dominante des pleins. */
const encrePad = (page) =>
  page.evaluate(() => {
    const c = document.getElementById('studio-pad')
    if (c === null || c.width === 0) return null
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    let encre = 0
    const teintes = new Map()
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue
      encre++
      if (d[i + 3] === 255) {
        const k = `${d[i]},${d[i + 1]},${d[i + 2]}`
        teintes.set(k, (teintes.get(k) ?? 0) + 1)
      }
    }
    let dominante = null
    let max = 0
    for (const [k, n] of teintes) if (n > max) { max = n; dominante = k }
    return { encre, dominante }
  })

/* ─────────────────────────── la coquille (UI-2) ─────────────────────────── */

/** Géométrie et style de la coquille, lus au RENDU (jamais à l'état). Tolère
 * l'absence de chaque pièce (HEAD n'a ni aperçu, ni barre à pastille). */
const coquille = (page) =>
  page.evaluate(() => {
    const st = document.getElementById('studio')
    if (st === null) return null
    const R = (e) => {
      if (!e) return null
      const r = e.getBoundingClientRect()
      return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }
    }
    const cs = (e) => (e ? getComputedStyle(e) : null)
    const nav = st.querySelector('.studio-nav')
    const reg = document.getElementById('studio-reglages')
    const cadre = st.querySelector('.studio-pad-cadre')
    const pad = document.getElementById('studio-pad')
    const barre = st.querySelector('.studio-pad-barre')
    const titre = st.querySelector('.studio-titre')
    const apercu = document.getElementById('studio-apercu')
    const nom = document.getElementById('studio-outil')
    const nomCompact = document.getElementById('studio-outil-compact')
    const pastille = document.getElementById('studio-pad-menu-btn')
    const annuler = document.getElementById('studio-annuler')
    const termine = document.getElementById('studio-fermer')
    let encreApercu = 0
    if (apercu !== null && apercu.width > 0) {
      const d = apercu.getContext('2d').getImageData(0, 0, apercu.width, apercu.height).data
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) encreApercu++
    }
    const boutons = [...document.querySelectorAll('#studio-sections button')].filter((b) => b.getBoundingClientRect().width > 0)
    const sections = boutons.map((b) => {
      const svg = b.querySelector('svg')
      const lib = b.querySelector('span')
      return {
        nom: b.textContent.trim(),
        title: b.title,
        data: b.dataset.section ?? null,
        h: Math.round(b.getBoundingClientRect().height),
        svg: svg ? R(svg) : null,
        libPx: lib ? parseFloat(cs(lib).fontSize) : null,
        libPoids: lib ? cs(lib).fontWeight : null,
        libVu: lib ? lib.getBoundingClientRect().width > 0 : false,
        actif: b.getAttribute('aria-selected') === 'true' || b.classList.contains('actif'),
        fond: cs(b).backgroundColor,
      }
    })
    return {
      st: R(st), stFond: cs(st).backgroundColor, stOpacite: cs(st).opacity,
      nav: R(nav), reg: R(reg), cadre: R(cadre), pad: R(pad), barre: R(barre),
      padFond: cs(pad)?.backgroundColor ?? null, padMarge: pad ? cs(pad).margin : null, padRayon: pad ? cs(pad).borderRadius : null,
      titre: titre ? { texte: titre.textContent.trim(), px: parseFloat(cs(titre).fontSize), poids: cs(titre).fontWeight } : null,
      apercu: R(apercu), encreApercu,
      nom: nom ? { texte: nom.textContent.trim(), px: parseFloat(cs(nom).fontSize), poids: cs(nom).fontWeight, vu: nom.getBoundingClientRect().width > 0 } : null,
      nomCompact: nomCompact ? { texte: nomCompact.textContent.trim(), vu: nomCompact.getBoundingClientRect().width > 0 } : null,
      pastille: pastille ? { texte: pastille.textContent.trim(), h: R(pastille).h, popup: pastille.getAttribute('aria-haspopup') } : null,
      annuler: annuler ? { texte: annuler.textContent.trim(), couleur: cs(annuler).color, fond: cs(annuler).backgroundColor } : null,
      termine: termine ? { texte: termine.textContent.trim(), fond: cs(termine).backgroundColor, couleur: cs(termine).color, rayon: cs(termine).borderRadius } : null,
      sections,
      outil: window.__encre.tools.facets().nom,
    }
  })

/** Les éléments de TOUTE la page qui portent le fond `rgb` donné (hors le
 * bouton visé) — la couleur de « Terminé » doit lui être réservée. */
const porteurs = (page, rgb, sauf) =>
  page.evaluate(([rgb, sauf]) => [...document.querySelectorAll('body *')]
    .filter((e) => e.id !== sauf && getComputedStyle(e).backgroundColor === rgb)
    .map((e) => e.id || e.className || e.tagName).slice(0, 5), [rgb, sauf])

/**
 * DÉBORDEMENT (constat de Reda du 03/10). Pour la section visible : la colonne
 * des réglages tient (dernier enfant visible ≤ son bas) OU défile (`overflow`
 * auto/scroll, contenu plus haut que la boîte, boîte ≤ la coquille) ; et AUCUN
 * nœud de la coquille n'est visible hors d'elle : un nœud sans ancêtre qui le
 * rogne (jusqu'à `#studio` exclu) doit tenir dans la coquille, un ancêtre qui
 * rogne doit lui-même y tenir — et la coquille, dans la fenêtre.
 */
const debordement = (page) =>
  page.evaluate(() => {
    const st = document.getElementById('studio')
    const reg = document.getElementById('studio-reglages')
    if (st === null || reg === null) return null
    const S = st.getBoundingClientRect()
    const dans = (r, b, tol = 1) => r.left >= b.left - tol && r.top >= b.top - tol && r.right <= b.right + tol && r.bottom <= b.bottom + tol
    const fen = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
    const rogne = (e) => {
      const c = getComputedStyle(e)
      return c.overflowX !== 'visible' || c.overflowY !== 'visible'
    }
    reg.scrollTop = 0
    const R = reg.getBoundingClientRect()
    const cs = getComputedStyle(reg)
    const enfants = [...reg.querySelectorAll('*')].filter((e) => {
      const r = e.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    })
    const basContenu = enfants.reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), R.top)
    const tient = basContenu <= R.bottom + 1
    const defile = reg.scrollHeight > reg.clientHeight + 1 && (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && R.bottom <= S.bottom + 1
    const dehors = []
    for (const e of st.querySelectorAll('*')) {
      const r = e.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      let a = e.parentElement
      let clip = null
      while (a !== null && a !== st) {
        if (rogne(a)) { clip = a; break }
        a = a.parentElement
      }
      const cible = clip === null ? r : clip.getBoundingClientRect()
      if (!dans(cible, S)) dehors.push((clip ?? e).id || (clip ?? e).className || (clip ?? e).tagName)
    }
    return {
      coquilleDansFenetre: dans(S, fen) && getComputedStyle(st).overflow !== 'visible',
      tient, defile, basContenu: Math.round(basContenu), basColonne: Math.round(R.bottom), hautCoquille: Math.round(S.bottom),
      dehors: [...new Set(dehors)].slice(0, 4),
    }
  })

/* ─────────────────────────── le jeu ─────────────────────────── */

await jouer('Brush Studio — sans prose (UI-1), plein écran (UI-2)', async (j) => {
  /* ══════════════ (S) STRUCTURE ══════════════ */
  if (joue('S')) {
    const OUTILS = [
      { nom: 'Stylo', query: '?seed=1', brosse: 'pen' },
      { nom: 'Fusain', query: '?seed=1', brosse: 'fusain' },
      { nom: 'Surligneur', query: '?seed=1', brosse: 'highlight' },
      { nom: 'Gomme', query: '?seed=1', gomme: true },
      { nom: 'Aérographe', query: '?seed=1&labo=1', brosse: 'aerographe' },
    ]
    let totalProse = 0
    let plusLongueSection = 0
    for (const O of OUTILS) {
      const { page, fermer } = await ouvrir({ query: O.query, w: 1320, h: 840, base: BASE })
      try {
        if (O.gomme) await page.click('#btn-gomme')
        else await page.evaluate((b) => window.__encre.tools.choisirBrosse(b), O.brosse)
        await page.waitForTimeout(150)
        const ouvert = await ouvrirStudio(page)
        j.cas(`(S) ${O.nom} : le Studio s'ouvre`, 'ouvert', ouvert, ouvert)
        if (!ouvert) continue
        for (const s of await sectionsVisibles(page)) {
          await section(page, s)
          const a = await auditer(page)
          totalProse += a.total
          plusLongueSection = Math.max(plusLongueSection, a.total)
          j.cas(`(S) ${O.nom} › ${s} : aucun texte affiché > ${BORNE} car., ≤ ${BORNE_SECTION} au total, aucun <p>`, `0 · ≤ ${BORNE_SECTION} · 0`,
            `${a.longs.length} · ${a.total} · ${a.paragraphes}${a.longs.length ? ' — ' + a.longs.slice(0, 2).join(' | ') : ''}`,
            a.longs.length === 0 && a.total <= BORNE_SECTION && a.paragraphes === 0)
          j.cas(`(S) ${O.nom} › ${s} : chaque curseur a son libellé ET sa valeur`, '0 sans', `${a.sansLibelle} sans / ${a.curseurs}`, a.sansLibelle === 0)
          j.cas(`(S) ${O.nom} › ${s} : en-têtes en casse normale ≥ 14 px, capsules sans chasse fixe`, '0 · 0',
            `${a.crient}/${a.h3} en-têtes · ${a.capsMono}/${a.caps} capsules`, a.crient === 0 && a.capsMono === 0 && a.h3 > 0)
          const att = ATTENDUS[s]
          if (att) {
            j.cas(`(S) ${O.nom} › ${s} : on/off en interrupteurs, choix à deux en segmentés`,
              `${att.interrupteurs} interrupteur(s) · ≥ ${att.segments} segments`, `${a.interrupteurs} · ${a.segments}`,
              a.interrupteurs >= att.interrupteurs && a.segments >= att.segments && (att.interrupteurs === 0 || a.interrupteurs > 0))
          }
        }
        // CONTRE-PREUVES : un paragraphe, puis une prose DÉCOUPÉE en nœuds courts
        // (chacun sous la borne par nœud) doivent faire tomber la mesure.
        if (O.nom === 'Stylo') {
          await section(page, 'Propriétés')
          await page.evaluate(() => {
            const p = document.createElement('p')
            p.id = 'banc-paragraphe'
            p.textContent = 'Un paragraphe d’ingénieur injecté par le banc pour prouver que la mesure sait encore dire non : il dépasse largement la borne.'
            document.querySelector('#studio-reglages > div:not([style*="none"])').appendChild(p)
          })
          let a = await auditer(page)
          j.cas('(S) contre-preuve : un paragraphe injecté est vu', 'aucun texte long', `${a.longs.length} long(s), ${a.paragraphes} <p>`,
            a.longs.length === 0 && a.paragraphes === 0, { contrePreuve: true })
          await page.evaluate(() => document.getElementById('banc-paragraphe')?.remove())
          await page.evaluate(() => {
            const d = document.createElement('div')
            d.id = 'banc-decoupee'
            // Huit nœuds de ~57 caractères : chacun SOUS la borne par nœud, le
            // total au-dessus de la borne par section — seule cette dernière
            // peut le voir.
            for (let i = 0; i < 8; i++) {
              const s = document.createElement('span')
              s.style.display = 'block'
              s.textContent = `Phrase ${i} d’une prose découpée exprès en morceaux courts.`
              d.appendChild(s)
            }
            document.querySelector('#studio-reglages > div:not([style*="none"])').appendChild(d)
          })
          a = await auditer(page)
          j.cas(`(S) contre-preuve (A82 n°2) : une prose découpée en nœuds < ${BORNE} car. passe la borne par section`, `≤ ${BORNE_SECTION} au total`,
            `${a.total} car. au total, ${a.longs.length} nœud(s) long(s)`, a.total <= BORNE_SECTION && a.longs.length === 0, { contrePreuve: true })
          await page.evaluate(() => document.getElementById('banc-decoupee')?.remove())
        }
      } finally {
        await fermer()
      }
    }
    j.note(`(S) texte affiché dans la colonne des réglages, toutes sections et outils confondus : ${totalProse} caractères ; la plus longue section : ${plusLongueSection}`)
  }

  /* ══════════════ (P) PLEIN ÉCRAN, ZONES, NAV, BARRE, BLOC ══════════════ */
  if (joue('P')) {
    {
      const W = 1320
      const H = 840
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H, base: BASE })
      try {
        await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
        await ouvrirStudio(page)
        await page.waitForTimeout(150)
        const c = await coquille(page)
        const opaque = c !== null && /^rgb\(/.test(c.stFond) && c.stOpacite === '1'
        j.cas('(P) le Studio couvre TOUTE la fenêtre, opaque', `0,0 ${W}×${H} · fond opaque`,
          c === null ? 'absent' : `${c.st.x},${c.st.y} ${c.st.w}×${c.st.h} · fond ${c.stFond}`,
          c !== null && c.st.x === 0 && c.st.y === 0 && c.st.w === W && c.st.h === H && opaque)
        const z = (r) => (r === null ? 'absente' : `${r.x}+${r.w}`)
        j.cas('(P) trois zones côte à côte, pleine hauteur : nav 232, réglages 440, bloc = le reste',
          `nav 0+232 · réglages 232+440 · bloc 672+${W - 672}, hauteur ${H}`,
          c === null ? 'absent' : `nav ${z(c.nav)} · réglages ${z(c.reg)} · bloc ${z(c.cadre)} · h ${c.nav?.h}/${c.reg?.h}/${c.cadre?.h}`,
          c !== null && c.nav !== null && c.cadre !== null &&
            c.nav.x === 0 && c.nav.w === 232 && c.reg.x === 232 && c.reg.w === 440 && c.cadre.x === 672 && c.cadre.w === W - 672 &&
            c.nav.h === H && c.reg.h === H && c.cadre.h === H)
        j.cas('(P) nav : titre « Studio de brosse » 24 px / 700, nom de la brosse 12 px / 600',
          'titre 24/700 · nom = outil, 12/600',
          c?.titre ? `« ${c.titre.texte} » ${c.titre.px}/${c.titre.poids} · nom « ${c.nom?.texte} » ${c.nom?.px}/${c.nom?.poids}` : 'titre absent',
          c?.titre?.texte === 'Studio de brosse' && c.titre.px === 24 && Number(c.titre.poids) === 700 &&
            c.nom?.texte === c.outil && c.nom.px === 12 && Number(c.nom.poids) === 600)
        j.cas('(P) nav : l’aperçu du trait (≈ 200 × 44) est ENCRÉ', '200×44, > 100 px d’encre',
          c?.apercu ? `${c.apercu.w}×${c.apercu.h} · ${c.encreApercu} px` : 'absent',
          c?.apercu?.w === 200 && c.apercu.h === 44 && c.encreApercu > 100)
        // L'aperçu SUIT la brosse : la taille réglée change son encre.
        {
          const e0 = c?.encreApercu ?? 0
          await section(page, 'Propriétés')
          await cliquerCurseur(page, 'Taille', 0.95)
          await page.waitForTimeout(120)
          const e1 = (await coquille(page))?.encreApercu ?? 0
          await cliquerCurseur(page, 'Taille', 0.05)
          await page.waitForTimeout(120)
          const e2 = (await coquille(page))?.encreApercu ?? 0
          j.cas('(P) l’aperçu se repeint quand un réglage change (taille max puis min)', 'encre max > encre min',
            `${e0} → ${e1} (max) → ${e2} (min)`, c?.apercu != null && e1 > e2 * 1.5)
        }
        const noms = c?.sections.map((s) => s.nom) ?? []
        j.cas('(P) nav : l’ordre de Procreate, restreint à ce qui existe, et rien d’autre', ORDRE_BROSSE.join(' · '), noms.join(' · '),
          JSON.stringify(noms) === JSON.stringify(ORDRE_BROSSE))
        const sansGlyphe = c?.sections.filter((s) => s.svg === null || Math.abs(s.svg.w - 18) > 0.5 || Math.abs(s.svg.h - 18) > 0.5) ?? []
        const libelles = c?.sections.filter((s) => s.libPx !== 14 || Number(s.libPoids) !== 500) ?? []
        const hauteurs = c?.sections.filter((s) => s.h !== 44) ?? []
        j.cas('(P) nav : chaque rangée = glyphe 18 px + libellé 14 px / 500, hauteur 44 px',
          '0 écart', `${sansGlyphe.length} sans glyphe 18 · ${libelles.length} libellés ≠ 14/500 · ${hauteurs.length} rangées ≠ 44`,
          c !== null && c.sections.length > 0 && sansGlyphe.length === 0 && libelles.length === 0 && hauteurs.length === 0)
        const actives = c?.sections.filter((s) => s.actif) ?? []
        j.cas('(P) nav : UNE section active, en accent (`--accent-appui`)', '1 · rgb(10, 111, 216)',
          `${actives.length} · ${actives.map((s) => `${s.nom} ${s.fond}`).join(', ')}`,
          actives.length === 1 && actives[0].fond === 'rgb(10, 111, 216)')
        const texteNav = await page.evaluate(() => document.querySelector('.studio-nav, #studio-sections')?.textContent ?? '')
        j.cas('(P) nav : aucun emoji, aucune section vide (« à venir »), ni « Apple Pencil », ni « Aperçu » / « À propos »', 'aucun',
          `${/\p{Extended_Pictographic}/u.test(texteNav) ? 'EMOJI ' : ''}${/à venir/i.test(texteNav) ? '« à venir » ' : ''}${/Apple Pencil/.test(texteNav) ? '« Apple Pencil » ' : ''}${noms.some((n) => /^(Aperçu|À propos)/.test(n)) ? 'Aperçu/À propos' : ''}` || 'aucun',
          !/\p{Extended_Pictographic}/u.test(texteNav) && !/à venir/i.test(texteNav) && !/Apple Pencil/.test(texteNav) && !noms.some((n) => /^(Aperçu|À propos)/.test(n)))
        j.cas('(P) nav : chaque bouton porte `data-section` (la clef stable des bancs)', 'toutes',
          c?.sections.map((s) => s.data).join(',') ?? 'absent', c !== null && c.sections.length > 0 && c.sections.every((s) => s.data !== null))
        // ——— la barre du bloc ———
        j.cas('(P) barre du bloc : 56 px, pastille « Bloc d’essai » (menu), « Annuler » en texte doux, « Terminé » en capsule',
          '56 · pastille + menu · Annuler rgba(255, 255, 255, 0.6) · Terminé',
          c?.barre ? `${c.barre.h} · « ${c.pastille?.texte} » ${c.pastille?.popup} · « ${c.annuler?.texte} » ${c.annuler?.couleur} · « ${c.termine?.texte} »` : 'absente',
          c?.barre?.h === 56 && c.pastille?.texte === "Bloc d'essai" && c.pastille.popup === 'menu' &&
            c.annuler?.texte === 'Annuler' && c.annuler.couleur === 'rgba(255, 255, 255, 0.6)' && c.termine?.texte === 'Terminé')
        const ratio = c?.termine ? contraste(c.termine.fond, c.termine.couleur) : 0
        const autres = await porteurs(page, VALIDER, 'studio-fermer')
        j.cas('(P) « Terminé » JAUNE-ORANGÉ #EBA243, texte foncé lisible (≥ 4,5:1), couleur réservée à lui seul',
          `${VALIDER} · ≥ 4,5 · aucun autre porteur`,
          c?.termine ? `${c.termine.fond} · texte ${c.termine.couleur} · ${ratio.toFixed(2)}:1 · autres [${autres.join(', ')}]` : 'absent',
          c?.termine?.fond === VALIDER && ratio >= 4.5 && autres.length === 0)
        // ——— le bloc ———
        j.cas('(P) bloc d’essai pleine hauteur, sans marge ni cadre (collé aux réglages et à la barre)',
          `x 672 · haut = bas de la barre · bas ${H} · marge 0 · rayon 0`,
          c?.pad ? `x ${c.pad.x} · y ${c.pad.y} (barre ${c.barre ? c.barre.y + c.barre.h : '?'}) · bas ${c.pad.y + c.pad.h} · marge ${c.padMarge} · rayon ${c.padRayon}` : 'absent',
          c?.pad != null && c.barre != null && c.pad.x === 672 && c.pad.w === W - 672 && c.pad.y === c.barre.y + c.barre.h &&
            c.pad.y + c.pad.h === H && c.padMarge === '0px' && c.padRayon === '0px')
        const papier = await page.evaluate(() => window.__encre.galerieDoc?.()?.fond?.color ?? null)
        j.note(`(P) papier du document (galerieDoc) : ${papier} · fond du bloc : ${c?.padFond}`)
        j.cas('(P) fond du bloc = le papier du document (thème par défaut)', 'rgb(247, 245, 240)', c?.padFond ?? 'absent', c?.padFond === 'rgb(247, 245, 240)')
        // Thème de canvas SOMBRE (Chalkboard) : le fond du bloc doit suivre.
        await fermerStudio(page)
        const theme = await page.evaluate(() => {
          const b = document.querySelector('.cc-theme[title^="Chalkboard"]')
          if (b === null) return false
          b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
          return true
        })
        await frame(page, 3)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(150)
        await ouvrirStudio(page)
        await page.waitForTimeout(150)
        const c2 = await coquille(page)
        j.cas('(P) fond du bloc = le papier du document, thème Chalkboard (#24352c)', 'rgb(36, 53, 44)',
          `${theme ? '' : 'THÈME INTROUVABLE · '}${c2?.padFond}`, theme && c2?.padFond === 'rgb(36, 53, 44)')
        await essaiPad(page, cdp)
        const e = await encrePad(page)
        j.cas('(P) le trait d’essai est à la couleur COURANTE (encre du thème : #f3f1e7)', '243,241,231', e === null ? 'absent' : `${e.dominante} (${e.encre} px)`,
          e !== null && e.encre > 200 && e.dominante === '243,241,231')
        j.cas('(P) 1320 : aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
    // ——— nav RÉDUITE sous 1100 px ———
    {
      const W = 1000
      const H = 700
      const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: W, h: H, base: BASE })
      try {
        await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
        await ouvrirStudio(page)
        await page.waitForTimeout(150)
        const c = await coquille(page)
        j.cas('(P) sous 1100 px : nav de 64 px, réglages 440, bloc = le reste', `nav 64 · réglages 440 · bloc ${W - 504}`,
          c === null ? 'absent' : `nav ${c.nav?.w} · réglages ${c.reg?.w} · bloc ${c.cadre?.w}`,
          c?.nav?.w === 64 && c.reg?.w === 440 && c.cadre?.w === W - 504)
        const vus = c?.sections.filter((s) => s.libVu) ?? []
        const sansInfobulle = c?.sections.filter((s) => s.title !== s.nom) ?? []
        j.cas('(P) nav réduite : icônes seules, le libellé passe dans l’infobulle', '0 libellé visible · 0 sans infobulle',
          `${vus.length} libellé(s) visible(s) · ${sansInfobulle.length} sans infobulle · glyphes ${c?.sections.filter((s) => s.svg !== null).length}/${c?.sections.length}`,
          c !== null && c.sections.length > 0 && vus.length === 0 && sansInfobulle.length === 0 && c.sections.every((s) => s.svg !== null))
        j.cas('(P) nav réduite : le nom de la brosse reste écrit (barre du bloc)', `« ${c?.outil} » visible`,
          c?.nomCompact ? `« ${c.nomCompact.texte} » ${c.nomCompact.vu ? 'visible' : 'CACHÉ'}` : 'absent',
          c?.nomCompact?.vu === true && c.nomCompact.texte === c.outil)
        j.cas('(P) 1000 : aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
  }

  /* ══════════════ (D) DÉBORDEMENT — chaque section, deux tailles ══════════════ */
  if (joue('D')) {
    for (const [W, H] of [[1320, 840], [1470, 800]]) {
      for (const O of [
        { nom: 'Stylo', query: '?seed=1', brosse: 'pen' },
        { nom: 'Gomme', query: '?seed=1', gomme: true },
        { nom: 'Aérographe', query: '?seed=1&labo=1', brosse: 'aerographe' },
      ]) {
        const { page, fermer } = await ouvrir({ query: O.query, w: W, h: H, base: BASE })
        try {
          if (O.gomme) await page.click('#btn-gomme')
          else await page.evaluate((b) => window.__encre.tools.choisirBrosse(b), O.brosse)
          await page.waitForTimeout(150)
          await ouvrirStudio(page)
          const fautes = []
          let n = 0
          for (const s of await sectionsVisibles(page)) {
            await section(page, s)
            const d = await debordement(page)
            n++
            if (d === null) { fautes.push(`${s} : coquille absente`); continue }
            if (!d.coquilleDansFenetre) fautes.push(`${s} : coquille hors fenêtre`)
            if (!d.tient && !d.defile) fautes.push(`${s} : contenu ${d.basContenu} > colonne ${d.basColonne} et NE DÉFILE PAS`)
            if (d.dehors.length > 0) fautes.push(`${s} : hors coquille [${d.dehors.join(', ')}]`)
          }
          j.cas(`(D) ${W}×${H} · ${O.nom} : chaque section tient ou défile, rien n’est visible hors de la coquille`,
            `${n} sections sans faute`, fautes.length === 0 ? `${n} sections, 0 faute` : fautes.slice(0, 3).join(' · '), n > 0 && fautes.length === 0)
          if (W === 1470 && O.nom === 'Aérographe') {
            // CONTRE-PREUVE : la colonne forcée à `overflow: visible` (le
            // défaut que Reda a vu) doit être PRISE par la mesure.
            await section(page, 'Stylet')
            await page.evaluate(() => {
              const r = document.getElementById('studio-reglages')
              r.style.overflow = 'visible'
              r.style.height = 'auto'
              r.style.alignSelf = 'start'
              const p = document.createElement('div')
              p.id = 'banc-haut'
              p.style.height = '1200px'
              r.querySelector(':scope > div:not([style*="none"])')?.appendChild(p)
            })
            const d = await debordement(page)
            j.cas('(D) contre-preuve : une colonne qui GRANDIT au lieu de défiler est vue',
              'tient ou défile, rien dehors', d === null ? 'absent' : `tient ${d.tient} · défile ${d.defile} · dehors [${d.dehors.join(', ')}]`,
              d !== null && (d.tient || d.defile) && d.dehors.length === 0, { contrePreuve: true })
          }
        } finally {
          await fermer()
        }
      }
    }
  }

  /* ══════════════ (A) ANNULER / TERMINÉ / ÉCHAP ══════════════ */
  if (joue('A')) {
    /** Tourne neuf familles de réglages au VRAI pointeur ; rend le nombre de
     * gestes portés. */
    async function toutRegler(page, cdp) {
      let portes = 0
      const fait = async (ok) => { if (ok) portes++ }
      await section(page, 'Propriétés')
      await fait(await cliquerCurseur(page, 'Taille', 0.9))
      await section(page, 'Stabilisation')
      await fait(await cliquerCurseur(page, 'Lissage', 0.9))
      await fait(await cliquerCurseur(page, 'Stabilisation', 0.6))
      if (await section(page, 'Stylet')) {
        const r = await rangee(page, ['Pression → épaisseur'])
        if (r !== null) { await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2); await frame(page, 1); portes++ }
        await fait(await glisserCourbe(page, cdp))
      }
      await section(page, 'Forme')
      const b = await segment(page, 'Rectangulaire')
      if (b !== null) { await page.mouse.click(b.x, b.y); await frame(page, 1); portes++ }
      await section(page, 'Grain')
      await fait(await cliquerCurseur(page, 'Intensité', 0.8))
      await fait(await cliquerCurseur(page, 'Taille du motif', 0.8))
      await section(page, 'Dynamique')
      await fait(await cliquerCurseur(page, 'Vitesse → taille', 0.9))
      await section(page, 'Dynamique de couleur')
      await fait(await cliquerCurseur(page, 'Teinte', 0.7))
      return portes
    }
    const SAUF = ['prediction', 'noeudsGlobale']
    {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
      try {
        await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
        await frame(page, 2)
        const avant = await tracerEtMesurer(page, cdp)
        const avant2 = await tracerEtMesurer(page, cdp)
        await ouvrirStudio(page)
        const m0 = await lireModele(page)
        const portes = await toutRegler(page, cdp)
        const m1 = await lireModele(page)
        const bouges = diffModele(m0, m1, SAUF)
        j.cas('(A) prémisse : les réglages tournés au pointeur ont BOUGÉ le modèle', '≥ 9 clés',
          `${portes} gestes portés · ${bouges.length} clés : ${bouges.join(', ')}`, bouges.length >= 9)
        const annule = await cliquer(page, '#studio-annuler')
        await page.waitForTimeout(150)
        const ferme = !(await studioOuvert(page))
        const m2 = await lireModele(page)
        const restes = diffModele(m0, m2, SAUF)
        j.cas('(A) « Annuler » ferme le Studio et rend le MODÈLE d’avant l’ouverture, à l’identique', 'fermé · 0 clé différente',
          `${annule ? '' : 'BOUTON ABSENT · '}${ferme ? 'fermé' : 'OUVERT'} · ${restes.length} : ${restes.map((k) => `${k} ${JSON.stringify(m0[k])}→${JSON.stringify(m2[k])}`).join(', ')}`,
          annule && ferme && restes.length === 0)
        const apres = await tracerEtMesurer(page, cdp)
        const bruit = ecart(avant, avant2)
        const d = ecart(avant, apres)
        j.cas('(A) après « Annuler », le trait est celui d’AVANT, au pixel', `≤ ${SEUIL} échantillons (bruit ${bruit})`, `${d}`, bruit >= 0 && d >= 0 && d <= SEUIL)
        // Rechargement : le rendu est ENREGISTRÉ (sauf la taille du motif, réglage de
        // DOCUMENT, que `?seed` ne persiste pas — comme en (F)).
        await page.reload({ waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 2)
        await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
        const m3 = await lireModele(page)
        const relus = diffModele(m0, m3, [...SAUF, 'grainTaille'])
        j.cas('(A) après « Annuler » puis rechargement, la brosse relue est celle d’avant', '0 clé différente',
          relus.length === 0 ? '0' : relus.map((k) => `${k} ${JSON.stringify(m0[k])}→${JSON.stringify(m3[k])}`).join(', '), relus.length === 0)
        // CONTRE-PREUVE : les mêmes réglages, puis « Terminé » — la brosse ne
        // doit PAS revenir (sinon « Annuler » ne prouverait rien).
        await ouvrirStudio(page)
        const t0 = await lireModele(page)
        await toutRegler(page, cdp)
        const termine = await cliquer(page, '#studio-fermer')
        await page.waitForTimeout(150)
        const t1 = await lireModele(page)
        const gardes = diffModele(t0, t1, SAUF)
        j.cas('(A) contre-preuve : « Terminé » rend la brosse d’avant', 'la brosse revient', `${termine ? '' : 'BOUTON ABSENT · '}${gardes.length} clés gardées`,
          !termine || gardes.length === 0, { contrePreuve: true })
        j.cas('(A) « Terminé » ferme et GARDE les réglages', 'fermé · ≥ 9 clés gardées', `${(await studioOuvert(page)) ? 'OUVERT' : 'fermé'} · ${gardes.length}`,
          termine && !(await studioOuvert(page)) && gardes.length >= 9)
        const tTermine = await tracerEtMesurer(page, cdp)
        const dT = ecart(avant, tTermine)
        j.cas('(A) après « Terminé », le trait n’est PLUS celui d’avant', `> ${SEUIL}`, `${dT}`, dT > SEUIL)
        // Échap = Terminé : un réglage, Échap, il reste.
        await ouvrirStudio(page)
        const e0 = await lireModele(page)
        await section(page, 'Propriétés')
        await cliquerCurseur(page, 'Taille', e0.size > 6 ? 0.1 : 0.9)
        const e1 = await lireModele(page)
        await page.keyboard.press('Escape')
        await page.waitForTimeout(150)
        const e2 = await lireModele(page)
        j.cas('(A) Échap = Terminé : le Studio se ferme, le réglage reste', `fermé · taille ${e1.size}`,
          `${(await studioOuvert(page)) ? 'OUVERT' : 'fermé'} · taille ${e0.size} → ${e1.size} → ${e2.size}`,
          !(await studioOuvert(page)) && e1.size !== e0.size && e2.size === e1.size)
        j.cas('(A) aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
    // ——— la gomme : son MODE revient aussi ———
    {
      const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
      try {
        await page.click('#btn-gomme')
        await page.waitForTimeout(150)
        await ouvrirStudio(page)
        const g0 = await lireModele(page)
        await section(page, 'Gomme')
        const b = await segment(page, g0.eraserMode === 'pixel' ? await libTrait(page) : 'Pixel')
        if (b !== null) { await page.mouse.click(b.x, b.y); await frame(page, 1) }
        await section(page, 'Propriétés')
        await cliquerCurseur(page, 'Taille', 0.9)
        const g1 = await lireModele(page)
        const annule = await cliquer(page, '#studio-annuler')
        await page.waitForTimeout(150)
        const g2 = await lireModele(page)
        j.cas('(A) gomme : « Annuler » rend son MODE et sa taille', `${g0.eraserMode} · ${g0.size}`,
          `${annule ? '' : 'BOUTON ABSENT · '}${g0.eraserMode}/${g0.size} → ${g1.eraserMode}/${g1.size} → ${g2.eraserMode}/${g2.size}`,
          annule && g1.eraserMode !== g0.eraserMode && g1.size !== g0.size && g2.eraserMode === g0.eraserMode && g2.size === g0.size)
        j.cas('(A) gomme : aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
  }

  /* ══════════════ (M) LE MENU DU BLOC ══════════════ */
  if (joue('M')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
    try {
      await page.evaluate(() => window.__encre.tools.choisirBrosse('fusain'))
      await ouvrirStudio(page)
      await essaiPad(page, cdp)
      const e0 = await encrePad(page)
      const ouvert = await cliquer(page, '#studio-pad-menu-btn')
      const menu = await page.evaluate(() => {
        const m = document.getElementById('studio-pad-menu')
        if (m === null) return null
        return {
          vu: m.getBoundingClientRect().height > 0,
          etendu: document.getElementById('studio-pad-menu-btn')?.getAttribute('aria-expanded'),
          items: [...m.querySelectorAll('[role="menuitem"]')].map((b) => b.textContent.trim()),
        }
      })
      j.cas('(M) la pastille ouvre le menu : « Effacer le bloc » · « Réinitialiser tous les réglages »', 'visible · aria-expanded · 2 entrées',
        menu === null ? 'absent' : `${menu.vu ? 'visible' : 'caché'} · ${menu.etendu} · ${menu.items.join(' · ')}`,
        ouvert && menu !== null && menu.vu && menu.etendu === 'true' && menu.items.join('|') === 'Effacer le bloc|Réinitialiser tous les réglages')
      await cliquer(page, '#studio-pad-vider')
      await page.waitForTimeout(100)
      const e1 = await encrePad(page)
      const ferme = await page.evaluate(() => document.getElementById('studio-pad-menu')?.getBoundingClientRect().height === 0)
      j.cas('(M) « Effacer le bloc » vide le bloc et referme le menu', 'encre > 0 → 0 · menu fermé',
        `${e0?.encre} → ${e1?.encre} · menu ${ferme ? 'fermé' : 'OUVERT'}`, (e0?.encre ?? 0) > 0 && e1?.encre === 0 && ferme)
      // Réinitialiser : rend l'usine — et « Annuler » la défait encore.
      const m0 = await lireModele(page)
      await section(page, 'Propriétés')
      await cliquerCurseur(page, 'Taille', 0.95)
      const m1 = await lireModele(page)
      await cliquer(page, '#studio-pad-menu-btn')
      const grise = await page.evaluate(() => document.getElementById('studio-reinit')?.disabled ?? null)
      await cliquer(page, '#studio-reinit')
      await page.waitForTimeout(100)
      const m2 = await lireModele(page)
      const usine = await page.evaluate(() => window.__encre.tools.estDUsine?.() ?? null)
      j.cas('(M) « Réinitialiser tous les réglages » rend la brosse d’USINE', `taille ${m1.size} → usine · estDUsine`,
        `grisé ${grise} · taille ${m0.size} → ${m1.size} → ${m2.size} · usine ${usine}`, grise === false && usine === true && m2.size !== m1.size)
      await cliquer(page, '#studio-annuler')
      await page.waitForTimeout(150)
      const m3 = await lireModele(page)
      const restes = diffModele(m0, m3, ['prediction', 'noeudsGlobale'])
      j.cas('(M) puis « Annuler » rend la brosse d’avant l’ouverture (pas l’usine)', '0 clé différente',
        restes.length === 0 ? '0' : restes.join(', '), restes.length === 0)
      // Clic hors du menu : il se referme, le Studio reste.
      await ouvrirStudio(page)
      await cliquer(page, '#studio-pad-menu-btn')
      await cliquer(page, '#studio-reglages')
      const apres = await page.evaluate(() => ({ menu: document.getElementById('studio-pad-menu')?.getBoundingClientRect().height ?? -1, studio: document.getElementById('studio').classList.contains('ouvert') }))
      j.cas('(M) un posé hors du menu le referme, le Studio reste ouvert', 'menu 0 · Studio ouvert', `menu ${apres.menu} · ${apres.studio ? 'ouvert' : 'FERMÉ'}`,
        apres.menu === 0 && apres.studio)
      j.cas('(M) aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══════════════ (G) LES GLOBAUX PASSENT AUX PRÉFÉRENCES ══════════════ */
  if (joue('G')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
    try {
      await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
      await ouvrirStudio(page)
      const trouves = []
      for (const s of await sectionsVisibles(page)) {
        await section(page, s)
        const t = await page.evaluate(() => {
          const host = document.getElementById('studio-reglages')
          const vus = [...host.querySelectorAll('button, label')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.textContent.trim())
          return vus.filter((x) => x === 'Toutes' || x === 'Prédiction')
        })
        for (const x of t) trouves.push(`${s} › ${x}`)
      }
      j.cas('(G) le Studio ne règle plus de GLOBAL : ni « Toutes » (courbe globale) ni « Prédiction »', 'aucun', trouves.join(', ') || 'aucun', trouves.length === 0)
      await fermerStudio(page)
      // Les Préférences : le hub Actions, onglet Préférences.
      await page.click('#btn-actions')
      await page.waitForTimeout(200)
      await ouvrirPreferences(page, 'pression')
      await page.waitForTimeout(300)
      const n0 = (await lireModele(page)).noeudsGlobale
      const glisse = await glisserCourbe(page, cdp, '#pref-courbe-globale')
      const n1 = (await lireModele(page)).noeudsGlobale
      const reset = await page.evaluate(() => {
        const b = [...document.querySelectorAll('#pref-courbe-globale button')].find((x) => x.textContent.trim() === 'Réinitialiser')
        if (!b || b.disabled) return false
        b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        return true
      })
      await frame(page, 1)
      const n2 = (await lireModele(page)).noeudsGlobale
      j.cas('(G) Préférences : la courbe de TOUTES les brosses — glisser ajoute une poignée, Réinitialiser revient à la diagonale', '2 → 3 → 2',
        `${glisse ? '' : 'ÉDITEUR ABSENT · '}${n0} → ${n1} → ${n2}${reset ? '' : ' (Réinitialiser absent/grisé)'}`, glisse && reset && n0 === 2 && n1 === 3 && n2 === 2)
      const p0 = (await lireModele(page)).prediction
      const pr = await page.evaluate(() => {
        const i = document.getElementById('pref-prediction')
        if (i === null || i.getBoundingClientRect().width === 0) return null
        i.scrollIntoView({ block: 'center' })
        const r = i.getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height }
      })
      if (pr !== null) { await page.mouse.click(pr.x + pr.w * 0.6, pr.y + pr.h / 2); await frame(page, 1) }
      const p1 = (await lireModele(page)).prediction
      const lib = await page.evaluate(() => document.getElementById('pref-prediction-val')?.textContent ?? null)
      j.cas('(G) Préférences : la prédiction se règle là, et sa valeur s’affiche', `0 → > 0 · « N ms »`,
        `${pr === null ? 'CURSEUR ABSENT · ' : ''}${p0} → ${p1} · « ${lib} »`, pr !== null && p0 === 0 && p1 > 0 && lib === `${p1} ms`)
      // « Valeurs d'usine » de l'onglet : les deux arrivants avec.
      await glisserCourbe(page, cdp, '#pref-courbe-globale')
      const u0 = await lireModele(page)
      await montrerPreference(page, 'pref-usine')
      await page.click('#pref-usine')
      await frame(page, 1)
      const u1 = await lireModele(page)
      j.cas('(G) « Valeurs d’usine » de l’onglet remet AUSSI la courbe globale et la prédiction', 'poignées → 2 · prédiction → 0',
        `poignées ${u0.noeudsGlobale} → ${u1.noeudsGlobale} · prédiction ${u0.prediction} → ${u1.prediction}`,
        u0.noeudsGlobale === 3 && u0.prediction > 0 && u1.noeudsGlobale === 2 && u1.prediction === 0)
      j.cas('(G) aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══════════════ (X) LES SUITES A82 ══════════════ */
  if (joue('X')) {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
    try {
      // n°3 — le refus du grain garde son remède (surligneur : opacité < 100 %).
      await page.evaluate(() => window.__encre.tools.choisirBrosse('highlight'))
      await ouvrirStudio(page)
      await section(page, 'Grain')
      const refus = await page.evaluate(() => [...document.querySelectorAll('#studio-reglages .sous-libelle')]
        .filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.textContent.trim()))
      j.cas('(X) A82 n°3 : le refus du grain, en une ligne, garde son REMÈDE', '« … remontez l’opacité à 100 % »', refus.join(' | ') || 'aucun',
        refus.some((t) => /remontez l’opacité à 100 %/.test(t) && t.length <= BORNE))
      await fermerStudio(page)
      // n°4 — l'aperçu de la dynamique de couleur n'est plus rangé sous « Pression → couleur ».
      await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
      await ouvrirStudio(page)
      await section(page, 'Dynamique de couleur')
      const ordre = await page.evaluate(() => {
        const host = [...document.querySelectorAll('#studio-reglages > div')].find((d) => d.style.display !== 'none')
        if (!host) return null
        const enfants = [...host.children]
        const iBande = enfants.findIndex((e) => e.querySelector('.cd-pastille') !== null)
        const iPression = enfants.findIndex((e) => e.tagName === 'H3' && e.textContent.trim().startsWith('Pression → couleur'))
        const iEffet = enfants.findIndex((e) => e.classList.contains('lecture') && e.textContent.trim().startsWith('Effet'))
        const titreAvant = enfants.slice(0, iBande).filter((e) => e.tagName === 'H3').map((e) => e.textContent.trim()).pop() ?? null
        return { iBande, iPression, iEffet, titreAvant }
      })
      j.cas('(X) A82 n°4 : l’aperçu (bande + Effet) n’est plus rangé sous l’en-tête « Pression → couleur »', 'en-tête de la bande ≠ « Pression → couleur »',
        ordre === null ? 'absent' : `bande ${ordre.iBande} · Effet ${ordre.iEffet} · « Pression → couleur » ${ordre.iPression} · en-tête de la bande « ${ordre.titreAvant} »`,
        ordre !== null && ordre.iBande >= 0 && ordre.iPression >= 0 && ordre.iBande < ordre.iPression && ordre.iEffet < ordre.iPression && ordre.titreAvant !== null && !ordre.titreAvant.startsWith('Pression'))
      // n°5 — la limite de la courbe à la souris se LIT.
      const stylet = (await section(page, 'Stylet')) || (await section(page, 'Apple Pencil'))
      const lus = await page.evaluate(() => [...document.querySelectorAll('#studio-reglages .sous-libelle, #studio-reglages .lecture')]
        .filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.textContent.trim()))
      j.cas('(X) A82 n°5 : « la courbe n’agit pas à la souris » se LIT dans la section (pas seulement au survol)', 'une ligne visible qui nomme la souris',
        `${stylet ? '' : 'SECTION ABSENTE · '}${lus.filter((t) => /souris/i.test(t)).join(' | ') || 'aucune'}`,
        stylet && lus.some((t) => /souris/i.test(t) && /pression/i.test(t)))
      j.cas('(X) aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══════════════ (K) LE STUDIO EST MODAL ══════════════ */
  if (joue('K')) {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
    try {
      await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
      await ouvrirStudio(page)
      /** Ce que le clavier pourrait changer derrière le Studio : l'outil, les
       * popovers (la classe `ouvert` des éléments de `POPOVERS`), l'aide, le
       * QuickMenu — et le Studio lui-même. */
      const etat = () => page.evaluate(() => {
        const ouv = (id) => document.getElementById(id)?.classList.contains('ouvert') ?? false
        // `pellicule` (TP1) : le douzième de `POPOVERS` — absent de la base, il y lit faux.
        const pops = ['brosses', 'palette', 'calques', 'sel-reglages', 'sel-simplify', 'sel-plus', 'actions', 'reperes', 'guides', 'texte', 'ajust', 'pellicule']
        return {
          studio: ouv('studio'),
          outil: window.__encre.tools.tool,
          panneaux: [...pops.filter(ouv), ...(ouv('aide') ? ['aide'] : []), ...(ouv('quickmenu') ? ['quickmenu'] : [])],
        }
      })
      const dit = (e) => `Studio ${e.studio ? 'ouvert' : 'FERMÉ'} · outil ${e.outil} · panneaux [${e.panneaux.join(', ')}]`
      const TOUCHES = ['l', 'c', 'b', 'e', 'q', '?', 's']
      const e0 = await etat()
      for (const [ou, poser] of [
        ['focus dans la nav', () => page.evaluate(() => [...document.querySelectorAll('#studio-sections button')].find((b) => b.getAttribute('aria-selected') === 'true')?.focus())],
        ['focus nulle part', () => page.evaluate(() => document.activeElement?.blur())],
      ]) {
        const fautes = []
        for (const t of TOUCHES) {
          await poser()
          await page.keyboard.press(t)
          await page.waitForTimeout(60)
          const e = await etat()
          if (!e.studio || e.outil !== e0.outil || e.panneaux.length !== 0) fautes.push(`« ${t} » → ${dit(e)}`)
          if (!e.studio) await ouvrirStudio(page)
          if (e.panneaux.length !== 0) await page.evaluate(() => document.querySelectorAll('.ouvert:not(#studio)').forEach((x) => x.classList.remove('ouvert')))
        }
        j.cas(`(K) Studio ouvert (${ou}) : ${TOUCHES.join(' ')} ne changent ni l’outil ni les panneaux`,
          `${dit(e0)} après chaque touche`, fautes.length === 0 ? 'aucun effet' : fautes.slice(0, 3).join(' · '), e0.studio && e0.panneaux.length === 0 && fautes.length === 0)
      }
      // Échap, menu du bloc ouvert : le menu SEUL ; le second Échap ferme le Studio.
      await ouvrirStudio(page)
      await cliquer(page, '#studio-pad-menu-btn')
      const menu = () => page.evaluate(() => (document.getElementById('studio-pad-menu')?.getBoundingClientRect().height ?? 0) > 0)
      const m0 = await menu()
      await page.keyboard.press('Escape')
      await page.waitForTimeout(80)
      const m1 = { menu: await menu(), studio: await studioOuvert(page) }
      await page.keyboard.press('Escape')
      await page.waitForTimeout(80)
      const m2 = { menu: await menu(), studio: await studioOuvert(page) }
      j.cas('(K) Échap, menu du bloc ouvert, ne ferme QUE le menu ; le second ferme le Studio', 'menu ouvert → menu fermé + Studio ouvert → Studio fermé',
        `menu ${m0} → (menu ${m1.menu}, Studio ${m1.studio}) → (Studio ${m2.studio})`, m0 && !m1.menu && m1.studio && !m2.studio)
      // L'API change d'outil Studio ouvert : « Terminé » (les réglages restent).
      await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
      await ouvrirStudio(page)
      await section(page, 'Propriétés')
      const t0 = (await lireModele(page)).size
      await cliquerCurseur(page, 'Taille', t0 > 6 ? 0.1 : 0.9)
      const t1 = (await lireModele(page)).size
      await page.evaluate(() => window.__encre.tools.choisirBrosse('fusain'))
      await frame(page, 1)
      const apres = await etat()
      await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
      const t2 = (await lireModele(page)).size
      j.cas('(K) l’API change d’outil Studio ouvert : le Studio se ferme par « Terminé » (le réglage reste)', `Studio fermé · outil fusain · taille du Stylo ${t1}`,
        `${dit(apres)} · taille ${t0} → ${t1} → relue ${t2}`, !apres.studio && apres.outil === 'fusain' && t1 !== t0 && t2 === t1)
      // CONTRE-PREUVE : la garde neutralisée, `l` ouvre les Calques DERRIÈRE le
      // Studio — le cas ci-dessus doit alors tomber.
      await ouvrirStudio(page)
      const sab = await page.evaluate(() => window.__encre.studioGardeClavier?.(1) ?? null)
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('l')
      await page.waitForTimeout(60)
      const eS = await etat()
      await page.evaluate(() => window.__encre.studioGardeClavier?.(0))
      j.cas('(K) contre-preuve : garde neutralisée, « l » n’ouvre rien derrière le Studio', 'Studio ouvert · aucun panneau',
        `${sab === null ? 'LEVIER ABSENT (contre-preuve non jouable) · ' : ''}${dit(eS)}`, sab === null || (eS.studio && eS.panneaux.length === 0), { contrePreuve: true })
      j.cas('(K) aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══════════════ (F) FONCTION ══════════════ */
  if (joue('F')) {
    /** Les curseurs, dans un ORDRE qui lève leurs gardes (le seuil exige une
     * inclinaison, l'expression un filtre). `k` = la clé du modèle. La
     * Prédiction est aux Préférences depuis UI-2 (partie G). */
    const CURSEURS_STYLO = [
      ['Propriétés', 'Taille', 'size'],
      ['Stylet', 'Inclinaison → taille', 'tiltAmount'],
      ['Stylet', 'Seuil', 'tiltSeuil'],
      ['Stabilisation', 'Lissage', 'streamline'],
      ['Stabilisation', 'Filtre de mouvement', 'filtre'],
      ['Stabilisation', 'Expression', 'expression'],
      ['Stabilisation', 'Stabilisation', 'stab'],
      ['Effilage', 'Fuseau de début', 'taperDebut'],
      ['Effilage', 'Fuseau de fin', 'taperFin'],
      ['Effilage', 'Pointe', 'pointe'],
      ['Grain', 'Intensité', 'grain'],
      // A82 n°1 (UI-2) : la capsule de la taille du motif suit son curseur —
      // l'ancien ROUGE CONNU est soldé, le cas redevient ordinaire.
      ['Grain', 'Taille du motif', 'grainTaille'],
      ['Dynamique', 'Vitesse → taille', 'dyn'],
      ['Dynamique de couleur', 'Teinte', 'cd0'],
      ['Dynamique de couleur', 'Saturation', 'cd1'],
      ['Dynamique de couleur', 'Clarté', 'cd2'],
      ['Dynamique de couleur', 'Obscurité', 'cd3'],
      ['Dynamique de couleur', 'Secondaire', 'cd4'],
      ['Dynamique de couleur', 'Pression → secondaire', 'cd5'],
      // En DERNIER : une opacité < 100 % grise le grain (encre opaque seulement).
      ['Propriétés', 'Opacité', 'opacity'],
    ]
    const CURSEURS_DOUX = [
      ['Stylet', 'Pression → opacité', 'opaPression'],
      ['Effilage', 'Fondu de début', 'fonduDebut'],
      ['Effilage', 'Fondu de fin', 'fonduFin'],
      ['Effilage', 'Atténuation', 'attenuation'],
      ['Dynamique', 'Vitesse → opacité', 'opaVitesse'],
      ['Forme', 'Dureté', 'durete'],
    ]

    /** UN curseur, au vrai pointeur : un clic sur la piste, du côté opposé au bouton. */
    async function testerCurseur(page, [s, l, k, dette], quoi) {
      if (!(await section(page, s))) return j.cas(`(F) ${quoi} ${s} › ${l}`, 'section présente', 'ABSENTE', false)
      const r0 = await rangee(page, [l])
      if (r0 === null || !r0.curseur) return j.cas(`(F) ${quoi} ${s} › ${l}`, 'curseur présent', 'ABSENT', false)
      const m0 = await lireModele(page)
      const pos = (Number(r0.v) - r0.min) / (r0.max - r0.min)
      const frac = pos > 0.5 ? 0.15 : 0.85
      await page.mouse.click(r0.x + 8 + (r0.w - 16) * frac, r0.y + r0.h / 2)
      await frame(page, 1)
      const m1 = await lireModele(page)
      const r1 = await rangee(page, [l])
      const ok = !r0.desactive && m1[k] !== m0[k] && r1.v !== r0.v && r1.cap !== r0.cap && Math.abs(Number(r1.v) - m1[k]) < 1e-6
      j.cas(`(F) ${quoi} ${s} › ${l} : le clic règle le modèle et la capsule`, 'modèle ≠, capsule ≠, curseur = modèle',
        `${k} ${m0[k]} → ${m1[k]} · capsule « ${r0.cap} » → « ${r1.cap} » · curseur ${r1.v}${r0.desactive ? ' (DÉSACTIVÉ)' : ''}`, ok,
        dette ? { dette } : {})
    }

    /** UN on/off, au vrai pointeur : deux clics, l'aller et le retour. */
    async function testerBascule(page, s, libelles, k) {
      await section(page, s)
      const r0 = await rangee(page, libelles)
      if (r0 === null || r0.curseur) return j.cas(`(F) ${s} › ${libelles[0]}`, 'bascule présente', 'ABSENTE', false)
      const m0 = await lireModele(page)
      await page.mouse.click(r0.x + r0.w / 2, r0.y + r0.h / 2)
      await frame(page, 1)
      const m1 = await lireModele(page)
      const r1 = await rangee(page, libelles)
      await page.mouse.click(r1.x + r1.w / 2, r1.y + r1.h / 2)
      await frame(page, 1)
      const m2 = await lireModele(page)
      const r2 = await rangee(page, libelles)
      const ok = m1[k] === !m0[k] && r1.etat === m1[k] && m2[k] === m0[k] && r2.etat === m2[k] && r0.etat === m0[k]
      j.cas(`(F) ${s} › ${libelles[0]} : chaque clic bascule le modèle et l'indicateur`, 'aller, retour, indicateur = modèle',
        `${k} ${m0[k]} → ${m1[k]} → ${m2[k]} · indicateur ${r0.etat} → ${r1.etat} → ${r2.etat}`, ok)
    }

    /** UN segmenté : chaque option, au vrai pointeur. */
    async function testerSegments(page, s, options, k) {
      await section(page, s)
      const lus = []
      let ok = true
      for (const [texte, attendu] of options) {
        const b = await segment(page, texte)
        if (b === null) { ok = false; lus.push(`${texte} ABSENT`); continue }
        await page.mouse.click(b.x, b.y)
        await frame(page, 1)
        const m = await lireModele(page)
        const apres = await segment(page, texte)
        const autres = await Promise.all(options.filter(([t]) => t !== texte).map(([t]) => segment(page, t)))
        const bon = m[k] === attendu && apres.etat === true && autres.every((x) => x !== null && x.etat === false)
        if (!bon) ok = false
        lus.push(`${texte} → ${m[k]} (${apres.etat ? 'allumé' : 'éteint'})`)
      }
      j.cas(`(F) ${s} › ${options.map(([t]) => t).join(' | ')} : chaque segment règle le modèle et s'allume seul`, options.map(([t, v]) => `${t}=${v}`).join(', '), lus.join(' · '), ok)
    }

    // ——— Stylo : tous les curseurs, les deux on/off, l'embout, la courbe ———
    {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
      try {
        await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
        j.cas('(F) le Studio s’ouvre sur le Stylo', 'ouvert', await ouvrirStudio(page), await studioOuvert(page))

        // CONTRE-PREUVE : un clic sur le LIBELLÉ du curseur Taille ne règle rien.
        await section(page, 'Propriétés')
        {
          const m0 = await lireModele(page)
          const lab = await page.evaluate(() => {
            const l = [...document.querySelectorAll('#studio-reglages .reglage label')].find((x) => x.textContent === 'Taille' && x.getBoundingClientRect().width > 0)
            const r = l.getBoundingClientRect()
            return { x: r.x + 4, y: r.y + r.height / 2 }
          })
          await page.mouse.click(lab.x, lab.y)
          await frame(page, 1)
          const m1 = await lireModele(page)
          j.cas('(F) contre-preuve : un clic à côté de la piste change la taille', 'inchangée', `${m0.size} → ${m1.size}`, m1.size !== m0.size, { contrePreuve: true })
        }

        for (const c of CURSEURS_STYLO) await testerCurseur(page, c, 'Stylo ›')
        await testerBascule(page, 'Stylet', ['Pression → épaisseur', 'Pression'], 'pressure')
        await testerBascule(page, 'Effilage', ['Lier les deux bouts', 'Lier'], 'lie')
        await testerSegments(page, 'Forme', [['Rectangulaire', 'flat'], ['Rond', 'round']], 'tip')

        // ——— la courbe de CETTE brosse : glisser, Réinitialiser (la globale : partie G) ———
        await section(page, 'Stylet')
        {
          const m0 = await lireModele(page)
          const glisse = await glisserCourbe(page, cdp)
          const m1 = await lireModele(page)
          const reset = await page.evaluate(() => {
            const x = [...document.querySelectorAll('#studio-reglages button')].find((e) => e.textContent.trim() === 'Réinitialiser' && e.getBoundingClientRect().width > 0)
            if (!x || x.disabled) return null
            x.scrollIntoView({ block: 'center' })
            const r = x.getBoundingClientRect()
            return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
          })
          if (reset !== null) await page.mouse.click(reset.x, reset.y)
          await frame(page, 1)
          const m2 = await lireModele(page)
          j.cas('(F) courbe de la brosse : glisser ajoute une poignée, Réinitialiser revient à la diagonale', '2 → 3 → 2',
            `${glisse ? '' : 'GLISSER IMPOSSIBLE · '}${m0.noeudsBrosse} → ${m1.noeudsBrosse} → ${m2.noeudsBrosse}${reset === null ? ' (Réinitialiser grisé)' : ''}`,
            glisse && m0.noeudsBrosse === 2 && m1.noeudsBrosse === 3 && m2.noeudsBrosse === 2)
        }

        // ——— ⌘Z, fermeture, réouverture conservent les réglages ———
        await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
        await ouvrirStudio(page)
        await section(page, 'Propriétés')
        const rT = await rangee(page, ['Taille'])
        await page.mouse.click(rT.x + 8 + (rT.w - 16) * 0.6, rT.y + rT.h / 2)
        await frame(page, 1)
        const regle = await lireModele(page)
        await fermerStudio(page)
        await geste(cdp, gesteEssai(), { type: 'pen' })
        await frame(page, 3)
        const traitsAvant = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        await page.keyboard.press('Meta+z')
        await frame(page, 3)
        const traitsApres = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        const apresZ = await lireModele(page)
        await ouvrirStudio(page)
        await section(page, 'Propriétés')
        const capRouverte = (await rangee(page, ['Taille'])).cap
        await fermerStudio(page)
        await ouvrirStudio(page)
        await section(page, 'Propriétés')
        const rRouverte = await rangee(page, ['Taille'])
        const memeModele = JSON.stringify({ ...regle }) === JSON.stringify({ ...apresZ })
        j.cas('(F) ⌘Z annule le trait, PAS les réglages ; la réouverture montre la valeur réglée', 'trait −1 · modèle identique · capsule = valeur',
          `traits ${traitsAvant} → ${traitsApres} · modèle ${memeModele ? 'identique' : 'CHANGÉ'} · taille ${regle.size} · capsule « ${capRouverte} » puis « ${rRouverte.cap} » · curseur ${rRouverte.v}`,
          traitsApres === traitsAvant - 1 && memeModele && Number(rRouverte.v) === regle.size && capRouverte === rRouverte.cap)

        // ——— rechargement : ce qui était persisté l'est toujours ———
        await fermerStudio(page)
        const avantF5 = await lireModele(page)
        await page.reload({ waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 2)
        await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
        const apresF5 = await lireModele(page)
        // Le grain (taille) est un réglage de DOCUMENT : sous `?seed`, le document
        // ne se persiste pas — comme avant la tranche.
        const differents = Object.keys(avantF5).filter((k) => k !== 'grainTaille' && JSON.stringify(avantF5[k]) !== JSON.stringify(apresF5[k]))
        j.cas('(F) rechargement : tous les réglages de la brosse et les globaux reviennent', 'aucun écart (hors taille du grain, réglage de document)',
          differents.length === 0 ? 'aucun' : differents.map((k) => `${k} ${JSON.stringify(avantF5[k])} → ${JSON.stringify(apresF5[k])}`).join(' · '), differents.length === 0)

        j.cas('(F) aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }

    // ——— au pixel : un trait après réglage diffère d'un trait avant ———
    // Page NEUVE (contexte neuf = réglages d'usine) : la dynamique de couleur,
    // la vitesse et la stabilisation réglées plus haut rendraient chaque trait
    // différent du précédent (couleur tirée au hasard, geste horodaté), et le
    // bruit d'un même trait rejoué noierait l'effet mesuré.
    {
      const { page, cdp, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
      try {
        const PIXEL = [
          ['Propriétés', 'Taille', 'pen'],
          ['Stabilisation', 'Lissage', 'pen'],
          ['Stylet', ['Pression → épaisseur', 'Pression'], 'pen'],
          ['Propriétés', 'Opacité', 'pen'],
          ['Grain', 'Intensité', 'fusain'],
        ]
        for (const [s, l, brosse] of PIXEL) {
          await fermerStudio(page)
          await page.evaluate((b) => window.__encre.tools.choisirBrosse(b), brosse)
          await frame(page, 2)
          const a = await tracerEtMesurer(page, cdp)
          const a2 = await tracerEtMesurer(page, cdp)
          await ouvrirStudio(page)
          await section(page, s)
          const libs = Array.isArray(l) ? l : [l]
          const r = await rangee(page, libs)
          if (r === null) {
            j.cas(`(F) au pixel, ${brosse} › ${libs[0]}`, 'réglage présent', 'ABSENT', false)
            continue
          }
          if (r.curseur) {
            const pos = (Number(r.v) - r.min) / (r.max - r.min)
            await page.mouse.click(r.x + 8 + (r.w - 16) * (pos > 0.5 ? 0.15 : 0.95), r.y + r.h / 2)
          } else await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2)
          await frame(page, 1)
          const fermeOk = await fermerStudio(page)
          const b = await tracerEtMesurer(page, cdp)
          const bruit = ecart(a, a2)
          const d = ecart(a, b)
          j.cas(`(F) au pixel, ${brosse} › ${libs[0]} : le trait d'après réglage diffère du trait d'avant`, `> ${SEUIL} échantillons (bruit ${bruit})`,
            `${d}${fermeOk ? '' : ' (STUDIO NON FERMÉ)'}`, fermeOk && bruit >= 0 && d > SEUIL)
          // CONTRE-PREUVE à seuil FIXE (A82 n°2) : le même trait rejoué sans
          // réglage n'est pas « différent ». Elle peut désormais VRAIMENT tomber
          // du mauvais côté — un bruit qui monterait au-dessus du seuil la ferait
          // passer, et le banc crierait « complaisant ».
          j.cas(`(F) contre-preuve : ${brosse} rejoué sans réglage est déclaré différent`, `≤ ${SEUIL}`, `${bruit}`, bruit > SEUIL, { contrePreuve: true })
        }
        j.cas('(F) pixel : aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }

    // ——— Gomme : Pixel | Trait ———
    {
      const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
      try {
        await page.click('#btn-gomme')
        await page.waitForTimeout(150)
        await ouvrirStudio(page)
        await testerSegments(page, 'Gomme', [[await libTrait(page), 'stroke'], ['Pixel', 'pixel']], 'eraserMode')
        j.cas('(F) gomme : aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }

    // ——— Aérographe (`?labo=1`) : les curseurs du trait doux ———
    {
      const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1&labo=1', w: 1320, h: 840, base: BASE })
      try {
        const ok = await page.evaluate(() => window.__encre.tools.choisirBrosse('aerographe'))
        j.cas('(F) l’Aérographe se choisit sous ?labo=1', 'vrai', ok, ok)
        await ouvrirStudio(page)
        for (const c of CURSEURS_DOUX) await testerCurseur(page, c, 'Aérographe ›')
        j.cas('(F) aérographe : aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
  }

  /* ══════════════ (C) CLAVIER ET FOCUS ══════════════ */
  if (joue('C')) {
    const { page, erreurs, fermer } = await ouvrir({ query: '?seed=1', w: 1320, h: 840, base: BASE })
    try {
      await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
      await ouvrirStudio(page)
      await page.waitForTimeout(100)
      const dlg = await page.evaluate(() => {
        const st = document.getElementById('studio')
        const a = document.activeElement
        return {
          role: st.getAttribute('role'), modal: st.getAttribute('aria-modal'),
          focus: a ? { tab: a.getAttribute('role'), selectionne: a.getAttribute('aria-selected'), nom: a.textContent.trim().slice(0, 40) } : null,
        }
      })
      j.cas('(C) `role="dialog"` modal, et le focus va à la section ACTIVE à l’ouverture', 'dialog · true · onglet actif focalisé',
        `${dlg.role} · ${dlg.modal} · focus ${JSON.stringify(dlg.focus)}`,
        dlg.role === 'dialog' && dlg.modal === 'true' && dlg.focus?.tab === 'tab' && dlg.focus.selectionne === 'true')
      // ↑↓ dans la nav.
      const lit = () => page.evaluate(() => {
        const a = document.activeElement
        const sel = [...document.querySelectorAll('#studio-sections button')].find((b) => b.getAttribute('aria-selected') === 'true')
        return { focus: a?.textContent.trim() ?? null, active: sel?.textContent.trim() ?? null }
      })
      const f0 = await lit()
      await page.keyboard.press('ArrowDown')
      await frame(page, 1)
      const f1 = await lit()
      await page.keyboard.press('ArrowUp')
      await frame(page, 1)
      const f2 = await lit()
      const i0 = ORDRE_BROSSE.indexOf(f0.active ?? '')
      j.cas('(C) ↓ puis ↑ dans la nav : la section suit, le focus aussi', `${f0.active} → ${ORDRE_BROSSE[i0 + 1]} → ${f0.active}`,
        `${f0.active}/${f0.focus} → ${f1.active}/${f1.focus} → ${f2.active}/${f2.focus}`,
        i0 >= 0 && f1.active === ORDRE_BROSSE[i0 + 1] && f1.focus === f1.active && f2.active === f0.active && f2.focus === f0.active)
      // aria-valuetext = la capsule, dans chaque section.
      const fautes = []
      for (const s of await sectionsVisibles(page)) {
        await section(page, s)
        const f = await page.evaluate(() => [...document.querySelectorAll("#studio-reglages input[type='range']")]
          .filter((i) => i.getBoundingClientRect().width > 0)
          .map((i) => ({ nom: i.getAttribute('aria-label'), vt: i.getAttribute('aria-valuetext'), cap: i.parentElement.querySelector('.valeur')?.textContent ?? null })))
        for (const x of f) {
          const attendu = x.cap === '—' ? 'indisponible' : (x.cap ?? '').replace(/\s?%/g, ' pour cent')
          if (x.vt !== attendu) fautes.push(`${s} › ${x.nom} : « ${x.vt} » ≠ « ${attendu} »`)
        }
      }
      j.cas('(C) chaque curseur dit sa valeur à l’oreille (`aria-valuetext` = la capsule, « % » → « pour cent »)', '0 écart',
        fautes.length === 0 ? '0' : fautes.slice(0, 3).join(' · '), fautes.length === 0)

      await section(page, 'Stylet')
      // Une inclinaison armée, pour que le Seuil soit vivant (donc focalisable).
      await page.evaluate(() => {
        const i = [...document.querySelectorAll('#studio-reglages input[type=range]')].find((x) => x.getAttribute('aria-label') === 'Inclinaison → taille')
        i.value = '0.5'
        i.dispatchEvent(new Event('input', { bubbles: true }))
        i.dispatchEvent(new Event('change', { bubbles: true }))
      })
      await frame(page, 1)
      const attendus = await page.evaluate(() => {
        const vu = (el) => el.getBoundingClientRect().width > 0
        return [...document.querySelectorAll('#studio-reglages input, #studio-reglages button')]
          .filter((e) => vu(e) && !e.disabled)
          .map((e) => (e.getAttribute('aria-label') ?? e.textContent.trim()) || e.title)
      })
      /** On part de la section ACTIVE de la nav (le seul arrêt de Tab de la
       * liste : tabulation itinérante). */
      const partir = () => page.evaluate(() => [...document.querySelectorAll('#studio-sections button')].find((b) => b.getAttribute('aria-selected') === 'true')?.focus())
      await partir()
      const parcours = []
      let sorti = false
      let ferme = false
      for (let i = 0; i < 80; i++) {
        await page.keyboard.press('Tab')
        const f = await page.evaluate(() => {
          const a = document.activeElement
          const dedans = a !== null && document.getElementById('studio').contains(a)
          const reglage = a !== null && document.getElementById('studio-reglages').contains(a)
          return { dedans, reglage, nom: a ? (a.getAttribute('aria-label') ?? a.textContent.trim()) || a.title || a.tagName : null, ouvert: document.getElementById('studio').classList.contains('ouvert') }
        })
        if (!f.ouvert) { ferme = true; break }
        if (!f.dedans) { sorti = true; break }
        parcours.push(f)
      }
      const noms = parcours.map((p) => p.nom)
      const doublons = noms.filter((n, i) => noms.indexOf(n) !== i)
      const vusReglages = parcours.filter((p) => p.reglage).map((p) => p.nom)
      const manquants = attendus.filter((n) => !vusReglages.includes(n))
      j.cas('(C) Tab parcourt TOUS les contrôles de la section, une fois chacun, sans fermer le Studio, puis en ressort',
        `${attendus.length} contrôles · 0 doublon · sortie`, `${vusReglages.length} atteints · manquants [${manquants.join(', ')}] · doublons [${doublons.join(', ')}] · ${ferme ? 'STUDIO FERMÉ' : sorti ? 'sorti' : 'PIÉGÉ (80 Tab)'}`,
        manquants.length === 0 && doublons.length === 0 && sorti && !ferme)

      // Espace sur l'interrupteur atteint au clavier.
      await partir()
      let surBascule = false
      for (let i = 0; i < 30 && !surBascule; i++) {
        await page.keyboard.press('Tab')
        surBascule = await page.evaluate(() => {
          const a = document.activeElement
          return a !== null && document.getElementById('studio-reglages').contains(a) && a.getAttribute('role') === 'switch'
        })
      }
      const p0 = (await lireModele(page)).pressure
      await page.keyboard.press(' ')
      await frame(page, 1)
      const p1 = (await lireModele(page)).pressure
      await page.keyboard.press(' ')
      await frame(page, 1)
      const p2 = (await lireModele(page)).pressure
      j.cas('(C) Espace bascule l’interrupteur « Pression → épaisseur » atteint au Tab', 'aller, retour', `${surBascule ? '' : 'NON ATTEINT · '}${p0} → ${p1} → ${p2}`, surBascule && p1 === !p0 && p2 === p0)

      // Une flèche sur un curseur focalisé.
      for (let i = 0; i < 10; i++) {
        await page.keyboard.press('Tab')
        if (await page.evaluate(() => document.activeElement?.getAttribute('type') === 'range')) break
      }
      const nomCurseur = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.title)
      const t0 = await lireModele(page)
      await page.keyboard.press('ArrowRight')
      await frame(page, 1)
      const t1 = await lireModele(page)
      const bouge = Object.keys(t0).filter((k) => JSON.stringify(t0[k]) !== JSON.stringify(t1[k]))
      j.cas('(C) une flèche règle le curseur focalisé', 'une valeur du modèle bouge', `${nomCurseur} : [${bouge.join(', ')}]`, bouge.length > 0)

      // CONTRE-PREUVE : Maj ne ferme pas le Studio. Rouvert d'abord : la
      // contre-preuve ne doit dépendre que de la touche, pas de l'histoire du
      // banc (leçon n°143 — sur HEAD, un pas précédent l'avait déjà fermé).
      await ouvrirStudio(page)
      await page.keyboard.press('Shift')
      await page.waitForTimeout(80)
      j.cas('(C) contre-preuve : Maj ferme le Studio', 'reste ouvert', (await studioOuvert(page)) ? 'ouvert' : 'fermé', !(await studioOuvert(page)), { contrePreuve: true })

      // Échap depuis un curseur, un interrupteur, un segment (celui de la Forme).
      for (const [quoi, sec] of [['un curseur', 'Stylet'], ['un interrupteur', 'Stylet'], ['un segment', 'Forme']]) {
        await ouvrirStudio(page)
        await section(page, sec)
        await partir()
        let atteint = false
        for (let i = 0; i < 30 && !atteint; i++) {
          await page.keyboard.press('Tab')
          atteint = await page.evaluate((quoi) => {
            const a = document.activeElement
            if (a === null || !document.getElementById('studio-reglages').contains(a)) return false
            if (quoi === 'un curseur') return a.getAttribute('type') === 'range'
            if (quoi === 'un interrupteur') return a.getAttribute('role') === 'switch'
            return a.hasAttribute('aria-pressed')
          }, quoi)
        }
        await page.keyboard.press('Escape')
        await page.waitForTimeout(120)
        const ouvert = await studioOuvert(page)
        j.cas(`(C) Échap ferme le Studio depuis ${quoi}`, 'fermé', `${atteint ? '' : 'NON ATTEINT · '}${ouvert ? 'OUVERT' : 'fermé'}`, atteint && !ouvert)
      }
      j.cas('(C) aucune erreur de page', '0', erreurs.length ? erreurs.slice(0, 2).join(' | ') : 0, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
