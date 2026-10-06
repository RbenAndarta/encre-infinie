/** Petits composants DOM : installés une fois, activés par les seuls boutons. */

/** Une activation commune au clic natif, au toucher et au rejeu du clavier.
 * Le posé ne monte pas aux filets du canvas ; le clic porte l'unique action. */
export function auBoutonUi(bouton: HTMLButtonElement, action: () => void): void {
  bouton.addEventListener('pointerdown', (ev) => ev.stopPropagation())
  // Après un focus souris, le clavier transverse ne rejoue pas le bouton.
  // L'activation native garde alors sa touche, sans valider la sélection ni
  // armer le pan derrière le panneau. Au focus clavier, la capture commune
  // l'a déjà consommée avant d'arriver ici.
  bouton.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') ev.stopPropagation()
  })
  bouton.addEventListener('click', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    action()
  })
}

/** Ferme les bulles d'un panneau. Échap peut rendre le focus à leur bouton. */
export function fermerBulles(root: ParentNode, rendreFocus = false): boolean {
  let fermee = false
  for (const bouton of root.querySelectorAll<HTMLButtonElement>('[data-ui-info][aria-expanded="true"]')) {
    const bulle = document.getElementById(bouton.getAttribute('aria-controls') ?? '')
    if (bulle !== null) bulle.hidden = true
    bouton.setAttribute('aria-expanded', 'false')
    if (rendreFocus) bouton.focus({ preventScroll: true })
    fermee = true
  }
  return fermee
}

/** Un résumé visible au toucher/clavier, puis une porte vers l'Aide complète.
 * Aucun listener de canvas, observateur ou lecture de layout. Le clavier
 * transverse rejoue pointerdown puis click : seule click porte l'action. */
export function installerBulles(root: ParentNode, ouvrirAide: (cible: string) => void): void {
  for (const bouton of root.querySelectorAll<HTMLButtonElement>('[data-ui-info]')) {
    auBoutonUi(bouton, () => {
      const bulle = document.getElementById(bouton.getAttribute('aria-controls') ?? '')
      if (bulle === null) return
      const ouvrir = bulle.hidden
      fermerBulles(root)
      bulle.hidden = !ouvrir
      bouton.setAttribute('aria-expanded', String(ouvrir))
      bouton.focus({ preventScroll: true })
    })
  }
  for (const lien of root.querySelectorAll<HTMLButtonElement>('[data-ui-aide]')) {
    auBoutonUi(lien, () => {
      const cible = lien.dataset.uiAide
      if (cible === undefined) return
      fermerBulles(root)
      ouvrirAide(cible)
    })
  }
}
