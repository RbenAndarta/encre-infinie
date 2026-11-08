import { Buffer, BufferImageSource, BufferUsage, Geometry, GlProgram, Mesh, Shader, Texture, TextureSource, UniformGroup } from 'pixi.js'
import type { Container, Renderer, RenderTarget, RenderTexture } from 'pixi.js'
import { poserImageVue, type PoseImage, type VueImage } from './geometrie'
import type { CouleurImage, ImageRec, OpPhoto } from '../types'

/**
 * LE RENDU DE PRÈS D'UNE IMAGE (calque-image T3 ; spec § 3.3-3.7, § 4.1) — la
 * MAILLE (un polygone de ≤ 8 sommets en px de la vue, posé chaque frame par le
 * CPU en f64) et la RÉSIDENCE (les niveaux décodés, téléversés comme textures).
 *
 * Ce module ne connaît ni la caméra, ni le document, ni la scène : `main.ts` lui
 * donne une POSE (`poserImageVue`, `geometrie.ts`) et range la maille à sa place
 * d'ordre dans le champ de son (calque, nœud). Le format de sommet des chunks et
 * leur shader ne sont PAS touchés (spec § 4.1 : aucun trait existant ne change).
 *
 * ─── LE SHADER, DEUX RÉGIMES (spec § 3.3) ───
 *  - MATÉRIEL (réduction : un texel de niveau < 1 px machine) : une lecture
 *    trilinéaire à mipmaps — moyenne juste, sans scintillement au pan ;
 *  - ANCRÉ (agrandissement) : `texelFetch` des 1, 4 ou 16 voisins, poids calculés
 *    dans le repère de texels RÉ-ANCRÉ au coin entier le plus proche du centre de
 *    la partie visible. Les coordonnées du fragment y sont petites : un bord de
 *    texel est un zéro de ces coordonnées, placé au 10⁻⁴ px près à ×10¹² comme à
 *    ×1. Le régime matériel y décalerait un bord de texel de milliers de px
 *    (`(ancre + t) / taille` en f32, puis les 8 bits sous-texel du filtre).
 * La bascule est un UNIFORME par image : aucune divergence de branche.
 *
 * Seuil choisi : 1 px machine par texel (la spec proposait 64 px pour garder le
 * matériel au grossissement modéré). Raison : à ≥ 1 px par texel le régime ancré
 * rend la même chose que le bilinéaire matériel, au filtre près, et c'est le seul
 * qui sait faire « Net » (plus proche voisin aux bords antialiasés) et Bicubique ;
 * son coût (4 lectures en Lisse) est mesuré par le banc. Décision de la tranche,
 * réversible par une constante (`regimeAncre` côté `main.ts`).
 *
 * `highp` partout (TBDR Apple, angle mort c de la spec des brosses). Aucun accent
 * grave dans les sources GLSL ci-dessous : elles vivent dans des littéraux de
 * gabarit (leçon n°86).
 */

/** ATTÉNUER (image-T8a) : la part du papier dans la photo pâle — 60 % (spec § 7.1). */
export const ATTENUATION = 0.6

/** LE PAPIER relu au rendu (`0xrrggbb`) — fourni par l'hôte (`main.ts`), qui le
 * lit dans la pile à chaque appel : aucune copie à tenir à jour. */
let papierImages: () => number = () => 0xffffff
export function fournirPapierImages(f: () => number): void {
  papierImages = f
}

const VERTEX = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 aPosition;
  uniform mat3 uProjectionMatrix;
  uniform mat3 uWorldTransformMatrix;
  uniform mat3 uTransformMatrix;
  // Le point d'ancrage, en px de la vue : la matrice du fragment est exprimee
  // par rapport a lui (petits nombres, cf. geometrie.ts).
  uniform vec2 uCentre;
  // Profondeur = order, la convention des chunks (Chunk.depthFor).
  uniform float uProfondeur;
  out highp vec2 vLocal;
  void main() {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, uProfondeur, 1.0);
    vLocal = aPosition - uCentre;
  }
`

const FRAGMENT = /* glsl */ `#version 300 es
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  in highp vec2 vLocal;
  uniform sampler2D uTex;
  // px de la vue - centre -> texels du NIVEAU - ancre (homogene).
  uniform mat3 uInverse;
  uniform ivec2 uAncre;
  uniform vec2 uTaille;
  // x : regime (0 materiel, 1 ancre) ; y : filtre (0 lisse, 1 net, 2 bicubique) ;
  // z : image a transparence (discard a alpha nul) ; w : photo manquante (damier).
  uniform vec4 uParams;
  // Teinte de selection : rgb droit, a = melange.
  uniform vec4 uTeinte;
  // REGLAGE DE COULEUR (image-T8a) : x = desaturer (0/1, luminance Rec. 709 de
  // ajust.ts) ; y = attenuer (melange vers le papier : 0 ou 0,6) ; zw libres.
  uniform vec4 uCouleur;
  // Le PAPIER du document, rgb droit (relu au rendu).
  uniform vec3 uPapier;
  // ECRITURE HORS ECRAN (dessinerImage, T4) : x = opacite du calque, y = seuil
  // de MARQUAGE (alpha sous lequel le fragment est ecarte). Neutre (1, 0) de
  // pres : x 1.0 et max(0.0, seuil) rendent les memes bits qu'avant.
  uniform vec2 uCuisson;
  uniform vec4 uWorldColorAlpha;
  out vec4 finalColor;

  vec4 lu(ivec2 i, ivec2 n) {
    return texelFetch(uTex, clamp(i, ivec2(0), n - 1), 0);
  }

  void main() {
    vec3 hq = uInverse * vec3(vLocal, 1.0);
    vec2 t = hq.xy / hq.z;
    ivec2 n = ivec2(uTaille);
    vec4 c;
    if (uParams.w > 0.5) {
      // Photo manquante : un damier gris de 8 cases sur le grand cote.
      int carre = max(1, int(max(uTaille.x, uTaille.y)) / 8);
      ivec2 k = clamp(uAncre + ivec2(floor(t)), ivec2(0), n - 1) / carre;
      float p = float((k.x + k.y) & 1);
      c = vec4(vec3(mix(0.78, 0.62, p)), 1.0);
    } else if (uParams.x < 0.5) {
      c = texture(uTex, (vec2(uAncre) + t) / uTaille);
    } else {
      vec2 s = t - 0.5;
      vec2 fl = floor(s);
      vec2 f = s - fl;
      ivec2 i0 = uAncre + ivec2(fl);
      if (uParams.y > 1.5) {
        // Bicubique (Catmull-Rom), 16 lectures, borne au domaine premultiplie.
        vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
        vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
        vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
        vec2 w3 = f * f * (-0.5 + 0.5 * f);
        c = vec4(0.0);
        for (int j = 0; j < 4; j++) {
          float wy = j == 0 ? w0.y : (j == 1 ? w1.y : (j == 2 ? w2.y : w3.y));
          vec4 r = lu(i0 + ivec2(-1, j - 1), n) * w0.x + lu(i0 + ivec2(0, j - 1), n) * w1.x
            + lu(i0 + ivec2(1, j - 1), n) * w2.x + lu(i0 + ivec2(2, j - 1), n) * w3.x;
          c += r * wy;
        }
        c = clamp(c, 0.0, 1.0);
        c.rgb = min(c.rgb, vec3(c.a));
      } else if (uParams.y > 0.5) {
        // Net : plus proche voisin, la transition d'un texel a l'autre lissee
        // sur UN px de la vue (fwidth) - ni escalier ni scintillement au pan.
        // PAS par t - 0.5 : pres de l'ancre t vaut 1e-9 texel a x10^12, et
        // t - 0.5 y vaut -0.5 au bit pres (le pas f32 de 0.5 est 3e-8 texel,
        // soit 24 000 px) - le bord tomberait au milieu de l'ecran. La distance
        // SIGNEE au bord le plus proche, t - round(t), reste exacte : c'est le
        // zero du repere ancre (cf. geometrie.ts).
        vec2 r = floor(t + 0.5);
        vec2 e = t - r;
        vec2 fw = max(fwidth(t), vec2(1e-30));
        vec2 k = clamp(0.5 + e / fw, 0.0, 1.0);
        ivec2 ir = uAncre + ivec2(r);
        c = mix(mix(lu(ir + ivec2(-1, -1), n), lu(ir + ivec2(0, -1), n), k.x), mix(lu(ir + ivec2(-1, 0), n), lu(ir, n), k.x), k.y);
      } else {
        c = mix(mix(lu(i0, n), lu(i0 + ivec2(1, 0), n), f.x), mix(lu(i0 + ivec2(0, 1), n), lu(i0 + ivec2(1, 1), n), f.x), f.y);
      }
    }
    // Le reglage de couleur, en PREMULTIPLIE : la luminance d'une couleur
    // premultipliee est la luminance premultipliee ; le papier est pondere par
    // l'alpha (une photo detouree ne palit que la ou elle est).
    if (uCouleur.x > 0.5) c.rgb = vec3(dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)));
    c.rgb = mix(c.rgb, uPapier * c.a, uCouleur.y);
    // Une image a transparence est dans le flux et ECRIT sa profondeur : la ou
    // elle n'a rien, elle ne doit rien cacher.
    if (uParams.z > 0.5 && c.a < max(uCuisson.y, 0.5 / 255.0)) discard;
    c.rgb = mix(c.rgb, uTeinte.rgb * c.a, uTeinte.a);
    finalColor = c * uWorldColorAlpha * uCuisson.x;
  }
`

let programme: GlProgram | null = null

/** Le polygone a au plus 8 sommets : un éventail FIXE de 6 triangles, les places
 * inutilisées répètent le dernier sommet (triangles dégénérés, rien de dessiné). */
const EVENTAIL = Uint32Array.of(0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7)

/**
 * LA MAILLE D'UNE IMAGE — un `Mesh` à shader maison, ses tampons et ses
 * uniformes. Ses SOMMETS changent à chaque pose (une frame où la caméra ou
 * l'image bougent) : on réécrit 16 flottants en place et on les téléverse, le
 * motif des chunks (`Chunk.append` : écriture dans les tableaux typés, `update`
 * partiel) — jamais un mesh neuf par frame.
 */
export class MailleImage {
  readonly mesh: Mesh<Geometry, Shader>
  private readonly pos = new Float32Array(16)
  private readonly posBuf: Buffer
  private readonly geometrie: Geometry
  private readonly shader: Shader
  private readonly u: UniformGroup
  private readonly inverse = new Float32Array(9)
  private readonly centre = new Float32Array(2)
  private readonly ancre = new Int32Array(2)
  private readonly taille = new Float32Array(2)
  private readonly params = new Float32Array(4)
  private readonly teinte = new Float32Array(4)
  private readonly couleurU = new Float32Array(4)
  private readonly papierU = Float32Array.of(1, 1, 1)
  /** Opacité et seuil de marquage d'une écriture hors écran (`dessinerImage`) —
   * (1, 0) partout ailleurs. */
  private readonly cuissonU = Float32Array.of(1, 0)
  /** La source liée au shader (`null` = la texture blanche de Pixi). */
  private lie: TextureSource | null = null
  /**
   * LA PLACE où la maille est rangée (`main.ts`, `rangerImage`) — ce qui la
   * décide : calque, nœud, `order`, et un genre (bande opaque / flux / Alpha Lock
   * / legacy). Comparée à chaque pose sans rien allouer ; `placeGenre = -1` quand
   * elle n'est rangée nulle part.
   */
  placeCalque = -1
  placeNd = -1
  placeOrdre = NaN
  placeEre = -1
  placeGenre = -1
  /** L'`order` auquel la COUPURE du flux de cette image est tenue (`NaN` : aucune)
   * — la sonde de fentes du banc (garde T3a, B2). */
  coupeOrdre = NaN

  constructor() {
    programme ??= GlProgram.from({ vertex: VERTEX, fragment: FRAGMENT })
    this.posBuf = new Buffer({ data: this.pos, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST })
    this.geometrie = new Geometry({
      attributes: { aPosition: { buffer: this.posBuf, format: 'float32x2' } },
      indexBuffer: new Buffer({ data: EVENTAIL, usage: BufferUsage.INDEX }),
    })
    this.u = new UniformGroup({
      uInverse: { value: this.inverse, type: 'mat3x3<f32>' },
      uCentre: { value: this.centre, type: 'vec2<f32>' },
      uAncre: { value: this.ancre, type: 'vec2<i32>' },
      uTaille: { value: this.taille, type: 'vec2<f32>' },
      uParams: { value: this.params, type: 'vec4<f32>' },
      uTeinte: { value: this.teinte, type: 'vec4<f32>' },
      uCouleur: { value: this.couleurU, type: 'vec4<f32>' },
      uPapier: { value: this.papierU, type: 'vec3<f32>' },
      uCuisson: { value: this.cuissonU, type: 'vec2<f32>' },
      uProfondeur: { value: 0, type: 'f32' },
    })
    const blanc = Texture.WHITE.source
    // Le SAMPLER suit le contrat de `GlMeshAdaptor` : la source ET son style, sous
    // deux noms (leçon n°8 ; le shader maison rend la texture du mesh INERTE,
    // leçon n°95 — c'est donc elle qu'on lie, par nom).
    this.shader = new Shader({ glProgram: programme, resources: { imageU: this.u, uTex: blanc, uTexSampler: blanc.style } })
    this.mesh = new Mesh({ geometry: this.geometrie, shader: this.shader })
  }

  /**
   * Écrit la pose : sommets (px de la vue), matrice du fragment, ancre, taille du
   * niveau, profondeur, régime, filtre, teinte. `source` : le niveau affiché, ou
   * `null` (photo manquante : le damier ne lit aucune texture).
   */
  poser(
    p: PoseImage,
    source: TextureSource | null,
    lw: number,
    lh: number,
    profondeur: number,
    ancre: boolean,
    filtre: number,
    transparente: boolean,
    teinteRvb: number | null,
    melangeTeinte: number,
    /** Désaturer / Atténuer (image-T8a) — OBLIGATOIRE à chaque pose : une écriture
     * qui l'oublierait rendrait la photo en couleur dans un seul des chemins. */
    couleur: CouleurImage | null,
  ): void {
    const n = p.n
    this.nPose = n
    const S = p.sommets
    let change = false
    for (let i = 0; i < 8; i++) {
      const k = i < n ? i : n - 1
      const x = Math.fround(S[2 * k]!)
      const y = Math.fround(S[2 * k + 1]!)
      if (this.pos[2 * i] !== x || this.pos[2 * i + 1] !== y) {
        this.pos[2 * i] = x
        this.pos[2 * i + 1] = y
        change = true
      }
    }
    if (change) this.posBuf.update(64)
    // Matrice en COLONNES (`uniformMatrix3fv`, transposition interdite en GL ES).
    const g = p.inverse
    const inv = this.inverse
    inv[0] = g[0]!
    inv[1] = g[3]!
    inv[2] = g[6]!
    inv[3] = g[1]!
    inv[4] = g[4]!
    inv[5] = g[7]!
    inv[6] = g[2]!
    inv[7] = g[5]!
    inv[8] = g[8]!
    this.centre[0] = p.cx
    this.centre[1] = p.cy
    this.ancre[0] = p.ax
    this.ancre[1] = p.ay
    this.taille[0] = lw
    this.taille[1] = lh
    this.params[0] = ancre ? 1 : 0
    this.params[1] = filtre
    this.params[2] = transparente ? 1 : 0
    this.params[3] = source === null ? 1 : 0
    if (teinteRvb === null) this.teinte[3] = 0
    else {
      this.teinte[0] = ((teinteRvb >> 16) & 255) / 255
      this.teinte[1] = ((teinteRvb >> 8) & 255) / 255
      this.teinte[2] = (teinteRvb & 255) / 255
      this.teinte[3] = melangeTeinte
    }
    this.couleurU[0] = couleur !== null && couleur.desature ? 1 : 0
    this.couleurU[1] = couleur !== null && couleur.attenue ? ATTENUATION : 0
    if (couleur !== null && couleur.attenue) {
      const p = papierImages()
      this.papierU[0] = ((p >> 16) & 255) / 255
      this.papierU[1] = ((p >> 8) & 255) / 255
      this.papierU[2] = (p & 255) / 255
    }
    ;(this.u.uniforms as { uProfondeur: number }).uProfondeur = profondeur
    this.lier(source)
  }

  /** L'OPACITÉ (× texel, prémultiplié) et le SEUIL DE MARQUAGE (alpha sous lequel
   * le fragment est écarté, image à transparence seulement) d'une écriture hors
   * écran — `dessinerImage` les pose et les rend à (1, 0), le neutre de la maille
   * de près, où l'opacité est celle du composite du calque. */
  cuisson(opacite: number, seuil: number): void {
    this.cuissonU[0] = opacite
    this.cuissonU[1] = seuil
  }

  /** Lie `source` au shader (`null` : la texture blanche de Pixi). Appelée par la
   * pose, et par l'hôte à l'ARRIVÉE d'un niveau, avant que l'ancien ne soit
   * détruit : aucune frame, même rendue hors de la boucle, ne lit une source morte. */
  /** La source liée (image-T8b : l'hôte délie une maille avant d'oublier un niveau). */
  get sourceLiee(): TextureSource | null {
    return this.lie
  }

  lier(source: TextureSource | null): void {
    if (source === this.lie) return
    const s = source ?? Texture.WHITE.source
    this.shader.resources.uTex = s
    this.shader.resources.uTexSampler = s.style
    this.lie = source
  }

  /** Ce que la dernière pose a décidé — lecture de banc (`__encre.imagesRendu`). */
  lecture(): { n: number; ancre: boolean; filtre: number; transparente: boolean; manquante: boolean; lw: number; lh: number; ax: number; ay: number } {
    return {
      n: this.nPose, ancre: this.params[0] === 1, filtre: this.params[1]!, transparente: this.params[2] === 1,
      manquante: this.params[3] === 1, lw: this.taille[0]!, lh: this.taille[1]!, ax: this.ancre[0]!, ay: this.ancre[1]!,
    }
  }
  private nPose = 0

  /** La maille ne s'affiche plus nulle part : rendue au GPU (tampons, groupe de
   * liaison). La SOURCE n'est pas à elle (la résidence la partage entre images de
   * même empreinte) : jamais détruite ici (leçon n°6). */
  destroy(): void {
    this.mesh.removeFromParent()
    if (!this.mesh.destroyed) this.mesh.destroy()
    this.geometrie.destroy(true)
    this.shader.destroy()
  }
}

/* ═══════════════════ L'ÉCRITURE HORS ÉCRAN (calque-image T4) ═══════════════════
 *
 * `dessinerImage` est l'UNIQUE écriture d'une image dans une texture hors écran
 * (spec § 4.4) : la tuile du champ lointain aujourd'hui (`tiles.ts`), demain la
 * tuile de calque de D3′ et l'estompe. Elle pose une `MailleImage` — la maille de
 * près, son shader, sa géométrie, le même `poserImageVue` : deux constructeurs
 * d'une même image divergeraient au premier correctif (leçon n°66) — dans le
 * REPÈRE de la cible (une `VueImage` dont les « px de la vue » sont ceux de la
 * cible), puis la rend par la racine PERSISTANTE de l'appelant (leçon n°171 :
 * jamais une racine neuve, jamais un batcher de plus).
 */

/** Ce qu'une écriture hors écran prête : le moteur, la racine persistante de ses
 * passes (VIDE entre deux passes, jamais dans la scène) et UNE maille réutilisée. */
export interface PosteImage {
  readonly renderer: Renderer
  readonly racine: Container
  readonly maille: MailleImage
}

/** Le niveau à écrire — `source` nulle : photo MANQUANTE (le damier de près). */
export interface NiveauDessin {
  readonly source: TextureSource | null
  readonly lw: number
  readonly lh: number
  readonly transparente: boolean
}

/**
 * L'ÉTAT DE STENCIL d'une écriture, posé par l'appelant (qui sait lier la cible et
 * ses régimes, `tiles.ts`) AVANT chaque passe, rendu au contexte après la
 * dernière. `marquage` : une passe de MARQUAGE seul précède la couleur — une
 * image à transparence dans un régime qui écrit le stencil ne marque que là où
 * son alpha atteint ½ (spec § 4.3), sans perdre la couleur de ses pixels plus
 * légers ; la passe de couleur n'écrit alors plus le stencil (`passe` 1).
 */
export interface StencilImage {
  readonly marquage: boolean
  poser(cible: RenderTexture | RenderTarget, passe: 0 | 1): void
  lever(): void
}

/** Aire minimale dans la cible (px²) — celle de près (`AIRE_MIN_IMAGE`, spec § 3.1). */
const AIRE_MIN_CUISSON = 0.05 * 0.05

/**
 * Écrit `rec` au niveau `niveau` dans `cible`, vue par `repere`. `profondeur` : le
 * z de clip de son RANG (testé et écrit, une gomme plus récente posée avant la
 * rejette) — `null` : ni test ni écriture. `opacite` : × texel, en mélange normal
 * prémultiplié. `pose` : l'objet de travail de l'appelant (aucune allocation).
 * Rend faux quand rien ne tombe dans la cible (hors cadre, plus petite que
 * l'aire minimale) — aucune passe n'a eu lieu.
 *
 * PASSE DE MARQUAGE : opacité NULLE (le mélange prémultiplié rend la cible au
 * bit : ONE × 0 + (1 − 0) × dst), seuil ½, profondeur testée mais pas écrite —
 * seuls les fragments qu'aucune gomme plus récente ne rejette et dont l'alpha
 * atteint ½ passent, et le stencil n'est écrit qu'au passage (REPLACE). La passe
 * de couleur suit à la même profondeur : le test LESS la laisse passer, rien
 * n'ayant été écrit en z.
 */
export function dessinerImage(
  poste: PosteImage,
  rec: ImageRec,
  cible: RenderTexture | RenderTarget,
  repere: VueImage,
  niveau: NiveauDessin,
  profondeur: number | null,
  opacite: number,
  stencil: StencilImage | null,
  pose: PoseImage,
): boolean {
  if (!poserImageVue(rec.m, rec.w, rec.h, rec.originX, rec.originY, rec.drawZoom, repere, niveau.lw, niveau.lh, AIRE_MIN_CUISSON, pose)) return false
  const mi = poste.maille
  // RÉGIME ANCRÉ dès qu'un texel de niveau couvre un px de la CIBLE (la règle de
  // près, `rendreImages`, dont le px machine est ici le texel de la cible).
  const filtre = rec.filtre === 'net' ? 1 : rec.filtre === 'bicubique' ? 2 : 0
  mi.poser(pose, niveau.source, niveau.lw, niveau.lh, profondeur ?? 0, pose.pxParTexelMin >= 1, filtre, niveau.transparente, null, 0, rec.couleur)
  const m = mi.mesh
  m.state.depthTest = profondeur !== null
  poste.racine.addChild(m)
  try {
    if (stencil !== null && stencil.marquage) {
      m.state.depthMask = false
      mi.cuisson(0, 0.5)
      stencil.poser(cible, 0)
      poste.renderer.render({ container: poste.racine, target: cible, clear: false })
    }
    m.state.depthMask = profondeur !== null
    mi.cuisson(opacite, 0)
    stencil?.poser(cible, 1)
    poste.renderer.render({ container: poste.racine, target: cible, clear: false })
  } finally {
    stencil?.lever()
    // La racine VIDE entre deux passes (leçon n°171), la maille rendue au neutre —
    // et DÉLIÉE de son niveau : Pixi DÉTRUIT le groupe de liaison d'un shader dont
    // une source est détruite (`BindGroup.onResourceChange`, lu au source 8.19),
    // et la résidence détruit l'ancien niveau à chaque bascule ou éviction. De
    // près, `niveauImageArrive` relie les mailles AVANT ; cette maille-ci, qui ne
    // s'affiche pas, ne retient simplement aucune source entre deux écritures.
    poste.racine.removeChild(m)
    mi.cuisson(1, 0)
    mi.lier(null)
  }
  return true
}

/* ═══════════════════════ LA RÉSIDENCE DES NIVEAUX ═══════════════════════
 *
 * Un niveau = l'image orientée réduite à un côté de la suite 256, 512, … plafonnée
 * à min(grand côté, 4 096) (spec § 3.4, R2′), téléversée UNE fois comme texture à
 * mipmaps. UNE entrée par EMPREINTE (deux images du même original partagent leur
 * niveau, comme elles partagent leur original — dé-duplication de T1).
 *
 * Deux sortes de niveaux, et c'est toute la tranche T3b :
 *  - la VIGNETTE (le premier, ≤ 256 px) : une `BufferImageSource` qui GARDE ses
 *    octets (0,26 Mo au plus). Elle reste résidente tant que l'entrée vit — c'est
 *    le plancher sous lequel une image ne descend jamais (jamais de trou), et la
 *    seule copie CPU d'une image (spec § 3.7) : Pixi la re-téléverse seul à la
 *    restauration du contexte, et `contexteRestaure` le fait dans la même tâche ;
 *  - un NIVEAU HAUT (> 256) : une `TextureSource` SANS ressource. Pixi n'en sait
 *    qu'allouer le stockage vide (`GlTextureSystem.onSourceUpdate` : un
 *    `uploadMethodId` « unknown » n'a pas de téléverseur → `_initEmptyTexture2D`,
 *    `texImage2D(…, null)` par niveau de mipmap) et ne génère pas de mipmaps
 *    (`autoGenerateMipmaps` faux) : il ne peut donc JAMAIS le re-téléverser
 *    entier de lui-même. Le niveau 0 est rempli PAR BANDES en GL brut
 *    (`texSubImage2D`, `televerser`), les mipmaps générées UNE fois après la
 *    dernière, puis la bascule atomique : l'ancien niveau reste affiché et lié
 *    jusque-là (leçon n°13), aucune frame ne lit une texture à moitié remplie
 *    (personne ne la lie avant la bascule). Ses octets CPU sont rendus dès la
 *    dernière bande (64 Mo pour un 4 096²) : à la perte du contexte, il est
 *    OUBLIÉ et redemandé au décodeur par le chemin normal.
 *
 * LE BUDGET (spec § 3.8) : les niveaux hauts affichés + ceux en route tiennent
 * dans `budgetNiveaux()`. Une demande qui ne tient pas fait redescendre à leur
 * vignette les entrées les MOINS RÉCEMMENT VUES ; une entrée vue dans la frame
 * courante n'est JAMAIS évincée — si les visibles seuls dépassent, la DEMANDE est
 * bornée (on ne monte pas), elle n'évince pas pour redemander à la frame suivante
 * (leçon n°33). Après convergence, une caméra immobile ne demande, ne décode et ne
 * téléverse plus rien.
 *
 * Toujours vrai depuis T3a : la demande ne monte jamais au-delà du PLAFOND
 * D'ÉCHEC ; une demande à la fois par image ; la file du Worker les sert dans
 * l'ordre ; la bascule d'un niveau haut attend la main levée ET la caméra au
 * repos (leçon n°232) — seules les BANDES, bornées à 2 ms, courent pendant la
 * navigation, et une seule par frame pendant un tracé, à condition que le
 * remplissage ait déjà commencé (ni allocation ni première bande sous la pointe).
 * Le remplissage d'une empreinte que plus aucune image vivante ne porte est
 * abandonné (`abandonner`).
 */

/** Plafond d'affichage en V1 (spec § 3.4, Q7). */
export const COTE_MAX_NIVEAU = 4096
/** Côté du premier niveau — celui de la vignette rangée (`decodeur.worker.ts`). */
export const COTE_VIGNETTE = 256

/**
 * BUDGET DES NIVEAUX HAUTS (hors vignettes), en OCTETS GPU — Mo décimaux, ceux
 * des tableaux de la spec (§ 3.4 : un 4 096 × 3 072 à mipmaps = 67 Mo). 160 Mo
 * sur l'Air 8 Go (le plancher), 320 Mo au-delà.
 * ⚠️ DETTE NOMMÉE : Chrome PLAFONNE `navigator.deviceMemory` à 8 (et Safari ne
 * l'expose pas) — `> 8` n'est donc jamais vrai : 160 Mo partout en pratique.
 */
export const BUDGET_NIVEAUX_AIR = 160e6
export const BUDGET_NIVEAUX_GRAND = 320e6
export function budgetNiveaux(): number {
  const dm = (globalThis.navigator as { deviceMemory?: number } | undefined)?.deviceMemory
  return typeof dm === 'number' && dm > 8 ? BUDGET_NIVEAUX_GRAND : BUDGET_NIVEAUX_AIR
}

/**
 * LE TÉLÉVERSEMENT PAR FRAME (spec § 3.8) : ≤ 2 ms de travail. La bande se règle
 * en OCTETS, pas en lignes (T0 § 2 : une bande de 4 Mio coûte 1,5-2,7 ms en
 * médiane au GPU de l'Air, 3,5-7,8 au pire) — 1 Mio = 64 lignes d'un 4 096. Deux
 * bornes par frame, la première atteinte arrête :
 *  - les OCTETS (`OCTETS_FRAME`, 2 Mio) : le coût GPU, que le CPU de la page ne
 *    voit pas (l'envoi est asynchrone) — le prorata des médianes de T0 ;
 *  - le TEMPS CPU (`BUDGET_TELEVERSEMENT_MS`) : la bande suivante doit tenir dans
 *    le reste, estimée au coût de la précédente. Mesuré headless : à 17-21 Mio
 *    par frame (sans borne en octets), le tampon de transfert vers le processus
 *    GPU sature et UNE bande de 1 Mio monte à 2 ms (contre-pression) ; à 2 Mio
 *    par frame, une bande coûte ≤ 0,5 ms — d'où la borne en octets aussi.
 * Un 4 096² (64 Mio) se pose donc en 32 frames, ~0,5 s à 60 Hz.
 * (Mio = 2²⁰ octets ici ; le BUDGET, lui, est en Mo décimaux, ceux de la spec.)
 */
export const OCTETS_BANDE = 1 << 20
export const OCTETS_FRAME = 2 << 20
export const BUDGET_TELEVERSEMENT_MS = 2

/**
 * LE RÉGIME DE LA FRAME pour le téléversement (`televerser`, jugé par l'hôte) :
 *  - REPOS : main levée, caméra au repos — bandes, mipmaps et bascule ;
 *  - NAVIGATION (pan, zoom, inertie, vol, entrée récente) : bandes seulement ;
 *  - TRACÉ ou geste : au plus UNE bande d'un remplissage DÉJÀ commencé (ni
 *    allocation ni première bande), ni mipmaps ni bascule.
 */
export const REGIME_REPOS = 0
export const REGIME_NAVIGATION = 1
export const REGIME_TRACE = 2
export type RegimeTeleversement = typeof REGIME_REPOS | typeof REGIME_NAVIGATION | typeof REGIME_TRACE

/** Ce que la résidence demande au moteur WebGL de Pixi (`app.renderer`). */
export interface MoteurTeleversement {
  readonly gl: WebGL2RenderingContext
  readonly texture: {
    initSource(s: TextureSource): void
    getGlSource(s: TextureSource): { texture: WebGLTexture }
    resetState(): void
  }
}

/** CONTRE-PREUVES de banc (`main.ts`, `sabotageImage`) lues par la résidence. */
export interface SabotageResidence {
  /** Garde T3a, B1 : le plafond d'échec ignoré (l'ancienne redemande sans fin). */
  readonly sansPlafond: boolean
  /** T3b : un niveau haut téléversé ENTIER dans une frame (l'ancien gel). */
  readonly sansBandes: boolean
  /** T3b : le budget ignoré (aucune éviction, aucune demande bornée). */
  readonly sansBudget: boolean
  /** T3b : les entrées VUES dans la frame sont évinçables (la boucle n°33). */
  readonly evincerVisibles: boolean
  /** T3b : un niveau haut GARDE ses octets CPU après la bascule. */
  readonly garderCopieCpu: boolean
  /** Garde T3b, B1 : la texture d'un niveau haut est ALLOUÉE (et sa première
   * bande posée) même pendant un tracé — l'ancien chemin. */
  readonly allouerEnTrait: boolean
  /** Garde T3b, m2 : le remplissage d'une empreinte MORTE n'est pas abandonné. */
  readonly garderMortes: boolean
  /** A100 : après le GL brut, seule l'unité 0 est rendue à la texture vide. */
  readonly etatTexturesUniteZero: boolean
}

export interface NiveauImage {
  readonly cote: number
  readonly lw: number
  readonly lh: number
  readonly source: TextureSource
  /** Les octets CPU tenus par ce niveau : la vignette seule (spec § 3.7) —
   * `null` pour un niveau haut, rendus à la dernière bande. */
  readonly copie: Uint8Array | null
}

/** UN NIVEAU HAUT ARRIVÉ du décodeur, en cours de téléversement par bandes. */
interface Televersement {
  readonly cote: number
  readonly lw: number
  readonly lh: number
  /** Les octets décodés — `null` dès la dernière bande posée. */
  rgba: Uint8Array | null
  /** La texture en remplissage (allouée à la première bande), liée à personne. */
  source: TextureSource | null
  /** La prochaine ligne à poser (`lh` : niveau 0 plein, reste les mipmaps). */
  ligne: number
}

export interface EntreeResidence {
  /**
   * LA CLEF DE L'ENTRÉE (image-T8b) : l'empreinte seule pour une photo sans
   * ajustement, l'empreinte ET l'identité de sa liste sinon (`main.ts`,
   * `cleNiveau`) — deux listes, deux suites de niveaux CUITS ; une même liste
   * partagée par deux photos du même original, une seule cuisson.
   */
  readonly cle: string
  readonly img: string
  /** La liste CUITE dans chacun de ses niveaux (`null` : l'original tel quel). */
  readonly ops: readonly OpPhoto[] | null
  /** Le jeton de la cuisson en route (0 : aucune) — l'annuler si la clef est oubliée. */
  cuisson: number
  /**
   * GARDÉE (image-T8b) : la dernière clef quittée d'une photo, tenue pour un ⌘Z
   * instantané (l'hôte, `marquerGardee`). Évincée en DERNIER, après toute entrée non
   * gardée ; son niveau haut peut retomber à la vignette (plafond des gardées de
   * l'hôte, `evincerHaut`), sa vignette reste.
   */
  gardee: boolean
  /**
   * LE CÔTÉ PLAFOND de ses demandes (image-T8b-2) : une clef d'APERÇU (la liste du
   * glissé dans le menu Ajustements) ne demande jamais plus de 512 — une cuisson
   * courte par cran ; `Infinity` sinon. Posé par l'hôte à chaque lecture de la
   * clef ; l'engagement le lève, et la passe monte alors au niveau plein.
   */
  coteMax: number
  readonly w: number
  readonly h: number
  /** Le niveau AFFICHÉ (`null` tant que la vignette n'est pas arrivée) : la
   * vignette, ou un niveau haut. */
  niveau: NiveauImage | null
  /** La vignette, résidente pour la vie de l'entrée (le plancher). */
  vignette: NiveauImage | null
  /** Le côté en cours de décodage (0 : aucun). */
  demande: number
  /** Le plus grand côté voulu par les images de l'empreinte VUES dans la
   * dernière frame où l'une d'elles l'a été (borné sous le plafond d'échec). */
  voulu: number
  /** L'original (ou la vignette) n'a pas pu être lu : photo MANQUANTE. */
  echec: boolean
  /**
   * LE PLAFOND D'ÉCHEC (garde T3a, B1) : le plus petit côté dont le décodage a
   * échoué — jamais redemandé, ni lui ni plus grand, pour la session. Sans lui,
   * `voulu` retombait au niveau affiché et la frame suivante le remontait : un
   * décodage COMPLET de l'original dans le Worker, à chaque frame, pour toujours.
   */
  plafond: number
  /** Le niveau haut arrivé et pas encore montré (bandes, puis mipmaps et
   * bascule) — `vignetteEnAttente` pour le premier niveau. */
  enAttente: Televersement | null
  vignetteEnAttente: NiveauImage | null
  /** Octets GPU RÉSERVÉS au budget par le niveau haut en route (demandé, décodé
   * ou en bandes) — 0 sinon. */
  reserve: number
  /** La dernière frame (`ResidenceImages.frame`) où une image de l'empreinte a
   * été POSÉE dans la vue — l'ordre de l'éviction. */
  vueFrame: number
  /** LA BORNE MÉMORISÉE (garde T3b, m4) : l'époque de résidence et le `voulu`
   * pour lesquels `servir` a trouvé que rien de plus grand ne tenait. Tant que
   * l'époque n'a pas bougé et que `voulu` n'a pas grandi, la réponse est la même :
   * on ne rejoue pas `loger` à chaque frame. */
  borneEpoque: number
  borneVoulu: number
  /** Plus aucune image vivante ne porte l'empreinte (`abandonner`) : un niveau
   * haut qui arrive du décodeur est jeté. Levé à la renaissance (`vouloir`). */
  abandonnee: boolean
}

/** Les dimensions d'un niveau de côté `cote` — la règle même de la vignette
 * (`s = cote / grand côté`, arrondi, au moins 1) : le niveau 256 EST la vignette. */
export function dimensionsNiveau(w: number, h: number, cote: number): [number, number] {
  const s = Math.min(1, cote / Math.max(w, h))
  return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))]
}

/** Le plus petit côté de la suite qui couvre `besoin` texels sur le grand côté. */
export function coteNiveau(w: number, h: number, besoin: number): number {
  const haut = Math.min(Math.max(w, h), COTE_MAX_NIVEAU)
  let c = COTE_VIGNETTE
  while (c < haut && c < besoin) c *= 2
  return Math.min(c, haut)
}

export class ResidenceImages {
  private entrees = new Map<string, EntreeResidence>()
  /** Compteurs de SONDE (`__encre.imagesRendu`). */
  readonly sonde = {
    decodages: 0, echecs: 0, octetsGpu: 0, niveauxCrees: 0, bascules: 0,
    evictions: 0, bandes: 0, demandesBornees: 0,
    /** Textures de niveau haut ALLOUÉES, et passages par `loger` (le budget
     * rejoué) — cumulés depuis le chargement. */
    allocations: 0, logements: 0,
    /** Remplissages abandonnés (empreinte morte, garde T3b m2). */
    abandons: 0,
    /** Niveaux posés par un EXPORT (T7, `poserExport`). */
    exports: 0,
    /** Entrées OUBLIÉES à la relève d'une liste d'ajustements (image-T8b, `oublier`). */
    oublis: 0,
    /** Plus long travail de téléversement d'une frame, en ms (remis à 0 à la lecture). */
    televersementMaxMs: 0,
    /** Plus long passage de mipmaps + bascule, en ms (remis à 0 à la lecture). */
    finalMaxMs: 0,
    /** Plus de bandes posées dans UNE frame (remis à 0 à la lecture). */
    bandesMaxFrame: 0,
    /** Plus longue bande seule, et plus longue allocation de texture, en ms
     * (remis à 0 à la lecture) — de quoi régler `OCTETS_BANDE`. */
    bandeMaxMs: 0,
    allocationMaxMs: 0,
    /** Pic des octets GPU des niveaux HAUTS (affichés + en remplissage) depuis la
     * dernière lecture — l'invariant du budget, frame par frame. */
    octetsNiveauxPic: 0,
  }

  /** Le compteur de frames (`debutFrame`) : l'horloge de l'éviction. */
  private frame = 0
  /** Les entrées vues dans la frame en cours, et dans la précédente (deux
   * tableaux échangés à chaque frame, jamais réalloués). */
  private vues: EntreeResidence[] = []
  private vuesAvant: EntreeResidence[] = []
  /**
   * L'ÉPOQUE DE RÉSIDENCE : change quand ce qui décide d'un logement change —
   * bascule, éviction, réserve rendue, abandon, restauration, document vidé, et
   * une entrée à niveau haut qui SORT de la vue (elle devient évinçable). Une
   * borne mémorisée sous une autre époque est recalculée (garde T3b, m4).
   */
  private epoque = 0
  /** Octets GPU des niveaux hauts AFFICHÉS, et leur nombre (le HUD `d`). */
  private octetsHauts = 0
  private nHauts = 0
  /** Octets GPU réservés par les niveaux hauts en route (`reserve`). */
  private octetsReserves = 0
  /** Octets GPU des textures en REMPLISSAGE (allouées, pas encore affichées). */
  private octetsRemplissage = 0
  /** Les niveaux hauts arrivés, dans l'ordre d'arrivée (un seul se remplit). */
  private aTeleverser: EntreeResidence[] = []
  /** Les vignettes arrivées, une montrée par frame. */
  private vignettesArrivees: EntreeResidence[] = []
  /** Coût de la dernière bande (ms), l'estimation de la suivante. */
  private derniereBandeMs = 0
  private readonly budget = budgetNiveaux()

  constructor(
    private readonly lire: (
      img: string, lw: number, lh: number, depuisVignette: boolean, ops: readonly OpPhoto[] | null, cuisson: number,
    ) => Promise<{ lw: number; lh: number; rgba: Uint8Array } | null | 'annulee'>,
    /** Le niveau AFFICHÉ de la clef `cle` a changé (vignette arrivée, niveau haut basculé
     * ou évincé, contexte restauré), ou l'image est devenue manquante : l'hôte
     * relie ses mailles, repeint et rafraîchit les vignettes. */
    private readonly arrivee: (cle: string) => void,
    private readonly moteur: () => MoteurTeleversement,
    private readonly sabotage: SabotageResidence,
    /** La cuisson `jeton` est annulée (image-T8b : sa clef est oubliée). */
    private readonly annulerCuisson: (jeton: number) => void,
    /**
     * AVANT TOUTE DESTRUCTION d'une source affichable (garde T8b-1, passe 2 — la
     * classe n°234) : l'hôte délie toute maille encore liée à elle — détachée hors
     * de la vue, posée par une capture, ou d'une photo qui ne montre plus cette clef.
     * Pixi 8.19 détruit le groupe de liaison d'une source détruite
     * (`BindGroup.onResourceChange`) : la maille ne se lierait plus jamais.
     */
    private readonly delier: (source: TextureSource) => void,
  ) {}

  /** Le compteur des jetons de cuisson (`demander`). */
  private jetons = 0

  entree(cle: string, img: string, w: number, h: number, ops: readonly OpPhoto[] | null): EntreeResidence {
    let e = this.entrees.get(cle)
    if (e === undefined) {
      e = {
        cle, img, ops, cuisson: 0, gardee: false, coteMax: Infinity, w, h, niveau: null, vignette: null, demande: 0, voulu: 0, echec: false, plafond: Infinity,
        enAttente: null, vignetteEnAttente: null, reserve: 0, vueFrame: -1, borneEpoque: -1, borneVoulu: 0, abandonnee: false,
      }
      this.entrees.set(cle, e)
    }
    return e
  }

  /** L'entrée de `cle` si elle existe, sans la créer — la clef MONTRÉE d'une photo
   * dont la liste d'ajustements a changé (image-T8b). */
  existante(cle: string): EntreeResidence | undefined {
    return this.entrees.get(cle)
  }

  /**
   * LA RELÈVE (image-T8b) : l'entrée `e` — la clef VOULUE d'une photo dont la
   * liste d'ajustements a changé — peut-elle remplacer à l'écran l'entrée `a`,
   * celle que la photo montrait ? L'ancien niveau reste affiché jusqu'à l'arrivée
   * du neuf : jamais de trou, jamais une vignette floue à la place d'un niveau
   * net, jamais de fondu (rien n'apparaît, leçon n°47). Vrai dès que `e` montre
   * au moins ce que montrait `a`, ou tout ce qu'on lui demande (`voulu`, celui de
   * la dernière frame vue), ou que rien de plus ne viendra : illisible, ou bornée
   * par le budget sans rien en route — sans ce dernier cas, l'ancienne resterait
   * pour toujours, et c'est elle qui tient le budget qui borne la neuve.
   *
   * SOUS UN BUDGET TENDU (accepté, garde T8b-1) : l'ancienne n'est pas vue dans la
   * frame, donc évinçable — elle peut retomber à sa vignette pendant la relève. Un
   * flou passager, jamais un trou : la vignette reste jusqu'au niveau neuf.
   */
  pret(e: EntreeResidence, a: EntreeResidence): boolean {
    if (e.echec || a.niveau === null) return true
    const n = e.niveau
    if (n === null) return false
    if (n.cote >= a.niveau.cote || n.cote >= e.voulu) return true
    return e.demande === 0 && e.enAttente === null && e.borneEpoque === this.epoque && e.voulu <= e.borneVoulu
  }

  /**
   * LA CLEF N'EST PLUS PORTÉE (image-T8b, l'hôte après une relève) : aucune photo
   * vivante ne la veut ni ne la montre. Tout part — niveau haut, vignette,
   * remplissage, réserve, et sa place dans les vues de la frame (`servir` lui
   * aurait redemandé un niveau) ; un décodage encore en vol est jeté à l'arrivée
   * (`recevoir` ne reconnaît plus l'entrée, leçon n°28). Une liste qui revient
   * (⌘Z) est recuite : ce que l'écran ne montre plus ne tient pas de mémoire.
   */
  oublier(cle: string): void {
    const e = this.entrees.get(cle)
    if (e === undefined) return
    // Sa cuisson en route au Worker est ANNULÉE (garde T8b-1) : elle ne va pas au
    // bout pour personne, et ne retarde pas celle de la clef qui la remplace.
    if (e.demande !== 0 && e.cuisson !== 0) this.annulerCuisson(e.cuisson)
    this.lacherRemplissage(e)
    this.rendreReserve(e)
    const n = e.niveau
    if (n !== null && n !== e.vignette) {
      this.octetsHauts -= octetsNiveau(n.lw, n.lh)
      this.nHauts--
      this.sonde.octetsGpu -= octetsNiveau(n.lw, n.lh)
      this.delier(n.source)
      n.source.destroy()
    }
    for (const v of [e.vignette, e.vignetteEnAttente]) {
      if (v === null) continue
      this.sonde.octetsGpu -= octetsNiveau(v.lw, v.lh)
      this.delier(v.source)
      v.source.destroy()
    }
    e.niveau = null
    e.vignette = null
    e.vignetteEnAttente = null
    this.entrees.delete(cle)
    for (const l of [this.vues, this.vuesAvant]) {
      const k = l.indexOf(e)
      if (k >= 0) l.splice(k, 1)
    }
    this.epoque++
    this.sonde.oublis++
  }

  /** `cle` est GARDÉE (ou ne l'est plus) — l'hôte, à la relève (image-T8b). */
  marquerGardee(cle: string, oui: boolean): void {
    const e = this.entrees.get(cle)
    if (e !== undefined) e.gardee = oui
  }

  /** Le niveau HAUT de `cle` retombe à sa vignette (le plafond des gardées de l'hôte,
   * image-T8b) — comme une éviction : les mailles reliées avant la destruction. */
  evincerHaut(cle: string): void {
    const e = this.entrees.get(cle)
    if (e === undefined || e.niveau === null || e.niveau === e.vignette || e.vignette === null) return
    if (e.demande !== 0 || e.enAttente !== null) return
    this.evincer(e)
  }

  /** Une frame commence (avant toute pose) : les entrées vues repartent de zéro. */
  debutFrame(): void {
    this.frame++
    const v = this.vuesAvant
    this.vuesAvant = this.vues
    this.vues = v
    this.vues.length = 0
  }

  /**
   * Une image de l'empreinte est POSÉE dans la vue et a besoin de `besoin` texels
   * sur son grand côté : l'entrée est datée de cette frame, et `voulu` retient le
   * plus grand besoin de la frame. Rien n'est demandé ici — `servir`, en fin de
   * passe, quand toutes les entrées vues de la frame sont connues (sans quoi la
   * première posée pourrait évincer une visible pas encore datée).
   */
  vouloir(e: EntreeResidence, besoin: number): void {
    if (e.echec) return
    e.abandonnee = false
    if (e.vueFrame !== this.frame) {
      e.vueFrame = this.frame
      e.voulu = 0
      this.vues.push(e)
    }
    let c = coteNiveau(e.w, e.h, besoin)
    // Une clef d'aperçu (image-T8b-2) ne monte pas au-delà de son plafond.
    if (c > e.coteMax) c = coteNiveau(e.w, e.h, e.coteMax)
    // BORNÉ sous le plafond d'échec (B1, garde passe 2 c) : un 4 096 qui échoue
    // n'interdit pas le 2 048 jamais essayé — le plus petit côté de la suite qui
    // couvre la moitié du plafond, toujours strictement sous lui (les côtés
    // doublent). Le plafond ne fait que descendre : la suite converge.
    // Contre-preuve : `sansPlafond`.
    if (c >= e.plafond && !this.sabotage.sansPlafond) c = coteNiveau(e.w, e.h, e.plafond / 2)
    if (c > e.voulu && (c < e.plafond || this.sabotage.sansPlafond)) e.voulu = c
  }

  /**
   * LA POSE DE CAPTURE (garde T3b, passe 2) : une image qui n'a ENCORE AUCUN
   * niveau (jamais affichée depuis le chargement — export « tout le dessin »
   * juste après l'ouverture) demande sa seule VIGNETTE : hors budget, sans dater
   * `vueFrame`, sans `servir` ni éviction. La capture en cours la rend absente ;
   * la suivante l'a (le ticker la montre dès qu'elle arrive). Vrai si une demande
   * est partie.
   */
  vouloirVignette(e: EntreeResidence): boolean {
    if (e.echec || e.niveau !== null || e.demande !== 0 || e.vignetteEnAttente !== null) return false
    this.demander(e, coteNiveau(e.w, e.h, 0))
    return true
  }

  /**
   * FIN DE PASSE : chaque entrée vue reçoit la demande qui lui manque. Le premier
   * niveau est toujours la vignette (hors budget : l'image se montre tout de
   * suite). Au-delà, le plus grand côté ≤ `voulu` qui TIENT dans le budget, en
   * évinçant au besoin les moins récemment vues — jamais une vue de cette frame.
   */
  servir(): void {
    // Une entrée à niveau haut vue à la frame d'avant et plus maintenant devient
    // évinçable : les bornes mémorisées ne tiennent plus.
    for (let i = 0; i < this.vuesAvant.length; i++) {
      const x = this.vuesAvant[i]!
      if (x.vueFrame !== this.frame && x.niveau !== null && x.niveau !== x.vignette) {
        this.epoque++
        break
      }
    }
    for (let i = 0; i < this.vues.length; i++) {
      const e = this.vues[i]!
      if (e.echec || e.demande !== 0 || e.enAttente !== null || e.vignetteEnAttente !== null) continue
      const affiche = e.niveau?.cote ?? 0
      if (affiche === 0) {
        this.demander(e, coteNiveau(e.w, e.h, 0))
        continue
      }
      if (affiche >= e.voulu) continue
      if (e.borneEpoque === this.epoque && e.voulu <= e.borneVoulu) continue
      let c = e.voulu
      while (c > affiche && !this.loger(c, e)) c = coteNiveau(e.w, e.h, c / 2)
      if (c <= affiche) {
        e.borneEpoque = this.epoque
        e.borneVoulu = e.voulu
        continue
      }
      // Une demande BORNÉE est comptée quand elle PART (pas à chaque frame où la
      // borne se recalcule : une entrée bornée et servie ne demande plus rien).
      if (c < e.voulu) this.sonde.demandesBornees++
      this.demander(e, c)
    }
  }

  /**
   * Le niveau de côté `cote` de `e` tient-il dans le budget ? Si oui en évinçant,
   * on évince — les moins récemment vues d'abord, et seulement si l'éviction
   * SUFFIT (on ne vide pas le cache pour finir par borner la demande quand même).
   * L'entrée qui demande garde son niveau affiché jusqu'à la bascule : il compte.
   */
  private loger(cote: number, e: EntreeResidence): boolean {
    this.sonde.logements++
    if (this.sabotage.sansBudget) return true
    const [lw, lh] = dimensionsNiveau(e.w, e.h, cote)
    const besoin = this.octetsHauts + this.octetsReserves + octetsNiveau(lw, lh) - this.budget
    if (besoin <= 0) return true
    let evincable = 0
    for (const x of this.entrees.values()) if (this.evincable(x, e)) evincable += octetsNiveau(x.niveau!.lw, x.niveau!.lh)
    if (evincable < besoin) return false
    let libere = 0
    while (libere < besoin) {
      let pire: EntreeResidence | null = null
      // Les GARDÉES (image-T8b) en dernier : une entrée quittée pour de bon part avant
      // celle qu'un ⌘Z attend.
      for (const x of this.entrees.values()) {
        if (!this.evincable(x, e)) continue
        if (pire === null || (x.gardee === pire.gardee ? x.vueFrame < pire.vueFrame : !x.gardee)) pire = x
      }
      if (pire === null) break
      libere += octetsNiveau(pire.niveau!.lw, pire.niveau!.lh)
      this.evincer(pire)
    }
    return libere >= besoin
  }

  /** Une entrée dont le niveau HAUT affiché peut redescendre à sa vignette : pas
   * celle qui demande, pas une vue de cette frame (contre-preuve
   * `evincerVisibles`), pas une dont un niveau est en route. */
  private evincable(x: EntreeResidence, demandeur: EntreeResidence): boolean {
    return x !== demandeur && x.niveau !== null && x.niveau !== x.vignette && x.vignette !== null &&
      (x.vueFrame !== this.frame || this.sabotage.evincerVisibles) && x.demande === 0 && x.enAttente === null
  }

  /** Le niveau haut de `x` redescend à sa vignette — plus floue, jamais un trou :
   * les mailles sont reliées à la vignette AVANT la destruction (comme une bascule). */
  private evincer(x: EntreeResidence): void {
    const haut = x.niveau!
    x.niveau = x.vignette
    this.octetsHauts -= octetsNiveau(haut.lw, haut.lh)
    this.nHauts--
    this.sonde.octetsGpu -= octetsNiveau(haut.lw, haut.lh)
    this.sonde.evictions++
    this.epoque++
    this.arrivee(x.cle)
    this.delier(haut.source)
    haut.source.destroy()
  }

  private demander(e: EntreeResidence, cote: number): void {
    const [lw, lh] = dimensionsNiveau(e.w, e.h, cote)
    e.demande = cote
    if (cote > COTE_VIGNETTE) {
      e.reserve = octetsNiveau(lw, lh)
      this.octetsReserves += e.reserve
    }
    this.sonde.decodages++
    e.cuisson = e.ops !== null ? ++this.jetons : 0
    this.lire(e.img, lw, lh, cote <= COTE_VIGNETTE, e.ops, e.cuisson).then(
      (r) => this.recevoir(e, cote, r),
      () => this.recevoir(e, cote, null),
    )
  }

  /** La réservation de `e` rendue au budget (niveau échoué, basculé, oublié). */
  private rendreReserve(e: EntreeResidence): void {
    if (e.reserve !== 0) this.epoque++
    this.octetsReserves -= e.reserve
    e.reserve = 0
  }

  /**
   * PLUS AUCUNE IMAGE VIVANTE NE PORTE `cle` (l'hôte, à la mort d'une image —
   * garde T3b, m2) : son remplissage en cours est ABANDONNÉ — texture rendue,
   * octets décodés lâchés (64 Mio pour un 4 096²), réserve rendue, sortie de la
   * file (elle passait devant les images visibles) ; un niveau haut encore au
   * décodeur sera jeté à l'arrivée. Le niveau AFFICHÉ reste résident (un ⌘Z la
   * rend sans redécoder, T3a), et à la renaissance `vouloir` relève le drapeau et
   * la passe redemande normalement.
   */
  abandonner(cle: string): void {
    if (this.sabotage.garderMortes) return
    const e = this.entrees.get(cle)
    if (e === undefined) return
    e.abandonnee = true
    this.lacherRemplissage(e)
  }

  /** Le remplissage en cours de `e` (bandes, ou niveau décodé en file) LÂCHÉ :
   * texture rendue, octets décodés lâchés, réserve rendue, sortie de la file. */
  private lacherRemplissage(e: EntreeResidence): void {
    const t = e.enAttente
    if (t === null) return
    if (t.source !== null) {
      this.octetsRemplissage -= octetsNiveau(t.lw, t.lh)
      this.sonde.octetsGpu -= octetsNiveau(t.lw, t.lh)
      t.source.destroy()
      t.source = null
    }
    t.rgba = null
    e.enAttente = null
    this.rendreReserve(e)
    const k = this.aTeleverser.indexOf(e)
    if (k >= 0) this.aTeleverser.splice(k, 1)
    this.sonde.abandons++
  }

  private recevoir(e: EntreeResidence, cote: number, r: { lw: number; lh: number; rgba: Uint8Array } | null | 'annulee'): void {
    // Une entrée OUBLIÉE entre-temps (document changé, `vider`) : rien à poser —
    // le niveau n'appartient plus à personne (leçon n°28, le job périmé).
    if (this.entrees.get(e.cle) !== e) return
    e.demande = 0
    e.cuisson = 0
    // ANNULÉE (image-T8b) alors que l'entrée vit encore : ni échec ni plafond — la
    // passe la redemandera si on la veut toujours.
    if (r === 'annulee') {
      this.rendreReserve(e)
      return
    }
    if (r === null) {
      this.sonde.echecs++
      this.rendreReserve(e)
      // Le PREMIER niveau illisible : la photo est MANQUANTE — l'écran change
      // (damier), l'hôte le sait. Un niveau supérieur illisible pose le PLAFOND
      // (B1) et laisse l'image au niveau qu'elle a : rien ne change à l'écran,
      // donc aucun `arrivee` (ni repeinte, ni vignette).
      if (e.niveau === null) {
        e.echec = true
        this.arrivee(e.cle)
      } else {
        if (cote < e.plafond) e.plafond = cote
        e.voulu = e.niveau.cote
      }
      return
    }
    if (cote <= COTE_VIGNETTE) {
      // LA VIGNETTE : une source à ressource, que Pixi téléverse (0,26 Mo au plus,
      // mipmaps comprises) et RE-téléverse seul après une perte de contexte.
      const source = new BufferImageSource({
        resource: r.rgba,
        width: r.lw,
        height: r.lh,
        format: 'rgba8unorm',
        alphaMode: 'premultiplied-alpha',
        autoGenerateMipmaps: true,
        autoGarbageCollect: false,
        addressMode: 'clamp-to-edge',
        magFilter: 'linear',
        minFilter: 'linear',
        mipmapFilter: 'linear',
      })
      this.sonde.niveauxCrees++
      this.sonde.octetsGpu += octetsNiveau(r.lw, r.lh)
      e.vignetteEnAttente = { cote, lw: r.lw, lh: r.lh, source, copie: r.rgba }
      this.vignettesArrivees.push(e)
      return
    }
    if (e.abandonnee) {
      // L'empreinte est morte pendant le décodage (garde T3b, m2) : rien à poser.
      this.rendreReserve(e)
      this.sonde.abandons++
      return
    }
    // Un EXPORT (T7, `poserExport`) a posé entre-temps un niveau au moins aussi
    // grand : celui-ci le ferait redescendre à sa bascule. Rien à poser.
    if (e.niveau !== null && e.niveau.cote >= cote) {
      this.rendreReserve(e)
      return
    }
    e.enAttente = { cote, lw: r.lw, lh: r.lh, rgba: r.rgba, source: null, ligne: 0 }
    this.aTeleverser.push(e)
  }

  /**
   * LE TÉLÉVERSEMENT DE LA FRAME, par l'hôte, une fois par passe et AVANT les
   * poses (ce qui bascule est montré dans la même frame) :
   *  1. au plus UNE vignette arrivée est montrée, quel que soit le régime — sans
   *     elle l'image n'existerait pas à l'écran (Pixi la téléverse au rendu :
   *     quelques dixièmes de ms) ;
   *  2. le niveau haut en tête de file avance : des bandes tant que le budget de
   *     la frame tient (UNE seule pendant un tracé) ; quand le niveau 0 est plein,
   *     les mipmaps et la bascule, dans une frame à elles, main levée et caméra au
   *     repos (leçon n°232).
   * Rien à faire : deux tests de longueur.
   */
  televerser(regime: RegimeTeleversement): void {
    if (this.vignettesArrivees.length > 0) this.montrerVignette()
    if (this.aTeleverser.length === 0) return
    const e = this.aTeleverser[0]!
    const t = e.enAttente
    if (t === null || this.entrees.get(e.cle) !== e) {
      this.aTeleverser.shift()
      return
    }
    const m = this.moteur()
    const gl = m.gl
    // Contexte perdu : rien ne s'écrit (les appels seraient perdus) — la
    // restauration (`contexteRestaure`) reprendra ce niveau depuis la ligne 0.
    if (gl.isContextLost()) return
    const t0 = performance.now()
    if (t.ligne < t.lh) {
      this.bandes(m, t, regime, t0)
      const dt = performance.now() - t0
      if (dt > this.sonde.televersementMaxMs) this.sonde.televersementMaxMs = dt
      this.noterPic()
      return
    }
    if (regime !== REGIME_REPOS) return
    // LES MIPMAPS ET LA BASCULE : une frame à elles (aucune bande n'y a couru).
    const src = t.source!
    try {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, m.texture.getGlSource(src).texture)
      gl.generateMipmap(gl.TEXTURE_2D)
    } finally {
      this.rendreEtatTextures(m)
    }
    this.aTeleverser.shift()
    e.enAttente = null
    this.rendreReserve(e)
    this.octetsRemplissage -= octetsNiveau(t.lw, t.lh)
    const ancien = e.niveau
    e.niveau = { cote: t.cote, lw: t.lw, lh: t.lh, source: src, copie: this.sabotage.garderCopieCpu ? t.rgba : null }
    this.octetsHauts += octetsNiveau(t.lw, t.lh)
    this.sonde.bascules++
    this.epoque++
    this.arrivee(e.cle)
    if (ancien !== null && ancien !== e.vignette) {
      this.octetsHauts -= octetsNiveau(ancien.lw, ancien.lh)
      this.sonde.octetsGpu -= octetsNiveau(ancien.lw, ancien.lh)
      this.delier(ancien.source)
      ancien.source.destroy()
    } else this.nHauts++
    const dt = performance.now() - t0
    if (dt > this.sonde.finalMaxMs) this.sonde.finalMaxMs = dt
    if (dt > this.sonde.televersementMaxMs) this.sonde.televersementMaxMs = dt
    this.noterPic()
  }

  /**
   * LA POSE DE CAPTURE montre les vignettes ARRIVÉES, et rien d'autre (garde
   * T3b, passe 3) : sans elle, une vignette demandée par une capture n'était
   * montrée que par le ticker — dans un onglet masqué (rAF gelé : captures par
   * l'API ou le MCP), toutes les captures suivantes la disaient absente. Aucun GL
   * brut (Pixi téléverse ses 0,26 Mo au rendu), aucune frame consommée, aucune
   * éviction, aucune bande.
   */
  montrerVignettesArrivees(): void {
    while (this.vignettesArrivees.length > 0) this.montrerVignette()
  }

  /** La vignette arrivée la plus ancienne devient le niveau affiché (le premier). */
  private montrerVignette(): void {
    const e = this.vignettesArrivees.shift()!
    const v = e.vignetteEnAttente
    if (v === null || this.entrees.get(e.cle) !== e) return
    e.vignetteEnAttente = null
    // Un EXPORT (T7) a déjà posé la vignette : celle-ci, décodée en double, part.
    if (e.vignette !== null) {
      this.sonde.octetsGpu -= octetsNiveau(v.lw, v.lh)
      v.source.destroy()
      return
    }
    e.vignette = v
    if (e.niveau === null) {
      e.niveau = v
      this.sonde.bascules++
      this.arrivee(e.cle)
    }
  }

  /**
   * Les BANDES de la frame, en GL brut sur la texture de Pixi (discipline de
   * `tiles.ts`, leçon n°175 : l'état est posé par nous, et rendu à Pixi dans un
   * `finally`). La texture est allouée à la première (stockage vide de tous les
   * niveaux de mipmap, par Pixi). Contre-preuve `sansBandes` : tout le niveau
   * dans la frame, l'ancien gel.
   */
  private bandes(m: MoteurTeleversement, t: Televersement, regime: RegimeTeleversement, t0: number): void {
    const gl = m.gl
    // PENDANT UN TRACÉ, NI ALLOCATION NI PREMIÈRE BANDE (garde T3b, B1) :
    // allouer un 4 096² = 13 `texImage2D(…, null)` (~85 Mo), et la première
    // écriture PARTIELLE fait effacer tout le niveau 0 par ANGLE (64 Mio,
    // initialisation implicite) — rien de cela n'est borné par les 2 ms. Le cas
    // courant (zoom → décodage → la pointe se pose) le ferait tomber sous la
    // pointe : un niveau qui n'a pas commencé attend la navigation ou le repos.
    // Contre-preuve : `allouerEnTrait`.
    if (t.ligne === 0 && regime === REGIME_TRACE && !this.sabotage.allouerEnTrait) return
    // La frame de l'allocation ne pose qu'UNE bande : c'est elle qui paie
    // l'initialisation implicite du niveau 0 par ANGLE.
    const premiere = t.source === null
    if (t.source === null) {
      const a0 = performance.now()
      t.source = new TextureSource({
        width: t.lw,
        height: t.lh,
        format: 'rgba8unorm',
        alphaMode: 'premultiplied-alpha',
        mipLevelCount: Math.floor(Math.log2(Math.max(t.lw, t.lh))) + 1,
        autoGenerateMipmaps: false,
        autoGarbageCollect: false,
        addressMode: 'clamp-to-edge',
        magFilter: 'linear',
        minFilter: 'linear',
        mipmapFilter: 'linear',
      })
      m.texture.initSource(t.source)
      const da = performance.now() - a0
      if (da > this.sonde.allocationMaxMs) this.sonde.allocationMaxMs = da
      this.sonde.allocations++
      this.sonde.niveauxCrees++
      this.sonde.octetsGpu += octetsNiveau(t.lw, t.lh)
      this.octetsRemplissage += octetsNiveau(t.lw, t.lh)
    }
    const rgba = t.rgba!
    const lignes = this.sabotage.sansBandes ? t.lh : Math.max(1, Math.floor(OCTETS_BANDE / (t.lw * 4)))
    const max = regime === REGIME_TRACE || premiere ? 1 : Infinity
    let n = 0
    let octets = 0
    try {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, m.texture.getGlSource(t.source).texture)
      // Les octets sont DÉJÀ prémultipliés (`decodeur.worker.ts`).
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      while (t.ligne < t.lh && n < max) {
        const a = performance.now()
        const h = Math.min(lignes, t.lh - t.ligne)
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, t.ligne, t.lw, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba, t.ligne * t.lw * 4)
        t.ligne += h
        n++
        octets += h * t.lw * 4
        const fin = performance.now()
        this.derniereBandeMs = fin - a
        if (this.derniereBandeMs > this.sonde.bandeMaxMs) this.sonde.bandeMaxMs = this.derniereBandeMs
        if (this.sabotage.sansBandes) continue
        if (fin - t0 + this.derniereBandeMs > BUDGET_TELEVERSEMENT_MS || octets + lignes * t.lw * 4 > OCTETS_FRAME) break
      }
    } finally {
      this.rendreEtatTextures(m)
    }
    this.sonde.bandes += n
    if (n > this.sonde.bandesMaxFrame) this.sonde.bandesMaxFrame = n
    // LA COPIE CPU RENDUE dès la dernière bande : le niveau 0 est sur le GPU.
    if (t.ligne >= t.lh && !this.sabotage.garderCopieCpu) t.rgba = null
  }

  /** L'état de textures rendu à Pixi après notre GL brut (`rendreEtatTextures`). */
  private rendreEtatTextures(m: MoteurTeleversement): void {
    rendreEtatTextures(m, this.sabotage.etatTexturesUniteZero)
  }

  private noterPic(): void {
    const o = this.octetsHauts + this.octetsRemplissage
    if (o > this.sonde.octetsNiveauxPic) this.sonde.octetsNiveauxPic = o
  }

  /**
   * L'EXPORT (calque-image T7, spec § 4.6) — LE DÉCODAGE d'un niveau de côté
   * `cote` HORS du circuit de la frame : ni `demande`, ni réserve, ni file. Un
   * export demande la densité de son CADRE, que l'écran n'a jamais vue (une zone
   * jamais visitée, un ×4) ; `null` = illisible. Les octets restent à l'appelant
   * jusqu'à `poserExport`, dans la tâche de capture.
   */
  lireExport(e: EntreeResidence, cote: number): Promise<{ lw: number; lh: number; rgba: Uint8Array } | null> {
    const [lw, lh] = dimensionsNiveau(e.w, e.h, cote)
    this.sonde.decodages++
    return this.lire(e.img, lw, lh, cote <= COTE_VIGNETTE, e.ops, 0).then((r) => (r === 'annulee' ? null : r), () => null)
  }

  /**
   * L'EXPORT POSE SON NIVEAU, DANS LA TÂCHE DE CAPTURE (T7) — entier, mipmaps
   * comprises, et BASCULÉ tout de suite : la capture est une pose figée qui ne
   * sera jamais peinte, elle n'a ni frame à protéger ni bande à étaler (l'export
   * fige déjà la frame le temps du drain, `exporter.ts`). Sous le BUDGET : on
   * évince les moins récemment vues comme `servir` le fait, jamais une entrée
   * datée de cette frame — et l'entrée posée est datée de cette frame, donc les
   * images d'un même export ne s'évincent pas entre elles. Rend le refus
   * (`'budget'`, `'contexte'`), ou `null`. Un niveau déjà affiché au moins aussi
   * grand : rien à faire.
   */
  poserExport(e: EntreeResidence, cote: number, r: { lw: number; lh: number; rgba: Uint8Array }): 'budget' | 'contexte' | null {
    if (this.entrees.get(e.cle) !== e) return null
    if (e.niveau !== null && e.niveau.cote >= cote) return null
    if (cote <= COTE_VIGNETTE) {
      // LA VIGNETTE (une image jamais affichée) : montrée tout de suite — celle
      // déjà arrivée si elle attend son tour, sinon celle de l'export.
      if (e.vignette === null && e.vignetteEnAttente !== null) {
        e.vignette = e.vignetteEnAttente
        e.vignetteEnAttente = null
      }
      if (e.vignette === null) {
        const source = new BufferImageSource({
          resource: r.rgba,
          width: r.lw,
          height: r.lh,
          format: 'rgba8unorm',
          alphaMode: 'premultiplied-alpha',
          autoGenerateMipmaps: true,
          autoGarbageCollect: false,
          addressMode: 'clamp-to-edge',
          magFilter: 'linear',
          minFilter: 'linear',
          mipmapFilter: 'linear',
        })
        this.sonde.niveauxCrees++
        this.sonde.octetsGpu += octetsNiveau(r.lw, r.lh)
        e.vignette = { cote, lw: r.lw, lh: r.lh, source, copie: r.rgba }
      }
      if (e.niveau === null) {
        e.niveau = e.vignette
        this.sonde.bascules++
        this.arrivee(e.cle)
      }
      return null
    }
    const m = this.moteur()
    const gl = m.gl
    if (gl.isContextLost()) return 'contexte'
    e.vueFrame = this.frame
    // Un remplissage de la frame pas plus grand que celui-ci devient inutile.
    if (e.enAttente !== null && e.enAttente.cote <= cote) this.lacherRemplissage(e)
    if (!this.loger(cote, e)) return 'budget'
    const source = new TextureSource({
      width: r.lw,
      height: r.lh,
      format: 'rgba8unorm',
      alphaMode: 'premultiplied-alpha',
      mipLevelCount: Math.floor(Math.log2(Math.max(r.lw, r.lh))) + 1,
      autoGenerateMipmaps: false,
      autoGarbageCollect: false,
      addressMode: 'clamp-to-edge',
      magFilter: 'linear',
      minFilter: 'linear',
      mipmapFilter: 'linear',
    })
    m.texture.initSource(source)
    try {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, m.texture.getGlSource(source).texture)
      // Les octets sont DÉJÀ prémultipliés (`decodeur.worker.ts`).
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, r.lw, r.lh, gl.RGBA, gl.UNSIGNED_BYTE, r.rgba)
      gl.generateMipmap(gl.TEXTURE_2D)
    } finally {
      this.rendreEtatTextures(m)
    }
    const o = octetsNiveau(r.lw, r.lh)
    this.sonde.allocations++
    this.sonde.niveauxCrees++
    this.sonde.octetsGpu += o
    this.sonde.exports++
    const ancien = e.niveau
    e.niveau = { cote, lw: r.lw, lh: r.lh, source, copie: null }
    this.octetsHauts += o
    this.sonde.bascules++
    this.epoque++
    this.arrivee(e.cle)
    if (ancien !== null && ancien !== e.vignette) {
      this.octetsHauts -= octetsNiveau(ancien.lw, ancien.lh)
      this.sonde.octetsGpu -= octetsNiveau(ancien.lw, ancien.lh)
      this.delier(ancien.source)
      ancien.source.destroy()
    } else this.nHauts++
    this.noterPic()
    return null
  }

  /**
   * LE CONTEXTE EST RESTAURÉ (`webglcontextrestored`, APRÈS Pixi, qui a déjà
   * oublié toutes les textures) : chaque vignette est re-téléversée depuis sa
   * copie CPU dans cette tâche ; les niveaux hauts — affichés ou en
   * remplissage — n'ont plus d'octets nulle part : oubliés, l'image redescend à
   * sa vignette, et la passe suivante les redemande au décodeur (`servir`). Un
   * niveau haut encore en BANDES garde ses octets : il repart de la ligne 0.
   * Le plafond d'échec et l'état « manquante » ne bougent pas.
   */
  contexteRestaure(): void {
    this.epoque++
    const m = this.moteur()
    for (const e of this.entrees.values()) {
      if (e.vignette !== null) m.texture.initSource(e.vignette.source)
      const t = e.enAttente
      if (t !== null && t.source !== null) {
        this.octetsRemplissage -= octetsNiveau(t.lw, t.lh)
        this.sonde.octetsGpu -= octetsNiveau(t.lw, t.lh)
        t.source.destroy()
        t.source = null
        t.ligne = 0
        if (t.rgba === null) {
          // Niveau 0 plein, mipmaps pas faites : plus d'octets — redemandé.
          e.enAttente = null
          this.rendreReserve(e)
        }
      }
      const n = e.niveau
      if (n !== null && n !== e.vignette) {
        this.octetsHauts -= octetsNiveau(n.lw, n.lh)
        this.nHauts--
        this.sonde.octetsGpu -= octetsNiveau(n.lw, n.lh)
        e.niveau = e.vignette
        this.arrivee(e.cle)
        this.delier(n.source)
        n.source.destroy()
      }
    }
    for (let i = this.aTeleverser.length - 1; i >= 0; i--) if (this.aTeleverser[i]!.enAttente === null) this.aTeleverser.splice(i, 1)
  }

  /** Des niveaux attendent-ils leur bascule ? (sonde) */
  get enAttente(): number {
    return this.aTeleverser.length + this.vignettesArrivees.length
  }

  /** HUD `d` : les niveaux HAUTS affichés (hors vignettes), leurs octets et le budget. */
  get residentes(): number {
    return this.nHauts
  }
  get octetsNiveaux(): number {
    return this.octetsHauts + this.octetsRemplissage
  }
  get budgetOctets(): number {
    return this.budget
  }

  /** Le document change : toutes les sources rendues au GPU, les décodages en vol
   * deviennent orphelins (`recevoir` les écarte). */
  vider(): void {
    for (const e of this.entrees.values()) {
      if (e.niveau !== null && e.niveau !== e.vignette) e.niveau.source.destroy()
      e.vignette?.source.destroy()
      e.vignetteEnAttente?.source.destroy()
      e.enAttente?.source?.destroy()
    }
    this.entrees.clear()
    this.aTeleverser.length = 0
    this.vignettesArrivees.length = 0
    this.vues.length = 0
    this.vuesAvant.length = 0
    this.epoque++
    this.sonde.octetsGpu = 0
    this.octetsHauts = 0
    this.nHauts = 0
    this.octetsReserves = 0
    this.octetsRemplissage = 0
  }

  etat(): {
    entrees: number; octetsGpu: number; decodages: number; echecs: number; niveauxCrees: number; bascules: number; enAttente: number
    evictions: number; oublis: number; bandes: number; demandesBornees: number; allocations: number; logements: number; abandons: number; televersementMaxMs: number; finalMaxMs: number; bandesMaxFrame: number
    bandeMaxMs: number; allocationMaxMs: number
    octetsNiveauxPic: number; octetsNiveaux: number; octetsReserves: number; budget: number; octetsCpu: number; frame: number
    niveaux: Array<{
      cle: string; img: string; cote: number; lw: number; lh: number; demande: number; voulu: number; echec: boolean; plafond: number | null; attente: number
      vignette: number; ligne: number; vueFrame: number; copieCpu: boolean
    }>
  } {
    let octetsCpu = 0
    for (const e of this.entrees.values()) {
      octetsCpu += (e.vignette?.copie?.byteLength ?? 0) + (e.vignetteEnAttente?.copie?.byteLength ?? 0) + (e.enAttente?.rgba?.byteLength ?? 0)
      if (e.niveau !== null && e.niveau !== e.vignette) octetsCpu += e.niveau.copie?.byteLength ?? 0
    }
    const niveaux = [...this.entrees.values()].map((e) => ({
      cle: e.cle, img: e.img, cote: e.niveau?.cote ?? 0, lw: e.niveau?.lw ?? 0, lh: e.niveau?.lh ?? 0, demande: e.demande, voulu: e.voulu, echec: e.echec,
      plafond: Number.isFinite(e.plafond) ? e.plafond : null, attente: e.enAttente?.cote ?? e.vignetteEnAttente?.cote ?? 0,
      vignette: e.vignette?.cote ?? 0, ligne: e.enAttente?.ligne ?? 0, vueFrame: e.vueFrame,
      // UN NIVEAU HAUT AFFICHÉ tient-il encore des octets CPU (ressource Pixi ou copie) ?
      copieCpu: e.niveau !== null && e.niveau !== e.vignette &&
        (e.niveau.copie !== null || (e.niveau.source as { resource?: unknown }).resource != null),
    }))
    const s = { ...this.sonde }
    this.sonde.televersementMaxMs = 0
    this.sonde.finalMaxMs = 0
    this.sonde.bandesMaxFrame = 0
    this.sonde.bandeMaxMs = 0
    this.sonde.allocationMaxMs = 0
    this.sonde.octetsNiveauxPic = this.octetsHauts + this.octetsRemplissage
    return {
      entrees: this.entrees.size, ...s, enAttente: this.enAttente, octetsNiveaux: this.octetsNiveaux, octetsReserves: this.octetsReserves,
      budget: this.budget, octetsCpu, frame: this.frame, niveaux,
    }
  }
}

/** Unités de texture des fragments (`MAX_TEXTURE_IMAGE_UNITS`), lue une fois : Pixi
 * ne lie jamais au-delà (son lot en prend au plus autant). */
let unitesTextures = 0

/** TOUTES les unités liées à la texture vide de Pixi, de la plus haute à 0 :
 * l'unité active en sortant est 0. Voir `rendreEtatTextures`. */
function lierVideToutesUnites(m: MoteurTeleversement): void {
  const gl = m.gl
  const vide = m.texture.getGlSource(Texture.EMPTY.source).texture
  if (unitesTextures === 0) unitesTextures = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) as number
  for (let u = unitesTextures - 1; u >= 0; u--) {
    gl.activeTexture(gl.TEXTURE0 + u)
    gl.bindTexture(gl.TEXTURE_2D, vide)
  }
}

/**
 * L'ÉTAT DE TEXTURES RENDU À PIXI APRÈS NOTRE GL BRUT (bandes, mipmaps, pose
 * d'export) : TOUTES les unités rendues à la texture vide de Pixi, puis le cache
 * de liaisons de Pixi vidé (`GlTextureSystem.resetState`, qui remet aussi l'envoi
 * non prémultiplié).
 *
 * ⚠️ TOUTES, et non la seule unité 0 (A100) : `resetState` DÉCLARE chaque unité
 * liée à la texture vide sans l'y lier. Une cible de rendu (le calque composé)
 * restée liée sur une unité ≥ 1 y restait, invisible pour Pixi — qui ne la
 * déliait donc plus avant de dessiner DEDANS ; le programme du lot, qui
 * échantillonne toutes ses unités, formait alors une boucle de rétroaction
 * (« Feedback loop formed between Framebuffer and active Texture »), le dessin
 * était rejeté, et la vue proche restait papier tant que la liaison durait (plus
 * de 60 s sous charge). Ici le GL et le cache de Pixi disent la même chose.
 * RÈGLE (garde A100) : tout `resetState` qui touche les textures passe par ici ou
 * par `rendreEtatRenderer` — jamais nu.
 * Coût : 2 appels GL par unité (16 au banc headless), par bande — hors du geste.
 * Exportée pour le banc des liaisons (`banc:liaisons-textures`).
 */
export function rendreEtatTextures(m: MoteurTeleversement, uniteZeroSeule: boolean): void {
  if (uniteZeroSeule) {
    // Contre-preuve : l'ancien rendu d'état, unité active (0) seule.
    const gl = m.gl
    gl.bindTexture(gl.TEXTURE_2D, m.texture.getGlSource(Texture.EMPTY.source).texture)
  } else lierVideToutesUnites(m)
  m.texture.resetState()
}

/**
 * LE RENDERER ENTIER REMIS À NEUF (`renderer.resetState`, le filet du ticker après
 * une frame qui a levé) — même règle : les unités d'abord rendues à la texture
 * vide. Une frame interrompue en plein composite laisse justement une cible liée
 * sur une unité ≥ 1 ; le `resetState` nu du filet fabriquait alors A100.
 * `sansLiaisons` : la contre-preuve (l'ancien filet).
 */
export function rendreEtatRenderer(m: MoteurTeleversement & { resetState(): void }, sansLiaisons: boolean): void {
  if (!sansLiaisons) lierVideToutesUnites(m)
  m.resetState()
}

/** Octets GPU d'un niveau RGBA8 et de ses mipmaps (×4/3). */
export function octetsNiveau(lw: number, lh: number): number {
  return Math.round((lw * lh * 4 * 4) / 3)
}

/**
 * LE PRÉCHAUFFAGE DE `generateMipmap` (T0 § 8-3 : 242-382 ms au PREMIER appel sous
 * ANGLE Metal, ~3 ms ensuite). Une petite source à mipmaps téléversée puis rendue,
 * une fois par session, dès que le document compte une image — avant que son
 * premier niveau n'arrive. Que la mise en route soit indépendante de la taille
 * (64 × 64 ici, 4 096² mesurés en T0) est une HYPOTHÈSE : à vérifier en Chrome
 * visible sur l'Air.
 */
export function prechaufferMipmaps(init: (s: TextureSource) => void): void {
  const s = new BufferImageSource({
    resource: new Uint8Array(64 * 64 * 4),
    width: 64,
    height: 64,
    format: 'rgba8unorm',
    alphaMode: 'premultiplied-alpha',
    autoGenerateMipmaps: true,
    autoGarbageCollect: false,
  })
  try {
    init(s)
  } finally {
    s.destroy()
  }
}
