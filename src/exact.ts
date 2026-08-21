/**
 * ZOOM PROFOND, PHASE 2 — T0 : L'ARITHMÉTIQUE EXACTE (`docs/zoom-profond.md`
 * §6.6). Aucun appelant : ce module est la fondation de 2b, pas encore son
 * consommateur.
 *
 * ─────────────────────── CE QU'IL DOIT SAVOIR FAIRE ───────────────────────
 *
 * 2b a UNE question à poser, une fois par ré-ancrage et jamais par frame :
 * « où est le sommet `v` d'un trait ANCIEN, vu depuis une fenêtre située
 * `Δ` étages plus bas ? ». La réponse passe par la DIFFÉRENCE `v − centre`,
 * où `centre = Σ oᵢ × 2^(−E·i)` est le centre de la fenêtre exprimé dans les
 * unités de l'ancêtre. L'astuce du §6.6 est que l'erreur devient alors
 * relative à la DIFFÉRENCE (minuscule) et non à la magnitude — à condition que
 * la somme et la soustraction soient EXACTES.
 *
 * ────── POURQUOI PAS UNE EXPANSION DE SHEWCHUK ORDINAIRE : LE TROU ──────
 *
 * La conception écrit « la somme `Σ oᵢ × 2^(−E·i)` est une somme de f64
 * EXACTS ». **C'est faux au-delà de Δ ≈ 32**, et c'est le premier chiffre que
 * T0 avait à établir : avec `E = 32`, le terme `oᵢ × 2^(−32·i)` sort du domaine
 * du double dès `i = 32` (2⁻¹⁰²⁴ est déjà sous le plus petit dénormal), et à
 * 10^1000 il faudrait `i = 104`, soit 2⁻³³²⁸. Une expansion dont les
 * composantes sont des f64 ne peut pas porter une valeur dont la dynamique
 * couvre 3 300 bits : ce n'est pas une question de précision, c'est le domaine
 * de l'exposant qui manque.
 *
 * Et ce n'est pas contournable en changeant l'unité : le §6.2-3 a déjà mesuré
 * que convertir VERS LE BAS déborde à l'étage 32. Les deux bouts de la chaîne
 * sont hors du f64 — au milieu, il n'y a pas de repère commun.
 *
 * ─────────────────────────── LA FORME RETENUE ───────────────────────────
 *
 * Un **TERME** porte son propre exposant ENTIER : `m × 2^k`, `m` un double
 * normalisé dans [1, 2) (ou zéro), `k` un entier JS. C'est exactement la
 * doctrine du §6.0 appliquée à l'arithmétique — *on compare et on compose des
 * EXPOSANTS, on n'écrit jamais la puissance* — et elle lève la borne : `k` est
 * un entier, donc la profondeur ne rencontre plus de mur, seulement une
 * croissance linéaire du nombre de termes (Δ+1, soit les **3,32 bits par
 * décade** annoncés).
 *
 * Une **EXPANSION** est un tableau de termes trié par magnitude CROISSANTE et
 * NON CHEVAUCHANTE au sens de Shewchuk : les plages de bits significatifs de
 * deux termes voisins sont disjointes. Sa valeur est la somme de ses termes, et
 * cette somme est exacte par construction.
 *
 * Les primitives f64 de Shewchuk (`twoSum`, `twoDiff`, `twoProduct`) sont
 * gardées telles quelles : ce sont elles qui font le travail dès que deux
 * termes se recouvrent. Le seul ajout est l'alignement par l'exposant, et il ne
 * peut pas déborder — on n'aligne QUE des termes distants de ≤ 53 bits.
 *
 * ⚠️ AUCUNE de ces fonctions n'est dans le chemin pointeur→pixel. Elles
 * allouent, elles trient, elles sont O(Δ) — c'est assumé : 2b les appelle une
 * fois par ré-ancrage, soit une fois par ~700 largeurs d'écran de pan (§2.8).
 */

/* ═════════════════ les primitives f64 de Shewchuk ═════════════════ */

/**
 * SOMME EXACTE DE DEUX DOUBLES : `a + b = x + y` au bit près, `x` étant
 * l'arrondi et `y` l'erreur. Algorithme de Knuth (six opérations, AUCUNE
 * hypothèse sur les magnitudes relatives — c'est ce qui le distingue du
 * `fast-two-sum`, qui exigerait `|a| ≥ |b|`).
 *
 * ⚠️ Ne vaut que si `x` ne déborde pas. Les appelants de ce module alignent
 * avant d'appeler, précisément pour que ça n'arrive pas.
 */
export function twoSum(a: number, b: number): [number, number] {
  const x = a + b
  const bv = x - a
  const av = x - bv
  return [x, a - av + (b - bv)]
}

/** Différence exacte : `a − b = x + y`. Même algorithme, même domaine. */
export function twoDiff(a: number, b: number): [number, number] {
  const x = a - b
  const bv = a - x
  const av = x + bv
  return [x, a - av + (bv - b)]
}

/**
 * SCINDE un double en deux moitiés de 26 bits, pour que leur produit tienne
 * exactement dans un double. `SPLIT = 2²⁶ + 1` (Dekker).
 *
 * ⚠️ `a × SPLIT` déborde pour `|a| > 2⁹⁹⁶`. Hors domaine de ce module : les
 * mantisses y sont normalisées dans [1, 2).
 */
const SPLIT = 134217729 // 2^26 + 1

function scinder(a: number): [number, number] {
  const c = SPLIT * a
  const abig = c - a
  const ahi = c - abig
  return [ahi, a - ahi]
}

/**
 * PRODUIT EXACT DE DEUX DOUBLES : `a × b = x + y`. JS n'a pas de FMA, d'où la
 * scission de Dekker.
 *
 * Ce module n'en a pas besoin pour la chaîne d'origines (dont tous les facteurs
 * sont des puissances de deux, donc exacts sans rien). Il est là parce que
 * l'expansion cesserait d'être une expansion de Shewchuk sans lui, et parce que
 * la 2b finira par multiplier une différence par un facteur d'échelle qui n'est
 * pas dyadique (un `drawZoom`, par exemple).
 */
export function twoProduct(a: number, b: number): [number, number] {
  const x = a * b
  const [ahi, alo] = scinder(a)
  const [bhi, blo] = scinder(b)
  const err1 = x - ahi * bhi
  const err2 = err1 - alo * bhi
  const err3 = err2 - ahi * blo
  return [x, alo * blo - err3]
}

/* ═════════════════ le TERME : mantisse + exposant ENTIER ═════════════════ */

/**
 * `m × 2^k`. `m` est normalisé dans [1, 2) en valeur absolue, ou vaut
 * exactement 0 (et alors `k` vaut 0). L'exposant est un entier JS : c'est LUI
 * qui porte la profondeur, et c'est pour ça qu'elle n'a pas de borne.
 */
export interface Terme {
  readonly m: number
  readonly k: number
}

/** Le terme nul, seul terme dont `m` sort de [1, 2). */
export const ZERO: Terme = { m: 0, k: 0 }

/**
 * L'EXPOSANT BINAIRE d'un double fini non nul, lu dans ses BITS et non par
 * `Math.log2` — `log2` est un flottant, et un exposant est un entier : passer
 * par lui rendrait faux le cas limite des puissances de deux exactes, qui est
 * précisément le cas majoritaire ici (toutes les origines de nœud sont
 * multipliées par des 2^(−32·i)).
 *
 * Les dénormaux sont remontés d'abord (×2¹⁰⁰⁰ puis correction) : sans ça, leur
 * champ d'exposant vaut 0 et la lecture rendrait −1023 pour toute une plage.
 */
const VUE = new DataView(new ArrayBuffer(8))

function exposantBinaire(x: number): number {
  VUE.setFloat64(0, x)
  const brut = (VUE.getUint32(0) >>> 20) & 0x7ff
  if (brut !== 0) return brut - 1023
  // dénormal : on le remonte dans la plage normale et on retire le décalage
  VUE.setFloat64(0, x * 2 ** 1000)
  return (((VUE.getUint32(0) >>> 20) & 0x7ff) - 1023) - 1000
}

/**
 * NORMALISE `m × 2^k` en un terme canonique. Exact : `m` n'est divisé que par
 * une puissance de deux.
 *
 * `2 ** -e` est calculé en DEUX temps quand `|e|` dépasse 1000, sans quoi
 * l'intermédiaire déborderait pour une mantisse déjà dénormale — le seul cas
 * où ce module touche les extrêmes du f64, et il ne les touche que par cette
 * porte.
 */
export function terme(m: number, k = 0): Terme {
  if (m === 0 || !Number.isFinite(m)) return m === 0 ? ZERO : { m, k }
  const e = exposantBinaire(m)
  const reduit = e >= -1000 && e <= 1000 ? m * 2 ** -e : m * 2 ** -Math.sign(e) * 2 ** (Math.sign(e) - e)
  return { m: reduit, k: k + e }
}

/** La valeur d'un terme en f64, décalée de `2^decalage`. Peut déborder ou
 * s'annuler : c'est la SEULE porte par laquelle ce module rend un nombre
 * ordinaire, et l'appelant doit avoir choisi son décalage pour que ça tienne. */
function termeVersDouble(t: Terme, decalage: number): number {
  if (t.m === 0) return 0
  const e = t.k + decalage
  if (e > 1023) return t.m > 0 ? Infinity : -Infinity
  if (e < -1080) return 0
  // Deux étapes : `2 ** e` seul déborderait pour les exposants extrêmes alors
  // que le produit final, lui, tient.
  return e >= -1000 ? t.m * 2 ** e : t.m * 2 ** -1000 * 2 ** (e + 1000)
}

/**
 * SOMME EXACTE DE DEUX TERMES, rendue comme deux termes non chevauchants,
 * du plus PETIT au plus GRAND.
 *
 * Deux régimes, et c'est toute la généralisation :
 *  - **exposants distants de plus de 53 bits** : les significandes ne peuvent
 *    pas se rencontrer, la somme EST la paire — zéro opération flottante ;
 *  - **exposants proches** : on aligne sur le plus PETIT (la mantisse du plus
 *    grand est multipliée par au plus 2⁵³, donc jamais de débordement) et on
 *    appelle `twoSum`.
 */
function sommeTermes(a: Terme, b: Terme): [Terme, Terme] {
  if (a.m === 0) return [ZERO, b]
  if (b.m === 0) return [ZERO, a]
  const petit = a.k <= b.k ? a : b
  const grand = a.k <= b.k ? b : a
  const ecart = grand.k - petit.k
  if (ecart > 53) return [petit, grand]
  const [x, y] = twoSum(petit.m, grand.m * 2 ** ecart)
  const tx = terme(x, petit.k)
  const ty = terme(y, petit.k)
  // `twoSum` rend l'arrondi puis l'erreur ; ici on rend le PETIT d'abord, pour
  // que l'expansion reste triée par magnitude croissante.
  return [ty, tx]
}

/* ═════════════════════════ l'EXPANSION ═════════════════════════ */

/**
 * Une expansion : termes non chevauchants, triés par magnitude CROISSANTE.
 * Sa valeur est la somme de ses termes, et cette somme est exacte.
 * Un tableau VIDE vaut zéro (invariant : aucun terme nul n'y est gardé).
 */
export type Expansion = Terme[]

/** L'expansion d'un seul terme. */
export const expansionDe = (m: number, k = 0): Expansion => {
  const t = terme(m, k)
  return t.m === 0 ? [] : [t]
}

/**
 * AJOUTE un terme à une expansion — `grow-expansion` de Shewchuk, généralisé
 * aux termes à exposant.
 *
 * On promène un « reste » du plus petit terme vers le plus grand ; à chaque
 * rencontre, la part qui ne peut plus interagir est fixée et sort, la part qui
 * peut encore interagir continue. Le résultat est trié et non chevauchant par
 * construction : c'est l'invariant de Shewchuk, et il tient ici pour la même
 * raison que chez lui — `twoSum` rend une erreur strictement plus petite que
 * son arrondi.
 */
export function ajouterTerme(e: Expansion, t: Terme): Expansion {
  if (t.m === 0) return e.slice()
  const out: Expansion = []
  let q = t
  for (const c of e) {
    const [bas, haut] = sommeTermes(q, c)
    if (bas.m !== 0) out.push(bas)
    q = haut
  }
  if (q.m !== 0) out.push(q)
  return out
}

/** Somme exacte de deux expansions. O(|a| × |b|) au pire — Δ est une centaine
 * de termes à 10^1000, et l'appel est unique par ré-ancrage. */
export function additionner(a: Expansion, b: Expansion): Expansion {
  let out = a.slice()
  for (const t of b) out = ajouterTerme(out, t)
  return out
}

/**
 * LE PRODUIT DE DEUX DOUBLES, COMME EXPANSION — la porte par laquelle 2b entre
 * dans ce module (§6.6, étape 2 : « la 2b finira par multiplier une différence
 * par un facteur d'échelle qui n'est pas dyadique »).
 *
 * `twoProduct` rend déjà la paire exacte `(x, y)` ; ce qui manquait était de
 * l'exprimer comme une expansion NORMALISÉE, exposants portés à part — sans
 * quoi le produit `rayon × (1/drawZoom)` d'un trait ancien ne pourrait pas
 * s'ajouter à une origine sans re-perdre ce que `twoProduct` vient de sauver.
 * La paire est non chevauchante par construction (`|y| ≤ ulp(x)/2`), donc
 * l'expansion est valide sans un tri ni une renormalisation.
 */
export function produitExact(a: number, b: number): Expansion {
  const [x, y] = twoProduct(a, b)
  const out: Expansion = []
  // Du plus PETIT au plus grand : c'est l'ordre de l'invariant d'expansion.
  const ty = terme(y)
  if (ty.m !== 0) out.push(ty)
  const tx = terme(x)
  if (tx.m !== 0) out.push(tx)
  return out
}

/** L'opposé — exact, un changement de signe de mantisse. */
export const negation = (e: Expansion): Expansion => e.map((t) => ({ m: -t.m, k: t.k }))

/** Différence exacte. C'est l'opération de 2b : `v − centre`. */
export const soustraire = (a: Expansion, b: Expansion): Expansion => additionner(a, negation(b))

/**
 * LA VALEUR, EN f64, DÉCALÉE DE `2^decalage` — la seule sortie du module.
 *
 * `decalage` est ce qui rend 2b possible : la différence `v − centre` est
 * minuscule dans les unités de l'ANCÊTRE (elle y vaut 2^(−E·Δ) et des
 * poussières, donc zéro en f64), et vaut l'unité dans celles du NŒUD PROFOND.
 * On ne convertit donc jamais un point vers le bas — on lit la différence dans
 * l'échelle où elle a un sens, et `decalage = E·Δ` est cette échelle.
 *
 * Somme du plus PETIT au plus GRAND (l'`estimate` de Shewchuk) : sur une
 * expansion non chevauchante, c'est l'ordre qui rend l'arrondi correct.
 */
export function versDouble(e: Expansion, decalage = 0): number {
  let s = 0
  for (const t of e) s += termeVersDouble(t, decalage)
  return s
}

/** Signe exact — il ne dépend que du terme de plus grande magnitude. */
export function signe(e: Expansion): -1 | 0 | 1 {
  for (let i = e.length - 1; i >= 0; i--) {
    const m = e[i]!.m
    if (m > 0) return 1
    if (m < 0) return -1
  }
  return 0
}

/**
 * LA CHAÎNE D'ORIGINES, EXACTEMENT : `Σ origines[i] × 2^(−E·i)`.
 *
 * C'est le centre de la fenêtre exprimé dans les unités de l'ancêtre (§6.6,
 * étape 1). `origines[0]` est l'origine du nœud le plus PROCHE de l'ancêtre.
 *
 * Chaque terme est exact SANS AUCUN CALCUL : on ne multiplie rien, on pose la
 * mantisse et on écrit l'exposant. C'est là que la borne de profondeur
 * disparaît — et c'est aussi pourquoi cette fonction ne peut pas déborder,
 * quelle que soit la longueur de la chaîne.
 */
export function chaineVersExpansion(origines: readonly number[], E: number): Expansion {
  let out: Expansion = []
  // Du plus PETIT terme au plus grand : `ajouterTerme` y fait moins de travail,
  // et l'ordre ne change évidemment pas le résultat (il est exact).
  for (let i = origines.length - 1; i >= 0; i--) {
    out = ajouterTerme(out, terme(origines[i]!, -E * i))
  }
  return out
}

/**
 * LA SOMME NAÏVE de la même chaîne, en f64 pur — le témoin.
 *
 * Elle n'est PAS là pour être utilisée : elle est là pour que l'auto-test
 * puisse montrer ce que l'exactitude achète, et pour que le sabotage n°3 ait
 * quelque chose à mettre à la place. Sommée du plus grand au plus petit, comme
 * l'écrirait n'importe qui.
 */
export function chaineNaive(origines: readonly number[], E: number): number {
  let s = 0
  for (let i = 0; i < origines.length; i++) s += origines[i]! * 2 ** (-E * i)
  return s
}

/* ═════════════════════════ l'auto-test ═════════════════════════ */

/** Les sabotages d'`exactSelfTest` — un par propriété, une ligne chacun
 * (leçon n°96 : un auto-test qu'on n'a jamais vu échouer ne mesure que du
 * silence). */
export type SabotageExact =
  | 'aucun'
  /** `twoSum` rend l'arrondi et OUBLIE l'erreur : l'expansion redevient une
   * somme f64 ordinaire. */
  | 'somme-inexacte'
  /** L'alignement des termes distants est supprimé : deux termes qui ne
   * peuvent pas se rencontrer sont quand même additionnés en f64. */
  | 'sans-exposant'
  /** `versDouble` ignore son décalage : la différence est lue dans les unités
   * de l'ancêtre, où elle vaut zéro. */
  | 'sans-decalage'

/**
 * AUTO-TEST de l'arithmétique exacte. Rend une ligne par propriété.
 *
 * Les trois propriétés, et le sabotage qui doit faire tomber chacune :
 *  1. `twoSum` est exact                → `somme-inexacte`
 *  2. la chaîne survit à la profondeur  → `sans-exposant`
 *  3. la différence se lit à l'échelle  → `sans-decalage`
 *
 * `cas` est le nombre de tirages par propriété ; il est CITÉ dans le rendu,
 * parce qu'un chiffre sans son pas n'est pas rejouable (leçon n°119).
 */
export function exactSelfTest(cas = 20000, saboter: SabotageExact = 'aucun'): string {
  const E = 32
  const lignes: string[] = []
  let ok = 0
  let ko = 0
  const dire = (bon: boolean, texte: string): void => {
    if (bon) ok++
    else ko++
    lignes.push(`  ${bon ? '·' : '✗'} ${texte}`)
  }

  /** La chaîne, construite par le chemin EXACT ou par le sabotage : le
   * sabotage « sans-exposant » ramène chaque terme à un double AVANT de
   * l'insérer — c'est exactement l'expansion « ordinaire » que la conception
   * décrivait, et c'est elle qui perd la profondeur. */
  const construire = (o: readonly number[]): Expansion =>
    saboter === 'sans-exposant'
      ? o.reduce<Expansion>((acc, v, i) => ajouterTerme(acc, terme(v * 2 ** (-E * i))), [])
      : chaineVersExpansion(o, E)

  /* ── 1. twoSum est exact, et sa somme reconstruit l'entrée AU BIT ── */
  {
    let pire = 0
    for (let i = 0; i < cas; i++) {
      const a = (Math.random() * 2 - 1) * 2 ** (Math.floor(Math.random() * 40) - 20)
      const b = (Math.random() * 2 - 1) * 2 ** (Math.floor(Math.random() * 40) - 20)
      const [x, y] = saboter === 'somme-inexacte' ? [a + b, 0] : twoSum(a, b)
      // Reconstruction exacte : (x + y) doit valoir a + b sans arrondi. On le
      // vérifie par une SECONDE somme exacte, jamais par une comparaison de
      // doubles arrondis — qui serait vraie par construction.
      const [x2, y2] = twoDiff(x, a)
      const reste = y + (y2 + (x2 - b))
      if (Math.abs(reste) > pire) pire = Math.abs(reste)
    }
    dire(pire === 0, `twoSum exact sur ${cas} tirages | reste maximal ${pire}`)
  }

  /**
   * ── 2. LA PROFONDEUR SURVIT : deux chaînes qui ne diffèrent QUE par leur
   * origine la plus profonde doivent être DISTINGUABLES, et leur différence
   * exacte doit valoir exactement cette différence-là.
   *
   * C'est la propriété dont 2b dépend, et c'est celle que la formulation
   * « somme de f64 exacts » de la conception ne tient pas : en f64 nu, le terme
   * de l'étage 104 vaut 0, donc les deux chaînes sont le MÊME nombre. Le témoin
   * naïf est calculé à côté, et il doit rendre 0 — c'est ce que l'exactitude
   * achète, en une ligne.
   */
  {
    const D = 104
    const a: number[] = []
    for (let i = 0; i < D; i++) a.push((Math.random() * 2 - 1) * 4096)
    const ecart = 3
    const b = a.slice()
    b[D - 1] = a[D - 1]! + ecart
    const ea = construire(a)
    const eb = construire(b)
    const lu = versDouble(soustraire(eb, ea), E * (D - 1))
    const temoin = chaineNaive(b, E) - chaineNaive(a, E)
    dire(
      lu === ecart,
      `chaîne de ${D} étages (10^${Math.round(D * E * Math.log10(2))}) : l'origine la plus profonde ` +
        `bougée de ${ecart} se relit ${lu} | témoin f64 naïf : ${temoin} | ${ea.length} termes`,
    )
    // Informatif, pas une assertion : la croissance annoncée au §6.6.
    lignes.push(
      `  … croissance : ${ea.length} termes pour ${D} étages, soit ` +
        `${((ea.length * 64) / (D * E * Math.log10(2))).toFixed(2)} bits par décade ` +
        `(minimum théorique log₂10 = ${Math.log2(10).toFixed(2)})`,
    )
  }

  /* ── 3. la différence se lit dans l'échelle du nœud profond ── */
  {
    const D = 104
    const origines: number[] = []
    for (let i = 0; i < D; i++) origines.push((Math.random() * 2 - 1) * 4096)
    const centre = construire(origines)
    // Un sommet d'encre ANCIENNE, décalé du centre d'exactement `ecart` unités
    // du nœud profond — c'est-à-dire de `ecart × 2^(−E·(D−1))` unité d'ancêtre.
    const ecart = 3
    const sommet = additionner(centre, expansionDe(ecart, -E * (D - 1)))
    const diff = soustraire(sommet, centre)
    const lu = saboter === 'sans-decalage' ? versDouble(diff) : versDouble(diff, E * (D - 1))
    dire(lu === ecart, `différence relue dans l'échelle du nœud : attendu ${ecart}, lu ${lu}`)
  }

  return `${lignes.join('\n')}\n  ── exact.ts : ${ok} OK · ${ko} KO${saboter === 'aucun' ? '' : ` (sabotage « ${saboter} »)`}`
}
