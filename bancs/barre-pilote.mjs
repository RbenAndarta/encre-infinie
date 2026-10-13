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

/** Ouvre Actions (s'il ne l'est pas) puis l'onglet donné. */
export async function ouvrirOngletActions(page, onglet) {
  if (!(await ouvert(page, 'actions'))) await page.click('#btn-actions')
  await page.click('#hub-tab-' + onglet)
}

/**
 * L'ancien appui sur T (`basculerTexte`), joué par les portes de la TB :
 *  · un bloc en saisie → il est POSÉ, panneau laissé tel quel (« Terminé ») ;
 *  · panneau armé, aucun bloc → il se FERME (Échap, la sortie de la TB) ;
 *  · sinon → Actions › Ajouter › « Ajouter du texte » arme le panneau.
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
}

/** Ouvre le panneau Texte s'il ne l'est pas (jamais ne le referme). */
export async function ouvrirTexte(page) {
  if (!(await ouvert(page, 'texte'))) await appuyerTexte(page)
}

/**
 * L'ancien appui sur le bouton Guides (`togglePopover('guides')`) : ouvert, le
 * panneau se ferme (Échap) ; fermé, Actions › Toile › « Modifier le guide »
 * l'ouvre.
 */
export async function appuyerGuides(page) {
  if (await ancienBouton(page, 'btn-guides')) return page.click('#btn-guides')
  if (await ouvert(page, 'guides')) return page.keyboard.press('Escape')
  await ouvrirOngletActions(page, 'toile')
  await page.click('#act-guide-modifier')
}

/** Ouvre le panneau Guides s'il ne l'est pas (jamais ne le referme). */
export async function ouvrirGuides(page) {
  if (!(await ouvert(page, 'guides'))) await appuyerGuides(page)
}

/**
 * L'ancien appui sur l'icône Repères (`togglePopover('reperes')`), joué sur la
 * base comme sur TP1. Depuis TP1 (bloc 7), l'icône ouvre la PELLICULE (bande
 * basse) et le panneau de gestion `#reperes` s'ouvre par son ⚙ (`#pel-gerer`) :
 *  · sans pellicule (base) → l'icône, comme avant ;
 *  · panneau ouvert → il se ferme (Échap, qui referme aussi la pellicule) ;
 *  · sinon → la pellicule (si elle n'est pas ouverte), puis ⚙.
 */
export async function appuyerReperes(page) {
  const pellicule = await page.evaluate(() => document.getElementById('pellicule') !== null)
  if (!pellicule) return page.click('#btn-reperes')
  if (await ouvert(page, 'reperes')) return page.keyboard.press('Escape')
  if (!(await ouvert(page, 'pellicule'))) await page.click('#btn-reperes')
  await page.click('#pel-gerer')
}

/** Ouvre le panneau Repères s'il ne l'est pas (jamais ne le referme). */
export async function ouvrirReperes(page) {
  if (!(await ouvert(page, 'reperes'))) await appuyerReperes(page)
}

/**
 * LE BOUTON QUE VISE LA POINTE du panneau Repères, en UN sélecteur valable des
 * deux côtés : ⚙ de la pellicule quand elle existe (TP1), l'icône sinon (base).
 * `querySelector` rend le premier élément du document qui satisfait l'un des
 * deux — et un seul des deux peut être satisfait.
 */
export const ANCRE_REPERES = 'body:has(#pel-gerer) #pel-gerer, body:not(:has(#pel-gerer)) #btn-reperes'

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
