/**
 * QuickShape façon Procreate : quand la pointe reste immobile en fin de
 * geste, le tracé approximatif est remplacé par la forme parfaite détectée
 * (ligne droite ou cercle/ellipse). Détection purement géométrique sur les
 * points bruts — hors chemin chaud (appelée une seule fois par maintien).
 */

function meanPressure(points: number[][]): number {
  let s = 0
  for (const p of points) s += p[2] ?? 0.5
  return s / points.length
}

export type ShapeResult =
  | { kind: 'line'; points: number[][]; x0: number; y0: number; press: number }
  | {
      kind: 'ellipse'
      points: number[][]
      ex: number
      ey: number
      rx: number
      ry: number
      a0: number
      dir: number
      press: number
    }
  /**
   * VAGUE 8, TRANCHE 6 — les quatre formes que le handbook liste et que nous
   * n'avions pas (l'écart de parité était mesuré à 2 formes sur 6).
   *
   * Elles partagent une SEULE détection : le tracé est simplifié en polyligne
   * (Douglas-Peucker), puis CLASSÉ par son nombre de sommets et sa fermeture.
   * Écrire quatre détecteurs séparés aurait été quatre seuils à tenir d'accord
   * pour une même question — « combien de coins, et est-ce que ça se referme ? ».
   *
   * `sommets` porte la forme ; `points` est son échantillonnage, comme pour la
   * ligne et l'ellipse. Rien de neuf ne descend dans le moteur : ce sont des
   * points de trait ordinaires (aucun genre de géométrie nouveau, contrairement
   * au texte plein de la 8.8).
   */
  | {
      kind: 'poly'
      /** `triangle` et `quad` sont des polygones FERMÉS ; `polyline` est ouverte.
       * Le mot dit ce que l'utilisateur voit, la mécanique est la même. */
      forme: 'polyline' | 'triangle' | 'quad'
      points: number[][]
      sommets: number[][]
      ferme: boolean
      press: number
    }
  | {
      kind: 'arc'
      points: number[][]
      /** Centre, rayon, angles de début et de fin (sens compris dans `a1`). */
      cx: number
      cy: number
      r: number
      a0: number
      a1: number
      press: number
    }

export function linePoints(x0: number, y0: number, x1: number, y1: number, press: number): number[][] {
  const out: number[][] = []
  for (let i = 0; i <= 16; i++) {
    out.push([x0 + ((x1 - x0) * i) / 16, y0 + ((y1 - y0) * i) / 16, press])
  }
  return out
}

export function ellipsePoints(
  ex: number,
  ey: number,
  rx: number,
  ry: number,
  a0: number,
  dir: number,
  press: number,
  rot = 0,
): number[][] {
  const cr = Math.cos(rot)
  const sr = Math.sin(rot)
  const out: number[][] = []
  for (let i = 0; i <= 64; i++) {
    const a = a0 + dir * (i / 64) * Math.PI * 2
    const px = Math.cos(a) * rx
    const py = Math.sin(a) * ry
    out.push([ex + px * cr - py * sr, ey + px * sr + py * cr, press])
  }
  return out
}

/**
 * SIMPLIFICATION DE DOUGLAS-PEUCKER, itérative (pile explicite) : un tracé de
 * plusieurs milliers de points ferait déborder une récursion, et ce code tourne
 * sur le tracé RÉEL de l'utilisateur, pas sur un cas d'école.
 *
 * Rend les indices des sommets retenus, premier et dernier inclus.
 */
function simplifier(points: number[][], tol: number): number[] {
  const n = points.length
  if (n <= 2) return n === 2 ? [0, 1] : [0]
  const garde = new Uint8Array(n)
  garde[0] = 1
  garde[n - 1] = 1
  const pile: number[][] = [[0, n - 1]]
  while (pile.length > 0) {
    const [i0, i1] = pile.pop()!
    const a = points[i0!]!
    const b = points[i1!]!
    const dx = b[0]! - a[0]!
    const dy = b[1]! - a[1]!
    const len2 = dx * dx + dy * dy
    let pire = 0
    let pireI = -1
    for (let i = i0! + 1; i < i1!; i++) {
      const p = points[i]!
      let d: number
      if (len2 === 0) {
        d = Math.hypot(p[0]! - a[0]!, p[1]! - a[1]!)
      } else {
        const t = Math.max(0, Math.min(1, ((p[0]! - a[0]!) * dx + (p[1]! - a[1]!) * dy) / len2))
        d = Math.hypot(p[0]! - (a[0]! + dx * t), p[1]! - (a[1]! + dy * t))
      }
      if (d > pire) {
        pire = d
        pireI = i
      }
    }
    if (pire > tol && pireI > 0) {
      garde[pireI] = 1
      pile.push([i0!, pireI], [pireI, i1!])
    }
  }
  const out: number[] = []
  for (let i = 0; i < n; i++) if (garde[i] === 1) out.push(i)
  return out
}

/** Échantillonne une suite de sommets en points de trait (16 par segment, la
 * densité de `linePoints`). */
function polyPoints(sommets: number[][], ferme: boolean, press: number): number[][] {
  const out: number[][] = []
  const n = sommets.length
  const fin = ferme ? n : n - 1
  for (let s = 0; s < fin; s++) {
    const a = sommets[s]!
    const b = sommets[(s + 1) % n]!
    for (let i = 0; i < 16; i++) {
      out.push([a[0]! + ((b[0]! - a[0]!) * i) / 16, a[1]! + ((b[1]! - a[1]!) * i) / 16, press])
    }
  }
  const dernier = ferme ? sommets[0]! : sommets[n - 1]!
  out.push([dernier[0]!, dernier[1]!, press])
  return out
}

/** Échantillonne un arc de cercle. */
export function arcPoints(
  cx: number,
  cy: number,
  r: number,
  a0: number,
  a1: number,
  press: number,
): number[][] {
  const out: number[][] = []
  for (let i = 0; i <= 48; i++) {
    const a = a0 + ((a1 - a0) * i) / 48
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, press])
  }
  return out
}

/** Cercle passant par trois points (centre et rayon), ou `null` s'ils sont
 * alignés — auquel cas ce n'était pas un arc mais une ligne, et la détection de
 * ligne est passée AVANT. */
function cercleTroisPoints(
  a: number[],
  b: number[],
  c: number[],
): { cx: number; cy: number; r: number } | null {
  const d = 2 * (a[0]! * (b[1]! - c[1]!) + b[0]! * (c[1]! - a[1]!) + c[0]! * (a[1]! - b[1]!))
  if (Math.abs(d) < 1e-6) return null
  const ua = a[0]! * a[0]! + a[1]! * a[1]!
  const ub = b[0]! * b[0]! + b[1]! * b[1]!
  const uc = c[0]! * c[0]! + c[1]! * c[1]!
  const cx = (ua * (b[1]! - c[1]!) + ub * (c[1]! - a[1]!) + uc * (a[1]! - b[1]!)) / d
  const cy = (ua * (c[0]! - b[0]!) + ub * (a[0]! - c[0]!) + uc * (b[0]! - a[0]!)) / d
  return { cx, cy, r: Math.hypot(a[0]! - cx, a[1]! - cy) }
}

export function quickShape(points: number[][]): ShapeResult | null {
  const n = points.length
  if (n < 8) return null
  const first = points[0]!
  const last = points[n - 1]!
  const press = meanPressure(points)

  // --- ligne droite ---
  const cx = last[0]! - first[0]!
  const cy = last[1]! - first[1]!
  const chord = Math.hypot(cx, cy)
  if (chord > 40) {
    let maxDev = 0
    for (const p of points) {
      const t = ((p[0]! - first[0]!) * cx + (p[1]! - first[1]!) * cy) / (chord * chord)
      const tt = Math.max(0, Math.min(1, t))
      const dx = p[0]! - (first[0]! + cx * tt)
      const dy = p[1]! - (first[1]! + cy * tt)
      const d = Math.hypot(dx, dy)
      if (d > maxDev) maxDev = d
    }
    if (maxDev < Math.max(10, chord * 0.055)) {
      return {
        kind: 'line',
        points: linePoints(first[0]!, first[1]!, last[0]!, last[1]!, press),
        x0: first[0]!,
        y0: first[1]!,
        press,
      }
    }
  }

  // --- cercle / ellipse (axes alignés) ---
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    if (p[0]! < minX) minX = p[0]!
    if (p[0]! > maxX) maxX = p[0]!
    if (p[1]! < minY) minY = p[1]!
    if (p[1]! > maxY) maxY = p[1]!
  }
  const ex = (minX + maxX) / 2
  const ey = (minY + maxY) / 2
  const rx = (maxX - minX) / 2
  const ry = (maxY - minY) / 2
  if (rx < 15 || ry < 15) return null

  /**
   * POLYGONE FERMÉ (8.6) — AVANT le test d'ellipse, et c'est un correctif autant
   * qu'un ajout.
   *
   * Mesuré : un rectangle tracé à la main PASSE le test d'ellipse (erreur
   * moyenne 0,17 pour un seuil de 0,18) et se cristallisait donc en ovale.
   * Défaut PRÉ-EXISTANT, invisible tant qu'il n'y avait pas de quadrilatère à
   * proposer. Le corriger en durcissant le seuil de l'ellipse aurait risqué de
   * refuser de vraies ellipses ; le corriger par l'ORDRE ne coûte rien à
   * personne, parce que les deux tests ne se disputent que les formes à 3 ou 4
   * coins NETS.
   *
   * Une ellipse tracée à la main, simplifiée à 4,5 % de sa diagonale, rend ~8
   * sommets (la flèche d'une corde d'angle θ vaut r·θ²/8, donc θ ≈ 49°) : elle ne
   * peut pas être prise pour un quadrilatère. Le banc le vérifie par son
   * empreinte, inchangée au bit.
   */
  const diagP = Math.hypot(maxX - minX, maxY - minY)
  const dBoucle = Math.hypot(last[0]! - first[0]!, last[1]! - first[1]!)
  // Tolérance PROPORTIONNELLE : un grand geste a le droit de trembler plus, et
  // un petit geste ne doit pas voir ses coins avalés. La simplification est la
  // seule dépense non triviale du classifieur : elle ne tourne qu'UNE fois par
  // appel, le polygone fermé qui échoue la laissant aux tests d'arc et de
  // polyligne (mêmes points, même tolérance).
  const tol = Math.max(6, diagP * 0.045)
  let idx: number[] | null = null
  if (diagP >= 40 && dBoucle < Math.max(18, diagP * 0.16)) {
    idx = simplifier(points, tol)
    // Le dernier sommet DOUBLE le premier (le geste s'est refermé) : on compte
    // les coins, pas les passages.
    if (idx.length >= 4 && idx.length <= 5) {
      const coinsP = idx.slice(0, -1).map((i) => [points[i]![0]!, points[i]![1]!, press])
      return {
        kind: 'poly',
        forme: coinsP.length === 3 ? 'triangle' : 'quad',
        points: polyPoints(coinsP, true, press),
        sommets: coinsP,
        ferme: true,
        press,
      }
    }
  }

  // erreur moyenne à l'ellipse + couverture angulaire
  let err = 0
  let angPrev = Math.atan2((first[1]! - ey) / ry, (first[0]! - ex) / rx)
  let coverage = 0
  for (const p of points) {
    const nx = (p[0]! - ex) / rx
    const ny = (p[1]! - ey) / ry
    err += Math.abs(Math.hypot(nx, ny) - 1)
    const a = Math.atan2(ny, nx)
    let da = a - angPrev
    while (da > Math.PI) da -= Math.PI * 2
    while (da < -Math.PI) da += Math.PI * 2
    coverage += da
    angPrev = a
  }
  err /= n
  if (err < 0.18 && Math.abs(coverage) > Math.PI * 1.5) {
    const a0 = Math.atan2((first[1]! - ey) / ry, (first[0]! - ex) / rx)
    const dir = Math.sign(coverage) || 1
    return {
      kind: 'ellipse',
      points: ellipsePoints(ex, ey, rx, ry, a0, dir, press),
      ex,
      ey,
      rx,
      ry,
      a0,
      dir,
      press,
    }
  }

  /**
   * ─────────────────── LES QUATRE FORMES DE LA 8.6 ───────────────────────────
   *
   * Elles arrivent APRÈS la ligne et l'ellipse, et jamais avant : tout ce que
   * ces deux-là attrapaient, elles l'attrapent encore, aux mêmes seuils et dans
   * le même ordre. La non-régression n'est donc pas une intention, c'est la
   * structure du fichier — et le banc le prouve au bit sur un tracé témoin.
   */
  // La simplification sert maintenant à l'ARC et à la POLYLIGNE — le cas fermé
  // est parti devant, et lui a laissé son résultat s'il l'a calculé.
  const diag = diagP
  if (idx === null) idx = simplifier(points, tol)
  const sommets = idx.map((i) => [points[i]![0]!, points[i]![1]!, press])
  const ferme = dBoucle < Math.max(18, diag * 0.16)

  // ARC : un morceau de cercle. L'ellipse a déjà pris tout ce qui se referme
  // (couverture > 1,5 π) ; il reste les portions. Cercle par trois points, puis
  // vérification sur TOUS les points — un cercle qui ne passe que par trois
  // points n'est pas un arc, c'est une coïncidence.
  if (!ferme && sommets.length >= 3) {
    const mid = points[Math.floor(n / 2)]!
    const c = cercleTroisPoints(first, mid, last)
    if (c !== null && c.r > 20 && c.r < 20000) {
      let err = 0
      for (const p of points) err += Math.abs(Math.hypot(p[0]! - c.cx, p[1]! - c.cy) - c.r)
      err /= n * c.r
      if (err < 0.06) {
        const a0 = Math.atan2(first[1]! - c.cy, first[0]! - c.cx)
        let a1 = Math.atan2(last[1]! - c.cy, last[0]! - c.cx)
        const aMid = Math.atan2(mid[1]! - c.cy, mid[0]! - c.cx)
        // Le sens et le tour se lisent sur le point du MILIEU : sans lui, un arc
        // de 300° et son complémentaire de 60° ont les mêmes extrémités.
        const norm = (a: number): number => ((a - a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)
        if (norm(aMid) > norm(a1)) a1 = a0 + norm(a1) - 2 * Math.PI
        else a1 = a0 + norm(a1)
        const balayage = Math.abs(a1 - a0)
        if (balayage > 0.35 * Math.PI && balayage < 1.6 * Math.PI) {
          return {
            kind: 'arc',
            points: arcPoints(c.cx, c.cy, c.r, a0, a1, press),
            cx: c.cx,
            cy: c.cy,
            r: c.r,
            a0,
            a1,
            press,
          }
        }
      }
    }
  }

  // POLYLIGNE : deux segments ou plus, ouverte. En dernier, parce que c'est la
  // forme la moins spécifique — tout tracé anguleux lui ressemble, et on ne veut
  // pas qu'elle vole un triangle ou un arc.
  if (!ferme && sommets.length >= 3 && sommets.length <= 8) {
    return {
      kind: 'poly',
      forme: 'polyline',
      points: polyPoints(sommets, false, press),
      sommets,
      ferme: false,
      press,
    }
  }
  return null
}
