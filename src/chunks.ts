import { Buffer, BufferUsage, Geometry, GlProgram, Mesh, Shader, UniformGroup } from 'pixi.js'
import { grainFrame, grainTexture } from './grain'
import type { StrokeGeometry } from './tessellate'

/**
 * Moteur chunké (tranche A — voir docs/moteur-millions.md) : la géométrie de
 * centaines de traits fusionnée dans UN mesh par chunk, couleur ET opacité
 * par sommet (rgba8 prémultiplié), un draw call par chunk. 12 octets/sommet.
 *
 * Append incrémental : écriture dans les typed arrays + update partiel des
 * buffers. Croissance : buffers remplacés (jamais de mutation hasardeuse d'un
 * mesh en scène au-delà du chemin éprouvé du mesh live). Suppression : les
 * indices du trait sont dégénérés (0,0,0) — compaction paresseuse plus tard.
 */

// Contrat GL du pipe Mesh de Pixi v8 : uniformes simples synchronisés par
// nom depuis les bind groups 100 (globaux) et 101 (locaux — uTransformMatrix
// est le transform du mesh, donc du chunk).
const VERTEX_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 aPosition;
  in vec4 aColor;
  in float aDepth;
  in float aBirth;
  // GRAIN (8.9) : intensité PAR SOMMET, donc par trait — un chunk mêle les
  // brosses, et une intensité par chunk aurait grainé les voisins d'un trait
  // grainé. Le canal y reste libre pour un second paramètre de matière.
  in vec2 aGrain;
  out vec4 vColor;

  uniform mat3 uProjectionMatrix;
  uniform mat3 uWorldTransformMatrix;
  uniform vec4 uWorldColorAlpha;
  uniform mat3 uTransformMatrix;
  uniform float uNow;
  // GRAIN (8.9) : l'affine LOCAL → MONDE de CE chunk — (origine monde x,
  // origine monde y, 1 / échelle du chunk). Les sommets sont relatifs à
  // l'origine du chunk (cf. Chunk.append), donc ce passage au monde est une
  // CONSTANTE du chunk : il ne dépend ni de la caméra, ni de la passe en cours.
  //
  // Il l'a dépendu, et c'était le défaut : reconstruire le monde en repassant
  // par l'ÉCRAN (uWorldTransformMatrix × uTransformMatrix, puis une matrice
  // écran → monde de la frame) suppose que la passe rendue EST celle de
  // l'écran. Toute passe à racine translatée mentait — extraction de vignette
  // ou de planche à cadre non aligné (grain décalé de −(cadre mod motif)), et
  // export PNG (piloté hors ticker : le grain y prenait le repère de la
  // dernière frame AFFICHÉE, donc la mauvaise échelle ET la mauvaise position).
  uniform vec3 uGrainMonde;
  uniform float uGrainEchelle;

  out float vRamp;
  out float vGrain;
  // highp DES DEUX CÔTÉS (le fragment est en mediump) : une coordonnée monde
  // dépasse 65 504 dès qu'on s'éloigne de l'origine flottante, et un fp16 y
  // écraserait le motif en bandes.
  out highp vec2 vMonde;

  void main() {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    // profondeur = ordre de création : le GPU impose l'empilement au pixel
    // près, quel que soit l'ordre de dessin des chunks
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, aDepth, 1.0);
    vColor = aColor * uWorldColorAlpha;
    // fondu d'apparition (tranche D) : progression 0→1 en ~150 ms —
    // aBirth = 0 pour un trait déjà établi (vRamp ≥ 1 aussitôt)
    vRamp = (uNow - aBirth) * 6.667;
    vGrain = aGrain.x;
    // Le sommet en MONDE, puis en motifs. Deux multiplications et une addition
    // par sommet — aucun produit de matrice, et aucune lecture du repère de la
    // passe : c'est ce qui rend le grain identique à l'écran, dans une
    // extraction et dans un fichier exporté.
    vMonde = (aPosition * uGrainMonde.z + uGrainMonde.xy) * uGrainEchelle;
  }
`

const FRAGMENT_SRC = /* glsl */ `#version 300 es
  precision mediump float;
  in vec4 vColor;
  in float vRamp;
  in float vGrain;
  // highp : cf. la déclaration jumelle du vertex — la précision par défaut de
  // ce fragment est mediump, et le monde n'y tient pas.
  in highp vec2 vMonde;
  uniform sampler2D uGrainTex;
  // Couleur du PAPIER : c'est vers elle que le grain ramène l'encre. Poussée
  // une fois par frame avec la taille du motif, depuis le fond du document.
  uniform vec3 uGrainPapier;
  out vec4 finalColor;

  void main() {
    // Émergence par TRAMAGE (Bayer 4×4), pas par alpha : un fragment écarté
    // n'écrit NI couleur NI profondeur — un trait en cours d'apparition ne
    // peut donc jamais « trouer » les traits plus anciens sous lui via le
    // depth test (les recouvrements qui disparaissaient au zoom, retour Reda).
    if (vRamp < 1.0) {
      const float bayer[16] = float[16](
        0.5, 8.5, 2.5, 10.5,
        12.5, 4.5, 14.5, 6.5,
        3.5, 11.5, 1.5, 9.5,
        15.5, 7.5, 13.5, 5.5
      );
      ivec2 p = ivec2(mod(gl_FragCoord.xy, 4.0));
      if (vRamp * 16.0 < bayer[p.x + p.y * 4]) discard;
    }
    /**
     * LE NEUTRE EST UN COURT-CIRCUIT, jamais un facteur à 1 (leçon n°76,
     * portée au GPU). Sans intensité, on ne prélève PAS : un texture() posé
     * inconditionnellement coûterait un accès mémoire par fragment sur tout le
     * document, y compris pour les 100 % d'utilisateurs qui n'ont pas de
     * grain — et l'octet de sortie devrait alors se prouver identique au lieu
     * de l'être par construction.
     *
     * (Aucun accent grave dans ce commentaire : il vit DANS un template
     * literal, et un accent grave y fermerait la chaîne — la SyntaxError de la
     * leçon n°86, rejouée ici pendant l'écriture de cette tranche.)
     */
    if (vGrain > 0.0) {
      // LA COULEUR VA VERS LE PAPIER, L'ALPHA RESTE PLEIN — et ce n'est pas un
      // goût. Moduler l'ALPHA d'un ruban qui se recouvre lui-même ne peut pas
      // tenir : chaque fragment recompose vers l'opaque, et le grain visible
      // finit par dépendre du nombre de recouvrements, donc de la géométrie.
      // Mesuré : alpha moyen 230 là où la formule en prédisait 127. En
      // modulant la couleur, tous les fragments d'un même point monde écrivent
      // la MÊME valeur et le recouvrement devient sans effet.
      // Le grain est réservé à l'encre OPAQUE (arbitrage de la tranche), donc
      // vColor prémultipliée vaut sa couleur droite : le mix est licite tel quel.
      float g = texture(uGrainTex, vMonde).a;
      float f = mix(1.0, g, vGrain);
      finalColor = vec4(mix(uGrainPapier, vColor.rgb, f), vColor.a);
    } else {
      finalColor = vColor;
    }
  }
`

/**
 * UN objet Shader PAR CHUNK, et ce n'est pas un renoncement au shader unique :
 * le programme GL compilé et le groupe d'uniformes de FRAME sont partagés par
 * RÉFÉRENCE ; seul le petit groupe du repère (`uGrainMonde`, trois flottants)
 * est propre à chaque chunk. Le grain a besoin d'une grandeur par chunk, et
 * Pixi ne lie les uniformes que par le shader du mesh.
 *
 * Ce que ça coûte, mesuré au source de Pixi (leçon n°8) : `GlShaderSystem.bind`
 * mémorise la fonction de synchronisation PAR PROGRAMME (`_shaderSyncFunctions`
 * indexé par `glProgram._key`) et la génère depuis le PREMIER shader lié — elle
 * n'adresse ensuite les ressources que par indices de groupe/liaison. Tous nos
 * shaders doivent donc déclarer EXACTEMENT les mêmes ressources dans le MÊME
 * ordre : c'est pourquoi il n'existe qu'un seul site de construction, ici. Le
 * groupe du repère n'est PAS `isStatic` : il se ré-uploade à chaque liaison,
 * donc aucun site ne peut oublier de le marquer sale (le setter généré compare
 * d'abord la valeur en cache du programme — deux chunks de même ancre ne font
 * même pas l'appel GL).
 */
/** Le programme et le groupe de FRAME (une écriture par frame pour tous les
 * chunks) naissent ENSEMBLE, dans un seul objet : deux `let` nullables auraient
 * laissé au compilateur l'idée qu'un shader peut se construire avec l'un sans
 * l'autre — et à ce moment-là Pixi jette sur une ressource nulle. */
let shared: { program: GlProgram; anim: UniformGroup } | null = null

function chunkShader(repere: Float32Array): Shader {
  if (!shared) {
    shared = {
      program: GlProgram.from({ vertex: VERTEX_SRC, fragment: FRAGMENT_SRC }),
      anim: new UniformGroup({ uNow: { value: 1e9, type: 'f32' } }),
    }
  }
  const tex = grainTexture()
  return new Shader({
    glProgram: shared.program,
    // Groupes d'uniformes custom, synchronisés par nom à chaque bind (contrat
    // GlShaderSystem/GlMeshAdaptor — groupes 100/101 réservés au pipe).
    // Le SAMPLER suit le contrat lu dans `GlMeshAdaptor` : la source ET son
    // style, sous deux noms distincts (leçon n°8 — lire le source de Pixi
    // plutôt que deviner l'API).
    resources: {
      chunkAnim: shared.anim,
      // Le groupe de FRAME du grain (taille du motif, couleur du papier) est
      // celui de `grain.ts`, PARTAGÉ avec le shader des meshes : une écriture
      // par frame sert les deux programmes, et la taille du motif ne peut donc
      // pas dire deux choses selon le chemin de rendu (leçon n°14).
      grainFrame,
      chunkRepere: { uGrainMonde: { value: repere, type: 'vec3<f32>' } },
      uGrainTex: tex.source,
      uGrainTexSampler: tex.source.style,
    },
  })
}

/**
 * CE QUE LE CACHE DE SCÈNE DOIT SAVOIR DES CHUNKS (`LayerStack.cacheTrace`).
 *
 * `epoque` : incrémentée par CHAQUE écriture qui change ce qu'un chunk dessine —
 * création, tampons téléversés, indices morts, couleurs, ancre de grain,
 * destruction. Ce sont les méthodes de `Chunk` ci-dessous, et il n'y en a pas
 * d'autre : tout ce que le GPU lit d'un chunk passe par elles. Un entier par
 * appel, rien de plus sur le chemin d'un trait.
 *
 * `naissanceMax` / `horloge` : un chunk né en fondu change d'image à chaque
 * frame pendant `FONDU_S` sans qu'aucun tampon ne bouge (`uNow` avance seul).
 * Le cache ne se pose pas tant qu'une naissance est en cours.
 */
export const etatChunks = { epoque: 0, naissanceMax: 0, horloge: 0 }
/** Les meshes de chunk, et eux seuls : le cache de scène ne sait suivre
 * qu'eux (tout ce qu'ils dessinent passe par les méthodes de `Chunk`). */
export const meshesDeChunk = new WeakSet<object>()
/** Durée du fondu de naissance du shader (`vRamp = (uNow − aBirth) × 6,667`
 * atteint 1 à 0,15 s), plus une marge pour la précision f32 de `uNow`. */
export const FONDU_S = 0.2

/** Horloge du fondu d'apparition, en secondes (une écriture par frame,
 * partagée par tous les chunks via le groupe de frame). */
export function setChunkClock(seconds: number): void {
  etatChunks.horloge = seconds
  if (shared) {
    ;(shared.anim.uniforms as { uNow: number }).uNow = seconds
  }
}

/** Emplacement d'un trait dans un chunk (pour suppression/re-tessellation). */
export interface ChunkSlot {
  indexStart: number
  indexCount: number
  vertexStart: number
  vertexCount: number
  /** Instant de naissance (s) du fondu d'apparition — 0 = déjà établi. */
  birth: number
}

/**
 * rgba8 prémultiplié depuis un RVB DÉJÀ décodé (`0xrrggbb`) + alpha.
 *
 * Le cœur de `packColor`, extrait pour la recoloration EN MASSE (vague 9, T1) :
 * un ajustement de calque repacke la couleur de 100 000 traits, et relire une
 * chaîne `#rrggbb` par trait, c'est une expression régulière par trait pour une
 * donnée que l'appelant tient déjà en entier. Une seule algèbre pour les deux
 * portes — la prémultiplication et ses arrondis ne peuvent pas diverger.
 */
export function packRgb(rgb: number, alpha: number): number {
  const a = Math.max(0, Math.min(1, alpha))
  const r = Math.round(((rgb >> 16) & 255) * a)
  const g = Math.round(((rgb >> 8) & 255) * a)
  const b = Math.round((rgb & 255) * a)
  return (Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r // little-endian ABGR
}

/** rgba8 prémultiplié depuis '#rrggbb' + alpha. */
export function packColor(hex: string, alpha: number): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  return packRgb(m ? parseInt(m[1]!, 16) : 0, alpha)
}

export class Chunk {
  mesh: Mesh<Geometry, Shader>
  private pos: Float32Array
  private col: Uint32Array
  private dep: Float32Array
  private birth: Float32Array
  /** GRAIN (8.9) : intensité par sommet, deux octets — `unorm8x2`, le plus
   * petit format de sommet que WebGPU expose. Sur ~28 octets par sommet
   * (position 8, couleur 4, profondeur 4, naissance 4, plus ~8 d'indices),
   * c'est +7 % — le prix d'une intensité PAR TRAIT dans un chunk qui en mêle
   * des centaines. `.y` reste libre pour un second paramètre de matière. */
  private grain: Uint8Array
  /** GRAIN (8.9) : (origine monde x, origine monde y, 1 / échelle) — l'affine
   * locale → monde du chunk, celle-là même que `ChunkField.convert` inverse
   * pour ranger les sommets. Uniforme du shader : la MÊME instance est tenue
   * par le groupe d'uniformes, donc une écriture en place suffit. */
  private repere: Float32Array
  private idx: Uint32Array
  private posBuf: Buffer
  private colBuf: Buffer
  private depBuf: Buffer
  private birthBuf: Buffer
  private grainBuf: Buffer
  private idxBuf: Buffer
  usedVerts = 0
  usedIdx = 0
  /** Sommets/indices morts (traits supprimés) — déclenche la compaction. */
  deadIdx = 0

  /**
   * `wx`/`wy`/`scale` : l'ancre MONDE du chunk et son échelle — les deux
   * appelants (`makeEntry` et `openFresh`) les connaissent déjà, ce sont les
   * champs jumeaux de `ChunkEntry`. AUCUNE valeur par défaut, volontairement :
   * un chunk sans ancre grainerait au mauvais endroit en silence, et c'est
   * exactement la classe « champ oublié à un site sur deux » (leçon n°79) —
   * ici le compilateur la ferme.
   */
  constructor(vertexCapacity: number, indexCapacity: number, wx: number, wy: number, scale: number) {
    this.repere = new Float32Array([wx, wy, 1 / scale])
    this.pos = new Float32Array(vertexCapacity * 2)
    this.col = new Uint32Array(vertexCapacity)
    this.idx = new Uint32Array(indexCapacity)
    this.posBuf = new Buffer({
      data: this.pos,
      usage: BufferUsage.VERTEX | BufferUsage.COPY_DST,
    })
    this.colBuf = new Buffer({
      data: this.col,
      usage: BufferUsage.VERTEX | BufferUsage.COPY_DST,
    })
    this.dep = new Float32Array(vertexCapacity)
    this.depBuf = new Buffer({
      data: this.dep,
      usage: BufferUsage.VERTEX | BufferUsage.COPY_DST,
    })
    this.birth = new Float32Array(vertexCapacity)
    this.birthBuf = new Buffer({
      data: this.birth,
      usage: BufferUsage.VERTEX | BufferUsage.COPY_DST,
    })
    this.grain = new Uint8Array(vertexCapacity * 2)
    this.grainBuf = new Buffer({
      data: this.grain,
      usage: BufferUsage.VERTEX | BufferUsage.COPY_DST,
    })
    this.idxBuf = new Buffer({
      data: this.idx,
      usage: BufferUsage.INDEX | BufferUsage.COPY_DST,
    })
    const geometry = new Geometry({
      attributes: {
        aPosition: { buffer: this.posBuf, format: 'float32x2' },
        aColor: { buffer: this.colBuf, format: 'unorm8x4' },
        aDepth: { buffer: this.depBuf, format: 'float32' },
        aBirth: { buffer: this.birthBuf, format: 'float32' },
        aGrain: { buffer: this.grainBuf, format: 'unorm8x2' },
      },
      indexBuffer: this.idxBuf,
    })
    this.mesh = new Mesh({ geometry, shader: chunkShader(this.repere) })
    // profondeur = ordre de création (leçon n°12/16) : test + écriture
    this.mesh.state.depthTest = true
    this.mesh.state.depthMask = true
    meshesDeChunk.add(this.mesh)
    etatChunks.epoque++
  }

  /**
   * L'origine flottante a bougé (`ChunkField.shift`) : les SOMMETS restent
   * valides — ils sont relatifs à l'origine du chunk, qui bouge du même
   * offset — mais l'ancre monde, elle, change. Sans cette ligne le grain
   * resterait accroché à l'ancienne origine et sauterait au rebasage.
   *
   * Écriture EN PLACE : le groupe d'uniformes tient cette instance de
   * `Float32Array`, et le groupe se ré-uploade à chaque liaison.
   */
  setRepere(wx: number, wy: number, scale: number): void {
    this.repere[0] = wx
    this.repere[1] = wy
    this.repere[2] = 1 / scale
    etatChunks.epoque++
  }

  get vertexCapacity(): number {
    return this.col.length
  }

  get indexCapacity(): number {
    return this.idx.length
  }

  canFit(geo: StrokeGeometry): boolean {
    return (
      this.usedVerts + geo.vertexCount <= this.vertexCapacity &&
      this.usedIdx + geo.indexCount <= this.indexCapacity
    )
  }

  /**
   * Ajoute un trait tessellé. `positions` du trait sont RELATIVES à l'origine
   * du chunk (l'appelant fait la conversion). Retourne son emplacement.
   */
  append(geo: StrokeGeometry, packedColor: number, depth: number, birth = 0, grain = 0): ChunkSlot {
    const vStart = this.usedVerts
    const iStart = this.usedIdx
    const vc = geo.vertexCount
    const ic = geo.indexCount
    this.pos.set(geo.positions.subarray(0, vc * 2), vStart * 2)
    this.col.fill(packedColor, vStart, vStart + vc)
    this.dep.fill(depth, vStart, vStart + vc)
    this.birth.fill(birth, vStart, vStart + vc)
    // Un seul canal écrit : l'intensité, quantifiée sur 8 bits (pas de 1/255,
    // soit très en dessous de ce que l'œil distingue sur une modulation).
    if (grain > 0) for (let i = 0; i < vc; i++) this.grain[(vStart + i) * 2] = Math.round(grain * 255)
    else this.grain.fill(0, vStart * 2, (vStart + vc) * 2)
    for (let i = 0; i < ic; i++) {
      this.idx[iStart + i] = geo.indices[i]! + vStart
    }
    this.usedVerts += vc
    this.usedIdx += ic
    // upload partiel : uniquement les octets réellement utilisés
    this.posBuf.update(this.usedVerts * 8)
    this.colBuf.update(this.usedVerts * 4)
    this.depBuf.update(this.usedVerts * 4)
    this.birthBuf.update(this.usedVerts * 4)
    this.grainBuf.update(this.usedVerts * 2)
    this.idxBuf.update(this.usedIdx * 4)
    this.syncDrawRange()
    etatChunks.epoque++
    if (birth > etatChunks.naissanceMax) etatChunks.naissanceMax = birth
    return { indexStart: iStart, indexCount: ic, vertexStart: vStart, vertexCount: vc, birth }
  }

  /**
   * Profondeur d'un trait depuis son id de création (plus récent = devant).
   *
   * PAS DE 8e-7 OBLIGATOIRE (leçon n°42) : la transformation de viewport GL
   * divise gl_Position.z par 2 ((z+1)/2), et le depth buffer D24 quantifie
   * par pas de ~5,96e-8. Avec l'ancien pas de 1e-7 (soit 5e-8 effectif —
   * SOUS le quantum), deux traits d'ids voisins tombaient souvent dans le
   * même casier → le plus récent était rejeté au croisement au lieu de
   * blender (croisements translucides « plats », aléatoires par paire —
   * le bug fantôme de Reda). 8e-7 → ~6,7 quanta effectifs : jamais de
   * collision. Portée : ~1,2 M de traits avant le plancher (au-delà, les
   * plus anciens partagent la profondeur du fond — re-normalisation par
   * recuisson à prévoir si on vise 10 M).
   */
  static depthFor(order: number): number {
    const d = 1 - (order + 1) * 8e-7
    return d < 1e-4 ? 1e-4 : d
  }

  /**
   * RECOPIE le trait `slot` d'un AUTRE chunk de même repère (même ancre, même
   * échelle : l'appelant le garantit) — sommets, couleur, profondeur, naissance,
   * grain, et ses indices recalés. Aucune tessellation : les sommets sont déjà
   * dans le repère local, qui est le même. SANS téléversement : `televerser()`
   * une fois, après le lot (`ChunkField.fendre`, A69).
   */
  recopier(src: Chunk, slot: ChunkSlot): ChunkSlot {
    const vStart = this.usedVerts
    const iStart = this.usedIdx
    const v0 = slot.vertexStart
    const vc = slot.vertexCount
    const ic = slot.indexCount
    this.pos.set(src.pos.subarray(v0 * 2, (v0 + vc) * 2), vStart * 2)
    this.col.set(src.col.subarray(v0, v0 + vc), vStart)
    this.dep.set(src.dep.subarray(v0, v0 + vc), vStart)
    this.birth.set(src.birth.subarray(v0, v0 + vc), vStart)
    this.grain.set(src.grain.subarray(v0 * 2, (v0 + vc) * 2), vStart * 2)
    const d = vStart - v0
    for (let i = 0; i < ic; i++) this.idx[iStart + i] = src.idx[slot.indexStart + i]! + d
    this.usedVerts += vc
    this.usedIdx += ic
    etatChunks.epoque++
    if (slot.birth > etatChunks.naissanceMax) etatChunks.naissanceMax = slot.birth
    return { indexStart: iStart, indexCount: ic, vertexStart: vStart, vertexCount: vc, birth: slot.birth }
  }

  /** Téléverse TOUS les tampons utilisés — une fois, après un lot de `recopier`. */
  televerser(): void {
    this.posBuf.update(this.usedVerts * 8)
    this.colBuf.update(this.usedVerts * 4)
    this.depBuf.update(this.usedVerts * 4)
    this.birthBuf.update(this.usedVerts * 4)
    this.grainBuf.update(this.usedVerts * 2)
    this.idxBuf.update(this.usedIdx * 4)
    etatChunks.epoque++
  }

  /** `clearSlot` sur un LOT, un seul téléversement des indices (A69). */
  clearSlots(slots: readonly ChunkSlot[]): void {
    for (const slot of slots) {
      this.idx.fill(0, slot.indexStart, slot.indexStart + slot.indexCount)
      this.deadIdx += slot.indexCount
    }
    this.idxBuf.update(this.usedIdx * 4)
    etatChunks.epoque++
  }

  /** Supprime un trait : ses triangles deviennent dégénérés (invisibles). */
  clearSlot(slot: ChunkSlot): void {
    this.idx.fill(0, slot.indexStart, slot.indexStart + slot.indexCount)
    this.idxBuf.update(this.usedIdx * 4)
    this.deadIdx += slot.indexCount
    etatChunks.epoque++
  }

  /** Réécrit la couleur d'un trait (sélection, opacité) sans re-tesseller. */
  recolorSlot(slot: ChunkSlot, packedColor: number): void {
    this.writeSlotColor(slot, packedColor)
    this.flushColors()
  }

  /**
   * Écrit la couleur d'un trait SANS téléverser (vague 9, T1 — mur n°1).
   *
   * `colBuf.update` téléverse TOUT le tampon utilisé, soit 32 Ko pour un chunk
   * plein, quelle que soit la taille du slot. C'est sans conséquence pour la
   * teinte de sélection (une poignée de traits) ; sur un ajustement de calque,
   * un appel par trait ferait ~3,2 Go de téléversement pour 100 000 traits.
   * D'où la séparation : la recoloration en masse remplit tous les slots d'un
   * chunk puis appelle `flushColors` UNE fois.
   */
  writeSlotColor(slot: ChunkSlot, packedColor: number): void {
    this.col.fill(packedColor, slot.vertexStart, slot.vertexStart + slot.vertexCount)
    etatChunks.epoque++
  }

  /** Téléverse le tampon de couleurs — une fois, après un lot d'écritures. */
  flushColors(): void {
    this.colBuf.update(this.usedVerts * 4)
    etatChunks.epoque++
  }

  /** La profondeur CUITE d'un trait (celle de son premier sommet — tous la
   * partagent, `append` la remplit d'un bloc) : ce que le tampon dit de lui. */
  slotDepth(slot: ChunkSlot): number {
    return this.dep[slot.vertexStart]!
  }

  /**
   * Réécrit la profondeur d'un trait SANS téléverser (pot de peinture T4 : un
   * créneau d'ordre ouvert décale des `order` en bloc) — le patron de
   * `writeSlotColor` : la réécriture en masse remplit tous les slots d'un chunk
   * puis appelle `flushDepths` UNE fois.
   */
  writeSlotDepth(slot: ChunkSlot, depth: number): void {
    this.dep.fill(depth, slot.vertexStart, slot.vertexStart + slot.vertexCount)
  }

  /** Téléverse le tampon de profondeurs — une fois, après un lot d'écritures.
   * C'est là que ce que le chunk dessine change : le cache de scène lit
   * `epoque` (comme après `flushColors`). */
  flushDepths(): void {
    this.depBuf.update(this.usedVerts * 4)
    etatChunks.epoque++
  }

  private syncDrawRange(): void {
    // Pixi dessine la taille du buffer d'indices : on borne via data pleine
    // capacité déjà zérotée (triangles dégénérés en (0,0,0) inoffensifs tant
    // que le sommet 0 existe) — usedVerts ≥ 1 dès le premier append.
  }

  destroy(): void {
    // mesh.destroy() seul DÉTACHE la geometry sans la détruire → les 5
    // buffers GPU resteraient dans le hash du renderer jusqu'au GC Pixi.
    // Avec la recuisson continue, ça s'accumule : destruction explicite.
    // Buffers PAR-CHUNK, jamais partagés.
    const geometry = this.mesh.geometry
    // Le SHADER est désormais par chunk (cf. `chunkShader`) et lui aussi
    // s'accumule : `mesh.destroy()` se contente de le mettre à null. Son
    // `BindGroup` a posé un écouteur `change` sur la TEXTURE de grain et sur
    // son style — deux ressources PARTAGÉES : sans ce `destroy`, chaque chunk
    // recuit laisserait deux écouteurs de plus sur elles, à vie. Le drapeau
    // reste à faux : le programme GL, lui, est partagé et doit survivre
    // (leçon n°6 — jamais `destroy(true)` sur une ressource partagée).
    const shader = this.mesh.shader
    this.mesh.destroy()
    shader?.destroy()
    geometry.destroy(true)
    etatChunks.epoque++
  }
}
