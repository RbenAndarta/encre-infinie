/**
 * QuickShape façon Procreate : quand la pointe reste immobile en fin de
 * geste, le tracé approximatif est remplacé par la forme parfaite détectée
 * (ligne droite ou cercle/ellipse). Détection purement géométrique sur les
 * points bruts — hors chemin chaud (appelée une seule fois par maintien).
 */

import {
  arcPoints,
  ellipsePoints,
  etoilePoints,
  linePoints,
  polyPoints,
  polygonePoints,
  rectPoints,
  tournerPoints,
} from './primitives'

function meanPressure(points: number[][]): number {
  let s = 0
  for (const p of points) s += p[2] ?? 0.5
  return s / points.length
}

export type ShapeResult =
  | { kind: 'line'; points: number[][]; x0: number; y0: number; press: number }
  | {
      kind: 'ellipse'
      points: number[][]
      ex: number
      ey: number
      rx: number
      ry: number
      a0: number
      dir: number
      press: number
    }
  /**
   * VAGUE 8, TRANCHE 6 — les quatre formes que le handbook liste et que nous
   * n'avions pas (l'écart de parité était mesuré à 2 formes sur 6).
   *
   * Elles partagent une SEULE détection : le tracé est simplifié en polyligne
   * (Douglas-Peucker), puis CLASSÉ par son nombre de sommets et sa fermeture.
   * Écrire quatre détecteurs séparés aurait été quatre seuils à tenir d'accord
   * pour une même question — « combien de coins, et est-ce que ça se referme ? ».
   *
   * `sommets` porte la forme ; `points` est son échantillonnage, comme pour la
   * ligne et l'ellipse. Rien de neuf ne descend dans le moteur : ce sont des
   * points de trait ordinaires (aucun genre de géométrie nouveau, contrairement
   * au texte plein de la 8.8).
   */
  | {
      kind: 'poly'
      /**
       * `polyline` est ouverte ; tout le reste est FERMÉ. Le mot dit ce que
       * l'utilisateur voit, la mécanique est la même — ce sont des points de
       * trait ordinaires, jamais un genre de géométrie nouveau.
       *
       * Les quatre derniers sont RÉGULARISÉS : le classifieur reconnaît la
       * forme puis la REDESSINE parfaite (angles droits exacts, rayons égaux),
       * exactement comme la ligne et l'ellipse le font depuis l'étape 4 — et
       * par les MÊMES générateurs que `dessin.primitive` de l'API
       * (`src/primitives.ts`). Un `quad` reste ce qu'il a toujours été —
       * quatre coins tels que tracés — quand aucune régularisation ne
       * s'applique.
       */
      forme: 'polyline' | 'triangle' | 'quad' | 'rectangle' | 'carre' | 'polygone' | 'etoile'
      points: number[][]
      sommets: number[][]
      ferme: boolean
      press: number
      /**
       * LES PARAMÈTRES DU RECTANGLE, pour `forme: 'rectangle' | 'carre'` et
       * pour eux seuls — centre, côtés et orientation, en unités de l'appelant.
       *
       * ⚠️ ILS NE SONT PAS UN DOUBLON DE `sommets` : ce sont les nombres que
       * `regulariser` a DÉJÀ calculés pour appeler `rectPoints`, et les jeter
       * obligerait tout consommateur qui veut contraindre la forme (le carré
       * sous ⌥) à les re-dériver de quatre points — c'est-à-dire à réécrire une
       * boîte orientée, donc à redevenir un second producteur de rectangle
       * (leçon n°66). Une forme qui SAIT ce qu'elle est le dit ; elle ne laisse
       * pas ses lecteurs le deviner.
       */
      rect?: { cx: number; cy: number; w: number; h: number; rot: number }
    }
  | {
      kind: 'arc'
      points: number[][]
      /** Centre, rayon, angles de début et de fin (sens compris dans `a1`). */
      cx: number
      cy: number
      r: number
      a0: number
      a1: number
      press: number
    }

/**
 * SIMPLIFICATION DE DOUGLAS-PEUCKER, itérative (pile explicite) : un tracé de
 * plusieurs milliers de points ferait déborder une récursion, et ce code tourne
 * sur le tracé RÉEL de l'utilisateur, pas sur un cas d'école.
 *
 * Rend les indices des sommets retenus, premier et dernier inclus.
 *
 * EXPORTÉE DEPUIS LE SOUS-PROJET 1 : `document.trait` re-exprime un trait du
 * document en chemin SVG et doit le simplifier avec EXACTEMENT ce
 * simplificateur-ci. Une copie divergerait au premier correctif (leçon n°96 :
 * les jumeaux se déplacent, jamais ne se recopient), et l'aller-retour promis
 * par le banc 5 cesserait d'être mesurable.
 */
export function simplifier(points: number[][], tol: number): number[] {
  const n = points.length
  if (n <= 2) return n === 2 ? [0, 1] : [0]
  const garde = new Uint8Array(n)
  garde[0] = 1
  garde[n - 1] = 1
  const pile: number[][] = [[0, n - 1]]
  while (pile.length > 0) {
    const [i0, i1] = pile.pop()!
    const a = points[i0!]!
    const b = points[i1!]!
    const dx = b[0]! - a[0]!
    const dy = b[1]! - a[1]!
    const len2 = dx * dx + dy * dy
    let pire = 0
    let pireI = -1
    for (let i = i0! + 1; i < i1!; i++) {
      const p = points[i]!
      let d: number
      if (len2 === 0) {
        d = Math.hypot(p[0]! - a[0]!, p[1]! - a[1]!)
      } else {
        const t = Math.max(0, Math.min(1, ((p[0]! - a[0]!) * dx + (p[1]! - a[1]!) * dy) / len2))
        d = Math.hypot(p[0]! - (a[0]! + dx * t), p[1]! - (a[1]! + dy * t))
      }
      if (d > pire) {
        pire = d
        pireI = i
      }
    }
    if (pire > tol && pireI > 0) {
      garde[pireI] = 1
      pile.push([i0!, pireI], [pireI, i1!])
    }
  }
  const out: number[] = []
  for (let i = 0; i < n; i++) if (garde[i] === 1) out.push(i)
  return out
}

/** Cercle passant par trois points (centre et rayon), ou `null` s'ils sont
 * alignés — auquel cas ce n'était pas un arc mais une ligne, et la détection de
 * ligne est passée AVANT. */
function cercleTroisPoints(
  a: number[],
  b: number[],
  c: number[],
): { cx: number; cy: number; r: number } | null {
  const d = 2 * (a[0]! * (b[1]! - c[1]!) + b[0]! * (c[1]! - a[1]!) + c[0]! * (a[1]! - b[1]!))
  if (Math.abs(d) < 1e-6) return null
  const ua = a[0]! * a[0]! + a[1]! * a[1]!
  const ub = b[0]! * b[0]! + b[1]! * b[1]!
  const uc = c[0]! * c[0]! + c[1]! * c[1]!
  const cx = (ua * (b[1]! - c[1]!) + ub * (c[1]! - a[1]!) + uc * (a[1]! - b[1]!)) / d
  const cy = (ua * (c[0]! - b[0]!) + ub * (a[0]! - c[0]!) + uc * (b[0]! - a[0]!)) / d
  return { cx, cy, r: Math.hypot(a[0]! - cx, a[1]! - cy) }
}

/* ══════════════════ LA RÉGULARISATION — reconnaître, puis REDESSINER ══════════════════ */

/**
 * TOLÉRANCE D'ANGLE DROIT, en degrés. Un rectangle tracé à la main tremble ;
 * un losange, lui, s'écarte franchement des 90°. Douze degrés est la frontière
 * mesurée entre les deux — au-delà, le tracé reste le `quad` qu'il était avant
 * cette tranche, aux quatre coins tels que la main les a posés.
 */
const ECART_ANGLE_DROIT_DEG = 12
/** Écart RELATIF entre les deux côtés d'un rectangle sous lequel on l'appelle
 * un carré (12 %). Au-delà, c'est un rectangle, et le forcer carré déformerait
 * ce que la main a montré. */
const ECART_CARRE = 0.12
/**
 * RAPPORT maximal entre le plus grand et le plus petit rayon d'un polygone dit
 * RÉGULIER — `rMax / rMin ≤ 1,12`, et non « 12 % d'écart ».
 *
 * ⚠️ C'EST UN RAPPORT, PAS UNE FRACTION, contrairement à `ECART_CARRE` juste
 * au-dessus qui vaut 0,12 : les deux chiffres se ressemblent et ne se lisent pas
 * pareil. Le nom le dit, comme pour `RAPPORT_ETOILE` et `DISPERSION_ETOILE` qui
 * sont des rapports eux aussi. C'est la même main et le même tremblement que
 * pour le carré, exprimés sur une autre grandeur et dans une autre échelle.
 */
const RAPPORT_RAYON_REGULIER = 1.12
/** Rapport minimal entre les rayons EXTÉRIEUR et intérieur d'une étoile. Sous
 * 1,4, les pointes ne se distinguent plus des creux et la forme est un
 * polygone, pas une étoile. */
const RAPPORT_ETOILE = 1.4
/** Dispersion tolérée à l'intérieur de chaque famille de rayons d'une étoile :
 * les pointes entre elles, puis les creux entre eux. */
const DISPERSION_ETOILE = 1.15
/**
 * PART DE LA FLÈCHE D'UNE COURBE LISSE QU'UN CÔTÉ DROIT A LE DROIT D'AVOIR.
 *
 * ⚠️ C'EST LE SEUL SEUIL QUI SÉPARE UN POLYGONE D'UN CERCLE, et sans lui la
 * tranche VOLERAIT l'ellipse. Douglas-Peucker rend d'un cercle tracé à la main
 * exactement ce qu'il rend d'un polygone : une poignée de sommets. Mesuré sur
 * le cercle témoin de `banc-primitives` (r = 150, tolérance 13,5 px) — huit
 * sommets, tous à moins de 1 % du même rayon du centroïde, donc un « octogone
 * régulier » parfait pour les tests de rayon. Le test d'ellipse, lui, vient
 * APRÈS le bloc du polygone fermé (c'est l'ordre qui corrige le rectangle pris
 * pour un ovale) : sans discriminant, tout cercle serait devenu un octogone.
 *
 * CE QUI SÉPARE VRAIMENT LES DEUX N'EST PAS DANS LES SOMMETS, il est ENTRE eux.
 * Un polygone a des côtés DROITS ; un cercle n'en a pas — ses points bombent
 * loin de la corde, et c'est même la raison pour laquelle la simplification
 * s'est arrêtée là. On mesure donc la FLÈCHE des côtés (`flecheDesCotes`) et on
 * la compare à celle qu'une courbe lisse passant par les mêmes sommets aurait
 * (`flecheLisse`). 0,35 : les côtés doivent être 2,9 fois plus droits qu'un
 * arc, ce qui laisse largement la place au tremblement d'une main. Le chiffre
 * est écrit tel qu'il est employé — « un tiers » se serait lu 3,0 et n'aurait
 * pas décrit le seuil, or c'est exactement le genre d'écart entre la prose et
 * la valeur qui fait re-régler un seuil dans le mauvais sens.
 *
 * ⚠️ IL N'EST APPLIQUÉ QU'À PARTIR DE CINQ SOMMETS, et c'est un refus délibéré
 * d'écrire un seuil qui ne pourrait pas mordre (leçon n°48). À quatre sommets,
 * la flèche lisse vaut `L·tan(22,5°)/2` ≈ 0,207·L, soit ~0,29·diagonale, quand
 * Douglas-Peucker garantit déjà une flèche sous `tol` = 0,045·diagonale : le
 * test serait vrai par construction, donc du bruit. Le quadrilatère se
 * discrimine par ses ANGLES, pas par la droiture de ses côtés.
 */
const PART_FLECHE_DROITE = 0.35
/**
 * A24 — LA MÊME QUESTION À TROIS ET QUATRE COINS, au seuil d'une COURBE.
 *
 * Le « vrai par construction » ci-dessus suppose `tol = 0,045 · diagonale`. Or la
 * tolérance a un PLANCHER de 6 px (`quickShape`) : sous ~133 px de diagonale
 * c'est lui qui décide, et la flèche d'un côté peut alors atteindre celle d'un
 * arc. Mesuré (atelier S1, « les roues du taxi ») : un cercle de 15 à 18 px de
 * rayon tracé proprement se simplifie en QUATRE sommets à angle droit, et sortait
 * CARRÉ. Ses côtés bombent exactement comme un arc (flèche / flèche lisse ≈ 1,05
 * à 1,6), quand ceux d'un carré ou d'un triangle tracés à la main, de 15 à 60 px,
 * tremblés jusqu'à ±1,25 px, restent sous 0,4.
 *
 * LA BORNE GÉNÉRALE, PAR LE PÉRIMÈTRE — il ne PEUT pas mordre au-dessus du
 * plancher. Une courbe fermée qui touche les quatre bords de sa boîte w × h a un
 * périmètre ≥ 2(w + h) ≥ 2 · diagonale : le côté MOYEN d'un quadrilatère vaut donc
 * au moins diag / 2, celui d'un triangle au moins 2 · diag / 3. Avec la flèche
 * lisse (`L · tan(π/2m) / 2`), 0,7 × elle vaut ≥ 0,072 · diag (quadrilatère) et
 * ≥ 0,13 · diag (triangle) — plus que la flèche maximale que la simplification
 * laisse au-dessus du plancher, `tol = 0,045 · diag`. Seuls les PETITS tracés
 * (diagonale < ~133 px) peuvent changer, et seulement ceux dont les côtés bombent.
 *
 * LA LIMITE, MESURÉE (20 tirages par cas, `banc:qs-cercle` et sa sonde) : jusqu'à
 * ±1,5 px de tremblement, carrés et losanges de 15 à 30 px de demi-côté sortent
 * EXACTEMENT comme avant ce test. À ±2,5 px, un petit tracé tremble assez pour que
 * ses côtés bombent : un LOSANGE (carré tourné de 45°) de 15 px ne cristallise
 * plus 6 fois sur 20 (1 avant) et sort une fois en ellipse ; à 18 px, 4 fois sur
 * 20 (1 avant) ; le CARRÉ de 15 px sort une fois sur 20 en ellipse. À 22 px et
 * au-delà, rien ne change. Le prix est écrit : un tracé à angles vifs aussi
 * tremblé, à cette taille, est déjà à la frontière du cercle.
 */
const PART_FLECHE_COURBE_PEU_DE_COINS = 0.7

/** CONTRE-PREUVE de banc (`banc:qs-cercle`) : le test de courbure à trois et quatre
 * coins éteint (le classifieur d'avant A24). */
export const sabotageQuickShape = { sansCourbureTroisQuatre: false }
/**
 * ÉCART À 180° SOUS LEQUEL UN SOMMET NE TOURNE PAS, en degrés — et il répare un
 * défaut de la simplification, pas un défaut de la main.
 *
 * ⚠️ DOUGLAS-PEUCKER NE REND PAS `n` SOMMETS D'UN `n`-GONE FERMÉ. MESURÉ :
 * sur un pentagone et sur un hexagone tracés à la main (rayon 190, tremblement
 * de 1 px), il en rend SIX et SEPT. La cause est structurelle : la corde de
 * départ va du premier au dernier point, qui sur un tracé fermé sont
 * confondus ; toutes les distances sont donc RADIALES, et le premier point
 * retenu est le plus ÉLOIGNÉ du départ — qui, sur un polygone à nombre impair
 * de côtés, est un MILIEU DE CÔTÉ et non un coin. Ce sommet parasite fait
 * ensuite mentir le test de rayon (mesuré : rapport 1,50 au lieu de 1,00) et le
 * pentagone repartait vers l'ellipse.
 *
 * Un coin est un endroit où le tracé TOURNE. Un point posé au milieu d'un côté
 * droit a un angle intérieur de 180° : on le retire, et le polygone retrouve
 * ses coins. Douze degrés est la même tolérance que celle de l'angle droit —
 * c'est le même tremblement de main, exprimé sur la même grandeur.
 *
 * ⚠️ IL N'AGIT QU'À PARTIR DE CINQ SOMMETS RETENUS, et jamais en dessous : un
 * tracé qui donnait trois ou quatre coins n'est pas nettoyé, donc ses coins
 * restent CEUX QU'IL AVAIT. Et si le nettoyage fait retomber le compte sous
 * cinq, on rend `null` plutôt que de livrer au triangle ou au quadrilatère un
 * tracé qui, sans cette tranche, serait allé à l'ellipse : ce nettoyage-ci
 * n'ouvre aucune porte, il en referme une.
 */
const ECART_COLLINEAIRE_DEG = 12
/**
 * NOMBRE MAXIMAL DE COINS d'un tracé fermé que la régularisation examine.
 *
 * Quatorze, et le chiffre vient d'une contrainte de forme, pas d'un confort :
 * une étoile à sept branches pose quatorze sommets, et c'est la plus grande
 * forme régulière qu'une main dessine sans que le tracé ne devienne un cercle.
 * Au-dessus, `regulariser` rendrait `null` de toute façon (les côtés d'un tracé
 * à vingt sommets ne sont plus droits) : la borne épargne le calcul, elle
 * n'arbitre rien.
 */
const SOMMETS_MAX_FERME = 14

/**
 * FLÈCHE MAXIMALE DES CÔTÉS — de combien les points BRUTS s'écartent des cordes
 * que la simplification a retenues.
 *
 * Une grandeur que Douglas-Peucker calcule déjà et jette : on la reprend ici en
 * une passe, une seule fois par appel de `quickShape` (hors chemin chaud).
 * Distance au SEGMENT et non à la droite qui le porte — même raison que dans
 * `bezierPoints` : une corde de longueur nulle rendrait « plat » tout ce qui la
 * dépasse.
 */
function flecheDesCotes(points: number[][], idx: number[]): number {
  let pire = 0
  for (let k = 0; k + 1 < idx.length; k++) {
    const a = points[idx[k]!]!
    const b = points[idx[k + 1]!]!
    const dx = b[0]! - a[0]!
    const dy = b[1]! - a[1]!
    const len2 = dx * dx + dy * dy
    for (let i = idx[k]! + 1; i < idx[k + 1]!; i++) {
      const p = points[i]!
      let d: number
      if (len2 === 0) {
        d = Math.hypot(p[0]! - a[0]!, p[1]! - a[1]!)
      } else {
        const t = Math.max(0, Math.min(1, ((p[0]! - a[0]!) * dx + (p[1]! - a[1]!) * dy) / len2))
        d = Math.hypot(p[0]! - (a[0]! + dx * t), p[1]! - (a[1]! + dy * t))
      }
      if (d > pire) pire = d
    }
  }
  return pire
}

/**
 * FLÈCHE QU'UNE COURBE LISSE FERMÉE À `m` SOMMETS AURAIT SUR UN CÔTÉ DE
 * LONGUEUR `L` : l'arc de cercle qui sous-tend la corde, `L·tan(π/2m)/2`.
 *
 * C'est la référence contre laquelle « ce côté est droit » veut dire quelque
 * chose. Elle ne dépend d'aucune unité d'écran : c'est un rapport de longueurs
 * dans le repère de l'appelant, comme tout `src/primitives.ts`.
 */
function flecheLisse(longueurCote: number, m: number): number {
  return (longueurCote * Math.tan(Math.PI / (2 * m))) / 2
}

/** Les sommets d'un polygone fermé rendu par `polyPoints`, LUS dans le tableau
 * plutôt que recalculés : `m` côtés densifiés à pas constant plus le point de
 * fermeture, donc `(n − 1) / m` points par côté. La densité est DÉDUITE du
 * tableau reçu, jamais supposée — un générateur qui changerait sa densité ne
 * ferait pas mentir cette lecture (elle est le contrat de `polyPoints`, pas
 * celui d'un chiffre écrit ici). */
function sommetsDe(pts: number[][], m: number): number[][] {
  const pas = (pts.length - 1) / m
  if (!Number.isInteger(pas) || pas < 1) return pts
  const out: number[][] = []
  for (let i = 0; i < m; i++) out.push(pts[i * pas]!)
  return out
}

/**
 * RETIRE LES SOMMETS QUI NE TOURNENT PAS — voir `ECART_COLLINEAIRE_DEG`.
 *
 * Rend une liste d'INDEX (le dernier double le premier, comme celle que rend
 * `simplifier`) et non des points : l'appelant s'en resert pour re-mesurer la
 * flèche sur les côtés RECOLLÉS. La mesurer sur les côtés d'avant le nettoyage
 * sous-estimerait la flèche d'un côté qu'on vient de rendre à sa longueur.
 *
 * Une seule passe, dans l'ordre, sur les angles du polygone D'ORIGINE : retirer
 * puis ré-évaluer en cascade pourrait avaler un coin franc coincé entre deux
 * sommets plats, et la cascade n'a rien à corriger ici — la simplification pose
 * au plus un sommet parasite par tracé.
 */
function sansSommetsPlats(coins: number[][], idx: number[]): number[] {
  const m = coins.length
  const seuil = (ECART_COLLINEAIRE_DEG * Math.PI) / 180
  const garde: number[] = []
  for (let i = 0; i < m; i++) {
    const a = coins[(i + m - 1) % m]!
    const b = coins[i]!
    const c = coins[(i + 1) % m]!
    const u = Math.atan2(a[1]! - b[1]!, a[0]! - b[0]!)
    const v = Math.atan2(c[1]! - b[1]!, c[0]! - b[0]!)
    let d = Math.abs(u - v)
    while (d > Math.PI) d = Math.PI * 2 - d
    /**
     * ⚠️ LE PREMIER SOMMET EST GARDÉ QUOI QU'IL ARRIVE, et c'est ce qui rend la
     * liste rendue LISIBLE PAR `flecheDesCotes`. Cette fonction-là mesure les
     * points BRUTS entre deux index consécutifs : sa liste doit donc rester
     * ancrée aux deux bouts du tracé. Retirer l'index 0 ferait commencer la
     * mesure au deuxième coin et perdrait en silence tout le morceau qui le
     * précède. Le prix est nommé : si le sommet parasite tombait pile au DÉPART
     * du geste, le nettoyage le manquerait et la forme repartirait vers
     * l'ellipse — c'est-à-dire vers le comportement d'avant cette tranche, ce
     * qui est le pire acceptable.
     */
    if (i === 0 || Math.abs(d - Math.PI) > seuil) garde.push(idx[i]!)
  }
  garde.push(idx[idx.length - 1]!)
  return garde
}

/**
 * LA RÉGULARISATION — reconnaître, puis REDESSINER PARFAIT.
 *
 * C'est ce que la ligne et l'ellipse font depuis l'étape 4 : QuickShape ne
 * lisse pas un tracé, il le REMPLACE par la forme idéale. Les quatre formes de
 * cette tranche font pareil, et elles appellent les générateurs de
 * `src/primitives.ts` — les MÊMES que `dessin.primitive`. C'est la fin du
 * chantier des tranches P1 à P3 : plus un seul producteur de forme en dehors de
 * ce module.
 *
 * Rend `null` quand rien ne s'applique : l'appelant retombe alors sur le chemin
 * d'avant, aux mêmes seuils et dans le même ordre.
 *
 * Elle reçoit les POINTS BRUTS et la liste d'index que la simplification a
 * retenue, et non des coins déjà construits : c'est ce qui lui permet de
 * nettoyer les sommets qui ne tournent pas (`sansSommetsPlats`) PUIS de mesurer
 * la flèche sur les côtés recollés — deux gestes qu'une liste de coins seule ne
 * saurait pas porter.
 */
function regulariser(points: number[][], idx: number[], press: number): ShapeResult | null {
  const enCoins = (liste: number[]): number[][] =>
    liste.slice(0, -1).map((i) => [points[i]![0]!, points[i]![1]!, press])
  let retenus = idx
  let coins = enCoins(idx)
  if (coins.length >= 5) {
    retenus = sansSommetsPlats(coins, idx)
    // Sous cinq coins après nettoyage, on rend la main au chemin d'avant : voir
    // `ECART_COLLINEAIRE_DEG`.
    if (retenus.length - 1 < 5) return null
    coins = enCoins(retenus)
  }
  const m = coins.length
  if ((m === 3 || m === 4) && !sabotageQuickShape.sansCourbureTroisQuatre) {
    // A24 : des côtés qui bombent comme un arc ne font pas un polygone — voir
    // `PART_FLECHE_COURBE_PEU_DE_COINS`. Rend la main à l'ellipse.
    let perimetre = 0
    for (let i = 0; i < m; i++) {
      perimetre += Math.hypot(coins[(i + 1) % m]![0]! - coins[i]![0]!, coins[(i + 1) % m]![1]! - coins[i]![1]!)
    }
    if (flecheDesCotes(points, retenus) > PART_FLECHE_COURBE_PEU_DE_COINS * flecheLisse(perimetre / m, m)) return null
  }
  if (m === 3) {
    return {
      kind: 'poly', forme: 'triangle',
      points: polyPoints(coins, true, press), sommets: coins, ferme: true, press,
    }
  }
  if (m === 4) {
    // Les quatre angles internes. Un rectangle les a tous à 90°.
    let pireEcart = 0
    for (let i = 0; i < 4; i++) {
      const a = coins[(i + 3) % 4]!
      const b = coins[i]!
      const c = coins[(i + 1) % 4]!
      const u = Math.atan2(a[1]! - b[1]!, a[0]! - b[0]!)
      const v = Math.atan2(c[1]! - b[1]!, c[0]! - b[0]!)
      let d = Math.abs(u - v)
      while (d > Math.PI) d = Math.PI * 2 - d
      const ecart = Math.abs(d - Math.PI / 2)
      if (ecart > pireEcart) pireEcart = ecart
    }
    if (pireEcart > (ECART_ANGLE_DROIT_DEG * Math.PI) / 180) {
      // LE CHEMIN D'AVANT, AU BIT : quatre coins tels que tracés, densifiés par
      // le même `polyPoints` qu'avant cette tranche.
      return {
        kind: 'poly', forme: 'quad',
        points: polyPoints(coins, true, press), sommets: coins, ferme: true, press,
      }
    }
    // Boîte ORIENTÉE sur le plus long côté : c'est l'axe du rectangle.
    let meilleur = 0
    let longMax = 0
    for (let i = 0; i < 4; i++) {
      const l = Math.hypot(
        coins[(i + 1) % 4]![0]! - coins[i]![0]!,
        coins[(i + 1) % 4]![1]! - coins[i]![1]!,
      )
      if (l > longMax) { longMax = l; meilleur = i }
    }
    const rot = Math.atan2(
      coins[(meilleur + 1) % 4]![1]! - coins[meilleur]![1]!,
      coins[(meilleur + 1) % 4]![0]! - coins[meilleur]![0]!,
    )
    const co = Math.cos(-rot)
    const si = Math.sin(-rot)
    let ax0 = Infinity, ay0 = Infinity, ax1 = -Infinity, ay1 = -Infinity
    for (const p of coins) {
      const px = p[0]! * co - p[1]! * si
      const py = p[0]! * si + p[1]! * co
      if (px < ax0) ax0 = px
      if (px > ax1) ax1 = px
      if (py < ay0) ay0 = py
      if (py > ay1) ay1 = py
    }
    let w = ax1 - ax0
    let h = ay1 - ay0
    const mx = (ax0 + ax1) / 2
    const my = (ay0 + ay1) / 2
    const cx = mx * Math.cos(rot) - my * Math.sin(rot)
    const cy = mx * Math.sin(rot) + my * Math.cos(rot)
    const estCarre = Math.abs(w - h) <= ECART_CARRE * Math.max(w, h)
    if (estCarre) { const c = (w + h) / 2; w = c; h = c }
    // LE GÉNÉRATEUR COMMUN, puis le ROTATEUR COMMUN : deux fonctions de
    // `primitives.ts`, aucune géométrie écrite ici.
    const pts = tournerPoints(
      rectPoints(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, press), cx, cy, rot)
    // `w` et `h` portent les côtés EFFECTIVEMENT dessinés — ceux d'APRÈS
    // l'égalisation du carré juste au-dessus, pas ceux du tracé : le
    // consommateur doit pouvoir reconstruire la forme qu'il voit.
    return {
      kind: 'poly', forme: estCarre ? 'carre' : 'rectangle',
      points: pts, sommets: sommetsDe(pts, 4), ferme: true, press,
      rect: { cx, cy, w, h, rot },
    }
  }
  // m ≥ 5 : polygone régulier ou étoile, ou rien.
  let sx = 0
  let sy = 0
  for (const p of coins) { sx += p[0]!; sy += p[1]! }
  const cx = sx / m
  const cy = sy / m
  const rayons = coins.map((p) => Math.hypot(p[0]! - cx, p[1]! - cy))
  const angles = coins.map((p) => Math.atan2(p[1]! - cy, p[0]! - cx))
  const rMin = Math.min(...rayons)
  const rMax = Math.max(...rayons)
  if (rMin <= 0) return null
  /**
   * LE DISCRIMINANT POLYGONE / COURBE LISSE, et il est décisif — voir
   * `PART_FLECHE_DROITE`. Un côté moyen sert de référence : la flèche mesurée
   * doit être trois fois plus petite que celle d'un arc passant par les mêmes
   * sommets.
   */
  let perimetre = 0
  for (let i = 0; i < m; i++) {
    perimetre += Math.hypot(
      coins[(i + 1) % m]![0]! - coins[i]![0]!,
      coins[(i + 1) % m]![1]! - coins[i]![1]!,
    )
  }
  /**
   * ⚠️ LA FLÈCHE SE MESURE ICI, ET NULLE PART AILLEURS. C'est une passe sur TOUS
   * les points bruts du tracé, avec un `Math.hypot` par point — la seule dépense
   * non triviale que cette fonction ajoute. La calculer en tête aurait payé ce
   * prix pour les triangles et les quadrilatères, qui sortent avant de la lire,
   * et deux fois pour les polygones (une fois avant le nettoyage, une fois
   * après). `retenus` porte la liste NETTOYÉE : la flèche est donc mesurée sur
   * les côtés RECOLLÉS, ceux du polygone qu'on s'apprête à rendre.
   */
  if (flecheDesCotes(points, retenus) > PART_FLECHE_DROITE * flecheLisse(perimetre / m, m)) {
    return null
  }
  if (rMax / rMin <= RAPPORT_RAYON_REGULIER) {
    const r = rayons.reduce((a, b) => a + b, 0) / m
    const pts = polygonePoints(cx, cy, r, m, angles[0]!, press)
    return {
      kind: 'poly', forme: 'polygone',
      points: pts, sommets: sommetsDe(pts, m), ferme: true, press,
    }
  }
  if (m % 2 === 0 && m >= 6) {
    const pairs = rayons.filter((_, i) => i % 2 === 0)
    const impairs = rayons.filter((_, i) => i % 2 === 1)
    const moy = (t: number[]): number => t.reduce((a, b) => a + b, 0) / t.length
    const disp = (t: number[]): number => Math.max(...t) / Math.max(1e-9, Math.min(...t))
    const gros = moy(pairs) >= moy(impairs) ? pairs : impairs
    const petits = gros === pairs ? impairs : pairs
    if (
      moy(gros) >= RAPPORT_ETOILE * moy(petits) &&
      disp(gros) <= DISPERSION_ETOILE &&
      disp(petits) <= DISPERSION_ETOILE
    ) {
      const iGros = gros === pairs ? 0 : 1
      const pts = etoilePoints(cx, cy, moy(gros), moy(petits), m / 2, angles[iGros]!, press)
      return {
        kind: 'poly', forme: 'etoile',
        points: pts, sommets: sommetsDe(pts, m), ferme: true, press,
      }
    }
  }
  return null
}

export function quickShape(points: number[][]): ShapeResult | null {
  const n = points.length
  if (n < 8) return null
  const first = points[0]!
  const last = points[n - 1]!
  const press = meanPressure(points)

  // --- ligne droite ---
  const cx = last[0]! - first[0]!
  const cy = last[1]! - first[1]!
  const chord = Math.hypot(cx, cy)
  if (chord > 40) {
    let maxDev = 0
    for (const p of points) {
      const t = ((p[0]! - first[0]!) * cx + (p[1]! - first[1]!) * cy) / (chord * chord)
      const tt = Math.max(0, Math.min(1, t))
      const dx = p[0]! - (first[0]! + cx * tt)
      const dy = p[1]! - (first[1]! + cy * tt)
      const d = Math.hypot(dx, dy)
      if (d > maxDev) maxDev = d
    }
    if (maxDev < Math.max(10, chord * 0.055)) {
      return {
        kind: 'line',
        points: linePoints(first[0]!, first[1]!, last[0]!, last[1]!, press),
        x0: first[0]!,
        y0: first[1]!,
        press,
      }
    }
  }

  // --- cercle / ellipse (axes alignés) ---
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    if (p[0]! < minX) minX = p[0]!
    if (p[0]! > maxX) maxX = p[0]!
    if (p[1]! < minY) minY = p[1]!
    if (p[1]! > maxY) maxY = p[1]!
  }
  const ex = (minX + maxX) / 2
  const ey = (minY + maxY) / 2
  const rx = (maxX - minX) / 2
  const ry = (maxY - minY) / 2
  if (rx < 15 || ry < 15) return null

  /**
   * POLYGONE FERMÉ (8.6) — AVANT le test d'ellipse, et c'est un correctif autant
   * qu'un ajout.
   *
   * Mesuré : un rectangle tracé à la main PASSE le test d'ellipse (erreur
   * moyenne 0,17 pour un seuil de 0,18) et se cristallisait donc en ovale.
   * Défaut PRÉ-EXISTANT, invisible tant qu'il n'y avait pas de quadrilatère à
   * proposer. Le corriger en durcissant le seuil de l'ellipse aurait risqué de
   * refuser de vraies ellipses ; le corriger par l'ORDRE ne coûte rien à
   * personne, parce que les deux tests ne se disputent que les formes à 3 ou 4
   * coins NETS.
   *
   * Une ellipse tracée à la main, simplifiée à 4,5 % de sa diagonale, rend ~8
   * sommets (la flèche d'une corde d'angle θ vaut r·θ²/8, donc θ ≈ 49°) : elle ne
   * peut pas être prise pour un quadrilatère. Le banc le vérifie par son
   * empreinte, inchangée au bit.
   */
  const diagP = Math.hypot(maxX - minX, maxY - minY)
  const dBoucle = Math.hypot(last[0]! - first[0]!, last[1]! - first[1]!)
  // Tolérance PROPORTIONNELLE : un grand geste a le droit de trembler plus, et
  // un petit geste ne doit pas voir ses coins avalés. La simplification est la
  // seule dépense non triviale du classifieur : elle ne tourne qu'UNE fois par
  // appel, le polygone fermé qui échoue la laissant aux tests d'arc et de
  // polyligne (mêmes points, même tolérance).
  const tol = Math.max(6, diagP * 0.045)
  let idx: number[] | null = null
  if (diagP >= 40 && dBoucle < Math.max(18, diagP * 0.16)) {
    idx = simplifier(points, tol)
    // Le dernier sommet DOUBLE le premier (le geste s'est refermé) : on compte
    // les coins, pas les passages.
    /**
     * LA BORNE MONTE DE 5 À 15 SOMMETS RETENUS (14 coins), ET CE QUE LA MAIN VOIT
     * CHANGE — dans les deux sens, et il faut le dire dans les deux sens.
     *
     * CE QUI CHANGE, et c'est l'objet même de la tranche : un tracé fermé qui
     * rendait un `quad` TEL QUE TRACÉ ressort REDESSINÉ dès que ses quatre
     * angles tiennent à moins de `ECART_ANGLE_DROIT_DEG` de l'angle droit — un
     * rectangle parfait, ou un carré si ses côtés sont à moins de `ECART_CARRE`
     * l'un de l'autre. C'est ce que QuickShape fait depuis l'étape 4 pour la
     * ligne et l'ellipse : il ne lisse pas, il REMPLACE. Le ressenti de cette
     * correction sous la pointe appartient au gate de Reda, pas à ce banc.
     *
     * CE QUI NE CHANGE PAS : un quadrilatère franchement oblique reste le `quad`
     * qu'il était, aux mêmes coins et au même compte de points ; un triangle
     * reste un triangle ; et au-delà de cinq sommets, `regulariser` rend `null`
     * dès que ce n'est ni un polygone régulier ni une étoile AUX CÔTÉS DROITS —
     * le classifieur retombe alors sur l'ellipse, l'arc puis la polyligne, comme
     * avant ce diff et aux mêmes seuils. Les cas « vrai losange » et « cercle »
     * de `banc:api` mesurent ces deux non-régressions, et ils étaient déjà verts
     * sur l'arbre nu.
     */
    if (idx.length >= 4 && idx.length <= SOMMETS_MAX_FERME + 1) {
      const reg = regulariser(points, idx, press)
      if (reg !== null) return reg
    }
  }

  // erreur moyenne à l'ellipse + couverture angulaire
  let err = 0
  let angPrev = Math.atan2((first[1]! - ey) / ry, (first[0]! - ex) / rx)
  let coverage = 0
  for (const p of points) {
    const nx = (p[0]! - ex) / rx
    const ny = (p[1]! - ey) / ry
    err += Math.abs(Math.hypot(nx, ny) - 1)
    const a = Math.atan2(ny, nx)
    let da = a - angPrev
    while (da > Math.PI) da -= Math.PI * 2
    while (da < -Math.PI) da += Math.PI * 2
    coverage += da
    angPrev = a
  }
  err /= n
  if (err < 0.18 && Math.abs(coverage) > Math.PI * 1.5) {
    const a0 = Math.atan2((first[1]! - ey) / ry, (first[0]! - ex) / rx)
    const dir = Math.sign(coverage) || 1
    return {
      kind: 'ellipse',
      points: ellipsePoints(ex, ey, rx, ry, a0, dir, press),
      ex,
      ey,
      rx,
      ry,
      a0,
      dir,
      press,
    }
  }

  /**
   * ─────────────────── LES QUATRE FORMES DE LA 8.6 ───────────────────────────
   *
   * Elles arrivent APRÈS la ligne et l'ellipse, et jamais avant : tout ce que
   * ces deux-là attrapaient, elles l'attrapent encore, aux mêmes seuils et dans
   * le même ordre. La non-régression n'est donc pas une intention, c'est la
   * structure du fichier — et le banc le prouve au bit sur un tracé témoin.
   */
  // La simplification sert maintenant à l'ARC et à la POLYLIGNE — le cas fermé
  // est parti devant, et lui a laissé son résultat s'il l'a calculé.
  const diag = diagP
  if (idx === null) idx = simplifier(points, tol)
  const sommets = idx.map((i) => [points[i]![0]!, points[i]![1]!, press])
  const ferme = dBoucle < Math.max(18, diag * 0.16)

  // ARC : un morceau de cercle. L'ellipse a déjà pris tout ce qui se referme
  // (couverture > 1,5 π) ; il reste les portions. Cercle par trois points, puis
  // vérification sur TOUS les points — un cercle qui ne passe que par trois
  // points n'est pas un arc, c'est une coïncidence.
  if (!ferme && sommets.length >= 3) {
    const mid = points[Math.floor(n / 2)]!
    const c = cercleTroisPoints(first, mid, last)
    if (c !== null && c.r > 20 && c.r < 20000) {
      let err = 0
      for (const p of points) err += Math.abs(Math.hypot(p[0]! - c.cx, p[1]! - c.cy) - c.r)
      err /= n * c.r
      if (err < 0.06) {
        const a0 = Math.atan2(first[1]! - c.cy, first[0]! - c.cx)
        let a1 = Math.atan2(last[1]! - c.cy, last[0]! - c.cx)
        const aMid = Math.atan2(mid[1]! - c.cy, mid[0]! - c.cx)
        // Le sens et le tour se lisent sur le point du MILIEU : sans lui, un arc
        // de 300° et son complémentaire de 60° ont les mêmes extrémités.
        const norm = (a: number): number => ((a - a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)
        if (norm(aMid) > norm(a1)) a1 = a0 + norm(a1) - 2 * Math.PI
        else a1 = a0 + norm(a1)
        const balayage = Math.abs(a1 - a0)
        if (balayage > 0.35 * Math.PI && balayage < 1.6 * Math.PI) {
          return {
            kind: 'arc',
            points: arcPoints(c.cx, c.cy, c.r, a0, a1, press),
            cx: c.cx,
            cy: c.cy,
            r: c.r,
            a0,
            a1,
            press,
          }
        }
      }
    }
  }

  // POLYLIGNE : deux segments ou plus, ouverte. En dernier, parce que c'est la
  // forme la moins spécifique — tout tracé anguleux lui ressemble, et on ne veut
  // pas qu'elle vole un triangle ou un arc.
  if (!ferme && sommets.length >= 3 && sommets.length <= 8) {
    return {
      kind: 'poly',
      forme: 'polyline',
      points: polyPoints(sommets, false, press),
      sommets,
      ferme: false,
      press,
    }
  }
  return null
}
