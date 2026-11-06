import { earcut } from 'pixi.js'
import type { StrokeGeometry } from './tessellate'

/**
 * LA GÉOMÉTRIE DE RENDU D'UN APLAT (pot de peinture, tranche T3) — la seule
 * porte par laquelle une zone devient des TRIANGLES, pour tous les chemins qui
 * la montrent : le champ de chunks (et sa recuisson), le mesh individuel
 * (`?legacy=1`, glissement), la LOUPE du zoom profond (ancrée + clippée), et la
 * tuile du champ lointain. Une seule triangulation, un seul clip : le Dégradé
 * (G1a, `docs/degrade/spec.md` § 3.3-3.4) posera sa PEINTURE sur ces mêmes
 * triangles — il lit la zone ici, il ne la re-triangule pas (leçon n°66).
 *
 * LA TRIANGULATION est celle que PixiJS embarque (`earcut` 3) — licite ici et
 * interdite sur un contour de TRAIT (leçon n°1), parce qu'un aplat est un
 * polygone SIMPLE par construction : l'anneau 0 est son contour, les suivants
 * sont ses trous (`aplat.ts`), exactement la forme « contour + trous » qu'earcut
 * attend.
 *
 * ELLE N'A PAS DE LOD : un polygone à côtés droits est EXACT à tout zoom — il
 * n'y a ni disque à facettes ni spline à raffiner. Elle est donc calculée UNE
 * fois par géométrie et gardée en cache, clef = le TAMPON des anneaux. Ce
 * tampon est IMMUABLE dans ce moteur (toute transformation en crée un neuf,
 * `StrokeGeom`) : une clef par identité ne peut donc pas servir une géométrie
 * périmée, elle se libère avec le tampon (`WeakMap`), et deux copies d'un même
 * aplat (duplication de calque, fusion) partagent sa triangulation comme elles
 * partagent ses sommets.
 *
 * UNITÉS (leçon n°50) : tout ce module parle en px de DESSIN, relatifs à
 * l'origine de l'aplat — le repère de ses anneaux, et celui des points d'un
 * trait. Le décalage d'ANCRE d'une loupe est dans cette même unité (le
 * `originShift` du tessellateur), la FENÊTRE de clip aussi, dans le repère NON
 * décalé (la convention de `BrushOptions.fenetre`).
 */

interface Triangulation {
  debuts: Uint32Array
  indices: Uint32Array
}

const TRIANGULATIONS = new WeakMap<Float32Array, Triangulation>()
const VIDE_F32 = new Float32Array(0)
const VIDE_U32 = new Uint32Array(0)

/** Compteurs de SONDE (`__encre.aplatRendu`) : triangulations calculées (le
 * cache fait qu'elles ne se REFONT pas — le banc le vérifie), et zones que la
 * triangulation n'a pas su remplir (nommées à la console, une fois chacune).
 * `amorcees` (T4) : triangulations reçues du Worker du pot de peinture — elles ne
 * comptent pas parmi les `triangulations`, qui disent le travail du fil principal. */
export const sondeAplatRendu = { triangulations: 0, echecs: 0, amorcees: 0 }

/**
 * Les TRIANGLES de la zone (indices dans ses sommets), calculés une fois par
 * tampon d'anneaux. Un tableau vide = zone que la triangulation n'a pas su
 * remplir (anneaux qui se croisent, trou hors du contour) : DIT à la console, et
 * l'aplat ne se dessine pas — plutôt qu'un triangle en éventail qui peindrait à
 * côté de la zone (n°64 : s'abstenir plutôt que dessiner faux).
 */
export function trianglesAplat(anneaux: Float32Array, debuts: Uint32Array): Uint32Array {
  const t = TRIANGULATIONS.get(anneaux)
  if (t !== undefined && t.debuts === debuts) return t.indices
  let trous: number[] | undefined
  if (debuts.length > 2) {
    trous = []
    for (let k = 1; k + 1 < debuts.length; k++) trous.push(debuts[k]!)
  }
  const tri = earcut(anneaux, trous, 2)
  const indices = tri.length === 0 ? VIDE_U32 : Uint32Array.from(tri)
  sondeAplatRendu.triangulations++
  if (indices.length === 0) {
    sondeAplatRendu.echecs++
    console.warn(`[encre] aplat de ${anneaux.length / 2} sommets et ${debuts.length - 1} anneau(x) : la triangulation ne rend aucun triangle — zone non dessinée`)
  }
  TRIANGULATIONS.set(anneaux, { debuts, indices })
  return indices
}

/**
 * LA TRIANGULATION D'UN APLAT NEUF, CALCULÉE AILLEURS (ColorDrop T4) — le Worker du
 * pot de peinture triangule la zone qu'il vient de vectoriser, avec le MÊME
 * `earcut` (le paquet que Pixi réexporte) sur le MÊME tampon f32 que celui qui
 * devient `anneaux` : le résultat est celui que `trianglesAplat` aurait calculé
 * ici, sans les 12 à 15 ms qu'il coûte au fil principal pour 5 000 sommets (mesure
 * de T3), au relâché du geste. Rangé tel quel dans le cache ; la règle « un
 * tableau vide = zone non dessinée » est celle de `trianglesAplat`, à l'appelant
 * de refuser la pose avant.
 */
export function amorcerTriangulation(anneaux: Float32Array, debuts: Uint32Array, indices: Uint32Array): void {
  sondeAplatRendu.amorcees++
  TRIANGULATIONS.set(anneaux, { debuts, indices })
}

/**
 * Cette zone est-elle CONNUE pour ne rien dessiner — triangulation déjà tentée,
 * et vide ? Lecture du cache SEULE, jamais une triangulation (l'appelant est la
 * requête de `refreshVisible`, qui ne doit rien calculer) : `false` tant
 * qu'aucun chemin ne l'a tentée. Pas de drapeau sur l'aplat : la clef est le
 * tampon de ses anneaux, qu'une nouvelle géométrie remplace — la réponse suit.
 */
export function aplatNonDessinable(anneaux: Float32Array, debuts: Uint32Array): boolean {
  const t = TRIANGULATIONS.get(anneaux)
  return t !== undefined && t.debuts === debuts && t.indices.length === 0
}

/**
 * LA GÉOMÉTRIE DU CHAMP — les anneaux TELS QUELS (le repère que `ChunkField`
 * convertit, comme les points d'un trait) et leurs triangles en cache. Aucune
 * copie : les sommets sont le tampon du document, que personne ne mute (les
 * deux lecteurs, `Chunk.append` via `convert` et `meshFromGeo`, recopient).
 */
export function geometrieAplat(anneaux: Float32Array, debuts: Uint32Array): StrokeGeometry {
  const indices = trianglesAplat(anneaux, debuts)
  return {
    positions: anneaux,
    uvs: VIDE_F32,
    indices,
    vertexCount: indices.length === 0 ? 0 : anneaux.length / 2,
    indexCount: indices.length,
    // `-1` = non mesurée : sans fenêtre, l'étendue est celle de la bbox, que
    // l'appelant dérive en O(1) (cf. `StrokeGeometry.etendue`).
    etendue: -1,
  }
}

/**
 * LA GÉOMÉTRIE D'UNE LOUPE (zoom profond, `docs/zoom-profond.md` § 2.2-2.5) :
 * les sommets RELATIFS À L'ANCRE `(dx, dy)` — soustraite en f64 AVANT
 * l'écriture f32, c'est tout le gain du ré-ancrage — et CLIPPÉS à la fenêtre,
 * une correction et non une optimisation (§ 2.5 : non clippé, un sommet lointain
 * sort du domaine que le GPU rastérise juste).
 *
 * Le clip se fait sur les TRIANGLES en cache, pas sur les anneaux : un triangle
 * contre un rectangle est un Sutherland-Hodgman sans cas particulier, et la
 * zone n'est jamais re-triangulée par frame ni par ré-ancrage. Un triangle
 * entièrement dedans garde ses sommets (partagés avec ses voisins) ; un triangle
 * à cheval est découpé et rendu en éventail.
 *
 * ⚠️ ÉTANCHE PAR CONSTRUCTION : deux triangles voisins découpent leur arête
 * commune au MÊME point, au bit — l'intersection est toujours calculée depuis
 * l'extrémité la plus petite (ordre lexicographique), quel que soit le sens où
 * chaque triangle parcourt l'arête. Sinon deux arrondis différents ouvriraient
 * une fente d'un ulp entre eux, que le MSAA finirait par montrer.
 *
 * `fenetre` : `[x0, y0, x1, y1]` en px de dessin, repère NON décalé ; absente =
 * pas de clip (`?fenetre=0`, la contre-preuve de la loupe). Une fenêtre vide ou
 * non finie (la fenêtre « pas encore posée » de `optionsEcran`), ou une ancre
 * non finie (une vue qu'on ne sait pas poser), rendent une géométrie VIDE.
 */
export function geometrieAplatAncree(
  anneaux: Float32Array,
  debuts: Uint32Array,
  dx: number,
  dy: number,
  fenetre: readonly [number, number, number, number] | undefined,
): StrokeGeometry {
  const tri = trianglesAplat(anneaux, debuts)
  if (tri.length === 0 || !Number.isFinite(dx) || !Number.isFinite(dy)) return geometrieVide()
  const n = anneaux.length / 2
  if (fenetre === undefined) {
    const pos = new Float32Array(n * 2)
    let e = 0
    for (let i = 0; i < n; i++) {
      const x = anneaux[i * 2]! - dx
      const y = anneaux[i * 2 + 1]! - dy
      pos[i * 2] = x
      pos[i * 2 + 1] = y
      const m = Math.max(Math.abs(x), Math.abs(y))
      if (m > e) e = m
    }
    return { positions: pos, uvs: VIDE_F32, indices: tri, vertexCount: n, indexCount: tri.length, etendue: e }
  }
  const [x0, y0, x1, y1] = fenetre
  if (!(x0 <= x1 && y0 <= y1) || !Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) {
    return geometrieVide()
  }
  // Sommets émis, en f64 et dans le repère NON décalé jusqu'à l'écriture.
  const ox: number[] = []
  const oy: number[] = []
  const idx: number[] = []
  // Sommet d'origine → sommet émis (−1 : pas encore émis). Partage des sommets
  // des triangles entièrement dedans : la même valeur, donc les mêmes bits.
  const repris = new Int32Array(n).fill(-1)
  const emettreOrigine = (i: number): number => {
    let k = repris[i]!
    if (k < 0) {
      k = ox.length
      ox.push(anneaux[i * 2]!)
      oy.push(anneaux[i * 2 + 1]!)
      repris[i] = k
    }
    return k
  }
  // Tampons du polygone découpé (≤ 3 + 4 sommets), réutilisés.
  let px: number[] = []
  let py: number[] = []
  let qx: number[] = []
  let qy: number[] = []
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t]!
    const b = tri[t + 1]!
    const c = tri[t + 2]!
    const ax = anneaux[a * 2]!
    const ay = anneaux[a * 2 + 1]!
    const bx = anneaux[b * 2]!
    const by = anneaux[b * 2 + 1]!
    const cx = anneaux[c * 2]!
    const cy = anneaux[c * 2 + 1]!
    // Entièrement HORS d'un côté de la fenêtre : rien à émettre.
    if ((ax < x0 && bx < x0 && cx < x0) || (ax > x1 && bx > x1 && cx > x1)) continue
    if ((ay < y0 && by < y0 && cy < y0) || (ay > y1 && by > y1 && cy > y1)) continue
    // Entièrement DEDANS : ses sommets d'origine, partagés.
    if (
      ax >= x0 && ax <= x1 && bx >= x0 && bx <= x1 && cx >= x0 && cx <= x1 &&
      ay >= y0 && ay <= y1 && by >= y0 && by <= y1 && cy >= y0 && cy <= y1
    ) {
      idx.push(emettreOrigine(a), emettreOrigine(b), emettreOrigine(c))
      continue
    }
    // À cheval : Sutherland-Hodgman sur les quatre bords.
    px.length = 0
    py.length = 0
    px.push(ax, bx, cx)
    py.push(ay, by, cy)
    for (let bord = 0; bord < 4 && px.length > 0; bord++) {
      qx.length = 0
      qy.length = 0
      const m = px.length
      for (let i = 0; i < m; i++) {
        const sx = px[i]!
        const sy = py[i]!
        const ex = px[(i + 1) % m]!
        const ey = py[(i + 1) % m]!
        const sIn = dedansBord(bord, sx, sy, x0, y0, x1, y1)
        const eIn = dedansBord(bord, ex, ey, x0, y0, x1, y1)
        if (sIn) {
          qx.push(sx)
          qy.push(sy)
        }
        if (sIn !== eIn) {
          coupe(bord, sx, sy, ex, ey, x0, y0, x1, y1)
          qx.push(coupeX)
          qy.push(coupeY)
        }
      }
      const tx = px
      const ty = py
      px = qx
      py = qy
      qx = tx
      qy = ty
    }
    if (px.length < 3) continue
    const base = ox.length
    for (let i = 0; i < px.length; i++) {
      ox.push(px[i]!)
      oy.push(py[i]!)
    }
    for (let i = 1; i + 1 < px.length; i++) idx.push(base, base + i, base + i + 1)
  }
  if (idx.length === 0) return geometrieVide()
  const nv = ox.length
  const pos = new Float32Array(nv * 2)
  let e = 0
  for (let i = 0; i < nv; i++) {
    const x = ox[i]! - dx
    const y = oy[i]! - dy
    pos[i * 2] = x
    pos[i * 2 + 1] = y
    const m = Math.max(Math.abs(x), Math.abs(y))
    if (m > e) e = m
  }
  return { positions: pos, uvs: VIDE_F32, indices: Uint32Array.from(idx), vertexCount: nv, indexCount: idx.length, etendue: e }
}

/** La géométrie vide — une NEUVE par appel : ses appelants la rangent parfois
 * (`StrokeGeometry` n'est pas en lecture seule), un singleton partagé serait un
 * état commun à tous les aplats. */
function geometrieVide(): StrokeGeometry {
  return { positions: VIDE_F32, uvs: VIDE_F32, indices: VIDE_U32, vertexCount: 0, indexCount: 0, etendue: 0 }
}

/** Bords : 0 = gauche (x ≥ x0), 1 = droite (x ≤ x1), 2 = haut (y ≥ y0), 3 = bas (y ≤ y1). */
function dedansBord(bord: number, x: number, y: number, x0: number, y0: number, x1: number, y1: number): boolean {
  return bord === 0 ? x >= x0 : bord === 1 ? x <= x1 : bord === 2 ? y >= y0 : y <= y1
}

let coupeX = 0
let coupeY = 0
/**
 * Le point où le segment (s, e) traverse le bord — CANONIQUE : calculé depuis
 * l'extrémité lexicographiquement la plus petite, donc au bit identique quel
 * que soit le sens de parcours (cf. l'étanchéité, plus haut). Écrit dans
 * `coupeX/coupeY` : aucune allocation par intersection.
 */
function coupe(bord: number, sx: number, sy: number, ex: number, ey: number, x0: number, y0: number, x1: number, y1: number): void {
  let ux = sx
  let uy = sy
  let vx = ex
  let vy = ey
  if (ex < sx || (ex === sx && ey < sy)) {
    ux = ex
    uy = ey
    vx = sx
    vy = sy
  }
  if (bord < 2) {
    const x = bord === 0 ? x0 : x1
    const t = (x - ux) / (vx - ux)
    coupeX = x
    coupeY = uy + (vy - uy) * t
  } else {
    const y = bord === 2 ? y0 : y1
    const t = (y - uy) / (vy - uy)
    coupeX = ux + (vx - ux) * t
    coupeY = y
  }
}
