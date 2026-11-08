import { type Container, GlProgram, Mesh, type MeshSimple, type Renderer, type RenderTarget, type RenderTexture, Shader, Texture, UniformGroup } from 'pixi.js'
import { GeometrieMaison } from '../grain'
import { evaluer, inverserRepere, srgbVersOklab, type PeintureDegrade } from './peinture'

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
 * DEUX RÉGIMES (spec § 3.4), un uniforme décide, jamais une recompilation :
 *  - DIRECT tant que |AB| à l'écran ≤ 2²⁰ px : t en f32 depuis la position locale ;
 *  - ANCRÉ au-delà (G1a-2) : t RELATIF à sa valeur au centre de l'écran, calculée
 *    en f64 sur le CPU, par des formes sans annulation ; les arrêts et les bords
 *    de période passés relatifs, dépliés sur la vue (`poserVueDegrade`).
 * Uni à `uEncre` sous la teinte de sélection, et en repli NOMMÉ si les arrêts de
 * la vue débordent les seize places — jamais un rendu faux ni un NaN.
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
  // Arrêts de couleur : (composantes dans l'espace d'interpolation, t). Seize
  // places : douze arrêts, et en régime ANCRÉ les bords de période dépliés.
  uniform vec4 uCoul[16];
  // Arrêts d'opacité : (a, t, inutilisé, inutilisé).
  uniform vec4 uOpa[16];
  // RÉGIME ANCRÉ (spec § 3.4) — w : 1 = ancré. x : r0 = |p0| ; yz : n = p0 / r0
  // (radial, angulaire), p0 étant le point du dégradé au CENTRE de l'écran.
  uniform vec4 uAncre;
  // Le centre de l'écran en coordonnées LOCALES du mesh : q = J (local - uM)
  // est un ACCROISSEMENT, petit, donc précis en f32.
  uniform vec2 uM;
  // La couleur UNIE (premier arrêt, ou teinte de sélection), sRGB 0-1.
  uniform vec3 uEncre;
  //CUISSON-DECL
  // L'OPACITÉ du rendu uni : celle de la peinture au premier arrêt de couleur
  // (1 pour un dégradé opaque — le produit est alors exact au bit près).
  uniform float uOpaUni;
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
    for (int k = 1; k < 16; k++) if (k < n && uCoul[k].w <= t) i = k;
    if (i >= n - 1) return uCoul[i].xyz;
    float w = (t - uCoul[i].w) / (uCoul[i + 1].w - uCoul[i].w);
    return uCoul[i].xyz + (uCoul[i + 1].xyz - uCoul[i].xyz) * w;
  }
  float pisteOpacite(float t) {
    int n = int(uNb.y + 0.5);
    if (!(t >= uOpa[0].y)) return uOpa[0].x;
    int i = 0;
    for (int k = 1; k < 16; k++) if (k < n && uOpa[k].y <= t) i = k;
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
      finalColor = vec4(uEncre * uOpaUni, uOpaUni) * vTeinte;
      //CUISSON
      return;
    }
    float t;
    float w;
    if (uAncre.w > 0.5) {
      // ANCRÉ : t RELATIF à sa valeur au centre de l'écran, par des formes sans
      // annulation (spec § 3.4, point 3) ; les arrêts et les bords de période
      // sont passés relatifs, dépliés par le CPU (étendue déjà appliquée).
      vec2 q = uJ * (vLocal - uM);
      vec2 qx = dFdx(q);
      vec2 qy = dFdy(q);
      vec2 n = uAncre.yz;
      float r0 = uAncre.x;
      vec2 p = r0 * n + q;
      if (uParams.x < 0.5) {
        t = q.x;
        w = abs(qx.x) + abs(qy.x);
      } else if (uParams.x < 1.5) {
        float lp = length(p);
        t = (2.0 * r0 * dot(n, q) + dot(q, q)) / (lp + r0);
        w = lp > 0.0 ? (abs(dot(p, qx)) + abs(dot(p, qy))) / lp : abs(qx.x) + abs(qy.y);
      } else {
        t = atan(n.x * q.y - n.y * q.x, r0 + dot(n, q)) / 6.283185307179586;
        float r2 = max(dot(p, p), 1e-30);
        w = (abs(p.x * qx.y - p.y * qx.x) + abs(p.x * qy.y - p.y * qy.x)) / (r2 * 6.283185307179586);
      }
    } else {
    vec2 q = uJ * vLocal + uC;
    vec2 qx = dFdx(q);
    vec2 qy = dFdy(q);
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
    //CUISSON
  }
`

/**
 * LA VARIANTE DES TUILES (G2a) : le MÊME fragment, plus la CUISSON — x : opacité
 * (celle du calque, sur le prémultiplié), y : seuil d'alpha (la passe de MARQUAGE
 * du stencil ne garde que les fragments d'alpha ≥ ½, comme l'image,
 * `dessinerImage`). Un programme À PART et non un uniforme dans celui de l'écran :
 * un `discard` dans un fragment coupe l'early-z du GPU, et le shader de près n'en
 * paie rien (ses bits restent ceux de G1a).
 */
const FRAGMENT_CUISSON = FRAGMENT
  .replace('//CUISSON-DECL', 'uniform vec2 uCuisson;')
  .split('//CUISSON').join('if (finalColor.a < uCuisson.y) discard;\n      finalColor *= uCuisson.x;')

let programme: GlProgram | null = null
let programmeCuisson: GlProgram | null = null

/**
 * LE GRAIN DE SEL DU BANC À CACHE FROID (`banc:degrade-lointain`, phase P) :
 * `globalThis.__encreNonceShader` (un nombre, posé par le banc AVANT le chargement)
 * ajoute au fragment une branche morte sur un uniforme (`uParams.w` ne vaut que 0 ou
 * 1) dont le littéral change à chaque lancement — le source GLSL ET le source Metal
 * traduit changent, aucun cache du navigateur ni du pilote ne répond : la PREMIÈRE
 * compilation est mesurée telle qu'un artiste la paierait. Absent : le source est
 * celui d'avant, au caractère près.
 */
function fragmentDe(base: string): string {
  const nonce = (globalThis as { __encreNonceShader?: unknown }).__encreNonceShader
  if (typeof nonce !== 'number') return base
  return base.replace('void main() {', `void main() {\n    if (uParams.w == ${(7 + nonce).toFixed(9)}) { finalColor = vec4(0.0); return; }`)
}

/** Les deux programmes (écran, cuisson), créés en UN site — leurs sources FINALES
 * (`GlProgram.vertex/fragment`, après les préprocesseurs de Pixi) sont celles que
 * Pixi compilera, et celles que `compilerProgrammesEnFond` compile d'avance. */
function programmes(): [GlProgram, GlProgram] {
  programme ??= GlProgram.from({ vertex: VERTEX, fragment: fragmentDe(FRAGMENT) })
  programmeCuisson ??= GlProgram.from({ vertex: VERTEX, fragment: fragmentDe(FRAGMENT_CUISSON) })
  return [programme, programmeCuisson]
}

/**
 * LA COMPILATION EN ARRIÈRE-PLAN DES DEUX PROGRAMMES (garde G2a, option B du lead) —
 * mesuré : leur PREMIÈRE compilation coûte ~0,6 s à froid (cuisson) sur l'Air,
 * synchrone dans Pixi (`generateProgram` lit LINK_STATUS aussitôt) : une frame
 * figée au premier dézoom (cuisson) et au premier affichage de près (écran, depuis
 * G1a). Ici, par `KHR_parallel_shader_compile` : les sources FINALES compilées et
 * liées en GL brut, SANS lire le statut ; la sonde rendue lit COMPLETION_STATUS_KHR
 * (non bloquant) et, à la fin, détruit ses objets — le navigateur garde le
 * programme lié dans son cache, que la liaison de Pixi retrouve. `null` sans
 * l'extension (le repli de l'appelant). La sonde rend aussi vrai si le contexte
 * est perdu (rien à attendre ; les objets sont morts avec lui). `abandonner` libère
 * les objets sans attendre (l'appelant renonce : plafond de frames — garde G2a).
 */
export function compilerProgrammesEnFond(gl: WebGL2RenderingContext): { sonde: () => boolean; abandonner: () => void } | null {
  const ext = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null
  if (ext === null) return null
  const objets: { pr: WebGLProgram; vs: WebGLShader; fs: WebGLShader }[] = []
  for (const p of programmes()) {
    const vs = gl.createShader(gl.VERTEX_SHADER)
    const fs = gl.createShader(gl.FRAGMENT_SHADER)
    const pr = gl.createProgram()
    if (vs === null || fs === null || pr === null || p.vertex === undefined || p.fragment === undefined) {
      // Ce qui a été créé avant l'échec ne fuit pas (garde G2a).
      if (vs !== null) gl.deleteShader(vs)
      if (fs !== null) gl.deleteShader(fs)
      if (pr !== null) gl.deleteProgram(pr)
      continue
    }
    gl.shaderSource(vs, p.vertex)
    gl.compileShader(vs)
    gl.shaderSource(fs, p.fragment)
    gl.compileShader(fs)
    gl.attachShader(pr, vs)
    gl.attachShader(pr, fs)
    gl.linkProgram(pr)
    objets.push({ pr, vs, fs })
  }
  const liberer = (): void => {
    for (const o of objets) {
      gl.deleteProgram(o.pr)
      gl.deleteShader(o.vs)
      gl.deleteShader(o.fs)
    }
    objets.length = 0
  }
  return {
    sonde: () => {
      if (gl.isContextLost()) {
        objets.length = 0
        return true
      }
      for (const o of objets) if (gl.getProgramParameter(o.pr, ext.COMPLETION_STATUS_KHR) !== true) return false
      liberer()
      return true
    },
    abandonner: () => {
      if (gl.isContextLost()) objets.length = 0
      else liberer()
    },
  }
}

interface Uniformes {
  uJ: Float32Array
  uC: Float32Array
  uParams: Float32Array
  uNb: Float32Array
  uCoul: Float32Array
  uOpa: Float32Array
  uEncre: Float32Array
  uOpaUni: number
  uDepth: number
  /** Variante des tuiles seulement (`FRAGMENT_CUISSON`). */
  uCuisson?: Float32Array
  uAncre: Float32Array
  uM: Float32Array
}

/** Places d'arrêts du shader : les douze de la peinture, et en régime ancré les
 * bords de période dépliés (un tour complet d'angulaire à douze arrêts en prend
 * quinze). */
const PLACES = 16

/** L'état d'un mesh de dégradé, à côté de lui (le type du mesh reste celui des
 * meshes de trait : les sites qui ne le connaissent pas le traitent en Mesh). */
interface EtatDegrade {
  u: Uniformes
  p: PeintureDegrade
  /** L'inverse du repère, en f64, l'ancre de loupe déjà reportée dans C. */
  ia: number
  ib: number
  ic: number
  id: number
  cx: number
  cy: number
  /** Les composantes des arrêts de couleur dans l'espace d'interpolation. */
  valeurs: Float64Array
  /** Les positions des arrêts de couleur et d'opacité (lues par le dépliage, sans
   * allocation par pose), et les opacités. */
  tc: Float64Array
  ta: Float64Array
  aa: Float64Array
  /** Le premier arrêt (`#rrggbb`) : une encre DIFFÉRENTE est une teinte (sélection). */
  premier: string
  /** Max des longueurs des deux colonnes du repère, en px de dessin. */
  echelle: number
  teinte: boolean
  /** Repère singulier (impossible après la normalisation) : uni À VIE. */
  singulier: boolean
  /** La clef de la mémoire du régime : l'aplat (`StrokeRec`) du mesh. */
  cle: object
  /** Le régime posé : 0 direct, 1 ancré. */
  regime: number
  /** Pendant un geste de transformation NON uniforme (ou en miroir) : uni le temps
   * du geste — la pose ancrée ne sait pas un cisaillement ; le relâché refait le
   * mesh (`poserGeometrieAplat`), une pose ordinaire efface le drapeau. */
  geste: boolean
  /** Ancré mais trop d'arrêts dans la vue pour les seize places : uni, COMPTÉ. */
  deborde: boolean
  /** Ancré mais la position locale du CENTRE de l'écran est trop grande pour le
   * f32 des sommets (mesh non ré-ancré : plafond de loupe, frame d'avant l'entrée
   * en loupe) : uni, COMPTÉ — jamais des couleurs fausses. */
  imprecis: boolean
}

const ETATS = new WeakMap<object, EtatDegrade>()

/**
 * LA MÉMOIRE DU RÉGIME, par APLAT (sa clef : le `StrokeRec`, passé à la
 * construction) et non par mesh : un mesh se REFAIT souvent (recalage de loupe,
 * entrée et sortie), et un mesh neuf qui repartait du direct perdait
 * l'hystérésis (mesuré : retour au direct à 2¹⁹·⁹⁵ au lieu de 2¹⁹) et recomptait
 * ses replis. Le mesh neuf reprend ici le régime et les replis de son
 * prédécesseur. Surtout PAS par peinture : elle est PARTAGÉE (copie, fusion, pas
 * d'historique), et deux aplats à des échelles différentes s'y écraseraient.
 */
const MEMOIRE = new WeakMap<object, { regime: number; deborde: boolean; imprecis: boolean }>()

/** Au-delà de ce |AB| À L'ÉCRAN (px), le régime DIRECT (t en f32 depuis la
 * position locale) ne tient plus 1/16 px : le mesh passe au régime ANCRÉ. Il ne
 * revient au direct que sous la MOITIÉ (hystérésis ×2) : un zoom qui oscille
 * autour du seuil ne réécrit pas les uniformes à chaque pose. */
export const AB_ECRAN_MAX_DIRECT = 2 ** 20
const AB_ECRAN_RETOUR_DIRECT = 2 ** 19

/** Sondes du banc (`__encre.degradeRendu`) — des compteurs d'ÉVÉNEMENTS : meshes
 * construits ; bascules vers le régime ancré ; entrées en DÉBORDEMENT (arrêts de
 * la vue au-delà des seize places) et en IMPRÉCISION (sommets trop loin du centre
 * de l'écran) — les replis UNIS au premier arrêt, NOMMÉS. Une bascule se compte
 * UNE fois PAR APLAT (la mémoire par aplat la reprend quand le mesh se refait) ;
 * un banc qui provoque un recalage de loupe entre deux lectures peut voir plus
 * d'un compte : il asserte « au moins un », ou l'état courant (`degradeEtat`). */
export const sondeDegrade = { construits: 0, ancrages: 0, debordements: 0, imprecis: 0 }

/** CONTRE-PREUVE de `banc:degrade-rendu` : l'ancrage COUPÉ — le régime direct
 * reste posé à tout zoom, l'arrêt dur dérive de milliers de px. Faux en production. */
export const sabotagesMaillage = { ancrageCoupe: false }

const formeCode = { lineaire: 0, radial: 1, angulaire: 2 } as const
const etendueCode = { prolonger: 0, repeter: 1, miroir: 2 } as const

const canal = (hex: string, k: number): number => Number.parseInt(hex.slice(1 + 2 * k, 3 + 2 * k), 16) / 255

/**
 * LE MESH D'UN APLAT DÉGRADÉ : ses triangles (`positions`, `indices`, en px de
 * dessin relatifs à son origine, ou à son ancre de loupe), sa peinture, sa
 * profondeur. Il naît au régime DIRECT ; `poserVueDegrade` le bascule.
 */
export function construireMaillageDegrade(
  positions: Float32Array,
  indices: Uint32Array,
  p: PeintureDegrade,
  depth: number,
  /** La clef de la mémoire du régime : l'APLAT, pas sa peinture (partagée). */
  cle: object,
  /** Décalage d'ANCRE de loupe (px de dessin) : les sommets sont relatifs à
   * origine + (dx, dy) — le repère que `geometrieAplatAncree` leur a donné. */
  dx = 0,
  dy = 0,
): MeshSimple {
  return construire(positions, indices, p, depth, cle, dx, dy, false, true)
}

function construire(
  positions: Float32Array,
  indices: Uint32Array,
  p: PeintureDegrade,
  depth: number,
  cle: object,
  dx: number,
  dy: number,
  cuisson: boolean,
  /** Compté dans `sondeDegrade.construits` — faux pour le préchauffage, qu'aucun
   * banc ne doit voir comme un mesh d'aplat. */
  compter: boolean,
): MeshSimple {
  let prog: GlProgram
  const [ecran, cuire] = programmes()
  prog = cuisson ? cuire : ecran
  const groupe = new UniformGroup({
    uJ: { value: new Float32Array(4), type: 'mat2x2<f32>' },
    uC: { value: new Float32Array(2), type: 'vec2<f32>' },
    uParams: { value: new Float32Array(4), type: 'vec4<f32>' },
    uNb: { value: new Float32Array(2), type: 'vec2<f32>' },
    uCoul: { value: new Float32Array(4 * PLACES), type: 'vec4<f32>', size: PLACES },
    uOpa: { value: new Float32Array(4 * PLACES), type: 'vec4<f32>', size: PLACES },
    uEncre: { value: new Float32Array(3), type: 'vec3<f32>' },
    // Uni TRANSLUCIDE (garde G1b-1) : l'opacité au premier arrêt de couleur, par
    // `evaluer` (f64) — un translucide sélectionné ou replié laisse voir l'encre
    // dessous, comme un trait translucide sélectionné garde son alpha.
    uOpaUni: { value: evaluer(p, p.couleurs[0]!.t)[3], type: 'f32' },
    uDepth: { value: depth, type: 'f32' },
    uAncre: { value: new Float32Array(4), type: 'vec4<f32>' },
    uM: { value: new Float32Array(2), type: 'vec2<f32>' },
    ...(cuisson ? { uCuisson: { value: new Float32Array([1, 0]), type: 'vec2<f32>' } } : {}),
  })
  const shader = new Shader({ glProgram: prog, resources: { degrade: groupe } })
  // Le type des meshes de trait (comme `meshFromGeo` : la `GeometrieMaison` n'a pas
  // d'UV, aucun lecteur n'en lit sous un shader maison).
  const mesh = new Mesh({ geometry: new GeometrieMaison(positions, indices), shader, texture: Texture.WHITE }) as unknown as MeshSimple
  const u = groupe.uniforms as unknown as Uniformes
  ETATS.set(mesh, initialiser(u, p, cle, dx, dy))
  mesh.state.depthTest = true
  mesh.state.depthMask = true
  mesh.autoUpdate = false
  if (compter) sondeDegrade.construits++
  return mesh
}

/** L'ÉTAT d'une peinture dans les uniformes `u` — la construction d'un mesh, ou la
 * RECHARGE du mesh du poste des tuiles (`PosteDegrade`). Régime direct, ou celui
 * que la mémoire de `cle` a retenu. */
function initialiser(u: Uniformes, p: PeintureDegrade, cle: object, dx: number, dy: number): EtatDegrade {
  const inv = inverserRepere(p.repere)
  const valeurs = new Float64Array(3 * p.couleurs.length)
  p.couleurs.forEach((c, i) => {
    const r = canal(c.hex, 0)
    const g = canal(c.hex, 1)
    const b = canal(c.hex, 2)
    const v = p.espace === 'oklab' ? srgbVersOklab(r, g, b) : [r, g, b]
    valeurs.set([v[0]!, v[1]!, v[2]!], 3 * i)
  })
  const premier = p.couleurs[0]!.hex
  u.uEncre.set([canal(premier, 0), canal(premier, 1), canal(premier, 2)])
  u.uOpaUni = evaluer(p, p.couleurs[0]!.t)[3]
  const [a, b, c, d] = p.repere
  const e: EtatDegrade = {
    u,
    p,
    // Repère singulier : impossible après la normalisation (seule porte) — et s'il
    // arrivait, le mesh se rend uni plutôt que de diviser par zéro (jamais de NaN).
    ia: inv?.[0] ?? 0,
    ib: inv?.[1] ?? 0,
    ic: inv?.[2] ?? 0,
    id: inv?.[3] ?? 0,
    // C + J·(dx, dy) en f64 : les sommets restent petits près de l'écran, et
    // l'annulation se fait ici plutôt qu'en f32 dans le shader.
    cx: inv === null ? 0 : inv[4] + inv[0] * dx + inv[2] * dy,
    cy: inv === null ? 0 : inv[5] + inv[1] * dx + inv[3] * dy,
    valeurs,
    tc: Float64Array.from(p.couleurs, (x) => x.t),
    ta: Float64Array.from(p.opacites, (x) => x.t),
    aa: Float64Array.from(p.opacites, (x) => x.a),
    premier,
    echelle: Math.max(Math.hypot(a, b), Math.hypot(c, d)),
    teinte: false,
    singulier: inv === null,
    cle,
    regime: -1,
    geste: false,
    deborde: false,
    imprecis: false,
  }
  u.uJ.set([e.ia, e.ib, e.ic, e.id])
  u.uParams[0] = formeCode[p.forme]
  u.uParams[2] = p.espace === 'oklab' ? 1 : 0
  ecrireDirect(e)
  // Les uniformes sont ceux du direct jusqu'à la première pose ; la DÉCISION, elle,
  // reprend le régime du prédécesseur (hystérésis) et ses replis (comptés une fois).
  const memo = MEMOIRE.get(cle)
  if (memo !== undefined) {
    e.regime = memo.regime
    e.deborde = memo.deborde
    e.imprecis = memo.imprecis
    majUni(e)
  }
  return e
}

/**
 * RECHARGE un mesh de dégradé EXISTANT — sa géométrie (les tampons remplacés, aucun
 * objet GPU neuf) et sa peinture (uniformes ré-initialisés, régime de la mémoire de
 * `cle`) : le poste des tuiles (G2a) et l'APERÇU du geste (G3a), qui changent à
 * chaque frame de séance sans allouer de shader ni de géométrie.
 */
export function rechargerMaillageDegrade(m: MeshSimple, positions: Float32Array, indices: Uint32Array, p: PeintureDegrade, cle: object): void {
  const e = ETATS.get(m)
  if (e === undefined) return
  const g = m.geometry as unknown as GeometrieMaison
  g.getBuffer('aPosition').data = positions
  g.indexBuffer.data = indices
  ETATS.set(m, initialiser(e.u, p, cle, 0, 0))
}

/**
 * REPEINT un mesh de dégradé EXISTANT sans toucher à sa géométrie — les uniformes
 * seuls (G3b) : l'aperçu d'une zone FIXE (sélection, aplat) dont seuls A et B
 * bougent, triangulée une fois à l'ouverture de la séance (spec § 5.7).
 */
export function repeindreMaillageDegrade(m: MeshSimple, p: PeintureDegrade, cle: object): void {
  const e = ETATS.get(m)
  if (e === undefined) return
  ETATS.set(m, initialiser(e.u, p, cle, 0, 0))
}

/** LE RÉGIME DIRECT : arrêts ABSOLUS, étendue au shader, t depuis la position locale. */
function ecrireDirect(e: EtatDegrade): void {
  const u = e.u
  u.uC[0] = e.cx
  u.uC[1] = e.cy
  u.uParams[1] = etendueCode[e.p.etendue]
  const nc = e.tc.length
  const na = e.ta.length
  u.uNb[0] = nc
  u.uNb[1] = na
  for (let i = 0; i < nc; i++) {
    u.uCoul[4 * i] = e.valeurs[3 * i]!
    u.uCoul[4 * i + 1] = e.valeurs[3 * i + 1]!
    u.uCoul[4 * i + 2] = e.valeurs[3 * i + 2]!
    u.uCoul[4 * i + 3] = e.tc[i]!
  }
  for (let i = 0; i < na; i++) {
    u.uOpa[4 * i] = e.aa[i]!
    u.uOpa[4 * i + 1] = e.ta[i]!
  }
  u.uAncre[3] = 0
  e.regime = 0
  e.deborde = false
  e.imprecis = false
  majUni(e)
}

/* ───────────────────────── le régime ANCRÉ (spec § 3.4) ───────────────────────── */

// Tampons et résultats de dépliage, partagés : le dépliage est synchrone et sans
// réentrance. AUCUNE allocation par pose (il tourne à chaque `layoutStroke` d'un
// dégradé ancré monté).
const DEPLI_MAX = 64
const depliT = new Float64Array(DEPLI_MAX)
const depliI = new Int32Array(DEPLI_MAX)
/** Premier indice et compte du dernier dépliage réussi (`deplier`). */
let depliLo = 0
let depliN = 0
const coinsU = new Float64Array(4)
const coinsV = new Float64Array(4)

function pousser(m: number, t: number, i: number): number {
  if (m > 0 && depliT[m - 1] === t && depliI[m - 1] === i) return m
  if (m >= DEPLI_MAX) return -1
  depliT[m] = t
  depliI[m] = i
  return m + 1
}

/**
 * DÉPLIE une piste triée (`ts`) sous son étendue sur l'intervalle ABSOLU [a, b] :
 * les arrêts de chaque période visible, leurs bords (maintien du premier et du
 * dernier arrêt, et le SAUT au bord d'une période répétée — deux arrêts au même
 * t), puis rogne à un arrêt de part et d'autre de [a, b]. Résultat dans
 * `depliT`/`depliI` (t absolus, indices d'arrêt), `depliLo`/`depliN` ; faux si
 * l'intervalle couvre trop de périodes ou que les arrêts débordent `PLACES`.
 * `mode` : 0 prolonger (aucun dépliage), 1 période 1 (répéter, angulaire),
 * 2 miroir (période 2).
 */
function deplier(ts: Float64Array, mode: number, a: number, b: number): boolean {
  const n = ts.length
  if (mode === 0) {
    for (let i = 0; i < n; i++) {
      depliT[i] = ts[i]!
      depliI[i] = i
    }
    depliLo = 0
    depliN = n
    return true
  }
  if (!(b - a <= 4)) return false
  let m = 0
  if (mode === 1) {
    for (let k = Math.floor(a); k <= Math.floor(b); k++) {
      m = pousser(m, k, 0)
      for (let i = 0; i < n && m >= 0; i++) m = pousser(m, k + ts[i]!, i)
      if (m >= 0) m = pousser(m, k + 1, n - 1)
      if (m < 0) return false
    }
  } else {
    for (let k = Math.floor(a / 2); k <= Math.floor(b / 2); k++) {
      const base = 2 * k
      m = pousser(m, base, 0)
      for (let i = 0; i < n && m >= 0; i++) m = pousser(m, base + ts[i]!, i)
      if (m >= 0) m = pousser(m, base + 1, n - 1)
      for (let i = n - 1; i >= 0 && m >= 0; i--) m = pousser(m, base + 2 - ts[i]!, i)
      if (m >= 0) m = pousser(m, base + 2, 0)
      if (m < 0) return false
    }
  }
  let lo = 0
  while (lo + 1 < m && depliT[lo + 1]! <= a) lo++
  let hi = m - 1
  while (hi - 1 >= 0 && depliT[hi - 1]! >= b) hi--
  depliLo = lo
  depliN = hi - lo + 1
  return depliN <= PLACES
}

/** Issues de la pose ancrée. */
const ANCRE_OK = 0
const ANCRE_DEBORDE = 1
const ANCRE_IMPRECIS = 2

/**
 * LA POSE ANCRÉE : la vue (les quatre coins de l'écran, plus une marge) ramenée
 * dans l'espace du dégradé en f64, p0 au centre de l'écran, l'intervalle de t
 * VISIBLE, et les arrêts dépliés RELATIFS à t0 — petits là où ils comptent, donc
 * précis en f32 (spec § 3.4, points 1-3).
 */
function ecrireAncre(e: EtatDegrade, px: number, py: number, sc: number, ang: number, W: number, H: number): number {
  const { u, p } = e
  // ÉCRAN → LOCAL : l'inverse EXACT de la pose du mesh (position, échelle,
  // rotation — `placerMeshTrait`), écrit en ligne : le point que le CPU ancre est
  // celui que le shader rend.
  const cs = Math.cos(ang)
  const sn = Math.sin(ang)
  const mx = ((W / 2 - px) * cs + (H / 2 - py) * sn) / sc
  const my = (-(W / 2 - px) * sn + (H / 2 - py) * cs) / sc
  // LA PRÉCISION DES SOMMETS (garde G1a-2) : `vLocal` est un f32 ; si la position
  // locale du centre de l'écran est si grande que son ulp dépasse 1/16 px à
  // l'écran (mesh NON ré-ancré : plafond de loupe, frame d'avant l'entrée en
  // loupe), l'accroissement q n'a plus de chiffres — uni, nommé, jamais faux.
  if (Math.max(Math.abs(mx), Math.abs(my)) * 2 ** -24 * sc > 1 / 16) return ANCRE_IMPRECIS
  const u0 = e.ia * mx + e.ic * my + e.cx
  const v0 = e.ib * mx + e.id * my + e.cy
  const MARGE = 4
  for (let k = 0; k < 4; k++) {
    // Les coins (−M, −M), (W + M, −M), (W + M, H + M), (−M, H + M).
    const sx = (k === 1 || k === 2 ? W + MARGE : -MARGE) - px
    const sy = (k >= 2 ? H + MARGE : -MARGE) - py
    const lx = (sx * cs + sy * sn) / sc
    const ly = (-sx * sn + sy * cs) / sc
    coinsU[k] = e.ia * lx + e.ic * ly + e.cx
    coinsV[k] = e.ib * lx + e.id * ly + e.cy
  }
  let t0: number
  let a: number
  let b: number
  let r0 = 0
  let nx = 1
  let ny = 0
  if (p.forme === 'lineaire') {
    t0 = u0
    a = Math.min(coinsU[0]!, coinsU[1]!, coinsU[2]!, coinsU[3]!)
    b = Math.max(coinsU[0]!, coinsU[1]!, coinsU[2]!, coinsU[3]!)
  } else {
    r0 = Math.hypot(u0, v0)
    if (r0 > 0) {
      nx = u0 / r0
      ny = v0 / r0
    }
    const dedans = origineDansCoins()
    if (p.forme === 'radial') {
      t0 = r0
      b = 0
      for (let k = 0; k < 4; k++) b = Math.max(b, Math.hypot(coinsU[k]!, coinsV[k]!))
      a = dedans ? 0 : Math.min(distSegment(0, 1), distSegment(1, 2), distSegment(2, 3), distSegment(3, 0))
    } else {
      const th = r0 > 0 ? Math.atan2(v0, u0) / (2 * Math.PI) : 0
      t0 = th < 0 ? th + 1 : th
      if (dedans) {
        a = t0 - 0.5
        b = t0 + 0.5
      } else {
        a = Infinity
        b = -Infinity
        for (let k = 0; k < 4; k++) {
          const d = Math.atan2(nx * coinsV[k]! - ny * coinsU[k]!, nx * coinsU[k]! + ny * coinsV[k]!) / (2 * Math.PI)
          if (t0 + d < a) a = t0 + d
          if (t0 + d > b) b = t0 + d
        }
      }
    }
  }
  // L'angulaire est PÉRIODIQUE par nature (t = θ / 2π dans [0, 1)) : son étendue
  // ne change rien sur [0, 1), sa couture se déplie comme une répétition.
  const mode = p.forme === 'angulaire' ? 1 : etendueCode[p.etendue]
  if (!deplier(e.tc, mode, a, b)) return ANCRE_DEBORDE
  const nc = depliN
  for (let j = 0; j < nc; j++) {
    const i = depliI[depliLo + j]!
    u.uCoul[4 * j] = e.valeurs[3 * i]!
    u.uCoul[4 * j + 1] = e.valeurs[3 * i + 1]!
    u.uCoul[4 * j + 2] = e.valeurs[3 * i + 2]!
    u.uCoul[4 * j + 3] = depliT[depliLo + j]! - t0
  }
  if (!deplier(e.ta, mode, a, b)) return ANCRE_DEBORDE
  for (let j = 0; j < depliN; j++) {
    u.uOpa[4 * j] = e.aa[depliI[depliLo + j]!]!
    u.uOpa[4 * j + 1] = depliT[depliLo + j]! - t0
  }
  u.uNb[0] = nc
  u.uNb[1] = depliN
  u.uParams[1] = 0
  u.uAncre[0] = r0
  u.uAncre[1] = nx
  u.uAncre[2] = ny
  u.uAncre[3] = 1
  u.uM[0] = mx
  u.uM[1] = my
  return ANCRE_OK
}

/** L'origine du dégradé est-elle dans le parallélogramme des coins (convexe) ? */
function origineDansCoins(): boolean {
  let signe = 0
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4
    const c = coinsU[k]! * coinsV[j]! - coinsV[k]! * coinsU[j]!
    if (c === 0) continue
    const s = c > 0 ? 1 : -1
    if (signe === 0) signe = s
    else if (s !== signe) return false
  }
  return true
}

/** Distance de l'origine au côté (k, j) des coins. */
function distSegment(k: number, j: number): number {
  const ax = coinsU[k]!
  const ay = coinsV[k]!
  const dx = coinsU[j]! - ax
  const dy = coinsV[j]! - ay
  const l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0
  return Math.hypot(ax + t * dx, ay + t * dy)
}

/** Ce mesh est-il celui d'un dégradé ? (Les écrivains de couleur et de profondeur
 * des meshes de trait le demandent avant de toucher à un shader qu'ils ne
 * connaissent pas.) */
export function estMaillageDegrade(m: object): boolean {
  return ETATS.has(m)
}

function majUni(e: EtatDegrade): void {
  e.u.uParams[3] = e.teinte || e.deborde || e.imprecis || e.singulier || e.geste ? 1 : 0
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
 * LE RÉGIME, à chaque pose du mesh (`layoutStroke`, caméra qui bouge — jamais
 * sur `pointermove`) : sa position, son échelle (px écran par px de dessin), sa
 * rotation, et la taille de la vue. |AB| à l'écran ≤ `AB_ECRAN_MAX_DIRECT` :
 * DIRECT (rien à écrire s'il l'était déjà) ; au-delà : ANCRÉ, recalculé à chaque
 * pose (quelques dizaines d'opérations f64, aucune allocation de tampon GPU).
 * Ancré mais débordant les seize places, ou trop loin du repère des sommets
 * (`imprecis`) : UNI au premier arrêt, compté une fois par bascule.
 */
export function poserVueDegrade(m: object, px: number, py: number, sc: number, ang: number, W: number, H: number): void {
  const e = ETATS.get(m)
  if (e === undefined || e.singulier) return
  if (e.geste) {
    e.geste = false
    majUni(e)
  }
  const ab = e.echelle * sc
  // HYSTÉRÉSIS ×2 : ancré au-delà de 2²⁰, direct de nouveau sous 2¹⁹ seulement.
  const direct = sabotagesMaillage.ancrageCoupe || (e.regime === 1 ? ab < AB_ECRAN_RETOUR_DIRECT : ab <= AB_ECRAN_MAX_DIRECT)
  if (direct) {
    if (e.regime !== 0 || e.u.uAncre[3] !== 0) ecrireDirect(e)
    memoriser(e)
    return
  }
  if (e.regime !== 1) sondeDegrade.ancrages++
  e.regime = 1
  const r = ecrireAncre(e, px, py, sc, ang, W, H)
  const deborde = r === ANCRE_DEBORDE
  const imprecis = r === ANCRE_IMPRECIS
  if (deborde && !e.deborde) sondeDegrade.debordements++
  if (imprecis && !e.imprecis) sondeDegrade.imprecis++
  e.deborde = deborde
  e.imprecis = imprecis
  majUni(e)
  memoriser(e)
}

function memoriser(e: EtatDegrade): void {
  const m = MEMOIRE.get(e.cle)
  if (m === undefined) MEMOIRE.set(e.cle, { regime: e.regime, deborde: e.deborde, imprecis: e.imprecis })
  else {
    m.regime = e.regime
    m.deborde = e.deborde
    m.imprecis = e.imprecis
  }
}

/**
 * UNI LE TEMPS D'UN GESTE de transformation que la pose ancrée ne sait pas suivre
 * (échelle non uniforme, cisaillement, miroir — `layoutStrokeXform`) : jamais la
 * pose d'avant sur un mesh qui a changé d'échelle. La prochaine `poserVueDegrade`
 * (pose ordinaire, ou relâché qui refait le mesh) l'efface.
 */
export function degradeUniPendantGeste(m: object): void {
  const e = ETATS.get(m)
  if (e === undefined || e.geste) return
  e.geste = true
  majUni(e)
}

/** Le mesh se rend-il uni en ce moment ? (Sonde du banc.) */
export function uniDegrade(m: object): boolean {
  const e = ETATS.get(m)
  return e === undefined || e.u.uParams[3] === 1
}

/** Le régime posé : `direct`, `ancre`, ou `null` (pas un mesh de dégradé). */
export function regimeDegrade(m: object): 'direct' | 'ancre' | null {
  const e = ETATS.get(m)
  return e === undefined ? null : e.regime === 1 ? 'ancre' : 'direct'
}

/* ═══════════════════ LE DÉGRADÉ DANS UNE TUILE (G2a, spec § 3.6) ═══════════════════ */

/** L'état de stencil d'une écriture hors écran — le contrat de `StencilImage`
 * (`images/rendu.ts`), posé par l'appelant qui sait lier la cible et ses régimes. */
export interface StencilDegrade {
  readonly marquage: boolean
  poser(cible: RenderTexture | RenderTarget, passe: 0 | 1): void
  lever(): void
}

/**
 * LE POSTE DES ÉCRITURES HORS ÉCRAN : UN mesh de dégradé (programme de la
 * CUISSON), né à la première écriture et RECHARGÉ à chacune — géométrie (les
 * anneaux de l'aplat et sa triangulation en cache, jamais copiés) et uniformes —,
 * comme la maille unique des images (`MailleImage`) : aucune ressource GPU par
 * valeur du document (leçon n°170). La racine est celle de l'appelant (PERSISTANTE,
 * n°171), vide entre deux passes.
 */
export class PosteDegrade {
  private mesh: MeshSimple | null = null
  constructor(
    readonly renderer: Renderer,
    readonly racine: Container,
  ) {}

  /** Le mesh chargé de `p` sur ces triangles. La clef de mémoire du régime est
   * NEUVE à chaque écriture : une tuile n'hérite d'aucune hystérésis (ni d'un autre
   * aplat, ni de l'écran) — le seuil seul décide. */
  charger(positions: Float32Array, indices: Uint32Array, p: PeintureDegrade): MeshSimple {
    if (this.mesh === null) {
      this.mesh = construire(positions, indices, p, 0, {}, 0, 0, true, false)
      return this.mesh
    }
    rechargerMaillageDegrade(this.mesh, positions, indices, p, {})
    return this.mesh
  }
}

/**
 * ÉCRIT un dégradé dans `cible` (une tuile de `cote` px de côté) : ses triangles
 * (`positions` en px de dessin relatifs à l'origine, `indices`), posés en
 * (`px`, `py`) à l'échelle `sc` (px de cible par px de dessin) — le régime (direct,
 * ou ancré au-delà de 2²⁰ px de cible) décidé sur cette vue. `profondeur` : le z de
 * clip de son RANG (testé et écrit ; `null` : ni test ni écriture). `opacite` : celle
 * du calque, sur le prémultiplié, en mélange NORMAL sur le contenu de la cible (spec
 * § 3.6 : jamais le pré-mélange vers le papier des rubans). `stencil` : l'état de son
 * lot (écrêtage, Alpha Lock — A44) ; un TRANSLUCIDE dans un régime qui écrit le
 * stencil le marque d'abord là où son alpha atteint ½ (passe de marquage, opacité
 * nulle : la cible rendue au bit), comme l'image. Rend vrai : une passe a eu lieu.
 */
export function dessinerDegrade(
  poste: PosteDegrade,
  positions: Float32Array,
  indices: Uint32Array,
  p: PeintureDegrade,
  cible: RenderTexture | RenderTarget,
  px: number,
  py: number,
  sc: number,
  cote: number,
  profondeur: number | null,
  opacite: number,
  stencil: StencilDegrade | null,
): boolean {
  if (indices.length === 0) return false
  const m = poste.charger(positions, indices, p)
  const e = ETATS.get(m)!
  m.position.set(px, py)
  m.scale.set(sc, sc)
  m.rotation = 0
  poserVueDegrade(m, px, py, sc, 0, cote, cote)
  e.u.uDepth = profondeur ?? 0
  m.state.depthTest = profondeur !== null
  const cu = e.u.uCuisson!
  poste.racine.addChild(m)
  try {
    if (stencil !== null && stencil.marquage) {
      m.state.depthMask = false
      cu[0] = 0
      cu[1] = 0.5
      stencil.poser(cible, 0)
      poste.renderer.render({ container: poste.racine, target: cible, clear: false })
    }
    m.state.depthMask = profondeur !== null
    cu[0] = opacite
    cu[1] = 0
    stencil?.poser(cible, 1)
    poste.renderer.render({ container: poste.racine, target: cible, clear: false })
  } finally {
    stencil?.lever()
    // La racine VIDE entre deux passes (leçon n°171), la cuisson rendue au neutre.
    poste.racine.removeChild(m)
    cu[0] = 1
    cu[1] = 0
  }
  return true
}

/** La peinture du préchauffage : deux arrêts, une opacité < 1 (le chemin complet). */
const PEINTURE_CHAUDE: PeintureDegrade = {
  genre: 'degrade', forme: 'lineaire', repere: [4, 0, 0, 4, 0, 0], etendue: 'prolonger', espace: 'srgb', role: 'peindre',
  couleurs: [{ t: 0, hex: '#000000' }, { t: 1, hex: '#ffffff' }], opacites: [{ t: 0, a: 0.5 }],
} as unknown as PeintureDegrade

/**
 * LE PRÉCHAUFFAGE DES DEUX PROGRAMMES DU DÉGRADÉ (garde G2a) — mesuré : la PREMIÈRE
 * écriture d'un dégradé dans une tuile coûtait 94 à 214 ms (première liaison du
 * programme de cuisson par Pixi : compilation, liaison, synchronisation des
 * uniformes), une frame longue au premier dézoom, la RÈGLE N°1. Un triangle du
 * programme de l'ÉCRAN puis un du programme de la CUISSON (par le poste, qui
 * garde son mesh) dans `cible` (minuscule, gardée par l'appelant : Pixi garde à
 * vie le framebuffer de toute cible qu'on lui passe, leçon n°170 — une par
 * contexte). Le mesh de l'écran est détruit ; le programme, partagé, reste lié.
 */
export function prechaufferDegrade(poste: PosteDegrade, cible: RenderTexture | RenderTarget): void {
  const pos = new Float32Array([0, 0, 4, 0, 0, 4])
  const idx = new Uint32Array([0, 1, 2])
  const m = construire(pos, idx, PEINTURE_CHAUDE, 0.5, {}, 0, 0, false, false)
  m.state.depthTest = false
  m.state.depthMask = false
  poste.racine.addChild(m)
  try {
    poste.renderer.render({ container: poste.racine, target: cible, clear: false })
  } finally {
    poste.racine.removeChild(m)
    const g = m.geometry
    m.destroy()
    g.destroy()
  }
  dessinerDegrade(poste, pos, idx, PEINTURE_CHAUDE, cible, 0, 0, 1, 4, null, 1, null)
}
