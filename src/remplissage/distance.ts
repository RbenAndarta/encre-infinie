/**
 * LES DISTANCES DU NOYAU DE REMPLISSAGE (`docs/remplissage/spec.md` § 2.5,
 * tranche T1) — euclidiennes EXACTES sur la grille, et BORNÉES.
 *
 * Le noyau ne demande jamais « la distance de tout pixel à tout le reste » : il
 * demande « y a-t-il de l'encre à moins de G ? » (le cœur d'une zone), « quel
 * cœur est à moins de G ? » (la croissance), « quel pixel libre est le plus
 * proche de ce pixel d'encre ? » (la médiane, qui s'arrête à mi-largeur). Chaque
 * question a une BORNE naturelle — G, ou la demi-largeur de l'encre — et une
 * transformée complète (Felzenszwalb & Huttenlocher) la paierait sur tout le
 * masque, colonnes comprises : mesurée à ~95 ms par transformée sur 4 Mpx, trois
 * par carte, le double du budget de la carte entière (spec § 3.6).
 *
 * La première question se pose à TOUS les pixels à la fois, en bits
 * (`procheDeLEncre`). Les deux autres demandent un SITE (la source la plus
 * proche, pas seulement « y en a-t-il une »), d'où deux temps :
 *  1. `decalagesMasque` / `decalagesEtiquettes` — par rangée, deux balayages
 *     linéaires : le décalage SIGNÉ vers la source la plus proche DE LA RANGÉE ;
 *  2. `plusProche` — pour UN pixel, les rangées voisines `y ± dy`, dans l'ordre
 *     des `dy` croissants, tant que `dy²` peut encore battre le meilleur trouvé
 *     et ne dépasse pas la borne. EXACT : toute source `(sx, sy)` est à
 *     `(sx − x)² + dy² ≥ décalage(sy)² + dy²`, donc le minimum sur les rangées du
 *     meilleur de chaque rangée EST le minimum. Le coût suit la borne ou la
 *     distance réelle, pas la taille du masque ; et les rangées lues sont les
 *     voisines de la rangée courante, chaudes en cache quand l'appelant parcourt
 *     le masque dans l'ordre.
 *
 * Pur : ni DOM ni Pixi, aucun état de module — il tourne tel quel dans un Worker.
 *
 * ═══ UNITÉS ═══ Tout est en PIXELS DU MASQUE, centres à coordonnées entières (le
 * pixel `(x, y)` a son centre en `(x + ½, y + ½)`, deux centres voisins sont à 1).
 * Les distances sont des CARRÉS de px de masque — jamais des px écran : la
 * conversion est l'affaire de l'appelant, qui connaît l'échelle (leçon n°50).
 *
 * Égalités : la source de GAUCHE, puis la rangée du HAUT, gagne — un choix fixe,
 * pour que le résultat ne dépende que du masque (déterminisme).
 */

/**
 * Écrit dans `d` le décalage signé `sx − x` vers la SOURCE la plus proche de la
 * même rangée (`0` sur une source, `Infinity` sans source dans la rangée). Les
 * sources se lisent directement dans le masque (`masque[i] !== encre` : tout ce
 * qui n'est pas de l'encre — le libre, et depuis T4 la barrière d'un APLAT, qui
 * est une région et non un trait, cf. `BARRIERE_APLAT`) — sans passe
 * d'initialisation de `d` : sur 4 Mpx, chaque balayage complet évité est ~5 ms de
 * la carte.
 *
 * Deux fonctions et non une à mode : une même fonction appelée tantôt sur un
 * `Uint8Array`, tantôt sur un `Int32Array` devient polymorphe pour V8, et son
 * accès par index s'en trouve plus lent — mesuré, 17 ms par appel contre ~6.
 */
export function decalagesMasque(d: Float32Array, w: number, h: number, masque: Uint8Array, encre: number): void {
  for (let y = 0; y < h; y++) {
    const base = y * w
    let der = -1
    for (let x = 0; x < w; x++) {
      const i = base + x
      if (masque[i] !== encre) {
        der = x
        d[i] = 0
      } else {
        d[i] = der >= 0 ? der - x : Infinity
      }
    }
  }
  retourDroite(d, w, h)
}

/**
 * Même chose, sources = pixels ÉTIQUETÉS d'une zone (`etiquettes[i] > 0`) — et,
 * dans le même balayage, leur étiquette PROVISOIRE est remplacée par sa forme
 * compacte, lue en négatif dans `compacte` (la table des parents de l'union-find
 * après compactage). Un balayage complet de moins sur la carte.
 */
export function decalagesEtiquettes(
  d: Float32Array,
  w: number,
  h: number,
  etiquettes: Int32Array,
  compacte: Int32Array,
): void {
  for (let y = 0; y < h; y++) {
    const base = y * w
    let der = -1
    for (let x = 0; x < w; x++) {
      const i = base + x
      const e = etiquettes[i]!
      if (e > 0) {
        etiquettes[i] = -compacte[e]!
        der = x
        d[i] = 0
      } else {
        d[i] = der >= 0 ? der - x : Infinity
      }
    }
  }
  retourDroite(d, w, h)
}

/** Second balayage de chaque rangée : la source de DROITE si elle est plus proche. */
function retourDroite(d: Float32Array, w: number, h: number): void {
  for (let y = 0; y < h; y++) {
    const base = y * w
    let suiv = -1
    for (let x = w - 1; x >= 0; x--) {
      const i = base + x
      const c = d[i]!
      if (c === 0) {
        suiv = x
      } else if (suiv >= 0) {
        const dr = suiv - x
        // `c` vaut −(distance à gauche) ou Infinity : la droite gagne si elle
        // est STRICTEMENT plus proche (égalité → gauche).
        if (c === Infinity || dr < -c) d[i] = dr
      }
    }
  }
}

/**
 * « Y a-t-il un centre d'encre à ≤ G ? » pour TOUS les pixels à la fois — la
 * question du CŒUR d'une zone, posée 32 pixels par opération.
 *
 * Le masque est tassé en bits (un mot de 32 bits = 32 pixels d'une rangée), chaque
 * rangée DILATÉE horizontalement de `t` pixels par décalages de mots, puis la
 * réponse d'un pixel est le OU, sur les rangées voisines `y + k` (|k| ≤ G), de la
 * rangée `y + k` dilatée de `t_k = ⌊√(G² − k²)⌋` : un centre d'encre en `(x′, y + k)`
 * est à ≤ G de `(x, y)` si et seulement si `|x − x′| ≤ t_k`. EXACT sur la grille,
 * la même réponse que la recherche pixel par pixel, pour un coût de ~w·h/32 par
 * rangée voisine au lieu de w·h — mesuré : l'étape des cœurs passait ~55 ms sur
 * 4 Mpx, le plus gros poste fixe de la carte.
 *
 * Rend les bits (`1` = encre à ≤ G), rangée par rangée, `mots` mots par rangée ;
 * le pixel `(x, y)` est le bit `x & 31` du mot `y·mots + (x >> 5)`.
 */
export function procheDeLEncre(
  masque: Uint8Array,
  w: number,
  h: number,
  G: number,
): { bits: Uint32Array; mots: number; octets: number } {
  const mots = (w + 31) >>> 5
  const brut = new Uint32Array(h * mots)
  for (let y = 0; y < h; y++) {
    const base = y * w
    const o = y * mots
    // toute barrière ferme les trous, celle d'un aplat (T4) comme l'encre
    for (let x = 0; x < w; x++) if (masque[base + x] !== 0) brut[o + (x >>> 5)]! |= 1 << (x & 31)
  }
  const Gi = Math.floor(G)
  // une rangée dilatée par seuil DISTINCT (t_k ne prend que quelques valeurs)
  const seuilDe = new Int32Array(Gi + 1)
  const plans = new Map<number, Uint32Array>()
  for (let k = 0; k <= Gi; k++) {
    const t = Math.floor(Math.sqrt(Math.max(0, G * G - k * k)))
    seuilDe[k] = t
    if (!plans.has(t)) {
      const plan = new Uint32Array(h * mots)
      for (let y = 0; y < h; y++) dilaterRangee(brut, y * mots, mots, t, plan)
      plans.set(t, plan)
    }
  }
  const bits = new Uint32Array(h * mots)
  for (let y = 0; y < h; y++) {
    const o = y * mots
    for (let k = -Gi; k <= Gi; k++) {
      const yy = y + k
      if (yy < 0 || yy >= h) continue
      const plan = plans.get(seuilDe[k < 0 ? -k : k]!)!
      const oo = yy * mots
      for (let j = 0; j < mots; j++) bits[o + j]! |= plan[oo + j]!
    }
  }
  // octets tenus au pic : la rangée tassée, un plan par seuil distinct, le résultat
  return { bits, mots, octets: brut.byteLength * (plans.size + 2) }
}

/** La rangée de bits `src[o, o + m)` dilatée de `t` pixels des deux côtés, dans
 * `dst[o, o + m)` : bit `x` vers `x ± s` pour tout `s ≤ t`, retenues entre mots
 * comprises. Les bits au-delà de `w` dans le dernier mot sont sans objet (jamais lus). */
function dilaterRangee(src: Uint32Array, o: number, m: number, t: number, dst: Uint32Array): void {
  for (let j = 0; j < m; j++) dst[o + j] = src[o + j]!
  for (let s = 1; s <= t; s++) {
    const q = s >>> 5
    const r = s & 31
    for (let j = 0; j < m; j++) {
      let v = 0
      // vers les x croissants : le mot j reçoit les mots j − q et j − q − 1
      if (j - q >= 0) v |= r === 0 ? src[o + j - q]! : src[o + j - q]! << r
      if (r !== 0 && j - q - 1 >= 0) v |= src[o + j - q - 1]! >>> (32 - r)
      // vers les x décroissants : les mots j + q et j + q + 1
      if (j + q < m) v |= r === 0 ? src[o + j + q]! : src[o + j + q]! >>> r
      if (r !== 0 && j + q + 1 < m) v |= src[o + j + q + 1]! << (32 - r)
      dst[o + j]! |= v
    }
  }
}

/**
 * La source la plus proche du pixel `(x, y)`, sur les décalages de
 * `decalagesMasque` / `decalagesEtiquettes`. Rend la distance² (px de masque) et écrit l'INDEX du pixel
 * source dans `site[0]` (`-1` si aucune). La recherche s'arrête dès que `dy²`
 * atteint le meilleur trouvé ou dépasse `borne2` : au-delà de la borne, le
 * résultat peut être une source plus lointaine que la vraie plus proche, ou
 * `Infinity` — l'appelant ne doit alors le lire que comme « rien à ≤ borne ».
 */
export function plusProche(
  d: Float32Array,
  w: number,
  h: number,
  x: number,
  y: number,
  borne2: number,
  site: Int32Array,
): number {
  const p = y * w + x
  const o = d[p]!
  let mieux = o === Infinity ? Infinity : o * o
  let s = o === Infinity ? -1 : p + o
  for (let dy = 1; dy * dy < mieux && dy * dy <= borne2; dy++) {
    const dy2 = dy * dy
    if (y - dy >= 0) {
      const q = p - dy * w
      const oq = d[q]!
      if (oq !== Infinity) {
        const c = oq * oq + dy2
        if (c < mieux) {
          mieux = c
          s = q + oq
        }
      }
    }
    if (y + dy < h) {
      const q = p + dy * w
      const oq = d[q]!
      if (oq !== Infinity) {
        const c = oq * oq + dy2
        if (c < mieux) {
          mieux = c
          s = q + oq
        }
      }
    }
  }
  site[0] = s
  return mieux
}
