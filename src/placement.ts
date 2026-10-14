/**
 * PLACEMENT DES PANNEAUX (bloc 7, T2 — « tout panneau tient dans l'écran »).
 *
 * Avant cette tranche, chaque panneau se posait par une cote figée de la
 * feuille (`top: 52px; right: 176px`…) ou par trois lignes de calcul écrites
 * chez lui, et aucun ne savait ni d'où il venait ni où finissait la fenêtre.
 * Mesuré au banc de la phase A : la bibliothèque à 24 brosses perso sortait de
 * 10 px par le bas, la Fusion d'un gaucher s'ouvrait à x = −200, les Guides en
 * texte 160 % finissaient 147 px sous la fenêtre, et seuls les Calques
 * portaient la pointe qui relie un panneau à son bouton.
 *
 * UNE règle, écrite ici une fois, pour tous :
 *  · le panneau se POSE contre son ancre — sous l'icône de la barre haute,
 *    au-dessus du bouton de la barre de sélection, à côté du panneau qui
 *    l'ouvre, au point du clic droit — puis se BORNE à la fenêtre, 8 px de
 *    marge sur chaque bord ;
 *  · sa hauteur est plafonnée à la place qui reste (`--pose-max-h`, en unité
 *    de SA boîte : border-box ou content-box, c'est la boîte RENDUE qui doit
 *    tenir). La feuille l'applique sous `[data-pose]`, et un panneau qui porte
 *    déjà son propre plafond (les 76 vh du Texte, les 280 px de la liste du
 *    QuickMenu) le combine par `min()` : la pose ne le relève jamais ;
 *  · ce qui dépasse défile DEDANS : le corps (`.panneau-corps`) est le seul à
 *    défiler, l'en-tête et les onglets restent des frères fixes. La coquille ne
 *    défile jamais — sa pointe vit hors de sa boîte et serait écrêtée ;
 *  · la POINTE (comme Procreate) vise le centre réel du bouton, recalculé à
 *    chaque pose : elle suit donc le miroir gaucher sans aucune cote figée.
 *    Un bouton sorti de la partie visible (la lettre d'un calque défilé) n'est
 *    plus visé : la pointe s'efface plutôt que de montrer le vide.
 *
 * HORS DU CHEMIN POINTEUR→PIXEL, et c'est tenu par construction : rien ici
 * n'écoute le canvas. Les lectures de layout d'une pose suivent un événement
 * d'interface (ouverture, redimensionnement du panneau, de sa barre ou de la
 * fenêtre, bascule de main) ; les signaux d'observateurs sont regroupés dans UN
 * rAF ponctuel, jamais périodique.
 *
 * L'INVARIANT ANTI-BOUCLE, et c'est lui qui compte : la pose calcule d'abord ce
 * qu'elle veut, puis n'écrit QUE ce qui diffère. La pose qui suit sa propre pose
 * n'écrit donc rien — aucune mutation, aucun changement de taille, et les
 * ResizeObserver se taisent. Aucune mesure ne passe par une pose neutre : un
 * menu sans largeur fixe se mesure à `max-content` (feuille), pas en le
 * déplaçant. Et rien ici n'observe `style` ni `data-pointe` d'un panneau posé :
 * ce sont les écritures de la pose elle-même. `banc:panneaux` le compte (0
 * mutation de pose sur 30 frames de repos, 0 pose pendant un trait).
 */

/** De quel côté de son ancre le panneau se pose. `libre` : au point donné
 * (menu contextuel, fenêtre déplacée à la main), sans pointe. */
export type Cote = 'bas' | 'haut' | 'gauche' | 'droite' | 'libre'

export interface Point {
  x: number
  y: number
}

export interface OptionsPlacement {
  /** Ce qui OUVRE le panneau : le bouton (sa pointe le vise) ou le point du
   * clic. `null`, ou un bouton qui n'est pas rendu : le panneau reste où il
   * est, seulement borné à la fenêtre et sans pointe. */
  ancre: () => Element | Point | null
  /** La boîte CONTRE laquelle il se pose, quand ce n'est pas l'ancre : Fusion
   * se pose contre le panneau Calques (retour Reda : les deux s'alignent) et
   * pointe la lettre qui l'a ouverte. Par défaut, l'ancre. */
  appui?: () => Element | null
  cote: Cote | (() => Cote)
  /** `centre` (défaut) : centré sur l'appui, puis borné. `debut` : aligné sur
   * son bord haut (côtés gauche/droite) ou gauche (côtés bas/haut). `ancre`
   * (côtés gauche/droite) : posé contre l'APPUI mais centré sur la hauteur de
   * l'ANCRE — le menu d'options d'un calque sort du bord du panneau à la
   * hauteur de SA rangée (Calques T2) ; comme `debut`, jamais au-dessus du
   * haut de l'appui. */
  align?: 'centre' | 'debut' | 'ancre'
  /** Dessiner la pointe vers l'ancre (`data-pointe` + `--pointe-x/y`, feuille
   * de `index.html`). Seulement quand l'ancre est un bouton. */
  pointe?: boolean
  /** Le panneau est-il ouvert ? Lu par les observateurs avant toute mesure :
   * fermé, rien ne se lit ni ne s'écrit. */
  ouvert: () => boolean
}

/**
 * LA SONDE DU BANC (`__encre.placement`) : poses jouées et écritures faites,
 * depuis le chargement. Un incrément par pose, un par mutation effective
 * (libération comprise), rien par frame ni par pointeur — c'est ce qui
 * permet à `banc:panneaux` de prouver qu'un trait ne déclenche AUCUNE pose et
 * qu'un panneau au repos n'écrit plus rien.
 */
export const sondePlacement = { poses: 0, ecritures: 0 }

/** Marge à chaque bord de la fenêtre, et jeu entre le panneau et son ancre. */
const MARGE = 8
const ECART = 8
/** Base de la pointe (16 × 8, cf. `[data-pointe]::before`) et retrait qui la
 * garde hors de l'arrondi des coins (`--rayon` vaut 14). */
const POINTE = 16
const POINTE_RETRAIT = 12

/** Ce que la pose écrit, rendu à la feuille quand le panneau se ferme.
 * Un panneau libre mémorise sa position dans son modèle, avant la libération. */
const PROPRIETES = ['left', 'top', 'right', 'bottom', 'transform', '--pose-max-h', '--pose-max-w', '--pointe-x', '--pointe-y']

/** La fenêtre VISIBLE, en px CSS du viewport de mise en page (celui des
 * `getBoundingClientRect`) : le pincement de zoom la décale de son offset. */
function fenetre(): { x: number; y: number; w: number; h: number } {
  const v = window.visualViewport
  if (v === null) return { x: 0, y: 0, w: innerWidth, h: innerHeight }
  return { x: v.offsetLeft, y: v.offsetTop, w: v.width, h: v.height }
}

const borne = (v: number, min: number, max: number): number => Math.max(min, Math.min(v, max))
/** Au centième de px : deux poses identiques écrivent la même chaîne. */
const px = (v: number): string => `${Math.round(v * 100) / 100}px`
/** Position entière à l'intérieur des bornes : arrondir au bord droit vers
 * l'extérieur ferait perdre la marge. Si l'intervalle est subpixel, le garder. */
const position = (v: number, min: number, max: number): number =>
  Math.ceil(min) <= Math.floor(max) ? borne(Math.round(v), Math.ceil(min), Math.floor(max)) : borne(v, min, max)

/** Borne un rectangle w × h posé en (x, y) à la fenêtre, marge comprise. Sans
 * lecture de layout : c'est ce qu'appelle le glissement de la fenêtre Couleurs
 * à chaque mouvement, avec la taille mémorisée au posé. */
export function bornesPanneau(x: number, y: number, w: number, h: number): Point {
  const v = fenetre()
  return {
    x: borne(x, v.x + MARGE, v.x + v.w - MARGE - w),
    y: borne(y, v.y + MARGE, v.y + v.h - MARGE - h),
  }
}

/** Le CENTRE du bouton est-il dans la partie visible de tout ce qui l'écrête
 * (la liste des calques qui défile sous la lettre de Fusion) ? */
function centreVisible(e: Element, c: DOMRect): boolean {
  const cx = (c.left + c.right) / 2
  const cy = (c.top + c.bottom) / 2
  for (let a = e.parentElement; a !== null && a !== document.body; a = a.parentElement) {
    const s = getComputedStyle(a)
    if (s.overflowX === 'visible' && s.overflowY === 'visible') continue
    const r = a.getBoundingClientRect()
    const l = r.left + a.clientLeft
    const t = r.top + a.clientTop
    if (cx < l || cx > l + a.clientWidth || cy < t || cy > t + a.clientHeight) return false
  }
  return true
}

/* ─────────────── le rAF ponctuel et les signaux partagés ─────────────── */

const enAttente = new Set<() => void>()
let rafPose = 0
function programmer(f: () => void): void {
  enAttente.add(f)
  if (rafPose !== 0) return
  rafPose = requestAnimationFrame(() => {
    rafPose = 0
    const lot = [...enAttente]
    enAttente.clear()
    for (const g of lot) g()
  })
}

/** Les demandes de TOUS les panneaux posés : la fenêtre, le pincement et la
 * main concernent chacun d'eux — un seul écouteur de chaque, posé au premier
 * panneau inscrit. */
const demandes: Array<() => void> = []
function ecouterFenetre(): void {
  if (demandes.length > 0) return
  const tous = (): void => {
    for (const d of demandes) d()
  }
  window.addEventListener('resize', tous)
  window.visualViewport?.addEventListener('resize', tous)
  window.visualViewport?.addEventListener('scroll', tous)
  // Le miroir gaucher retourne la barre haute : les boutons changent de place
  // sans que rien ne change de TAILLE, aucun ResizeObserver ne le verrait.
  new MutationObserver(tous).observe(document.documentElement, { attributes: true, attributeFilter: ['data-main'] })
}

/* ───────────────────────────── la pose ───────────────────────────── */

export interface Placement {
  /** Pose MAINTENANT (lectures de layout synchrones) — à appeler juste après
   * avoir montré le panneau, pour qu'il ne paraisse jamais à son ancienne pose. */
  actualiser(): void
  /** Demande une pose au prochain rAF (regroupée) — pour un signal qui peut
   * arriver en rafale (défilement de la liste qui porte l'ancre). */
  demander(): void
  /** Fermeture par display : libérer explicitement, sans observer le style. */
  liberer(): void
}

export function placerPanneau(el: HTMLElement, o: OptionsPlacement): Placement {
  let pose = false
  const ecrire = (cle: string, valeur: string): void => {
    if (el.style.getPropertyValue(cle) === valeur) return
    el.style.setProperty(cle, valeur)
    sondePlacement.ecritures++
  }
  const attribut = (nom: string, valeur: string | null): void => {
    if (el.getAttribute(nom) === valeur) return
    if (valeur === null) el.removeAttribute(nom)
    else el.setAttribute(nom, valeur)
    sondePlacement.ecritures++
  }

  const suivies = new Set<Element>()
  const ro = new ResizeObserver(() => demander())

  /** Rend la pose à la feuille : le panneau fermé redevient ce que dit
   * `index.html` (la barre « classique » de la sélection loge `#sel-plus` à
   * plat, et une pose de popover y serait fausse). La barre de son bouton
   * cesse d'être suivie : panneaux fermés, rien du placement ne tourne. */
  const liberer = (): void => {
    if (!pose) return
    pose = false
    for (const p of PROPRIETES) {
      if (el.style.getPropertyValue(p) === '') continue
      el.style.removeProperty(p)
      sondePlacement.ecritures++
    }
    attribut('data-pose', null)
    attribut('data-pointe', null)
    for (const b of suivies) ro.unobserve(b)
    suivies.clear()
  }

  const actualiser = (): void => {
    if (!o.ouvert() || el.getClientRects().length === 0) {
      liberer()
      return
    }
    sondePlacement.poses++
    pose = true
    const v = fenetre()
    const a = o.ancre()
    const ancre = a instanceof Element ? (a.isConnected && a.getClientRects().length > 0 ? a : null) : null
    const point = a !== null && !(a instanceof Element) ? a : null
    const appuiEl = o.appui?.() ?? ancre
    const appui = appuiEl !== null && appuiEl.getClientRects().length > 0 ? appuiEl.getBoundingClientRect() : null
    let cote = typeof o.cote === 'function' ? o.cote() : o.cote

    // La BARRE qui porte le bouton : sous la barre haute, au-dessus de la barre
    // de sélection — jamais sur elle, même quand elle passe sur deux rangées.
    // La pellicule des Repères (TP1) en est une : le menu d'une carte (TP2)
    // se pose au-dessus de la BANDE, pas seulement au-dessus de la carte.
    const barreEl = ancre?.closest('#topbar, #selection-bar, #pellicule') ?? null
    if (barreEl !== null && !suivies.has(barreEl)) {
      // Une barre qui change de taille déplace ses boutons (rangée repliée,
      // boutons montrés ou masqués) : la pose doit suivre son ancre.
      suivies.add(barreEl)
      ro.observe(barreEl)
    }
    const barre = barreEl?.getBoundingClientRect() ?? null

    const cs = getComputedStyle(el)
    const n = (s: string): number => Number.parseFloat(s) || 0
    const contenu = cs.boxSizing !== 'border-box'
    const horsContenuX = contenu ? n(cs.paddingLeft) + n(cs.paddingRight) + n(cs.borderLeftWidth) + n(cs.borderRightWidth) : 0
    const horsContenuY = contenu ? n(cs.paddingTop) + n(cs.paddingBottom) + n(cs.borderTopWidth) + n(cs.borderBottomWidth) : 0

    // Limites verticales du panneau selon son côté.
    let haut = v.y + MARGE
    let bas = v.y + v.h - MARGE
    if (appui !== null && cote === 'bas') haut = Math.max(haut, Math.max(appui.bottom, barre?.bottom ?? -Infinity) + ECART)
    if (appui !== null && cote === 'haut') bas = Math.min(bas, Math.min(appui.top, barre?.top ?? Infinity) - ECART)
    // Aligné sur le haut de son appui (Fusion contre Calques) : il ne remonte
    // jamais au-dessus — trop haut, c'est sa liste qui défile, pas lui qui monte
    // couvrir la barre.
    if (appui !== null && (cote === 'gauche' || cote === 'droite') && (o.align === 'debut' || o.align === 'ancre')) haut = Math.max(haut, appui.top)

    // 1. Ce dont la TAILLE dépend, écrit avant la mesure — seulement s'il change.
    // `transform`, `right`, `bottom` effacent l'ancrage par défaut de la feuille
    // (`translateX(-50%)` des panneaux de sélection, `right: 12px` des Calques).
    attribut('data-pose', '')
    ecrire('transform', 'none')
    ecrire('right', 'auto')
    ecrire('bottom', 'auto')
    ecrire('--pose-max-h', px(Math.max(0, bas - haut - horsContenuY)))
    ecrire('--pose-max-w', px(Math.max(0, v.w - 2 * MARGE - horsContenuX)))

    // 2. Mesure de la boîte. Le décalage du bloc conteneur (`#sel-plus` vit dans une
    // barre transformée, `#qm-choix` dans le menu radial) sort de la même
    // lecture : boîte rendue moins `left`/`top` calculés.
    const b = el.getBoundingClientRect()
    // Les styles calculés arrondissent leurs grands nombres. Après la première
    // pose, lire notre valeur en ligne évite de transformer cet arrondi en dérive.
    const dx = b.left - n(el.style.left || cs.left)
    const dy = b.top - n(el.style.top || cs.top)
    const w = b.width
    const h = b.height

    let x = b.left
    let y = b.top
    if (point !== null) {
      cote = 'libre'
      x = point.x
      y = point.y
    } else if (appui !== null && cote !== 'libre') {
      if (cote === 'gauche' || cote === 'droite') {
        // Le côté choisi n'a pas la place : l'autre, s'il l'a (un panneau
        // collé au bord ne s'ouvre pas hors de la fenêtre — Fusion d'un gaucher).
        const aGauche = appui.left - ECART - w >= v.x + MARGE
        const aDroite = appui.right + ECART + w <= v.x + v.w - MARGE
        if (cote === 'gauche' && !aGauche && aDroite) cote = 'droite'
        else if (cote === 'droite' && !aDroite && aGauche) cote = 'gauche'
        x = cote === 'gauche' ? appui.left - ECART - w : appui.right + ECART
        // Sans ancre rendue (rangée refaite, sortie du DOM), le centre de l'appui.
        const centre = o.align === 'ancre' && ancre !== null ? ancre.getBoundingClientRect() : appui
        y = o.align === 'debut' ? appui.top : (centre.top + centre.bottom - h) / 2
      } else {
        x = o.align === 'debut' ? appui.left : (appui.left + appui.right - w) / 2
        y = cote === 'bas' ? haut : bas - h
      }
    }
    x = borne(x, v.x + MARGE, v.x + v.w - MARGE - w)
    y = borne(y, haut, bas - h)
    // 3. La pose — seulement si elle change.
    // Une position entière ne réinjecte pas la quantification du layout dans
    // la pose suivante. L'écart à la cible reste inférieur à un pixel CSS.
    ecrire('left', `${position(x - dx, v.x + MARGE - dx, v.x + v.w - MARGE - w - dx)}px`)
    ecrire('top', `${position(y - dy, haut - dy, bas - h - dy)}px`)

    // 4. La pointe, dans la PADDING box (le repère d'un `::before` absolu) : le
    // liseré compte, sinon elle vise un pixel à côté. Pas de bouton à viser, ou
    // un bouton sorti de la partie visible : pas de pointe.
    const c = ancre?.getBoundingClientRect() ?? null
    if (o.pointe !== true || ancre === null || c === null || cote === 'libre' || !centreVisible(ancre, c)) {
      attribut('data-pointe', null)
      return
    }
    if (cote === 'bas' || cote === 'haut') {
      const p = (c.left + c.right) / 2 - (x + el.clientLeft) - POINTE / 2
      ecrire('--pointe-x', px(borne(p, POINTE_RETRAIT, el.clientWidth - POINTE - POINTE_RETRAIT)))
      attribut('data-pointe', cote === 'bas' ? 'haut' : 'bas')
    } else {
      const p = (c.top + c.bottom) / 2 - (y + el.clientTop) - POINTE / 2
      ecrire('--pointe-y', px(borne(p, POINTE_RETRAIT, el.clientHeight - POINTE - POINTE_RETRAIT)))
      attribut('data-pointe', cote === 'gauche' ? 'droite' : 'gauche')
    }
  }

  const demander = (): void => {
    if (o.ouvert()) programmer(actualiser)
  }

  ro.observe(el)
  // Ouvrir ou fermer par la CLASSE (`togglePopover`, la liste du QuickMenu) :
  // la pose part en microtâche, donc APRÈS le rendu synchrone que l'ouverture
  // déclenche (repères, vignettes de brosses) et AVANT la peinture — le panneau
  // n'apparaît jamais une frame à son ancienne place. Les panneaux montrés par
  // `style.display` (Fusion, menus, fenêtre Couleurs) appellent `actualiser`.
  // La CLASSE seule : `style` et `data-pointe` sont les écritures de la pose,
  // les observer la ferait se rappeler elle-même.
  new MutationObserver(() => {
    if (o.ouvert()) actualiser()
    else liberer()
  }).observe(el, { attributes: true, attributeFilter: ['class'] })
  ecouterFenetre()
  demandes.push(demander)
  return { actualiser, demander, liberer }
}
