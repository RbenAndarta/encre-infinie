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
