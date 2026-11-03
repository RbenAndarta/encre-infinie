/**
 * UN CURSEUR N'EST PAS UN CHAMP DE SAISIE (KO V9, campagne de finalisation).
 *
 * Deux questions vivaient jusqu'ici dans UN prédicat recopié en ligne dans
 * quatre gestionnaires de touches (main.ts, tools.ts, palette.ts, texte.ts) —
 * et la plus grossière l'emportait :
 *
 * 1. « la cible ÉCRIT-elle du texte ? » — un renommage de calque, le champ
 *    hexadécimal : elle garde TOUTES ses touches, Échap, lettres, ⌘Z compris.
 *    C'est `dansUnChamp`, et il ne compte que `textarea`, `select`,
 *    `contenteditable` et les `input` de SAISIE (texte, nombre, date…) ;
 * 2. « la cible se PILOTE-t-elle aux flèches ? » — un `input[type=range]`
 *    (les curseurs Taille/Opacité de la sidebar), une case, un radio : les
 *    flèches lui appartiennent, mais Échap, `f`, `e`, `1`, ⌘Z, Suppr sont des
 *    touches d'ÉTAT que rien n'oblige à lui donner. C'est `capteLesFleches`.
 * 3. (lot P0 d'interface, 30/09) « la cible est-elle un BOUTON focalisé au
 *    CLAVIER ? » — Entrée et Espace l'activent. C'est `boutonAuClavier`, et
 *    c'est la seule question qui demande un ÉTAT (la modalité du focus, relevée
 *    à `focusin` par `suivreLeFocus`, posé une fois par main.ts). Le même
 *    suivi tient la SAISIE focalisée : un posé sur la toile la quitte, Échap
 *    l'abandonne (`abandonnerSaisie`).
 *
 * Avant : toucher un curseur de la sidebar à la souris neutralisait TOUS les
 * raccourcis jusqu'au prochain clic ailleurs — sous un ajustement ouvert,
 * Échap ne faisait rien alors que la barre annonce « Échap = annuler ».
 *
 * UN SEUL module, importé par les quatre gestionnaires : une garde recopiée
 * quatre fois se corrige une fois sur quatre (garde du 2026-09-02). Aucune
 * dépendance : ce fichier ne peut créer de cycle.
 */

/** Types d'`input` qui NE saisissent PAS de texte : ils n'ont rien à faire des
 * touches d'état, et aucun n'utilise Échap. */
const INPUTS_SANS_SAISIE = new Set([
  'range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file', 'image',
])

export function dansUnChamp(e: KeyboardEvent): boolean {
  return estUnChamp(e.target)
}

/** La même question posée à un ÉLÉMENT, là où il n'y a pas de touche : le clic
 * dans la boîte de texte, qui rend le clavier à la composition (texte.ts), ne
 * retire JAMAIS le focus d'une saisie. */
export function estUnChamp(cible: EventTarget | null): boolean {
  if (!(cible instanceof HTMLElement)) return false
  if (cible.isContentEditable) return true
  if (cible.tagName === 'TEXTAREA' || cible.tagName === 'SELECT') return true
  // La liste ouverte d'un menu (menu-ui.ts, T3b) garde ses touches comme le
  // `<select>` qu'elle remplace : un texte en cours ne lui prend pas Échap.
  // SAUF une liste qui ne prend QUE ses touches (`data-touches-propres`, la
  // liste des calques, T10) : elle arrête elle-même ↑ ↓ Espace Entrée F2, et
  // le reste — lettres d'outil, ⌘Z, Échap — reste à l'application. Comptée
  // comme une saisie, un simple clic dans sa marge aurait éteint tous les
  // raccourcis jusqu'au prochain trait.
  if (cible.getAttribute('role') === 'listbox') return !cible.hasAttribute('data-touches-propres')
  if (cible.tagName !== 'INPUT') return false
  // `type` rend toujours une chaîne (« text » par défaut) sur un HTMLInputElement.
  return !INPUTS_SANS_SAISIE.has((cible as HTMLInputElement).type.toLowerCase())
}

/** Rôles ARIA d'un élément qui s'ACTIVE comme un bouton, à Entrée et à Espace. */
const ROLES_BOUTON = new Set([
  'button', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'tab', 'radio', 'option', 'switch',
])

/** Un élément qui s'active COMME un bouton : `<button>`, ou un rôle ARIA de la
 * liste. Les `input`/`select`/`textarea` ont leur clavier natif : jamais. */
function activable(el: HTMLElement): boolean {
  if (el.tagName === 'BUTTON') return true
  if (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') return false
  return ROLES_BOUTON.has(el.getAttribute('role') ?? '')
}

/**
 * LE BOUTON QUI A REÇU LE FOCUS AU CLAVIER (lot P0 d'interface), ou `null`.
 *
 * Relevé à `focusin` et NULLE PART AILLEURS, parce que c'est le seul instant où
 * la modalité se lit encore : Chrome rend `:focus-visible` VRAI sur un bouton
 * cliqué dès la première frappe (mesuré : faux au `focusin` du clic, vrai au
 * `keydown` d'Espace qui suit). Lue à la touche, elle aurait donné Espace au
 * bouton qu'on venait de cliquer — et avalé l'espace d'un texte en cours.
 *
 * Un bouton SEULEMENT : un curseur focalisé (à la souris comme au clavier)
 * garde le comportement de V9 — il reste focalisé pendant qu'on dessine, ses
 * flèches sont à lui (`banc:gestes`, cas 3bis). Le clic dans la boîte de texte,
 * lui, rend le clavier à la composition (texte.ts, `texteSaisir`).
 */
let boutonClavier: HTMLElement | null = null

/**
 * LA SAISIE FOCALISÉE, et sa valeur au moment où elle a reçu le focus — relevées
 * au même `focusin`. Deux usages, deux défauts de la garde du lot P0 :
 * - FOCUS FANTÔME. Le posé du canvas fait `preventDefault` : après un code
 *   hexadécimal validé par Entrée (panneau Couleur DÉTACHÉ, qui reste ouvert),
 *   le focus restait dans le champ pendant qu'on redessinait. Tant que nav.ts
 *   confisquait Espace partout, ça ne se voyait pas ; depuis qu'Espace s'écrit
 *   dans une saisie, « Espace + glisser » tapait une espace dans le champ et
 *   posait un TRAIT au lieu de panner. Un posé sur la TOILE quitte donc la
 *   saisie — jamais un posé d'interface (Valider de la barre de sélection
 *   compte sur le champ d'angle qui garde son focus) ;
 * - ÉCHAP ABANDONNE. Quitter un champ par `blur` déclenche son `change`, donc
 *   VALIDE la saisie partielle (« 12 » dans Teinte appliqué, et jusqu'au fond
 *   du canvas quand le sélecteur le vise). La valeur d'entrée est remise avant
 *   le `blur` : aucun `change` ne part (mesuré par la garde).
 */
let saisie: HTMLElement | null = null
let valeurAuFocus: string | null = null
/** La toile de dessin (`surface` de main.ts) : le seul posé qui quitte une saisie. */
let toile: EventTarget | null = null

/**
 * Pose le suivi — UNE fois, par main.ts. Quatre écouteurs, aucun par frame :
 * - `focusin` / `focusout` / `change` tiennent `boutonClavier`, `saisie` et sa
 *   valeur ;
 * - un posé HORS du bouton focalisé au clavier le LIBÈRE. Presque tout posé de
 *   l'app fait `preventDefault`, donc ne déplace pas le focus : sans ce
 *   relâché, un bouton atteint par Tab garderait Espace et Entrée après qu'on
 *   est retourné dessiner — Espace ne serait plus le pan, mais l'activation du
 *   bouton oublié. Un posé sur la TOILE quitte aussi la saisie focalisée.
 *   En CAPTURE sur `window`, comme `endNudge` ; coût sur le chemin du trait :
 *   deux lectures de variable par posé. La saisie est quittée APRÈS le posé
 *   (`setTimeout`) : le posé lui-même ne touche pas au DOM, et le `change` qui
 *   part alors est celui d'un clic dehors. Les variables retombent AVANT le
 *   `blur` — un élément retiré du DOM ne rend pas toujours son `focusout`.
 */
export function suivreLeFocus(surface: EventTarget): void {
  toile = surface
  document.addEventListener('focusin', (e) => {
    const t = e.target
    boutonClavier = t instanceof HTMLElement && activable(t) && t.matches(':focus-visible') ? t : null
    saisie = t instanceof HTMLElement && estUnChamp(t) ? t : null
    valeurAuFocus = saisie instanceof HTMLInputElement || saisie instanceof HTMLTextAreaElement ? saisie.value : null
  })
  document.addEventListener('focusout', () => {
    boutonClavier = null
    saisie = null
    valeurAuFocus = null
  })
  // Une saisie VALIDÉE sans quitter le champ (Entrée dans l'hexadécimal) devient
  // la valeur à remettre : Échap ensuite ne doit pas afficher la couleur d'avant
  // pendant que le modèle tient la nouvelle. En bulle, donc APRÈS le
  // gestionnaire du champ, qui a pu normaliser ce qu'on a tapé.
  document.addEventListener('change', (e) => {
    if (e.target === saisie && (saisie instanceof HTMLInputElement || saisie instanceof HTMLTextAreaElement)) {
      valeurAuFocus = saisie.value
    }
  })
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (saisie !== null && e.target === toile) {
        const s = saisie
        saisie = null
        valeurAuFocus = null
        setTimeout(() => {
          if (document.activeElement === s) s.blur()
        }, 0)
      }
      if (boutonClavier === null) return
      if (e.target instanceof Node && boutonClavier.contains(e.target)) return
      const b = boutonClavier
      boutonClavier = null
      b.blur()
    },
    true,
  )
}

/**
 * LE BOUTON FOCALISÉ AU CLAVIER, ou `null` — la question 3 : Entrée et Espace
 * sont à lui (règle ARIA ; « les entrées de menu ne s'ouvrent pas à la touche
 * Entrée »). Rejoué en tap par main.ts, laissé à lui par texte.ts.
 *
 * Seulement s'il a reçu le focus AU CLAVIER (Tab) : Chrome focalise aussi un
 * bouton qu'on CLIQUE, et ce bouton-là ne confisque rien — Espace y reste le pan
 * (nav.ts) ou l'espace du texte en cours, Entrée garde son `click` natif.
 * `disabled` se relit ICI : un bouton peut s'éteindre sous le focus (Annuler,
 * pile épuisée).
 */
export function boutonAuClavier(cible: EventTarget | null): HTMLElement | null {
  const b = boutonClavier
  if (b === null || cible !== b) return null
  if (b.tagName === 'BUTTON' ? (b as HTMLButtonElement).disabled : b.getAttribute('aria-disabled') === 'true') return null
  return b
}

/**
 * ÉCHAP SORT D'UNE SAISIE EN L'ABANDONNANT (U1/A21, règle « Échap sort
 * toujours ») : la valeur qu'elle avait en recevant le focus est remise, puis le
 * champ est quitté — aucun `change`, donc rien d'écrit. Un `select` n'a rien à
 * remettre : son choix est déjà rendu par son propre `change`, au moment où on
 * le fait.
 */
export function abandonnerSaisie(cible: EventTarget | null): void {
  if (!(cible instanceof HTMLElement)) return
  if (cible === saisie && valeurAuFocus !== null && (cible instanceof HTMLInputElement || cible instanceof HTMLTextAreaElement)) {
    cible.value = valeurAuFocus
  }
  cible.blur()
}

/** Les flèches, elles, appartiennent AUSSI aux contrôles qui s'ajustent avec :
 * le nudge de sélection ne doit pas doubler le déplacement d'un curseur. */
export function capteLesFleches(e: KeyboardEvent): boolean {
  if (dansUnChamp(e)) return true
  const t = e.target as HTMLElement | null
  if (t === null || t.tagName !== 'INPUT') return false
  const type = (t as HTMLInputElement).type.toLowerCase()
  return type === 'range' || type === 'radio' || type === 'checkbox'
}
