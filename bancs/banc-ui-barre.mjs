/**
 * BANC UI BARRE (P6) — la barre du haut dans l'ordre de Procreate, le HUD de vue
 * et la notification d'historique (`docs/ui-procreate/3-…` § 1, § 6, tableau
 * n°3, n°8, n°9, n°10 ; feuille de route § P6).
 *
 * Quatre promesses, chacune prouvée au RENDU (leçon n°83 : l'état se voit dans
 * le DOM rendu, jamais dans une classe qu'on croit posée) :
 *
 *  1. L'ORDRE. Les positions LUES (`getBoundingClientRect`) de la barre : à
 *     gauche d'abord Galerie · Actions · Ajustements · Sélection ·
 *     Transformation, puis le filet, puis les Repères, seule icône propre à
 *     Encre depuis la TB (Guides et Texte dans Actions, Ciseaux et Cutter dans
 *     la barre de Sélection — `banc:barre-haut`) ; à droite Brosse · (Doigt,
 *     masqué) · Gomme · Calques · Couleur. La barre ne déborde pas sur le
 *     « ••• ».
 *  2. RIEN DE PERDU. Chaque `id` de la barre existe encore, se voit, et c'est
 *     LUI que la souris touche en son centre (`elementFromPoint`) ; les outils
 *     s'atteignent par leur bouton (ciseaux, cutter, brosse, gomme, sélection,
 *     transformation) et les panneaux s'ouvrent (Actions, Ajustements, Repères,
 *     Guides, Texte, Calques, Couleur) ; les raccourcis e / b / s restent.
 *  3. LE HUD DE VUE. Absent au repos ; affiché pendant trois crans de molette,
 *     avec la valeur JUSTE (relue sur `camera.profondeur()`, jamais sur
 *     `camera.zoom` qui sature en profondeur) ; effacé ~1 s après la fin du
 *     geste ; l'angle d'une rotation R+glisser ; le zoom COMPOSÉ d'un étage
 *     profond en notation à exposant (« ×5,0·10¹⁰ », là où le zoom LOCAL de
 *     l'étage vaut ~11) ; un trait ne l'allume pas.
 *  4. LA NOTIFICATION D'HISTORIQUE. ⌘Z → « Annuler : Trait », ⇧⌘Z →
 *     « Rétablir : Trait », rafale → « Annuler ×3 : Trait », bouton de la
 *     sidebar et tap à deux doigts aussi ; pile vide → rien de nommé ; la
 *     pilule tombe ~1,2 s après le dernier pas. Et le toast en PILULE, à durée
 *     proportionnelle (un message de 33 caractères vit plus de 2,4 s).
 *
 * Contre-preuves (leçon n°95) : un bouton Actions déplacé en fin de bloc par
 * une feuille sabot DOIT faire tomber l'oracle d'ordre ; une pilule HUD forcée
 * visible au repos DOIT être vue ; l'oracle de libellé DOIT refuser
 * « Rétablir » après un ⌘Z.
 *
 * Rouge sur la base (b7daa30 : ordre Galerie · Repères · Guides · Texte ·
 * Actions…, aucun `#vue-hud`, aucune notification, toast fixe à 2,4 s), vert
 * avec le patch.
 *
 *   ENCRE_URL=http://127.0.0.1:5412 npm run banc:ui-barre
 */

import { reglerMainPreference } from './prefs-pilote.mjs'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, recharger } from './pilote.mjs'
import { choisirCoupe, ouvrirGuides, ouvrirPellicule, ouvrirReperes, ouvrirTexte } from './barre-pilote.mjs'

const W = 1320, H = 840
const QUERY = process.env.BANC_QUERY ?? '?seed=300'

const PROCREATE = ['btn-galerie', 'btn-actions', 'btn-ajust', 'btn-selection', 'btn-transform']
// TB : les Repères seuls (Guides/Texte → Actions, Ciseaux/Cutter → barre de Sélection).
const ENCRE = ['btn-reperes']
const DROITE = ['btn-brosse', 'btn-gomme', 'btn-calques', 'btn-couleur']
/** Tous les boutons de la barre haute, tels que la base les porte (aucun ne doit disparaître). */
const TOUS = [...PROCREATE, ...ENCRE, 'btn-masquer', 'btn-brosse', 'btn-doigt', 'btn-gomme', 'btn-calques', 'btn-couleur']

/** La barre telle qu'elle est RENDUE : chaque bouton visible, son centre, et les filets de la zone gauche. */
const releveBarre = (page) => page.evaluate(() => {
  const bar = document.getElementById('topbar')
  const vus = [...bar.querySelectorAll('button')]
    .map((b) => ({ id: b.id, r: b.getBoundingClientRect() }))
    .filter((o) => o.r.width > 0 && o.r.height > 0)
    .map((o) => ({ id: o.id, x: Math.round(o.r.left + o.r.width / 2), gauche: Math.round(o.r.left), droite: Math.round(o.r.right) }))
    .sort((a, b) => a.x - b.x)
  const seps = [...bar.querySelectorAll('.zone.gauche .sep')].map((s) => Math.round(s.getBoundingClientRect().left))
  const m = document.getElementById('btn-masquer').getBoundingClientRect()
  const zg = bar.querySelector('.zone.gauche').getBoundingClientRect()
  return { vus, seps, masquerG: Math.round(m.left), zoneGaucheD: Math.round(zg.right) }
})

/** L'ordre des ids donnés, lu sur les positions (`null` si l'un n'est pas rendu). */
const ordreLu = (rel, ids) => {
  const xs = ids.map((id) => rel.vus.find((v) => v.id === id)?.x ?? null)
  if (xs.some((x) => x === null)) return null
  return xs
}
const croissant = (xs) => xs !== null && xs.every((x, i) => i === 0 || x > xs[i - 1])

/** Le HUD RÉELLEMENT montré, et son texte. `null` : l'élément n'existe pas. */
const hud = (page) => page.evaluate(() => {
  const e = document.getElementById('vue-hud')
  if (e === null) return null
  const r = e.getBoundingClientRect()
  return { vu: !e.hidden && r.width > 0 && r.height > 0, texte: e.textContent ?? '', top: Math.round(r.top) }
})

/**
 * LE DÉLAI DE L'ÉCRITURE FINALE, mesuré DANS la page (garde P6). L'écriture du
 * texte est BRIDÉE (80 ms) : la valeur finale d'un geste arrive après le
 * dernier changement de la pose, et ce délai doit rester court (≤ 200 ms :
 * 80 ms de bride plus quelques frames). Le banc ne sonde plus lui-même — sous
 * charge, ses propres allers-retours faisaient la mesure (un relevé deux frames
 * après le geste lisait « 16° » pour 20°, une exécution sur trois).
 *
 * `armerDelai` pose, AVANT le geste, une boucle rAF qui horodate le dernier
 * changement de pose (angle ou log₂ du zoom total) et un observateur qui
 * horodate la dernière écriture NON VIDE du texte. `releverDelai` laisse le
 * geste se poser `attenteMs`, arrête les deux et rend `{ texte, delaiMs }` —
 * `texte` étant la dernière valeur écrite, celle que la pilule montre.
 */
const armerDelai = (page) => page.evaluate(() => {
  const E = window.__encre
  const e = document.getElementById('vue-hud')
  const s = { chg: null, ecr: null, texte: null, actif: true, obs: null }
  window.__delaiHud = s
  let a = E.camera.angle
  let l = E.camera.profondeur().log2
  const f = () => {
    const a2 = E.camera.angle
    const l2 = E.camera.profondeur().log2
    if (a2 !== a || l2 !== l) s.chg = performance.now()
    a = a2
    l = l2
    if (s.actif) requestAnimationFrame(f)
  }
  requestAnimationFrame(f)
  if (e !== null) {
    s.obs = new MutationObserver(() => {
      if (e.textContent) {
        s.ecr = performance.now()
        s.texte = e.textContent
      }
    })
    s.obs.observe(e, { childList: true })
  }
})
async function releverDelai(page, attenteMs = 400) {
  await page.waitForTimeout(attenteMs)
  return page.evaluate(() => {
    const s = window.__delaiHud
    s.actif = false
    s.obs?.disconnect()
    return { texte: s.texte, delaiMs: s.ecr === null || s.chg === null ? null : Math.round(s.ecr - s.chg) }
  })
}

/** Le toast RÉELLEMENT montré (classe ET opacité rendue), son texte et sa forme. */
const toast = (page) => page.evaluate(() => {
  const t = document.getElementById('toast')
  const cs = getComputedStyle(t)
  const r = t.getBoundingClientRect()
  return {
    vu: t.classList.contains('visible') && Number(cs.opacity) > 0.99,
    texte: t.textContent ?? '',
    h: Math.round(r.height),
    rayon: parseFloat(cs.borderTopLeftRadius),
  }
})

/** Le zoom qu'un texte de HUD affirme, relu en nombre (`NaN` s'il ne se lit pas). */
function zoomDuTexte(t) {
  const sup = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9 }
  const z = t.split(' · ')[0]
  let m = z.match(/^([\d\s ]+(?:,\d+)?) %$/)
  if (m) return Number(m[1].replace(/[\s ]/g, '').replace(',', '.')) / 100
  m = z.match(/^×([\d\s ]+)$/)
  if (m) return Number(m[1].replace(/[\s ]/g, ''))
  m = z.match(/^×(\d+,\d)·10(⁻?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/)
  if (m) {
    let n = 0
    for (const c of m[3]) n = n * 10 + sup[c]
    return Number(m[1].replace(',', '.')) * 10 ** (m[2] ? -n : n)
  }
  return NaN
}

/** Log₂ du zoom TOTAL, lu sur la seule arithmétique de profondeur du moteur. */
const log2Total = (page) => page.evaluate(() => window.__encre.camera.profondeur().log2)

const attendre = (page, ms) => page.waitForTimeout(ms)

/** Attend que la caméra ait convergé (lissage de molette fini), 3 s au plus. */
async function converger(page) {
  for (let i = 0; i < 60; i++) {
    const ok = await page.evaluate(() => window.__encre.camera.auRepos)
    if (ok) return true
    await attendre(page, 50)
  }
  return false
}

/** Un trait au stylet, sur la toile, loin de la barre. */
async function trait(page, cdp, y) {
  await geste(cdp, segment(420, y, 900, y + 20, 30, 0.5))
  await frame(page, 3)
}

await jouer('BANC UI BARRE — ordre de Procreate, HUD de vue, notification d’historique', async (j) => {
  /* ══ 1 + 2. L'ORDRE, ET RIEN DE PERDU ══ */
  {
    const { page, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await attendre(page, 400)
      const rel = await releveBarre(page)
      const cinq = rel.vus.slice(0, 5).map((v) => v.id)
      j.cas('1a · les CINQ premiers boutons de la barre, de gauche à droite, sont ceux de Procreate dans son ordre',
        PROCREATE.join(' · '), cinq.join(' · '), cinq.join() === PROCREATE.join())
      const xT = rel.vus.find((v) => v.id === 'btn-transform')?.x ?? null
      const xR = rel.vus.find((v) => v.id === 'btn-reperes')?.x ?? null
      const sep0 = rel.seps.length > 0 ? rel.seps[0] : null
      j.cas('1b · le filet de la zone gauche passe ENTRE Transformation et le bloc Encre',
        'x(Transformation) < x(filet) < x(Repères)', { transform: xT, filet: sep0, reperes: xR, filets: rel.seps.length },
        xT !== null && sep0 !== null && xR !== null && xT < sep0 && sep0 < xR && rel.seps.length === 1)
      const encre = ordreLu(rel, ENCRE)
      j.cas('1c · le bloc propre à Encre suit — les Repères seuls depuis la TB —, avant le « ••• »',
        'croissant, dernier < x(•••)', { x: encre, masquer: rel.masquerG },
        croissant(encre) && encre[0] > sep0 && encre[encre.length - 1] < rel.masquerG)
      const droite = ordreLu(rel, DROITE)
      const doigt = await page.evaluate(() => { const d = document.getElementById('btn-doigt'); return d === null ? 'absent' : d.hidden ? 'masqué' : 'visible' })
      j.cas('1d · à droite : Brosse · Gomme · Calques · Couleur (Doigt masqué, toujours dans le DOM)',
        'croissant après le « ••• », doigt masqué', { x: droite, masquer: rel.masquerG, doigt },
        croissant(droite) && droite[0] > rel.masquerG && doigt === 'masqué')
      j.cas('1e · la zone gauche ne mord pas sur le « ••• » (même nombre de boutons, même largeur)',
        'bord droit zone gauche < bord gauche du « ••• »', { zoneGauche: rel.zoneGaucheD, masquer: rel.masquerG },
        rel.zoneGaucheD < rel.masquerG)

      // 2a — chaque id existe, se voit, et c'est lui que la souris touche.
      const touche = await page.evaluate((ids) => ids.map((id) => {
        const b = document.getElementById(id)
        if (b === null) return { id, etat: 'ABSENT' }
        if (b.hidden) return { id, etat: 'masqué' }
        const r = b.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) return { id, etat: 'NON RENDU' }
        const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return { id, etat: e !== null && (e === b || b.contains(e)) ? 'touchable' : `COUVERT par ${e?.id || e?.tagName}` }
      }), TOUS)
      const mauvais = touche.filter((t) => !(t.etat === 'touchable' || (t.id === 'btn-doigt' && t.etat === 'masqué')))
      j.cas(`2a · les ${TOUS.length} boutons de la barre existent, et chacun est TOUCHÉ en son centre (Doigt : masqué, P0)`,
        '0 absent, 0 couvert', mauvais.length === 0 ? `${touche.length} vérifiés` : mauvais, mauvais.length === 0)

      // 2b — les outils, par leur bouton (le vrai chemin, `pointerdown`).
      const outil = () => page.evaluate(() => ({ tool: window.__encre.tools.tool, barre: window.__encre.tools.selBarre }))
      const classe = (id) => page.evaluate((i) => document.getElementById(i).classList.contains('actif'), id)
      const vus = {}
      // TB : Ciseaux et Cutter par leurs onglets de la barre de Sélection.
      await choisirCoupe(page, '#btn-ciseaux'); await frame(page, 2)
      vus.ciseaux = { ...(await outil()), actif: await classe('btn-ciseaux') }
      await choisirCoupe(page, '#btn-cutter'); await frame(page, 2)
      vus.cutter = { ...(await outil()), actif: await classe('btn-cutter') }
      await page.click('#btn-gomme'); await frame(page, 2)
      vus.gomme = (await outil()).tool
      await page.click('#btn-brosse'); await frame(page, 2)
      vus.brosse = await page.evaluate(() => window.__encre.tools.isBrush())
      await page.click('#btn-selection'); await frame(page, 2)
      vus.selection = await outil()
      await page.click('#btn-transform'); await frame(page, 2)
      vus.transform = await outil()
      await page.click('#btn-brosse'); await frame(page, 2)
      j.cas('2b · chaque OUTIL s’atteint par son bouton (ciseaux, cutter, gomme, brosse, sélection, transformation)',
        'scissors·cut (allumés) · eraser · brosse · lasso/selection · lasso/transform', vus,
        vus.ciseaux.tool === 'scissors' && vus.ciseaux.actif && vus.cutter.tool === 'cut' && vus.cutter.actif &&
        vus.gomme === 'eraser' && vus.brosse === true && vus.selection.tool === 'lasso' && vus.selection.barre === 'selection' &&
        vus.transform.tool === 'lasso' && vus.transform.barre === 'transform')

      // 2c — les panneaux s'ouvrent par leur bouton, et se referment.
      // TB : Guides et Texte par leurs portes d'Actions (une fonction, pas un id).
      // TP1 : le panneau Repères par la pellicule et son ⚙ (barre-pilote.mjs).
      // TP2 : sans repère, la gestion des Repères EST la pellicule (le menu
      // d'une carte n'a rien à gérer) — c'est elle que l'icône doit ouvrir.
      const idRep = await page.evaluate(() => (document.getElementById('reperes') !== null ? 'reperes' : 'pellicule'))
      const PANNEAUX = [['btn-actions', 'actions'], ['btn-ajust', 'ajust'], [idRep === 'pellicule' ? ouvrirPellicule : ouvrirReperes, idRep], [ouvrirGuides, 'guides'],
        [ouvrirTexte, 'texte'], ['btn-calques', 'calques'], ['btn-couleur', 'palette']]
      const ouverts = {}
      for (const [b, p] of PANNEAUX) {
        if (typeof b === 'function') await b(page)
        else await page.click(`#${b}`)
        await attendre(page, 150)
        ouverts[p] = await page.evaluate((i) => {
          const e = document.getElementById(i)
          return e !== null && e.classList.contains('ouvert') && e.getBoundingClientRect().width > 0
        }, p)
        await page.keyboard.press('Escape')
        await attendre(page, 120)
        if (typeof b !== 'function' && await page.evaluate((i) => document.getElementById(i)?.classList.contains('ouvert') === true, p)) {
          await page.click(`#${b}`)
          await attendre(page, 120)
        }
      }
      j.cas('2c · chaque PANNEAU s’ouvre par son bouton (Actions, Ajustements, Repères, Guides, Texte, Calques, Couleur)',
        'les 7 ouverts', ouverts, Object.values(ouverts).every(Boolean))

      // 2e — chaque panneau de la zone gauche s'ouvre SOUS son bouton, dans les
      // deux mains (le miroir gaucher range les deux blocs contre le bord droit).
      // TB : Guides et Texte s'ouvrent depuis Actions — ils se posent SOUS sa clé.
      // TP1 : le panneau Repères s'ouvre par ⚙ de la pellicule — c'est au droit
      // de ⚙ qu'il doit se poser (au droit de l'icône sur la base).
      // TP2 : la gestion est le menu d'une carte, posé au droit de SA carte
      // (celle qui porte `aria-expanded`) — il lui faut un repère à gérer.
      const tp2 = await page.evaluate(() => document.getElementById('pel-menu') !== null)
      if (tp2) await page.evaluate(() => { if (window.__encre.reperes().reperes.length === 0) window.__encre.reperesOps.ajouter('Repère') })
      const ancreRep = tp2 ? '#pel-defile [aria-expanded="true"]' : await page.evaluate(() => (document.getElementById('pel-gerer') !== null ? 'pel-gerer' : 'btn-reperes'))
      // L'écran des Guides (étude UI 4 § 4.1) ne se pose plus sous Actions : panneau
      // fixe en bas, en-tête à la place de la barre (banc:guides-ecran le mesure).
      const ANCRES = [['btn-actions', 'actions'], ['btn-ajust', 'ajust'], [ancreRep, tp2 ? 'pel-menu' : 'reperes', ouvrirReperes], ['btn-actions', 'texte', ouvrirTexte]]
      const ancrage = async () => {
        const out = {}
        for (const [b, p, porte] of ANCRES) {
          if (porte !== undefined) await porte(page)
          else await page.click(`#${b}`)
          await attendre(page, 150)
          out[p] = await page.evaluate(([bi, pi]) => {
            const rb = (document.getElementById(bi) ?? document.querySelector(bi)).getBoundingClientRect()
            const rp = document.getElementById(pi).getBoundingClientRect()
            const x = rb.left + rb.width / 2
            return { x: Math.round(x), panneau: [Math.round(rp.left), Math.round(rp.right)], dessous: rp.width > 0 && x >= rp.left + 8 && x <= rp.right - 8 }
          }, [b, p])
          await page.keyboard.press('Escape')
          await attendre(page, 120)
          // TP2 : Échap n'a fermé que le menu — un second, la pellicule.
          if (p === 'pel-menu' && await page.evaluate(() => document.getElementById('pellicule')?.classList.contains('ouvert') === true)) {
            await page.keyboard.press('Escape')
            await attendre(page, 120)
          }
          if (porte === undefined && await page.evaluate((i) => document.getElementById(i)?.classList.contains('ouvert') === true, p)) {
            await page.click(`#${b}`)
            await attendre(page, 120)
          }
        }
        return out
      }
      const droitier = await ancrage()
      j.cas('2e · main droite : Actions, Ajustements s’ouvrent SOUS leur bouton, Repères au droit de son bouton (⚙ de la pellicule depuis TP1) ; Texte sous Actions',
        'x du bouton dans le panneau (±8 px)', droitier, Object.values(droitier).every((o) => o.dessous))
      const main = async (m) => {
        await page.click('#btn-actions')
        await attendre(page, 150)
        await page.click('#hub-tab-prefs')
        await attendre(page, 150)
        await reglerMainPreference(page, m)
        await attendre(page, 150)
        await page.keyboard.press('Escape')
        await attendre(page, 150)
        if (await page.evaluate(() => document.getElementById('actions')?.classList.contains('ouvert') === true)) {
          await page.click('#btn-actions')
          await attendre(page, 150)
        }
        return page.evaluate(() => document.documentElement.dataset.main)
      }
      const modeG = await main('gauche')
      const gaucher = await ancrage()
      const modeD = await main('droite')
      j.cas('2f · main gauche (miroir) : les mêmes quatre panneaux s’ouvrent SOUS leur bouton',
        'mode gauche, x du bouton dans le panneau (±8 px)', { mode: modeG, ...gaucher, retour: modeD },
        modeG === 'gauche' && Object.values(gaucher).every((o) => o.dessous) && modeD === 'droite')

      // 2d — les raccourcis n'ont pas bougé.
      await page.mouse.move(660, 500)
      await page.keyboard.press('e'); await frame(page, 2)
      const kE = (await outil()).tool
      await page.keyboard.press('b'); await frame(page, 2)
      const kB = await page.evaluate(() => window.__encre.tools.isBrush())
      await page.keyboard.press('s'); await frame(page, 2)
      const kS = await outil()
      await page.keyboard.press('b'); await frame(page, 2)
      j.cas('2d · les raccourcis e / b / s mènent toujours aux mêmes outils',
        'eraser · brosse · lasso/selection', { e: kE, b: kB, s: kS },
        kE === 'eraser' && kB === true && kS.tool === 'lasso' && kS.barre === 'selection')

      // CONTRE-PREUVE — l'oracle d'ordre doit VOIR un bouton déplacé.
      await page.evaluate(() => {
        const z = document.querySelector('#topbar .zone.gauche')
        z.appendChild(document.getElementById('btn-actions'))
      })
      await frame(page, 2)
      const sabot = await releveBarre(page)
      const cinqS = sabot.vus.slice(0, 5).map((v) => v.id)
      j.cas('contre-preuve · Actions déplacé en fin de bloc : l’oracle d’ordre le voit',
        'les cinq premiers ≠ Procreate', cinqS.join(' · '), cinqS.join() === PROCREATE.join(), { contrePreuve: true })
      j.cas('1-2 · aucune erreur de page', 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ 3. LE HUD DE VUE ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    try {
      await attendre(page, 1500)
      const repos = await hud(page)
      j.cas('3a · au repos (démarrage compris), aucun HUD de vue', 'élément présent, masqué', repos,
        repos !== null && repos.vu === false)

      // 3b — trois crans de molette sur la toile.
      for (let i = 0; i < 3; i++) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 660, y: 500, deltaX: 0, deltaY: -120 })
      await frame(page, 3)
      const pendant = await hud(page)
      j.cas('3b · pendant le zoom à la molette, la pilule est montrée, en haut au centre',
        'vue, top ≤ 16 px, un zoom lisible', pendant,
        pendant !== null && pendant.vu && pendant.top <= 16 && Number.isFinite(zoomDuTexte(pendant.texte)))

      // 3c — la valeur, une fois le lissage convergé (la pilule est encore là).
      const conv = await converger(page)
      const apres = await hud(page)
      const l2 = await log2Total(page)
      const vrai = 2 ** l2
      const lu = apres === null ? NaN : zoomDuTexte(apres.texte)
      j.cas('3c · la valeur affichée est le zoom de la caméra (à l’arrondi d’affichage près)',
        `≈ ×${vrai.toFixed(3)} (±1 %), en %`, { converge: conv, texte: apres?.texte, lu },
        apres !== null && apres.vu && /%$/.test(apres.texte) && Math.abs(lu / vrai - 1) < 0.01)

      // 3d — effacée ~1 s après la fin du geste.
      const t0 = Date.now()
      let efface = null
      while (Date.now() - t0 < 4000) {
        const h = await hud(page)
        if (h !== null && !h.vu) { efface = Date.now() - t0; break }
        await attendre(page, 50)
      }
      const vide = await hud(page)
      j.cas('3d · la pilule s’efface d’elle-même après la fin du geste (et son texte avec)',
        'effacée en < 2,5 s après convergence, texte vide', { efface_ms: efface, texte: vide?.texte },
        efface !== null && efface < 2500 && vide?.texte === '')

      // 3e — rotation au clavier-souris (R tenu + glisser), 20°.
      await armerDelai(page)
      await page.keyboard.down('r')
      const pts = [[660, 420], [700, 420], [760, 420]]
      for (let a = 0; a <= 20; a += 2) pts.push([660 + 100 * Math.cos(a * Math.PI / 180), 420 + 100 * Math.sin(a * Math.PI / 180)])
      await geste(cdp, pts, { type: 'mouse' })
      await page.keyboard.up('r')
      const rot = await releverDelai(page)
      const deg = await page.evaluate(() => Math.round(window.__encre.camera.angle * 180 / Math.PI))
      j.cas('3e · pendant une rotation, la pilule dit l’angle — la valeur FINALE, écrite ≤ 200 ms après le dernier changement',
        `« … · ${deg}° », délai ≤ 200 ms (mesuré dans la page)`, rot,
        rot.texte !== null && rot.texte.endsWith(` · ${deg}°`) && deg !== 0 && rot.delaiMs !== null && rot.delaiMs <= 200)
      await attendre(page, 1600)
      const rotApres = await hud(page)
      j.cas('3f · …et s’efface après la rotation', 'masquée', rotApres, rotApres !== null && !rotApres.vu)

      // 3g — le zoom COMPOSÉ d'un étage profond, en notation à exposant.
      await armerDelai(page)
      await page.evaluate(() => { const c = window.__encre.camera; c.zoomAtDirect(660, 420, 5e10 / c.tzoom) })
      const hp = await releverDelai(page)
      const prof = await page.evaluate(() => window.__encre.camera.profondeur())
      const vraiP = 10 ** (prof.log2 * Math.log10(2))
      const luP = hp.texte === null ? NaN : zoomDuTexte(hp.texte)
      j.cas('3g · à un étage PROFOND, la pilule dit le zoom TOTAL en exposant (pas le zoom local de l’étage), écrit ≤ 200 ms après',
        `étage ≥ 1, « ×5,0·10¹⁰ » (±6 %), délai ≤ 200 ms — le local vaut ×${prof.zoomLocal.toFixed(1)}`, { etage: prof.etage, ...hp, lu: luP },
        prof.etage >= 1 && hp.texte !== null && /·10[⁰¹²³⁴⁵⁶⁷⁸⁹]+/.test(hp.texte) && Math.abs(luP / vraiP - 1) < 0.06 &&
          hp.delaiMs !== null && hp.delaiMs <= 200)
      // Retour à la racine, sans laisser d'angle (⇧R, le vrai chemin).
      await page.evaluate(() => { const c = window.__encre.camera; c.zoomAtDirect(660, 420, 1 / c.tzoom) })
      await page.keyboard.press('Shift+R')
      await attendre(page, 2200)

      // 3h — un trait n'allume pas la pilule (la vue est gelée pendant un trait).
      await trait(page, cdp, 600)
      const apresTrait = await hud(page)
      j.cas('3h · un trait ne montre pas le HUD', 'masqué', apresTrait, apresTrait !== null && !apresTrait.vu)

      // 3j — LE REJEU (mode modal) ÉTEINT LA PILULE (garde P6). Le ticker du
      // mode sort avant `tickVueHud` : une pilule allumée au lancement restait
      // FIGÉE sur le zoom d'avant (mesuré « 183 % » pendant > 4 s). Zoom, rejeu
      // lancé 150 ms après, relevés dans la page, puis Échap arrête le rejeu.
      await attendre(page, 1500)
      for (let i = 0; i < 3; i++) await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 660, y: 500, deltaX: 0, deltaY: -120 })
      await attendre(page, 150)
      const avantRejeu = await hud(page)
      // Relevés DANS la page, un par frame (garde P6) : une fenêtre fixe côté
      // banc, avec deux allers-retours par relevé, n'en récoltait parfois que 3
      // sous charge. Ici la boucle rAF lance le rejeu, puis relève à chaque
      // frame, dès 300 ms et tant que le mode est ACTIF, si la pilule se voit ;
      // elle s'arrête à 30 relevés actifs, à la fin du rejeu, ou à 6 s.
      const rj = await page.evaluate(() => new Promise((fin) => {
        const E = window.__encre
        const e = document.getElementById('vue-hud')
        const t0 = performance.now()
        const dem = E.rejouer(4, false)
        const r = { demarre: dem?.ok ?? null, refus: dem?.refus ?? null, actifs: 0, vus: [], ms: 0 }
        const f = () => {
          const t = performance.now() - t0
          const p = E.rejeuProgres()
          const actif = p !== null && p.actif === true
          if (t >= 300 && actif) {
            r.actifs++
            if (e !== null && !e.hidden && e.getBoundingClientRect().width > 0) r.vus.push(`${Math.round(t)} ms « ${e.textContent} »`)
          }
          r.ms = Math.round(t)
          if (r.actifs >= 30 || (t >= 300 && !actif) || t >= 6000) fin(r)
          else requestAnimationFrame(f)
        }
        requestAnimationFrame(f)
      }))
      await page.keyboard.press('Escape')
      for (let k = 0; k < 50; k++) {
        const p = await page.evaluate(() => window.__encre.rejeuProgres())
        if (p === null || p.actif === false) break
        await attendre(page, 100)
      }
      j.cas('3j · un REJEU lancé 150 ms après un zoom éteint la pilule, qui ne reste pas figée',
        'prémisse : pilule vue, rejeu démarré · puis ≥ 5 frames actives relevées dans la page, 0 pilule vue',
        { avant: avantRejeu, ...rj, vus: rj.vus.slice(0, 5) },
        avantRejeu !== null && avantRejeu.vu && rj.demarre === true && rj.actifs >= 5 && rj.vus.length === 0)
      await attendre(page, 1600)

      // 3i — LES ÉCRITURES DU TEXTE SONT BRIDÉES (garde P6) : un pincement de
      // ~160 frames. Compté par un MutationObserver (une écriture de
      // `textContent` = un enregistrement `childList`), à côté du nombre de
      // frames où le zoom a réellement bougé — la prémisse que le geste a duré.
      await attendre(page, 1500)
      const armerCompte = () => page.evaluate(() => {
        // Pas de HUD (la base) : un nœud SUBSTITUT est observé, pour que la
        // contre-preuve garde sa cible ; le cas 3i, lui, tombe sur `hFin === null`.
        const e = document.getElementById('vue-hud') ?? (window.__hudSubstitut ??= document.body.appendChild(document.createElement('div')))
        window.__hudEcritures = 0
        window.__hudDernier = null
        window.__hudObs = new MutationObserver((l) => {
          for (const m of l) if (m.type === 'childList') window.__hudEcritures++
          if (e.textContent) window.__hudDernier = e.textContent
        })
        window.__hudObs.observe(e, { childList: true })
        window.__framesZoom = 0
        window.__hudCompte = true
        let z = window.__encre.camera.zoom
        const f = () => {
          const z2 = window.__encre.camera.zoom
          if (z2 !== z) window.__framesZoom++
          z = z2
          if (window.__hudCompte) requestAnimationFrame(f)
        }
        requestAnimationFrame(f)
      })
      const releverCompte = () => page.evaluate(() => {
        window.__hudCompte = false
        window.__hudObs.disconnect()
        return { ecritures: window.__hudEcritures, frames: window.__framesZoom, dernier: window.__hudDernier }
      })
      await armerCompte()
      const tP = Date.now()
      // Un pincement RAPIDE (±6 % par événement, un aller puis un retour) : le
      // chiffre affiché change à CHAQUE frame, comme sous deux doigts réels —
      // sinon un geste lent ne ferait changer le texte qu'une douzaine de fois
      // par seconde et l'oracle ne distinguerait pas « bridé » de « non bridé »
      // (mesuré : 172 écritures pour 733 frames sur le patch non bridé, avec
      // des crans de 0,6 %).
      for (let i = 0; i < 160; i++) {
        // `ctrl` : la forme que Chrome donne au PINCEMENT d'un trackpad (nav.ts).
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 660, y: 500, deltaX: 0, deltaY: i < 80 ? -40 : 40, modifiers: 2 })
        await attendre(page, 12)
      }
      await converger(page)
      await attendre(page, 250)
      const compte = await releverCompte()
      const dureeP = Date.now() - tP
      const borne = Math.ceil(dureeP / 80) + 2
      // LA DERNIÈRE ÉCRITURE NON VIDE, relevée par l'observateur : sous charge, le
      // banc peut lire la pilule après son extinction (1 s après le dernier
      // changement) — mesuré une fois sur trois à ~17 s de geste. C'est l'écriture
      // finale qu'on veut juger, pas l'instant où le banc arrive à la lire.
      const hFin = compte.dernier === null ? null : { texte: compte.dernier }
      const vraiFin = 2 ** (await log2Total(page))
      const luFin = hFin === null ? NaN : zoomDuTexte(hFin.texte)
      j.cas('3i · pincement long : le texte s’écrit au plus toutes les 80 ms, et la valeur FINALE est écrite',
        `≥ 100 frames de zoom · écritures ≤ ${borne} (durée ${dureeP} ms / 80 + 2) · texte final ≈ ×${vraiFin.toFixed(3)} (±1 %)`,
        { ...compte, borne, texte: hFin?.texte, lu: luFin },
        hFin !== null && compte.frames >= 100 && compte.ecritures <= borne && compte.ecritures >= 2 && Math.abs(luFin / vraiFin - 1) < 0.01)

      // CONTRE-PREUVE — l'oracle de débit doit VOIR une écriture par frame.
      await armerCompte()
      const tS = Date.now()
      await page.evaluate(() => new Promise((r) => {
        const e = document.getElementById('vue-hud') ?? window.__hudSubstitut
        let i = 0
        const f = () => { e.textContent = `sabot ${i}`; if (++i < 60) requestAnimationFrame(f); else r() }
        requestAnimationFrame(f)
      }))
      const compteS = await releverCompte()
      const borneS = Math.ceil((Date.now() - tS) / 80) + 2
      j.cas('contre-preuve · une écriture PAR FRAME (60 frames) est vue par l’oracle de débit',
        `écritures ≤ ${borneS}`, compteS, compteS.ecritures <= borneS, { contrePreuve: true })
      await page.evaluate(() => { const e = document.getElementById('vue-hud'); if (e) e.textContent = '' })

      // CONTRE-PREUVE — l'oracle « masqué au repos » doit VOIR une pilule forcée.
      await page.evaluate(() => { const e = document.getElementById('vue-hud'); if (e) { e.hidden = false; e.textContent = 'sabot' } })
      const force = await hud(page)
      j.cas('contre-preuve · une pilule forcée au repos est vue par l’oracle',
        'masqué', force, force !== null && force.vu === false, { contrePreuve: true })
      j.cas('3 · aucune erreur de page', 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ 4. LA NOTIFICATION D'HISTORIQUE, ET LE TOAST EN PILULE ══ */
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: QUERY, w: W, h: H })
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    try {
      await attendre(page, 600)
      await trait(page, cdp, 520)
      await page.keyboard.press('Meta+z')
      await frame(page, 2)
      await attendre(page, 250)
      const a = await toast(page)
      j.cas('4a · ⌘Z nomme ce qu’il défait', '« Annuler : Trait », pilule vue', a, a.vu && a.texte === 'Annuler : Trait')
      j.cas('contre-preuve · l’oracle de libellé refuse « Rétablir » après un ⌘Z',
        '« Rétablir : Trait »', a.texte, a.vu && a.texte === 'Rétablir : Trait', { contrePreuve: true })
      await page.keyboard.press('Meta+Shift+z')
      await frame(page, 2)
      await attendre(page, 250)
      const r = await toast(page)
      j.cas('4b · ⇧⌘Z nomme ce qu’il rétablit', '« Rétablir : Trait »', r, r.vu && r.texte === 'Rétablir : Trait')

      // 4c — la rafale : trois ⌘Z serrés, le compteur monte, la pilule reste.
      await attendre(page, 1600)
      await trait(page, cdp, 560)
      await trait(page, cdp, 600)
      await page.keyboard.press('Meta+z')
      await page.keyboard.press('Meta+z')
      await page.keyboard.press('Meta+z')
      await frame(page, 2)
      await attendre(page, 200)
      const raf = await toast(page)
      j.cas('4c · en rafale, le compteur monte et la pilule reste', '« Annuler ×3 : Trait »', raf, raf.vu && raf.texte === 'Annuler ×3 : Trait')

      // 4d — elle tombe ~1,2 s après le dernier pas.
      await attendre(page, 500)
      const encore = await toast(page)
      await attendre(page, 1100)
      const tombe = await toast(page)
      j.cas('4d · la pilule d’historique vit ~1,2 s après le dernier pas', 'vue à +0,7 s, partie à +1,8 s',
        { a07: encore.vu, a18: tombe.vu }, encore.vu && !tombe.vu)

      // 4e — le bouton de la sidebar, même porte.
      await page.click('#btn-redo')
      await attendre(page, 250)
      const bouton = await toast(page)
      j.cas('4e · le bouton Rétablir de la sidebar nomme son pas', '« Rétablir : Trait »', bouton, bouton.vu && bouton.texte === 'Rétablir : Trait')

      // 4f — le tap à deux doigts (le vrai contact tactile, CDP).
      await attendre(page, 1600)
      const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts })
      await touch('touchStart', [{ x: 600, y: 700, id: 1 }])
      await touch('touchStart', [{ x: 600, y: 700, id: 1 }, { x: 700, y: 700, id: 2 }])
      await touch('touchEnd', [{ x: 600, y: 700, id: 1 }])
      await touch('touchEnd', [])
      await frame(page, 2)
      await attendre(page, 250)
      const tap = await toast(page)
      j.cas('4f · le tap à deux doigts nomme aussi son pas', '« Annuler : Trait »', tap, tap.vu && tap.texte === 'Annuler : Trait')

      // 4g — pile vide : rien de nommé, le compteur ne ment pas.
      for (let i = 0; i < 12; i++) await page.keyboard.press('Meta+z')
      await frame(page, 2)
      const vide0 = await page.evaluate(() => window.__encre.strokes.filter((s) => s && !s.deleted).length)
      const avant = await toast(page)
      await page.keyboard.press('Meta+z')
      await frame(page, 2)
      const apres = await toast(page)
      j.cas('4g · ⌘Z sur une pile VIDE ne nomme rien (le texte ne bouge pas)', 'même texte avant / après',
        { avant: avant.texte, apres: apres.texte, traitsVivants: vide0 }, avant.texte === apres.texte)

      // 4h — le toast en pilule, à durée proportionnelle (⌘G sans sélection, ~33 caractères).
      // La DURÉE DE VIE se mesure DANS la page : l'observateur horodate l'allumage
      // et l'extinction de la classe `visible` (performance.now). Mesurée par des
      // sommeils du banc, elle dépendait de la charge — un relevé « à +2,9 s » est
      // tombé après 3,5 s réels une fois sur trois.
      await attendre(page, 1600)
      await page.evaluate(() => {
        const t = document.getElementById('toast')
        window.__toastDebut = null
        window.__toastFin = null
        window.__toastObs = new MutationObserver(() => {
          const vu = t.classList.contains('visible')
          if (vu && window.__toastDebut === null) window.__toastDebut = performance.now()
          if (!vu && window.__toastDebut !== null && window.__toastFin === null) window.__toastFin = performance.now()
        })
        window.__toastObs.observe(t, { attributes: true, attributeFilter: ['class'] })
      })
      await page.keyboard.press('Meta+g')
      await frame(page, 2)
      await attendre(page, 250)
      const g = await toast(page)
      const attendu = Math.min(6000, 2000 + 45 * g.texte.length)
      let vie = null
      for (let k = 0; k < 100 && vie === null; k++) {
        await attendre(page, 100)
        vie = await page.evaluate(() => (window.__toastFin === null ? null : Math.round(window.__toastFin - window.__toastDebut)))
      }
      await page.evaluate(() => window.__toastObs.disconnect())
      j.cas('4h · le toast est une PILULE (≥ 32 px, rayon ≥ moitié de la hauteur) qui vit selon sa longueur',
        `vie mesurée dans la page ≈ ${attendu} ms (2 s + 45 ms × ${g.texte.length} car.), donc > 2 400 ms d’avant`,
        { texte: g.texte, h: g.h, rayon: g.rayon, vie_ms: vie },
        g.vu && g.h >= 32 && g.rayon >= g.h / 2 && vie !== null && vie >= attendu - 50 && vie <= attendu + 1500 && vie > 2900)

      /* ── 4i-4o. LE NOM DU PAS, là où la première op du lot n'est pas le geste
         (garde P6). Une sélection PARTIELLE pousse la découpe à l'instant où
         elle mute le document, puis `mergeTop` y soude le geste : c'est le
         GESTE qu'on annule, pas une « Découpe ». Chaque cas repart d'une page
         neuve : un trait horizontal, un rectangle de sélection sur sa moitié
         gauche. ── */
      const Y = 620
      const annule = async () => {
        await page.evaluate(() => document.activeElement?.blur?.())
        await page.keyboard.press('Meta+z')
        await frame(page, 2)
        await attendre(page, 250)
        return (await toast(page)).texte
      }
      const partielle = async () => {
        await recharger(page, { query: QUERY })
        await attendre(page, 300)
        await trait(page, cdp, Y)
        await attendre(page, 1500) // la pilule d'un pas précédent ne compte pas
        await choisirOutil(page, 'selection')
        await choisirModeSelection(page, 'rect')
        await geste(cdp, segment(380, Y - 40, 640, Y + 60, 12))
        await frame(page, 3)
        return page.evaluate(() => window.__encre.state())
      }
      const noms = {}
      let st = await partielle()
      const premisse = { selection: st.selection, enAttente: st.decoupesEnAttente }
      await geste(cdp, segment(500, Y + 8, 500, Y + 108, 12))
      await frame(page, 3)
      noms.deplacer = await annule()
      st = await partielle()
      await page.keyboard.press('Delete')
      await frame(page, 3)
      noms.suppr = await annule()
      st = await partielle()
      for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
      await frame(page, 2)
      noms.fleches = await annule()
      j.cas('4i · sélection PARTIELLE : ⌘Z nomme le GESTE, pas la découpe qui l’a précédé',
        'Déplacement · Effacement… · Déplacement (jamais « Découpe »)', { premisse, ...noms },
        premisse.enAttente >= 1 && noms.deplacer === 'Annuler : Déplacement' && /^Annuler : Effacement/.test(noms.suppr) &&
          noms.fleches === 'Annuler : Déplacement')

      // 4j — les ciseaux poussent la découpe SEULE : elle garde son nom.
      await recharger(page, { query: QUERY })
      await attendre(page, 300)
      await trait(page, cdp, Y)
      await attendre(page, 1500)
      await choisirOutil(page, 'ciseaux')
      await geste(cdp, [[640, Y + 10, 0.5]])
      await frame(page, 3)
      const nCis = await annule()
      j.cas('4j · les ciseaux seuls : « Annuler : Découpe »', '« Annuler : Découpe »', nCis, nCis === 'Annuler : Découpe')

      // 4k — un bloc de texte et un remplissage se nomment eux-mêmes.
      await recharger(page, { query: QUERY })
      await attendre(page, 300)
      await page.evaluate(async () => {
        const E = window.__encre
        await E.texteOps.pretes()
        E.texteOps.ouvrir(E.camera.screenToWorld(760, 420)[0], E.camera.screenToWorld(760, 420)[1])
        E.texteOps.taper('AB')
        E.texteOps.poser()
      })
      await frame(page, 3)
      await attendre(page, 1500)
      const nTexte = await annule()
      await attendre(page, 1500)
      await page.evaluate(() => window.__encre.layerHooks.onFill(window.__encre.stack.activeId))
      await frame(page, 3)
      await attendre(page, 1500)
      const nFill = await annule()
      j.cas('4k · un bloc de texte et un remplissage : « Annuler : Texte », « Annuler : Remplissage »',
        'Texte · Remplissage', { texte: nTexte, remplissage: nFill },
        nTexte === 'Annuler : Texte' && nFill === 'Annuler : Remplissage')
      j.cas('4 · aucune erreur de page', 0, { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
