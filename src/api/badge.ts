/**
 * LE BADGE « PILOTAGE » — la seule UI de ce sous-projet, et elle existe pour
 * une règle : jamais d'état sans indicateur NI SORTIE (règle UX de Reda).
 *
 * Il ne fabrique aucun style et n'injecte aucun nœud : le DOM et le CSS vivent
 * dans `index.html`, comme `#sans-sauvegarde` dont il copie exactement le
 * motif. Un badge stylé en JS aurait deux vérités de thème à tenir d'accord.
 */
export interface Badge {
  maj(compte: number, lotOuvert: boolean, clients: number): void
  visible(): boolean
}

export function installBadge(couper: () => void): Badge {
  const el = document.getElementById('pilotage')
  const txt = document.getElementById('pilotage-texte')
  const btn = document.getElementById('pilotage-couper')
  if (el === null || txt === null || btn === null) {
    // Le DOM manque : on ne peut pas se taire, mais on ne peut pas non plus
    // empêcher la façade de fonctionner. On le DIT, une fois.
    console.warn('[encre] badge de pilotage absent du DOM — l’état de la façade n’aura pas d’indicateur')
    return { maj: () => {}, visible: () => false }
  }
  btn.addEventListener('click', () => couper())
  return {
    maj(compte, lotOuvert, clients) {
      const actif = compte > 0 || lotOuvert || clients > 0
      if (!actif) {
        /**
         * SORTIE SÈCHE QUAND RIEN NE CHANGE. `maj` est appelée à CHAQUE frame
         * par le ticker de drainage, et la très grande majorité de ces appels
         * trouvent un badge déjà masqué. Réécrire `hidden` à l'identique 120
         * fois par seconde touche un attribut réfléchi pour rien ; le test est
         * une lecture de booléen, et il rend ce ticker gratuit au repos.
         */
        if (el.hidden) return
        el.hidden = true
        return
      }
      // DÉVOILER PUIS ÉCRIRE (même raison que le bandeau de sauvegarde : un
      // `role="status"` masqué est absent de l'arbre d'accessibilité).
      el.hidden = false
      const morceaux = [`Pilotage · ${compte}`]
      if (lotOuvert) morceaux.push('lot ouvert')
      if (clients > 0) morceaux.push(`${clients} client${clients > 1 ? 's' : ''}`)
      txt.textContent = morceaux.join(' · ')
    },
    visible: () => el.hidden === false,
  }
}
