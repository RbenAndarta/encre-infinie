/** Pilote des préférences : les mêmes gestes sur la base et sur T1.
 * Aucun import d'un module de production ; les modèles se lisent dans __encre.
 */
export const PAGES_PREFS = ['apparence', 'pression', 'gestes', 'accessibilite']

export async function ouvrirPreferences(page, section = 'accueil') {
  if (!(await page.locator('#actions').evaluate((e) => e.classList.contains('ouvert')))) await page.click('#btn-actions')
  await page.click('#hub-tab-prefs')
  const pages = page.locator('#hub-vue-prefs [data-pref-page]')
  if (!(await pages.count())) return false // La base expose les contrôles à plat.
  const accueil = page.locator('#hub-vue-prefs [data-pref-page="accueil"]')
  if (!(await accueil.isVisible())) await page.locator('#hub-vue-prefs [data-pref-retour]:visible').click()
  if (section !== 'accueil') await page.locator(`#hub-vue-prefs [data-pref-ouvrir="${section}"]`).click()
  return true
}

export async function montrerPreference(page, id) {
  const section = await page.evaluate((i) => document.getElementById(i)?.closest('[data-pref-page]')?.dataset.prefPage ?? 'accueil', id)
  await ouvrirPreferences(page, section)
  await page.locator(`#${id}`).scrollIntoViewIfNeeded()
}

/** Pose un curseur réel et son repos ; l'appelant garde ses propres assertions. */
export async function reglerCurseurPreference(page, id, valeur) {
  await montrerPreference(page, id)
  await page.locator(`#${id}`).evaluate((e, v) => {
    if (!(e instanceof HTMLInputElement) || e.disabled || !e.getClientRects().length) throw new Error(`préférence ${e.id} non réglable`)
    e.value = String(v)
    e.dispatchEvent(new Event('input', { bubbles: true }))
    e.dispatchEvent(new Event('change', { bubbles: true }))
  }, valeur)
}

export async function reglerMainPreference(page, choix) {
  await ouvrirPreferences(page)
  const interrupteur = await interrupteurPreference(page, 'pref-main-gaucher')
  await interrupteur.setChecked(choix === 'gauche')
  return page.evaluate(() => document.documentElement.dataset.main)
}

export async function reglerBarrePreference(page, choix) {
  await ouvrirPreferences(page)
  const interrupteur = await interrupteurPreference(page, 'pref-barre-classique')
  await interrupteur.setChecked(choix === 'classique')
  return page.evaluate(() => document.getElementById('selection-bar').dataset.barres)
}

/** Un contrôle absent est une prémisse en échec, jamais un ancien bouton. */
export async function interrupteurPreference(page, id) {
  const interrupteur = page.locator(`#${id}`)
  if (!(await interrupteur.count()) || !(await interrupteur.evaluate((e) => e instanceof HTMLInputElement && e.type === 'checkbox' && e.getAttribute('role') === 'switch'))) {
    throw new Error(`interrupteur absent : #${id}`)
  }
  return interrupteur
}

export async function reglerApparencePreference(page, choix) {
  await ouvrirPreferences(page, 'apparence')
  await page.click(`[data-apparence-choix="${choix}"]`)
  return page.evaluate(() => window.__encre.apparenceEtat())
}
