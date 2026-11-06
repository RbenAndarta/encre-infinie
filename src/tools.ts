import {
  chargerBrosses,
  ecrireBrosse,
  ecrireBrosses,
  ecrireRecentes,
  effacerBrosse,
  lireRecentes,
  NOM_BROSSE_MAX,
  nomBrosseNormalise,
  nouvelIdPerso,
  RECENTES_N,
  relireEnveloppe,
  type BrosseDef,
} from './bibliotheque'
import { ouvrirStudioSur, peindreGeometrie, studioGardeClavier, toggleStudio } from './brushstudio'
import {
  ecrireFichierBrosses,
  EXT_BROSSE,
  EXT_BROSSES,
  lireFichierBrosses,
  nomFichierBrosses,
} from './encrebrosse'
import { dansUnChamp } from './champs'
import { ATTENUATION_DIAMETRES, type OpaciteTrait } from './couverture/opacite'
// `prefs.ts` n'importe RIEN de `src/` : aucun cycle possible en venant y lire.
import { delaiAmorcageMs, experimentalActif, onExperimental, RAFALE_PERIODE_MS } from './prefs'
import {
  courbePerso,
  shapePressureDe,
  estIdentitePortee,
  lireCourbe,
  onCourbeChange,
  relireCourbe,
  remplacerCourbe,
  setPressureTool,
  enregistrer as enregistrerCourbes,
  type NoeudCourbe,
} from './pressure'
import {
  amplitude,
  DYN_DEF,
  onDynamicsChange,
  setAmplitude,
  setDynamicsTool,
  usineDyn,
  dynPerso,
  enregistrer as enregistrerDynamique,
} from './dynamics'
import {
  tiltAmount,
  tiltSeuil,
  setTiltAmount,
  setTiltSeuil,
  tiltOutil,
  tiltEstUsine,
  onTiltChange,
  enregistrerTilt,
  TILT_DEF,
  TILT_SEUIL_DEF,
  usineTilt,
  tiltPerso,
  SEUIL_USINE as TILT_SEUIL_USINE,
} from './tilt'
import {
  CANAUX,
  CD_DEF,
  cdEstUsine,
  cdPerso,
  cdOutil,
  cdReglage,
  cdTous,
  enregistrerCouleurDyn,
  onCouleurChange,
  setCdReglage,
} from './colordyn'
import {
  onStabChange,
  reglage,
  setReglage,
  setStabTool,
  stabEstUsine,
  STAB_DEF,
  stabPerso,
  enregistrer as enregistrerStab,
  type CleReglage,
} from './stabilize'
import { placerPanneau, type Placement } from './placement'
import { auBoutonUi } from './panneau-ui'
import { tessellateStroke, type BrushOptions } from './tessellate'
// `theme.ts` n'importe RIEN de `src/` (règle écrite en tête du module) :
// aucun cycle possible en venant y lire les jetons d'apparence.
import { jeton, onApparence } from './theme'
import { estOutilCoupe, estOutilSelection, estPerso, NOTE_BOUT_ARRONDI, NOTE_BOUT_ARRONDI_DETAIL, type BrushKind, type IdBrosse, type IdPerso, type OutilSelection, type ToolKind } from './types'

/**
 * Coquille d'interface façon Procreate (DOM, hors chemin chaud) :
 * barre haute (édition à gauche, peinture à droite), sidebar
 * Taille/Modify/Opacité + Undo/Redo (maintien = rafale), popover brosses.
 * Un seul popover ouvert à la fois (brosses / couleur / calques).
 * Raccourcis : p/b/t/h brosses, e gomme, s/v lasso.
 *
 * Vague 4.1 — la sidebar : pastille de valeur pendant le glissement, bouton
 * Modify = ouvre/ferme les réglages de la brosse courante, Annuler/Rétablir
 * grisés quand leur pile est vide. Tout y est ÉVÉNEMENTIEL (aucune boucle,
 * aucun observateur) et les écouteurs ne touchent que ses propres éléments.
 */

/** Le vocabulaire d'outils vit dans `types.ts` (module feuille) depuis la T10 —
 * ré-exporté ici, où quatre modules l'importent déjà. */
export type { ToolKind } from './types'

/**
 * MODE DE SÉLECTION (vague 6, T4) — la géométrie que dessine l'outil de
 * sélection, pas un outil de plus : les trois produisent un POLYGONE en px
 * écran et repartent dans le MÊME chemin (`selectByLasso`), donc ils héritent
 * sans rien payer de la règle non nulle, de la découpe différée, du garde d'arc
 * et de la teinte. La liste est une DONNÉE et le libellé y est attaché : un
 * mode neuf ne doit pas obliger à retrouver trois `switch`.
 *
 * `'auto'` (T6) est le premier qui ne produit AUCUNE géométrie : il désigne un
 * trait de référence et balaie le document par distance de COULEUR. Il entre
 * malgré tout ici, parce que ce que la liste énumère est « ce que l'outil de
 * sélection fait de mon geste », pas « quelle forme il trace » — et parce que
 * le prix de l'ajout est exactement ce que la T4 avait promis : cette ligne, un
 * bouton dans le DOM, et rien d'autre côté persistance ni côté onglets.
 */
/**
 * LAQUELLE DES DEUX BARRES (constat n°31 : « le modal de sélection est très mal
 * présenté, trop d'options, tout en vrac »).
 *
 * Procreate n'a pas un modal de sélection : il a DEUX outils dans la barre
 * haute — S (Sélection) et V (Transformation) — et chacun ouvre SA barre. Nos
 * deux boutons `#btn-selection` et `#btn-transform` existaient déjà et menaient
 * tous deux au MÊME outil (`lasso`), sans que rien ne les distingue : c'est
 * cette distinction-là, et rien d'autre, que ce type porte.
 */
export type SelBarre = 'selection' | 'transform'

export type SelMode = 'lasso' | 'polygonal' | 'rect' | 'ellipse' | 'auto'
export const SEL_MODES: Array<{ id: SelMode; libelle: string }> = [
  { id: 'lasso', libelle: 'Lasso' },
  { id: 'polygonal', libelle: 'Polygone' },
  { id: 'rect', libelle: 'Rectangle' },
  { id: 'ellipse', libelle: 'Ellipse' },
  { id: 'auto', libelle: 'Automatique' },
]
/** Clef de persistance du mode de sélection (relecture DÉFENSIVE : tout ce qui
 * n'appartient pas à `SEL_MODES` retombe sur le lasso — un stockage écrit par
 * une version future, ou trafiqué, ne doit pas laisser l'outil dans un mode que
 * l'interface ne sait pas montrer). */
const LS_SELMODE = 'encre-selmode-v1'
/** Portée de la gomme (T16) : « actif » (défaut) ou « tous ». */
const LS_ERASER_SCOPE = 'encre-gomme-portee-v1'
/** Portée d'ÉCHELLE de la gomme (A20) : « toutes » (défaut) ou « cette ». */
const LS_ERASER_ECHELLE = 'encre-gomme-echelle-v1'
/** Mode de la gomme (bloc 7, gomme comme Procreate) : « pixel » (défaut) ou « trait ». */
const LS_ERASER_MODE = 'encre-gomme-mode-v1'
/** La BROSSE de la gomme (même tranche) : l'id d'une carte de la bibliothèque, ou
 * « gomme » pour la carte Gomme — sa forme à elle, le défaut. */
const LS_ERASER_BROSSE = 'encre-gomme-brosse-v1'

interface BrushDef {
  /**
   * Nom complet, porté par le `title` de la tuile ET par son `aria-label`.
   * C'est le SEUL texte d'une tuile depuis B4 : le libellé de deux lettres qui
   * l'accompagnait a disparu avec les vignettes rendues, qui étaient sa raison
   * d'attendre (« un emoji ou deux lettres, c'est le même aveu : on ne sait pas
   * encore montrer le trait »).
   */
  title: string
  min: number
  max: number
  step: number
  def: number
  /** réponse à la pression quand elle est activée */
  thinning: number
  defPressure: boolean
  defOpacity: number
  defStreamline: number
  /** fuseaux d'extrémités (× la taille de brosse) */
  taperStart: number
  taperEnd: number
  /**
   * TROIS CHAMPS AJOUTÉS EN B2, et ils ne sont pas des réglages de plus : ils
   * étaient DÉJÀ dans `defaultsFor`, en dur, sous la forme `taperTip: 0`,
   * `grain: 0` et surtout `tip: kind === 'highlight' ? 'flat' : 'round'`. Ce
   * ternaire était le dernier endroit du fichier où une brosse était nommée
   * dans du code au lieu d'être décrite par une donnée — avec douze brosses de
   * plus, il en aurait fallu quatre. Les valeurs des quatre historiques sont
   * reprises telles quelles : le neutre est bit-identique par construction.
   */
  defTip: 'round' | 'flat'
  defTaperTip: number
  defGrain: number
  /**
   * TRAIT DOUX (moteur de brosses, D1) — présent : la brosse ne peint pas en
   * ruban mais en COUVERTURE analytique (`src/couverture/`), et `durete` est la
   * dureté d'usine de son bord (fraction du rayon à pleine couverture : 0 = tout
   * en dégradé, 1 = bord net). Absent : un ruban, comme les seize d'avant.
   * Optionnel, donc sans une ligne de plus aux seize brosses existantes.
   */
  couverture?: { durete: number }
  /** La FAMILLE (le « set » de Procreate) où la bibliothèque la range — L1. Une
   * brosse perso naît dans celle de la brosse qu'on a dupliquée. */
  famille: FamilleUsine
}

/**
 * LES FAMILLES D'USINE (bibliothèque vivante, L1) — les « sets » de Procreate, dans
 * l'ordre où la bibliothèque les montre. Un TÉMOIN (`Record<…, string>`) : une
 * famille nommée dans `BRUSHES` sans être posée ici ne compile pas, donc aucune
 * brosse ne peut tomber dans une famille que la grille ne montre pas (leçon n°79).
 * Le regroupement est un choix de GOÛT, à faire trancher par Reda.
 */
type FamilleUsine = 'encrage' | 'croquis' | 'peinture' | 'marqueurs' | 'aerographe'
const FAMILLES: Record<FamilleUsine, string> = {
  encrage: 'Encrage',
  croquis: 'Croquis',
  peinture: 'Peinture',
  marqueurs: 'Marqueurs',
  aerographe: 'Aérographe',
}
const ORDRE_FAMILLES = Object.keys(FAMILLES) as FamilleUsine[]
function estFamille(f: string): f is FamilleUsine {
  return Object.prototype.hasOwnProperty.call(FAMILLES, f)
}

/**
 * LES RAYONS DE LA BIBLIOTHÈQUE À DEUX COLONNES (bloc 7, TL) — ce que la colonne
 * de gauche propose : les Récentes en tête, chaque famille d'usine, puis, sous un
 * filet, « Mes brosses ». Une brosse d'usine est dans SA famille ; une brosse
 * perso dans « Mes brosses » et nulle part ailleurs — chaque brosse est dans
 * exactement un rayon, les Récentes à part. La `famille` qu'une perso porte dans
 * ses DONNÉES (celle de sa source, L1) ne bouge pas : l'export « Famille » la lit.
 * Un rayon sans brosse à montrer cache son onglet (l'Aérographe hors du drapeau
 * Expérimental, des Récentes encore vides, aucune brosse perso).
 */
/**
 * « Gomme » (bloc 7, gomme comme Procreate) : le rayon de la carte Gomme, en tête,
 * montré sous la gomme SEULE. Jamais écrit dans `LS_RAYON` — `estRayon` ne le
 * reconnaît pas : le rayon montré sous la gomme est `rayonGomme`, à part, et
 * celui de la peinture ne bouge pas quand on parcourt la bibliothèque en gommant.
 */
type Rayon = 'gomme' | 'recentes' | FamilleUsine | 'perso'
const RAYONS: Rayon[] = ['gomme', 'recentes', ...ORDRE_FAMILLES, 'perso']
function estRayon(r: string): r is Rayon {
  return r === 'recentes' || r === 'perso' || estFamille(r)
}
function nomRayon(r: Rayon): string {
  return r === 'gomme' ? 'Gomme' : r === 'recentes' ? 'Récentes' : r === 'perso' ? 'Mes brosses' : FAMILLES[r]
}
/** Le pictogramme de chaque rayon (16 px, trait du thème — l'idiome des icônes
 * de la barre haute). Des constantes : rien ici ne vient d'un utilisateur. */
const ICONES_RAYON: Record<Rayon, string> = {
  // Le glyphe du bouton Gomme de la barre (`index.html`, `#btn-gomme`).
  gomme: '<path d="m5.5 12.6 5.6-5.6a1.4 1.4 0 0 1 2 0l2.3 2.3a1.4 1.4 0 0 1 0 2l-4.2 4.2H8z"/><path d="M4.5 15.5h11"/>',
  recentes: '<circle cx="10" cy="10" r="6.5"/><path d="M10 6.5V10l2.5 1.6"/>',
  encrage: '<path d="m13.6 3.6 2.8 2.8-8.6 8.6-3.8 1 1-3.8z"/><path d="m11.6 5.6 2.8 2.8"/>',
  croquis: '<path d="M4 16l1.4-4.6 7.8-7.8 3.2 3.2-7.8 7.8z"/><path d="m11.6 5.2 3.2 3.2"/>',
  peinture: '<path d="M16.5 3.5 10 10"/><path d="M9.3 10.7c-1.9.2-3 1.4-3.4 3.9 2.5-.4 3.7-1.5 3.9-3.4z" fill="currentColor" stroke="none"/>',
  marqueurs: '<rect x="7" y="3.5" width="6" height="8.5" rx="1.2"/><path d="m8 12 .6 4.5h2.8L12 12"/>',
  aerographe: '<path d="M8 10.5h7v5H8z"/><path d="M11.5 10.5V8"/><circle cx="5" cy="6" r=".8" fill="currentColor"/><circle cx="7.5" cy="4.5" r=".8" fill="currentColor"/><circle cx="4" cy="9" r=".8" fill="currentColor"/>',
  perso: '<circle cx="10" cy="7" r="3"/><path d="M4.5 16.5a5.5 5.5 0 0 1 11 0"/>',
}
/** Le rayon ouvert et la brosse active — des réglages d'INTERFACE, donc
 * `localStorage`, comme les récentes (TL). */
const LS_RAYON = 'encre-brosses-famille-v1'
const LS_BROSSE_ACTIVE = 'encre-brosse-active-v1'
/** L'APPUI LONG sur une carte de brosse (TL) — celui des cartes de Repères
 * (TP2) : 500 ms réelles, 8 px écran de tolérance ; le clic natif qui suit est
 * avalé pendant `AVALE_MS` ; une suppression armée se désarme seule. */
const APPUI_LONG_MS = 500
const APPUI_TOLERANCE_PX = 8
const AVALE_MS = 400
/** Un appui resté sans relâché plus longtemps que ceci (ms d'horodatage) est
 * abandonné au posé suivant — un relâché perdu ne tue pas l'appui long. */
const APPUI_PERIME_MS = 2000
const SUPPR_ARME_MS = 4000
/** Une clef d'interface relue — `null` si elle est absente ou si le stockage est
 * fermé (navigation privée, quota). */
function lireLs(cle: string): string | null {
  try {
    return localStorage.getItem(cle)
  } catch {
    return null
  }
}
function ecrireLs(cle: string, v: string): void {
  try {
    localStorage.setItem(cle, v)
  } catch {
    // navigation privée, quota : la valeur vit le temps de la session
  }
}

/**
 * ⚠️ LES DOUZE DE B2 SONT DES DONNÉES, PAS DU CODE. Chaque ligne décrit une
 * brosse avec les seuls leviers que le moteur expose déjà ; aucune n'a demandé
 * une ligne de tessellateur. Les valeurs viennent du § C du rapport d'analyse
 * des brosses, et la seule colonne que ce rapport ne fixait pas — `step` —
 * suit une règle écrite : pas de 0,5 sous 20 px de course, 1 au-delà.
 *
 * ⚠️ LA COLONNE `label` A DISPARU EN B4, et sa disparition est le SUJET de la
 * tranche. Elle portait deux lettres (`Cs`, `Cg`, `Fu`…) que B2 assumait comme
 * provisoires en écrivant sa propre condamnation : « la vraie réponse est la
 * vignette RENDUE — un emoji ou deux lettres, c'est le même aveu : on ne sait
 * pas encore montrer le trait ». La tuile montre désormais un mini-trait tracé
 * par la brosse avec SES réglages ; il ne reste donc aucun texte à porter, et
 * le nom complet vit dans `title` comme avant.
 *
 * `thinning` est renseigné même sur les brosses SANS pression : il ne sert alors
 * à rien, mais l'utilisateur peut activer la pression sur n'importe quelle
 * brosse, et une valeur nulle lui donnerait un trait mort au premier essai.
 */
const BRUSHES: Record<BrushKind, BrushDef> = {
  pen: { title: 'Stylo (p)', min: 2, max: 12, step: 0.5, def: 6, thinning: 0.6, defPressure: true, defOpacity: 1, defStreamline: 0.3, taperStart: 0.6, taperEnd: 1.4, defTip: 'round', defTaperTip: 0, defGrain: 0, famille: 'encrage' },
  paint: { title: 'Pinceau (b)', min: 4, max: 32, step: 0.5, def: 12, thinning: 0.8, defPressure: true, defOpacity: 1, defStreamline: 0.4, taperStart: 0.8, taperEnd: 2, defTip: 'round', defTaperTip: 0, defGrain: 0, famille: 'peinture' },
  tech: { title: 'Stylo technique (t)', min: 1, max: 25, step: 2, def: 5, thinning: 0.5, defPressure: false, defOpacity: 1, defStreamline: 0.25, taperStart: 0, taperEnd: 0, defTip: 'round', defTaperTip: 0, defGrain: 0, famille: 'encrage' },
  highlight: { title: 'Surligneur (h)', min: 10, max: 48, step: 1, def: 22, thinning: 0.45, defPressure: true, defOpacity: 0.45, defStreamline: 0.3, taperStart: 0, taperEnd: 0, defTip: 'flat', defTaperTip: 0, defGrain: 0, famille: 'marqueurs' },
  crayon: { title: 'Crayon sec', min: 1.5, max: 14, step: 0.5, def: 4, thinning: 0.55, defPressure: true, defOpacity: 1, defStreamline: 0.15, taperStart: 0.3, taperEnd: 0.6, defTip: 'round', defTaperTip: 0.25, defGrain: 0.55, famille: 'croquis' },
  crayonGras: { title: 'Crayon gras', min: 4, max: 28, step: 1, def: 10, thinning: 0.75, defPressure: true, defOpacity: 1, defStreamline: 0.2, taperStart: 0.4, taperEnd: 0.8, defTip: 'round', defTaperTip: 0.35, defGrain: 0.8, famille: 'croquis' },
  fusain: { title: 'Fusain', min: 8, max: 60, step: 1, def: 20, thinning: 0.85, defPressure: true, defOpacity: 1, defStreamline: 0.1, taperStart: 0.2, taperEnd: 0.5, defTip: 'flat', defTaperTip: 0.4, defGrain: 1, famille: 'croquis' },
  bille: { title: 'Stylo bille', min: 1, max: 8, step: 0.5, def: 2.5, thinning: 0.25, defPressure: true, defOpacity: 1, defStreamline: 0.35, taperStart: 0.2, taperEnd: 0.4, defTip: 'round', defTaperTip: 0.15, defGrain: 0.2, famille: 'encrage' },
  plume: { title: 'Plume d\'encrage', min: 2, max: 20, step: 0.5, def: 6, thinning: 0.7, defPressure: true, defOpacity: 1, defStreamline: 0.45, taperStart: 0.5, taperEnd: 1.6, defTip: 'round', defTaperTip: 0, defGrain: 0, famille: 'encrage' },
  calligraphie: { title: 'Plume calligraphique', min: 4, max: 36, step: 1, def: 12, thinning: 0.6, defPressure: true, defOpacity: 1, defStreamline: 0.65, taperStart: 1.2, taperEnd: 2.4, defTip: 'flat', defTaperTip: 0, defGrain: 0, famille: 'encrage' },
  monoligne: { title: 'Trait monoligne', min: 1, max: 16, step: 0.5, def: 3, thinning: 0.3, defPressure: false, defOpacity: 1, defStreamline: 0.55, taperStart: 0, taperEnd: 0, defTip: 'round', defTaperTip: 0, defGrain: 0, famille: 'encrage' },
  traceur: { title: 'Traceur technique', min: 0.5, max: 12, step: 0.5, def: 2, thinning: 0.3, defPressure: false, defOpacity: 1, defStreamline: 0.75, taperStart: 0, taperEnd: 0, defTip: 'round', defTaperTip: 0, defGrain: 0, famille: 'encrage' },
  marqueur: { title: 'Marqueur', min: 8, max: 50, step: 1, def: 18, thinning: 0.3, defPressure: false, defOpacity: 1, defStreamline: 0.3, taperStart: 0, taperEnd: 0, defTip: 'flat', defTaperTip: 0, defGrain: 0.15, famille: 'marqueurs' },
  feutre: { title: 'Feutre à pointe souple', min: 3, max: 30, step: 1, def: 9, thinning: 0.65, defPressure: true, defOpacity: 1, defStreamline: 0.35, taperStart: 0.3, taperEnd: 1, defTip: 'round', defTaperTip: 0.2, defGrain: 0.1, famille: 'marqueurs' },
  pinceauSouple: { title: 'Pinceau souple', min: 4, max: 48, step: 1, def: 14, thinning: 0.85, defPressure: true, defOpacity: 1, defStreamline: 0.4, taperStart: 0.8, taperEnd: 2.2, defTip: 'round', defTaperTip: 0, defGrain: 0.1, famille: 'peinture' },
  pinceauSec: { title: 'Pinceau sec', min: 6, max: 44, step: 1, def: 16, thinning: 0.7, defPressure: true, defOpacity: 1, defStreamline: 0.25, taperStart: 0.4, taperEnd: 1, defTip: 'flat', defTaperTip: 0.15, defGrain: 0.85, famille: 'peinture' },
  // D1 : le premier trait DOUX. Grosse course (un ciel se peint large), pression
  // → taille comme les autres (pression → opacité : D2), bord entièrement doux
  // d'usine, sans fuseau ni grain (le grain en alpha des traits doux : D5).
  aerographe: { title: 'Aérographe', min: 6, max: 160, step: 1, def: 48, thinning: 0.45, defPressure: true, defOpacity: 1, defStreamline: 0.3, taperStart: 0, taperEnd: 0, defTip: 'round', defTaperTip: 0, defGrain: 0, couverture: { durete: 0 }, famille: 'aerographe' },
}

/**
 * Bornes et réponse à la pression de la GOMME (vague 4.1) — une brosse à part
 * entière, avec sa propre course de taille.
 *
 * Ses fuseaux et son embout ONT vécu ici ; ils n'y sont plus. Depuis les
 * tranches 4.7 et 4.8 ce sont des réglages par brosse portés par
 * `eraserSettings`, et les laisser en double ici aurait donné deux vérités
 * pour la même chose — exactement ce que la règle du fichier interdit (les
 * bornes se lisent au MODÈLE, un curseur n'en est qu'un reflet).
 */
const ERASER_DEF = { min: 6, max: 60, step: 1, def: 14, thinning: 0.3 }

/** Bornes de l'OPACITÉ d'une brosse — une seule source, ici. Les deux curseurs
 * (sidebar et popover) les REÇOIVENT à l'installation ; `opacityStep` les lit
 * ici et jamais sur le DOM. Même règle que `BRUSHES`/`ERASER_DEF` pour la
 * taille : un curseur est un reflet, l'interroger à la place du modèle a
 * réellement produit un palier calculé sur la course d'un AUTRE outil. */
const OPACITE_DEF = { min: 0.05, max: 1, step: 0.05 }

/** Bornes du LISSAGE (StreamLine) — même règle qu'`OPACITE_DEF` : elles étaient
 * écrites en dur sur le curseur du popover, donc invisibles à qui n'a pas le
 * DOM sous les yeux. Le Brush Studio les demande ; deux littéraux auraient fait
 * deux vérités. */
const LISSAGE_DEF = { min: 0, max: 0.75, step: 0.05 }

/** Les noms des outils d'USINE ; une brosse perso porte le sien (`nomDe`). */
const NOMS: Record<BrushKind | 'eraser' | OutilSelection, string> = {
  pen: 'Stylo',
  paint: 'Pinceau',
  tech: 'Technique',
  highlight: 'Surligneur',
  crayon: 'Crayon sec',
  crayonGras: 'Crayon gras',
  fusain: 'Fusain',
  bille: 'Stylo bille',
  plume: 'Plume d\'encrage',
  calligraphie: 'Plume calligraphique',
  monoligne: 'Trait monoligne',
  traceur: 'Traceur technique',
  marqueur: 'Marqueur',
  feutre: 'Feutre à pointe souple',
  pinceauSouple: 'Pinceau souple',
  pinceauSec: 'Pinceau sec',
  aerographe: 'Aérographe',
  eraser: 'Gomme',
  lasso: 'Lasso',
  scissors: 'Ciseaux',
  cut: 'Cutter',
}

/**
 * Les CISEAUX (T10) n'ont volontairement PAS de lettre, et c'est une question de
 * gate, pas un oubli : Illustrator les met sur `C`, qui ouvre chez nous la
 * palette de couleurs, et `X` — le glyphe universel du coupé — permute déjà
 * primaire et secondaire (`palette.ts`). Inventer une troisième lettre au
 * hasard, ce serait une liaison cachée de plus à découvrir ; le bouton de la
 * barre haute est l'affordance, et Reda tranchera la lettre s'il en veut une.
 *
 * Le CUTTER (T20) non plus, et le raisonnement est le même à une lettre près :
 * la branche `outil-cutter` l'avait mis sur `x`, qui n'était pas encore pris à
 * l'époque ; il l'est depuis la vague 5. `K`, l'autre candidat naturel (Knife),
 * est le verrou d'épaisseur — et les deux écouteurs vivant sur `window` sans
 * arrêter la propagation, choisir la lame au clavier basculerait AUSSI un mode
 * de dessin persistant qui change le rendu de tous les traits suivants.
 */
const KEYS: Record<string, ToolKind> = {
  p: 'pen',
  b: 'paint',
  t: 'tech',
  h: 'highlight',
  e: 'eraser',
  v: 'lasso',
  s: 'lasso',
}

interface BrushSettings {
  size: number
  opacity: number
  pressure: boolean
  streamline: number
  /**
   * EFFILAGE (4.7) — longueurs des fuseaux, en MULTIPLES de la taille de
   * brosse et non en px : une grosse brosse doit avoir un fuseau
   * proportionnellement long, sinon le réglage ne veut pas dire la même chose
   * d'une brosse à l'autre. `brushParams` les convertit en px de dessin.
   */
  taperStart: number
  taperEnd: number
  /**
   * GRAIN « Texturized » (8.9), 0 à 1 — zéro sur les quatre brosses
   * historiques, ce qui garde leur neutre STRUCTUREL : le shader court-circuite
   * son prélèvement à zéro. Ce n'est PLUS le défaut de toutes depuis B2, qui en
   * fait une décision par brosse (huit des seize en portent un d'usine, cf.
   * `defGrain` dans `BRUSHES`).
   */
  grain: number
  /** Épaisseur RÉSIDUELLE du bout, en fraction du rayon plein (le « Tip » de
   * Procreate : bas = pointe fine, haut = pointe épaisse). 0 = la pointe va à
   * zéro, c'est-à-dire exactement le comportement d'avant la tranche. */
  taperTip: number
  /** « Link Tip Sizes » : les deux longueurs bougent ensemble. */
  taperLie: boolean
  /** Forme du bout (4.8). Le moteur sait faire les deux depuis l'étape 1 — le
   * surligneur est `flat` — mais seule la gomme le laissait en dur. */
  tip: 'round' | 'flat'
  /**
   * DURETÉ du bord (moteur de brosses, D1), 0 à 1 — fraction du rayon à pleine
   * couverture. Ne vaut que pour une brosse à COUVERTURE (`BrushDef.couverture`,
   * l'Aérographe) : les rubans l'ignorent, et elle y reste à 1 (net), leur
   * nature. Rangée par brosse comme ses voisines, persistée avec elles.
   */
  durete: number
  /**
   * L'OPACITÉ d'une brosse à COUVERTURE (moteur de brosses, D2) — ce que
   * Procreate range sous Apple Pencil (Pressure → Opacity), Dynamics (Speed →
   * Opacity), Taper (Opacity) et Stroke Path (Fall Off). ZÉRO partout d'usine :
   * un trait doux neuf est celui de D1, au bit. Les rubans les ignorent et les
   * gardent à zéro (le setter refuse hors couverture), comme la dureté. Figés
   * dans le trait au relâché (`src/couverture/opacite.ts`), jamais relus après.
   */
  /** Pression → opacité, 0 à 1 (stylet seulement). */
  opaPression: number
  /** Vitesse → opacité, −1 à 1 : le SIGNE choisit le bout qui s'éclaircit, comme la vitesse → taille. */
  opaVitesse: number
  /** Fondus d'opacité de début et de fin, en MULTIPLES de la taille, comme les fuseaux. */
  fonduDebut: number
  fonduFin: number
  /** Atténuation, 0 à 1 : à 100 % le trait s'éteint après `ATTENUATION_DIAMETRES` diamètres. */
  attenuation: number
}

/** Longueur de la RACINE d'un nom de copie — laisse la place au numéro (« Stylo 12 »)
 * sous `NOM_BROSSE_MAX` (40), sans quoi la troncature rendrait le même nom. */
const NOM_RACINE_MAX = 34

/** Ce qu'« Exporter » emporte (L2a) : la brosse courante, sa famille (perso), toutes les perso. */
type PorteeExport = 'brosse' | 'famille' | 'toutes'

/**
 * UN NOM LIBRE pour une brosse IMPORTÉE (L2a) : le sien s'il est libre, sinon
 * « nom (2) », « nom (3) »… — jamais d'écrasement silencieux. Un suffixe entre
 * parenthèses et non « nom 2 » : une copie importée de « Stylo 2 » ne doit pas
 * passer pour la troisième duplication du Stylo. La racine est raccourcie pour
 * que le suffixe tienne sous `NOM_BROSSE_MAX`.
 */
function nomSansCollision(nom: string, pris: ReadonlySet<string>): string {
  if (!pris.has(nom)) return nom
  const racine = nom.slice(0, NOM_BROSSE_MAX - 8).trimEnd()
  for (let n = 2; n < 100000; n++) {
    const c = `${racine} (${n})`
    if (!pris.has(c)) return c
  }
  return `${racine} (${Date.now().toString(36)})`
}

/** Bornes de la DURETÉ (D1), au MODÈLE comme ses voisines. */
const DURETE_DEF = { min: 0, max: 1, step: 0.05 }
/** Bornes des réglages d'OPACITÉ (D2), au MODÈLE comme leurs voisines. Les
 * fondus prennent la course des fuseaux (`TAPER_DEF`) : même unité, même sens. */
const OPA_PRESSION_DEF = { min: 0, max: 1, step: 0.05 }
const OPA_VITESSE_DEF = { min: -1, max: 1, step: 0.05 }
const ATTENUATION_DEF = { min: 0, max: 1, step: 0.05 }
/** Les cinq réglages d'opacité, par leur nom de setter (`setOpacite`). */
export type CleOpacite = 'pression' | 'vitesse' | 'fonduDebut' | 'fonduFin' | 'attenuation'

/** Bornes des réglages d'effilage — au MODÈLE, comme `OPACITE_DEF` et
 * `LISSAGE_DEF`. Les longueurs vont jusqu'à 3 fois la taille de brosse (au-delà
 * le fuseau mangerait tout trait ordinaire : `buildProfile` le borne déjà à
 * 40 % de la longueur du tracé). */
const TAPER_DEF = { min: 0, max: 3, step: 0.1 }
const POINTE_DEF = { min: 0, max: 0.9, step: 0.05 }
/** GRAIN « Texturized » (8.9), au MODÈLE comme ses voisins. Le pas de 0,05
 * suffit : la modulation est une grandeur perceptive, pas une mesure. Les
 * bornes de la TAILLE du motif, elles, vivent dans `grain.ts` avec la texture
 * qu'elles décrivent — une par sujet, jamais deux vérités. */
const GRAIN_DEF = { min: 0, max: 1, step: 0.05 }

/**
 * Défauts d'USINE de la gomme. Extraits en fonction parce que la 4.9 doit les
 * RELIRE (« Réinitialiser la brosse ») : les laisser en littéral d'initialisation
 * aurait donné deux vérités pour la même chose, et c'est précisément ce que les
 * commentaires d'`ERASER_DEF` et d'`OPACITE_DEF` interdisent. `defaultsFor` joue
 * le même rôle pour les quatre brosses de peinture.
 *
 * `opacity` n'est pas utilisée (opacité de gomme = 4e mur, cf. `refreshControls`)
 * mais elle appartient à la structure : la retirer ferait un cas particulier de
 * plus dans tout ce qui recopie un `BrushSettings`.
 */
function defaultsEraser(): BrushSettings {
  return {
    size: ERASER_DEF.def,
    opacity: 1,
    pressure: true,
    streamline: 0.3,
    taperStart: 0,
    taperEnd: 0,
    taperTip: 0,
    taperLie: false,
    tip: 'round',
    // La gomme n'est jamais grainée : sa géométrie sculpte la profondeur, un
    // grain y ferait des trous dans le trou.
    grain: 0,
    // La gomme est une bande dure (profondeur) : pas de bord doux (gomme douce : D6).
    durete: 1,
    // Ni opacité variable (D2) : une bande de profondeur passe ou rejette.
    opaPression: 0,
    opaVitesse: 0,
    fonduDebut: 0,
    fonduFin: 0,
    attenuation: 0,
  }
}
/** Clef HISTORIQUE de l'effilage — **lue en repli, jamais réécrite** depuis B3,
 * qui persiste le réglage COMPLET (cf. `LS_REGLAGES` juste en dessous). Elle
 * reste pour qui a réglé ses fuseaux avant la tranche. */
const LS_TAPER = 'encre-effilage-v1'
/**
 * ——— PERSISTANCE DU RÉGLAGE COURANT (B3) ———
 *
 * `LS_TAPER` ne portait que l'effilage, et son commentaire disait pourquoi :
 * « corriger ce manque changerait le trait au rechargement ». Avec SEIZE
 * brosses, le calcul s'inverse — régler douze brosses et tout perdre en
 * rechargeant la page rend la bibliothèque frustrante plutôt que plaisante.
 *
 * ⚠️ **CE QUI CHANGE, DIT SANS L'ARRONDIR** : après cette tranche, le trait
 * d'après rechargement est celui que l'utilisateur a RÉGLÉ, plus celui de
 * l'usine. C'est le but, et c'est un changement de comportement observable —
 * un document rouvert dessine avec les réglages qu'on lui a laissés.
 *
 * ⚠️ **CE QUI N'Y EST PAS** : la brosse ACTIVE. On persiste les réglages de
 * chaque brosse, jamais l'outil courant ici. Depuis la bibliothèque à deux
 * colonnes (bloc 7, TL), la dernière BROSSE choisie a sa propre clef
 * (`LS_BROSSE_ACTIVE`) et revient au rechargement ; la gomme et la sélection,
 * des outils et non des brosses, n'y entrent pas.
 *
 * L'ANCIENNE CLEF EST LUE, JAMAIS ÉCRITE : un utilisateur qui a réglé son
 * effilage hier le retrouve (`loadReglages` retombe sur `loadTaper` quand la
 * nouvelle clef est absente), et la prochaine écriture le fait passer au format
 * complet. Aucune migration destructive, aucune perte silencieuse.
 *
 * Écriture au REPOS (`flushTaper`, appelé par le Studio au `change` d'un
 * curseur relâché, à un bouton, à `window.blur`) : le chemin chaud n'écrit
 * jamais. Un curseur tiré émet un `input` par pixel — écrire là ferait autant
 * d'accès synchrones au stockage pendant le geste.
 */
const LS_REGLAGES = 'encre-reglages-v1'

/**
 * ——— MÉMOIRE DE BROSSE (tranche 4.9) ———
 *
 * Procreate appelle ça la « Brush Size Memory » : jusqu'à QUATRE réglages
 * favoris par brosse, posés en repères sur le curseur, rappelés d'un tap
 * (`docs/procreate-handbook/brushes.md:49-53`). Chez eux ces repères ne
 * retiennent que la taille et l'opacité — parce qu'un utilisateur qui veut
 * mémoriser plus DUPLIQUE la brosse et édite la copie.
 *
 * Nous n'avons pas de duplication à offrir : nos brosses sont quatre MOTEURS
 * fixes, plus la gomme. L'emplacement retient donc TOUT le modèle par brosse —
 * c'est notre équivalent de leur duplication, pas une extravagance. Ce qui
 * n'appartient PAS à une brosse n'y entre pas : ni la courbe GLOBALE (elle
 * calibre le matériel, pas la brosse), ni le mode de la gomme (pixel/trait est
 * une sémantique d'outil, portée par `Tools`, pas un réglage de brosse).
 */
const PRESETS_N = 4
const LS_PRESETS = 'encre-presets-v1'
/** Les outils qui ont une mémoire — le lasso ne trace rien (même domaine que
 * `CleCourbe`, `CleDyn` et `CleStab`, chacun déclaré chez lui). */
type ClePreset = BrushKind | 'eraser'
/**
 * ⚠️ TÉMOIN DE COMPLÉTUDE — même garde que les cinq modules de réglage, ici pour
 * les DEUX familles de clefs que `tools.ts` énumère. Elles sont SÉPARÉES parce
 * qu'elles ne disent pas la même chose : la mémoire de brosse couvre aussi la
 * gomme (`ClePreset`), la bibliothèque et l'effilage ne couvrent que ce qui se
 * choisit dans la grille (`BrushKind` — la gomme a son propre bouton et ses
 * propres réglages). Les souder aurait donné à la gomme un bouton de brosse.
 */
const TOUS_PRESETS: Record<ClePreset, true> = {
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
const CLES_PRESET = Object.keys(TOUS_PRESETS) as ClePreset[]
/** Les brosses SEULES (sans la gomme) — la grille du popover et les deux boucles
 * de persistance de l'effilage. Dérivée de `BRUSHES`, qui est elle-même un
 * `Record<BrushKind, …>` : une brosse ne peut donc pas exister sans bouton. */
const CLES_BROSSE = Object.keys(BRUSHES) as BrushKind[]
/** Ce moteur est-il une brosse d'usine ? (relecture d'une brosse perso, L1). */
function estMoteur(m: string): m is BrushKind {
  return Object.prototype.hasOwnProperty.call(BRUSHES, m)
}

// ═════════════ VIGNETTES DE LA BIBLIOTHÈQUE (B4) ═════════════
/**
 * Chaque tuile de la grille montre un mini-trait tracé par SA brosse avec SES
 * réglages, à la place du libellé de deux lettres de B2.
 *
 * ⚠️ LE GESTE EST LE MÊME POUR LES SEIZE, et c'est la règle qui donne son sens
 * à la grille : si le tracé variait d'une tuile à l'autre, on ne saurait plus
 * si une différence vient de la BROSSE ou du geste. Une seule courbe en S, une
 * seule montée-descente de pression, seize profils — tout écart visible est
 * imputable à la brosse et à rien d'autre.
 *
 * CE QUE LA VIGNETTE MONTRE, exactement : le profil GÉOMÉTRIQUE que
 * `brushParams` sert au moteur (taille, réponse à la pression, lissage,
 * fuseaux, pointe, embout) composé à l'OPACITÉ de la brosse. C'est ce qui
 * distingue un fusain d'un traceur au premier regard.
 *
 * ⚠️ « SES RÉGLAGES RÉELS » A DEUX BORNES, et elles sont de natures
 * différentes : l'une est un manque qu'on peut combler, l'autre est un mur.
 * Les nommer ici plutôt que de laisser la phrase promettre plus qu'elle ne
 * tient.
 *
 * BORNE 1 — LA COURBE DE PRESSION (4.4) EST APPLIQUÉE, et par la clef de LA
 * TUILE. Elle a failli ne pas l'être, et le détour vaut d'être écrit.
 *
 * Ses trois voisines, elles, ne sont toujours pas rejouées et n'ont pas à
 * l'être : la dynamique de vitesse (4.5), la stabilisation (4.6) et
 * l'inclinaison (4.13) ne diraient RIEN ici — le geste de démonstration a une
 * vitesse constante par construction et une inclinaison nulle. La courbe, elle,
 * DIT quelque chose : la pression du geste va de 0,35 à 1 puis retombe à 0,35,
 * et une courbe non identité la déforme visiblement.
 *
 * ⚠️ CE QU'IL NE FAUT PAS ÉCRIRE ICI, et qui a été proposé : `shapePressure(p)`.
 * Elle lit `lutActive`, une table de module que seul `setPressureTool` écrit au
 * changement d'outil — les SEIZE vignettes seraient donc passées par la courbe
 * de la brosse ACTIVE, la tuile du Fusain dessinée avec celle du Stylo. Un
 * mensonge PAR BROSSE, c'est-à-dire la faute exacte que cette grille existe pour
 * effacer. Et INVISIBLE sur une installation neuve : toutes les courbes y sont
 * l'identité, donc un banc l'aurait déclaré neutre sans mentir, et le défaut
 * n'aurait paru qu'après la première édition dans le Studio.
 *
 * D'où `shapePressureDe(cle, p)` (`pressure.ts`), écrite pour ce besoin sur le
 * modèle exact d'`amplitude(cle)` de `dynamics.ts` : la table se choisit par la
 * clef de la tuile, jamais par l'outil courant. À l'identité elle est
 * l'identité STRICTE — les seize empreintes d'une installation neuve sont donc
 * inchangées, et c'est mesuré au banc, pas déduit.
 *
 * BORNE 2 — LE GRAIN NE PEUT PAS SE VOIR ICI, et aucune ligne ne le changera.
 * HUIT des seize brosses en portent un d'usine (crayon 0,55 · crayonGras 0,8 ·
 * fusain 1 · bille 0,2 · marqueur 0,15 · feutre 0,1 · pinceauSouple 0,1 ·
 * pinceauSec 0,85 — comptées, pas estimées). Mais le grain n'est pas une
 * propriété de la GÉOMÉTRIE : « le tessellateur ne le lit PAS, la géométrie d'un
 * trait grainé est exactement celle d'un trait lisse » (tessellate.ts, champ
 * `grain`) — il est consommé par le SHADER, dans le chunk. Une vignette est un
 * canvas 2D : elle reçoit la même géométrie avec ou sans grain, et le champ
 * voyage bien dans sa signature (donc un changement de grain la repeint) sans
 * rien pouvoir changer à ses pixels. Deux fusains, l'un grainé à 1 et l'autre à
 * 0, rendent la MÊME vignette. Le montrer demanderait de rendre la tuile en
 * WebGL par le vrai pipeline — une autre tranche, et un autre coût.
 */
const VIGNETTE_POINTS = 22
/** Pression au DÉPART et à l'arrivée du geste ; elle monte à 1 au milieu. Non
 * nulle : à 0 un fuseau et une pression se cumuleraient en un trait qui
 * commence par n'exister nulle part. */
const VIGNETTE_P_MIN = 0.35
/** Marge horizontale du geste, en fraction de la largeur de la tuile. */
const VIGNETTE_MARGE_X = 0.09
/**
 * Demi-amplitude verticale du S, en fraction de la hauteur de la tuile.
 *
 * ⚠️ 0,10 EST UNE VALEUR MESURÉE, PAS UN GOÛT — et le premier jet en portait
 * le double. Voici pourquoi le double ne marchait pas : une tuile fait 42 px de
 * haut, et le Surligneur d'usine 22 px de LARGE. Quand la demi-amplitude du S
 * (8 px) est plus petite que la demi-largeur du trait (11 px), les deux lobes de
 * la courbe se RECOUVRENT et fusionnent : la tuile ne montre plus un trait, elle
 * montre une tache. Cinq des seize étaient des taches (Surligneur, Fusain,
 * Marqueur, Pinceau souple, Pinceau sec) — indistinguables entre elles, donc
 * exactement l'aveu que la vignette devait faire disparaître.
 *
 * Aucun banc ne l'aurait dit : les seize empreintes étaient bien distinctes et
 * les seize toiles bien encrées. C'est la planche-contact qui l'a montré, et
 * c'est pour ça qu'on en fait une.
 *
 * Le remède ÉCARTÉ, et je le nomme pour qu'on ne le reprenne pas : mettre les
 * tailles à l'échelle pour qu'elles tiennent. Ce serait mentir sur la seule
 * chose que la vignette promet — SES réglages réels — et ferait mentir aussi
 * son suivi du curseur. On aplatit le GESTE, qui n'appartient à personne ; on ne
 * touche pas à la brosse.
 */
const VIGNETTE_AMPLI_Y = 0.1

/** Le geste, mémoïsé sur la boîte : `[x, y, pression]`, en px CSS de la tuile.
 * Un seul tableau pour les seize — elles ont toutes la même boîte, et
 * `tessellateStroke` ne fait que le LIRE. */
const GESTE_VIGNETTE: number[][] = []
let gesteW = -1
let gesteH = -1
function gesteVignette(w: number, h: number): number[][] {
  if (w === gesteW && h === gesteH) return GESTE_VIGNETTE
  gesteW = w
  gesteH = h
  GESTE_VIGNETTE.length = 0
  const x0 = w * VIGNETTE_MARGE_X
  const dx = w * (1 - 2 * VIGNETTE_MARGE_X)
  const amp = h * VIGNETTE_AMPLI_Y
  for (let i = 0; i < VIGNETTE_POINTS; i++) {
    const t = i / (VIGNETTE_POINTS - 1)
    GESTE_VIGNETTE.push([
      x0 + dx * t,
      h / 2 - amp * Math.sin(2 * Math.PI * t),
      VIGNETTE_P_MIN + (1 - VIGNETTE_P_MIN) * Math.sin(Math.PI * t),
    ])
  }
  return GESTE_VIGNETTE
}

/**
 * Toile de travail PARTAGÉE par les seize vignettes, exactement au motif du
 * bloc d'essai du Studio — et pour la même raison, qui n'est pas l'économie :
 * un trait à l'opacité 0,45 (le surligneur) qui se recouvre lui-même
 * COMPOSERAIT ses recouvrements si on peignait directement avec un
 * `globalAlpha`. On peint donc en opaque à part, puis on reporte la toile
 * ENTIÈRE en une fois sous l'opacité de la brosse : le trait a une opacité, pas
 * chacun de ses triangles.
 */
let vScratch: HTMLCanvasElement | null = null
let vScratchCtx: CanvasRenderingContext2D | null = null
function toileVignette(pw: number, ph: number, dpr: number): CanvasRenderingContext2D | null {
  if (vScratch === null) {
    vScratch = document.createElement('canvas')
    vScratchCtx = vScratch.getContext('2d')
  }
  if (vScratch.width !== pw || vScratch.height !== ph) {
    vScratch.width = pw
    vScratch.height = ph
  }
  // Re-posée à chaque appel : redimensionner un canvas remet sa transformation
  // à l'identité, et la poser seulement au redimensionnement laisserait la
  // seconde vignette peindre à l'échelle 1 sur une toile à l'échelle `dpr`.
  vScratchCtx?.setTransform(dpr, 0, 0, dpr, 0, 0)
  return vScratchCtx
}

/**
 * Ce qu'un emplacement retient : l'INTÉGRALITÉ de ce qui est réglable par
 * brosse, à travers les quatre modèles qui se le partagent.
 *
 * Rien ici n'est un état de document : ce sont des réglages d'ENTRÉE, appliqués
 * au point qui arrive (4.4 à 4.8). Rappeler un emplacement ne touche donc
 * jamais un trait posé — la propriété est structurelle, mais elle se mesure
 * (banc de la tranche), elle ne se déduit pas.
 */
interface Preset {
  /** Taille, opacité, pression, lissage, effilage ×3 + lien, forme. */
  base: BrushSettings
  /** Courbe de pression de la BROSSE, en paires `[x, y]` — copiées, jamais la
   * référence vivante : un emplacement qui aliaserait la courbe suivrait ses
   * éditions au lieu de les mémoriser. */
  courbe: number[][]
  /** Dynamique de vitesse (4.5), dans [−1, 1]. */
  dyn: number
  /** Stabilisation (4.6) : `[stab, filtre, expression]`, chacun dans [0, 1]. */
  stab: [number, number, number]
  /**
   * Inclinaison (4.13) : `[amplitude 0..1, seuil en degrés]`. OPTIONNEL à la
   * lecture — un `encre-presets-v1` écrit avant cette tranche n'a pas le champ,
   * et un emplacement enregistré hier doit continuer de se rappeler. Absent =
   * neutre, ce qui est aussi la valeur d'usine : le rappel d'un ancien
   * emplacement remet donc l'inclinaison à zéro, ce qui est exactement ce que
   * cet emplacement décrivait quand il a été enregistré.
   */
  tilt?: [number, number]
  /**
   * Dynamique de couleur (vague 5, T9) : les six canaux de `CANAUX`, dans leur
   * ordre, chacun dans [0, 1]. OPTIONNEL à la lecture pour la même raison que
   * `tilt` — un `encre-presets-v1` écrit avant cette tranche n'a pas le champ,
   * et absent vaut neutre, qui est aussi l'usine.
   *
   * Une LISTE et non un tuple : la longueur est celle de `CANAUX`, et un
   * septième canal ajouté là ne doit pas demander de retoucher ce type
   * (leçon n°79 — dériver de la structure, jamais réénumérer).
   */
  couleur?: number[]
}

/**
 * FORME COMPLÈTE d'un `Preset` — sert de RÉFÉRENCE à la garde de complétude des
 * frères de `base` dans `relirePreset`. Typé `Required<Preset>` exprès : ajouter
 * un frère au type SANS le lister ici ne compile pas, et le lister ici sans le
 * relire déclenche l'avertissement nommé. Seules les CLEFS comptent — les
 * valeurs sont celles d'un emplacement neutre.
 */
const PRESET_COMPLET: Required<Preset> = {
  base: null as unknown as BrushSettings,
  courbe: [
    [0, 0],
    [1, 1],
  ],
  dyn: 0,
  stab: [0, 0, 0],
  tilt: [0, TILT_SEUIL_USINE],
  /**
   * Liste VIDE, et pas `couleurUsine()` : cette constante est évaluée au
   * chargement du module, et `colordyn` → `palette` → `tools` → `colordyn` est
   * un CYCLE d'imports — lire `CANAUX` ici jette selon l'ordre d'évaluation que
   * le bundler choisit (mesuré : `Cannot read properties of undefined`, le
   * frère cross-module de la leçon n°11, que le typecheck ne voit pas non plus).
   *
   * Sans conséquence : ce littéral ne sert qu'à donner ses CLEFS à la garde de
   * complétude, et un canal absent de la liste vaut zéro chez tous ses lecteurs
   * (`p.couleur?.[i] ?? 0`) — une liste vide EST donc l'emplacement neutre.
   */
  couleur: [],
}

/** Les six canaux de dynamique de couleur à l'usine — tous à zéro, donc neutre.
 * Fabriqué par une fonction et non écrit en dur : la LONGUEUR vient de `CANAUX`,
 * et un canal ajouté là entre ici tout seul. N'est appelée qu'à l'exécution
 * (jamais au chargement du module — cf. `PRESET_COMPLET` juste au-dessus). */
function couleurUsine(): number[] {
  return CANAUX.map(() => 0)
}

/**
 * UN OUVREUR PAR FRÈRE DE `base` (bibliothèque vivante, L1) — l'état d'une brosse
 * PERSO vit dans les cinq modules d'entrée, sous sa clef `perso-…`, comme celui
 * d'une brosse d'usine sous la sienne. Typé sur `Preset` : un réglage AJOUTÉ au
 * `Preset` sans ouvreur ne compile pas (leçon n°80, la garde au type de
 * `PRESET_COMPLET`), donc une brosse perso ne peut pas naître — ni mourir — sans
 * l'un de ses réglages. `null` FERME (suppression). Les flèches ne lisent leurs
 * imports qu'à l'appel (cycle `colordyn` → `palette` → `tools`, cf. `PRESET_COMPLET`).
 */
const OUVREURS_PERSO: { [K in Exclude<keyof Preset, 'base'>]-?: (id: IdPerso, p: Preset | null) => void } = {
  courbe: (id, p) => courbePerso(id, p === null ? null : p.courbe.map((n) => ({ x: n[0]!, y: n[1]! }))),
  dyn: (id, p) => dynPerso(id, p === null ? null : p.dyn),
  stab: (id, p) => stabPerso(id, p === null ? null : p.stab),
  tilt: (id, p) => tiltPerso(id, p === null ? null : (p.tilt ?? [0, TILT_SEUIL_USINE])),
  couleur: (id, p) => cdPerso(id, p === null ? null : (p.couleur ?? couleurUsine())),
}

/** Une facette réglable de l'outil courant, telle que le Brush Studio la voit :
 * ses bornes ET sa valeur, toutes deux tirées du MODÈLE. `actif` = faux quand
 * l'outil courant n'a pas ce réglage (opacité de gomme, lasso). */
export interface ToolFacet {
  min: number
  max: number
  step: number
  value: number
  actif: boolean
}

/**
 * LA COUVERTURE qu'une brosse à couverture pose dans le trait (D1, D2). `opacite` n'y
 * entre que si l'un des cinq réglages est tiré de zéro : au neutre l'objet est
 * EXACTEMENT celui de D1 (`{ durete }`), donc le trait, le disque et le `.encre`
 * aussi (leçon n°76). Les longueurs passent en px de DESSIN comme les fuseaux
 * (multiple × taille) ; l'atténuation devient la longueur où le trait s'éteint.
 * Appelée par `brushParams`, une fois par trait — jamais par point.
 */
function couvertureDe(s: BrushSettings): { durete: number; opacite?: OpaciteTrait } {
  if (s.opaPression === 0 && s.opaVitesse === 0 && s.fonduDebut === 0 && s.fonduFin === 0 && s.attenuation === 0) {
    return { durete: s.durete }
  }
  return {
    durete: s.durete,
    opacite: {
      pression: s.opaPression,
      vitesse: s.opaVitesse,
      fonduDebut: s.fonduDebut * s.size,
      fonduFin: s.fonduFin * s.size,
      attenuation: s.attenuation > 0 ? (s.size * ATTENUATION_DIAMETRES) / s.attenuation : 0,
    },
  }
}

/** Recopie bornes, valeur et disponibilité dans une facette RÉUTILISÉE — sans
 * allocation, comme tout `facets()` (appelé à chaque `input` d'un curseur). */
function poserFacette(x: ToolFacet, d: { min: number; max: number; step: number }, value: number, actif: boolean): void {
  x.min = d.min
  x.max = d.max
  x.step = d.step
  x.value = value
  x.actif = actif
}

/** Instantané complet de l'outil courant pour le Brush Studio. */
export interface ToolFacets {
  nom: string
  size: ToolFacet
  opacity: ToolFacet
  streamline: ToolFacet
  pressure: { value: boolean; actif: boolean }
  /** Fuseaux d'extrémité, en px de dessin — RÉSULTAT (multiple × taille). */
  taperStart: number
  taperEnd: number
  /** Les mêmes en MULTIPLES de la taille, avec leurs bornes : c'est ce que le
   * curseur règle. `actif` = faux pour le lasso. */
  taperMul: { min: number; max: number; step: number; debut: number; fin: number; actif: boolean }
  pointe: { min: number; max: number; step: number; value: number; actif: boolean }
  /**
   * GRAIN « Texturized » (8.9). `actif` est faux sur la gomme, sur les outils de
   * sélection ET sur toute brosse TRANSLUCIDE : le grain ramène la couleur vers
   * le papier, ce qui sur un surligneur éclaircirait au lieu d'amincir. Le
   * curseur est alors GRISÉ et la note dit pourquoi — un curseur qui bouge sans
   * rien changer est indiscernable d'un bug (leçon n°64).
   */
  grain: {
    min: number
    max: number
    step: number
    value: number
    actif: boolean
    raison: string
    /** Le refus en UNE ligne pour le Studio, REMÈDE compris (A82 n°3) : couper
     * `raison` à sa première proposition perdait « remonte l'opacité à 100 % ».
     * Écrite par le modèle à côté de la raison longue, jamais déduite d'elle. */
    raisonCourte: string
  }
  /** DURETÉ du bord (D1) — `actif` = la brosse courante est à COUVERTURE (un
   * ruban est net par nature : le curseur n'apparaît pas pour lui). */
  durete: ToolFacet
  /**
   * OPACITÉ (D2) — `actif` sur chaque facette = la brosse courante est à
   * COUVERTURE (un ruban est à opacité unique : les curseurs n'apparaissent pas
   * pour lui). Les fondus en MULTIPLES de la taille, et leur RÉSULTAT en px de
   * dessin (`fonduDebutPx`…), comme les fuseaux ; `attenuationPx` = la longueur
   * d'extinction servie au moteur (0 = aucune).
   */
  opacite: {
    pression: ToolFacet
    vitesse: ToolFacet
    fonduDebut: ToolFacet
    fonduFin: ToolFacet
    attenuation: ToolFacet
    fonduDebutPx: number
    fonduFinPx: number
    attenuationPx: number
  }
  taperLie: boolean
  tip: 'round' | 'flat'
  /** La forme est-elle réglable ? (faux pour le lasso) */
  tipActif: boolean
  /** Mode de gomme, ou `null` si l'outil courant n'est pas la gomme. */
  eraserMode: 'pixel' | 'stroke' | null
  /**
   * Sous la gomme, le NOM de la brosse dont elle emprunte la forme (bloc 7), ou
   * '' (la carte Gomme, ou un autre outil). Les facettes de forme restent celles
   * de la carte Gomme (le Studio de la gomme les règle) ; le Studio les atténue
   * quand ce nom n'est pas vide.
   */
  formeEmpruntee: string
  /** Sous la gomme, la carte empruntée est plate : son bout est ARRONDI (la note
   * du Studio et du panneau le dit, `tipGomme`). */
  boutArrondi: boolean
}

function defaultsFor(kind: BrushKind): BrushSettings {
  const d = BRUSHES[kind]
  // Les fuseaux partent des constantes historiques de la brosse : au neutre,
  // le trait est donc celui d'avant la tranche, au bit près.
  return {
    size: d.def,
    opacity: d.defOpacity,
    pressure: d.defPressure,
    streamline: d.defStreamline,
    taperStart: d.taperStart,
    taperEnd: d.taperEnd,
    taperTip: d.defTaperTip,
    taperLie: false,
    // Les trois qui étaient en dur ici viennent maintenant de la TABLE (cf.
    // `BrushDef`). Pour les quatre historiques, `BRUSHES` porte exactement les
    // valeurs que ces trois lignes calculaient — dont le `flat` du surligneur,
    // qui était le dernier nom de brosse écrit dans du code.
    tip: d.defTip,
    // NEUTRE STRUCTUREL sur les quatre historiques (grain 0 ⇒ le shader
    // court-circuite son prélèvement) ; les brosses de matière de B2 le
    // demandent explicitement.
    grain: d.defGrain,
    // Un ruban est net par nature (1) ; une brosse à couverture part de SA dureté.
    durete: d.couverture?.durete ?? 1,
    // L'opacité (D2) part du NEUTRE, brosse à couverture comprise : l'Aérographe
    // d'usine dessine le trait de D1 au bit (cf. `BrushSettings`).
    opaPression: 0,
    opaVitesse: 0,
    fonduDebut: 0,
    fonduFin: 0,
    attenuation: 0,
  }
}

/**
 * Réglages d'USINE de chaque outil, construits UNE FOIS. La réinitialisation
 * (4.9) et l'indicateur « déjà d'usine » les comparent à chaque
 * `refreshControls` (jusqu'à ~120/s quand un curseur est tenu) : les rebâtir
 * là aurait alloué un objet par événement pour une table constante.
 */
const USINE: Record<ClePreset, BrushSettings> = {
  pen: defaultsFor('pen'),
  paint: defaultsFor('paint'),
  tech: defaultsFor('tech'),
  highlight: defaultsFor('highlight'),
  crayon: defaultsFor('crayon'),
  crayonGras: defaultsFor('crayonGras'),
  fusain: defaultsFor('fusain'),
  bille: defaultsFor('bille'),
  plume: defaultsFor('plume'),
  calligraphie: defaultsFor('calligraphie'),
  monoligne: defaultsFor('monoligne'),
  traceur: defaultsFor('traceur'),
  marqueur: defaultsFor('marqueur'),
  feutre: defaultsFor('feutre'),
  pinceauSouple: defaultsFor('pinceauSouple'),
  pinceauSec: defaultsFor('pinceauSec'),
  aerographe: defaultsFor('aerographe'),
  eraser: defaultsEraser(),
}

export interface ShellHooks {
  /** Renvoient FAUX quand le pas a été REFUSÉ (geste en cours) : la rafale du
   * maintien s'arrête alors au premier coup au lieu de tourner à vide, et
   * l'appelant est seul juge du message à afficher. */
  onUndo(): boolean
  onRedo(): boolean
  /** Bascule l'armement de la pipette pour le prochain clic sur le canvas. */
  onPipette(): void
  /** Appui long sur la pastille de couleur (B10, T11b) : reprendre la couleur
   * précédente. L'hôte fait et DIT (toast), y compris quand il n'y en a pas. */
  onCouleurPrecedente(): void
  /** Un changement d'outil AU CLAVIER est-il autorisé ? Refusé pendant un
   * geste, comme ⌘Z, les boutons Annuler/Rétablir et la barre de sélection :
   * `select` appelle `clearSelection`, qui annulerait sous la main le geste en
   * cours. L'appelant est seul juge du message (il en affiche un). */
  canSwitchTool(): boolean
  /** Un geste de canvas est-il en cours ? Lu EN SILENCE par les onglets de mode
   * de la barre de sélection (U11) : pendant un geste, un posé sur la barre
   * vient d'une AUTRE main (paume, second doigt) — la barre est alors
   * `pointer-events: none`, ce crochet ferme la frame qui précède et le rejeu
   * clavier. Même verrou, même silence que les autres boutons de la barre. */
  gesteEnCours(): boolean
  /** Bascule le VERROU D'ÉPAISSEUR (tranche 12). L'état vit dans main.ts — il
   * est lu au posé de chaque trait — et il a trois entrées (touche `k`, ce
   * bouton, QuickMenu) : ce crochet ne fait que le DEMANDER, le reflet revient
   * par `setThicknessLock`. */
  onToggleThickness(): void
  /** Bascule le MODE LIGNE (A8b). Même contrat que le verrou juste au-dessus :
   * l'état vit dans main.ts — il est lu au posé de chaque trait —, il a trois
   * entrées (touche `a`, ce bouton, Échap) et ce crochet ne fait que le
   * DEMANDER ; le reflet revient par `setModeLigne`. */
  onToggleModeLigne(): void
  /** QUITTE l'outil de sélection (T7) — le second tap sur le bouton de la barre
   * DÉJÀ ouverte le DEMANDE, il ne le fait pas : la sortie a un seul écrivain,
   * dans main.ts (`sortirOutilSelection`), qui rend la dernière brosse et
   * l'annonce. Même contrat que les deux bascules ci-dessus. */
  onSortirSelection(): void
  /** ANNONCE un message de la bibliothèque (L1 : brosse créée, supprimée, refus,
   * disque indisponible) — le toast de main.ts. Jamais appelé pendant `install`
   * (leçon n°11 : `toast` lit un élément déclaré après l'installation). */
  annoncer(msg: string): void
  /** TÉLÉCHARGE des octets sous ce nom (L2a : l'export d'un fichier de brosses) —
   * le téléchargeur de main.ts, celui du `.encre`. Appelé sur un tap seulement. */
  telecharger(octets: Uint8Array, nom: string): void
  /** La COULEUR COURANTE et le FOND du document (TS) : l'aperçu au glisser de la
   * barre latérale y pose l'empreinte de la brosse. Lus à l'allumage de la carte
   * (posé sur un curseur, palier clavier, changement d'outil carte allumée),
   * jamais par frame. `papier()` rend `null` quand le fond est MASQUÉ. */
  couleur(): string
  papier(): string | null
}

// `sel-reglages` (vague 6, T8) entre ici et nulle part ailleurs : ouverture,
// exclusion mutuelle, fermeture par Échap et miroir d'état sont déjà écrits
// pour cette liste — un quatrième panneau ne doit pas redemander les quatre.
// `sel-simplify` (T16b) est le cinquième, et pour la même raison que le
// quatrième : il hérite ainsi de l'exclusion mutuelle, d'Échap et du miroir
// d'état sans en redemander une ligne.
// `actions` (vague 7, T1 — Partager) est le sixième, et pour la même raison que
// les deux précédents : il hérite ainsi de l'exclusion mutuelle, d'Échap et du
// miroir d'état sans en redemander une ligne.
// `guides` (vague 8, T1 — l'écran d'édition de guide) est le huitième, et pour
// la même raison que les précédents : il hérite ainsi de l'exclusion mutuelle,
// d'Échap et du miroir d'état sans en redemander une ligne. Échap ferme
// l'ÉDITEUR, jamais le guide — éteindre a son propre bouton, toujours visible
// (sinon une touche réflexe effacerait la symétrie qu'on vient de régler).
// `texte` (vague 8, T7 — l'écran « Edit Style ») est le neuvième, et pour la
// même raison que les précédents. Une nuance propre à lui : Échap ferme les
// popovers, mais `texte.ts` capte la touche AVANT (phase de capture) tant qu'un
// bloc est en saisie — Échap POSE alors le bloc, ce que le plan tranche au §6.
// `ajust` (vague 9, T1 — le menu Ajustements) est le dixième, et pour la même
// raison que les précédents : il hérite ainsi de l'exclusion mutuelle, d'Échap
// et du miroir d'état sans en redemander une ligne. Nuance propre à lui : Échap
// ferme le MENU comme tous les autres, mais le MODE d'ajustement (la barre) a sa
// propre sortie, captée plus haut dans `main.ts` — refermer un menu et annuler
// un ajustement sur 100 000 traits ne sont pas le même geste.
const POPOVERS = [
  // `sel-plus` = le menu « Plus ⋯ » de la barre de sélection (constat n°31). Il
  // est ici et pas ailleurs pour hériter des trois sorties de la famille sans
  // une ligne : l'exclusion mutuelle, Échap, et le premier geste sur le canvas
  // (constat n°32). Son bouton porte l'état ouvert par `BOUTON_DE_POPOVER`.
  // `pellicule` (bloc 7, TP1) = la bande basse des Repères : FLOTTANTE pour
  // toujours (`reperes.ts`), elle n'hérite que d'Échap, de la fermeture par
  // les panneaux pleins et de l'indicateur du bouton — et d'aucune pose.
  // L'ancien panneau `reperes` est retiré (TP2) : sa gestion vit dans le menu
  // d'une carte de la pellicule, qui n'est pas un popover de la famille.
  'brosses', 'palette', 'calques', 'sel-reglages', 'sel-simplify', 'sel-plus', 'actions', 'guides', 'texte', 'ajust',
  'pellicule',
] as const

/**
 * Quel popover est ouvert, `null` si aucun. Tenu ICI parce que c'est ICI que la
 * classe s'écrit : `togglePopover` est le seul écrivain de `ouvert` SUR LES
 * TROIS ÉLÉMENTS DE `POPOVERS` (`palette.ts` et `layerpanel.ts` ne font que
 * l'observer). La même classe vit ailleurs sur d'autres éléments — l'aide-
 * mémoire et le Studio écrivent la leur, chacun sur le sien ; ce miroir ne
 * prétend rien sur eux. Un miroir de module plutôt qu'une lecture du DOM : les
 * reflets le consultent jusqu'à ~120/s quand un curseur est tenu, exactement le
 * motif du booléen `ouvert` du Studio.
 */
// Depuis la T7, un popover DÉTACHÉ peut rester ouvert à côté : ce miroir dit
// donc « le dernier popover basculé », pas « le seul ouvert ». Son unique
// lecteur (le reflet des brosses) teste `=== 'brosses'`, et « brosses » ne
// flotte pas — la nuance ne le concerne pas, mais elle est écrite ici pour le
// prochain lecteur plutôt que découverte par lui.
let popoverOuvert: (typeof POPOVERS)[number] | null = null
const popoverAbonnes: Array<() => void> = []

/** Prévient d'une ouverture ou d'une fermeture de popover. Sert aux reflets qui
 * ne travaillent QUE lorsque leur popover est visible : sans ce signal, ils
 * rouvriraient sur des indicateurs périmés. */
export function onPopoverChange(fn: () => void): void {
  popoverAbonnes.push(fn)
}

/**
 * Popovers DÉTACHÉS (vague 5 T7) : un panneau qui flotte en fenêtre n'est plus
 * soumis à l'exclusivité — c'est tout l'intérêt d'un compagnon qu'on garde sous
 * la main pendant qu'on ouvre les calques ou qu'on change d'outil.
 *
 * La règle exacte, et elle se lit au SITE D'APPEL : tout appel qui demande de
 * TOUT fermer (`garderFlottants = false`) ferme aussi les flottants — c'est
 * Échap et l'ouverture d'un panneau plein écran, les deux gestes dont
 * l'utilisateur attend qu'ils fassent place nette. Les autres chemins (ouvrir
 * un autre popover, changer d'outil) laissent le compagnon en place. Sans ce
 * paramètre, la fenêtre serait soit un état sans sortie, soit un compagnon qui
 * s'évapore au premier changement d'outil.
 */
const popoverFlottant = new Set<(typeof POPOVERS)[number]>()
export function setPopoverFlottant(id: (typeof POPOVERS)[number], v: boolean): void {
  if (v) popoverFlottant.add(id)
  else popoverFlottant.delete(id)
}

/**
 * LES PANNEAUX DONT L'OUVERTURE ARME UN GESTE DE CANEVAS (T10).
 *
 * `#texte` est le seul aujourd'hui : ouvert, il fait que le prochain contact
 * sur le canvas pose une boîte de texte au lieu d'un trait. Un tel panneau ne
 * peut pas survivre à un changement d'outil — la barre dirait « pinceau »
 * pendant que le clic poserait du texte. Une CONSTANTE plutôt qu'un test en
 * dur : le jour où un second panneau arme, il s'ajoute ici et hérite de la
 * règle, au lieu d'être oublié (leçon n°79).
 */
const POPOVERS_ARMANT_LE_CANEVAS: ReadonlyArray<(typeof POPOVERS)[number]> = ['texte']

/** Un seul popover ouvert à la fois (comportement Procreate), les flottants
 * exceptés — voir `garderFlottants` ci-dessus. */
export function togglePopover(
  id: (typeof POPOVERS)[number] | null,
  garderFlottants = true,
): void {
  for (const p of POPOVERS) {
    const el = document.getElementById(p)!
    if (p === id) el.classList.toggle('ouvert')
    else if (garderFlottants && popoverFlottant.has(p)) continue
    else el.classList.remove('ouvert')
  }
  // Une seule lecture du DOM, et seulement au basculement : `toggle` peut avoir
  // FERMÉ celui qu'on demandait (second tap sur le même bouton), le miroir se
  // relit donc sur la classe plutôt que de déduire l'état du paramètre.
  popoverOuvert = id !== null && document.getElementById(id)!.classList.contains('ouvert') ? id : null
  refletBoutons()
  for (const f of popoverAbonnes) f()
}

/**
 * UN POPOVER EST-IL OUVERT ? (T7) — la question que la fin de chaîne d'Échap
 * doit poser avant de quitter l'outil de sélection : si la touche a un panneau
 * à refermer, elle ne fait QUE ça. C'est la règle que cette chaîne tient déjà
 * partout ailleurs par ses `return` — un seul Échap, une seule chose.
 *
 * LE DOM ET PAS LE MIROIR, et c'est la raison d'être de cette fonction : le
 * miroir `popoverOuvert` dit « le dernier basculé », or un popover DÉTACHÉ reste
 * ouvert à côté sans être le dernier — et `togglePopover(null, false)`, que la
 * chaîne appelle juste après, le refermerait. Onze lectures de classe sur une
 * touche, jamais par frame ni par `pointermove`.
 */
export function popoverActif(horsFlottants = false): boolean {
  for (const p of POPOVERS) {
    // `horsFlottants` : la fermeture de la sous-barre étroite (main.ts) ne doit
    // pas céder la touche à un compagnon détaché, qui reste ouvert sous elle.
    if (horsFlottants && popoverFlottant.has(p)) continue
    if (document.getElementById(p)!.classList.contains('ouvert')) return true
  }
  return false
}

/**
 * LE PREMIER GESTE SUR LE CANVAS FERME LE PANNEAU, ET IL NE DESSINE PAS
 * (constat n°32 de Reda : « on peut dessiner avec le modal des brush ouvert,
 * idem pour la couleur »). C'est la règle Procreate, et c'est le même contrat
 * que la paume de la vague 4 : le contact qui ferme ne coûte pas un trait. La
 * fermeture EST l'indicateur — rien à annoncer en plus.
 *
 * Les popovers FLOTTANTS en sont exemptés, et c'est leur définition même
 * (`popoverFlottant` ci-dessus) : un compagnon détaché reste sous la main
 * PENDANT qu'on dessine, sinon le détachement n'aurait plus d'objet.
 *
 * Rend `true` quand le geste est CONSOMMÉ — l'appelant sort alors sans rien
 * armer. Sur le chemin pointeur→pixel : une comparaison de miroir hors panneau
 * ouvert (le cas de tout tracé), une lecture du DOM seulement quand un panneau
 * est nominalement ouvert, jamais par frame.
 */
/** Interrupteur de la règle — une constante, pas (encore) une préférence : la
 * câbler au panneau Préférences est une tranche à part (question pour Reda). */
const POPOVER_FERME_AU_GESTE = true

export function fermerPopoversAuGeste(): boolean {
  if (!POPOVER_FERME_AU_GESTE || popoverOuvert === null) return false
  if (popoverFlottant.has(popoverOuvert)) return false
  // Le miroir dit « le dernier basculé » : on VÉRIFIE la classe avant d'avaler
  // le geste. Un miroir périmé volerait un trait pour rien — et un trait volé
  // est exactement ce que cette règle promet de ne faire qu'une fois.
  if (!document.getElementById(popoverOuvert)!.classList.contains('ouvert')) {
    popoverOuvert = null // la ceinture RÉPARE le miroir, sinon la garde mourrait pour la session
    return false
  }
  togglePopover(null)
  return true
}

/**
 * LE SECOND SIGNE (vague 10, T9) — un PANNEAU OUVERT se voit sur le bouton qui
 * l'a ouvert, par une pastille circulaire pleine (`.ouvert`), là où un OUTIL
 * sélectionné se contente de teinter son glyphe (`.actif`). Notre code n'avait
 * qu'un signe pour les deux, et c'était le premier écart que le document relève
 * : un rectangle bleu se lit comme un onglet de navigateur, pas comme un état.
 *
 * DÉRIVÉ, jamais réénuméré (leçon n°79) : la table associe chaque popover au
 * bouton qui le porte, et le reflet se recalcule sur `popoverOuvert` — le seul
 * qui sache lequel est ouvert. Un popover ajouté sans sa ligne ici n'allume
 * simplement rien ; il ne peut pas allumer le mauvais bouton.
 *
 * Les popovers ANCRÉS À LA SIDEBAR (réglages de brosse) n'y figurent pas : leur
 * bouton porte déjà `.actif`, posé par `refreshControls`, et deux écrivains pour
 * un même indicateur, c'est la garantie qu'ils divergeront.
 *
 * `brosses` n'y figure pas non plus (TG) : il a DEUX boutons et c'est l'OUTIL
 * qui choisit lequel le porte (`boutonDesBrosses`) — sous la gomme, la Brosse
 * restait allumée à côté de la Gomme, deux pastilles pour un panneau.
 */
const BOUTON_DE_POPOVER: Partial<Record<(typeof POPOVERS)[number], string>> = {
  palette: 'btn-couleur',
  calques: 'btn-calques',
  'sel-plus': 'btn-sel-plus',
  actions: 'btn-actions',
  // TP1 : l'icône Repères porte la PELLICULE (TP2 : la gestion est dans le
  // menu d'une carte, qui n'a pas de pastille à porter).
  pellicule: 'btn-reperes',
  // Guides et Texte n'ont plus de bouton de barre (TB) : ils s'ouvrent depuis
  // Actions, qui se ferme en les ouvrant — aucune pastille à porter.
  ajust: 'btn-ajust',
}

/**
 * LE BOUTON QUI PORTE LA BIBLIOTHÈQUE (TG) : la Gomme sous la gomme, la Brosse
 * sinon. Posé par `install` ; la pose de la pointe lit la MÊME fonction
 * (`ancrerPopovers`), pastille et pointe ne peuvent donc pas viser deux boutons.
 * Lu au basculement d'un popover et au changement d'outil, jamais par frame.
 */
let boutonDesBrosses = (): string => 'btn-brosse'

/** Cache ou montre, seulement si ça change — pour les reflets qui partent à
 * chaque `input` d'un curseur tenu (`refreshControls`). */
function cacher(el: HTMLElement | null, oui: boolean): void {
  if (el !== null && el.hidden !== oui) el.hidden = oui
}
/** Écrit un texte, seulement s'il change (même raison). */
function ecrire(el: HTMLElement, texte: string): void {
  if (el.textContent !== texte) el.textContent = texte
}
/** Pose `aria-pressed` d'un segment, seulement s'il change (même raison). */
function presser(b: HTMLButtonElement, oui: boolean): void {
  if (b.getAttribute('aria-pressed') !== String(oui)) b.setAttribute('aria-pressed', String(oui))
}
/** La boîte d'une toile en px d'appareil, `LxH` — celle que `peindreApercu`
 * lui donne. Une lecture de layout : à l'ouverture d'un panneau seulement. */
function boiteToile(c: HTMLCanvasElement): string {
  const r = c.getBoundingClientRect()
  const dpr = window.devicePixelRatio || 1
  return Math.round(r.width * dpr) + 'x' + Math.round(r.height * dpr)
}

function refletBoutons(): void {
  // L'autre bouton de la bibliothèque s'éteint : l'outil a pu changer panneau
  // ouvert (`e`, `b`), la pastille ne reste pas sur celui qu'on a quitté.
  const porteur = boutonDesBrosses()
  document.getElementById(porteur === 'btn-gomme' ? 'btn-brosse' : 'btn-gomme')?.classList.remove('ouvert')
  for (const p of POPOVERS) {
    const bid = p === 'brosses' ? porteur : BOUTON_DE_POPOVER[p]
    if (bid === undefined) continue
    const b = document.getElementById(bid)
    // Un bouton absent ne se signale pas ici : cette fonction tourne à chaque
    // ouverture de panneau, et un `console.warn` par bascule serait du bruit.
    // Les ids sont ceux du balisage, et le typecheck ne les couvre pas.
    if (b === null) continue
    const el = document.getElementById(p)
    const ouvert = el?.classList.contains('ouvert') === true
    b.classList.toggle('ouvert', ouvert)
    // LE CARET de la T9 (écart n°07) vivait ici, pour les seuls Calques : la
    // pointe de TOUS les popovers est désormais posée avec le panneau lui-même
    // (`ancrerPopovers` ci-dessous, bloc 7 T2), sur la pose réelle et non sur
    // une cote de la feuille.
  }
}

/**
 * OÙ S'OUVRE CHAQUE POPOVER (bloc 7, T2 — « tout panneau tient dans l'écran »).
 * Sous son icône de la barre haute, au-dessus de son bouton de la barre de
 * sélection, avec la pointe vers ce bouton ; borné à la fenêtre et défilant
 * DEDANS. La règle de pose est écrite une fois dans `placement.ts` : cette
 * table ne dit que QUI ancre QUI, et elle couvre `POPOVERS` en entier — un
 * popover ajouté sans sa ligne est une erreur de typage, pas un oubli.
 *
 * La bibliothèque de brosses a DEUX boutons : ouverte par la Gomme, elle pointe
 * la Gomme (`ancreBrosses`, lu à chaque pose — c'est l'outil courant qui
 * décide, comme pour l'ouverture elle-même).
 *
 * Simplifier s'ouvre depuis le menu « Plus ⋯ », qui se FERME en l'ouvrant (les
 * popovers s'excluent) : son bouton n'est plus rendu, la pointe vise alors
 * « Plus ⋯ », d'où le geste est parti. En barre « classique », le bouton est à
 * plat dans la barre et reste visible : c'est lui qu'elle vise.
 */
function ancrerPopovers(ancreBrosses: () => string): void {
  const parId = (id: string) => (): Element | null => document.getElementById(id)
  const rendu = (id: string): Element | null => {
    const e = document.getElementById(id)
    return e !== null && e.getClientRects().length > 0 ? e : null
  }
  const selBar = document.getElementById('selection-bar')
  // `null` : un popover qui ne se POSE pas — la pellicule est une bande fixe
  // du bas de l'écran (TP1), la feuille la place seule.
  const ANCRES: Record<(typeof POPOVERS)[number], { ancre: () => Element | null; cote: 'bas' | 'haut' } | null> = {
    brosses: { ancre: () => document.getElementById(ancreBrosses()), cote: 'bas' },
    palette: { ancre: parId('btn-couleur'), cote: 'bas' },
    calques: { ancre: parId('btn-calques'), cote: 'bas' },
    'sel-reglages': { ancre: parId('btn-sel-reglages'), cote: 'haut' },
    'sel-simplify': { ancre: () => rendu('btn-sel-simplifier') ?? document.getElementById('btn-sel-plus'), cote: 'haut' },
    'sel-plus': { ancre: parId('btn-sel-plus'), cote: 'haut' },
    actions: { ancre: parId('btn-actions'), cote: 'bas' },
    pellicule: null,
    // TB : ouverts depuis Actions (Toile, Ajouter), ils pointent sa clé.
    guides: { ancre: parId('btn-actions'), cote: 'bas' },
    texte: { ancre: parId('btn-actions'), cote: 'bas' },
    ajust: { ancre: parId('btn-ajust'), cote: 'bas' },
  }
  for (const p of POPOVERS) {
    const el = document.getElementById(p)
    const pose = ANCRES[p]
    if (el === null || pose === null) continue
    const { ancre, cote } = pose
    placerPanneau(el, {
      ancre,
      cote,
      pointe: true,
      // `#sel-plus` n'est un popover qu'en barre « deux » : en « classique » il
      // est un groupe à plat de la barre, que la pose ne doit jamais toucher.
      ouvert:
        p === 'sel-plus'
          ? () => el.classList.contains('ouvert') && selBar?.dataset.barres === 'deux'
          : () => el.classList.contains('ouvert'),
    })
  }
}

/** Maintien d'Annuler/Rétablir = RAFALE (Procreate).
 *
 * Les deux constantes ont déménagé dans `prefs.ts` (vague 10, T1) et le
 * déménagement n'est pas décoratif : le DÉLAI y devient réglable (le « Rapid
 * Undo Delay » du handbook, valeur d'usine 350 — le chiffre qui vivait ici,
 * déplacé sans être touché), et la PÉRIODE y suit parce que le libellé du
 * panneau doit la citer. Un seul point de code produit désormais l'instant de
 * la première répétition, pour le mécanisme comme pour l'affichage. La période
 * reste non réglable : Procreate ne l'expose pas, et une seconde molette serait
 * un réglage que personne ne sait juger. */

/** Hauteur du pouce natif d'un `input[type=range]` vertical, le long du rail.
 * Sert à rentrer la course de la pastille d'un demi-pouce à chaque bout. */
const POUCE_PX = 15

/**
 * L'APERÇU AU GLISSER (TS) — la carte de Procreate. Côté de la carte, jeu avec
 * la barre et le bord de la fenêtre, plafond de l'empreinte (au-delà, elle est
 * dessinée à 88 et la valeur en pied fait foi), tenue d'un palier clavier, et
 * durée du fondu de sortie (= la transition de `.apercu-curseur.sortie`). Tous
 * en px écran / ms réelles.
 */
const APERCU_PX = 112
const APERCU_JEU_PX = 8
const EMPREINTE_MAX_PX = 88
const APERCU_CLAVIER_MS = 600
const APERCU_FONDU_MS = 140

/** Une carte d'aperçu, UNE PAR CURSEUR. `owner` = le pointeur qui l'a allumée
 * (aucun autre ne peut l'éteindre) ; `rect` = le rectangle du curseur, lu UNE
 * fois à l'allumage (la sidebar est fixe pendant le geste), avec `x` et `yMax`
 * — aucune lecture de layout par `input`. `rect !== null` ⇔ allumée. `clavier` :
 * allumée par un palier clavier, s'éteint seule ; `fondu` : la sortie en cours
 * (le `display: none` qui suit le fondu). `vu` : la dernière valeur écrite — une
 * écriture DOM par VRAI changement de valeur. */
interface Apercu {
  el: HTMLDivElement
  papier: HTMLDivElement
  empreinte: HTMLDivElement
  valeur: HTMLDivElement
  owner: number
  rect: DOMRect | null
  x: number
  yMax: number
  clavier: ReturnType<typeof setTimeout> | null
  fondu: ReturnType<typeof setTimeout> | null
  vu: number
  /** L'outil et le mode de gomme pour lesquels l'empreinte a été peinte : une
   * carte allumée qui change d'outil sous la main se repeint (`suivreOutil`). */
  outil: ToolKind | null
  mode: 'pixel' | 'stroke'
}

/** Taille en px de DESSIN (le référentiel des `brush.size`, = px écran au zoom
 * de dessin) ; opacité en %. Virgule décimale : l'UI est en français. */
function libelleTaille(v: number): string {
  return (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',')) + ' px'
}
function libelleOpacite(v: number): string {
  return Math.round(v * 100) + ' %'
}
/** L'échelle de l'empreinte de l'aperçu (un disque de `EMPREINTE_MAX_PX`) pour
 * un diamètre en px écran, plafonné à ce disque. */
function echelleEmpreinte(diametre: number): string {
  return `scale(${Math.min(diametre, EMPREINTE_MAX_PX) / EMPREINTE_MAX_PX})`
}

/**
 * Ramène `v` sur la grille `min + k·step` du curseur, bornée à [min, max].
 * Les raccourcis `[`/`]` DOIVENT y passer : un `input[type=range]` arrondit sa
 * `value` sur cette même grille, et un modèle hors grille afficherait donc un
 * autre nombre que celui qu'il porte (deux états au lieu d'un). Le `toFixed`
 * tue la poussière flottante des pas décimaux (0,45 + 0,05 = 0,4500000000000001).
 */
function surGrille(v: number, min: number, max: number, step: number): number {
  const k = Math.round((v - min) / step)
  return Math.min(max, Math.max(min, +(min + k * step).toFixed(4)))
}

export class Tools {
  tool: ToolKind = 'pen'
  /** Les réglages COURANTS de chaque brosse — d'usine (littéraux ci-dessous) et
   * perso (posés par `ouvrirPerso`, retirés par `supprimerBrosse`). Lus par
   * `reglagesDe`, jamais par un index nu : une clef perso peut être absente. */
  settings: Record<IdBrosse, BrushSettings> = {
    pen: defaultsFor('pen'),
    paint: defaultsFor('paint'),
    tech: defaultsFor('tech'),
    highlight: defaultsFor('highlight'),
    crayon: defaultsFor('crayon'),
    crayonGras: defaultsFor('crayonGras'),
    fusain: defaultsFor('fusain'),
    bille: defaultsFor('bille'),
    plume: defaultsFor('plume'),
    calligraphie: defaultsFor('calligraphie'),
    monoligne: defaultsFor('monoligne'),
    traceur: defaultsFor('traceur'),
    marqueur: defaultsFor('marqueur'),
    feutre: defaultsFor('feutre'),
    pinceauSouple: defaultsFor('pinceauSouple'),
    pinceauSec: defaultsFor('pinceauSec'),
    aerographe: defaultsFor('aerographe'),
  }
  /** Réglages PROPRES de la gomme (vague 4.1) — la gomme est une brosse
   * indépendante : sa taille/pression/streamline ne suivent pas la brosse de
   * peinture. `opacity` n'est PAS utilisée (opacité de gomme = vague 4.4). */
  eraserSettings: BrushSettings = defaultsEraser()
  /** Compat lecture (curseur/hit dans main.ts) : alias de la taille de gomme. */
  get eraserSize(): number {
    return this.eraserSettings.size
  }
  /** Gomme : « pixel » (efface au passage, façon Procreate) ou « trait »
   * (retire le trait entier — le mode vectoriel historique). */
  eraserMode: 'pixel' | 'stroke' = 'pixel'
  /**
   * LA BROSSE DE LA GOMME (bloc 7, gomme comme Procreate) — la carte de la
   * bibliothèque dont la gomme emprunte la FORME (effilage, pointe, réponse à
   * la pression, lissage — l'embout, lui, est arrondi : `tipGomme`), ou `null` :
   * la carte Gomme, sa forme à elle
   * (`eraserSettings`), le défaut. Choisie sous la gomme, elle ne touche ni
   * l'outil ni la brosse de peinture ; elle est persistée (`LS_ERASER_BROSSE`).
   * Un id, jamais une copie : régler la brosse au Studio change la forme de la
   * gomme qui l'emprunte. Lue par `formeGomme`, qui la VALIDE (une perso pas
   * encore chargée, supprimée ou masquée rend la carte Gomme).
   */
  eraserBrush: IdBrosse | null = null
  /**
   * PORTÉE DE LA GOMME (vague 6, T16) — `false` = le calque ACTIF seul, qui est
   * le comportement de toujours et reste le défaut.
   *
   * À `true`, la gomme mord tous les calques VISIBLES et NON VERROUILLÉS, dans
   * ses deux modes. C'est l'asymétrie que la rangée ferme : la sélection est
   * multi-calques depuis la 3E, la gomme ne l'était pas — et une bande de gomme
   * est une composante du dessin, pas un objet à part (leçon n°53).
   *
   * Lu par `main.ts` au POSÉ du geste, qui le LATCHE pour toute sa durée : la
   * portée d'un coup de gomme se décide une fois, jamais par point.
   */
  eraserAllLayers = false
  /**
   * PORTÉE D'ÉCHELLE DE LA GOMME (A20) — `false` = toutes les échelles,
   * c'est-à-dire TOUT le comportement d'avant la tranche.
   *
   * À `true`, la gomme ne mord que l'encre tracée à moins de trois octaves de
   * zoom de l'échelle courante. C'est la seule fonction d'Endless Paper conçue
   * pour un canvas infini : sans elle, un coup de gomme donné en vue globale
   * détruit du micro-détail qu'on ne voit même pas — et l'undo ne le rend qu'à
   * qui s'est aperçu de la perte.
   *
   * Lu par `main.ts` au POSÉ du geste, qui le LATCHE pour toute sa durée, comme
   * `eraserAllLayers` juste au-dessus : l'échelle d'un coup de gomme se décide
   * une fois, jamais par point.
   */
  eraserEchelle = false
  /** Mode de l'outil de sélection (T4) — lu par `main.ts` au POSÉ du geste, qui
   * le latche pour toute sa durée. Persisté (cf. `LS_SELMODE`). */
  selMode: SelMode = 'lasso'
  /**
   * La barre montrée sous l'outil de sélection (constat n°31) — lue par
   * `syncSelectionBar` dans `main.ts`, jamais par frame.
   *
   * DEUX ÉCRIVAINS ET PAS UN DE PLUS : `choisirBarre` (les deux boutons de la
   * barre haute et les touches `s`/`v`) et `select`, qui la REMET à
   * « selection » dès qu'on quitte le lasso — sans quoi un retour au lasso
   * rouvrirait la barre de TRANSFORMATION que personne n'a redemandée, c'est-
   * à-dire un état qui survit à son outil. Non persistée : elle décrit un
   * geste en cours, pas une préférence.
   */
  selBarre: SelBarre = 'selection'

  private lastBrush: IdBrosse = 'pen'
  /** La brosse qu'une brosse EXPÉRIMENTALE (D1) a remplacée — le retour quand le
   * drapeau tombe (`quitterBrosseExperimentale`). Le Pinceau à défaut. */
  private avantExperimentale: IdBrosse = 'paint'
  private brushButtons = new Map<IdBrosse, HTMLButtonElement>()
  /** La toile d'aperçu de chaque tuile (B4). Une par brosse, posée avec sa
   * tuile, retirée avec elle (brosse perso supprimée). */
  private vignettes = new Map<IdBrosse, HTMLCanvasElement>()
  /**
   * Ce que chaque vignette a DÉJÀ peint. Le cache est comparé à la SIGNATURE de
   * ce qu'elle devrait peindre, et non piloté par une liste d'événements à
   * tenir à jour : c'est ce qui rend la tranche insensible au réglage qu'on
   * ajoutera demain. `refreshVignettes` détaille pourquoi.
   */
  private vignetteSig = new Map<IdBrosse, string>()
  private vignettesSales = new Set<IdBrosse>()
  /** rAF à un coup : plusieurs réglages écrits dans la même tâche ne peignent
   * qu'une fois. 0 = rien d'armé. Même motif que `planifierPad` du Studio. */
  private vignetteRaf = 0
  /** Boîte de la dernière passe, `LxH@dpr`. Un changement (zoom du navigateur,
   * écran externe) rend les seize sales — c'est la SEULE lecture de géométrie
   * de tout le mécanisme, et elle a lieu une fois par passe, pas par tuile. */
  private vignetteBoite = ''
  private topBrush!: HTMLButtonElement
  private topEraser!: HTMLButtonElement
  private topSelect!: HTMLButtonElement
  private topTransform!: HTMLButtonElement
  private topScissors!: HTMLButtonElement
  private topCutter!: HTMLButtonElement
  private selModeButtons = new Map<SelMode, HTMLButtonElement>()
  /**
   * LE PANNEAU DE LA GOMME (TG, puis bloc 7 « gomme comme Procreate ») — sous la
   * gomme, la bibliothèque montre SON titre, son bandeau (Pixel | Trait entier,
   * et le résumé portée · échelle qui ouvre le Studio), la note du Trait entier,
   * et la MÊME bibliothèque que la peinture : le rayon « Gomme » en tête (la
   * carte Gomme), puis les familles. Portée et Échelle se règlent au Studio,
   * section Gomme. Construits par `installerGomme`, montrés par `refreshControls`.
   */
  private titreBib: HTMLElement | null = null
  private plusBib: HTMLButtonElement | null = null
  private colonnesBib: HTMLDivElement | null = null
  private bandeauGomme: HTMLDivElement | null = null
  private noteGomme: HTMLDivElement | null = null
  private resumePortee: HTMLSpanElement | null = null
  private resumeEchelle: HTMLSpanElement | null = null
  /** La toile de la carte Gomme et ce qu'elle a déjà peint (le motif de
   * `vignetteSig`, pour UNE carte) ; `gommeSale` : à repeindre. */
  private vignetteGomme: HTMLCanvasElement | null = null
  private carteGomme: HTMLButtonElement | null = null
  private sigGomme = ''
  private gommeSale = false
  /** La boîte (px d'appareil) de la dernière peinture de la carte Gomme : une
   * autre boîte à l'ouverture (DPR, largeur) la rend sale. */
  private boiteGomme = ''
  private sideSize!: HTMLInputElement
  private sideOpacity!: HTMLInputElement
  private undoBtn!: HTMLButtonElement
  private redoBtn!: HTMLButtonElement
  private lockBtn!: HTMLButtonElement
  /** Miroir du verrou d'épaisseur — mémoïsé comme `canUndoMemo` : zéro écriture
   * DOM tant que l'état ne change pas. Initialisé à `false` en accord avec le
   * HTML (`aria-pressed="false"`, pas de classe `actif`) ET avec la valeur de
   * départ de main.ts, qui l'ensemence explicitement après l'installation — si
   * elle passait un jour à `true`, ce mémo verrait la différence et corrigerait
   * le DOM. */
  private lockMemo = false
  private ligneBtn!: HTMLButtonElement
  /** Miroir du MODE LIGNE (A8b) — mémoïsé exactement comme `lockMemo`, et
   * initialisé à `false` en accord avec le HTML (`aria-pressed="false"`, pas de
   * classe `actif`) ET avec la valeur de départ de main.ts, qui le pousse
   * explicitement après l'installation. */
  private ligneMemo = false
  /** Le mode DEMANDÉ par main.ts (touche `a`, bouton, Échap) — distinct de ce
   * que le bouton MONTRE — c'est `refletsHorsOutil` qui le peint (T7, T9). */
  private ligneVoulue = false
  /** Mémo du second reflet — « ces réglages servent-ils sous cet outil ? ».
   * `null` au départ pour que le PREMIER `select` écrive le DOM quel que soit
   * l'outil. Il vaut pour les TROIS bascules de la barre (cf. `refletsHorsOutil`). */
  private ligneUtileMemo: boolean | null = null
  /** L'accroche des traits (T19) — RÉFÉRENCE seule : son modèle et sa classe
   * `actif` vivent dans main.ts, seul le retrait « hors outil » se décide ici. */
  private accrocheBtn!: HTMLButtonElement
  /** L'aperçu au glisser, UNE CARTE PAR CURSEUR (cf. `Apercu`). */
  private pastilles = new Map<HTMLInputElement, Apercu>()
  private sidebarEl!: HTMLDivElement
  /** La couleur courante et le fond du document (`ShellHooks`), lus par l'aperçu
   * à l'allumage seulement. */
  private couleurCourante: () => string = () => '#000000'
  private papierCourant: () => string | null = () => '#ffffff'
  /** Dernier état poussé par l'historique — mémoïsé pour n'écrire dans le DOM
   * que sur un vrai changement (en régime établi : plus aucune écriture). */
  private canUndoMemo = false
  private canRedoMemo = false
  /** Le `onChange` d'`install`, mémorisé pour les raccourcis `[`/`]` : ils
   * écrivent par les MÊMES chemins que les curseurs de la sidebar (un seul
   * état), donc ils doivent aussi prévenir le moteur comme eux. */
  private changed: () => void = () => {}
  private eraserPixelBtn!: HTMLButtonElement
  private eraserStrokeBtn!: HTMLButtonElement
  /** MÉMOIRE DE BROSSE (4.9) : quatre emplacements par brosse, `null` = vide.
   * Un emplacement est une COPIE — jamais une référence sur un modèle vivant. */
  private presets: Record<ClePreset | IdPerso, Array<Preset | null>> = {
    pen: new Array<Preset | null>(PRESETS_N).fill(null),
    paint: new Array<Preset | null>(PRESETS_N).fill(null),
    tech: new Array<Preset | null>(PRESETS_N).fill(null),
    highlight: new Array<Preset | null>(PRESETS_N).fill(null),
    crayon: new Array<Preset | null>(PRESETS_N).fill(null),
    crayonGras: new Array<Preset | null>(PRESETS_N).fill(null),
    fusain: new Array<Preset | null>(PRESETS_N).fill(null),
    bille: new Array<Preset | null>(PRESETS_N).fill(null),
    plume: new Array<Preset | null>(PRESETS_N).fill(null),
    calligraphie: new Array<Preset | null>(PRESETS_N).fill(null),
    monoligne: new Array<Preset | null>(PRESETS_N).fill(null),
    traceur: new Array<Preset | null>(PRESETS_N).fill(null),
    marqueur: new Array<Preset | null>(PRESETS_N).fill(null),
    feutre: new Array<Preset | null>(PRESETS_N).fill(null),
    pinceauSouple: new Array<Preset | null>(PRESETS_N).fill(null),
    pinceauSec: new Array<Preset | null>(PRESETS_N).fill(null),
    aerographe: new Array<Preset | null>(PRESETS_N).fill(null),
    eraser: new Array<Preset | null>(PRESETS_N).fill(null),
  }

  // ═══════════ BIBLIOTHÈQUE VIVANTE (moteur de brosses, L1) ═══════════

  /**
   * LE REGISTRE DES BROSSES PERSO — en mémoire, dans l'ordre d'affichage (ordre de
   * création). Leur ÉTAT VIVANT est ailleurs, au même endroit que celui des
   * brosses d'usine : `settings`, `presets` et les cinq modules d'entrée (courbe,
   * dynamique, stabilisation, inclinaison, couleur), sous la clef `perso-…`. Ce
   * registre n'en garde que l'identité (nom, famille, moteur), le POINT DE RETOUR,
   * et la dernière version ÉCRITE de ses réglages.
   *
   * Aucun trait ne le lit : un trait porte l'instantané de sa brosse
   * (`BrushOptions`, recopié par `makeBrush` au posé) — renommer, modifier ou
   * supprimer une brosse ne touche aucun trait posé, par construction.
   */
  private perso = new Map<IdPerso, BrosseDef<Preset>>()
  /** Ce qui a été ÉCRIT pour chaque perso (sérialisé) — `persisterPerso` n'écrit
   * qu'une différence : un point de repos sans changement ne touche pas le disque. */
  private persoEcrit = new Map<IdPerso, string>()
  /** Les écritures en vol — `brossesEcrites` les attend (banc). Chacune part
   * dès qu'elle est demandée (`persisterPerso`) ; cette promesse ne fait qu'attendre. */
  private ecrituresPerso: Promise<void> = Promise.resolve()
  /**
   * LES NOMS D'UN IMPORT EN VOL — choisis et partis sur le disque, pas encore
   * ouverts (`importerBrosses` n'ouvre un lot qu'une fois le disque d'accord).
   * ÉTAT TRANSITOIRE (leçon n°49) : posés juste avant l'écriture, retirés dans son
   * `finally` (succès comme refus) ; lus par `nomsPris` et `nomLibre` — un second
   * import ou une duplication pendant l'écriture ne prend jamais le même nom.
   */
  private nomsEnVol = new Set<string>()
  /** Les brosses récentes (8), la plus récente d'abord. */
  private recentes: string[] = lireRecentes()

  // ═══════════ LA BIBLIOTHÈQUE À DEUX COLONNES (bloc 7, TL) ═══════════

  /** Les onglets de la colonne des familles, par rayon, et la liste des cartes —
   * UNE carte par brosse (celle de `brushButtons`) : un rayon ne crée rien, il
   * ordonne et montre les cartes qui sont les siennes, et cache les autres. */
  private ongletsRayon = new Map<Rayon, HTMLButtonElement>()
  private listeEl: HTMLDivElement | null = null
  private filetPerso: HTMLDivElement | null = null
  /** Le rayon CHOISI (persisté) et celui qui est MONTRÉ : un rayon devenu vide
   * (la dernière perso supprimée) montre celui de la dernière brosse, sans
   * oublier le choix. */
  private rayon: Rayon = 'encrage'
  private rayonAffiche: Rayon = 'encrage'
  /** Le rayon montré sous la GOMME — à part de `rayon`, non persisté : il repart
   * de celui de la brosse de la gomme (`installerBibliotheque`). */
  private rayonGomme: Rayon = 'gomme'
  /** Ce que la colonne montre DÉJÀ (rayon, bibliothèque, drapeau, récentes) —
   * `montrerRayon` n'écrit le DOM que sur un vrai changement. */
  private rayonVu = ''
  /** La brosse persistée qui est une PERSO : elle n'existe qu'après le
   * chargement asynchrone de la base. ÉTAT TRANSITOIRE (leçon n°49) : posé par
   * `install`, consommé par `chargerPerso` (succès comme échec), oublié dès que
   * l'utilisateur choisit un outil — un choix fait pendant que la base répond
   * n'est jamais repris sous lui. */
  private activeAttendue: IdPerso | null = null
  /** La brosse active telle que le stockage la porte — `select` n'écrit que si
   * elle change (un aller-retour Gomme → Stylo ne réécrit rien). */
  private activeEcrite: string | null = null
  /** Le verrou de geste SANS toast (`ShellHooks.gesteEnCours`), posé par
   * `install` : la restauration automatique de la brosse active le lit. */
  private gesteEnCours: () => boolean = () => false
  /** Le posé qui vient de FERMER le menu tombait sur une carte : ce geste-là ne
   * fait que fermer — ni choix, ni Studio (la convention des Repères, TP2).
   * Posé par `menuDehors`, lu et remis à faux par le posé de la carte. */
  private fermeAuPose = false
  /** Le sélecteur de fichier de l'import (L2a), partagé par la rangée
   * « Importer » et le menu « + ». */
  private fichierEl: HTMLInputElement | null = null
  /** LE MENU D'UNE CARTE (ou du « + ») — `#bib-menu`, le matériau du menu de
   * carte des Repères (TP2). `menuSujet` : la brosse qu'il gère, `'plus'` pour
   * le menu de l'en-tête, `null` fermé. */
  private menuEl: HTMLElement | null = null
  private menuPose: Placement | null = null
  private menuSujet: IdBrosse | 'plus' | null = null
  private menuPage: 'actions' | 'nom' = 'actions'
  /** Le champ du nom ouvert : un posé dehors le VALIDE, Échap l'annule. */
  private menuValider: (() => void) | null = null
  /** SUPPRIMER ARMÉ dans le menu (deux temps). ÉTAT TRANSITOIRE (leçon n°49) :
   * ses sorties — le second tap, la minuterie, toute fermeture du menu
   * (`fermerMenuBib`, seule à le remettre à faux avec la minuterie). */
  private menuSuppr = false
  private menuSupprTimer: ReturnType<typeof setTimeout> | null = null
  /** UN APPUI SUR UNE CARTE, du posé au relâché — un seul porteur (leçon n°55).
   * ÉTAT TRANSITOIRE : ses sorties sont le relâché et l'annulation du pointeur
   * (`appuiFin`), seuls à le remettre à `null`. */
  private appui: {
    pointeur: number
    id: IdBrosse
    x0: number
    y0: number
    t0: number
    timer: ReturnType<typeof setTimeout>
    tire: boolean
    bouge: boolean
    /** Le posé qui a fermé le menu : il ne choisit rien, n'ouvre rien. */
    annule: boolean
  } | null = null
  /** Le clic natif qui suit un appui long (ou un glissé) ne choisit pas : jusqu'à
   * cet instant (`performance.now`), le clic d'une carte est avalé. */
  private avaleJusqua = 0
  /** Faux tant qu'`install` n'a pas fini : la sélection d'ouverture (le Stylo)
   * n'est pas un choix de l'utilisateur, elle n'entre pas dans les récentes. */
  private installe = false
  /** Le téléchargeur, posé par `install` (un tap seulement — cf. `ShellHooks`). */
  private telecharger: (octets: Uint8Array, nom: string) => void = () => {}
  /** Le VERROU DE GESTE de main.ts (`ShellHooks.canSwitchTool`), posé par
   * `install` — lu par l'import, qui ne choisit pas une brosse sous un geste. */
  private peutChangerOutil: () => boolean = () => true
  /** Compteur des changements de la bibliothèque (création, renommage,
   * suppression, chargement, import) — le mémo des rayons le lit. */
  private versionBiblio = 0
  /** Les annonces (toast de main.ts), posées par `install`. Jamais appelées
   * PENDANT `install` : `toast` lit un élément déclaré plus bas dans main.ts
   * (leçon n°11) — les gestes et le chargement asynchrone viennent après. */
  private annoncer: (msg: string) => void = (m) => console.warn(`[encre] ${m}`)

  /**
   * Paramètres du trait à dessiner avec l'outil courant — ou, sur demande
   * explicite, avec un AUTRE outil que celui qui est actif.
   *
   * ⚠️ POURQUOI UN PARAMÈTRE PLUTÔT QU'UNE SECONDE FONCTION (B4, vignettes) :
   * la bibliothèque doit montrer les seize brosses avec LEURS réglages pendant
   * qu'une seule est active. La tentation était d'écrire à côté un petit
   * constructeur « profil d'une brosse quelconque » ; c'est exactement la faute
   * que la 4.7 a payée et que le sous-objet `geo` existe pour fermer (leçon
   * n°66) — un champ ajouté au modèle et oublié dans le second constructeur
   * donne un réglage MORT en silence, ici une vignette qui ment sur sa brosse.
   * Un paramètre par défaut garde UN seul constructeur.
   *
   * Le défaut `this.tool` rend l'appel du moteur (`makeBrush`) inchangé, au
   * caractère près.
   *
   * `formePropre` (gomme seulement) : la forme de la carte Gomme même quand la
   * gomme en emprunte une (`formeGomme`) — c'est ce que peint la carte Gomme.
   */
  brushParams(pour: ToolKind = this.tool, formePropre = false): {
    /**
     * Profil GÉOMÉTRIQUE du trait, prêt à ÉTALER dans un `BrushOptions`.
     *
     * Il existe parce que `makeBrush` (main.ts) était le seul constructeur du
     * projet à ÉNUMÉRER ses champs — les deux constructeurs en aval, eux,
     * étalent `s.brush`. Un champ ajouté ici et oublié là-bas donnait un
     * réglage MORT en silence, et c'est arrivé dès la première écriture de la
     * 4.7 : le curseur « Pointe » bougeait sans rien changer au trait. Un
     * sous-objet à étaler ferme la CLASSE de ce bug plutôt que son instance.
     *
     * Deux champs restent calculés par `makeBrush` et écrasent celui-ci après
     * l'étalement — `thinning` (que la dynamique peut relever) et
     * `simulatePressure` (qui dépend du type de pointeur, inconnu ici).
     */
    geo: BrushOptions
    size: number
    thinning: number
    /** Réponse à la pression PROPRE à la brosse, indépendante du bouton
     * on/off — `thinning` la met à 0 quand la pression est coupée, or c'est
     * lui l'amplitude du canal de largeur. La dynamique de vitesse (4.5) a
     * besoin de la valeur non annulée pour pouvoir s'exprimer sans pression. */
    thinningBrosse: number
    alpha: number
    pressureOn: boolean
    streamline: number
    taperStart: number
    taperEnd: number
    taperTip: number
    tip: 'round' | 'flat'
  } {
    const kind = pour
    if (kind === 'eraser') {
      // La gomme = vraie brosse : profil tiré de ses propres réglages (4.1).
      // Opacité = pleine (soft eraser → vague 4.4). Taper = 0 (→ vague 4.3).
      //
      // SA FORME PEUT ÊTRE EMPRUNTÉE (bloc 7, gomme comme Procreate) : celle de
      // la carte choisie sous la gomme (`formeGomme`) — ses réglages, et la
      // réponse à la pression de son MOTEUR ; son embout, lui, est toujours ROND
      // (`tipGomme` dit pourquoi). La TAILLE reste celle de la gomme
      // (barre latérale) : les fuseaux, en multiples, suivent donc la gomme. Ni
      // grain, ni couverture, ni opacité, et ce n'est pas un oubli : la bande
      // écrit sa profondeur, elle passe ou rejette. Sans emprunt, le profil est
      // celui d'avant, au champ près.
      const x = formePropre ? null : this.formeGomme()
      const s = x === null ? this.eraserSettings : this.reglagesDe(x)
      const taille = this.eraserSettings.size
      const reponse = x === null ? ERASER_DEF.thinning : this.defDe(x).thinning
      const geoG: BrushOptions = {
        size: taille,
        thinning: s.pressure ? reponse : 0,
        streamline: s.streamline,
        // Écrasé par `makeBrush`, qui seul connaît le type de pointeur.
        simulatePressure: false,
        taperStart: s.taperStart * taille,
        taperEnd: s.taperEnd * taille,
        taperTip: s.taperTip,
        tip: this.tipGomme(formePropre),
      }
      return {
        geo: geoG,
        size: geoG.size,
        thinning: geoG.thinning,
        thinningBrosse: reponse,
        alpha: 1,
        pressureOn: s.pressure,
        streamline: geoG.streamline,
        taperStart: geoG.taperStart!,
        taperEnd: geoG.taperEnd!,
        taperTip: geoG.taperTip!,
        tip: geoG.tip!,
      }
    }
    if (estOutilSelection(kind)) {
      const geoL: BrushOptions = { size: 6, thinning: 0, streamline: 0, simulatePressure: false, taperStart: 0, taperEnd: 0, taperTip: 0, tip: 'round' }
      return { geo: geoL, size: 6, thinning: 0, thinningBrosse: 0, alpha: 1, pressureOn: false, streamline: 0, taperStart: 0, taperEnd: 0, taperTip: 0, tip: 'round' }
    }
    // UNE brosse de la bibliothèque, d'usine ou perso : ses réglages, et les
    // bornes et la nature (ruban, couverture) de son MOTEUR. Pour une brosse
    // d'usine, `defDe` rend `BRUSHES[kind]` — le chemin d'avant, au champ près.
    const s = this.reglagesDe(kind)
    const d = this.defDe(kind)
    const geo: BrushOptions = {
      size: s.size,
      thinning: s.pressure ? d.thinning : 0,
      streamline: s.streamline,
      // Écrasé par `makeBrush`, qui seul connaît le type de pointeur.
      simulatePressure: false,
      taperStart: s.taperStart * s.size,
      taperEnd: s.taperEnd * s.size,
      taperTip: s.taperTip,
      // Embout : réglable depuis la 4.8 ; le surligneur naît `flat`, les autres
      // `round` (cf. `defaultsFor`).
      tip: s.tip,
      /**
       * GRAIN (8.9) : une décision PAR BROSSE depuis B2 — huit des seize en
       * portent un d'usine (cf. `defGrain` dans `BRUSHES`), les huit autres
       * partent à zéro et le shader y court-circuite son prélèvement. La gomme
       * n'en reçoit PAS — sa géométrie ne sert qu'à sculpter la profondeur, un
       * grain y ferait des trous dans le trou.
       *
       * ET IL EST RÉSERVÉ À L'ENCRE OPAQUE, ici et en un seul point. Le grain
       * ramène la couleur vers le PAPIER ; sur un surligneur, cela
       * ÉCLAIRCIRAIT au lieu d'amincir — un contresens visuel. Une modulation
       * d'alpha partielle sur du translucide serait un TROISIÈME modèle de
       * composition non prouvé, et le translucide de ce projet a déjà sa
       * sémantique à part (glaze, flux ordonné, leçons n°40-42).
       * L'interface le DIT plutôt que d'offrir un curseur qui ment.
       *
       * Et pas de grain non plus sur un trait DOUX (D1) : le shader de
       * couverture ne le prélève pas encore (le grain EN ALPHA des traits doux
       * est la tranche D5) — même refus dit, même point unique.
       */
      grain: s.opacity >= 1 && d.couverture === undefined ? s.grain : 0,
      /**
       * LE TRAIT DOUX (D1) : la brosse à couverture pose sa DURETÉ dans le trait,
       * donc dans le document (cf. `BrushOptions.couverture`). Étalée, jamais
       * énumérée : un ruban n'en reçoit pas la CLEF (l'objet est celui d'avant,
       * au champ près — leçon n°76, le neutre est un court-circuit).
       *
       * Et son OPACITÉ (D2), dans le même objet et au même régime : absente tant
       * que les cinq réglages sont au neutre (`couvertureDe`).
       */
      ...(d.couverture !== undefined ? { couverture: couvertureDe(s) } : {}),
    }
    return {
      geo,
      size: geo.size,
      thinning: geo.thinning,
      thinningBrosse: d.thinning,
      alpha: s.opacity,
      pressureOn: s.pressure,
      streamline: geo.streamline,
      taperStart: geo.taperStart!,
      taperEnd: geo.taperEnd!,
      taperTip: geo.taperTip!,
      tip: geo.tip!,
    }
  }

  install(onChange: () => void, shell: ShellHooks): void {
    this.changed = onChange
    // Différé (une flèche) : `toast` ne doit pas être APPELÉ pendant `install`
    // (leçon n°11) — et rien ici ne l'appelle, les annonces viennent des gestes
    // et du chargement asynchrone de la bibliothèque.
    this.annoncer = (m) => shell.annoncer(m)
    this.telecharger = (o, n) => shell.telecharger(o, n)
    this.peutChangerOutil = () => shell.canSwitchTool()
    this.gesteEnCours = () => shell.gesteEnCours()
    this.couleurCourante = () => shell.couleur()
    this.papierCourant = () => shell.papier()
    // AVANT tout câblage : les réglages persistés doivent être en place quand
    // le premier `refreshControls` recopie le modèle dans le DOM.
    // Le réglage complet d'abord ; l'ancienne clef d'effilage en repli, pour
    // qui a réglé ses fuseaux avant cette tranche (cf. `LS_REGLAGES`).
    if (!this.loadReglages()) this.loadTaper()
    this.installerRepos()
    this.loadPresets()
    this.loadSelMode()
    this.loadEraserScope()
    this.loadEraserEchelle()
    this.loadEraserMode()
    this.loadEraserBrush()
    const press = (el: HTMLElement, fn: () => void): void => {
      el.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation()
        ev.preventDefault()
        fn()
      })
    }

    // ——— barre haute ———
    this.topBrush = document.getElementById('btn-brosse') as HTMLButtonElement
    this.topEraser = document.getElementById('btn-gomme') as HTMLButtonElement
    this.topSelect = document.getElementById('btn-selection') as HTMLButtonElement
    this.topTransform = document.getElementById('btn-transform') as HTMLButtonElement
    // Ciseaux et Cutter vivent dans la barre de Sélection depuis la TB (onglets
    // de `#sel-modes`) ; mêmes ids, même câblage, mêmes noms de champ.
    this.topScissors = document.getElementById('btn-ciseaux') as HTMLButtonElement
    this.topCutter = document.getElementById('btn-cutter') as HTMLButtonElement
    /**
     * LES SIX BOUTONS D'OUTIL PORTENT LE VERROU DE GESTE (T7) — ils étaient le
     * dernier point d'entrée à muter l'outil sans lui. Le CLAVIER le porte
     * depuis la 4.2, ⌘Z et la barre de sélection depuis plus longtemps, et
     * toute la sûreté de `select` s'en réclame : il appelle `clearSelection`,
     * qui annulerait le geste EN COURS sous la main.
     *
     * Mesuré avant ce correctif (banc `selection-sortie`, cas e) : un clic sur
     * la Gomme pendant un glissement de sélection changeait l'outil ET vidait la
     * sélection sous la pointe ; pendant un tracé de lasso, le relâché finissait
     * sur un outil qui n'était plus le sien et laissait la barre de sélection
     * allumée au-dessus de la gomme — un état sans sortie, exactement la plainte
     * C.12 de Reda (« c'est pas forcément pris en compte parfois »).
     *
     * `canSwitchTool` ANNONCE son refus (« Terminez le geste pour changer
     * d'outil ») : un bouton muet est indiscernable d'un bouton cassé, et c'est
     * ce que la règle UX de Reda interdit. Hors geste, rien ne change — le
     * crochet rend vrai sur une comparaison de booléens.
     */
    const pressOutil = (el: HTMLElement, fn: () => void): void =>
      press(el, () => {
        if (!shell.canSwitchTool()) return
        fn()
      })
    pressOutil(this.topBrush, () => {
      // façon Procreate : re-taper l'outil actif ouvre sa bibliothèque
      if (this.tool === this.lastBrush || this.tool === 'eraser') {
        if (this.isBrush()) togglePopover('brosses')
        else this.select(this.lastBrush, onChange)
      } else this.select(this.lastBrush, onChange)
      if (this.isBrush() && this.tool !== this.lastBrush) togglePopover(null)
    })
    pressOutil(this.topEraser, () => {
      if (this.tool === 'eraser') togglePopover('brosses')
      else this.select('eraser', onChange)
    })
    // MÊME OUTIL, DEUX BARRES (constat n°31) : les deux boutons menaient déjà
    // au lasso, et menaient donc au même écran. C'est la barre qu'ils choisissent
    // désormais — le geste de Procreate, où S et V sont deux outils voisins.
    /**
     * ET RE-TAPER LA BARRE DÉJÀ OUVERTE QUITTE L'OUTIL (T7) — le motif que
     * `#btn-brosse` porte déjà vingt lignes plus haut, et LA sortie de l'outil
     * de sélection qui ne demande pas de clavier. Reda : « sur tablette je ferai
     * comment, il va falloir cadrer ça » (arbitrage 2.2.3).
     *
     * ⚠️ POURQUOI PAS LE BOUTON « Annuler Échap » DE LA BARRE, que le brief
     * proposait : il vit dans `#sel-commun`, que `syncSelectionBar` masque tant
     * qu'aucune sélection ne vit (mesuré au banc, cas c0). Sans clavier il n'est
     * donc pas à l'écran dans l'état même où l'on veut sortir. Il garde son rôle
     * — rejouer Échap — et hérite de la sortie par ce biais dès qu'une sélection
     * existe.
     *
     * `this.selBarre` EST DANS LA CONDITION, et ce n'est pas un détail : sous V,
     * un tap sur S doit CHANGER de barre, pas sortir. Seul le bouton de la barre
     * réellement CHOISIE est une sortie.
     *
     * COIN CONNU, écrit plutôt que découvert : la barre CHOISIE et la barre
     * MONTRÉE divergent dans un cas, et c'est le constat n°31 qui le veut —
     * `v` sans rien de sélectionné choisit « transform », mais `syncSelectionBar`
     * affiche « Sélection » (une barre de transformation sans boîte serait une
     * rangée de boutons qui mentent) et allume donc la pastille S. Un tap sur S
     * y RANGE la barre au lieu de sortir ; le second sort. Aligner la condition
     * sur la barre MONTRÉE demanderait de faire remonter la décision de main.ts
     * jusqu'ici — un second sujet, pas celui-ci.
     *
     * ⚠️ RIEN NE S'OUVRE À LA PLACE, et c'est la garde de la leçon n°145 : sur
     * une brosse, ce même second tap ouvre la bibliothèque, et un banc qui
     * supposait le contraire a rougi deux jours. L'outil de sélection n'a pas de
     * popover attaché à son bouton — le cas c1 le mesure plutôt que de le
     * supposer.
     *
     * `shell.onSortirSelection` et pas `this.revenirALaBrosse` : la sortie a UN
     * écrivain, dans main.ts, avec son toast (cf. `sortirOutilSelection`) — les
     * trois portes (Échap, ce tap, le bouton de la barre) rendent le même état.
     */
    const basculeBarre = (b: SelBarre) => (): void => {
      if (this.tool === 'lasso' && this.selBarre === b) shell.onSortirSelection()
      else this.choisirBarre(b, onChange)
    }
    pressOutil(this.topSelect, basculeBarre('selection'))
    pressOutil(this.topTransform, basculeBarre('transform'))
    pressOutil(this.topScissors, () => this.select('scissors', onChange))
    pressOutil(this.topCutter, () => this.select('cut', onChange))

    // ——— onglets de MODE de sélection (T4) : dérivés de `SEL_MODES`, jamais
    // réénumérés ici (leçon n°79 — une liste tenue à la main est un oubli en
    // attente). Un mode dont le bouton manque au DOM est SIGNALÉ : silencieux,
    // il donnerait un onglet qui n'existe pas et un mode injoignable. ———
    for (const m of SEL_MODES) {
      const b = document.getElementById(`btn-sel-mode-${m.id}`) as HTMLButtonElement | null
      if (b === null) {
        console.warn(`[encre] mode de sélection « ${m.id} » sans bouton dans le DOM`)
        continue
      }
      this.selModeButtons.set(m.id, b)
      press(b, () => {
        if (shell.gesteEnCours()) return
        // TB : sous les Ciseaux ou le Cutter, voisins de ces onglets dans la
        // même barre, un mode RAMÈNE au lasso — sinon le mode changerait sous un
        // outil qui ne le lit pas. Par la porte de S (`choisirBarre`), avec le
        // verrou de geste des boutons d'outil.
        if (estOutilCoupe(this.tool)) {
          if (!shell.canSwitchTool()) return
          this.choisirBarre('selection', onChange)
        }
        this.setSelMode(m.id)
      })
    }
    press(document.getElementById('btn-calques')!, () => togglePopover('calques'))
    /**
     * LA PASTILLE DE COULEUR : TAPER = le panneau, TENIR 500 ms = reprendre la
     * couleur précédente (B10, Calques T11b — le geste de Procreate). Le panneau
     * s'ouvre donc au RELÂCHÉ et non plus au posé : sinon un appui long
     * l'ouvrirait sous la main avant de permuter. Un maintien abouti ne l'ouvre
     * pas ; un posé qui glisse hors de la pastille (> 8 px) n'est plus un
     * maintien mais reste un tap au relâché ; `pointercancel` ne fait rien. Le
     * tap rejoué au clavier (posé puis relâché synthétiques, main.ts) reste un
     * tap. Un minuteur par posé sur un bouton : hors chemin chaud.
     */
    {
      const pastille = document.getElementById('btn-couleur')!
      let maintien: ReturnType<typeof setTimeout> | null = null
      let pid = -1
      let x0 = 0
      let y0 = 0
      let tenu = false
      const lacher = (): void => {
        if (maintien !== null) clearTimeout(maintien)
        maintien = null
        pid = -1
        window.removeEventListener('pointermove', bouge, true)
      }
      const bouge = (ev: PointerEvent): void => {
        if (ev.pointerId !== pid || maintien === null) return
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) {
          clearTimeout(maintien)
          maintien = null
          window.removeEventListener('pointermove', bouge, true)
        }
      }
      pastille.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation()
        ev.preventDefault()
        if (ev.button !== 0) return
        lacher()
        pid = ev.pointerId
        x0 = ev.clientX
        y0 = ev.clientY
        tenu = false
        window.addEventListener('pointermove', bouge, true)
        maintien = setTimeout(() => {
          maintien = null
          tenu = true
          window.removeEventListener('pointermove', bouge, true)
          shell.onCouleurPrecedente()
        }, 500)
      })
      pastille.addEventListener('pointerup', (ev) => {
        ev.stopPropagation()
        if (ev.pointerId !== pid) return
        const etaitTenu = tenu
        lacher()
        tenu = false
        if (!etaitTenu) togglePopover('palette')
      })
      // Relâché AILLEURS que sur la pastille, geste annulé, onglet quitté : rien.
      // En CAPTURE : un élément qui arrête la propagation du relâché ne laisse
      // pas le minuteur armé. Le relâché SUR la pastille passe d'abord ici
      // (capture), donc on n'y défait pas son état : il est lu juste après.
      const abandon = (ev: PointerEvent): void => {
        if (ev.pointerId !== pid) return
        if (ev.type === 'pointerup' && ev.target instanceof Node && pastille.contains(ev.target)) return
        lacher()
        tenu = false
      }
      window.addEventListener('pointerup', abandon, true)
      window.addEventListener('pointercancel', abandon, true)
      window.addEventListener('blur', () => {
        lacher()
        tenu = false
      })
    }

    // ——— sidebar : taille / réglages / opacité + undo-redo rafale ———
    const sidebarEl = document.getElementById('sidebar') as HTMLDivElement
    this.sidebarEl = sidebarEl
    this.sideSize = document.getElementById('curseur-taille') as HTMLInputElement
    this.sideOpacity = document.getElementById('curseur-opacite') as HTMLInputElement
    // Le curseur d'opacité REÇOIT ses bornes du modèle (index.html ne porte que
    // la valeur de premier rendu) : une seule vérité, `OPACITE_DEF`.
    this.sideOpacity.min = String(OPACITE_DEF.min)
    this.sideOpacity.max = String(OPACITE_DEF.max)
    this.sideOpacity.step = String(OPACITE_DEF.step)

    /**
     * Un pointeur POSÉ sur la sidebar ne doit jamais atteindre le filet de
     * sécurité `window.pointerup` de main.ts : celui-ci prend tout relâché hors
     * canvas pour la fin du geste en cours et FINALISERAIT le trait qu'une
     * autre main est en train de tracer (leçon n°55 — plusieurs gestes
     * concurrents partagent une même surface de décision). On ne coupe QUE les
     * pointeurs partis d'ici : un pointeur parti du canvas et relâché au-dessus
     * de la sidebar (capture perdue) doit continuer d'armer le filet. Un
     * ENSEMBLE, pas un drapeau : deux doigts peuvent tenir les deux curseurs.
     *
     * Le posé s'écoute en phase de CAPTURE (les enfants arrêtent déjà la
     * propagation du leur), le relâché en phase de bulle (pour passer APRÈS le
     * `stop()` de la rafale et AVANT `window`).
     *
     * Le nettoyage de secours est sur `window`, en bulle : il ne s'exécute donc
     * QUE si le relâché n'a pas traversé la sidebar — c'est-à-dire exactement
     * les cas de fuite (zones sans capture : étiquettes, fond nu, padding, et
     * le `catch` de `setPointerCapture`). Sans lui, un id de souris — stable
     * d'un clic à l'autre — restait dans l'ensemble et le relâché du TRAIT
     * suivant au-dessus de la sidebar était avalé : le filet de main.ts n'était
     * jamais atteint, les drapeaux de `gestureActive` restaient levés et ⌘Z
     * mourait pour la session. `lostpointercapture` n'est PAS un déclencheur de
     * retrait : « capture finie » n'est pas « doigt parti » (Chrome la retire
     * quand un bouton devient `disabled`, pile épuisée, doigt encore posé).
     */
    const sidePointers = new Set<number>()
    sidebarEl.addEventListener('pointerdown', (ev) => sidePointers.add(ev.pointerId), true)
    const relache = (ev: PointerEvent): void => {
      if (sidePointers.delete(ev.pointerId)) ev.stopPropagation()
    }
    sidebarEl.addEventListener('pointerup', relache)
    sidebarEl.addEventListener('pointercancel', relache)
    const oublier = (ev: PointerEvent): void => void sidePointers.delete(ev.pointerId)
    window.addEventListener('pointerup', oublier)
    window.addEventListener('pointercancel', oublier)

    /**
     * Carte d'aperçu : UNE PAR CURSEUR, chacune avec son propre pointeur
     * propriétaire et son propre rectangle (leçon n°55, cas multi-instance).
     * Deux doigts peuvent tenir les deux curseurs : aucune ne vole le rectangle
     * de l'autre, aucune ne s'éteint au relâché du pointeur de l'autre. Le
     * gabarit d'`index.html` est cloné (en profondeur : papier, empreinte, pied)
     * pour le second — d'où la mise en forme par CLASSE (`.apercu-curseur`) et
     * non par id : le clone garde ses attributs, donc sa classe, mais jamais
     * l'id de son gabarit (mesuré : le clone stylé par id retombait EN FLUX, en
     * haut de page à y = 8).
     */
    const gabarit = document.getElementById('sidebar-apercu') as HTMLDivElement
    const secondeCarte = gabarit.cloneNode(true) as HTMLDivElement
    secondeCarte.id = 'sidebar-apercu-2'
    gabarit.parentNode!.insertBefore(secondeCarte, gabarit.nextSibling)
    const carte = (el: HTMLDivElement): Apercu => ({
      el,
      papier: el.querySelector('.apercu-papier') as HTMLDivElement,
      empreinte: el.querySelector('.apercu-empreinte') as HTMLDivElement,
      valeur: el.querySelector('.pastille-valeur') as HTMLDivElement,
      owner: -1,
      rect: null,
      x: 0,
      yMax: 0,
      clavier: null,
      fondu: null,
      vu: NaN,
      outil: null,
      mode: 'pixel',
    })
    this.pastilles.set(this.sideSize, carte(gabarit))
    this.pastilles.set(this.sideOpacity, carte(secondeCarte))

    for (const s of [this.sideSize, this.sideOpacity]) {
      s.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation()
        this.showBubble(s, ev)
      })
      // Les DEUX sorties du pointeur, et elles seules : la pastille est liée au
      // geste, pas au focus. (Un `blur` a été essayé puis retiré — le navigateur
      // défocalise le curseur PRÉCÉDENT juste après le posé sur le suivant, ce
      // qui éteignait la pastille au premier geste enchaîné : mesuré « 100 % »
      // figé pendant un glissement à 45 %.) Les flèches sur un curseur focalisé
      // n'affichent rien : `placeBubble` est un no-op tant que la carte n'est
      // pas allumée (par un posé, ou par un palier `[`/`]` — `flashBubble`).
      s.addEventListener('pointerup', (ev) => this.hideBubble(s, ev))
      s.addEventListener('pointercancel', (ev) => this.hideBubble(s, ev))
      // Et la PERTE DE CAPTURE (TS) : Chrome capture le pointeur d'un curseur
      // pendant son glissement (mesuré : `gotpointercapture` au premier
      // `input`, `lostpointercapture` juste après le relâché). Capture perdue en
      // plein geste = le curseur ne suit plus, et le relâché n'arrivera plus
      // ici : sans cette sortie, la carte resterait allumée et son pointeur
      // propriétaire bloquerait le posé suivant. Après un relâché normal, no-op.
      // SEUL le pointeur propriétaire l'éteint : la capture perdue d'un autre
      // doigt (ou d'un posé refusé) ne concerne pas cette carte.
      s.addEventListener('lostpointercapture', (ev) => {
        if (ev.pointerId === this.pastilles.get(s)?.owner) this.hideBubble(s, ev)
      })
    }
    // Filet de la même famille que celui des gestes (main.ts, `window.blur`) :
    // un changement d'onglet en plein glissement ne nous rend jamais la main,
    // et la pastille resterait allumée sans aucune sortie. Extinction FORCÉE
    // des deux (aucun événement : le pointeur n'en émettra plus).
    window.addEventListener('blur', () => {
      this.hideBubble(this.sideSize)
      this.hideBubble(this.sideOpacity)
    })
    /**
     * ⚠️ LES CURSEURS PASSENT PAR `setFacet`, ET C'EST UN CORRECTIF (B3).
     * Ils écrivaient `this.settings[…]` en DIRECT : le réglage changeait, le
     * moteur suivait, et le drapeau d'écriture ne se levait jamais — donc rien
     * n'était persisté par le chemin que Reda emprunte réellement. La tranche
     * écrivait au bon endroit et le seul geste qui compte ne l'atteignait pas.
     * UN SEUL ÉCRIVAIN pour un réglage (leçon n°115) — les cinq curseurs ET les
     * deux paliers clavier y passent, il n'en reste aucun en direct : `setFacet` fait le
     * modèle, le drapeau, `refreshControls` et le moteur, dans cet ordre.
     *
     * ⚠️ ET UNE SEULE NOTIFICATION — le second temps du même invariant, ajouté en
     * B4 sur un constat de la garde. B3 a routé les sept portes par `setFacet`,
     * qui notifie le moteur (`this.changed()`) ; les sept appelants avaient
     * gardé LEUR notification par-dessus. La même fonction partait donc DEUX
     * fois par événement — et un curseur tiré émet un `input` par pixel : sur un
     * glissement de 200 px, 400 passages au lieu de 200, dont 200
     * `clearSelection` de trop (`main.ts` : le rappel fait `updateEraserCursor`,
     * `clearSelection`, `syncSelectionBar`). Aucun état faux — les trois sont
     * idempotents — mais du travail en double, et surtout une règle floue : « qui
     * notifie ? ». Réponse, désormais : **la porte, et elle seule**. Aucun de ces
     * sept gestionnaires ne rappelle `onChange`.
     *
     * `select()` notifie encore en direct, et c'est normal : un changement
     * d'OUTIL ne passe par aucune porte de réglage.
     */
    this.sideSize.addEventListener('input', () => {
      this.setFacet('size', Number(this.sideSize.value))
      this.placeBubble(this.sideSize)
    })
    this.sideOpacity.addEventListener('input', () => {
      if (this.isBrush()) {
        this.setFacet('opacity', Number(this.sideOpacity.value))
        this.placeBubble(this.sideOpacity)
      }
    })
    // Le BOUTON CARRÉ (Modify) = LA PIPETTE, comme chez Procreate (TL2) : un tap
    // l'arme, le même hook que l'alt+clic et le menu rapide ; main.ts allume le
    // bouton tant qu'elle l'est. Le Studio s'ouvre d'un tap sur la carte ACTIVE
    // de la bibliothèque (sous la gomme : sa carte, ou son résumé portée · échelle).
    press(document.getElementById('btn-modify')!, () => shell.onPipette())

    /**
     * Maintien = RAFALE façon Procreate : un coup au posé, puis ~13,3/s après
     * 350 ms. Notre undo est illimité — la rafale n'a donc AUCUN plafond
     * artificiel ; elle s'arrête sur le doigt (relâché, sortie du bouton,
     * annulation système) ou sur l'épuisement de la pile, que
     * `setHistoryState` a déjà traduit en bouton grisé.
     *
     * Le bouton s'approprie son pointeur (leçon n°55) : un second doigt posé
     * dessus n'ouvre pas une seconde rafale et son relâché n'arrête pas celle
     * du premier. La capture explicite garantit que le relâché revient ICI
     * même si le doigt a quitté le bouton — et comme elle supprime
     * `pointerleave`, la sortie se teste sur les COORDONNÉES, dans le
     * rectangle lu au posé (px écran des deux membres, aucun layout par
     * événement).
     */
    const rafale = (el: HTMLButtonElement, fn: () => boolean): void => {
      let owner = -1
      let box: DOMRect | null = null
      let delay: ReturnType<typeof setTimeout> | null = null
      let rep: ReturnType<typeof setInterval> | null = null
      const stop = (): void => {
        if (delay !== null) clearTimeout(delay)
        if (rep !== null) clearInterval(rep)
        delay = null
        rep = null
        owner = -1
        box = null
      }
      /**
       * Un coup, puis arrêt net dans les DEUX cas où il n'y a plus rien à
       * faire : la pile vient de se vider (le bouton est grisé), ou le pas a
       * été refusé parce qu'un geste est en cours. Ce second cas ne peut PAS
       * se signaler par un grisage : ce serait une écriture DOM aux bornes de
       * chaque trait, sur le chemin du trait. C'est l'appelant qui prévient
       * (toast), une seule fois, puisque la rafale s'arrête là.
       */
      const coup = (): void => {
        if (el.disabled) {
          stop()
          return
        }
        if (!fn()) {
          stop()
          return
        }
        if (el.disabled) stop()
      }
      el.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation()
        ev.preventDefault()
        if (el.disabled || owner !== -1) return
        owner = ev.pointerId
        box = el.getBoundingClientRect()
        try {
          el.setPointerCapture(ev.pointerId)
        } catch {
          // pointeur déjà relâché (événement synthétique, stylet sorti)
        }
        coup()
        if (owner === -1) return // pile épuisée dès le premier coup
        /**
         * Le délai est relu À CHAQUE POSÉ, jamais capturé au montage : c'est ce
         * qui fait qu'un réglage change le comportement tout de suite, sans
         * rechargement. Une lecture de champ, au posé d'un bouton — jamais par
         * frame, jamais pendant un trait.
         *
         * `delaiAmorcageMs()` et non le réglage brut : le réglage gouverne QUAND
         * la rafale s'enclenche, mais un appui BREF doit valoir UN pas, toujours.
         * `setInterval` livrant sa première répétition une période APRÈS
         * l'amorçage, un réglage bas la faisait tomber dans la durée d'un tap
         * humain (~100 ms) et le tap annulait deux fois. Le plancher vit dans
         * `prefs.ts`, avec le chiffre et sa justification.
         */
        delay = setTimeout(() => {
          rep = setInterval(coup, RAFALE_PERIODE_MS)
        }, delaiAmorcageMs())
      })
      el.addEventListener('pointermove', (ev) => {
        if (ev.pointerId !== owner || box === null) return
        if (
          ev.clientX < box.left ||
          ev.clientX > box.right ||
          ev.clientY < box.top ||
          ev.clientY > box.bottom
        )
          stop()
      })
      el.addEventListener('pointerup', (ev) => {
        if (ev.pointerId === owner) stop()
      })
      el.addEventListener('pointercancel', (ev) => {
        if (ev.pointerId === owner) stop()
      })
      // Dernière sortie : le navigateur retire la capture de son propre chef
      // (pointeur disparu sans relâché). Sans elle, `owner` resterait posé et
      // le bouton serait mort pour la session — un état de geste se démonte
      // sur CHAQUE sortie, pas seulement sur la nominale (leçon n°49).
      el.addEventListener('lostpointercapture', (ev) => {
        if (ev.pointerId === owner) stop()
      })
    }
    this.undoBtn = document.getElementById('btn-undo') as HTMLButtonElement
    this.redoBtn = document.getElementById('btn-redo') as HTMLButtonElement
    // Rien n'a encore été fait : les deux piles sont vides (l'historique
    // pousse son premier état plus tard, via `setHistoryState`).
    this.undoBtn.disabled = true
    this.redoBtn.disabled = true
    rafale(this.undoBtn, shell.onUndo)
    rafale(this.redoBtn, shell.onRedo)
    // Verrou d'épaisseur (12) : un simple `press`, comme les boutons de la barre
    // haute — pas de rafale (une bascule ne se répète pas).
    this.lockBtn = document.getElementById('btn-epaisseur') as HTMLButtonElement
    press(this.lockBtn, shell.onToggleThickness)
    // Mode ligne (A8b) : même `press` que le verrou d'à côté, pour la même
    // raison — une bascule ne se répète pas.
    this.ligneBtn = document.getElementById('btn-ligne') as HTMLButtonElement
    press(this.ligneBtn, shell.onToggleModeLigne)
    /**
     * L'accroche des traits n'est CÂBLÉE que dans main.ts (son modèle y vit, et
     * une seconde copie serait une seconde vérité). On n'en prend ici que la
     * RÉFÉRENCE, pour le seul fait dont l'outil courant décide : « ce réglage
     * agit-il ici ? » — cf. `refletsHorsOutil`. Deux faits, deux écrivains.
     */
    this.accrocheBtn = document.getElementById('btn-accroche') as HTMLButtonElement

    // ——— popover brosses : LA BIBLIOTHÈQUE À DEUX COLONNES (bloc 7, TL) ———
    const panneau = document.getElementById('brosses') as HTMLDivElement
    // Ouverte par la Gomme, la bibliothèque pointe la Gomme — et c'est la Gomme
    // qui porte sa pastille (TG) : une seule fonction pour les deux.
    boutonDesBrosses = () => (this.tool === 'eraser' ? 'btn-gomme' : 'btn-brosse')
    ancrerPopovers(boutonDesBrosses)
    // L'en-tête, les familles, les cartes (créées ici, rangées par `ranger`).
    this.installerBibliotheque(panneau)
    // Le panneau de la gomme : son bandeau et sa carte (TG).
    this.installerGomme()
    // Les brosses EXPÉRIMENTALES (D1, l'Aérographe) : dans la bibliothèque
    // seulement si Préférences → Expérimental (ou `?labo=1`). Refait à chaque
    // changement du réglage, jamais par frame.
    onExperimental(() => this.ranger())
    /**
     * Sous les colonnes, ce qui n'est pas CHOISIR : plus rien de visible depuis
     * le panneau de la gomme (TG) — ses rangées sont devenues son bandeau, et
     * Portée et Échelle vivent au Studio, section Gomme. Le corps ne porte plus
     * que le sélecteur de fichier de l'import, caché. Taille, opacité et
     * lissage vivent dans la barre latérale et le Studio (TL2), la mémoire dans
     * Studio › Propriétés, gérer et partager dans le menu d'une carte et le
     * « + », la pipette dans le bouton carré, la pression dans Studio › Stylet.
     */
    const host = document.createElement('div')
    host.className = 'panneau-corps'
    panneau.appendChild(host)

    /**
     * IMPORTER (L2a) : le « + » de l'en-tête ouvre ce sélecteur (TL) ; le dépôt
     * d'un fichier sur la toile ou le panneau fait de même (`nav.ts`, le filet
     * de dépôt). Aucune confirmation : importer AJOUTE des brosses, ne remplace
     * rien, et un nom déjà pris reçoit un suffixe.
     */
    const fichier = document.createElement('input')
    fichier.type = 'file'
    fichier.accept = `${EXT_BROSSE},${EXT_BROSSES}`
    fichier.style.display = 'none'
    fichier.addEventListener('change', () => {
      const f = fichier.files?.[0]
      if (f !== undefined) this.importerFichierBrosses(f)
      // Remis à zéro : sans ça, réimporter LE MÊME fichier n'émet plus de `change`.
      fichier.value = ''
    })
    host.appendChild(fichier)
    this.fichierEl = fichier
    // Tout basculement de popover ferme le menu d'une carte ; l'OUVERTURE
    // rattrape les rayons (récentes réordonnées, brosses créées ailleurs) —
    // jamais sous la main pendant que le panneau est ouvert.
    onPopoverChange(() => {
      if (popoverOuvert === 'brosses') {
        this.montrerRayon()
        // La carte Gomme : sa boîte a-t-elle changé depuis sa dernière peinture
        // (écran, zoom du navigateur) ? Une lecture de layout, à l'ouverture (TG).
        if (this.tool === 'eraser' && this.vignetteGomme !== null && boiteToile(this.vignetteGomme) !== this.boiteGomme) this.gommeSale = true
      } else this.fermerMenuBib(false)
    })

    /**
     * Les vignettes à l'OUVERTURE de la bibliothèque (`onPopoverChange`) ; les
     * abonnements aux modèles qui ne passent pas par `refreshControls` portaient
     * aussi le reflet de la mémoire de brosse, parti au Studio (TL2) — gardés tels
     * quels : popover fermé, la passe sort à sa première ligne, et ils ne coûtent
     * rien pendant le dessin.
     */
    const suivreModeles = (): void => {
      // Les vignettes ne dépendent PAS de ces quatre modèles (elles ne rejouent
      // pas la chaîne d'entrée, cf. `VIGNETTE_POINTS`) ; elles sont appelées
      // ici parce que `suivreModeles` porte aussi `onPopoverChange`, et c'est
      // l'OUVERTURE qui doit les rattraper.
      this.refreshVignettes()
    }
    onCourbeChange(suivreModeles)
    onDynamicsChange(suivreModeles)
    onTiltChange(suivreModeles) // même raison (4.13) : il ne passe pas par `refreshControls`
    onCouleurChange(suivreModeles) // idem (vague 5, T9)
    onStabChange(suivreModeles)
    onPopoverChange(suivreModeles)
    /**
     * COURBE DE PRESSION (B4) — LE TROU QUE LA SIGNATURE NE POUVAIT PAS VOIR, et
     * c'est un cas de banc qui l'a trouvé, pas une relecture.
     *
     * `signatureVignette` est complète pour tout ce qui passe par
     * `brushParams` — c'est sa force et c'est sa BORNE. La courbe de pression,
     * elle, ne passe pas par là : elle vit dans `pressure.ts`, par brosse, et le
     * profil géométrique ne la porte pas. Mesuré au banc : poignée tirée dans le
     * carré du Studio sur le Fusain, le carré change (`1351542135 → 1947512983`)
     * et AUCUNE tuile ne bouge. Le mapping était bien posé ; c'est
     * l'invalidation qui ne savait pas.
     *
     * Elle a en revanche son propre signal, auquel ce fichier était DÉJÀ abonné
     * pour la mémoire de brosse. On lui donne donc son abonnement à lui — un
     * second, `onCourbeChange` empile ses abonnés — plutôt que d'alourdir
     * `suivreModeles`, qui porte aussi `onPopoverChange` : y marquer les seize
     * sales aurait tout repeint à CHAQUE ouverture, c'est-à-dire supprimé le
     * cache.
     *
     * Il marque les SEIZE et non la seule brosse éditée, faute de savoir laquelle
     * l'a été (le signal ne porte pas de clef). Sur-invalider ne coûte rien ici :
     * l'éditeur de courbe vit dans le STUDIO, qui ferme la bibliothèque — la
     * passe est donc court-circuitée pendant tout le glissement, et les quinze
     * tuiles non concernées se repeignent à l'identique à la réouverture.
     */
    onCourbeChange(() => {
      this.toutesVignettesSales()
      this.refreshVignettes()
    })
    /**
     * CHANGEMENT D'APPARENCE (B4) — la seconde et dernière entrée des vignettes.
     * Leur encre est un JETON du thème, et `jeton()` mémoïse : au basculement
     * sombre↔clair, les seize signatures changent d'un coup et les seize tuiles
     * se repeignent. Sans cet abonnement, la bibliothèque rouverte après un
     * changement de thème montrerait seize traits blancs sur fond blanc — et
     * rien n'aurait rien signalé, puisqu'aucun réglage n'a bougé.
     *
     * Les rendre SALES en plus de rafraîchir n'est pas une ceinture-bretelles :
     * `jeton()` vide son mémo à la génération, donc les nouvelles signatures
     * suffiraient — mais seulement si `refreshVignettes` s'exécute, ce qu'il ne
     * fait pas popover fermé. Le marquage, lui, survit à la fermeture.
     */
    onApparence(() => {
      this.toutesVignettesSales()
      this.refreshVignettes()
    })

    // ——— raccourcis clavier outils ———
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      // Le prédicat PARTAGÉ (src/champs.ts, V9) : un curseur de la sidebar
      // focalisé ne confisque plus `b`/`e`/`p`… — seul un champ de saisie le fait.
      if (dansUnChamp(e)) return
      const kind = KEYS[e.key]
      if (!kind) return
      // Le Studio de brosse est MODAL (UI-2) : il édite la brosse de son
      // ouverture, une touche ne lui en substitue pas une autre sous la main.
      // Même garde que le gestionnaire de `main.ts` (`studioGardeClavier`).
      if (studioGardeClavier()) return
      // Verrou de geste (4.2) : ces touches étaient le dernier point d'entrée à
      // muter l'outil — donc la sélection, via `clearSelection` — sans le
      // porter. Même refus que ⌘Z et la barre de sélection.
      if (!shell.canSwitchTool()) return
      // `s` et `v` mènent au MÊME outil et à DEUX barres (constat n°31) : la
      // lettre choisit la barre, exactement comme les deux boutons de la barre
      // haute — un seul écrivain pour les quatre points d'entrée.
      if (kind === 'lasso') this.choisirBarre(e.key === 'v' ? 'transform' : 'selection', onChange)
      else this.select(kind, onChange)
    })

    /**
     * LA BROSSE ACTIVE REVIENT (TL) — elle retombait sur le Stylo à chaque
     * rechargement. Une brosse d'usine est là tout de suite ; une PERSO n'existe
     * qu'une fois la base lue : le Stylo tient la place quelques millisecondes et
     * `chargerPerso` la rend (`activeAttendue`). Une clef illisible, une brosse
     * disparue ou cachée (Expérimental décoché) : le Stylo, comme avant.
     */
    const voulue = lireLs(LS_BROSSE_ACTIVE)
    this.activeEcrite = voulue
    if (voulue !== null && estPerso(voulue)) this.activeAttendue = voulue
    this.select(voulue !== null && estMoteur(voulue) && !this.tuileCachee(voulue) ? voulue : 'pen', onChange)
    this.installe = true
    // La bibliothèque PERSO arrive quand sa base répond (asynchrone, quelques ms) :
    // la grille d'usine est déjà utilisable.
    void this.chargerPerso()
  }

  /**
   * Grise Annuler/Rétablir quand leur pile est vide (règle UX de Reda : jamais
   * d'action morte sans indication) — et c'est aussi ce qui ARRÊTE la rafale à
   * l'épuisement de l'historique. Poussé par `History.onChange` : événementiel,
   * jamais sondé par frame ; mémoïsé, donc en régime établi (les deux piles
   * non vides) plus une seule écriture DOM.
   */
  /**
   * Reflet du VERROU D'ÉPAISSEUR (tranche 12) — poussé par main.ts, jamais
   * déduit ici : `k` et le QuickMenu le basculent sans passer par le bouton, et
   * un indicateur qui ne connaîtrait que ses propres clics mentirait dès la
   * première touche (le comparatif §1.2 relevait déjà « aucune affordance »).
   *
   * L'état actif est une RÈGLE DE FEUILLE (`#sidebar button.actif`, déjà en
   * place pour les autres boutons de la barre), jamais un `cssText` : c'était
   * exactement le bug 9bis, où un fond écrit à la main battait la règle et où
   * deux boutons d'état OPPOSÉ rendaient la même couleur.
   */
  setThicknessLock(on: boolean): void {
    if (on === this.lockMemo) return
    this.lockMemo = on
    this.lockBtn.classList.toggle('actif', on)
    this.lockBtn.setAttribute('aria-pressed', on ? 'true' : 'false')
  }

  /**
   * Reflet du MODE LIGNE (A8b) — le motif du verrou juste au-dessus, ligne pour
   * ligne, et pour ses raisons : POUSSÉ par main.ts, jamais déduit ici (`a` et
   * Échap le basculent sans passer par le bouton, et un indicateur qui ne
   * connaîtrait que ses propres clics mentirait dès la première touche), et
   * l'état actif passe par la RÈGLE DE FEUILLE (`#sidebar button.actif`),
   * jamais par un `cssText` — c'était exactement le bug 9bis, où un fond écrit
   * à la main battait la règle.
   */
  setModeLigne(on: boolean): void {
    this.ligneVoulue = on
    this.refletsHorsOutil()
  }

  /**
   * LES TROIS BASCULES DE LA BARRE SUIVENT L'OUTIL (T7 pour le mode ligne, T9
   * pour ses deux voisines — arbitrages 2.2.3 puis 2.2.1 de Reda).
   *
   * LE MOTEUR ÉTAIT DÉJÀ JUSTE, et c'est ce que la reproduction a montré avant
   * d'écrire une ligne : mode allumé, un lasso sélectionne normalement et
   * n'ajoute AUCUN trait (Δ = 0, banc cas a2). `ligneArmee` ne peut pas s'armer
   * sous la sélection — la branche `estOutilSelection` du `pointerdown` sort par
   * `return` bien avant le latch — ni sous la gomme (`!liveIsErase`). C'est
   * l'INDICATEUR qui mentait : bouton allumé, infobulle et toast promettant
   * « chaque trait est une droite » pendant qu'on lasse. L'état APPLIQUÉ et
   * l'état VISIBLE sont deux faits distincts (leçon n°83), et c'est le second
   * que la règle UX de Reda gouverne.
   *
   * ⚠️ LES TROIS, ET PAS LE SEUL MODE LIGNE (T9). Le verrou d'épaisseur et
   * l'accroche des traits sont exclus par le MÊME test, à la même ligne du
   * posé : `liveIsErase ? false : thicknessLock` et `accrocheTraits &&
   * !liveIsErase` (main.ts) — et aucun des trois n'a de latch à atteindre sous
   * un outil de sélection, qui ne pose pas d'encre. Trois réglages voisins
   * exclus pour la même raison ne peuvent pas avoir trois apparences : c'était
   * le constat 2.2.1 de Reda (« c'est T6 qui est l'exception »).
   *
   * ⚠️ LE MODÈLE N'EST PAS ÉTEINT, et c'est tout le point : `ligneVoulue`
   * traverse le passage par la sélection, donc revenir à la brosse rend le mode
   * tel qu'on l'avait laissé. L'éteindre puis le rallumer serait un état qui se
   * défait et se refait tout seul — la classe de bug de la leçon n°49, à
   * l'envers, et une source de plus pour un état qui n'en a qu'une (main.ts).
   *
   * ATTÉNUÉ ET ALLUMÉ, PLUTÔT QUE GRISÉ ET ÉTEINT (T9, arbitrage 2.2.1 tranché
   * en « atténuer »). T7 posait `disabled` et retirait `actif` : le bouton
   * partait à 0,32 ET perdait sa pastille, donc il ne disait plus « armé pour
   * la prochaine brosse » — deux informations perdues pour une. Il porte
   * désormais `hors-outil` (0,45, une règle unique pour toute l'interface) et
   * GARDE sa pastille : allumé + en retrait = « je suis armé, mais pas ici ».
   * Il reste cliquable, et c'est une SORTIE au sens de la règle UX de Reda —
   * `demanderModeLigne` refuse EN LE DISANT (« Le mode ligne agit sur les
   * brosses »), là où un bouton `disabled` restait muet sous le doigt.
   *
   * Appelée par `setModeLigne` (une touche, un bouton) et par `select` (un
   * changement d'outil) : jamais par frame, et chaque écriture DOM est mémoïsée.
   */
  private refletsHorsOutil(): void {
    // `isBrush()` = ni gomme, ni sélection/transformation, ni ciseaux, ni lame :
    // exactement l'ensemble des outils qui atteignent le latch de `ligneArmee`.
    const utile = this.isBrush()
    if (utile !== this.ligneUtileMemo) {
      this.ligneUtileMemo = utile
      for (const b of [this.ligneBtn, this.lockBtn, this.accrocheBtn]) {
        b.classList.toggle('hors-outil', !utile)
      }
    }
    // Le mode ligne, lui, a un indicateur PROPRE à tenir à jour : il suit le
    // modèle seul (T9), le retrait ci-dessus portant toute la nuance d'outil.
    const on = this.ligneVoulue
    if (on === this.ligneMemo) return
    this.ligneMemo = on
    this.ligneBtn.classList.toggle('actif', on)
    this.ligneBtn.setAttribute('aria-pressed', on ? 'true' : 'false')
  }

  setHistoryState(canUndo: boolean, canRedo: boolean): void {
    if (canUndo !== this.canUndoMemo) {
      this.canUndoMemo = canUndo
      this.undoBtn.disabled = !canUndo
    }
    if (canRedo !== this.canRedoMemo) {
      this.canRedoMemo = canRedo
      this.redoBtn.disabled = !canRedo
    }
  }

  /**
   * `[` / `]` — TAILLE par paliers (handbook Procreate : `[`/`]` = ±5 %,
   * ⌘ = ±1 %, ⇧ = ±10 %). Le pourcentage porte sur la COURSE du curseur
   * (max − min) de l'outil courant et non sur la valeur : le curseur de taille
   * de Procreate est gradué de 0 à 100 %, c'est cette course-là que les paliers
   * découpent. Chaque outil garde donc ses propres bornes (la gomme a les
   * siennes depuis la 4.1).
   *
   * Le pas fait AU MOINS un cran de curseur : sur une brosse à gros crans
   * (technique, `step` 2 sur une course de 24), 1 % vaut 0,24 et la touche
   * serait morte — une commande qui ne fait rien est pire qu'absente.
   *
   * Écrit par les MÊMES chemins que le curseur de la sidebar (modèle puis
   * `refreshControls`, qui recopie le modèle dans le DOM) : un seul état.
   * Renvoie le libellé de la nouvelle valeur (message transitoire à afficher),
   * ou `null` si l'outil courant n'a pas de taille réglable (lasso).
   */
  sizeStep(dir: 1 | -1, pct: number): string | null {
    if (estOutilSelection(this.tool)) return null
    // Bornes lues sur le MODÈLE (`BRUSHES` / `ERASER_DEF`) et non sur le
    // curseur : le curseur n'en est qu'un reflet, recopié par `refreshControls`.
    // Mesuré au banc — un chemin qui changerait `tool` sans repasser par
    // `select` laisserait les bornes de l'outil PRÉCÉDENT sur le curseur et le
    // palier serait calculé sur la mauvaise course (5 % de la gomme appliqués
    // au pinceau : +3 au lieu de +1,5). Interroger la structure, jamais son
    // reflet partiel (même règle que `setStrokeGeometry` dans main.ts).
    const d = this.tool === 'eraser' ? ERASER_DEF : this.defDe(this.tool)
    const min = d.min
    const max = d.max
    const step = d.step
    const cur = this.tool === 'eraser' ? this.eraserSettings.size : this.reglagesDe(this.tool).size
    const pas = Math.max(step, Math.round(((max - min) * pct) / step) * step)
    const v = surGrille(cur + dir * pas, min, max, step)
    // ⚠️ PAR LA PORTE, comme les cinq curseurs (B3) : les paliers CLAVIER
    // étaient la SIXIÈME porte d'écriture, et la seule qui restait à écrire en
    // direct. Mesuré avant ce correctif : six frappes de `]` sur le Fusain
    // posaient 38 et rechargeaient à 20 — le réglage se voyait, se dessinait, et
    // ne survivait pas. `v` est déjà sur la grille ; `setFacet` n'ajoute que le
    // drapeau d'écriture et `refreshControls`.
    this.setFacet('size', v)
    // L'aperçu se montre ~600 ms (TS, le palier de Procreate) ; si un doigt tient
    // déjà le curseur, sa carte suit la valeur, comme sur un `input`.
    this.flashBubble(this.sideSize)
    // Pas de `this.changed()` ici : `setFacet` vient de le faire (cf. l'invariant
    // « une porte, UNE notification » au câblage des curseurs).
    return libelleTaille(v)
  }

  /**
   * ⇧⌘`[` / ⇧⌘`]` — OPACITÉ par paliers, même mécanique que `sizeStep`.
   *
   * Procreate n'a pas de raccourci d'opacité (ses trois combinaisons de
   * crochets sont prises par les paliers de TAILLE) : cette combinaison-ci est
   * un ajout, choisi libre dans sa table et repérable au clavier français comme
   * au clavier US (les crochets s'y reconnaissent à la POSITION de la touche).
   * `null` quand l'opacité n'est pas réglable : gomme (opacité de gomme =
   * vague 4.4, son curseur est grisé) et lasso.
   */
  opacityStep(dir: 1 | -1, pct: number): string | null {
    if (!this.isBrush()) return null
    // Bornes lues sur le MODÈLE, comme `sizeStep` : c'est le même piège, à
    // vingt lignes d'écart (la première version lisait `sideOpacity.min/max/step`).
    const { min, max, step } = OPACITE_DEF
    const kind = this.tool as IdBrosse
    const pas = Math.max(step, Math.round(((max - min) * pct) / step) * step)
    const v = surGrille(this.reglagesDe(kind).opacity + dir * pas, min, max, step)
    this.setFacet('opacity', v) // par la porte, cf. `sizeStep`
    this.flashBubble(this.sideOpacity) // cf. `sizeStep`
    // Pas de `this.changed()` : cf. `sizeStep`.
    return libelleOpacite(v)
  }

  /**
   * Place la carte en face du pouce du curseur glissé : X à côté de la sidebar
   * (lu à l'allumage), Y centré sur le pouce, déduit de la fraction min→max. Les
   * curseurs sont VERTICAUX (`writing-mode: vertical-lr` + `direction: rtl`) : le
   * maximum est en HAUT, donc la fraction se compte depuis le BAS du rail. Tous
   * les nombres sont en px écran, comme le `position: fixed` de la carte (leçon
   * n°50 : même unité, même référentiel des deux côtés du signe =).
   *
   * Le pouce ne parcourt pas toute la hauteur : son CENTRE va de
   * `bas − pouce/2` à `haut + pouce/2`. Sans cette rentrée, la pastille tirait
   * de 7-8 px aux deux extrêmes. La carte reste dans la fenêtre (`yMax`) : sur
   * un écran bas, mieux vaut un aperçu décentré qu'un aperçu coupé.
   *
   * Appelée à chaque `input` d'un curseur tenu : une écriture de `top`, et le
   * pied et l'empreinte seulement sur un VRAI changement de valeur (`vu`).
   * L'empreinte change d'échelle par `transform`, jamais par sa taille de boîte.
   */
  private placeBubble(input: HTMLInputElement): void {
    const p = this.pastilles.get(input)
    if (p === undefined || p.rect === null) return
    const r = p.rect
    const min = Number(input.min)
    const max = Number(input.max)
    const v = Number(input.value)
    const frac = max > min ? (v - min) / (max - min) : 0
    const course = Math.max(0, r.height - POUCE_PX)
    const centre = r.bottom - POUCE_PX / 2 - frac * course
    p.el.style.top = `${Math.min(Math.max(centre - APERCU_PX / 2, APERCU_JEU_PX), p.yMax)}px`
    if (v === p.vu) return
    p.vu = v
    if (input === this.sideOpacity) {
      p.valeur.textContent = libelleOpacite(v)
      p.empreinte.style.opacity = String(v)
    } else {
      p.valeur.textContent = libelleTaille(v)
      p.empreinte.style.transform = echelleEmpreinte(this.diametreEmpreinte(v))
    }
  }

  /**
   * Le diamètre ÉCRAN de l'empreinte pour la taille `v` de l'outil courant, en
   * px écran. La taille d'une brosse est en px de DESSIN, et un px de dessin
   * vaut un px écran au zoom où l'on dessine — le zoom courant, verrou
   * d'épaisseur ou non (le verrou décide de ce que devient le trait APRÈS, quand
   * on zoome). Brosse et gomme Pixel : diamètre `v` (le rayon du tessellateur
   * est `size/2` à mi-pression, `tessellate.ts`). Gomme en Trait entier : `2·v`,
   * sa zone de touche est un disque de RAYON `v` (`eraseAt` dans main.ts).
   */
  private diametreEmpreinte(v: number): number {
    return this.tool === 'eraser' && this.eraserMode === 'stroke' ? 2 * v : v
  }

  /**
   * Peint l'empreinte de l'outil COURANT dans une carte — papier (damier si le
   * fond est masqué), couleur, embout, opacité et taille —, sans lire aucun
   * rectangle. Appelée à l'allumage, et quand l'outil change sous une carte
   * allumée (`suivreOutil`, `flashBubble`) : sinon la carte montrerait la brosse
   * d'avant jusqu'au posé suivant.
   */
  private peindreEmpreinte(p: Apercu): void {
    const gomme = this.tool === 'eraser'
    const e = p.empreinte.style
    p.outil = this.tool
    p.mode = this.eraserMode
    p.el.classList.toggle('gomme', gomme)
    const fond = this.papierCourant()
    p.papier.classList.toggle('damier', fond === null)
    p.papier.style.background = fond ?? ''
    if (gomme) {
      // Neutre (la feuille de style pose le gris) : la gomme ne peint pas. Son
      // embout — celui de la forme qu'elle emprunte, s'il y en a une (bloc 7) —
      // ne vaut qu'en Pixel ; en Trait entier la touche est un disque.
      e.background = ''
      e.opacity = ''
      e.borderRadius = this.eraserMode === 'pixel' && this.tipGomme() === 'flat' ? '0' : ''
      e.transform = echelleEmpreinte(this.diametreEmpreinte(this.eraserSettings.size))
    } else {
      const kind = this.tool as IdBrosse
      const s = this.reglagesDe(kind)
      const c = this.couleurCourante()
      // Un trait DOUX (D1) : le bord s'estompe à partir de sa dureté.
      e.background = this.defDe(kind).couverture !== undefined
        ? `radial-gradient(closest-side, ${c} ${Math.round(s.durete * 100)}%, transparent)`
        : c
      e.opacity = String(s.opacity)
      // L'embout PLAT (marqueur, surligneur) : un carré, l'embout rond un disque.
      e.borderRadius = s.tip === 'flat' ? '0' : ''
      e.transform = echelleEmpreinte(s.size)
    }
    p.vu = NaN
  }

  /**
   * Une carte ALLUMÉE dont l'outil (ou le mode de gomme) a changé se repeint —
   * `]` puis `e` dans la tenue clavier, un second doigt qui change d'outil.
   * Appelée par `refreshControls`, donc à chaque `input` d'un curseur tenu : un
   * accès à la table et deux comparaisons quand rien n'a changé, aucune écriture.
   */
  private suivreOutil(input: HTMLInputElement): void {
    const p = this.pastilles.get(input)
    if (p === undefined || p.rect === null || (p.outil === this.tool && p.mode === this.eraserMode)) return
    this.peindreEmpreinte(p)
    this.placeBubble(input)
  }

  /**
   * Allume une carte : lit les rectangles (curseur, barre), pose le côté de la
   * barre où elle s'ouvre (à droite ; à gauche quand l'interface gaucher a rangé
   * la barre à droite), puis peint l'empreinte (`peindreEmpreinte`). Rend
   * `false` quand le curseur n'est pas à l'écran (plein écran : la barre est
   * masquée) — l'appelant garde alors son autre indicateur.
   */
  private allumerApercu(input: HTMLInputElement, p: Apercu): boolean {
    const r = input.getBoundingClientRect()
    if (r.height === 0) return false
    const b = this.sidebarEl.getBoundingClientRect()
    p.rect = r
    p.x = b.left + b.width / 2 <= innerWidth / 2 ? b.right + APERCU_JEU_PX : b.left - APERCU_JEU_PX - APERCU_PX
    p.yMax = innerHeight - APERCU_JEU_PX - APERCU_PX
    this.peindreEmpreinte(p)
    if (p.fondu !== null) {
      clearTimeout(p.fondu)
      p.fondu = null
    }
    p.el.classList.remove('sortie')
    p.el.style.left = `${p.x}px`
    p.el.style.display = 'block'
    p.vu = NaN
    this.placeBubble(input)
    return true
  }

  /** Allume la carte d'un curseur pour LE pointeur qui la demande. Un second
   * doigt sur le même curseur ne prend pas la main (le premier reste maître) ;
   * un posé pendant l'aperçu d'un palier clavier le prend à son compte. */
  private showBubble(input: HTMLInputElement, ev: PointerEvent): void {
    const p = this.pastilles.get(input)
    if (p === undefined || input.disabled || p.owner !== -1) return
    if (p.clavier !== null) {
      clearTimeout(p.clavier)
      p.clavier = null
    }
    if (this.allumerApercu(input, p)) p.owner = ev.pointerId
  }

  /**
   * L'aperçu d'un PALIER CLAVIER (`[`/`]`, TS) : la carte s'allume ~600 ms puis
   * s'efface seule ; chaque frappe relance la tenue. Si un doigt tient déjà le
   * curseur, sa carte suit simplement la valeur.
   */
  private flashBubble(input: HTMLInputElement): void {
    const p = this.pastilles.get(input)
    if (p === undefined) return
    if (p.owner !== -1) {
      this.placeBubble(input)
      return
    }
    if (input.disabled) return
    if (p.clavier !== null) {
      clearTimeout(p.clavier)
      // L'outil a pu changer pendant la tenue (`]`, `e`, `]`) : on repeint.
      this.peindreEmpreinte(p)
      this.placeBubble(input)
    } else if (!this.allumerApercu(input, p)) return
    p.clavier = setTimeout(() => {
      p.clavier = null
      this.hideBubble(input)
    }, APERCU_CLAVIER_MS)
  }

  /** La carte de ce curseur est-elle allumée ? Lu par le palier clavier de
   * main.ts : allumée, elle DIT la valeur ; éteinte (plein écran), le toast la dit. */
  apercuAllume(opacite: boolean): boolean {
    return this.pastilles.get(opacite ? this.sideOpacity : this.sideSize)?.rect != null
  }

  /** Éteint la carte d'un curseur. Avec un événement : seul SON pointeur
   * propriétaire peut l'éteindre. Sans événement : extinction forcée (le
   * curseur vient d'être grisé, la fenêtre a perdu le focus, la tenue d'un
   * palier clavier est échue — un état sans sortie est interdit). Un court
   * fondu, puis la carte quitte le rendu. */
  private hideBubble(input: HTMLInputElement, ev?: PointerEvent): void {
    const p = this.pastilles.get(input)
    if (p === undefined) return
    // Déjà éteinte : no-op EXPLICITE. `refreshControls` appelle cette fonction
    // à chaque `input` sous la gomme (~120/s en glissement) — sans cette
    // garde, on écrirait dans le DOM à chaque événement pour rien.
    if (p.owner === -1 && p.rect === null) return
    if (ev !== undefined && ev.pointerId !== p.owner) return
    p.owner = -1
    p.rect = null
    if (p.clavier !== null) {
      clearTimeout(p.clavier)
      p.clavier = null
    }
    p.el.classList.add('sortie')
    p.fondu = setTimeout(() => {
      p.fondu = null
      p.el.style.display = 'none'
    }, APERCU_FONDU_MS)
  }

  /**
   * ——— API du Brush Studio (vague 4, tranche 3) ———
   *
   * Le Studio ne stocke RIEN : il lit ici et il écrit ici. Un second jeu de
   * valeurs à côté de `settings`/`eraserSettings` reproduirait exactement la
   * faute que `sizeStep` avait commise sur les bornes — deux vérités qui
   * divergent dès qu'un troisième chemin (raccourci, changement d'outil,
   * chargement) touche l'une sans l'autre.
   *
   * `facets()` renvoie un objet RÉUTILISÉ : il est appelé à chaque `input` d'un
   * curseur (jusqu'à ~120/s en glissement) et n'a aucune raison d'allouer. Ne
   * pas en conserver la référence au-delà de la lecture.
   */
  private readonly facetes: ToolFacets = {
    nom: '',
    size: { min: 0, max: 1, step: 1, value: 0, actif: false },
    opacity: { min: 0, max: 1, step: 1, value: 0, actif: false },
    streamline: { min: 0, max: 1, step: 1, value: 0, actif: false },
    pressure: { value: false, actif: false },
    taperStart: 0,
    taperEnd: 0,
    taperMul: { min: 0, max: 1, step: 1, debut: 0, fin: 0, actif: false },
    pointe: { min: 0, max: 1, step: 1, value: 0, actif: false },
    grain: { min: 0, max: 1, step: 0.05, value: 0, actif: false, raison: '', raisonCourte: '' },
    durete: { min: 0, max: 1, step: 0.05, value: 1, actif: false },
    opacite: {
      pression: { min: 0, max: 1, step: 0.05, value: 0, actif: false },
      vitesse: { min: -1, max: 1, step: 0.05, value: 0, actif: false },
      fonduDebut: { min: 0, max: 3, step: 0.1, value: 0, actif: false },
      fonduFin: { min: 0, max: 3, step: 0.1, value: 0, actif: false },
      attenuation: { min: 0, max: 1, step: 0.05, value: 0, actif: false },
      fonduDebutPx: 0,
      fonduFinPx: 0,
      attenuationPx: 0,
    },
    taperLie: false,
    tip: 'round',
    tipActif: false,
    eraserMode: null,
    formeEmpruntee: '',
    boutArrondi: false,
  }

  facets(): ToolFacets {
    const f = this.facetes
    const kind = this.tool
    f.nom = this.nomDe(kind)
    // Bornes lues sur le MODÈLE (`BRUSHES`/`ERASER_DEF`/`OPACITE_DEF`/
    // `LISSAGE_DEF`), jamais sur un curseur : un curseur n'en est qu'un reflet,
    // et l'interroger a réellement produit un palier calculé sur la course d'un
    // AUTRE outil (cf. `sizeStep`).
    const d = kind === 'eraser' ? ERASER_DEF : estOutilSelection(kind) ? null : this.defDe(kind)
    const s = kind === 'eraser' ? this.eraserSettings : estOutilSelection(kind) ? null : this.reglagesDe(kind)
    f.size.actif = d !== null && s !== null
    if (d !== null && s !== null) {
      f.size.min = d.min
      f.size.max = d.max
      f.size.step = d.step
      f.size.value = s.size
    }
    f.opacity.min = OPACITE_DEF.min
    f.opacity.max = OPACITE_DEF.max
    f.opacity.step = OPACITE_DEF.step
    // opacité de gomme = tranche 4.8 (comme le curseur grisé de la sidebar)
    f.opacity.actif = this.isBrush()
    f.opacity.value = this.isBrush() ? this.reglagesDe(kind as IdBrosse).opacity : 1
    f.streamline.min = LISSAGE_DEF.min
    f.streamline.max = LISSAGE_DEF.max
    f.streamline.step = LISSAGE_DEF.step
    f.streamline.actif = s !== null
    f.streamline.value = s !== null ? s.streamline : 0
    f.pressure.actif = s !== null
    f.pressure.value = s !== null ? s.pressure : false
    // Fuseaux et embout : constantes de la brosse (réglables → tranches 4.7 et
    // au-delà). Mêmes formules qu'au `brushParams` qui les sert au moteur —
    // le Studio en AFFICHE la valeur réelle, il ne la recalcule pas autrement.
    // Sous la gomme, celles de la carte Gomme (`formePropre`) : c'est ce que le
    // Studio de la gomme règle, même quand elle emprunte une forme (bloc 7).
    const p = this.brushParams(this.tool, true)
    f.taperStart = p.taperStart
    f.taperEnd = p.taperEnd
    f.taperMul.min = TAPER_DEF.min
    f.taperMul.max = TAPER_DEF.max
    f.taperMul.step = TAPER_DEF.step
    f.taperMul.actif = s !== null
    f.taperMul.debut = s !== null ? s.taperStart : 0
    f.taperMul.fin = s !== null ? s.taperEnd : 0
    f.pointe.min = POINTE_DEF.min
    f.pointe.max = POINTE_DEF.max
    f.pointe.step = POINTE_DEF.step
    f.pointe.actif = s !== null
    f.pointe.value = s !== null ? s.taperTip : 0
    f.grain.min = GRAIN_DEF.min
    f.grain.max = GRAIN_DEF.max
    f.grain.step = GRAIN_DEF.step
    f.grain.value = s !== null ? s.grain : 0
    // Le trait DOUX (D1) : ni grain (D5) ni embout (sa couverture est ronde par
    // construction) — les deux refus se DISENT, comme celui du translucide.
    const doux = d !== null && 'couverture' in d && d.couverture !== undefined
    // Le grain est réservé à l'encre OPAQUE, et le refus se DIT.
    f.grain.actif = s !== null && kind !== 'eraser' && s.opacity >= 1 && !doux
    f.grain.raison =
      s === null || kind === 'eraser'
        ? ''
        : doux
          ? 'Pas encore de grain sur un trait doux : il viendra en modulant sa COUVERTURE (le dessous se verra à travers).'
          : s.opacity >= 1
            ? ''
            : 'Le grain ne s’applique qu’à l’encre OPAQUE — remonte l’opacité de la brosse à 100 %.'
    f.grain.raisonCourte =
      s === null || kind === 'eraser'
        ? ''
        : doux
          ? 'Pas encore de grain sur un trait doux'
          : s.opacity >= 1
            ? ''
            : 'Encre opaque seulement — remonte l’opacité à 100 %'
    f.durete.min = DURETE_DEF.min
    f.durete.max = DURETE_DEF.max
    f.durete.step = DURETE_DEF.step
    f.durete.actif = s !== null && doux
    f.durete.value = s !== null ? s.durete : 1
    // OPACITÉ (D2) : bornes du MODÈLE, et les longueurs servies au moteur par
    // `brushParams` — le Studio en affiche la valeur réelle, il ne la recalcule pas.
    const fo = f.opacite
    const edOpa = s !== null && doux
    poserFacette(fo.pression, OPA_PRESSION_DEF, s !== null ? s.opaPression : 0, edOpa)
    poserFacette(fo.vitesse, OPA_VITESSE_DEF, s !== null ? s.opaVitesse : 0, edOpa)
    poserFacette(fo.fonduDebut, TAPER_DEF, s !== null ? s.fonduDebut : 0, edOpa)
    poserFacette(fo.fonduFin, TAPER_DEF, s !== null ? s.fonduFin : 0, edOpa)
    poserFacette(fo.attenuation, ATTENUATION_DEF, s !== null ? s.attenuation : 0, edOpa)
    const op = p.geo.couverture?.opacite
    fo.fonduDebutPx = op?.fonduDebut ?? 0
    fo.fonduFinPx = op?.fonduFin ?? 0
    fo.attenuationPx = op?.attenuation ?? 0
    f.taperLie = s !== null ? s.taperLie : false
    f.tipActif = s !== null && !doux
    f.tip = p.tip
    f.eraserMode = kind === 'eraser' ? this.eraserMode : null
    const emprunt = kind === 'eraser' ? this.formeGomme() : null
    f.formeEmpruntee = emprunt === null ? '' : this.nomDe(emprunt)
    f.boutArrondi = kind === 'eraser' && this.boutArrondi()
    return f
  }

  /** Écrit un réglage depuis le Studio, par le MÊME couple que les curseurs de
   * la sidebar : modèle → `refreshControls` (tous les reflets) → moteur. */
  setFacet(k: 'size' | 'opacity' | 'streamline', v: number): void {
    if (k === 'opacity') {
      if (!this.isBrush()) return
      this.reglagesDe(this.tool as IdBrosse).opacity = v
    } else {
      const s = this.reglagesCourants()
      if (s === null) return
      s[k] = v
    }
    /**
     * ⚠️ B3 : LE DRAPEAU D'ÉCRITURE SE LÈVE ICI AUSSI. Il ne se levait qu'à
     * l'effilage, parce que l'effilage était la seule chose persistée ; depuis
     * que `saveReglages` écrit aussi taille, opacité et lissage, ne pas le lever
     * ici revenait à ne persister que ce qu'on persistait déjà — mesuré au banc :
     * Fusain posé à 37, relu à 20 (son usine), le cas rouge.
     */
    this.taperSale = true
    this.refreshControls()
    this.changed()
  }

  /**
   * EFFILAGE (4.7) — écrit une longueur de fuseau, la pointe, ou le lien.
   * Même couple que `setFacet` : modèle → `refreshControls` → moteur.
   *
   * Ces valeurs sont FIGÉES DANS LE TRAIT au posé (`makeBrush` les recopie dans
   * `rec.brush`, que les DEUX constructeurs d'options de tessellation relisent
   * — cf. leçon n°66). Régler le curseur ne touche donc jamais un trait déjà
   * là, pas même à la recuisson de LOD : c'est mesuré au banc, pas déduit.
   */
  setTaper(k: 'debut' | 'fin' | 'pointe' | 'lie', v: number | boolean): void {
    const s = this.reglagesCourants()
    if (s === null) return
    if (k === 'lie') {
      s.taperLie = v === true
      // Au moment où on LIE, la fin s'aligne sur le début — sinon le lien
      // n'aurait aucun effet visible tant qu'on ne touche pas un curseur.
      if (s.taperLie) s.taperEnd = s.taperStart
    } else if (k === 'pointe') {
      s.taperTip = Math.min(POINTE_DEF.max, Math.max(POINTE_DEF.min, Number(v)))
    } else {
      const b = Math.min(TAPER_DEF.max, Math.max(TAPER_DEF.min, Number(v)))
      if (k === 'debut') s.taperStart = b
      else s.taperEnd = b
      if (s.taperLie) {
        s.taperStart = b
        s.taperEnd = b
      }
    }
    this.taperSale = true
    this.refreshControls()
    this.changed()
  }

  /**
   * GRAIN (8.9) — même couple que `setTaper` : modèle → `refreshControls` →
   * moteur, et la valeur est FIGÉE DANS LE TRAIT au posé. Régler le curseur ne
   * touche donc aucun trait déjà là, recuisson de LOD comprise.
   *
   * La gomme est exclue ici comme partout : sa géométrie sculpte la profondeur.
   * Le refus TRANSLUCIDE, lui, n'est pas posé dans ce setter mais dans
   * `brushParams` — un seul point, celui que TOUS les chemins traversent.
   */
  setGrain(v: number): void {
    if (this.tool === 'eraser' || !this.isBrush()) return
    const s = this.reglagesDe(this.tool as IdBrosse)
    s.grain = Math.min(GRAIN_DEF.max, Math.max(GRAIN_DEF.min, Number(v)))
    this.taperSale = true
    this.refreshControls()
    this.changed()
  }

  /**
   * DURETÉ (D1) — même couple que `setGrain` : modèle → `refreshControls` →
   * moteur, marque d'écriture différée, valeur FIGÉE DANS LE TRAIT au posé
   * (`brushParams` la pose dans `BrushOptions.couverture`). Refusée hors d'une
   * brosse à couverture : un ruban n'a pas de bord doux.
   */
  setDurete(v: number): void {
    if (!this.isBrush()) return
    const kind = this.tool as IdBrosse
    if (this.defDe(kind).couverture === undefined) return
    const s = this.reglagesDe(kind)
    s.durete = surGrille(Number(v), DURETE_DEF.min, DURETE_DEF.max, DURETE_DEF.step)
    this.taperSale = true
    this.refreshControls()
    this.changed()
  }

  /**
   * OPACITÉ (D2) — même couple que `setDurete`, et refusée comme elle hors d'une
   * brosse à couverture (un ruban est à opacité unique). Valeur ramenée sur la
   * grille de SON curseur ; figée dans le trait au relâché, jamais rejouée sur
   * un trait posé.
   */
  setOpacite(cle: CleOpacite, v: number): void {
    if (!this.isBrush()) return
    const kind = this.tool as IdBrosse
    if (this.defDe(kind).couverture === undefined) return
    const x = Number(v)
    if (!Number.isFinite(x)) return
    const s = this.reglagesDe(kind)
    if (cle === 'pression') s.opaPression = surGrille(x, OPA_PRESSION_DEF.min, OPA_PRESSION_DEF.max, OPA_PRESSION_DEF.step)
    else if (cle === 'vitesse') s.opaVitesse = surGrille(x, OPA_VITESSE_DEF.min, OPA_VITESSE_DEF.max, OPA_VITESSE_DEF.step)
    else if (cle === 'fonduDebut') s.fonduDebut = surGrille(x, TAPER_DEF.min, TAPER_DEF.max, TAPER_DEF.step)
    else if (cle === 'fonduFin') s.fonduFin = surGrille(x, TAPER_DEF.min, TAPER_DEF.max, TAPER_DEF.step)
    else s.attenuation = surGrille(x, ATTENUATION_DEF.min, ATTENUATION_DEF.max, ATTENUATION_DEF.step)
    this.taperSale = true
    this.refreshControls()
    this.changed()
  }

  /**
   * FORME DU BOUT (4.8) — même couple que les autres réglages de brosse :
   * modèle → `refreshControls` → moteur, et marque d'écriture différée.
   *
   * Le moteur sait faire les deux embouts depuis l'étape 1 (le surligneur est
   * `flat` depuis toujours) ; ce qui manquait, c'était de pouvoir le CHOISIR —
   * et la gomme, qui n'avait qu'un rond en dur, en profite comme les autres.
   */
  setTip(v: 'round' | 'flat'): void {
    const s = this.reglagesCourants()
    if (s === null) return
    s.tip = v
    this.taperSale = true
    this.refreshControls()
    this.changed()
  }

  /**
   * Vide la marque d'écriture de l'effilage. Appelé aux points de REPOS d'un
   * geste par le Studio (`change` d'un curseur, appui d'un bouton,
   * `window.blur`) — même motif que `pressure.ts`, `dynamics.ts` et
   * `stabilize.ts`. Un curseur tiré émet un `input` par pixel : écrire là
   * ferait autant d'accès synchrones au stockage pendant le geste.
   */
  flushTaper(): void {
    // L1 : ce point de repos est aussi celui de la brosse perso courante — elle
    // part sur le disque si elle a changé (Studio, `pagehide`, onglet masqué).
    if (estPerso(this.tool)) this.persisterPerso(this.tool)
    if (!this.taperSale) return
    this.taperSale = false
    this.saveReglages()
  }
  private taperSale = false

  /**
   * UN REPOS QUI NE DÉPEND PAS DU STUDIO (B3). L'écriture différée n'était
   * vidée que par le Studio (`change` d'un curseur, bouton, `blur`) : régler à
   * la sidebar puis fermer l'onglet perdait tout. `pagehide` plutôt que
   * `beforeunload` — c'est celui que les navigateurs mobiles émettent
   * réellement (le motif est celui de `prefs.ts`, repris tel quel).
   */
  private installerRepos(): void {
    window.addEventListener('pagehide', () => this.flushTaper())
    // L1 : un onglet MASQUÉ est un repos pour la brosse PERSO courante — elle
    // s'écrit en asynchrone (IndexedDB), et `pagehide` seul arrive parfois trop
    // tard. Les réglages d'usine (`localStorage`, synchrone) gardent leur repos.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && estPerso(this.tool)) this.persisterPerso(this.tool)
    })
  }

  /**
   * Persistance du RÉGLAGE COMPLET de chaque brosse (B3, cf. `LS_REGLAGES`).
   * L'effilage y est compris : c'est la même écriture, au même repos, et
   * l'ancienne clef n'est plus écrite du tout (elle reste LUE en repli).
   *
   * Le `tip` voyage en booléen `plat` plutôt qu'en chaîne : le stockage ne doit
   * pas pouvoir contenir une forme que le moteur ne connaît pas.
   */
  private saveReglages(): void {
    try {
      const o: Record<string, unknown> = {}
      const mets = (k: string, s: BrushSettings): void => {
        o[k] = {
          taille: s.size, opacite: s.opacity, pression: s.pressure, lissage: s.streamline,
          fuseauD: s.taperStart, fuseauF: s.taperEnd, pointe: s.taperTip,
          lie: s.taperLie, plat: s.tip === 'flat', grain: s.grain, durete: s.durete,
          opaPression: s.opaPression, opaVitesse: s.opaVitesse, fonduD: s.fonduDebut, fonduF: s.fonduFin,
          attenuation: s.attenuation,
        }
      }
      for (const k of CLES_BROSSE) mets(k, this.settings[k])
      mets('eraser', this.eraserSettings)
      localStorage.setItem(LS_REGLAGES, JSON.stringify({ v: 1, outils: o }))
    } catch {
      // navigation privée, quota : le réglage vit le temps de la session
    }
  }

  /**
   * Relecture DÉFENSIVE du réglage complet — chaque nombre est ramené dans les
   * bornes de SA brosse (`BRUSHES[k]`, `ERASER_DEF`, `OPACITE_DEF`…), jamais
   * accepté tel quel : un stockage écrit par une version future, ou trafiqué,
   * ne doit pas pouvoir poser une taille hors course ni une opacité négative.
   * Ce qui n'est pas lisible est IGNORÉ, la brosse gardant son usine.
   *
   * Rend `false` quand il n'y a rien à lire : l'appelant retombe alors sur
   * l'ancienne clef d'effilage.
   */
  private loadReglages(): boolean {
    try {
      const brut = localStorage.getItem(LS_REGLAGES)
      if (brut === null) return false
      const o = JSON.parse(brut) as { outils?: Record<string, Record<string, unknown>> }
      if (o.outils === undefined || o.outils === null) return false
      /** Borne ET QUANTIFIE sur la grille du curseur — sa jumelle `relirePreset`
       * le fait déjà, et son commentaire nomme le piège : une valeur relue hors
       * grille donne DEUX vérités pour un réglage (celle du modèle et celle
       * qu'affiche le curseur, qui s'arrondit). */
      const nb = (v: unknown, d: { min: number; max: number; step: number }, def: number): number => {
        const x = Number(v)
        return Number.isFinite(x) ? surGrille(x, d.min, d.max, d.step) : def
      }
      const pose = (k: string, s: BrushSettings, d: { min: number; max: number; step: number }): void => {
        const r = o.outils![k]
        if (r === undefined || r === null || typeof r !== 'object') return
        s.size = nb(r.taille, d, s.size)
        s.opacity = nb(r.opacite, OPACITE_DEF, s.opacity)
        s.streamline = nb(r.lissage, LISSAGE_DEF, s.streamline)
        s.taperStart = nb(r.fuseauD, TAPER_DEF, s.taperStart)
        s.taperEnd = nb(r.fuseauF, TAPER_DEF, s.taperEnd)
        s.taperTip = nb(r.pointe, POINTE_DEF, s.taperTip)
        s.grain = nb(r.grain, GRAIN_DEF, s.grain)
        // Absente des réglages d'avant D1 : la brosse garde son usine.
        s.durete = nb(r.durete, DURETE_DEF, s.durete)
        // L'opacité (D2), absente d'avant la tranche : l'usine, c'est-à-dire le neutre.
        s.opaPression = nb(r.opaPression, OPA_PRESSION_DEF, s.opaPression)
        s.opaVitesse = nb(r.opaVitesse, OPA_VITESSE_DEF, s.opaVitesse)
        s.fonduDebut = nb(r.fonduD, TAPER_DEF, s.fonduDebut)
        s.fonduFin = nb(r.fonduF, TAPER_DEF, s.fonduFin)
        s.attenuation = nb(r.attenuation, ATTENUATION_DEF, s.attenuation)
        if (typeof r.pression === 'boolean') s.pressure = r.pression
        if (typeof r.lie === 'boolean') s.taperLie = r.lie
        if (typeof r.plat === 'boolean') s.tip = r.plat ? 'flat' : 'round'
        // L'INVARIANT du lien se rétablit au chargement, comme dans `loadTaper`.
        if (s.taperLie) s.taperEnd = s.taperStart
      }
      for (const k of CLES_BROSSE) pose(k, this.settings[k], BRUSHES[k])
      pose('eraser', this.eraserSettings, ERASER_DEF)
      return true
    } catch {
      return false
    }
  }

  /** Relecture DÉFENSIVE : tout ce qui n'est pas un quadruplet du domaine est
   * IGNORÉ, la brosse gardant son défaut historique. Un stockage corrompu ne
   * doit pas déformer les traits sans que rien ne l'explique (même règle qu'en
   * 4.4/4.5/4.6). */
  private loadTaper(): void {
    try {
      const brut = localStorage.getItem(LS_TAPER)
      if (brut === null) return
      const o = JSON.parse(brut) as { outils?: Record<string, unknown> }
      if (o.outils === undefined || o.outils === null) return
      const pose = (k: string, s: BrushSettings): void => {
        const t = o.outils![k]
        // 4 valeurs = format de la 4.7 (sans la forme) ; 5 = celui de la 4.8.
        // On accepte les deux : un réglage écrit hier ne doit pas être jeté.
        if (!Array.isArray(t) || (t.length !== 4 && t.length !== 5)) return
        const v = t.map(Number)
        if (v.some((x) => !Number.isFinite(x))) return
        if (v[0]! < TAPER_DEF.min || v[0]! > TAPER_DEF.max) return
        if (v[1]! < TAPER_DEF.min || v[1]! > TAPER_DEF.max) return
        if (v[2]! < POINTE_DEF.min || v[2]! > POINTE_DEF.max) return
        s.taperStart = v[0]!
        s.taperEnd = v[1]!
        s.taperTip = v[2]!
        s.taperLie = v[3] === 1
        // L'INVARIANT du lien se rétablit au chargement : un stockage où les
        // deux longueurs diffèrent alors que le lien est actif est incohérent
        // (édité à la main, ou écrit par une version antérieure). On tranche
        // dans le sens du lien plutôt que de laisser vivre un état que
        // l'interface ne sait pas représenter.
        if (s.taperLie) s.taperEnd = s.taperStart
        if (t.length === 5) s.tip = v[4] === 1 ? 'flat' : 'round'
      }
      for (const k of CLES_BROSSE) pose(k, this.settings[k])
      pose('eraser', this.eraserSettings)
    } catch {
      // JSON invalide : on garde les défauts
    }
  }

  // ═══════════ MÉMOIRE DE BROSSE (tranche 4.9) ═══════════

  /** Réglages de l'outil courant, ou `null` s'il n'en a pas (lasso). Même
   * expression que dans `setTaper`/`setTip`/`togglePressure` — nommée ici parce
   * que la mémoire la demande six fois. */
  private reglagesCourants(): BrushSettings | null {
    if (this.tool === 'eraser') return this.eraserSettings
    return this.isBrush() ? this.reglagesDe(this.tool as IdBrosse) : null
  }

  /** L'outil courant, vu comme une clef de mémoire, ou `null` (lasso). Une brosse
   * PERSO a sa mémoire (L1), rangée avec sa définition et non dans `localStorage`. */
  private clePreset(): ClePreset | IdPerso | null {
    return estOutilSelection(this.tool) ? null : this.tool
  }

  /**
   * Instantané COMPLET des réglages de l'outil courant. Tout est copié : un
   * emplacement qui garderait la référence du `BrushSettings` vivant ou du
   * tableau de nœuds suivrait les éditions suivantes au lieu de les mémoriser.
   */
  private capturer(): Preset | null {
    const s = this.reglagesCourants()
    if (s === null) return null
    return {
      base: { ...s },
      courbe: lireCourbe('brosse').map((n) => [n.x, n.y]),
      dyn: amplitude(),
      stab: [reglage('stab'), reglage('filtre'), reglage('expression')],
      tilt: [tiltAmount(), tiltSeuil()],
      // `cdTous` rend déjà un tableau NEUF dérivé de `CANAUX` : rien à recopier,
      // et rien à réénumérer.
      couleur: cdTous(),
    }
  }

  /**
   * Rappelle un instantané. TOUT passe par les setters de l'interface — un
   * second chemin de mutation aurait sa propre idée des bornes, des reflets et
   * des marques d'écriture, et divergerait au premier réglage ajouté. Coût
   * assumé : une douzaine de `refreshControls` en rafale, sur un TAP (jamais
   * dans un glissement, jamais sur le chemin du trait).
   *
   * ORDRE des fuseaux : le lien est d'abord DÉFAIT, sinon `setTaper('debut')`
   * écrirait aussi la fin et la longueur de fin mémorisée serait perdue ; il
   * est reposé en dernier, ce qui rétablit au passage son invariant (les deux
   * longueurs égales) même sur un stockage incohérent — exactement ce que fait
   * `loadTaper`.
   */
  private appliquer(p: Preset): void {
    const s = this.reglagesCourants()
    if (s === null) return
    this.setFacet('size', p.base.size)
    // Sans effet sur la gomme (`setFacet` refuse l'opacité hors brosse) : son
    // opacité n'est pas réglable, cf. `refreshControls`.
    this.setFacet('opacity', p.base.opacity)
    this.setFacet('streamline', p.base.streamline)
    if (s.pressure !== p.base.pressure) this.togglePressure()
    this.setTaper('lie', false)
    this.setTaper('debut', p.base.taperStart)
    this.setTaper('fin', p.base.taperEnd)
    this.setTaper('pointe', p.base.taperTip)
    if (p.base.taperLie) this.setTaper('lie', true)
    this.setTip(p.base.tip)
    /**
     * GRAIN (8.9) : par le même couple que ses voisins. Il manquait à cette
     * énumération alors que B2 en a fait une décision PAR BROSSE — « Réinitialiser
     * la brosse » et le rappel d'un emplacement passent tous deux par ici, et
     * laissaient donc le grain là où on l'avait mis pendant qu'`estUsine` et
     * `memeQue`, eux, le comparaient (ils parcourent la structure entière).
     *
     * Sans effet sur la gomme, dont le setter le refuse — même contrat que
     * l'opacité plus haut, et pour la même raison : elle n'a pas de grain.
     */
    this.setGrain(p.base.grain)
    // DURETÉ (D1) : même couple ; sans effet hors d'une brosse à couverture.
    this.setDurete(p.base.durete)
    // L'OPACITÉ (D2) : les cinq, par le même setter — sans effet hors couverture.
    this.setOpacite('pression', p.base.opaPression)
    this.setOpacite('vitesse', p.base.opaVitesse)
    this.setOpacite('fonduDebut', p.base.fonduDebut)
    this.setOpacite('fonduFin', p.base.fonduFin)
    this.setOpacite('attenuation', p.base.attenuation)
    /**
     * La courbe passe par le chemin qui RECONSTRUIT les tables : poser les
     * nœuds sans lui laisserait le trait sur la LUT d'avant.
     *
     * Son booléen d'échec est IGNORÉ SCIEMMENT, et l'échec est inatteignable
     * ici : les deux seules sources d'un `Preset` valident déjà la courbe par
     * la MÊME fonction (`relireCourbe` dans `relirePreset` au chargement) ou la
     * copient d'une courbe vivante, donc valide par construction (`capturer`).
     * Le traiter demanderait d'inventer un repli — remettre la diagonale
     * DÉTRUIRAIT la courbe de l'utilisateur sur un chemin qui n'existe pas.
     * S'il devenait atteignable un jour, c'est ici qu'il faudrait refuser le
     * rappel ENTIER plutôt que d'en appliquer une moitié.
     */
    remplacerCourbe(
      'brosse',
      p.courbe.map((n) => ({ x: n[0]!, y: n[1]! }) as NoeudCourbe),
    )
    setAmplitude(p.dyn)
    // Emplacement enregistré AVANT la 4.13 : pas de champ `tilt`, donc l'usine
    // (neutre) — c'est exactement ce que cet emplacement décrivait à l'époque.
    setTiltAmount(p.tilt?.[0] ?? 0)
    setTiltSeuil(p.tilt?.[1] ?? TILT_SEUIL_USINE)
    // T9 : balayage de `CANAUX`, donc jamais une énumération à tenir à jour. Un
    // emplacement d'avant la tranche (ou plus court qu'aujourd'hui) rend l'usine
    // sur ce qui manque — c'est exactement ce qu'il décrivait quand il a été
    // enregistré.
    for (let i = 0; i < CANAUX.length; i++) setCdReglage(CANAUX[i]!, p.couleur?.[i] ?? 0)
    const cles: CleReglage[] = ['stab', 'filtre', 'expression']
    for (let i = 0; i < cles.length; i++) setReglage(cles[i]!, p.stab[i]!)
    /**
     * REPOS : un tap est un point de repos, et c'est le seul que ces quatre
     * modèles verront. Leurs setters se contentent de marquer SALE — la marque
     * est vidée par le Studio (fin de glissement, bouton, `blur`, fermeture),
     * qui n'est pas forcément ouvert quand on rappelle un emplacement depuis la
     * bibliothèque. Sans ces quatre lignes, un rappel suivi d'un rechargement
     * perdait tout ce qui n'est pas dans `settings` (courbe, dynamique,
     * stabilisation, effilage).
     */
    enregistrerCourbes()
    enregistrerDynamique()
    enregistrerTilt()
    enregistrerCouleurDyn()
    enregistrerStab()
    this.flushTaper()
    /**
     * DERNIER MOT AUX REFLETS. Les trois setters ci-dessus (courbe, dynamique,
     * stabilisation) vivent dans leurs modules et ne passent pas par
     * `refreshControls` : le dernier reflet du popover datait donc de `setTip`,
     * c'est-à-dire d'AVANT eux. Mesuré au banc : après le rappel d'un
     * emplacement contenant une courbe, l'emplacement restait affiché « plein »
     * au lieu de « c'est l'état courant » — l'indicateur mentait sur un état
     * pourtant exact. Un rafraîchissement en fin de course rend l'invariant
     * LOCAL (« après `appliquer`, tous les reflets sont à jour ») au lieu de le
     * faire dépendre de l'ordre des écritures.
     */
    this.refreshControls()
  }

  /**
   * L'état courant est-il EXACTEMENT celui d'un instantané ? C'est tout
   * l'indicateur d'emplacement actif : aucun drapeau à tenir, donc rien à
   * remettre à faux sur une sortie de geste (leçon n°49 — l'état qu'on ne
   * stocke pas ne peut pas se désynchroniser).
   *
   * La partie `base` se compare par PARCOURS DE LA STRUCTURE, jamais par
   * énumération : un treizième réglage ajouté à `BrushSettings` entrerait sinon
   * dans les emplacements (la capture recopie d'un bloc) sans jamais compter
   * dans l'égalité — l'indicateur aurait alors annoncé « c'est l'état courant »
   * sur deux états différents. Le parcours part des clefs du modèle VIVANT :
   * un emplacement d'un ancien format à qui le champ manque est déclaré
   * DIFFÉRENT (échec fermé), jamais identique par omission.
   *
   * Sans allocation — elle tourne à chaque reflet, popover ouvert.
   */
  private memeQue(p: Preset): boolean {
    const s = this.reglagesCourants()
    if (s === null) return false
    const vif = s as unknown as Record<string, unknown>
    const range = p.base as unknown as Record<string, unknown>
    for (const k in vif) if (vif[k] !== range[k]) return false
    if (amplitude() !== p.dyn) return false
    if (tiltAmount() !== (p.tilt?.[0] ?? 0) || tiltSeuil() !== (p.tilt?.[1] ?? TILT_SEUIL_USINE))
      return false
    // T9, sans allocation (cette fonction tourne à chaque reflet) : la longueur
    // fait foi côté `CANAUX`, un emplacement plus court est DIFFÉRENT dès que le
    // canal manquant n'est pas à zéro.
    for (let i = 0; i < CANAUX.length; i++) {
      if (cdReglage(CANAUX[i]!) !== (p.couleur?.[i] ?? 0)) return false
    }
    if (
      reglage('stab') !== p.stab[0] ||
      reglage('filtre') !== p.stab[1] ||
      reglage('expression') !== p.stab[2]
    )
      return false
    const c = lireCourbe('brosse')
    if (c.length !== p.courbe.length) return false
    for (let i = 0; i < c.length; i++) {
      if (c[i]!.x !== p.courbe[i]![0] || c[i]!.y !== p.courbe[i]![1]) return false
    }
    return true
  }

  /** La brosse courante est-elle à ses réglages d'origine ? (Grise le bouton
   * « Réinitialiser » : jamais d'action morte — règle UX de Reda.) Parcours de
   * la STRUCTURE, comme `memeQue` et pour la même raison : un treizième réglage
   * modifié laisserait sinon le bouton grisé sur une brosse qui n'est plus
   * d'usine. */
  private estUsine(): boolean {
    const cle = this.clePreset()
    const s = this.reglagesCourants()
    if (cle === null || s === null) return true
    // Une brosse PERSO n'a pas d'usine : « d'origine » veut dire à son POINT DE
    // RETOUR, comparé par la même égalité structurelle qu'un emplacement.
    if (estPerso(cle)) {
      const retour = this.perso.get(cle)?.retour
      return retour === undefined || this.memeQue(retour)
    }
    const vif = s as unknown as Record<string, unknown>
    const usine = USINE[cle] as unknown as Record<string, unknown>
    for (const k in vif) if (vif[k] !== usine[k]) return false
    return (
      // ⚠️ L'USINE DE CETTE BROSSE, pas zéro (même correctif que `reinitTilt` et
      // `reinitialiserBrosse`, côté LECTURE) : un Fusain fraîchement chargé porte
      // +0,25 de dynamique de vitesse, et le comparer à zéro allumait
      // « Réinitialiser » sur une brosse que personne n'avait touchée.
      amplitude() === usineDyn(cle) &&
      tiltEstUsine() &&
      // ⚠️ PARQUÉS NOMMÉMENT, et pas oubliés : `cdEstUsine` et
      // `estIdentitePortee` comparent encore à une constante (zéro, l'identité).
      // Ils sont JUSTES aujourd'hui — les seize brosses ont zéro et l'identité
      // en usine sur ces deux familles — mais ils portent l'hypothèse qui vient
      // de tomber. `cdEstUsine` est en plus le court-circuit d'un chemin chaud
      // (« rien à calculer » ≠ « pas touché ») : les séparer est une décision,
      // pas un nettoyage.
      cdEstUsine() &&
      stabEstUsine() &&
      estIdentitePortee('brosse')
    )
  }

  /** Lecture publique de `estUsine` — le menu du bloc d'essai du Studio (UI-2)
   * grise « Réinitialiser tous les réglages » par elle, comme le popover grise
   * son bouton (jamais d'action morte — règle UX de Reda). */
  estDUsine(): boolean {
    return this.estUsine()
  }

  /** « Reset Brush » (handbook § Brush Library) — les défauts d'usine par le
   * MÊME chemin qu'un rappel : la brosse redevient bit-identique à celle du
   * premier lancement, courbe de pression comprise (l'identité rend son
   * court-circuit à `shapePressure`). */
  reinitialiserBrosse(): void {
    const cle = this.clePreset()
    if (cle === null) return
    // Une brosse PERSO revient à son POINT DE RETOUR (l'état de sa création), par
    // le même chemin — jamais à l'usine de son moteur, qui la déferait.
    if (estPerso(cle)) {
      const retour = this.perso.get(cle)?.retour
      if (retour !== undefined) this.appliquer(retour)
      return
    }
    this.appliquer({
      base: { ...USINE[cle] },
      courbe: [[0, 0], [1, 1]],
      /**
       * ⚠️ LES VALEURS D'USINE DE LA BROSSE, plus des zéros. Douze des seize
       * brosses naissent avec une dynamique de vitesse ou une inclinaison non
       * nulles ; écrire `0` ici aurait donné DEUX vérités pour la même notion
       * d'usine — celle des modules et celle de ce bouton —, et « Réinitialiser
       * la brosse » aurait silencieusement fabriqué une brosse que la table ne
       * décrit nulle part. Les deux modules exposent donc leur table.
       */
      dyn: usineDyn(cle),
      stab: [0, 0, 0],
      tilt: usineTilt(cle),
      couleur: couleurUsine(),
    })
  }

  /** Le nombre d'emplacements de mémoire (le Studio en pose autant de boutons). */
  readonly memoiresN = PRESETS_N

  /**
   * ——— MÉMOIRE DE BROSSE : 4 emplacements (4.9), dans Studio › Propriétés (TL2) ———
   *
   * Le geste est celui du handbook (§ Brush Size Memory) : un emplacement VIDE
   * enregistre, un emplacement plein rappelle, et celui qui correspond DÉJÀ à
   * l'état courant s'oublie. Le troisième cas est le seul chemin de suppression,
   * et il est sans danger par construction : oublier un emplacement ne change
   * rien aux réglages vivants, donc un second tap sur le même bouton (redevenu
   * « Enregistrer ») le réenregistre à l'identique.
   *
   * Les repères sur la piste de la barre latérale (Procreate) sont une tranche
   * à venir ; d'ici là la mémoire vit dans le Studio, l'éditeur de la brosse,
   * qui la relit à chaque rafraîchissement de sa section — donc jusqu'à chaque
   * événement `input` d'un curseur affiché, jamais par frame ; le Studio en
   * mémoïse le reflet sur (`slotMemoire`, `etatMemoire`).
   */
  tapMemoire(i: number): void {
    const cle = this.clePreset()
    if (cle === null) return
    const slots = this.presets[cle]
    if (slots === undefined) return
    const slot = slots[i] ?? null
    if (slot === null) {
      const p = this.capturer()
      if (p === null) return
      slots[i] = p
      this.savePresets()
      this.refreshControls()
      return
    }
    if (this.memeQue(slot)) {
      slots[i] = null
      this.savePresets()
      this.refreshControls()
      return
    }
    this.appliquer(slot)
  }

  /** L'état d'un emplacement : 3 = indisponible (outil de sélection), 0 = vide,
   * 1 = plein, 2 = c'est l'état courant. */
  etatMemoire(i: number): 0 | 1 | 2 | 3 {
    const cle = this.clePreset()
    if (cle === null) return 3
    const p = this.presets[cle]?.[i] ?? null
    return p === null ? 0 : this.memeQue(p) ? 2 : 1
  }

  /** La RÉFÉRENCE d'un emplacement (`null` vide ou indisponible) — la clef du
   * mémo du Studio, jamais modifiée par lui. */
  slotMemoire(i: number): unknown {
    const cle = this.clePreset()
    return cle === null ? null : (this.presets[cle]?.[i] ?? null)
  }

  /** L'infobulle d'un emplacement. Alloue : le Studio ne la relit que quand
   * l'emplacement ou son état change (mémo). */
  titreMemoire(i: number): string {
    const e = this.etatMemoire(i)
    const p = e === 1 ? (this.presets[this.clePreset()!]?.[i] ?? null) : null
    return e === 3
      ? "Les outils de sélection n'ont pas de réglages de brosse"
      : e === 0
        ? 'Enregistrer ici les réglages courants de cette brosse'
        : e === 2
          ? 'C’est l’état courant — taper pour oublier cet emplacement (les réglages ne bougent pas)'
          : p !== null ? this.decrire(p) : ''
  }

  /** Ce qu'un emplacement retient, en une ligne d'infobulle. Alloue. */
  private decrire(p: Preset): string {
    const bouts: string[] = [libelleTaille(p.base.size)]
    if (this.isBrush()) bouts.push('opacité ' + libelleOpacite(p.base.opacity))
    bouts.push('lissage ' + Math.round(p.base.streamline * 100) + ' %')
    if (!p.base.pressure) bouts.push('sans pression')
    if (p.courbe.length !== 2 || p.courbe[1]![1] !== 1) bouts.push('courbe')
    if (p.dyn !== 0) bouts.push('dynamique ' + (p.dyn > 0 ? '+' : '') + Math.round(p.dyn * 100) + ' %')
    if (p.stab[0] !== 0 || p.stab[1] !== 0 || p.stab[2] !== 0) bouts.push('stabilisation')
    if ((p.tilt?.[0] ?? 0) !== 0) bouts.push('inclinaison ' + Math.round(p.tilt![0]! * 100) + ' %')
    if (p.couleur !== undefined && p.couleur.some((v) => v !== 0)) bouts.push('couleur variable')
    if (p.base.taperStart !== 0 || p.base.taperEnd !== 0) bouts.push('effilage')
    if (p.base.tip === 'flat') bouts.push('embout droit')
    return 'Rappeler : ' + bouts.join(' · ')
  }

  // ——— vignettes de la grille (B4) ———

  /**
   * L'encre d'UNE tuile. Elle vient du THÈME D'INTERFACE et non d'un noir en
   * dur : `--texte` est blanc en sombre et presque noir en clair, l'inverse
   * serait invisible la moitié du temps.
   *
   * Et elle suit l'ÉTAT de la tuile comme le faisait le texte qu'elle remplace :
   * la tuile active est peinte en `--accent-appui`, un bleu franc identique
   * dans les deux thèmes, sur lequel la feuille de style posait déjà
   * `--sur-accent`. Une encre unique aurait donné du presque-noir sur bleu en
   * thème clair — la seule tuile qu'on cherche du regard serait devenue la
   * moins lisible.
   */
  private encreVignette(kind: IdBrosse): string {
    // L'encre de la carte ALLUMÉE (`carteActive`) : sous la gomme, celle de sa brosse.
    const active = this.tool === 'eraser' ? this.formeGomme() : this.tool
    return kind === active ? jeton('sur-accent') : jeton('texte')
  }

  /**
   * SIGNATURE de ce qu'une vignette devrait montrer : tout ce dont son dessin
   * dépend, et rien d'autre.
   *
   * ⚠️ C'EST LA DÉCISION DE LA TRANCHE, et elle mérite d'être lue avant d'être
   * « simplifiée » en une liste d'appels d'invalidation. La porte d'écriture des
   * réglages est unique depuis B3 (`setFacet` pour les curseurs), mais elle
   * n'est pas la SEULE : `setTaper`, `setGrain`, `setTip`, `togglePressure`,
   * `reinitialiserBrosse` et le rappel d'un emplacement écrivent aussi, chacun
   * par son setter. Accrocher l'invalidation à une liste de ces setters, c'est
   * signer que le dix-septième — celui de la tranche suivante — y sera pensé.
   * Il ne l'aurait pas été : c'est mot pour mot la faute de la 4.7 (« le
   * curseur Pointe bougeait sans rien changer au trait ») et celle de la 4.9
   * (« écrire l'usine au bon endroit ne suffit pas, tout ce qui la LIT doit
   * lire la même »).
   *
   * On ne demande donc à personne de se signaler : on compare ce qui est peint
   * à ce qui devrait l'être, et la comparaison passe par le MÊME `brushParams`
   * que le moteur. Un réglage ajouté au profil arrive dans la signature sans
   * qu'on y pense — exactement ce que le sous-objet `geo` a été créé pour
   * garantir côté moteur (leçon n°66).
   *
   * ⚠️ SA BORNE, et elle est le revers exact de sa force : elle ne voit QUE ce
   * qui passe par `brushParams`. La courbe de pression n'y passe pas — elle vit
   * dans `pressure.ts`, par brosse — et le banc a montré qu'une courbe éditée
   * ne repeignait donc rien. Ce qui échappe à `brushParams` doit avoir son
   * abonnement, comme la courbe et comme le thème (cf. `install`). Un réglage
   * futur qui vivrait hors du profil géométrique aurait le même besoin.
   *
   * Le PRIX, mesuré et assumé : `refreshControls` part jusqu'à ~120/s quand un
   * curseur est tenu, et cette fonction y tourne seize fois. Elle alloue donc
   * — deux objets et une chaîne par brosse — là où le reste du fichier n'alloue
   * pas. C'est acceptable ICI et nulle part ailleurs, pour une raison de fond :
   * elle est court-circuitée popover FERMÉ, c'est-à-dire pendant 100 % du temps
   * où l'on dessine. Le chemin pointeur→pixel ne la traverse jamais.
   */
  private signatureVignette(kind: IdBrosse): string {
    const p = this.brushParams(kind)
    return this.encreVignette(kind) + '|' + p.alpha + '|' + JSON.stringify(p.geo)
  }

  /**
   * Reflet des seize tuiles — appelé depuis `refreshControls`, court-circuité
   * popover fermé (il part à chaque `input` de curseur, et la bibliothèque est
   * fermée pendant qu'on dessine), rattrapé à l'ouverture (`onPopoverChange`
   * dans `install`).
   */
  private refreshVignettes(): void {
    if (popoverOuvert !== 'brosses') return
    /**
     * LA CARTE GOMME (TG), par la même règle : sa signature est celle de ce
     * qu'elle doit peindre — le profil PROPRE de la gomme (`brushParams('eraser',
     * true)`, sa taille comprise : jamais la forme qu'elle emprunte, bloc 7) et
     * son encre (allumée ou non). Sous la gomme seule : ailleurs elle est
     * cachée, et se rattrape à l'ouverture suivante.
     */
    if (this.tool === 'eraser') {
      const p = this.brushParams('eraser', true)
      const sig = this.encreGomme() + '|' + p.alpha + '|' + JSON.stringify(p.geo)
      if (sig !== this.sigGomme) {
        this.sigGomme = sig
        this.gommeSale = true
      }
    }
    // TOUTES les tuiles, perso comprises (L1) — la table des boutons, pas `BRUSHES`.
    for (const [kind, b] of this.brushButtons) {
      // Une tuile hors de la grille (brosse expérimentale masquée, D1) ne se
      // peint pas : sa signature reste à refaire, elle le sera à son retour.
      if (!b.isConnected) continue
      const sig = this.signatureVignette(kind)
      if (this.vignetteSig.get(kind) === sig) continue
      this.vignetteSig.set(kind, sig)
      this.vignettesSales.add(kind)
    }
    // La carte Gomme ne se peint que montrée (son rayon ouvert) : cachée, elle
    // reste sale et `montrerRayon` la rattrape — pas une frame planifiée par
    // `input` d'un curseur pour une toile qui ne se peindra pas.
    const gommeAPeindre = this.gommeSale && this.tool === 'eraser' && this.carteGomme?.hidden === false
    if (this.vignettesSales.size !== 0 || gommeAPeindre) this.planifierVignettes()
  }

  /** Un repeint AU PLUS par frame. Ce n'est pas un ticker : rien n'est planifié
   * tant qu'aucune signature n'a bougé. (Motif de `planifierPad`, Studio.) */
  private planifierVignettes(): void {
    if (this.vignetteRaf !== 0) return
    this.vignetteRaf = requestAnimationFrame(() => {
      this.vignetteRaf = 0
      this.dessinerVignettes()
    })
  }

  /** Rend les seize sales — le thème a changé, ou la boîte. */
  private toutesVignettesSales(): void {
    for (const [kind, b] of this.brushButtons) if (b.isConnected) this.vignettesSales.add(kind)
    // La carte Gomme aussi (TG) : sa signature oubliée, elle se repeint.
    this.sigGomme = ''
  }

  /**
   * LES BROSSES EXPÉRIMENTALES (moteur de brosses, D1) : une brosse à
   * COUVERTURE (l'Aérographe) n'est dans la grille que si `experimentalActif()`
   * — tant que ses tuiles de calque (D3′) ne sont pas là. Le bouton existe
   * toujours (réglages, préréglages, Studio le connaissent) : il est RETIRÉ de
   * la grille, pas détruit, et sa signature de vignette est oubliée pour qu'il
   * se repeigne à son retour. Les traits doux déjà posés, eux, s'affichent
   * toujours : on ne cache jamais une donnée.
   */
  /**
   * LE DRAPEAU EXPÉRIMENTAL VIENT DE TOMBER (D1) — règle UX de Reda : jamais un
   * outil actif sans sa tuile. Si l'outil courant est une brosse expérimentale,
   * on revient à la brosse qu'elle remplaçait (le Pinceau à défaut) et on rend
   * son titre, que l'appelant DIT (toast, main.ts) ; sinon `null`. Un tap sur
   * une case du panneau, jamais une frame.
   */
  quitterBrosseExperimentale(): string | null {
    if (experimentalActif()) return null
    const a = this.avantExperimentale
    const vers: IdBrosse = this.existe(a) && !this.tuileCachee(a) ? a : 'paint'
    /**
     * LA DERNIÈRE BROSSE AUSSI, et pas seulement l'outil courant (garde L1) : sous
     * la gomme ou la sélection, le drapeau tombait sans que rien ne change, et le
     * bouton Brosse rendait ensuite l'Aérographe SANS tuile — un outil actif que
     * la bibliothèque ne montre plus, et que « Dupliquer » recopiait en brosse
     * invisible. La retenue suit donc la même règle que l'outil : silencieuse, car
     * rien de ce qu'on voit ne change.
     */
    if (this.tuileCachee(this.lastBrush)) this.lastBrush = vers
    if (this.tuileCachee(this.avantExperimentale)) this.avantExperimentale = 'paint'
    // Une brosse à couverture d'usine OU perso (une copie de l'Aérographe l'est aussi, L1).
    if (!this.isBrush() || !this.tuileCachee(this.tool as IdBrosse)) return null
    this.select(vers, this.changed)
    // Le NOM, jamais la lettre de raccourci, dans un message (TL).
    return this.nomCarte(vers)
  }

  /**
   * (RE)POSE LES CARTES DE LA BIBLIOTHÈQUE (L1, puis TL) — chacune une fois dans
   * la liste, et seulement celles qui se montrent : une brosse à COUVERTURE,
   * d'usine ou perso, n'y est que sous le drapeau Expérimental (D1). Le SEUL site
   * qui place une carte : installation, drapeau, création, suppression et
   * chargement y passent tous — un placement par cas aurait divergé au premier
   * oubli. L'ordre et ce qui se voit sont ceux du RAYON (`montrerRayon`). Un tap
   * ou le chargement, jamais une frame.
   */
  private ranger(): void {
    for (const [id, b] of this.brushButtons) {
      if (this.tuileCachee(id)) {
        b.remove()
        continue
      }
      if (b.isConnected) continue
      // Une carte qui (re)vient dans la liste se repeint : sa signature est oubliée.
      this.vignetteSig.delete(id)
      this.listeEl?.appendChild(b)
    }
    this.montrerRayon()
    // Une perso chargée, créée ou supprimée peut être la brosse de la GOMME : la
    // carte allumée se relit (`formeGomme` la valide).
    this.peindreCartesActives()
    this.refreshVignettes()
  }

  /**
   * UNE CARTE DE LA BIBLIOTHÈQUE — d'usine ou perso, par le MÊME constructeur
   * (leçon n°66 : deux constructeurs divergent au premier champ ajouté). Elle
   * n'est pas placée ici : c'est `ranger` qui la pose.
   *
   * TL : la carte NOMME (le nom court, sans la lettre de raccourci — elle reste
   * dans l'infobulle) et MONTRE (le trait rendu par la brosse, B4, sous le nom).
   * `aria-label` dit le nom et son rayon (« Plume d'encrage, Encrage »).
   */
  private creerTuile(id: IdBrosse): void {
    const b = document.createElement('button')
    b.type = 'button'
    b.title = this.titreDe(id)
    b.setAttribute('role', 'option')
    b.setAttribute('aria-selected', 'false')
    b.tabIndex = -1
    b.dataset.rayon = this.rayonDe(id)
    b.setAttribute('aria-label', `${this.nomCarte(id)}, ${nomRayon(this.rayonDe(id))}`)
    const nom = document.createElement('span')
    nom.className = 'bib-nom'
    nom.textContent = this.nomCarte(id)
    // La toile prend la largeur de la carte et 40 px de haut (feuille) ; elle ne
    // reçoit jamais le geste (`pointer-events: none`) : la cible reste la carte.
    const vig = document.createElement('canvas')
    vig.setAttribute('aria-hidden', 'true')
    b.append(nom, vig)
    this.vignettes.set(id, vig)
    /**
     * Geste Procreate : un TAP CHOISIT et le panneau reste ouvert ; un tap sur la
     * brosse DÉJÀ active ouvre son éditeur (le Studio) ; l'APPUI LONG (ou le clic
     * droit, ou la touche Menu) ouvre le menu de la carte. Le choix part donc au
     * CLIC — au relâché — et plus au posé : un appui long sur la carte active
     * ouvrirait le Studio avant que le menu ait pu naître.
     */
    b.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      this.appuiDebut(ev, id)
    })
    b.addEventListener('click', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      if (performance.now() < this.avaleJusqua) {
        this.avaleJusqua = 0
        return
      }
      // Le tap sur la carte dont le menu est ouvert le REFERME, rien d'autre.
      if (this.menuSujet === id) {
        this.fermerMenuBib(true)
        return
      }
      // Sous la GOMME (bloc 7), la carte donne sa FORME à la gomme sans quitter
      // l'outil — le piège retiré par TG ne revient pas ; retouchée, l'active
      // ouvre le Studio de la gomme, comme la carte Gomme.
      if (this.tool === 'eraser') {
        if (this.formeGomme() === id) toggleStudio()
        else this.setEraserBrush(id)
      } else if (this.tool === id) toggleStudio()
      else this.select(id, this.changed)
    })
    b.addEventListener('contextmenu', (ev) => {
      ev.preventDefault()
      ev.stopPropagation()
      // Le clic droit (et l'appui long des navigateurs qui le traduisent ainsi)
      // EST l'appui long : l'appui en cours a tiré.
      if (this.appui !== null) {
        clearTimeout(this.appui.timer)
        this.appui.tire = true
      }
      this.ouvrirMenuBib(id)
    })
    b.addEventListener('keydown', (ev) => this.clavierCarte(ev, id))
    this.brushButtons.set(id, b)
  }

  /** Le nom d'une CARTE : celui de la table sans sa lettre de raccourci
   * (« Stylo (p) » → « Stylo »), ou le nom donné à une brosse perso. */
  private nomCarte(id: IdBrosse): string {
    return estPerso(id) ? this.nomDe(id) : BRUSHES[id].title.replace(/ \([a-z]\)$/, '')
  }

  /** Le rayon d'une brosse (hors Récentes) : sa famille d'usine, ou « Mes brosses ». */
  private rayonDe(id: IdBrosse): Rayon {
    return estPerso(id) ? 'perso' : BRUSHES[id].famille
  }

  /**
   * L'EN-TÊTE ET LES DEUX COLONNES (TL) — titre et « + », la liste des rayons
   * (`tablist`, dans l'ordre de `RAYONS`, un filet avant « Mes brosses »), la
   * liste des cartes (`listbox`), puis les cartes d'usine et le menu de carte.
   * Une fois, à l'installation.
   */
  private installerBibliotheque(panneau: HTMLDivElement): void {
    const r = lireLs(LS_RAYON)
    const active = lireLs(LS_BROSSE_ACTIVE)
    // Aucun choix gardé : le rayon de la brosse qui va être active.
    this.rayon = r !== null && estRayon(r) ? r : active !== null && estPerso(active) ? 'perso' : active !== null && estMoteur(active) ? BRUSHES[active].famille : 'encrage'
    this.rayonAffiche = this.rayon
    // Sous la gomme : le rayon de SA brosse (relue juste avant, `loadEraserBrush`).
    this.rayonGomme = this.eraserBrush === null ? 'gomme' : this.rayonDe(this.eraserBrush)

    const entete = document.createElement('div')
    entete.className = 'entete'
    const titre = document.createElement('span')
    titre.id = 'bib-titre'
    titre.textContent = 'Bibliothèque'
    const plus = document.createElement('button')
    plus.type = 'button'
    plus.id = 'bib-plus'
    plus.textContent = '+'
    plus.title = 'Dupliquer la brosse, importer ou partager des brosses'
    plus.setAttribute('aria-haspopup', 'menu')
    plus.setAttribute('aria-expanded', 'false')
    auBoutonUi(plus, () => {
      if (this.menuSujet === 'plus') this.fermerMenuBib(true)
      else this.ouvrirMenuBib('plus')
    })
    entete.append(titre, plus)
    this.titreBib = titre
    this.plusBib = plus

    const colonnes = document.createElement('div')
    colonnes.className = 'bib-colonnes'
    this.colonnesBib = colonnes
    const familles = document.createElement('div')
    familles.className = 'bib-familles'
    familles.setAttribute('role', 'tablist')
    familles.setAttribute('aria-orientation', 'vertical')
    familles.setAttribute('aria-label', 'Familles de brosses')
    for (const rayon of RAYONS) {
      if (rayon === 'perso') {
        this.filetPerso = document.createElement('div')
        this.filetPerso.className = 'bib-filet'
        this.filetPerso.setAttribute('role', 'presentation')
        familles.appendChild(this.filetPerso)
      }
      const o = document.createElement('button')
      o.type = 'button'
      o.id = `bib-rayon-${rayon}`
      o.dataset.rayon = rayon
      o.setAttribute('role', 'tab')
      o.setAttribute('aria-selected', 'false')
      o.setAttribute('aria-controls', 'bib-cartes')
      o.tabIndex = -1
      o.innerHTML = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES_RAYON[rayon]}</svg>`
      const nom = document.createElement('span')
      nom.textContent = nomRayon(rayon)
      o.appendChild(nom)
      auBoutonUi(o, () => this.ouvrirRayon(rayon))
      o.addEventListener('keydown', (ev) => this.clavierOnglet(ev, rayon))
      familles.appendChild(o)
      this.ongletsRayon.set(rayon, o)
    }
    const liste = document.createElement('div')
    liste.id = 'bib-cartes'
    // `grille` : le nom que les bancs et les pilotes visent depuis B4 (`#brosses
    // .grille button[title=…]`), gardé — une carte par brosse, toutes dedans.
    liste.className = 'grille'
    liste.setAttribute('role', 'listbox')
    this.listeEl = liste
    colonnes.append(familles, liste)
    panneau.append(entete, colonnes)
    // ⚠️ LES CARTES SONT DÉRIVÉES DE `BRUSHES` (garde de B1) : une brosse absente
    // d'ici existerait, se persisterait, se réglerait au Studio… sans jamais
    // pouvoir être choisie. Les perso naissent par `ouvrirPerso`.
    for (const kind of CLES_BROSSE) this.creerTuile(kind)
    this.ranger()
    // Un appui dont le relâché n'arrivera jamais (changement d'onglet, de
    // fenêtre) est abandonné : il bloquerait l'appui long suivant.
    window.addEventListener('blur', () => this.abandonnerAppui())

    // Le menu d'une carte et celui du « + » : une seule surface, posée contre ce
    // qui l'a ouvert, pointe comprise (`placement.ts`).
    const m = document.getElementById('bib-menu')
    if (m === null) {
      console.warn('[encre] bibliothèque : menu de carte absent du DOM')
      return
    }
    this.menuEl = m
    this.menuPose = placerPanneau(m, {
      ancre: () => this.ancreMenu(),
      cote: () => (this.menuSujet === 'plus' ? 'bas' : 'gauche'),
      align: 'debut',
      pointe: true,
      ouvert: () => this.menuSujet !== null,
    })
    // Le posé reste au menu : ni filets du canvas (leçon n°70), ni fermeture.
    m.addEventListener('pointerdown', (e) => e.stopPropagation())
    // ↑/↓/Début/Fin entre les rangées, Tab ferme (Échap : `menuEchap`) ; toute
    // touche s'arrête ici — les raccourcis de la toile n'agissent pas derrière.
    m.addEventListener('keydown', (e) => {
      if (this.menuSujet === null) return
      e.stopPropagation()
      if (this.menuPage === 'nom') return
      const rangees = [...m.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
      const i = rangees.indexOf(document.activeElement as HTMLButtonElement)
      const viser = (k: number): void => rangees[(k + rangees.length) % rangees.length]?.focus({ preventScroll: false })
      if (e.key === 'ArrowDown') viser(i + 1)
      else if (e.key === 'ArrowUp') viser(i < 0 ? -1 : i - 1)
      else if (e.key === 'Home') viser(0)
      else if (e.key === 'End') viser(-1)
      else if (e.key === 'Tab') {
        this.fermerMenuBib(true)
        return
      } else return
      e.preventDefault()
    })
    // Le focus parti AILLEURS (ni le menu, ni ce qui l'a ouvert) : le menu ne
    // reste pas ouvert sans clavier — le champ du nom valide en partant.
    m.addEventListener('focusout', (e) => {
      const vers = e.relatedTarget
      if (this.menuSujet === null || !(vers instanceof Node) || m.contains(vers) || this.ancreMenu()?.contains(vers) === true) return
      if (this.menuValider !== null) this.menuValider()
      else this.fermerMenuBib(false)
    })
  }

  /**
   * LE PANNEAU DE LA GOMME (bloc 7, TG — étude 1 § C). Le même popover, titré
   * « Gomme », et sans AUCUNE carte de brosse : un tap y choisissait une brosse,
   * c'est-à-dire qu'on sortait de la gomme sans le vouloir. Sous l'en-tête, le
   * BANDEAU D'OUTIL : « Pixel | Trait entier » (le segmenté du T9), et à droite
   * le résumé de ce qui se règle un niveau plus bas — portée · échelle — qui
   * ouvre le Studio sur sa section Gomme : l'état reste visible, les réglages
   * rares descendent.
   *
   * LA BIBLIOTHÈQUE PARTAGÉE (P1, bloc 7 « gomme comme Procreate ») : sous le
   * bandeau, les MÊMES familles et cartes que la peinture, et le rayon « Gomme »
   * en tête avec sa carte. Choisir une carte donne sa FORME à la gomme sans
   * quitter l'outil (`setEraserBrush`) — le piège de TG ne revient pas : aucune
   * carte ne change l'outil sous la gomme.
   *
   * Montré et caché par `refreshControls` (le seul qui sache l'outil). Une
   * fois, à l'installation, APRÈS `installerBibliotheque` (la liste des cartes).
   */
  private installerGomme(): void {
    const colonnes = this.colonnesBib
    if (colonnes === null) return
    const bandeau = document.createElement('div')
    bandeau.id = 'bib-gomme-bandeau'
    bandeau.className = 'bib-bandeau'
    bandeau.hidden = true
    const socle = document.createElement('div')
    socle.className = 'segmente'
    socle.setAttribute('role', 'group')
    socle.setAttribute('aria-label', 'Mode de la gomme')
    // Les TITRES sont ceux des boutons d'avant, au caractère près : une dizaine
    // de bancs et le pilote les visent par eux.
    this.eraserPixelBtn = document.createElement('button')
    this.eraserPixelBtn.type = 'button'
    this.eraserPixelBtn.textContent = 'Pixel'
    this.eraserPixelBtn.title = 'Efface au passage, comme un pinceau (façon Procreate)'
    this.eraserStrokeBtn = document.createElement('button')
    this.eraserStrokeBtn.type = 'button'
    this.eraserStrokeBtn.textContent = 'Trait entier'
    this.eraserStrokeBtn.title = 'Retire le trait entier touché (gomme vectorielle)'
    for (const [btn, mode] of [
      [this.eraserPixelBtn, 'pixel'],
      [this.eraserStrokeBtn, 'stroke'],
    ] as Array<[HTMLButtonElement, 'pixel' | 'stroke']>) {
      // L'état se peint par `aria-pressed` (la feuille, jamais un style en
      // ligne — leçon n°83) ; le geste part au posé, comme avant.
      btn.setAttribute('aria-pressed', 'false')
      btn.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation()
        ev.preventDefault()
        this.setEraserMode(mode)
      })
      socle.appendChild(btn)
    }
    const resume = document.createElement('button')
    resume.type = 'button'
    // L'id de la rangée « Studio de la gomme › » qu'il remplace (TL2), GARDÉ :
    // c'est la même porte, et les pilotes de banc la visent.
    resume.id = 'bib-studio-gomme'
    resume.className = 'bib-resume'
    resume.title = 'Portée et échelle de la gomme — se règlent au Studio, section Gomme'
    this.resumePortee = document.createElement('span')
    const point = document.createElement('span')
    point.textContent = ' · '
    this.resumeEchelle = document.createElement('span')
    const chevron = document.createElement('span')
    chevron.setAttribute('aria-hidden', 'true')
    chevron.textContent = ' ›'
    resume.append(this.resumePortee, point, this.resumeEchelle, chevron)
    auBoutonUi(resume, () => ouvrirStudioSur('gomme'))
    bandeau.append(socle, resume)
    colonnes.before(bandeau)
    this.bandeauGomme = bandeau

    /**
     * LA NOTE DE LA GOMME, une ligne, écrite par `refreshControls` :
     *  - en « Trait entier », la gomme touche par un disque de sa taille
     *    (`eraseAt`) et AUCUNE forme de carte ne s'applique, la sienne comprise :
     *    les cartes sont atténuées (`hors-outil`, une seule fois, sur la liste) et
     *    la note dit pourquoi. Elles restent cliquables : le choix vaut pour le
     *    retour en « Pixel » (doctrine de la leçon n°156) ;
     *  - en « Pixel » sous une carte PLATE, son bout est arrondi (`tipGomme`) :
     *    la note le dit, sans rien atténuer — tout le reste de la forme passe.
     */
    const note = document.createElement('div')
    note.id = 'bib-gomme-note'
    note.className = 'bib-note'
    note.hidden = true
    colonnes.before(note)
    this.noteGomme = note

    /**
     * LA CARTE GOMME, dans la liste des cartes et seule de son rayon (« Gomme »,
     * en tête des familles, montré sous la gomme seule — `montrerRayon`). Sa
     * forme à elle, le défaut. Tapée : la gomme reprend sa forme ; retouchée
     * (déjà active), elle ouvre le Studio de la gomme (la convention de TL).
     */
    const carte = document.createElement('button')
    carte.type = 'button'
    carte.id = 'bib-carte-gomme'
    carte.title = 'Gomme — sa forme à elle ; retouchée, elle ouvre le Studio de la gomme'
    carte.setAttribute('role', 'option')
    carte.setAttribute('aria-selected', 'false')
    carte.setAttribute('aria-label', 'Gomme, Gomme')
    carte.tabIndex = -1
    carte.dataset.rayon = 'gomme'
    carte.hidden = true
    const nom = document.createElement('span')
    nom.className = 'bib-nom'
    nom.textContent = 'Gomme'
    // Son trait, peint par `dessinerVignettes` comme celui d'une carte de brosse.
    const vig = document.createElement('canvas')
    vig.setAttribute('aria-hidden', 'true')
    carte.append(nom, vig)
    this.vignetteGomme = vig
    this.carteGomme = carte
    auBoutonUi(carte, () => {
      if (this.formeGomme() === null) toggleStudio()
      else this.setEraserBrush(null)
    })
    carte.addEventListener('keydown', (ev) => this.clavierCarte(ev, null))
    // Posée dans la liste par `montrerRayon`, sous la gomme seule.
  }

  /**
   * LE FOCUS QUI ÉTAIT DANS UN BLOC CACHÉ par le passage brosse ↔ gomme (TG) —
   * clavier, panneau ouvert : sans lui, il tomberait sur `body` et Tab
   * repartirait du haut de la page. Caché : le « + », le bandeau, la note, ou
   * une carte d'un rayon qui ne se montre plus ; ou RETIRÉ (la carte Gomme hors
   * gomme). Il va à la carte ACTIVE (`carteActive` : sous la gomme, celle de sa
   * brosse ou la carte Gomme) si elle se montre, sinon à la première montrée,
   * sinon au bouton qui porte le panneau. Un changement d'outil, jamais une frame.
   */
  private rendreFocusBib(avant: HTMLElement): void {
    if (avant.isConnected && avant.closest('[hidden]') === null) return
    const active = this.carteActive()
    const montrees = this.cartesMontrees()
    const cible = active !== null && montrees.includes(active) ? active : (montrees[0] ?? null)
    ;(cible ?? document.getElementById(boutonDesBrosses()))?.focus({ preventScroll: true })
  }

  /** Les brosses de chaque rayon, dans l'ordre d'affichage — Récentes par
   * récence, une famille dans l'ordre de la table, Mes brosses par création.
   * Seulement celles qui se montrent (`tuileCachee`). Alloue : un tap. */
  private membresRayons(): Map<Rayon, IdBrosse[]> {
    const m = new Map<Rayon, IdBrosse[]>()
    for (const r of RAYONS) m.set(r, [])
    for (const x of this.recentes) if (this.existe(x) && !this.tuileCachee(x)) m.get('recentes')!.push(x)
    for (const k of CLES_BROSSE) if (!this.tuileCachee(k)) m.get(BRUSHES[k].famille)!.push(k)
    for (const id of this.perso.keys()) if (!this.tuileCachee(id)) m.get('perso')!.push(id)
    return m
  }

  /**
   * LA COLONNE DES CARTES MONTRE SON RAYON (TL) : les cartes du rayon, dans son
   * ordre, puis toutes les autres CACHÉES (`hidden`) — une carte par brosse
   * dans la liste, jamais une copie. Un rayon sans carte cache son onglet ; un
   * rayon choisi devenu vide montre celui de la dernière brosse. Mémoïsée :
   * n'écrit qu'à un vrai changement. Appelée au tap d'un onglet, à l'ouverture
   * du panneau et par `ranger` — JAMAIS au choix d'une carte : les Récentes ne
   * se réordonnent pas sous le doigt, elles le font à la prochaine ouverture.
   */
  private montrerRayon(): void {
    const liste = this.listeEl
    if (liste === null) return
    // Sous la GOMME (bloc 7) : son rayon à elle, et sa brosse — un rayon vide se
    // replie sur celui de la brosse de la gomme, puis sur « Gomme ».
    const g = this.tool === 'eraser'
    let cle = `${g ? `gomme:${this.rayonGomme}:${this.formeGomme()}` : this.rayon}|${this.lastBrush}|${this.versionBiblio}|${experimentalActif()}`
    for (const x of this.recentes) cle += `|${x}`
    if (cle === this.rayonVu) return
    this.rayonVu = cle
    const membres = this.membresRayons()
    const vide = (r: Rayon): boolean => (membres.get(r)?.length ?? 0) === 0
    // Le rayon « Gomme » ne porte aucune brosse : il se montre sous la gomme seule.
    for (const [r, o] of this.ongletsRayon) o.hidden = r === 'gomme' ? !g : vide(r)
    if (this.filetPerso !== null) this.filetPerso.hidden = vide('perso')
    let affiche: Rayon
    if (g) {
      const x = this.formeGomme()
      affiche = this.rayonGomme
      if (affiche !== 'gomme' && vide(affiche)) affiche = x === null ? 'gomme' : this.rayonDe(x)
      if (affiche !== 'gomme' && vide(affiche)) affiche = 'gomme'
    } else {
      affiche = this.rayon
      if (vide(affiche)) affiche = this.rayonDe(this.lastBrush)
      if (vide(affiche)) affiche = 'encrage'
    }
    const change = affiche !== this.rayonAffiche
    this.rayonAffiche = affiche
    const montres = membres.get(affiche) ?? []
    const dedans = new Set<IdBrosse>(montres)
    // La carte Gomme, en tête de la liste et SOUS LA GOMME SEULE : hors gomme elle
    // n'est pas dans la liste (la bibliothèque de la peinture n'a que des brosses),
    // et sous la gomme elle n'est montrée que dans son rayon.
    const cg = this.carteGomme
    if (cg !== null && cg.isConnected !== g) {
      if (g) liste.prepend(cg)
      else cg.remove()
    }
    const ordre: HTMLButtonElement[] = cg !== null && g ? [cg] : []
    if (cg !== null && g) {
      cg.hidden = affiche !== 'gomme'
      // Sa toile ne se peint que MONTRÉE (elle lit sa propre boîte) : elle se
      // rattrape quand son rayon s'ouvre.
      if (!cg.hidden) {
        this.gommeSale = true
        this.planifierVignettes()
      }
    }
    for (const id of montres) {
      const b = this.brushButtons.get(id)
      if (b === undefined) continue
      b.hidden = false
      ordre.push(b)
    }
    for (const [id, b] of this.brushButtons) {
      if (!b.isConnected || dedans.has(id)) continue
      b.hidden = true
      ordre.push(b)
    }
    // Déplacer une carte la retire du DOM un instant (elle perdrait le focus) :
    // on ne réordonne que si l'ordre a changé.
    let pareil = liste.children.length === ordre.length
    for (let i = 0; pareil && i < ordre.length; i++) pareil = liste.children[i] === ordre[i]
    if (!pareil) liste.append(...ordre)
    for (const [r, o] of this.ongletsRayon) {
      const a = r === affiche
      o.classList.toggle('actif', a)
      o.setAttribute('aria-selected', String(a))
      o.tabIndex = a ? 0 : -1
    }
    liste.setAttribute('aria-labelledby', `bib-rayon-${affiche}`)
    if (change) liste.scrollTop = 0
    this.rovingCartes()
  }

  /** L'onglet choisi : le rayon ouvert, gardé pour la prochaine fois. */
  private ouvrirRayon(r: Rayon): void {
    this.fermerMenuBib(false)
    // Sous la gomme, le rayon montré est le sien : celui de la peinture (et son
    // stockage) ne bouge pas.
    if (this.tool === 'eraser') this.rayonGomme = r
    else {
      this.rayon = r
      ecrireLs(LS_RAYON, r)
    }
    this.montrerRayon()
  }

  /**
   * LA CARTE ALLUMÉE : celle de l'outil — sous la gomme, celle de SA brosse
   * (`formeGomme`), ou la carte Gomme quand elle n'en emprunte aucune (`null`).
   * Hors gomme, la carte Gomme n'est jamais allumée (elle est cachée).
   */
  private carteActive(): HTMLButtonElement | null {
    if (this.tool !== 'eraser') return this.brushButtons.get(this.tool as IdBrosse) ?? null
    const x = this.formeGomme()
    return x === null ? this.carteGomme : (this.brushButtons.get(x) ?? null)
  }

  /** Allume la carte active, éteint les autres (bleu plein + `aria-selected`).
   * Au choix d'un outil, d'une brosse de gomme, et quand les cartes sont
   * (re)posées (`ranger` : une perso chargée ou supprimée). Un tap. */
  private peindreCartesActives(): void {
    const a = this.carteActive()
    for (const b of this.brushButtons.values()) {
      b.classList.toggle('actif', b === a)
      b.setAttribute('aria-selected', String(b === a))
    }
    if (this.carteGomme !== null) {
      this.carteGomme.classList.toggle('actif', this.carteGomme === a)
      this.carteGomme.setAttribute('aria-selected', String(this.carteGomme === a))
    }
    this.rovingCartes()
  }

  /** Une seule carte atteignable au Tab : l'active si elle se montre, sinon la
   * première du rayon (le « tabindex itinérant » d'une `listbox`). Un tap. */
  private rovingCartes(): void {
    const montrees = this.cartesMontrees()
    const active = this.carteActive()
    const cible = active !== null && montrees.includes(active) ? active : (montrees[0] ?? null)
    for (const c of this.brushButtons.values()) c.tabIndex = c === cible ? 0 : -1
    if (this.carteGomme !== null) this.carteGomme.tabIndex = this.carteGomme === cible ? 0 : -1
  }

  /** Les cartes du rayon montré, dans l'ordre de la liste. Alloue : un tap ou
   * une touche. */
  private cartesMontrees(): HTMLButtonElement[] {
    const out: HTMLButtonElement[] = []
    for (const e of this.listeEl?.children ?? []) if (e instanceof HTMLButtonElement && !e.hidden) out.push(e)
    return out
  }

  /** Fait défiler la liste pour que la carte se voie — sa liste seule (jamais
   * `scrollIntoView`, qui ferait défiler ses ancêtres). Panneau ouvert. */
  private montrerCarte(b: HTMLElement): void {
    const liste = this.listeEl
    if (liste === null || b.hidden || !b.isConnected) return
    const l = liste.getBoundingClientRect()
    const c = b.getBoundingClientRect()
    if (c.top < l.top) liste.scrollTop -= l.top - c.top
    else if (c.bottom > l.bottom) liste.scrollTop += c.bottom - l.bottom
  }

  /** LE CLAVIER DES ONGLETS : ↑/↓/Début/Fin passent d'un rayon à l'autre et
   * l'ouvrent ; → va aux cartes. Entrée et Espace : le tap (`auBoutonUi`). */
  private clavierOnglet(ev: KeyboardEvent, r: Rayon): void {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return
    const onglets = RAYONS.map((x) => this.ongletsRayon.get(x)).filter((o): o is HTMLButtonElement => o !== undefined && !o.hidden)
    const i = onglets.findIndex((o) => o.dataset.rayon === r)
    let vers = -1
    if (ev.key === 'ArrowDown') vers = Math.min(onglets.length - 1, i + 1)
    else if (ev.key === 'ArrowUp') vers = Math.max(0, i - 1)
    else if (ev.key === 'Home') vers = 0
    else if (ev.key === 'End') vers = onglets.length - 1
    else if (ev.key === 'ArrowRight') {
      ev.preventDefault()
      ev.stopPropagation()
      const c = this.cartesMontrees().find((b) => b.tabIndex === 0) ?? this.cartesMontrees()[0]
      if (c !== undefined) {
        c.focus({ preventScroll: true })
        this.montrerCarte(c)
      }
      return
    } else if (ev.key === 'ArrowLeft') {
      // Rien à gauche : la flèche ne part pas au nudge d'une sélection derrière.
      ev.preventDefault()
      ev.stopPropagation()
      return
    } else return
    ev.preventDefault()
    ev.stopPropagation()
    const o = onglets[vers]
    if (o === undefined) return
    this.ouvrirRayon(o.dataset.rayon as Rayon)
    o.focus({ preventScroll: true })
  }

  /** LE CLAVIER DES CARTES : ↑/↓/Début/Fin d'une carte à l'autre, ← revient aux
   * familles, Menu (ou ⇧F10) ouvre le menu de la carte. Entrée choisit : le
   * rejeu du tap (focus clavier) ou le clic natif (focus souris). `null` : la
   * carte Gomme (aucun menu). */
  private clavierCarte(ev: KeyboardEvent, id: IdBrosse | null): void {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return
    if (ev.key === 'Enter') {
      // Entrée native (focus souris) reste à la carte : elle ne valide pas une
      // sélection derrière le panneau (le motif des cartes de Repères).
      ev.stopPropagation()
      return
    }
    if (ev.key === 'ContextMenu' || (ev.key === 'F10' && ev.shiftKey)) {
      ev.preventDefault()
      ev.stopPropagation()
      if (id !== null) this.ouvrirMenuBib(id)
      return
    }
    const cartes = this.cartesMontrees()
    const moi = id === null ? this.carteGomme : this.brushButtons.get(id)
    const i = cartes.findIndex((b) => b === moi)
    let vers = -1
    if (ev.key === 'ArrowDown') vers = Math.min(cartes.length - 1, i + 1)
    else if (ev.key === 'ArrowUp') vers = Math.max(0, i - 1)
    else if (ev.key === 'Home') vers = 0
    else if (ev.key === 'End') vers = cartes.length - 1
    else if (ev.key === 'ArrowLeft') {
      ev.preventDefault()
      ev.stopPropagation()
      this.ongletsRayon.get(this.rayonAffiche)?.focus({ preventScroll: true })
      return
    } else if (ev.key === 'ArrowRight') {
      ev.preventDefault()
      ev.stopPropagation()
      return
    } else return
    ev.preventDefault()
    ev.stopPropagation()
    const c = cartes[vers]
    if (c === undefined) return
    for (const b of cartes) b.tabIndex = b === c ? 0 : -1
    c.focus({ preventScroll: true })
    this.montrerCarte(c)
  }

  // ——— l'appui sur une carte : tap, appui long ———

  private appuiDebut(ev: PointerEvent, id: IdBrosse): void {
    const ferme = this.fermeAuPose
    this.fermeAuPose = false
    if (ev.button !== 0) return
    if (this.appui !== null) {
      // Un second doigt pendant un appui n'est pas un geste neuf — sauf si cet
      // appui a perdu son relâché depuis longtemps (il serait mort pour toujours).
      if (ev.timeStamp - this.appui.t0 < APPUI_PERIME_MS) return
      this.abandonnerAppui()
    }
    // Le posé qui a fermé le menu ne fait que ça : son clic est avalé.
    this.avaleJusqua = ferme ? Infinity : 0
    this.appui = {
      pointeur: ev.pointerId,
      id,
      x0: ev.clientX,
      y0: ev.clientY,
      t0: ev.timeStamp,
      timer: setTimeout(() => this.appuiLong(), APPUI_LONG_MS),
      tire: false,
      bouge: false,
      annule: ferme,
    }
    window.addEventListener('pointermove', this.appuiBouge)
    window.addEventListener('pointerup', this.appuiFin)
    window.addEventListener('pointercancel', this.appuiFin)
  }

  /** L'appui tombe sans rien décider (perte de focus de la fenêtre, appui périmé). */
  private abandonnerAppui(): void {
    const a = this.appui
    if (a === null) return
    clearTimeout(a.timer)
    this.appui = null
    this.avaleJusqua = 0
    window.removeEventListener('pointermove', this.appuiBouge)
    window.removeEventListener('pointerup', this.appuiFin)
    window.removeEventListener('pointercancel', this.appuiFin)
  }

  private appuiLong(): void {
    const a = this.appui
    if (a === null || a.bouge || a.annule) return
    a.tire = true
    this.avaleJusqua = Infinity
    this.ouvrirMenuBib(a.id)
  }

  /** Bougé avant le terme : un défilement, ou une main qui glisse — plus un tap. */
  private readonly appuiBouge = (e: PointerEvent): void => {
    const a = this.appui
    if (a === null || e.pointerId !== a.pointeur) return
    // Bouton relevé ailleurs (relâché hors de la fenêtre) : l'appui est fini.
    if (e.buttons === 0) {
      this.appuiFin(e)
      return
    }
    if (a.tire || a.bouge || Math.hypot(e.clientX - a.x0, e.clientY - a.y0) <= APPUI_TOLERANCE_PX) return
    clearTimeout(a.timer)
    a.bouge = true
  }

  private readonly appuiFin = (e: PointerEvent): void => {
    const a = this.appui
    if (a === null || e.pointerId !== a.pointeur) return
    // LA DURÉE SE LIT SUR LES HORODATAGES (le motif des Repères) : sous une frame
    // longue, le relâché peut passer avant un minuteur pourtant échu.
    if (e.type === 'pointerup' && !a.tire && !a.bouge && !a.annule && e.timeStamp - a.t0 >= APPUI_LONG_MS) {
      clearTimeout(a.timer)
      this.appuiLong()
    }
    // Le clic natif de ce relâché (s'il vient) est avalé jusqu'à `AVALE_MS`.
    this.avaleJusqua = a.tire || a.bouge || a.annule ? performance.now() + AVALE_MS : 0
    clearTimeout(a.timer)
    this.appui = null
    window.removeEventListener('pointermove', this.appuiBouge)
    window.removeEventListener('pointerup', this.appuiFin)
    window.removeEventListener('pointercancel', this.appuiFin)
  }

  // ——— le menu d'une carte, et celui du « + » ———

  /** Ce que vise le menu ouvert : sa carte, ou le « + ». */
  private ancreMenu(): HTMLElement | null {
    const s = this.menuSujet
    if (s === null) return null
    if (s === 'plus') return document.getElementById('bib-plus')
    return this.brushButtons.get(s) ?? null
  }

  private ouvrirMenuBib(sujet: IdBrosse | 'plus'): void {
    const m = this.menuEl
    if (m === null || popoverOuvert !== 'brosses' || this.menuSujet === sujet) return
    // Sous la gomme, aucune carte de brosse ni « + » ne se montre (TG) : un
    // appui long parti juste avant le changement d'outil n'ouvre rien.
    if (this.tool === 'eraser') return
    if (sujet !== 'plus' && !this.existe(sujet)) return
    this.fermerMenuBib(false)
    this.menuSujet = sujet
    this.menuPage = 'actions'
    m.hidden = false
    this.construireMenuBib()
    if (sujet === 'plus') this.ancreMenu()?.setAttribute('aria-expanded', 'true')
    this.menuPose?.actualiser()
    document.addEventListener('pointerdown', this.menuDehors, true)
    window.addEventListener('keydown', this.menuEchap, true)
    this.listeEl?.addEventListener('scroll', this.menuDefile)
  }

  /** Ferme le menu, sans rien faire de plus ; `rendreFocus` le rend à ce qui
   * l'a ouvert. La SEULE sortie de ses états (page, champ, suppression armée). */
  private fermerMenuBib(rendreFocus: boolean): void {
    if (this.menuSujet === null) return
    const ancre = this.ancreMenu()
    this.menuSujet = null
    this.menuValider = null
    this.menuSuppr = false
    if (this.menuSupprTimer !== null) clearTimeout(this.menuSupprTimer)
    this.menuSupprTimer = null
    if (this.menuEl !== null) {
      this.menuEl.hidden = true
      this.menuEl.textContent = ''
    }
    this.menuPose?.liberer()
    document.removeEventListener('pointerdown', this.menuDehors, true)
    window.removeEventListener('keydown', this.menuEchap, true)
    this.listeEl?.removeEventListener('scroll', this.menuDefile)
    if (ancre?.id === 'bib-plus') ancre.setAttribute('aria-expanded', 'false')
    if (rendreFocus && ancre !== null && ancre.isConnected && !ancre.hidden) ancre.focus({ preventScroll: true })
  }

  /** Un posé hors du menu et de ce qui l'a ouvert le ferme — le champ du nom
   * ouvert, il VALIDE d'abord. Sur sa carte, c'est le clic de la carte qui ferme. */
  private readonly menuDehors = (e: PointerEvent): void => {
    const t = e.target
    if (this.menuSujet === null || this.menuEl === null || !(t instanceof Node)) return
    if (this.menuEl.contains(t) || this.ancreMenu()?.contains(t) === true) return
    // Sur une AUTRE carte : ce posé ferme, et rien d'autre (TP2, Repères).
    if (t instanceof Element && this.listeEl?.contains(t) === true && t.closest('[role="option"]') !== null) this.fermeAuPose = true
    if (this.menuValider !== null) this.menuValider()
    else this.fermerMenuBib(false)
  }

  /** ÉCHAP FERME LE MENU SEUL (en capture, avant la chaîne d'Échap de `main.ts`,
   * qui fermerait la bibliothèque) ; dans le champ du nom, c'est l'annulation. */
  private readonly menuEchap = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || this.menuSujet === null) return
    e.preventDefault()
    e.stopImmediatePropagation()
    this.fermerMenuBib(true)
  }

  /** La liste défile sous le menu d'une carte : il ne la viserait plus. */
  private readonly menuDefile = (): void => {
    if (this.menuSujet !== null && this.menuSujet !== 'plus') this.fermerMenuBib(false)
  }

  /** Une rangée du menu ; l'action part au clic (le tap, ou le rejeu du clavier). */
  private rangeeMenu(parent: HTMLElement, libelle: string, action: () => void, titre?: string): HTMLButtonElement {
    const b = document.createElement('button')
    b.type = 'button'
    b.setAttribute('role', 'menuitem')
    b.textContent = libelle
    if (titre !== undefined) b.title = titre
    b.addEventListener('click', (e) => {
      e.stopPropagation()
      e.preventDefault()
      action()
    })
    parent.appendChild(b)
    return b
  }

  /** Le focus clavier rendu à une carte après une action de son menu (ou à la
   * copie qu'il vient de créer) — si elle se montre. */
  private focaliserCarte(id: IdBrosse | null): void {
    const b = id === null ? undefined : this.brushButtons.get(id)
    if (b === undefined || !b.isConnected || b.hidden) return
    for (const c of this.brushButtons.values()) c.tabIndex = c === b ? 0 : -1
    b.focus({ preventScroll: true })
    this.montrerCarte(b)
  }

  /** Agir sur la brosse d'une carte qui n'est pas l'active (Dupliquer,
   * Partager, Réinitialiser agissent sur la brosse COURANTE, L1/L2a) : on la
   * choisit d'abord — sous le verrou de geste, comme un bouton d'outil. */
  private prendre(id: IdBrosse): boolean {
    // Le verrou de geste D'ABORD, même sur la brosse déjà active : on ne duplique
    // ni ne réinitialise pendant un geste (le refus est annoncé).
    if (!this.peutChangerOutil()) return false
    if (this.tool === id) return true
    if (!this.existe(id) || this.tuileCachee(id)) return false
    this.select(id, this.changed)
    return this.tool === id
  }

  /** Construit la page courante du menu, depuis le MODÈLE, et donne le focus à
   * sa première rangée (ou au champ du nom). */
  private construireMenuBib(): void {
    const m = this.menuEl
    const s = this.menuSujet
    if (m === null || s === null) return
    this.menuValider = null
    this.menuSuppr = false
    if (this.menuSupprTimer !== null) clearTimeout(this.menuSupprTimer)
    this.menuSupprTimer = null
    m.textContent = ''
    if (s === 'plus') {
      m.setAttribute('aria-label', 'Bibliothèque')
      const corps = document.createElement('div')
      corps.className = 'pel-menu-corps'
      corps.setAttribute('role', 'none')
      const dup = this.rangeeMenu(corps, 'Dupliquer la brosse', () => {
        this.fermerMenuBib(false)
        if (!this.peutChangerOutil()) return
        this.focaliserCarte(this.dupliquerBrosse())
      })
      if (!this.isBrush()) {
        dup.disabled = true
        dup.title = 'La gomme et les outils de sélection ne se dupliquent pas'
      } else dup.title = `Une copie de « ${this.nomDe(this.tool)} », dans Mes brosses`
      this.rangeeMenu(corps, 'Importer des brosses…', () => {
        this.fermerMenuBib(false)
        this.fichierEl?.click()
      }, `Un fichier ${EXT_BROSSE} ou ${EXT_BROSSES}`)
      /**
       * PARTAGER PLUSIEURS BROSSES (L2a) — les deux exports de la rangée
       * « Exporter » du popover d'avant (TL2) ; la brosse SEULE se partage par le
       * menu de sa carte. Grisés, ils disent pourquoi (règle UX de Reda). Les
       * comptes sont lus à l'ouverture du menu : un tap, jamais une frame.
       */
      const partager = (portee: PorteeExport) => (): void => {
        this.fermerMenuBib(false)
        void this.exporterBrosses(portee).then((r) => {
          if (!r.ok && r.refus !== null) this.annoncer(r.refus)
        })
      }
      const brosse = this.isBrush()
      const nomF = brosse ? FAMILLES[this.familleDe(this.tool as IdBrosse)] : ''
      const nF = brosse ? this.persoAExporter('famille').length : 0
      const expF = this.rangeeMenu(corps, brosse ? `Partager la famille « ${nomF} »` : 'Partager la famille', partager('famille'))
      expF.disabled = nF === 0
      expF.title = !brosse
        ? 'Choisis une brosse : sa famille sera partagée'
        : nF === 0
          ? `Aucune brosse perso dans « ${nomF} » — duplique une brosse pour en créer une`
          : `Les ${nF} brosse(s) perso de « ${nomF} », dans un fichier ${EXT_BROSSES}`
      const nT = this.persoAExporter('toutes').length
      const expT = this.rangeeMenu(corps, 'Partager mes brosses', partager('toutes'))
      expT.disabled = nT === 0
      expT.title = nT === 0
        ? 'Aucune brosse perso à partager — duplique une brosse pour en créer une'
        : `Tes ${nT} brosse(s) perso, dans un fichier ${EXT_BROSSES}`
      m.appendChild(corps)
      m.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
      return
    }
    const id = s
    const nom = this.nomCarte(id)
    m.setAttribute('aria-label', `Brosse « ${nom} »`)
    if (this.menuPage === 'nom' && estPerso(id)) {
      const champ = document.createElement('input')
      champ.type = 'text'
      champ.value = this.nomDe(id)
      champ.maxLength = NOM_BROSSE_MAX
      champ.setAttribute('aria-label', 'Nom de la brosse')
      const valider = (): void => {
        const v = champ.value
        this.fermerMenuBib(true)
        // Un nom VIDE va jusqu'au refus, qui le DIT (TL2 : c'était le rôle du
        // bouton « Renommer » de la rangée retirée ; Échap reste l'annulation muette).
        if (v === this.nomDe(id)) return
        const refus = this.renommerBrosse(id, v)
        if (refus !== null) this.annoncer(`Renommage refusé : ${refus}`)
      }
      this.menuValider = valider
      // Entrée valide ; Échap annule (`menuEchap`, en capture).
      champ.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return
        e.preventDefault()
        valider()
      })
      m.appendChild(champ)
      champ.focus({ preventScroll: true })
      champ.select()
      return
    }
    const corps = document.createElement('div')
    corps.className = 'pel-menu-corps'
    corps.setAttribute('role', 'none')
    const perso = estPerso(id)
    if (perso) {
      this.rangeeMenu(corps, 'Renommer', () => {
        this.menuPage = 'nom'
        this.construireMenuBib()
        this.menuPose?.actualiser()
      })
    }
    this.rangeeMenu(corps, 'Dupliquer', () => {
      this.fermerMenuBib(false)
      if (this.prendre(id)) this.focaliserCarte(this.dupliquerBrosse())
    }, 'Une copie réglable, dans Mes brosses')
    this.rangeeMenu(corps, 'Partager', () => {
      this.fermerMenuBib(false)
      if (!this.prendre(id)) return
      this.focaliserCarte(id)
      void this.exporterBrosses('brosse').then((r) => {
        if (!r.ok && r.refus !== null) this.annoncer(r.refus)
      })
    }, `Un fichier ${EXT_BROSSE}`)
    this.rangeeMenu(corps, 'Réinitialiser', () => {
      this.fermerMenuBib(false)
      if (!this.prendre(id)) return
      this.focaliserCarte(id)
      // Le succès se DIT (leçon n°64) : un retour à l'origine ne se voit guère.
      if (this.estUsine()) this.annoncer(`« ${nom} » est déjà d’origine`)
      else {
        this.reinitialiserBrosse()
        this.annoncer(`« ${nom} » réinitialisée`)
      }
    }, perso ? 'Revenir aux réglages de sa création' : 'Revenir aux réglages d’usine')
    if (perso) {
      // Supprimer, en DEUX TEMPS : le premier tap arme (rouge cerné, 4 s), le
      // second supprime — l'historique ne couvre pas la bibliothèque.
      const sup = this.rangeeMenu(corps, 'Supprimer', () => {
        if (this.menuSuppr) {
          this.fermerMenuBib(true)
          const msg = this.supprimerBrosse(id)
          if (msg !== null) this.annoncer(msg)
          return
        }
        this.menuSuppr = true
        sup.textContent = 'Confirmer la suppression'
        sup.classList.add('arme')
        this.menuSupprTimer = setTimeout(() => {
          this.menuSupprTimer = null
          this.menuSuppr = false
          sup.textContent = 'Supprimer'
          sup.classList.remove('arme')
        }, SUPPR_ARME_MS)
      }, 'Les traits déjà posés avec elle ne changent pas')
      sup.classList.add('danger')
    }
    m.appendChild(corps)
    m.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
  }

  /**
   * COÛT de la dernière passe — deux `performance.now()` et deux affectations,
   * une fois par frame AU PLUS et popover OUVERT seulement. C'est la même
   * décision que le compteur du bloc d'essai : un budget qu'on ne peut pas lire
   * est un budget qu'on ne tiendra pas.
   *
   * ⚠️ C'EST UN CHIFFRE QUE LE CODE SE DÉCLARE À LUI-MÊME. Il vaut comme
   * corroboration, jamais comme preuve : ce qui gate au banc est l'observation
   * de RENDU (les seize tuiles portent de l'encre à la première frame après
   * l'ouverture). Les deux ensemble disent quelque chose ; celui-ci seul, non.
   */
  private vignettePasseMs = 0
  private vignettePasseN = 0
  coutVignettes(): { ms: number; n: number } {
    return { ms: this.vignettePasseMs, n: this.vignettePasseN }
  }

  private dessinerVignettes(): void {
    if (popoverOuvert !== 'brosses') return
    // La carte Gomme d'abord (TG) : sous la gomme, les cartes des brosses sont
    // cachées et la boîte commune ci-dessous ne se lit pas. Le MÊME rendu que
    // l'aperçu du Studio, dans sa propre toile ; une toile pas encore posée
    // (boîte nulle) reste sale et se rattrape au reflet suivant.
    if (this.gommeSale && this.tool === 'eraser' && this.vignetteGomme !== null) {
      if (this.peindreApercu(this.vignetteGomme, this.encreGomme(), true)) {
        this.gommeSale = false
        this.boiteGomme = boiteToile(this.vignetteGomme)
      }
    }
    // Toutes les toiles ont la même boîte (la feuille) ; on la lit sur une carte
    // MONTRÉE (TL) — celles des autres rayons sont cachées, et se peignent quand
    // même : une toile garde ses pixels hors de l'affichage.
    let r: DOMRect | null = null
    for (const v of this.vignettes.values()) {
      const q = v.getBoundingClientRect()
      if (q.width >= 1 && q.height >= 1) {
        r = q
        break
      }
    }
    if (r === null) return
    const dpr = window.devicePixelRatio || 1
    const pw = Math.round(r.width * dpr)
    const ph = Math.round(r.height * dpr)
    // Taille CSS RE-DÉRIVÉE de la taille en pixels d'appareil, et non l'inverse
    // — la leçon n°50 du bloc d'essai, mot pour mot : `Math.round` a pu
    // déplacer le bord d'un demi-pixel, et c'est cette taille-là qui doit
    // servir de repère aux deux bouts du `drawImage`, sinon chaque report
    // rééchantillonne d'un demi-pixel et floute.
    const w = pw / dpr
    const h = ph / dpr
    const boite = pw + 'x' + ph
    if (boite !== this.vignetteBoite) {
      this.vignetteBoite = boite
      this.toutesVignettesSales()
    }
    if (this.vignettesSales.size === 0) return
    const pts = gesteVignette(w, h)
    const toile = toileVignette(pw, ph, dpr)
    if (toile === null) return
    const t0 = performance.now()
    for (const kind of this.vignettesSales) this.peindreVignette(kind, pts, w, h, pw, ph, dpr, toile)
    this.vignettePasseN = this.vignettesSales.size
    this.vignettePasseMs = performance.now() - t0
    this.vignettesSales.clear()
  }

  private peindreVignette(
    kind: IdBrosse,
    pts: number[][],
    w: number,
    h: number,
    pw: number,
    ph: number,
    dpr: number,
    toile: CanvasRenderingContext2D,
  ): void {
    const cnv = this.vignettes.get(kind)
    if (cnv === undefined) return
    this.peindreTrace(cnv, kind, this.encreVignette(kind), pts, w, h, pw, ph, dpr, toile)
  }

  /**
   * L'APERÇU DE LA BROSSE COURANTE dans la nav du Studio plein écran (UI-2) —
   * le MÊME rendu qu'une tuile de la bibliothèque (`peindreTrace` : même geste
   * en S, même courbe de pression PAR BROSSE, même toile de travail, même flou
   * du trait doux), dans la boîte que la feuille donne à `cnv`. Gomme comprise
   * (`brushParams('eraser')` est un vrai profil). Faux, et toile vidée, pour un
   * outil qui n'a pas de trait (sélection) : l'aperçu ne montre alors rien
   * plutôt qu'un trait qui n'existe pas.
   *
   * Appelée par le Studio OUVERT, sur un rAF à un coup armé par un réglage —
   * jamais par frame, jamais pendant un trait (le Studio couvre le canvas).
   */
  peindreApercu(cnv: HTMLCanvasElement, encre: string, formePropre = false): boolean {
    const r = cnv.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) return false
    const dpr = window.devicePixelRatio || 1
    const pw = Math.round(r.width * dpr)
    const ph = Math.round(r.height * dpr)
    // Même re-dérivation que `dessinerVignettes` (leçon n°50).
    const w = pw / dpr
    const h = ph / dpr
    if (estOutilSelection(this.tool)) {
      cnv.getContext('2d')?.clearRect(0, 0, cnv.width, cnv.height)
      return false
    }
    const toile = toileVignette(pw, ph, dpr)
    if (toile === null) return false
    this.peindreTrace(cnv, this.tool as IdBrosse | 'eraser', encre, gesteVignette(w, h), w, h, pw, ph, dpr, toile, formePropre)
    return true
  }

  /** L'encre de la carte Gomme : celle d'une carte allumée quand la gomme garde
   * sa forme à elle, celle d'une carte éteinte quand elle en emprunte une. */
  private encreGomme(): string {
    return this.formeGomme() === null ? jeton('sur-accent') : jeton('texte')
  }

  /** Le corps d'une vignette, peint dans `cnv` — UN code pour les tuiles et
   * pour l'aperçu du Studio (leçon n°66 : deux copies divergent). */
  private peindreTrace(
    cnv: HTMLCanvasElement,
    kind: IdBrosse | 'eraser',
    encre: string,
    pts: number[][],
    w: number,
    h: number,
    pw: number,
    ph: number,
    dpr: number,
    toile: CanvasRenderingContext2D,
    formePropre = false,
  ): void {
    if (cnv.width !== pw || cnv.height !== ph) {
      cnv.width = pw
      cnv.height = ph
    }
    const g = cnv.getContext('2d')
    if (g === null) return
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, w, h)
    const p = this.brushParams(kind, formePropre)
    /**
     * `simulatePressure: false` — les points du geste PORTENT leur pression, il
     * n'y a rien à simuler. Le laisser à la valeur du moteur ferait pire que
     * doubler : `simulatePressure` JETTE le canal du point pour une récurrence
     * vitesse→largeur (cf. `stepSimPressure`), et les seize vignettes
     * montreraient alors la même chose — la réponse à la pression, qui est LA
     * différence entre un traceur et un fusain, ne se verrait plus.
     *
     * `brushParams` le laisse déjà à `false` (c'est `makeBrush` qui l'écrase,
     * lui seul connaissant le type de pointeur) : on l'écrit quand même, parce
     * que la vignette ne doit pas dépendre d'un défaut posé pour un autre
     * appelant.
     */
    /**
     * LA COURBE DE PRESSION DE **CETTE** BROSSE, appliquée au geste partagé —
     * cf. « BORNE 1 » en tête de fichier pour ce que `shapePressure` aurait
     * cassé ici. On copie plutôt que de transformer en place : `GESTE_VIGNETTE`
     * est le geste COMMUN aux seize, l'écraser ferait porter à la deuxième
     * tuile la courbe de la première (et à la troisième la composition des
     * deux). Seize copies de vingt-deux points, une fois par passe de peinture,
     * hors chemin chaud.
     */
    const courbes = pts.map((q) => [q[0]!, q[1]!, shapePressureDe(kind, q[2]!)])
    const geo = tessellateStroke(courbes, { ...p.geo, simulatePressure: false })
    if (geo.indexCount === 0) return
    toile.clearRect(0, 0, w, h)
    toile.fillStyle = encre
    peindreGeometrie(toile, geo)
    g.globalAlpha = p.alpha
    /**
     * TRAIT DOUX (D1) : la vignette est un canvas 2D, qui ne sait peindre qu'un
     * ruban NET — sans ceci elle mentirait sur l'Aérographe (leçon n°54, la
     * vignette est une sonde). Un flou gaussien proportionnel à la part douce du
     * rayon en donne l'IDÉE, pas la mesure : la vraie vignette d'une brosse à
     * couverture passera par le pipeline WebGL (spec § 3.5, « Vignettes »).
     */
    const doux = p.geo.couverture
    if (doux !== undefined) g.filter = `blur(${((1 - doux.durete) * p.size * 0.25).toFixed(1)}px)`
    g.drawImage(toile.canvas, 0, 0, w, h)
    g.filter = 'none'
    g.globalAlpha = 1
  }

  /** Persistance de la mémoire. Écrite AU TAP et non à un repos différé : un
   * emplacement ne s'enregistre ni ne s'oublie pendant un glissement, il n'y a
   * donc jamais deux écritures d'affilée à éviter (c'est la seule raison
   * d'exister des marques `sale` des quatre autres modèles). */
  private savePresets(): void {
    // La mémoire d'une brosse PERSO voyage avec sa définition (L1), pas ici.
    if (estPerso(this.tool)) {
      this.persisterPerso(this.tool)
      return
    }
    try {
      const o: Record<string, Array<Preset | null>> = {}
      for (const k of CLES_PRESET) {
        if (this.presets[k].some((p) => p !== null)) o[k] = this.presets[k]
      }
      localStorage.setItem(LS_PRESETS, JSON.stringify({ v: 1, outils: o }))
    } catch {
      // navigation privée, quota : la mémoire vit le temps de la session
    }
  }

  /**
   * Relecture DÉFENSIVE, même règle qu'en 4.4/4.5/4.6/4.7 : un emplacement est
   * accepté ENTIER ou pas du tout. Chaque nombre est borné par le modèle (jamais
   * par le DOM) puis ramené sur la grille du curseur — un stockage édité à la
   * main ne doit pas produire un réglage que l'interface ne sait pas afficher
   * (deux états pour une valeur, le piège que `surGrille` a déjà fermé une fois).
   * La courbe passe par le validateur de `pressure.ts` lui-même.
   */
  private loadPresets(): void {
    try {
      const brut = localStorage.getItem(LS_PRESETS)
      if (brut === null) return
      const o = JSON.parse(brut) as { outils?: Record<string, unknown> }
      if (o.outils === undefined || o.outils === null) return
      for (const cle of CLES_PRESET) {
        const liste = o.outils[cle]
        if (!Array.isArray(liste)) continue
        for (let i = 0; i < PRESETS_N && i < liste.length; i++) {
          const p = this.relirePreset(liste[i], cle)
          if (p !== null) this.presets[cle][i] = p
        }
      }
    } catch {
      // JSON invalide : on garde une mémoire vide
    }
  }

  private relirePreset(brut: unknown, cle: ClePreset): Preset | null {
    if (brut === null || typeof brut !== 'object') return null
    const o = brut as {
      base?: unknown
      courbe?: unknown
      dyn?: unknown
      stab?: unknown
      tilt?: unknown
      couleur?: unknown
    }
    if (o.base === null || typeof o.base !== 'object') return null
    const b = o.base as Record<string, unknown>
    const d = cle === 'eraser' ? ERASER_DEF : BRUSHES[cle]
    const nb = (v: unknown, min: number, max: number, step: number): number | null => {
      const x = Number(v)
      if (!Number.isFinite(x) || x < min || x > max) return null
      return surGrille(x, min, max, step)
    }
    const size = nb(b.size, d.min, d.max, d.step)
    const opacity = nb(b.opacity, OPACITE_DEF.min, OPACITE_DEF.max, OPACITE_DEF.step)
    const streamline = nb(b.streamline, LISSAGE_DEF.min, LISSAGE_DEF.max, LISSAGE_DEF.step)
    const taperStart = nb(b.taperStart, TAPER_DEF.min, TAPER_DEF.max, TAPER_DEF.step)
    const taperEnd = nb(b.taperEnd, TAPER_DEF.min, TAPER_DEF.max, TAPER_DEF.step)
    const taperTip = nb(b.taperTip, POINTE_DEF.min, POINTE_DEF.max, POINTE_DEF.step)
    // GRAIN (8.9) : ABSENT des enregistrements d'avant la tranche, et son
    // absence est LÉGITIME — on retombe sur zéro, qui est l'usine. Un `?? 0`
    // plutôt qu'un refus : un réglage neuf ne doit jamais faire jeter la
    // mémoire de brosse de quelqu'un (leçon n°80).
    // ⚠️ « zéro, qui est l'usine » ne vaut que pour les emplacements SANS champ
    // `grain`, qui datent d'avant 8.9 : les seuls outils d'alors — les quatre
    // brosses historiques et la gomme — ont tous zéro en usine. B2 a fait
    // ensuite du grain une décision PAR BROSSE ; le jour où l'un de ces
    // enregistrements pourrait porter une brosse grainée, ce zéro devrait
    // devenir `USINE[cle].grain`. Inatteignable aujourd'hui, dit plutôt que su.
    const grain = b.grain === undefined ? 0 : nb(b.grain, GRAIN_DEF.min, GRAIN_DEF.max, GRAIN_DEF.step)
    // DURETÉ (D1) : absente des emplacements d'avant la tranche — l'USINE de la
    // brosse, cette fois (une brosse à couverture n'est pas nette d'usine), et
    // jamais un rejet (leçon n°80).
    const durete = b.durete === undefined ? USINE[cle].durete : nb(b.durete, DURETE_DEF.min, DURETE_DEF.max, DURETE_DEF.step)
    // L'OPACITÉ (D2), même politique que la dureté : absente = l'usine (le
    // neutre), présente mais illisible = rejet de l'emplacement entier.
    const u = USINE[cle]
    const opaPression = b.opaPression === undefined ? u.opaPression : nb(b.opaPression, OPA_PRESSION_DEF.min, OPA_PRESSION_DEF.max, OPA_PRESSION_DEF.step)
    const opaVitesse = b.opaVitesse === undefined ? u.opaVitesse : nb(b.opaVitesse, OPA_VITESSE_DEF.min, OPA_VITESSE_DEF.max, OPA_VITESSE_DEF.step)
    const fonduDebut = b.fonduDebut === undefined ? u.fonduDebut : nb(b.fonduDebut, TAPER_DEF.min, TAPER_DEF.max, TAPER_DEF.step)
    const fonduFin = b.fonduFin === undefined ? u.fonduFin : nb(b.fonduFin, TAPER_DEF.min, TAPER_DEF.max, TAPER_DEF.step)
    const attenuation = b.attenuation === undefined ? u.attenuation : nb(b.attenuation, ATTENUATION_DEF.min, ATTENUATION_DEF.max, ATTENUATION_DEF.step)
    if (
      size === null ||
      opacity === null ||
      streamline === null ||
      taperStart === null ||
      taperEnd === null ||
      taperTip === null ||
      grain === null ||
      durete === null ||
      opaPression === null ||
      opaVitesse === null ||
      fonduDebut === null ||
      fonduFin === null ||
      attenuation === null
    )
      return null
    // La dynamique et les trois stabilisations passent par la MÊME grille que
    // leur curseur (`DYN_DEF`/`STAB_DEF`, au modèle depuis cette tranche) : une
    // valeur hors grille afficherait un nombre et en porterait un autre.
    const dyn = nb(o.dyn, DYN_DEF.min, DYN_DEF.max, DYN_DEF.step)
    if (dyn === null) return null
    if (!Array.isArray(o.stab) || o.stab.length !== 3) return null
    const stab = o.stab.map((x) => nb(x, STAB_DEF.min, STAB_DEF.max, STAB_DEF.step))
    if (stab.some((x) => x === null)) return null
    /**
     * INCLINAISON (4.13). ABSENTE = l'usine, et non un rejet : un emplacement
     * enregistré avant cette tranche est parfaitement valide, il décrivait une
     * brosse sans inclinaison. PRÉSENTE mais illisible = rejet de l'emplacement
     * ENTIER, comme pour les autres — un demi-rappel serait pire qu'aucun.
     */
    let tilt: [number, number] = [0, TILT_SEUIL_USINE]
    if (o.tilt !== undefined) {
      if (!Array.isArray(o.tilt) || o.tilt.length !== 2) return null
      const ta = nb(o.tilt[0], TILT_DEF.min, TILT_DEF.max, TILT_DEF.step)
      const ts = nb(o.tilt[1], TILT_SEUIL_DEF.min, TILT_SEUIL_DEF.max, TILT_SEUIL_DEF.step)
      if (ta === null || ts === null) return null
      tilt = [ta, ts]
    }
    /**
     * DYNAMIQUE DE COULEUR (T9). Même politique que l'inclinaison, avec une
     * tolérance de plus : un enregistrement plus COURT que `CANAUX` (écrit
     * avant l'ajout d'un canal) garde l'usine sur ce qui manque au lieu d'être
     * rejeté, tandis qu'une valeur PRÉSENTE mais illisible rejette
     * l'emplacement entier — un demi-rappel serait pire qu'aucun. C'est la
     * moitié RELECTURE de la persistance, celle qui manquait au tilt de la
     * 4.13 et qui perdait le réglage en silence (leçon n°80).
     */
    const couleur = couleurUsine()
    if (o.couleur !== undefined) {
      if (!Array.isArray(o.couleur)) return null
      for (let i = 0; i < CANAUX.length && i < o.couleur.length; i++) {
        const v = nb(o.couleur[i], CD_DEF.min, CD_DEF.max, CD_DEF.step)
        if (v === null) return null
        couleur[i] = v
      }
    }
    const courbe = relireCourbe(o.courbe, 'brosse')
    if (courbe === null) return null
    const lie = b.taperLie === true
    const base: BrushSettings = {
      size,
      opacity,
      pressure: b.pressure !== false,
      streamline,
      taperStart,
      // Invariant du lien rétabli au chargement, comme dans `loadTaper` : un
      // stockage où les deux longueurs diffèrent alors que le lien est actif
      // est un état que l'interface ne sait pas représenter.
      taperEnd: lie ? taperStart : taperEnd,
      taperTip,
      taperLie: lie,
      // Énumération INFALSIFIABLE (4.8) : rien d'exotique n'atteint le
      // tessellateur.
      tip: b.tip === 'flat' ? 'flat' : 'round',
      grain,
      durete,
      opaPression,
      opaVitesse,
      fonduDebut,
      fonduFin,
      attenuation,
    }
    /**
     * GARDE DE COMPLÉTUDE — le dernier site de la mémoire qui ÉNUMÈRE.
     *
     * SECONDE LIGNE, et il faut le dire : le littéral ci-dessus est typé
     * `BrushSettings`, donc un réglage AJOUTÉ à la structure y est déjà réclamé
     * par le compilateur (mesuré à l'épreuve du champ témoin : `tsc` a nommé ce
     * site). Ce garde attrape ce que le typage ne voit pas — un champ rendu
     * OPTIONNEL, ou une construction qui cesserait un jour d'être un littéral.
     *
     * Et il ne PUNIT PAS l'utilisateur : un emplacement enregistré ne se jette
     * pas parce qu'un développeur a oublié une ligne. Le champ manquant prend
     * sa valeur d'USINE, l'emplacement survit, et l'omission est NOMMÉE en
     * console — c'est le développeur qu'il s'agit d'avertir, pas le dessinateur
     * qu'il s'agit de dépouiller.
     */
    const usine = USINE[cle] as unknown as Record<string, unknown>
    const plat = base as unknown as Record<string, unknown>
    for (const k in usine) {
      if (k in plat) continue
      console.warn(`[encre] mémoire de brosse : réglage « ${k} » absent de la relecture — valeur d'usine appliquée`)
      plat[k] = usine[k]
    }
    /**
     * SECONDE GARDE DE COMPLÉTUDE — celle des FRÈRES de `base`, et c'est elle
     * qui manquait. La première ne surveille que l'intérieur de `BrushSettings` ;
     * `courbe`, `dyn`, `stab` et `tilt` vivent À CÔTÉ, et rien ne les
     * réclamait ici. Résultat mesuré : l'inclinaison était capturée, écrite sur
     * le disque, et **jamais relue** — un emplacement enregistré perdait son
     * réglage au rechargement, en silence.
     *
     * `PRESET_COMPLET` est typé `Required<Preset>` : le compilateur exige donc
     * qu'un frère AJOUTÉ demain y soit listé, et ce balayage le NOMME s'il
     * manque à la relecture. Même politique que la garde de `base` : le champ
     * absent prend sa valeur d'usine, l'emplacement SURVIT, et c'est le
     * développeur qu'on avertit — jamais le dessinateur qu'on dépouille.
     */
    const sortie: Preset = {
      base,
      courbe: courbe.map((n) => [n.x, n.y]),
      dyn,
      stab: [stab[0]!, stab[1]!, stab[2]!],
      tilt,
      couleur,
    }
    const platSortie = sortie as unknown as Record<string, unknown>
    const ref = PRESET_COMPLET as unknown as Record<string, unknown>
    for (const k in ref) {
      if (k in platSortie) continue
      console.warn(
        `[encre] mémoire de brosse : « ${k} » n'est pas relu — valeur d'usine appliquée`,
      )
      platSortie[k] = ref[k]
    }
    return sortie
  }

  /**
   * AUTO-TEST de la mémoire (`__encre.presets()`), et il ferme la classe du
   * « champ oublié » autrement qu'à la relecture : `capturer` recopie la
   * structure d'un bloc (donc tout champ ajouté à `BrushSettings` y entre seul),
   * mais `appliquer` doit ÉNUMÉRER — c'est là qu'un champ neuf se perdrait en
   * silence. Le test fait un aller-retour complet par les VRAIS setters et
   * nomme les champs qui ne sont pas revenus.
   *
   * L'instrument ne laisse pas le moteur dans son état de mesure (leçon n°46) :
   * l'état d'origine est réappliqué dans le `finally`, par le même chemin.
   */
  presetSelfTest(): {
    outil: string
    applicable: boolean
    /** Champs qui ne sont PAS revenus après l'aller-retour — doit être vide. */
    perdus: string[]
    /**
     * Champs que les états d'essai ont réellement DÉPLACÉS. Sans cette liste,
     * un aller-retour « réussi » ne prouverait rien : un champ que personne
     * n'écrit revient tout seul.
     */
    bouges: string[]
    /**
     * Le complément, NOMMÉ : ce que le test n'a pas su faire bouger. C'est là
     * qu'atterrit un réglage qu'`appliquer` aurait oublié — un « rien de
     * perdu » sur une liste incomplète n'est pas une preuve. Attendu : vide sur
     * une brosse, `['opacity', 'grain']` sur la GOMME (elle n'a ni opacité
     * réglable ni grain — contrat, pas échec). Depuis D1, `durete` s'y ajoute
     * sur toute brosse RUBAN et sur la gomme (le setter la refuse hors d'une
     * brosse à couverture — contrat, pas échec). C'est cette liste qui a nommé le
     * grain quand il manquait à `appliquer` : il y figurait pour TOUS les
     * outils, brosses comprises.
     */
    nonExerces: string[]
    restaure: boolean
  } {
    const avant = this.capturer()
    if (avant === null)
      return { outil: this.tool, applicable: false, perdus: [], bouges: [], nonExerces: [], restaure: true }
    const d = this.tool === 'eraser' ? ERASER_DEF : this.defDe(this.tool as IdBrosse)
    /**
     * DEUX états d'essai, et il en faut deux. Le premier pousse chaque champ
     * ailleurs, lien DÉFAIT — c'est la seule façon d'exercer deux longueurs de
     * fuseau DIFFÉRENTES. Le second ne bouge que le lien : sous lien, les deux
     * longueurs sont contraintes égales, donc un unique essai ne pouvait pas
     * couvrir les deux à la fois. Mesuré : sans le second, `taperLie` ne
     * figurait pas dans `bouges` — le test aurait déclaré « rien de perdu » sur
     * un champ que personne n'avait déplacé.
     */
    const essais: Preset[] = [
      {
        base: {
          size: avant.base.size === d.max ? d.min : d.max,
          opacity: avant.base.opacity === 1 ? 0.5 : 1,
          pressure: !avant.base.pressure,
          streamline: avant.base.streamline === LISSAGE_DEF.max ? LISSAGE_DEF.min : LISSAGE_DEF.max,
          taperStart: avant.base.taperStart === 2 ? 1 : 2,
          taperEnd: avant.base.taperEnd === 1.5 ? 0.5 : 1.5,
          taperTip: avant.base.taperTip === 0.5 ? 0.25 : 0.5,
          taperLie: false,
          tip: avant.base.tip === 'flat' ? 'round' : 'flat',
          grain: avant.base.grain === 0.5 ? 0.25 : 0.5,
          durete: avant.base.durete === 0.5 ? 0.25 : 0.5,
          // L'opacité (D2) : cinq valeurs DISTINCTES, pour qu'une permutation se voie.
          opaPression: avant.base.opaPression === 0.6 ? 0.3 : 0.6,
          opaVitesse: avant.base.opaVitesse === -0.4 ? 0.4 : -0.4,
          fonduDebut: avant.base.fonduDebut === 1.2 ? 0.7 : 1.2,
          fonduFin: avant.base.fonduFin === 1.7 ? 0.9 : 1.7,
          attenuation: avant.base.attenuation === 0.35 ? 0.15 : 0.35,
        },
        courbe: [
          [0, 0],
          [0.5, 0.9],
          [1, 1],
        ],
        dyn: avant.dyn === 0.5 ? -0.5 : 0.5,
        stab: [0.4, 0.6, 0.2],
        // Les DEUX valeurs déplacées : un essai qui ne bougerait que
        // l'amplitude laisserait le seuil dans `nonExerces`, donc non prouvé.
        tilt: [(avant.tilt?.[0] ?? 0) === 0.5 ? 0.25 : 0.5, (avant.tilt?.[1] ?? 45) === 30 ? 60 : 30],
        // Les SIX canaux déplacés, chacun vers une valeur qui lui est propre :
        // un essai qui les pousserait tous à la même valeur ne verrait pas deux
        // canaux permutés par `appliquer`.
        couleur: CANAUX.map((_, i) => {
          const c = ((i + 1) * 5) / 100
          return (avant.couleur?.[i] ?? 0) === c ? c + 0.5 : c
        }),
      },
      {
        base: { ...avant.base, taperLie: !avant.base.taperLie },
        courbe: avant.courbe.map((n) => [n[0]!, n[1]!]),
        dyn: avant.dyn,
        stab: [avant.stab[0], avant.stab[1], avant.stab[2]],
        tilt: [avant.tilt?.[0] ?? 0, avant.tilt?.[1] ?? TILT_SEUIL_USINE],
        couleur: (avant.couleur ?? couleurUsine()).slice(),
      },
    ]
    /**
     * Vue plate et comparable d'un instantané, DÉRIVÉE de la structure. Une
     * énumération ici aurait eu l'angle mort exact que ce test prétend fermer :
     * un treizième réglage ajouté à `BrushSettings` serait capturé (recopie en
     * bloc), oublié par `appliquer` (qui, lui, énumère) — et invisible au test.
     * L'étalement le fait apparaître TOUT SEUL dans `nonExerces`.
     */
    const champs = (p: Preset): Record<string, unknown> => ({
      ...p.base,
      dyn: p.dyn,
      stab: p.stab.join(','),
      courbe: p.courbe.map((n) => n.join(':')).join(' '),
      tilt: (p.tilt ?? [0, TILT_SEUIL_USINE]).join(','),
      couleur: (p.couleur ?? couleurUsine()).join(','),
    })
    try {
      const a = champs(avant)
      const bouges = new Set<string>()
      const perdus = new Set<string>()
      for (const essai of essais) {
        this.appliquer(essai)
        const m = champs(this.capturer()!)
        for (const k of Object.keys(a)) if (a[k] !== m[k]) bouges.add(k)
        this.appliquer(avant)
        const apres = champs(this.capturer()!)
        for (const k of Object.keys(a)) if (a[k] !== apres[k]) perdus.add(k)
      }
      return {
        outil: this.tool,
        applicable: true,
        perdus: [...perdus],
        bouges: [...bouges],
        nonExerces: Object.keys(a).filter((k) => !bouges.has(k)),
        restaure: perdus.size === 0,
      }
    } finally {
      this.appliquer(avant)
    }
  }

  /** Pression → épaisseur. Sortie unique du bouton du popover ET du Studio. */
  togglePressure(): void {
    const s = this.reglagesCourants()
    if (s === null) return
    s.pressure = !s.pressure
    /**
     * ⚠️ B3 : LA MARQUE D'ÉCRITURE, comme chez les quatre autres écrivains de
     * `BrushSettings` (`setFacet`, `setTaper`, `setGrain`, `setTip`) — ce
     * bouton était le seul de la famille à ne pas la lever. `saveReglages`
     * sérialise pourtant `pression`, mais `flushTaper` sortait à sa première
     * ligne — une bascule de pression ne partait donc JAMAIS SEULE sur le
     * disque : elle n'y arrivait que portée par une autre écriture (taille,
     * effilage, grain, embout), qui, elle, levait le drapeau — sinon elle était
     * perdue au rechargement.
     */
    this.taperSale = true
    this.refreshControls()
    this.changed()
  }

  setEraserMode(mode: 'pixel' | 'stroke'): void {
    this.eraserMode = mode
    // Persisté (bloc 7, gomme comme Procreate), comme la portée et l'échelle :
    // une bascule se tape, l'écriture est immédiate.
    ecrireLs(LS_ERASER_MODE, mode === 'stroke' ? 'trait' : 'pixel')
    // `refreshControls` recopie TOUT le modèle de la gomme, bandeau et résumé
    // compris, et le Studio suit par ses reflets (l'échelle atténuée sous
    // « Pixel », A20) — rien à écrire ici.
    this.refreshControls()
    this.changed()
  }

  /** Relecture DÉFENSIVE du mode : rien ou une valeur inconnue ⇒ « Pixel », le
   * défaut de toujours, et l'inconnu se NOMME (même règle que la portée). */
  private loadEraserMode(): void {
    const brut = lireLs(LS_ERASER_MODE)
    if (brut === null) return
    if (brut === 'trait') this.eraserMode = 'stroke'
    else if (brut !== 'pixel') console.warn(`[encre] mode de gomme inconnu au stockage : « ${brut} » — Pixel`)
  }

  /**
   * LA BROSSE DONT LA GOMME EMPRUNTE LA FORME (bloc 7), VALIDÉE à chaque
   * lecture : `null` — la carte Gomme — s'il n'y en a pas, ou si elle n'existe
   * pas (encore) — perso supprimée, base des perso pas encore chargée — ou n'a
   * plus de carte (`tuileCachee`). Un état qu'on ne voit pas ne décide rien :
   * aucune remise à zéro à tenir dans les sorties, la lecture suffit. Lue au
   * posé (`brushParams`), aux reflets et à l'anneau ; jamais par point.
   */
  formeGomme(): IdBrosse | null {
    const x = this.eraserBrush
    return x !== null && this.existe(x) && !this.tuileCachee(x) ? x : null
  }

  /**
   * L'embout de la gomme : le sien (carte Gomme), ou ROND sous une forme
   * empruntée — TOUJOURS, même d'une carte plate (Marqueur, Surligneur…). Une
   * bande à cap carré ne se découpe pas (`contourDeBande` ne sait que l'embout
   * rond : le refus « embout plat » de `planifierGomme` la garde), et une bande
   * gardée n'efface rien à l'export vectoriel (`vectoriel.ts` : « encre NON
   * GOMMÉE », mesuré au PDF) : à un tap de distance, une gomme plate n'aurait
   * jamais gommé un PDF. Le reste de la forme (fuseaux, pointe, pression,
   * lissage) passe ; la note de `boutArrondi` le dit. Sans allocation : l'anneau
   * le lit.
   */
  private tipGomme(formePropre = false): 'round' | 'flat' {
    const x = formePropre ? null : this.formeGomme()
    return x === null ? this.eraserSettings.tip : 'round'
  }

  /** La carte empruntée est-elle PLATE (son embout arrondi sous la gomme) ? Un
   * trait doux est rond par construction : il n'a rien à arrondir. */
  private boutArrondi(): boolean {
    const x = this.formeGomme()
    return x !== null && this.defDe(x).couverture === undefined && this.reglagesDe(x).tip === 'flat'
  }

  /**
   * SEUL ÉCRIVAIN de la brosse de la gomme — le tap d'une carte sous la gomme
   * (`null` : la carte Gomme). Ni l'outil, ni la dernière brosse, ni les
   * récentes, ni `LS_BROSSE_ACTIVE` : la brosse de peinture ne bouge pas. Une
   * brosse sans carte est refusée (rien ne pourrait la montrer allumée).
   */
  setEraserBrush(id: IdBrosse | null): void {
    if (id !== null && (!this.existe(id) || this.tuileCachee(id))) return
    this.eraserBrush = id
    ecrireLs(LS_ERASER_BROSSE, id ?? 'gomme')
    this.peindreCartesActives()
    this.refreshControls()
    this.changed()
  }

  /** Relecture de la brosse de la gomme : « gomme », rien ou une valeur qui n'est
   * pas un id de brosse ⇒ la carte Gomme. Une perso est gardée telle quelle — la
   * base des perso répond plus tard, `formeGomme` la valide à chaque lecture. */
  private loadEraserBrush(): void {
    const brut = lireLs(LS_ERASER_BROSSE)
    if (brut === null || brut === 'gomme') return
    if (estPerso(brut) || estMoteur(brut)) this.eraserBrush = brut
    else console.warn(`[encre] brosse de gomme inconnue au stockage : « ${brut.slice(0, 40)} » — carte Gomme`)
  }

  /** SEUL écrivain de la portée de la gomme (T16) — les deux boutons et la
   * relecture du stockage passent par ici, donc l'indicateur ne peut pas
   * diverger du modèle (doctrine 4.9). Écriture disque immédiate : une bascule
   * se tape, elle ne se glisse pas (même raison que `setSelMode`). */
  setEraserAllLayers(tous: boolean): void {
    this.eraserAllLayers = tous
    this.saveEraserScope()
    this.refreshControls()
    this.changed()
  }

  private saveEraserScope(): void {
    try {
      localStorage.setItem(LS_ERASER_SCOPE, this.eraserAllLayers ? 'tous' : 'actif')
    } catch {
      // navigation privée, quota : la portée vit le temps de la session
    }
  }

  /** Relecture DÉFENSIVE : rien, une valeur d'une version future ou une chaîne
   * trafiquée ⇒ calque actif, la portée que Reda connaît depuis toujours. Une
   * gomme qui mordrait d'un coup TOUS les calques parce qu'un stockage est
   * illisible est exactement le refus déguisé de la leçon n°80 pris à l'envers :
   * ici le doute doit retomber du côté qui ne détruit rien, et il se NOMME. */
  private loadEraserScope(): void {
    try {
      const brut = localStorage.getItem(LS_ERASER_SCOPE)
      if (brut === null) return
      if (brut === 'tous') this.eraserAllLayers = true
      else if (brut !== 'actif') {
        console.warn(`[encre] portée de gomme inconnue au stockage : « ${brut} » — calque actif`)
      }
    } catch {
      // stockage inaccessible : défaut
    }
  }

  /** SEUL écrivain de la portée d'ÉCHELLE (A20) — les deux boutons et la
   * relecture du stockage passent par ici, donc l'indicateur ne peut pas
   * diverger du modèle (doctrine 4.9). Écriture disque immédiate : une bascule
   * se tape, elle ne se glisse pas (même raison que `setEraserAllLayers`). */
  setEraserEchelle(cette: boolean): void {
    this.eraserEchelle = cette
    this.saveEraserEchelle()
    this.refreshControls()
    this.changed()
  }

  private saveEraserEchelle(): void {
    try {
      localStorage.setItem(LS_ERASER_ECHELLE, this.eraserEchelle ? 'cette' : 'toutes')
    } catch {
      // navigation privée, quota : l'échelle vit le temps de la session
    }
  }

  /** Relecture DÉFENSIVE : rien, une valeur d'une version future ou une chaîne
   * trafiquée ⇒ toutes les échelles, le comportement que Reda connaît depuis
   * toujours. Le doute retombe ici du côté qui n'ÉPARGNE rien de neuf : un
   * stockage illisible ne doit pas changer ce qu'un geste destructif atteint,
   * ni dans un sens ni dans l'autre — une gomme qui cesserait soudain de mordre
   * la moitié du dessin serait tout aussi surprenante qu'une gomme qui mord
   * trop, et elle se nomme (même règle que la portée juste au-dessus). */
  private loadEraserEchelle(): void {
    try {
      const brut = localStorage.getItem(LS_ERASER_ECHELLE)
      if (brut === null) return
      if (brut === 'cette') this.eraserEchelle = true
      else if (brut !== 'toutes') {
        console.warn(`[encre] échelle de gomme inconnue au stockage : « ${brut} » — toutes les échelles`)
      }
    } catch {
      // stockage inaccessible : défaut
    }
  }

  /** SEUL écrivain du mode de sélection (T4) : les trois onglets et la
   * relecture du stockage passent par ici, donc l'indicateur ne peut pas
   * diverger du modèle. Écriture disque IMMÉDIATE — un onglet se tape, il ne se
   * glisse pas : il n'y a pas de rafale d'événements à amortir comme sur un
   * curseur (cf. `flushTaper`). */
  setSelMode(mode: SelMode): void {
    this.selMode = mode
    this.saveSelMode()
    this.refreshControls()
    this.changed()
  }

  private saveSelMode(): void {
    try {
      localStorage.setItem(LS_SELMODE, this.selMode)
    } catch {
      // navigation privée, quota : le mode vit le temps de la session
    }
  }

  /** Relecture DÉFENSIVE : rien, une clef inconnue, une valeur d'une version
   * future ou une chaîne trafiquée ⇒ lasso. Le mode par défaut est celui que
   * Reda connaît depuis la 3E ; un stockage illisible ne doit pas changer le
   * geste sous sa main sans que rien ne l'explique. */
  private loadSelMode(): void {
    try {
      const brut = localStorage.getItem(LS_SELMODE)
      if (brut === null) return
      if (SEL_MODES.some((m) => m.id === brut)) this.selMode = brut as SelMode
      else console.warn(`[encre] mode de sélection inconnu au stockage : « ${brut} » — lasso`)
    } catch {
      // stockage inaccessible : défaut
    }
  }

  /** REFLETS externes du même modèle (Brush Studio) : `refreshControls` les
   * appelle en fin de course. Un seul état, plusieurs reflets — jamais l'un qui
   * recopie l'autre. Appelé une fois à l'inscription pour partir juste. */
  onRefresh(fn: () => void): void {
    this.reflets.push(fn)
    fn()
  }
  private reflets: Array<() => void> = []

  /**
   * REVIENT À LA DERNIÈRE BROSSE — la sortie que `#btn-brosse` emprunte déjà
   * (`this.select(this.lastBrush, …)`), ouverte au clavier pour ⏎ (constat
   * n°30 : « valide les changements faits puis désélectionne automatiquement
   * la sélection pour revenir à la pointe »). Chez Procreate, taper un autre
   * outil — ou re-taper Transform — valide la transformation et en sort ; c'est
   * le même geste, rendu à la touche.
   *
   * Elle passe par `select` et pas à côté : c'est le SEUL endroit qui écrit
   * `this.tool`, re-pointe les tables par outil (pression, dynamique, stab,
   * inclinaison) et rappelle `onChange` — lequel vide la sélection dans
   * main.ts. Un second écrivain aurait laissé la moitié de cette liste derrière.
   */
  revenirALaBrosse(): void {
    this.select(this.lastBrush, this.changed)
  }

  /**
   * OUVRE L'OUTIL DE SÉLECTION SUR SA BARRE « Sélection » (T7, geste C.9).
   *
   * La porte des commandes qui PRODUISENT une sélection sans qu'on soit passé
   * par le lasso — aujourd'hui « Sélectionner le contenu » du menu d'un calque.
   * Reda : « quand je fais “sélectionner le contenu” dans un calque, normalement
   * l'outil sélection s'active ? ». Mesuré avant : non — l'outil restait la
   * brosse, la pastille S éteinte et les onglets de mode absents, alors que la
   * sélection, elle, existait. Une sélection vivante sous un outil qui ne sait
   * pas en parler est un état sans indicateur (règle UX de Reda).
   *
   * Elle passe par `choisirBarre`, SEUL écrivain de `selBarre` côté choix
   * (constat n°31) : cette entrée et les quatre existantes (les deux boutons,
   * `s`, `v`) rendent donc exactement le même état.
   */
  ouvrirSelection(): void {
    this.choisirBarre('selection', this.changed)
  }

  /** La même porte, vers la barre TRANSFORMATION (calque-image T5) : une photo
   * insérée arrive sélectionnée, transformation ouverte, comme dans Procreate. */
  ouvrirTransformation(): void {
    this.choisirBarre('transform', this.changed)
  }

  /**
   * CET OUTIL POSE-T-IL DE L'ENCRE ? Publique depuis la T7 : c'est exactement
   * l'ensemble qui atteint le latch `ligneArmee` de main.ts, donc la chaîne
   * d'Échap la lit pour ne défaire le mode ligne que là où il s'applique — là
   * où `refletsHorsOutil` l'AFFICHE. Une seconde définition de « pose d'encre »
   * divergerait au premier correctif appliqué à une seule (leçon n°79).
   */
  isBrush(): boolean {
    return this.tool !== 'eraser' && !estOutilSelection(this.tool)
  }

  /**
   * RE-POINTE LES TABLES D'ENTRÉE PAR OUTIL sur `kind` — courbe de pression
   * (4.4), dynamique (4.5), stabilisation (4.6), inclinaison (4.13), couleur
   * dynamique (T9) — et RIEN d'autre : ni `this.tool`, ni les boutons, ni
   * `onChange`. Cinq pointeurs, aucun recalcul.
   *
   * Sortie de `select` pour le BOUT GOMME DU STYLET (P0 n°4) : main.ts trace le
   * geste du bout gomme avec les réglages d'entrée de la GOMME sans changer
   * d'outil, puis rend ceux de `this.tool` au relâché. UNE liste pour les deux
   * appelants : une sixième table par outil ajoutée ici arrive aux deux sans
   * qu'on y pense (leçon n°66 — le second constructeur qu'on oublie).
   */
  repointerTables(kind: ToolKind): void {
    setPressureTool(kind)
    setDynamicsTool(kind) // même règle, même raison (4.5)
    setStabTool(kind) // idem (4.6)
    tiltOutil(estOutilSelection(kind) ? null : kind) // idem (4.13)
    cdOutil(estOutilSelection(kind) ? null : kind) // idem (vague 5, T9)
  }

  // ═══════════ BIBLIOTHÈQUE VIVANTE (moteur de brosses, L1) ═══════════

  /** Le MOTEUR d'une brosse : elle-même si elle est d'usine, celle dont elle
   * descend si elle est perso (le Stylo pour une perso inconnue — qui n'a pas pu
   * être choisie, `select` ne voit que des tuiles existantes). */
  private moteurDe(id: IdBrosse): BrushKind {
    if (!estPerso(id)) return id
    return this.perso.get(id)?.moteur ?? 'pen'
  }

  /** La définition d'usine qui BORNE et DÉCRIT une brosse — celle de son moteur
   * (course de taille, réponse à la pression, ruban ou couverture). Pour une
   * brosse d'usine : `BRUSHES[id]`, le chemin d'avant au champ près. */
  private defDe(id: IdBrosse): BrushDef {
    return BRUSHES[this.moteurDe(id)]
  }

  /**
   * Les réglages COURANTS d'une brosse. Une perso absente de la table (impossible
   * par construction : `ouvrirPerso` les pose avant qu'elle soit choisissable) est
   * RECRÉÉE depuis l'usine de son moteur et NOMMÉE — jamais un `undefined` qui
   * casserait le posé du trait suivant (leçon n°80 : on n'expulse pas le
   * dessinateur pour la ligne oubliée d'un développeur).
   */
  private reglagesDe(id: IdBrosse): BrushSettings {
    const s = this.settings[id]
    if (s !== undefined) return s
    console.warn(`[encre] brosse « ${id} » sans réglages — usine de son moteur appliquée`)
    const neuf = { ...USINE[this.moteurDe(id)] }
    this.settings[id] = neuf
    return neuf
  }

  /** Le nom COURT d'un outil (Studio, récentes, messages) ; celui qu'on a
   * donné à une brosse perso. */
  nomDe(id: ToolKind): string {
    if (estPerso(id)) return this.perso.get(id)?.nom ?? 'Brosse perso'
    return NOMS[id]
  }

  /** Le titre d'une TUILE (infobulle, `aria-label`) : celui de la table pour une
   * brosse d'usine — raccourci compris, et c'est lui que les bancs visent —, le
   * nom pour une perso. */
  private titreDe(id: IdBrosse): string {
    return estPerso(id) ? this.nomDe(id) : BRUSHES[id].title
  }

  /** La famille où la grille la range. Une perso relue avec une famille inconnue
   * (écrite par une version plus récente) va dans celle de son moteur. */
  private familleDe(id: IdBrosse): FamilleUsine {
    if (!estPerso(id)) return BRUSHES[id].famille
    const f = this.perso.get(id)?.famille ?? ''
    return estFamille(f) ? f : BRUSHES[this.moteurDe(id)].famille
  }

  /**
   * SA TUILE EST-ELLE CACHÉE ? — une brosse à COUVERTURE, d'usine ou perso, hors du
   * drapeau Expérimental (D1). LA règle de visibilité, dite UNE fois (leçon n°105) :
   * la grille (`ranger`), les récentes, `choisirBrosse`, la duplication et la chute
   * du drapeau la lisent tous ici — jamais un outil actif sans sa tuile.
   */
  private tuileCachee(id: IdBrosse): boolean {
    return !experimentalActif() && this.defDe(id).couverture !== undefined
  }

  /** Cette brosse existe-t-elle (encore) ? Une perso supprimée, non. */
  private existe(id: string): id is IdBrosse {
    return estPerso(id) ? this.perso.has(id) : estMoteur(id)
  }

  /**
   * LA BIBLIOTHÈQUE, en LECTURE (bancs, façade, la refonte P6) — chaque brosse
   * dans l'ordre d'affichage : par famille, l'usine puis les perso. Alloue : un
   * appel d'instrument, jamais par frame.
   */
  bibliotheque(): Array<{ id: IdBrosse; nom: string; titre: string; famille: string; moteur: BrushKind; usine: boolean; cachee: boolean }> {
    const out: Array<{ id: IdBrosse; nom: string; titre: string; famille: string; moteur: BrushKind; usine: boolean; cachee: boolean }> = []
    const ligne = (id: IdBrosse): void => {
      out.push({
        id, nom: this.nomDe(id), titre: this.titreDe(id), famille: this.familleDe(id), moteur: this.moteurDe(id),
        usine: !estPerso(id), cachee: this.tuileCachee(id),
      })
    }
    for (const f of ORDRE_FAMILLES) {
      for (const k of CLES_BROSSE) if (BRUSHES[k].famille === f) ligne(k)
      for (const id of this.perso.keys()) if (this.familleDe(id) === f) ligne(id)
    }
    return out
  }

  /** Les brosses récentes, la plus récente d'abord (lecture). */
  brossesRecentes(): readonly string[] {
    return this.recentes
  }

  /** Les écritures de la bibliothèque en vol — un banc les attend avant de
   * recharger, comme `flushEcritures` pour le document. */
  brossesEcrites(): Promise<void> {
    return this.ecrituresPerso
  }

  /** L'INSTANTANÉ complet de la brosse courante (copie), et son rappel — les deux
   * portes d'instrument du banc de la bibliothèque (une duplication doit tout
   * recopier : chaque frère de `base` se vérifie, il ne se suppose pas). */
  instantane(): unknown {
    const p = this.capturer()
    return p === null ? null : structuredClone(p)
  }
  poserInstantane(brut: unknown): boolean {
    const cle = this.clePreset()
    if (cle === null) return false
    const p = this.relirePreset(brut, estPerso(cle) ? this.moteurDe(cle) : cle)
    if (p === null) return false
    this.appliquer(p)
    return true
  }

  /** CHOISIT une brosse par son identifiant (bancs, façade). Faux si elle n'existe
   * pas, ou si sa tuile est cachée (brosse à couverture hors du drapeau
   * Expérimental, cf. `ranger`) — jamais un outil sans tuile. */
  choisirBrosse(id: string): boolean {
    if (!this.existe(id) || this.tuileCachee(id)) return false
    if (this.tool !== id) this.select(id, this.changed)
    return true
  }

  /**
   * POSE L'ÉTAT VIVANT d'une brosse perso partout où vit celui des brosses
   * d'usine — réglages, mémoire, les cinq modules d'entrée (`OUVREURS_PERSO`) — et
   * crée sa tuile (que `ranger` placera). LE constructeur : la duplication et le
   * chargement y passent tous les deux.
   */
  private ouvrirPerso(def: BrosseDef<Preset>): void {
    this.perso.set(def.id, def)
    this.settings[def.id] = { ...def.reglages.base }
    this.presets[def.id] = Array.from({ length: PRESETS_N }, (_, i) => def.memoires[i] ?? null)
    for (const k of Object.keys(OUVREURS_PERSO) as Array<keyof typeof OUVREURS_PERSO>) OUVREURS_PERSO[k](def.id, def.reglages)
    this.creerTuile(def.id)
    this.versionBiblio++
  }

  /** Le DÉFAIT exact d'`ouvrirPerso` — l'outil courant n'est déjà plus elle. */
  private fermerPerso(id: IdPerso): void {
    for (const k of Object.keys(OUVREURS_PERSO) as Array<keyof typeof OUVREURS_PERSO>) OUVREURS_PERSO[k](id, null)
    delete this.settings[id]
    delete this.presets[id]
    this.brushButtons.get(id)?.remove()
    this.brushButtons.delete(id)
    this.vignettes.delete(id)
    this.vignetteSig.delete(id)
    this.vignettesSales.delete(id)
    this.perso.delete(id)
    this.persoEcrit.delete(id)
    this.versionBiblio++
  }

  /** Un nom libre pour une copie : « Stylo 2 », « Stylo 3 »… (Procreate numérote
   * aussi). La racine est raccourcie pour que le numéro tienne dans la borne. */
  private nomLibre(base: string): string {
    const pris = new Set<string>(this.nomsEnVol)
    for (const d of this.perso.values()) pris.add(d.nom)
    const racine = nomBrosseNormalise(base).slice(0, NOM_RACINE_MAX)
    for (let n = 2; n < 10000; n++) {
      const nom = `${racine} ${n}`
      if (!pris.has(nom)) return nom
    }
    return `${racine} ${Date.now().toString(36)}`
  }

  /**
   * DUPLIQUER la brosse courante (Procreate : Duplicate) — la façon de créer une
   * brosse. La copie reçoit l'INTÉGRALITÉ de l'état de la source (`capturer` : la
   * structure entière, plus la mémoire), naît dans sa famille, en devient le
   * POINT DE RETOUR, devient la brosse courante et part sur le disque. La source
   * ne change pas. Rend l'identifiant, ou `null` (gomme, sélection).
   */
  dupliquerBrosse(): IdPerso | null {
    if (!this.isBrush()) return null
    const src = this.tool as IdBrosse
    // DÉFENSE (garde L1) : une source dont la tuile est cachée donnerait une copie
    // invisible, écrite sur le disque. Inatteignable par l'interface depuis que la
    // chute du drapeau ramène l'outil ET la dernière brosse — refusée et DITE si
    // l'invariant venait à céder.
    if (this.tuileCachee(src)) {
      this.annoncer(`« ${this.nomDe(src)} » ne se duplique pas : réglage Expérimental décoché`)
      return null
    }
    const cap = this.capturer()
    if (cap === null) return null
    const def: BrosseDef<Preset> = {
      format: 'encre-brosse',
      version: 1,
      id: nouvelIdPerso((x) => this.perso.has(x)),
      nom: this.nomLibre(this.nomDe(src)),
      famille: this.familleDe(src),
      moteur: this.moteurDe(src),
      creee: Date.now(),
      reglages: cap,
      retour: structuredClone(cap),
      memoires: (this.presets[src] ?? []).map((p) => (p === null ? null : structuredClone(p))),
    }
    this.ouvrirPerso(def)
    // TL : la copie est dans « Mes brosses » — le rayon s'y ouvre, sa carte
    // (active, en bleu) dit que la duplication a eu lieu.
    this.rayon = 'perso'
    ecrireLs(LS_RAYON, 'perso')
    this.ranger()
    this.select(def.id, this.changed)
    this.persisterPerso(def.id)
    // Court, sans lettre de raccourci (TL) : la carte bleue dans Mes brosses dit le reste.
    this.annoncer(`Brosse « ${def.nom} » créée`)
    return def.id
  }

  /** RENOMMER une brosse perso (Procreate : Rename). Rend la raison d'un refus, ou
   * `null`. Une brosse d'usine ne se renomme pas : on la duplique. */
  renommerBrosse(id: IdPerso, nom: string): string | null {
    const def = this.perso.get(id)
    if (def === undefined) return 'cette brosse n’existe plus'
    const n = nomBrosseNormalise(nom)
    if (n === '') return 'le nom est vide — la brosse garde le sien'
    def.nom = n
    const b = this.brushButtons.get(id)
    b?.setAttribute('title', n)
    b?.setAttribute('aria-label', `${n}, ${nomRayon('perso')}`)
    // Le nom que la carte MONTRE (TL), à côté de celui de l'infobulle.
    const nomEl = b?.querySelector('.bib-nom')
    if (nomEl) nomEl.textContent = n
    this.versionBiblio++
    this.persisterPerso(id)
    // Le Studio montre le nom (`facets().nom`).
    this.refreshControls()
    return null
  }

  /**
   * SUPPRIMER une brosse perso (Procreate : Delete) — définitive, et sans effet
   * sur aucun trait : chacun porte l'instantané de sa brosse. Si elle est l'outil
   * courant, on revient à son MOTEUR (règle UX de Reda : jamais un outil actif
   * sans sa tuile), et c'est dit. Rend le message à annoncer, ou `null`.
   */
  supprimerBrosse(id: IdPerso): string | null {
    const def = this.perso.get(id)
    if (def === undefined) return null
    let msg = `Brosse « ${def.nom} » supprimée`
    if (this.tool === id) {
      // `select` écrit la brosse qu'il quitte si elle avait changé : l'effacement,
      // LANCÉ après (même base, même magasin — IndexedDB sert les transactions
      // d'écriture dans l'ordre de leur création), passe en dernier et gagne.
      this.select(def.moteur, this.changed)
      msg += ` — retour à « ${this.nomCarte(def.moteur)} »`
    }
    // Les retours mémorisés ne pointent jamais une brosse disparue.
    if (this.lastBrush === id) this.lastBrush = def.moteur
    if (this.avantExperimentale === id) this.avantExperimentale = 'paint'
    this.fermerPerso(id)
    this.ranger()
    const n = this.recentes.length
    this.recentes = this.recentes.filter((x) => x !== id)
    if (this.recentes.length !== n) ecrireRecentes(this.recentes)
    this.montrerRayon()
    const effacee = effacerBrosse(id).catch((e: unknown) => {
      this.annoncer(`La brosse « ${def.nom} » n’a pas pu être effacée du disque (${e instanceof Error ? e.message : String(e)}) — elle reviendra au prochain chargement`)
    })
    this.ecrituresPerso = this.ecrituresPerso.then(() => effacee)
    return msg
  }

  /**
   * ÉCRIT une brosse perso si elle a CHANGÉ depuis sa dernière écriture. Ses
   * réglages ne se relisent que si elle est l'outil courant (`capturer` lit les
   * modules ACTIFS) — une brosse qu'on ne tient pas n'a pas pu changer. Appelée
   * aux points de repos (Studio, `flushTaper`, `pagehide`, onglet masqué), au
   * changement d'outil et aux gestes de la bibliothèque ; jamais par frame.
   * Asynchrone, jamais attendue ici ; un échec est DIT (leçon n°167) et retenté au
   * repos suivant — la brosse vit en attendant le temps de la session.
   */
  private persisterPerso(id: IdPerso): void {
    const def = this.perso.get(id)
    if (def === undefined) return
    if (this.tool === id) {
      const cap = this.capturer()
      if (cap !== null) def.reglages = cap
    }
    def.memoires = (this.presets[id] ?? []).slice()
    const json = JSON.stringify(def)
    if (this.persoEcrit.get(id) === json) return
    this.persoEcrit.set(id, json)
    // L'objet ÉCRIT est une copie figée à l'instant du repos : l'écriture attend
    // l'ouverture de la base, et la brosse vivante peut changer entre-temps.
    const copie = JSON.parse(json) as BrosseDef
    /**
     * LANCÉE TOUT DE SUITE, jamais à la suite de la précédente : au départ de la
     * page (`visibilitychange`, `pagehide`), une écriture qui attendrait la fin
     * d'une autre naîtrait dans une tâche que le document n'aura plus — c'est la
     * moitié du défaut que `commit()` ferme dans `bibliotheque.ts`. L'ordre n'y
     * perd rien : même base, même magasin, IndexedDB sert les transactions
     * d'écriture dans l'ordre de leur création. `ecrituresPerso` ne fait plus
     * qu'ATTENDRE toutes celles qui volent (`brossesEcrites`).
     */
    const ecrite = ecrireBrosse(copie).catch((e: unknown) => {
      if (this.persoEcrit.get(id) === json) this.persoEcrit.delete(id)
      this.annoncer(`La brosse « ${def.nom} » n’a pas pu être enregistrée (${e instanceof Error ? e.message : String(e)}) — elle vit le temps de la session`)
    })
    this.ecrituresPerso = this.ecrituresPerso.then(() => ecrite)
  }

  /**
   * CHARGE la bibliothèque perso au démarrage — asynchrone, après l'installation
   * (la grille d'usine est déjà là ; les tuiles perso arrivent quand la base
   * répond). Chaque brosse est relue DÉFENSIVEMENT : l'enveloppe par
   * `bibliotheque.ts`, les réglages par la règle de la mémoire de brosse
   * (`relirePreset`, aux bornes de son MOTEUR). Une brosse illisible est NOMMÉE et
   * laissée sur le disque — jamais effacée : une version plus récente saura
   * peut-être la lire.
   */
  private async chargerPerso(): Promise<void> {
    let brut: unknown[]
    try {
      brut = await chargerBrosses()
    } catch (e) {
      this.annoncer(`Brosses perso indisponibles (${e instanceof Error ? e.message : String(e)}) — les brosses d’usine restent là`)
      // La perso attendue ne viendra pas : le Stylo reste (TL, sortie de l'état).
      this.activeAttendue = null
      return
    }
    const refus: string[] = []
    const lues: Array<BrosseDef<Preset>> = []
    for (const b of brut) {
      const env = relireEnveloppe(b, estMoteur)
      if (typeof env === 'string') {
        refus.push(env)
        continue
      }
      // Déjà là : créée dans cette session pendant que la base répondait.
      if (this.perso.has(env.id)) continue
      const reglages = this.relirePreset(env.reglages, env.moteur)
      if (reglages === null) {
        refus.push(`« ${env.nom} » : réglages illisibles`)
        continue
      }
      lues.push({
        ...env,
        reglages,
        retour: this.relirePreset(env.retour, env.moteur) ?? structuredClone(reglages),
        memoires: env.memoires.slice(0, PRESETS_N).map((m) => (m === null ? null : this.relirePreset(m, env.moteur))),
      })
    }
    lues.sort((a, b) => a.creee - b.creee)
    for (const d of lues) {
      this.ouvrirPerso(d)
      // Ce qui est sur le disque, au relu près : un repos sans changement n'écrit rien.
      this.persoEcrit.set(d.id, JSON.stringify(d))
    }
    // Une récente qui n'existe plus (supprimée ailleurs, version future) ne garde
    // pas sa place.
    const n = this.recentes.length
    this.recentes = this.recentes.filter((x) => this.existe(x))
    if (this.recentes.length !== n) ecrireRecentes(this.recentes)
    if (lues.length > 0) this.ranger()
    this.montrerRayon()
    // TL : la brosse active persistée était une perso — elle est là, on la rend.
    this.restaurerActive()
    if (refus.length > 0) {
      this.annoncer(`${refus.length} brosse(s) perso illisible(s), laissée(s) sur le disque : ${refus.join(' · ')}`)
    }
  }

  /**
   * REND LA BROSSE PERSO ACTIVE persistée (TL), une fois la base lue — si
   * personne n'a choisi d'outil entre-temps (`select` efface `activeAttendue`).
   * JAMAIS SOUS UN GESTE, et sans toast : le verrou muet est lu, et la
   * restauration attend le repos (un essai tous les 250 ms, tant que le geste
   * dure). Disparue ou cachée : le Stylo reste, la clef est oubliée.
   */
  private restaurerActive(): void {
    const voulue = this.activeAttendue
    if (voulue === null) return
    if (!this.existe(voulue) || this.tuileCachee(voulue) || this.tool === voulue) {
      this.activeAttendue = null
      return
    }
    if (this.gesteEnCours()) {
      setTimeout(() => this.restaurerActive(), 250)
      return
    }
    this.activeAttendue = null
    this.select(voulue, this.changed, true)
  }

  /** Une brosse CHOISIE passe en tête des récentes (huit au plus). Un tap. */
  private noterRecente(id: IdBrosse): void {
    if (this.recentes[0] === id) return
    this.recentes = [id, ...this.recentes.filter((x) => x !== id)].slice(0, RECENTES_N)
    ecrireRecentes(this.recentes)
  }

  // ═══════════ PARTAGER SES BROSSES (moteur de brosses, L2a) ═══════════

  /** Les brosses PERSO qu'exporte « Famille » (celle de la brosse courante) ou
   * « Toutes », dans l'ordre d'affichage (ordre de création). */
  private persoAExporter(portee: 'famille' | 'toutes'): IdPerso[] {
    const ids = [...this.perso.keys()]
    if (portee === 'toutes') return ids
    if (!this.isBrush()) return []
    const f = this.familleDe(this.tool as IdBrosse)
    return ids.filter((id) => this.familleDe(id) === f)
  }

  /**
   * LA DÉFINITION QU'ON EXPORTE d'une brosse — une COPIE figée. Une perso part
   * telle que la base la range, après écriture de son état courant si on la tient
   * (`persisterPerso` relit les modules ACTIFS). La brosse d'usine COURANTE part
   * comme une brosse perso à naître : son nom, sa famille, elle-même pour moteur,
   * ses réglages d'aujourd'hui (son point de retour aussi : c'est ce qu'on
   * partage) et sa mémoire.
   */
  private definitionExportee(id: IdBrosse): BrosseDef<Preset> | null {
    if (estPerso(id)) {
      if (this.tool === id) this.persisterPerso(id)
      const d = this.perso.get(id)
      return d === undefined ? null : structuredClone(d)
    }
    if (this.tool !== id) return null
    const cap = this.capturer()
    if (cap === null) return null
    return {
      format: 'encre-brosse',
      version: 1,
      id: nouvelIdPerso((x) => this.perso.has(x)),
      nom: this.nomDe(id),
      famille: BRUSHES[id].famille,
      moteur: id,
      creee: Date.now(),
      reglages: cap,
      retour: structuredClone(cap),
      memoires: (this.presets[id] ?? []).map((p) => (p === null ? null : structuredClone(p))),
    }
  }

  /**
   * EXPORTER — la brosse courante (`.encrebrosse`), les brosses perso de sa famille
   * ou toutes (`.encrebrosses`). Rend les octets (le banc les relit) ; télécharge
   * le fichier si `telecharger`. Un refus est RENDU (et dit par l'appelant), jamais
   * un fichier vide.
   */
  async exporterBrosses(portee: PorteeExport, telecharger = true): Promise<{
    ok: boolean
    refus: string | null
    nom: string | null
    n: number
    octets: Uint8Array | null
  }> {
    const non = (refus: string) => ({ ok: false, refus, nom: null, n: 0, octets: null })
    let defs: Array<BrosseDef<Preset>>
    let nom: string
    let famille: string | null = null
    if (portee === 'brosse') {
      if (!this.isBrush()) return non('Choisis une brosse à exporter : la gomme et les outils de sélection ne s’exportent pas')
      const d = this.definitionExportee(this.tool as IdBrosse)
      if (d === null) return non('Cette brosse ne peut pas être exportée')
      defs = [d]
      nom = nomFichierBrosses(d.nom, false)
    } else {
      // La brosse tenue d'abord sur le disque : sa définition est alors à jour.
      if (estPerso(this.tool)) this.persisterPerso(this.tool)
      const ids = this.persoAExporter(portee)
      if (ids.length === 0) {
        return non(portee === 'famille'
          ? 'Aucune brosse perso dans cette famille — duplique une brosse pour en créer une'
          : 'Aucune brosse perso à exporter — duplique une brosse pour en créer une')
      }
      defs = ids.map((id) => structuredClone(this.perso.get(id)!))
      if (portee === 'famille') {
        const f = this.familleDe(this.tool as IdBrosse)
        famille = f
        nom = nomFichierBrosses(`Brosses ${FAMILLES[f]}`, true)
      } else {
        nom = nomFichierBrosses('Brosses perso', true)
      }
    }
    const octets = await ecrireFichierBrosses({ brosses: defs, famille, build: __ENCRE_BUILD__ })
    if (telecharger) {
      this.telecharger(octets, nom)
      this.annoncer(defs.length === 1 ? `« ${defs[0]!.nom} » exportée — ${nom}` : `${defs.length} brosses exportées — ${nom}`)
    }
    return { ok: true, refus: null, nom, n: defs.length, octets }
  }

  /** Les noms qu'une brosse IMPORTÉE ne peut pas prendre : ceux des brosses perso
   * (ouvertes ou d'un import en vol), et ceux des brosses d'usine (nom court et
   * titre de tuile — « Fusain » et « Stylo (p) ») : deux tuiles du même nom
   * seraient indiscernables. */
  private nomsPris(): Set<string> {
    const pris = new Set<string>(this.nomsEnVol)
    for (const d of this.perso.values()) pris.add(d.nom)
    for (const k of CLES_BROSSE) {
      pris.add(NOMS[k])
      pris.add(BRUSHES[k].title)
    }
    return pris
  }

  /**
   * IMPORTER un fichier de brosses — les brosses AJOUTÉES à la bibliothèque, jamais
   * une brosse existante écrasée. TOUTES les brosses sont validées (l'enveloppe,
   * puis les réglages aux bornes de leur moteur) AVANT qu'une seule soit écrite :
   * un fichier dont une brosse est illisible est refusé en entier, et rien n'est
   * écrit. Chaque brosse reçoit un identifiant NEUF ; un nom déjà pris reçoit un
   * suffixe (« Stylo 2 (2) ») — jamais d'écrasement silencieux. Une brosse à
   * moteur EXPÉRIMENTAL arrive même drapeau décoché : rangée, cachée, et c'est dit.
   *
   * LE DISQUE D'ABORD, PUIS LA MÉMOIRE (garde L2a). Le lot part en UNE transaction
   * (`ecrireBrosses`), ATTENDUE ; il n'est ouvert qu'une fois le disque d'accord.
   * Un refus du disque (quota, base tenue par un autre onglet) refuse donc
   * l'import ENTIER, en un seul message — la même règle que la validation, et le
   * fichier reste là pour un nouvel essai. L'autre issue, garder les brosses
   * « pour la session », était un état dont le seul indicateur est un toast qui
   * passe : elles disparaissaient au rechargement suivant (mesuré avant : trois
   * annoncées « importées », un seul échec dit, celui de la 3e — la base bloquée
   * les perdait toutes ; une panne sur la 2e relisait « Lot 1, 3 » après F5).
   */
  async importerBrosses(donnees: Uint8Array | ArrayBuffer): Promise<{
    ok: boolean
    refus: string | null
    importees: Array<{ id: IdPerso; nom: string; nomFichier: string; cachee: boolean }>
  }> {
    const refuser = (refus: string) => ({ ok: false, refus, importees: [] })
    let lu: Awaited<ReturnType<typeof lireFichierBrosses>>
    try {
      lu = await lireFichierBrosses(donnees)
    } catch (e) {
      return refuser(e instanceof Error ? e.message : String(e))
    }
    // UN seul `console.warn` (garde L2a-bis) : la console d'un fichier hostile ne
    // doit pas coûter un appel par avertissement — `lireFichierBrosses` les plafonne.
    if (lu.avertissements.length > 0) console.warn(`[encre] fichier de brosses : ${lu.avertissements.join(' · ')}`)
    const pretes: Array<BrosseDef<Preset>> = []
    for (let i = 0; i < lu.brosses.length; i++) {
      const env = relireEnveloppe(lu.brosses[i], estMoteur)
      if (typeof env === 'string') return refuser(`Fichier de brosses refusé, rien n’a été importé — brosse n°${i + 1} : ${env}`)
      const reglages = this.relirePreset(env.reglages, env.moteur)
      if (reglages === null) return refuser(`Fichier de brosses refusé, rien n’a été importé — « ${env.nom} » : réglages illisibles`)
      pretes.push({
        ...env,
        reglages,
        retour: this.relirePreset(env.retour, env.moteur) ?? structuredClone(reglages),
        memoires: env.memoires.slice(0, PRESETS_N).map((m) => (m === null ? null : this.relirePreset(m, env.moteur))),
      })
    }
    const pris = this.nomsPris()
    // Les identifiants du LOT aussi : il n'est pas encore ouvert, et des centaines
    // de tirages dans la même milliseconde se croiseraient (36⁴ suffixes).
    const ids = new Set<string>()
    const t0 = Date.now()
    const defs: Array<BrosseDef<Preset>> = []
    const jsons: string[] = []
    for (let i = 0; i < pretes.length; i++) {
      const d = pretes[i]!
      const nom = nomSansCollision(d.nom, pris)
      pris.add(nom)
      const id = nouvelIdPerso((x) => this.perso.has(x) || ids.has(x))
      ids.add(id)
      // `creee` NEUVE : une brosse importée se range APRÈS celles qu'on a déjà. La
      // mémoire à `PRESETS_N` emplacements : la forme qu'`ouvrirPerso` pose et que
      // `persisterPerso` écrivait — le disque porte ce que la mémoire relira.
      const def: BrosseDef<Preset> = {
        ...d,
        id,
        nom,
        creee: t0 + i,
        memoires: Array.from({ length: PRESETS_N }, (_, k) => d.memoires[k] ?? null),
      }
      defs.push(def)
      jsons.push(JSON.stringify(def))
    }
    // L'objet ÉCRIT est une copie figée, comme dans `persisterPerso`.
    const ecrite = ecrireBrosses(jsons.map((j) => JSON.parse(j) as BrosseDef))
    this.ecrituresPerso = this.ecrituresPerso.then(() => ecrite.then(() => undefined, () => undefined))
    for (const d of defs) this.nomsEnVol.add(d.nom)
    try {
      await ecrite
    } catch (e) {
      return refuser(`Fichier de brosses non importé — le disque n’a pas pu l’enregistrer (${e instanceof Error ? e.message : String(e)}) : rien n’a été ajouté, réimporte-le plus tard`)
    } finally {
      for (const d of defs) this.nomsEnVol.delete(d.nom)
    }
    const importees: Array<{ id: IdPerso; nom: string; nomFichier: string; cachee: boolean }> = []
    for (let i = 0; i < defs.length; i++) {
      const def = defs[i]!
      this.ouvrirPerso(def)
      // Ce qui est sur le disque, tel quel : un repos sans changement n'écrit rien.
      this.persoEcrit.set(def.id, jsons[i]!)
      importees.push({ id: def.id, nom: def.nom, nomFichier: pretes[i]!.nom, cachee: this.tuileCachee(def.id) })
    }
    // TL : une brosse importée visible ouvre « Mes brosses », où elle est rangée.
    if (importees.some((x) => !x.cachee)) {
      this.rayon = 'perso'
      ecrireLs(LS_RAYON, 'perso')
    }
    this.ranger()
    /**
     * Une seule brosse, visible : elle devient la brosse courante (le geste de
     * « Dupliquer ») — SAUF SOUS UN GESTE (garde L2a). L'import est asynchrone
     * (lecture du fichier, disque) : il changeait l'outil sous la main — en plein
     * lasso (`select` → `clearSelection` : lasso perdu, ou sélection posée sous
     * une brosse), en plein trait, dont la fin prenait la courbe, la dynamique et
     * la stabilisation de la nouvelle brosse. Le verrou
     * ENTIER de main.ts, celui du clavier et des boutons d'outil (poignée de courbe
     * comprise) : son refus écrit « Terminez le geste… », que l'annonce de
     * l'import remplace dans la même tâche, avant toute peinture — le motif de ⏎.
     * La brosse est rangée, et l'annonce dit seulement « importée ».
     */
    const seule = importees.length === 1 ? importees[0]! : null
    if (seule !== null && !seule.cachee && this.peutChangerOutil()) this.select(seule.id, this.changed)
    return { ok: true, refus: null, importees }
  }

  /** IMPORTE un fichier choisi ou déposé, et DIT le résultat — succès comme refus.
   * Un tap ou un dépôt, jamais une frame. */
  importerFichierBrosses(f: File): void {
    f.arrayBuffer()
      .then((b) => this.importerBrosses(b))
      .then((r) => {
        if (!r.ok) {
          this.annoncer(r.refus ?? 'Fichier de brosses refusé')
          return
        }
        const renommees = r.importees.filter((x) => x.nom !== x.nomFichier)
        const cachees = r.importees.filter((x) => x.cachee)
        const seule = r.importees.length === 1 ? r.importees[0]! : null
        let msg = seule !== null ? `Brosse « ${seule.nom} » importée` : `${r.importees.length} brosses importées`
        if (seule !== null && renommees.length === 1) msg += ` — renommée : « ${seule.nomFichier} » était pris`
        else if (renommees.length > 0) msg += ` — ${renommees.length} renommée(s), leur nom était pris`
        if (cachees.length > 0) {
          msg += seule !== null
            ? ' — cachée tant que le réglage Expérimental est décoché (Préférences)'
            : ` — ${cachees.length} cachée(s) tant que le réglage Expérimental est décoché (Préférences)`
        }
        this.annoncer(msg)
      })
      .catch((e: unknown) => {
        this.annoncer(`Lecture du fichier de brosses impossible — ${e instanceof Error ? e.message : String(e)}`)
      })
  }

  /**
   * DÉSIGNE UNE BROSSE pour la façade (L2a) : l'identifiant d'une brosse d'usine
   * (`pen`, `fusain`…), celui d'une brosse perso (`perso-…`), ou le NOM d'une
   * brosse perso. Rend son identifiant, ou la raison du refus — qui NOMME ce qui
   * existe. Deux brosses perso du même nom : refus « ambigu », avec leurs
   * identifiants. Une brosse cachée (expérimentale) reste désignable, comme
   * l'Aérographe d'usine : l'appelant la demande explicitement.
   */
  resoudreBrosse(nom: string): IdBrosse | { refus: string } {
    if (estMoteur(nom)) return nom
    if (estPerso(nom) && this.perso.has(nom)) return nom
    const n = nomBrosseNormalise(nom)
    const memes = [...this.perso.values()].filter((d) => d.nom === n)
    if (memes.length === 1) return memes[0]!.id
    if (memes.length > 1) {
      return { refus: `« ${n} » est ambiguë : ${memes.length} brosses perso portent ce nom — désigne-la par son identifiant (${memes.map((d) => d.id).join(', ')})` }
    }
    const persos = [...this.perso.values()].map((d) => `« ${d.nom} »`)
    return {
      refus: `brosse « ${nom} » inconnue — brosses d’usine : ${CLES_BROSSE.join(', ')} ; brosses perso : ${persos.join(', ') || '(aucune)'}`,
    }
  }

  /**
   * SEUL ÉCRIVAIN de `selBarre` côté choix (constat n°31) : les deux boutons de
   * la barre haute et les touches `s`/`v` passent tous par ici. Il pose la
   * barre PUIS `select`, dans cet ordre — `select` rappelle `onChange`, donc
   * `syncSelectionBar`, qui doit voir la barre déjà choisie.
   */
  private choisirBarre(b: SelBarre, onChange: () => void): void {
    this.selBarre = b
    this.select('lasso', onChange)
  }

  /** `restauration` : la brosse active RENDUE au démarrage (TL) — ce n'est pas un
   * choix de l'utilisateur, elle n'entre pas dans les récentes. */
  private select(kind: ToolKind, onChange: () => void, restauration = false): void {
    // L1 : la brosse perso qu'on QUITTE part sur le disque si elle a changé (un
    // changement d'outil est un point de repos).
    if (estPerso(this.tool) && this.tool !== kind) this.persisterPerso(this.tool)
    // Le menu « + » nomme la brosse et la famille COURANTES, lues à son ouverture,
    // et ses actions relisent l'outil au clic : un changement d'outil sous lui
    // (façade, MCP) le referme plutôt que de le laisser dire l'ancienne (TL2).
    // Vers la gomme, celui d'une CARTE aussi (TG) : les cartes des brosses se
    // cachent, il viserait une carte qu'on ne voit plus.
    if (this.menuSujet !== null && this.tool !== kind && (this.menuSujet === 'plus' || kind === 'eraser')) this.fermerMenuBib(false)
    this.tool = kind
    /**
     * LE PANNEAU QUI ARME LE CANEVAS MEURT AVEC LE CHANGEMENT D'OUTIL (T10).
     *
     * Le panneau Texte OUVERT arme le posé : le prochain contact sur le canvas
     * y ouvre une boîte au lieu de dessiner (`texte.ts`, `arme()`). Or `select`
     * est le SEUL écrivain de `this.tool` et aucun de ses appelants ne refermait
     * quoi que ce soit — les raccourcis `p/b/t/h/e/v/s`, les boutons Gomme,
     * Ciseaux et Lame passent tous ici nus, et la ligne `togglePopover(null)`
     * du bouton Pinceau est MORTE (`select` pose `this.lastBrush = kind` avant
     * qu'elle ne teste `this.tool !== this.lastBrush`). Résultat mesuré : la
     * barre montrait le pinceau en `.actif` et le clic posait du texte —
     * `texteSaisir` est appelé dans main.ts AVANT `fermerPopoversAuGeste`, si
     * bien que le geste qui refermait le panneau ouvrait un bloc.
     *
     * ⚠️ PAS `togglePopover(null)` INCONDITIONNEL, et c'est la garde de ce
     * correctif : ce même `select` est appelé DEPUIS la bibliothèque de brosses
     * (choisir une brosse dans la grille). Tout refermer y aurait fermé le
     * popover que le geste suivant du pilote rouvre pour le refermer
     * (`pilote.mjs`, `choisirOutil` via `brosse`) — la bibliothèque serait
     * restée OUVERTE en fin de `choisirOutil`, et le premier geste de chaque
     * banc aurait été dépensé à la refermer sans dessiner (constat n°32, les
     * deux faux KO de la bissection du 04/09). Le remède porte donc sur les
     * seuls panneaux qui ARMENT, et il est bit-identique pour tous les autres :
     * les popovers étant exclusifs, `#texte` ne peut pas être ouvert pendant
     * qu'on choisit une brosse dans `#brosses`.
     *
     * LE DOM ET PAS LE MIROIR, comme `popoverActif` : une lecture de classe par
     * changement d'outil — un tap, jamais une frame.
     */
    for (const p of POPOVERS_ARMANT_LE_CANEVAS) {
      if (document.getElementById(p)?.classList.contains('ouvert') === true) togglePopover(null)
    }
    // La barre choisie MEURT avec l'outil (constat n°31) : les Ciseaux et la
    // Lame ne sont ni S ni V, et une brosse encore moins. Sans cette remise,
    // un retour au lasso rouvrirait la barre de transformation d'un geste
    // terminé — un état qui survit à son geste (leçon n°49).
    if (kind !== 'lasso') this.selBarre = 'selection'
    // Courbe de pression (4.4) : elle est PAR OUTIL, et c'est ici — le seul
    // endroit qui écrit `this.tool` — que sa table active se re-pointe. Un
    // pointeur de tableau, aucun recalcul : les tables ne se reconstruisent
    // qu'à l'édition de la courbe. La liste vit dans `repointerTables`.
    this.repointerTables(kind)
    // Une brosse EXPÉRIMENTALE (D1) retient celle qu'elle remplace.
    if (this.isBrush() && this.defDe(kind as IdBrosse).couverture !== undefined && this.defDe(this.lastBrush).couverture === undefined) {
      this.avantExperimentale = this.lastBrush
    }
    if (this.isBrush()) this.lastBrush = kind as IdBrosse
    // L1 : une brosse CHOISIE entre dans les récentes (pas la sélection d'ouverture).
    if (this.isBrush() && this.installe && !restauration) this.noterRecente(kind as IdBrosse)
    // TL : la brosse choisie revient au rechargement (`LS_BROSSE_ACTIVE`), et un
    // choix fait pendant que la base des perso répond n'est plus repris.
    if (this.installe) {
      this.activeAttendue = null
      if (this.isBrush() && kind !== this.activeEcrite) {
        ecrireLs(LS_BROSSE_ACTIVE, kind)
        this.activeEcrite = kind
      }
    }
    this.peindreCartesActives()
    // Choisie au clavier (`p`, `b`…) panneau ouvert : sa carte se voit, si elle
    // est dans le rayon montré.
    if (popoverOuvert === 'brosses') {
      const carte = this.brushButtons.get(kind as IdBrosse)
      if (carte !== undefined) this.montrerCarte(carte)
    }
    // T9 — LES DEUX SIGNES. Un OUTIL qui pose de l'encre teinte son glyphe
    // (`.actif`) ; la Sélection et la Transformation sont des MODES — ils
    // ouvrent une signalétique sur le canvas et une barre de réglages, et ils
    // ont une sortie — donc ils prennent la pastille (`.ouvert`), comme les
    // panneaux. C'est la répartition que le document mesure sur les captures.
    this.topBrush.classList.toggle('actif', this.isBrush())
    this.topEraser.classList.toggle('actif', kind === 'eraser')
    // La pastille de la bibliothèque SUIT L'OUTIL (TG) : changé panneau ouvert,
    // elle passe de la Brosse à la Gomme (`boutonDesBrosses`). Un tap.
    refletBoutons()
    // Les TROIS bascules de réglage de trait ne servent qu'aux outils qui
    // posent de l'encre : leur retrait suit donc l'outil, ici, où `this.tool`
    // s'écrit (T7 puis T9 — cf. `refletsHorsOutil`). Les modèles, eux, ne sont
    // pas touchés : ils vivent dans main.ts.
    this.refletsHorsOutil()
    /**
     * LA PASTILLE S/V N'EST PLUS ÉCRITE ICI (constat n°31, garde d'après-diff).
     *
     * Elle dit LAQUELLE des deux barres est ouverte — or cette question ne
     * dépend pas que de l'outil : la barre de Transformation retombe aussi
     * quand la SÉLECTION meurt sans qu'on change d'outil (⌫, ⌘Z, un clic dans
     * le vide). Écrite ici, elle laissait `#btn-transform` allumé au-dessus
     * d'une barre « Sélection » — l'indicateur qui ment, à un endroit où
     * `select` ne repasse jamais.
     *
     * `syncSelectionBar` (main.ts) en est donc le SEUL écrivain : c'est la seule
     * fonction qui connaisse `vueXform`, et elle est rappelée par `onChange`
     * juste en dessous, donc aucun chemin ne perd son reflet.
     */
    this.topScissors.classList.toggle('actif', kind === 'scissors')
    this.topCutter.classList.toggle('actif', kind === 'cut')
    this.refreshControls()
    onChange()
  }

  private refreshControls(): void {
    const kind = this.tool
    // Le mode de sélection SE VOIT (règle UX de Reda) — et il se voit AU RENDU,
    // par la classe et la feuille de style, jamais par un style en ligne.
    // Sous les Ciseaux ou le Cutter (TB, même barre), aucun mode n'est allumé :
    // un seul onglet de la barre dit l'outil.
    for (const [id, b] of this.selModeButtons) b.classList.toggle('actif', kind === 'lasso' && id === this.selMode)
    // sidebar : reflète l'outil courant
    if (kind === 'eraser') {
      this.sideSize.min = '6'
      this.sideSize.max = '60'
      this.sideSize.step = '1'
      this.sideSize.value = String(this.eraserSize)
      this.sideSize.disabled = false
      // OPACITÉ DE GOMME : IMPOSSIBLE en l'état du moteur, pas « à venir » —
      // notre effacement est un TEST DE PROFONDEUR, qui passe ou rejette sans
      // demi-mesure ; un effacement partiel devrait MÉLANGER (une passe par trait
      // de gomme et par calque au lieu d'une bande unique).
      this.sideOpacity.disabled = true
      this.hideBubble(this.sideOpacity)
    } else if (!estOutilSelection(kind)) {
      const d = this.defDe(kind)
      const s = this.reglagesDe(kind)
      this.sideSize.min = String(d.min)
      this.sideSize.max = String(d.max)
      this.sideSize.step = String(d.step)
      this.sideSize.value = String(s.size)
      this.sideSize.disabled = false
      this.sideOpacity.disabled = false
      this.sideOpacity.value = String(s.opacity)
    } else {
      // Lasso : aucune brosse active, les deux curseurs n'écriraient nulle
      // part (les gestionnaires `input` les ignorent déjà). Un curseur qui
      // bouge sans rien piloter est un mensonge d'interface — a fortiori
      // depuis que la pastille en annonce la valeur.
      this.sideSize.disabled = true
      this.sideOpacity.disabled = true
      // Un curseur grisé n'émettra plus ni `input` ni relâché : sa pastille
      // n'aurait plus AUCUNE sortie et resterait figée pour la session si le
      // grisage tombe en plein glissement (second pointeur qui change d'outil).
      this.hideBubble(this.sideSize)
      this.hideBubble(this.sideOpacity)
    }
    // L'APERÇU SUIT L'OUTIL (TS) : une carte allumée se repeint si l'outil a
    // changé sous elle (no-op sinon, et sans itérateur : deux accès directs).
    this.suivreOutil(this.sideSize)
    this.suivreOutil(this.sideOpacity)
    /**
     * LE PANNEAU SUIT L'OUTIL (TG) : sous la gomme, son titre, son bandeau et la
     * bibliothèque partagée, rayon « Gomme » compris (bloc 7) ; ailleurs, la
     * bibliothèque des brosses. Écrit seulement sur un vrai changement
     * (`cacher`, `ecrire`, la clef de `montrerRayon`) : ce reflet part à chaque
     * `input` d'un curseur tenu.
     */
    const g = kind === 'eraser'
    const pixelG = this.eraserMode === 'pixel'
    // Le passage brosse ↔ gomme se lit sur le bandeau (montré sous la gomme) :
    // le focus est relevé AVANT de cacher, le bloc qui l'a perdu le rend après.
    const passe = this.bandeauGomme !== null && this.bandeauGomme.hidden === g
    const focus = passe ? document.activeElement : null
    if (this.titreBib !== null) ecrire(this.titreBib, g ? 'Gomme' : 'Bibliothèque')
    // Le « + » gère des BROSSES (dupliquer, importer, partager) : sous la gomme
    // il n'a rien à gérer, l'import reste au panneau de la Brosse et au dépôt.
    cacher(this.plusBib, g)
    cacher(this.bandeauGomme, !g)
    // En « Trait entier », aucune forme de carte ne s'applique : la note le dit,
    // la liste est atténuée — un seul retrait, posé ici (leçon n°156).
    const arrondi = g && pixelG && this.boutArrondi()
    cacher(this.noteGomme, !(g && (!pixelG || arrondi)))
    if (this.noteGomme !== null && g) {
      ecrire(this.noteGomme, pixelG ? NOTE_BOUT_ARRONDI : 'Trait entier : la forme des cartes ne s’applique pas')
      const t = pixelG ? NOTE_BOUT_ARRONDI_DETAIL : 'En « Trait entier », la gomme touche par un disque de sa taille, quelle que soit la carte : le choix vaut pour « Pixel »'
      if (this.noteGomme.title !== t) this.noteGomme.title = t
    }
    this.listeEl?.classList.toggle('hors-outil', g && !pixelG)
    // Les rayons suivent l'outil (le rayon « Gomme », celui de la gomme).
    if (passe) this.montrerRayon()
    if (focus instanceof HTMLElement) this.rendreFocusBib(focus)
    if (g) {
      const pixel = pixelG
      // CHAQUE segment écrit le sien : comparer le seul « Pixel » laissait les
      // deux éteints quand le mode était passé à « trait » hors gomme (API).
      presser(this.eraserPixelBtn, pixel)
      presser(this.eraserStrokeBtn, !pixel)
      /**
       * LE RÉSUMÉ dit ce que le Studio règle : la portée, puis l'échelle —
       * ATTÉNUÉE sous « Pixel », la règle d'A20 et de la T9 (la gomme pixel ne
       * désigne aucun trait, elle n'a pas d'échelle à comparer) : le réglage
       * existe, il est sur telle valeur, il n'agit pas ici. Le Studio porte la
       * même règle sur sa rangée (`brushstudio.ts`, section Gomme).
       */
      if (this.resumePortee !== null) ecrire(this.resumePortee, this.eraserAllLayers ? 'Tous les calques' : 'Calque actif')
      if (this.resumeEchelle !== null) {
        ecrire(this.resumeEchelle, this.eraserEchelle ? 'cette échelle' : 'toutes échelles')
        this.resumeEchelle.classList.toggle('hors-outil', pixel)
      }
    }
    // Vignettes (B4) : un reflet LOCAL du popover, mémoïsé, court-circuité
    // fermé — avant les reflets externes.
    this.refreshVignettes()
    // Reflets externes EN DERNIER : ils lisent `facets()`, donc le modèle, mais
    // l'ordre garde la règle « le DOM local d'abord » et rend le coût du Studio
    // strictement additif (il s'auto-court-circuite quand il est fermé).
    for (const f of this.reflets) f()
  }
}
