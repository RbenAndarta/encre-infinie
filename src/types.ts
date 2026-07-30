import type { MeshSimple } from 'pixi.js'
import type { BrushOptions } from './tessellate'

export type BrushKind = 'pen' | 'paint' | 'tech' | 'highlight'

export interface StrokeRec {
  /** IDENTITÉ : numéro unique = index dans `strokes[]`, clef de persistance,
   * de l'index spatial, des slots de chunk. NE sert PLUS à l'ordre d'empilement
   * (voir `order`) — un trait DÉCOUPÉ garde son identité mais reçoit un `order`
   * hérité du parent. */
  id: number
  /** ORDRE D'EMPILEMENT (moteur-ordre) : clé flottante qui pilote profondeur,
   * zIndex, portée de gomme, contiguïté de recuisson — DÉCOUPLÉE de l'`id`.
   * À la création : `order = id`. À la DÉCOUPE : les morceaux héritent
   * `order = parent.order + ε·i` (ils se glissent dans le créneau du parent →
   * empilement et gomme préservés). Un trait plus récent a un `order` plus grand
   * (devant) ; une gomme n'efface que les `order` INFÉRIEURS au sien.
   *
   * CONTRAT NUMÉRIQUE (Temps 2) : positif, multiple de `1/ORDER_UNIT`, borné
   * par `ORDER_MAX` — c'est ce qui garde le tri d'empilement des tuiles en tri
   * par base sur clé entière (chemin budgété, 60 000 traits). Détail, mesures
   * et repli explicite : `src/order.ts`. */
  order: number
  /** Calque d'appartenance (vague 3) — l'empilement inter-calques prime. */
  layerId: number
  /** Mesh monté, ou null si le trait est hors vue (dormant). */
  mesh: MeshSimple | null
  /** Effacé (gomme/lasso) mais conservé pour l'undo illimité. */
  deleted: boolean
  /** Trait de GOMME PIXEL (vague 3B) : couleur (0,0,0,0) mais écrit sa
   * profondeur — les traits plus anciens du calque sont rejetés au depth
   * test là où il passe. Vectoriel, valable à tout zoom. */
  erase: boolean
  /** Tracé sous ALPHA LOCK (vague 3B.2) : blend (DST_ALPHA, 1−αs) — ne
   * peint que là où le calque a déjà de l'encre. Capturé au tracé. */
  alphaLocked: boolean
  /** Translucidité uniforme (surligneur) — 1 = opaque. */
  alpha: number
  /** Origine monde (f64, relative à l'origine flottante). */
  originX: number
  originY: number
  drawZoom: number
  locked: boolean
  tessAtZoom: number
  /** triplets x, y, pression en px « écran de dessin », relatifs au premier point. */
  points: Float32Array
  brush: BrushOptions
  color: string
  /** TEINTE DE SÉLECTION (vague 6 T1) — couleur de RENDU tant que le trait est
   * sélectionné, `null` sinon. Ce n'est PAS une seconde couleur de document :
   * `color` reste la vérité, rien ici n'est persisté, et un seul site l'écrit
   * (`tintSelected`) contre deux qui l'effacent — `untintSelected`, par où
   * passent la désélection en bloc, l'Automatic et les booléens, et
   * `removeStroke` au point de SORTIE du trait (les deux seuls endroits qui
   * sortent un trait de `selected`).
   *
   * Elle vit sur le trait et non dans un appel de repeinte parce que la couleur
   * d'un chunk est reconstruite depuis le DOCUMENT à chaque cuisson ET à chaque
   * recuisson de LOD (`packColor(s.selTint ?? s.color, s.alpha)`, deux sites de
   * `chunkfield.ts`). Une teinte posée par repeinte seule se défaisait donc
   * toute seule au premier changement de zoom — mesuré avant ce diff : écart
   * ramené à 0 sur les quatre encres du banc après un aller-retour (leçon
   * n°66, le même piège que les deux constructeurs d'options de tessellation). */
  selTint: string | null
  /** BBox locale des centres (px de dessin). */
  minX: number
  minY: number
  maxX: number
  maxY: number
  /** BBox monde (marge de rayon incluse) + taille — pour l'index spatial. */
  wx0: number
  wy0: number
  wx1: number
  wy1: number
  wSize: number
  /** Marquage de visibilité de la passe courante. */
  epoch: number
  queued: boolean
  /** Déplacement au lasso EN COURS (3C) : le trait quitte le champ de
   * chunks le temps du geste et vit sur un mesh individuel qui suit la
   * pointe. Sans ça, chaque pointermove le retirait/réinsérait dans le
   * chunk avec un fondu de naissance qui redémarre → invisible pendant
   * tout le déplacement (« la sélection est vide », retour Reda). */
  dragging: boolean
  /** DÉCOUPE DIFFÉRÉE (moteur-ordre point 7) : ce trait est le PARENT d'une
   * découpe EN ATTENTE — le lasso l'a trouvé à cheval mais n'a rien muté. Il
   * quitte le champ de chunks (comme `dragging`) et son rendu est assuré par
   * un mesh d'aperçu PAR TRONÇON (`previewMeshes` dans main.ts : `mesh` n'en
   * porte qu'un). Même discipline que `dragging` : aucune branche de montage
   * ne doit le remettre en file, et le fondu de naissance ne le concerne
   * jamais (il ne fait pas son apparition, il était déjà là — leçon n°47). */
  previewSplit: boolean
}
