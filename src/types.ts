import type { MeshSimple } from 'pixi.js'
import type { BrushOptions } from './tessellate'

export type BrushKind = 'pen' | 'paint' | 'tech' | 'highlight'

export interface StrokeRec {
  /** Numéro de création — fait foi pour l'ordre d'empilement, toujours. */
  id: number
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
  /** Teinte de SÉLECTION (3F) : quand vrai, le trait est CUIT à 45 % de son
   * alpha (retour visuel « sélectionné »). Lu à la cuisson pour survivre aux
   * recuissons budgétées — un simple recolor du slot GPU ne suffit pas pour un
   * trait NEUF (l'ajout au champ est différé : le recolor immédiat ne trouve
   * pas encore l'entrée, et toute recuisson repartirait de s.alpha plein). */
  selTint: boolean
}
