import type { BlendKind, LayerRec } from './layers'
import type { MasqueTrait } from './fx'
import type { BrushOptions } from './tessellate'
import type { CouleurImage, FiltreImage, OpPhoto, Peinture, RegionTrait } from './types'

/** Géométrie complète d'un objet — un trait ou un aplat (pot de peinture, T2),
 * discriminés comme leurs enregistrements (`forme`). Undo = re-swap des
 * buffers, pour les deux genres. */
export type StrokeGeom = GeomTrait | GeomAplat | GeomImage

/** Géométrie complète d'un trait (tranche 3E). Les Float32Array sont
 * immuables/partagés dans ce moteur : une transformation crée des buffers
 * NEUFS et l'op référence les anciens — undo = re-swap, JAMAIS de matrice
 * inverse rejouée (dérive flottante à chaque cycle). */
export interface GeomTrait {
  forme?: undefined
  points: Float32Array
  originX: number
  originY: number
  drawZoom: number
  /**
   * Réglages de brosse à REPOSER avec ces points (vague 6, T16b) — `undefined`
   * partout ailleurs, et c'est ce qui rend le champ neutre : les snapshots de
   * la 3E (`snapshotGeom`) ne le renseignent pas, donc la brosse du trait ne
   * bouge pas d'un iota sur les chemins qui existaient avant.
   *
   * La simplification, elle, en a besoin : elle ne réécrit pas seulement une
   * polyligne, elle fait passer le trait en régime BAKÉ (`bakedRadius`), et un
   * undo qui rendrait les points d'origine SANS rendre la brosse d'origine
   * lirait la pression comme un rayon. Porter la brosse dans la même structure
   * que les points, c'est garder l'undo bit-exact par RE-SWAP — un second pas
   * d'historique pour la brosse aurait été deux vérités à garder d'accord.
   */
  brush?: BrushOptions
  /** La région d'un morceau de coupe exacte, dans le repère de CES points : elle
   * se transforme avec eux (`applyXformToStroke`), sinon le pochoir resterait
   * dans l'ancien repère. Absente : la région du trait (s'il en a une) ne bouge
   * pas — c'est le cas de tout trait ordinaire. */
  region?: RegionTrait
}

/** Géométrie complète d'un APLAT (T2) : ses anneaux, dans le même repère que
 * les points d'un trait, et la même règle de buffers neufs. Les débuts
 * d'anneaux et la peinture ne changent pas sous une transformation : ils ne
 * sont pas dans le snapshot. */
export interface GeomAplat {
  forme: 'aplat'
  anneaux: Float32Array
  originX: number
  originY: number
  drawZoom: number
}

/** Géométrie complète d'une IMAGE (calque-image T2) : son homographie texel →
 * px de dessin (f64), et la même règle de tampons neufs. L'empreinte, la taille
 * en texels et le filtre ne changent pas sous une transformation : ils ne sont
 * pas dans le snapshot. */
export interface GeomImage {
  forme: 'image'
  m: Float64Array
  originX: number
  originY: number
  drawZoom: number
}

/**
 * Undo/redo illimité (session). Les traits ne sont jamais vraiment détruits :
 * `deleted` bascule, l'index spatial et les tuiles sont mis à jour par les
 * callbacks fournis par main.ts. Vague 3 : les opérations de calque sont
 * historisées aussi — la LIFO garantit qu'un calque est toujours restauré
 * avant les traits qui en dépendent.
 */

export type HistoryOp =
  /** `nom` (P6) : ce que la notification d'historique dit de ce trait quand ce
   * n'est pas un tracé de la main — posé par les deux seuls sites qui le
   * savent (le bloc de texte, le remplissage). Absent = « Trait » ou « Gomme ».
   * Il ne sert qu'à NOMMER : `apply` ne le lit pas. */
  | { type: 'add'; id: number; nom?: 'Texte' | 'Remplissage' }
  | { type: 'erase'; ids: number[] }
  | { type: 'move'; ids: number[]; dx: number; dy: number }
  /** Transformation de sélection (3E) : échelle/rotation/flip. Undo/redo par
   * re-swap des géométries avant/après (bit-exact, cf. StrokeGeom). */
  | { type: 'transform'; ids: number[]; before: StrokeGeom[]; after: StrokeGeom[] }
  /** Découpe : 1 original → N morceaux. Aucun trait n'est détruit (seul
   * `deleted` bascule), donc annuler/rétablir est bit-exact. `nom` (P6) : la
   * découpe que la GOMME fait en mordant se nomme « Effacement » dans la
   * notification d'historique — comme ses traits avalés —, pas « Découpe ». */
  | { type: 'split'; groups: { origId: number; pieceIds: number[] }[]; nom?: 'Effacement' }
  /** Recollage (vague 6, T11) : N morceaux → 1 trait. Le miroir exact de
   * `split`, et bit-exact pour la même raison — rien n'est détruit, seul
   * `deleted` bascule, donc l'undo re-swappe au lieu de rejouer une opération
   * inverse (doctrine de la 3E). */
  | { type: 'join'; srcIds: number[]; newId: number }
  /** Arrange (vague 6, T13) : réordonnancement de la sélection DANS son calque.
   * Une PERMUTATION des `order` déjà occupés — donc les deux listes portent les
   * mêmes valeurs, redistribuées. Undo = réappliquer `before`, jamais une
   * opération inverse recalculée (même doctrine que `transform`).
   * `planchers` (A40) : les bandes de gomme fusionnées dont la permutation a
   * RECALÉ le plancher — absent sur tout autre réordonnancement. */
  | {
      type: 'arrange'; ids: number[]; before: number[]; after: number[]
      planchers?: { ids: number[]; before: number[]; after: number[] }
    }
  /**
   * CRÉNEAU D'ORDRE OUVERT (pot de peinture, T4) : pour poser un aplat SOUS une
   * encre dont le créneau est trop étroit, tout `order` ≥ `seuil` du document a
   * pris `delta`. Toujours le PRÉALABLE d'un `add` dans le même `batch` (un pas :
   * « Remplissage »). `ids` : les objets décalés — et RIEN d'autre : leurs
   * valeurs avant/après seraient 16 o de plus par objet et par pas (2 Mo par
   * remplissage imbriqué sur 100 000 objets, historique illimité), alors que
   * `after = before + delta` EXACTEMENT : les `order` sont des multiples de
   * 1/`ORDER_UNIT` sous `ORDER_MAX` (32 bits significatifs), ± 2 est exact en
   * f64, et l'historique est LIFO — à l'annulation, chaque objet porte la valeur
   * que la pose lui a donnée. Rendu au bit, comme une valeur mémorisée.
   */
  | { type: 'creneau'; seuil: number; delta: number; ids: Uint32Array }
  /** Groupe de TRAITS (vague 6, T14) — `undefined` = pas groupé. Une seule op
   * pour grouper ET dégrouper : ce sont deux valeurs d'une même écriture, pas
   * deux opérations, donc un seul chemin d'undo à tenir juste. */
  | { type: 'group'; ids: number[]; before: (number | undefined)[]; after: (number | undefined)[] }
  /**
   * RECOLORATION (vague 9, T1) — un ajustement de couleur réécrit la `color` de
   * N traits. Jumelle de `transform` : deux tableaux, undo = re-swap, jamais
   * une opération inverse rejouée (une teinte inversée ne rend pas la couleur
   * de départ, la conversion TSV n'est pas bijective aux arrondis).
   *
   * ⚠️ En couleurs PACKÉES `0xrrggbb`, pas en chaînes. `StrokeRec.color` est un
   * `string` : mémoriser avant/après sur 100 000 traits ferait 200 000 chaînes,
   * ~8 Mo par pas d'annulation — et l'annulation est ILLIMITÉE, donc dix
   * ajustements feraient 80 Mo sur la machine plancher (MacBook Air 8 Go). En
   * `Uint32Array` : 800 Ko, et le re-swap reste bit-exact.
   */
  | { type: 'recolor'; ids: Uint32Array; before: Uint32Array; after: Uint32Array }
  /** Verrou d'OBJET (vague 6, T15). Une seule valeur `to` et pas une liste :
   * les deux commandes ne verrouillent QUE ce qui ne l'était pas et ne
   * libèrent QUE ce qui l'était, donc l'état d'avant est constant sur `ids`. */
  | { type: 'lock'; ids: number[]; to: boolean }
  /** INTERPOLATION d'images (calque-image T6, TR6) : le filtre de RENDU de chaque
   * image, avant et après — non destructif, les texels ne bougent pas. */
  | { type: 'image-filtre'; ids: number[]; before: FiltreImage[]; after: FiltreImage[] }
  /** DÉSATURER / ATTÉNUER des photos (image-T8a) : le réglage de couleur de chaque
   * photo, avant et après — non destructif, re-swap au bit. */
  | { type: 'image-couleur'; ids: number[]; before: (CouleurImage | null)[]; after: (CouleurImage | null)[] }
  /** LES AJUSTEMENTS de photos (image-T8b) : la liste de chaque photo, avant et
   * après — non destructif, re-swap (les listes sont immuables). */
  | { type: 'image-ajust'; ids: number[]; before: (readonly OpPhoto[] | null)[]; after: (readonly OpPhoto[] | null)[] }
  /**
   * LA PEINTURE D'UN APLAT (dégradé, G0 ; spec § 2.4) — uni ↔ dégradé, ou un
   * dégradé retouché. Re-swap, jamais une opération inverse rejouée (doctrine de
   * `transform` et de `recolor`) : les peintures sont IMMUABLES, l'op garde les
   * deux objets. La COULEUR voyage avec elle : une peinture unie n'en porte pas
   * (c'est `color`), et celle d'avant un dégradé doit revenir à l'annulation.
   */
  | { type: 'peinture'; id: number; avant: Peinture; apres: Peinture; couleurAvant: string; couleurApres: string }
  | { type: 'layer-add'; rec: LayerRec; index: number }
  | { type: 'layer-delete'; rec: LayerRec; index: number; strokeIds: number[] }
  | { type: 'layer-move'; from: number; to: number }
  | { type: 'layer-opacity'; layerId: number; from: number; to: number }
  | { type: 'layer-blend'; layerId: number; from: BlendKind; to: BlendKind }
  | { type: 'layer-duplicate'; rec: LayerRec; index: number; strokeIds: number[] }
  | { type: 'layer-merge'; rec: LayerRec; index: number; srcIds: number[]; newIds: number[] }
  /**
   * ŒIL D'UN CALQUE changé PAR UNE FUSION (P0, écarts-v1 n°3) : un dessous sans
   * encre reprend la visibilité du dessus. L'œil du PANNEAU reste hors
   * historique (état d'édition, `onToggleVisible`) — cette op n'est poussée que
   * dans le lot d'une fusion, pour que son ⌘Z rende exactement l'état d'avant.
   * Une seule valeur `to`, comme `layer-clip` : elle n'est poussée que sur un
   * changement, donc l'état d'avant vaut `!to`.
   */
  | { type: 'layer-visible'; layerId: number; to: boolean }
  // ——— tranche 3C ———
  | { type: 'layer-clip'; layerId: number; to: boolean }
  /** ColorDrop T7 : le calque de référence passe de `from` à `to` (`null` : aucun). */
  | { type: 'layer-encrage'; from: number | null; to: number | null }
  /** A62 B7 : le plancher d'écrêtage posé par une fusion (toujours dans le lot de
   * la fusion — `from` le rend à l'annulation). */
  | { type: 'layer-clip-plancher'; layerId: number; from: { base: number; p: number } | undefined; to: { base: number; p: number } | undefined }
  /** Réordonnancement complet (déplacement groupé Primary/Secondary) :
   * l'ordre AVANT et APRÈS, en ids bas → haut. */
  | { type: 'layer-reorder'; before: number[]; after: number[] }
  /** Copier/Couper la sélection vers un nouveau calque (cutIds vide = copie). */
  | { type: 'layer-paste'; rec: LayerRec; index: number; newIds: number[]; cutIds: number[] }
  // ——— tranche 3D : groupes ———
  /** Création d'un groupe (les membres sont déjà consécutifs — le
   * réordonnancement éventuel est une op layer-reorder du même batch). */
  | { type: 'group-create'; gid: number; name: string; memberIds: number[] }
  | { type: 'group-dissolve'; gid: number; name: string; memberIds: number[] }
  /** Un calque entre (to) ou sort (to=undefined) d'un groupe — drop du drag. */
  | { type: 'layer-group'; layerId: number; from: number | undefined; to: number | undefined }
  // ——— vague 9, T5 : les effets raster ———
  /**
   * EFFET RASTER posé sur un calque (aujourd'hui : le rayon de flou, en unités
   * MONDE). Deux nombres, `from` et `to`, et l'annulation est un RE-SWAP — la
   * doctrine de `transform` (3E) et de `recolor` (9.1) : on rend ce qu'on a
   * pris, on ne rejoue jamais l'opération inverse.
   *
   * Une op de CALQUE et non de traits, parce que c'est ce qu'un flou est chez
   * nous : le document ne contient aucun pixel flouté, il contient un calque
   * qui déclare son flou. C'est ce qui rend l'undo exact sans mémoriser une
   * seule image, et le rétablissement gratuit.
   */
  | {
      type: 'layer-fx'
      layerId: number
      passe: string
      /** Le RÉGLAGE ENTIER de la passe, pas un nombre : depuis la T6 une passe
       * en porte plusieurs (le flou de mouvement a une longueur ET un angle), et
       * mémoriser la seule grandeur « principale » aurait fait revenir un ⌘Z
       * sur un angle qu'on n'avait pas choisi. `null` = la passe n'était pas là. */
      from: Record<string, number> | null
      to: Record<string, number> | null
    }
  /**
   * MASQUE D'EFFETS d'un calque (vague 9, T9). Les deux états, avant et après —
   * undo par RE-SWAP, jamais une opération inverse rejouée (doctrine de
   * `transform` et de `recolor`).
   *
   * Op SÉPARÉE de `layer-fx` et non un élargissement : le masque a un autre
   * cycle de vie (il se peint trait par trait, là où un réglage se glisse), et
   * l'engagement qui doit rendre les deux ensemble les réunit dans un `batch` —
   * le type existe déjà pour « un pas d'annulation, deux écritures ».
   */
  | {
      type: 'layer-fx-masque'
      layerId: number
      from: { traits: MasqueTrait[]; inverse: boolean } | null
      to: { traits: MasqueTrait[]; inverse: boolean } | null
    }
  /** Groupe d'opérations = UN pas d'annulation (suppression multiple…). */
  | { type: 'batch'; ops: HistoryOp[] }

export interface HistoryHooks {
  removeStroke(id: number): void
  restoreStroke(id: number): void
  moveStrokes(ids: number[], dx: number, dy: number): void
  /** Réécrit la géométrie des traits (3E) — pour undo/redo d'un transform. */
  transformGeom(ids: number[], geoms: StrokeGeom[]): void
  /** Réécrit l'`order` des traits (T13) et reconstruit ce qui l'avait cuit —
   * et, s'ils sont donnés, les PLANCHERS des bandes recalées avec eux (A40). */
  applyOrders(ids: number[], orders: number[], planchers?: { ids: number[]; valeurs: number[] }): void
  /** Décale EN BLOC les `order` d'un créneau (T4) : chaque `ids[i]` prend
   * `delta`, et tout ce qui les avait cuits suit le décalage monotone (`seuil`,
   * `delta`) — en place, sans retessellation. */
  applyCreneau(seuil: number, delta: number, ids: Uint32Array): void
  /** Réécrit l'appartenance de GROUPE des traits (T14). */
  applyGroups(ids: number[], groupIds: (number | undefined)[]): void
  /** Réécrit la COULEUR des traits (vague 9, T1) — couleurs packées `0xrrggbb`.
   * Le même chemin que l'engagement d'un ajustement : un seul écrivain de la
   * couleur d'un trait déjà cuit, donc une seule façon de la rendre juste dans
   * les chunks, les meshes, les tuiles et sur le disque. */
  applyColors(ids: Uint32Array, colors: Uint32Array): void
  /** Pose ou retire le verrou d'OBJET (T15). */
  applyLocks(ids: number[], to: boolean): void
  /** Pose le filtre de rendu d'images (calque-image T6). */
  applyFiltres(ids: number[], filtres: FiltreImage[]): void
  /** Pose le réglage de couleur de photos (image-T8a). */
  applyCouleurs(ids: number[], couleurs: (CouleurImage | null)[]): void
  /** Pose les ajustements de photos (image-T8b). */
  applyAjustements(ids: number[], listes: (readonly OpPhoto[] | null)[]): void
  /** Pose la peinture d'un aplat et sa couleur (dégradé, G0) — le MÊME écrivain
   * que la pose (`appliquerPeinture`). */
  applyPeinture(id: number, peinture: Peinture, couleur: string): void
  /** Vide la sélection : une découpe annulée/rétablie change l'identité des
   * traits, donc toute sélection qui les référençait devient un mensonge. */
  clearSelection(): void
  layerRestore(rec: LayerRec, index: number): void
  layerRemove(id: number): void
  layerMove(from: number, to: number): void
  layerOpacity(id: number, v: number): void
  layerBlend(id: number, b: BlendKind): void
  layerClip(id: number, v: boolean): void
  layerEncrage(id: number | null): void
  layerClipPlancher(id: number, v: { base: number; p: number } | undefined): void
  /** Œil d'un calque, rendu par l'annulation d'une fusion (P0). */
  layerVisible(id: number, v: boolean): void
  /** Effet raster d'un calque (T5) : `passe` nomme lequel, `v` sa valeur. */
  layerFx(id: number, passe: string, r: Record<string, number> | null): void
  /** Masque d'effets d'un calque (T9). `null` = aucun masque. */
  layerFxMasque(id: number, m: { traits: MasqueTrait[]; inverse: boolean } | null): void
  layerReorder(order: number[]): void
  groupAssign(gid: number, name: string, memberIds: number[]): void
  groupDissolve(gid: number): void
  layerGroup(layerId: number, gid: number | undefined): void
}

export class History {
  private done: HistoryOp[] = []
  private undone: HistoryOp[] = []
  /**
   * LE LOT D'ANNULATION OUVERT (API interne, sous-projet 1) — `null` la plupart
   * du temps.
   *
   * IL VIT ICI, ET NON DANS LA FAÇADE, pour une raison précise : une session de
   * dessin par l'IA pousse des ops depuis PLUSIEURS endroits de `main.ts` qui
   * ne savent rien de la façade — la fusion d'un calque de brouillon
   * (`layerOps.onMergeDown`) et la pose d'un bloc de texte poussent la leur
   * directement. Un lot tenu par la façade les manquerait, et « ⌘Z retire toute
   * la maison d'un coup » deviendrait « ⌘Z retire la maison SAUF la fusion ».
   * Ici, tout ce qui passe par `push` est capturé, par construction.
   *
   * ⚠️ CE QUE LA MAIN DESSINE PENDANT UN LOT Y ENTRE AUSSI. C'est la
   * conséquence directe du choix ci-dessus, et elle est voulue : le lot ne peut
   * pas distinguer l'op d'un chemin d'API de celle d'un trait humain, et
   * essayer de le faire (par un drapeau posé au moment du geste) rendrait la
   * capture partielle, donc le pas d'annulation menteur. Un lot est censé être
   * court — le temps d'un dessin demandé.
   */
  private lot: { nom: string; ops: HistoryOp[]; id: number } | null = null
  /**
   * LE COMPTEUR D'IDENTIFIANTS DE PAS. Il ne sert QU'À NOMMER : ce que rend
   * `push`, c'est l'identifiant du pas d'annulation auquel l'op appartient —
   * celui d'un lot ouvert quand il y en a un, un identifiant neuf sinon. La
   * façade le rend au modèle sous le nom `opId` (`schema.ts`), pour qu'il
   * puisse dire de quoi `historique.annuler` va le débarrasser.
   *
   * Jamais un INDEX dans `done` : une pile qui se dépile et se rempile ferait
   * d'un index une valeur qui change de sens sans que personne l'écrive.
   * Monotone, donc jamais réutilisé, y compris après un `clear`.
   */
  private seq = 0
  /**
   * Notifié quand l'une des deux piles change de contenu — la sidebar y grise
   * ses boutons Annuler/Rétablir (vague 4.1). ÉVÉNEMENTIEL : rien ne sonde
   * l'historique par frame. `mergeTop` n'appelle rien dans sa branche de
   * fusion, et c'est exact : elle exige `undone` vide et remplace le sommet de
   * `done` sans changer aucune des deux longueurs — les deux booléens
   * ci-dessous sont donc inchangés ; son autre branche délègue à `push`.
   */
  onChange: (() => void) | null = null

  constructor(private hooks: HistoryHooks) {}

  /** Y a-t-il quelque chose à annuler / rétablir ? (Illimité : aucun plafond.) */
  canUndo(): boolean {
    // UN LOT NON VIDE EST ANNULABLE, et le bouton doit le dire : `undo` le
    // ferme puis le retire (voir plus bas), donc répondre `false` pendant qu'un
    // lot porte vingt chemins griserait un bouton qui marche — un indicateur
    // qui ment (règle UX de Reda).
    return this.done.length > 0 || (this.lot !== null && this.lot.ops.length > 0)
  }
  canRedo(): boolean {
    return this.undone.length > 0
  }

  /**
   * Empile une op, et rend l'IDENTIFIANT DU PAS D'ANNULATION auquel elle
   * appartient — le sien, ou celui du lot ouvert. C'est l'`opId` que la façade
   * rend au modèle, et par construction toutes les ops d'un même lot rendent le
   * même : elles partiront ensemble.
   *
   * ⚠️ LE RETOUR EST NEUF, LE COMPORTEMENT NE L'EST PAS. Hors lot, cette
   * méthode fait exactement ce qu'elle faisait — empiler, tuer le redo,
   * notifier — et les vingt-et-un appelants de `main.ts` qui ignorent le retour
   * ne voient aucune différence.
   */
  push(op: HistoryOp): number {
    if (this.lot !== null) {
      this.lot.ops.push(op)
      // Le rétablissement meurt quand même : une mutation neuve invalide la
      // pile de redo, lot ouvert ou pas.
      this.undone.length = 0
      this.onChange?.()
      return this.lot.id
    }
    return this.empiler(op, ++this.seq)
  }

  /** L'empilement NU, sous un identifiant DONNÉ — le seul chemin qui écrit
   * dans `done` hors `redo`. Il existe pour que `fermerLot` puisse pousser son
   * `batch` sous l'identifiant que le lot a réservé À SON OUVERTURE : sans lui,
   * la fermeture inventerait un second identifiant et les `opId` déjà rendus
   * aux commandes du lot désigneraient un pas qui n'existe pas. */
  private empiler(op: HistoryOp, id: number): number {
    this.done.push(op)
    this.undone.length = 0
    this.onChange?.()
    return id
  }

  /**
   * OUVRE UN LOT : tout ce qui sera poussé jusqu'à `fermerLot` ne coûtera qu'UN
   * pas d'annulation. Rend l'identifiant de ce pas, ou **`null` si un lot est
   * déjà ouvert** — auquel cas RIEN n'a été touché.
   *
   * ⚠️ LES LOTS NE S'IMBRIQUENT PAS, ET UN LOT OUVERT NE SE FERME PAS TOUT
   * SEUL. La refermeture implicite paraissait pratique et poussait un `batch`
   * en silence : `historique.lot.ouvrir`, déclarée NON mutante, changeait donc
   * la pile d'annulation, et l'appelant qui croyait ouvrir un lot en fermait un
   * autre — un pas d'annulation apparu sans que personne l'ait demandé.
   *
   * Un arbre de lots ne serait pas mieux : il demanderait de savoir où l'on est,
   * ce que rien ne réclame et que l'utilisateur ne verrait pas.
   *
   * Le `null` est la garde STRUCTURELLE, celle qui vaut même pour un appelant
   * qui ne passerait pas par la façade ; la façade, elle, en fait un refus
   * NOMMÉ (`commandes/historique.ts`). Les deux disent la même règle, l'une par
   * construction, l'autre avec un message.
   */
  ouvrirLot(nom: string): number | null {
    if (this.lot !== null) return null
    this.lot = { nom, ops: [], id: ++this.seq }
    this.onChange?.()
    return this.lot.id
  }

  /**
   * Ferme le lot et pousse UNE seule opération. Zéro op poussée ⇒ rien n'entre
   * dans la pile, et `opId` vaut `null` : un pas d'annulation qui ne défait
   * rien serait un succès indiscernable d'un échec (leçon n°64), à l'envers.
   */
  fermerLot(): { nom: string; n: number; opId: number | null } | null {
    const l = this.lot
    if (l === null) return null
    this.lot = null
    if (l.ops.length === 1) this.empiler(l.ops[0]!, l.id)
    else if (l.ops.length > 1) this.empiler({ type: 'batch', ops: l.ops }, l.id)
    else this.onChange?.()
    return { nom: l.nom, n: l.ops.length, opId: l.ops.length > 0 ? l.id : null }
  }

  /**
   * L'IDENTIFIANT DU PAS QUE LE DERNIER `push` A ALIMENTÉ — l'id du LOT s'il y
   * en a un d'ouvert, sinon celui de l'op qui vient d'être empilée.
   *
   * ⚠️ IL SE LIT APRÈS LA POUSSÉE, ET SEULEMENT LÀ. Avant, il désigne le pas
   * PRÉCÉDENT. Il existe pour les mutations que la façade ne pousse pas
   * elle-même — la fin de trait ordinaire empile son `add` toute seule, et
   * l'API doit pourtant rendre l'`opId` que `historique.annuler` défera.
   * Rendre un identifiant deviné aurait été un chiffre faux (leçon n°78).
   */
  dernierPas(): number {
    return this.lot !== null ? this.lot.id : this.seq
  }

  /** Le nom du lot ouvert, ou `null`. */
  lotOuvert(): string | null {
    return this.lot === null ? null : this.lot.nom
  }

  /**
   * Une des deux piles (ou le lot ouvert) porte-t-elle une ouverture de place
   * (`creneau`, T4) ? Son `seuil` est un `order` ABSOLU : une recompaction des
   * `order` en session rendrait son ⌘Z faux — la sonde de compaction refuse
   * alors (garde T4 passe 3). Une passe sur les piles : hors chemin chaud.
   */
  porteCreneau(): boolean {
    const dans = (op: HistoryOp): boolean => op.type === 'creneau' || (op.type === 'batch' && op.ops.some(dans))
    return this.done.some(dans) || this.undone.some(dans) || (this.lot !== null && this.lot.ops.some(dans))
  }

  /**
   * VIDE LES DEUX PILES (vague 7, T3 — import qui REMPLACE le document).
   *
   * Ce n'est pas une commodité, c'est une CORRECTION : chaque op désigne des
   * traits par leur `id`, c'est-à-dire par leur index dans `strokes[]`. Après un
   * remplacement, ces indices désignent d'autres traits — un ⌘Z hérité de
   * l'ancien document irait supprimer, déplacer ou recolorer une encre qui n'a
   * rien à voir. Un historique qui survit à son document est un piège armé.
   *
   * Rien d'autre ne peut le faire : `undo()` REJOUE les ops (c'est justement ce
   * qu'on veut éviter) et il n'existe pas de troncature partielle.
   */
  clear(): void {
    this.done.length = 0
    this.undone.length = 0
    // LE LOT MEURT AVEC SES OPS, et il faut le dire ici : ses ops désignent des
    // traits du document qu'on remplace, exactement comme celles des deux
    // piles. Le fermer aurait été pire que l'oublier — il aurait POUSSÉ dans la
    // pile qu'on vient de vider un pas hérité de l'ancien document.
    this.lot = null
    this.onChange?.()
  }

  /**
   * Sommet de la pile d'annulation, en LECTURE seule (`null` si vide). Sert à
   * vérifier qu'un pas poussé il y a un instant est TOUJOURS le dernier avant
   * de l'amender — le nudge au clavier (4.2) fond une salve de flèches en un
   * seul pas et doit s'en assurer à chaque pression. Même garde que celle de
   * `mergeTop` juste en dessous, exposée au lieu d'être dupliquée.
   *
   * `Readonly` : ce retour sert à COMPARER une identité, jamais à écrire. Le
   * seul appelant qui amende une op le fait par la référence qu'il a poussée
   * lui-même (le nudge), pas par ce qui sort d'ici.
   */
  top(): Readonly<HistoryOp> | null {
    // PENDANT UN LOT, LE SOMMET EST CELUI DU LOT. Le seul appelant compare une
    // identité pour amender le pas qu'il vient de pousser (le nudge au clavier)
    // : lui rendre le sommet de `done` pendant qu'un lot avale ses ops lui
    // ferait comparer son op à celle d'AVANT le lot, donc renoncer à la fusion
    // — deux pas d'undo là où il en promet un. Le lot le rend au bon endroit.
    if (this.lot !== null) return this.lot.ops[this.lot.ops.length - 1] ?? null
    return this.done[this.done.length - 1] ?? null
  }

  /**
   * Refond le SOMMET de la pile en `batch[expected, op]` — un geste qui a dû
   * MUTER le document avant de s'exécuter (découpe différée matérialisée au
   * pointerdown) ne doit coûter qu'UN pas d'undo, sans pour autant garder son
   * op en RAM le temps du geste : elle a été poussée dès la mutation, pour que
   * l'historique et le disque ne divergent jamais du document (leçon n°36).
   *
   * Garde : on REFUSE de fusionner si le sommet n'est plus `expected` (une
   * autre op s'est glissée entre les deux) ou si `undone` n'est pas vide (un
   * redo est en attente) — l'op du geste est alors poussée SÉPARÉMENT. Deux
   * pas d'undo honnêtes valent mieux qu'un pas qui ment. Ce cas ne devrait pas
   * se produire : les gestes verrouillent undo/redo (main.ts `gestureActive`).
   */
  mergeTop(expected: HistoryOp, op: HistoryOp): void {
    /**
     * PENDANT UN LOT, LA FUSION A LIEU DANS LE LOT. La garde y est la même —
     * le sommet doit toujours être `expected` —, mais elle porte sur les ops du
     * lot, où l'op attendue a été rangée par `push`. Sans cette branche, la
     * comparaison échouait toujours (le sommet de `done` est l'op d'avant le
     * lot) et l'op du geste partait dans un second pas : deux ops au lieu d'une
     * dans un lot qui, de toute façon, n'en fera qu'un — inoffensif, mais faux.
     * `undone` n'entre pas dans le test : `push` le vide à chaque op du lot.
     */
    if (this.lot !== null) {
      const n = this.lot.ops.length
      if (n > 0 && this.lot.ops[n - 1] === expected) {
        this.lot.ops[n - 1] = { type: 'batch', ops: [expected, op] }
        return
      }
      /**
       * ⚠️ ET SINON, ON CHERCHE ENCORE DANS `done` — l'op attendue peut avoir
       * été poussée AVANT l'ouverture du lot. C'est le cas réel d'une découpe
       * matérialisée au `pointerdown` (elle entre dans la pile tout de suite,
       * pour que l'historique et le disque ne divergent jamais du document)
       * dont le geste se termine pendant qu'un lot d'API est ouvert : ne
       * chercher que dans le lot faisait tomber la fusion, l'op du geste partait
       * DANS le lot, et annuler le lot laissait la découpe appliquée toute
       * seule — une moitié de geste survivant à l'annulation de l'autre.
       *
       * Fusionner ici la remet où elle est : hors du lot, en UN pas, avec la
       * mutation qu'elle amende. Ce qui a été poussé avant le lot ne lui
       * appartient pas.
       *
       * ⚠️ **ET CELA CRÉE UNE INVERSION D'ORDRE, QUI EST ÉCRITE ICI PLUTÔT QUE
       * CORRIGÉE.** Soit une découpe `S` déjà dans `done`, un lot ouvert, une op
       * `A` poussée dans le lot, puis le geste humain qui se termine et amende
       * `S` par `M`. La pile porte alors `[…, batch[S, M]]` et le lot `[A]`,
       * alors que `M` s'est produite APRÈS `A` : au ⌘Z, `A` est annulée avant
       * `M`, et sur des ops à re-swap portant sur les mêmes traits, l'état
       * restauré est celui d'après `A`.
       *
       * L'alternative est PIRE, et c'est ce qui tranche : laisser `M` tomber
       * dans le lot fait survivre la découpe à l'annulation du lot — une moitié
       * de geste appliquée que plus aucun ⌘Z ne décrit. Une inversion d'ordre
       * sur des ops qui se recouvrent est un état exact mais surprenant ; une
       * découpe orpheline est un état faux. On garde donc le comportement, et
       * on le dit — même doctrine que l'asymétrie « l'encre revient, le nom
       * non » d'`objets.supprimer`.
       *
       * L'état demande de dessiner À LA MAIN pendant qu'un lot d'API est ouvert,
       * ET que le geste ait matérialisé une découpe avant l'ouverture du lot.
       */
      if (this.undone.length === 0 && this.done[this.done.length - 1] === expected) {
        this.done[this.done.length - 1] = { type: 'batch', ops: [expected, op] }
        return
      }
      this.push(op)
      return
    }
    if (this.undone.length === 0 && this.done[this.done.length - 1] === expected) {
      this.done[this.done.length - 1] = { type: 'batch', ops: [expected, op] }
      return
    }
    this.push(op)
  }

  /**
   * Rend le pas ANNULÉ, ou `null` si la pile était vide — c'est ce que la
   * notification d'historique nomme (P6, `libellePas`). Le retour est neuf, le
   * comportement ne l'est pas : les appelants qui l'ignorent ne voient rien.
   */
  undo(): HistoryOp | null {
    /**
     * ⌘Z PENDANT UN LOT LE FERME D'ABORD, et c'est exactement l'UX voulue :
     * « ⌘Z retire toute la maison d'un coup ». Le refuser laisserait
     * l'utilisateur devant une commande qui ne répond pas — un état sans sortie
     * (règle UX de Reda). Le lot devient donc le pas que ce `pop` retire.
     */
    if (this.lot !== null) this.fermerLot()
    const op = this.done.pop()
    if (!op) return null
    this.apply(op, true)
    this.undone.push(op)
    this.onChange?.()
    return op
  }

  /** Rend le pas RÉTABLI, ou `null` si rien n'était à rétablir (cf. `undo`). */
  redo(): HistoryOp | null {
    // Même règle que `undo` : un lot ouvert se ferme AVANT qu'on touche aux
    // piles. Il ne peut de toute façon rien y avoir à rétablir (chaque `push`
    // du lot a vidé `undone`), mais laisser un lot ouvert traverser un
    // rétablissement le ferait avaler des ops d'un pas qu'on vient de reprendre.
    if (this.lot !== null) this.fermerLot()
    const op = this.undone.pop()
    if (!op) return null
    this.apply(op, false)
    this.done.push(op)
    this.onChange?.()
    return op
  }

  private apply(op: HistoryOp, inverse: boolean): void {
    switch (op.type) {
      case 'add':
        if (inverse) this.hooks.removeStroke(op.id)
        else this.hooks.restoreStroke(op.id)
        break
      case 'erase':
        for (const id of op.ids) {
          if (inverse) this.hooks.restoreStroke(id)
          else this.hooks.removeStroke(id)
        }
        break
      case 'move': {
        const k = inverse ? -1 : 1
        this.hooks.moveStrokes(op.ids, op.dx * k, op.dy * k)
        break
      }
      case 'transform':
        this.hooks.transformGeom(op.ids, inverse ? op.before : op.after)
        break
      case 'split':
        // Annuler : ressusciter les originaux, retirer les morceaux ; rétablir :
        // l'inverse. Rien n'est jamais détruit (`deleted` bascule), donc c'est
        // bit-exact. La découpe change l'IDENTITÉ des traits (1 original → N
        // morceaux) : une sélection qui référençait des morceaux n'a plus de
        // sens après l'annulation → on la vide.
        if (inverse) {
          for (const g of op.groups) {
            for (const id of g.pieceIds) this.hooks.removeStroke(id)
            this.hooks.restoreStroke(g.origId)
          }
        } else {
          for (const g of op.groups) {
            this.hooks.removeStroke(g.origId)
            for (const id of g.pieceIds) this.hooks.restoreStroke(id)
          }
        }
        this.hooks.clearSelection()
        break
      case 'group':
        this.hooks.applyGroups(op.ids, inverse ? op.before : op.after)
        break
      case 'recolor':
        // La sélection SURVIT (comme `arrange`, contrairement à `split`) :
        // recolorer ne change l'identité d'aucun trait. La teinte de sélection
        // des traits sélectionnés est re-dérivée de la nouvelle couleur par
        // l'écrivain — `s.color` reste la seule vérité.
        this.hooks.applyColors(op.ids, inverse ? op.before : op.after)
        break
      case 'lock':
        this.hooks.applyLocks(op.ids, inverse ? !op.to : op.to)
        break
      case 'image-filtre':
        // La sélection SURVIT : le filtre ne change l'identité de rien.
        this.hooks.applyFiltres(op.ids, inverse ? op.before : op.after)
        break
      case 'image-couleur':
        // La sélection SURVIT : un réglage de couleur ne change l'identité de rien.
        this.hooks.applyCouleurs(op.ids, inverse ? op.before : op.after)
        break
      case 'image-ajust':
        this.hooks.applyAjustements(op.ids, inverse ? op.before : op.after)
        break
      case 'peinture':
        // La sélection SURVIT : repeindre ne change l'identité de rien.
        this.hooks.applyPeinture(op.id, inverse ? op.avant : op.apres, inverse ? op.couleurAvant : op.couleurApres)
        break
      case 'arrange':
        // La sélection SURVIT, contrairement à `split`/`join` : Arrange ne
        // change l'identité d'aucun trait, seulement sa place dans la pile —
        // et annuler pendant qu'on empile est un geste normal (⌘] ⌘] ⌘Z).
        this.hooks.applyOrders(
          op.ids,
          inverse ? op.before : op.after,
          op.planchers && { ids: op.planchers.ids, valeurs: inverse ? op.planchers.before : op.planchers.after },
        )
        break
      case 'creneau':
        // Annuler : les objets décalés redescendent de `delta` (seuil relevé
        // d'autant) ; l'aplat posé dans le créneau a déjà été retiré par l'`add`
        // qui le suit dans le même `batch` (LIFO).
        if (inverse) this.hooks.applyCreneau(op.seuil + op.delta, -op.delta, op.ids)
        else this.hooks.applyCreneau(op.seuil, op.delta, op.ids)
        break
      case 'join':
        // Annuler : retirer le recollé, ressusciter les morceaux ; rétablir :
        // l'inverse. Les deux appels d'une branche sont dans la MÊME tâche JS —
        // aucun rAF ne s'intercale, donc l'ordre entre eux ne peut produire ni
        // double encre ni trou d'une frame (même argument que `splitStroke`).
        if (inverse) {
          this.hooks.removeStroke(op.newId)
          for (const id of op.srcIds) this.hooks.restoreStroke(id)
        } else {
          for (const id of op.srcIds) this.hooks.removeStroke(id)
          this.hooks.restoreStroke(op.newId)
        }
        // Comme la découpe : l'IDENTITÉ des traits change (N morceaux → 1), donc
        // une sélection qui les référençait ne veut plus rien dire.
        this.hooks.clearSelection()
        break
      case 'layer-add':
        if (inverse) this.hooks.layerRemove(op.rec.id)
        else this.hooks.layerRestore(op.rec, op.index)
        break
      case 'layer-delete':
        if (inverse) {
          this.hooks.layerRestore(op.rec, op.index)
          for (const id of op.strokeIds) this.hooks.restoreStroke(id)
        } else {
          for (const id of op.strokeIds) this.hooks.removeStroke(id)
          this.hooks.layerRemove(op.rec.id)
        }
        break
      case 'layer-move':
        if (inverse) this.hooks.layerMove(op.to, op.from)
        else this.hooks.layerMove(op.from, op.to)
        break
      case 'layer-opacity':
        this.hooks.layerOpacity(op.layerId, inverse ? op.from : op.to)
        break
      case 'layer-blend':
        this.hooks.layerBlend(op.layerId, inverse ? op.from : op.to)
        break
      case 'layer-duplicate':
        if (inverse) {
          for (const id of op.strokeIds) this.hooks.removeStroke(id)
          this.hooks.layerRemove(op.rec.id)
        } else {
          this.hooks.layerRestore(op.rec, op.index)
          for (const id of op.strokeIds) this.hooks.restoreStroke(id)
        }
        break
      case 'layer-merge':
        if (inverse) {
          // ré-ouvre le calque source, ses traits reviennent, les copies partent
          this.hooks.layerRestore(op.rec, op.index)
          for (const id of op.srcIds) this.hooks.restoreStroke(id)
          for (const id of op.newIds) this.hooks.removeStroke(id)
        } else {
          for (const id of op.newIds) this.hooks.restoreStroke(id)
          for (const id of op.srcIds) this.hooks.removeStroke(id)
          this.hooks.layerRemove(op.rec.id)
        }
        break
      case 'layer-clip':
        this.hooks.layerClip(op.layerId, inverse ? !op.to : op.to)
        break
      case 'layer-encrage':
        this.hooks.layerEncrage(inverse ? op.from : op.to)
        break
      case 'layer-clip-plancher':
        this.hooks.layerClipPlancher(op.layerId, inverse ? op.from : op.to)
        break
      case 'layer-visible':
        this.hooks.layerVisible(op.layerId, inverse ? !op.to : op.to)
        break
      case 'layer-fx-masque':
        this.hooks.layerFxMasque(op.layerId, inverse ? op.from : op.to)
        break
      case 'layer-fx':
        // Re-swap pur : jamais « retire le flou », toujours « remets CE
        // rayon-là ». Un flou retiré puis rétabli retrouve donc son rayon au
        // bit, y compris après dix pas d'annulation entre les deux.
        this.hooks.layerFx(op.layerId, op.passe, inverse ? op.from : op.to)
        break
      case 'layer-reorder':
        this.hooks.layerReorder(inverse ? op.before : op.after)
        break
      case 'layer-paste':
        if (inverse) {
          for (const id of op.newIds) this.hooks.removeStroke(id)
          this.hooks.layerRemove(op.rec.id)
          for (const id of op.cutIds) this.hooks.restoreStroke(id)
        } else {
          for (const id of op.cutIds) this.hooks.removeStroke(id)
          this.hooks.layerRestore(op.rec, op.index)
          for (const id of op.newIds) this.hooks.restoreStroke(id)
        }
        break
      case 'group-create':
        if (inverse) this.hooks.groupDissolve(op.gid)
        else this.hooks.groupAssign(op.gid, op.name, op.memberIds)
        break
      case 'group-dissolve':
        if (inverse) this.hooks.groupAssign(op.gid, op.name, op.memberIds)
        else this.hooks.groupDissolve(op.gid)
        break
      case 'layer-group':
        this.hooks.layerGroup(op.layerId, inverse ? op.from : op.to)
        break
      case 'batch':
        // l'inverse d'une séquence = les inverses en ordre INVERSE (LIFO)
        if (inverse) {
          for (let i = op.ops.length - 1; i >= 0; i--) this.apply(op.ops[i]!, true)
        } else {
          for (const o of op.ops) this.apply(o, false)
        }
        break
    }
  }
}

/**
 * LE NOM D'UN PAS D'ANNULATION (P6, étude UI 3 § 6) — ce que la pilule
 * « Annuler : … » / « Rétablir : … » affiche. Procreate confirme chaque tap à
 * deux doigts par une notification ; sans elle, un ⌘Z qui retire un trait
 * hors de la vue ne se distingue pas d'un ⌘Z qui n'a rien fait.
 *
 * Ici et non dans main.ts parce que la table SUIT le type : une op ajoutée à
 * `HistoryOp` sans libellé est une erreur de compilation (le `switch` est
 * exhaustif et chaque branche rend), jamais une pilule muette découverte en
 * peignant (leçon n°79 : une liste tenue à la main est un oubli en attente).
 *
 * `nomTrait` est la seule chose que l'historique ne sait pas : il ne porte que
 * des ids. L'appelant dit si l'id désigne une GOMME pixel ou de l'encre.
 *
 * Un `batch` prend le nom de son op PRINCIPALE, et elle n'est pas toujours au
 * même bout (correctif de la garde P6) :
 *  - le plus souvent c'est la PREMIÈRE — un trait et ses répliques de
 *    symétrie, une copie vers un calque et son groupe, un déplacement de calque
 *    et son changement de groupe, un bloc de texte et ses glyphes ;
 *  - MAIS une découpe en tête est un PRÉALABLE : la sélection partielle pousse
 *    la découpe à l'instant où elle mute le document, puis `mergeTop` y soude
 *    l'op du geste (`batch[split, op]`) — Suppr, déplacement, transformation,
 *    salve de flèches, copier/couper vers un calque. Ce que la main a fait est
 *    la DERNIÈRE op ; « Annuler : Découpe » après un Suppr serait un mensonge.
 *    Une découpe qui porte son `nom` n'est pas un préalable : c'est celle de la
 *    GOMME qui mord (« Effacement », seule ou avec ses avalés). Les ciseaux et
 *    le cutter, qui poussent la découpe SEULE, disent « Découpe ».
 *  - un CRÉNEAU d'ordre en tête est un préalable du même genre : le pot de
 *    peinture fait la place puis pose (`batch[creneau, add]`) — « Remplissage ».
 * Appelée au pas, jamais par frame.
 */
export function libellePas(op: HistoryOp, nomTrait: (id: number) => string): string {
  switch (op.type) {
    case 'add':
      return op.nom ?? nomTrait(op.id)
    case 'erase':
      return op.ids.length > 1 ? `Effacement de ${op.ids.length} traits` : 'Effacement'
    case 'move':
      return 'Déplacement'
    case 'transform':
      return 'Transformation'
    case 'split':
      return op.nom ?? 'Découpe'
    case 'join':
      return 'Recollage'
    case 'arrange':
    case 'creneau':
      return 'Ordre des traits'
    case 'group':
      return 'Groupe de traits'
    case 'recolor':
      return 'Couleur'
    case 'lock':
      return op.to ? 'Verrouillage' : 'Déverrouillage'
    case 'image-filtre':
      return 'Interpolation'
    case 'image-couleur':
      return 'Couleur de la photo'
    case 'image-ajust':
      return 'Ajustement de la photo'
    case 'peinture':
      return op.apres.genre === 'degrade' ? 'Dégradé' : 'Peinture unie'
    case 'layer-add':
      return 'Nouveau calque'
    case 'layer-delete':
      return 'Suppression du calque'
    case 'layer-move':
    case 'layer-reorder':
      return 'Ordre des calques'
    case 'layer-opacity':
      return 'Opacité du calque'
    case 'layer-blend':
      return 'Mode de fusion'
    case 'layer-duplicate':
      return 'Duplication du calque'
    case 'layer-merge':
      return 'Fusion des calques'
    case 'layer-visible':
      return 'Visibilité du calque'
    case 'layer-clip':
      return 'Masque d’écrêtage'
    case 'layer-encrage':
      return 'Calque de référence'
    case 'layer-clip-plancher':
      return 'Fusion des calques'
    case 'layer-paste':
      return op.cutIds.length > 0 ? 'Couper vers un calque' : 'Copier vers un calque'
    case 'group-create':
    case 'layer-group':
      return 'Groupe de calques'
    case 'group-dissolve':
      return 'Groupe dissous'
    case 'layer-fx':
      return 'Effet du calque'
    case 'layer-fx-masque':
      return 'Masque d’effets'
    case 'batch': {
      const n = op.ops.length
      if (n === 0) return 'Action'
      const tete = op.ops[0]!
      const prealable = n > 1 && ((tete.type === 'split' && tete.nom === undefined) || tete.type === 'creneau')
      return libellePas(prealable ? op.ops[n - 1]! : tete, nomTrait)
    }
  }
}
