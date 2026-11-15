import { Graphics } from 'pixi.js'
import type { Camera } from './camera'
import { E as ETAGE_E, RACINE, type Noeud } from './etage'
import { onPopoverChange, togglePopover } from './tools'
import { ACCENT_GPU } from './theme'
import { estBoutGomme } from './types'
import { pointTracable, TRACE_MARGE_PX } from './trace'
import { auBoutonUi, fermerBulles, poserValeur } from './panneau-ui'
import { citer } from './citer'

/**
 * VAGUE 8, TRANCHE 1 — SOCLE DE GUIDES + SYMÉTRIE V/H
 * (docs/vague8-tranches.md, rangée 8.1, décisions A et B).
 *
 * ─────────────── LA DISTINCTION QUI STRUCTURE TOUTE LA VAGUE ────────────────
 *
 * Procreate range symétrie et Drawing Assist sous le même interrupteur. Chez
 * nous ce sont deux mécanismes qui n'ont RIEN en commun (plan §1) :
 *
 *   • la SYMÉTRIE est un ÉMETTEUR — elle ne touche pas au point entrant, elle
 *     émet N traits au lieu d'un. Elle vit dans `endStroke` et dans le ruban
 *     vif, c'est-à-dire HORS du chemin pointeur→pixel par point ;
 *   • le Drawing Assist (8.5) sera un FILTRE — il projettera le point entrant
 *     dans `ingerer`. Ce module ne lui ouvre rien aujourd'hui, et c'est exprès :
 *     un défaut de sensation au gate doit rester DÉCIDABLE entre les deux.
 *
 * D'où la propriété la plus importante de cette tranche : **`ingerer` n'a pas
 * gagné une ligne**. Un trait tracé guides éteints est bit-identique à ce qu'il
 * était avant le diff, et il l'est par CONSTRUCTION, pas par réglage neutre
 * (leçon n°76) — il n'y a aucune machinerie à traverser.
 *
 * ─────────────────── L'OVERLAY : LE MOTIF DU LASSO, RÉUTILISÉ ───────────────
 *
 * La DÉFINITION du guide vit en coordonnées MONDE (un point, un angle) ; à
 * chaque frame on projette et on ne trace que le segment qui coupe le viewport,
 * dans un `Graphics` de l'`app.stage` — exactement `drawSelectionLasso`
 * (décision B). Coût borné par la taille de l'ÉCRAN, jamais par le zoom ni par
 * la taille du document ; au repos, un mémo d'invariance ne redessine rien.
 *
 * Conséquences, écrites plutôt que promises : l'overlay est hors du champ de
 * chunks, hors des tuiles, hors des vignettes (il n'est dans aucun `sc.root`) et
 * hors de l'export (il rejoint les SURCOUCHES que la capture éteint déjà, 7.1).
 *
 * ─────────── LE DANGER SILENCIEUX : LE REBASAGE D'ORIGINE FLOTTANTE ─────────
 *
 * L'axe est un DÉTENTEUR DE COORDONNÉES MONDE, le quatrième du projet après les
 * repères (7.5), le cadre d'export (7.8) et l'image de référence (7.9). Quand
 * `|centre| × zoom` dépasse 1e12, `main.ts` réécrit tout le système de
 * coordonnées d'un coup ; ce qui n'est pas dans cette boucle pointe ensuite sur
 * du vide décalé de `dx, dy`. `shiftGuides` l'y fait entrer, et c'est
 * OBLIGATOIRE : son oubli ne casse rien de visible avant le premier rebasage
 * spontané, donc très loin de sa cause.
 *
 * ─────────── L'ANCRE EST UN LIEU À ÉTAGE (A74, constat de Reda) ─────────────
 *
 * Jusqu'à A74, tout ce module parlait la RACINE : ancre posée par
 * `screenToWorld`, projetée par `worldToScreenX/Y`, mémo sur la pose composée.
 * Or un trait naît dans le nœud de la CAMÉRA : dès l'étage 1, `emettreRepliques`
 * réfléchissait une origine de nœud autour d'une ancre de racine (répliques
 * posées à 10⁵ px), et au-delà de ~2⁵² px de précision composée l'axe ne
 * suivait plus un pan. L'ancre porte donc son nœud (`nd`, le motif des repères
 * T5c) ; elle se lit dans le nœud qu'on veut par `ancreDans`, UNE fonction pour
 * le dessin, les répliques vives et les répliques posées.
 *
 * ─────────────────── CE QUE LA SYMÉTRIE NE BAKE PAS, ET POURQUOI ────────────
 *
 * Une réflexion est une ISOMÉTRIE : elle conserve les longueurs d'arc. La
 * pression simulée (`stepSimPressure`, fonction de la distance parcourue) et les
 * rampes de fuseau (fonctions de `runningLength` et du total) rendent donc les
 * MÊMES valeurs sur l'original et sur sa réplique. La leçon n°59 — figer la
 * grandeur finale — vise la DÉCOUPE, qui change la longueur ; elle ne s'applique
 * pas ici, et le banc le vérifie au lieu de le supposer.
 */

// ───────────────────────────────── le modèle ─────────────────────────────────

/**
 * 8.4 ajoutera `perspective`. L'émetteur ne lit pas cette valeur : il lit la
 * LISTE D'ISOMÉTRIES qu'elle produit — c'est ce qui a rendu la 8.2 paramétrique
 * (quatre modes, zéro ligne d'émetteur en plus), et c'est ce qui rend les trois
 * modes de la 8.3 GRATUITS pour lui : une grille n'émet rien, `isometriesMonde`
 * rend une liste vide, et pas une ligne de `endStroke` ne s'en aperçoit.
 *
 * `points` est la grille de POINTS (les *Adaptive Bullets* d'Endless Paper, le
 * quadrillage de carnet à points) : mêmes réglages, mêmes décades, un point aux
 * intersections au lieu des lignes.
 */
export type GuideMode = 'aucun' | 'symetrie' | 'grille' | 'iso' | 'points' | 'perspective'
/**
 * Les quatre modes de Procreate (handbook `drawing-guides.md` §6), avec leur
 * nombre de copies : V et H en font 2, Quadrant 4, Radial 8.
 *
 * « Verticale » = l'AXE est vertical, donc le miroir est gauche↔droite. C'est le
 * contraire de ce que l'oreille suggère, et c'est pour ça que le panneau l'écrit
 * en toutes lettres.
 */
export type SymetrieKind = 'v' | 'h' | 'quadrant' | 'radial'

/** Nombre de COPIES (original inclus) par mode — le chiffre du handbook. Le
 * nombre de répliques émises est donc `SEGMENTS[kind] - 1`. */
const SEGMENTS: Record<SymetrieKind, number> = { v: 2, h: 2, quadrant: 4, radial: 8 }

export interface EtatGuides {
  mode: GuideMode
  sym: SymetrieKind
  /**
   * MIROIR (défaut) ou ROTATIONNEL — le toggle *Rotational Symmetry* du
   * handbook, décrit comme « traits reflétés ET pivotés (retournement horizontal
   * + vertical simultané) ».
   *
   * La lecture géométrique de cette phrase, et c'est la décision de la tranche :
   * « retourner horizontalement ET verticalement » EST une rotation d'un demi-
   * tour. Le toggle remplace donc le groupe DIÉDRAL (réflexions + rotations, les
   * copies alternent de sens) par le groupe CYCLIQUE de même ordre (rotations
   * seules, toutes les copies gardent le sens du geste). Le NOMBRE de copies ne
   * change pas — 2, 4, 8 — seule leur nature change, et c'est exactement ce que
   * l'utilisateur voit : avec un « L », le miroir en rend des symétriques, le
   * rotationnel des tournés.
   *
   * Conséquence assumée, écrite plutôt que découverte : en rotationnel, V et H
   * produisent le MÊME groupe (le demi-tour) — seule la ligne dessinée diffère.
   */
  rotational: boolean
  /** Centre de l'axe (nœud BLEU), dans les unités du nœud `nd` — et, quand
   * `nd` est la racine, dans le référentiel de l'origine flottante COURANTE,
   * d'où `shiftGuides`. */
  x: number
  y: number
  /**
   * LE NŒUD DE L'ANCRE (A74) — `0` = la racine. Posé avec `x`/`y`, TOUJOURS
   * ensemble : le nœud de la caméra à l'allumage, à la réinitialisation, au
   * glissement d'un nœud de l'éditeur. Un `nd` que la table ne connaît pas
   * (document abîmé) n'est JAMAIS rabattu sur la racine — ce serait un faux
   * lieu, pire qu'un axe absent (doctrine des repères) : le guide se dit HORS
   * DE PORTÉE et « Réinitialiser » le ramène. Un lieu illisible à la relecture
   * donne de même l'ancre ORPHELINE (`ND_ORPHELIN`).
   */
  nd: number
  /** Rotation de l'axe (nœud VERT), en radians, autour de son centre. */
  angle: number
  /** Réglages COMMUNS de l'éditeur (handbook § « Contrôles communs ») : ils
   * appartiennent au socle, pas à la symétrie — la grille et la perspective
   * liront les mêmes trois champs sans en ajouter (leçon n°66 en préventif : un
   * éditeur écrit deux fois est un éditeur qui diverge). */
  couleur: string
  opacite: number
  epaisseur: number
  /**
   * PAS DE GRILLE, en unités MONDE (le *Grid Size* du handbook). C'est une
   * LONGUEUR, pas un lieu : le rebasage d'origine flottante ne la touche donc
   * pas — il translate, et une translation ne change aucune distance. La grille
   * n'ajoute ainsi AUCUN détenteur de coordonnées monde au-delà de l'ancre
   * (`x`, `y`) que `shiftGuides` décale déjà.
   *
   * Ce pas est celui de la décade de RÉFÉRENCE ; ce qui s'affiche est
   * `pas × 10^k` (voir `decade()`), donc ce réglage choisit la GRADUATION, pas
   * la densité à l'écran — laquelle est tenue constante par la règle de décades.
   */
  pas: number
  /**
   * POINTS DE FUITE (8.4), de zéro à trois — le maximum du handbook, qui donne
   * la perspective à 1, 2 ou 3 points.
   *
   * Ce sont des LIEUX, en coordonnées monde de la RACINE — ils n'ont pas
   * encore d'étage, à la différence de l'ancre (A74 ; tranche suivante A74b) :
   * deuxième famille de détenteurs de
   * coordonnées du module après l'ancre, et donc deuxième chose que
   * `shiftGuides` doit décaler. Un point de fuite oublié par le rebasage
   * enverrait tout le faisceau à 10¹² px de son dessin, sans un mot.
   *
   * Le TABLEAU est copié à chaque frontière (lecture d'état, enregistrement,
   * usine) : partagé par référence, un document en modifierait un autre, et
   * `Object.assign(etat, USINE)` rendrait l'usine mutable pour toute la session.
   */
  pf: PointFuite[]
}

/** Un point de fuite, en coordonnées MONDE. */
export interface PointFuite {
  x: number
  y: number
}

/** Le maximum du handbook : « Maximum : 3 points → perspective 1, 2 ou 3 points ». */
const PF_MAX = 3

/**
 * L'USINE, et elle est `Required` : un champ ajouté au type sans être listé ici
 * NE COMPILE PAS. C'est le premier des deux étages de la leçon n°80 — le second
 * est le balayage de `chargerGuides`, qui NOMME à l'exécution ce qui manque au
 * disque.
 */
const USINE: Required<EtatGuides> = {
  mode: 'aucun',
  sym: 'v',
  rotational: false,
  x: 0,
  y: 0,
  nd: 0,
  angle: 0,
  // Le bleu de la signalétique de sélection (3E) : c'est la couleur « outil » du
  // projet, et un guide est un outil, pas de l'encre.
  couleur: '#2662d9',
  opacite: 0.55,
  epaisseur: 1.5,
  // 100 px monde : au zoom 1 la maille fait 100 px a l ecran, dans la bande
  // lisible de la regle de decades. Le reglage choisit la graduation ; la
  // densite affichee, elle, ne depend jamais de lui.
  pas: 100,
  // Tableau VIDE, et recréé à chaque remise à l usine : partagé par référence,
  // il ferait de l usine un état mutable pour toute la session.
  pf: [],
}

/** Bornes EXPORTÉES (règle UX de Reda : les réglages se lisent au modèle, pas
 * sur les attributs d'un `<input>` — deux vérités divergeraient). */
export const GUIDES_BORNES = {
  opacite: { min: 0.05, max: 1 },
  epaisseur: { min: 0.5, max: 6 },
  /** En unites MONDE. Les bornes sont larges parce que la regle de decades rend
   * le reglage peu critique : quelle que soit la valeur, l ecran reste lisible. */
  pas: { min: 1, max: 10000 },
} as const

const etat: EtatGuides = { ...USINE }

/** L'ANCRE ORPHELINE (A74) : un `nd` qu'aucune table ne contient (les ids sont
 * ≥ 0) — posé par la relecture d'un lieu abîmé ou d'un nœud inconnu, jamais par
 * un geste. Le guide se dit hors de portée, « Réinitialiser » lui rend un lieu.
 * −2 et non −1 : −1 est `RACINE`, le parent de la racine — une comparaison à
 * `n.parent` y verrait un lieu. */
const ND_ORPHELIN = -2

// ───────────────────────────── l'état du module ──────────────────────────────

const gfx = new Graphics()
/**
 * « Le `Graphics` porte un tracé » — un fait DISTINCT de « le mémo est valable ».
 * Confondre les deux a laissé l'axe peint après extinction (cf. `dessinerGuides`) :
 * invalider un cache et vider un dessin sont deux gestes, il leur faut deux
 * drapeaux.
 *
 * Déclaré ICI, collé à `gfx`, et pas près du mémo : c'est sa grandeur, et
 * `oublierGuides` le lit ~600 lignes plus haut que le mémo — un `let` déclaré
 * après son premier lecteur est la classe d'erreur n°11 (trois récidives), que
 * le typecheck ne voit pas. Un drapeau du `Graphics` vit avec le `Graphics`.
 *
 * Écrit aux TROIS endroits qui touchent au contenu de `gfx`, et à eux seuls :
 * `oublierGuides`, la branche d'extinction de `dessinerGuides`, et la fin d'un
 * tracé réel. Personne d'autre ne peint dedans (`guidesOverlay()` ne sert qu'à
 * l'accrocher à la scène et à la liste des surcouches que l'export éteint).
 */
let gfxPorteUnTrace = false
/**
 * « L'ancre n'a pas de lieu utilisable vu d'ici » (A74) — vue à la DERNIÈRE
 * reconstruction de l'overlay, avec sa raison : `'ailleurs'` (nœud d'une autre
 * branche du zoom, inconnu de la table, ancre orpheline d'un enregistrement
 * abîmé), `'loin'` (joignable, mais à plus de 2⁵³ px de la vue) ; `''` = rien.
 * Ce n'est pas un drapeau de geste : une OBSERVATION, que `dessinerGuides`
 * récrit à chaque reconstruction (le mémo est clé sur tout ce dont elle
 * dépend). Elle sert l'indicateur — le toast au passage, la note du panneau
 * tant qu'elle dure — et retombe aux remises à zéro du module
 * (`chargerGuides`, `oublierGuides`, l'extinction de `dessinerGuides`) et à
 * chaque pose de l'ancre (`poserAncre`, A74c N-a : un recentrage ne laisse pas
 * la note du panneau dire « hors de portée » une frame de plus).
 * Collée à `gfx` pour la même raison que `gfxPorteUnTrace` (n°11).
 */
type Hors = '' | 'ailleurs' | 'loin'
let horsDePortee: Hors = ''
/**
 * « Le refus des répliques a été dit dans CET épisode » (A74c) — un épisode est
 * une observation `horsDePortee` : le drapeau retombe à CHAQUE écriture de
 * celle-ci (changement vu par `dessinerGuides`, remises à zéro, pose de l'ancre).
 * Sans lui, chaque relâché sous une symétrie suspendue relançait un toast de
 * ~6 s : dessiner vite gardait le bandeau en permanence, redondant avec le
 * toast de transition et la note du panneau. Lu par `refusADire`. Collé à
 * `gfx` comme `horsDePortee` (n°11).
 */
let refusDit = false
let hote: GuideHote | null = null
/** Longueur ÉCRAN, en px, du bras qui porte le nœud vert. Fixe à l'écran comme
 * les poignées de la boîte de transform (3E) : une poignée dont la taille
 * dépendrait du zoom serait insaisissable à une échelle sur deux. */
const BRAS = 76
/** Rayon de SAISIE d'un nœud. La cible visible fait 6 px ; on saisit à la
 * DISTANCE, comme le sélecteur de région (7.8) et le cadre de référence (7.9). */
const PRISE = 20
/** Crans de rotation sous ⇧ — la grammaire de la boîte de transform (3E). */
const CRAN = (15 * Math.PI) / 180
/** Le vert de la poignée de rotation de la 3E, repris à l'identique : deux verts
 * pour la même fonction seraient deux vocabulaires. */
const XROT_VERT = 0x1fae52
/** Le panneau est-il ouvert ? MIROIR de module, alimenté par `onPopoverChange`
 * (le motif de `popoverOuvert` dans tools.ts) : `dessinerGuides` le consulte à
 * chaque frame, et une lecture du DOM par frame serait un coût pour rien. */
let panneauOuvert = false
/**
 * L'INSTANTANÉ D'ENTRÉE DE L'ÉCRAN D'ÉDITION (étude UI 4 § 4.1) — ce que
 * « Annuler » et Échap rétablissent, champ pour champ : l'état COMPLET du guide
 * (mode, sous-mode, couleur, opacité, épaisseur, maille, ancre, points de
 * fuite), l'assistance du calque actif et la mémoire du dernier guide.
 *
 * Invariant : non nul ⇒ écran ouvert. Pris à l'entrée (`ouvrirEcran`,
 * AVANT d'allumer un guide éteint — « Annuler » le rééteint), ou par le
 * basculement si un autre chemin ouvre le panneau ; jeté à CHAQUE fermeture,
 * quelle qu'elle soit (`onPopoverChange`). Repris sur l'état chargé quand un
 * document arrive sous l'écran ouvert : celui du document quitté n'y désigne rien.
 *
 * C'EST UN DÉTENTEUR DE COORDONNÉES (leçon n°241) : l'ancre et les points de
 * fuite qu'il garde sont des lieux de la racine — `shiftGuides` le décale avec
 * l'état vivant, sinon un rebasage pendant l'écran ferait rétablir l'axe à
 * 10¹² px de son dessin.
 *
 * Déclaré ICI, collé à `panneauOuvert` qu'il suit (n°11).
 */
interface Instantane {
  etat: EtatGuides
  /** Le calque dont l'assistance est notée (l'actif à l'entrée), et sa valeur. */
  calque: number | null
  assist: boolean
  dernierMode: GuideMode
}
let instantane: Instantane | null = null
/**
 * LES NŒUDS ÉCRITS PENDANT LA SÉANCE DE L'ÉCRAN (décision du lead : « Annuler
 * restaure exactement » couvre la table des nœuds). Allumer un guide dans un
 * étage VIERGE y fait entrer son nœud (`ancrer`, A74) ; « Annuler » doit l'en
 * retirer, « Terminé » l'y laisser. Non nul pendant une séance — ouverte AVANT
 * l'allumage d'entrée, close à toute fermeture —, nul sinon : hors écran, un
 * ancrage n'est jamais repris.
 */
let ecritsEcran: number[] | null = null
/** Le menu « Options » de l'écran est-il déplié ? Miroir de son `hidden`, replié
 * à chaque fermeture de l'écran et quand le mode n'a plus d'options. */
let optionsOuvertes = false
/** Geste de nœud EN COURS. Un seul à la fois, filtré par `pointerId` : les
 * écouteurs vivent sur `window` et se retirent à TOUTES les sorties (motif par
 * geste de `rowdrag.ts`, leçon n°71 — une sortie posée sur l'élément suppose que
 * le relâché y revienne, ce que `setPointerCapture` ne garantit pas). */
let geste: { pid: number; fin: () => void } | null = null
/** Ce que le nœud vert a saisi : l'écart entre l'angle de l'axe et celui du
 * pointeur au posé. Sans lui, l'axe SAUTE sous le doigt au premier pixel. */
let prise: { quoi: 'position' | 'rotation'; ax: number; ay: number; base: number } | null = null
/**
 * Point de fuite SÉLECTIONNÉ (index dans `etat.pf`, −1 = aucun). État d'ÉCRAN,
 * jamais persisté : c'est une intention d'édition, pas une propriété du dessin —
 * la rouvrir avec un point présélectionné serait un état sans cause.
 */
let pfSelection = -1

export interface GuideHote {
  gesteActif(): boolean
  /** L assistance est-elle active sur le calque ACTIF ? (8.5) — l état vit dans
   * la pile de calques, ce module ne fait que l afficher. */
  assistLu(): boolean
  /** L'identifiant du calque ACTIF, et l'assistance d'un calque DONNÉ (`null` :
   * il n'existe plus) — l'instantané de l'écran retient le calque dont il a noté
   * l'assistance, et « Annuler » rétablit CELUI-LÀ, jamais l'actif du moment. */
  calqueActif(): number
  assistDe(id: number): boolean | null
  /** Bascule l assistance du calque actif, par le MÊME chemin que la pastille de
   * sa rangée : un second écrivain divergerait du premier (leçon n°66). */
  assistBasculer(): void
  /** POSE l'assistance d'un calque donné, sans condition ni toast — « Annuler »
   * de l'écran rend une valeur d'ENTRÉE, cohérente avec le guide rétabli juste
   * avant ; la bascule (`assistBasculer`) exige un guide contraignant ACTUEL. */
  assistPoser(id: number, v: boolean): void
  toast(msg: string): void
  /** La frame courante est périmée : l'axe a bougé. */
  repeindre(): void
  /** Marque l'état comme sale — l'hôte le persiste par son chemin débouncé. */
  enregistrer(): void
  /** L'ancre vient d'être posée dans le nœud `nd` (A74) : l'hôte le fait entrer
   * au fichier (`materialiserNoeud`, le hook `poseAncrable` des repères) — un
   * axe posé dans un étage VIERGE pointerait sinon, au rechargement, un nœud
   * que la persistance n'a jamais écrit. Sans effet sur la racine. Rend les nœuds
   * que CET appel a fait quitter les provisoires (vide s'ils étaient écrits). */
  ancrer(nd: number): readonly number[]
  /** « Annuler » de l'écran : rend provisoires les nœuds que ses ancrages ont
   * écrits, sauf ceux qu'autre chose habite désormais (l'hôte le prouve). */
  desancrer(ids: readonly number[]): void
  /** La caméra (A74c) : au changement de guide, `setModeGuide` décide par
   * `centreEcran` — pour le NOUVEAU guide — si l'ancre est joignable d'ici. */
  camera(): Camera
  /** L'écran d'édition va s'ouvrir (étude UI 4 § 4.1) : l'hôte LIBÈRE ce qui
   * tiendrait son posé et son Échap s'il peut le faire sans rien perdre (une
   * boîte de texte VIERGE), sinon il dit pourquoi l'écran ne s'ouvre pas (bloc
   * TAPÉ, ajustement ouvert) ; `null` = la voie est libre. Appelé à l'entrée. */
  libererPourEcran(): string | null
}

// ─────────────────────────────── lecture d'état ──────────────────────────────

export function etatGuides(): EtatGuides {
  // Copie PROFONDE : le tableau de points de fuite ne doit jamais sortir par
  // référence, sinon l appelant (persistance, .encre, banc) tiendrait un fil
  // sur l état vivant du module.
  return { ...etat, pf: etat.pf.map((q) => ({ ...q })) }
}

/** Le guide est-il allumé ? Une comparaison — c'est le court-circuit que tous
 * les appelants du chemin chaud testent en tête (leçon n°76). */
export function guidesActifs(): boolean {
  return etat.mode !== 'aucun'
}

/** La symétrie émet-elle ? Distincte de `guidesActifs` parce que 8.3-8.4
 * ajouteront des modes qui n'émettent RIEN (grille, perspective) : l'émetteur
 * de `endStroke` doit interroger la fonction qui répond à SA question. */
export function symetrieActive(): boolean {
  return etat.mode === 'symetrie'
}

/**
 * La symétrie émet-elle ICI (A74) ? Allumée ET son ancre à portée de la vue —
 * la décision même des répliques vives (`matricesEcran`) et posées
 * (`ancreRepliques`). Pour qui doit savoir si le relâché posera des copies :
 * la gomme refuse sa découpe pour elles (`planifierGomme`), et n'a pas à la
 * refuser quand la symétrie est suspendue — le relâché n'en pose aucune.
 */
export function symetrieEmet(cam: Camera): boolean {
  return symetrieActive() && centreEcran(cam)
}

export function guidesOverlay(): Graphics {
  return gfx
}

// ──────────────────────────── relecture défensive ────────────────────────────

const estNombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const borner = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v)

/**
 * VALIDATION PAR CHAMP, dérivée de la STRUCTURE (leçon n°79) : le type mappé
 * oblige `tsc` à couvrir chaque membre d'`EtatGuides`, et le balayage de
 * `chargerGuides` itère les clefs de CETTE table — un champ ajouté au modèle et
 * oublié ici ne compile pas, un champ absent du disque est NOMMÉ puis remplacé
 * par son usine, jamais fatal (leçon n°80).
 *
 * `null` = « je ne reconnais pas cette valeur ».
 */
const VALIDE: { [K in keyof Required<EtatGuides>]: (v: unknown) => EtatGuides[K] | null } = {
  mode: (v) =>
    v === 'aucun' || v === 'symetrie' || v === 'grille' || v === 'iso' || v === 'points' || v === 'perspective'
      ? v
      : null,
  sym: (v) => (v === 'v' || v === 'h' || v === 'quadrant' || v === 'radial' ? v : null),
  rotational: (v) => (typeof v === 'boolean' ? v : null),
  // Les coordonnées ne se remplacent PAS par une usine silencieuse : « 0 » est
  // un lieu, et un faux lieu est pire qu'un axe absent (doctrine des repères).
  // Elles sont donc validées comme les autres, mais leur défaut est le CENTRE DE
  // LA VUE, posé par l'appelant à la première activation.
  x: (v) => (estNombre(v) ? v : null),
  y: (v) => (estNombre(v) ? v : null),
  // Un entier ≥ 0 — ou l'ancre ORPHELINE (`ND_ORPHELIN`) qu'une relecture
  // abîmée a déjà écrite —, et RIEN de plus : la table de nœuds n'est pas lue
  // ici. Un nœud qu'elle ne connaît pas est GARDÉ tel quel — le guide se dira
  // hors de portée à l'écran plutôt que de pointer un faux lieu à la racine.
  nd: (v) => (typeof v === 'number' && Number.isInteger(v) && (v >= 0 || v === ND_ORPHELIN) ? v : null),
  angle: (v) => (estNombre(v) ? v : null),
  couleur: (v) =>
    typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : null,
  opacite: (v) => (estNombre(v) ? borner(v, GUIDES_BORNES.opacite.min, GUIDES_BORNES.opacite.max) : null),
  epaisseur: (v) =>
    estNombre(v) ? borner(v, GUIDES_BORNES.epaisseur.min, GUIDES_BORNES.epaisseur.max) : null,
  pas: (v) => (estNombre(v) && v > 0 ? borner(v, GUIDES_BORNES.pas.min, GUIDES_BORNES.pas.max) : null),
  // Une coordonnée non finie ne se remplace PAS par une usine : un faux lieu est
  // pire qu un point absent (doctrine des repères). Le point est ÉCARTÉ, les
  // autres restent, et le nombre est plafonné au maximum du handbook.
  pf: (v) => {
    if (!Array.isArray(v)) return null
    const sortie: PointFuite[] = []
    for (const e of v) {
      const o = e as Record<string, unknown> | null
      if (o === null || typeof o !== 'object') continue
      if (!estNombre(o.x) || !estNombre(o.y)) continue
      sortie.push({ x: o.x, y: o.y })
      if (sortie.length === PF_MAX) break
    }
    return sortie
  },
}

/**
 * VERSION DU SCHÉMA de l'enregistrement, et à quelle version chaque champ est
 * apparu. Le type mappé oblige `tsc` à dater tout champ neuf.
 *
 * Sans ça, la garde de la leçon n°80 devient un crieur : un document écrit par
 * la 8.1 n'a pas de clef `rotational`, et la NOMMER absente à chaque ouverture
 * serait un faux positif permanent — le meilleur moyen de faire ignorer les
 * vrais. Un champ manquant n'est une anomalie que si l'enregistrement PRÉTEND
 * être assez récent pour le porter. C'est le motif du `v:` de `SavedStroke`,
 * appliqué à une famille de réglages.
 */
const SCHEMA = 5
const DEPUIS: { [K in keyof Required<EtatGuides>]: number } = {
  mode: 1,
  sym: 1,
  rotational: 2,
  x: 1,
  y: 1,
  // Absent d'un enregistrement v1-v4 : l'ancre y était, par construction, à la
  // RACINE — l'usine (0) est alors la vérité, pas un repli.
  nd: 5,
  angle: 1,
  couleur: 1,
  opacite: 1,
  epaisseur: 1,
  pas: 3,
  pf: 4,
}

/** Ce qui part sur le DISQUE et dans le `.encre` : l'état, plus sa version. Le
 * modèle en mémoire ne porte pas de `v` — une version n'est pas un réglage. */
export function guidesEnregistrement(): (EtatGuides & { v: number }) | undefined {
  if (etat.mode === 'aucun') return undefined
  return { v: SCHEMA, ...etat, pf: etat.pf.map((q) => ({ ...q })) }
}

/**
 * Relit l'enregistrement d'un document (meta `guides` du disque, ou champ
 * `guides` d'un `.encre`). Rend les avertissements plutôt que de les crier :
 * l'appelant sait s'il lit un disque (console) ou un fichier (bilan d'import).
 *
 * `null` / absent → l'usine, SANS avertissement : un document écrit avant cette
 * tranche n'a pas de guide, ce n'est pas une avarie. C'est aussi ce qu'il faut à
 * la bascule de document — B ne doit jamais hériter de l'axe de A, dont les
 * coordonnées désignent chez lui un endroit arbitraire (origines flottantes
 * indépendantes).
 */
export function chargerGuides(brut: unknown, noeudConnu?: (nd: number) => boolean): string[] {
  const av: string[] = []
  Object.assign(etat, USINE)
  etat.pf = [] // jamais le tableau de l usine lui-même (cf. `pf` dans USINE)
  // La SÉLECTION part avec les points : `oublierGuides` le fait déjà, et la même
  // phrase vaut ici — les deux moitiés du chargement doivent le faire, sinon un
  // document rouvert désignerait un point qui n existe plus.
  pfSelection = -1
  memo = null
  horsDePortee = '' // l'observation du document précédent part avec lui (A74)
  refusDit = false
  if (brut === null || brut === undefined) return av
  if (typeof brut !== 'object') {
    return ['guides : enregistrement illisible — réglages d’usine']
  }
  const o = brut as Record<string, unknown>
  // Version de l'enregistrement : absente = 1 (la 8.1 n'en écrivait pas).
  const version = estNombre(o.v) ? o.v : 1
  /**
   * LE LIEU SE RELIT EN BLOC (A74, garde) : `x`, `y` et `nd` ne valent qu'ENSEMBLE.
   * Relus un par un, un `nd` illisible retombait à la racine pendant que `x/y`
   * restaient en unités de nœud — un faux lieu, ce que la doctrine des repères
   * interdit. Si l'un des trois manque ou ne se lit pas, l'ancre devient
   * ORPHELINE : hors de portée, et dit, jusqu'à « Réinitialiser ».
   */
  let lieuPerdu = false
  for (const clef of Object.keys(VALIDE) as (keyof EtatGuides)[]) {
    const deLieu = clef === 'x' || clef === 'y' || clef === 'nd'
    if (!(clef in o)) {
      // Un champ ABSENT n'est signalé que si l'enregistrement prétend décrire un
      // guide ET être assez récent pour porter ce champ-là.
      if (Object.keys(o).length > 0 && version >= DEPUIS[clef]) {
        av.push(`guides : champ « ${clef} » absent — valeur d’usine`)
        if (deLieu) lieuPerdu = true
      }
      continue
    }
    const v = VALIDE[clef](o[clef])
    if (v === null) {
      av.push(`guides : champ « ${clef} » illisible (${citer(o[clef])}) — valeur d’usine`)
      if (deLieu) lieuPerdu = true
      continue
    }
    // Chaque validateur rend déjà le type de SON champ — c'est la table qui le
    // garantit, et `tsc` ne sait pas relier la clef à sa valeur dans une boucle.
    ;(etat as unknown as Record<string, unknown>)[clef] = v
  }
  if (lieuPerdu) {
    etat.nd = ND_ORPHELIN
    av.push('guides : centre illisible — le guide reste hors de portée jusqu’à « Réinitialiser »')
  } else if (etat.nd > 0 && noeudConnu !== undefined && !noeudConnu(etat.nd)) {
    /**
     * UN NŒUD INCONNU DE LA TABLE devient orphelin AU CHARGEMENT (garde v2,
     * N-e) : gardé tel quel, son id serait recréé AILLEURS par le prochain
     * `adopter` (id = taille de la table) et l'ancre y désignerait un faux lieu.
     * L'appelant passe la table, chargée juste avant (disque et `.encre`).
     */
    av.push(`guides : le centre est posé dans un nœud (${etat.nd}) inconnu de ce document — hors de portée jusqu’à « Réinitialiser »`)
    etat.nd = ND_ORPHELIN
  }
  // LE PANNEAU SUIT LE DOCUMENT. Sans cette ligne, une bascule de document
  // laissait l'écran d'édition (et le bouton de la barre) sur les valeurs du
  // document PRÉCÉDENT : un indicateur qui ment, ce que la règle UX de Reda
  // interdit. `oublierGuides` le faisait déjà de son côté — les deux moitiés du
  // chargement doivent le faire, pas une seule.
  // L'INSTANTANÉ AUSSI : écran ouvert, « Annuler » rétablit l'état CHARGÉ — celui
  // du document quitté n'a rien à faire ici (coordonnées d'une autre origine).
  instantane = panneauOuvert ? capturerAuChargement() : null
  ecritsEcran = panneauOuvert ? [] : null // la table des nœuds est celle du document chargé
  majPanneau()
  return av
}

/**
 * LE REBASAGE — la ligne obligatoire, quatrième application du motif (repères
 * 7.5, cadre d'export 7.8, image de référence 7.9, axe ici).
 */
export function shiftGuides(dx: number, dy: number): void {
  // L'ANCRE DE RACINE SEULEMENT (A74) : le rite translate le monde de la
  // racine, et le monde PROFOND, exprimé dans ses nœuds, lui est invariant —
  // le filtre de la boucle des traits et de `shiftReperes` (T5c). Décaler une
  // ancre de nœud du vecteur racine l'enverrait 2^(32·étage) fois trop loin.
  if (etat.nd === 0) {
    etat.x -= dx
    etat.y -= dy
  }
  // LES POINTS DE FUITE AUSSI (8.4) : ce sont des lieux, exactement comme
  // l ancre. Les oublier ici enverrait le faisceau à 10¹² px du dessin.
  for (const q of etat.pf) {
    q.x -= dx
    q.y -= dy
  }
  // L'INSTANTANÉ DE L'ÉCRAN aussi (n°241) : mêmes lieux, même règle — l'ancre
  // de racine seulement, et tous ses points de fuite.
  if (instantane !== null) {
    const s = instantane.etat
    if (s.nd === 0) {
      s.x -= dx
      s.y -= dy
    }
    for (const q of s.pf) {
      q.x -= dx
      q.y -= dy
    }
  }
  memo = null
  // Le référentiel persisté a changé : l'axe doit être réécrit, comme les traits
  // le sont juste à côté. Rien à enregistrer quand aucun guide n'existe.
  if (etat.mode !== 'aucun') hote?.enregistrer()
}

/**
 * OUBLIER les guides — appelé au teardown de document (`viderDocument`, le siège
 * que la 7.8 a établi : il couvre la bascule de la Galerie ET l'import `.encre`).
 * Un axe posé sur le dessin A n'a rien à faire sur B.
 */
export function oublierGuides(): void {
  finGeste()
  Object.assign(etat, USINE)
  etat.pf = []
  pfSelection = -1
  memo = null
  gfx.clear()
  gfxPorteUnTrace = false
  horsDePortee = ''
  refusDit = false
  // Même règle que `chargerGuides` : l'instantané d'un écran ouvert repart de
  // l'état d'usine, jamais de celui du document qu'on quitte.
  instantane = panneauOuvert ? capturerAuChargement() : null
  ecritsEcran = panneauOuvert ? [] : null
  majPanneau()
}

// ──────────────────────────── la géométrie du guide ──────────────────────────

/**
 * Direction MONDE de la PREMIÈRE ligne du guide, en radians. « Verticale »
 * ajoute un quart de tour : l'axe est vertical, donc le miroir est gauche↔droite.
 * Quadrant et Radial partent de la même origine d'angles et en ajoutent d'autres
 * (voir `directionsAxes`), si bien que le nœud vert tourne TOUT le faisceau.
 */
function angleAxe(): number {
  return etat.angle + (etat.sym === 'v' ? Math.PI / 2 : 0)
}

/** Nombre de LIGNES dessinées : 1 pour V et H, 2 pour le quadrant, 4 pour le
 * radial — c'est `SEGMENTS / 2`, et c'est ce qui découpe le plan en autant de
 * secteurs qu'il y a de copies. */
/** Les trois modes de la 8.3 partagent tout : decade, familles, reglage de pas.
 * Un predicat unique plutot que trois comparaisons eparses (leçon n°66). */
export function estGrille(): boolean {
  return etat.mode === 'grille' || etat.mode === 'iso' || etat.mode === 'points'
}

/** La perspective n'a ni pas ni familles : elle a des POINTS. */
export function estPerspective(): boolean {
  return etat.mode === 'perspective'
}

function nbAxes(): number {
  return SEGMENTS[etat.sym] / 2
}

const axes: number[] = []

/** Directions MONDE des lignes du guide. Pool réutilisé (aucune allocation en
 * régime), reconstruit en place — l'overlay l'appelle par frame. */
function directionsAxes(): number[] {
  if (etat.mode === 'aucun') {
    axes.length = 0
    return axes
  }
  if (etat.mode !== 'symetrie') {
    // Une GRILLE n'a pas d'axes de miroir : ses familles sont fixes, tournées
    // ensemble par le nœud vert.
    const f = famillesDuMode()
    axes.length = f.length
    for (let i = 0; i < f.length; i++) axes[i] = etat.angle + f[i]!
    return axes
  }
  const m = nbAxes()
  axes.length = m
  const base = angleAxe()
  // Chaque direction est calculée DEPUIS son indice, jamais par addition
  // successive : `base + k·π/m` ne cumule aucune erreur, là où `a += π/m` répété
  // huit fois en accumule huit.
  for (let k = 0; k < m; k++) axes[k] = base + (k * Math.PI) / m
  return axes
}

/**
 * Une ISOMÉTRIE MONDE, sous la forme dont l'émetteur a besoin : la partie
 * LINÉAIRE seule (convention Pixi — `x' = a·x + c·y`, `y' = b·x + d·y`). Le
 * point fixe `P` (l'ancre) ne vit PAS ici : il se lit dans le nœud du trait
 * répliqué (`ancreRepliques`, A74). Il y a vécu, en `px/py`, dans les unités du
 * nœud de l'ancre — un piège pour tout futur lecteur, qui l'aurait soustrait à
 * une origine d'un autre nœud (n°50) ; retiré en A74c (N-d), personne ne le
 * lisait plus.
 *
 *   p' = P + M·(p − P)
 *
 * Les deltas d'un trait (stockés relativement à son premier point) ne subissent
 * que M ; l'origine subit l'affine complète. Comme l'isométrie est affine,
 * `iso(Pᵢ) − iso(P₀) = M·(Pᵢ − P₀)` : la réplique est EXACTEMENT l'image du
 * trait, sans reconstruction — et comme elle conserve les longueurs d'arc, la
 * pression simulée et les fuseaux rendent les mêmes valeurs (rien à baker).
 *
 * DEUX FAMILLES, et c'est tout le contenu de la 8.2 :
 *   • RÉFLEXION d'axe φ : `[[cos2φ, sin2φ], [sin2φ, −cos2φ]]`, déterminant −1 ;
 *   • ROTATION d'angle ψ : `[[cosψ, −sinψ], [sinψ, cosψ]]`, déterminant +1.
 */
export interface Isometrie {
  a: number
  b: number
  c: number
  d: number
  /** `true` = réflexion (sens de parcours inversé). Lu par le banc et par
   * personne d'autre : l'émetteur applique la matrice sans se demander ce
   * qu'elle est. */
  miroir: boolean
}

/** Pool RÉUTILISÉ : la liste est reconstruite en place à chaque appel, et aucun
 * objet n'est alloué tant que le NOMBRE de répliques ne change pas (c'est-à-dire
 * jamais, sauf changement de mode). Appelée une fois par frame pendant un tracé
 * et une fois au lâcher — jamais par point. */
const isometries: Isometrie[] = []

function poserIso(i: number, a: number, b: number, c: number, d: number, miroir: boolean): void {
  while (isometries.length <= i) {
    isometries.push({ a: 1, b: 0, c: 0, d: 1, miroir: false })
  }
  const m = isometries[i]!
  m.a = a
  m.b = b
  m.c = c
  m.d = d
  m.miroir = miroir
}

/**
 * LE GROUPE DU MODE, moins l'identité — la liste que l'émetteur consomme.
 *
 * Miroir = groupe DIÉDRAL d'ordre `n` : `n/2` réflexions (une par ligne dessinée)
 * et `n/2 − 1` rotations. Rotationnel = groupe CYCLIQUE d'ordre `n` : les
 * `n − 1` rotations. Dans les deux cas, `n − 1` répliques — le compte du
 * handbook (V/H 2, Quadrant 4, Radial 8) est le même des deux côtés du toggle.
 *
 * CHAQUE matrice est construite DEPUIS son indice (`k·2π/n`, `base + k·π/m`),
 * jamais par produit itéré : composer huit fois une rotation cumulerait huit
 * arrondis f64, et le huitième segment ne retomberait pas sur le premier.
 */
export function isometriesMonde(): Isometrie[] {
  if (etat.mode !== 'symetrie') {
    isometries.length = 0
    return isometries
  }
  const n = SEGMENTS[etat.sym]
  let i = 0
  if (!etat.rotational) {
    const m = nbAxes()
    const base = angleAxe()
    for (let k = 0; k < m; k++) {
      const d2 = 2 * (base + (k * Math.PI) / m)
      const c2 = Math.cos(d2)
      const s2 = Math.sin(d2)
      poserIso(i++, c2, s2, s2, -c2, true)
    }
    // Les rotations du groupe diédral engendré par `m` réflexions espacées de
    // π/m sont les multiples de **2π/m**, PAS de 2π/n : composer deux réflexions
    // d'axes séparés de π/m tourne de DEUX fois cet angle. Écrit d'abord avec
    // 2π/n, ce qui donnait 90° là où le quadrant demande un demi-tour — le
    // faisceau avait le bon NOMBRE de copies et la mauvaise place, et c'est le
    // profil angulaire du banc qui l'a dit (invariance par demi-tour à 0,86 au
    // lieu de 0). Un compte juste ne prouve pas un groupe juste.
    for (let k = 1; k < m; k++) {
      const psi = (k * 2 * Math.PI) / m
      const co = Math.cos(psi)
      const si = Math.sin(psi)
      poserIso(i++, co, si, -si, co, false)
    }
  } else {
    for (let k = 1; k < n; k++) {
      const psi = (k * 2 * Math.PI) / n
      const co = Math.cos(psi)
      const si = Math.sin(psi)
      poserIso(i++, co, si, -si, co, false)
    }
  }
  isometries.length = i
  return isometries
}

/**
 * Matrice ÉCRAN d'une réplique du ruban vif — la composition
 * `écran → monde → isométrie → monde → écran` de la décision A.
 *
 * Elle se simplifie, et c'est ce qui la rend sûre : le passage monde→écran est
 * `zoom × R(angle du canevas)`, et le ZOOM est un scalaire — il commute, donc il
 * se simplifie. Il ne reste que la conjugaison par la rotation du canevas,
 * `S = R·M·R⁻¹`, appliquée autour de l'image écran du point du guide. Une
 * matrice constante par réplique et par frame, calculée hors de toute boucle de
 * points.
 *
 * À angle de canevas NUL — le cas courant — `R` est l'identité et `S = M` AU
 * BIT (les produits par 1 et par 0 sont exacts en IEEE 754) : les chiffres
 * mesurés en 8.1 pour V et H restent donc valables ligne pour ligne.
 */
export interface MatriceEcran {
  a: number
  b: number
  c: number
  d: number
  tx: number
  ty: number
}

const matrices: MatriceEcran[] = []

/**
 * L'ANCRE DANS LES UNITÉS DU NŒUD `nd` (A74) — la SEULE lecture de lieu de
 * l'ancre : le dessin de l'overlay, les répliques vives et les répliques posées
 * passent tous par elle, donc le définitif tombe là où l'aperçu le montrait.
 *
 * Rend un tampon PARTAGÉ (le motif d'`assistPoint`), consommé immédiatement,
 * ou `null` : `nd` n'est ni l'ancre, ni un de ses ancêtres, ni un de ses
 * descendants (autre branche du zoom, nœud inconnu de la table), ou le lieu
 * n'est pas représentable dans `nd`. L'appelant s'abstient ET le dit — jamais
 * de repli sur la racine, qui poserait l'axe ailleurs avec l'aplomb d'un
 * calcul juste (n°64).
 *
 * TROIS CHEMINS, et le premier est celui de tous les jours :
 *  · même nœud : les deux coordonnées RECOPIÉES, au bit — c'est ce qui garde
 *    la racine (et tout guide allumé là où l'on dessine) identique à avant ;
 *  · `nd` AU-DESSUS de l'ancre (on a dézoomé) : on COMPOSE vers le haut,
 *    `ox + x·2⁻ᴱ` par marche — l'expression de `Camera.composer` et de
 *    `poserVue` ;
 *  · `nd` AU-DESSOUS (on a plongé après l'avoir posée) : on DESCEND,
 *    `(x − ox)·2ᴱ` par marche, du plus haut au plus profond — l'expression de
 *    la bascule de la caméra. Le produit par 2ᴱ est exact (puissance de deux) ;
 *    la soustraction l'est aussi pour une ancre PROCHE de l'origine du nœud
 *    (Sterbenz : les deux termes à un facteur 2 l'un de l'autre), et ne coûte
 *    qu'une erreur RELATIVE de 2⁻⁵³ pour une ancre lointaine. L'axe reste donc
 *    au pixel et SUIT un pan à toute profondeur, là où recomposer la caméra vers
 *    la racine perd `ulp(x racine) × zoom` (5·10⁶ px à ×10²⁰).
 *
 * SANS ALLOCATION, y compris hors du nœud de la caméra : la remontée compose
 * en marchant, et la descente range sa chaîne dans un tampon RÉUTILISÉ, lu à
 * l'envers — `table.chaine` allouait deux tableaux par appel, et l'appel tourne
 * jusqu'à trois fois par frame de tracé symétrique (vif, sœurs, doux).
 */
const ancreOut = [0, 0]
const chaineBas: Noeud[] = []
/** L'ancre à l'ÉCRAN, écrite par `centreEcran` et lue aussitôt — deux scalaires
 * plutôt qu'un couple alloué : `matricesEcran` la demande à chaque frame de
 * tracé symétrique (la discipline de `camera.ecrX/ecrY`). */
let centreX = 0
let centreY = 0
/** POURQUOI `centreEcran` a refusé, quand il a refusé — lu aussitôt, comme
 * `centreX/centreY`, par l'indicateur et par le refus nommé du relâché. */
let pourquoiHors: Hors = ''

function ancreDans(cam: Camera, nd: number): number[] | null {
  let x = etat.x
  let y = etat.y
  if (etat.nd !== nd) {
    // La raison d'un refus est posée ICI, là où elle se connaît : une autre
    // branche du zoom, ou un lieu qui déborde le f64 en descendant (N-c).
    pourquoiHors = 'ailleurs'
    const t = cam.table
    // `nd` ANCÊTRE de l'ancre : on remonte depuis l'ancre en composant.
    let n = t.get(etat.nd)
    while (n !== undefined && n.id !== nd && n.parent !== RACINE) {
      x = n.ox + x * 2 ** -ETAGE_E
      y = n.oy + y * 2 ** -ETAGE_E
      n = t.get(n.parent)
    }
    if (n === undefined || n.id !== nd) {
      // Sinon, l'ancre ANCÊTRE de `nd` : la chaîne de `nd` jusqu'à elle, puis la
      // descente du plus haut au plus profond.
      x = etat.x
      y = etat.y
      chaineBas.length = 0
      let m = t.get(nd)
      while (m !== undefined && m.id !== etat.nd && m.parent !== RACINE) {
        chaineBas.push(m)
        m = t.get(m.parent)
      }
      if (m === undefined || m.id !== etat.nd) return null
      for (let i = chaineBas.length - 1; i >= 0; i--) {
        const b = chaineBas[i]!
        x = (x - b.ox) * 2 ** ETAGE_E
        y = (y - b.oy) * 2 ** ETAGE_E
      }
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      pourquoiHors = 'loin'
      return null
    }
  }
  ancreOut[0] = x
  ancreOut[1] = y
  return ancreOut
}

/**
 * L'ancre des RÉPLIQUES POSÉES, dans le nœud `nd` du trait répliqué (A74) —
 * pour `emettreRepliques`. La MÊME décision que les répliques vives
 * (`matricesEcran` : `centreEcran` vrai), puis le lieu par `ancreDans` : un
 * relâché ne peut ni poser ce que l'aperçu n'a pas montré, ni le poser ailleurs.
 * Rend le tampon partagé, ou la PHRASE du refus — l'appelant la dit telle quelle.
 */
export function ancreRepliques(cam: Camera, nd: number): number[] | string {
  let a: number[] | null = null
  if (centreEcran(cam)) {
    // Le trait naît dans le nœud de la caméra (`ndNaissance`) : c'est le cas de
    // tous les jours, et `centreEcran` vient de le borner. Ailleurs — aucun
    // appelant aujourd'hui —, la raison d'un échec est celle de CETTE lecture
    // (`ancreDans` la pose, N-b), et la borne de territoire se pose de même
    // (B1) : depuis la pose de la CAMÉRA dans `nd`, comme dans `centreEcran`.
    a = ancreDans(cam, nd)
    if (a !== null && nd !== cam.node) {
      if (!cam.poserVue(nd)) {
        pourquoiHors = 'ailleurs'
        a = null
      } else if (nd !== 0 && !(Math.abs(a[0]! - cam.vueX) <= ANCRE_NOEUD_MAX && Math.abs(a[1]! - cam.vueY) <= ANCRE_NOEUD_MAX)) {
        pourquoiHors = 'loin'
        a = null
      }
    }
  }
  if (a !== null) return a
  // Court (A74c) : Reda lit vite, et la sortie DOUCE — rechoisir le guide, qui
  // garde le style — passe avant « Réinitialiser », qui remet aussi l'usine.
  return pourquoiHors === 'loin'
    ? 'Symétrie suspendue : centre hors de portée (trop loin) — rechoisissez « Symétrie » dans Guides pour le ramener ici, style gardé'
    : 'Symétrie suspendue : centre hors de portée (posé ailleurs dans le zoom) — rechoisissez « Symétrie » dans Guides pour le ramener ici, style gardé'
}

/**
 * Le refus des répliques posées est-il À DIRE (A74c) ? Vrai au PREMIER relâché
 * de l'épisode de suspension (`refusDit`, remis à faux à chaque écriture de
 * `horsDePortee`), faux ensuite : un toast par épisode, la note du panneau
 * disant l'état tant qu'il dure. Pour `emettreRepliques`, et lui seul.
 */
export function refusADire(): boolean {
  if (refusDit) return false
  refusDit = true
  return true
}

export function matricesEcran(cam: Camera): MatriceEcran[] {
  const isos = isometriesMonde()
  while (matrices.length < isos.length) {
    matrices.push({ a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 })
  }
  matrices.length = isos.length
  if (isos.length === 0) return matrices
  // L'ancre à l'écran depuis le nœud de la CAMÉRA, celui du ruban (A74). Hors de
  // portée : AUCUNE réplique vive — exactement ce que `emettreRepliques` posera
  // au relâché (rien, avec un refus nommé).
  if (!centreEcran(cam)) {
    matrices.length = 0
    return matrices
  }
  const sx = centreX
  const sy = centreY
  const co = cam.cosA
  const si = cam.sinA
  for (let k = 0; k < isos.length; k++) {
    const M = isos[k]!
    // T = M·R⁻¹ puis S = R·T, en convention Pixi (a, c / b, d).
    const t11 = M.a * co - M.c * si
    const t12 = M.a * si + M.c * co
    const t21 = M.b * co - M.d * si
    const t22 = M.b * si + M.d * co
    const a = co * t11 - si * t21
    const c = co * t12 - si * t22
    const b = si * t11 + co * t21
    const d = si * t12 + co * t22
    const m = matrices[k]!
    m.a = a
    m.b = b
    m.c = c
    m.d = d
    m.tx = sx - (a * sx + c * sy)
    m.ty = sy - (b * sx + d * sy)
  }
  return matrices
}

// ───────────────────────── la règle de DÉCADES (8.3) ─────────────────────────

/**
 * LA SEULE VRAIE CONCEPTION DE LA 8.3, et elle est propre au canvas infini
 * (plan §4, décision D).
 *
 * Procreate a un canevas de taille fixe : une grille de pas *p* y est réglée une
 * fois et reste lisible. Nous non. À zoom faible les lignes se touchent et la
 * grille devient un aplat gris ; à zoom fort il en reste une tous les trois
 * écrans. **Une grille naïve est inutilisable partout sauf dans une décade.**
 *
 * D'où la règle : le pas AFFICHÉ est `pas × 10^k`, avec `k` choisi pour que
 * l'espacement écran retombe dans une bande lisible, et les subdivisions de la
 * décade suivante APPARAISSENT EN FONDU quand elles franchissent le seuil bas.
 * Même raisonnement que le continuum de LOD de la tranche D : pas de bascule
 * brutale, un fondu, une densité perçue CONSTANTE quel que soit le zoom.
 *
 * ─────────── L'ARITHMÉTIQUE QUE LE PLAN NE POUVAIT PAS TENIR TELLE QUELLE ────
 *
 * Le plan vise « ~24-160 px ». Avec des décades pures, l'espacement ne peut PAS
 * être contenu dans une bande de rapport 160/24 = 6,67 : deux candidats
 * successifs sont dans un rapport 10, donc la plus petite bande garantie a un
 * rapport 10. Le choix est arbitré ici (arbitrage n°13) : on garde les DÉCADES
 * telles qu'écrites, la bande devient `[24, 240)` ancrée sur le seuil bas du
 * plan, et c'est le FONDU qui rend cette bande acceptable — au-delà de 120 px la
 * subdivision de la décade suivante monte, si bien que la densité PERÇUE reste
 * entre 24 et 120 px. C'est exactement l'intention du plan, avec l'arithmétique
 * en règle.
 *
 * La transition est CONTINUE par construction : quand l'espacement principal
 * atteint 240, la subdivision (à 24) devient le nouveau principal et son fondu
 * est déjà à 1 — l'ensemble des lignes tracées et leurs alphas sont identiques
 * de part et d'autre de la bascule. Rien ne clignote.
 */
const SEUIL_BAS = 24
const FONDU_MIN = 12

export interface Decade {
  /** Pas AFFICHÉ, en unités monde (`pas × 10^k`). */
  pasMonde: number
  /** Son espacement à l'écran, en px — toujours dans [SEUIL_BAS, 10·SEUIL_BAS). */
  pasEcran: number
  k: number
  /** Opacité relative de la subdivision (pasEcran/10). 0 = pas dessinée. */
  alphaSub: number
}

const decadeCourante: Decade = { pasMonde: 1, pasEcran: 1, k: 0, alphaSub: 0 }

export function decade(pas: number, zoom: number): Decade {
  const brut = pas * zoom
  // `k` est le plus petit entier tel que `brut × 10^k ≥ SEUIL_BAS` : calculé
  // DEPUIS le rapport, jamais par une boucle de multiplications successives (qui
  // cumulerait ses arrondis et, à zoom 1e9, tournerait vingt fois).
  const k = Number.isFinite(brut) && brut > 0 ? Math.ceil(Math.log10(SEUIL_BAS / brut)) : 0
  const pasMonde = pas * Math.pow(10, k)
  const pasEcran = pasMonde * zoom
  const sub = pasEcran / 10
  decadeCourante.pasMonde = pasMonde
  decadeCourante.pasEcran = pasEcran
  decadeCourante.k = k
  decadeCourante.alphaSub =
    sub <= FONDU_MIN ? 0 : sub >= SEUIL_BAS ? 1 : (sub - FONDU_MIN) / (SEUIL_BAS - FONDU_MIN)
  return decadeCourante
}

/**
 * Directions MONDE des familles de lignes d'une grille.
 *   • `grille` et `points` : deux familles perpendiculaires ;
 *   • `iso` : les trois axes de la projection isométrique — 30°, 150° et la
 *     VERTICALE (90°). C'est la convention technique du dessin isométrique, et
 *     celle que le handbook désigne par « 3 familles de lignes (typiquement
 *     0°/±30° ou 120°) » ; l'écart entre ses deux formulations est arbitré au
 *     dossier (arbitrage n°14).
 */
const FAMILLES_GRILLE = [0, Math.PI / 2]
const FAMILLES_ISO = [Math.PI / 6, (5 * Math.PI) / 6, Math.PI / 2]

function famillesDuMode(): number[] {
  return etat.mode === 'iso' ? FAMILLES_ISO : FAMILLES_GRILLE
}

/**
 * Trace UNE famille de lignes parallèles, espacées de `sp` px écran, passant par
 * l'ancre projetée `(sx, sy)`, de direction écran `ang`. Rend le nombre de
 * lignes émises.
 *
 * Tout se calcule en ÉCRAN : le passage monde→écran est une similitude (zoom ×
 * rotation), donc un espacement monde y devient un espacement écran, et il n'y a
 * aucune raison de faire l'aller-retour. Les indices visibles se déduisent de la
 * projection des quatre coins du viewport sur la NORMALE de la famille — on ne
 * boucle donc jamais sur des lignes hors écran, même à pas minuscule.
 */
function familleLignes(
  sx: number,
  sy: number,
  ang: number,
  sp: number,
  vw: number,
  vh: number,
): number {
  // LA GARDE DU TRACÉ (A53) : une ancre non représentable à ce zoom (un centre
  // de guide à 10³⁰⁹ px déborde en `Infinity`) faisait partir la boucle d'un
  // indice infini — `-Infinity + 1` vaut `-Infinity`, elle ne s'arrêtait plus.
  if (!Number.isFinite(sx) || !Number.isFinite(sy)) return 0
  const ux = Math.cos(ang)
  const uy = Math.sin(ang)
  // Normale de la famille : la distance signée d'un point à la droite qui passe
  // par l'ancre se lit dessus.
  const nx = -uy
  const ny = ux
  let dmin = Infinity
  let dmax = -Infinity
  for (const [cx, cy] of [
    [0, 0],
    [vw, 0],
    [0, vh],
    [vw, vh],
  ]) {
    const d = (cx! - sx) * nx + (cy! - sy) * ny
    if (d < dmin) dmin = d
    if (d > dmax) dmax = d
  }
  const j0 = Math.ceil(dmin / sp)
  const j1 = Math.floor(dmax / sp)
  // Le plafond DUR : la géométrie borne déjà ce compte (la vue divisée par un
  // pas que `decade` tient dans une bande) ; il ne sert que si elle ment.
  // ET L'INDICE DOIT RESTER EXACT (A53, mesuré : la page FIGÉE) — une ancre à
  // 1,4·10¹⁸ px (un centre de guide posé à ×1, regardé à ×10¹⁶) donne des
  // indices au-delà de 2⁵³, où `j++` n'incrémente plus rien : la boucle ne
  // s'arrêtait jamais. À cette distance, la phase de la famille est de toute
  // façon perdue (l'ulp de l'ancre dépasse le pas) : on ne trace rien.
  if (!(Math.abs(j0) < INDICE_EXACT && Math.abs(j1) < INDICE_EXACT)) return 0
  if (!(j1 - j0 <= GUIDES_TRAITS_MAX)) return 0
  let n = 0
  for (let j = j0; j <= j1; j++) {
    const px = sx + nx * (j * sp)
    const py = sy + ny * (j * sp)
    if (!clipViewport(px, py, ux, uy, vw, vh)) continue
    gfx.moveTo(segClip[0]!, segClip[1]!).lineTo(segClip[2]!, segClip[3]!)
    n++
  }
  /**
   * TOUTE LA FAMILLE DANS UN SEUL `stroke()`. Une grille pleine vue compte des
   * centaines de lignes ; un appel par ligne ferait des centaines de lots là où
   * un suffit. Mesuré sur 219 lignes (iso, subdivision en plein fondu) :
   * **0,1 ms contre 0,2 en médiane, 0,2 contre 0,8 au pire**. Et le rendu est
   * IDENTIQUE au pixel — vérifié entre deux lignes, 4 colonnes encrées sur 200
   * dans les deux variantes, aucun remplissage d'intérieur.
   */
  if (n > 0) gfx.stroke({ color: couleurCourante, width: etat.epaisseur, alpha: alphaCourant })
  return n
}

/** Style de la famille en cours de tracé — passé par variables de module plutôt
 * que par deux paramètres de plus sur un appel déjà long, et écrit juste avant
 * chaque boucle. */
let couleurCourante = 0
let alphaCourant = 1

/** Les POINTS aux intersections des deux familles (Adaptive Bullets). Même
 * décade, mais SANS subdivision : un point est plus lourd qu'un segment, et une
 * décade de plus en multiplierait le nombre par cent (arbitrage n°15). */
function grillePoints(sx: number, sy: number, ang: number, sp: number, vw: number, vh: number): number {
  // Même garde que `familleLignes` (A53) : une ancre non finie, ou un pavage qui
  // dépasserait le plafond dur, ne se trace pas.
  if (!Number.isFinite(sx) || !Number.isFinite(sy)) return 0
  const ux = Math.cos(ang)
  const uy = Math.sin(ang)
  const r = Math.max(0.8, etat.epaisseur)
  // Indices couvrant le viewport dans le repère (u, n) de la grille tournée.
  let i0 = Infinity
  let i1 = -Infinity
  let j0 = Infinity
  let j1 = -Infinity
  for (const [cx, cy] of [
    [0, 0],
    [vw, 0],
    [0, vh],
    [vw, vh],
  ]) {
    const du = ((cx! - sx) * ux + (cy! - sy) * uy) / sp
    const dv = ((cx! - sx) * -uy + (cy! - sy) * ux) / sp
    if (du < i0) i0 = du
    if (du > i1) i1 = du
    if (dv < j0) j0 = dv
    if (dv > j1) j1 = dv
  }
  if (!(Math.abs(i0) < INDICE_EXACT && Math.abs(i1) < INDICE_EXACT && Math.abs(j0) < INDICE_EXACT && Math.abs(j1) < INDICE_EXACT)) return 0
  if (!((Math.floor(i1) - Math.ceil(i0) + 1) * (Math.floor(j1) - Math.ceil(j0) + 1) <= GUIDES_TRAITS_MAX * 16)) return 0
  let n = 0
  for (let j = Math.ceil(j0); j <= Math.floor(j1); j++) {
    for (let i = Math.ceil(i0); i <= Math.floor(i1); i++) {
      const px = sx + ux * (i * sp) - uy * (j * sp)
      const py = sy + uy * (i * sp) + ux * (j * sp)
      if (px < -r || py < -r || px > vw + r || py > vh + r) continue
      gfx.circle(px, py, r)
      n++
    }
  }
  return n
}

// ──────────────────────── la PERSPECTIVE (8.4) ───────────────────────────────

/**
 * Le faisceau d'un point de fuite, et pourquoi il n'est pas une boucle sur 360
 * rayons.
 *
 * ─────────────────────────── LA BORNE EST DANS L'EXPRESSION ─────────────────
 *
 * Un point de fuite est presque toujours HORS de l'écran, souvent très loin.
 * Tracer un éventail complet reviendrait à calculer des centaines de rayons pour
 * n'en montrer que quelques-uns. On fait donc comme `familleLignes` : on déduit
 * du viewport l'intervalle ANGULAIRE utile — le plus petit arc qui contient les
 * quatre coins vus depuis le point — et on n'itère que sur les indices dedans.
 * Le nombre de rayons émis est ainsi borné par la GÉOMÉTRIE, pas par un plafond.
 *
 * ─────────────────────── LA DENSITÉ : UNE FAMILLE BINAIRE ───────────────────
 *
 * Le pas angulaire vaut `Δ₀ / 2^k` (Δ₀ = un tour / 24). `k` est choisi pour que
 * l'écartement des rayons À LA DISTANCE DE RÉFÉRENCE — celle du centre du
 * viewport au point de fuite — reste dans `[24, 48)` px.
 *
 * Une famille BINAIRE et non décimale, et c'est un choix argumenté (arbitrage
 * n°17) : subdiviser un éventail, c'est glisser un rayon entre deux, donc ×2 ;
 * et surtout le rapport de la bande (2) devient ÉGAL au rapport de la
 * subdivision (2), si bien que le fondu du niveau fin atteint 1 pile au moment
 * où il devient le niveau principal. Le franchissement est alors continu **en
 * alpha comme en ensemble** — ce que la règle de décades de la 8.3 ne peut pas
 * offrir (réserve n°1 de la 8.3 : son alpha saute de 0,6 à 1,0).
 *
 * ─────────────────────────── LE POINT À L'INFINI ────────────────────────────
 *
 * Au-delà d'une distance où l'éventail ne se distingue plus d'un peigne, les
 * rayons DEVIENNENT des parallèles, et c'est traité explicitement : on rend la
 * main à `familleLignes` avec le pas perpendiculaire que la règle vient de
 * choisir. Ce n'est pas un garde numérique — le calcul général reste exact bien
 * au-delà — c'est la sémantique du plan (« point à l'infini ») rendue visible et
 * exerçable au banc.
 */
const PF_PAS0 = (2 * Math.PI) / 24
const PF_ESPACE_MIN = 24
/** Seuil du fondu : la MOITIÉ de l espacement minimal, comme le FONDU_MIN de la
 * grille — même rapport 2 entre le seuil bas et le seuil haut. */
const PF_FONDU_MIN = PF_ESPACE_MIN / 2
const PF_INFINI = 1e7

/**
 * Le plus petit arc contenant les quatre coins du viewport vus depuis (px, py),
 * écrit dans `arcPF`.
 *
 * Rend VRAI quand cet arc existe — c'est-à-dire quand le point est HORS du
 * viewport. Rend FAUX quand il est DEDANS : l'éventail fait alors le tour
 * complet et il n'y a pas d'arc à calculer. C'est un cas, pas une exception.
 */
const arcPF = [0, 0]

function arcViewport(px: number, py: number, w: number, h: number): boolean {
  if (px >= 0 && px <= w && py >= 0 && py <= h) return false
  // Quatre angles, puis le plus grand TROU : l'arc utile en est le complément.
  // Vu d'un point extérieur, un rectangle sous-tend toujours moins d'un demi-
  // tour, donc ce complément est bien le plus petit arc qui les contient.
  const a = [
    Math.atan2(0 - py, 0 - px),
    Math.atan2(0 - py, w - px),
    Math.atan2(h - py, 0 - px),
    Math.atan2(h - py, w - px),
  ].sort((u, v) => u - v)
  let trou = a[0]! + 2 * Math.PI - a[3]!
  let debut = a[3]!
  for (let i = 1; i < 4; i++) {
    const t = a[i]! - a[i - 1]!
    if (t > trou) {
      trou = t
      debut = a[i - 1]!
    }
  }
  arcPF[0] = debut + trou
  arcPF[1] = debut + 2 * Math.PI
  return true
}

/** Trace le faisceau d'UN point de fuite. Rend le nombre de rayons émis. */
function faisceau(px: number, py: number, w: number, h: number): number {
  const dRef = Math.hypot(w / 2 - px, h / 2 - py)
  // `k ≥ 0` : le pas ne devient jamais plus GROSSIER que l'éventail de base —
  // quand le point est à l'écran, la figure est invariante par zoom (un faisceau
  // radial l'est), donc il n'y a rien à adapter et 24 rayons suffisent.
  const brut = dRef * PF_PAS0
  const k = brut > PF_ESPACE_MIN * 2 ? Math.ceil(Math.log2(brut / (PF_ESPACE_MIN * 2))) : 0
  const pas = PF_PAS0 / Math.pow(2, k)
  const espace = dRef * pas
  /**
   * FONDU DU NIVEAU FIN, et le seuil est `PF_ESPACE_MIN / 2`, pas
   * `PF_ESPACE_MIN`.
   *
   * Écrit d'abord avec le mauvais seuil, ce fondu ne pouvait JAMAIS s'allumer, et
   * c'est une identité — pas un cas rare : le `ceil` place `espace` dans
   * `(24, 48]`, donc `espace / 2` dans `(12, 24]`, donc toujours `≤ 24`. Le
   * niveau fin était mort, la branche `impairsSeuls` avec lui, et au
   * franchissement de `k` les rayons doublaient d'un coup à pleine opacité —
   * exactement le pop que l'arbitrage n°17 prétendait ne pas avoir.
   *
   * Avec 12, l'identité travaille dans l'autre sens : `espace / 2 ∈ (12, 24]`
   * balaie tout le fondu, vaut 1 juste avant le franchissement (espace = 48) et
   * repart de 0 juste après (espace = 24). L'ensemble des rayons ET leurs alphas
   * sont alors identiques de part et d'autre — la continuité annoncée, cette
   * fois vraie.
   */
  const alphaFin =
    espace / 2 <= PF_FONDU_MIN
      ? 0
      : Math.min(1, (espace / 2 - PF_FONDU_MIN) / (PF_ESPACE_MIN - PF_FONDU_MIN))

  // POINT À L'INFINI : les rayons sont des parallèles, et on le dit au lieu de
  // le subir. Direction = celle du point vers le centre de la vue.
  if (dRef > PF_INFINI) {
    guidesStats.pfRegime = 'parallele'
    const ang = Math.atan2(h / 2 - py, w / 2 - px)
    couleurCourante = Number.parseInt(etat.couleur.slice(1), 16)
    alphaCourant = etat.opacite
    return familleLignes(w / 2, h / 2, ang, Math.max(PF_ESPACE_MIN, espace), w, h)
  }

  guidesStats.pfRegime = 'faisceau'
  // `arcRestreint` : le point est HORS du viewport, donc l éventail se limite à
  // un arc. Faux = il est DEDANS, et on fait le tour complet (le dernier rayon
  // s arrête juste avant 2π pour ne pas doubler celui de 0).
  const arcRestreint = arcViewport(px, py, w, h)
  const a0 = arcRestreint ? arcPF[0]! : 0
  const a1 = arcRestreint ? arcPF[1]! : 2 * Math.PI - pas / 2
  let n = 0
  // La couleur est HISSÉE : la reparser à chaque rayon, c'est un `slice` et un
  // `parseInt` par ligne dessinée, pour une valeur constante sur tout l'appel.
  const couleur = Number.parseInt(etat.couleur.slice(1), 16)
  const trace = (unPas: number, alpha: number, impairsSeuls: boolean): void => {
    /**
     * SEUIL DE VISIBILITÉ, sur l'alpha PEINT (opacité du guide comprise).
     *
     * Ce qu'il coupe est borné par UN niveau sur 255 — 0,39 %, le plus petit
     * écart que le tampon 8 bits sache représenter. Ce n'est donc pas
     * « invisible par définition » : avec l'arrondi au plus proche, la stricte
     * invisibilité commencerait à 0,5/255, et descendre là paierait deux fois
     * plus de rayons pour au mieux un niveau de gris. Le choix est fait, son
     * résidu est nommé.
     *
     * Ce qu'il évite, lui, n'est pas borné : au franchissement de `k` le niveau
     * fin repart à alpha 0,0017 et DOUBLAIT le nombre de rayons émis (84 → 164)
     * pour une image identique. Avec ce seuil, le compte est continu (84 → 82).
     */
    if (alpha < 1 / 255) return
    const j0 = Math.ceil(a0 / unPas)
    const j1 = Math.floor(a1 / unPas)
    let m = 0
    for (let j = j0; j <= j1; j++) {
      // Les rayons du niveau fin qui coïncident avec le niveau principal sont
      // sautés : les tracer deux fois les rendrait plus sombres que les autres.
      if (impairsSeuls && j % 2 === 0) continue
      const ang = j * unPas
      if (!clipViewport(px, py, Math.cos(ang), Math.sin(ang), w, h)) continue
      gfx.moveTo(segClip[0]!, segClip[1]!).lineTo(segClip[2]!, segClip[3]!)
      m++
    }
    // UN SEUL `stroke()` par niveau : alpha et couleur y sont constants, et le
    // lot est le motif que `familleLignes` a mesuré 165 lignes plus haut (2× en
    // médiane, 4× au pire). Le rendu du lot est vérifié au banc et pas supposé —
    // des rayons CONCOURANTS refermeraient des secteurs s'il remplissait.
    if (m > 0) gfx.stroke({ color: couleur, width: etat.epaisseur, alpha })
    n += m
  }
  trace(pas / 2, etat.opacite * alphaFin, true)
  trace(pas, etat.opacite, false)
  return n
}

/** LA LIGNE D'HORIZON. Un point : l'horizontale qui le porte (le point de fuite
 * d'une perspective à 1 point EST sur l'horizon). Deux ou trois : la droite des
 * DEUX PREMIERS — le troisième est le point vertical, il vit hors de l'horizon
 * et c'est ce qui fait la perspective à 3 points. */
function horizon(cam: Camera, w: number, h: number): boolean {
  if (etat.pf.length === 0) return false
  const x0 = cam.worldToScreenX(etat.pf[0]!.x, etat.pf[0]!.y)
  const y0 = cam.worldToScreenY(etat.pf[0]!.x, etat.pf[0]!.y)
  let ang: number
  if (etat.pf.length === 1) {
    ang = etat.angle + cam.angle
  } else {
    const x1 = cam.worldToScreenX(etat.pf[1]!.x, etat.pf[1]!.y)
    const y1 = cam.worldToScreenY(etat.pf[1]!.x, etat.pf[1]!.y)
    ang = Math.atan2(y1 - y0, x1 - x0)
  }
  if (!clipViewport(x0, y0, Math.cos(ang), Math.sin(ang), w, h)) return false
  gfx
    .moveTo(segClip[0]!, segClip[1]!)
    .lineTo(segClip[2]!, segClip[3]!)
    // L'horizon est la STRUCTURE de la scène, pas un rayon parmi d'autres : il
    // se lit plus franc (épaisseur ×1,6) pour qu'on le distingue du faisceau.
    .stroke({ color: Number.parseInt(etat.couleur.slice(1), 16), width: etat.epaisseur * 1.6, alpha: etat.opacite })
  return true
}

// ─────────────────────────────── l'overlay ───────────────────────────────────

/**
 * Mémo d'invariance (leçon n°51) : ce que `gfx` contient DÉJÀ. La clef porte
 * TOUTES les grandeurs dont le tracé dépend — l'état du guide, l'ouverture du
 * panneau (elle décide des nœuds) et le repère écran. Un garde d'égalité se pose
 * sur TOUS les membres de la grandeur (leçon n°85), et la liste se lit sur le
 * type, jamais dans ce commentaire.
 */
let memo: {
  mode: GuideMode
  sym: SymetrieKind
  /** Le toggle est dans la clef parce qu il change les NŒUDS et rien d autre au
   * trace ; l oublier figerait un panneau juste et un overlay périmé (n°51). */
  rotational: boolean
  /** Les points de fuite entrent dans la clef par leur EMPREINTE : déplacer un
   * point doit redessiner, et le tableau étant muté en place, son identité ne
   * dirait rien. */
  pf: string
  pfSel: number
  /** Le PAS entre dans la clef : sans lui, changer la taille de grille ne
   * redessinerait rien tant que la camera ne bouge pas (leçon n°51). */
  pas: number
  x: number
  y: number
  /** Le nœud de l'ancre (A74) : la même paire `x/y` désigne un autre lieu. */
  nd: number
  angle: number
  couleur: string
  opacite: number
  epaisseur: number
  noeuds: boolean
  /** La pose LOCALE de la caméra et son nœud (A74, n°179) : à ×10²⁰ un pan ne
   * change pas un bit de la pose composée, l'axe restait collé à l'écran pendant
   * que l'encre glissait. À la racine, les mêmes nombres qu'avant, au bit. */
  cx: number
  cy: number
  zoom: number
  node: number
  cangle: number
  vw: number
  vh: number
} | null = null

/**
 * Empreinte des points de fuite pour le mémo : leur nombre et leurs coordonnées.
 * Une chaîne plutôt qu'une comparaison membre à membre — le tableau est MUTÉ EN
 * PLACE par le glissement d'un nœud, donc son identité ne dit rien (leçon n°51 :
 * un mémo doit connaître tout ce dont son sujet dépend).
 */
function empreintePF(): string {
  if (etat.pf.length === 0) return ''
  let out = ''
  for (const q of etat.pf) out += `${q.x},${q.y};`
  return out
}

/** Combien de fois la géométrie de l'overlay a été RECONSTRUITE, et ce que la
 * dernière a coûté — l'instrument qui répond à « le mémo tient-il ? », sur le
 * modèle de `frontiereStats` (T8/T9 de la vague 6). */
export const guidesStats = {
  rebuilds: 0,
  dernierMs: 0,
  pireMs: 0,
  lignes: 0,
  /** Régime du DERNIER faisceau tracé : 'faisceau' (rayons convergents) ou
   * 'parallele' (point à l'infini). Vide hors perspective. */
  pfRegime: '',
}

/**
 * Trace l'axe pour la frame courante. Appelée à CHAQUE frame par le ticker (le
 * motif de `drawSelectionLasso`) : elle sort sur une comparaison au repos, et en
 * une comparaison de plus quand aucun guide n'existe.
 */
export function dessinerGuides(cam: Camera): void {
  if (etat.mode === 'aucun') {
    /**
     * L'EFFACEMENT SE DÉCIDE SUR `gfxPorteUnTrace`, JAMAIS SUR `memo`.
     *
     * Ce test lisait `memo !== null`, et il ne pouvait pas marcher : la seule
     * porte d'écriture du mode (`setModeGuide`) fait `memo = null` — pour
     * invalider le cache — AVANT d'appeler `repeindre()`. La frame suivante
     * trouvait donc `mode === 'aucun'` ET `memo === null`, sortait sans rien
     * effacer, et l'axe restait peint jusqu'au rechargement de la page. Le
     * bouton s'éteignait, le modèle disait « aucun », l'écran disait « actif ».
     *
     * La faute de fond n'est pas le test, c'est que `memo` portait DEUX rôles :
     * « le tracé précédent est encore valable » et « il y a quelque chose à
     * l'écran ». Les invalider ensemble était juste pour le premier et fatal
     * pour le second. Un drapeau par fait, et le sibling sain (`oublierGuides`,
     * qui fait bien `memo = null` ET `gfx.clear()`) devient la règle générale.
     *
     * Pire que « cassé » : cette branche était MORTE. `memo` n'est assigné qu'en
     * fin de reconstruction, donc jamais quand le mode vaut `'aucun'` ; et les
     * TROIS seuls écrivains du mode (`setModeGuide`, `chargerGuides`,
     * `oublierGuides`) le nullifient tous. La condition `memo !== null &&
     * mode === 'aucun'` était inatteignable : l'effacement n'a jamais tourné
     * une seule fois depuis la 8.1.
     */
    if (gfxPorteUnTrace) {
      gfx.clear()
      gfxPorteUnTrace = false
      // Les DEUX statistiques du tracé retombent ensemble. `pfRegime` seul
      // survivrait à l'extinction d'un guide de perspective et ferait mentir la
      // sonde sur la même frame — « lignes: 0 » et « pfRegime: 'faisceau' »,
      // deux phrases contradictoires, contre le contrat écrit du champ lui-même
      // (« Vide hors perspective »). Avant le diff les deux étaient périmées
      // ENSEMBLE : faux, mais cohérent. N'en rafraîchir qu'une serait un progrès
      // qui fabrique une sonde qui se contredit (classe n°46).
      guidesStats.lignes = 0
      guidesStats.pfRegime = ''
      memo = null
    }
    // Un guide éteint n'est hors de portée de rien (A74) : l'observation
    // retombe avec lui, la prochaine reconstruction la refera — et l'épisode
    // de refus avec elle (A74c).
    if (horsDePortee !== '') {
      horsDePortee = ''
      refusDit = false
    }
    return
  }
  // La pose LOCALE de la caméra (A74, n°179) : à son propre nœud, `poserVue`
  // recopie trois champs, sans parcours ni allocation — le motif du texte.
  cam.poserVue(cam.node)
  const camX = cam.vueX
  const camY = cam.vueY
  const camZ = cam.vueZoom
  const m = memo
  if (
    m !== null &&
    m.mode === etat.mode &&
    m.sym === etat.sym &&
    m.rotational === etat.rotational &&
    m.pas === etat.pas &&
    m.pf === empreintePF() &&
    m.pfSel === pfSelection &&
    m.x === etat.x &&
    m.y === etat.y &&
    m.nd === etat.nd &&
    m.angle === etat.angle &&
    m.couleur === etat.couleur &&
    m.opacite === etat.opacite &&
    m.epaisseur === etat.epaisseur &&
    m.noeuds === panneauOuvert &&
    m.cx === camX &&
    m.cy === camY &&
    m.zoom === camZ &&
    m.node === cam.node &&
    m.cangle === cam.angle &&
    m.vw === cam.viewW &&
    m.vh === cam.viewH
  ) {
    return
  }
  const t0 = performance.now()
  gfx.clear()
  guidesStats.lignes = 0
  guidesStats.pfRegime = ''
  const couleur = Number.parseInt(etat.couleur.slice(1), 16)
  /**
   * L'ANCRE HORS DE PORTÉE (A74) : rien n'est tracé de ce qui en part — l'axe,
   * la grille, les nœuds de l'éditeur — et ÇA SE DIT : un toast au passage, la
   * note du panneau tant que ça dure (règle UX de Reda : jamais d'état sans
   * indicateur). La perspective n'en part pas (ses faisceaux partent des points
   * de fuite) : elle se trace toujours, et ne dessine jamais les nœuds de
   * l'ancre (voir `panneauOuvert` plus bas, A74c N-f).
   */
  const joignable = centreEcran(cam)
  const hors: Hors = joignable || etat.mode === 'perspective' ? '' : pourquoiHors
  if (hors !== horsDePortee) {
    horsDePortee = hors
    // Une autre observation, un autre épisode : le refus des répliques sera
    // redit au prochain relâché (A74c, `refusADire`).
    refusDit = false
    // Le toast et le panneau sont du DOM : REPORTÉS hors du ticker (garde v3,
    // C2 — le motif du plafond d'évaluations du trait doux).
    setTimeout(() => signalerHors(hors), 0)
  }
  // NaN hors de portée : les gardes du tracé (A53 — `clipViewport`,
  // `familleLignes`, `grillePoints`, `pointTracable`) n'en tracent rien.
  const sx = joignable ? centreX : NaN
  const sy = joignable ? centreY : NaN
  const dirs = directionsAxes()
  if (etat.mode === 'symetrie') {
    // UNE ligne par direction : 1 en V/H, 2 en quadrant, 4 en radial — c'est le
    // faisceau qui découpe le plan en autant de secteurs qu'il y a de copies. En
    // ROTATIONNEL les mêmes lignes restent affichées : elles ne sont plus des
    // miroirs, mais elles disent toujours où sont les secteurs et où est le
    // centre, et Procreate les garde aussi.
    for (const dir of dirs) {
      const ang = dir + cam.angle
      if (!clipViewport(sx, sy, Math.cos(ang), Math.sin(ang), cam.viewW, cam.viewH)) continue
      gfx.moveTo(segClip[0]!, segClip[1]!).lineTo(segClip[2]!, segClip[3]!)
      guidesStats.lignes++
    }
    if (guidesStats.lignes > 0) {
      gfx.stroke({ color: couleur, width: etat.epaisseur, alpha: etat.opacite })
    }
  } else if (etat.mode === 'perspective') {
    // PERSPECTIVE (8.4) : un faisceau par point de fuite, plus l'horizon. Aucun
    // point posé = aucune ligne, et le panneau le DIT (un mode qui ne montre
    // rien sans expliquer pourquoi est un bouton mort, leçon n°64).
    for (const q of etat.pf) {
      guidesStats.lignes += faisceau(
        cam.worldToScreenX(q.x, q.y),
        cam.worldToScreenY(q.x, q.y),
        cam.viewW,
        cam.viewH,
      )
    }
    if (horizon(cam, cam.viewW, cam.viewH)) guidesStats.lignes++
    if (panneauOuvert) {
      // Les NŒUDS des points de fuite : bleus comme tout ce qui se déplace (la
      // grammaire 3E), le sélectionné cerclé plus large.
      for (let i = 0; i < etat.pf.length; i++) {
        const qx = cam.worldToScreenX(etat.pf[i]!.x, etat.pf[i]!.y)
        const qy = cam.worldToScreenY(etat.pf[i]!.x, etat.pf[i]!.y)
        // Écrit « dedans ou rien » (A53) : un point NaN (projection au-delà de
        // 10³⁰⁸) rate les quatre comparaisons de sortie et se traçait.
        if (!(qx >= -40 && qy >= -40 && qx <= cam.viewW + 40 && qy <= cam.viewH + 40)) continue
        gfx
          .circle(qx, qy, i === pfSelection ? 8 : 6)
          .fill({ color: ACCENT_GPU })
          .stroke({ color: 0xffffff, width: i === pfSelection ? 2.5 : 1.5 })
      }
    }
  } else {
    /**
     * GRILLES (8.3). Toutes les lignes d'un même niveau entrent dans UN SEUL
     * `stroke()` : une grille pleine vue en compte des centaines, et un appel
     * par ligne ferait des centaines de lots de dessin là où deux suffisent.
     * C'est la leçon n°72 (un chemin Canvas2D se construit par LOTS) appliquée
     * au `Graphics` de Pixi.
     */
    const d = decade(etat.pas, cam.zoom)
    if (etat.mode === 'points') {
      for (const dir of dirs) {
        // Une seule passe : les points sont aux intersections, la seconde
        // famille ne servirait qu'à les recompter.
        guidesStats.lignes += grillePoints(sx, sy, dir + cam.angle, d.pasEcran, cam.viewW, cam.viewH)
        break
      }
      if (guidesStats.lignes > 0) gfx.fill({ color: couleur, alpha: etat.opacite })
    } else {
      // La SUBDIVISION d'abord, donc DESSOUS : les lignes principales doivent
      // rester lisibles par-dessus le fin, jamais l'inverse.
      couleurCourante = couleur
      if (d.alphaSub > 0) {
        alphaCourant = etat.opacite * d.alphaSub * 0.6
        for (const dir of dirs) {
          guidesStats.lignes += familleLignes(sx, sy, dir + cam.angle, d.pasEcran / 10, cam.viewW, cam.viewH)
        }
      }
      alphaCourant = etat.opacite
      for (const dir of dirs) {
        guidesStats.lignes += familleLignes(sx, sy, dir + cam.angle, d.pasEcran, cam.viewW, cam.viewH)
      }
    }
  }
  if (panneauOuvert && etat.mode !== 'perspective') {
    // LA GRAMMAIRE 3E, à la lettre : nœud BLEU = position, nœud VERT = rotation.
    // Ils n'existent que l'éditeur OUVERT — c'est ce qui garantit qu'un guide
    // allumé ne peut RIEN intercepter du geste de dessin (cf. `guidesSaisir`).
    // JAMAIS EN PERSPECTIVE (A74c, N-f) : un tap y pose un point de fuite
    // (`guidesSaisir` sort avant les nœuds), ils y étaient donc dessinés mais
    // insaisissables — et le handbook n'y connaît que les nœuds BLEUS des points
    // de fuite, déjà tracés plus haut.
    const ang0 = (dirs[0] ?? angleAxe()) + cam.angle
    const bx = sx + Math.cos(ang0) * BRAS
    const by = sy + Math.sin(ang0) * BRAS
    // Sous la garde du tracé (A53) : un centre hors de toute vue ne se trace pas.
    if (pointTracable(bx, by)) gfx.circle(bx, by, 6).fill({ color: XROT_VERT }).stroke({ color: 0xffffff, width: 1.5 })
    if (pointTracable(sx, sy)) gfx.circle(sx, sy, 6).fill({ color: ACCENT_GPU }).stroke({ color: 0xffffff, width: 1.5 })
  }
  guidesStats.rebuilds++
  guidesStats.dernierMs = +(performance.now() - t0).toFixed(3)
  if (guidesStats.dernierMs > guidesStats.pireMs) guidesStats.pireMs = guidesStats.dernierMs
  // Un tracé vient d'être posé : `gfx` porte quelque chose, et la branche
  // d'extinction devra l'effacer même si le mémo, lui, a été invalidé entre-temps.
  gfxPorteUnTrace = true
  memo = {
    mode: etat.mode,
    sym: etat.sym,
    rotational: etat.rotational,
    pas: etat.pas,
    pf: empreintePF(),
    pfSel: pfSelection,
    x: etat.x,
    y: etat.y,
    nd: etat.nd,
    angle: etat.angle,
    couleur: etat.couleur,
    opacite: etat.opacite,
    epaisseur: etat.epaisseur,
    noeuds: panneauOuvert,
    cx: camX,
    cy: camY,
    zoom: camZ,
    node: cam.node,
    cangle: cam.angle,
    vw: cam.viewW,
    vh: cam.viewH,
  }
}

/** Le libellé du BOUTON de chaque mode, tel que le panneau l'écrit
 * (`index.html`) : la sortie douce se nomme par ce que l'œil cherche (A74c). */
const BOUTON_MODE: Record<GuideMode, string> = {
  aucun: 'Aucun',
  symetrie: 'Symétrie',
  // L'écran d'édition (étude UI 4 § 4.1) : « Grille 2D » au contrôle segmenté,
  // « Points » dans ses Options (le motif) — les deux rechoisissent le guide.
  grille: 'Grille 2D',
  iso: 'Isométrique',
  points: 'Points',
  perspective: 'Perspective',
}

/**
 * L'indicateur d'une ancre hors de portée (A74) — le toast au passage, la note
 * du panneau —, reporté par `dessinerGuides` hors du ticker (garde v3, C2). La
 * DERNIÈRE observation gagne : un report rattrapé par une autre bascule (ou
 * par l'extinction, ou par un autre document) avant de partir se tait.
 *
 * Sans hystérésis, et c'est mesuré à la géométrie : chaque frontière est un
 * mouvement de caméra, jamais un tremblé — une bascule d'étage (la bande de la
 * caméra), 2³² unités de pan dans un nœud (au moins 2²⁸ px), ou 2⁵³ px.
 */
function signalerHors(h: Hors): void {
  if (h !== horsDePortee) return
  // La sortie DOUCE d'abord (A74c) : rechoisir le guide le ramène ici en
  // gardant son style (`setModeGuide`) ; « Réinitialiser » remet aussi l'usine.
  const nom = BOUTON_MODE[etat.mode]
  if (h === 'ailleurs') {
    hote?.toast(`Guide hors de portée ici (centre posé ailleurs dans le zoom) — rechoisissez « ${nom} » dans Guides pour le ramener, style gardé`)
  } else if (h === 'loin') {
    hote?.toast(`Guide hors de portée ici (centre trop loin) — rechoisissez « ${nom} » dans Guides pour le ramener, style gardé`)
  }
  majPanneau()
}


/**
 * L'ancre à l'ÉCRAN, depuis le nœud de la caméra (A74) — `ancreDans`, puis la
 * projection du nœud de la caméra (`noeudVersEcran`, chemin neutre : trois
 * recopies). À la racine, la même expression que `worldToScreenX/Y`, opérande
 * pour opérande : le même bit. Écrite dans `centreX/centreY` ; `false` = hors
 * de portée, et `pourquoiHors` dit pourquoi. Sans allocation.
 *
 * TROP LOIN = HORS DE PORTÉE AUSSI (garde d'A74) : une ancre JOIGNABLE mais
 * lointaine — symétrie allumée à la racine, puis plongée de trois étages
 * ailleurs que sur l'axe — tombe à ~2¹⁰⁵ unités du nœud. Ses répliques y
 * étaient POSÉES et PERSISTÉES, invisibles, et l'index spatial du nœud
 * agrandissait sa racine jusqu'à elles (tous les traits ordinaires dans une
 * seule feuille, à chaque rechargement) ; les matrices vives recevaient des
 * translations de 10³⁰⁰ px. La borne est en px ÉCRAN, la même pour le vif et le
 * posé puisque les deux passent ici : au-delà de 2⁵³ px, l'arithmétique d'écran
 * en f64 ne tient même plus le pixel entier.
 *
 * ET, POUR LA SYMÉTRIE SEULE, UNE BORNE DE TERRITOIRE DANS UN NŒUD (garde v2,
 * B1) — les px ne bornent pas les unités : juste après une descente le zoom
 * local vaut [1, 2), et une ancre racine à D unités de l'origine du nœud y vaut
 * D·2³² unités pour seulement D·2³²·1,5 px — « joignable » partout dans un
 * document ordinaire, avec des répliques à ~2⁵³ unités et l'index du nœud
 * grandi à jamais. Dans un nœud, l'ancre d'une symétrie doit donc rester à
 * moins d'UNE unité du parent (2ᴱ unités du nœud) de la caméra : au-delà, aller
 * voir ses copies ferait adopter un AUTRE nœud, et elles ne seraient visibles
 * de nulle part où le leur est actif. Mesurée depuis la CAMÉRA et non depuis
 * l'origine du nœud : une ancre posée là où l'on regarde n'est jamais refusée,
 * même après un très long pan dans le nœud. La racine garde la seule borne en
 * px : tout son espace est navigable.
 *
 * Les GRILLES (grille, isométrique, points) n'ont pas cette borne (garde v3,
 * B1′) : elles ne posent rien, et elles se RÉPÈTENT — une grille allumée à ×1
 * se voit partout à ×10¹⁰, son centre à 2⁴⁰ unités du nœud. Leur précision
 * est tenue par la seule borne en px (une phase juste à ~2 px près à 2⁵³ px).
 *
 * ⚠️ REFUS CONNU, GARDÉ EXPRÈS (garde v3, N3) : la borne se mesure depuis le
 * POINT d'ancre. Une plongée SUR la droite miroir loin de ce point (le nez d'un
 * visage retouché en profondeur, sur un axe V ancré au centre du visage) est
 * refusée — ni axe ni copie — alors que la droite traverse la vue. Une borne
 * par isométrie sur l'image de la caméra le lèverait, au prix de jeux de copies
 * partiels en quadrant et en radial : question de goût pour Reda, non tranchée.
 * Le banc le tient en rouge connu (`banc:symetrie-profonde`, décor « axe »).
 */
const ANCRE_ECRAN_MAX = 2 ** 53
const ANCRE_NOEUD_MAX = 2 ** ETAGE_E

function centreEcran(cam: Camera): boolean {
  const a = ancreDans(cam, cam.node)
  if (a === null) return false // `ancreDans` a posé sa raison
  if (!cam.noeudVersEcran(a[0]!, a[1]!, cam.node)) {
    pourquoiHors = 'ailleurs'
    return false
  }
  // `noeudVersEcran(…, cam.node)` vient de poser la vue de la caméra dans son
  // propre nœud : `vueX/vueY` sont sa pose LOCALE (trois recopies).
  if (etat.mode === 'symetrie' && cam.node !== 0 && !(Math.abs(a[0]! - cam.vueX) <= ANCRE_NOEUD_MAX && Math.abs(a[1]! - cam.vueY) <= ANCRE_NOEUD_MAX)) {
    pourquoiHors = 'loin'
    return false
  }
  centreX = cam.ecrX
  centreY = cam.ecrY
  // « Dedans ou rien » : un NaN rate les deux comparaisons et tombe dehors.
  if (!(Math.abs(centreX) <= ANCRE_ECRAN_MAX && Math.abs(centreY) <= ANCRE_ECRAN_MAX)) {
    pourquoiHors = 'loin'
    return false
  }
  return true
}

/**
 * La droite `(sx, sy) + t·(ux, uy)` coupée par le rectangle de l'écran
 * (Liang-Barsky). Une droite est INFINIE : la tracer par un segment « très long »
 * marcherait à zoom 1 et donnerait des coordonnées absurdes au zoom profond —
 * le coût de l'overlay doit rester borné par la taille de l'écran, jamais par le
 * zoom (décision B).
 */
/**
 * Le segment RENDU par `clipViewport` — tampon PARTAGÉ, réécrit à chaque appel,
 * consommé immédiatement par l'appelant (un `moveTo`/`lineTo`) avant l'appel
 * suivant. Même discipline que le pool d'isométries : en régime, la fonction
 * n'alloue rien.
 *
 * Ce n'était pas un détail de style. Écrite avec deux tableaux locaux et un
 * 4-uplet de retour, elle allouait TROIS tableaux par ligne — soit, une grille
 * isométrique pleine vue pendant un pan à 120 fps, de l'ordre de 79 000 tableaux
 * par seconde. La promesse « zéro allocation en régime » du socle ne valait
 * alors que caméra immobile, c'est-à-dire précisément quand le mémo évite déjà
 * tout le travail.
 */
const segClip = [0, 0, 0, 0]

function clipViewport(sx: number, sy: number, ux: number, uy: number, w: number, h: number): boolean {
  // LA GARDE DU TRACÉ (A53) : une origine non finie rendait des extrémités NaN
  // (les bornes infinies y restaient telles quelles), passées au Graphics.
  if (!Number.isFinite(sx) || !Number.isFinite(sy)) return false
  let t0 = -Infinity
  let t1 = Infinity
  for (let i = 0; i < 4; i++) {
    // Les quatre bords du rectangle, sans tableau : `p` est la composante de la
    // direction selon la normale sortante du bord, `q` la distance de l'origine
    // du paramétrage à ce bord.
    const p = i === 0 ? -ux : i === 1 ? ux : i === 2 ? -uy : uy
    const q = i === 0 ? sx : i === 1 ? w - sx : i === 2 ? sy : h - sy
    if (p === 0) {
      // Parallèle à ce bord : hors du rectangle, il n'y a rien à tracer.
      if (q < 0) return false
      continue
    }
    const r = q / p
    if (p < 0) {
      if (r > t1) return false
      if (r > t0) t0 = r
    } else {
      if (r < t0) return false
      if (r < t1) t1 = r
    }
  }
  if (!(t1 > t0)) return false
  // Ramenées DANS la fenêtre élargie de la marge du tracé : depuis une origine à
  // 10²⁰ px, `sx + ux · t` hérite de son arrondi (~10⁴ px, 10²⁸⁴ à 10³⁰⁰). Une
  // extrémité ordinaire est sur un bord à 10⁻¹² près, bien en deçà de la marge :
  // elle ne bouge pas d'un bit.
  segClip[0] = dansLaMarge(sx + ux * t0, w)
  segClip[1] = dansLaMarge(sy + uy * t0, h)
  segClip[2] = dansLaMarge(sx + ux * t1, w)
  segClip[3] = dansLaMarge(sy + uy * t1, h)
  return true
}

/** `v` ramené dans `[−TRACE_MARGE_PX, n + TRACE_MARGE_PX]`. */
function dansLaMarge(v: number, n: number): number {
  return v < -TRACE_MARGE_PX ? -TRACE_MARGE_PX : v > n + TRACE_MARGE_PX ? n + TRACE_MARGE_PX : v
}

/** Plafond DUR de lignes par famille (×16 pour les points d'une grille) — jamais
 * atteint dans le domaine, c'est la borne de la garde du tracé (A53). */
const GUIDES_TRAITS_MAX = 4096
/** Au-delà, un indice de ligne n'est plus un entier exact en f64 (2⁵², une
 * marge sous 2⁵³) : `j++` peut ne rien changer. */
const INDICE_EXACT = 2 ** 52

// ─────────────────────── LE DRAWING ASSIST (8.5) ─────────────────────────────

/**
 * LA SEULE CHOSE DE CETTE VAGUE QUI TOUCHE LE CHEMIN POINTEUR→PIXEL.
 *
 * ──────────────────────── OÙ, ET POURQUOI LÀ (décision C) ───────────────────
 *
 * Le plan a tranché la place exacte du snap dans la chaîne d'ingestion, et ce
 * n'est pas un goût — trois leçons la dictent :
 *
 *   stabiliserPoint()  →  [ SNAP ]  →  avancerPrediction()  →  canalLargeur()
 *
 * APRÈS la stabilisation : un snap nourri du signal brut se battrait contre
 * l'anti-tremblement, chacun corrigeant l'autre sur une référence différente
 * (leçon n°77). AVANT la prédiction : elle extrapole le chemin que le ruban SUIT
 * réellement ; nourrie d'avant-snap, elle partirait de côté à chaque frame
 * (même leçon, second volet). AVANT `canalLargeur` : la vitesse de la dynamique
 * se lit sur la position que le trait OCCUPE, et c'est la projetée qui est vraie.
 *
 * ─────────────────── CE QUI SNAPPE, ET CE QUI NE SNAPPE PAS ─────────────────
 *
 * Le handbook range deux choses sous le même mot : « projeter sur la géométrie
 * du guide (grille/iso/perspective) OU générer les répliques (symétrie) ». La
 * symétrie n'est donc pas snappée — elle est RÉPLIQUÉE, ce que la 8.1 fait déjà
 * et sans condition. `assistContraint()` ne rend vrai que pour les guides qui
 * ont une géométrie à suivre. La divergence de portée qui reste (chez Procreate
 * la réplication elle-même est conditionnée au calque assisté) est un arbitrage
 * écrit au dossier, pas un oubli.
 *
 * ─────────────────────────── LE VERROU D'AXE ────────────────────────────────
 *
 * La direction est choisie UNE FOIS, quand le tracé a dépassé `ASSIST_VERROU`
 * px écran depuis le posé, puis tenue jusqu'au lâcher. Sans ce verrou, un tracé
 * qui hésite près de la bissectrice de deux familles saute de l'une à l'autre —
 * un zigzag que la main ne peut ni prévoir ni corriger. Avant le verrou, les
 * points passent INCHANGÉS : c'est le geste qui désigne sa règle, il faut donc
 * le laisser parler.
 *
 * La règle est posée par le POSÉ, pas par la ligne de guide la plus proche : on
 * dessine là où on a commencé, dans la direction du guide. Snapper aussi sur la
 * ligne la plus proche téléporterait le premier pixel du trait (arbitrage n°23).
 */
export const ASSIST_VERROU = 8

/** Le mode courant a-t-il une géométrie à suivre ? La symétrie n'en a pas : elle
 * réplique. Une comparaison, lue au posé et jamais par point. */
export function assistContraint(): boolean {
  if (etat.mode === 'perspective') return etat.pf.length > 0
  return estGrille()
}

/** Directions CANDIDATES en espace écran, pool réutilisé. Pour une grille, les
 * familles ; pour la perspective, la droite qui joint chaque point de fuite au
 * POSÉ (c'est la fuyante qui passe par là où la main a commencé). */
const assistDirs: number[] = []
let assistX0 = 0
let assistY0 = 0
/** Droite verrouillée, en écran : origine (le posé) et direction unitaire. */
let assistUx = 0
let assistUy = 0
let assistVerrouille = false
let assistArmeGeste = false
/** Sortie de `assistPoint`, tampon partagé — consommé immédiatement par
 * `ingerer`, qui en fait deux scalaires. Zéro allocation par événement. */
const assistOut = [0, 0]

/**
 * Ouvre un geste assisté. Appelée au POSÉ, une fois, jamais par point : elle fige
 * les directions candidates dans le repère ÉCRAN du geste — légitime parce que
 * la caméra ne bouge pas pendant un tracé (le ticker la gèle).
 */
export function assistDebut(sx: number, sy: number, cam: Camera): void {
  assistX0 = sx
  assistY0 = sy
  assistVerrouille = false
  assistArmeGeste = true
  assistDirs.length = 0
  if (etat.mode === 'perspective') {
    for (const q of etat.pf) {
      assistDirs.push(
        Math.atan2(sy - cam.worldToScreenY(q.x, q.y), sx - cam.worldToScreenX(q.x, q.y)),
      )
    }
    return
  }
  for (const d of famillesDuMode()) assistDirs.push(etat.angle + d + cam.angle)
}

/**
 * Contraint UN point. Appelée depuis `ingerer`, donc jusqu'à ~240 fois par
 * seconde : pas d'allocation, pas de tableau, et pas de trigonométrie du tout en
 * régime. Avant le verrou, une comparaison de CARRÉS — pas de racine carrée ;
 * après, deux produits scalaires. La trigonométrie ne se paie qu'une fois, à
 * l'instant précis du verrouillage.
 */
export function assistPoint(sx: number, sy: number): number[] {
  if (!assistVerrouille) {
    const dx = sx - assistX0
    const dy = sy - assistY0
    if (dx * dx + dy * dy < ASSIST_VERROU * ASSIST_VERROU || assistDirs.length === 0) {
      // Avant le verrou, le geste passe INCHANGÉ : c'est lui qui choisit.
      assistOut[0] = sx
      assistOut[1] = sy
      return assistOut
    }
    // La famille la plus alignée sur le geste, modulo π : une droite n'a pas de
    // sens, et un trait tiré vers la gauche doit choisir la même règle qu'un
    // trait tiré vers la droite.
    const ang = Math.atan2(dy, dx)
    let best = 0
    let bestEcart = Infinity
    for (let i = 0; i < assistDirs.length; i++) {
      /**
       * LA VALEUR ABSOLUE VIENT AVANT LE MODULO, et ce n'est pas cosmétique.
       *
       * En JS, `%` garde le signe du DIVIDENDE. Écrit dans l'autre ordre, cet
       * écart devenait NÉGATIF dès que l'expression passait sous zéro — et un
       * négatif gagne toujours contre `bestEcart`. Concrètement : un geste vers
       * la GAUCHE EN MONTANT (`atan2` rend alors un angle négatif) faisait
       * choisir la verticale à un trait quasi horizontal. Mesuré par la garde
       * sur 1 440 000 couples : 20,3 % d'écarts négatifs, 12,5 % de familles
       * fausses en grille, 33,3 % en iso, jusqu'à 90° d'erreur.
       *
       * `Math.abs` d'abord : le reste est dans [0, π), et `π − e` ne peut plus
       * sortir de (0, π]. Le quadrant que mon banc n'atteignait pas est
       * désormais couvert par un geste dédié.
       */
      let e = Math.abs(ang - assistDirs[i]!) % Math.PI
      if (e > Math.PI / 2) e = Math.PI - e
      if (e < bestEcart) {
        bestEcart = e
        best = i
      }
    }
    assistUx = Math.cos(assistDirs[best]!)
    assistUy = Math.sin(assistDirs[best]!)
    assistVerrouille = true
  }
  // Projection DURE sur la droite verrouillée (la « règle invisible » du
  // handbook), et non une attraction molle : deux produits scalaires.
  const t = (sx - assistX0) * assistUx + (sy - assistY0) * assistUy
  assistOut[0] = assistX0 + assistUx * t
  assistOut[1] = assistY0 + assistUy * t
  return assistOut
}

/** Ferme le geste assisté. Appelée sur CHAQUE sortie du trait (lâcher, abandon),
 * comme tout état de geste (leçon n°49). */
export function assistFin(): void {
  assistVerrouille = false
  assistArmeGeste = false
  assistDirs.length = 0
}

/**
 * MÉMOIRE DU DERNIER GUIDE (handbook : « Drawing Assist réactive le dernier
 * guide utilisé et ses réglages »). Sans elle, activer l'assistance sur un
 * document dont le guide est éteint ne ferait RIEN, en silence.
 */
let dernierMode: GuideMode = 'aucun'

/** Rend vrai si un guide contraignant est (re)devenu actif. */
export function reactiverDernierGuide(centre?: CentreGuide): boolean {
  if (assistContraint()) return true
  if (dernierMode === 'aucun') return false
  setModeGuide(dernierMode, centre)
  return assistContraint()
}

// ──────────────────────── la saisie des nœuds (par geste) ────────────────────

/**
 * Le posé sur un NŒUD prend la main avant tout geste de canvas — appelée depuis
 * le `pointerdown` de la surface, et elle sort sur une comparaison de booléen
 * quand l'écran d'édition est fermé, c'est-à-dire pendant qu'on dessine.
 *
 * Rend VRAI si elle a pris le geste ; l'appelant renonce alors au sien.
 */
export function guidesSaisir(e: PointerEvent, cam: Camera): boolean {
  /**
   * LE BOUT GOMME DU STYLET N'Y FAIT RIEN (P0 n°4) tant que l'écran d'édition
   * est ouvert — ni nœud saisi, ni point de fuite, ni gomme : le comportement
   * d'avant la tranche. AVALÉ plutôt que rendu, y compris pendant le geste
   * d'une autre main (`geste !== null`). Écran fermé, rendu : il gomme.
   */
  if (estBoutGomme(e)) return panneauOuvert && etat.mode !== 'aucun'
  if (!panneauOuvert || etat.mode === 'aucun') return false
  /**
   * L'ÉCRAN EST UN MODE (étude UI 4 § 4.1) : tant qu'il est ouvert, un posé qui
   * ne prend ni nœud ni point de fuite est AVALÉ — pas d'encre, et l'écran reste
   * (il se refermait au premier geste hors nœud, comme un popover : avec un
   * « Annuler », ce serait un Terminé muet qui le rendrait impossible). Ses
   * sorties sont écrites dans son en-tête : Terminé ⏎, Annuler Échap. Un second
   * contact pendant le glissement d'un nœud est avalé de même.
   */
  if (geste !== null) return true
  /**
   * PERSPECTIVE (8.4) — la seule NOUVEAUTÉ de grammaire de la vague : **taper
   * pose un point de fuite**. C'est le geste du handbook (« taper n'importe où
   * sur l'écran = créer un point de fuite »), et comme il ne ressemble à aucun
   * autre geste du projet, le panneau l'annonce en toutes lettres.
   *
   * Il reste enfermé dans la même garantie que les nœuds : écran d'édition
   * OUVERT, sinon cette fonction est déjà sortie deux lignes plus haut. Un guide
   * de perspective simplement allumé ne peut donc pas voler un posé de pinceau.
   */
  if (etat.mode === 'perspective') {
    for (let i = 0; i < etat.pf.length; i++) {
      const qx = cam.worldToScreenX(etat.pf[i]!.x, etat.pf[i]!.y)
      const qy = cam.worldToScreenY(etat.pf[i]!.x, etat.pf[i]!.y)
      if (Math.hypot(e.clientX - qx, e.clientY - qy) <= PRISE) {
        pfSelection = i
        majPanneau()
        demarrerPF(e, i, cam)
        return true
      }
    }
    if (etat.pf.length >= PF_MAX) {
      // Un refus S'ANNONCE (règle UX de Reda) : sans ce mot, le troisième tap
      // sans effet passerait pour un bug de visée.
      hote?.toast(`Trois points de fuite au maximum — retirez-en un pour en poser un autre`)
      return true
    }
    const [wx, wy] = cam.screenToWorld(e.clientX, e.clientY)
    etat.pf.push({ x: wx, y: wy })
    pfSelection = etat.pf.length - 1
    memo = null
    hote?.repeindre()
    hote?.enregistrer()
    majPanneau()
    return true
  }
  // Hors de portée, l'overlay ne dessine pas les nœuds (A74) : rien à saisir —
  // et le posé est avalé comme tout posé hors nœud de l'écran (voir plus haut).
  if (!centreEcran(cam)) return true
  const sx = centreX
  const sy = centreY
  // La MÊME direction que celle où l'overlay pose le nœud (première entrée de
  // `directionsAxes`) : deux formules pour un seul point, ce serait un nœud qui
  // se saisit à côté de l'endroit où il se voit.
  const ang = (directionsAxes()[0] ?? angleAxe()) + cam.angle
  const bx = sx + Math.cos(ang) * BRAS
  const by = sy + Math.sin(ang) * BRAS
  const dPos = Math.hypot(e.clientX - sx, e.clientY - sy)
  const dRot = Math.hypot(e.clientX - bx, e.clientY - by)
  // Le nœud VERT gagne à égalité : il est le plus petit des deux cibles et le
  // plus facile à manquer (le bleu occupe le centre, on y retombe toujours).
  const quoi = dRot <= PRISE && dRot <= dPos ? 'rotation' : dPos <= PRISE ? 'position' : null
  if (quoi === null) return true
  demarrer(e, quoi, cam)
  return true
}

function demarrer(e: PointerEvent, quoi: 'position' | 'rotation', cam: Camera): void {
  const pid = e.pointerId
  /**
   * L'ANCRE ET LA POINTE DANS LE NŒUD DE LA CAMÉRA AU POSÉ (A74) : le
   * glissement compare l'une à l'autre, deux nœuds dans une soustraction
   * seraient la n°50. Le lieu de l'ancre est celui que l'écran montre
   * (`ancreDans`, le chemin du dessin) ; au même nœud — le cas de tous les
   * jours, la racine comprise —, ce sont `etat.x/y` recopiés, au bit.
   *
   * L'ÉTAT N'EST PAS RÉÉCRIT ICI : un simple tap sur un nœud, caméra dézoomée
   * au-dessus de l'ancre, lui ferait perdre sa précision profonde pour rien
   * (garde d'A74). L'ancre ne change de nœud qu'au premier DÉPLACEMENT réel
   * (nœud bleu) ; la rotation (nœud vert) ne touche jamais au lieu.
   */
  const anc = ancreDans(cam, cam.node)
  // Inatteignable : `guidesSaisir` vient de projeter l'ancre par le même chemin.
  if (anc === null) return
  const ancX = anc[0]!
  const ancY = anc[1]!
  const ndPrise = cam.node
  cam.ecranVersNoeud(e.clientX, e.clientY, ndPrise)
  const mx = cam.ptX
  const my = cam.ptY
  prise = {
    quoi,
    // Écart entre la prise et l'axe, en MONDE : sans lui, l'axe saute sous le
    // doigt au premier pixel de glissement.
    ax: ancX - mx,
    ay: ancY - my,
    base: etat.angle - Math.atan2(my - ancY, mx - ancX),
  }
  const bouger = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid || prise === null) return
    /**
     * LA CAMÉRA A CHANGÉ D'ÉTAGE EN PLEIN GLISSEMENT (molette, pincement — garde
     * v2, N-a) : remontée, la pointe n'a plus de lieu dans le nœud de la prise ;
     * descendue, elle en aurait un, mais composé de si loin qu'il perd ~2²³ px.
     * Le geste S'ARRÊTE, et le dit — jamais figé en silence, jamais appliqué
     * dans un autre nœud (même doctrine que les poignées de la boîte, B13).
     */
    if (cam.node !== ndPrise) {
      fin()
      hote?.toast('Glissement du guide arrêté : le zoom a changé d’étage — reprenez le nœud')
      return
    }
    cam.ecranVersNoeud(ev.clientX, ev.clientY, ndPrise)
    const wx = cam.ptX
    const wy = cam.ptY
    if (prise.quoi === 'position') {
      // Le lieu va être réécrit : il rejoint le nœud de la prise, et ce nœud
      // entre au fichier comme à l'allumage.
      if (etat.nd !== ndPrise) {
        etat.nd = ndPrise
        ancrerNoeud(ndPrise)
      }
      etat.x = wx + prise.ax
      etat.y = wy + prise.ay
    } else {
      // L'ancre RELUE à chaque mouvement (garde v2, C1) : un rebasage de la
      // racine en plein geste décale `etat.x/y` et la pointe ensemble — un lieu
      // figé au posé resterait dans l'ancien repère, et l'axe pivoterait d'un
      // coup. `ancreDans` n'alloue pas ; au nœud de l'ancre, deux recopies.
      const ra = ancreDans(cam, ndPrise)
      if (ra === null) return
      let a = prise.base + Math.atan2(wy - ra[1]!, wx - ra[0]!)
      // ⇧ = crans de 15°, la grammaire de rotation de la 3E.
      if (ev.shiftKey) a = Math.round(a / CRAN) * CRAN
      etat.angle = a
    }
    memo = null
    hote?.repeindre()
  }
  const fin = (): void => {
    window.removeEventListener('pointermove', bouger)
    window.removeEventListener('pointerup', relacher)
    window.removeEventListener('pointercancel', relacher)
    window.removeEventListener('blur', fin)
    if (prise !== null) {
      prise = null
      // ENREGISTRÉ AU LÂCHER, jamais par mouvement : la file débouncée
      // reprogramme son minuteur à chaque marque, et un glissement en poserait
      // cent par seconde pour un seul état final.
      hote?.enregistrer()
      majPanneau()
    }
    geste = null
  }
  const relacher = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid) return
    fin()
  }
  geste = { pid, fin }
  window.addEventListener('pointermove', bouger)
  window.addEventListener('pointerup', relacher)
  window.addEventListener('pointercancel', relacher)
  window.addEventListener('blur', fin)
}

/**
 * Glissement d'un POINT DE FUITE. Même motif par geste que le nœud d'axe —
 * écouteurs posés au posé, retirés à toutes les sorties, filtrés par `pointerId`
 * — et même règle d'enregistrement : au LÂCHER, jamais par mouvement.
 */
function demarrerPF(e: PointerEvent, index: number, cam: Camera): void {
  const pid = e.pointerId
  const [mx, my] = cam.screenToWorld(e.clientX, e.clientY)
  const ax = etat.pf[index]!.x - mx
  const ay = etat.pf[index]!.y - my
  prise = { quoi: 'position', ax, ay, base: 0 }
  const bouger = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid || prise === null) return
    const q = etat.pf[index]
    if (q === undefined) return
    const [wx, wy] = cam.screenToWorld(ev.clientX, ev.clientY)
    q.x = wx + ax
    q.y = wy + ay
    memo = null
    hote?.repeindre()
  }
  const fin = (): void => {
    window.removeEventListener('pointermove', bouger)
    window.removeEventListener('pointerup', relacher)
    window.removeEventListener('pointercancel', relacher)
    window.removeEventListener('blur', fin)
    if (prise !== null) {
      prise = null
      hote?.enregistrer()
      majPanneau()
    }
    geste = null
  }
  const relacher = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid) return
    fin()
  }
  geste = { pid, fin }
  window.addEventListener('pointermove', bouger)
  window.addEventListener('pointerup', relacher)
  window.addEventListener('pointercancel', relacher)
  window.addEventListener('blur', fin)
}

/** Retire le point de fuite SÉLECTIONNÉ. Pas de confirmation en deux temps :
 * reposer un point coûte un tap, l'armement serait plus cher que l'erreur. */
export function retirerPointFuite(): void {
  if (pfSelection < 0 || pfSelection >= etat.pf.length) {
    hote?.toast('Aucun point de fuite sélectionné — touchez-en un d’abord')
    return
  }
  etat.pf.splice(pfSelection, 1)
  pfSelection = etat.pf.length > 0 ? Math.min(pfSelection, etat.pf.length - 1) : -1
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
}

/** Toute sortie de secours du geste de nœud (fermeture du panneau, teardown de
 * document). Idempotente. */
export function finGeste(): void {
  geste?.fin()
}

// ──────────────────────────────── les commandes ──────────────────────────────

/**
 * Refus NOMMÉ pendant un geste (règle UX de Reda : un refus s'annonce). Changer
 * de mode en plein tracé ferait finaliser un trait sous un axe qui n'est plus
 * celui qu'on avait sous les yeux.
 */
function refuse(quoi: string): boolean {
  if (hote === null) return true
  if (hote.gesteActif()) {
    hote.toast(`Terminez le geste avant de ${quoi}`)
    return true
  }
  return false
}

/**
 * Un CENTRE d'ancre : un point et son nœud (A74). `nd` absent = la racine — la
 * convention des repères, et celle des fenêtres de banc qui posent en monde.
 */
export interface CentreGuide {
  x: number
  y: number
  nd?: number
}

/** Pose l'ancre — `x`, `y` et `nd` TOUJOURS ensemble (A74) — et fait entrer
 * son nœud au fichier quand le guide en fait un lieu. */
function poserAncre(centre: CentreGuide): void {
  etat.x = centre.x
  etat.y = centre.y
  etat.nd = centre.nd ?? 0
  // L'observation de l'ANCIEN lieu ne vaut plus (A74c, N-a) : sans ce retour,
  // le `majPanneau` de l'appelant lisait encore « hors de portée » (note périmée
  // une frame) ; un `signalerHors` en vol devient muet ; un épisode s'achève.
  // La prochaine reconstruction refait l'observation pour le nouveau lieu.
  horsDePortee = ''
  refusDit = false
  ancrerSiLieu()
}

/**
 * Le nœud de l'ancre entre au fichier — SI le guide en fait un lieu (garde v2,
 * N-f) : la perspective ne s'en sert pas (ni tracé ni nœuds, A74c), l'allumer
 * n'a pas à écrire un étage vierge. Rappelée à chaque changement de mode, pour
 * qu'un passage de la perspective à un guide qui s'en sert l'y fasse entrer.
 * `materialiserNoeud` sort tôt sur un nœud déjà écrit.
 */
function ancrerSiLieu(): void {
  if (etat.mode !== 'aucun' && etat.mode !== 'perspective') ancrerNoeud(etat.nd)
}

/** Fait entrer le nœud `nd` au fichier (`hote.ancrer`) et, pendant une séance de
 * l'écran d'édition, note les nœuds écrits — « Annuler » les rendra provisoires. */
function ancrerNoeud(nd: number): void {
  const ecrits = hote?.ancrer(nd)
  if (ecrits !== undefined && ecritsEcran !== null) for (const id of ecrits) ecritsEcran.push(id)
}

/**
 * Change de mode. Le passage à un mode ACTIF depuis « aucun » recentre l'axe sur
 * la vue courante : sur un canvas infini il n'y a pas de « centre du canevas »
 * (le point zéro n'est pas un lieu — il se déplace à chaque rebasage), et un axe
 * posé hors de l'écran serait un état sans indicateur.
 */
export function setModeGuide(m: GuideMode, centre?: CentreGuide): void {
  if (m !== 'aucun' && refuse('changer de guide')) return
  const etaitEteint = etat.mode === 'aucun'
  // MÉMOIRE DU DERNIER GUIDE : tenue ici, à l'unique porte d'écriture du mode.
  // Ailleurs, elle serait une seconde vérité à garder d'accord.
  if (etat.mode !== 'aucun') dernierMode = etat.mode
  const modeAvant = etat.mode
  etat.mode = m
  // L'OBSERVATION « hors de portée » et l'épisode de refus appartiennent au guide
  // qui les a produits (garde A74c) : un CHANGEMENT de mode les remet à zéro, sinon
  // la note du nouveau guide redirait « hors de portée » une frame durant, et un
  // `signalerHors` déjà programmé toasterait pour lui. La frame suivante les
  // recalcule pour le guide allumé.
  if (modeAvant !== m) {
    horsDePortee = ''
    refusDit = false
  }
  const cam = hote?.camera()
  if (m !== 'aucun' && etaitEteint && centre) {
    poserAncre(centre)
    etat.angle = 0
  } else if (m !== 'aucun' && m !== 'perspective' && centre && cam !== undefined && !centreEcran(cam)) {
    /**
     * L'ANCRE HORS DE PORTÉE DU NOUVEAU GUIDE est recentrée sur la vue, comme à
     * l'allumage — le STYLE reste (couleur, opacité, épaisseur, inclinaison) :
     * c'est la sortie DOUCE que le toast et la note annoncent (« rechoisis le
     * guide »), là où « Réinitialiser » remet aussi l'usine.
     *
     * Décidé APRÈS `etat.mode = m`, par `centreEcran` (A74c) : la question est
     * posée pour le guide qui s'allume, borne de territoire comprise s'il est la
     * symétrie. Elle lisait l'observation du guide PRÉCÉDENT (`horsDePortee`),
     * qui avait deux angles morts : la perspective ne lit pas l'ancre (depuis
     * elle, seule l'orpheline était reconnue — la fausse orpheline de la garde
     * v3, N4), une grille ne connaît pas la borne de territoire (B1′ : grille
     * allumée à la racine, plongée, puis Symétrie — suspendue, sortie muette).
     * Une ancre orpheline ou d'un nœud inconnu rend `centreEcran` faux : elle
     * est recentrée aussi.
     *
     * JAMAIS une ancre joignable — l'avoir posée loin est légitime (un axe hors
     * de l'écran se rejoint d'un pan, une grille se répète) —, ni sur un appel
     * SANS centre (banc, futur pont) : seul le geste du panneau ou de
     * l'assistance dit « ici ».
     */
    poserAncre(centre)
  } else {
    ancrerSiLieu()
  }
  if (m === 'aucun') finGeste()
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
  if (m === 'perspective' && modeAvant !== m && etat.pf.length === 0) hote?.toast('Touchez le canevas pour poser un point de fuite · trois maximum')
}

/**
 * Le toggle *Rotational Symmetry*. Il ne change NI le nombre de copies, NI les
 * lignes affichées : il remplace le groupe diédral par le groupe cyclique de
 * même ordre. Un « L » le montre d'un coup d'œil — miroir : des L retournés ;
 * rotationnel : des L tournés.
 */
export function setRotational(v: boolean): void {
  if (refuse('changer le type de symétrie')) return
  etat.rotational = v
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
}

export function setSymetrie(k: SymetrieKind): void {
  if (refuse('changer de symétrie')) return
  etat.sym = k
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
}

export function setCouleurGuide(hex: string): void {
  const v = VALIDE.couleur(hex)
  if (v === null) return
  etat.couleur = v
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
}

export function setOpaciteGuide(v: number): void {
  etat.opacite = borner(v, GUIDES_BORNES.opacite.min, GUIDES_BORNES.opacite.max)
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
}

export function setPasGuide(v: number): void {
  etat.pas = borner(v, GUIDES_BORNES.pas.min, GUIDES_BORNES.pas.max)
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
}

export function setEpaisseurGuide(v: number): void {
  etat.epaisseur = borner(v, GUIDES_BORNES.epaisseur.min, GUIDES_BORNES.epaisseur.max)
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
}

/**
 * RESET (handbook § « Contrôles communs ») : les réglages d'apparence et la POSE
 * de l'axe reviennent à l'usine — le MODE, lui, ne bouge pas. Réinitialiser un
 * guide n'est pas l'éteindre, et l'éteindre a son propre bouton, toujours
 * visible.
 */
export function resetGuide(centre?: CentreGuide): void {
  if (refuse('réinitialiser le guide')) return
  etat.couleur = USINE.couleur
  etat.opacite = USINE.opacite
  etat.epaisseur = USINE.epaisseur
  etat.angle = USINE.angle
  // C'est aussi la SORTIE d'une ancre hors de portée (A74) : recentrée dans le
  // nœud de la caméra, elle redevient visible.
  if (centre) poserAncre(centre)
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
  hote?.toast('Guide réinitialisé — couleur, opacité, épaisseur et inclinaison d’usine')
}

// ────────────────────────────────── le panneau ───────────────────────────────

let elPanneau: HTMLElement | null = null
let elNote: HTMLElement | null = null
let elEtat: HTMLElement | null = null
let elPortee: HTMLElement | null = null

function bouton(id: string): HTMLButtonElement | null {
  return document.getElementById(id) as HTMLButtonElement | null
}

/** Un segment ou une option de l'écran : `.actif` (la couleur, par la feuille —
 * leçon n°83) et `aria-pressed` (ce que lit l'accessibilité), écrits ensemble
 * et seulement quand ils changent. */
function presser(id: string, oui: boolean): void {
  const b = bouton(id)
  if (b === null) return
  if (b.classList.contains('actif') !== oui) b.classList.toggle('actif', oui)
  if (b.getAttribute('aria-pressed') !== String(oui)) b.setAttribute('aria-pressed', String(oui))
}

// ─────────────── la barre de teinte (étude UI 4 § 4.1, en-tête) ──────────────

/** Teinte (degrés), saturation et valeur (0-1) d'un `#rrggbb`. */
function teinteDe(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  let h = 0
  if (d > 0) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h *= 60
  if (h < 0) h += 360
  return [h, max === 0 ? 0 : d / max, max]
}
/** La barre ne règle que la TEINTE : saturation et valeur sont celles de la
 * couleur d'usine (spec § 4.1) — le sélecteur complet est une tranche à part. */
const [, S_USINE, V_USINE] = teinteDe(USINE.couleur)
function couleurDeTeinte(h: number): string {
  const canal = (k: number): string => {
    const m = (k + h / 60) % 6
    const v = V_USINE - V_USINE * S_USINE * Math.max(0, Math.min(m, 4 - m, 1))
    return Math.round(v * 255).toString(16).padStart(2, '0')
  }
  return `#${canal(5)}${canal(3)}${canal(1)}`
}

/**
 * L'ÉTAT SE VOIT AU RENDU, jamais par la présence d'une classe (leçon n°83) :
 * ces boutons portent leur couleur par la feuille de style, sur `.actif` — aucun
 * style en ligne, qui neutraliserait silencieusement la feuille.
 */
function majPanneau(): void {
  // L'INTERRUPTEUR « Guide de dessin » d'Actions › Toile (TB) dit ce que disait
  // le bouton de la barre : un guide est allumé. Même écrivain unique — ici —,
  // et une écriture seulement quand l'état diffère.
  const allume = etat.mode !== 'aucun'
  const inter = document.getElementById('act-guide') as HTMLInputElement | null
  if (inter !== null && inter.checked !== allume) inter.checked = allume
  // LE CONTRÔLE SEGMENTÉ de l'écran (étude UI 4 § 4.1) : quatre modes, l'ordre
  // de Procreate. « Grille 2D » porte les DEUX motifs — lignes (`grille`) et
  // points (`points`, l'ancien mode à part, choisi dans ses Options) : le
  // modèle et le disque gardent leurs deux valeurs, seul l'écran les regroupe.
  presser('gd-grille', etat.mode === 'grille' || etat.mode === 'points')
  presser('gd-iso', etat.mode === 'iso')
  presser('gd-perspective', etat.mode === 'perspective')
  presser('gd-symetrie', etat.mode === 'symetrie')
  presser('gd-motif-lignes', etat.mode === 'grille')
  presser('gd-points', etat.mode === 'points')
  presser('gd-sym-v', etat.sym === 'v')
  presser('gd-sym-h', etat.sym === 'h')
  presser('gd-sym-quadrant', etat.sym === 'quadrant')
  presser('gd-sym-radial', etat.sym === 'radial')
  const rot = document.getElementById('gd-rotational') as HTMLInputElement | null
  if (rot !== null && rot.checked !== etat.rotational) rot.checked = etat.rotational
  const motif = document.getElementById('gd-motif')
  if (motif !== null) motif.style.display = etat.mode === 'grille' || etat.mode === 'points' ? '' : 'none'
  const kinds = document.getElementById('gd-kinds')
  if (kinds !== null) kinds.style.display = etat.mode === 'symetrie' ? '' : 'none'
  const bloc = document.getElementById('gd-rot-bloc')
  if (bloc !== null) bloc.style.display = etat.mode === 'symetrie' ? '' : 'none'
  const grille = document.getElementById('gd-grille-bloc')
  if (grille !== null) grille.style.display = estGrille() ? '' : 'none'
  const persp = document.getElementById('gd-persp-bloc')
  if (persp !== null) persp.style.display = estPerspective() ? '' : 'none'
  // « OPTIONS » selon le mode : Symétrie (sous-modes, rotatif), Grille 2D
  // (motif), Perspective (points de fuite). L'isométrie n'en a pas : le bouton
  // part, et son menu se replie s'il était déplié.
  const aOptions = etat.mode === 'symetrie' || etat.mode === 'grille' || etat.mode === 'points' || estPerspective()
  const ob = bouton('gd-options-btn')
  if (ob !== null && ob.hidden === aOptions) ob.hidden = !aOptions
  if (!aOptions && optionsOuvertes) basculerOptions(false)
  // LA PASTILLE DE TEINTE suit la couleur du guide, d'où qu'elle vienne
  // (barre, document relu, Réinitialiser, Annuler).
  const teinte = document.getElementById('gd-teinte')
  if (teinte !== null) {
    const h = Math.round(teinteDe(etat.couleur)[0])
    if (teinte.getAttribute('aria-valuenow') !== String(h)) {
      teinte.setAttribute('aria-valuenow', String(h))
      teinte.setAttribute('aria-valuetext', `${h}°`)
      teinte.style.setProperty('--gd-teinte-x', `${(h / 360) * 100}%`)
    }
    if (teinte.style.getPropertyValue('--gd-teinte-c') !== etat.couleur) teinte.style.setProperty('--gd-teinte-c', etat.couleur)
  }
  const cpt = document.getElementById('gd-pf-compte')
  if (cpt !== null) {
    cpt.textContent =
      etat.pf.length === 0
        ? '0 point de fuite'
        : `${etat.pf.length} point${etat.pf.length > 1 ? 's' : ''} de fuite${pfSelection >= 0 ? ` · n°${pfSelection + 1} sélectionné` : ''}`
  }
  const ps = document.getElementById('gd-pas') as HTMLInputElement | null
  if (ps !== null) ps.value = String(etat.pas)
  // Les valeurs des curseurs (T3a) se lisent au MODÈLE : un pas relu du disque
  // au-delà de la course du curseur s'y dit tel quel. « unités » : le mot de
  // la note du même panneau.
  poserValeur(document.getElementById('gd-pas-val'), `${String(etat.pas).replace('.', ',')} unités`)
  // DRAWING ASSIST (8.5) : l état se lit ICI comme sur la rangée du calque —
  // deux fenêtres sur la même vérité, jamais deux vérités.
  const ab = document.getElementById('gd-assist-bloc')
  if (ab !== null) ab.style.display = assistContraint() ? '' : 'none'
  const ac = document.getElementById('gd-assist') as HTMLInputElement | null
  if (ac !== null && hote !== null) {
    const v = hote.assistLu()
    if (ac.checked !== v) ac.checked = v
  }
  const reglages = document.getElementById('gd-reglages')
  if (reglages !== null) reglages.style.display = etat.mode === 'aucun' ? 'none' : ''
  const o = document.getElementById('gd-opacite') as HTMLInputElement | null
  if (o !== null) o.value = String(Math.round(etat.opacite * 100))
  poserValeur(document.getElementById('gd-opacite-val'), `${Math.round(etat.opacite * 100)} %`)
  const ep = document.getElementById('gd-epaisseur') as HTMLInputElement | null
  if (ep !== null) ep.value = String(etat.epaisseur)
  // Le trait du guide est tracé en px ÉCRAN (`gfx.stroke`, overlay écran).
  poserValeur(document.getElementById('gd-epaisseur-val'), `${String(etat.epaisseur).replace('.', ',')} px`)
  if (elEtat !== null) {
    const texte = note(), alerte = texte.startsWith('⚠')
    if (elEtat.textContent !== texte) elEtat.textContent = texte
    if (elEtat.classList.contains('ui-alerte') !== alerte) elEtat.classList.toggle('ui-alerte', alerte)
    if (alerte && elEtat.getAttribute('role') !== 'alert') elEtat.setAttribute('role', 'alert')
    else if (!alerte && elEtat.hasAttribute('role')) elEtat.removeAttribute('role')
  }
  if (elPortee !== null) {
    const texte = horsDePortee === '' ? '' : estGrille()
      ? 'Assistance conservée si active' : 'Aucune réplique ici'
    if (elPortee.textContent !== texte) elPortee.textContent = texte
  }
}

/** Ce que le panneau DIT du guide courant. Une seule source pour la phrase :
 * elle nomme le mode, le nombre de copies et l'inclinaison — un chiffre affiché
 * sans ses hypothèses est invérifiable (leçon n°78). */
function note(): string {
  if (etat.mode === 'aucun') return 'Aucun guide'
  if (horsDePortee !== '') return horsDePortee === 'loin'
    ? '⚠ Trop loin · rechoisissez le guide'
    : '⚠ Ailleurs dans le zoom · rechoisissez le guide'
  if (estPerspective()) return 'Perspective : ' + etat.pf.length + ' point(s)'
  const deg = Math.round(((etat.angle * 180) / Math.PI) % 360)
  if (estGrille()) return `${BOUTON_MODE[etat.mode]} · ${etat.pas} unités · ${deg}°`
  return `${SEGMENTS[etat.sym]} copies · ${etat.rotational ? 'Rotation' : 'Miroir'} · ${deg}°`
}

// ──────────────────── l'écran d'édition (étude UI 4 § 4.1) ───────────────────
//
// Un MODE et plus un popover de 280 px : en-tête à la place de la barre haute
// (titre, Réinitialiser, Annuler, Terminé, barre de teinte), panneau en bas
// (4 modes, curseurs, Dessin assisté, Options). Il RESTE le popover `guides` de
// la famille de `tools.ts` — c'est sa classe `ouvert` qui montre l'en-tête et
// cache les barres (CSS `body:has(#guides.ouvert)`), et l'exclusion mutuelle,
// la fermeture au changement d'outil (`POPOVERS_ARMANT_LE_CANEVAS`) et le
// miroir d'état restent ceux de la famille. Ce que la tranche ajoute est
// l'INSTANTANÉ : les réglages s'appliquent toujours en direct, mais « Annuler »
// et Échap rendent l'état d'entrée ; « Terminé » et ⏎ le gardent ; toute autre
// fermeture (autre panneau, changement d'outil, dégradé ouvert) le garde aussi,
// comme le faisait le popover. La LOGIQUE des guides n'a pas bougé.

function capturer(): Instantane {
  if (hote === null) return { etat: etatGuides(), calque: null, assist: false, dernierMode }
  const calque = hote.calqueActif()
  return { etat: etatGuides(), calque, assist: hote.assistDe(calque) === true, dernierMode }
}

/**
 * L'instantané d'un DOCUMENT QUI ARRIVE sous l'écran ouvert (garde, mineur 5) :
 * `chargerGuides` passe AVANT la pile de calques du document (`appliquerBase`),
 * le calque actif lu ici serait celui du document QUITTÉ. Sans calque noté,
 * « Annuler » ne touche à l'assistance d'aucun calque — le guide seul revient.
 */
function capturerAuChargement(): Instantane {
  return { etat: etatGuides(), calque: null, assist: false, dernierMode }
}

/**
 * Rend l'état d'entrée, champ pour champ. Par les portes de l'état et jamais
 * par les commandes : `setModeGuide` recentrerait une ancre hors de portée,
 * `resetGuide` toasterait — rétablir n'est ni choisir ni réinitialiser.
 */
function restaurer(s: Instantane): void {
  finGeste()
  Object.assign(etat, s.etat)
  etat.pf = s.etat.pf.map((q) => ({ ...q })) // jamais le tableau de l'instantané
  dernierMode = s.dernierMode
  // L'ASSISTANCE APRÈS L'ÉTAT, et POSÉE (garde des Guides, majeur 1) : la bascule
  // passait par `reactiverDernierGuide`, qui refusait — toast « Aucun guide à
  // suivre » — quand le guide du moment n'était plus contraignant (perspective
  // vidée de ses points), et l'assistance restait éteinte sous un « Guide
  // rétabli » qui mentait. La valeur d'entrée est cohérente avec l'état d'entrée
  // qu'on vient de rendre : on la pose. Sur le calque NOTÉ, jamais l'actif du
  // moment ; supprimé entre-temps (`null`), rien.
  if (hote !== null && s.calque !== null) {
    const a = hote.assistDe(s.calque)
    if (a !== null && a !== s.assist) hote.assistPoser(s.calque, s.assist)
  }
  // LA TABLE DES NŒUDS aussi : ce que l'allumage d'entrée (ou un nœud bleu glissé
  // dans un étage vierge) y a écrit en repart. Après l'état : l'ancre rétablie ne
  // désigne plus ces nœuds comme un lieu à écrire.
  if (hote !== null && ecritsEcran !== null && ecritsEcran.length > 0) hote.desancrer(ecritsEcran)
  if (ecritsEcran !== null) ecritsEcran = []
  pfSelection = -1
  // L'observation du lieu quitté ne vaut plus (comme `poserAncre`) : la
  // prochaine reconstruction la refait pour le lieu rétabli.
  horsDePortee = ''
  refusDit = false
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
}

/** Déplie ou replie le menu « Options » de l'écran. Pas un popover de la
 * famille : il vit DANS le panneau, l'ouvrir ne doit pas fermer l'écran. */
function basculerOptions(v: boolean): void {
  optionsOuvertes = v
  const el = document.getElementById('gd-options')
  if (el !== null && el.hidden === v) el.hidden = !v
  const b = bouton('gd-options-btn')
  if (b !== null && b.getAttribute('aria-expanded') !== String(v)) b.setAttribute('aria-expanded', String(v))
}

/**
 * L'ENTRÉE de l'écran (Actions › Toile › « Modifier le guide »). Comme
 * Procreate, modifier un guide éteint l'ALLUME — le dernier utilisé, la grille
 * 2D sinon, centré sur la vue (la porte de l'interrupteur). L'instantané est pris
 * AVANT : « Annuler » le rééteint. Un allumage refusé (geste en cours) n'ouvre
 * rien : `setModeGuide` a déjà dit pourquoi. Un bloc de texte en saisie ou un
 * ajustement ouvert refusent l'écran (`libererPourEcran`) : ils tiennent le posé
 * et Échap avant lui, « Échap annule » y mentirait. Une boîte VIERGE, elle, cède
 * sa place (le produit la retire de toute façon quand un mode la remplace).
 */
function ouvrirEcran(centre: CentreGuide): void {
  if (panneauOuvert || hote === null) return
  // Un refus S'ANNONCE (règle UX de Reda), comme celui de la Galerie.
  const refus = hote.libererPourEcran()
  if (refus !== null) {
    hote.toast(refus)
    return
  }
  const avant = capturer()
  // La séance s'ouvre AVANT l'allumage : le nœud qu'il écrit doit être noté.
  ecritsEcran = []
  if (etat.mode === 'aucun') {
    setModeGuide(dernierMode !== 'aucun' ? dernierMode : 'grille', centre)
    if (etat.mode === 'aucun') {
      ecritsEcran = null
      return
    }
  }
  instantane = avant
  togglePopover('guides')
}

/** L'écran est-il ouvert ? Lu par le clavier de main.ts (Échap, ⏎). */
export function ecranGuidesOuvert(): boolean {
  return panneauOuvert
}

/** « Terminé » et ⏎ : les réglages restent, l'écran se ferme. */
export function terminerEcranGuides(): void {
  if (!panneauOuvert) return
  togglePopover(null)
}

/** « Annuler » : l'état d'entrée revient, l'écran se ferme — et ça se dit. */
export function annulerEcranGuides(): void {
  if (!panneauOuvert) return
  if (instantane !== null) restaurer(instantane)
  togglePopover(null)
  hote?.toast('Guide rétabli tel qu’à l’ouverture')
}

/** Échap : la bulle ⓘ, puis le menu Options (le plus intérieur d'abord), puis « Annuler ».
 * Rend vrai si la touche a servi. */
export function echapEcranGuides(): boolean {
  if (!panneauOuvert) return false
  // Le plus intérieur d'abord (garde, mineur 6) : la bulle ⓘ, puis Options, puis l'écran.
  if (elPanneau !== null && fermerBulles(elPanneau, true)) return true
  if (optionsOuvertes) basculerOptions(false)
  else annulerEcranGuides()
  return true
}

export function installGuides(h: GuideHote, centreVue: () => CentreGuide): void {
  hote = h
  gfx.label = 'guides'
  elPanneau = document.getElementById('guides')
  elNote = document.getElementById('gd-note')
  elEtat = document.getElementById('gd-etat')
  elPortee = document.getElementById('gd-portee')
  if (elPanneau === null || elNote === null) {
    console.warn('[encre] Guides : coquille absente du DOM')
    return
  }
  bouton('gd-symetrie')?.addEventListener('click', () => setModeGuide('symetrie', centreVue()))
  // « Grille 2D » garde son MOTIF : rechoisie sous les points, elle reste aux
  // points (et recentre une ancre hors de portée, la sortie douce de A74c).
  bouton('gd-grille')?.addEventListener('click', () => setModeGuide(etat.mode === 'points' ? 'points' : 'grille', centreVue()))
  bouton('gd-iso')?.addEventListener('click', () => setModeGuide('iso', centreVue()))
  bouton('gd-motif-lignes')?.addEventListener('click', () => setModeGuide('grille', centreVue()))
  bouton('gd-points')?.addEventListener('click', () => setModeGuide('points', centreVue()))
  bouton('gd-perspective')?.addEventListener('click', () => setModeGuide('perspective', centreVue()))
  const options = bouton('gd-options-btn')
  if (options !== null) auBoutonUi(options, () => basculerOptions(!optionsOuvertes))
  const annuler = bouton('gd-annuler')
  if (annuler !== null) auBoutonUi(annuler, () => annulerEcranGuides())
  const termine = bouton('gd-termine')
  if (termine !== null) auBoutonUi(termine, () => terminerEcranGuides())
  bouton('gd-pf-retirer')?.addEventListener('click', () => retirerPointFuite())
  const ps = document.getElementById('gd-pas') as HTMLInputElement | null
  ps?.addEventListener('input', () => setPasGuide(Number(ps.value)))
  bouton('gd-sym-v')?.addEventListener('click', () => setSymetrie('v'))
  bouton('gd-sym-h')?.addEventListener('click', () => setSymetrie('h'))
  bouton('gd-sym-quadrant')?.addEventListener('click', () => setSymetrie('quadrant'))
  bouton('gd-sym-radial')?.addEventListener('click', () => setSymetrie('radial'))
  const rot = document.getElementById('gd-rotational') as HTMLInputElement | null
  rot?.addEventListener('change', () => setRotational(rot.checked))
  const ac = document.getElementById('gd-assist') as HTMLInputElement | null
  ac?.addEventListener('change', () => {
    h.assistBasculer()
    majPanneau()
  })
  bouton('gd-reset')?.addEventListener('click', () => resetGuide(centreVue()))
  /**
   * LA BARRE DE TEINTE (étude UI 4 § 4.1) à la place de l'`<input type=color>` :
   * glisser y règle la teinte, ←/→ aussi (⇧ par 10°). Le porteur est CAPTURÉ par
   * la barre et ses événements n'atteignent pas les filets `window.pointer*` de
   * main.ts (leçon n°70) — c'est de l'interface, jamais un geste de canevas.
   */
  const teinte = document.getElementById('gd-teinte')
  /** Neutralise un glissé de la barre de teinte en cours (fermeture de l'écran) :
   * posé dans le bloc de la barre, appelé par `onPopoverChange`. */
  let neutraliserTeinte = (): void => {}
  if (teinte !== null) {
    // Le rectangle est lu UNE fois, au posé ; le glissé n'écrit que la couleur et
    // ne marque rien au disque — ENREGISTRÉ AU LÂCHER, comme le nœud bleu (garde,
    // mineur 9 : la file débouncée se reprogrammait à chaque mouvement).
    let gauche = 0
    let largeur = 0
    let pid = -1
    const regler = (x: number): void => {
      if (largeur <= 0) return
      const v = VALIDE.couleur(couleurDeTeinte(borner((x - gauche) / largeur, 0, 1) * 359))
      if (v === null || v === etat.couleur) return
      etat.couleur = v
      memo = null
      hote?.repeindre()
      majPanneau()
    }
    teinte.addEventListener('pointerdown', (ev) => {
      ev.preventDefault()
      ev.stopPropagation()
      teinte.setPointerCapture(ev.pointerId)
      pid = ev.pointerId
      const r = teinte.getBoundingClientRect()
      gauche = r.left
      largeur = r.width
      regler(ev.clientX)
    })
    teinte.addEventListener('pointermove', (ev) => {
      if (!teinte.hasPointerCapture(ev.pointerId)) return
      ev.stopPropagation()
      regler(ev.clientX)
    })
    const lacher = (ev: PointerEvent): void => {
      ev.stopPropagation()
      if (largeur <= 0) return
      largeur = 0
      hote?.enregistrer()
    }
    teinte.addEventListener('pointerup', lacher)
    teinte.addEventListener('pointercancel', lacher)
    // Une capture PERDUE sans relâché (garde, passe 2) est un lâcher : sans elle,
    // la teinte glissée n'était jamais enregistrée.
    teinte.addEventListener('lostpointercapture', lacher)
    /**
     * L'ÉCRAN SE FERME PENDANT QU'ON TIENT LA BARRE (Échap, ⏎ — garde, passe 2) :
     * le glissé meurt avec lui, sinon les mouvements suivants changeaient encore
     * la couleur écran fermé et le relâché enregistrait une teinte postérieure à
     * « Annuler ». L'état présent est enregistré (Terminé : la teinte glissée ;
     * Annuler : l'entrée, déjà rétablie), puis la capture est rendue — son
     * `lostpointercapture` trouve alors `largeur` à 0 et ne fait rien.
     */
    neutraliserTeinte = (): void => {
      if (largeur <= 0) return
      largeur = 0
      hote?.enregistrer()
      if (pid >= 0 && teinte.hasPointerCapture(pid)) teinte.releasePointerCapture(pid)
      pid = -1
    }
    teinte.addEventListener('keydown', (ev) => {
      const sens = ev.key === 'ArrowRight' || ev.key === 'ArrowUp' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowDown' ? -1 : 0
      if (sens === 0) return
      ev.preventDefault()
      ev.stopPropagation()
      const h = borner(Math.round(teinteDe(etat.couleur)[0]) + sens * (ev.shiftKey ? 10 : 1), 0, 359)
      setCouleurGuide(couleurDeTeinte(h))
    })
  }
  const o = document.getElementById('gd-opacite') as HTMLInputElement | null
  o?.addEventListener('input', () => setOpaciteGuide(Number(o.value) / 100))
  const ep = document.getElementById('gd-epaisseur') as HTMLInputElement | null
  ep?.addEventListener('input', () => setEpaisseurGuide(Number(ep.value)))
  /**
   * ACTIONS › TOILE (TB) — le guide de dessin comme chez Procreate.
   *
   * L'interrupteur ALLUME le dernier guide utilisé (sa mémoire, `dernierMode`),
   * la grille 2D s'il n'y en a jamais eu — le défaut de Procreate —, centré sur
   * la vue comme le choix d'un mode au panneau ; il l'ÉTEINT par « Aucun ». La
   * porte est `setModeGuide`, et elle peut REFUSER (geste en cours) : la case
   * est donc réécrite d'après l'état réel, jamais laissée sur le clic.
   *
   * « Modifier le guide » ouvre l'ÉCRAN d'édition (`ouvrirEcran`, qui prend
   * l'instantané et allume un guide éteint). `auBoutonUi` : un tap d'interface
   * n'atteint jamais les filets `window.pointer*` de main.ts (leçon n°70).
   */
  const inter = document.getElementById('act-guide') as HTMLInputElement | null
  if (inter === null) console.warn('[encre] Guides : interrupteur « Guide de dessin » absent du DOM')
  else {
    // Une case garde son Espace natif : nav.ts réserve sinon la touche au pan
    // (même écouteur que les interrupteurs des Préférences).
    inter.addEventListener('keydown', (ev) => {
      if (ev.key === ' ') ev.stopPropagation()
    })
    inter.addEventListener('change', () => {
      if (inter.checked) setModeGuide(dernierMode !== 'aucun' ? dernierMode : 'grille', centreVue())
      else setModeGuide('aucun')
      majPanneau()
    })
  }
  const modifier = bouton('act-guide-modifier')
  if (modifier === null) console.warn('[encre] Guides : « Modifier le guide » absent du DOM')
  else auBoutonUi(modifier, () => ouvrirEcran(centreVue()))
  const panneau = elPanneau
  onPopoverChange(() => {
    const ouvert = panneau.classList.contains('ouvert')
    if (ouvert === panneauOuvert) return
    panneauOuvert = ouvert
    // L'INSTANTANÉ suit l'écran : pris à l'ouverture s'il ne l'a pas été par
    // l'entrée (un autre chemin a ouvert le panneau), jeté à TOUTE fermeture —
    // Terminé, Annuler, Échap, autre panneau, changement d'outil, dégradé.
    if (ouvert) {
      if (instantane === null) instantane = capturer()
      if (ecritsEcran === null) ecritsEcran = []
    } else {
      instantane = null
      ecritsEcran = null // fermé en GARDANT (ou après « Annuler », déjà repris)
      neutraliserTeinte()
      if (optionsOuvertes) basculerOptions(false)
    }
    // Fermer l'éditeur ferme le geste de nœud : les poignées disparaissent, un
    // glissement qui leur survivrait serait un état sans indicateur (leçon n°71).
    if (!ouvert) finGeste()
    // Les nœuds entrent et sortent du tracé : le mémo est périmé dans les DEUX
    // sens, et l'overlay doit être refait à la frame suivante.
    memo = null
    hote?.repeindre()
    majPanneau()
  })
  majPanneau()
}

// ──────────────────────────────────── banc ───────────────────────────────────

/** Lecture d'état — une VUE de ce que l'application lit, jamais un second état. */
export function guidesLecture(cam: Camera): {
  etat: EtatGuides
  actif: boolean
  symetrie: boolean
  panneauOuvert: boolean
  /** L'écran porte-t-il un instantané d'entrée ? (vrai ⇔ écran ouvert) */
  instantane: boolean
  gesteNoeud: string | null
  /** L'ancre vue hors de portée à la dernière reconstruction, et pourquoi
   * (A74) : `''` = joignable. */
  horsDePortee: Hors
  /** Copies que le relâché poserait ICI, original inclus : le banc compare
   * `copies - 1` au nombre de traits réellement créés. Décidé par
   * `symetrieEmet`, la source unique de « émet-on ? » (A74c, N-e) — 1 sous une
   * symétrie SUSPENDUE, qui ne pose aucune réplique ; `isometries` reste le
   * groupe du mode, émis ou non. */
  copies: number
  /** La règle de décades, telle que la frame courante l a appliquée. */
  decade: { pasMonde: number; pasEcran: number; k: number; alphaSub: number } | null
  pf: PointFuite[]
  pfSelection: number
  assist: { contraint: boolean; verrouille: boolean; arme: boolean; directions: number[]; dernierMode: GuideMode }
  lignes: number
  pfRegime: string
  axes: number[]
  isometries: Isometrie[]
  overlay: { visible: boolean; rebuilds: number; dernierMs: number; pireMs: number }
} {
  return {
    // QUATRIÈME porte de sortie de l'état, et elle doit respecter le même
    // invariant que les trois autres : le tableau de points de fuite ne sort
    // JAMAIS par référence, fenêtre de banc comprise.
    etat: etatGuides(),
    actif: guidesActifs(),
    symetrie: symetrieActive(),
    panneauOuvert,
    instantane: instantane !== null,
    gesteNoeud: prise === null ? null : prise.quoi,
    horsDePortee,
    copies: symetrieEmet(cam) ? SEGMENTS[etat.sym] : 1,
    decade: estGrille() ? { ...decadeCourante } : null,
    pf: etat.pf.map((q) => ({ ...q })),
    pfSelection,
    assist: {
      contraint: assistContraint(),
      verrouille: assistVerrouille,
      arme: assistArmeGeste,
      directions: assistDirs.map((a) => +((a * 180) / Math.PI).toFixed(2)),
      dernierMode,
    },
    lignes: guidesStats.lignes,
    pfRegime: guidesStats.pfRegime,
    axes: [...directionsAxes()],
    isometries: isometriesMonde().map((r) => ({ ...r })),
    overlay: {
      visible: gfx.visible,
      rebuilds: guidesStats.rebuilds,
      dernierMs: guidesStats.dernierMs,
      pireMs: guidesStats.pireMs,
    },
  }
}

/** Les commandes, par le MÊME chemin que les boutons du panneau — un banc ne
 * doit jamais pouvoir prouver un chemin que l'utilisateur n'a pas. */
export const guidesBanc = {
  mode: (m: GuideMode, centre?: CentreGuide): void => setModeGuide(m, centre),
  sym: (k: SymetrieKind): void => setSymetrie(k),
  rotational: (v: boolean): void => setRotational(v),
  couleur: (hex: string): void => setCouleurGuide(hex),
  opacite: (v: number): void => setOpaciteGuide(v),
  epaisseur: (v: number): void => setEpaisseurGuide(v),
  pas: (v: number): void => setPasGuide(v),
  /** FENÊTRE DE BANC : pose un point de fuite en MONDE. Le geste réel est le tap
   * sur le canevas ; ceci sert à le placer à un endroit CHOISI (y compris très
   * loin, ce qu aucun tap ne peut atteindre) sans dépendre de la vue. */
  pfPoser: (x: number, y: number): number => {
    if (etat.pf.length >= PF_MAX) return -1
    etat.pf.push({ x, y })
    pfSelection = etat.pf.length - 1
    memo = null
    hote?.repeindre()
    hote?.enregistrer()
    majPanneau()
    return pfSelection
  },
  pfSelectionner: (i: number): void => {
    pfSelection = i >= 0 && i < etat.pf.length ? i : -1
    memo = null
    majPanneau()
  },
  pfRetirer: (): void => retirerPointFuite(),
  reset: (centre?: CentreGuide): void => resetGuide(centre),
  /** FENÊTRE DE BANC : pose l'axe directement, en MONDE. Le geste réel est le
   * nœud bleu ; ceci sert à placer l'axe à un endroit CHOISI pour qu'une sonde
   * tombe dessus, sans dépendre de la vue (motif de `referencePoser`). `nd`
   * (A74) : le nœud de ce point, la racine par défaut — un nœud inconnu de la
   * table est gardé tel quel, c'est le cas « hors de portée ». */
  poser: (x: number, y: number, angle = etat.angle, nd = 0): void => {
    poserAncre({ x, y, nd })
    etat.angle = angle
    memo = null
    hote?.repeindre()
    hote?.enregistrer()
    majPanneau()
  },
}
