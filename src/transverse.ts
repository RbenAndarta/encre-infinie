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
 * Paramètres `t ∈ (0,1)` le long du segment AB où il croise un bord du
 * polygone, TRIÉS, écrits dans `segTs` ; renvoie leur nombre. Bord semi-ouvert
 * côté polygone (`u ∈ [0,1)`) pour ne pas compter deux fois un croisement
 * tombant sur un sommet partagé.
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
  const rx = bx - ax
  const ry = by - ay
  const m = poly.length / 2
  for (let i = 0, j = m - 1; i < m; j = i++) {
    const cx = poly[j * 2]!
    const cy = poly[j * 2 + 1]!
    const sx = poly[i * 2]! - cx
    const sy = poly[i * 2 + 1]! - cy
    const denom = rx * sy - ry * sx
    if (denom === 0) continue // parallèle
    const t = ((cx - ax) * sy - (cy - ay) * sx) / denom
    const u = ((cx - ax) * ry - (cy - ay) * rx) / denom
    if (t > 1e-7 && t < 1 - 1e-7 && u >= 0 && u < 1) {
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
        k--
      }
      segTs[k] = t
    }
  }
  return n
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
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xj = poly[j * 2]!
    const yj = poly[j * 2 + 1]!
    const xi = poly[i * 2]!
    const yi = poly[i * 2 + 1]!
    // Arête j→i. Bande semi-ouverte en y (`<=` d'un côté, `>` de l'autre) :
    // un sommet exactement à la hauteur `py` n'est compté qu'une seule fois.
    // `isLeft` = produit vectoriel (j→i) × (j→P) : > 0 ⇔ P est à gauche.
    if (yj <= py) {
      if (yi > py && (xi - xj) * (py - yj) - (px - xj) * (yi - yj) > 0) wn++
    } else if (yi <= py && (xi - xj) * (py - yj) - (px - xj) * (yi - yj) < 0) wn--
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
    // Les deux extrémités de la section, en u = −1 et u = +1.
    const ax = cx - nrm[0]! * r
    const ay = cy - nrm[1]! * r
    const bx = cx + nrm[0]! * r
    const by = cy + nrm[1]! * r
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
    out.push(iv)
  }
  return out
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
   * la TANGENTE DU PARENT au point de frontière, dans le sens du tracé, en px de
   * dessin et dans le repère de `baked` (donc celui de `points`).
   *
   * Elle n'est renseignée que là où le bout est une VRAIE coupure : un ruban qui
   * s'arrête sur un bout à embout ROND du trait n'a aucun plan à porter, et le
   * tessellateur ne le lirait pas (il n'y tranche pas). Un bout du trait qui
   * était DÉJÀ une coupure, lui, reçoit le plan que le parent PORTAIT
   * (`planTrait0`/`planTraitN`, lus sur sa brosse) — jamais une devinette
   * refaite sur sa géométrie, cf. `tangenteBout`.
   *
   * ⚠️ L'INVARIANT « LES DEUX CÔTÉS D'UNE MÊME COUPURE SONT TRANCHÉS PAR LE MÊME
   * PLAN » (le bloc `netCut` en fait sa raison d'être) N'EST PAS TENU ICI, et le
   * commentaire qui vivait à cette place affirmait le contraire. Il disait : les
   * deux rubans « naissent au même point de frontière, sur le MÊME segment ».
   * C'est faux, et faux par CONSTRUCTION : sur une coupe OBLIQUE, le morceau
   * pris APPARAÎT et le reste DISPARAÎT à des abscisses DIFFÉRENTES — c'est la
   * définition d'une coupe oblique. Mesuré sur une bande à 40°, trait de rayon
   * 20 : le reste finit à x = 216,8 et le pris commence à x = 183,2, donc deux
   * indices `i` distincts, donc deux évaluations distinctes. Le test d'identité
   * `gauche.dirEnd === pris.dirStart` rend **faux 14 fois sur 14** sur les
   * géométries obliques.
   *
   * CE QUI EST VRAI, et c'est plus étroit : les deux côtés reçoivent le même
   * plan quand les deux événements tombent au MÊME point — c'est-à-dire la coupe
   * PERPENDICULAIRE, précisément le cas où la tangente du parent donnait déjà la
   * même valeur des deux côtés. Ailleurs, ils reçoivent la tangente de DEUX
   * segments voisins du parent.
   *
   * POURQUOI C'EST INOFFENSIF AUJOURD'HUI, ET CE QUI LE RENDRAIT NOCIF : deux
   * segments voisins d'un tracé lissé sont quasi colinéaires, donc les deux
   * plans diffèrent d'un cheveu et la couture reste invisible. La marge tient à
   * la CONTINUITÉ de la grandeur qu'on y met. Y mettre une grandeur qui SAUTE
   * d'un point à l'autre — la normale d'une arête de lasso, par exemple — casse
   * l'invariant pour de bon : écart mesuré jusqu'à 80° avec un coude de lasso
   * dans la largeur du trait. Toute reprise de ce plan doit d'abord régler ça.
   */
  dirStart?: [number, number]
  dirEnd?: [number, number]
}

/**
 * Section transverse d'un point INTERPOLÉ le long du segment (i−1 → i), à la
 * normale DU SEGMENT (fixe le long de lui). C'est l'instrument de la bissection
 * de frontière : entre deux points de grille, où exactement l'intervalle
 * apparaît-il ?
 */
function sectionSegmentAu(
  baked: Float32Array,
  i: number,
  tt: number,
  poly: number[],
  iv: number[],
): void {
  iv.length = 0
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
  for (let k = 0; k <= nc; k++) {
    const t1 = k < nc ? segTs[k]! : 1
    if (t1 > t0) {
      const tm = (t0 + t1) / 2
      if (pointInPoly(sax + (sbx - sax) * tm, say + (sby - say) * tm, poly)) iv.push(2 * t0 - 1, 2 * t1 - 1)
    }
    t0 = t1
  }
}

/** COMPLÉMENT d'un jeu d'intervalles sur [−1, 1], écrit dans `out`. Une seule
 * définition — la boucle de `rubansDepuisSections` et la bissection du DEHORS
 * en ont toutes deux besoin, et deux copies divergeraient (leçon n°94). */
function complementIv(src: number[], out: number[]): void {
  out.length = 0
  let cur = -1
  for (let k = 0; k + 1 < src.length; k += 2) {
    if (src[k]! - cur > 1e-9) out.push(cur, src[k]!)
    cur = Math.max(cur, src[k + 1]!)
  }
  if (1 - cur > 1e-9) out.push(cur, 1)
}

/** Tampons de la bissection — la recherche est strictement séquentielle.
 * `ivBiss2` porte le complément quand on bissecte un ruban DEHORS. */
const ivBiss: number[] = []
const ivBiss2: number[] = []

/** Résultat de la bissection, tampon module (hors chemin chaud, mais appelé
 * par frontière : pas d'objet neuf par appel). `t` est la borne GÉNÉREUSE ;
 * `fa`/`fb` est l'intervalle lu du CÔTÉ OÙ IL EXISTE. */
const bissRes = { t: 0, fa: 0, fb: 0 }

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
    sectionSegmentAu(baked, i, tt, poly, ivBiss)
    const iv = inside ? ivBiss : (complementIv(ivBiss, ivBiss2), ivBiss2)
    for (let k = 0; k + 1 < iv.length; k += 2) {
      if (iv[k]! < b && iv[k + 1]! > a) {
        bissRes.fa = iv[k]!
        bissRes.fb = iv[k + 1]!
        vu = true
        return true
      }
    }
    return false
  }
  // Repli si aucune évaluation n'aboutit : l'intervalle du point d'ANCRAGE.
  bissRes.fa = a
  bissRes.fb = b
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
  bissRes.t = sens === 'apparition' ? lo : hi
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
  const clore = (o: Ouvert, capEnd: boolean, dirEnd: [number, number] | undefined): void => {
    // Moins de deux points : rien de tessellable — même seuil que ClipRun.
    if (o.pts.length >= 6)
      finis.push({
        points: Float32Array.from(o.pts),
        inside: o.inside,
        capStart: o.capStart,
        capEnd,
        dirStart: o.dirStart,
        dirEnd,
      })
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
    // Paires INTÉRIEURES de largeur non nulle. Les `[0,0]` (pointe effilée
    // prise sur largeur nulle) sont écartés ICI et pas dans T1 : ils portent
    // l'information « le tracé passe par là », mais aucune matière — et
    // surtout ils ne doivent PAS trancher le complément en deux.
    const dedans: number[] = []
    for (let k = 0; k + 1 < sec.length; k += 2)
      if (sec[k + 1]! - sec[k]! > 1e-9) dedans.push(sec[k]!, sec[k + 1]!)
    // Le COMPLÉMENT = le dehors. C'est lui qui fait que le reste du trait
    // survit à la découpe : les sections ne décrivent que le pris. PAR
    // `complementIv`, obligatoirement : l'appariement compare `o.a`/`o.b`
    // issus d'ICI, la bissection place ses frontières avec le complément de
    // LÀ-BAS — deux définitions divergeraient exactement comme le défaut B.
    // (Tableau frais et non tampon module : il est capturé par `traiter` et
    // par la boucle de disparition dans la même itération.)
    const dehors: number[] = []
    complementIv(dedans, dehors)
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
      const capRond = (i === 0 && capStartTrait) || (i === n - 1 && capEndTrait)
      const mid = capRond ? 0 : (a + b) / 2
      const half = capRond ? 1 : (b - a) / 2
      const px = cx + (okN ? nrm[0]! * mid * r : 0)
      const py = cy + (okN ? nrm[1]! * mid * r : 0)
      const pw = half * r
      if (pris) {
        pris.vu = true
        pris.a = a
        pris.b = b
        pris.pts.push(px, py, pw)
        rest.push(pris)
      } else {
        const pts: number[] = []
        if (i > 0) {
          // PRÉFIXE AU POINT DE FRONTIÈRE, bissecté le long du segment — l'équi-
          // valent du point de croisement que le clip longitudinal insère. Le
          // ruban commence là où l'intervalle apparaît vraiment, pas au point de
          // grille suivant (encoche d'un pas) ni un pas entier en arrière
          // (sur-couverture hors zone exemptée, refusée par l'oracle).
          bissectionFrontiere(baked, i, a, b, polyRef, 'apparition', inside)
          const tf = bissRes.t
          const fx = pcx + (cx - pcx) * tf
          const fy = pcy + (cy - pcy) * tf
          const fr = pr + (r - pr) * tf
          const fmid = (bissRes.fa + bissRes.fb) / 2
          const fhalf = (bissRes.fb - bissRes.fa) / 2
          // normale du SEGMENT au point de frontière (cf. `snx`/`sny` plus haut)
          pts.push(fx + snx * fmid * fr, fy + sny * fmid * fr, fhalf * fr)
        }
        pts.push(px, py, pw)
        rest.push({
          pts,
          inside,
          capStart: i === 0 ? capStartTrait : false,
          // Ouvert au point 0 : le bout est celui du TRAIT, donc son plan est
          // celui que le parent portait (`dirTrait0`, nul si l'embout est rond
          // — il n'y a alors rien à trancher). Ouvert ailleurs : le bout est une
          // coupure, et son plan est la tangente du segment de frontière.
          dirStart: i === 0 ? dirTrait0 : dirSeg,
          a,
          b,
          vu: true,
        })
      }
    }
    for (let k = 0; k + 1 < dedans.length; k += 2) traiter(dedans[k]!, dedans[k + 1]!, true)
    for (let k = 0; k + 1 < dehors.length; k += 2) traiter(dehors[k]!, dehors[k + 1]!, false)
    // MERGE, disparition : un ruban non-vu se ferme ICI — avec le débord d'un
    // pas en avant (son dernier intervalle, aux données du point courant),
    // symétrique du débord d'ouverture.
    for (const o of ouverts) {
      if (o.vu) continue
      if (i > 0) {
        bissectionFrontiere(baked, i, o.a, o.b, polyRef, 'disparition', o.inside)
        const tf = bissRes.t
        const fx = pcx + (cx - pcx) * tf
        const fy = pcy + (cy - pcy) * tf
        const fr = pr + (r - pr) * tf
        const fmid = (bissRes.fa + bissRes.fb) / 2
        const fhalf = (bissRes.fb - bissRes.fa) / 2
        o.pts.push(fx + snx * fmid * fr, fy + sny * fmid * fr, fhalf * fr)
      }
      // Fermé en cours de tracé : le bout est une COUPURE, et son plan est la
      // tangente du MÊME segment que celui qui vient d'ouvrir son voisin.
      clore(o, false, dirSeg)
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
