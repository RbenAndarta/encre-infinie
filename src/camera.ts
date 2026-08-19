/**
 * Caméra infinie : centre monde (f64) + zoom composé (f64, ~10^12 de
 * profondeur). Cible + valeur rendue interpolée exponentiellement (~90 ms)
 * sur la boucle rAF — le zoom « glisse » comme dans le viewer EP.
 *
 * Précision : toutes les positions monde sont relatives à une origine
 * flottante. Quand |centre| × zoom devient grand, `rebaseIfNeeded` décale
 * l'origine du monde (les origines des traits doivent être décalées du même
 * offset par l'appelant).
 */

/**
 * LE VIEWPORT PENCHÉ, exprimé en MONDE (T23).
 *
 * `viewWorldBounds` rend l'AABB de ce quadrilatère, et cette AABB attrape
 * jusqu'à **×1,9 d'items de plus à 45°** — tous hors écran (mesuré à 100 000
 * traits : 2 443 items à 0°, 4 806 à 45°, dont 2 576 seulement sont dans le
 * quad). Le surcoût CPU n'est pas le problème ; ce qui l'est, c'est que la
 * DÉCISION de densité (`MAX_MOUNTED`) se prend sur ce compte-là et bascule le
 * moteur en champ lointain pour un canevas simplement penché.
 *
 * D'où ce quad, que l'index consomme comme un filtre de plus : deux axes de
 * SÉPARATION supplémentaires, ceux du viewport — les deux axes du monde étant
 * déjà faits par le test de bbox. `null` = canevas droit, et rien de tout ceci
 * ne s'exécute.
 *
 * `u` et `v` sont les axes ÉCRAN vus depuis le monde ; `hu`/`hv` leurs
 * demi-longueurs en unités MONDE. Un point est à l'écran ssi ses projections
 * sur u et v tiennent dans hu et hv — ce qui est exactement la définition de
 * `worldToScreen`, écrite dans l'autre sens.
 */
export interface ViewQuad {
  cx: number
  cy: number
  ux: number
  uy: number
  vx: number
  vy: number
  hu: number
  hv: number
}

const SMOOTH_TAU_MS = 90
const MIN_ZOOM = 1e-9
/**
 * BORNE ABSOLUE du zoom — la limite de l'arithmétique, pas celle du rendu.
 *
 * Elle reste ce qu'elle était : au-delà de 1e15 la chaîne f64 elle-même perd
 * son sens (l'erreur d'origine flottante ramenée à l'écran, `1e12 × 2⁻⁵³`,
 * cesse d'être négligeable). Ce n'est PAS la butée que l'utilisateur rencontre
 * — celle-là est `plafondZoom`, et elle se calcule sur le DOCUMENT.
 */
const MAX_ZOOM = 1e15
const REBASE_THRESHOLD = 1e12

/**
 * INERTIE DU PAN (tranche 4.11). Le viewer EP décrit un « momentum décrémenté
 * image par image » sans le chiffrer (analyse-zoom-endlesspaper.md §5) : la
 * seule constante calibrée du doc est celle du zoom (~90 ms). Faute de source,
 * physique standard — décroissance exponentielle — et une constante de temps
 * SEULE à juger par la main de Reda : distance totale d'un lâcher = v₀ × τ
 * (2 px/ms de lancer → 640 px), durée jusqu'au seuil d'arrêt = τ·ln(v₀/vArrêt).
 */
const GLIDE_TAU_MS = 320
/** Sous ce lancer, AUCUNE glisse : un pan posé lentement ne dérive pas. */
const GLIDE_MIN_PX_MS = 0.15
/** Arrêt NET : sous ce seuil il reste τ×v = 9,6 px à parcourir, invisibles —
 * et surtout plus aucun travail par frame (la caméra n'est plus `dirty`). */
const GLIDE_STOP_PX_MS = 0.03
/** Garde-fou : une frame perdue (GC, onglet) peut faire arriver un mouvement
 * coalescé énorme en 1 ms. 6 px/ms = 1 920 px de glisse, déjà au-delà de
 * l'écran ; au-delà c'est du bruit de mesure, pas un geste. */
const GLIDE_MAX_PX_MS = 6

export class Camera {
  x = 0
  y = 0
  zoom = 1
  tx = 0
  ty = 0
  tzoom = 1
  dirty = true
  viewW: number
  viewH: number
  /**
   * ROTATION DU CANEVAS (T22) — LE MODÈLE, en une ligne :
   *
   *   monde → écran = translation(centre de la fenêtre) ∘ rotation(angle)
   *                   ∘ échelle(zoom) ∘ translation(−caméra)
   *   écran → monde = son inverse EXACT.
   *
   * L'angle tourne la PROJECTION, pas le monde : le document ne bouge pas,
   * c'est la fenêtre qui le regarde de travers. Trois conséquences, et chacune
   * ferme une question qu'on se poserait sinon à chaque site :
   *
   *  1. **Le rebasage d'origine flottante ne le voit pas.** Il translate le
   *     monde et la caméra du MÊME `d`, et
   *     `C + R·z·((w − d) − (c − d)) = C + R·z·(w − c)` : une rotation commute
   *     avec une translation commune. `rebaseIfNeeded` reste donc mot pour mot
   *     celui d'avant la tranche, et l'origine flottante ne tourne pas.
   *  2. **Les grandeurs MONDE ne bougent pas d'un bit** — bboxes de traits,
   *     index spatial, bornes de chunk, cellules : elles vivent dans le
   *     référentiel qui ne tourne pas. C'est l'ÉCRAN qui devient un
   *     quadrilatère penché EN MONDE, et c'est tout le sujet du culling (T23).
   *  3. **Une longueur reste une longueur.** Un rayon en px écran divisé par le
   *     zoom est toujours un rayon monde : une rotation conserve les distances.
   *     Seuls les VECTEURS (deltas de pan, de glissement) traversent R⁻¹.
   *
   * `angle` est en RADIANS et ne s'écrit que par `setAngle`, qui tient
   * `cosA`/`sinA` d'accord — deux membres d'une même grandeur, jamais un cache
   * qu'un appelant pourrait oublier de rafraîchir (leçon n°50 : une unité, un
   * référentiel, et ici une seule porte d'écriture).
   *
   * À angle 0 exactement, `cos = 1` et `sin = 0` : `u·1` et `u·0` sont exacts
   * en IEEE 754 et l'ajout d'un ±0 est neutre, si bien que chaque formule
   * tournée retombe AU BIT sur l'expression d'avant la tranche. Vérifié, pas
   * supposé : 16 formes × 400 000 tirages couvrant le zoom de 1e−9 à 1e15,
   * **0 écart**, contre-preuve armée à 1e−9 rad où les 16 bougent. Le seul
   * résidu connu est le SIGNE d'un zéro sur un tirage entièrement en −0, que
   * le domaine réel ne produit pas (`a − a` rend +0 pour tout `a` fini) — sauf
   * là où ces octets sont STOCKÉS, et ce site-là court-circuite explicitement
   * (cf. la dérotation à la finalisation d'un trait, main.ts).
   */
  angle = 0
  cosA = 1
  sinA = 0
  /**
   * Vitesse de la glisse d'inertie, en px ÉCRAN par ms, MÊME repère et MÊME
   * signe que les deltas de `panDirect` (leçon n°50 : jamais de vitesse en
   * unités monde — un rebasage d'origine ou un zoom en vol la fausseraient).
   * Zéro = aucune glisse, et c'est le court-circuit d'`update`.
   */
  gvx = 0
  gvy = 0

  constructor(w: number, h: number) {
    this.viewW = w
    this.viewH = h
  }

  setViewport(w: number, h: number): void {
    this.viewW = w
    this.viewH = h
    this.dirty = true
  }

  /**
   * L'UNIQUE porte d'écriture de l'angle. Tout `angle` non nul doit passer par
   * ici, sans quoi `cosA`/`sinA` mentiraient sur toute la frame.
   *
   * Aucune normalisation modulo 2π ici, et c'est délibéré : `Math.cos(2π)` ne
   * rend pas 1 au bit (ni `Math.sin(2π)` un 0), donc « revenir à 0 » doit être
   * un `setAngle(0)` LITTÉRAL et pas un tour complet accumulé. Le geste (T24)
   * portera cette responsabilité, avec sa pastille de retour à 0°.
   */
  setAngle(rad: number): void {
    if (this.angle === rad) return
    this.angle = rad
    this.cosA = Math.cos(rad)
    this.sinA = Math.sin(rad)
    this.dirty = true
  }

  screenToWorld(px: number, py: number): [number, number] {
    const ax = px - this.viewW / 2
    const ay = py - this.viewH / 2
    return [
      this.x + (ax * this.cosA + ay * this.sinA) / this.zoom,
      this.y + (ay * this.cosA - ax * this.sinA) / this.zoom,
    ]
  }

  /**
   * MONDE → ÉCRAN, une composante à la fois. Deux fonctions scalaires plutôt
   * qu'un couple alloué : le layout des chunks les appelle par entrée et par
   * frame, et une allocation par appel serait de la pression GC dans le chemin
   * chaud. C'est l'inverse EXACT de `screenToWorld`.
   */
  worldToScreenX(wx: number, wy: number): number {
    return (wx - this.x) * this.zoom * this.cosA - (wy - this.y) * this.zoom * this.sinA + this.viewW / 2
  }

  worldToScreenY(wx: number, wy: number): number {
    return (wx - this.x) * this.zoom * this.sinA + (wy - this.y) * this.zoom * this.cosA + this.viewH / 2
  }

  /**
   * Un VECTEUR écran (delta de glissement) en vecteur monde : R⁻¹ puis /zoom,
   * sans le centre de la fenêtre — un déplacement n'a pas d'origine. C'est ce
   * qui fait qu'à l'écran, tirer vers la droite déplace l'encre vers la droite
   * quel que soit l'angle du canevas.
   */
  screenVecToWorld(dxPx: number, dyPx: number): [number, number] {
    return [
      (dxPx * this.cosA + dyPx * this.sinA) / this.zoom,
      (dyPx * this.cosA - dxPx * this.sinA) / this.zoom,
    ]
  }

  /** Pan en pixels écran, appliqué à la cible (glisse via le lissage). */
  panBy(dxPx: number, dyPx: number): void {
    this.tx += (dxPx * this.cosA + dyPx * this.sinA) / this.tzoom
    this.ty += (dyPx * this.cosA - dxPx * this.sinA) / this.tzoom
  }

  /** Pan 1:1 (drag) : cible ET valeur rendue. */
  panDirect(dxPx: number, dyPx: number): void {
    this.panBy(dxPx, dyPx)
    this.x = this.tx
    this.y = this.ty
    this.dirty = true
  }

  /**
   * PLAFOND DE ZOOM DU DOCUMENT — la butée que l'utilisateur rencontre.
   *
   * Il n'appartient PAS à la caméra : c'est `main.ts` qui l'écrit, parce qu'il
   * se dérive de l'encre (cf. `RATIO_MAX` là-bas). La caméra ne fait que
   * l'appliquer, et `Infinity` — la valeur d'usine — rend le comportement
   * EXACTEMENT celui d'avant cette lame : un document sans encre ne bute que
   * sur `MAX_ZOOM`.
   */
  plafondZoom = Infinity

  /** La butée EFFECTIVE — celle que le zoom rencontre vraiment : le plafond de
   * RATIO du document, borné par `MAX_ZOOM` (la borne absolue du socle 1, qui
   * DOMINE dès que l'encre dépasse ×10^4). C'est ELLE que l'annonce doit
   * afficher et que le latch doit comparer : formater `plafondZoom` seul a fait
   * dire « ×10^17 » à un toast pendant que le zoom butait à 10^15 (garde des
   * lames, 2026-08-19). */
  get buteeEffective(): number {
    return Math.min(this.plafondZoom, MAX_ZOOM)
  }
  /**
   * LA BUTÉE EST-ELLE ATTEINTE ? Vrai tant que la cible de zoom est écrêtée par
   * `plafondZoom`. Lu par `main.ts` pour l'ANNONCER — la règle UX de Reda dit
   * qu'un état sans indicateur n'existe pas, et un mur muet est indiscernable
   * d'un zoom cassé (leçon n°64 : c'est ce qui a coûté deux sessions au cutter).
   *
   * ⚠️ C'est un ÉTAT, pas un événement : il retombe tout seul dès que la cible
   * redescend. L'anti-répétition de l'annonce appartient à l'appelant.
   */
  buteeZoom = false

  /** Zoom ×f vers un point écran, appliqué à la cible (glisse via le lissage). */
  zoomAt(px: number, py: number, f: number): void {
    // L'ancre est le point écran ramené dans les axes du MONDE (R⁻¹) : c'est
    // dans ce repère que vivent `tx`/`ty`, et c'est la seule façon que le point
    // sous le curseur reste sous le curseur quand le canevas est de travers.
    const dx = px - this.viewW / 2
    const dy = py - this.viewH / 2
    const ax = dx * this.cosA + dy * this.sinA
    const ay = dy * this.cosA - dx * this.sinA
    const wx = this.tx + ax / this.tzoom
    const wy = this.ty + ay / this.tzoom
    let nz = this.tzoom * f
    // Deux plafonds, et l'ordre compte : le plafond du DOCUMENT d'abord (c'est
    // celui qui a un sens pour l'utilisateur et qui s'annonce), la borne
    // ARITHMÉTIQUE ensuite (elle n'est jamais atteinte quand l'autre mord).
    const plafond = Math.min(this.plafondZoom, MAX_ZOOM)
    this.buteeZoom = nz > plafond
    if (nz < MIN_ZOOM) nz = MIN_ZOOM
    else if (nz > plafond) nz = plafond
    this.tzoom = nz
    this.tx = wx - ax / nz
    this.ty = wy - ay / nz
  }

  /**
   * Tourne le canevas à un angle ABSOLU en gardant un point MONDE sous un point
   * ÉCRAN (T24). C'est le geste de rotation au complet : `setAngle` seul tourne
   * autour du CENTRE DE LA VUE, donc tourner autour du curseur, c'est cette
   * rotation-là PLUS la translation qui remet l'ancre à sa place.
   *
   * L'algèbre, qui est celle de `zoomAt` avec une autre inconnue :
   *
   *   écran(w) = C + R(a)·z·(w − c)      et on exige   écran(W) = P
   *   ⇒ R(a)·z·(W − c) = P − C
   *   ⇒ W − c = R(−a)·(P − C)/z
   *   ⇒ **c = W − R(−a)·(P − C)/z**
   *
   * et `R(−a)·(d)/z` est exactement `screenVecToWorld(d)` — d'où deux lignes et
   * pas une dérivation. La position se RÉSOUT à chaque appel au lieu de
   * s'accumuler : un geste de 400 mouvements ne dérive donc pas, il repose la
   * même équation 400 fois depuis l'ancre d'origine.
   *
   * 1:1 (cible ET valeur rendue) comme `panDirect` : un canevas qui continuerait
   * de tourner 90 ms après la main serait exactement la rupture de vitesse que
   * l'inertie du pan évite déjà.
   */
  setAngleAround(rad: number, px: number, py: number, wx: number, wy: number): void {
    this.setAngle(rad)
    const [ox, oy] = this.screenVecToWorld(px - this.viewW / 2, py - this.viewH / 2)
    this.x = this.tx = wx - ox
    this.y = this.ty = wy - oy
    this.dirty = true
  }

  /** Zoom 1:1 (pincement tactile) : cible ET valeur rendue. */
  zoomAtDirect(px: number, py: number, f: number): void {
    this.zoomAt(px, py, f)
    this.x = this.tx
    this.y = this.ty
    this.zoom = this.tzoom
    this.dirty = true
  }

  /**
   * Lâcher d'un pan : glisse amortie. Vitesse en px écran/ms (les deltas de
   * `panDirect` dérivés par l'appelant). Sous le seuil de lancement on écrit
   * quand même zéro : le lâcher d'un pan est aussi une SORTIE de la glisse.
   */
  startGlide(vx: number, vy: number): void {
    const v2 = vx * vx + vy * vy
    if (v2 < GLIDE_MIN_PX_MS * GLIDE_MIN_PX_MS) {
      this.gvx = 0
      this.gvy = 0
      return
    }
    const c = v2 > GLIDE_MAX_PX_MS * GLIDE_MAX_PX_MS ? GLIDE_MAX_PX_MS / Math.sqrt(v2) : 1
    this.gvx = vx * c
    this.gvy = vy * c
  }

  /** Toute nouvelle entrée reprend la main : arrêt NET, sans queue subpixel. */
  stopGlide(): void {
    this.gvx = 0
    this.gvy = 0
  }

  /**
   * Cadre un rectangle MONDE dans la fenêtre (tranche 12, « Ajuster à
   * l'écran »). Écrit les CIBLES seulement : le lissage exponentiel existant
   * fait le voyage, aucun code d'animation de plus. `marginPx` est une marge en
   * px ÉCRAN de chaque côté — l'unité de la fenêtre, jamais du monde (n°50) ;
   * c'est ce qui rend la marge constante à l'œil quel que soit le zoom obtenu.
   *
   * Le QUOI cadrer n'est pas ici : cette méthode ne connaît qu'un rectangle.
   * La politique (quels traits, quels calques) reste dans main.ts, où vit le
   * document.
   *
   * Rectangle d'aire nulle, ou fenêtre plus étroite que ses deux marges : on
   * CENTRE sans toucher au zoom. Le rapport y partirait à l'infini ou passerait
   * négatif — un cadrage qui explose est pire qu'un cadrage qui ne zoome pas.
   */
  fitTo(x0: number, y0: number, x1: number, y1: number, marginPx: number): void {
    this.tx = (x0 + x1) / 2
    this.ty = (y0 + y1) / 2
    const w = x1 - x0
    const h = y1 - y0
    const dispoW = this.viewW - 2 * marginPx
    const dispoH = this.viewH - 2 * marginPx
    if (w <= 0 || h <= 0 || dispoW <= 0 || dispoH <= 0) return
    // Sous rotation, le rectangle arrive à l'écran PENCHÉ : ce qu'il faut faire
    // tenir dans la fenêtre est l'étendue de son quad, pas ses côtés. À angle 0
    // les deux valent `w` et `h` au bit (`|w·1| + |h·0|`), donc le cadrage
    // validé ne bouge pas.
    const ew = Math.abs(w * this.cosA) + Math.abs(h * this.sinA)
    const eh = Math.abs(w * this.sinA) + Math.abs(h * this.cosA)
    // px écran / unité monde = un zoom, par définition de `screenToWorld`.
    const z = Math.min(dispoW / ew, dispoH / eh)
    // Le plafond du DOCUMENT s'applique ici aussi : cadrer une sélection d'un
    // millième de pixel de large demanderait un zoom que le rendu ne sait pas
    // tenir, et « Ajuster » y arriverait par la porte de derrière.
    const plafondFit = Math.min(this.plafondZoom, MAX_ZOOM)
    this.tzoom = z < MIN_ZOOM ? MIN_ZOOM : z > plafondFit ? plafondFit : z
  }

  /**
   * Le rectangle MONDE qui couvre la fenêtre, marge en unités MONDE (l'unité
   * qu'emploient déjà les appelants). Un seul endroit dérive cette grandeur,
   * parce qu'elle est le point d'entrée de TOUT le culling — chunks, tuiles,
   * candidats d'accrochage, remplissage de calque.
   *
   * À angle 0 : COURT-CIRCUIT, les quatre expressions d'avant mot pour mot.
   * Sous rotation la fenêtre est un quadrilatère penché en monde et on rend
   * l'AABB de ses quatre coins — **×2,03 de surface à 45°**, mesuré, ce qui est
   * exactement le mur n°6. Cette AABB reste la porte d'entrée de l'index
   * (c'est elle qui descend l'arbre), mais elle ne suffit plus à décider ce
   * qui est visible : `viewQuad` la raffine là où ça compte.
   */
  viewWorldBounds(marginWorld = 0): [number, number, number, number] {
    const hw = this.viewW / 2 / this.zoom
    const hh = this.viewH / 2 / this.zoom
    if (this.angle === 0) {
      return [this.x - hw - marginWorld, this.y - hh - marginWorld, this.x + hw + marginWorld, this.y + hh + marginWorld]
    }
    // Demi-étendues de l'AABB du quad : la projection des deux demi-axes de la
    // fenêtre sur chaque axe du monde, en valeur absolue.
    const ca = Math.abs(this.cosA)
    const sa = Math.abs(this.sinA)
    const ex = hw * ca + hh * sa + marginWorld
    const ey = hw * sa + hh * ca + marginWorld
    return [this.x - ex, this.y - ey, this.x + ex, this.y + ey]
  }

  /**
   * Le viewport comme QUADRILATÈRE, pour raffiner ce que `viewWorldBounds`
   * sur-requête (T23). Rend `null` à angle 0 — l'AABB est alors exacte, et un
   * filtre qui ne filtre rien ne doit pas exister : c'est ce `null` qui rend
   * le chemin d'avant la tranche littéralement inchangé, plutôt qu'un test qui
   * répondrait toujours vrai.
   */
  viewQuad(marginWorld = 0): ViewQuad | null {
    if (this.angle === 0) return null
    return {
      cx: this.x,
      cy: this.y,
      ux: this.cosA,
      uy: -this.sinA,
      vx: this.sinA,
      vy: this.cosA,
      hu: this.viewW / 2 / this.zoom + marginWorld,
      hv: this.viewH / 2 / this.zoom + marginWorld,
    }
  }

  /**
   * Le trajet inverse : le rectangle ÉCRAN qui englobe un rectangle MONDE.
   *
   * Deux coins opposés suffisaient tant que la projection était monotone en x
   * comme en y ; dès qu'elle tourne, ce sont les DEUX AUTRES coins qui
   * dépassent. On prend donc les quatre. À angle 0, `Math.min` de deux valeurs
   * ordonnées rend la plus petite au bit, donc le cadrage d'avant.
   *
   * `ChunkField.layout` répète ce calcul à la main plutôt que d'appeler ceci :
   * il tourne par entrée et par frame, et une allocation par appel y serait de
   * la pression GC dans le chemin chaud. Deux écritures, une seule règle.
   */
  worldRectToScreen(x0: number, y0: number, x1: number, y1: number): [number, number, number, number] {
    const ax = this.worldToScreenX(x0, y0)
    const bx = this.worldToScreenX(x1, y0)
    const cx = this.worldToScreenX(x1, y1)
    const dx = this.worldToScreenX(x0, y1)
    const ay = this.worldToScreenY(x0, y0)
    const by = this.worldToScreenY(x1, y0)
    const cy = this.worldToScreenY(x1, y1)
    const dy = this.worldToScreenY(x0, y1)
    return [
      Math.min(ax, bx, cx, dx),
      Math.min(ay, by, cy, dy),
      Math.max(ax, bx, cx, dx),
      Math.max(ay, by, cy, dy),
    ]
  }

  /** Interpolation exponentielle vers la cible. À appeler chaque frame. */
  update(dtMs: number): void {
    // Inertie : la glisse pousse le MÊME chemin que le pan (`panDirect`, cible
    // ET valeur rendue), donc le lâcher continue exactement à la vitesse qu'y
    // avait la main — un passage par la cible seule y ajouterait le lissage de
    // 90 ms, soit une rupture de vitesse au moment du relâché. Intégrale EXACTE
    // de v₀·e^(−t/τ) sur la frame : la trajectoire ne dépend pas du pas (60 ou
    // 120 Hz parcourent le même chemin) — MAIS seulement tant que `dtMs` dit la
    // vérité, et le ticker Pixi l'ÉCRÊTE à `maxElapsedMS` = 100 ms (minFPS 10,
    // défaut jamais surchargé ici). Après un hoquet plus long (GC, onglet
    // rendu), la glisse est donc ÉTIRÉE dans le temps au lieu d'être rattrapée :
    // jamais de saut, et l'écart s'auto-corrige puisque la vitesse restante ne
    // dépend que de ce qui a été réellement intégré. Le sens conservateur est
    // voulu — mieux vaut une glisse qui a l'air de repartir qu'une caméra qui
    // téléporte.
    if (this.gvx !== 0 || this.gvy !== 0) {
      const k = Math.exp(-dtMs / GLIDE_TAU_MS)
      const d = GLIDE_TAU_MS * (1 - k)
      // `d === 0` (dt nul) : rien à parcourir, et salir la caméra pour un
      // déplacement nul ferait travailler refreshVisible + layout pour rien.
      if (d !== 0) this.panDirect(this.gvx * d, this.gvy * d)
      this.gvx *= k
      this.gvy *= k
      // Arrêt NET : une exponentielle ne s'annule jamais, et sans ce seuil la
      // caméra dériverait en subpixel pour la session en marquant `dirty` à
      // chaque frame (refreshVisible + layout pour rien).
      if (this.gvx * this.gvx + this.gvy * this.gvy < GLIDE_STOP_PX_MS * GLIDE_STOP_PX_MS) {
        this.gvx = 0
        this.gvy = 0
      }
    }
    if (this.x === this.tx && this.y === this.ty && this.zoom === this.tzoom) return
    const a = 1 - Math.exp(-dtMs / SMOOTH_TAU_MS)
    const lz = Math.log(this.zoom)
    const ltz = Math.log(this.tzoom)
    const nlz = lz + (ltz - lz) * a
    this.zoom = Math.exp(nlz)
    this.x += (this.tx - this.x) * a
    this.y += (this.ty - this.y) * a
    if (
      Math.abs(ltz - nlz) < 1e-5 &&
      Math.abs(this.tx - this.x) * this.zoom < 0.01 &&
      Math.abs(this.ty - this.y) * this.zoom < 0.01
    ) {
      this.x = this.tx
      this.y = this.ty
      this.zoom = this.tzoom
    }
    this.dirty = true
  }

  /**
   * Origine flottante : si le centre s'éloigne trop (en px écran cumulés),
   * ramène la caméra à 0 et retourne l'offset à soustraire de toutes les
   * origines de traits. Sinon retourne null.
   *
   * L'ANGLE N'Y PARAÎT PAS, et c'est une propriété, pas un oubli : le rebasage
   * translate le monde et la caméra du même offset, et la rotation commute avec
   * une translation commune (cf. la doctrine en tête de classe). Un rebasage
   * sous canevas tourné rend donc exactement la même image.
   */
  rebaseIfNeeded(): { dx: number; dy: number } | null {
    const m = Math.max(Math.abs(this.x), Math.abs(this.y), Math.abs(this.tx), Math.abs(this.ty))
    if (m * Math.max(this.zoom, this.tzoom) < REBASE_THRESHOLD) return null
    const dx = this.x
    const dy = this.y
    this.x = 0
    this.y = 0
    this.tx -= dx
    this.ty -= dy
    this.dirty = true
    return { dx, dy }
  }
}
