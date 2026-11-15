/**
 * PILOTE DE LA BARRE DU HAUT (TB, bloc 7) — les portes qui ont quitté la barre.
 *
 * Depuis la TB, le Texte s'ouvre par Actions › Ajouter › « Ajouter du texte »,
 * le panneau Guides par Actions › Toile › « Modifier le guide », et les Ciseaux
 * et le Cutter vivent dans la barre de Sélection. Les bancs qui cliquaient
 * `#btn-texte`, `#btn-guides`, `#btn-ciseaux` ou `#btn-cutter` passent par ici :
 * UN seul endroit sait où sont ces portes, et il joue le geste de la main.
 *
 * Mêmes gestes sur la base et sur la TB : un ancien bouton encore RENDU dans la
 * barre du haut est cliqué tel quel. Aucun import d'un module de production ;
 * l'état se lit dans `__encre` et dans le DOM.
 */

const ouvert = (page, id) => page.evaluate((i) => document.getElementById(i)?.classList.contains('ouvert') === true, id)

/** L'ancien bouton est-il encore dans la barre du haut (base) ? */
const ancienBouton = (page, id) =>
  page.evaluate((i) => {
    const b = document.getElementById(i)
    return b !== null && b.closest('#topbar') !== null && b.getClientRects().length > 0
  }, id)

/** Ouvre Actions (s'il ne l'est pas) puis l'onglet donné. L'écran des guides
 * (étude UI 4 § 4.1) cache la barre du haut : on le quitte d'abord par
 * « Terminé » — ce que faisait l'ouverture d'Actions sur le popover d'avant. */
export async function ouvrirOngletActions(page, onglet) {
  if ((await ouvert(page, 'guides')) && (await page.locator('#gd-termine').isVisible())) await page.click('#gd-termine')
  if (!(await ouvert(page, 'actions'))) await page.click('#btn-actions')
  await page.click('#hub-tab-' + onglet)
}

/**
 * L'ancien appui sur T (`basculerTexte`), joué par les portes de la TB :
 *  · un bloc en saisie → il est POSÉ, panneau laissé tel quel (« Terminé ») ;
 *  · panneau armé, aucun bloc → il se FERME (Échap, la sortie de la TB) ;
 *  · sinon → Actions › Ajouter › « Ajouter du texte » arme le panneau.
 *
 * CRÉATION IMMÉDIATE (§ 5.1) : « Ajouter du texte » ouvre AUSSI une boîte
 * vierge (« Texte » sélectionné) au centre de la vue. Ce pilote reste
 * l'appui qui ARME — le contrat dont dépendent les bancs qui posent ensuite
 * leur boîte par `texteOps.ouvrir` ou un posé sur le canevas — : la boîte
 * vierge est retirée par « Annuler » (`texteOps.annuler`, rien n'est posé, le
 * panneau reste ouvert). Sur un arbre d'avant, `vierge` est absent : aucun
 * geste de plus. La création elle-même se joue en cliquant `#act-texte` nu
 * (banc:texte, cas « création immédiate »).
 */
export async function appuyerTexte(page) {
  if (await ancienBouton(page, 'btn-texte')) return page.click('#btn-texte')
  const enCours = await page.evaluate(() => window.__encre.texteEnCours())
  if (enCours) {
    if (await page.locator('#tx-termine').isVisible()) return page.click('#tx-termine')
    await ouvrirOngletActions(page, 'ajouter')
    return page.click('#act-texte')
  }
  if (await ouvert(page, 'texte')) return page.keyboard.press('Escape')
  await ouvrirOngletActions(page, 'ajouter')
  await page.click('#act-texte')
  await page.evaluate(() => {
    if (window.__encre.texte().composition?.vierge === true) window.__encre.texteOps.annuler()
  })
}

/** Ouvre le panneau Texte s'il ne l'est pas (jamais ne le referme). */
export async function ouvrirTexte(page) {
  if (!(await ouvert(page, 'texte'))) await appuyerTexte(page)
}

/**
 * L'ancien appui sur le bouton Guides (`togglePopover('guides')`) : ouvert, le
 * panneau se ferme EN GARDANT ; fermé, Actions › Toile › « Modifier le guide »
 * l'ouvre. Depuis l'écran d'édition (étude UI 4 § 4.1), Échap y ANNULE :
 * la fermeture qui garde est « Terminé » (Échap sur un arbre d'avant).
 */
export async function appuyerGuides(page) {
  if (await ancienBouton(page, 'btn-guides')) return page.click('#btn-guides')
  if (await ouvert(page, 'guides')) {
    if (await page.locator('#gd-termine').isVisible()) return page.click('#gd-termine')
    return page.keyboard.press('Escape')
  }
  await ouvrirOngletActions(page, 'toile')
  await page.click('#act-guide-modifier')
}

/** Ouvre le panneau Guides s'il ne l'est pas (jamais ne le referme). */
export async function ouvrirGuides(page) {
  if (!(await ouvert(page, 'guides'))) await appuyerGuides(page)
}

/**
 * LA GESTION DES REPÈRES EST-ELLE LE MENU D'UNE CARTE (TP2) ? Depuis TP2, ⚙ et
 * le panneau `#reperes` sont retirés : on gère un repère par l'appui long sur
 * sa carte de la pellicule (`#pel-menu`). Lu dans la page ouverte, ou — pour
 * un banc qui bâtit sa liste de cas avant d'ouvrir une page — dans le HTML
 * servi à `base`.
 */
const parMenu = (page) => page.evaluate(() => document.getElementById('pel-menu') !== null)
export async function gestionParMenu(base) {
  const html = await (await fetch(base)).text()
  return html.includes('id="pel-menu"')
}
const menuOuvert = (page) => page.evaluate(() => document.getElementById('pel-menu')?.hidden === false)

/**
 * L'ancien appui sur l'icône Repères (`togglePopover('reperes')`), joué sur la
 * base comme sur TP1 et TP2 :
 *  · sans pellicule (avant TP1) → l'icône, comme avant ;
 *  · TP1 : panneau ouvert → il se ferme (Échap, qui referme aussi la
 *    pellicule) ; sinon → la pellicule (si elle n'est pas ouverte), puis ⚙ ;
 *  · TP2 : menu ouvert → Échap le ferme (lui seul) ; sinon → la pellicule,
 *    puis le CLIC DROIT sur la première carte de repère, qui ouvre son menu.
 *    SANS REPÈRE, il n'y a rien à gérer : ERREUR, jamais un retour muet (un
 *    banc qui croit avoir ouvert la gestion mesurerait la pellicule nue) —
 *    l'appelant qui veut la bande seule prend `ouvrirPellicule`.
 */
export async function appuyerReperes(page) {
  const pellicule = await page.evaluate(() => document.getElementById('pellicule') !== null)
  if (!pellicule) return page.click('#btn-reperes')
  if (await parMenu(page)) {
    if (await menuOuvert(page)) return page.keyboard.press('Escape')
    if (!(await ouvert(page, 'pellicule'))) await page.click('#btn-reperes')
    const carte = page.locator('#pel-defile .pel-carte[data-id]').first()
    if ((await carte.count()) === 0) throw new Error('appuyerReperes : aucun repère à gérer (TP2 : la gestion est le menu d’une carte) — poser un repère d’abord, ou prendre ouvrirPellicule')
    await carte.scrollIntoViewIfNeeded()
    return carte.click({ button: 'right' })
  }
  if (await ouvert(page, 'reperes')) return page.keyboard.press('Escape')
  if (!(await ouvert(page, 'pellicule'))) await page.click('#btn-reperes')
  await page.click('#pel-gerer')
}

/** Ouvre la PELLICULE des Repères (TP1) si elle ne l'est pas — la bande seule,
 * sans gestion ; sur l'arbre d'avant TP1, l'icône (qui ouvre le panneau). */
export async function ouvrirPellicule(page) {
  if (!(await page.evaluate(() => document.getElementById('pellicule') !== null))) {
    if (!(await ouvert(page, 'reperes'))) await page.click('#btn-reperes')
    return
  }
  if (!(await ouvert(page, 'pellicule'))) await page.click('#btn-reperes')
}

/** La PORTE des Repères qui n'exige aucun repère (recenser ce qu'elle ouvre) :
 * TP2, la pellicule ; avant, l'appui d'avant (panneau par ⚙). */
export async function appuyerPorteReperes(page) {
  if (await parMenu(page)) return ouvrirPellicule(page)
  return appuyerReperes(page)
}

/** Ouvre la gestion des Repères si elle ne l'est pas (jamais ne la referme) :
 * le panneau (base), le menu de la première carte (TP2). */
export async function ouvrirReperes(page) {
  if (await parMenu(page)) {
    if (!(await menuOuvert(page))) await appuyerReperes(page)
    return
  }
  if (!(await ouvert(page, 'reperes'))) await appuyerReperes(page)
}

/**
 * LE BOUTON QUE VISE LA POINTE de la gestion des Repères, en UN sélecteur
 * valable partout : ⚙ de la pellicule (TP1), l'icône (avant TP1), la carte
 * dont le menu est ouvert (TP2, `aria-expanded`). `querySelector` rend le
 * premier élément du document qui satisfait l'un des trois — et un seul des
 * trois peut l'être.
 */
export const ANCRE_REPERES = 'body:has(#pel-gerer) #pel-gerer, body:not(:has(#pellicule)) #btn-reperes, body:has(#pel-menu) #pel-defile [aria-expanded="true"]'

/** LA SURFACE de la gestion des Repères, au même titre : le panneau (avant
 * TP2), le menu de la carte (TP2). */
export const RACINE_REPERES = 'body:not(:has(#pel-menu)) #reperes, body:has(#pel-menu) #pel-menu'

/**
 * Choisit les Ciseaux (`btn-ciseaux`) ou le Cutter (`btn-cutter`) comme la main :
 * l'onglet est dans la barre de Sélection, qu'on ouvre par S (`#btn-selection`)
 * si elle n'est pas à l'écran. Rend l'outil lu après le tap.
 */
export async function choisirCoupe(page, bouton) {
  const vu = () => page.locator(bouton).isVisible()
  if (!(await vu())) {
    await page.click('#btn-selection')
    await page.waitForTimeout(120)
  }
  if (!(await vu())) throw new Error(`${bouton} introuvable, même barre de Sélection ouverte`)
  await page.click(bouton)
  await page.waitForTimeout(80)
  return page.evaluate(() => window.__encre.tools.tool)
}

/**
 * LA PORTE DU STUDIO DE BROSSE (TL2) : le bouton carré de la barre latérale est
 * devenu la PIPETTE. Le Studio s'ouvre d'un tap sur la carte ACTIVE de la
 * bibliothèque — sous la gomme, par sa rangée « Studio de la gomme » (TG : le
 * résumé « portée · échelle › » du bandeau, même id, qui ouvre la section Gomme). Sur un
 * arbre d'avant (pas de `#bib-studio-gomme`), le carré l'ouvrait : on le tape.
 * Rend vrai si le Studio est ouvert.
 */
export async function ouvrirStudio(page) {
  if (await ouvert(page, 'studio')) return true
  if (await page.evaluate(() => document.getElementById('bib-studio-gomme') === null)) {
    await page.click('#btn-modify')
    await page.waitForTimeout(200)
    return ouvert(page, 'studio')
  }
  const gomme = await page.evaluate(() => window.__encre.tools.tool === 'eraser')
  const bouton = gomme ? '#btn-gomme' : '#btn-brosse'
  for (let i = 0; i < 3 && !(await ouvert(page, 'brosses')); i++) {
    await page.click(bouton)
    await page.waitForTimeout(120)
  }
  if (!(await ouvert(page, 'brosses'))) return false
  if (gomme) await page.click('#bib-studio-gomme')
  else {
    // La carte active peut être rangée dans un autre rayon que celui montré.
    const rayon = await page.evaluate(() => {
      const b = document.querySelector('#brosses .grille button.actif')
      return b instanceof HTMLElement && b.hidden ? (b.dataset.rayon ?? null) : null
    })
    if (rayon !== null) {
      await page.click(`#bib-rayon-${rayon}`)
      await page.waitForTimeout(60)
    }
    await page.click('#brosses .grille button.actif')
  }
  await page.waitForTimeout(200)
  return ouvert(page, 'studio')
}

/**
 * LA PORTÉE (OU L'ÉCHELLE) DE LA GOMME PAR SON VRAI BOUTON, désigné par son
 * `title` — panneau de la gomme OUVERT, et REFERMÉ au retour. Depuis TG, ces
 * réglages vivent au Studio, section Gomme : le résumé du bandeau
 * (`#bib-studio-gomme`) y mène, « Terminé » referme (le Studio a fermé le
 * panneau). Sur un arbre d'avant, le bouton est dans le popover et un tap sur
 * la Gomme le referme.
 */
export async function cliquerReglageGomme(page, titre) {
  if (await page.evaluate(() => document.getElementById('bib-gomme-bandeau') !== null)) {
    await page.click('#bib-studio-gomme')
    await page.waitForTimeout(200)
    await page.click(`#studio-section-gomme button[title="${titre}"]`)
    await page.waitForTimeout(120)
    await page.click('#studio-fermer')
    await page.waitForTimeout(150)
    return
  }
  await page.click(`button[title="${titre}"]`)
  await page.waitForTimeout(120)
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
}
