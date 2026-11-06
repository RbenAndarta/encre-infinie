import type { StrokeRec } from './types'

/**
 * MOTEUR-ORDRE (Temps 2, point 1) — le CONTRAT NUMÉRIQUE de `StrokeRec.order`
 * et les DEUX tris d'empilement qui en dépendent.
 *
 * Rappel du chantier (docs/moteur-ordre.md) : `id` = identité pure (index
 * `strokes[]`, clefs de persistance / index spatial / slots de chunk),
 * `order` = ordre d'empilement (profondeur, zIndex, portée de gomme,
 * contiguïté de recuisson). À la création `order = id` ; à la DÉCOUPE les
 * morceaux héritent `order = parent.order + ε·i` — donc FRACTIONNAIRE.
 *
 * Deux sites triaient encore par `id` en Temps 1 (bit-identiques tant que
 * `order === id`) parce que l'`id` y sert À LA FOIS de clé de tri ET de clé de
 * lookup `strokes[id]` : la recuisson de cellule (`chunkfield.ts`) et la
 * cuisson de tuile (`tiles.ts`). Les deux passent désormais par ce module :
 * on trie SUR `order`, on garde `id` pour le lookup.
 *
 * ## Le contrat sur `order`
 *
 * `order` est un réel POSITIF (`0 ≤ order < ORDER_MAX`), multiple de
 * `1 / ORDER_UNIT` (1/1024). Ce n'est pas une coquetterie : c'est ce qui permet au tri
 * de tuile (jusqu'à 60 000 traits, dans un chemin budgété) de rester un tri
 * par base sur clé ENTIÈRE au lieu d'un tri par comparateur. Mesuré sur la
 * machine cible, tri complet (calque + ordre) :
 *
 * |       n |  ancien (clé composite) | tri par base | comparateur |
 * |---------|-------------------------|--------------|-------------|
 * |       4 |              0,0006 ms  |   0,0057 ms  |           — |
 * |     512 |              0,0137 ms  |   0,0134 ms  |           — |
 * |   4 096 |              0,202 ms   |   0,088 ms   |           — |
 * |  60 000 |              3,5 ms     |   1,6 ms     |    ~6-13 ms |
 *
 * Soit : au pire **+5 µs** sur une tuile quasi vide, gain net dès n ≈ 500,
 * ×2,2 à 60 000. (Deux protocoles de mesure donnent le signe opposé à n = 4 —
 * l'ancien code alloue un `Float64Array` par appel, que le JIT escamote en
 * microbanc mais pas en vrai. On retient la borne pessimiste : +5 µs, soit
 * 0,17 % du budget de 3 ms d'une cuisson.)
 *
 * Granularité : le pas de profondeur est `8e-7` par unité d'`order`, soit
 * ~6,7 quanta du depth buffer D24 après transformation de viewport (leçon
 * n°42). Deux `order` distants de ε ne se séparent en PROFONDEUR que si
 * ε ≳ 0,15, soit ~10 unités de 1/64. La résolution 1/64 est donc plus fine
 * que ce que la profondeur sait trancher — c'est voulu : l'ordre de PEINTURE
 * des translucides (flux ordonné, leçon n°41) et la contiguïté de recuisson,
 * eux, exploitent toute la finesse. Le dimensionnement de ε à la découpe
 * (point 4 du chantier) reste une décision à part.
 */

/**
 * Résolution du champ `order` : tout `order` est un multiple de `1/1024`.
 *
 * 1024 et non 64 : avec 64, une découpe ne dispose que de 33 créneaux
 * distincts dans un espace libre d'une unité — un lasso qui traverse plusieurs
 * fois un zigzag dépasse ce plafond, et le compteur d'épuisement se mettrait à
 * compter en usage NORMAL, perdant sa valeur d'alarme. 1024 en donne 513, et
 * reste rétrocompatible (tout multiple de 1/64 est multiple de 1/1024).
 * `ORDER_MAX` tombe à 4,19 M, toujours très au-dessus du plancher de
 * profondeur (~1,2 M, cf. `Chunk.depthFor`), donc rien ne se resserre en
 * pratique.
 */
export const ORDER_UNIT = 1024
/** Borne STRICTE de `order` (`order * ORDER_UNIT` doit tenir sur 32 bits) :
 * le contrat est `0 ≤ order < ORDER_MAX`, soit 67 108 864 traits — bien
 * au-delà du plancher de profondeur (~1,2 M, cf. `Chunk.depthFor`). */
export const ORDER_MAX = 2 ** 32 / ORDER_UNIT
/** Nombre de calques au-delà duquel le tri de tuile bascule sur le repli
 * (`MAX_LAYERS` vaut 64 dans `layers.ts` : marge ×4). */
const MAX_LAYERS_FAST = 256
/** Seaux d'une passe de tri par base — 8 bits, cf. la mesure dans le tri. */
const RADIX_BUCKETS = 256

/** Quantifie une valeur d'`order` sur la grille du contrat. */
export function quantizeOrder(v: number): number {
  return Math.round(v * ORDER_UNIT) / ORDER_UNIT
}

/**
 * Le plus petit `order` STRICTEMENT supérieur à `order`, borné à l'entier
 * suivant. C'est la place disponible pour glisser des morceaux derrière un
 * trait sans déranger personne.
 *
 * Balayage complet de `strokes` : hors chemin chaud (une découpe est un geste),
 * et il n'existe pas d'index trié des `order` — en construire un coûterait plus
 * cher que ce balayage pour le nombre de traits qu'un lasso peut couper.
 */
export function nextOrderAbove(order: number, strokes: StrokeRec[]): number {
  let best = Math.floor(order) + 1
  for (let i = 0; i < strokes.length; i++) {
    // Les traits EFFACÉS comptent : `deleted` n'est qu'un drapeau, l'`order`
    // reste RÉSERVÉ et un ⌘Z peut ressusciter le trait. Les sauter laisserait
    // allouer des morceaux sur un créneau repris ensuite → deux traits au même
    // casier de profondeur, soit exactement le bug de croisement translucide
    // de la leçon n°42, fabriqué par nous.
    const o = strokes[i]!.order
    if (o > order && o < best) best = o
  }
  return best
}

/**
 * ORDRES DES MORCEAUX D'UNE DÉCOUPE (moteur-ordre Temps 2, point 4 — LE fix du
 * dé-gommage, leçon n°56).
 *
 * Tous les morceaux gardent EXACTEMENT l'`order` du parent. Tout ce qui
 * référençait sa place continue donc de fonctionner à l'identique : une gomme
 * d'`order` supérieur mord toujours les morceaux (plus de dé-gommage), un
 * trait qui recouvrait le parent le recouvre encore.
 *
 * **Pourquoi un ordre PARTAGÉ et non un étalement** (leçon n°61) : les
 * morceaux voisins se RECOUVRENT au point de jonction (disque de rayon `r`).
 * Or l'`order` pilote la profondeur, et c'est le depth buffer qui empêche un
 * trait translucide de s'auto-assombrir — tous ses fragments partagent une
 * profondeur, donc `LESS` rejette les recouvrements. Donner des `order`
 * DISTINCTS aux morceaux les sépare en profondeur : leurs recouvrements se
 * blendent alors deux fois et chaque coupure laisse un demi-disque plus
 * sombre (mesuré : alpha 29 → 45 sur un surligneur, +55 %, visible à l'œil au
 * zoom de travail). Un ordre partagé les remet dans le régime d'un trait
 * unique — ce qu'ils sont moralement.
 *
 * L'ordre de PEINTURE des translucides est préservé sans les distinguer : les
 * tris d'empilement sont stables (ES2019 pour `Array.sort`, tri par base pour
 * les tuiles) et les morceaux sont insérés dans l'ordre du tracé.
 *
 * `nextOrder` n'est plus utilisé, mais reste au contrat : il redeviendra
 * nécessaire le jour où l'on voudra réordonner un morceau isolément (ce que
 * Procreate ne permet pas non plus à l'intérieur d'un tracé).
 */
export function allocateSplitOrders(parentOrder: number, count: number, _nextOrder: number): number[] {
  const out: number[] = []
  for (let i = 0; i < count; i++) out.push(parentOrder)
  return out
}

/**
 * PLANCHER DE PROFONDEUR, en unités d'`order` : `Chunk.depthFor` sature vers
 * 1,2 M. C'est la ressource que la dérive des `order` consomme, et c'est donc en
 * fraction de CE nombre que la consommation se lit (`__encre.state()`).
 */
export const ORDER_PLANCHER = 1.2e6

/**
 * Fraction du plancher au-delà de laquelle le document se recompacte AU
 * CHARGEMENT (`Compress ZIndexes`).
 *
 * La moitié, et pas 90 % : la recompaction n'a lieu qu'au chargement, donc entre
 * deux occasions il peut se passer une session entière de dessin. Déclencher au
 * dernier moment reviendrait à parier que cette session-là ne consommera pas les
 * 10 % restants. La moitié laisse 600 000 unités d'avance — plusieurs ordres de
 * grandeur au-dessus de ce qu'une session produit — tout en gardant un signal
 * clair quand elle se déclenche (la console le dit, chiffres à l'appui).
 */
export const ORDER_COMPACT_SEUIL = 0.5

/**
 * COMPRESS ZINDEXES (vague 6, T12) — recompacte les `order` du document en
 * préservant STRICTEMENT l'empilement, et rend le nouveau compteur de document.
 *
 * Pourquoi la routine existe (mur n°7 du plan de vague) : les `order` ne se
 * recompactent JAMAIS tout seuls. Ils ne sont pas recyclés à la suppression (un
 * trait effacé garde son créneau — un ⌘Z peut le ressusciter, cf.
 * `nextOrderAbove`), ils ne sont pas re-dérivés au chargement (les ids sont
 * compactés, les ordres restitués tels quels — leçon n°36 appliquée aux SEULS
 * ids), et Arrange en consommera. Dessiner mille traits, en effacer neuf cents,
 * recharger : cent traits pour un compteur à mille. La dérive est monotone, le
 * plancher est la PROFONDEUR, et l'app native d'Endless Paper expose exactement
 * les deux commandes qui manquaient ici (`Compress ZIndexes`, `Fix Broken
 * ZIndexes`) — confirmation empirique que le problème est réel, pas théorique.
 *
 * ═══ LES DEUX INVARIANTS, ET COMMENT ILS SONT TENUS ═══
 *
 * 1. **`oᵢ < oⱼ` ⟹ `nᵢ < nⱼ`** — on numérote les valeurs DISTINCTES dans l'ordre
 *    croissant. Aucune paire ne peut donc changer de côté : c'est une bijection
 *    croissante, pas une réattribution.
 * 2. **`oᵢ = oⱼ` ⟹ `nᵢ = nⱼ`** — et celui-là est le vrai piège. Les morceaux
 *    d'une découpe PARTAGENT l'ordre du parent (leçon n°61) : les séparer en
 *    profondeur ferait blender deux fois leurs recouvrements et rendrait un
 *    demi-disque plus sombre à CHAQUE coupure du document (mesuré alpha 29 → 45
 *    sur un surligneur). Une recompaction naïve « je numérote les traits triés »
 *    ferait exactement ça, en une ligne, sur tout le document, en silence. On
 *    numérote donc les VALEURS, jamais les traits.
 *
 * Les traits EFFACÉS participent, pour la raison qui leur réserve déjà leur
 * créneau : `deleted` n'est qu'un drapeau et un ⌘Z les ramène. Les sauter les
 * ferait revenir à une profondeur qui ne serait plus la leur.
 *
 * Pas de 1 — l'entier, donc la grille de `quantizeOrder` (`ORDER_UNIT` sous la
 * virgule) reste entièrement libre entre deux voisins. Il n'y a plus rien à
 * réserver au-dessus d'un trait : depuis la leçon n°61, une découpe ne consomme
 * AUCUN créneau (`allocateSplitOrders` rend l'ordre du parent, N fois).
 *
 * Hors chemin chaud, sans discussion : appelée au CHARGEMENT (rien n'est encore
 * monté ni cuit, c'est le seul instant où changer une profondeur ne coûte pas une
 * reconstruction) ou par la sonde de banc. Jamais par un geste, jamais par frame.
 */
/** `autres` (A62 B7) : des planchers portés HORS des traits (le plancher
 * d'écrêtage d'un calque), recalés en place par la même règle — `p` passe à 0
 * au rang 0 (toute l'encre est au-dessus : le plancher ne sert plus à rien). */
export function compacterOrdres(
  strokes: StrokeRec[],
  autres: { p: number }[] = [],
): { compteur: number; reecrit: boolean } {
  if (strokes.length === 0) return { compteur: 0, reecrit: false }
  const distincts = [...new Set(strokes.map((s) => s.order))].sort((a, b) => a - b)
  // DÉJÀ COMPACT : on ne réécrit rien. La fonction serait de toute façon
  // l'identité sur les valeurs (`distincts[i] === i` pour tout `i` est
  // exactement la définition), mais l'appelant a besoin de le savoir SANS avoir
  // à raisonner : il décide de réécrire le disque et de reconstruire le champ
  // sur ce retour — `reecrit`, et JAMAIS une déduction tirée du compteur. Un
  // document à remplissages (T4) porte des `order` fractionnaires qui n'ont
  // consommé aucune unité : ses valeurs distinctes peuvent DÉPASSER le compteur
  // d'avant, la compaction les réécrit quand même, et « rien de gagné » n'y veut
  // pas dire « rien de réécrit » (l'appelant remettait l'ancien compteur, sans
  // persister ni reconstruire : collision d'`order` au trait suivant). Une
  // routine de maintenance qui mute d'abord et s'annule ensuite est une routine
  // dont on ne peut pas prouver l'inertie.
  let identite = true
  for (let i = 0; i < distincts.length; i++) {
    if (distincts[i] !== i) {
      identite = false
      break
    }
  }
  if (identite) return { compteur: distincts.length, reecrit: false }
  const neuf = new Map<number, number>()
  for (let i = 0; i < distincts.length; i++) neuf.set(distincts[i]!, i)
  /** Le rang de la première valeur ≥ `p` (dichotomie : `p` peut ne plus être
   * l'`order` de personne). */
  const rang = (p: number): number => {
    let lo = 0
    let hi = distincts.length
    while (lo < hi) {
      const mi = (lo + hi) >> 1
      if (distincts[mi]! < p) lo = mi + 1
      else hi = mi
    }
    return lo
  }
  for (const a of autres) {
    const lo = rang(a.p)
    a.p = lo > 0 ? lo : 0
  }
  for (const s of strokes) {
    s.order = neuf.get(s.order)!
    // LE PLANCHER D'UNE BANDE (A40) suit la même bijection : c'est un `order`, et
    // il désigne « le premier `order` ≥ lui ». Recalé sur le rang de cette valeur,
    // la bande mord exactement les mêmes traits qu'avant la compaction. Rang 0 =
    // rien en dessous : la clef disparaît, comme sur une bande qui n'en a jamais eu.
    if (s.forme === undefined && s.plancher !== undefined) {
      const lo = rang(s.plancher)
      if (lo > 0) s.plancher = lo
      else delete s.plancher
    }
    // LE PLANCHER DE VERROU (A62), même règle : l'objet garde exactement le même
    // domaine d'encre.
    if (s.plancherVerrou !== undefined) {
      const lo = rang(s.plancherVerrou)
      if (lo > 0) s.plancherVerrou = lo
      else delete s.plancherVerrou
    }
  }
  return { compteur: distincts.length, reecrit: true }
}

/**
 * LE PLANCHER D'UN OBJET (A40) — celui d'une bande de gomme, 0 pour tout le reste
 * (une bande sans plancher, un trait d'encre, un aplat). Cf. `TraitRec.plancher`.
 */
export function plancherDe(s: StrokeRec): number {
  return s.forme === undefined && s.erase ? (s.plancher ?? 0) : 0
}

/**
 * LE PLANCHER DE VERROU D'UN OBJET (A62) — celui d'un objet sous Alpha Lock qui
 * n'est pas une gomme, 0 pour tout le reste. Cf. `ObjetCommun.plancherVerrou`.
 */
export function plancherVerrouDe(s: StrokeRec): number {
  return s.alphaLocked && !s.erase ? (s.plancherVerrou ?? 0) : 0
}

/**
 * LE PLUS GRAND PLANCHER ≤ `cle` dans `planchers` (triés, sans doublon, tous
 * > 0), ou 0 s'il n'y en a pas — dichotomie, O(log n).
 */
export function plancherSous(planchers: readonly number[], cle: number): number {
  const lo = rangSous(planchers, cle)
  return lo === 0 ? 0 : planchers[lo - 1]!
}

/** Le NOMBRE de planchers ≤ `cle` — le rang de l'ère (0 = la première). C'est
 * aussi l'ÉTIQUETTE de stencil de l'ère (A62, `stencilere.ts`). */
export function rangSous(planchers: readonly number[], cle: number): number {
  let lo = 0
  let hi = planchers.length
  while (lo < hi) {
    const mi = (lo + hi) >> 1
    if (planchers[mi]! <= cle) lo = mi + 1
    else hi = mi
  }
  return lo
}

/** Le RANG de l'ère d'un objet (0 … `planchers.length`), même règle que `ereDe` —
 * pour qui trie par ère (la cuisson des tuiles) plutôt qu'il ne la nomme. */
export function rangEre(planchers: readonly number[], s: StrokeRec): number {
  return rangSous(planchers, s.forme === undefined && s.erase ? (s.plancher ?? 0) : s.order)
}

/**
 * L'ÈRE D'UN OBJET DANS SON CALQUE (A40) — la PORTÉE DE PROFONDEUR où il se dessine.
 *
 * Une bande de gomme mord par le tampon de profondeur tout ce qui se dessine
 * APRÈS elle avec un `order` plus petit que le sien. Un plancher (« ne mord pas
 * sous `p` ») ne s'exprime donc PAS en profondeur : l'encre d'`order` < p est
 * plus lointaine que la bande, donc rejetée, quoi qu'on fasse de la profondeur
 * (et l'encre qu'elle DOIT mordre est au-dessus de celle qu'elle ne doit pas
 * mordre). Il s'exprime en ORDRE DE DESSIN : tout ce qui est sous `p` se dessine
 * AVANT la bande, qui ne peut plus le toucher — exactement ce qui protège déjà
 * l'encre d'un calque du dessous (`layers.ts`, un tampon par calque ; `tiles.ts`,
 * les gommes en tête de LEUR plage).
 *
 * Les planchers d'un calque le découpent donc en ÈRES successives, dessinées
 * l'une après l'autre dans le même tampon de profondeur : l'ère d'une ENCRE est
 * le plus grand plancher ≤ son `order` ; celle d'une BANDE, son propre plancher
 * (0 : elle se dessine en tête de tout et mord toute l'encre plus ancienne, comme
 * toujours). L'ère est rendue sous la forme du plancher qui l'ouvre (0 pour la
 * première) — une valeur, pas un rang : un plancher ajouté plus tard ne
 * renumérote personne.
 *
 * Un calque SANS plancher (tous, avant A40) : une comparaison, et 0.
 */
export function ereDe(planchers: readonly number[], s: StrokeRec): number {
  if (planchers.length === 0) return 0
  return plancherSous(planchers, s.forme === undefined && s.erase ? (s.plancher ?? 0) : s.order)
}

/**
 * Tri ASCENDANT d'un tableau d'ids par l'`order` de leur trait, GÉNÉRAL
 * (aucun plafond, aucune hypothèse sur `order` hors « comparable »).
 *
 * Coût de comparateur : réservé aux PETITS lots — la recuisson de cellule
 * (`chunkfield.ts`) porte au plus quelques milliers de traits
 * (MAX_STROKES_PER_CHUNK = 256 par entrée, segment de flux 4096) — et au
 * repli du tri de tuile. Sert aussi de VÉRITÉ DE RÉFÉRENCE au tri par base
 * ci-dessous (cf. `orderSortSelfTest`).
 */
export function sortIdsByOrder(ids: number[], strokes: StrokeRec[]): void {
  ids.sort((a, b) => strokes[a]!.order - strokes[b]!.order)
}

/**
 * Tri ASCENDANT d'un tableau d'ids par (ordre du CALQUE, puis `order` du
 * trait) — l'empilement inter-calques prime, comme le veut la cuisson à plat
 * du champ lointain.
 *
 * Tri par base stable en 4 passes (les 32 bits d'`order` en point-fixe, 8 bits
 * à la fois) + une passe de comptage sur le calque, sur une PERMUTATION
 * D'INDICES : jamais de
 * résolution d'ordre dans un comparateur (~1 M d'appels sur une tuile dense),
 * jamais d'allocation dans le chemin budgété (échafaudage réutilisé). Les ids
 * restent des ids : ils ne sont plus JAMAIS la clé de tri.
 *
 * Repli explicite (jamais silencieux — leçon n°30) : si le contrat sur
 * `order` ou le nombre de calques est dépassé, on retombe sur le comparateur
 * général, correct mais plus lent — `console.warn` une fois (pour l'attraper
 * en session) ET compteur permanent `__encre.state().orderFallbacks` (pour
 * qu'un hoquet répété reste MESURABLE, pas seulement signalé une fois).
 */
export function sortIdsByLayerThenOrder(
  ids: number[],
  strokes: StrokeRec[],
  layerOrderOf: (layerId: number) => number,
): void {
  const n = ids.length
  if (n < 2) return
  const fixed = grow(n)
  const layer = scratchLayer!
  for (let i = 0; i < n; i++) {
    const s = strokes[ids[i]!]!
    const f = s.order * ORDER_UNIT
    const l = layerOrderOf(s.layerId)
    if (!(f >= 0) || f >= 4294967296 || !Number.isInteger(f) || l < 0 || l >= MAX_LAYERS_FAST) {
      warnFallback(s.order, l)
      ids.sort((a, b) => {
        const sa = strokes[a]!
        const sb = strokes[b]!
        const d = layerOrderOf(sa.layerId) - layerOrderOf(sb.layerId)
        return d !== 0 ? d : sa.order - sb.order
      })
      return
    }
    fixed[i] = f
    layer[i] = l
  }
  let src = scratchA!
  let dst = scratchB!
  for (let i = 0; i < n; i++) src[i] = i
  // Passes 1-4 : les 32 bits d'`order` en point-fixe, 8 bits à la fois.
  //
  // 8 bits et non 16 : le coût d'une passe = n + le BALAYAGE DES SEAUX, et à
  // 65 536 seaux ce dernier écrase tout sur les petits lots — 0,125 ms par
  // cuisson quelle que soit la taille, alors que la tuile ÉPARSE (quelques
  // dizaines de traits) est le cas courant et que la cuisson est budgétée à
  // 3 ms (signalement de la garde du chemin chaud). Avec 256 seaux le coût
  // fixe redevient négligeable et les 4 passes restent MESURÉES meilleures que
  // l'ancien tri natif sur TOUT le domaine (n=4 : 0,0013 vs 0,0022 ms ;
  // n=1024 : 0,019 vs 0,030 ; n=60 000 : 1,15 vs 4,12) — donc aucun seuil et
  // aucun second chemin qui ne serait jamais exercé.
  for (let shift = 0; shift < 32; shift += 8) {
    const res = radixPass(src, dst, fixed, n, shift)
    dst = src
    src = res
  }
  // Passe 5 : le calque, STABLE — donc l'ordre intra-calque déjà obtenu tient.
  const cnt = counts!
  cnt.fill(0, 0, MAX_LAYERS_FAST)
  for (let i = 0; i < n; i++) {
    const b = layer[src[i]!]!
    cnt[b] = cnt[b]! + 1
  }
  let acc = 0
  for (let v = 0; v < MAX_LAYERS_FAST; v++) {
    const c = cnt[v]!
    cnt[v] = acc
    acc += c
  }
  for (let i = 0; i < n; i++) {
    const j = src[i]!
    const b = layer[j]!
    const p = cnt[b]!
    cnt[b] = p + 1
    dst[p] = j
  }
  // Réécriture en place : `dst` porte la permutation finale des POSITIONS.
  const out = grow2(n)
  for (let i = 0; i < n; i++) out[i] = ids[dst[i]!]!
  for (let i = 0; i < n; i++) ids[i] = out[i]!
}

/** Une passe de tri par base sur 8 bits ; renvoie le tableau qui porte le résultat. */
function radixPass(
  src: Uint32Array,
  dst: Uint32Array,
  key: Uint32Array,
  n: number,
  shift: number,
): Uint32Array {
  const cnt = counts!
  cnt.fill(0, 0, RADIX_BUCKETS)
  for (let i = 0; i < n; i++) {
    const b = (key[src[i]!]! >>> shift) & 0xff
    cnt[b] = cnt[b]! + 1
  }
  let acc = 0
  for (let v = 0; v < RADIX_BUCKETS; v++) {
    const c = cnt[v]!
    cnt[v] = acc
    acc += c
  }
  for (let i = 0; i < n; i++) {
    const j = src[i]!
    const b = (key[j]! >>> shift) & 0xff
    const p = cnt[b]!
    cnt[b] = p + 1
    dst[p] = j
  }
  return dst
}

// Échafaudage réutilisé : une cuisson de tuile à la fois, appel synchrone et
// non réentrant — zéro allocation dans le chemin budgété. Ce qui le justifie,
// ce ne sont PAS les compteurs (1 Ko depuis le passage à 256 seaux) mais les
// tableaux par trait : 18 octets × n, soit ~1,08 Mo à 60 000 traits, qu'on ne
// veut pas réallouer à chaque cuisson sur le plancher 8 Go.
let scratchA: Uint32Array | null = null
let scratchB: Uint32Array | null = null
let scratchOut: Uint32Array | null = null
let scratchFixed: Uint32Array | null = null
let scratchLayer: Uint16Array | null = null
let counts: Uint32Array | null = null

function grow(n: number): Uint32Array {
  if (!scratchA || scratchA.length < n) {
    scratchA = new Uint32Array(n)
    scratchB = new Uint32Array(n)
    scratchFixed = new Uint32Array(n)
    scratchLayer = new Uint16Array(n)
  }
  // `counts` sert à DEUX unités : index de seau radix (< RADIX_BUCKETS) et
  // rang de calque (< MAX_LAYERS_FAST). Les deux valent 256 aujourd'hui, mais
  // c'est une coïncidence : relever MAX_LAYERS_FAST écrirait hors bornes, ce
  // qui en JS est un no-op SILENCIEUX sur un TypedArray (et une lecture rend
  // `undefined` → NaN → `dst[NaN] = j`, no-op aussi) — permutation à moitié
  // écrite, traits mé-ordonnés au loin, zéro exception, zéro log. Leçon n°50
  // dans sa forme la plus vicieuse : deux unités qui partagent un tampon.
  if (!counts) counts = new Uint32Array(Math.max(RADIX_BUCKETS, MAX_LAYERS_FAST))
  return scratchFixed!
}

function grow2(n: number): Uint32Array {
  if (!scratchOut || scratchOut.length < n) scratchOut = new Uint32Array(n)
  return scratchOut
}

/**
 * Compteur de replis, exposé au banc (`__encre.state().orderFallbacks`) : un
 * repli coûte ~6 ms à 60 000 traits, soit le double du budget d'une cuisson.
 * Un simple `console.warn` UNE fois rendrait le hoquet silencieux et permanent
 * ensuite (signalement de la garde) — il doit rester MESURABLE, pas seulement
 * signalé.
 */
let fallbacks = 0
export function orderFallbackCount(): number {
  return fallbacks
}

let warned = false
function warnFallback(order: number, layerOrder: number): void {
  fallbacks++
  if (warned) return
  warned = true
  console.warn(
    `[moteur-ordre] contrat d'ordre dépassé (order=${order}, calque=${layerOrder}) — ` +
      `tri de tuile en repli par comparateur (correct, plus lent). ` +
      `Compteur : __encre.state().orderFallbacks`,
  )
}

/**
 * Auto-test du tri par base contre la vérité de référence (le comparateur) —
 * exposé au banc (`__encre.orderSort()`), pas appelé en production. Deux tris
 * qui portent la MÊME sémantique doivent être prouvés égaux, sinon ils
 * divergent en silence (leçon n°27 : une règle se teste dans chaque chemin).
 */
export function orderSortSelfTest(cases = 40): string {
  const legacy = legacyEquivalence(cases)
  if (legacy) return legacy
  let worst = ''
  for (let c = 0; c < cases; c++) {
    const n = 1 + Math.floor(Math.random() * 3000)
    const strokes: StrokeRec[] = []
    const ids: number[] = []
    for (let i = 0; i < n; i++) {
      const whole = Math.floor(Math.random() * 5000)
      const frac = Math.floor(Math.random() * ORDER_UNIT) / ORDER_UNIT
      strokes.push({
        order: whole + frac,
        layerId: Math.floor(Math.random() * 6),
      } as unknown as StrokeRec)
      ids.push(i)
    }
    const lo = (layerId: number): number => layerId
    const ref = [...ids].sort((a, b) => {
      const d = lo(strokes[a]!.layerId) - lo(strokes[b]!.layerId)
      return d !== 0 ? d : strokes[a]!.order - strokes[b]!.order
    })
    const got = [...ids]
    sortIdsByLayerThenOrder(got, strokes, lo)
    for (let i = 0; i < n; i++) {
      // Égalité de CLÉ, pas d'id : deux traits de même (calque, order) sont
      // interchangeables — le générateur peut en produire.
      const a = strokes[ref[i]!]!
      const b = strokes[got[i]!]!
      if (lo(a.layerId) !== lo(b.layerId) || a.order !== b.order) {
        worst = `DIVERGENCE cas ${c}, position ${i} (n=${n})`
        return worst
      }
    }
  }
  return `OK — ${cases} cas, tri par base ≡ comparateur ≡ ancienne clé composite`
}

/**
 * NON-RÉGRESSION BIT-IDENTIQUE : tant que `order === id` (l'état du document
 * avant toute découpe), le nouveau tri doit rendre EXACTEMENT la permutation
 * de l'ancien code de `tiles.ts` — clé composite `layerOrder × 2^32 + id`
 * triée en natif. C'est la promesse faite à Reda pour cette sous-tranche, donc
 * elle se prouve, elle ne se raconte pas. Renvoie '' si tout va bien.
 */
function legacyEquivalence(cases: number): string {
  const K = 2 ** 32
  for (let c = 0; c < cases; c++) {
    const n = c === 0 ? 0 : c === 1 ? 1 : 1 + Math.floor(Math.random() * 4000)
    const strokes: StrokeRec[] = []
    const ids: number[] = []
    for (let i = 0; i < n; i++) {
      // `order === id` : exactement l'invariant du Temps 1.
      strokes.push({
        order: i,
        layerId: Math.floor(Math.random() * 6),
        deleted: Math.random() < 0.2,
      } as unknown as StrokeRec)
      ids.push(i)
    }
    // Trous et désordre d'entrée : la collecte du quadtree ne rend pas les ids
    // triés, et des ids peuvent manquer (traits hors tuile).
    const picked = ids.filter(() => Math.random() < 0.7)
    for (let i = picked.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[picked[i], picked[j]] = [picked[j]!, picked[i]!]
    }
    const lo = (layerId: number): number => layerId
    const old = new Float64Array(picked.length)
    for (let i = 0; i < picked.length; i++) {
      const id = picked[i]!
      old[i] = lo(strokes[id]!.layerId) * K + id
    }
    old.sort()
    const expected = new Array<number>(picked.length)
    for (let i = 0; i < picked.length; i++) {
      const k = old[i]!
      expected[i] = k - Math.floor(k / K) * K
    }
    const got = [...picked]
    sortIdsByLayerThenOrder(got, strokes, lo)
    for (let i = 0; i < got.length; i++) {
      if (got[i] !== expected[i]) {
        return `RÉGRESSION cas ${c}, position ${i} (n=${got.length}) : ${got[i]} ≠ ${expected[i]}`
      }
    }
  }
  return ''
}
