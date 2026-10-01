/**
 * COURBE DE RÉPONSE À LA PRESSION (vague 4, tranche 4 — « Pressure Graph »).
 *
 * Une courbe entrée→sortie appliquée à la pression BRUTE du stylet, au moment
 * où le point entre dans le moteur. Deux portées, comme Procreate :
 *
 * - **par brosse** — Brush Studio > Apple Pencil > Pressure Graph, « jusqu'à
 *   4 nœuds » (`docs/procreate-handbook/brushes.md:323`) ;
 * - **globale** — Actions > Preferences > Pressure & Smoothing > App Pressure
 *   Sensitivity Curve, « jusqu'à 6 poignées », reset à la diagonale
 *   (`docs/procreate-handbook/actions.md:206`).
 *
 * Le handbook ne dit NULLE PART comment les deux se composent. Sémantique
 * retenue ici, et à faire arbitrer par Reda : la globale CALIBRE le matériel
 * (la main légère, le stylet dur), la courbe de brosse exprime la RÉPONSE de
 * cette brosse — donc en SÉRIE, `sortie = brosse(globale(brut))`, la globale
 * d'abord. C'est l'ordre qui rend la calibration transparente aux brosses.
 *
 * ═══ TROIS PROPRIÉTÉS DE FOND, qui expliquent le fichier ═══
 *
 * 1. **L'identité est un COURT-CIRCUIT, pas un calcul.** Tant que personne n'a
 *    touché l'éditeur, `lutActive` vaut `null` et `shapePressure` rend son
 *    argument, à l'octet près. Ce n'est pas un luxe : une identité
 *    ÉCHANTILLONNÉE sur 256 entrées puis interpolée ne rend PAS `x` (mesuré :
 *    99 999 valeurs sur 100 001 diffèrent en f32, 19 246 en f64 — erreur max
 *    3,0e-8 et 1,1e-16). Sans le court-circuit, tous les traits du monde
 *    changeraient d'un ulp le jour où ce fichier est arrivé.
 *
 * 2. **Le coût par point est une LUT, jamais une évaluation de courbe.** La
 *    table (257 entrées f64) est reconstruite à l'ÉDITION seulement — pas par
 *    frame, pas par point. `shapePressure` est un accès indexé + une
 *    interpolation linéaire, sans allocation ni branche de fabrication.
 *
 * 3. **La courbe transforme l'ENTRÉE, pas le document.** La pression rangée
 *    dans `StrokeRec.points` est déjà passée par la courbe : un trait posé ne
 *    bouge plus jamais, quoi qu'on règle ensuite. C'est donc un réglage
 *    d'entrée (localStorage), jamais une donnée de document (IndexedDB), et
 *    jamais un pas d'historique.
 *
 * LIMITE CONNUE, à dire plutôt qu'à cacher : quand la pression est SIMULÉE
 * (souris, doigt — `simulatePressure`), le tessellateur jette la pression du
 * point et la re-dérive de la vitesse (`tessellate.ts:589`). La courbe n'a donc
 * d'effet qu'au STYLET (`pointerType === 'pen'`), ce qui est exactement le
 * périmètre du réglage chez Procreate (« Apple Pencil »). Faire mordre la
 * courbe sur la pression simulée voudrait dire l'appliquer DANS le
 * tessellateur — donc par re-tessellation, donc sur les traits déjà posés.
 */

import { estOutilSelection, type BrushKind, type IdPerso } from './types'
import type { ToolKind } from './tools'

export interface NoeudCourbe {
  x: number
  y: number
}
export type Courbe = NoeudCourbe[]
/** Les outils qui ont une courbe. Le lasso n'en a pas (il ne trace rien). Une
 * brosse PERSO (bibliothèque vivante, L1) a la sienne, ouverte par `courbePerso` :
 * sa clef n'est pas écrite dans `TOUTES`, donc chaque lecture de table dit ce
 * qu'elle fait d'une clef absente (le compilateur l'exige). */
export type CleCourbe = BrushKind | 'eraser' | IdPerso
/** Les clefs d'USINE — celles que le témoin énumère et que `localStorage` porte. */
type CleUsine = BrushKind | 'eraser'
export type Portee = 'brosse' | 'globale'

/**
 * Échantillons de la table. 256 sur [0, 1] = un pas de 1/255, soit ~0,4 % de
 * pression — très en dessous de ce qu'un rayon de trait laisse voir (à 32 px de
 * brosse et `thinning` 0,8, un pas de LUT vaut 0,05 px de rayon). La table en
 * porte un de plus : une SENTINELLE qui recopie la dernière valeur, pour que
 * `lut[i + 1]` soit toujours lisible sans borne à tester dans le chemin chaud.
 */
const LUT_N = 256
/** Nombre de poignées, bornes comprises (handbook : 4 par brosse, 6 en global). */
const MAX_NOEUDS: Record<Portee, number> = { brosse: 4, globale: 6 }
/** Écart minimal en x entre deux poignées : elles ne peuvent pas se croiser,
 * et une courbe à deux x égaux n'a pas de tangente définie. */
const EPS_X = 0.02
const LS_KEY = 'encre-pression-v1'

/**
 * ⚠️ **LA LISTE EST DÉRIVÉE D'UN TÉMOIN, PAS ÉCRITE À LA MAIN.** `Record<CleCourbe, true>`
 * ne compile pas si un membre s'ajoute à l'union sans être posé ici — c'est la
 * garde au TYPE de `types.ts` (`OUTILS_SELECTION`, leçon n°80), appliquée aux
 * NEUF sites de la famille « une liste plate de brosses » : les cinq modules de
 * réglage et les quatre de `tools.ts` (`CLES_PRESET`, la grille du popover, et
 * les deux boucles de persistance de l'effilage).
 *
 * Ce qu'elle empêche, précisément : une brosse ajoutée à `BrushKind` mais oubliée
 * dans cette liste **compile, se dessine, et n'aurait jamais de table de pression CONSTRUITE (`reconstruireTout`), donc une courbe muette** — le
 * compilateur n'aurait rien dit, et le défaut ne se voit qu'après un
 * rechargement, loin du diff qui l'a causé.
 *
 * Le `as` est sûr **tant que le littéral reste un littéral** : ce sont ses clefs
 * écrites une à une que le type contraint. Remplacer l'objet par une valeur
 * CALCULÉE (un `reduce`, un `fromEntries`) rendrait le `Record` satisfait sans
 * qu'aucune clef soit vérifiée, et la garde tomberait sans bruit. Même idiome que
 * `ajust.ts` (`Object.keys(AJUST_EFFETS) as AjustEffet[]`). L'ordre reste celui de
 * l'écriture, et aucun lecteur n'en dépend : les 4 usages de `CLES` de ce module
 * sont des `for … of` (comptés, pas supposés ; le 5e, `reconstruireTout`, parcourt
 * désormais `parOutil` entier, perso comprises — L1).
 */
const TOUTES: Record<CleUsine, true> = {
  pen: true,
  paint: true,
  tech: true,
  highlight: true,
  crayon: true,
  crayonGras: true,
  fusain: true,
  bille: true,
  plume: true,
  calligraphie: true,
  monoligne: true,
  traceur: true,
  marqueur: true,
  feutre: true,
  pinceauSouple: true,
  pinceauSec: true,
  aerographe: true,
  eraser: true,
}
const CLES = Object.keys(TOUTES) as CleUsine[]

function identite(): Courbe {
  return [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
  ]
}

/** L'identité se RECONNAÎT (deux nœuds aux deux coins), elle ne s'approxime
 * pas : c'est ce test qui décide du court-circuit, donc de la non-régression. */
function estIdentite(c: Courbe): boolean {
  if (c.length !== 2) return false
  const a = c[0]!
  const b = c[1]!
  return a.x === 0 && a.y === 0 && b.x === 1 && b.y === 1
}

/** Diagonale de secours rendue par `lireCourbe` quand aucun outil de dessin
 * n'est actif. Jamais mutée : aucun chemin d'écriture n'y mène (les trois
 * mutateurs passent par `courbeDe`, qui rend `null` dans ce cas). Déclarée EN
 * TÊTE avec les autres états de module — c'est la règle de la leçon n°11. */
const VIDE: Courbe = identite()

let globale: Courbe = identite()
/**
 * ⚠️ DÉRIVÉE DE `CLES`, PAS ÉNUMÉRÉE. La valeur de départ est la MÊME pour tous
 * (l'identité) : il n'y a donc aucune décision par brosse à prendre, et une
 * énumération n'aurait fait qu'offrir seize occasions d'en oublier une. La règle
 * du diff de B2 est celle-là, et elle se lit à chaque site : **table littérale
 * quand la valeur est propre à la brosse (le compilateur l'exige alors), table
 * dérivée quand elle est uniforme (rien à oublier).**
 */
const parOutil = {} as Record<CleCourbe, Courbe>
for (const k of CLES) parOutil[k] = identite()
/** `null` = identité (court-circuit). Une table par outil : la composition
 * globale∘brosse est CUITE dedans, pour qu'un point ne paie jamais deux
 * lectures. */
const luts = {} as Record<CleCourbe, Float64Array | null>
for (const k of CLES) luts[k] = null
let cleActive: CleCourbe | null = 'pen'
let lutActive: Float64Array | null = null
const abonnes: Array<() => void> = []
/**
 * Une courbe a-t-elle bougé depuis la dernière écriture ? `enregistrer` est
 * appelée à CHAQUE point de repos du Studio (fin de glissement de n'importe
 * quel curseur, appui de n'importe quel bouton, `blur`) — sans cette marque
 * elle réécrivait les courbes à chaque fois, y compris quand personne n'y avait
 * touché : mesuré, 2 écritures par relâché au lieu d'une.
 */
let sale = false

// ═══════════════ la courbe : tangentes monotones ═══════════════

/**
 * Tangentes de Fritsch–Carlson. Une spline de Catmull-Rom passerait par les
 * mêmes nœuds mais DÉPASSERAIT entre eux : une courbe de pression qui remonte
 * au-dessus du nœud suivant rendrait la réponse non monotone (appuyer plus
 * fort donnerait un trait plus fin sur une plage) et pourrait sortir de
 * [0, 1]. Le limiteur de Fritsch–Carlson interdit les deux, par construction.
 *
 * Coût : appelé à la CONSTRUCTION de la table, jamais par point.
 */
function tangentes(c: Courbe): number[] {
  const n = c.length
  const m = new Array<number>(n).fill(0)
  if (n < 2) return m
  const d = new Array<number>(n - 1)
  for (let i = 0; i < n - 1; i++) {
    const h = c[i + 1]!.x - c[i]!.x
    d[i] = h > 0 ? (c[i + 1]!.y - c[i]!.y) / h : 0
  }
  m[0] = d[0]!
  m[n - 1] = d[n - 2]!
  for (let i = 1; i < n - 1; i++) {
    const a = d[i - 1]!
    const b = d[i]!
    // Extremum local : tangente plate, sinon la courbe déborde du nœud.
    m[i] = a * b <= 0 ? 0 : (a + b) / 2
  }
  for (let i = 0; i < n - 1; i++) {
    const dk = d[i]!
    if (dk === 0) {
      m[i] = 0
      m[i + 1] = 0
      continue
    }
    const a = m[i]! / dk
    const b = m[i + 1]! / dk
    const s = a * a + b * b
    if (s > 9) {
      const t = 3 / Math.sqrt(s)
      m[i] = t * a * dk
      m[i + 1] = t * b * dk
    }
  }
  return m
}

/** Hermite cubique sur l'intervalle qui contient `x`. Hors bornes : plateau. */
function evaluer(c: Courbe, m: number[], x: number): number {
  const n = c.length
  if (n === 0) return x
  if (n === 1 || x <= c[0]!.x) return c[0]!.y
  if (x >= c[n - 1]!.x) return c[n - 1]!.y
  let i = 0
  while (i < n - 2 && x > c[i + 1]!.x) i++
  const p0 = c[i]!
  const p1 = c[i + 1]!
  const h = p1.x - p0.x
  if (h <= 0) return p1.y
  const t = (x - p0.x) / h
  const t2 = t * t
  const t3 = t2 * t
  return (
    (2 * t3 - 3 * t2 + 1) * p0.y +
    (t3 - 2 * t2 + t) * h * m[i]! +
    (-2 * t3 + 3 * t2) * p1.y +
    (t3 - t2) * h * m[i + 1]!
  )
}

/** Reconstruit la table d'un outil. SEUL endroit qui alloue ou qui évalue une
 * courbe — appelé à l'édition, jamais par frame ni par point. */
function construire(cle: CleCourbe): void {
  const brosse = parOutil[cle]
  if (brosse === undefined) return
  const idG = estIdentite(globale)
  const idB = estIdentite(brosse)
  if (idG && idB) {
    luts[cle] = null
    return
  }
  const lut = luts[cle] ?? new Float64Array(LUT_N + 1)
  const mg = idG ? [] : tangentes(globale)
  const mb = idB ? [] : tangentes(brosse)
  for (let i = 0; i < LUT_N; i++) {
    const x = i / (LUT_N - 1)
    const g = idG ? x : evaluer(globale, mg, x)
    const v = idB ? g : evaluer(brosse, mb, g)
    // Le limiteur monotone garantit déjà [min(y), max(y)] ⊂ [0, 1] ; ce clamp
    // rend le contrat de la table VRAI par construction plutôt que déduit.
    lut[i] = v < 0 ? 0 : v > 1 ? 1 : v
  }
  lut[LUT_N] = lut[LUT_N - 1]! // sentinelle, cf. LUT_N
  luts[cle] = lut
}

function reconstruireTout(): void {
  // TOUTES les tables, perso comprises : la globale est CUITE dans chacune, et
  // une brosse perso garderait sinon l'ancienne calibration jusqu'à sa réouverture.
  for (const k of Object.keys(parOutil) as CleCourbe[]) construire(k)
  lutActive = cleActive === null ? null : (luts[cleActive] ?? null)
  for (const f of abonnes) f()
}

// ═══════════════ le chemin chaud ═══════════════

/**
 * Pression brute → pression effective. UN accès indexé et une interpolation
 * linéaire, ou un retour immédiat quand la courbe est l'identité. Aucune
 * allocation, aucune lecture de DOM, aucune fabrication.
 *
 * Appelée une fois par point ingéré (jusqu'à ~240/s au stylet, événements
 * coalescés compris) depuis les handlers `pointerdown`/`pointermove` de
 * `main.ts`, et une fois par point d'essai au redessin du bloc du Studio.
 */
export function shapePressure(p: number): number {
  return appliquer(lutActive, p)
}

/**
 * LA PRESSION D'UN ÉCHANTILLON DE POINTEUR — la SEULE lecture de
 * `PointerEvent.pressure` des trois gestes qui peignent à la pression (le trait
 * du canvas, l'essai du Studio, le pinceau de masque des Ajustements), avant la
 * courbe (constat A37 de l'atelier : « la pointe fait des formes saccadées en fin
 * de tracé avec la pression »).
 *
 * `e.pressure || 0.5` confondait deux choses que seul `pointerType` distingue.
 * Par spec, une souris — et un doigt sans capteur de force — rendent 0,5 bouton
 * enfoncé : le repli n'y change rien, il ne rattrape qu'un matériel qui rend 0 ou
 * NaN faute de mieux. Un STYLET, lui, rend une vraie mesure : un 0 au contact est
 * une pointe qui ne presse plus — au lever, quand la main relâche —, et le repli
 * le changeait en 0,5. Le rayon REMONTAIT alors au bout du trait : queue de
 * poisson au Fusain, nœud papillon au Surligneur, bouton au Feutre et sur un rond
 * presque fermé (mesuré avec un dernier échantillon à 0, `banc:harmonie`).
 *
 * Règle : un stylet au contact (`buttons !== 0`) qui rend 0 garde la DERNIÈRE
 * pression valide de SON trait, `tenue` — la continuité, jamais une constante
 * injectée ; un 0 isolé au milieu d'un trait n'y fait donc ni bosse ni creux. Au
 * posé, rien n'a encore été dit : l'appelant passe 0,5, le repli d'avant, si
 * bien qu'un pilote de tablette encore froid qui rend 0 sur tout un trait
 * (« PRESSION AU PREMIER TRAIT », `docs/passation-opus.md`) trace exactement
 * comme avant. Tout le reste — souris, doigt, NaN, stylet en survol — prend le
 * repli d'avant. NB : `buttons !== 0` n'est pas strictement « au contact » :
 * le bouton de CÔTÉ tenu en survol donne aussi `buttons = 2` (accord chordé,
 * sans pointerup — défaut du geste préexistant, constat A51) ; ce cas prend
 * alors la pression tenue au lieu de 0,5, ce qui n'est pas une régression.
 *
 * L'appelant range la valeur RENDUE et la repasse en `tenue` à l'échantillon
 * suivant : un scalaire par geste, aucune allocation. C'est une pression BRUTE :
 * la courbe, la vitesse et l'inclinaison s'appliquent après, comme à toute autre.
 */
export function pressionDe(e: Pick<PointerEvent, 'pressure' | 'pointerType' | 'buttons'>, tenue: number): number {
  const p = e.pressure
  if (p === 0 && e.pointerType === 'pen' && e.buttons !== 0) return tenue
  return p || 0.5
}

/**
 * LA MÊME transformation, pour une brosse QUELCONQUE — celle dont on donne la
 * clef, active ou non.
 *
 * ⚠️ ELLE EXISTE POUR LES VIGNETTES DE LA BIBLIOTHÈQUE (B4), et le besoin dit
 * pourquoi elle ne pouvait pas être `shapePressure` : cette grille montre SEIZE
 * brosses en même temps, alors qu'une seule est active. Passer les seize par
 * `lutActive` aurait dessiné la tuile du Fusain avec la courbe du Stylo — un
 * mensonge PAR BROSSE, invisible sur une installation neuve (toutes les courbes
 * y sont l'identité) et qui n'apparaîtrait qu'après la première édition dans le
 * Studio.
 *
 * MÊME FORME QU'`amplitude(cle)` de `dynamics.ts`, délibérément : les deux
 * modules décrivent un réglage par brosse et doivent se lire pareil. La symétrie
 * entre modules voisins est ce qui permet d'écrire un appelant sans relire les
 * deux fichiers.
 *
 * HORS CHEMIN CHAUD : le canvas continue de passer par `shapePressure`, qui lit
 * la table déjà pointée et n'a pas d'indexation par chaîne à payer.
 */
export function shapePressureDe(cle: CleCourbe, p: number): number {
  return appliquer(luts[cle] ?? null, p)
}

/**
 * Le corps partagé des deux — UNE dérivation, pas deux (leçon n°66). Une
 * seconde copie de cette interpolation aurait dérivé le jour où l'une des deux
 * change, et rien ne l'aurait dit.
 *
 * Le NEUTRE reste un court-circuit à la première ligne, pour les deux
 * appelants : table nulle = identité stricte, zéro travail.
 */
function appliquer(lut: Float64Array | null, p: number): number {
  if (lut === null) return p
  // `!(p > 0)` et non `p <= 0` : un NaN rend FAUX les deux comparaisons et
  // traverserait en silence jusqu'à `lut[NaN|0]` — la négation le rabat sur
  // la borne basse. Un caractère, et le seul cas où l'entrée peut être sale
  // (matériel exotique) cesse d'être indéfini.
  const t = !(p > 0) ? 0 : p >= 1 ? LUT_N - 1 : p * (LUT_N - 1)
  const i = t | 0
  const a = lut[i]!
  return a + (lut[i + 1]! - a) * (t - i)
}

/** Vrai quand la courbe de l'outil courant est l'identité — c'est-à-dire quand
 * `shapePressure` est l'identité STRICTE. Les appelants qui peuvent éviter une
 * copie entière (le bloc d'essai du Studio) s'en servent pour ne rien payer. */
export function pressionIdentite(): boolean {
  return lutActive === null
}

/** L'outil courant a changé : on re-pointe la table active. Appelé par
 * `Tools.select`, le seul endroit qui écrit `tools.tool`. */
export function setPressureTool(kind: ToolKind): void {
  // Un outil qui DÉSIGNE (lasso, ciseaux) n'a pas de brosse, donc pas de
  // courbe : le prédicat est partagé (`types.ts`) pour que l'arrivée d'un
  // troisième ne se répare pas cinq fois (T10).
  cleActive = estOutilSelection(kind) ? null : kind
  lutActive = cleActive === null ? null : (luts[cleActive] ?? null)
}

// ═══════════════ édition (Brush Studio) ═══════════════

export function maxNoeuds(portee: Portee): number {
  return MAX_NOEUDS[portee]
}

/**
 * La courbe d'une portée, en LECTURE. Toute écriture passe par les fonctions
 * ci-dessous : la validation (bornes, ordre, écarts) vit d'un seul côté.
 *
 * Sans outil de dessin actif (lasso), la portée « brosse » rend la DIAGONALE
 * et non la globale : un graphe qui afficherait les poignées de la globale
 * sous l'étiquette « cette brosse » serait un état faux à l'écran, et
 * l'éditeur qui l'affiche est justement désactivé dans ce cas.
 */
export function lireCourbe(portee: Portee): ReadonlyArray<Readonly<NoeudCourbe>> {
  if (portee === 'globale') return globale
  return cleActive === null ? VIDE : (parOutil[cleActive] ?? VIDE)
}

/** Vrai si la portée demandée est éditable : le lasso n'a pas de brosse. */
export function porteeEditable(portee: Portee): boolean {
  return portee === 'globale' || cleActive !== null
}

/** L'outil dont la portée « brosse » désigne la courbe, ou `null`. Un éditeur
 * qui tient une poignée s'en sert pour vérifier qu'il édite toujours la MÊME
 * courbe qu'au posé — une courbe est par brosse, donc un geste lui appartient
 * autant qu'à son pointeur. */
export function cleCourbeActive(): CleCourbe | null {
  return cleActive
}

/** Vrai si la courbe d'une portée est encore la diagonale. */
export function estIdentitePortee(portee: Portee): boolean {
  const c = courbeDe(portee)
  return c === null || estIdentite(c)
}

/**
 * Remplit `out` avec la courbe d'une portée, échantillonnée régulièrement sur
 * [0, 1]. C'est par ICI que le graphe se trace : il ne réimplémente pas
 * l'interpolation (leçon n°60 — deux chemins de calcul pour la même règle
 * finissent toujours par diverger, et c'est le dessin qui mentirait).
 * Hors chemin chaud : une construction de tangentes par appel, ~65 points.
 */
export function echantillonnerCourbe(portee: Portee, out: number[]): void {
  const n = out.length
  if (n < 2) return
  const c = courbeDe(portee)
  if (c === null || estIdentite(c)) {
    for (let i = 0; i < n; i++) out[i] = i / (n - 1)
    return
  }
  const m = tangentes(c)
  for (let i = 0; i < n; i++) out[i] = borner(evaluer(c, m, i / (n - 1)))
}

function courbeDe(portee: Portee): Courbe | null {
  if (portee === 'globale') return globale
  return cleActive === null ? null : (parOutil[cleActive] ?? null)
}

function borner(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

/**
 * Déplace la poignée `i`. Les DEUX bornes gardent leur x (0 et 1) et ne bougent
 * qu'en y — c'est ce qui donne le « relevé des basses pressions » et le
 * plafond ; une borne libre en x laisserait un trou de définition au bord.
 * Les poignées intérieures ne peuvent pas se croiser (`EPS_X`).
 */
export function deplacerNoeud(portee: Portee, i: number, x: number, y: number): void {
  const c = courbeDe(portee)
  if (c === null || i < 0 || i >= c.length) return
  const n = c.length
  const p = c[i]!
  p.y = borner(y)
  if (i > 0 && i < n - 1) {
    const bas = c[i - 1]!.x + EPS_X
    const haut = c[i + 1]!.x - EPS_X
    p.x = Math.min(haut, Math.max(bas, borner(x)))
  }
  sale = true
  reconstruireTout()
}

/** Ajoute une poignée. Renvoie son index, ou −1 si la courbe est pleine ou si
 * la place demandée est trop proche d'une voisine. */
export function ajouterNoeud(portee: Portee, x: number, y: number): number {
  const c = courbeDe(portee)
  if (c === null || c.length >= MAX_NOEUDS[portee]) return -1
  const px = borner(x)
  let i = 0
  while (i < c.length && c[i]!.x < px) i++
  if (i === 0 || i === c.length) return -1 // jamais avant 0 ni après 1
  if (px - c[i - 1]!.x < EPS_X || c[i]!.x - px < EPS_X) return -1
  c.splice(i, 0, { x: px, y: borner(y) })
  sale = true
  reconstruireTout()
  return i
}

/** Retire une poignée INTÉRIEURE (les deux bornes sont permanentes). */
export function supprimerNoeud(portee: Portee, i: number): boolean {
  const c = courbeDe(portee)
  if (c === null || i <= 0 || i >= c.length - 1) return false
  c.splice(i, 1)
  sale = true
  reconstruireTout()
  return true
}

/**
 * Remplace ENTIÈREMENT la courbe d'une portée (rappel d'un emplacement de
 * mémoire, tranche 4.9). Renvoie faux — et n'écrit RIEN — si les nœuds ne
 * satisfont pas le contrat ; la validation est celle de la relecture du
 * stockage, à la fonction près (`relireCourbe`), pour qu'un preset ne puisse
 * pas installer une courbe qu'un rechargement refuserait.
 *
 * C'est le SEUL chemin d'écriture en bloc, et il passe par `reconstruireTout` :
 * les LUT sont donc refaites et les reflets prévenus, exactement comme après un
 * glissement de poignée. Poser les nœuds sans lui laisserait la table d'avant
 * en place — le graphe montrerait la nouvelle courbe et le trait garderait
 * l'ancienne.
 */
export function remplacerCourbe(portee: Portee, noeuds: ReadonlyArray<NoeudCourbe>): boolean {
  const c = relireCourbe(
    noeuds.map((n) => [n.x, n.y]),
    portee,
  )
  if (c === null) return false
  if (portee === 'globale') globale = c
  else if (cleActive !== null) parOutil[cleActive] = c
  else return false
  sale = true
  reconstruireTout()
  return true
}

/** Retour à la diagonale (le « reset » de Procreate) — donc au court-circuit,
 * donc au trait bit-identique d'avant la tranche. */
export function reinitialiser(portee: Portee): void {
  if (portee === 'globale') globale = identite()
  else if (cleActive !== null) parOutil[cleActive] = identite()
  sale = true
  reconstruireTout()
  enregistrer()
}

/**
 * OUVRE (nœuds) ou FERME (`null`) la courbe d'une brosse PERSO (bibliothèque
 * vivante, L1). Les nœuds viennent d'une courbe vivante (duplication) ou de la
 * bibliothèque relue — ils sont donc REVALIDÉS par la même règle que la relecture
 * (`relireCourbe`) et recopiés, jamais aliasés. Rien ici n'écrit `localStorage` :
 * la courbe d'une brosse perso voyage avec sa définition (`bibliotheque.ts`).
 * Un tap (dupliquer, supprimer) ou le chargement — jamais une frame.
 */
export function courbePerso(cle: IdPerso, noeuds: ReadonlyArray<Readonly<NoeudCourbe>> | null): void {
  if (noeuds === null) {
    delete parOutil[cle]
    delete luts[cle]
  } else {
    parOutil[cle] = relireCourbe(noeuds.map((n) => [n.x, n.y]), 'brosse') ?? identite()
    luts[cle] = null
    construire(cle)
  }
  if (cle === cleActive) lutActive = luts[cle] ?? null
}

/** Prévient les reflets (le bloc d'essai du Studio, l'éditeur lui-même). */
export function onCourbeChange(fn: () => void): void {
  abonnes.push(fn)
}

// ═══════════════ persistance (réglage d'ENTRÉE) ═══════════════

/**
 * localStorage, comme les pastilles de couleur (`palette.ts:17`) : c'est un
 * réglage de la MAIN, pas du dessin. Rien de tout ceci n'entre dans IndexedDB
 * (qui porte le document) ni dans l'historique (⌘Z ne défait pas un réglage).
 *
 * Écrit aux points de REPOS d'un geste (lâcher d'une poignée, ajout, retrait,
 * réinitialisation), jamais à chaque pixel de glissement.
 */
export function enregistrer(): void {
  if (!sale) return
  sale = false
  try {
    const plat = (c: Courbe): number[][] => c.map((p) => [p.x, p.y])
    const outils: Record<string, number[][]> = {}
    for (const k of CLES) if (!estIdentite(parOutil[k])) outils[k] = plat(parOutil[k])
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ v: 1, globale: estIdentite(globale) ? null : plat(globale), outils }),
    )
  } catch {
    // navigation privée, quota : le réglage vit alors le temps de la session
  }
}

/** Relecture DÉFENSIVE : tout ce qui ne satisfait pas le contrat (bornes aux
 * coins, x croissants et écartés, valeurs dans [0, 1], nombre de poignées)
 * retombe sur l'identité. Un stockage corrompu ne doit jamais produire une
 * courbe qui déforme le trait sans que rien ne l'explique.
 *
 * EXPORTÉE depuis la 4.9 : la mémoire de brosse range des courbes dans son
 * propre stockage et doit les valider AVEC LA MÊME RÈGLE — un second validateur
 * aurait fini par accepter ce que celui-ci refuse (leçon n°60). */
export function relireCourbe(brut: unknown, portee: Portee): Courbe | null {
  if (!Array.isArray(brut) || brut.length < 2 || brut.length > MAX_NOEUDS[portee]) return null
  const out: Courbe = []
  for (const e of brut) {
    if (!Array.isArray(e) || e.length !== 2) return null
    const x = Number(e[0])
    const y = Number(e[1])
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) return null
    out.push({ x, y })
  }
  if (out[0]!.x !== 0 || out[out.length - 1]!.x !== 1) return null
  for (let i = 1; i < out.length; i++) if (out[i]!.x - out[i - 1]!.x < EPS_X) return null
  return out
}

function charger(): void {
  try {
    const brut = localStorage.getItem(LS_KEY)
    if (brut === null) return
    const o = JSON.parse(brut) as { globale?: unknown; outils?: Record<string, unknown> }
    const g = relireCourbe(o.globale, 'globale')
    if (g !== null) globale = g
    if (o.outils !== undefined && o.outils !== null) {
      for (const k of CLES) {
        const c = relireCourbe(o.outils[k], 'brosse')
        if (c !== null) parOutil[k] = c
      }
    }
  } catch {
    // JSON invalide : on garde les identités
  }
}

charger()
reconstruireTout()

// ═══════════════ auto-test (banc) ═══════════════

/**
 * Preuve DANS le code des deux propriétés dont dépend la non-régression :
 * l'identité court-circuite (sortie === entrée, au bit), et la table
 * interpolée suit la courbe à mieux qu'un demi-pas d'échantillonnage.
 * Exposé en `__encre.pression()`, comme `orderSort` et `polyRule`.
 */
export function pressureSelfTest(cas = 4001): {
  identiteActive: boolean
  identiteExacte: boolean
  ecartIdentiteLut: number
  ecartTable: number
  nanBorne: boolean
  nsIdentite: number
  nsTable: number
  noeuds: { globale: number; brosse: number }
} {
  // Cette sonde DÉTOURNE `lutActive` pour mesurer les deux branches. Le
  // `finally` est ce qui la rend inoffensive : si quoi que ce soit jetait au
  // milieu, la table de test resterait active et TOUS les traits suivants
  // passeraient par une courbe que personne n'a demandée — un instrument ne
  // doit jamais pouvoir laisser le moteur dans son état de mesure (leçon n°46,
  // la sonde qui fausse ce qu'elle observe).
  const avant = lutActive
  try {
    // (a) identité STRICTE par le chemin réel, courbes en l'état.
    lutActive = null
    let identiteExacte = true
    for (let k = 0; k < cas; k++) {
      const p = k / (cas - 1)
      if (shapePressure(p) !== p) identiteExacte = false
    }
    // (b) ce que COÛTERAIT une identité passée par la table — le chiffre qui
    //     justifie le court-circuit (mesuré : ~1e-16 en f64, jamais 0).
    const idLut = new Float64Array(LUT_N + 1)
    for (let i = 0; i < LUT_N; i++) idLut[i] = i / (LUT_N - 1)
    idLut[LUT_N] = idLut[LUT_N - 1]!
    lutActive = idLut
    let ecartIdentiteLut = 0
    for (let k = 0; k < cas; k++) {
      const p = k / (cas - 1)
      const d = Math.abs(shapePressure(p) - p)
      if (d > ecartIdentiteLut) ecartIdentiteLut = d
    }
    // (b bis) une entrée SALE ne traverse pas. `p <= 0` laissait passer NaN
    //     (les deux comparaisons sont fausses) jusqu'à `lut[NaN | 0]` ; la
    //     forme négative le rabat sur la borne basse. Le canvas neutralise
    //     déjà NaN en amont (`pressionDe` : `p || 0.5`), donc ceci est une SECONDE
    //     ligne — mais une seconde ligne se prouve comme la première.
    //     La table de test n'est pas l'identité en 0, sinon le test ne
    //     distinguerait pas « borné » de « traversé ».
    const sale = new Float64Array(LUT_N + 1)
    for (let i = 0; i < LUT_N; i++) sale[i] = 0.25 + (0.5 * i) / (LUT_N - 1)
    sale[LUT_N] = sale[LUT_N - 1]!
    lutActive = sale
    const nanBorne =
      shapePressure(Number.NaN) === sale[0] &&
      shapePressure(-1) === sale[0] &&
      shapePressure(2) === sale[LUT_N - 1]
    // (c) fidélité de la table active à la courbe qu'elle échantillonne.
    lutActive = avant
    let ecartTable = 0
    if (avant !== null) {
      const cb = cleActive === null ? identite() : (parOutil[cleActive] ?? identite())
      const mg = tangentes(globale)
      const mb = tangentes(cb)
      for (let k = 0; k < cas; k++) {
        const p = k / (cas - 1)
        const attendu = evaluer(cb, mb, evaluer(globale, mg, p))
        const d = Math.abs(shapePressure(p) - borner(attendu))
        if (d > ecartTable) ecartTable = d
      }
    }
    // (d) COÛT RÉEL par appel, sur les deux branches. La mesure passe par la
    //     fonction livrée, pas par une copie de sa forme : c'est le seul moyen
    //     d'affirmer un ordre de grandeur (l'A/B par `dispatchEvent`, lui, noie
    //     quelques nanosecondes sous les microsecondes de l'événement).
    //     L'accumulateur empêche le moteur d'éliminer l'appel comme mort.
    const table = avant ?? idLut
    chrono(null, cas) // amorce des DEUX branches avant de chronométrer l'une
    chrono(table, cas)
    const nsIdentite = Math.min(chrono(null, cas), chrono(null, cas))
    const nsTable = Math.min(chrono(table, cas), chrono(table, cas))
    return {
      identiteActive: avant === null,
      identiteExacte,
      ecartIdentiteLut,
      ecartTable,
      nanBorne,
      nsIdentite,
      nsTable,
      noeuds: {
        globale: globale.length,
        brosse: cleActive === null ? 0 : (parOutil[cleActive]?.length ?? 0),
      },
    }
  } finally {
    lutActive = avant
  }
}

/**
 * Nanosecondes par appel de `shapePressure` avec la table donnée. Chronomètre
 * le MINIMUM de plusieurs passes après amorce des DEUX branches : la première
 * mesure paie la montée en régime du JIT et annonçait l'identité (le chemin le
 * plus court) DEUX FOIS plus lente que la table, ce qui est impossible.
 */
function chrono(lut: Float64Array | null, cas: number): number {
  const n = Math.max(200000, cas * 100)
  lutActive = lut
  let somme = 0
  const t0 = performance.now()
  for (let k = 0; k < n; k++) somme += shapePressure((k & 1023) / 1023)
  const dt = performance.now() - t0
  // `somme` consommée : sans ça l'appel entier peut disparaître à l'optimisation.
  return somme === Infinity ? -1 : +((dt * 1e6) / n).toFixed(3)
}
