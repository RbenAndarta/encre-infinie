import { Graphics } from 'pixi.js'
import type { Camera } from './camera'
import { onPopoverChange, togglePopover } from './tools'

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

/** 8.3-8.4 ajouteront `grille` / `iso` / `perspective`. L'émetteur ne lit pas
 * cette valeur : il lit la LISTE D'ISOMÉTRIES qu'elle produit — c'est ce qui a
 * rendu la 8.2 paramétrique (quatre modes, zéro ligne d'émetteur en plus). */
export type GuideMode = 'aucun' | 'symetrie'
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
  /** Centre MONDE de l'axe (nœud BLEU), dans le référentiel de l'origine
   * flottante COURANTE — d'où `shiftGuides`. */
  x: number
  y: number
  /** Rotation de l'axe (nœud VERT), en radians, autour de son centre. */
  angle: number
  /** Réglages COMMUNS de l'éditeur (handbook § « Contrôles communs ») : ils
   * appartiennent au socle, pas à la symétrie — la grille et la perspective
   * liront les mêmes trois champs sans en ajouter (leçon n°66 en préventif : un
   * éditeur écrit deux fois est un éditeur qui diverge). */
  couleur: string
  opacite: number
  epaisseur: number
}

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
  angle: 0,
  // Le bleu de la signalétique de sélection (3E) : c'est la couleur « outil » du
  // projet, et un guide est un outil, pas de l'encre.
  couleur: '#2662d9',
  opacite: 0.55,
  epaisseur: 1.5,
}

/** Bornes EXPORTÉES (règle UX de Reda : les réglages se lisent au modèle, pas
 * sur les attributs d'un `<input>` — deux vérités divergeraient). */
export const GUIDES_BORNES = {
  opacite: { min: 0.05, max: 1 },
  epaisseur: { min: 0.5, max: 6 },
} as const

const etat: EtatGuides = { ...USINE }

// ───────────────────────────── l'état du module ──────────────────────────────

const gfx = new Graphics()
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
/** Geste de nœud EN COURS. Un seul à la fois, filtré par `pointerId` : les
 * écouteurs vivent sur `window` et se retirent à TOUTES les sorties (motif par
 * geste de `rowdrag.ts`, leçon n°71 — une sortie posée sur l'élément suppose que
 * le relâché y revienne, ce que `setPointerCapture` ne garantit pas). */
let geste: { pid: number; fin: () => void } | null = null
/** Ce que le nœud vert a saisi : l'écart entre l'angle de l'axe et celui du
 * pointeur au posé. Sans lui, l'axe SAUTE sous le doigt au premier pixel. */
let prise: { quoi: 'position' | 'rotation'; ax: number; ay: number; base: number } | null = null

export interface GuideHote {
  gesteActif(): boolean
  toast(msg: string): void
  /** La frame courante est périmée : l'axe a bougé. */
  repeindre(): void
  /** Marque l'état comme sale — l'hôte le persiste par son chemin débouncé. */
  enregistrer(): void
}

// ─────────────────────────────── lecture d'état ──────────────────────────────

export function etatGuides(): EtatGuides {
  return { ...etat }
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
  mode: (v) => (v === 'aucun' || v === 'symetrie' ? v : null),
  sym: (v) => (v === 'v' || v === 'h' || v === 'quadrant' || v === 'radial' ? v : null),
  rotational: (v) => (typeof v === 'boolean' ? v : null),
  // Les coordonnées ne se remplacent PAS par une usine silencieuse : « 0 » est
  // un lieu, et un faux lieu est pire qu'un axe absent (doctrine des repères).
  // Elles sont donc validées comme les autres, mais leur défaut est le CENTRE DE
  // LA VUE, posé par l'appelant à la première activation.
  x: (v) => (estNombre(v) ? v : null),
  y: (v) => (estNombre(v) ? v : null),
  angle: (v) => (estNombre(v) ? v : null),
  couleur: (v) =>
    typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : null,
  opacite: (v) => (estNombre(v) ? borner(v, GUIDES_BORNES.opacite.min, GUIDES_BORNES.opacite.max) : null),
  epaisseur: (v) =>
    estNombre(v) ? borner(v, GUIDES_BORNES.epaisseur.min, GUIDES_BORNES.epaisseur.max) : null,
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
const SCHEMA = 2
const DEPUIS: { [K in keyof Required<EtatGuides>]: number } = {
  mode: 1,
  sym: 1,
  rotational: 2,
  x: 1,
  y: 1,
  angle: 1,
  couleur: 1,
  opacite: 1,
  epaisseur: 1,
}

/** Ce qui part sur le DISQUE et dans le `.encre` : l'état, plus sa version. Le
 * modèle en mémoire ne porte pas de `v` — une version n'est pas un réglage. */
export function guidesEnregistrement(): (EtatGuides & { v: number }) | undefined {
  if (etat.mode === 'aucun') return undefined
  return { v: SCHEMA, ...etat }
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
export function chargerGuides(brut: unknown): string[] {
  const av: string[] = []
  Object.assign(etat, USINE)
  memo = null
  if (brut === null || brut === undefined) return av
  if (typeof brut !== 'object') {
    return ['guides : enregistrement illisible — réglages d’usine']
  }
  const o = brut as Record<string, unknown>
  // Version de l'enregistrement : absente = 1 (la 8.1 n'en écrivait pas).
  const version = estNombre(o.v) ? o.v : 1
  for (const clef of Object.keys(VALIDE) as (keyof EtatGuides)[]) {
    if (!(clef in o)) {
      // Un champ ABSENT n'est signalé que si l'enregistrement prétend décrire un
      // guide ET être assez récent pour porter ce champ-là.
      if (Object.keys(o).length > 0 && version >= DEPUIS[clef]) {
        av.push(`guides : champ « ${clef} » absent — valeur d’usine`)
      }
      continue
    }
    const v = VALIDE[clef](o[clef])
    if (v === null) {
      av.push(`guides : champ « ${clef} » illisible (${JSON.stringify(o[clef])}) — valeur d’usine`)
      continue
    }
    // Chaque validateur rend déjà le type de SON champ — c'est la table qui le
    // garantit, et `tsc` ne sait pas relier la clef à sa valeur dans une boucle.
    ;(etat as unknown as Record<string, unknown>)[clef] = v
  }
  // LE PANNEAU SUIT LE DOCUMENT. Sans cette ligne, une bascule de document
  // laissait l'écran d'édition (et le bouton de la barre) sur les valeurs du
  // document PRÉCÉDENT : un indicateur qui ment, ce que la règle UX de Reda
  // interdit. `oublierGuides` le faisait déjà de son côté — les deux moitiés du
  // chargement doivent le faire, pas une seule.
  majPanneau()
  return av
}

/**
 * LE REBASAGE — la ligne obligatoire, quatrième application du motif (repères
 * 7.5, cadre d'export 7.8, image de référence 7.9, axe ici).
 */
export function shiftGuides(dx: number, dy: number): void {
  etat.x -= dx
  etat.y -= dy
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
  memo = null
  gfx.clear()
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
function nbAxes(): number {
  return SEGMENTS[etat.sym] / 2
}

const axes: number[] = []

/** Directions MONDE des lignes du guide. Pool réutilisé (aucune allocation en
 * régime), reconstruit en place — l'overlay l'appelle par frame. */
function directionsAxes(): number[] {
  const m = etat.mode === 'symetrie' ? nbAxes() : 0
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
 * linéaire (convention Pixi — `x' = a·x + c·y`, `y' = b·x + d·y`) et le point
 * fixe du guide.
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
  px: number
  py: number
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
    isometries.push({ a: 1, b: 0, c: 0, d: 1, px: 0, py: 0, miroir: false })
  }
  const m = isometries[i]!
  m.a = a
  m.b = b
  m.c = c
  m.d = d
  m.px = etat.x
  m.py = etat.y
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

export function matricesEcran(cam: Camera): MatriceEcran[] {
  const isos = isometriesMonde()
  while (matrices.length < isos.length) {
    matrices.push({ a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 })
  }
  matrices.length = isos.length
  if (isos.length === 0) return matrices
  const sx = cam.worldToScreenX(etat.x, etat.y)
  const sy = cam.worldToScreenY(etat.x, etat.y)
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
  x: number
  y: number
  angle: number
  couleur: string
  opacite: number
  epaisseur: number
  noeuds: boolean
  cx: number
  cy: number
  zoom: number
  cangle: number
  vw: number
  vh: number
} | null = null

/** Combien de fois la géométrie de l'overlay a été RECONSTRUITE, et ce que la
 * dernière a coûté — l'instrument qui répond à « le mémo tient-il ? », sur le
 * modèle de `frontiereStats` (T8/T9 de la vague 6). */
export const guidesStats = { rebuilds: 0, dernierMs: 0, pireMs: 0 }

/**
 * Trace l'axe pour la frame courante. Appelée à CHAQUE frame par le ticker (le
 * motif de `drawSelectionLasso`) : elle sort sur une comparaison au repos, et en
 * une comparaison de plus quand aucun guide n'existe.
 */
export function dessinerGuides(cam: Camera): void {
  if (etat.mode === 'aucun') {
    if (memo !== null) {
      gfx.clear()
      memo = null
    }
    return
  }
  const m = memo
  if (
    m !== null &&
    m.mode === etat.mode &&
    m.sym === etat.sym &&
    m.rotational === etat.rotational &&
    m.x === etat.x &&
    m.y === etat.y &&
    m.angle === etat.angle &&
    m.couleur === etat.couleur &&
    m.opacite === etat.opacite &&
    m.epaisseur === etat.epaisseur &&
    m.noeuds === panneauOuvert &&
    m.cx === cam.x &&
    m.cy === cam.y &&
    m.zoom === cam.zoom &&
    m.cangle === cam.angle &&
    m.vw === cam.viewW &&
    m.vh === cam.viewH
  ) {
    return
  }
  const t0 = performance.now()
  gfx.clear()
  const couleur = Number.parseInt(etat.couleur.slice(1), 16)
  const [sx, sy] = centreEcran(cam)
  // UNE ligne par direction : 1 en V/H, 2 en quadrant, 4 en radial — c'est le
  // faisceau qui découpe le plan en autant de secteurs qu'il y a de copies. En
  // ROTATIONNEL les mêmes lignes restent affichées : elles ne sont plus des
  // miroirs, mais elles disent toujours où sont les secteurs et où est le
  // centre, et Procreate les garde aussi.
  const dirs = directionsAxes()
  for (const dir of dirs) {
    const ang = dir + cam.angle
    const seg = clipViewport(sx, sy, Math.cos(ang), Math.sin(ang), cam.viewW, cam.viewH)
    if (seg === null) continue
    gfx
      .moveTo(seg[0], seg[1])
      .lineTo(seg[2], seg[3])
      .stroke({ color: couleur, width: etat.epaisseur, alpha: etat.opacite })
  }
  if (panneauOuvert) {
    // LA GRAMMAIRE 3E, à la lettre : nœud BLEU = position, nœud VERT = rotation.
    // Ils n'existent que l'éditeur OUVERT — c'est ce qui garantit qu'un guide
    // allumé ne peut RIEN intercepter du geste de dessin (cf. `guidesSaisir`).
    const ang0 = (dirs[0] ?? angleAxe()) + cam.angle
    const bx = sx + Math.cos(ang0) * BRAS
    const by = sy + Math.sin(ang0) * BRAS
    gfx.circle(bx, by, 6).fill({ color: XROT_VERT }).stroke({ color: 0xffffff, width: 1.5 })
    gfx.circle(sx, sy, 6).fill({ color: 0x2662d9 }).stroke({ color: 0xffffff, width: 1.5 })
  }
  guidesStats.rebuilds++
  guidesStats.dernierMs = +(performance.now() - t0).toFixed(3)
  if (guidesStats.dernierMs > guidesStats.pireMs) guidesStats.pireMs = guidesStats.dernierMs
  memo = {
    mode: etat.mode,
    sym: etat.sym,
    rotational: etat.rotational,
    x: etat.x,
    y: etat.y,
    angle: etat.angle,
    couleur: etat.couleur,
    opacite: etat.opacite,
    epaisseur: etat.epaisseur,
    noeuds: panneauOuvert,
    cx: cam.x,
    cy: cam.y,
    zoom: cam.zoom,
    cangle: cam.angle,
    vw: cam.viewW,
    vh: cam.viewH,
  }
}

function centreEcran(cam: Camera): [number, number] {
  return [cam.worldToScreenX(etat.x, etat.y), cam.worldToScreenY(etat.x, etat.y)]
}

/**
 * La droite `(sx, sy) + t·(ux, uy)` coupée par le rectangle de l'écran
 * (Liang-Barsky). Une droite est INFINIE : la tracer par un segment « très long »
 * marcherait à zoom 1 et donnerait des coordonnées absurdes au zoom profond —
 * le coût de l'overlay doit rester borné par la taille de l'écran, jamais par le
 * zoom (décision B).
 */
function clipViewport(
  sx: number,
  sy: number,
  ux: number,
  uy: number,
  w: number,
  h: number,
): [number, number, number, number] | null {
  let t0 = -Infinity
  let t1 = Infinity
  const p = [-ux, ux, -uy, uy]
  const q = [sx, w - sx, sy, h - sy]
  for (let i = 0; i < 4; i++) {
    if (p[i]! === 0) {
      // Parallèle à ce bord : hors du rectangle, il n'y a rien à tracer.
      if (q[i]! < 0) return null
      continue
    }
    const r = q[i]! / p[i]!
    if (p[i]! < 0) {
      if (r > t1) return null
      if (r > t0) t0 = r
    } else {
      if (r < t0) return null
      if (r < t1) t1 = r
    }
  }
  if (!(t1 > t0)) return null
  return [sx + ux * t0, sy + uy * t0, sx + ux * t1, sy + uy * t1]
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
  if (!panneauOuvert || etat.mode === 'aucun' || geste !== null) return false
  const [sx, sy] = centreEcran(cam)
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
  if (quoi === null) return false
  demarrer(e, quoi, cam)
  return true
}

function demarrer(e: PointerEvent, quoi: 'position' | 'rotation', cam: Camera): void {
  const pid = e.pointerId
  const [mx, my] = cam.screenToWorld(e.clientX, e.clientY)
  prise = {
    quoi,
    // Écart entre la prise et l'axe, en MONDE : sans lui, l'axe saute sous le
    // doigt au premier pixel de glissement.
    ax: etat.x - mx,
    ay: etat.y - my,
    base: etat.angle - Math.atan2(my - etat.y, mx - etat.x),
  }
  const bouger = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid || prise === null) return
    const [wx, wy] = cam.screenToWorld(ev.clientX, ev.clientY)
    if (prise.quoi === 'position') {
      etat.x = wx + prise.ax
      etat.y = wy + prise.ay
    } else {
      let a = prise.base + Math.atan2(wy - etat.y, wx - etat.x)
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
    hote.toast(`Termine le geste avant de ${quoi}`)
    return true
  }
  return false
}

/**
 * Change de mode. Le passage à un mode ACTIF depuis « aucun » recentre l'axe sur
 * la vue courante : sur un canvas infini il n'y a pas de « centre du canevas »
 * (le point zéro n'est pas un lieu — il se déplace à chaque rebasage), et un axe
 * posé hors de l'écran serait un état sans indicateur.
 */
export function setModeGuide(m: GuideMode, centre?: { x: number; y: number }): void {
  if (m !== 'aucun' && refuse('changer de guide')) return
  const etaitEteint = etat.mode === 'aucun'
  etat.mode = m
  if (m !== 'aucun' && etaitEteint && centre) {
    etat.x = centre.x
    etat.y = centre.y
    etat.angle = 0
  }
  if (m === 'aucun') finGeste()
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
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
export function resetGuide(centre?: { x: number; y: number }): void {
  if (refuse('réinitialiser le guide')) return
  etat.couleur = USINE.couleur
  etat.opacite = USINE.opacite
  etat.epaisseur = USINE.epaisseur
  etat.angle = USINE.angle
  if (centre) {
    etat.x = centre.x
    etat.y = centre.y
  }
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
  hote?.toast('Guide réinitialisé — couleur, opacité, épaisseur et inclinaison d’usine')
}

// ────────────────────────────────── le panneau ───────────────────────────────

let elPanneau: HTMLElement | null = null
let elNote: HTMLElement | null = null

function bouton(id: string): HTMLButtonElement | null {
  return document.getElementById(id) as HTMLButtonElement | null
}

/**
 * L'ÉTAT SE VOIT AU RENDU, jamais par la présence d'une classe (leçon n°83) :
 * ces boutons portent leur couleur par la feuille de style, sur `.actif` — aucun
 * style en ligne, qui neutraliserait silencieusement la feuille.
 */
function majPanneau(): void {
  bouton('btn-guides')?.classList.toggle('actif', etat.mode !== 'aucun')
  bouton('gd-aucun')?.classList.toggle('actif', etat.mode === 'aucun')
  bouton('gd-symetrie')?.classList.toggle('actif', etat.mode === 'symetrie')
  bouton('gd-sym-v')?.classList.toggle('actif', etat.sym === 'v')
  bouton('gd-sym-h')?.classList.toggle('actif', etat.sym === 'h')
  bouton('gd-sym-quadrant')?.classList.toggle('actif', etat.sym === 'quadrant')
  bouton('gd-sym-radial')?.classList.toggle('actif', etat.sym === 'radial')
  const rot = document.getElementById('gd-rotational') as HTMLInputElement | null
  if (rot !== null && rot.checked !== etat.rotational) rot.checked = etat.rotational
  const kinds = document.getElementById('gd-kinds')
  if (kinds !== null) kinds.style.display = etat.mode === 'symetrie' ? '' : 'none'
  const bloc = document.getElementById('gd-rot-bloc')
  if (bloc !== null) bloc.style.display = etat.mode === 'symetrie' ? '' : 'none'
  const reglages = document.getElementById('gd-reglages')
  if (reglages !== null) reglages.style.display = etat.mode === 'aucun' ? 'none' : ''
  const c = document.getElementById('gd-couleur') as HTMLInputElement | null
  if (c !== null && c.value !== etat.couleur) c.value = etat.couleur
  const o = document.getElementById('gd-opacite') as HTMLInputElement | null
  if (o !== null) o.value = String(Math.round(etat.opacite * 100))
  const ep = document.getElementById('gd-epaisseur') as HTMLInputElement | null
  if (ep !== null) ep.value = String(etat.epaisseur)
  if (elNote !== null) elNote.textContent = note()
}

/** Ce que le panneau DIT du guide courant. Une seule source pour la phrase :
 * elle nomme le mode, le nombre de copies et l'inclinaison — un chiffre affiché
 * sans ses hypothèses est invérifiable (leçon n°78). */
function note(): string {
  if (etat.mode === 'aucun') {
    return 'Aucun guide. La symétrie duplique chaque coup de pinceau — un ⌘Z retire le coup entier.'
  }
  const quoi: Record<SymetrieKind, string> = {
    v: 'Axe VERTICAL (miroir gauche / droite)',
    h: 'Axe HORIZONTAL (miroir haut / bas)',
    quadrant: 'QUADRANT : deux axes croisés, 4 copies',
    radial: 'RADIAL : quatre axes, 8 copies',
  }
  const deg = Math.round(((etat.angle * 180) / Math.PI) % 360)
  const type = etat.rotational
    ? 'ROTATIONNEL (les copies sont TOURNÉES, jamais retournées)'
    : 'MIROIR (les copies alternent de sens)'
  return `${quoi[etat.sym]} — ${SEGMENTS[etat.sym]} copies, ${type}. Incliné de ${deg}°. Panneau ouvert : le nœud BLEU déplace le centre, le VERT tourne tout le faisceau (⇧ = crans de 15°).`
}

export function installGuides(h: GuideHote, centreVue: () => { x: number; y: number }): void {
  hote = h
  gfx.label = 'guides'
  elPanneau = document.getElementById('guides')
  elNote = document.getElementById('gd-note')
  if (elPanneau === null || elNote === null) {
    console.warn('[encre] Guides : coquille absente du DOM')
    return
  }
  bouton('gd-aucun')?.addEventListener('click', () => setModeGuide('aucun'))
  bouton('gd-symetrie')?.addEventListener('click', () => setModeGuide('symetrie', centreVue()))
  bouton('gd-sym-v')?.addEventListener('click', () => setSymetrie('v'))
  bouton('gd-sym-h')?.addEventListener('click', () => setSymetrie('h'))
  bouton('gd-sym-quadrant')?.addEventListener('click', () => setSymetrie('quadrant'))
  bouton('gd-sym-radial')?.addEventListener('click', () => setSymetrie('radial'))
  const rot = document.getElementById('gd-rotational') as HTMLInputElement | null
  rot?.addEventListener('change', () => setRotational(rot.checked))
  bouton('gd-reset')?.addEventListener('click', () => resetGuide(centreVue()))
  const c = document.getElementById('gd-couleur') as HTMLInputElement | null
  c?.addEventListener('input', () => setCouleurGuide(c.value))
  const o = document.getElementById('gd-opacite') as HTMLInputElement | null
  o?.addEventListener('input', () => setOpaciteGuide(Number(o.value) / 100))
  const ep = document.getElementById('gd-epaisseur') as HTMLInputElement | null
  ep?.addEventListener('input', () => setEpaisseurGuide(Number(ep.value)))
  // Même câblage que les autres boutons de la barre haute : `stopPropagation`
  // parce qu'un tap d'interface ne doit jamais atteindre les filets
  // `window.pointer*` de main.ts (leçon n°70).
  const btn = bouton('btn-guides')
  btn?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    togglePopover('guides')
  })
  const panneau = elPanneau
  onPopoverChange(() => {
    const ouvert = panneau.classList.contains('ouvert')
    if (ouvert === panneauOuvert) return
    panneauOuvert = ouvert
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
export function guidesLecture(): {
  etat: EtatGuides
  actif: boolean
  symetrie: boolean
  panneauOuvert: boolean
  gesteNoeud: string | null
  /** Copies attendues (original inclus) et isométries émises : le banc compare
   * `copies - 1` au nombre de traits réellement créés. */
  copies: number
  axes: number[]
  isometries: Isometrie[]
  overlay: { visible: boolean; rebuilds: number; dernierMs: number; pireMs: number }
} {
  return {
    etat: { ...etat },
    actif: guidesActifs(),
    symetrie: symetrieActive(),
    panneauOuvert,
    gesteNoeud: prise === null ? null : prise.quoi,
    copies: etat.mode === 'symetrie' ? SEGMENTS[etat.sym] : 1,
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
  mode: (m: GuideMode, centre?: { x: number; y: number }): void => setModeGuide(m, centre),
  sym: (k: SymetrieKind): void => setSymetrie(k),
  rotational: (v: boolean): void => setRotational(v),
  couleur: (hex: string): void => setCouleurGuide(hex),
  opacite: (v: number): void => setOpaciteGuide(v),
  epaisseur: (v: number): void => setEpaisseurGuide(v),
  reset: (centre?: { x: number; y: number }): void => resetGuide(centre),
  /** FENÊTRE DE BANC : pose l'axe directement, en MONDE. Le geste réel est le
   * nœud bleu ; ceci sert à placer l'axe à un endroit CHOISI pour qu'une sonde
   * tombe dessus, sans dépendre de la vue (motif de `referencePoser`). */
  poser: (x: number, y: number, angle = etat.angle): void => {
    etat.x = x
    etat.y = y
    etat.angle = angle
    memo = null
    hote?.repeindre()
    hote?.enregistrer()
    majPanneau()
  },
}
