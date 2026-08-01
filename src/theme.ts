/**
 * APPARENCE DE L'INTERFACE (vague 10, T3) — la résolution, l'application, et le
 * pont vers les surfaces qui ne savent pas lire du CSS.
 *
 * La T2 a porté 105 littéraux de `index.html` sur 46 jetons. Ce module ajoute la
 * seule chose qui manquait pour qu'ils servent à quelque chose : **une seconde
 * table de valeurs, et de quoi basculer de l'une à l'autre.**
 *
 * TROIS PROPRIÉTÉS QUI NE SE NÉGOCIENT PAS :
 *
 *  - **Zéro coût par frame.** Une bascule est un événement rare : elle peut
 *    coûter un re-rendu de tous les graphes. Ce qui est interdit, c'est de payer
 *    quoi que ce soit *entre* deux bascules — d'où la mémoïsation par
 *    génération plutôt qu'une lecture de `getComputedStyle` par dessin.
 *  - **Aucun import.** Comme `prefs.ts`, ce module ne dépend de rien dans
 *    `src/` : il est lu par `brushstudio.ts`, `ajust.ts`, `layers.ts` et
 *    `palette.ts`, qui sont eux-mêmes très importés. Aucun cycle possible.
 *  - **Le CANVAS n'est pas concerné.** Le papier est un uniform du moteur, pas
 *    du CSS, et il suit le thème de CANVAS (les six thèmes de la 5.T8) — voir
 *    le contrat au bas de ce fichier.
 */

/** Ce que l'utilisateur CHOISIT. Quatre états, dont deux dérivés. */
export type ChoixApparence = 'auto' | 'sombre' | 'clair' | 'canvas'

/** Ce que l'interface PORTE réellement. La résolution vit ici, jamais dans le
 * CSS : « suivre le canvas » dépend de la luminance d'un thème de papier, ce
 * qu'aucune requête média ne sait exprimer. */
export type Apparence = 'sombre' | 'clair'

/** Le papier courant est-il CLAIR ? Poussé par `palette.ts` (qui possède les six
 * thèmes de canvas) plutôt que tiré par nous : l'inversion évite l'import qui
 * ferait le cycle, et elle met la connaissance des thèmes là où elle est déjà. */
let canvasClair = true
let choix: ChoixApparence = 'sombre'
let courante: Apparence = 'sombre'

/**
 * Génération de thème. Elle s'incrémente à CHAQUE bascule effective, et c'est
 * elle — pas un drapeau — qui périme les valeurs mémoïsées : un consommateur
 * compare la génération qu'il a en cache à la courante et ne relit le CSS que
 * si elles diffèrent. Un compteur plutôt qu'un booléen parce que plusieurs
 * caches indépendants doivent pouvoir se périmer chacun à son rythme, sans que
 * personne n'ait à les recenser (leçon n°79 : dériver, jamais réénumérer).
 */
let generation = 0

const abonnes: Array<() => void> = []

/** Valeurs de jetons lues au CSS, vidées à chaque bascule. */
const memo = new Map<string, string>()
let memoGeneration = -1

export function apparenceCourante(): Apparence {
  return courante
}

export function apparenceGeneration(): number {
  return generation
}

/**
 * Résout un choix en apparence portée. Fonction PURE (elle prend l'état de
 * l'environnement en paramètres) pour que l'auto-test l'exerce sur les huit
 * combinaisons sans toucher au DOM ni au `localStorage`.
 */
export function resoudre(c: ChoixApparence, systemeClair: boolean, papierClair: boolean): Apparence {
  if (c === 'sombre') return 'sombre'
  if (c === 'clair') return 'clair'
  if (c === 'canvas') return papierClair ? 'clair' : 'sombre'
  return systemeClair ? 'clair' : 'sombre'
}

/** Le système demande-t-il un thème clair ? Isolé pour que la résolution reste
 * testable sans navigateur. */
function systemeClair(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches
}

/**
 * Applique une apparence. **UN SEUL écrivain de l'attribut**, et il est ici :
 * le script anti-flash de `index.html` écrit la même chose avant nous, mais il
 * ne fait que rejouer la dernière valeur connue (voir plus bas) — il ne décide
 * rien.
 *
 * Sortie immédiate si rien ne change : sans elle, régler un curseur voisin
 * ferait re-rendre tous les graphes pour rien.
 */
function appliquer(a: Apparence): void {
  if (a === courante && generation > 0) return
  courante = a
  generation++
  memo.clear()
  document.documentElement.dataset.apparence = a
  // Les surfaces qui dessinent en canvas-2D ne peuvent pas lire `var(--)` : on
  // les prévient, et elles se redessinent. C'est le SEUL moment où elles
  // relisent le CSS — jamais au tick, jamais par frame.
  for (const f of abonnes) f()
}

/**
 * S'abonner à la bascule. Le rappel doit REDESSINER, pas mémoriser : les
 * valeurs se relisent par `jeton()`, qui sait déjà quand son cache est périmé.
 */
export function onApparence(fn: () => void): void {
  abonnes.push(fn)
}

/**
 * L'ACCENT CÔTÉ GPU (vague 10, T9) — le troisième bleu du projet, et le dernier.
 *
 * C'est le MÊME `#0a84ff` que `--accent`, écrit en entier plutôt que lu par
 * `jeton()` : ces couleurs-là sont posées sur des `Graphics` de la scène, et un
 * `getComputedStyle` par frontière de sélection tomberait dans un chemin qui se
 * redessine à chaque `pointermove` de lasso. Un entier littéral n'a pas de coût.
 *
 * ⚠️ L'ESPACE COLORIMÉTRIQUE, et c'est le piège que la spec nomme : Pixi
 * compose en NON LINÉAIRE par défaut, donc la valeur sRGB part telle quelle
 * (0,0392 · 0,5176 · 1,0000 une fois normalisée) et sort identique au CSS. Sur
 * une cible flottante en espace LINÉAIRE il faudrait 0,0030 · 0,2307 · 1,0000 —
 * la même couleur, l'autre écriture. Nous sommes dans le premier cas ; si une
 * passe d'effet devait un jour lire ces Graphics en linéaire, c'est ici que la
 * conversion se poserait, pas au site d'appel.
 *
 * ⚠️ CE QU'IL NE COUVRE PAS, par décision de Reda (3E) : le VERT de rotation et
 * le JAUNE d'accrochage de la boîte de transformation sont GELÉS. Ils disent une
 * fonction (échelle / rotation / aimant), pas une identité de marque.
 */
export const ACCENT_GPU = 0x0a84ff

/**
 * LA VALEUR D'UN JETON, telle que le CSS la résout — le pont pour les surfaces
 * canvas-2D, où `var(--)` ne résout pas.
 *
 * Mémoïsé par génération : la première lecture après une bascule coûte un
 * `getComputedStyle` (un reflow potentiel), les suivantes coûtent une lecture
 * de `Map`. Un graphe qui se redessine à chaque `pointermove` de son curseur ne
 * paie donc rien — et c'est exactement le régime du graphe de pression.
 *
 * Le repli n'est pas décoratif : `getPropertyValue` rend la chaîne VIDE pour un
 * jeton inconnu, et une chaîne vide passée à `fillStyle` laisse silencieusement
 * la couleur précédente. Un jeton mal orthographié doit donc se voir (console),
 * pas se deviner (leçon n°64 : un échec indiscernable d'un succès est un bug).
 */
export function jeton(nom: string, repli = '#ff00ff'): string {
  if (memoGeneration !== generation) {
    memo.clear()
    memoGeneration = generation
  }
  const cache = memo.get(nom)
  if (cache !== undefined) return cache
  const v = getComputedStyle(document.documentElement).getPropertyValue(`--${nom}`).trim()
  if (v === '') {
    console.warn(`[encre] apparence : jeton « --${nom} » inconnu — repli visible appliqué`)
  }
  const out = v === '' ? repli : v
  memo.set(nom, out)
  return out
}

/**
 * Le papier courant est-il clair ? Appelé par `palette.ts` à chaque changement
 * de thème de canvas. Ne fait quelque chose que si le choix est « canvas » —
 * mais l'état est mémorisé dans tous les cas, sinon basculer sur « canvas »
 * après avoir changé de papier lirait une valeur périmée.
 */
export function setCanvasClair(clair: boolean): void {
  canvasClair = clair
  if (choix === 'canvas') appliquer(resoudre(choix, systemeClair(), canvasClair))
}

/**
 * Pose le choix et applique sa résolution. Rend l'apparence obtenue, pour que
 * l'appelant puisse la mettre en cache (voir `prefs.ts` : c'est ce cache qui
 * supprime le flash au chargement).
 */
export function setChoixApparence(c: ChoixApparence): Apparence {
  choix = c
  appliquer(resoudre(c, systemeClair(), canvasClair))
  return courante
}

/**
 * Installe le suivi du système. Un seul écouteur, posé une fois, et il ne
 * travaille que si le choix est « auto » — un utilisateur qui a demandé
 * « sombre » ne doit pas voir son interface changer parce que macOS a basculé
 * au coucher du soleil.
 */
export function installApparence(): void {
  if (typeof matchMedia !== 'function') return
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    if (choix === 'auto') appliquer(resoudre(choix, systemeClair(), canvasClair))
  })
}

/**
 * ————— CONTRAT DU CANVAS (question 4 du brief T3) —————
 *
 * **Le papier ne bouge PAS en T3, et ce n'est pas un report : c'est la règle.**
 *
 * La couleur du papier est une propriété du DOCUMENT (meta `background`,
 * persistée depuis la 3B.2) rendue par un uniform du moteur. Elle est gouvernée
 * par le thème de CANVAS — les six thèmes de la 5.T8, dont trois sont clairs —
 * et par le sélecteur de fond du panneau de calques. Personne d'autre ne
 * l'écrit, et surtout pas ce module.
 *
 * La faire suivre l'apparence de l'interface reviendrait à **repeindre le
 * dessin de Reda quand il change de mode d'affichage**, ce qui est exactement
 * l'inverse de ce qu'un mode clair doit faire : rendre le chrome lisible sans
 * toucher à l'œuvre. C'est aussi pour ça que les jetons `--papier`,
 * `--damier-*`, `--voile-canvas`, `--texte-canvas` et `--poignee-*` ont été
 * rangés à part dès la T2 : ils gardent la MÊME valeur dans les deux
 * apparences.
 *
 * Le sens de la dépendance est donc à sens unique, et c'est le seul qui ne
 * boucle pas : **le canvas peut informer l'interface** (`setCanvasClair`, quand
 * le choix est « suivre le canvas »), **l'interface n'écrit jamais le canvas.**
 */

/**
 * Auto-test de la résolution (`__encre.apparence()`), sur le patron des
 * auto-tests du projet. Les huit combinaisons, plus la propriété qui compte :
 * « sombre » et « clair » ignorent l'environnement, « auto » et « canvas » le
 * suivent chacun DE SON CÔTÉ.
 *
 * `saboter = 1` fait lire l'environnement système à « canvas » (l'erreur qu'on
 * ferait naturellement en fusionnant les deux états dérivés) : les deux cas où
 * système et papier divergent DOIVENT alors passer au rouge.
 */
export function apparenceSelfTest(saboter = 0): {
  saboter: number
  total: number
  echecs: number
  details: Array<{ cas: string; ok: boolean; obtenu: string; attendu: string }>
} {
  const details: Array<{ cas: string; ok: boolean; obtenu: string; attendu: string }> = []
  const res = (c: ChoixApparence, sys: boolean, pap: boolean): Apparence =>
    saboter === 1 && c === 'canvas' ? resoudre('auto', sys, pap) : resoudre(c, sys, pap)
  const cas: Array<[ChoixApparence, boolean, boolean, Apparence]> = [
    ['sombre', true, true, 'sombre'],
    ['sombre', false, false, 'sombre'],
    ['clair', false, false, 'clair'],
    ['clair', true, true, 'clair'],
    ['auto', true, false, 'clair'],
    ['auto', false, true, 'sombre'],
    // Les deux cas qui SÉPARENT « auto » de « canvas » : système et papier
    // en désaccord. Sans eux, fusionner les deux états passerait inaperçu.
    ['canvas', false, true, 'clair'],
    ['canvas', true, false, 'sombre'],
  ]
  for (const [c, sys, pap, attendu] of cas) {
    const obtenu = res(c, sys, pap)
    details.push({
      cas: `${c} · système ${sys ? 'clair' : 'sombre'} · papier ${pap ? 'clair' : 'sombre'}`,
      ok: obtenu === attendu,
      obtenu,
      attendu,
    })
  }
  return { saboter, total: details.length, echecs: details.filter((d) => !d.ok).length, details }
}
