import { Geometry, Mesh, Shader, Texture, type TextureSource } from 'pixi.js'

/**
 * Modes de fusion de calques (vague 3B.2). Quatre modes sont des états de
 * blend GL natifs (normal, multiply, screen, add) — composés directement
 * dans l'accumulateur. Tous les autres lisent le BACKDROP : passe plein
 * écran (ce mesh) qui échantillonne l'accumulateur courant + le RT du
 * calque, applique la formule (spec W3C compositing-and-blending) et écrit
 * dans l'accumulateur jumeau (ping-pong, blend 'none').
 *
 * Tranche 3C : la passe applique la formule COMPLÈTE de la spec (backdrop
 * d'alpha quelconque, résultat prémultiplié) — strictement identique à
 * l'ancienne simplification quand le backdrop est opaque (αb = 1), et
 * désormais juste aussi sur fond masqué (damier). Elle porte en plus le
 * MASQUE D'ÉCRÊTAGE (Clipping Mask) : l'alpha du calque de base restreint
 * la source (uClipTex/uClip) ; pour cela les 4 modes natifs existent aussi
 * dans le shader (un calque écrêté passe toujours par la passe).
 */

export type BlendKind =
  | 'normal'
  | 'multiply'
  | 'darken'
  | 'color-burn'
  | 'linear-burn'
  | 'darker-color'
  | 'lighten'
  | 'screen'
  | 'color-dodge'
  | 'add'
  | 'lighter-color'
  | 'overlay'
  | 'soft-light'
  | 'hard-light'
  | 'vivid-light'
  | 'linear-light'
  | 'pin-light'
  | 'hard-mix'
  | 'difference'
  | 'exclusion'
  | 'subtract'
  | 'divide'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity'

/** Modes composables par état de blend GL (pas de lecture du backdrop). */
export const NATIVE_BLENDS: ReadonlySet<BlendKind> = new Set(['normal', 'multiply', 'screen', 'add'])

/** Index des modes avancés pour l'uniforme uMode du shader. */
export const ADVANCED_MODE: Readonly<Partial<Record<BlendKind, number>>> = {
  darken: 0,
  'color-burn': 1,
  'linear-burn': 2,
  'darker-color': 3,
  lighten: 4,
  'color-dodge': 5,
  'lighter-color': 6,
  overlay: 7,
  'soft-light': 8,
  'hard-light': 9,
  'vivid-light': 10,
  'linear-light': 11,
  'pin-light': 12,
  'hard-mix': 13,
  difference: 14,
  exclusion: 15,
  subtract: 16,
  divide: 17,
  hue: 18,
  saturation: 19,
  color: 20,
  luminosity: 21,
}

/** Index shader pour TOUS les modes — la passe d'écrêtage fait passer même
 * les modes natifs par le shader (le masque exige la lecture du backdrop). */
export const SHADER_MODE = {
  ...ADVANCED_MODE,
  multiply: 22,
  screen: 23,
  add: 24,
  normal: 25,
} as Readonly<Record<BlendKind, number>>

const VERTEX_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 aPosition;
  out vec2 vUV;

  uniform mat3 uProjectionMatrix;
  uniform mat3 uWorldTransformMatrix;
  uniform mat3 uTransformMatrix;

  void main() {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
    vUV = aPosition; // quad unitaire : uv = position locale
  }
`

const FRAGMENT_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 finalColor;

  uniform sampler2D uBackdrop;
  uniform sampler2D uSrc;
  uniform sampler2D uClipTex;
  uniform float uMode;
  uniform float uOpacity;
  uniform float uClip;

  float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }

  vec3 clipColor(vec3 c) {
    float l = lum(c);
    float mn = min(c.r, min(c.g, c.b));
    float mx = max(c.r, max(c.g, c.b));
    if (mn < 0.0) c = l + (c - l) * l / max(l - mn, 1e-6);
    if (mx > 1.0) c = l + (c - l) * (1.0 - l) / max(mx - l, 1e-6);
    return c;
  }

  vec3 setLum(vec3 c, float l) { return clipColor(c + (l - lum(c))); }

  float sat3(vec3 c) { return max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)); }

  vec3 setSat(vec3 c, float s) {
    float mn = min(c.r, min(c.g, c.b));
    float mx = max(c.r, max(c.g, c.b));
    vec3 res = vec3(0.0);
    if (mx > mn) res = (c - mn) * s / (mx - mn);
    return res;
  }

  float burn1(float b, float s) { return s <= 0.0 ? 0.0 : 1.0 - min(1.0, (1.0 - b) / s); }
  float dodge1(float b, float s) { return s >= 1.0 ? 1.0 : min(1.0, b / (1.0 - s)); }
  float hardLight1(float b, float s) {
    return s <= 0.5 ? 2.0 * b * s : 1.0 - 2.0 * (1.0 - b) * (1.0 - s);
  }
  float softLight1(float b, float s) {
    float d = b <= 0.25 ? ((16.0 * b - 12.0) * b + 4.0) * b : sqrt(b);
    return s <= 0.5 ? b - (1.0 - 2.0 * s) * b * (1.0 - b) : b + (2.0 * s - 1.0) * (d - b);
  }
  float vivid1(float b, float s) { return s <= 0.5 ? burn1(b, 2.0 * s) : dodge1(b, 2.0 * s - 1.0); }

  vec3 blendAdvanced(vec3 Cb, vec3 Cs, int mode) {
    if (mode == 0) return min(Cb, Cs);                       // obscurcir
    if (mode == 1) return vec3(burn1(Cb.r, Cs.r), burn1(Cb.g, Cs.g), burn1(Cb.b, Cs.b));
    if (mode == 2) return max(Cb + Cs - 1.0, 0.0);           // densité linéaire +
    if (mode == 3) return lum(Cs) < lum(Cb) ? Cs : Cb;       // couleur + sombre
    if (mode == 4) return max(Cb, Cs);                       // éclaircir
    if (mode == 5) return vec3(dodge1(Cb.r, Cs.r), dodge1(Cb.g, Cs.g), dodge1(Cb.b, Cs.b));
    if (mode == 6) return lum(Cs) > lum(Cb) ? Cs : Cb;       // couleur + claire
    if (mode == 7) return vec3(hardLight1(Cs.r, Cb.r), hardLight1(Cs.g, Cb.g), hardLight1(Cs.b, Cb.b)); // incrustation
    if (mode == 8) return vec3(softLight1(Cb.r, Cs.r), softLight1(Cb.g, Cs.g), softLight1(Cb.b, Cs.b));
    if (mode == 9) return vec3(hardLight1(Cb.r, Cs.r), hardLight1(Cb.g, Cs.g), hardLight1(Cb.b, Cs.b));
    if (mode == 10) return vec3(vivid1(Cb.r, Cs.r), vivid1(Cb.g, Cs.g), vivid1(Cb.b, Cs.b));
    if (mode == 11) return clamp(Cb + 2.0 * Cs - 1.0, 0.0, 1.0); // lumière linéaire
    if (mode == 12) {
      vec3 lo = min(Cb, 2.0 * Cs);
      vec3 hi = max(Cb, 2.0 * Cs - 1.0);
      return vec3(Cs.r <= 0.5 ? lo.r : hi.r, Cs.g <= 0.5 ? lo.g : hi.g, Cs.b <= 0.5 ? lo.b : hi.b);
    }
    if (mode == 13) return step(1.0, Cb + Cs);               // mélange maximal
    if (mode == 14) return abs(Cb - Cs);                     // différence
    if (mode == 15) return Cb + Cs - 2.0 * Cb * Cs;          // exclusion
    if (mode == 16) return max(Cb - Cs, 0.0);                // soustraction
    if (mode == 17) return clamp(Cb / max(Cs, vec3(1e-6)), 0.0, 1.0); // division
    if (mode == 18) return setLum(setSat(Cs, sat3(Cb)), lum(Cb)); // teinte
    if (mode == 19) return setLum(setSat(Cb, sat3(Cs)), lum(Cb)); // saturation
    if (mode == 20) return setLum(Cs, lum(Cb));              // couleur
    if (mode == 21) return setLum(Cb, lum(Cs));              // luminosité
    // modes natifs, requis quand la passe sert de masque d'écrêtage
    if (mode == 22) return Cb * Cs;                          // multiplier
    if (mode == 23) return Cb + Cs - Cb * Cs;                // superposition
    if (mode == 24) return min(Cb + Cs, 1.0);                // addition
    return Cs;                                               // normal
  }

  void main() {
    vec4 back = texture(uBackdrop, vUV);
    vec4 src = texture(uSrc, vUV);
    // masque d'écrêtage : l'alpha du calque de base restreint la source
    float mask = mix(1.0, texture(uClipTex, vUV).a, uClip);
    float as = src.a * uOpacity * mask;
    if (as <= 0.0) {
      finalColor = back;
      return;
    }
    // textures prémultipliées → couleurs droites ; formule COMPLÈTE W3C
    // (backdrop d'alpha quelconque) : identique à l'ancienne simplification
    // quand αb = 1 (base papier), juste aussi sur fond masqué (damier)
    float ab = back.a;
    vec3 Cb = back.rgb / max(ab, 1e-6);
    vec3 Cs = src.rgb / max(src.a, 1e-6);
    vec3 B = blendAdvanced(Cb, clamp(Cs, 0.0, 1.0), int(uMode + 0.5));
    vec3 co = as * (1.0 - ab) * Cs + as * ab * B + (1.0 - as) * ab * Cb;
    finalColor = vec4(co, as + ab * (1.0 - as));
  }
`

/** Passe de fusion avancée : quad plein écran, blend 'none' (écrit le
 * résultat absolu dans l'accumulateur jumeau). */
export class BlendPass {
  readonly mesh: Mesh<Geometry, Shader>

  constructor(backdrop: TextureSource, src: TextureSource) {
    const geometry = new Geometry({
      attributes: {
        aPosition: {
          buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
          format: 'float32x2',
        },
      },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    })
    const shader = Shader.from({
      gl: { vertex: VERTEX_SRC, fragment: FRAGMENT_SRC },
      resources: {
        uBackdrop: backdrop,
        uSrc: src,
        // sampler toujours lié : blanc opaque = masque neutre (uClip = 0)
        uClipTex: Texture.WHITE.source,
        blendUniforms: {
          uMode: { value: 0, type: 'f32' },
          uOpacity: { value: 1, type: 'f32' },
          uClip: { value: 0, type: 'f32' },
        },
      },
    })
    this.mesh = new Mesh({ geometry, shader })
    // 'none' via la propriété du MESH (groupBlendMode) : le pipe écrase
    // state.blendMode à chaque draw (revue hot-path) — et la cible est de
    // toute façon rendue avec clear:true, ceinture et bretelles.
    this.mesh.blendMode = 'none'
    this.mesh.state.depthTest = false
  }

  /**
   * Prépare la passe : backdrop courant, SOURCE, mode, opacité, taille écran,
   * et masque d'écrêtage éventuel (alpha du calque de base).
   *
   * La source est un PARAMÈTRE depuis la vague 9 (T5), alors qu'elle était
   * figée à la construction : le calque ne va plus forcément au blit tel qu'il
   * sort du RT — un effet raster peut s'intercaler, et c'est alors sa sortie
   * qu'il faut fusionner. Passée à chaque appel plutôt que « seulement quand
   * elle change » : un uSrc laissé sur la texture d'effet du calque précédent
   * ferait fusionner le mauvais bitmap, et ce genre d'état résiduel ne se voit
   * qu'à la frame où deux calques diffèrent.
   */
  set(
    backdrop: TextureSource,
    src: TextureSource,
    mode: number,
    opacity: number,
    w: number,
    h: number,
    clip: TextureSource | null = null,
  ): void {
    this.mesh.shader!.resources.uBackdrop = backdrop
    this.mesh.shader!.resources.uSrc = src
    this.mesh.shader!.resources.uClipTex = clip ?? Texture.WHITE.source
    const u = (
      this.mesh.shader!.resources.blendUniforms as {
        uniforms: { uMode: number; uOpacity: number; uClip: number }
      }
    ).uniforms
    u.uMode = mode
    u.uOpacity = opacity
    u.uClip = clip ? 1 : 0
    this.mesh.scale.set(w, h)
  }
}
