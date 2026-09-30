/**
 * LA GARDE DU TRACÉ (A52, puis A53) — ce qu'un Graphics d'outil a le droit de
 * recevoir. UNE écriture pour tous ses clients : la frontière et le chemin du
 * lasso (`main.ts`), le cadre et les poignées de la sélection (`main.ts`), la
 * boîte de texte (`texte.ts`), l'ardoise du masque d'effet (`fx.ts`). Recopiée
 * par client, elle se corrigerait une fois sur quatre (leçon n°179).
 *
 * LA CLASSE, mesurée deux fois : un tracé d'outil dont la géométrie CROÎT AVEC
 * LE ZOOM. La frontière du lasso posait un tiret tous les 10 px de sa longueur à
 * l'écran — ×10⁵ de zoom : 13 millions d'instructions, 4,7 Go de tas, la page
 * tombe (A52). L'ardoise du masque trace des disques de rayon `r × zoom`, et
 * Pixi pose ~2,3·√(2r) sommets par disque — ×10⁶ : +368 Mo et 1,5 s par frame
 * de zoom, et au-delà de 10³⁰⁸ (zoom infini) la boucle de Pixi ne s'arrête plus
 * (A53). Les deux ne sont PAS des défauts de précision : la racine suffit à les
 * déclencher.
 *
 * Deux bornes en px ÉCRAN, les deux membres de chaque comparaison étant des
 * coordonnées du `stage` (non transformé) — ou de la cible d'un rendu à la
 * taille de la vue, pour l'ardoise :
 *  - `TRACE_MARGE_PX` — ce qui se RÉPÈTE le long d'une longueur (tirets, arcs,
 *    côtés d'un polygone rogné) ne se pose que dans la fenêtre élargie de cette
 *    marge (plus que le demi-halo du Feather, `SEL_FEATHER_MAX`, et que l'anneau
 *    d'un nœud) : leur nombre est borné par ce qui se VOIT, quel que soit le
 *    zoom ;
 *  - `TRACE_BORNE_PX` — au-delà, ou non fini, un sommet n'est JAMAIS passé tel
 *    quel au Graphics : sa polyligne est rognée à la fenêtre élargie. En deçà,
 *    le tracé d'avant, à l'identique (une polyligne de n sommets reste n
 *    sommets, et un f32 tient encore le pixel à 10⁶).
 */

import type { Graphics } from 'pixi.js'

export const TRACE_MARGE_PX = 64
export const TRACE_BORNE_PX = 1e6

/** Le sommet peut-il être passé tel quel au Graphics ? Une comparaison `<=` est
 * fausse sur NaN, et ±Infinity la rate aussi : non fini ⇒ non traçable. */
export function pointTracable(x: number, y: number): boolean {
  return Math.abs(x) <= TRACE_BORNE_PX && Math.abs(y) <= TRACE_BORNE_PX
}

/** Les `n` sommets de `p` passent-ils tous la garde ? */
export function tousTracables(p: ArrayLike<number>, n: number): boolean {
  for (let i = 0; i < n; i++) if (!pointTracable(p[i * 2]!, p[i * 2 + 1]!)) return false
  return true
}

/** Ramène `v` dans `[a, b]`. */
function borner(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v
}

/**
 * Résultat de `rognerSegment` — un objet de module et non un tableau rendu : la
 * frontière le lit par segment et par reconstruction. `u0/u1` = paramètres le
 * long du segment ; les extrémités valent EXACTEMENT celles d'entrée quand rien
 * n'est rogné (0 et 1), c'est ce qui rend le tracé d'avant au bit. Écrit par
 * `rognerSegment` et lu dans la foulée, sans appel entre deux.
 */
export const rog = { u0: 0, u1: 1, x0: 0, y0: 0, x1: 0, y1: 0 }

/**
 * Rogne le segment écran A→B à la fenêtre `[0, w] × [0, h]` élargie de
 * `TRACE_MARGE_PX` (Liang-Barsky). Faux s'il est entièrement dehors ou non
 * fini. Un point rogné est ramené DANS le cadre : calculé depuis une extrémité à
 * 10²⁰ px, il hérite de son arrondi (~10⁴ px), et la garde doit tenir quand même.
 */
export function rognerSegment(ax: number, ay: number, bx: number, by: number, w: number, h: number): boolean {
  const dx = bx - ax
  const dy = by - ay
  if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(dx) || !Number.isFinite(dy)) return false
  const x0 = -TRACE_MARGE_PX
  const y0 = -TRACE_MARGE_PX
  const x1 = w + TRACE_MARGE_PX
  const y1 = h + TRACE_MARGE_PX
  let u0 = 0
  let u1 = 1
  // Les quatre bords : p = composante sortante, q = distance au bord.
  for (let k = 0; k < 4; k++) {
    const p = k === 0 ? -dx : k === 1 ? dx : k === 2 ? -dy : dy
    const q = k === 0 ? ax - x0 : k === 1 ? x1 - ax : k === 2 ? ay - y0 : y1 - ay
    if (p === 0) {
      if (q < 0) return false
      continue
    }
    const r = q / p
    if (p < 0) {
      if (r > u0) u0 = r
    } else if (r < u1) u1 = r
  }
  if (!(u0 <= u1)) return false
  rog.u0 = u0
  rog.u1 = u1
  rog.x0 = u0 > 0 ? borner(ax + u0 * dx, x0, x1) : ax
  rog.y0 = u0 > 0 ? borner(ay + u0 * dy, y0, y1) : ay
  rog.x1 = u1 < 1 ? borner(ax + u1 * dx, x0, x1) : bx
  rog.y1 = u1 < 1 ? borner(ay + u1 * dy, y0, y1) : by
  return true
}

/** Une polyligne écran ROGNÉE dans `g` : chaque segment visible, la plume levée
 * là où un segment sort du cadre. Le repli de la garde, jamais le chemin
 * courant (un tracé dont tous les sommets sont `pointTracable` garde ses appels
 * d'avant). L'appelant pose le `stroke` — seulement si elle rend vrai (quelque
 * chose de visible a été tracé). */
export function tracerPolyligneRognee(
  g: Graphics, p: ArrayLike<number>, n: number, fermee: boolean, w: number, h: number,
): boolean {
  let plume = false
  let trace = false
  const fin = fermee ? n : n - 1
  for (let i = 0; i < fin; i++) {
    const j = (i + 1) % n
    if (!rognerSegment(p[i * 2]!, p[i * 2 + 1]!, p[j * 2]!, p[j * 2 + 1]!, w, h)) {
      plume = false
      continue
    }
    if (!plume || rog.u0 > 0) g.moveTo(rog.x0, rog.y0)
    g.lineTo(rog.x1, rog.y1)
    plume = rog.u1 === 1
    trace = true
  }
  return trace
}

/**
 * UN SEGMENT D'OUTIL SOUS LA GARDE : tracé tel quel si ses deux bouts passent
 * `pointTracable` — l'appel d'avant, au bit —, rogné à la fenêtre sinon, et
 * rien s'il n'en reste rien. Vrai s'il a posé un chemin : l'appelant pose alors
 * son `stroke`, jamais sur un chemin vide.
 */
export function segmentGarde(
  g: Graphics, ax: number, ay: number, bx: number, by: number, w: number, h: number,
): boolean {
  if (pointTracable(ax, ay) && pointTracable(bx, by)) {
    g.moveTo(ax, ay).lineTo(bx, by)
    return true
  }
  if (!rognerSegment(ax, ay, bx, by, w, h)) return false
  g.moveTo(rog.x0, rog.y0).lineTo(rog.x1, rog.y1)
  return true
}

/** Tampons de `rognerPolygone` (au plus 4 + n sommets pour un polygone convexe
 * de n sommets rogné par 4 demi-plans). */
const polyA: number[] = []
const polyB: number[] = []

/**
 * Un polygone CONVEXE écran rogné au même cadre (Sutherland-Hodgman, quatre
 * demi-plans). Rend les sommets du résultat dans `out` (vidé d'abord) et leur
 * nombre — 0 s'il ne reste rien, ou si un sommet n'est pas fini. Chaque sommet
 * rendu est ramené dans le cadre, pour la même raison que `rognerSegment`.
 */
export function rognerPolygone(p: ArrayLike<number>, n: number, w: number, h: number, out: number[]): number {
  out.length = 0
  let src = polyA
  let dst = polyB
  src.length = 0
  for (let i = 0; i < n * 2; i++) {
    const v = p[i]!
    if (!Number.isFinite(v)) return 0
    src.push(v)
  }
  const x0 = -TRACE_MARGE_PX
  const y0 = -TRACE_MARGE_PX
  const x1 = w + TRACE_MARGE_PX
  const y1 = h + TRACE_MARGE_PX
  for (let k = 0; k < 4; k++) {
    dst.length = 0
    const m = src.length / 2
    for (let i = 0; i < m; i++) {
      const ax = src[i * 2]!
      const ay = src[i * 2 + 1]!
      const bx = src[((i + 1) % m) * 2]!
      const by = src[((i + 1) % m) * 2 + 1]!
      // Distance signée au bord k, positive DEDANS.
      const da = k === 0 ? ax - x0 : k === 1 ? ay - y0 : k === 2 ? x1 - ax : y1 - ay
      const db = k === 0 ? bx - x0 : k === 1 ? by - y0 : k === 2 ? x1 - bx : y1 - by
      if (da >= 0) dst.push(ax, ay)
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db)
        dst.push(ax + t * (bx - ax), ay + t * (by - ay))
      }
    }
    if (dst.length < 6) return 0
    const tmp = src
    src = dst
    dst = tmp
  }
  for (let i = 0; i < src.length; i += 2) {
    // Deux sommets finis à ±10³⁰⁸ ont une différence infinie : l'intersection
    // sort NaN. Rien plutôt qu'un sommet non fini au Graphics.
    if (!Number.isFinite(src[i]!) || !Number.isFinite(src[i + 1]!)) {
      out.length = 0
      return 0
    }
    out.push(borner(src[i]!, x0, x1), borner(src[i + 1]!, y0, y1))
  }
  return out.length / 2
}
