/**
 * LES CONTOURS D'UN GLYPHE → DES ÎLOTS PLEINS (texte en lettres pleines,
 * décision de Reda du 15/11) — module PUR : ni DOM, ni Pixi, ni moteur. Lu par
 * `texte.ts` (la pose ET l'aperçu, une seule écriture de la règle, leçon n°66)
 * et par le banc, qui le transpile tel quel.
 *
 * Un glyphe est une liste de contours fermés ; un APLAT (`types.ts`) est UN
 * contour extérieur et SES trous. Il faut donc dire, pour chaque contour, s'il
 * est un extérieur ou un trou, et de quel extérieur. « i », « é », « : » ont
 * plusieurs extérieurs ; « B », « 8 », « @ » ont des trous, et « ® » un îlot
 * dans un trou.
 *
 * ──────────────────────────── LA RÈGLE, NOMMÉE ────────────────────────────
 *
 * **PAIR-IMPAIR SUR L'ARBRE D'INCLUSION, RÉUNION DES CONTOURS FRÈRES.**
 *
 *  1. INCLUSION : un contour A est DANS un contour B si chaque sommet de A est
 *     dans B (ou sur son bord, à `tolBord` près) et qu'au moins un l'est
 *     franchement. Son PARENT est le plus petit (en aire) des contours qui le
 *     contiennent ; sa PROFONDEUR, le nombre de ses ancêtres.
 *  2. PROFONDEUR PAIRE = extérieur d'un îlot ; IMPAIRE = trou de son parent
 *     (qui est alors de profondeur paire, donc un extérieur).
 *  3. Deux contours dont aucun ne contient l'autre (ils se recouvrent EN PARTIE,
 *     ou pas du tout) sont FRÈRES : chacun garde sa classe, leurs îlots se
 *     posent l'un sur l'autre — leur RÉUNION.
 *
 * C'est la règle « non nul » des fontes TrueType (celle de tout moteur de
 * rendu de glyphes) sur tout glyphe bien formé — extérieurs dans un sens,
 * contreformes dans l'autre, QUEL QUE SOIT le sens choisi par la fonte (les
 * conventions TrueType et PostScript sont opposées) — y compris les contours
 * qui se recouvrent (polices variables, composites) : leur recouvrement reste
 * plein, là où le pair-impair brut le percerait.
 *
 * ET L'ORIENTATION ? Elle est LUE (`contreSens`), pas décisive, et c'est voulu :
 * sur une fonte bien formée elle ne dirait rien que l'inclusion ne dise déjà ;
 * sur une fonte FAUSSE (une contreforme tournée comme son extérieur), le « non
 * nul » strict REMPLIRAIT le trou du « o ». L'inclusion le perce quand même, et
 * le compteur nomme le défaut de la fonte au lieu de le subir.
 *
 * LIMITE NOMMÉE : un contour qui ne recouvre qu'EN PARTIE un autre de sens
 * opposé (une contreforme qui déborde de sa lettre) est un frère, donc ajouté
 * et non soustrait. Aucune fonte embarquée n'en porte ; le soustraire exigerait
 * une opération booléenne de polygones, hors de ce module.
 *
 * UNITÉS : celles de l'appelant (unités de fonte, y vers le haut) — la règle
 * est invariante par similitude, et `tolBord` est dans la même unité.
 */

/** Un îlot : l'index de son contour EXTÉRIEUR et ceux de ses TROUS. */
export interface IlotGlyphe {
  ext: number
  trous: number[]
}

export interface Classement {
  ilots: IlotGlyphe[]
  /** Contreformes tournées dans le MÊME sens que leur extérieur — un défaut de
   * la fonte, réparé par l'inclusion (cf. en-tête). */
  contreSens: number
  /** Contours écartés : moins de trois sommets distincts, ou aire nulle. */
  ecartes: number
}

/**
 * Nombre de sommets UTILES d'un contour plat `x, y, x, y…` : le dernier point
 * qui RÉPÈTE le premier (la convention de `police.ts`) n'en est pas un.
 */
export function sommetsUtiles(c: ArrayLike<number>): number {
  let n = c.length >> 1
  if (n >= 2 && c[0] === c[(n - 1) * 2] && c[1] === c[(n - 1) * 2 + 1]) n--
  return n
}

/** Aire SIGNÉE (lacet), sur les `n` premiers sommets. */
function aireSignee(c: ArrayLike<number>, n: number): number {
  let a = 0
  for (let i = 0, j = n - 1; i < n; j = i++) {
    a += (c[j * 2]! - c[i * 2]!) * (c[j * 2 + 1]! + c[i * 2 + 1]!)
  }
  return a / 2
}

/** Pair-impair d'un point contre UN contour (bande semi-ouverte en y, le motif
 * de `aplat.ts`). */
function dansContour(x: number, y: number, c: ArrayLike<number>, n: number): boolean {
  let dedans = false
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = c[i * 2]!
    const yi = c[i * 2 + 1]!
    const xj = c[j * 2]!
    const yj = c[j * 2 + 1]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans
  }
  return dedans
}

/** Carré de la distance du point au bord du contour. */
function distance2Bord(x: number, y: number, c: ArrayLike<number>, n: number): number {
  let best = Infinity
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = c[j * 2]!
    const ay = c[j * 2 + 1]!
    const vx = c[i * 2]! - ax
    const vy = c[i * 2 + 1]! - ay
    const l2 = vx * vx + vy * vy
    let t = l2 > 0 ? ((x - ax) * vx + (y - ay) * vy) / l2 : 0
    if (t < 0) t = 0
    else if (t > 1) t = 1
    const dx = x - (ax + vx * t)
    const dy = y - (ay + vy * t)
    const d2 = dx * dx + dy * dy
    if (d2 < best) best = d2
  }
  return best
}

/**
 * Classe les contours d'un glyphe en îlots (la règle de l'en-tête). `tolBord` :
 * distance sous laquelle un sommet est jugé SUR le bord d'un autre contour (une
 * contreforme qui touche sa lettre en un point reste un trou) — l'appelant y
 * met sa tolérance d'aplatissement, dans l'unité des contours.
 *
 * Coût : les paires dont les boîtes s'emboîtent seules sont testées, sommet par
 * sommet avec sortie au premier dehors — quelques contours par glyphe.
 */
export function classerContours(contours: readonly ArrayLike<number>[], tolBord: number): Classement {
  const m = contours.length
  const n = new Int32Array(m)
  const aire = new Float64Array(m)
  const bb = new Float64Array(m * 4)
  let ecartes = 0
  for (let k = 0; k < m; k++) {
    const c = contours[k]!
    const nk = sommetsUtiles(c)
    const a = nk >= 3 ? aireSignee(c, nk) : 0
    if (nk < 3 || !(Math.abs(a) > 0)) {
      n[k] = 0
      ecartes++
      continue
    }
    n[k] = nk
    aire[k] = a
    let x0 = c[0]!
    let y0 = c[1]!
    let x1 = x0
    let y1 = y0
    for (let i = 1; i < nk; i++) {
      const x = c[i * 2]!
      const y = c[i * 2 + 1]!
      if (x < x0) x0 = x
      else if (x > x1) x1 = x
      if (y < y0) y0 = y
      else if (y > y1) y1 = y
    }
    bb[k * 4] = x0
    bb[k * 4 + 1] = y0
    bb[k * 4 + 2] = x1
    bb[k * 4 + 3] = y1
  }
  const t2 = tolBord * tolBord
  /** A (k) est-il DANS B (p) ? */
  const contient = (p: number, k: number): boolean => {
    if (Math.abs(aire[p]!) <= Math.abs(aire[k]!)) return false
    if (
      bb[k * 4]! < bb[p * 4]! - tolBord || bb[k * 4 + 1]! < bb[p * 4 + 1]! - tolBord ||
      bb[k * 4 + 2]! > bb[p * 4 + 2]! + tolBord || bb[k * 4 + 3]! > bb[p * 4 + 3]! + tolBord
    ) return false
    const a = contours[k]!
    const b = contours[p]!
    const nb = n[p]!
    let franc = false
    for (let i = 0; i < n[k]!; i++) {
      const x = a[i * 2]!
      const y = a[i * 2 + 1]!
      if (distance2Bord(x, y, b, nb) <= t2) continue
      if (!dansContour(x, y, b, nb)) return false
      franc = true
    }
    return franc
  }
  // PARENT = le plus petit contenant. Les contours sont parcourus par aire
  // DÉCROISSANTE : le parent d'un contour est toujours classé avant lui. Les
  // candidats (plus grands que lui) sont essayés du PLUS PETIT au plus grand, et
  // le premier qui le contient EST le plus petit contenant — on s'arrête là.
  // Sans cet arrêt, N contours emboîtés (une fonte importée hostile : 2 000
  // anneaux concentriques) coûtaient N²/2 tests sommet par sommet et figeaient
  // le premier tracé de l'aperçu ; avec lui, un test complet par contour.
  // Un candidat refusé (il ne le contient pas, bord compris) ne coupe rien : on
  // passe au suivant.
  const ordre = Array.from({ length: m }, (_, k) => k).filter((k) => n[k]! > 0)
  ordre.sort((a, b) => Math.abs(aire[b]!) - Math.abs(aire[a]!))
  const parent = new Int32Array(m).fill(-1)
  const prof = new Int32Array(m)
  for (let r = 0; r < ordre.length; r++) {
    const k = ordre[r]!
    let best = -1
    for (let q = r - 1; q >= 0; q--) {
      const p = ordre[q]!
      if (contient(p, k)) {
        best = p
        break
      }
    }
    parent[k] = best
    prof[k] = best < 0 ? 0 : prof[best]! + 1
  }
  // Îlots et trous dans l'ordre des CONTOURS de la fonte, pas des aires : une
  // sortie qui ne dépend que de l'entrée, au rang près.
  const ilots: IlotGlyphe[] = []
  const ilotDe = new Int32Array(m).fill(-1)
  let contreSens = 0
  for (let k = 0; k < m; k++) {
    if (n[k]! > 0 && (prof[k]! & 1) === 0) {
      ilotDe[k] = ilots.length
      ilots.push({ ext: k, trous: [] })
    }
  }
  for (let k = 0; k < m; k++) {
    if (n[k]! > 0 && (prof[k]! & 1) === 1) {
      const p = parent[k]!
      ilots[ilotDe[p]!]!.trous.push(k)
      if (Math.sign(aire[k]!) === Math.sign(aire[p]!)) contreSens++
    }
  }
  return { ilots, contreSens, ecartes }
}
