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
 * D1 — LA TRANSCRIPTION DE M EST UNE FONCTION GLSL, ET IL N'Y EN A QU'UNE
 * (`FONCTION_M`). Deux enveloppes la portent : celle de la page du spike
 * (WebGL2 brut, `uLocalVersClip`, `uPixel` en uniforme — ci-dessous) et celle
 * du moteur (matrices de Pixi, profondeur, teinte — `maillage.ts`). La boucle
 * des passages ne peut donc pas diverger entre le banc qui la prouve contre
 * l'oracle et l'écran (leçon n°66).
 *
 * Aucun accent grave dans le GLSL ci-dessous : il vit dans un template literal
 * (leçon n°86).
 */

/** Noms d'attributs, dans l'ordre des emplacements que le banc lie. */
export const ATTRIBUTS_COUVERTURE = ['aCoin', 'aCellule', 'aListe'] as const

/** `adresse()` seule — l'enveloppe du moteur en a besoin dans son vertex (le style). */
export const ADRESSE = /* glsl */ `
  // Texel n de la texture de données : largeur puissance de 2, donc masque et décalage.
  ivec2 adresse(int n) {
    return ivec2(n & ${LARGEUR_DONNEES - 1}, n >> ${LOG2_LARGEUR_DONNEES});
  }
`

/**
 * Le marqueur `// <opacite>` borne l'expression d'opacité : le banc la fausse
 * d'un facteur pour prouver que l'oracle voit un shader faux (contre-preuve).
 * Il ne change rien au programme.
 */
export const MARQUEUR_OPACITE = 'mix(oA, oB, t) /* <opacite> */'

/**
 * M(x) d'UN trait — la transcription de `couverture()` (modele.ts), règle des
 * passages CONTINUE de D1 comprise (le creux au joint, borné par la
 * contribution précédente). L'enveloppe déclare `uDonnees`, `uBaseElements`,
 * `uBaseListes` et fournit `adresse()` (`ADRESSE`).
 */
export const FONCTION_M = /* glsl */ `
  // x : point LOCAL ; liste : (premiere entree, K) ; px : taille d un pixel de la
  // cible en unites locales (largeur minimale de la rampe du bord).
  // corde : tolerance de la decimation (unites locales) — le joint est rapproche de deux cordes.
  float couvertureM(vec2 x, ivec2 liste, float durete, float accumulation, float corde, float plafond, float px) {
    float amax = 0.0;
    float produit = 1.0;
    // Indice et couverture de la contribution precedente (-2 : aucun voisin).
    int jPrec = -2;
    float aPrec = 0.0;
    vec4 quatre = vec4(0.0);
    int k = liste.y;
    int base = uBaseListes * 4 + liste.x;
    for (int i = 0; i < k; i++) {
      // Quatre indices par texel ; chaque liste commence sur un multiple de 4.
      if ((i & 3) == 0) quatre = texelFetch(uDonnees, adresse((base + i) >> 2), 0);
      int j = int(quatre[i & 3]);
      int e = uBaseElements + 2 * j;
      vec4 A = texelFetch(uDonnees, adresse(e), 0);
      vec4 B = texelFetch(uDonnees, adresse(e + 1), 0);
      // Repere LOCAL d abord : w = x - P0 (angle mort g).
      vec2 w = x - A.xy;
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
      float a = ${MARQUEUR_OPACITE} * (1.0 - smoothstep(min(durete, 1.0 - px / r), 1.0, d / r));
      // Le CREUX : couverture au joint (P0 de cet element, rayon r0, opacite oA,
      // rapproche de deux cordes) quand la contribution precedente est l element
      // voisin ; borne par elle.
      float creux = 0.0;
      if (j == jPrec + 1) creux = min(aPrec, oA * (1.0 - smoothstep(min(durete, 1.0 - px / r0), 1.0, (length(w) - 2.0 * corde) / r0)));
      if (a > creux) produit *= (1.0 - a) / (1.0 - creux);
      jPrec = j;
      aPrec = a;
      amax = max(amax, a);
    }
    return min(mix(amax, 1.0 - produit, accumulation), plafond);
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
  // Local vers clip : clip = local * xy + zw (la page du spike ; au moteur, les matrices de Pixi).
  uniform vec4 uLocalVersClip;

  out highp vec2 vLocal;
  flat out ivec2 vListe;
  // (r, g, b, plafond)
  flat out vec4 vCouleur;
  // (durete, accumulation, corde)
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
${FONCTION_M}
  void main() {
    float M = couvertureM(vLocal, vListe, vRendu.x, vRendu.y, vRendu.z, vCouleur.a, uPixel);
    sortie = vec4(vCouleur.rgb * M, M);
  }
`
