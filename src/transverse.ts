/**
 * DÉCOUPE TRANSVERSE — T1 : où un polygone coupe la LARGEUR d'un ruban.
 *
 * Constat de Reda au gate manuel du 2026-08-02 : son lasso traversait un trait
 * épais EN DIAGONALE et la coupe sortait PERPENDICULAIRE. Cause : tout le
 * découpage du moteur classe les points de la ligne MÉDIANE (`clipBakedByPoly`),
 * donc la largeur n'entre jamais dans le calcul. Il a demandé les deux : que la
 * coupe suive l'angle du lasso, ET pouvoir prendre la moitié d'un trait dans le
 * sens de sa longueur.
 *
 * CE FICHIER NE FABRIQUE AUCUNE GÉOMÉTRIE — il répond à une seule question, et
 * la réponse est une grandeur, pas une forme : *pour chaque point du tracé,
 * quelle PART de sa section transverse est à l'intérieur du polygone ?*
 * Exprimée en fraction du rayon, dans [−1, +1], où −1 est le bord gauche et +1
 * le bord droit. T2 en refera des rubans.
 *
 * POURQUOI PAS UN BOOLÉEN SUR CONTOUR (arbitrage d'architecture,
 * `docs/decoupe-transverse.md`) : un trait n'est JAMAIS un polygone dans ce
 * moteur (leçon n°1, earcut interdit sur tout contour de trait). Son outline
 * n'est même pas simple — un tracé qui se recroise l'auto-intersecte, et même
 * sans croisement l'offset INTÉRIEUR d'un virage plus serré que le rayon de
 * brosse se replie en boucle. Découper un outline demanderait donc d'abord une
 * UNION de centaines de primitives, c'est-à-dire Clipper2. Raisonner en
 * intervalles transverses évite entièrement cette représentation.
 */

/**
 * Section transverse d'UN point : les intervalles de `u ∈ [−1, +1]` qui sont
 * DANS le polygone, aplatis en paires `[a0, b0, a1, b1, …]` triées et
 * disjointes.
 *
 * Un tableau VIDE = ce point n'a aucune part sélectionnée. C'est un cas
 * nominal et fréquent (le tracé entre et sort du lasso), pas une erreur.
 *
 * Plusieurs paires = le polygone coupe la section en plusieurs morceaux — un
 * lasso en U posé en travers d'un trait très épais. T2 en fera des rubans
 * distincts, d'où l'importance de ne pas les fusionner ici.
 */
export type SectionTransverse = number[]

/**
 * Tampon des paramètres de croisement, RÉUTILISÉ d'un segment à l'autre. Il
 * grandit jusqu'au pire segment jamais rencontré et ne rétrécit plus : c'est
 * une allocation par SESSION au lieu d'une par segment de polyligne, sur un
 * chemin qui tourne au relâché du lasso pour chaque trait à cheval (un lasso à
 * main levée fait ~300 sommets, un tracé quelques centaines de points).
 * Aucune ré-entrance : chaque appelant consomme le tampon avant l'appel
 * suivant, et ils sont les seuls lecteurs.
 *
 * ⚠️ **AUCUN PLAFOND, ET C'EST DÉLIBÉRÉ.** J'en avais écrit une copie bornée à
 * 64 dans ce fichier, en croyant tronquer proprement. La garde a mesuré ce que
 * ça produit : le `break` sortait de la boucle des ARÊTES, donc les croisements
 * perdus étaient DISPERSÉS, les sous-intervalles retenus n'étaient plus
 * homogènes et leur milieu mentait. Sur un ruban de rayon 200 avec un lasso en
 * accordéon : largeur vraie 0,9750 → **1,6679 à 200 traversées**, soit **+71 %
 * d'encre prise que Reda n'avait pas entourée**, sans un mot. Un refus muet est
 * contraire à sa règle UX ; ici ce n'était même pas un refus, c'était un faux.
 */
export const segTs: number[] = []

/**
 * QUELLE ARÊTE a fait chaque croisement de `segTs` — l'indice `j` de son PREMIER
 * sommet, c'est-à-dire le segment `poly[j] → poly[(j + 1) % m]`. Tampon parallèle
 * à `segTs`, écrit par la même boucle et déplacé par la même insertion : les deux
 * ne peuvent pas se désynchroniser sans que ce soit visible sur trois lignes.
 *
 * ⚠️ **NON EXPORTÉ, ET C'EST LE POINT.** `main.ts` porte une JUMELLE de
 * `segPolyCrossings` (`clipBakedByLine`, même tampon `segTs`, même epsilon) qui
 * n'écrit PAS celui-ci — un `segJs` visible d'ailleurs serait donc un tampon que
 * la moitié de ses écrivains laisse périmé (leçon n°94). Le rendre privé au
 * fichier rend ce faux impossible : l'unique lecteur est `sectionSegmentAu`,
 * trois lignes après l'appel qui l'a rempli.
 *
 * ⚠️ RÉSERVE, ÉCRITE PARCE QU'ELLE N'EST PAS COUVERTE : la SYNCHRONISATION des
 * deux tampons dans l'insertion triée (le `segJs[k] = segJs[k−1]` qui accompagne
 * le `segTs[k] = segTs[k−1]`) n'est attrapée par AUCUN cas de banc. Le sabotage a
 * été joué — retirer cette ligne — et `banc:plans-coupe` reste vert. Raison
 * structurelle : pour l'exercer il faut qu'une même section soit croisée par deux
 * arêtes NON PARALLÈLES arrivant dans le désordre des `t`, et que ces deux-là
 * bornent l'intervalle qui DISPARAÎT ; trois géométries construites exprès (bande
 * étroite, coin à pentes opposées, sommets inversés) n'y sont pas parvenues. La
 * ligne se relit donc à l'œil, et c'est tout ce qu'on a.
 */
const segJs: number[] = []

/**
 * Paramètres `t ∈ (0,1)` le long du segment AB où il croise un bord du
 * polygone, TRIÉS, écrits dans `segTs` ; renvoie leur nombre. Bord semi-ouvert
 * côté polygone (`u ∈ [0,1)`) pour ne pas compter deux fois un croisement
 * tombant sur un sommet partagé. L'ARÊTE de chaque croisement part en parallèle
 * dans `segJs` — c'est elle qui devient le PLAN DE COUPE (`planFrontiere`).
 *
 * ⚠️ **UNE SEULE DÉFINITION DANS LE DÉPÔT.** Comme `pointInPoly` ci-dessous,
 * et pour la même raison : la coupe longitudinale et la coupe transverse
 * doivent s'accorder au bit sur *où* le polygone croise. Déplacée depuis
 * `main.ts` plutôt que recopiée — j'avais commencé par la recopier, et la copie
 * avait déjà divergé (le plafond ci-dessus). C'est la leçon n°94 prise en
 * flagrant délit : le doublon ne se signale pas quand on l'écrit, il diverge
 * ensuite.
 */
export function segPolyCrossings(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  poly: number[],
): number {
  let n = 0
  const m = poly.length / 2
  for (let i = 0, j = m - 1; i < m; j = i++) {
    const t = croisementArete(ax, ay, bx, by, poly, j, i)
    if (t >= 0) {
      // INSERTION triée plutôt qu'un `sort` : un segment de tracé traverse le
      // bord du lasso 0, 1 ou 2 fois dans l'immense majorité des cas, régime où
      // l'insertion bat un tri générique — et surtout elle n'alloue ni tableau
      // ni closure de comparaison. Le pire cas (un segment qui traverse un
      // lasso très dentelé) reste O(k²) sur k croisements du MÊME segment, une
      // poignée : la structure de coût est dominée par le balayage des arêtes
      // au-dessus, en O(sommets du lasso), qui n'a pas bougé.
      let k = n++
      while (k > 0 && segTs[k - 1]! > t) {
        segTs[k] = segTs[k - 1]!
        segJs[k] = segJs[k - 1]!
        k--
      }
      segTs[k] = t
      segJs[k] = j
    }
  }
  return n
}

/** LE croisement du segment AB par l'arête j→i du polygone — son paramètre `t ∈ (0,1)`
 * le long de AB, −1 sinon. Le test de `segPolyCrossings`, partagé avec
 * `segCroiseBandes` (une seule définition). */
function croisementArete(ax: number, ay: number, bx: number, by: number, poly: number[], j: number, i: number): number {
  const rx = bx - ax
  const ry = by - ay
  const cx = poly[j * 2]!
  const cy = poly[j * 2 + 1]!
  const sx = poly[i * 2]! - cx
  const sy = poly[i * 2 + 1]! - cy
  const denom = rx * sy - ry * sx
  if (denom === 0) return -1 // parallèle
  const t = ((cx - ax) * sy - (cy - ay) * sx) / denom
  const u = ((cx - ax) * ry - (cy - ay) * rx) / denom
  return t > 1e-7 && t < 1 - 1e-7 && u >= 0 && u < 1 ? t : -1
}

/**
 * AB CROISE-T-IL UN BORD DU POLYGONE ? — `segPolyCrossings(…) > 0`, lu par BANDES
 * (`bandesPoly`) : seules les arêtes des tranches que AB couvre en y sont testées (une
 * arête croisée a forcément un point à la hauteur du croisement, donc dans l'une
 * d'elles). Même test d'arête, même réponse ; rien n'est écrit dans `segTs`.
 */
export function segCroiseBandes(ax: number, ay: number, bx: number, by: number, poly: number[], bd: Bandes): boolean {
  const m = poly.length / 2
  const k0 = Math.max(0, Math.min(bd.nb - 1, Math.floor((Math.min(ay, by) - bd.y0) / bd.h)))
  const k1 = Math.max(0, Math.min(bd.nb - 1, Math.floor((Math.max(ay, by) - bd.y0) / bd.h)))
  for (let k = k0; k <= k1; k++) {
    for (let q = bd.debut[k]!; q < bd.debut[k + 1]!; q++) {
      const i = bd.aretes[q]!
      if (croisementArete(ax, ay, bx, by, poly, i === 0 ? m - 1 : i - 1, i) >= 0) return true
    }
  }
  return false
}

/**
 * UN POINT EST-IL DANS LE POLYGONE ? Règle NON NULLE (winding) — un lasso qui
 * se recroise, et les tracés de Reda sont des zigzags, sélectionne tout son
 * intérieur plutôt qu'une alternance.
 *
 * ⚠️ **UNE SEULE DÉFINITION DANS LE DÉPÔT, ET C'EST CELLE-CI.** La coupe
 * LONGITUDINALE (`clipBakedByPoly`, `selectByLasso`) et la coupe TRANSVERSE
 * doivent s'accorder au bit près sur ce qui est « dedans » : deux
 * implémentations, même écrites identiques le jour J, sont le motif exact qui a
 * produit le bug des embouts du 2026-08-02 (leçon n°94) et la divergence des
 * deux formulations de la leçon n°86 dans `grain.ts`. J'en avais écrit une
 * seconde ici avant de la fusionner — elle était mathématiquement identique,
 * ce qui est précisément ce qui rend le doublon dangereux : il ne se signale
 * jamais au moment où on l'écrit.
 *
 * Déplacée depuis `main.ts` (où elle vivait) plutôt que recopiée. Ses
 * propriétés sont prouvées par `polyRuleSelfTest` / `__encre.polyRule()`, qui
 * l'appelle toujours.
 *
 * Coût : deux multiplications par arête franchie et AUCUNE division — ce test
 * balaie tous les candidats au relâché du lasso, jusqu'à 20 000 traits.
 */
export function pointInPoly(px: number, py: number, poly: number[]): boolean {
  let wn = 0
  const n = poly.length / 2
  for (let i = 0, j = n - 1; i < n; j = i++) wn += enroulementArete(poly, j, i, px, py)
  return wn !== 0
}

/** La contribution de l'arête j→i au nombre d'enroulement en P — LE test d'arête de
 * `pointInPoly`, partagé avec `pointInPolyBandes` (une seule définition). */
function enroulementArete(poly: ArrayLike<number>, j: number, i: number, px: number, py: number): number {
  const xj = poly[j * 2]!
  const yj = poly[j * 2 + 1]!
  const xi = poly[i * 2]!
  const yi = poly[i * 2 + 1]!
  // Arête j→i. Bande semi-ouverte en y (`<=` d'un côté, `>` de l'autre) :
  // un sommet exactement à la hauteur `py` n'est compté qu'une seule fois.
  // `isLeft` = produit vectoriel (j→i) × (j→P) : > 0 ⇔ P est à gauche.
  if (yj <= py) {
    if (yi > py && (xi - xj) * (py - yj) - (px - xj) * (yi - yj) > 0) return 1
  } else if (yi <= py && (xi - xj) * (py - yj) - (px - xj) * (yi - yj) < 0) return -1
  return 0
}

/**
 * LES BANDES D'UN POLYGONE (garde 2-bis, passes 2 et 3) : ses arêtes rangées par
 * tranches horizontales, une fois. Un test de point n'y lit que les arêtes de la
 * tranche du point — toute arête qui franchit sa hauteur y est, puisque la tranche est
 * monotone en y : le résultat est celui du parcours complet, au bit. Pour un contour de
 * région (`coupe-exacte.ts`, pair-impair) comme pour le LASSO au juge du relâché
 * (`pointInPolyBandes`, non nulle). Arête = index de son sommet d'ARRIVÉE `i` (j = i − 1,
 * bouclé), la convention de `pointInPoly`.
 */
export interface Bandes {
  y0: number
  h: number
  nb: number
  /** `debut[k]..debut[k+1]` : les arêtes de la tranche k. */
  debut: Int32Array
  aretes: Int32Array
}
export function bandesPoly(p: ArrayLike<number>): Bandes {
  const m = p.length / 2
  let ymin = Infinity
  let ymax = -Infinity
  for (let i = 1; i < p.length; i += 2) {
    if (p[i]! < ymin) ymin = p[i]!
    if (p[i]! > ymax) ymax = p[i]!
  }
  const nb = Math.max(1, Math.min(512, Math.ceil(m / 8)))
  const h = Math.max((ymax - ymin) / nb, 1e-9)
  const tranche = (y: number): number => Math.max(0, Math.min(nb - 1, Math.floor((y - ymin) / h)))
  const compte = new Int32Array(nb + 1)
  for (let i = 0, j = m - 1; i < m; j = i++) {
    const k0 = tranche(Math.min(p[i * 2 + 1]!, p[j * 2 + 1]!))
    const k1 = tranche(Math.max(p[i * 2 + 1]!, p[j * 2 + 1]!))
    for (let k = k0; k <= k1; k++) compte[k + 1]!++
  }
  for (let k = 0; k < nb; k++) compte[k + 1]! += compte[k]!
  const aretes = new Int32Array(compte[nb]!)
  const pos = compte.slice(0, nb)
  for (let i = 0, j = m - 1; i < m; j = i++) {
    const k0 = tranche(Math.min(p[i * 2 + 1]!, p[j * 2 + 1]!))
    const k1 = tranche(Math.max(p[i * 2 + 1]!, p[j * 2 + 1]!))
    for (let k = k0; k <= k1; k++) aretes[pos[k]!++] = i
  }
  return { y0: ymin, h, nb, debut: compte, aretes }
}

/** `pointInPoly` lu par BANDES : même règle (non nulle), même test d'arête, même
 * réponse — seules les arêtes de la tranche de `py` sont lues. */
export function pointInPolyBandes(px: number, py: number, poly: number[], bd: Bandes): boolean {
  const n = poly.length / 2
  const k = Math.max(0, Math.min(bd.nb - 1, Math.floor((py - bd.y0) / bd.h)))
  let wn = 0
  for (let q = bd.debut[k]!; q < bd.debut[k + 1]!; q++) {
    const i = bd.aretes[q]!
    wn += enroulementArete(poly, i === 0 ? n - 1 : i - 1, i, px, py)
  }
  return wn !== 0
}

/**
 * LE DISQUE (centre, rayon) TOUCHE-T-IL le polygone ?
 *
 * Utilisé là où la notion de « section transverse » n'a pas de sens — au
 * REBROUSSEMENT et sur des points confondus. Tester le seul CENTRE n'y suffit
 * pas, et c'est mesuré : sur une épingle verticale dont la pointe est en
 * `x = 0` et un lasso couvrant `x ≥ 1`, le centre est dehors alors que le
 * disque de rayon 10 déborde jusqu'à `x = 10`. Le premier repli que j'avais
 * écrit rendait donc `[]` — la pointe disparaissait, et T2 y aurait laissé une
 * encoche.
 *
 * Trois cas, dans l'ordre du moins cher au plus cher : centre dedans ; un
 * sommet du polygone dans le disque ; une arête qui passe à moins de `r` du
 * centre (projection bornée au segment).
 */
function disqueTouchePoly(cx: number, cy: number, r: number, poly: number[]): boolean {
  if (pointInPoly(cx, cy, poly)) return true
  return bordCoupeDisque(cx, cy, r, poly)
}

/**
 * LE BORD DU POLYGONE PASSE-T-IL **DANS** LE DISQUE (centre, rayon) ?
 *
 * ⚠️ **EXTRAITE DE `disqueTouchePoly`, PAS RÉÉCRITE.** C'est le corps de sa
 * boucle d'arêtes, déplacé tel quel : mêmes opérandes, même ORDRE d'opérations
 * flottantes, donc même dernier bit sur toutes les coupes du dépôt. Le
 * déplacement est la seule forme de partage qui ne coûte rien — recopier aurait
 * été la leçon n°94 en flagrant délit, comme `sectionTransverseEn` l'a été de
 * `sectionsTransverses`.
 *
 * Pourquoi elle existe À PART : `morsurePartielleInfidele` a besoin de distinguer
 * les TROIS positions relatives que `disqueTouchePoly` confond en une — dehors,
 * ENTAMÉ, entièrement dedans. Et cette question-ci les sépare exactement, sans
 * second test : un disque est ENTAMÉ (il touche le polygone SANS y être tout
 * entier) **si et seulement si** un bord le traverse. ⟸ le disque est connexe :
 * un point dedans et un point dehors imposent une frontière entre les deux ;
 * ⟹ un bord dans le disque y met un point de chaque côté. Le cas tangent
 * (distance exactement `r`) tombe du côté ENTAMÉ, qui est le côté sûr.
 */
function bordCoupeDisque(cx: number, cy: number, r: number, poly: number[]): boolean {
  const r2 = r * r
  const m = poly.length / 2
  for (let i = 0, j = m - 1; i < m; j = i++) {
    const x0 = poly[j * 2]!
    const y0 = poly[j * 2 + 1]!
    const x1 = poly[i * 2]!
    const y1 = poly[i * 2 + 1]!
    const dx = x1 - x0
    const dy = y1 - y0
    const l2 = dx * dx + dy * dy
    // Projection du centre sur le segment, BORNÉE à [0, 1] : sans le clamp, un
    // segment court « attirerait » le centre au-delà de ses extrémités et le
    // disque serait déclaré touché à tort.
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((cx - x0) * dx + (cy - y0) * dy) / l2)) : 0
    const px = x0 + dx * t - cx
    const py = y0 + dy * t - cy
    if (px * px + py * py <= r2) return true
  }
  return false
}

/**
 * NORMALE UNITAIRE au point `i` d'une polyligne bakée (triplets x, y, rayon).
 *
 * Tangente par DIFFÉRENCE CENTRÉE (i−1 → i+1) partout où c'est possible, et
 * unilatérale aux deux bouts. La centrée est ce qui rend la section transverse
 * continue dans un virage : une tangente unilatérale y saute d'un segment à
 * l'autre, et la coupe montrerait des marches d'escalier là où le trait est le
 * plus courbe — exactement là où Reda regarde.
 *
 * Écrit dans `out` (2 cases) plutôt que rendu : appelée par point, sur tous les
 * candidats d'un lasso.
 */
export function normaleEn(baked: Float32Array, i: number, n: number, out: Float64Array): boolean {
  const a = i > 0 ? i - 1 : i
  const b = i < n - 1 ? i + 1 : i
  // REBROUSSEMENT — le cas qui invalide la différence centrée, et c'est le cas
  // NOMINAL de Reda : ses tracés sont des zigzags de graffeur.
  //
  // Quand le tracé revient sur lui-même (virage vers 180°), la corde
  // p(i−1) → p(i+1) s'aligne sur la LARGEUR du trait, et la « normale » sort
  // PARALLÈLE au tracé — la section serait alors prise le long du ruban au lieu
  // d'en travers. Mesuré par la garde sur une épingle verticale (r = 10, lasso
  // = demi-plan x ≥ 1) : la pointe rendait `[]`, « rien de pris », alors qu'une
  // lentille entière de son disque est dans le lasso. T2 y aurait laissé une
  // ENCOCHE — donc un défaut de FORME, que le risque n°1 du dossier promet
  // pourtant de ne jamais produire.
  //
  // Le garde `len < 1e-9` ne l'attrape PAS : sur p0=(0,0) p1=(0,50) p2=(ε,0),
  // `len` vaut ε, très au-dessus du seuil, à ε = 1e-3 comme à 1e-7.
  //
  // On le DÉTECTE donc explicitement, par le signe du produit scalaire des deux
  // demi-tangentes, et on rend `false` : l'appelant retombe alors sur
  // l'inclusion du DISQUE, qui est la vérité géométrique en ce point (un
  // rebroussement EST un embout — c'est exactement ce que fait déjà la branche
  // « rayon nul »). Mieux vaut une réponse grossière et JUSTE qu'une section
  // précise et fausse.
  if (i > 0 && i < n - 1) {
    const pvx = baked[i * 3]! - baked[(i - 1) * 3]!
    const pvy = baked[i * 3 + 1]! - baked[(i - 1) * 3 + 1]!
    const nvx = baked[(i + 1) * 3]! - baked[i * 3]!
    const nvy = baked[(i + 1) * 3 + 1]! - baked[i * 3 + 1]!
    if (pvx * nvx + pvy * nvy < 0) return false
  }
  let tx = baked[b * 3]! - baked[a * 3]!
  let ty = baked[b * 3 + 1]! - baked[a * 3 + 1]!
  const len = Math.hypot(tx, ty)
  if (len < 1e-9) {
    // Points confondus (pointe posée sans bouger, ou doublon après
    // simplification) : aucune direction ne se déduit de la géométrie. Même
    // traitement que le rebroussement — on le DIT au lieu d'inventer une
    // normale arbitraire dont l'appelant ne saurait pas qu'elle est fausse.
    return false
  }
  tx /= len
  ty /= len
  out[0] = -ty
  out[1] = tx
  return true
}

const nrm = new Float64Array(2)

/**
 * LA SECTION TRANSVERSE D'UN SEUL POINT — un centre, un rayon, une normale.
 *
 * ⚠️ **EXTRAITE DE `sectionsTransverses`, PAS RÉÉCRITE.** C'est le corps de sa
 * branche nominale, déplacé tel quel : mêmes opérandes, même ORDRE d'opérations
 * flottantes, donc même dernier bit sur toutes les coupes du dépôt. Le
 * déplacement est la seule forme de partage qui ne coûte rien — recopier aurait
 * été la leçon n°94 en flagrant délit, comme `pointInPoly` et `segPolyCrossings`
 * l'ont déjà été dans ce fichier.
 *
 * Pourquoi elle existe : `bandeInvisibleAT1` pose la MÊME question à des points
 * VIRTUELS, posés entre deux points du tracé. Une seconde formulation de « où le
 * polygone coupe cette largeur », même écrite identique le jour J, serait la
 * paire de jumeaux qui diverge au premier réglage — et les deux réponses doivent
 * s'accorder au bit, puisque l'une sert à REFUSER ce que l'autre découpe.
 *
 * `nx, ny` est la normale UNITAIRE. L'appelant la tient de `normaleEn` (aux
 * points du tracé) ou du SEGMENT lui-même (entre deux points) ; cette fonction
 * ne la normalise pas et n'a pas de quoi le vérifier — une normale plus longue
 * que 1 étirerait la section au-delà du rayon, donc au-delà de l'encre.
 *
 * ⚠️ ELLE ÉCRASE LES TAMPONS DE MODULE `segTs`/`segJs` (par `segPolyCrossings`)
 * et les consomme AVANT de rendre, comme la boucle dont elle est issue : ne
 * jamais l'interposer entre un `segPolyCrossings` et la lecture de ses tampons.
 */
export function sectionTransverseEn(
  cx: number,
  cy: number,
  r: number,
  nx: number,
  ny: number,
  poly: number[],
): SectionTransverse {
  // Les deux extrémités de la section, en u = −1 et u = +1.
  const ax = cx - nx * r
  const ay = cy - ny * r
  const bx = cx + nx * r
  const by = cy + ny * r
  const nc = segPolyCrossings(ax, ay, bx, by, poly)
  const iv: number[] = []
  // Chaque sous-intervalle entre deux croisements consécutifs est
  // ENTIÈREMENT dedans ou dehors : on le classe par son MILIEU. Jamais par
  // une parité accumulée, qui dériverait sur un lasso concave — c'est la
  // même précaution que le clip longitudinal, et pour la même raison.
  let t0 = 0
  for (let k = 0; k <= nc; k++) {
    const t1 = k < nc ? segTs[k]! : 1
    if (t1 > t0) {
      const tm = (t0 + t1) / 2
      if (pointInPoly(ax + (bx - ax) * tm, ay + (by - ay) * tm, poly)) {
        // u = 2t − 1 : le paramètre du segment vers la fraction de rayon.
        const u0 = 2 * t0 - 1
        const u1 = 2 * t1 - 1
        // Fusion avec l'intervalle précédent s'ils se touchent — deux
        // croisements confondus (le lasso tangent au segment) produiraient
        // sinon une paire de largeur nulle que T2 devrait filtrer.
        const last = iv.length
        if (last > 0 && u0 - iv[last - 1]! < 1e-9) iv[last - 1] = u1
        else iv.push(u0, u1)
      }
    }
    t0 = t1
  }
  return iv
}

/**
 * LE CŒUR DE T1 — pour chaque point du tracé baké, la part de sa section
 * transverse qui tombe dans `poly`.
 *
 * `baked` : triplets (x, y, RAYON) dans le repère LOCAL du trait, tels que
 * `bakeRadius` les produit — donc rayon à l'échelle 1, contrat sur lequel
 * repose toute l'algèbre du Thickness Lock.
 * `poly` : le polygone de coupe, aplati [x0, y0, x1, y1, …], DANS LE MÊME
 * REPÈRE. C'est à l'appelant de l'y amener (`polyToStrokeLocal`) — mélanger
 * les deux repères est la classe d'erreur n°1 de la checklist du protocole, et
 * elle ne se voit pas au typecheck : deux `number[]` sont indistinguables.
 *
 * Rend un tableau de la MÊME longueur que le nombre de points, aligné par
 * index. Les points hors du polygone y portent un tableau vide.
 */
export function sectionsTransverses(baked: Float32Array, poly: number[]): SectionTransverse[] {
  const n = baked.length / 3
  const out: SectionTransverse[] = []
  if (n < 1) return out
  if (poly.length < 6) {
    // Polygone dégénéré (moins de 3 sommets) : il ne délimite aucune surface,
    // donc rien n'est pris. On rend quand même UN élément PAR POINT — le
    // contrat de cette fonction est l'alignement par index, et T2 lira
    // `sections[i]`. Rendre un tableau court lui donnerait `undefined`.
    for (let i = 0; i < n; i++) out.push([])
    return out
  }
  for (let i = 0; i < n; i++) {
    const cx = baked[i * 3]!
    const cy = baked[i * 3 + 1]!
    const r = baked[i * 3 + 2]!
    if (!(r > 0)) {
      // Rayon nul : le fuseau d'un bout effilé. La section est un POINT, donc
      // elle est dedans ou dehors, sans intervalle à calculer.
      //
      // ⚠️ `[0, 0]` n'est PAS `[]` : c'est « ce point est pris, sur une largeur
      // nulle ». T2 doit le lire comme une CONTINUITÉ du ruban (le tracé passe
      // par là) et non comme une part à matérialiser, sinon la pointe d'un
      // trait effilé disparaîtrait. Et c'est le cas NOMINAL, pas un cas
      // limite : `bakeRadius` stocke le rayon sans plancher, donc tout trait à
      // fuseau finit par un rayon nul à ses deux bouts.
      out.push(pointInPoly(cx, cy, poly) ? [0, 0] : [])
      continue
    }
    if (!normaleEn(baked, i, n, nrm)) {
      // REBROUSSEMENT ou points confondus : aucune direction transverse n'a de
      // sens ici, et une normale inventée serait précise et FAUSSE. On répond
      // donc par l'inclusion du DISQUE — grossier mais juste, et c'est bien le
      // disque et non le centre (cf. `disqueTouchePoly` : sur une épingle, le
      // centre de la pointe peut être dehors pendant que la moitié de son
      // disque est dedans).
      //
      // Prendre la section ENTIÈRE plutôt qu'une part est le choix sûr : un
      // rebroussement EST un embout, sa matière est un disque plein, et T2
      // fera se recouvrir les rubans voisins — ce que la doctrine du moteur
      // demande de toute façon (recouvrir généreusement, laisser le depth
      // dédupliquer).
      out.push(disqueTouchePoly(cx, cy, r, poly) ? [-1, 1] : [])
      continue
    }
    out.push(sectionTransverseEn(cx, cy, r, nrm[0]!, nrm[1]!, poly))
  }
  return out
}

/**
 * LA BANDE QUE T1 NE PEUT PAS VOIR — le garde de la famille 150 / 158 / 160,
 * et il ne ferme plus des CAS : il ferme la CLASSE.
 *
 * ⚠️ POURQUOI ELLE EXISTE À CÔTÉ DE `sectionsTransverses`, QUI SEMBLE Y RÉPONDRE.
 * T1 n'interroge le polygone qu'AUX POINTS du tracé baké, et T2
 * (`rubansDepuisSections`) ne bissecte sa frontière QUE LE LONG DE L'AXE, entre
 * un point PRIS et un point LIBRE. Un polygone plus étroit que le PAS
 * d'échantillonnage tombe donc dans un angle mort qui a TROIS entrées — et il a
 * fallu trois constats de Reda, à trois semaines d'intervalle, pour les voir
 * toutes :
 *
 * 1. **14/09 — la bande passe entre deux points et ne mord RIEN.** Six traits de
 *    16 px échantillonnés tous les 20 px, gomme de 8 px en travers : l'aperçu
 *    creuse 10 px, le relâché rend **0 px**, l'encre de la fenêtre est identique
 *    au pixel avant et après (18 876 px), `mordus 0 · coupes 0 · refus null`.
 *    Rien n'étant mordu, aucun refus ne tombait, donc la bande de profondeur
 *    n'était pas posée non plus : **le geste était un non-événement** (n°150) ;
 * 2. **16/09 — elle croise le même trait deux fois, un croisement vu, l'autre
 *    non.** La première version de ce garde posait la question sur le trait
 *    ENTIER, et l'appelant ne l'interrogeait que si AUCUN point n'était pris :
 *    un trait mordu ailleurs passait en découpe, croisement aveugle compris, et
 *    celui-ci se REFERMAIT. Mesuré au balayage d'un pas avec un U de 12 px sur
 *    un trait à 46,67 px de pas : **six positions sur huit** laissaient un
 *    croisement à 0 px d'entaille (n°158) ;
 * 3. **17/09 — elle FRÔLE le bord et ne croise JAMAIS l'axe.** Bande de 12 px,
 *    longue de 34 px (un pas en vaut 70), parallèle au trait, 13 px au-dessus de
 *    son axe : deux positions sur sept ne retiraient rien du tout, et les cinq
 *    autres DÉCOUPAIENT en ne retirant que **3 à 15 px** d'encre là où l'aperçu
 *    en creusait ~400. La bissection d'axe de T2, ne trouvant aucune frontière
 *    sur un axe que la bande ne traverse pas, retombait sur le point pris et
 *    réduisait la morsure à UNE TRANCHE (n°160).
 *
 * ⚠️ **LA FIDÉLITÉ D'UNE DÉCOUPE PAR ÉCHANTILLONNAGE VIENT DE LA DENSITÉ, PAS DE
 * LA TRAVERSÉE.** C'est la leçon des trois : la même morsure de bord, sur un
 * tracé échantillonné serré, est rendue exactement (cas 5ter du banc — 52 → 28 px
 * d'épaisseur, une coupe, aucun refus), parce que CHAQUE point y voit la bande.
 * On ne demande donc plus « la bande traverse-t-elle quelque chose ? » — question
 * à laquelle les trois entrées répondent différemment — mais **« à la finesse de
 * la BANDE, le trait la verrait-il ? »**, une seule fois, pour toutes.
 *
 * ═══ LES DEUX CONDITIONS, CHACUNE SUFFISANTE ═══
 *
 * 1. **la bande passe ENTRE deux points** : sur les seuls segments dont les DEUX
 *    sections sont vides (un segment dont un bout est pris est déjà bissecté par
 *    T2) et dont la bbox ÉLARGIE DU RAYON DU TRAIT rencontre celle du polygone
 *    — l'axe seul ne suffit pas, un frôlement de bord passe à 13 px d'un axe
 *    qu'il ne touche jamais —, on pose des points VIRTUELS
 *    tous les `sousPas`, rayon interpolé (n°59) et normale du SEGMENT, et on leur
 *    demande la MÊME section qu'à un vrai point. Elle ENGLOBE le garde d'axe de
 *    la version 158 : une bande qui croise l'axe entre deux points a forcément
 *    une sous-section non vide, puisque l'axe est le milieu de la section ;
 * 2. **la morsure est ISOLÉE et ne traverse pas** : le trait n'a qu'UNE SEULE
 *    section non vide et son axe ne croise le polygone sur AUCUN segment. T2
 *    n'aura alors aucune frontière à trouver et rabattra la morsure sur la
 *    tranche de ce point — c'est le cas 3 ci-dessus, et c'est le seul que le
 *    sous-échantillonnage ne peut pas voir (le point EST pris, donc son segment
 *    n'a pas ses deux sections vides).
 *
 * ⚠️ `sousPas` EST DANS LE REPÈRE LOCAL DU TRAIT, comme `baked` et `poly` — pas
 * dans celui de la bande (classe n°1 du protocole : trois `number[]` de repères
 * différents sont indistinguables au typecheck). L'appelant le porte par la MÊME
 * chaîne que le polygone. Sa valeur juste est le RAYON de la bande : une bande de
 * largeur 2r ne peut pas se glisser entre deux sous-points espacés de r.
 * **RÉSERVE ÉCRITE PARCE QU'ELLE N'EST PAS COUVERTE** : l'appelant prend le rayon
 * MAXIMUM de la bande, donc une bande très inégale pourrait glisser sa partie la
 * plus FINE entre deux sous-points ; prendre le minimum serait plus sûr et
 * impraticable — tout tracé à fuseau finit à un rayon nul, ce qui demanderait une
 * infinité de sous-points. Le plancher `SOUS_PAS_MIN` est là pour la même raison,
 * et c'est aussi le garde qui empêche `ceil(L / 0)` de boucler sans fin.
 *
 * ⚠️ SECONDE RÉSERVE : deux points NON ADJACENTS pris par une bande courbe qui
 * ressort entre eux restent traités par T2 comme un ruban continu (plus-manger
 * borné à un pas). Rare, non couverte, consignée plutôt que supposée absente.
 *
 * ⚠️ TROISIÈME RÉSERVE, DE LA MÊME CLASSE QUE LE CONSTAT DU 17/09 (garde adverse,
 * même jour) : la condition (2) exige UNE SEULE section prise, donc un frôlement
 * de bord un peu plus long, qui en couvre DEUX sur un tracé lâche, passe sans
 * refus et se découpe d'après la bissection d'axe — la morsure rendue s'étale
 * alors sur les deux pas voisins au lieu de suivre la bande. MESURÉ sur le tracé
 * du banc (pas 70, rayon 26, bande à 13 px au-dessus de l'axe) : `prises` 0 et 1
 * rendent `true`, `prises` 2 et 3 rendent `false`. **ON N'ÉLARGIT PAS LA
 * CONDITION** : à deux points pris, la morsure du cas 5ter dense est exactement
 * celle qu'il faut rendre, et refuser là ferait retomber dans la bande le geste
 * que cette tranche sait déjà découper juste. La frontière est donc un arbitrage
 * assumé, pas un oubli.
 *
 * ⚠️ EFFET DE CONCEPTION, PAS DÉFAUT : un DAB minuscule posé hors axe dans un
 * trait épais et lâche ne prend qu'une section et ne traverse rien, donc il est
 * refusé et garde sa BANDE au lieu de découper. C'est fidèle au pixel — la bande
 * EST l'aperçu — et ça coûte une bande d'effacement de plus au document, avec la
 * dette qu'elle porte (elle mordra ce qu'on déposera là plus tard).
 *
 * ═══ LE BUDGET — pourquoi cette fonction compte ce qu'elle dépense ═══
 *
 * ⚠️ **L'ÉCRÉMAGE EST LA BBOX DE LA BANDE, PAS LA BANDE**, et c'est ce qui rend le
 * coût non borné : un geste en **U** englobe tout ce qu'il encercle sans en
 * toucher un seul trait, et chaque segment survolé paie `k − 1` sections
 * complètes, chacune en O(sommets du contour). MESURÉ par la garde adverse, 64
 * candidats sous la bbox d'un U, aucun touché : 22 ms pour une gomme de 40 sur un
 * pas de 12, mais **54 ms pour la gomme PAR DÉFAUT** (14 px, pas 20) quand le
 * budget du relâché en vaut 50, 222 ms pour la gomme minimale sur un pas de 40, et
 * jusqu'à **37 secondes** quand `SOUS_PAS_MIN` prend la main — ce qui arrive dès
 * qu'on a zoomé ~6× depuis le tracé, un geste ordinaire.
 *
 * ON NE PLAFONNE PAS `k`. Ce serait rendre le garde muet exactement sur les
 * tracés les plus lâches, c'est-à-dire là où il sert — le plafond de `segTs` en
 * tête de ce fichier raconte ce que coûte ce réflexe. On borne le TRAVAIL TOTAL
 * du geste : `budget.reste` compte des SECTIONS VIRTUELLES restantes, il se
 * décrémente avant chacune, et **quand il manque, la fonction rend `true`
 * sur-le-champ** — côté sûr, comme le `sections.length !== n`, parce qu'un
 * verdict rendu sur une géométrie incomplète ne vaut rien et que la bande gardée
 * rend au pixel ce que l'aperçu montrait.
 *
 * Le compteur est MUTABLE et PARTAGÉ par tout le geste : l'appelant en crée un
 * par plan et le passe à chaque candidat. Un plafond par candidat ne bornerait
 * rien — 64 candidats vaudraient 64 plafonds.
 *
 * ⚠️ CE QUE LE BUDGET NE COMPTE PAS, ET POURQUOI : la condition (2) paie un
 * `segPolyCrossings` par segment, soit O(points du trait) — le même ordre que T1,
 * qui en paie déjà un par point et n'est pas budgété non plus. Ce qui explosait
 * n'était pas le nombre de segments, c'était `k` par segment.
 *
 * ⚠️ CONDITION SUFFISANTE DE MORSURE, PAS NÉCESSAIRE — et c'est ce qu'on lui
 * demande : elle sert à REFUSER un geste, jamais à en découper un.
 *
 * ⚠️ `sections` DOIT ÊTRE le résultat de `sectionsTransverses(baked, poly)` avec
 * CES DEUX MÊMES arguments ; l'appelant unique les passe littéralement, et la
 * garde de longueur ci-dessous attrape au moins la désynchronisation grossière.
 * Son contrat est l'ALIGNEMENT PAR INDEX : un élément par point, vide quand le
 * point est libre. Un point DEDANS a toujours une section non vide — `[0, 0]` à
 * rayon nul, un intervalle sinon.
 *
 * ⚠️ ELLE ÉCRASE LES TAMPONS DE MODULE `segTs`/`segJs`, comme tout appelant de
 * `segPolyCrossings` : ne jamais l'interposer entre un `segPolyCrossings` et la
 * lecture de ses tampons. Elle ne tourne qu'après la lecture complète de
 * `sections`, et AVANT `rubansDepuisSections` qui relance son propre
 * `segPolyCrossings` avant de lire les tampons — aucune lecture différée en aval.
 *
 * COÛT, au relâché seulement et sur les seuls candidats : `k − 1` sections
 * virtuelles par segment aux DEUX sections vides écrémé par la bbox, avec
 * `k = ceil(L / sousPas)` — soit ~12 pour un pas de 70 px sous une gomme de 12 px,
 * 1 pour une gomme plus large que le pas (le cas courant). C'est T1 multiplié par
 * le rapport `pas du trait / rayon de la bande` sur la portion du trait que la
 * bande survole, et rien ailleurs : une gomme LARGE a une grande bbox mais un
 * grand `sousPas`, une gomme FINE l'inverse.
 *
 * MESURÉ (`banc:gomme-destructive`, bilan `__encre.gomme().ms`, budget annoncé
 * 50 ms) : le pire cas du banc passe de **4,1 à 8,9 ms** (un U de gomme sur un
 * tracé à 220 subdivisions, où l'élargissement de bbox met presque tous les
 * segments sous le sous-échantillonnage), la morsure parallèle de 1,5 à 3,3 ms,
 * et la rafale de 20 traits mordus d'un seul geste reste à 3,3 ms. Le facteur est
 * donc ~2 sur les cas denses, jamais l'ordre de grandeur.
 */
export function bandeInvisibleAT1(
  baked: Float32Array,
  sections: SectionTransverse[],
  poly: number[],
  sousPas: number,
  budget: { reste: number },
): boolean {
  const n = baked.length / 3
  if (n < 1 || poly.length < 6) return false
  // L'INVARIANT D'ALIGNEMENT, VÉRIFIÉ et pas supposé : un `sections` d'une autre
  // longueur que `baked` ne vient pas de `sectionsTransverses(baked, …)`. On
  // répond « invisible » — la bande est gardée, l'aperçu est rendu au pixel —
  // plutôt que de lever un TypeError dans `endStroke` et de perdre le geste en
  // silence : le refus est le côté sûr (remarque de la garde, 2026-09-16).
  if (sections.length !== n) return true
  let px0 = Infinity
  let py0 = Infinity
  let px1 = -Infinity
  let py1 = -Infinity
  for (let k = 0; k < poly.length; k += 2) {
    const x = poly[k]!
    const y = poly[k + 1]!
    if (x < px0) px0 = x
    if (x > px1) px1 = x
    if (y < py0) py0 = y
    if (y > py1) py1 = y
  }
  // ⚠️ `NaN` ET L'INFINI RETOMBENT SUR LE PLANCHER, et les deux comptent.
  // `NaN` : la comparaison est écrite dans ce sens parce que `NaN > x` est faux
  // — un `Math.max` rendrait `NaN`, `ceil(L / NaN)` rendrait `NaN`, la boucle des
  // sous-points ne tournerait pas, et le garde serait muet sans que rien ne le
  // dise (le mode d'échec de `f9b7305`). L'INFINI, lui, donnerait `k = 2` et un
  // garde à un seul sous-point : `Number.isFinite` le range du même côté, celui
  // qui travaille PLUS, et le budget ci-dessous borne ce que ça coûte.
  const pas = Number.isFinite(sousPas) && sousPas > SOUS_PAS_MIN ? sousPas : SOUS_PAS_MIN
  let prises = 0
  for (let i = 0; i < n; i++) if (sections[i]!.length !== 0) prises++
  // ── (1) LA BANDE PASSE ENTRE DEUX POINTS.
  let ax = baked[0]!
  let ay = baked[1]!
  let ar = baked[2]!
  for (let i = 1; i < n; i++) {
    const bx = baked[i * 3]!
    const by = baked[i * 3 + 1]!
    const br = baked[i * 3 + 2]!
    // ⚠️ LA BBOX DU SEGMENT EST ÉLARGIE DU RAYON DU TRAIT, et c'est tout le sujet
    // de ce garde. La version précédente (n°158) demandait « l'AXE entre-t-il
    // dans la bande ? », et la bbox de l'axe seul était le bon écrémage pour
    // cette question-là ; celle-ci demande « la LARGEUR du trait la
    // rencontre-t-elle ? ». MESURÉ sur le frôlement du 17/09 : la bbox de la
    // bande vaut y ∈ [−20,4 ; −5,6] pour un axe à y = 0 — sans l'élargissement,
    // le segment était écarté AVANT d'être sous-échantillonné, et le garde
    // restait muet sur le cas même pour lequel on l'écrivait.
    const rSeg = ar > br ? ar : br
    if (
      // LES DEUX BOUTS LIBRES : un segment dont un bout est pris est déjà
      // bissecté par T2, et la condition (2) traite ce qu'il en rate.
      sections[i - 1]!.length === 0 &&
      sections[i]!.length === 0 &&
      Math.max(ax, bx) + rSeg >= px0 &&
      Math.min(ax, bx) - rSeg <= px1 &&
      Math.max(ay, by) + rSeg >= py0 &&
      Math.min(ay, by) - rSeg <= py1
    ) {
      const dx = bx - ax
      const dy = by - ay
      const l = Math.hypot(dx, dy)
      // ⚠️ `Number.isFinite` ET PAS SEULEMENT `> 1e-9` : un flottant aberrant dans
      // `baked` donne `l = Infinity`, donc `k = Infinity`, donc une boucle QUI NE
      // FINIT JAMAIS — l'onglet pend sans un mot. Un segment non fini est SAUTÉ et
      // non refusé : on ne sait rien en dire, et T1 l'a déjà sauté de son côté
      // (`normaleEn` rend faux, `disqueTouchePoly` compare des `NaN`).
      if (Number.isFinite(l) && l > 1e-9) {
        // La normale du SEGMENT et non celle d'un point : entre deux points,
        // c'est le segment qui porte la direction du trait, et c'est déjà la
        // direction que la tessellation y donne au ruban.
        const nx = -dy / l
        const ny = dx / l
        // `k` sous-intervalles, donc `k − 1` points virtuels, et JAMAIS zéro :
        // un segment plus court que le pas garde son MILIEU. Aucun plafond —
        // tronquer ferait un garde qui se tait sur les tracés les plus lâches,
        // c'est-à-dire exactement là où il sert (cf. le plafond de `segTs`).
        const k = Math.max(2, Math.ceil(l / pas))
        for (let j = 1; j < k; j++) {
          // ⚠️ LE BUDGET SE DÉPENSE AVANT LA SECTION, JAMAIS APRÈS, et il descend
          // à −1 pour DIRE qu'il a manqué — c'est ce −1 que `planifierGomme` lit
          // pour nommer sa cause. Un test `<= 0` après coup confondrait « épuisé
          // pile au dernier travail utile » (géométrie COMPLÈTE, verdict valable)
          // et « il en fallait un de plus » (géométrie INCOMPLÈTE) : le premier
          // aurait refusé un geste parfaitement découpable.
          if (--budget.reste < 0) return true
          const t = j / k
          // Rayon INTERPOLÉ le long du segment, comme partout ailleurs sur un
          // tracé baké (n°59) : c'est la largeur que la tessellation y donne.
          if (
            sectionTransverseEn(ax + dx * t, ay + dy * t, ar + (br - ar) * t, nx, ny, poly).length !== 0
          ) {
            return true
          }
        }
      }
    }
    ax = bx
    ay = by
    ar = br
  }
  // ── (2) UNE MORSURE ISOLÉE, SANS AUCUNE TRAVERSÉE DE L'AXE.
  if (prises !== 1) return false
  ax = baked[0]!
  ay = baked[1]!
  for (let i = 1; i < n; i++) {
    const bx = baked[i * 3]!
    const by = baked[i * 3 + 1]!
    if (
      // ICI la bbox de l'AXE SEUL est le bon écrémage, et elle est EXACTE : la
      // question est « l'axe croise-t-il un bord ? », et un point d'intersection
      // appartient aux deux bboxes. Pas d'élargissement au rayon, qui ne ferait
      // que payer des `segPolyCrossings` pour des segments sans croisement.
      Math.max(ax, bx) >= px0 &&
      Math.min(ax, bx) <= px1 &&
      Math.max(ay, by) >= py0 &&
      Math.min(ay, by) <= py1 &&
      // ⚠️ `segTs`/`segJs` sont des tampons de MODULE : la valeur rendue est
      // consommée ici même, avant tout autre appel qui les réécrirait.
      segPolyCrossings(ax, ay, bx, by, poly) > 0
    ) {
      // L'axe traverse : T2 saura bissecter, la découpe sera fidèle.
      return false
    }
    ax = bx
    ay = by
  }
  return true
}

/**
 * LE PLANCHER DU PAS DE SOUS-ÉCHANTILLONNAGE de `bandeInvisibleAT1`, en px du
 * repère local du trait — **0,5 px**, soit la moitié du pixel de dessin le plus
 * fin que le moteur rende.
 *
 * Ce n'est pas un réglage de confort : c'est le garde qui empêche `ceil(L / 0)`
 * de rendre `Infinity` et la boucle des sous-points de ne jamais finir, sur une
 * bande dont le rayon est nul (tout tracé à fuseau en a un à chaque bout) ou sur
 * un rapport d'échelles dégénéré. Il vit ICI et pas chez l'appelant : c'est cette
 * boucle-là qui pendrait, et un plancher qu'un appelant peut oublier n'en est pas
 * un.
 */
const SOUS_PAS_MIN = 0.5

/**
 * LA DÉCOUPE N'EST EXACTE QUE SUR UNE TRAVERSÉE **PLEINE** — la règle unique, et
 * ce qu'elle remplace.
 *
 * ⚠️ POURQUOI UNE SEULE RÈGLE, APRÈS QUATRE CORRECTIFS À LA PIÈCE. Les leçons
 * n°150, 158, 160 puis 161 ont chacune fermé un cas et révélé le suivant. La
 * cause commune était sous les yeux : **T2 ne coupe pas, il RECONSTRUIT.** Il pose
 * un point de ruban par point du tracé — décalé de `mid · r`, rétréci de
 * `half · r` — et `tessellateStroke` lisse une SPLINE à travers eux. Entre deux
 * points, la forme rendue est donc DEVINÉE, et elle n'a aucune raison de suivre
 * la bande. Ce n'est exact que dans un seul cas : quand chaque section mordue est
 * PLEINE, c'est-à-dire quand le point disparaît tout entier et que la coupe est
 * PLATE. Décision prise avec Reda le 2026-09-18 : on arrête de reboucher trou par
 * trou, on autorise la découpe là où elle est exacte et on garde la BANDE partout
 * ailleurs — la bande EST l'aperçu, donc le geste rend au pixel ce qu'il montrait.
 *
 * LES MESURES QUI ONT CONDUIT LÀ, toutes sur le Stylo technique 25 à 8
 * subdivisions, pas 70 px :
 *  - **l'embout rond** (17/09 au soir) : 14 positions sur 24 rendaient
 *    `materialisee: true` en retirant **0 px** d'encre, le survivant reprenant le
 *    rayon plein au point 0 et rebouchant la morsure ;
 *  - **le biseau en biais** (18/09, le N du tag) : traversée à 20°, encre retirée
 *    presque juste mais **453 à 482 px rongés HORS de la bande et 572 à 590 px
 *    rebouchés DEDANS** pour une aire de 1122 — la forme est fausse quand
 *    l'intervalle se DÉPLACE d'un point au suivant ;
 *  - **la rampe** (18/09, capture de Reda) : un survivant dont un point porte un
 *    intervalle partiel et dont le voisin est libre 70 px plus loin interpole son
 *    rayon et son offset sur tout le segment — l'encre part **à 130 px du geste**,
 *    « un endroit a été effacé alors que la gomme ne passait pas dessus ».
 *
 * ⚠️ ET LA QUANTITÉ D'ENCRE AVAIT MENTI : le frôlement de 80 px rendait 86 à 92 %
 * de ce que l'aperçu promettait, ce qui l'avait fait classer « fidèle ». C'est une
 * mesure de FORME qui décide — l'encre rongée hors de la bande, l'encre rebouchée
 * dedans — jamais un total (leçon n°122).
 *
 * ⚠️ CE QUE CETTE RÈGLE FAIT BASCULER, VOLONTAIREMENT, ET C'EST L'ARBITRAGE :
 * trois gestes que le moteur découpait passent à la bande — le cas 5ter (la gomme
 * qui LONGE un bord), et les deux peignes. Ils avaient été mesurés à l'époque de
 * la « règle large » (`banc:gomme-destructive` rendait alors 65 OK · 3 KO) et
 * c'est ce qui l'avait fait écarter. Le verdict a changé parce que le critère a
 * changé : pixel-identiques à la bande, ils coûtent une bande vivante de plus au
 * document, et ça vaut mieux qu'une forme devinée. La dette est écrite, pas
 * ignorée.
 *
 * ═══ (1) L'EMBOUT ROND MORDU EN PARTIE — il survit à la règle unique ═══
 *
 * `rubansDepuisSections` redonne le RAYON PLEIN à chaque ruban au point 0 d'un
 * trait à `capStart` (et au point n−1 à `capEnd`) : « la moitié d'un embout rond
 * n'est pas exprimable en rubans ». Juste pour le LASSO, faux pour la GOMME.
 *
 * Il lui faut sa propre condition parce qu'une morsure posée DANS le disque mais
 * AU-DELÀ du point 0 n'a **aucune section** — T1 n'interroge que les points, le
 * sous-échantillonnage ne travaille qu'ENTRE deux points. `mordus 0`,
 * `refus null`, rien n'était posé : le non-événement de la n°150, version cap.
 * C'est aussi pourquoi ce verdict participe à la décision « mord / ne mord pas »
 * chez l'appelant.
 *
 * ═══ (2) TOUTE SECTION PARTIELLE ═══
 *
 * Non vide, et ni `[−1, 1]` à UN PIXEL près (cf. `sectionPleine`, dont la
 * tolérance est annoncée en px et non en fraction de rayon) ni le `[0, 0]` d'un
 * rayon nul. Ni le pas, ni la densité, ni les voisins n'entrent dans la décision : c'est ce qui rend la règle
 * tenable, et c'est tout le sujet du changement de cap.
 *
 * COÛT : `bordCoupeDisque` deux fois — O(sommets du contour), le prix d'UN point
 * de T1, qui en paie déjà un PAR point — puis O(points) sans balayage de polygone.
 * Rien qui demande un budget. Au RELÂCHÉ seulement, jamais au `pointermove`, et
 * sans une allocation.
 *
 * CONDITION SUFFISANTE DE MORSURE, PAS NÉCESSAIRE — elle sert à REFUSER un geste,
 * jamais à en découper un.
 */
export function morsurePartielleInfidele(
  baked: Float32Array,
  sections: SectionTransverse[],
  poly: number[],
  capStart: boolean,
  capEnd: boolean,
): 'embout' | 'partielle' | null {
  const n = baked.length / 3
  if (n < 1 || poly.length < 6) return null
  // ── (1) L'EMBOUT ROND ENTAMÉ. Aux BOUTS VRAIS seulement : un bout déjà coupé
  //    (`capStart === false`) n'a pas de disque, donc rien à reboucher.
  if (capStart && capEntame(baked, 0, poly)) return 'embout'
  // `(n > 1 || !capStart)` et non `n > 1` : à n === 1 les deux bouts sont le MÊME
  // point, et T2 y calcule `capRond = capStart || capEnd` — sans cette clause, un
  // trait d'un seul point à bout de DÉPART coupé et bout de FIN rond passait au
  // travers. (Garde adverse.)
  if (capEnd && (n > 1 || !capStart) && capEntame(baked, n - 1, poly)) return 'embout'
  // ⚠️ L'INVARIANT D'ALIGNEMENT, VÉRIFIÉ et pas supposé — mais il ne rend PAS ici
  // le verdict sûr que `bandeInvisibleAT1` rend sur la même désynchronisation :
  // celle-ci répond déjà `true` pour les mêmes arguments, donc l'appelant unique a
  // refusé AVANT d'arriver ici. Inventer une cause géométrique sur des sections
  // qui ne viennent pas de ce tracé serait une cause FAUSSE (n°64) ; on se tait
  // sur (2) et on garde le verdict de (1), qui ne lit pas `sections`.
  if (sections.length !== n) return null
  // ── (2) TOUTE SECTION PARTIELLE.
  for (let i = 0; i < n; i++) {
    const sec = sections[i]!
    if (sec.length === 0) continue
    // Rayon NUL (la pointe d'un fuseau, `[0, 0]`) : T2 la prend ENTIÈRE et ne
    // déplace rien (`mid · r` = `half · r` = 0) — la coupe y reste plate.
    if (!(baked[i * 3 + 2]! > 0)) continue
    if (!sectionPleine(sec, baked[i * 3 + 2]!)) return 'partielle'
  }
  return null
}

/**
 * LA SECTION EST-ELLE PLEINE — le point tout entier pris, donc ABSENT du
 * survivant, donc aucun point de ruban décalé ?
 *
 * ⚠️ LA TOLÉRANCE EST ANNONCÉE EN PIXELS, PAS EN `u`, et c'est la classe n°1 du
 * protocole prise en flagrant délit. `u` est une FRACTION DE RAYON, sans
 * dimension : un `1e-9` y vaut zéro tolérance en pixels, et une traversée
 * inclinée d'un degré sur un tracé dense ouvre une fenêtre de partialité de
 * `2 · r · tan(1°)` — le geste était refusé pour un quatre-millième de pixel.
 *
 * `δ = min(0,5 ; 1 / r)` : le second membre vaut **1 px de dessin** une fois
 * reporté par `δ · r`, du même ordre que le `< 0,75 px` que `segmentsFor`
 * s'autorise sur la silhouette et que les 10 % d'aire que le banc laisse au
 * liseré. Le plafond de 0,5 borne les rayons inférieurs à 2 px, où « 1 px » vaudrait
 * plus que la moitié de la largeur et rendrait toute section pleine.
 *
 * ⚠️ LE RAYON NUL EST PORTÉ ICI, ET PAS PAR L'APPELANT. À rayon nul — la pointe
 * d'un fuseau, et c'est le cas NOMINAL puisque `bakeRadius` stocke le rayon sans
 * plancher — T1 rend `[0, 0]`, qui signifie « ce point est pris, sur une largeur
 * nulle » : T2 le prend ENTIER et ne déplace rien (`mid · r` = `half · r` = 0),
 * donc la coupe y reste plate. C'est bien une section PLEINE, et la formule
 * ci-dessus ne le dirait pas (`1 / 0` donne l'infini, `δ` retombe sur 0,5, et
 * `[0, 0]` échoue aux deux bornes). L'appelant a beau tenir le même garde, une
 * fonction qui dépend de son unique appelant pour être vraie devient fausse au
 * second (n°148 : un garde se pilote par le CONTRAT, pas par le contexte d'appel).
 */
function sectionPleine(sec: SectionTransverse, r: number): boolean {
  return sec.length === 2 && intervallePlein(sec[0]!, sec[1]!, r)
}

/** Le cœur de `sectionPleine`, sur un intervalle NU — pour que la frontière que
 * T2 bissecte entre deux points (`frontiereFenetre`) soit jugée par la MÊME
 * tolérance que les sections de T1, et pas par une seconde (n°66/94). */
function intervallePlein(a: number, b: number, r: number): boolean {
  if (!(r > 0)) return true
  const d = Math.min(0.5, 1 / r)
  return a <= -1 + d && b >= 1 - d
}

/**
 * LE DÉBORD D'UN POINT INTÉRIEUR AU-DELÀ D'UN BOUT — de combien (px du repère
 * de `baked`) son disque dépasse celui du bout le plus exposé :
 * `r_i − |p_i − p_bout| − r_bout`, le pire des deux bouts. Négatif ou nul : le
 * disque tient dans ce que T1/T2 voient (sections en travers de l'axe, et le
 * disque d'embout que `capEntame` garde).
 *
 * ⚠️ POURQUOI CE N'EST PAS UN CAS D'ÉCOLE. T1 n'échantillonne l'encre que par des
 * sections PERPENDICULAIRES à l'axe, aux points ; au-delà d'un bout, seul le
 * disque d'embout est vu. Un disque intérieur qui passe au-delà de ce bout est
 * donc de l'encre que ni la découpe ni le contour de bande ne représentent :
 *  - le TAP fini (A28) : son corps est une paire doublée de rayon plein sur une
 *    corde de ~0,75 px entre deux bouts de rayon nul — débord de presque tout le
 *    rayon ; une gomme en travers de la corde prenait toutes les sections et
 *    AVALAIT la touche entière (garde, 30/09 : 154 px² hors bande perdus sur un
 *    tap de Fusain 20) ;
 *  - le DÉPART d'un trait effilé tracé lentement, AVANT A28 déjà : le premier
 *    échantillon retenu porte le rayon plein à quelques px du point de pose
 *    (mesuré jusqu'à 11 px au Pinceau souple 30).
 * D'où un seuil en tolérance (cf. les appelants), jamais « > 0 » : le second cas
 * ferait refuser un geste de gomme sur trois.
 *
 * Distance EUCLIDIENNE au bout, pas longueur d'arc : l'arc la majore, donc
 * sous-estimerait le débord d'un départ courbe. O(n), sans allocation.
 */
function debordEn(baked: Float32Array, i: number, n: number): number {
  const x = baked[i * 3]!
  const y = baked[i * 3 + 1]!
  const r = baked[i * 3 + 2]!
  const d0 = r - Math.hypot(x - baked[0]!, y - baked[1]!) - baked[2]!
  const k = (n - 1) * 3
  const d1 = r - Math.hypot(x - baked[k]!, y - baked[k + 1]!) - baked[k + 2]!
  return d0 > d1 ? d0 : d1
}

/** Le plus grand débord des points intérieurs de `baked` (cf. `debordEn`) — 0
 * pour un tracé de moins de trois points, qui n'a pas d'intérieur. */
export function debordDesBouts(baked: Float32Array): number {
  const n = baked.length / 3
  let m = 0
  for (let i = 1; i < n - 1; i++) {
    const d = debordEn(baked, i, n)
    if (d > m) m = d
  }
  return m
}

/**
 * UNE FRONTIÈRE ENTAME-T-ELLE UN DISQUE QUI DÉBORDE UN BOUT de plus de `tol` ?
 *
 * `fermee` : un polygone (contour de bande, lasso) — ENTAMÉ au sens de
 * `bordCoupeDisque`, un bord dans le disque (ni dedans tout entier, ni dehors
 * tout entier) ; sinon une polyligne OUVERTE (la lame), qui entame un disque dès
 * qu'un de ses segments passe à moins du rayon. Un disque tout entier dans la
 * bande part avec elle, bout compris (un débord positif le fait CONTENIR le
 * disque du bout) : rien à refuser.
 *
 * CONDITION SUFFISANTE de refus (« dans le doute, la bande »), jamais une
 * découpe. `tol` est dans le repère de `baked` : c'est à l'appelant d'y ramener
 * sa tolérance en px d'écran (n°50).
 *
 * `paires` : ne regarder que les points DOUBLÉS — un jumeau aux mêmes
 * coordonnées juste avant ou juste après, c'est-à-dire l'échantillon de plateau
 * d'un trait COURT (A28). `getStrokePoints` ne rend jamais deux points confondus,
 * donc un trait ordinaire n'en porte aucun : sous ce drapeau, son départ bombé
 * (débord préexistant, constat A39) est laissé au comportement d'avant.
 */
export function disqueDebordantEntame(
  baked: Float32Array,
  frontiere: number[],
  fermee: boolean,
  tol: number,
  paires = false,
): boolean {
  const n = baked.length / 3
  if (n < 3 || frontiere.length < 4) return false
  for (let i = 1; i < n - 1; i++) {
    if (paires && !(jumeau(baked, i, i - 1) || jumeau(baked, i, i + 1))) continue
    if (!(debordEn(baked, i, n) > tol)) continue
    const cx = baked[i * 3]!
    const cy = baked[i * 3 + 1]!
    const r = baked[i * 3 + 2]!
    if (fermee ? bordCoupeDisque(cx, cy, r, frontiere) : ligneCoupeDisque(cx, cy, r, frontiere)) return true
  }
  return false
}

/** Les points `i` et `j` de `baked` sont-ils CONFONDUS (mêmes coordonnées, au
 * bit) ? C'est la marque de la paire doublée du plateau (A28). */
function jumeau(baked: Float32Array, i: number, j: number): boolean {
  return baked[i * 3] === baked[j * 3] && baked[i * 3 + 1] === baked[j * 3 + 1]
}

/** Une polyligne OUVERTE passe-t-elle à moins de `r` du centre ? Le pendant de
 * `bordCoupeDisque` sans l'arête de fermeture. */
function ligneCoupeDisque(cx: number, cy: number, r: number, ligne: number[]): boolean {
  const r2 = r * r
  for (let i = 2; i + 1 < ligne.length; i += 2) {
    const x0 = ligne[i - 2]!
    const y0 = ligne[i - 1]!
    const dx = ligne[i]! - x0
    const dy = ligne[i + 1]! - y0
    const l2 = dx * dx + dy * dy
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((cx - x0) * dx + (cy - y0) * dy) / l2)) : 0
    const px = x0 + dx * t - cx
    const py = y0 + dy * t - cy
    if (px * px + py * py < r2) return true
  }
  return false
}

/** LE DISQUE D'EMBOUT du point `i` est-il ENTAMÉ par le polygone ? Rayon nul (le
 * fuseau d'un bout effilé, cas NOMINAL du Pinceau) : aucun disque, rien à
 * reboucher, rien à refuser. */
function capEntame(baked: Float32Array, i: number, poly: number[]): boolean {
  const r = baked[i * 3 + 2]!
  if (!(r > 0)) return false
  return bordCoupeDisque(baked[i * 3]!, baked[i * 3 + 1]!, r, poly)
}

// ————————————————————— T7 : LA BANDE DE GOMME EN POLYGONE —————————————————————

/**
 * SEGMENTS D'UN DEMI-TOUR D'EMBOUT, pour le contour d'une bande.
 *
 * 12 — donc un demi-cercle en 12 cordes, soit 15° par corde. L'erreur de flèche
 * d'une corde vaut `r · (1 − cos(θ/2))` = **0,85 % du rayon** : sur la plus
 * grosse gomme du projet (rayon 200 px de dessin) c'est 1,7 px de dessin, et
 * c'est le MÊME ordre que ce que le tessellateur s'autorise pour la silhouette
 * rendue (`segmentsFor` vise < 0,75 px APPARENT, à un détail qui dépend du
 * zoom). Ce n'est pas un réglage : c'est la valeur qui rend l'écart de contour
 * inférieur à l'écart de rendu que le moteur accepte déjà par ailleurs — un
 * contour plus fin que le rendu ne servirait à rien, un contour plus grossier se
 * verrait.
 */
const EMBOUT_SEGMENTS = 12

/**
 * LE CONTOUR D'UNE BANDE — un tracé baké (x, y, RAYON) rendu en POLYGONE fermé.
 *
 * ═══ POURQUOI CETTE FONCTION EXISTE (T7) ═══
 *
 * Toute la machine de découpe transverse (T1→T5) prend un POLYGONE de coupe :
 * `sectionsTransverses`, `rubansDepuisSections`, la condition de faisabilité, le
 * garde. La gomme destructive doit couper selon une BANDE — un tracé épais. Deux
 * routes s'offraient :
 *
 * 1. généraliser toute la chaîne sur une « région » abstraite (polygone OU
 *    bande), avec trois primitives à réécrire pour la bande (`pointInPoly`,
 *    `disqueTouchePoly`, `segPolyCrossings`) ;
 * 2. rendre la bande SOUS FORME DE POLYGONE, et ne toucher à rien d'autre.
 *
 * **La 2 est choisie, et ce n'est pas de la paresse.** La route 1 duplique la
 * décision de coupe en deux implémentations qui doivent rester d'accord pour
 * toujours — c'est le mode d'erreur n°66/94 (les jumeaux qui divergent), celui
 * qui a coûté 427 px d'encre à la lame trois heures plus tôt. La route 2 garde
 * **une seule** géométrie de coupe, déjà mesurée, déjà gardée, déjà bornée.
 *
 * ═══ CE QUE LE CONTOUR EST, EXACTEMENT ═══
 *
 * Le bord gauche parcouru dans le sens du tracé, un demi-tour d'embout, le bord
 * droit parcouru à l'envers, un demi-tour d'embout. Les normales viennent de
 * `normaleEn` — LA MÊME que celle qui décide des sections, donc les deux
 * lectures de « en travers de quoi ? » ne peuvent pas diverger.
 *
 * ⚠️ CE QU'IL N'EST PAS : l'union exacte des capsules. Sur un virage dont le
 * rayon de courbure passe SOUS le rayon de la bande, le bord intérieur se
 * REPLIE et le polygone s'auto-intersecte. C'est le risque n°1 du dossier,
 * assumé et borné : sur un virage très serré, la gomme laisse un îlot d'encre
 * au creux du virage au lieu de tout manger. **C'est un défaut de MOINS-manger,
 * jamais de plus-manger** — et cette asymétrie-là est la seule qui soit
 * acceptable pour un geste destructif.
 *
 * ═══ POURQUOI LE PLUS-MANGER EST IMPOSSIBLE — la démonstration, et elle ne
 *     passe PAS par la parité ═══
 *
 * ⚠️ J'avais écrit ici que `pointInPoly` répondait « par la règle pair-impair ».
 * **C'est faux, et la règle annoncée aurait été un BUG** : `pointInPoly` est un
 * test de NOMBRE D'ENROULEMENT (`wn++/wn--` selon le sens de l'arête, verdict
 * `wn !== 0`). En pair-impair, un geste de gomme qui CROISE SON PROPRE TRAJET —
 * un X, un gribouillis, le geste le plus banal qui soit — double-couvrirait la
 * zone du croisement, qui compterait alors DEHORS : la gomme y laisserait un
 * losange d'encre intacte. L'enroulement, lui, y rend `wn = 2` → mangé. Le code
 * avait raison, le commentaire décrivait un autre algorithme. (Constat de la
 * garde adverse « géométrie », qui a aussi fourni la démonstration ci-dessous.)
 *
 * La sécurité de cette tranche tient donc sur trois faits, et elle vaut pour
 * TOUTE géométrie — pas seulement pour les quatre que l'auto-test balaie :
 *
 * 1. **chaque sommet du polygone est dans le disque de son point générateur** :
 *    `normaleEn` NORMALISE sa sortie, donc l'offset `p_i ± n_i · r_i` est à
 *    distance EXACTEMENT `r_i` de `p_i` ; les points d'embout sont SUR le
 *    cercle du bout ; et au rebroussement on reprend la normale précédente
 *    (unitaire) — jamais un onglet de miter allongé, qui lui sortirait ;
 * 2. **chaque corde entre deux sommets consécutifs reste dans la capsule des
 *    deux disques** — un segment de l'enveloppe convexe de deux disques est
 *    inclus dans leur capsule ;
 * 3. **le polygone se contracte sur la ligne centrale sans sortir de la bande**
 *    (bord gauche à l'aller, bord droit au retour, embouts vers leurs bouts).
 *
 * Tout point HORS de l'union des capsules a donc un enroulement NUL, et
 * `pointInPoly` le dit dehors : **le plus-manger est impossible par
 * construction**, replis, auto-croisements et rayons variables compris. Et le
 * « repli compté dehors » du virage serré n'est pas une affaire de parité — la
 * boucle du bord intérieur s'y enroule en sens INVERSE, donc s'annule (+1/−1).
 * Quand un repli s'enroule dans le MÊME sens, il compte dedans, ce qui est alors
 * géométriquement juste. C'est pourquoi le cas du virage serré ne montre que
 * 7 désaccords et pas une zone entière.
 */
export function contourDeBande(baked: Float32Array): number[] {
  const n = baked.length / 3
  const out: number[] = []
  if (n < 1) return out
  const nr = new Float64Array(2)
  // UN SEUL POINT : la bande est un disque. Un polygone à 2 × EMBOUT_SEGMENTS
  // côtés le dit exactement, et le reste de la fonction n'a pas de sens ici.
  if (n === 1) {
    const cx = baked[0]!
    const cy = baked[1]!
    const r = baked[2]!
    if (!(r > 0)) return out
    const m = 2 * EMBOUT_SEGMENTS
    for (let k = 0; k < m; k++) {
      const a = (2 * Math.PI * k) / m
      out.push(cx + r * Math.cos(a), cy + r * Math.sin(a))
    }
    return out
  }
  // Les normales, calculées UNE fois : elles servent au bord gauche puis au
  // bord droit, et les recalculer serait deux lectures de la même géométrie.
  const nx = new Float64Array(n)
  const ny = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    if (normaleEn(baked, i, n, nr)) {
      nx[i] = nr[0]!
      ny[i] = nr[1]!
    } else {
      // Rebroussement ou points confondus : `normaleEn` refuse, et il a raison
      // — aucune direction transverse n'a de sens ici. On reprend la normale du
      // point PRÉCÉDENT (celle du suivant n'est pas encore connue) plutôt que
      // d'en inventer une : le contour y fait un embout local, ce qui est
      // exactement ce qu'un rebroussement est.
      nx[i] = i > 0 ? nx[i - 1]! : 0
      ny[i] = i > 0 ? ny[i - 1]! : 1
    }
  }
  const bord = (signe: number, deb: number, fin: number, pas: number): void => {
    for (let i = deb; pas > 0 ? i <= fin : i >= fin; i += pas) {
      const r = baked[i * 3 + 2]!
      out.push(baked[i * 3]! + signe * nx[i]! * r, baked[i * 3 + 1]! + signe * ny[i]! * r)
    }
  }
  /**
   * LE DEMI-TOUR D'EMBOUT au point `i`, à partir de l'angle du bord d'où l'on
   * arrive.
   *
   * ⚠️ LE SENS EST FIXÉ, PAS DÉDUIT — et c'est une correction payée par la
   * mesure. J'avais d'abord calculé l'écart entre les deux angles de bord en le
   * ramenant dans (−π, π] : sur une bande DROITE cet écart vaut EXACTEMENT ±π,
   * la normalisation choisit alors le mauvais côté, et l'arc repart À L'INTÉRIEUR
   * de la bande. L'auto-test l'a dit tout de suite — 702 désaccords sur 3 729
   * sondes, dont 598 LOIN du bord — là où un liseré en aurait donné zéro.
   *
   * `normaleEn` rend `(−ty, tx)`, c'est-à-dire la tangente tournée d'un quart de
   * tour DIRECT. Tourner de −π/2 depuis `+n` redonne donc `+t`, et de −π redonne
   * `−n` : **l'arc de fin se balaie dans le sens HORAIRE**, en passant par la
   * tangente, c'est-à-dire par l'extérieur. Au départ on arrive par `−n` et le
   * même balayage horaire passe par `−t`, l'extérieur de l'autre bout. Un seul
   * sens pour les deux embouts, et il se démontre au lieu de se deviner.
   */
  const embout = (i: number, de: number): void => {
    const r = baked[i * 3 + 2]!
    if (!(r > 0)) return // rayon nul : le fuseau d'un bout effilé, pas d'arc
    const cx = baked[i * 3]!
    const cy = baked[i * 3 + 1]!
    for (let k = 1; k < EMBOUT_SEGMENTS; k++) {
      const a = de - (Math.PI * k) / EMBOUT_SEGMENTS
      out.push(cx + r * Math.cos(a), cy + r * Math.sin(a))
    }
  }
  const ang = (i: number, signe: number): number => Math.atan2(signe * ny[i]!, signe * nx[i]!)
  bord(1, 0, n - 1, 1)
  embout(n - 1, ang(n - 1, 1))
  bord(-1, n - 1, 0, -1)
  embout(0, ang(0, -1))
  return out
}

/**
 * LA VÉRITÉ EXACTE, pour l'auto-test de `contourDeBande` : le point est-il dans
 * l'UNION DES CAPSULES du tracé ?
 *
 * C'est l'oracle, et il n'a pas d'appelant en production : la production coupe
 * par le POLYGONE (une seule géométrie de coupe, cf. `contourDeBande`). Il
 * existe pour que l'écart entre le polygone et la vérité soit MESURÉ et
 * ANNONCÉ, au lieu d'être supposé petit.
 */
export function dansLaBande(baked: Float32Array, px: number, py: number): boolean {
  const n = baked.length / 3
  for (let i = 0; i < n; i++) {
    const cx = baked[i * 3]!
    const cy = baked[i * 3 + 1]!
    const r = baked[i * 3 + 2]!
    if (i + 1 < n) {
      const dx = baked[(i + 1) * 3]! - cx
      const dy = baked[(i + 1) * 3 + 1]! - cy
      const len2 = dx * dx + dy * dy
      let t = len2 > 0 ? ((px - cx) * dx + (py - cy) * dy) / len2 : 0
      if (t < 0) t = 0
      else if (t > 1) t = 1
      const rr = r + (baked[(i + 1) * 3 + 2]! - r) * t
      const ex = px - (cx + dx * t)
      const ey = py - (cy + dy * t)
      if (ex * ex + ey * ey <= rr * rr) return true
    } else {
      const ex = px - cx
      const ey = py - cy
      if (ex * ex + ey * ey <= r * r) return true
    }
  }
  return false
}

/**
 * UN SOMMET DU POLYGONE EST-IL DANS L'ENCRE du tracé baké (union des capsules) ?
 *
 * Le filet de la règle « jamais moins effacé que l'aperçu » (tranche 4c) : T1
 * n'interroge le polygone qu'aux points du tracé, le sous-échantillonnage entre
 * deux points s'arrête à `SOUS_PAS_MIN` — une bande posée DANS l'encre d'un trait
 * fortement grossi ne touche ni l'un ni l'autre, et le geste était un
 * non-événement. Ce test ne sait pas DÉCOUPER : il dit seulement « la bande mord
 * cette encre », pour que l'appelant refuse (la bande reste). Même capsule que
 * `dansLaBande`, avec un écrémage par la bbox du polygone : O(sommets) sur les
 * seuls segments qui la rencontrent, au relâché.
 */
export function sommetDansEncre(baked: Float32Array, poly: number[]): boolean {
  const n = baked.length / 3
  if (n < 1 || poly.length < 2) return false
  let px0 = Infinity
  let py0 = Infinity
  let px1 = -Infinity
  let py1 = -Infinity
  for (let k = 0; k < poly.length; k += 2) {
    px0 = Math.min(px0, poly[k]!)
    px1 = Math.max(px1, poly[k]!)
    py0 = Math.min(py0, poly[k + 1]!)
    py1 = Math.max(py1, poly[k + 1]!)
  }
  for (let i = 0; i < n; i++) {
    const ax = baked[i * 3]!
    const ay = baked[i * 3 + 1]!
    const ar = baked[i * 3 + 2]!
    // Le DERNIER point n'ouvre une capsule que s'il est seul : sinon son disque
    // est déjà le bout (t = 1) de la capsule précédente.
    if (i + 1 === n && n > 1) break
    const j = i + 1 < n ? i + 1 : i
    const bx = baked[j * 3]!
    const by = baked[j * 3 + 1]!
    const br = baked[j * 3 + 2]!
    const rm = ar > br ? ar : br
    if (Math.max(ax, bx) + rm < px0 || Math.min(ax, bx) - rm > px1) continue
    if (Math.max(ay, by) + rm < py0 || Math.min(ay, by) - rm > py1) continue
    const dx = bx - ax
    const dy = by - ay
    const len2 = dx * dx + dy * dy
    for (let k = 0; k < poly.length; k += 2) {
      const qx = poly[k]!
      const qy = poly[k + 1]!
      let t = len2 > 0 ? ((qx - ax) * dx + (qy - ay) * dy) / len2 : 0
      if (t < 0) t = 0
      else if (t > 1) t = 1
      const rr = ar + (br - ar) * t
      const ex = qx - (ax + dx * t)
      const ey = qy - (ay + dy * t)
      if (ex * ex + ey * ey < rr * rr) return true
    }
  }
  return false
}

// ————————————————————————— T2 : DES SECTIONS AUX RUBANS —————————————————————————

/**
 * Un ruban issu de la découpe transverse : des triplets (x, y, rayon) BAKÉS
 * dans le repère du trait — c'est-à-dire exactement un `StrokeRec` en devenir,
 * le format que `splitStroke` consomme (arbitrage D, `docs/decoupe-transverse.md` :
 * le morceau coupé dans la largeur RESTE un ruban, jamais un polygone).
 */
export interface RubanTransverse {
  points: Float32Array
  /** Ce ruban est-il DANS le polygone de sélection ? */
  inside: boolean
  capStart: boolean
  capEnd: boolean
  /**
   * LE PLAN DE COUPE, qui voyage avec le ruban (`BrushOptions.cutStartDir`) —
   * la NORMALE DE L'ARÊTE DU LASSO qui a fait cette frontière, orientée dans le
   * sens du tracé, en px de dessin et dans le repère de `baked` (donc celui de
   * `points`). À défaut d'arête utilisable, la TANGENTE DU PARENT : c'est
   * `planFrontiere` qui choisit, et c'est là qu'est écrit le pourquoi.
   *
   * Elle n'est renseignée que là où le bout est une VRAIE coupure : un ruban qui
   * s'arrête sur un bout à embout ROND du trait n'a aucun plan à porter, et le
   * tessellateur ne le lirait pas (il n'y tranche pas). Un bout du trait qui
   * était DÉJÀ une coupure, lui, reçoit le plan que le parent PORTAIT
   * (`planTrait0`/`planTraitN`, lus sur sa brosse) — jamais une devinette
   * refaite sur sa géométrie, cf. `tangenteBout`.
   *
   * ⚠️ L'INVARIANT « LES DEUX CÔTÉS D'UNE MÊME COUPURE SONT TRANCHÉS PAR LA MÊME
   * DROITE » (le bloc `netCut` en fait sa raison d'être) est tenu par
   * l'APPARIEMENT explicite des deux côtés, et par rien d'autre. TROIS
   * constructions ont été écrites ici avant, et les trois ont été mesurées
   * fausses par une revue — c'est la seule raison pour laquelle ce paragraphe
   * cite une grandeur de banc :
   *
   *  1. « les deux rubans naissent au même point, sur le MÊME segment » — faux :
   *     sur une coupe OBLIQUE, le pris APPARAÎT et le reste DISPARAÎT à des
   *     abscisses différentes, c'est la définition d'une coupe oblique ;
   *  2. la même chose MÉMOÏSÉE par point — sans garantie, pour la même raison ;
   *  3. « les deux frontières sont faites par la MÊME ARÊTE, donc l'identité
   *     d'arête suffit » — faux dès qu'UN côté ne trouve AUCUNE arête : sa
   *     bissection retombe sur son repli (T1 pose la section à la normale
   *     CENTRÉE, la bissection à celle DU SEGMENT), l'autre côté monte à l'arête,
   *     et l'écart mesuré était de **28,3°** sur un arc à peine courbe, contre
   *     **0,95°** avec la tangente des deux côtés. Un trou d'un seul côté suffit.
   *
   * CE QUI LE TIENT AUJOURD'HUI : `apparier` (dans `rubansDepuisSections`) relie
   * les deux frontières d'une coupure et donne le plan trouvé au côté qui n'a
   * rien trouvé. LA GRANDEUR QUE LE BANC VERROUILLE est l'écart entre les deux
   * plans d'une même coupure, mesuré en SINUS : `banc:plans-coupe` cas 16, sur
   * deux géométries dont celle de la revue. Seule l'ORIENTATION du vecteur reste
   * locale à chaque côté, et c'est sain : chaque morceau garde la matière de SON
   * côté de la même droite.
   */
  dirStart?: [number, number]
  dirEnd?: [number, number]
  /**
   * LA BORNE D'ERREUR DE SES FRONTIÈRES PARTIELLES, en px du repère LOCAL — 0 si
   * toutes sont pleines. À une frontière bissectée dont l'intervalle n'est PAS
   * plein (`sectionPleine`), le ruban passe du dernier point plein au point de
   * frontière par un coin DEVINÉ, et toute l'erreur de forme tient dans ce coin.
   *
   * Pour la GOMME (`gomme`), deux points changent, et c'est ce qui rend la borne
   * vraie : le point PLEIN du début de transition est posé (le coin ne couvre
   * plus que la transition), et le point de frontière est RECENTRÉ sur l'axe.
   * Laissé au bord du trait, il mangeait l'arc du tranchage net (la fenêtre se
   * mesure en arc depuis le bout) et des disques d'axe plus lointains
   * débordaient le plan sans être tranchés — l'embout qui effleure, A13.
   * Borne = le plus grand de la TRANSITION et du DEMI-SEGMENT de grille : le
   * lissage de la ligne centrale arrondit chaque sommet, rayon compris, depuis le
   * milieu du segment voisin (round 2, mesuré par rastérisation du tessellateur).
   * Une frontière PLEINE compte le jeu de sa bissection (pas / 32). Hors gomme, la
   * borne garde le décalage latéral (le lasso et la lame ne la lisent pas).
   */
  frontiereFenetre?: number
  /** Le mécanisme qui fixe cette borne — la gomme nomme son refus par lui : trois
   * défauts distincts ne doivent pas sortir sous une même cause, fausse pour deux
   * d'entre eux (n°64 ; une traversée perpendiculaire n'a rien de « partiel »). */
  frontiereCause?: CauseFrontiere
}

/** `transition` : transition ou demi-segment d'une frontière PARTIELLE ;
 * `bissection` : jeu de la bissection d'une frontière PLEINE (pas / 32) ;
 * `lisere` : liseré toléré par T1, porté par un point de grille (borne infinie). */
export type CauseFrontiere = 'transition' | 'bissection' | 'lisere'

/**
 * Section transverse d'un point INTERPOLÉ le long du segment (i−1 → i), à la
 * normale DU SEGMENT (fixe le long de lui). C'est l'instrument de la bissection
 * de frontière : entre deux points de grille, où exactement l'intervalle
 * apparaît-il ?
 *
 * `ivJ` reçoit, POUR CHAQUE BORNE de `iv` et dans le même ordre, l'ARÊTE du
 * polygone qui l'a produite — ou `−1` quand la borne est un BOUT DE SECTION
 * (`u = ±1`), c'est-à-dire le bord du trait et non le lasso. C'est de là que
 * `planFrontiere` tire le plan de coupe : l'arête est une identité, pas une
 * proximité. ⚠️ Cette identité ne suffit PAS à accorder les deux côtés d'une
 * même coupure — un côté peut n'élire AUCUNE arête (mesuré : 28,3° d'écart,
 * cf. `RubanTransverse.dirStart`, construction n°3). C'est `apparier` qui les
 * accorde, en donnant le plan trouvé au côté qui n'a rien trouvé.
 */
function sectionSegmentAu(
  baked: Float32Array,
  i: number,
  tt: number,
  poly: number[],
  iv: number[],
  ivJ: number[],
): void {
  iv.length = 0
  ivJ.length = 0
  const ax0 = baked[(i - 1) * 3]!
  const ay0 = baked[(i - 1) * 3 + 1]!
  const ar0 = baked[(i - 1) * 3 + 2]!
  const bx0 = baked[i * 3]!
  const by0 = baked[i * 3 + 1]!
  const br0 = baked[i * 3 + 2]!
  const cx = ax0 + (bx0 - ax0) * tt
  const cy = ay0 + (by0 - ay0) * tt
  const r = ar0 + (br0 - ar0) * tt
  if (!(r > 0)) return
  let tx = bx0 - ax0
  let ty = by0 - ay0
  const len = Math.hypot(tx, ty)
  if (len < 1e-9) return
  tx /= len
  ty /= len
  const nx = -ty
  const ny = tx
  const sax = cx - nx * r
  const say = cy - ny * r
  const sbx = cx + nx * r
  const sby = cy + ny * r
  const nc = segPolyCrossings(sax, say, sbx, sby, poly)
  let t0 = 0
  // `j0` suit `t0` comme `segJs` suit `segTs` : la borne BASSE du sous-intervalle
  // courant vient du croisement précédent (`k − 1`), la HAUTE du croisement `k`.
  // Aux deux extrémités (`t = 0` et `t = 1`), la borne n'est pas une arête du
  // lasso mais le bord du trait : `−1`.
  let j0 = -1
  for (let k = 0; k <= nc; k++) {
    const t1 = k < nc ? segTs[k]! : 1
    const j1 = k < nc ? segJs[k]! : -1
    if (t1 > t0) {
      const tm = (t0 + t1) / 2
      if (pointInPoly(sax + (sbx - sax) * tm, say + (sby - say) * tm, poly)) {
        iv.push(2 * t0 - 1, 2 * t1 - 1)
        ivJ.push(j0, j1)
      }
    }
    t0 = t1
    j0 = j1
  }
}

/** COMPLÉMENT d'un jeu d'intervalles sur [−1, 1], écrit dans `out`. Une seule
 * définition — la boucle de `rubansDepuisSections` et la bissection du DEHORS
 * en ont toutes deux besoin, et deux copies divergeraient (leçon n°94).
 *
 * `srcJ`/`outJ` transportent l'ARÊTE de chaque borne (cf. `sectionSegmentAu`).
 * UNE BORNE DU COMPLÉMENT EST UNE BORNE DE LA SOURCE, la même arête au même
 * endroit : c'est ce qui donne au ruban de DEHORS le même plan qu'au ruban de
 * DEDANS d'en face. Les deux sont NON OPTIONNELS et se passent `null` ensemble —
 * la boucle de `rubansDepuisSections` complémente `sections[i]`, que T1 produit
 * sans arêtes ; l'omission y est légitime, mais elle doit être ÉCRITE (même
 * raison que `planTrait0`/`planTraitN` : un paramètre facultatif se laisse
 * oublier en silence). */
function complementIv(src: number[], out: number[], srcJ: number[] | null, outJ: number[] | null): void {
  out.length = 0
  if (outJ !== null) outJ.length = 0
  let cur = -1
  let curJ = -1
  for (let k = 0; k + 1 < src.length; k += 2) {
    if (src[k]! - cur > 1e-9) {
      out.push(cur, src[k]!)
      if (outJ !== null) outJ.push(curJ, srcJ === null ? -1 : srcJ[k]!)
    }
    // `cur` ne recule pas (intervalles sources qui se chevauchent) : son arête
    // ne bouge que quand lui bouge, sans quoi elle décrirait une autre borne.
    // `Math.max` gardé tel quel — l'expression de la borne ne change pas d'un
    // ulp, seule l'arête est ajoutée à côté.
    const avant = cur
    cur = Math.max(cur, src[k + 1]!)
    if (cur !== avant) curJ = srcJ === null ? -1 : srcJ[k + 1]!
  }
  if (1 - cur > 1e-9) {
    out.push(cur, 1)
    if (outJ !== null) outJ.push(curJ, -1)
  }
}

/** Tampons de la bissection — la recherche est strictement séquentielle.
 * `ivBiss2` porte le complément quand on bissecte un ruban DEHORS. Les deux
 * `…J` portent l'arête de chaque borne, dans le même ordre. */
const ivBiss: number[] = []
const ivBiss2: number[] = []
const ivBissJ: number[] = []
const ivBiss2J: number[] = []

/** Résultat de la bissection, tampon module (hors chemin chaud, mais appelé
 * par frontière : pas d'objet neuf par appel). `t` est la borne GÉNÉREUSE ;
 * `fa`/`fb` est l'intervalle lu du CÔTÉ OÙ IL EXISTE ; `ja`/`jb` sont les ARÊTES
 * du lasso qui portent ces deux bornes (`−1` = bord du trait, pas le lasso),
 * c'est-à-dire le PLAN de cette frontière, lu par `planFrontiere`. */
const bissRes = { t: 0, fa: 0, fb: 0, ja: -1, jb: -1 }

/**
 * BISSECTION DE FRONTIÈRE le long du segment (i−1 → i) : le plus petit (ou le
 * plus grand, selon `sens`) `tt` où un intervalle chevauchant (a, b) existe.
 * Cinq itérations = la frontière à 3 % du pas de grille. C'est l'équivalent
 * transverse du point de croisement que `clipBakedByPoly` INSÈRE — mon premier
 * essai débordait d'un pas ENTIER au rayon plein, et l'oracle l'a refusé
 * (29 échantillons de sur-couverture au-delà de la zone exemptée).
 */
function bissectionFrontiere(
  baked: Float32Array,
  i: number,
  a: number,
  b: number,
  poly: number[],
  sens: 'apparition' | 'disparition',
  /** Le ruban bissecté est-il DEDANS ? `sectionSegmentAu` ne rend que les
   * intervalles INTÉRIEURS : pour un ruban DEHORS, le prédicat porte sur le
   * COMPLÉMENT. Sans ce paramètre, le bracket était INVERSÉ et le reste du
   * trait débordait À PLEINE LARGEUR dans la sélection — mesuré par la garde :
   * une langue d'encre que Reda avait entourée restait sur place au premier
   * déplacement (défaut B). */
  inside: boolean,
): void {
  // Évaluation en un `tt`, avec mémoire de l'intervalle : le point de
  // frontière doit porter l'intervalle DU CÔTÉ OÙ IL EXISTE. Ma première
  // version relisait la section À LA BORNE GÉNÉREUSE — où l'invariant de la
  // bissection venait de prouver qu'il n'y a RIEN — et le repli « largeur
  // nulle » s'armait donc SYSTÉMATIQUEMENT : chaque morceau pris se terminait
  // en POINTE au lieu d'une coupe (défaut A, masqué à l'oracle par le disque
  // du point voisin tant que pas ≤ rayon).
  let vu = false
  // INVARIANT : `fa`/`fb` ne sont écrits qu'en cas de SUCCÈS, et le dernier
  // `evalue(tExiste)` ne peut pas échouer après un succès au même `tt` —
  // `sectionSegmentAu` est déterministe. Pas de `fa`/`fb` orphelins d'une
  // autre position, mais l'invariant tient sur ce déterminisme : le dire ici
  // évite qu'un cache ou un arrondi introduit plus bas le casse en silence.
  const evalue = (tt: number): boolean => {
    sectionSegmentAu(baked, i, tt, poly, ivBiss, ivBissJ)
    const iv = inside ? ivBiss : (complementIv(ivBiss, ivBiss2, ivBissJ, ivBiss2J), ivBiss2)
    const ivJ = inside ? ivBissJ : ivBiss2J
    for (let k = 0; k + 1 < iv.length; k += 2) {
      if (iv[k]! < b && iv[k + 1]! > a) {
        bissRes.fa = iv[k]!
        bissRes.fb = iv[k + 1]!
        // Les arêtes voyagent AVEC leurs bornes, écrites au même endroit et sous
        // la même condition : un `ja` d'une autre évaluation que son `fa` serait
        // exactement le faux que la mémoïsation par POINT de la version parquée
        // n'avait pas su éviter.
        bissRes.ja = ivJ[k]!
        bissRes.jb = ivJ[k + 1]!
        vu = true
        return true
      }
    }
    return false
  }
  // Repli si aucune évaluation n'aboutit : l'intervalle du point d'ANCRAGE, et
  // AUCUNE arête — `planFrontiere` retombe alors sur la tangente du parent,
  // c'est-à-dire sur le comportement d'avant cette tranche.
  bissRes.fa = a
  bissRes.fb = b
  bissRes.ja = -1
  bissRes.jb = -1
  // Amorce au côté où l'existence est GARANTIE par l'appelant, pour que
  // `fa`/`fb` soit toujours lu d'un état réel. Nuance (garde) : la garantie de
  // l'appelant vient de la normale CENTRÉE (T1) et l'amorce interroge celle DU
  // SEGMENT — en virage les deux diffèrent et l'amorce PEUT échouer ; le repli
  // `fa/fb = (a, b)` prend alors le relais, et c'est le bon (l'intervalle du
  // ruban lui-même). Ce repli n'est PAS du code mort.
  evalue(sens === 'apparition' ? 1 : 0)
  let lo = 0
  let hi = 1
  for (let k = 0; k < 5; k++) {
    const mid = (lo + hi) / 2
    const existe = evalue(mid)
    if (sens === 'apparition') {
      if (existe) hi = mid
      else lo = mid
    } else {
      if (existe) lo = mid
      else hi = mid
    }
  }
  // La POSITION est la borne GÉNÉREUSE (déborder de ~3 % du pas plutôt que
  // découvrir un croissant — perte de silhouette bornée à 0, stricte) ; mais
  // un dernier `evalue` du côté existant re-fixe `fa`/`fb` au plus près de la
  // frontière, parce que la boucle peut avoir terminé sur un `mid` inexistant.
  const tExiste = sens === 'apparition' ? hi : lo
  if (!vu || tExiste !== (sens === 'apparition' ? 1 : 0)) evalue(tExiste)
  // Si AUCUNE évaluation n'a existé (plateau de rayon nul de part et d'autre de
  // la frontière — inatteignable aujourd'hui, `bakeRadius` ne pose un 0 exact
  // qu'au dernier point d'un fuseau), `t` vaut le RÉSIDU arithmétique des
  // itérations (31/32 après cinq), pas une position choisie : déterministe, et
  // le morceau qui en sort (largeur hors embouts 0) est refusé par
  // `decoupeTransverseUtile` — rien d'invisible n'est écrit (garde 2026-09-02).
  bissRes.t = sens === 'apparition' ? lo : hi
}

/** Résultat de `bissectionPlein` (tampon module, même discipline que `bissRes`) :
 * seul `t` sert à poser le point plein, que l'appelant pose EXACTEMENT plein. */
const pleinRes = { t: 0, fa: -1, fb: 1 }

/**
 * LE DÉBUT DE LA TRANSITION d'une frontière PARTIELLE (gomme, tranche 4c) : le
 * `tt` le plus proche de la frontière où l'intervalle du ruban est encore PLEIN
 * au sens de `intervallePlein`, entre `tPlein` (le point de grille voisin) et
 * `tPartiel` (le point de frontière) — dans un sens comme dans l'autre.
 *
 * Pourquoi : sans ce point, le ruban va du point de grille au point de frontière
 * par un coin interpolé qui commence à rétrécir DÈS le point de grille, alors que
 * le trait est plein jusqu'au début de la transition. Avec lui, le coin ne couvre
 * plus que la transition elle-même — exact pour un bord de bande droit.
 *
 * `tPlein` non plein à la normale du segment (un virage) : rien à insérer, et
 * `pleinRes.t` rend `tPlein` inchangé.
 */
function bissectionPlein(
  baked: Float32Array,
  i: number,
  a: number,
  b: number,
  poly: number[],
  tPlein: number,
  tPartiel: number,
  inside: boolean,
): void {
  const ar = baked[(i - 1) * 3 + 2]!
  const br = baked[i * 3 + 2]!
  const plein = (tt: number): boolean => {
    sectionSegmentAu(baked, i, tt, poly, ivBiss, ivBissJ)
    const iv = inside ? ivBiss : (complementIv(ivBiss, ivBiss2, null, null), ivBiss2)
    for (let k = 0; k + 1 < iv.length; k += 2) {
      if (iv[k]! < b && iv[k + 1]! > a) {
        if (!intervallePlein(iv[k]!, iv[k + 1]!, ar + (br - ar) * tt)) return false
        pleinRes.fa = iv[k]!
        pleinRes.fb = iv[k + 1]!
        return true
      }
    }
    return false
  }
  pleinRes.t = tPlein
  pleinRes.fa = -1
  pleinRes.fb = 1
  if (!plein(tPlein)) return
  let lo = tPlein
  let hi = tPartiel
  for (let k = 0; k < 6; k++) {
    const mid = (lo + hi) / 2
    if (plein(mid)) lo = mid
    else hi = mid
  }
  // Re-fixe l'intervalle AU point retenu : la boucle peut avoir fini sur un
  // `mid` non plein, qui a laissé `fa/fb` d'une autre position.
  plein(lo)
  pleinRes.t = lo
}

/**
 * ═══ IL N'Y A PLUS DE SEUIL D'ANGLE — LA CONDITION L'A REMPLACÉ ═══
 *
 * Deux versions ont posé ici un seuil sur l'angle arête↔tangente (`PLAN_COS_MIN`),
 * et les deux ont été démolies par la mesure. Il n'en reste rien, et le pourquoi
 * mérite d'être gardé parce qu'il sera re-proposé :
 *
 *  · la première justification bornait la MAUVAISE GRANDEUR (l'étendue de la
 *    coupe, pas son erreur), et son balayage ne faisait varier qu'UNE bande à
 *    quatre sommets — jamais la FORME du lasso (leçon n°113, l'axe manquant) ;
 *  · la seconde, dérivée de la fenêtre du plan, fermait bien la classe du bord
 *    qui LONGE la largeur (900 px² détruits contre 9), mais ne rachetait RIEN de
 *    la destruction sur les lassos à main levée : balayée de 15° à 85° sur DEUX
 *    familles de 160 lassos, la destruction reste à la moitié de sa valeur même à
 *    15°, et **le pire lasso ne bouge pas d'un px²** — ses plans sont à 12-17° de
 *    la tangente, des coupes FRANCHES. L'hypothèse « l'arête rasante détruit »
 *    est mesurée fausse.
 *
 * Ce qui la remplace est une CONDITION, pas un seuil : `2 · r · tan θ ≤
 * recouvrement` (cf. `faisable`, dans `rubansDepuisSections`). Elle refuse le
 * même bord rasant — à θ → 90° elle ne peut pas être satisfaite — mais elle
 * refuse AUSSI les coupes franches trop obliques pour la largeur du trait, qui
 * sont la vraie cause. Une grandeur géométrique lue sur le morceau, à la place de
 * deux constantes posées.
 */

/**
 * COSINUS AU-DELÀ DUQUEL DEUX ARÊTES SONT « D'ACCORD » et se moyennent
 * (`fusionner`). En deçà, elles décrivent deux bords DIFFÉRENTS d'un même lasso —
 * un coin — et leur moyenne ne suit ni l'un ni l'autre ; on prend alors la plus
 * transverse. `cos 45° = 1/√2` : deux normales à moins d'un quart de tour l'une
 * de l'autre sont deux lectures du même bord ; au-delà, c'est un angle du lasso.
 */
const FUSION_COS_MIN = 1 / Math.SQRT2

/**
 * MARGE DU RECOUVREMENT dans la condition de faisabilité (`faisable`) :
 * `2·r·tan θ ≤ RECOUVREMENT_MARGE · pas`.
 *
 * **ELLE VAUT 1 — c'est-à-dire AUCUNE MARGE — et ce n'est pas un défaut de
 * réglage : c'est le résultat d'un balayage qui a rendu une bande VIDE.**
 *
 * ═══ LE BALAYAGE, son instrument et son pas ═══
 *
 * `f` de 1,0 à 2,2 PAR PAS DE 0,1 · instrument de la revue (rastérisation à 4
 * sous-pixels de la géométrie de production transpilée, témoin `planFrontiere`
 * neutralisé = l'état d'avant la tranche) · 160 lassos À MAIN LEVÉE à deux
 * rayons · et la coupe franche qui a ouvert tout ce chantier, mesurée AU
 * NAVIGATEUR sur le vrai tracé.
 *
 *   f   | Δ détruit r=20 | Δ détruit r=60 | la coupe franche, AU NAVIGATEUR
 *   1,0 |      −3        |       1        | refusée
 *   1,5 |      −2        |       0        | refusée
 *   1,7 |       0        |      −1        | refusée
 *   1,9 |      −6        |      22        | partielle (5,42 % de débord)
 *   2,0 |       8        |    **67**      | —
 *   2,2 |      10        |     158        | **acceptée (3,08 %)**
 *
 * ═══ LES DEUX BORDS NE SE RENCONTRENT PAS ═══
 *
 *  · **en haut, 1,9** : au-delà, la condition laisse passer des coupes trop
 *    obliques pour la largeur au régime ÉPAIS et l'encre DÉTRUITE sort du bruit
 *    (67 px² à 2,0, 158 à 2,2, contre ±10 dans toute la bande) ;
 *  · **en bas, 2,2** : c'est le facteur qu'il faut pour que la coupe franche d'un
 *    trait épais passe.
 *
 * **2,2 > 1,9 : il n'y a pas de valeur qui satisfasse les deux.** On prend donc
 * la plus conservatrice — 1, aucune marge — et le gain sur les traits ÉPAIS coupés
 * en biais est renoncé, au profit de « rien n'est détruit nulle part ».
 *
 * ⚠️ ET LA LEÇON DE MÉTHODE, parce qu'elle a failli faire poser 1,7 : la même
 * géométrie RECONSTRUITE dans un banc de géométrie pure passait dès 1,5, quand le
 * VRAI tracé exige 2,2. Un trait de perfect-freehand n'a ni le pas ni le profil de
 * rayon de sa reconstruction synthétique, et c'est le VRAI qui décide. La bande
 * n'a été trouvée vide qu'en rejouant la mesure AU NAVIGATEUR.
 *
 * ⚠️ LE FACTEUR MULTIPLIE LE PAS LU, IL NE LE REMPLACE PAS : un tracé dense a des
 * segments courts, sa condition reste serrée. Il est sans dimension.
 */
const RECOUVREMENT_MARGE = 1

/**
 * LA CONDITION DE FAISABILITÉ D'UN PLAN DE COUPE — `2·r·sin θ ≤ marge · pas · cos θ`.
 *
 * ⚠️ ELLE EST EXPORTÉE PARCE QU'ELLE A DEUX CLIENTS, ET QUE LE SECOND L'A APPRIS
 * EN DÉTRUISANT DE L'ENCRE. `rubansDepuisSections` (le LASSO) la porte depuis la
 * tranche qui l'a inventée ; `planDeLame` dans `main.ts` (la LAME droite) posait
 * ses plans sans elle, et la garde adverse a mesuré jusqu'à **427 px d'encre
 * détruits** (1,5 % d'un trait de 28 064 px) à θ = 75° sur un rayon de 16, là où
 * l'état d'avant en détruisait **0 à tous les angles et toutes les tailles**.
 * Recopier la formule dans `main.ts` aurait refait le jumeau qui diverge en
 * silence le jour où `RECOUVREMENT_MARGE` bouge (leçons n°66 et n°94) : une
 * seule condition, un seul chiffre, deux appelants.
 *
 * Ce qu'elle refuse, dit une fois pour toutes : un plan trop oblique pour la
 * largeur du trait. Un plan à θ de la perpendiculaire mord `2·r·tan θ` le long
 * de l'axe ; si cette morsure dépasse le recouvrement que le morceau d'en face
 * apporte (un `pas` de tracé), l'encre part sans que personne la remplace. À
 * θ → 90° elle ne peut jamais être satisfaite, ce qui est bien le comportement
 * voulu pour une arête rasante.
 *
 * UNITÉS (classe n°1) : `rayon` et `pas` sont deux LONGUEURS dans le même
 * repère — celui du trait baké. `(px, py)` est une normale et `(stx, sty)` une
 * tangente ; le prédicat est INVARIANT à leur norme (cos et sin sont tous deux
 * proportionnels à `|st|`, des deux côtés de l'inégalité), donc un appelant peut
 * passer sa tangente non normalisée sans changer la décision.
 */
export function planFaisable(
  px: number,
  py: number,
  stx: number,
  sty: number,
  rayon: number,
  pas: number,
): boolean {
  const cos = Math.abs(px * stx + py * sty)
  const sin = Math.abs(px * sty - py * stx)
  return 2 * rayon * sin <= RECOUVREMENT_MARGE * pas * cos
}

function planFrontiere(poly: number[], stx: number, sty: number): [number, number] | undefined {
  if (stx === 0 && sty === 0) return undefined // tangente dégénérée : rien à orienter
  const m = poly.length / 2
  let meilleur: [number, number] | undefined
  let meilleurCos = 0
  for (let k = 0; k < 2; k++) {
    const j = k === 0 ? bissRes.ja : bissRes.jb
    if (j < 0) continue // borne = bord du trait, pas une arête du lasso
    const j2 = (j + 1) % m
    const ex = poly[j2 * 2]! - poly[j * 2]!
    const ey = poly[j2 * 2 + 1]! - poly[j * 2 + 1]!
    const eL = Math.hypot(ex, ey)
    if (!(eL > 1e-9)) continue // sommets confondus : aucune normale
    // Normale de l'arête (quart de tour), puis retournée dans le sens du tracé —
    // la convention de `cutStartDir`, la même que la tangente qu'elle remplace.
    const nx = -ey / eL
    const ny = ex / eL
    const cos = nx * stx + ny * sty
    const abs = Math.abs(cos)
    // `>` strict : à égalité (un coin symétrique), la borne BASSE l'emporte —
    // un départage qui ne dépend ni du sens du polygone ni du trait interrogé.
    if (abs > meilleurCos) {
      meilleurCos = abs
      meilleur = cos > 0 ? [nx, ny] : [-nx, -ny]
    }
  }
  return meilleur
}

/**
 * LE CŒUR DE T2 — recompose les sections transverses point à point en RUBANS
 * continus : composantes connexes le long du tracé, appariées par recouvrement
 * en `u`. Un intervalle qui se scinde ferme son ruban et en ouvre deux ; deux
 * qui fusionnent n'en continuent qu'un.
 *
 * GÉOMÉTRIE (celle de l'arbitrage) : un intervalle `[a, b]` au point de centre
 * `c`, de rayon `r` et de normale `n` devient le point de ruban
 * `c + ((a+b)/2)·r·n` avec le rayon `((b−a)/2)·r`. L'union des disques de ce
 * ruban EST le demi-ruban voulu — exact sur un tronçon droit, à la courbure
 * près en virage (risque n°1 du dossier, mesuré contre l'oracle au banc).
 *
 * `capStartTrait`/`capEndTrait` : les embouts que LE TRAIT porte déjà — lus par
 * l'appelant sur `s.brush` (leçon n°94 : jamais supposés). Toute frontière
 * INTERNE (apparition, disparition, scission, fusion) est une coupe, donc
 * plate. Un ruban ouvert au tout premier point hérite de l'embout du trait —
 * approximation assumée pour un demi-ruban (la moitié d'un embout rond n'est
 * pas exprimable en caps), couverte par la doctrine du recouvrement généreux.
 *
 * AU REBROUSSEMENT (`normaleEn` rend faux), la section vaut tout ou rien
 * (T1) : `mid` vaut alors 0 et la normale n'est jamais lue — le point de ruban
 * est le centre lui-même, au rayon plein.
 */
export function rubansDepuisSections(
  baked: Float32Array,
  sections: SectionTransverse[],
  capStartTrait: boolean,
  capEndTrait: boolean,
  /**
   * LES PLANS QUE LE TRAIT PORTE DÉJÀ à ses deux bouts VRAIS — lus sur
   * `s.brush.cutStartDir`/`cutEndDir` par l'appelant, comme les deux booléens
   * juste au-dessus, et pour la MÊME raison : ce sont deux faces du même bout.
   *
   * NON OPTIONNELS, délibérément. Les rendre optionnels aurait laissé un
   * appelant les omettre en silence et retomber sur la devinette — le défaut
   * même que ces deux paramètres existent pour fermer (leçon n°94 : le manque ne
   * se signale pas au moment où on l'écrit). Les trois appelants passent donc
   * `undefined` explicitement quand il n'y a rien à transmettre.
   */
  planTrait0: [number, number] | undefined,
  planTraitN: [number, number] | undefined,
  /** Le MÊME polygone que celui des sections — la bissection de frontière le
   * réinterroge entre deux points de grille. Le passer deux fois est le prix
   * d'une signature qui ne stocke rien : T1 et T2 restent des fonctions pures. */
  polyRef: number[],
  /**
   * LA GOMME (tranche 4c) : à une frontière PARTIELLE d'un ruban DEHORS, poser en
   * plus le point PLEIN du début de la transition (`bissectionPlein`), et
   * mesurer la fenêtre depuis lui. Le lasso et la lame ne le passent pas : leur
   * géométrie ne bouge pas d'un bit (chez eux le pris et le reste se RECOUVRENT,
   * chez la gomme le pris est détruit et le coin se voit).
   */
  gomme = false,
): RubanTransverse[] {
  const n = baked.length / 3
  const finis: RubanTransverse[] = []
  interface Ouvert {
    pts: number[]
    inside: boolean
    capStart: boolean
    dirStart: [number, number] | undefined
    a: number
    b: number
    vu: boolean
    fenetre: number
    cause: CauseFrontiere | undefined
  }
  /**
   * REPLI quand le trait porte un bout DÉJÀ coupé mais AUCUN plan pour le
   * décrire : la tangente de son premier (dernier) segment.
   *
   * ⚠️ CE N'EST QU'UN REPLI, et il a été la RÉGRESSION de `fb35589` tant qu'il
   * était le chemin principal. Sur un morceau TRANSVERSE, le premier segment
   * n'est PAS l'axe du parent : c'est le segment de frontière, décalé
   * latéralement — précisément le « −64° sur un trait horizontal » que tout ce
   * chantier existe pour éliminer. Mesuré à la recoupe : un parent portant
   * `[1, 0]` (0°, juste) donnait des enfants à **69,9°** et **57,6°**, persistés,
   * et ACTIFS depuis que la fenêtre s'ouvre. On LIT donc `planTrait0`/
   * `planTraitN` en priorité, et cette devinette ne sert plus qu'aux morceaux
   * LONGITUDINAUX d'avant cette plomberie (et aux `.encre` anciens), où le
   * premier segment SUIT la ligne centrale du parent et où elle est exacte.
   *
   * Nulle quand le trait n'a pas deux points : `rubansDepuisSections` ne rend
   * alors rien de tessellable de toute façon.
   */
  const tangenteBout = (i0: number, i1: number): [number, number] | undefined => {
    if (n < 2) return undefined
    const tx = baked[i1 * 3]! - baked[i0 * 3]!
    const ty = baked[i1 * 3 + 1]! - baked[i0 * 3 + 1]!
    const L = Math.hypot(tx, ty)
    return L > 1e-9 ? [tx / L, ty / L] : undefined
  }
  const dirTrait0 = capStartTrait ? undefined : planTrait0 ?? tangenteBout(0, 1)
  const dirTraitN = capEndTrait ? undefined : planTraitN ?? tangenteBout(n - 2, n - 1)
  let ouverts: Ouvert[] = []
  const clore = (o: Ouvert, capEnd: boolean, dirEnd: [number, number] | undefined): RubanTransverse | null => {
    // Moins de deux points : rien de tessellable — même seuil que ClipRun.
    if (o.pts.length < 6) return null
    const r: RubanTransverse = {
      points: Float32Array.from(o.pts),
      inside: o.inside,
      capStart: o.capStart,
      capEnd,
      dirStart: o.dirStart,
      dirEnd,
      frontiereFenetre: o.fenetre,
      frontiereCause: o.cause,
    }
    finis.push(r)
    return r
  }

  /**
   * ═══════════ L'APPARIEMENT DES DEUX CÔTÉS D'UNE COUPURE ═══════════
   *
   * UNE COUPURE EST UN ÉVÉNEMENT, PAS DEUX. Le plan s'y élit UNE fois et les deux
   * morceaux séparés reçoivent la MÊME droite. Sans ça, `planFrontiere` élit PAR
   * CÔTÉ et rien ne relie les deux — c'est ce qui a été mesuré, et c'était une
   * RÉGRESSION, pas une imperfection.
   *
   * CE QUI A ÉTÉ MESURÉ, et qu'il faut garder sous les yeux : sur un arc à peine
   * courbe (11,5° sur toute sa longueur), un côté élisait son arête et l'autre
   * n'en trouvait AUCUNE — sa bissection tombait sur son repli, parce que T1 pose
   * la section à la normale CENTRÉE et la bissection à la normale DU SEGMENT, et
   * qu'en virage les deux ne trouvent pas le même intervalle. L'un montait à
   * l'arête, l'autre restait à la tangente : 28,3° d'écart, là où la tangente des
   * DEUX côtés n'en faisait que 0,95. Le trou d'un côté suffit à casser la
   * coupure ; c'est ce trou qu'on rebouche ici, pas l'invariant qu'on réaffirme.
   *
   * QUI GAGNE, ET POURQUOI : **l'appariement ne remplit qu'un TROU.** Un côté qui
   * a trouvé son arête la garde ; un côté qui n'a rien trouvé adopte celle de son
   * partenaire. Deux côtés qui trouvent des arêtes DIFFÉRENTES les gardent
   * chacune — c'est le cas du COIN, où les deux arêtes sont réellement
   * différentes et où forcer l'une des deux rendrait à un morceau une arête qui
   * n'est pas la sienne (la régression à 100° de la revue précédente). L'arête
   * trouvée est une INFORMATION ; l'absence d'arête n'en est pas une.
   *
   * LE PARTENAIRE : la dernière frontière NON APPARIÉE du côté OPPOSÉ **ET DE
   * SENS OPPOSÉ** (une apparition avec une disparition). Une coupure est faite par
   * une arête qui BALAIE la section : elle y entre — le morceau qui apparaît naît
   * — et elle en sort — le morceau d'en face meurt. Les deux événements sont donc
   * l'un une apparition et l'autre une disparition, toujours ; leur ORDRE, lui,
   * n'est PAS garanti et le supposer a coûté deux corrections mesurées (le reste
   * d'aval peut s'ouvrir avant que le pris ne se ferme ; le reste d'amont peut se
   * fermer après). Une SCISSION ou une FUSION (même `inside` des deux côtés) n'est
   * pas une coupure entre deux mondes : elle ne s'apparie avec rien et garde son
   * propre plan, ou la tangente.
   *
   * PORTÉE : une frontière reste appariable jusqu'à la fin du découpage. Une
   * version la retirait à la fermeture de son ruban, en croyant sa coupure
   * périmée ; mesuré faux sur un lasso à main levée, où le RESTE d'amont se ferme
   * APRÈS le morceau pris. La liste est bornée par le nombre de frontières du
   * trait — une poignée —, et elle meurt avec l'appel.
   *
   * L'ORIENTATION N'EST PAS TRANSMISE, elle est REFAITE. Le plan adopté est
   * retourné dans le sens de la tangente LOCALE du receveur : les deux côtés
   * portent la même DROITE, et chacun garde la matière de SON côté. C'est
   * exactement la grandeur que le banc verrouille — l'écart entre les deux plans
   * d'une même coupure, mesuré en SINUS (donc en droite, pas en sens).
   */
  interface Frontiere {
    inside: boolean
    /** Le ruban dont c'est le DÉBUT, tant qu'il est ouvert ; `null` pour une fin. */
    o: Ouvert | null
    /** Le ruban FINI dont c'est la fin ; `null` pour un début, et null aussi quand
     * `clore` a jeté le ruban (trop court) — la frontière reste alors DONNEUSE. */
    r: RubanTransverse | null
    plan: [number, number] | undefined
    /** Tangente du segment où cette frontière est née — sert à ré-orienter un
     * plan adopté, jamais à en fabriquer un. */
    stx: number
    sty: number
    /** Rayon du PARENT à cette frontière, et longueur du segment de tracé qui la
     * porte. Ce sont les deux longueurs de la CONDITION DE FAISABILITÉ
     * (`faisable`) — lues sur la géométrie, jamais des constantes. */
    rayon: number
    pas: number
  }
  const frontieres: Frontiere[] = []
  const poser = (f: Frontiere, p: [number, number]): void => {
    const sens = p[0] * f.stx + p[1] * f.sty
    const v: [number, number] = sens < 0 ? [-p[0], -p[1]] : [p[0], p[1]]
    if (f.o !== null) f.o.dirStart = v
    else if (f.r !== null) f.r.dirEnd = v
  }
  /**
   * LE PLAN D'UNE COUPURE À PARTIR DES DEUX ARÊTES QUE SES DEUX CÔTÉS ONT ÉLUES.
   *
   * Une seule des deux : celle-là. Aucune : rien (les deux gardent la tangente).
   * DEUX ARÊTES DIFFÉRENTES : leur BISSECTRICE — et c'est le cas NOMINAL d'un
   * lasso à main levée, pas un cas limite. Son bord est une polyligne de
   * quelques pixels par segment ; les deux frontières d'une coupure tombent à
   * des `t` différents, donc sur deux SEGMENTS voisins de ce bord, dont les
   * normales diffèrent de toute l'ondulation du poignet. Mesuré en revue sur 41
   * lassos doux : **33,3° d'écart moyen entre les deux côtés d'une coupure, 41
   * sur 41**, alors que la tangente du parent en donnait 0,00°.
   *
   * ET CE N'EST PAS COSMÉTIQUE : deux droites de rabotage différentes laissent
   * entre elles un coin qui n'appartient à AUCUN morceau — des ENCOCHES sur la
   * silhouette, aux coupures. Sur 288 lassos à main levée, l'élection par côté
   * détruisait plus d'encre que la tangente dans 228 cas et n'en sauvait AUCUN.
   *
   * POURQUOI LA BISSECTRICE ET PAS « la tangente dès qu'ils diffèrent » : il n'y
   * a alors aucun seuil à poser (le grief B1 de la revue précédente), et sur un
   * lasso à bords DROITS — le geste de la capture de Reda — les deux côtés
   * élisent la MÊME arête, donc la bissectrice EST cette arête et le gain est
   * intact. Sur un bord ondulé, elle est la meilleure droite unique entre les
   * deux normales réelles ; sur un COIN, elle en est la bissectrice, ce qu'un
   * coin non exprimable en un plan peut espérer de mieux.
   */
  const fusionner = (
    a: [number, number] | undefined,
    b: [number, number] | undefined,
    tx: number,
    ty: number,
  ): [number, number] | undefined => {
    if (a === undefined) return b
    if (b === undefined) return a
    // ⚠️ DEUX ARÊTES QUASI PERPENDICULAIRES NE SE MOYENNENT PAS. Sur un bord
    // ONDULÉ, les deux normales diffèrent d'un cheveu et leur bissectrice est la
    // bonne droite. Sur un COIN FRANC — deux côtés d'un lasso à angle droit, le
    // cas de la capture de Reda près d'un sommet — elle tombe entre les deux et
    // ne suit AUCUN des deux bords : mesuré, le débord du morceau déplacé passait
    // de 3,08 % à 6,26 % à cause de ce seul point. On ne moyenne donc que ce qui
    // est déjà d'accord, et au-delà on tranche par la TRANSVERSALITÉ — le même
    // critère que `planFrontiere` applique entre les deux bornes d'un côté.
    const s = a[0] * b[0] + a[1] * b[1] < 0 ? -1 : 1
    const cosA = Math.abs(a[0] * tx + a[1] * ty)
    const cosB = Math.abs(b[0] * tx + b[1] * ty)
    if (a[0] * s * b[0] + a[1] * s * b[1] < FUSION_COS_MIN) return cosA >= cosB ? a : b
    const x = a[0] + s * b[0]
    const y = a[1] + s * b[1]
    const L = Math.hypot(x, y)
    // Exactement opposées après alignement : impossible par construction (`s`
    // vient d'être choisi pour l'éviter), mais la norme se vérifie au lieu de se
    // supposer — on garde alors la plus transverse, jamais un vecteur nul.
    return L > 1e-9 ? [x / L, y / L] : cosA >= cosB ? a : b
  }
  /**
   * ═══════ LA CONDITION DE FAISABILITÉ D'UNE COUPE OBLIQUE ═══════
   *
   * **`2 · r · tan θ  ≤  recouvrement`** — et ce n'est pas un seuil de goût,
   * c'est la condition sous laquelle la coupe oblique est GRATUITE.
   *
   * D'OÙ ELLE SORT, mesurée. Deux morceaux voisins ne se touchent pas : ils se
   * RECOUVRENT (« recouvrir généreusement, le depth déduplique »), et ce
   * recouvrement vaut UN SEGMENT DE TRACÉ — le préfixe/suffixe bissecté que la
   * boucle ajoute à chaque frontière. Un plan à l'angle θ de la tangente, lui,
   * retire de l'encre sur une étendue AXIALE de `2 · r · tan θ` : il traverse la
   * largeur `2 r` en biais. Tant que cette étendue tient dans le recouvrement, ce
   * que le plan retire d'un morceau, le morceau d'en face le couvre encore. Au-
   * delà, il reste un coin qui n'appartient à personne — une ENCOCHE sur la
   * silhouette, au bord du trait, à la coupure.
   *
   * VÉRIFIÉE PAR PRÉDICTION, pas par ajustement : à angles constants, la
   * destruction doit suivre le RAYON. Sur 160 lassos à main levée identiques,
   * seul `r` changeant : r 60 → +3 482 px² contre la tangente, r 30 → +627,
   * r 20 → +34 (le recouvrement exigé y rejoint le pas de tracé).
   *
   * ⚠️ LES DEUX LONGUEURS SONT LUES SUR LA GÉOMÉTRIE, jamais posées : `rayon` est
   * le rayon du parent à cette frontière, `pas` la longueur du segment qui la
   * porte. Un tracé dense a des segments courts et donc un recouvrement court :
   * la condition se resserre d'elle-même, ce qu'une constante ne ferait pas.
   *
   * ÉCRITE SANS TANGENTE ni division : `2 r · sin θ ≤ pas · cos θ`. À θ → 90° le
   * membre droit tend vers 0 et la condition refuse — c'est aussi ce qui ferme la
   * classe du bord qui LONGE la largeur (900 px² détruits contre 9 en revue), sans
   * qu'un second seuil ait à l'écrire.
   */
  // Le prédicat vit hors d'ici depuis que la LAME en a besoin aussi
  // (`planFaisable`) : cette closure n'est plus qu'une lecture des champs de la
  // frontière. Même arithmétique, dans le même ordre — donc même décision au bit.
  const faisable = (p: [number, number], f: Frontiere): boolean =>
    planFaisable(p[0], p[1], f.stx, f.sty, f.rayon, f.pas)
  const apparier = (f: Frontiere): void => {
    for (let k = frontieres.length - 1; k >= 0; k--) {
      const g = frontieres[k]!
      // DEUX CONDITIONS, ET LA SECONDE A ÉTÉ APPRISE PAR LA MESURE. Côté OPPOSÉ,
      // évidemment — une coupure sépare le dedans du dehors. Mais aussi SENS
      // opposé : une coupure apparie une APPARITION avec une DISPARITION, jamais
      // deux apparitions. Sans elle, sur un lasso à main levée où le reste d'AVAL
      // s'ouvre avant que le pris ne se ferme, l'ordre des événements devient
      // `O-dedans · O-dehors · F-dedans · F-dehors` et « le plus récent du côté
      // opposé » appariait les deux OUVERTURES entre elles, c'est-à-dire deux
      // coupures DIFFÉRENTES (mesuré : 59,1° d'écart là où la tangente en fait 0).
      if (g.inside === f.inside || (g.o !== null) === (f.o !== null)) continue
      frontieres.splice(k, 1)
      const t = fusionner([f.stx, f.sty], [g.stx, g.sty], f.stx, f.sty)
      const p = fusionner(f.plan, g.plan, t === undefined ? f.stx : t[0], t === undefined ? f.sty : t[1])
      // UNE COUPURE, UN PLAN : les deux côtés reçoivent la même droite, chacun
      // orientée sur SA tangente. Y compris quand l'un des deux l'avait déjà —
      // c'est le seul moyen que les deux soient égales.
      if (p === undefined) return
      if (faisable(p, f) && faisable(p, g)) {
        poser(f, p)
        poser(g, p)
      } else {
        // Trop rasant pour l'un des deux : la coupure ENTIÈRE retombe sur la
        // tangente, jamais un côté seul — un demi-repli rouvrirait exactement le
        // désappariement que cet appariement existe pour fermer.
        //
        // ⚠️ ET LE REPLI SE PARTAGE COMME LE PLAN. Les deux tangentes ne sont pas
        // la même sur un parent COURBE : rendre à chacun la sienne, c'est
        // exactement l'écart que `banc:plans-coupe` cas 16 attrape (mesuré 7,9° à
        // l'entrée et 12,7° à la sortie sur son arc). On fusionne donc les deux
        // tangentes comme on fusionne deux arêtes.
        if (t !== undefined) {
          poser(f, t)
          poser(g, t)
        }
      }
      return
    }
    // Sans partenaire, il n'y a pas de coupure à accorder — mais le plan reste
    // soumis à la même condition : elle porte sur la géométrie du morceau, pas
    // sur l'appariement.
    if (f.plan !== undefined && !faisable(f.plan, f)) poser(f, [f.stx, f.sty])
    frontieres.push(f)
  }
  // Le point PRÉCÉDENT, mémorisé pour le DÉBORD D'UN PAS aux frontières : le
  // clip longitudinal interpole son point de croisement ; ici la frontière
  // d'apparition tombe entre deux points de grille, et s'arrêter au point
  // courant laissait une ENCOCHE d'un pas (mesurée à l'oracle : 4 échantillons
  // de vérité ratés près de la coupe). On applique la doctrine du moteur —
  // recouvrir généreusement, le depth déduplique : un ruban qui s'ouvre au
  // point i se préfixe du point i−1 au même intervalle, un ruban qui se ferme
  // au point i s'y suffixe. Le débord est CONTENU dans le disque du trait au
  // point voisin (|mid| + half ≤ 1), donc la silhouette totale ne change pas
  // d'un pixel — seul le partage pris/reste déborde d'un pas, invisible
  // puisque les deux se recouvrent au même order.
  let pcx = 0
  let pcy = 0
  let pr = 0
  for (let i = 0; i < n; i++) {
    const cx = baked[i * 3]!
    const cy = baked[i * 3 + 1]!
    const r = baked[i * 3 + 2]!
    // ⚠️ `nrm` est le SEUL tampon dont la durée de vie ENJAMBE des appels : il
    // est rempli ici puis lu dans `traiter`, avec des bissections ENTRE les
    // deux. C'est sûr aujourd'hui parce que ni `sectionSegmentAu` ni
    // `bissectionFrontiere` ne passent par `normaleEn` (elles recalculent la
    // normale du SEGMENT en local) — si l'une d'elles s'y met un jour, le
    // préfixe corrompra `nrm` en silence. Réserve posée par la garde.
    const okN = normaleEn(baked, i, n, nrm)
    /**
     * TANGENTE DU SEGMENT (i−1 → i), calculée UNE FOIS par point — et c'est la
     * même expression pour les DEUX branches qui l'utilisent (un ruban qui
     * s'ouvre ici, un ruban qui s'y ferme). C'est ce qui rend STRUCTUREL, et non
     * coïncident, l'invariant du bloc `netCut` : les deux côtés d'une même
     * coupure naissent sur ce segment-là, donc reçoivent littéralement le même
     * plan (leçon n°94 — les jumeaux se déplacent, ils ne se recopient pas).
     *
     * La normale des offsets s'en déduit par un quart de tour : `snx = -sty` et
     * `sny = stx` valent littéralement `-(cy − pcy) / slen` et
     * `(cx − pcx) / slen`, les deux expressions d'avant ce diff (la négation
     * IEEE754 est exacte) — la géométrie des rubans ne bouge pas d'un ulp.
     */
    const slen = i > 0 ? Math.hypot(cx - pcx, cy - pcy) : 0
    const stx = slen > 1e-9 ? (cx - pcx) / slen : 0
    const sty = slen > 1e-9 ? (cy - pcy) / slen : 0
    const snx = -sty
    const sny = stx
    const dirSeg: [number, number] | undefined = slen > 1e-9 ? [stx, sty] : undefined
    const sec = sections[i] ?? []
    // Paires INTÉRIEURES de largeur non nulle : une paire de largeur nulle ne
    // porte aucune matière (lasso TANGENT à la section) et ne doit surtout pas
    // trancher le complément en deux.
    const dedans: number[] = []
    for (let k = 0; k + 1 < sec.length; k += 2)
      if (sec[k + 1]! - sec[k]! > 1e-9) dedans.push(sec[k]!, sec[k + 1]!)
    // POINTE EFFILÉE PRISE (rayon NUL, T1 rend `[0, 0]`) — la CONTINUITÉ que T1
    // demande. La filtrer comme une paire tangente puis lui prendre son
    // complément faisait naître un ruban DEHORS de deux points à la pointe d'un
    // trait pourtant tout entier dans le lasso, résidu resté sur place au
    // glissement (constat D111, six pointes sur six). À rayon nul la section
    // EST un point : `u = −1`, `0` et `+1` y désignent le même endroit, donc la
    // prendre ENTIÈRE ne déplace rien (`mid · r` = `half · r` = 0) mais elle
    // recouvre en `u` le ruban dedans ouvert — qui se poursuit — et laisse le
    // complément vide. Le cas nominal, pas une limite : `bakeRadius` stocke le
    // rayon sans plancher, tout fuseau finit à 0.
    // INVARIANT (garde du 2026-09-02) : à rayon nul, T1 n'émet que `[0,0]` ou
    // `[]` — `dedans` est donc vide ici, et `complementIv` (débuts croissants)
    // ne peut pas être pris en défaut. `dedans.length === 0` le DIT au lieu de
    // le supposer : un appelant qui fabriquerait ses sections ailleurs
    // (`rubansDepuisSections` est exportée) ne rendrait pas un dehors faux en silence.
    if (!(r > 0) && sec.length > 0 && dedans.length === 0) dedans.push(-1, 1)
    // Le COMPLÉMENT = le dehors. C'est lui qui fait que le reste du trait
    // survit à la découpe : les sections ne décrivent que le pris. PAR
    // `complementIv`, obligatoirement : l'appariement compare `o.a`/`o.b`
    // issus d'ICI, la bissection place ses frontières avec le complément de
    // LÀ-BAS — deux définitions divergeraient exactement comme le défaut B.
    // (Tableau frais et non tampon module : il est capturé par `traiter` et
    // par la boucle de disparition dans la même itération.)
    const dehors: number[] = []
    // `null` pour les arêtes, et ÉCRIT : `sections[i]` vient de T1, qui ne les
    // porte pas. Aucune importance ici — le plan de coupe n'est jamais lu de
    // cette boucle-ci, mais de la BISSECTION, qui refait la section avec elles.
    complementIv(dedans, dehors, null, null)
    // APPARIEMENT rubans ouverts ↔ intervalles du point, par recouvrement en u
    // et à drapeau `inside` égal. Les effectifs sont minuscules (2-3 de chaque
    // côté) : le O(n²) local est moins cher qu'un tri.
    for (const o of ouverts) o.vu = false
    const rest: Ouvert[] = []
    const traiter = (a: number, b: number, inside: boolean): void => {
      let pris: Ouvert | null = null
      for (const o of ouverts) {
        if (o.vu || o.inside !== inside) continue
        if (o.b > a && o.a < b) {
          pris = o
          break
        }
      }
      // AUX BOUTS VRAIS À EMBOUT ROND, chaque ruban reprend le RAYON PLEIN.
      // Sans ça, la découpe AMPUTE le disque d'embout du trait original : un
      // ruban fin de rayon 2 pose un embout de rayon 2 là où le trait avait un
      // disque de rayon 10 — la calotte manquante est une PERTE DE SILHOUETTE
      // dès le relâché du lasso, avant tout déplacement, ce que « un trait
      // posé ne bouge jamais » interdit. Mesuré à l'oracle : 14 % de vérité
      // ratée sur la morsure fine, tout aux deux bouts. Avec le rayon plein,
      // l'union des morceaux couvre EXACTEMENT le cap (doctrine : recouvrir
      // généreusement, partager l'order, laisser le depth dédupliquer) ; le
      // partage pris/reste y est grossier — les morceaux se recouvrent sur le
      // disque du cap — et c'est l'approximation assumée : la moitié d'un
      // embout rond n'est pas exprimable en rubans. Un bout PLAT (déjà coupé)
      // n'a pas de disque, donc rien à couvrir : il garde son offset exact.
      //
      // ⚠️ CETTE GÉNÉROSITÉ EST JUSTE POUR CE QUI PREND (le lasso : le pris s'en
      // va, le reste garde son cap) et FAUSSE POUR CE QUI DÉTRUIT (la gomme : le
      // survivant REBOUCHE la morsure avec son disque plein). La gomme s'en
      // protège EN AMONT, par le refus `embout rond mordu en partie`
      // (`morsurePartielleInfidele`, constat de Reda du 17/09 au soir) : elle ne
      // descend ici que lorsque le cap est intact ou entièrement avalé. Rien à
      // changer de ce côté-ci — deux outils, deux besoins, et c'est l'appelant
      // qui sait lequel il est.
      const capRond = (i === 0 && capStartTrait) || (i === n - 1 && capEndTrait)
      const mid = capRond ? 0 : (a + b) / 2
      const half = capRond ? 1 : (b - a) / 2
      const px = cx + (okN ? nrm[0]! * mid * r : 0)
      const py = cy + (okN ? nrm[1]! * mid * r : 0)
      const pw = half * r
      /**
       * LE LISERÉ TOLÉRÉ (gomme, round 2) : la règle unique (T1) tient pour PLEINE
       * une section prise à un px de dessin près — le reste DEHORS est alors un
       * liseré au bord, que ce point de grille porte décalé et minuscule. La spline
       * qui passe par lui ondule et perd de l'encre voisine (mesuré : 3,5 à 5,4 px
       * sur des dabs et des gommes ondulées). Doute, donc bande : borne infinie.
       */
      const lisere = gomme && !inside && !capRond && !intervallePlein(a, b, r)
      if (pris) {
        pris.vu = true
        pris.a = a
        pris.b = b
        pris.pts.push(px, py, pw)
        if (lisere) {
          pris.fenetre = Infinity
          pris.cause = 'lisere'
        }
        rest.push(pris)
      } else {
        const pts: number[] = []
        /** Le plan de CE bout, lu sur l'arête du lasso qui a fait la frontière
         * (`planFrontiere`) — la tangente du segment n'en est plus que le repli. */
        let dirFrontiere: [number, number] | undefined
        let fenetre = 0
        let cause: CauseFrontiere | undefined
        if (i > 0) {
          // PRÉFIXE AU POINT DE FRONTIÈRE, bissecté le long du segment — l'équi-
          // valent du point de croisement que le clip longitudinal insère. Le
          // ruban commence là où l'intervalle apparaît vraiment, pas au point de
          // grille suivant (encoche d'un pas) ni un pas entier en arrière
          // (sur-couverture hors zone exemptée, refusée par l'oracle).
          bissectionFrontiere(baked, i, a, b, polyRef, 'apparition', inside)
          // Lu ICI, collé à la bissection qui l'a écrit : `bissRes` est un tampon
          // module et la bissection SUIVANTE l'écrasera (celle du ruban d'à côté,
          // quelques lignes plus bas).
          dirFrontiere = planFrontiere(polyRef, stx, sty)
          const tf = bissRes.t
          const fx = pcx + (cx - pcx) * tf
          const fy = pcy + (cy - pcy) * tf
          const fr = pr + (r - pr) * tf
          const fmid = (bissRes.fa + bissRes.fb) / 2
          const fhalf = (bissRes.fb - bissRes.fa) / 2
          // Apparition PARTIELLE : le coin va de la frontière (tf) au premier point
          // plein — le début de transition posé ici pour la gomme, sinon le point
          // de grille SUIVANT (i). Cf. `frontiereFenetre` pour ce que la gomme
          // change au point de frontière lui-même (recentré sur l'axe).
          const partielleA = !intervallePlein(bissRes.fa, bissRes.fb, fr)
          const recentre = gomme && !inside && partielleA
          // normale du SEGMENT au point de frontière (cf. `snx`/`sny` plus haut)
          if (recentre) pts.push(fx, fy, fhalf * fr)
          else pts.push(fx + snx * fmid * fr, fy + sny * fmid * fr, fhalf * fr)
          if (partielleA) {
            let tS = 1
            if (recentre) {
              bissectionPlein(baked, i, a, b, polyRef, 1, tf, inside)
              if (pleinRes.t < 1) {
                tS = pleinRes.t
                // EXACTEMENT plein : sur l'axe, au rayon du trait — pas l'intervalle
                // « plein à la tolérance », qui peut être d'un px court et décentré
                // et rongeait un liseré le long du bord (garde, round 2).
                pts.push(pcx + (cx - pcx) * tS, pcy + (cy - pcy) * tS, pr + (r - pr) * tS)
              }
            }
            // La transition, et le DEMI-SEGMENT de grille : le lissage de la ligne
            // centrale (`smoothCenterline`) arrondit chaque sommet — rayon compris —
            // depuis le MILIEU du segment voisin, donc le rétrécissement commence
            // jusqu'à un demi-segment avant le point plein (garde, round 2).
            fenetre = recentre
              ? Math.max((tS - tf) * slen, slen / 2)
              : Math.max((tS - tf) * slen, Math.abs(fmid) * fr)
            cause = 'transition'
          } else {
            fenetre = slen / 32 // frontière pleine : le seul jeu est celui de la bissection
            cause = 'bissection'
          }
        }
        pts.push(px, py, pw)
        const neuf: Ouvert = {
          pts,
          inside,
          capStart: i === 0 ? capStartTrait : false,
          // Ouvert au point 0 : le bout est celui du TRAIT, donc son plan est
          // celui que le parent portait (`dirTrait0`, nul si l'embout est rond
          // — il n'y a alors rien à trancher). Ouvert ailleurs : le bout est une
          // coupure FAITE PAR LE LASSO, et son plan est celui de son arête ; à
          // défaut d'arête utilisable, la tangente du segment de frontière — que
          // l'appariement remplacera si l'autre côté de la coupure, lui, a trouvé.
          dirStart: i === 0 ? dirTrait0 : dirFrontiere ?? dirSeg,
          a,
          b,
          vu: true,
          fenetre: lisere ? Infinity : fenetre,
          cause: lisere ? 'lisere' : cause,
        }
        rest.push(neuf)
        // Le point 0 n'est pas une coupure du lasso mais le bout du TRAIT : il
        // n'a pas de partenaire et n'en cherche pas.
        if (i > 0) apparier({ inside, o: neuf, r: null, plan: dirFrontiere, stx, sty, rayon: r, pas: slen })
      }
    }
    for (let k = 0; k + 1 < dedans.length; k += 2) traiter(dedans[k]!, dedans[k + 1]!, true)
    for (let k = 0; k + 1 < dehors.length; k += 2) traiter(dehors[k]!, dehors[k + 1]!, false)
    // MERGE, disparition : un ruban non-vu se ferme ICI — avec le débord d'un
    // pas en avant (son dernier intervalle, aux données du point courant),
    // symétrique du débord d'ouverture.
    for (const o of ouverts) {
      if (o.vu) continue
      /** Le plan de ce bout, lu sur l'arête du lasso — cf. l'ouverture. */
      let dirFrontiere: [number, number] | undefined
      if (i > 0) {
        bissectionFrontiere(baked, i, o.a, o.b, polyRef, 'disparition', o.inside)
        dirFrontiere = planFrontiere(polyRef, stx, sty)
        const tf = bissRes.t
        const fx = pcx + (cx - pcx) * tf
        const fy = pcy + (cy - pcy) * tf
        const fr = pr + (r - pr) * tf
        const fmid = (bissRes.fa + bissRes.fb) / 2
        const fhalf = (bissRes.fb - bissRes.fa) / 2
        // Disparition PARTIELLE : le coin va du dernier point plein — le début de
        // transition posé ici pour la gomme, sinon le point de grille PRÉCÉDENT
        // (i − 1) — à la frontière (tf). Même borne qu'à l'apparition.
        const partielleD = !intervallePlein(bissRes.fa, bissRes.fb, fr)
        const recentreD = gomme && !o.inside && partielleD
        let f: number
        if (partielleD) {
          let tS = 0
          if (recentreD) {
            bissectionPlein(baked, i, o.a, o.b, polyRef, 0, tf, o.inside)
            if (pleinRes.t > 0) {
              tS = pleinRes.t
              // EXACTEMENT plein (cf. l'apparition).
              o.pts.push(pcx + (cx - pcx) * tS, pcy + (cy - pcy) * tS, pr + (r - pr) * tS)
            }
          }
          f = Math.max((tf - tS) * slen, recentreD ? slen / 2 : Math.abs(fmid) * fr)
        } else f = slen / 32 // frontière pleine : jeu de la bissection
        if (f > o.fenetre) {
          o.fenetre = f
          o.cause = partielleD ? 'transition' : 'bissection'
        }
        if (recentreD) o.pts.push(fx, fy, fhalf * fr)
        else o.pts.push(fx + snx * fmid * fr, fy + sny * fmid * fr, fhalf * fr)
      }
      // Fermé en cours de tracé : le bout est une COUPURE, et son plan est celui
      // de L'ARÊTE DU LASSO qui l'a faite. L'appariement ci-dessous le donne au
      // morceau d'en face s'il n'a rien trouvé, ou le reçoit de lui.
      const fini = clore(o, false, dirFrontiere ?? dirSeg)
      // ⚠️ ON NE RETIRE PAS la frontière d'OUVERTURE de ce ruban de la liste des
      // appariables, et c'est une correction : une version l'a fait, en croyant
      // que « sa coupure a eu toute la vie du ruban pour trouver sa partenaire ».
      // Mesuré faux sur un lasso à main levée — le RESTE d'amont peut se fermer
      // APRÈS que le pris se soit fermé, et c'est lui la partenaire de l'ouverture
      // du pris. La retirer laissait 17,9° d'écart sur cette coupure-là.
      if (i > 0) apparier({ inside: o.inside, o: null, r: fini, plan: dirFrontiere, stx, sty, rayon: r, pas: slen })
    }
    ouverts = rest
    pcx = cx
    pcy = cy
    pr = r
  }
  // Encore ouvert au dernier point : le bout est celui du TRAIT (`dirTraitN`,
  // nul si son embout est rond — rien à trancher).
  for (const o of ouverts) clore(o, capEndTrait, dirTraitN)
  return finis
}

/**
 * LA LARGEUR D'UN RUBAN, MESURÉE HORS DE SES POINTS D'EMBOUT — la seule
 * grandeur sur laquelle un seuil de visibilité puisse se poser.
 *
 * `rubansDepuisSections` donne délibérément le RAYON PLEIN au point qui tombe
 * sur un bout VRAI à embout rond (cf. « AUX BOUTS VRAIS À EMBOUT ROND » plus
 * haut) : sans ça la découpe amputerait le disque de cap, ce qu'« un trait posé
 * ne bouge jamais » interdit. La géométrie est donc juste — et elle ne bouge pas
 * d'un pixel ici. Mais elle a une conséquence pour qui la MESURE : ce point-là
 * ne dit plus rien de la morsure, il dit la largeur NOMINALE du trait.
 *
 * MESURÉ, et c'est ce qui a rendu cette fonction nécessaire (banc T3, trait
 * Surligneur de 40 px, caméra au repos) : un lasso qui longe le trait pour n'en
 * prendre que 18 px de largeur ET qui déborde son bout fait annoncer **40** au
 * ruban pris ; une morsure de **3 px au seul point d'embout** fait annoncer
 * **40** aussi. Un seuil qui lit cette grandeur-là ne peut plus refuser quoi
 * que ce soit sur un trait à embouts ronds — et c'est le cas par défaut.
 *
 * ET IL N'Y A RIEN À MESURER LÀ, de toute façon : le rayon plein est donné à
 * TOUS les rubans qui touchent ce bout, le pris comme le laissé. C'est de la
 * matière PARTAGÉE — la compter, c'est demander à un seuil de départager deux
 * morceaux par ce qu'ils possèdent tous les deux.
 *
 * `capStart`/`capEnd` sont le marqueur EXACT de ces deux points, pas une
 * approximation : un ruban ne porte `capStart` que s'il a été ouvert AU point 0
 * d'un trait à embout rond de départ — son premier point EST donc le point
 * saturé — et `capEnd` que s'il est encore ouvert au dernier point, dont il
 * porte alors le point en dernier. Toute autre frontière (apparition,
 * disparition, scission, fusion) est PLATE, et son point porte la largeur
 * réelle : c'est la même condition `capRond` lue par ses deux drapeaux.
 *
 * Rend la LARGEUR (2 × rayon) en px de DESSIN locaux au trait — l'unité de
 * `baked`, pas celle de l'écran. Un ruban dont il ne reste aucun point après
 * exclusion rend 0 : il n'a rien à montrer que son voisin ne porte déjà.
 */
export function largeurHorsEmbouts(r: RubanTransverse): number {
  const p = r.points
  const n = p.length / 3
  const i0 = r.capStart ? 1 : 0
  const i1 = r.capEnd ? n - 1 : n
  let rmax = 0
  for (let i = i0; i < i1; i++) if (p[i * 3 + 2]! > rmax) rmax = p[i * 3 + 2]!
  return rmax * 2
}

/**
 * AUTO-TEST de T2, en FORME CLOSE — chaque cas connaît ses offsets et rayons
 * attendus analytiquement, jamais « au moins N morceaux » (la leçon du banc de
 * T1 : un effectif ne contraint pas une géométrie).
 */
/**
 * AUTO-TEST DU CONTOUR DE BANDE (T7) — l'écart au réel, MESURÉ et BORNÉ.
 *
 * ⚠️ LES DEUX BORNES SONT ANNONCÉES AVANT LA MESURE (leçon n°78), et elles ne
 * disent pas la même chose parce que les deux régimes ne sont pas comparables :
 *
 * 1. **courbure DOUCE** (rayon de courbure ≥ 2 × rayon de bande) — le polygone
 *    est une approximation de corde, donc l'écart est un LISERÉ : `0` désaccord
 *    à plus de **2 % du rayon** de la frontière. C'est la flèche d'une corde
 *    (0,85 %) plus la maille de la grille de sondes ;
 * 2. **virage SERRÉ** (rayon de courbure < rayon de bande) — le bord intérieur
 *    se replie, sa boucle s'enroule en sens inverse et s'annule, donc la zone
 *    repliée compte comme DEHORS (cf. la démonstration de `contourDeBande` : par
 *    l'ENROULEMENT, jamais par la parité), et des désaccords FRANCS
 *    apparaissent. La borne n'est donc pas leur nombre, c'est
 *    **leur SENS** : `100 %` doivent être « le polygone dit DEHORS là où la
 *    vérité dit DEDANS ». Autrement dit la gomme peut LAISSER de l'encre
 *    qu'elle aurait dû manger, jamais MANGER de l'encre qu'elle n'a pas
 *    couverte. Pour un geste destructif, c'est la seule asymétrie tolérable, et
 *    c'est elle que ce test garde.
 */
export function bandeSelfTest(): {
  cas: Array<{ nom: string; attendu: string; obtenu: string; ok: boolean }>
  ok: boolean
} {
  const cas: Array<{ nom: string; attendu: string; obtenu: string; ok: boolean }> = []
  /** Tolérance du liseré, en fraction du rayon de bande. Annoncée ci-dessus. */
  const LISERE = 0.02
  /** Pas de la grille de sondes, en fraction du rayon — la maille qui fixe la
   * résolution de la mesure, et donc la moitié du budget de `LISERE`. */
  const MAILLE = 0.1

  /** Distance signée au bord de la bande, par bissection sur le rayon : elle dit
   * À QUELLE DISTANCE de la frontière un désaccord se produit, ce qu'un simple
   * booléen ne dirait pas. */
  const distAuBord = (b: Float32Array, px: number, py: number, r: number): number => {
    let lo = 0
    let hi = 4 * r
    const dedans = dansLaBande(b, px, py)
    for (let k = 0; k < 24; k++) {
      const m = (lo + hi) / 2
      // Un point à distance `m` dans une direction quelconque ne suffit pas :
      // on cherche le rayon du plus grand disque centré ici qui reste du même
      // côté. On l'approche en balayant 16 directions — grossier, mais c'est un
      // ORACLE de test, et il n'a qu'à être JUSTE.
      let memeCote = true
      for (let a = 0; a < 16; a++) {
        const th = (2 * Math.PI * a) / 16
        if (dansLaBande(b, px + m * Math.cos(th), py + m * Math.sin(th)) !== dedans) {
          memeCote = false
          break
        }
      }
      if (memeCote) lo = m
      else hi = m
    }
    return lo
  }

  /** Balaie une grille de sondes autour de la bande et compare polygone / vérité. */
  const comparer = (b: Float32Array, r: number): { total: number; ecarts: number; loin: number; moinsManger: number; plusManger: number } => {
    const poly = contourDeBande(b)
    const n = b.length / 3
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (let i = 0; i < n; i++) {
      x0 = Math.min(x0, b[i * 3]! - r * 1.6)
      x1 = Math.max(x1, b[i * 3]! + r * 1.6)
      y0 = Math.min(y0, b[i * 3 + 1]! - r * 1.6)
      y1 = Math.max(y1, b[i * 3 + 1]! + r * 1.6)
    }
    const pas = r * MAILLE
    let total = 0
    let ecarts = 0
    let loin = 0
    let moinsManger = 0
    let plusManger = 0
    for (let x = x0; x <= x1; x += pas) {
      for (let y = y0; y <= y1; y += pas) {
        total++
        const vrai = dansLaBande(b, x, y)
        const vu = pointInPoly(x, y, poly)
        if (vrai === vu) continue
        ecarts++
        if (vrai && !vu) moinsManger++
        else plusManger++
        if (distAuBord(b, x, y, r) > LISERE * r) loin++
      }
    }
    return { total, ecarts, loin, moinsManger, plusManger }
  }

  const R = 10
  // CAS 1 — BANDE DROITE. Le régime nominal d'un coup de gomme.
  {
    const b = new Float32Array(11 * 3)
    for (let i = 0; i <= 10; i++) {
      b[i * 3] = i * 8
      b[i * 3 + 1] = 0
      b[i * 3 + 2] = R
    }
    const m = comparer(b, R)
    cas.push({
      nom: 'bande DROITE — le polygone dit la même chose que la vérité, au liseré près',
      attendu: `0 désaccord à plus de ${LISERE * 100} % du rayon de la frontière`,
      obtenu: `${m.ecarts} désaccord(s) sur ${m.total} sondes, dont ${m.loin} LOIN du bord`,
      ok: m.loin === 0,
    })
  }
  // CAS 2 — COURBURE DOUCE : un arc de rayon 4 × R, donc bien au-dessus du seuil
  // de repli. C'est le geste ordinaire d'une gomme qui suit une forme.
  {
    const N = 24
    const b = new Float32Array(N * 3)
    const Rc = 4 * R
    for (let i = 0; i < N; i++) {
      const a = (Math.PI * i) / (N - 1)
      b[i * 3] = Rc * Math.cos(a)
      b[i * 3 + 1] = Rc * Math.sin(a)
      b[i * 3 + 2] = R
    }
    const m = comparer(b, R)
    cas.push({
      nom: 'courbure DOUCE (rayon de courbure = 4 × rayon de bande) — même verdict',
      attendu: `0 désaccord à plus de ${LISERE * 100} % du rayon de la frontière`,
      obtenu: `${m.ecarts} désaccord(s) sur ${m.total} sondes, dont ${m.loin} LOIN du bord`,
      ok: m.loin === 0,
    })
  }
  // CAS 3 — VIRAGE SERRÉ : rayon de courbure = R / 2, donc le bord intérieur se
  // REPLIE. C'est le risque n°1 du dossier, et on ne le cache pas : on borne son
  // SENS.
  {
    const N = 24
    const b = new Float32Array(N * 3)
    const Rc = R / 2
    for (let i = 0; i < N; i++) {
      const a = (Math.PI * i) / (N - 1)
      b[i * 3] = Rc * Math.cos(a)
      b[i * 3 + 1] = Rc * Math.sin(a)
      b[i * 3 + 2] = R
    }
    const m = comparer(b, R)
    cas.push({
      nom: 'virage SERRÉ — les désaccords vont TOUS dans le sens « moins manger »',
      attendu: '100 % des désaccords sont « le polygone dit DEHORS là où la vérité dit DEDANS » — 0 dans l’autre sens',
      obtenu: `${m.ecarts} désaccord(s) sur ${m.total} : ${m.moinsManger} moins-manger · ${m.plusManger} PLUS-MANGER`,
      ok: m.plusManger === 0,
    })
  }
  // CAS 4 — LE DISQUE : un seul point, la gomme posée sans bouger. Le contour
  // doit être un cercle, pas un polygone vide.
  {
    const b = new Float32Array([0, 0, R])
    const m = comparer(b, R)
    cas.push({
      nom: 'la gomme POSÉE SANS BOUGER rend un disque, pas un polygone vide',
      attendu: `un contour fermé, et 0 désaccord à plus de ${LISERE * 100} % du bord`,
      obtenu: `${contourDeBande(b).length / 2} sommets · ${m.ecarts} désaccord(s), dont ${m.loin} loin`,
      ok: contourDeBande(b).length >= 6 && m.loin === 0,
    })
  }
  return { cas, ok: cas.every((c) => c.ok) }
}

export function transverse2SelfTest(): {
  cas: Array<{ nom: string; attendu: string; obtenu: string; ok: boolean }>
  ok: boolean
} {
  const cas: Array<{ nom: string; attendu: string; obtenu: string; ok: boolean }> = []
  const arrondi = (v: number): number => +v.toFixed(3)
  const ruban = new Float32Array(11 * 3)
  for (let i = 0; i <= 10; i++) {
    ruban[i * 3] = i * 10
    ruban[i * 3 + 1] = 0
    ruban[i * 3 + 2] = 10
  }
  const decoupe = (poly: number[]): RubanTransverse[] =>
    // Deux bouts RONDS : aucun plan à transmettre, les deux `undefined` le disent.
    rubansDepuisSections(ruban, sectionsTransverses(ruban, poly), true, true, undefined, undefined, poly)

  // CAS 1 — DEMI-LARGEUR (la demande « b » de Reda). Bande y ≥ 0 : le pris est
  // le demi-ruban offsetté à +r/2 au rayon r/2, le reste à −r/2. Analytique.
  {
    const rs = decoupe([-50, 0.001, 150, 0.001, 150, 60, -50, 60])
    const din = rs.find((x) => x.inside)
    const dout = rs.find((x) => !x.inside)
    const pin = din ? [din.points[15]!, din.points[16]!, din.points[17]!] : []
    const pout = dout ? [dout.points[15]!, dout.points[16]!, dout.points[17]!] : []
    const ok =
      rs.length === 2 &&
      pin.length === 3 && Math.abs(pin[1]! - 5) < 1e-3 && Math.abs(pin[2]! - 5) < 1e-3 &&
      pout.length === 3 && Math.abs(pout[1]! + 5) < 1e-3 && Math.abs(pout[2]! - 5) < 1e-3
    cas.push({
      nom: 'demi-largeur : deux rubans offsettés à ±r/2, rayon r/2',
      attendu: '2 rubans, milieu (50, ±5, r=5)',
      obtenu: `${String(rs.length)} rubans, in(${pin.map(arrondi).join(',')}) out(${pout.map(arrondi).join(',')})`,
      ok,
    })
  }

  // CAS 2 — MORSURE AU MILIEU (u ∈ [−0,2 ; 0,2]) : le pris est un ruban FIN sur
  // la ligne centrale (r=2), le reste DEUX rubans à ±0,6·r (r=4). C'est le cas
  // inexprimable par le découpage longitudinal.
  {
    const rs = decoupe([-50, -2, 150, -2, 150, 2, -50, 2])
    const ins = rs.filter((x) => x.inside)
    const outs = rs.filter((x) => !x.inside)
    const pi = ins[0] ? [ins[0].points[16]!, ins[0].points[17]!] : []
    const offs = outs.map((o) => arrondi(o.points[16]!)).sort((p, q) => p - q)
    const ok =
      ins.length === 1 && outs.length === 2 &&
      pi.length === 2 && Math.abs(pi[0]!) < 1e-3 && Math.abs(pi[1]! - 2) < 1e-3 &&
      offs.length === 2 && Math.abs(offs[0]! + 6) < 1e-3 && Math.abs(offs[1]! - 6) < 1e-3
    cas.push({
      nom: 'morsure au milieu : 1 ruban pris (r=2) entre 2 restes (±6, r=4)',
      attendu: 'in(0, r2) · out(−6) out(+6)',
      obtenu: `in(${pi.map(arrondi).join(',')}) outs(${offs.join(' ')})`,
      ok,
    })
  }

  // CAS 3 — COUPE LONGITUDINALE FRANCHE (demi-plan x ≥ 55) : le classique, qui
  // doit continuer de marcher. Les embouts disent la vérité du trait aux VRAIS
  // bouts et la coupe aux frontières internes (leçon n°94).
  {
    const rs = decoupe([55, -60, 150, -60, 150, 60, 55, 60])
    const din = rs.find((x) => x.inside)
    const dout = rs.find((x) => !x.inside)
    // Le point de FRONTIÈRE bissecté s'ajoute aux comptes (il est PARTAGÉ,
    // comme le point de croisement du clip longitudinal) : in = frontière + 5,
    // out = 6 + frontière. Et la frontière doit être À la coupe (x = 55 ± le
    // trente-deuxième de pas de la bissection).
    const xFront = din === undefined ? NaN : din.points[0]!
    const ok =
      rs.length === 2 &&
      din !== undefined && din.points.length / 3 === 6 && !din.capStart && din.capEnd &&
      Math.abs(xFront - 55) < 10 / 16 &&
      dout !== undefined && dout.points.length / 3 === 7 && dout.capStart && !dout.capEnd
    cas.push({
      nom: 'coupe en travers : embouts vrais aux bouts, plats à la coupe',
      attendu: 'in 6pts dès x≈55 (plat→rond) · out 7pts (rond→plat)',
      obtenu: rs.map((x) => `${x.inside ? 'in' : 'out'} ${String(x.points.length / 3)}pts ${x.capStart ? 'R' : 'P'}→${x.capEnd ? 'R' : 'P'}`).join(' · '),
      ok,
    })
  }

  // CAS 4 — SCISSION : le lasso en C couvre tout à gauche puis épargne le cœur
  // à droite. Le ruban pris UNIQUE doit se scinder en deux ; le complément
  // s'ouvre au même endroit. 2 in + 1 out.
  {
    const rs = decoupe([
      -50, -60, 150, -60, 150, -4, 20, -4, 20, 4, 150, 4, 150, 60, -50, 60,
    ])
    const nin = rs.filter((x) => x.inside).length
    const nout = rs.filter((x) => !x.inside).length
    cas.push({
      nom: 'scission : un ruban pris devient deux, le reste s’ouvre',
      attendu: '2 in + 1 out',
      obtenu: `${String(nin)} in + ${String(nout)} out`,
      ok: nin === 2 && nout === 1,
    })
  }

  return { cas, ok: cas.every((c) => c.ok) }
}

/**
 * AUTO-TEST de T1, sur de la géométrie FABRIQUÉE ici — c'est le seul cas du
 * dépôt où c'est légitime : la fonction est pure et n'a encore aucun appelant,
 * donc il n'existe aucun trait réel à lui donner. Les tranches suivantes la
 * mesureront sur de l'encre vraie.
 *
 * Exposé en `__encre.transverse()`. Chaque cas dit l'intervalle ATTENDU et
 * l'obtenu : un auto-test qui rendrait « ok » sans montrer ses chiffres ne
 * serait pas falsifiable (leçon n°75).
 */
export function transverseSelfTest(): {
  cas: Array<{ nom: string; attendu: string; obtenu: string; ok: boolean }>
  ok: boolean
} {
  const cas: Array<{ nom: string; attendu: string; obtenu: string; ok: boolean }> = []
  const arrondi = (v: number): number => +v.toFixed(3)
  const fmt = (s: SectionTransverse): string => '[' + s.map(arrondi).join(', ') + ']'

  // Un ruban HORIZONTAL de rayon 10, points tous les 10 px, de x=0 à x=100.
  const ruban = new Float32Array(11 * 3)
  for (let i = 0; i <= 10; i++) {
    ruban[i * 3] = i * 10
    ruban[i * 3 + 1] = 0
    ruban[i * 3 + 2] = 10
  }

  // CAS 1 — un rectangle qui couvre la MOITIÉ BASSE du ruban (y de 0 à 20).
  // La normale d'un ruban horizontal est (0, 1) : u = +1 est le côté y > 0.
  // Attendu : [0, 1] partout, soit exactement la demi-largeur que Reda
  // demande (« prendre la moitié dans le sens de la longueur »).
  {
    const poly = [-50, 0.001, 150, 0.001, 150, 60, -50, 60]
    const s = sectionsTransverses(ruban, poly)
    const milieu = fmt(s[5]!)
    cas.push({
      nom: 'demi-largeur (moitié basse d’un ruban droit)',
      attendu: '[0, 1]',
      obtenu: milieu,
      ok: milieu === '[0, 1]',
    })
  }

  // CAS 2 — un rectangle qui couvre TOUT le ruban : la section entière.
  {
    const poly = [-50, -60, 150, -60, 150, 60, -50, 60]
    const s = sectionsTransverses(ruban, poly)
    const milieu = fmt(s[5]!)
    cas.push({
      nom: 'couverture totale',
      attendu: '[-1, 1]',
      obtenu: milieu,
      ok: milieu === '[-1, 1]',
    })
  }

  // CAS 3 — un rectangle À CÔTÉ du ruban : rien.
  {
    const poly = [-50, 200, 150, 200, 150, 300, -50, 300]
    const s = sectionsTransverses(ruban, poly)
    const milieu = fmt(s[5]!)
    cas.push({ nom: 'hors du ruban', attendu: '[]', obtenu: milieu, ok: milieu === '[]' })
  }

  // CAS 4 — une BANDE ÉTROITE au milieu de la largeur (y de −2 à +2), soit
  // 20 % du diamètre centré. C'est la « morsure au milieu » : le cas que le
  // découpage longitudinal ne sait pas exprimer du tout.
  {
    const poly = [-50, -2, 150, -2, 150, 2, -50, 2]
    const s = sectionsTransverses(ruban, poly)
    const milieu = fmt(s[5]!)
    cas.push({
      nom: 'morsure au milieu de la largeur',
      attendu: '[-0.2, 0.2]',
      obtenu: milieu,
      ok: milieu === '[-0.2, 0.2]',
    })
  }

  // CAS 5 — un lasso en U posé en travers : DEUX intervalles sur la même
  // section. C'est ce qui interdit de fusionner les paires ici.
  {
    const poly = [-50, -60, 150, -60, 150, -4, 20, -4, 20, 4, 150, 4, 150, 60, -50, 60]
    const s = sectionsTransverses(ruban, poly)
    const p = s[5]!
    cas.push({
      nom: 'lasso en U : deux morceaux sur une section',
      attendu: '2 paires',
      obtenu: `${String(p.length / 2)} paire(s) ${fmt(p)}`,
      ok: p.length === 4,
    })
  }

  // CAS 6 — LE CAS DE REDA : une coupe OBLIQUE. Le lasso traverse le ruban en
  // diagonale ; la LARGEUR prise doit varier continûment le long du tracé.
  //
  // C'est la largeur qu'on mesure, et pas une borne : une coupe PERPENDICULAIRE
  // — tout ce que le moteur savait faire — ne peut produire que 0 (dehors) ou 2
  // (toute la section). Une largeur intermédiaire qui GLISSE est la signature
  // de l'oblique, et elle ne dépend ni du côté pris ni du sens du polygone.
  // (Première rédaction de ce cas : je lisais la borne BASSE d'une coupe qui
  // fait varier la borne HAUTE — le test échouait sur du code juste.)
  {
    // Pente DOUCE (0,24) et non raide : le bord du lasso doit traverser les
    // 20 px de largeur en ~80 px de longueur pour que plusieurs points du tracé
    // tombent dans la transition. Avec une pente de 1,2 (première rédaction),
    // la traversée tenait en 17 px, soit UN point d'échantillonnage : le
    // profil `0 0 0 0 0 1 2 2 2 2 2` prouvait déjà l'oblique — une coupe
    // perpendiculaire ne peut produire que des 0 et des 2 — mais le seuil
    // demandait trois sections partielles. Le banc mesurait la finesse de son
    // propre échantillonnage, pas la géométrie.
    const poly = [-50, -60, 150, -60, 150, 24, -50, -24]
    const s = sectionsTransverses(ruban, poly)
    const largeurs = s.map((p) => {
      let w = 0
      for (let k = 0; k + 1 < p.length; k += 2) w += p[k + 1]! - p[k]!
      return w
    })
    // ASSERTION EN FORME CLOSE, et non un effectif. Le bord du lasso est la
    // droite y = 0,24x − 12 ; la largeur prise vaut donc
    // clamp(y_bord + r, 0, 2r) / r, soit analytiquement :
    const attendues = [0, 0.04, 0.28, 0.52, 0.76, 1, 1.24, 1.48, 1.72, 1.96, 2]
    // Compter les sections partielles laissait passer QUATRE sabotages
    // (tangente unilatérale, rayon figé, tampon tronqué, règle pair-impair) —
    // mesuré par la garde. Un compte ne contraint pas une géométrie : sur ce
    // ruban droit à rayon constant, la centrée ÉGALE l'unilatérale et le rayon
    // figé EST le bon rayon. Seules les onze valeurs les séparent.
    const ecart = Math.max(...largeurs.map((w, k) => Math.abs(w - attendues[k]!)))
    cas.push({
      nom: 'coupe OBLIQUE : la largeur prise suit la forme close',
      attendu: attendues.join(' '),
      obtenu: `${largeurs.map(arrondi).join(' ')} (écart max ${String(arrondi(ecart))})`,
      ok: ecart < 1e-3,
    })
  }

  // CAS 7 — REBROUSSEMENT (épingle à cheveux). Le tracé monte puis redescend
  // presque sur lui-même : la corde (i−1 → i+1) s'aligne sur la LARGEUR et la
  // différence centrée rendrait une « normale » PARALLÈLE au tracé. La pointe
  // répondait alors « rien de pris » alors qu'une lentille entière de son
  // disque est dans le lasso — T2 y aurait laissé une ENCOCHE, donc un défaut
  // de FORME que le risque n°1 du dossier promet de ne jamais produire.
  // C'est le cas NOMINAL de Reda : ses tracés sont des zigzags.
  {
    const epingle = new Float32Array([0, 0, 10, 0, 50, 10, 0.001, 0, 10])
    const poly = [1, -60, 200, -60, 200, 60, 1, 60] // demi-plan x ≥ 1
    const s = sectionsTransverses(epingle, poly)
    const pointe = s[1]!
    cas.push({
      nom: 'REBROUSSEMENT : la pointe ne disparaît pas',
      attendu: 'section non vide',
      obtenu: pointe.length === 0 ? '[] — la pointe a disparu' : fmt(pointe),
      ok: pointe.length > 0,
    })
  }

  // CAS 8 — RAYON VARIABLE. Sans lui, figer le rayon au point 0 passe le test :
  // sur un ruban à rayon constant, le mauvais rayon EST le bon. Ici le rayon
  // double le long du tracé, et la bande fixe (y ∈ [−5, 5]) doit donc prendre
  // une part DÉCROISSANTE de la largeur.
  {
    const cone = new Float32Array(5 * 3)
    for (let i = 0; i < 5; i++) {
      cone[i * 3] = i * 10
      cone[i * 3 + 1] = 0
      cone[i * 3 + 2] = 5 + i * 2.5 // rayon 5 → 15
    }
    const poly = [-50, -5, 150, -5, 150, 5, -50, 5]
    const s = sectionsTransverses(cone, poly)
    const parts = s.map((p) => (p.length === 2 ? p[1]! - p[0]! : 0))
    // r=5 → toute la section (2) ; r=15 → 10/15 = 0,667
    const decroit = parts[0]! > parts[4]! + 0.5
    cas.push({
      nom: 'RAYON VARIABLE : la part prise décroît quand le trait s’élargit',
      attendu: 'part(début) > part(fin) + 0,5',
      obtenu: parts.map(arrondi).join(' '),
      ok: decroit,
    })
  }

  // CAS 9 — LASSO AUTO-INTERSECTANT (deux tours dans le même sens). C'est le
  // seul cas qui verrouille la règle NON NULLE contre une dérive future : en
  // pair-impair, le double tour s'annule et la section sortirait VIDE.
  {
    const poly = [
      -50, -60, 150, -60, 150, 60, -50, 60,
      -40, -50, 140, -50, 140, 50, -40, 50,
    ]
    const s = sectionsTransverses(ruban, poly)
    const milieu = fmt(s[5]!)
    cas.push({
      nom: 'lasso AUTO-INTERSECTANT : règle non nulle, pas pair-impair',
      attendu: '[-1, 1]',
      obtenu: milieu,
      ok: milieu === '[-1, 1]',
    })
  }

  return { cas, ok: cas.every((c) => c.ok) }
}
