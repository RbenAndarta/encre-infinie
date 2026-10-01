/**
 * TILT — l'INCLINAISON du stylet élargit le trait (vague 4, tranche 13).
 *
 * ═══ CE QUE LA SOURCE DEMANDE, ET CE QUI EST PORTABLE ═══
 *
 * Procreate (`docs/procreate-handbook/brushes.md` § 5.10 Apple Pencil) attache
 * QUATRE cibles à l'inclinaison : **Tilt → Size / Opacity / Gradation / Bleed**,
 * plus un « Tilt Graph » dont le nœud bleu est un point de DÉCLENCHEMENT, et un
 * toggle de compression de taille. Il annonce la plage 0–90°, avec « contact
 * physique ~16–30°, optimal 30–90° ».
 *
 * Une seule de ces quatre cibles est atteignable honnêtement chez nous, et les
 * trois autres butent sur des murs déjà chiffrés par les tranches précédentes :
 *
 * - **Size** — FAIT ici. C'est une modulation de RAYON, exactement de la même
 *   nature que la pression (4.4) et la vitesse (4.5).
 * - **Opacity** — impossible sans alpha PAR SOMMET : notre trait porte un alpha
 *   unique et son ruban s'auto-recouvre (leçons 40-42). C'est le mur déjà
 *   rencontré en 4.5 (vitesse→opacité), 4.7 (opacité d'effilage) et 4.8
 *   (opacité de gomme) — la QUATRIÈME instance de la même famille, et celle-ci
 *   en est la cinquième. Un seul chantier « alpha par sommet + compositing
 *   ordonné » les lèverait toutes ; ce n'est pas un curseur.
 * - **Gradation** — c'est un effet de GRAIN (le crayon incliné étale sa
 *   texture). Nous n'avons ni grain, ni texture, ni tampon : le ruban est une
 *   surface pleine. Hors périmètre par construction, pas par arbitrage.
 * - **Bleed** — moteur humide (Wet Mix). Nous n'en avons pas. Même statut.
 *
 * L'**AZIMUT** n'a lui non plus aucun effet portable ici, et il ne faut pas le
 * forcer : il n'a de sens qu'avec une pointe ORIENTABLE indépendamment de la
 * direction du trait (une plume de calligraphie). Notre embout `flat` (4.8) est
 * un cap CARRÉ aux extrémités — le premier et le dernier quad prolongés d'un
 * demi-rayon (`tessellate.ts`, branche `flat`) — et non un biseau : le ruban se
 * construit toujours avec sa normale perpendiculaire au déplacement. Donner un
 * sens à l'azimut demanderait une pointe elliptique orientée, c'est-à-dire le
 * chapitre **Shape** du handbook (Brush Roundness Graph, Tilt Roundness), pas
 * celui de l'Apple Pencil — et deux canaux de plus par point.
 *
 * ═══ ZÉRO CANAL DE PLUS (le piège de cette tranche) ═══
 *
 * L'inclinaison ne module que la LARGEUR : elle est donc CUITE à l'ingestion
 * dans le troisième canal du point, comme la pression et la vitesse. Le tableau
 * `StrokeRec.points` reste à trois flottants par point — rien n'est ajouté au
 * plus gros tableau du projet, rien ne change à la persistance, et un trait
 * posé ne bouge jamais quand on tourne le curseur.
 *
 * ═══ LE NEUTRE RÉEL N'EST PAS 0° ═══
 *
 * Un stylet tenu normalement est TOUJOURS incliné (~20-40° de la verticale) :
 * un effet qui partirait de 0° serait donc actif en permanence, et l'utilisateur
 * ne verrait pas un réglage mais un décalage. D'où le SEUIL, qui est exactement
 * le « point de déclenchement » du Tilt Graph de Procreate : en dessous, rien ;
 * au-dessus, rampe linéaire jusqu'à 90°.
 *
 * ═══ CE QUE L'API GARANTIT, ET CE QUI RESTE À CONFIRMER AU GATE ═══
 *
 * `PointerEvent.tiltX` / `tiltY` sont au standard (Pointer Events, degrés,
 * −90..90) et valent **0 par défaut** pour tout appareil sans capteur — souris,
 * doigt, et stylets sans détection d'inclinaison. On ne peut donc PAS distinguer
 * « stylet parfaitement vertical » de « pas de capteur » : c'est précisément la
 * leçon n°64 (un succès indiscernable d'un échec est un bug), et c'est pour ça
 * que l'overlay de diagnostic (touche `d`) affiche l'inclinaison lue. Sans lui,
 * « le tilt ne marche pas » serait indécidable entre le réglage, le matériel et
 * le navigateur. `altitudeAngle`/`azimuthAngle` (Level 3) ne donneraient rien de
 * plus : la spec les définit comme une CONVERSION de tiltX/tiltY, donc lire
 * l'inclinaison depuis les tilts est sans perte, y compris là où le matériel
 * mesure nativement l'altitude (le navigateur fait la conversion inverse).
 */

import { estPerso, type BrushKind, type IdPerso } from './types'

/** Les outils qui ont une inclinaison (le lasso ne trace pas). Une brosse PERSO
 * (L1) a la sienne, ouverte par `tiltPerso` — hors du témoin, donc toute lecture
 * de table dit ce qu'elle fait d'une clef absente. */
export type CleTilt = BrushKind | 'eraser' | IdPerso
/** Les clefs d'USINE — le témoin, la table d'usine et `localStorage`. */
type CleUsine = BrushKind | 'eraser'

/**
 * ⚠️ **LA LISTE EST DÉRIVÉE D'UN TÉMOIN, PAS ÉCRITE À LA MAIN.** `Record<CleTilt, true>`
 * ne compile pas si un membre s'ajoute à l'union sans être posé ici — c'est la
 * garde au TYPE de `types.ts` (`OUTILS_SELECTION`, leçon n°80), appliquée aux
 * NEUF sites de la famille « une liste plate de brosses » : les cinq modules de
 * réglage et les quatre de `tools.ts` (`CLES_PRESET`, la grille du popover, et
 * les deux boucles de persistance de l'effilage).
 *
 * Ce qu'elle empêche, précisément : une brosse ajoutée à `BrushKind` mais oubliée
 * dans cette liste **compile, se dessine, et perd son amplitude et son seuil d'inclinaison au rechargement** — le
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
const LS_KEY = 'encre-tilt-v1'

/**
 * Facteur de largeur à 90° et à pleine amplitude. Un crayon couché sur sa tranche
 * pose environ trois fois la largeur de sa pointe ; c'est la grandeur que ce
 * chiffre représente, et c'est un choix de RESSENTI à faire juger.
 */
const FACTEUR_MAX = 3

/** Bornes et PAS des deux curseurs — au modèle, comme `OPACITE_DEF` chez
 * `tools.ts` et `DYN_DEF` chez `dynamics.ts` : la mémoire de brosse (4.9)
 * rappelle des valeurs qui doivent retomber sur CETTE grille. */
export const TILT_DEF = { min: 0, max: 1, step: 0.05 }
export const TILT_SEUIL_DEF = { min: 0, max: 85, step: 5 }

/**
 * Seuil par défaut. Procreate donne « contact physique ~16–30°, optimal 30–90° »
 * et illustre son nœud de déclenchement à 45°. À 45° la main tient encore le
 * stylet normalement : le réglage ne mord que si on COUCHE délibérément la
 * pointe, ce qui est le geste que l'effet imite.
 */
export const SEUIL_USINE = 45

interface Reglage {
  /** 0 = neutre (aucun effet, aucun coût). 1 = plein. */
  amount: number
  /** Angle de déclenchement, en degrés depuis la VERTICALE. */
  seuil: number
}

/**
 * INCLINAISON D'USINE, PAR BROSSE (B2) — littérale, comme la table jumelle de
 * `dynamics.ts` et pour la même raison : coucher un fusain doit l'élargir
 * (0,9), coucher un traceur technique ne doit rien faire (0). C'est une
 * décision par brosse, donc le compilateur doit l'exiger.
 *
 * Le SEUIL reste commun (`SEUIL_USINE`) : c'est une propriété du STYLET, pas de
 * la brosse — l'angle à partir duquel l'appareil commence à répondre.
 */
const USINE: Record<CleUsine, Reglage> = {
  pen: { amount: 0, seuil: SEUIL_USINE },
  paint: { amount: 0, seuil: SEUIL_USINE },
  tech: { amount: 0, seuil: SEUIL_USINE },
  highlight: { amount: 0, seuil: SEUIL_USINE },
  crayon: { amount: 0.4, seuil: SEUIL_USINE },
  crayonGras: { amount: 0.7, seuil: SEUIL_USINE },
  fusain: { amount: 0.9, seuil: SEUIL_USINE },
  bille: { amount: 0, seuil: SEUIL_USINE },
  plume: { amount: 0, seuil: SEUIL_USINE },
  calligraphie: { amount: 0.5, seuil: SEUIL_USINE },
  monoligne: { amount: 0, seuil: SEUIL_USINE },
  traceur: { amount: 0, seuil: SEUIL_USINE },
  marqueur: { amount: 0, seuil: SEUIL_USINE },
  feutre: { amount: 0.3, seuil: SEUIL_USINE },
  pinceauSouple: { amount: 0.6, seuil: SEUIL_USINE },
  pinceauSec: { amount: 0.5, seuil: SEUIL_USINE },
  aerographe: { amount: 0, seuil: SEUIL_USINE },
  eraser: { amount: 0, seuil: SEUIL_USINE },
}

/** Copie par valeur : `parOutil` est MUTÉ par les curseurs, `USINE` ne doit
 * jamais bouger (elle est la référence de la réinitialisation). */
const parOutil = {} as Record<CleTilt, Reglage>
for (const k of CLES) parOutil[k] = { ...USINE[k] }

/** Outil courant. Part sur `'pen'` comme chez les voisins (`dynamics.ts`,
 * `stabilize.ts`) : c'est l'outil que `Tools` sélectionne à l'installation, et
 * un `null` de départ aurait fait mentir `tiltAmount()` le temps du boot. */
let cleActive: CleTilt | null = 'pen'
/** Miroir du réglage actif, relu à CHAQUE point : une indirection de moins sur
 * le chemin chaud, et surtout un neutre testable en une comparaison. Dérivé
 * UNIQUEMENT par `rafraichirActif`. */
let amountActif = 0
let seuilActif = SEUIL_USINE

const DEG = Math.PI / 180

/**
 * Inclinaison depuis la VERTICALE, en degrés (0 = stylet droit, 90 = couché).
 *
 * Conversion standard des Pointer Events : les deux tilts sont les angles des
 * projections du stylet dans les plans Y-Z et X-Z ; l'inclinaison totale est
 * `atan(hypot(tan tiltX, tan tiltY))`. Elle n'est PAS la somme ni la moyenne des
 * deux — un stylet incliné de 45° dans les deux plans est couché à 54,7°, pas à
 * 45° ni à 90°.
 *
 * `tiltX = tiltY = 0` sort AVANT toute trigonométrie : c'est le cas de la souris,
 * du doigt et de tout stylet sans capteur, c'est-à-dire le cas le plus fréquent.
 */
export function inclinaison(tiltX: number, tiltY: number): number {
  if (tiltX === 0 && tiltY === 0) return 0
  // BORNAGE à la plage du standard (−90..90) AVANT la tangente. Un pilote qui
  // sortirait de la plage ne se contenterait pas d'être bizarre : la tangente
  // REPLIE au-delà de 90° (tan 120° = −1,73), donc un stylet annoncé à 120°
  // serait lu à 60° — l'aliasing sous-applique l'effet au lieu de le saturer.
  // Écrêté, 120° donne 90° : le sens sûr, et désormais testé.
  const tx = Math.tan(borner(tiltX, -90, 90) * DEG)
  const ty = Math.tan(borner(tiltY, -90, 90) * DEG)
  return Math.atan(Math.sqrt(tx * tx + ty * ty)) / DEG
}

/**
 * Facteur de largeur pour une inclinaison donnée. Rend **exactement 1** quand
 * le réglage est neutre ou l'angle sous le seuil — `x * 1` est bit-identique en
 * IEEE 754, donc le canal de largeur d'avant la tranche est préservé au bit sans
 * qu'aucun appelant n'ait à brancher.
 *
 * Le neutre sort AVANT de lire l'angle : à `amount === 0` cette fonction coûte
 * une comparaison, et l'inclinaison n'est même pas calculée par l'appelant
 * (`tiltNeutre` lui permet de sauter la trigonométrie).
 */
export function facteurTilt(angleDeg: number): number {
  if (amountActif === 0) return 1
  if (angleDeg <= seuilActif) return 1
  // Rampe linéaire du seuil à 90° — le « point de déclenchement » du Tilt Graph.
  // `seuil` est borné à 85 par le modèle, la division ne peut pas exploser.
  let r = (angleDeg - seuilActif) / (90 - seuilActif)
  if (r > 1) r = 1
  return 1 + amountActif * (FACTEUR_MAX - 1) * r
}

/** Vrai quand l'outil courant n'a aucune inclinaison réglée : les appelants qui
 * peuvent éviter un travail entier (la trigonométrie par événement, le bloc
 * d'essai du Studio) s'en servent. */
export function tiltNeutre(): boolean {
  return amountActif === 0
}

/**
 * L'inclinaison EXIGE-T-ELLE de piloter le canal de largeur ? Même raisonnement
 * que `dynamiquePiloteLargeur` (4.5), et la même correction est due : sans elle
 * le réglage serait MORT dès que la pression est coupée sur la brosse, puisque
 * `thinning` à zéro annule l'amplitude du canal que l'inclinaison alimente.
 *
 * `simulatePressure` doit tomber pour la même raison qu'en 4.5 : c'est une
 * heuristique concurrente qui JETTE le canal du point. Elle ne s'active qu'hors
 * stylet, et un tilt hors stylet vaut toujours 0 — la correction est donc sans
 * effet observable aujourd'hui, mais la laisser de côté serait un piège pour le
 * jour où un périphérique non-`pen` remonterait un tilt.
 */
export function tiltPiloteLargeur(): boolean {
  return amountActif !== 0
}

// ═══════════════ modèle ═══════════════

export function tiltAmount(cle?: CleTilt): number {
  if (cle !== undefined) return parOutil[cle]?.amount ?? 0
  return cleActive === null ? 0 : (parOutil[cleActive]?.amount ?? 0)
}

export function tiltSeuil(cle?: CleTilt): number {
  if (cle !== undefined) return parOutil[cle]?.seuil ?? SEUIL_USINE
  return cleActive === null ? SEUIL_USINE : (parOutil[cleActive]?.seuil ?? SEUIL_USINE)
}

const abonnes: Array<() => void> = []

/** Prévient d'un changement de modèle (rappel d'un emplacement de mémoire,
 * réinitialisation) : les reflets du Studio n'ont pas d'autre moyen de savoir
 * que leurs curseurs sont périmés. Même mécanisme qu'`onDynamicsChange` (4.5). */
export function onTiltChange(fn: () => void): void {
  abonnes.push(fn)
}

/**
 * UN SEUL point de dérivation des miroirs du chemin chaud, motif de
 * `stabilize.ts` : tout ce qui touche au modèle finit ici. Les poser à la main
 * sur chaque chemin d'écriture, c'est se donner autant d'occasions de diverger
 * qu'il y a de setters — et le jour où un troisième réglage arrive, l'oubli est
 * silencieux.
 */
function rafraichirActif(): void {
  const r = cleActive === null ? null : (parOutil[cleActive] ?? null)
  amountActif = r === null ? 0 : r.amount
  seuilActif = r === null ? SEUIL_USINE : r.seuil
}

export function setTiltAmount(v: number): void {
  const r = cleActive === null ? undefined : parOutil[cleActive]
  if (r === undefined) return
  r.amount = borner(v, TILT_DEF.min, TILT_DEF.max)
  rafraichirActif()
  for (const f of abonnes) f()
  sale = true
}

export function setTiltSeuil(v: number): void {
  const r = cleActive === null ? undefined : parOutil[cleActive]
  if (r === undefined) return
  r.seuil = borner(v, TILT_SEUIL_DEF.min, TILT_SEUIL_DEF.max)
  rafraichirActif()
  for (const f of abonnes) f()
  sale = true
}

/** OUVRE (`[amplitude, seuil]`) ou FERME (`null`) l'inclinaison d'une brosse
 * PERSO (L1) — même contrat que `courbePerso` : bornée, recopiée, jamais écrite
 * dans `localStorage` (elle voyage avec la définition de la brosse). */
export function tiltPerso(cle: IdPerso, v: readonly [number, number] | null): void {
  if (v === null) delete parOutil[cle]
  else parOutil[cle] = { amount: borner(v[0], TILT_DEF.min, TILT_DEF.max), seuil: borner(v[1], TILT_SEUIL_DEF.min, TILT_SEUIL_DEF.max) }
  if (cle === cleActive) rafraichirActif()
}

/** L'outil courant a changé : on recharge le miroir du chemin chaud. Appelé par
 * `Tools.select`, seul endroit qui écrit `tool` — même règle qu'en 4.5. */
export function tiltOutil(cle: CleTilt | null): void {
  cleActive = cle
  rafraichirActif()
}

/** Réglages d'usine de l'outil courant (bouton « Réinitialiser la brosse »). */
/** Réglage d'USINE d'une brosse, pour le bouton de `tools.ts` — voir le
 * commentaire de `USINE`. Rendu en TABLEAU parce que c'est la forme qu'un
 * `Preset` porte (`[amount, seuil]`). */
export function usineTilt(cle: CleUsine): [number, number] {
  return [USINE[cle].amount, USINE[cle].seuil]
}

export function reinitTilt(): void {
  // Une brosse PERSO n'a pas d'usine ICI : son retour est son point de retour,
  // que `tools.ts` rappelle en entier (`reinitialiserBrosse`).
  if (cleActive === null || estPerso(cleActive)) return
  parOutil[cleActive].amount = USINE[cleActive].amount
  parOutil[cleActive].seuil = USINE[cleActive].seuil
  rafraichirActif()
  for (const f of abonnes) f()
  sale = true
}

/** L'outil courant est-il à l'usine ? (Grise « Réinitialiser » — jamais
 * d'action morte, règle UX de Reda.) */
/**
 * ⚠️ COMPARÉE À L'USINE DE **CETTE** BROSSE, pas à zéro — et c'est la moitié
 * LECTURE du même correctif que `reinitTilt` (B2). Douze des seize brosses
 * naissent avec une inclinaison non nulle : comparer à zéro déclarait « modifiée »
 * une brosse qui sortait de l'usine, et le bouton « Réinitialiser » restait
 * allumé sur un Fusain que personne n'avait touché. Écrire l'usine au bon
 * endroit ne suffit pas : tout ce qui la LIT doit lire la même.
 */
export function tiltEstUsine(): boolean {
  // Brosse PERSO : la question « d'usine ? » se pose à son point de retour, dans
  // `tools.ts` (`estUsine`), qui ne passe pas par ici pour elle.
  if (cleActive === null || estPerso(cleActive)) return true
  const u = USINE[cleActive]
  return amountActif === u.amount && seuilActif === u.seuil
}

function borner(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min
  return v < min ? min : v > max ? max : v
}

// ═══════════════ persistance ═══════════════

let sale = false

/** Écriture AU REPOS seulement — même motif que `pressure.ts`, `dynamics.ts` et
 * `stabilize.ts` : un glissement de curseur ne doit pas écrire dans
 * `localStorage` à chaque frame. */
export function enregistrerTilt(): void {
  if (!sale) return
  sale = false
  try {
    const out: Record<string, [number, number]> = {}
    for (const c of CLES) out[c] = [parOutil[c].amount, parOutil[c].seuil]
    localStorage.setItem(LS_KEY, JSON.stringify(out))
  } catch {
    // quota plein / mode privé : le réglage vit la session, sans bruit
  }
}

/** Chargement DÉFENSIF : toute valeur hors modèle est ramenée dans ses bornes,
 * toute clef inconnue ignorée. Un stockage corrompu ne doit jamais donner une
 * brosse au comportement impossible (doctrine 4.9). */
export function chargerTilt(): void {
  try {
    const brut = localStorage.getItem(LS_KEY)
    if (brut === null) return
    const o = JSON.parse(brut) as Record<string, unknown>
    for (const c of CLES) {
      const v = o[c]
      if (!Array.isArray(v) || v.length < 2) continue
      parOutil[c].amount = borner(Number(v[0]), TILT_DEF.min, TILT_DEF.max)
      parOutil[c].seuil = borner(Number(v[1]), TILT_SEUIL_DEF.min, TILT_SEUIL_DEF.max)
    }
  } catch {
    // JSON illisible : on garde l'usine
  }
  tiltOutil(cleActive)
}

// Chargement + outil de départ à l'évaluation du module, comme `dynamics.ts` :
// le modèle est prêt avant que quoi que ce soit ne le lise.
chargerTilt()
tiltOutil('pen')

/**
 * Auto-test (banc) : le neutre doit rendre 1 EXACTEMENT quelle que soit
 * l'inclinaison, le seuil doit tenir, et la conversion des tilts doit donner
 * les angles connus. Déclare aussi l'état d'entrée d'un banc de tracé (leçon
 * n°67 : un banc affirme son entrée avant de mesurer sa sortie).
 */
export function tiltSelfTest(): Record<string, unknown> {
  const memAmount = tiltAmount()
  const memSeuil = tiltSeuil()
  const out: Record<string, unknown> = {}
  // 1. conversion tiltX/tiltY → inclinaison (valeurs fermées, vérifiables)
  out.conversion = {
    droit: +inclinaison(0, 0).toFixed(4),
    x45: +inclinaison(45, 0).toFixed(4),
    y45: +inclinaison(0, 45).toFixed(4),
    diag45: +inclinaison(45, 45).toFixed(4), // 54,7356° — ni 45 ni 90
    x60: +inclinaison(60, 0).toFixed(4),
    couche: +inclinaison(90, 0).toFixed(4),
    // HORS PLAGE : doit SATURER à 90 et non replier à 60 par l'aliasing de la
    // tangente. C'est le seul comportement qu'un pilote fautif ne peut pas
    // rendre pire que le réel.
    hors: +inclinaison(120, 0).toFixed(4),
    horsNegatif: +inclinaison(-120, 0).toFixed(4),
  }
  // 2. NEUTRE : 1 au bit, à tous les angles
  setTiltAmount(0)
  const neutres: number[] = []
  for (let a = 0; a <= 90; a += 5) neutres.push(facteurTilt(a))
  out.neutreExact = neutres.every((v) => v === 1)
  // 3. SEUIL : rien en dessous, rampe au-dessus, plafond à 90°
  setTiltAmount(1)
  setTiltSeuil(45)
  out.seuil = {
    a0: facteurTilt(0),
    a44: facteurTilt(44),
    a45: facteurTilt(45),
    a675: +facteurTilt(67.5).toFixed(4), // mi-rampe → 1 + (3−1)/2
    a90: +facteurTilt(90).toFixed(4),
    a120: +facteurTilt(120).toFixed(4), // au-delà de 90 : plafonné
  }
  setTiltAmount(0.5)
  out.demiAmplitude = +facteurTilt(90).toFixed(4) // 1 + 0,5 × 2 = 2
  setTiltAmount(memAmount)
  setTiltSeuil(memSeuil)
  out.etatRendu = { amount: tiltAmount(), seuil: tiltSeuil(), neutre: tiltNeutre() }
  return out
}
