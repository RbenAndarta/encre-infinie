/**
 * LA GÉOMÉTRIE D'UN APLAT (pot de peinture, tranche T2) — module PUR : ni DOM,
 * ni Pixi, ni moteur. Lu par `main.ts` (pioche, gomme au passage, lasso,
 * transformation), par `encre.ts` (relecture d'un fichier) et par la relecture
 * du disque : une seule écriture de chaque règle, jamais une par lecteur
 * (leçon n°66).
 *
 * LE FORMAT, celui que le noyau de T1 produit déjà (`remplissage/contour.ts`,
 * `Anneaux`) : les sommets (x, y) de tous les anneaux bout à bout, et les
 * DÉBUTS de chaque anneau en SOMMETS, `nAnneaux + 1` entrées — la dernière est
 * le nombre total de sommets. L'anneau 0 est le contour extérieur, les suivants
 * sont ses trous ; la règle de remplissage est PAIR-IMPAIR (celle que l'export
 * écrira, `evenodd` / `f*`, spec § 3.3), donc un trou n'a pas à être orienté.
 *
 * UNITÉS (leçon n°50) : tout ici est en px de DESSIN, relatifs à l'origine de
 * l'aplat — le repère même des points d'un trait. Les appelants convertissent
 * depuis le monde par `(w − origin) × drawZoom`, comme `strokeHitAt`.
 */

/**
 * Cette géométrie est-elle LISIBLE ? Rend la raison du refus, ou `null`.
 *
 * Tenue à la relecture (disque, fichier) et à la pose : un anneau de deux
 * sommets, un début qui recule ou une coordonnée non finie feraient un
 * polygone que personne ne sait remplir, et un `NaN` traverserait jusqu'au
 * rendu de T3, où il ne se voit qu'à l'écran vide.
 */
export function raisonAnneauxInvalides(anneaux: Float32Array, debuts: Uint32Array): string | null {
  if (anneaux.length % 2 !== 0) return `nombre impair de coordonnées (${anneaux.length})`
  const sommets = anneaux.length / 2
  if (debuts.length < 2) return 'aucun anneau'
  if (debuts[0] !== 0) return `le premier anneau ne commence pas au sommet 0 (${debuts[0]})`
  for (let k = 0; k + 1 < debuts.length; k++) {
    if (debuts[k + 1]! - debuts[k]! < 3) return `l’anneau ${k} a moins de trois sommets`
  }
  if (debuts[debuts.length - 1] !== sommets) {
    return `les anneaux annoncent ${debuts[debuts.length - 1]} sommets, la géométrie en porte ${sommets}`
  }
  for (let i = 0; i < anneaux.length; i++) {
    if (!Number.isFinite(anneaux[i]!)) return `coordonnée non finie au rang ${i}`
  }
  return null
}

/** Bornes locales des sommets (px de dessin), écrites dans `sortie` —
 * `[minX, minY, maxX, maxY]`. Une géométrie VALIDE a toujours un sommet. */
export function bornesAnneaux(anneaux: Float32Array, sortie: number[]): void {
  let minX = anneaux[0]!
  let minY = anneaux[1]!
  let maxX = minX
  let maxY = minY
  for (let i = 2; i < anneaux.length; i += 2) {
    const x = anneaux[i]!
    const y = anneaux[i + 1]!
    if (x < minX) minX = x
    else if (x > maxX) maxX = x
    if (y < minY) minY = y
    else if (y > maxY) maxY = y
  }
  sortie[0] = minX
  sortie[1] = minY
  sortie[2] = maxX
  sortie[3] = maxY
}

/**
 * Le point (x, y) est-il DANS la zone ? Pair-impair sur TOUS les anneaux : un
 * point dans un trou croise deux bords, il est dehors — sans orientation à
 * connaître. Bande semi-ouverte en y, comme `pointInPoly` (`transverse.ts`) : un
 * sommet à la hauteur exacte du point n'est compté qu'une fois.
 */
export function pointDansAnneaux(x: number, y: number, anneaux: Float32Array, debuts: Uint32Array): boolean {
  let dedans = false
  for (let k = 0; k + 1 < debuts.length; k++) {
    const d = debuts[k]!
    const f = debuts[k + 1]!
    for (let i = d, j = f - 1; i < f; j = i++) {
      const xi = anneaux[i * 2]!
      const yi = anneaux[i * 2 + 1]!
      const xj = anneaux[j * 2]!
      const yj = anneaux[j * 2 + 1]!
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans
    }
  }
  return dedans
}

/** Carré de la distance du point au BORD le plus proche (tous anneaux). */
export function distance2AuBord(x: number, y: number, anneaux: Float32Array, debuts: Uint32Array): number {
  let best = Infinity
  for (let k = 0; k + 1 < debuts.length; k++) {
    const d = debuts[k]!
    const f = debuts[k + 1]!
    for (let i = d, j = f - 1; i < f; j = i++) {
      const ax = anneaux[j * 2]!
      const ay = anneaux[j * 2 + 1]!
      const vx = anneaux[i * 2]! - ax
      const vy = anneaux[i * 2 + 1]! - ay
      const len2 = vx * vx + vy * vy
      let t = len2 > 0 ? ((x - ax) * vx + (y - ay) * vy) / len2 : 0
      if (t < 0) t = 0
      else if (t > 1) t = 1
      const dx = x - (ax + vx * t)
      const dy = y - (ay + vy * t)
      const d2 = dx * dx + dy * dy
      if (d2 < best) best = d2
    }
  }
  return best
}

/**
 * Le DISQUE (x, y, r) touche-t-il la zone ? — la question de la pioche et de la
 * gomme au passage (spec § 3.4 : « par test contre le polygone »). `r` est la
 * tolérance du GESTE, en px de dessin : un aplat n'a pas de rayon d'encre à y
 * ajouter, son bord EST son emprise.
 */
export function disqueToucheAnneaux(
  x: number,
  y: number,
  r: number,
  anneaux: Float32Array,
  debuts: Uint32Array,
): boolean {
  return pointDansAnneaux(x, y, anneaux, debuts) || distance2AuBord(x, y, anneaux, debuts) < r * r
}
