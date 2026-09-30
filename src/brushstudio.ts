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
 * Quatre sorties (règle UX de Reda : jamais d'état sans indicateur ni sortie) :
 * la croix, Échap, un clic dehors, et le bouton « modifier » de la sidebar dont
 * le second tap referme. L'INDICATEUR est ce même bouton, allumé tant que le
 * Studio est ouvert.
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
}

/** Une section de la colonne de gauche. `aVenir` nomme la tranche qui la
 * garnira — la coquille définit la maison, les tranches suivantes emménagent. */
interface Section {
  id: string
  nom: string
  aVenir: string | null
  /** Visible seulement pour certains outils (la gomme a sa section). */
  visible?: () => boolean
  el: HTMLDivElement
  bouton: HTMLButtonElement
  /** Recopie le MODÈLE dans les contrôles de cette section. Jamais l'inverse. */
  refresh: () => void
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
let modifyBtn: HTMLElement | null = null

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
  ouvert = false
  el.classList.remove('ouvert')
  modifyBtn?.classList.remove('actif')
  // Le redessin en attente n'a plus de cible visible : on le désarme au lieu de
  // le laisser courir (un rAF à un coup, mais autant qu'il n'existe pas).
  if (padRaf !== 0) {
    cancelAnimationFrame(padRaf)
    padRaf = 0
  }
  padSale = false
  // Un geste d'essai peut être en cours au moment où le panneau disparaît (clic
  // dehors d'un second doigt) : son porteur n'aurait plus aucune sortie.
  padPointer = -1
  essaiEnCours = null
  // Idem pour la poignée de courbe tenue au même instant. Sa fin de geste
  // NORMALE (rejet du nœud + enregistrement) est celle qu'on veut : on la
  // rejoue, on n'invente pas une seconde sortie (leçon n°49).
  finCourbe()
  // FERMER LE PANNEAU EST UN REPOS, et c'était le quatrième — les trois
  // câblages (`change` d'un curseur, appui d'un bouton, `window.blur`) le
  // manquaient tous : Échap, la croix, le clic dehors et le second tap du
  // bouton « modifier » passent tous par ici, et un curseur encore tenu au
  // moment où le panneau disparaît n'émettra jamais son `change`.
  reposReglages()
  return true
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
  modifyBtn?.classList.add('actif')
  // Même doctrine pour le QuickMenu (4.10) : celui qui s'ouvre ferme les
  // autres. Le Studio n'a pas de raccourci clavier aujourd'hui — donc tout
  // chemin qui l'ouvre passe par un clic, que le filet du menu intercepte
  // déjà — mais faire dépendre l'exclusion de cet accident-là serait la
  // laisser tomber le jour où le Studio prendra une touche.
  closeQuick()
  hooks?.closePopovers()
  // APRÈS la fermeture des popovers : le bloc d'essai se mesure sur un layout
  // définitif (les popovers sont en `position: fixed`, mais on ne fait pas
  // dépendre une mesure d'un détail de mise en page — leçon n°50, on mesure ce
  // qui est déjà stable).
  // Le carré de la courbe, lui, n'a rien à faire ici : son `ResizeObserver`
  // le notifie de son passage de 0 au côté réel, sans lecture de layout.
  mesurerPad()
  refresh()
}

export function isStudioOpen(): boolean {
  return ouvert
}

/** Recopie le modèle dans la section visible et redemande un rendu du bloc.
 * Inscrite à `tools.onRefresh` : appelée à CHAQUE `input` de curseur (jusqu'à
 * ~120/s en glissement), d'où la sortie immédiate quand le panneau est fermé. */
function refresh(): void {
  if (!ouvert || tools === null) return
  const f = tools.facets()
  if (titreOutil !== null) titreOutil.textContent = f.nom
  if (f.nom !== padOutil) {
    padOutil = f.nom
    essais.length = 0
  }
  // Sections dont la visibilité dépend de l'outil (la gomme) : la liste suit,
  // et si la section active vient de disparaître on retombe sur la première.
  let actifVisible = false
  for (const s of sections) {
    const vu = s.visible === undefined || s.visible()
    s.bouton.style.display = vu ? '' : 'none'
    if (vu && s.id === sectionActive) actifVisible = true
  }
  if (!actifVisible) selectSection(sections[0]!.id)
  for (const s of sections) if (s.id === sectionActive) s.refresh()
  if (padBarre !== null) {
    padBarre.textContent = f.eraserMode !== null ? 'Forme de la gomme — trace ici' : "Bloc d'essai — trace ici"
  }
  planifierPad()
}

function selectSection(id: string): void {
  sectionActive = id
  for (const s of sections) {
    s.bouton.classList.toggle('actif', s.id === id)
    s.el.style.display = s.id === id ? '' : 'none'
  }
  const s = sections.find((x) => x.id === id)
  if (s !== undefined) s.refresh()
}

// ═══════════════ fabriques de contrôles ═══════════════

/** Un curseur + son cartouche de valeur, à l'identique du popover de réglages
 * (mêmes classes, même densité) — mais qui écrit dans le MODÈLE, jamais dans
 * un état à lui. */
function curseur(
  host: HTMLElement,
  libelle: string,
  astuce: string,
  ecrire: (v: number) => void,
): { input: HTMLInputElement; valeur: HTMLSpanElement } {
  const row = document.createElement('div')
  row.className = 'reglage'
  const lab = document.createElement('label')
  lab.textContent = libelle
  lab.title = astuce
  const input = document.createElement('input')
  input.type = 'range'
  input.title = astuce
  const valeur = document.createElement('span')
  valeur.className = 'valeur'
  // Le posé ne doit jamais traverser jusqu'au canvas (même garde que le popover).
  input.addEventListener('pointerdown', (ev) => ev.stopPropagation())
  input.addEventListener('input', () => ecrire(Number(input.value)))
  // Fin de glissement : c'est ici que les réglages partent sur le disque.
  input.addEventListener('change', reposReglages)
  row.append(lab, input, valeur)
  host.appendChild(row)
  return { input, valeur }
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

/** Ligne de LECTURE : une valeur que la coquille montre sans encore la régler
 * (fuseaux, embout). Elle dit la vérité du modèle — pas un espoir. */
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

/** Rend le paragraphe : une note qui ne vaut que pour une famille de brosses (D2)
 * se montre ou se cache au refresh de sa section. */
function intro(host: HTMLElement, texte: string): HTMLParagraphElement {
  const p = document.createElement('p')
  p.className = 'studio-intro'
  p.textContent = texte
  host.appendChild(p)
  return p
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

function titre(host: HTMLElement, texte: string): HTMLHeadingElement {
  const h = document.createElement('h3')
  h.textContent = texte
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
  padBarre = cnv.parentElement!.querySelector('.studio-pad-barre span')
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
     * La LECTURE DU MATÉRIEL de la section Apple Pencil (4.13) se nourrit des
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
  document.getElementById('studio-pad-vider')!.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    essais.length = 0
    essaiEnCours = null
    padPointer = -1
    planifierPad()
  })
  // Le panneau est dimensionné en % de la fenêtre : sa toile doit se re-mesurer
  // quand elle change, mais UNIQUEMENT s'il est ouvert (fermé, il ne coûte rien).
  window.addEventListener('resize', () => {
    if (!ouvert) return
    mesurerPad()
    planifierPad()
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

let edit: Editeur | null = null
let portee: Portee = 'brosse'
/** Échantillons du tracé, RÉUTILISÉS d'un redessin à l'autre : 64 segments
 * suffisent sur 200 px de côté (~3 px par segment) et le graphe se redessine à
 * chaque `pointermove` d'une poignée. */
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
function appliquerCote(large: number): void {
  if (edit === null || large < 1 || large === edit.cote) return
  const dpr = window.devicePixelRatio || 1
  edit.cnv.width = Math.round(large * dpr)
  edit.cnv.height = edit.cnv.width // carré : le graphe est en unités [0,1]²
  // UN SEUL référentiel pour tout le graphe : le côté en px CSS ENTIER. Il sert
  // au dessin ET au test de saisie des poignées, donc les deux ne peuvent pas
  // diverger (leçon n°50). Le tampon d'appareil peut
  // dépasser d'un demi-pixel après l'arrondi — sans conséquence ici : rien
  // n'est rééchantillonné (pas de `drawImage`, à la différence du bloc d'essai).
  edit.cote = large
  edit.cnv.style.height = `${large}px`
  if (edit.ctx === null) edit.ctx = edit.cnv.getContext('2d')
  edit.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

/** Graphe → px CSS. y est INVERSÉ : la sortie 1 est en haut, comme chez
 * Procreate (« haut = 100 % d'épaisseur »). */
function gx(x: number): number {
  return x * edit!.cote
}
function gy(y: number): number {
  return (1 - y) * edit!.cote
}

function dessinerCourbe(): void {
  if (edit === null || edit.ctx === null || edit.cote < 1) return
  const g = edit.ctx
  const c = edit.cote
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
   * COURBE RÉSULTANTE en pointillé clair, quand l'AUTRE portée n'est pas la
   * diagonale : c'est `shapePressure` — la table même que le trait utilisera.
   * Sans elle, un utilisateur qui a calibré sa globale verrait sa courbe de
   * brosse tracée « toute seule » et ne comprendrait pas le trait qu'il obtient
   * (règle UX de Reda : jamais d'état qui agit sans être montré).
   */
  const autre: Portee = portee === 'brosse' ? 'globale' : 'brosse'
  if (vif && !estIdentitePortee(autre)) {
    g.strokeStyle = jeton('texte-graphe')
    g.lineWidth = 1.5
    g.setLineDash([4, 3])
    g.beginPath()
    for (let i = 0; i <= N_TRACE; i++) {
      const x = i / N_TRACE
      const y = shapePressure(x)
      if (i === 0) g.moveTo(gx(x), gy(y))
      else g.lineTo(gx(x), gy(y))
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
    if (i === 0) g.moveTo(gx(x), gy(trace[i]!))
    else g.lineTo(gx(x), gy(trace[i]!))
  }
  g.stroke()
  // poignées
  for (let i = 0; i < noeuds.length; i++) {
    const n = noeuds[i]!
    const tire = edit.pointer !== -1 && edit.noeud === i
    g.beginPath()
    g.arc(gx(n.x), gy(n.y), tire ? 6 : 5, 0, Math.PI * 2)
    // Le rouge de REJET rejoint la famille `danger` : il dit exactement ce
    // qu'elle dit — un geste qui ne prendra pas —, et un rouge à lui seul aurait
    // continué de vieillir dans son coin.
    g.fillStyle =
      tire && edit.rejet ? jeton('danger') : vif ? jeton('accent') : jeton('accent-voile-fort')
    g.fill()
    g.lineWidth = 1.5
    g.strokeStyle = jeton('cerne-vif')
    g.stroke()
  }
}

/**
 * Une poignée de courbe est-elle tenue ? Lu par `canSwitchTool` (main.ts) :
 * ce geste-là VERROUILLE le changement d'outil, comme un trait en cours, parce
 * qu'une courbe de pression appartient à une brosse. Une comparaison d'entiers.
 */
export function isCourbeDragging(): boolean {
  return edit !== null && edit.pointer !== -1
}

/** Fin du geste sur une poignée, quelle que soit la sortie. Le rejet (nœud
 * lâché hors du carré) se décide ICI, sur la dernière position connue. */
function finCourbe(ev?: PointerEvent): void {
  if (edit === null || edit.pointer === -1) return
  if (ev !== undefined && ev.pointerId !== edit.pointer) return
  if (edit.rejet) supprimerNoeud(portee, edit.noeud)
  edit.pointer = -1
  edit.noeud = -1
  edit.rejet = false
  edit.rect = null
  edit.cle = null
  // Point de REPOS du geste : c'est ici qu'on écrit sur le disque, pas à
  // chaque pixel de glissement.
  enregistrerCourbes()
  dessinerCourbe()
}

function installCourbe(host: HTMLDivElement): void {
  const cnv = document.createElement('canvas')
  cnv.className = 'courbe-pression'
  cnv.title = 'Courbe de pression — glisser une poignée ; cliquer ailleurs en ajoute une'
  host.appendChild(cnv)
  edit = { cnv, ctx: null, cote: 0, pointer: -1, noeud: -1, rejet: false, rect: null, cle: null }
  /**
   * LA source unique de la taille du carré — et la seule de tout le fichier qui
   * n'ait besoin ni d'une lecture de layout, ni d'une horloge (cf.
   * `appliquerCote`). Elle couvre les trois moments où le côté change : la
   * section qui s'affiche (0 → côté), la fenêtre qui bouge, et la première
   * observation. Rien à désarmer à la fermeture : sans changement de boîte,
   * l'observateur ne coûte rien.
   */
  new ResizeObserver((entrees) => {
    const e = entrees[entrees.length - 1]
    if (e === undefined) return
    appliquerCote(Math.round(e.contentRect.width))
    dessinerCourbe()
  }).observe(cnv)

  cnv.addEventListener('pointerdown', (e) => {
    // Le posé ne traverse JAMAIS jusqu'au canvas de dessin.
    e.stopPropagation()
    e.preventDefault()
    if (edit === null || edit.pointer !== -1 || edit.cote < 1) return
    if (!porteeEditable(portee)) return
    const r = cnv.getBoundingClientRect()
    const x = (e.clientX - r.left) / edit.cote
    const y = 1 - (e.clientY - r.top) / edit.cote
    const noeuds = lireCourbe(portee)
    let cible = -1
    let meilleur = PRISE_PX * PRISE_PX
    for (let i = 0; i < noeuds.length; i++) {
      const n = noeuds[i]!
      const dx = gx(n.x) - (e.clientX - r.left)
      const dy = gy(n.y) - (e.clientY - r.top)
      const d = dx * dx + dy * dy
      if (d <= meilleur) {
        meilleur = d
        cible = i
      }
    }
    if (cible === -1) cible = ajouterNoeud(portee, x, y)
    if (cible === -1) return // courbe pleine, ou trop près d'une voisine
    edit.pointer = e.pointerId
    edit.noeud = cible
    edit.rejet = false
    // Rectangle ET COURBE lus UNE fois au posé : le panneau ne bouge pas
    // pendant le geste (même règle que la pastille de la sidebar et que le
    // bloc d'essai), et la courbe éditée ne doit pas changer sous la poignée.
    edit.rect = r
    edit.cle = cleCourbeActive()
    try {
      cnv.setPointerCapture(e.pointerId)
    } catch {
      // pointeur déjà relâché (événement synthétique, stylet sorti)
    }
    deplacerNoeud(portee, cible, x, y)
  })

  cnv.addEventListener('pointermove', (e) => {
    if (edit === null || e.pointerId !== edit.pointer || edit.rect === null) return
    // CEINTURE : l'outil a changé sous la poignée malgré le refus au clavier
    // (`canSwitchTool`) — on n'écrit RIEN dans la courbe d'arrivée, on rend la
    // main. `rejet` est éteint d'abord : la sortie ne doit pas emporter un
    // nœud de la courbe qu'on vient de rejoindre.
    if (portee === 'brosse' && edit.cle !== cleCourbeActive()) {
      edit.rejet = false
      finCourbe()
      return
    }
    const r = edit.rect
    const px = e.clientX - r.left
    const py = e.clientY - r.top
    const interieur = edit.noeud > 0 && edit.noeud < lireCourbe(portee).length - 1
    edit.rejet =
      interieur &&
      (px < -REJET_PX || px > edit.cote + REJET_PX || py < -REJET_PX || py > edit.cote + REJET_PX)
    deplacerNoeud(portee, edit.noeud, px / edit.cote, 1 - py / edit.cote)
  })

  cnv.addEventListener('pointerup', finCourbe)
  cnv.addEventListener('pointercancel', finCourbe)
  // Filets de sortie, même famille que le pan, le sélecteur de couleur et le
  // bloc d'essai : la capture peut échouer et le relâché tomber ailleurs, et un
  // changement d'onglet ne rend jamais la main (leçon n°71).
  window.addEventListener('pointerup', finCourbe)
  window.addEventListener('pointercancel', finCourbe)
  window.addEventListener('blur', () => finCourbe())
}

// ═══════════════ les sections ═══════════════

function ajouterSection(
  id: string,
  nom: string,
  aVenir: string | null,
  garnir: (host: HTMLDivElement) => () => void,
  visible?: () => boolean,
): void {
  const b = document.createElement('button')
  b.title = aVenir === null ? nom : `${nom} — à venir (${aVenir})`
  b.append(document.createTextNode(nom))
  if (aVenir !== null) {
    const tag = document.createElement('span')
    tag.className = 'a-venir'
    tag.textContent = 'à venir'
    b.appendChild(tag)
  }
  b.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    selectSection(id)
  })
  listeEl!.appendChild(b)
  const host = document.createElement('div')
  host.style.display = 'none'
  corpsEl!.appendChild(host)
  const refresh = garnir(host)
  sections.push({ id, nom, aVenir, visible, el: host, refresh, bouton: b })
}

function construireSections(): void {
  const t = (): Tools => tools!

  ajouterSection('proprietes', 'Propriétés', null, (host) => {
    titre(host, 'Propriétés')
    intro(host, "Taille et opacité de la brosse. Ce sont les mêmes réglages que les deux curseurs de la barre latérale — une seule valeur, deux endroits pour l'atteindre.")
    const taille = curseur(host, 'Taille', 'Taille du trait, en px de dessin', (v) => t().setFacet('size', v))
    const opac = curseur(host, 'Opacité', 'Opacité de la brosse', (v) => t().setFacet('opacity', v))
    const bornes = lecture(host, 'Bornes de taille')
    return () => {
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

  ajouterSection('pencil', 'Apple Pencil', null, (host) => {
    titre(host, 'Apple Pencil')
    intro(host, "La pression pilote l'épaisseur du trait. Au stylet, c'est la pression réelle ; à la souris et au doigt, elle est simulée par la vitesse — et la courbe ci-dessous ne mord alors sur rien.")
    const row = document.createElement('div')
    row.className = 'reglage'
    const lab = document.createElement('label')
    lab.textContent = 'Pression'
    row.appendChild(lab)
    const b = bouton(row, 'Pression → épaisseur', 'Activer/désactiver la réponse à la pression', () => t().togglePressure())
    host.appendChild(row)
    // ——— PRESSION → OPACITÉ (moteur de brosses, D2) — trait doux seulement ———
    const cOpaP = curseur(host, 'Pression → opacité', "0 % : aucun effet. 100 % : l'opacité suit la pression — main légère, trait léger.", (v) =>
      t().setOpacite('pression', v),
    )
    const noteOpaP = intro(host, "Trait DOUX : la pression règle aussi son OPACITÉ, point par point — un glacis qui se charge sous l'appui —, à travers la courbe ci-dessous. Au STYLET seulement : une souris ou un doigt ne donnent pas de pression. L'opacité est FIGÉE dans le trait quand tu le poses.")

    // ——— Pressure Graph (tranche 4.4) ———
    titre(host, 'Courbe de pression')
    intro(host, "Horizontalement la pression appliquée, verticalement l'épaisseur obtenue ; la diagonale pointillée est la réponse neutre. Glisser une poignée la déplace, cliquer ailleurs en ajoute une, et lâcher une poignée HORS du carré la supprime.")
    const onglets = document.createElement('div')
    onglets.className = 'reglage'
    const labP = document.createElement('label')
    labP.textContent = 'Portée'
    onglets.appendChild(labP)
    const bBrosse = bouton(onglets, 'Cette brosse', 'Courbe propre à la brosse courante (Procreate : Brush Studio, 4 nœuds)', () => {
      portee = 'brosse'
      rafraichirCourbe()
    })
    const bGlobale = bouton(onglets, 'Toutes', "Courbe globale, appliquée avant celle de la brosse (Procreate : Préférences, 6 poignées)", () => {
      portee = 'globale'
      rafraichirCourbe()
    })
    host.appendChild(onglets)
    installCourbe(host)
    const pied = document.createElement('div')
    pied.className = 'reglage'
    const etat = document.createElement('label')
    etat.style.width = 'auto'
    etat.style.flex = '1'
    pied.appendChild(etat)
    const bReset = bouton(pied, 'Réinitialiser', 'Revenir à la diagonale (réponse neutre)', () => {
      reinitialiser(portee)
      rafraichirCourbe()
    })
    host.appendChild(pied)

    // ——— INCLINAISON (tranche 4.13) ———
    titre(host, 'Inclinaison')
    intro(host, "Coucher le stylet ÉLARGIT le trait, comme un crayon qu'on pose sur sa tranche. L'angle est mesuré depuis la verticale : 0° = stylet droit, 90° = à plat. Un stylet tenu normalement est déjà incliné de 20 à 40° — d'où le SEUIL, en dessous duquel rien ne bouge : il ne se passe rien tant que tu n'as pas couché la pointe exprès.")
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
    const lecTilt = lecture(host, 'Angle max vu cette session')
    intro(host, "Ne marche qu'au STYLET, et seulement si le tien remonte son inclinaison : souris, doigt et stylets sans capteur renvoient toujours 0°, ce qui est indiscernable d'un stylet parfaitement vertical. La ligne ci-dessus retient l'angle le PLUS GRAND lu depuis l'ouverture de la page, tous essais confondus — c'est le seul moyen de savoir si ton matériel le donne. L'overlay de diagnostic (touche d) affiche, lui, l'angle du moment pendant que tu dessines sur le canvas.")
    intro(host, "INCLINAISON → OPACITÉ / GRAIN / BAVURE : non. Procreate attache aussi ces trois-là à l'inclinaison ; l'opacité bute sur le même mur que la vitesse et l'effilage (un ruban à opacité unique), et le grain comme la bavure demandent un moteur que nous n'avons pas — ni texture, ni mélange humide. L'AZIMUT (la direction dans laquelle le stylet penche) n'aurait de sens qu'avec une pointe biseautée orientable : notre ruban n'en a pas.")

    /** Recopie l'état des courbes dans les contrôles, puis redessine le graphe.
     * Un seul chemin : les onglets, le bouton Réinitialiser, l'abonnement à
     * `onCourbeChange` et le refresh de section y passent tous. */
    const rafraichirCourbe = (): void => {
      const editable = porteeEditable(portee)
      bBrosse.classList.toggle('actif', portee === 'brosse')
      bGlobale.classList.toggle('actif', portee === 'globale')
      bBrosse.disabled = !porteeEditable('brosse')
      const n = lireCourbe(portee).length
      const max = maxNoeuds(portee)
      etat.textContent = editable
        ? estIdentitePortee(portee)
          ? `neutre — ${n}/${max} poignées`
          : `${n}/${max} poignées`
        : "aucune brosse active"
      bReset.disabled = !editable || estIdentitePortee(portee)
      // AUCUNE lecture de layout ici. Cette fonction part à chaque
      // `pointermove` d'une poignée ET à chaque `refreshControls` (~120/s
      // quand une autre entrée tient un curseur) : y lire `clientWidth` juste
      // après avoir écrit du DOM forcerait un recalcul à cette cadence. La
      // taille arrive par le `ResizeObserver` (cf. `appliquerCote`).
      dessinerCourbe()
    }

    // Le bloc d'essai passe par la même courbe : il doit se refaire à chaque
    // poignée tirée, c'est tout l'intérêt de l'éditer là.
    onCourbeChange(() => {
      rafraichirCourbe()
      planifierPad()
    })

    return () => {
      const f = t().facets()
      b.classList.toggle('actif', f.pressure.value)
      b.disabled = !f.pressure.actif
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
          ? '— (trace un trait dans le bloc d’essai)'
          : tiltVuMax === 0
            ? 'aucune inclinaison remontée (souris, doigt, ou stylet sans capteur)'
            : `jusqu’à ${tiltVuMax.toFixed(0)}° — largeur ×${facteurTilt(tiltVuMax).toFixed(2)} à cet angle`
    }
  })

  ajouterSection('stabilisation', 'Stabilisation', null, (host) => {
    titre(host, 'Stabilisation')
    intro(host, "Trois façons de calmer la main, et elles ne font pas la même chose. Le LISSAGE tire la ligne vers la moyenne du geste. Le FILTRE efface les tremblements en écrêtant leurs pointes, sans moyenner — le geste voulu passe entier. La STABILISATION moyenne sur une fenêtre glissante qui s'élargit quand le geste accélère.")
    const c = curseur(host, 'Lissage', 'StreamLine — lissage du tracé (appliqué au rendu)', (v) => t().setFacet('streamline', v))
    const filtre = curseur(host, 'Filtre de mouvement', 'Écrête les tremblements sans moyenner. Indépendant de la vitesse.', (v) => setReglage('filtre', v))
    const expr = curseur(host, 'Expression', "Rend de la main au trait filtré. Sans effet si le filtre est à zéro.", (v) => setReglage('expression', v))
    const stab = curseur(host, 'Stabilisation', 'Moyenne glissante, proportionnelle à la vitesse du geste.', (v) => setReglage('stab', v))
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
    intro(host, "Le FILTRE et la STABILISATION agissent à la saisie du point : ce qu'ils ont calmé est définitif, un trait déjà posé ne bouge plus. Le LISSAGE, lui, agit au rendu. Tous trois retardent la pointe — c'est l'échange de cette section : de la stabilité contre de la latence. Le chiffre ci-dessus le dit en pixels.")

    // ——— PRÉDICTION D'ENTRÉE (tranche 4.14) ———
    // Elle est ICI et pas ailleurs parce que c'est l'AUTRE bout du même
    // échange : les trois curseurs du dessus achètent de la stabilité avec de
    // la latence, celui-ci rend de la latence en pariant sur la main. Le
    // panneau devient le registre honnête du budget de latence.
    titre(host, 'Prédiction')
    intro(host, "Le ruban sous la pointe est prolongé de quelques millisecondes d'AVANCE, calculées sur la vitesse du geste, et cette avance est effacée dès que le vrai point arrive : rien de prédit n'est enregistré dans le trait. À la fin d'un geste rapide, l'encre se rétracte donc légèrement — c'est la correction du provisoire, pas un bug. Réglage GLOBAL, contrairement au reste de cette section : c'est ta latence, pas une propriété de brosse.")
    const pred = curseur(host, 'Prédiction', "Avance du ruban provisoire, en millisecondes. 0 = éteinte (le trait est bit-identique à avant). À essayer : 8 à 12 ms.", (v) =>
      setHorizonPrediction(v),
    )
    pred.input.min = String(PRED_DEF.min)
    pred.input.max = String(PRED_DEF.max)
    pred.input.step = String(PRED_DEF.step)
    const lecPred = lecture(host, 'Avance à 2,5 px/ms')
    return () => {
      const f = t().facets()
      c.input.min = String(f.streamline.min)
      c.input.max = String(f.streamline.max)
      c.input.step = String(f.streamline.step)
      c.input.value = String(f.streamline.value)
      c.input.disabled = !f.streamline.actif
      c.valeur.textContent = f.streamline.actif ? `${Math.round(f.streamline.value * 100)} %` : '—'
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
          : `jusqu'à ${r.travers} px dans les virages — aucun retard en ligne`
      retardStab.textContent = !ed
        ? '—'
        : r.echantillons < 0.5
          ? 'aucun'
          : `~${vir(r.echantillons)} échantillons (~${r.px} px à ${vir(VITESSE_REF)} px/ms, stylet ${r.hz} Hz)`
      // Le curseur de prédiction reste VIVANT même sans brosse active (lasso) :
      // il est global, il ne dépend d'aucune brosse. Même règle que l'onglet
      // « Toutes » de la courbe de pression.
      const h = horizonPrediction()
      pred.input.value = String(h)
      pred.valeur.textContent = h === 0 ? 'éteinte' : `${h} ms`
      // Coût ANNONCÉ par le MOTEUR (`avanceEstimee` rejoue la vraie fonction, y
      // compris son plafond), jamais recalculé ici : deux exemplaires de la
      // même algèbre divergeraient (leçon n°60).
      const a = avanceEstimee(VITESSE_REF)
      lecPred.textContent = h === 0 ? 'aucune' : `~${vir(a)} px devant la pointe (geste rapide)`
    }
  })

  ajouterSection('effilage', 'Effilage', null, (host) => {
    titre(host, 'Effilage (taper)')
    intro(host, "Les fuseaux d'extrémité : la largeur monte au début du trait et redescend à la fin. Les longueurs se règlent en MULTIPLES de la taille de brosse — une grosse brosse garde ainsi un fuseau proportionné. La POINTE dit ce qui reste d'épaisseur tout au bout : à zéro le trait naît d'un cheveu, plus haut il démarre déjà franc.")
    const deb = curseur(host, 'Fuseau de début', "Longueur du fuseau de début, en multiples de la taille de brosse", (v) => t().setTaper('debut', v))
    const fin = curseur(host, 'Fuseau de fin', "Longueur du fuseau de fin, en multiples de la taille de brosse", (v) => t().setTaper('fin', v))
    const rowLie = document.createElement('div')
    rowLie.className = 'reglage'
    const labLie = document.createElement('label')
    labLie.textContent = 'Lier'
    rowLie.appendChild(labLie)
    const bLie = bouton(rowLie, 'Les deux ensemble', 'Les deux fuseaux gardent la même longueur (« Link Tip Sizes »)', () => t().setTaper('lie', !t().facets().taperLie))
    host.appendChild(rowLie)
    const pointe = curseur(host, 'Pointe', "Épaisseur restante au bout du fuseau (0 = pointe fine)", (v) => t().setTaper('pointe', v))
    const enPx = lecture(host, 'Longueurs obtenues')
    intro(host, "Ces réglages sont FIGÉS DANS LE TRAIT au moment où tu le poses : les changer ne retouche jamais un trait déjà là, même quand le zoom le fait recalculer. Ils ne mordent que sur les traits SUIVANTS.")
    const refusOpa = intro(host, "OPACITÉ d'effilage (le fondu de transparence aux bouts, chez Procreate) : pas possible sur cette brosse — un ruban est à opacité unique, pas une file de tampons. Les brosses à trait DOUX l'ont (l'Aérographe, sous la préférence « Expérimental »).")
    // ——— EFFILAGE D'OPACITÉ ET ATTÉNUATION (moteur de brosses, D2) — trait doux seulement ———
    const titreOpa = titre(host, "Effilage d'opacité")
    const noteOpa = intro(host, "Trait DOUX : ses bouts peuvent s'ÉVANOUIR — l'opacité monte de zéro à pleine sur le fondu de début et redescend sur le fondu de fin, sans toucher aux fuseaux de taille. En multiples de la taille de brosse. Un trait plus court que ses fondus garde sa touche : ils se proportionnent à ce qui existe. L'ATTÉNUATION (« Fall Off ») éteint le trait peu à peu le long du tracé.")
    const cFD = curseur(host, 'Fondu de début', "Longueur du fondu d'opacité du début, en multiples de la taille de brosse", (v) => t().setOpacite('fonduDebut', v))
    const cFF = curseur(host, 'Fondu de fin', "Longueur du fondu d'opacité de la fin, en multiples de la taille de brosse", (v) => t().setOpacite('fonduFin', v))
    const cAtt = curseur(host, 'Atténuation', "0 % : aucune. Plus haut, le trait s'éteint plus tôt le long du tracé — à 100 %, après dix fois la taille de brosse.", (v) =>
      t().setOpacite('attenuation', v),
    )
    const lecOpa = lecture(host, 'Fondus obtenus')
    return () => {
      const f = t().facets()
      const fo = f.opacite
      const doux = fo.fonduDebut.actif
      refusOpa.style.display = doux ? 'none' : ''
      titreOpa.style.display = doux ? '' : 'none'
      noteOpa.style.display = doux ? '' : 'none'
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
      bLie.classList.toggle('actif', f.taperLie)
      bLie.disabled = !m.actif
      // Le RÉSULTAT en px de dessin — c'est ce que la main voit, et c'est la
      // même formule que celle servie au moteur (multiple × taille).
      enPx.textContent = m.actif ? `${libTaille(f.taperStart)} → ${libTaille(f.taperEnd)}` : '—'
    }
  })

  /**
   * GRAIN « Texturized » (8.9) — le seul grain qui tombe dans notre
   * architecture (le mur n°1 de la vague nomme les autres). Deux réglages de
   * natures différentes, et la section le dit : l'INTENSITÉ appartient à la
   * brosse, la TAILLE du motif au document — un grain est celui du papier, et
   * deux brosses grainées à deux échelles ne se ressembleraient pas.
   */
  ajouterSection('grain', 'Grain', null, (host) => {
    titre(host, 'Grain')
    intro(host, "Une matière FIXE DANS LE MONDE, sous l'encre : elle reste collée au dessin quand tu panes, et elle grandit avec lui quand tu zoomes (Procreate, lui, garde la sienne à l'échelle de l'écran — c'est une différence à juger).")
    const c = curseur(host, 'Intensité', "0 = aucun grain. Le grain ramène la couleur de l'encre vers celle du papier.", (v) =>
      t().setGrain(v),
    )
    const taille = curseur(host, 'Taille du motif', 'En px MONDE, et pour tout le document — pas par brosse.', (v) =>
      hooks!.setGrainTaille(v),
    )
    taille.input.min = String(GRAIN_BORNES.echelle.min)
    taille.input.max = String(GRAIN_BORNES.echelle.max)
    taille.input.step = '1'
    // Le paragraphe du refus est gardé par référence : il n'apparaît que
    // lorsqu'il a quelque chose à dire.
    const pourquoi = document.createElement('p')
    pourquoi.className = 'studio-intro'
    pourquoi.style.display = 'none'
    host.appendChild(pourquoi)
    intro(host, "Le grain ne s'applique qu'à l'encre OPAQUE. Sur un surligneur, ramener la couleur vers le papier ÉCLAIRCIRAIT au lieu d'amincir : le curseur est alors grisé plutôt que menteur.")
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
      // Le refus se DIT, et seulement quand il mord.
      pourquoi.textContent = f.grain.raison
      pourquoi.style.display = f.grain.raison === '' ? 'none' : ''
    }
  })

  ajouterSection('dynamique', 'Dynamique', null, (host) => {
    titre(host, 'Dynamique')
    intro(host, "La VITESSE du geste change l'épaisseur du trait. Le curseur va de −100 % à +100 % et son SIGNE choisit quel bout de la plage s'affine : à droite, les gestes RAPIDES s'affinent (le tracé enlevé se fait délié) ; à gauche, ce sont les gestes LENTS. Au milieu, rien ne change — le trait est exactement celui d'avant.")
    const c = curseur(host, 'Vitesse → taille', 'Négatif : lent = fin. Positif : rapide = fin. 0 : uniforme.', (v) =>
      setAmplitude(v),
    )
    // Bornes REÇUES du modèle, cf. la section Stabilisation.
    c.input.min = String(DYN_DEF.min)
    c.input.max = String(DYN_DEF.max)
    c.input.step = String(DYN_DEF.step)
    const sens = lecture(host, 'Effet')
    intro(host, "La vitesse est mesurée à l'ÉCRAN et lissée sur quelques dizaines de millisecondes : le zoom ne change donc rien à la brosse, et un tremblement de la main non plus. Au posé, la pointe est à l'arrêt — un trait démarre du côté « lent » de ton réglage.")
    // ——— VITESSE → OPACITÉ (moteur de brosses, D2) — trait doux seulement ———
    const cOpaV = curseur(host, 'Vitesse → opacité', "Négatif : les gestes lents s'éclaircissent. Positif : les gestes rapides. 0 : uniforme.", (v) =>
      t().setOpacite('vitesse', v),
    )
    const refusOpaV = intro(host, "VITESSE → OPACITÉ : pas sur cette brosse. Un ruban est rendu à opacité unique : faire varier l'opacité le long du ruban rouvrirait les coutures de recouvrement que les leçons 40-42 ont fermées. Les brosses à trait DOUX l'ont, par leur couverture analytique (l'Aérographe, sous la préférence « Expérimental »).")
    return () => {
      const fv = t().facets().opacite.vitesse
      refleterOpacite(cOpaV, fv, `${fv.value > 0 ? '+' : ''}${Math.round(fv.value * 100)} %`)
      refusOpaV.style.display = fv.actif ? 'none' : ''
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
            ? 'les gestes rapides sont plus fins'
            : 'les gestes lents sont plus fins'
    }
  })

  ajouterSection('couleur', 'Dynamique de couleur', null, (host) => {
    titre(host, 'Dynamique de couleur')
    intro(host, "Chaque TRAIT tire sa propre couleur autour de la primaire. Les cinq premiers curseurs sont un hasard par trait (Procreate : Stroke Color Jitter) ; le dernier, lui, n'a rien d'un hasard — c'est la pression MOYENNE du geste qui va chercher la secondaire. Tout à zéro : la couleur est exactement celle de la palette, au bit.")
    const cs: Array<{ input: HTMLInputElement; valeur: HTMLSpanElement }> = []
    const LIBELLES: Record<CanalCouleur, [string, string]> = {
      teinte: ['Teinte', 'Décale la teinte sur la roue. 100 % = toute la roue (±180°).'],
      satur: ['Saturation', 'Rend le trait plus vif ou plus terne, dans les deux sens.'],
      clarte: ['Clarté', 'Éclaircit vers le blanc. Poussée à SENS UNIQUE, comme chez Procreate.'],
      obscurite: ['Obscurité', 'Assombrit vers le noir. Sens unique aussi : les deux armés se combattent.'],
      secondaire: ['Secondaire', 'Chaque trait se place au hasard entre la primaire et la secondaire.'],
      pression: ['Pression → secondaire', 'Main légère : la primaire. Main appuyée : la secondaire. Sur la MOYENNE du geste.'],
    }
    for (const canal of CANAUX) {
      const [nom, astuce] = LIBELLES[canal]
      const c = curseur(host, nom, astuce, (v) => setCdReglage(canal, v))
      c.input.min = String(CD_DEF.min)
      c.input.max = String(CD_DEF.max)
      c.input.step = String(CD_DEF.step)
      cs.push(c)
    }
    /**
     * BANDE D'APERÇU — huit tirages du réglage courant, la primaire à gauche et
     * la secondaire à droite pour la référence.
     *
     * Elle est là pour la même raison que la lecture d'inclinaison de la section
     * Apple Pencil (leçon n°81, application préventive de la n°64) : sans elle,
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
    bandeLab.textContent = 'Aperçu'
    bandeLab.title = "Huit tirages du réglage courant, plus la primaire et la secondaire en bouts"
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
    /**
     * LECTURE DU MATÉRIEL, jumelle de celle de la section Apple Pencil et posée
     * pour la même raison (leçon n°81, application préventive de la n°64) : à la
     * SOURIS, `e.pressure` vaut 0,5 à tous les points, donc « Pression →
     * secondaire » rend une couleur CONSTANTE — indiscernable d'un réglage à
     * zéro ou d'un bug. Sans cette ligne, le diagnostic se ferait à l'aveugle sur
     * un matériel que je ne peux pas tester. Elle est tirée du dernier essai du
     * bloc, où la pression est stockée BRUTE.
     */
    const lecPression = lecture(host, 'Pression du dernier essai')
    intro(host, "La couleur choisie est FIGÉE DANS LE TRAIT au moment où tu le poses : changer ces curseurs ne retouche jamais un trait déjà là, et annuler puis rétablir rend la même couleur — rien n'est retiré au sort. La secondaire se règle dans le panneau couleur (touche X pour permuter).")
    intro(host, "PRESSION → COULEUR, PENDANT le trait : non. Notre trait porte UNE couleur, donc la pression qui la choisit ne peut être qu'une grandeur du GESTE — sa moyenne. La couleur du ruban se réajuste pendant que tu tires (la moyenne bouge), et c'est la dernière affichée qui est enregistrée : jamais de saut au lâcher.")
    intro(host, "JITTER PAR TAMPON (la couleur qui varie LE LONG du trait, Stamp Color Jitter chez Procreate) : pas possible chez nous. Il faudrait une couleur par sommet — la même famille que vitesse → opacité, opacité d'effilage et inclinaison → opacité. Un seul chantier lèverait les quatre ; ce n'est pas un curseur. Color Tilt et Barrel Roll attendent la même journée de travail.")
    intro(host, "Quand un canal est armé, la couleur du trait est ramenée sur une grille de 32 niveaux par canal (±1,6 % au plus). Ce n'est pas de l'esthétique : sans elle, une couleur continue par trait ferait une texture par trait en mémoire — 53 à 100 Mo sur 100 000 traits, mesuré. Au neutre, rien n'est quantifié.")
    return () => {
      const ed = t().facets().size.actif && t().facets().eraserMode === null
      for (let i = 0; i < CANAUX.length; i++) {
        const v = cdReglage(CANAUX[i]!)
        const c = cs[i]!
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
          ? 'aucun (tous les traits prennent la couleur primaire)'
          : prim === sec && cdReglage('teinte') === 0 && cdReglage('satur') === 0 &&
              cdReglage('clarte') === 0 && cdReglage('obscurite') === 0
            ? 'aucun VISIBLE : la secondaire est identique à la primaire'
            : couleurSuitPression()
              ? 'la couleur varie par trait, et suit la pression moyenne du geste'
              : 'la couleur varie par trait'
      const dernier = essais[essais.length - 1]
      if (dernier === undefined) {
        lecPression.textContent = '— (trace un trait dans le bloc d’essai)'
      } else {
        let somme = 0
        for (const p of dernier.pts) somme += p[2]!
        const moy = somme / dernier.pts.length
        const constante = dernier.pts.every((p) => p[2] === dernier.pts[0]![2])
        lecPression.textContent = constante
          ? `${moy.toFixed(2)} sur tout le trait — ${dernier.type}, pression NON remontée (la couleur ne variera pas d’un trait à l’autre)`
          : `moyenne ${moy.toFixed(2)} — ${dernier.type}`
      }
    }
  })

  ajouterSection('forme', 'Forme', null, (host) => {
    titre(host, 'Forme')
    intro(host, "L'embout du ruban : ROND arrondit les extrémités et les virages, RECTANGULAIRE les coupe droit — c'est ce qui donne au surligneur son bord franc de marqueur. Le moteur sait faire les deux depuis toujours ; ils se choisissent maintenant par brosse, GOMME COMPRISE.")
    const row = document.createElement('div')
    row.className = 'reglage'
    const lab = document.createElement('label')
    lab.textContent = 'Embout'
    row.appendChild(lab)
    const bRond = bouton(row, 'Rond', 'Extrémités et virages arrondis', () => t().setTip('round'))
    const bPlat = bouton(row, 'Rectangulaire', 'Extrémités coupées droit, façon marqueur', () => t().setTip('flat'))
    host.appendChild(row)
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
    const noteDoux = document.createElement('p')
    noteDoux.className = 'studio-intro'
    noteDoux.textContent = "Brosse à trait DOUX : son bord se règle par la dureté, et son embout est toujours rond."
    host.appendChild(noteDoux)
    return () => {
      const f = t().facets()
      bRond.classList.toggle('actif', f.tip === 'round')
      bPlat.classList.toggle('actif', f.tip === 'flat')
      bRond.disabled = !f.tipActif
      bPlat.disabled = !f.tipActif
      lignDurete.style.display = f.durete.actif ? '' : 'none'
      noteDoux.style.display = f.durete.actif ? '' : 'none'
      durete.input.min = String(f.durete.min)
      durete.input.max = String(f.durete.max)
      durete.input.step = String(f.durete.step)
      durete.input.value = String(f.durete.value)
      durete.valeur.textContent = `${Math.round(f.durete.value * 100)} %`
    }
  })

  ajouterSection(
    'gomme',
    'Gomme',
    null,
    (host) => {
      titre(host, 'Gomme')
      intro(host, 'Pixel efface au passage comme un pinceau ; Trait retire le trait entier touché.')
      const row = document.createElement('div')
      row.className = 'reglage'
      const lab = document.createElement('label')
      lab.textContent = 'Mode'
      row.appendChild(lab)
      const bp = bouton(row, 'Pixel', 'Efface au passage, comme un pinceau', () => t().setEraserMode('pixel'))
      const bt = bouton(row, 'Trait', 'Retire le trait entier touché', () => t().setEraserMode('stroke'))
      host.appendChild(row)
      intro(host, "La gomme est une brosse à part entière : sa taille, sa réponse à la pression et sa courbe, sa dynamique de vitesse, sa stabilisation, ses fuseaux et sa FORME d'embout se règlent dans les mêmes sections que les autres brosses.")
      intro(host, "OPACITÉ DE GOMME (gommage partiel) : impossible en l'état, et ce n'est pas un oubli. Notre effacement est un TEST DE PROFONDEUR — une comparaison qui passe ou qui rejette, sans demi-mesure. Un gommage partiel devrait MÉLANGER, donc s'appliquer après l'encre qu'il ronge et avant celle qu'il épargne : une passe de rendu par trait de gomme ET PAR CALQUE, au lieu d'une seule bande pour tous. C'est un chantier de compositing, pas un curseur.")
      return () => {
        const m = t().facets().eraserMode
        bp.classList.toggle('actif', m === 'pixel')
        bt.classList.toggle('actif', m === 'stroke')
      }
    },
    () => tools !== null && tools.tool === 'eraser',
  )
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
    dessinerCourbe()
    dessinerPad()
  })
  tools = t
  hooks = h
  el = document.getElementById('studio') as HTMLDivElement
  listeEl = document.getElementById('studio-sections')
  corpsEl = document.getElementById('studio-reglages')
  titreOutil = document.getElementById('studio-outil')
  modifyBtn = document.getElementById('btn-modify')
  enregistrerPanneauPlein(closeStudio)
  construireSections()
  selectSection(sections[0]!.id)
  installPad()
  document.getElementById('studio-fermer')!.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    closeStudio()
  })
  /**
   * Clic DEHORS = fermer, et RIEN d'autre : en phase de CAPTURE, avec arrêt de
   * propagation, pour que ce clic-là ne dépose pas aussi un trait sous le
   * panneau qu'il vient de refermer (même filet que l'aide-mémoire). Le
   * early-return sur le booléen de module garde le posé d'un trait à exactement
   * une comparaison quand le Studio est fermé — c'est-à-dire toujours, pendant
   * qu'on dessine.
   */
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (!ouvert || el === null) return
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
