import { auBoutonUi, fermerBulles, poserLectures, poserValeur } from './panneau-ui'
import { refleterMenu } from './menu-ui'
import { Graphics } from 'pixi.js'
import { boutonAuClavier, capteLesFleches, dansUnChamp as dansUnChampPartage, estUnChamp } from './champs'
import type { Camera } from './camera'
import { onPopoverChange, togglePopover } from './tools'
import { estRefus, lirePolice, type Police } from './police'
import { estBoutGomme } from './types'
import { estFichierBrosses } from './encrebrosse'
import { ACCENT_GPU } from './theme'
import { pointTracable, segmentGarde, tousTracables, tracerPolyligneRognee } from './trace'
import { citer } from './citer'

/**
 * VAGUE 8, TRANCHE 7 — TEXTE : l'outil, la boîte, le style, les polices.
 * (docs/vague8-tranches.md, rangée 8.7, DÉCISION E.)
 *
 * ─────────────────── CE QUE LA DÉCISION E CHANGE DE TOUT ───────────────────
 *
 * Le mur du texte vectoriel n'est pas d'OBTENIR les contours d'un glyphe, c'est
 * de les REMPLIR (un « o » a un trou, et notre tessellateur ne sait remplir
 * aucun polygone — leçon n°1 : earcut est interdit sur un contour de trait).
 *
 * Mais un contour de glyphe EST une polyligne fermée. Passée dans le chemin de
 * traits existant avec un rayon constant, elle donne du **texte en contour** —
 * l'attribut *Outline* du panneau Attributes de Procreate, une fonction à part
 * entière. Et elle hérite GRATUITEMENT de tout : LOD au zoom, chunks, tuiles,
 * gomme, sélection, découpe, transform 3E, undo, persistance, export SVG et PDF.
 *
 * D'où la propriété qui décide de l'architecture de ce module : **il ne descend
 * AUCUN genre de géométrie nouveau dans le moteur**. Ce qu'il pose, ce sont des
 * `StrokeRec` ordinaires — les dix sites qui re-tessellisent depuis `s.points`
 * (mur n°2 du plan) ne le savent même pas. Les glyphes PLEINS sont la 8.8, avec
 * leur triangulateur et leur vrai prix.
 *
 * ─────────────────────── CE QUI EST ÉDITABLE, ET CE QUI EST FIGÉ ────────────
 *
 * À dire franchement, parce que c'est la divergence de fond avec Procreate (qui
 * garde un calque de texte VECTORIEL ré-éditable jusqu'au « Rasterize ») :
 *
 *   • PENDANT la composition, tout est vivant — on tape, on change de police,
 *     de taille, d'alignement, on retire la boîte, le texte se re-coule ;
 *   • au « Terminé », le bloc devient N TRAITS ORDINAIRES et il est FIGÉ. On ne
 *     re-tape plus dedans : on ⌘Z (un seul coup retire le bloc entier) et on
 *     recommence.
 *
 * Garder le bloc ré-éditable demanderait un enregistrement de texte DANS le
 * document — donc un genre nouveau, sa persistance, sa vignette, son undo, et
 * les dix sites. C'est très exactement ce que la décision E met en 8.8, et
 * l'anticiper ici ferait de la 8.7 une demi-8.8.
 *
 * ─────────────────────────── LES UNITÉS (leçon n°50) ────────────────────────
 *
 * Trois référentiels se croisent ici, et les confondre serait le bug classique :
 *
 *   • UNITÉS DE FONTE (`upem` par em) — ce que `police.ts` rend ;
 *   • PX DE DESSIN — le référentiel de `brush.size` et des `points[]` d'un
 *     trait, c'est-à-dire des px écran AU ZOOM DE DESSIN. Toute la mise en page
 *     vit ici : `taille`, `approche`, `interligne` en sont ;
 *   • MONDE — où vit l'ANCRE de la boîte (`bx`, `by`), parce qu'un bloc de texte
 *     doit rester sur son dessin quand on pane et zoome.
 *
 * La distinction LIEU / LONGUEUR compte autant que l'unité, et c'est elle qui
 * décide du rebasage : `bx` et `by` sont des LIEUX (donc `shiftTexte` les
 * décale), `bl` est une LONGUEUR exprimée en monde (donc une translation ne la
 * touche pas — elle n'a rien à faire dans la boucle de rebasage).
 *
 * Le pont entre les deux derniers est `zoomBase`, figé à l'ouverture de la
 * composition : c'est le `drawZoom` que les traits recevront. Le figer est ce
 * qui fait qu'un zoom EN COURS de saisie ne change pas la taille du texte —
 * il le rapproche, exactement comme il rapproche l'encre déjà posée.
 *
 * ────────────────────── LE MODE TEXTE EST UN ÉTAT (règle UX) ────────────────
 *
 * Indicateur : la boîte, son curseur, le bouton allumé, le panneau ouvert.
 * Sorties : « Terminé », « Annuler », `Échap`, et un clic HORS de la boîte.
 * Étanchéité dans les deux sens, et c'est mesuré au banc : un posé en mode
 * texte ne pose JAMAIS de trait (`texteSaisir` consomme tout), et hors du mode
 * le clavier ne vole rien (le gestionnaire sort sur `composition === null`).
 */

// ─────────────────────────────── le modèle ───────────────────────────────────

export type Alignement = 'gauche' | 'centre' | 'droite' | 'justifie'

/**
 * Les RÉGLAGES DE STYLE — la seule chose de ce module qui soit persistée. Ce
 * sont des réglages d'outil au même titre que la couleur d'un guide, et
 * Procreate les mémorise aussi par canevas.
 */
export interface EtatTexte {
  /** Clef de la fonte (`police.ts`), pas un index : une fonte importée en plus
   * décalerait tous les suivants. */
  policeCle: string
  /** Corps, en px de DESSIN. */
  taille: number
  /** APPROCHE (le *Tracking* du handbook) : espacement de TOUTES les lettres,
   * en millièmes d'em — l'unité typographique, invariante à la taille. */
  approche: number
  /** INTERLIGNE (*Leading*) : multiplicateur de la hauteur de ligne naturelle
   * de la fonte. 1 = ce que la fonte demande. */
  interligne: number
  /** LIGNE DE BASE (*Baseline*) : décalage vertical du bloc, en px de dessin. */
  ligneBase: number
  /** Opacité de l'encre posée. */
  opacite: number
  alignement: Alignement
  souligne: boolean
  majuscules: boolean
  /**
   * ÉPAISSEUR DU CONTOUR, en px de dessin. Ce curseur n'est PAS dans le
   * handbook : chez Procreate le texte est plein et *Outline* est un booléen.
   * Chez nous tout est contour (décision E), donc son épaisseur est le réglage
   * qui décide de l'allure — l'omettre laisserait un seul rendu possible.
   */
  epaisseur: number
}

const USINE: Required<EtatTexte> = {
  policeCle: '',
  taille: 64,
  approche: 0,
  interligne: 1,
  ligneBase: 0,
  opacite: 1,
  alignement: 'gauche',
  souligne: false,
  majuscules: false,
  epaisseur: 2,
}

/** Bornes EXPORTÉES : les réglages se lisent au modèle, jamais sur les
 * attributs d'un `<input>` — deux vérités divergeraient (motif `GUIDES_BORNES`). */
export const TEXTE_BORNES = {
  taille: { min: 6, max: 800 },
  approche: { min: -200, max: 400 },
  interligne: { min: 0.5, max: 3 },
  ligneBase: { min: -400, max: 400 },
  opacite: { min: 0.05, max: 1 },
  epaisseur: { min: 0.5, max: 24 },
  /** CRÉNAGE d'une paire, en millièmes d'em (le curseur *Kerning*). */
  crenage: { min: -500, max: 500 },
} as const

const etat: EtatTexte = { ...USINE }

/** Longueur MAXIMALE d'un bloc. Un plafond sur la grandeur qui pilote le COÛT
 * (leçon n°74) : chaque caractère devient un à trois traits du document, et un
 * collage de dix mille signes en ferait vingt mille d'un coup. */
const TEXTE_MAX = 1000

/**
 * LA COMPOSITION EN COURS — transitoire, jamais persistée. `null` = le mode
 * texte est éteint, et c'est la comparaison sur laquelle sortent le
 * gestionnaire de clavier, `texteSaisir` et le tracé de l'overlay.
 */
interface Composition {
  texte: string
  /** Index du curseur, dans `texte` (unités UTF-16). */
  caret: number
  /** Coin HAUT-GAUCHE de la boîte, en MONDE — celui du nœud `nd`. */
  bx: number
  by: number
  /** Largeur de la boîte, en MONDE — du nœud `nd`. */
  bl: number
  /** Zoom figé à l'ouverture — le `drawZoom` des traits à venir, dans les
   * unités du nœud `nd` (son zoom LOCAL). */
  zoomBase: number
  /**
   * LE NŒUD DONT `bx`, `by`, `bl` ET `zoomBase` PORTENT LES UNITÉS (A53) — celui
   * de la caméra au posé qui a ouvert la boîte, et celui où les traits
   * naîtront. Rangée à la racine, une boîte ouverte à ×10²⁰ s'y effondrait
   * (l'ulp de la racine y vaut 5,7·10⁶ px) et son mémo, clé sur la pose
   * composée, ne voyait pas un pan (leçon n°179). `0` pour la façade et le
   * banc, qui parlent en unités de racine.
   */
  nd: number
  /**
   * CRÉNAGES par paire (le curseur *Kerning* du handbook, qui agit « entre deux
   * lettres précises »). Clef = index de CARET, c'est-à-dire l'espace AVANT ce
   * caractère ; valeur = millièmes d'em. Les clefs suivent les insertions et
   * les effacements : sans ça, taper une lettre au début décalerait tous les
   * crénages du bloc d'un cran, en silence.
   */
  crenages: Map<number, number>
}

let composition: Composition | null = null

// ───────────────────────────── l'état du module ──────────────────────────────

const gfx = new Graphics()
let hote: TexteHote | null = null
let panneauOuvert = false
/** Rayon de SAISIE d'un nœud, en px écran — la valeur du socle de guides. */
const PRISE = 20
/** Demi-période du clignotement du curseur (ms). */
const CLIGNE_MS = 530
/** Le curseur est-il VISIBLE dans la frame courante ? */
let caretVisible = true
let cligneTimer: ReturnType<typeof setInterval> | null = null
/** Geste de boîte EN COURS. Un seul à la fois, filtré par `pointerId` ; les
 * écouteurs vivent sur `window` et se retirent à TOUTES les sorties (motif par
 * geste de `rowdrag.ts`, leçon n°71). */
let geste: { pid: number; fin: () => void } | null = null
let prise: 'boite' | 'gauche' | 'droite' | null = null

export interface TexteHote {
  gesteActif(): boolean
  toast(msg: string): void
  /** La frame courante est périmée. */
  repeindre(): void
  /** Marque les réglages comme sales — l'hôte les persiste par son chemin
   * débouncé. */
  enregistrer(): void
  /** Couleur d'encre ACTIVE (hex) — celle de la palette, comme Procreate qui
   * crée son texte « dans la couleur active ». */
  couleur(): string
  /** Zoom courant, lu une fois à l'ouverture de la composition. */
  zoom(): number
  /**
   * POSE le bloc : N traits ordinaires, UN seul pas d'undo. Rend le nombre de
   * traits créés, ou `-1` si l'hôte a refusé (calque verrouillé, invisible…) —
   * un refus laisse la composition OUVERTE, sinon le texte serait perdu sans
   * que rien ne l'ait posé.
   */
  poser(traits: TraitTexte[], drawZoom: number, couleur: string, alpha: number, epaisseur: number, nd: number): number
}

/** Un contour prêt à devenir un `StrokeRec`. L'origine est en MONDE (celui du
 * nœud de la composition, qui accompagne les traits jusqu'à `poser`), les points
 * en px de dessin RELATIFS au premier — exactement le contrat de `addStroke`. */
export interface TraitTexte {
  ox: number
  oy: number
  /** Triplets `x, y, rayon` (px de dessin) ; le rayon est le 3ᵉ canal que
   * `bakedRadius` fait lire comme la largeur FINALE (leçon n°59). */
  points: Float32Array
}

// ──────────────────────────── le registre de polices ─────────────────────────

/** Les fontes EMBARQUÉES. DejaVu réduit aux ~230 caractères latins par un
 * script de chantier (2,8 Mo → 176 Ko, glyphes prouvés identiques à
 * l'original) ; licence DejaVu, libre de redistribution. */
const EMBARQUEES = [
  'DejaVuSans',
  'DejaVuSans-Bold',
  'DejaVuSans-Oblique',
  'DejaVuSerif',
  'DejaVuSansMono',
] as const

const polices: Police[] = []
let chargement: Promise<void> | null = null
let policesPretes = false
/** Ce que le chargement a REFUSÉ, nommé — une liste courte sans explication est
 * indiscernable d'un bug (leçon n°64). */
const refusPolices: string[] = []
/** Familles déjà déclarées à `FontFace` : l'aperçu du nom d'une police DANS sa
 * police (le patron du handbook) est du CSS, et il ne sert qu'à ça — le rendu
 * vectoriel ne doit rien au navigateur. */
const cssDeclarees = new Set<string>()

function nomCss(p: Police): string {
  return `encre-${p.cle.replace(/[^a-z0-9]+/gi, '-')}`
}

/**
 * Déclare la fonte au CSS pour l'aperçu. Échoue en silence PAR CHOIX : si le
 * navigateur refuse nos octets, la liste perd sa coquetterie mais le texte
 * vectoriel, lui, est intact — et il ne passe pas par là.
 */
function declarerCss(p: Police): void {
  if (cssDeclarees.has(p.cle) || typeof FontFace === 'undefined') return
  cssDeclarees.add(p.cle)
  try {
    const ff = new FontFace(nomCss(p), p.octets)
    void ff.load().then(
      (f) => {
        document.fonts.add(f)
        majPanneau()
      },
      () => {
        /* aperçu CSS indisponible pour cette fonte : sans conséquence */
      },
    )
  } catch {
    /* idem */
  }
}

function enregistrerPolices(liste: Police[]): void {
  for (const p of liste) {
    polices.push(p)
    declarerCss(p)
  }
}

/**
 * Charge les fontes embarquées, une seule fois, À LA PREMIÈRE ENTRÉE dans le
 * mode texte. Un `fetch` au boot coûterait 176 Ko à quelqu'un qui ne tape
 * jamais une lettre — et la règle n°1 du projet est que rien ne ralentisse le
 * premier trait.
 */
function chargerEmbarquees(): Promise<void> {
  if (chargement !== null) return chargement
  /**
   * Les cinq requêtes partent ENSEMBLE mais s'inscrivent DANS L'ORDRE DE LA
   * LISTE, et ce n'est pas de la coquetterie : `polices[0]` est la fonte par
   * défaut, et inscrire à la complétion la faisait dépendre de la latence
   * réseau — mesuré au banc, le défaut tombait tantôt sur « DejaVu Sans »,
   * tantôt sur « DejaVu Sans Bold ». Un réglage par défaut qui change d'une
   * ouverture à l'autre est un état sans cause.
   */
  chargement = Promise.all(
    EMBARQUEES.map(async (nom) => {
      try {
        // Résolue contre `document.baseURI` et non contre l'URL courante : le
        // banc ouvre la page avec `?seed=1`, et une adresse relative nue y
        // resterait juste par accident.
        const r = await fetch(new URL(`polices/${nom}.ttf`, document.baseURI))
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return { nom, lu: lirePolice(await r.arrayBuffer(), nom) }
      } catch (e) {
        return { nom, lu: { erreur: (e as Error).message } }
      }
    }),
  ).then((resultats) => {
    for (const { nom, lu } of resultats) {
      if (estRefus(lu)) refusPolices.push(`${nom} : ${lu.erreur}`)
      else enregistrerPolices(lu)
    }
    policesPretes = true
    // Le réglage persisté peut nommer une fonte IMPORTÉE, qui ne survit pas à
    // la session (réserve assumée) : on retombe alors sur la première
    // embarquée, en le DISANT plutôt qu'en changeant de police en silence.
    if (etat.policeCle !== '' && trouverPolice(etat.policeCle) === null) {
      hote?.toast(`Police « ${etat.policeCle} » absente de cette session — police par défaut`)
      etat.policeCle = ''
    }
    majPanneau()
    hote?.repeindre()
  })
  return chargement
}

/**
 * LES POLICES EMBARQUÉES, PRÊTES — rendue pour la façade (sous-projet 1).
 *
 * Elle doit ATTENDRE avant de poser du texte : `poserLeBloc` refuse tant que
 * les fontes ne sont pas là, et un refus rendu au modèle doit être une vraie
 * impossibilité, pas une course perdue au premier appel. Aucun second chemin de
 * chargement : c'est la MÊME promesse, mémoïsée, que celle qu'`ouvrirTexte`
 * lance sans l'attendre.
 */
export function preparerPolices(): Promise<void> {
  return chargerEmbarquees()
}

function trouverPolice(cle: string): Police | null {
  for (const p of polices) if (p.cle === cle) return p
  return null
}

/** La fonte COURANTE, ou `null` tant que rien n'est chargé. Le repli est la
 * première embarquée : un réglage vide n'est pas une avarie, c'est l'état
 * initial. */
function policeCourante(): Police | null {
  if (etat.policeCle !== '') {
    const p = trouverPolice(etat.policeCle)
    if (p !== null) return p
  }
  return polices[0] ?? null
}

/**
 * IMPORT d'un fichier de fonte (glisser-déposer, ou le bouton du panneau).
 * Rend le nombre de faces ajoutées ; zéro veut dire refus, et le refus a été
 * DIT.
 */
export async function importerPolice(fichier: File): Promise<number> {
  await chargerEmbarquees()
  let octets: ArrayBuffer
  try {
    octets = await fichier.arrayBuffer()
  } catch (e) {
    hote?.toast(`Lecture impossible : ${(e as Error).message}`)
    return 0
  }
  /**
   * SOUS `try`, et c'est le chemin qui en avait le plus besoin : le
   * glisser-déposer est la seule porte par laquelle des octets ÉTRANGERS
   * entrent, et c'était la seule qui n'était pas protégée — les fontes
   * embarquées, elles, l'étaient (voir `chargerEmbarquees`). L'ordre du risque
   * était inversé. Sans lui, un fichier piégé rejetait une promesse que
   * personne n'attrapait : pas de toast, pas de refus nommé, rien (leçon n°64).
   */
  let lu: ReturnType<typeof lirePolice>
  try {
    lu = lirePolice(octets, `import:${fichier.name}`)
  } catch (e) {
    hote?.toast(`« ${fichier.name} » — fichier illisible (${(e as Error).message})`)
    return 0
  }
  if (estRefus(lu)) {
    hote?.toast(`« ${fichier.name} » — ${lu.erreur}`)
    return 0
  }
  // Un même fichier déposé deux fois ne doit pas doubler la liste : la clef
  // porte le nom du fichier, donc l'ancienne face est REMPLACÉE.
  const nouvelles: Police[] = []
  for (const p of lu) {
    const i = polices.findIndex((q) => q.cle === p.cle)
    if (i >= 0) polices.splice(i, 1)
    nouvelles.push(p)
  }
  enregistrerPolices(nouvelles)
  etat.policeCle = nouvelles[0]!.cle
  hote?.enregistrer()
  majPanneau()
  hote?.repeindre()
  hote?.toast(
    nouvelles.length === 1
      ? `Police « ${nouvelles[0]!.famille} ${nouvelles[0]!.style} » importée`
      : `${nouvelles.length} faces importées de « ${fichier.name} »`,
  )
  return nouvelles.length
}

// ──────────────────────── relecture défensive des réglages ───────────────────

const estNombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const borner = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v)

/**
 * VALIDATION PAR CHAMP, dérivée de la STRUCTURE (leçon n°79) : le type mappé
 * oblige `tsc` à couvrir chaque membre, et `chargerTexte` itère les clefs de
 * CETTE table. Un champ ajouté au modèle et oublié ici ne compile pas ; un
 * champ absent du disque est NOMMÉ puis remplacé par son usine (leçon n°80).
 */
const VALIDE: { [K in keyof Required<EtatTexte>]: (v: unknown) => EtatTexte[K] | null } = {
  policeCle: (v) => (typeof v === 'string' && v.length <= 200 ? v : null),
  taille: (v) => (estNombre(v) ? borner(v, TEXTE_BORNES.taille.min, TEXTE_BORNES.taille.max) : null),
  approche: (v) => (estNombre(v) ? borner(v, TEXTE_BORNES.approche.min, TEXTE_BORNES.approche.max) : null),
  interligne: (v) =>
    estNombre(v) ? borner(v, TEXTE_BORNES.interligne.min, TEXTE_BORNES.interligne.max) : null,
  ligneBase: (v) => (estNombre(v) ? borner(v, TEXTE_BORNES.ligneBase.min, TEXTE_BORNES.ligneBase.max) : null),
  opacite: (v) => (estNombre(v) ? borner(v, TEXTE_BORNES.opacite.min, TEXTE_BORNES.opacite.max) : null),
  alignement: (v) => (v === 'gauche' || v === 'centre' || v === 'droite' || v === 'justifie' ? v : null),
  souligne: (v) => (typeof v === 'boolean' ? v : null),
  majuscules: (v) => (typeof v === 'boolean' ? v : null),
  epaisseur: (v) => (estNombre(v) ? borner(v, TEXTE_BORNES.epaisseur.min, TEXTE_BORNES.epaisseur.max) : null),
}

/** Version du schéma, et la date de naissance de chaque champ : un champ
 * manquant n'est une anomalie que si l'enregistrement PRÉTEND être assez récent
 * pour le porter (le motif de `DEPUIS` dans `guides.ts`). */
const SCHEMA = 1
const DEPUIS: { [K in keyof Required<EtatTexte>]: number } = {
  policeCle: 1,
  taille: 1,
  approche: 1,
  interligne: 1,
  ligneBase: 1,
  opacite: 1,
  alignement: 1,
  souligne: 1,
  majuscules: 1,
  epaisseur: 1,
}

/**
 * GARDE AU TYPE : `EtatTexte` doit rester PLAT — que des primitives.
 *
 * C'est cette platitude, et rien d'autre, qui fait de `{ ...etat }` une copie
 * COMPLÈTE. `guides.ts` a payé la leçon deux fois avec son tableau `pf` : un
 * champ non primitif sort par RÉFÉRENCE, et l'appelant (persistance, `.encre`,
 * banc) tient alors un fil sur l'état vivant du module — pire, une valeur
 * d'usine partagée devient mutable pour toute la session.
 *
 * Un champ tableau ou objet ajouté au modèle NE COMPILE PAS ici. Le jour où il
 * en faudra un, ce sera un signal, pas un accident : il devra être copié
 * explicitement dans `etatTexte()`.
 *
 * Elle est PLUS STRICTE que sa description, et c'est un service rendu à la
 * tranche suivante : un champ simplement OPTIONNEL casse aussi (`string |
 * undefined` n'est pas assignable). Autrement dit, tout réglage neuf doit
 * porter une valeur d'usine — ce que la relecture défensive exige déjà de son
 * côté. La garde dit donc « plat ET total », pas seulement « plat ».
 */
const PLAT: Record<keyof EtatTexte, string | number | boolean> = etat

/**
 * LA PORTE UNIQUE de sortie de l'état — le pendant d'`etatGuides()`.
 *
 * Toutes les lectures passent par elle (enregistrement disque, `.encre`, banc)
 * plutôt que d'étaler `etat` chacune de son côté : à quatre portes, la copie
 * profonde finit par manquer à l'une d'elles, et c'est exactement l'histoire de
 * `pf` dans le module voisin.
 */
function etatTexte(): EtatTexte {
  return { ...etat }
}

/** Les réglages sont-ils ceux de l'usine ? Dérivé de la STRUCTURE, jamais d'une
 * seconde liste (leçon n°79) — c'est ce qui garantit qu'un document sans texte
 * n'écrit AUCUNE clef, donc pèse exactement ce qu'il pesait avant la tranche.
 * Il lit par `PLAT`, la vue typée du même objet : la garde ci-dessus reste ainsi
 * VIVANTE (une garde que personne n'atteint n'est pas une protection, n°58). */
function memeQueUsine(): boolean {
  for (const clef of Object.keys(VALIDE) as (keyof EtatTexte)[]) {
    if (PLAT[clef] !== USINE[clef]) return false
  }
  return true
}

export function texteEnregistrement(): (EtatTexte & { v: number }) | undefined {
  if (memeQueUsine()) return undefined
  return { v: SCHEMA, ...etatTexte() }
}

/**
 * Relit l'enregistrement d'un document. Rend les avertissements plutôt que de
 * les crier : l'appelant sait s'il lit un disque (console) ou un fichier
 * (bilan d'import). Absent → l'usine, SANS avertissement.
 */
export function chargerTexte(brut: unknown): string[] {
  const av: string[] = []
  Object.assign(etat, USINE)
  memo = null
  if (brut === null || brut === undefined) {
    majPanneau()
    return av
  }
  if (typeof brut !== 'object') {
    majPanneau()
    return ['texte : enregistrement illisible — réglages d’usine']
  }
  const o = brut as Record<string, unknown>
  const version = estNombre(o.v) ? o.v : 1
  for (const clef of Object.keys(VALIDE) as (keyof EtatTexte)[]) {
    if (!(clef in o)) {
      if (Object.keys(o).length > 0 && version >= DEPUIS[clef]) {
        av.push(`texte : champ « ${clef} » absent — valeur d’usine`)
      }
      continue
    }
    const v = VALIDE[clef](o[clef])
    if (v === null) {
      av.push(`texte : champ « ${clef} » illisible (${citer(o[clef])}) — valeur d’usine`)
      continue
    }
    ;(etat as unknown as Record<string, unknown>)[clef] = v
  }
  majPanneau()
  return av
}

/**
 * LE REBASAGE — la ligne obligatoire, sixième application du motif (repères
 * 7.5, cadre d'export 7.8, image de référence 7.9, axe des guides 8.1, points
 * de fuite 8.4, boîte de texte ici).
 *
 * Une composition ouverte est le SEUL détenteur de coordonnées monde de ce
 * module : les réglages, eux, sont des longueurs et des ratios, que le rebasage
 * (une translation) ne touche pas.
 */
export function shiftTexte(dx: number, dy: number): void {
  // Le rebasage translate le monde de la RACINE : une boîte ouverte dans un
  // autre nœud y est invariante (A53, le filtre des traits profonds).
  if (composition === null || composition.nd !== 0) return
  composition.bx -= dx
  composition.by -= dy
  memo = null
}

/**
 * OUBLIER le texte — appelé au teardown de document (`viderDocument`, le siège
 * qui couvre la bascule de Galerie ET l'import `.encre`). Une composition
 * ouverte sur A n'a rien à faire sur B, et ses coordonnées y désigneraient un
 * endroit arbitraire (origines flottantes indépendantes).
 */
export function oublierTexte(): void {
  fermerComposition()
  Object.assign(etat, USINE)
  memo = null
  majPanneau()
}

// ───────────────────────────── la mise en page ───────────────────────────────

/** Une position de glyphe, en px de DESSIN, origine = coin haut-gauche de la
 * boîte, `y` vers le BAS (le sens de l'écran). */
interface PoseGlyphe {
  gid: number
  x: number
  /** Ligne de base. */
  y: number
}

interface LigneMise {
  x0: number
  y: number
  largeur: number
}

interface Mise {
  poses: PoseGlyphe[]
  lignes: LigneMise[]
  /**
   * Caractères qui N'EXISTENT PAS dans la fonte courante (gid 0). Les fontes
   * embarquées sont réduites à ~230 signes latins : du cyrillique, du grec ou
   * du japonais tapé dedans ne produit RIEN — et « rien » est indiscernable
   * d'un bug de saisie (leçon n°64). On les COMPTE ici pour pouvoir le dire.
   */
  absents: number
  hauteur: number
  /** Abscisse du curseur pour chaque index `0..n`, en px de dessin. */
  caretX: Float64Array
  /** Index de ligne de chaque position de curseur. */
  caretLigne: Int32Array
  /** Le texte tel qu'il a été COMPOSÉ (majuscules appliquées). */
  rendu: string
}

const MISE_VIDE: Mise = {
  poses: [],
  lignes: [],
  absents: 0,
  hauteur: 0,
  caretX: new Float64Array(1),
  caretLigne: new Int32Array(1),
  rendu: '',
}

/**
 * MAJUSCULES à longueur CONSTANTE. `'ß'.toUpperCase()` rend « SS » : appliquer
 * `toUpperCase` au bloc entier changerait sa longueur, et tous les index de
 * curseur et de crénage désigneraient alors autre chose. On majuscule caractère
 * par caractère et on garde l'original quand la longueur bouge — la lettre
 * reste minuscule, ce qui est visible, plutôt qu'un curseur qui se décale, ce
 * qui ne l'est pas.
 */
function majuscule(c: string): string {
  const u = c.toUpperCase()
  return u.length === c.length ? u : c
}

/**
 * Compose le bloc. Tout est en px de DESSIN ; `largeur` est la largeur utile de
 * la boîte, dans la même unité.
 *
 * Le retour à la ligne est GLOUTON aux espaces, avec césure forcée quand un mot
 * seul dépasse la boîte — sans elle, un mot trop long sortirait indéfiniment de
 * la boîte au lieu de s'y plier, et le nœud de redimensionnement n'aurait plus
 * d'effet visible.
 */
function composer(texte: string, largeur: number, p: Police | null): Mise {
  // COMPTEUR DE TRAVAIL, écrit à l'endroit MÊME où le travail se fait : c'est
  // la seule façon pour un banc de prouver « une frappe = une composition »
  // sans recalculer sa propre arithmétique (leçon n°46). Une incrémentation.
  texteStats.compositions++
  if (p === null || texte === '') {
    return { ...MISE_VIDE, caretX: new Float64Array(texte.length + 1), caretLigne: new Int32Array(texte.length + 1), rendu: texte }
  }
  const s = etat.taille / p.upem
  const hLigne = (p.ascender - p.descender + p.lineGap) * s * etat.interligne
  const ascent = p.ascender * s
  const approche = (etat.approche / 1000) * etat.taille
  const n = texte.length
  const rendu = etat.majuscules ? Array.from(texte, majuscule).join('') : texte
  // Avance de chaque caractère, crénage de paire compris (le crénage est un
  // espace AVANT le caractère, donc il appartient à son avance de gauche).
  let absents = 0
  const av = new Float64Array(n)
  const gids = new Int32Array(n)
  const kern = new Float64Array(n + 1)
  const cren = composition?.crenages
  if (cren !== undefined) {
    for (const [i, v] of cren) if (i >= 0 && i <= n) kern[i] = (v / 1000) * etat.taille
  }
  for (let i = 0; i < n; i++) {
    const c = rendu.charCodeAt(i)
    if (c === 10) {
      gids[i] = -1
      av[i] = 0
      continue
    }
    const g = p.gid(rendu.codePointAt(i) ?? c)
    gids[i] = g
    // gid 0 = `.notdef` : ce caractère n'existe pas dans cette fonte. On le
    // COMPTE (le panneau et le posé le disent) au lieu de le laisser
    // disparaître — un caractère tapé qui ne produit rien, sans un mot, est
    // exactement le succès indiscernable d'un échec de la leçon n°64.
    if (g === 0) absents++
    av[i] = p.avance(g) * s + approche
  }
  // Découpe en lignes : d'abord les retours DURS, puis le repli glouton.
  const debuts: number[] = [0]
  const fins: number[] = []
  let i = 0
  let curDebut = 0
  let x = 0
  let dernierEspace = -1
  while (i < n) {
    if (gids[i] === -1) {
      fins.push(i)
      i++
      curDebut = i
      debuts.push(curDebut)
      x = 0
      dernierEspace = -1
      continue
    }
    const w = av[i]! + kern[i]!
    if (x + w > largeur && i > curDebut) {
      if (dernierEspace >= 0) {
        fins.push(dernierEspace)
        i = dernierEspace + 1
        // Les espaces en tête de ligne suivante ne se voient pas : les manger
        // évite une ligne qui commence par un creux.
        while (i < n && rendu.charCodeAt(i) === 32) i++
        curDebut = i
        debuts.push(curDebut)
        x = 0
        dernierEspace = -1
        continue
      }
      // Césure forcée : le mot seul est plus large que la boîte.
      fins.push(i)
      curDebut = i
      debuts.push(curDebut)
      x = w
      i++
      continue
    }
    if (rendu.charCodeAt(i) === 32) dernierEspace = i
    x += w
    i++
  }
  fins.push(n)

  const poses: PoseGlyphe[] = []
  const lignes: LigneMise[] = []
  const caretX = new Float64Array(n + 1)
  const caretLigne = new Int32Array(n + 1)
  for (let l = 0; l < debuts.length; l++) {
    const d = debuts[l]!
    const f = fins[l] ?? n
    const y = ascent + l * hLigne + etat.ligneBase
    // Largeur SANS les espaces de fin : sinon un alignement centré ou à droite
    // se décalerait de l'espace invisible qui termine la ligne.
    let fin = f
    while (fin > d && rendu.charCodeAt(fin - 1) === 32) fin--
    let w = 0
    for (let k = d; k < fin; k++) w += av[k]! + kern[k]!
    // JUSTIFIÉ : l'excédent se répartit sur les espaces INTÉRIEURS, et jamais
    // sur la dernière ligne d'un paragraphe (elle serait étirée sans raison).
    let bonus = 0
    let espaces = 0
    const derniereDuParagraphe = f === n || gids[f] === -1
    if (etat.alignement === 'justifie' && !derniereDuParagraphe) {
      for (let k = d; k < fin; k++) if (rendu.charCodeAt(k) === 32) espaces++
      if (espaces > 0 && largeur > w) bonus = (largeur - w) / espaces
    }
    const x0 =
      etat.alignement === 'centre'
        ? (largeur - w) / 2
        : etat.alignement === 'droite'
          ? largeur - w
          : 0
    let cx = x0
    for (let k = d; k <= f; k++) {
      if (k <= n) {
        caretX[k] = cx
        caretLigne[k] = l
      }
      if (k === f) break
      cx += kern[k]!
      if (k < fin) {
        if (gids[k]! > 0) poses.push({ gid: gids[k]!, x: cx, y })
        cx += av[k]!
        if (bonus > 0 && rendu.charCodeAt(k) === 32) cx += bonus
      }
    }
    lignes.push({ x0, y, largeur: bonus > 0 ? largeur : w })
  }
  return {
    poses,
    lignes,
    absents,
    hauteur: debuts.length * hLigne + Math.abs(etat.ligneBase),
    caretX,
    caretLigne,
    rendu,
  }
}

/** La mise en page de la composition courante, en px de dessin. */
function miseCourante(): Mise {
  const c = composition
  if (c === null) return MISE_VIDE
  return composer(c.texte, c.bl * c.zoomBase, policeCourante())
}

// ───────────────────────── contours → traits ordinaires ──────────────────────

/**
 * TOLÉRANCE D'APLATISSEMENT des courbes de glyphe, en px de DESSIN.
 *
 * Le moteur a un LOD : la recuisson raffine les DISQUES du ruban au zoom, mais
 * la ligne centrale, elle, est figée au moment de la pose (ce sont les
 * `points[]` du trait). Une courbe aplatie trop grossièrement montrerait donc
 * des facettes PERMANENTES à fort zoom — la leçon n°5 (« toute finesse fixe
 * casse à un certain zoom ») prise par son autre bout : ici la finesse ne peut
 * pas être adaptative, donc elle doit être choisie pour le zoom où l'on
 * regardera. 0,004 px de dessin, c'est 0,4 px d'écart à un zoom ×100 sur le
 * texte — sous l'échantillonnage MSAA.
 */
const TOL_DESSIN = 0.004

/**
 * Le bloc COMPOSÉ, prêt à poser. Chaque contour de chaque glyphe devient UN
 * trait ; le souligné en devient un de plus par ligne.
 *
 * Les coordonnées sortent en px de DESSIN relatives au premier point du
 * contour, avec l'origine MONDE de ce point — c'est-à-dire exactement ce
 * qu'`addStroke` attend, et sans qu'aucune conversion ne reste à faire chez
 * l'appelant (les unités se convertissent là où elles sont connues, leçon n°50).
 */
function traitsDuBloc(): TraitTexte[] {
  const c = composition
  const p = policeCourante()
  if (c === null || p === null) return []
  const mise = miseCourante()
  const s = etat.taille / p.upem
  const rayon = etat.epaisseur / 2
  // Tolérance EN UNITÉS DE FONTE : `s` vaut des px de dessin par unité de
  // fonte, donc la diviser convertit dans le bon sens (leçon n°50).
  const tol = TOL_DESSIN / s
  const out: TraitTexte[] = []
  const inv = 1 / c.zoomBase
  for (const pose of mise.poses) {
    const g = p.glyphe(pose.gid, tol)
    for (const ct of g.contours) {
      const n = ct.length >> 1
      if (n < 3) continue
      // Les contours de fonte ont `y` vers le HAUT ; l'écran et les points d'un
      // trait l'ont vers le BAS. Le signe se retourne ICI, une seule fois.
      const x0 = pose.x + ct[0]! * s
      const y0 = pose.y - ct[1]! * s
      const pts = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) {
        pts[i * 3] = pose.x + ct[i * 2]! * s - x0
        pts[i * 3 + 1] = pose.y - ct[i * 2 + 1]! * s - y0
        pts[i * 3 + 2] = rayon
      }
      out.push({ ox: c.bx + x0 * inv, oy: c.by + y0 * inv, points: pts })
    }
  }
  if (etat.souligne) {
    const yU = -p.souligneY * s
    const ep = Math.max(p.souligneEpaisseur * s, 1)
    for (const l of mise.lignes) {
      if (l.largeur <= 0) continue
      // Le souligné est un SEGMENT plein (deux points, rayon = demi-épaisseur),
      // pas un rectangle en contour : un rectangle dessiné en contour donnerait
      // deux traits parallèles, ce que personne n'appelle un souligné.
      const pts = new Float32Array(6)
      pts[0] = 0
      pts[1] = 0
      pts[2] = ep / 2
      pts[3] = l.largeur
      pts[4] = 0
      pts[5] = ep / 2
      out.push({ ox: c.bx + l.x0 * inv, oy: c.by + (l.y + yU) * inv, points: pts })
    }
  }
  return out
}

// ──────────────────────────────── l'overlay ──────────────────────────────────

/**
 * Mémo d'invariance (leçon n°51) : ce que `gfx` contient DÉJÀ. La clef porte
 * TOUTES les grandeurs dont le tracé dépend — le texte, les réglages, la boîte,
 * le curseur (et son clignotement), et le repère écran.
 */
let memo: {
  texte: string
  caret: number
  cligne: boolean
  bx: number
  by: number
  bl: number
  reglages: string
  crenages: number
  couleur: string
  /** La pose LOCALE de la caméra et son nœud, plus le nœud de la boîte (A53) :
   * à ×10²⁰ un pan ne change pas un bit de la pose composée (leçon n°179). À la
   * racine, les mêmes champs qu'avant, au bit. */
  cx: number
  cy: number
  zoom: number
  node: number
  nd: number
  cangle: number
  vw: number
  vh: number
} | null = null

/**
 * LA VUE DU NŒUD DE LA BOÎTE (A53) — posée par `poserVueTexte`, lue par
 * `ecranTexteX/Y`. Le montage du lasso et du cadre de sélection : UN
 * `poserVue` par tracé ou par saisie, jamais par sommet (hors du nœud de la
 * caméra, `table.chaine` alloue).
 */
let tvX = 0
let tvY = 0
let tvZ = 1
/** Faux si le nœud de la boîte n'est pas dans la chaîne de la caméra, ou si son
 * zoom déborde : l'appelant s'abstient (rien n'est tracé, rien n'est visé). */
function poserVueTexte(cam: Camera, nd: number): boolean {
  if (!cam.poserVue(nd) || !Number.isFinite(cam.vueZoom)) return false
  tvX = cam.vueX
  tvY = cam.vueY
  tvZ = cam.vueZoom
  return true
}
/** Un point du nœud de la boîte à l'écran. La MÊME expression que
 * `cam.worldToScreenX/Y`, opérande pour opérande : à la racine, `poserVue(0)`
 * recopie la pose et la boîte tombe au bit là où elle tombait. */
function ecranTexteX(cam: Camera, wx: number, wy: number): number {
  return (wx - tvX) * tvZ * cam.cosA - (wy - tvY) * tvZ * cam.sinA + cam.viewW / 2
}
function ecranTexteY(cam: Camera, wx: number, wy: number): number {
  return (wx - tvX) * tvZ * cam.sinA + (wy - tvY) * tvZ * cam.cosA + cam.viewH / 2
}
/** Tampon d'un contour de glyphe à l'écran, réutilisé d'un contour à l'autre. */
const contourEcran: number[] = []

/** Empreinte des réglages pour le mémo — dérivée de la STRUCTURE, jamais d'une
 * seconde énumération qui oublierait le champ suivant (leçon n°79). */
function empreinteReglages(): string {
  let out = ''
  for (const clef of Object.keys(VALIDE) as (keyof EtatTexte)[]) out += `${String(etat[clef])}|`
  return out
}

/** Compteurs de banc — l'instrument qui répond à « le mémo tient-il ? ». */
export const texteStats = {
  rebuilds: 0,
  dernierMs: 0,
  pireMs: 0,
  contours: 0,
  /** Coût de la DERNIÈRE composition (mise en page seule), en ms. */
  miseMs: 0,
  /** NOMBRE d'appels à `composer` depuis le chargement. Un compteur de TRAVAIL,
   * pas d'état : il sert à prouver qu'une frappe n'en déclenche qu'un seul. */
  compositions: 0,
  /**
   * ABSCISSE du repère de largeur d'encre effectivement TRACÉ à la dernière
   * frame (px de dessin, origine boîte), ou `null` s'il ne l'a pas été.
   *
   * C'est le dessinateur qui parle, écrit à l'endroit MÊME où la décision se
   * prend : la sonde ne peut donc pas dire autre chose que ce qui est à
   * l'écran. Un banc qui recalculerait la condition de son côté prouverait sa
   * propre arithmétique, pas le tracé (leçon n°46 — une sonde qui ment est
   * pire que pas de sonde).
   *
   * `null` couvre les TROIS cas de non-tracé, et ils ne se distinguent pas
   * ici : bloc vide, coïncidence avec le bord de colonne, mode fermé.
   *
   * ⚠️ Le caret n'en fait PAS partie, et c'est une décision mesurée : voir
   * `REPERE_PIED`. Une exclusion du caret a existé une heure, et elle éteignait
   * le repère dans le cas MÊME du constat — bloc mono-ligne qu'on vient de
   * taper, caret laissé où la frappe le pose. Toute doc qui énumère les cas de
   * `null` doit rester à jour : une sonde dont la doc énumère faux envoie le
   * prochain banc chercher un bug là où il y a une règle.
   */
  repereEncre: null as number | null,
}

export function texteOverlay(): Graphics {
  return gfx
}

/**
 * OÙ L'ENCRE S'ARRÊTE — l'abscisse du repère de largeur (constat n°20), en px
 * de dessin depuis le bord gauche de la colonne, ou `null` s'il n'y a rien à
 * borner.
 *
 * Les lignes de largeur nulle sont SAUTÉES et non comptées comme une fin
 * d'encre à `x0` : un retour à la ligne isolé produit une ligne vide dont le
 * `x0` dépend de l'alignement, et la retenir ferait sauter le repère d'un bord
 * à l'autre au premier ⏎. Même garde que le souligné, qui l'écrit déjà
 * (`if (l.largeur <= 0) continue`).
 *
 * Un bloc VIDE rend donc `null` par la même règle, sans cas particulier : zéro
 * ligne d'encre, zéro maximum. La vérité se lit sur la MISE EN PAGE, jamais sur
 * la chaîne saisie — « ␣␣␣ » n'est pas vide au sens du texte et l'est au sens de
 * l'encre, et c'est l'encre que le repère borne (leçon n°48).
 */
function finEncre(mise: Mise): number | null {
  let x: number | null = null
  for (const l of mise.lignes) {
    if (l.largeur <= 0) continue
    const fin = l.x0 + l.largeur
    if (x === null || fin > x) x = fin
  }
  return x
}

/** Le mode texte est-il ouvert ? Une comparaison — c'est le court-circuit que
 * tous les appelants testent en tête (leçon n°76). */
export function texteActif(): boolean {
  return composition !== null
}

const XBOITE = ACCENT_GPU
const XNOEUD = ACCENT_GPU

/**
 * LE REPÈRE DE LARGEUR D'ENCRE (constat n°20) — ses trois chiffres.
 *
 * Le cadre bleu ne montre pas le texte, il montre la COLONNE : `bl * zoomBase`
 * est posé à l'ouverture et ne bouge que par ses poignées, si bien que « O » et
 * « ONELOVE » donnent exactement le même rectangle. C'est son rôle — cette
 * largeur EST le retour à la ligne, la justification et l'alignement — mais
 * rien ne le disait, et Reda a demandé « la zone de dessin est très large,
 * non ? ». Ce qui manquait n'est pas de la géométrie, c'est un INDICATEUR
 * (règle UX de Reda : jamais d'état sans indicateur ni sortie).
 *
 * TEINTE : celle du cadre, `XBOITE`, et pas un littéral. Le secondaire se dit
 * par l'ALPHA, pas par une seconde couleur — et c'est ce qui le rend juste dans
 * les DEUX apparences sans rien connaître d'elles : un accent à 35 % se fond
 * vers le papier qu'il a derrière, clair ou sombre, là où un gris choisi pour le
 * papier clair deviendrait le plus contrasté des deux traits sur le sombre.
 * `jeton()` aurait été l'autre voie, mais `theme.ts` dit pourquoi ces couleurs-là
 * sont des entiers : elles sont posées sur des `Graphics` redessinés à la frame,
 * et un `getComputedStyle` n'a rien à y faire.
 */
/**
 * LE PIED DU REPÈRE — ce qui l'empêche d'être lu comme un caret.
 *
 * HISTOIRE, parce qu'elle a coûté deux passes et qu'elle est instructive.
 * `composer` pose `caretX[fin] = x0 + largeur` et `lignes[].largeur = largeur` :
 * sur un bloc mono-ligne qu'on vient de taper — l'état par défaut — le caret et
 * la fin d'encre sont le MÊME point, à 5·10⁻⁴ px près. Le repère se superposait
 * donc au caret ; or le caret CLIGNOTE et le repère non, si bien qu'à chaque
 * phase éteinte un fantôme restait allumé, débordant au-dessus et en dessous.
 * Ça ne se lisait pas comme un indicateur, ça se lisait comme un caret cassé.
 *
 * PREMIÈRE CORRECTION, ÉCARTÉE : éteindre le repère quand le caret est dessus.
 * La garde adverse l'a démolie AU RENDU, et elle avait raison — elle éteignait
 * le repère dans le cas MÊME du constat de Reda, et pendant la phase éteinte du
 * caret (530 ms sur 1060, la moitié du temps) l'image redevenait exactement
 * celle qui a produit sa question : le cadre large et vide, rien qui dise où
 * l'encre s'arrête. Un indicateur absent la moitié du temps dans le seul
 * scénario qui l'a motivé, c'est le succès indiscernable de l'échec (n°64).
 *
 * FAUSSE PISTE, à ne pas reprendre : ne tracer le repère que quand le caret est
 * éteint. Déroulé sur les deux phases, ça redonne EXACTEMENT l'image du défaut
 * d'origine — l'antiphase n'est pas une atténuation, elle en est la définition.
 *
 * CE QUI RÈGLE LA QUESTION AU LIEU DE L'ARBITRER : le conflit ne venait pas de
 * la POSITION mais de la FORME. Un segment vertical de la teinte du cadre EST
 * un caret ; le même segment avec un PIED ne l'est plus, quelle que soit la
 * phase de clignotement. La géométrie distingue là où l'alpha ne distinguait
 * pas. L'exclusion du caret disparaît avec le défaut qu'elle visait.
 *
 * Le pied part vers l'INTÉRIEUR de la boîte (vers la colonne), jamais vers
 * l'encre : il désigne le blanc qu'il borne. 6 px de mise en page, deux
 * `lineTo` de plus dans le même trait — mesuré ~5 ns.
 */
const REPERE_PIED = 6
const REPERE_ALPHA = 0.35
/** Plus fin que le cadre (1,5) : la hiérarchie se lit aussi à l'épaisseur. */
const REPERE_LARGEUR = 1
/**
 * DISTANCE MINIMALE AU BORD DE COLONNE, en px ÉCRAN — en deçà, le repère ne
 * borne plus rien, il ÉPAISSIT le cadre.
 *
 * En px d'écran et non de dessin, parce que « les deux traits se confondent »
 * est un fait d'écran : à fort zoom, deux px de dessin sont largement séparés,
 * et au dézoom la colonne entière tient dans quelques px. 3 px est la somme des
 * deux demi-épaisseurs (0,75 + 0,5) plus une marge — le seuil où les deux
 * traits cessent de se toucher.
 */
const REPERE_MIN_PX = 3

/**
 * Trace la boîte, le texte et le curseur pour la frame courante. Appelée à
 * CHAQUE frame par le ticker (le motif de `dessinerGuides`) : elle sort sur une
 * comparaison quand aucune composition n'est ouverte, et sur le mémo au repos.
 */
export function dessinerTexte(cam: Camera): void {
  const c = composition
  if (c === null) {
    if (memo !== null) {
      gfx.clear()
      memo = null
    }
    return
  }
  const m = memo
  const reglages = empreinteReglages()
  // La pose LOCALE de la caméra (cf. `memo.cx`) : à son propre nœud, `poserVue`
  // recopie trois champs, sans parcours ni allocation.
  cam.poserVue(cam.node)
  const camX = cam.vueX
  const camY = cam.vueY
  const camZ = cam.vueZoom
  if (
    m !== null &&
    m.texte === c.texte &&
    m.caret === c.caret &&
    m.cligne === caretVisible &&
    m.bx === c.bx &&
    m.by === c.by &&
    m.bl === c.bl &&
    m.reglages === reglages &&
    m.crenages === c.crenages.size &&
    m.couleur === couleurLue &&
    m.cx === camX &&
    m.cy === camY &&
    m.zoom === camZ &&
    m.node === cam.node &&
    m.nd === c.nd &&
    m.cangle === cam.angle &&
    m.vw === cam.viewW &&
    m.vh === cam.viewH
  ) {
    return
  }
  // Le nœud de la boîte hors de la chaîne de la caméra (on a dézoomé au-dessus
  // de lui) : rien n'est tracé — caché, pas faux ; il revient avec la caméra.
  // Le mémo nul redemande le tracé à la frame où il redevient joignable.
  if (!poserVueTexte(cam, c.nd)) {
    if (memo !== null) {
      gfx.clear()
      memo = null
    }
    // la boîte n'est pas à l'écran : le compagnon attend en haut au centre
    placerCompagnon(null, cam)
    return
  }
  const t0 = performance.now()
  gfx.clear()
  texteStats.contours = 0
  const p = policeCourante()
  const mise = miseCourante()
  // Le zoom du nœud de la boîte sur celui de l'ouverture : à la racine,
  // `cam.zoom / c.zoomBase`, au bit.
  const ech = tvZ / c.zoomBase
  const s = p === null ? 0 : etat.taille / p.upem
  // Un point de la mise en page (px de dessin, origine boîte) → l'écran, depuis
  // le nœud de la boîte (A53).
  const px = (X: number, Y: number): number => ecranTexteX(cam, c.bx + X / c.zoomBase, c.by + Y / c.zoomBase)
  const py = (X: number, Y: number): number => ecranTexteY(cam, c.bx + X / c.zoomBase, c.by + Y / c.zoomBase)
  /**
   * LA GARDE DU TRACÉ (A53, `trace.ts`) : une boîte ouverte à ×1 et regardée à
   * ×10⁸ a ses glyphes à des centaines de millions de px, et son trait (qui suit
   * le zoom : `etat.epaisseur × ech`) aussi large. Un contour hors garde est
   * rogné à la fenêtre ; une épaisseur ne dépasse jamais deux diagonales de la
   * vue (au-delà, elle couvrirait déjà tout ce que la vue montre de son
   * contour). Dans la garde, les appels d'avant, au bit.
   */
  const w = cam.viewW
  const h = cam.viewH
  const LARGEUR_MAX = 2 * Math.hypot(w, h)

  // ——— LE TEXTE, en contour, dans la couleur active ———
  if (p !== null && mise.poses.length > 0) {
    const tol = TOL_DESSIN / s
    const e = contourEcran
    for (const pose of mise.poses) {
      const g = p.glyphe(pose.gid, tol)
      for (const ct of g.contours) {
        const n = ct.length >> 1
        if (n < 3) continue
        e.length = n * 2
        for (let i = 0; i < n; i++) {
          const X = pose.x + ct[i * 2]! * s
          const Y = pose.y - ct[i * 2 + 1]! * s
          e[i * 2] = px(X, Y)
          e[i * 2 + 1] = py(X, Y)
        }
        if (tousTracables(e, n)) {
          gfx.moveTo(e[0]!, e[1]!)
          for (let i = 1; i < n; i++) gfx.lineTo(e[i * 2]!, e[i * 2 + 1]!)
        } else tracerPolyligneRognee(gfx, e, n, false, w, h)
        texteStats.contours++
      }
    }
    gfx.stroke({
      color: Number.parseInt(couleurLue.slice(1), 16),
      width: Math.min(Math.max(etat.epaisseur * ech, 0.5), LARGEUR_MAX),
      alpha: etat.opacite,
    })
  }
  if (etat.souligne && p !== null) {
    const yU = -p.souligneY * s
    for (const l of mise.lignes) {
      if (l.largeur <= 0) continue
      segmentGarde(gfx, px(l.x0, l.y + yU), py(l.x0, l.y + yU), px(l.x0 + l.largeur, l.y + yU), py(l.x0 + l.largeur, l.y + yU), w, h)
    }
    gfx.stroke({
      color: Number.parseInt(couleurLue.slice(1), 16),
      width: Math.min(Math.max(p.souligneEpaisseur * s * ech, 1), LARGEUR_MAX),
      alpha: etat.opacite,
    })
  }

  // ——— LA BOÎTE : l'indicateur du mode (règle UX de Reda) ———
  const largeurD = c.bl * c.zoomBase
  const hauteurD = Math.max(mise.hauteur, etat.taille)
  const coins: Array<[number, number]> = [
    [0, 0],
    [largeurD, 0],
    [largeurD, hauteurD],
    [0, hauteurD],
  ]
  const cadre: number[] = []
  for (const [X, Y] of coins) cadre.push(px(X, Y), py(X, Y))
  if (tousTracables(cadre, 4)) {
    gfx.moveTo(cadre[0]!, cadre[1]!)
    for (let i = 1; i < 4; i++) gfx.lineTo(cadre[i * 2]!, cadre[i * 2 + 1]!)
    gfx.closePath()
    gfx.stroke({ color: XBOITE, width: 1.5, alpha: 0.9 })
  } else if (tracerPolyligneRognee(gfx, cadre, 4, true, w, h)) {
    gfx.stroke({ color: XBOITE, width: 1.5, alpha: 0.9 })
  }

  /**
   * ——— LE REPÈRE DE LARGEUR D'ENCRE (constat n°20) ———
   *
   * « Voici la colonne, voici le texte » — les deux d'un coup d'œil. La
   * grandeur n'est pas nouvelle : `l.x0 + l.largeur` est l'avance
   * typographique de la ligne, espaces de fin déjà retirés (`composer`), et
   * elle ne servait jusqu'ici qu'au souligné.
   *
   * POURQUOI `x0 + largeur` ET NON `largeur` SEULE, qui est la grandeur du
   * constat : les deux sont ÉGALES sous les alignements à gauche et justifié
   * (`x0 = 0`), c'est-à-dire dans le régime du constat et le défaut. Elles
   * divergent au centré et à droite, où l'encre est poussée vers la droite —
   * et là, `largeur` seule poserait le repère au MILIEU du blanc, à un endroit
   * où il n'y a ni encre ni bord. Un indicateur doit pointer ce qu'il nomme.
   *
   * DESSINÉ AVANT LES NŒUDS, et jamais après : les poignées restent les seules
   * prises, elles doivent donc rester au-dessus. Le repère, lui, n'est
   * saisissable par rien — `texteSaisir` ne connaît que les deux nœuds et le
   * rectangle de la boîte ; un posé dessus tombe DANS la boîte et place le
   * curseur, exactement comme un posé sur le blanc à côté. Rien à ajouter au
   * test de prise, et surtout rien à y ajouter : un repère qui aurait l'air
   * d'une poignée sans en être une serait pire que pas de repère.
   */
  let repere: number | null = null
  const brut = finEncre(mise)
  /**
   * BORNÉ À LA COLONNE. `composer` interdit la césure au premier caractère
   * (`i > curDebut`), donc un glyphe unique plus large que la colonne DÉBORDE :
   * mesuré, une colonne de 20 px au corps 64 pousse la fin d'encre à 43,8, soit
   * 2,2 × la colonne. Le repère se traçait alors HORS de la boîte — et le
   * `hypot` étant une distance absolue, l'exclusion de coïncidence ne le voyait
   * pas. Deux raisons de le rentrer plutôt que de l'assumer : aucun autre
   * élément de l'overlay ne sort de la boîte, et surtout `texteSaisir` teste
   * `X <= largeurD + 4` — un posé sur ce trait-là tombait DEHORS et **posait le
   * bloc**. Un trait qui a l'air d'appartenir au widget et qui valide quand on
   * le touche est pire que pas de trait (règle UX de Reda). Rentré, il coïncide
   * avec le bord, donc l'exclusion l'éteint : le débordement reste visible par
   * le glyphe lui-même, qui dépasse.
   */
  const xEncre = brut === null ? null : Math.min(brut, largeurD)
  if (xEncre !== null) {
    // COÏNCIDENCE avec le bord de colonne, mesurée à l'écran entre les deux
    // points RÉELLEMENT tracés : `px`/`py` portent la rotation du canevas, donc
    // cette distance est la vraie séparation à l'œil, à tout angle (leçon n°50
    // — la bonne unité ET le bon référentiel).
    const dx = px(largeurD, 0) - px(xEncre, 0)
    const dy = py(largeurD, 0) - py(xEncre, 0)
    if (Math.hypot(dx, dy) >= REPERE_MIN_PX) {
      repere = xEncre
      // LE PIED — ce qui empêche de le lire comme un caret. Voir REPERE_PIED.
      const r3 = [
        px(xEncre, 0), py(xEncre, 0),
        px(xEncre, hauteurD), py(xEncre, hauteurD),
        px(xEncre + REPERE_PIED, hauteurD), py(xEncre + REPERE_PIED, hauteurD),
      ]
      if (tousTracables(r3, 3)) {
        gfx
          .moveTo(r3[0]!, r3[1]!)
          .lineTo(r3[2]!, r3[3]!)
          .lineTo(r3[4]!, r3[5]!)
          .stroke({ color: XBOITE, width: REPERE_LARGEUR, alpha: REPERE_ALPHA })
      } else if (tracerPolyligneRognee(gfx, r3, 3, false, w, h)) {
        gfx.stroke({ color: XBOITE, width: REPERE_LARGEUR, alpha: REPERE_ALPHA })
      }
    }
  }
  texteStats.repereEncre = repere

  // ——— LES NŒUDS LATÉRAUX (le geste du handbook : ils changent la FORME de la
  // boîte, donc le retour à la ligne — jamais la taille du texte) ———
  const my = hauteurD / 2
  for (const X of [0, largeurD]) {
    const nx = px(X, my)
    const ny = py(X, my)
    if (!pointTracable(nx, ny)) continue
    gfx
      .circle(nx, ny, 6)
      .fill({ color: XNOEUD })
      .stroke({ color: 0xffffff, width: 1.5 })
  }

  // ——— LE CURSEUR ———
  if (caretVisible && p !== null) {
    const i = Math.min(c.caret, mise.caretX.length - 1)
    const cxD = mise.caretX[i] ?? 0
    const l = mise.caretLigne[i] ?? 0
    const hL = (p.ascender - p.descender + p.lineGap) * s * etat.interligne
    const y1 = etat.ligneBase + l * hL
    const y2 = y1 + hL
    if (segmentGarde(gfx, px(cxD, y1), py(cxD, y1), px(cxD, y2), py(cxD, y2), w, h)) {
      gfx.stroke({ color: XBOITE, width: 2, alpha: 1 })
    }
  }

  // LE COMPAGNON suit la boîte — ici, au seul endroit où ses coins écran sont
  // connus, et seulement quand le mémo a laissé passer (rien n'a bougé sinon).
  placerCompagnon(cadre, cam)

  texteStats.rebuilds++
  texteStats.dernierMs = +(performance.now() - t0).toFixed(3)
  if (texteStats.dernierMs > texteStats.pireMs) texteStats.pireMs = texteStats.dernierMs
  memo = {
    texte: c.texte,
    caret: c.caret,
    cligne: caretVisible,
    bx: c.bx,
    by: c.by,
    bl: c.bl,
    reglages,
    crenages: c.crenages.size,
    couleur: couleurLue,
    cx: camX,
    cy: camY,
    zoom: camZ,
    node: cam.node,
    nd: c.nd,
    cangle: cam.angle,
    vw: cam.viewW,
    vh: cam.viewH,
  }
}

/**
 * Couleur d'encre lue une fois par frame, AVANT le mémo : la palette peut
 * changer sans que rien d'autre bouge, et un mémo aveugle à ce dont son sujet
 * dépend fige un état faux (leçon n°51).
 */
let couleurLue = '#000000'
export function majCouleurTexte(): void {
  if (composition === null || hote === null) return
  const c = hote.couleur()
  if (c !== couleurLue) {
    couleurLue = c
    hote.repeindre()
  }
}

// ─────────────────────────── la saisie (par geste) ───────────────────────────

/**
 * LE MODE TEXTE EST-IL ARMÉ ? — c'est-à-dire : le prochain posé sur le canevas
 * ouvrira-t-il une boîte là où il tombe ?
 *
 * DÉRIVÉ, JAMAIS UN DRAPEAU DE PLUS (leçon n°79), et c'est ce qui l'exempte de
 * la n°49 : « armé » n'est pas un état nouveau, c'est « le panneau Texte est
 * ouvert ET aucun bloc n'est en saisie ». Il naît donc avec le panneau et meurt
 * avec lui — Échap (`togglePopover(null, false)` en fin de chaîne de main.ts),
 * un second tap sur T, l'ouverture d'un autre popover (ils sont exclusifs), la
 * galerie : toutes les sorties du panneau sont déjà les siennes, et il n'y en a
 * pas une à câbler. Son INDICATEUR l'est aussi — le panneau à l'écran, le bouton
 * en pastille `ouvert`, et la phrase qui dit le geste.
 *
 * MIROIR PUIS DOM, l'idiome exact de `fermerPopoversAuGeste` : une comparaison
 * de booléen sur tout posé de dessin (le cas courant, panneau fermé), une
 * lecture de classe seulement quand le panneau est NOMINALEMENT ouvert. Le
 * miroir seul ne suffirait pas — l'état appliqué et l'état visible sont deux
 * faits distincts (leçon n°83).
 */
function arme(): boolean {
  return panneauOuvert && elPanneau !== null && elPanneau.classList.contains('ouvert')
}

/**
 * Le posé sur le canvas EN MODE TEXTE. Rend TOUJOURS vrai tant qu'une
 * composition vit : c'est ce qui garantit qu'un clic ne fuit jamais vers le
 * dessin (« rien ne fuit », exigence de la tranche). Quatre issues :
 *
 *   • AUCUNE composition, mode armé → la boîte s'ouvre LÀ OÙ LE POSÉ TOMBE ;
 *   • sur un nœud latéral → redimensionnement de la boîte ;
 *   • dans la boîte → déplacement, et un posé SANS glissement place le curseur ;
 *   • hors de la boîte → le bloc est POSÉ (le geste de validation du handbook).
 */
export function texteSaisir(e: PointerEvent, cam: Camera): boolean {
  /**
   * LE BOUT GOMME DU STYLET N'Y FAIT RIEN (P0 n°4) — ni boîte ouverte, ni bloc
   * posé ou déplacé : c'est le comportement d'avant la tranche, où il n'arrivait
   * jamais ici. AVALÉ quand le mode tient le posé (composition vivante, ou
   * panneau armé) : rendu à l'appelant, il gommerait sous un bloc en saisie.
   * Hors mode Texte, rendu — il gomme comme ailleurs.
   */
  if (estBoutGomme(e)) return composition !== null || arme()
  const c = composition
  if (c === null) {
    /**
     * C.3 — « on ne peut pas choisir où poser du texte ». Le posé CONSOMME,
     * comme les trois autres issues : sans ça, le même contact ouvrirait la
     * boîte ET commencerait un trait dessous. Il consomme même quand
     * `ouvrirTexte` REFUSE (geste en cours) — le refus est annoncé par son
     * toast, et un refus qui laisserait passer un trait serait pire que muet.
     */
    if (!arme()) return false
    // Dans le nœud de la CAMÉRA (A53) — son `poserVue` recopie la pose, l'appel
    // ne peut pas refuser. Le zoom de la boîte est alors le zoom LOCAL : c'est le
    // `drawZoom` que ses traits auront dans ce nœud.
    cam.ecranVersNoeud(e.clientX, e.clientY, cam.node)
    ouvrirTexte({ x: cam.ptX, y: cam.ptY }, 'ligne-de-base', cam.node, cam.vueZoom)
    return true
  }
  /**
   * LE POSÉ REND LE CLAVIER À LA COMPOSITION (A27 : « recliquer dans la boîte ne
   * le rend pas »). Le `pointerdown` du canvas fait `preventDefault`, donc ne
   * déplace pas le focus : le curseur Taille qu'on venait de régler le gardait,
   * et ses flèches bougeaient la taille au lieu du curseur de texte. Un contrôle
   * focalisé est donc relâché — jamais une SAISIE (`estUnChamp`). ICI et pas
   * plus haut : seulement quand une composition vit, jamais sur le posé d'un
   * trait (le chemin du dessin ne touche pas au DOM).
   */
  const focalise = document.activeElement
  if (focalise instanceof HTMLElement && focalise !== document.body && !estUnChamp(focalise)) focalise.blur()
  const mise = miseCourante()
  const largeurD = c.bl * c.zoomBase
  const hauteurD = Math.max(mise.hauteur, etat.taille)
  const my = hauteurD / 2
  /**
   * DEPUIS LE NŒUD DE LA BOÎTE (A53). Injoignable (on a dézoomé au-dessus de
   * lui), la boîte n'est plus tracée : le posé tombe « hors de la boîte », et
   * c'est la sortie qui POSE le bloc — dans son nœud, là où il a été composé.
   */
  if (poserVueTexte(cam, c.nd)) {
    const sx = (X: number, Y: number): number => ecranTexteX(cam, c.bx + X / c.zoomBase, c.by + Y / c.zoomBase)
    const sy = (X: number, Y: number): number => ecranTexteY(cam, c.bx + X / c.zoomBase, c.by + Y / c.zoomBase)
    const dG = Math.hypot(e.clientX - sx(0, my), e.clientY - sy(0, my))
    const dD = Math.hypot(e.clientX - sx(largeurD, my), e.clientY - sy(largeurD, my))
    if (dG <= PRISE || dD <= PRISE) {
      demarrer(e, dD <= dG ? 'droite' : 'gauche', cam)
      return true
    }
    // Dedans ? Le test se fait en coordonnées de MISE EN PAGE (px de dessin), pas
    // à l'écran : la boîte suit la rotation du canevas, et un test de rectangle
    // écran la manquerait dès que l'angle n'est plus nul.
    cam.ecranVersNoeud(e.clientX, e.clientY, c.nd)
    const X = (cam.ptX - c.bx) * c.zoomBase
    const Y = (cam.ptY - c.by) * c.zoomBase
    if (X >= -4 && X <= largeurD + 4 && Y >= -4 && Y <= hauteurD + 4) {
      demarrer(e, 'boite', cam)
      return true
    }
  }
  // Hors de la boîte : on POSE. Le clic est CONSOMMÉ — sans ça, le même geste
  // validerait le texte ET commencerait un trait, ce que personne n'a demandé.
  poserLeBloc()
  return true
}

function demarrer(e: PointerEvent, quoi: 'boite' | 'gauche' | 'droite', cam: Camera): void {
  const c = composition
  if (c === null) return
  const pid = e.pointerId
  // Dans le nœud de la boîte (A53) : joignable au posé, `texteSaisir` vient de
  // le vérifier. La caméra, elle, N'EST PAS gelée pendant un glissé de boîte (la
  // molette et le pincement continuent) : chaque mouvement se reconvertit dans
  // ce nœud (`bouger`), et un mouvement fait pendant qu'il est injoignable ne
  // déplace rien.
  if (!cam.ecranVersNoeud(e.clientX, e.clientY, c.nd)) return
  const ax = c.bx - cam.ptX
  const ay = c.by - cam.ptY
  const nd = c.nd
  const bl0 = c.bl
  const bx0 = c.bx
  const x0 = e.clientX
  const y0 = e.clientY
  let bouge = false
  prise = quoi
  /** Largeur minimale : une boîte plus étroite qu'une lettre ne peut plus rien
   * couler, et le nœud deviendrait insaisissable. */
  const MIN = 24 / c.zoomBase
  const bouger = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid || composition === null) return
    if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 3) bouge = true
    if (!cam.ecranVersNoeud(ev.clientX, ev.clientY, nd)) return
    const wx = cam.ptX
    const wy = cam.ptY
    if (quoi === 'boite') {
      composition.bx = wx + ax
      composition.by = wy + ay
    } else if (quoi === 'droite') {
      composition.bl = Math.max(MIN, wx - composition.bx)
    } else {
      const droite = bx0 + bl0
      composition.bx = Math.min(wx, droite - MIN)
      composition.bl = droite - composition.bx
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
      // Un posé SANS glissement dans la boîte place le CURSEUR (le geste
      // qu'attend n'importe quel champ de saisie). Le seuil de 3 px est celui
      // qui sépare déjà un clic d'un déplacement partout ailleurs.
      if (!bouge && quoi === 'boite' && composition !== null) placerCaret(x0, y0, cam)
      prise = null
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

/** Place le curseur au plus près du point d'écran donné. */
function placerCaret(ex: number, ey: number, cam: Camera): void {
  const c = composition
  const p = policeCourante()
  if (c === null || p === null) return
  const mise = miseCourante()
  if (!cam.ecranVersNoeud(ex, ey, c.nd)) return
  const X = (cam.ptX - c.bx) * c.zoomBase
  const Y = (cam.ptY - c.by) * c.zoomBase
  const s = etat.taille / p.upem
  const hL = (p.ascender - p.descender + p.lineGap) * s * etat.interligne
  let meilleur = 0
  let dist = Infinity
  for (let i = 0; i < mise.caretX.length; i++) {
    const l = mise.caretLigne[i] ?? 0
    const cy = etat.ligneBase + l * hL + hL / 2
    // La distance verticale pèse lourd : sans ça, un clic bien à droite d'une
    // ligne courte irait chercher la ligne d'en dessous.
    const d = Math.abs(X - (mise.caretX[i] ?? 0)) + Math.abs(Y - cy) * 4
    if (d < dist) {
      dist = d
      meilleur = i
    }
  }
  c.caret = meilleur
  reveillerCaret()
}

/** Toute sortie de secours du geste de boîte. Idempotente. */
export function finGesteTexte(): void {
  geste?.fin()
}

// ──────────────────────────────── le clavier ─────────────────────────────────

/** Le prédicat ÉTROIT partagé (src/champs.ts) : une SAISIE garde toutes ses
 * touches — lettres, Échap, ⌘Z compris. */
const dansUnChampEtroit = dansUnChampPartage

/** Les touches qu'un contrôle d'interface se RÉSERVE : ses flèches et ses pages. */
const TOUCHES_DE_REGLAGE = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])

/**
 * LA FRAPPE VA AU BLOC, SAUF CE QU'UN CONTRÔLE CONSOMME LUI-MÊME (A27, atelier
 * S1 : « NYC TAXI »). Avant, tout `input` focalisé gardait TOUTES ses touches —
 * un prédicat plus large que celui des raccourcis, si bien qu'après un réglage
 * du curseur Taille les lettres ne revenaient ni au bloc ni au curseur (qui n'en
 * fait rien) : elles filaient aux RACCOURCIS (X permutait les couleurs, C
 * ouvrait le sélecteur, E prenait la gomme et refermait le panneau), ⌘Z
 * défaisait un trait d'AVANT sous le bloc. Or l'ordre naturel est « poser,
 * régler la taille, taper ».
 *
 * Un curseur, une case, un radio gardent leurs flèches (et Début/Fin/Page,
 * `capteLesFleches`) ; un bouton focalisé AU CLAVIER garde Entrée et Espace
 * (`boutonAuClavier`, c'est son activation). Le reste — lettres, Espace,
 * Retour arrière, Entrée, ⌘Z — est au bloc.
 */
function toucheDuControle(e: KeyboardEvent): boolean {
  if (TOUCHES_DE_REGLAGE.has(e.key)) return capteLesFleches(e)
  if (e.key === 'Enter' || e.key === ' ') return boutonAuClavier(e.target) !== null
  return false
}

/** Le curseur redevient visible et le compte à rebours repart : un curseur
 * éteint pile au moment où l'on tape donnerait l'impression que la touche n'est
 * pas passée. */
function reveillerCaret(): void {
  caretVisible = true
  if (cligneTimer !== null) {
    clearInterval(cligneTimer)
    cligneTimer = setInterval(battre, CLIGNE_MS)
  }
  memo = null
  /**
   * LES COMPTEURS SUIVENT LA FRAPPE (C.3 — « je n'ai pas de compteur de
   * caractères » ; les chiffres de la note restaient à zéro tout du long).
   *
   * ICI et nulle part ailleurs : cette fonction est la QUEUE COMMUNE de tout ce
   * qui change le texte ou le curseur — `inserer`, `effacer`, les quatre
   * flèches, Début/Fin, `placerCaret`, la porte de banc. Un appel par site aurait
   * été sept écrivains pour un même affichage, c'est-à-dire sept occasions d'en
   * oublier un (leçon n°51).
   *
   * PAR FRAPPE ET JAMAIS PAR FRAME : le clignotement du caret passe par
   * `battre()`, qui ne vient pas ici. Et c'est `majNote` et non `majPanneau` —
   * ce dernier RECONSTRUIT les listes de polices et de styles, du DOM rebâti
   * sous les doigts à chaque touche. `majNote` sort d'emblée panneau fermé, et
   * ne compose la mise en page qu'UNE fois : l'autorépétition d'une flèche
   * maintenue passe ici à la cadence du système, c'est le régime à tenir.
   */
  majNote()
  hote?.repeindre()
}

function battre(): void {
  if (composition === null) return
  caretVisible = !caretVisible
  memo = null
  hote?.repeindre()
}

/** Décale les clefs de crénage après une insertion (`delta > 0`) ou un
 * effacement. Sans ça, taper une lettre au début du bloc déplacerait tous les
 * crénages d'un cran, en silence. */
function decalerCrenages(depuis: number, delta: number): void {
  const c = composition
  if (c === null || c.crenages.size === 0) return
  const neuf = new Map<number, number>()
  for (const [i, v] of c.crenages) {
    if (i < depuis) neuf.set(i, v)
    else if (delta < 0 && i < depuis - delta) continue // la paire a disparu
    else neuf.set(i + delta, v)
  }
  c.crenages = neuf
}

function inserer(s: string): void {
  const c = composition
  if (c === null) return
  if (c.texte.length + s.length > TEXTE_MAX) {
    hote?.toast(`Bloc limité à ${TEXTE_MAX} caractères`)
    return
  }
  c.texte = c.texte.slice(0, c.caret) + s + c.texte.slice(c.caret)
  decalerCrenages(c.caret, s.length)
  c.caret += s.length
  reveillerCaret()
}

function effacer(avant: boolean): void {
  const c = composition
  if (c === null) return
  if (avant) {
    if (c.caret === 0) return
    c.texte = c.texte.slice(0, c.caret - 1) + c.texte.slice(c.caret)
    decalerCrenages(c.caret, -1)
    c.caret--
  } else {
    if (c.caret >= c.texte.length) return
    c.texte = c.texte.slice(0, c.caret) + c.texte.slice(c.caret + 1)
    decalerCrenages(c.caret + 1, -1)
  }
  reveillerCaret()
}

/** Déplacement vertical du curseur : on cherche, sur la ligne visée, la
 * position la plus proche EN ABSCISSE de celle qu'on quitte. */
function caretVertical(sens: -1 | 1): void {
  const c = composition
  if (c === null) return
  const mise = miseCourante()
  const i = Math.min(c.caret, mise.caretX.length - 1)
  const l = (mise.caretLigne[i] ?? 0) + sens
  if (l < 0 || l >= mise.lignes.length) {
    c.caret = sens < 0 ? 0 : c.texte.length
    reveillerCaret()
    return
  }
  const x = mise.caretX[i] ?? 0
  let meilleur = c.caret
  let dist = Infinity
  for (let k = 0; k < mise.caretX.length; k++) {
    if ((mise.caretLigne[k] ?? -1) !== l) continue
    const d = Math.abs((mise.caretX[k] ?? 0) - x)
    if (d < dist) {
      dist = d
      meilleur = k
    }
  }
  c.caret = meilleur
  reveillerCaret()
}

function bordDeLigne(fin: boolean): void {
  const c = composition
  if (c === null) return
  const mise = miseCourante()
  const i = Math.min(c.caret, mise.caretX.length - 1)
  const l = mise.caretLigne[i] ?? 0
  let cible = c.caret
  for (let k = 0; k < mise.caretX.length; k++) {
    if ((mise.caretLigne[k] ?? -1) !== l) continue
    if (fin) cible = k
    else {
      cible = k
      break
    }
  }
  c.caret = cible
  reveillerCaret()
}

/**
 * LE GESTIONNAIRE DE CLAVIER, en phase de CAPTURE sur `window`.
 *
 * La capture est le point : c'est la première phase de la propagation, donc
 * elle précède TOUS les gestionnaires du projet (`tools.ts`, `nav.ts`,
 * `main.ts`, `palette.ts`…), qui écoutent en bulle. `stopImmediatePropagation`
 * sur une touche consommée les empêche tous — sans quoi taper « p » changerait
 * de brosse et « e » prendrait la gomme au milieu d'un mot.
 *
 * Et il ne vole RIEN hors du mode : il sort sur `composition === null`, la même
 * comparaison que partout ailleurs dans ce module.
 */
function surTouche(e: KeyboardEvent): void {
  // La dernière touche vue (cf. le `focusin` de la liste des polices du
  // compagnon) : deux affectations, avant toute sortie.
  derniereTouche = e.key
  derniereToucheT = e.timeStamp
  if (composition === null) return
  // UNE SAISIE garde tout ; un CONTRÔLE ne garde que ce qu'il consomme (A27,
  // cf. `toucheDuControle`). Échap n'est à aucun contrôle (V9, seconde garde) :
  // un curseur `#tx-taille` focalisé ne la laisse pas filer à main.ts, qui
  // fermerait le panneau PENDANT que la composition survit.
  if (dansUnChampEtroit(e) || toucheDuControle(e)) return
  const cmd = e.metaKey || e.ctrlKey
  const consommer = (): void => {
    e.preventDefault()
    e.stopImmediatePropagation()
  }
  if (e.key === 'Escape') {
    consommer()
    // Le plan (§6, tableau des états) tranche : Échap VALIDE et sort. Un bloc
    // vide ne pose rien — il n'y aurait pas de trait à retirer d'un ⌘Z.
    poserLeBloc()
    return
  }
  if (cmd) {
    const k = e.key.toLowerCase()
    if (k === 'z') {
      // REFUS NOMMÉ (règle UX de Reda ; motif `refuse()` du socle de guides).
      // Dépiler l'historique pendant qu'une composition vit défairait un trait
      // d'AVANT, sous un bloc qui n'est pas encore posé : l'utilisateur croirait
      // annuler sa frappe.
      consommer()
      hote?.toast('Terminez ou annulez le texte (Terminé / Échap) avant d’annuler')
      return
    }
    // Les autres raccourcis à commande passent : ils ne touchent pas au bloc.
    return
  }
  switch (e.key) {
    case 'Backspace':
      consommer()
      effacer(true)
      return
    case 'Delete':
      consommer()
      effacer(false)
      return
    case 'Enter':
      consommer()
      inserer('\n')
      return
    case 'ArrowLeft':
      consommer()
      if (composition.caret > 0) composition.caret--
      reveillerCaret()
      return
    case 'ArrowRight':
      consommer()
      if (composition.caret < composition.texte.length) composition.caret++
      reveillerCaret()
      return
    case 'ArrowUp':
      consommer()
      caretVertical(-1)
      return
    case 'ArrowDown':
      consommer()
      caretVertical(1)
      return
    case 'Home':
      consommer()
      bordDeLigne(false)
      return
    case 'End':
      consommer()
      bordDeLigne(true)
      return
    case 'Tab':
      // La tabulation garde son sens de navigation : la voler enfermerait le
      // clavier dans le canvas.
      return
    default:
      break
  }
  // Un caractère imprimable fait exactement UNE unité de `e.key` ; tout le
  // reste (« Shift », « F5 », « Dead »…) en fait plus, et ne s'insère pas.
  if (e.key.length === 1) {
    consommer()
    inserer(e.key)
  }
}

// ──────────────────────────── ouvrir, poser, fermer ──────────────────────────

/** Ferme la composition et TOUT ce qui en dépend. Le seul site de démontage :
 * un état de geste, un minuteur et un overlay qui survivraient à leur mode
 * seraient trois états sans sortie (leçons n°49 et n°71). */
function fermerComposition(): void {
  finGesteTexte()
  composition = null
  if (cligneTimer !== null) {
    clearInterval(cligneTimer)
    cligneTimer = null
  }
  caretVisible = true
  memo = null
  // La feuille Style se REFERME avec sa composition : chaque boîte s'ouvre sur
  // le compagnon seul (« fermée par défaut », arbitrage du lead).
  styleOuvert = false
  gfx.clear()
  /**
   * LE REPÈRE MEURT AVEC SA COMPOSITION (constat n°20, leçon n°49).
   *
   * ICI et pas dans le retour anticipé de `dessinerTexte` — première version du
   * diff, et elle était MORTE : cette fonction pose déjà `memo = null`, si bien
   * que la frame suivante voit `composition === null` ET `memo === null` et sort
   * sans rien toucher. La sonde aurait gardé l'abscisse du bloc précédent après
   * chaque pose et chaque annulation, c'est-à-dire dans le cas ordinaire.
   *
   * `composition = null` ne s'écrit qu'ici, dans tout le module : cette porte
   * est la seule, et une seule remise à zéro suffit donc — un second écrivain
   * pour un invariant qui n'en a qu'un est ce que la leçon n°51 interdit.
   */
  texteStats.repereEncre = null
  majPanneau()
  hote?.repeindre()
}

/**
 * OÙ LE POINT DONNÉ TOMBE DANS LA BOÎTE — deux ancres, et il en faut deux.
 *
 *   • `'centre'` — la boîte est CENTRÉE sur le point. C'est l'ancre du bouton
 *     « + Ajouter du texte », qui n'a qu'un centre de vue à donner, et celle de
 *     l'API `dessin.texte`, dont le schéma promet déjà « x = centre horizontal
 *     de la colonne ». Le défaut, donc : ces deux appelants ne bougent pas d'un
 *     bit.
 *   • `'ligne-de-base'` — le point EST le début de la première ligne de base,
 *     c'est-à-dire, en alignement à gauche, le coin bas-gauche de la première
 *     lettre. C'est l'ancre du POSÉ SUR LE CANEVAS.
 *
 * LE HANDBOOK NE TRANCHE PAS, et il faut le dire : Procreate ne pose pas au
 * clic du tout — Actions ▸ Add ▸ Add Text crée une boîte qu'on DÉPLACE ensuite
 * (`docs/procreate-handbook/text.md` §2). Le choix est donc celui que font tous
 * les outils de texte AU CLIC, et c'est le seul qui tienne la promesse « la
 * lettre naît là où j'ai tapé » : ancrer le coin HAUT-gauche ferait démarrer
 * l'encre une ascendante plus bas — ~51 px à 64 de corps, visiblement à côté du
 * doigt, ce qui est la plainte qu'on corrige, décalée de quelques centimètres.
 */
export type AncreTexte = 'centre' | 'ligne-de-base'

/**
 * ASCENDANTE DE REPLI, en fraction du corps, quand AUCUNE fonte n'est encore
 * décodée — `policeCourante()` rend alors `null`, et un `0` silencieux poserait
 * la boîte une ascendante trop haut sans que rien ne le dise.
 *
 * LE CHIFFRE N'EST PAS UNE MOYENNE, c'est la valeur EXACTE de DejaVu Sans
 * (`ascender / upem` = 1901 / 2048, relevée au banc : 59,406 px de ligne de base
 * pour un corps de 64). Et c'est ce qui rend le repli juste au lieu
 * d'approximatif : il ne peut s'appliquer qu'AVANT le décodage de la première
 * fonte, instant où la police courante est nécessairement l'embarquée par
 * défaut. Une moyenne « typographique » à 0,8 aurait posé la boîte 8 px trop
 * bas à 64 de corps — visible, et pour rien.
 *
 * La fenêtre est de toute façon étroite : le panneau lance `chargerEmbarquees()`
 * en s'ouvrant, et il faut qu'il soit ouvert pour que le mode soit armé.
 */
const ASCENT_REPLI = 1901 / 2048

/**
 * Ouvre une composition sur le point donné. Sur un canvas infini il n'y a pas
 * de « centre du canevas » : le point zéro n'est pas un lieu, il se déplace à
 * chaque rebasage (le raisonnement de l'axe des guides, 8.1).
 */
export function ouvrirTexte(
  centre: { x: number; y: number },
  ancre: AncreTexte = 'centre',
  nd = 0,
  zoomNoeud: number | null = null,
): void {
  if (composition !== null) return
  if (hote !== null && hote.gesteActif()) {
    hote.toast('Terminez le geste avant d’ajouter du texte')
    return
  }
  // `centre` et le zoom sont dans les unités de `nd` (A53) : le posé du canevas
  // les donne dans le nœud de la caméra ; la façade et le banc parlent en
  // racine, avec le zoom composé de l'hôte — le chemin d'avant.
  const zoom = zoomNoeud ?? hote?.zoom() ?? 1
  const largeurEcran = 460
  /**
   * UNITÉS (leçon n°50) — les deux membres de la soustraction sont en MONDE.
   * `etat.taille`, `etat.ligneBase` et l'ascendante sont en px de DESSIN (le
   * référentiel de toute la mise en page) ; `ascender / upem` est sans
   * dimension ; `/ zoom` fait le pont, et `zoom` EST le `zoomBase` rangé trois
   * lignes plus bas — le même pour l'ouverture et pour les traits à venir.
   *
   * `ascent + ligneBase` est LA MÊME expression que `composer` emploie pour la
   * première ligne (`y = ascent + 0 · hLigne + etat.ligneBase`) : une seconde
   * formule ici et les deux divergeraient au premier réglage de ligne de base.
   */
  const p = policeCourante()
  const hautDessin =
    ancre === 'centre'
      ? etat.taille / 2
      : (p === null ? etat.taille * ASCENT_REPLI : (p.ascender * etat.taille) / p.upem) + etat.ligneBase
  composition = {
    texte: '',
    caret: 0,
    bx: centre.x - (ancre === 'centre' ? largeurEcran / 2 / zoom : 0),
    by: centre.y - hautDessin / zoom,
    bl: largeurEcran / zoom,
    zoomBase: zoom,
    crenages: new Map(),
    nd,
  }
  couleurLue = hote?.couleur() ?? '#000000'
  caretVisible = true
  if (cligneTimer !== null) clearInterval(cligneTimer)
  cligneTimer = setInterval(battre, CLIGNE_MS)
  memo = null
  void chargerEmbarquees()
  majPanneau()
  hote?.repeindre()
}

/**
 * POSE le bloc et sort du mode. Un bloc VIDE ne pose rien et sort quand même :
 * poser zéro trait pousserait un pas d'undo qui ne défait rien, ce qui est
 * exactement le « succès indiscernable d'un échec » de la leçon n°64, à
 * l'envers.
 */
export function poserLeBloc(): void {
  const c = composition
  if (c === null) return
  if (c.texte.trim() === '') {
    fermerComposition()
    return
  }
  if (!policesPretes || policeCourante() === null) {
    hote?.toast('Les polices ne sont pas encore chargées')
    return
  }
  const traits = traitsDuBloc()
  // UNE mise en page pour les deux annonces de cette fonction (le refus et le
  // message de succès) : elles parlent du MÊME bloc, au même instant.
  const mise = miseCourante()
  if (traits.length === 0) {
    // Le REFUS dit POURQUOI : caractères absents de la fonte, ou glyphes dont
    // le décodage a épuisé son budget. « Aucun contour » tout court laisserait
    // l'utilisateur chercher une faute de frappe.
    const pourquoi = ennuis(mise)
    hote?.toast(
      `Aucun contour à poser${pourquoi === null ? ' (ces caractères n’existent pas dans cette police)' : ` — ${pourquoi}`}`,
    )
    return
  }
  const n = hote?.poser(traits, c.zoomBase, couleurLue, etat.opacite, etat.epaisseur, c.nd) ?? -1
  // L'hôte a REFUSÉ (calque verrouillé, invisible…) : il l'a dit, et la
  // composition reste ouverte — sinon le texte disparaîtrait sans avoir été posé.
  if (n < 0) return
  // CE QUI N'A PAS ÉTÉ POSÉ se dit AVEC ce qui l'a été : un bloc où il manque
  // la moitié des signes ne doit pas sortir sous un message de succès nu.
  const manquant = ennuis(mise)
  // A15 — « en contours » se redit ICI, au seul endroit où l'utilisateur
  // regarde forcément après avoir cliqué « Terminé » : la dernière occasion de
  // lire ce que le bloc est devenu.
  hote?.toast(
    `Texte posé en contours — ${n} trait${n > 1 ? 's' : ''} (un seul ⌘Z les retire)` +
      (manquant === null ? '' : ` · ${manquant}`),
  )
  fermerComposition()
}

/** ANNULER la saisie : le bloc part sans rien laisser. La sortie qui n'engage
 * rien, à côté de celle qui engage — les deux visibles, jamais une seule. */
export function annulerTexte(): void {
  if (composition === null) return
  fermerComposition()
  hote?.toast('Texte annulé')
}

/** La nature d'un refus de pose, dans le vocabulaire de la façade — les trois
 * seuls codes que cette porte peut produire. */
export type RefusTexte = 'entree-invalide' | 'verrou' | 'interne'

/**
 * LA LARGEUR UTILE D'UN BLOC POSÉ PAR L'API, quand l'appelant n'en donne pas.
 *
 * Elle est DÉRIVÉE du texte et du corps, jamais fixe : le schéma promet que
 * `x` est le CENTRE HORIZONTAL de la colonne (`y`, lui, est la ligne de
 * départ), et une largeur arbitraire ferait mentir cette promesse d'autant plus
 * que le texte est court — avec l'alignement à gauche, le texte commence au
 * bord de la boîte. Une boîte serrée autour du texte rend le centre de la
 * colonne et le centre du texte à peu près confondus.
 *
 * 0,6 cadratin par caractère est la largeur moyenne d'une lettre latine — une
 * APPROXIMATION, et elle est là pour ça : la mise en page exacte appartient à
 * `composer`, et qui veut une colonne précise passe `largeur`. Le plafond de 60
 * caractères est la longueur de ligne au-delà de laquelle un texte cesse d'être
 * lisible : au-delà, le bloc se replie plutôt que de s'étirer.
 */
function largeurParDefaut(texte: string, tailleMonde: number): number {
  let pire = 0
  for (const ligne of texte.split('\n')) if (ligne.length > pire) pire = ligne.length
  return Math.max(1, Math.min(pire, 60)) * 0.6 * tailleMonde
}

/**
 * POSER UN TEXTE SANS CLAVIER (API interne, sous-projet 1).
 *
 * ⚠️ ELLE N'OUVRE AUCUN SECOND CHEMIN DE GLYPHES. Elle ouvre la composition
 * ORDINAIRE, y écrit le texte, appelle `poserLeBloc()` — le même code que le
 * bouton « Poser » — puis rend les réglages du dessinateur tels qu'elle les a
 * trouvés. Un module de texte parallèle aurait sa propre mise en page, son
 * propre crénage et ses propres bugs (leçon n°66).
 *
 * ⚠️ `tailleMonde` EST EN UNITÉS MONDE, ET C'EST ELLE QUI PORTE LA CONVERSION.
 * `etat.taille` est un corps en px de DESSIN, c'est-à-dire relatif au
 * `zoomBase` que la composition fige à son ouverture — le zoom COURANT de la
 * vue, jamais le `drawZoom` d'un cadre d'API. L'appelant ne peut donc pas
 * convertir seul : il donne une longueur de monde, et cette fonction la
 * multiplie par le zoom qu'`ouvrirTexte` lira dans la même tâche JS (leçon
 * n°50 — la conversion vit là où les deux unités sont connues).
 *
 * ⚠️ ELLE RESTAURE `etat` DANS UN `finally`, sur TOUS les chemins de sortie,
 * exception comprise. Ces réglages sont ceux du dessinateur, et ils sont
 * persistés : les laisser modifiés parce qu'un modèle a demandé un texte en
 * corps 90 changerait son outil sous sa main (leçon n°49 — un état transitoire
 * range ce qu'il a sorti).
 */
export function poserTexteApi(o: {
  /** `x` = centre HORIZONTAL de la colonne, `y` = LIGNE DE DÉPART, en unités
   * MONDE de la RACINE (le texte n'y vit pas ailleurs — voir la note du poseur,
   * `main.ts`). La hauteur d'un bloc ne se connaît qu'après sa mise en page :
   * promettre un centre vertical obligerait l'appelant à deviner son nombre de
   * lignes. */
  centre: { x: number; y: number }
  texte: string
  police?: string
  /** Corps, en unités MONDE. */
  tailleMonde: number
  /** Largeur utile du bloc, en unités MONDE — c'est elle qui décide du retour à
   * la ligne. Absente, elle est DÉRIVÉE du corps et de la longueur du texte
   * (voir `largeurParDefaut`). */
  largeurMonde?: number
  alignement?: Alignement
  couleur?: string
  opacite?: number
}): { ok: boolean; raison: string | null; code: RefusTexte | null } {
  /**
   * UN REFUS EST NOMMÉ **ET CHIFFRÉ**. Le code voyage avec la phrase parce que
   * la façade doit le traduire en code d'erreur typé : un corps hors bornes est
   * une entrée à corriger, un calque verrouillé est un état de l'application, et
   * les rendre tous les deux sous `interne` ferait croire au modèle que la
   * façade a un bug quand c'est son entrée qui est fautive.
   */
  const refus = (code: RefusTexte, raison: string): { ok: false; raison: string; code: RefusTexte } =>
    ({ ok: false, raison, code })
  // `texteActif()` et non `composition !== null` : le second RÉTRÉCIRAIT le
  // type de `composition` à `null` pour tout le reste de la fonction, et le
  // test qui suit l'ouverture ne compilerait plus.
  if (texteActif()) return refus('verrou', 'une saisie de texte est déjà ouverte — posez-la ou annulez-la d’abord')
  if (hote !== null && hote.gesteActif()) return refus('verrou', 'terminez le geste avant de poser du texte')
  if (!policesPretes) return refus('interne', 'les polices ne sont pas encore chargées')
  if (o.texte.trim() === '') return refus('entree-invalide', 'texte vide')
  if (o.texte.length > TEXTE_MAX) {
    return refus('entree-invalide', `texte de ${o.texte.length} caractères — le plafond d’un bloc est ${TEXTE_MAX}`)
  }
  if (!Number.isFinite(o.centre.x) || !Number.isFinite(o.centre.y)) {
    return refus('entree-invalide', `centre non fini (${o.centre.x}, ${o.centre.y}) — rien n’a été posé`)
  }
  if (o.police !== undefined && trouverPolice(o.police) === null) {
    return refus('entree-invalide',
      `police « ${o.police} » inconnue — connues : ${polices.map((p) => p.cle).join(', ') || '(aucune)'}`)
  }
  /**
   * LE CORPS EST BORNÉ APRÈS CONVERSION, ET LE REFUS DONNE LES DEUX CHIFFRES.
   * `setTailleTexte` CLAMPE en silence : le laisser faire poserait un texte
   * d'un corps que personne n'a demandé et répondrait « ok » (leçon n°64). Les
   * bornes dépendent du zoom courant, donc aucun schéma ne peut les écrire.
   */
  const zoom = hote?.zoom() ?? 1
  const px = o.tailleMonde * zoom
  if (!Number.isFinite(px) || px < TEXTE_BORNES.taille.min || px > TEXTE_BORNES.taille.max) {
    return refus('entree-invalide',
      `corps de ${Math.round(px * 100) / 100} px de dessin, hors des bornes du texte [${TEXTE_BORNES.taille.min}, ${TEXTE_BORNES.taille.max}]` +
      ` — le corps demandé est converti au zoom courant (×${Math.round(zoom * 1e6) / 1e6}) ; changez la taille, ou zoomez`)
  }
  const avant: EtatTexte = { ...etat }
  try {
    /**
     * ⚠️ LA BASE EST L'USINE, JAMAIS L'ÉTAT DU PANNEAU.
     *
     * Les réglages de texte sont persistés PAR DOCUMENT : le dessinateur peut y
     * avoir laissé « majuscules », un soulignement, une approche de +200 ou une
     * épaisseur de contour de 12. Ils sont INVISIBLES pour un modèle qui appelle
     * `dessin.texte` — rien dans sa réponse ne les nomme — et le texte qu'il
     * croit avoir demandé sortirait EN CAPITALES SOULIGNÉES sans qu'aucun refus
     * ne le dise. Un appel d'API doit rendre le même dessin quel que soit l'état
     * du panneau ; ce qu'on veut de différent, on le demande explicitement.
     *
     * `etat` reste restauré au `finally` : le dessinateur retrouve ses réglages
     * intacts, y compris ceux que cet appel n'a pas touchés.
     */
    Object.assign(etat, USINE)
    /**
     * ⚠️ ÉCRITURES DIRECTES, ET NON LES SETTERS DU PANNEAU. Chaque setter
     * appelle `apresReglage()`, donc `hote.enregistrer()` : régler cinq champs
     * pour un appel déclenchait cinq marques de persistance sur des valeurs
     * TEMPORAIRES, chacune repoussant l'autosave débouncé de 800 ms. Ici rien
     * n'est notifié : `etat` est écrit, lu par la composition, puis rendu tel
     * qu'il était. Les valeurs sont déjà validées plus haut (la police existe,
     * le corps est dans les bornes) et `borner` couvre le reste.
     */
    if (o.police !== undefined) etat.policeCle = o.police
    etat.taille = px
    /**
     * ⚠️ L'ÉPAISSEUR DU CONTOUR SUIT LE CORPS, et sans ça l'invariance au zoom
     * est fausse d'un cheveu qui se voit.
     *
     * `etat.epaisseur` est en px de DESSIN, donc relative au zoom que la
     * composition fige : le même appel rendait un contour de 2 unités monde à
     * zoom 1 et de 0,5 à zoom 4 — mesuré au banc, 3 unités d'écart sur la boîte
     * du bloc, pour une géométrie de glyphes pourtant identique au centième. Le
     * rapport d'usine (2 px de contour pour un corps de 64) est conservé : un
     * texte deux fois plus grand a un contour deux fois plus épais, ce qui est
     * exactement ce que fait le curseur du panneau quand on grossit le corps.
     */
    etat.epaisseur = borner(
      (px * USINE.epaisseur) / USINE.taille, TEXTE_BORNES.epaisseur.min, TEXTE_BORNES.epaisseur.max)
    if (o.alignement !== undefined) etat.alignement = o.alignement
    if (o.opacite !== undefined) {
      etat.opacite = borner(o.opacite, TEXTE_BORNES.opacite.min, TEXTE_BORNES.opacite.max)
    }
    ouvrirTexte(o.centre)
    // `ouvrirTexte` se TAIT quand il refuse (geste en cours) : son verdict se
    // lit sur la composition, jamais sur ce qu'on croit avoir demandé.
    if (composition === null) return refus('verrou', 'la composition n’a pas pu s’ouvrir')
    /**
     * ⚠️ LA BOÎTE EST RÉÉCRITE EN UNITÉS MONDE, ET C'EST LE CORRECTIF.
     *
     * `ouvrirTexte` est le chemin du BOUTON : il ouvre une boîte de 460 px
     * ÉCRAN, donc `bx = centre.x − 230/zoom` et `bl = 460/zoom`. Pour une main
     * qui vient de cliquer, c'est juste — la boîte doit faire la même taille à
     * l'écran quel que soit le zoom. Pour un APPEL, c'est faux deux fois : le
     * bloc n'est plus centré sur `x` (230 unités d'écart à zoom 1, 2 300 à zoom
     * 0,1, avec l'alignement à gauche), et la CÉSURE change avec le zoom, donc
     * le même appel ne rend pas le même dessin selon ce que l'utilisateur
     * regardait.
     *
     * `by`, lui, est DÉJÀ juste et n'est pas touché : `ouvrirTexte` l'écrit
     * `centre.y − etat.taille/2/zoom`, et comme `etat.taille` vaut
     * `tailleMonde × zoom`, le zoom s'annule.
     */
    const largeurMonde = o.largeurMonde ?? largeurParDefaut(o.texte, o.tailleMonde)
    composition.bx = o.centre.x - largeurMonde / 2
    composition.bl = largeurMonde
    composition.texte = o.texte
    composition.caret = o.texte.length
    if (o.couleur !== undefined) couleurLue = o.couleur
    poserLeBloc()
    /**
     * `poserLeBloc` REFERME LA COMPOSITION AU SUCCÈS et la LAISSE OUVERTE sur
     * un refus (son contrat avec l'hôte, pour que le texte ne disparaisse pas
     * sans avoir été posé) : c'est donc elle, et non un booléen, qui porte le
     * verdict. On rend au modèle la MÊME phrase que le toast (`ennuis`), jamais
     * une seconde formulation.
     */
    if (composition !== null) {
      const pourquoi = ennuis(miseCourante())
      annulerTexte()
      return refus('verrou',
        pourquoi ?? 'aucun contour à poser — calque verrouillé ou masqué, ou caractères absents de la police')
    }
    // `null` et non un code de repli : un succès n'a pas de nature de refus,
    // et en inventer une la ferait lire un jour comme un verdict.
    return { ok: true, raison: null, code: null }
  } finally {
    /**
     * L'ORDRE COMPTE : les réglages du dessinateur d'abord, la fermeture
     * ensuite. `annulerTexte` rafraîchit le panneau, et le faire avant la
     * restauration l'aurait montré une frame durant avec les réglages
     * TEMPORAIRES de cet appel.
     */
    Object.assign(etat, avant)
    /**
     * ⚠️ AUCUNE COMPOSITION NE SURVIT À CET APPEL, EXCEPTION COMPRISE.
     *
     * Les deux chemins de refus la referment déjà ; celui qui manquait est
     * l'EXCEPTION — si `poserLeBloc` jette, la composition reste ouverte avec
     * son curseur qui clignote et le clavier capturé, et l'utilisateur se
     * retrouve en saisie de texte qu'il n'a pas demandée (leçon n°49 : un état
     * transitoire range ce qu'il a sorti). Idempotent : sur les chemins de refus
     * ordinaires, `texteActif()` est déjà faux ici.
     */
    if (texteActif()) annulerTexte()
    /**
     * ⚠️ PAS DE `hote.enregistrer()` ICI, et c'est le pendant des écritures
     * directes ci-dessus : `etat` est revenu à l'identique, donc il n'y a RIEN
     * à persister. Marquer quand même aurait repoussé l'autosave débouncé de
     * 800 ms à chaque texte posé — une commande de lecture pour le disque.
     */
    memo = null
    majPanneau()
    hote?.repeindre()
  }
}

/**
 * LA PORTE DU TEXTE — poser si une composition vit, ARMER sinon. Le bouton T de
 * la barre jusqu'à la TB, « Ajouter du texte » d'Actions › Ajouter depuis.
 *
 * ⚠️ IL N'OUVRE PLUS DE BLOC À LUI SEUL (C.3) : deux taps sur T posaient un
 * bloc au milieu de l'espace de travail, et c'est très exactement la plainte
 * (« il le pose automatiquement au milieu, on ne peut pas choisir où »). Il
 * ouvre le PANNEAU, ce qui arme le mode ; le lieu, c'est le posé sur le canevas
 * qui le donne. Un second tap referme le panneau et désarme — la sortie que
 * `togglePopover` porte déjà, et le contrat que T7 vient d'établir sur les six
 * boutons d'outil (leçon n°155).
 *
 * Le paramètre `centre` n'a plus d'emploi ici et disparaît : le garder ferait
 * croire qu'un lieu se décide au bouton.
 */
export function basculerTexte(): void {
  if (composition !== null) {
    poserLeBloc()
    return
  }
  // Plus de toast : le COMPAGNON, en haut au centre, porte la consigne tant que le
  // mode est armé (un toast l'aurait doublée, puis serait parti).
  togglePopover('texte')
}

// ──────────────────────────────── les commandes ──────────────────────────────

function apresReglage(): void {
  memo = null
  hote?.repeindre()
  hote?.enregistrer()
  majPanneau()
}

export function setPoliceTexte(cle: string): void {
  if (trouverPolice(cle) === null) return
  etat.policeCle = cle
  apresReglage()
}

export function setTailleTexte(v: number): void {
  etat.taille = borner(v, TEXTE_BORNES.taille.min, TEXTE_BORNES.taille.max)
  apresReglage()
}

export function setApprocheTexte(v: number): void {
  etat.approche = borner(v, TEXTE_BORNES.approche.min, TEXTE_BORNES.approche.max)
  apresReglage()
}

export function setInterligneTexte(v: number): void {
  etat.interligne = borner(v, TEXTE_BORNES.interligne.min, TEXTE_BORNES.interligne.max)
  apresReglage()
}

export function setLigneBaseTexte(v: number): void {
  etat.ligneBase = borner(v, TEXTE_BORNES.ligneBase.min, TEXTE_BORNES.ligneBase.max)
  apresReglage()
}

export function setOpaciteTexte(v: number): void {
  etat.opacite = borner(v, TEXTE_BORNES.opacite.min, TEXTE_BORNES.opacite.max)
  apresReglage()
}

export function setEpaisseurTexte(v: number): void {
  etat.epaisseur = borner(v, TEXTE_BORNES.epaisseur.min, TEXTE_BORNES.epaisseur.max)
  apresReglage()
}

export function setAlignementTexte(a: Alignement): void {
  etat.alignement = a
  apresReglage()
}

export function setSouligneTexte(v: boolean): void {
  etat.souligne = v
  apresReglage()
}

export function setMajusculesTexte(v: boolean): void {
  etat.majuscules = v
  apresReglage()
}

/**
 * LE CRÉNAGE DE PAIRE — le curseur *Kerning* du handbook, qui agit « entre deux
 * lettres précises » : il porte sur la position du CURSEUR, donc sur l'espace
 * entre le caractère qui le précède et celui qui le suit.
 *
 * C'est le mur n°3 du plan, et il TOMBE ici par construction : chaque glyphe
 * est déjà positionné individuellement, il n'y a pas de moteur de texte à
 * convaincre.
 */
export function setCrenageTexte(v: number): void {
  const c = composition
  if (c === null) return
  if (c.caret <= 0 || c.caret >= c.texte.length) {
    hote?.toast('Placez le curseur ENTRE deux lettres pour les créner')
    return
  }
  const b = borner(v, TEXTE_BORNES.crenage.min, TEXTE_BORNES.crenage.max)
  if (b === 0) c.crenages.delete(c.caret)
  else c.crenages.set(c.caret, b)
  memo = null
  hote?.repeindre()
  majPanneau()
}

/** RÉINITIALISER les réglages d'apparence — le « Reset » des contrôles communs.
 * Le TEXTE tapé, lui, ne bouge pas : réinitialiser un style n'est pas effacer
 * ce qu'on a écrit. */
export function resetTexte(): void {
  const cle = etat.policeCle
  Object.assign(etat, USINE)
  etat.policeCle = cle
  composition?.crenages.clear()
  apresReglage()
  hote?.toast('Style de texte réinitialisé')
}

// ────────────────────────────────── le panneau ───────────────────────────────

let elPanneau: HTMLElement | null = null

function bouton(id: string): HTMLButtonElement | null {
  return document.getElementById(id) as HTMLButtonElement | null
}

function champ(id: string): HTMLInputElement | null {
  return document.getElementById(id) as HTMLInputElement | null
}

/** Un nombre lu par l'artiste : virgule décimale, vrai signe moins. */
function nombre(v: number): string {
  return String(Math.round(v * 10) / 10).replace('.', ',').replace('-', '−')
}

/** Familles distinctes, dans l'ordre de chargement. */
function familles(): string[] {
  const out: string[] = []
  for (const p of polices) if (!out.includes(p.famille)) out.push(p.famille)
  return out
}

function majListePolices(): void {
  const liste = document.getElementById('tx-polices')
  if (liste === null) return
  const p = policeCourante()
  const familleActive = p?.famille ?? ''
  // Reconstruite seulement quand la LISTE change : un `innerHTML` par frappe
  // détruirait le focus et referait la mise en page du panneau pour rien.
  const clef = polices.map((q) => q.cle).join('|') + '::' + familleActive
  if (liste.dataset.clef === clef) return
  liste.dataset.clef = clef
  liste.textContent = ''
  for (const f of familles()) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'tx-police' + (f === familleActive ? ' actif' : '')
    b.textContent = f
    const echantillon = polices.find((q) => q.famille === f)
    // L'APERÇU du handbook : chaque nom écrit DANS sa police. Purement CSS —
    // si le navigateur refuse nos octets, le nom reste lisible.
    if (echantillon) b.style.fontFamily = `"${nomCss(echantillon)}", system-ui, sans-serif`
    b.addEventListener('click', () => {
      const q = polices.find((r) => r.famille === f && r.style === (p?.style ?? 'Regular')) ??
        polices.find((r) => r.famille === f)
      if (q) setPoliceTexte(q.cle)
    })
    liste.appendChild(b)
  }
}

function majListeStyles(): void {
  const liste = document.getElementById('tx-styles')
  if (liste === null) return
  const p = policeCourante()
  const f = p?.famille ?? ''
  const dispo = polices.filter((q) => q.famille === f)
  const clef = dispo.map((q) => q.cle).join('|') + '::' + (p?.cle ?? '')
  if (liste.dataset.clef === clef) return
  liste.dataset.clef = clef
  liste.textContent = ''
  for (const q of dispo) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'tx-style' + (q.cle === p?.cle ? ' actif' : '')
    b.textContent = q.style
    b.addEventListener('click', () => setPoliceTexte(q.cle))
    liste.appendChild(b)
  }
}

function majPanneau(): void {
  // TB : plus de bouton T dans la barre à allumer. Le bloc en saisie se voit
  // sur le canevas (sa boîte, son curseur) et sort par Échap, Terminé ou un
  // posé hors de la boîte ; le mode armé, par le panneau ouvert.
  const corps = document.getElementById('tx-corps')
  if (corps !== null) corps.style.display = composition === null ? 'none' : ''
  const vide = document.getElementById('tx-vide')
  if (vide !== null) vide.style.display = composition === null ? '' : 'none'
  majListePolices()
  majListeStyles()
  const t = champ('tx-taille')
  if (t !== null) t.value = String(etat.taille)
  const ap = champ('tx-approche')
  if (ap !== null) ap.value = String(etat.approche)
  const il = champ('tx-interligne')
  if (il !== null) il.value = String(Math.round(etat.interligne * 100))
  const lb = champ('tx-lignebase')
  if (lb !== null) lb.value = String(etat.ligneBase)
  const op = champ('tx-opacite')
  if (op !== null) op.value = String(Math.round(etat.opacite * 100))
  const ep = champ('tx-epaisseur')
  if (ep !== null) ep.value = String(etat.epaisseur)
  const kr = champ('tx-crenage')
  const c = composition
  const crenage = c === null ? 0 : (c.crenages.get(c.caret) ?? 0)
  const crenageInactif = c === null || c.caret <= 0 || c.caret >= c.texte.length
  if (kr !== null) {
    kr.value = String(crenage)
    kr.disabled = crenageInactif
  }
  // LES VALEURS (T3a), lues au MODÈLE et dans l'unité de l'artiste : px de
  // dessin pour les longueurs (comme la taille des brosses), % pour le reste —
  // approche et crénage en % du corps (le millième d'em ÷ 10).
  poserValeur(document.getElementById('tx-taille-val'), `${nombre(etat.taille)} px`)
  // Crénage hors d'une paire : « — » (curseur inactif), comme l'opacité de la gomme.
  poserValeur(document.getElementById('tx-crenage-val'), crenageInactif ? '—' : `${nombre(crenage / 10)} %`)
  poserValeur(document.getElementById('tx-approche-val'), `${nombre(etat.approche / 10)} %`)
  poserValeur(document.getElementById('tx-interligne-val'), `${Math.round(etat.interligne * 100)} %`)
  poserValeur(document.getElementById('tx-lignebase-val'), `${nombre(etat.ligneBase)} px`)
  poserValeur(document.getElementById('tx-opacite-val'), `${Math.round(etat.opacite * 100)} %`)
  poserValeur(document.getElementById('tx-epaisseur-val'), `${nombre(etat.epaisseur)} px`)
  for (const [id, a] of [
    ['tx-al-gauche', 'gauche'],
    ['tx-al-centre', 'centre'],
    ['tx-al-droite', 'droite'],
    ['tx-al-justifie', 'justifie'],
  ] as Array<[string, Alignement]>) {
    bouton(id)?.classList.toggle('actif', etat.alignement === a)
  }
  const su = champ('tx-souligne')
  if (su !== null && su.checked !== etat.souligne) su.checked = etat.souligne
  const mj = champ('tx-majuscules')
  if (mj !== null && mj.checked !== etat.majuscules) mj.checked = etat.majuscules
  majCompagnon()
  majNote()
}

/**
 * LA NOTE ET LE COMPTEUR, SÉPARÉS DU RESTE DU PANNEAU — et c'est cette
 * séparation qui rend le rafraîchissement à la frappe abordable.
 *
 * `majPanneau` reconstruit deux listes et réécrit treize contrôles ; l'appeler
 * à chaque touche rebâtirait du DOM sous les doigts et volerait le focus d'un
 * curseur qu'on est en train de tirer. Ici, deux `textContent` et UNE mise en
 * page — le seul travail que la frappe doit payer.
 *
 * ⚠️ CORRECTION D'UN COMMENTAIRE FAUX (garde, T10). La première version de ce
 * bloc affirmait que le régime ajouté était « strictement plus léger que celui
 * qui existe », au motif que `majPanneau` composait déjà. C'était faux sur deux
 * chemins : `phrase`, `ennuis` et `compteCourt` composaient CHACUN, donc trois
 * fois par touche ET trois fois par `input` de curseur — `apresReglage` passe
 * ici, jusqu'à la cadence de l'écran pendant qu'on tire une réglette. Depuis la
 * mise en page partagée ci-dessous, l'affirmation est vraie et mesurée : UNE
 * composition par frappe, contre deux avant la tranche (`phrase` + `ennuis`).
 */
function majNote(): void {
  /**
   * PANNEAU FERMÉ, RIEN À ÉCRIRE — et ce n'est pas une optimisation de confort,
   * c'est un cas RÉEL : ouvrir Calques ou Brosses referme `#texte` pendant que
   * la composition VIT, et la frappe continuait alors de composer la mise en
   * page pour l'écrire dans du DOM que personne ne voit. `panneauOuvert` est
   * remis à jour par `onPopoverChange` AVANT le `majPanneau` qui suit, donc la
   * réouverture réécrit tout : rien ne reste périmé.
   */
  if (!panneauOuvert) return
  /**
   * UNE SEULE COMPOSITION POUR LES TROIS LECTEURS (garde, T10). `phrase`,
   * `ennuis` et `compteCourt` appelaient chacun `miseCourante()`, soit trois
   * `composer()` complets — trois allocations de tableaux de longueur n — par
   * touche, autorépétition des flèches comprise. La mise en page est la même
   * pour les trois : on la compose ici, on la passe.
   */
  const mise = composition === null ? MISE_VIDE : miseCourante()
  const aide = document.getElementById('tx-aide-lien')
  if (aide !== null) aide.hidden = composition !== null
  const note = document.getElementById('tx-note')
  if (note !== null) {
    poserLectures(note, phrase(mise))
    const detail = policeCourante()?.alerte() ?? ''
    for (const ligne of note.querySelectorAll<HTMLElement>('.ui-alerte')) {
      if (/Glyphes complexes|Table de police trop grande/.test(ligne.textContent ?? '') && ligne.title !== detail) ligne.title = detail
    }
  }
  const compte = document.getElementById('tx-compte')
  if (compte !== null) compte.textContent = compteCourt(mise)
  // LE COMPAGNON lit la MÊME mise en page (aucune composition de plus par frappe) :
  // son compteur, et l'ALERTE courte — un glyphe absent se dit pendant qu'on
  // tape, feuille Style fermée ou non.
  const cc = document.getElementById('tx-c-compte')
  if (cc !== null) {
    const t = compteCourt(mise)
    if (cc.textContent !== t) {
      cc.textContent = t
      // sa largeur change (« 9 » → « 10 ») : le compagnon se re-mesure au
      // prochain placement — une lecture de mise en page par frappe, pas par frame
      compagnonTaille = null
    }
  }
  const ca = document.getElementById('tx-c-alerte')
  if (ca !== null) {
    const a = composition === null ? null : ennuis(mise, true)
    const t = a === null ? '' : `⚠ ${a}`
    if (ca.textContent !== t) ca.textContent = t
    if (ca.hidden !== (a === null)) {
      ca.hidden = a === null
      compagnonTaille = null
    }
  }
}

/**
 * LE COMPTEUR COURT — « 7 caractères · 1 ligne », collé en haut du panneau.
 *
 * Pourquoi un second endroit alors que la note longue donne déjà les chiffres :
 * la note vit SOUS les attributs, dans un panneau de 76 vh qui défile, à deux
 * écrans du haut. Un chiffre qu'il faut aller chercher pendant qu'on tape n'est
 * pas un compteur. Court ici, complet là-bas (les glyphes, la fonte, le corps,
 * les alertes) — la hiérarchie, pas la redite.
 *
 * LES LIGNES SE COMPTENT SUR LA MISE EN PAGE et non sur les `\n` de la chaîne :
 * la colonne replie, et « une ligne » est ce que l'œil voit dans la boîte, pas
 * ce que le clavier a tapé (leçon n°48 — la vérité se prouve sur le document
 * composé).
 */
function compteCourt(mise: Mise): string {
  const c = composition
  if (c === null) return ''
  const n = c.texte.length
  const l = mise.lignes.length
  return `${n} caractère${n > 1 ? 's' : ''} · ${l} ligne${l > 1 ? 's' : ''}`
}

/**
 * CE QUI CLOCHE, en une phrase, ou `null` — et il n'y a qu'un seul producteur
 * pour les deux consommateurs (le panneau et le toast du posé), sinon les deux
 * finiraient par ne plus dire la même chose.
 *
 * Deux ennuis possibles, et aucun des deux ne se voit à l'écran par lui-même :
 * des caractères ABSENTS de la fonte (ils ne dessinent rien) et une fonte dont
 * un glyphe a épuisé son budget de composants (son contour est incomplet).
 *
 * ⚠️ LA MISE EN PAGE ARRIVE EN ARGUMENT (T10) et n'est plus recomposée ici : ses
 * trois lecteurs en partageaient trois copies identiques, une par touche. Le
 * test `composition !== null` qui gardait ce bloc a disparu avec la
 * recomposition — `MISE_VIDE` n'a ni pose ni absent, donc l'absence de
 * composition se traite d'elle-même, sans cas particulier.
 */
function ennuis(mise: Mise, bref = false): string | null {
  const bouts: string[] = []
  const p = policeCourante()
  /**
   * PRÉCHAUFFAGE avant de lire l'alerte, et c'est le correctif d'un défaut que
   * le banc a trouvé dans le correctif précédent : le décodage est PARESSEUX,
   * donc `alerte()` lue juste après une frappe ne parlait que des glyphes déjà
   * dessinés — c'est-à-dire d'aucun. La fonte piégée bornait bien son travail
   * (0,4 ms au lieu de 2 249) mais redevenait MUETTE, ce qui est le défaut
   * qu'on prétendait fermer (leçon n°64).
   *
   * Le coût est borné et payé une fois : `brut()` met en cache, y compris un
   * échec de budget, et cette fonction n'est appelée que sur événement
   * d'interface (jamais par frame).
   */
  if (p !== null) for (const pose of mise.poses) p.prechauffer(pose.gid)
  const n = mise.absents
  if (n > 0) {
    bouts.push(
      bref ? `⚠ ${n} absents · importez une fonte` : `${n} caractère${n > 1 ? 's' : ''} absent${n > 1 ? 's' : ''} de cette police (les fontes embarquées ne portent que le latin — importez une police complète)`,
    )
  }
  const a = p?.alerte() ?? null
  if (a !== null) {
    if (!bref) bouts.push(a)
    else {
      if (/glyphe.*trop complexe/i.test(a)) bouts.push('⚠ Glyphes complexes · changez de police')
      if (/table de caractères démesurée/i.test(a)) bouts.push('⚠ Table de police trop grande · changez de police')
    }
  }
  return bouts.length === 0 ? null : bouts.join(bref ? '\n' : ' · ')
}

/** Ce que le panneau DIT de l'état courant. Une seule source pour la phrase,
 * et elle nomme les hypothèses de ses chiffres (leçon n°78). La mise en page
 * arrive en argument : son appelant l'a déjà composée pour le compteur court,
 * et elle ne doit pas l'être deux fois par touche. */
function phrase(mise: Mise): readonly string[] {
  const annonce = ['À poser · contours non pleins']
  if (!policesPretes) return [...annonce, 'Chargement des polices…']
  const p = policeCourante()
  if (p === null) return [...annonce, '⚠ Police illisible · importez une police']
  if (composition === null) return [...annonce, `${polices.length} police(s) disponible(s)`]
  // Même mise et même préchauffage que l’annonce précédente ; aucun deuxième composer.
  const mal = ennuis(mise, true)
  return [...annonce,
    `${p.famille} ${p.style}`,
    `Taille : ${etat.taille} px de dessin`,
    `Contour : ${etat.epaisseur} px`,
    `${mise.poses.length} glyphe(s)`,
    ...(mal === null ? [] : mal.split('\n')),
  ]
}

// ─────────────────────────────── le compagnon ────────────────────────────────

/**
 * LE COMPAGNON DU TEXTE (étude UI 4 § 5.1, arbitrage (A) du lead) — la seule
 * interface du mode à l'écran, la feuille Style (`#texte`) ne s'ouvrant qu'à la
 * demande. Visible tant que le mode est ARMÉ (`panneauOuvert` : le popover
 * `#texte` porte `ouvert`, même masqué) ; en haut au centre sans boîte, il SUIT
 * la boîte en saisie (`placerCompagnon`, appelé par `dessinerTexte`).
 *
 * `styleOuvert` : la feuille Style ouverte (« Aa Style »). Faux à chaque boîte
 * neuve, remis à faux par `fermerComposition` — la seule porte de sortie d'une
 * composition (leçon n°49).
 */
let elCompagnon: HTMLElement | null = null
let styleOuvert = false
/** La taille du compagnon, relue au besoin (son contenu a changé, la fenêtre
 * aussi) — jamais à chaque placement : un `offsetWidth` force la mise en page.
 * `vw`/`vh` : la fenêtre de la mesure (une rotation la périme). `haut` : la voie
 * haute (`--voie-haute`, posée par barre-etroite.ts — la sous-barre du téléphone
 * l'abaisse), relue au même moment. */
let compagnonTaille: { w: number; h: number; vw: number; vh: number; haut: number } | null = null
/**
 * LE HAUT DE LA FEUILLE STYLE, en px CSS de la fenêtre — EN CACHE. Le compagnon
 * se pose au-dessus d'elle à chaque frame de pan, de zoom ou de clignement :
 * lire son `getBoundingClientRect` là forçait une mise en page PAR FRAME (le HUD
 * écrit le DOM entre deux). Relu à l'ouverture d'« Aa Style », par un
 * `ResizeObserver` sur la feuille et au redimensionnement de la fenêtre — des
 * moments d'interface, jamais le ticker.
 */
let feuilleHaut = Infinity
/** Levier de BANC (contre-preuve des cas de focus C de banc:texte-compagnon) :
 * vrai, les boutons du compagnon reprennent le focus au pointeur. */
let sabotageFocusCompagnon = false
/** La dernière pose écrite, pour n'écrire le `transform` qu'à un vrai déplacement. */
let compagnonPose = ''
/** La dernière touche et son instant (`surTouche`, en capture) : un focus rendu à
 * la liste des polices sans touche de NAVIGATION dans l'instant (Entrée, Espace,
 * Échap, Tab) vient du pointeur — une lettre tapée dans la boîte n'en est pas une. */
let derniereTouche = ''
let derniereToucheT = -Infinity
/** Le haut utile par défaut : sous la barre du haut (44 px + 8 de jeu, la voie
 * des popovers) — `--voie-haute` quand barre-etroite.ts la pose. */
const COMPAGNON_HAUT = 52
const COMPAGNON_MARGE = 8
const COMPAGNON_ECART = 12

function majCompagnon(): void {
  const el = elCompagnon
  if (el === null) return
  // Une composition VIVANTE garde son compagnon même quand un autre popover
  // (Couleurs, Calques) a pris la place de `#texte` : c'est sa seule sortie visible.
  const voir = panneauOuvert || composition !== null
  if (el.hidden === voir) {
    // Masqué : ses bulles (ⓘ) partent avec lui — jamais d'infobulle orpheline.
    if (!voir) fermerBulles(el)
    el.hidden = !voir
  }
  const arme = composition === null
  if (el.classList.contains('arme') !== arme) {
    el.classList.toggle('arme', arme)
    compagnonTaille = null
  }
  if (arme && compagnonPose !== '') {
    el.style.transform = ''
    compagnonPose = ''
  }
  // LA FEUILLE : montrée en saisie, Style ouvert ; masquée sinon — sans perdre
  // `ouvert`, qui arme le mode.
  if (elPanneau !== null) {
    const masque = composition === null || !styleOuvert
    if (elPanneau.classList.contains('tx-masque') !== masque) elPanneau.classList.toggle('tx-masque', masque)
    if (elPanneau.classList.contains('tx-feuille') !== !arme) elPanneau.classList.toggle('tx-feuille', !arme)
  }
  bouton('tx-c-style')?.setAttribute('aria-pressed', String(styleOuvert))
  for (const [id, a] of [
    ['tx-c-al-gauche', 'gauche'],
    ['tx-c-al-centre', 'centre'],
    ['tx-c-al-droite', 'droite'],
    ['tx-c-al-justifie', 'justifie'],
  ] as Array<[string, Alignement]>) {
    bouton(id)?.classList.toggle('actif', etat.alignement === a)
  }
  majSelectPolice()
}

/** La liste des polices du compagnon — reconstruite seulement quand la LISTE ou
 * la famille active changent (même clef que `majListePolices`). */
function majSelectPolice(): void {
  const sel = document.getElementById('tx-c-police') as HTMLSelectElement | null
  if (sel === null) return
  const famille = policeCourante()?.famille ?? ''
  const clef = polices.map((q) => q.cle).join('|') + '::' + famille
  if (sel.dataset.clef === clef) return
  sel.dataset.clef = clef
  sel.textContent = ''
  for (const f of familles()) {
    const o = document.createElement('option')
    o.value = f
    o.textContent = f
    if (f === famille) o.selected = true
    sel.appendChild(o)
  }
  // Le `<select>` est remplacé à l'écran par sa rangée de menu (`menu-ui.ts`) :
  // un repeuplement SANS événement doit lui être reflété, sinon elle reste vide.
  refleterMenu(sel)
  compagnonTaille = null
}

/**
 * POSE LE COMPAGNON contre la boîte — `cadre` : ses quatre coins à l'écran
 * (`dessinerTexte`), `null` si elle n'y est pas. AU-DESSUS (12 px), DESSOUS si
 * la marge manque, et sinon du côté qui a le plus de place ; centré sur la boîte
 * et gardé DANS l'écran (8 px). La feuille Style ouverte réduit le bas utile.
 * N'écrit le `transform` qu'à un vrai déplacement.
 */
function placerCompagnon(cadre: number[] | null, cam: Camera): void {
  const el = elCompagnon
  if (el === null || el.hidden || composition === null) return
  const W = cam.viewW
  const H = cam.viewH
  // Remesuré au BESOIN seulement : contenu changé (`null`) ou fenêtre changée.
  if (compagnonTaille === null || compagnonTaille.vw !== W || compagnonTaille.vh !== H) {
    const v = parseFloat(getComputedStyle(document.body).getPropertyValue('--voie-haute'))
    compagnonTaille = { w: el.offsetWidth, h: el.offsetHeight, vw: W, vh: H, haut: Number.isFinite(v) && v > 0 ? v : COMPAGNON_HAUT }
  }
  const { w, h, haut: HAUT } = compagnonTaille
  let bas = H - COMPAGNON_MARGE
  // Un NOMBRE en cache, jamais une lecture de layout (cf. `feuilleHaut`).
  if (styleOuvert && elPanneau !== null && !elPanneau.classList.contains('tx-masque')) {
    bas = Math.min(bas, feuilleHaut - COMPAGNON_MARGE)
  }
  let x: number
  let y: number
  if (cadre === null) {
    x = (W - w) / 2
    y = HAUT
  } else {
    let x0 = Infinity
    let x1 = -Infinity
    let y0 = Infinity
    let y1 = -Infinity
    for (let i = 0; i < 4; i++) {
      const cx = cadre[i * 2]!
      const cy = cadre[i * 2 + 1]!
      if (cx < x0) x0 = cx
      if (cx > x1) x1 = cx
      if (cy < y0) y0 = cy
      if (cy > y1) y1 = cy
    }
    // Une boîte dont un coin n'est pas traçable (zoom profond extrême) : le centre
    // n'a pas de sens, le compagnon attend en haut.
    if (![x0, x1, y0, y1].every(Number.isFinite)) {
      x = (W - w) / 2
      y = HAUT
    } else {
      x = (x0 + x1) / 2 - w / 2
      const dessus = y0 - COMPAGNON_ECART - h
      const dessous = y1 + COMPAGNON_ECART
      if (dessus >= HAUT) y = dessus
      else if (dessous + h <= bas) y = dessous
      // Ni l'un ni l'autre : le côté le plus vaste, tenu dans l'écran.
      else y = y0 - HAUT >= bas - y1 ? HAUT : bas - h
    }
  }
  x = Math.max(COMPAGNON_MARGE, Math.min(x, W - w - COMPAGNON_MARGE))
  y = Math.max(HAUT, Math.min(y, bas - h))
  const pose = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
  if (pose !== compagnonPose) {
    el.style.transform = pose
    compagnonPose = pose
  }
}

/** Efface tout le texte de la boîte — la boîte reste, le curseur au début. */
function effacerTout(): void {
  const c = composition
  if (c === null || c.texte === '') return
  c.texte = ''
  c.caret = 0
  c.crenages.clear()
  reveillerCaret()
  majNote()
  hote?.repeindre()
}

/** Un bouton du compagnon (il ne prend jamais le focus au pointeur, cf. la
 * capture d'`installerCompagnon`) : le clavier (Tab) l'atteint toujours, et
 * Entrée l'active. */
function boutonCompagnon(id: string, action: () => void): void {
  const b = bouton(id)
  if (b === null) return
  auBoutonUi(b, action)
}

function installerCompagnon(): void {
  elCompagnon = document.getElementById('tx-compagnon')
  if (elCompagnon === null) {
    console.warn('[encre] Texte : compagnon absent du DOM')
    return
  }
  // AUCUN BOUTON DU COMPAGNON NE PREND LE FOCUS — y compris la rangée de menu de la
  // police, que `menu-ui.ts` crée après nous : un `pointerdown` empêché en CAPTURE
  // sur le compagnon, pour tout bouton. Le clic suit ; le clavier reste à la boîte.
  elCompagnon.addEventListener(
    'pointerdown',
    (ev) => {
      if (sabotageFocusCompagnon) return
      if (ev.target instanceof Element && ev.target.closest('button') !== null) ev.preventDefault()
    },
    true,
  )
  // « Quitter » : la sortie du mode ARMÉ (la composition a les siennes).
  boutonCompagnon('tx-c-quitter', () => {
    if (composition === null && panneauOuvert) basculerTexte()
  })
  boutonCompagnon('tx-c-style', () => {
    if (composition === null) return
    styleOuvert = !styleOuvert
    majCompagnon()
    // La feuille vient de s'ouvrir : UNE lecture, ici (un geste d'interface).
    mesurerFeuille()
    // la feuille change le bas utile : le compagnon se repose à la frame suivante
    memo = null
    hote?.repeindre()
  })
  boutonCompagnon('tx-c-effacer', () => effacerTout())
  boutonCompagnon('tx-c-annuler', () => annulerTexte())
  boutonCompagnon('tx-c-termine', () => poserLeBloc())
  for (const [id, a] of [
    ['tx-c-al-gauche', 'gauche'],
    ['tx-c-al-centre', 'centre'],
    ['tx-c-al-droite', 'droite'],
    ['tx-c-al-justifie', 'justifie'],
  ] as Array<[string, Alignement]>) {
    boutonCompagnon(id, () => setAlignementTexte(a))
  }
  const sel = document.getElementById('tx-c-police') as HTMLSelectElement | null
  if (sel !== null) {
    sel.addEventListener('pointerdown', (ev) => ev.stopPropagation())
    sel.addEventListener('change', () => {
      const p = policeCourante()
      const q = polices.find((r) => r.famille === sel.value && r.style === (p?.style ?? 'Regular')) ??
        polices.find((r) => r.famille === sel.value)
      if (q) setPoliceTexte(q.cle)
    })
  }
  /**
   * OÙ VA LE CLAVIER QUAND LA LISTE DES POLICES SE REFERME. `menu-ui.ts` rend le
   * focus à sa rangée à CHAQUE choix (même la police déjà en vigueur, qui n'émet
   * pas de `change`) — le contrat des menus du projet (T3b), qu'un parcours AU
   * CLAVIER doit garder (banc:prose). Un focus qui arrive sur cette rangée sans
   * touche de navigation dans l'instant vient donc du pointeur (le posé, lui,
   * n'en donne jamais — capture ci-dessus) : il est relâché, sinon la première
   * touche le marquerait « au clavier » et l'Espace suivante rouvrirait la liste
   * au lieu d'écrire dans la boîte (A27 : rien ne fuit pendant qu'on tape).
   */
  elCompagnon.addEventListener('focusin', (ev) => {
    const t = ev.target
    if (!(t instanceof HTMLElement) || t.id !== 'tx-c-police-menu') return
    const auClavier =
      (derniereTouche === 'Enter' || derniereTouche === ' ' || derniereTouche === 'Escape' || derniereTouche === 'Tab') &&
      performance.now() - derniereToucheT < 400
    if (!auClavier) t.blur()
  })
  // Le haut de la feuille Style, mis en cache (cf. `feuilleHaut`) : à chaque
  // changement de sa taille (ouverture, contenu) et de la fenêtre.
  if (elPanneau !== null && typeof ResizeObserver !== 'undefined') new ResizeObserver(() => mesurerFeuille()).observe(elPanneau)
  window.addEventListener('resize', () => mesurerFeuille())
}

/** Relit le haut de la feuille Style (cf. `feuilleHaut`) — aux seuls moments
 * d'interface ; masquée, elle ne borne rien. Le compagnon se repose ensuite. */
function mesurerFeuille(): void {
  const p = elPanneau
  const haut = p === null || p.classList.contains('tx-masque') ? Infinity : p.getBoundingClientRect().top
  if (haut === feuilleHaut) return
  feuilleHaut = haut
  if (composition !== null) {
    memo = null
    hote?.repeindre()
  }
}

export function installTexte(
  h: TexteHote,
  centreVue: () => { x: number; y: number; nd: number; zoom: number },
): void {
  hote = h
  gfx.label = 'texte'
  elPanneau = document.getElementById('texte')
  if (elPanneau === null) {
    console.warn('[encre] Texte : coquille absente du DOM')
    return
  }
  installerCompagnon()
  // ACTIONS › AJOUTER › « Ajouter du texte » (TB) — la porte qu'était le
  // bouton T de la barre, et la MÊME fonction : elle n'ouvre pas de bloc, elle
  // arme (C.3, cf. `basculerTexte`). `auBoutonUi` : le posé ne monte pas aux
  // filets `window.pointer*` de main.ts (leçon n°70), le clavier passe.
  const act = bouton('act-texte')
  if (act === null) console.warn('[encre] Texte : « Ajouter du texte » absent du DOM')
  else auBoutonUi(act, basculerTexte)
  // LA VOIE DE SECOURS, et elle reste : un canevas où l'on vient de dézoomer à
  // 10⁻⁶ n'offre pas toujours un endroit qu'on veut viser. Elle ouvre au CENTRE
  // DE LA VUE, et son infobulle le dit — c'est ce qui la distingue du posé.
  // Dans le nœud de la caméra et à son zoom local (A53), comme le posé.
  bouton('tx-ajouter')?.addEventListener('click', () => {
    const c = centreVue()
    ouvrirTexte({ x: c.x, y: c.y }, 'centre', c.nd, c.zoom)
  })
  bouton('tx-termine')?.addEventListener('click', () => poserLeBloc())
  bouton('tx-annuler')?.addEventListener('click', () => annulerTexte())
  bouton('tx-reset')?.addEventListener('click', () => resetTexte())
  for (const [id, a] of [
    ['tx-al-gauche', 'gauche'],
    ['tx-al-centre', 'centre'],
    ['tx-al-droite', 'droite'],
    ['tx-al-justifie', 'justifie'],
  ] as Array<[string, Alignement]>) {
    bouton(id)?.addEventListener('click', () => setAlignementTexte(a))
  }
  const t = champ('tx-taille')
  t?.addEventListener('input', () => setTailleTexte(Number(t.value)))
  const ap = champ('tx-approche')
  ap?.addEventListener('input', () => setApprocheTexte(Number(ap.value)))
  const il = champ('tx-interligne')
  il?.addEventListener('input', () => setInterligneTexte(Number(il.value) / 100))
  const lb = champ('tx-lignebase')
  lb?.addEventListener('input', () => setLigneBaseTexte(Number(lb.value)))
  const op = champ('tx-opacite')
  op?.addEventListener('input', () => setOpaciteTexte(Number(op.value) / 100))
  const ep = champ('tx-epaisseur')
  ep?.addEventListener('input', () => setEpaisseurTexte(Number(ep.value)))
  const kr = champ('tx-crenage')
  kr?.addEventListener('input', () => setCrenageTexte(Number(kr.value)))
  const su = champ('tx-souligne')
  su?.addEventListener('change', () => setSouligneTexte(su.checked))
  const mj = champ('tx-majuscules')
  mj?.addEventListener('change', () => setMajusculesTexte(mj.checked))
  const fichier = champ('tx-fichier')
  fichier?.addEventListener('change', () => {
    const f = fichier.files?.[0]
    if (f) void importerPolice(f)
    // Remis à zéro : sans ça, redéposer LE MÊME fichier n'émet plus
    // d'événement `change`, et l'import paraît mort.
    fichier.value = ''
  })
  bouton('tx-importer')?.addEventListener('click', () => fichier?.click())
  // DÉPÔT sur le PANNEAU, jamais sur le canvas — la doctrine de l'import
  // `.encre` (7.2) : le canvas est à l'encre, et un fichier lâché dessus
  // pendant un tracé serait le pire endroit possible pour poser une question.
  elPanneau.addEventListener('dragover', (ev) => {
    ev.preventDefault()
    elPanneau?.classList.add('depot')
  })
  elPanneau.addEventListener('dragleave', () => elPanneau?.classList.remove('depot'))
  elPanneau.addEventListener('drop', (ev) => {
    elPanneau?.classList.remove('depot')
    const f = ev.dataTransfer?.files?.[0]
    // Un fichier de BROSSES (L2a) n'est pas une police : il continue jusqu'au
    // filet de dépôt (`nav.ts`), qui l'importe dans la bibliothèque.
    if (f !== undefined && estFichierBrosses(f.name)) return
    ev.preventDefault()
    if (f) void importerPolice(f)
  })
  // Le clavier : en CAPTURE, pour précéder tous les gestionnaires du projet.
  window.addEventListener('keydown', surTouche, true)
  const panneau = elPanneau
  onPopoverChange(() => {
    const ouvert = panneau.classList.contains('ouvert')
    if (ouvert === panneauOuvert) return
    panneauOuvert = ouvert
    if (ouvert) void chargerEmbarquees()
    majPanneau()
  })
  majPanneau()
}

// ──────────────────────────────────── banc ───────────────────────────────────

/** Lecture d'état — une VUE de ce que l'application lit, jamais un second état. */
export function texteLecture(): {
  actif: boolean
  panneauOuvert: boolean
  /** Le prochain posé sur le canevas ouvrira-t-il une boîte là où il tombe ?
   * Rendu par la MÊME fonction que le gestionnaire consulte — un banc qui
   * recomposerait la condition prouverait son arithmétique, pas le geste. */
  arme: boolean
  etat: EtatTexte
  policesPretes: boolean
  polices: Array<{ cle: string; famille: string; style: string; upem: number; glyphes: number; alerte: string | null }>
  refus: string[]
  /** La phrase que le panneau et le toast disent réellement, ou `null`. */
  ennuis: string | null
  policeCourante: string | null
  composition: {
    texte: string
    caret: number
    bx: number
    by: number
    bl: number
    zoomBase: number
    /** Le nœud dont `bx`/`by`/`bl`/`zoomBase` portent les unités (A53). */
    nd: number
    crenages: Array<[number, number]>
    lignes: number
    /** Position et largeur de CHAQUE ligne, en px de dessin. Sans elles, un
     * banc qui compte les contours trouve le même nombre pour les quatre
     * alignements — une grandeur qui ne SÉPARE pas les cas qu'elle prétend
     * distinguer ne mesure rien (leçon n°85). */
    lignesPos: Array<{ x0: number; largeur: number; y: number }>
    glyphes: number
    /** Abscisse du PREMIER glyphe posé : la grandeur que le crénage déplace. */
    premierX: number
    hauteur: number
    contours: number
  } | null
  geste: string | null
  overlay: {
    visible: boolean
    rebuilds: number
    dernierMs: number
    pireMs: number
    contours: number
    /** Abscisse du repère de largeur d'encre TRACÉ (px de dessin), ou `null`
     * s'il ne l'a pas été — constat n°20, cf. `texteStats.repereEncre`. */
    repereEncre: number | null
  }
} {
  const c = composition
  const mise = c === null ? MISE_VIDE : miseCourante()
  return {
    actif: composition !== null,
    panneauOuvert,
    arme: arme(),
    // Par la porte unique, comme les deux autres lectures — jamais un
    // étalement de plus (le motif de la quatrième porte de `guides.ts`).
    etat: etatTexte(),
    policesPretes,
    polices: polices.map((p) => ({
      cle: p.cle,
      famille: p.famille,
      style: p.style,
      upem: p.upem,
      // Le nombre de contours d'un « B » : une lecture qui prouve que la fonte
      // est vraiment décodée, et pas seulement présente dans la liste.
      glyphes: p.glyphe(p.gid(66), 1).contours.length,
      alerte: p.alerte(),
    })),
    refus: [...refusPolices],
    // Ce que le panneau et le toast du posé DISENT, par la même fonction :
    // le banc lit la phrase réelle, jamais une seconde formulation.
    ennuis: ennuis(mise),
    policeCourante: policeCourante()?.cle ?? null,
    composition:
      c === null
        ? null
        : {
            texte: c.texte,
            caret: c.caret,
            bx: c.bx,
            by: c.by,
            bl: c.bl,
            zoomBase: c.zoomBase,
            nd: c.nd,
            crenages: [...c.crenages],
            lignes: mise.lignes.length,
            lignesPos: mise.lignes.map((l) => ({
              x0: +l.x0.toFixed(3),
              largeur: +l.largeur.toFixed(3),
              y: +l.y.toFixed(3),
            })),
            glyphes: mise.poses.length,
            premierX: mise.poses.length === 0 ? 0 : +mise.poses[0]!.x.toFixed(3),
            hauteur: +mise.hauteur.toFixed(3),
            contours: traitsDuBloc().length,
          },
    geste: prise,
    overlay: {
      visible: gfx.visible,
      rebuilds: texteStats.rebuilds,
      dernierMs: texteStats.dernierMs,
      pireMs: texteStats.pireMs,
      contours: texteStats.contours,
      repereEncre: texteStats.repereEncre,
    },
  }
}

/** Les commandes, par le MÊME chemin que les boutons du panneau — un banc ne
 * doit jamais pouvoir prouver un chemin que l'utilisateur n'a pas. */
export const texteBanc = {
  saboterFocusCompagnon: (v: boolean): void => {
    sabotageFocusCompagnon = v
  },
  ouvrir: (x: number, y: number): void => ouvrirTexte({ x, y }),
  taper: (s: string): void => {
    for (const ch of s) inserer(ch)
  },
  touche: (k: string): void => {
    if (composition === null) return
    // Passe par le VRAI gestionnaire : un banc qui appellerait `effacer()` en
    // direct ne prouverait rien du câblage clavier.
    surTouche(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
  },
  caret: (i: number): void => {
    if (composition === null) return
    composition.caret = Math.max(0, Math.min(i, composition.texte.length))
    reveillerCaret()
  },
  boite: (bx: number, by: number, bl: number): void => {
    if (composition === null) return
    composition.bx = bx
    composition.by = by
    composition.bl = bl
    memo = null
    hote?.repeindre()
  },
  poser: (): void => poserLeBloc(),
  annuler: (): void => annulerTexte(),
  police: (cle: string): void => setPoliceTexte(cle),
  taille: (v: number): void => setTailleTexte(v),
  approche: (v: number): void => setApprocheTexte(v),
  interligne: (v: number): void => setInterligneTexte(v),
  ligneBase: (v: number): void => setLigneBaseTexte(v),
  opacite: (v: number): void => setOpaciteTexte(v),
  epaisseur: (v: number): void => setEpaisseurTexte(v),
  alignement: (a: Alignement): void => setAlignementTexte(a),
  souligne: (v: boolean): void => setSouligneTexte(v),
  majuscules: (v: boolean): void => setMajusculesTexte(v),
  crenage: (v: number): void => setCrenageTexte(v),
  reset: (): void => resetTexte(),
  /** Charge les fontes embarquées et rend la main quand elles sont lisibles :
   * le banc doit pouvoir ATTENDRE, pas deviner. */
  pretes: (): Promise<void> => chargerEmbarquees(),
  /** LE COMPTEUR DE COMPOSITIONS, lu SANS rien composer — et c'est tout le
   * point : `texteLecture()` compose pour se rendre, donc l'encadrer d'appels à
   * `texte()` mesurerait la sonde autant que le sujet (leçon n°75). */
  compositions: (): number => texteStats.compositions,
  /** Importe depuis des octets bruts — le geste réel est le glisser-déposer,
   * celui-ci évite au banc de fabriquer un `File` par le presse-papiers. */
  importerOctets: (buf: ArrayBuffer, nom: string): number => {
    // Même protection que le glisser-déposer : c'est par cette fenêtre que le
    // banc fait entrer les fontes PIÉGÉES, elle doit donc refuser comme lui.
    let lu: ReturnType<typeof lirePolice>
    try {
      lu = lirePolice(buf, `import:${nom}`)
    } catch (e) {
      hote?.toast(`« ${nom} » — fichier illisible (${(e as Error).message})`)
      return 0
    }
    if (estRefus(lu)) {
      hote?.toast(`« ${nom} » — ${lu.erreur}`)
      return 0
    }
    for (const p of lu) {
      const i = polices.findIndex((q) => q.cle === p.cle)
      if (i >= 0) polices.splice(i, 1)
    }
    enregistrerPolices(lu)
    etat.policeCle = lu[0]!.cle
    apresReglage()
    return lu.length
  },
}
