import type { BlendKind, LayerGroup, LayerRec, LayerStack } from './layers'
import { MAX_LAYERS, VIGNETTE_H, VIGNETTE_W } from './layers'
import { installRowDrag } from './rowdrag'
import { placerPanneau } from './placement'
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
  onToggleVisible(id: number): void
  onRename(id: number, name: string): void
  onActivate(id: number): void
  onDuplicate(id: number): void
  /** `dessinerDansLaCible` : réservé à `brouillon.valider` de l'API (voir
   * `layerOps.onMergeDown`) — le panneau ne le passe jamais. */
  onMergeDown(id: number, o?: { dessinerDansLaCible?: boolean }): void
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
  // ——— tranche 3D : groupes (dossiers Procreate) ———
  /** Crée un groupe à partir des calques donnés (réordonnés contigus). */
  onGroupCreate(ids: number[]): void
  /** Dissout le groupe : les calques restent, les liens partent. */
  onGroupDissolve(gid: number): void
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

export function installLayerPanel(
  stack: LayerStack,
  hooks: LayerPanelHooks,
): {
  refresh(): void
  drawThumb(layerId: number, source: CanvasImageSource): void
  drawGroupThumb(gid: number, source: CanvasImageSource): void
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
   * LE CHEVRON DU TITRE (bloc 7, Calques T1) — la pastille ronde de Procreate,
   * VISUELLE en T1 : le menu de lot qu'elle ouvrira est la T6. Grise et
   * désactivée tant qu'aucun calque secondaire n'est choisi (son infobulle dit
   * comment l'allumer : pas de bouton muet, leçon n°64) ; bleue et CHIFFRÉE dès
   * la sélection multiple, et alors elle EST la sortie de cette sélection — un
   * clic désélectionne tout. Elle remplace la pilule « Sélection : N —
   * annuler » sans perdre ni l'indicateur ni la sortie (règle UX de Reda) ;
   * « Tout désélectionner » du menu de lot prendra le relais en T6.
   */
  const lotBtn = document.createElement('button')
  lotBtn.className = 'lot'
  lotBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    if (secondary.size === 0) return
    secondary.clear()
    refresh()
  })
  // « Grouper » : visible dès qu'une sélection multiple existe — le geste
  // Procreate (Group sur la sélection). Le groupe se forme à la place du
  // membre le plus haut, les autres remontent se coller dessous. Elle RESTE
  // jusqu'à la T6 (Calques T1) : c'est la seule voie pour grouper une
  // sélection quelconque, et son entrée de menu de lot n'existe pas encore.
  const groupChip = document.createElement('button')
  groupChip.className = 'sel-chip'
  groupChip.textContent = 'Grouper'
  groupChip.style.display = 'none'
  groupChip.title = 'Réunir les calques sélectionnés dans un groupe (dossier)'
  groupChip.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    e.preventDefault()
    const ids = groupIds()
    secondary.clear()
    hooks.onGroupCreate(ids)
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
  header.append(title, lotBtn, groupChip, soloChip, addBtn)

  const rows = document.createElement('div')
  rows.className = 'rangées'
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

  // ——— popover blend + opacité (ouvert par la lettre, façon Procreate) ———
  let blendFor = -1
  // « Opacité ····· 65 % » (T3a) : le libellé et sa valeur sur une ligne, la
  // valeur posée seule par `poserValeur` — le libellé ne s'écrit qu'une fois.
  const opLabel = document.createElement('div')
  opLabel.className = 'libelle'
  const opNom = document.createElement('span')
  opNom.className = 'ui-libelle'
  opNom.textContent = 'Opacité'
  const opVal = document.createElement('span')
  opVal.className = 'ui-valeur'
  opLabel.append(opNom, opVal)
  const opSlider = document.createElement('input')
  opSlider.type = 'range'
  opSlider.min = '0.05'
  opSlider.max = '1'
  opSlider.step = '0.05'
  opSlider.title = 'Opacité du calque'
  // A86 : le départ d'un réglage se lit au MODÈLE au premier `input` du geste,
  // AVANT que `onOpacityLive` ne l'écrive — pas au `pointerdown`, que le
  // clavier ne produit pas (chaque flèche = `input` + `change` : la 2ᵉ partait
  // d'une valeur périmée et ⌘Z sautait un cran). Désarmé à chaque `change`,
  // à chaque appui (un glissé revenu à son départ n'émet pas de `change`) et
  // à l'ouverture du popover.
  let opFrom: number | null = null
  opSlider.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    opFrom = null
  })
  opSlider.addEventListener('input', () => {
    const v = Number(opSlider.value)
    if (opFrom === null) opFrom = stack.layers().find((l) => l.id === blendFor)?.opacity ?? v
    poserValeur(opVal, `${Math.round(v * 100)} %`)
    hooks.onOpacityLive(blendFor, v)
  })
  opSlider.addEventListener('change', () => {
    const v = Number(opSlider.value)
    const from = opFrom ?? v
    opFrom = null
    if (v !== from) hooks.onOpacityCommit(blendFor, from, v)
  })
  const modeBtns: Array<[BlendKind, HTMLButtonElement]> = []
  blendPop.append(opLabel, opSlider)
  const modeList = document.createElement('div')
  modeList.className = 'modes panneau-corps'
  for (const [groupe, modes] of BLEND_GROUPS) {
    if (groupe) {
      const h = document.createElement('div')
      h.className = 'groupe'
      h.textContent = groupe
      modeList.appendChild(h)
    }
    for (const [value, lettre, label] of modes) {
      const b = document.createElement('button')
      b.className = 'mode'
      // Le nom seul, comme Procreate ; la lettre de la rangée du calque reste
      // lisible au survol, pour relier la pastille à son mode.
      b.textContent = label
      b.title = `${label} — « ${lettre} » sur la rangée du calque`
      b.addEventListener('pointerdown', (e) => {
        e.stopPropagation()
        e.preventDefault()
        const rec = stack.layers().find((l) => l.id === blendFor)
        if (rec && rec.blend !== value) hooks.onBlend(blendFor, rec.blend, value)
        refreshBlendPop()
      })
      modeList.appendChild(b)
      modeBtns.push([value, b])
    }
  }
  blendPop.appendChild(modeList)
  blendPop.addEventListener('pointerdown', (e) => e.stopPropagation())
  /**
   * FUSION SE POSE CONTRE LE PANNEAU, ET POINTE SA LETTRE (bloc 7, T2). Même
   * haut que le panneau Calques (retour Reda : les deux modaux s'alignent),
   * collée à lui du côté LIBRE — à gauche en droitier, à droite en gaucher, où
   * elle s'ouvrait à x = −200 —, bornée à la fenêtre. Sa pointe vise la lettre
   * qui l'a ouverte. Ouverte en `flex` : la liste des modes est le corps qui
   * cède et défile, l'opacité reste en tête.
   */
  const placementBlend = placerPanneau(blendPop, {
    ancre: () => blendAnchors.get(blendFor) ?? null,
    appui: () => host,
    cote: () => (document.documentElement.dataset.main === 'gauche' ? 'droite' : 'gauche'),
    align: 'debut',
    pointe: true,
    ouvert: () => blendPop.style.display === 'flex',
  })
  // La liste défile sous la lettre visée : la pointe la suit (un rAF par lot).
  rows.addEventListener('scroll', () => placementBlend.demander(), { passive: true })
  let menuPoint = { x: 0, y: 0 }
  const placementMenu = placerPanneau(menu, {
    ancre: () => menuPoint,
    cote: 'libre',
    ouvert: () => menu.style.display === 'block',
  })

  function refreshBlendPop(): void {
    const rec = stack.layers().find((l) => l.id === blendFor)
    if (!rec) return
    poserValeur(opVal, `${Math.round(rec.opacity * 100)} %`)
    opSlider.value = String(rec.opacity)
    for (const [value, b] of modeBtns) b.classList.toggle('actif', rec.blend === value)
  }

  function openBlendPop(id: number): void {
    // re-cliquer la même lettre = FERMER (aller-retour simple)
    if (blendPop.style.display === 'flex' && blendFor === id) {
      blendPop.style.display = 'none'
      placementBlend.liberer()
      return
    }
    blendFor = id
    opFrom = null // un geste interrompu ne prête pas son départ au calque suivant
    blendPop.style.display = 'flex'
    refreshBlendPop()
    placementBlend.actualiser()
  }

  const closeFloats = (): void => {
    blendPop.style.display = 'none'
    placementBlend.liberer()
    menu.style.display = 'none'
    placementMenu.liberer()
    const gm = document.getElementById('groupe-menu')
    if (gm) {
      gm.style.display = 'none'
      placementGroupMenu.liberer()
    }
  }
  // Échap ferme toujours ce qui flotte
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeFloats()
  })
  // replier le panneau Calques (touche L, bouton) referme AUSSI ses
  // satellites — jamais de modal de fusion orphelin (retour Reda)
  new MutationObserver(() => {
    if (!host.classList.contains('ouvert')) closeFloats()
  }).observe(host, { attributes: true, attributeFilter: ['class'] })

  // ——— menu contextuel (clic droit) — options de calque façon Procreate ———
  let menuFor = -1
  /** Déclencheurs de renommage inline par calque (posés par makeRow). */
  const renamers = new Map<number, () => void>()
  const menuItem = (label: string, fn: (id: number) => void): HTMLButtonElement => {
    const b = document.createElement('button')
    b.textContent = label
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      menu.style.display = 'none'
      placementMenu.liberer()
      fn(menuFor)
    })
    menu.appendChild(b)
    return b
  }
  menuItem('Renommer', (id) => renamers.get(id)?.())
  const dupBtn = menuItem('Dupliquer', (id) => hooks.onDuplicate(id))
  const mergeBtn = menuItem('Fusionner vers le bas', (id) => hooks.onMergeDown(id))
  // Combine Down de Procreate : réunit ce calque et celui du dessous dans
  // un GROUPE (rien n'est fusionné — l'alternative sans perte)
  const combineBtn = menuItem('Combiner vers le bas (groupe)', (id) => {
    const below = stack.layers()[stack.orderIndex(id) - 1]
    if (below) hooks.onGroupCreate([below.id, id])
  })
  combineBtn.title = 'Réunir ce calque et celui du dessous dans un groupe — sans fusionner'
  const lockBtn = menuItem('Verrou alpha', (id) => hooks.onAlphaLock(id))
  // Verrou de calque (T15) : la SECONDE entrée du menu, à côté de l'Alpha Lock
  // dont il ne faut surtout pas qu'il se confonde — l'un dit OÙ l'encre se
  // dépose, l'autre dit SI le calque accepte quoi que ce soit.
  const verrouBtn = menuItem('Verrouiller', (id) => hooks.onLayerLock(id))
  lockBtn.title = 'Ne peindre que sur l’encre déjà posée du calque'
  const clipBtn = menuItem('Masque d’écrêtage', (id) => hooks.onClip(id))
  clipBtn.title =
    'Écrête ce calque à l’encre du calque en dessous (façon Procreate) — indisponible sur la rangée du bas'
  const fillBtn = menuItem('Remplir le calque', (id) => hooks.onFill(id))
  fillBtn.title =
    'Remplit de la couleur courante — verrou alpha actif : recolore l’encre existante, sinon remplit la vue'
  menuItem('Solo — afficher seul (re-cliquer : sortir)', (id) => hooks.onSolo(id))
  // AVANT les deux destructives : l'ordre du menu va du moins au plus
  // destructif, et prendre le contenu d'un calque ne détruit rien. Jamais
  // grisé sur un calque verrouillé — un bouton éteint sans un mot est un refus
  // muet (leçon n°64) ; il reste cliquable et l'hôte DIT pourquoi.
  const selBtn = menuItem('Sélectionner le contenu', (id) => hooks.onSelectContents(id))
  selBtn.title = 'Sélectionne tous les traits de ce calque, bandes de gomme comprises — le calque devient actif'
  menuItem('Vider le calque', (id) => hooks.onClear(id))
  const delBtn = menuItem('Supprimer', (id) => {
    // clic droit sur un calque de la sélection multiple : tout supprimer
    // en UN pas d'undo ; sinon, suppression simple
    if (inGroup(id)) {
      const ids = groupIds()
      secondary.clear()
      hooks.onDeleteMany(ids)
    } else hooks.onDelete(id)
  })
  menu.addEventListener('pointerdown', (e) => e.stopPropagation())

  // ——— menu contextuel des GROUPES (3D) ———
  const gmenu = document.createElement('div')
  gmenu.id = 'groupe-menu'
  document.body.appendChild(gmenu)
  let groupMenuPoint = { x: 0, y: 0 }
  const placementGroupMenu = placerPanneau(gmenu, {
    ancre: () => groupMenuPoint,
    cote: 'libre',
    ouvert: () => gmenu.style.display === 'block',
  })
  let gmenuFor = -1
  const gRenamers = new Map<number, () => void>()
  const gmenuItem = (label: string, fn: (gid: number) => void): HTMLButtonElement => {
    const b = document.createElement('button')
    b.textContent = label
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
      gmenu.style.display = 'none'
      placementGroupMenu.liberer()
      fn(gmenuFor)
    })
    gmenu.appendChild(b)
    return b
  }
  gmenuItem('Renommer', (gid) => gRenamers.get(gid)?.())
  gmenuItem('Dissoudre le groupe', (gid) => hooks.onGroupDissolve(gid))
  const gDelBtn = gmenuItem('Supprimer le groupe', (gid) => {
    const ms = stack.membersOf(gid)
    secondary.clear()
    hooks.onDeleteMany(ms)
  })
  gmenu.addEventListener('pointerdown', (e) => e.stopPropagation())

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

  /** Entête de groupe (dossier Procreate) : vignette (repliée : composite des
   * membres, cf. updateGroupThumbs), nom · compte, chevron plier/déplier, œil.
   * À l'échelle de Procreate (A6, Calques T1) : 40 px, sans fond à elle, le
   * chevron dans la colonne de la lettre — un groupe n'a pas de mode de fusion,
   * la colonne est libre et le chevron s'y aligne de rangée en rangée. */
  function makeGroupRow(g: LayerGroup, members: number[]): HTMLDivElement {
    const row = document.createElement('div')
    row.className = 'rangée groupe'
    if (!g.visible) row.classList.add('masque')
    const top = members[members.length - 1]!
    // drop sur l'entête = juste AU-DESSUS du bloc (jamais dedans)
    row.dataset.stack = String(stack.orderIndex(top))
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
      gDelBtn.textContent = `Supprimer le groupe (${members.length} calques)`
      gDelBtn.disabled = members.length >= stack.count()
      groupMenuPoint = { x: e.clientX, y: e.clientY }
      gmenu.style.display = 'block'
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
        (target) => {
          if (target >= 0) hooks.onMoveGroup(members, target)
        },
      )
    })

    row.append(vig, name, arrow, vis)
    return row
  }

  function makeRow(rec: LayerRec, displayIndex: number, total: number): HTMLDivElement {
    const row = document.createElement('div')
    row.className = 'rangée'
    row.dataset.stack = String(total - 1 - displayIndex)
    if (rec.id === stack.activeId) row.classList.add('actif')
    if (secondary.has(rec.id)) row.classList.add('secondaire')
    if (!stack.effVisible(rec)) row.classList.add('masque')
    if (rec.groupId !== undefined && stack.groups.has(rec.groupId)) row.classList.add('membre')
    row.title =
      'Clic : activer — ⌘clic : sélection multiple — glisser : réordonner — double-clic nom : renommer — clic droit : options'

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
    name.textContent = rec.name

    const blend = document.createElement('button')
    blend.className = 'blend'
    blendAnchors.set(rec.id, blend)
    blend.textContent = BLENDS.find(([v]) => v === rec.blend)?.[1] ?? 'N'
    blend.title = 'Mode de fusion et opacité du calque'
    blend.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      e.preventDefault()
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
    if (stack.soloId === rec.id)
      etats.push(['solo', 'Solo', 'Solo actif — ce calque est affiché seul (cliquer pour tout réafficher)', () => hooks.onSolo(rec.id)])
    if (rec.locked)
      etats.push(['verrou', 'Verrouillé', 'Calque verrouillé — rien ne s’y dessine, ni ne s’y sélectionne (cliquer pour déverrouiller)', () => hooks.onLayerLock(rec.id)])
    if (rec.alphaLock) {
      etats.push(['alpha', 'Verrou alpha', 'Verrou alpha actif — ne peint que sur l’encre existante (cliquer pour désactiver)', () => hooks.onAlphaLock(rec.id)])
      row.classList.add('verrou-alpha')
    }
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
        b.dataset.etat = cle
        b.textContent = mot
        b.title = titre
        b.addEventListener('pointerdown', (e) => {
          e.stopPropagation()
          e.preventDefault()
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
        return
      }
      hooks.onToggleVisible(rec.id)
    })

    const startRename = (): void => {
      const input = document.createElement('input')
      input.type = 'text'
      input.value = rec.name
      input.maxLength = 24
      input.addEventListener('keydown', (e) => {
        e.stopPropagation()
        if (e.key === 'Enter') input.blur()
        if (e.key === 'Escape') {
          input.value = rec.name
          input.blur()
        }
      })
      input.addEventListener('pointerdown', (e) => e.stopPropagation())
      input.addEventListener('blur', () => {
        const v = input.value.trim()
        if (v && v !== rec.name) hooks.onRename(rec.id, v)
        else refresh()
      })
      name.replaceWith(input)
      input.focus()
      input.select()
    }
    name.addEventListener('dblclick', startRename)
    renamers.set(rec.id, startRename)

    row.addEventListener('contextmenu', (e) => {
      e.preventDefault()
      e.stopPropagation()
      menuFor = rec.id
      const multi = inGroup(rec.id)
      delBtn.disabled = total <= 1
      delBtn.textContent = multi ? `Supprimer la sélection (${groupIds().length})` : 'Supprimer'
      dupBtn.disabled = total >= MAX_LAYERS
      mergeBtn.disabled = displayIndex >= total - 1 // rangée du bas : rien dessous
      combineBtn.disabled = displayIndex >= total - 1 || stack.groupOf(rec.id) !== null
      lockBtn.textContent = rec.alphaLock ? 'Verrou alpha ✓ (désactiver)' : 'Verrou alpha'
      verrouBtn.textContent = rec.locked ? 'Verrouiller ✓ (déverrouiller)' : 'Verrouiller'
      clipBtn.disabled = displayIndex >= total - 1 // rangée du bas : pas de base
      clipBtn.textContent = rec.clip ? 'Masque d’écrêtage ✓ (désactiver)' : 'Masque d’écrêtage'
      fillBtn.textContent = rec.alphaLock ? 'Remplir l’encre (verrou alpha)' : 'Remplir le calque'
      // LE DÉBORD SE MESURE, IL NE SE DEVINE PAS (les constantes 190 × 210
      // mentaient dès la 11ᵉ entrée) : la pose commune lit la taille RÉELLE, à
      // une pose neutre d'abord — sans largeur fixe, le menu se replierait à
      // son ancienne place —, puis le borne à la fenêtre (bloc 7, T2).
      menuPoint = { x: e.clientX, y: e.clientY }
      menu.style.display = 'block'
      placementMenu.actualiser()
    })

    // clic = activer ; glisser verticalement = réordonner (façon Procreate).
    // Nettoyage STRICT des écouteurs (pointerId filtré + pointercancel) :
    // un drag annulé ne doit jamais laisser un up() fantôme sur window
    // qui réordonnerait des calques à la fin d'un trait (revue hot-path).
    row.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      e.stopPropagation()
      closeFloats() // naviguer dans les rangées referme les popovers
      // ⌘clic (ou ctrl+clic hors macOS) : sélection SECONDAIRE — le
      // Primary (calque actif) ne se désélectionne pas ainsi
      if (e.metaKey || e.ctrlKey) {
        if (rec.id !== stack.activeId) {
          if (secondary.has(rec.id)) secondary.delete(rec.id)
          else secondary.add(rec.id)
          refresh()
        }
        return
      }
      beginRowDrag(
        e,
        row,
        () => {
          // clic simple : Primary + sortie de la sélection multiple
          const hadSel = secondary.size > 0
          secondary.clear()
          hooks.onActivate(rec.id)
          if (hadSel && rec.id === stack.activeId) refresh() // onActivate n'a rien rafraîchi
        },
        (target) => {
          // cible = la rangée affichée la plus proche (dropTargetIndex, INCHANGÉ)
          if (target < 0 || target === total - 1 - displayIndex) return
          // glisser une rangée de la sélection multiple = déplacer le LOT
          // (Primary + Secondary, façon Procreate), ordre relatif préservé
          if (inGroup(rec.id)) hooks.onMoveGroup(groupIds(), target)
          else hooks.onMoveTo(rec.id, target)
        },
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
    rows.textContent = ''
    blendAnchors.clear()
    rowCanvases.clear()
    groupCanvases.clear()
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
    lotBtn.disabled = secondary.size === 0
    lotBtn.classList.toggle('multi', secondary.size > 0)
    if (secondary.size === 0) {
      lotBtn.innerHTML = SVG_CHEVRON
      lotBtn.title = 'Sélection multiple : ⌘clic sur une autre rangée'
      lotBtn.setAttribute('aria-label', 'Aucune sélection multiple')
    } else {
      lotBtn.textContent = String(nSel)
      lotBtn.title = `${nSel} calques sélectionnés — cliquer pour tout désélectionner`
      lotBtn.setAttribute('aria-label', lotBtn.title)
    }
    groupChip.style.display = secondary.size === 0 ? 'none' : ''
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
    }
    // Le fond va au PIED, hors du défilement (T9, déplacement B).
    pied.textContent = ''
    pied.appendChild(makeBackgroundRow())
    addBtn.disabled = list.length >= MAX_LAYERS
    addBtn.title =
      list.length >= MAX_LAYERS
        ? `Plafond de ${MAX_LAYERS} calques atteint`
        : 'Nouveau calque (au-dessus du calque actif)'
    if (blendPop.style.display === 'flex') {
      refreshBlendPop()
      // Les rangées viennent d'être refaites : la lettre visée est un nouvel
      // élément, et elle a pu bouger sans que rien ne change de taille.
      placementBlend.actualiser()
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
  return { refresh, drawThumb, drawGroupThumb }
}
