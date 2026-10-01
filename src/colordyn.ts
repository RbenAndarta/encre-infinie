/**
 * DYNAMIQUE DE COULEUR — la couleur varie d'un TRAIT à l'autre (vague 5, T9).
 *
 * ═══ CE QUE LA SOURCE DEMANDE, ET CE QUI EST PORTABLE ═══
 *
 * Procreate (`docs/procreate-handbook/brushes.md` § 5.8 Color Dynamics) range
 * quatre familles sous ce titre :
 *
 * - **Stroke Color Jitter** (par TRAIT entier) : Hue, Saturation, Lightness,
 *   Darkness, Secondary Color. FAIT ici, les cinq, tels quels.
 * - **Color Pressure** (pression → couleur) : Hue, Saturation, Brightness,
 *   Secondary Color. Un seul des quatre est fait — **Secondary Color** — et
 *   c'est un arbitrage de budget, pas un mur : les trois autres sont une ligne
 *   chacun dans `couleurDeTrait`, à côté de celle qui existe. Ce qui est
 *   structurel, en revanche, c'est que la pression qui compte chez nous est la
 *   pression MOYENNE du geste (voir plus bas).
 * - **Stamp Color Jitter** (par TAMPON) : impossible. Il faudrait une couleur
 *   PAR SOMMET, exactement la famille « attribut par sommet + compositing
 *   ordonné » qui compte déjà cinq instances (vitesse→opacité 4.5, opacité
 *   d'effilage 4.7, gomme partielle 4.8, tilt→opacité 4.13, AlphaFilter) et
 *   rouvrirait les coutures des leçons 40-42. Sixième instance de la même
 *   famille ; un seul chantier lèverait les six, ce n'est pas un curseur.
 * - **Color Tilt / Color Barrel Roll** : hors périmètre (le second demande un
 *   Pencil Pro que personne ici n'a ; le premier est un frère du précédent,
 *   remis à la même journée de travail).
 *
 * ═══ POURQUOI LA PRESSION *MOYENNE* ═══
 *
 * Chez Procreate, Color Pressure décale la couleur du TAMPON sous la pointe :
 * un trait qui appuie de plus en plus change de couleur EN CHEMIN. Nous n'avons
 * pas de tampon, et un trait porte UNE couleur — donc la grandeur qui la choisit
 * doit être une grandeur du GESTE, pas d'un point. La moyenne est le seul
 * résumé qui ne dépende ni de l'endroit où l'on regarde ni de la durée du trait.
 *
 * Conséquence assumée : pendant le tracé, la couleur du ruban vif se REDÉFINIT
 * au fil des points (la moyenne bouge). Elle est réévaluée AU PLUS une fois par
 * frame, dans le bloc de tessellation qui existait déjà, et la couleur finale
 * du trait est exactement la dernière affichée — jamais un saut au lâcher.
 *
 * ═══ LA PRESSION, PAS LE CANAL DE LARGEUR ═══
 *
 * La grandeur sommée est la pression BRUTE de l'événement, pas le troisième
 * canal du point. Ce dernier porte déjà la courbe de pression, la dynamique de
 * vitesse et l'inclinaison : le lire ferait dépendre la COULEUR du réglage de
 * TAILLE d'une autre section, deux référentiels dans le même nombre (leçons
 * n°50 et n°60).
 *
 * ═══ LA QUANTIFICATION, ET POURQUOI ELLE EST OBLIGATOIRE ═══
 *
 * `textureFor` (`main.ts`) tenait une `Map` NON BORNÉE d'une texture 2×2 par
 * couleur (retirée depuis le constat A30 : la couleur d'un mesh est désormais
 * une TEINTE, cf. `teinteDe` — la grille ci-dessous est restée, elle fixe les
 * couleurs du document) — mesuré à **0,5-1,0 kB par entrée** (A/B 1 contre 1 000 couleurs :
 * 1 006 577 octets d'écart ; 528 octets par entrée en structure isolée). Une
 * couleur continue par trait, c'est une entrée par trait : 100 000 traits
 * jitterés = **53 à 100 Mo**, rédhibitoire sur la machine plancher de 8 Go.
 *
 * D'où la grille de **5 bits par canal** : 32 niveaux par canal, donc au plus
 * 32 768 entrées quoi qu'il arrive, soit 17 à 33 Mo dans le pire cas ABSOLU
 * (et bien moins en usage réel, les tirages d'une brosse restant groupés autour
 * de sa primaire). Le défaut de cache coûte 0,2 ms dans le pire cas mesuré.
 *
 * Prix à écrire honnêtement : dès qu'un canal est armé, la couleur du trait est
 * ramenée sur cette grille, donc décalée d'au plus 4/255 par canal (±1,6 %) par
 * rapport au tirage exact. Au NEUTRE, rien de tout ceci n'est traversé et la
 * couleur primaire ressort telle quelle, à la chaîne près.
 *
 * ═══ NEUTRE = COURT-CIRCUIT ═══
 *
 * Les six réglages à zéro : `couleurDeTrait` rend l'argument `primaire` LUI-MÊME
 * — même chaîne, même identité — sans lire l'aléa, sans convertir, sans
 * quantifier. Un neutre écrit comme un calcul aurait déplacé toutes les couleurs
 * d'un quantum de grille (leçon n°76, où une identité mathématique traversant
 * une machinerie d'échantillonnage ne rendait pas `x`).
 */

import { hexToRgb, hsvToRgb, rgbToHex, rgbToHsv } from './palette'
import type { BrushKind, IdPerso } from './types'

/** Les outils qui ont une dynamique de couleur. La GOMME est du lot pour que la
 * mémoire de brosse (4.9) ait le même domaine partout — mais son trait ne passe
 * jamais par `couleurDeTrait` (son `#000000` est une convention de profondeur),
 * et le Studio grise donc la section pour elle plutôt que de laisser six
 * curseurs vivants sans effet (règle UX de Reda). */
export type CleCouleur = BrushKind | 'eraser' | IdPerso
/** Les clefs d'USINE — le témoin et `localStorage`. Une brosse PERSO (L1) a ses
 * canaux, ouverts par `cdPerso` : hors du témoin, donc toute lecture de table dit
 * ce qu'elle fait d'une clef absente. */
type CleUsine = BrushKind | 'eraser'

/**
 * ⚠️ **LA LISTE EST DÉRIVÉE D'UN TÉMOIN, PAS ÉCRITE À LA MAIN.** `Record<CleCouleur, true>`
 * ne compile pas si un membre s'ajoute à l'union sans être posé ici — c'est la
 * garde au TYPE de `types.ts` (`OUTILS_SELECTION`, leçon n°80), appliquée aux
 * NEUF sites de la famille « une liste plate de brosses » : les cinq modules de
 * réglage et les quatre de `tools.ts` (`CLES_PRESET`, la grille du popover, et
 * les deux boucles de persistance de l'effilage).
 *
 * Ce qu'elle empêche, précisément : une brosse ajoutée à `BrushKind` mais oubliée
 * dans cette liste **compile, se dessine, et perd ses six canaux de dynamique de couleur au rechargement** — le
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
const LS_KEY = 'encre-colordyn-v1'

/**
 * Les SIX canaux, dans leur ordre canonique. Tout le reste du module en est
 * DÉRIVÉ — persistance, comparaison à l'usine, capture de préréglage, ordre de
 * consommation de l'aléa. Une seconde énumération quelque part, et un septième
 * canal manquerait des deux côtés à la fois (leçon n°79).
 */
export const CANAUX = ['teinte', 'satur', 'clarte', 'obscurite', 'secondaire', 'pression'] as const
export type CanalCouleur = (typeof CANAUX)[number]

/** Bornes et PAS communs aux six curseurs, au modèle comme `TILT_DEF` : la
 * mémoire de brosse rappelle des valeurs qui doivent retomber sur CETTE grille. */
export const CD_DEF = { min: 0, max: 1, step: 0.05 }

type Reglage = Record<CanalCouleur, number>

function neuf(): Reglage {
  const r = {} as Reglage
  for (const c of CANAUX) r[c] = 0
  return r
}

/** Dérivée de `CLES` : valeur de départ uniforme (six canaux à zéro), donc
 * rien à décider par brosse (cf. la règle écrite dans `pressure.ts`). */
const parOutil = {} as Record<CleCouleur, Reglage>
for (const k of CLES) parOutil[k] = neuf()

/** Réglage NEUTRE de repli, jamais muté : c'est lui que `actif` désigne quand
 * l'outil courant n'a pas de brosse (lasso). Un objet plutôt qu'un `null`
 * évite une branche par lecture sur le chemin chaud. */
const NEUTRE: Reglage = neuf()

/** Outil courant. Part sur `'pen'` comme chez les voisins (`tilt.ts`,
 * `dynamics.ts`) : c'est l'outil que `Tools` sélectionne à l'installation. */
let cleActive: CleCouleur | null = 'pen'
/** Miroirs du chemin chaud, dérivés UNIQUEMENT par `rafraichirActif`. `actif`
 * est la RÉFÉRENCE du modèle vivant (pas une copie : rien à resynchroniser),
 * les deux booléens sont les court-circuits. */
let actif: Reglage = parOutil.pen
let neutreActif = true
let pressionActive = false

// ═══════════════ l'aléa ═══════════════

/**
 * mulberry32 — le même générateur que `colorRoundTripSelfTest`, pour la même
 * raison : une suite REJOUABLE à graine fixe. En production la graine part de
 * l'horloge ; `grainerCouleur` la fixe au banc, ce qui rend une planche de
 * tirages comparable d'une session à l'autre.
 */
let graine = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1

function alea(): number {
  graine = (graine + 0x6d2b79f5) | 0
  let t = Math.imul(graine ^ (graine >>> 15), 1 | graine)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Fixe la graine (banc). Hors production : appelé par `__encre.colorDyn`. */
export function grainerCouleur(n: number): void {
  graine = (n >>> 0) || 1
  tires = 0
}

/**
 * Les CINQ tirages du trait courant, dans l'ordre de `CANAUX` (la pression n'en
 * consomme pas : ce n'est pas un aléa). Tableau réutilisé — un trait n'alloue
 * rien. Tous les cinq sont tirés à chaque trait même si un seul canal est armé :
 * la suite reste alignée quel que soit le réglage, donc un banc à graine fixe
 * rend les mêmes couleurs quand on tourne un seul curseur.
 */
const tirage = new Float64Array(5)
/** Nombre de tirages consommés depuis la dernière graine. C'est la sonde du
 * NEUTRE : elle ne doit pas bouger d'un trait posé au neutre (leçon n°76 —
 * « le neutre ne traverse AUCUNE machinerie d'aléa » se prouve, il ne se
 * raconte pas). */
let tires = 0

/** Nouveau trait : on tire ses cinq nombres. À n'appeler QUE si un canal est
 * armé — au neutre, ce module ne doit pas consommer une seule valeur. */
export function tirerCouleur(): void {
  for (let i = 0; i < tirage.length; i++) tirage[i] = alea()
  tires += tirage.length
}

/** Tirages consommés (banc). */
export function tiragesConsommes(): number {
  return tires
}

// ═══════════════ le calcul ═══════════════

/** 5 bits par canal : 32 niveaux, extrêmes préservés (0 → 0, 255 → 255). */
const NIVEAUX = 31

function quantifier(v: number): number {
  const c = v < 0 ? 0 : v > 255 ? 255 : v
  return Math.round((Math.round((c * NIVEAUX) / 255) * 255) / NIVEAUX)
}

function borner01(v: number): number {
  if (!Number.isFinite(v)) return 0
  return v < 0 ? 0 : v > 1 ? 1 : v
}

/**
 * Couleur d'un trait, en hexadécimal.
 *
 * NEUTRE EN TÊTE : les six canaux à zéro rendent `primaire` LUI-MÊME, la même
 * chaîne, sans conversion ni quantification (leçon n°76).
 *
 * `pressionMoy` est la pression BRUTE moyenne du geste, dans [0, 1] — bornée
 * ici plutôt que chez l'appelant, parce que c'est ici qu'on sait ce que la
 * grandeur signifie.
 */
export function couleurDeTrait(primaire: string, secondaire: string, pressionMoy: number): string {
  if (neutreActif) return primaire
  const p = hexToRgb(primaire)
  if (p === null) return primaire
  // Une secondaire illisible retombe sur la primaire : les deux mélanges
  // deviennent alors des non-opérations, et les trois autres canaux gardent
  // leur effet. Refuser tout le tirage pour ça punirait le mauvais coupable.
  const s = hexToRgb(secondaire) ?? p
  let r = p[0]
  let g = p[1]
  let b = p[2]
  // 1. SECONDARY COLOR JITTER — le trait tire sa place entre les deux encres.
  if (actif.secondaire !== 0) {
    const t = actif.secondaire * tirage[4]!
    r += (s[0] - r) * t
    g += (s[1] - g) * t
    b += (s[2] - b) * t
  }
  // 2. COLOR PRESSURE → SECONDAIRE. Sens du handbook (« primaire → secondaire »
  // quand la pression monte) : main légère = primaire, main appuyée = secondaire.
  if (actif.pression !== 0) {
    const t = actif.pression * borner01(pressionMoy)
    r += (s[0] - r) * t
    g += (s[1] - g) * t
    b += (s[2] - b) * t
  }
  // 3. TEINTE et SATURATION — un seul aller-retour TSV pour les deux.
  if (actif.teinte !== 0 || actif.satur !== 0) {
    const hsv = rgbToHsv(r, g, b)
    // Amplitude pleine = la roue entière (±180°), donc n'importe quelle teinte.
    let h = hsv[0] + (2 * tirage[0]! - 1) * actif.teinte * 180
    h = ((h % 360) + 360) % 360
    const sat = borner01(hsv[1] + (2 * tirage[1]! - 1) * actif.satur)
    const out = hsvToRgb(h, sat, hsv[2])
    r = out[0]
    g = out[1]
    b = out[2]
  }
  // 4. LIGHTNESS puis DARKNESS — deux poussées à SENS UNIQUE (vers le blanc,
  // vers le noir), comme chez Procreate qui en fait deux curseurs séparés et
  // non un seul curseur signé. Les deux armés se combattent, et c'est le
  // comportement de la source.
  if (actif.clarte !== 0) {
    const t = actif.clarte * tirage[2]!
    r += (255 - r) * t
    g += (255 - g) * t
    b += (255 - b) * t
  }
  if (actif.obscurite !== 0) {
    const t = actif.obscurite * tirage[3]!
    r -= r * t
    g -= g * t
    b -= b * t
  }
  return rgbToHex(quantifier(r), quantifier(g), quantifier(b))
}

/**
 * `n` couleurs telles que le réglage COURANT les produirait — la bande d'aperçu
 * du Brush Studio.
 *
 * GRAINE FIXE, et l'état d'aléa de production est rendu intact : regarder le
 * panneau ne doit pas décaler la suite des traits à venir, et la bande ne doit
 * pas changer d'un rafraîchissement à l'autre (elle en reçoit jusqu'à ~120/s
 * quand un curseur est tenu — elle clignoterait au lieu d'informer).
 *
 * La pression moyenne est BALAYÉE de 0 à 1 : c'est le seul moyen de montrer ce
 * que fait le curseur de pression, qui ne tire rien au sort.
 */
export function apercuCouleurs(primaire: string, secondaire: string, n: number): string[] {
  const memGraine = graine
  const memTires = tires
  const memTirage = Array.from(tirage)
  try {
    grainerCouleur(20260729)
    const out: string[] = []
    for (let i = 0; i < n; i++) {
      tirerCouleur()
      out.push(couleurDeTrait(primaire, secondaire, n < 2 ? 1 : i / (n - 1)))
    }
    return out
  } finally {
    for (let i = 0; i < tirage.length; i++) tirage[i] = memTirage[i]!
    graine = memGraine
    tires = memTires
  }
}

/** Aucun canal armé sur l'outil courant : le trait prend la couleur primaire au
 * bit, et rien de ce module n'est traversé. */
export function couleurNeutre(): boolean {
  return neutreActif
}

/** La couleur du trait dépend-elle de la pression ? C'est ce booléen qui décide
 * si le geste somme les pressions et si la frame réévalue la couleur — au
 * neutre comme au jitter pur, la couleur est tirée UNE fois au posé et ne
 * bouge plus. */
export function couleurSuitPression(): boolean {
  return pressionActive
}

// ═══════════════ modèle ═══════════════

export function cdReglage(canal: CanalCouleur, cle?: CleCouleur): number {
  if (cle !== undefined) return (parOutil[cle] ?? NEUTRE)[canal]
  return actif[canal]
}

/** Les six valeurs de l'outil courant, dans l'ordre de `CANAUX` — c'est la
 * forme que la mémoire de brosse capture et rappelle. DÉRIVÉE de `CANAUX` :
 * un septième canal y entre tout seul. */
export function cdTous(cle?: CleCouleur): number[] {
  const r = cle === undefined ? actif : (parOutil[cle] ?? NEUTRE)
  return CANAUX.map((c) => r[c])
}

const abonnes: Array<() => void> = []

/** Prévient d'un changement de modèle (rappel d'un emplacement, réinitialisation) :
 * les reflets du Studio n'ont pas d'autre moyen de savoir qu'ils sont périmés.
 * Même mécanisme qu'`onTiltChange` (4.13). */
export function onCouleurChange(fn: () => void): void {
  abonnes.push(fn)
}

/**
 * UN SEUL point de dérivation des miroirs du chemin chaud, motif de `tilt.ts` :
 * tout ce qui touche au modèle finit ici. Les poser à la main sur chaque chemin
 * d'écriture, c'est se donner autant d'occasions de diverger qu'il y a de
 * setters.
 */
function rafraichirActif(): void {
  actif = cleActive === null ? NEUTRE : (parOutil[cleActive] ?? NEUTRE)
  let n = true
  for (const c of CANAUX) {
    if (actif[c] !== 0) {
      n = false
      break
    }
  }
  neutreActif = n
  pressionActive = actif.pression !== 0
}

export function setCdReglage(canal: CanalCouleur, v: number): void {
  if (cleActive === null) return
  const r = parOutil[cleActive]
  if (r === undefined) return
  r[canal] = borner(v, CD_DEF.min, CD_DEF.max)
  rafraichirActif()
  for (const f of abonnes) f()
  sale = true
}

/** L'outil courant a changé. Appelé par `Tools.select`, seul endroit qui écrit
 * `tool` — même règle qu'en 4.5, 4.6 et 4.13. */
export function cdOutil(cle: CleCouleur | null): void {
  cleActive = cle
  rafraichirActif()
}

/** OUVRE (les canaux, dans l'ordre de `CANAUX`) ou FERME (`null`) la dynamique de
 * couleur d'une brosse PERSO (L1) — même contrat que `courbePerso` : bornée,
 * recopiée, un canal absent vaut zéro, jamais écrite dans `localStorage`. */
export function cdPerso(cle: IdPerso, v: readonly number[] | null): void {
  if (v === null) delete parOutil[cle]
  else {
    const r = neuf()
    for (let i = 0; i < CANAUX.length; i++) r[CANAUX[i]!] = borner(v[i] ?? 0, CD_DEF.min, CD_DEF.max)
    parOutil[cle] = r
  }
  if (cle === cleActive) rafraichirActif()
}

/** Réglages d'usine de l'outil courant (bouton « Réinitialiser la brosse »). */
export function reinitCd(): void {
  if (cleActive === null) return
  const r = parOutil[cleActive]
  if (r === undefined) return
  for (const c of CANAUX) r[c] = 0
  rafraichirActif()
  for (const f of abonnes) f()
  sale = true
}

/** L'outil courant est-il à l'usine ? (Grise « Réinitialiser » — jamais
 * d'action morte, règle UX de Reda.) */
export function cdEstUsine(): boolean {
  return neutreActif
}

function borner(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min
  return v < min ? min : v > max ? max : v
}

// ═══════════════ persistance ═══════════════

let sale = false

/** Écriture AU REPOS seulement — même motif que `tilt.ts` : un glissement de
 * curseur ne doit pas écrire dans `localStorage` à chaque frame. */
export function enregistrerCouleurDyn(): void {
  if (!sale) return
  sale = false
  try {
    const out: Record<string, number[]> = {}
    for (const c of CLES) out[c] = CANAUX.map((k) => parOutil[c][k])
    localStorage.setItem(LS_KEY, JSON.stringify(out))
  } catch {
    // quota plein / mode privé : le réglage vit la session, sans bruit
  }
}

/** Chargement DÉFENSIF : toute valeur hors modèle est ramenée dans ses bornes,
 * toute clef inconnue ignorée, et un enregistrement plus COURT que `CANAUX`
 * (écrit par une version antérieure) garde l'usine sur ce qui manque au lieu
 * de jeter la brosse (doctrine 4.9, leçon n°80). */
export function chargerCouleurDyn(): void {
  try {
    const brut = localStorage.getItem(LS_KEY)
    if (brut === null) return
    const o = JSON.parse(brut) as Record<string, unknown>
    for (const c of CLES) {
      const v = o[c]
      if (!Array.isArray(v)) continue
      for (let i = 0; i < CANAUX.length; i++) {
        if (i >= v.length) continue
        parOutil[c][CANAUX[i]!] = borner(Number(v[i]), CD_DEF.min, CD_DEF.max)
      }
    }
  } catch {
    // JSON illisible : on garde l'usine
  }
  cdOutil(cleActive)
}

// Chargement + outil de départ à l'évaluation du module, comme `tilt.ts` : le
// modèle est prêt avant que quoi que ce soit ne le lise.
chargerCouleurDyn()
cdOutil('pen')

// ═══════════════ auto-test ═══════════════

/**
 * Auto-test (`__encre.colorDyn()`). Il répond aux quatre questions de la
 * tranche, et chacune a sa CONTRE-PREUVE (leçon n°75 — une sonde qu'on n'a pas
 * vue crier ne mesure que du silence) :
 *
 * - `saboter = 1` : le neutre passe par la machinerie au lieu de court-circuiter
 *   → `neutre.identique` doit tomber à faux ET `neutre.tiragesConsommes` doit
 *   devenir non nul.
 * - `saboter = 2` : la quantification est retirée → `borne.distinctes` doit
 *   exploser au-dessus des 32 768 entrées que la grille garantit.
 *
 * L'instrument ne laisse pas le moteur dans son état de mesure (leçon n°46) :
 * le réglage de l'outil courant et la graine sont restaurés dans le `finally`.
 */
export function colorDynSelfTest(saboter = 0, tiragesBorne = 50000): Record<string, unknown> {
  if (cleActive === null) return { applicable: false, raison: "aucune brosse active (lasso)" }
  const memoire = cdTous()
  const memGraine = graine
  const memTires = tires
  const out: Record<string, unknown> = { saboter }
  const PRIM = '#ff2d55'
  const SEC = '#00a3ff'
  /** La primaire RAMENÉE SUR LA GRILLE. C'est elle, et non `PRIM`, qui sert de
   * témoin « ce canal n'a rien fait » : comparer à `PRIM` aurait été vrai pour
   * tous les canaux, armés ou non, puisque la quantification déplace déjà
   * `#ff2d55` de trois unités de vert (leçon n°85 — une sonde doit SÉPARER les
   * deux cas qu'elle prétend distinguer). */
  const primGrille = rgbToHex(quantifier(255), quantifier(45), quantifier(85))
  try {
    // ─── 1. NEUTRE : la couleur primaire, la MÊME chaîne, et pas un tirage ───
    reinitCd()
    grainerCouleur(12345)
    const rendu = saboter === 1 ? sabotageNeutre(PRIM, SEC, 0.7) : couleurDeTrait(PRIM, SEC, 0.7)
    out.neutre = {
      estNeutre: couleurNeutre(),
      rendu,
      identique: rendu === PRIM,
      /** Doit valoir 0 : au neutre, l'aléa n'est même pas atteint. */
      tiragesConsommes: tires,
    }

    // ─── 2. CHAQUE CANAL SEUL DÉPLACE LA COULEUR (aucun curseur mort) ───
    // Vingt tirages par canal, jamais un seul : un tirage isolé peut tomber au
    // milieu de sa plage (teinte décalée de 0°) et déclarer mort un canal qui
    // marche. On compte ce que le canal PRODUIT.
    const parCanal: Record<string, unknown> = {}
    for (const c of CANAUX) {
      reinitCd()
      setCdReglage(c, 1)
      grainerCouleur(999)
      const vues = new Set<string>()
      for (let i = 0; i < 20; i++) {
        tirerCouleur()
        // La pression n'est pas un aléa : elle se lit sur la moyenne du geste,
        // qu'on balaie de 0 à 1. Les cinq autres consomment leur tirage.
        vues.add(couleurDeTrait(PRIM, SEC, c === 'pression' ? i / 19 : 0.5))
      }
      parCanal[c] = {
        distinctes: vues.size,
        /** Le canal a-t-il produit autre chose que la primaire sur grille ? */
        bouge: vues.size > 1 || !vues.has(primGrille),
      }
    }
    out.parCanal = parCanal

    // ─── 3. BORNE DU CACHE : la grille tient-elle son plafond ? ───
    // Avec 50 000 tirages, le compte de couleurs DISTINCTES sépare les deux cas :
    // quantifié il ne peut pas dépasser 32 768 (et sature en dessous), non
    // quantifié il suit le nombre de tirages. C'est la contre-preuve `saboter=2`.
    reinitCd()
    for (const c of CANAUX) setCdReglage(c, 1)
    grainerCouleur(2024)
    const vues = new Set<string>()
    let horsGrille = 0
    for (let i = 0; i < tiragesBorne; i++) {
      tirerCouleur()
      const t = i / tiragesBorne
      const hex = saboter === 2 ? sabotageGrille(PRIM, SEC, t) : couleurDeTrait(PRIM, SEC, t)
      vues.add(hex)
      const rgb = hexToRgb(hex)
      if (rgb === null || rgb.some((v) => quantifier(v) !== v)) horsGrille++
    }
    out.borne = {
      tirages: tiragesBorne,
      distinctes: vues.size,
      /** Plafond ABSOLU de la grille : 32 niveaux au cube. */
      plafond: (NIVEAUX + 1) ** 3,
      sousPlafond: vues.size <= (NIVEAUX + 1) ** 3,
      horsGrille,
      /** Mémoire de l'ancien `textureCache` (retiré, A30) dans le pire cas
       * ABSOLU, à 1 kB l'entrée (borne haute de la mesure 0,5-1,0 kB). */
      pireCasMo: +(((NIVEAUX + 1) ** 3 * 1024) / 1048576).toFixed(1),
    }

    // ─── 4. DÉTERMINISME : même graine, même suite ───
    const suite = (): string[] => {
      grainerCouleur(7)
      const l: string[] = []
      for (let i = 0; i < 8; i++) {
        tirerCouleur()
        l.push(couleurDeTrait(PRIM, SEC, 0.5))
      }
      return l
    }
    const a = suite()
    const b = suite()
    out.deterministe = a.join(' ') === b.join(' ')
    out.echantillon = a
    return out
  } finally {
    grainerCouleur(memGraine)
    tires = memTires
    for (let i = 0; i < CANAUX.length; i++) setCdReglage(CANAUX[i]!, memoire[i]!)
  }
}

/** CONTRE-PREUVE du court-circuit neutre : la même fonction, mais entrée par la
 * machinerie. Elle doit rendre autre chose que la primaire (ne serait-ce que par
 * la quantification) et consommer l'aléa — sinon le test du neutre ne mesure
 * rien. Jamais appelée hors auto-test. */
function sabotageNeutre(primaire: string, secondaire: string, pression: number): string {
  const memo = neutreActif
  neutreActif = false
  tirerCouleur()
  try {
    return couleurDeTrait(primaire, secondaire, pression)
  } finally {
    neutreActif = memo
  }
}

/** CONTRE-PREUVE de la grille : le même tirage sans quantification. Le nombre de
 * couleurs distinctes doit alors dépasser ce que la grille borne. */
function sabotageGrille(primaire: string, secondaire: string, pression: number): string {
  const hex = couleurDeTrait(primaire, secondaire, pression)
  const rgb = hexToRgb(hex)
  if (rgb === null) return hex
  // On rend la couleur au continu en y remettant le résidu du tirage : ce que la
  // quantification vient d'effacer.
  const bruit = (i: number): number => {
    const v = rgb[i]! + Math.round((tirage[i]! - 0.5) * 8)
    return v < 0 ? 0 : v > 255 ? 255 : v
  }
  return rgbToHex(bruit(0), bruit(1), bruit(2))
}
