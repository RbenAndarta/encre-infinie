import {
  additionner,
  ajouterTerme,
  chaineNaive,
  chaineVersExpansion,
  expansionDe,
  produitExact,
  soustraire,
  terme,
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
 * LE PLUS GRAND ZOOM LOCAL QUI NE DÉCLENCHE PAS DE DESCENTE — le double juste
 * SOUS `ZOOM_HAUT` (qui est exclu).
 *
 * Il n'a qu'un client : l'étage dont la caméra ne peut plus sortir, parce que
 * la composition jusqu'à la racine y quitterait le domaine du f64 (T4,
 * `Camera.basculer`). Y écrêter le zoom au lieu de le laisser courir est ce qui
 * fait de ce mur une BUTÉE et non une panne. Écrire `ZOOM_HAUT` lui-même
 * relancerait le refus à chaque frame — un compteur qui monte pour rien.
 */
export const ZOOM_PLAFOND_ETAGE = ZOOM_HAUT * (1 - Number.EPSILON)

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
  /** Rangés À LEUR ID — des TROUS sont possibles depuis T5a (`charger` accepte
   * une table lacunaire, cf. son contrat) : tout parcours du tableau doit
   * tolérer `undefined`. `get` le rend déjà tel quel. */
  private readonly noeuds: (Noeud | undefined)[] = [{ id: 0, parent: RACINE, ox: 0, oy: 0 }]
  /** Les nœuds encore PROVISOIRES (aucun trait n'y est né). */
  private readonly provisoires = new Set<number>()

  /** Le nœud `id`, ou `undefined` — un `nd` inconnu est NOMMÉ par l'appelant,
   * jamais fatal (§6.7 : rabattu sur la racine). */
  get(id: number): Noeud | undefined {
    return this.noeuds[id]
  }

  /** ⚠️ Une BORNE (plus grand id + 1), pas un compte : une table lacunaire
   * (T5a) a des trous que `length` inclut. Les sondes la publient telle
   * quelle ; un compte exact serait `entrees().length + 1`. */
  get taille(): number {
    return this.noeuds.length
  }

  /** Le nœud enfant de `parent` d'origine `(ox, oy)` — ADOPTÉ s'il existe déjà,
   * créé sinon. L'adoption est ce qui empêche un aller-retour de zoom de
   * fabriquer un nœud à chaque passage. */
  adopter(parent: number, ox: number, oy: number): Noeud {
    for (const n of this.noeuds) {
      if (n === undefined) continue // trou d'une table lacunaire (T5a)
      if (n.parent === parent && n.ox === ox && n.oy === oy) return n
    }
    const n: Noeud = { id: this.noeuds.length, parent, ox, oy }
    this.noeuds.push(n)
    this.provisoires.add(n.id)
    return n
  }

  /**
   * Un trait est né dans ce nœud : il cesse d'être provisoire — ET SA CHAÎNE
   * D'ANCÊTRES AVEC LUI (T5a, B28). `entrees()` n'écrit pas les provisoires,
   * et `charger` refuse toute entrée dont le parent manque : un nœud écrit
   * sans ses ancêtres serait REFUSÉ au rechargement, et ses traits perdraient
   * leur étage. Un ancêtre d'un nœud habité est structurellement nécessaire
   * au fichier : il y entre avec lui. O(profondeur) au lâcher du trait, sans
   * allocation — `parent < id` par construction, la remontée termine.
   */
  /**
   * Matérialise `id` et toute sa chaîne. Rend **true** si quelque chose a
   * réellement quitté `provisoires`.
   *
   * ⚠️ LE BOOLÉEN N'EST PAS UN CONFORT : son appelant écrit la table ENTIÈRE au
   * disque derrière lui (`persist.markNoeuds(table.entrees())`). Sans lui, une
   * rafale de repères posés sur un nœud DÉJÀ matérialisé resérialisait tout le
   * document à chaque pose — O(nœuds) par pose. Et il se MESURE ici plutôt que
   * de se déduire d'`estProvisoire(id)` chez l'appelant : un nœud non
   * provisoire n'implique pas, dans le type, que ses ancêtres le soient tous.
   */
  materialiser(id: number): boolean {
    let cur = this.get(id)
    let change = false
    while (cur !== undefined && cur.parent !== RACINE) {
      if (this.provisoires.delete(cur.id)) change = true
      cur = this.get(cur.parent)
    }
    return change
  }

  estProvisoire(id: number): boolean {
    return this.provisoires.has(id)
  }

  /**
   * L'INVERSE de `materialiser`, pour UN nœud — l'écran des guides (étude UI 4
   * § 4.1) l'appelle à « Annuler » sur les seuls nœuds que son allumage a fait
   * quitter `provisoires`. C'est à l'APPELANT de prouver que rien n'y vit
   * (aucun trait, aucun repère, aucun descendant écrit) : rendu provisoire, un
   * nœud habité perdrait son étage au rechargement. La racine ne l'est jamais.
   */
  rendreProvisoire(id: number): void {
    if (id !== 0 && this.noeuds[id] !== undefined) this.provisoires.add(id)
  }

  /**
   * A90 — LE RITE DE REBASAGE DE LA RACINE translate le monde de la racine de
   * `(−dx, −dy)` (traits, index, chunks, repères) : l'origine des ENFANTS de la
   * racine, qui est en unités de la racine (`Noeud.ox/oy`), doit suivre — sinon
   * le nœud désigne, après le rite, un endroit décalé du vecteur du rite, et la
   * redescente au même endroit calcule une ancre neuve : `adopter` crée un nœud
   * SŒUR, où l'encre du nœud d'origine n'est pas rendue (« mon trait a
   * disparu »). Les étages plus profonds sont relatifs à leur parent : rien à
   * faire pour eux.
   *
   * EXACT quand `dx/dy` sont sur la grille dyadique (`rebaseDemande` les y pose) :
   * deux multiples de 2⁻ᵠ de module < 2³³ se soustraient sans arrondi, et
   * l'origine reste sur la grille — la ré-adoption (égalité exacte) tient. Le
   * « < 2³³ » est IMPOSÉ en amont : un rite qui le violerait est refusé
   * (`enfantsRacineTranslatables`, lu par `rebaseAcceptable`).
   *
   * Rend le nombre de nœuds PERSISTÉS (non provisoires) déplacés : l'appelant
   * réécrit la table s'il y en a.
   */
  /**
   * A90 (garde) — LE RITE PEUT-IL TRANSLATER LES ENFANTS DE LA RACINE AU BIT ?
   * Deux multiples de 2⁻ᵠ ne se soustraient sans arrondi que si le résultat tient
   * sous 2³³ (2³³ / 2⁻²⁰ = 2⁵³). Au-delà, l'origine serait ARRONDIE (jusqu'à 2⁻¹³
   * unité de racine, ~2¹⁸ px au passage racine → nœud), et l'écart PERSISTÉ et
   * cumulatif d'un rite à l'autre. Les nœuds HABITÉS seulement : un PROVISOIRE
   * n'a aucune encre, le compter coûterait un refus (et une butée de zoom pour
   * la session — un simple dépassement de molette en crée un) sans rien
   * protéger ; il est translaté quand même (`translaterEnfantsRacine`), son
   * arrondi est sans effet. O(nœuds), au rite seulement (hors chemin chaud).
   */
  enfantsRacineTranslatables(dx: number, dy: number, compterProvisoires = false): boolean {
    for (let i = 1; i < this.noeuds.length; i++) {
      const n = this.noeuds[i]
      if (n === undefined || n.parent !== 0) continue
      // `compterProvisoires` : la contre-preuve de `banc:retour-noeud` (P).
      if (!compterProvisoires && this.provisoires.has(n.id)) continue
      if (Math.abs(n.ox - dx) >= 2 ** 33 || Math.abs(n.oy - dy) >= 2 ** 33) return false
    }
    return true
  }

  translaterEnfantsRacine(dx: number, dy: number): number {
    let persistes = 0
    for (let i = 1; i < this.noeuds.length; i++) {
      const n = this.noeuds[i]
      if (n === undefined || n.parent !== 0) continue
      this.noeuds[i] = { id: n.id, parent: 0, ox: n.ox - dx, oy: n.oy - dy }
      if (!this.provisoires.has(n.id)) persistes++
    }
    return persistes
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
    return this.noeuds.filter(
      (n): n is Noeud => n !== undefined && n.parent !== RACINE && !this.provisoires.has(n.id),
    )
  }

  /**
   * RESTAURATION — DÉFENSIVE, entrée par entrée (leçon n°80).
   *
   * Une entrée illisible (champ manquant, non fini, parent inconnu, id déjà
   * occupé) est IGNORÉE et comptée, jamais fatale : le reste du document se
   * charge. Rend le nombre d'entrées refusées, pour que l'appelant puisse le
   * DIRE — un refus silencieux ferait disparaître de l'encre sans un mot.
   *
   * ⚠️ Chaque entrée est rangée À SON ID (`noeuds[id]`), et les TROUS sont
   * TOLÉRÉS (T5a, B28) : une table dont un id manque (un provisoire jamais
   * habité, intercalé entre deux nœuds écrits) reste interprétable pour tout
   * ce qu'elle PORTE — l'ancien refus « l'id ne suit pas » jetait des entrées
   * complètes, et leurs traits avec. Ce qui reste exigé, parce que c'est
   * structurel : le parent doit être DÉJÀ connu (le tableau s'écrit parents
   * avant enfants, `parent < id` par construction), et un id occupé ne se
   * réécrit JAMAIS (les nœuds sont immuables — une entrée qui prétend
   * remplacer un nœud existant est refusée, pas fusionnée).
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
        n.id < 1 || // 0 est la racine (occupée), un id négatif n'adresse rien
        this.noeuds[n.id] !== undefined || // immuable : jamais réécrit
        this.get(n.parent) === undefined
      ) {
        refuses++
        continue
      }
      this.noeuds[n.id] = { id: n.id, parent: n.parent, ox: n.ox, oy: n.oy }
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
   * A97 — LES ENFANTS DIRECTS de `parent`, écrits dans `sortie` (vidée d'abord),
   * provisoires compris (un nœud provisoire n'a pas d'encre : son index est vide,
   * l'appelant l'écarte sans frais). Un parcours de la table — une poignée
   * d'entrées, une par lieu de plongée —, sans allocation.
   */
  enfants(parent: number, sortie: number[]): number[] {
    sortie.length = 0
    for (let i = 1; i < this.noeuds.length; i++) {
      const n = this.noeuds[i]
      if (n !== undefined && n.parent === parent) sortie.push(n.id)
    }
    return sortie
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

/* ═══════════════════ 2b — L'ARÊTE EXACTE (§6.6) ═══════════════════ */

/**
 * LE TRAIT ANCIEN, RÉDUIT À CE QUE 2b LIT — et pas une ligne de plus, pour que
 * ce module reste sans dépendance au moteur (§6.6 : « sans aucune dépendance au
 * reste »). C'est l'appelant qui bake les rayons ; ici on ne fait que de la
 * géométrie.
 */
export interface TraitAncien {
  /** Le nœud où vit le trait — un ANCÊTRE de celui de la caméra. */
  readonly nd: number
  /** Origine du trait, en unités de `nd`. */
  readonly originX: number
  readonly originY: number
  /** px de DESSIN par unité de `nd`. */
  readonly drawZoom: number
  /** Triplets `(x, y, rayon)` en px de DESSIN — la sortie de `bakeRadius`. */
  readonly bake: Float32Array
  /** Le `radiusScale` des options de rendu (1 hors verrou d'épaisseur). */
  readonly rayonEchelle: number
  /** Le `minRadius` des options de rendu, en px de dessin. */
  readonly rayonMin: number
}

/**
 * LES TROIS RÉPONSES DE 2b, et pas une de plus (§6.6) — à cette profondeur la
 * fenêtre est dans l'encre, hors de l'encre, ou coupée par UNE droite.
 *
 * `poly` est en unités du NŒUD DE LA CAMÉRA, **relatif à l'ancre passée**, et
 * l'ordre des sommets est celui d'un éventail. `plein` porte le carré entier :
 * l'appelant n'a alors qu'un chemin de rendu, pas deux.
 *
 * `marge` est la distance SIGNÉE de l'ancre au bord, en unités du nœud de la
 * caméra — positive dehors, négative dedans. Elle n'est pas décorative : c'est
 * la grandeur DONT les trois réponses se déduisent, et le seul moyen
 * d'interroger le mécanisme au lieu de le déduire d'un pixel (`f9b7305`).
 */
export type Arete =
  | { readonly etat: 'vide'; readonly marge: number; readonly nx: number; readonly ny: number }
  | { readonly etat: 'plein'; readonly marge: number; readonly nx: number; readonly ny: number; readonly poly: Float32Array }
  | { readonly etat: 'arete'; readonly marge: number; readonly nx: number; readonly ny: number; readonly poly: Float32Array }

/**
 * ═══ 2b — OÙ EST LE BORD D'UN TRAIT ANCIEN, VU DE `Δ` ÉTAGES PLUS BAS ═══
 *
 * `docs/zoom-profond.md` §6.6. Appelée une fois par RÉ-ANCRAGE, jamais par
 * frame : elle alloue, elle bake, elle est O(points + Δ).
 *
 * ─────────────────── CE QUI EST EXACT, ET CE QUI NE L'EST PAS ───────────────────
 *
 * Trois grandeurs entrent dans la position du bord, et elles n'ont pas le même
 * statut — le dire ici évite de croire l'ensemble exact ou l'ensemble faux :
 *
 * 1. **L'AXE du trait est exact.** `origine + point × (1/drawZoom)` est monté en
 *    EXPANSION (`produitExact` puis `ajouterTerme`). C'est obligatoire : l'ulp
 *    d'une origine de 10⁶ vaut 2,3·10⁻¹⁰ unité, quand la fenêtre en couvre
 *    4,3·10⁻¹² au seuil — arrondir l'axe, c'est le constat n°22 rejoué, une
 *    marche d'escalier de cinquante fenêtres.
 * 2. **Le CENTRE de la fenêtre est exact** (`centreExact`) : c'est la raison
 *    d'être du module, et son erreur naïve (4,55·10⁻¹³ unité d'ancêtre) est
 *    justement ce qui rend le f64 nu muet au-delà du seuil.
 * 3. **La DEMI-LARGEUR du ruban ne l'est pas, et n'a pas à l'être.** Le ruban
 *    est ici DÉFINI par le f64 `fl(rayon × fl(1/drawZoom))`. L'écart à l'idéal
 *    est RELATIF (2⁻⁵³ de la largeur) : c'est un décalage lisse et CONSTANT du
 *    bord, jamais une quantification — donc pas de tremblement au pan, et une
 *    discontinuité de 0,03 px au seuil où l'on passe du tessellateur à 2b. Un
 *    arrondi de l'axe, lui, serait une marche visible ; les deux ne se
 *    confondent pas.
 *
 * ─────────────────────── CE QU'ELLE NE SAIT PAS FAIRE ───────────────────────
 *
 * **Elle rend UNE arête.** Deux bords distincts dans la même fenêtre — un
 * auto-croisement du trait vu à cette profondeur — rendent le plus proche, et le
 * coin entre les deux est perdu. C'est la forme que la conception a choisie
 * (§6.6 : « une arête »), pas un oubli ; la fenêtre couvre alors moins de
 * 4,3·10⁻¹² unité de trait, et le cas demande que deux passes du même trait s'y
 * croisent.
 *
 * @param ax  l'ancre du rendu, en unités du NŒUD DE LA CAMÉRA
 * @param demi  demi-côté du carré de clip, mêmes unités
 * @param naif  SABOTAGE (`?exact=0`) : la chaîne se compose en f64 nu. Le bord
 *   part alors à des milliards d'unités et les trois réponses se réduisent à
 *   deux — c'est la contre-preuve (a) du §6.9, et elle doit rougir.
 */
export function evaluerArete(
  table: TableNoeuds,
  pose: Pose,
  trait: TraitAncien,
  ax: number,
  ay: number,
  demi: number,
  naif = false,
): Arete | null {
  const ch = table.chaine(pose.nd, trait.nd)
  if (ch === null) return null
  const delta = ch.length
  const nb = (trait.bake.length / 3) | 0
  if (nb === 0) return { etat: 'vide', marge: Infinity, nx: 0, ny: 0 }

  // (1) L'ANCRE, composée NAÏVEMENT dans le repère du trait. Elle ne sert qu'à
  //     DÉSIGNER l'élément le plus proche — les éléments d'un trait sont
  //     distants d'unités entières quand cette composition se trompe de
  //     4,55·10⁻¹³. Elle ne PLACE jamais rien.
  let cx = ax
  let cy = ay
  for (const n of ch) {
    cx = n.ox + cx * 2 ** -E
    cy = n.oy + cy * 2 ** -E
  }

  const inv = 1 / trait.drawZoom
  const bake = trait.bake
  const ptX = (i: number): number => trait.originX + bake[i * 3]! * inv
  const ptY = (i: number): number => trait.originY + bake[i * 3 + 1]! * inv
  const ptR = (i: number): number => Math.max(bake[i * 3 + 2]! * trait.rayonEchelle, trait.rayonMin) * inv

  /* (2) L'ÉLÉMENT LE PLUS PROCHE — deux passes, et il en faut DEUX.
   *
   * La silhouette d'un ruban est l'union de DISQUES (aux points) et de QUADS
   * (entre deux points).
   *
   * ⚠️ **LE QUAD, ET SURTOUT PAS LA TANGENTE COMMUNE AUX DEUX DISQUES.** La
   * tangente commune est le bord géométrique d'un ruban idéal ; le tessellateur,
   * lui, pose un QUAD dont les quatre coins sont `P ± r·⊥`, décalage
   * PERPENDICULAIRE au segment. Les deux droites diffèrent d'un décalage
   * `r·(Δr/L)²/2` — invisible partout ailleurs, **et c'est ce que la première
   * version de ce module a écrit**. Mesuré au banc : 2,289·10⁻⁷ unité monde sur
   * un ruban à pression constante (le bruit f32 des rayons suffit à faire un
   * `Δr/L` de 2,4·10⁻⁴), soit **2,3·10⁹ px d'écran au premier palier où 2b
   * prend la main**. L'encre devenait « pleine » et le bord disparaissait.
   *
   * La règle qui en sort, et elle vaut pour toute la 2b : **2b ne modélise pas
   * un ruban, il modélise CE QUE LE TESSELLATEUR ÉMET.** Toute divergence de
   * modèle, si petite soit-elle, est multipliée par `zoomₐ`.
   */
  let marge = Infinity
  let bi = 0
  let br = 0
  /** La direction du DÉCALAGE (perpendiculaire au segment, ou radiale pour une
   * calotte) : c'est elle qui place le point exact `Q = P + r·offset`. */
  let box = 1
  let boy = 0
  /** La normale de la DROITE du bord. Elle diffère de l'offset sur un quad à
   * rayons inégaux — c'est exactement l'inclinaison que la version précédente
   * avait mise du mauvais côté. */
  let bnx = 1
  let bny = 0
  for (let i = 0; i < nb; i++) {
    const ex = cx - ptX(i)
    const ey = cy - ptY(i)
    const r = ptR(i)
    const d = Math.hypot(ex, ey)
    const m = d - r
    if (m < marge) {
      marge = m
      bi = i
      br = r
      // Calotte : l'offset EST la normale (le bord est le cercle, et sa
      // tangente au point le plus proche lui est perpendiculaire).
      if (d > 0) {
        box = bnx = ex / d
        boy = bny = ey / d
      } else {
        box = bnx = 1
        boy = bny = 0
      }
    }
  }
  for (let i = 0; i + 1 < nb; i++) {
    const x0 = ptX(i)
    const y0 = ptY(i)
    const r0 = ptR(i)
    const r1 = ptR(i + 1)
    const dx = ptX(i + 1) - x0
    const dy = ptY(i + 1) - y0
    const L = Math.hypot(dx, dy)
    if (!(L > 0)) continue // deux points confondus : les calottes font foi
    const ux = dx / L
    const uy = dy / L
    const ex = cx - x0
    const ey = cy - y0
    const a = ex * ux + ey * uy
    // Le quad va d'un point à l'autre : au-delà, c'est la calotte qui est le
    // bord, et elle est déjà mesurée.
    if (a < 0 || a > L) continue
    let ox = -uy
    let oy = ux
    if (ex * ox + ey * oy < 0) {
      ox = -ox
      oy = -oy
    }
    // Le bord du quad va de `P₀ + r₀·⊥` à `P₁ + r₁·⊥` : sa direction est
    // `L·u + Δr·⊥`, donc sa normale est `(L·⊥ − Δr·u)/‖·‖`.
    const dr = r1 - r0
    const h = Math.hypot(L, dr)
    const nx = (L * ox - dr * ux) / h
    const ny = (L * oy - dr * uy) / h
    const m = (ex - r0 * ox) * nx + (ey - r0 * oy) * ny
    if (m < marge) {
      marge = m
      bi = i
      br = r0
      box = ox
      boy = oy
      bnx = nx
      bny = ny
    }
  }

  /* (3) LE POINT DU BORD, EXACTEMENT : `Q = P + r·⊥`, monté terme à terme. */
  const qx = additionner(
    ajouterTerme(produitExact(bake[bi * 3]!, inv), terme(trait.originX)),
    produitExact(br, box),
  )
  const qy = additionner(
    ajouterTerme(produitExact(bake[bi * 3 + 1]!, inv), terme(trait.originY)),
    produitExact(br, boy),
  )

  /* (4) LA DIFFÉRENCE `ancre − Q`, LUE À L'ÉCHELLE DU NŒUD DE LA CAMÉRA. C'est
   *     tout le mécanisme : minuscule dans les unités de l'ancêtre (donc zéro en
   *     f64 nu), de l'ordre de la fenêtre dans celles d'ici. */
  let dqx: number
  let dqy: number
  if (naif) {
    // Le SABOTAGE : la même quantité par le chemin que tout le monde écrirait.
    const f = 2 ** (E * delta)
    dqx = (cx - versDouble(qx)) * f
    dqy = (cy - versDouble(qy)) * f
  } else {
    const c = centreExact(table, { nd: pose.nd, x: ax, y: ay, zoom: pose.zoom }, trait.nd)
    if (c === null) return null
    dqx = versDouble(soustraire(c.x, qx), E * delta)
    dqy = versDouble(soustraire(c.y, qy), E * delta)
  }
  const dist = dqx * bnx + dqy * bny

  /* (5) LES TROIS RÉPONSES. Le rayon de décision est celui du CARRÉ DE CLIP,
   *     pas de l'écran : « vide » doit vouloir dire « rien à poser dans ce que
   *     ce mesh porte », pas seulement « rien à l'écran maintenant ». */
  const rayonFen = demi * Math.SQRT2
  const carre = (): Float32Array =>
    Float32Array.from([-demi, -demi, demi, -demi, demi, demi, -demi, demi])
  // Non fini = l'élément est à plus de 10^308 fenêtres : le signe f64 tranche,
  // et il ne peut pas se tromper à cette distance.
  if (!Number.isFinite(dist)) {
    return marge < 0
      ? { etat: 'plein', marge, nx: bnx, ny: bny, poly: carre() }
      : { etat: 'vide', marge, nx: bnx, ny: bny }
  }
  if (dist >= rayonFen) return { etat: 'vide', marge: dist, nx: bnx, ny: bny }
  if (dist <= -rayonFen) return { etat: 'plein', marge: dist, nx: bnx, ny: bny, poly: carre() }

  /* (6) LE DEMI-PLAN, ÉCRÊTÉ AU CARRÉ — 3 à 5 sommets, prêts pour un éventail.
   *     Le demi-plan d'encre est `p·n ≤ −dist` : `Q` est à `−dist·n` de l'ancre
   *     et `n` pointe vers le DEHORS. */
  const k = -dist
  const sx = [-demi, demi, demi, -demi]
  const sy = [-demi, -demi, demi, demi]
  const out: number[] = []
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) & 3
    const di = sx[i]! * bnx + sy[i]! * bny - k
    const dj = sx[j]! * bnx + sy[j]! * bny - k
    if (di <= 0) out.push(sx[i]!, sy[i]!)
    if ((di < 0 && dj > 0) || (di > 0 && dj < 0)) {
      const t = di / (di - dj)
      out.push(sx[i]! + (sx[j]! - sx[i]!) * t, sy[i]! + (sy[j]! - sy[i]!) * t)
    }
  }
  // Moins d'un triangle : la coupe n'a rien laissé. « Vide » et non un polygone
  // dégénéré — un mesh de zéro triangle est un mesh que l'appelant doit savoir
  // ne pas poser (leçon n°43 : deux zéros distincts ne s'écrivent pas pareil).
  if (out.length < 6) return { etat: 'vide', marge: dist, nx: bnx, ny: bny }
  return { etat: 'arete', marge: dist, nx: bnx, ny: bny, poly: Float32Array.from(out) }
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
  /** 2b compose la chaîne en f64 nu (`?exact=0`) : le bord d'un trait ancien
   * part à des milliards d'unités, et surtout il ne BOUGE plus d'un pixel quand
   * on commande un pixel. C'est la contre-preuve (a) du §6.9. */
  | 'arete-naive'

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

/**
 * UNE POSE COMPOSÉE (racine) EST-ELLE AU-DELÀ DE CE QU'UN f64 ADRESSE AU
 * PIXEL ? (T5c) — `ulp(x)·zoom ≥ 1 px ⟺ |x|·zoom ≥ 2^52`, la borne de la
 * MANTISSE du f64, pas un seuil arbitraire. C'est LA règle des annonces
 * « position approximative » (le voyage d'un repère legacy, le lien `#v=`,
 * le badge « ≈ » de la liste) — trois consommateurs, UNE écriture (n°66).
 */
export function poseComposeeApproximative(x: number, y: number, zoom: number): boolean {
  return zoom * Math.max(Math.abs(x), Math.abs(y), 1) >= 2 ** 52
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
      { id: 7, parent: 0, ox: 0.5, oy: 0.5 }, // ✓ TROU TOLÉRÉ (T5a) : rangé à SA place
      { id: 1, parent: 99, ox: 0.5, oy: 0.5 }, // parent inconnu → refusé
      { id: '1', parent: 0, ox: 0.5, oy: 0.5 }, // id CHAÎNE → refusé (la clef d'objet coercerait)
      { id: 1.5, parent: 0, ox: 0.5, oy: 0.5 }, // id NON ENTIER → refusé
      { id: 0, parent: 0, ox: 0, oy: 0 }, // la RACINE : occupée → refusé
      { id: 1, parent: 0, ox: 0.5, oy: 0.25 }, // ✓ bonne
      { id: 2, parent: 1, ox: 0.125, oy: 0 }, // ✓ enfant de la précédente
      { id: 2, parent: 0, ox: 9, oy: 9 }, // id DÉJÀ OCCUPÉ : immuable → refusé
      { id: 8, parent: 7, ox: 0.25, oy: 0 }, // ✓ enfant PAR-DELÀ le trou
    ])
    // 13 refus attendus, 4 acceptées (ids 1, 2, 7, 8) → taille 9 (une BORNE :
    // racine + trous 3..6 + id 8, cf. le doc de `taille`).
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

  /* ── §6.6 : 2b — LE BORD D'UN TRAIT ANCIEN, ET LE PIXEL QU'IL RÉSOUT ──
   *
   * L'ORACLE : commander un pixel doit déplacer le bord d'un pixel, à
   * N'IMPORTE quelle profondeur. C'est le « quantum de pan » du §1.5, joué en
   * arithmétique pure — donc sans navigateur, et donc rejouable ici.
   *
   * Le décor est construit pour que la vérité soit CONNUE et non mesurée : tous
   * les nombres sont dyadiques (origine à −987654,5 · rayon 12 px de dessin ·
   * `drawZoom` 8 ⇒ demi-largeur 1,5 unité EXACTE), et le bord supérieur du
   * ruban tombe donc exactement sur la position racine de la caméra. La marge
   * de départ vaut 0 au bit, et le balayage doit la faire varier d'un `pas`
   * exactement, `pas` par `pas`.
   *
   * ⚠️ CE QUE LE SABOTAGE DOIT CASSER, ET C'EST LE CŒUR : en f64 nu, la
   * composition de la chaîne a un ulp de ~10⁻¹⁰ unité de racine, quand un pixel
   * en vaut `2^(−E·Δ)/zoom`. Bouger d'un pixel ne change alors RIEN — la marge
   * est CONSTANTE sur tout le balayage. Le compteur de valeurs distinctes est
   * donc le discriminant, et il ne peut pas passer par chance.
   */
  {
    const balayer = (D: number): { distincts: number; pire: number; aretes: number; pas: number } => {
      const table = new TableNoeuds()
      // Une caméra LOIN de l'origine : près d'elle la racine est déjà exacte et
      // le cas ne mesurerait rien (la précaution du banc de la levée).
      const RX = 1234567.25
      const RY = -987654.5
      let p: Pose = { nd: 0, x: RX, y: RY, zoom: 1 }
      for (let d = 0; d < D; d++) p = descendre(table, { ...p, zoom: p.zoom * 2 ** E })
      p = { ...p, zoom: 2 ** 20 }
      const drawZoom = 8
      // Un segment HORIZONTAL à rayon constant : sa normale est (0, 1) EXACTE,
      // donc la marge EST le déplacement vertical — lisible sans exposer la
      // normale, et c'est ce qui rend l'assertion stricte.
      const trait: TraitAncien = {
        nd: 0,
        originX: RX,
        originY: RY - 12 / drawZoom,
        drawZoom,
        bake: Float32Array.from([-400, 0, 12, 400, 0, 12]),
        rayonEchelle: 1,
        rayonMin: 0,
      }
      const demi = (16 * 1200) / p.zoom / 2
      const pas = 1 / p.zoom
      const N = 200
      const vues = new Set<number>()
      let pire = 0
      let aretes = 0
      for (let i = 0; i < N; i++) {
        const r = evaluerArete(table, p, trait, p.x, p.y + i * pas, demi, saboter === 'arete-naive')
        if (r === null) continue
        vues.add(r.marge)
        if (r.etat === 'arete') aretes++
        const ecart = Math.abs(r.marge - i * pas)
        if (ecart > pire) pire = ecart
      }
      return { distincts: vues.size, pire, aretes, pas }
    }
    for (const D of [3, 10]) {
      const b = balayer(D)
      dire(
        b.distincts === 200 && b.pire === 0 && b.aretes === 200,
        `2b · Δ=${D} (10^${Math.round(D * E * Math.log10(2))}) · 200 pas d'UN pixel : ` +
          `${b.distincts} marges distinctes · pire écart au pas commandé ${b.pire} · ${b.aretes}/200 réponses « arête »`,
      )
    }
    // Les DEUX autres réponses existent, et elles se prennent aux extrémités du
    // même balayage : un mécanisme qui ne rendrait jamais que « arête » n'aurait
    // pas de bord, il aurait un dégradé.
    {
      const table = new TableNoeuds()
      const RX = 1234567.25
      const RY = -987654.5
      let p: Pose = { nd: 0, x: RX, y: RY, zoom: 1 }
      for (let d = 0; d < 3; d++) p = descendre(table, { ...p, zoom: p.zoom * 2 ** E })
      p = { ...p, zoom: 2 ** 20 }
      const trait: TraitAncien = {
        nd: 0,
        originX: RX,
        originY: RY - 12 / 8,
        drawZoom: 8,
        bake: Float32Array.from([-400, 0, 12, 400, 0, 12]),
        rayonEchelle: 1,
        rayonMin: 0,
      }
      const demi = (16 * 1200) / p.zoom / 2
      const loin = demi * 4
      const dehors = evaluerArete(table, p, trait, p.x, p.y + loin, demi, saboter === 'arete-naive')
      const dedans = evaluerArete(table, p, trait, p.x, p.y - loin, demi, saboter === 'arete-naive')
      const bord = evaluerArete(table, p, trait, p.x, p.y, demi, saboter === 'arete-naive')
      dire(
        dehors?.etat === 'vide' && dedans?.etat === 'plein' && bord?.etat === 'arete' && bord.poly.length === 8,
        `2b · les TROIS réponses : ${loin.toExponential(1)} au-dessus → « ${dehors?.etat} » · ` +
          `autant au-dessous → « ${dedans?.etat} » · sur le bord → « ${bord?.etat} » ` +
          `(${(bord?.etat === 'arete' ? bord.poly.length : 0) / 2} sommets)`,
      )
    }
  }

  return `${lignes.join('\n')}\n  ── etage.ts : ${ok} OK · ${ko} KO${saboter === 'aucun' ? '' : ` (sabotage « ${saboter} »)`}`
}
