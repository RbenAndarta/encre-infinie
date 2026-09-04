import { erreur, type Cadre, type CadreResolu } from './schema'
import type { ApiHote } from './hote'

/**
 * LE CADRE « MILLE » — le seul module de la façade qui parle monde.
 *
 * LA CONVENTION, en une phrase : **1000 unités de cadre = la largeur du cadre,
 * et une unité de cadre = un pixel de dessin**. La seconde moitié n'est pas
 * décorative : c'est elle qui fait que `taille: 6` veut dire « 6 unités de
 * cadre » sans conversion, parce que `BrushOptions.size` est en px de dessin
 * (relatifs à `drawZoom`). On pose donc `drawZoom = 1000 / wm`, l'inverse
 * exact de `u`.
 *
 * L'ANGLE. Un cadre de repère est penché quand la vue mémorisée l'était. Les
 * axes du cadre sont alors ceux de l'ÉCRAN à cette pose, et la conversion
 * cadre → monde est exactement celle qu'`endStroke` applique aux points vifs
 * (`src/main.ts:17188`) : `wdx = (fx·cos a + fy·sin a)·u`,
 * `wdy = (fy·cos a − fx·sin a)·u`. C'est l'inverse de
 * `Camera.worldToScreenX/Y`, et le fait de la réécrire ici plutôt que de la
 * dériver d'un second calcul est délibéré — deux formules pour une même règle
 * divergent (leçon n°66) ; celle-ci est écrite UNE fois, et `versCadre` en est
 * l'inverse algébrique, pas une seconde dérivation.
 */

export function resoudreCadre(c: Cadre, hote: ApiHote): CadreResolu {
  const cam = hote.camera
  if (c.type === 'boite') {
    const nd = c.nd ?? 0
    /**
     * UN NŒUD ABSENT DE LA TABLE EST UNE VALEUR DE CHAMP HORS DOMAINE, donc
     * `entree-invalide` — et non `inconnu`, qui est réservé à ce que
     * l'utilisateur DÉSIGNE par son nom (un repère, un preset de style). La
     * distinction est celle que le modèle doit lire pour savoir s'il doit
     * corriger son entrée ou aller chercher l'identifiant ailleurs.
     */
    if (nd !== 0 && cam.table.get(nd) === undefined) {
      throw erreur('entree-invalide', `cadre.nd : le nœud ${nd} est inconnu du document`)
    }
    return fabriquer(nd, c.x, c.y, c.w, c.h, 0)
  }
  if (c.type === 'vue') {
    const nd = cam.node
    // Le coin haut-gauche de la fenêtre, dans les unités du nœud de la caméra.
    if (!cam.ecranVersNoeud(0, 0, nd)) {
      throw erreur('interne', 'la caméra n’a pas su exprimer le coin de la vue dans son propre nœud')
    }
    const x0 = cam.ptX
    const y0 = cam.ptY
    const z = cam.vueZoom
    return fabriquer(nd, x0, y0, cam.viewW / z, cam.viewH / z, cam.angle)
  }
  /**
   * LE REPÈRE — `x/y` est le CENTRE de la vue mémorisée, dans les unités de
   * `nd`. Un identifiant qui ne désigne rien rend `inconnu` : c'est ce que le
   * modèle doit pouvoir distinguer d'une entrée mal formée, parce que la
   * correction n'est pas la même (relire la liste des repères, pas relire le
   * schéma). C'est aussi ce qui ferme la dette laissée par T1, où
   * `session.cadre` acceptait un repère absent en silence.
   */
  const r = hote.repereParId(c.id)
  if (r === null) throw erreur('inconnu', `cadre.id : aucun repère ${c.id}`)
  const nd = r.nd ?? 0
  if (nd !== 0 && cam.table.get(nd) === undefined) {
    throw erreur('inconnu', `le repère ${c.id} vit dans le nœud ${nd}, inconnu du document`)
  }
  const wm = cam.viewW / r.zoom
  const hm = cam.viewH / r.zoom
  // Du centre au coin haut-gauche, par la MÊME rotation que `ecranVersNoeud`.
  const co = Math.cos(r.angle)
  const si = Math.sin(r.angle)
  const sdx = -cam.viewW / 2
  const sdy = -cam.viewH / 2
  const x0 = r.x + (sdx * co + sdy * si) / r.zoom
  const y0 = r.y + (sdy * co - sdx * si) / r.zoom
  return fabriquer(nd, x0, y0, wm, hm, r.angle)
}

function fabriquer(nd: number, xm: number, ym: number, wm: number, hm: number, a: number): CadreResolu {
  if (!(wm > 0) || !(hm > 0) || !Number.isFinite(wm) || !Number.isFinite(hm)) {
    throw erreur('entree-invalide', `cadre : largeur et hauteur doivent être finies et positives (reçu ${wm} × ${hm})`)
  }
  const u = wm / 1000
  const drawZoom = 1000 / wm
  /**
   * ⚠️ LA GARDE PORTE SUR CE QUI SORT, PAS SEULEMENT SUR CE QUI ENTRE.
   *
   * `wm` fini et positif ne suffit pas : un `wm` dénormal (10^−320) passe le
   * test d'entrée et rend `drawZoom = Infinity` et `u = 0`. Ce `drawZoom`-là
   * descendrait dans `addStroke`, qui écrirait `maxDrawZoomDoc = Infinity`,
   * et `majPlafondZoom()` empoisonnerait la butée de zoom du DOCUMENT ENTIER
   * — un cadre d'une commande refermerait le zoom de la main jusqu'au
   * rechargement. Un `u` nul, lui, écraserait toute la géométrie sur un point.
   */
  if (!Number.isFinite(drawZoom) || !(drawZoom > 0) || !(u > 0)) {
    throw erreur('entree-invalide',
      `cadre : cette largeur (${wm}) ne donne pas d’échelle utilisable — drawZoom ${drawZoom}, unité monde ${u}`)
  }
  return { nd, xm, ym, u, a, wm, hm, hUnites: (1000 * hm) / wm, drawZoom }
}

/**
 * LA BOÎTE D'UN LOT DE TRAITS, EN UNITÉS DE CADRE — et elle se lit sur
 * `strokes[]`, la vérité du DOCUMENT, jamais sur un chunk, un mesh ou une tuile
 * (leçon n°48).
 *
 * ⚠️ ELLE VIT ICI, ET PLUS DANS `commandes/dessin.ts`, parce qu'elle a
 * maintenant DEUX lecteurs : la boîte que `dessin.chemins` rend au modèle et
 * celle de chaque objet nommé (`objets.lister`, la boîte des étiquettes de
 * `vision.capturer`, le centre d'une échelle). Deux copies de cette conversion
 * auraient divergé au premier correctif (leçon n°66) — et c'est ce module-ci
 * qui possède la conversion monde → cadre.
 *
 * ⚠️ UN TRAIT D'UN AUTRE NŒUD NE COMPTE PAS. `wx0..wy1` sont des unités MONDE
 * du nœud où le trait est né ; les additionner aux unités d'un autre nœud est
 * le piège d'unité n°50 dans sa forme la plus coûteuse — la boîte rendue
 * paraîtrait juste et désignerait un endroit qui n'existe pas. Sur les traits
 * de `dessin.chemins`, tous nés dans `r.nd`, ce filtre ne retire rien : le
 * chemin d'avant est inchangé au bit.
 */
export function boiteDesTraits(
  hote: ApiHote, ids: readonly number[], r: CadreResolu,
): { x: number; y: number; w: number; h: number } | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const id of ids) {
    const s = hote.strokes[id]
    if (s === undefined || s.deleted || (s.nd ?? 0) !== r.nd) continue
    for (const [wx, wy] of [[s.wx0, s.wy0], [s.wx1, s.wy0], [s.wx1, s.wy1], [s.wx0, s.wy1]] as const) {
      const c = versCadre(r, wx, wy)
      if (c.x < x0) x0 = c.x
      if (c.x > x1) x1 = c.x
      if (c.y < y0) y0 = c.y
      if (c.y > y1) y1 = c.y
    }
  }
  return x1 > x0 ? { x: +x0.toFixed(3), y: +y0.toFixed(3), w: +(x1 - x0).toFixed(3), h: +(y1 - y0).toFixed(3) } : null
}

/**
 * CADRE → MONDE **SANS ALLOUER** : le résultat s'écrit dans `mondeX`/`mondeY`.
 *
 * ⚠️ ELLE EXISTE POUR LE RUBAN VIF, appelée une fois par point poussé, et
 * c'est le motif de tout le moteur (`camera.ptX/ptY`, `camera.ecrX/ecrY`, la
 * sortie partagée de la stabilisation) : un objet par point est exactement ce
 * que le chemin chaud n'accepte pas. La sortie est PARTAGÉE et réécrite au
 * prochain appel — on la lit tout de suite, comme partout ailleurs.
 *
 * `versMonde` ci-dessous l'appelle et emballe : **une seule formule**, jamais
 * deux qui divergeraient au premier correctif (leçon n°66).
 */
export let mondeX = 0
export let mondeY = 0
export function versMondeDans(r: CadreResolu, fx: number, fy: number): void {
  const co = Math.cos(r.a)
  const si = Math.sin(r.a)
  mondeX = r.xm + (fx * co + fy * si) * r.u
  mondeY = r.ym + (fy * co - fx * si) * r.u
}

export function versMonde(r: CadreResolu, fx: number, fy: number): { x: number; y: number } {
  versMondeDans(r, fx, fy)
  return { x: mondeX, y: mondeY }
}

export function versCadre(r: CadreResolu, wx: number, wy: number): { x: number; y: number } {
  const co = Math.cos(r.a)
  const si = Math.sin(r.a)
  const dx = wx - r.xm
  const dy = wy - r.ym
  return { x: (dx * co - dy * si) / r.u, y: (dx * si + dy * co) / r.u }
}

/**
 * LA TRIADE `addStroke`. Trois grandeurs qui sortent ENSEMBLE du même nœud —
 * les dissocier poserait une géométrie d'un repère à l'origine d'un autre
 * (le commentaire d'`endStroke`, main.ts:17326).
 *
 * Les points stockés sont dans les axes du MONDE, à l'échelle `drawZoom`, et
 * relatifs au PREMIER point. Comme `u · drawZoom = 1` par construction, la
 * conversion se réduit à une rotation de −`a` : aucune multiplication
 * d'échelle ne traverse les points, donc aucun arrondi de plus qu'une
 * rotation. À `a = 0` (cadre boîte, cadre de vue non penchée) c'est
 * l'identité, écrite en COURT-CIRCUIT — le neutre se prouve, il ne s'argumente
 * pas (leçon n°76).
 */
export function triadePourAddStroke(
  r: CadreResolu,
  pts: readonly number[][],
): { points: Float32Array; ox: number; oy: number; drawZoom: number; nd: number } {
  if (pts.length === 0) throw erreur('entree-invalide', 'points : au moins un point est attendu')
  const p0 = pts[0]!
  const fx0 = p0[0]!
  const fy0 = p0[1]!
  const out = new Float32Array(pts.length * 3)
  if (r.a === 0) {
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!
      out[i * 3] = p[0]! - fx0
      out[i * 3 + 1] = p[1]! - fy0
      out[i * 3 + 2] = p[2] ?? 0.5
    }
  } else {
    const co = Math.cos(r.a)
    const si = Math.sin(r.a)
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!
      const dx = p[0]! - fx0
      const dy = p[1]! - fy0
      out[i * 3] = dx * co + dy * si
      out[i * 3 + 1] = dy * co - dx * si
      out[i * 3 + 2] = p[2] ?? 0.5
    }
  }
  const o = versMonde(r, fx0, fy0)
  return { points: out, ox: o.x, oy: o.y, drawZoom: r.drawZoom, nd: r.nd }
}
