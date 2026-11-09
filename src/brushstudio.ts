import { fermerBulles } from './panneau-ui'
import { jeton, onApparence } from './theme'
/**
 * BRUSH STUDIO — la coquille (vague 4, tranche 3). DOM pur, hors chemin chaud.
 *
 * L'éditeur de brosse à 3 zones de Procreate : sections à gauche, propriétés de
 * la section au centre, bloc d'essai à droite. La coquille est écrite en dur
 * dans `index.html` ; ce module la garnit, la câble au MODÈLE et dessine le
 * bloc d'essai. Les tranches 4.4 à 4.7 (courbe de pression, dynamique, filtre
 * de mouvement, effilage réglable) emménagent dans les sections déjà là.
 *
 * DEUX RÈGLES DE FOND, qui expliquent presque tout le fichier :
 *
 * 1. **Zéro second état.** Le Studio ne stocke aucun réglage. Il lit
 *    `tools.facets()` et écrit par `tools.setFacet` / `togglePressure` /
 *    `setEraserMode` — les MÊMES objets que les curseurs de la sidebar, la même
 *    sortie vers le moteur. Il s'inscrit à `tools.onRefresh` : quand n'importe
 *    quelle autre entrée bouge le modèle (curseur, `[`/`]`, changement d'outil),
 *    le Studio se remet à jour tout seul, sans que personne recopie personne.
 *
 * 2. **Fermé, il ne travaille pas.** Aucun ticker, aucun rAF permanent : le
 *    bloc d'essai se redessine sur ÉVÉNEMENT (pointeur, réglage), coalescé par
 *    un rAF à un coup, et rien n'est planifié quand le panneau est fermé.
 *    `refresh()` sort sur un booléen de module dès sa première ligne — c'est-à-
 *    dire pendant tout le temps où l'on dessine. Le contexte 2D lui-même n'est
 *    obtenu qu'à la première ouverture. Précision qui compte : les écouteurs du
 *    bloc posés sur `window` (les filets de sortie) ne sont pas RETIRÉS à la
 *    fermeture, ils deviennent INERTES — chacun coûte une comparaison d'entiers
 *    par relâché de pointeur, et rien de plus. Les démonter donnerait un état
 *    d'installation de plus à tenir, pour économiser deux comparaisons.
 *
 * 3. **Son travail est BORNÉ.** Un redessin retessellise tout ce que le bloc
 *    retient : la borne porte donc sur les POINTS cumulés (`MAX_POINTS`), pas
 *    sur le nombre de traits — dix gribouillis ne coûtent pas comme dix
 *    virgules. Voir `bornerEssais` pour ce que la borne ne couvre pas.
 *
 * UI-2 (05/10) : PLEIN ÉCRAN, comme le Brush Studio de Procreate — il couvre
 * la barre et le canvas, donc ses sorties sont À LUI (règle UX de Reda : jamais
 * d'état sans indicateur ni sortie) : « Terminé » garde les réglages,
 * « Annuler » rend la brosse telle qu'à l'ouverture (`instantane`), Échap vaut
 * Terminé (rien ne se perd, comme avant). L'INDICATEUR est le Studio lui-même,
 * et son titre nomme la brosse éditée.
 */

import { enregistrerPanneauPlein, fermerPanneauxPleins } from './panneaux'
import { closeQuick } from './quickmenu'
import { GRAIN_BORNES } from './grain'

/**
 * REPOS D'UN GESTE DE RÉGLAGE — le seul endroit d'où les réglages d'entrée
 * partent sur le disque. Les setters des quatre modèles (courbe de pression,
 * dynamique, stabilisation, effilage) se contentent de marquer SALE ; ici on
 * vide les marques.
 *
 * Trois points de repos, et il en faut trois : le `change` d'un curseur (fin
 * de glissement), l'appui d'un BOUTON (un clic est déjà un repos), et
 * `window.blur` — un onglet quitté en plein glissement ne rend jamais la
 * main, et sans ce dernier filet le réglage serait perdu (même famille que les
 * filets de sortie des gestes, leçon n°71).
 */
function reposReglages(): void {
  enregistrerCourbes()
  enregistrerDynamique()
  enregistrerTilt()
  enregistrerCouleurDyn()
  enregistrerStab()
  enregistrerPrediction()
  tools?.flushTaper()
  // Le grain (8.9) n'écrit rien sur le disque ici — sa taille part par
  // `markGrain` dès le premier cran. Ce qu'il attend du repos, c'est la
  // RECUISSON du champ lointain, qui cuit le motif dans son raster : à chaque
  // cran, elle ferait clignoter les tuiles en papier pendant tout le geste.
  hooks?.grainTailleAuRepos()
}
import {
  apercuCouleurs,
  CANAUX,
  CD_DEF,
  cdReglage,
  couleurNeutre,
  couleurSuitPression,
  enregistrerCouleurDyn,
  onCouleurChange,
  setCdReglage,
  type CanalCouleur,
} from './colordyn'
import {
  facteurTilt,
  inclinaison,
  tiltAmount,
  tiltSeuil,
  setTiltAmount,
  setTiltSeuil,
  tiltNeutre,
  enregistrerTilt,
  onTiltChange,
  TILT_DEF,
  TILT_SEUIL_DEF,
} from './tilt'
import {
  amplitude,
  debut,
  DYN_DEF,
  dynamiqueEditable,
  facteur,
  nouveauSuivi,
  enregistrer as enregistrerDynamique,
  onDynamicsChange,
  setAmplitude,
  VITESSE_REF,
} from './dynamics'
import {
  avanceEstimee,
  enregistrerPrediction,
  horizonPrediction,
  onPredictionChange,
  PRED_DEF,
  setHorizonPrediction,
} from './predict'
import {
  debutStab,
  nouvelEtat,
  enregistrer as enregistrerStab,
  onStabChange,
  reglage,
  setReglage,
  stabiliser,
  stabilisationEditable,
  stabilisationNeutre,
  retardEstime,
  STAB_DEF,
} from './stabilize'
import {
  ajouterNoeud,
  cleCourbeActive,
  deplacerNoeud,
  echantillonnerCourbe,
  enregistrer as enregistrerCourbes,
  estIdentitePortee,
  lireCourbe,
  maxNoeuds,
  onCourbeChange,
  porteeEditable,
  pressionDe,
  pressionIdentite,
  reinitialiser,
  shapePressure,
  supprimerNoeud,
  type CleCourbe,
  type Portee,
} from './pressure'
import { lisserPas, nouvelEtatLissage, tauLissage, tessellateStroke, type BrushOptions, type StrokeGeometry } from './tessellate'
import type { ToolFacet, Tools } from './tools'
import { NOTE_BOUT_ARRONDI, NOTE_BOUT_ARRONDI_DETAIL } from './types'

export interface StudioHooks {
  /** Profil de trait de l'outil COURANT, construit par le MÊME `makeBrush` que
   * le canvas principal : l'essai ne peut pas diverger du vrai trait. Le
   * `pointerType` est celui du geste d'essai — comme au canvas, un stylet donne
   * la pression réelle et une souris la pression simulée. */
  brush(pointerType: string): { brush: BrushOptions; alpha: number; pressureOn: boolean }
  /** Couleur d'encre courante. */
  color(): string
  /** GRAIN (8.9) : la TAILLE du motif est un réglage de DOCUMENT, elle ne vit
   * donc pas dans `Tools`. Le Studio la lit et l'écrit par l'hôte, comme il le
   * fait déjà pour la couleur. */
  grainTaille(): number
  setGrainTaille(v: number): void
  /** REPOS du curseur de taille : les tuiles du champ lointain cuisent le grain
   * dans leur raster, aucun uniforme ne peut le changer après coup — elles se
   * recuisent donc à la FIN du geste, pas à chaque cran. L'hôte compare la
   * valeur et ne fait rien si elle n'a pas bougé. */
  grainTailleAuRepos(): void
  /** Couleur SECONDAIRE (T5) : la dynamique de couleur (T9) tire entre elle et
   * la primaire, et le bloc d'essai comme la bande d'aperçu doivent pouvoir le
   * montrer. Lue, jamais écrite. */
  secondaire(): string
  /** Referme les popovers (bibliothèque, couleur, calques). Le Studio est un
   * panneau PLEIN : un popover laissé ouvert dessous serait un état masqué,
   * sans indicateur ni sortie tant que le Studio est là. Passé en crochet
   * plutôt qu'importé de `tools` — ce serait un cycle d'imports à l'exécution. */
  closePopovers(): void
  /** Couleur du PAPIER DU DOCUMENT (UI-2) : le fond du bloc d'essai — on juge
   * une encre sur son vrai fond (choix de Reda). Lue à l'ouverture. */
  papier(): string
}

/** Une section de la colonne de gauche. Aucune section vide ni « à venir »
 * (UI-2) : une rangée de la nav est un réglage qui existe. */
interface Section {
  /** Clef STABLE, posée en `data-section` sur le bouton (les bancs la visent). */
  id: string
  nom: string
  /** Le glyphe au trait de la rangée (contenu d'un `<svg viewBox="0 0 20 20">`). */
  icone: string
  /** Visible seulement pour certains outils (la gomme a sa section). */
  visible?: () => boolean
  el: HTMLDivElement
  bouton: HTMLButtonElement
  /** Recopie le MODÈLE dans les contrôles de cette section. Jamais l'inverse. */
  refresh: () => void
  /** Ses curseurs, relevés UNE fois à la construction : leur remplissage suit
   * chaque recopie (`rafraichirSection`) sans relire le DOM. */
  pistes: HTMLInputElement[]
  /** La capsule de chaque curseur, au même rang (`aria-valuetext`). */
  capsules: Array<HTMLElement | null>
}

/** Traits d'essai retenus. Le bloc se redessine ENTIÈREMENT à chaque changement
 * de réglage (c'est ce qui le rend « live »), donc son coût doit être borné par
 * construction et pas par la patience de l'utilisateur. */
const MAX_ESSAIS = 10
/**
 * Plafond de POINTS CUMULÉS — c'est LUI la vraie borne. Compter les traits ne
 * bornait rien : dix gribouillis valent dix fois plus de travail que dix
 * virgules, et c'est le nombre de POINTS qui pilote la tessellation.
 *
 * 900, et le chiffre sort d'une MESURE, pas d'un espoir. Un point de tracé coûte
 * une quinzaine de triangles (un disque à chaque sub-point) et chaque triangle
 * quatre appels canvas — du JS, donc indépendant du GPU. Mesuré au banc, dans un
 * navigateur qui rasterise en LOGICIEL (donc borne HAUTE) : le redessin PLAFONNE
 * à **17,8 ms** dès qu'on dépasse le plafond, et il reste à 17,8 ms qu'on ait
 * empilé 8 ou 20 essais — c'est exactement ce que la borne doit produire.
 * Baisser à 600 ne change RIEN (mesuré) : à cette échelle le coût est celui d'UN
 * trait plein cadre, pas celui de la liste. 900 laisse donc la place à deux ou
 * trois essais courts sans rien coûter de plus.
 *
 * Ce que ce plafond NE couvre pas, et la piste : cf. `bornerEssais` et
 * `dessinerPad`. L'élargir franchement demande de dessiner des DISQUES et des
 * quads (`bakeRadius`) au lieu de la soupe de triangles — environ huit fois
 * moins d'appels canvas.
 */
const MAX_POINTS = 900
/**
 * Triangles par appel de `fill`. Au-delà d'environ un millier de sous-chemins,
 * la construction d'un chemin canvas devient QUADRATIQUE (mesuré, cf.
 * `dessinerPad`) ; 500 tient largement dans la zone linéaire tout en gardant
 * peu d'appels.
 */
const LOT_TRIANGLES = 500

/** Gris neutre de l'essai à la GOMME : sur un bloc vierge, un trait de gomme ne
 * découvrirait rien: on montre sa FORME (taille, fuseaux, réponse à la
 * pression), qui est ce que le Studio règle. La barre du bloc le dit. */
const GRIS_GOMME = '#8a8a90'

interface Essai {
  /**
   * Points du geste : `[x, y, pression BRUTE, horodatage]`. C'est la seule
   * différence de fond avec le canvas, et elle est voulue. Le canvas applique
   * les réglages d'entrée à l'INGESTION (un trait posé ne bouge plus jamais) ;
   * le bloc d'essai, lui, existe pour montrer l'effet d'un réglage qu'on est en
   * train de tourner : il garde donc le BRUT et rejoue les MÊMES fonctions
   * (`shapePressure`, `facteur`) à chaque redessin. Un seul chemin de
   * transformation, deux moments d'application.
   *
   * L'horodatage est ce qui permet de rejouer la VITESSE (4.5) : sans lui, le
   * bloc ne pourrait montrer la dynamique qu'au moment du geste, et plus jamais
   * pendant qu'on tire son curseur. `tessellateStroke` ne lit que les trois
   * premières valeurs — la quatrième ne le dérange pas, mais `courber` rend de
   * vrais triplets.
   */
  pts: number[][]
  /** Type de pointeur du geste — rejoué tel quel à chaque redessin. */
  type: string
  color: string
}

let el: HTMLDivElement | null = null
/** Miroir de la classe `ouvert`, tenu ICI : le filtre du clic dehors s'exécute
 * au posé de CHAQUE trait, il ne doit pas coûter une lecture du DOM. */
let ouvert = false
let tools: Tools | null = null
let hooks: StudioHooks | null = null

const sections: Section[] = []
let sectionActive = ''
let listeEl: HTMLElement | null = null
let corpsEl: HTMLElement | null = null
let titreOutil: HTMLElement | null = null
/** Le même nom, dans la barre du bloc : seul lisible quand la nav est réduite
 * à ses icônes (< 1100 px, la feuille l'affiche alors). */
let titreCompact: HTMLElement | null = null

// ——— l'aperçu du trait (nav, UI-2) ———
let apercuCnv: HTMLCanvasElement | null = null
/** Un repeint AU PLUS par frame, armé par un réglage — pas par le bloc d'essai :
 * tracer un essai ne change pas la brosse, l'aperçu n'a rien à refaire. */
let apercuRaf = 0

// ——— le menu de la pastille « Bloc d'essai » (UI-2) ———
let menuHote: HTMLElement | null = null
let menuBtn: HTMLElement | null = null
let menuEl: HTMLElement | null = null
let reinitBtn: HTMLButtonElement | null = null
let menuOuvert = false

/**
 * L'INSTANTANÉ D'OUVERTURE (UI-2) — ce qu'« Annuler » rend : la brosse ENTIÈRE
 * telle que la mémoire de brosse la capture (`tools.instantane()`, le contenu
 * d'un emplacement — réglages, courbe, dynamique, stabilisation, inclinaison,
 * dynamique de couleur), plus les réglages que le Studio règle HORS de la
 * brosse : le mode, la portée et l'échelle de la gomme (les deux dernières
 * descendues du popover, TG) et la taille du motif de grain (un réglage de
 * DOCUMENT). Ce que le Studio ne règle plus (la courbe globale et la
 * prédiction, passées aux Préférences) n'y est pas.
 *
 * UNE brosse, celle de l'ouverture : le Studio est MODAL (décision du lead,
 * comme Procreate) — le clavier ne change pas d'outil tant qu'il est ouvert
 * (`studioGardeClavier`). Si l'outil change quand même, par une porte qui ne
 * passe pas par le clavier (l'API, le MCP), le Studio se ferme par « Terminé »
 * (`refresh`) : l'instantané n'est jamais appliqué à une autre brosse.
 */
let instantane: {
  outil: string
  brosse: unknown
  gomme: 'pixel' | 'stroke' | null
  portee: boolean
  echelle: boolean
} | null = null
let grainOuverture = 0

// ——— bloc d'essai ———
let cnv: HTMLCanvasElement | null = null
let ctx: CanvasRenderingContext2D | null = null
/** Toile de travail : chaque essai s'y dessine OPAQUE, puis se reporte sur le
 * bloc à son alpha. C'est ce qui permet de remplir par LOTS sans mentir —
 * deux lots opaques qui se recouvrent restent opaques, alors que deux lots
 * translucides se composeraient deux fois (le trait s'auto-assombrirait à
 * chaque boucle du ruban : le défaut des leçons n°40-42/61). */
let scratch: HTMLCanvasElement | null = null
let sctx: CanvasRenderingContext2D | null = null
let padW = 0
let padH = 0
let padBarre: HTMLElement | null = null
const essais: Essai[] = []
/** Porteur du geste d'essai (-1 = aucun) et le trait qu'il alimente. Les deux
 * montent et retombent ENSEMBLE, sur tous les chemins (leçons n°49/55). */
let padPointer = -1
let essaiEnCours: Essai | null = null
let padSale = false
let padRaf = 0
/** Outil du dernier rendu : le bloc montre la brosse qu'on ÉDITE, il se vide
 * donc quand on change d'outil (sinon un trait de pinceau serait rejoué avec le
 * profil de la gomme — un essai qui ment). */
let padOutil = ''

/** Ferme le Studio. Renvoie VRAI s'il était ouvert — l'appelant sait alors que
 * sa touche a été consommée (Échap ne doit pas, en plus, désélectionner). */
export function closeStudio(): boolean {
  if (!ouvert || el === null) return false
  fermerBulles(el)
  ouvert = false
  el.classList.remove('ouvert')
  // Le redessin en attente n'a plus de cible visible : on le désarme au lieu de
  // le laisser courir (un rAF à un coup, mais autant qu'il n'existe pas).
  if (padRaf !== 0) {
    cancelAnimationFrame(padRaf)
    padRaf = 0
  }
  padSale = false
  if (apercuRaf !== 0) {
    cancelAnimationFrame(apercuRaf)
    apercuRaf = 0
  }
  fermerMenu()
  // Un geste d'essai peut être en cours au moment où le panneau disparaît (clic
  // dehors d'un second doigt) : son porteur n'aurait plus aucune sortie.
  padPointer = -1
  essaiEnCours = null
  // Idem pour la poignée de courbe tenue au même instant. Sa fin de geste
  // NORMALE (rejet du nœud + enregistrement) est celle qu'on veut : on la
  // rejoue, on n'invente pas une seconde sortie (leçon n°49).
  if (editBrosse !== null) finCourbe(editBrosse)
  // L'instantané ne vaut que pour CETTE ouverture : « Terminé », Échap et
  // « Annuler » passent tous par ici.
  instantane = null
  // FERMER LE PANNEAU EST UN REPOS, et c'était le quatrième — les trois
  // câblages (`change` d'un curseur, appui d'un bouton, `window.blur`) le
  // manquaient tous : Terminé, Annuler, Échap et le clic dehors passent tous
  // par ici, et un curseur encore tenu au moment où le panneau disparaît
  // n'émettra jamais son `change`.
  reposReglages()
  return true
}

/**
 * « ANNULER » (UI-2) : rend l'instantané d'ouverture PAR LES PORTES DU MODÈLE
 * (`poserInstantane` → `appliquer`, le chemin d'un rappel d'emplacement — qui
 * marque et enregistre lui-même), puis ferme. La garde d'outil est une
 * ceinture : un changement d'outil FERME le Studio (`refresh` → `closeStudio`,
 * Studio modal), donc l'instantané désigne toujours l'outil courant.
 */
function annuler(): void {
  if (!ouvert || tools === null || hooks === null) return
  // Une poignée de courbe tenue par une AUTRE main finit AVANT le rappel : sa
  // fin de geste (rejet d'un nœud lâché dehors) écrirait sinon dans la courbe
  // qu'on vient de rendre.
  if (editBrosse !== null) finCourbe(editBrosse)
  const snap = instantane
  if (snap !== null && snap.outil === tools.tool) {
    if (snap.brosse !== null && !tools.poserInstantane(snap.brosse)) {
      // Inatteignable (l'instantané sort de `capturer`, valide par
      // construction) — mais un Annuler qui échouerait sans un mot serait
      // indiscernable d'un succès (leçon n°64).
      console.warn('[encre] Studio : instantané refusé — la brosse n’a pas été rendue')
    }
    if (snap.gomme !== null && tools.facets().eraserMode !== snap.gomme) tools.setEraserMode(snap.gomme)
    // Portée et échelle ne se règlent au Studio que sous la gomme (TG).
    if (snap.gomme !== null && tools.eraserAllLayers !== snap.portee) tools.setEraserAllLayers(snap.portee)
    if (snap.gomme !== null && tools.eraserEchelle !== snap.echelle) tools.setEraserEchelle(snap.echelle)
  }
  // La taille du motif : réglage de DOCUMENT, par sa porte d'écriture. Sa
  // recuisson suit au repos de la fermeture (`grainTailleAuRepos`).
  if (hooks.grainTaille() !== grainOuverture) hooks.setGrainTaille(grainOuverture)
  closeStudio()
}

/** Prend l'instantané de la brosse COURANTE (cf. `instantane`). */
function prendreInstantane(): void {
  if (tools === null) return
  instantane = {
    outil: tools.tool,
    brosse: tools.instantane(),
    gomme: tools.facets().eraserMode,
    portee: tools.eraserAllLayers,
    echelle: tools.eraserEchelle,
  }
}

export function toggleStudio(): void {
  if (el === null) return
  if (closeStudio()) return
  // Les panneaux PLEINS s'excluent : même `z-index`, tous opaques — un
  // aide-mémoire ou une Galerie ouverts derrière le Studio seraient un état
  // ouvert que personne ne voit (règle UX de Reda). Depuis la 7.4 c'est le
  // registre de `panneaux.ts` qui tient la liste, ce qui a supprimé le cycle
  // d'imports croisés avec `aide.ts`. Et l'ordre est le CONTRAT du registre :
  // il contient AUSSI `closeStudio`, donc on fait place AVANT de s'ouvrir —
  // « l'appelant n'est pas encore ouvert, sa propre fermeture est un no-op ».
  // S'ouvrir d'abord faisait se refermer le Studio dans le même geste,
  // silencieusement (régression de la 7.4, débusquée par le gate manuel :
  // l'aide et la Galerie avaient le bon ordre, lui non).
  fermerPanneauxPleins()
  ouvert = true
  el.classList.add('ouvert')
  // Même doctrine pour le QuickMenu (4.10) : celui qui s'ouvre ferme les
  // autres. Le Studio n'a pas de raccourci clavier aujourd'hui — donc tout
  // chemin qui l'ouvre passe par un clic, que le filet du menu intercepte
  // déjà — mais faire dépendre l'exclusion de cet accident-là serait la
  // laisser tomber le jour où le Studio prendra une touche.
  closeQuick()
  hooks?.closePopovers()
  // L'instantané AVANT tout réglage : c'est l'état que « Annuler » rendra.
  prendreInstantane()
  if (hooks !== null) {
    grainOuverture = hooks.grainTaille()
    // Le fond du bloc = le papier du DOCUMENT (UI-2), relu à chaque ouverture :
    // le thème de canvas se change ailleurs, Studio fermé.
    if (cnv !== null) cnv.style.backgroundColor = hooks.papier()
  }
  // APRÈS la fermeture des popovers : le bloc d'essai se mesure sur un layout
  // définitif (les popovers sont en `position: fixed`, mais on ne fait pas
  // dépendre une mesure d'un détail de mise en page — leçon n°50, on mesure ce
  // qui est déjà stable).
  // Le carré de la courbe, lui, n'a rien à faire ici : son `ResizeObserver`
  // le notifie de son passage de 0 au côté réel, sans lecture de layout.
  mesurerPad()
  refresh()
  // Le focus va à la section active (a11y) : ↑↓ y parcourent la nav, Tab
  // descend dans ses réglages.
  sections.find((s) => s.id === sectionActive)?.bouton.focus({ preventScroll: true })
}

/**
 * OUVRE LE STUDIO SUR UNE SECTION (TG) — le résumé « portée · échelle » du
 * panneau de la gomme mène à la section Gomme, où ces deux réglages vivent.
 * Déjà ouvert, il ne fait que montrer la section. Une section que l'outil
 * courant ne montre pas n'est pas forcée : le Studio reste sur la sienne.
 */
export function ouvrirStudioSur(id: string): void {
  if (!ouvert) toggleStudio()
  if (!ouvert) return
  const s = sections.find((x) => x.id === id)
  if (s === undefined || (s.visible !== undefined && !s.visible())) return
  selectSection(id)
  s.bouton.focus({ preventScroll: true })
}

export function isStudioOpen(): boolean {
  return ouvert
}

/**
 * LE CLAVIER EST-IL CONFISQUÉ PAR LE STUDIO ? (UI-2 : MODAL, comme Procreate.)
 * Lu en tête des gestionnaires de touches de `main.ts` et de `tools.ts` : tant
 * qu'il est vrai, ils ignorent tout raccourci qui ouvrirait un panneau DERRIÈRE
 * le Studio (`l`, `c`, `q`, `?` : des popovers à z-index 25 sous un Studio à
 * 60, donc invisibles) ou changerait d'outil (`b`, `e`, `s`…, ⏎ d'une
 * sélection) — et, plus largement, toute touche qui agirait sur le dessin
 * qu'il recouvre. Échap, ↑↓ de la nav, Tab, les flèches d'un curseur et
 * Entrée/Espace d'un bouton restent au Studio.
 *
 * `isStudioOpen()` et un levier de BANC : `__encre.studioGardeClavier(1)`
 * neutralise la garde pour la contre-preuve de `banc:ui-studio` (leçon n°75) ;
 * rien d'autre ne l'écrit. Une comparaison de booléens par touche.
 */
let gardeSabotee = false
export function studioGardeClavier(): boolean {
  return ouvert && !gardeSabotee
}
export function saboterGardeClavier(saboter: boolean): void {
  gardeSabotee = saboter
}

/**
 * Échap, menu du bloc OUVERT : la touche ne referme QUE le menu (le plus
 * intérieur d'abord — la règle de la chaîne d'Échap de `main.ts`), et le focus
 * revient à la pastille s'il était dans le menu. Vrai si elle a servi.
 */
export function fermerMenuStudio(): boolean {
  if (!ouvert || !menuOuvert) return false
  const focusDedans = menuEl !== null && menuEl.contains(document.activeElement)
  fermerMenu()
  if (focusDedans) menuBtn?.focus()
  return true
}

/** Recopie le modèle dans la section visible et redemande un rendu du bloc.
 * Inscrite à `tools.onRefresh` : appelée à CHAQUE `input` de curseur (jusqu'à
 * ~120/s en glissement), d'où la sortie immédiate quand le panneau est fermé. */
function refresh(): void {
  if (!ouvert || tools === null) return
  const f = tools.facets()
  if (titreOutil !== null) titreOutil.textContent = f.nom
  if (titreCompact !== null) titreCompact.textContent = f.nom
  if (f.nom !== padOutil) {
    padOutil = f.nom
    essais.length = 0
  }
  // L'outil a changé sous le Studio ouvert — l'API ou le MCP, le clavier étant
  // confisqué : « Terminé » (cf. la note d'`instantane`). Une comparaison de
  // chaînes par reflet, rien de plus.
  if (instantane !== null && instantane.outil !== tools.tool) {
    closeStudio()
    return
  }
  // Sections dont la visibilité dépend de l'outil (la gomme) : la liste suit,
  // et si la section active vient de disparaître on retombe sur la première
  // VISIBLE — depuis UI-2 la première de la liste est la Gomme, cachée sous
  // une brosse.
  let actifVisible = false
  let premiere: Section | null = null
  for (const s of sections) {
    const vu = s.visible === undefined || s.visible()
    s.bouton.style.display = vu ? '' : 'none'
    if (vu && premiere === null) premiere = s
    if (vu && s.id === sectionActive) actifVisible = true
  }
  if (!actifVisible && premiere !== null) selectSection(premiere.id)
  for (const s of sections) if (s.id === sectionActive) rafraichirSection(s)
  if (padBarre !== null) {
    padBarre.textContent =
      f.eraserMode === null ? "Bloc d'essai" : f.formeEmpruntee === '' ? 'Forme de la gomme' : `Forme de la gomme : ${f.formeEmpruntee}`
  }
  planifierPad()
  planifierApercu()
}

function selectSection(id: string): void {
  sectionActive = id
  for (const s of sections) {
    const oui = s.id === id
    s.bouton.setAttribute('aria-selected', oui ? 'true' : 'false')
    // Tabulation ITINÉRANTE : seule la section active est un arrêt de Tab ;
    // ↑↓ parcourent les autres (`installNav`).
    s.bouton.tabIndex = oui ? 0 : -1
    s.el.style.display = oui ? '' : 'none'
  }
  const s = sections.find((x) => x.id === id)
  if (s !== undefined) rafraichirSection(s)
}

/** Recopie le modèle dans une section, PUIS repeint le remplissage de ses
 * pistes : la recopie écrit `input.value` sans émettre d'`input`, et la piste ne
 * suivrait pas. La valeur PARLÉE suit la capsule (`aria-valuetext`). */
function rafraichirSection(s: Section): void {
  s.refresh()
  for (let k = 0; k < s.pistes.length; k++) {
    remplir(s.pistes[k]!)
    direValeur(s.pistes[k]!, s.capsules[k] ?? null)
  }
}

/**
 * `aria-valuetext` d'un curseur = le texte de SA capsule, dit pour l'oreille
 * (« 14 % » → « 14 pour cent », « — » → « indisponible »). La capsule est la
 * seule vérité affichée : un lecteur d'écran ne doit pas entendre un autre
 * nombre que celui qu'on lit. Écrit seulement s'il change.
 */
function direValeur(i: HTMLInputElement, capsule: HTMLElement | null): void {
  if (capsule === null) return
  const t = capsule.textContent ?? ''
  const dit = t === '—' ? 'indisponible' : t.replace(/\s?%/g, ' pour cent')
  if (i.getAttribute('aria-valuetext') !== dit) i.setAttribute('aria-valuetext', dit)
}

/** L'aperçu du trait se repeint au plus une fois par frame, Studio OUVERT. */
function planifierApercu(): void {
  if (!ouvert || apercuRaf !== 0) return
  apercuRaf = requestAnimationFrame(() => {
    apercuRaf = 0
    if (!ouvert || tools === null || apercuCnv === null) return
    tools.peindreApercu(apercuCnv, jeton('texte'))
  })
}

// ═══════════════ menu du bloc, Annuler / Terminé, nav au clavier (UI-2) ═══════════════

function ouvrirMenu(): void {
  if (menuEl === null || menuBtn === null || tools === null) return
  // « Réinitialiser » s'éteint sur une brosse déjà d'usine (jamais d'action
  // morte), comme le bouton du popover — lu à l'OUVERTURE du menu, le seul
  // moment où on le regarde.
  if (reinitBtn !== null) reinitBtn.disabled = tools.estDUsine()
  menuOuvert = true
  menuEl.hidden = false
  menuBtn.setAttribute('aria-expanded', 'true')
}

function fermerMenu(): void {
  if (!menuOuvert || menuEl === null || menuBtn === null) return
  menuOuvert = false
  menuEl.hidden = true
  menuBtn.setAttribute('aria-expanded', 'false')
}

/** Un bouton du Studio qui agit AU POSÉ, comme tous ceux du projet (le clavier
 * y arrive par `boutonAuClavier`, qui rejoue un posé). */
function auPose(b: HTMLElement | null, fn: () => void): void {
  b?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    fn()
  })
}

function installBarre(): void {
  menuHote = el!.querySelector('.studio-pad-menu-hote')
  menuBtn = document.getElementById('studio-pad-menu-btn')
  menuEl = document.getElementById('studio-pad-menu')
  reinitBtn = document.getElementById('studio-reinit') as HTMLButtonElement | null
  titreCompact = document.getElementById('studio-outil-compact')
  auPose(menuBtn, () => (menuOuvert ? fermerMenu() : ouvrirMenu()))
  auPose(document.getElementById('studio-pad-vider'), () => {
    essais.length = 0
    essaiEnCours = null
    padPointer = -1
    planifierPad()
    fermerMenu()
  })
  auPose(reinitBtn, () => {
    if (reinitBtn?.disabled === true) return
    // Par la porte du popover : l'usine de CETTE brosse, enregistrée. « Annuler »
    // la défait encore — l'instantané d'ouverture n'a pas bougé.
    tools?.reinitialiserBrosse()
    fermerMenu()
  })
  auPose(document.getElementById('studio-annuler'), annuler)
  // « Terminé » = fermer en gardant (l'id `studio-fermer` est celui des bancs).
  auPose(document.getElementById('studio-fermer'), () => {
    closeStudio()
  })
}

/** ↑↓ (et Début/Fin) parcourent les sections VISIBLES de la nav : la section
 * suit le focus (activation automatique, comme une liste d'onglets). La touche
 * est consommée ici — sinon elle descendrait jusqu'au nudge de sélection du
 * canvas (`main.ts`, flèches). */
function installNav(): void {
  listeEl!.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp' && ev.key !== 'Home' && ev.key !== 'End') return
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return
    const vus = sections.filter((s) => s.bouton.style.display !== 'none')
    if (vus.length === 0) return
    ev.preventDefault()
    ev.stopPropagation()
    const i = vus.findIndex((s) => s.id === sectionActive)
    const j =
      ev.key === 'Home' ? 0
        : ev.key === 'End' ? vus.length - 1
          : ev.key === 'ArrowDown' ? Math.min(vus.length - 1, i + 1)
            : Math.max(0, i - 1)
    const cible = vus[j]!
    if (cible.id !== sectionActive) selectSection(cible.id)
    cible.bouton.focus()
  })
}

// ═══════════════ fabriques de contrôles ═══════════════

/**
 * Un curseur à la Procreate (UI-1) : libellé à gauche et CAPSULE de valeur à
 * droite sur une ligne, piste fine pleine largeur dessous. Il écrit dans le
 * MODÈLE, jamais dans un état à lui.
 *
 * `label`, `.valeur` et l'`input` restent ENFANTS DIRECTS de la rangée : les
 * reflets masquent une rangée par `input.parentElement`, et les bancs la
 * trouvent par le texte EXACT de son `label` (`banc:bibliotheque`).
 */
function curseur(
  host: HTMLElement,
  libelle: string,
  astuce: string,
  ecrire: (v: number) => void,
): { input: HTMLInputElement; valeur: HTMLSpanElement } {
  const row = document.createElement('div')
  row.className = 'reglage rangee-curseur'
  const lab = document.createElement('label')
  lab.textContent = libelle
  lab.title = astuce
  const input = document.createElement('input')
  input.type = 'range'
  input.title = astuce
  input.setAttribute('aria-label', libelle)
  const valeur = document.createElement('span')
  valeur.className = 'valeur'
  // Le posé ne doit jamais traverser jusqu'au canvas (même garde que le popover).
  input.addEventListener('pointerdown', (ev) => ev.stopPropagation())
  input.addEventListener('input', () => {
    ecrire(Number(input.value))
    // La piste suit la main même quand l'écriture ne repasse pas par
    // `refresh` (la taille du grain va à l'hôte, pas au modèle de `Tools`).
    remplir(input)
  })
  // Fin de glissement : c'est ici que les réglages partent sur le disque.
  input.addEventListener('change', reposReglages)
  row.append(lab, valeur, input)
  host.appendChild(row)
  return { input, valeur }
}

/**
 * Remplissage de la piste : la part `--a` → `--b` se peint à l'accent (feuille
 * de `#studio`). Un curseur BIPOLAIRE (min < 0 < max : la vitesse) se remplit
 * depuis son CENTRE, comme chez Procreate ; les autres depuis la gauche.
 * `accent-color` ne sait remplir que depuis le bord — d'où ces deux variables.
 */
function remplir(i: HTMLInputElement): void {
  const min = i.min === '' ? 0 : Number(i.min)
  const max = i.max === '' ? 100 : Number(i.max)
  const v = Number(i.value)
  const t = max > min ? ((v - min) / (max - min)) * 100 : 0
  const zero = min < 0 && max > 0 ? (-min / (max - min)) * 100 : 0
  i.style.setProperty('--a', `${Math.min(t, zero)}%`)
  i.style.setProperty('--b', `${Math.max(t, zero)}%`)
}

function bouton(host: HTMLElement, libelle: string, astuce: string, fn: () => void): HTMLButtonElement {
  const b = document.createElement('button')
  b.textContent = libelle
  b.title = astuce
  b.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    fn()
    reposReglages()
  })
  host.appendChild(b)
  return b
}

/** Un INTERRUPTEUR (UI-1) — l'on/off de Procreate, à droite de son libellé.
 * Même sortie qu'un bouton (`bouton` : posé = action + repos). Son état se pose
 * par `cocher` et se peint par `aria-checked` : l'attribut EST l'indicateur. */
function interrupteur(host: HTMLElement, libelle: string, astuce: string, fn: () => void): HTMLButtonElement {
  const row = document.createElement('div')
  row.className = 'reglage'
  const lab = document.createElement('label')
  lab.textContent = libelle
  lab.title = astuce
  row.appendChild(lab)
  const b = bouton(row, '', astuce, fn)
  b.className = 'interrupteur'
  b.setAttribute('role', 'switch')
  b.setAttribute('aria-label', libelle)
  b.setAttribute('aria-checked', 'false')
  host.appendChild(row)
  return b
}

/** Un CONTRÔLE SEGMENTÉ (UI-1) — deux options exclusives dans un socle creusé,
 * le même objet que le segmenté du T9 (`#actions .hub-onglets`). Chaque segment
 * est un `bouton` (même sortie) ; le choisi se pose par `cocher` et se peint par
 * `aria-pressed`. */
function segmente(host: HTMLElement, libelle: string, options: Array<[string, string, () => void]>): HTMLButtonElement[] {
  const row = document.createElement('div')
  row.className = 'reglage'
  const lab = document.createElement('label')
  lab.textContent = libelle
  row.appendChild(lab)
  const socle = document.createElement('div')
  socle.className = 'segmente'
  socle.setAttribute('role', 'group')
  socle.setAttribute('aria-label', libelle)
  row.appendChild(socle)
  const bs = options.map(([texte, astuce, fn]) => {
    const b = bouton(socle, texte, astuce, fn)
    b.setAttribute('aria-pressed', 'false')
    return b
  })
  host.appendChild(row)
  return bs
}

/** Pose l'état d'un interrupteur ou d'un segment. */
function cocher(b: HTMLButtonElement, on: boolean): void {
  b.setAttribute(b.getAttribute('role') === 'switch' ? 'aria-checked' : 'aria-pressed', on ? 'true' : 'false')
}

/** Ligne de LECTURE : une valeur que la coquille montre sans la régler
 * (fuseaux, retard, matériel). Elle dit la vérité du modèle — pas un espoir. */
function lecture(host: HTMLElement, libelle: string): HTMLElement {
  const row = document.createElement('div')
  row.className = 'lecture'
  const lab = document.createElement('span')
  lab.textContent = libelle
  const val = document.createElement('b')
  row.append(lab, val)
  host.appendChild(row)
  return val
}

/**
 * SOUS-LIBELLÉ d'une ligne (UI-1) : ce qui doit rester DIT sous un réglage —
 * une portée, un avertissement, un refus qui mord. Jamais un paragraphe : le
 * Studio n'en porte plus aucun (`banc:ui-studio` borne chaque texte affiché).
 * `astuce` : le détail, en infobulle.
 */
function sousLibelle(host: HTMLElement, texte: string, astuce = ''): HTMLDivElement {
  const d = document.createElement('div')
  d.className = 'sous-libelle'
  d.textContent = texte
  if (texte.startsWith('⚠')) { d.classList.add('ui-alerte'); d.setAttribute('role', 'alert'); d.setAttribute('aria-live', 'polite') }
  if (astuce !== '') d.title = astuce
  host.appendChild(d)
  return d
}

/**
 * LES RÉGLAGES DE FORME SOUS UNE FORME EMPRUNTÉE (bloc 7, gomme comme
 * Procreate) — la gomme suit la carte choisie dans la bibliothèque, et ces
 * rangées, celles de la carte Gomme, n'agissent pas : ATTÉNUÉES (`hors-outil`),
 * jamais cachées ni grisées — elles restent armées pour le retour à la carte
 * Gomme (leçon n°156) —, et la note, elle pleine, dit pourquoi. `emprunt` : le
 * nom de la brosse empruntée (`facets().formeEmpruntee`), ou '' (rien à dire).
 */
function formeEmpruntee(rangees: Array<Element | null>, note: HTMLElement, emprunt: string): void {
  const hors = emprunt !== ''
  for (const r of rangees) r?.classList.toggle('hors-outil', hors)
  note.style.display = hors ? '' : 'none'
  note.title = hors ? 'Réglage de la carte Gomme : il revient quand la gomme reprend sa forme à elle (panneau de la Gomme)' : ''
  const texte = hors ? `Sans effet : la gomme suit « ${emprunt} »` : ''
  if (note.textContent !== texte) note.textContent = texte
}

/**
 * Recopie une facette d'OPACITÉ (D2) dans son curseur, et montre ou cache sa
 * ligne : un curseur qui n'agit pas sur la brosse courante (un ruban est à
 * opacité unique) ne s'affiche pas — il n'est pas grisé, il n'existe pas pour
 * elle, comme la dureté (D1). `lib` écrit la valeur affichée.
 */
function refleterOpacite(c: { input: HTMLInputElement; valeur: HTMLSpanElement }, f: ToolFacet, lib: string): void {
  c.input.parentElement!.style.display = f.actif ? '' : 'none'
  c.input.min = String(f.min)
  c.input.max = String(f.max)
  c.input.step = String(f.step)
  c.input.value = String(f.value)
  c.valeur.textContent = lib
}

/**
 * En-tête de GROUPE (UI-1 : casse normale, comme Procreate). `aide` : la bulle
 * de l'en-tête (`title`), ce que l'ancienne prose disait et qui sert encore, en
 * deux lignes au plus ; un « i » dessiné en CSS la signale.
 */
function titre(host: HTMLElement, texte: string, aide = ''): HTMLHeadingElement {
  const h = document.createElement('h3')
  h.textContent = texte
  if (aide !== '') {
    h.title = aide
    const i = document.createElement('span')
    i.className = 'aide'
    i.textContent = 'i'
    i.setAttribute('aria-hidden', 'true')
    h.appendChild(i)
  }
  host.appendChild(h)
  return h
}

// ═══════════════ le bloc d'essai ═══════════════

function mesurerPad(): void {
  if (cnv === null) return
  const r = cnv.getBoundingClientRect()
  if (r.width < 1 || r.height < 1) return
  const dpr = window.devicePixelRatio || 1
  cnv.width = Math.round(r.width * dpr)
  cnv.height = Math.round(r.height * dpr)
  // Taille CSS RE-DÉRIVÉE de la taille en pixels d'appareil, et non l'inverse :
  // `Math.round` a pu déplacer le bord d'un demi-pixel, et c'est cette
  // taille-là qui doit servir de repère. Sans ça, le report de la toile de
  // travail (`drawImage`) demanderait une destination de `r.width` px CSS pour
  // une source de `round(r.width·dpr)` px d'appareil : un rééchantillonnage
  // d'un demi-pixel, donc un flou, à chaque redessin (leçon n°50 — même unité,
  // et surtout même RÉFÉRENTIEL des deux côtés).
  padW = cnv.width / dpr
  padH = cnv.height / dpr
  if (ctx === null) ctx = cnv.getContext('2d')
  if (scratch === null) scratch = document.createElement('canvas')
  scratch.width = cnv.width
  scratch.height = cnv.height
  if (sctx === null) sctx = scratch.getContext('2d')
  // Coordonnées en px CSS des DEUX côtés (et des deux toiles) : les points
  // d'essai, la tessellation et le remplissage vivent dans le même référentiel
  // (leçon n°50).
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
  sctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

/** Un redessin AU PLUS par frame, armé à la demande. Ce n'est pas un ticker :
 * rien n'est planifié tant que rien ne change, et la fermeture le désarme. */
function planifierPad(): void {
  if (!ouvert || padSale) return
  padSale = true
  padRaf = requestAnimationFrame(() => {
    padRaf = 0
    padSale = false
    dessinerPad()
  })
}

/**
 * Remplit une géométrie tessellée dans un contexte 2D — LE remplisseur du
 * projet côté DOM, partagé par le bloc d'essai du Studio et par les vignettes
 * de la bibliothèque de brosses (B4). Il ne pose ni la couleur, ni l'opacité,
 * ni le nettoyage : l'appelant règle `fillStyle` et décide de sa composition.
 *
 * ⚠️ IL EXISTE POUR NE PAS ÊTRE RÉÉCRIT. Un second remplisseur « naïf » —
 * `beginPath()`, tous les triangles, un `fill()` — retomberait dans les deux
 * pièges déjà payés ci-dessous, et rien dans un typecheck ne le dirait.
 *
 * 1. **Rempli par LOTS, et c'est le point de perf du fichier.** Accumuler tout
 *    le trait dans UN chemin est QUADRATIQUE — mesuré au banc, et c'est du JS,
 *    pas du rasterizer (donc vrai sur toute machine) : 7 000 triangles = 244 ms
 *    rien qu'à construire le chemin, 56 000 = 11,4 s, et un `Path2D` comme un
 *    chemin de contexte se comportent pareil. Par lots, le coût redevient
 *    LINÉAIRE : 175 ms pour les mêmes 56 000, soit ×65.
 *
 * 2. **Les lots se CHEVAUCHENT d'un triangle.** Deux triangles qui partagent
 *    une arête mais sont remplis dans deux appels distincts composent leur
 *    couverture d'antialiasing au lieu de la saturer : il reste un cheveu clair
 *    sur l'arête. Le chevauchement garantit que toute paire d'indices
 *    CONSÉCUTIFS tombe entière dans au moins un lot.
 *
 * PORTÉE EXACTE DE CETTE SECONDE GARANTIE, à ne pas surestimer : elle vaut pour
 * les voisins d'INDEX, pas pour les voisins GÉOMÉTRIQUES. Elle repose donc sur
 * une propriété de `tessellateStroke` que rien ici n'impose — que deux
 * triangles partageant une arête soient émis consécutivement (c'est le cas
 * aujourd'hui : le disque d'un point sort en éventail, puis le quad du segment
 * suivant). Si l'ordre d'émission changeait, la couture reviendrait EN SILENCE.
 * Vérifié à l'œil ET au pixel sur le cas le plus défavorable — grosse brosse
 * sur une courbe plus serrée que son épaisseur, le régime de la leçon n°69 :
 * aucune couture (chiffres au banc `banc-3d`).
 *
 * ⚠️ Les buffers de `StrokeGeometry` sont PARTAGÉS et réécrits à la
 * tessellation suivante (contrat de `tessellate.ts`) : cette fonction les
 * consomme tout de suite et n'en garde rien.
 */
export function peindreGeometrie(g: CanvasRenderingContext2D, geo: StrokeGeometry): void {
  const pos = geo.positions
  const idx = geo.indices
  for (let base = 0; base < geo.indexCount; base += LOT_TRIANGLES * 3) {
    const debut = base === 0 ? 0 : base - 3
    const fin = Math.min(geo.indexCount, base + LOT_TRIANGLES * 3)
    g.beginPath()
    remplirLot(g, pos, idx, debut, fin)
    g.fill('nonzero')
  }
}

function dessinerPad(): void {
  if (ctx === null || sctx === null || scratch === null || hooks === null) return
  ctx.clearRect(0, 0, padW, padH)
  for (const e of essais) {
    const { brush, alpha, pressureOn } = hooks.brush(e.type)
    // L'essai sous la main est un tracé EN COURS, comme le ruban vif du canvas
    // (A28) ; au lâcher, `refresh()` le redessine fini. Le lissage à la saisie
    // (A38a) suit la brosse, comme au posé du canvas.
    const tau = brush.echantillonnage === 2 ? tauLissage(brush.streamline) : 0
    const geo = tessellateStroke(courber(e.pts, pressureOn, tau), brush, e === essaiEnCours)
    if (geo.indexCount === 0) continue
    sctx.clearRect(0, 0, padW, padH)
    sctx.fillStyle = e.color
    peindreGeometrie(sctx, geo)
    ctx.globalAlpha = alpha
    ctx.drawImage(scratch, 0, 0, padW, padH)
  }
  ctx.globalAlpha = 1
}

/** Suivi de vitesse PROPRE au bloc d'essai : le canvas a le sien, et un trait
 * peut être en cours sous la main pendant qu'on rejoue ici (leçon n°55). */
const suiviPad = nouveauSuivi()
/** État de stabilisation PROPRE au bloc d'essai, même raison (leçon n°55). */
const etatPad = nouvelEtat()
/** État du lissage à constante de temps PROPRE au bloc d'essai (A38a), même raison. */
const lissagePad = nouvelEtatLissage()

/**
 * Rejoue les DEUX réglages d'entrée sur les points bruts d'un essai — la courbe
 * de pression (4.4) puis le facteur de vitesse (4.5), dans le même ordre et par
 * les mêmes fonctions que `canalLargeur` du canvas.
 *
 * COURT-CIRCUIT quand les deux sont neutres ET que la brosse ne lisse rien à la
 * saisie (`tau` nul : échantillonnage d'avant, ou StreamLine 0 — A38a) : `pts`
 * repart tel quel, donc zéro copie et un essai bit-identique à celui d'avant les
 * tranches. Depuis A38a ce n'est plus le cas courant : les brosses d'usine ont
 * toutes un StreamLine, et l'essai lisse comme le canvas. Sinon on copie : le
 * brut doit rester intact pour que l'édition SUIVANTE reparte de lui
 * (transformer en place ferait composer le réglage avec lui-même à chaque
 * frame). La copie est bornée par `MAX_POINTS` et n'a lieu qu'au redessin d'un
 * panneau ouvert, jamais pendant qu'on dessine sur le canvas.
 *
 * ASYMÉTRIE ASSUMÉE des deux sorties, et c'est le PRIX du court-circuit : au
 * neutre on rend les 4-uplets tels quels, sinon de vrais triplets. C'est
 * légitime — `tessellateStroke` ne lit jamais au-delà de `p[2]` (contrat écrit
 * sur `buildProfile`). Les homogénéiser coûterait une copie de tous les points
 * à CHAQUE redessin dans le cas neutre, c'est-à-dire dans le cas de tout le
 * monde, pour une uniformité que personne ne consomme.
 */
function courber(pts: number[][], pressureOn: boolean, tau: number): number[][] {
  const a = amplitude()
  if (tau === 0 && pressionIdentite() && a === 0 && stabilisationNeutre() && tiltNeutre()) return pts
  const rs = reglage('stab')
  const rf = reglage('filtre')
  const re = reglage('expression')
  const out = new Array<number[]>(pts.length)
  // Le rejeu repart du DÉBUT du geste, comme au canvas : ni la vitesse ni la
  // stabilisation d'un essai ne doivent rien devoir à l'essai précédent.
  const p0 = pts[0]
  if (p0 !== undefined) {
    debut(suiviPad, p0[0]!, p0[1]!, p0[3]!)
    debutStab(etatPad, p0[0]!, p0[1]!, p0[3]!)
  }
  lissagePad.n = 0
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!
    // MÊME ORDRE qu'au canvas (`ingerer` dans main.ts) : position d'abord,
    // largeur ensuite, et la largeur se mesure sur la position stabilisée.
    const s = stabiliser(etatPad, p[0]!, p[1]!, p[3]!, rs, rf, re)
    const sx = s.x
    const sy = s.y
    const f = facteur(suiviPad, sx, sy, p[3]!, a)
    const base = a === 0 || pressureOn ? shapePressure(p[2]!) : 1
    // Le lissage à constante de temps (A38a), comme au canvas : après la
    // stabilisation, sur l'horodatage de l'échantillon ; la vitesse ci-dessus
    // reste mesurée sur la position stabilisée.
    let lx = sx
    let ly = sy
    if (tau > 0) {
      lisserPas(lissagePad, sx, sy, p[3]!, tau)
      lx = lissagePad.x
      ly = lissagePad.y
    }
    // MÊME produit qu'au canvas (`canalLargeur`), avec le même facteur exact 1
    // quand l'inclinaison est neutre. Un essai tracé à la SOURIS porte un angle
    // de 0° : le bloc montre alors ce que la souris montre, c'est-à-dire rien —
    // et c'est la vérité, pas une panne.
    out[i] = [lx, ly, base * f * facteurTilt(p[4] ?? 0)]
  }
  return out
}

/** Ajoute les triangles `[debut, fin[` au chemin courant de `g`. */
function remplirLot(
  g: CanvasRenderingContext2D,
  pos: Float32Array,
  idx: Uint32Array,
  debut: number,
  fin: number,
): void {
  for (let k = debut; k < fin; k += 3) {
    const a = idx[k]! * 2
    const b = idx[k + 1]! * 2
    const c = idx[k + 2]! * 2
    const ax = pos[a]!
    const ay = pos[a + 1]!
    const bx = pos[b]!
    const by = pos[b + 1]!
    const cx = pos[c]!
    const cy = pos[c + 1]!
    /**
     * ORIENTATION NORMALISÉE avant l'ajout au chemin. Le remplissage « non
     * nul » somme des tours SIGNÉS : deux triangles de sens opposés se
     * soustraient, et un ruban qui revient sur lui-même (grosse brosse sur une
     * courbe serrée — leçon n°69) se perforerait. Tous émis dans le même sens,
     * le tour ne peut que s'ajouter : l'union est pleine, et les arêtes
     * intérieures d'un même lot disparaissent.
     */
    const aire = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
    if (aire === 0) continue // dégénérés (bouts tranchés, disques écrasés)
    g.moveTo(ax, ay)
    if (aire > 0) {
      g.lineTo(bx, by)
      g.lineTo(cx, cy)
    } else {
      g.lineTo(cx, cy)
      g.lineTo(bx, by)
    }
    g.closePath()
  }
}

/** `[x, y, pression BRUTE, horodatage]` — cf. `Essai.pts`. L'horodatage vient
 * de l'ÉVÉNEMENT (donc de chaque échantillon coalescé), jamais d'une horloge
 * lue au traitement : c'est ce qui rend la vitesse rejouable à l'identique.
 * La pression passe par `pressionDe`, comme au canvas (A37) : `tenue` est la
 * pression du point précédent de l'essai, le repli 0,5 au posé — l'essai n'a
 * donc pas d'état à lui, son dernier point en tient lieu. */
function pointEssai(e: PointerEvent, r: DOMRect, tenue: number): number[] {
  /**
   * L'inclinaison est lue INCONDITIONNELLEMENT ici, contrairement au canvas qui
   * saute la trigonométrie quand le réglage est neutre : c'est le bloc d'essai
   * qui doit répondre à « est-ce que MON stylet remonte quelque chose ? », et il
   * ne le pourrait pas si la lecture dépendait d'un réglage déjà tourné. Le pad
   * est plafonné à 900 points cumulés (4.3) — ce n'est pas un chemin chaud.
   */
  const t = inclinaison(e.tiltX, e.tiltY)
  // `t` vaut au minimum 0 et `tiltVuMax` part de −1 : cette seule comparaison
  // couvre aussi le tout premier point. (Le repli « et si c'est le premier »
  // était mort, écrit par réflexe.)
  if (t > tiltVuMax) tiltVuMax = t
  return [e.clientX - r.left, e.clientY - r.top, pressionDe(e, tenue), e.timeStamp, t]
}

/** Inclinaison MAXIMALE vue dans le bloc d'essai, en degrés. `-1` = aucun essai
 * tracé (distinct de `0`, qui veut dire « tracé, mais rien remonté »). Un
 * maximum et non l'angle courant : l'angle d'un instant pris au hasard d'un
 * rafraîchissement ne dirait rien du matériel. */
let tiltVuMax = -1

/**
 * Borne le TRAVAIL du bloc, pas seulement la longueur de sa liste : les plus
 * vieux essais tombent dès que le total de points dépasse le plafond.
 *
 * Le trait EN COURS n'est jamais rogné — on ne tronque pas un geste sous la
 * main, ce serait mentir sur le trait qu'on est en train de juger. La borne
 * réelle est donc « MAX_POINTS + le geste courant », exactement comme le trait
 * vif du canvas, dont `livePoints` n'est pas plafonné non plus : le bloc n'est
 * jamais plus lourd que le chemin qu'il imite.
 */
function bornerEssais(): void {
  let n = 0
  for (const e of essais) n += e.pts.length
  while (essais.length > 1 && (n > MAX_POINTS || essais.length > MAX_ESSAIS)) {
    n -= essais.shift()!.pts.length
  }
}

function installPad(): void {
  cnv = document.getElementById('studio-pad') as HTMLCanvasElement
  // Le libellé de la pastille (« Bloc d'essai » / « Forme de la gomme »).
  padBarre = document.querySelector('#studio-pad-menu-btn span')
  let rect: DOMRect | null = null
  cnv.addEventListener('pointerdown', (e) => {
    // Le posé ne traverse JAMAIS jusqu'au canvas de dessin.
    e.stopPropagation()
    e.preventDefault()
    // Le porteur ne se laisse pas voler : un second doigt n'ouvre pas un second
    // essai et son relâché n'arrête pas celui du premier (leçon n°55).
    if (padPointer !== -1 || tools === null || hooks === null) return
    padPointer = e.pointerId
    try {
      cnv!.setPointerCapture(e.pointerId)
    } catch {
      // pointeur déjà relâché (événement synthétique, stylet sorti)
    }
    // Rectangle lu UNE fois au posé : le panneau ne bouge pas pendant le geste,
    // donc aucune lecture de layout par événement (même règle que la pastille
    // de valeur de la sidebar).
    rect = cnv!.getBoundingClientRect()
    essaiEnCours = {
      pts: [pointEssai(e, rect, 0.5)],
      type: e.pointerType,
      // Couleur figée au tracé : ce n'est PAS un réglage de brosse, donc elle
      // ne suit pas les changements « live » (l'opacité, elle, les suit).
      color: tools.facets().eraserMode !== null ? GRIS_GOMME : hooks.color(),
    }
    essais.push(essaiEnCours)
    bornerEssais()
    planifierPad()
  })
  cnv.addEventListener('pointermove', (e) => {
    if (e.pointerId !== padPointer || essaiEnCours === null || rect === null) return
    // Événements coalescés comme au canvas : même densité de points, donc même
    // tracé — un essai qui reçoit moins de points mentirait sur le lissage.
    const co = e.getCoalescedEvents ? e.getCoalescedEvents() : []
    const pts = essaiEnCours.pts
    if (co.length > 0) for (const ev of co) pts.push(pointEssai(ev, rect, pts[pts.length - 1]![2]!))
    else pts.push(pointEssai(e, rect, pts[pts.length - 1]![2]!))
    // Le total grossit PENDANT le geste, pas seulement à son début : c'est ici
    // que le plafond doit mordre. Coût : une boucle sur ≤ 10 essais.
    bornerEssais()
    planifierPad()
  })
  /** Fin de l'essai. Avec événement : seul SON pointeur peut la déclencher.
   * Sans : extinction forcée (plus aucun événement n'arrivera). */
  const finEssai = (e?: PointerEvent): void => {
    if (padPointer === -1) return
    if (e !== undefined && e.pointerId !== padPointer) return
    padPointer = -1
    essaiEnCours = null
    rect = null
    /**
     * La LECTURE DU MATÉRIEL de la section Stylet (4.13) se nourrit des
     * essais tracés ici. Sans ce rafraîchissement au lâcher, elle resterait sur
     * « trace un trait dans le bloc d'essai » APRÈS qu'on en a tracé un —
     * c'est-à-dire que l'indicateur censé lever le doute sur le matériel serait
     * lui-même douteux (mesuré au banc : `aLuLeMateriel` faux). Au LÂCHER et pas
     * à chaque mouvement : un essai est un geste, son verdict est son résultat.
     */
    refresh()
  }
  cnv.addEventListener('pointerup', finEssai)
  cnv.addEventListener('pointercancel', finEssai)
  // Filets de sortie, même famille que ceux du pan et du sélecteur de couleur :
  // la capture peut échouer et le relâché tomber ailleurs, et un changement
  // d'onglet ne rend jamais la main.
  window.addEventListener('pointerup', finEssai)
  window.addEventListener('pointercancel', finEssai)
  window.addEventListener('blur', () => finEssai())
  // (« Effacer le bloc » vit dans le menu de la pastille depuis UI-2 :
  // `installBarre`.)
  // Le panneau est dimensionné par la fenêtre : sa toile doit se re-mesurer
  // quand elle change, mais UNIQUEMENT s'il est ouvert (fermé, il ne coûte rien).
  window.addEventListener('resize', () => {
    if (!ouvert) return
    mesurerPad()
    planifierPad()
    planifierApercu()
  })
}

// ═══════════════ l'éditeur de courbe de pression (tranche 4.4) ═══════════════

/** Rayon de saisie d'une poignée, en px CSS. Généreux : c'est un geste au
 * doigt autant qu'à la souris, et une poignée manquée AJOUTE un nœud. */
const PRISE_PX = 11
/** Marge au-delà du carré à partir de laquelle un nœud lâché est SUPPRIMÉ
 * (geste de Procreate : on jette la poignée hors du graphe). */
const REJET_PX = 14

interface Editeur {
  cnv: HTMLCanvasElement
  ctx: CanvasRenderingContext2D | null
  /**
   * LA PORTÉE de cet éditeur, FIXE (UI-2) : celui du Studio édite la courbe de
   * la brosse, celui des Préférences celle de toutes les brosses. Avant UI-2,
   * un seul éditeur basculait entre les deux par un segmenté — la globale a
   * quitté le Studio, et chaque éditeur garde la sienne.
   */
  portee: Portee
  /** Côté du carré en px CSS entiers — UN SEUL référentiel pour le dessin et
   * pour la saisie des poignées (cf. `appliquerCote`). Sert aussi de mémo :
   * `0` = pas encore dimensionné, et le graphe ne se dessine pas. */
  cote: number
  /** Porteur du geste (−1 = aucun) et poignée tirée. Les deux montent et
   * retombent ENSEMBLE, sur tous les chemins (leçons n°49/55/71). */
  pointer: number
  noeud: number
  /** Le nœud tiré est-il actuellement HORS du carré (donc promis au rejet) ?
   * Sert à l'indicateur : on ne supprime jamais sans l'avoir annoncé. */
  rejet: boolean
  rect: DOMRect | null
  /** L'outil dont on tient la courbe, lu au posé. Un geste appartient à son
   * pointeur (leçon n°70) — mais une courbe étant PAR BROSSE, celui-ci
   * appartient AUSSI à sa brosse : sans ce mémo, deux mains (poignée tenue
   * d'un côté, `b` de l'autre) feraient éditer puis persister la courbe d'un
   * autre outil. Le refus au clavier ferme la porte (`canSwitchTool`) ; ceci
   * est la ceinture, pour tout chemin qui l'ouvrirait plus tard. */
  cle: CleCourbe | null
}

/** Les éditeurs vivants — deux au plus (Studio, Préférences), parcourus sans
 * allocation. */
const editeurs: Editeur[] = []
/** Celui du Studio (portée « brosse ») : la fermeture du Studio rejoue sa fin
 * de geste. */
let editBrosse: Editeur | null = null
/** Échantillons du tracé, RÉUTILISÉS d'un redessin à l'autre : 64 segments
 * suffisent sur 200 px de côté (~3 px par segment) et le graphe se redessine à
 * chaque `pointermove` d'une poignée. Partagés par les deux éditeurs : chaque
 * dessin les remplit puis les consomme aussitôt. */
const N_TRACE = 64
const trace: number[] = new Array<number>(N_TRACE + 1).fill(0)

/**
 * Applique un nouveau côté au carré. La taille lui est DONNÉE (par le
 * `ResizeObserver` d'`installCourbe`) : ce module ne lit jamais de layout.
 *
 * Trois raisons, dans l'ordre où elles se sont imposées. (1) Le lire dans le
 * rafraîchissement forçait un recalcul de layout à chaque `pointermove` d'une
 * poignée et à chaque `refreshControls` — ~120/s quand une autre entrée tient
 * un curseur. (2) Le lire dans un gestionnaire `resize` rend la taille d'AVANT
 * : mesuré dans les deux sens, fenêtre rétrécie le carré annonçait 120 px et
 * gardait une toile de 220, un cran de retard PERMANENT (le mémo verrouille la
 * valeur périmée). (3) Différer d'une frame corrigeait (1) et (2) mais faisait
 * dépendre la justesse d'une frame PRODUITE — mesuré : sans rien pour animer
 * la page, la correction n'arrivait pas en 300 ms. C'est la leçon n°21, prise
 * par l'autre bout. Le `ResizeObserver` livre la taille SETTLED en donnée,
 * sans lecture et sans horloge.
 *
 * MÉMO conservé : écrire `cnv.width` efface la toile et réinitialise son
 * contexte, on ne le fait donc que sur un vrai changement de côté. C'est aussi
 * ce qui interdit la boucle — poser `style.height` re-notifie l'observateur,
 * qui revient ici avec la MÊME largeur et ressort aussitôt.
 */
function appliquerCote(ed: Editeur, large: number): void {
  if (large < 1 || large === ed.cote) return
  const dpr = window.devicePixelRatio || 1
  ed.cnv.width = Math.round(large * dpr)
  ed.cnv.height = ed.cnv.width // carré : le graphe est en unités [0,1]²
  // UN SEUL référentiel pour tout le graphe : le côté en px CSS ENTIER. Il sert
  // au dessin ET au test de saisie des poignées, donc les deux ne peuvent pas
  // diverger (leçon n°50). Le tampon d'appareil peut
  // dépasser d'un demi-pixel après l'arrondi — sans conséquence ici : rien
  // n'est rééchantillonné (pas de `drawImage`, à la différence du bloc d'essai).
  ed.cote = large
  ed.cnv.style.height = `${large}px`
  if (ed.ctx === null) ed.ctx = ed.cnv.getContext('2d')
  ed.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

/** Graphe → px CSS. y est INVERSÉ : la sortie 1 est en haut, comme chez
 * Procreate (« haut = 100 % d'épaisseur »). */
function gx(ed: Editeur, x: number): number {
  return x * ed.cote
}
function gy(ed: Editeur, y: number): number {
  return (1 - y) * ed.cote
}

function dessinerCourbe(ed: Editeur): void {
  if (ed.ctx === null || ed.cote < 1) return
  const g = ed.ctx
  const c = ed.cote
  const portee = ed.portee
  const noeuds = lireCourbe(portee)
  const vif = porteeEditable(portee)
  g.clearRect(0, 0, c, c)
  g.fillStyle = jeton('surface-basse')
  g.fillRect(0, 0, c, c)
  // grille 4×4 (le « graphe 4×4 » du handbook) + diagonale de référence
  g.strokeStyle = jeton('voile-08')
  g.lineWidth = 1
  g.beginPath()
  for (let i = 1; i < 4; i++) {
    const t = (i / 4) * c
    g.moveTo(t, 0)
    g.lineTo(t, c)
    g.moveTo(0, t)
    g.lineTo(c, t)
  }
  g.stroke()
  g.strokeStyle = jeton('voile-18')
  g.setLineDash([3, 3])
  g.beginPath()
  g.moveTo(0, c)
  g.lineTo(c, 0)
  g.stroke()
  g.setLineDash([])
  /**
   * COURBE RÉSULTANTE en pointillé clair, quand la GLOBALE n'est pas la
   * diagonale : c'est `shapePressure` — la table même que le trait utilisera.
   * Sans elle, un utilisateur qui a calibré sa globale verrait sa courbe de
   * brosse tracée « toute seule » et ne comprendrait pas le trait qu'il obtient
   * (règle UX de Reda : jamais d'état qui agit sans être montré).
   *
   * Sur l'éditeur de la BROSSE seulement (UI-2) : dans les Préférences, la
   * résultante dépendrait de l'outil courant, que ce panneau ne nomme nulle
   * part — un tracé qui change selon un état invisible.
   */
  if (portee === 'brosse' && vif && !estIdentitePortee('globale')) {
    g.strokeStyle = jeton('texte-graphe')
    g.lineWidth = 1.5
    g.setLineDash([4, 3])
    g.beginPath()
    for (let i = 0; i <= N_TRACE; i++) {
      const x = i / N_TRACE
      const y = shapePressure(x)
      if (i === 0) g.moveTo(gx(ed, x), gy(ed, y))
      else g.lineTo(gx(ed, x), gy(ed, y))
    }
    g.stroke()
    g.setLineDash([])
  }
  // La courbe éditée : échantillonnée par `pressure.ts` lui-même, jamais
  // ré-interpolée ici (leçon n°60 — deux implémentations de la même règle
  // divergent, et c'est le dessin qui mentirait sur ce que fait le moteur).
  echantillonnerCourbe(portee, trace)
  // T9 : les trois derniers littéraux de couleur du fichier passent aux jetons.
  // C'est un canvas-2D, où `var()` ne résout pas — d'où `jeton()`, qui les lit
  // au montage et les relit à chaque bascule d'apparence. La courbe ÉTEINTE
  // prend le lavis d'accent existant plutôt qu'une quatrième opacité inventée :
  // deux alphas voisins (0,35 et 0,40) disaient la même chose.
  g.strokeStyle = vif ? jeton('accent') : jeton('accent-voile-fort')
  g.lineWidth = 2
  g.beginPath()
  for (let i = 0; i <= N_TRACE; i++) {
    const x = i / N_TRACE
    if (i === 0) g.moveTo(gx(ed, x), gy(ed, trace[i]!))
    else g.lineTo(gx(ed, x), gy(ed, trace[i]!))
  }
  g.stroke()
  // poignées
  for (let i = 0; i < noeuds.length; i++) {
    const n = noeuds[i]!
    const tire = ed.pointer !== -1 && ed.noeud === i
    g.beginPath()
    g.arc(gx(ed, n.x), gy(ed, n.y), tire ? 6 : 5, 0, Math.PI * 2)
    // Le rouge de REJET rejoint la famille `danger` : il dit exactement ce
    // qu'elle dit — un geste qui ne prendra pas —, et un rouge à lui seul aurait
    // continué de vieillir dans son coin.
    g.fillStyle =
      tire && ed.rejet ? jeton('danger') : vif ? jeton('accent') : jeton('accent-voile-fort')
    g.fill()
    g.lineWidth = 1.5
    g.strokeStyle = jeton('cerne-vif')
    g.stroke()
  }
}

/**
 * Une poignée de courbe est-elle tenue ? Lu par `canSwitchTool` (main.ts) :
 * ce geste-là VERROUILLE le changement d'outil, comme un trait en cours, parce
 * qu'une courbe de pression appartient à une brosse. Deux comparaisons
 * d'entiers au plus (une par éditeur) ; la poignée de la GLOBALE verrouille
 * aussi — sans nécessité, mais un geste tenu reste un geste tenu.
 */
export function isCourbeDragging(): boolean {
  for (const ed of editeurs) if (ed.pointer !== -1) return true
  return false
}

/** Fin du geste sur une poignée, quelle que soit la sortie. Le rejet (nœud
 * lâché hors du carré) se décide ICI, sur la dernière position connue. */
function finCourbe(ed: Editeur, ev?: PointerEvent): void {
  if (ed.pointer === -1) return
  if (ev !== undefined && ev.pointerId !== ed.pointer) return
  // Le rejet ne vaut que sur la courbe TENUE : une fermeture par l'API (changement
  // d'outil → `refresh` → `closeStudio`) arrive avant tout `pointermove`, les tables
  // déjà re-pointées sur la brosse d'ARRIVÉE — on n'y supprime rien (garde UI-2).
  if (ed.rejet && (ed.portee !== 'brosse' || ed.cle === cleCourbeActive())) supprimerNoeud(ed.portee, ed.noeud)
  ed.pointer = -1
  ed.noeud = -1
  ed.rejet = false
  ed.rect = null
  ed.cle = null
  // Point de REPOS du geste : c'est ici qu'on écrit sur le disque, pas à
  // chaque pixel de glissement.
  enregistrerCourbes()
  dessinerCourbe(ed)
}

function installCourbe(host: HTMLElement, portee: Portee): Editeur {
  const cnv = document.createElement('canvas')
  cnv.className = 'courbe-pression'
  cnv.title = 'Courbe de pression — glisser une poignée ; cliquer ailleurs en ajoute une ; la lâcher hors du carré la supprime'
  host.appendChild(cnv)
  const ed: Editeur = { cnv, ctx: null, portee, cote: 0, pointer: -1, noeud: -1, rejet: false, rect: null, cle: null }
  editeurs.push(ed)
  /**
   * LA source unique de la taille du carré — et la seule de tout le fichier qui
   * n'ait besoin ni d'une lecture de layout, ni d'une horloge (cf.
   * `appliquerCote`). Elle couvre les trois moments où le côté change : la
   * section (ou l'onglet) qui s'affiche (0 → côté), la fenêtre qui bouge, et la
   * première observation. Rien à désarmer à la fermeture : sans changement de
   * boîte, l'observateur ne coûte rien.
   */
  new ResizeObserver((entrees) => {
    const e = entrees[entrees.length - 1]
    if (e === undefined) return
    appliquerCote(ed, Math.round(e.contentRect.width))
    dessinerCourbe(ed)
  }).observe(cnv)

  cnv.addEventListener('pointerdown', (e) => {
    // Le posé ne traverse JAMAIS jusqu'au canvas de dessin.
    e.stopPropagation()
    e.preventDefault()
    if (ed.pointer !== -1 || ed.cote < 1) return
    if (!porteeEditable(portee)) return
    const r = cnv.getBoundingClientRect()
    const x = (e.clientX - r.left) / ed.cote
    const y = 1 - (e.clientY - r.top) / ed.cote
    const noeuds = lireCourbe(portee)
    let cible = -1
    let meilleur = PRISE_PX * PRISE_PX
    for (let i = 0; i < noeuds.length; i++) {
      const n = noeuds[i]!
      const dx = gx(ed, n.x) - (e.clientX - r.left)
      const dy = gy(ed, n.y) - (e.clientY - r.top)
      const d = dx * dx + dy * dy
      if (d <= meilleur) {
        meilleur = d
        cible = i
      }
    }
    if (cible === -1) cible = ajouterNoeud(portee, x, y)
    if (cible === -1) return // courbe pleine, ou trop près d'une voisine
    ed.pointer = e.pointerId
    ed.noeud = cible
    ed.rejet = false
    // Rectangle ET COURBE lus UNE fois au posé : le panneau ne bouge pas
    // pendant le geste (même règle que la pastille de la sidebar et que le
    // bloc d'essai), et la courbe éditée ne doit pas changer sous la poignée.
    ed.rect = r
    ed.cle = cleCourbeActive()
    try {
      cnv.setPointerCapture(e.pointerId)
    } catch {
      // pointeur déjà relâché (événement synthétique, stylet sorti)
    }
    deplacerNoeud(portee, cible, x, y)
  })

  cnv.addEventListener('pointermove', (e) => {
    if (e.pointerId !== ed.pointer || ed.rect === null) return
    // CEINTURE : l'outil a changé sous la poignée malgré le refus au clavier
    // (`canSwitchTool`) — on n'écrit RIEN dans la courbe d'arrivée, on rend la
    // main. `rejet` est éteint d'abord : la sortie ne doit pas emporter un
    // nœud de la courbe qu'on vient de rejoindre.
    if (portee === 'brosse' && ed.cle !== cleCourbeActive()) {
      ed.rejet = false
      finCourbe(ed)
      return
    }
    const r = ed.rect
    const px = e.clientX - r.left
    const py = e.clientY - r.top
    const interieur = ed.noeud > 0 && ed.noeud < lireCourbe(portee).length - 1
    ed.rejet =
      interieur &&
      (px < -REJET_PX || px > ed.cote + REJET_PX || py < -REJET_PX || py > ed.cote + REJET_PX)
    deplacerNoeud(portee, ed.noeud, px / ed.cote, 1 - py / ed.cote)
  })

  const fin = (e: PointerEvent): void => finCourbe(ed, e)
  cnv.addEventListener('pointerup', fin)
  cnv.addEventListener('pointercancel', fin)
  // Filets de sortie, même famille que le pan, le sélecteur de couleur et le
  // bloc d'essai : la capture peut échouer et le relâché tomber ailleurs, et un
  // changement d'onglet ne rend jamais la main (leçon n°71).
  window.addEventListener('pointerup', fin)
  window.addEventListener('pointercancel', fin)
  window.addEventListener('blur', () => finCourbe(ed))
  return ed
}

/**
 * LES DEUX RÉGLAGES GLOBAUX, posés dans les Préférences (UI-2) : la courbe de
 * pression de TOUTES les brosses et la prédiction d'entrée. Ils vivaient dans
 * le Studio « en attendant les Préférences » (l'aveu est dans `prefs.ts`) ;
 * Procreate les range sous Préférences › Pressure and Smoothing. Câblés ICI et
 * pas dans `prefs.ts` : l'éditeur de courbe vit dans ce module, et le hub des
 * Préférences tient à n'importer qu'une feuille (`theme.ts`).
 *
 * Mêmes modèles, mêmes portes, mêmes repos qu'au Studio : `input` applique,
 * `change` (relâché) et la fin de geste d'une poignée enregistrent, et le filet
 * `blur` de `reposReglages` couvre l'onglet quitté en plein glissement.
 */
function installGlobaux(): void {
  const hote = document.getElementById('pref-courbe-globale')
  if (hote !== null) {
    const ed = installCourbe(hote, 'globale')
    const pied = document.createElement('div')
    pied.className = 'pref-courbe-pied'
    const etat = document.createElement('span')
    const bReset = document.createElement('button')
    bReset.textContent = 'Réinitialiser'
    bReset.title = 'Revenir à la diagonale (réponse neutre)'
    pied.append(etat, bReset)
    hote.appendChild(pied)
    const rafraichir = (): void => {
      const n = lireCourbe('globale').length
      etat.textContent = estIdentitePortee('globale')
        ? 'Réponse neutre'
        : `Réponse personnalisée · ${n}/${maxNoeuds('globale')}`
      bReset.disabled = estIdentitePortee('globale')
      dessinerCourbe(ed)
    }
    auPose(bReset, () => {
      // `reinitialiser` enregistre lui-même (repos) et notifie les abonnés.
      reinitialiser('globale')
    })
    onCourbeChange(rafraichir)
    rafraichir()
  }
  const pred = document.getElementById('pref-prediction') as HTMLInputElement | null
  const predVal = document.getElementById('pref-prediction-val')
  const predLec = document.getElementById('pref-prediction-lecture')
  if (pred !== null) {
    // Bornes REÇUES du modèle (`PRED_DEF`), comme au Studio.
    pred.min = String(PRED_DEF.min)
    pred.max = String(PRED_DEF.max)
    pred.step = String(PRED_DEF.step)
    pred.title = 'Avance de la pointe (ms)'
    const refleter = (): void => {
      const h = horizonPrediction()
      pred.value = String(h)
      const lib = `${h} ms`
      if (predVal !== null) predVal.textContent = lib
      pred.setAttribute('aria-valuetext', lib)
      // Coût ANNONCÉ par le MOTEUR (`avanceEstimee` rejoue la vraie fonction),
      // jamais recalculé ici (leçon n°60).
      if (predLec !== null) {
        predLec.textContent = `Avance estimée : ${h === 0 ? '0' : `~${vir(avanceEstimee(VITESSE_REF))}`} px`
      }
    }
    pred.addEventListener('input', () => setHorizonPrediction(Number(pred.value)))
    pred.addEventListener('change', () => enregistrerPrediction())
    onPredictionChange(refleter)
    refleter()
  }
  /**
   * « Valeurs d'usine » de l'onglet promet de remettre TOUS ses réglages : les
   * deux arrivants en font partie, sinon le bouton mentirait par omission.
   * Usine = la diagonale et 0 ms (le neutre de `predict.ts`, `horizonMs = 0`).
   * Écouteur À CÔTÉ de celui de `prefs.ts`, qui ignore tout de ces modèles.
   */
  document.getElementById('pref-usine')?.addEventListener('pointerdown', () => {
    reinitialiser('globale')
    setHorizonPrediction(0)
    enregistrerPrediction()
  })
}

// ═══════════════ les sections ═══════════════

/**
 * LES GLYPHES DE LA NAV (UI-2) — au trait, 18 px, dans la grammaire des icônes
 * de la barre (`viewBox` 20, trait 1,5, `currentColor`) : aucun emoji, aucune
 * police d'icônes. Des CONSTANTES de ce fichier, jamais une donnée — c'est ce
 * qui permet de les poser par `innerHTML` sans rien lire d'extérieur.
 */
const ICONES = {
  gomme: '<path d="m5.5 12.6 5.6-5.6a1.4 1.4 0 0 1 2 0l2.3 2.3a1.4 1.4 0 0 1 0 2l-4.2 4.2H8z"/><path d="M4.5 15.5h11"/>',
  stabilisation: '<path d="M3 8c1.3-2.2 2.5-2.2 3.8 0s2.5 2.2 3.8 0 2.5-2.2 3.8 0"/><path d="M3 13.5h14"/>',
  effilage: '<path d="M2.5 10C6 6.6 14 6.6 17.5 10 14 13.4 6 13.4 2.5 10z"/>',
  forme: '<circle cx="8" cy="8" r="4.5"/><rect x="9.5" y="9.5" width="7" height="7" rx="1.2"/>',
  grain: '<path d="M5 5h.01M10 5h.01M15 5h.01M7.5 10h.01M12.5 10h.01M5 15h.01M10 15h.01M15 15h.01" stroke-width="2.4"/>',
  couleur: '<circle cx="10" cy="10" r="6.5"/><path d="M10 10V3.5M10 10l5.6 3.2M10 10l-5.6 3.2"/>',
  dynamique: '<path d="M3 7h5M2 10h7M3 13h5"/><path d="m12 6 4 4-4 4"/>',
  stylet: '<path d="M14.4 3.6a1.5 1.5 0 0 1 2.1 2.1L8 14.2l-3.1.9.9-3.1z"/><path d="M12.6 5.4l2 2"/>',
  proprietes: '<circle cx="10" cy="10" r="7"/><path d="M10 9v5"/><path d="M10 6.2h.01" stroke-width="2"/>',
} as const

function ajouterSection(
  id: keyof typeof ICONES,
  nom: string,
  garnir: (host: HTMLDivElement) => () => void,
  visible?: () => boolean,
): void {
  const b = document.createElement('button')
  // L'infobulle EST le libellé quand la nav se réduit à ses icônes (< 1100 px).
  b.title = nom
  // `data-section` : la clef STABLE que visent les bancs (le libellé, lui, a
  // déjà changé — « Apple Pencil » est devenu « Stylet »).
  b.dataset.section = id
  b.id = `studio-onglet-${id}`
  b.setAttribute('role', 'tab')
  b.setAttribute('aria-controls', `studio-section-${id}`)
  b.setAttribute('aria-selected', 'false')
  b.tabIndex = -1
  b.innerHTML = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[id]}</svg>`
  const lib = document.createElement('span')
  lib.textContent = nom
  b.appendChild(lib)
  b.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    selectSection(id)
  })
  listeEl!.appendChild(b)
  const host = document.createElement('div')
  host.id = `studio-section-${id}`
  host.setAttribute('role', 'tabpanel')
  host.setAttribute('aria-labelledby', b.id)
  host.style.display = 'none'
  corpsEl!.appendChild(host)
  const refresh = garnir(host)
  const pistes = Array.from(host.querySelectorAll<HTMLInputElement>("input[type='range']"))
  const capsules = pistes.map((i) => i.parentElement?.querySelector<HTMLElement>('.valeur') ?? null)
  sections.push({ id, nom, icone: ICONES[id], visible, el: host, refresh, bouton: b, pistes, capsules })
}

function construireSections(): void {
  const t = (): Tools => tools!

  // L'ORDRE DE PROCREATE (UI-2), restreint à ce qui existe : (Gomme) ·
  // Stabilisation · Effilage · Forme · Grain · Dynamique de couleur ·
  // Dynamique · Stylet · Propriétés. La nav suit l'ordre des appels.
  ajouterSection(
    'gomme',
    'Gomme',
    (host) => {
      titre(
        host,
        'Gomme',
        'Une brosse à part entière : sa taille, sa pression, sa vitesse, sa stabilisation, ses fuseaux et son embout se règlent dans les autres sections.',
      )
      // Le refus de l'opacité de gomme (un test de profondeur ne mélange pas)
      // est dans le comparatif, comme les autres refus techniques.
      // « Trait entier » : le mot du bandeau du panneau de la gomme (TG).
      const [bp, bt] = segmente(host, 'Mode', [
        ['Pixel', 'Efface au passage, comme un pinceau', () => t().setEraserMode('pixel')],
        ['Trait entier', 'Retire le trait entier touché', () => t().setEraserMode('stroke')],
      ]) as [HTMLButtonElement, HTMLButtonElement]
      /**
       * PORTÉE ET ÉCHELLE (TG) — descendues des rangées du popover : des réglages
       * rares, que le bandeau du panneau RÉSUME et dont il ouvre cette section.
       * Mêmes écrivains (`setEraserAllLayers`, `setEraserEchelle` : modèle,
       * disque, reflets), mêmes infobulles qu'avant, et les ids des deux
       * boutons d'échelle gardés (les bancs les visent).
       */
      const [pa, pt] = segmente(host, 'Portée', [
        ['Calque actif', 'La gomme ne touche que le calque actif (comportement par défaut)', () => t().setEraserAllLayers(false)],
        [
          'Tous les calques',
          'La gomme mord tous les calques VISIBLES et NON VERROUILLÉS — un calque masqué ou verrouillé est épargné en silence',
          () => t().setEraserAllLayers(true),
        ],
      ]) as [HTMLButtonElement, HTMLButtonElement]
      /**
       * ⚠️ LE GARDE `disabled` EST DANS L'ACTION, pas laissé au navigateur :
       * Chrome livre `pointerdown` à un bouton désactivé (seul le `click` est
       * retenu), et `bouton` agit au posé. Sans lui, un clic sur l'Échelle
       * atténuée sous « Pixel » la changeait quand même (mesuré, y compris sur
       * l'ancienne rangée du popover) — le mensonge que l'atténuation promet
       * d'éviter.
       */
      const [et, ec] = segmente(host, 'Échelle', [
        [
          'Toutes',
          'La gomme efface l’encre de toutes les échelles (comportement par défaut)',
          () => {
            if (!et.disabled) t().setEraserEchelle(false)
          },
        ],
        [
          'Cette échelle',
          'La gomme n’efface que l’encre tracée à moins de trois octaves de zoom de l’échelle courante — le détail plus fin et le décor plus gros sont épargnés',
          () => {
            if (!ec.disabled) t().setEraserEchelle(true)
          },
        ],
      ]) as [HTMLButtonElement, HTMLButtonElement]
      et.id = 'btn-gomme-echelle-toutes'
      ec.id = 'btn-gomme-echelle-cette'
      const rangeeEchelle = et.closest('.reglage') as HTMLDivElement
      /**
       * LA FORME (bloc 7, gomme comme Procreate) — celle de la carte choisie sous
       * la gomme dans la bibliothèque : « Gomme » (la sienne, réglée dans les
       * autres sections) ou le nom de la brosse empruntée. Une lecture : la
       * forme se CHOISIT au panneau de la gomme, pas ici.
       */
      const lecForme = lecture(host, 'Forme')
      lecForme.parentElement!.title = 'La forme se choisit au panneau de la Gomme : une carte de la bibliothèque, ou la carte Gomme'
      // Une carte PLATE empruntée : son bout est arrondi sous la gomme (`tipGomme`).
      const noteArrondi = sousLibelle(host, NOTE_BOUT_ARRONDI, NOTE_BOUT_ARRONDI_DETAIL)
      return () => {
        const emprunt = t().facets().formeEmpruntee
        const forme = emprunt === '' ? 'Gomme' : emprunt
        if (lecForme.textContent !== forme) lecForme.textContent = forme
        noteArrondi.style.display = t().facets().boutArrondi ? '' : 'none'
        const m = t().facets().eraserMode
        cocher(bp, m === 'pixel')
        cocher(bt, m === 'stroke')
        cocher(pa, !t().eraserAllLayers)
        cocher(pt, t().eraserAllLayers)
        cocher(et, !t().eraserEchelle)
        cocher(ec, t().eraserEchelle)
        /**
         * ÉCHELLE ATTÉNUÉE SOUS « PIXEL » (A20, T9 — arbitrage 2.2.1 de Reda,
         * « atténuer ») : le filtre compare le `drawZoom` d'un TRAIT, et la
         * gomme pixel n'en désigne aucun. La rangée reste à sa place, en
         * retrait (`hors-outil`), ses boutons `disabled`, et son titre dit
         * pourquoi. La règle qui vivait sur la rangée du popover, déménagée.
         */
        const utile = m === 'stroke'
        rangeeEchelle.classList.toggle('hors-outil', !utile)
        rangeeEchelle.title = utile
          ? ''
          : 'Sans effet avec la gomme au passage (Pixel) : elle efface l’encre sans jamais désigner de trait. Passez la gomme en « Trait entier » pour filtrer par échelle.'
        if (utile) rangeeEchelle.removeAttribute('aria-disabled')
        else rangeeEchelle.setAttribute('aria-disabled', 'true')
        et.disabled = !utile
        ec.disabled = !utile
      }
    },
    () => tools !== null && tools.tool === 'eraser',
  )

  ajouterSection('stabilisation', 'Stabilisation', (host) => {
    titre(host, 'Stabilisation', 'Trois façons de calmer la main, et toutes retardent la pointe : de la stabilité contre de la latence, chiffrée sous les curseurs.')
    const c = curseur(host, 'Lissage', 'StreamLine — tirez la ligne vers la moyenne du geste (appliqué au rendu)', (v) => t().setFacet('streamline', v))
    // Le Lissage est de la FORME (le reste de la section, des tables d'entrée de l'outil).
    const noteLissage = sousLibelle(host, '')
    const filtre = curseur(host, 'Filtre de mouvement', 'Écrête les tremblements sans moyenner : le geste voulu passe entier. Indépendant de la vitesse. Agit à la saisie : définitif.', (v) => setReglage('filtre', v))
    const expr = curseur(host, 'Expression', "Rend de la main au trait filtré. Sans effet si le filtre est à zéro.", (v) => setReglage('expression', v))
    const stab = curseur(host, 'Stabilisation', 'Moyenne glissante, plus large quand le geste accélère. Agit à la saisie : définitif.', (v) => setReglage('stab', v))
    // Bornes REÇUES du modèle (`STAB_DEF`) et non écrites ici : la mémoire de
    // brosse (4.9) ramène ses valeurs relues sur cette grille-là, et deux jeux
    // de littéraux auraient divergé au premier changement de pas.
    for (const c of [filtre, expr, stab]) {
      c.input.min = String(STAB_DEF.min)
      c.input.max = String(STAB_DEF.max)
      c.input.step = String(STAB_DEF.step)
    }
    const retardFiltre = lecture(host, 'Filtre : écart en travers')
    const retardStab = lecture(host, 'Stabilisation : retard')
    // La PRÉDICTION D'ENTRÉE (4.14), l'autre bout du même échange
    // stabilité/latence, est un réglage GLOBAL : elle a rejoint les Préférences
    // (UI-2, `installGlobaux`) — le Studio ne règle plus qu'UNE brosse.
    return () => {
      const f = t().facets()
      c.input.min = String(f.streamline.min)
      c.input.max = String(f.streamline.max)
      c.input.step = String(f.streamline.step)
      c.input.value = String(f.streamline.value)
      c.input.disabled = !f.streamline.actif
      c.valeur.textContent = f.streamline.actif ? `${Math.round(f.streamline.value * 100)} %` : '—'
      formeEmpruntee([c.input.parentElement], noteLissage, f.formeEmpruntee)
      const ed = stabilisationEditable()
      const rf = reglage('filtre')
      const rs = reglage('stab')
      const re = reglage('expression')
      for (const [ctl, v] of [
        [filtre, rf],
        [expr, re],
        [stab, rs],
      ] as Array<[{ input: HTMLInputElement; valeur: HTMLSpanElement }, number]>) {
        ctl.input.value = String(v)
        ctl.input.disabled = !ed
        ctl.valeur.textContent = ed ? `${Math.round(v * 100)} %` : '—'
      }
      // L'expression ne pilote rien tant que le filtre est à zéro : on le DIT
      // plutôt que de laisser un curseur vivant qui ne fait rien (règle UX de
      // Reda — jamais de contrôle mort sans indication).
      expr.input.disabled = !ed || rf === 0
      // Coût ANNONCÉ, calculé par le MOTEUR (`retardEstime`) et pas ici : deux
      // exemplaires de cette algèbre divergeraient, et la première version de
      // cet affichage était justement fausse. Les deux termes sont séparés
      // parce qu'ils ne sont pas de même nature — l'un est un écart de virage
      // sans retard, l'autre un vrai retard permanent.
      const r = retardEstime()
      retardFiltre.textContent = !ed
        ? '—'
        : r.travers < 0.05
          ? 'aucun'
          : `${r.travers} px`
      retardStab.textContent = !ed
        ? '—'
        : r.echantillons < 0.5
          ? 'aucun'
          : `~${r.px} px · ${vir(r.echantillons)} échantillons`
    }
  })

  ajouterSection('effilage', 'Effilage', (host) => {
    titre(
      host,
      'Effilage',
      "Fuseaux d'extrémité, en multiples de la taille de brosse. Pointe : l'épaisseur qui reste tout au bout. Figés dans le trait au posé : seuls les traits suivants changent.",
    )
    const noteEffilage = sousLibelle(host, '')
    const deb = curseur(host, 'Fuseau de début', "Longueur du fuseau de début, en multiples de la taille de brosse", (v) => t().setTaper('debut', v))
    const fin = curseur(host, 'Fuseau de fin', "Longueur du fuseau de fin, en multiples de la taille de brosse", (v) => t().setTaper('fin', v))
    const bLie = interrupteur(host, 'Lier les deux bouts', 'Les deux fuseaux gardent la même longueur', () => t().setTaper('lie', !t().facets().taperLie))
    const pointe = curseur(host, 'Pointe', "Épaisseur restante au bout du fuseau (0 = pointe fine)", (v) => t().setTaper('pointe', v))
    const enPx = lecture(host, 'Longueurs obtenues')
    // ——— EFFILAGE D'OPACITÉ ET ATTÉNUATION (moteur de brosses, D2) — trait doux seulement ———
    // Hors trait doux, le groupe n'existe pas (D2 : un curseur qui n'agit pas
    // ne s'affiche pas) ; le refus écrit qu'il remplaçait est dans le
    // comparatif (`docs/comparatif-procreate-2026-09/2-brosses.md`).
    const titreOpa = titre(
      host,
      "Effilage d'opacité",
      "Les bouts s'évanouissent : l'opacité monte de zéro sur le fondu de début et redescend sur le fondu de fin. Atténuation : le trait s'éteint peu à peu le long du tracé.",
    )
    const cFD = curseur(host, 'Fondu de début', "Longueur du fondu d'opacité du début, en multiples de la taille de brosse (un trait plus court que ses fondus garde sa touche)", (v) => t().setOpacite('fonduDebut', v))
    const cFF = curseur(host, 'Fondu de fin', "Longueur du fondu d'opacité de la fin, en multiples de la taille de brosse (un trait plus court que ses fondus garde sa touche)", (v) => t().setOpacite('fonduFin', v))
    const cAtt = curseur(host, 'Atténuation', "0 % : aucune. Plus haut, le trait s'éteint plus tôt le long du tracé — à 100 %, après dix fois la taille de brosse.", (v) =>
      t().setOpacite('attenuation', v),
    )
    const lecOpa = lecture(host, 'Fondus obtenus')
    return () => {
      const f = t().facets()
      const fo = f.opacite
      const doux = fo.fonduDebut.actif
      titreOpa.style.display = doux ? '' : 'none'
      refleterOpacite(cFD, fo.fonduDebut, '×' + vir(fo.fonduDebut.value))
      refleterOpacite(cFF, fo.fonduFin, '×' + vir(fo.fonduFin.value))
      refleterOpacite(cAtt, fo.attenuation, `${Math.round(fo.attenuation.value * 100)} %`)
      lecOpa.parentElement!.style.display = doux ? '' : 'none'
      // Le RÉSULTAT en px de dessin, tel que servi au moteur (`brushParams`).
      lecOpa.textContent =
        `${libTaille(fo.fonduDebutPx)} → ${libTaille(fo.fonduFinPx)}` +
        (fo.attenuationPx > 0 ? ` · éteint après ${libTaille(Math.round(fo.attenuationPx))}` : '')
      const m = f.taperMul
      for (const [c, v] of [[deb, m.debut], [fin, m.fin]] as Array<[{ input: HTMLInputElement; valeur: HTMLSpanElement }, number]>) {
        c.input.min = String(m.min)
        c.input.max = String(m.max)
        c.input.step = String(m.step)
        c.input.value = String(v)
        c.input.disabled = !m.actif
        c.valeur.textContent = m.actif ? '×' + vir(v) : '—'
      }
      pointe.input.min = String(f.pointe.min)
      pointe.input.max = String(f.pointe.max)
      pointe.input.step = String(f.pointe.step)
      pointe.input.value = String(f.pointe.value)
      pointe.input.disabled = !f.pointe.actif
      pointe.valeur.textContent = f.pointe.actif ? `${Math.round(f.pointe.value * 100)} %` : '—'
      cocher(bLie, f.taperLie)
      bLie.disabled = !m.actif
      // Le RÉSULTAT en px de dessin — c'est ce que la main voit, et c'est la
      // même formule que celle servie au moteur (multiple × taille).
      enPx.textContent = m.actif ? `${libTaille(f.taperStart)} → ${libTaille(f.taperEnd)}` : '—'
      formeEmpruntee(
        [deb.input.parentElement, fin.input.parentElement, bLie.parentElement, pointe.input.parentElement, enPx.parentElement],
        noteEffilage,
        f.formeEmpruntee,
      )
    }
  })

  ajouterSection('forme', 'Forme', (host) => {
    titre(host, 'Forme', "L'embout du trait, choisi par brosse, gomme comprise : rond, ou coupé droit comme le bord franc d'un marqueur.")
    const [bRond, bPlat] = segmente(host, 'Embout', [
      ['Rond', 'Extrémités et virages arrondis', () => t().setTip('round')],
      ['Rectangulaire', 'Extrémités coupées droit, façon marqueur', () => t().setTip('flat')],
    ]) as [HTMLButtonElement, HTMLButtonElement]
    /**
     * DURETÉ (moteur de brosses, D1) — le bord DOUX d'une brosse à couverture
     * (l'Aérographe). Un ruban est net par nature : le curseur n'apparaît que
     * pour une brosse qui sait l'honorer, et la note dit pourquoi l'embout est
     * alors grisé (une couverture est ronde par construction).
     */
    const durete = curseur(host, 'Dureté', "Part du rayon peinte à pleine opacité : 0 % = tout le bord en dégradé, 100 % = bord net", (v) =>
      t().setDurete(v),
    )
    const lignDurete = durete.input.parentElement!
    // Dit POURQUOI l'embout est grisé : une couverture est ronde par construction.
    const noteDoux = sousLibelle(host, 'Embout rond · dureté réglable')
    const noteEmbout = sousLibelle(host, '')
    return () => {
      const f = t().facets()
      cocher(bRond, f.tip === 'round')
      cocher(bPlat, f.tip === 'flat')
      bRond.disabled = !f.tipActif
      bPlat.disabled = !f.tipActif
      formeEmpruntee([bRond.closest('.reglage')], noteEmbout, f.formeEmpruntee)
      lignDurete.style.display = f.durete.actif ? '' : 'none'
      noteDoux.style.display = f.durete.actif ? '' : 'none'
      durete.input.min = String(f.durete.min)
      durete.input.max = String(f.durete.max)
      durete.input.step = String(f.durete.step)
      durete.input.value = String(f.durete.value)
      durete.valeur.textContent = `${Math.round(f.durete.value * 100)} %`
    }
  })

  /**
   * GRAIN « Texturized » (8.9) — le seul grain qui tombe dans notre
   * architecture (le mur n°1 de la vague nomme les autres). Deux réglages de
   * natures différentes, et la section le dit : l'INTENSITÉ appartient à la
   * brosse, la TAILLE du motif au document — un grain est celui du papier, et
   * deux brosses grainées à deux échelles ne se ressembleraient pas.
   */
  ajouterSection('grain', 'Grain', (host) => {
    titre(
      host,
      'Grain',
      "Une matière fixée au dessin : elle suit le pan et grandit au zoom (Procreate la garde à l'échelle de l'écran). Encre opaque seulement.",
    )
    const c = curseur(host, 'Intensité', "0 = aucun grain. Le grain ramène la couleur de l'encre vers celle du papier.", (v) =>
      t().setGrain(v),
    )
    // Le REFUS qui mord (curseur grisé) se dit en une ligne, sous le curseur
    // qu'il grise ; la raison entière du modèle reste en infobulle.
    const pourquoi = sousLibelle(host, '')
    pourquoi.id = 'studio-grain-alerte'
    pourquoi.style.display = 'none'
    // A82 n°1 : la taille va à l'HÔTE (réglage de document), qui ne repasse
    // pas par `refreshControls` — sans ce `refresh`, la capsule restait sur
    // l'ancienne valeur pendant que la piste suivait la main.
    const taille = curseur(host, 'Taille du motif', 'En px de dessin, et pour tout le document — pas par brosse.', (v) => {
      hooks!.setGrainTaille(v)
      refresh()
    })
    taille.input.min = String(GRAIN_BORNES.echelle.min)
    taille.input.max = String(GRAIN_BORNES.echelle.max)
    taille.input.step = '1'
    // La PORTÉE reste dite : ce curseur change toutes les brosses grainées.
    sousLibelle(host, 'Tout le document')
    return () => {
      const f = t().facets()
      c.input.min = String(f.grain.min)
      c.input.max = String(f.grain.max)
      c.input.step = String(f.grain.step)
      c.input.value = String(f.grain.value)
      c.input.disabled = !f.grain.actif
      c.valeur.textContent = f.grain.actif ? `${Math.round(f.grain.value * 100)} %` : '—'
      taille.input.value = String(hooks!.grainTaille())
      taille.valeur.textContent = `${Math.round(hooks!.grainTaille())} px`
      // Le refus se DIT, et seulement quand il mord : sa ligne COURTE en clair,
      // remède compris (A82 n°3 — la couper à sa première proposition perdait
      // « remonte l'opacité à 100 % »), la raison entière en infobulle.
      const message = f.grain.raisonCourte === '' ? '' : f.durete.actif
        ? '⚠ Trait doux · choisissez une brosse opaque'
        : '⚠ Encre opaque · remontez l’opacité à 100 %'
      if (pourquoi.textContent !== message) pourquoi.textContent = message
      const alerte = f.grain.raisonCourte !== ''
      if (pourquoi.classList.contains('ui-alerte') !== alerte) pourquoi.classList.toggle('ui-alerte', alerte)
      if (alerte && pourquoi.getAttribute('role') !== 'alert') pourquoi.setAttribute('role', 'alert')
      else if (!alerte && pourquoi.hasAttribute('role')) pourquoi.removeAttribute('role')
      if (pourquoi.getAttribute('aria-live') !== 'polite') pourquoi.setAttribute('aria-live', 'polite')
      if (pourquoi.title !== f.grain.raison) pourquoi.title = f.grain.raison
      const display = alerte ? '' : 'none'
      if (pourquoi.style.display !== display) pourquoi.style.display = display
    }
  })

  ajouterSection('couleur', 'Dynamique de couleur', (host) => {
    // UI-1 : deux groupes, comme Procreate — le HASARD par trait (Stroke Color
    // Jitter), puis la PRESSION (qui n'a rien d'un hasard).
    // A82 n°4 (UI-2) : l'APERÇU passe EN TÊTE, sous son propre en-tête — il
    // montre les SIX canaux (la pression y est balayée de 0 à 1), il ne pouvait
    // donc pas rester rangé sous « Pression → couleur » comme s'il n'en disait
    // que la pression.
    titre(host, 'Aperçu', 'Ce que les réglages ci-dessous produiront, avant de tracer : huit tirages, la primaire et la secondaire en bouts.')
    /**
     * BANDE D'APERÇU — huit tirages du réglage courant, la primaire à gauche et
     * la secondaire à droite pour la référence.
     *
     * Elle est là pour la même raison que la lecture d'inclinaison de la section
     * Stylet (leçon n°81, application préventive de la n°64) : sans elle,
     * « la dynamique de couleur ne marche pas » serait indécidable entre un
     * curseur mal réglé, une secondaire égale à la primaire et un vrai bug — les
     * trois donnent des traits de la même couleur. Ici on VOIT ce que le réglage
     * produira avant de tracer.
     *
     * Ses tirages sont à GRAINE FIXE : sans ça la bande changerait à chaque
     * rafraîchissement (jusqu'à ~120/s quand un curseur est tenu) et clignoterait
     * au lieu d'informer. Elle rend donc la graine de production intacte —
     * regarder le panneau ne doit pas décaler la suite des traits à venir.
     */
    const bande = document.createElement('div')
    bande.className = 'reglage'
    const bandeLab = document.createElement('label')
    bandeLab.textContent = 'Tirages'
    bandeLab.title =
      'Huit tirages du réglage courant, plus la primaire et la secondaire en bouts. Dès qu’un canal est armé, la couleur est arrondie à 32 niveaux par canal (±1,6 % au plus).'
    bande.appendChild(bandeLab)
    const pastilles: HTMLSpanElement[] = []
    for (let i = 0; i < 10; i++) {
      const s = document.createElement('span')
      // Les deux BOUTS (primaire, secondaire) portent une marque : sans elle,
      // dix carrés alignés ne diraient pas lesquels sont la référence.
      s.className = i === 0 || i === 9 ? 'cd-pastille cd-bout' : 'cd-pastille'
      bande.appendChild(s)
      pastilles.push(s)
    }
    host.appendChild(bande)
    const lecCouleur = lecture(host, 'Effet')
    titre(
      host,
      'Variation par trait',
      'Chaque trait tire sa couleur autour de la primaire, figée au posé. Tout à zéro : la couleur exacte de la palette. La secondaire se règle dans le panneau Couleur (touche X).',
    )
    // Rangés par CANAL et non par rang : la pression est construite après son
    // en-tête, hors de l'ordre de `CANAUX`.
    const cs = {} as Record<CanalCouleur, { input: HTMLInputElement; valeur: HTMLSpanElement }>
    const LIBELLES: Record<CanalCouleur, [string, string]> = {
      teinte: ['Teinte', 'Décale la teinte sur la roue. 100 % = toute la roue (±180°).'],
      satur: ['Saturation', 'Rend le trait plus vif ou plus terne, dans les deux sens.'],
      clarte: ['Clarté', 'Éclaircit vers le blanc. Poussée à SENS UNIQUE, comme chez Procreate.'],
      obscurite: ['Obscurité', 'Assombrit vers le noir. Sens unique aussi : les deux armés se combattent.'],
      secondaire: ['Secondaire', 'Chaque trait se place au hasard entre la primaire et la secondaire.'],
      pression: ['Pression → secondaire', 'Main légère : la primaire. Main appuyée : la secondaire. Sur la MOYENNE du geste.'],
    }
    const creer = (canal: CanalCouleur): void => {
      const [nom, astuce] = LIBELLES[canal]
      const c = curseur(host, nom, astuce, (v) => setCdReglage(canal, v))
      c.input.min = String(CD_DEF.min)
      c.input.max = String(CD_DEF.max)
      c.input.step = String(CD_DEF.step)
      cs[canal] = c
    }
    for (const canal of CANAUX) if (canal !== 'pression') creer(canal)
    titre(
      host,
      'Pression → couleur',
      'Sur la pression MOYENNE du geste : main légère, la primaire ; appuyée, la secondaire. Le ruban suit la moyenne pendant le trait, la dernière est enregistrée.',
    )
    creer('pression')
    /**
     * LECTURE DU MATÉRIEL, jumelle de celle de la section Stylet et posée
     * pour la même raison (leçon n°81, application préventive de la n°64) : à la
     * SOURIS, `e.pressure` vaut 0,5 à tous les points, donc « Pression →
     * secondaire » rend une couleur CONSTANTE — indiscernable d'un réglage à
     * zéro ou d'un bug. Sans cette ligne, le diagnostic se ferait à l'aveugle sur
     * un matériel que je ne peux pas tester. Elle est tirée du dernier essai du
     * bloc, où la pression est stockée BRUTE.
     */
    const lecPression = lecture(host, 'Pression d’essai')
    return () => {
      const ed = t().facets().size.actif && t().facets().eraserMode === null
      for (const canal of CANAUX) {
        const v = cdReglage(canal)
        const c = cs[canal]
        c.input.value = String(v)
        c.input.disabled = !ed
        c.valeur.textContent = ed ? `${Math.round(v * 100)} %` : '—'
      }
      const prim = hooks!.color()
      const sec = hooks!.secondaire()
      pastilles[0]!.style.background = prim
      pastilles[0]!.title = `Primaire ${prim}`
      pastilles[9]!.style.background = sec
      pastilles[9]!.title = `Secondaire ${sec}`
      const tirages = apercuCouleurs(prim, sec, 8)
      for (let i = 0; i < 8; i++) {
        pastilles[i + 1]!.style.background = tirages[i]!
        pastilles[i + 1]!.title = tirages[i]!
      }
      lecCouleur.textContent = !ed
        ? '—'
        : couleurNeutre()
          ? 'Primaire'
          : prim === sec && cdReglage('teinte') === 0 && cdReglage('satur') === 0 &&
              cdReglage('clarte') === 0 && cdReglage('obscurite') === 0
            ? 'Secondaire identique'
            : couleurSuitPression()
              ? 'Selon pression · variation par trait'
              : 'Variation par trait'
      const dernier = essais[essais.length - 1]
      if (dernier === undefined) {
        lecPression.textContent = 'Pas d’essai'
      } else {
        let somme = 0
        for (const p of dernier.pts) somme += p[2]!
        const moy = somme / dernier.pts.length
        const constante = dernier.pts.every((p) => p[2] === dernier.pts[0]![2])
        // Une ligne : le verdict en clair, sa conséquence en infobulle.
        lecPression.textContent = constante
          ? `${moy.toFixed(2)} constante · ${dernier.type}`
          : `moyenne ${moy.toFixed(2)} — ${dernier.type}`
        lecPression.title = constante ? 'La couleur ne variera pas d’un trait à l’autre.' : ''
      }
    }
  })

  ajouterSection('dynamique', 'Dynamique', (host) => {
    // UI-1 : le groupe se nomme « Vitesse » (Procreate : Speed) ; la section
    // garde son nom dans la colonne de gauche.
    titre(
      host,
      'Vitesse',
      "À droite les gestes rapides s'affinent, à gauche les lents ; au milieu rien ne change. Vitesse lue à l'écran (le zoom n'y change rien) ; au posé, le trait part du côté « lent ».",
    )
    const c = curseur(host, 'Vitesse → taille', 'Négatif : lent = fin. Positif : rapide = fin. 0 : uniforme.', (v) =>
      setAmplitude(v),
    )
    // Bornes REÇUES du modèle, cf. la section Stabilisation.
    c.input.min = String(DYN_DEF.min)
    c.input.max = String(DYN_DEF.max)
    c.input.step = String(DYN_DEF.step)
    const sens = lecture(host, 'Effet')
    // ——— VITESSE → OPACITÉ (moteur de brosses, D2) — trait doux seulement ———
    // Hors trait doux, la rangée n'existe pas (D2) ; le refus écrit qu'elle
    // remplaçait est dans le comparatif, comme celui de l'effilage d'opacité.
    const cOpaV = curseur(host, 'Vitesse → opacité', "Négatif : les gestes lents s'éclaircissent. Positif : les gestes rapides. 0 : uniforme.", (v) =>
      t().setOpacite('vitesse', v),
    )
    return () => {
      const fv = t().facets().opacite.vitesse
      refleterOpacite(cOpaV, fv, `${fv.value > 0 ? '+' : ''}${Math.round(fv.value * 100)} %`)
      const a = amplitude()
      const ed = dynamiqueEditable()
      c.input.value = String(a)
      c.input.disabled = !ed
      c.valeur.textContent = ed ? `${a > 0 ? '+' : ''}${Math.round(a * 100)} %` : '—'
      sens.textContent = !ed
        ? '—'
        : a === 0
          ? 'aucun (trait uniforme)'
          : a > 0
            ? 'Rapide = fin'
            : 'Lent = fin'
    }
  })

  // UI-2 : « Stylet » et plus « Apple Pencil » — Reda dessine à la Wacom, et
  // l'application est web. Le groupe se nomme « Pression », comme chez Procreate.
  ajouterSection('stylet', 'Stylet', (host) => {
    titre(host, 'Pression', 'Au stylet, la pression réelle ; à la souris et au doigt, elle est simulée par la vitesse, et la courbe n’y agit pas.')
    const b = interrupteur(host, 'Pression → épaisseur', 'Activer/désactiver la réponse à la pression', () => t().togglePressure())
    // L'interrupteur est de la FORME ; la courbe, plus bas, est la table de l'outil.
    const notePression = sousLibelle(host, '')
    // ——— PRESSION → OPACITÉ (moteur de brosses, D2) — trait doux seulement ———
    const cOpaP = curseur(host, 'Pression → opacité', "0 % : aucun effet. 100 % : l'opacité suit la pression — main légère, trait léger.", (v) =>
      t().setOpacite('pression', v),
    )
    const noteOpaP = sousLibelle(
      host,
      'Stylet seulement',
      'Trait doux : la pression règle aussi son opacité, point par point, à travers la courbe de pression. Une souris ou un doigt ne donnent pas de pression.',
    )

    // ——— Pressure Graph (tranche 4.4) ———
    titre(
      host,
      'Courbe de pression',
      'Pression appliquée → épaisseur obtenue ; la diagonale est la réponse neutre. Glisser une poignée la déplace, cliquer ailleurs en ajoute une, la lâcher hors du carré la supprime.',
    )
    // A82 n°5 : la limite se LIT, elle n'est plus seulement au survol — une
    // infobulle n'existe pas au doigt ni au stylet.
    sousLibelle(host, '⚠ Pression souris/doigt simulée · stylet recommandé')
    // La courbe de CETTE brosse ; celle de toutes les brosses est passée aux
    // Préférences (UI-2), et le segmenté « Cette brosse | Toutes » avec elle.
    const ed = installCourbe(host, 'brosse')
    editBrosse = ed
    const pied = document.createElement('div')
    pied.className = 'reglage'
    const etat = document.createElement('span')
    etat.className = 'etat'
    pied.appendChild(etat)
    const bReset = bouton(pied, 'Réinitialiser', 'Revenir à la diagonale (réponse neutre)', () => {
      reinitialiser('brosse')
      rafraichirCourbe()
    })
    host.appendChild(pied)

    // ——— INCLINAISON (tranche 4.13) ———
    titre(
      host,
      'Inclinaison',
      'Coucher le stylet élargit le trait. Angle depuis la verticale (0° droit, 90° à plat) ; un stylet tenu normalement penche déjà de 20 à 40° : rien ne bouge sous le seuil.',
    )
    const cTilt = curseur(host, 'Inclinaison → taille', "0 % : aucun effet. 100 % : le trait triple de largeur à plat.", (v) =>
      setTiltAmount(v),
    )
    cTilt.input.min = String(TILT_DEF.min)
    cTilt.input.max = String(TILT_DEF.max)
    cTilt.input.step = String(TILT_DEF.step)
    const cSeuil = curseur(host, 'Seuil', "Angle à partir duquel l'effet commence, en degrés depuis la verticale.", (v) =>
      setTiltSeuil(v),
    )
    cSeuil.input.min = String(TILT_SEUIL_DEF.min)
    cSeuil.input.max = String(TILT_SEUIL_DEF.max)
    cSeuil.input.step = String(TILT_SEUIL_DEF.step)
    // ÉTIQUETTE alignée sur la sémantique : c'est un MAXIMUM sur la session, pas
    // l'angle courant. Le maximum est le bon choix pour la question posée (« ton
    // stylet remonte-t-il quelque chose ? » se répond par le plus grand angle
    // atteint, pas par celui d'un instant tiré au hasard d'un rafraîchissement)
    // — c'était le texte qui mentait, pas la mesure.
    const lecTilt = lecture(host, 'Angle max')
    // Ce que la note disait du matériel passe dans l'infobulle de SA ligne : la
    // lecture qui lève le doute (leçon n°81) reste à sa place.
    lecTilt.parentElement!.title =
      'Stylet à capteur seulement : souris, doigt et stylets sans capteur renvoient 0°. Le plus grand angle lu depuis l’ouverture de la page ; la touche d montre l’angle du moment.'

    /** Recopie l'état de la courbe dans les contrôles, puis redessine le graphe.
     * Un seul chemin : le bouton Réinitialiser, l'abonnement à
     * `onCourbeChange` et le refresh de section y passent tous. */
    const rafraichirCourbe = (): void => {
      const editable = porteeEditable('brosse')
      const n = lireCourbe('brosse').length
      const max = maxNoeuds('brosse')
      etat.textContent = editable
        ? estIdentitePortee('brosse')
          ? `neutre — ${n}/${max} poignées`
          : `${n}/${max} poignées`
        : "aucune brosse active"
      bReset.disabled = !editable || estIdentitePortee('brosse')
      // AUCUNE lecture de layout ici. Cette fonction part à chaque
      // `pointermove` d'une poignée ET à chaque `refreshControls` (~120/s
      // quand une autre entrée tient un curseur) : y lire `clientWidth` juste
      // après avoir écrit du DOM forcerait un recalcul à cette cadence. La
      // taille arrive par le `ResizeObserver` (cf. `appliquerCote`).
      dessinerCourbe(ed)
    }

    // Le bloc d'essai passe par la même courbe : il doit se refaire à chaque
    // poignée tirée, c'est tout l'intérêt de l'éditer là.
    onCourbeChange(() => {
      rafraichirCourbe()
      planifierPad()
    })

    return () => {
      const f = t().facets()
      cocher(b, f.pressure.value)
      b.disabled = !f.pressure.actif
      formeEmpruntee([b.parentElement], notePression, f.formeEmpruntee)
      const fp = f.opacite.pression
      refleterOpacite(cOpaP, fp, `${Math.round(fp.value * 100)} %`)
      noteOpaP.style.display = fp.actif ? '' : 'none'
      rafraichirCourbe()
      const a = tiltAmount()
      const s = tiltSeuil()
      cTilt.input.value = String(a)
      cTilt.valeur.textContent = `${Math.round(a * 100)} %`
      cSeuil.input.value = String(s)
      cSeuil.valeur.textContent = `${s}°`
      // Le seuil ne pilote rien tant que l'amplitude est nulle : le griser
      // évite un réglage qui a l'air vivant et ne fait rien (règle UX de Reda).
      cSeuil.input.disabled = a === 0
      /**
       * LECTURE DU MATÉRIEL, et c'est la ligne qui compte. Elle ne dit pas ce
       * que le réglage FERA mais ce que le stylet REMONTE : sans elle, un
       * curseur sans effet ne distinguerait pas « mal réglé » de « pas de
       * capteur » (leçon n°64). Elle vient du dernier essai tracé dans le pad,
       * dont on garde l'inclinaison maximale — un angle instantané pris au
       * hasard d'un rafraîchissement ne voudrait rien dire.
       */
      lecTilt.textContent =
        tiltVuMax < 0
          ? 'Pas d’essai'
          : tiltVuMax === 0
            ? 'Aucune inclinaison reçue'
            : `${tiltVuMax.toFixed(0)}° · largeur ×${facteurTilt(tiltVuMax).toFixed(2)}`
    }
  })

  ajouterSection('proprietes', 'Propriétés', (host) => {
    titre(host, 'Propriétés', 'Les mêmes valeurs que les deux curseurs de la barre latérale.')
    const taille = curseur(host, 'Taille', 'Taille du trait, en px de dessin', (v) => t().setFacet('size', v))
    const opac = curseur(host, 'Opacité', 'Opacité de la brosse', (v) => t().setFacet('opacity', v))
    const bornes = lecture(host, 'Bornes de taille')
    /**
     * LA MÉMOIRE DE BROSSE (4.9), venue du popover allégé (TL2) : quatre
     * emplacements qui retiennent la brosse ENTIÈRE (`Tools.tapMemoire`). Ici,
     * avec la taille et l'opacité qu'ils retiennent d'abord, en attendant les
     * repères sur la piste de la barre latérale. Le bouton dit le geste qu'il
     * fera ; l'emplacement courant est allumé, et le retaper l'oublie.
     */
    titre(host, 'Mémoire', 'Quatre jeux complets de réglages pour cette brosse.')
    const memoires: HTMLButtonElement[] = []
    for (let i = 0; i < t().memoiresN; i++) {
      const row = document.createElement('div')
      row.className = 'reglage'
      const lab = document.createElement('label')
      lab.textContent = `Emplacement ${i + 1}`
      row.appendChild(lab)
      const b = bouton(row, '', '', () => t().tapMemoire(i))
      b.dataset.memoire = String(i)
      host.appendChild(row)
      memoires.push(b)
    }
    /**
     * Recopie l'état des emplacements. Il part à chaque `input` d'un curseur de
     * la section : MÉMOÏSÉ sur le couple (référence de l'emplacement, état),
     * comme l'était la rangée du popover — en régime établi, quatre comparaisons
     * d'état par emplacement et aucune écriture ni allocation. La référence
     * change exactement quand l'emplacement est enregistré, oublié, ou que la
     * brosse change ; l'état, quand on le rejoint ou le quitte.
     */
    const vuSlot: unknown[] = []
    const vuEtat: number[] = []
    const majMemoire = (): void => {
      for (let i = 0; i < memoires.length; i++) {
        const e = t().etatMemoire(i)
        const slot = t().slotMemoire(i)
        if (slot === vuSlot[i] && e === vuEtat[i]) continue
        vuSlot[i] = slot
        vuEtat[i] = e
        const b = memoires[i]!
        b.textContent = e === 0 ? 'Enregistrer' : e === 1 ? 'Rappeler' : e === 2 ? 'Oublier' : '—'
        b.disabled = e === 3
        b.classList.toggle('actif', e === 2)
        b.title = t().titreMemoire(i)
      }
    }
    // La courbe de la brosse (section Stylet, ou l'API) ne passe pas par
    // `refreshControls` : un emplacement rejoint ou quitté par elle doit se dire.
    // Deux comparaisons quand la section n'est pas à l'écran. (Dynamique,
    // inclinaison, stabilisation et couleur passent déjà par `refresh`, abonné
    // dans `installStudio`, qui rafraîchit la section affichée.)
    onCourbeChange(() => {
      if (ouvert && sectionActive === 'proprietes') majMemoire()
    })
    return () => {
      majMemoire()
      const f = t().facets()
      taille.input.min = String(f.size.min)
      taille.input.max = String(f.size.max)
      taille.input.step = String(f.size.step)
      taille.input.value = String(f.size.value)
      taille.input.disabled = !f.size.actif
      taille.valeur.textContent = f.size.actif ? libTaille(f.size.value) : '—'
      opac.input.min = String(f.opacity.min)
      opac.input.max = String(f.opacity.max)
      opac.input.step = String(f.opacity.step)
      opac.input.value = String(f.opacity.value)
      opac.input.disabled = !f.opacity.actif
      opac.valeur.textContent = f.opacity.actif ? libOpacite(f.opacity.value) : '—'
      bornes.textContent = f.size.actif ? `${libTaille(f.size.min)} → ${libTaille(f.size.max)}` : '—'
    }
  })
}

/** Mêmes libellés que la sidebar (px de dessin, virgule décimale française). */
/** Virgule décimale — l'UI est en français, comme les libellés de la sidebar. */
function vir(v: number): string {
  return String(v).replace('.', ',')
}
function libTaille(v: number): string {
  return (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',')) + ' px'
}
function libOpacite(v: number): string {
  return Math.round(v * 100) + ' %'
}

export function installStudio(t: Tools, h: StudioHooks): void {
  // BASCULE D'APPARENCE (T3) : les deux surfaces canvas-2D du Studio se
  // redessinent, parce qu'une variable CSS n'y résout pas et qu'elles gardent donc
  // des couleurs cuites. Appelé UNIQUEMENT à la bascule — jamais au tick, jamais
  // par frame : le résolveur ne notifie que quand l'apparence CHANGE vraiment.
  onApparence(() => {
    for (const ed of editeurs) dessinerCourbe(ed)
    dessinerPad()
    // L'encre de l'aperçu est `--texte`, qui bascule avec l'apparence.
    planifierApercu()
  })
  tools = t
  hooks = h
  el = document.getElementById('studio') as HTMLDivElement
  listeEl = document.getElementById('studio-sections')
  corpsEl = document.getElementById('studio-reglages')
  titreOutil = document.getElementById('studio-outil')
  apercuCnv = document.getElementById('studio-apercu') as HTMLCanvasElement | null
  enregistrerPanneauPlein(closeStudio)
  construireSections()
  // La première section VISIBLE est choisie à l'ouverture (`refresh`) : la
  // première de la liste, la Gomme, ne l'est que sous la gomme.
  selectSection(sections[0]!.id)
  installPad()
  installBarre()
  installNav()
  installGlobaux()
  /**
   * Clic DEHORS = fermer, et RIEN d'autre : en phase de CAPTURE, avec arrêt de
   * propagation, pour que ce clic-là ne dépose pas aussi un trait sous le
   * panneau qu'il vient de refermer (même filet que l'aide-mémoire). Plein
   * écran depuis UI-2, le Studio n'a plus de « dehors » que les bandeaux posés
   * au-dessus de lui. Le même filet referme le menu du bloc sur tout posé hors
   * de lui. Le early-return sur le booléen de module garde le posé d'un trait à
   * exactement une comparaison quand le Studio est fermé — c'est-à-dire
   * toujours, pendant qu'on dessine.
   */
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (!ouvert || el === null) return
      if (menuOuvert && menuHote !== null && !menuHote.contains(ev.target as Node)) fermerMenu()
      if (el.contains(ev.target as Node)) return
      ev.stopPropagation()
      ev.preventDefault()
      closeStudio()
    },
    true,
  )
  // Le Studio est un REFLET du modèle, jamais une copie : toute autre entrée
  // qui bouge un réglage (curseur de la sidebar, `[`/`]`, changement d'outil)
  // le met à jour par ce seul canal.
  // Dernier filet : un onglet quitté en plein glissement ne rend jamais la
  // main (leçon n°71). Sans lui, le réglage en cours serait perdu.
  window.addEventListener('blur', () => reposReglages())
  t.onRefresh(refresh)
  // La dynamique a son propre modèle (comme les courbes de pression) : le bloc
  // d'essai doit se refaire dès qu'on tire son curseur, c'est tout l'intérêt de
  // l'éditer là.
  onDynamicsChange(() => {
    refresh()
    planifierPad()
  })
  // Idem pour l'inclinaison (4.13) : elle change la largeur des essais DÉJÀ
  // tracés (le pad garde le brut et rejoue), donc le bloc doit se refaire sous
  // la main pendant qu'on tire le curseur.
  onTiltChange(() => {
    refresh()
    planifierPad()
  })
  // Idem pour la stabilisation (4.6) : ses trois curseurs changent la
  // GÉOMÉTRIE des essais, le bloc doit se refaire sous la main.
  onStabChange(() => {
    refresh()
    planifierPad()
  })
  // La dynamique de couleur (T9) ne change AUCUNE géométrie : seuls les reflets
  // des curseurs et la bande d'aperçu sont à refaire. Le bloc d'essai n'est pas
  // replanifié — les essais gardent la couleur figée à leur tracé, comme sur le
  // canvas où un trait posé ne change plus jamais de couleur.
  onCouleurChange(refresh)
  // La prédiction (4.14), elle, ne touche PAS au bloc d'essai : il rejoue des
  // gestes ENREGISTRÉS, où il n'y a aucune pointe à devancer. Seul le reflet du
  // curseur et sa lecture d'avance sont à rafraîchir.
  onPredictionChange(refresh)
}
