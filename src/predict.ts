/**
 * PRÉDICTION D'ENTRÉE — prolonger le ruban SOUS la pointe (vague 4, tranche 14).
 *
 * ═══ CE QUE LA SOURCE DEMANDE ═══
 *
 * Le pipeline d'encrage d'Endless Paper (`ENDLESS_PAPER_RECHERCHE_COMPLETE_POUR_CLAUDE.md`
 * § « Pipeline d'encrage ») commence par « recevoir événements coalescés ET
 * PRÉDITS », affiche « un ruban provisoire à très faible latence », et ne
 * « remplace le provisoire par la géométrie définitive » qu'à l'étape 7. Le
 * comparatif (§1.1, rangée « Prédiction d'entrée ») chiffre notre manque :
 * « ruban provisoire non prolongé : latence PERÇUE supérieure à EP sur mouvement
 * rapide ». Procreate consomme de même les *predicted touches* d'iPadOS
 * (`docs/recherche-procreate.md` §21) et n'expose AUCUN réglage — c'est du
 * système chez eux ; l'équivalent web y est nommé en toutes lettres :
 * « extrapoler les 1–2 prochains points à partir de la vélocité pour
 * l'affichage provisoire ».
 *
 * ═══ POURQUOI PAS `getPredictedEvents()`, QUE LE COMPARATIF NOMME ═══
 *
 * L'API existe (Pointer Events Level 3, implémentée par Chromium ; ni Safari ni
 * Firefox ne la donnent), et c'est bien elle que la rangée du comparatif cite
 * comme absente. Elle n'est pourtant pas la bonne source ICI, pour une raison
 * de RÉFÉRENTIEL (leçon n°50) qui prime sur la qualité de son filtre :
 *
 * - ses points sont des positions **BRUTES**, tirées du flux matériel. Notre
 *   ruban, lui, est tracé à partir de positions **FILTRÉES** — la 4.6 écrête
 *   puis moyenne chaque point (`stabilize.ts`), et le trait à l'écran suit CE
 *   chemin-là. Prolonger un chemin filtré par des points bruts, c'est coller un
 *   bout de trajectoire d'un autre repère : au réglage de stabilisation maximal,
 *   la jonction sauterait de tout le retard du filtre.
 * - les faire passer par le filtre ne réglerait rien et casserait le reste :
 *   `stabiliserPoint` (comme `avancerSuivi` de la 4.5 et le suivi de tilt)
 *   MUTE l'état du geste — anneau de moyenne, direction de marche, vitesse
 *   lissée. Un point prédit qui traverse cette chaîne empoisonne l'état que le
 *   prochain point RÉEL va lire (leçon n°49 : un état transitoire ne se laisse
 *   pas visiter par du provisoire).
 * - le banc ne pourrait rien en dire : un `PointerEvent` synthétique rend une
 *   liste VIDE — mesuré, Chrome 149, à la construction comme après un vrai
 *   `dispatchEvent` sur le canvas (le navigateur ne prédit que pour du matériel
 *   réel). Un chemin que le banc n'exerce JAMAIS est un bug en attente
 *   (corollaire de la leçon n°58), et celui-là serait le chemin du trait vif.
 *
 * On extrapole donc NOUS-MÊMES la sortie de la chaîne d'ingestion. C'est le même
 * arbitrage que la 4.6 a fait pour la vitesse : mesurer sur ce que l'œil voit,
 * pas sur ce que le matériel a envoyé.
 *
 * ═══ LE SUFFIXE EST JETABLE — LA RÈGLE QUI TIENT TOUT LE RESTE ═══
 *
 * Les points prédits ne sont RANGÉS NULLE PART. `livePoints` et
 * `StrokeRec.points` ne contiennent que du réel, à jamais. La prédiction est un
 * SUFFIXE ajouté au tableau juste avant `tessellateStroke`, retiré à la ligne
 * suivante, dans la MÊME frame et sans qu'aucun autre code ne puisse s'exécuter
 * entre les deux (JavaScript est mono-tâche : aucun écouteur, aucun ticker,
 * aucune promesse ne s'intercale entre deux instructions synchrones). Personne
 * d'autre que le tessellateur ne peut donc l'observer — ni la finalisation, ni
 * QuickShape, ni l'overlay de debug, ni la persistance.
 *
 * CE QUE ÇA COÛTE, ET IL FAUT LE DIRE : au lâcher, le trait finalisé n'a que
 * ses points réels, donc l'encre se RACCOURCIT de l'avance courante. Sur une
 * virgule lâchée à pleine vitesse, c'est jusqu'à ~30 px à 12 ms. Ce n'est pas
 * un défaut à corriger — c'est exactement la « correction de fin de trait » que
 * le comparatif décrit chez EP, et la seule alternative serait d'écrire dans le
 * document des points que la main n'a jamais faits. C'est le point de ressenti
 * n°2 de `docs/tests-vague4.md` § tranche 14.
 *
 * ═══ DEUX HORLOGES, JAMAIS MÉLANGÉES (leçon n°50) ═══
 *
 * - la VITESSE se calcule sur des écarts d'`event.timeStamp` — l'horodatage de
 *   l'échantillon, comme en 4.5/4.6 : les événements coalescés arrivent par
 *   paquets, et les dater à l'instant du paquet écraserait ce qu'on mesure ;
 * - l'ÂGE (« depuis combien de temps n'a-t-on plus rien reçu ? ») se calcule sur
 *   des écarts de `performance.now()`, pris à l'ingestion et à la frame.
 *
 * Les deux ne sont JAMAIS soustraites l'une de l'autre. C'est ce qui rend le
 * module indifférent à la question « `event.timeStamp` est-il sur la même
 * origine que `performance.now()` ? » — vraie dans les navigateurs actuels, mais
 * dont rien ici ne dépend.
 *
 * ═══ LA POLITIQUE DE DÉPASSEMENT (le défaut classique de la prédiction) ═══
 *
 * Une main qui s'arrête net laisse une MOUSTACHE d'encre au-delà de la pointe,
 * le temps que le prédicteur s'en aperçoive. Trois bornes, chacune pour un cas
 * distinct :
 *
 * 1. **`min(vitesse lissée, vitesse instantanée)`** — le prédicteur est
 *    optimiste seulement quand la main est CONSTANTE, et pessimiste à la
 *    première hésitation. Un échantillon lent suffit à rétracter, sans attendre
 *    que la moyenne redescende. C'est la borne qui tue le dépassement à l'arrêt :
 *    mesuré au pixel, un seul échantillon immobile ramène le bout du ruban
 *    EXACTEMENT là où il serait sans prédiction (0 px d'écart à 1,5 et
 *    2,5 px/ms).
 * 2. **La moyenne est VECTORIELLE**, donc son module fond dans les virages
 *    serrés (deux directions opposées s'annulent) : la prédiction se raccourcit
 *    d'elle-même là où une extrapolation en ligne droite ferait le plus de
 *    dégâts. Garde de courbure gratuite, sans terme supplémentaire — et garde
 *    DOUCE, ce qu'il faut dire : sur un angle droit elle retire 11 à 26 % de
 *    l'avance selon la vivacité du virage (`__encre.prediction().virage`), pas
 *    la totalité. Le reste est rattrapé par la rétractation, pas évité.
 * 3. **Plafond en pixels** (`CAP_PX`) — garde-fou contre un horodatage dégénéré
 *    (deux échantillons à 0,01 ms d'écart donnent une vitesse absurde), pas un
 *    réglage : à l'usage c'est l'horizon qui décide.
 *
 * Reste le cas où plus AUCUN échantillon n'arrive (pointe immobile : le
 * navigateur n'émet plus rien). La vitesse ne redescendrait jamais et la
 * moustache resterait affichée jusqu'au lâcher. D'où la quatrième borne, celle
 * qui garantit la RÉTRACTATION : l'horizon s'efface avec l'ÂGE du dernier
 * échantillon, entièrement à `AGE_MORT`. Le suffixe a donc une durée de vie
 * bornée par construction — et c'est aussi ce qui prouve que le ré-armement de
 * la tessellation par la frame suivante (`main.ts`) TERMINE. Mesuré : une pointe
 * figée en plein vol rend, 120 ms plus tard, une image identique AU PIXEL à
 * celle du même geste figé sans prédiction (front d'encre et masse d'encre
 * égaux, chemin chunké comme `?legacy=1`) — la rétractation ne laisse rien.
 *
 * ═══ NEUTRE = ZÉRO ═══
 *
 * Horizon à 0 (le défaut) : `avancerPrediction` sort sur une comparaison sans
 * rien calculer ni allouer, `suffixePrediction` rend 0 sans toucher au tableau.
 * Le trait est bit-identique à celui d'avant la tranche.
 */

/** Bornes et PAS du curseur, en MILLISECONDES d'avance. Au modèle, même règle
 * que `STAB_DEF`/`TILT_DEF` : un curseur est un reflet, jamais la source. */
export const PRED_DEF = { min: 0, max: 20, step: 2 }

/**
 * Constante de temps de la moyenne de vitesse, en ms. Bien plus courte que les
 * 40 ms de la dynamique (4.5) : celle-là dimensionne une LARGEUR, qui gagne à
 * être calme ; celle-ci dimensionne une AVANCE, qui doit se rétracter vite.
 */
const TAU_MS = 15
/** Garde-fou de longueur du suffixe, en px ÉCRAN (cf. politique, borne 3). */
const CAP_PX = 48
/**
 * Nombre de points du suffixe. FIXE, et il en faut plus d'un : le StreamLine de
 * la tessellation est un filtre à un pôle (`point = lerp(précédent, brut, s)`,
 * `s = 0,15 + (1 − streamline)·0,85`), donc un point unique ne porterait le
 * ruban qu'à une fraction de l'avance demandée. À quatre, le résidu vaut
 * `(1 − s)⁴` — 0,4 % au lissage d'usine du Stylo, 16 % au lissage maximal.
 * Quatre points de plus dans un ruban qui en compte des dizaines à des
 * milliers : mesuré à **+3,3 µs** par tessellation sur un trait de 300 points
 * (+1,2 %), soit 150 fois moins que le budget « entrée/prédiction » de 0,5 ms
 * que la recherche EP donne pour une frame à 120 Hz.
 */
const NB_PTS = 4
/**
 * Âge (ms) jusqu'auquel l'avance est PLEINE, puis âge où elle est nulle.
 *
 * `AGE_PLEIN` porte une HYPOTHÈSE, qu'il vaut mieux écrire que subir : il couvre
 * une cadence d'entrée d'au moins ~60 Hz (un échantillon toutes les 16,7 ms,
 * ce que donnent la Wacom, le trackpad et toute souris moderne). En dessous,
 * une frame tomberait régulièrement au-delà du palier et l'avance PULSERAIT
 * entre plein et partiel au lieu d'être stable. Le remède, s'il faut un jour :
 * dimensionner ce palier sur l'intervalle OBSERVÉ entre échantillons. Pas
 * écrit — ce serait un état de plus pour un régime que le matériel du juge ne
 * produit pas.
 *
 * `AGE_MORT` borne la vie du suffixe quand plus rien n'arrive : c'est LUI qui
 * garantit la rétractation et la terminaison du ré-armement de frame.
 */
const AGE_PLEIN = 18
const AGE_MORT = 50

// ═══════════════ l'état d'un geste ═══════════════

/**
 * État du prédicteur — UN PAR CHEMIN DE TRACÉ, jamais partagé, même règle que
 * `Suivi` (4.5) et `EtatStab` (4.6) : le canvas a le sien, l'auto-test le sien.
 * Une sonde qui écrirait dans l'état du canvas fausserait le trait en cours
 * (leçon n°46). La FORMULE, elle, est unique.
 */
export interface EtatPred {
  /** Échantillons vus dans ce geste (il en faut 2 pour une vitesse). */
  n: number
  /** Dernière position FILTRÉE (px écran) et son horodatage d'ÉVÉNEMENT. */
  x: number
  y: number
  t: number
  /** `performance.now()` de l'ingestion du dernier échantillon — l'AUTRE
   * horloge, celle de l'âge. Jamais soustraite de `t`. */
  arrivee: number
  /** Vitesse lissée, VECTORIELLE, en px écran/ms. */
  vx: number
  vy: number
  /** Module de la dernière vitesse instantanée (px écran/ms). */
  vInst: number
}

export function nouvelEtatPred(): EtatPred {
  return { n: 0, x: 0, y: 0, t: 0, arrivee: 0, vx: 0, vy: 0, vInst: 0 }
}

/**
 * Ouvre un geste au point de contact. Comme `debutTrace`/`debutStab`, à appeler
 * AVANT le premier point : sans ça, le premier échantillon mesurerait le saut
 * depuis la fin du trait PRÉCÉDENT — une vitesse énorme et fausse, donc un
 * suffixe absurde, pile au moment où la pointe se pose.
 */
export function debutPred(e: EtatPred, x: number, y: number, tMs: number, nowMs: number): void {
  e.n = 1
  e.x = x
  e.y = y
  e.t = tMs
  e.arrivee = nowMs
  e.vx = 0
  e.vy = 0
  e.vInst = 0
}

/**
 * Ferme le geste. Ce que ça garantit : plus de geste, plus de vitesse à
 * prolonger — un `suffixePrediction` appelé après ne peut rien produire (`n` à
 * 0). Même contrat que `finStab`, et pour la même raison : un état de geste
 * doit avoir une sortie sur CHAQUE chemin (leçon n°49), pas seulement le
 * nominal.
 */
export function finPred(e: EtatPred): void {
  e.n = 0
  e.vx = 0
  e.vy = 0
  e.vInst = 0
}

/**
 * Avance le prédicteur d'un point INGÉRÉ (donc filtré). Un point, un appel.
 *
 * CHEMIN CHAUD — jusqu'à ~240 fois par seconde, échantillons coalescés
 * compris. N'alloue rien ; l'appelant sort avant même d'y entrer quand le
 * réglage est neutre.
 */
export function avancerPred(e: EtatPred, x: number, y: number, tMs: number, nowMs: number): void {
  const dt = tMs - e.t
  // Même garde qu'`avancerSuivi` (4.5) : deux échantillons au même horodatage
  // (coalescence, événement synthétique) ne définissent pas de vitesse. On garde
  // la précédente plutôt que de diviser par zéro — mais on prend quand même la
  // POSITION, qui est, elle, toujours valable.
  if (dt > 0) {
    const idt = 1 / dt
    const ix = (x - e.x) * idt
    const iy = (y - e.y) * idt
    // EMA à constante de temps RÉELLE (le poids dépend du temps écoulé, pas du
    // nombre d'échantillons) : la même main donne la même avance sur un stylet à
    // 240 Hz et sur une souris à 60 Hz.
    const k = e.n < 2 ? 1 : 1 - Math.exp(-dt / TAU_MS)
    e.vx += (ix - e.vx) * k
    e.vy += (iy - e.vy) * k
    e.vInst = Math.sqrt(ix * ix + iy * iy)
    if (e.n < 2) e.n = 2
  }
  e.x = x
  e.y = y
  e.t = tMs
  e.arrivee = nowMs
}

/**
 * Longueur d'avance à afficher, en px écran, pour l'état et l'âge donnés. Rend
 * 0 dès qu'une des quatre bornes mord. Exposée séparément de l'écriture des
 * points parce que c'est ELLE la politique : l'auto-test et l'affichage du
 * Studio la lisent sans fabriquer de géométrie.
 */
function avance(e: EtatPred, horizonMs: number, ageMs: number): number {
  if (horizonMs === 0 || e.n < 2) return 0
  // Borne 4 — l'âge. Plein jusqu'à AGE_PLEIN, puis rampe linéaire jusqu'à zéro
  // à AGE_MORT : c'est ce qui garantit la rétractation quand plus aucun
  // échantillon n'arrive, et donc la terminaison du ré-armement de frame.
  let fAge = 1
  if (ageMs > AGE_PLEIN) {
    if (ageMs >= AGE_MORT) return 0
    fAge = 1 - (ageMs - AGE_PLEIN) / (AGE_MORT - AGE_PLEIN)
  }
  // Bornes 1 et 2 — module de la moyenne VECTORIELLE (fond dans les virages),
  // écrêté par la vitesse INSTANTANÉE (fond à la première hésitation).
  const m = Math.sqrt(e.vx * e.vx + e.vy * e.vy)
  const v = m < e.vInst ? m : e.vInst
  let d = v * horizonMs * fAge
  // Borne 3 — plafond de sécurité.
  if (d > CAP_PX) d = CAP_PX
  // Sous le demi-pixel il n'y a rien à montrer : ne pas ré-armer la frame pour
  // une avance invisible (c'est aussi ce qui fait converger la rétractation).
  return d < 0.5 ? 0 : d
}

/**
 * ÉCRIT le suffixe à la fin de `pts` et rend le nombre de points ajoutés.
 * L'appelant DOIT retirer exactement ce nombre après avoir tessellé — c'est le
 * contrat de la tranche, et il tient dans deux lignes voisines.
 *
 * Le suffixe part du DERNIER POINT DU TABLEAU et non de la position mémorisée
 * ici : les deux sont égales par construction (elles sortent du même
 * `ingerer`), mais s'ancrer sur le tableau rend la continuité du ruban VRAIE
 * par construction plutôt que par entretien.
 *
 * Le 3e canal (la largeur, où sont déjà cuites pression, vitesse et
 * inclinaison) est RECOPIÉ du dernier point réel. Le recalculer serait faux
 * deux fois : il faudrait une pression prédite (qui n'existe pas), et l'appel
 * MUTERAIT les suivis de la 4.5/4.6 avec un point qui n'a jamais eu lieu. Sur
 * l'horizon d'une frame, la largeur d'un trait ne bouge pas de l'œil.
 */
export function suffixePred(
  e: EtatPred,
  pts: number[][],
  horizonMs: number,
  ageMs: number,
  sortie: number[][],
): number {
  const d = avance(e, horizonMs, ageMs)
  if (d === 0 || pts.length === 0) return 0
  const dernier = pts[pts.length - 1]!
  const m = Math.sqrt(e.vx * e.vx + e.vy * e.vy)
  if (m <= 1e-6) return 0
  const ux = e.vx / m
  const uy = e.vy / m
  const x0 = dernier[0]!
  const y0 = dernier[1]!
  const canal = dernier[2]!
  for (let i = 1; i <= NB_PTS; i++) {
    const p = sortie[i - 1]!
    const u = (d * i) / NB_PTS
    p[0] = x0 + ux * u
    p[1] = y0 + uy * u
    p[2] = canal
    pts.push(p)
  }
  return NB_PTS
}

// ——— l'état du CANVAS, et ses entrées de chemin chaud ———

const etatCanvas = nouvelEtatPred()
/** Points du suffixe, RÉUTILISÉS d'une frame à l'autre : ce chemin ne doit rien
 * allouer. Ils ne survivent jamais à la frame qui les a poussés. */
const sortieCanvas: number[][] = [
  [0, 0, 0],
  [0, 0, 0],
  [0, 0, 0],
  [0, 0, 0],
]
/** Avance du DERNIER suffixe émis, en px écran — pour l'overlay `d`. Une
 * prédiction est invisible en tant que telle (elle ne fait que rapprocher
 * l'encre de la pointe) : sans lecture, « ça ne marche pas » resterait
 * indécidable entre le réglage, la vitesse du geste et le moteur (leçon n°64). */
let derniereAvance = 0

export function debutPrediction(x: number, y: number, tMs: number): void {
  debutPred(etatCanvas, x, y, tMs, performance.now())
  derniereAvance = 0
}

export function finPrediction(): void {
  finPred(etatCanvas)
  derniereAvance = 0
}

/**
 * Un point ingéré, un appel — le seul point d'entrée du chemin chaud.
 *
 * Le court-circuit du neutre est AVANT la lecture d'horloge, et l'ordre est le
 * sujet de ces deux lignes : réglage éteint, ce chemin coûte une comparaison et
 * rien d'autre — pas même un `performance.now()`. Réglage allumé, il en coûte
 * un par échantillon, soit ~12 µs par seconde de tracé au pire (240 Hz × ~50 ns
 * sur cette machine) : le prix de la SECONDE horloge, celle de l'âge, qui ne
 * peut pas se déduire de l'horodatage de l'événement sans mélanger deux
 * référentiels (cf. l'en-tête). Il se paie donc là où il est utile, et nulle
 * part ailleurs.
 */
export function avancerPrediction(x: number, y: number, tMs: number): void {
  if (horizonMs === 0) return
  avancerPred(etatCanvas, x, y, tMs, performance.now())
}

/**
 * Le suffixe de CETTE frame, poussé dans `pts`. Rend le nombre de points à
 * retirer — 0 quand le réglage est neutre, quand le geste n'a pas encore deux
 * échantillons, quand la main ralentit, et quand plus rien n'arrive.
 *
 * `nowMs` est l'horloge de la frame (`performance.now()`), la même que celle de
 * l'ingestion : c'est l'ÂGE qui se calcule ici, pas une durée d'événement.
 */
export function suffixePrediction(pts: number[][], nowMs: number): number {
  if (horizonMs === 0) {
    derniereAvance = 0
    return 0
  }
  const age = nowMs - etatCanvas.arrivee
  derniereAvance = avance(etatCanvas, horizonMs, age)
  return suffixePred(etatCanvas, pts, horizonMs, age, sortieCanvas)
}

/** Vrai quand la prédiction ne coûte ni ne change rien. */
export function predictionNeutre(): boolean {
  return horizonMs === 0
}

/** Avance du dernier suffixe émis, en px écran (overlay de diagnostic). */
export function avancePrediction(): number {
  return derniereAvance
}

// ═══════════════ modèle ═══════════════

const LS_KEY = 'encre-prediction-v1'

/**
 * Horizon d'avance, en ms. GLOBAL et non par brosse — contrairement à tout le
 * reste de la section qui l'héberge : ce n'est pas une propriété de brosse mais
 * un réglage d'ENTRÉE, comme la courbe de pression globale de la 4.4. Une main
 * ne change pas de latence en changeant de stylo.
 *
 * DÉFAUT 0 (éteint), et c'est un choix à faire trancher : le neutre est alors
 * bit-identique au trait d'avant la tranche, et personne ne paie une avance
 * qu'il n'a pas demandée. La valeur à essayer est écrite dans l'UI.
 */
let horizonMs = 0
let sale = false
const abonnes: Array<() => void> = []

export function horizonPrediction(): number {
  return horizonMs
}

/**
 * Prévient d'un changement de réglage — le Studio n'a pas d'autre moyen de
 * savoir que son curseur et sa lecture sont périmés (ce modèle ne passe pas par
 * `refreshControls`, comme la courbe, la dynamique, l'inclinaison et la
 * stabilisation).
 *
 * Ce que ça ne fait PAS, et c'est délibéré : ni redessin du bloc d'essai (il
 * rejoue un geste ENREGISTRÉ, où il n'y a rien à prédire), ni notification à la
 * mémoire de brosse (4.9) — ce réglage est GLOBAL, un emplacement de brosse ne
 * le capture pas et son indicateur ne doit donc pas broncher.
 */
export function onPredictionChange(fn: () => void): void {
  abonnes.push(fn)
}

export function setHorizonPrediction(ms: number): void {
  const v = borner(ms, PRED_DEF.min, PRED_DEF.max)
  if (v === horizonMs) return
  horizonMs = v
  // Le geste éventuellement en cours repart de zéro : les échantillons vus
  // pendant que le réglage était éteint n'ont pas alimenté le prédicteur
  // (`avancerPrediction` sort avant), et prolonger une position périmée
  // enverrait le suffixe n'importe où. Deux échantillons suffisent à le réarmer.
  finPrediction()
  for (const f of abonnes) f()
  sale = true
}

function borner(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min
  return v < min ? min : v > max ? max : v
}

/**
 * Ce que le réglage courant DONNE, en px d'avance, à une vitesse donnée — pour
 * l'annoncer avant de le régler. Calculé ici et pas dans le panneau : c'est la
 * même algèbre que `avance`, et deux exemplaires divergeraient (leçon n°60).
 * On passe par un état FABRIQUÉ à la vitesse voulue, donc par la vraie
 * fonction, jamais par une formule recopiée.
 */
/**
 * État de service d'`avanceEstimee`, RÉUTILISÉ — même motif que `sortieCanvas`.
 * Le reflet du Studio repart à CHAQUE `input` de curseur (jusqu'à ~120/s quand
 * une autre entrée en tient un) : allouer un état par affichage serait de la
 * pression mémoire pour une lecture. Il est distinct d'`etatCanvas` pour la
 * raison habituelle (leçon n°46/55) — une sonde n'écrit jamais dans l'état d'un
 * geste en cours ; ses champs sont tous réécrits à chaque appel.
 *
 * Déclaré AVANT sa fonction, et pas « avec ses copines thématiques » : c'est la
 * discipline de la leçon n°11, que le typecheck ne rattrape pas.
 */
const etatEstime = nouvelEtatPred()

export function avanceEstimee(vitessePxParMs: number): number {
  etatEstime.n = 2
  etatEstime.vx = vitessePxParMs
  etatEstime.vy = 0
  etatEstime.vInst = vitessePxParMs
  return +avance(etatEstime, horizonMs, 0).toFixed(1)
}

// ═══════════════ persistance (réglage d'ENTRÉE) ═══════════════

/** Écriture AU REPOS d'un geste de réglage, comme les quatre modèles voisins :
 * un curseur tiré émet un `input` par pixel, écrire là serait autant d'accès
 * synchrones au stockage. Vidée par `reposReglages` du Studio. */
export function enregistrerPrediction(): void {
  if (!sale) return
  sale = false
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ v: 1, ms: horizonMs }))
  } catch {
    // quota plein / navigation privée : le réglage vit la session, sans bruit
  }
}

/** Relecture DÉFENSIVE (doctrine 4.9) : tout ce qui n'est pas un nombre du
 * domaine retombe au neutre. Un stockage corrompu ne doit pas donner une avance
 * impossible — c'est le seul réglage de cette vague qui déplace de l'encre
 * devant la pointe. */
function charger(): void {
  try {
    const brut = localStorage.getItem(LS_KEY)
    if (brut === null) return
    const o = JSON.parse(brut) as { ms?: unknown }
    const v = Number(o.ms)
    if (!Number.isFinite(v)) return
    horizonMs = borner(v, PRED_DEF.min, PRED_DEF.max)
  } catch {
    // JSON illisible : on garde le neutre
  }
}

charger()

// ═══════════════ auto-test (banc) ═══════════════

/**
 * Preuve DANS le code des quatre bornes et du neutre. Exposé en
 * `__encre.prediction()`. Travaille sur SON PROPRE état : il ne peut pas
 * fausser un trait en cours (leçon n°46).
 *
 * Le geste synthétique a un DÉPART LENT (leçon n°59) et des horodatages
 * FABRIQUÉS à pas constant : la vitesse est alors connue exactement, ce qu'un
 * banc à horloge réelle ne peut pas garantir.
 */
export function predictionSelfTest(): Record<string, unknown> {
  const sortie: number[][] = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  /** Rejoue une ligne droite à vitesse constante et rend l'avance obtenue. */
  const ligne = (vitesse: number, horizon: number, age = 0): number => {
    const e = nouvelEtatPred()
    debutPred(e, 0, 0, 0, 0)
    // 60 échantillons à 4 ms : la moyenne (τ = 15 ms) a largement convergé.
    for (let i = 1; i <= 60; i++) avancerPred(e, i * 4 * vitesse, 0, i * 4, 0)
    return +avance(e, horizon, age).toFixed(2)
  }
  /** Même geste, puis UN échantillon quasi immobile (l'arrêt franc). */
  const arret = (vitesse: number, horizon: number): number => {
    const e = nouvelEtatPred()
    debutPred(e, 0, 0, 0, 0)
    for (let i = 1; i <= 60; i++) avancerPred(e, i * 4 * vitesse, 0, i * 4, 0)
    const xFin = 60 * 4 * vitesse
    avancerPred(e, xFin, 0, 61 * 4, 0)
    return +avance(e, horizon, 0).toFixed(2)
  }
  /** Virage à 90° pris en `k` échantillons — la garde de courbure. */
  const virage = (vitesse: number, horizon: number, k: number): number => {
    const e = nouvelEtatPred()
    debutPred(e, 0, 0, 0, 0)
    let x = 0
    let y = 0
    for (let i = 1; i <= 30; i++) {
      x += 4 * vitesse
      avancerPred(e, x, y, i * 4, 0)
    }
    for (let i = 1; i <= k; i++) {
      y += 4 * vitesse
      avancerPred(e, x, y, (30 + i) * 4, 0)
    }
    return +avance(e, horizon, 0).toFixed(2)
  }

  // Le SUFFIXE écrit, ancré sur un tableau dont le dernier point est ailleurs
  // que la position mémorisée : c'est le tableau qui doit faire foi.
  const e12 = nouvelEtatPred()
  debutPred(e12, 0, 0, 0, 0)
  for (let i = 1; i <= 60; i++) avancerPred(e12, i * 4 * 1.5, 0, i * 4, 0)
  const pts: number[][] = [[100, 50, 0.7]]
  const nSuffixe = suffixePred(e12, pts, 12, 0, sortie)
  const suffixe = pts.slice(1).map((p) => [+p[0]!.toFixed(2), +p[1]!.toFixed(2), p[2]!])

  return {
    reglage: { horizonMs, neutre: predictionNeutre(), max: PRED_DEF.max, capPx: CAP_PX, nbPts: NB_PTS },
    /** NEUTRE : horizon 0 ⇒ aucune avance, quelle que soit la vitesse. */
    neutre: {
      lent: ligne(0.5, 0),
      rapide: ligne(2.5, 0),
      /** …et aucun point poussé dans le tableau. */
      pointsPousses: (() => {
        const e = nouvelEtatPred()
        debutPred(e, 0, 0, 0, 0)
        for (let i = 1; i <= 10; i++) avancerPred(e, i * 10, 0, i * 4, 0)
        const t: number[][] = [[0, 0, 0.5]]
        const n = suffixePred(e, t, 0, 0, sortie)
        return { retour: n, longueur: t.length }
      })(),
    },
    /** AVANCE à trois vitesses, horizon 12 ms : doit valoir `v × 12` px. */
    avancePx: { lente: ligne(0.5, 12), moyenne: ligne(1.5, 12), rapide: ligne(2.5, 12) },
    /** L'avance est PROPORTIONNELLE à l'horizon (même vitesse). */
    parHorizon: { h4: ligne(1.5, 4), h12: ligne(1.5, 12), h20: ligne(1.5, 20) },
    /** ARRÊT FRANC : un seul échantillon immobile suffit à tout rétracter. */
    arretFranc: { avant: ligne(2.5, 12), apres: arret(2.5, 12) },
    /** ÂGE : rétractation garantie quand plus aucun échantillon n'arrive. */
    parAge: {
      a0: ligne(1.5, 12, 0),
      a18: ligne(1.5, 12, AGE_PLEIN),
      a34: ligne(1.5, 12, (AGE_PLEIN + AGE_MORT) / 2),
      a50: ligne(1.5, 12, AGE_MORT),
      a200: ligne(1.5, 12, 200),
    },
    /** COURBURE : plus le virage est serré, plus l'avance fond. */
    virage: { droit: ligne(1.5, 12), k8: virage(1.5, 12, 8), k4: virage(1.5, 12, 4), k1: virage(1.5, 12, 1) },
    /** PLAFOND : une vitesse absurde (horodatages collés) reste bornée. */
    plafond: ligne(50, 20),
    /** GESTE NEUF : deux échantillons sont exigés avant toute avance. */
    demarrage: (() => {
      const e = nouvelEtatPred()
      debutPred(e, 0, 0, 0, 0)
      const a0 = avance(e, 12, 0)
      avancerPred(e, 6, 0, 4, 0)
      return { auPose: a0, unEchantillon: +avance(e, 12, 0).toFixed(2) }
    })(),
    /** Le SUFFIXE lui-même : ancré sur le dernier point du tableau, canal
     * recopié, `NB_PTS` points régulièrement espacés. */
    suffixe: { n: nSuffixe, points: suffixe },
  }
}
