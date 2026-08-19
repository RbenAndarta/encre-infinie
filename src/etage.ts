import {
  additionner,
  chaineNaive,
  chaineVersExpansion,
  expansionDe,
  soustraire,
  versDouble,
  type Expansion,
} from './exact'

/**
 * ZOOM PROFOND, PHASE 2 — T0 : LA REPRÉSENTATION PURE (`docs/zoom-profond.md`
 * §6.1 à §6.3). **Aucun appelant** : la caméra ne connaît pas encore ce module,
 * c'est la tranche T1 qui l'y branchera. Le neutre de T0 est donc trivial et se
 * dit en une ligne — rien du moteur ne lit ce fichier, donc rien ne peut bouger.
 *
 * ────────────────────────── L'IDÉE, EN TROIS LIGNES ──────────────────────────
 *
 * Un **nœud** est un référentiel dont l'unité vaut `2⁻ᴱ` unité de son parent.
 * La caméra vit DANS un nœud, avec des `x`, `y`, `zoom` toujours petits. La
 * profondeur n'est donc pas un nombre — c'est un ENTIER d'étage qui se COMPOSE,
 * et c'est pour ça qu'elle n'a pas de plafond (§6.0 : aucun `10^N` dans le code).
 *
 * ─────────────── CE QUE T0 A ÉTABLI QUE LA CONCEPTION N'AVAIT PAS ───────────────
 *
 * 1. **L'exactitude de la bascule est PROUVABLE, et TOTALE** — la conception
 *    l'attribuait à Sterbenz, qui ne s'applique pas ici ; la vraie raison est
 *    une question de grilles, et elle vaut pour TOUT réel fini. Voir
 *    `basculeExacte`, et l'ORACLE 1bis qui la balaie sur 60 décades binaires.
 * 2. **La formulation « somme de f64 exacts » du §6.6 ne tient pas** au-delà de
 *    Δ ≈ 32 : c'est `src/exact.ts` qui porte la correction, avec sa mesure.
 * 3. **`Δ+1` doubles ne coûtent pas 3,32 bits par décade mais 6,64** — le
 *    minimum théorique est bien `log₂10 = 3,32`, mais un terme d'expansion pèse
 *    un double entier (64 bits) pour les 9,63 décades d'un étage. Le chiffre
 *    du §6.6 confond le contenu informationnel et le stockage. Mesuré par
 *    `exactSelfTest`.
 *
 * ───────────────────────────── LES UNITÉS (n°50) ─────────────────────────────
 *
 * | grandeur | unité | qui la porte |
 * |---|---|---|
 * | `Noeud.ox/oy` | unité du **PARENT** | la table de nœuds (document) |
 * | `Pose.x/y` | unité du **nœud `nd`** | la caméra |
 * | `Pose.zoom` | px écran par unité du **nœud `nd`** | la caméra |
 * | `Vue.zoom` | px écran par unité du **nœud demandé** | dérivé, par frame |
 * | `etage` | un ENTIER de nœuds | dérivé de la chaîne |
 * | `log2ZoomA` | un exposant binaire (bits) | dérivé — **jamais un nombre** |
 *
 * Aucune de ces grandeurs n'est comparée à une autre. La seule composition est
 * `log₂ zoomₐ = log₂ zoom + E·Δ` : un petit flottant PLUS un entier, jamais un
 * produit — c'est ce qui rend l'interdit du §6.0 tenable.
 */

/* ═══════════════════════ les constantes de STRUCTURE ═══════════════════════ */

/**
 * BITS PAR ÉTAGE. Une constante de STRUCTURE, pas de profondeur : elle dit la
 * hauteur d'une marche, pas le nombre de marches. Chaque étage couvre
 * `2³² ≈ 4,29·10⁹`, soit 9,63 décades.
 *
 * 32 et pas 64, et la raison n'est PAS le débordement — `(x − o) × 2⁶⁴` tiendrait
 * très bien dans un double. C'est `A` qui commande, et `E` est couplé à `Q` :
 * juste après une descente, `|cam| ≤ 2^(E−Q−1)` et le zoom local est dans
 * `[1, 2)`, donc `A ≤ 2^(E−Q)` px écran. Exiger `A ≤ A_HAUT` donne
 *
 *     E − Q ≤ log₂(8,4·10⁵) = 19,7   soit   **E ≤ Q + 19**
 *
 * À Q = 20, tout `E ≤ 39` convient ; 32 s'y tient avec de la marge et donne des
 * étages de 9,63 décades. Un `E = 64` imposerait `Q ≥ 45`, donc une grille
 * d'ancrage si fine qu'elle ne stabiliserait plus l'adoption (ORACLE 2bis).
 * Les deux constantes ne se choisissent pas séparément.
 */
export const E = 32

/**
 * GRILLE DYADIQUE de l'ancre de bascule : `o = round(cam × 2^Q) × 2⁻ᵠ`.
 *
 * Q = 20 est le seul chiffre libre du mécanisme, et il arbitre deux choses
 * opposées, toutes deux mesurées (§6.2-2 et `etageSelfTest`) :
 *  - plus Q est GRAND, plus `o` colle à la caméra, donc plus `A` est petit
 *    juste après bascule : `A ≤ 2^(E−Q) × zoom_local < 2^(E−Q+1)` ;
 *  - plus Q est PETIT, plus `x − o` reste exact loin de l'origine.
 * À Q = 20 : `A ≤ 4,03·10³ px`, deux ordres sous le seuil `A_HAUT = 8,4·10⁵`
 * de la phase 1. Les deux mécanismes se branchent sans négociation.
 */
export const Q = 20

/** Bande stable du zoom LOCAL d'un étage (§6.3). Sortir par le bas = monter,
 * par le haut = descendre. Le rapport 2³⁶ entre les deux bornes est ce qui
 * donne l'hystérésis : voir `HYSTERESIS_CRANS`. */
export const ZOOM_BAS = 2 ** -4
export const ZOOM_HAUT = 2 ** E

/**
 * SEUIL DE LA CHARNIÈRE (§6.2) : au-delà de `log₂ zoomₐ = 48`, l'adresse
 * calculée en f64 nu ne veut plus rien dire et c'est 2b qui doit répondre.
 *
 * 48 est MESURÉ, pas décrété : l'erreur du centre calculé naïvement vaut au
 * plus `4096 × 2⁻⁵³ ≈ 4,55·10⁻¹³` unité d'ancêtre, et elle égale la largeur de
 * la fenêtre (`1200 / zoomₐ`) quand `zoomₐ ≈ 2,6·10¹⁵`, soit `log₂ = 51,2`.
 * 48 laisse donc un facteur 8 de marge, et tombe SOUS le plafond de la phase 1
 * (~10^15, §2.2) : les deux mécanismes se recouvrent au lieu de se frôler.
 */
export const SEUIL_EXACT = 48

/** Le seuil `A_HAUT` de la phase 1 (§2.4), en px écran. Repris ici pour que la
 * bascule puisse VÉRIFIER qu'elle laisse la phase 1 dans son domaine — la
 * valeur fait foi dans le module de la loupe, pas ici. */
export const A_HAUT = 8.4e5

/**
 * L'HYSTÉRÉSIS, en crans de molette (un cran = ×1,3), et c'est le chiffre qui
 * répond à « une bascule peut-elle osciller ? » (leçon n°33).
 *
 * Après une DESCENTE le zoom local atterrit dans `[1, 2)` ; remonter exige de
 * repasser sous `2⁻⁴`, soit un facteur ≥ 16, soit `ln16/ln1,3 ≈ 10,6` → **11
 * crans**. Après une MONTÉE il atterrit dans `[2²⁸, 2³²)` ; redescendre exige
 * un facteur ≥ 16 aussi → 11 crans. Le pire cas du cycle est donc de 11 crans
 * CONSÉCUTIFS DANS LE MÊME SENS, un ordre de grandeur au-dessus du bruit d'un
 * geste. `etageSelfTest` le rejoue au lieu de le citer.
 */
export const HYSTERESIS_CRANS = 11

/* ═══════════════════════ le NŒUD et la TABLE ═══════════════════════ */

/**
 * UN NŒUD. `parent === RACINE` (−1) marque la racine, dont `ox`/`oy` sont nuls
 * et n'ont pas de sens (il n'y a rien au-dessus).
 *
 * `ox`/`oy` sont dans les unités du PARENT, et sont TOUJOURS des multiples de
 * `2⁻ᵠ`. ⚠️ Ce n'est PAS cette dyadicité qui rend la bascule exacte — la
 * conception le laissait croire, et le sabotage qui devait le prouver n'a rien
 * fait tomber : `x − o` est exacte par Sterbenz pour N'IMPORTE quelle ancre
 * proche de `x` (mesuré : ancre dyadique, décimale ou continue, 0 soustraction
 * inexacte sur 200 000 tirages étalés sur 60 décades binaires).
 *
 * Ce que la GRILLE achète vraiment, et c'est mesuré par l'ORACLE 2bis :
 *  - un **majorant EXACT de `A`** : `|x − o| ≤ 2⁻ᵠ⁻¹` par construction, donc
 *    `A ≤ 2^(E−Q−1) × zoom_local` — un bornage, pas une observation ;
 *  - la **stabilité de l'ADOPTION** : deux caméras d'une même cellule rendent
 *    la MÊME ancre, donc le MÊME nœud. Sans grille, chaque bascule fabrique un
 *    nœud (mesuré : 200 nœuds pour 200 pans de 2⁻³⁰, contre 1 avec la grille).
 * Et la dyadicité, plutôt qu'une grille décimale : `o` est alors exactement
 * représentable en binaire, donc il traverse le disque et les recalculs sans
 * ré-arrondi.
 */
export interface Noeud {
  readonly id: number
  readonly parent: number
  readonly ox: number
  readonly oy: number
}

export const RACINE = -1

/**
 * LA TABLE DE NŒUDS. Elle appartient au DOCUMENT (§6.3) — la caméra ne possède
 * que son `nd`. T3 la persistera ; T0 ne fait que la tenir.
 *
 * Un nœud créé par une bascule dans le vide est PROVISOIRE : `creerNoeud` le
 * marque, et il n'entrera dans le fichier qu'au moment où un trait y naîtra
 * (sinon un aller-retour de zoom laisserait une traînée de nœuds vides). T0 ne
 * fait que porter le drapeau ; c'est T2/T3 qui l'exploiteront.
 */
export class TableNoeuds {
  private readonly noeuds: Noeud[] = [{ id: 0, parent: RACINE, ox: 0, oy: 0 }]
  /** Les nœuds encore PROVISOIRES (aucun trait n'y est né). */
  private readonly provisoires = new Set<number>()

  /** Le nœud `id`, ou `undefined` — un `nd` inconnu est NOMMÉ par l'appelant,
   * jamais fatal (§6.7 : rabattu sur la racine). */
  get(id: number): Noeud | undefined {
    return this.noeuds[id]
  }

  get taille(): number {
    return this.noeuds.length
  }

  /** Le nœud enfant de `parent` d'origine `(ox, oy)` — ADOPTÉ s'il existe déjà,
   * créé sinon. L'adoption est ce qui empêche un aller-retour de zoom de
   * fabriquer un nœud à chaque passage. */
  adopter(parent: number, ox: number, oy: number): Noeud {
    for (const n of this.noeuds) {
      if (n.parent === parent && n.ox === ox && n.oy === oy) return n
    }
    const n: Noeud = { id: this.noeuds.length, parent, ox, oy }
    this.noeuds.push(n)
    this.provisoires.add(n.id)
    return n
  }

  /** Un trait est né dans ce nœud : il cesse d'être provisoire. */
  materialiser(id: number): void {
    this.provisoires.delete(id)
  }

  estProvisoire(id: number): boolean {
    return this.provisoires.has(id)
  }

  /** L'ÉTAGE d'un nœud : le nombre de marches qui le séparent de la racine.
   * C'est l'ENTIER qui compose sans borne (§6.1). */
  etage(id: number): number {
    let e = 0
    let cur = this.get(id)
    while (cur !== undefined && cur.parent !== RACINE) {
      e++
      cur = this.get(cur.parent)
    }
    return e
  }

  /**
   * LES ENTRÉES PERSISTABLES — tous les nœuds SAUF la racine, qui est implicite
   * (elle existe dans toute table neuve). Les provisoires en font partie
   * volontairement **non** : un nœud où aucun trait n'est né n'a rien à dire au
   * fichier, et l'y écrire ferait grossir le document à chaque aller-retour de
   * zoom.
   */
  entrees(): Noeud[] {
    return this.noeuds.filter((n) => n.parent !== RACINE && !this.provisoires.has(n.id))
  }

  /**
   * RESTAURATION — DÉFENSIVE, entrée par entrée (leçon n°80).
   *
   * Une entrée illisible (champ manquant, non fini, parent inconnu, id qui ne
   * suit pas) est IGNORÉE et comptée, jamais fatale : le reste du document se
   * charge. Rend le nombre d'entrées refusées, pour que l'appelant puisse le
   * DIRE — un refus silencieux ferait disparaître de l'encre sans un mot.
   *
   * ⚠️ Les ids doivent rester DENSES et croissants (`noeuds[i].id === i`) :
   * `get` indexe le tableau. Une entrée dont l'id ne suit pas est donc refusée
   * plutôt que rangée à côté de sa place.
   */
  charger(entrees: readonly unknown[]): number {
    let refuses = 0
    for (const e of entrees) {
      // ⚠️ `null` D'ABORD, et `typeof` ENSUITE. `null as Partial<Noeud>` passe
      // le typecheck sans broncher, et `n.id` lève alors une TypeError — au
      // MILIEU du chargement d'un document, c'est-à-dire un document qui ne
      // s'ouvre plus. Le banc l'a attrapé (« Cannot read properties of null »),
      // pas le typecheck : c'est précisément pour ça que la relecture
      // défensive a son propre auto-test.
      if (e === null || typeof e !== 'object') {
        refuses++
        continue
      }
      const n = e as Partial<Noeud>
      if (
        typeof n.id !== 'number' ||
        !Number.isInteger(n.id) ||
        typeof n.parent !== 'number' ||
        !Number.isInteger(n.parent) ||
        typeof n.ox !== 'number' ||
        typeof n.oy !== 'number' ||
        !Number.isFinite(n.ox) ||
        !Number.isFinite(n.oy) ||
        n.id !== this.noeuds.length ||
        this.get(n.parent) === undefined
      ) {
        refuses++
        continue
      }
      this.noeuds.push({ id: n.id, parent: n.parent, ox: n.ox, oy: n.oy })
    }
    return refuses
  }

  /** Remise à neuf (import qui REMPLACE le document) : tout part sauf la
   * racine, qui est la table vide. */
  vider(): void {
    this.noeuds.length = 1
    this.provisoires.clear()
  }

  /**
   * LA CHAÎNE de `nd` (exclu) jusqu'à `ancetre` (exclu), du plus PROFOND au
   * plus superficiel — c'est l'ordre dans lequel les origines se composent.
   * Rend `null` si `ancetre` n'est pas un ancêtre de `nd` : la question n'a
   * alors pas de réponse, et un `[]` la ferait passer pour « même nœud ».
   */
  chaine(nd: number, ancetre: number): Noeud[] | null {
    const out: Noeud[] = []
    let cur = this.get(nd)
    while (cur !== undefined) {
      if (cur.id === ancetre) return out
      if (cur.parent === RACINE) return null
      out.push(cur)
      cur = this.get(cur.parent)
    }
    return null
  }
}

/* ═══════════════════════ la POSE et la VUE ═══════════════════════ */

/** LA CAMÉRA, réduite à ce que la phase 2 change. `x`, `y`, `zoom` sont dans
 * les unités de `nd`, donc TOUJOURS petits — c'est le point clef du §6.1. */
export interface Pose {
  readonly nd: number
  readonly x: number
  readonly y: number
  readonly zoom: number
}

/**
 * LA CAMÉRA VUE DEPUIS UN AUTRE NŒUD (§6.4).
 *
 * `x`/`y` sont en unités du nœud demandé. `zoom` aussi — mais il peut DÉBORDER
 * (il croît comme `2^(E·Δ)`), et c'est pourquoi `log2Zoom` existe : lui ne
 * déborde jamais, parce que c'est une ADDITION D'EXPOSANTS.
 *
 * ⚠️ `exigeExact` est LA question à poser avant de lire `x`, `y` ou `zoom` :
 * au-delà du seuil, ces trois nombres ne décrivent plus la fenêtre (§6.2-4) et
 * il faut passer par `centreExact`. Un appelant qui les lirait quand même
 * afficherait une position juste-en-apparence — la classe d'erreur exacte que
 * ce champ existe pour rendre impossible.
 */
export interface Vue {
  readonly x: number
  readonly y: number
  readonly zoom: number
  readonly log2Zoom: number
  readonly delta: number
  readonly exigeExact: boolean
}

/** L'ANCRE DYADIQUE d'une bascule : `round(v × 2^Q) × 2⁻ᵠ`. Une seule écriture,
 * parce que toute l'exactitude en dépend. */
export const ancreDyadique = (v: number): number => Math.round(v * 2 ** Q) * 2 ** -Q

/**
 * LA BASCULE EST-ELLE EXACTE POUR CETTE COORDONNÉE ? — **oui, pour tout réel
 * fini**, et c'est plus fort que ce que la conception annonçait.
 *
 * Elle invoquait Sterbenz (« `o` est à un facteur 2 de `x` »), qui ne s'applique
 * pas ici : `o` est un ARRONDI SUR GRILLE, pas une valeur voisine. La vraie
 * raison est une question de GRILLES, et elle couvre tous les cas :
 *
 *  - `x` est un multiple de `2^(e−52)` avec `e = ⌊log₂|x|⌋` (c'est l'ulp d'un
 *    double de cet ordre) ; `o` est un multiple de `2⁻ᵠ` par construction ;
 *  - donc `x − o` est un multiple de `2^min(e−52, −Q)` ;
 *  - et `|x − o| ≤ 2^(−Q−1)` par définition de l'arrondi.
 *
 * Trois régimes, tous exacts :
 *
 * | régime | ce qui se passe |
 * |---|---|
 * | `e ≥ 52 − Q` (\|x\| ≥ 2³²) | `x` est DÉJÀ sur la grille : `o = x`, la différence est **nulle** |
 * | `−Q−1 ≤ e < 52 − Q` | la différence tient sur `31 − e ≤ 53` bits : **exacte** |
 * | `e < −Q−1` (\|x\| < 2⁻²¹) | l'arrondi rend `o = 0` : la différence **est** `x` |
 *
 * Et `(x − o) × 2ᴱ` est exact aussi : facteur dyadique, magnitude
 * `≤ 2^(E−Q−1) = 2¹¹`, très loin du débordement.
 *
 * La fonction rend donc `Number.isFinite`, et ce n'est pas une paresse : c'est
 * le résultat. Elle existe pour que T1 puisse l'ASSERTER au lieu de le supposer,
 * et pour que la propriété ait un nom dans le code qui en dépend.
 */
export const basculeExacte = (x: number): boolean => Number.isFinite(x)

/** Faut-il descendre d'un étage ? (le zoom local a quitté sa bande par le haut) */
export const doitDescendre = (zoom: number): boolean => zoom >= ZOOM_HAUT
/** Faut-il monter d'un étage ? (par le bas) */
export const doitMonter = (zoom: number): boolean => zoom < ZOOM_BAS

/**
 * DESCENDRE D'UN ÉTAGE (§6.3) : on crée ou on adopte un enfant ancré sur la
 * caméra, et la pose y est réexprimée. Le zoom local atterrit dans `[1, 2)`.
 *
 * L'ancre est prise sur la CAMÉRA et pas sur le contenu : c'est ce qui garantit
 * le budget `A` de la phase 1 (§6.2-2), et c'est la seule différence avec le
 * choix d'ancre du FLUX translucide de `chunkfield.ts`, qui ancre sur le
 * contenu — deux mécanismes, deux raisons, à ne pas confondre.
 */
export function descendre(table: TableNoeuds, pose: Pose): Pose {
  const ox = ancreDyadique(pose.x)
  const oy = ancreDyadique(pose.y)
  const enfant = table.adopter(pose.nd, ox, oy)
  return {
    nd: enfant.id,
    x: (pose.x - ox) * 2 ** E,
    y: (pose.y - oy) * 2 ** E,
    zoom: pose.zoom * 2 ** -E,
  }
}

/**
 * MONTER D'UN ÉTAGE : la pose repasse dans les unités du parent. Le zoom local
 * atterrit dans `[2²⁸, 2³²)`.
 *
 * Rend la pose INCHANGÉE à la racine — il n'y a rien au-dessus, et rendre une
 * pose fausse serait pire que refuser. L'appelant (T1) verra que `nd` n'a pas
 * bougé ; c'est la même sémantique que le clamp d'aujourd'hui, sauf qu'elle ne
 * s'applique plus qu'à la racine.
 */
export function monter(table: TableNoeuds, pose: Pose): Pose {
  const n = table.get(pose.nd)
  if (n === undefined || n.parent === RACINE) return pose
  return {
    nd: n.parent,
    x: n.ox + pose.x * 2 ** -E,
    y: n.oy + pose.y * 2 ** -E,
    zoom: pose.zoom * 2 ** E,
  }
}

/**
 * RAMÈNE la pose dans la bande stable, en enchaînant les bascules.
 *
 * `bande` n'est PAS un réglage d'usage : c'est le point d'entrée par lequel
 * l'auto-test peut resserrer l'hystérésis et vérifier qu'elle rougit alors —
 * une propriété dont on n'a jamais vu l'échec ne mesure que du silence
 * (leçon n°96). Le défaut est la bande du §6.3, et rien d'autre ne la passe.
 *
 * `garde` borne le nombre de marches d'un seul appel : un zoom programmé
 * (`zoomAtDirect` d'un banc) peut sauter plusieurs étages d'un coup, mais une
 * boucle non bornée sur une valeur non finie tournerait pour toujours. Le
 * garde est donc un filet contre un `zoom` NaN, pas une borne de profondeur —
 * l'interdit du §6.0 tient : rien ici ne dit jusqu'où l'on peut aller, seulement
 * combien de marches on descend PAR APPEL.
 */
export function normaliserPose(
  table: TableNoeuds,
  pose: Pose,
  garde = 64,
  bande: readonly [number, number] = [ZOOM_BAS, ZOOM_HAUT],
): Pose {
  let p = pose
  for (let i = 0; i < garde; i++) {
    if (!Number.isFinite(p.zoom)) return p
    if (p.zoom >= bande[1]) p = descendre(table, p)
    else if (p.zoom < bande[0]) {
      const q = monter(table, p)
      if (q === p) return p // racine : on ne monte plus
      p = q
    } else return p
  }
  return p
}

/**
 * LA CAMÉRA VUE DEPUIS `nd` (§6.4). `nd` doit être le nœud de la caméra ou l'un
 * de ses ANCÊTRES — regarder depuis un descendant déborde le f64 (§6.2-3), et
 * ce chemin-là passe par le culling, pas par ici. Rend `null` sinon.
 *
 * ⚠️ LE NEUTRE DE TOUTE LA PHASE 2 EST ICI : quand `nd === pose.nd`, cette
 * fonction rend `x`, `y`, `zoom` **AU BIT** ce que la pose portait — aucune
 * opération flottante n'est exécutée. C'est ce qui permet à T1 de remplacer
 * ~105 lectures de `camera.zoom` par `vue(nd).zoom` sans qu'un seul pixel
 * bouge, et c'est l'empreinte que le banc `?seed=100000` vérifiera.
 *
 * `x`/`y` se composent VERS LE HAUT et RÉTRÉCISSENT (`o + x × 2⁻ᴱ`) : aucun
 * débordement possible. Ils portent en revanche l'erreur du §6.2-4, d'où
 * `exigeExact` — et d'où `centreExact` pour ceux qui doivent aller plus loin.
 */
export function vue(table: TableNoeuds, pose: Pose, nd: number): Vue | null {
  if (nd === pose.nd) {
    // Chemin NEUTRE : les trois champs sont recopiés, pas recalculés.
    return { x: pose.x, y: pose.y, zoom: pose.zoom, log2Zoom: Math.log2(pose.zoom), delta: 0, exigeExact: false }
  }
  const ch = table.chaine(pose.nd, nd)
  if (ch === null) return null
  let x = pose.x
  let y = pose.y
  for (const n of ch) {
    x = n.ox + x * 2 ** -E
    y = n.oy + y * 2 ** -E
  }
  const delta = ch.length
  const log2Zoom = Math.log2(pose.zoom) + E * delta
  return {
    x,
    y,
    // Le NOMBRE, pour les Δ où il existe encore ; `Infinity` au-delà, et c'est
    // `exigeExact` qui dit de ne pas le lire, pas la valeur elle-même.
    zoom: log2Zoom > 1023 ? Infinity : pose.zoom * 2 ** (E * delta),
    log2Zoom,
    delta,
    exigeExact: log2Zoom > SEUIL_EXACT,
  }
}

/**
 * `log₂ zoomₐ` — LA GRANDEUR UNIQUE DU CHANTIER (§6.2), et la seule façon de
 * l'obtenir : une addition d'exposants.
 *
 * Elle subsume Δ, le ratio, et le `camZoom/drawZoom` du CONSTAT N°22. On ne
 * calcule JAMAIS `zoomₐ` comme un nombre — il déborde dès Δ = 32.
 */
export function log2ZoomA(table: TableNoeuds, pose: Pose, nd: number): number | null {
  if (nd === pose.nd) return Math.log2(pose.zoom)
  const ch = table.chaine(pose.nd, nd)
  return ch === null ? null : Math.log2(pose.zoom) + E * ch.length
}

/**
 * LA PROFONDEUR TOTALE, pour le HUD, les repères et la persistance (classe B
 * du §6.4 — deux sites seulement).
 *
 * `decades` est un affichage, pas une grandeur de calcul : rien du moteur ne
 * doit la lire. Elle est là parce qu'un utilisateur perdu à 10^412 doit voir où
 * il est (règle UX de Reda).
 */
export function profondeur(table: TableNoeuds, pose: Pose): {
  etage: number
  zoom: number
  bits: number
  decades: number
} {
  const etage = table.etage(pose.nd)
  const bits = etage * E + Math.log2(pose.zoom)
  return { etage, zoom: pose.zoom, bits, decades: bits * Math.log10(2) }
}

/* ═══════════════════════ l'ADRESSE PROFONDE ═══════════════════════ */

/** Une ADRESSE : la chaîne des origines de la racine au nœud, plus la pose
 * locale (§6.1). 16 octets par étage, soit ~1,7 octet par décade — un repère,
 * pas un fichier. C'est ce que `__encre.teleporter` consommera en T5. */
export interface Adresse {
  readonly chaine: readonly { readonly ox: number; readonly oy: number }[]
  readonly x: number
  readonly y: number
  readonly zoom: number
}

/** L'adresse de la pose courante. `chaine[0]` est l'enfant DIRECT de la racine. */
export function adresse(table: TableNoeuds, pose: Pose): Adresse | null {
  const ch = table.chaine(pose.nd, 0)
  if (ch === null) return null
  const chaine = ch.map((n) => ({ ox: n.ox, oy: n.oy })).reverse()
  return { chaine, x: pose.x, y: pose.y, zoom: pose.zoom }
}

/** Rejoue une adresse dans une table (en adoptant les nœuds au passage) — le
 * chemin de la téléportation. */
export function resoudreAdresse(table: TableNoeuds, a: Adresse): Pose {
  let nd = 0
  for (const { ox, oy } of a.chaine) nd = table.adopter(nd, ox, oy).id
  return { nd, x: a.x, y: a.y, zoom: a.zoom }
}

/* ═══════════════════════ le pont vers 2b ═══════════════════════ */

/**
 * LE CENTRE DE LA FENÊTRE DANS LE REPÈRE D'UN ANCÊTRE, EXACTEMENT (§6.6,
 * étape 1) — l'unique consommateur de `src/exact.ts` dans ce module.
 *
 * C'est la même quantité que `vue(table, pose, ancetre).x/y`, mais sans le
 * moindre arrondi : au-delà de `SEUIL_EXACT` c'est elle qui fait foi, et
 * `vue()` ne sert plus qu'à décider lequel des deux lire.
 *
 * Rend `null` si `ancetre` n'est pas un ancêtre — même contrat que `vue`.
 */
export function centreExact(
  table: TableNoeuds,
  pose: Pose,
  ancetre: number,
): { x: Expansion; y: Expansion } | null {
  const ch = table.chaine(pose.nd, ancetre)
  if (ch === null) return null
  // `chaine` rend du plus PROFOND au plus superficiel ; la composition les veut
  // dans l'autre sens (l'origine la plus superficielle porte 2⁰).
  const ox: number[] = []
  const oy: number[] = []
  for (let i = ch.length - 1; i >= 0; i--) {
    ox.push(ch[i]!.ox)
    oy.push(ch[i]!.oy)
  }
  const delta = ch.length
  return {
    // La pose locale est le terme le plus profond de la somme : elle vaut
    // `pose.x × 2^(−E·Δ)` unité d'ancêtre.
    x: additionner(chaineVersExpansion(ox, E), expansionDe(pose.x, -E * delta)),
    y: additionner(chaineVersExpansion(oy, E), expansionDe(pose.y, -E * delta)),
  }
}

/* ═══════════════════════ l'auto-test ═══════════════════════ */

/** Les sabotages d'`etageSelfTest` — un par propriété, une ligne chacun. */
export type SabotageEtage =
  | 'aucun'
  /** L'ancre de bascule suit la caméra EXACTEMENT (aucune grille) : chaque
   * bascule fabrique alors un nœud de plus, et la table enfle sans fin.
   *
   * ⚠️ Le sabotage évident — arrondir l'ancre en DÉCIMAL — a été essayé
   * d'abord, et il **n'a rien fait tomber** : la soustraction reste exacte quel
   * que soit l'arrondi (Sterbenz). C'est ce raté qui a corrigé l'histoire
   * causale de ce module, et il est consigné ici plutôt que jeté. */
  | 'ancre-continue'
  /** La bascule ne recentre plus (`o = 0`) : `A` explose et la phase 1 n'a plus
   * de domaine. */
  | 'sans-recentrage'
  /** `log₂ zoomₐ` est calculé comme un NOMBRE au lieu d'une addition
   * d'exposants : il déborde dès Δ = 32. */
  | 'zoom-nombre'
  /** La bande stable est resserrée à `[2⁻¹, 2³²)` : l'hystérésis tombe sous le
   * bruit d'un geste et la bascule peut osciller. */
  | 'bande-etroite'

/** Largeur de fenêtre de référence des oracles, en px écran. Nommée parce
 * qu'un chiffre sans son pas n'est pas rejouable (leçon n°119). */
const FENETRE_PX = 1200
/** La position écran d'un point, la seule grandeur que la bascule promet de ne
 * pas altérer. */
const ecran = (x: number, camx: number, zoom: number): number => (x - camx) * zoom + FENETRE_PX / 2

/**
 * AUTO-TEST de la représentation — les quatre oracles du §6.2, plus
 * l'hystérésis du §6.3 et le neutre de `vue()`.
 *
 * `tours` × `marches` donne le nombre de bascules enchaînées ; les valeurs par
 * défaut (5 000 × 50 = **250 000**, jusqu'à 10^482) sont celles de la sonde de
 * conception, pour que les deux chiffres soient comparables.
 */
/**
 * AUTO-TEST DE LA RELECTURE DÉFENSIVE (T3) — la seule partie de la persistance
 * des nœuds qui soit exerçable tant qu'aucun trait ne naît en profondeur.
 *
 * Il donne à `charger` un lot d'entrées volontairement mauvaises et vérifie
 * DEUX choses : qu'aucune ne fait lever d'exception, et que les bonnes passent
 * quand même. C'est le contrat qui protège le document de quelqu'un — un
 * fichier trafiqué ou écrit par une version future ne doit pas emporter l'encre
 * avec lui.
 */
/**
 * LA RÈGLE DE RELECTURE D'UN `nd` — **une seule écriture pour les six
 * surfaces** (IndexedDB, `.encre`, repères, pose, et les deux schémas de
 * trait). Six copies auraient divergé (n°66), et c'est en divergeant qu'elles
 * ont laissé passer ce qui suit.
 *
 * ⚠️ POURQUOI `typeof !== 'number'` NE SUFFIT PAS, ET POURQUOI C'EST GRAVE.
 * Un `nd` de type CHAÎNE survit à un champ déclaré `number` (JSON, fichier
 * trafiqué, version future). Et il ne se fait pas prendre plus loin :
 * `TableNoeuds.get` est `this.noeuds[id]`, donc une clef d'objet, donc
 * `noeuds["1"]` rend le nœud 1 — la validation « le nœud existe » passe. Le
 * trait part alors dans une `Map` d'index où `"1" !== 1` : un index FANTÔME
 * que `refreshVisible` n'interroge jamais. Résultat mesuré par la garde :
 * **invisible et muet** — ni jeté, ni compté, ni affiché. `"0"` est pire
 * encore : `v === 0` est faux en strict, donc un trait de racine part en exil.
 *
 * La règle est donc celle des repères (`reperes.ts`), harmonisée partout :
 * un ENTIER, positif, fini. Tout le reste vaut la racine.
 */
export function ndValide(nd: unknown): number {
  return typeof nd === 'number' && Number.isInteger(nd) && nd > 0 ? nd : 0
}

export function noeudsSelfTest(): { refuses: number; taille: number; erreur: string | null } {
  try {
    const t = new TableNoeuds()
    const refuses = t.charger([
      null,
      undefined,
      42,
      'nœud',
      {},
      { id: 1, parent: 0, ox: 'x', oy: 0 },
      { id: 1, parent: 0, ox: NaN, oy: 0 },
      { id: 1, parent: 0, ox: Infinity, oy: 0 },
      { id: 7, parent: 0, ox: 0.5, oy: 0.5 }, // id qui ne suit pas → refusé
      { id: 1, parent: 99, ox: 0.5, oy: 0.5 }, // parent inconnu → refusé
      { id: '1', parent: 0, ox: 0.5, oy: 0.5 }, // id CHAÎNE → refusé (la clef d'objet coercerait)
      { id: 1.5, parent: 0, ox: 0.5, oy: 0.5 }, // id NON ENTIER → refusé
      { id: 1, parent: 0, ox: 0.5, oy: 0.25 }, // ✓ la SEULE bonne
      { id: 2, parent: 1, ox: 0.125, oy: 0 }, // ✓ enfant de la précédente
    ])
    // 12 refus attendus, 2 acceptées → taille 3 (racine + 2).
    return { refuses, taille: t.taille, erreur: null }
  } catch (e) {
    // Une exception ICI est le pire cas : elle voudrait dire qu'un fichier
    // trafiqué peut empêcher un document de s'ouvrir.
    return { refuses: -1, taille: -1, erreur: String(e) }
  }
}

export function etageSelfTest(tours = 5000, marches = 50, saboter: SabotageEtage = 'aucun'): string {
  const lignes: string[] = []
  let ok = 0
  let ko = 0
  const dire = (bon: boolean, texte: string): void => {
    if (bon) ok++
    else ko++
    lignes.push(`  ${bon ? '·' : '✗'} ${texte}`)
  }
  const ancre = (v: number): number =>
    saboter === 'ancre-continue' ? v : saboter === 'sans-recentrage' ? 0 : ancreDyadique(v)
  /** La bande, resserrée par le sabotage : l'hystérésis tombe alors sous le
   * bruit d'un geste, et le cas qui la mesure doit le voir. */
  const bande: readonly [number, number] = [saboter === 'bande-etroite' ? 2 ** -1 : ZOOM_BAS, ZOOM_HAUT]

  /* ── ORACLE 1 : la bascule est EXACTE, et ORACLE 2 : elle tient le budget A ── */
  {
    let altere = 0
    let nonFinis = 0
    let pire = 0
    let n = 0
    let pireA = 0
    for (let t = 0; t < tours; t++) {
      let camx = (Math.random() * 2 - 1) * 4096
      let zoom = 2 ** E * (1 + Math.random())
      for (let e = 0; e < marches; e++) {
        // un point RÉELLEMENT À L'ÉCRAN — mesurer sur un point hors cadre
        // prouverait une propriété que personne ne voit
        const x = camx + (Math.random() * 2 - 1) * (FENETRE_PX / 2) / zoom
        const avant = ecran(x, camx, zoom)
        const o = ancre(camx)
        const camx2 = (camx - o) * 2 ** E
        const x2 = (x - o) * 2 ** E
        const zoom2 = zoom * 2 ** -E
        const d = Math.abs(ecran(x2, camx2, zoom2) - avant)
        // ⚠️ `d` peut être NaN (∞ − ∞) quand la bascule a débordé, et `NaN !== 0`
        // est VRAI pendant que `NaN > pire` est FAUX : compté « altéré » avec un
        // « pire écart 0 px », le cas rendait deux chiffres qui se contredisent.
        // Les non-finis sont donc comptés à part, et ils se DISENT.
        if (!Number.isFinite(d)) nonFinis++
        else if (d !== 0) altere++
        if (Number.isFinite(d) && d > pire) pire = d
        const A = Math.abs(camx2) * zoom2
        if (A > pireA) pireA = A
        n++
        camx = camx2
        zoom = zoom2 * 2 ** E // on replonge : l'étage suivant
      }
    }
    const dec = Math.round(marches * E * Math.log10(2))
    dire(
      altere === 0 && pire === 0 && nonFinis === 0,
      `ORACLE 1 · ${n} bascules enchaînées (jusqu'à 10^${dec}) : ${altere} position(s) écran altérée(s) ` +
        `(pire écart ${pire} px) et ${nonFinis} non finie(s)`,
    )
    dire(
      pireA <= A_HAUT,
      `ORACLE 2 · A juste après bascule (Q=${Q}) : ${pireA.toExponential(2)} px — seuil A_HAUT de la phase 1 : ${A_HAUT.toExponential(1)} px`,
    )
  }

  /* ── ORACLE 2bis : la GRILLE stabilise l'ADOPTION (ce que la dyadicité achète
        vraiment — l'exactitude, elle, ne lui doit rien) ── */
  {
    // Un pan MINUSCULE (2⁻³⁰ unité locale) répété : avec une grille, l'ancre ne
    // bouge pas et le même nœud est ré-adopté ; sans grille, chaque passage en
    // fabrique un. C'est la seule différence OBSERVABLE entre les deux, et elle
    // se compte en nœuds, pas en pixels.
    const table = new TableNoeuds()
    const PANS = 200
    for (let i = 0; i < PANS; i++) {
      const x = 123.456789 + i * 2 ** -30
      table.adopter(0, ancre(x), 0)
    }
    // 1 nœud racine + les enfants adoptés.
    const enfants = table.taille - 1
    dire(
      enfants <= 2,
      `ORACLE 2bis · adoption sous ${PANS} pans de 2⁻³⁰ : ${enfants} nœud(s) créé(s) (≤ 2 attendu — la grille absorbe le pan)`,
    )
  }

  /* ── ORACLE 1bis : l'exactitude tient sur TOUTE la plage des magnitudes ── */
  {
    // 40 décades de magnitude, et pas une seule valeur « réaliste » : une
    // propriété qui n'est vérifiée que là où on l'attend n'est pas une
    // propriété (leçon n°96 — six cas bâtis sur le même ruban).
    let defauts = 0
    let essais = 0
    const magnitudes: number[] = []
    for (let e = -60; e <= 60; e += 2) magnitudes.push(2 ** e)
    for (const mag of magnitudes) {
      for (let i = 0; i < 400; i++) {
        const x = (Math.random() * 2 - 1) * mag
        const o = ancre(x)
        // EXACT ⟺ la soustraction se réinverse AU BIT, et le décalage aussi.
        const d = x - o
        if (d + o !== x || (d * 2 ** E) * 2 ** -E !== d) defauts++
        essais++
      }
    }
    dire(
      defauts === 0,
      `ORACLE 1bis · exactitude de « x − o » sur ${magnitudes.length} décades binaires ` +
        `(2⁻⁶⁰ à 2⁶⁰, ${essais} tirages) : ${defauts} défaut(s)`,
    )
  }

  /* ── ORACLE 3 : on ne convertit JAMAIS vers le bas ── */
  {
    let camx = 1000
    let x = 1400
    let mort = 0
    for (let e = 1; e <= 60; e++) {
      const o = ancreDyadique(camx)
      camx = (camx - o) * 2 ** E
      x = (x - o) * 2 ** E
      if (!Number.isFinite(x)) {
        mort = e
        break
      }
    }
    dire(
      mort > 0 && mort <= 33,
      `ORACLE 3 · un point ANCIEN converti VERS LE BAS déborde le f64 à l'étage ${mort} ` +
        `(10^${Math.round(mort * E * Math.log10(2))}) — d'où : 2b travaille vers le HAUT, sur la DIFFÉRENCE`,
    )
  }

  /* ── ORACLE 4 : la frontière naïf/exact, mesurée et non décrétée ── */
  {
    let pireNaif = 0
    let pireExact = 0
    for (let t = 0; t < 20000; t++) {
      const D = 2 + Math.floor(Math.random() * 40)
      const o: number[] = []
      for (let i = 0; i < D; i++) o.push((Math.random() * 2 - 1) * 4096)
      // La VÉRITÉ est l'expansion — pas une seconde somme f64 dans l'autre sens.
      const exact = chaineVersExpansion(o, E)
      const naif = chaineNaive(o, E)
      const errNaif = Math.abs(versDouble(soustraire(expansionDe(naif), exact)))
      if (errNaif > pireNaif) pireNaif = errNaif
        // L'EXACTITUDE se prouve par un ALLER-RETOUR, jamais en relisant
      // l'expansion comme un double (ce qui ne mesurerait que l'arrondi de la
      // lecture — un chiffre vrai qui répond à une autre question).
      let reste: Expansion = exact
      for (let i = 0; i < D; i++) reste = soustraire(reste, expansionDe(o[i]!, -E * i))
      if (reste.length > 0) pireExact++
    }
    const fen32 = FENETRE_PX * 2 ** -E
    const fen64 = FENETRE_PX * 2 ** (-2 * E)
    dire(
      pireNaif > fen64 && pireNaif < fen32,
      `ORACLE 4 · erreur du centre NAÏF : ${pireNaif.toExponential(2)} unité d'ancêtre — ` +
        `fenêtre à Δ=1 : ${fen32.toExponential(2)} (l'erreur est DESSOUS) · à Δ=2 : ${fen64.toExponential(2)} (elle est DESSUS)`,
    )
    dire(pireExact === 0, `ORACLE 4bis · aller-retour de l'expansion (on resoustrait ses Δ termes un à un) : ${pireExact} résidu(s) non nul(s) sur 20 000 chaînes`)
  }

  /* ── §6.3 : l'HYSTÉRÉSIS — mesurée sur la MACHINE, pas sur la bande ── */
  {
    const CRAN = 1.3
    /**
     * ⚠️ Ne PAS deviner la bande d'atterrissage : la première écriture de ce cas
     * échantillonnait `[2²⁸, 2³²)` après une montée — ce que le §6.3 appelle la
     * bande STABLE — et rendait 8 crans au lieu de 11. La bande d'ATTERRISSAGE
     * est ailleurs (juste SOUS 2²⁸, parce qu'on monte depuis juste sous 2⁻⁴),
     * et c'est elle qui décide. On fait donc tourner la vraie machine et on
     * compte les crans ENTRE DEUX BASCULES DE SENS OPPOSÉ — la seule définition
     * de l'hystérésis qui décrive une oscillation (leçon n°102 : asserter la
     * condition qu'on croit avoir créée).
     */
    const cyclePire = (sens: 1 | -1): { crans: number; depart: number; mesures: number } => {
      let pire = Infinity
      let depart = 0
      let mesures = 0
      for (let t = 0; t < 400; t++) {
        const table = new TableNoeuds()
        // ⚠️ ON DESCEND D'ABORD DE TROIS ÉTAGES. Sans ça, la branche « après une
        // montée » ne mesure RIEN : à la racine `monter` rend la pose telle
        // quelle, aucune bascule n'a lieu, et le cas rendait `Infinity` — que
        // le `Math.min` avalait sans broncher. C'est un ensemble VIDE qui passe
        // pour un résultat (leçon n°101), et il a fallu lire le chiffre pour
        // le voir : le compteur `mesures` est là pour que ça ne se reproduise
        // pas en silence.
        let p: Pose = normaliserPose(table, { nd: 0, x: 7.25, y: -3.5, zoom: 2 ** (Math.random() * 8 - 4) }, 64, bande)
        for (let d = 0; d < 3; d++) p = normaliserPose(table, { ...p, zoom: p.zoom * 2 ** E }, 64, bande)
        // 1) on pousse dans un sens jusqu'à provoquer UNE bascule
        let vu = p.nd
        for (let k = 0; k < 400 && p.nd === vu; k++) {
          p = normaliserPose(table, { ...p, zoom: p.zoom * (sens > 0 ? CRAN : 1 / CRAN) }, 64, bande)
        }
        if (p.nd === vu) continue // aucune bascule (racine) : ce départ ne dit rien
        const atterrissage = p.zoom
        // 2) on repart EN SENS INVERSE et on compte jusqu'à la bascule suivante
        vu = p.nd
        let k = 0
        for (; k < 400; k++) {
          p = normaliserPose(table, { ...p, zoom: p.zoom * (sens > 0 ? 1 / CRAN : CRAN) }, 64, bande)
          if (p.nd !== vu) break
        }
        mesures++
        if (k + 1 < pire) {
          pire = k + 1
          depart = atterrissage
        }
      }
      return { crans: pire, depart, mesures }
    }
    const apresDescente = cyclePire(1)
    const apresMontee = cyclePire(-1)
    const pire = Math.min(apresDescente.crans, apresMontee.crans)
    // Les DEUX branches doivent avoir réellement mesuré : un `Infinity` qui
    // passe le `min` serait un cas dont le titre promet plus que son assertion.
    dire(
      apresDescente.mesures > 0 && apresMontee.mesures > 0 && pire >= HYSTERESIS_CRANS,
      `HYSTÉRÉSIS · crans (×${CRAN}) pour DÉFAIRE une bascule qu'on vient de faire : ` +
        `${apresDescente.crans} après une descente (${apresDescente.mesures} cycles, atterrissage ${apresDescente.depart.toExponential(2)}), ` +
        `${apresMontee.crans} après une montée (${apresMontee.mesures} cycles, atterrissage ${apresMontee.depart.toExponential(2)}) — ` +
        `pire cas ${pire}, promesse ${HYSTERESIS_CRANS}`,
    )
  }

  /* ── §6.10 : le NEUTRE — `vue(nd)` sur son propre nœud est BIT-IDENTIQUE ── */
  {
    const table = new TableNoeuds()
    let p: Pose = { nd: 0, x: 0, y: 0, zoom: 1 }
    let divergences = 0
    for (let i = 0; i < 2000; i++) {
      p = normaliserPose(table, {
        nd: p.nd,
        x: (Math.random() * 2 - 1) * 4096,
        y: (Math.random() * 2 - 1) * 4096,
        zoom: 2 ** (Math.random() * 40 - 6),
      })
      const v = vue(table, p, p.nd)
      if (v === null || v.x !== p.x || v.y !== p.y || v.zoom !== p.zoom || v.delta !== 0) divergences++
    }
    dire(divergences === 0, `NEUTRE · vue(nd) sur son propre nœud : ${divergences} divergence(s) sur 2 000 poses (bit-identique attendu)`)
  }

  /* ── §6.2 : `log₂ zoomₐ` se COMPOSE là où le nombre déborde ── */
  {
    const table = new TableNoeuds()
    let p: Pose = { nd: 0, x: 1.5, y: -2.25, zoom: 1.5 }
    const racine = 0
    for (let i = 0; i < 40; i++) p = descendre(table, { ...p, zoom: p.zoom * 2 ** E })
    const compose = log2ZoomA(table, p, racine)
    const parLeNombre = Math.log2(p.zoom * 2 ** (E * table.etage(p.nd)))
    const lu = saboter === 'zoom-nombre' ? parLeNombre : compose
    dire(
      lu !== null && Number.isFinite(lu) && Math.abs(lu - (Math.log2(p.zoom) + E * 40)) < 1e-9,
      `COMPOSITION · log₂ zoomₐ à Δ=40 (10^${Math.round(40 * E * Math.log10(2))}) : composé ${compose?.toFixed(3)} · ` +
        `calculé comme un NOMBRE : ${parLeNombre}`,
    )
  }

  return `${lignes.join('\n')}\n  ── etage.ts : ${ok} OK · ${ko} KO${saboter === 'aucun' ? '' : ` (sabotage « ${saboter} »)`}`
}
