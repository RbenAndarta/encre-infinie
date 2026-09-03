import { POINTS_MAX_BEZIER, TOL_PRIMITIVE, bezierPoints, bezierQuadPoints, linePoints } from '../primitives'
import { erreur } from './schema'
import { PROFILS_NOMMES } from './valider'

/**
 * LE PARSEUR DE CHEMINS SVG.
 *
 * C'est la brique qui décide de la v2 : un modèle de langage écrit
 * `M 100 100 C 300 20 700 180 900 100` naturellement, en cinq à dix fois moins
 * de jetons qu'une liste de points, et avec des COURBES au lieu d'une
 * polyligne. Tout ce qui suit sert à transformer cette chaîne en points de
 * trait ordinaires — rien de neuf ne descend dans le moteur.
 *
 * CE FICHIER NE FAIT QUE TROIS CHOSES :
 *
 *  1. **Lire la grammaire** — les dix commandes, absolues et relatives, la
 *     répétition implicite, les drapeaux d'arc collés, les erreurs avec leur
 *     position dans la chaîne.
 *  2. **Traduire** — `H`/`V` en segments, `S`/`T` en réfléchissant le point de
 *     contrôle précédent, `A` en une suite de cubiques (conversion endpoint →
 *     centre du SVG 1.1, annexe F.6.5).
 *  3. **Appeler `src/primitives.ts`** pour l'échantillonnage, et rien d'autre.
 *
 * ⚠️ **AUCUN APLATISSEMENT N'EST ÉCRIT ICI.** `src/primitives.ts` est le
 * générateur commun du projet, et la raison d'être de l'ordre de ce plan est
 * que ce parseur n'en devienne pas le quatrième (leçon n°66). Les seuls
 * producteurs de points sont `linePoints`, `bezierPoints` et
 * `bezierQuadPoints` ; si ce fichier finit par contenir une fonction qui
 * subdivise quoi que ce soit, la tranche est à refaire.
 *
 * La PRESSION est appliquée APRÈS coup, en abscisse curviligne : c'est le seul
 * paramétrage qui donne le même profil quel que soit le nombre de points
 * retenus par l'adaptatif. Un profil indexé sur l'indice de point changerait
 * de forme avec la finesse de la courbe.
 */

export type ProfilPression = number | string | ReadonlyArray<readonly [number, number]>

export interface CheminEchantillonne {
  /** Triplets `x, y, p` en unités de CADRE. */
  points: number[][]
  longueur: number
  ferme: boolean
}

/**
 * LE PLAFOND DE POINTS D'UN CHEMIN EST CELUI DE `src/primitives.ts`, LU ET NON
 * RÉÉCRIT.
 *
 * Il portait ici sa propre constante `MAX_POINTS = 4096` — deux écritures du
 * même plafond, donc deux endroits où le relever, donc un jour un seul des deux
 * relevé (leçon n°66). `POINTS_MAX_BEZIER` est la source : c'est elle qui borne
 * la sortie de la récursion, et c'est elle qui doit borner le chemin.
 */
const MIN_POINTS = 2

/**
 * COMBIEN DE SOUS-CHEMINS UN SEUL `d` PEUT PORTER — et c'est le contrat de la
 * file qui le fixe, pas l'esthétique.
 *
 * Depuis qu'un sous-chemin est un TRAIT, un `d` ne produit plus un `addStroke`
 * mais autant qu'il a de morceaux, et tous dans le MÊME pas : le grain de
 * reprise est le chemin de l'entrée, il ne se coupe pas plus fin. Sans borne,
 * le seul plafond restant est celui des points — trois points par sous-chemin,
 * donc environ 1 365 traits, chacun avec sa tessellation, dans un pas
 * indivisible. C'est exactement la commande « qui peut coûter plus que le
 * budget sans pouvoir être découpée » que `file.ts` interdit.
 *
 * Soixante-quatre est la même borne que celle des `chemins` d'un appel : un pas
 * pose donc au plus soixante-quatre traits, quel que soit le chemin par lequel
 * on le demande.
 */
export const SOUS_CHEMINS_MAX = 64

/* ───────────────────────────── lecture ───────────────────────────── */

class Scanner {
  i = 0
  constructor(readonly d: string) {}

  sauterSeparateurs(): void {
    while (this.i < this.d.length) {
      const c = this.d.charCodeAt(this.i)
      // espace, tab, CR, LF, virgule
      if (c === 32 || c === 9 || c === 13 || c === 10 || c === 44) this.i++
      else break
    }
  }

  finiG(): boolean {
    this.sauterSeparateurs()
    return this.i >= this.d.length
  }

  /** La prochaine lettre de commande, ou `null` si le caractère n'en est pas une. */
  lettre(): string | null {
    this.sauterSeparateurs()
    if (this.i >= this.d.length) return null
    const c = this.d[this.i]!
    return /[MmLlHhVvCcSsQqTtAaZz]/.test(c) ? (this.i++, c) : null
  }

  nombre(quoi: string): number {
    this.sauterSeparateurs()
    const debut = this.i
    if (this.d[this.i] === '+' || this.d[this.i] === '-') this.i++
    let chiffres = 0
    while (this.i < this.d.length && this.d[this.i]! >= '0' && this.d[this.i]! <= '9') { this.i++; chiffres++ }
    if (this.d[this.i] === '.') {
      this.i++
      while (this.i < this.d.length && this.d[this.i]! >= '0' && this.d[this.i]! <= '9') { this.i++; chiffres++ }
    }
    if (chiffres === 0) {
      throw erreur('entree-invalide',
        `d : un nombre est attendu pour ${quoi}, position ${debut} — lu « ${this.d.slice(debut, debut + 12)} »`)
    }
    if (this.d[this.i] === 'e' || this.d[this.i] === 'E') {
      const sauvegarde = this.i
      this.i++
      if (this.d[this.i] === '+' || this.d[this.i] === '-') this.i++
      let expChiffres = 0
      while (this.i < this.d.length && this.d[this.i]! >= '0' && this.d[this.i]! <= '9') { this.i++; expChiffres++ }
      if (expChiffres === 0) this.i = sauvegarde
    }
    const v = Number(this.d.slice(debut, this.i))
    if (!Number.isFinite(v)) {
      throw erreur('entree-invalide', `d : nombre non fini pour ${quoi}, position ${debut}`)
    }
    return v
  }

  /**
   * UN DRAPEAU D'ARC — et il a sa propre lecture, parce que la grammaire SVG
   * autorise `a1 1 0 1150 50` : les deux drapeaux peuvent être collés au
   * nombre suivant. Les lire par `nombre()` avalerait « 1150 » comme premier
   * drapeau et le chemin partirait ailleurs, en silence.
   */
  drapeau(quoi: string): 0 | 1 {
    this.sauterSeparateurs()
    const c = this.d[this.i]
    if (c === '0' || c === '1') { this.i++; return c === '1' ? 1 : 0 }
    throw erreur('entree-invalide', `d : ${quoi} doit valoir 0 ou 1, position ${this.i} — lu « ${String(c)} »`)
  }

  /** Un nombre suit-il ? (répétition implicite d'une commande) */
  suiteDeNombres(): boolean {
    this.sauterSeparateurs()
    if (this.i >= this.d.length) return false
    const c = this.d[this.i]!
    return (c >= '0' && c <= '9') || c === '+' || c === '-' || c === '.'
  }
}

/* ───────────────────────── accumulation ───────────────────────── */

interface Etat {
  /** Points du sous-chemin EN COURS. */
  pts: number[][]
  /**
   * LES SOUS-CHEMINS DÉJÀ CLOS. Un `d` en contient autant que de `M`, et
   * chacun devient un TRAIT séparé — voir `echantillonnerChemin`.
   */
  sous: CheminEchantillonne[]
  /**
   * POINTS ÉMIS PAR TOUT LE `d`, sous-chemins clos compris. C'est LUI que le
   * plafond borne, et non le sous-chemin courant : le coût d'une commande est
   * celui de la chaîne entière, sans quoi `M … M … M …` répété ferait repartir
   * la garde à zéro à chaque fois et rendrait le plafond inopérant.
   */
  total: number
  /** Le sous-chemin en cours a-t-il été fermé par un `Z` ? */
  ferme: boolean
  /**
   * UN `Z` VIENT D'ÊTRE LU. La règle SVG 1.1 : « si un closepath est suivi
   * immédiatement d'une autre commande, le sous-chemin suivant démarre au
   * point initial du sous-chemin courant ». Le drapeau porte cette attente
   * jusqu'à la commande qui la consomme, et il retombe avec elle.
   */
  apresZ: boolean
  x: number
  y: number
  /** Départ du sous-chemin courant — la cible de `Z`. */
  sx: number
  sy: number
  /** Dernier point de contrôle réfléchi (`S` et `T`), ou `null`. */
  cx: number | null
  cy: number | null
  /**
   * LE TYPE DU CONTRÔLE MÉMORISÉ, et il ne se déduit pas de sa présence.
   *
   * SVG 1.1 : le point réfléchi d'un `S` n'existe QUE si la commande précédente
   * était un `C` ou un `S` ; celui d'un `T`, que si c'était un `Q` ou un `T`.
   * Sinon le premier contrôle est le point COURANT. Garder le contrôle sans son
   * type faisait qu'un `Q … S` réfléchissait le contrôle de la quadratique dans
   * une cubique : une courbe qui part ailleurs, silencieusement.
   */
  ctrlType: 'C' | 'Q' | null
  /** Tolérance d'aplatissement passée à `bezierPoints`, en unités de CADRE. */
  tol: number
  /**
   * PAS D'ÉCHANTILLONNAGE D'UN SEGMENT DROIT, en unités de CADRE (= px de
   * dessin). Un point tous les demi-diamètres de brosse : assez dense pour que
   * la tessellation ne voie aucun angle, assez lâche pour qu'une polyligne de
   * trois cents sommets tienne dans le plafond du chemin.
   */
  pas: number
}

/**
 * COMBIEN D'INTERVALLES POUR CE SEGMENT — la seule décision de densité que ce
 * fichier prend, et elle est PARAMÉTRIQUE, jamais constante.
 *
 * `linePoints` rendait seize intervalles quelle que soit la longueur. Sur une
 * polyligne de trois cents sommets courts — ce qu'un modèle écrit naturellement
 * — cela consommait 4 800 points, c'est-à-dire le plafond du chemin entier,
 * pour une figure que six cents points décrivent. Le refus `budget` tombait
 * alors sur une entrée parfaitement raisonnable : un mur d'usage, pas une
 * borne de qualité (leçon n°48).
 *
 * ⚠️ **LE PLAFOND EST ICI, PAS SEULEMENT DANS `pousser`, ET C'EST TOUT L'OBJET
 * DE CE BLOC.** `linePoints` ALLOUE ses `n + 1` points avant de rendre la main :
 * la garde de `pousser` ne peut refuser qu'APRÈS, sur un tableau déjà construit.
 * Or aucun schéma ne borne les COORDONNÉES d'un `d` — c'est juste, ce sont des
 * coordonnées — donc `M 0 0 L 1000000000 0`, vingt caractères, demandait
 * 333 millions de points. Mesuré sur l'arbre d'avant ce correctif :
 * `L 10^6` → 15,8 ms (une frame perdue), `L 10^7` → **286 ms**, `L 10^9` → tas
 * saturé et onglet mort, le tout DANS le pas drainé. Un refus doit coûter moins
 * cher que ce qu'il refuse.
 *
 * Le reste de capacité (`plafond − déjà posés + 1`) est exactement ce qu'il
 * faut pour que `verser` pousse UN point de trop et que `pousser` lève
 * `budget` : le refus arrive, et il arrive borné.
 *
 * ⚠️ JAMAIS MOINS D'UN INTERVALLE : un segment plus court que le pas garde ses
 * deux extrémités, et `pousser` jette le doublon si elles se confondent. Un
 * `n` nul ferait diviser par zéro dans `linePoints` et rendrait des `NaN`.
 */
function intervallesDuSegment(e: Etat, x0: number, y0: number, x1: number, y1: number): number {
  const reste = POINTS_MAX_BEZIER - e.total + 1
  return Math.max(1, Math.min(reste, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / e.pas)))
}

/** Le refus de budget, écrit UNE fois : les deux plafonds le rendent. */
function tropDePoints(): never {
  throw erreur('budget',
    `d : ce chemin dépasse ${POINTS_MAX_BEZIER} points d’échantillonnage — découpe-le en plusieurs chemins`)
}

function pousser(e: Etat, x: number, y: number): void {
  const n = e.pts.length
  if (n > 0) {
    const p = e.pts[n - 1]!
    // Deux points confondus n'apportent rien à la tessellation et faussent la
    // longueur parcourue : on ne les garde pas. La comparaison porte sur le
    // sous-chemin COURANT : deux sous-chemins peuvent partir du même point, et
    // ce sont deux traits.
    if (Math.abs(p[0]! - x) < 1e-9 && Math.abs(p[1]! - y) < 1e-9) return
  }
  if (e.total >= POINTS_MAX_BEZIER) tropDePoints()
  e.pts.push([x, y, 0.5])
  e.total++
}

/**
 * CLORE LE SOUS-CHEMIN EN COURS, et n'en garder que ce qui fait un trait.
 *
 * Un sous-chemin d'un seul point — `M` immédiatement suivi d'un autre `M`, ou
 * d'un `Z` — n'est PAS une erreur : c'est une écriture courante, et un `d`
 * n'est pas invalide parce qu'il contient un déplacement sans tracé. Il est
 * simplement ignoré. Le refus, lui, porte sur le `d` entier qui ne produirait
 * aucun trait, et il est levé par `echantillonnerChemin`.
 */
function clore(e: Etat, pression: ProfilPression): void {
  if (e.pts.length >= MIN_POINTS) {
    if (e.sous.length >= SOUS_CHEMINS_MAX) {
      throw erreur('budget',
        `d : ce chemin compte au moins ${e.sous.length + 1} sous-chemins, ${SOUS_CHEMINS_MAX} au plus — découpe-le en plusieurs chemins`)
    }
    // LA PRESSION EST APPLIQUÉE PAR SOUS-CHEMIN, sur SA propre abscisse
    // curviligne : `fin>plein>fin` doit s'appuyer au milieu de CHAQUE morceau,
    // pas au milieu d'une longueur cumulée que personne ne trace d'un geste.
    const longueur = appliquerPression(e.pts, pression)
    e.sous.push({ points: e.pts, longueur, ferme: e.ferme })
  } else {
    /**
     * LE SOUS-CHEMIN JETÉ REND SA PLACE AU PLAFOND, et c'est un choix.
     *
     * Le plafond borne le COÛT, et un point isolé n'en a presque aucun : une
     * poussée, jamais de tessellation. Le garder compté ferait qu'un `d` plein
     * de déplacements — une figure en beaucoup de morceaux, ce que le
     * multi-sous-chemins existe justement pour servir — verrait son budget
     * d'encre grignoté par des points que personne ne dessine. La borne reste
     * un plafond dur sur ce qui est ÉMIS, et `d` est lui-même borné à 20 000
     * caractères, donc le nombre de déplacements l'est aussi.
     */
    e.total -= e.pts.length
  }
  e.pts = []
  e.ferme = false
}

/**
 * OUVRIR UN SOUS-CHEMIN à `(x, y)`. Le précédent est clos d'abord — c'est le
 * geste qui fait qu'un `M` en milieu de `d` COUPE le trait au lieu de le
 * prolonger par une liaison que personne n'a écrite.
 */
function ouvrir(e: Etat, pression: ProfilPression, x: number, y: number): void {
  clore(e, pression)
  e.x = x; e.y = y; e.sx = x; e.sy = y
  e.cx = null; e.cy = null; e.ctrlType = null
  e.apresZ = false
  pousser(e, x, y)
}

/**
 * VERSER un morceau produit par `src/primitives.ts`, PREMIER POINT EXCLU.
 *
 * Les générateurs incluent leur point de départ ; ici il est déjà dans `pts`
 * (c'est la position courante). Le jeter est le geste explicite de l'appelant,
 * comme le doc-comment de `bezierPoints` le prévoit — plutôt qu'un générateur
 * qui l'omettrait et piégerait silencieusement le premier segment d'un chemin.
 */
function verser(e: Etat, morceau: number[][]): void {
  for (let i = 1; i < morceau.length; i++) pousser(e, morceau[i]![0]!, morceau[i]![1]!)
}

/**
 * VERSER UNE COURBE — et REFUSER si elle est sortie TRONQUÉE.
 *
 * `bezierPoints` cesse d'émettre à `POINTS_MAX_BEZIER` puis ajoute son point
 * d'arrivée : une courbe tronquée compte donc **exactement**
 * `POINTS_MAX_BEZIER + 1` points, et remplace la fin de son parcours par UN
 * segment droit. C'est le seul signal que le générateur donne, et il est muet
 * si personne ne le lit — une géométrie fausse posée avec l'aplomb d'un calcul
 * juste (leçon n°48). Le test est `=== plafond + 1` et surtout pas
 * `≥ plafond`, qui déclarerait tronquée une récursion qui s'est terminée
 * d'elle-même sur sa 4 096ᵉ feuille.
 */
function verserCourbe(e: Etat, morceau: number[][]): void {
  if (morceau.length === POINTS_MAX_BEZIER + 1) tropDePoints()
  verser(e, morceau)
}

/**
 * `A` → CUBIQUES. Conversion endpoint → centre du SVG 1.1 (annexe F.6.5),
 * puis découpe en arcs de 90° au plus, chacun exprimé par une cubique de
 * facteur `k = 4/3 · tan(θ/4)`.
 *
 * ⚠️ CE BLOC NE SUBDIVISE RIEN : il produit des points de CONTRÔLE, et c'est
 * `bezierPoints` qui les aplatit. La frontière est là, et elle est la raison
 * d'être des tranches P1 à P3.
 */
function arc(
  e: Etat, x0: number, y0: number,
  rxIn: number, ryIn: number, rotDeg: number, grand: 0 | 1, balayage: 0 | 1,
  x1: number, y1: number,
): void {
  /**
   * DEUX DÉGÉNÉRESCENCES, DANS L'ORDRE DE LA SPEC (SVG 1.1, annexe F.6.2).
   *
   * 1. Extrémités CONFONDUES ⇒ le segment d'arc est omis en entier. La règle
   *    était déjà tenue, mais par PROPAGATION DE `NaN` : `den` valait 0, le
   *    facteur devenait `NaN`, `morceaux` aussi, et la boucle ne tournait pas.
   *    Une propriété qui ne tient que parce qu'une division par zéro se
   *    propage jusqu'au bon endroit n'est pas une propriété — c'est un
   *    accident qu'un refactor défait sans bruit. Elle est écrite.
   * 2. Rayon nul ⇒ segment droit.
   */
  if (x0 === x1 && y0 === y1) return
  if (rxIn === 0 || ryIn === 0) {
    verser(e, linePoints(x0, y0, x1, y1, 0.5, intervallesDuSegment(e, x0, y0, x1, y1)))
    return
  }
  let rx = Math.abs(rxIn)
  let ry = Math.abs(ryIn)
  const phi = (rotDeg * Math.PI) / 180
  const co = Math.cos(phi)
  const si = Math.sin(phi)
  const dx2 = (x0 - x1) / 2
  const dy2 = (y0 - y1) / 2
  const x1p = co * dx2 + si * dy2
  const y1p = -si * dx2 + co * dy2
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if (lambda > 1) {
    const s = Math.sqrt(lambda)
    rx *= s
    ry *= s
  }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p
  const facteur = (grand === balayage ? -1 : 1) * Math.sqrt(Math.max(0, num / den))
  const cxp = (facteur * rx * y1p) / ry
  const cyp = (-facteur * ry * x1p) / rx
  const cx = co * cxp - si * cyp + (x0 + x1) / 2
  const cy = si * cxp + co * cyp + (y0 + y1) / 2
  const angle = (ux: number, uy: number, vx: number, vy: number): number => {
    const a = Math.atan2(uy, ux)
    const b = Math.atan2(vy, vx)
    let d = b - a
    while (d > Math.PI) d -= 2 * Math.PI
    while (d < -Math.PI) d += 2 * Math.PI
    return d
  }
  const theta0 = Math.atan2((y1p - cyp) / ry, (x1p - cxp) / rx)
  let dTheta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
  if (balayage === 0 && dTheta > 0) dTheta -= 2 * Math.PI
  if (balayage === 1 && dTheta < 0) dTheta += 2 * Math.PI
  const morceaux = Math.max(1, Math.ceil(Math.abs(dTheta) / (Math.PI / 2)))
  const pas = dTheta / morceaux
  const k = (4 / 3) * Math.tan(pas / 4)
  let ax = x0
  let ay = y0
  for (let m = 0; m < morceaux; m++) {
    const t0 = theta0 + m * pas
    const t1 = t0 + pas
    const pt = (t: number): [number, number] => {
      const px = rx * Math.cos(t)
      const py = ry * Math.sin(t)
      return [co * px - si * py + cx, si * px + co * py + cy]
    }
    const tg = (t: number): [number, number] => {
      const px = -rx * Math.sin(t)
      const py = ry * Math.cos(t)
      return [co * px - si * py, si * px + co * py]
    }
    const [bx, by] = pt(t1)
    const [d0x, d0y] = tg(t0)
    const [d1x, d1y] = tg(t1)
    verserCourbe(e, bezierPoints(ax, ay, ax + k * d0x, ay + k * d0y, bx - k * d1x, by - k * d1y, bx, by, 0.5, e.tol))
    ax = bx
    ay = by
  }
}

/* ───────────────────────────── la porte ──────────────────────────── */

/**
 * UN `d` REND AUTANT DE TRAITS QUE DE SOUS-CHEMINS, et c'est un correctif de
 * revue, pas un confort.
 *
 * Tout empiler dans un seul tableau faisait qu'un `M` en milieu de chaîne ne
 * COUPAIT rien : `M 0 0 L 100 0 M 0 100 L 100 100` posait un unique trait, donc
 * une DIAGONALE de liaison entre (100, 0) et (0, 100) — de l'encre qui n'est
 * dans aucun sous-chemin, fausse et muette. Or c'est l'écriture la plus
 * naturelle d'une figure en morceaux : un i pointé, un signe égal, une lettre
 * en deux traits.
 *
 * Chaque sous-chemin porte donc son `ferme`, sa longueur, et sa pression
 * appliquée sur SA propre abscisse curviligne — `fin>plein>fin` s'appuie au
 * milieu de chaque morceau, pas au milieu d'une longueur cumulée que personne
 * ne trace d'un geste. Le PLAFOND de points, lui, reste celui du `d` entier.
 */
export function echantillonnerChemin(
  d: string,
  o: { taille: number; pression: ProfilPression },
): CheminEchantillonne[] {
  const s = new Scanner(d)
  /**
   * LA TOLÉRANCE EST PROPORTIONNELLE À LA TAILLE DE BROSSE, et le plancher est
   * celui de `src/primitives.ts`. Sous-échantillonner une courbe fine se voit ;
   * sur-échantillonner une brosse large coûte des points pour rien. C'est le
   * seul réglage que ce fichier apporte à l'aplatissement — il ne l'implémente
   * pas, il le PARAMÈTRE, et dans les unités de CADRE, qui sont aussi celles
   * de `taille` (une unité de cadre = un px de dessin).
   */
  const e: Etat = {
    pts: [], sous: [], total: 0, ferme: false, apresZ: false,
    x: 0, y: 0, sx: 0, sy: 0, cx: null, cy: null, ctrlType: null,
    tol: Math.max(TOL_PRIMITIVE, o.taille * 0.01),
    // Un point tous les demi-diamètres de brosse, jamais plus fin qu'une unité
    // de cadre : sous cette taille, la tessellation ne voit plus la différence.
    pas: Math.max(1, o.taille / 2),
  }
  let commande: string | null = null
  let premiere = true

  while (!s.finiG()) {
    /**
     * LA POSITION AVANT LE TOUR — le filet contre une boucle qui ne consomme
     * rien. Une commande sans argument (`Z`) suivie d'un nombre entrait en
     * répétition implicite, ne lisait rien, et repartait : la page se figeait
     * sur une chaîne pourtant courte. Un refus nommé vaut mieux qu'un
     * navigateur bloqué, et le filet couvre aussi les grammaires qu'on
     * ajouterait plus tard.
     */
    const iAvant = s.i
    const l = s.lettre()
    if (l !== null) commande = l
    else if (commande === null) {
      throw erreur('entree-invalide', `d : un chemin doit commencer par une commande, position ${s.i}`)
    } else if (commande === 'Z' || commande === 'z') {
      throw erreur('entree-invalide', `d : Z ne prend aucun argument, position ${s.i} — lu « ${d.slice(s.i, s.i + 12)} »`)
    } else if (!s.suiteDeNombres()) {
      throw erreur('entree-invalide', `d : caractère inattendu « ${d[s.i]} », position ${s.i}`)
    }
    if (premiere && commande !== 'M' && commande !== 'm') {
      throw erreur('entree-invalide', 'd : un chemin doit commencer par M ou m, position 0')
    }
    premiere = false
    /**
     * `cmd` FIGE la commande du tour. `commande`, lui, peut changer PENDANT le
     * tour (un `M` bascule la répétition implicite en `L`) : lire les deux
     * depuis la même variable ferait dépendre le sens de `rel` du moment de sa
     * lecture.
     */
    const cmd: string = commande
    /**
     * LA RÈGLE DU `Z` SUIVI D'AUTRE CHOSE (SVG 1.1) : le sous-chemin suivant
     * repart du point INITIAL de celui qui vient d'être fermé. `M` a sa propre
     * ouverture ; toute autre commande passe par ici. Sans ce bloc, un
     * `M … Z L …` prolongeait le sous-chemin FERMÉ avec un segment de plus —
     * la même encre fantôme que le `M` en milieu de chaîne.
     */
    if (e.apresZ && cmd.toUpperCase() !== 'M') {
      const rx = e.sx
      const ry = e.sy
      ouvrir(e, o.pression, rx, ry)
    }
    const rel: boolean = cmd === cmd.toLowerCase()
    const bx = rel ? e.x : 0
    const by = rel ? e.y : 0
    switch (cmd.toUpperCase()) {
      case 'M': {
        const x = s.nombre('M.x') + bx
        const y = s.nombre('M.y') + by
        // UN `M` COUPE : le sous-chemin en cours est clos, un nouveau s'ouvre.
        ouvrir(e, o.pression, x, y)
        // Répétition implicite d'un `M` : les paires suivantes sont des `L`.
        commande = rel ? 'l' : 'L'
        break
      }
      case 'L': {
        const x = s.nombre('L.x') + bx
        const y = s.nombre('L.y') + by
        verser(e, linePoints(e.x, e.y, x, y, 0.5, intervallesDuSegment(e, e.x, e.y, x, y)))
        e.x = x; e.y = y; e.cx = null; e.cy = null; e.ctrlType = null
        break
      }
      case 'H': {
        const x = s.nombre('H.x') + bx
        verser(e, linePoints(e.x, e.y, x, e.y, 0.5, intervallesDuSegment(e, e.x, e.y, x, e.y)))
        e.x = x; e.cx = null; e.cy = null; e.ctrlType = null
        break
      }
      case 'V': {
        const y = s.nombre('V.y') + by
        verser(e, linePoints(e.x, e.y, e.x, y, 0.5, intervallesDuSegment(e, e.x, e.y, e.x, y)))
        e.y = y; e.cx = null; e.cy = null; e.ctrlType = null
        break
      }
      case 'C': {
        const c1x = s.nombre('C.x1') + bx, c1y = s.nombre('C.y1') + by
        const c2x = s.nombre('C.x2') + bx, c2y = s.nombre('C.y2') + by
        const x = s.nombre('C.x') + bx, y = s.nombre('C.y') + by
        verserCourbe(e, bezierPoints(e.x, e.y, c1x, c1y, c2x, c2y, x, y, 0.5, e.tol))
        e.cx = c2x; e.cy = c2y; e.ctrlType = 'C'; e.x = x; e.y = y
        break
      }
      case 'S': {
        const c2x = s.nombre('S.x2') + bx, c2y = s.nombre('S.y2') + by
        const x = s.nombre('S.x') + bx, y = s.nombre('S.y') + by
        /**
         * LE RÉFLÉCHI N'EXISTE QUE DERRIÈRE UNE CUBIQUE (SVG 1.1) — `C` ou `S`,
         * et rien d'autre. Derrière un `Q`, un `A`, un `L` ou un `M`, le premier
         * contrôle est le point COURANT. Tester la seule PRÉSENCE du contrôle
         * faisait qu'un `Q … S` réfléchissait le contrôle d'une quadratique dans
         * une cubique : la courbe partait ailleurs, sans rien dire.
         */
        const miroir = e.ctrlType === 'C' && e.cx !== null && e.cy !== null
        const c1x = miroir ? 2 * e.x - e.cx! : e.x
        const c1y = miroir ? 2 * e.y - e.cy! : e.y
        verserCourbe(e, bezierPoints(e.x, e.y, c1x, c1y, c2x, c2y, x, y, 0.5, e.tol))
        e.cx = c2x; e.cy = c2y; e.ctrlType = 'C'; e.x = x; e.y = y
        break
      }
      case 'Q': {
        const qx = s.nombre('Q.x1') + bx, qy = s.nombre('Q.y1') + by
        const x = s.nombre('Q.x') + bx, y = s.nombre('Q.y') + by
        verserCourbe(e, bezierQuadPoints(e.x, e.y, qx, qy, x, y, 0.5, e.tol))
        e.cx = qx; e.cy = qy; e.ctrlType = 'Q'; e.x = x; e.y = y
        break
      }
      case 'T': {
        const x = s.nombre('T.x') + bx, y = s.nombre('T.y') + by
        // Le pendant du `S` : le réfléchi n'existe que derrière `Q` ou `T`.
        const miroir = e.ctrlType === 'Q' && e.cx !== null && e.cy !== null
        const qx = miroir ? 2 * e.x - e.cx! : e.x
        const qy = miroir ? 2 * e.y - e.cy! : e.y
        verserCourbe(e, bezierQuadPoints(e.x, e.y, qx, qy, x, y, 0.5, e.tol))
        e.cx = qx; e.cy = qy; e.ctrlType = 'Q'; e.x = x; e.y = y
        break
      }
      case 'A': {
        const rx = s.nombre('A.rx'), ry = s.nombre('A.ry')
        const rot = s.nombre('A.rotation')
        const grand = s.drapeau('A.grand-arc'), balayage = s.drapeau('A.balayage')
        const x = s.nombre('A.x') + bx, y = s.nombre('A.y') + by
        arc(e, e.x, e.y, rx, ry, rot, grand, balayage, x, y)
        e.cx = null; e.cy = null; e.ctrlType = null; e.x = x; e.y = y
        break
      }
      case 'Z': {
        verser(e, linePoints(e.x, e.y, e.sx, e.sy, 0.5, intervallesDuSegment(e, e.x, e.y, e.sx, e.sy)))
        e.x = e.sx; e.y = e.sy; e.cx = null; e.cy = null; e.ctrlType = null
        e.ferme = true
        // SVG 1.1 : ce qui suit un closepath ouvre un sous-chemin NEUF, au
        // point initial de celui qu'on vient de fermer. Le drapeau porte cette
        // attente jusqu'à la commande qui la consomme.
        e.apresZ = true
        break
      }
    }
    if (s.i === iAvant) {
      throw erreur('entree-invalide', `d : la commande « ${cmd} » n’a rien consommé, position ${s.i}`)
    }
  }

  clore(e, o.pression)
  if (e.sous.length === 0) {
    throw erreur('entree-invalide',
      `d : ce chemin ne produit aucun trait — il faut au moins ${MIN_POINTS} points distincts dans un sous-chemin`)
  }
  return e.sous
}

/**
 * LA PRESSION, EN ABSCISSE CURVILIGNE. Rend la longueur totale, qui sert au
 * banc et au rythme `vivant`.
 */
function appliquerPression(pts: number[][], profil: ProfilPression): number {
  const n = pts.length
  const cumul = new Float64Array(n)
  for (let i = 1; i < n; i++) {
    cumul[i] = cumul[i - 1]! + Math.hypot(pts[i]![0]! - pts[i - 1]![0]!, pts[i]![1]! - pts[i - 1]![1]!)
  }
  const total = cumul[n - 1]!
  if (typeof profil === 'number') {
    for (const p of pts) p[2] = profil
    return total
  }
  const table = typeof profil === 'string' ? PROFILS_NOMMES[profil]! : profil
  if (total === 0) {
    for (const p of pts) p[2] = table[0]![1]
    return 0
  }
  /**
   * ⚠️ ON INTERPOLE, ON N'EXTRAPOLE PAS — et la différence se voyait à l'encre.
   *
   * Le schéma `pression` n'exige de la table qu'une croissance STRICTE de `t` :
   * rien ne l'oblige à commencer à 0 ni à finir à 1. Sur `[[0.5, 0], [1, 1]]`,
   * la formule rendait `p = −1` au premier point — une pression négative, qui
   * descend dans le canal de largeur du trait. Hors des bornes de la table, on
   * tient donc la valeur du bout le plus proche, et le résultat est clampé dans
   * [0, 1] quoi qu'il arrive : la pression est une fraction, jamais autre chose.
   */
  const premier = table[0]!
  const dernier = table[table.length - 1]!
  for (let i = 0; i < n; i++) {
    const t = cumul[i]! / total
    let p: number
    if (t <= premier[0]) p = premier[1]
    else if (t >= dernier[0]) p = dernier[1]
    else {
      let k = 0
      while (k < table.length - 1 && table[k + 1]![0] < t) k++
      const a = table[k]!
      const b = table[Math.min(k + 1, table.length - 1)]!
      const dt = b[0] - a[0]
      p = dt <= 0 ? a[1] : a[1] + ((b[1] - a[1]) * (t - a[0])) / dt
    }
    pts[i]![2] = p < 0 ? 0 : p > 1 ? 1 : p
  }
  return total
}
