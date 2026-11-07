import { GlProgram, Mesh, type MeshSimple, Shader, Texture, UniformGroup } from 'pixi.js'
import { GeometrieMaison } from '../grain'
import { ARRETS_MAX, inverserRepere, srgbVersOklab, type PeintureDegrade } from './peinture'

/**
 * LE DÉGRADÉ DANS PIXI (tranche G1a-1, `docs/degrade/spec.md` § 3.1-3.3) — UN
 * mesh par aplat dégradé OPAQUE : les triangles de sa ZONE (la triangulation en
 * cache de `aplat-rendu.ts`, jamais refaite ici), et un shader qui évalue t par
 * pixel. C'est la SECONDE écriture de `evaluer` (`peinture.ts`) : les deux sont
 * liées par `banc:degrade-rendu` au pixel, pas par du code partagé (GLSL).
 *
 * Contrat Pixi 8.19 (le même que `grain.ts`, lu au source) : uniformes du pipe
 * synchronisés par NOM (`uProjectionMatrix`, `uWorldTransformMatrix`,
 * `uWorldColorAlpha` — groupe 100 ; `uTransformMatrix`, `uColor` — groupe 101) ;
 * un `Shader` par mesh (Pixi lie les uniformes par le shader du mesh, et les
 * `onRender` d'un groupe s'exécutent tous avant la moindre instruction), le
 * PROGRAMME partagé, construit en un seul site ; la géométrie est une
 * `GeometrieMaison` (`aPosition` seul, A75). Les arrêts vivent dans des
 * TABLEAUX D'UNIFORMES (`vec4` × 12, `gl.uniform4fv`, lu dans
 * `generateUniformsSync`) : aucune texture par valeur du document (leçon n°170),
 * un arrêt dur reste net à tout zoom (pas de LUT).
 *
 * LE RÉGIME (G1a-1) : DIRECT seulement — t est calculé en f32 depuis la position
 * locale du sommet, juste tant que |AB| à l'écran ≤ 2²⁰ px (spec § 3.4, régime 4).
 * Au-delà, et sous la teinte de sélection, le mesh se rend UNI à `uEncre` (la
 * couleur du premier arrêt, ou la teinte) — jamais un rendu faux ni un NaN ; le
 * régime ANCRÉ est G1a-2. Un uniforme décide, pas une recompilation.
 */

// ATTENTION : ces sources vivent dans des template literals — commentaires en
// double barre oblique seulement, et JAMAIS de backtick dedans (leçon n°86).
const VERTEX = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 aPosition;
  uniform mat3 uProjectionMatrix;
  uniform mat3 uWorldTransformMatrix;
  uniform vec4 uWorldColorAlpha;
  uniform mat3 uTransformMatrix;
  uniform vec4 uColor;
  // PROFONDEUR dans la convention des chunks (Chunk.depthFor(order)) : le mesh
  // est rangé dans la bande OPAQUE de son champ et y écrit sa profondeur, comme
  // un verrou d'épaisseur (la gomme pixel le troue, l'encre plus récente passe).
  uniform float uDepth;
  out highp vec2 vLocal;
  out vec4 vTeinte;
  void main() {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, uDepth, 1.0);
    vLocal = aPosition;
    vTeinte = uColor * uWorldColorAlpha;
  }
`

const FRAGMENT = /* glsl */ `#version 300 es
  // highp PARTOUT : en mediump, le GPU d'Apple passe en f16 et la rampe fait des
  // bandes (spec § 3.3, angle mort c du moteur de brosses).
  precision highp float;
  in highp vec2 vLocal;
  in vec4 vTeinte;
  // ESPACE DU DÉGRADÉ = J · local + C (l'inverse du repère, px de dessin relatifs
  // à l'origine de l'aplat).
  uniform mat2 uJ;
  uniform vec2 uC;
  // x : forme (0 linéaire, 1 radial, 2 angulaire) ; y : étendue (0 prolonger,
  // 1 répéter, 2 miroir) ; z : espace (0 sRGB, 1 OKLab) ; w : 1 = rendu UNI.
  uniform vec4 uParams;
  // Nombre d'arrêts de couleur (x) et d'opacité (y).
  uniform vec2 uNb;
  // Arrêts de couleur : (composantes dans l'espace d'interpolation, t).
  uniform vec4 uCoul[12];
  // Arrêts d'opacité : (a, t, inutilisé, inutilisé).
  uniform vec4 uOpa[12];
  // La couleur UNIE (premier arrêt, ou teinte de sélection), sRGB 0-1.
  uniform vec3 uEncre;
  out vec4 finalColor;

  float etendre(float t) {
    if (uParams.y > 1.5) {
      float m = t - 2.0 * floor(t * 0.5);
      return m <= 1.0 ? m : 2.0 - m;
    }
    if (uParams.y > 0.5) return t - floor(t);
    return t;
  }

  // La règle de evaluer (peinture.ts) : maintien aux bouts ; t pile sur un
  // arrêt DUR prend le second (le DERNIER arrêt de position inférieure ou égale).
  vec3 pisteCouleur(float t) {
    int n = int(uNb.x + 0.5);
    if (!(t >= uCoul[0].w)) return uCoul[0].xyz;
    int i = 0;
    for (int k = 1; k < 12; k++) if (k < n && uCoul[k].w <= t) i = k;
    if (i >= n - 1) return uCoul[i].xyz;
    float w = (t - uCoul[i].w) / (uCoul[i + 1].w - uCoul[i].w);
    return uCoul[i].xyz + (uCoul[i + 1].xyz - uCoul[i].xyz) * w;
  }
  float pisteOpacite(float t) {
    int n = int(uNb.y + 0.5);
    if (!(t >= uOpa[0].y)) return uOpa[0].x;
    int i = 0;
    for (int k = 1; k < 12; k++) if (k < n && uOpa[k].y <= t) i = k;
    if (i >= n - 1) return uOpa[i].x;
    float w = (t - uOpa[i].y) / (uOpa[i + 1].y - uOpa[i].y);
    return uOpa[i].x + (uOpa[i + 1].x - uOpa[i].x) * w;
  }

  float versSrgb(float c) {
    return c <= 0.0031308 ? 12.92 * c : 1.055 * pow(c, 1.0 / 2.4) - 0.055;
  }
  // OKLab vers sRGB (B. Ottosson), écrêté au gamut en lumière linéaire — les
  // constantes de oklabVersSrgb (peinture.ts).
  vec3 oklabVersSrgb(vec3 lab) {
    float l = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
    float m = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
    float s = lab.x - 0.0894841775 * lab.y - 1.291485548 * lab.z;
    l = l * l * l;
    m = m * m * m;
    s = s * s * s;
    vec3 lin = vec3(
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
    lin = clamp(lin, 0.0, 1.0);
    return vec3(versSrgb(lin.r), versSrgb(lin.g), versSrgb(lin.b));
  }

  // Matrice de Bayer 4 x 4 : le tramage à ±½ LSB contre les bandes 8 bits,
  // reproductible (il ne dépend que du pixel).
  float bayer4(vec2 p) {
    ivec2 q = ivec2(mod(floor(p), 4.0));
    int k = q.x + 4 * q.y;
    float b[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
    return (b[k] + 0.5) / 16.0;
  }

  void main() {
    if (uParams.w > 0.5) {
      finalColor = vec4(uEncre, 1.0) * vTeinte;
      return;
    }
    vec2 q = uJ * vLocal + uC;
    vec2 qx = dFdx(q);
    vec2 qy = dFdy(q);
    float t;
    float w;
    // w : la largeur d'UN pixel en t, par la DÉRIVÉE de la forme (jamais fwidth
    // de t lui-même : la couture de l'angulaire y ferait un saut de 1).
    if (uParams.x < 0.5) {
      t = q.x;
      w = abs(qx.x) + abs(qy.x);
    } else if (uParams.x < 1.5) {
      t = length(q);
      w = t > 0.0 ? (abs(dot(q, qx)) + abs(dot(q, qy))) / t : abs(qx.x) + abs(qy.y);
    } else {
      t = atan(q.y, q.x) / 6.283185307179586;
      if (t < 0.0) t += 1.0;
      float r2 = max(dot(q, q), 1e-30);
      w = (abs(q.x * qx.y - q.y * qx.x) + abs(q.x * qy.y - q.y * qy.x)) / (r2 * 6.283185307179586);
    }
    // L'ARRÊT DUR (et le bord d'une période, la couture de l'angulaire) : quatre
    // échantillons étagés sur la largeur d'UN pixel le long de t, chacun étendu
    // PUIS évalué — un saut net, antialiasé sur un pixel à tout zoom, jamais un
    // escalier ni un flou qui grandit. Sur une rampe lisse, leur moyenne EST la
    // valeur au centre (la piste y est affine). Bornée près d'un centre (radial,
    // angulaire), où un pixel couvre une large part de la rampe.
    w = min(w, 0.25);
    vec3 c = vec3(0.0);
    float a = 0.0;
    for (int k = 0; k < 4; k++) {
      float tk = etendre(t + w * (float(k) - 1.5) * 0.25);
      c += pisteCouleur(tk);
      a += pisteOpacite(tk);
    }
    c *= 0.25;
    a *= 0.25;
    if (uParams.z > 0.5) c = oklabVersSrgb(c);
    c += (bayer4(gl_FragCoord.xy) - 0.5) / 255.0;
    // DROIT, PUIS prémultiplié (la règle SVG/PDF) — vTeinte est blanche et
    // opaque pour un dégradé (la teinte de sélection passe par le rendu uni).
    finalColor = vec4(c * a, a) * vTeinte;
  }
`

let programme: GlProgram | null = null

interface Uniformes {
  uJ: Float32Array
  uC: Float32Array
  uParams: Float32Array
  uNb: Float32Array
  uCoul: Float32Array
  uOpa: Float32Array
  uEncre: Float32Array
  uDepth: number
}

/** L'état d'un mesh de dégradé, à côté de lui (le type du mesh reste celui des
 * meshes de trait : les sites qui ne le connaissent pas le traitent en Mesh). */
interface EtatDegrade {
  u: Uniformes
  /** Le premier arrêt (`#rrggbb`) : une encre DIFFÉRENTE est une teinte (sélection). */
  premier: string
  /** Max des longueurs des deux colonnes du repère, en px de dessin. */
  echelle: number
  teinte: boolean
  horsRegime: boolean
  /** Repère singulier (impossible après la normalisation) : uni À VIE. */
  singulier: boolean
}

const ETATS = new WeakMap<object, EtatDegrade>()

/** Au-delà de ce |AB| À L'ÉCRAN (px), le régime direct ne tient plus 1/16 px :
 * rendu uni (G1a-2 apporte l'évaluation ancrée). */
export const AB_ECRAN_MAX_DIRECT = 2 ** 20

/** Sondes du banc (`__encre.degradeRendu`) : meshes construits, et poses où le
 * mesh s'est rendu uni faute de régime (le repli NOMMÉ de G1a-1). */
export const sondeDegrade = { construits: 0, horsRegime: 0 }

const formeCode = { lineaire: 0, radial: 1, angulaire: 2 } as const
const etendueCode = { prolonger: 0, repeter: 1, miroir: 2 } as const

const canal = (hex: string, k: number): number => Number.parseInt(hex.slice(1 + 2 * k, 3 + 2 * k), 16) / 255

/**
 * LE MESH D'UN APLAT DÉGRADÉ : ses triangles (`positions`, `indices`, en px de
 * dessin relatifs à son origine, ou à son ancre de loupe), sa peinture, sa
 * profondeur.
 */
export function construireMaillageDegrade(
  positions: Float32Array,
  indices: Uint32Array,
  p: PeintureDegrade,
  depth: number,
  /** Décalage d'ANCRE de loupe (px de dessin) : les sommets sont relatifs à
   * origine + (dx, dy) — le repère que `geometrieAplatAncree` leur a donné. */
  dx = 0,
  dy = 0,
): MeshSimple {
  programme ??= GlProgram.from({ vertex: VERTEX, fragment: FRAGMENT })
  const groupe = new UniformGroup({
    uJ: { value: new Float32Array(4), type: 'mat2x2<f32>' },
    uC: { value: new Float32Array(2), type: 'vec2<f32>' },
    uParams: { value: new Float32Array(4), type: 'vec4<f32>' },
    uNb: { value: new Float32Array(2), type: 'vec2<f32>' },
    uCoul: { value: new Float32Array(4 * ARRETS_MAX), type: 'vec4<f32>', size: ARRETS_MAX },
    uOpa: { value: new Float32Array(4 * ARRETS_MAX), type: 'vec4<f32>', size: ARRETS_MAX },
    uEncre: { value: new Float32Array(3), type: 'vec3<f32>' },
    uDepth: { value: depth, type: 'f32' },
  })
  const shader = new Shader({ glProgram: programme, resources: { degrade: groupe } })
  // Le type des meshes de trait (comme `meshFromGeo` : la `GeometrieMaison` n'a pas
  // d'UV, aucun lecteur n'en lit sous un shader maison).
  const mesh = new Mesh({ geometry: new GeometrieMaison(positions, indices), shader, texture: Texture.WHITE }) as unknown as MeshSimple
  const u = groupe.uniforms as unknown as Uniformes
  const inv = inverserRepere(p.repere)
  // Repère singulier : impossible après la normalisation (seule porte) — et s'il
  // arrivait, le mesh se rend uni plutôt que de diviser par zéro (jamais de NaN).
  if (inv !== null) {
    u.uJ.set([inv[0], inv[1], inv[2], inv[3]])
    // C + J·(dx, dy) en f64, PUIS arrondi : les sommets restent petits près de
    // l'écran, et l'annulation se fait ici plutôt qu'en f32 dans le shader.
    u.uC.set([inv[4] + inv[0] * dx + inv[2] * dy, inv[5] + inv[1] * dx + inv[3] * dy])
  }
  u.uParams.set([formeCode[p.forme], etendueCode[p.etendue], p.espace === 'oklab' ? 1 : 0, inv === null ? 1 : 0])
  u.uNb.set([p.couleurs.length, p.opacites.length])
  p.couleurs.forEach((c, i) => {
    const r = canal(c.hex, 0)
    const g = canal(c.hex, 1)
    const b = canal(c.hex, 2)
    const v = p.espace === 'oklab' ? srgbVersOklab(r, g, b) : [r, g, b]
    u.uCoul.set([v[0]!, v[1]!, v[2]!, c.t], 4 * i)
  })
  p.opacites.forEach((o, i) => u.uOpa.set([o.a, o.t, 0, 0], 4 * i))
  const premier = p.couleurs[0]!.hex
  u.uEncre.set([canal(premier, 0), canal(premier, 1), canal(premier, 2)])
  const [a, b, c, d] = p.repere
  ETATS.set(mesh, { u, premier, echelle: Math.max(Math.hypot(a, b), Math.hypot(c, d)), teinte: false, horsRegime: false, singulier: inv === null })
  mesh.state.depthTest = true
  mesh.state.depthMask = true
  mesh.autoUpdate = false
  sondeDegrade.construits++
  return mesh
}

/** Ce mesh est-il celui d'un dégradé ? (Les écrivains de couleur et de profondeur
 * des meshes de trait le demandent avant de toucher à un shader qu'ils ne
 * connaissent pas.) */
export function estMaillageDegrade(m: object): boolean {
  return ETATS.has(m)
}

function majUni(e: EtatDegrade): void {
  e.u.uParams[3] = e.teinte || e.horsRegime || e.singulier ? 1 : 0
}

/** L'ENCRE du mesh : le premier arrêt rend le dégradé ; toute autre couleur (la
 * teinte de sélection) le rend UNI à cette couleur, comme un aplat uni sélectionné. */
export function encreDegrade(m: MeshSimple, hex: string): void {
  const e = ETATS.get(m)
  if (e === undefined) return
  e.u.uEncre.set([canal(hex, 0), canal(hex, 1), canal(hex, 2)])
  e.teinte = hex.toLowerCase() !== e.premier
  m.tint = 0xffffff
  majUni(e)
}

/** La PROFONDEUR du mesh (son `order` a changé : Arranger, compaction). */
export function profondeurDegrade(m: object, d: number): void {
  const e = ETATS.get(m)
  if (e !== undefined) e.u.uDepth = d
}

/**
 * LE RÉGIME, à chaque pose : `pxEcranParPxDessin` = l'échelle du mesh à
 * l'écran. Au-delà de `AB_ECRAN_MAX_DIRECT`, rendu UNI — et COMPTÉ (une fois
 * par bascule, pas par frame).
 */
export function regimeDegrade(m: object, pxEcranParPxDessin: number): void {
  const e = ETATS.get(m)
  if (e === undefined) return
  const hors = !(e.echelle * pxEcranParPxDessin <= AB_ECRAN_MAX_DIRECT)
  if (hors === e.horsRegime) return
  e.horsRegime = hors
  if (hors) sondeDegrade.horsRegime++
  majUni(e)
}

/** Le mesh se rend-il uni en ce moment ? (Sonde du banc.) */
export function uniDegrade(m: object): boolean {
  const e = ETATS.get(m)
  return e === undefined || e.u.uParams[3] === 1
}
