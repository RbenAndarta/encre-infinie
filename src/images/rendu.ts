import { Buffer, BufferImageSource, BufferUsage, Geometry, GlProgram, Mesh, Shader, Texture, UniformGroup, type TextureSource } from 'pixi.js'
import type { PoseImage } from './geometrie'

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
    // Une image a transparence est dans le flux et ECRIT sa profondeur : la ou
    // elle n'a rien, elle ne doit rien cacher.
    if (uParams.z > 0.5 && c.a < 0.5 / 255.0) discard;
    c.rgb = mix(c.rgb, uTeinte.rgb * c.a, uTeinte.a);
    finalColor = c * uWorldColorAlpha;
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
    ;(this.u.uniforms as { uProfondeur: number }).uProfondeur = profondeur
    this.lier(source)
  }

  /** Lie `source` au shader (`null` : la texture blanche de Pixi). Appelée par la
   * pose, et par l'hôte à l'ARRIVÉE d'un niveau, avant que l'ancien ne soit
   * détruit : aucune frame, même rendue hors de la boucle, ne lit une source morte. */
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

/* ═══════════════════════ LA RÉSIDENCE DES NIVEAUX ═══════════════════════
 *
 * Un niveau = l'image orientée réduite à un côté de la suite 256, 512, … plafonnée
 * à min(grand côté, 4 096) (spec § 3.4, R2′), téléversée UNE fois comme texture à
 * mipmaps. UNE entrée par EMPREINTE (deux images du même original partagent leur
 * niveau, comme elles partagent leur original — dé-duplication de T1).
 *
 * Politique de T3a, et ses limites écrites :
 *  - le premier niveau est celui de la VIGNETTE rangée (256 px) : l'image se montre
 *    en quelques millisecondes, puis le niveau que demande la densité à l'écran le
 *    REMPLACE d'un coup (bascule atomique, l'ancien reste affiché jusque-là —
 *    leçon n°13) ;
 *  - un niveau ne REDESCEND pas dans la session (pas de budget ni de LRU : T3b) —
 *    la demande ne fait que monter, et jamais au-delà du PLAFOND D'ÉCHEC (le plus
 *    petit côté dont le décodage a échoué), donc elle CONVERGE (au plus cinq
 *    décodages réussis et un échoué par image et par session — leçon n°33) ;
 *  - une demande à la fois par image ; la file du Worker les sert dans l'ordre ;
 *  - le téléversement est celui de Pixi (texture entière, à son premier rendu) :
 *    55 à 124 ms pour un 4 096² (headless). Un niveau ARRIVÉ attend donc que la
 *    main soit levée (`basculer`, au plus un par frame) — jamais de gel en plein
 *    trait. Les BANDES ≤ 2 ms/frame, qui supprimeront le gel lui-même, sont T3b ;
 *  - la copie CPU du niveau reste dans la source (`resource`) : c'est ce qui fait
 *    re-téléverser Pixi seul à la RESTAURATION du contexte (A30) et après son
 *    ramasse-miettes. Prix : les octets du niveau en mémoire vive (64 Mo pour un
 *    4 096²) — T3b les rend au profit d'une redemande au décodeur.
 */

/** Plafond d'affichage en V1 (spec § 3.4, Q7). */
export const COTE_MAX_NIVEAU = 4096
/** Côté du premier niveau — celui de la vignette rangée (`decodeur.worker.ts`). */
export const COTE_VIGNETTE = 256

export interface NiveauImage {
  readonly cote: number
  readonly lw: number
  readonly lh: number
  readonly source: BufferImageSource
}

export interface EntreeResidence {
  readonly img: string
  readonly w: number
  readonly h: number
  /** Le niveau AFFICHÉ (`null` tant que le premier n'est pas arrivé). */
  niveau: NiveauImage | null
  /** Le côté en cours de décodage (0 : aucun). */
  demande: number
  /** Le plus grand côté voulu dans la session. */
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
  /**
   * LE NIVEAU ARRIVÉ ET PAS ENCORE MONTRÉ (garde T3a, B3). Son téléversement
   * (texture entière, puis mipmaps) se paie au PREMIER rendu qui le lit : 55 à
   * 124 ms pour un 4 096² (headless). Il attend donc, non lié, que la main soit
   * levée (`basculer`) ; l'ancien reste affiché jusque-là (leçon n°13).
   */
  enAttente: NiveauImage | null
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
  readonly sonde = { decodages: 0, echecs: 0, octetsGpu: 0, niveauxCrees: 0, bascules: 0 }

  /** Les entrées dont un niveau attend sa bascule, dans l'ordre d'arrivée. */
  private aBasculer: EntreeResidence[] = []

  constructor(
    private readonly lire: (img: string, lw: number, lh: number, depuisVignette: boolean) => Promise<{ lw: number; lh: number; rgba: Uint8Array } | null>,
    /** Un niveau vient d'être MONTRÉ pour `img`, ou l'image est devenue manquante
     * (l'hôte relie ses mailles, repeint et rafraîchit les vignettes). */
    private readonly arrivee: (img: string) => void,
    /** CONTRE-PREUVE de banc : le plafond d'échec ignoré (B1). */
    private readonly sansPlafond: () => boolean = () => false,
  ) {}

  entree(img: string, w: number, h: number): EntreeResidence {
    let e = this.entrees.get(img)
    if (e === undefined) {
      e = { img, w, h, niveau: null, demande: 0, voulu: 0, echec: false, plafond: Infinity, enAttente: null }
      this.entrees.set(img, e)
    }
    return e
  }

  /**
   * L'image a besoin de `besoin` texels sur son grand côté : le niveau qui les
   * couvre est demandé s'il n'est ni affiché ni en route. Le premier niveau est
   * toujours la vignette, quel que soit le besoin (l'image se montre tout de suite).
   */
  vouloir(e: EntreeResidence, besoin: number): void {
    if (e.echec) return
    let c = coteNiveau(e.w, e.h, besoin)
    // BORNÉ sous le plafond d'échec (B1, garde passe 2 c) : un 4 096 qui échoue
    // n'interdit pas le 2 048 jamais essayé — le plus petit côté de la suite qui
    // couvre la moitié du plafond, toujours strictement sous lui (les côtés
    // doublent). Le plafond ne fait que descendre : la suite converge.
    // Contre-preuve : `sansPlafond`.
    if (c >= e.plafond && !this.sansPlafond()) c = coteNiveau(e.w, e.h, e.plafond / 2)
    if (c > e.voulu && (c < e.plafond || this.sansPlafond())) e.voulu = c
    if (e.demande !== 0 || e.enAttente !== null) return
    const affiche = e.niveau?.cote ?? 0
    if (affiche >= e.voulu) return
    const cote = affiche === 0 ? coteNiveau(e.w, e.h, 0) : e.voulu
    this.demander(e, cote)
  }

  private demander(e: EntreeResidence, cote: number): void {
    const [lw, lh] = dimensionsNiveau(e.w, e.h, cote)
    e.demande = cote
    this.sonde.decodages++
    this.lire(e.img, lw, lh, cote <= COTE_VIGNETTE).then(
      (r) => this.recevoir(e, cote, r),
      () => this.recevoir(e, cote, null),
    )
  }

  private recevoir(e: EntreeResidence, cote: number, r: { lw: number; lh: number; rgba: Uint8Array } | null): void {
    // Une entrée OUBLIÉE entre-temps (document changé, `vider`) : rien à poser —
    // le niveau n'appartient plus à personne (leçon n°28, le job périmé).
    if (this.entrees.get(e.img) !== e) return
    e.demande = 0
    if (r === null) {
      this.sonde.echecs++
      // Le PREMIER niveau illisible : la photo est MANQUANTE — l'écran change
      // (damier), l'hôte le sait. Un niveau supérieur illisible pose le PLAFOND
      // (B1) et laisse l'image au niveau qu'elle a : rien ne change à l'écran,
      // donc aucun `arrivee` (ni repeinte, ni vignette).
      if (e.niveau === null) {
        e.echec = true
        this.arrivee(e.img)
      } else {
        if (cote < e.plafond) e.plafond = cote
        e.voulu = e.niveau.cote
      }
      return
    }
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
    e.enAttente = { cote, lw: r.lw, lh: r.lh, source }
    this.aBasculer.push(e)
  }

  /**
   * LA BASCULE D'AU PLUS UN NIVEAU ARRIVÉ, une fois par frame, par l'hôte (B3).
   * `permis` faux (tracé, geste ou NAVIGATION en cours — l'hôte en juge) : seul le PREMIER niveau d'une image
   * passe — la vignette, 256 px au plus, quelques dixièmes de ms à téléverser, et
   * sans elle l'image n'existerait pas à l'écran ; les autres attendent le
   * relâché. La bascule est atomique : l'hôte relie les mailles à la nouvelle
   * source AVANT la destruction de l'ancienne (aucune frame ne lit une source
   * morte). Puis le niveau suivant, s'il est voulu, part au décodage.
   */
  basculer(permis: boolean): void {
    if (this.aBasculer.length === 0) return
    let k = 0
    if (!permis) {
      // Une boucle, pas `findIndex` : on passe ici à chaque frame d'un geste.
      k = -1
      for (let i = 0; i < this.aBasculer.length; i++) {
        if (this.aBasculer[i]!.niveau === null) {
          k = i
          break
        }
      }
      if (k < 0) return
    }
    const e = this.aBasculer.splice(k, 1)[0]!
    const n = e.enAttente
    if (n === null || this.entrees.get(e.img) !== e) return
    e.enAttente = null
    const ancien = e.niveau
    e.niveau = n
    this.sonde.bascules++
    this.arrivee(e.img)
    if (ancien !== null) {
      this.sonde.octetsGpu -= octetsNiveau(ancien.lw, ancien.lh)
      ancien.source.destroy()
    }
    if (e.voulu > n.cote && e.voulu < e.plafond) this.demander(e, e.voulu)
  }

  /** Des niveaux attendent-ils leur bascule ? (sonde) */
  get enAttente(): number {
    return this.aBasculer.length
  }

  /** Le document change : toutes les sources rendues au GPU, les décodages en vol
   * deviennent orphelins (`recevoir` les écarte). */
  vider(): void {
    for (const e of this.entrees.values()) {
      e.niveau?.source.destroy()
      e.enAttente?.source.destroy()
    }
    this.entrees.clear()
    this.aBasculer.length = 0
    this.sonde.octetsGpu = 0
  }

  etat(): {
    entrees: number; octetsGpu: number; decodages: number; echecs: number; niveauxCrees: number; bascules: number; enAttente: number
    niveaux: Array<{ img: string; cote: number; lw: number; lh: number; demande: number; voulu: number; echec: boolean; plafond: number | null; attente: number }>
  } {
    const niveaux = [...this.entrees.values()].map((e) => ({
      img: e.img, cote: e.niveau?.cote ?? 0, lw: e.niveau?.lw ?? 0, lh: e.niveau?.lh ?? 0, demande: e.demande, voulu: e.voulu, echec: e.echec,
      plafond: Number.isFinite(e.plafond) ? e.plafond : null, attente: e.enAttente?.cote ?? 0,
    }))
    return { entrees: this.entrees.size, ...this.sonde, enAttente: this.aBasculer.length, niveaux }
  }
}

/** Octets GPU d'un niveau RGBA8 et de ses mipmaps (×4/3). */
function octetsNiveau(lw: number, lh: number): number {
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
