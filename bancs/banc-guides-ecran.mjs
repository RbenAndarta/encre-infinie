/**
 * BANC « L'ÉCRAN GUIDES DE DESSIN » (étude UI 4 § 4.1).
 *
 * L'éditeur des guides n'est plus un popover de 280 px mais un MODE : en-tête à
 * la place de la barre haute (Réinitialiser, Annuler, Terminé, barre de teinte),
 * panneau en bas (4 modes, curseurs, Dessin assisté, Options). Le cœur de la
 * tranche est l'INSTANTANÉ d'entrée. Mesuré au modèle (`__encre.guides()`), au
 * DOM et au document (`__encre.strokes`), sans `?seed` (IndexedDB éphémère du
 * profil neuf), à 1 280 × 800, à l'iPad (820 × 1 180), au téléphone (390 × 844) et
 * au 320 × 568 :
 *
 *  E1. l'entrée (Actions › Toile › « Modifier le guide ») ouvre l'écran : en-tête
 *      visible, barre haute cachée, caméra INCHANGÉE, guide éteint ALLUMÉ ;
 *  E2. « Annuler » après une entrée guide éteint : le guide est rééteint ;
 *  A1-A12. tous les réglages modifiés (mode, sous-mode, rotatif, couleur par la
 *      barre de teinte, opacité, épaisseur, maille, motif, point de fuite,
 *      assistance) puis « Annuler » : l'état d'entrée revient CHAMP PAR CHAMP ;
 *  X1-X2. idem par Échap — le premier Échap replie d'abord le menu Options ;
 *  T1. « Terminé » garde ; T2. ⏎ garde ;
 *  M1-M4. les 4 modes du contrôle segmenté ; S1. le segmenté ne bouge pas
 *      d'un mode à l'autre ; P1. motif Points (Grille 2D reste pressé) ;
 *  D1. document « Points » relu (aller-retour `.encre`) : Grille 2D + Points ;
 *  D2. document sans guide relu : l'entrée l'allume, « Annuler » le rééteint ;
 *  O1. changer d'outil (touche `e`) ferme l'écran en GARDANT ;
 *  N1-N4. aucun trait d'encre : nœud bleu glissé, nœud vert glissé, posé hors
 *      nœud (avalé, l'écran reste), point de fuite posé ;
 *  C1-C2. en-tête et panneau ne couvrent aucun nœud, ni aucune barre visible ;
 *  T0. l'en-tête tient : titre entier (« Guides » au téléphone), trois sorties
 *      entières dans la fenêtre — jusqu'au 320 × 568 (Réinitialiser y devient ⟲) ;
 *  A2-A3. l'assistance rétablie sur le calque NOTÉ à l'entrée, pas sur l'actif
 *      du moment (changé par `layerHooks.onActivate`, la porte de la rangée :
 *      aucun geste ne le permet écran ouvert) ; calque noté supprimé → rien ;
 *  SEL1-SEL2. sélection vivante cachée : ⌫, Suppr, ⌘X, flèches avalés pendant
 *      l'écran ; fermé, ⌫ supprime comme avant ;
 *  V1. une boîte de texte VIERGE (création immédiate) cède sa place à l'entrée ;
 *  F1. « l » (Calques) ferme l'écran en gardant ; H1. « ? » (Aide) le couvre, Échap
 *      ferme l'Aide seule ; H2. la Galerie le ferme en gardant ; K1. ⌘Z annule le
 *      dernier pas du DOCUMENT, guides et écran inchangés ;
 *  RB1. un rebasage de l'origine pendant l'écran : « Annuler » rend l'ancre et
 *      les points de fuite DÉCALÉS (l'instantané est un détenteur, n°241) ;
 *  NV1-NV2. étage VIERGE : l'entrée écrit le nœud (grille), « Annuler » l'en
 *      retire (table des nœuds identique), « Terminé » le garde ;
 *  R1. sous un bloc de texte TAPÉ, l'entrée est refusée et le dit ;
 *  GARDE DES GUIDES : ASS1 (assistance rallumée sans toast menteur, session neuve,
 *      `dernierMode` « aucun ») ; GAL1 (bascule de Galerie sous l'écran) ; KEY2-KEY3
 *      (⌘G ⇧⌘G ⌘J ⌘C ⌘[ ⌘] avalés, puis rendus) ; GS1 (bout gomme sans toast) ;
 *      PIP1 (⌥ + clic avalé) ; BUL1 (Échap ferme la bulle ⓘ d'abord) ; ROT1 (un
 *      changement de palier ne ferme plus l'écran) ; REF1 (ajustement de la
 *      référence : entrée refusée) ; HUE1 (rectangle lu une fois) ; IMP1 (import) ;
 *      COL1-COL4 (⌘V, `paste` et dépôt de fichier refusés et dits sous l'écran ;
 *      fermé, collage et dépôt insèrent comme avant) ; passe 2 : PIPA (pipette
 *      armée désarmée à l'entrée), HUE2 (barre tenue puis Échap), LOUPE (⌥ sans
 *      loupe), DROPFX (dropEffect « none »), QM1 (« q » sans QuickMenu) ;
 *  P0. l'écran ouvert n'est pas persisté comme tel : rechargé, il est fermé.
 *
 * Contre-preuve : l'oracle champ par champ doit voir un écart fabriqué. Le
 * témoin (`ENCRE_URL_TEMOIN`, la base sans écran) doit tomber sur l'instantané.
 *
 * Usage : ENCRE_URL=http://localhost:PORT/ node bancs/banc-guides-ecran.mjs
 */
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, reglerTaille } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? ''
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

const lire = (p) => p.evaluate(() => {
  const g = window.__encre.guides()
  const s = window.__encre.stack?.active
  return { etat: g.etat, panneau: g.panneauOuvert, instantane: g.instantane ?? null, assist: s?.assisted === true, dernierMode: g.assist.dernierMode, lignes: g.lignes, axes: g.axes }
})
const encre = (p) => p.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
const ouvert = (p) => p.evaluate(() => document.getElementById('guides')?.classList.contains('ouvert') === true)

/** Écarts champ par champ entre deux lectures (état + assistance + mémoire). */
function ecarts(a, b) {
  const out = []
  for (const k of Object.keys(a.etat)) {
    if (JSON.stringify(a.etat[k]) !== JSON.stringify(b.etat[k])) out.push(`${k}: ${JSON.stringify(a.etat[k])} → ${JSON.stringify(b.etat[k])}`)
  }
  if (a.assist !== b.assist) out.push(`assist: ${a.assist} → ${b.assist}`)
  if (a.dernierMode !== b.dernierMode) out.push(`dernierMode: ${a.dernierMode} → ${b.dernierMode}`)
  return out
}

/** Un élément est-il là ET rendu ? */
const visible = (p, sel) => p.evaluate((s) => {
  const e = document.querySelector(s)
  if (e === null) return false
  const r = e.getBoundingClientRect()
  return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'
}, sel)
/** Un clic sur un élément visible, ou `false` sans attendre 30 s. */
async function cliquer(p, sel) {
  if (!(await visible(p, sel))) return false
  await p.click(sel)
  await dodo(60)
  return true
}
/** Un curseur réglé par son chemin réel (`input`). */
const curseur = (p, id, v) => p.evaluate(([i, val]) => {
  const e = document.getElementById(i)
  if (e === null || e.getClientRects().length === 0) return false
  e.value = String(val)
  e.dispatchEvent(new Event('input', { bubbles: true }))
  return true
}, [id, v])

async function entrer(p) {
  if (await ouvert(p)) return
  if (!(await p.evaluate(() => document.getElementById('actions')?.classList.contains('ouvert') === true))) {
    // Téléphone : la barre est repliée, Actions vit dans la sous-barre (« Modifier »).
    if (!(await visible(p, '#btn-actions')) && (await visible(p, '#btn-modifier'))) await p.click('#btn-modifier')
    await p.click('#btn-actions')
  }
  await p.click('#hub-tab-toile')
  await p.click('#act-guide-modifier')
  await dodo(120)
  await p.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
}
/** Ferme l'écran en gardant, quel que soit l'arbre (base : Échap ferme le popover). */
async function fermerEnGardant(p) {
  if (!(await ouvert(p))) return
  if (!(await cliquer(p, '#gd-termine'))) await p.keyboard.press('Escape')
  await dodo(80)
}

/** Les nœuds à l'écran (racine), d'après l'état et la caméra. */
const noeuds = (p) => p.evaluate(() => {
  const E = window.__encre
  const g = E.guides()
  const c = E.camera
  const sx = c.worldToScreenX(g.etat.x, g.etat.y)
  const sy = c.worldToScreenY(g.etat.x, g.etat.y)
  const a = (g.axes[0] ?? 0) + c.angle
  return { bleu: [sx, sy], vert: [sx + Math.cos(a) * 76, sy + Math.sin(a) * 76], pf: g.etat.pf.map((q) => [c.worldToScreenX(q.x, q.y), c.worldToScreenY(q.x, q.y)]) }
})

async function scene(j, w, h, tag, complet) {
  const s = await ouvrir({ base: BASE, query: '', w, h })
  const p = s.page
  const cdp = s.cdp
  const t = (n) => `${tag} ${n}`
  try {
    await dodo(400)
    const W = w / 2
    const H = h / 2
    // ——— E1 : entrée guide éteint ———
    const cam0 = await p.evaluate(() => ({ x: window.__encre.camera.x, y: window.__encre.camera.y, z: window.__encre.camera.zoom }))
    const avantE = await lire(p)
    await entrer(p)
    const e1 = await p.evaluate(() => {
      const vis = (s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).visibility !== 'hidden' }
      return { ouvert: document.getElementById('guides').classList.contains('ouvert'), entete: vis('#gd-entete'), barreHaute: vis('#topbar') || vis('#sous-barre') || vis('#btn-actions'), mode: window.__encre.guides().etat.mode, cam: { x: window.__encre.camera.x, y: window.__encre.camera.y, z: window.__encre.camera.zoom } }
    })
    j.cas(t('E1 entrée : écran ouvert, en-tête, barre haute cachée, guide allumé, caméra fixe'),
      { ouvert: true, entete: true, barreHaute: false, mode: '≠ aucun', cam: cam0 },
      e1, e1.ouvert && e1.entete && !e1.barreHaute && e1.mode !== 'aucun' && JSON.stringify(e1.cam) === JSON.stringify(cam0))
    // ——— T0 : l'en-tête tient — titre entier (sans ellipse), trois sorties entières dans la fenêtre ———
    {
      const r = await p.evaluate(() => {
        const ti = document.querySelector('#gd-entete .gd-titre')
        const ids = ['gd-reset', 'gd-annuler', 'gd-termine']
        return {
          titre: ti ? ti.innerText.trim() : null,
          tronque: ti ? ti.scrollWidth > ti.clientWidth + 1 : null,
          sorties: ids.map((id) => { const b = document.getElementById(id); const q = b?.getBoundingClientRect(); return b && q ? { texte: b.innerText.trim(), dedans: q.left >= 0 && q.right <= innerWidth, entier: b.scrollWidth <= b.clientWidth + 1 } : null }),
        }
      })
      j.cas(t('T0 en-tête : titre non tronqué, Réinitialiser · Annuler · Terminé entiers et dans la fenêtre'), 'titre entier, 3 sorties lisibles', r,
        r.tronque === false && r.sorties.every((o) => o !== null && o.dedans && o.entier && o.texte.length > 0))
    }
    // ——— E2 : Annuler rééteint ———
    const e2ok = await cliquer(p, '#gd-annuler')
    await dodo(80)
    const apresE2 = await lire(p)
    j.cas(t('E2 Annuler après entrée guide éteint : rééteint, écran fermé'), { mode: 'aucun', ouvert: false },
      { bouton: e2ok, mode: apresE2.etat.mode, ouvert: apresE2.panneau, ecarts: ecarts(avantE, apresE2) },
      e2ok && apresE2.etat.mode === 'aucun' && !apresE2.panneau && ecarts(avantE, apresE2).length === 0)
    await fermerEnGardant(p)

    // ——— État d'entrée NON défaut, posé par la fenêtre de banc (mêmes portes que les boutons) ———
    await p.evaluate(([cx, cy]) => {
      const O = window.__encre.guidesOps
      const c = window.__encre.camera
      const [x, y] = c.screenToWorld(cx, cy)
      O.mode('symetrie', { x, y })
      O.sym('quadrant')
      O.rotational(true)
      O.couleur('#aa3355')
      O.opacite(0.4)
      O.epaisseur(3)
      O.pas(250)
      O.poser(x, y, 0.3)
    }, [W, H])
    await frame(p, 2)
    const entree = await lire(p)

    // ——— Contre-preuve de l'oracle : un écart fabriqué doit se voir ———
    {
      const faux = JSON.parse(JSON.stringify(entree))
      faux.etat.opacite = 0.41
      j.cas(t('oracle champ par champ (écart fabriqué sur opacite)'), 'aucun écart', ecarts(entree, faux), ecarts(entree, faux).length === 0, { contrePreuve: true })
    }

    // ——— A : tout modifier, puis Annuler ———
    const modifier = async (finIso) => {
      const fait = {}
      fait.grille = await cliquer(p, '#gd-grille')
      fait.maille = await curseur(p, 'gd-pas', 600)
      fait.options1 = await cliquer(p, '#gd-options-btn')
      fait.points = await cliquer(p, '#gd-points')
      fait.options1b = await cliquer(p, '#gd-options-btn')
      fait.opacite = await curseur(p, 'gd-opacite', 90)
      fait.epaisseur = await curseur(p, 'gd-epaisseur', 5)
      fait.assist = await p.evaluate(() => { const e = document.getElementById('gd-assist'); if (!e || e.getClientRects().length === 0) return false; e.click(); return true })
      await dodo(60)
      const b = await p.evaluate(() => { const e = document.getElementById('gd-teinte'); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 ? [r.left, r.top + r.height / 2, r.width] : null })
      if (b !== null) {
        await p.mouse.move(b[0] + b[2] * 0.15, b[1])
        await p.mouse.down()
        await p.mouse.move(b[0] + b[2] * 0.5, b[1], { steps: 4 })
        await p.mouse.move(b[0] + b[2] * 0.33, b[1], { steps: 4 })
        await p.mouse.up()
        fait.teinte = true
      } else fait.teinte = false
      await dodo(60)
      fait.perspective = await cliquer(p, '#gd-perspective')
      await geste(cdp, [[Math.round(w * 0.75), Math.round(h * 0.3)], [Math.round(w * 0.75), Math.round(h * 0.3)]], { type: 'mouse' })
      await dodo(80)
      fait.symetrie = await cliquer(p, '#gd-symetrie')
      fait.options2 = await cliquer(p, '#gd-options-btn')
      fait.horizontale = await cliquer(p, '#gd-sym-h')
      fait.rotatif = await p.evaluate(() => { const e = document.getElementById('gd-rotational'); if (!e || e.getClientRects().length === 0) return false; e.click(); return true })
      await dodo(60)
      // le MODE aussi doit différer de l'entrée au moment d'annuler
      if (finIso) fait.iso = await cliquer(p, '#gd-iso')
      return fait
    }
    const tirets = (o) => Object.entries(o).filter(([, v]) => !v).map(([k]) => k)

    await entrer(p)
    const faitA = await modifier(true)
    const pendantA = await lire(p)
    const changes = ecarts(entree, pendantA)
    j.cas(t('A0 prémisse : chaque réglage a bien été modifié dans l’écran'),
      'mode sym rotational couleur opacite epaisseur pas pf assist modifiés',
      { manques: tirets(faitA), changes: changes.map((c) => c.split(':')[0]) },
      tirets(faitA).length === 0 && ['mode', 'sym', 'rotational', 'couleur', 'opacite', 'epaisseur', 'pas', 'pf', 'assist'].every((k) => changes.some((c) => c.startsWith(k + ':'))))
    await p.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
    const okA = await cliquer(p, '#gd-annuler')
    await dodo(100)
    const apresA = await lire(p)
    const ecA = ecarts(entree, apresA)
    for (const k of ['mode', 'sym', 'rotational', 'couleur', 'opacite', 'epaisseur', 'pas', 'pf', 'x', 'y', 'angle', 'nd']) {
      const e = ecA.find((c) => c.startsWith(k + ':'))
      j.cas(t(`A « Annuler » rétablit ${k}`), JSON.stringify(entree.etat[k]), okA ? (e ?? 'identique') : 'bouton Annuler absent', okA && e === undefined)
    }
    j.cas(t('A « Annuler » rétablit l’assistance du calque'), entree.assist, okA ? apresA.assist : 'bouton absent', okA && apresA.assist === entree.assist)
    j.cas(t('A « Annuler » ferme l’écran et jette l’instantané'), { ouvert: false, instantane: false }, { ouvert: apresA.panneau, instantane: apresA.instantane }, !apresA.panneau && apresA.instantane === false)
    await fermerEnGardant(p)
    // Remise à l'état d'entrée si le témoin a gardé les modifications.
    if (ecarts(entree, await lire(p)).length > 0) {
      await p.evaluate((e) => {
        const O = window.__encre.guidesOps
        O.mode(e.etat.mode); O.sym(e.etat.sym); O.rotational(e.etat.rotational); O.couleur(e.etat.couleur)
        O.opacite(e.etat.opacite); O.epaisseur(e.etat.epaisseur); O.pas(e.etat.pas); O.poser(e.etat.x, e.etat.y, e.etat.angle)
        while (window.__encre.guides().etat.pf.length > 0) { O.pfSelectionner(0); O.pfRetirer() }
        if ((window.__encre.stack.active.assisted === true) !== e.assist) window.__encre.layerHooks?.onAssist?.(window.__encre.stack.activeId)
      }, entree)
    }
    const entreeX = await lire(p)

    // ——— X : idem par Échap (Options d'abord) ———
    await entrer(p)
    const faitX = await modifier(false)
    await p.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
    // le menu Options est déplié (Symétrie) : le premier Échap le replie, l'écran reste
    await p.keyboard.press('Escape')
    await dodo(80)
    const x1 = await p.evaluate(() => ({ options: document.getElementById('gd-options')?.hidden === false, ouvert: document.getElementById('guides').classList.contains('ouvert') }))
    j.cas(t('X1 premier Échap : replie Options, l’écran reste'), { options: false, ouvert: true }, { ...x1, optionsDeplie: faitX.options2 }, faitX.options2 && !x1.options && x1.ouvert)
    if (x1.ouvert) await p.keyboard.press('Escape')
    await dodo(100)
    const apresX = await lire(p)
    const ecX = ecarts(entreeX, apresX)
    j.cas(t('X2 Échap rétablit l’état d’entrée champ par champ'), 'aucun écart, écran fermé', { ecarts: ecX, ouvert: apresX.panneau }, ecX.length === 0 && !apresX.panneau)
    await fermerEnGardant(p)

    // ——— T1 : Terminé garde ; T2 : ⏎ garde ———
    for (const [nom, fermer] of [['T1 « Terminé » garde', async () => cliquer(p, '#gd-termine')], ['T2 ⏎ garde', async () => { await p.keyboard.press('Enter'); return true }]]) {
      await entrer(p)
      await cliquer(p, '#gd-iso')
      await curseur(p, 'gd-opacite', 70)
      await p.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
      const ok = await fermer()
      await dodo(100)
      const r = await lire(p)
      j.cas(t(nom), { mode: 'iso', opacite: 0.7, ouvert: false }, { bouton: ok, mode: r.etat.mode, opacite: r.etat.opacite, ouvert: r.panneau, instantane: r.instantane },
        ok && r.etat.mode === 'iso' && Math.abs(r.etat.opacite - 0.7) < 1e-9 && !r.panneau && r.instantane === false)
      await fermerEnGardant(p)
    }

    // ——— M : les 4 modes ; P1 : motif Points ———
    await entrer(p)
    const segs = await p.evaluate(() => [...document.querySelectorAll('#guides .segmente[aria-label="Type de guide"] button')].map((b) => b.textContent.trim()))
    j.cas(t('M0 segmenté : 4 modes dans l’ordre de Procreate'), ['Grille 2D', 'Isométrique', 'Perspective', 'Symétrie'], segs, JSON.stringify(segs) === JSON.stringify(['Grille 2D', 'Isométrique', 'Perspective', 'Symétrie']))
    const posesSeg = []
    for (const [id, mode] of [['gd-grille', 'grille'], ['gd-iso', 'iso'], ['gd-perspective', 'perspective'], ['gd-symetrie', 'symetrie']]) {
      const ok = await cliquer(p, '#' + id)
      await frame(p, 2)
      posesSeg.push(await p.evaluate(() => { const b = document.getElementById('gd-grille')?.getBoundingClientRect(); return b ? `${Math.round(b.left)},${Math.round(b.top)}` : null }))
      const r = await p.evaluate((i) => ({ mode: window.__encre.guides().etat.mode, presse: document.getElementById(i)?.getAttribute('aria-pressed'), lignes: window.__encre.guides().lignes }), id)
      j.cas(t(`M ${mode}`), { mode, presse: 'true' }, { bouton: ok, ...r }, ok && r.mode === mode && r.presse === 'true' && (mode === 'perspective' || r.lignes > 0))
    }
    j.cas(t('S1 le segmenté ne bouge pas d’un mode à l’autre (pas de saut sous le pointeur)'), 'une seule pose', posesSeg, posesSeg[0] !== null && new Set(posesSeg).size === 1)
    {
      await cliquer(p, '#gd-grille')
      const o = await cliquer(p, '#gd-options-btn')
      const ok = await cliquer(p, '#gd-points')
      await frame(p, 2)
      const r = await p.evaluate(() => ({ mode: window.__encre.guides().etat.mode, grille: document.getElementById('gd-grille')?.getAttribute('aria-pressed'), points: document.getElementById('gd-points')?.getAttribute('aria-pressed'), lignes: window.__encre.guides().lignes }))
      j.cas(t('P1 motif Points : mode points, Grille 2D reste pressé'), { mode: 'points', grille: 'true', points: 'true' }, { options: o, bouton: ok, ...r }, o && ok && r.mode === 'points' && r.grille === 'true' && r.points === 'true' && r.lignes > 0)
      await p.keyboard.press('Escape') // replie Options
    }
    await fermerEnGardant(p)

    if (complet) {
      // ——— D1 : document « Points » relu ———
      const d1 = await p.evaluate(async () => {
        const E = window.__encre
        E.guidesOps.mode('points')
        await E.encreExporter(false)
        const b64 = E.encreOctets()
        E.guidesOps.mode('iso')
        await E.encreImporter(b64)
        return { mode: E.guides().etat.mode }
      })
      await dodo(300)
      await entrer(p)
      const d1b = await p.evaluate(() => ({ mode: window.__encre.guides().etat.mode, grille: document.getElementById('gd-grille')?.getAttribute('aria-pressed'), points: document.getElementById('gd-points')?.getAttribute('aria-pressed') }))
      j.cas(t('D1 document « Points » relu : mode points, Grille 2D + Points pressés'), { mode: 'points', grille: 'true', points: 'true' }, { relu: d1.mode, ...d1b }, d1.mode === 'points' && d1b.mode === 'points' && d1b.grille === 'true' && d1b.points === 'true')
      await fermerEnGardant(p)
      // ——— D2 : document sans guide relu ———
      const d2 = await p.evaluate(async () => {
        const E = window.__encre
        E.guidesOps.mode('aucun')
        await E.encreExporter(false)
        const b64 = E.encreOctets()
        E.guidesOps.mode('grille')
        await E.encreImporter(b64)
        return { mode: E.guides().etat.mode }
      })
      await dodo(300)
      await entrer(p)
      const d2b = await lire(p)
      const okD2 = await cliquer(p, '#gd-annuler')
      await dodo(80)
      const d2c = await lire(p)
      j.cas(t('D2 document sans guide relu : l’entrée l’allume, Annuler le rééteint'), { relu: 'aucun', entree: '≠ aucun', annule: 'aucun' }, { relu: d2.mode, entree: d2b.etat.mode, annuler: okD2, annule: d2c.etat.mode }, d2.mode === 'aucun' && d2b.etat.mode !== 'aucun' && okD2 && d2c.etat.mode === 'aucun')
      await fermerEnGardant(p)
    }

    // ——— O1 : changer d'outil ferme en gardant ———
    {
      await entrer(p)
      await cliquer(p, '#gd-grille')
      await curseur(p, 'gd-opacite', 33)
      await p.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
      await p.keyboard.press('e')
      await dodo(120)
      const r = await p.evaluate(() => ({ outil: window.__encre.tools.tool, ouvert: document.getElementById('guides').classList.contains('ouvert'), opacite: window.__encre.guides().etat.opacite, instantane: window.__encre.guides().instantane ?? null }))
      j.cas(t('O1 touche « e » : outil gomme, écran fermé, réglages gardés'), { outil: 'eraser', ouvert: false, opacite: 0.33 }, r, r.outil === 'eraser' && !r.ouvert && Math.abs(r.opacite - 0.33) < 1e-9 && r.instantane === false)
      await fermerEnGardant(p)
      await p.keyboard.press('b')
      await dodo(80)
    }

    // ——— N : aucun trait d'encre sous les gestes de l'écran ———
    {
      await p.evaluate(([cx, cy]) => {
        const O = window.__encre.guidesOps
        const [x, y] = window.__encre.camera.screenToWorld(cx, cy)
        O.mode('symetrie', { x, y })
        O.sym('v')
        O.poser(x, y, 0)
      }, [W, H])
      await entrer(p)
      await frame(p, 2)
      const n0 = await encre(p)
      const nd = await noeuds(p)
      // C1 : rien ne couvre les nœuds — l'élément sous chacun est le canvas
      const sous = await p.evaluate((pts) => pts.map(([x, y]) => document.elementFromPoint(Math.round(x), Math.round(y))?.tagName ?? null), [nd.bleu, nd.vert])
      const rects = await p.evaluate(() => {
        const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return b.width > 0 ? [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] : null }
        return { entete: r('#gd-entete'), panneau: r('#guides') }
      })
      j.cas(t('C1 en-tête et panneau ne couvrent aucun nœud (élément sous chaque nœud = canvas)'), ['CANVAS', 'CANVAS'], { sous, noeuds: { bleu: nd.bleu.map(Math.round), vert: nd.vert.map(Math.round) }, rects }, sous[0] === 'CANVAS' && sous[1] === 'CANVAS')
      const a0 = (await lire(p)).etat
      // VERS LE HAUT : au 320 × 568 le nœud vert (76 px sous le bleu) touche presque le
      // panneau — le pousser dessous le rendrait insaisissable (dette nommée).
      await geste(cdp, [nd.bleu, [nd.bleu[0] + 20, nd.bleu[1] - 10], [nd.bleu[0] + 40, nd.bleu[1] - 20]], { type: 'mouse' })
      await dodo(80)
      const a1 = (await lire(p)).etat
      j.cas(t('N1 nœud bleu glissé : l’ancre bouge, aucun trait'), { bouge: true, traits: n0 }, { bouge: a1.x !== a0.x || a1.y !== a0.y, traits: await encre(p) }, (a1.x !== a0.x || a1.y !== a0.y) && (await encre(p)) === n0)
      const nd2 = await noeuds(p)
      await geste(cdp, [nd2.vert, [nd2.vert[0] + 30, nd2.vert[1] - 10], [nd2.vert[0] + 50, nd2.vert[1] - 30]], { type: 'mouse' })
      await dodo(80)
      const a2 = (await lire(p)).etat
      j.cas(t('N2 nœud vert glissé : l’axe pivote, aucun trait'), { pivote: true, traits: n0 }, { pivote: a2.angle !== a1.angle, traits: await encre(p) }, a2.angle !== a1.angle && (await encre(p)) === n0)
      // posé + glissé hors nœud (loin des deux nœuds et des barres)
      const hx = Math.round(w * 0.2)
      const hy = Math.round(h * 0.35)
      // PRÉMISSE : le geste part bien de la TOILE (le popover d'avant couvrait ce point).
      const surToile = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName === 'CANVAS', [hx, hy])
      await geste(cdp, [[hx, hy], [hx + 30, hy + 20], [hx + 60, hy + 40], [hx + 90, hy + 30]], { type: 'mouse' })
      await dodo(120)
      const r3 = { surToile, traits: await encre(p), ouvert: await ouvert(p) }
      j.cas(t('N3 trait hors nœud pendant l’écran : avalé, l’écran reste'), { surToile: true, traits: n0, ouvert: true }, r3, r3.surToile && r3.traits === n0 && r3.ouvert)
      if (r3.ouvert) {
        await cliquer(p, '#gd-perspective')
        const pf0 = (await lire(p)).etat.pf.length
        await geste(cdp, [[hx, hy + 60], [hx, hy + 60]], { type: 'mouse' })
        await dodo(80)
        const r4 = { pf: (await lire(p)).etat.pf.length, traits: await encre(p) }
        j.cas(t('N4 tap en perspective : un point de fuite, aucun trait'), { pf: pf0 + 1, traits: n0 }, r4, r4.pf === pf0 + 1 && r4.traits === n0)
      } else j.nonJoue(t('N4 tap en perspective'), 'l’écran s’est refermé au geste N3 (comportement de la base) — rouvrir le joue')
      // C2 : en-tête et panneau ne recouvrent aucune barre ni pastille visible
      const chev = await p.evaluate(() => {
        const mien = ['gd-entete', 'guides']
        const boites = mien.map((id) => document.getElementById(id)?.getBoundingClientRect()).filter((b) => b && b.width > 0)
        const out = []
        for (const e of document.body.querySelectorAll('body > *')) {
          // Le conteneur de la toile (plein écran, sous tout) n'est pas une barre.
          if (mien.includes(e.id) || e.tagName === 'CANVAS' || e.querySelector('canvas') !== null || e.id === 'toast') continue
          const cs = getComputedStyle(e)
          if (cs.position !== 'fixed' || cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue
          const r = e.getBoundingClientRect()
          if (r.width < 2 || r.height < 2) continue
          if (cs.pointerEvents === 'none') continue
          for (const b of boites) {
            if (r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top) { out.push(`${e.id || e.className} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}×${Math.round(r.height)}]`); break }
          }
        }
        return out
      })
      j.cas(t('C2 en-tête et panneau ne chevauchent aucune barre visible'), [], chev, chev.length === 0)
      await fermerEnGardant(p)
    }
    if (complet) {
      // ——— A2 : l'assistance rétablie sur le calque NOTÉ, pas sur l'actif du moment ———
      {
        const ids = await p.evaluate(([cx, cy]) => {
          const E = window.__encre
          const [x, y] = E.camera.screenToWorld(cx, cy)
          E.guidesOps.mode('grille', { x, y })
          const a = E.stack.activeId
          if (E.stack.active.assisted === true) E.layerHooks.onAssist(a)
          E.layerHooks.onAdd()
          const b = E.stack.activeId
          if (E.stack.active.assisted === true) E.layerHooks.onAssist(b)
          E.layerHooks.onActivate(a)
          return { a, b }
        }, [W, H])
        await entrer(p)
        const coche = await p.evaluate(() => { const e = document.getElementById('gd-assist'); if (!e || e.getClientRects().length === 0) return false; e.click(); return true })
        await dodo(60)
        const pendant = await p.evaluate((i) => window.__encre.stack.layers().find((l) => l.id === i.a)?.assisted === true, ids)
        // Aucun geste ne change le calque actif écran ouvert (le panneau Calques le fermerait) :
        // la porte de la rangée, `layerHooks.onActivate` — celle du panneau.
        await p.evaluate((i) => window.__encre.layerHooks.onActivate(i.b), ids)
        await dodo(60)
        const okA2 = await cliquer(p, '#gd-annuler')
        await dodo(100)
        const r = await p.evaluate((i) => {
          const L = window.__encre.stack.layers()
          return { a: L.find((l) => l.id === i.a)?.assisted === true, b: L.find((l) => l.id === i.b)?.assisted === true, actif: window.__encre.stack.activeId }
        }, ids)
        j.cas(t('A2 calque actif changé pendant l’écran : « Annuler » rétablit l’assistance du calque NOTÉ, l’autre intact'),
          { a: false, b: false }, { coche, pendant, annuler: okA2, ...r, ids },
          coche && pendant && okA2 && r.a === false && r.b === false && r.actif === ids.b)
        // A3 : le calque noté SUPPRIMÉ pendant l'écran — « Annuler » ne touche à rien d'autre
        await p.evaluate((i) => window.__encre.layerHooks.onActivate(i.a), ids)
        await entrer(p)
        await p.evaluate(() => { const e = document.getElementById('gd-assist'); if (e && e.getClientRects().length > 0) e.click() })
        await dodo(60)
        await p.evaluate((i) => { window.__encre.layerHooks.onActivate(i.b); window.__encre.layerHooks.onDelete(i.a) }, ids)
        await dodo(80)
        const okA3 = await cliquer(p, '#gd-annuler')
        await dodo(100)
        const r3 = await p.evaluate((i) => ({ aExiste: window.__encre.stack.layers().some((l) => l.id === i.a), b: window.__encre.stack.layers().find((l) => l.id === i.b)?.assisted === true }), ids)
        j.cas(t('A3 calque noté supprimé pendant l’écran : « Annuler » ne bascule aucun autre calque'), { aExiste: false, b: false }, { annuler: okA3, ...r3 }, okA3 && !r3.aExiste && r3.b === false)
        await fermerEnGardant(p)
      }

      // ——— SEL1 : sélection vivante, écran ouvert — ⌫, Suppr, ⌘X, flèches n'y touchent pas ;
      // écran fermé, ⌫ supprime comme avant ———
      {
        await p.evaluate(() => window.encre.appeler('dessin.chemins', { cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }, chemins: [{ d: 'M 300 300 L 700 600', brosse: 'tech', taille: 20, couleur: '#2662d9', opacite: 1 }] }))
        await dodo(500)
        await p.keyboard.press('s')
        await dodo(80)
        await p.keyboard.press('Meta+a')
        await dodo(150)
        const etatSel = () => p.evaluate(() => {
          const E = window.__encre
          const v = E.strokes.filter((x) => !x.deleted)
          return { traits: v.length, sel: E.selectionIds().length, calques: E.stack.layers().length, x0: v.map((x) => x.wx0).join(',') }
        })
        const s0 = await etatSel()
        await entrer(p)
        const ouv = await ouvert(p)
        for (const k of ['Backspace', 'Delete', 'Meta+x', 'ArrowRight', 'ArrowDown']) {
          await p.keyboard.press(k)
          await dodo(60)
        }
        await dodo(150)
        const s1 = await etatSel()
        j.cas(t('SEL1 écran ouvert, sélection cachée : ⌫ Suppr ⌘X flèches n’agissent pas'), s0, { ouvert: ouv, ...s1 },
          s0.sel > 0 && ouv && s1.traits === s0.traits && s1.sel === s0.sel && s1.calques === s0.calques && s1.x0 === s0.x0)
        await fermerEnGardant(p)
        await p.keyboard.press('Backspace')
        await dodo(200)
        const s2 = await etatSel()
        j.cas(t('SEL2 écran fermé : ⌫ supprime la sélection comme avant'), { traits: s0.traits - 1 }, s2, s2.traits === s0.traits - 1)
        await p.keyboard.press('b')
        await dodo(80)
      }

      // ——— V1 : une boîte de texte VIERGE (création immédiate) n'arrête pas l'entrée — elle cède sa place ———
      {
        const n0 = await encre(p)
        if (!(await p.evaluate(() => document.getElementById('actions')?.classList.contains('ouvert') === true))) await p.click('#btn-actions')
        await p.click('#hub-tab-ajouter')
        await p.click('#act-texte')
        await dodo(200)
        const vierge = await p.evaluate(() => window.__encre.texte().composition?.vierge === true)
        await entrer(p)
        const r = await p.evaluate(() => ({ ouvert: document.getElementById('guides').classList.contains('ouvert'), texte: window.__encre.texteEnCours() }))
        j.cas(t('V1 boîte de texte vierge ouverte : l’entrée l’emporte, la boîte part sans rien poser'), { vierge: true, ouvert: true, texte: false, traits: n0 },
          { vierge, ...r, traits: await encre(p) }, vierge && r.ouvert && !r.texte && (await encre(p)) === n0)
        await fermerEnGardant(p)
      }

      // ——— F1 : un autre panneau par raccourci (« l », Calques) ferme l'écran en GARDANT ———
      {
        await entrer(p)
        await curseur(p, 'gd-opacite', 44)
        await p.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
        await p.keyboard.press('l')
        await dodo(120)
        const r = await p.evaluate(() => ({ guides: document.getElementById('guides').classList.contains('ouvert'), calques: document.getElementById('calques').classList.contains('ouvert'), opacite: window.__encre.guides().etat.opacite, instantane: window.__encre.guides().instantane }))
        j.cas(t('F1 « l » (Calques) : écran fermé, Calques ouvert, réglages gardés'), { guides: false, calques: true, opacite: 0.44 }, r, !r.guides && r.calques && Math.abs(r.opacite - 0.44) < 1e-9 && r.instantane === false)
        if (r.calques) await p.keyboard.press('l')
        await dodo(80)
      }

      // ——— H1 : l'Aide (« ? ») passe PAR-DESSUS l'écran ; Échap la ferme, l'écran reste ———
      {
        await entrer(p)
        await p.keyboard.press('?')
        await dodo(150)
        const a = await p.evaluate(() => ({ aide: document.getElementById('aide').classList.contains('ouvert'), guides: document.getElementById('guides').classList.contains('ouvert') }))
        await p.keyboard.press('Escape')
        await dodo(150)
        const b = await p.evaluate(() => ({ aide: document.getElementById('aide').classList.contains('ouvert'), guides: document.getElementById('guides').classList.contains('ouvert') }))
        j.cas(t('H1 « ? » : l’Aide couvre l’écran ; Échap ferme l’Aide seule, l’écran reste'), { pendant: { aide: true, guides: true }, apres: { aide: false, guides: true } }, { pendant: a, apres: b },
          a.aide && a.guides && !b.aide && b.guides)
        // H2 : la Galerie ferme l'écran en GARDANT
        await curseur(p, 'gd-epaisseur', 4)
        await p.evaluate(() => window.__encre.galerieOps.panneau())
        await dodo(500)
        const g = await p.evaluate(() => ({ galerie: window.__encre.galerie().ouvert, guides: document.getElementById('guides').classList.contains('ouvert'), epaisseur: window.__encre.guides().etat.epaisseur }))
        j.cas(t('H2 Galerie ouverte : écran fermé, réglages gardés'), { galerie: true, guides: false, epaisseur: 4 }, g, g.galerie && !g.guides && g.epaisseur === 4)
        if (g.galerie) await p.keyboard.press('Escape')
        await dodo(200)
        await fermerEnGardant(p)
      }

      // ═══ Garde des Guides (corrections) ═══
      const toastTexte = () => p.evaluate(() => document.getElementById('toast')?.textContent ?? '')
      const empreinte = () => p.evaluate(() => {
        const E = window.__encre
        return JSON.stringify({ t: E.strokes.map((x) => [x.id, x.deleted, x.groupId ?? null, x.order ?? null, x.layerId]), c: E.stack.layers().length, sel: E.selectionIds().length })
      })
      // ——— KEY2 (majeur 2) : sélection vivante cachée — ⌘G, ⌘J, ⌘C, ⌘[ n'agissent pas ;
      // écran fermé, ⌘G groupe et ⌘J arrive à son gestionnaire (son toast) ———
      {
        await p.evaluate(() => window.encre.appeler('dessin.chemins', { cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }, chemins: [
          { d: 'M 300 300 L 700 350', brosse: 'tech', taille: 14, couleur: '#2662d9', opacite: 1 },
          { d: 'M 300 420 L 700 470', brosse: 'tech', taille: 14, couleur: '#2662d9', opacite: 1 },
        ] }))
        await dodo(500)
        await p.keyboard.press('s')
        await dodo(80)
        await p.keyboard.press('Meta+a')
        await dodo(150)
        const e0 = await empreinte()
        await entrer(p)
        const ouv = await ouvert(p)
        await p.evaluate(() => { document.getElementById('toast').textContent = '' })
        for (const k of ['Meta+g', 'Meta+Shift+g', 'Meta+j', 'Meta+c', 'Meta+BracketRight', 'Meta+BracketLeft']) {
          await p.keyboard.press(k)
          await dodo(80)
        }
        await dodo(150)
        const e1 = await empreinte()
        const tPendant = await toastTexte()
        j.cas(t('KEY2 écran ouvert, sélection cachée : ⌘G ⇧⌘G ⌘J ⌘C ⌘[ ⌘] n’agissent pas (document identique, aucun toast)'), { identique: true, toast: '' },
          { ouvert: ouv, identique: e1 === e0, toast: tPendant, sel: JSON.parse(e0).sel },
          ouv && JSON.parse(e0).sel >= 2 && e1 === e0 && tPendant === '')
        await fermerEnGardant(p)
        await p.keyboard.press('Meta+g')
        await dodo(150)
        const groupe = await p.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted && x.groupId !== undefined).length)
        await p.evaluate(() => { document.getElementById('toast').textContent = '' })
        await p.keyboard.press('Meta+j')
        await dodo(150)
        const tApres = await toastTexte()
        j.cas(t('KEY3 écran fermé : ⌘G groupe, ⌘J arrive à son gestionnaire (comme avant)'), { groupes: '≥ 2', toast: '⌘J dit son verdict' }, { groupes: groupe, toast: tApres },
          groupe >= 2 && tApres.length > 0)
        await p.keyboard.press('Escape')
        await dodo(80)
        await p.keyboard.press('b')
        await dodo(80)
      }

      // ——— GS1 (mineur 3) : bout gomme du stylet, sélection cachée — aucun toast « Échap pour la quitter » ———
      {
        await p.keyboard.press('s')
        await dodo(80)
        await p.keyboard.press('Meta+a')
        await dodo(150)
        const sel = await p.evaluate(() => window.__encre.selectionIds().length)
        await entrer(p)
        await p.evaluate(() => { document.getElementById('toast').textContent = '' })
        const n0 = await encre(p)
        await p.evaluate(([x, y]) => {
          const cv = window.__encre.app.canvas
          for (const ty of ['pointerdown', 'pointerup']) {
            cv.dispatchEvent(new PointerEvent(ty, { bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType: 'pen', isPrimary: true, clientX: x, clientY: y, pressure: ty === 'pointerdown' ? 0.6 : 0, button: 5, buttons: ty === 'pointerdown' ? 32 : 0 }))
          }
        }, [Math.round(w * 0.2), Math.round(h * 0.35)])
        await dodo(150)
        const r = { toast: await toastTexte(), ouvert: await ouvert(p), traits: await encre(p) }
        j.cas(t('GS1 bout gomme sous l’écran, sélection cachée : avalé, aucun toast « Sélection active »'), { toast: '', ouvert: true, traits: n0 }, { sel, ...r },
          sel > 0 && !/Sélection active/.test(r.toast) && r.ouvert && r.traits === n0)
        await fermerEnGardant(p)
        await p.keyboard.press('Escape')
        await dodo(80)
        await p.keyboard.press('b')
        await dodo(80)
      }

      // ——— PIP1 (mineur 4) : ⌥ + clic (pipette) sous l'écran — la couleur de brosse ne change pas ———
      {
        const pastille = () => p.evaluate(() => getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
        await choisirOutil(p, 'pinceau')
        await reglerTaille(p, 60)
        await p.keyboard.press('3')
        await geste(cdp, segment(300, 300, 900, 300, 30, 0.9), { type: 'pen' })
        await dodo(400)
        await p.keyboard.press('2')
        await dodo(100)
        const c0 = await pastille()
        await entrer(p)
        await geste(cdp, [[600, 300], [600, 300]], { type: 'mouse', modif: { alt: true } })
        await dodo(200)
        const c1 = await pastille()
        const ouv = await ouvert(p)
        await fermerEnGardant(p)
        // contre-épreuve : écran FERMÉ, le même ⌥ + clic prélève (la prémisse « il y a de quoi prélever »)
        await geste(cdp, [[600, 300], [600, 300]], { type: 'mouse', modif: { alt: true } })
        await dodo(200)
        const c2 = await pastille()
        j.cas(t('PIP1 ⌥ + clic sous l’écran : couleur inchangée (écran fermé, le même clic prélève)'), { sous: c0, fermé: '≠ ' + c0 }, { sous: c1, ouvert: ouv, ferme: c2 },
          c1 === c0 && ouv && c2 !== c0)
        await p.keyboard.press('Meta+z')
        await dodo(200)
      }

      // ——— BUL1 (mineur 6) : bulle ⓘ ouverte — Échap la ferme, l'écran reste ; puis Échap annule ———
      {
        await entrer(p)
        const okB = await cliquer(p, '#guides [aria-controls="gd-bulle"]')
        const b0 = await p.evaluate(() => document.getElementById('gd-bulle')?.hidden === false)
        await p.keyboard.press('Escape')
        await dodo(100)
        const r = await p.evaluate(() => ({ bulle: document.getElementById('gd-bulle')?.hidden === false, ouvert: document.getElementById('guides').classList.contains('ouvert') }))
        j.cas(t('BUL1 bulle ⓘ ouverte, Échap : la bulle se ferme, l’écran reste'), { bulle: false, ouvert: true }, { ouverte: okB && b0, ...r }, okB && b0 && !r.bulle && r.ouvert)
        await fermerEnGardant(p)
      }

      // ——— ROT1 (mineur 7) : changement de palier de la barre (1 280 → 390 → 1 280) écran ouvert —
      // l'écran survit, son instantané aussi ———
      {
        await entrer(p)
        await curseur(p, 'gd-opacite', 21)
        const op0 = (await lire(p)).etat.opacite
        await p.setViewportSize({ width: 390, height: 844 })
        await dodo(400)
        const m = await p.evaluate(() => ({ palier: document.getElementById('topbar').dataset.barre, ouvert: document.getElementById('guides').classList.contains('ouvert'), instantane: window.__encre.guides().instantane }))
        await p.setViewportSize({ width: w, height: h })
        await dodo(400)
        const m2 = await p.evaluate(() => ({ palier: document.getElementById('topbar').dataset.barre, ouvert: document.getElementById('guides').classList.contains('ouvert') }))
        const okR = await cliquer(p, '#gd-annuler')
        await dodo(100)
        const op1 = (await lire(p)).etat.opacite
        j.cas(t('ROT1 palier changé (1280 → 390 → 1280) écran ouvert : l’écran reste, « Annuler » rend l’entrée'), { etroit: { palier: 'repliee', ouvert: true }, retour: { ouvert: true }, opacite: '≠ 0,21' },
          { etroit: m, retour: m2, annuler: okR, opacite: [op0, op1] },
          m.palier === 'repliee' && m.ouvert && m.instantane === true && m2.ouvert && okR && op1 !== 0.21)
        await fermerEnGardant(p)
      }

      // ——— REF1 (mineur 8) : l'ajustement de la RÉFÉRENCE ouvert refuse l'entrée ———
      {
        await p.evaluate(async () => {
          const c = document.createElement('canvas')
          c.width = 120
          c.height = 80
          c.getContext('2d').fillRect(0, 0, 120, 80)
          const blob = await new Promise((r) => c.toBlob(r))
          await window.__encre.referenceCharger(new File([blob], 'fixture.png', { type: 'image/png' }))
        })
        await dodo(300)
        if (!(await p.evaluate(() => document.getElementById('actions')?.classList.contains('ouvert') === true))) await p.click('#btn-actions')
        const okRef = await cliquer(p, '#ref-ajuster')
        await dodo(150)
        const ajuste0 = await p.evaluate(() => window.__encre.referenceAjuste())
        await entrer(p).catch(() => {})
        await dodo(100)
        const r = await p.evaluate(() => ({ ouvert: document.getElementById('guides').classList.contains('ouvert'), ajuste: window.__encre.referenceAjuste(), toast: document.getElementById('toast').textContent }))
        j.cas(t('REF1 ajustement de la référence ouvert : entrée refusée et dite, l’ajustement reste'), { ouvert: false, ajuste: true, toast: 'Appliquez ou annulez…' }, { prémisse: okRef && ajuste0, ...r },
          okRef && ajuste0 && !r.ouvert && r.ajuste && /avant de modifier le guide/.test(r.toast))
        await fermerEnGardant(p)
        await p.evaluate(() => window.__encre.referenceOublier())
        if (await p.evaluate(() => document.getElementById('actions')?.classList.contains('ouvert') === true)) await p.click('#btn-actions')
        await dodo(150)
      }

      // ——— HUE1 (mineur 9) : la barre de teinte lit son rectangle UNE fois, au posé ———
      {
        await entrer(p)
        const b = await p.evaluate(() => {
          const e = document.getElementById('gd-teinte')
          const r = e.getBoundingClientRect()
          const orig = Element.prototype.getBoundingClientRect
          window.__lecturesTeinte = 0
          Element.prototype.getBoundingClientRect = function () {
            if (this.id === 'gd-teinte') window.__lecturesTeinte++
            return orig.call(this)
          }
          return [r.left, r.top + r.height / 2, r.width]
        })
        await p.mouse.move(b[0] + b[2] * 0.1, b[1])
        await p.mouse.down()
        await p.mouse.move(b[0] + b[2] * 0.7, b[1], { steps: 8 })
        await p.mouse.up()
        await dodo(80)
        const r = await p.evaluate(() => ({ lectures: window.__lecturesTeinte, couleur: window.__encre.guides().etat.couleur }))
        j.cas(t('HUE1 barre de teinte : un seul getBoundingClientRect pour un glissé de 8 pas'), { lectures: 1 }, r, r.lectures === 1)
        await fermerEnGardant(p)
      }

      // ═══ Passe 2 de la garde ═══
      // ——— PIPA (majeur A) : pipette ARMÉE avant l'entrée — désarmée à l'entrée, le nœud bleu se glisse ———
      {
        await p.evaluate(([cx, cy]) => {
          const O = window.__encre.guidesOps
          const [x, y] = window.__encre.camera.screenToWorld(cx, cy)
          O.mode('symetrie', { x, y })
          O.sym('v')
          O.poser(x, y, 0)
        }, [W, H])
        const okP = await cliquer(p, '#btn-modify')
        const armee0 = await p.evaluate(() => document.getElementById('btn-modify')?.getAttribute('aria-pressed') === 'true')
        await entrer(p)
        const armee1 = await p.evaluate(() => document.getElementById('btn-modify')?.getAttribute('aria-pressed') === 'true')
        const nd = await noeuds(p)
        const a0 = (await lire(p)).etat
        await geste(cdp, [nd.bleu, [nd.bleu[0] + 20, nd.bleu[1] - 10], [nd.bleu[0] + 40, nd.bleu[1] - 20]], { type: 'mouse' })
        await dodo(100)
        const a1 = (await lire(p)).etat
        j.cas(t('PIPA pipette armée puis entrée : désarmée, le nœud bleu se glisse'), { avant: true, apres: false, bouge: true },
          { bouton: okP, avant: armee0, apres: armee1, bouge: a1.x !== a0.x || a1.y !== a0.y, ouvert: await ouvert(p) },
          okP && armee0 && !armee1 && (a1.x !== a0.x || a1.y !== a0.y))
        await fermerEnGardant(p)
      }
      // ——— HUE2 (mineur B2) : posé sur la barre de teinte, mouvement, Échap, mouvement, lâcher → couleur d'entrée ———
      {
        await entrer(p)
        const c0 = (await lire(p)).etat.couleur
        const b = await p.evaluate(() => { const r = document.getElementById('gd-teinte').getBoundingClientRect(); return [r.left, r.top + r.height / 2, r.width] })
        await p.mouse.move(b[0] + b[2] * 0.1, b[1])
        await p.mouse.down()
        await p.mouse.move(b[0] + b[2] * 0.4, b[1], { steps: 4 })
        const pendant = (await lire(p)).etat.couleur
        await p.keyboard.press('Escape')
        await dodo(80)
        await p.mouse.move(b[0] + b[2] * 0.8, b[1], { steps: 4 })
        await p.mouse.up()
        await dodo(100)
        const r = { pendant, apres: (await lire(p)).etat.couleur, ouvert: await ouvert(p) }
        j.cas(t('HUE2 barre tenue, Échap, mouvement, lâcher : la couleur reste celle d’entrée'), { apres: c0, ouvert: false }, r,
          r.pendant !== c0 && r.apres === c0 && !r.ouvert)
      }
      // ——— LOUPE (mineur C) : ⌥ tenu au survol sous l'écran — la loupe ne s'allume pas, aucune lecture ———
      {
        await entrer(p)
        const l0 = await p.evaluate(() => window.__encre.pipette().lectures)
        await p.keyboard.down('Alt')
        await p.mouse.move(500, 300)
        await p.mouse.move(520, 310, { steps: 4 })
        await frame(p, 4)
        const r = await p.evaluate(() => ({ armee: window.__encre.pipette().armee, lectures: window.__encre.pipette().lectures }))
        await p.keyboard.up('Alt')
        await dodo(60)
        j.cas(t('LOUPE ⌥ tenu au survol sous l’écran : loupe éteinte, aucune lecture GPU'), { armee: false, lectures: l0 }, r, r.armee === false && r.lectures === l0)
        await fermerEnGardant(p)
      }
      // ——— DROPFX (mineur D) : `dragover` sous l'écran → dropEffect « none » ; fermé, inchangé ———
      {
        // Chrome réécrit le `dropEffect` d'un glisser FABRIQUÉ (mesuré : « none » écran
        // fermé comme ouvert, témoin compris) : la sonde lit donc ce que le code ÉCRIT,
        // par un accesseur posé sur l'instance — `null` = personne n'y a touché.
        const fx = () => p.evaluate(() => {
          const dt = new DataTransfer()
          let ecrit = null
          Object.defineProperty(dt, 'dropEffect', { configurable: true, get: () => ecrit ?? 'copy', set: (v) => { ecrit = v } })
          window.__encre.app.canvas.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: 600, clientY: 300 }))
          return ecrit
        })
        await entrer(p)
        const sous = await fx()
        await fermerEnGardant(p)
        const ferme = await fx()
        j.cas(t('DROPFX dragover sous l’écran : dropEffect écrit « none » ; écran fermé, personne n’y touche'), { sous: 'none', ferme: null }, { sous, ferme }, sous === 'none' && ferme === null)
      }
      // ——— QM1 : « q » sous l'écran n'ouvre pas le QuickMenu (ses actions agiraient sous l'écran) ———
      {
        await entrer(p)
        await p.keyboard.press('q')
        await dodo(120)
        const qm = await p.evaluate(() => document.getElementById('quickmenu')?.classList.contains('ouvert') === true)
        await fermerEnGardant(p)
        j.cas(t('QM1 « q » sous l’écran : QuickMenu fermé'), false, qm, qm === false)
      }

      // ——— IMP1 (mineur 5) : un document IMPORTÉ sous l'écran ouvert — « Annuler » ne touche pas à
      // l'assistance de ses calques (l'instantané repris ne porte plus de calque) ———
      {
        const b64 = await p.evaluate(async ([cx, cy]) => {
          const E = window.__encre
          const [x, y] = E.camera.screenToWorld(cx, cy)
          E.guidesOps.mode('grille', { x, y })
          const id = E.stack.activeId
          if (E.stack.active.assisted !== true) E.layerHooks.onAssist(id)
          await E.encreExporter(false)
          const b = E.encreOctets()
          if (E.stack.active.assisted === true) E.layerHooks.onAssist(id)
          return b
        }, [W, H])
        const avantAss = await p.evaluate(() => window.__encre.stack.active.assisted === true)
        await entrer(p)
        await p.evaluate((b) => window.__encre.encreImporter(b), b64)
        await dodo(500)
        const sous = await p.evaluate(() => ({ ouvert: document.getElementById('guides').classList.contains('ouvert'), actif: window.__encre.stack.activeId, ass: window.__encre.stack.active.assisted === true }))
        if (sous.ouvert) {
          await cliquer(p, '#gd-annuler')
          await dodo(150)
          const apres = await p.evaluate(() => window.__encre.stack.layers().map((l) => [l.id, l.assisted === true]))
          j.cas(t('IMP1 document importé sous l’écran : « Annuler » laisse l’assistance du document chargé'), { importe: true, apres: 'calque assisté gardé' },
            { avant: avantAss, sous, apres }, avantAss === false && sous.ass === true && apres.some(([id, a]) => id === sous.actif && a === true))
        } else j.nonJoue(t('IMP1 document importé sous l’écran'), `l’import a refermé l’écran (${JSON.stringify(sous)}) : aucun instantané à reprendre, le cas est sans objet`)
        await fermerEnGardant(p)
      }

      // ——— K1 : ⌘Z pendant l'écran — il annule le dernier pas du DOCUMENT (visible), pas les guides ; l'écran reste ———
      {
        await p.evaluate(() => window.encre.appeler('dessin.chemins', { cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }, chemins: [{ d: 'M 200 200 L 400 300', brosse: 'tech', taille: 12, couleur: '#c0392b', opacite: 1 }] }))
        await dodo(500)
        const n0 = await encre(p)
        await entrer(p)
        await curseur(p, 'gd-opacite', 66)
        const g0 = (await lire(p)).etat
        await p.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
        await p.keyboard.press('Meta+z')
        await dodo(200)
        const g1 = (await lire(p)).etat
        const r = { traits: await encre(p), ouvert: await ouvert(p), guidesInchanges: JSON.stringify(g0) === JSON.stringify(g1) }
        j.cas(t('K1 ⌘Z pendant l’écran : le dernier trait est annulé (document), les guides et l’écran ne bougent pas'), { traits: n0 - 1, ouvert: true, guidesInchanges: true }, r,
          r.traits === n0 - 1 && r.ouvert && r.guidesInchanges)
        await fermerEnGardant(p)
      }
    }
    // La caméra rendue à la racine, à ×1 (les cas d'avant ont plongé) : `rebaser`
    // pose sa caméra en unités de la racine.
    if (complet) await p.evaluate(() => window.__encre.teleporter(0, 0, 0, 1))
    await dodo(300)
    // ——— RB1 : un REBASAGE de l'origine pendant l'écran — l'instantané est un détenteur
    // de coordonnées (leçon n°241) : « Annuler » rend l'ancre et les points de fuite
    // DÉCALÉS comme l'état vivant, jamais leurs valeurs d'avant le rebasage. ———
    if (complet) {
      await p.evaluate(() => {
        const O = window.__encre.guidesOps
        O.mode('perspective', { x: 10, y: 20 })
        while (window.__encre.guides().etat.pf.length > 0) { O.pfSelectionner(0); O.pfRetirer() }
        O.pfPoser(300, -200)
        O.mode('symetrie', { x: 10, y: 20 })
        O.poser(10, 20, 0)
        O.opacite(0.5)
      })
      await entrer(p)
      await curseur(p, 'gd-opacite', 80)
      const rb = await p.evaluate(() => window.__encre.rebaser())
      const vivant = (await lire(p)).etat
      const okRB = await cliquer(p, '#gd-annuler')
      await dodo(100)
      const apres = (await lire(p)).etat
      j.cas(t('RB1 rebasage pendant l’écran : Annuler rend l’ancre et le point de fuite DÉCALÉS, l’opacité d’entrée'),
        { rebase: true, x: vivant.x, y: vivant.y, pf: vivant.pf, opacite: 0.5 },
        { rebase: rb.rebase, raison: rb.raison, annuler: okRB, x: apres.x, y: apres.y, pf: apres.pf, opacite: apres.opacite },
        rb.rebase && okRB && apres.x === vivant.x && apres.y === vivant.y && JSON.stringify(apres.pf) === JSON.stringify(vivant.pf) && apres.opacite === 0.5 && vivant.x !== 10)
    }
    // Après RB1 : le nœud que NV2 garde (« Terminé ») est un enfant ÉCRIT de la racine,
    // et le rite d'A90 refuse alors un rebasage à 10¹² de lui (raison « noeud »).
    if (complet) {
        const entrees = () => p.evaluate(() => JSON.stringify(window.__encre.noeuds().entrees))
        // ——— NV1 : étage VIERGE — l'entrée allume (grille) et écrit son nœud ; « Annuler »
        // l'en retire (table identique à l'entrée), « Terminé » l'y laisse ———
        await p.evaluate(([cx, cy]) => {
          const O = window.__encre.guidesOps
          const [x, y] = window.__encre.camera.screenToWorld(cx, cy)
          O.mode('grille', { x, y })
          O.mode('aucun')
          const c = window.__encre.camera
          c.zoomAtDirect(cx + 137, cy - 61, 1e10 / c.tzoom)
        }, [W, H])
        await dodo(500)
        const etage = await p.evaluate(() => window.__encre.etageCam().etage)
        const t0 = await entrees()
        await entrer(p)
        const t1 = await entrees()
        const modeNV = (await lire(p)).etat.mode
        const okNV = await cliquer(p, '#gd-annuler')
        await dodo(100)
        const t2 = await entrees()
        j.cas(t('NV1 étage vierge : l’entrée écrit le nœud, « Annuler » le retire (table des nœuds identique à l’entrée)'),
          { etage: '≥ 1', entree: 'grille, table changée', annuler: 'table identique' },
          { etage, entree: modeNV, change: t1 !== t0, annuler: okNV, identique: t2 === t0, n: [JSON.parse(t0).length, JSON.parse(t1).length, JSON.parse(t2).length] },
          etage >= 1 && modeNV === 'grille' && t1 !== t0 && okNV && t2 === t0)
        await entrer(p)
        const t3 = await entrees()
        const okT = await cliquer(p, '#gd-termine')
        await dodo(100)
        const t4 = await entrees()
        j.cas(t('NV2 étage vierge : « Terminé » garde le nœud écrit'), 'table changée et gardée', { terminer: okT, change: t3 !== t0, garde: t4 === t3 }, okT && t3 !== t0 && t4 === t3)
        await p.evaluate(([cx, cy]) => {
          window.__encre.guidesOps.mode('aucun')
          const c = window.__encre.camera
          c.zoomAtDirect(cx, cy, 1 / c.tzoom)
        }, [W, H])
        await dodo(500)

    }
    // ——— R1 : entrée REFUSÉE sous un bloc de texte en saisie (il tient le posé et Échap) ———
    if (complet) {
      await p.evaluate(() => { window.__encre.texteOps.ouvrir(450, 420); window.__encre.texteOps.taper('preuve') })
      await dodo(100)
      if (!(await p.evaluate(() => document.getElementById('actions')?.classList.contains('ouvert') === true))) await p.click('#btn-actions')
      await p.click('#hub-tab-toile')
      await p.click('#act-guide-modifier')
      await dodo(120)
      const r = await p.evaluate(() => ({ ouvert: document.getElementById('guides').classList.contains('ouvert'), toast: document.getElementById('toast').textContent, texte: window.__encre.texte().composition?.texte ?? null }))
      j.cas(t('R1 sous un bloc de texte en saisie : entrée refusée et dite, bloc intact'), { ouvert: false, toast: 'Terminez votre bloc de texte…', texte: 'preuve' }, r, !r.ouvert && /Terminez votre bloc de texte/.test(r.toast) && r.texte === 'preuve')
      // ——— P0 : l'écran OUVERT n'est pas persisté comme tel — rechargé, il est fermé (le guide, lui, reste) ———
      await p.evaluate(() => window.__encre.texteOps.annuler())
      await entrer(p)
      const avantRe = await lire(p)
      await dodo(1200) // la file débouncée (800 ms) a écrit
      await p.reload({ waitUntil: 'load' })
      await p.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(600)
      const apresRe = await p.evaluate(() => {
        const e = document.getElementById('gd-entete')?.getBoundingClientRect()
        return { ouvert: document.getElementById('guides').classList.contains('ouvert'), entete: e !== undefined && e.width > 0, mode: window.__encre.guides().etat.mode, instantane: window.__encre.guides().instantane }
      })
      j.cas(t('P0 écran ouvert puis rechargement : fermé au retour, en-tête absent, guide gardé'), { ouvert: false, entete: false, mode: avantRe.etat.mode }, { avant: avantRe.panneau, ...apresRe },
        avantRe.panneau && !apresRe.ouvert && !apresRe.entete && apresRe.mode === avantRe.etat.mode && apresRe.instantane === false)
    }
    if (s.erreurs.length > 0) j.cas(t('console : aucune exception de page'), 0, s.erreurs.slice(0, 3), false)
  } finally {
    await s.fermer()
  }
}

/**
 * ASS1 (garde des Guides, majeur 1) — le scénario EXACT, dans une session NEUVE
 * (`dernierMode` = « aucun », comme après un rechargement) : Perspective à un
 * point de fuite, assistance allumée sur le calque ; entrer, éteindre « Dessin
 * assisté », supprimer le point (Options), Annuler → l'assistance est RALLUMÉE,
 * le point revenu, et aucun toast « Aucun guide à suivre » n'a été dit.
 */
async function sceneAssistance(j) {
  const s = await ouvrir({ base: BASE, query: '', w: 1280, h: 800 })
  const p = s.page
  try {
    await dodo(400)
    const pre = await p.evaluate(() => {
      const E = window.__encre
      E.guidesOps.mode('perspective', { x: 0, y: 0 })
      E.guidesOps.pfPoser(300, -150)
      const id = E.stack.activeId
      E.layerHooks.onAssist(id)
      return { id, ass: E.stack.active.assisted === true, dernier: E.guides().assist.dernierMode, contraint: E.guides().assist.contraint }
    })
    await entrer(p)
    // Les toasts dits à partir d'ici, tous (un seul `#toast`, réécrit).
    await p.evaluate(() => {
      window.__toasts = []
      new MutationObserver(() => window.__toasts.push(document.getElementById('toast').textContent)).observe(document.getElementById('toast'), { childList: true, characterData: true, subtree: true })
    })
    const off = await p.evaluate(() => { const e = document.getElementById('gd-assist'); if (!e || e.getClientRects().length === 0) return false; e.click(); return true })
    await dodo(80)
    await cliquer(p, '#gd-options-btn')
    const ret = await cliquer(p, '#gd-pf-retirer')
    await dodo(80)
    const pendant = await p.evaluate(() => ({ ass: window.__encre.stack.active.assisted === true, pf: window.__encre.guides().pf.length }))
    const okA = await cliquer(p, '#gd-annuler')
    await dodo(200)
    const r = await p.evaluate(() => ({ ass: window.__encre.stack.active.assisted === true, pf: window.__encre.guides().pf.length, mode: window.__encre.guides().etat.mode, toasts: window.__toasts.filter((x) => x !== '') }))
    j.cas('[ASS1] dernierMode « aucun », perspective 1 point + assistance ; éteindre, retirer le point, Annuler → assistance RALLUMÉE, point revenu, un seul toast vrai',
      { ass: true, pf: 1, toasts: ['Guide rétabli tel qu’à l’ouverture'] }, { pre, off, retire: ret, pendant, annuler: okA, ...r },
      pre.ass && pre.dernier === 'aucun' && off && ret && !pendant.ass && pendant.pf === 0 && okA && r.ass && r.pf === 1 && r.mode === 'perspective' &&
        !r.toasts.some((x) => /Aucun guide à suivre/.test(x)) && r.toasts.some((x) => /Guide rétabli/.test(x)))
    if (s.erreurs.length > 0) j.cas('[ASS1] console : aucune exception de page', 0, s.erreurs.slice(0, 3), false)
  } finally {
    await s.fermer()
  }
}

/**
 * GAL1 (garde, mineur 5) — une BASCULE DE DOCUMENT (Galerie) sous l'écran ouvert :
 * `appliquerBase` relit les guides AVANT la pile de calques du document qui
 * arrive. Doc B (assistance éteinte) à l'écran, bascule vers A (assistance
 * allumée), Annuler → l'assistance de A reste allumée : l'instantané repris au
 * chargement ne porte plus de calque (il visait celui de B, même id).
 */
async function sceneGalerie(j) {
  const s = await ouvrir({ base: BASE, query: '', w: 1280, h: 800 })
  const p = s.page
  try {
    await p.waitForFunction(() => window.__encre?.galerie?.().indexVivant === true, null, { timeout: 20000 })
    await p.evaluate(() => {
      const E = window.__encre
      E.guidesOps.mode('grille', { x: 0, y: 0 })
      E.layerHooks.onAssist(E.stack.activeId)
    })
    await dodo(1200)
    const idA = await p.evaluate(() => window.__encre.galerie().courant)
    await p.evaluate(async (a) => { await window.__encre.galerieOps.dupliquer(a) }, idA)
    await dodo(800)
    const idB = await p.evaluate((a) => window.__encre.galerie().docs.map((x) => x.id).find((x) => x !== a), idA)
    await p.evaluate(async (b) => { await window.__encre.galerieOps.ouvrir(b) }, idB)
    await dodo(800)
    await p.evaluate(() => { const E = window.__encre; if (E.stack.active.assisted === true) E.layerHooks.onAssist(E.stack.activeId) })
    await dodo(1200)
    await entrer(p)
    await p.evaluate(async (a) => { await window.__encre.galerieOps.ouvrir(a) }, idA)
    await dodo(1000)
    const sous = await p.evaluate(() => ({ ouvert: document.getElementById('guides').classList.contains('ouvert'), ass: window.__encre.stack.active.assisted === true }))
    if (!sous.ouvert) {
      j.nonJoue('[GAL1] bascule de document sous l’écran', 'la bascule a refermé l’écran : aucun instantané à reprendre')
      return
    }
    await cliquer(p, '#gd-annuler')
    await dodo(200)
    const apres = await p.evaluate(() => window.__encre.stack.active.assisted === true)
    j.cas('[GAL1] bascule de document (Galerie) sous l’écran, Annuler : l’assistance du document arrivé reste allumée', { sous: true, apres: true }, { idA, idB, sous, apres }, sous.ass && apres)
    if (s.erreurs.length > 0) j.cas('[GAL1] console : aucune exception de page', 0, s.erreurs.slice(0, 3), false)
  } finally {
    await s.fermer()
  }
}

/**
 * COL1-COL4 (décision du lead : ⌘V sous l'écran) — rien ne se colle ni ne se
 * dépose tant que l'écran est ouvert, et ça se dit ; écran fermé, comme avant.
 * Les trois portes : ⌘V au clavier (headless : le presse-papiers SYSTÈME n'est
 * pas jouable, la touche l'est), l'événement `paste` (fabriqué, avec une image :
 * c'est la porte qu'emprunte aussi « Édition › Coller »), le dépôt d'un fichier
 * image sur la toile (`drop` fabriqué). Il n'existe pas de collage de traits
 * INTERNE : ⌘C copie vers un calque, aussitôt — rien d'autre à couvrir.
 */
async function sceneCollage(j) {
  const s = await ouvrir({ base: BASE, query: '', w: 1280, h: 800 })
  const p = s.page
  try {
    await dodo(400)
    const images = () => p.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted && x.forme === 'image').length)
    const toastTexte = () => p.evaluate(() => document.getElementById('toast')?.textContent ?? '')
    const raz = () => p.evaluate(() => { document.getElementById('toast').textContent = '' })
    // Une image PNG fabriquée, puis les deux événements qui la portent.
    await p.evaluate(async () => {
      const c = document.createElement('canvas')
      c.width = 64
      c.height = 48
      const g = c.getContext('2d')
      g.fillStyle = '#c0392b'
      g.fillRect(0, 0, 64, 48)
      const blob = await new Promise((r) => c.toBlob(r))
      const fichier = () => new File([blob], 'fixture.png', { type: 'image/png' })
      window.__coller = () => {
        const dt = new DataTransfer()
        dt.items.add(fichier())
        document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
      }
      window.__deposer = (x, y) => {
        const dt = new DataTransfer()
        dt.items.add(fichier())
        const cv = window.__encre.app.canvas
        cv.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y }))
        cv.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: x, clientY: y }))
      }
    })
    const i0 = await images()
    await entrer(p)
    // COL1 : ⌘V au clavier
    await raz()
    await p.keyboard.press('Meta+v')
    await dodo(400)
    const c1 = { toast: await toastTexte(), images: await images(), ouvert: await ouvert(p) }
    j.cas('[COL1] écran ouvert, ⌘V : rien de collé, refus dit (et pas « Rien à coller »)', { toast: 'Terminez les guides pour coller', images: i0, ouvert: true }, c1,
      /Terminez les guides pour coller/.test(c1.toast) && c1.images === i0 && c1.ouvert)
    // COL2 : l'événement `paste` avec une image
    await raz()
    await p.evaluate(() => window.__coller())
    await dodo(800)
    const c2 = { toast: await toastTexte(), images: await images(), ouvert: await ouvert(p) }
    j.cas('[COL2] écran ouvert, `paste` d’une image : rien d’inséré, refus dit, l’écran reste', { toast: 'Terminez les guides pour coller', images: i0, ouvert: true }, c2,
      /Terminez les guides pour coller/.test(c2.toast) && c2.images === i0 && c2.ouvert)
    // COL3 : le dépôt d'un fichier image sur la toile
    await raz()
    await p.evaluate(() => window.__deposer(640, 400))
    await dodo(800)
    const c3 = { toast: await toastTexte(), images: await images(), ouvert: await ouvert(p) }
    j.cas('[COL3] écran ouvert, image déposée sur la toile : rien d’inséré, refus dit, l’écran reste', { toast: 'Terminez les guides pour déposer un fichier', images: i0, ouvert: true }, c3,
      /Terminez les guides pour déposer un fichier/.test(c3.toast) && c3.images === i0 && c3.ouvert)
    await fermerEnGardant(p)
    // COL4 : écran FERMÉ — le même `paste` et le même dépôt insèrent, comme avant (la prémisse
    // « l'événement fabriqué atteint vraiment l'insertion »)
    await p.evaluate(() => window.__coller())
    await dodo(1500)
    const apresColler = await images()
    await p.keyboard.press('Escape')
    await dodo(200)
    await p.evaluate(() => window.__deposer(400, 300))
    await dodo(1500)
    const apresDeposer = await images()
    j.cas('[COL4] écran fermé : le même `paste` puis le même dépôt insèrent chacun une image', { colle: i0 + 1, depose: i0 + 2 }, { colle: apresColler, depose: apresDeposer },
      apresColler === i0 + 1 && apresDeposer === i0 + 2)
    if (s.erreurs.length > 0) j.cas('[COL] console : aucune exception de page', 0, s.erreurs.slice(0, 3), false)
  } finally {
    await s.fermer()
  }
}

await jouer('Écran Guides de dessin (étude UI 4 § 4.1)', async (j) => {
  if (BASE === '') throw new Error('ENCRE_URL manquant')
  await sceneCollage(j)
  await sceneAssistance(j)
  await sceneGalerie(j)
  await scene(j, 1280, 800, '[1280]', true)
  await scene(j, 820, 1180, '[820]', false)
  await scene(j, 390, 844, '[390]', false)
  await scene(j, 320, 568, '[320]', false)
})
