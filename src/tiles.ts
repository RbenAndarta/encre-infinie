import { Container, Geometry, GlProgram, Graphics, Mesh, RenderTarget, RenderTexture, Shader, Sprite, State, type Renderer } from 'pixi.js'
import { packRgb } from './chunks'
import { opaciteMoyenne } from './couverture/opacite'
import { grainFrame, grainTexture } from './grain'
import type { AplatRec, ImageRec, StrokeRec } from './types'
import { trianglesAplat } from './aplat-rendu'
import { coteNiveau, dessinerImage, MailleImage, type NiveauDessin, type PosteImage, type StencilImage } from './images/rendu'
import { poseImageVide, type VueImage } from './images/geometrie'
import { dessinerDegrade, PosteDegrade, prechaufferDegrade } from './degrade/maillage'
import { moyennePeinture, peintureOpaque, type PeintureDegrade } from './degrade/peinture'
import type { SpatialIndex, SpatialCursor } from './spatial'
import type { Camera } from './camera'
import { plancherVerrouDe, rangEre, rangSous, sortIdsByLayerThenOrder } from './order'

/**
 * Champ lointain en tuiles raster (le « secret » des millions de traits) :
 * quand la vue contient trop de traits pour des meshes individuels, on rend
 * des tuiles 512² par niveau de zoom (pyramide façon carte), cuites à la
 * demande avec un budget par frame, cachées en LRU. Les traits y sont rendus
 * en rubans simplifiés — à ces échelles un trait fait quelques pixels.
 *
 * Tranche D (continuum de LOD, docs/moteur-millions.md §2.6) : les tuiles
 * sont OPAQUES (fond papier) et servent de base raster sous les chunks
 * vectoriels. Toute tuile manquante est couverte par sa relève HIÉRARCHIQUE
 * (ancêtre le plus proche, descendants directs) — jamais par une tuile
 * arbitraire — et toute apparition/retrait est FONDUE. Une zone froide se
 * charge donc comme une mise au point (net remplace flou), sans flash.
 */

const TILE_PX = 512

/**
 * LA CLÉ D'UNE TUILE (A99 a1) — `nd` : le nœud dont elle porte l'encre, dans SES
 * unités. La racine garde la clé d'avant, mot pour mot (`L:tx:ty`) : rien ne
 * change pour elle, au bit. Un autre nœud préfixe la sienne — deux grilles de
 * deux nœuds sont dans des unités incomparables (n°50), leurs indices ne doivent
 * jamais se rencontrer dans le cache.
 */
function cleTuile(nd: number, level: number, tx: number, ty: number): string {
  return nd === 0 ? `${level}:${tx}:${ty}` : `${nd}:${level}:${tx}:${ty}`
}
const MAX_TILES = 128
/**
 * Suréchantillonnage Retina : le niveau de la pyramide est décalé pour
 * qu'un texel de tuile ≈ un pixel MACHINE (et plus un pixel CSS) — sans ça,
 * la base raster est floue/crénelée ×2 sur l'écran cible.
 */
const TILE_OVERSAMPLE = Math.min(2, Math.max(1, Math.round(globalThis.devicePixelRatio || 1)))
/** Segments (quads) ajoutés à la cuisson par frame (vue globale réactive). */
const BAKE_BUDGET = 8000
/** Items de quadtree visités par frame pendant la phase de collecte. */
const COLLECT_BUDGET = 30000
/** Traits max par tuile (les plus petits sont déjà filtrés par minWorldSize). */
const MAX_STROKES_PER_TILE = 60000
/**
 * Relève par ANCÊTRE bornée à 2 niveaux (×4) : au-delà, la tuile agrandie
 * (sous-échantillonnée + compensée en largeur) montre des traits qui
 * n'existent pas à cette échelle — les « traits parasites » de Reda.
 * Mieux vaut le papier + l'émergence des chunks (validée) qu'un mensonge.
 */
const MAX_ANCESTOR_LEVELS = 2
/**
 * Relève par DESCENDANTS jusqu'à 8 niveaux : contenu réel PLUS fin que la
 * vue (jamais de fantôme), en patchwork pendant la cuisson du dézoom.
 */
const MAX_DESCENDANT_LEVELS = 8
/** Fondus des tuiles — jamais d'apparition/retrait binaire. */
const FADE_IN_MS = 150
const FADE_OUT_MS = 220

interface Tile {
  key: string
  /** Le nœud dont la tuile porte l'encre (A99) ; ses `tx/ty` sont dans SES unités. */
  nd: number
  level: number
  tx: number
  ty: number
  texture: RenderTexture
  sprite: Sprite
  lastUsed: number
  /** Opacité courante du fondu (0 → 1 voulu, → 0 retiré). */
  alpha: number
  /** Précuite d'un vol et TENUE à alpha 1 à la dernière frame (A36) — pour
   * voir la SORTIE de cet état : une tuile tenue mais pas montrée ne doit pas
   * repartir en fondu de sortie depuis 1 (cf. la boucle des fondus). */
  tenue: boolean
  /** À RECUIRE sans tomber (calque-image T4, `rafraichir`) : 0 non ; 1 un niveau
   * d'image plus fin que celui qu'elle porte est arrivé ; 2 une image lui MANQUE
   * (cuite avant son premier niveau) — comptée MANQUANTE pour la priorité et la
   * cuisson accélérée (garde T4, 2 : la maille est cachée, la photo n'est nulle
   * part). Elle reste voulue, affichée et COUVRANTE ; la recuisson la remplace en
   * place (`finishBake`). */
  perimee: 0 | 1 | 2
}

/**
 * PASSES D'IMAGE PAR `update` (garde T4, 1) : le budget de la cuisson est du temps
 * CPU, et une passe d'image (512², marquage compris) coûte au GPU ce que le CPU ne
 * voit pas (n°232). Une tuile qui porte vingt photos en lançait vingt fois deux
 * dans la même frame, boucle accélérée comprise. Au-delà, la cuisson s'arrête là
 * et reprend à l'image suivante à la frame d'après.
 */
const PASSES_IMAGE_FRAME = 2

/**
 * LES DÉGRADÉS D'UNE TUILE (G2a, spec § 3.6) : au plus `PASSES_DEGRADE_TUILE`
 * passes hors lot par tuile — les suivants s'écrivent DANS le lot à leur couleur
 * moyenne, comptés (`degradesMoyens`) : jamais une passe par valeur sans plafond
 * (leçon n°171). Un dégradé dont l'empreinte dans la tuile fait moins de
 * `DEGRADE_PETIT_PX` px y va aussi (masse perçue, leçon n°14). Par FRAME, ses passes
 * entrent dans le budget des images (`PASSES_IMAGE_FRAME`, PARTAGÉ — décision du
 * lead, 08/11 : un seul budget GPU hors lot).
 */
const PASSES_DEGRADE_TUILE = 32
const DEGRADE_PETIT_PX = 16

/** Contre-preuves de banc du dégradé en tuile (`banc:degrade-lointain`). */
export interface SabotageDegradesTuile {
  /** La passe hors lot coupée : le dégradé cuit UNI au premier arrêt (l'avant-G2a). */
  tuileSansDegrade: boolean
  /** Aucun état de stencil : le dégradé déborde sa base (écrêtage) et l'encre (Alpha Lock). */
  tuileSansStencil: boolean
  /** Aucune profondeur de rang : une gomme plus récente ne le mord plus. */
  tuileSansProfondeur: boolean
  /** Le plafond de passes par tuile levé. */
  tuileSansPlafond: boolean
  /** La moyenne gardée par PEINTURE seule (l'avant de la garde G2a) : une
   * transformation laisse la couleur de l'ancienne géométrie. */
  moyenneParPeinture: boolean
}

/** Le niveau qu'une tuile écrit pour une image (`HoteTuiles.niveauImage`) : le
 * niveau AFFICHÉ de la résidence et son côté (`Infinity` pour le damier d'une
 * photo manquante — rien de plus fin n'arrivera). */
export interface NiveauImageTuile extends NiveauDessin {
  readonly cote: number
}

/** CONTRE-PREUVES de banc des images en tuile (`main.ts`, `sabotageImage`). */
export interface SabotageImagesTuile {
  /** L'image n'est pas cuite (le chemin d'avant T4 : la photo disparaît). */
  readonly tuileSansImage: boolean
  /** L'image ne MARQUE pas le stencil (écrêtage, Alpha Lock sur une photo). */
  readonly tuileSansMarque: boolean
  /** L'image est écrite sans profondeur (une gomme plus récente ne la mord plus). */
  readonly tuileSansProfondeur: boolean
  /** L'arrivée d'un niveau ne fait rien recuire (la tuile garde la vignette). */
  readonly tuileSansRecuisson: boolean
  /** L'arrivée d'un niveau INVALIDE la tuile (elle tombe : relève, trou). */
  readonly tuileRecuissonDure: boolean
  /** Aucun plafond de passes d'image par `update` (`PASSES_IMAGE_FRAME`). */
  readonly tuileSansPlafond: boolean
  /** T7 : le plafond tient AUSSI pendant le drain d'une capture (l'ancienne dette). */
  readonly capturePlafonnee: boolean
  /** T7 (garde passe 2) : la capture éteint et laisse évincer les tuiles de l'ÉCRAN. */
  readonly captureEteintEcran: boolean
  /** T7 (garde passe 4) : la capture protège le VISIBLE (et pas ce que l'écran
   * veut) — les restes à alpha 1 de la capture d'avant s'accumulent sans frame. */
  readonly captureProtegeVisible: boolean
}

/**
 * UN LOT DE TUILE = DES TRAITS DANS L'ORDRE, COULEUR PAR SOMMET (constat A31).
 *
 * Les lots étaient PAR COULEUR : un `MeshSimple` et une passe `render` par
 * couleur distincte de la tuile. Sur une vraie peinture (une couleur par trait)
 * une tuile coûtait des milliers de passes, et chaque passe à racine NEUVE
 * laissait derrière elle un batcher Pixi à vie (`BatcherPipe` en garde un par
 * jeu d'instructions, jamais libéré) avec ses tampons GPU, plus deux tableaux
 * de 16 Ko par couleur. Mesuré (`banc:peinture-dense`, 24 000 traits à 24 001
 * couleurs, Air, Chrome visible) : 7 424 passes pour une tuile, 59 748 tampons
 * GPU nés de la cuisson ×1 et 0 détruit, +1 085 Mo de tas JS, 10 s jusqu'à la
 * couverture, 30 images/s pendant. Et regrouper par couleur cassait
 * l'EMPILEMENT : tous les traits d'une couleur rendus avant ceux de la
 * suivante, donc un trait récent passait SOUS un ancien dès que sa couleur
 * était apparue plus tôt dans la tuile (leçon n°12).
 *
 * Désormais la couleur est un attribut de SOMMET, au format des chunks
 * (`aColor` rgba8 `unorm8x4` par `packRgb`, `aGrain` `unorm8x2`), et les quads
 * s'écrivent dans l'ordre (calque, order) du tri : un lot suit l'empilement par
 * construction.
 *
 * LA MÉMOIRE EST CELLE D'UN SEUL LOT, quelle que soit la densité de la tuile
 * (garde A31) : un lot de capacité FIXE (`LOT_SOMMETS`), alloué une fois pour
 * le champ, RENDU dès qu'il est plein puis remis à zéro — la phase de
 * génération le remplit, le vide dans la texture de la tuile, recommence. Une
 * première version gardait tous les lots d'une tuile jusqu'au rendu final, à
 * croissance ×2 : ~2,5 Mo par lot de 65 536 sommets, 274 lots coexistant sur
 * la tuile la plus dense (×1,8 l'ancien lot unique d'une tuile monochrome).
 */
interface TileBatch {
  pos: Float32Array
  /** rgba8 prémultiplié par sommet (`packRgb`), à l'opacité trait × calque du
   * trait (A44, 2e moitié — plus un pré-mélange vers le fond). */
  col: Uint32Array
  /** GRAIN et PROFONDEUR par sommet, en `unorm16x2` (garde A32, R1) :
   * - x = le GRAIN (8.9), l'octet des chunks (`Chunk.append`) × 257 — même
   *   valeur normalisée à l'octet près (g × 257 / 65 535 = g / 255), donc la
   *   même matière de près et de loin ;
   * - y = la PROFONDEUR (A32), en z de clip : celle du RANG du trait
   *   (`BakeJob.prof`) dans une tuile à profondeur, 0 sinon — exactement le z
   *   d'avant, profondeur inutilisée.
   * La profondeur avait son propre tampon `float32` (A32), écrit pour TOUTE
   * tuile : 18 octets par sommet au lieu de 14. Logée ici, elle en coûte 16. */
  grain: Uint16Array
  /** Uint16 : la capacité (`LOT_SOMMETS`) tient dans 16 bits, SOUS l'index de
   * redémarrage 0xFFFF (cf. `LOT_SOMMETS`). */
  idx: Uint16Array
  /** Sommets écrits. */
  vN: number
  idxN: number
  /** Couleur, grain (×257) et profondeur (unorm16) du trait EN COURS
   * d'écriture : `appendStroke` les pose avant ses quads, `pushQuad` les
   * recopie sur chaque sommet. */
  couleur: number
  grainMot: number
  profondeur: number
}

/**
 * Capacité FIXE d'un lot : 65 532 sommets, soit 16 383 quads et ~1,2 Mo de
 * tableaux (16 octets par sommet + les index). Un lot plein fait une passe ;
 * une tuile en fait autant qu'il faut de lots pour sa géométrie (1 pour une
 * tuile ordinaire de la vue d'ensemble), jamais une par couleur. Un lot ne
 * DÉBORDE jamais : il est rendu avant le
 * trait qui ne tiendrait pas, et un trait plus gros qu'un lot entier est coupé
 * entre deux passes — identique au pixel, ses quads sont opaques, d'une seule
 * couleur, et rendus dans l'ordre.
 *
 * ⚠️ 65 532 ET PAS 65 536 : les index sont en Uint16, et WebGL 2 garde le
 * REDÉMARRAGE DE PRIMITIVE toujours actif, sur l'index fixe = le max du type
 * (0xFFFF). Un sommet d'index 65 535 n'est donc jamais dessiné : le dernier
 * triangle d'un lot plein de 65 536 sautait, en silence. Mesuré au banc (phase
 * D, `?seed=100000` au texel) : un texel manquant dans une tuile, là où le
 * tapis dense de la tuile lourde (phase E) le cachait. D'où le plus grand
 * multiple de 4 sous 65 535.
 */
const LOT_SOMMETS = (1 << 16) - 4

function newBatch(): TileBatch {
  return {
    pos: new Float32Array(LOT_SOMMETS * 2),
    col: new Uint32Array(LOT_SOMMETS),
    grain: new Uint16Array(LOT_SOMMETS * 2),
    idx: new Uint16Array((LOT_SOMMETS / 4) * 6),
    vN: 0,
    idxN: 0,
    couleur: 0,
    grainMot: 0,
    profondeur: 0,
  }
}

/** Écrit un quad. L'appelant a vérifié la place (`vN + 4 <= LOT_SOMMETS`). La
 * couleur, le grain ET la profondeur sont écrits sur chaque sommet, zéro
 * compris : le lot est réutilisé, rien n'y est supposé vierge. */
function pushQuad(
  b: TileBatch,
  x0: number, y0: number, x1: number, y1: number,
  x2: number, y2: number, x3: number, y3: number,
): void {
  const v = b.vN
  const p = b.pos
  let n = v * 2
  p[n++] = x0; p[n++] = y0
  p[n++] = x1; p[n++] = y1
  p[n++] = x2; p[n++] = y2
  p[n++] = x3; p[n++] = y3
  const c = b.col
  const k = b.couleur
  c[v] = k; c[v + 1] = k; c[v + 2] = k; c[v + 3] = k
  const g = b.grain
  const gr = b.grainMot
  const z = b.profondeur
  n = v * 2
  g[n++] = gr; g[n++] = z
  g[n++] = gr; g[n++] = z
  g[n++] = gr; g[n++] = z
  g[n++] = gr; g[n] = z
  b.vN = v + 4
  const idx = b.idx
  let m = b.idxN
  idx[m++] = v; idx[m++] = v + 1; idx[m++] = v + 2
  idx[m++] = v + 1; idx[m++] = v + 3; idx[m++] = v + 2
  b.idxN = m
}

/** Écrit un TRIANGLE (les aplats, T3) — le jumeau de `pushQuad` : couleur,
 * grain et profondeur du lot recopiés sur ses trois sommets. L'appelant a
 * vérifié la place (`vN + 3 <= LOT_SOMMETS`) ; les index d'un lot en portent
 * 1,5 par sommet, un triangle n'en prend qu'un par sommet. */
function pushTriangle(b: TileBatch, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): void {
  const v = b.vN
  const p = b.pos
  let n = v * 2
  p[n++] = x0; p[n++] = y0
  p[n++] = x1; p[n++] = y1
  p[n++] = x2; p[n] = y2
  const c = b.col
  const k = b.couleur
  c[v] = k; c[v + 1] = k; c[v + 2] = k
  const g = b.grain
  const gr = b.grainMot
  const z = b.profondeur
  n = v * 2
  g[n++] = gr; g[n++] = z
  g[n++] = gr; g[n++] = z
  g[n++] = gr; g[n] = z
  b.vN = v + 3
  const idx = b.idx
  let m = b.idxN
  idx[m++] = v; idx[m++] = v + 1; idx[m++] = v + 2
  b.idxN = m
}

/**
 * LE SHADER DES LOTS DE TUILE — celui des chunks (`chunks.ts`) sans ce qu'une
 * tuile n'a pas : ni fondu de naissance (la tuile a le sien, sur son sprite), ni
 * profondeur d'EMPILEMENT (l'ordre est celui des quads). La profondeur
 * (`aGrain.y`) ne sert qu'à la GOMME (A32), et seulement dans une tuile à
 * profondeur (`BakeJob.prof`) : ailleurs elle vaut 0, le z d'avant. La couleur
 * et la formule du grain sont les MÊMES, mot pour mot : leçon n°14, une couleur
 * perçue identique de près et de loin.
 *
 * Le repère du grain est celui de la tuile : sommets en px de TUILE, monde =
 * position / 2^niveau + origine de la tuile — `uGrainMonde` = (origine x,
 * origine y, 1 / 2^niveau), la même forme que `uGrainMonde` des chunks.
 *
 * (Commentaires en // dans le GLSL, et aucun backtick : ces sources vivent dans
 * des template literals — leçon n°86.)
 */
const TUILE_VERTEX_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 aPosition;
  in vec4 aColor;
  // x = grain, y = profondeur (unorm16 l'un et l'autre, cf. TileBatch.grain).
  in vec2 aGrain;
  out vec4 vColor;
  out float vGrain;
  // highp des deux côtés : une coordonnée monde dépasse vite ce que tient un fp16.
  out highp vec2 vMonde;

  uniform mat3 uProjectionMatrix;
  uniform mat3 uWorldTransformMatrix;
  uniform vec4 uWorldColorAlpha;
  uniform mat3 uTransformMatrix;
  uniform vec3 uGrainMonde;
  uniform float uGrainEchelle;

  void main() {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, aGrain.y, 1.0);
    vColor = aColor * uWorldColorAlpha;
    vGrain = aGrain.x;
    vMonde = (aPosition * uGrainMonde.z + uGrainMonde.xy) * uGrainEchelle;
  }
`

const TUILE_FRAGMENT_SRC = /* glsl */ `#version 300 es
  precision mediump float;
  in vec4 vColor;
  in float vGrain;
  in highp vec2 vMonde;
  uniform sampler2D uGrainTex;
  uniform vec3 uGrainPapier;
  out vec4 finalColor;

  void main() {
    // LE NEUTRE EST UN COURT-CIRCUIT (leçon n°76) : sans grain, aucun
    // prélèvement. Avec grain, la formule jumelle des chunks : la couleur va
    // vers le papier, l'alpha reste plein.
    if (vGrain > 0.0) {
      float g = texture(uGrainTex, vMonde).a;
      float f = mix(1.0, g, vGrain);
      // prémultiplié (A44) : le papier vers lequel le grain tire est à l'alpha du
      // trait — au bit pour un trait opaque (alpha 1), comme avant
      finalColor = vec4(mix(uGrainPapier * vColor.a, vColor.rgb, f), vColor.a);
    } else {
      finalColor = vColor;
    }
  }
`

/**
 * L'état GL posé avant le clear de la CIBLE À GOMME (A32) : `depthMask` vrai
 * (défaut de `State`). Le clear de profondeur du bind (`CLEAR.ALL`) ne porte que
 * sous un masque vrai, et Pixi ne pose ce masque que par DRAW : il reste tel que
 * le dernier draw l'a laissé — faux après un chunk alpha-locked (`chunkfield.ts`)
 * ou un aperçu qui ne grave pas (`main.ts`). La tuile suivante hériterait alors
 * de la profondeur de la précédente, et son encre serait rejetée. Même piège,
 * même garde que `ETAT_CAPTURE` dans `exporter.ts`. Depuis la leçon n°196, le
 * runner `prerender` de `main.ts` pose ce même état au début de CHAQUE
 * `render` : ce `set` est devenu un no-op (mêmes bits), gardé comme filet local.
 */
const ETAT_CLEAR_PROFONDEUR = new State()

/**
 * L'ÉCRÊTAGE ET L'ALPHA LOCK DANS LA TUILE (constat A44) — par le STENCIL de la
 * cible à profondeur, deux bits, et un ÉTAT DE STENCIL PAR LOT.
 *
 * De près, un calque ÉCRÊTÉ ne montre son encre que là où sa BASE en a (la base
 * rendue brute, gommes comprises, sans son opacité : `compose`, `clipTex`), et un
 * trait sous ALPHA LOCK ne dépose la sienne que là où SON calque en a déjà
 * (blend `alpha-lock`, `main.ts`). La tuile cuisait les deux en normal : l'écrêté
 * débordait de sa base, le trait verrouillé de l'encre (banc:tuiles-calques,
 * 197/255 et 219/255 d'écart). Elle n'a qu'une texture pour tous les calques, et
 * son fond est opaque : aucune couverture à lire dans l'alpha. D'où le stencil :
 *  - `BIT_BASE`   : l'encre de la base de la chaîne d'écrêtage EN COURS ;
 *  - l'ÉTIQUETTE D'ÈRE (ex-`BIT_PROPRE`, A62 B4) : l'encre du calque EN COURS,
 *    ère par ère, pour ses traits verrouillés.
 * Une encre ne MARQUE son bit que là où elle passe aussi la profondeur : sous une
 * gomme (posée en tête de la plage, `gommesEnTete`), l'encre plus ancienne est
 * rejetée et ne marque rien — la couverture est celle de l'encre RESTÉE, comme de
 * près. Un trait verrouillé ne marque rien (de près, il ne change pas l'alpha de
 * son calque) ; un calque écrêté ne touche pas `BIT_BASE`, donc deux écrêtés
 * empilés lisent la même base. Un bit se remet à zéro au début de la plage qui
 * va le marquer, et seulement s'il a déjà servi dans la tuile (`clear` de
 * stencil sous masque d'écriture : les autres bits tiennent).
 *
 * Le RÉGIME d'un lot (`REGIMES`) : comparaison, bits fixes de la référence,
 * masque lu, masque écrit, et si l'étiquette d'ère entre dans la référence (A62
 * B4) — l'écriture est un REPLACE de la référence sous le masque écrit, au seul
 * passage stencil ET profondeur. Le régime 0 est NEUTRE : stencil
 * éteint, exactement le lot d'avant (gommes, calques ordinaires).
 */
const BIT_BASE = 0x80
/**
 * L'ÉTIQUETTE D'ÈRE (A62 B4) — les 7 bits bas, ce qui était `BIT_PROPRE`.
 *
 * De près, le domaine d'un trait verrouillé n'est plus « toute l'encre de son
 * calque » mais l'encre des ères ≥ son PLANCHER DE VERROU (B2, B3 : le stencil des
 * RT de calque). La tuile fait de même : l'encre d'une ère marque, sous
 * `MASQUE_ERE` (REPLACE, au seul passage profondeur — une encre gommée ne marque
 * rien), le NOMBRE DE SEUILS de la plage qu'elle atteint, un trait verrouillé
 * teste le rang de SON seuil parmi eux (LEQUAL) — B4 bis, `gommesEnTete` : les
 * planchers fantômes n'y usent rien. Les ères se cuisent dans
 * l'ordre (`gommesEnTete`) : une ère plus récente, pas encore cuite, ne marque
 * rien ; plus récente et déjà cuite, elle recouvre le trait par la profondeur.
 *
 * Sans plancher de verrou, toutes les étiquettes valent 1 et le plancher 0 teste
 * « ≥ 1 » : exactement l'ancien `BIT_PROPRE` (« de l'encre de ce calque »).
 * `BIT_BASE` est passé au bit HAUT pour que le verrouillé dans un écrêté (régime
 * 7) reste UN test exact : `(BIT_BASE | L) ≤ stencil` sous masque plein ⇔ base
 * marquée ET étiquette ≥ L (sans la base, stencil < 0x80 ≤ la référence).
 *
 * 7 bits : 127 étiquettes, donc 127 seuils DISTINCTS portés par des traits
 * verrouillés vivants d'une tuile (natif compris) ; au-delà, l'étiquette est
 * plafonnée (domaine approché, jamais un repli) — la fusion qui poserait le 127e
 * plancher vivant est refusée (B6).
 */
const MASQUE_ERE = 0x7f
const ETIQUETTE_MAX = 0x7f
/** Le régime d'un lot : [comparaison (0 = toujours, 1 = égal, 2 = ≤ stencil),
 * bits fixes de la référence, masque lu, masque écrit, l'étiquette entre-t-elle
 * dans la référence]. */
const REGIMES: readonly (readonly [number, number, number, number, boolean])[] = [
  [0, 0, 0, 0, false], // 0 — neutre : jamais posé
  [0, BIT_BASE, 0, BIT_BASE, false], // 1 — encre d'une BASE
  [0, 0, 0, MASQUE_ERE, true], // 2 — encre d'un calque qui a des traits verrouillés : son étiquette
  [0, BIT_BASE, 0, 0xff, true], // 3 — les deux à la fois
  [2, 0, MASQUE_ERE, 0, true], // 4 — trait verrouillé : sur l'encre des ères ≥ son plancher
  [1, BIT_BASE, BIT_BASE, 0, false], // 5 — encre d'un ÉCRÊTÉ : sur l'encre de sa base
  [1, BIT_BASE, BIT_BASE, MASQUE_ERE, true], // 6 — écrêté qui a des verrouillés : sur la base, et marque son étiquette
  [2, BIT_BASE, 0xff, 0, true], // 7 — verrouillé dans un écrêté : sur la base ET les ères ≥ son plancher
]
/** `BakeJob.etat[i]` = régime (3 bits bas) | bits à remettre à zéro AVANT ce
 * trait (`RAZ_BASE`, `RAZ_ERE`), décalés de `ETAT_RAZ` (posés sur le premier trait
 * de la plage) | étiquette (7 bits), décalée de `ETAT_ETIQ`. */
const ETAT_REGIME = 7
const ETAT_RAZ = 3
const ETAT_ETIQ = 5
const RAZ_BASE = 1
const RAZ_ERE = 2
/** Le lot ne change pas d'état tant que régime ET étiquette sont les mêmes. */
const ETAT_CLE = ETAT_REGIME | (ETIQUETTE_MAX << ETAT_ETIQ)
/** Ce que la cuisson touche du moteur WebGL de Pixi hors de ses types d'union
 * (`Renderer` couvre aussi WebGPU ; l'app force WebGL). */
type MoteurGl = { gl?: WebGL2RenderingContext; stencil?: { resetState(): void } }

/**
 * L'ANCIENNE opacité des tuiles : couleur pré-mélangée vers le FOND de canvas
 * (papier par défaut). Exacte au-dessus du fond, FAUSSE au-dessus d'encre —
 * elle l'effaçait (A44, 2e moitié : l'opacité est désormais un alpha). Ne sert
 * plus qu'à la contre-preuve du banc (`sabotageFusion.premelange`).
 * `bg` = fond en entier 0xrrggbb.
 */
function mixToBg(hex: string, alpha: number, bg: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m || alpha >= 1) return hex
  const v = parseInt(m[1]!, 16)
  const mix = (c: number, p: number) => Math.round(c * alpha + p * (1 - alpha))
  const r = mix((v >> 16) & 255, (bg >> 16) & 255)
  const g = mix((v >> 8) & 255, (bg >> 8) & 255)
  const b = mix(v & 255, bg & 255)
  return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')
}

/**
 * LA DESTINATION D'UN VOL, EN TUILES (A36, P4 bis) — le niveau et la grille de
 * tuiles qui couvriront la vue d'ARRIVÉE, calculés UNE fois au lancement du vol
 * (`TileField.viser`) et passés à chaque `update` du vol. Unités : indices de
 * tuiles du niveau `L` (monde de RACINE — la seule que les tuiles connaissent).
 */
export interface TuilesVisees {
  readonly L: number
  readonly tx0: number
  readonly ty0: number
  readonly tx1: number
  readonly ty1: number
}

interface BakeJob {
  key: string
  /** Le nœud de la tuile en cuisson (A99) — cf. `Tile.nd`. */
  nd: number
  /** L'index de CE nœud : le curseur de collecte lui appartient (A99 a2). */
  index: SpatialIndex<StrokeRec>
  level: number
  tx: number
  ty: number
  /** Phase 1 : collecte incrémentale des ids (curseur quadtree résumable) —
   * jamais une pointe de ~100 ms sur un nuage d'un million de traits. */
  collect: SpatialCursor | null
  ids: number[]
  /** APLATS de la tuile (T3), relevés À PART pendant la collecte : ils
   * échappent au « 1 sur N » et rejoignent `ids` avant le tri. `null` tant
   * qu'aucun pas de collecte n'a tourné avec des aplats au document —
   * toujours, sur un document sans aplat. */
  aplats: number[] | null
  /** IMAGES de la tuile (calque-image T4), relevées à part comme les aplats : une
   * photo n'est jamais « 1 sur N ». `null` hors document à images. */
  images: number[] | null
  cursor: number
  /** Reprise DANS le trait `ids[cursor]` : prochain point à écrire, 0 = trait
   * pas commencé. Seul un trait plus gros qu'un lot entier est coupé (A31). */
  point: number
  /** Compensation de largeur (√stride) quand la tuile est sous-échantillonnée :
   * la masse d'encre perçue reste constante d'un niveau à l'autre. */
  widthBoost: number
  /** Phase 2 : la texture naît au DÉBUT de la génération, fond opaque compris,
   * et reçoit chaque lot dès qu'il est plein (clear:false), dans l'ordre. */
  texture: RenderTexture | null
  /** Fond posé dans `texture`. Distinct de sa création : une passe de fond qui
   * lève se rejoue sur la MÊME texture, jamais sur une seconde (garde A31). */
  fond: boolean
  /** GOMME (A32) : profondeur de `ids[i]` (unorm16, `TileBatch.grain` y),
   * dérivée de son rang dans le tri — `null` quand la tuile ne porte ni gomme,
   * ni écrêtage, ni trait verrouillé, et la cuisson est alors exactement celle
   * d'avant (cf. `gommesEnTete`). Non nulle : la tuile se cuit dans la cible à
   * profondeur et stencil (`cibleGomme`). */
  prof: Uint16Array | null
  /** ÉCRÊTAGE / ALPHA LOCK (A44, A62 B4) : état de stencil de `ids[i]`
   * (`ETAT_REGIME`, `ETAT_RAZ`, `ETAT_ETIQ`) — `null` sans écrêtage ni trait
   * verrouillé : aucun stencil. */
  etat: Uint16Array | null
  /** Régime ET étiquette des traits DANS le lot en cours (`ETAT_CLE` ; sens
   * seulement s'il n'est pas vide : reposé avant chaque trait écrit dans un lot
   * vide). */
  regimeLot: number
  /** Passes de dégradé hors lot déjà écrites dans CETTE tuile (G2a, plafond
   * `PASSES_DEGRADE_TUILE`). */
  passesDegrade: number
  /** Bits de stencil à remettre à zéro au rendu du lot en cours — cumulés tant
   * que le lot est vide (un trait écarté ne cuit rien mais sa remise à zéro
   * doit précéder le trait suivant), vidés dès qu'ils SONT remis à zéro, avant
   * le draw (cf. `renderLot`). */
  razLot: number
  /** La FUSION des traits du lot en cours (A44, 2e moitié) : `normal`, ou le mode
   * NATIF du calque (`multiply`, `screen`, `add`) — un lot ne mêle jamais deux
   * fusions (`processBake` le rend à la frontière). */
  fusionLot: FusionTuile
}

/** Les fusions qu'une tuile À PLAT sait écrire par l'état de blend GL (A44) : les
 * modes NATIFS, sans lecture du fond (`NATIVE_BLENDS`). Les autres — Superposition
 * et les modes non séparables — y restent approchés en Normal (limite nommée). */
type FusionTuile = 'normal' | 'multiply' | 'screen' | 'add'

export class TileField {
  readonly layer = new Container()
  /** Vrai quand toutes les tuiles du niveau courant sont cuites et affichées.
   * FAUX tant qu'aucune passe active ne l'a vérifié (A56) : à la naissance, après
   * `clear`, tuiles inactives — un « couvert » qu'aucune tuile ne porte fait
   * cacher les chunks sur du papier. */
  coverageComplete = false
  /**
   * PENDANT UN VOL (A36) : chaque case de la vue est couverte par une tuile
   * VOULUE et PLEINEMENT apparue — la sienne, ou un ancêtre à n'importe quel
   * niveau, même quand une tuile plus fine monte en fondu par-dessus. Le
   * ticker cache alors les chunks en vue dense comme si la couverture était
   * complète : la vue se rend comme toute vue dense couverte (tuiles seules,
   * floues puis nettes) au lieu de chunks à moitié montés sur le fond — c'est
   * « jamais de trou » (P4 bis) —, et c'est aussi elle qui tient la cadence
   * (mesuré sur la peinture de l'atelier : un dézoom lent ×1 695 → ×1
   * composait les 25 calques de tous les chunks montés en route, des frames à
   * 35 ms). Écrit à chaque `update` (faux hors vol) : il ne survit pas au vol.
   */
  couvertureVol = false
  /**
   * Tuiles CUITES depuis le chargement (vague 9, T1). Jumeau de
   * `Persistence.traitsEcrits`, et pour la même question : « une structure a-t-
   * elle MÉMORISÉ une couleur depuis cet instant ? » Une tuile fige la couleur
   * qu'elle a lue au moment de sa cuisson ; un aperçu d'ajustement, qui promet
   * de ne toucher ni au disque ni aux tuiles, doit pouvoir constater qu'une
   * cuisson est tombée pendant qu'il vivait — sinon l'annulation laisserait
   * dans le champ lointain des couleurs que le document n'a plus.
   *
   * Un compteur et non un journal : on teste l'EFFET, pas les causes.
   */
  cuissons = 0
  /** SONDE (banc A99) : les cuissons de tuiles de la RACINE seule — depuis a2, des
   * tuiles d'étage cuisent aussi, et le bilan des tuiles racine RETIRÉES
   * (Δcuissons racine − Δen cache racine) ne doit pas les compter. */
  cuissonsRacine = 0
  /** SONDES (T3) : tuiles collectées au-delà du plafond, donc échantillonnées
   * « 1 sur N » ; aplats collectés À PART (hors échantillonnage) — le banc
   * prouve par elles que la branche qu'il vise a tourné (leçon n°104). */
  echantillonnees = 0
  aplatsCollectes = 0
  /** SONDES (calque-image T4) : images collectées à part, ÉCRITES dans une tuile,
   * écrites sous la densité de leur tuile (niveau plus fin pas encore résident),
   * et recuissons douces demandées par l'arrivée d'un niveau (`rafraichir`). */
  imagesCollectees = 0
  imagesCuites = 0
  imagesCourtesCuites = 0
  rafraichissements = 0
  /** Passes d'image (marquage et couleur) du `update` en cours, et la plus
   * grande vue depuis la dernière lecture de banc (`passesImageMax`). */
  private passesImage = 0
  passesImageMax = 0
  /**
   * LA POSE DE CAPTURE (calque-image T7, dette de la garde T4) : posé par le drain
   * d'export (`drainerPourCapture`) autour de sa boucle, remis à faux dans son
   * `finally`. Le plafond `PASSES_IMAGE_FRAME` protège une FRAME peinte ; une
   * capture n'en peint aucune — plafonnée, une tuile qui porte vingt photos
   * demandait dix tours de la boucle du drain, sur son budget de temps.
   */
  capture = false
  /**
   * LA DENSITÉ DU FICHIER (garde T7, M2) — px machine par px CSS de la pose de
   * capture (`renderer.resolution` d'export), posée par le drain avec `capture`.
   * Une tuile d'écran se choisit sur `zoom × TILE_OVERSAMPLE` ; en capture, sur
   * `zoom × resolutionCapture` : sinon la photo préparée pour un export ×4 était
   * écrite à la densité de l'ÉCRAN dans la tuile, puis agrandie ×4 dans le
   * fichier. 0 : la densité d'écran (contre-preuve `tuileCaptureSansResolution`).
   */
  resolutionCapture = 0
  /**
   * LES TUILES QUE L'ÉCRAN VEUT, PROTÉGÉES PENDANT LES CAPTURES (garde T7, passes
   * 3 et 4) — et pas le VISIBLE : sans frame entre deux captures (rAF gelé,
   * onglet masqué, façade), les tuiles de la capture k restent à alpha 1 après la
   * repeinture d'entretien (dt 0) ; protéger le visible les gardait toutes, et le
   * cache gagnait ~120 tuiles par cadre, sans fin. `clockEcran` = l'horloge de la
   * dernière `update` d'ÉCRAN active : ses tuiles voulues y ont `lastUsed`. Le
   * Set (réutilisé) se refait quand cette horloge a bougé depuis la capture
   * d'avant, sinon il garde la suite (une capture peut réécrire `lastUsed`).
   */
  private protegees = new Set<string>()
  private clockEcran = -1
  private clockProtegees = -2
  /** Évictions faites par `finCapture` (sonde de banc). */
  evictionsCapture = 0

  /** Le drain d'export entre en capture, à la densité `resolution` (0 : l'écran). */
  debutCapture(resolution: number): void {
    const visible = this.sabotageImages.captureProtegeVisible
    if (visible || this.clockProtegees !== this.clockEcran) {
      this.protegees.clear()
      for (const t of this.tiles.values()) if (visible ? t.sprite.visible : t.lastUsed === this.clockEcran) this.protegees.add(t.key)
      this.clockProtegees = this.clockEcran
    }
    this.capture = true
    this.resolutionCapture = resolution
  }

  /** Le drain sort de capture : le cache revient à `MAX_TILES`, en évinçant
   * d'abord (LRU) ce que ni l'écran (protégées) ni CETTE capture (`lastUsed`
   * de sa dernière `update`) ne veulent — les restes des captures d'avant, même
   * encore à alpha 1, partent les premiers. */
  finCapture(): void {
    this.capture = false
    const visible = this.sabotageImages.captureProtegeVisible
    let n = 0
    while (this.tiles.size > MAX_TILES) {
      let pire: Tile | null = null
      for (const t of this.tiles.values()) {
        if (this.protegees.has(t.key) || t.lastUsed === this.clock || (visible && t.sprite.visible)) continue
        if (pire === null || t.lastUsed < pire.lastUsed) pire = t
      }
      if (pire === null) break
      this.dropTile(pire.key, pire)
      n++
    }
    if (n > 0) {
      this.evictionsCapture += n
      this.purgerCourtes()
    }
  }

  /** La grille de la DERNIÈRE pose dépassait la garde de 120 tuiles (garde T7, M2 :
   * à la densité d'un fichier ×N, une vue dense peut y arriver) — le refus de
   * l'export la nomme au lieu d'accuser une cuisson inachevée. */
  grilleTropVaste = false
  /** Tuiles du niveau courant, dans la vue, À RECUIRE (`perimee`, T4) — écrit par
   * chaque `update` actif. Le drain d'export attend qu'il retombe à 0 : une tuile
   * périmée COUVRE (elle porte l'ancien niveau d'une photo), une capture qui la
   * prendrait rendrait la photo floue (T7). */
  perimeesVues = 0
  /** Contre-preuves du dégradé en tuile (G2a ; `__encre.tiles.sabotageDegrades`). */
  sabotageDegrades: SabotageDegradesTuile = { tuileSansDegrade: false, tuileSansStencil: false, tuileSansProfondeur: false, tuileSansPlafond: false, moyenneParPeinture: false }
  /** Sondes de banc (G2a) : dégradés écrits hors lot ; écrits dans le lot à leur
   * couleur moyenne (petits et surplus du plafond) ; le plus de passes de dégradé
   * vu dans une tuile depuis la dernière remise à zéro (par le banc). */
  degradesCuits = 0
  degradesMoyens = 0
  passesDegradeTuileMax = 0
  /** Le poste des écritures de dégradé (`dessinerDegrade`), né au premier. */
  private posteDegrade: PosteDegrade | null = null
  /** La cible minuscule du préchauffage (4 × 4), une par contexte (n°170). */
  private cibleChaude: RenderTexture | null = null

  /**
   * LE PRÉCHAUFFAGE DES PROGRAMMES DU DÉGRADÉ (garde G2a) : appelé hors tâche par
   * `main.ts` à la PREMIÈRE naissance d'un dégradé au document (et à la restauration
   * du contexte s'il en compte un), jamais au démarrage. Après lui, la première
   * cuisson d'un dégradé dans une tuile ne paie plus la première liaison du programme.
   */
  prechaufferDegrades(): void {
    const poste = (this.posteDegrade ??= new PosteDegrade(this.renderer, this.racine))
    if (this.cibleChaude === null || this.cibleChaude.destroyed) this.cibleChaude = RenderTexture.create({ width: 4, height: 4 })
    prechaufferDegrade(poste, this.cibleChaude)
  }
  /** La couleur moyenne d'un aplat dégradé, gardée par PEINTURE ET par ANNEAUX (tous
   * deux immuables : une peinture ou une géométrie neuve est un objet neuf) — une
   * transformation réécrit les anneaux sous la MÊME peinture (garde G2a) : la zone
   * couvre une autre part de la rampe, la moyenne doit suivre. */
  private moyennes = new WeakMap<AplatRec, { p: PeintureDegrade; anneaux: Float32Array; hex: string; a: number }>()
  /** Contre-preuves de banc (posées par `main.ts`, `sabotageImage`). */
  sabotageImages: SabotageImagesTuile = {
    tuileSansImage: false, tuileSansMarque: false, tuileSansProfondeur: false, tuileSansRecuisson: false, tuileRecuissonDure: false,
    tuileSansPlafond: false, capturePlafonnee: false, captureEteintEcran: false, captureProtegeVisible: false,
  }
  /**
   * LES IMAGES ÉCRITES SOUS LA DENSITÉ DE LEUR TUILE (T4) : id → le plus petit
   * côté de niveau écrit faute de mieux. À l'arrivée d'un côté PLUS GRAND
   * (`imageArrivee`), les tuiles de son emprise se recuisent une fois ; une
   * arrivée plus petite (éviction vers la vignette, contexte restauré) ne touche
   * à rien — la tuile garde ses texels, meilleurs. Vidée par `clear`.
   */
  private imagesCourtes = new Map<number, number>()
  /** Lecture de banc : les images écrites sous la densité de leur tuile (id → côté). */
  get imagesEnSousDensite(): ReadonlyMap<number, number> {
    return this.imagesCourtes
  }
  /** L'écriture des images (`dessinerImage`) : la racine persistante des lots et
   * UNE maille, née à la première image cuite. */
  private posteImage: PosteImage | null = null
  private readonly poseImage = poseImageVide()
  /** Le repère d'une tuile vu comme un écran de `TILE_PX` px (`cuireImage`). */
  private readonly vueTuile: VueImage = { x: 0, y: 0, zoom: 1, cos: 1, sin: 0, w: TILE_PX, h: TILE_PX }
  private tiles = new Map<string, Tile>()
  private job: BakeJob | null = null
  /**
   * LE NŒUD DONT `update` SERT LES TUILES (A99) — la grille, la collecte et les
   * clés sont dans ses unités. Depuis a2, celui de la CAMÉRA, posé en tête de
   * chaque `update` : le champ lointain d'un étage cuit SON encre, dans SON repère
   * (`camera.poserVue`), là où il cuisait la racine vide à cet endroit et se
   * déclarait couvrant — l'écran blanc d'A99.
   */
  private ndVue = 0
  /** Le nœud servi à la dernière `update` (lu par `rendreImages` : une image n'est
   * retirée que si la tuile de CE nœud la porte — garde A99 a2-1, B1). */
  get noeudServi(): number {
    return this.ndVue
  }
  /** CONTRE-PREUVE du banc A99 a2 : les tuiles ne servent que la RACINE (l'avant-a2). */
  sabotageRacineSeule = false
  /** CONTRE-PREUVE du banc A99 a2 (B1′) : une photo d'étage ne retient plus la couverture. */
  sabotageImagesCouvertes = false

  /** CONTRE-PREUVE (banc A99 a1) : `invalidate` ignore le nœud de sa bbox (l'avant-a1). */
  sabotageNdIgnore = false

  /** SONDE (banc A99 a1) : les tuiles EN CACHE, par nœud — `[racine, autres]`. */
  enCache(): [number, number] {
    let r = 0
    for (const t of this.tiles.values()) if (t.nd === 0) r++
    return [r, this.tiles.size - r]
  }
  private clock = 0
  /**
   * RACINE PERSISTANTE de toutes les passes de cuisson (A31). Une passe dont la
   * racine est un objet NEUF fait naître un jeu d'instructions neuf, et Pixi
   * 8.19 lui attache un batcher qu'il ne libère JAMAIS (`BatcherPipe.
   * _batchersByInstructionSet`, lu au source) — avec ses tampons GPU dès qu'il
   * a servi (le fond de tuile est une `Graphics`, donc batchée). Une racine
   * unique = un seul jeu d'instructions, un seul batcher, réutilisés. Jamais
   * dans la scène ; jamais de propriété de rendu posée dessus (leçon n°38) ;
   * VIDE entre deux passes (chaque passe y accroche un enfant et le détruit).
   */
  private racine = new Container()
  /** Shader des lots (`TUILE_*_SRC`), UN pour toutes les cuissons : programme,
   * groupe de frame du grain et texture de grain sont partagés ; seul le repère
   * de la tuile change, écrit EN PLACE avant chaque passe (groupe non statique,
   * ré-uploadé à chaque liaison — même contrat que `Chunk.setRepere`). */
  private shader: Shader | null = null
  private repere = new Float32Array(3)
  /** LE lot (A31) : un seul, de capacité fixe, alloué à la première cuisson et
   * réutilisé par toutes — une cuisson à la fois. Rendu dès qu'il est plein,
   * puis remis à zéro : la mémoire de génération d'une tuile est celle d'UN lot,
   * quelle que soit sa densité. */
  private lot: TileBatch | null = null
  /**
   * CIBLE DES TUILES À GOMME (A32) : 512² avec un tampon de PROFONDEUR, que la
   * texture d'une tuile n'a pas (une `RenderTexture` nue n'en porte aucun, cf.
   * `layers.ts`). UNE pour le champ, allouée à la première tuile qui porte une
   * gomme (~2 Mo, couleur + profondeur) : la tuile s'y cuit, puis sa couleur est
   * COPIÉE dans sa propre texture (`finirCibleGomme`). Jamais une cible par
   * tuile : Pixi garde à vie le framebuffer de toute `RenderTarget` qu'on lui a
   * passée (`_gpuRenderTargetHash`, lu au source) — une par cuisson serait une
   * fuite de 1 Mo de profondeur par tuile (leçon n°170).
   *
   * Et son STENCIL (A44) : l'écrêtage et l'Alpha Lock s'y cuisent aussi. Le
   * tampon est le même (`_initStencil` attache un DEPTH24_STENCIL8 dès que
   * `depth` OU `stencil`) : aucun octet de plus — `stencil: true` DÉCLARE
   * l'exigence au lieu de la laisser tenir à ce détail (leçon n°52).
   */
  private cibleGomme: RenderTarget | null = null

  /** Échafaudages du tri par ère de `gommesEnTete` (A40) — réutilisés, jamais
   * une allocation par cuisson ; ils ne grandissent que vers la plus grosse
   * plage vue. `gommesEnTete` est synchrone : aucun partage entre deux appels. */
  private eresTampons: Uint32Array[] = [new Uint32Array(0), new Uint32Array(0), new Uint32Array(0), new Uint32Array(0), new Uint32Array(0), new Uint32Array(0)]
  private scratchEres(k: number, n: number): Uint32Array {
    if (this.eresTampons[k]!.length < n) this.eresTampons[k] = new Uint32Array(Math.max(n, this.eresTampons[k]!.length * 2))
    return this.eresTampons[k]!
  }

  constructor(
    private renderer: Renderer,
    /** L'index d'un nœud (A99 a2 : `indexFor` de main.ts) — `0` rend celui de la
     * racine, le même objet qu'avant. */
    private indexDe: (nd: number) => SpatialIndex<StrokeRec>,
    private strokes: StrokeRec[],
    /** `#rrggbb` → `0xrrggbb` (`teinteDe`, main.ts), sans allocation : la
     * couleur d'un trait devient un attribut de SOMMET (`packRgb`), jamais une
     * texture par couleur (constat A30 — une IOSurface par texture de canvas,
     * 16 384 au plus) ni une passe par couleur (A31). */
    private teinteFor: (color: string) => number,
    /** Vague 3 : les tuiles cuisent le document À PLAT — ordre (calque,
     * id), calques masqués sautés, opacité de calque en alpha. `fusion` (A44) :
     * les modes NATIFS (Produit, Écran, Ajout) se cuisent par l'état de blend,
     * les autres restent approximés en Normal (docs/vague3-calques.md §1.7).
     * `clipBase` (A44) : l'id de la
     * base d'un calque ÉCRÊTÉ (Solo compris : −1 sinon), l'écrêtage se cuit ;
     * `chaines` : l'époque des chaînes d'écrêtage (`LayerStack.chainesEpoque`).
     * `aplats` (T3) : le nombre d'APLATS vivants du document — zéro, la
     * collecte d'une tuile ne lit aucun trait (cf. `processBake`).
     * `planchers` (A40) : les planchers de gomme du calque, qui le découpent en
     * ères (`LayerStack.planchersDe`, vide hors calque fusionné sur de l'encre).
     * `images` (calque-image T4) : le nombre d'IMAGES vivantes — zéro, la collecte
     * n'en cherche aucune ; `niveauImage` : le niveau AFFICHÉ d'une image dans la
     * résidence (jamais une demande au-delà de sa vignette : une cuisson n'est
     * pas une frame vue, leçon n°233), `null` tant qu'elle n'en a aucun. */
    private layerInfo: {
      order(layerId: number): number
      alpha(layerId: number): number
      /** A44 : le mode de fusion du calque, tel que la pile le compose de près. */
      fusion(layerId: number): string
      clipBase(layerId: number): number
      chaines(): number
      aplats(): number
      images(): number
      /** A99 a2-1 (garde B1′/B1″) : une PHOTO que les tuiles du nœud `nd` (≠ racine) ne
       * portent pas — de lui ou de ses ancêtres — coupe-t-elle la vue ? (Calculé par
       * `refreshVisible`, chaque photo contre les bornes de SON nœud.) */
      imageNonPortee(nd: number): boolean
      niveauImage(rec: ImageRec): NiveauImageTuile | null
      /** G2a : cet aplat est-il un dégradé rendu par SON mesh (`degradeAuMesh`) ?
       * La tuile l'écrit alors hors lot (`cuireDegrade`) ; sinon (uni, fondu — dette
       * de G7), dans le lot, uni. Le prédicat de `main.ts`, jamais recopié (n°66). */
      degradeHorsLot(rec: AplatRec): boolean
      planchers(layerId: number): readonly number[]
      /** A62 B7 : le plancher d'écrêtage EFFECTIF d'un calque écrêté (0 : toute
       * sa base). */
      plancherClip(layerId: number): number
    },
  ) {
    this.layer.sortableChildren = true
  }

  /** La fusion de tuile d'un calque (A44) : son mode NATIF, ou Normal (Superposition
   * et les non séparables : limite nommée) ; Normal sous la contre-preuve. */
  private fusionTuile(layerId: number): FusionTuile {
    if (this.sabotageFusion.premelange) return 'normal'
    const f = this.layerInfo.fusion(layerId)
    return f === 'multiply' || f === 'screen' || f === 'add' ? f : 'normal'
  }

  /** CONTRE-PREUVES du banc (A44, 2e moitié) : `premelange`, l'ancien pré-mélange
   * vers le papier (traits opaques, toute fusion en Normal) ; `rubanSansProfondeur`,
   * le translucide cuit sans profondeur (ses joints se mélangent deux fois). */
  sabotageFusion = { premelange: false, rubanSansProfondeur: false }

  /** Lié une fois pour toutes : le tri d'empilement le reçoit à chaque cuisson
   * de tuile, on ne veut pas d'une closure neuve par cuisson. */
  private layerOrderOf = (layerId: number): number => this.layerInfo.order(layerId)

  /** Époque des chaînes d'écrêtage cuite dans les tuiles en place (A44, cf.
   * `update`). La pile naît sans écrêtage, à l'époque 0. */
  private chainesVues = 0

  /** Fond de canvas des tuiles (3B.2) : les cuissons futures l'utilisent —
   * l'appelant fait `clear()` pour recuire l'existant. Un fond MASQUÉ garde
   * sa couleur dans le champ lointain (approximation documentée : pas de
   * damier raster à cette échelle). (Plus de forme `#rrggbb` : son seul
   * lecteur était le ruban de gomme couleur du fond, retiré par A32.) */
  private bgInt = 0xf7f5f0
  setBackground(hex: string): void {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
    if (!m) return
    this.bgInt = parseInt(m[1]!, 16)
  }

  private static levelFor(zoom: number): number {
    return Math.max(-48, Math.min(48, Math.ceil(Math.log2(zoom * TILE_OVERSAMPLE))))
  }

  /**
   * LES TUILES DE LA VUE D'ARRIVÉE D'UN VOL (A36) — la même sélection que
   * `update` fera À L'ARRIVÉE (même `levelFor`, même rectangle de vue), pour que
   * les tuiles précuites pendant le vol soient EXACTEMENT celles qu'on voudra.
   * `(x0, y0, x1, y1)` : le rectangle monde (racine) de la vue d'arrivée,
   * `zoom` son zoom (racine). `null` quand la grille dépasse la garde d'`update`
   * (fenêtre géante) : on ne précuit pas ce qu'on n'afficherait pas.
   */
  viser(x0: number, y0: number, x1: number, y1: number, zoom: number): TuilesVisees | null {
    const L = TileField.levelFor(zoom)
    const w = TILE_PX / 2 ** L
    const v = { L, tx0: Math.floor(x0 / w), ty0: Math.floor(y0 / w), tx1: Math.floor(x1 / w), ty1: Math.floor(y1 / w) }
    if (![v.tx0, v.ty0, v.tx1, v.ty1].every(Number.isFinite)) return null
    // Indices NON COMPTABLES (≥ 2⁵², cf. la garde d'`update`) : la boucle des
    // tuiles visées gèlerait l'onglet — on ne vise rien, comme pour une
    // fenêtre géante.
    if (Math.max(Math.abs(v.tx0), Math.abs(v.tx1), Math.abs(v.ty0), Math.abs(v.ty1)) >= 2 ** 52) return null
    return (v.tx1 - v.tx0 + 1) * (v.ty1 - v.ty0 + 1) <= 120 ? v : null
  }

  /** Les tuiles visées manquantes au dernier `update` (banc : 0 = précuit). */
  precuitesManquantes = 0

  /**
   * COMPTEUR D'INVALIDATIONS — la sonde qui compte, elle, à tous les coups.
   *
   * `jobsAbandonnes` ne monte que si une cuisson était EN VOL au moment de
   * l'appel : à vue claire il reste à zéro, et un instrument qui répond zéro
   * quel que soit le défaut ne mesure rien. Celui-ci compte les APPELS, c'est-
   * à-dire exactement la grandeur en cause — un par trait ou un par pas.
   */
  invalidations = 0

  /**
   * LES ÉCOUTEURS DE L'INVALIDATION (moteur de brosses, D3′a) : les TUILES DE
   * CALQUE (`couverture/tuiles.ts`) cuisent elles aussi le document, et ce champ
   * reçoit déjà l'appel de TOUTE modification qui change l'image — une seconde
   * énumération des écrivains divergerait (leçon n°66). Appelés en tête de
   * `invalidate` / `clear`, et c'est tout : ce champ n'en dépend pas.
   * `ordre` (facultatif) : le plus petit `order` concerné, quand l'appelant le
   * sait (un trait NEUF) — ce champ-ci l'ignore.
   */
  surInvalidation: ((wx0: number, wy0: number, wx1: number, wy1: number, ordre: number) => void) | null = null
  surEffacement: (() => void) | null = null

  /**
   * Invalide les tuiles touchées par une bbox (nouveau trait).
   *
   * ⚠️ `nd` OBLIGATOIRE (A99 a1) : la bbox d'un objet est dans les unités de SON
   * nœud (×2³² par étage). Comparée à la grille d'un autre nœud — la racine,
   * jusqu'ici, pour tous les appels — elle invalidait des tuiles SANS RAPPORT et
   * abandonnait la cuisson en cours (n°50) ; aucune tuile ne porte d'ailleurs
   * l'encre d'un nœud ≠ 0 en a1. Un appel n'invalide donc que les tuiles de son
   * nœud, et seule la racine prévient les tuiles de calque (`surInvalidation` :
   * elles ne cuisent que la racine). Le compteur, lui, compte tous les APPELS.
   */
  invalidate(nd0: number, wx0: number, wy0: number, wx1: number, wy1: number, ordre = Number.NEGATIVE_INFINITY): void {
    // CONTRE-PREUVE du banc A99 a1 : l'avant-a1, toute bbox comparée à la racine
    const nd = this.sabotageNdIgnore ? 0 : nd0
    if (nd === 0) this.surInvalidation?.(wx0, wy0, wx1, wy1, ordre)
    this.invalidations++
    for (const [key, t] of this.tiles) {
      if (t.nd !== nd) continue
      const s = 2 ** t.level
      const w = TILE_PX / s
      if (t.tx * w <= wx1 && (t.tx + 1) * w >= wx0 && t.ty * w <= wy1 && (t.ty + 1) * w >= wy0) {
        this.dropTile(key, t)
      }
    }
    if (this.job === null || this.job.nd === nd) this.abandonJob() // au pire on recuit, c'est rare
    // les notes d'images trop petites ne parlent que de la racine (images de nœud :
    // pas de tuile, `imageArrivee`)
    if (nd === 0) this.purgerCourtes()
    // ⚠️ `coverageComplete` N'EST PAS remis à faux ici, et c'est un CHOIX (garde
    // A56) : une retouche en vue dense ferait alors réapparaître les chunks à la
    // frame suivante (le papier sous les tuiles abandonnées), un changement
    // visible que ce correctif-là n'a pas mesuré. La vérité revient à la
    // prochaine passe active, qui recompte la couverture.
  }

  /**
   * Tout recuit (fond, grain, calques, chargement…) — ou, avec `nd`, les seules
   * tuiles de ce nœud (A99 a1) : le RITE d'origine flottante ne déplace que la
   * grille de la RACINE (`clear(0)`). Les coordonnées locales d'un autre nœud n'y
   * bougent pas (A90 translate `(ox, oy)` de ses enfants, pas leur encre) : ses
   * tuiles restent justes. En a1 toutes les tuiles sont de la racine, et
   * `clear(0)` fait exactement `clear()`.
   */
  clear(nd?: number): void {
    if (nd === undefined || nd === 0) this.surEffacement?.()
    for (const [key, t] of this.tiles) if (nd === undefined || t.nd === nd) this.dropTile(key, t)
    if (nd === undefined || this.job === null || this.job.nd === nd) this.abandonJob()
    // Plus aucune tuile (du nœud servi) : rien ne couvre (A56, même classe que `!active`).
    if (nd === undefined || nd === this.ndVue) this.coverageComplete = false
    // Plus aucune tuile ne porte d'image écrite trop petite (racine seulement).
    if (nd === undefined || nd === 0) this.imagesCourtes.clear()
  }

  /**
   * UN NIVEAU D'IMAGE EST ARRIVÉ (calque-image T4 ; `main.ts`, `niveauImageArrive`)
   * — `cote` : le côté maintenant affiché (`Infinity` : photo devenue manquante,
   * le damier). Si une tuile l'a écrite PLUS PETITE faute de mieux, les tuiles de
   * son emprise se recuisent UNE fois, sans tomber (`rafraichir`) ; sinon rien.
   *
   * PAS DE BOUCLE (leçon n°33) : la cuisson ne DEMANDE rien au-delà de la vignette
   * (`niveauImage`) — un niveau haut n'arrive que parce que l'ÉCRAN l'a voulu
   * (`rendreImages`, sous le budget de la résidence). Arrivée → recuisson → la
   * cuisson relit le niveau affiché, ne redemande rien → plus d'arrivée, donc
   * plus de recuisson. Et une arrivée plus PETITE n'est pas une raison.
   */
  imageArrivee(rec: ImageRec, cote: number): void {
    const court = this.imagesCourtes.get(rec.id)
    if (court === undefined || cote <= court || this.sabotageImages.tuileSansRecuisson) return
    this.imagesCourtes.delete(rec.id)
    if (this.sabotageImages.tuileRecuissonDure) this.invalidate(0, rec.wx0, rec.wy0, rec.wx1, rec.wy1) // racine seulement (`imageArrivee`)
    else this.rafraichir(rec, court === 0 ? 2 : 1)
  }

  /**
   * LES NOTES `imagesCourtes` QUI NE DÉSIGNENT PLUS RIEN (garde T4, 4) : l'image
   * est morte, ou plus aucune tuile (ni la cuisson en cours) ne recoupe son
   * emprise — les tuiles qui la portaient sont tombées (`invalidate`, éviction).
   * O(notes × tuiles), deux petits nombres ; rien à faire sans note.
   */
  private purgerCourtes(): void {
    if (this.imagesCourtes.size === 0) return
    for (const id of this.imagesCourtes.keys()) {
      const r = this.strokes[id]
      let portee = false
      if (r !== undefined && !r.deleted) {
        const recoupe = (level: number, tx: number, ty: number): boolean => {
          const w = TILE_PX / 2 ** level
          return tx * w <= r.wx1 && (tx + 1) * w >= r.wx0 && ty * w <= r.wy1 && (ty + 1) * w >= r.wy0
        }
        if (this.job !== null && this.job.nd === 0 && recoupe(this.job.level, this.job.tx, this.job.ty)) portee = true
        else for (const t of this.tiles.values()) if (t.nd === 0 && recoupe(t.level, t.tx, t.ty)) { portee = true; break }
      }
      if (!portee) this.imagesCourtes.delete(id)
    }
  }

  /**
   * RECUISSON DOUCE d'une emprise monde (T4) : ses tuiles sont marquées PÉRIMÉES
   * mais RESTENT — voulues, affichées, couvrantes — jusqu'à ce que leur recuisson
   * les remplace en place (`finishBake`) : « net remplace flou », jamais de trou
   * (leçon n°13), jamais de fondu (rien n'apparaît, leçon n°47). `invalidate`, lui,
   * les fait tomber : la couverture repart, et en vue dense les chunks revenaient
   * une frame sur le papier. Une cuisson EN COURS n'est abandonnée que si elle a
   * DÉJÀ passé cette image (leçon n°28 : elle a écrit l'ancien niveau) ; plus
   * loin, elle écrira le nouveau — une rafale de vignettes ne la relance pas N
   * fois (garde T4, 3). `degre` : 2 si l'image MANQUAIT à la tuile.
   */
  rafraichir(rec: ImageRec, degre: 1 | 2): void {
    this.rafraichissements++
    for (const t of this.tiles.values()) {
      if (t.nd !== 0) continue // une image de nœud n'a pas de tuile (racine seulement)
      const w = TILE_PX / 2 ** t.level
      if (t.tx * w <= rec.wx1 && (t.tx + 1) * w >= rec.wx0 && t.ty * w <= rec.wy1 && (t.ty + 1) * w >= rec.wy0 && t.perimee < degre) t.perimee = degre
    }
    const j = this.job
    if (j !== null && j.nd === 0 && j.collect === null) {
      const k = j.ids.indexOf(rec.id)
      if (k >= 0 && k < j.cursor) this.abandonJob()
    }
  }

  /**
   * COMPTEUR DE CUISSONS TUÉES — une sonde, lue par le banc de la façade.
   *
   * Il existe parce que le défaut qu'il mesure est INVISIBLE autrement :
   * `invalidate` abandonne le job en cours, donc un appel par trait sur un lot
   * découpé relance puis retue la cuisson à chaque frame et aucune tuile ne
   * finit — sans erreur, sans frame perdue, juste une zone qui reste vide.
   * Une règle non comptée n'est qu'une intention (leçon n°104).
   */
  jobsAbandonnes = 0

  /** Abandonne le job de cuisson en libérant sa texture éventuelle. */
  private abandonJob(): void {
    if (!this.job) return
    this.jobsAbandonnes++
    this.job.texture?.destroy(true)
    this.job = null
  }

  private dropTile(key: string, t: Tile): void {
    this.layer.removeChild(t.sprite)
    t.sprite.destroy()
    t.texture.destroy(true)
    this.tiles.delete(key)
  }

  /** `allowAncestors` : la relève par ancêtre agrandi n'est légitime qu'en
   * mode dense — près de la frontière, ses traits sub-pixel cuits en
   * mini-carrés (plancher 0,9 px) agrandis ×2-4 deviennent de petits traits
   * fantômes qui s'évanouissent au fondu (retour Reda, zoom à froid). */
  /**
   * `enVol` / `visees` (A36, P4 bis) — PENDANT UN VOL ENTRE REPÈRES, et
   * seulement là (l'export et tout autre appelant gardent les défauts) :
   *  - en champ lointain (`allowAncestors`), la relève par ancêtre n'a plus de
   *    limite de niveaux : la vue défile à travers plusieurs niveaux de la
   *    pyramide par seconde, aucune tuile du niveau courant n'aurait le temps
   *    de cuire, et l'image basse résolution d'un ancêtre lointain (floue) vaut
   *    mieux que le fond. La borne de `MAX_ANCESTOR_LEVELS` protège l'image AU
   *    REPOS des fantômes agrandis (leçon n°31) — au repos, elle revient ;
   *  - la cuisson sert d'abord la vue d'ARRIVÉE (`visees`, tuile la plus proche
   *    du centre courant d'abord), et son travail n'est pas abandonné quand le
   *    niveau courant change (leçon n°28 : ce qui est abandonné ici, c'est le
   *    travail PÉRIMÉ — la destination ne l'est pas). Le niveau courant ne cuit
   *    qu'une fois la destination prête, et à son niveau seulement ;
   *  - les tuiles précuites sont tenues à pleine opacité, montrées seulement
   *    voulues (cf. la boucle des fondus).
   * À l'échelle de travail (pas de relève par ancêtre), `active` reste vrai
   * tout le vol pour la précuisson : les tuiles DÉJÀ CUITES du niveau courant
   * y sont donc voulues, comme pendant les 400 ms du continuum hors vol. En
   * mode composite l'accumulateur (base opaque) les couvre ; en mode DIRECT
   * (un seul calque neutre) elles restent visibles sous les chunks le temps du
   * vol — même régime que ce continuum, prolongé (m2, garde A36).
   */
  update(
    camera: Camera,
    active: boolean,
    allowAncestors: boolean,
    allowBake: boolean,
    dtMs: number,
    enVol = false,
    visees: TuilesVisees | null = null,
  ): void {
    this.clock++
    this.couvertureVol = false
    this.passesImage = 0
    // L'horloge de l'ÉCRAN (garde passe 4) : ce qu'une `update` d'écran active
    // voudra sera daté de ce `clock` — c'est ce que les captures protègent.
    if (!this.capture && active) this.clockEcran = this.clock
    // Réécrit par la branche qui compte les tuiles ; 0 dans toutes les autres
    // (grille trop vaste, tuiles inactives — garde T7, m2).
    this.perimeesVues = 0
    this.grilleTropVaste = false

    // UNE CHAÎNE D'ÉCRÊTAGE RECOMPOSÉE PAR LA STRUCTURE DE LA PILE (A44) : un
    // calque ajouté, supprimé, déplacé, restauré — ou annulé — peut changer la
    // base d'un écrêté sans toucher un trait, donc sans invalidation par bbox.
    // Une tuile cuite avant mentirait (leçon n°31) : tout recuit. L'époque ne
    // bouge que si la pile porte un écrêté (`LayerStack.chainesEpoque`) ; ici, une
    // comparaison d'entiers par frame.
    const chaines = this.layerInfo.chaines()
    if (chaines !== this.chainesVues) {
      this.chainesVues = chaines
      this.clear()
    }

    // LE NŒUD SERVI ET SA POSE (A99 a2). À la racine, les grandeurs d'avant, mot
    // pour mot (`camera.x/zoom`, `viewWorldBounds`) : rien ne change au bit. Dans
    // un étage, la vue de SON nœud (petite, exacte) et l'AABB de la fenêtre dans
    // ses unités — la même que `camera.bornesVue(nd, 0)`, calculée ici pour ne
    // pas réécrire les bornes que `refreshVisible` a posées.
    const nd = this.sabotageRacineSeule ? 0 : camera.node
    if (nd !== this.ndVue) {
      this.ndVue = nd
      // la couverture d'un AUTRE nœud ne dit rien de celui-ci (A56 : rien ne
      // couvre tant que la passe active n'a pas recompté)
      this.coverageComplete = false
      // la cuisson EN COURS du nœud quitté n'est plus voulue : abandonnée, elle
      // libère sa texture (garde a2-1, m1) — sinon elle finirait pour rien
      if (this.job !== null && this.job.nd !== nd) this.abandonJob()
    }
    // LA VISÉE D'UN VOL est en unités de RACINE (`viser`) : hors racine, ignorée
    // (le vol vers un étage précuira dans son nœud — tranche a3).
    if (nd !== 0) visees = null
    let vx: number
    let vy: number
    let vz: number
    let bornes: [number, number, number, number]
    if (nd === 0) {
      vx = camera.x
      vy = camera.y
      vz = camera.zoom
      bornes = camera.viewWorldBounds()
    } else {
      camera.poserVue(nd)
      vx = camera.vueX
      vy = camera.vueY
      vz = camera.vueZoom
      const hw = camera.viewW / 2 / vz
      const hh = camera.viewH / 2 / vz
      const ca = Math.abs(camera.cosA)
      const sa = Math.abs(camera.sinA)
      const ex = camera.angle === 0 ? hw : hw * ca + hh * sa
      const ey = camera.angle === 0 ? hh : hw * sa + hh * ca
      bornes = [vx - ex, vy - ey, vx + ex, vy + ey]
    }

    // --- sélection : les tuiles qui participent au continuum cette frame ---
    const wanted = new Set<string>()
    let bestWanted: { level: number; tx: number; ty: number; d: number } | null = null
    let absent = 0 // tuiles du niveau courant jamais cuites (candidates)
    let notReady = 0 // absentes OU pas finies d'apparaître (fondu en cours)

    if (active) {
      const L = TileField.levelFor(
        this.capture && this.resolutionCapture > 0 ? (vz * this.resolutionCapture) / TILE_OVERSAMPLE : vz,
      )
      const s = 2 ** L
      const w = TILE_PX / s
      // Le rectangle MONDE de la vue vient de la caméra (T22) : sous rotation,
      // c'est l'AABB du quad, donc plus de tuiles demandées aux coins — la
      // grille qui suit ne change pas d'une ligne, elle en couvre juste plus.
      const [wx0, wy0, wx1, wy1] = bornes
      const tx0 = Math.floor(wx0 / w)
      const ty0 = Math.floor(wy0 / w)
      const tx1 = Math.floor(wx1 / w)
      const ty1 = Math.floor(wy1 / w)

      // Relève hiérarchique : l'ancêtre CUIT le plus proche (flou mais
      // stable). Remplace l'ancien scan « toute tuile qui intersecte la
      // vue », dont la sélection instable faisait surgir/disparaître des
      // fantômes (les « traits parasites » de Reda).
      // En VOL (A36) : tous les niveaux plus grossiers présents dans le cache,
      // du plus proche au plus lointain — la liste des niveaux EXISTANTS, pour
      // ne pas sonder quarante clés vides par tuile manquante. Et l'ancêtre
      // rendu est le plus proche DÉJÀ PLEINEMENT APPARU (alpha 1), pas le
      // premier trouvé : une tuile d'un niveau intermédiaire cuite à une visite
      // d'avant, revenue à alpha 0, repart en fondu (150 ms) — le niveau change
      // toutes les ~9 frames, elle n'atteint jamais 1, et rendue seule elle
      // laissait la case « non couverte », donc les chunks seuls sur le papier
      // (garde A36, B3 : 1,1 s de vol sur 1,7 à 98-100 % de fond). Les plus
      // proches trouvés en chemin restent VOULUS : ils montent en fondu
      // PAR-DESSUS (`zIndex` = niveau), l'image s'affine sans jamais s'ouvrir.
      let niveauxVol: number[] | null = null
      if (enVol && allowAncestors) {
        niveauxVol = []
        for (const t of this.tiles.values()) {
          if (t.nd === this.ndVue && t.level < L && !niveauxVol.includes(t.level)) niveauxVol.push(t.level)
        }
        niveauxVol.sort((a, b) => b - a)
      }
      const wantAncestor = (tx: number, ty: number): Tile | null => {
        if (!allowAncestors) return null
        if (niveauxVol !== null) {
          let proche: Tile | null = null
          for (const lv of niveauxVol) {
            const k = 2 ** (L - lv)
            const ak = cleTuile(this.ndVue, lv, Math.floor(tx / k), Math.floor(ty / k))
            const anc = this.tiles.get(ak)
            if (anc) {
              wanted.add(ak)
              anc.lastUsed = this.clock
              if (anc.alpha >= 1) return anc
              if (proche === null) proche = anc
            }
          }
          return proche
        }
        for (let up = 1; up <= MAX_ANCESTOR_LEVELS; up++) {
          const k = 2 ** up
          const ak = cleTuile(this.ndVue, L - up, Math.floor(tx / k), Math.floor(ty / k))
          const anc = this.tiles.get(ak)
          if (anc) {
            wanted.add(ak)
            anc.lastUsed = this.clock
            return anc
          }
        }
        return null
      }
      /** Cases de la vue qu'AUCUNE tuile pleinement apparue ne couvre (ni la
       * sienne, ni un ancêtre à alpha 1) — cf. `couvertureVol`. */
      let nonCouvertes = 0
      /** La tuile PÉRIMÉE (T4, `rafraichir`) du niveau courant la plus proche du
       * centre : recuite quand plus aucune ne MANQUE — elle couvre déjà. */
      let bestPerimee: { tx: number; ty: number; d: number } | null = null
      let perimees = 0

      /**
       * DES INDICES DE TUILE AU-DELÀ DE 2⁵² NE S'INCRÉMENTENT PLUS : `tx++` rend
       * `tx`, et la boucle ci-dessous ne finit jamais (onglet GELÉ — pile prise au
       * débogueur, trouvée avec A90). Le rite de rebasage tient d'ordinaire
       * |x|·zoom sous 10¹² (indices ≤ ~4·10⁹), mais un VOL le refuse en route :
       * vers un repère resté loin de l'origine après un rite (racine à 1,5·10¹²,
       * ×10⁷ : indices ~6·10¹⁶ ; un repère PROFOND, une fois A90 en place,
       * ~10¹⁹), la caméra de racine traverse cette zone. Hors du domaine où la
       * grille se compte, on ne tuile pas : couverture incomplète, comme une
       * grille trop vaste (les chunks restent affichés). `banc:tuiles-indices`.
       */
      const indicesComptables = Math.max(Math.abs(tx0), Math.abs(tx1), Math.abs(ty0), Math.abs(ty1)) < 2 ** 52
      if (indicesComptables && (tx1 - tx0 + 1) * (ty1 - ty0 + 1) <= 120) {
        const missing = new Set<string>()
        for (let ty = ty0; ty <= ty1; ty++) {
          for (let tx = tx0; tx <= tx1; tx++) {
            const key = cleTuile(this.ndVue, L, tx, ty)
            const tile = this.tiles.get(key)
            if (tile) {
              wanted.add(key)
              tile.lastUsed = this.clock
              if (tile.alpha < 1) {
                // apparition en cours : garder l'ancêtre dessous → fondu croisé
                notReady++
                const anc = wantAncestor(tx, ty)
                if (anc === null || anc.alpha < 1) nonCouvertes++
              }
              if (tile.perimee !== 0) {
                perimees++
                const dcx = (tx + 0.5) * w - vx
                const dcy = (ty + 0.5) * w - vy
                const d = dcx * dcx + dcy * dcy
                // Une image lui MANQUE (garde T4, 2) : manquante pour la priorité
                // et la cuisson accélérée — pas pour la couverture, qu'elle tient.
                if (tile.perimee === 2) {
                  absent++
                  if (!bestWanted || d < bestWanted.d) bestWanted = { level: L, tx, ty, d }
                } else if (!bestPerimee || d < bestPerimee.d) bestPerimee = { tx, ty, d }
              }
              continue
            }
            absent++
            notReady++
            missing.add(`${tx}:${ty}`)
            const anc = wantAncestor(tx, ty)
            if (anc === null || anc.alpha < 1) nonCouvertes++
            // Candidate à la cuisson, la plus proche du centre d'abord.
            const dcx = (tx + 0.5) * w - vx
            const dcy = (ty + 0.5) * w - vy
            const d = dcx * dcx + dcy * dcy
            if (!bestWanted || d < bestWanted.d) bestWanted = { level: L, tx, ty, d }
          }
        }
        // Dézoom : les DESCENDANTS directs d'une tuile manquante (ce qu'on
        // voyait il y a un instant) restent en patchwork sur leur ancêtre.
        if (missing.size > 0) {
          for (const [key, t] of this.tiles) {
            const dl = t.level - L
            if (t.nd !== this.ndVue || dl <= 0 || dl > MAX_DESCENDANT_LEVELS || wanted.has(key)) continue
            const k = 2 ** dl
            if (missing.has(`${Math.floor(t.tx / k)}:${Math.floor(t.ty / k)}`)) {
              wanted.add(key)
              t.lastUsed = this.clock
            }
          }
        }
        // ⚠️ L'INTÉRIM (b) DE LA GARDE a2-1 (B1′) : une tuile d'ÉTAGE ne COUVRE pas
        // une vue que coupe une PHOTO qu'elle ne porte pas (les tuiles d'étage n'ont
        // pas d'images). La couverture reste fausse, les champs restent allumés, et
        // la photo reste DANS son champ, à sa profondeur — sous l'encre plus
        // récente, Alpha Lock, écrêtage et gomme justes (A56, appliquée à la vue).
        // La vraie solution — cuire les photos dans les tuiles d'étage — est la
        // tranche nommée a2-img.
        if (nd !== 0 && !this.sabotageImagesCouvertes && this.layerInfo.imageNonPortee(nd)) notReady++
        this.coverageComplete = notReady === 0
        this.perimeesVues = perimees
        this.couvertureVol = enVol && nonCouvertes === 0
      } else {
        // Grille trop vaste (fenêtre géante) : pas de tuilage possible — le
        // signaler comme couverture incomplète garde les chunks affichés au
        // lieu d'un écran vide.
        this.coverageComplete = false
        this.grilleTropVaste = true
      }

      // LA VUE D'ARRIVÉE D'UN VOL (A36) : ses tuiles manquantes, la plus proche
      // du centre courant d'abord ; les cuites sont tenues contre l'éviction
      // LRU (elles sont invisibles tant que la vue ne les rejoint pas).
      let manquantes = 0
      let meilleureVisee: { tx: number; ty: number; d: number } | null = null
      if (visees !== null) {
        const wv = TILE_PX / 2 ** visees.L
        for (let ty = visees.ty0; ty <= visees.ty1; ty++) {
          for (let tx = visees.tx0; tx <= visees.tx1; tx++) {
            const t = this.tiles.get(cleTuile(this.ndVue, visees.L, tx, ty))
            if (t) {
              t.lastUsed = this.clock
              continue
            }
            manquantes++
            const dcx = (tx + 0.5) * wv - vx
            const dcy = (ty + 0.5) * wv - vy
            const d = dcx * dcx + dcy * dcy
            if (!meilleureVisee || d < meilleureVisee.d) meilleureVisee = { tx, ty, d }
          }
        }
      }
      this.precuitesManquantes = manquantes

      // Cuisson incrémentale (accélérée tant que des tuiles manquent :
      // c'est la phase où l'utilisateur attend la couverture) — bornée par
      // un budget TEMPS : jamais de saccade imputable à la cuisson.
      if (allowBake) {
        // Un zoom rapide traverse plusieurs niveaux : abandonner le job d'un
        // niveau périmé, sinon les cuissons obsolètes se sérialisent et
        // affament le niveau courant (couverture qui « n'arrive jamais »).
        // Le niveau de la destination d'un vol n'est pas périmé (A36).
        if (this.job && this.job.level !== L && (visees === null || this.job.level !== visees.L)) this.abandonJob()
        if (!this.job) {
          if (meilleureVisee !== null) this.startBake(visees!.L, meilleureVisee.tx, meilleureVisee.ty)
          // En vol, le niveau courant change à chaque frame : il ne cuit
          // qu'une fois la destination prête, et seulement AU NIVEAU de
          // l'arrivée — une tuile d'un niveau de passage serait abandonnée à la
          // frame suivante (3 ms et une RenderTexture 512² créée puis détruite
          // par niveau traversé, garde A36). Destination sans tuiles : rien.
          else if (bestWanted && (!enVol || (visees !== null && bestWanted.level === visees.L))) this.startBake(bestWanted.level, bestWanted.tx, bestWanted.ty)
          // Puis les PÉRIMÉES (T4), hors vol : elles couvrent, elles attendent.
          else if (bestPerimee !== null && !enVol) this.startBake(L, bestPerimee.tx, bestPerimee.ty)
        }
        const t0 = performance.now()
        if (this.job) this.processBake()
        while (this.job && (absent > 1 || manquantes > 0) && performance.now() - t0 < 3 && !this.imagesEpuisees()) this.processBake()
      }
    } else {
      // TUILES INACTIVES (A56) : aucune n'est voulue, donc rien ne couvre la vue.
      // Garder la réponse de la dernière passe active faisait lire à la 1re frame
      // d'un dézoom direct vers une vue dense un « couvert » PÉRIMÉ : le ticker
      // cachait les chunks sur des tuiles encore éteintes (161/255 d'écart,
      // `banc:vol-reperes` C). On ne lit pas un mémo avant son écrivain (n°51).
      this.coverageComplete = false
    }

    /**
     * LA CAPTURE NE TOUCHE PAS AUX TUILES DE L'ÉCRAN (garde T7, passe 2) : son
     * niveau diffère de celui de l'écran dès que la densité du fichier dépasse
     * `TILE_OVERSAMPLE` (ou que le cadre déplace la caméra). Une tuile d'écran
     * non voulue par la capture est seulement CACHÉE pour son rendu — son alpha
     * reste tel quel —, sinon elle s'éteignait
     * (FADE_OUT, les pas de 200 ms du drain) puis devenait évinçable : après un
     * export « vue » ×4, l'écran refaisait son fondu (chunks visibles dessous)
     * ou recuisait. La première frame d'après la retrouve à son alpha. Elle est
     * PROTÉGÉE de l'éviction (`debutCapture`), qui continue pour le reste.
     */
    const capturePure = this.capture && !this.sabotageImages.captureEteintEcran
    // --- fondus + placement : le continuum remplace la bascule binaire ---
    // une vue d'un AUTRE nœud posée pendant la boucle → la vue du nœud servi est
    // remise derrière (convention : la pose de la caméra reste la sienne)
    let autreVue = false
    for (const [key, t] of this.tiles) {
      if (capturePure && !wanted.has(key)) {
        t.sprite.visible = false
        continue
      }
      // UNE TUILE PRÉCUITE D'UN VOL (A36) est tenue à pleine opacité et ne se
      // montre QUE voulue : pas de fondu d'apparition à rattraper quand la vue
      // la rejoint — sinon la dernière frame du vol, au niveau de l'arrivée,
      // montrait des tuiles à mi-fondu, donc des chunks par-dessus le fond
      // (mesuré : jusqu'à 76 % de fond seul à l'avant-dernière frame). Le vol
      // bouge : l'apparition sèche ne s'y voit pas. Hors vol, `visees` est nul.
      // À la SORTIE de cet état (vol arrivé, interrompu, ou relancé ailleurs),
      // une tuile tenue qui n'est pas voulue et n'était PAS MONTRÉE à la frame
      // d'avant (`sprite.visible`, écrit par la frame d'avant) repart de 0 : un
      // fondu de sortie depuis 1 ferait apparaître 220 ms ce qu'on n'a jamais
      // vu (m1). Montrée, elle s'efface comme toute tuile, sans disparaître sec.
      const precuite = visees !== null && t.level === visees.L &&
        t.tx >= visees.tx0 && t.tx <= visees.tx1 && t.ty >= visees.ty0 && t.ty <= visees.ty1
      const target = wanted.has(key) ? 1 : 0
      if (!precuite && t.tenue) {
        t.tenue = false
        if (target === 0 && !t.sprite.visible) t.alpha = 0
      }
      if (precuite) {
        t.alpha = 1
        t.tenue = true
      } else if (t.alpha < target) t.alpha = Math.min(1, t.alpha + dtMs / FADE_IN_MS)
      else if (t.alpha > target) t.alpha = Math.max(0, t.alpha - dtMs / FADE_OUT_MS)
      t.sprite.alpha = t.alpha
      const vis = precuite ? target === 1 : t.alpha > 0
      t.sprite.visible = vis
      if (vis) {
        const ts = 2 ** t.level
        const tw = TILE_PX / ts
        // Le sprite est ancré à son coin haut-gauche MONDE : sa rotation propre
        // pivote donc autour du point qu'on vient de placer, et la tuile se
        // pose exactement sur l'encre qu'elle remplace (T22).
        if (t.nd === 0) {
          // la RACINE : le placement d'avant, au bit (pose composée)
          const sx = camera.worldToScreenX(t.tx * tw, t.ty * tw)
          const sy = camera.worldToScreenY(t.tx * tw, t.ty * tw)
          t.sprite.position.set(sx, sy)
          t.sprite.scale.set(camera.zoom / ts)
        } else {
          // UN ÉTAGE (A99 a2) : par la vue de SON nœud — celle du nœud servi, déjà
          // posée, ou (une tuile d'un autre nœud qui s'efface après une bascule)
          // la sienne ; injoignable, elle ne se montre pas (n°64 : jamais de
          // l'encre au mauvais endroit)
          let ox = vx
          let oy = vy
          let oz = vz
          if (t.nd !== nd) {
            if (!camera.poserVue(t.nd)) {
              t.sprite.visible = false
              continue
            }
            ox = camera.vueX
            oy = camera.vueY
            oz = camera.vueZoom
            autreVue = true
          }
          const X = t.tx * tw - ox
          const Y = t.ty * tw - oy
          t.sprite.position.set(X * oz * camera.cosA - Y * oz * camera.sinA + camera.viewW / 2, X * oz * camera.sinA + Y * oz * camera.cosA + camera.viewH / 2)
          t.sprite.scale.set(oz / ts)
        }
        t.sprite.rotation = camera.angle
      }
    }

    if (autreVue) camera.poserVue(nd)

    // Éviction LRU (jamais une tuile encore visible, même en fondu ; pendant une
    // capture, jamais une tuile de l'écran PROTÉGÉE — `debutCapture`).
    if (this.tiles.size > MAX_TILES) {
      let oldest: Tile | null = null
      for (const t of this.tiles.values()) {
        if (t.sprite.visible) continue
        // Sous capture : jamais une tuile de l'écran protégée, ni une tuile née ou
        // touchée dans CETTE `update` — une tuile qui vient de cuire n'est voulue
        // qu'à la suivante ; avec les protégées hors jeu, elle était la seule
        // candidate et la capture la recuisait sans fin (mesuré : 2 refus sur 20).
        if (capturePure && (this.protegees.has(t.key) || t.lastUsed === this.clock)) continue
        if (!oldest || t.lastUsed < oldest.lastUsed) oldest = t
      }
      if (oldest) {
        this.dropTile(oldest.key, oldest)
        this.purgerCourtes()
      }
    }
  }

  private startBake(level: number, tx: number, ty: number): void {
    const s = 2 ** level
    const w = TILE_PX / s
    // Seuil très bas : les traits sub-pixel restent visibles (rendus en un
    // quad chacun) — sinon un dézoom extrême blanchit tout le nuage.
    this.job = {
      key: cleTuile(this.ndVue, level, tx, ty),
      nd: this.ndVue,
      index: this.indexDe(this.ndVue),
      level,
      tx,
      ty,
      collect: this.indexDe(this.ndVue).queryStart(tx * w, ty * w, (tx + 1) * w, (ty + 1) * w, 0.05 / s),
      ids: [],
      aplats: null,
      images: null,
      cursor: 0,
      point: 0,
      widthBoost: 1,
      texture: null,
      fond: false,
      prof: null,
      etat: null,
      regimeLot: 0,
      fusionLot: 'normal',
      passesDegrade: 0,
      razLot: 0,
    }
    // Un job neuf part d'un lot VIDE : celui d'un job abandonné en pleine
    // génération ne doit pas finir dans la tuile suivante.
    if (this.lot !== null) {
      this.lot.vN = 0
      this.lot.idxN = 0
    }
  }

  private processBake(): void {
    const job = this.job!
    // Phase 1 : collecte incrémentale (budgétée) puis échantillonnage + tri.
    if (job.collect) {
      const ids = job.ids
      /**
       * UN APLAT (T3) n'est JAMAIS écarté par l'échantillonnage qui suit : « 1 sur
       * N, ×√N plus large » garde la masse perçue d'un nuage de traits fins, pas
       * celle d'une ZONE — l'écarter ouvrirait un trou de sa taille dans la
       * tuile (leçon n°29). Il se repère donc ICI, dans la collecte budgétée, et
       * se range à part : une lecture de `forme` par id rendu, sur l'objet que
       * `queryStep` vient de lire (l'index range `strokes` lui-même) — jamais
       * une passe sur tous les ids après coup, qui coûtait O(n) dans UNE frame.
       * Sans aplat vivant au document (le cas de tous les jours), la collecte
       * est celle d'avant au caractère près : aucun trait lu. (L'autre rappel
       * vit dans sa propre méthode : il ne capture rien d'ici, `processBake`
       * garde les variables du témoin.)
       * Une IMAGE (T4) est rangée à part de même (`job.images`) : une photo
       * écartée par l'échantillonnage serait un trou de sa taille.
       */
      if (this.layerInfo.aplats() === 0 && this.layerInfo.images() === 0) {
        if (!job.index.queryStep(job.collect, COLLECT_BUDGET, (id) => ids.push(id))) return
      } else if (!this.collecterAvecAplats(job, job.collect)) return
      job.collect = null
      // Au-delà du plafond : sous-échantillonnage UNIFORME (1 sur N) — jamais
      // de troncature spatiale (leçon : les « escaliers » blancs du quadtree).
      // Le plafond se compte en TRAITS : les aplats sont déjà à part.
      if (ids.length > MAX_STROKES_PER_TILE) {
        const stride = Math.ceil(ids.length / MAX_STROKES_PER_TILE)
        const sampled: number[] = []
        for (let i = 0; i < ids.length; i += stride) sampled.push(ids[i]!)
        job.ids = sampled
        // 1 trait sur N dessiné → chaque trait ×√N plus large : la densité
        // d'encre perçue ne saute plus d'un niveau de la pyramide à l'autre.
        job.widthBoost = Math.sqrt(stride)
        this.echantillonnees++
      }
      // Les aplats, TOUS, hors échantillonnage : le tri qui suit les range à
      // leur place dans l'empilement.
      if (job.aplats !== null) {
        for (const id of job.aplats) job.ids.push(id)
        this.aplatsCollectes += job.aplats.length
      }
      if (job.images !== null) {
        for (const id of job.images) job.ids.push(id)
        this.imagesCollectees += job.images.length
      }
      // Ordre d'empilement À PLAT : d'abord le calque (bas → haut), puis
      // l'`order` du trait — l'empilement inter-calques prime.
      // MOTEUR-ORDRE (Temps 2) : l'`id` n'est PLUS la clé de tri (il le restait
      // en Temps 1, bit-identique tant que `order === id`) — un morceau découpé
      // porte un `order` fractionnaire hérité du parent et un `id` neuf, donc
      // trier par id le mé-ordonnerait en champ lointain. Tri par base sur
      // permutation d'indices (src/order.ts) : pas de comparateur (~1 M
      // d'appels sur une tuile dense), pas d'allocation. Coût vs le tri natif
      // entier qu'il remplace : au pire +5 µs sur une tuile quasi vide (0,17 %
      // du budget de cuisson), gain net dès n ≈ 500, ×2,2 à 60 000. Tableau
      // complet et protocole dans src/order.ts.
      sortIdsByLayerThenOrder(job.ids, this.strokes, this.layerOrderOf)
      this.gommesEnTete(job)
      return // le tri suffit pour cette passe — les quads attendront la suivante
    }
    // Phase 2 : la texture et son fond OPAQUE d'abord, une fois par tuile (la
    // pyramide se recouvre proprement, sans fantômes par transparence).
    if (!job.fond) {
      job.texture ??= RenderTexture.create({ width: TILE_PX, height: TILE_PX })
      const bg = new Graphics().rect(0, 0, TILE_PX, TILE_PX).fill(this.bgInt)
      this.racine.addChild(bg)
      // `finally` : la racine doit être VIDE entre deux passes — un fond resté
      // accroché repeindrait la tuile par-dessus chacun des lots suivants.
      // `clear: true` efface AUSSI la profondeur de la cible des gommes : elle
      // repart vierge à chaque tuile qui s'y cuit — à condition que le masque de
      // profondeur soit vrai AU MOMENT du clear (`ETAT_CLEAR_PROFONDEUR`).
      // (`Renderer` est une union côté types ; `state` n'existe que sur WebGL et
      // WebGPU — même cast que `exporter.ts`, l'app force WebGL.)
      if (job.prof !== null) {
        ;(this.renderer as Renderer & { state?: { set(s: State): void } }).state?.set(ETAT_CLEAR_PROFONDEUR)
      }
      try {
        this.renderer.render({ container: this.racine, target: this.cibleDe(job), clear: true })
      } finally {
        bg.destroy()
      }
      job.fond = true
    }
    // Puis la génération des quads, budgétée, dans LE lot : plein, il est rendu
    // AUSSITÔT dans la tuile et l'appel s'arrête là — au plus un rendu de lot
    // par appel, et jamais plus d'un lot en mémoire.
    const lot = (this.lot ??= newBatch())
    const s = 2 ** job.level
    const w = TILE_PX / s
    const ox = job.tx * w
    const oy = job.ty * w
    let budget = BAKE_BUDGET
    const etats = job.etat
    while (budget > 0 && job.cursor < job.ids.length) {
      const rec = this.strokes[job.ids[job.cursor]!]!
      // UN DÉGRADÉ (G2a) assez grand dans la tuile, sous le plafond de la tuile :
      // hors lot, comme une image (spec § 3.6). Petit ou au-delà du plafond : dans le
      // lot à sa couleur moyenne (`appendAplat`).
      if (rec.forme === 'aplat' && job.point === 0 && this.degradeHorsLot(job, rec, s)) {
        if (lot.vN > 0) {
          this.renderLot(job, lot)
          return
        }
        if (this.imagesEpuisees()) return
        if (etats !== null) {
          const e = etats[job.cursor]!
          job.regimeLot = e & ETAT_CLE
          job.razLot |= (e >> ETAT_RAZ) & (RAZ_BASE | RAZ_ERE)
        }
        const ecrite = this.cuireDegrade(job, rec, ox, oy, s)
        job.cursor++
        job.point = 0
        if (ecrite) return
        budget--
        continue
      }
      if (rec.forme === 'image') {
        // UNE IMAGE (calque-image T4, spec § 4.3) : le lot en cours part d'abord,
        // sous SON état de stencil — avant que l'image ne pose le sien —, puis
        // l'image seule dans sa passe. Au plus un rendu par appel, comme un lot.
        if (lot.vN > 0) {
          this.renderLot(job, lot)
          return
        }
        // Plafond des passes d'image de la frame atteint : la suite à la frame
        // d'après, rien de touché (ni curseur, ni état de stencil).
        if (this.imagesEpuisees()) return
        if (etats !== null) {
          const e = etats[job.cursor]!
          job.regimeLot = e & ETAT_CLE
          job.razLot |= (e >> ETAT_RAZ) & (RAZ_BASE | RAZ_ERE)
        }
        const ecrite = this.cuireImage(job, rec, ox, oy, s)
        job.cursor++
        job.point = 0
        if (ecrite) return
        budget--
        continue
      }
      if (etats !== null) {
        // UN LOT, UN ÉTAT DE STENCIL (A44) : un trait d'un autre régime, ou le
        // premier d'une plage qui remet un bit à zéro, fait d'abord rendre le lot
        // — au plus un rendu par appel, comme un lot plein. Hors reprise d'un
        // trait coupé : sa remise à zéro a déjà eu lieu avec son premier lot.
        const e = etats[job.cursor]!
        const regime = e & ETAT_CLE
        const raz = job.point === 0 ? (e >> ETAT_RAZ) & (RAZ_BASE | RAZ_ERE) : 0
        if (lot.vN > 0 && (regime !== job.regimeLot || raz !== 0)) {
          this.renderLot(job, lot)
          return
        }
        job.regimeLot = regime
        job.razLot |= raz
      }
      // UN LOT, UNE FUSION (A44, 2e moitié) : les traits arrivent triés (calque,
      // order), chaque calque est donc une plage CONTIGUË — un changement d'état
      // de blend par calque à fusion native, et par tuile.
      const fusion = this.fusionTuile(rec.layerId)
      if (lot.vN > 0 && fusion !== job.fusionLot) {
        this.renderLot(job, lot)
        return
      }
      job.fusionLot = fusion
      const q = this.appendStroke(job, lot, rec, ox, oy, s)
      if (q < 0) {
        // Plus de place pour ce trait (ou pour sa suite) : le lot part dans la
        // tuile, le trait reprend à l'appel suivant (`job.point`).
        this.renderLot(job, lot)
        return
      }
      job.cursor++
      // Le trait suivant commence au DÉBUT. `appendStroke` ne remet `point` à 0
      // qu'au bout d'un ruban complet, pas sur ses retours anticipés (trait
      // écarté — `previewSplit`, calque masqué — ou réduit à un quad) : un
      // `point` resté d'un trait coupé ferait reprendre le suivant en son
      // milieu, voire le sauter en entier (garde A31, remarque 1). Inatteignable
      // aujourd'hui — masquer un trait invalide ses tuiles, donc abandonne ce
      // job — mais l'invariant ne doit pas tenir à cette seule discipline.
      job.point = 0
      budget -= q
    }
    if (job.cursor >= job.ids.length) {
      if (lot.idxN > 0) this.renderLot(job, lot)
      if (job.prof !== null) this.finirCibleGomme(job)
      this.finishBake(job)
    }
  }

  /**
   * LA GOMME NE MORD QUE SON CALQUE, dans la tuile comme de près (constat A32).
   *
   * Une tuile cuit le document À PLAT, tous calques mêlés dans une seule texture.
   * La gomme y était un ruban couleur du FOND, écrit à son rang du tri : il
   * repeignait le papier par-dessus TOUT ce qui le précède — l'encre plus
   * ancienne de son calque, comme voulu, mais aussi celle de TOUS les calques du
   * dessous. De près, elle ne mord que son calque (chaque calque a sa cible et sa
   * profondeur, `layers.ts`). Mesuré à l'atelier (capture c80) : les sept bandes
   * du calque « Pluie », posées sur l'enseigne pour en retirer la pluie, ouvraient
   * en vue dense un parallélogramme couleur du fond à travers toute la peinture
   * de dessous — le calque « Enseignes », masqué, n'y était pour rien.
   *
   * Le remède est celui des chunks : la gomme n'écrit que sa PROFONDEUR (couleur
   * nulle), et l'encre plus ancienne de son calque, plus lointaine, est rejetée
   * là où elle passe. Il faut pour cela que la bande soit posée AVANT cette encre :
   * dans la plage de chaque calque, les gommes passent EN TÊTE, et chaque trait
   * garde la profondeur de son RANG dans le tri (calque, order). Les calques du
   * dessous sont déjà peints quand la bande arrive — elle ne peut plus les
   * toucher ; ceux du dessus ont des rangs plus proches — elle ne les rejette pas.
   * Aucun effacement de profondeur entre deux calques n'est donc nécessaire.
   *
   * La profondeur est celle du RANG DENSE du trait dans le tri (calque, order) :
   * deux traits d'`order` égal (les morceaux d'une découpe, leçon n°61) ont la
   * MÊME profondeur, et la gomme gagne à égalité — comme de près, où elle passe
   * avant l'encre à `Chunk.depthFor(order)` égal (garde A32, R2). En unorm16 :
   * z de clip = (65 534 − rang) / 65 535, un pas de 1 / 65 535, soit 7,6e-6
   * après la transformation de viewport — ~128 quanta du tampon D24, loin du
   * piège de la leçon n°42 (≥ 4 visés) ; le rang reste sous 65 534 puisque
   * n ≤ `MAX_STROKES_PER_TILE` (60 000).
   *
   * ÉCRÊTAGE ET ALPHA LOCK (A44, cf. `REGIMES`) : la même plage porte aussi, par
   * trait, l'état de stencil de son lot (`etat`). Un calque écrêté ne marque
   * rien et lit la base de sa chaîne, qui doit être la DERNIÈRE plage non
   * écrêtée cuite avant lui : sinon sa base n'a pas d'encre dans la tuile, ou
   * elle n'est pas cuite (masquée, opacité nulle) — de près, `compose` saute
   * alors toute la chaîne (`maskValid`), et la tuile l'écarte de la cuisson.
   *
   * Un calque MASQUÉ n'est pas cuit (`appendStroke`) : ses gommes, ses traits
   * verrouillés et son écrêtage ne décident de rien, et ses traits ne passent pas
   * dans une tuile à profondeur (garde A32, R3).
   *
   * LE TRANSLUCIDE AUSSI (A44, 2e moitié) : l'opacité est un ALPHA, la fusion un
   * état de blend — or le ruban de la tuile se RECOUVRE lui-même (quads étirés
   * d'un demi-rayon aux joints, `appendStroke`) : sans profondeur, chaque joint
   * d'un trait translucide, ou d'un calque Produit / Écran / Ajout, s'y mélangerait
   * deux fois et plus. Au rang de son trait (`LESS`), le ruban ne repasse jamais
   * sur lui-même — comme dans les chunks. Une tuile qui porte un tel trait
   * visible se cuit donc à profondeur, sans stencil s'il n'y a ni écrêtage ni
   * verrou ; l'ordre n'en change pas (pas de gomme, pas de verrou à déplacer).
   *
   * LE NEUTRE EST UN COURT-CIRCUIT (leçon n°76) : sans gomme, sans écrêtage,
   * sans trait verrouillé ni translucide visibles dans la tuile, rien n'est
   * alloué ni réordonné, `prof` et `etat` restent `null` et la cuisson est
   * exactement celle d'avant — même cible, z = 0, aucun test de profondeur,
   * aucun stencil. Ce qu'elle paie de plus : trois champs lus par trait
   * (`layerId`, `alphaLocked`, `alpha`) et trois questions par calque dans le
   * balayage qui comptait déjà les gommes.
   */
  private gommesEnTete(job: BakeJob): void {
    const strokes = this.strokes
    const info = this.layerInfo
    const ids = job.ids
    const n = ids.length
    let gommes = 0
    let verrous = 0
    let ecretes = 0
    let translucides = 0
    for (let a = 0; a < n; ) {
      const calque = strokes[ids[a]!]!.layerId
      let b = a
      let g = 0
      let v = 0
      let t = 0
      for (; b < n; b++) {
        const s = strokes[ids[b]!]!
        if (s.layerId !== calque) break
        if (s.erase) g++
        else if (s.alphaLocked) v++
        // translucide dans la tuile (cf. `appendStroke`) : majoré sans calcul — un
        // trait doux l'est presque toujours ; un aplat (triangles disjoints) jamais
        if (!s.erase && s.forme === undefined && (s.alpha < 1 || s.brush.couverture !== undefined)) t++
      }
      const alpha = info.alpha(calque)
      if (alpha > 0) {
        gommes += g
        verrous += v
        if (info.clipBase(calque) >= 0) ecretes++
        if (b > a && (alpha < 1 || this.fusionTuile(calque) !== 'normal')) translucides++
        translucides += t
      }
      a = b
    }
    if (gommes === 0 && verrous === 0 && ecretes === 0 && (translucides === 0 || this.sabotageFusion.rubanSansProfondeur)) return

    // Les plages du tri, et ce que chacune fait du stencil. Une tuile a au plus
    // une plage par calque (`MAX_LAYERS`).
    const debut: number[] = []
    const calques: number[] = []
    for (let a = 0; a < n; ) {
      const calque = strokes[ids[a]!]!.layerId
      debut.push(a)
      calques.push(calque)
      let b = a + 1
      while (b < n && strokes[ids[b]!]!.layerId === calque) b++
      a = b
    }
    debut.push(n)
    const P = calques.length
    const cuite: boolean[] = []
    const base: number[] = []
    const verrouillee: boolean[] = []
    const marqueBase: boolean[] = []
    /** A62 B7 : le plancher d'écrêtage de la chaîne qui s'appuie sur chaque base
     * (le PLUS PETIT de ses écrêtés : une chaîne mêlée — un écrêté neuf posé sur
     * une base fusionnée — garde l'écrêté sans plancher exact, l'autre approché
     * au dézoom, nommé). −1 : aucune chaîne. */
    const pcBase: number[] = []
    let derniereBase = -1
    for (let p = 0; p < P; p++) {
      const vis = info.alpha(calques[p]!) > 0
      const bs = vis ? info.clipBase(calques[p]!) : -1
      let ver = false
      if (vis) {
        for (let i = debut[p]!; i < debut[p + 1]! && !ver; i++) {
          const s = strokes[ids[i]!]!
          ver = s.alphaLocked && !s.erase
        }
      }
      marqueBase.push(false)
      pcBase.push(-1)
      base.push(bs)
      verrouillee.push(ver)
      if (!vis) {
        cuite.push(false)
      } else if (bs < 0) {
        cuite.push(true)
        derniereBase = p
      } else {
        const appuie = derniereBase >= 0 && calques[derniereBase] === bs
        if (appuie) {
          marqueBase[derniereBase] = true
          const pc = info.plancherClip(calques[p]!)
          const avant = pcBase[derniereBase]!
          pcBase[derniereBase] = avant < 0 ? pc : Math.min(avant, pc)
        }
        cuite.push(appuie)
      }
    }

    const stencil = verrous > 0 || ecretes > 0
    const out: number[] = []
    const prof = new Uint16Array(n)
    const etat = stencil ? new Uint16Array(n) : null
    let k = 0
    let rang0 = 0
    /** Bits de stencil déjà marqués dans la tuile : seuls ceux-là se remettent à zéro. */
    let sale = 0
    for (let p = 0; p < P; p++) {
      if (!cuite[p]) continue
      const a = debut[p]!
      const b = debut[p + 1]!
      const ecrete = base[p]! >= 0
      const ver = verrouillee[p]!
      const bits = (ecrete ? 0 : marqueBase[p] ? RAZ_BASE : 0) | (ver ? RAZ_ERE : 0)
      let raz = bits & sale
      sale |= bits
      const regimeEncre = ecrete ? (ver ? 6 : 5) : bits
      const regimeVerrou = ecrete ? 7 : 4
      // Trois passages sur la plage du calque : ses gommes, son encre, puis ses
      // traits verrouillés — dans l'ordre du tri chacun, chaque trait à la
      // profondeur de son rang. Le test de profondeur tient l'empilement quel que
      // soit l'ordre des passages (le plus récent est le plus proche) : un trait
      // verrouillé passé APRÈS une encre plus récente en est recouvert là où elle
      // passe, et partout ailleurs il lit l'encre de son calque au stencil. Trois
      // régimes au plus par plage, donc trois lots au plus, quel que soit
      // l'entrelacement des traits verrouillés et des autres.
      //
      const pl = info.planchers(calques[p]!)
      let r = rang0
      if (pl.length === 0) {
        for (let pass = 0; pass < 3; pass++) {
          r = rang0
          for (let i = a; i < b; i++) {
            const s = strokes[ids[i]!]!
            if (i > a && s.order !== strokes[ids[i - 1]!]!.order) r++
            if ((s.erase ? 0 : s.alphaLocked ? 2 : 1) !== pass) continue
            out.push(ids[i]!)
            prof[k] = 65534 - r
            if (etat !== null) {
              // Sans plancher : une seule ère, étiquette 1, plancher 0 → seuil 1.
              const regime = pass === 0 ? 0 : pass === 2 ? regimeVerrou : regimeEncre
              etat[k] = regime | (raz << ETAT_RAZ) | (REGIMES[regime]![4] ? 1 << ETAT_ETIQ : 0)
              raz = 0
            }
            k++
          }
        }
      } else {
        // LES ÈRES D'UN CALQUE À PLANCHERS (A40, cf. `ereDe`) : les trois
        // passages se rejouent ÈRE PAR ÈRE, dans l'ordre des planchers — une
        // bande à plancher arrive après toute l'encre des ères d'avant, qu'elle ne
        // peut plus mordre, exactement comme les calques du dessous. Chaque trait
        // garde la profondeur de son rang dans la plage.
        //
        // UN SEUL BALAYAGE (garde A40) : l'ère et le rang de chaque trait sont
        // calculés une fois, puis un tri par SEAUX stable sur la clé (ère,
        // passage) rend la suite exacte qu'aurait rendue « pour chaque ère, pour
        // chaque passage, pour chaque trait » — mais en O(n log E + n + 3E), et
        // non O(3·E·n·log E) : 31,6 ms à 20 ères sur 60 000 traits mesurés par la
        // garde avec la triple boucle, dans le ticker, E ne redescendant jamais.
        const m = b - a
        const nCles = (pl.length + 1) * 3
        const cles = this.scratchEres(0, m)
        const rangs = this.scratchEres(1, m)
        const suite = this.scratchEres(2, m)
        const debuts = this.scratchEres(3, nCles + 1)
        debuts.fill(0, 0, nCles + 1)
        const etiq = this.scratchEres(4, m)
        const nEres = pl.length + 1
        // A62 B7 : l'encre d'une base dont la chaîne porte un plancher d'écrêtage
        // ne marque le bit de base qu'AU-DESSUS de lui (son ère est dans `pl` :
        // `setClipPlancher` l'y ouvre).
        const pcRang = !ecrete && pcBase[p]! > 0 ? rangSous(pl, pcBase[p]!) : -1
        const seuils = this.scratchEres(5, nEres + 1)
        seuils.fill(0, 0, nEres + 1)
        for (let i = a; i < b; i++) {
          const s = strokes[ids[i]!]!
          if (i > a && s.order !== strokes[ids[i - 1]!]!.order) r++
          const ere = rangEre(pl, s)
          const pass = s.erase ? 0 : s.alphaLocked ? 2 : 1
          const c = ere * 3 + pass
          cles[i - a] = c
          rangs[i - a] = r
          // L'encre marque l'étiquette de SON ère ; un verrouillé teste le seuil de
          // son PLANCHER DE VERROU (0 hors fusion : seuil 1, toute l'encre du calque).
          // Ici le RANG BRUT (ère, ou rang du plancher) : converti en rang DENSE
          // après le comptage (B4 bis).
          if (pass === 2) {
            const p = rangSous(pl, plancherVerrouDe(s))
            etiq[i - a] = p
            seuils[p] = 1
          } else etiq[i - a] = ere
          debuts[c + 1]!++
        }
        // L'ÉTIQUETTE COMPTE LES SEUILS (A62 B4 bis, gardes B6 et B4 bis). Les
        // ères de `pl` comptent aussi les planchers FANTÔMES — ceux d'objets
        // supprimés (une fusion annulée), gardés jusqu'au compactage : intercalés
        // entre de l'encre vivante, ils la coupent en ères toutes présentes. Une
        // numérotation PAR ÈRE (rang brut, puis rang des ères présentes) pouvait
        // donc toujours dépasser 7 bits et confondre deux domaines. On numérote
        // les SEUILS UTILISÉS : S = { rang du plancher de verrou de chaque
        // verrouillé de la plage } (le natif : 0). L'encre de l'ère e marque
        // #{t ∈ S : t ≤ e}, le verrouillé de seuil p teste #{t ∈ S : t ≤ p} (≥ 1,
        // p ∈ S). Exact : e ≥ p ⇒ le compte de e couvre celui de p ; e < p ⇒ p
        // manque à gauche. Borné par le nombre de planchers de verrou DISTINCTS
        // portés par des traits VIVANTS de la tuile (+ le natif), ≤ 127 par le
        // refus de B6 : les fantômes, sans trait, n'y entrent jamais. Une encre
        // sous tous les seuils marque 0 — hors de tout domaine, comme il faut.
        // O(E) par plage, sans allocation (`scratchEres`).
        let cumul = 0
        for (let e = 0; e <= nEres; e++) {
          const v = seuils[e]!
          seuils[e] = cumul
          cumul += v
        }
        // `seuils[e]` = #{t ∈ S : t < e} ; donc #{t ≤ x} = seuils[x + 1].
        for (let jj = 0; jj < m; jj++) {
          const c = seuils[etiq[jj]! + 1]!
          etiq[jj] = c < ETIQUETTE_MAX ? c : ETIQUETTE_MAX
        }
        for (let c = 0; c < nCles; c++) debuts[c + 1]! += debuts[c]!
        for (let j = 0; j < m; j++) suite[debuts[cles[j]!]!++] = j
        for (let q = 0; q < m; q++) {
          const j = suite[q]!
          const pass = cles[j]! % 3
          out.push(ids[a + j]!)
          prof[k] = 65534 - rangs[j]!
          if (etat !== null) {
            // L'étiquette n'entre dans l'état QUE si le régime la lit ou l'écrit :
            // sinon elle couperait le lot à chaque ère pour rien (garde B4).
            // Sous le plancher d'écrêtage de sa chaîne (B7), l'encre d'une base ne
            // marque pas le bit de base (`regimeEncre` hors écrêté = ses bits).
            const sousClip = pcRang >= 0 && pass === 1 && Math.floor(cles[j]! / 3) < pcRang
            const regime = pass === 0 ? 0 : pass === 2 ? regimeVerrou : sousClip ? regimeEncre & ~RAZ_BASE : regimeEncre
            etat[k] = regime | (raz << ETAT_RAZ) | (REGIMES[regime]![4] ? etiq[j]! << ETAT_ETIQ : 0)
            raz = 0
          }
          k++
        }
      }
      rang0 = r + 1
    }
    job.ids = out
    job.prof = prof
    job.etat = etat
  }

  /** La cible d'une cuisson : la texture de la tuile, ou la cible à profondeur
   * et stencil quand la tuile porte une gomme, un écrêtage ou un trait
   * verrouillé (A32, A44). */
  private cibleDe(job: BakeJob): RenderTexture | RenderTarget {
    if (job.prof === null) return job.texture!
    return (this.cibleGomme ??= new RenderTarget({ width: TILE_PX, height: TILE_PX, colorTextures: 1, depth: true, stencil: true }))
  }

  /** Tuile à gomme finie : sa couleur passe de la cible à profondeur à sa propre
   * texture, texel pour texel (copie GPU, aucun échantillonnage). */
  private finirCibleGomme(job: BakeJob): void {
    this.renderer.renderTarget.copyToTexture(
      this.cibleGomme!,
      job.texture!,
      { x: 0, y: 0 },
      { width: TILE_PX, height: TILE_PX },
      { x: 0, y: 0 },
    )
  }

  /**
   * UNE passe pour le lot : sa géométrie naît, se rend et MEURT ici — ses quatre
   * tampons GPU avec elle (`geometry.destroy(true)` : `mesh.destroy()` seul la
   * détache sans la détruire, et ses tampons attendaient le ramasse-miettes de
   * Pixi, 60 s sans usage). Aucun tampon ne survit à une cuisson (A31). Le
   * shader, lui, est partagé et survit (leçon n°6). Les tableaux du lot aussi :
   * les tampons n'en tiennent que des VUES, et le lot n'est remis à zéro qu'après
   * un rendu réussi (un rendu qui lève se rejoue, identique, à l'appel suivant).
   *
   * GRAIN dans le champ LOINTAIN (8.9) : `farMode` se décide sur la DENSITÉ, pas
   * sur le zoom (`MAX_MOUNTED`), si bien qu'un document chargé bascule en tuiles
   * à un zoom où le grain est parfaitement visible — l'omettre ferait redevenir
   * l'encre lisse à la bascule (leçon n°14, et la n°31 juste à côté). Il est
   * désormais par sommet, comme dans les chunks.
   *
   * Tuile à écrêtage ou Alpha Lock (A44) : le lot se rend sous SON état de
   * stencil (`poserStencil`), rendu au contexte dans le `finally`. Un lot qui
   * lève se rejoue sous le même état, mais SANS refaire sa remise à zéro, déjà
   * faite : si la levée suit le draw, l'encre a marqué ses bits, et les effacer
   * pour la redessiner à profondeur ÉGALE (test LESS, rien n'est écrit sur un
   * échec de profondeur) les perdrait — l'écrêté ou le trait verrouillé perdrait
   * sa couverture dans la tuile (garde A44, remarque A).
   */
  private renderLot(job: BakeJob, b: TileBatch): void {
    const sT = 2 ** job.level
    const wT = TILE_PX / sT
    this.repere[0] = job.tx * wT
    this.repere[1] = job.ty * wT
    this.repere[2] = 1 / sT
    const geometry = new Geometry({
      attributes: {
        aPosition: { buffer: b.pos.subarray(0, b.vN * 2), format: 'float32x2' },
        aColor: { buffer: b.col.subarray(0, b.vN), format: 'unorm8x4' },
        aGrain: { buffer: b.grain.subarray(0, b.vN * 2), format: 'unorm16x2' },
      },
      indexBuffer: b.idx.subarray(0, b.idxN),
    })
    const mesh = new Mesh({ geometry, shader: this.shaderLots() })
    // la fusion du calque du lot (A44) — normal prémultiplié sinon, comme avant.
    // Par le CONTENEUR, jamais `mesh.state.blendMode` : le pipe des meshes le
    // réécrit à chaque draw depuis `groupBlendMode` (mesuré : Produit ignoré).
    if (job.fusionLot !== 'normal') mesh.blendMode = job.fusionLot
    if (job.prof !== null) {
      // Tuile à gomme (A32) : test + écriture, comme les chunks. La bande, de
      // couleur nulle, n'écrit que sa profondeur (blend normal prémultiplié).
      mesh.state.depthTest = true
      mesh.state.depthMask = true
    }
    const cible = this.cibleDe(job)
    this.racine.addChild(mesh)
    try {
      if (job.etat !== null) {
        this.poserStencil(cible, job.regimeLot, job.razLot)
        job.razLot = 0 // remis à zéro : un rejeu ne l'efface plus
      }
      this.renderer.render({ container: this.racine, target: cible, clear: false })
    } finally {
      if (job.etat !== null) this.leverStencil()
      mesh.destroy()
      geometry.destroy(true)
    }
    b.vN = 0
    b.idxN = 0
  }

  /**
   * L'ÉTAT DE STENCIL D'UN LOT (A44, cf. `REGIMES`), posé EN DIRECT sur le
   * contexte GL. Pixi n'offre que ses modes de MASQUE (`STENCIL_MODES` : test
   * « égal » à une référence sur les 8 bits, écriture par incrément sous ce même
   * test) : ils ne savent ni marquer sans restreindre, ni lire un seul bit. Lu au
   * source (8.19) : `GlStencilSystem` ne pose son état qu'aux CHANGEMENTS de
   * cible (`onRenderTargetChange`, l'état mémorisé par cible — « désactivé »
   * pour la nôtre) et par ses masques (`StencilMaskPipe` : l'app n'en a aucun) ;
   * il ne touche jamais au masque d'écriture (`stencilMask`) ni à la valeur de
   * clear. D'où l'ordre :
   *  1. lier la cible ICI : le système de stencil y pose maintenant l'état qu'il
   *     lui connaît, et le `render` qui suit, trouvant la même cible liée, ne
   *     pose plus rien (`bind` : `didChange` faux) ;
   *  2. remettre à zéro les bits de la plage qui commence (clear de stencil sous
   *     masque d'écriture : les autres bits tiennent) ;
   *  3. poser le régime — le neutre n'allume rien.
   * `leverStencil` rend ensuite le contexte tel que Pixi le croit.
   */
  private poserStencil(cible: RenderTexture | RenderTarget, cle: number, raz: number): void {
    const gl = (this.renderer as unknown as MoteurGl).gl
    if (gl === undefined) return
    this.renderer.renderTarget.bind(cible, false)
    if (raz !== 0) {
      gl.stencilMask((raz & RAZ_BASE ? BIT_BASE : 0) | (raz & RAZ_ERE ? MASQUE_ERE : 0))
      gl.clear(gl.STENCIL_BUFFER_BIT)
    }
    const regime = cle & ETAT_REGIME
    if (regime === 0) return
    const [cmp, fixe, lu, ecrit, avecEtiq] = REGIMES[regime]!
    const ref = fixe | (avecEtiq ? (cle >> ETAT_ETIQ) & MASQUE_ERE : 0)
    gl.enable(gl.STENCIL_TEST)
    // GL compare `(ref & lu) OP (stencil & lu)` : LEQUAL = « ref ≤ stencil ».
    gl.stencilFunc(cmp === 2 ? gl.LEQUAL : cmp === 1 ? gl.EQUAL : gl.ALWAYS, ref, lu)
    gl.stencilOp(gl.KEEP, gl.KEEP, ecrit !== 0 ? gl.REPLACE : gl.KEEP)
    gl.stencilMask(ecrit)
  }

  /** Après `poserStencil` : test éteint, masque d'écriture PLEIN (le clear de
   * stencil des cibles en dépend, dont `CLEAR.ALL` au fond de la tuile
   * suivante), et le cache du système de stencil de Pixi vidé — il reposera
   * fonction et opérations à son prochain mode au lieu de croire les siennes
   * toujours en place (`resetState` : éteint, mode inconnu). */
  private leverStencil(): void {
    const m = this.renderer as unknown as MoteurGl
    const gl = m.gl
    if (gl === undefined) return
    gl.disable(gl.STENCIL_TEST)
    gl.stencilMask(0xff)
    m.stencil?.resetState()
  }

  private shaderLots(): Shader {
    if (this.shader !== null) return this.shader
    const tex = grainTexture()
    this.shader = new Shader({
      glProgram: GlProgram.from({ vertex: TUILE_VERTEX_SRC, fragment: TUILE_FRAGMENT_SRC }),
      // Même contrat de ressources que `chunkShader` : uniformes simples
      // synchronisés par nom, groupe de FRAME du grain partagé par référence
      // (la taille du motif et le papier ne peuvent pas dire deux choses selon
      // le chemin de rendu), sampler = source + style sous deux noms.
      resources: {
        grainFrame,
        tuileRepere: { uGrainMonde: { value: this.repere, type: 'vec3<f32>' } },
        uGrainTex: tex.source,
        uGrainTexSampler: tex.source.style,
      },
    })
    return this.shader
  }

  /**
   * UNE IMAGE DANS LA TUILE (calque-image T4, spec § 4.3) — écrite par
   * `dessinerImage` (la maille et le shader de près, leçon n°66) dans la cible de
   * la tuile, par la racine PERSISTANTE (n°171), seule dans sa passe :
   *  - à la PROFONDEUR de son rang (`job.prof`, tuile à gomme) : une gomme plus
   *    récente de son calque, posée en tête de la plage, la mord comme de près ;
   *  - sous l'ÉTAT DE STENCIL de sa place (`job.etat`) : elle LIT la base d'un
   *    calque écrêté ou l'encre sous un Alpha Lock, et elle MARQUE la base ou
   *    l'étiquette d'ère de son calque là où son alpha atteint ½ (passe de
   *    marquage d'abord pour une image à transparence, `StencilImage`) ;
   *  - opacité = celle du calque × texel, en mélange NORMAL sur le contenu de la
   *    tuile (une photo seule dans son calque Normal y a la couleur du
   *    composite) ; les modes de fusion sont approximés en Normal (les traits,
   *    eux, cuisent les modes natifs depuis A44).
   * NIVEAU : le niveau AFFICHÉ de la résidence (`niveauImage`), jamais une attente
   * (leçon n°13). Plus petit que la densité de la tuile — ou absent : la vignette
   * est alors demandée, l'image manque à cette cuisson —, l'image est NOTÉE
   * (`imagesCourtes`) : l'arrivée d'un côté plus grand fera recuire ses tuiles
   * (`imageArrivee`). Hors cadre de la tuile : rien. Rend vrai si une passe a eu
   * lieu (le lot vide reste vide : la boucle de `processBake` rend la main).
   */
  private cuireImage(job: BakeJob, rec: ImageRec, ox: number, oy: number, s: number): boolean {
    // Mêmes écarts qu'un trait (`appendStroke`) : aperçu de découpe, calque masqué.
    if (rec.previewSplit || this.sabotageImages.tuileSansImage) return false
    const opacite = this.layerInfo.alpha(rec.layerId)
    if (opacite <= 0) return false
    const n = this.layerInfo.niveauImage(rec)
    if (n === null) {
      this.noterCourte(rec.id, 0)
      return false
    }
    // La tuile vue comme un écran de TILE_PX px : px de la vue = px de tuile.
    const v = this.vueTuile
    v.x = ox + TILE_PX / 2 / s
    v.y = oy + TILE_PX / 2 / s
    v.zoom = s
    const poste = (this.posteImage ??= { renderer: this.renderer, racine: this.racine, maille: new MailleImage() })
    let stencil: StencilImage | null = null
    if (job.etat !== null) {
      const st = this.stencilTuile
      const ecrit = REGIMES[job.regimeLot & ETAT_REGIME]![3] !== 0
      st.job = job
      st.marquage = ecrit && n.transparente && !this.sabotageImages.tuileSansMarque
      st.muette = st.marquage || this.sabotageImages.tuileSansMarque
      stencil = st
    }
    // z de clip du RANG : la valeur même que `aGrain.y` (unorm16) donne aux traits.
    const prof = job.prof !== null && !this.sabotageImages.tuileSansProfondeur ? job.prof[job.cursor]! / 65535 : null
    let ecrite = false
    try {
      ecrite = dessinerImage(poste, rec, this.cibleDe(job), v, n, prof, opacite, stencil, this.poseImage)
    } finally {
      this.stencilTuile.job = null
    }
    if (!ecrite) return false
    this.passesImage += stencil !== null && this.stencilTuile.marquage ? 2 : 1
    if (this.passesImage > this.passesImageMax) this.passesImageMax = this.passesImage
    this.imagesCuites++
    // La densité de la TUILE : px de tuile par texel d'original (direction la plus
    // agrandie) — la règle de près (`besoinTexels`, `rendreImages`) dans l'unité
    // de la tuile.
    const besoin = Math.max(rec.w, rec.h) * Math.min(1, this.poseImage.pxParTexelOrigMax)
    if (n.cote < coteNiveau(rec.w, rec.h, besoin)) {
      this.imagesCourtesCuites++
      this.noterCourte(rec.id, n.cote)
    }
    return true
  }

  /** Le plafond des passes d'image de l'`update` en cours est-il atteint ? */
  private imagesEpuisees(): boolean {
    return this.passesImage >= PASSES_IMAGE_FRAME && !this.sabotageImages.tuileSansPlafond && !(this.capture && !this.sabotageImages.capturePlafonnee)
  }

  private noterCourte(id: number, cote: number): void {
    const c = this.imagesCourtes.get(id)
    if (c === undefined || cote < c) this.imagesCourtes.set(id, cote)
  }

  /**
   * L'ÉTAT DE STENCIL d'une image (`StencilImage`), UN objet réutilisé : posé par
   * `poserStencil` avant chaque passe, sur le régime et la remise à zéro du lot
   * (consommée à la première passe, comme `renderLot` — une passe qui lève ne
   * la rejoue pas). `muette` : la passe de COULEUR n'écrit pas le stencil (une
   * passe de marquage l'a fait, ou la contre-preuve `tuileSansMarque`).
   */
  private readonly stencilTuile: StencilImage & { marquage: boolean; muette: boolean; job: BakeJob | null } = {
    marquage: false,
    muette: false,
    job: null,
    poser: (cible, passe) => {
      const job = this.stencilTuile.job!
      this.poserStencil(cible, job.regimeLot, job.razLot)
      job.razLot = 0
      if (passe === 1 && this.stencilTuile.muette) (this.renderer as unknown as MoteurGl).gl?.stencilMask(0)
    },
    lever: () => this.leverStencil(),
  }

  /**
   * Ruban simplifié en pixels de tuile, écrit dans le lot `b`. Retourne le nombre
   * de quads émis, ou −1 quand le lot doit d'abord être rendu (plein) : le trait
   * n'est alors pas fini, `job.point` dit où il reprend.
   */
  private appendStroke(job: BakeJob, b: TileBatch, rec: StrokeRec, ox: number, oy: number, s: number): number {
    // Parent d'une découpe EN ATTENTE : il a quitté le champ de chunks et son
    // rendu est assuré par ses meshes d'aperçu (tronçons pris atténués). Le
    // cuire ENTIER le repeindrait à pleine couleur SOUS son propre aperçu —
    // en champ lointain, la sélection ne se verrait plus (pendant exact de la
    // leçon n°45). Même règle que `deleted`, que l'index spatial exclut déjà.
    if (rec.previewSplit) return 0
    // MORCEAU À RÉGION (coupe exacte, tranche 1) : la tuile ne sait pas encore les
    // régions (tranche 4) — cuit, il montrerait le PARENT ENTIER (encre fantôme,
    // n°48). Il reste sur son mesh, monté dans les deux branches de la vue.
    if (rec.forme === undefined && rec.region !== undefined) return 0
    // calque masqué : le trait n'existe pas dans le champ lointain
    const layerAlpha = this.layerInfo.alpha(rec.layerId)
    if (layerAlpha <= 0) return 0
    // UNE IMAGE (calque-image T4) ne passe jamais ici : `processBake` l'écrit
    // lui-même, dans sa passe (`cuireImage`). Filet : rien d'émis.
    if (rec.forme === 'image') return 0
    // UN APLAT (pot de peinture, T3) : ses TRIANGLES à l'échelle de la tuile.
    if (rec.forme !== undefined) return this.appendAplat(job, b, rec, ox, oy, s, layerAlpha)
    const sc = s / rec.drawZoom
    const bx = (rec.originX - ox) * s
    const by = (rec.originY - oy) * s
    const half = (Math.max(rec.brush.size * sc, 0.9) / 2) * job.widthBoost
    // couleur de sommet = couleur résolue, prémultipliée par l'opacité trait ×
    // calque (A44, plus bas). Gomme pixel : couleur NULLE — elle n'écrit que sa
    // profondeur, et ne mord que l'encre plus ancienne de SON calque (A32,
    // `gommesEnTete`) ; plus jamais un ruban couleur du fond, qui perçait tous
    // les calques du dessous.
    //
    // TRAIT DOUX (moteur de brosses, D1) : ce ruban simplifié le rend à sa
    // MASSE PERÇUE (leçon n°14) — la couverture moyenne en travers de son profil,
    // ∫₀¹ (1 − smoothstep(dureté, 1, ρ)) dρ = (1 + dureté) / 2, prise comme une
    // opacité de plus : même largeur, même encre par unité de longueur qu'à
    // l'écran de près, donc pas de saut de teinte à la bascule — et jamais un
    // trait doux qui disparaît au dézoom. Un ruban ne lit pas cette branche.
    // Son canal d'opacité (D2), s'il en a un, compte de même : son opacité
    // MOYENNE LE LONG DU TRAIT (pondérée par la longueur, jamais par point — la
    // densité des points suit la vitesse de la main, cf. `opaciteMoyenne`), une
    // opacité de plus. Un trait sans canal : ×1, au bit.
    const doux = rec.brush.couverture
    const eff =
      doux === undefined
        ? rec.alpha * layerAlpha
        : rec.alpha * layerAlpha * ((1 + doux.durete) / 2) * (rec.opa === undefined ? 1 : opaciteMoyenne(rec.opa, rec.points))
    // ⚠️ L'OPACITÉ EST UN ALPHA, plus un pré-mélange vers le papier (A44, 2e
    // moitié) : le pré-mélange écrivait le trait OPAQUE — juste sur le papier, mais
    // il EFFAÇAIT l'encre des calques du dessous (banc:tuiles-calques, écart 108).
    // Prémultiplié, mélangé par le blend : la même couleur sur le papier, le bon
    // mélange sur l'encre. Le ruban ne repasse pas sur lui-même : sa tuile cuit à
    // profondeur (`gommesEnTete`). Résidu nommé : deux traits du MÊME calque qui se
    // chevauchent s'y mélangent deux fois (l'opacité de calque n'est pas un alpha
    // de trait) — de près, le calque est aplati avant son opacité.
    const premelange = this.sabotageFusion.premelange
    const couleur = premelange && eff < 1 ? mixToBg(rec.color, Math.round(eff * 20) / 20, this.bgInt) : rec.color
    const alphaTrait = premelange ? 1 : Math.min(1, eff)
    // La gomme n'est jamais grainée (sa géométrie sculpte la profondeur).
    const grain = rec.erase ? 0 : (rec.brush.grain ?? 0)
    // Les traits arrivent triés (calque, order) et s'écrivent à la suite dans
    // le lot : l'empilement est celui du tri (gommes en tête de leur calque ;
    // traits verrouillés en queue dans une tuile à stencil, où c'est la
    // profondeur qui tient l'empilement, cf. `gommesEnTete`).
    b.couleur = rec.erase ? 0 : packRgb(this.teinteFor(couleur), alphaTrait)
    b.grainMot = grain > 0 ? Math.round(grain * 255) * 257 : 0
    b.profondeur = job.prof !== null ? job.prof[job.cursor]! : 0

    const appSize = rec.wSize * s
    const pts = rec.points
    const n = pts.length / 3
    // PLACE : un trait qui ne tient plus dans le lot en cours le fait rendre
    // d'abord (`q` majore ses quads) — le lot se ferme AVANT de déborder, entre
    // deux traits. Seul un trait plus gros qu'un lot VIDE est coupé, plus bas.
    // Le contrôle ne dépend PAS de `point` : à la reprise d'un trait coupé, le
    // lot est vide après un rendu réussi (contrôle sans effet), ou encore plein
    // si ce rendu a levé — et rendre −1 est alors exactement ce que ferait la
    // boucle plus bas au point de reprise (garde A31, remarque 1).
    const q = appSize < 2.5 || n <= 1 ? 1 : n - 1
    if (b.vN > 0 && b.vN + q * 4 > LOT_SOMMETS) return -1

    // Trait quasi sub-pixel à cette échelle : un seul quad sur sa bbox —
    // 10× moins de géométrie et le nuage lointain reste dense.
    if (appSize < 2.5) {
      const cx = ((rec.wx0 + rec.wx1) / 2 - ox) * s
      const cy = ((rec.wy0 + rec.wy1) / 2 - oy) * s
      const h = (Math.max(appSize, 0.9) / 2) * job.widthBoost
      pushQuad(b, cx - h, cy - h, cx + h, cy - h, cx - h, cy + h, cx + h, cy + h)
      return 1
    }

    // Reprise éventuelle d'un trait coupé : le segment `i` part du point `i − 1`,
    // quel que soit le lot qui a reçu le précédent.
    const i0 = job.point > 0 ? job.point : 1
    let quads = 0
    let px = bx + pts[(i0 - 1) * 3]! * sc
    let py = by + pts[(i0 - 1) * 3 + 1]! * sc
    if (n === 1) {
      pushQuad(b, px - half, py - half, px + half, py - half, px - half, py + half, px + half, py + half)
      return 1
    }
    for (let i = i0; i < n; i++) {
      if (b.vN + 4 > LOT_SOMMETS) {
        job.point = i
        return -1
      }
      const cx = bx + pts[i * 3]! * sc
      const cy = by + pts[i * 3 + 1]! * sc
      const dx = cx - px
      const dy = cy - py
      const len = Math.hypot(dx, dy)
      if (len > 1e-6) {
        const nx = (-dy / len) * half
        const ny = (dx / len) * half
        // quad étiré d'un demi-rayon aux deux bouts : couvre les joints
        const ex = (dx / len) * half
        const ey = (dy / len) * half
        pushQuad(
          b,
          px - ex + nx, py - ey + ny,
          px - ex - nx, py - ey - ny,
          cx + ex + nx, cy + ey + ny,
          cx + ex - nx, cy + ey - ny,
        )
        quads++
      }
      px = cx
      py = cy
    }
    job.point = 0
    return Math.max(1, quads)
  }

  /**
   * UN APLAT DANS LA TUILE (pot de peinture, T3) — ses triangles en cache
   * (`trianglesAplat`, la MÊME triangulation que le champ et la loupe : une
   * zone n'a qu'une forme), passés en px de tuile, à la couleur que la tuile
   * donnerait à un trait du même calque (opacité de calque en ALPHA, A44 — un
   * aplat est opaque, `alpha` vaut 1). Mêmes rendements
   * que le ruban : `-1` quand le lot doit être rendu d'abord, reprise au
   * triangle `job.point`, et l'aplat quasi sub-pixel à cette échelle réduit à
   * un quad sur sa bbox (le raccourci des traits, sans l'élargissement de
   * sous-échantillonnage : un aplat n'est jamais sous-échantillonné).
   *
   * Un aplat plus grand que la tuile y pose TOUS ses triangles — le rastériseur
   * découpe au bord de la cible, un sommet hors tuile n'y coûte rien de faux.
   * Son coût est donc O(triangles) par tuile touchée ; un clip par tuile est
   * une optimisation laissée à la mesure.
   */
  private appendAplat(job: BakeJob, b: TileBatch, rec: AplatRec, ox: number, oy: number, s: number, layerAlpha: number): number {
    // Un DÉGRADÉ écrit dans le lot (G2a : petit, ou au-delà du plafond de la tuile) :
    // à sa couleur MOYENNE prémultipliée et son alpha moyen (masse perçue, n°14) —
    // jamais à son premier arrêt.
    const moy = this.layerInfo.degradeHorsLot(rec) && !this.sabotageDegrades.tuileSansDegrade ? this.moyenne(rec) : null
    const eff = (moy === null ? rec.alpha : rec.alpha * moy.a) * layerAlpha
    const base = moy === null ? rec.color : moy.hex
    // l'opacité est un ALPHA (A44, cf. `appendStroke`)
    const premelange = this.sabotageFusion.premelange
    const couleur = premelange && eff < 1 ? mixToBg(base, Math.round(eff * 20) / 20, this.bgInt) : base
    b.couleur = packRgb(this.teinteFor(couleur), premelange ? 1 : Math.min(1, eff))
    b.grainMot = 0
    b.profondeur = job.prof !== null ? job.prof[job.cursor]! : 0
    const appSize = rec.wSize * s
    if (appSize < 2.5) {
      if (b.vN > 0 && b.vN + 4 > LOT_SOMMETS) return -1
      const cx = ((rec.wx0 + rec.wx1) / 2 - ox) * s
      const cy = ((rec.wy0 + rec.wy1) / 2 - oy) * s
      const h = Math.max(appSize, 0.9) / 2
      pushQuad(b, cx - h, cy - h, cx + h, cy - h, cx - h, cy + h, cx + h, cy + h)
      if (moy !== null) this.degradesMoyens++
      return 1
    }
    const tri = trianglesAplat(rec.anneaux, rec.debutsAnneaux)
    const nt = tri.length / 3
    if (nt === 0) return 1
    // PLACE : comme le ruban, l'aplat qui ne tient plus dans le lot en cours le
    // fait rendre d'abord ; seul un aplat plus gros qu'un lot VIDE est coupé.
    if (job.point === 0 && b.vN > 0 && b.vN + nt * 3 > LOT_SOMMETS) return -1
    const sc = s / rec.drawZoom
    const bx = (rec.originX - ox) * s
    const by = (rec.originY - oy) * s
    const a = rec.anneaux
    for (let t = job.point; t < nt; t++) {
      if (b.vN + 3 > LOT_SOMMETS) {
        job.point = t
        return -1
      }
      const i0 = tri[t * 3]! * 2
      const i1 = tri[t * 3 + 1]! * 2
      const i2 = tri[t * 3 + 2]! * 2
      pushTriangle(b, bx + a[i0]! * sc, by + a[i0 + 1]! * sc, bx + a[i1]! * sc, by + a[i1 + 1]! * sc, bx + a[i2]! * sc, by + a[i2 + 1]! * sc)
    }
    job.point = 0
    if (moy !== null) this.degradesMoyens++
    return Math.max(1, nt)
  }

  /**
   * CE DÉGRADÉ S'ÉCRIT-IL HORS LOT dans cette tuile (G2a) ? Un dégradé au mesh
   * (`degradeHorsLot` de l'hôte), visible (aperçu de découpe, calque masqué : les
   * écarts d'`appendStroke`), d'empreinte ≥ `DEGRADE_PETIT_PX` px de tuile, et sous
   * le plafond de passes de la tuile. Sinon le lot l'écrit, à sa couleur moyenne.
   */
  private degradeHorsLot(job: BakeJob, rec: AplatRec, s: number): boolean {
    if (this.sabotageDegrades.tuileSansDegrade || rec.previewSplit || !this.layerInfo.degradeHorsLot(rec)) return false
    if (this.layerInfo.alpha(rec.layerId) <= 0) return false
    if (rec.wSize * s < DEGRADE_PETIT_PX) return false
    return job.passesDegrade < PASSES_DEGRADE_TUILE || this.sabotageDegrades.tuileSansPlafond
  }

  /**
   * UN DÉGRADÉ DANS LA TUILE (G2a, spec § 3.6) — écrit par `dessinerDegrade` (le
   * shader de près, leçon n°66) dans la cible de la tuile, par la racine
   * PERSISTANTE (n°171), seul dans sa passe :
   *  - posé comme l'est le lot (`appendAplat`) : px de tuile = (origine − coin)·s
   *    + px de dessin · s / drawZoom ;
   *  - à la PROFONDEUR de son rang (`job.prof`, tuile à gomme) : une gomme plus
   *    récente de son calque le mord, comme de près ;
   *  - sous l'ÉTAT DE STENCIL de sa place (`job.etat`) : il LIT la base d'un calque
   *    écrêté ou l'encre sous un Alpha Lock (le blend `alpha-lock` de près n'a pas
   *    de sens ici : la tuile mêle tous les calques), et MARQUE la base ou
   *    l'étiquette d'ère de son calque là où son alpha atteint ½ (passe de
   *    marquage d'un translucide, comme l'image) ;
   *  - opacité = celle du calque, en mélange NORMAL sur le contenu de la tuile (jamais
   *    le pré-mélange vers le papier, spec § 3.6) ; les modes de calque approchés en
   *    Normal (les traits cuisent les modes natifs depuis A44).
   * Rend vrai si une passe a eu lieu (ses passes comptent dans le budget des images).
   */
  private cuireDegrade(job: BakeJob, rec: AplatRec, ox: number, oy: number, s: number): boolean {
    if (rec.peinture.genre !== 'degrade') return false
    const opacite = this.layerInfo.alpha(rec.layerId)
    const poste = (this.posteDegrade ??= new PosteDegrade(this.renderer, this.racine))
    let stencil: typeof this.stencilTuile | null = null
    if (job.etat !== null && !this.sabotageDegrades.tuileSansStencil) {
      const st = this.stencilTuile
      const ecrit = REGIMES[job.regimeLot & ETAT_REGIME]![3] !== 0
      st.job = job
      st.marquage = ecrit && !peintureOpaque(rec.peinture)
      st.muette = st.marquage
      stencil = st
    }
    const prof = job.prof !== null && !this.sabotageDegrades.tuileSansProfondeur ? job.prof[job.cursor]! / 65535 : null
    const sc = s / rec.drawZoom
    let ecrite = false
    try {
      ecrite = dessinerDegrade(
        poste, rec.anneaux, trianglesAplat(rec.anneaux, rec.debutsAnneaux), rec.peinture, this.cibleDe(job),
        (rec.originX - ox) * s, (rec.originY - oy) * s, sc, TILE_PX, prof, opacite, stencil,
      )
    } finally {
      this.stencilTuile.job = null
    }
    if (!ecrite) return false
    this.passesImage += stencil !== null && this.stencilTuile.marquage ? 2 : 1
    if (this.passesImage > this.passesImageMax) this.passesImageMax = this.passesImage
    job.passesDegrade++
    if (job.passesDegrade > this.passesDegradeTuileMax) this.passesDegradeTuileMax = job.passesDegrade
    this.degradesCuits++
    return true
  }

  /** La couleur moyenne d'un aplat dégradé (`moyennePeinture`), en cache par peinture. */
  private moyenne(rec: AplatRec): { hex: string; a: number } {
    const p = rec.peinture
    const c = this.moyennes.get(rec)
    if (c !== undefined && c.p === p && (c.anneaux === rec.anneaux || this.sabotageDegrades.moyenneParPeinture)) return c
    if (p.genre !== 'degrade') return { hex: rec.color, a: 1 }
    const m = moyennePeinture(p, rec.anneaux, rec.debutsAnneaux, trianglesAplat(rec.anneaux, rec.debutsAnneaux), rec.minX, rec.minY, rec.maxX, rec.maxY)
    const hex = '#' + [m[0], m[1], m[2]].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')
    const r = { p, anneaux: rec.anneaux, hex, a: m[3] }
    this.moyennes.set(rec, r)
    return r
  }

  /**
   * UN PAS DE COLLECTE QUAND LE DOCUMENT PORTE DES APLATS (T3) OU DES IMAGES
   * (T4) — le même pas budgété que `processBake`, qui range en plus chaque aplat
   * et chaque image À PART (`job.aplats`, `job.images`) au lieu de les mêler aux
   * traits que le « 1 sur N » trie. La
   * lecture de `forme` porte sur l'objet que `queryStep` vient de lire, pas sur
   * une passe après coup. Rend vrai quand le parcours est terminé.
   */
  private collecterAvecAplats(job: BakeJob, curseur: SpatialCursor): boolean {
    const ids = job.ids
    const aplats = (job.aplats ??= [])
    const images = (job.images ??= [])
    const strokes = this.strokes
    // une IMAGE d'étage n'a pas de tuile (son niveau et son emprise sont en
    // unités de racine — `imageArrivee`, `rafraichir`) : hors racine, écartée
    const racine = job.nd === 0
    return job.index.queryStep(curseur, COLLECT_BUDGET, (id) => {
      const forme = strokes[id]!.forme
      if (forme === undefined) ids.push(id)
      else if (forme === 'aplat') aplats.push(id)
      // Une IMAGE (T4) : à part elle aussi, jamais « 1 sur N ».
      else if (racine) images.push(id)
    })
  }

  /** Phase finale : la texture est complète, on l'installe dans la pyramide. */
  private finishBake(job: BakeJob): void {
    this.job = null
    this.cuissons++
    if (job.nd === 0) this.cuissonsRacine++
    const texture = job.texture!
    // RECUISSON DOUCE (T4, `rafraichir`) : la tuile périmée est REMPLACÉE EN PLACE
    // — même sprite, même fondu, même âge LRU ; seule sa texture change. Rien
    // n'apparaît, rien ne disparaît : ni fondu (leçon n°47), ni trou (n°13).
    const ancienne = this.tiles.get(job.key)
    if (ancienne !== undefined) {
      const avant = ancienne.texture
      ancienne.sprite.texture = texture
      ancienne.texture = texture
      ancienne.perimee = 0
      ancienne.lastUsed = this.clock
      avant.destroy(true)
      return
    }
    const sprite = new Sprite(texture)
    sprite.visible = false
    sprite.alpha = 0 // naît invisible : le fondu d'apparition fait le reste
    sprite.zIndex = job.level // les tuiles fines par-dessus les grossières
    this.layer.addChild(sprite)
    this.tiles.set(job.key, {
      key: job.key,
      nd: job.nd,
      level: job.level,
      tx: job.tx,
      ty: job.ty,
      texture,
      sprite,
      lastUsed: this.clock,
      alpha: 0,
      tenue: false,
      perimee: 0,
    })
  }
}
