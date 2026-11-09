/**
 * BANC DEUX BARRES — « le modal de sélection est très mal présenté, trop
 * d'options, tout en vrac » (constat n°31 de Reda).
 *
 * Cible : la présentation de Procreate, une barre par OUTIL. L'outil Sélection
 * (S) montre les modes, les booléens et ce qu'on fait d'une sélection ; l'outil
 * Transformation (V) montre la boîte, ses onglets et ses deux sorties écrites
 * (« Valider ⏎ », « Annuler Échap ») ; tout ce qui se règle une fois puis
 * s'oublie vit dans le menu « Plus ⋯ ». La préférence `barreSelection` rend
 * l'ancien modal, à plat, sans rechargement.
 *
 * ─────────────────────────── CE QUI EST MESURÉ ───────────────────────────
 *
 * La VISIBILITÉ, au rendu, jamais la présence dans le DOM : un bouton
 * `display: none` est dans le document et n'est pas à l'écran, et c'est
 * exactement la différence que cette tranche déplace (`getBoundingClientRect`,
 * comme la garde d'obstacle du pilote). Le COMPTE des boutons, lui, se prend
 * sur le DOM : « aucun bouton perdu » est une affirmation sur le document, pas
 * sur ce qu'une vue en montre à un instant (leçon n°48).
 *
 * Les deux SORTIES ne sont pas mesurées sur leur code mais sur leur EFFET,
 * comparé A/B à celui de la touche qu'elles annoncent : « Valider » doit rendre
 * exactement ce que rend ⏎ (sélection 0, la pointe revenue), « Annuler »
 * exactement ce que rend Échap. Un bouton qui ferait « presque pareil » est un
 * bouton qui ment.
 *
 *   ENCRE_URL=http://localhost:5176 npm run banc:barres
 */

import { reglerBarrePreference } from './prefs-pilote.mjs'
import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { choisirModeSelection, choisirOutil, contour, etat, obstacle, reglerTaille } from './pilote.mjs'

const W = 1280, H = 800
const QUERY = process.env.BANC_QUERY ?? '?seed=1'

/**
 * LES 35 BOUTONS D'AVANT LA TRANCHE, relevés sur le balisage à `6da69d9`. Ils
 * sont écrits ici pour qu'« aucun bouton perdu » soit une assertion et non une
 * impression : un id disparu se NOMME, il ne se déduit pas d'un compte qui
 * tombe juste par compensation (leçon n°96 — deux défauts qui s'annulent dans
 * la métrique).
 */
const AVANT = [
  'btn-sel-mode-lasso', 'btn-sel-mode-polygonal', 'btn-sel-mode-rect', 'btn-sel-mode-ellipse',
  'btn-sel-mode-auto', 'btn-sel-bool-add', 'btn-sel-bool-remove', 'btn-sel-bool-inter',
  'btn-sel-deverrouiller', 'btn-sel-reglages', 'btn-sel-copier', 'btn-sel-couper',
  'btn-xform-uniform', 'btn-xform-freeform', 'btn-xform-distort', 'btn-sel-magnet',
  'btn-sel-rot45', 'btn-sel-fliph', 'btn-sel-flipv', 'btn-sel-reset', 'btn-sel-suppr',
  'btn-sel-join', 'btn-sel-arr-avant', 'btn-sel-arr-monter', 'btn-sel-arr-descendre',
  'btn-sel-arr-arriere', 'btn-sel-grouper', 'btn-sel-degrouper', 'btn-sel-verrouiller',
  'btn-sel-recentrer', 'btn-sel-simplifier', 'btn-sel-meme-couleur', 'btn-sel-meme-brosse',
  'btn-sel-meme-calque', 'btn-sel-inverser',
]
/**
 * LES ARRIVÉES, chacune datée de la tranche qui l'a posée.
 *
 * Trois de cette tranche-ci : deux sorties écrites + la porte du menu.
 * `btn-sel-zone` est la QUATRIÈME et vient d'ailleurs — la Task 10 du tas 2
 * (`f27150a`, les sélections nommées) l'a ajoutée au menu « Plus ⋯ » sans
 * toucher à ce recensement, et le cas 1 rougissait depuis (`dom 39` contre 38
 * attendus) en accusant une perte qui n'existait pas. Un compte qui tombe faux
 * ne dit pas QUI est en trop : c'est pourquoi l'oracle ci-dessous nomme
 * désormais les deux sens — les attendus absents ET les présents inconnus.
 */
const NOUVEAUX = ['btn-sel-valider', 'btn-sel-annuler', 'btn-sel-plus', 'btn-sel-zone',
  // TB (bloc 7) : Ciseaux et Cutter descendus de la barre du haut, mêmes ids
  // (`banc:barre-haut` prouve qu'ils n'y sont plus et qu'ils s'activent ici).
  'btn-ciseaux', 'btn-cutter',
  // Calque-image T6 : Ajuster à l'écran (toujours là sous V), Taille réelle et
  // Interpolation (montrés seulement avec une photo dans la sélection).
  'btn-sel-ajuster', 'btn-sel-taille-reelle', 'btn-sel-interpolation',
  // Barre à deux étages (habillage Procreate) : Enregistrer ♡ (le geste de « Zone… »)
  // et Désélectionner (le chemin de ⇧⌘A), à l'étage du bas.
  'btn-sel-enregistrer', 'btn-sel-deselect',
  // Image-T8a (`b5040ad`) : Désaturer et Atténuer, les deux bascules NON
  // destructives de la photo de mise en place (montrées seulement avec une photo
  // dans la sélection, comme Taille réelle). Posées sans toucher à ce
  // recensement : le cas 1 les disait « inconnus » depuis.
  'btn-sel-desaturer', 'btn-sel-attenuer']

/** Le recensement complet de `#selection-bar`, par NOM. Un bouton ajouté à la
 * barre sans passer par ici se nomme au cas 1 au lieu de faire tomber un
 * compte. ⚠️ Il ne couvre QUE cette barre : les bascules de la sidebar
 * (`btn-epaisseur`, `btn-accroche`, `btn-ligne`) vivent dans `#sidebar` et
 * n'entrent pas dans ce `querySelectorAll` — le cas le mesure plutôt que de le
 * supposer. */
const ATTENDUS = [...AVANT, ...NOUVEAUX]

/** Le CONTENU attendu du menu « Plus ⋯ » (maquette n°31 § MENU). */
const DANS_PLUS = [
  'btn-sel-arr-avant', 'btn-sel-arr-monter', 'btn-sel-arr-descendre', 'btn-sel-arr-arriere',
  'btn-sel-grouper', 'btn-sel-verrouiller', 'btn-sel-simplifier',
  'btn-sel-meme-couleur', 'btn-sel-meme-brosse', 'btn-sel-meme-calque',
]

/** VISIBLE AU RENDU — la seule question qui compte ici. */
const vus = (page, ids) =>
  page.evaluate((liste) => {
    const out = {}
    for (const k of liste) {
      const el = document.getElementById(k)
      const r = el === null ? null : el.getBoundingClientRect()
      out[k] = r !== null && r.width > 0 && r.height > 0
    }
    return out
  }, ids)

const tousVus = async (page, ids) => {
  const v = await vus(page, ids)
  return ids.filter((k) => !v[k])
}
const aucunVu = async (page, ids) => {
  const v = await vus(page, ids)
  return ids.filter((k) => v[k])
}

/** UN ARC de rayon constant autour d'un centre — le geste du nœud JAUNE, repris
 * de `banc-rotation-selection.mjs` : une rotation se joue en tournant, pas en
 * traversant la boîte en ligne droite. */
function arc(centre, r, a0, a1, n) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n
    out.push([centre[0] + r * Math.cos(a), centre[1] + r * Math.sin(a), 0.5])
  }
  return out
}

/** L'ÉTAT DE LA BARRE, tel que l'écran le rend : quel conteneur est là, quel
 * jeton la barre porte, et combien de ses boutons sont réellement joignables. */
const barre = (page) =>
  page.evaluate(() => {
    const vu = (el) => {
      const r = el === null ? null : el.getBoundingClientRect()
      return r !== null && r.width > 0 && r.height > 0
    }
    /**
     * UN CONTENEUR `display: contents` N'A PAS DE BOÎTE — c'est sa définition,
     * et c'est ce qui lui permet de poser ses boutons EN FIN de la rangée
     * précédente au lieu d'en prendre une à lui. Sa présence à l'écran se prouve
     * donc sur ses ENFANTS et sur son `display` calculé, jamais sur son propre
     * rectangle : mesuré au rectangle, il rendrait « absent » alors que ses
     * boutons sont sous la main. Même famille que la leçon n°48 — on mesure ce
     * qui rend, pas la structure qui l'organise.
     */
    const vuGroupe = (el) => {
      if (el === null || getComputedStyle(el).display === 'none') return false
      return [...el.children].some((c) => {
        const r = c.getBoundingClientRect()
        return r.width > 0 && r.height > 0
      })
    }
    const bar = document.getElementById('selection-bar')
    const btns = [...bar.querySelectorAll('button')]
    return {
      barreVue: vu(bar),
      jeton: bar.dataset.barres ?? null,
      selection: vuGroupe(document.getElementById('sel-selection')),
      transform: vuGroupe(document.getElementById('sel-transform')),
      commun: vuGroupe(document.getElementById('sel-commun')),
      plus: vuGroupe(document.getElementById('sel-plus')),
      // Le MARQUEUR du n°28, tel que l'écran le rend : son texte ET sa boîte.
      // `#sel-angle-marque:empty` est replié par la feuille — un marqueur vide
      // n'a donc pas de rectangle, et « visible » veut dire quelque chose.
      marque: document.getElementById('sel-angle-marque').textContent,
      marqueVue: vu(document.getElementById('sel-angle-marque')),
      menuOuvert: document.getElementById('sel-plus').classList.contains('ouvert'),
      boutonOuvert: document.getElementById('btn-sel-plus').classList.contains('ouvert'),
      dom: btns.length,
      visibles: btns.filter(vu).length,
    }
  })

/**
 * L'APLATISSEMENT DE LA BOÎTE — `hauteur / largeur` des quatre coins RENDUS
 * (`__encre.poignees()`), donc la seule dérivation qui soit celle du moteur.
 *
 * C'est l'instrument de « la rotation a-t-elle eu lieu ? » : un trait horizontal
 * a une boîte très plate (~0,1) ; tourné de 45°, sa boîte devient presque carrée
 * (~0,9). On ne lit PAS l'angle affiché dans le champ — ce serait faire dire au
 * témoin ce qu'on veut prouver (le champ est justement ce qu'on soupçonne).
 */
const aplatissement = (page) =>
  page.evaluate(() => {
    const p = window.__encre.poignees()
    if (p === null) return null
    const w = Math.hypot(p.ne[0] - p.nw[0], p.ne[1] - p.nw[1])
    const h = Math.hypot(p.sw[0] - p.nw[0], p.sw[1] - p.nw[1])
    return w === 0 ? null : +(h / w).toFixed(3)
  })

/** UN TRAIT TÉMOIN horizontal, puis le lasso autour : un décor dont on connaît
 * la forme, pour que « ça a tourné » se mesure au lieu de se supposer. */
async function decorTemoin(page, cdp) {
  await page.keyboard.press('Escape')
  await frame(page, 3)
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, 18)
  const trait = segment(420, 300, 760, 320, 26, 0.7)
  const geneT = await obstacle(page, trait)
  await geste(cdp, trait, { type: 'pen' })
  await frame(page, 4)
  await choisirOutil(page, 'selection')
  await choisirModeSelection(page, 'lasso')
  const tour = contour([[380, 250], [800, 250], [800, 370], [380, 370], [380, 250]], 12)
  const geneL = await obstacle(page, tour)
  await geste(cdp, tour, { type: 'pen' })
  await frame(page, 4)
  return { geneT, geneL, selection: (await etat(page)).selection }
}

/** Règle la préférence par le VRAI chemin : hub Actions → onglet Préférences →
 * l'interrupteur. Aucune écriture de `localStorage`, aucun appel de module. */
async function reglerPreference(page, choix) {
  await reglerBarrePreference(page, choix)
  await page.waitForTimeout(160)
  await page.click('#btn-actions') // referme le hub par le même bouton
  await page.waitForTimeout(160)
  await frame(page, 2)
  return page.evaluate(
    (c) => {
      const interrupteur = document.getElementById('pref-barre-classique')
      if (!(interrupteur instanceof HTMLInputElement) || interrupteur.type !== 'checkbox') throw new Error('interrupteur absent : #pref-barre-classique')
      return interrupteur.checked === (c === 'classique') && document.getElementById('selection-bar').dataset.barres === c
    },
    choix,
  )
}

/** Une sélection VIVANTE, par le vrai raccourci « tout sélectionner » du calque
 * actif (⌘A). Rend le compte que le DOCUMENT porte, jamais un compte de meshes. */
async function selectionner(page) {
  await page.keyboard.press('Meta+a')
  await frame(page, 3)
  return (await etat(page)).selection
}

await jouer('BANC DEUX BARRES — une barre par outil, l’ancien modal en préférence (n°31)', async (j) => {
  const s = await ouvrir({ query: QUERY, w: W, h: H })
  const { page, cdp, erreurs, fermer } = s
  /** Gardée pour la contre-preuve n°3 : la même attente, sans toucher à rien. */
  let sansClic = null

  try {
    /* ── 0. PRÉMISSES : le document est semé, l'outil Sélection est pris ── */
    {
      const e0 = await etat(page)
      j.cas('0 · prémisse · document semé et outil de dessin au départ', '1 trait', e0.traits, e0.traits === 1)
      const t = await choisirOutil(page, 'selection')
      const b = await barre(page)
      j.cas('0 · prémisse · l’outil Sélection (S) est actif et la barre est là',
        'lasso · barre visible · jeton « deux »', { outil: t, ...b },
        t === 'lasso' && b.barreVue && b.jeton === 'deux')
    }

    /* ── 1. AUCUN BOUTON PERDU — le compte se prend sur le DOCUMENT ── */
    {
      const releve = await page.evaluate(() => ({
        barre: [...document.getElementById('selection-bar').querySelectorAll('button')].map((b) => b.id),
        // Où vivent les bascules de la sidebar, MESURÉ et non supposé : le cas
        // 1 ne recense qu'une barre, et il doit dire laquelle.
        ligneDansLaBarre: document.getElementById('selection-bar')
          .querySelector('#btn-ligne') !== null,
        ligneDansLaSidebar: document.getElementById('sidebar')
          .querySelector('#btn-ligne') !== null,
      }))
      const inventaire = releve.barre
      const manquants = ATTENDUS.filter((k) => !inventaire.includes(k))
      const inconnus = inventaire.filter((k) => !ATTENDUS.includes(k))
      const arrivees = NOUVEAUX.filter((k) => inventaire.includes(k))
      j.cas(`1 · les ${AVANT.length} boutons d’avant sont TOUS là, plus les ${NOUVEAUX.length} arrivées (Valider, Annuler, Plus, Zone ; Ciseaux, Cutter de la TB ; Ajuster, Taille réelle, Interpolation de T6 ; Enregistrer, Désélectionner ; Désaturer, Atténuer de T8a) — et AUCUN inconnu`,
        `${AVANT.length} + ${NOUVEAUX.length} = ${ATTENDUS.length}, aucun id perdu, aucun id de trop`,
        { dom: inventaire.length, manquants, inconnus, arrivees },
        inventaire.length === ATTENDUS.length && manquants.length === 0
          && inconnus.length === 0 && arrivees.length === NOUVEAUX.length)
      j.note(`portée du recensement : \`#btn-ligne\` (mode ligne, A8b) est dans la sidebar (${releve.ligneDansLaSidebar}) et JAMAIS dans la barre de sélection (${releve.ligneDansLaBarre}) — il n'entre donc pas dans ce compte ; son bouton est mesuré par banc:mode-ligne`)
    }

    /* ── 2. SOUS S, SANS SÉLECTION : les modes et les booléens, rien d'autre ── */
    {
      const b = await barre(page)
      const absents = await tousVus(page, [
        'btn-sel-mode-lasso', 'btn-sel-mode-polygonal', 'btn-sel-mode-rect',
        'btn-sel-mode-ellipse', 'btn-sel-mode-auto',
        'btn-sel-bool-add', 'btn-sel-bool-remove', 'btn-sel-bool-inter',
        'btn-sel-reglages',
      ])
      const intrus = await aucunVu(page, ['btn-sel-rot45', 'btn-sel-fliph', 'btn-sel-valider', 'btn-sel-verrouiller'])
      j.cas('2 · sous S sans sélection : les 5 modes + 3 booléens + ⚙ ; transform, commun et plus CACHÉS',
        'conteneur selection seul (le commun suit la BOÎTE, qui n’existe pas encore)',
        { ...b, absents, intrus },
        b.selection && !b.transform && !b.commun && !b.plus && absents.length === 0 && intrus.length === 0)
    }

    /* ── 3. SOUS S, AVEC UNE SÉLECTION : les actions arrivent, pas la boîte ── */
    {
      const n = await selectionner(page)
      const b = await barre(page)
      const absents = await tousVus(page, [
        'btn-sel-copier', 'btn-sel-couper', 'btn-sel-suppr', 'btn-sel-inverser', 'btn-sel-plus',
        'btn-sel-mode-lasso',
        // LE COMMUN : la lecture d'angle et ↻ 45° appartiennent à la BOÎTE, qui
        // est saisissable sous S aussi — ils arrivent donc avec la sélection.
        'sel-angle', 'btn-sel-rot45',
      ])
      // Les témoins sont les onglets et les retournements de la BARRE V — ni
      // ↻ 45°, ni Valider/Annuler/Réinitialiser, qui vivent dans le COMMUN et se
      // voient légitimement sous S depuis la garde d'après-diff.
      const intrus = await aucunVu(page, ['btn-xform-uniform', 'btn-sel-fliph', 'btn-sel-recentrer'])
      j.cas('3 · sous S avec une sélection : les actions ET le commun (angle, ↻ 45°, sorties) arrivent, la boîte non',
        'sélection ≥ 1 · actions + commun visibles · transform caché',
        { selDoc: n, ...b, absents, intrus },
        n >= 1 && b.selection && b.commun && !b.transform && absents.length === 0 && intrus.length === 0)
    }

    /* ── 4. LE MENU « Plus ⋯ » : ce qu'il contient, et son bouton allumé ──
     * « Le bouton porte l'état ouvert » se mesure AU RENDU et pas sur la classe
     * : `.ouvert` est stylée pour `#topbar button` seulement, une classe posée
     * sans règle de feuille est un indicateur qui n'existe pas (leçon n°83). Le
     * témoin est un bouton VOISIN de la même barre, fermé : les deux fonds
     * doivent différer. */
    {
      const fondAvant = await page.evaluate(() =>
        getComputedStyle(document.getElementById('btn-sel-plus')).backgroundColor)
      await page.click('#btn-sel-plus')
      await page.waitForTimeout(160)
      const b = await barre(page)
      const absents = await tousVus(page, DANS_PLUS)
      const fonds = await page.evaluate(() => ({
        plus: getComputedStyle(document.getElementById('btn-sel-plus')).backgroundColor,
        temoin: getComputedStyle(document.getElementById('btn-sel-copier')).backgroundColor,
      }))
      j.cas('4 · « Plus ⋯ » s’ouvre : ordre ⤒↑↓⤓, Grouper, Verrouiller, Simplifier…, Même… — et son bouton PORTE l’état ouvert AU RENDU',
        'menu visible · 10 boutons joignables · fond du bouton ≠ fond d’un voisin fermé',
        { ...b, absents, fondAvant, ...fonds },
        b.plus && b.menuOuvert && b.boutonOuvert && absents.length === 0
        && fonds.plus !== fonds.temoin && fonds.plus !== fondAvant)
    }

    /* ── 5. ÉCHAP FERME LE MENU ── */
    {
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const b = await barre(page)
      j.cas('5 · Échap ferme le menu « Plus ⋯ » (et éteint son bouton)',
        'menu fermé · bouton éteint', b, !b.plus && !b.menuOuvert && !b.boutonOuvert)
    }

    /* ── 6. UN CLIC DEHORS (sur le canvas) FERME LE MENU, ET NE DESSINE PAS ──
     * La règle est celle du constat n°32, héritée sans une ligne du seul fait
     * que `sel-plus` est dans `POPOVERS` : le banc VÉRIFIE l'héritage plutôt
     * que de le supposer. */
    {
      await selectionner(page)
      await page.click('#btn-sel-plus')
      await page.waitForTimeout(160)
      const ouvertAvant = (await barre(page)).menuOuvert
      const traitsAvant = (await etat(page)).traits
      const pts = segment(300, 250, 560, 270, 20, 0.6)
      const obs = await obstacle(page, pts)
      await geste(cdp, pts, { type: 'pen' })
      await frame(page, 4)
      const b = await barre(page)
      const traitsApres = (await etat(page)).traits
      j.cas('6 · un clic sur le canvas ferme le menu et ne pose AUCUN trait (héritage n°32)',
        'menu ouvert → fermé · trait +0 · zone libre',
        { ouvertAvant, menuOuvert: b.menuOuvert, trait: traitsApres - traitsAvant, obstacle: obs },
        obs === null && ouvertAvant && !b.menuOuvert && traitsApres - traitsAvant === 0)
    }

    /* ── 7. SOUS V AVEC UNE SÉLECTION : la barre Transformation, modes cachés ── */
    {
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'rect')
      const n = await selectionner(page)
      const t = await choisirOutil(page, 'transform')
      const b = await barre(page)
      const e = await etat(page)
      const absents = await tousVus(page, [
        'btn-xform-uniform', 'btn-xform-freeform', 'btn-xform-distort', 'btn-sel-magnet',
        'btn-sel-rot45', 'btn-sel-fliph', 'btn-sel-flipv', 'btn-sel-recentrer', 'btn-sel-reset',
        'btn-sel-valider', 'btn-sel-annuler',
      ])
      const intrus = await aucunVu(page, ['btn-sel-mode-lasso', 'btn-sel-bool-add', 'btn-sel-copier'])
      j.cas('7 · sous V avec une sélection : la barre Transformation est là (11 contrôles), les modes sont CACHÉS',
        'transform visible · modes cachés · pastille sur V',
        { outil: t, selDoc: n, barre: e.barre, barreModele: e.barreModele, ...b, absents, intrus },
        b.transform && b.commun && !b.selection && e.barre === 'transform' && e.barreModele === 'transform'
        && absents.length === 0 && intrus.length === 0)
    }

    /* ── 8. « Valider » = ⏎, mesuré A/B sur l'EFFET ──
     * Deux fois le même décor : une fois la touche, une fois le bouton. Les
     * deux doivent rendre le même couple (sélection vidée, pointe revenue). */
    {
      const parLaTouche = await (async () => {
        await page.keyboard.press('Enter')
        await frame(page, 3)
        return etat(page)
      })()
      await choisirOutil(page, 'selection')
      await selectionner(page)
      await choisirOutil(page, 'transform')
      await page.click('#btn-sel-valider')
      await frame(page, 3)
      const parLeBouton = await etat(page)
      j.cas('8 · « Valider ⏎ » rend EXACTEMENT ce que rend ⏎ (sélection 0, la pointe revenue)',
        'sélection 0 · outil « pen » des deux côtés',
        { touche: { sel: parLaTouche.selection, outil: parLaTouche.outilModele },
          bouton: { sel: parLeBouton.selection, outil: parLeBouton.outilModele } },
        parLaTouche.selection === 0 && parLaTouche.outilModele === 'pen'
        && parLeBouton.selection === 0 && parLeBouton.outilModele === 'pen')
    }

    /* ── 9. « Annuler » = Échap, même protocole A/B ── */
    {
      await choisirOutil(page, 'selection')
      await selectionner(page)
      await choisirOutil(page, 'transform')
      await page.keyboard.press('Escape')
      await frame(page, 3)
      const parLaTouche = await etat(page)
      await choisirOutil(page, 'selection')
      await selectionner(page)
      await choisirOutil(page, 'transform')
      await page.click('#btn-sel-annuler')
      await frame(page, 3)
      const parLeBouton = await etat(page)
      j.cas('9 · « Annuler Échap » rend EXACTEMENT ce que rend Échap (sélection vidée, l’outil reste)',
        'sélection 0 · outil « lasso » des deux côtés',
        { touche: { sel: parLaTouche.selection, outil: parLaTouche.outilModele },
          bouton: { sel: parLeBouton.selection, outil: parLeBouton.outilModele } },
        parLaTouche.selection === parLeBouton.selection
        && parLaTouche.outilModele === parLeBouton.outilModele
        && parLeBouton.selection === 0 && parLeBouton.outilModele === 'lasso')
    }

    /* ── 9bis. LE CADRE TOURNÉ SOUS S : le marqueur « Cadre » reste VISIBLE ──
     *
     * LE CAS QUI JUSTIFIE LE CONTENEUR COMMUN. Le nœud JAUNE est saisissable
     * sous S comme sous V (`drawSelectionBox` dessine la boîte dès qu'une
     * sélection vit, quel que soit l'outil) : si la lecture d'angle vivait dans
     * la seule barre de Transformation, faire pencher le cadre sous S le
     * laisserait penché SANS que rien ne l'affiche — l'état sans indicateur que
     * la règle UX interdit, et le marqueur du constat n°28 défait en silence.
     *
     * Décor PROPRE et non ⌘A : un trait témoin posé où on le veut, un lasso
     * autour, donc une boîte dont on connaît le centre — le nœud jaune se saisit
     * par sa POSITION RENDUE (`__encre.poignees()`), jamais par une boîte que le
     * banc recalculerait (leçon n°66). */
    {
      await page.keyboard.press('Escape')
      await frame(page, 3)
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, 18)
      const trait = segment(420, 300, 760, 320, 26, 0.7)
      const geneT = await obstacle(page, trait)
      await geste(cdp, trait, { type: 'pen' })
      await frame(page, 4)
      await choisirOutil(page, 'selection')
      await choisirModeSelection(page, 'lasso')
      const tour = contour([[380, 250], [800, 250], [800, 370], [380, 370], [380, 250]], 12)
      const geneL = await obstacle(page, tour)
      await geste(cdp, tour, { type: 'pen' })
      await frame(page, 4)
      const nSel = (await etat(page)).selection
      // `__encre.poignees()` rend les dix poignées ÉCRAN, pas le centre : il se
      // dérive des deux coins opposés, comme dans `banc-rotation-selection.mjs`
      // (une seule dérivation, celle du moteur, jamais une boîte recalculée).
      const p0 = await page.evaluate(() => {
        const p = window.__encre.poignees()
        return p === null
          ? null
          : { ...p, centre: [(p.nw[0] + p.se[0]) / 2, (p.nw[1] + p.se[1]) / 2] }
      })
      const avant = await barre(page)
      // LE GESTE : le nœud jaune tourné de −25°, comme la capture de Reda au n°28.
      let geneY = null
      let apres = avant
      let sousS = null
      if (p0 !== null) {
        const rY = Math.hypot(p0.boxrot[0] - p0.centre[0], p0.boxrot[1] - p0.centre[1])
        const aY = Math.atan2(p0.boxrot[1] - p0.centre[1], p0.boxrot[0] - p0.centre[0])
        const chemin = arc(p0.centre, rY, aY, aY - (25 * Math.PI) / 180, 30)
        geneY = await obstacle(page, chemin)
        if (geneY === null) {
          await geste(cdp, chemin, { type: 'pen', sansRelache: true })
          await frame(page, 3)
          const fin = chemin[chemin.length - 1]
          await relacher(cdp, fin[0], fin[1])
          await frame(page, 4)
          apres = await barre(page)
          sousS = (await etat(page)).barre
        }
      }
      j.cas('9bis · cadre tourné SOUS S : le marqueur « Cadre » est à l’écran, et la barre Transformation n’est PAS venue le porter',
        'outil S · commun visible · marqueur « Cadre » avec un rectangle · transform toujours caché',
        { selDoc: nSel, barre: sousS, marqueAvant: avant.marque, obstacles: { geneT, geneL, geneY },
          commun: apres.commun, marque: apres.marque, marqueVue: apres.marqueVue, transform: apres.transform },
        geneT === null && geneL === null && geneY === null && nSel === 1 && p0 !== null
        && sousS === 'selection' && apres.commun && apres.marque === 'Cadre' && apres.marqueVue
        && !apres.transform)
      /**
       * LA CONTRE-PREUVE DU CAS, jouée sur SA mesure : « le marqueur ne se voit
       * sous S que parce que la barre de Transformation s'est ouverte ». Si elle
       * passait, le conteneur commun ne servirait à rien — ce serait la barre V
       * qui aurait fait le travail, et le cas 7 serait faux.
       */
      j.cas('CP4 · « sous S, c’est la barre de Transformation qui est apparue pour porter l’angle »',
        'transform visible pendant que le marqueur l’est', { transform: apres.transform, marque: apres.marque },
        apres.transform === true, { contrePreuve: true })
      /**
       * ET LE TÉMOIN D'AVANT LE GESTE : au repos, cadre droit, le marqueur est
       * VIDE et replié (`:empty` dans la feuille). Sans lui, « le marqueur est
       * visible » ne dirait rien — un marqueur toujours allumé est muet, c'est
       * le cas 6bis de `banc:rotation` pris par l'autre bout.
       */
      j.cas('CP5 · « au repos, cadre droit, le marqueur « Cadre » est déjà à l’écran »',
        'marqueur visible avant toute rotation', { marque: avant.marque, marqueVue: avant.marqueVue },
        avant.marqueVue === true, { contrePreuve: true })
    }

    /* ── 9c. LE MENU NE SURVIT PAS AU PASSAGE SOUS V (garde d'après-diff) ──
     * `v` masque `#sel-selection` tout entier, donc le bouton « Plus ⋯ » qui
     * porte le menu. Un popover resté `.ouvert` au-dessus d'une barre qui ne le
     * porte plus est un état sans sortie nommée. */
    {
      await choisirOutil(page, 'selection')
      await selectionner(page)
      await page.click('#btn-sel-plus')
      await page.waitForTimeout(160)
      const ouvertAvant = await barre(page)
      await page.keyboard.press('v')
      await frame(page, 4)
      const apres = await barre(page)
      j.cas('9c · « Plus ⋯ » ouvert puis bascule sous V : le menu se ferme avec le bouton qui le portait',
        'menu ouvert → fermé, bouton éteint, barre Transformation affichée',
        { avant: { menu: ouvertAvant.menuOuvert, bouton: ouvertAvant.boutonOuvert },
          apres: { menu: apres.menuOuvert, bouton: apres.boutonOuvert, transform: apres.transform } },
        ouvertAvant.menuOuvert && ouvertAvant.boutonOuvert
        && !apres.menuOuvert && !apres.boutonOuvert && apres.transform)
      /** La même attente, SANS la bascule : si elle passait, le cas mesurerait
       * une fermeture spontanée et non l'effet de `v`. */
      await choisirOutil(page, 'selection')
      await page.click('#btn-sel-plus')
      await page.waitForTimeout(160)
      const t0 = await barre(page)
      await page.waitForTimeout(400)
      await frame(page, 4)
      const t1 = await barre(page)
      j.cas('CP6 · « le menu Plus ⋯ se referme tout seul, sans qu’on bascule sous V »',
        'menu fermé après la même attente, sans toucher à rien',
        { avant: t0.menuOuvert, apres: t1.menuOuvert },
        t0.menuOuvert && !t1.menuOuvert, { contrePreuve: true })
      await page.keyboard.press('Escape')
      await frame(page, 3)
    }

    /* ── 9d. LA PASTILLE SUIT LA BARRE AFFICHÉE, PAS L'OUTIL (garde d'après-diff)
     * La barre de Transformation retombe quand la SÉLECTION meurt sans qu'on
     * change d'outil — ⌫ ici. `tools.select` ne repasse pas par là : la pastille
     * y restait sur V au-dessus d'une barre « Sélection ». */
    {
      await choisirOutil(page, 'selection')
      await selectionner(page)
      await choisirOutil(page, 'transform')
      const sousV = await etat(page)
      const bV = await barre(page)
      await page.keyboard.press('Delete')
      await frame(page, 4)
      const apres = await etat(page)
      const bApres = await barre(page)
      j.cas('9d · sélection vidée par ⌫ SOUS V : la barre revient à « Sélection » et la pastille SUIT (S allumée, V éteinte)',
        'barre « selection » · pastille S · sélection 0 · le CHOIX V, lui, survit',
        { avantBarre: sousV.barre, avantTransform: bV.transform,
          apresBarre: apres.barre, apresSelection: apres.selection,
          apresChoix: apres.barreModele, transform: bApres.transform, selection: bApres.selection },
        sousV.barre === 'transform' && bV.transform
        && apres.selection === 0 && apres.barre === 'selection'
        && !bApres.transform && apres.barreModele === 'transform')
      /** Si celle-ci passait, la pastille n'aurait pas bougé et le cas serait
       * vert sur un indicateur figé — exactement le défaut qu'il traque. */
      j.cas('CP7 · « sélection vidée sous V, la pastille V reste allumée »',
        'btn-transform encore allumé', { barre: apres.barre },
        apres.barre === 'transform', { contrePreuve: true })
    }

    /* ── 9e. SAISIE D'ANGLE + « Valider » : la saisie est APPLIQUÉE, pas perdue ──
     * `preventDefault` sur le posé garde le focus dans le champ : la touche
     * rejouée doit donc aller AU CHAMP. Avant le correctif, « Valider » partait
     * à `window`, ne tournait rien, et emportait la saisie. */
    {
      const decor = await decorTemoin(page, cdp)
      const avant = await aplatissement(page)
      // La saisie par le VRAI chemin : on vise le champ, on sélectionne son
      // contenu (⌘A, que `dansUnChamp` laisse au navigateur) et on tape.
      await page.click('#sel-angle')
      await page.keyboard.press('Meta+a')
      await page.keyboard.type('45')
      const focusAvant = await page.evaluate(() => document.activeElement.id)
      const saisie = await page.evaluate(() => document.getElementById('sel-angle').value)
      await page.click('#btn-sel-valider')
      await frame(page, 5)
      const apres = await aplatissement(page)
      const e1 = await etat(page)
      j.cas('9e · saisie « 45 » puis clic « Valider ⏎ » : la ROTATION est appliquée (la saisie n’est pas perdue)',
        'boîte aplatie → presque carrée · sélection conservée à ce stade',
        { decor, focusAvant, saisie, aplatissementAvant: avant, aplatissementApres: apres,
          selection: e1.selection, outil: e1.outilModele },
        decor.geneT === null && decor.geneL === null && decor.selection === 1
        && focusAvant === 'sel-angle' && saisie === '45'
        && avant !== null && apres !== null && avant < 0.35 && apres > 0.55
        && e1.selection === 1)
      // SECOND appui : le champ s'est retiré le focus en appliquant, donc la
      // touche part à `window` et le bouton fait ce qu'il annonce.
      await page.click('#btn-sel-valider')
      await frame(page, 4)
      const e2 = await etat(page)
      // « La pointe rendue » = la DERNIÈRE BROSSE (`revenirALaBrosse`), pas
      // « pen » en dur : le décor de ce cas a pris le PINCEAU, donc c'est lui
      // qu'on doit retrouver. Écrire « pen » ici aurait fait passer le banc pour
      // une raison fausse partout ailleurs (leçon n°78 : nommer l'hypothèse).
      j.cas('9e · …et le SECOND appui valide vraiment : sélection vidée, la dernière brosse rendue',
        'sélection 0 · outil « paint » (la brosse du décor)',
        { selection: e2.selection, outil: e2.outilModele },
        e2.selection === 0 && e2.outilModele === 'paint')
    }

    /* ── 9f. LES DEUX SORTIES SONT ÉCRITES SOUS S AUSSI ──
     * La boîte se manipule sous S (glisser, poignées, nœud jaune) : sur une
     * tablette sans clavier, des sorties enfermées dans la barre V n'existent
     * pas. */
    {
      const decor = await decorTemoin(page, cdp)
      const e = await etat(page)
      const b = await barre(page)
      const absents = await tousVus(page, ['btn-sel-valider', 'btn-sel-annuler', 'btn-sel-reset'])
      j.cas('9f · sous S avec une sélection : « Valider ⏎ », « Annuler Échap » et « Réinitialiser » sont à l’écran',
        'les trois joignables sans passer par V',
        { selDoc: decor.selection, barre: e.barre, commun: b.commun, transform: b.transform, absents },
        decor.selection === 1 && e.barre === 'selection' && b.commun && !b.transform
        && absents.length === 0)
      /** Le clic sur « Annuler » sous S doit faire ce qu'Échap fait : sans
       * saisie en cours, il vide la sélection. Si la contre-preuve passait, le
       * bouton serait décoratif. */
      await page.click('#btn-sel-annuler')
      await frame(page, 4)
      const apres = await etat(page)
      j.cas('CP8 · « sous S, « Annuler Échap » est décoratif : la sélection lui survit »',
        'sélection inchangée après le clic', { avant: decor.selection, apres: apres.selection },
        apres.selection === decor.selection, { contrePreuve: true })
    }

    /* ── 10. PRÉFÉRENCE « classique » : TOUT À PLAT, en même temps ── */
    {
      const pose = await reglerPreference(page, 'classique')
      await choisirOutil(page, 'selection')
      const n = await selectionner(page)
      const b = await barre(page)
      // LE TÉMOIN : un bouton pris dans CHACUN des trois conteneurs. S'ils sont
      // visibles ENSEMBLE, c'est bien l'ancien modal à plat — un compte seul
      // pourrait tomber juste par compensation.
      const absents = await tousVus(page, [
        'btn-sel-mode-lasso', 'btn-sel-copier', 'btn-sel-rot45', 'btn-xform-uniform',
        'btn-sel-verrouiller', 'btn-sel-meme-couleur', 'btn-sel-arr-avant', 'btn-sel-valider',
      ])
      const porte = await aucunVu(page, ['btn-sel-plus'])
      j.cas('10 · préférence « classique » : les trois conteneurs à plat, et la porte du menu s’efface',
        'jeton « classique » · 3 conteneurs visibles · Plus ⋯ caché',
        { pose, selDoc: n, ...b, absents, porteEncoreLa: porte },
        pose && n >= 1 && b.selection && b.transform && b.commun && b.plus
        && absents.length === 0 && porte.length === 0)
    }

    /* ── 11. RETOUR « deux » À CHAUD : aucun rechargement ── */
    {
      const pose = await reglerPreference(page, 'deux')
      const b = await barre(page)
      // Les témoins sont des boutons de la BARRE V et du MENU, jamais ↻ 45° :
      // celui-ci a rejoint le conteneur COMMUN et se voit légitimement sous S.
      const intrus = await aucunVu(page, ['btn-xform-uniform', 'btn-sel-fliph', 'btn-sel-verrouiller'])
      const e = await etat(page)
      j.cas('11 · retour à « deux barres » À CHAUD : transform et plus se recachent sous S, sans rechargement',
        'jeton « deux » · selection seul · sélection conservée',
        { pose, selDoc: e.selection, ...b, intrus },
        pose && b.jeton === 'deux' && b.selection && b.commun && !b.transform && !b.plus
        && intrus.length === 0)
    }

    /* ── CONTRE-PREUVE n°1 : les cas 2/3/11 mesurent-ils quelque chose ? ── */
    /**
     * Le décor EXACT du cas 11 (mode « deux », outil S, sélection vivante) et
     * l'affirmation OPPOSÉE : « les onglets de la boîte sont visibles sous S ».
     * Le témoin n'est PLUS ↻ 45°, qui a rejoint le conteneur COMMUN et se voit
     * légitimement sous S : un cas dont le témoin a changé de camp est un cas
     * qui passerait pour de mauvaises raisons. Si celle-ci passait, les cas 2, 3
     * et 11 seraient verts sur une barre qui montre tout.
     */
    {
      const v = await vus(page, ['btn-xform-uniform', 'btn-sel-fliph'])
      j.cas('CP1 · « sous S, en mode deux barres, les onglets de la BOÎTE (Uniforme, Retourner H) sont visibles »',
        'visibles sous S', v,
        v['btn-xform-uniform'] === true || v['btn-sel-fliph'] === true, { contrePreuve: true })
    }

    /* ── CONTRE-PREUVE n°2 : le menu s'ouvre-t-il tout seul ? ── */
    /**
     * Si elle passait, les cas 4 et 6 ne mesureraient pas l'effet du bouton
     * mais un menu ouvert par défaut — et « il se ferme » serait vide de sens.
     */
    {
      const b = await barre(page)
      j.cas('CP2 · « le menu Plus ⋯ est ouvert sans qu’on ait tapé son bouton »',
        'menu ouvert au repos', { menuOuvert: b.menuOuvert, plus: b.plus },
        b.menuOuvert === true, { contrePreuve: true })
    }

    /* ── CONTRE-PREUVE n°3 : la sélection tombe-t-elle toute seule ? ── */
    /**
     * La même attente que les cas 8 et 9, sans toucher au moindre bouton ni à
     * la moindre touche. Si elle passait, « Valider vide la sélection » et
     * « Annuler vide la sélection » mesureraient une extinction spontanée.
     */
    {
      await choisirOutil(page, 'selection')
      const avant = await selectionner(page)
      await choisirOutil(page, 'transform')
      await page.waitForTimeout(400)
      await frame(page, 4)
      const apres = (await etat(page)).selection
      sansClic = { avant, apres }
      j.cas('CP3 · « sans Valider ni Annuler, la sélection retombe à 0 toute seule »',
        'sélection 0 après la même attente', sansClic, apres === 0, { contrePreuve: true })
    }

    /* ── 12. aucune exception de page sur toute la campagne ── */
    j.cas('12 · aucune exception de page', '0 exception',
      { exceptions: erreurs.length, detail: erreurs.slice(0, 3) }, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
