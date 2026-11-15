/**
 * LA BARRE DU HAUT À PETITE LARGEUR (bloc 7) — trois paliers, décidés par la
 * MESURE de la barre elle-même, jamais par une `@media` en px : la taille du
 * texte (la Galerie s'élargit de 22 px à 160 %) et le miroir gaucher déplacent
 * les seuils, qu'une cote figée aurait donc faux.
 *
 * Mesuré sur la base (6b1fff6) : le « ••• » centré chevauchait des boutons dès
 * 775 px (iPad mini portrait compris), et sous 657 px les outils de peinture
 * sortaient de la fenêtre — `#btn-calques` à 483-523 sur 480.
 *
 *  1. `pleine` — le « ••• » tient centré sur la barre : rien ne change ;
 *  2. `en-ligne` — il quitte le centre et se range dans le flux, entre les deux
 *     zones (aucun accès perdu, aucun tap de plus) ;
 *  3. `repliee` — comme Procreate Pocket (apparence à confirmer : aucune
 *     capture) : la zone gauche garde la Galerie et « Modifier », la zone droite
 *     reste en place (peindre reste à un tap) ; Actions, Ajustements,
 *     Sélection, Transformation, Repères et le « ••• » passent dans une
 *     SOUS-BARRE ouverte par « Modifier ». Ils y sont DÉPLACÉS, pas clonés :
 *     mêmes `id`, mêmes écouteurs, leurs panneaux s'ancrent dessus comme avant.
 *
 * LA MESURE SE FAIT TOUJOURS DANS LA DISPOSITION PLEINE : les boutons repliés
 * sont remis à leur place, la barre mesurée, puis la décision appliquée — dans
 * la même tâche, sans image intermédiaire. C'est ce qui rend la règle sans
 * boucle et sans hystérésis à régler : rien de ce qu'écrit la décision n'entre
 * dans la mesure suivante, et la barre (fixe, pleine largeur) ne change pas de
 * taille quand ses enfants bougent — son `ResizeObserver` ne se relance pas.
 *
 * HORS DU CHEMIN POINTEUR→PIXEL, par construction : la mesure ne part que du
 * redimensionnement de la barre (fenêtre, plein écran qui la masque puis la
 * rend), d'un changement de taille du texte (`--echelle-texte` sur la racine)
 * ou du miroir (`data-main`). Le signe de « Modifier » suit les classes des
 * boutons repliés par un `MutationObserver` qui ne lit aucun layout et n'écrit
 * que ce qui change. `sondeBarre` le compte pour le banc.
 */
import { auBoutonUi } from './panneau-ui'
import { onPopoverChange, popoverActif, togglePopover } from './tools'

export type Palier = 'pleine' | 'en-ligne' | 'repliee'

/** LA SONDE DU BANC : mesures jouées et bascules de palier depuis le
 * chargement — `banc:barre-etroite` y lit qu'un trait n'en déclenche aucune. */
export const sondeBarre = { mesures: 0, bascules: 0 }

/** La sous-barre est-elle ouverte ? Lu par la chaîne d'Échap de `main.ts`. */
let ouverteFn: () => boolean = () => false
/** Ferme la sous-barre ; `true` si elle était ouverte. */
let fermerFn: () => boolean = () => false
export const sousBarreOuverte = (): boolean => ouverteFn()
/**
 * ÉCHAP NE FAIT QU'UNE CHOSE (règle de T2, famille A85) : la sous-barre ne se
 * ferme pas par son propre écouteur — il ne saurait pas si la même touche vient
 * de quitter une sélection, un plein écran ou un geste (la chaîne de `main.ts`
 * consomme par `return`, sans `preventDefault`). C'est la chaîne qui l'appelle,
 * à sa place : après tout ce qui se défait, avant la sortie de l'outil de
 * Sélection.
 */
export const fermerSousBarre = (): boolean => fermerFn()

/** Jeu entre le « ••• » et une zone, en px CSS : en deçà, ils se touchent. */
const JEU = 8
/** Les panneaux des outils de PEINTURE, posés sous la zone droite : sur un
 * téléphone ils couvrent toute la largeur, sous-barre comprise. */
const PANNEAUX_DE_DROITE = ['brosses', 'palette', 'calques']
/** Les panneaux ANCRÉS sur un bouton qui passe dans la sous-barre (Texte pointe
 * la clé d'Actions ; la pellicule porte la pastille des Repères). Un ajustement
 * EN COURS n'en est pas un : sa barre vit à part, et son menu s'est fermé à son
 * ouverture. L'écran des GUIDES non plus (étude UI 4 § 4.1) : il ne s'ancre à
 * rien, et une rotation d'iPad ne doit pas le fermer en perdant son instantané. */
const PANNEAUX_DE_LA_SOUS_BARRE = ['actions', 'texte', 'ajust', 'pellicule']

export function installerBarreEtroite(): void {
  const barre = document.getElementById('topbar')
  const zoneG = barre?.querySelector<HTMLElement>('.zone.gauche') ?? null
  const zoneD = barre?.querySelector<HTMLElement>('.zone.droite') ?? null
  const laterale = document.getElementById('sidebar')
  const masquer = document.getElementById('btn-masquer')
  const modifier = document.getElementById('btn-modifier') as HTMLButtonElement | null
  const sous = document.getElementById('sous-barre')
  if (barre === null || zoneG === null || zoneD === null || masquer === null || modifier === null || sous === null) {
    console.warn('[encre] barre étroite : élément de la barre haute absent du DOM')
    return
  }
  /** Les boutons qui passent dans la sous-barre, dans l'ordre de la zone
   * gauche (le filet compris : il y sépare encore Procreate et Repères). */
  const replies = ['btn-actions', 'btn-ajust', 'btn-selection', 'btn-transform', 'sep-reperes', 'btn-reperes']
    .map((id) => document.getElementById(id))
    .filter((e): e is HTMLElement => e !== null)

  let palier: Palier = 'pleine'
  const ouverte = (): boolean => !sous.hidden

  /** Remet chaque bouton replié à sa place de la disposition pleine. */
  const deplier = (): void => {
    if (replies[0]?.parentElement === zoneG) return
    zoneG.append(...replies)
    barre.insertBefore(masquer, zoneD)
  }
  const replier = (): void => {
    if (replies[0]?.parentElement === sous) return
    sous.append(...replies, masquer)
  }

  /**
   * LES SURFACES SOUS LES BARRES (petit écran) — posées ici, à l'ouverture et à
   * la fermeture de la sous-barre et à chaque mesure de la barre (fenêtre,
   * texte, miroir), jamais par frame :
   *  · la VOIE HAUTE (`--voie-haute` sur `body`, 52 px par défaut dans la
   *    feuille) : toast, bandeaux, carte d'ajustement passent sous la
   *    sous-barre quand elle est ouverte, au lieu de la couvrir ;
   *  · la BARRE LATÉRALE, centrée sur la fenêtre tant qu'elle tient entre le
   *    bas des barres et le bas de l'écran — ou le haut de la pellicule des
   *    Repères ouverte (8 px de jeu) — la pose d'origine au
   *    pixel, variables absentes ; sinon poussée sous les barres, et plafonnée
   *    à la place libre si elle ne tient pas du tout (ses curseurs cèdent,
   *    feuille). Sa taille NATURELLE se lit variables retirées, dans la même
   *    tâche : rien d'intermédiaire n'est peint, et aucun observateur ne la
   *    regarde (le relire en boucle est ce qu'on évite).
   */
  const poserSurfaces = (): void => {
    const barresBas = !sous.hidden ? sous.getBoundingClientRect().bottom : barre.getBoundingClientRect().bottom
    if (!sous.hidden) document.body.style.setProperty('--voie-haute', `${Math.round(barresBas + 8)}px`)
    else document.body.style.removeProperty('--voie-haute')
    if (laterale === null) return
    laterale.style.removeProperty('--laterale-decalage')
    laterale.style.removeProperty('--laterale-plafond')
    laterale.style.removeProperty('--laterale-defilement')
    const r = laterale.getBoundingClientRect()
    if (r.height === 0 || barresBas === 0) return // masquée (plein écran) : son retour remesure
    const haut = barresBas + 8
    // La pellicule des Repères ouverte (76 px en bas, pleine largeur) est un
    // plancher : sans lui, elle couvrait Annuler et Rétablir à 320 × 568.
    const pell = document.getElementById('pellicule')
    const plancher = pell !== null && pell.classList.contains('ouvert') && pell.getClientRects().length > 0 ? pell.getBoundingClientRect().top : window.innerHeight
    const bas = plancher - 8
    if (r.top >= haut - 0.5 && r.bottom <= bas + 0.5) return
    if (r.height <= bas - haut) {
      laterale.style.setProperty('--laterale-decalage', `${haut - r.top}px`)
      return
    }
    // `max-height` vise la boîte de CONTENU : rembourrage et liseré s'en retirent.
    const c = getComputedStyle(laterale)
    const bords = parseFloat(c.paddingTop) + parseFloat(c.paddingBottom) + parseFloat(c.borderTopWidth) + parseFloat(c.borderBottomWidth)
    laterale.style.setProperty('--laterale-decalage', `${(haut + bas) / 2 - window.innerHeight / 2}px`)
    laterale.style.setProperty('--laterale-plafond', `${bas - haut - bords}px`)
    // Plus courte que ce que ses curseurs peuvent céder (téléphone en paysage) :
    // elle défile — plafonnée mais tenable, ses curseurs gardent leur minimum.
    // Seulement là : un conteneur qui défile rogne aussi ce qui dépasse sur
    // les côtés, et il n'a rien à faire défiler quand les curseurs suffisent.
    let cede = 0
    for (const e of laterale.querySelectorAll<HTMLElement>(':scope > input[type="range"]')) {
      if (e.getClientRects().length > 0) cede += e.getBoundingClientRect().height - parseFloat(getComputedStyle(e).minHeight)
    }
    if (r.height - cede > bas - haut) laterale.style.setProperty('--laterale-defilement', 'auto')
  }

  /** Ouvre ou ferme la sous-barre ; la pastille `.ouvert` de « Modifier » dit
   * qu'elle est ouverte. Les surfaces sous les barres suivent (`poserSurfaces`). */
  const ouvrir = (oui: boolean): void => {
    if (sous.hidden === !oui) return
    sous.hidden = !oui
    modifier.classList.toggle('ouvert', oui)
    modifier.setAttribute('aria-expanded', String(oui))
    poserSurfaces()
    signe()
  }
  ouverteFn = (): boolean => palier === 'repliee' && !sous.hidden
  fermerFn = (): boolean => {
    if (sous.hidden) return false
    ouvrir(false)
    return true
  }

  /** LE SIGNE D'UN ÉTAT CACHÉ : sous-barre fermée, un bouton replié allumé
   * (sélection armée, ajustement en cours, panneau ouvert) le serait sans
   * témoin — « Modifier » porte alors une pastille bleue. */
  const signe = (): void => {
    const cache = palier === 'repliee' && !ouverte() && replies.some((b) => b.classList.contains('actif') || b.classList.contains('ouvert'))
    if (modifier.classList.contains('signe') !== cache) modifier.classList.toggle('signe', cache)
  }

  const appliquer = (p: Palier): void => {
    // Un panneau ancré sur un bouton qui change de place se FERME au passage
    // (vers la sous-barre comme au retour) : son ancrage ne vise jamais un
    // bouton caché ni une pose périmée.
    if (p !== palier && (p === 'repliee' || palier === 'repliee')) {
      // Écran des guides ouvert : rien d'autre de la liste ne l'est (exclusion),
      // sauf la pellicule, FLOTTANTE, que `togglePopover(null)` garde — mais qui
      // fermerait l'écran au passage. On ne ferme donc rien.
      const ecranGuides = document.getElementById('guides')?.classList.contains('ouvert') === true
      if (!ecranGuides && PANNEAUX_DE_LA_SOUS_BARRE.some((id) => document.getElementById(id)?.classList.contains('ouvert') === true)) togglePopover(null)
    }
    if (p !== 'repliee') {
      ouvrir(false)
      deplier()
    } else replier()
    modifier.hidden = p !== 'repliee'
    if (barre.dataset.barre !== p) barre.dataset.barre = p
    if (p !== palier) sondeBarre.bascules++
    palier = p
    signe()
  }

  /** Mesure dans la disposition PLEINE, puis décide. Barre non rendue (plein
   * écran) : rien — son retour relance l'observateur. */
  const mesurer = (): void => {
    const w = barre.clientWidth
    if (w === 0) return
    sondeBarre.mesures++
    const focus = document.activeElement
    const repliee = palier === 'repliee'
    if (repliee) {
      deplier()
      modifier.hidden = true
      barre.dataset.barre = 'pleine'
    }
    const s = getComputedStyle(barre)
    const padG = parseFloat(s.paddingLeft)
    const padD = parseFloat(s.paddingRight)
    const g = zoneG.getBoundingClientRect().width
    const d = zoneD.getBoundingClientRect().width
    const m = masquer.getBoundingClientRect().width
    // Centré : chaque zone, de son bord, doit finir avant la moitié du « ••• ».
    const centre = Math.max(g + padG, d + padD) + m / 2 + JEU <= w / 2
    const enLigne = padG + g + JEU + m + JEU + d + padD <= w
    appliquer(centre ? 'pleine' : enLigne ? 'en-ligne' : 'repliee')
    poserSurfaces()
    // Un bouton déplacé perd le focus clavier : on le lui rend s'il se voit.
    if (focus instanceof HTMLElement && focus !== document.activeElement && focus.isConnected && focus.getClientRects().length > 0) {
      focus.focus({ preventScroll: true })
    }
  }

  // UNE CHOSE À LA FOIS, la règle de la barre (ouvrir un panneau ferme les
  // autres) : ouvrir la sous-barre ferme le panneau ouvert — un panneau de 360
  // la couvrirait sur un téléphone —, et un panneau de peinture qui s'ouvre
  // referme la sous-barre. Les fenêtres flottantes restent (`togglePopover`).
  auBoutonUi(modifier, () => {
    if (!ouverte() && popoverActif()) togglePopover(null)
    ouvrir(!ouverte())
  })
  // La pellicule s'ouvre et se ferme par `togglePopover` : la barre latérale
  // suit — seulement quand SON état change (une lecture de classe), car la
  // fermeture d'un panneau au premier posé sur la toile passe aussi par ici.
  const pellicule = document.getElementById('pellicule')
  let pelliculeOuverte = pellicule?.classList.contains('ouvert') === true
  onPopoverChange(() => {
    const p = pellicule?.classList.contains('ouvert') === true
    if (p !== pelliculeOuverte) {
      pelliculeOuverte = p
      poserSurfaces()
    }
    if (!ouverte()) return
    for (const id of PANNEAUX_DE_DROITE) {
      const el = document.getElementById(id)
      if (el !== null && el.classList.contains('ouvert') && !el.classList.contains('detache')) {
        ouvrir(false)
        return
      }
    }
  })

  new ResizeObserver(mesurer).observe(barre)
  // Une fenêtre qui ne change que de HAUTEUR ne redimensionne pas la barre :
  // la barre latérale se repose quand même.
  window.addEventListener('resize', poserSurfaces)
  new MutationObserver(mesurer).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-main'] })
  // Les boutons repliés n'ont de signe à porter que dans la sous-barre ; un
  // état posé pendant qu'ils étaient dans la zone gauche se relit au repli
  // (`appliquer`), l'observateur suit ensuite.
  new MutationObserver(signe).observe(sous, { subtree: true, attributes: true, attributeFilter: ['class'] })
  mesurer()
}
