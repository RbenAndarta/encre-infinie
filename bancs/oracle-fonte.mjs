/**
 * ORACLE DE CONTOUR DE FONTE — la géométrie, et rien que la géométrie.
 *
 * Ce module ne pilote rien et ne connaît pas la page : il reçoit deux
 * polylignes et rend un écart. Il est séparé du banc parce que 11 cas du corpus
 * (`docs/corpus-bancs.md`) en dépendront, et qu'un oracle recopié dans chaque
 * banc est un oracle qui diverge au premier correctif (leçon n°66).
 *
 * ══════════════════ LA QUESTION QU'IL RÉPOND, ET SA SOURCE ══════════════════
 *
 * Constat n°18 : « une fois posé, les angles s'arrondissent et les segments
 * droits ondulent ». Une lettre posée devient un `StrokeRec` ordinaire, donc
 * elle traverse `smoothCenterline` — le lissage spline conçu pour la main levée.
 *
 *   écart = distance MAXIMALE entre les points de la LIGNE CENTRALE RENDUE et
 *           la POLYLIGNE SOURCE du contour de glyphe.
 *
 * Zéro pixel n'entre dans ce calcul. Un pixel ne dirait pas la différence entre
 * « le moteur affiche mal » et « la main a été réécrite ».
 *
 * ════════════ D'OÙ VIENNENT LES DEUX POLYLIGNES — ET POURQUOI ════════════
 *
 * **LA SOURCE : `strokes[i].points`, et pas une fonte re-parsée côté banc.**
 * C'est un CHOIX, argumenté, pas une facilité :
 *
 *  - `traitsDuBloc()` (`texte.ts:795`) écrit ses points DIRECTEMENT depuis
 *    `p.glyphe(pose.gid, tol)` — un changement de repère (`y` retourné, mise à
 *    l'échelle `taille/upem`) et rien d'autre. Aucun lissage ne s'interpose
 *    entre la fonte et `addStroke`. Les points rangés SONT le contour de fonte,
 *    aplati à `TOL_DESSIN = 0,004 px` près. C'est la vérité DOCUMENT (n°48).
 *  - Re-parser la fonte en Node donnerait des unités de fonte, qu'il faudrait
 *    POSITIONNER pour comparer : échelle, crénage, retour à la ligne,
 *    alignement, ligne de base — c'est-à-dire ré-écrire `composer()`. Le banc
 *    mesurerait alors la MISE EN PAGE, pas le lissage, et son désaccord avec
 *    l'app serait indécidable entre deux implémentations.
 *  - Un tiers indépendant n'est un meilleur oracle que s'il est indépendant DU
 *    DÉFAUT MESURÉ. Ici le défaut est en aval du rangement : la source est hors
 *    de sa portée par construction. L'indépendance coûterait cher et
 *    n'achèterait rien.
 *
 * Ce que ce choix NE couvre PAS, dit franchement : si `traitsDuBloc` rangeait un
 * jour des points faux, ce banc les prendrait pour la vérité. La garde qui reste
 * possible sans re-parser est le COMPTE de contours annoncé par la composition
 * (`__encre.texte().composition.contours`), que le banc vérifie.
 *
 * **LE RENDU : `__encre.centerline(id)`, doublé par l'export SVG.**
 *
 * L'instrument que le constat n°18 désigne est `centerlineFor(rec.points,
 * tessOptionsFor(rec))` — c'est exactement ce que la sonde `centerline` appelle,
 * et c'est par elle que passent désormais les MESURES : elle rend les `Float64`
 * du moteur, donc l'égalité se lit AU BIT (`ligneCentraleSonde`).
 *
 * L'export SVG reste lu à côté, comme SECOND témoin — les deux jumeaux de la
 * leçon n°66 doivent dire la même chose. Il est EXACT lui aussi à sa
 * quantification près : `sourceVectorielle` (`main.ts:15306`) appelle littéralement
 * `centerlineFor`, et `emettreContour` (`vectoriel.ts:142`) émet **un disque par
 * sub-point**, centré sur le point de ligne centrale. Chaque `M…a…` du SVG porte
 * donc un point de la ligne centrale RENDUE, sans aucune ré-interprétation.
 *
 * Ses DEUX limites, mesurées — et c'est pour elles que la sonde existe :
 *  1. **Quantification.** `num(v, dec)` arrondit, et `decimalesPour(k = 1)` rend
 *     UNE décimale : 0,05 px par axe, et `cx = (x du M) + r` en cumule deux,
 *     soit ~0,1 px. Assez fin pour un écart de 9 px, **incapable de prouver le
 *     « 0 EXACTEMENT, au bit » que le constat attend APRÈS correctif** — d'où
 *     `ligneCentraleSonde`.
 *  2. **Couverture.** Le SVG ne porte pas les plans de coupe du tranchage net
 *     (`netCut`) — sans objet sur du texte, qui n'est jamais coupé au moment
 *     de la pose.
 *
 * `verifierContreGpu` ferme le doute qui reste : chaque centre extrait doit se
 * retrouver parmi les sommets que le GPU dessine (`__encre.tessGeo`). Sans
 * cette vérification, « ces points sont ceux de l'écran » ne serait qu'une
 * lecture de code.
 */

/* ─────────────────────── lecture du SVG ─────────────────────── */

/**
 * Les `<path>` d'un SVG d'export, dans l'ordre du fichier — c'est-à-dire dans
 * l'ordre `order, id` des traits de chaque calque (`sourceVectorielle`).
 *
 * `k` est le facteur d'échelle du trait (`echelle / drawZoom`) : les données du
 * chemin sont dans le repère LOCAL du trait multiplié par `k`, donc diviser par
 * `k` rend exactement le repère de `stroke.points` (leçon n°50 — on convertit
 * là où le facteur est connu, ici, et pas chez l'appelant).
 */
export function cheminsSvg(svg) {
  const re = /<path transform="translate\((-?[\d.eE+-]+) (-?[\d.eE+-]+)\)(?: rotate\((-?[\d.eE+-]+)\))? scale\((-?[\d.eE+-]+)\)"[^>]*\bd="([^"]+)"/g
  const out = []
  let m
  while ((m = re.exec(svg)) !== null) {
    out.push({ tx: +m[1], ty: +m[2], deg: m[3] === undefined ? 0 : +m[3], k: +m[4], d: m[5] })
  }
  return out
}

/**
 * Les centres de disques d'un chemin, en repère LOCAL du trait.
 *
 * Syntaxe émise par `cheminTrait` (`svg.ts`) :
 * `M{cx-r} {cy}a{r} {r} 0 1 1 {2r} 0a…Z`. Le centre se reconstitue en ajoutant
 * le rayon à l'abscisse du `M` — les quads, eux, commencent aussi par un `M`
 * mais ne sont PAS suivis d'un `a`, d'où l'ancre `a` dans l'expression.
 */
export function centresDisques(d, k = 1) {
  const re = /M(-?[\d.eE+-]+) (-?[\d.eE+-]+)a(-?[\d.eE+-]+) /g
  const out = []
  let m
  while ((m = re.exec(d)) !== null) {
    const r = +m[3]
    out.push([(+m[1] + r) / k, +m[2] / k, r / k])
  }
  return out
}

/** La ligne centrale RENDUE d'un chemin, prête à comparer à `stroke.points`. */
export const ligneCentraleRendue = (chemin) => centresDisques(chemin.d, chemin.k)

/**
 * LA LIGNE CENTRALE, SANS EPSILON — `__encre.centerline(id)` mis à la forme des
 * deux fonctions ci-dessus.
 *
 * C'est l'instrument que le constat n°18 désigne : la sonde appelle
 * littéralement `centerlineFor(rec.points, tessOptionsFor(rec))`, donc elle rend
 * les `Float64` du moteur, sans passer par la quantification à UNE décimale du
 * fichier SVG. C'est ce qui permet d'exiger « 0 EXACTEMENT » après correctif au
 * lieu de « ≤ 0,15 px » — un oracle sans epsilon ne se truque pas.
 *
 * Le chemin SVG reste utilisé à côté, et pas par nostalgie : `centerlineFor` et
 * `tessellateStroke` portent la MÊME passe de lissage en DEUX exemplaires
 * (leçon n°66), et les faire mesurer le même trait est la seule façon de voir
 * qu'ils n'ont pas divergé.
 */
export const ligneCentraleSonde = (l) => {
  const out = []
  for (let i = 0; i < l.x.length; i++) out.push([l.x[i], l.y[i], l.r[i]])
  return out
}

/* ─────────────────────── la mesure ─────────────────────── */

/** Distance d'un point au segment [a, b]. */
function distSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy
  let t = l2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / l2
  if (t < 0) t = 0
  else if (t > 1) t = 1
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t))
}

/** Distance d'un point à la POLYLIGNE SOURCE (triplets x, y, r). */
export function distancePolyligne(px, py, source) {
  const n = source.length / 3
  if (n === 0) return Infinity
  if (n === 1) return Math.hypot(px - source[0], py - source[1])
  let best = Infinity
  for (let i = 0; i + 1 < n; i++) {
    const d = distSegment(px, py, source[i * 3], source[i * 3 + 1], source[(i + 1) * 3], source[(i + 1) * 3 + 1])
    if (d < best) best = d
  }
  return best
}

/**
 * L'ÉCART — la grandeur du constat n°18.
 *
 * Rend le maximum, l'endroit où il est atteint, et la MÉDIANE. La médiane n'est
 * pas décorative : elle sépare « le lissage a coupé DEUX angles » (max grand,
 * médiane nulle) de « toute la lettre a fondu » (les deux grands). Un maximum
 * seul ne distingue pas ces deux dégâts, qui n'appellent pas le même correctif.
 *
 * ⚠️ `max` est ARRONDI à 3 décimales — c'est ce qui rend le journal lisible, et
 * c'est exactement ce qu'il ne faut PAS asserter quand on exige « 0 au bit » :
 * `0,0004` s'y afficherait `0`. `brut` est la valeur non arrondie, et c'est elle
 * que les cas comparent à zéro.
 */
export function ecartMax(rendu, source) {
  let max = 0
  let ou = null
  const tous = []
  for (const [x, y] of rendu) {
    const d = distancePolyligne(x, y, source)
    tous.push(d)
    if (d > max) {
      max = d
      ou = [x, y]
    }
  }
  tous.sort((a, b) => a - b)
  const med = tous.length === 0 ? 0 : tous[tous.length >> 1]
  return { max: +max.toFixed(3), brut: max, mediane: +med.toFixed(3), ou, points: rendu.length }
}

/* ─────────────────────── gardes de prémisse ─────────────────────── */

/** Boîte englobante d'une polyligne source (triplets). */
export function bboxSource(source) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < source.length / 3; i++) {
    const x = source[i * 3]
    const y = source[i * 3 + 1]
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  return [x0, y0, x1, y1]
}

/** Boîte englobante d'une ligne centrale rendue. */
export function bboxRendu(rendu) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const [x, y] of rendu) {
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  return [x0, y0, x1, y1]
}

/**
 * LE CHEMIN EST-IL BIEN CELUI DE CE TRAIT ? — l'appariement se PROUVE.
 *
 * Le fichier range les traits dans l'ordre `order, id` et le banc rejoue ce
 * tri ; un décalage d'un rang mesurerait le E sur le contour du L sans que rien
 * ne le dise. Les deux boîtes doivent coïncider à la marge du lissage près
 * (celui-ci RENTRE les angles, il n'agrandit jamais la boîte).
 *
 * Rend `null` si l'appariement tient, sinon la divergence en toutes lettres.
 */
export function apparier(source, rendu, marge) {
  const a = bboxSource(source)
  const b = bboxRendu(rendu)
  for (let i = 0; i < 4; i++) {
    if (Math.abs(a[i] - b[i]) > marge) {
      return `boîte ${['x0', 'y0', 'x1', 'y1'][i]} : source ${a[i].toFixed(2)} vs rendu ${b[i].toFixed(2)} (marge ${marge})`
    }
  }
  return null
}

/**
 * CES POINTS SONT-ILS BIEN CEUX DE L'ÉCRAN ? — la garde qui rachète le repli.
 *
 * Chaque centre de disque doit se retrouver parmi les sommets que la
 * tessellation GPU produit (`__encre.tessGeo`), puisque le centre d'un disque
 * EST un sommet émis (`tessellate.ts`, « le CENTRE n'est jamais derrière un
 * plan »). Sans cette vérification, « le SVG porte la ligne centrale de
 * l'écran » resterait une lecture de code — exactement ce que la leçon n°95
 * interdit.
 *
 * `tol` absorbe la quantification du fichier (deux arrondis à 0,05 px sur x).
 */
export function verifierContreGpu(centres, pos, tol) {
  let absents = 0
  let pire = 0
  for (const [x, y] of centres) {
    let best = Infinity
    for (let i = 0; i < pos.length; i += 2) {
      const d = Math.hypot(pos[i] - x, pos[i + 1] - y)
      if (d < best) best = d
      if (best === 0) break
    }
    if (best > tol) absents++
    if (best > pire) pire = best
  }
  return { absents, pire: +pire.toFixed(4), centres: centres.length }
}

/* ─────────────────────── empreinte ─────────────────────── */

/**
 * EMPREINTE d'une ligne centrale — pour la contre-preuve du trait à main levée,
 * dont le lissage doit rester EXACTEMENT ce qu'il est après le correctif.
 *
 * Somme de contrôle sur les chaînes telles que le fichier les écrit : on
 * n'invente pas de précision que le SVG n'a pas.
 */
export function empreinte(rendu) {
  let h = 0x811c9dc5
  for (const [x, y, r] of rendu) {
    const s = `${x.toFixed(3)},${y.toFixed(3)},${r.toFixed(3)};`
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i)
      h = Math.imul(h, 0x01000193) >>> 0
    }
  }
  return h.toString(16).padStart(8, '0')
}
