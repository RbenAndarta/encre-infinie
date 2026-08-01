import type { BlendKind, LayerRec } from './layers'
import type { MasqueTrait } from './fx'
import type { BrushOptions } from './tessellate'

/** Géométrie complète d'un trait (tranche 3E). Les Float32Array sont
 * immuables/partagés dans ce moteur : une transformation crée des buffers
 * NEUFS et l'op référence les anciens — undo = re-swap, JAMAIS de matrice
 * inverse rejouée (dérive flottante à chaque cycle). */
export interface StrokeGeom {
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
}

/**
 * Undo/redo illimité (session). Les traits ne sont jamais vraiment détruits :
 * `deleted` bascule, l'index spatial et les tuiles sont mis à jour par les
 * callbacks fournis par main.ts. Vague 3 : les opérations de calque sont
 * historisées aussi — la LIFO garantit qu'un calque est toujours restauré
 * avant les traits qui en dépendent.
 */

export type HistoryOp =
  | { type: 'add'; id: number }
  | { type: 'erase'; ids: number[] }
  | { type: 'move'; ids: number[]; dx: number; dy: number }
  /** Transformation de sélection (3E) : échelle/rotation/flip. Undo/redo par
   * re-swap des géométries avant/après (bit-exact, cf. StrokeGeom). */
  | { type: 'transform'; ids: number[]; before: StrokeGeom[]; after: StrokeGeom[] }
  /** Découpe : 1 original → N morceaux. Aucun trait n'est détruit (seul
   * `deleted` bascule), donc annuler/rétablir est bit-exact. */
  | { type: 'split'; groups: { origId: number; pieceIds: number[] }[] }
  /** Recollage (vague 6, T11) : N morceaux → 1 trait. Le miroir exact de
   * `split`, et bit-exact pour la même raison — rien n'est détruit, seul
   * `deleted` bascule, donc l'undo re-swappe au lieu de rejouer une opération
   * inverse (doctrine de la 3E). */
  | { type: 'join'; srcIds: number[]; newId: number }
  /** Arrange (vague 6, T13) : réordonnancement de la sélection DANS son calque.
   * Une PERMUTATION des `order` déjà occupés — donc les deux listes portent les
   * mêmes valeurs, redistribuées. Undo = réappliquer `before`, jamais une
   * opération inverse recalculée (même doctrine que `transform`). */
  | { type: 'arrange'; ids: number[]; before: number[]; after: number[] }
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
  | { type: 'layer-add'; rec: LayerRec; index: number }
  | { type: 'layer-delete'; rec: LayerRec; index: number; strokeIds: number[] }
  | { type: 'layer-move'; from: number; to: number }
  | { type: 'layer-opacity'; layerId: number; from: number; to: number }
  | { type: 'layer-blend'; layerId: number; from: BlendKind; to: BlendKind }
  | { type: 'layer-duplicate'; rec: LayerRec; index: number; strokeIds: number[] }
  | { type: 'layer-merge'; rec: LayerRec; index: number; srcIds: number[]; newIds: number[] }
  // ——— tranche 3C ———
  | { type: 'layer-clip'; layerId: number; to: boolean }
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
  /** Réécrit l'`order` des traits (T13) et reconstruit ce qui l'avait cuit. */
  applyOrders(ids: number[], orders: number[]): void
  /** Réécrit l'appartenance de GROUPE des traits (T14). */
  applyGroups(ids: number[], groupIds: (number | undefined)[]): void
  /** Réécrit la COULEUR des traits (vague 9, T1) — couleurs packées `0xrrggbb`.
   * Le même chemin que l'engagement d'un ajustement : un seul écrivain de la
   * couleur d'un trait déjà cuit, donc une seule façon de la rendre juste dans
   * les chunks, les meshes, les tuiles et sur le disque. */
  applyColors(ids: Uint32Array, colors: Uint32Array): void
  /** Pose ou retire le verrou d'OBJET (T15). */
  applyLocks(ids: number[], to: boolean): void
  /** Vide la sélection : une découpe annulée/rétablie change l'identité des
   * traits, donc toute sélection qui les référençait devient un mensonge. */
  clearSelection(): void
  layerRestore(rec: LayerRec, index: number): void
  layerRemove(id: number): void
  layerMove(from: number, to: number): void
  layerOpacity(id: number, v: number): void
  layerBlend(id: number, b: BlendKind): void
  layerClip(id: number, v: boolean): void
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
    return this.done.length > 0
  }
  canRedo(): boolean {
    return this.undone.length > 0
  }

  push(op: HistoryOp): void {
    this.done.push(op)
    this.undone.length = 0
    this.onChange?.()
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
    if (this.undone.length === 0 && this.done[this.done.length - 1] === expected) {
      this.done[this.done.length - 1] = { type: 'batch', ops: [expected, op] }
      return
    }
    this.push(op)
  }

  undo(): void {
    const op = this.done.pop()
    if (!op) return
    this.apply(op, true)
    this.undone.push(op)
    this.onChange?.()
  }

  redo(): void {
    const op = this.undone.pop()
    if (!op) return
    this.apply(op, false)
    this.done.push(op)
    this.onChange?.()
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
      case 'arrange':
        // La sélection SURVIT, contrairement à `split`/`join` : Arrange ne
        // change l'identité d'aucun trait, seulement sa place dans la pile —
        // et annuler pendant qu'on empile est un geste normal (⌘] ⌘] ⌘Z).
        this.hooks.applyOrders(op.ids, inverse ? op.before : op.after)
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
