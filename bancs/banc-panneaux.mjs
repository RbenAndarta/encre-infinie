/**
 * BANC DES PANNEAUX — bloc 7, T2 : « tout panneau tient dans l'écran ».
 *
 * Reda (audit des 27 captures, 05/10) : contenu du Studio hors cadre, onglets
 * d'Actions qui défilent avec le contenu, bibliothèque de brosses et modes de
 * fusion plus hauts que l'écran. La phase A de Codex (05/10, HEAD c1b02d8) l'a
 * mesuré surface par surface ; ce banc en est la version rejouable, et il
 * ajoute le mode GAUCHER partout (la Fusion s'y ouvrait à x = −200).
 *
 * POUR CHAQUE SURFACE OUVERTE PAR SON VRAI CHEMIN, à 1320×840 ET 1470×800,
 * droitier ET gaucher :
 *  · CADRE — la boîte de la surface tient dans la fenêtre, 8 px de marge (0
 *    pour les surfaces plein écran, l'union des six boutons pour le QuickMenu) ;
 *  · DEHORS — aucun nœud VISIBLE hors de la fenêtre, avant comme après le
 *    défilement. « Visible » = sa boîte coupée par chaque ancêtre qui écrête :
 *    un enfant légitimement hors vue d'une liste défilante n'est pas un débord,
 *    et le `overflow: hidden` de `body` n'est PAS compté comme un écrêtage (il
 *    cacherait n'importe quel débord de la fenêtre — Codex l'avait relevé) ;
 *  · ATTEINT — chaque ascenseur de la surface défilé jusqu'en bas, la dernière
 *    commande de chacun (et de la surface) est ENTIÈREMENT visible : la fin est
 *    joignable par défilement INTERNE, jamais par le défilement de la page ;
 *  · EN-TÊTES — titre, onglets, croix, pied nommés par le cas restent visibles
 *    en bas du défilement ;
 *  · POINTE — pour les surfaces ancrées à un bouton : la flèche (le `::before`
 *    de la surface, sa position CALCULÉE, marge comprise) vise le centre du
 *    bouton à ±4 px, et elle est du côté du bouton ;
 *  · PAGE — le document ne défile jamais ;
 *  · EN LARGEUR — aucune commande coupée par un ancêtre qui écrête, aucune
 *    boîte qui défile de côté ;
 *  · REPOS — panneau ouvert et stabilisé, 30 frames sans une seule mutation de
 *    `style`/`data-pointe` dans la surface ni écriture de la pose (la sonde de
 *    boucle : un livelock est masqué par le budget d'une frame) ;
 *  · DÉCOR — chaque décor annoncé est VÉRIFIÉ (24 tuiles de plus, 30 calques,
 *    40 repères, 17 documents, un ascenseur là où il doit déborder), sinon le
 *    cas échoue net (leçon n°202).
 *
 * Les onglets du Hub sont NOMMÉS (« rouge connu ») au lieu d'être donnés verts —
 * voir `CONNUS` : des contenus plus larges que leur panneau d'avant la T2.
 *
 * UN TRAIT sous la fenêtre Couleurs détachée (elle reste ouverte quand on
 * dessine) : zéro pose, zéro écriture, zéro mutation pendant les `pointermove`
 * (`__encre.placement`, plus un observateur de mutations).
 *
 * CONTRE-PREUVES (leçon n°95) — sur Calques à 30 calques, aux deux tailles : le
 * témoin passe, puis cinq sabotages DOM temporaires DOIVENT tomber — panneau
 * déplacé à −12 px (cadre), pointe décalée de 12 px (pointe), en-tête poussé de
 * −200 px (en-têtes), dernier contrôle de la liste caché sous `overflow:
 * hidden` (atteint : cacher n'est pas tenir) — les huit de la phase A —, et un
 * rAF qui réécrit le style à chaque frame (repos). Sous le trait, un `resize`
 * dispatché en plein geste doit faire compter une pose à la sonde.
 *
 *   ASCENSEURS_VISIBLES=1           la passe aux barres classiques de 15 px
 *
 *   ENCRE_URL=http://127.0.0.1:44xx npm run banc:panneaux
 *   ONLY=brosses,fusion …           ne joue que ces cas
 *   MAINS=droite                    une seule main (défaut : droite,gauche)
 *   CONTRE_PREUVES=0                sans les contre-preuves (un second passage)
 *   ENCRE_CAPTURES=dossier          deux captures par cas (ouvert, puis défilé en bas)
 *
 * Chrome HEADLESS, profil temporaire par configuration, localStorage vidé à
 * chaque chargement (puis la main et l'échelle de texte du cas, par la clé des
 * Préférences) : rien ne touche une session de Reda. Le serveur est servi à part
 * (ports 5173 et 4180 refusés, cf. `refuserPortProtege`).
 */

import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { jouer, refuserPortProtege } from './harnais.mjs'
import { detacherCouleurs } from './pilote.mjs'
import { ANCRE_REPERES, gestionParMenu, ouvrirGuides, ouvrirReperes, ouvrirStudio, ouvrirStyleTexte, ouvrirTexte } from './barre-pilote.mjs'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'
refuserPortProtege(BASE, 'banc-panneaux')
/** TP2 : la gestion des Repères est le MENU d'une carte (⚙ et `#reperes` retirés). */
const TP2 = await gestionParMenu(BASE)
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null
const MAINS = (process.env.MAINS ?? 'droite,gauche').split(',')
const TAILLES = [
  [1320, 840],
  [1470, 800],
]
const CAPTURES = process.env.ENCRE_CAPTURES ?? null
if (CAPTURES !== null) mkdirSync(CAPTURES, { recursive: true })
/**
 * LES ASCENSEURS VISIBLES. Playwright lance le headless avec `--hide-scrollbars` :
 * toutes les passes ordinaires mesurent donc des panneaux SANS gouttière, comme
 * un trackpad aux barres superposées. Une souris ou une Wacom, sous « afficher
 * les barres : toujours », en a une, qui mange la largeur du contenu.
 * Retirer l'option ne suffit pas — mesuré : le headless de macOS garde des
 * barres SUPERPOSÉES, gouttière 0. Cette passe impose donc des barres CLASSIQUES
 * de 15 px (la largeur d'une barre macOS « toujours affichée », le pire cas)
 * par une feuille injectée, et exige d'abord que la gouttière existe (sinon elle
 * ne prouverait rien).
 */
const ASCENSEURS = process.env.ASCENSEURS_VISIBLES === '1'
const PREFIXE = ASCENSEURS ? '[barres visibles] ' : ''
const BARRES_CLASSIQUES = `
  * { scrollbar-width: auto !important; scrollbar-color: auto !important; }
  ::-webkit-scrollbar { width: 15px !important; height: 15px !important; background: #ddd !important; }
  ::-webkit-scrollbar-thumb { background: #888 !important; }`

/* ───────────────────────────── les surfaces ───────────────────────────── */

async function selection(p) {
  await p.click('#btn-selection')
  await p.keyboard.press('Meta+a')
  await p.waitForTimeout(100)
}
/** Une sélection au LASSO (une zone nommée garde un CONTOUR : « tout
 * sélectionner » n'en a pas) — trois traits au pinceau, puis un tour au lasso,
 * au vrai pointeur. HAUT dans la fenêtre : la barre « classique » qui grandit
 * avec les zones ne doit pas atteindre la sélection (elle se replierait en
 * pastille, U11). */
async function selectionAuLasso(p) {
  for (let i = 0; i < 3; i++) {
    const x = 420 + i * 90
    await p.mouse.move(x, 140)
    await p.mouse.down()
    await p.mouse.move(x + 10, 180, { steps: 4 })
    await p.mouse.move(x, 220, { steps: 4 })
    await p.mouse.move(x + 8, 260, { steps: 4 })
    await p.mouse.up()
    await p.waitForTimeout(80)
  }
  await p.click('#btn-selection')
  await p.click('#btn-sel-mode-lasso')
  await p.mouse.move(370, 100)
  await p.mouse.down()
  for (const [x, y] of [[660, 100], [660, 300], [370, 300], [372, 105]]) await p.mouse.move(x, y, { steps: 12 })
  await p.mouse.up()
  await p.waitForTimeout(200)
  const n = await p.evaluate(() => window.__encre.selectionIds().length)
  if (n !== 3) throw new Error(`prémisse : 3 traits pris au lasso, ${n} mesuré(s)`)
}
/** Quatorze zones nommées par le vrai bouton « Zone… » (la boîte native est
 * remplacée : un banc ne peut pas y répondre). */
async function nommerZones(p, ouvrirMenu) {
  for (let i = 0; i < 14; i++) {
    await p.evaluate((n) => { window.prompt = () => n }, 'Zone nommée ' + i)
    if (ouvrirMenu && !(await p.evaluate(() => document.getElementById('sel-plus').classList.contains('ouvert')))) await p.click('#btn-sel-plus')
    await p.click('#btn-sel-zone')
  }
  const n = await p.evaluate(() => window.__encre.zones().length)
  if (n !== 14) throw new Error(`prémisse : 14 zones nommées, ${n} mesurée(s)`)
}
const parBouton = (nom, racine, bouton, entetes, o = {}) => ({ nom, racine, ancre: bouton, entetes, setup: (p) => p.click(bouton), ...o })
const actions = (onglet) => ({
  nom: 'actions-' + onglet,
  racine: '#actions',
  ancre: '#btn-actions',
  entetes: ':scope > .hub-onglets',
  setup: async (p) => {
    await p.click('#btn-actions')
    await p.click('#hub-tab-' + onglet)
  },
})
const couleurs = (onglet, detache) => ({
  nom: 'couleurs-' + onglet + (detache ? '-compagnon' : ''),
  racine: detache ? '#couleur-fenetre' : '#palette',
  ancre: detache ? null : '#btn-couleur',
  entetes: detache ? '.cf-barre, .cc-entete, .cc-onglets' : '.cc-entete, .cc-onglets',
  setup: async (p) => {
    await p.click('#btn-couleur')
    const i = { disque: 0, classique: 1, harmonie: 2, valeur: 3, palettes: 4 }[onglet]
    await p.locator('#selecteur-couleur .cc-onglets button').nth(i).click()
    if (detache) await detacherCouleurs(p)
  },
})
// TB : Guides et Texte s'ouvrent depuis Actions (Toile, Ajouter) et pointent sa clé.
const guides = (mode) => ({
  nom: 'guides-' + mode,
  racine: '#guides',
  ancre: '#btn-actions',
  entetes: '.pop-titre, :scope > .gd-modes',
  setup: async (p) => {
    await ouvrirGuides(p)
    await p.click('#gd-' + mode)
  },
})
/** Vingt-neuf calques de plus (30 en tout), par le crochet du bouton « ＋ ».
 * La PRÉMISSE se lit sur la pile, jamais supposée : un plafond de calques ou un
 * refus muet ferait jouer le cas sur un décor qui ne déborde pas. */
async function ajouterCalques(p) {
  await p.evaluate(() => { for (let i = 0; i < 29; i++) window.__encre.layerHooks.onAdd() })
  const n = await p.evaluate(() => window.__encre.stack.layers().length)
  if (n !== 30) throw new Error(`prémisse : 30 calques, ${n} mesuré(s)`)
}
const ajustActif = (effet) => ({
  nom: 'ajust-actif-' + effet,
  racine: '#ajust-barre',
  entetes: '#ajust-nom',
  setup: (p) => p.evaluate((e) => window.__encre.ajustOuvrir(e), effet),
})

const CAS = [
  // TL2 : le pied de la bibliothèque est parti (popover allégé) — son EN-TÊTE est
  // l'élément fixe ; le pied reste jugé sur un arbre d'avant.
  parBouton('brosses', '#brosses', '#btn-brosse', ':scope > .entete, :scope > .pied'),
  { nom: 'gomme', racine: '#brosses', ancre: '#btn-gomme', entetes: ':scope > .entete, :scope > .pied', setup: async (p) => { await p.click('#btn-gomme'); await p.click('#btn-gomme') } },
  {
    nom: 'brosses-24-perso',
    racine: '#brosses',
    ancre: '#btn-brosse',
    entetes: ':scope > .entete, :scope > .pied',
    asc: true,
    setup: async (p) => {
      const avant = await p.evaluate(() => document.querySelectorAll('#brosses .grille button').length)
      const nuls = await p.evaluate(() => {
        let n = 0
        for (let i = 0; i < 24; i++) if (window.__encre.tools.dupliquerBrosse() == null) n++
        return n
      })
      await p.click('#btn-brosse')
      const apres = await p.evaluate(() => document.querySelectorAll('#brosses .grille button').length)
      return { premisse: apres - avant === 24 && nuls === 0, mesure: `${apres - avant} tuile(s) de plus, ${nuls} duplication(s) refusée(s)` }
    },
  },
  { ...parBouton('brosses-texte160', '#brosses', '#btn-brosse', ':scope > .entete, :scope > .pied'), echelle: 1.6 },
  parBouton('calques', '#calques', '#btn-calques', '.entete, :scope > .pied'),
  {
    nom: 'calques-30',
    racine: '#calques',
    ancre: '#btn-calques',
    entetes: '.entete, :scope > .pied',
    asc: true,
    setup: async (p) => {
      await ajouterCalques(p)
      await p.click('#btn-calques')
    },
  },
  ...['disque', 'classique', 'harmonie', 'valeur', 'palettes'].flatMap((o) => [couleurs(o, false), couleurs(o, true)]),
  { ...couleurs('harmonie', false), nom: 'couleurs-texte160', echelle: 1.6 },
  { ...couleurs('valeur', false), nom: 'couleurs-valeur-texte160', echelle: 1.6 },
  { ...couleurs('valeur', true), nom: 'couleurs-valeur-compagnon-texte160', echelle: 1.6 },
  // TB : Ajouter et Toile, les deux onglets de tête.
  ...['ajouter', 'toile', 'partager', 'prefs', 'info', 'aide'].map(actions),
  { ...actions('prefs'), nom: 'actions-texte160', echelle: 1.6 },
  parBouton('ajust-menu', '#ajust', '#btn-ajust', '.pop-titre'),
  // TP1 : le panneau Repères s'ouvre par ⚙ de la pellicule, et pointe vers lui.
  // TP2 : il est retiré, la gestion est le MENU d'une carte (appui long, ici le
  // clic droit), qui pointe vers sa carte — même contrat de surface : le menu
  // d'un repère, et sa page « Ranger dans… » à QUARANTE dossiers, qui défile
  // DEDANS en gardant son en-tête (le pendant des 40 rangées d'avant).
  ...(TP2
    ? [
      {
        nom: 'reperes-menu',
        racine: '#pel-menu',
        ancre: ANCRE_REPERES,
        setup: async (p) => {
          await p.evaluate(() => { for (let i = 0; i < 3; i++) window.__encre.reperesOps.ajouter('Repère ' + i) })
          await ouvrirReperes(p)
          const m = await p.evaluate(() => document.getElementById('pel-menu')?.hidden === false && document.querySelector('#pel-defile [aria-expanded="true"]') !== null)
          return { premisse: m, mesure: m ? 'menu de carte ouvert' : 'menu de carte ABSENT' }
        },
      },
      {
        nom: 'reperes-ranger-40',
        racine: '#pel-menu',
        ancre: ANCRE_REPERES,
        entetes: '.pel-menu-tete',
        asc: true,
        setup: async (p) => {
          await p.evaluate(() => {
            const E = window.__encre
            for (let i = 0; i < 40; i++) {
              const r = E.reperesOps.ajouter('Repère ' + i)
              if (r !== null) E.reperesOps.nouveauDossier(r.id)
            }
          })
          await ouvrirReperes(p)
          await p.locator('#pel-menu button', { hasText: 'Ranger dans' }).first().click()
          const n = await p.evaluate(() => ({ dossiers: window.__encre.reperes().dossiers.length, rangees: document.querySelectorAll('#pel-menu .pel-menu-corps button').length }))
          return { premisse: n.dossiers >= 40 && n.rangees >= 42, mesure: `${n.dossiers} dossier(s), ${n.rangees} rangée(s)` }
        },
      },
    ]
    : [
      { nom: 'reperes-vide', racine: '#reperes', ancre: ANCRE_REPERES, entetes: '.pop-titre, .rep-barre', setup: (p) => ouvrirReperes(p) },
      {
        nom: 'reperes-40',
        racine: '#reperes',
        ancre: ANCRE_REPERES,
        entetes: '.pop-titre, .rep-barre',
        asc: true,
        setup: async (p) => {
          await p.evaluate(() => { for (let i = 0; i < 40; i++) window.__encre.reperesOps.ajouter('Repère ' + i) })
          await ouvrirReperes(p)
          const n = await p.evaluate(() => window.__encre.reperes().reperes.length)
          return { premisse: n >= 40, mesure: `${n} repère(s)` }
        },
      },
    ]),
  ...['aucun', 'symetrie', 'grille', 'iso', 'points', 'perspective'].map(guides),
  { ...guides('grille'), nom: 'guides-texte160', echelle: 1.6 },
  // TEXTE (étude UI 4 § 5, arbitrage (A) du lead) : armé, la surface du mode est le
  // COMPAGNON en haut au centre (le popover `#texte` ne se montre plus) ; en saisie,
  // le compagnon suit la boîte, et la feuille Style — le contenu de `#texte` — s'ouvre
  // par « Aa Style », posée BORD À BORD en bas (`plein`, sans pointe vers Actions).
  { nom: 'texte', racine: '#tx-compagnon', entetes: '.txc-consigne', setup: (p) => ouvrirTexte(p) },
  {
    nom: 'texte-compagnon',
    racine: '#tx-compagnon',
    entetes: '#tx-c-compte',
    setup: async (p) => {
      await p.evaluate(() => window.__encre.texteOps.pretes())
      await ouvrirTexte(p)
      await p.evaluate(() => {
        window.__encre.texteOps.ouvrir(650, 420)
        window.__encre.texteOps.taper('Exemple de texte')
      })
    },
  },
  {
    nom: 'texte-composition',
    racine: '#texte',
    plein: true,
    entetes: '.pop-titre, #tx-compte',
    setup: async (p) => {
      await p.evaluate(() => window.__encre.texteOps.pretes())
      await ouvrirTexte(p)
      await p.evaluate(() => {
        window.__encre.texteOps.ouvrir(650, 420)
        window.__encre.texteOps.taper('Exemple de texte')
      })
      await ouvrirStyleTexte(p)
    },
  },
  {
    nom: 'fusion',
    racine: '#blend-pop',
    // Calques T5 : Fusion n'est plus un popover qui POINTE sa lettre, c'est un
    // bloc DÉPLIÉ dans la liste, contre sa rangée — `depli` remplace la pointe
    // (le bloc collé au-dessus de la rangée réglée, liste défilée comprise).
    depli: true,
    entetes: '.libelle, input[type="range"]',
    setup: async (p) => {
      await p.click('#btn-calques')
      await p.locator('#calques .blend').first().click()
    },
  },
  {
    nom: 'fusion-30',
    racine: '#blend-pop',
    depli: true,
    entetes: '.libelle, input[type="range"]',
    asc: true,
    setup: async (p) => {
      await ajouterCalques(p)
      await p.click('#btn-calques')
      // La DERNIÈRE rangée de la liste défilée : la lettre la plus basse, dont
      // le bloc doit se déplier juste au-dessus.
      await p.evaluate(() => { const l = document.querySelector('#calques .rangées'); l.scrollTop = l.scrollHeight })
      await p.locator('#calques .rangées .blend').last().click()
    },
  },
  {
    nom: 'menu-calque',
    racine: '#calque-menu',
    setup: async (p) => {
      await p.click('#btn-calques')
      await p.locator('#calques .rangée').first().click({ button: 'right' })
    },
  },
  {
    nom: 'menu-calque-bas',
    racine: '#calque-menu',
    setup: async (p) => {
      await ajouterCalques(p)
      await p.click('#btn-calques')
      await p.evaluate(() => { const l = document.querySelector('#calques .rangées'); l.scrollTop = l.scrollHeight })
      await p.locator('#calques .rangées .rangée').last().click({ button: 'right' })
      // La dernière rangée était bien en BAS de la fenêtre (sinon le menu ne
      // risquait rien) : son clic droit tombe sous la moitié de l'écran.
      const y = await p.evaluate(() => [...document.querySelectorAll('#calques .rangées .rangée')].pop().getBoundingClientRect().top / innerHeight)
      return { premisse: y > 0.5, mesure: `rangée cliquée à ${Math.round(y * 100)} % de la hauteur` }
    },
  },
  {
    nom: 'menu-groupe',
    racine: '#groupe-menu',
    setup: async (p) => {
      await p.evaluate(() => {
        window.__encre.layerHooks.onAdd()
        window.__encre.layerHooks.onGroupCreate(window.__encre.stack.layers().map((x) => x.id))
      })
      await p.click('#btn-calques')
      await p.locator('#calques .rangée.groupe').first().click({ button: 'right' })
    },
  },
  {
    // Le menu de LOT (Calques T6) : posé sous le chevron du titre, pointe vers lui.
    nom: 'menu-lot',
    racine: '#lot-menu',
    ancre: '#calques .entete .lot',
    setup: async (p) => {
      await p.click('#btn-calques')
      await p.click('#calques .entete .lot')
    },
  },
  { nom: 'selection-reglages', racine: '#sel-reglages', ancre: '#btn-sel-reglages', entetes: '.pop-titre', setup: async (p) => { await selection(p); await p.click('#btn-sel-reglages') } },
  { nom: 'selection-plus', racine: '#sel-plus', ancre: '#btn-sel-plus', setup: async (p) => { await selection(p); await p.click('#btn-sel-plus') } },
  {
    nom: 'selection-simplifier',
    racine: '#sel-simplify',
    ancre: '#btn-sel-plus',
    entetes: '.pop-titre',
    setup: async (p) => {
      await selection(p)
      await p.click('#btn-sel-plus')
      await p.click('#btn-sel-simplifier')
    },
  },
  {
    nom: 'selection-simplifier-classique',
    racine: '#sel-simplify',
    ancre: '#btn-sel-simplifier',
    entetes: '.pop-titre',
    barre: 'classique',
    setup: async (p) => {
      await selection(p)
      await p.click('#btn-sel-simplifier')
    },
  },
  { nom: 'selection-barre', racine: '#selection-bar', setup: (p) => p.click('#btn-selection') },
  { nom: 'selection-avec-trait', racine: '#selection-bar', setup: selection },
  { nom: 'transformation', racine: '#selection-bar', setup: async (p) => { await selection(p); await p.click('#btn-transform') } },
  ...['hsb', 'curves', 'gradient', 'noise', 'bloom'].map(ajustActif),
  { nom: 'quickmenu', racine: '#quickmenu', zero: true, setup: async (p) => { await p.keyboard.press('q'); await p.waitForTimeout(100) } },
  {
    nom: 'quickmenu-choix',
    racine: '#qm-choix',
    setup: async (p) => {
      await p.keyboard.press('q')
      await p.waitForTimeout(100)
      const r = await p.locator('.qm-secteur').first().boundingBox()
      await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2)
      await p.mouse.down()
      await p.waitForTimeout(650)
      await p.mouse.up()
    },
  },
  { nom: 'aide', racine: '#aide', entetes: 'h2, #aide-fermer', setup: (p) => p.keyboard.press('?') },
  // La Galerie est PLEIN ÉCRAN depuis le point 12 de l'étude UI 3 (comme le Studio) :
  // son cadre est la fenêtre, sans la marge de 8 px des panneaux posés.
  { nom: 'galerie', racine: '#galerie', plein: true, entetes: '.gal-barre, .gal-note', seed: false, setup: async (p) => { await p.click('#btn-galerie'); await p.waitForTimeout(500) } },
  {
    nom: 'galerie-16',
    racine: '#galerie',
    plein: true,
    entetes: '.gal-barre, .gal-note',
    seed: false,
    asc: true,
    setup: async (p) => {
      await p.evaluate(async () => {
        const id = window.__encre.galerie().docs[0].id
        for (let i = 0; i < 16; i++) await window.__encre.galerieOps.dupliquer(id)
      })
      await p.click('#btn-galerie')
      await p.waitForTimeout(300)
      const n = await p.evaluate(() => window.__encre.galerie().docs.length)
      return { premisse: n === 17, mesure: `${n} document(s)` }
    },
  },
  // TL2 : le carré est la pipette — le Studio s'ouvre par sa porte (`barre-pilote.mjs`).
  {
    nom: 'studio',
    racine: '#studio',
    plein: true,
    setup: async (p) => {
      const o = await ouvrirStudio(p)
      return { premisse: o, mesure: o ? 'Studio ouvert' : 'Studio FERMÉ par sa porte' }
    },
  },
  {
    nom: 'studio-menu-bloc',
    racine: '#studio-pad-menu',
    setup: async (p) => {
      await ouvrirStudio(p)
      await p.click('#studio-pad-menu-btn')
    },
  },
  { nom: 'region-export', racine: '#region', plein: true, entetes: '#region-barre', setup: (p) => p.evaluate(() => window.__encre.regionOuvrir()) },
  {
    nom: 'reference-cadre',
    racine: '#refajust',
    plein: true,
    entetes: '#refajust-barre',
    setup: async (p) => {
      await p.evaluate(async () => {
        const c = document.createElement('canvas')
        c.width = 120
        c.height = 80
        c.getContext('2d').fillRect(0, 0, 120, 80)
        const blob = await new Promise((r) => c.toBlob(r))
        await window.__encre.referenceCharger(new File([blob], 'fixture.png', { type: 'image/png' }))
      })
      await p.click('#btn-actions')
      await p.click('#ref-ajuster')
    },
  },

  // ——— les cas qui BOUGENT sous un panneau ouvert ———
  {
    // La fenêtre change de taille panneau OUVERT : il suit son bouton (la barre
    // haute se redistribue) et se reborne, sans être refermé.
    nom: 'redimension-calques',
    racine: '#calques',
    ancre: '#btn-calques',
    entetes: '.entete, :scope > .pied',
    asc: true,
    setup: async (p) => {
      await ajouterCalques(p)
      await p.click('#btn-calques')
      const v = p.viewportSize()
      await p.setViewportSize({ width: v.width === 1320 ? 1470 : 1320, height: v.height === 840 ? 800 : 840 })
      await p.waitForTimeout(150)
      await p.setViewportSize(v)
      await p.waitForTimeout(150)
    },
  },
  {
    // Fenêtre Couleurs glissée au-delà du coin bas-droit : elle reste dans la
    // fenêtre, 8 px de marge, et sa vue défile au lieu de sortir.
    nom: 'compagnon-glisse',
    racine: '#couleur-fenetre',
    entetes: '.cf-barre, .cc-entete, .cc-onglets',
    setup: async (p) => {
      await p.click('#btn-couleur')
      await p.locator('#selecteur-couleur .cc-onglets button').nth(2).click()
      await detacherCouleurs(p)
      const r = await p.locator('#couleur-fenetre .cf-barre').boundingBox()
      await p.mouse.move(r.x + 40, r.y + 10)
      await p.mouse.down()
      await p.mouse.move(r.x + 2000, r.y + 2000, { steps: 6 })
      await p.mouse.up()
    },
  },
  {
    // Rattachée après glissement : le dock repart SOUS son bouton, pointe comprise.
    nom: 'compagnon-rattache',
    racine: '#palette',
    ancre: '#btn-couleur',
    entetes: '.cc-entete, .cc-onglets',
    setup: async (p) => {
      await p.click('#btn-couleur')
      await detacherCouleurs(p)
      const r = await p.locator('#couleur-fenetre .cf-barre').boundingBox()
      await p.mouse.move(r.x + 40, r.y + 10)
      await p.mouse.down()
      await p.mouse.move(r.x + 500, r.y + 300, { steps: 4 })
      await p.mouse.up()
      await p.click('#couleur-fenetre .cf-barre button')
    },
  },
  {
    // « Plus ⋯ » avec beaucoup de zones nommées (barre « deux ») : le menu grandit
    // et reste au-dessus de son bouton.
    nom: 'selection-plus-zones',
    racine: '#sel-plus',
    ancre: '#btn-sel-plus',
    setup: async (p) => {
      await selectionAuLasso(p)
      await nommerZones(p, true)
      if (!(await p.evaluate(() => document.getElementById('sel-plus').classList.contains('ouvert')))) await p.click('#btn-sel-plus')
    },
  },
  {
    // La même chose en barre « classique » : le menu est à plat DANS la barre,
    // c'est la barre qui doit tenir.
    nom: 'selection-zones-classique',
    racine: '#selection-bar',
    barre: 'classique',
    setup: async (p) => {
      await selectionAuLasso(p)
      await nommerZones(p, false)
    },
  },
]

/* ───────────────────────────── l'oracle (en page) ───────────────────────────── */

/**
 * Relève une surface. Tout ce qui se juge se lit ici, d'un bloc, dans la page ;
 * le verdict se rend côté banc. `body` n'écrête pas (cf. en-tête du fichier).
 */
function releve(arg) {
  const racine = document.querySelector(arg.racine)
  if (racine === null) return { absent: true }
  const W = innerWidth
  const H = innerHeight
  const r2 = (n) => Math.round(n * 100) / 100
  const style = (e) => getComputedStyle(e)
  const visible = (e) => {
    const r = e.getBoundingClientRect()
    const s = style(e)
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
  }
  /** La boîte VISIBLE : coupée par la padding box de chaque ancêtre qui écrête. */
  const coupe = (e) => {
    const r = e.getBoundingClientRect()
    let l = r.left
    let t = r.top
    let d = r.right
    let b = r.bottom
    for (let a = e.parentElement; a !== null && a !== document.body && a !== document.documentElement; a = a.parentElement) {
      const s = style(a)
      const ar = a.getBoundingClientRect()
      const pl = ar.left + a.clientLeft
      const pt = ar.top + a.clientTop
      if (s.overflowX !== 'visible') {
        l = Math.max(l, pl)
        d = Math.min(d, pl + a.clientWidth)
      }
      if (s.overflowY !== 'visible') {
        t = Math.max(t, pt)
        b = Math.min(b, pt + a.clientHeight)
      }
    }
    return { l, t, d, b, r }
  }
  const entier = (e) => {
    const c = coupe(e)
    return c.l <= c.r.left + 1 && c.t <= c.r.top + 1 && c.d >= c.r.right - 1 && c.b >= c.r.bottom - 1 &&
      c.r.left >= -0.5 && c.r.top >= -0.5 && c.r.right <= W + 0.5 && c.r.bottom <= H + 0.5
  }
  const noeuds = [racine, ...racine.querySelectorAll('*')].filter(visible)
  const dehors = []
  for (const e of noeuds) {
    const c = coupe(e)
    if (c.d <= c.l || c.b <= c.t) continue // entièrement écrêté : pas visible
    if (c.l < -0.25 || c.t < -0.25 || c.d > W + 0.25 || c.b > H + 0.25) {
      dehors.push(`${e.id || String(e.className).split(' ')[0] || e.tagName}@${r2(c.l)},${r2(c.t)}→${r2(c.d)},${r2(c.b)}`)
    }
  }
  const rr = racine.getBoundingClientRect()
  let boite = { l: rr.left, t: rr.top, d: rr.right, b: rr.bottom }
  if (arg.zero) {
    const enfants = noeuds.filter((e) => e !== racine).map((e) => e.getBoundingClientRect())
    boite = {
      l: Math.min(...enfants.map((r) => r.left)),
      t: Math.min(...enfants.map((r) => r.top)),
      d: Math.max(...enfants.map((r) => r.right)),
      b: Math.max(...enfants.map((r) => r.bottom)),
    }
  }
  const m = arg.plein ? 0 : 8
  const cadre = boite.l >= m - 0.25 && boite.t >= m - 0.25 && boite.d <= W - m + 0.25 && boite.b <= H - m + 0.25

  const entetes = arg.entetes
    ? [...racine.querySelectorAll(arg.entetes)].filter(visible).map((e) => ({ id: e.id || String(e.className).split(' ')[0] || e.tagName, vu: entier(e) }))
    : []

  const ascenseurs = [racine, ...racine.querySelectorAll('*')].filter((e) => {
    const s = style(e)
    return visible(e) && /auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1
  })
  // DE CÔTÉ : une boîte qui défile en LARGEUR (la gouttière d'un ascenseur
  // classique qui pousse le contenu, des onglets trop larges) — jamais voulu ici.
  const deCote = [racine, ...racine.querySelectorAll('*')]
    .filter((e) => visible(e) && /auto|scroll/.test(style(e).overflowX) && e.scrollWidth > e.clientWidth + 1)
    .map((e) => `${e.id || String(e.className).split(' ')[0] || e.tagName}+${e.scrollWidth - e.clientWidth}px`)
  // La GOUTTIÈRE la plus large d'un ascenseur vertical (0 quand les barres sont
  // superposées ou masquées) : la prémisse de la passe « ascenseurs visibles ».
  const gouttiere = Math.max(0, ...ascenseurs.map((e) => e.offsetWidth - e.clientWidth - (parseFloat(style(e).borderLeftWidth) || 0) - (parseFloat(style(e).borderRightWidth) || 0)))

  let pointe = null
  if (arg.ancre) {
    const a = document.querySelector(arg.ancre)
    const ps = getComputedStyle(racine, '::before')
    if (a !== null && ps.content !== 'none' && ps.content !== 'normal' && ps.display !== 'none') {
      const ar = a.getBoundingClientRect()
      const x0 = rr.left + racine.clientLeft + (parseFloat(ps.left) || 0) + (parseFloat(ps.marginLeft) || 0)
      const y0 = rr.top + racine.clientTop + (parseFloat(ps.top) || 0) + (parseFloat(ps.marginTop) || 0)
      const w = parseFloat(ps.width) || 0
      const h = parseFloat(ps.height) || 0
      if (w >= h) {
        // Pointe sur un bord HAUT ou BAS : elle vise le centre horizontal du bouton,
        // et le bouton est du côté où elle sort.
        const enHaut = y0 < rr.top
        const sens = enHaut ? ar.bottom <= rr.top + 1 : ar.top >= rr.bottom - 1
        pointe = { ecart: r2(x0 + w / 2 - (ar.left + ar.width / 2)), sens }
      } else {
        const aGauche = x0 < rr.left
        const sens = aGauche ? ar.right <= rr.left + 1 : ar.left >= rr.right - 1
        pointe = { ecart: r2(y0 + h / 2 - (ar.top + ar.height / 2)), sens }
      }
    }
  }
  const page = document.scrollingElement.scrollTop === 0 && document.scrollingElement.scrollLeft === 0
  return {
    absent: false,
    ouvert: visible(racine) || arg.zero === true,
    boite: [r2(boite.l), r2(boite.t), r2(boite.d - boite.l), r2(boite.b - boite.t)],
    cadre,
    dehors,
    entetes,
    ascenseurs: ascenseurs.length,
    deCote,
    gouttiere,
    pointe,
    page,
  }
}

/**
 * AU REPOS, PLUS RIEN NE S'ÉCRIT — la sonde de boucle. Le panneau ouvert et
 * stabilisé, on compte pendant 30 frames les mutations de `style` et de
 * `data-pointe` de toute la surface, et les écritures de la pose
 * (`__encre.placement`, absent de l'arbre d'avant) : une pose qui se rappelle
 * elle-même, un observateur qui se réarme, se voient ici et nulle part ailleurs
 * (masqués par le budget d'une frame, invisibles à l'œil).
 */
function compterRepos(sel) {
  const racine = document.querySelector(sel)
  const sonde = window.__encre.placement ?? null
  const e0 = sonde === null ? null : sonde.ecritures
  let mutations = 0
  const vues = []
  const mo = new MutationObserver((l) => {
    mutations += l.length
    for (const m of l) if (vues.length < 3) vues.push(`${m.target.id || String(m.target.className).split(' ')[0] || m.target.tagName}.${m.attributeName}`)
  })
  mo.observe(racine, { attributes: true, subtree: true, attributeFilter: ['style', 'data-pointe'] })
  return new Promise((fin) => {
    let n = 0
    const tour = () => {
      if (++n < 30) return requestAnimationFrame(tour)
      mo.disconnect()
      fin({ mutations, vues, ecritures: sonde === null ? null : sonde.ecritures - e0 })
    }
    requestAnimationFrame(tour)
  })
}

/** Défile CHAQUE ascenseur de la surface jusqu'en bas (le défilement INTERNE). */
function defiler(sel) {
  const racine = document.querySelector(sel)
  for (const e of [racine, ...racine.querySelectorAll('*')]) {
    if (/auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1) e.scrollTop = e.scrollHeight
  }
}

/**
 * LA FIN EST-ELLE JOIGNABLE ? Pour la dernière commande de la surface et celle
 * de chaque ascenseur : on la fait apparaître comme le ferait la main, en
 * défilant ses ascenseurs de l'intérieur vers l'extérieur (jamais un
 * `overflow: hidden`, que la main ne fait pas défiler, ni la page), puis on
 * exige qu'elle soit ENTIÈREMENT visible et dans la fenêtre. Et aucune commande
 * ne doit être coupée par un ancêtre qui écrête sans défiler : cacher un
 * contrôle n'est pas tenir dans l'écran.
 */
function atteindre(sel) {
  const racine = document.querySelector(sel)
  const W = innerWidth
  const H = innerHeight
  const style = (e) => getComputedStyle(e)
  const visible = (e) => {
    const r = e.getBoundingClientRect()
    const s = style(e)
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
  }
  const defilable = (a) => /auto|scroll/.test(style(a).overflowY)
  const ecrete = (a) => style(a).overflowY !== 'visible' || style(a).overflowX !== 'visible'
  const ancetres = (e) => {
    const l = []
    for (let a = e.parentElement; a !== null && a !== document.body; a = a.parentElement) {
      l.push(a)
      if (a === racine) break
    }
    return l
  }
  const entier = (e) => {
    const r = e.getBoundingClientRect()
    for (const a of ancetres(e)) {
      if (!ecrete(a)) continue
      const ar = a.getBoundingClientRect()
      const t = ar.top + a.clientTop
      const l = ar.left + a.clientLeft
      if (r.top < t - 1 || r.bottom > t + a.clientHeight + 1 || r.left < l - 1 || r.right > l + a.clientWidth + 1) return false
    }
    return r.top >= -0.5 && r.left >= -0.5 && r.bottom <= H + 0.5 && r.right <= W + 0.5
  }
  const INTERACTIF = 'button, input:not([type="hidden"]), select, textarea, a[href], [role="tab"]'
  const commandes = [...racine.querySelectorAll(INTERACTIF)].filter(visible)
  // Seuls comptent les ancêtres qui écrêtent SOUS le premier ascenseur : au-delà,
  // c'est l'ascenseur qui amène la commande dans la vue (la grille de la Galerie
  // défile dans une coquille `overflow: hidden`).
  const caches = commandes.filter((e) => {
    const r = e.getBoundingClientRect()
    for (const a of ancetres(e)) {
      if (defilable(a)) return false
      if (!ecrete(a)) continue
      const ar = a.getBoundingClientRect()
      if (r.bottom > ar.top + a.clientTop + a.clientHeight + 1 || r.top < ar.top + a.clientTop - 1) return true
    }
    return false
  })
  // COUPÉE EN LARGEUR par un ancêtre qui écrête (qu'il défile de côté ou non) :
  // une commande dont un bout sort de sa bande n'est pas « tenue ».
  const coupeesX = commandes.filter((e) => {
    const r = e.getBoundingClientRect()
    return ancetres(e).some((a) => {
      if (style(a).overflowX === 'visible') return false
      const ar = a.getBoundingClientRect()
      const l = ar.left + a.clientLeft
      return r.left < l - 1 || r.right > l + a.clientWidth + 1
    })
  })
  const nom = (e) => e.id || (e.textContent ?? '').trim().slice(0, 18) || e.getAttribute('title')?.slice(0, 18) || e.tagName
  const ascenseurs = [racine, ...racine.querySelectorAll('*')].filter((e) => visible(e) && defilable(e) && e.scrollHeight > e.clientHeight + 1)
  const cibles = new Set()
  for (const hote of [racine, ...ascenseurs]) {
    const l = [...hote.querySelectorAll(INTERACTIF)].filter(visible)
    if (l.length) cibles.add(l[l.length - 1])
  }
  const atteint = []
  for (const e of cibles) {
    for (const a of ancetres(e)) {
      if (!defilable(a)) continue
      const r = e.getBoundingClientRect()
      const ar = a.getBoundingClientRect()
      const bas = ar.top + a.clientTop + a.clientHeight
      const haut = ar.top + a.clientTop
      if (r.bottom > bas) a.scrollTop += r.bottom - bas
      else if (r.top < haut) a.scrollTop -= haut - r.top
    }
    atteint.push({ id: nom(e), vu: entier(e) })
  }
  // La ZONE d'une commande coupée, pour nommer les cas connus sans dépendre
  // d'un libellé : la bande d'onglets du Hub, les champs de l'onglet Valeur.
  const zone = (e) => e.closest('.hub-onglets, .cc-valeur')?.className.split(' ')[0] ?? ''
  return { atteint, caches: caches.map(nom), coupeesX: coupeesX.map((e) => `[${zone(e)}]${nom(e)}`), page: document.scrollingElement.scrollTop === 0 }
}

const deuxFrames = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

/* ───────────────────────────── le banc ───────────────────────────── */

/** Les Préférences du cas, par leur clé de stockage — le chemin de démarrage réel. */
function initPrefs(prefs) {
  localStorage.clear()
  localStorage.setItem('encre-prefs-v1', JSON.stringify({ v: 1, ...prefs }))
}

/**
 * LES CAS CONNUS, NOMMÉS plutôt que donnés verts. Il n'en reste aucun : le seul
 * (« T3 — onglets du Hub plus larges que leur bande », 20 rouges connus : la
 * bande défilait de côté, 9 px à 100 % de texte, 117 px à 160 %) est SOLDÉ par
 * la TB, où les six onglets passent sur deux rangées. Le retirer est ce qui
 * empêche une rechute de se cacher derrière la dette. La table reste, vide,
 * pour la prochaine dette nommée.
 */
const CONNUS = []
const estConnue = (f) => CONNUS.some((k) => k.motif.test(f))
const nomConnu = (fautes) => CONNUS.filter((k) => fautes.some((f) => k.motif.test(f))).map((k) => k.nom).join(' · ')

function verdict(c, avant, apres, fin, repos) {
  const fautes = []
  if (!avant.cadre) fautes.push('cadre')
  if (avant.dehors.length || apres.dehors.length) fautes.push('dehors:' + [...avant.dehors, ...apres.dehors].slice(0, 2).join(' '))
  if (fin.atteint.some((x) => !x.vu)) fautes.push('atteint:' + fin.atteint.filter((x) => !x.vu).map((x) => x.id).join('/'))
  if (fin.caches.length) fautes.push('atteint (caché):' + fin.caches.slice(0, 3).join('/'))
  if (apres.entetes.some((x) => !x.vu)) fautes.push('en-tête:' + apres.entetes.filter((x) => !x.vu).map((x) => x.id).join('/'))
  for (const x of fin.coupeesX ?? []) fautes.push('coupée en largeur:' + x)
  for (const x of [...new Set([...avant.deCote, ...apres.deCote])]) fautes.push('défile de côté:' + x)
  if (c.asc && !(apres.ascenseurs >= 1)) fautes.push('prémisse : aucun ascenseur (le décor ne déborde pas)')
  if (repos !== null && (repos.mutations > 0 || (repos.ecritures ?? 0) > 0)) fautes.push(`repos : ${repos.mutations} mutation(s) ${repos.vues.join(' ')}, ${repos.ecritures ?? '—'} écriture(s) de pose`)
  if (c.ancre) {
    if (avant.pointe === null) fautes.push('pointe absente')
    else if (Math.abs(avant.pointe.ecart) > 4 || !avant.pointe.sens) fautes.push(`pointe ${avant.pointe.ecart}px${avant.pointe.sens ? '' : ' (mauvais côté)'}`)
  }
  if (!avant.page || !apres.page || !fin.page) fautes.push('page défilée')
  return fautes
}

/** Un relevé complet : avant défilement (et repos compté), tout défilé en bas,
 * puis la fin rejointe. */
async function juger(p, c, arg, capture = null) {
  const avant = await p.evaluate(releve, arg)
  if (avant.absent || !avant.ouvert) return { avant, fautes: [avant.absent ? 'surface absente du DOM' : 'surface non affichée'] }
  const repos = await p.evaluate(compterRepos, c.racine)
  if (capture !== null) await p.screenshot({ path: capture })
  await p.evaluate(defiler, c.racine)
  await deuxFrames(p)
  if (capture !== null) await p.screenshot({ path: capture.replace(/\.png$/, '-bas.png') })
  const apres = await p.evaluate(releve, arg)
  const fin = await p.evaluate(atteindre, c.racine)
  return { avant, apres, repos, fautes: verdict(c, avant, apres, fin, repos) }
}

await jouer('PANNEAUX — tout panneau tient dans l’écran (bloc 7, T2)', async (j) => {
  const nav = await chromium.launch({ executablePath: CHROME, headless: true, ...(ASCENSEURS ? { ignoreDefaultArgs: ['--hide-scrollbars'] } : {}) })
  let gouttiereMax = 0
  try {
    for (const [w, h] of TAILLES) {
      for (const main of MAINS) {
        for (const c of CAS.filter((x) => ONLY === null || ONLY.includes(x.nom))) {
          const nom = `${PREFIXE}${w}×${h} ${main} ${c.nom}`
          const ctx = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
          const prefs = { main, ...(c.echelle ? { echelleTexte: c.echelle } : {}), ...(c.barre ? { barreSelection: c.barre } : {}) }
          await ctx.addInitScript(initPrefs, prefs)
          const p = await ctx.newPage()
          p.setDefaultTimeout(8000)
          try {
            await p.goto(BASE + '/' + (c.seed === false ? '' : '?seed=1'), { waitUntil: 'load', timeout: 30000 })
            await p.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
            await p.waitForTimeout(250)
            if (ASCENSEURS) await p.addStyleTag({ content: BARRES_CLASSIQUES })
            // La PRÉMISSE : la main demandée est bien celle de l'écran (un banc qui
            // ne trouve pas son décor doit échouer net, leçon n°202).
            const vraieMain = await p.evaluate(() => document.documentElement.dataset.main ?? 'droite')
            if (vraieMain !== main) {
              j.cas(nom, `main ${main}`, `main ${vraieMain}`, false)
              continue
            }
            // Le DÉCOR du cas, vérifié et non supposé (leçon n°202) : un décor raté
            // ferait jouer le cas sur un panneau qui ne déborde pas.
            const decor = await c.setup(p)
            if (decor !== undefined && decor !== null && decor.premisse === false) {
              j.cas(nom, 'prémisse du décor', decor.mesure, false)
              continue
            }
            await p.waitForTimeout(150)
            await deuxFrames(p)
            if (c.nom === 'couleurs-disque-compagnon') {
              const dock = await p.evaluate(() => {
                const e = document.getElementById('palette')
                return { cache: e.getClientRects().length === 0, pose: e.hasAttribute('data-pose'), pointe: e.hasAttribute('data-pointe') }
              })
              j.cas(nom + ' — dock masqué libéré', 'caché, pose et pointe retirées', JSON.stringify(dock), dock.cache && !dock.pose && !dock.pointe)
            }
            const arg = { racine: c.racine, ancre: c.ancre ?? null, entetes: c.entetes ?? null, zero: c.zero === true, plein: c.plein === true }
            const capture = CAPTURES !== null ? `${CAPTURES}/${w}x${h}-${main}-${c.nom}.png` : null
            const { avant, apres, repos, fautes } = await juger(p, c, arg, capture)
            if (apres?.gouttiere > gouttiereMax) gouttiereMax = apres.gouttiere
            const connues = fautes.filter(estConnue)
            const autres = fautes.filter((f) => !estConnue(f))
            const mesure =
              (avant.boite ? `${avant.boite.join(',')} asc=${apres.ascenseurs}` : '') +
              (apres?.gouttiere > 0 ? ` gouttière=${apres.gouttiere}` : '') +
              (avant.pointe ? ` pointe=${avant.pointe.ecart}` : '') +
              (repos ? ` repos=${repos.mutations}/${repos.ecritures ?? '—'}` : '') +
              (decor?.mesure ? ` · ${decor.mesure}` : '') +
              (fautes.length ? ' ⟶ ' + fautes.join(' ; ') : '')
            const attendu = 'cadre · rien dehors · fin atteinte · en-têtes · repos muet · ' + (c.ancre ? 'pointe ±4' : 'sans pointe')
            if (autres.length === 0 && connues.length > 0) j.cas(nom, attendu, mesure, false, { dette: nomConnu(connues) })
            else j.cas(nom, attendu, mesure, fautes.length === 0)
            /** LE DÉPLI (Calques T5) : dans la liste, collé au-dessus de la rangée
             * qui le suit, sans pointe — relu à chaque position de défilement. */
            const depli = () => p.evaluate(() => {
              const b = document.getElementById('blend-pop')
              const r = b.nextElementSibling
              const bb = b.getBoundingClientRect()
              const rb = r?.getBoundingClientRect()
              const lb = b.parentElement?.getBoundingClientRect()
              // `montrerBlend` a défilé la liste : le bloc entier est DANS la boîte visible de `.rangées`.
              const dedans = lb ? bb.top >= lb.top - 0.5 && bb.bottom <= lb.bottom + 0.5 && bb.left >= lb.left - 0.5 && bb.right <= lb.right + 0.5 : false
              return { dansListe: b.parentElement?.classList.contains('rangées') === true, rangee: r?.classList.contains('rangée') === true, joint: rb ? Math.round(rb.top - bb.bottom) : null, pointe: b.getAttribute('data-pointe'), dedans, bloc: [Math.round(bb.top), Math.round(bb.bottom)], liste: lb ? [Math.round(lb.top), Math.round(lb.bottom)] : null }
            })
            if (c.depli) {
              const d0 = await depli()
              j.cas(nom + ' — déplié dans la liste, collé au-dessus de sa rangée, sans pointe', 'liste · rangée suivante · joint 0 · pas de pointe', d0, d0.dansListe && d0.rangee && d0.joint === 0 && d0.pointe === null)
              j.cas(nom + ' — à l’ouverture, le bloc entier est visible dans la liste (rangée la plus basse comprise)', 'bloc ⊂ .rangées', d0, d0.dansListe && d0.dedans)
            }
            if (c.nom === 'fusion-30') {
              await p.evaluate(() => { document.querySelector('#calques .rangées').scrollTop = 0 })
              await deuxFrames(p)
              const haut = await depli()
              j.cas(nom + ' — liste défilée en haut : le bloc reste collé à sa rangée', 'joint 0', haut, haut.dansListe && haut.joint === 0)
              await p.evaluate(() => { const l = document.querySelector('#calques .rangées'); l.scrollTop = l.scrollHeight })
              await deuxFrames(p)
              const bas = await depli()
              j.cas(nom + ' — liste défilée en bas : le bloc reste collé à sa rangée', 'joint 0', bas, bas.dansListe && bas.joint === 0)
            }
            if (['fusion', 'fusion-30', 'menu-calque', 'menu-groupe', 'couleurs-disque-compagnon'].includes(c.nom)) {
              // Une seconde pose identique ne doit pas réécrire son propre style.
              await p.evaluate(() => window.dispatchEvent(new Event('resize')))
              await deuxFrames(p)
              const stable = await p.evaluate(async (sel) => {
                const root = document.querySelector(sel)
                let mutations = 0
                const changements = []
                const mo = new MutationObserver((ms) => { mutations += ms.length; for (const m of ms) changements.push({ cible: m.target.id || m.target.className, avant: m.oldValue, apres: m.target.getAttribute(m.attributeName) }) })
                mo.observe(root, { attributes: true, attributeOldValue: true, attributeFilter: ['style', 'data-pointe'], subtree: true })
                window.dispatchEvent(new Event('resize'))
                await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))
                mo.disconnect()
                return { mutations, changements }
              }, c.racine)
              j.cas(nom + ' — pose identique', '0 mutation', JSON.stringify(stable), stable.mutations === 0)
              const position = await p.locator(c.racine).boundingBox()
              await p.keyboard.press('Escape')
              await deuxFrames(p)
              const ferme = await p.evaluate((sel) => {
                const e = document.querySelector(sel)
                return { cache: e.getClientRects().length === 0, restes: ['left', 'top', 'right', 'bottom', 'transform', '--pose-max-h', '--pose-max-w'].filter((k) => e.style.getPropertyValue(k)), pose: e.hasAttribute('data-pose'), pointe: e.hasAttribute('data-pointe') }
              }, c.racine)
              j.cas(nom + ' — fermeture libérée', 'caché, aucun placement résiduel', JSON.stringify(ferme), ferme.cache && ferme.restes.length === 0 && !ferme.pose && !ferme.pointe)
              if (c.nom === 'couleurs-disque-compagnon') {
                await p.click('#btn-couleur')
                await deuxFrames(p)
                const retour = await p.locator(c.racine).boundingBox()
                j.cas(nom + ' — position conservée', 'même position à la réouverture', JSON.stringify(retour), retour !== null && Math.abs(retour.x - position.x) < 0.1 && Math.abs(retour.y - position.y) < 0.1)
              }
            }
          } catch (e) {
            j.cas(nom, 'surface jouée', 'exception : ' + String(e).split('\n')[0], false)
          } finally {
            await ctx.close()
          }
        }
      }
    }

    // ——— contre-preuves : les huit sabotages de la phase A, sur Calques à 30 ———
    if ((ONLY === null && process.env.CONTRE_PREUVES !== '0') || ONLY?.includes('contre-preuves')) {
      const c = CAS.find((x) => x.nom === 'calques-30')
      const arg = { racine: c.racine, ancre: c.ancre, entetes: c.entetes, zero: false, plein: false }
      for (const [w, h] of TAILLES) {
        const ctx = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
        await ctx.addInitScript(initPrefs, { main: 'droite' })
        const p = await ctx.newPage()
        p.setDefaultTimeout(8000)
        try {
          await p.goto(BASE + '/?seed=1', { waitUntil: 'load', timeout: 30000 })
          await p.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
          await p.waitForTimeout(250)
          await c.setup(p)
          await deuxFrames(p)
          const jugerCp = async () => (await juger(p, c, arg)).fautes
          const temoin = await jugerCp()
          j.cas(`${w}×${h} témoin Calques 30`, 'conforme', temoin.join(' ; ') || 'conforme', temoin.length === 0)
          // 1. Le panneau à −12 px : le cadre doit tomber.
          await p.evaluate(() => document.querySelector('#calques').style.setProperty('left', '-12px', 'important'))
          let f = await jugerCp()
          j.cas(`${w}×${h} sabotage panneau à −12 px`, 'cadre KO', f.join(' ; ') || 'rien vu', !f.some((x) => x.startsWith('cadre')), { contrePreuve: true })
          await p.evaluate(() => document.querySelector('#calques').style.removeProperty('left'))
          await p.click('#btn-calques')
          await p.click('#btn-calques')
          await deuxFrames(p)
          // 2. La pointe décalée de 12 px : la pointe doit tomber.
          const css = await p.addStyleTag({ content: '#calques::before { margin-left: 12px !important; }' })
          f = await jugerCp()
          j.cas(`${w}×${h} sabotage pointe +12 px`, 'pointe KO', f.join(' ; ') || 'rien vu', !f.some((x) => x.startsWith('pointe')), { contrePreuve: true })
          await css.evaluate((e) => e.remove())
          // 3. L'en-tête poussé de −200 px : les en-têtes doivent tomber.
          await p.evaluate(() => { document.querySelector('#calques .entete').style.transform = 'translateY(-200px)' })
          f = await jugerCp()
          j.cas(`${w}×${h} sabotage en-tête −200 px`, 'en-tête KO', f.join(' ; ') || 'rien vu', !f.some((x) => x.startsWith('en-tête')), { contrePreuve: true })
          await p.evaluate(() => { document.querySelector('#calques .entete').style.transform = '' })
          // 4. Le dernier contrôle caché sous `overflow: hidden` : cacher n'est pas tenir.
          await p.evaluate(() => {
            const l = document.querySelector('#calques .rangées')
            l.style.maxHeight = '20px'
            l.style.overflow = 'hidden'
            l.scrollTop = 0
          })
          f = await jugerCp()
          j.cas(`${w}×${h} sabotage dernier contrôle caché`, 'atteint KO', f.join(' ; ') || 'rien vu', !f.some((x) => x.startsWith('atteint')), { contrePreuve: true })
          // 5. Une pose qui se REPROGRAMME (un rAF qui réécrit le style à chaque
          // frame) : la sonde de repos doit la voir.
          await p.evaluate(() => {
            const el = document.querySelector('#calques')
            window.__boucleBanc = true
            const tour = () => {
              if (!window.__boucleBanc) return
              el.style.setProperty('--sabotage', String(performance.now()))
              requestAnimationFrame(tour)
            }
            requestAnimationFrame(tour)
          })
          f = await jugerCp()
          await p.evaluate(() => { window.__boucleBanc = false })
          j.cas(`${w}×${h} sabotage pose qui se reprogramme`, 'repos KO', f.join(' ; ').slice(0, 160) || 'rien vu', !f.some((x) => x.startsWith('repos')), { contrePreuve: true })
          // La dette horizontale du Hub ne doit jamais couvrir un en-tête
          // déplacé verticalement hors de la fenêtre.
          const hub = actions('partager')
          await hub.setup(p)
          await deuxFrames(p)
          const argHub = { racine: hub.racine, ancre: hub.ancre, entetes: hub.entetes }
          const temoinHub = (await juger(p, hub, argHub)).fautes.filter((x) => !estConnue(x))
          j.cas(`${w}×${h} témoin Hub hors dette horizontale`, 'aucune autre faute', temoinHub.join(' ; ') || 'conforme', temoinHub.length === 0)
          await p.evaluate(() => { document.querySelector('#actions > .hub-onglets').style.transform = 'translateY(-200px)' })
          const vertical = (await juger(p, hub, argHub)).fautes.filter((x) => !estConnue(x))
          j.cas(`${w}×${h} sabotage Hub vertical : jamais une dette de largeur`, 'faute non connue détectée', vertical.join(' ; ') || 'rien vu', vertical.length === 0, { contrePreuve: true })
        } catch (e) {
          j.cas(`${w}×${h} contre-preuves`, 'jouées', 'exception : ' + String(e).split('\n')[0], false)
        } finally {
          await ctx.close()
        }
      }
    }

    // ——— un TRAIT sous la fenêtre Couleurs détachée : zéro pose ———
    // Le compagnon reste ouvert pendant qu'on dessine (c'est sa définition) :
    // rien du placement ne doit tourner sur les `pointermove` d'un trait. Le
    // trait passe par le VRAI pointeur (`page.mouse`, événements de confiance) ;
    // la sonde de pose est `__encre.placement` (absente de l'arbre d'avant : cas
    // non joué là-bas), doublée d'un observateur de mutations sur la fenêtre.
    if (!ASCENSEURS && (ONLY === null || ONLY.includes('trait-compagnon'))) {
      for (const [w, h] of TAILLES) {
        const ctx = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
        await ctx.addInitScript(initPrefs, { main: 'droite' })
        const p = await ctx.newPage()
        p.setDefaultTimeout(8000)
        try {
          await p.goto(BASE + '/?seed=1', { waitUntil: 'load', timeout: 30000 })
          await p.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
          await p.waitForTimeout(250)
          if (await p.evaluate(() => window.__encre.placement === undefined)) {
            j.nonJoue(`${w}×${h} trait sous la fenêtre Couleurs : zéro pose`, 'la sonde `__encre.placement` n’existe pas dans cet arbre (avant la T2)')
            continue
          }
          await p.click('#btn-couleur')
          await detacherCouleurs(p)
          await deuxFrames(p)
          await p.waitForTimeout(200)
          const traits = () => p.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
          // Un trait au vrai pointeur ; `sabotage` dispatche un `resize` en plein
          // geste (la contre-preuve : la sonde doit alors compter une pose).
          const tracer = async (y, sabotage) => {
            await p.evaluate(() => {
              const f = document.getElementById('couleur-fenetre')
              window.__muBanc = 0
              window.__moBanc = new MutationObserver((l) => { window.__muBanc += l.length })
              window.__moBanc.observe(f, { attributes: true, subtree: true, attributeFilter: ['style', 'data-pointe', 'data-pose'] })
            })
            const x0 = Math.round(w * 0.45)
            await p.mouse.move(x0, y)
            await p.mouse.down()
            const s0 = await p.evaluate(() => ({ ...window.__encre.placement }))
            for (let i = 1; i <= 24; i++) {
              await p.mouse.move(x0 + i * 12, y + Math.round(Math.sin(i / 3) * 30))
              if (sabotage && i === 12) await p.evaluate(() => window.dispatchEvent(new Event('resize')))
            }
            await deuxFrames(p)
            const s1 = await p.evaluate(() => ({ ...window.__encre.placement, mu: window.__muBanc }))
            await p.mouse.up()
            await p.evaluate(() => window.__moBanc.disconnect())
            return { poses: s1.poses - s0.poses, ecritures: s1.ecritures - s0.ecritures, mutations: s1.mu }
          }
          const n0 = await traits()
          const ouvert = await p.evaluate(() => getComputedStyle(document.getElementById('couleur-fenetre')).display !== 'none')
          const m = await tracer(Math.round(h * 0.6), false)
          await deuxFrames(p)
          const n1 = await traits()
          if (!ouvert || n1 !== n0 + 1) {
            j.cas(`${w}×${h} PRÉMISSE — fenêtre Couleurs ouverte et un trait posé dessous`, 'ouverte · +1 trait', `ouverte ${ouvert} · ${n1 - n0} trait(s)`, false)
          } else {
            j.cas(
              `${w}×${h} trait sous la fenêtre Couleurs détachée : zéro pose pendant les pointermove`,
              '0 pose · 0 écriture · 0 mutation',
              `${m.poses} pose(s) · ${m.ecritures} écriture(s) · ${m.mutations} mutation(s)`,
              m.poses === 0 && m.ecritures === 0 && m.mutations === 0,
            )
            const s = await tracer(Math.round(h * 0.7), true)
            j.cas(`${w}×${h} sabotage resize en plein trait`, 'pose comptée', `${s.poses} pose(s)`, !(s.poses > 0), { contrePreuve: true })
            // Échap doit désarmer le glissement, même avant le pointerup.
            const barre = await p.locator('#couleur-fenetre .cf-barre').boundingBox()
            await p.evaluate(() => {
              document.querySelector('#couleur-fenetre .cf-barre').addEventListener('pointerdown', (e) => { window.__porteurFenetreBanc = e.pointerId }, { once: true })
            })
            await p.mouse.move(barre.x + 40, barre.y + 10)
            await p.mouse.down()
            await p.mouse.move(barre.x + 70, barre.y + 40)
            const origine = await p.locator('#couleur-fenetre').boundingBox()
            await p.keyboard.press('Escape')
            await deuxFrames(p)
            const capture = await p.evaluate(() => document.querySelector('#couleur-fenetre .cf-barre').hasPointerCapture(window.__porteurFenetreBanc))
            j.cas(`${w}×${h} compagnon : Échap libère la capture`, 'capture libérée avant pointerup', String(capture), !capture)
            await p.mouse.move(barre.x + 170, barre.y + 140)
            const styles = await p.evaluate(() => { const s = document.getElementById('couleur-fenetre').style; return [s.left, s.top] })
            j.cas(`${w}×${h} compagnon : Échap désarme le glissement`, 'aucune position cachée réécrite', JSON.stringify(styles), styles.every((x) => x === ''))
            await p.mouse.up()
            await p.click('#btn-couleur')
            await deuxFrames(p)
            const retour = await p.locator('#couleur-fenetre').boundingBox()
            j.cas(`${w}×${h} compagnon : dernière position avant Échap conservée`, 'mouvements suivants ignorés', JSON.stringify(retour), retour !== null && Math.abs(retour.x - origine.x) < 1 && Math.abs(retour.y - origine.y) < 1)
          }
        } catch (e) {
          j.cas(`${w}×${h} trait sous la fenêtre Couleurs`, 'joué', 'exception : ' + String(e).split('\n')[0], false)
        } finally {
          await ctx.close()
        }
      }
    }

    if (ASCENSEURS) {
      j.cas('PRÉMISSE — passe « barres visibles » : une gouttière existe vraiment', 'gouttière > 0 px', `${gouttiereMax} px au plus`, gouttiereMax > 0)
    }
  } finally {
    await nav.close()
  }
})
