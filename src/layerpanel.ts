import type { BlendKind, LayerGroup, LayerRec, LayerStack } from './layers'
import { MAX_LAYERS, VIGNETTE_H, VIGNETTE_W } from './layers'
import { installRowDrag, SEUIL_BALAYAGE, type Balayage, type Cible, type Sens } from './rowdrag'
import { placerPanneau, type Cote } from './placement'
import { poserValeur } from './panneau-ui'

/**
 * Panneau calques façon Procreate (DOM, hors chemin pointeur→pixel) :
 * rangées [vignette | nom | lettre de blend | case visibilité], calque
 * actif en bleu, la LETTRE ouvre le popover « mode de fusion + opacité »
 * (le pattern Procreate), glisser une rangée = réordonner, clic droit =
 * menu. Toute la logique (historique, tuiles, persistance) vit dans
 * main.ts via les hooks.
 */

export interface LayerPanelHooks {
  onAdd(): void
  onDelete(id: number): void
  /** Réordonne vers l'index de pile (0 = fond). */
  onMoveTo(id: number, toIndex: number): void
  onOpacityLive(id: number, v: number): void
  onOpacityCommit(id: number, from: number, to: number): void
  onBlend(id: number, from: BlendKind, to: BlendKind): void
  /** APERÇU d'un mode au survol (Calques T5) : sans historique ni persistance. */
  onBlendLive(id: number, b: BlendKind): void
  /** PRÉCHAUFFE les modes avancés à l’entrée dans la liste des modes (Calques T5), sans changer de mode. */
  onBlendPrechauffe(): void
  onToggleVisible(id: number): void
  onRename(id: number, name: string): void
  onActivate(id: number): void
  onDuplicate(id: number): void
  /** `dessinerDansLaCible` : réservé à `brouillon.valider` de l'API (voir
   * `layerOps.onMergeDown`) — le panneau ne le passe jamais. */
  onMergeDown(id: number, o?: { dessinerDansLaCible?: boolean }): void
  /** FUSION DE LOT (Calques T6) : les calques donnés versés dans le plus bas
   * d'entre eux, UN pas d'annulation ; un refus ne touche à rien. */
  onMergeMany(ids: number[]): void
  /** Un geste du panneau refusé (Calques T11a : pincer sans deux calques
   * choisis) — l'hôte le DIT (toast), le panneau ne sait pas afficher. */
  onRefus(message: string): void
  /** Duplique chaque calque donné juste au-dessus de lui, UN pas d'annulation. */
  onDuplicateMany(ids: number[]): void
  onClear(id: number): void
  /**
   * SÉLECTIONNER LE CONTENU du calque (A18) — le « Select Layer Contents » de
   * Procreate. Le panneau ne sait pas ce qu'est un trait : il désigne un
   * calque, l'hôte fait le reste (et c'est lui qui l'active, cf. main.ts).
   */
  onSelectContents(id: number): void
  /** Solo (maintien sur la case de visibilité, façon Procreate). */
  onSolo(id: number): void
  /** Bascule l'Alpha Lock du calque. */
  onAlphaLock(id: number): void
  /** DRAWING ASSIST (8.5) — bascule le drapeau du calque. */
  onAssist(id: number): void
  /** ColorDrop T7 — fait de ce calque le CALQUE DE RÉFÉRENCE du pot de peinture
   * (un seul par document), ou le défait s'il l'était. */
  onEncrage(id: number): void
  /** Bascule le VERROU du calque (T15) : ni tracé, ni gomme, ni sélection. */
  onLayerLock(id: number): void
  /** RETIRE l'effet raster du calque (vague 9, T5) — la sortie de la pastille
   * « ≈ ». Un seul sens, comme le cadenas : la pastille n'existe que quand
   * l'effet est là, donc la cliquer ne peut vouloir dire que « enlève-le ».
   * Le poser, lui, se fait dans le menu Ajustements, avec son aperçu. */
  onFxClear(id: number): void
  /** Fond de canvas (3B.2) : choisir la couleur (ouvre le sélecteur). */
  onBackgroundPick(): void
  /** Fond de canvas : afficher/masquer (masqué = damier de transparence). */
  onBackgroundToggle(): void
  // ——— tranche 3C ———
  /** Bascule le masque d'écrêtage (écrête au calque du dessous). */
  onClip(id: number): void
  /** Remplit le calque de la couleur courante (Alpha Lock : recolore). */
  onFill(id: number): void
  /** Supprime plusieurs calques (Primary + Secondary) en UN pas d'undo. */
  onDeleteMany(ids: number[]): void
  /** Déplace un groupe de calques (Primary + Secondary) vers l'index de
   * pile donné (0 = fond), ordre relatif préservé. */
  onMoveGroup(ids: number[], toIndex: number): void
  /** Où `onMoveGroup` déposera VRAIMENT ce lot demandé à la place `toIndex`
   * (pile sans le lot) — fonction pure, lue pour ouvrir l'espace de dépôt là où
   * le lot atterrira (C1). */
  depotDuLot(ids: number[], toIndex: number): number
  // ——— tranche 3D : groupes (dossiers Procreate) ———
  /** Crée un groupe à partir des calques donnés (réordonnés contigus). */
  onGroupCreate(ids: number[]): void
  /** Dissout le groupe : les calques restent, les liens partent. */
  onGroupDissolve(gid: number): void
  /** APLATIT le groupe (A6, Calques T6) : ses calques fusionnés en un seul,
   * le dossier défait — UN pas d'annulation. */
  onGroupFlatten(gid: number): void
  /** Œil du groupe (pas d'undo — même décision que l'œil des calques). */
  onGroupToggleVisible(gid: number): void
  onGroupRename(gid: number, name: string): void
  onGroupCollapse(gid: number, collapsed: boolean): void
}

/** Les 25 modes, groupés façon Procreate : [mode, badge, libellé]. */
const BLEND_GROUPS: Array<[string, Array<[BlendKind, string, string]>]> = [
  ['', [['normal', 'N', 'Normal']]],
  [
    'Assombrir',
    [
      ['multiply', 'M', 'Multiplier'],
      ['darken', 'Ob', 'Obscurcir'],
      ['color-burn', 'D+', 'Densité couleur +'],
      ['linear-burn', 'L+', 'Densité linéaire +'],
      ['darker-color', 'Cs', 'Couleur plus sombre'],
    ],
  ],
  [
    'Éclaircir',
    [
      ['lighten', 'É', 'Éclaircir'],
      ['screen', 'S', 'Superposition'],
      ['color-dodge', 'D-', 'Densité couleur −'],
      ['add', 'A', 'Addition (lumière)'],
      ['lighter-color', 'Cc', 'Couleur plus claire'],
    ],
  ],
  [
    'Contraste',
    [
      ['overlay', 'I', 'Incrustation'],
      ['soft-light', 'Ld', 'Lumière douce'],
      ['hard-light', 'Lc', 'Lumière crue'],
      ['vivid-light', 'Lv', 'Lumière vive'],
      ['linear-light', 'Ll', 'Lumière linéaire'],
      ['pin-light', 'Lp', 'Lumière ponctuelle'],
      ['hard-mix', 'Mx', 'Mélange maximal'],
    ],
  ],
  [
    'Différence',
    [
      ['difference', 'Df', 'Différence'],
      ['exclusion', 'X', 'Exclusion'],
      ['subtract', 'Sb', 'Soustraction'],
      ['divide', 'Dv', 'Division'],
    ],
  ],
  [
    'Couleur',
    [
      ['hue', 'T', 'Teinte'],
      ['saturation', 'St', 'Saturation'],
      ['color', 'C', 'Couleur'],
      ['luminosity', 'Lu', 'Luminosité'],
    ],
  ],
]
const BLENDS: Array<[BlendKind, string, string]> = BLEND_GROUPS.flatMap(([, modes]) => modes)

/** Le libellé d'un mode TEL QUE le panneau l'affiche (« Multiplier »…), pour
 * les messages qui le nomment ailleurs — une seconde table de noms divergerait
 * au premier renommage. */
export function libelleBlend(b: BlendKind): string {
  return BLENDS.find(([v]) => v === b)?.[2] ?? b
}

const THUMB_W = VIGNETTE_W
const THUMB_H = VIGNETTE_H
/** Vignette d'ENTÊTE DE GROUPE : 68 × 28 affichée (A6), bitmap au 2×. Seule la
 * toile qui la reçoit change — l'extraction de `updateGroupThumbs` reste
 * plafonnée en largeur à `VIGNETTE_W`, la même que la toile. */
const THUMB_GROUPE_H = 56

/** Glyphes au trait 1,5 (bloc 7, Calques T1) : cadenas, dossier et chevron
 * remplacent les emoji, étrangers au langage au trait des panneaux. Tracés à
 * l'échelle 1 (une unité = un px) pour que le trait fasse 1,5 px à l'écran, et
 * en `currentColor` : ils prennent la couleur de leur rangée, active comprise. */
const SVG_CADENAS =
  '<svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.75" y="6.25" width="8.5" height="6" rx="1.25"/><path d="M4.75 6.25V4.5a2.25 2.25 0 0 1 4.5 0v1.75"/></svg>'
const SVG_DOSSIER =
  '<svg viewBox="0 0 22 22" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4l2 2h7A1.5 1.5 0 0 1 19 8.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 3 16.5Z"/></svg>'
const SVG_CHEVRON =
  '<svg viewBox="0 0 10 10" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4 5 6.5 7.5 4"/></svg>'
/** Le même chevron à 16 (entête de groupe, A6) : ⌄ déplié, tourné en › replié
 * par le CSS (`.pli.replie`). */
const SVG_CHEVRON_16 =
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 6.5 8 10l3.5-3.5"/></svg>'
/** Les icônes du menu de LOT (A1, Calques T6) : 16, au trait 1,5, en
 * `currentColor` (le rouge de « Supprimer » compris). */
const svg16 = (corps: string): string =>
  `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corps}</svg>`
/** La COCHE des bascules du menu d'options (A4, Calques T2) : 14, au trait,
 * à droite de la ligne — elle remplace le « ✓ (désactiver) » écrit dans le
 * libellé. Sa couleur (`--accent`) et sa visibilité sont à la feuille. */
const SVG_COCHE =
  '<svg class="coche" viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.75 7.5 5.75 10.5 11.25 3.75"/></svg>'

export function installLayerPanel(
  stack: LayerStack,
  hooks: LayerPanelHooks,
): {
  refresh(): void
  drawThumb(layerId: number, source: CanvasImageSource): void
  drawGroupThumb(gid: number, source: CanvasImageSource): void
  /** LAYER SELECT (A7, T11a) : ouvre au point (px CSS de viewport) la liste des
   * calques `ids` (du dessus vers le dessous) — l'hôte les a lus sous le clic. */
  layerSelect(x: number, y: number, ids: number[]): void
  /** Le posé EN COURS a refermé Layer Select : la toile ne dessine pas dessous. */
  fermeAuPose(): boolean
} {
  const host = document.getElementById('calques') as HTMLDivElement
  const blendPop = document.getElementById('blend-pop') as HTMLDivElement
  const menu = document.getElementById('calque-menu') as HTMLDivElement

  /** Cache des vignettes (survit aux refresh du DOM). */
  const thumbCache = new Map<number, HTMLCanvasElement>()
  const rowCanvases = new Map<number, HTMLCanvasElement>()
  /** Idem pour les vignettes de GROUPES REPLIÉS (composite des membres),
   * clefées par id de GROUPE — distinctes des vignettes de calque. */
  const groupThumbCache = new Map<number, HTMLCanvasElement>()
  const groupCanvases = new Map<number, HTMLCanvasElement>()
  /** La LETTRE de mode de chaque rangée, que la pointe de Fusion vise (bloc 7,
   * T2). `onActivate` peut reconstruire les rangées avant l'ouverture : la
   * lettre se relit par id, jamais sur le bouton détaché du tap précédent. */
  const blendAnchors = new Map<number, HTMLButtonElement>()

  /** Sélection SECONDAIRE (modèle Procreate Primary/Secondary) : ⌘clic
   * ajoute/retire un calque. L'état vit dans la PILE (`stack.secondary`),
   * pas ici : l'outil de sélection au lasso doit le lire lui aussi, pour
   * que la transformation s'applique à tous les calques choisis. */
  const secondary = stack.secondary
  const groupIds = (): number[] => [...new Set([stack.activeId, ...secondary])]
  const inGroup = (id: number): boolean =>
    secondary.size > 0 && (secondary.has(id) || id === stack.activeId)

  const header = document.createElement('div')
  header.className = 'entete'
  const title = document.createElement('span')
  title.textContent = 'Calques'
  /**
   * LE CHEVRON DU TITRE (bloc 7, Calques T1) — la pastille ronde de Procreate.
   * Grise sans calque secondaire ; bleue et CHIFFRÉE dès la sélection multiple.
   * Depuis la T6, elle OUVRE LE MENU DE LOT (A1, le menu « Layers » de
   * Procreate), toujours : il agit sur la sélection — le calque actif seul, ou
   * l'actif et ses secondaires. La sortie de la sélection multiple y devient
   * « Tout désélectionner » (le clic qui désélectionnait, en T1), et la pilule
   * « Grouper » y entre : aucun indicateur ni aucune sortie ne se perd (règle UX
   * de Reda). Un clic sur le chevron du menu ouvert le referme seulement.
   */
  const lotBtn = document.createElement('button')
  lotBtn.className = 'lot'
  lotBtn.setAttribute('aria-haspopup', 'menu')
  lotBtn.setAttribute('aria-expanded', 'false')
  lotBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    if (lotAuPose) return // ouvert au posé : la capture du document l'a refermé
    // Atteint au Tab puis Entrée (le tap rejoué de main.ts) : focus au menu (T10).
    // Le seul posé non `isTrusted` est le tap rejoué par Entrée/Espace (main.ts) :
    // un chevron atteint au Tab puis CLIQUÉ reste un geste souris.
    const auClavier = !e.isTrusted
    openLotMenu()
    if (auClavier) focaliserMenu(lotMenu, lotBtn)
  })
  // indicateur Solo : visible dès qu'un Solo est actif, cliquer = sortir
  const soloChip = document.createElement('button')
  soloChip.className = 'solo-chip'
  soloChip.textContent = 'Solo — sortir'
  soloChip.title = 'Un calque est affiché seul (Solo). Cliquer pour tout réafficher.'
  soloChip.style.display = 'none'
  soloChip.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    if (stack.soloId !== null) hooks.onSolo(stack.soloId)
  })
  const addBtn = document.createElement('button')
  addBtn.className = 'ajout'
  addBtn.textContent = '＋'
  addBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    hooks.onAdd()
  })
  header.append(title, lotBtn, soloChip, addBtn)

  const rows = document.createElement('div')
  rows.className = 'rangées'
  /**
   * ——— LE CLAVIER DE LA LISTE (A8, Calques T10) ———
   * La liste est UNE `listbox` focalisable, et le calque actif son option
   * courante (`aria-activedescendant`) : le focus reste sur la liste, que
   * `refresh` ne reconstruit jamais — seules ses rangées sont refaites. Un focus
   * posé sur la rangée elle-même mourrait à chaque activation.
   * ↑/↓ = calque actif (Début/Fin : le haut, le bas), ⌥↑/⌥↓ = le déplacer,
   * Espace = sa visibilité, Entrée = son menu d'options, F2 = le renommer.
   *
   * SEULEMENT SI LA LISTE A ÉTÉ ATTEINTE AU CLAVIER, comme le disque des
   * Couleurs (T3) : un clic dans sa marge la focalise, et le focus y reste — les
   * flèches auraient changé de calque au lieu de pousser la sélection. La
   * modalité se relève au `focus` (`:focus-visible`), un posé dans la liste la
   * rend à la souris. Elle ne compte pas comme une saisie
   * (`data-touches-propres`, champs.ts) : elle arrête elle-même ses seules
   * touches, les lettres d'outil, ⌘Z et Échap restent à l'application.
   */
  rows.setAttribute('role', 'listbox')
  rows.setAttribute('aria-label', 'Calques')
  rows.setAttribute('aria-multiselectable', 'true')
  rows.setAttribute('data-touches-propres', '')
  rows.tabIndex = 0
  let listeAuClavier = false
  /** La modalité, et l'anneau qui la montre (la classe, pas `:focus-visible` :
   * après un clic dans la liste focalisée au clavier, l'anneau doit s'éteindre
   * avec la modalité, alors que `:focus-visible` resterait vrai). */
  const marquerClavier = (oui: boolean): void => {
    listeAuClavier = oui
    rows.classList.toggle('clavier', oui)
  }
  rows.addEventListener('focus', () => marquerClavier(rows.matches(':focus-visible')))
  rows.addEventListener('blur', () => marquerClavier(false))
  // TOUT posé rend la liste à la souris — dans la liste comme sur la toile : le
  // focus, lui, y reste (la toile ne le prend pas), et après un trait les
  // flèches doivent pousser la sélection, pas changer de calque. En CAPTURE sur
  // la fenêtre (les rangées arrêtent la propagation) ; une lecture de booléen
  // par posé, aucune écriture hors de la liste au clavier.
  // Un posé RÉEL oublie aussi le retour de focus d'un menu ouvert au clavier :
  // un clic souris sur une de ses entrées ne doit pas rendre la liste AU
  // CLAVIER (Espace y masquerait le calque au lieu de panner — garde T10). Le
  // tap REJOUÉ par Entrée (main.ts, `boutonAuClavier`) n'est pas `isTrusted` :
  // lui rend la liste.
  // Une CASE atteinte au clavier (`caseClavier`) perd aussi le focus à tout posé
  // réel, comme un bouton (champs.ts, `suivreLeFocus`) : sinon, après un trait,
  // Espace la cocherait au lieu de panner (garde T10, 2e passe).
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.isTrusted) {
        retourFocus = null
        if (caseClavier !== null) {
          const c = caseClavier
          caseClavier = null
          c.blur()
        }
      }
      if (listeAuClavier) marquerClavier(false)
    },
    true,
  )
  /**
   * LE RETOUR DU FOCUS d'un menu ouvert AU CLAVIER : à sa fermeture par une
   * touche (Échap, Entrée sur une entrée), le focus revient d'où il était parti
   * — sinon il tombe sur le `body` avec le menu masqué, et la touche suivante
   * ne sait plus où elle est. Un clic AILLEURS ne le rend pas (il oublie
   * `retourFocus`) : on retourne dessiner, pas dans la liste.
   */
  let retourFocus: HTMLElement | null = null
  /** La case (œil d'un calque, du fond) atteinte AU CLAVIER, ou `null` : la
   * seule à qui Espace appartient. Lâchée à tout posé réel, au blur. */
  let caseClavier: HTMLInputElement | null = null
  const rendreFocus = (m: HTMLElement): void => {
    // Appelé AVANT de masquer : un menu déjà fermé n'a rien à rendre (et ne doit
    // pas oublier le retour d'un autre, encore ouvert).
    if (m.style.display !== 'block') return
    const r = retourFocus
    retourFocus = null // le menu se ferme : son retour meurt avec lui
    if (r === null || !(document.activeElement instanceof Node) || !m.contains(document.activeElement)) return
    if (!r.isConnected) return
    r.focus({ preventScroll: true })
    // Panneau replié sous le menu (touche L) : le focus n'a pas pris.
    if (r === rows && document.activeElement === rows) marquerClavier(true)
  }
  /**
   * ESPACE COCHE UNE CASE ATTEINTE AU CLAVIER (T10). Une case n'est pas une
   * saisie : Espace y descendait jusqu'au pan de nav.ts, dont le
   * `preventDefault` empêchait la case de se cocher. Elle le garde donc — mais
   * seulement si elle a été atteinte au clavier (modalité relevée au `focus`,
   * comme la liste) : une case cliquée garde le focus, et Espace y reste le pan.
   */
  const espaceAuClavier = (c: HTMLInputElement): void => {
    c.addEventListener('focus', () => {
      if (c.matches(':focus-visible')) caseClavier = c
    })
    c.addEventListener('blur', () => {
      if (caseClavier === c) caseClavier = null
    })
    c.addEventListener('keydown', (e) => {
      if (caseClavier === c && e.key === ' ' && !e.metaKey && !e.ctrlKey && !e.altKey) e.stopPropagation()
    })
  }
  /** Ouvert au clavier : le focus sur sa première entrée possible. */
  const focaliserMenu = (m: HTMLElement, retour: HTMLElement): void => {
    retourFocus = retour
    m.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
  }
  /** ↑/↓ (Début/Fin) parcourent les entrées POSSIBLES d'un menu, en boucle. */
  const naviguerMenu = (m: HTMLElement): void => {
    m.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        // Rien à faire, mais pas derrière le menu : ni nudge, ni pellicule.
        e.preventDefault()
        e.stopPropagation()
        return
      }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return
      e.preventDefault()
      e.stopPropagation()
      const bs = [...m.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
      if (bs.length === 0) return
      const i = document.activeElement instanceof HTMLButtonElement ? bs.indexOf(document.activeElement) : -1
      const k =
        e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : e.key === 'ArrowDown' ? (i + 1) % bs.length : (i - 1 + bs.length) % bs.length
      bs[k]?.focus({ preventScroll: true })
    })
  }
  /**
   * LE PIED ÉPINGLÉ (vague 10, T9, déplacement B). La rangée « Fond de canvas »
   * quitte la LISTE pour un conteneur frère : sur une colonne pleine hauteur,
   * elle défilait hors de vue dès qu'il y avait plus de calques que d'écran,
   * alors que c'est justement la rangée qu'on doit toujours pouvoir atteindre
   * (elle porte la couleur du papier). Chez Procreate elle est épinglée en bas.
   *
   * Un conteneur de plus, et RIEN d'autre : la rangée est construite par le même
   * `makeBackgroundRow`, elle porte les mêmes classes et les mêmes écouteurs.
   * C'est la promesse du déplacement — un changement de conteneur, pas de
   * contenu — et c'est ce qui permet au glisser-déposer de ne pas la voir : il
   * travaille sur `rows`, qui ne la contient plus.
   */
  const pied = document.createElement('div')
  pied.className = 'pied'
  host.append(header, rows, pied)

  /**
   * ——— LE BLOC DE FUSION, DÉPLIÉ DANS LA LISTE (A5, Calques T5) ———
   * Taper la lettre d'un calque déplie, JUSTE AU-DESSUS de sa rangée, un bloc :
   * l'opacité en tête (0-100 %, « Max » à 100), puis la liste des modes (nom à
   * gauche, lettre à droite, le courant en aplat bleu, sans titre de famille,
   * `Normal` rangé ENTRE Assombrir et Éclaircir comme chez Procreate). Il était
   * un popover détaché du panneau : le lien entre la rangée et son réglage se
   * perdait. Survoler un mode l'APERÇOIT sur la toile ; quitter la liste sans
   * clic rend le mode d'origine ; un clic l'engage, UN pas d'historique.
   * Re-taper la lettre, Échap, un clic sur une autre rangée : il se replie.
   *
   * LE MÊME ÉLÉMENT `#blend-pop`, rangé ailleurs : ouvert, il vit dans `rows`
   * avant la rangée réglée ; replié, il retourne dormir dans le `body` (la
   * reconstruction des rangées vide `rows`, et les bancs le lisent par son id).
   */
  let blendFor = -1
  // « Opacité ──●── 72 % » (T3a pour la valeur) : le libellé, la piste, puis
  // la valeur à droite — « Max » à 100 %, comme Procreate.
  const opLabel = document.createElement('div')
  opLabel.className = 'libelle'
  const opNom = document.createElement('span')
  opNom.className = 'ui-libelle'
  opNom.textContent = 'Opacité'
  const opVal = document.createElement('span')
  opVal.className = 'ui-valeur'
  const opSlider = document.createElement('input')
  opSlider.type = 'range'
  opSlider.min = '0'
  opSlider.max = '1'
  opSlider.step = '0.01'
  opSlider.title = 'Opacité du calque'
  opLabel.append(opNom, opSlider, opVal)
  const texteOpacite = (v: number): string => (v >= 1 ? 'Max' : `${Math.round(v * 100)} %`)
  /** La valeur, à droite, et la piste remplie jusqu'au bouton (`--v`, feuille). */
  const poserOpacite = (v: number): void => {
    poserValeur(opVal, texteOpacite(v))
    opSlider.style.setProperty('--v', `${Math.round(v * 100)}%`)
  }
  // A86 : le départ d'un réglage se lit au MODÈLE au premier `input` du geste,
  // AVANT que `onOpacityLive` ne l'écrive — pas au `pointerdown`, que le
  // clavier ne produit pas (chaque flèche = `input` + `change` : la 2ᵉ partait
  // d'une valeur périmée et ⌘Z sautait un cran). Désarmé à chaque `change`,
  // à chaque appui (un glissé revenu à son départ n'émet pas de `change`) et
  // à l'ouverture du bloc. Un glissé = UN pas d'historique.
  let opFrom: number | null = null
  opSlider.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    opFrom = null
  })
  opSlider.addEventListener('input', () => {
    const v = Number(opSlider.value)
    if (opFrom === null) opFrom = stack.layers().find((l) => l.id === blendFor)?.opacity ?? v
    poserOpacite(v)
    hooks.onOpacityLive(blendFor, v)
  })
  opSlider.addEventListener('change', () => {
    const v = Number(opSlider.value)
    const from = opFrom ?? v
    opFrom = null
    if (v !== from) hooks.onOpacityCommit(blendFor, from, v)
    // 0 % se DIT sur la rangée (mot « Opacité 0 % ») : il faut la refaire quand
    // le glissé franchit 0, dans un sens ou dans l'autre. Au relâché, jamais
    // pendant : refaire la liste sous un curseur tenu romprait le glissé.
    if ((v === 0) !== (from === 0)) refresh()
  })
  const modeBtns: Array<[BlendKind, HTMLButtonElement]> = []
  blendPop.append(opLabel)
  const modeList = document.createElement('div')
  modeList.className = 'modes panneau-corps'
  /** L'ordre de Procreate : Assombrir, puis Normal, puis le reste. */
  const ORDRE_BLOC: Array<[BlendKind, string, string]> = [
    ...BLEND_GROUPS[1]![1],
    ...BLEND_GROUPS[0]![1],
    ...BLEND_GROUPS.slice(2).flatMap(([, modes]) => modes),
  ]
  /**
   * L'APERÇU AU SURVOL. `apercuOrigine` = le mode du calque à l'entrée dans la
   * liste ; tant qu'il n'est pas nul, le moteur montre un mode que le document
   * n'a pas engagé (`setBlendApercu` : ni `onChange`, ni historique, ni disque).
   * Il retombe — mode d'origine rendu — à la sortie de la liste, au repli du
   * bloc, à toute touche (⌘Z ne doit pas défaire sous un aperçu) ; un clic
   * l'engage. Mesuré à 30 calques : un aperçu coûte ce que coûte un clic, sans
   * reconstruire le panneau (la lecture du banc est dans le rapport T5).
   * `apercuArme` : le bloc s'ouvre SOUS le pointeur immobile qui a tapé la
   * lettre, et Chrome rejoue un survol après la mise en page — le mode posé là
   * se prévisualisait sans geste. Faux à chaque ouverture ; vrai au premier
   * déplacement RÉEL dans la liste (`movementX/Y`, ou une position qui change :
   * le stylet sous Safari peut rendre un `movement` nul), jamais au survol
   * rejoué, qui ne bouge pas.
   */
  let apercuOrigine: BlendKind | null = null
  let apercuArme = false
  let armeX = NaN
  let armeY = NaN
  const finApercu = (): void => {
    if (apercuOrigine === null) return
    const o = apercuOrigine
    apercuOrigine = null
    hooks.onBlendLive(blendFor, o)
    refreshBlendPop()
  }
  for (const [value, lettre, label] of ORDRE_BLOC) {
    const b = document.createElement('button')
    b.className = 'mode'
    const nom = document.createElement('span')
    nom.className = 'nom-mode'
    nom.textContent = label
    // La lettre de la rangée tient lieu de glyphe (spec A5) : elle relie la
    // pastille de la rangée à son mode.
    const glyphe = document.createElement('span')
    glyphe.className = 'glyphe'
    glyphe.textContent = lettre
    glyphe.setAttribute('aria-hidden', 'true')
    b.append(nom, glyphe)
    b.title = `${label} — survoler pour l’aperçu, cliquer pour l’appliquer`
    const survoler = (): void => {
      const rec = stack.layers().find((l) => l.id === blendFor)
      if (!rec) return
      if (apercuOrigine === null) apercuOrigine = rec.blend
      if (rec.blend !== value) hooks.onBlendLive(blendFor, value)
    }
    b.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return // pas de survol au doigt : le tap décide
      if (apercuArme) survoler()
    })
    b.addEventListener('pointermove', (e) => {
      if (apercuArme || e.pointerType === 'touch') return
      if (e.movementX === 0 && e.movementY === 0) {
        if (Number.isNaN(armeX) || (e.clientX === armeX && e.clientY === armeY)) {
          armeX = e.clientX
          armeY = e.clientY
          return
        }
      }
      apercuArme = true
      survoler()
    })
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      const rec = stack.layers().find((l) => l.id === blendFor)
      if (!rec) return
      const origine = apercuOrigine ?? rec.blend
      apercuOrigine = null
      // L'aperçu a déjà posé `value` dans le moteur ; l'engager, c'est le
      // rendre au document avec son pas d'historique, depuis l'ORIGINE.
      if (origine !== value) hooks.onBlend(blendFor, origine, value)
      else hooks.onBlendLive(blendFor, origine)
      refreshBlendPop()
    })
    modeList.appendChild(b)
    modeBtns.push([value, b])
  }
  // Le premier mode AVANCÉ de la session payait son établissement (~70 ms) au
  // survol : il se paie à l'ENTRÉE dans la liste, pointeur dans le panneau, qui
  // ne peut pas tracer — jamais à l'ouverture, dont l'idle peut tomber sur un
  // trait. Pas au doigt : le tap engage, l'accroc reste au clic. Une fois par
  // session (`prechaufferAvance` ne refait rien) ; refusé sous un geste (main.ts).
  modeList.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch') hooks.onBlendPrechauffe()
  })
  modeList.addEventListener('pointerleave', finApercu)
  blendPop.appendChild(modeList)
  blendPop.addEventListener('pointerdown', (e) => e.stopPropagation())

  /** Le bloc replié : il retourne dormir dans le `body`, l'aperçu retombe. */
  const replierBlend = (): void => {
    finApercu()
    blendPop.style.display = 'none'
    if (blendPop.parentElement !== document.body) document.body.appendChild(blendPop)
  }
  /** Le bloc posé AVANT la rangée de son calque (refaite à chaque `refresh`). */
  const poserBlend = (): boolean => {
    const row = rowAnchors.get(blendFor)
    if (!row) return false
    if (blendPop.nextElementSibling !== row) rows.insertBefore(blendPop, row)
    return true
  }
  /** Montre le bloc ET sa rangée dans la liste qui défile (le bloc d'abord).
   * En px du CONTENU de la liste, l'unité de `scrollTop` : mesurés par leurs
   * rects, pas par `offsetTop` — la liste n'est pas positionnée, ses enfants
   * comptent depuis `#calques` (58 px plus haut). */
  const montrerBlend = (): void => {
    const row = rowAnchors.get(blendFor)
    if (!row) return
    const zero = rows.getBoundingClientRect().top - rows.scrollTop
    const haut = blendPop.getBoundingClientRect().top - zero
    const bas = row.getBoundingClientRect().bottom - zero
    if (bas - rows.scrollTop > rows.clientHeight) rows.scrollTop = bas - rows.clientHeight
    if (haut < rows.scrollTop) rows.scrollTop = haut
  }
  // La liste défile : les menus d'options suivent la RANGÉE qu'ils visent
  // (un rAF par lot).
  rows.addEventListener(
    'scroll',
    () => {
      placementMenu.demander()
      placementGroupMenu.demander()
    },
    { passive: true },
  )
  /**
   * LE MENU D'OPTIONS SORT DU PANNEAU À LA HAUTEUR DE SA RANGÉE (A4, Calques
   * T2). Il se posait AU CURSEUR, sans lien avec le calque qu'il règle ;
   * Procreate le colle au bord du panneau, centré sur la rangée, et le pointe.
   * Même côté que Fusion (le côté libre : à droite chez un gaucher), à 8 px du
   * bord, jamais au-dessus du haut du panneau, borné à la fenêtre. La rangée se
   * relit PAR ID (`rowAnchors`) : `refresh` la refait sous un menu ouvert.
   */
  const rowAnchors = new Map<number, HTMLElement>()
  let menuFor = -1
  const groupAnchors = new Map<number, HTMLElement>()
  const coteMenus = (): Cote => (document.documentElement.dataset.main === 'gauche' ? 'droite' : 'gauche')
  const placementMenu = placerPanneau(menu, {
    ancre: () => rowAnchors.get(menuFor) ?? null,
    appui: () => host,
    cote: coteMenus,
    align: 'ancre',
    pointe: true,
    ouvert: () => menu.style.display === 'block',
  })

  function refreshBlendPop(): void {
    const rec = stack.layers().find((l) => l.id === blendFor)
    if (!rec) return
    opSlider.value = String(rec.opacity)
    poserOpacite(rec.opacity)
    for (const [value, b] of modeBtns) b.classList.toggle('actif', rec.blend === value)
  }

  function openBlendPop(id: number): void {
    // re-cliquer la même lettre = REPLIER (aller-retour simple)
    if (blendPop.style.display === 'flex' && blendFor === id) {
      replierBlend()
      return
    }
    finApercu()
    apercuArme = false
    armeX = NaN
    armeY = NaN
    blendFor = id
    opFrom = null // un geste interrompu ne prête pas son départ au calque suivant
    if (!poserBlend()) return
    blendPop.style.display = 'flex'
    refreshBlendPop()
    // Ouvert CENTRÉ sur le mode courant (spec A5), puis bloc et rangée montrés.
    const actif = modeBtns.find(([, b]) => b.classList.contains('actif'))?.[1]
    if (actif) modeList.scrollTop = actif.offsetTop - modeList.offsetTop - (modeList.clientHeight - actif.offsetHeight) / 2
    montrerBlend()
  }

  /**
   * LE CLIC SUR LE NOM DE L'ACTIVE ATTEND LA FIN D'UN DOUBLE-CLIC (Calques T2).
   * Le double-clic sur le nom RENOMME : ouvert au premier clic, le menu se
   * montrait entre les deux, puis se refermait (mesuré : 3 à 6 frames rendues
   * pour des clics à 120-200 ms). Sur le nom seulement, l'ouverture attend donc
   * le délai d'un double-clic ; ailleurs sur la rangée, rien ne se renomme et
   * le menu s'ouvre au relâché. ÉTAT TRANSITOIRE (leçon n°49) : le minuteur
   * meurt à tout posé (capture du `document`, le second clic compris), à
   * Échap, à `closeFloats` (repli du panneau), au renommage, et il relit à son
   * échéance que le calque est encore l'actif et le panneau ouvert.
   */
  const DELAI_DOUBLE_CLIC_MS = 250
  let menuDiffere: ReturnType<typeof setTimeout> | null = null
  const annulerMenuDiffere = (): void => {
    if (menuDiffere === null) return
    clearTimeout(menuDiffere)
    menuDiffere = null
  }
  /**
   * LA RANGÉE OUVERTE PAR UN BALAYAGE ← (A7, Calques T7) : décalée de 240 px,
   * elle découvre ses trois cases. Une seule à la fois. ÉTAT TRANSITOIRE (leçon
   * n°49) — remis à nul par TOUTES les sorties : un posé ailleurs (dans ou hors
   * du panneau, capture du `document`), un posé sur elle-même hors de ses cases
   * (qui ne fait QUE la refermer, `fermeeAuPose`), un balayage → sur elle
   * (trackpad), une case (qui referme puis agit), Échap et le repli du panneau
   * (`closeFloats`), et toute reconstruction de la liste (`refresh` : la rangée
   * refaite naît fermée). Fermer ne fait rien d'autre.
   */
  let ouverte: HTMLElement | null = null
  /** Le posé courant a refermé la rangée ouverte EN ELLE : sa rangée ne fait
   * rien d'autre de ce geste — ni elle, ni sa case œil, sa lettre de fusion ou
   * ses mots d'état, qui arrêtent la propagation et le relisent eux-mêmes.
   * Remis à nul à CHAQUE posé (capture du document), avant tout écouteur. */
  let fermeeAuPose: HTMLElement | null = null
  /** Panneau replié (`display: none`) : aucune transition n'y joue, donc aucune
   * fin de transition n'ôterait les cases — elles partent tout de suite. Sinon
   * elles resteraient atteignables au clavier, derrière le bord de leur rangée. */
  const casesSansRetour = (row: HTMLElement): void => {
    if (!host.classList.contains('ouvert')) row.querySelector(':scope > .balayage')?.remove()
  }
  const fermerOuverte = (): void => {
    if (ouverte === null) return
    // Le retour joue par la feuille ; les cases partent à sa fin (`makeRow`).
    ouverte.classList.remove('ouverte')
    casesSansRetour(ouverte)
    ouverte = null
  }
  const closeFloats = (): void => {
    fermerOuverte()
    annulerMenuDiffere()
    replierBlend()
    rendreFocus(menu)
    menu.style.display = 'none'
    placementMenu.liberer()
    const gm = document.getElementById('groupe-menu')
    if (gm) {
      rendreFocus(gm)
      gm.style.display = 'none'
      placementGroupMenu.liberer()
    }
    if (document.getElementById('lot-menu')) fermerLotMenu()
    fermerLayerSelect()
    annulerPincement()
  }
  // Échap ferme toujours ce qui flotte
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeFloats()
  })
  // replier le panneau Calques (touche L, bouton) referme AUSSI ses
  // satellites — jamais de modal de fusion orphelin (retour Reda)
  new MutationObserver(() => {
    if (!host.classList.contains('ouvert')) {
      closeFloats()
      // Une rangée en plein retour élastique (T7) n'en verra pas la fin.
      for (const c of rows.querySelectorAll('.balayage')) c.remove()
    }
  }).observe(host, { attributes: true, attributeFilter: ['class'] })

  /**
   * ——— LE MENU D'OPTIONS DU CALQUE (A4, Calques T2) ———
   * Ouvert par un clic sur la rangée DÉJÀ active (le geste Procreate), ou par le
   * clic droit (alias). Le contenu d'Encre dans l'ordre de Procreate, du moins
   * au plus destructif ; les entrées Procreate sans moteur ici (Copier, Masque,
   * Inverser, Référence) n'y sont PAS — un bouton qui ne fait rien est un refus
   * muet (leçon n°64). Une entrée impossible reste visible, grisée, et son
   * infobulle dit pourquoi. Les bascules portent une COCHE à droite, relue sur
   * le DOCUMENT à chaque ouverture et à chaque `refresh` (leçon n°48) : jamais
   * plus « ✓ (désactiver) » dans le libellé.
   */
  /** Déclencheurs de renommage inline par calque (posés par makeRow). */
  const renamers = new Map<number, () => void>()
  menu.setAttribute('role', 'menu')
  menu.setAttribute('aria-label', 'Options du calque')
  // La coquille ne défile jamais (sa pointe vit hors de sa boîte) : le corps,
  // si la fenêtre manque.
  const menuCorps = document.createElement('div')
  menuCorps.className = 'panneau-corps'
  menu.appendChild(menuCorps)
  const fermerMenu = (): void => {
    rendreFocus(menu)
    menu.style.display = 'none'
    placementMenu.liberer()
  }
  const menuItem = (label: string, fn: (id: number) => void, bascule = false): HTMLButtonElement => {
    const b = document.createElement('button')
    b.setAttribute('role', bascule ? 'menuitemcheckbox' : 'menuitem')
    const lib = document.createElement('span')
    lib.className = 'lib'
    lib.textContent = label
    b.append(lib)
    if (bascule) b.insertAdjacentHTML('beforeend', SVG_COCHE)
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      if (b.disabled) return // grisée : son infobulle a dit pourquoi
      fermerMenu()
      fn(menuFor)
    })
    menuCorps.appendChild(b)
    return b
  }
  const filet = (parent: HTMLElement): void => {
    const f = document.createElement('div')
    f.className = 'filet'
    f.setAttribute('role', 'separator')
    parent.appendChild(f)
  }
  /** Possible : l'infobulle dit ce que fait l'entrée ; sinon, pourquoi pas. */
  const possible = (b: HTMLButtonElement, oui: boolean, titre: string, refus: string): void => {
    b.disabled = !oui
    b.title = oui ? titre : refus
  }
  const cocher = (b: HTMLButtonElement, oui: boolean): void => b.setAttribute('aria-checked', String(oui))
  /*
   * VERROUILLER, DUPLIQUER, SUPPRIMER : les trois entrées que les cases du
   * balayage ← (T7) reprennent. Une SEULE écriture de chacune — action, refus,
   * infobulles — lue par le menu et par les cases : deux copies auraient dérivé
   * au premier correctif.
   */
  const TITRE_VERROU = 'Ni tracé, ni gomme, ni sélection sur ce calque'
  const supprimerCalque = (id: number): void => {
    // clic droit sur un calque de la sélection multiple : tout supprimer
    // en UN pas d'undo ; sinon, suppression simple
    if (inGroup(id)) {
      const ids = groupIds()
      secondary.clear()
      hooks.onDeleteMany(ids)
    } else hooks.onDelete(id)
  }
  const poserDupliquer = (b: HTMLButtonElement): void =>
    possible(b, stack.count() < MAX_LAYERS, 'Duplique ce calque juste au-dessus', `Plafond de ${MAX_LAYERS} calques atteint`)
  const poserSupprimer = (b: HTMLButtonElement, id: number): void =>
    possible(
      b,
      stack.count() > 1,
      inGroup(id) ? 'Supprime tous les calques sélectionnés (un seul pas d’annulation)' : 'Supprime ce calque',
      'Un document garde toujours au moins un calque',
    )
  menuItem('Renommer', (id) => renamers.get(id)?.())
  // Jamais grisé sur un calque verrouillé — un bouton éteint sans un mot est un
  // refus muet (leçon n°64) ; il reste cliquable et l'hôte DIT pourquoi.
  const selBtn = menuItem('Sélectionner', (id) => hooks.onSelectContents(id))
  selBtn.title = 'Sélectionne tous les traits de ce calque, bandes de gomme comprises — le calque devient actif'
  const fillBtn = menuItem('Remplir le calque', (id) => hooks.onFill(id))
  menuItem('Vider', (id) => hooks.onClear(id)).title = 'Retire tous les traits du calque (⌘Z les rend)'
  filet(menuCorps)
  const lockBtn = menuItem('Verrou alpha', (id) => hooks.onAlphaLock(id), true)
  lockBtn.title = 'Ne peindre que sur l’encre déjà posée du calque'
  const clipBtn = menuItem('Masque d’écrêtage', (id) => hooks.onClip(id), true)
  // DRAWING ASSIST (8.5) : nouveau dans ce menu, le même hook que le mot
  // « Assisté » du sous-libellé (l'hôte refuse en le disant s'il n'y a aucun
  // guide à suivre).
  const assistBtn = menuItem('Dessin assisté', (id) => hooks.onAssist(id), true)
  assistBtn.title = 'Les tracés de ce calque se calent sur le guide de dessin'
  // CALQUE DE RÉFÉRENCE (ColorDrop T7, « Reference » de Procreate) : le pot de
  // peinture lit les lignes de CE calque et remplit le calque actif.
  const encrageBtn = menuItem('Calque de référence', (id) => hooks.onEncrage(id), true)
  encrageBtn.title = 'Le pot de peinture lit les lignes de ce calque et remplit le calque actif (un seul par document)'
  filet(menuCorps)
  const mergeBtn = menuItem('Fusionner vers le bas', (id) => hooks.onMergeDown(id))
  // Combine Down de Procreate : réunit ce calque et celui du dessous dans
  // un GROUPE (rien n'est fusionné — l'alternative sans perte)
  const combineBtn = menuItem('Combiner vers le bas', (id) => {
    const below = stack.layers()[stack.orderIndex(id) - 1]
    if (below) hooks.onGroupCreate([below.id, id])
  })
  filet(menuCorps)
  const soloBtn = menuItem('Solo', (id) => hooks.onSolo(id), true)
  soloBtn.title = 'N’afficher que ce calque (re-cliquer pour tout réafficher)'
  // Verrou de calque (T15) : loin de l'Alpha Lock, dont il ne faut surtout pas
  // qu'il se confonde — l'un dit OÙ l'encre se dépose, l'autre dit SI le calque
  // accepte quoi que ce soit.
  const verrouBtn = menuItem('Verrouiller', (id) => hooks.onLayerLock(id), true)
  verrouBtn.title = TITRE_VERROU
  const dupBtn = menuItem('Dupliquer', (id) => hooks.onDuplicate(id))
  const delBtn = menuItem('Supprimer', supprimerCalque)
  delBtn.classList.add('danger')
  menu.addEventListener('pointerdown', (e) => e.stopPropagation())
  naviguerMenu(menu)

  /** L'état du menu, relu au document : coches, entrées possibles, libellés. Le
   * calque visé a disparu sous le menu (⌘Z de sa création) : le menu se ferme. */
  function refreshMenu(): void {
    const rec = stack.layers().find((l) => l.id === menuFor)
    if (!rec) {
      fermerMenu()
      return
    }
    const bas = stack.orderIndex(rec.id) === 0 // rangée du bas : rien dessous
    const multi = inGroup(rec.id)
    cocher(lockBtn, rec.alphaLock === true)
    cocher(clipBtn, rec.clip === true)
    cocher(assistBtn, rec.assisted === true)
    cocher(encrageBtn, rec.encrage === true)
    cocher(soloBtn, stack.soloId === rec.id)
    cocher(verrouBtn, rec.locked === true)
    fillBtn.title = rec.alphaLock
      ? 'Verrou alpha actif : recolore l’encre déjà posée, de la couleur courante'
      : 'Remplit la vue de la couleur courante'
    possible(clipBtn, !bas, 'Écrête ce calque à l’encre du calque en dessous', 'Rien sous ce calque à quoi s’écrêter : c’est le calque du bas')
    possible(mergeBtn, !bas, 'Fusionne ce calque dans celui du dessous', 'Rien sous ce calque : c’est le calque du bas')
    possible(
      combineBtn,
      !bas && stack.groupOf(rec.id) === null,
      'Réunit ce calque et celui du dessous dans un groupe — sans fusionner',
      bas ? 'Rien sous ce calque : c’est le calque du bas' : 'Ce calque est déjà dans un groupe',
    )
    poserDupliquer(dupBtn)
    poserSupprimer(delBtn, rec.id)
    delBtn.querySelector('.lib')!.textContent = multi ? `Supprimer la sélection (${groupIds().length})` : 'Supprimer'
  }

  function openMenu(id: number): void {
    menuFor = id
    menu.style.display = 'block'
    refreshMenu()
    placementMenu.actualiser()
  }

  // ——— menu des GROUPES (3D) — même habillage que celui des calques ———
  const gmenu = document.createElement('div')
  gmenu.id = 'groupe-menu'
  gmenu.setAttribute('role', 'menu')
  gmenu.setAttribute('aria-label', 'Options du groupe')
  document.body.appendChild(gmenu)
  naviguerMenu(gmenu)
  const gmenuCorps = document.createElement('div')
  gmenuCorps.className = 'panneau-corps'
  gmenu.appendChild(gmenuCorps)
  let gmenuFor = -1
  const placementGroupMenu = placerPanneau(gmenu, {
    ancre: () => groupAnchors.get(gmenuFor) ?? null,
    appui: () => host,
    cote: coteMenus,
    align: 'ancre',
    pointe: true,
    ouvert: () => gmenu.style.display === 'block',
  })
  const gRenamers = new Map<number, () => void>()
  const gmenuItem = (label: string, fn: (gid: number) => void): HTMLButtonElement => {
    const b = document.createElement('button')
    b.setAttribute('role', 'menuitem')
    const lib = document.createElement('span')
    lib.className = 'lib'
    lib.textContent = label
    b.append(lib)
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      if (b.disabled) return
      gmenu.style.display = 'none'
      placementGroupMenu.liberer()
      fn(gmenuFor)
    })
    gmenuCorps.appendChild(b)
    return b
  }
  gmenuItem('Renommer', (gid) => gRenamers.get(gid)?.())
  gmenuItem('Dissoudre le groupe', (gid) => hooks.onGroupDissolve(gid))
  // FLATTEN de Procreate (A6, Calques T6) : le groupe devient UN calque.
  gmenuItem('Aplatir', (gid) => hooks.onGroupFlatten(gid)).title =
    'Fusionne les calques du groupe en un seul et défait le dossier (un seul pas d’annulation)'
  const gDelBtn = gmenuItem('Supprimer le groupe', (gid) => {
    const ms = stack.membersOf(gid)
    secondary.clear()
    hooks.onDeleteMany(ms)
  })
  gDelBtn.classList.add('danger')
  gmenu.addEventListener('pointerdown', (e) => e.stopPropagation())

  /** L'état du menu de groupe, relu au document comme `refreshMenu` : l'effectif
   * du libellé et la raison d'un « Supprimer le groupe » grisé (leçon n°64). Le
   * groupe a disparu sous le menu (⌘Z, dissolution) : le menu se ferme. */
  function refreshGroupMenu(): void {
    if (!stack.groups.has(gmenuFor)) {
      gmenu.style.display = 'none'
      placementGroupMenu.liberer()
      return
    }
    const n = stack.membersOf(gmenuFor).length
    gDelBtn.querySelector('.lib')!.textContent = `Supprimer le groupe (${n} calques)`
    possible(gDelBtn, n < stack.count(), 'Supprime le groupe et ses calques (un seul pas d’annulation)', 'Un document garde toujours au moins un calque')
  }

  /**
   * ——— LE MENU DE LOT (A1, Calques T6) ———
   * Le menu « Layers » de Procreate, ouvert par le chevron du titre et posé
   * dessous : il agit sur la SÉLECTION (`groupIds` : l'actif, ses secondaires).
   * Ordre Procreate, icônes au trait à gauche, destructif en rouge en dernier ;
   * une entrée impossible reste visible, grisée, et son infobulle dit pourquoi
   * (leçon n°64). « Exporter » n'y est pas : il n'existe pas d'export par
   * calque. Même habillage, mêmes portes que le menu d'options (Échap, clic
   * ailleurs, repli du panneau).
   */
  const lotMenu = document.createElement('div')
  lotMenu.id = 'lot-menu'
  lotMenu.setAttribute('role', 'menu')
  lotMenu.setAttribute('aria-label', 'Calques sélectionnés')
  document.body.appendChild(lotMenu)
  naviguerMenu(lotMenu)
  const lotCorps = document.createElement('div')
  lotCorps.className = 'panneau-corps'
  lotMenu.appendChild(lotCorps)
  const placementLotMenu = placerPanneau(lotMenu, {
    ancre: () => lotBtn,
    cote: 'bas',
    pointe: true,
    ouvert: () => lotMenu.style.display === 'block',
  })
  function fermerLotMenu(): void {
    if (lotMenu.style.display !== 'block') return
    rendreFocus(lotMenu)
    lotMenu.style.display = 'none'
    placementLotMenu.liberer()
    lotBtn.setAttribute('aria-expanded', 'false')
  }
  const lotItem = (icone: string, label: string, fn: (ids: number[]) => void): HTMLButtonElement => {
    const b = document.createElement('button')
    b.setAttribute('role', 'menuitem')
    b.insertAdjacentHTML('beforeend', svg16(icone))
    const lib = document.createElement('span')
    lib.className = 'lib'
    lib.textContent = label
    b.append(lib)
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      if (b.disabled) return
      const ids = groupIds()
      fermerLotMenu()
      fn(ids)
    })
    lotCorps.appendChild(b)
    return b
  }
  // « Tout sélectionner » / « Tout désélectionner » : UNE entrée qui bascule,
  // comme Procreate — dès qu'un secondaire existe, elle est la SORTIE.
  const tousBtn = lotItem('<rect x="2.75" y="2.75" width="10.5" height="10.5" rx="2" stroke-dasharray="2.2 2"/>', 'Tout sélectionner', () => {
    if (secondary.size > 0) secondary.clear()
    else for (const l of stack.layers()) if (l.id !== stack.activeId) secondary.add(l.id)
    refresh()
  })
  filet(lotCorps)
  const grouperBtn = lotItem('<path d="M2.75 4.5a1 1 0 0 1 1-1h2.75l1.5 1.5h4.25a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-8.5a1 1 0 0 1-1-1Z"/>', 'Grouper', (ids) => {
    secondary.clear()
    hooks.onGroupCreate(ids)
  })
  // La sélection n'est vidée qu'au SUCCÈS, par l'hôte : un refus ne touche à
  // rien, pas même à la sélection (leçon n°174).
  const fusionLotBtn = lotItem('<path d="M8 2.75v7M5.25 7 8 9.75 10.75 7M3 13.25h10"/>', 'Fusionner', (ids) => hooks.onMergeMany(ids))
  filet(lotCorps)
  const dupLotBtn = lotItem('<rect x="5.25" y="5.25" width="8" height="8" rx="1.5"/><path d="M10.75 2.75h-6.5a1.5 1.5 0 0 0-1.5 1.5v6.5"/>', 'Dupliquer', (ids) => hooks.onDuplicateMany(ids))
  filet(lotCorps)
  const supLotBtn = lotItem('<path d="M3 4.5h10M6.25 4.5V3.25a.75.75 0 0 1 .75-.75h2a.75.75 0 0 1 .75.75V4.5M4.5 4.5l.6 8.1a1 1 0 0 0 1 .9h3.8a1 1 0 0 0 1-.9l.6-8.1"/>', 'Supprimer', (ids) => {
    secondary.clear()
    hooks.onDeleteMany(ids)
  })
  supLotBtn.classList.add('danger')
  lotMenu.addEventListener('pointerdown', (e) => e.stopPropagation())

  /** L'état du menu de lot, relu au document à chaque ouverture et à chaque
   * `refresh` (un ⌘Z sous le menu ouvert). */
  function refreshLotMenu(): void {
    const ids = groupIds()
    const n = ids.length
    const total = stack.count()
    const lib = (b: HTMLButtonElement, t: string): void => {
      b.querySelector('.lib')!.textContent = t
    }
    const auMoinsDeux = 'Choisissez au moins deux calques (⌘clic sur une autre rangée)'
    lib(tousBtn, secondary.size > 0 ? 'Tout désélectionner' : 'Tout sélectionner')
    possible(
      tousBtn,
      secondary.size > 0 || total > 1,
      secondary.size > 0 ? 'Ne garder que le calque actif (sortir de la sélection multiple)' : 'Sélectionner tous les calques',
      'Un seul calque : rien d’autre à sélectionner',
    )
    possible(
      grouperBtn,
      n >= 2 && ids.every((id) => stack.groupOf(id) === null),
      `Réunit les ${n} calques sélectionnés dans un groupe`,
      n < 2 ? auMoinsDeux : 'Un des calques est déjà dans un groupe — pas de groupes imbriqués',
    )
    possible(fusionLotBtn, n >= 2, `Fusionne les ${n} calques sélectionnés dans le plus bas d’entre eux (un seul pas d’annulation)`, auMoinsDeux)
    possible(
      dupLotBtn,
      total + n <= MAX_LAYERS,
      n > 1 ? `Duplique les ${n} calques sélectionnés, chacun juste au-dessus de lui` : 'Duplique ce calque juste au-dessus',
      `Plafond de ${MAX_LAYERS} calques : il y en a ${total}`,
    )
    possible(
      supLotBtn,
      n < total,
      n > 1 ? `Supprime les ${n} calques sélectionnés (un seul pas d’annulation)` : 'Supprime ce calque',
      'Un document garde toujours au moins un calque',
    )
    lib(supLotBtn, n > 1 ? `Supprimer (${n})` : 'Supprimer')
  }

  function openLotMenu(): void {
    closeFloats()
    lotMenu.style.display = 'block'
    lotBtn.setAttribute('aria-expanded', 'true')
    refreshLotMenu()
    placementLotMenu.actualiser()
  }

  /**
   * ——— LAYER SELECT (A7, Calques T11a) ———
   * Le geste Procreate « toucher la toile → les calques sous le doigt », porté
   * au CLIC DROIT sur la toile (⌥ est la pipette, ⌘clic le trait de dessous ;
   * le clic droit n'y faisait rien, et le QuickMenu vit sur `q`). L'hôte lit
   * UNE fois l'index spatial au clic (`pileSousPointe`, le viseur du clic et de
   * la gomme) et passe ici les calques VISIBLES qui ont de l'encre sous le
   * point, du dessus vers le dessous. Popover posé AU POINT, borné à la fenêtre ;
   * une rangée = vignette (la vignette du panneau, recopiée) + nom ; clic = ce
   * calque devient l'actif, comme un clic sur sa rangée (sortie de la sélection
   * multiple comprise). Fermé par Échap (consommé : rien d'autre), un clic
   * ailleurs (sur la toile, ce clic-là ne dessine pas : `fermeAuPose`), le choix.
   * Le panneau Calques n'a pas besoin d'être ouvert : c'est un geste de toile.
   */
  const lsMenu = document.createElement('div')
  lsMenu.id = 'layer-select'
  lsMenu.setAttribute('role', 'menu')
  lsMenu.setAttribute('aria-label', 'Calques sous le curseur')
  document.body.appendChild(lsMenu)
  naviguerMenu(lsMenu)
  lsMenu.addEventListener('pointerdown', (e) => e.stopPropagation())
  lsMenu.addEventListener('contextmenu', (e) => e.preventDefault())
  /** Le dernier posé a refermé Layer Select (capture du document) : la toile
   * le lit pour ne pas dessiner sous ce posé. Remis à faux à CHAQUE posé. */
  let lsFermeAuPose = false
  function fermerLayerSelect(): void {
    if (lsMenu.style.display !== 'block') return
    lsMenu.style.display = 'none'
    lsMenu.replaceChildren()
  }
  function layerSelect(x: number, y: number, ids: number[]): void {
    closeFloats()
    lsMenu.replaceChildren()
    const titre = document.createElement('div')
    titre.className = 'ls-titre'
    titre.textContent = ids.length > 1 ? `${ids.length} calques sous le curseur` : 'Calque sous le curseur'
    lsMenu.appendChild(titre)
    for (const id of ids) {
      const rec = stack.layers().find((l) => l.id === id)
      if (!rec) continue
      const b = document.createElement('button')
      b.setAttribute('role', 'menuitemradio')
      b.setAttribute('aria-checked', String(id === stack.activeId))
      b.dataset.calque = String(id)
      if (id === stack.activeId) b.classList.add('actif')
      // Bitmap au 2× de 44 × 28, depuis la vignette du panneau (mise en cache par
      // `drawThumb`) : aucune cuisson ici. Pas encore de vignette : damier seul.
      const cv = document.createElement('canvas')
      cv.width = 88
      cv.height = 56
      const src = thumbCache.get(id)
      if (src) cv.getContext('2d')?.drawImage(src, 0, 0, 88, 56)
      const nom = document.createElement('span')
      nom.className = 'nom'
      nom.textContent = rec.name
      b.append(cv, nom)
      b.title = id === stack.activeId ? `${rec.name} — calque actif` : `Rendre « ${rec.name} » actif`
      const choisir = (): void => {
        fermerLayerSelect()
        // Comme un clic sur sa rangée : actif, et sortie de la sélection multiple.
        secondary.clear()
        if (stack.layers().some((l) => l.id === id)) hooks.onActivate(id)
        refresh()
      }
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation()
        e.preventDefault()
        if (e.button === 0) choisir()
      })
      // Au CLAVIER (↑/↓ par `naviguerMenu`, puis Entrée ou Espace) : le `click`
      // sans posé (`detail === 0`). Sans lui, la rangée atteinte au clavier ne
      // faisait rien — un refus muet (leçon n°64). Le clic souris, lui, a déjà
      // choisi au posé.
      b.addEventListener('click', (e) => {
        if (e.detail === 0) choisir()
      })
      lsMenu.appendChild(b)
    }
    lsMenu.style.display = 'block'
    // Posé au point, borné à la fenêtre (une lecture de boîte, au clic).
    const w = lsMenu.offsetWidth
    const h = lsMenu.offsetHeight
    lsMenu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - w - 8))}px`
    lsMenu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - h - 8))}px`
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      lsFermeAuPose = false
      if (lsMenu.style.display !== 'block') return
      if (e.target instanceof Node && lsMenu.contains(e.target)) return
      fermerLayerSelect()
      lsFermeAuPose = true
    },
    true,
  )

  /**
   * ÉCHAP FERME LE MENU, ET RIEN D'AUTRE (Calques T2). En CAPTURE et consommé,
   * comme le menu d'une carte de brosse (`tools.ts`, `menuEchap`) : sans ça la
   * touche descendait la chaîne de `main.ts` — elle vidait la sélection au
   * lasso, refermait le panneau Calques, et sous un réglage d'Ajustement elle
   * l'ANNULAIT, le travail perdu pour fermer un menu (A85, leçon n°209). Fusion
   * (le menu des modes) est de la même famille et suit la même porte. Trois
   * comparaisons de styles par touche, rien par frame ni par pointeur.
   */
  window.addEventListener(
    'keydown',
    (e) => {
      // Une touche sous un APERÇU de mode le fait retomber d'abord : ⌘Z, en
      // particulier, ne doit rien défaire sur un mode que le document n'a pas.
      finApercu()
      if (e.key !== 'Escape') return
      annulerMenuDiffere()
      // La rangée ouverte par un balayage ← est de la même famille (T7) : Échap
      // la referme, et rien d'autre.
      if (menu.style.display !== 'block' && gmenu.style.display !== 'block' && lotMenu.style.display !== 'block' && blendPop.style.display !== 'flex' && ouverte === null && lsMenu.style.display !== 'block' && pinceLot === null) return
      e.preventDefault()
      e.stopImmediatePropagation()
      closeFloats()
    },
    true,
  )

  /**
   * UN CLIC AILLEURS FERME LES MENUS D'OPTIONS — ailleurs que dans le menu,
   * PANNEAU COMPRIS (Calques T2). En capture : les commandes du panneau (œil,
   * lettre, mots d'état, « ＋ ») arrêtent la propagation, et le menu restait
   * ouvert sous elles — sous la lettre, Fusion s'ouvrait au même endroit que
   * lui. Un menu ouvert AU POSÉ est noté avant de fermer : le clic qui le
   * referme ne fait que ça, il ne rouvre rien au relâché (`menuAuPose`). Sur la toile,
   * le geste qui ferme ne dessine pas : le panneau Calques est ouvert, et
   * `fermerPopoversAuGeste` le consomme (constat n°32). Early-return : une
   * comparaison de deux styles, aucune écriture au départ d'un trait.
   */
  let menuAuPose = false
  /** Le menu de LOT était ouvert au posé (Calques T6) : le clic sur son
   * chevron, refermé ici, ne le rouvre pas. */
  let lotAuPose = false
  document.addEventListener(
    'pointerdown',
    (e) => {
      annulerMenuDiffere()
      lotAuPose = lotMenu.style.display === 'block'
      menuAuPose = menu.style.display === 'block' || gmenu.style.display === 'block' || lotAuPose
      if (!menuAuPose) return
      if (e.target instanceof Node && (menu.contains(e.target) || gmenu.contains(e.target) || lotMenu.contains(e.target))) return
      retourFocus = null // fermé par un clic AILLEURS : le focus ne revient pas (T10)
      fermerMenu()
      gmenu.style.display = 'none'
      placementGroupMenu.liberer()
      fermerLotMenu()
    },
    true,
  )

  /**
   * UN POSÉ AILLEURS REFERME LA RANGÉE OUVERTE (T7) — ailleurs que dans ses
   * cases, PANNEAU COMPRIS, en capture comme pour les menus : les commandes du
   * panneau arrêtent la propagation. Le posé continue son chemin (un clic sur
   * une autre rangée l'active, comme sous un menu ouvert), sauf sur la rangée
   * ouverte elle-même : il ne fait que la refermer. Early-return : une
   * comparaison, aucune écriture DOM au départ d'un trait.
   */
  document.addEventListener(
    'pointerdown',
    (e) => {
      fermeeAuPose = null
      if (ouverte === null) return
      const cible = e.target instanceof Node ? e.target : null
      if (cible !== null && ouverte.querySelector(':scope > .balayage')?.contains(cible)) return
      if (cible !== null && ouverte.contains(cible)) fermeeAuPose = ouverte
      fermerOuverte()
    },
    true,
  )

  // clic ailleurs : fermer popover blend + menus (early-return : le départ
  // d'un trait sur le canvas reste strictement zéro écriture DOM)
  document.addEventListener('pointerdown', () => {
    if (
      blendPop.style.display !== 'flex' &&
      menu.style.display !== 'block' &&
      gmenu.style.display !== 'block'
    )
      return
    closeFloats()
  })

  // ——— rangées ———

  /** Le glisser de rangée (fantôme + espace pointillé, tranche 3D (B)) vit
   * désormais dans `src/rowdrag.ts` : le panneau des PALETTES (vague 5 T6) le
   * partage au lieu d’un second mécanisme, qui aurait dérivé au premier
   * correctif (leçon n°55). Le code n’a pas bougé — seuls le panneau et le
   * conteneur de rangées lui sont passés. */
  const beginRowDrag = installRowDrag(host, rows).begin

  /**
   * ——— LES BALAYAGES D'UNE RANGÉE DE CALQUE (A3, A7, Calques T7) ———
   * Le verrou de direction vit dans `rowdrag` (opt-in) ; ici, ce que le balayage
   * fait. → : la sélection secondaire basculée, exactement le ⌘clic. ← : la
   * rangée reste décalée de 240 px sur ses trois cases. Lâché court : retour
   * élastique, sans effet. Le mouvement vit dans la feuille (classes `balaye`,
   * `ouverte`, transition de 150 ms des `.balayable`) ; le seul style EN LIGNE
   * est le décalage sous le doigt, retiré à chaque fin (leçon n°83).
   */
  const COURSE_BALAYAGE = 240

  /** ⌘clic et balayage → : la MÊME bascule. Le calque actif (Primary) ne se
   * désélectionne pas ainsi. */
  const basculerSecondaire = (id: number): void => {
    if (id === stack.activeId) return
    if (secondary.has(id)) secondary.delete(id)
    else secondary.add(id)
    refresh()
  }

  /** Les trois cases, posées À DROITE de la rangée (hors de sa boîte, que la liste
   * écrête) : son décalage les découvre. Refaites à chaque balayage, relues au
   * DOCUMENT (leçon n°48) — le verrou, le plafond, le dernier calque. Chacune
   * prend le chemin de son entrée du menu d'options, puis referme. */
  const poserCases = (row: HTMLElement, id: number): void => {
    row.querySelector(':scope > .balayage')?.remove()
    const rec = stack.layers().find((l) => l.id === id)
    if (!rec) return
    const cases = document.createElement('div')
    cases.className = 'balayage'
    const caseDe = (label: string, fn: (id: number) => void): HTMLButtonElement => {
      const b = document.createElement('button')
      b.textContent = label
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation()
        e.preventDefault()
        if (b.disabled) return // grisée : son infobulle a dit pourquoi
        fermerOuverte()
        fn(id)
      })
      cases.appendChild(b)
      return b
    }
    caseDe(rec.locked === true ? 'Déverrouiller' : 'Verrouiller', (x) => hooks.onLayerLock(x)).title = TITRE_VERROU
    poserDupliquer(caseDe('Dupliquer', (x) => hooks.onDuplicate(x)))
    const sup = caseDe(inGroup(id) ? `Supprimer (${groupIds().length})` : 'Supprimer', supprimerCalque)
    sup.classList.add('danger')
    poserSupprimer(sup, id)
    cases.addEventListener('pointerdown', (e) => e.stopPropagation())
    cases.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      e.stopPropagation()
    })
    row.appendChild(cases)
  }

  /** Ouvre la rangée sur ses cases (déjà posées), en refermant l'autre. */
  const ouvrir = (row: HTMLElement): void => {
    if (ouverte !== row) fermerOuverte()
    row.classList.add('ouverte')
    row.classList.remove('balaye')
    row.style.transform = ''
    ouverte = row
  }

  /** Le RETOUR ÉLASTIQUE depuis `dx` : la rangée est posée à son départ, le
   * départ CALCULÉ (lecture de `offsetWidth`, un geste discret et non un
   * mouvement), puis lâchée — la transition de la feuille la ramène. La lecture
   * est ce qui rend le retour visible sur une rangée REFAITE par `refresh` (la
   * bascule → reconstruit la liste) : née au repos, elle n'aurait aucun départ. */
  const rebondir = (row: HTMLElement, dx: number): void => {
    row.classList.add('balaye')
    row.style.transform = `translateX(${dx}px)`
    void row.offsetWidth
    row.classList.remove('balaye')
    row.style.transform = ''
    // Aucun retour à jouer : aucune fin de transition n'ôterait les cases.
    if (dx === 0) row.querySelector(':scope > .balayage')?.remove()
    else casesSansRetour(row)
  }

  /** La rangée de calque sous un événement de la liste, et son calque. */
  const calqueSous = (t: EventTarget | null): { row: HTMLElement; id: number } | null => {
    const row = t instanceof Element ? t.closest('.rangée.balayable') : null
    if (!(row instanceof HTMLElement) || row.parentElement !== rows) return null
    const rec = stack.layers()[Number(row.dataset.stack)]
    return rec ? { row, id: rec.id } : null
  }

  /**
   * LE BALAYAGE AU TRACKPAD : un `wheel` horizontal (|deltaX| > |deltaY|) au-dessus
   * d'une rangée de calque. Défilement naturel de macOS : doigts vers la droite
   * ⇒ deltaX < 0, d'où le cumul de −deltaX (px CSS ; ×16 en lignes). Le geste
   * finit après 200 ms sans événement (horodatage de l'événement, en ms) ; il
   * agit UNE fois, au seuil du glisser, et l'inertie qui suit ne répète rien.
   * Seuls ces événements-là sont confisqués : le vertical défile comme avant.
   */
  /**
   * ——— PINCER POUR FUSIONNER (A7, Calques T11a) ———
   * Le pincement de trackpad de macOS arrive en `wheel` + `ctrlKey` (doigts qui
   * se RAPPROCHENT ⇒ deltaY > 0) ; `nav.ts` l'empêche déjà de zoomer la page
   * au-dessus de l'interface. Au-dessus de la liste, il FUSIONNE LA SÉLECTION
   * (l'actif et ses secondaires, figés au premier événement) : les rangées
   * choisies se tassent vers leur centre à mesure que les doigts se
   * rapprochent ; écarter les doigts les rend ; le geste finit après
   * `PINCE_FIN_MS` sans événement (il n'existe pas de « relâché » de trackpad
   * dans Chrome) et fusionne si le cumul a atteint `SEUIL_PINCEMENT` — le chemin
   * EXACT de « Fusionner » du menu de lot (`onMergeMany` : un pas d'annulation,
   * refus de l'hôte inchangés). Moins de deux calques choisis : le geste le DIT
   * une fois (leçon n°64), et ne fait rien. Échap, un posé, le repli du panneau
   * (`closeFloats`) : annulé, sans effet. Une molette À CRANS tenue avec ctrl
   * n'est pas un pincement (un cran de 100 franchirait le seuil d'un coup) :
   * ignorée, comme `nav.ts` distingue déjà les deux.
   * Hors chemin chaud : des `wheel` au-dessus d'un panneau, jamais pendant un
   * trait ; une lecture de boîtes au premier événement du geste, puis une
   * propriété personnalisée par rangée choisie et par événement.
   */
  const SEUIL_PINCEMENT = 60
  const PINCE_FIN_MS = 200
  /** Le lot figé du pincement en cours ; `null` hors geste. */
  let pinceLot: number[] | null = null
  let pinceCumul = 0
  let pinceRefuse = false
  let pinceMinuteur: ReturnType<typeof setTimeout> | null = null
  /** Les rangées choisies AFFICHÉES et leur écart (px CSS) au centre du lot. */
  let pinceRangees: Array<{ el: HTMLElement; dy: number }> = []
  const tasser = (p: number): void => {
    for (const r of pinceRangees) {
      r.el.style.setProperty('--tasse', `${Math.round(r.dy * p * 10) / 10}px`)
      r.el.classList.add('tassee')
      r.el.classList.toggle('prete', p >= 1)
    }
  }
  /** Rend les rangées et oublie le geste — sans rien décider. */
  function annulerPincement(): void {
    if (pinceMinuteur !== null) clearTimeout(pinceMinuteur)
    pinceMinuteur = null
    pinceLot = null
    pinceCumul = 0
    for (const r of pinceRangees) {
      r.el.classList.remove('tassee', 'prete')
      r.el.style.removeProperty('--tasse')
    }
    pinceRangees = []
  }
  const finirPincement = (): void => {
    const lot = pinceLot
    const fusionner = !pinceRefuse && pinceCumul >= SEUIL_PINCEMENT && host.classList.contains('ouvert')
    annulerPincement()
    if (!fusionner || lot === null) return
    // Un calque du lot a pu disparaître sous le geste (⌘Z) : il ne compte plus.
    const vivants = lot.filter((id) => stack.orderIndex(id) >= 0)
    if (vivants.length >= 2) hooks.onMergeMany(vivants)
  }
  const pincer = (e: WheelEvent): void => {
    e.preventDefault()
    // En px CSS : un événement en LIGNES (deltaMode ≠ 0) est une molette à crans,
    // écartée ici avant tout cumul.
    const dy = e.deltaY
    const aCrans = e.deltaMode !== 0 || (Math.abs(dy) >= 100 && Number.isInteger(dy) && e.deltaX === 0)
    if (pinceLot === null) {
      if (aCrans) return
      // Un geste de pointeur tient une rangée : c'est lui qui décidera.
      if (rows.querySelector('.balaye, .glisse') !== null) return
      closeFloats()
      pinceLot = groupIds()
      pinceCumul = 0
      pinceRefuse = pinceLot.length < 2
      if (pinceRefuse) {
        hooks.onRefus('Pincer fusionne les calques choisis — choisissez-en au moins deux (⌘clic ou balayage → sur une autre rangée)')
      } else {
        // Les centres, lus UNE fois (layout au repos) ; le centre du lot = leur moyenne.
        const vus: Array<{ el: HTMLElement; c: number }> = []
        for (const id of pinceLot) {
          const el = rowAnchors.get(id)
          if (!el || el.parentElement !== rows) continue // membre d'un groupe replié
          const r = el.getBoundingClientRect()
          vus.push({ el, c: (r.top + r.bottom) / 2 })
        }
        const centre = vus.reduce((a, v) => a + v.c, 0) / Math.max(1, vus.length)
        pinceRangees = vus.map((v) => ({ el: v.el, dy: centre - v.c }))
      }
    }
    if (pinceMinuteur !== null) clearTimeout(pinceMinuteur)
    pinceMinuteur = setTimeout(finirPincement, PINCE_FIN_MS)
    if (pinceRefuse || aCrans) return
    pinceCumul = Math.max(0, Math.min(SEUIL_PINCEMENT * 1.5, pinceCumul + dy))
    tasser(Math.min(1, pinceCumul / SEUIL_PINCEMENT))
  }

  let roueCumul = 0
  let roueT = -Infinity
  let roueFaite = false
  rows.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) {
        pincer(e)
        return
      }
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
      // Un geste de pointeur tient une rangée (balayage, glisser) : le
      // trackpad n'y touche pas, c'est le pointeur qui décidera.
      if (rows.querySelector('.balaye, .glisse') !== null) return
      const sous = calqueSous(e.target)
      if (sous === null) return
      e.preventDefault()
      if (e.timeStamp - roueT > 200) {
        roueCumul = 0
        roueFaite = false
      }
      roueT = e.timeStamp
      if (roueFaite) return
      roueCumul -= e.deltaMode === 1 ? e.deltaX * 16 : e.deltaX
      if (Math.abs(roueCumul) < SEUIL_BALAYAGE) return
      roueFaite = true
      const sens: Sens = roueCumul < 0 ? 'gauche' : 'droite'
      if (ouverte === sous.row) {
        if (sens === 'droite') fermerOuverte() // → sur la rangée ouverte : referme, rien d'autre
        return
      }
      if (sens === 'droite') basculerSecondaire(sous.id)
      else {
        poserCases(sous.row, sous.id)
        ouvrir(sous.row)
      }
    },
    { passive: false },
  )

  /**
   * LE DÉPÔT ATTERRIT LÀ OÙ L'ESPACE EST OUVERT (constat C1). L'espace désigne
   * une FENTE de la pile : `fente` = s, le calque arrivé se glisse entre l'index
   * s − 1 et l'index s (0 = sous le fond de pile, `count()` = au sommet). Une
   * rangée de calque d'index k : espace au-dessus = fente k + 1, au-dessous =
   * fente k. L'entête d'un groupe (`dataset.stack` = son membre du HAUT) :
   * au-dessus = au-dessus du bloc ; au-dessous = sous le bloc s'il est REPLIÉ
   * (`dataset.bas` = son membre du bas). On passait l'index de la rangée la plus
   * proche sans le côté : en descendant, moitié haute, le calque tombait un cran
   * sous l'espace ; en montant, moitié basse, un cran au-dessus.
   */
  const fente = (c: Cible): number => {
    const k = Number(c.ref.dataset.stack)
    if (!c.ref.classList.contains('groupe')) return c.apres ? k : k + 1
    if (!c.apres) return k + 1
    return Number(c.ref.dataset.bas) // replié (déplié : corrigé par `corrigerCible`)
  }
  /**
   * DEUX PLACES D'ESPACE, UN SEUL DÉPÔT : l'appelant n'en montre qu'une.
   *  · sous l'entête d'un groupe DÉPLIÉ, ou au-dessus de son premier membre :
   *    c'est la fente au-dessus du bloc, et un calque déposé au bord d'un bloc
   *    en sort (`groupAtPosition` : dedans seulement entre deux membres) — il
   *    atterrit AU-DESSUS de l'entête, l'espace s'y montre ;
   *  · un LOT (sélection multiple, ou le bloc d'un groupe) n'entre jamais au
   *    milieu d'un groupe étranger : `depotDuLot` l'accroche au bord le plus
   *    proche, l'espace s'ouvre à ce bord ;
   *  · un dépôt SANS EFFET (la pile ne changerait pas) montre l'espace juste
   *    au-dessus de la rangée tenue : c'est là qu'elle restera. Sans ça, le
   *    membre du haut d'un groupe, tenu au-dessus de son propre entête, voyait
   *    l'espace hors du groupe et restait dedans.
   * Appelé à chaque mouvement (affichage) et au lâcher (dépôt) : les deux
   * lisent la même cible. `seul` : l'id du calque tenu (null pour un lot).
   */
  const corrigerCible = (c: Cible, lot: number[] | null, source: HTMLElement, seul: number | null): Cible => {
    if (c.apres && c.ref.classList.contains('groupe')) {
      if (stack.groups.get(Number(c.ref.dataset.groupe))?.collapsed !== true) c = { ref: c.ref, apres: false }
    } else if (!c.apres && c.ref.classList.contains('membre')) {
      const prec = c.ref.previousElementSibling
      if (prec instanceof HTMLElement && prec.classList.contains('groupe')) c = { ref: prec, apres: false }
    }
    const s = fente(c)
    // La rangée tenue a pu être refaite sous le geste (un ⌘Z) : plus de « sur place » à montrer.
    if (source.parentElement !== rows) return c
    const surPlace: Cible = { ref: source, apres: false }
    if (lot === null) {
      const f = seul === null ? -1 : stack.orderIndex(seul)
      return s === f || s === f + 1 ? surPlace : c
    }
    const at = placeDuLot(lot, s)
    const at2 = hooks.depotDuLot(lot, at)
    // Sans effet : la pile d'après serait celle d'avant (même calcul que
    // `onMoveGroup`, qui sort alors sans rien faire).
    const avant = stack.layers().map((l) => l.id)
    const reste0 = avant.filter((id) => !lot.includes(id))
    const apres = [...reste0.slice(0, at2), ...avant.filter((id) => lot.includes(id)), ...reste0.slice(at2)]
    if (apres.every((id, i) => id === avant[i])) return surPlace
    if (at2 === at) return c
    // Accroché au bord du groupe traversé : celui des deux calques qui
    // entourent la fente demandée (pile sans le lot).
    const reste = stack.layers().filter((l) => !lot.includes(l.id))
    const gid = reste[at - 1]?.groupId
    if (gid === undefined) return c
    const membres = stack.membersOf(gid)
    if (at2 > at) {
      const entete = groupAnchors.get(gid)
      return entete ? { ref: entete, apres: false } : c
    }
    // Le membre le plus bas qui RESTE (un lot mixte peut emporter le vrai bas).
    const bas = rowAnchors.get(membres.find((id) => !lot.includes(id)) ?? -1)
    return bas ? { ref: bas, apres: true } : c
  }
  /** La fente `s` de la pile entière, comptée dans la pile SANS le lot. Un id
   * du lot disparu sous le geste (⌘Z, suppression) rend −1 : il ne compte pas,
   * sinon le lot tomberait un cran trop haut. */
  const placeDuLot = (lot: number[], s: number): number =>
    s -
    lot.filter((id) => {
      const i = stack.orderIndex(id)
      return i >= 0 && i < s
    }).length

  /** Les calques des rangées affichées, de haut en bas (refait par `refresh`) :
   * l'ordre que parcourent ↑ et ↓ — les membres d'un groupe replié n'y sont pas. */
  const ordreListe: number[] = []
  /** Un renommage ouvert au clavier (F2, ou « Renommer » du menu au clavier) :
   * fini par Entrée ou Échap, il rend le focus à la liste. */
  let renommageAuClavier = false

  /** ⌥↑/⌥↓ : le calque actif monte ou descend d'une place — le LOT entier
   * (actif + secondaires) en sélection multiple, comme le glisser. Au bord de
   * la pile : rien. */
  const deplacerAuClavier = (sens: 1 | -1): void => {
    const n = stack.count()
    if (secondary.size > 0) {
      const lot = groupIds()
      const idx = lot.map((id) => stack.orderIndex(id)).filter((i) => i >= 0)
      if (idx.length === 0) return
      // La fente juste au-dessus du calque qui surmonte le lot, ou juste sous
      // celui qui le soutient — comptée dans la pile entière, puis sans le lot.
      const s = sens > 0 ? Math.max(...idx) + 2 : Math.min(...idx) - 1
      if (s < 0 || s > n) return
      hooks.onMoveGroup(lot, placeDuLot(lot, s))
      return
    }
    const id = stack.activeId
    const f = stack.orderIndex(id)
    const t = f + sens
    if (f < 0 || t < 0 || t >= n) return
    hooks.onMoveTo(id, t)
  }

  rows.addEventListener('keydown', (e) => {
    // La liste elle-même seulement : un champ de renommage, une case focalisée
    // au Tab gardent leurs touches.
    if (!listeAuClavier || e.target !== rows) return
    if (e.metaKey || e.ctrlKey) return
    const k = e.key
    const fleche = k === 'ArrowUp' || k === 'ArrowDown'
    if (fleche || k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home' || k === 'End') {
      // ←/→ ne font rien ici, mais restent dans la liste : ni nudge de la
      // sélection derrière le panneau, ni repère voisin de la pellicule.
      e.preventDefault()
      e.stopPropagation()
      if (!fleche && k !== 'Home' && k !== 'End') return
      if (e.shiftKey) return
      if (e.altKey) {
        if (fleche) deplacerAuClavier(k === 'ArrowUp' ? 1 : -1)
        return
      }
      const i = ordreListe.indexOf(stack.activeId)
      const j = k === 'Home' ? 0 : k === 'End' ? ordreListe.length - 1 : i < 0 ? 0 : i + (k === 'ArrowUp' ? -1 : 1)
      const id = ordreListe[j]
      if (id === undefined || id === stack.activeId) return
      // Le même effet qu'un clic sur la rangée : actif, sélection multiple quittée.
      closeFloats()
      secondary.clear()
      hooks.onActivate(id)
      return
    }
    if (e.altKey || e.shiftKey) return
    if (k === ' ' || k === 'Enter' || k === 'F2') {
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat) return
      const id = stack.activeId
      if (!stack.layers().some((l) => l.id === id)) return
      if (k === ' ') hooks.onToggleVisible(id)
      else if (k === 'Enter') {
        // L'actif caché dans un groupe replié : aucune rangée où ancrer le menu.
        if (!rowAnchors.has(id)) return
        closeFloats()
        openMenu(id)
        focaliserMenu(menu, rows)
      } else {
        closeFloats()
        // Lu par `startRename`, synchrone ; retombé aussitôt (groupe replié :
        // aucun renommage n'a consommé le drapeau).
        renommageAuClavier = true
        renamers.get(id)?.()
        renommageAuClavier = false
      }
    }
  })

  /** Entête de groupe (dossier Procreate) : vignette (repliée : composite des
   * membres, cf. updateGroupThumbs), nom · compte, chevron plier/déplier, œil.
   * À l'échelle de Procreate (A6, Calques T1) : 40 px, sans fond à elle, le
   * chevron dans la colonne de la lettre — un groupe n'a pas de mode de fusion,
   * la colonne est libre et le chevron s'y aligne de rangée en rangée. */
  function makeGroupRow(g: LayerGroup, members: number[]): HTMLDivElement {
    const row = document.createElement('div')
    row.className = 'rangée groupe'
    // Pas une option de la liste (↑/↓ la sautent) ; son NOM décrit ses membres.
    row.setAttribute('role', 'none')
    groupAnchors.set(g.id, row)
    if (!g.visible) row.classList.add('masque')
    const top = members[members.length - 1]!
    // drop sur l'entête : au-dessus du bloc, ou sous lui s'il est replié
    // (jamais dedans — `fente`)
    row.dataset.stack = String(stack.orderIndex(top))
    // Pour la fente de dépôt (C1) : le membre du BAS, et le groupe.
    row.dataset.bas = String(stack.orderIndex(members[0]!))
    row.dataset.groupe = String(g.id)
    row.title =
      'Groupe — clic : sélectionner tous ses calques — chevron : plier/déplier — glisser : déplacer le bloc — clic droit : options'

    const arrow = document.createElement('button')
    arrow.className = g.collapsed ? 'pli replie' : 'pli'
    arrow.innerHTML = SVG_CHEVRON_16
    arrow.title = g.collapsed ? 'Déplier le groupe' : 'Replier le groupe'
    arrow.setAttribute('aria-label', arrow.title)
    arrow.setAttribute('aria-expanded', String(!g.collapsed))
    arrow.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      hooks.onGroupCollapse(g.id, !g.collapsed)
    })

    const vig = document.createElement('div')
    vig.className = 'vignette'
    if (g.collapsed) {
      // replié : l'entête PORTE le COMPOSITE des membres, clefé par id de
      // GROUPE (alimenté par updateGroupThumbs → drawGroupThumb)
      const cv = document.createElement('canvas')
      cv.width = THUMB_W
      cv.height = THUMB_GROUPE_H
      vig.appendChild(cv)
      groupCanvases.set(g.id, cv)
      const cached = groupThumbCache.get(g.id)
      if (cached) cv.getContext('2d')!.drawImage(cached, 0, 0)
    } else {
      const folder = document.createElement('div')
      folder.className = 'dossier'
      folder.innerHTML = SVG_DOSSIER
      vig.appendChild(folder)
    }

    const name = document.createElement('span')
    name.className = 'nom'
    name.id = `calque-groupe-nom-${g.id}`
    name.textContent = g.name
    // Le compte en méta grise (A6) ; le texte de la rangée reste « Nom · N ».
    const compte = document.createElement('span')
    compte.className = 'compte'
    compte.textContent = ` · ${members.length}`
    name.append(compte)
    const startRename = (): void => {
      const input = document.createElement('input')
      input.type = 'text'
      input.value = g.name
      input.maxLength = 24
      input.addEventListener('keydown', (e) => {
        e.stopPropagation()
        if (e.key === 'Enter') input.blur()
        if (e.key === 'Escape') {
          input.value = g.name
          input.blur()
        }
      })
      input.addEventListener('pointerdown', (e) => e.stopPropagation())
      input.addEventListener('blur', () => {
        const v = input.value.trim()
        if (v && v !== g.name) hooks.onGroupRename(g.id, v)
        else refresh()
      })
      name.replaceWith(input)
      input.focus()
      input.select()
    }
    name.addEventListener('dblclick', startRename)
    gRenamers.set(g.id, startRename)

    const vis = document.createElement('input')
    vis.type = 'checkbox'
    vis.checked = g.visible
    vis.title = g.visible ? 'Masquer le groupe entier' : 'Afficher le groupe'
    vis.addEventListener('pointerdown', (e) => e.stopPropagation())
    vis.addEventListener('change', () => hooks.onGroupToggleVisible(g.id))

    row.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      e.stopPropagation()
      gmenuFor = g.id
      gmenu.style.display = 'block'
      refreshGroupMenu()
      placementGroupMenu.actualiser()
    })

    // clic = sélectionner le GROUPE (Primary sur le membre du haut +
    // Secondary sur les autres : lasso, drag et suppressions en héritent
    // sans mécanique nouvelle) ; glisser = déplacer le bloc entier (le
    // fantôme = clone de l'entête, badge N)
    row.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      e.stopPropagation()
      closeFloats()
      beginRowDrag(
        e,
        row,
        () => {
          secondary.clear()
          for (const m of members) if (m !== top) secondary.add(m)
          hooks.onActivate(top)
          refresh()
        },
        (target, c) => {
          if (target >= 0) hooks.onMoveGroup(members, placeDuLot(members, fente(c)))
        },
        (c) => corrigerCible(c, members, row, null),
      )
    })

    row.append(vig, name, arrow, vis)
    return row
  }

  function makeRow(rec: LayerRec, displayIndex: number, total: number): HTMLDivElement {
    const row = document.createElement('div')
    // `balayable` : la seule rangée que balaient ← et → (T7) — ni l'entête de
    // groupe, ni le fond.
    row.className = 'rangée balayable'
    row.dataset.stack = String(total - 1 - displayIndex)
    rowAnchors.set(rec.id, row)
    // L'OPTION de la liste (T10) : choisie = l'active et les secondaires.
    const estActif = rec.id === stack.activeId
    row.id = `calque-rangee-${rec.id}`
    row.setAttribute('role', 'option')
    row.setAttribute('aria-selected', String(estActif || secondary.has(rec.id)))
    // Revenue au repos, la rangée rend ses cases : sinon un glisser suivant les
    // emporterait dans son fantôme. `transitioncancel` aussi — un retour
    // interrompu par un nouveau balayage (qui les refait) ou une réouverture
    // (gardées : la rangée n'est plus au repos).
    const auRepos = (e: TransitionEvent): void => {
      if (e.target !== row || e.propertyName !== 'transform') return
      if (row.classList.contains('ouverte') || row.classList.contains('balaye')) return
      row.querySelector(':scope > .balayage')?.remove()
    }
    row.addEventListener('transitionend', auRepos)
    row.addEventListener('transitioncancel', auRepos)
    if (rec.id === stack.activeId) row.classList.add('actif')
    if (secondary.has(rec.id)) row.classList.add('secondaire')
    if (!stack.effVisible(rec)) row.classList.add('masque')
    if (rec.groupId !== undefined && stack.groups.has(rec.groupId)) row.classList.add('membre')
    row.title =
      'Clic : activer, puis options — ⌘clic ou balayer → : sélection multiple — balayer ← : verrouiller, dupliquer, supprimer — glisser : réordonner — double-clic nom : renommer — clic droit : options'

    // calque écrêté (effectif) : rangée décalée + flèche vers sa base,
    // le langage visuel Procreate du Clipping Mask
    let clipArrow: HTMLSpanElement | null = null
    if (stack.isClipped(rec.id)) {
      row.classList.add('clippe')
      clipArrow = document.createElement('span')
      clipArrow.className = 'clip-fleche'
      clipArrow.textContent = '↓'
      clipArrow.title = 'Écrêté à l’encre du calque du dessous (cliquer sur « Écrêté », sous le nom, pour désactiver)'
    }

    const vig = document.createElement('div')
    vig.className = 'vignette'
    const cv = document.createElement('canvas')
    cv.width = THUMB_W
    cv.height = THUMB_H
    vig.appendChild(cv)
    rowCanvases.set(rec.id, cv)
    const cached = thumbCache.get(rec.id)
    if (cached) cv.getContext('2d')!.drawImage(cached, 0, 0)

    const name = document.createElement('span')
    name.className = 'nom'
    name.id = `calque-nom-${rec.id}`
    name.textContent = rec.name
    row.setAttribute('aria-labelledby', name.id)

    const blend = document.createElement('button')
    blend.className = 'blend'
    blendAnchors.set(rec.id, blend)
    blend.textContent = BLENDS.find(([v]) => v === rec.blend)?.[1] ?? 'N'
    blend.title = 'Mode de fusion et opacité du calque'
    blend.setAttribute('aria-label', `Mode ${libelleBlend(rec.blend)}, opacité ${Math.round(rec.opacity * 100)} %`)
    // Au Tab, seules les commandes du calque ACTIF : la liste est UN arrêt, puis
    // ses commandes, puis le pied — pas trois arrêts par calque.
    if (!estActif) blend.tabIndex = -1
    blend.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      // Ce posé a refermé la rangée ouverte qui la porte (T7) : il ne fait que ça.
      if (fermeeAuPose !== null && fermeeAuPose.contains(blend)) return
      hooks.onActivate(rec.id)
      openBlendPop(rec.id)
    })

    /**
     * LE SOUS-LIBELLÉ DES ÉTATS (bloc 7, Calques T1) — il remplace les pastilles
     * pleines d'accent (S, α, A, ≈, 🔒) qui criaient plus fort que la sélection.
     * Procreate écrit l'état SOUS le nom, en petit gris (« Reference »,
     * « Assisted ») ; on fait de même, mots joints par « · », dans l'ordre de la
     * spec. Mais chaque mot reste un BOUTON : la sortie directe des pastilles
     * survit (jamais d'état sans indicateur ni sortie, règle UX de Reda), et un
     * calque qui refuse en silence est indiscernable d'un bug (leçon n°64).
     * « Verrou alpha » et non « Alpha Lock » : c'est le mot du menu (T5).
     * Absent quand aucun état n'est actif. `data-etat` : la clef stable des bancs.
     */
    const etats: Array<[string, string, string, () => void]> = []
    // OPACITÉ 0 % (Calques T5) : le dessin du calque est INVISIBLE sans que l'œil
    // le dise — jamais d'état sans indicateur (règle UX de Reda). Le mot ouvre le
    // bloc de fusion, où l'opacité se règle.
    if (rec.opacity === 0)
      etats.push(['opacite', 'Opacité 0 %', 'Opacité à 0 % — le dessin de ce calque est invisible (cliquer pour régler l’opacité)', () => {
        hooks.onActivate(rec.id)
        // OUVRIR, jamais replier : `openBlendPop` bascule sur la même lettre.
        if (blendPop.style.display !== 'flex' || blendFor !== rec.id) openBlendPop(rec.id)
      }])
    if (stack.soloId === rec.id)
      etats.push(['solo', 'Solo', 'Solo actif — ce calque est affiché seul (cliquer pour tout réafficher)', () => hooks.onSolo(rec.id)])
    if (rec.locked)
      etats.push(['verrou', 'Verrouillé', 'Calque verrouillé — rien ne s’y dessine, ni ne s’y sélectionne (cliquer pour déverrouiller)', () => hooks.onLayerLock(rec.id)])
    if (rec.alphaLock) {
      etats.push(['alpha', 'Verrou alpha', 'Verrou alpha actif — ne peint que sur l’encre existante (cliquer pour désactiver)', () => hooks.onAlphaLock(rec.id)])
      row.classList.add('verrou-alpha')
    }
    // CALQUE DE RÉFÉRENCE (ColorDrop T7) : « Reference » est le mot du handbook ;
    // le badge abrégé de la spec (§ 1.6), et il reste la SORTIE (un clic le défait).
    if (rec.encrage)
      etats.push(['encrage', 'Réf.', 'Calque de référence — le pot de peinture lit ses lignes, même masqué (cliquer pour désactiver)', () => hooks.onEncrage(rec.id)])
    // DRAWING ASSIST (8.5) : « Assisted » est le mot du handbook.
    if (rec.assisted)
      etats.push(['assiste', 'Assisté', 'Dessin assisté — les tracés de ce calque se calent sur le guide (cliquer pour désactiver)', () => hooks.onAssist(rec.id)])
    // Écrêtage EFFECTIF, comme la flèche « ↓ » qui le montre déjà : un drapeau
    // posé sur la rangée du bas n'écrête rien et ne s'annonce pas (`isClipped`,
    // le seul refus est celui de la rangée du bas). Un SOLO ne l'éteint pas :
    // `isClipped` ignore `soloId`. Le calque isolé se montre brut le temps du
    // Solo (`compose`, `clipBaseOf`), mais le drapeau du document reste posé et
    // reprend effet à la sortie — le mot dit l'état du DOCUMENT et en reste la
    // sortie, comme « Verrou alpha » à côté de lui (leçon n°48).
    if (clipArrow)
      etats.push(['ecrete', 'Écrêté', 'Écrêté à l’encre du calque du dessous (cliquer pour désactiver)', () => hooks.onClip(rec.id)])
    /**
     * EFFET RASTER (vague 9, T5) — EXIGÉ par le plan de vague (§6, risque n°1) :
     * un effet raster ne se voit pas dans le panneau autrement, alors qu'il
     * change la physique du calque (rendu à l'échelle de la vue, absent du champ
     * lointain). Le COMPTE quand il y en a plusieurs : un mot muet sur le nombre
     * laisserait croire qu'un seul effet est posé, et le clic (qui les retire
     * TOUS) surprendrait. L'indicateur dit ce que sa sortie fait. Le poser, lui,
     * se fait dans le menu Ajustements, avec son aperçu.
     */
    const fxActifs = stack.fxActifs(rec.id)
    if (fxActifs.length > 0)
      etats.push([
        'effet',
        fxActifs.length > 1 ? `${fxActifs.length} effets` : 'Effet',
        `${stack.fxDescription(rec.id)} — effet${fxActifs.length > 1 ? 's' : ''} RASTER : rendu à l’échelle de la vue, absent de la vue dense (cliquer pour ${fxActifs.length > 1 ? 'les' : 'le'} retirer)`,
        () => hooks.onFxClear(rec.id),
      ])
    let sousLibelle: HTMLDivElement | null = null
    if (etats.length > 0) {
      const sl = document.createElement('div')
      sl.className = 'sous-libelle'
      sl.id = `calque-etats-${rec.id}`
      sousLibelle = sl
      // Chaque mot vit dans un BLOC insécable avec le « · » qui le SUIT : un
      // sous-libellé qui passe à la ligne finit une ligne par « · », il n'en
      // commence jamais une (le séparateur, élément flex à lui seul, tombait au
      // hasard en tête de ligne).
      etats.forEach(([cle, mot, titre, sortie], k) => {
        const bloc = document.createElement('span')
        bloc.className = 'etat-bloc'
        const b = document.createElement('button')
        b.className = 'etat'
        if (!estActif) b.tabIndex = -1
        b.dataset.etat = cle
        b.textContent = mot
        b.title = titre
        b.addEventListener('pointerdown', (e) => {
          e.stopPropagation()
          e.preventDefault()
          // Ce posé a refermé la rangée ouverte qui le porte (T7) : il ne fait que ça.
          if (fermeeAuPose !== null && fermeeAuPose.contains(b)) return
          sortie()
        })
        bloc.append(b)
        if (k < etats.length - 1) {
          const sep = document.createElement('span')
          sep.className = 'sep'
          sep.textContent = '·'
          sep.setAttribute('aria-hidden', 'true')
          bloc.append(sep)
        }
        sl.append(bloc)
      })
    }
    const texte = document.createElement('div')
    texte.className = 'texte'
    texte.append(name)
    if (sousLibelle) texte.append(sousLibelle)
    // LA DESCRIPTION de l'option (T10) : son sous-libellé d'états, « Masqué »
    // (que seule la case dit à l'œil), et le nom de son groupe.
    const decrit: string[] = []
    if (sousLibelle) decrit.push(sousLibelle.id)
    if (!stack.effVisible(rec)) {
      const m = document.createElement('span')
      m.className = 'lecteur'
      m.id = `calque-masque-${rec.id}`
      m.textContent = 'Masqué'
      texte.append(m)
      decrit.push(m.id)
    }
    if (rec.groupId !== undefined && stack.groups.has(rec.groupId)) decrit.push(`calque-groupe-nom-${rec.groupId}`)
    if (decrit.length > 0) row.setAttribute('aria-describedby', decrit.join(' '))
    // Le cadenas DIT l'état à côté de la lettre, comme chez Procreate ; sa
    // sortie est le mot « Verrouillé » du sous-libellé.
    let cadenas: HTMLSpanElement | null = null
    if (rec.locked) {
      cadenas = document.createElement('span')
      cadenas.className = 'cadenas'
      cadenas.title = 'Calque verrouillé'
      cadenas.innerHTML = SVG_CADENAS
    }

    const vis = document.createElement('input')
    vis.type = 'checkbox'
    vis.checked = rec.visible
    vis.title =
      (rec.visible ? 'Masquer le calque' : 'Afficher le calque') +
      ' — alt+clic ou maintenir : Solo'
    vis.setAttribute('aria-label', `Visible — ${rec.name}`)
    if (!estActif) vis.tabIndex = -1
    espaceAuClavier(vis)
    // Solo : alt+clic (convention desktop) OU maintien 450 ms (façon
    // Procreate, valable au clic souris maintenu comme au doigt) ; ni
    // l'un ni l'autre ne bascule la visibilité
    let soloTimer: ReturnType<typeof setTimeout> | null = null
    let soloFired = false
    const soloStop = (): void => {
      if (soloTimer !== null) clearTimeout(soloTimer)
      soloTimer = null
    }
    vis.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      soloFired = false
      // Ce posé a refermé la rangée ouverte qui la porte (T7) : il ne fait que
      // ça — `soloFired` fait rendre à `change` l'état de la case, inchangé.
      if (fermeeAuPose !== null && fermeeAuPose.contains(vis)) {
        soloFired = true
        return
      }
      if (e.altKey) {
        soloFired = true
        hooks.onSolo(rec.id)
        return
      }
      soloTimer = setTimeout(() => {
        soloFired = true
        hooks.onSolo(rec.id)
      }, 450)
    })
    vis.addEventListener('pointerup', soloStop)
    vis.addEventListener('pointerleave', soloStop)
    vis.addEventListener('pointercancel', soloStop)
    vis.addEventListener('change', () => {
      if (soloFired) {
        vis.checked = rec.visible // le Solo n'altère pas la case
        soloFired = false // consommé : la bascule suivante (Espace au clavier) agit
        return
      }
      hooks.onToggleVisible(rec.id)
    })

    const startRename = (): void => {
      annulerMenuDiffere() // le double-clic qui renomme n'ouvre pas le menu
      // Ouvert par F2, ou par « Renommer » d'un menu ouvert au clavier (le focus
      // vient de revenir à la liste) : fini par une TOUCHE, il rend la liste.
      const auClavier = renommageAuClavier || (document.activeElement === rows && listeAuClavier)
      renommageAuClavier = false
      let finiAuClavier = false
      const input = document.createElement('input')
      input.type = 'text'
      input.value = rec.name
      input.maxLength = 24
      input.setAttribute('aria-label', 'Nom du calque')
      input.addEventListener('keydown', (e) => {
        e.stopPropagation()
        if (e.key === 'Enter') {
          finiAuClavier = auClavier
          input.blur()
        }
        if (e.key === 'Escape') {
          finiAuClavier = auClavier
          input.value = rec.name
          input.blur()
        }
      })
      input.addEventListener('pointerdown', (e) => e.stopPropagation())
      input.addEventListener('blur', () => {
        const v = input.value.trim()
        if (v && v !== rec.name) hooks.onRename(rec.id, v)
        else refresh()
        if (finiAuClavier && host.classList.contains('ouvert')) {
          rows.focus({ preventScroll: true })
          marquerClavier(true)
        }
      })
      name.replaceWith(input)
      input.focus()
      input.select()
    }
    name.addEventListener('dblclick', startRename)
    renamers.set(rec.id, startRename)

    // Le clic droit reste l'alias du clic sur la rangée active : même menu, même
    // pose contre la rangée (il ne s'ouvre plus au curseur).
    row.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      e.stopPropagation()
      openMenu(rec.id)
    })

    // clic = activer ; glisser verticalement = réordonner (façon Procreate).
    // Nettoyage STRICT des écouteurs (pointerId filtré + pointercancel) :
    // un drag annulé ne doit jamais laisser un up() fantôme sur window
    // qui réordonnerait des calques à la fin d'un trait (revue hot-path).
    row.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      e.stopPropagation()
      // Ce posé a refermé la rangée ouverte, ELLE (T7) : il ne fait que ça.
      if (fermeeAuPose === row) return
      // Des cases encore là (retour élastique en cours) : hors du fantôme d'un glisser.
      if (!row.classList.contains('ouverte')) row.querySelector(':scope > .balayage')?.remove()
      // Un clic qui REFERME un flottant (menu, menu de groupe, Fusion) ne fait
      // que ça : il n'ouvre pas le menu au relâché — le re-clic sur la rangée
      // du menu le ferme, un clic sur l'active sous Fusion ferme Fusion.
      const etaitActif = rec.id === stack.activeId
      const fermeSeulement = menuAuPose || blendPop.style.display === 'flex'
      const surNom = e.target instanceof Node && name.contains(e.target)
      closeFloats() // naviguer dans les rangées referme les popovers
      // ⌘clic (ou ctrl+clic hors macOS) : sélection SECONDAIRE — le
      // Primary (calque actif) ne se désélectionne pas ainsi
      if (e.metaKey || e.ctrlKey) {
        basculerSecondaire(rec.id)
        return
      }
      // Le BALAYAGE (T7) : la rangée suit le doigt — une écriture de style par
      // mouvement —, puis se décide au lâcher. La rangée refaite sous le geste
      // (un ⌘Z, un calque supprimé) ne décide plus rien : sa surface a disparu.
      let dxBalaye = 0
      const balayage: Balayage = {
        debut: () => {
          poserCases(row, rec.id)
          row.classList.add('balaye')
        },
        suivre: (dx) => {
          dxBalaye = Math.max(-COURSE_BALAYAGE, Math.min(COURSE_BALAYAGE, dx))
          row.style.transform = `translateX(${dxBalaye}px)`
        },
        fin: (sens) => {
          if (row.parentElement !== rows) return
          if (sens === 'gauche') {
            // Les cases ont pu partir sous le geste (2e doigt, panneau fermé
            // puis rouvert) : reposées ici, jamais une rangée ouverte sur un trou.
            poserCases(row, rec.id)
            ouvrir(row)
          } else if (sens === 'droite') {
            basculerSecondaire(rec.id)
            rebondir(rowAnchors.get(rec.id) ?? row, dxBalaye)
          } else rebondir(row, dxBalaye)
        },
      }
      // Le LOT emporté, figé au posé : l'espace se corrige pour lui (C1).
      const lot = inGroup(rec.id) ? groupIds() : null
      // La pastille « +N » de la mini-rangée (A7, T11a) : les calques emportés
      // EN PLUS de celui qu'on tient. Lue par la feuille sur le FANTÔME seul
      // (`.drag-ghost[data-lot]`) — sur la rangée elle-même, l'attribut ne
      // dessine rien.
      if (lot !== null && lot.length > 1) row.dataset.lot = `+${lot.length - 1}`
      else delete row.dataset.lot
      beginRowDrag(
        e,
        row,
        () => {
          // clic simple : Primary + sortie de la sélection multiple
          const hadSel = secondary.size > 0
          secondary.clear()
          hooks.onActivate(rec.id)
          /*
           * LE CLIC SUR LE CALQUE DÉJÀ ACTIF OUVRE SES OPTIONS (A4, Calques T2 —
           * le tap Procreate ; arbitrage § E 1 tranché « comme Procreate »). Ce
           * clic ne faisait rien. C'est le CLIC de `rowdrag`, donc sous son seuil
           * de 6 px : un glisser de réordonnancement ne l'ouvre jamais. Un clic
           * qui active une autre rangée l'active seulement ; un clic qui sort de
           * la sélection multiple n'en fait pas plus (une chose par clic).
           */
          if (hadSel && rec.id === stack.activeId) refresh() // onActivate n'a rien rafraîchi
          else if (etaitActif && !fermeSeulement && rec.id === stack.activeId) {
            if (!surNom) openMenu(rec.id)
            else
              menuDiffere = setTimeout(() => {
                menuDiffere = null
                if (rec.id === stack.activeId && host.classList.contains('ouvert')) openMenu(rec.id)
              }, DELAI_DOUBLE_CLIC_MS)
          }
        },
        (target, c) => {
          if (target < 0) return
          const s = fente(c)
          // glisser une rangée de la sélection multiple = déplacer le LOT
          // (Primary + Secondary, façon Procreate), ordre relatif préservé
          if (lot !== null) {
            hooks.onMoveGroup(lot, placeDuLot(lot, s))
            return
          }
          // Un seul calque : la fente devient son index d'ARRIVÉE (`onMoveTo`
          // retire puis insère) — sous sa place d'origine il ne bouge pas.
          const f = stack.orderIndex(rec.id)
          if (s === f || s === f + 1) return
          hooks.onMoveTo(rec.id, s > f ? s - 1 : s)
        },
        (c) => corrigerCible(c, lot, row, lot === null ? rec.id : null),
        balayage,
      )
    })

    if (clipArrow) row.append(clipArrow)
    row.append(vig, texte)
    if (cadenas) row.append(cadenas)
    row.append(blend, vis)
    return row
  }

  /** Rangée « Fond de canvas » (façon Procreate : Background color tout en
   * bas) : pastille couleur (clic = sélecteur) + œil. Ni draggable, ni
   * renommable, pas de menu contextuel. */
  function makeBackgroundRow(): HTMLDivElement {
    const bg = stack.background
    const row = document.createElement('div')
    row.className = 'rangée fond'
    row.title = 'Couleur de fond — clic : choisir la couleur, case : afficher/masquer'
    // Au clavier (T10) : un bouton, Entrée et Espace le rejouent en tap (main.ts).
    row.setAttribute('role', 'button')
    row.setAttribute('aria-label', 'Couleur de fond — choisir la couleur')
    row.tabIndex = 0
    const vig = document.createElement('div')
    vig.className = 'vignette'
    const sw = document.createElement('div')
    sw.className = 'fond-pastille'
    if (bg.visible) sw.style.background = bg.color
    else sw.classList.add('damier')
    vig.appendChild(sw)
    const name = document.createElement('span')
    name.className = 'nom'
    name.textContent = 'Couleur de fond'
    const vis = document.createElement('input')
    vis.type = 'checkbox'
    vis.checked = bg.visible
    vis.title = bg.visible ? 'Masquer le fond (transparence)' : 'Afficher le fond'
    vis.setAttribute('aria-label', 'Fond visible')
    espaceAuClavier(vis)
    vis.addEventListener('pointerdown', (e) => e.stopPropagation())
    vis.addEventListener('change', () => hooks.onBackgroundToggle())
    row.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      e.stopPropagation()
      closeFloats()
      hooks.onBackgroundPick()
    })
    row.append(vig, name, vis)
    return row
  }

  function refresh(): void {
    // Le bloc de fusion déplié vit DANS `rows` : il sort avant que la liste ne
    // soit vidée (il y retourne plus bas, devant la rangée refaite).
    // Sortir puis réinsérer le bloc lui fait perdre le défilement de ses modes
    // et le focus de son curseur : les deux sont notés ici, rendus plus bas.
    const modesScroll = modeList.scrollTop
    const focusBloc = document.activeElement instanceof HTMLElement && blendPop.contains(document.activeElement) ? document.activeElement : null
    if (blendPop.parentElement === rows) document.body.appendChild(blendPop)
    // Une commande focalisée AU CLAVIER (Tab) meurt avec sa rangée : la case ou
    // la lettre de l'actif, la rangée du fond et sa case (T10). Notée ici, rendue
    // plus bas sur sa jumelle refaite — sinon Espace sur la case envoie le focus
    // au `body`.
    let focusCommande: 'lettre' | 'case' | 'fond' | 'fond-case' | null = null
    {
      const a = document.activeElement
      // Une case : seulement celle atteinte au clavier (`caseClavier`) — après un
      // geste souris, `:focus-visible` peut rester vrai sur elle. Un bouton : le
      // relâché de champs.ts l'a déjà quitté à tout posé extérieur.
      if (a instanceof HTMLInputElement) {
        if (a === caseClavier) focusCommande = pied.contains(a) ? 'fond-case' : rows.contains(a) ? 'case' : null
      } else if (a instanceof HTMLElement && a.matches(':focus-visible')) {
        if (pied.contains(a)) focusCommande = 'fond'
        else if (a !== rows && rows.contains(a) && a.classList.contains('blend')) focusCommande = 'lettre'
      }
    }
    // La rangée ouverte par un balayage ← part avec la liste : la refaite naît fermée.
    ouverte = null
    // Un PINCEMENT en cours (T11a) tient des rangées que la liste va jeter (⌘Z
    // d'une opération de calque, chargement) : il est ANNULÉ, sans fusion — on ne
    // fusionne pas un lot dont on ne montre plus le tassement.
    if (pinceLot !== null) annulerPincement()
    rows.textContent = ''
    blendAnchors.clear()
    rowAnchors.clear()
    groupAnchors.clear()
    rowCanvases.clear()
    groupCanvases.clear()
    ordreListe.length = 0
    renamers.clear()
    gRenamers.clear()
    const list = stack.layers()
    soloChip.style.display = stack.soloId === null ? 'none' : ''
    // sélection secondaire : purge des ids disparus et du Primary (il ne
    // peut pas être Secondary), puis chip d'état
    for (const id of [...secondary]) {
      if (id === stack.activeId || !list.some((l) => l.id === id)) secondary.delete(id)
    }
    const nSel = secondary.size + 1
    lotBtn.classList.toggle('multi', secondary.size > 0)
    if (secondary.size === 0) {
      lotBtn.innerHTML = SVG_CHEVRON
      lotBtn.title = 'Menu des calques sélectionnés (⌘clic sur une autre rangée pour en choisir plusieurs)'
      lotBtn.setAttribute('aria-label', 'Menu des calques sélectionnés')
    } else {
      lotBtn.textContent = String(nSel)
      lotBtn.title = `${nSel} calques sélectionnés — menu du lot (fusionner, grouper, dupliquer, supprimer, tout désélectionner)`
      lotBtn.setAttribute('aria-label', lotBtn.title)
    }
    // éviction des vignettes de calques disparus (pas de fuite lente)
    for (const id of [...thumbCache.keys()]) {
      if (!list.some((l) => l.id === id)) thumbCache.delete(id)
    }
    // idem pour les composites de groupes dissous
    for (const gid of [...groupThumbCache.keys()]) {
      if (!stack.groups.has(gid)) groupThumbCache.delete(gid)
    }
    // haut → bas ; l'entête d'un groupe s'émet au premier membre rencontré
    // (le plus HAUT), les membres suivent indentés — repliés = absents
    const emitted = new Set<number>()
    for (let i = list.length - 1; i >= 0; i--) {
      const rec = list[i]!
      const gid = rec.groupId
      const g = gid !== undefined ? stack.groups.get(gid) : undefined
      if (g) {
        if (!emitted.has(g.id)) {
          emitted.add(g.id)
          rows.appendChild(makeGroupRow(g, stack.membersOf(g.id)))
        }
        if (g.collapsed) continue
      }
      rows.appendChild(makeRow(rec, list.length - 1 - i, list.length))
      ordreListe.push(rec.id)
    }
    // L'option courante de la liste = le calque actif, gardé en vue au clavier
    // (absent si un groupe replié le cache : la liste n'annonce alors rien).
    const actifRangee = rowAnchors.get(stack.activeId)
    if (actifRangee) rows.setAttribute('aria-activedescendant', actifRangee.id)
    else rows.removeAttribute('aria-activedescendant')
    if (actifRangee && listeAuClavier && document.activeElement === rows) actifRangee.scrollIntoView({ block: 'nearest' })
    // Le fond va au PIED, hors du défilement (T9, déplacement B).
    pied.textContent = ''
    pied.appendChild(makeBackgroundRow())
    if (focusCommande !== null) {
      const fond = pied.querySelector<HTMLElement>('.rangée.fond')
      const cible =
        focusCommande === 'fond'
          ? fond
          : focusCommande === 'fond-case'
            ? fond?.querySelector<HTMLElement>('input')
            : actifRangee?.querySelector<HTMLElement>(focusCommande === 'lettre' ? '.blend' : 'input[type=checkbox]')
      cible?.focus({ preventScroll: true })
      // La jumelle refaite reprend le rôle de case clavier, quoi qu'ait relevé son `focus`.
      if (cible instanceof HTMLInputElement && document.activeElement === cible) caseClavier = cible
    }
    addBtn.disabled = list.length >= MAX_LAYERS
    addBtn.title =
      list.length >= MAX_LAYERS
        ? `Plafond de ${MAX_LAYERS} calques atteint`
        : 'Nouveau calque (au-dessus du calque actif)'
    // Les menus d'options suivent leur rangée refaite, et le document : coches,
    // entrées possibles (un ⌘Z sous le menu ouvert).
    if (menu.style.display === 'block') {
      refreshMenu()
      placementMenu.actualiser()
    }
    if (gmenu.style.display === 'block') {
      refreshGroupMenu()
      if (gmenu.style.display === 'block') placementGroupMenu.actualiser()
    }
    if (lotMenu.style.display === 'block') {
      refreshLotMenu()
      placementLotMenu.actualiser()
    }
    // Le bloc de fusion retourne devant SA rangée refaite ; plus de rangée (calque
    // supprimé, groupe replié dessus) : il se replie.
    if (blendPop.style.display === 'flex') {
      if (poserBlend()) {
        refreshBlendPop()
        modeList.scrollTop = modesScroll
        if (focusBloc !== null && focusBloc.isConnected) focusBloc.focus({ preventScroll: true })
      } else replierBlend()
    }
  }

  function drawThumb(layerId: number, source: CanvasImageSource): void {
    let cache = thumbCache.get(layerId)
    if (!cache) {
      cache = document.createElement('canvas')
      cache.width = THUMB_W
      cache.height = THUMB_H
      thumbCache.set(layerId, cache)
    }
    const cctx = cache.getContext('2d')!
    cctx.clearRect(0, 0, THUMB_W, THUMB_H)
    cctx.drawImage(source, 0, 0, THUMB_W, THUMB_H)
    const cv = rowCanvases.get(layerId)
    if (cv) {
      const ctx = cv.getContext('2d')!
      ctx.clearRect(0, 0, THUMB_W, THUMB_H)
      ctx.drawImage(cache, 0, 0)
    }
  }

  /** Vignette de GROUPE REPLIÉ (composite fourni par updateGroupThumbs).
   * Identique à drawThumb, clefée par id de groupe. */
  function drawGroupThumb(gid: number, source: CanvasImageSource): void {
    let cache = groupThumbCache.get(gid)
    if (!cache) {
      cache = document.createElement('canvas')
      cache.width = THUMB_W
      cache.height = THUMB_GROUPE_H
      groupThumbCache.set(gid, cache)
    }
    const cctx = cache.getContext('2d')!
    cctx.clearRect(0, 0, THUMB_W, THUMB_GROUPE_H)
    cctx.drawImage(source, 0, 0, THUMB_W, THUMB_GROUPE_H)
    const cv = groupCanvases.get(gid)
    if (cv) {
      const ctx = cv.getContext('2d')!
      ctx.clearRect(0, 0, THUMB_W, THUMB_GROUPE_H)
      ctx.drawImage(cache, 0, 0)
    }
  }

  refresh()
  return { refresh, drawThumb, drawGroupThumb, layerSelect, fermeAuPose: () => lsFermeAuPose }
}
