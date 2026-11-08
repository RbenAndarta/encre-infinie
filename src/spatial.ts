/**
 * Index spatial : quadtree « loose » sur les bboxes monde (f64), racine
 * auto-extensible en puissances de deux. Route toutes les échelles (un trait
 * dessiné à ×10^9 comme une montagne dessinée à ×1) en O(log).
 *
 * L'origine flottante est gérée par un offset O(1) (`shift`) : les nœuds ne
 * bougent jamais, les requêtes convertissent monde → repère du tree.
 */

import type { ViewQuad } from './camera'

export type { ViewQuad }

/**
 * SÉPARATION D'AXES entre une bbox MONDE (axe-alignée) et le viewport PENCHÉ.
 *
 * Les deux axes du monde sont déjà tranchés par le test de bbox contre l'AABB
 * du quad ; il ne reste que les deux axes du viewport, d'où deux lignes. Rendre
 * `false` veut dire SÉPARÉ, donc invisible — et la séparation d'axes ne se
 * trompe jamais dans ce sens-là (elle peut accepter un cas limite, jamais
 * rejeter un cas visible), ce qui est le sens sûr pour un culling.
 */
function quadTouche(q: ViewQuad, x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = (x0 + x1) / 2 - q.cx
  const dy = (y0 + y1) / 2 - q.cy
  const hx = (x1 - x0) / 2
  const hy = (y1 - y0) / 2
  if (Math.abs(dx * q.ux + dy * q.uy) > q.hu + Math.abs(hx * q.ux) + Math.abs(hy * q.uy)) return false
  if (Math.abs(dx * q.vx + dy * q.vy) > q.hv + Math.abs(hx * q.vx) + Math.abs(hy * q.vy)) return false
  return true
}

export interface SpatialItem {
  wx0: number
  wy0: number
  wx1: number
  wy1: number
  /** max(largeur, hauteur) monde — précalculé pour le filtre de taille. */
  wSize: number
}

interface Node {
  cx: number
  cy: number
  half: number
  items: number[]
  c0: Node | null
  c1: Node | null
  c2: Node | null
  c3: Node | null
}

const MAX_DEPTH = 60

function makeNode(cx: number, cy: number, half: number): Node {
  return { cx, cy, half, items: [], c0: null, c1: null, c2: null, c3: null }
}

/** État d'une requête résumable (voir queryStart/queryStep). */
export interface SpatialCursor {
  stack: Node[]
  tx0: number
  ty0: number
  tx1: number
  ty1: number
  wx0: number
  wy0: number
  wx1: number
  wy1: number
  minSize: number
}

export class SpatialIndex<T extends SpatialItem> {
  private root = makeNode(0, 0, 4096)
  private nodeOf = new Map<number, Node>()
  /** repère du tree = monde + (ox, oy) */
  private ox = 0
  private oy = 0

  constructor(private store: T[]) {}

  /** Origine flottante : le monde vient d'être décalé de (-dx, -dy). */
  shift(dx: number, dy: number): void {
    this.ox += dx
    this.oy += dy
  }

  /**
   * REMISE À NEUF (vague 7, T3 — import qui REMPLACE le document). L'arbre part
   * en entier, et le décalage d'origine flottante avec lui : l'index accompagne
   * `strokes[]`, qui vient d'être vidé, et un `ox/oy` survivant ferait ranger
   * les traits du fichier importé dans le repère de l'ancien document.
   *
   * Il n'existe pas de `remove` en masse : dépiler 100 000 traits un par un
   * coûterait autant qu'un rechargement pour un résultat strictement identique
   * à ces trois lignes.
   */
  clear(): void {
    this.root = makeNode(0, 0, 4096)
    this.nodeOf.clear()
    this.ox = 0
    this.oy = 0
  }

  insert(id: number): void {
    const it = this.store[id]!
    const x0 = it.wx0 + this.ox
    const y0 = it.wy0 + this.oy
    const x1 = it.wx1 + this.ox
    const y1 = it.wy1 + this.oy

    // Étend la racine vers l'item tant qu'il déborde.
    while (
      x0 < this.root.cx - this.root.half ||
      x1 > this.root.cx + this.root.half ||
      y0 < this.root.cy - this.root.half ||
      y1 > this.root.cy + this.root.half
    ) {
      const r = this.root
      const dx = x0 + x1 > 2 * r.cx ? 1 : -1
      const dy = y0 + y1 > 2 * r.cy ? 1 : -1
      const parent = makeNode(r.cx + dx * r.half, r.cy + dy * r.half, r.half * 2)
      if (r.cx < parent.cx) {
        if (r.cy < parent.cy) parent.c0 = r
        else parent.c2 = r
      } else {
        if (r.cy < parent.cy) parent.c1 = r
        else parent.c3 = r
      }
      this.root = parent
    }

    // Descente : tant que l'item est nettement plus petit que le nœud.
    const w = it.wSize
    const icx = (x0 + x1) / 2
    const icy = (y0 + y1) / 2
    let node = this.root
    let depth = 0
    while (depth < MAX_DEPTH && w < node.half / 2 && node.half > 1e-12) {
      const east = icx >= node.cx
      const south = icy >= node.cy
      const h = node.half / 2
      const ccx = node.cx + (east ? h : -h)
      const ccy = node.cy + (south ? h : -h)
      if (east) {
        if (south) node = node.c3 ?? (node.c3 = makeNode(ccx, ccy, h))
        else node = node.c1 ?? (node.c1 = makeNode(ccx, ccy, h))
      } else {
        if (south) node = node.c2 ?? (node.c2 = makeNode(ccx, ccy, h))
        else node = node.c0 ?? (node.c0 = makeNode(ccx, ccy, h))
      }
      depth++
    }
    node.items.push(id)
    this.nodeOf.set(id, node)
  }

  remove(id: number): void {
    const node = this.nodeOf.get(id)
    if (!node) return
    const i = node.items.indexOf(id)
    if (i >= 0) node.items.splice(i, 1)
    this.nodeOf.delete(id)
  }

  /**
   * Appelle cb pour chaque item dont la bbox monde intersecte le rect monde
   * et dont la taille monde est ≥ minWorldSize. Les sous-arbres dont tous les
   * items sont forcément plus petits que minWorldSize sont élagués — c'est ce
   * qui rend la vue d'ensemble d'un canvas dense interrogeable par frame.
   *
   * `quad` (T23) affine le rectangle en viewport PENCHÉ. Il est optionnel et
   * vaut `null` sur canevas droit : le parcours est alors celui d'avant la
   * tranche, à un `!== null` par nœud près.
   */
  query(
    wx0: number,
    wy0: number,
    wx1: number,
    wy1: number,
    minWorldSize: number,
    cb: (id: number) => void,
    quad: ViewQuad | null = null,
  ): void {
    this.queryNode(this.root, wx0 + this.ox, wy0 + this.oy, wx1 + this.ox, wy1 + this.oy, wx0, wy0, wx1, wy1, minWorldSize, cb, quad)
  }

  /**
   * A97 — UNE BOÎTE qui CONTIENT tout ce que l'index a reçu (sa racine « loose »,
   * qui ne fait que grandir : un majorant, jamais un minorant), en unités MONDE
   * de l'index, écrite dans `sortie` `[x0, y0, x1, y1]`. **false** si l'index est
   * vide. O(1).
   */
  bornes(sortie: number[]): boolean {
    if (this.nodeOf.size === 0) return false
    const r = this.root
    sortie[0] = r.cx - r.half - this.ox
    sortie[1] = r.cy - r.half - this.oy
    sortie[2] = r.cx + r.half - this.ox
    sortie[3] = r.cy + r.half - this.oy
    return true
  }

  /**
   * Requête RÉSUMABLE : parcours par pile explicite, tranché par budget
   * d'items visités — une collecte d'un million de traits (cuisson de tuile
   * dense) s'étale sur plusieurs frames au lieu d'une pointe de ~100 ms.
   */
  queryStart(wx0: number, wy0: number, wx1: number, wy1: number, minWorldSize: number): SpatialCursor {
    return {
      stack: [this.root],
      tx0: wx0 + this.ox,
      ty0: wy0 + this.oy,
      tx1: wx1 + this.ox,
      ty1: wy1 + this.oy,
      wx0,
      wy0,
      wx1,
      wy1,
      minSize: minWorldSize,
    }
  }

  /** Avance le curseur d'au plus `budget` items visités. Retourne true quand
   * le parcours est terminé. */
  queryStep(cur: SpatialCursor, budget: number, cb: (id: number) => void): boolean {
    let visited = 0
    while (cur.stack.length > 0 && visited < budget) {
      const n = cur.stack.pop()!
      const m = n.half * 1.5
      if (cur.tx0 > n.cx + m || cur.tx1 < n.cx - m || cur.ty0 > n.cy + m || cur.ty1 < n.cy - m) continue
      const items = n.items
      for (let i = 0; i < items.length; i++) {
        const id = items[i]!
        const it = this.store[id]!
        if (it.wSize < cur.minSize) continue
        if (it.wx0 <= cur.wx1 && it.wx1 >= cur.wx0 && it.wy0 <= cur.wy1 && it.wy1 >= cur.wy0) cb(id)
      }
      visited += items.length + 1
      if (n.half / 2 < cur.minSize) continue
      if (n.c0) cur.stack.push(n.c0)
      if (n.c1) cur.stack.push(n.c1)
      if (n.c2) cur.stack.push(n.c2)
      if (n.c3) cur.stack.push(n.c3)
    }
    return cur.stack.length === 0
  }

  /**
   * Compte les items intersectant le rect (taille ≥ minWorldSize), avec
   * arrêt anticipé dès que `limit` est atteint — sert à décider si la vue
   * est « dense » (mode tuiles) sans énumérer tout le canvas.
   */
  count(wx0: number, wy0: number, wx1: number, wy1: number, minWorldSize: number, limit: number, quad: ViewQuad | null = null): number {
    return this.countNode(this.root, wx0 + this.ox, wy0 + this.oy, wx1 + this.ox, wy1 + this.oy, wx0, wy0, wx1, wy1, minWorldSize, limit, 0, quad)
  }

  private countNode(
    n: Node,
    tx0: number,
    ty0: number,
    tx1: number,
    ty1: number,
    wx0: number,
    wy0: number,
    wx1: number,
    wy1: number,
    minSize: number,
    limit: number,
    acc: number,
    quad: ViewQuad | null,
  ): number {
    if (acc >= limit) return acc
    const m = n.half * 1.5
    if (tx0 > n.cx + m || tx1 < n.cx - m || ty0 > n.cy + m || ty1 < n.cy - m) return acc
    // Élagage par le QUAD au niveau du NŒUD : c'est là qu'il rapporte, puisque
    // ce qu'il retire est précisément les sous-arbres des COINS de l'AABB. La
    // boîte « loose » du nœud (half × 1,5) borne tous ses items, donc la
    // rejeter est sûr. Repère du tree = monde + (ox, oy), d'où le retrait.
    if (quad !== null && !quadTouche(quad, n.cx - m - this.ox, n.cy - m - this.oy, n.cx + m - this.ox, n.cy + m - this.oy)) return acc
    const items = n.items
    for (let i = 0; i < items.length && acc < limit; i++) {
      const it = this.store[items[i]!]!
      if (it.wSize < minSize) continue
      if (it.wx0 <= wx1 && it.wx1 >= wx0 && it.wy0 <= wy1 && it.wy1 >= wy0) {
        if (quad !== null && !quadTouche(quad, it.wx0, it.wy0, it.wx1, it.wy1)) continue
        acc++
      }
    }
    if (n.half / 2 < minSize) return acc
    if (n.c0) acc = this.countNode(n.c0, tx0, ty0, tx1, ty1, wx0, wy0, wx1, wy1, minSize, limit, acc, quad)
    if (n.c1) acc = this.countNode(n.c1, tx0, ty0, tx1, ty1, wx0, wy0, wx1, wy1, minSize, limit, acc, quad)
    if (n.c2) acc = this.countNode(n.c2, tx0, ty0, tx1, ty1, wx0, wy0, wx1, wy1, minSize, limit, acc, quad)
    if (n.c3) acc = this.countNode(n.c3, tx0, ty0, tx1, ty1, wx0, wy0, wx1, wy1, minSize, limit, acc, quad)
    return acc
  }

  private queryNode(
    n: Node,
    tx0: number,
    ty0: number,
    tx1: number,
    ty1: number,
    wx0: number,
    wy0: number,
    wx1: number,
    wy1: number,
    minSize: number,
    cb: (id: number) => void,
    quad: ViewQuad | null,
  ): void {
    const m = n.half * 1.5 // marge « loose »
    if (tx0 > n.cx + m || tx1 < n.cx - m || ty0 > n.cy + m || ty1 < n.cy - m) return
    if (quad !== null && !quadTouche(quad, n.cx - m - this.ox, n.cy - m - this.oy, n.cx + m - this.ox, n.cy + m - this.oy)) return
    const items = n.items
    for (let i = 0; i < items.length; i++) {
      const id = items[i]!
      const it = this.store[id]!
      if (it.wSize < minSize) continue
      if (it.wx0 <= wx1 && it.wx1 >= wx0 && it.wy0 <= wy1 && it.wy1 >= wy0) {
        if (quad !== null && !quadTouche(quad, it.wx0, it.wy0, it.wx1, it.wy1)) continue
        cb(id)
      }
    }
    // Les items des enfants ont une taille < half/2 : élagage par minSize.
    if (n.half / 2 < minSize) return
    if (n.c0) this.queryNode(n.c0, tx0, ty0, tx1, ty1, wx0, wy0, wx1, wy1, minSize, cb, quad)
    if (n.c1) this.queryNode(n.c1, tx0, ty0, tx1, ty1, wx0, wy0, wx1, wy1, minSize, cb, quad)
    if (n.c2) this.queryNode(n.c2, tx0, ty0, tx1, ty1, wx0, wy0, wx1, wy1, minSize, cb, quad)
    if (n.c3) this.queryNode(n.c3, tx0, ty0, tx1, ty1, wx0, wy0, wx1, wy1, minSize, cb, quad)
  }
}
