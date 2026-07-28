import { toggleStudio } from './brushstudio'
import { setPressureTool } from './pressure'
import { setDynamicsTool } from './dynamics'
import { setStabTool } from './stabilize'
import type { BrushOptions } from './tessellate'
import type { BrushKind } from './types'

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

export type ToolKind = BrushKind | 'eraser' | 'lasso'

interface BrushDef {
  label: string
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
}

const BRUSHES: Record<BrushKind, BrushDef> = {
  pen: { label: '✒︎', title: 'Stylo (p)', min: 2, max: 12, step: 0.5, def: 6, thinning: 0.6, defPressure: true, defOpacity: 1, defStreamline: 0.3, taperStart: 0.6, taperEnd: 1.4 },
  paint: { label: '🖌', title: 'Pinceau (b)', min: 4, max: 32, step: 0.5, def: 12, thinning: 0.8, defPressure: true, defOpacity: 1, defStreamline: 0.4, taperStart: 0.8, taperEnd: 2 },
  tech: { label: '⊙', title: 'Stylo technique (t)', min: 1, max: 25, step: 2, def: 5, thinning: 0.5, defPressure: false, defOpacity: 1, defStreamline: 0.25, taperStart: 0, taperEnd: 0 },
  highlight: { label: '▮', title: 'Surligneur (h)', min: 10, max: 48, step: 1, def: 22, thinning: 0.45, defPressure: true, defOpacity: 0.45, defStreamline: 0.3, taperStart: 0, taperEnd: 0 },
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

const NOMS: Record<ToolKind, string> = {
  pen: 'Stylo',
  paint: 'Pinceau',
  tech: 'Technique',
  highlight: 'Surligneur',
  eraser: 'Gomme',
  lasso: 'Lasso',
}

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
  /** Épaisseur RÉSIDUELLE du bout, en fraction du rayon plein (le « Tip » de
   * Procreate : bas = pointe fine, haut = pointe épaisse). 0 = la pointe va à
   * zéro, c'est-à-dire exactement le comportement d'avant la tranche. */
  taperTip: number
  /** « Link Tip Sizes » : les deux longueurs bougent ensemble. */
  taperLie: boolean
  /** Forme du bout (4.8). Le moteur sait faire les deux depuis l'étape 1 — le
   * surligneur est `flat` — mais seule la gomme le laissait en dur. */
  tip: 'round' | 'flat'
}

/** Bornes des réglages d'effilage — au MODÈLE, comme `OPACITE_DEF` et
 * `LISSAGE_DEF`. Les longueurs vont jusqu'à 3 fois la taille de brosse (au-delà
 * le fuseau mangerait tout trait ordinaire : `buildProfile` le borne déjà à
 * 40 % de la longueur du tracé). */
const TAPER_DEF = { min: 0, max: 3, step: 0.1 }
const POINTE_DEF = { min: 0, max: 0.9, step: 0.05 }
/** Clef de persistance de l'effilage. Les AUTRES réglages de brosse (taille,
 * opacité, lissage) ne sont toujours pas persistés — c'est un manque connu et
 * plus large (`comparatif-procreate.md` §1.3), et le corriger changerait le
 * trait au rechargement, donc ce n'est pas le sujet de cette tranche. */
const LS_TAPER = 'encre-effilage-v1'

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
  taperLie: boolean
  tip: 'round' | 'flat'
  /** La forme est-elle réglable ? (faux pour le lasso) */
  tipActif: boolean
  /** Mode de gomme, ou `null` si l'outil courant n'est pas la gomme. */
  eraserMode: 'pixel' | 'stroke' | null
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
    taperTip: 0,
    taperLie: false,
    tip: kind === 'highlight' ? 'flat' : 'round',
  }
}

export interface ShellHooks {
  /** Renvoient FAUX quand le pas a été REFUSÉ (geste en cours) : la rafale du
   * maintien s'arrête alors au premier coup au lieu de tourner à vide, et
   * l'appelant est seul juge du message à afficher. */
  onUndo(): boolean
  onRedo(): boolean
  /** Bascule l'armement de la pipette pour le prochain clic sur le canvas. */
  onPipette(): void
  /** Un changement d'outil AU CLAVIER est-il autorisé ? Refusé pendant un
   * geste, comme ⌘Z, les boutons Annuler/Rétablir et la barre de sélection :
   * `select` appelle `clearSelection`, qui annulerait sous la main le geste en
   * cours. L'appelant est seul juge du message (il en affiche un). */
  canSwitchTool(): boolean
}

const POPOVERS = ['brosses', 'palette', 'calques'] as const

/** Un seul popover ouvert à la fois (comportement Procreate). */
export function togglePopover(id: (typeof POPOVERS)[number] | null): void {
  for (const p of POPOVERS) {
    const el = document.getElementById(p)!
    if (p === id) el.classList.toggle('ouvert')
    else el.classList.remove('ouvert')
  }
}

/** Maintien d'Annuler/Rétablir = RAFALE (Procreate). ~13,3 coups/s : le pas de
 * 90 ms d'avant ne donnait que 11,1/s, sous la fourchette visée de 12-15/s. */
const RAFALE_DELAI_MS = 350
const RAFALE_PERIODE_MS = 75

/** Hauteur du pouce natif d'un `input[type=range]` vertical, le long du rail.
 * Sert à rentrer la course de la pastille d'un demi-pouce à chaque bout. */
const POUCE_PX = 15

/** Taille en px de DESSIN (le référentiel des `brush.size`, = px écran au zoom
 * de dessin) ; opacité en %. Virgule décimale : l'UI est en français. */
function libelleTaille(v: number): string {
  return (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',')) + ' px'
}
function libelleOpacite(v: number): string {
  return Math.round(v * 100) + ' %'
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
  settings: Record<BrushKind, BrushSettings> = {
    pen: defaultsFor('pen'),
    paint: defaultsFor('paint'),
    tech: defaultsFor('tech'),
    highlight: defaultsFor('highlight'),
  }
  /** Réglages PROPRES de la gomme (vague 4.1) — la gomme est une brosse
   * indépendante : sa taille/pression/streamline ne suivent pas la brosse de
   * peinture. `opacity` n'est PAS utilisée (opacité de gomme = vague 4.4). */
  eraserSettings: BrushSettings = { size: 14, opacity: 1, pressure: true, streamline: 0.3, taperStart: 0, taperEnd: 0, taperTip: 0, taperLie: false, tip: 'round' }
  /** Compat lecture (curseur/hit dans main.ts) : alias de la taille de gomme. */
  get eraserSize(): number {
    return this.eraserSettings.size
  }
  /** Gomme : « pixel » (efface au passage, façon Procreate) ou « trait »
   * (retire le trait entier — le mode vectoriel historique). */
  eraserMode: 'pixel' | 'stroke' = 'pixel'

  private lastBrush: BrushKind = 'pen'
  private brushButtons = new Map<BrushKind, HTMLButtonElement>()
  private topBrush!: HTMLButtonElement
  private topEraser!: HTMLButtonElement
  private topSelect!: HTMLButtonElement
  private topTransform!: HTMLButtonElement
  private sizeSlider!: HTMLInputElement
  private opacitySlider!: HTMLInputElement
  private streamlineSlider!: HTMLInputElement
  private pressureBtn!: HTMLButtonElement
  private sideSize!: HTMLInputElement
  private sideOpacity!: HTMLInputElement
  private undoBtn!: HTMLButtonElement
  private redoBtn!: HTMLButtonElement
  /** Pastille flottante de valeur, UNE PAR CURSEUR. `owner` = le pointeur qui
   * l'a allumée (aucun autre ne peut l'éteindre) ; `rect` = le rectangle du
   * curseur, lu UNE fois au posé (la sidebar est fixe pendant le geste), donc
   * aucune lecture de layout par événement `input`. */
  private pastilles = new Map<
    HTMLInputElement,
    { el: HTMLDivElement; owner: number; rect: DOMRect | null }
  >()
  /** Dernier état poussé par l'historique — mémoïsé pour n'écrire dans le DOM
   * que sur un vrai changement (en régime établi : plus aucune écriture). */
  private canUndoMemo = false
  private canRedoMemo = false
  private nameEl!: HTMLDivElement
  /** Le `onChange` d'`install`, mémorisé pour les raccourcis `[`/`]` : ils
   * écrivent par les MÊMES chemins que les curseurs de la sidebar (un seul
   * état), donc ils doivent aussi prévenir le moteur comme eux. */
  private changed: () => void = () => {}
  private eraserRow!: HTMLDivElement
  private eraserPixelBtn!: HTMLButtonElement
  private eraserStrokeBtn!: HTMLButtonElement

  /** Paramètres du trait à dessiner avec l'outil courant. */
  brushParams(): {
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
    const kind = this.tool
    if (kind === 'eraser') {
      // La gomme = vraie brosse : profil tiré de ses propres réglages (4.1).
      // Opacité = pleine (soft eraser → vague 4.4). Taper = 0 (→ vague 4.3).
      const s = this.eraserSettings
      const geoG: BrushOptions = {
        size: s.size,
        thinning: s.pressure ? ERASER_DEF.thinning : 0,
        streamline: s.streamline,
        // Écrasé par `makeBrush`, qui seul connaît le type de pointeur.
        simulatePressure: false,
        taperStart: s.taperStart * s.size,
        taperEnd: s.taperEnd * s.size,
        taperTip: s.taperTip,
        tip: s.tip,
      }
      return {
        geo: geoG,
        size: geoG.size,
        thinning: geoG.thinning,
        thinningBrosse: ERASER_DEF.thinning,
        alpha: 1,
        pressureOn: s.pressure,
        streamline: geoG.streamline,
        taperStart: geoG.taperStart!,
        taperEnd: geoG.taperEnd!,
        taperTip: geoG.taperTip!,
        tip: geoG.tip!,
      }
    }
    if (kind === 'lasso') {
      const geoL: BrushOptions = { size: 6, thinning: 0, streamline: 0, simulatePressure: false, taperStart: 0, taperEnd: 0, taperTip: 0, tip: 'round' }
      return { geo: geoL, size: 6, thinning: 0, thinningBrosse: 0, alpha: 1, pressureOn: false, streamline: 0, taperStart: 0, taperEnd: 0, taperTip: 0, tip: 'round' }
    }
    const s = this.settings[kind]
    const d = BRUSHES[kind]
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
    // AVANT tout câblage : les réglages persistés doivent être en place quand
    // le premier `refreshControls` recopie le modèle dans le DOM.
    this.loadTaper()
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
    press(this.topBrush, () => {
      // façon Procreate : re-taper l'outil actif ouvre sa bibliothèque
      if (this.tool === this.lastBrush || this.tool === 'eraser') {
        if (this.isBrush()) togglePopover('brosses')
        else this.select(this.lastBrush, onChange)
      } else this.select(this.lastBrush, onChange)
      if (this.isBrush() && this.tool !== this.lastBrush) togglePopover(null)
    })
    press(this.topEraser, () => {
      if (this.tool === 'eraser') togglePopover('brosses')
      else this.select('eraser', onChange)
    })
    press(this.topSelect, () => this.select('lasso', onChange))
    press(this.topTransform, () => this.select('lasso', onChange))
    press(document.getElementById('btn-calques')!, () => togglePopover('calques'))
    press(document.getElementById('btn-couleur')!, () => togglePopover('palette'))

    // ——— sidebar : taille / réglages / opacité + undo-redo rafale ———
    const sidebarEl = document.getElementById('sidebar') as HTMLDivElement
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
     * Pastille de valeur : UNE PAR CURSEUR, chacune avec son propre pointeur
     * propriétaire et son propre rectangle (leçon n°55, cas multi-instance).
     * Deux doigts peuvent tenir les deux curseurs : aucune ne vole le rectangle
     * de l'autre, aucune ne s'éteint au relâché du pointeur de l'autre. Le
     * gabarit d'`index.html` est cloné pour le second — d'où la mise en forme
     * par CLASSE (`.pastille-valeur`) et non par id : le clone garde ses
     * attributs, donc sa classe, mais jamais l'id de son gabarit (mesuré : le
     * clone stylé par id retombait EN FLUX, en haut de page à y = 8).
     */
    const gabarit = document.getElementById('sidebar-valeur') as HTMLDivElement
    const secondeBulle = gabarit.cloneNode(false) as HTMLDivElement
    secondeBulle.id = 'sidebar-valeur-2'
    gabarit.parentNode!.insertBefore(secondeBulle, gabarit.nextSibling)
    this.pastilles.set(this.sideSize, { el: gabarit, owner: -1, rect: null })
    this.pastilles.set(this.sideOpacity, { el: secondeBulle, owner: -1, rect: null })

    for (const s of [this.sideSize, this.sideOpacity]) {
      s.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation()
        this.showBubble(s, ev)
      })
      // Les DEUX sorties du pointeur, et elles seules : la pastille est liée au
      // geste, pas au focus. (Un `blur` a été essayé puis retiré — le navigateur
      // défocalise le curseur PRÉCÉDENT juste après le posé sur le suivant, ce
      // qui éteignait la pastille au premier geste enchaîné : mesuré « 100 % »
      // figé pendant un glissement à 45 %.) Le clavier n'affiche rien :
      // `placeBubble` est un no-op tant qu'aucun posé n'a lu le rectangle.
      s.addEventListener('pointerup', (ev) => this.hideBubble(s, ev))
      s.addEventListener('pointercancel', (ev) => this.hideBubble(s, ev))
    }
    // Filet de la même famille que celui des gestes (main.ts, `window.blur`) :
    // un changement d'onglet en plein glissement ne nous rend jamais la main,
    // et la pastille resterait allumée sans aucune sortie. Extinction FORCÉE
    // des deux (aucun événement : le pointeur n'en émettra plus).
    window.addEventListener('blur', () => {
      this.hideBubble(this.sideSize)
      this.hideBubble(this.sideOpacity)
    })
    this.sideSize.addEventListener('input', () => {
      const v = Number(this.sideSize.value)
      if (this.tool === 'eraser') this.eraserSettings.size = v
      else if (this.tool !== 'lasso') this.settings[this.tool].size = v
      this.placeBubble(this.sideSize)
      this.refreshControls()
      onChange()
    })
    this.sideOpacity.addEventListener('input', () => {
      if (this.isBrush()) {
        this.settings[this.tool as BrushKind].opacity = Number(this.sideOpacity.value)
        this.placeBubble(this.sideOpacity)
        this.refreshControls()
        onChange()
      }
    })
    // Modify = ouvre/ferme le BRUSH STUDIO (tranche 4.3), qui est désormais la
    // maison des réglages de brosse. La bibliothèque (popover `brosses`, la
    // grille des 4 brosses) reste sur le bouton Brosses de la barre haute :
    // choisir et éditer sont deux gestes distincts, comme chez Procreate.
    press(document.getElementById('btn-modify')!, () => toggleStudio())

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
        delay = setTimeout(() => {
          rep = setInterval(coup, RAFALE_PERIODE_MS)
        }, RAFALE_DELAI_MS)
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

    // ——— popover brosses ———
    const host = document.getElementById('brosses') as HTMLDivElement
    const grid = document.createElement('div')
    grid.className = 'grille'
    for (const kind of ['pen', 'paint', 'tech', 'highlight'] as BrushKind[]) {
      const b = document.createElement('button')
      b.textContent = BRUSHES[kind].label
      b.title = BRUSHES[kind].title
      // Geste Procreate : la bibliothèque CHOISIT ; un second tap sur la brosse
      // DÉJÀ active ouvre son éditeur (le Studio). Une entrée par intention.
      press(b, () => {
        if (this.tool === kind) toggleStudio()
        else this.select(kind, onChange)
      })
      grid.appendChild(b)
      this.brushButtons.set(kind, b)
    }
    host.appendChild(grid)

    const reglage = (libelle: string, titre: string): HTMLInputElement => {
      const row = document.createElement('div')
      row.className = 'reglage'
      const lab = document.createElement('label')
      lab.textContent = libelle
      lab.title = titre
      const input = document.createElement('input')
      input.type = 'range'
      input.title = titre
      input.addEventListener('pointerdown', (ev) => ev.stopPropagation())
      row.append(lab, input)
      host.appendChild(row)
      return input
    }
    this.sizeSlider = reglage('Taille', 'Taille du trait')
    this.opacitySlider = reglage('Opacité', 'Opacité de la brosse')
    this.opacitySlider.min = String(OPACITE_DEF.min)
    this.opacitySlider.max = String(OPACITE_DEF.max)
    this.opacitySlider.step = String(OPACITE_DEF.step)
    this.streamlineSlider = reglage('Lissage', 'StreamLine — lissage du tracé')
    this.streamlineSlider.min = String(LISSAGE_DEF.min)
    this.streamlineSlider.max = String(LISSAGE_DEF.max)
    this.streamlineSlider.step = String(LISSAGE_DEF.step)
    this.sizeSlider.addEventListener('input', () => {
      const v = Number(this.sizeSlider.value)
      if (this.tool === 'eraser') this.eraserSettings.size = v
      else if (this.tool !== 'lasso') this.settings[this.tool].size = v
      this.refreshControls()
      onChange()
    })
    this.opacitySlider.addEventListener('input', () => {
      if (this.isBrush()) {
        this.settings[this.tool as BrushKind].opacity = Number(this.opacitySlider.value)
        this.refreshControls()
        onChange()
      }
    })
    this.streamlineSlider.addEventListener('input', () => {
      const v = Number(this.streamlineSlider.value)
      if (this.tool === 'eraser') this.eraserSettings.streamline = v
      else if (this.isBrush()) this.settings[this.tool as BrushKind].streamline = v
      else return
      onChange()
    })

    // mode de gomme (visible quand la gomme est active)
    this.eraserRow = document.createElement('div')
    this.eraserRow.className = 'reglage'
    const eraserLab = document.createElement('label')
    eraserLab.textContent = 'Gomme'
    eraserLab.title = 'Mode de la gomme'
    this.eraserPixelBtn = document.createElement('button')
    this.eraserPixelBtn.textContent = 'Pixel'
    this.eraserPixelBtn.title = 'Efface au passage, comme un pinceau (façon Procreate)'
    this.eraserStrokeBtn = document.createElement('button')
    this.eraserStrokeBtn.textContent = 'Trait'
    this.eraserStrokeBtn.title = 'Retire le trait entier touché (gomme vectorielle)'
    for (const [btn, mode] of [
      [this.eraserPixelBtn, 'pixel'],
      [this.eraserStrokeBtn, 'stroke'],
    ] as Array<[HTMLButtonElement, 'pixel' | 'stroke']>) {
      btn.style.cssText = 'flex:1;padding:4px 0;background:var(--surface);font-size:12px'
      press(btn, () => this.setEraserMode(mode))
    }
    this.eraserRow.append(eraserLab, this.eraserPixelBtn, this.eraserStrokeBtn)
    host.appendChild(this.eraserRow)

    const pied = document.createElement('div')
    pied.className = 'pied'
    this.nameEl = document.createElement('div')
    this.nameEl.className = 'nom-outil'
    // Pipette : elle occupait le bouton Modify de la sidebar, que la parité
    // Procreate demande d'affecter aux réglages. Elle vit donc ici, avec les
    // autres réglages de la brosse — même hook `onPipette`, même id repris par
    // main.ts pour l'indicateur « armée » (alt+clic reste le chemin direct).
    const pipetteBtn = document.createElement('button')
    pipetteBtn.id = 'btn-pipette'
    pipetteBtn.textContent = '⊙ pipette'
    pipetteBtn.title = 'Pipette — le prochain clic sur le canvas prélève la couleur (ou alt+clic)'
    press(pipetteBtn, () => shell.onPipette())
    this.pressureBtn = document.createElement('button')
    this.pressureBtn.textContent = '✑ pression'
    this.pressureBtn.title = 'Pression → épaisseur (on/off)'
    press(this.pressureBtn, () => this.togglePressure())
    pied.append(this.nameEl, pipetteBtn, this.pressureBtn)
    host.appendChild(pied)

    // ——— raccourcis clavier outils ———
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return
      const kind = KEYS[e.key]
      if (!kind) return
      // Verrou de geste (4.2) : ces touches étaient le dernier point d'entrée à
      // muter l'outil — donc la sélection, via `clearSelection` — sans le
      // porter. Même refus que ⌘Z et la barre de sélection.
      if (!shell.canSwitchTool()) return
      this.select(kind, onChange)
    })

    this.select('pen', onChange)
  }

  /**
   * Grise Annuler/Rétablir quand leur pile est vide (règle UX de Reda : jamais
   * d'action morte sans indication) — et c'est aussi ce qui ARRÊTE la rafale à
   * l'épuisement de l'historique. Poussé par `History.onChange` : événementiel,
   * jamais sondé par frame ; mémoïsé, donc en régime établi (les deux piles
   * non vides) plus une seule écriture DOM.
   */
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
    if (this.tool === 'lasso') return null
    // Bornes lues sur le MODÈLE (`BRUSHES` / `ERASER_DEF`) et non sur le
    // curseur : le curseur n'en est qu'un reflet, recopié par `refreshControls`.
    // Mesuré au banc — un chemin qui changerait `tool` sans repasser par
    // `select` laisserait les bornes de l'outil PRÉCÉDENT sur le curseur et le
    // palier serait calculé sur la mauvaise course (5 % de la gomme appliqués
    // au pinceau : +3 au lieu de +1,5). Interroger la structure, jamais son
    // reflet partiel (même règle que `setStrokeGeometry` dans main.ts).
    const d = this.tool === 'eraser' ? ERASER_DEF : BRUSHES[this.tool]
    const min = d.min
    const max = d.max
    const step = d.step
    const cur = this.tool === 'eraser' ? this.eraserSettings.size : this.settings[this.tool].size
    const pas = Math.max(step, Math.round(((max - min) * pct) / step) * step)
    const v = surGrille(cur + dir * pas, min, max, step)
    if (this.tool === 'eraser') this.eraserSettings.size = v
    else this.settings[this.tool].size = v
    this.refreshControls()
    // Un doigt peut tenir le curseur pendant que l'autre main tape la touche :
    // la pastille suit alors la valeur, comme sur un `input`. No-op sinon (elle
    // n'a pas de rectangle tant qu'aucun posé ne l'a allumée).
    this.placeBubble(this.sideSize)
    this.changed()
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
    const kind = this.tool as BrushKind
    const pas = Math.max(step, Math.round(((max - min) * pct) / step) * step)
    const v = surGrille(this.settings[kind].opacity + dir * pas, min, max, step)
    this.settings[kind].opacity = v
    this.refreshControls()
    this.placeBubble(this.sideOpacity) // cf. `sizeStep`
    this.changed()
    return libelleOpacite(v)
  }

  /**
   * Place la pastille en face du pouce du curseur glissé : X juste à droite de
   * la sidebar, Y déduit de la fraction min→max. Les curseurs sont VERTICAUX
   * (`writing-mode: vertical-lr` + `direction: rtl`) : le maximum est en HAUT,
   * donc la fraction se compte depuis le BAS du rail. Tous les nombres sont en
   * px écran, comme le `position: fixed` de la pastille (leçon n°50 : même
   * unité, même référentiel des deux côtés du signe =).
   *
   * Le pouce ne parcourt pas toute la hauteur : son CENTRE va de
   * `bas − pouce/2` à `haut + pouce/2`. Sans cette rentrée, la pastille tirait
   * de 7-8 px aux deux extrêmes.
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
    p.el.textContent = input === this.sideOpacity ? libelleOpacite(v) : libelleTaille(v)
    p.el.style.left = `${r.right + 10}px`
    p.el.style.top = `${r.bottom - POUCE_PX / 2 - frac * course}px`
  }

  /** Allume la pastille d'un curseur pour LE pointeur qui la demande. Un second
   * doigt sur le même curseur ne prend pas la main (le premier reste maître). */
  private showBubble(input: HTMLInputElement, ev: PointerEvent): void {
    const p = this.pastilles.get(input)
    if (p === undefined || input.disabled || p.owner !== -1) return
    p.owner = ev.pointerId
    p.rect = input.getBoundingClientRect()
    p.el.style.display = 'block'
    this.placeBubble(input)
  }

  /** Éteint la pastille d'un curseur. Avec un événement : seul SON pointeur
   * propriétaire peut l'éteindre. Sans événement : extinction forcée (le
   * curseur vient d'être grisé — un état sans sortie est interdit). */
  private hideBubble(input: HTMLInputElement, ev?: PointerEvent): void {
    const p = this.pastilles.get(input)
    if (p === undefined) return
    // Déjà éteinte : no-op EXPLICITE. `refreshControls` appelle cette fonction
    // à chaque `input` sous la gomme (~120/s en glissement) — sans cette
    // garde, on écrirait `display` dans le DOM à chaque événement pour rien.
    if (p.owner === -1 && p.rect === null) return
    if (ev !== undefined && ev.pointerId !== p.owner) return
    p.owner = -1
    p.rect = null
    p.el.style.display = 'none'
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
    taperLie: false,
    tip: 'round',
    tipActif: false,
    eraserMode: null,
  }

  facets(): ToolFacets {
    const f = this.facetes
    const kind = this.tool
    f.nom = NOMS[kind]
    // Bornes lues sur le MODÈLE (`BRUSHES`/`ERASER_DEF`/`OPACITE_DEF`/
    // `LISSAGE_DEF`), jamais sur un curseur : un curseur n'en est qu'un reflet,
    // et l'interroger a réellement produit un palier calculé sur la course d'un
    // AUTRE outil (cf. `sizeStep`).
    const d = kind === 'eraser' ? ERASER_DEF : kind === 'lasso' ? null : BRUSHES[kind]
    const s = kind === 'eraser' ? this.eraserSettings : kind === 'lasso' ? null : this.settings[kind]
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
    f.opacity.value = this.isBrush() ? this.settings[kind as BrushKind].opacity : 1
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
    const p = this.brushParams()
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
    f.taperLie = s !== null ? s.taperLie : false
    f.tipActif = s !== null
    f.tip = p.tip
    f.eraserMode = kind === 'eraser' ? this.eraserMode : null
    return f
  }

  /** Écrit un réglage depuis le Studio, par le MÊME couple que les curseurs de
   * la sidebar : modèle → `refreshControls` (tous les reflets) → moteur. */
  setFacet(k: 'size' | 'opacity' | 'streamline', v: number): void {
    if (k === 'opacity') {
      if (!this.isBrush()) return
      this.settings[this.tool as BrushKind].opacity = v
    } else {
      const s = this.tool === 'eraser' ? this.eraserSettings : this.isBrush() ? this.settings[this.tool as BrushKind] : null
      if (s === null) return
      s[k] = v
    }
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
    const s = this.tool === 'eraser' ? this.eraserSettings : this.isBrush() ? this.settings[this.tool as BrushKind] : null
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
   * FORME DU BOUT (4.8) — même couple que les autres réglages de brosse :
   * modèle → `refreshControls` → moteur, et marque d'écriture différée.
   *
   * Le moteur sait faire les deux embouts depuis l'étape 1 (le surligneur est
   * `flat` depuis toujours) ; ce qui manquait, c'était de pouvoir le CHOISIR —
   * et la gomme, qui n'avait qu'un rond en dur, en profite comme les autres.
   */
  setTip(v: 'round' | 'flat'): void {
    const s = this.tool === 'eraser' ? this.eraserSettings : this.isBrush() ? this.settings[this.tool as BrushKind] : null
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
    if (!this.taperSale) return
    this.taperSale = false
    this.saveTaper()
  }
  private taperSale = false

  /** Persistance de l'EFFILAGE seul (cf. `LS_TAPER`). */
  private saveTaper(): void {
    try {
      const o: Record<string, number[]> = {}
      const mets = (k: string, s: BrushSettings): void => {
        o[k] = [s.taperStart, s.taperEnd, s.taperTip, s.taperLie ? 1 : 0, s.tip === 'flat' ? 1 : 0]
      }
      for (const k of ['pen', 'paint', 'tech', 'highlight'] as BrushKind[]) mets(k, this.settings[k])
      mets('eraser', this.eraserSettings)
      localStorage.setItem(LS_TAPER, JSON.stringify({ v: 1, outils: o }))
    } catch {
      // navigation privée, quota : le réglage vit le temps de la session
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
      for (const k of ['pen', 'paint', 'tech', 'highlight'] as BrushKind[]) pose(k, this.settings[k])
      pose('eraser', this.eraserSettings)
    } catch {
      // JSON invalide : on garde les défauts
    }
  }

  /** Pression → épaisseur. Sortie unique du bouton du popover ET du Studio. */
  togglePressure(): void {
    const s = this.tool === 'eraser' ? this.eraserSettings : this.isBrush() ? this.settings[this.tool as BrushKind] : null
    if (s === null) return
    s.pressure = !s.pressure
    this.refreshControls()
    this.changed()
  }

  setEraserMode(mode: 'pixel' | 'stroke'): void {
    this.eraserMode = mode
    this.refreshControls()
    this.changed()
  }

  /** REFLETS externes du même modèle (Brush Studio) : `refreshControls` les
   * appelle en fin de course. Un seul état, plusieurs reflets — jamais l'un qui
   * recopie l'autre. Appelé une fois à l'inscription pour partir juste. */
  onRefresh(fn: () => void): void {
    this.reflets.push(fn)
    fn()
  }
  private reflets: Array<() => void> = []

  private isBrush(): boolean {
    return this.tool !== 'eraser' && this.tool !== 'lasso'
  }

  private select(kind: ToolKind, onChange: () => void): void {
    this.tool = kind
    // Courbe de pression (4.4) : elle est PAR OUTIL, et c'est ici — le seul
    // endroit qui écrit `this.tool` — que sa table active se re-pointe. Un
    // pointeur de tableau, aucun recalcul : les tables ne se reconstruisent
    // qu'à l'édition de la courbe.
    setPressureTool(kind)
    setDynamicsTool(kind) // même règle, même raison (4.5)
    setStabTool(kind) // idem (4.6)
    if (this.isBrush()) this.lastBrush = kind as BrushKind
    for (const [k, b] of this.brushButtons) b.classList.toggle('actif', k === kind)
    this.topBrush.classList.toggle('actif', this.isBrush())
    this.topEraser.classList.toggle('actif', kind === 'eraser')
    this.topSelect.classList.toggle('actif', kind === 'lasso')
    this.topTransform.classList.toggle('actif', kind === 'lasso')
    this.refreshControls()
    onChange()
  }

  private refreshControls(): void {
    const kind = this.tool
    this.nameEl.textContent = NOMS[kind]
    // sidebar : reflète l'outil courant
    if (kind === 'eraser') {
      this.sideSize.min = '6'
      this.sideSize.max = '60'
      this.sideSize.step = '1'
      this.sideSize.value = String(this.eraserSize)
      this.sideSize.disabled = false
      this.sideOpacity.disabled = true
      this.hideBubble(this.sideOpacity)
    } else if (kind !== 'lasso') {
      const d = BRUSHES[kind]
      const s = this.settings[kind]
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
    // popover : mêmes valeurs
    this.eraserRow.style.display = kind === 'eraser' ? '' : 'none'
    if (kind === 'eraser') {
      this.eraserPixelBtn.classList.toggle('actif', this.eraserMode === 'pixel')
      this.eraserStrokeBtn.classList.toggle('actif', this.eraserMode === 'stroke')
      this.sizeSlider.min = String(ERASER_DEF.min)
      this.sizeSlider.max = String(ERASER_DEF.max)
      this.sizeSlider.step = String(ERASER_DEF.step)
      this.sizeSlider.value = String(this.eraserSettings.size)
      // OPACITÉ DE GOMME : pas « à venir », IMPOSSIBLE en l'état du moteur —
      // notre effacement est un TEST DE PROFONDEUR, une comparaison booléenne
      // qui passe ou rejette, sans demi-mesure. Un effacement partiel devrait
      // MÉLANGER, donc être appliqué après l'encre qu'il ronge et avant celle
      // qu'il épargne : une passe de rendu par trait de gomme ET PAR CALQUE,
      // au lieu d'une bande unique. Chiffre DÉRIVÉ du modèle dans le rendu de
      // la 4.8 — on ne mesure pas une fonctionnalité qui n'existe pas.
      this.opacitySlider.disabled = true
      this.streamlineSlider.disabled = false
      this.streamlineSlider.value = String(this.eraserSettings.streamline)
      this.pressureBtn.style.visibility = ''
      this.pressureBtn.classList.toggle('actif', this.eraserSettings.pressure)
    } else if (kind !== 'lasso') {
      const d = BRUSHES[kind]
      const s = this.settings[kind]
      this.sizeSlider.min = String(d.min)
      this.sizeSlider.max = String(d.max)
      this.sizeSlider.step = String(d.step)
      this.sizeSlider.value = String(s.size)
      this.opacitySlider.disabled = false
      this.opacitySlider.value = String(s.opacity)
      this.streamlineSlider.disabled = false
      this.streamlineSlider.value = String(s.streamline)
      this.pressureBtn.style.visibility = ''
      this.pressureBtn.classList.toggle('actif', s.pressure)
    }
    // Reflets externes EN DERNIER : ils lisent `facets()`, donc le modèle, mais
    // l'ordre garde la règle « le DOM local d'abord » et rend le coût du Studio
    // strictement additif (il s'auto-court-circuite quand il est fermé).
    for (const f of this.reflets) f()
  }
}
