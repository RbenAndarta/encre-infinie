/**
 * DYNAMICS — la VITESSE du geste module le trait (vague 4, tranche 5).
 *
 * Parité, telle que la source la donne (`docs/procreate-handbook/brushes.md:313`,
 * § 5.9 Dynamics) : « Speed → *Size* : **−100 %** (lent = fin) à **+100 %**
 * (rapide = fin), 0 % = uniforme ». Le curseur est donc BIPOLAIRE et son SIGNE
 * choisit QUEL BOUT de la plage de vitesse s'amincit — ce n'est pas « négatif
 * rétrécit, positif élargit ». À 0 %, le trait est celui d'avant, exactement.
 *
 * ═══ CE QUE CE MODULE FAIT, ET OÙ ═══
 *
 * Il tient la vitesse LISSÉE du geste en cours et en tire un facteur de largeur
 * appliqué **à l'ingestion du point**, comme la courbe de pression de la
 * tranche 4 : ce qui est rangé dans le trait est déjà la valeur finale, donc un
 * trait posé ne bouge jamais quand on tourne un curseur. Composition avec la
 * courbe : `rangé = shapePressure(brut) × facteurVitesse`. Dans cet ordre, et
 * pour la même raison qu'en 4.4 — la courbe CALIBRE l'entrée (ce que la main
 * voulait dire), la dynamique est un comportement de BROSSE appliqué à cette
 * intention calibrée.
 *
 * ═══ UNITÉS (leçon n°50, le piège de cette tranche) ═══
 *
 * La vitesse se mesure en **px ÉCRAN par milliseconde**, jamais en px monde :
 * `livePoints` porte des `clientX/clientY`, et c'est le geste de la MAIN qu'on
 * mesure. Une vitesse monde ferait dépendre la brosse du zoom — au dézoom, le
 * même geste couvrirait mille fois plus de monde et le trait s'amincirait sans
 * que rien n'ait changé sous la main.
 *
 * ═══ NEUTRE = ZÉRO ═══
 *
 * `speedSize === 0` court-circuite tout : `facteurVitesse` rend 1 avant même de
 * regarder le point, et `makeBrush` n'est pas touché. Aucun suivi, aucune
 * allocation, un trait bit-identique à celui d'avant la tranche.
 */

import { estOutilSelection, type BrushKind, type IdPerso } from './types'
import type { ToolKind } from './tools'

/** Les outils qui ont une dynamique (le lasso ne trace pas). Une brosse PERSO
 * (L1) a la sienne, ouverte par `dynPerso` — hors du témoin, donc toute lecture
 * de table dit ce qu'elle fait d'une clef absente. */
export type CleDyn = BrushKind | 'eraser' | IdPerso
/** Les clefs d'USINE — le témoin, la table d'usine et `localStorage`. */
type CleUsine = BrushKind | 'eraser'

/**
 * ⚠️ **LA LISTE EST DÉRIVÉE D'UN TÉMOIN, PAS ÉCRITE À LA MAIN.** `Record<CleDyn, true>`
 * ne compile pas si un membre s'ajoute à l'union sans être posé ici — c'est la
 * garde au TYPE de `types.ts` (`OUTILS_SELECTION`, leçon n°80), appliquée aux
 * NEUF sites de la famille « une liste plate de brosses » : les cinq modules de
 * réglage et les quatre de `tools.ts` (`CLES_PRESET`, la grille du popover, et
 * les deux boucles de persistance de l'effilage).
 *
 * Ce qu'elle empêche, précisément : une brosse ajoutée à `BrushKind` mais oubliée
 * dans cette liste **compile, se dessine, et perd sa dynamique de vitesse au rechargement** — le
 * compilateur n'aurait rien dit, et le défaut ne se voit qu'après un
 * rechargement, loin du diff qui l'a causé.
 *
 * Le `as` est sûr **tant que le littéral reste un littéral** : ce sont ses clefs
 * écrites une à une que le type contraint. Remplacer l'objet par une valeur
 * CALCULÉE (un `reduce`, un `fromEntries`) rendrait le `Record` satisfait sans
 * qu'aucune clef soit vérifiée, et la garde tomberait sans bruit. Même idiome que
 * `ajust.ts` (`Object.keys(AJUST_EFFETS) as AjustEffet[]`). L'ordre reste celui de
 * l'écriture, et aucun lecteur n'en dépend : les 3 usages de `CLES` de ce module
 * sont des `for … of` (comptés, pas supposés).
 */
const TOUTES: Record<CleUsine, true> = {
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
const CLES = Object.keys(TOUTES) as CleUsine[]
const LS_KEY = 'encre-dynamics-v1'

/**
 * Bornes et PAS du curseur — au modèle, comme `OPACITE_DEF`/`LISSAGE_DEF` chez
 * `tools.ts`. Ils vivaient en littéraux sur l'`input` du Studio ; la mémoire de
 * brosse (4.9) doit ramener une valeur relue sur cette MÊME grille, et deux
 * littéraux auraient fini par diverger (un stockage à 0,333 aurait donné deux
 * vérités pour une valeur : celle du modèle et celle qu'affiche le curseur).
 */
export const DYN_DEF = { min: -1, max: 1, step: 0.05 }

/**
 * Vitesse de RÉFÉRENCE, en px écran/ms. EXPORTÉE : la stabilisation (4.6)
 * dimensionne sa fenêtre dessus. Une seule constante — c'est celle que le gate
 * de Reda fera bouger, et deux exemplaires divergeraient au premier réglage : au-delà, le geste compte pour
 * « rapide » à fond. Calibrage de départ, à juger par la main de Reda (c'est
 * exactement ce que le gate sert à trancher) : un tracé posé couvre ~200-600 px
 * en 300-600 ms, soit 0,3 à 2 px/ms ; un geste lancé dépasse 5 px/ms. À 2,5, le
 * dessin ordinaire occupe donc le milieu de la course et garde de la marge des
 * deux côtés — une réponse qui ne se voit que sur un geste extrême serait
 * inexistante pour la main (leçon n°18).
 */
export const VITESSE_REF = 2.5
/**
 * Constante de temps du lissage, en ms. La vitesse instantanée entre deux
 * échantillons est du BRUIT : à 240 Hz, deux points voisins sont distants de
 * quelques px et l'arrondi entier de `clientX` (leçon n°22) suffit à la faire
 * varier du simple au double d'un événement à l'autre. 40 ms suit une accélération
 * de la main (qui se compte en centaines de ms) tout en moyennant une dizaine
 * d'échantillons au stylet.
 */
const TAU_MS = 40
/**
 * Plancher du facteur — un choix de RESSENTI, pas un garde-fou.
 *
 * Ce que ce plancher NE fait PAS : empêcher le trait de disparaître. Le canal
 * n'est pas un multiplicateur de largeur ; il entre dans
 * `r = size·(0.5 − thinning·(0.5 − canal))`, plancher `minRadius` 0,35 px
 * (`tessellate.ts:593`). À canal ZÉRO, le rayon vaut encore 1,20 px sur le
 * Stylo et le Pinceau, 1,25 sur le Technique, 4,90 sur la Gomme et 6,05 sur le
 * Surligneur : sans aucun plancher ici, le trait ne s'efface pas.
 *
 * Ce que ce plancher FAIT : décider jusqu'où le bout FIN descend. À 0,08, la
 * largeur du bout aminci vaut, rapportée à la pleine largeur de la même brosse
 * (canal 1) — et l'écart entre brosses vient de leur `thinning`, pas d'ici :
 *
 *   Pinceau 18 % (1,97 px sur 10,80)   Stylo 31 % (1,49 sur 4,80)
 *   Technique 39 % (1,45 sur 3,75)     Surligneur 43 % (6,84 sur 15,95)
 *   Gomme 58 % (5,24 sur 9,10)
 *
 * Conséquence à connaître avant de juger le curseur : à réglage ÉGAL, l'effet
 * est trois fois plus marqué sur le Pinceau que sur la Gomme. C'est le
 * `thinning` de chaque brosse qui commande l'amplitude ; le curseur ne fait que
 * parcourir la plage que la brosse s'est donnée.
 */
const FACTEUR_MIN = 0.08

/**
 * VITESSE → TAILLE D'USINE, PAR BROSSE (B2) — littérale et non dérivée, parce
 * que la valeur est ici une DÉCISION : un fusain s'élargit quand la main
 * accélère (+0,25), une plume d'encrage s'affine (−0,20), un traceur technique
 * ne bouge pas. Le compilateur exige donc une ligne par brosse, et c'est ce
 * qu'on veut.
 *
 * ⚠️ ELLE EST AUSSI LA RÉFÉRENCE DE « RÉINITIALISER LA BROSSE » (`usineDyn`) :
 * une seule vérité pour l'usine, sans quoi le bouton fabriquerait une brosse que
 * la table ne décrit pas.
 */
const USINE: Record<CleUsine, number> = {
  pen: 0,
  paint: 0,
  tech: 0,
  highlight: 0,
  crayon: 0.15,
  crayonGras: 0.1,
  fusain: 0.25,
  bille: 0,
  plume: -0.2,
  calligraphie: 0,
  monoligne: 0,
  traceur: 0,
  marqueur: 0,
  feutre: 0.2,
  pinceauSouple: 0.3,
  pinceauSec: 0.35,
  // L'aérographe ne réagit pas à la vitesse (D1) : la pression seule pilote sa taille.
  aerographe: 0,
  eraser: 0,
}

const parOutil = {} as Record<CleDyn, number>
for (const k of CLES) parOutil[k] = USINE[k]
let cleActive: CleDyn | null = 'pen'
/** Réglage de l'outil courant, recopié ici pour que le chemin chaud ne fasse
 * pas d'indexation par chaîne à chaque point. 0 = neutre = court-circuit. */
let ampliActive = 0
const abonnes: Array<() => void> = []
/**
 * Écriture DIFFÉRÉE au repos du geste — le motif de `pressure.ts`, qui écrit
 * au lâcher d'une poignée et pas à chaque pixel. Un curseur tiré émet un
 * `input` par pixel (jusqu'à ~120/s) : écrire là serait autant d'accès
 * synchrones au stockage pendant un geste. Les setters marquent SALE, et le
 * Studio vide la marque sur les points de repos (`change` d'un curseur, appui
 * d'un bouton, `window.blur`).
 */
let sale = false

// ═══════════════ le suivi de vitesse ═══════════════

/**
 * État du suivi — UN PAR CHEMIN DE TRACÉ, jamais partagé. Le canvas a le sien
 * (`suiviCanvas`), le bloc d'essai du Studio le sien : deux mains peuvent
 * tracer sur le canvas pendant que le bloc rejoue ses essais (il suffit
 * d'ouvrir le Studio de l'autre main en plein trait), et un état commun ferait
 * alors calculer au trait vif la vitesse des points du bloc. C'est la leçon
 * n°55 — plusieurs gestes concurrents ne partagent pas leur surface de mesure.
 *
 * La FORMULE, elle, est unique (`facteur`) : un seul chemin de transformation,
 * deux états.
 */
export interface Suivi {
  x: number
  y: number
  t: number
  /** Vitesse lissée, en px écran/ms. `-1` = aucun geste en cours. */
  v: number
}

export function nouveauSuivi(): Suivi {
  return { x: 0, y: 0, t: 0, v: -1 }
}

/**
 * Ouvre un geste. À appeler au posé, AVANT le premier point — c'est ce qui
 * empêche la vitesse du trait précédent de déborder sur le suivant.
 *
 * La vitesse part de ZÉRO et non « indéfinie » : au posé, la pointe est à
 * l'arrêt, c'est physiquement la bonne valeur. Conséquence assumée et visible
 * au banc : à réglage positif (rapide = fin) un trait DÉMARRE à pleine largeur,
 * à réglage négatif il démarre fin. C'est le régime du départ lent que tout
 * banc de tracé doit contenir (leçon n°59).
 */
export function debut(s: Suivi, x: number, y: number, tMs: number): void {
  s.x = x
  s.y = y
  s.t = tMs
  s.v = 0
}

/**
 * Facteur de largeur du point qui arrive, dans `[FACTEUR_MIN, 1]`. AVANCE le
 * suivi : un point ingéré, un appel.
 *
 * CHEMIN CHAUD — appelé une fois par point (jusqu'à ~240/s, échantillons
 * coalescés compris). Sort sur une comparaison quand le réglage est neutre.
 * Aucune allocation : `s` est fourni par l'appelant et muté en place.
 *
 * `tMs` est l'horodatage de l'ÉCHANTILLON (`event.timeStamp`), pas l'heure de
 * traitement : les événements coalescés arrivent par paquets, et les dater tous
 * à l'instant du paquet écraserait justement la grandeur qu'on mesure.
 */
/**
 * Avance le suivi d'un point et rend la vitesse LISSÉE (px écran/ms), ou `-1`
 * si aucun geste n'est ouvert.
 *
 * Sortie publique parce que la stabilisation (4.6) en a besoin elle aussi : sa
 * moyenne glissante dépend de la vitesse. Deux implémentations de la même
 * grandeur finiraient par diverger — c'est la leçon n°60, et la redondance y
 * avait servi d'instrument de mesure, pas de modèle à suivre.
 */
export function avancerSuivi(s: Suivi, x: number, y: number, tMs: number): number {
  const dt = tMs - s.t
  // Deux échantillons au même horodatage (coalescence, événement synthétique) :
  // la vitesse n'est pas définie, on garde la précédente plutôt que de diviser
  // par zéro. Un `dt` négatif (horloges mêlées) est traité pareil.
  if (dt > 0) {
    const dx = x - s.x
    const dy = y - s.y
    const inst = Math.sqrt(dx * dx + dy * dy) / dt
    // EMA à constante de temps RÉELLE : le poids dépend du temps écoulé, pas du
    // nombre d'échantillons. Sans ça, la même main donnerait un lissage deux
    // fois plus court sur un stylet à 240 Hz que sur une souris à 120 Hz.
    const k = 1 - Math.exp(-dt / TAU_MS)
    s.v = s.v < 0 ? inst : s.v + (inst - s.v) * k
    s.x = x
    s.y = y
    s.t = tMs
  }
  return s.v
}

export function facteur(s: Suivi, x: number, y: number, tMs: number, a: number): number {
  // Le neutre sort AVANT d'avancer le suivi : rien à mesurer, rien à payer.
  if (a === 0) return 1
  if (avancerSuivi(s, x, y, tMs) < 0) return 1
  const v = s.v >= VITESSE_REF ? 1 : s.v / VITESSE_REF
  // Le SIGNE choisit le bout qui s'amincit (parité handbook) : positif = le
  // rapide s'amincit, négatif = le lent s'amincit. La magnitude est la quantité.
  const part = a > 0 ? v : 1 - v
  const f = 1 - (a > 0 ? a : -a) * part
  return f < FACTEUR_MIN ? FACTEUR_MIN : f
}

// ——— le suivi du CANVAS, et ses deux entrées de chemin chaud ———

const suiviCanvas: Suivi = nouveauSuivi()

export function debutTrace(x: number, y: number, tMs: number): void {
  debut(suiviCanvas, x, y, tMs)
}

/** Ferme le geste du canvas : plus aucun point n'alimente son suivi. */
export function finTrace(): void {
  suiviCanvas.v = -1
}

export function facteurVitesse(x: number, y: number, tMs: number): number {
  return facteur(suiviCanvas, x, y, tMs, ampliActive)
}

/** Vrai quand l'outil courant n'a aucune dynamique : les appelants qui peuvent
 * éviter un travail entier (le bloc d'essai du Studio) s'en servent. */
export function dynamiqueNeutre(): boolean {
  return ampliActive === 0
}

/**
 * La dynamique EXIGE-T-ELLE de piloter le canal de largeur ? Vrai dès qu'elle
 * n'est pas neutre. `makeBrush` s'en sert pour deux corrections, sans quoi le
 * réglage serait mort dans deux cas sur trois :
 *
 * - **`simulatePressure`** doit passer à faux : c'est déjà une heuristique
 *   vitesse→largeur, calculée dans le tessellateur, qui JETTE le canal du point
 *   (`tessellate.ts:589`). À la souris et au doigt elle est active par défaut —
 *   la dynamique n'aurait donc servi à rien là où la vitesse est justement la
 *   seule expression disponible. Quand l'utilisateur prend la main, la sienne
 *   gagne.
 * - **`thinning`** doit rester celui de la brosse même si la pression est
 *   coupée : c'est lui l'amplitude du canal de largeur, et à 0 le canal ne
 *   pilote plus rien.
 */
export function dynamiquePiloteLargeur(): boolean {
  return ampliActive !== 0
}

// ═══════════════ modèle ═══════════════

export function amplitude(cle?: CleDyn): number {
  if (cle !== undefined) return parOutil[cle] ?? 0
  return cleActive === null ? 0 : (parOutil[cleActive] ?? 0)
}

/** Réglable ? Le lasso n'a pas de brosse. */
export function dynamiqueEditable(): boolean {
  return cleActive !== null
}

/** Amplitude d'USINE d'une brosse — la référence du bouton « Réinitialiser la
 * brosse » de `tools.ts`, qui écrivait `0` en dur avant que douze brosses ne
 * naissent avec une valeur. */
export function usineDyn(cle: CleUsine): number {
  return USINE[cle]
}

export function setAmplitude(v: number): void {
  if (cleActive === null) return
  const b = v < -1 ? -1 : v > 1 ? 1 : v
  parOutil[cleActive] = b
  ampliActive = b
  for (const f of abonnes) f()
  sale = true
}

/** L'outil courant a changé : on recopie son réglage dans la variable que lit
 * le chemin chaud. Appelé par `Tools.select`, seul endroit qui écrit `tool`. */
export function setDynamicsTool(kind: ToolKind): void {
  // Cf. `setPressureTool` : outil qui désigne ⇒ pas de brosse, pas de réglage.
  cleActive = estOutilSelection(kind) ? null : kind
  ampliActive = cleActive === null ? 0 : (parOutil[cleActive] ?? 0)
}

/** OUVRE (valeur) ou FERME (`null`) la dynamique d'une brosse PERSO (L1) — même
 * contrat que `courbePerso` : bornée, recopiée, jamais écrite dans `localStorage`
 * (elle voyage avec la définition de la brosse). */
export function dynPerso(cle: IdPerso, v: number | null): void {
  if (v === null) delete parOutil[cle]
  else parOutil[cle] = v < -1 ? -1 : v > 1 ? 1 : Number.isFinite(v) ? v : 0
  if (cle === cleActive) ampliActive = parOutil[cle] ?? 0
}

export function onDynamicsChange(fn: () => void): void {
  abonnes.push(fn)
}

// ═══════════════ persistance (réglage d'ENTRÉE) ═══════════════

export function enregistrer(): void {
  if (!sale) return
  sale = false
  try {
    const o: Record<string, number> = {}
    // Ce qui DIFFÈRE DE L'USINE, zéro compris (garde L1) : le filtre « ≠ 0 » datait
    // d'avant B2, quand toutes les usines valaient zéro. Depuis, un Fusain (usine
    // 0,25) ramené à zéro n'était pas écrit, et `charger` lui rendait son usine au
    // rechargement — un réglage écrit… jamais (leçon n°80, la moitié écriture).
    for (const k of CLES) if (parOutil[k] !== USINE[k]) o[k] = parOutil[k]
    localStorage.setItem(LS_KEY, JSON.stringify({ v: 1, outils: o }))
  } catch {
    // navigation privée, quota : le réglage vit le temps de la session
  }
}

function charger(): void {
  try {
    const brut = localStorage.getItem(LS_KEY)
    if (brut === null) return
    const o = JSON.parse(brut) as { outils?: Record<string, unknown> }
    if (o.outils === undefined || o.outils === null) return
    for (const k of CLES) {
      const v = Number(o.outils[k])
      // Relecture DÉFENSIVE, même règle qu'en 4.4 : tout ce qui n'est pas un
      // nombre du domaine retombe à neutre. Un stockage corrompu ne doit pas
      // déformer le trait sans que rien ne l'explique.
      if (Number.isFinite(v) && v >= -1 && v <= 1) parOutil[k] = v
    }
  } catch {
    // JSON invalide : on garde les neutres
  }
}

charger()
setDynamicsTool('pen')

// ═══════════════ auto-test (banc) ═══════════════

/**
 * Preuve DANS le code des propriétés dont dépend la non-régression, et de la
 * sémantique de parité. Exposé en `__encre.dynamics()`.
 *
 * La sonde DÉTOURNE l'état de suivi : le `finally` la rend inoffensive (leçon
 * n°46 — un instrument ne doit jamais laisser le moteur dans son état de
 * mesure ; c'est la remarque S3 de la garde sur la tranche 4).
 */
export function dynamicsSelfTest(): {
  neutre: boolean
  amplitude: number
  neutreRendUn: boolean
  /** Facteurs à l'arrêt / à mi-course / au-delà de la référence, pour +1 et −1. */
  positif: { lent: number; moyen: number; rapide: number }
  negatif: { lent: number; moyen: number; rapide: number }
  plancherTenu: boolean
  tauMs: number
  vitesseRef: number
} {
  // La sonde travaille sur son PROPRE suivi : elle ne peut donc pas fausser un
  // trait en cours sur le canvas (c'est tout l'intérêt d'avoir sorti l'état).
  // Elle ne touche que `ampliActive`, restauré par le `finally`.
  const ampliAvant = ampliActive
  const s = nouveauSuivi()
  try {
    // (a) neutre : 1 exactement, quelle que soit la vitesse.
    debut(s, 0, 0, 0)
    let neutreRendUn = true
    for (let i = 1; i <= 50; i++) if (facteur(s, i * 7, 0, i * 2, 0) !== 1) neutreRendUn = false

    /** Force la vitesse lissée à `v` px/ms, puis lit le facteur SANS bouger
     * (dt = 0 : le suivi garde sa valeur, cf. `facteur`). */
    const auRegime = (v: number, a: number): number => {
      s.v = v
      return facteur(s, s.x, s.y, s.t, a)
    }
    const positif = { lent: auRegime(0, 1), moyen: auRegime(VITESSE_REF / 2, 1), rapide: auRegime(VITESSE_REF * 2, 1) }
    const negatif = { lent: auRegime(0, -1), moyen: auRegime(VITESSE_REF / 2, -1), rapide: auRegime(VITESSE_REF * 2, -1) }
    // (b) le plancher tient aux deux extrêmes.
    const p1 = auRegime(VITESSE_REF * 10, 1)
    const p2 = auRegime(0, -1)
    return {
      neutre: ampliAvant === 0,
      amplitude: ampliAvant,
      neutreRendUn,
      positif,
      negatif,
      plancherTenu: p1 >= FACTEUR_MIN && p2 >= FACTEUR_MIN,
      tauMs: TAU_MS,
      vitesseRef: VITESSE_REF,
    }
  } finally {
    ampliActive = ampliAvant
  }
}
