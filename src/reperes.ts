import { ndValide, poseComposeeApproximative } from './etage'
import { texteEchelle } from './echelle'
import { placerPanneau, type Placement } from './placement'
import { onPopoverChange, setPopoverFlottant, togglePopover } from './tools'

/**
 * VAGUE 7, TRANCHE 5 — REPÈRES SPATIAUX ET DOSSIERS (docs/vague7-tranches.md,
 * rangée 7.5 et **décision A**, la décision de fond de la vague).
 *
 * Un canvas infini sans repères n'est navigable qu'à la mémoire musculaire :
 * c'est la fonction la plus identitaire d'Endless Paper (412 repères dans le
 * canvas natif analysé) et la seule qui rende l'infini praticable. Le nom reste
 * neutre — « repère », jamais le nom du produit d'en face (règle n°1 du brief).
 *
 * ─────────────────── L'ANCRAGE : ABSOLU (décision A, tranchée) ───────────────
 *
 * Un repère est un CENTRE MONDE en f64 + un zoom + un angle. L'audit craignait
 * une perte de précision à zoom extrême ; le calcul dit le contraire, et il est
 * au plan : l'invariant d'origine flottante borne `|centre| × zoom` à 1e12, donc
 * l'erreur absolue exprimée en pixels écran vaut au pire `1e12 × 2,2e-16` =
 * **2,2·10⁻⁴ px**, à TOUT zoom. Quatre ordres de grandeur sous le pixel.
 *
 * ─────────── LE VRAI DANGER, ET IL EST SILENCIEUX : LE REBASAGE ─────────────
 *
 * Ce qui menace un repère n'est pas la précision, c'est que le référentiel lui-
 * même bouge. Quand `|centre| × zoom` dépasse 1e12, `main.ts` réécrit TOUT le
 * système de coordonnées d'un coup — origines de traits, bboxes, index spatial,
 * chunks, tuiles vidées. **Tout détenteur de coordonnées monde qui n'est pas
 * dans cette boucle pointe ensuite sur du vide, décalé de `dx, dy`**, c'est-à-
 * dire énormément. Un repère est précisément un nouveau détenteur de
 * coordonnées monde : `shiftReperes` le fait rejoindre la boucle, et c'est
 * OBLIGATOIRE. Son oubli ne casse rien de visible avant le premier rebasage
 * spontané, ce qui en ferait un bug de session longue, découvert loin de sa
 * cause.
 *
 * La pose de SESSION est un détenteur de coordonnées elle aussi : elle est
 * décalée par la même fonction.
 *
 * ──────────────────── LES PRÉDÉFINIS SONT CALCULÉS ──────────────────────────
 *
 * Aucun des trois n'est stocké, et ce n'est pas une économie : un prédéfini
 * stocké serait un quatrième détenteur de coordonnées à faire participer au
 * rebasage, et il mentirait dès que le document change.
 *
 *  🐣 Origine — le PREMIER TRAIT du document (le plus bas de la pile), pas le
 *     point (0, 0). Divergence assumée avec la lettre d'EP (« tout premier
 *     emplacement ») et exigée par notre moteur : le point (0, 0) n'est pas un
 *     lieu, c'est l'origine du référentiel COURANT, et elle se déplace à chaque
 *     rebasage. « Là où le dessin a commencé » est un lieu ; « zéro » n'en est
 *     pas un. Document vide → la vue d'origine, et on le DIT.
 *  🏠 Session — la pose d'ouverture du document, en mémoire seulement (EP la
 *     remet à zéro à la fermeture, nous aussi, par construction).
 *  🌍 Vue globale — `fitTo` sur la bbox d'encre, RECALCULÉE à chaque appel : le
 *     même chemin que la touche `F`, jamais un second cadrage.
 */

export interface Repere {
  id: number
  nom: string
  /** Centre MONDE, dans le référentiel de l'origine flottante COURANTE. */
  x: number
  y: number
  zoom: number
  /**
   * Angle du canevas au moment de la pose (T22/T24). Un repère restitue une
   * VUE, et une vue penchée l'est aussi — restituer la position sans
   * l'inclinaison rendrait une image que l'utilisateur n'a jamais vue.
   */
  angle: number
  cree: number
  /** Dossier d'appartenance. UN SEUL niveau, jamais de récursion. */
  dossierId?: number
  /**
   * LE NŒUD de la vue mémorisée (zoom ∞, T3) — absent ⇒ 0, la racine.
   *
   * C'est ce qui fait d'un repère une **adresse profonde** : `x/y/zoom` sont
   * dans les unités de `nd`, et un repère posé à 10^400 tient dans la même
   * poignée d'octets qu'un repère de surface. Sans lui, la seule façon
   * d'atteindre un palier profond serait d'y naviguer — c'est-à-dire jamais.
   */
  nd?: number
}

export interface DossierRepere {
  id: number
  nom: string
  replie: boolean
}

/** Ce qui se persiste (meta `bookmarks`) et voyage dans le `.encre`. */
export interface EtatReperes {
  reperes: Repere[]
  dossiers: DossierRepere[]
  nextId: number
}

export interface Pose {
  x: number
  y: number
  zoom: number
  angle: number
  /** Le NŒUD dans lequel `x/y/zoom` sont exprimés (T3) — absent ⇒ racine. */
  nd?: number
}

export interface RepereHote {
  poseCourante(): Pose
  /**
   * La pose courante, ANCRABLE (T5c) : si la caméra est sur un nœud
   * PROVISOIRE, l'hôte le MATÉRIALISE d'abord (un repère est une raison
   * légitime de faire entrer un étage vierge au fichier — sans ça, l'adresse
   * pointerait un nœud que la persistance n'écrit jamais et le repère se
   * perdrait au rechargement). Pour ce qui PERSISTE une adresse (poser,
   * recentrer) ; `poseCourante` reste la lecture pure (session, lien).
   */
  poseAncrable(): Pose
  /** La pose pour un LIEN d'URL : COMPOSÉE (le domaine lisible du hash `#v=`),
   * avec `approx` vrai quand la profondeur dépasse ce qu'un f64 composé sait
   * adresser au pixel — l'appelant l'ANNONCE au moment de copier. */
  poseLien(): { pose: Pose; approx: boolean }
  /** L'étage d'un nœud (profondeur sous la racine), ou `null` s'il est inconnu
   * du document — pour le badge de la liste, jamais pour décider d'un voyage. */
  etageDuNoeud(nd: number): number | null
  /** Va à la pose par le chemin de caméra EXISTANT (cibles + interpolation). */
  allerA(p: Pose, instantane: boolean): void
  /** Cadre toute l'encre — le MÊME appel que la touche `F`. Faux = rien à
   * cadrer (l'hôte l'a déjà dit à l'utilisateur). */
  cadrerTout(): boolean
  /** Origine du DOCUMENT : le premier trait de la pile, ou `null` si vide. La
   * vérité se prend sur `strokes[]`, jamais sur un état de rendu (leçon n°48). */
  origineDocument(): { x: number; y: number } | null
  gesteActif(): boolean
  toast(msg: string): void
  /** Marque l'état comme sale : l'hôte le persiste par son chemin débouncé. */
  enregistrer(): void
  /** Un lien vient d'être suivi : la pose ne doit PAS écraser en base celle du
   * document tant que l'utilisateur n'a pas bougé la caméra lui-même. */
  poseDeLien(): void
  /** Un vol entre repères est-il en cours (`camera.volActif`) ? Lu par la
   * pellicule pour s'effacer pendant le vol (TP1), jamais pour décider d'un
   * voyage. */
  volEnCours(): boolean
  /**
   * LA VIGNETTE DE LA VUE COURANTE (TP1), en dataURL de `largeur` px, ou
   * `null` — capture refusée (geste en cours, cuisson pas finie dans le budget
   * court), et l'appelant garde alors la dernière bonne (leçons n°43/48). Une
   * capture SYNCHRONE : appelée sur un tap d'interface seulement (« + »,
   * recentrer), jamais par frame ni depuis l'API.
   */
  vignetteVue(largeur: number): string | null
}

const NOM_MAX = 40
/** Largeur d'une vignette de vue, en px d'IMAGE : deux fois les 112 px CSS de
 * la carte (écran Retina) ; la hauteur suit l'aspect de la fenêtre. */
const VIGNETTE_L = 224
/** Pas du suivi de la vue par la pellicule, en ms réelles (≤ 10 Hz). */
const PEL_SUIVI_MS = 100
/** L'APPUI LONG sur une carte (TP2), en ms réelles — la durée de l'appui long
 * d'iPadOS — et la tolérance de mouvement qui le laisse vivre, en px ÉCRAN
 * (au-delà, avant le terme, c'est un défilement ou une main qui glisse). */
const APPUI_LONG_MS = 500
const APPUI_TOLERANCE_PX = 8
/** Une suppression armée se désarme seule après ce délai (ms réelles). */
const SUPPR_ARME_MS = 4000
/** Pendant un glisser, la pointe à moins de BORD px écran d'un bout de la bande
 * la fait défiler de PAS px par mouvement. */
const GLISSE_BORD_PX = 40
const GLISSE_PAS_PX = 12
/** Tolérance de survol de la bande pendant un glisser, px écran — celle de
 * `rowdrag.ts` : un lâcher pile sur le bord reste un dépôt. */
const GLISSE_MARGE_PX = 6
/** Après le relâché d'un appui qui ne doit pas voler, la fenêtre où son clic
 * natif est encore attendu (ms réelles) — large devant le délai de Safari. */
const AVALE_MS = 400

// ------------------------------------------------------------- état du module

let reperes: Repere[] = []
let dossiers: DossierRepere[] = []
let nextId = 1
/** Pose d'ouverture du document — 🏠 Session. En mémoire, jamais persistée, et
 * DÉCALÉE au rebasage comme les autres coordonnées monde. */
let poseSession: Pose | null = null
let hote: RepereHote | null = null

/* La PELLICULE (bloc 7, TP1) — son état est déclaré ICI, en tête :
   `chargerReperes` le remet à zéro et peut être appelée avant que le bas du
   module n'ait jamais servi. */
let pelEl: HTMLElement | null = null
let pelDefile: HTMLElement | null = null
/** Miroir de `#pellicule.ouvert`, tenu par `onPopoverChange` : le ticker le
 * lit à chaque frame où la caméra bouge (`vueBougee`), sans toucher au DOM. */
let pelOuverte = false
/** La pellicule est-elle effacée pour un vol (`.en-vol`) ? */
let pelEnVol = false
/** La clé de la carte allumée en bleu (`r<id>`, `origine`, `session`,
 * `globale`), ou `null`. */
let pelIci: string | null = null
/** Le dernier voyage lancé DEPUIS la pellicule (ou ←/→) : sa carte et la pose
 * VISÉE. Les prédéfinis sont calculés (Origine, Vue globale) : c'est la seule
 * façon de savoir qu'on est arrivé « à » l'un d'eux. */
let pelVoyage: { cle: string; cible: Pose } | null = null
/** Le dernier repère visé par la pellicule : la base des flèches quand la vue
 * a quitté toute carte. */
let pelDernierId: number | null = null
/** Le suivi de la vue en attente (au plus un). */
let pelSuivi: ReturnType<typeof setTimeout> | null = null
/** Les vignettes de VUE, par id de repère : en mémoire seulement (TP1), cuites
 * au « + » et au recentrage — jamais par frame. Une absente se montre comme un
 * aplat, elle n'affirme rien du lieu (leçon n°48). */
const vignettes = new Map<number, string>()

/* LA GESTION DANS LA PELLICULE (bloc 7, TP2) — même raison d'être déclarée en
   tête : `chargerReperes` referme le menu et abandonne un glisser. */
let pelMenu: HTMLElement | null = null
let menuPose: Placement | null = null
/** Ce que le menu ouvert gère, par la clé de sa carte : `r<id>` (un repère) ou
 * `d<id>` (le titre d'un dossier) — `null` quand il est fermé. */
let menuCle: string | null = null
/** La page du menu : ses actions, « Ranger dans… », ou le champ du nom. */
let menuPage: 'actions' | 'ranger' | 'nom' = 'actions'
/** Le champ du nom ouvert : un posé dehors le VALIDE (comme le renommage du
 * panneau d'avant, au flou), Échap l'annule. */
let menuValider: (() => void) | null = null
/** Le bord gauche de la carte quand le menu s'est posé (px écran) : un
 * défilement de la bande qui la DÉPLACE referme le menu, qui ne la viserait plus. */
let menuCarteX = 0
/** Suppression armée (deux temps, doctrine des palettes/galerie) : la clé de
 * ce qu'elle vise. */
let supprArme: string | null = null
let supprTimer: ReturnType<typeof setTimeout> | null = null

/** UN APPUI SUR UNE CARTE, du posé au relâché. Un seul porteur à la fois : un
 * second doigt n'en arme pas un second (leçon n°55). */
interface Appui {
  pointeur: number
  /** La clé du menu de la carte (`r<id>`, `d<id>`), `null` pour un prédéfini
   * (pas de menu : l'appui long n'y fait rien, et surtout pas voler). */
  cle: string | null
  x0: number
  y0: number
  /** L'instant du posé (`timeStamp` de l'événement, ms). */
  t0: number
  timer: ReturnType<typeof setTimeout>
  /** L'appui long a tiré (menu ouvert) : le clic qui suit ne vole pas. */
  tire: boolean
  /** La pointe a bougé AVANT le terme : ce n'est plus un tap. */
  bouge: boolean
  /** Échap pendant le glisser (ou le tap qui ferme le menu) : la pointe
   * encore posée ne relance rien. */
  annule: boolean
}
/** Le posé qui vient de FERMER le menu (`dehorsMenu`) tombait sur une carte :
 * ce geste-là ne fait que fermer — ni vol, ni appui long (Procreate). */
let pelFermeAuPose = false
let pelAppui: Appui | null = null

/** Un endroit où déposer la carte soulevée : AVANT le repère `avant` (`null` :
 * en fin de bande), dans le dossier `dossierId` (absent : hors dossier). `x`
 * en px de CONTENU de la bande (mesuré au départ, + `scrollLeft` de l'instant). */
interface Emplacement {
  x: number
  avant: number | null
  dossierId: number | undefined
}
/** LE GLISSER, après l'appui long : la carte soulevée et ce qui a été mesuré
 * au départ — rien n'est relu dans la bande pendant le geste (leçon n°55). */
interface Glisse {
  r: Repere
  carte: HTMLElement
  fantome: HTMLElement
  depot: HTMLElement
  /** La boîte des cartes au départ, px écran (elle est fixe à l'écran). */
  bande: DOMRect
  /** La boîte de la pellicule (plus haute que celle des cartes) : hors d'elle,
   * le lâcher ANNULE (G20, comme le glisser des rangées). */
  zone: DOMRect
  /** Pointe ↔ coin haut-gauche de la carte, px écran. */
  dx: number
  dy: number
  emplacements: Emplacement[]
  /** Les titres de dossier, où lâcher RANGE dedans — px de contenu. */
  titres: { x0: number; x1: number; dossierId: number; el: HTMLElement }[]
  cible: { emplacement: Emplacement | null; titre: { dossierId: number; el: HTMLElement } | null } | null
}
let pelGlisse: Glisse | null = null
/**
 * LE CLIC NATIF QUI SUIT UN APPUI LONG (ou un glissé, ou le tap qui ferme le
 * menu) NE VOLE PAS : jusqu'à cet instant (`performance.now`), le clic d'une
 * carte est avalé. Infini pendant l'appui, puis le relâché + `AVALE_MS` — le
 * clic de Safari (iPad) arrive dans une tâche ULTÉRIEURE au relâché, un
 * `setTimeout(0)` ne le couvrait pas. Remis à zéro au posé d'un geste NEUF.
 */
let pelAvaleJusqua = 0

// ------------------------------------------------------------------- le modèle

/**
 * UN REPÈRE PAR SON ID, SANS COPIE — et rendu en LECTURE SEULE.
 *
 * `etatReperes()` clone la liste entière et chaque repère : c'est ce qu'il faut
 * pour un état qui part à la persistance ou dans un `.encre`, et c'est de trop
 * pour lire un champ. La façade de pilotage résout un cadre de repère à chaque
 * commande géométrique ; lui faire copier tout le carnet à chaque appel serait
 * O(repères) là où c'est O(1).
 *
 * `Readonly` plutôt qu'une copie : l'appelant qui voudrait modifier un repère
 * passe par les fonctions de ce module, qui seules savent quoi persister.
 */
export function repereParId(id: number): Readonly<Repere> | null {
  return reperes.find((r) => r.id === id) ?? null
}

export function etatReperes(): EtatReperes {
  return {
    reperes: reperes.map((r) => ({ ...r })),
    dossiers: dossiers.map((d) => ({ ...d })),
    nextId,
  }
}

const nombre = (v: unknown, defaut: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : defaut
const texte = (v: unknown, defaut: string): string =>
  typeof v === 'string' && v.trim().length > 0 ? v.trim().slice(0, NOM_MAX) : defaut

/**
 * RELECTURE DÉFENSIVE (leçon n°80), pour le disque comme pour le `.encre` : un
 * champ douteux est NOMMÉ puis remplacé par son usine, jamais fatal. Des repères
 * abîmés ne valent pas qu'on refuse d'ouvrir un dessin — ce ne sont que des
 * raccourcis de navigation. Rend les avertissements plutôt que de les crier :
 * l'appelant sait s'il lit un disque (console) ou un fichier (bilan d'import).
 */
export function chargerReperes(brut: unknown): string[] {
  reperes = []
  dossiers = []
  nextId = 1
  // Un AUTRE document : ses ids recommencent, une vignette ou une carte allumée
  // de l'ancien désignerait un repère qui n'est pas le même.
  vignettes.clear()
  pelIci = null
  pelVoyage = null
  pelDernierId = null
  // Le menu et le glisser tiennent des repères de l'ANCIEN document (n°27 de
  // l'import) : ils tombent, sans rien décider.
  fermerMenu(false)
  abandonnerAppui()
  const av: string[] = []
  if (brut === null || brut === undefined) return av
  if (typeof brut !== 'object') {
    return ['repères : enregistrement illisible — ignoré']
  }
  const o = brut as Record<string, unknown>
  const brutD = Array.isArray(o.dossiers) ? (o.dossiers as Record<string, unknown>[]) : []
  for (const d of brutD) {
    const id = nombre(d?.id, -1)
    if (!Number.isInteger(id) || id < 0) {
      av.push('un dossier de repères sans identifiant — ignoré')
      continue
    }
    dossiers.push({ id, nom: texte(d?.nom, 'Dossier'), replie: d?.replie === true })
    if (id >= nextId) nextId = id + 1
  }
  const connus = new Set(dossiers.map((d) => d.id))
  const brutR = Array.isArray(o.reperes) ? (o.reperes as Record<string, unknown>[]) : []
  for (let i = 0; i < brutR.length; i++) {
    const r = brutR[i]!
    const id = nombre(r?.id, -1)
    if (!Number.isInteger(id) || id < 0) {
      av.push(`repère #${i} : identifiant invalide — ignoré`)
      continue
    }
    const x = nombre(r?.x, NaN)
    const y = nombre(r?.y, NaN)
    // Une coordonnée non finie ne se remplace PAS par une usine : « 0 » serait
    // un lieu, et un faux lieu est pire qu'un repère absent (il emmène
    // l'utilisateur ailleurs en silence).
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      av.push(`repère « ${texte(r?.nom, '?')} » : coordonnées illisibles — ignoré`)
      continue
    }
    const rec: Repere = {
      id,
      nom: texte(r?.nom, 'Repère'),
      x,
      y,
      zoom: Math.abs(nombre(r?.zoom, 1)) || 1,
      angle: nombre(r?.angle, 0),
      cree: nombre(r?.cree, 0),
    }
    // Le NŒUD, relu défensivement : un entier positif, sinon la racine. La
    // table ne peut pas être interrogée ici (elle vit dans le document, pas
    // dans ce module) — c'est l'appelant qui saura si le nœud existe encore, et
    // un repère qui pointe un nœud disparu doit ramener à la racine plutôt que
    // de disparaître de la liste.
    // LA MÊME règle que les cinq autres surfaces, importée et non recopiée : ce
    // module portait déjà la bonne (`Number.isInteger && > 0`), et c'est en
    // étant la SEULE à la porter qu'elle a laissé les autres passer à côté.
    const nd = ndValide((r as { nd?: unknown })?.nd)
    if (nd > 0) rec.nd = nd
    const dId = nombre(r?.dossierId, -1)
    if (Number.isInteger(dId) && dId >= 0) {
      if (connus.has(dId)) rec.dossierId = dId
      else av.push(`repère « ${rec.nom} » : dossier inconnu — sorti à la racine`)
    }
    reperes.push(rec)
    if (id >= nextId) nextId = id + 1
  }
  const n = nombre(o.nextId, 0)
  if (Number.isInteger(n) && n > nextId) nextId = n
  normaliser()
  return av
}

/**
 * INVARIANT « MEMBRES CONSÉCUTIFS » — le même que les groupes de calques (3D),
 * et pour la même raison : c'est lui qui permet d'afficher un dossier comme un
 * bloc sans arborescence, et de le replier d'un seul test. On le rétablit après
 * chaque mutation plutôt que de le supposer.
 */
function normaliser(): void {
  const vus = new Set<number>()
  const sortie: Repere[] = []
  for (const r of reperes) {
    if (r.dossierId === undefined) {
      sortie.push(r)
      continue
    }
    if (vus.has(r.dossierId)) continue
    vus.add(r.dossierId)
    for (const m of reperes) if (m.dossierId === r.dossierId) sortie.push(m)
  }
  reperes = sortie
  // Un dossier que plus aucun repère n'habite disparaît : un dossier vide est un
  // état sans contenu ni sortie évidente (règle UX de Reda), et EP ne les garde
  // pas non plus. Celui qu'on vient de créer survit tant qu'il est « ouvert »
  // pour accueillir — c'est `dossierNeuf` qui le protège.
  dossiers = dossiers.filter((d) => d.id === dossierNeuf || reperes.some((r) => r.dossierId === d.id))
}
/** Dossier créé à l'instant et encore vide : protégé d'une normalisation qui le
 * balaierait avant qu'on ait pu y glisser quoi que ce soit. */
let dossierNeuf = -1

/**
 * LE REBASAGE — la ligne obligatoire de la décision A.
 *
 * Appelée depuis la boucle de `main.ts` qui décale déjà traits, index, chunks et
 * tuiles. Tout ce qui porte des coordonnées monde y passe : les repères ET la
 * pose de session. Rien d'autre du module n'en porte (les prédéfinis sont
 * calculés, justement pour ne pas avoir à figurer ici).
 */
export function shiftReperes(dx: number, dy: number): void {
  for (const r of reperes) {
    // T5c : le rite de rebasage translate le monde de la RACINE — le monde
    // PROFOND, exprimé dans ses nœuds, est INVARIANT par ce rite. Un repère
    // profond décalé du vecteur racine partirait de 2^(32·étage) fois le bon
    // vecteur DANS son nœud. Même invariant que la boucle des traits et
    // `stack.shift` (correctif B-1 : les trois sites filtrent désormais).
    if (r.nd !== undefined && r.nd !== 0) continue
    r.x -= dx
    r.y -= dy
  }
  if (poseSession !== null && (poseSession.nd === undefined || poseSession.nd === 0)) {
    poseSession.x -= dx
    poseSession.y -= dy
  }
  // Le référentiel persisté a changé : les repères doivent être réécrits, comme
  // les traits le sont juste à côté (`persist.markDirty` par trait).
  if (reperes.length > 0) hote?.enregistrer()
}

/** Pose d'ouverture du document (🏠 Session), à (re)prendre à chaque document. */
export function noterSession(p: Pose): void {
  poseSession = { ...p }
}

// --------------------------------------------------------------- les prédéfinis

interface Predefini {
  cle: string
  icone: string
  nom: string
  aide: string
  /** Rend `false` quand rien n'a été commandé à la caméra (le refus est déjà
   * dit) — la pellicule n'allume alors pas une carte qui n'a mené nulle part. */
  aller: () => boolean
}

function predefinis(): Predefini[] {
  return [
    {
      cle: 'origine',
      icone: '🐣',
      nom: 'Origine',
      aide: "Là où le dessin a commencé — le premier trait du document (et non le point zéro, qui n'est pas un lieu : il se déplace avec l'origine flottante)",
      aller: () => {
        const o = hote?.origineDocument() ?? null
        if (o === null) {
          hote?.toast("Aucun trait dans ce document — l'origine n'a pas encore de lieu")
          return false
        }
        hote?.allerA({ x: o.x, y: o.y, zoom: 1, angle: 0 }, false)
        return true
      },
    },
    {
      cle: 'session',
      icone: '🏠',
      nom: 'Session',
      aide: "La vue par laquelle vous avez ouvert ce document (remise à zéro à chaque ouverture)",
      aller: () => {
        if (poseSession === null) {
          hote?.toast('Pas encore de pose de session')
          return false
        }
        hote?.allerA(poseSession, false)
        return true
      },
    },
    {
      cle: 'globale',
      icone: '🌍',
      nom: 'Vue globale',
      aide: 'Tout le dessin à l’écran — recalculé à chaque appel, comme la touche F',
      aller: () => hote?.cadrerTout() ?? false,
    },
  ]
}

// ---------------------------------------------------------------- les commandes

function refuse(quoi: string): boolean {
  if (hote === null) return true
  if (hote.gesteActif()) {
    hote.toast(`Terminez le geste avant de ${quoi}`)
    return true
  }
  return false
}

export function ajouterRepere(nom?: string): Repere | null {
  if (hote === null || refuse('poser un repère')) return null
  // `poseAncrable` et non `poseCourante` (T5c) : poser un repère sur un étage
  // VIERGE doit le matérialiser — l'adresse d'un nœud provisoire ne survivrait
  // pas au rechargement (la persistance ne l'écrit jamais).
  const p = hote.poseAncrable()
  const r: Repere = {
    id: nextId++,
    nom: texte(nom, `Repère ${reperes.length + 1}`),
    x: p.x,
    y: p.y,
    zoom: p.zoom,
    angle: p.angle,
    cree: Date.now(),
    // Le NŒUD de l'adresse (T5c) — omis à la racine : un repère de surface
    // garde l'enregistrement d'avant, au bit.
    ...(p.nd !== undefined && p.nd !== 0 ? { nd: p.nd } : {}),
  }
  // En TÊTE : le dernier posé est celui qu'on cherche (EP trie par date par
  // défaut). Un repère neuf n'entre dans aucun dossier — l'utilisateur l'y
  // glisse s'il le veut.
  reperes.unshift(r)
  normaliser()
  hote.enregistrer()
  hote.toast(`Repère « ${r.nom} » posé`)
  // COALESCÉ : la carte apparaît à la frame suivante au plus tard, et une
  // rafale de poses ne reconstruit la pellicule qu'UNE fois. Le geste du bouton
  // est inchangé à l'œil — voir `rendreBientot`.
  rendreBientot()
  return r
}

/**
 * LA POSE D'UN REPÈRE — **une seule écriture** pour ses deux consommateurs (le
 * clic sur une rangée et le lien `#r=`), parce que la moitié oubliée n'est
 * jamais celle qu'on regarde (n°115).
 *
 * ⚠️ ELLE PORTE LE NŒUD, et c'est le correctif : `chargerReperes` valide `nd`
 * depuis le disque (`ndValide`) et le range sur le rec — puis les deux
 * consommateurs construisaient une pose SANS lui. Un repère profond serait donc
 * parti à la racine **en silence**, et le garde de l'hôte, qui existe justement
 * pour nommer ce cas (`allerA`, dans `main.ts`), n'aurait jamais été atteint :
 * il n'y avait plus de `nd` à voir. Aucun repère n'en porte aujourd'hui
 * (`poseCourante` enregistre une pose de racine), donc la pose produite est
 * identique champ pour champ.
 */
function poseDuRepere(r: Repere): Pose {
  const p: Pose = { x: r.x, y: r.y, zoom: r.zoom, angle: r.angle }
  if (r.nd !== undefined) p.nd = r.nd
  return p
}

function allerAuRepere(r: Repere): void {
  if (hote === null) return
  hote.allerA(poseDuRepere(r), false)
}

/** RECENTRER (EP : « met à jour la position sans recréer ») — le repère prend
 * la vue courante et garde son nom, sa place et son dossier.
 * T5c (dette B11 soldée) : le NŒUD suit la pose — l'ancien code réécrivait
 * `x/y/zoom` depuis la vue sans toucher `r.nd`, et un repère profond recentré
 * devenait une pose de racine ÉTIQUETÉE d'un étage (ou l'inverse) : exactement
 * ce que `poseDuRepere` existe pour empêcher. Même ancrage qu'au posé. */
function recentrer(r: Repere): void {
  if (hote === null || refuse('recentrer un repère')) return
  const p = hote.poseAncrable()
  r.x = p.x
  r.y = p.y
  r.zoom = p.zoom
  r.angle = p.angle
  if (p.nd !== undefined && p.nd !== 0) r.nd = p.nd
  else delete r.nd
  // La vue a changé : sa vignette aussi (TP1), et c'est désormais LÀ qu'on est.
  // Avant `rendre`, qui les montre.
  capturerVignette(r)
  designerIci(r)
  hote.enregistrer()
  // Le mot de l'action qui l'a demandé (TP2 : « Mettre à jour avec la vue »).
  hote.toast(`« ${r.nom} » mis à jour avec la vue courante`)
  rendre()
}

/** LA VIGNETTE D'UN REPÈRE = la vue courante, qui EST la sienne au moment où
 * on l'appelle (posé, recentrage). Ses deux appelants viennent de CHANGER la
 * pose du repère : une capture refusée ne garde donc pas l'ancienne image
 * (elle montrerait l'ancien lieu), la carte repasse à l'aplat. */
function capturerVignette(r: Repere): void {
  if (hote === null) return
  // PAS EN VOL (garde TP1) : la pose posée est alors la DESTINATION
  // (`poseCameraEnregistrable`), mais la capture photographierait la vue du
  // vol — une vignette qui ment sur son lieu.
  const v = hote.volEnCours() ? null : hote.vignetteVue(VIGNETTE_L)
  if (v !== null) vignettes.set(r.id, v)
  else vignettes.delete(r.id)
}

/** POSER DEPUIS L'INTERFACE (« + » de la pellicule) : le
 * repère ET sa vignette. L'API pose par `ajouterRepere` seul — une rafale de
 * soixante-quatre poses ne doit pas payer soixante-quatre captures. */
function poserDepuisUi(): void {
  const r = ajouterRepere()
  if (r === null) return
  capturerVignette(r)
  designerIci(r)
}

/**
 * CE REPÈRE EST CELUI DE LA VUE (posé ou recentré à l'instant) : la carte
 * bleue, c'est lui — et pas un autre posé au même endroit plus tôt, que la
 * reconnaissance par la pose aurait trouvé d'abord. Posé sur l'ÉTAT : la
 * reconstruction qui suit (`rendre`, ou celle de la frame suivante) l'applique.
 */
function designerIci(r: Repere): void {
  pelVoyage = { cle: `r${r.id}`, cible: poseDuRepere(r) }
  pelDernierId = r.id
  pelIci = `r${r.id}`
}

function renommer(r: Repere | DossierRepere, nom: string): void {
  r.nom = texte(nom, r.nom)
  hote?.enregistrer()
  rendre()
}

function supprimer(r: Repere): void {
  reperes = reperes.filter((x) => x.id !== r.id)
  vignettes.delete(r.id)
  normaliser()
  hote?.enregistrer()
  hote?.toast(`« ${r.nom} » supprimé`)
  rendre()
}

function supprimerDossier(d: DossierRepere): void {
  // Le CONTENU survit : supprimer un rangement n'est pas supprimer ce qui est
  // rangé dedans. Les membres sortent du dossier, à leur place actuelle — et le
  // message le DIT, avec leur nombre (TP2 : le dossier n'a plus de panneau où
  // l'on verrait ses rangées remonter).
  let n = 0
  for (const r of reperes) {
    if (r.dossierId !== d.id) continue
    delete r.dossierId
    n++
  }
  dossiers = dossiers.filter((x) => x.id !== d.id)
  if (dossierNeuf === d.id) dossierNeuf = -1
  normaliser()
  hote?.enregistrer()
  hote?.toast(
    n === 0
      ? `Dossier « ${d.nom} » supprimé`
      : `Dossier « ${d.nom} » supprimé — ${n === 1 ? 'son repère reste' : `ses ${n} repères restent`}, hors dossier`,
  )
  rendre()
}

export function ajouterDossier(): DossierRepere | null {
  if (hote === null) return null
  const d: DossierRepere = { id: nextId++, nom: `Dossier ${dossiers.length + 1}`, replie: false }
  dossiers.push(d)
  dossierNeuf = d.id
  hote.enregistrer()
  hote.toast(`Dossier « ${d.nom} » créé — glissez des repères dedans`)
  rendre()
  return d
}

/**
 * RÈGLE D'ADOPTION AU DÉPÔT — copiée de celle des calques (3D), volontairement :
 * une rangée posée STRICTEMENT entre deux membres d'un même dossier le rejoint ;
 * posée au bord ou ailleurs, elle est dehors. Locale, prévisible, et c'est elle
 * qui maintient l'invariant « membres consécutifs » sans normalisation cachée.
 */
function dossierALaPosition(index: number): number | undefined {
  const avant = index > 0 ? reperes[index - 1] : undefined
  const apres = index < reperes.length - 1 ? reperes[index + 1] : undefined
  return avant?.dossierId !== undefined && avant.dossierId === apres?.dossierId
    ? avant.dossierId
    : undefined
}

function deplacer(r: Repere, cible: number): void {
  const de = reperes.indexOf(r)
  if (de < 0 || cible < 0) return
  reperes.splice(de, 1)
  const at = Math.max(0, Math.min(cible, reperes.length))
  reperes.splice(at, 0, r)
  const d = dossierALaPosition(at)
  if (d === undefined) delete r.dossierId
  else r.dossierId = d
  if (r.dossierId !== undefined && r.dossierId === dossierNeuf) dossierNeuf = -1
  normaliser()
  hote?.enregistrer()
  rendre()
}

/**
 * DUPLIQUER (TP2) — un repère NEUF à la même pose (nœud compris), dans le même
 * dossier, juste APRÈS l'original ; la vignette est celle de la même vue. Le
 * suffixe « copie » tient dans la borne du nom : il n'est jamais coupé, c'est
 * le nom d'origine qui cède.
 */
function dupliquer(r: Repere): Repere | null {
  const i = reperes.indexOf(r)
  if (hote === null || i < 0) return null
  const c: Repere = { ...r, id: nextId++, nom: texte(`${r.nom.slice(0, NOM_MAX - 6)} copie`, r.nom), cree: Date.now() }
  reperes.splice(i + 1, 0, c)
  const v = vignettes.get(r.id)
  if (v !== undefined) vignettes.set(c.id, v)
  normaliser()
  hote.enregistrer()
  hote.toast(`« ${c.nom} » créé`)
  rendre()
  return c
}

/** Le dernier index de `reperes[]` habité par le dossier, ou −1. */
function finDuDossier(dossierId: number | undefined): number {
  let k = -1
  for (let i = 0; i < reperes.length; i++) if (reperes[i]!.dossierId === dossierId) k = i
  return k
}

/**
 * RANGER (TP2, « Ranger dans… » et le dépôt sur un titre de dossier) — dans un
 * dossier habité, le repère prend la FIN de son groupe ; dans un dossier vide
 * (neuf) ou hors dossier, il reste à sa place — hors dossier, juste après le
 * groupe qu'il quitte : il ne saute pas au bout de la bande.
 */
function ranger(r: Repere, dossierId: number | undefined): void {
  const de = reperes.indexOf(r)
  if (de < 0 || r.dossierId === dossierId) return
  // Le dossier visé a pu disparaître pendant que le menu était ouvert (API,
  // import) : y ranger ferait un membre orphelin, un groupe sans titre.
  if (dossierId !== undefined && !dossiers.some((d) => d.id === dossierId)) {
    hote?.toast('Ce dossier n’existe plus')
    return
  }
  const quitte = r.dossierId
  reperes.splice(de, 1)
  const k = finDuDossier(dossierId === undefined ? quitte : dossierId)
  reperes.splice(k < 0 ? de : k + 1, 0, r)
  if (dossierId === undefined) delete r.dossierId
  else r.dossierId = dossierId
  if (dossierId === dossierNeuf) dossierNeuf = -1
  normaliser()
  hote?.enregistrer()
  const d = dossierId === undefined ? undefined : dossiers.find((x) => x.id === dossierId)
  hote?.toast(d === undefined ? `« ${r.nom} » sorti du dossier` : `« ${r.nom} » rangé dans « ${d.nom} »`)
  rendre()
}

/** NOUVEAU DOSSIER (TP2) — créé AVEC le repère qui le demande : un dossier vide
 * serait un état sans contenu (`normaliser`), et la pellicule n'en montre pas. */
function nouveauDossierPour(r: Repere): void {
  if (!reperes.includes(r)) return
  // Le PREMIER nom libre : après une suppression, « Dossier 2 » peut exister
  // alors que deux dossiers seulement vivent.
  let k = 1
  while (dossiers.some((x) => x.nom === `Dossier ${k}`)) k++
  const d: DossierRepere = { id: nextId++, nom: `Dossier ${k}`, replie: false }
  dossiers.push(d)
  ranger(r, d.id)
}

/**
 * LE DÉPÔT D'UN GLISSER (TP2) — AVANT le repère `avant` (`null` : en fin de
 * bande), dans `dossierId` (absent : hors dossier). Les emplacements sont
 * construits pour que le groupe reste d'un seul tenant (avant un membre = dans
 * son dossier) ; `normaliser` le rétablit de toute façon. Un dépôt à sa propre
 * place ne réécrit rien.
 */
function placer(r: Repere, avant: number | null, dossierId: number | undefined): void {
  const de = reperes.indexOf(r)
  if (de < 0) return
  if (dossierId !== undefined && !dossiers.some((d) => d.id === dossierId)) {
    hote?.toast('Ce dossier n’existe plus')
    return
  }
  // « Avant moi-même » : avant celui qui me suit.
  if (avant === r.id) avant = reperes[de + 1]?.id ?? null
  reperes.splice(de, 1)
  let at = avant === null ? reperes.length : reperes.findIndex((x) => x.id === avant)
  if (at < 0) at = reperes.length
  reperes.splice(at, 0, r)
  if (at === de && r.dossierId === dossierId) return
  if (dossierId === undefined) delete r.dossierId
  else r.dossierId = dossierId
  if (dossierId === dossierNeuf) dossierNeuf = -1
  normaliser()
  hote?.enregistrer()
  rendre()
}

// ------------------------------------------------------------------ liens #hash

/**
 * LIENS INTERNES — l'équivalent des *Internal Links* d'EP, en mieux : chez eux
 * un lien ne vaut que sur l'appareil, chez nous c'est une adresse d'URL.
 *
 * DEUX FORMES, et la différence est celle de leur DURÉE DE VIE :
 *
 *  • `#r=<id>` — désigne un REPÈRE. Robuste : le repère participe au rebasage,
 *    donc le lien reste juste même après que le référentiel a bougé. C'est la
 *    forme que produit « Copier le lien » sur une rangée.
 *  • `#v=<x>,<y>,<z>[,<a>]` — une VUE brute. Pratique (elle ne demande pas de
 *    poser un repère) mais ses coordonnées vivent dans le référentiel flottant
 *    du moment : après un rebasage — rare, au-delà de 1e12 — elle désigne un
 *    autre endroit. La limite est écrite ici plutôt que découverte à l'usage.
 */
export function lienDuRepere(r: Repere): string {
  return `${location.origin}${location.pathname}${location.search}#r=${r.id}`
}

export function lienDeLaVue(p: Pose): string {
  // Les zéros de queue ne se retirent que DERRIÈRE un point, mantisse d'une
  // exponentielle comprise : dès |v| ≥ 1e11, `toPrecision(12)` d'un non-entier
  // n'a plus de point, et le retrait d'avant écrivait 100000000000,4 « 1 ».
  const n = (v: number): string => {
    if (Number.isInteger(v)) return String(v)
    const [m, e] = v.toPrecision(12).split('e')
    const court = m!.includes('.') ? m!.replace(/\.?0+$/, '') : m!
    return e === undefined ? court : `${court}e${e}`
  }
  const base = `${location.origin}${location.pathname}${location.search}#v=${n(p.x)},${n(p.y)},${n(p.zoom)}`
  return p.angle === 0 ? base : `${base},${n(p.angle)}`
}

/**
 * Lit le hash au démarrage. Un hash valide PRIME sur la caméra restaurée — on
 * suit le lien qu'on a cliqué — mais il n'écrase pas la pose enregistrée du
 * document tant que l'utilisateur n'a pas bougé la caméra lui-même
 * (`hote.poseDeLien`) : suivre un lien partagé ne doit pas détruire l'endroit où
 * son destinataire avait laissé SON document.
 *
 * Défensif de bout en bout : un hash qu'on ne comprend pas est NOMMÉ en console
 * et ignoré. Jamais un crash, et jamais une caméra envoyée n'importe où.
 */
export function appliquerHash(): { applique: boolean; forme: string | null; raison: string | null } {
  const h = location.hash.replace(/^#/, '')
  if (h.length === 0) return { applique: false, forme: null, raison: null }
  const rate = (raison: string): { applique: boolean; forme: string | null; raison: string } => {
    console.warn(`[encre] lien ignoré — ${raison} (${location.hash})`)
    return { applique: false, forme: null, raison }
  }
  const mR = /^r=(\d+)$/.exec(h)
  if (mR) {
    const id = Number(mR[1])
    const r = reperes.find((x) => x.id === id)
    if (!r) return rate(`aucun repère n'a l'identifiant ${id} dans ce document`)
    hote?.allerA(poseDuRepere(r), true)
    hote?.poseDeLien()
    return { applique: true, forme: 'repère', raison: null }
  }
  const mV = /^v=(-?[\d.eE+-]+),(-?[\d.eE+-]+),(-?[\d.eE+-]+)(?:,(-?[\d.eE+-]+))?$/.exec(h)
  if (mV) {
    const x = Number(mV[1])
    const y = Number(mV[2])
    const z = Number(mV[3])
    const a = mV[4] === undefined ? 0 : Number(mV[4])
    if (![x, y, z, a].every(Number.isFinite)) return rate('coordonnées non numériques')
    if (z <= 0) return rate(`zoom invalide (${z})`)
    hote?.allerA({ x, y, zoom: z, angle: a }, true)
    hote?.poseDeLien()
    return { applique: true, forme: 'vue', raison: null }
  }
  return rate('forme inconnue (attendu #r=<id> ou #v=<x>,<y>,<zoom>)')
}

function copier(texteACopier: string, quoi: string): void {
  navigator.clipboard?.writeText(texteACopier).then(
    () => hote?.toast(`${quoi} copié dans le presse-papier`),
    // Le presse-papier peut refuser (permission, page non focalisée) : on le DIT
    // et on met le lien dans la console, plutôt que de laisser croire que c'est
    // fait (leçon n°64 : un échec indiscernable d'un succès est un bug).
    () => {
      console.warn(`[encre] presse-papier refusé — ${quoi} : ${texteACopier}`)
      hote?.toast('Presse-papier refusé par le navigateur — le lien est dans la console')
    },
  )
}

// ------------------------------------------------------------ la reconstruction

/**
 * COMBIEN DE FOIS LA PELLICULE A ÉTÉ RECONSTRUITE — sonde de banc, un entier.
 * (Jusqu'à TP1, le panneau de gestion ; il est retiré en TP2 et la pellicule
 * est désormais la seule liste des repères.)
 *
 * ⚠️ ELLE EXISTE PARCE QUE LE COÛT EST INVISIBLE. Reconstruire la liste est
 * juste : l'écran est correct après, quel que soit le nombre de fois. Un banc
 * ne peut donc pas distinguer « une fois » de « soixante-quatre fois » en
 * regardant le DOM — seul un compteur le dit (leçon n°104 : une règle non
 * comptée n'est qu'une intention).
 */
let rendus = 0

/** Le rappel de reconstruction programmé, ou `0`. */
let rendreHandle = 0

/**
 * RECONSTRUIRE **AU PLUS TARD À LA FRAME SUIVANTE**, et une seule fois quoi
 * qu'il arrive.
 *
 * ⚠️ POUR LE POSÉ, ET POUR LUI SEUL. `rendre()` vide la bande et recrée chaque
 * carte : c'est du DOM en O(repères), et `ajouterRepere` l'appelait une fois
 * par repère. Au doigt, c'est une fois par seconde et personne ne le voit ; par
 * `reperes.creer`, un modèle peut en poser soixante-quatre dans un pas de file,
 * et la liste était alors reconstruite soixante-quatre fois — quadratique,
 * dans le ticker de drainage.
 *
 * Les autres appelants gardent `rendre()` SYNCHRONE, délibérément : l'ouverture
 * de la pellicule en dépend (elle rend juste avant de se montrer), et la
 * différer y ferait apparaître une bande vide le temps d'une frame.
 */
function rendreBientot(): void {
  if (rendreHandle !== 0) return
  rendreHandle = requestAnimationFrame(() => {
    rendreHandle = 0
    rendre()
  })
}

function rendre(): void {
  /**
   * UNE RECONSTRUCTION SYNCHRONE REND CADUQUE CELLE QUI ÉTAIT PROGRAMMÉE.
   *
   * ⚠️ ET IL FAUT ANNULER LE RAPPEL, pas seulement baisser un drapeau. Remettre
   * un booléen à faux ici ne décommande RIEN — le rappel déjà programmé
   * tournerait quand même, et un `rendreBientot()` survenu entre-temps en
   * programmerait un SECOND : deux reconstructions au lieu d'une, soit
   * l'inverse de l'effet cherché. `cancelAnimationFrame` est la seule forme qui
   * tienne. (Pas d'auto-annulation possible : le rappel remet `rendreHandle` à
   * zéro AVANT d'appeler `rendre`.)
   */
  if (rendreHandle !== 0) {
    cancelAnimationFrame(rendreHandle)
    rendreHandle = 0
  }
  rendrePellicule()
}

export function rafraichirReperes(): void {
  rendre()
}

export function installReperes(h: RepereHote): void {
  hote = h
  /* LE LIEN DE LA VUE (TP2 : dans Actions › Partager — la gestion des repères
     qui le portait est retirée). */
  const btnLien = document.getElementById('rep-lien')
  btnLien?.addEventListener('click', () => {
    if (hote === null) return
    // T5c : le lien `#v=` reste en pose COMPOSÉE (le domaine lisible d'une
    // URL) — `poseLien` la rend, avec le drapeau qui dit quand la profondeur
    // dépasse ce qu'un f64 composé adresse au pixel : on copie quand même, en
    // le DISANT (un lien approximatif annoncé vaut mieux qu'un bouton muet).
    {
      const l = hote.poseLien()
      if (l.approx) hote.toast('Lien copié — position approximative à cette profondeur (préfère un repère)')
      copier(lienDeLaVue(l.pose), 'Lien de la vue')
    }
  })
  // Même câblage que les autres boutons de la barre haute : `stopPropagation`
  // parce qu'un tap d'interface ne doit jamais atteindre les filets
  // `window.pointer*` de main.ts (leçon n°70).
  // TP1 : l'icône ouvre la PELLICULE ; TP2 : la gestion est dans ses cartes.
  const btn = document.getElementById('btn-reperes')
  btn?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    togglePopover('pellicule')
  })
  installPellicule()
  onPopoverChange(() => {
    const pellicule = pelEl !== null && pelEl.classList.contains('ouvert')
    // L'INDICATEUR : le bouton s'allume tant que la pellicule est là (règle UX
    // de Reda — jamais d'état sans indicateur). Il se DÉRIVE de la classe, il
    // n'est pas tenu à part : deux vérités divergeraient (leçon n°83).
    btn?.classList.toggle('actif', pellicule)
    if (pellicule === pelOuverte) return
    pelOuverte = pellicule
    if (pellicule) {
      // Ouvrir REDESSINE : les trois prédéfinis dépendent du document (Origine
      // suit le premier trait, Session la pose d'ouverture) et les échelles en
      // survol du repère lui-même. Une bande qui rouvre périmée ment.
      pelIci = null
      rendrePellicule()
      allumerIci(true)
    } else {
      // Fermée : plus de suivi, plus d'effacement, plus de menu ni de glisser
      // — rien ne lui survit.
      if (pelSuivi !== null) clearTimeout(pelSuivi)
      pelSuivi = null
      poserEnVol(false)
      fermerMenu(false)
      abandonnerAppui()
    }
  })
  rendre()
}

/* ════════════════ LA PELLICULE DES REPÈRES (bloc 7, TP1) ════════════════
 *
 * Reda (05/10) : le panneau des repères, au milieu, MASQUE le canvas, et voler
 * d'un repère à l'autre derrière lui « enlève toute la beauté du changement de
 * caméra ». Réponse retenue (`docs/ui-procreate/5-audit-captures-reda-05-10.md`
 * § 5) : une BANDE BASSE et fine, comme la barre de l'Assistant d'animation de
 * Procreate — des cartes qu'on touche, le canvas au-dessus couvert par rien.
 *
 *  · UN POPOVER DE LA FAMILLE (`POPOVERS`, `tools.ts`), FLOTTANT pour toujours :
 *    elle hérite d'Échap, de l'exclusion des panneaux pleins (Studio, Galerie,
 *    Aide la ferment) et de l'indicateur du bouton, mais elle ne se ferme ni
 *    quand un autre panneau s'ouvre ni au premier geste sur le canvas — on
 *    dessine et on navigue avec elle ouverte, et elle n'écoute pas la toile.
 *  · TAPER UNE CARTE = le voyage existant (`allerA`, le vol A36/P1). Pendant le
 *    vol, elle s'efface en fondu (`.en-vol`, CSS) et revient à l'arrivée.
 *  · LA CARTE BLEUE dit où l'on est : la vue courante est-elle celle d'un
 *    repère (même nœud, à 1 px écran près, même zoom, même angle) ? Elle se
 *    réévalue à l'ouverture, au retour d'un vol, et quand la caméra bouge —
 *    par `vueBougee`, appelée par le ticker dans son bloc `camera.dirty`, qui
 *    ne fait qu'armer UN minuteur (≤ 10 Hz) : zéro DOM dans la frame.
 *  · LA GESTION EST DANS LES CARTES (TP2, ⚙ et le panneau d'avant retirés) :
 *    l'appui long — clic droit, touche Menu, Maj+F10 — ouvre le menu de la
 *    carte (renommer, mettre à jour avec la vue, dupliquer, lien, ranger,
 *    supprimer en deux temps) ou du titre d'un dossier (renommer, supprimer) ;
 *    tenu puis glissé, il soulève la carte pour la déplacer ou la ranger.
 *    L'appui long ne vole JAMAIS ; le tap court, si.
 *
 * HORS DU CHEMIN POINTEUR→PIXEL : rien ici n'écoute le canvas, aucune vignette
 * n'est calculée par frame (capture au « + » et au recentrage seulement), et la
 * reconstruction des cartes suit les mutations du modèle. Les écouteurs de
 * fenêtre d'un appui ne vivent que du posé sur une carte à son relâché.
 */

/** Ce que la pellicule montre d'un prédéfini : son glyphe et son nom. */
function cartePredefini(p: Predefini): HTMLButtonElement {
  const b = document.createElement('button')
  b.className = 'pel-carte predefini'
  b.dataset.cle = p.cle
  b.title = p.nom
  const g = document.createElement('span')
  g.className = 'pel-glyphe'
  g.textContent = p.icone
  b.appendChild(g)
  const n = document.createElement('span')
  n.className = 'pel-nom'
  n.textContent = p.nom
  b.appendChild(n)
  // Pas de menu (rien à gérer : ils sont calculés) — mais le même appui : un
  // appui long n'y vole pas plus que sur une carte de repère.
  armerAppui(b, null, () => voyager(p.cle, null, () => p.aller(), null))
  return b
}

function carteRepere(r: Repere): HTMLButtonElement {
  const b = document.createElement('button')
  b.className = 'pel-carte'
  b.dataset.cle = `r${r.id}`
  b.dataset.id = String(r.id)
  /**
   * L'ÉCHELLE EN SURVOL, EN CLAIR (« ×3,0·10⁸ »), jamais en chiffre sur la
   * carte. L'étage d'un repère profond suit : son zoom est LOCAL à l'étage, et
   * le dire seul serait un indicateur qui ment. Les trois états des badges
   * du panneau d'avant (é⟨n⟩, é?, ≈) sont dits ici en clair.
   */
  let titre = `${r.nom} · ${texteEchelle(r.zoom)}`
  if (r.nd !== undefined && r.nd !== 0) {
    const et = hote?.etageDuNoeud(r.nd) ?? null
    titre += et === null ? ' · étage inconnu' : ` · étage ${et}`
    // Un étage inconnu de CE document ne se suit pas (le clic le dit) : la
    // carte le montre d'avance, atténuée.
    if (et === null) b.classList.add('inconnu')
  } else if (poseComposeeApproximative(r.x, r.y, r.zoom)) {
    titre += ' · position approximative'
  }
  b.title = `${titre} · appui long : gérer`
  const v = vignettes.get(r.id)
  if (v !== undefined) {
    const img = document.createElement('img')
    img.className = 'pel-vignette'
    img.alt = ''
    // Jamais le glisser NATIF d'une image (TP2) : il annule le pointeur
    // (`pointercancel`) au premier mouvement et la carte ne se soulève pas.
    img.draggable = false
    img.src = v
    b.appendChild(img)
  } else {
    // Pas de vignette (repère d'une session d'avant, ou posé par l'API) : un
    // aplat et le signet, jamais une image vide qui ferait croire au papier.
    const g = document.createElement('span')
    g.className = 'pel-glyphe signet'
    b.appendChild(g)
  }
  const n = document.createElement('span')
  n.className = 'pel-nom'
  n.textContent = r.nom
  b.appendChild(n)
  armerAppui(b, `r${r.id}`, () => allerDepuisPellicule(r))
  return b
}

/**
 * RECONSTRUIT LES CARTES — à l'ouverture et à chaque mutation du modèle (par
 * `rendre`), jamais par frame. Le défilement est gardé : renommer une carte au
 * bout de la bande ne doit pas ramener la bande au début.
 */
function rendrePellicule(): void {
  if (!pelOuverte || pelDefile === null) return
  rendus++
  // Un glisser mesuré sur les cartes d'avant ne déciderait plus rien de juste
  // (leçon n°55) : il tombe, la carte reste où elle est.
  abandonnerAppui()
  const defile = pelDefile
  const x = defile.scrollLeft
  defile.textContent = ''
  for (const p of predefinis()) defile.appendChild(cartePredefini(p))
  if (reperes.length > 0) {
    const sep = document.createElement('span')
    sep.className = 'pel-sep'
    defile.appendChild(sep)
  }
  // Un GROUPE TITRÉ par run de dossier (l'invariant « membres consécutifs ») ;
  // replié, il ne montre que son titre.
  let groupe: HTMLElement | null = null
  let dossierCourant = -1
  for (let i = 0; i < reperes.length; i++) {
    const r = reperes[i]!
    if (r.dossierId === undefined) {
      groupe = null
      dossierCourant = -1
      defile.appendChild(carteRepere(r))
      continue
    }
    if (r.dossierId !== dossierCourant) {
      dossierCourant = r.dossierId
      const d = dossiers.find((x) => x.id === dossierCourant)
      groupe = document.createElement('div')
      groupe.className = 'pel-dossier'
      groupe.dataset.dossier = String(dossierCourant)
      if (d !== undefined) {
        const t = document.createElement('button')
        t.className = 'pel-dossier-titre'
        t.dataset.cle = `d${d.id}`
        t.textContent = `${d.replie ? '▸' : '▾'} ${d.nom}`
        t.title = `${d.replie ? 'Déplier' : 'Replier'} · appui long : renommer, supprimer`
        armerAppui(t, `d${d.id}`, () => {
          d.replie = !d.replie
          hote?.enregistrer()
          rendre()
        })
        groupe.appendChild(t)
      }
      defile.appendChild(groupe)
      if (d?.replie === true) {
        while (i + 1 < reperes.length && reperes[i + 1]!.dossierId === dossierCourant) i++
        continue
      }
    }
    groupe!.appendChild(carteRepere(r))
  }
  defile.scrollLeft = x
  // Les cartes sont neuves : la bleue se repose sur l'état, sans recalcul.
  const ici = pelIci
  pelIci = null
  poserIci(ici)
  // Le menu ouvert vise désormais la carte NEUVE du même repère — ou se ferme
  // si son repère (son dossier) n'existe plus.
  if (menuCle !== null) {
    const c = sujetDuMenu() === null ? null : carteDe(menuCle)
    if (c === null) fermerMenu(false)
    else {
      c.setAttribute('aria-expanded', 'true')
      menuCarteX = c.getBoundingClientRect().left
      menuPose?.actualiser()
    }
  }
}

/** Allume UNE carte (ou aucune), par sa clé. N'écrit qu'au changement
 * (`rendrePellicule`, qui pose des cartes neuves, remet `pelIci` à `null`). */
function poserIci(cle: string | null): void {
  if (cle === pelIci) return
  pelIci = cle
  if (pelDefile === null) return
  for (const c of pelDefile.querySelectorAll('.pel-carte.ici')) {
    c.classList.remove('ici')
    c.removeAttribute('aria-current')
  }
  if (cle === null) return
  const c = pelDefile.querySelector<HTMLElement>(`.pel-carte[data-cle="${cle}"]`)
  if (c === null) return
  c.classList.add('ici')
  c.setAttribute('aria-current', 'location')
}

/**
 * MÊME VUE ? — même nœud, centre à 1 px ÉCRAN près (écart monde × zoom local :
 * deux grandeurs du même nœud, n°50), zoom à 0,1 % près, même angle. La
 * tolérance absorbe l'arrondi d'une arrivée de vol, pas un pan de la main.
 */
function memeVue(a: Pose, b: Pose): boolean {
  if (ndValide(a.nd) !== ndValide(b.nd)) return false
  if (!(Math.abs(a.zoom / b.zoom - 1) < 1e-3)) return false
  if (Math.abs(a.x - b.x) * b.zoom > 1 || Math.abs(a.y - b.y) * b.zoom > 1) return false
  return Math.abs(a.angle - b.angle) < 1e-4
}

/**
 * QUELLE CARTE EST « ICI » ? Le dernier voyage de la pellicule d'abord (c'est
 * lui qui sait où mènent Origine et Vue globale, recalculés), puis Session,
 * puis les repères de l'utilisateur dans l'ordre de la bande. O(repères), au
 * plus dix fois par seconde et seulement pellicule ouverte.
 */
function allumerIci(defiler = false): void {
  if (hote === null || !pelOuverte) return
  const vue = hote.poseCourante()
  let cle: string | null = null
  if (pelVoyage !== null && memeVue(vue, pelVoyage.cible)) cle = pelVoyage.cle
  else if (poseSession !== null && memeVue(vue, poseSession)) cle = 'session'
  else {
    for (const r of reperes) {
      if (memeVue(vue, poseDuRepere(r))) {
        cle = `r${r.id}`
        break
      }
    }
  }
  poserIci(cle)
  if (cle !== null && cle.startsWith('r')) pelDernierId = Number(cle.slice(1))
  if (defiler && cle !== null) {
    pelDefile?.querySelector(`.pel-carte[data-cle="${cle}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}

/** Efface (vol en cours) ou rend la pellicule. */
function poserEnVol(v: boolean): void {
  if (v === pelEnVol) return
  pelEnVol = v
  pelEl?.classList.toggle('en-vol', v)
  // Le menu d'une carte et un glisser ne survivent pas à la bande effacée :
  // ils viseraient des cartes qu'on ne voit plus.
  if (v) {
    fermerMenu(false)
    abandonnerAppui()
  }
}

/** Le SUIVI : effacée tant que le vol dure, puis la carte bleue réévaluée.
 * Pendant un vol il se réarme seul — une interruption sans frame de caméra
 * (rare) ne doit pas laisser la pellicule effacée. */
function suivreVue(): void {
  pelSuivi = null
  if (!pelOuverte || hote === null) return
  const vol = hote.volEnCours()
  poserEnVol(vol)
  if (vol) {
    pelSuivi = setTimeout(suivreVue, PEL_SUIVI_MS)
    return
  }
  allumerIci()
}

/**
 * LA CAMÉRA A BOUGÉ — appelée par le TICKER (bloc `camera.dirty` de main.ts),
 * donc dans la frame : pellicule fermée, une lecture de booléen ; ouverte, au
 * plus un `setTimeout` armé par période. Ni DOM, ni allocation, ni calcul ici.
 */
export function vueBougee(): void {
  if (!pelOuverte || pelSuivi !== null) return
  pelSuivi = setTimeout(suivreVue, PEL_SUIVI_MS)
}

/**
 * UN VOYAGE DEPUIS LA PELLICULE : le chemin existant, puis l'effacement TOUT
 * DE SUITE si le voyage vole (pas au prochain pas du suivi).
 *
 * LA CIBLE qu'on reconnaîtra à l'arrivée : celle du repère quand on la connaît
 * (un voyage refusé — étage inconnu — laisse la caméra ailleurs, la carte ne
 * s'allume donc pas) ; pour un prédéfini, calculé, la pose courante JUSTE APRÈS
 * le départ, qui pendant un vol est sa DESTINATION (`poseCameraEnregistrable`).
 * Un prédéfini qui n'a rien commandé (`false` : document vide, pas de
 * session, rien à cadrer) ne devient pas la cible.
 */
function voyager(cle: string, id: number | null, aller: () => boolean, cible: Pose | null): void {
  if (hote === null) return
  if (aller()) pelVoyage = { cle, cible: cible ?? hote.poseCourante() }
  if (id !== null) pelDernierId = id
  if (pelSuivi !== null) clearTimeout(pelSuivi)
  suivreVue()
}

function allerDepuisPellicule(r: Repere): void {
  voyager(`r${r.id}`, r.id, () => {
    allerAuRepere(r)
    return true
  }, poseDuRepere(r))
}

/**
 * ← / → : LE REPÈRE VOISIN, pellicule ouverte (main.ts, dans le bloc des
 * flèches, sans sélection — le nudge est plus intérieur). Rend `true` quand la
 * touche est consommée. L'ordre est celui de la BANDE (les membres d'un dossier
 * replié n'y sont pas) ; sans carte bleue, la base est le dernier repère visé.
 * Au bout de la bande, rien : la touche ne boucle pas.
 */
export function pelliculeFleche(sens: -1 | 1): boolean {
  if (!pelOuverte || pelDefile === null) return false
  if (refuse('changer de repère')) return true
  const ids = [...pelDefile.querySelectorAll<HTMLElement>('.pel-carte[data-id]')].map((c) => Number(c.dataset.id))
  if (ids.length === 0) return true
  // EN VOL, la base est la DESTINATION (`pelDernierId`) : la carte bleue est
  // encore celle du départ — elle ne se réévalue qu'à l'arrivée — et → → à
  // 200 ms ramenait sur le 1er voisin au lieu du 2e (garde TP1).
  const ici = !pelEnVol && !hote!.volEnCours() && pelIci !== null && pelIci.startsWith('r')
    ? Number(pelIci.slice(1))
    : pelDernierId
  const k = ici === null ? -1 : ids.indexOf(ici)
  const cible = k < 0 ? (sens > 0 ? 0 : ids.length - 1) : k + sens
  if (cible < 0 || cible >= ids.length) return true
  const r = reperes.find((x) => x.id === ids[cible])
  if (r === undefined) return true
  pelDefile.querySelector(`.pel-carte[data-id="${r.id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  allerDepuisPellicule(r)
  return true
}

/* ════════════ LA GESTION DANS LA PELLICULE (bloc 7, TP2) ════════════
 *
 * Reda (05/10, `docs/ui-procreate/5-…` § 5) : « un appui long sur une carte
 * ouvre le menu… on glisse une carte pour réordonner ». Le panneau de gestion
 * et son ⚙ sont retirés : chacune de leurs actions a sa maison ici, sauf le
 * lien de la VUE (Actions › Partager) et l'aide (Actions › Aide).
 *
 *  · UN APPUI = du posé sur une carte à son relâché, UN porteur (n°55). Le tap
 *    court garde son clic (le vol, le pli d'un dossier). Tenu 500 ms sans
 *    bouger de plus de 8 px : le menu. Bougé avant : ce n'est pas un tap
 *    (défilement au doigt, natif ; main qui glisse) — le clic est avalé.
 *    L'appui long n'appelle JAMAIS le vol : son clic est avalé aussi.
 *  · TENU PUIS GLISSÉ (une carte de repère) : le menu se ferme, la carte se
 *    soulève — un fantôme sous la pointe, un trait de dépôt entre deux cartes,
 *    un titre de dossier allumé quand on est dessus. Relâcher dépose ; relâcher
 *    HORS de la bande, Échap (ou la bande fermée, un vol, une reconstruction)
 *    annule SANS RIEN DÉCIDER.
 *  · LE MENU se pose au-dessus de la bande, pointe vers sa carte
 *    (`placement.ts`). Un posé dehors, Échap, Tab, un défilement qui déplace
 *    la carte, la bande effacée ou fermée le referment ; Échap ne ferme QUE
 *    lui (la pellicule reste). Supprimer arme d'abord (deux temps, comme le
 *    panneau d'avant : l'historique ne couvre pas les repères).
 *
 * Rien ici dans le chemin pointeur→pixel : les écouteurs de fenêtre ne vivent
 * que pendant un appui sur une carte, ceux du document que menu ouvert.
 */

/** La carte (ou le titre de dossier) d'une clé, dans la bande telle qu'elle est. */
function carteDe(cle: string): HTMLElement | null {
  return pelDefile?.querySelector<HTMLElement>(`[data-cle="${cle}"]`) ?? null
}

/** Ce que le menu ouvert gère, relu dans le MODÈLE (jamais un objet gardé
 * depuis l'ouverture, qu'une reconstruction aurait pu remplacer). */
function sujetDuMenu(): { r: Repere; d?: undefined } | { r?: undefined; d: DossierRepere } | null {
  if (menuCle === null) return null
  const id = Number(menuCle.slice(1))
  if (menuCle.startsWith('r')) {
    const r = reperes.find((x) => x.id === id)
    return r === undefined ? null : { r }
  }
  const d = dossiers.find((x) => x.id === id)
  return d === undefined ? null : { d }
}

function armerAppui(b: HTMLButtonElement, cle: string | null, tap: () => void): void {
  if (cle !== null) {
    b.setAttribute('aria-haspopup', 'menu')
    b.setAttribute('aria-expanded', 'false')
  }
  b.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    const ferme = pelFermeAuPose
    pelFermeAuPose = false
    // Un second doigt pendant un appui n'est pas un geste neuf : il ne touche
    // ni à l'appui ni à l'avalement du premier.
    if (e.button !== 0 || pelAppui !== null) return
    pelAvaleJusqua = ferme ? Infinity : 0
    pelAppui = {
      pointeur: e.pointerId,
      cle,
      x0: e.clientX,
      y0: e.clientY,
      t0: e.timeStamp,
      timer: setTimeout(appuiLong, APPUI_LONG_MS),
      tire: false,
      bouge: false,
      annule: ferme,
    }
    window.addEventListener('pointermove', appuiBouge)
    window.addEventListener('pointerup', appuiFin)
    window.addEventListener('pointercancel', appuiFin)
  })
  // Entrée native (focus souris) reste au bouton, comme `auBoutonUi` ; ESPACE
  // non : il descend au pan de `nav.ts`, comme l'ancien bouton du panneau —
  // une carte cliquée puis Espace ne vole pas (contrat 3i de `banc:ui-p0b`).
  b.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') e.stopPropagation()
    if (cle === null || !(e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey))) return
    e.preventDefault()
    e.stopPropagation()
    ouvrirMenu(cle)
  })
  b.addEventListener('contextmenu', (e) => {
    e.preventDefault()
    e.stopPropagation()
    // Le clic droit (et l'appui long des navigateurs qui le traduisent ainsi)
    // EST l'appui long : l'appui en cours a tiré.
    if (pelAppui !== null) {
      clearTimeout(pelAppui.timer)
      pelAppui.tire = true
    }
    if (cle !== null) ouvrirMenu(cle)
  })
  b.addEventListener('click', (e) => {
    e.stopPropagation()
    e.preventDefault()
    if (performance.now() < pelAvaleJusqua) {
      pelAvaleJusqua = 0
      return
    }
    // Le tap sur la carte dont le menu est ouvert le REFERME, rien d'autre.
    if (cle !== null && menuCle === cle) {
      fermerMenu(true)
      return
    }
    tap()
  })
}

function appuiLong(): void {
  const a = pelAppui
  if (a === null || a.bouge || a.annule) return
  a.tire = true
  pelAvaleJusqua = Infinity
  if (a.cle !== null) ouvrirMenu(a.cle)
}

function appuiBouge(e: PointerEvent): void {
  const a = pelAppui
  if (a === null || e.pointerId !== a.pointeur) return
  // Bouton relevé ailleurs (relâché hors de la fenêtre, onglet quitté) : ni
  // `pointerup` ni `pointercancel` ne viennent — le mouvement le dit (comme
  // `rowdrag.ts`). L'appui est fini, sans rien décider.
  if (e.buttons === 0) {
    appuiFin(e)
    return
  }
  if (pelGlisse !== null) {
    glisser(e.clientX, e.clientY)
    return
  }
  if (a.annule || a.bouge || Math.hypot(e.clientX - a.x0, e.clientY - a.y0) <= APPUI_TOLERANCE_PX) return
  if (!a.tire) {
    // Avant le terme : un défilement, ou une main qui glisse — plus un tap.
    clearTimeout(a.timer)
    a.bouge = true
    return
  }
  // Après l'appui long, la carte d'un repère se soulève (un titre de dossier
  // ne se déplace pas : son menu reste).
  if (a.cle !== null && a.cle.startsWith('r')) commencerGlisse(a, e.clientX, e.clientY)
}

function appuiFin(e: PointerEvent): void {
  const a = pelAppui
  if (a === null || e.pointerId !== a.pointeur) return
  // LA DURÉE SE LIT SUR LES HORODATAGES, pas sur le minuteur : sous une frame
  // longue, le relâché (prioritaire) peut passer AVANT un minuteur pourtant
  // échu — un appui tenu se lirait comme un tap, et volerait. (Cause PROBABLE
  // d'un K3 sans menu sur trois passes `?legacy=1` du banc ; non isolée.)
  if (e.type === 'pointerup' && !a.tire && !a.bouge && !a.annule && e.timeStamp - a.t0 >= APPUI_LONG_MS) {
    clearTimeout(a.timer)
    appuiLong()
  }
  if (pelGlisse !== null) {
    if (e.type === 'pointerup' && !a.annule) deposer()
    else terminerGlisse()
  }
  // Le clic natif de ce relâché (s'il vient) est avalé jusqu'à `AVALE_MS`
  // après lui ; un Entrée au clavier plus tard volera.
  pelAvaleJusqua = a.tire || a.bouge || a.annule ? performance.now() + AVALE_MS : 0
  clearTimeout(a.timer)
  pelAppui = null
  window.removeEventListener('pointermove', appuiBouge)
  window.removeEventListener('pointerup', appuiFin)
  window.removeEventListener('pointercancel', appuiFin)
}

/**
 * L'APPUI TOMBE SANS RIEN DÉCIDER (bande fermée, vol, reconstruction, autre
 * document, Échap pendant le glisser) : le glisser est défait, et l'appui
 * reste ÉCOUTÉ jusqu'au relâché — sans quoi son clic, que plus personne
 * n'avalerait, lancerait un vol.
 */
function abandonnerAppui(): void {
  if (pelGlisse !== null) terminerGlisse()
  if (pelAppui === null) return
  clearTimeout(pelAppui.timer)
  pelAppui.annule = true
}

/** Échap PENDANT LE GLISSER : il l'annule, et ne fait que ça (capture, avant
 * la chaîne d'Échap de `main.ts`, qui fermerait la pellicule). */
function glisseClavier(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return
  e.preventDefault()
  e.stopImmediatePropagation()
  abandonnerAppui()
}

function commencerGlisse(a: Appui, x: number, y: number): void {
  const cle = a.cle
  const r = reperes.find((z) => `r${z.id}` === cle)
  const carte = cle === null ? null : carteDe(cle)
  if (r === undefined || carte === null || pelDefile === null) return
  fermerMenu(false)
  const defile = pelDefile
  const bande = defile.getBoundingClientRect()
  const sx = defile.scrollLeft
  const cx = (v: number): number => v - bande.left + sx
  const emplacements: Emplacement[] = []
  const titres: Glisse['titres'] = []
  let fin = -Infinity
  for (const enfant of defile.children) {
    if (!(enfant instanceof HTMLElement)) continue
    const b = enfant.getBoundingClientRect()
    if (enfant.classList.contains('pel-carte') && enfant.dataset.id !== undefined) {
      // Avant une carte hors dossier : hors dossier.
      if (enfant !== carte) emplacements.push({ x: cx(b.left) - 4, avant: Number(enfant.dataset.id), dossierId: undefined })
      fin = cx(b.right)
      continue
    }
    if (!enfant.classList.contains('pel-dossier')) continue
    const dId = Number(enfant.dataset.dossier)
    const membres = reperes.filter((z) => z.dossierId === dId)
    if (membres.length === 0) continue
    // Avant le groupe : hors dossier, avant son premier membre.
    emplacements.push({ x: cx(b.left) - 4, avant: membres[0]!.id, dossierId: undefined })
    const t = enfant.querySelector<HTMLElement>('.pel-dossier-titre')
    if (t !== null) {
      const bt = t.getBoundingClientRect()
      titres.push({ x0: cx(bt.left), x1: cx(bt.right), dossierId: dId, el: t })
    }
    let ouvert = false
    for (const m of enfant.querySelectorAll<HTMLElement>('.pel-carte[data-id]')) {
      ouvert = true
      if (m === carte) continue
      emplacements.push({ x: cx(m.getBoundingClientRect().left) - 3, avant: Number(m.dataset.id), dossierId: dId })
    }
    // Fin d'un groupe déplié : dedans, avant ce qui suit le groupe.
    if (ouvert) {
      const k = finDuDossier(dId)
      emplacements.push({ x: cx(b.right) - 3, avant: reperes[k + 1]?.id ?? null, dossierId: dId })
    }
    fin = cx(b.right)
  }
  if (fin > -Infinity) emplacements.push({ x: fin + 4, avant: null, dossierId: undefined })
  const bc = carte.getBoundingClientRect()
  // Le FANTÔME : la carte elle-même, clonée dans une coquille fixe (la feuille
  // l'habille comme dans la bande) ; l'originale reste en place, estompée.
  const fantome = document.createElement('div')
  fantome.id = 'pel-fantome'
  const clone = carte.cloneNode(true) as HTMLElement
  clone.classList.remove('ici')
  clone.removeAttribute('aria-current')
  clone.removeAttribute('data-cle')
  clone.removeAttribute('data-id')
  fantome.appendChild(clone)
  const depot = document.createElement('div')
  depot.id = 'pel-depot'
  depot.style.height = `${bande.height}px`
  document.body.append(fantome, depot)
  carte.classList.add('glisse')
  pelGlisse = {
    r,
    carte,
    fantome,
    depot,
    bande,
    zone: (pelEl ?? defile).getBoundingClientRect(),
    // La prise est celle du POSÉ : le point de la carte sous la pointe au
    // départ reste sous la pointe pendant tout le glisser.
    dx: a.x0 - bc.left,
    dy: a.y0 - bc.top,
    emplacements,
    titres,
    cible: null,
  }
  window.addEventListener('keydown', glisseClavier, true)
  glisser(x, y)
}

/**
 * La pointe bouge, carte soulevée : le fantôme la suit, la cible se relit sur
 * les mesures du départ (+ le défilement de l'instant).
 *
 * HORS DE LA BANDE, PAS DE CIBLE (corpus G20, la règle du glisser des
 * rangées, comme Procreate et le Finder) : le trait de dépôt s'efface dès
 * qu'on sort, revient dès qu'on rentre, et un lâcher dehors n'écrit rien.
 */
function glisser(x: number, y: number): void {
  const g = pelGlisse
  if (g === null || pelDefile === null) return
  g.fantome.style.transform = `translate(${x - g.dx}px, ${y - g.dy}px)`
  const m = GLISSE_MARGE_PX
  const dedans = x >= g.bande.left - m && x <= g.bande.right + m && y >= g.zone.top - m && y <= g.zone.bottom + m
  if (dedans && x < g.bande.left + GLISSE_BORD_PX) pelDefile.scrollLeft -= GLISSE_PAS_PX
  else if (dedans && x > g.bande.right - GLISSE_BORD_PX) pelDefile.scrollLeft += GLISSE_PAS_PX
  const s = pelDefile.scrollLeft
  const xc = x - g.bande.left + s
  const titre = dedans ? (g.titres.find((t) => xc >= t.x0 && xc <= t.x1) ?? null) : null
  let emplacement: Emplacement | null = null
  if (dedans && titre === null) {
    let ecart = Infinity
    for (const p of g.emplacements) {
      const d = Math.abs(p.x - xc)
      if (d < ecart) {
        ecart = d
        emplacement = p
      }
    }
  }
  const avant = g.cible?.titre?.el ?? null
  if (avant !== (titre?.el ?? null)) {
    avant?.classList.remove('depot')
    titre?.el.classList.add('depot')
  }
  g.cible = { emplacement, titre }
  g.depot.hidden = emplacement === null
  if (emplacement !== null) g.depot.style.transform = `translate(${emplacement.x - s + g.bande.left - 1}px, ${g.bande.top}px)`
}

/** Défait le glisser : fantôme, trait de dépôt, titre allumé, carte estompée,
 * écoute d'Échap. Ne décide rien. */
function terminerGlisse(): void {
  const g = pelGlisse
  if (g === null) return
  pelGlisse = null
  window.removeEventListener('keydown', glisseClavier, true)
  g.fantome.remove()
  g.depot.remove()
  g.carte.classList.remove('glisse')
  g.cible?.titre?.el.classList.remove('depot')
}

/** Le relâché : la carte prend sa place, ou le dossier du titre visé. */
function deposer(): void {
  const g = pelGlisse
  if (g === null) return
  terminerGlisse()
  const c = g.cible
  if (c === null) return
  if (c.titre !== null) ranger(g.r, c.titre.dossierId)
  else if (c.emplacement !== null) placer(g.r, c.emplacement.avant, c.emplacement.dossierId)
}

/* ─────────────────────────────── le menu ─────────────────────────────── */

function ouvrirMenu(cle: string): void {
  if (pelMenu === null || !pelOuverte || pelEnVol || menuCle === cle) return
  fermerMenu(false)
  const c = carteDe(cle)
  if (c === null) return
  menuCle = cle
  if (sujetDuMenu() === null) {
    menuCle = null
    return
  }
  menuPage = 'actions'
  pelMenu.hidden = false
  construireMenu()
  c.setAttribute('aria-expanded', 'true')
  menuCarteX = c.getBoundingClientRect().left
  menuPose?.actualiser()
  document.addEventListener('pointerdown', dehorsMenu, true)
  window.addEventListener('keydown', menuEchap, true)
  pelDefile?.addEventListener('scroll', defileMenu)
}

/** Ferme le menu, sans rien faire de plus ; `rendreFocus` le rend à sa carte. */
function fermerMenu(rendreFocus: boolean): void {
  if (menuCle === null) return
  const cle = menuCle
  menuCle = null
  menuValider = null
  desarmer()
  if (pelMenu !== null) {
    pelMenu.hidden = true
    pelMenu.textContent = ''
  }
  menuPose?.liberer()
  document.removeEventListener('pointerdown', dehorsMenu, true)
  window.removeEventListener('keydown', menuEchap, true)
  pelDefile?.removeEventListener('scroll', defileMenu)
  const c = carteDe(cle)
  c?.setAttribute('aria-expanded', 'false')
  if (rendreFocus) c?.focus({ preventScroll: true })
}

function desarmer(): void {
  if (supprTimer !== null) clearTimeout(supprTimer)
  supprTimer = null
  supprArme = null
}

/** Un posé hors du menu et de sa carte le ferme — le champ du nom ouvert, il
 * VALIDE d'abord. Sur sa carte, c'est le clic de la carte qui referme. */
function dehorsMenu(e: PointerEvent): void {
  const t = e.target
  if (menuCle === null || pelMenu === null || !(t instanceof Node)) return
  if (pelMenu.contains(t) || carteDe(menuCle)?.contains(t) === true) return
  // Sur une AUTRE carte (ou un titre) : ce posé ferme, et rien d'autre.
  if (t instanceof Element && pelDefile?.contains(t) === true && t.closest('.pel-carte, .pel-dossier-titre') !== null) pelFermeAuPose = true
  if (menuValider !== null) menuValider()
  else fermerMenu(false)
}

/**
 * ÉCHAP FERME LE MENU SEUL, où que soit le focus — en CAPTURE, avant la chaîne
 * d'Échap de `main.ts`, qui fermerait la pellicule. Le focus n'est pas
 * toujours dans le menu : au doigt, le navigateur le rend à la carte touchée
 * APRÈS l'ouverture (mesuré au banc : focus sur la carte 140 ms plus tard).
 * Dans le champ du nom, c'est l'annulation.
 */
function menuEchap(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || menuCle === null) return
  // Un menu qu'on ne VOIT pas (plein écran : l'interface est masquée) se ferme
  // sans prendre la touche — elle va à ce qu'on voit (sortir du plein écran).
  if (pelMenu === null || !pelMenu.checkVisibility({ visibilityProperty: true, opacityProperty: true })) {
    fermerMenu(false)
    return
  }
  e.preventDefault()
  e.stopImmediatePropagation()
  fermerMenu(true)
}

/** La bande défile sous le menu : il ne viserait plus sa carte. Un défilement
 * qui ne la déplace pas (celui d'avant l'ouverture, annoncé après) le laisse. */
function defileMenu(): void {
  if (menuCle === null) return
  const c = carteDe(menuCle)
  if (c !== null && Math.abs(c.getBoundingClientRect().left - menuCarteX) < 0.5) return
  fermerMenu(false)
}

/** Une rangée du menu. L'action s'exécute AVANT la fermeture : la carte que le
 * focus retrouve est celle de la bande reconstruite. */
function rangee(parent: HTMLElement, libelle: string, action: () => void, coche?: boolean): HTMLButtonElement {
  const b = document.createElement('button')
  b.type = 'button'
  b.setAttribute('role', 'menuitem')
  if (coche !== undefined) {
    const c = document.createElement('span')
    c.className = 'pel-menu-coche'
    c.setAttribute('aria-hidden', 'true')
    c.textContent = coche ? '✓' : ''
    b.append(c, libelle)
  } else b.textContent = libelle
  b.addEventListener('click', (e) => {
    e.stopPropagation()
    e.preventDefault()
    action()
  })
  parent.appendChild(b)
  return b
}

/** Supprimer, en DEUX TEMPS : le premier tap arme (rouge cerné, libellé de
 * confirmation, 4 s), le second exécute. */
function rangeeSupprimer(parent: HTMLElement, cle: string, libelle: string, confirmer: string, action: () => void): void {
  const b = rangee(parent, libelle, () => {
    if (supprArme === cle) {
      desarmer()
      action()
      fermerMenu(true)
      return
    }
    desarmer()
    supprArme = cle
    b.textContent = confirmer
    b.classList.add('arme')
    supprTimer = setTimeout(() => {
      desarmer()
      b.textContent = libelle
      b.classList.remove('arme')
    }, SUPPR_ARME_MS)
  })
  b.classList.add('danger')
}

function pageMenu(p: typeof menuPage): void {
  menuPage = p
  construireMenu()
  menuPose?.actualiser()
}

/** Construit la page courante du menu, depuis le MODÈLE, et donne le focus à
 * sa première rangée (ou au champ du nom). */
function construireMenu(): void {
  const m = pelMenu
  const sujet = sujetDuMenu()
  if (m === null || sujet === null || menuCle === null) {
    fermerMenu(false)
    return
  }
  const cle = menuCle
  desarmer()
  menuValider = null
  m.textContent = ''
  m.setAttribute('aria-label', sujet.r !== undefined ? `Repère « ${sujet.r.nom} »` : `Dossier « ${sujet.d.nom} »`)
  if (menuPage === 'nom') {
    const s = sujet.r ?? sujet.d
    const champ = document.createElement('input')
    champ.type = 'text'
    champ.value = s.nom
    champ.maxLength = NOM_MAX
    champ.setAttribute('aria-label', 'Nom')
    const valider = (): void => {
      const v = champ.value.trim().slice(0, NOM_MAX)
      if (v.length > 0 && v !== s.nom) renommer(s, v)
      fermerMenu(true)
    }
    menuValider = valider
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
  if (sujet.d !== undefined) {
    const d = sujet.d
    rangee(corps, 'Renommer', () => pageMenu('nom'))
    rangeeSupprimer(corps, cle, 'Supprimer le dossier', 'Confirmer — ses repères restent', () => supprimerDossier(d))
  } else if (menuPage === 'ranger') {
    const r = sujet.r
    const tete = rangee(m, '‹ Ranger dans…', () => pageMenu('actions'))
    tete.classList.add('pel-menu-tete')
    for (const d of dossiers) {
      rangee(corps, d.nom, () => {
        ranger(r, d.id)
        fermerMenu(true)
      }, r.dossierId === d.id)
    }
    rangee(corps, 'Hors dossier', () => {
      ranger(r, undefined)
      fermerMenu(true)
    }, r.dossierId === undefined)
    rangee(corps, 'Nouveau dossier', () => {
      nouveauDossierPour(r)
      fermerMenu(true)
    }, false)
  } else {
    const r = sujet.r
    rangee(corps, 'Renommer', () => pageMenu('nom'))
    rangee(corps, 'Mettre à jour avec la vue', () => {
      recentrer(r)
      fermerMenu(true)
    })
    rangee(corps, 'Dupliquer', () => {
      dupliquer(r)
      fermerMenu(true)
    })
    rangee(corps, 'Copier le lien', () => {
      copier(lienDuRepere(r), 'Lien du repère')
      fermerMenu(true)
    })
    rangee(corps, 'Ranger dans… ›', () => pageMenu('ranger'))
    rangeeSupprimer(corps, cle, 'Supprimer', 'Confirmer la suppression', () => supprimer(r))
  }
  m.appendChild(corps)
  m.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
}

function installMenu(): void {
  pelMenu = document.getElementById('pel-menu')
  if (pelMenu === null) {
    console.warn('[encre] Repères : menu de carte absent du DOM')
    return
  }
  const m = pelMenu
  menuPose = placerPanneau(m, {
    ancre: () => (menuCle === null ? null : carteDe(menuCle)),
    cote: 'haut',
    pointe: true,
    ouvert: () => menuCle !== null,
  })
  // Le posé reste au menu : ni filets du canvas (n°70), ni fermeture.
  m.addEventListener('pointerdown', (e) => e.stopPropagation())
  /**
   * LE CLAVIER DU MENU, ouvert : ↑/↓/Début/Fin entre les rangées, ← revient
   * de « Ranger dans… », Tab le ferme (Échap : `menuEchap`). Toute touche s'arrête ici : les raccourcis de la
   * toile n'agissent pas derrière un menu ouvert (comme `menu-ui.ts`).
   */
  m.addEventListener('keydown', (e) => {
    if (menuCle === null) return
    e.stopPropagation()
    if (menuPage === 'nom') return
    const rangees = [...m.querySelectorAll<HTMLButtonElement>('button')]
    const i = rangees.indexOf(document.activeElement as HTMLButtonElement)
    const viser = (k: number): void => rangees[(k + rangees.length) % rangees.length]?.focus({ preventScroll: false })
    if (e.key === 'ArrowDown') viser(i + 1)
    else if (e.key === 'ArrowUp') viser(i < 0 ? -1 : i - 1)
    else if (e.key === 'Home') viser(0)
    else if (e.key === 'End') viser(-1)
    else if (e.key === 'ArrowLeft' && menuPage === 'ranger') pageMenu('actions')
    else if (e.key === 'Tab') {
      fermerMenu(true)
      return
    } else return
    e.preventDefault()
  })
  // Le focus parti AILLEURS (pas dans le menu, pas vers sa carte) : le menu ne
  // reste pas ouvert sans clavier — le champ du nom valide en partant.
  m.addEventListener('focusout', (e) => {
    const vers = e.relatedTarget
    if (menuCle === null || !(vers instanceof Node) || m.contains(vers) || carteDe(menuCle)?.contains(vers) === true) return
    if (menuValider !== null) menuValider()
    else fermerMenu(false)
  })
}

function installPellicule(): void {
  pelEl = document.getElementById('pellicule')
  pelDefile = document.getElementById('pel-defile')
  if (pelEl === null || pelDefile === null) {
    console.warn('[encre] Repères : pellicule absente du DOM')
    return
  }
  // FLOTTANTE pour toujours : ni un autre panneau ni le premier geste sur le
  // canvas ne la ferment ; Échap et les panneaux pleins, si (`tools.ts`).
  setPopoverFlottant('pellicule', true)
  const ajout = document.getElementById('pel-ajouter') as HTMLButtonElement | null
  /* Câblé comme l'ancien « Poser un repère » du panneau, et non par
     `auBoutonUi` : après un clic souris, ESPACE doit rester le pan (`nav.ts`)
     — avec `auBoutonUi`, la touche gardait l'activation native et posait un
     repère (défaut de TP1, contrat 3i de `banc:ui-p0b`). Le posé ne descend
     pas aux filets du canvas (`pointerdown` arrêté par la pellicule). */
  ajout?.addEventListener('click', (e) => {
    e.stopPropagation()
    poserDepuisUi()
  })
  // Le posé ne descend jamais aux filets `window.pointer*` (leçon n°70), même
  // entre deux cartes.
  pelEl.addEventListener('pointerdown', (e) => e.stopPropagation())
  /**
   * APRÈS L'APPUI LONG, LE DOIGT NE FAIT PLUS DÉFILER LA BANDE : il porte la
   * carte. `touch-action: pan-x` laisse le navigateur prendre le premier
   * mouvement horizontal ; tant que l'appui n'a pas tiré, on le lui laisse (le
   * défilement au doigt reste natif), après, on l'en empêche — seul un
   * écouteur NON passif le peut.
   */
  pelEl.addEventListener(
    'touchmove',
    (e) => {
      if (pelAppui !== null && pelAppui.tire) e.preventDefault()
    },
    { passive: false },
  )
  installMenu()
  /**
   * LA MOLETTE FAIT DÉFILER LA BANDE DE CÔTÉ. `nav.ts` la laisse passer hors
   * du canvas (défilement natif), mais une molette verticale ne fait pas
   * défiler une bande horizontale : on la convertit, ici seulement. Le
   * pincement (`ctrlKey`) est déjà neutralisé par `nav.ts`.
   */
  const defile = pelDefile
  pelEl.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey) return
      e.preventDefault()
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      const unite = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? defile.clientWidth : 1
      defile.scrollLeft += d * unite
    },
    { passive: false },
  )
}

// ---------------------------------------------------------------------- banc

/** Lecture d'état — une VUE de ce que l'application lit, jamais un second état. */
export function reperesEtat(): {
  reperes: Repere[]
  dossiers: DossierRepere[]
  nextId: number
  session: Pose | null
  predefinis: string[]
} {
  return {
    reperes: reperes.map((r) => ({ ...r })),
    dossiers: dossiers.map((d) => ({ ...d })),
    nextId,
    session: poseSession === null ? null : { ...poseSession },
    predefinis: predefinis().map((p) => p.cle),
  }
}

/** Les commandes, par le MÊME chemin que les cartes et leur menu. */
export const reperesBanc = {
  ajouter: (nom?: string): Repere | null => ajouterRepere(nom),
  aller: (id: number): boolean => {
    const r = reperes.find((x) => x.id === id)
    if (!r) return false
    allerAuRepere(r)
    return true
  },
  allerPredefini: (cle: string): boolean => {
    const p = predefinis().find((x) => x.cle === cle)
    if (!p) return false
    p.aller()
    return true
  },
  recentrer: (id: number): boolean => {
    const r = reperes.find((x) => x.id === id)
    if (!r) return false
    recentrer(r)
    return true
  },
  supprimer: (id: number): boolean => {
    const r = reperes.find((x) => x.id === id)
    if (!r) return false
    supprimer(r)
    return true
  },
  renommer: (id: number, nom: string): boolean => {
    const r = reperes.find((x) => x.id === id)
    if (!r) return false
    renommer(r, nom)
    return true
  },
  dossier: (): DossierRepere | null => ajouterDossier(),
  ranger: (id: number, cible: number): boolean => {
    const r = reperes.find((x) => x.id === id)
    if (!r) return false
    deplacer(r, cible)
    return true
  },
  /** TP2 — les commandes du menu d'une carte, par le même chemin que lui. */
  dupliquer: (id: number): Repere | null => {
    const r = reperes.find((x) => x.id === id)
    return r ? dupliquer(r) : null
  },
  rangerDans: (id: number, dossierId: number | null): boolean => {
    const r = reperes.find((x) => x.id === id)
    if (!r || (dossierId !== null && !dossiers.some((d) => d.id === dossierId))) return false
    ranger(r, dossierId ?? undefined)
    return true
  },
  nouveauDossier: (id: number): boolean => {
    const r = reperes.find((x) => x.id === id)
    if (!r) return false
    nouveauDossierPour(r)
    return true
  },
  lien: (id: number): string | null => {
    const r = reperes.find((x) => x.id === id)
    return r ? lienDuRepere(r) : null
  },
  lienVue: (): string | null => (hote === null ? null : lienDeLaVue(hote.poseLien().pose)),
  /** Combien de fois la pellicule a été RECONSTRUITE depuis le chargement. */
  rendus: (): number => rendus,
  /**
   * FORCE LE NŒUD D'UN REPÈRE — sonde de banc, et elle a UN cas d'usage :
   * fabriquer un repère qui désigne un étage ABSENT du document, l'état qu'un
   * `.encre` importé sans son étage produit pour de vrai. Aucun chemin
   * d'utilisateur ne peut le créer dans la session, et sans lui le refus de
   * `camera.allerRepere` ne serait vérifiable que par un import complet.
   * N'enregistre rien : un état de banc n'a pas à survivre au rechargement.
   */
  forcerNd: (id: number, nd: number | undefined): boolean => {
    const r = reperes.find((x) => x.id === id)
    if (!r) return false
    if (nd === undefined) delete r.nd
    else r.nd = nd
    return true
  },
}
