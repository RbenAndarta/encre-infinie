import { ndValide, poseComposeeApproximative } from './etage'
import { texteEchelle } from './echelle'
import { auBoutonUi } from './panneau-ui'
import { installRowDrag } from './rowdrag'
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

// ------------------------------------------------------------- état du module

let reperes: Repere[] = []
let dossiers: DossierRepere[] = []
let nextId = 1
/** Pose d'ouverture du document — 🏠 Session. En mémoire, jamais persistée, et
 * DÉCALÉE au rebasage comme les autres coordonnées monde. */
let poseSession: Pose | null = null
let hote: RepereHote | null = null

let el: HTMLDivElement | null = null
let listeEl: HTMLElement | null = null
let noteEl: HTMLElement | null = null
let drag: ReturnType<typeof installRowDrag> | null = null
/** Suppression armée (deux temps, doctrine des palettes/galerie). */
let supprArme: string | null = null
let supprTimer: ReturnType<typeof setTimeout> | null = null

/* La PELLICULE (bloc 7, TP1) — son état est déclaré ICI, en tête, avec celui
   du panneau : `chargerReperes` le remet à zéro et peut être appelée avant
   que le bas du module n'ait jamais servi. */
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
      aide: "La vue par laquelle tu as ouvert ce document (remise à zéro à chaque ouverture)",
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
    hote.toast(`Termine le geste avant de ${quoi}`)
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
  // COALESCÉ : la rangée apparaît à la frame suivante au plus tard, et une
  // rafale de poses ne reconstruit le panneau qu'UNE fois. Le geste du bouton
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
  hote.toast(`« ${r.nom} » recentré sur la vue courante`)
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

/** POSER DEPUIS L'INTERFACE (« + » de la pellicule, bouton du panneau) : le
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
  // rangé dedans. Les membres remontent à la racine, à leur place actuelle.
  for (const r of reperes) if (r.dossierId === d.id) delete r.dossierId
  dossiers = dossiers.filter((x) => x.id !== d.id)
  if (dossierNeuf === d.id) dossierNeuf = -1
  normaliser()
  hote?.enregistrer()
  hote?.toast(`Dossier « ${d.nom} » supprimé — ses repères sont revenus à la racine`)
  rendre()
}

export function ajouterDossier(): DossierRepere | null {
  if (hote === null) return null
  const d: DossierRepere = { id: nextId++, nom: `Dossier ${dossiers.length + 1}`, replie: false }
  dossiers.push(d)
  dossierNeuf = d.id
  hote.enregistrer()
  hote.toast(`Dossier « ${d.nom} » créé — glisse des repères dedans`)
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
  const n = (v: number): string => (Number.isInteger(v) ? String(v) : v.toPrecision(12).replace(/0+$/, ''))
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

// -------------------------------------------------------------------- le panneau

function desarmer(redessiner = true): void {
  if (supprTimer !== null) clearTimeout(supprTimer)
  supprTimer = null
  if (supprArme === null) return
  supprArme = null
  if (redessiner) rendre()
}

function champRenommage(cible: HTMLElement, valeur: string, poser: (v: string) => void): void {
  const input = document.createElement('input')
  input.type = 'text'
  input.value = valeur
  input.maxLength = NOM_MAX
  input.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.key === 'Enter') input.blur()
    if (e.key === 'Escape') {
      input.value = valeur
      input.blur()
    }
  })
  input.addEventListener('pointerdown', (e) => e.stopPropagation())
  input.addEventListener('blur', () => {
    const v = input.value.trim().slice(0, NOM_MAX)
    if (v.length > 0 && v !== valeur) poser(v)
    else rendre()
  })
  cible.replaceWith(input)
  input.focus()
  input.select()
}

function boutonRangee(
  parent: HTMLElement,
  libelle: string,
  titre: string,
  action: () => void,
): HTMLButtonElement {
  const b = document.createElement('button')
  b.textContent = libelle
  b.title = titre
  b.addEventListener('pointerdown', (e) => e.stopPropagation())
  b.addEventListener('click', (e) => {
    e.stopPropagation()
    action()
  })
  parent.appendChild(b)
  return b
}

function rangeeRepere(r: Repere, index: number): HTMLElement {
  const row = document.createElement('div')
  row.className = 'rep-rangee'
  if (r.dossierId !== undefined) row.classList.add('membre')
  row.dataset.stack = String(index)

  const nom = document.createElement('span')
  nom.className = 'rep-nom'
  nom.textContent = r.nom
  nom.title = `${r.nom} — clic : y aller · double-clic : renommer`
  nom.addEventListener('dblclick', (e) => {
    e.stopPropagation()
    champRenommage(nom, r.nom, (v) => renommer(r, v))
  })
  row.appendChild(nom)

  const meta = document.createElement('span')
  meta.className = 'rep-zoom'
  // Le zoom est la moitié de l'information d'un repère : sans lui, deux
  // rangées au même nom sur des échelles différentes sont indiscernables.
  // Écrit comme la pilule de vue (« ×3,0·10⁸ », jamais « ×298896681 »).
  meta.textContent = texteEchelle(r.zoom)
  /**
   * LA PROFONDEUR (T5c) — le zoom d'un repère PROFOND est LOCAL à son étage :
   * « ×2.0 » à 10^40 serait un indicateur qui ment sans le badge d'étage
   * (règle UX). Trois états : « é⟨n⟩ » (repère profond, étage connu),
   * « é? » (nd inconnu de CE document — le clic refusera, la liste le dit
   * d'avance), « ≈ » (legacy composé au-delà de ce qu'un f64 adresse au
   * pixel : ulp(x)·zoom ≥ 1 px ⟺ |x|·zoom ≥ 2^52 — la borne de la mantisse,
   * pas un seuil arbitraire).
   */
  if (r.nd !== undefined && r.nd !== 0) {
    const et = hote?.etageDuNoeud(r.nd) ?? null
    const badge = document.createElement('span')
    badge.className = 'rep-etage'
    badge.textContent = et === null ? ' é?' : ` é${et}`
    badge.title = et === null
      ? 'Étage inconnu de ce document — ce repère ne peut pas être suivi ici'
      : `Repère profond — étage ${et} (le zoom affiché est local à cet étage)`
    meta.appendChild(badge)
  } else if (poseComposeeApproximative(r.x, r.y, r.zoom)) {
    const badge = document.createElement('span')
    badge.className = 'rep-etage'
    badge.textContent = ' ≈'
    badge.title = 'Repère d’une version antérieure — position approximative à cette profondeur'
    meta.appendChild(badge)
  }
  row.appendChild(meta)

  const actions = document.createElement('span')
  actions.className = 'rep-actions'
  boutonRangee(actions, '⌖', 'Recentrer sur la vue courante (garde le nom et la place)', () => recentrer(r))
  boutonRangee(actions, '⧉', 'Copier le lien de ce repère', () => copier(lienDuRepere(r), 'Lien du repère'))
  const cle = `r${r.id}`
  const arme = supprArme === cle
  const sup = boutonRangee(
    actions,
    arme ? '✓' : '✕',
    arme ? 'Un second clic supprime ce repère' : 'Supprimer — un second clic confirmera',
    () => {
      if (supprArme === cle) {
        desarmer(false)
        supprimer(r)
        return
      }
      desarmer(false)
      supprArme = cle
      supprTimer = setTimeout(() => desarmer(), 4000)
      rendre()
    },
  )
  if (arme) sup.classList.add('arme')
  row.appendChild(actions)

  row.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    drag?.begin(e, row, () => allerAuRepere(r), (cible) => deplacer(r, cible))
  })
  return row
}

function enteteDossier(d: DossierRepere, membres: number): HTMLElement {
  const row = document.createElement('div')
  row.className = 'rep-dossier'
  const pli = document.createElement('button')
  pli.className = 'rep-pli'
  pli.textContent = d.replie ? '▸' : '▾'
  pli.title = d.replie ? 'Déplier' : 'Replier'
  pli.addEventListener('pointerdown', (e) => e.stopPropagation())
  pli.addEventListener('click', () => {
    d.replie = !d.replie
    hote?.enregistrer()
    rendre()
  })
  row.appendChild(pli)

  const nom = document.createElement('span')
  nom.className = 'rep-nom'
  nom.textContent = `${d.nom} · ${membres}`
  nom.title = 'Double-clic : renommer le dossier'
  nom.addEventListener('dblclick', (e) => {
    e.stopPropagation()
    champRenommage(nom, d.nom, (v) => renommer(d, v))
  })
  row.appendChild(nom)

  const actions = document.createElement('span')
  actions.className = 'rep-actions'
  const cle = `d${d.id}`
  const arme = supprArme === cle
  const sup = boutonRangee(
    actions,
    arme ? '✓' : '✕',
    arme
      ? 'Un second clic supprime le dossier (ses repères reviennent à la racine)'
      : 'Supprimer le dossier — ses repères seront gardés',
    () => {
      if (supprArme === cle) {
        desarmer(false)
        supprimerDossier(d)
        return
      }
      desarmer(false)
      supprArme = cle
      supprTimer = setTimeout(() => desarmer(), 4000)
      rendre()
    },
  )
  if (arme) sup.classList.add('arme')
  row.appendChild(actions)
  return row
}

/**
 * COMBIEN DE FOIS LE PANNEAU A ÉTÉ RECONSTRUIT — sonde de banc, un entier.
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
 * RECONSTRUIRE LE PANNEAU **AU PLUS TARD À LA FRAME SUIVANTE**, et une seule
 * fois quoi qu'il arrive.
 *
 * ⚠️ POUR LE POSÉ, ET POUR LUI SEUL. `rendre()` vide `listeEl` et recrée
 * chaque rangée : c'est du DOM en O(repères), et `ajouterRepere` l'appelait
 * une fois par repère. Au doigt, c'est une fois par seconde et personne ne le
 * voit ; par `reperes.creer`, un modèle peut en poser soixante-quatre dans un
 * pas de file, et le panneau était alors reconstruit soixante-quatre fois —
 * quadratique, dans le ticker de drainage.
 *
 * Les autres appelants gardent `rendre()` SYNCHRONE, délibérément :
 * l'ouverture du panneau en dépend (elle rend juste avant de se montrer), et
 * la différer y ferait apparaître une liste vide le temps d'une frame.
 */
function rendreBientot(): void {
  if (rendreHandle !== 0) return
  rendreHandle = requestAnimationFrame(() => {
    rendreHandle = 0
    rendre()
  })
}

function rendre(): void {
  if (listeEl === null || noteEl === null) return
  /**
   * ⚠️ APRÈS LA GARDE : le compteur dit ce qui a été RECONSTRUIT, pas ce qui a
   * été demandé. Avant l'installation du panneau, `rendre()` sort sans rien
   * faire — l'incrémenter là aurait fait mentir la sonde sur son propre nom.
   */
  rendus++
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
  listeEl.textContent = ''

  const bloc = document.createElement('div')
  bloc.className = 'rep-predefinis'
  for (const p of predefinis()) {
    const row = document.createElement('div')
    row.className = 'rep-rangee predefini'
    row.title = p.aide
    const n = document.createElement('span')
    n.className = 'rep-nom'
    n.textContent = `${p.icone}  ${p.nom}`
    row.appendChild(n)
    row.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      e.stopPropagation()
      e.preventDefault()
      p.aller()
    })
    bloc.appendChild(row)
  }
  listeEl.appendChild(bloc)

  // Les rangées de l'utilisateur, dans l'ordre de `reperes[]`, avec un entête
  // par RUN de dossier (l'invariant « membres consécutifs » rend le parcours
  // trivial — pas d'arborescence, pas de récursion).
  let dossierCourant = -1
  for (let i = 0; i < reperes.length; i++) {
    const r = reperes[i]!
    if (r.dossierId !== undefined && r.dossierId !== dossierCourant) {
      dossierCourant = r.dossierId
      const d = dossiers.find((x) => x.id === dossierCourant)
      if (d) {
        listeEl.appendChild(enteteDossier(d, reperes.filter((x) => x.dossierId === d.id).length))
        if (d.replie) {
          // Replié : on saute ses membres, mais ils gardent leur index de pile —
          // un dépôt sur l'entête vise donc toujours le bon endroit.
          while (i + 1 < reperes.length && reperes[i + 1]!.dossierId === d.id) i++
          continue
        }
      }
    }
    if (r.dossierId === undefined) dossierCourant = -1
    listeEl.appendChild(rangeeRepere(r, i))
  }
  // Un dossier NEUF n'a pas encore de membre : sans cette ligne il serait
  // invisible et l'utilisateur croirait le bouton mort (leçon n°64).
  if (dossierNeuf >= 0 && !reperes.some((r) => r.dossierId === dossierNeuf)) {
    const d = dossiers.find((x) => x.id === dossierNeuf)
    if (d) listeEl.appendChild(enteteDossier(d, 0))
  }

  if (reperes.length === 0) {
    const vide = document.createElement('p')
    vide.className = 'rep-vide'
    vide.textContent = 'Aucun repère'
    listeEl.appendChild(vide)
  }
  noteEl.textContent = ''
  // La pellicule montre le MÊME modèle : tout ce qui reconstruit le panneau la
  // reconstruit (un seul écrivain par mutation, jamais deux vérités).
  rendrePellicule()
}

export function rafraichirReperes(): void {
  if (el !== null && el.classList.contains('ouvert')) rendre()
  else rendrePellicule()
}

export function installReperes(h: RepereHote): void {
  hote = h
  el = document.getElementById('reperes') as HTMLDivElement | null
  listeEl = document.getElementById('rep-liste')
  noteEl = document.getElementById('rep-note')
  const btnAdd = document.getElementById('rep-ajouter')
  const btnDossier = document.getElementById('rep-dossier')
  const btnLien = document.getElementById('rep-lien')
  if (el === null || listeEl === null || noteEl === null) {
    console.warn('[encre] Repères : coquille absente du DOM')
    return
  }
  drag = installRowDrag(el, listeEl)
  btnAdd?.addEventListener('click', () => poserDepuisUi())
  btnDossier?.addEventListener('click', () => ajouterDossier())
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
  // TP1 : l'icône ouvre la PELLICULE ; le panneau est sa gestion (⚙).
  const btn = document.getElementById('btn-reperes')
  btn?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    togglePopover('pellicule')
  })
  installPellicule()
  const panneau = el
  onPopoverChange(() => {
    const ouvert = panneau.classList.contains('ouvert')
    const pellicule = pelEl !== null && pelEl.classList.contains('ouvert')
    // L'INDICATEUR : le bouton s'allume tant que la pellicule est là (règle UX
    // de Reda — jamais d'état sans indicateur). Il se DÉRIVE de la classe, il
    // n'est pas tenu à part : deux vérités divergeraient (leçon n°83).
    btn?.classList.toggle('actif', pellicule)
    if (pellicule !== pelOuverte) {
      pelOuverte = pellicule
      if (pellicule) {
        // Ouvrir REDESSINE, pour la même raison que le panneau ci-dessous.
        pelIci = null
        rendrePellicule()
        allumerIci(true)
      } else {
        // Fermée : plus de suivi, plus d'effacement — rien ne lui survit.
        if (pelSuivi !== null) clearTimeout(pelSuivi)
        pelSuivi = null
        poserEnVol(false)
      }
    }
    // Rouvrir REDESSINE : les trois prédéfinis dépendent du document (Origine
    // suit le premier trait, Session la pose d'ouverture) et les zooms affichés
    // du repère lui-même. Un panneau qui rouvre sur des chiffres périmés ment.
    if (ouvert) {
      desarmer(false)
      rendre()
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
 *  · ⚙ ouvre le panneau d'avant, ancré au-dessus d'elle : toute la gestion
 *    (renommer, recentrer, supprimer, réordonner, dossiers, liens) y reste
 *    atteignable en TP1.
 *
 * HORS DU CHEMIN POINTEUR→PIXEL : rien ici n'écoute le canvas, aucune vignette
 * n'est calculée par frame (capture au « + » et au recentrage seulement), et la
 * reconstruction des cartes suit les mutations du modèle, comme le panneau.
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
  auBoutonUi(b, () => voyager(p.cle, null, () => p.aller(), null))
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
   * le dire seul serait un indicateur qui ment (même règle que la rangée).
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
  b.title = titre
  const v = vignettes.get(r.id)
  if (v !== undefined) {
    const img = document.createElement('img')
    img.className = 'pel-vignette'
    img.alt = ''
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
  auBoutonUi(b, () => allerDepuisPellicule(r))
  return b
}

/**
 * RECONSTRUIT LES CARTES — à l'ouverture et à chaque mutation du modèle (par
 * `rendre`), jamais par frame. Le défilement est gardé : renommer une carte au
 * bout de la bande ne doit pas ramener la bande au début.
 */
function rendrePellicule(): void {
  if (!pelOuverte || pelDefile === null) return
  const defile = pelDefile
  const x = defile.scrollLeft
  defile.textContent = ''
  for (const p of predefinis()) defile.appendChild(cartePredefini(p))
  if (reperes.length > 0) {
    const sep = document.createElement('span')
    sep.className = 'pel-sep'
    defile.appendChild(sep)
  }
  // Un GROUPE TITRÉ par run de dossier (l'invariant « membres consécutifs »,
  // comme le panneau) ; replié, il ne montre que son titre.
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
      if (d !== undefined) {
        const t = document.createElement('button')
        t.className = 'pel-dossier-titre'
        t.textContent = `${d.replie ? '▸' : '▾'} ${d.nom}`
        t.title = d.replie ? 'Déplier' : 'Replier'
        auBoutonUi(t, () => {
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

/** Efface (vol en cours) ou rend la pellicule — et le panneau de gestion
 * ouvert au-dessus d'elle, qui masquerait le vol tout autant. */
function poserEnVol(v: boolean): void {
  if (v === pelEnVol) return
  pelEnVol = v
  pelEl?.classList.toggle('en-vol', v)
  el?.classList.toggle('en-vol', v)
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
  if (ajout !== null) auBoutonUi(ajout, () => poserDepuisUi())
  const gerer = document.getElementById('pel-gerer') as HTMLButtonElement | null
  if (gerer !== null) auBoutonUi(gerer, () => togglePopover('reperes'))
  // Le posé ne descend jamais aux filets `window.pointer*` (leçon n°70), même
  // entre deux cartes.
  pelEl.addEventListener('pointerdown', (e) => e.stopPropagation())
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

/** Les commandes, par le MÊME chemin que les boutons du panneau. */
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
  lien: (id: number): string | null => {
    const r = reperes.find((x) => x.id === id)
    return r ? lienDuRepere(r) : null
  },
  lienVue: (): string | null => (hote === null ? null : lienDeLaVue(hote.poseLien().pose)),
  /** Combien de fois le panneau a été RECONSTRUIT depuis le chargement. */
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
