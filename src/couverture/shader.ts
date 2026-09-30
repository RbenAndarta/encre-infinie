import { LARGEUR_DONNEES, LOG2_LARGEUR_DONNEES } from './modele'

/**
 * LE SHADER DE COUVERTURE (voie D, `docs/moteur-brosses/spec.md` § 3.2 et § 6) —
 * la transcription GLSL de `couverture()` de `modele.ts`. UN seul shader pour
 * le trait vif, le trait posé, les tuiles v2 et l'export PNG (leçon n°66 : deux
 * constructeurs divergent) ; l'oracle f64 (`oracle.ts`) prouve la fidélité.
 *
 * Une INSTANCE = une cellule (quad unité étiré à sa taille) : ses attributs
 * disent où elle est, à quel trait elle appartient et où lire sa liste. Le
 * style du trait est lu UNE fois par sommet dans la texture de données et
 * passé en `flat` ; le fragment parcourt la liste et calcule M.
 *
 * Choix imposés par le § 6, et pourquoi :
 *  • `highp` PARTOUT dans le fragment (c) : en `mediump`, les GPU Apple passent
 *    en f16 et le bord doux fait des bandes — la coordonnée locale, les
 *    distances, u : rien n'y tient en 11 bits de mantisse.
 *  • `texelFetch` seul (f) : aucune interpolation, et la texture doit être
 *    complète (`nearest`, sans mipmaps) sinon on lit du noir sans erreur.
 *  • M évalué au CENTRE du pixel, sans ramener le point dans la cellule (d) :
 *    `vLocal` est interpolé sans `centroid`, donc pris au centre du pixel, et la
 *    liste est complète grâce à la marge (`construireCellules`).
 *  • PAS de `discard` (c) : M = 0 écrit (0, 0, 0, 0), neutre en « over »
 *    prémultiplié — `discard` est réservé au tramage de naissance, et il casse
 *    les optimisations de rejet caché des GPU à tuiles.
 *  • Soustraction dans le repère LOCAL avant toute distance (g) : w = x − P₀ est
 *    la première opération ; les données sont écrites relatives au repère du
 *    lot, petites.
 *
 * Mélange attendu : ONE, ONE_MINUS_SRC_ALPHA (« over » prémultiplié), dans
 * l'ordre des instances. Les cellules d'un même trait étant disjointes, aucun
 * pixel ne reçoit deux fragments du même trait.
 *
 * Aucun accent grave dans le GLSL ci-dessous : il vit dans un template literal
 * (leçon n°86).
 */

/** Noms d'attributs, dans l'ordre des emplacements que le banc lie. */
export const ATTRIBUTS_COUVERTURE = ['aCoin', 'aCellule', 'aListe'] as const

const ADRESSE = /* glsl */ `
  // Texel n de la texture de données : largeur puissance de 2, donc masque et décalage.
  ivec2 adresse(int n) {
    return ivec2(n & ${LARGEUR_DONNEES - 1}, n >> ${LOG2_LARGEUR_DONNEES});
  }
`

export const COUVERTURE_VERTEX = /* glsl */ `#version 300 es
  precision highp float;
  precision highp int;
  precision highp sampler2D;

  // Quad unité en bande de triangles : (0,0) (1,0) (0,1) (1,1).
  in vec2 aCoin;
  // Par instance : (x0, y0, taille) en unités locales, indice du trait dans le lot.
  in vec4 aCellule;
  // Par instance : première entrée de la liste (région des listes), K.
  in vec2 aListe;

  uniform sampler2D uDonnees;
  // Local vers clip : clip = local * xy + zw (le banc ; au moteur, les matrices de Pixi).
  uniform vec4 uLocalVersClip;

  out highp vec2 vLocal;
  flat out ivec2 vListe;
  // (r, g, b, plafond)
  flat out vec4 vCouleur;
  // (durete, accumulation, ecartPassage)
  flat out vec3 vRendu;
${ADRESSE}
  void main() {
    vec2 p = aCellule.xy + aCoin * aCellule.z;
    vLocal = p;
    gl_Position = vec4(p * uLocalVersClip.xy + uLocalVersClip.zw, 0.0, 1.0);
    int s = 2 * int(aCellule.w);
    vCouleur = texelFetch(uDonnees, adresse(s), 0);
    vRendu = texelFetch(uDonnees, adresse(s + 1), 0).xyz;
    vListe = ivec2(aListe);
  }
`

/**
 * Le marqueur `// <opacite>` borne l'expression d'opacité : le banc la fausse
 * d'un facteur pour prouver que l'oracle voit un shader faux (contre-preuve).
 * Il ne change rien au programme.
 */
export const MARQUEUR_OPACITE = 'mix(oA, oB, t) /* <opacite> */'

export const COUVERTURE_FRAGMENT = /* glsl */ `#version 300 es
  precision highp float;
  precision highp int;
  precision highp sampler2D;

  uniform sampler2D uDonnees;
  // Taille d'un pixel ECRAN en unites locales : largeur minimale de la rampe du bord.
  uniform float uPixel;
  // Premiers texels des regions elements et listes (cf. modele.ts, empaqueter).
  uniform int uBaseElements;
  uniform int uBaseListes;

  in highp vec2 vLocal;
  flat in ivec2 vListe;
  flat in vec4 vCouleur;
  flat in vec3 vRendu;

  out vec4 sortie;
${ADRESSE}
  void main() {
    float amax = 0.0;
    float produit = 1.0;
    float m = 0.0;
    float uPrec = -3.0e38;
    float rPrec = 0.0;
    vec4 quatre = vec4(0.0);
    int k = vListe.y;
    int liste = uBaseListes * 4 + vListe.x;
    for (int i = 0; i < k; i++) {
      // Quatre indices par texel ; chaque liste commence sur un multiple de 4.
      if ((i & 3) == 0) quatre = texelFetch(uDonnees, adresse((liste + i) >> 2), 0);
      int e = uBaseElements + 2 * int(quatre[i & 3]);
      vec4 A = texelFetch(uDonnees, adresse(e), 0);
      vec4 B = texelFetch(uDonnees, adresse(e + 1), 0);
      // Repere LOCAL d'abord : w = x - P0 (angle mort g).
      vec2 w = vLocal - A.xy;
      vec2 D = A.zw;
      float r0 = B.x;
      float dr = B.y;
      // Distance normalisee rho = min_t |x - P(t)| / r(t) : t* LINEAIRE, borne
      // quand le denominateur est positif, sinon le bout de plus grand rayon.
      float wd = dot(w, D);
      float den = r0 * dot(D, D) + dr * wd;
      float t = den > 0.0 ? clamp((r0 * wd + dr * dot(w, w)) / den, 0.0, 1.0) : (dr > 0.0 ? 1.0 : 0.0);
      float r = r0 + t * dr;
      float d = length(w - t * D);
      if (!(d < r)) continue;
      // o0 * 4096 + o1, entiers sur la grille 1/4095.
      int op = int(B.z);
      float oA = float(op >> 12) * (1.0 / 4095.0);
      float oB = float(op & 4095) * (1.0 / 4095.0);
      float a = ${MARQUEUR_OPACITE} * (1.0 - smoothstep(min(vRendu.x, 1.0 - uPixel / r), 1.0, d / r));
      // Passages : un saut d'abscisse de plus de ecartPassage rayons ouvre un passage.
      float u = B.w + t * length(D);
      if (u - uPrec > vRendu.z * max(r, rPrec)) {
        produit *= 1.0 - m;
        m = a;
      } else {
        m = max(m, a);
      }
      uPrec = u;
      rPrec = r;
      amax = max(amax, a);
    }
    produit *= 1.0 - m;
    float M = min(mix(amax, 1.0 - produit, vRendu.y), vCouleur.a);
    sortie = vec4(vCouleur.rgb * M, M);
  }
`
