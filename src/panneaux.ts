/**
 * REGISTRE DES PANNEAUX PLEINS (vague 7, T4).
 *
 * Trois panneaux occupent aujourd'hui le centre de l'écran, opaques, au même
 * `z-index` : l'aide-mémoire (`?`), le Brush Studio, et la Galerie. Ils
 * s'excluent mutuellement — un panneau ouvert DERRIÈRE un autre serait un état
 * sans indicateur ni sortie (règle UX de Reda).
 *
 * Jusqu'ici l'exclusion était écrite à la main, chacun nommant l'autre :
 * `toggleAide` appelait `closeStudio`, `toggleStudio` appelait `closeAide`, avec
 * un cycle d'imports assumé entre les deux modules. À DEUX panneaux c'était deux
 * lignes ; à TROIS c'est six, plus un cycle à trois branches, et le prochain
 * panneau paierait la même dette une quatrième fois. La note d'architecture de
 * la vague 4 disait de factoriser au troisième : c'est ici.
 *
 * Le registre ne connaît rien des panneaux qu'il ferme — juste une fonction qui
 * rend VRAI si elle avait quelque chose à fermer. C'est ce qui lui permet de
 * n'avoir AUCUN import : pas de cycle possible, et un panneau futur s'inscrit
 * sans toucher aux autres.
 *
 * Ce qu'il ne fait PAS, et c'est délibéré : fermer le QuickMenu. Le menu radial
 * n'est pas un panneau plein, et surtout il APPELLE ce registre en s'ouvrant —
 * l'y inclure le ferait se fermer lui-même. Chaque appelant garde donc son
 * `closeQuick()`, à l'endroit où il sait s'il est concerné.
 */

/** Fermetures inscrites, dans l'ordre d'installation. Trois entrées, jamais
 * parcourues dans une frame : la liste est lue par Échap et par l'ouverture
 * d'un panneau, deux gestes d'interface. */
const pleins: Array<(sortie: boolean) => boolean> = []
/** Les panneaux pleins MODAUX au clavier (la Galerie) : ouverts, le clavier du
 * dessin caché dessous ne doit plus rien recevoir. Lue à chaque touche, jamais
 * par frame. */
const gardesClavier: Array<() => boolean> = []

/** Inscrit un panneau plein. Sa fonction doit être IDEMPOTENTE et rendre faux
 * quand il n'y avait rien à fermer — c'est ce booléen qui dit à Échap que la
 * touche a été consommée et qu'elle ne doit pas, en plus, désélectionner.
 * `sortie` est vrai quand c'est l'UTILISATEUR qui quitte le panneau (Échap),
 * faux quand un autre panneau lui fait place : seule la première rend le focus
 * au bouton d'ouverture.
 *
 * `gardeClavier`, s'il est donné, dit si le panneau est ouvert et MODAL : le
 * Studio a sa propre garde (`studioGardeClavier`, avec son levier de banc),
 * l'Aide n'en a pas (elle se lit par-dessus le dessin et se referme à `?`). */
export function enregistrerPanneauPlein(fermer: (sortie: boolean) => boolean, gardeClavier?: () => boolean): void {
  pleins.push(fermer)
  if (gardeClavier !== undefined) gardesClavier.push(gardeClavier)
}

/**
 * Un panneau plein modal est-il ouvert ? Même contrat que `studioGardeClavier`,
 * et branchée aux MÊMES trois endroits (main.ts, tools.ts, palette.ts) : Suppr,
 * ⌘Z, les lettres d'outil, la palette, et Échap qui tomberait sur un mode caché
 * (le dégradé) n'atteignent plus le dessin qu'on ne voit pas.
 */
export function panneauPleinGardeClavier(): boolean {
  for (const g of gardesClavier) if (g()) return true
  return false
}

/**
 * Ferme tous les panneaux pleins. Deux usages, un seul code :
 *
 *  - « je m'ouvre, faites place » : l'appelant s'est déjà ouvert ou n'est pas
 *    encore ouvert, donc sa propre fermeture est un no-op — inutile de
 *    s'exclure de la liste, et une exception de moins à tenir juste ;
 *  - Échap (`sortie` vrai) : rend VRAI si quelque chose s'est fermé.
 *
 * Ferme TOUT plutôt que le premier trouvé : si l'exclusion venait à être rompue
 * par un chemin futur, Échap ne laisserait pas un panneau vivant derrière lui.
 */
export function fermerPanneauxPleins(sortie = false): boolean {
  let ferme = false
  for (const f of pleins) if (f(sortie)) ferme = true
  return ferme
}
