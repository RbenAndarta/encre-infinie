/**
 * QUICKMENU RADIAL (vague 4, tranche 10) — DOM pur, hors chemin chaud.
 *
 * Le menu à SIX secteurs de Procreate (`docs/procreate-handbook/
 * interface-gestures.md` §7) : un geste l'ouvre, un tap ou un relâché choisit,
 * un appui long sur un secteur réassigne son action.
 *
 * ═══ CE QUI EST PORTÉ, ET CE QUI NE L'EST PAS ═══
 *
 * - **Six secteurs, personnalisables, persistés** : porté.
 * - **Double sémantique** (tap = le menu reste jusqu'au choix ; maintien +
 *   glisser + relâcher = sélection à la mémoire musculaire) : portée.
 * - **Déclencheur** : chez eux un geste tactile ou `Espace`. Ici `q` — notre
 *   `Espace` est pris par le pan depuis l'étape 2, et les deux gestes tactiles
 *   plausibles sont écartés pour de bonnes raisons (cf. `docs/tests-vague4.md`
 *   § tranche 10) : un appui long à UN doigt est indistinguable du départ lent
 *   d'un trait (leçon n°59), et un tap à quatre doigts serait intestable sur la
 *   machine qui sert de juge.
 * - **Profils multiples** : ÉCARTÉS, même doctrine que les sets de la 4.9 — ils
 *   servent qui a déjà plusieurs configurations, et nous en avons une.
 *
 * ═══ POSITION FIXE, ET C'EST UN CHOIX ═══
 *
 * Chez Procreate le menu s'ouvre SOUS LE DOIGT parce que c'est le doigt qui le
 * déclenche. Notre déclencheur est une touche : il n'y a pas de position
 * naturelle, et aller en chercher une demanderait de suivre le pointeur à
 * chaque `pointermove` — du travail sur le chemin du trait pour un menu. Le
 * menu s'ouvre donc au CENTRE, ce qui rend d'ailleurs la mémoire musculaire
 * plus sûre : « en haut = nouveau calque » devient une position absolue.
 *
 * ═══ FERMÉ, IL NE COÛTE RIEN ═══
 *
 * Aucun ticker ni placement par frame. Les six boutons sont écrits EN
 * DUR dans `index.html` et placés par la feuille de style (six règles
 * `nth-child`) : ce module n'écrit que des libellés et des classes, et
 * seulement quand le menu est ouvert. Seule la liste d'assignation utilise le
 * placement commun, à l'ouverture et aux changements discrets de layout.
 * Le seul coût permanent sur le chemin d'un trait est une
 * comparaison de booléen par `pointerdown` (le filtre du clic dehors), comme
 * l'aide-mémoire et le Studio.
 */

import { placerPanneau } from './placement'
import { fermerBulles } from './panneau-ui'

/** Une action assignable à un secteur. `run` appelle le chemin DÉJÀ existant de
 * l'application — jamais une réimplémentation (c'est tout l'objet du catalogue
 * fourni par `main.ts`). */
export interface QuickAction {
  /** Clef STABLE : c'est elle qui est persistée, jamais le libellé ni l'index. */
  id: string
  label: string
  hint: string
  run(): void
  /**
   * L'action a-t-elle un sens MAINTENANT ? Faux = secteur atténué et tap sans
   * effet (règle UX de Reda : jamais d'action morte sans indication).
   *
   * ⚠️ ATTÉNUÉ, jamais `disabled` : un bouton désactivé ne reçoit plus d'appui
   * long, et son secteur deviendrait donc IMPOSSIBLE À RÉASSIGNER dès que son
   * action est indisponible — un piège sans sortie, exactement ce que la règle
   * interdit.
   */
  actif?: () => boolean
}

export interface QuickHooks {
  /** Referme ce qui ne peut pas coexister (panneaux pleins). Appelé à
   * l'ouverture, jamais à la fermeture. */
  closeOthers(): void
}

/** Six, comme la source. Ce n'est pas un réglage : c'est la géométrie du menu,
 * et la feuille de style place les six positions. */
const N_SECTEURS = 6
const LS_KEY = 'encre-quickmenu-v1'
/** Au-delà, le relâché de la touche VALIDE le secteur survolé (mémoire
 * musculaire) ; en deçà, c'est un tap et le menu reste ouvert. */
const SEUIL_MAINTIEN_MS = 250
/** Appui long sur un secteur = le réassigner (le geste de la source). */
const SEUIL_LONG_MS = 450
/** Identifiant de l'action VIDE. Elle existe dans le catalogue pour qu'un
 * secteur puisse être délibérément laissé libre — et pour qu'une action inconnue
 * relue du stockage retombe sur quelque chose de NOMMÉ plutôt que sur un secteur
 * muet dont personne ne saurait dire ce qu'il fait. */
export const ACTION_VIDE = 'aucune'

let el: HTMLDivElement | null = null
let choixEl: HTMLDivElement | null = null
let choixListe: HTMLDivElement | null = null
let placementChoix: ReturnType<typeof placerPanneau> | null = null
/** Miroir de la classe `ouvert`, tenu ICI : le filtre du clic dehors s'exécute
 * au posé de CHAQUE trait, il ne doit pas coûter une lecture du DOM (même motif
 * que l'aide-mémoire et le Studio). */
let ouvert = false
let hooks: QuickHooks | null = null
const boutons: HTMLButtonElement[] = []
/** Le catalogue, indexé par `id` pour la relecture du stockage. */
const catalogue = new Map<string, QuickAction>()
/** L'assignation courante : six `id` d'actions. */
let assignation: string[] = []
/** Secteur survolé (−1 = aucun), pour le mode « maintien + glisser ». */
let survol = -1

/**
 * ÉTAT TRANSITOIRE DU GESTE, en un bloc — et chaque champ retombe dans
 * `closeQuick`, qui est le point de sortie UNIQUE (leçons n°49/71).
 *
 * `ouvertA` horodate l'ouverture au CLAVIER : c'est lui qui sépare le tap du
 * maintien. Il vaut 0 quand le menu n'a pas été ouvert par la touche.
 */
let ouvertA = 0
/** Porteur de l'appui long et son secteur — ils montent et retombent ENSEMBLE
 * (leçon n°55 : un second doigt n'ouvre pas un second appui long). */
let longPointer = -1
let longSecteur = -1
let longTimer: ReturnType<typeof setTimeout> | null = null
/** L'appui long a-t-il TIRÉ ? Alors le relâché qui suit ne doit pas, en plus,
 * exécuter l'action du secteur. */
let longTire = false
/** Secteur en cours de réassignation (−1 = la liste est fermée). */
let choixPour = -1

// ═══════════════ ouverture / fermeture ═══════════════

export function isQuickOpen(): boolean {
  return ouvert
}

/**
 * Ferme le menu et démonte TOUT l'état de geste. Renvoie VRAI s'il était
 * ouvert — l'appelant sait alors que sa touche a été consommée (Échap ne doit
 * pas, en plus, désélectionner derrière).
 */
export function closeQuick(): boolean {
  if (!ouvert || el === null) return false
  ouvert = false
  el.classList.remove('ouvert')
  fermerChoix()
  annulerLong()
  poserSurvol(-1)
  ouvertA = 0
  return true
}

/** Ouvre, ou referme si déjà ouvert (la touche fait les deux). `parClavier`
 * arme la sémantique du maintien ; un appel venu d'ailleurs ne l'arme pas. */
export function toggleQuick(parClavier = false): void {
  if (el === null) return
  if (closeQuick()) return
  // Les panneaux PLEINS d'abord : le menu s'ouvre par-dessus tout, et laisser
  // le Studio ouvert dessous serait un état que personne ne voit (règle UX).
  hooks?.closeOthers()
  ouvert = true
  ouvertA = parClavier ? performance.now() : 0
  el.classList.add('ouvert')
  refresh()
}

/**
 * Relâché de la touche d'ouverture. Au-delà du seuil, c'est un MAINTIEN : le
 * secteur survolé est validé. En deçà, c'était un tap et le menu reste — on ne
 * referme pas sous la main de qui n'a pas encore choisi.
 *
 * Relâché long SANS survol : le menu RESTE aussi. Fermer là serait punir un
 * geste hésitant, et toutes les sorties restent ouvertes de toute façon.
 */
export function relacherQuick(): void {
  if (!ouvert || ouvertA === 0) return
  const tenu = performance.now() - ouvertA
  /**
   * Le maintien est CONSOMMÉ par le premier relâché, quoi que celui-ci décide.
   * Sans cette ligne, `ouvertA` restait armé après un tap : le menu ouvert en
   * mode tap gardait la sémantique du maintien, et un relâché de `q` arrivant
   * plus tard — au-delà du seuil, puisque le temps passe — lançait le secteur
   * simplement SURVOLÉ, sans que personne n'ait choisi. Mesuré au banc : un
   * calque créé par un geste que l'utilisateur n'avait pas fait.
   */
  ouvertA = 0
  if (tenu < SEUIL_MAINTIEN_MS) return
  if (survol < 0) return
  lancer(survol)
}

// ═══════════════ le rendu (libellés, états) ═══════════════

/** Recopie l'assignation dans les six boutons. Appelé à l'ouverture et après
 * une réassignation — jamais par frame, jamais pendant qu'on dessine. */
function refresh(): void {
  for (let i = 0; i < boutons.length; i++) {
    const b = boutons[i]!
    const a = catalogue.get(assignation[i] ?? ACTION_VIDE)
    const vide = a === undefined || a.id === ACTION_VIDE
    b.textContent = vide ? '—' : a!.label
    b.title = vide
      ? 'Aucune action — appui long pour en assigner une'
      : `${a!.hint} — appui long pour changer`
    // Atténué, PAS désactivé : cf. `QuickAction.actif`.
    const dispo = vide ? false : a!.actif === undefined || a!.actif()
    b.classList.toggle('inactif', !dispo)
    b.classList.toggle('survol', i === survol)
  }
}

function poserSurvol(i: number): void {
  if (survol === i) return
  survol = i
  for (let k = 0; k < boutons.length; k++) boutons[k]!.classList.toggle('survol', k === survol)
}

/**
 * Exécute l'action d'un secteur, puis referme — un choix est une fin de geste.
 *
 * Une action indisponible ne fait RIEN et laisse le menu ouvert (refermer
 * ferait croire à un effet) — mais elle se RAFRAÎCHIT avant de rendre la main.
 * Sans ça le refus était MUET dans le seul cas où il compte : la disponibilité
 * est calculée à l'ouverture, et le document peut changer sous un menu resté
 * ouvert (⌘Z qui vide la pile, Suppr qui emporte la sélection, un autre doigt
 * sur les boutons de la sidebar). Le secteur affichait alors « disponible » et
 * ne faisait rien. Il s'atténue désormais à l'instant du tap : le menu répond
 * toujours quelque chose.
 */
function lancer(i: number): void {
  const a = catalogue.get(assignation[i] ?? ACTION_VIDE)
  if (a === undefined || a.id === ACTION_VIDE) return
  if (a.actif !== undefined && !a.actif()) {
    refresh()
    return
  }
  closeQuick()
  a.run()
}

// ═══════════════ réassignation (appui long) ═══════════════

function annulerLong(): void {
  if (longTimer !== null) clearTimeout(longTimer)
  longTimer = null
  longPointer = -1
  longSecteur = -1
  longTire = false
}

function ouvrirChoix(i: number): void {
  if (choixEl === null) return
  choixPour = i
  longTire = true
  choixEl.classList.add('ouvert')
  for (const b of choixListe?.querySelectorAll('button') ?? []) {
    b.classList.toggle('actif', b.dataset.action === assignation[i])
  }
  placementChoix?.actualiser()
}

function fermerChoix(): void {
  choixPour = -1
  if (choixEl !== null) fermerBulles(choixEl)
  choixEl?.classList.remove('ouvert')
}

function assigner(id: string): void {
  if (choixPour < 0 || !catalogue.has(id)) return
  assignation[choixPour] = id
  enregistrer()
  fermerChoix()
  refresh()
}

// ═══════════════ persistance (réglage d'ENTRÉE) ═══════════════

/** localStorage, comme les autres réglages de la main (courbe, dynamique,
 * effilage, mémoire de brosse) : ce n'est pas une donnée de document, ça
 * n'entre ni dans IndexedDB ni dans l'historique. Écrit AU TAP d'une
 * assignation — jamais dans un glissement, donc rien à différer. */
function enregistrer(): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ v: 1, actions: assignation }))
  } catch {
    // navigation privée, quota : la configuration vit le temps de la session
  }
}

/**
 * Relecture DÉFENSIVE, même règle que partout dans la vague : ce qui n'est pas
 * du domaine retombe sur une valeur NOMMÉE. Une action inconnue (configuration
 * d'une version future, stockage édité à la main) devient « Aucune action » —
 * jamais un secteur muet qui ferait on ne sait quoi.
 */
function charger(defauts: string[]): void {
  assignation = defauts.slice(0, N_SECTEURS)
  while (assignation.length < N_SECTEURS) assignation.push(ACTION_VIDE)
  try {
    const brut = localStorage.getItem(LS_KEY)
    if (brut === null) return
    const o = JSON.parse(brut) as { actions?: unknown }
    if (!Array.isArray(o.actions) || o.actions.length !== N_SECTEURS) return
    for (let i = 0; i < N_SECTEURS; i++) {
      const id = o.actions[i]
      assignation[i] = typeof id === 'string' && catalogue.has(id) ? id : ACTION_VIDE
    }
  } catch {
    // JSON invalide : on garde les défauts
  }
}

// ═══════════════ installation ═══════════════

export function installQuickMenu(actions: QuickAction[], defauts: string[], h: QuickHooks): void {
  hooks = h
  el = document.getElementById('quickmenu') as HTMLDivElement
  choixEl = document.getElementById('qm-choix') as HTMLDivElement
  choixListe = document.getElementById('qm-actions') as HTMLDivElement
  for (const a of actions) catalogue.set(a.id, a)
  charger(defauts)

  // ——— les six secteurs (écrits en dur, placés par la feuille) ———
  for (const b of el.querySelectorAll<HTMLButtonElement>('.qm-secteur')) boutons.push(b)
  placementChoix = placerPanneau(choixEl, {
    ancre: () => boutons[choixPour] ?? el!,
    cote: 'droite',
    align: 'debut',
    ouvert: () => ouvert && choixPour >= 0,
  })
  for (let i = 0; i < boutons.length; i++) {
    const b = boutons[i]!
    b.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      // Le porteur ne se laisse pas voler : un second doigt n'ouvre pas un
      // second appui long et son relâché n'annule pas celui du premier.
      if (longPointer !== -1) return
      longPointer = ev.pointerId
      longSecteur = i
      longTire = false
      try {
        b.setPointerCapture(ev.pointerId)
      } catch {
        // pointeur déjà relâché (événement synthétique, stylet sorti)
      }
      longTimer = setTimeout(() => {
        longTimer = null
        ouvrirChoix(i)
      }, SEUIL_LONG_MS)
    })
    b.addEventListener('pointerup', (ev) => {
      if (ev.pointerId !== longPointer) return
      const tire = longTire
      const secteur = longSecteur
      annulerLong()
      // L'appui long a déjà ouvert la liste : ce relâché-là ne lance rien.
      if (!tire && secteur === i) lancer(i)
    })
    const abandon = (ev: PointerEvent): void => {
      if (ev.pointerId === longPointer) annulerLong()
    }
    b.addEventListener('pointercancel', abandon)
    // Dernière sortie du porteur : le navigateur retire la capture de son
    // propre chef (pointeur disparu sans relâché). Sans elle, `longPointer`
    // resterait posé et les six secteurs seraient morts (leçon n°49).
    b.addEventListener('lostpointercapture', abandon)
    // Survol : c'est lui que le relâché de la touche valide (mémoire
    // musculaire). Aucune trigonométrie — le navigateur sait déjà dire sur
    // quel bouton est la pointe.
    b.addEventListener('pointerenter', () => poserSurvol(i))
    b.addEventListener('pointerleave', () => {
      if (survol === i) poserSurvol(-1)
    })
  }

  // ——— la liste des actions (bâtie UNE fois : le catalogue est fixe) ———
  for (const a of actions) {
    const b = document.createElement('button')
    b.textContent = a.id === ACTION_VIDE ? 'Aucune action' : a.label
    b.title = a.hint
    b.setAttribute('aria-description', a.hint)
    b.dataset.action = a.id
    b.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      assigner(a.id)
    })
    choixListe?.appendChild(b)
  }

  /**
   * Clic DEHORS = fermer, et RIEN d'autre : en phase de CAPTURE avec arrêt de
   * propagation, pour que ce clic-là ne dépose pas aussi un trait sous le menu
   * qu'il vient de refermer (même filet que l'aide-mémoire et le Studio). Le
   * retour immédiat sur le booléen de module garde le posé d'un trait à une
   * comparaison quand le menu est fermé — c'est-à-dire pendant tout le temps où
   * l'on dessine.
   */
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (!ouvert || el === null) return
      if (el.contains(ev.target as Node)) return
      ev.stopPropagation()
      ev.preventDefault()
      closeQuick()
    },
    true,
  )

  /**
   * Filet de sortie, même famille que tous les gestes depuis la leçon n°71 : un
   * onglet quitté ne rend jamais la main. Sans lui, la touche relâchée dans
   * l'autre onglet laisserait le menu ouvert avec un porteur d'appui long armé.
   */
  window.addEventListener('blur', () => closeQuick())
}
