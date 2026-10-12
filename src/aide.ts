/**
 * AIDE-MÉMOIRE des raccourcis (vague 4, tranche 2) — DOM pur, hors chemin
 * chaud. Le panneau est écrit EN DUR dans `index.html` (zéro construction, zéro
 * allocation) ; ce module ne fait que l'ouvrir et le fermer.
 *
 * Quatre sorties, toutes exigées par la règle UX de Reda (jamais d'état sans
 * indicateur ni sortie) : la touche `?` (la même ouvre et ferme), Échap, un
 * clic dehors, et sa croix. L'INDICATEUR est le bandeau d'astuces en bas
 * d'écran, qui nomme la touche — il n'est délibérément PAS cliquable : il court
 * sur une zone de dessin (cf. son `pointer-events: none` dans index.html).
 */

import { enregistrerPanneauPlein, fermerPanneauxPleins } from './panneaux'
import { closeQuick } from './quickmenu'

let el: HTMLDivElement | null = null
/** Miroir de la classe `ouvert`, tenu ICI : le filtre du clic dehors s'exécute
 * au posé de CHAQUE trait, il ne doit pas coûter une lecture du DOM. */
let ouvert = false

/** L'Aide est-elle ouverte ? Le miroir, sans lecture du DOM. */
export function aideOuverte(): boolean {
  return ouvert
}

/** Ferme le panneau. Renvoie VRAI s'il était ouvert — l'appelant sait alors
 * que sa touche a été consommée (Échap ne doit pas, en plus, désélectionner). */
export function closeAide(): boolean {
  if (!ouvert || el === null) return false
  ouvert = false
  el.classList.remove('ouvert')
  return true
}

export function toggleAide(): void {
  if (el === null) return
  if (closeAide()) return
  // Exclusion mutuelle des panneaux PLEINS : même `z-index`, tous opaques —
  // celui qui s'ouvre ferme les autres, sans quoi le premier resterait ouvert
  // DERRIÈRE, sans indicateur. Depuis la 7.4 le registre le fait pour tout le
  // monde (`panneaux.ts`) : ils étaient deux à se nommer l'un l'autre, ils sont
  // trois, et le cycle d'imports qui allait avec a disparu.
  fermerPanneauxPleins()
  // Et le QuickMenu (4.10), qui n'est pas un panneau plein mais obéit à la
  // même doctrine : celui qui s'ouvre ferme les autres. C'était le SEUL trou
  // de l'exclusion — le menu ouvert au TAP survit à un clic (il n'y en a pas)
  // et `?` l'aurait donc recouvert d'une aide, laissant un menu vivant mais
  // invisible sous elle : Échap fermait alors le menu que personne ne voyait,
  // et il en fallait un second pour l'aide. `quickmenu.ts` n'importe rien
  // d'ici : aucun cycle.
  closeQuick()
  ouvert = true
  el.classList.add('ouvert')
}

export function installAide(): void {
  el = document.getElementById('aide') as HTMLDivElement
  enregistrerPanneauPlein(closeAide)
  document.getElementById('aide-fermer')!.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    closeAide()
  })
  /**
   * Clic DEHORS = fermer, et RIEN d'autre : en phase de CAPTURE, avec arrêt de
   * propagation, pour que ce clic-là ne dépose pas aussi un trait sous le
   * panneau qu'il vient de refermer. Le early-return sur un booléen de module
   * garde le posé d'un trait à exactement une comparaison quand l'aide est
   * fermée — c'est-à-dire toujours, pendant qu'on dessine.
   */
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (!ouvert || el === null) return
      if (el.contains(ev.target as Node)) return
      ev.stopPropagation()
      ev.preventDefault()
      closeAide()
    },
    true,
  )
}
