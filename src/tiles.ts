import { Container, Geometry, GlProgram, Graphics, Mesh, RenderTarget, RenderTexture, Shader, Sprite, State, type Renderer } from 'pixi.js'
import { packRgb } from './chunks'
import { grainFrame, grainTexture } from './grain'
import type { StrokeRec } from './types'
import type { SpatialIndex, SpatialCursor } from './spatial'
import type { Camera } from './camera'
import { sortIdsByLayerThenOrder } from './order'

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
  level: number
  tx: number
  ty: number
  texture: RenderTexture
  sprite: Sprite
  lastUsed: number
  /** Opacité courante du fondu (0 → 1 voulu, → 0 retiré). */
  alpha: number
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
  /** rgba8 prémultiplié par sommet (`packRgb`) — toujours opaque ici : la
   * couleur d'une tuile est déjà pré-mélangée vers le fond (leçon n°14). */
  col: Uint32Array
  /** GRAIN (8.9) : intensité par sommet sur 8 bits, canal x — le format et la
   * quantification des chunks (`Chunk.append`), donc la même matière de près
   * et de loin. Canal y libre (jamais écrit, zéro). */
  grain: Uint8Array
  /** PROFONDEUR par sommet (A32), en z de clip : celle du RANG du trait dans le
   * tri (calque, order) quand la tuile porte une gomme (`BakeJob.prof`), 0
   * sinon — exactement le z d'avant, profondeur inutilisée. */
  dep: Float32Array
  /** Uint16 : la capacité (`LOT_SOMMETS`) tient dans 16 bits, SOUS l'index de
   * redémarrage 0xFFFF (cf. `LOT_SOMMETS`). */
  idx: Uint16Array
  /** Sommets écrits. */
  vN: number
  idxN: number
  /** Couleur, grain et profondeur du trait EN COURS d'écriture :
   * `appendStroke` les pose avant ses quads, `pushQuad` les recopie sur chaque
   * sommet. */
  couleur: number
  grainOctet: number
  profondeur: number
}

/**
 * Capacité FIXE d'un lot : 65 532 sommets, soit 16 383 quads et ~1,4 Mo de
 * tableaux (dont 256 Ko de profondeur, A32). Un lot plein fait une passe ; une
 * tuile en fait autant qu'il faut de lots pour sa géométrie (1 pour une tuile
 * ordinaire de la vue d'ensemble), jamais une par couleur. Un lot ne DÉBORDE
 * jamais : il est rendu avant le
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
    grain: new Uint8Array(LOT_SOMMETS * 2),
    dep: new Float32Array(LOT_SOMMETS),
    idx: new Uint16Array((LOT_SOMMETS / 4) * 6),
    vN: 0,
    idxN: 0,
    couleur: 0,
    grainOctet: 0,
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
  const gr = b.grainOctet
  g[v * 2] = gr; g[v * 2 + 2] = gr; g[v * 2 + 4] = gr; g[v * 2 + 6] = gr
  const d = b.dep
  const z = b.profondeur
  d[v] = z; d[v + 1] = z; d[v + 2] = z; d[v + 3] = z
  b.vN = v + 4
  const idx = b.idx
  let m = b.idxN
  idx[m++] = v; idx[m++] = v + 1; idx[m++] = v + 2
  idx[m++] = v + 1; idx[m++] = v + 3; idx[m++] = v + 2
  b.idxN = m
}

/**
 * LE SHADER DES LOTS DE TUILE — celui des chunks (`chunks.ts`) sans ce qu'une
 * tuile n'a pas : ni fondu de naissance (la tuile a le sien, sur son sprite), ni
 * profondeur d'EMPILEMENT (l'ordre est celui des quads). La profondeur `aDepth`
 * ne sert qu'à la GOMME (A32), et seulement dans une tuile qui en porte une
 * (`BakeJob.prof`) : ailleurs elle vaut 0, le z d'avant. La couleur et la
 * formule du grain sont les MÊMES, mot pour mot : leçon n°14, une couleur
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
  in vec2 aGrain;
  in float aDepth;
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
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, aDepth, 1.0);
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
      finalColor = vec4(mix(uGrainPapier, vColor.rgb, f), vColor.a);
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
 * même garde que `ETAT_CAPTURE` dans `exporter.ts`.
 */
const ETAT_CLEAR_PROFONDEUR = new State()

/**
 * Approximation de l'opacité dans les tuiles : couleur pré-mélangée vers le
 * FOND de canvas (papier par défaut). Exact au-dessus du fond, approché
 * au-dessus d'encre — mais la teinte ne SAUTE plus quand la vue bascule
 * meshes ↔ tuiles. `bg` = fond en entier 0xrrggbb.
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

interface BakeJob {
  key: string
  level: number
  tx: number
  ty: number
  /** Phase 1 : collecte incrémentale des ids (curseur quadtree résumable) —
   * jamais une pointe de ~100 ms sur un nuage d'un million de traits. */
  collect: SpatialCursor | null
  ids: number[]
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
  /** GOMME (A32) : profondeur de `ids[i]`, dérivée de son rang dans le tri —
   * `null` quand la tuile ne porte aucune gomme, et la cuisson est alors
   * exactement celle d'avant (cf. `gommesEnTete`). */
  prof: Float32Array | null
}

export class TileField {
  readonly layer = new Container()
  /** Vrai quand toutes les tuiles du niveau courant sont cuites et affichées. */
  coverageComplete = true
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
  private tiles = new Map<string, Tile>()
  private job: BakeJob | null = null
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
   */
  private cibleGomme: RenderTarget | null = null

  constructor(
    private renderer: Renderer,
    private index: SpatialIndex<StrokeRec>,
    private strokes: StrokeRec[],
    /** `#rrggbb` → `0xrrggbb` (`teinteDe`, main.ts), sans allocation : la
     * couleur d'un trait devient un attribut de SOMMET (`packRgb`), jamais une
     * texture par couleur (constat A30 — une IOSurface par texture de canvas,
     * 16 384 au plus) ni une passe par couleur (A31). */
    private teinteFor: (color: string) => number,
    /** Vague 3 : les tuiles cuisent le document À PLAT — ordre (calque,
     * id), calques masqués sautés, opacité de calque pré-mélangée. Les
     * blend modes sont approximés en Normal dans le champ lointain
     * (documenté, docs/vague3-calques.md §1.7). */
    private layerInfo: { order(layerId: number): number; alpha(layerId: number): number },
  ) {
    this.layer.sortableChildren = true
  }

  /** Lié une fois pour toutes : le tri d'empilement le reçoit à chaque cuisson
   * de tuile, on ne veut pas d'une closure neuve par cuisson. */
  private layerOrderOf = (layerId: number): number => this.layerInfo.order(layerId)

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
   * COMPTEUR D'INVALIDATIONS — la sonde qui compte, elle, à tous les coups.
   *
   * `jobsAbandonnes` ne monte que si une cuisson était EN VOL au moment de
   * l'appel : à vue claire il reste à zéro, et un instrument qui répond zéro
   * quel que soit le défaut ne mesure rien. Celui-ci compte les APPELS, c'est-
   * à-dire exactement la grandeur en cause — un par trait ou un par pas.
   */
  invalidations = 0

  /** Invalide les tuiles touchées par une bbox monde (nouveau trait). */
  invalidate(wx0: number, wy0: number, wx1: number, wy1: number): void {
    this.invalidations++
    for (const [key, t] of this.tiles) {
      const s = 2 ** t.level
      const w = TILE_PX / s
      if (t.tx * w <= wx1 && (t.tx + 1) * w >= wx0 && t.ty * w <= wy1 && (t.ty + 1) * w >= wy0) {
        this.dropTile(key, t)
      }
    }
    this.abandonJob() // au pire on recuit, c'est rare
  }

  /** Origine flottante déplacée : la grille monde a changé, tout recuit. */
  clear(): void {
    for (const [key, t] of this.tiles) this.dropTile(key, t)
    this.abandonJob()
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
  update(camera: Camera, active: boolean, allowAncestors: boolean, allowBake: boolean, dtMs: number): void {
    this.clock++

    // --- sélection : les tuiles qui participent au continuum cette frame ---
    const wanted = new Set<string>()
    let bestWanted: { level: number; tx: number; ty: number; d: number } | null = null
    let absent = 0 // tuiles du niveau courant jamais cuites (candidates)
    let notReady = 0 // absentes OU pas finies d'apparaître (fondu en cours)

    if (active) {
      const L = TileField.levelFor(camera.zoom)
      const s = 2 ** L
      const w = TILE_PX / s
      // Le rectangle MONDE de la vue vient de la caméra (T22) : sous rotation,
      // c'est l'AABB du quad, donc plus de tuiles demandées aux coins — la
      // grille qui suit ne change pas d'une ligne, elle en couvre juste plus.
      const [wx0, wy0, wx1, wy1] = camera.viewWorldBounds()
      const tx0 = Math.floor(wx0 / w)
      const ty0 = Math.floor(wy0 / w)
      const tx1 = Math.floor(wx1 / w)
      const ty1 = Math.floor(wy1 / w)

      // Relève hiérarchique : l'ancêtre CUIT le plus proche (flou mais
      // stable). Remplace l'ancien scan « toute tuile qui intersecte la
      // vue », dont la sélection instable faisait surgir/disparaître des
      // fantômes (les « traits parasites » de Reda).
      const wantAncestor = (tx: number, ty: number): void => {
        if (!allowAncestors) return
        for (let up = 1; up <= MAX_ANCESTOR_LEVELS; up++) {
          const k = 2 ** up
          const ak = `${L - up}:${Math.floor(tx / k)}:${Math.floor(ty / k)}`
          const anc = this.tiles.get(ak)
          if (anc) {
            wanted.add(ak)
            anc.lastUsed = this.clock
            return
          }
        }
      }

      if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) <= 120) {
        const missing = new Set<string>()
        for (let ty = ty0; ty <= ty1; ty++) {
          for (let tx = tx0; tx <= tx1; tx++) {
            const key = `${L}:${tx}:${ty}`
            const tile = this.tiles.get(key)
            if (tile) {
              wanted.add(key)
              tile.lastUsed = this.clock
              if (tile.alpha < 1) {
                // apparition en cours : garder l'ancêtre dessous → fondu croisé
                notReady++
                wantAncestor(tx, ty)
              }
              continue
            }
            absent++
            notReady++
            missing.add(`${tx}:${ty}`)
            wantAncestor(tx, ty)
            // Candidate à la cuisson, la plus proche du centre d'abord.
            const dcx = (tx + 0.5) * w - camera.x
            const dcy = (ty + 0.5) * w - camera.y
            const d = dcx * dcx + dcy * dcy
            if (!bestWanted || d < bestWanted.d) bestWanted = { level: L, tx, ty, d }
          }
        }
        // Dézoom : les DESCENDANTS directs d'une tuile manquante (ce qu'on
        // voyait il y a un instant) restent en patchwork sur leur ancêtre.
        if (missing.size > 0) {
          for (const [key, t] of this.tiles) {
            const dl = t.level - L
            if (dl <= 0 || dl > MAX_DESCENDANT_LEVELS || wanted.has(key)) continue
            const k = 2 ** dl
            if (missing.has(`${Math.floor(t.tx / k)}:${Math.floor(t.ty / k)}`)) {
              wanted.add(key)
              t.lastUsed = this.clock
            }
          }
        }
        this.coverageComplete = notReady === 0
      } else {
        // Grille trop vaste (fenêtre géante) : pas de tuilage possible — le
        // signaler comme couverture incomplète garde les chunks affichés au
        // lieu d'un écran vide.
        this.coverageComplete = false
      }

      // Cuisson incrémentale (accélérée tant que des tuiles manquent :
      // c'est la phase où l'utilisateur attend la couverture) — bornée par
      // un budget TEMPS : jamais de saccade imputable à la cuisson.
      if (allowBake) {
        // Un zoom rapide traverse plusieurs niveaux : abandonner le job d'un
        // niveau périmé, sinon les cuissons obsolètes se sérialisent et
        // affament le niveau courant (couverture qui « n'arrive jamais »).
        if (this.job && this.job.level !== L) this.abandonJob()
        if (!this.job && bestWanted) this.startBake(bestWanted.level, bestWanted.tx, bestWanted.ty)
        const t0 = performance.now()
        if (this.job) this.processBake()
        while (this.job && absent > 1 && performance.now() - t0 < 3) this.processBake()
      }
    }

    // --- fondus + placement : le continuum remplace la bascule binaire ---
    for (const [key, t] of this.tiles) {
      const target = wanted.has(key) ? 1 : 0
      if (t.alpha < target) t.alpha = Math.min(1, t.alpha + dtMs / FADE_IN_MS)
      else if (t.alpha > target) t.alpha = Math.max(0, t.alpha - dtMs / FADE_OUT_MS)
      t.sprite.alpha = t.alpha
      const vis = t.alpha > 0
      t.sprite.visible = vis
      if (vis) {
        const ts = 2 ** t.level
        const tw = TILE_PX / ts
        // Le sprite est ancré à son coin haut-gauche MONDE : sa rotation propre
        // pivote donc autour du point qu'on vient de placer, et la tuile se
        // pose exactement sur l'encre qu'elle remplace (T22).
        const sx = camera.worldToScreenX(t.tx * tw, t.ty * tw)
        const sy = camera.worldToScreenY(t.tx * tw, t.ty * tw)
        t.sprite.position.set(sx, sy)
        t.sprite.scale.set(camera.zoom / ts)
        t.sprite.rotation = camera.angle
      }
    }

    // Éviction LRU (jamais une tuile encore visible, même en fondu).
    if (this.tiles.size > MAX_TILES) {
      let oldest: Tile | null = null
      for (const t of this.tiles.values()) {
        if (t.sprite.visible) continue
        if (!oldest || t.lastUsed < oldest.lastUsed) oldest = t
      }
      if (oldest) this.dropTile(oldest.key, oldest)
    }
  }

  private startBake(level: number, tx: number, ty: number): void {
    const s = 2 ** level
    const w = TILE_PX / s
    // Seuil très bas : les traits sub-pixel restent visibles (rendus en un
    // quad chacun) — sinon un dézoom extrême blanchit tout le nuage.
    this.job = {
      key: `${level}:${tx}:${ty}`,
      level,
      tx,
      ty,
      collect: this.index.queryStart(tx * w, ty * w, (tx + 1) * w, (ty + 1) * w, 0.05 / s),
      ids: [],
      cursor: 0,
      point: 0,
      widthBoost: 1,
      texture: null,
      fond: false,
      prof: null,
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
      if (!this.index.queryStep(job.collect, COLLECT_BUDGET, (id) => ids.push(id))) return
      job.collect = null
      // Au-delà du plafond : sous-échantillonnage UNIFORME (1 sur N) — jamais
      // de troncature spatiale (leçon : les « escaliers » blancs du quadtree).
      if (ids.length > MAX_STROKES_PER_TILE) {
        const stride = Math.ceil(ids.length / MAX_STROKES_PER_TILE)
        const sampled: number[] = []
        for (let i = 0; i < ids.length; i += stride) sampled.push(ids[i]!)
        job.ids = sampled
        // 1 trait sur N dessiné → chaque trait ×√N plus large : la densité
        // d'encre perçue ne saute plus d'un niveau de la pyramide à l'autre.
        job.widthBoost = Math.sqrt(stride)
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
    while (budget > 0 && job.cursor < job.ids.length) {
      const rec = this.strokes[job.ids[job.cursor]!]!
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
   * Le pas de profondeur est `1 / (n + 1)` en z de clip, soit ≥ 8,3e-6 après la
   * transformation de viewport pour n ≤ 60 000 (`MAX_STROKES_PER_TILE`) : ~140
   * quanta du tampon D24, loin du piège de la leçon n°42 (≥ 4 visés).
   *
   * LE NEUTRE EST UN COURT-CIRCUIT (leçon n°76) : sans gomme dans la tuile, rien
   * n'est alloué ni réordonné, `prof` reste `null` et la cuisson est exactement
   * celle d'avant — même cible, z = 0, aucun test de profondeur.
   */
  private gommesEnTete(job: BakeJob): void {
    const strokes = this.strokes
    const ids = job.ids
    const n = ids.length
    let gommes = 0
    for (let i = 0; i < n; i++) if (strokes[ids[i]!]!.erase) gommes++
    if (gommes === 0) return
    const prof = new Float32Array(n)
    const out = ids.slice()
    let k = 0
    for (let a = 0; a < n; ) {
      const calque = strokes[ids[a]!]!.layerId
      let b = a + 1
      while (b < n && strokes[ids[b]!]!.layerId === calque) b++
      // Deux passages sur la plage du calque : ses gommes, puis son encre — dans
      // l'ordre du tri l'un comme l'autre, chacun à la profondeur de son rang.
      for (let i = a; i < b; i++) {
        if (!strokes[ids[i]!]!.erase) continue
        out[k] = ids[i]!
        prof[k++] = 1 - (i + 1) / (n + 1)
      }
      for (let i = a; i < b; i++) {
        if (strokes[ids[i]!]!.erase) continue
        out[k] = ids[i]!
        prof[k++] = 1 - (i + 1) / (n + 1)
      }
      a = b
    }
    job.ids = out
    job.prof = prof
  }

  /** La cible d'une cuisson : la texture de la tuile, ou la cible à profondeur
   * quand la tuile porte une gomme (A32). */
  private cibleDe(job: BakeJob): RenderTexture | RenderTarget {
    if (job.prof === null) return job.texture!
    return (this.cibleGomme ??= new RenderTarget({ width: TILE_PX, height: TILE_PX, colorTextures: 1, depth: true }))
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
        aGrain: { buffer: b.grain.subarray(0, b.vN * 2), format: 'unorm8x2' },
        aDepth: { buffer: b.dep.subarray(0, b.vN), format: 'float32' },
      },
      indexBuffer: b.idx.subarray(0, b.idxN),
    })
    const mesh = new Mesh({ geometry, shader: this.shaderLots() })
    if (job.prof !== null) {
      // Tuile à gomme (A32) : test + écriture, comme les chunks. La bande, de
      // couleur nulle, n'écrit que sa profondeur (blend normal prémultiplié).
      mesh.state.depthTest = true
      mesh.state.depthMask = true
    }
    this.racine.addChild(mesh)
    try {
      this.renderer.render({ container: this.racine, target: this.cibleDe(job), clear: false })
    } finally {
      mesh.destroy()
      geometry.destroy(true)
    }
    b.vN = 0
    b.idxN = 0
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
    // calque masqué : le trait n'existe pas dans le champ lointain
    const layerAlpha = this.layerInfo.alpha(rec.layerId)
    if (layerAlpha <= 0) return 0
    const sc = s / rec.drawZoom
    const bx = (rec.originX - ox) * s
    const by = (rec.originY - oy) * s
    const half = (Math.max(rec.brush.size * sc, 0.9) / 2) * job.widthBoost
    // couleur de sommet = couleur résolue (opacité trait × calque pré-mélangée
    // vers le fond). Gomme pixel : couleur NULLE — elle n'écrit que sa
    // profondeur, et ne mord que l'encre plus ancienne de SON calque (A32,
    // `gommesEnTete`) ; plus jamais un ruban couleur du fond, qui perçait tous
    // les calques du dessous.
    const eff = rec.alpha * layerAlpha
    const couleur = eff < 1 ? mixToBg(rec.color, Math.round(eff * 20) / 20, this.bgInt) : rec.color
    // La gomme n'est jamais grainée (sa géométrie sculpte la profondeur).
    const grain = rec.erase ? 0 : (rec.brush.grain ?? 0)
    // Les traits arrivent triés (calque, order) et s'écrivent à la suite dans
    // le lot : l'empilement est celui du tri (gommes en tête de leur calque).
    b.couleur = rec.erase ? 0 : packRgb(this.teinteFor(couleur), 1)
    b.grainOctet = grain > 0 ? Math.round(grain * 255) : 0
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

  /** Phase finale : la texture est complète, on l'installe dans la pyramide. */
  private finishBake(job: BakeJob): void {
    this.job = null
    this.cuissons++
    const texture = job.texture!
    const sprite = new Sprite(texture)
    sprite.visible = false
    sprite.alpha = 0 // naît invisible : le fondu d'apparition fait le reste
    sprite.zIndex = job.level // les tuiles fines par-dessus les grossières
    this.layer.addChild(sprite)
    this.tiles.set(job.key, {
      key: job.key,
      level: job.level,
      tx: job.tx,
      ty: job.ty,
      texture,
      sprite,
      lastUsed: this.clock,
      alpha: 0,
    })
  }
}
