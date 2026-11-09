/**
 * PILOTE — « se servir de l'app comme un humain », au-dessus de `harnais.mjs`.
 *
 * Le harnais sait poser un pointeur DE CONFIANCE sur un pixel ; il ne sait pas
 * ce qu'est un outil, une brosse ou un mode de sélection. Ce fichier est cette
 * couche-là, et il a UNE règle : **tout passe par les VRAIS contrôles**. Un
 * banc qui règlerait la taille de brosse par `tools.settings.highlight.size =
 * 40` prouverait un chemin que l'utilisateur n'a pas, et laisserait le curseur,
 * la persistance du réglage et `refreshControls` hors du banc — c'est-à-dire
 * exactement le genre de trou qui a fait passer quatre bancs complaisants
 * (leçon n°95).
 *
 * Les sélecteurs ci-dessous sont RELEVÉS dans `src/tools.ts` et `index.html`,
 * jamais devinés :
 *  - barre haute : `#btn-brosse`, `#btn-gomme`, `#btn-selection`,
 *    `#btn-transform` (tools.ts ~876-897) ; `#btn-ciseaux` et `#btn-cutter`
 *    dans la barre de Sélection depuis la TB (`choisirCoupe`) ;
 *  - bibliothèque de brosses : `#brosses .grille button`, une par `BrushKind`,
 *    reconnaissable à son `title` (`BRUSHES[kind].title`, tools.ts ~1139-1152) ;
 *  - barre de sélection : DEUX conteneurs `[data-barre]` depuis le constat n°31
 *    (`sel-selection` sous S, `sel-transform` sous V) plus le menu `#sel-plus` ;
 *    `cliquerBarreSelection` ouvre le bon avant de cliquer, jamais à l'aveugle ;
 *  - onglets de mode : `#btn-sel-mode-<id>` dérivés de `SEL_MODES`
 *    (tools.ts ~903-910), visibles seulement sous l'outil de sélection
 *    (`syncSelectionBar`, main.ts ~3005) ;
 *  - sidebar : `#curseur-taille`, `#curseur-opacite`, `#btn-epaisseur`.
 *
 * ENTORSE ASSUMÉE, et une seule : `etat()` LIT `window.__encre` (compte de
 * traits, sélection, découpes en attente). C'est de l'OBSERVATION, jamais de la
 * commande — aucune fonction de ce fichier ne pilote l'app autrement que par un
 * clic, une touche ou un pointeur. Tout ce qui peut se lire dans le DOM s'y lit
 * (l'outil actif se lit sur la CLASSE du bouton, pas sur `tools.tool`, et les
 * deux sont rendus côte à côte pour qu'une divergence se voie).
 */

import { bitsModif, frame, outilCourant, refermerApresTuile, refuserPortProtege, taperCarte } from './harnais.mjs'
import { choisirCoupe } from './barre-pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'

/**
 * LA BASE D'UNE PAGE, relue sur la page elle-même (origine + chemin, sans la
 * requête) : celle que `ouvrir({ base })` lui a donnée.
 *
 * ⚠️ `recharger` rechargeait sur `ENCRE_URL`, pas sur la base de la page. Un
 * banc qui ouvre ses pages par `ouvrir({ base })` sans poser `ENCRE_URL` — deux
 * serveurs, arbre et témoin, dans un même processus : c'est la seule façon —
 * repartait donc en SILENCE sur 5173, le serveur de dev de Reda (trois fois
 * pendant A38, le 30/09 ; profil de navigateur séparé et `?seed=1`, donc sans
 * dommage, mais par chance). La page sait où elle est : c'est elle qui fait
 * foi. `ENCRE_URL` ne sert plus qu'à une page qui n'a encore rien chargé.
 */
function baseDe(page) {
  const u = new URL(page.url())
  return u.protocol === 'http:' || u.protocol === 'https:' ? u.origin + u.pathname : BASE
}

/* ───────────────────────── remise à zéro ───────────────────────── */

/**
 * REPART D'UN DOCUMENT NEUF, sans changer de navigateur ni de session CDP.
 *
 * `?seed=N` avec N ≥ 1 coupe la persistance (main.ts : `persist.enabled =
 * false`) — c'est le SEUL régime où un banc peut dessiner sans écrire dans le
 * document de Reda. `?seed=0` ne le ferait PAS : le compteur retombe à zéro et
 * l'app charge IndexedDB comme au démarrage normal.
 *
 * Recharge sur la base de la PAGE (cf. `baseDe`), jamais sur un port protégé
 * (cf. `refuserPortProtege`, harnais).
 */
export async function recharger(page, { query = '?seed=1' } = {}) {
  const base = baseDe(page)
  refuserPortProtege(base, 'recharger')
  await page.goto(base + query, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null,
    null, { timeout: 20000 })
  await frame(page, 2)
}

/* ───────────────────────── outils ───────────────────────── */

/** Noms d'usage → ce qu'il faut cliquer, et le `ToolKind` attendu en retour. */
/**
 * ⚠️ LE TITRE EST EXACT, JAMAIS UN PRÉFIXE, et c'est un correctif : le
 * sélecteur était `[title^="…"]`, or depuis B2 la bibliothèque porte seize
 * brosses et TROIS titres commencent par « Stylo » (Stylo (p), Stylo technique
 * (t), Stylo bille) comme trois par « Pinceau » (Pinceau (b), Pinceau souple,
 * Pinceau sec). Seul l'ordre de `BRUSHES` — donc l'ordre du DOM, que rien
 * n'asserte — faisait tomber `page.click` sur la bonne tuile ; réordonner la
 * table aurait silencieusement changé l'outil de tous les bancs qui passent
 * par ici. Les titres sont ceux de `BRUSHES` (src/tools.ts), parenthèse de
 * raccourci comprise.
 */
const OUTILS = {
  stylo: { via: 'brosse', kind: 'pen', titre: 'Stylo (p)' },
  pinceau: { via: 'brosse', kind: 'paint', titre: 'Pinceau (b)' },
  technique: { via: 'brosse', kind: 'tech', titre: 'Stylo technique (t)' },
  surligneur: { via: 'brosse', kind: 'highlight', titre: 'Surligneur (h)' },
  // D1 du moteur de brosses : le premier trait DOUX.
  aerographe: { via: 'brosse', kind: 'aerographe', titre: 'Aérographe' },
  // Grain d'usine 1 : son ruban vif porte le shader de grain des meshes.
  fusain: { via: 'brosse', kind: 'fusain', titre: 'Fusain' },
  // banc:pdf-union : le Crayon (fin, grain) et le Marqueur (embout plat).
  crayon: { via: 'brosse', kind: 'crayon', titre: 'Crayon sec' },
  marqueur: { via: 'brosse', kind: 'marqueur', titre: 'Marqueur' },
  gomme: { bouton: '#btn-gomme', kind: 'eraser' },
  selection: { bouton: '#btn-selection', kind: 'lasso' },
  lasso: { bouton: '#btn-selection', kind: 'lasso' },
  transform: { bouton: '#btn-transform', kind: 'lasso' },
  // TB : onglets de la barre de Sélection (`choisirCoupe`, barre-pilote.mjs).
  ciseaux: { via: 'coupe', bouton: '#btn-ciseaux', kind: 'scissors' },
  cutter: { via: 'coupe', bouton: '#btn-cutter', kind: 'cut' },
}

/**
 * L'OUTIL DEMANDÉ EST-IL DÉJÀ CELUI QU'ON A ? (T7)
 *
 * ⚠️ C'EST LA LEÇON n°145 REJOUÉE DANS L'AUTRE SENS. Un second tap sur l'outil
 * ACTIF a désormais un SENS pour la sélection : il la QUITTE (motif Procreate,
 * `tools.ts`, correctif du constat C.12 de Reda). Un banc qui rappelait
 * `choisirOutil('selection')` alors que l'outil l'était déjà se retrouvait donc
 * sous la BROSSE et mesurait ensuite des gestes qui n'ont pas eu lieu — mesuré :
 * une contre-preuve du banc `selection-sortie` est passée de « TOMBE » à
 * « PASSE — BANC COMPLAISANT » sur ce seul changement.
 *
 * Le helper VÉRIFIE donc l'état ATTEINT au lieu de supposer l'effet d'un clic
 * (leçon n°83) : si l'état est déjà là, il ne clique pas. La BARRE fait partie
 * de l'état pour `selection`/`transform`, qui mènent au même `ToolKind` et à
 * deux écrans (constat n°31) : sans elle, demander « transform » depuis S ne
 * ferait rien.
 */
async function outilDejaAtteint(page, nom, o) {
  const etatOutil = await page.evaluate(() => ({
    tool: window.__encre.tools.tool,
    barre: window.__encre.tools.selBarre,
  }))
  if (etatOutil.tool !== o.kind) return false
  if (o.kind !== 'lasso') return true
  return etatOutil.barre === (nom === 'transform' ? 'transform' : 'selection')
}

const visible = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }, sel)

/**
 * CHOISIT UN OUTIL par la barre haute (et par la bibliothèque pour les brosses).
 *
 * Les quatre brosses ne sont PAS sur la barre : `#btn-brosse` rend la dernière
 * brosse utilisée, et c'est un SECOND tap qui ouvre la bibliothèque (geste
 * Procreate, tools.ts ~882-889). D'où la boucle : on tape jusqu'à ce que le
 * popover soit ouvert, on choisit, on referme par le même bouton.
 *
 * Rend le `ToolKind` que le modèle porte APRÈS le clic — l'appelant compare, il
 * ne suppose pas.
 */
export async function choisirOutil(page, nom) {
  const o = OUTILS[nom]
  if (o === undefined) throw new Error(`outil inconnu : ${nom} (connus : ${Object.keys(OUTILS).join(', ')})`)
  if (o.via === 'brosse') {
    /**
     * TG : panneau ouvert SOUS LA GOMME, il ne montre que la carte Gomme — taper
     * la carte d'une brosse y attendrait un bouton caché. Un tap sur la Brosse
     * rend la dernière brosse, et le même panneau montre alors ses cartes.
     */
    if ((await visible(page, '#brosses')) && (await outilCourant(page)) === 'eraser') {
      await page.click('#btn-brosse')
      await page.waitForTimeout(120)
    }
    for (let i = 0; i < 3 && !(await visible(page, '#brosses')); i++) {
      await page.click('#btn-brosse')
      await page.waitForTimeout(120)
    }
    if (!(await visible(page, '#brosses'))) throw new Error('la bibliothèque de brosses ne s’ouvre pas')
    const avant = await outilCourant(page)
    await taperCarte(page, o.titre)
    await page.waitForTimeout(80)
    // Refermer : sous une brosse ACTIVE, `#btn-brosse` bascule le popover — sauf
    // si la tuile tapée ÉTAIT l'active : le Studio s'est ouvert, plein écran
    // depuis UI-2, et Échap le referme (`refermerApresTuile`).
    await refermerApresTuile(page, avant)
    await page.waitForTimeout(120)
  } else if (o.via === 'coupe') {
    if (!(await outilDejaAtteint(page, nom, o))) await choisirCoupe(page, o.bouton)
  } else if (!(await outilDejaAtteint(page, nom, o))) {
    await page.click(o.bouton)
    await page.waitForTimeout(120)
    /**
     * UN SECOND TAP SUR UN OUTIL DÉJÀ ACTIF OUVRE SON POPOVER (`tools.ts`, geste
     * Procreate), et depuis le constat n°32 (d664bf5) le premier geste sur le
     * canvas est DÉPENSÉ à le refermer sans dessiner : un banc qui rappelle
     * `choisirOutil` sur l'outil courant mesurait alors un geste qui n'a pas eu
     * lieu (banc:gomme-destructive, 2 faux KO pendant deux jours — bissection du
     * 04/09). On referme ici ce que le tap vient d'ouvrir — ceinture gardée pour
     * le cas où l'état lu ci-dessus et l'état réel divergeraient.
     */
    if (await visible(page, '#brosses')) {
      await page.click(o.bouton)
      await page.waitForTimeout(120)
    }
  }
  await frame(page, 2)
  return page.evaluate(() => window.__encre.tools.tool)
}

/* ───────────────────────── mode de sélection ───────────────────────── */

/**
 * CHOISIT LE MODE DE SÉLECTION par son onglet.
 *
 * Les onglets ne vivent que sous l'outil de sélection : la fonction REFUSE
 * plutôt que de cliquer dans le vide — un mode réglé sur un onglet invisible
 * serait un état affirmé sans preuve (leçon n°48).
 */
export async function choisirModeSelection(page, mode) {
  // Repliée en pastille (U11), la barre cache ses onglets : on la déplie d'abord.
  await deplierBarreSelection(page)
  if (!(await visible(page, '#sel-modes'))) {
    throw new Error('les onglets de mode sont cachés : choisis d’abord l’outil de sélection')
  }
  const sel = `#btn-sel-mode-${mode}`
  if ((await page.$(sel)) === null) throw new Error(`mode de sélection inconnu : ${mode}`)
  await page.click(sel)
  await page.waitForTimeout(80)
  return page.evaluate(() => window.__encre.tools.selMode)
}

/* ───────────────────── barre de sélection ───────────────────── */

/**
 * DÉPLIE LA BARRE DE SÉLECTION SI ELLE EST REPLIÉE EN PASTILLE (U11) — par le
 * VRAI contrôle, un clic sur `#sel-pastille`, comme une main le ferait.
 *
 * Depuis U11, une sélection (ou une pointe) SOUS la barre la replie en pastille
 * « S ▴ » : ses boutons sont alors `display: none`, et un `page.click` attendrait
 * 30 s un bouton qui n'est pas là (E40 et R11 l'ont fait). C'est LE helper
 * unique que tout accès à la barre appelle d'abord — `cliquerBarreSelection` le
 * fait lui-même ; un parcours qui clique un bouton de la barre à la main
 * l'appelle avant. Barre dépliée (ou app d'avant U11, sans pastille) : rien.
 *
 * Il REFUSE plutôt que de laisser croire : une barre encore repliée après le
 * clic est une erreur nommée (leçon n°48 — un état affirmé sans preuve).
 * Rend `true` si un dépliage a eu lieu.
 */
export async function deplierBarreSelection(page) {
  const repliee = () =>
    page.evaluate(() => document.getElementById('selection-bar')?.classList.contains('repliee') === true)
  if (!(await repliee())) return false
  await page.click('#sel-pastille')
  await frame(page, 2)
  if (await repliee()) throw new Error('la barre de sélection reste repliée après un clic sur sa pastille')
  return true
}

/**
 * ATTEINT UN BOUTON DE LA BARRE DE SÉLECTION, OÙ QU'IL VIVE (constat n°31).
 *
 * Depuis les deux barres, un bouton n'est plus forcément sous les yeux : les
 * onglets et les commandes de la BOÎTE vivent sous l'outil Transformation (V),
 * et l'ordre / les groupes / le verrou / Simplifier / « Même… » vivent dans le
 * menu « Plus ⋯ ». Un `page.click` direct échouerait — et il aurait raison : le
 * bouton n'est pas là.
 *
 * La fonction fait donc ce qu'une main fait : elle regarde si le bouton est
 * visible, sinon elle DEMANDE au DOM dans quel conteneur il vit
 * (`[data-barre]`) et ouvre ce conteneur par son vrai contrôle — `#btn-transform`
 * pour la barre de transformation, `#btn-sel-plus` pour le menu. Elle ne devine
 * rien : si le bouton reste invisible, elle REFUSE plutôt que de cliquer dans le
 * vide (leçon n°48 — un état affirmé sans preuve).
 *
 * En mode « classique » (préférence `barreSelection`), tout est déjà à plat :
 * la première branche suffit et rien n'est ouvert.
 *
 * Rend « direct », « transform » ou « plus » — par où il a fallu passer.
 * Une barre REPLIÉE en pastille (U11) est d'abord dépliée par sa pastille.
 */
export async function cliquerBarreSelection(page, id) {
  await deplierBarreSelection(page)
  const vis = () =>
    page.evaluate((k) => {
      const el = document.getElementById(k)
      if (el === null) return false
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    }, id)
  if (await vis()) {
    await page.click(`#${id}`)
    await frame(page, 2)
    return 'direct'
  }
  const barre = await page.evaluate((k) => {
    const el = document.getElementById(k)
    const c = el === null ? null : el.closest('[data-barre]')
    return c === null ? null : c.dataset.barre
  }, id)
  /**
   * ⚠️ ON N'OUVRE LA BARRE DE TRANSFORMATION QUE SI ELLE N'EST PAS DÉJÀ CHOISIE
   * (T7). Re-taper le bouton de la barre déjà ouverte QUITTE l'outil désormais
   * (motif Procreate, correctif du constat C.12) : quand `selBarre` vaut déjà
   * « transform » pendant que `syncSelectionBar` MONTRE « Sélection » — sa
   * divergence documentée pour V sans sélection —, le clic nu refermait l'outil
   * et ce helper levait « reste invisible après ouverture », en accusant la
   * barre. Le helper LIT l'état avant d'agir, comme `choisirOutil` (leçon n°83).
   * Si le bouton reste invisible malgré la bonne barre, le refus ci-dessous est
   * le bon verdict : il n'y a rien à ouvrir.
   */
  if (barre === 'transform') {
    const dejaV = await page.evaluate(() => window.__encre.tools.selBarre === 'transform')
    if (!dejaV) await page.click('#btn-transform')
  } else if (barre === 'plus') await page.click('#btn-sel-plus')
  else throw new Error(`#${id} est invisible et hors des deux barres (conteneur « ${barre} »)`)
  await page.waitForTimeout(140)
  if (!(await vis())) {
    throw new Error(`#${id} reste invisible après ouverture du conteneur « ${barre} »`)
  }
  await page.click(`#${id}`)
  await frame(page, 2)
  return barre
}

/* ───────────────────────── curseurs ───────────────────────── */

/**
 * RÈGLE UN CURSEUR de la sidebar, au pointeur puis aux flèches.
 *
 * Les deux curseurs sont VERTICAUX (`writing-mode: vertical-lr; direction:
 * rtl`, index.html ~653) : le MAXIMUM est en HAUT. Le clic place la valeur à
 * un cran près, les flèches finissent — et les flèches sont un contrôle réel,
 * qui émet le MÊME événement `input` qu'un glissement (c'est lui que
 * `tools.ts` écoute). Le sens des flèches est MESURÉ, pas supposé : un
 * `direction: rtl` peut l'inverser d'une version de Chrome à l'autre.
 *
 * Aucune écriture de `.value` : ce serait la seule façon de régler un curseur
 * sans que la sidebar le sache.
 */
async function reglerCurseur(page, sel, cible) {
  const info = await page.evaluate((s) => {
    const e = document.querySelector(s)
    const b = e.getBoundingClientRect()
    return { x: b.x, y: b.y, w: b.width, h: b.height, min: +e.min, max: +e.max, step: +e.step || 1, on: !e.disabled }
  }, sel)
  if (!info.on) throw new Error(`${sel} est désactivé sous l’outil courant`)
  const v = Math.max(info.min, Math.min(info.max, cible))
  const frac = 1 - (v - info.min) / (info.max - info.min)
  await page.mouse.click(info.x + info.w / 2, info.y + Math.max(1, Math.min(info.h - 1, info.h * frac)))
  const lire = () => page.evaluate((s) => +document.querySelector(s).value, sel)
  const eps = info.step / 2
  let cur = await lire()
  if (Math.abs(cur - v) <= eps) return cur
  // Sens des flèches, mesuré une fois sur le curseur lui-même.
  const avant = cur
  await page.keyboard.press('ArrowUp')
  const apres = await lire()
  const hausse = apres > avant ? 'ArrowUp' : 'ArrowDown'
  const baisse = hausse === 'ArrowUp' ? 'ArrowDown' : 'ArrowUp'
  cur = apres
  for (let g = 0; g < 400 && Math.abs(cur - v) > eps; g++) {
    await page.keyboard.press(cur < v ? hausse : baisse)
    const n = await lire()
    if (n === cur) break // butée : inutile d'insister
    cur = n
  }
  return cur
}

/** Taille de brosse, en px de dessin. Le curseur porte les bornes de la brosse
 * ACTIVE (`BRUSHES[kind]`) : régler 40 px sous le Stylo (max 12) rendra 12, et
 * c'est à l'appelant de le voir dans la valeur rendue. */
export const reglerTaille = (page, px) => reglerCurseur(page, '#curseur-taille', px)

/** Opacité de la brosse, dans [0,05 ; 1] (`OPACITE_DEF`). */
export const reglerOpacite = (page, v) => reglerCurseur(page, '#curseur-opacite', v)

/* ───────────────────────── verrou d'épaisseur ───────────────────────── */

/**
 * THICKNESS LOCK par son bouton (`#btn-epaisseur`), en s'appuyant sur son
 * `aria-pressed` — l'indicateur que l'utilisateur voit EST l'état lu.
 *
 * ⚠️ Le verrou est cuit dans le trait AU MOMENT OÙ IL EST POSÉ
 * (`StrokeRec.thicknessLocked`, main.ts ~11283) : le basculer après coup ne
 * change RIEN aux traits déjà là. Un banc qui veut un trait verrouillé doit
 * appeler ceci AVANT de dessiner.
 */
export async function verrouEpaisseur(page, actif) {
  const etatDu = () => page.evaluate(() => document.getElementById('btn-epaisseur').getAttribute('aria-pressed') === 'true')
  if ((await etatDu()) !== actif) {
    await page.click('#btn-epaisseur')
    await page.waitForTimeout(80)
  }
  await frame(page, 1)
  return etatDu()
}

/* ───────────────────────── lecture d'état ───────────────────────── */

/**
 * L'ÉTAT COURANT, en un objet court et lisible.
 *
 * `outil` vient du DOM (la classe que le bouton porte), `outilModele` de
 * `tools.tool` : les deux sont rendus pour qu'un écart entre ce que l'interface
 * MONTRE et ce que le modèle CROIT soit visible au lieu d'être arbitré en
 * silence. Même règle pour le mode de sélection.
 */
export async function etat(page) {
  return page.evaluate(() => {
    const cls = (id, c) => {
      const el = document.getElementById(id)
      return el !== null && el.classList.contains(c)
    }
    let outil = null
    if (cls('btn-gomme', 'actif')) outil = 'gomme'
    // Les DEUX boutons décrivent le même outil et deux barres (constat n°31) :
    // la pastille dit désormais LAQUELLE est ouverte, jamais « le lasso est
    // actif » sur les deux. `outil` reste donc « selection » dans les deux cas —
    // c'est l'outil, pas la barre, que ce champ nomme.
    // Ciseaux et Cutter AVANT la pastille S (TB) : leurs onglets vivent dans
    // la barre de Sélection, qui reste ouverte — et S allumé — sous eux.
    else if (cls('btn-ciseaux', 'actif')) outil = 'ciseaux'
    else if (cls('btn-cutter', 'actif')) outil = 'cutter'
    else if (cls('btn-selection', 'ouvert') || cls('btn-transform', 'ouvert')) outil = 'selection'
    else if (cls('btn-brosse', 'actif')) outil = 'brosse'
    let modeDom = null
    for (const b of document.querySelectorAll('#sel-modes button[id^="btn-sel-mode-"]')) {
      if (b.classList.contains('actif')) modeDom = b.id.replace('btn-sel-mode-', '')
    }
    const st = window.__encre.state()
    const att = window.__encre.decoupeEnAttente()
    return {
      outil,
      outilModele: window.__encre.tools.tool,
      // LA BARRE, lue sur le DOM (le bouton allumé) ET sur le modèle, comme
      // l'outil et le mode juste à côté : un écart entre ce que l'interface
      // montre et ce que le modèle croit doit se VOIR (constat n°31).
      barre: document.getElementById('btn-transform').classList.contains('ouvert')
        ? 'transform'
        : document.getElementById('btn-selection').classList.contains('ouvert')
          ? 'selection'
          : null,
      barreModele: window.__encre.tools.selBarre,
      mode: modeDom,
      modeModele: window.__encre.tools.selMode,
      taille: +document.getElementById('curseur-taille').value,
      opacite: +document.getElementById('curseur-opacite').value,
      verrou: document.getElementById('btn-epaisseur').getAttribute('aria-pressed') === 'true',
      // VÉRITÉ DOCUMENT (leçon n°48) : `strokes[]` moins les effacés, jamais un
      // compte de meshes ou de chunks.
      traits: window.__encre.strokes.filter((s) => !s.deleted).length,
      selection: st.selection,
      enAttente: st.decoupesEnAttente,
      transverses: att.filter((d) => d.transverse).length,
      chemin: st.cheminOuvert === null ? null : st.cheminOuvert.sommets,
    }
  })
}

/* ───────────────────────── gardes de geste ───────────────────────── */

/**
 * LE GESTE VA-T-IL BIEN SUR LE CANVAS ? — garde de prémisse pour tout tracé.
 *
 * Les popovers, la barre haute, la sidebar et la barre de sélection sont des
 * éléments DOM posés PAR-DESSUS le canvas : un geste qui les traverse ne va pas
 * au dessin, et le banc mesurerait alors l'absence d'un trait qu'il croit avoir
 * tracé. On interroge donc `elementFromPoint` sur les points du geste.
 *
 * Rend `null` si tout est libre, sinon la description du premier obstacle.
 */
export async function obstacle(page, pts) {
  // Douze points RÉPARTIS, pas trois : une barre d'actions qui n'apparaît qu'au
  // milieu d'un lasso (elle naît avec la sélection) se logeait exactement entre
  // le point du milieu et celui de la fin.
  const k = Math.min(pts.length, 12)
  const echantillon = []
  for (let i = 0; i < k; i++) echantillon.push(pts[Math.round((i * (pts.length - 1)) / Math.max(1, k - 1))])
  return page.evaluate((liste) => {
    for (const [x, y] of liste) {
      const el = document.elementFromPoint(x, y)
      if (el === null) return `(${x}, ${y}) : hors fenêtre`
      if (el.tagName !== 'CANVAS') {
        return `(${x}, ${y}) : ${el.tagName}${el.id ? '#' + el.id : ''} couvre le canvas`
      }
    }
    return null
  }, echantillon.map(([x, y]) => [Math.round(x), Math.round(y)]))
}

/** Le polygone d'un lasso, échantillonné arête par arête — un vrai tracé, pas
 * quatre sommets téléportés. Le dernier point revient sur le premier : le lasso
 * se referme comme sous la main. */
export function contour(sommets, parArete = 12) {
  const out = []
  for (let i = 0; i + 1 < sommets.length; i++) {
    const [x0, y0] = sommets[i]
    const [x1, y1] = sommets[i + 1]
    for (let k = i === 0 ? 0 : 1; k <= parArete; k++) {
      const u = k / parArete
      out.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 0.5])
    }
  }
  return out
}

/**
 * MAINTIENT LA POINTE POSÉE, en tremblant — le geste qui fait mordre QuickShape.
 *
 * Un `pointermove` de 1 px (sous `QS_IMMOBILE_PX` = 3, donc l'horloge
 * d'immobilité ne repart pas) toutes les `trembleMs`, ce qu'un stylet posé
 * produit naturellement. L'espacement est SOUS `QS_PRESENCE_MS` (100 ms) : c'est
 * la condition « la pointe est encore là », et un banc dont la cadence la
 * raterait déclarerait QuickShape cassé par sa propre lenteur. 15 ms = 6,7× de
 * marge, ce qui tient sur le MacBook Air 8 Go chargé (le plancher de conception).
 *
 * ⚠️ `modif` est porté par CHAQUE événement, pas seulement le premier : les
 * modificateurs de l'édition de forme sont lus sur l'ÉVÉNEMENT (comme ⇧/⌥ du
 * marquee et ⌥ du cutter), donc un banc qui ne les porterait qu'au posé ne
 * testerait rien.
 *
 * Déplacée depuis `banc-quickshape.mjs` (tas 2, Task 1) : elle y était locale et
 * cinq bancs en avaient besoin.
 */
export async function maintenirPointe(cdp, x, y, dureeMs, o = {}) {
  const { type = 'pen', modif = {}, trembleMs = 15 } = o
  const m = bitsModif(modif)
  const t0 = Date.now()
  for (let i = 0; Date.now() - t0 < dureeMs; i++) {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', button: 'left', buttons: 1, clickCount: 1,
      pointerType: type, modifiers: m, x: x + (i % 2), y, force: 0.5,
    })
    await new Promise((r) => setTimeout(r, trembleMs))
  }
}

/** UN SEUL mouvement de la pointe posée, modificateurs compris — l'édition
 * d'une forme cristallisée se pilote par là. */
export async function bougerPointe(cdp, x, y, o = {}) {
  const { type = 'pen', modif = {}, pression = 0.5 } = o
  const m = bitsModif(modif)
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseMoved', button: 'left', buttons: 1, clickCount: 1,
    pointerType: type, modifiers: m, x, y, force: pression,
  })
}

/**
 * RÈGLE L'ACCROCHAGE DE LA BOÎTE PAR SES RÉGLAGES (étude UI 4 § 3.1), et VÉRIFIE
 * que ça a pris.
 *
 * Depuis la barre Transformation à deux étages, `btn-sel-magnet` OUVRE le popover
 * « Réglages » (`#sel-accrochage`) : deux interrupteurs — `magnetisme` (crans de
 * 15° à la rotation) et `accrochage` (guides bleus et jaunes du glissement) — et
 * la `distance` (px écran). On passe par LEUR chemin : le `pointerdown` que la
 * table des boutons écoute ouvre le popover, un `click` sur l'interrupteur
 * déclenche son `change` (le curseur, son `input` puis son `change`, celui qui
 * persiste), et le popover est refermé
 * s'il a été ouvert ici. Pointe posée, l'ouverture comme la bascule sont
 * REFUSÉES par l'app : l'état rendu est alors l'état d'avant, et `ok` est faux.
 *
 * ⚠️ Les réglages s'ÉCRIVENT dans `localStorage` : ils survivent au rechargement
 * et se partagent entre bancs du même port. Tout banc qui les allume doit les
 * éteindre dans son `finally` (leçon n°102).
 *
 * Rend `{ ok, etat }`, `etat` lu par `__encre.accrochage()`.
 */
export async function reglerAccrochage(page, vise) {
  return page.evaluate((v) => {
    const E = window.__encre
    const btn = document.getElementById('btn-sel-magnet')
    const pop = document.getElementById('sel-accrochage')
    if (btn === null || pop === null) return { ok: false, etat: null }
    const lire = () => {
      const a = E.accrochage()
      return { magnetisme: a.magnetisme, accrochage: a.accrochageBoite, distance: a.seuilBoitePx }
    }
    const ouvertAvant = pop.classList.contains('ouvert')
    if (!ouvertAvant) btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    const basculer = (id, veut) => {
      const el = document.getElementById(id)
      if (el !== null && el.checked !== veut) el.click()
    }
    if (v.magnetisme !== undefined) basculer('sel-acc-magnet', v.magnetisme)
    if (v.accrochage !== undefined) basculer('sel-acc-snap', v.accrochage)
    if (v.distance !== undefined) {
      const d = document.getElementById('sel-acc-dist')
      if (d !== null) {
        d.value = String(v.distance)
        d.dispatchEvent(new Event('input', { bubbles: true }))
        // …puis le `change` du lâcher, qui seul l'écrit au disque.
        d.dispatchEvent(new Event('change', { bubbles: true }))
      }
    }
    if (!ouvertAvant && pop.classList.contains('ouvert')) btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    const etat = lire()
    const ok = (v.magnetisme === undefined || etat.magnetisme === v.magnetisme) &&
      (v.accrochage === undefined || etat.accrochage === v.accrochage) &&
      (v.distance === undefined || etat.distance === v.distance)
    return { ok, etat }
  }, vise)
}

/**
 * L'ANCIEN AIMANT UNIQUE (vague 6, T19) : allumer ou éteindre « le magnétisme »
 * voulait dire, avant la scission, la rotation par crans ET l'accrochage de la
 * boîte. Ce raccourci règle LES DEUX, par les réglages (`reglerAccrochage`), et
 * rend `etat` = l'accrochage de la boîte (ce que les bancs de glissement
 * mesurent) ; `ok` exige les deux.
 */
export async function reglerMagnetisme(page, on) {
  const r = await reglerAccrochage(page, { magnetisme: on, accrochage: on })
  return { ok: r.ok, etat: r.etat === null ? null : r.etat.accrochage }
}

/* ───────────────────────── panneau Couleurs ───────────────────────── */

/**
 * DÉTACHE le panneau Couleurs, ouvert dans son dock. Bloc 7, Couleurs T3 : le
 * bouton ⇱ a laissé la place à une POIGNÉE qu'on tire (plus de 12 px). Ce même
 * appel joue les deux arbres d'un A/B — le ⇱ là où il existe encore, la poignée
 * tirée de 60 px sinon — pour qu'un banc de non-régression compare la même
 * chose de part et d'autre. Rend après le relâché.
 */
export async function detacherCouleurs(page) {
  const bouton = page.locator('#palette .cc-detacher')
  if ((await bouton.count()) > 0) {
    await bouton.click()
    return
  }
  const z = await page.locator('#palette .cc-poignee').boundingBox()
  if (z === null) throw new Error('detacherCouleurs : ni ⇱ ni poignée rendus — le panneau Couleurs est-il ouvert et rattaché ?')
  const x = z.x + z.width / 2
  const y = z.y + z.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 40, y + 40, { steps: 6 })
  await page.mouse.up()
}

/**
 * Le CHAMP HEXADÉCIMAL du panneau Couleurs, rendu visible, et son sélecteur.
 * Il vivait dans l'en-tête ; depuis le bloc 7 (Couleurs T3) il vit dans
 * l'onglet Valeur — on y passe s'il le faut. Même appel pour la base et le
 * patch d'un A/B. Rend `null` si aucun champ n'est rendu.
 */
export async function champHexCouleurs(page) {
  const enTete = '#selecteur-couleur .cc-entete input[type="text"]'
  const valeur = '#selecteur-couleur input[title^="Code hexadécimal"]'
  const vu = (s) => page.evaluate((sel) => [...document.querySelectorAll(sel)].some((e) => e.getBoundingClientRect().width > 0), s)
  if (await vu(enTete)) return enTete
  const onglet = page.locator('#selecteur-couleur .cc-onglets button', { hasText: 'Valeur' })
  if ((await onglet.count()) > 0) {
    await onglet.first().click()
    await frame(page, 2)
  }
  return (await vu(valeur)) ? valeur : null
}
