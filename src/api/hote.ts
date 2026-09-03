import type { BrushOptions } from '../tessellate'
import type { Camera } from '../camera'
import type { LayerStack } from '../layers'
import type { History, HistoryOp } from '../history'
import type { StrokeRec } from '../types'

/**
 * CE QUE LA FAÇADE DEMANDE À `main.ts` — et rien d'autre.
 *
 * Même motif que `RepereHote`, `ExportHote`, `TexteHote`, `RejeuHote` : le
 * moteur reste chez lui. C'est ce qui rend `src/api/` testable, remplaçable et
 * — surtout — incapable d'atteindre le chemin pointeur→pixel autrement que par
 * les portes énumérées ici.
 *
 * L'interface grandit tranche par tranche ; ce qui est ajouté plus tard est
 * marqué de sa tranche.
 */
export interface ApiHote {
  /* ─────────── T1 : le socle ─────────── */
  build: string
  /** Un geste RÉEL est-il en cours ? (`gestureActive()` de main.ts.) */
  gesteEnCours(): boolean
  camera: Camera
  stack: LayerStack
  history: History
  strokes: StrokeRec[]
  /** La frame courante est périmée. */
  repeindre(): void
  toast(msg: string): void

  /* ─────────── T2 : dessiner ─────────── */

  /**
   * POSE UN TRAIT. Le seul chemin d'écriture d'encre de la façade — `addStroke`
   * puis l'enrôlement dans les structures de rendu, exactement comme le relâché
   * du pinceau et la pose d'un bloc de texte (`enrolerTrait`, main.ts).
   *
   * Ne pousse RIEN dans l'historique : c'est l'appelant qui décide de l'op,
   * parce que lui seul sait si le trait fait partie d'un lot. Et n'invalide
   * NI tuile NI vignette : c'est `rafraichirEmprise`, une fois par pas.
   */
  poserTrait(o: {
    points: Float32Array
    ox: number
    oy: number
    drawZoom: number
    brosse: BrushOptions
    couleur: string
    alpha: number
    layerId: number
    nd: number
  }): number
  /** Le profil géométrique d'une brosse nommée (`tools.brushParams`). */
  profilBrosse(kind: string): { geo: BrushOptions; size: number; alpha: number }
  /**
   * Un repère par son id, ou `null` — **en lecture seule**.
   *
   * ⚠️ C'EST UN ALIAS DE L'ENTRÉE VIVANTE DU CARNET, pas une copie : l'hôte le
   * rend sans cloner, parce que cloner tout le carnet pour lire un champ serait
   * O(repères) à chaque résolution de cadre. Le prix de ce choix est que la
   * façade tient un pointeur sur l'état du moteur, et `Readonly` est ce qui
   * l'empêche de l'écrire — déplacer un repère par un `r.x = …` dans
   * `cadre.ts` aurait été accepté par le typecheck et n'aurait rien persisté,
   * donc le repère serait revenu à sa place au rechargement, sans que rien ne
   * le dise. Qui veut modifier passe par `src/reperes.ts`, qui seul sait quoi
   * persister.
   */
  repereParId(id: number): Readonly<{
    id: number; nom: string; x: number; y: number; zoom: number; angle: number; nd?: number
  }> | null
  /** Le calque courant. */
  calqueCourant(): number
  /** La garde des deux refus d'un calque (verrouillé, masqué), ou `null`. */
  refusDeCalque(layerId: number): string | null
  /** Ce trait doit être réécrit sur le disque. */
  marquerSale(id: number): void
  /**
   * L'UNION DES EMPRISES D'UN PAS : tuiles du champ lointain à recuire et
   * vignette du calque à refaire, en UN appel.
   *
   * ⚠️ UN APPEL PAR PAS, JAMAIS PAR TRAIT — `TileField.invalidate` abandonne le
   * job de cuisson en cours. Appelé soixante-quatre fois sur seize frames, il
   * relance puis retue la cuisson à chaque frame et aucune tuile ne finit.
   * `wx0..wy1` sont des unités MONDE du nœud où les traits sont nés.
   */
  rafraichirEmprise(e: { wx0: number; wy0: number; wx1: number; wy1: number; layerId: number }): void
  /**
   * LA BUTÉE DE ZOOM DU DOCUMENT et le zoom demandé, DANS LES MÊMES UNITÉS
   * (celles de la racine) — la conversion depuis le nœud `nd` appartient à
   * l'hôte, qui seul connaît la table des nœuds. Les comparer soi-même à
   * partir d'un `drawZoom` local serait le piège d'unité n°50.
   */
  buteeDeZoom(drawZoom: number, nd: number): { demande: number; butee: number }
}

/** Un profil de dessin complet, prêt pour `addStroke`. */
export interface ProfilTrait {
  brosse: BrushOptions
  couleur: string
  alpha: number
}

export type { BrushOptions, HistoryOp }
