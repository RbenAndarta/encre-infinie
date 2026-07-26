import { Buffer, BufferUsage, Geometry, Mesh, Shader } from 'pixi.js'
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
  out vec4 vColor;

  uniform mat3 uProjectionMatrix;
  uniform mat3 uWorldTransformMatrix;
  uniform vec4 uWorldColorAlpha;
  uniform mat3 uTransformMatrix;
  uniform float uNow;

  out float vRamp;

  void main() {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    // profondeur = ordre de création : le GPU impose l'empilement au pixel
    // près, quel que soit l'ordre de dessin des chunks
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, aDepth, 1.0);
    vColor = aColor * uWorldColorAlpha;
    // fondu d'apparition (tranche D) : progression 0→1 en ~150 ms —
    // aBirth = 0 pour un trait déjà établi (vRamp ≥ 1 aussitôt)
    vRamp = (uNow - aBirth) * 6.667;
  }
`

const FRAGMENT_SRC = /* glsl */ `#version 300 es
  precision mediump float;
  in vec4 vColor;
  in float vRamp;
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
    finalColor = vColor;
  }
`

let sharedShader: Shader | null = null
function chunkShader(): Shader {
  if (!sharedShader) {
    sharedShader = Shader.from({
      gl: { vertex: VERTEX_SRC, fragment: FRAGMENT_SRC },
      // Groupe d'uniformes custom, synchronisé par nom à chaque bind (contrat
      // GlShaderSystem/GlMeshAdaptor — groupes 100/101 réservés au pipe).
      resources: { chunkAnim: { uNow: { value: 1e9, type: 'f32' } } },
    })
  }
  return sharedShader
}

/** Horloge du fondu d'apparition, en secondes (une écriture par frame,
 * partagée par tous les chunks via le shader unique). */
export function setChunkClock(seconds: number): void {
  if (sharedShader) {
    ;(sharedShader.resources.chunkAnim as { uniforms: { uNow: number } }).uniforms.uNow = seconds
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

/** rgba8 prémultiplié depuis '#rrggbb' + alpha. */
export function packColor(hex: string, alpha: number): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  const v = m ? parseInt(m[1]!, 16) : 0
  const a = Math.max(0, Math.min(1, alpha))
  const r = Math.round(((v >> 16) & 255) * a)
  const g = Math.round(((v >> 8) & 255) * a)
  const b = Math.round((v & 255) * a)
  return (Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r // little-endian ABGR
}

/** Mesh d'un trait unique — même type que celui d'un chunk (shader partagé). */
export type StrokeMesh = Mesh<Geometry, Shader>

/**
 * Mesh INDIVIDUEL d'un seul trait, monté sur le shader DES CHUNKS — donc avec
 * profondeur par sommet et couleur empaquetée, exactement comme si le trait
 * vivait dans un chunk.
 *
 * Le chemin mesh (aperçu de découpe, déplacement de sélection, traits à
 * épaisseur verrouillée, moteur legacy) rendait jusqu'ici sur `MeshSimple`,
 * dont le pipe standard écrit un z FIXE : deux conséquences, une seule cause.
 * (a) La gomme pixel n'agit que par le depth buffer — un trait passé sur le
 * chemin mesh échappait donc à ses bandes d'effacement, et le trou se
 * REBOUCHAIT le temps du geste. (b) La teinte de sélection y était portée par
 * `mesh.alpha` dans un conteneur filtré, convention différente de celle du
 * champ (`recolor`), d'où deux nuances à l'écran.
 *
 * Un trait = un `order` = UNE profondeur : elle pourrait être un uniforme,
 * mais l'attribut par sommet réutilise le shader PARTAGÉ tel quel (en legacy
 * il y a un mesh par trait — un shader par mesh y serait ruineux), au prix de
 * 4 octets/sommet, comme les chunks le font déjà.
 */
export function strokeMesh(
  geo: StrokeGeometry,
  packedColor: number,
  depth: number,
): Mesh<Geometry, Shader> {
  const vc = geo.vertexCount
  const col = new Uint32Array(vc)
  col.fill(packedColor)
  const dep = new Float32Array(vc)
  dep.fill(depth)
  const geometry = new Geometry({
    attributes: {
      aPosition: {
        buffer: new Buffer({
          data: geo.positions.slice(0, vc * 2),
          usage: BufferUsage.VERTEX | BufferUsage.COPY_DST,
        }),
        format: 'float32x2',
      },
      aColor: {
        buffer: new Buffer({ data: col, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST }),
        format: 'unorm8x4',
      },
      aDepth: {
        buffer: new Buffer({ data: dep, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST }),
        format: 'float32',
      },
      // birth = 0 : un trait du chemin mesh est ÉTABLI, jamais en fondu
      // d'apparition (leçon n°47 — le fondu est réservé à ce qui APPARAÎT,
      // et ce chemin sert précisément à ce qui se DÉPLACE).
      aBirth: {
        buffer: new Buffer({
          data: new Float32Array(vc),
          usage: BufferUsage.VERTEX | BufferUsage.COPY_DST,
        }),
        format: 'float32',
      },
    },
    indexBuffer: new Buffer({
      data: geo.indices.slice(0, geo.indexCount),
      usage: BufferUsage.INDEX | BufferUsage.COPY_DST,
    }),
  })
  const mesh = new Mesh({ geometry, shader: chunkShader() })
  // Même contrat que le chunk : test ET écriture de profondeur.
  mesh.state.depthTest = true
  mesh.state.depthMask = true
  return mesh
}

/** Réécrit la couleur d'un mesh individuel (teinte de sélection, opacité) —
 * pendant du `recolorSlot` d'un chunk, même unité, même formule. */
export function recolorStrokeMesh(mesh: Mesh<Geometry, Shader>, packedColor: number): void {
  const buf = mesh.geometry.getBuffer('aColor')
  ;(buf.data as Uint32Array).fill(packedColor)
  buf.update(buf.data.byteLength)
}

/** Détruit un mesh individuel AVEC sa géométrie : ses 5 buffers lui sont
 * propres (jamais partagés), et `mesh.destroy()` seul les laisserait dans le
 * hash du renderer — même piège que `Chunk.destroy`. Le shader est partagé :
 * jamais touché (leçon n°6). */
export function destroyStrokeMesh(mesh: Mesh<Geometry, Shader>): void {
  const geometry = mesh.geometry
  mesh.destroy()
  geometry.destroy(true)
}

export class Chunk {
  mesh: Mesh<Geometry, Shader>
  private pos: Float32Array
  private col: Uint32Array
  private dep: Float32Array
  private birth: Float32Array
  private idx: Uint32Array
  private posBuf: Buffer
  private colBuf: Buffer
  private depBuf: Buffer
  private birthBuf: Buffer
  private idxBuf: Buffer
  usedVerts = 0
  usedIdx = 0
  /** Sommets/indices morts (traits supprimés) — déclenche la compaction. */
  deadIdx = 0

  constructor(vertexCapacity = 1 << 13, indexCapacity = 1 << 14) {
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
      },
      indexBuffer: this.idxBuf,
    })
    this.mesh = new Mesh({ geometry, shader: chunkShader() })
    // profondeur = ordre de création (leçon n°12/16) : test + écriture
    this.mesh.state.depthTest = true
    this.mesh.state.depthMask = true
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
  append(geo: StrokeGeometry, packedColor: number, depth: number, birth = 0): ChunkSlot {
    const vStart = this.usedVerts
    const iStart = this.usedIdx
    const vc = geo.vertexCount
    const ic = geo.indexCount
    this.pos.set(geo.positions.subarray(0, vc * 2), vStart * 2)
    this.col.fill(packedColor, vStart, vStart + vc)
    this.dep.fill(depth, vStart, vStart + vc)
    this.birth.fill(birth, vStart, vStart + vc)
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
    this.idxBuf.update(this.usedIdx * 4)
    this.syncDrawRange()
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

  /** Supprime un trait : ses triangles deviennent dégénérés (invisibles). */
  clearSlot(slot: ChunkSlot): void {
    this.idx.fill(0, slot.indexStart, slot.indexStart + slot.indexCount)
    this.idxBuf.update(this.usedIdx * 4)
    this.deadIdx += slot.indexCount
  }

  /** Réécrit la couleur d'un trait (sélection, opacité) sans re-tesseller. */
  recolorSlot(slot: ChunkSlot, packedColor: number): void {
    this.col.fill(packedColor, slot.vertexStart, slot.vertexStart + slot.vertexCount)
    this.colBuf.update(this.usedVerts * 4)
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
    // Buffers PAR-CHUNK, jamais partagés ; le shader partagé n'est pas touché.
    const geometry = this.mesh.geometry
    this.mesh.destroy()
    geometry.destroy(true)
  }
}
