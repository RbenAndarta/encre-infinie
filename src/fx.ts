import { Container, Geometry, Graphics, Mesh, RenderTexture, Shader, Texture, type Renderer, type TextureSource } from 'pixi.js'
import { pointTracable, rognerPolygone, tousTracables, TRACE_MARGE_PX } from './trace'

/**
 * VAGUE 9, T5 — LE SOCLE DES EFFETS RASTER, ET SON PREMIER EFFET : LE FLOU.
 *
 * Un effet de la moitié « effets » du menu Ajustements n'a AUCUNE expression
 * dans notre modèle de document : la couleur y est une propriété du TRAIT
 * (`types.ts:48`), et un flou est un voisinage de PIXELS. Il ne se réécrit donc
 * pas dans les traits comme le font HSB, Balance, Courbes et Gradient Map
 * (voie V, T1→T4) : il se calcule au compositing, entre le moment où un calque
 * atterrit seul dans le RT plein écran et celui où il est blitté
 * (`layers.ts`, la couture unique).
 *
 * CE MODULE NE CONNAÎT NI LE DOCUMENT NI LES CALQUES. Il reçoit une texture,
 * une taille, un rayon en TEXELS, et rend une texture. Même frontière que
 * `blendmodes.ts`, dont il copie le patron ligne pour ligne : quad unitaire,
 * `#version 300 es`, `blendMode 'none'`, `depthTest` faux, cible rendue avec
 * `clear: true`.
 *
 * ─────────────────────────── LE MUR N°3, EN CODE ───────────────────────────
 *
 * Le rayon est en unités MONDE (décision du plan, §3 mur n°3) : le flou est
 * stable PAR RAPPORT AU DESSIN, ce qui est la sémantique attendue — flouter une
 * zone, zoomer, et retrouver la même zone floue. Son rayon en texels vaut donc
 * `rayonMonde × zoom × resolution`, et il n'est borné par RIEN : le zoom de ce
 * moteur court sur ~10¹². Un noyau séparable de 1 601 taps est impayable.
 *
 * D'où la PYRAMIDE, qui est la technique standard et la seule qui tienne un
 * coût constant : tant que le rayon dépasse `RAYON_CIBLE` texels, on réduit
 * l'image de moitié (une réduction ×2 divise le rayon par 2 ET le nombre de
 * pixels par 4), on floute là, puis on ré-étale par ×2 successifs. Le coût
 * DÉCROÎT donc quand le rayon grandit, au lieu d'exploser.
 *
 * Trois conséquences honnêtes, qui appartiennent au dossier de gate et pas à
 * une note de bas de page :
 *
 * 1. **En zoomant fort dans une zone floutée, on finit par voir la résolution à
 *    laquelle le flou a été calculé.** C'est vrai de tout flou dans tout
 *    logiciel ; ce qui nous est propre, c'est qu'on peut zoomer assez pour
 *    l'atteindre. Le ré-étalement PROGRESSIF (÷2 en chaîne, jamais un seul
 *    étirement ×64) est ce qui repousse le seuil le plus loin possible : chaque
 *    palier reconstruit un signal déjà lissé sur ≥ `RAYON_CIBLE` texels, régime
 *    où l'interpolation bilinéaire est presque exacte.
 * 2. **Le flou SATURE.** Au-delà de `NIVEAUX_MAX` réductions, le rayon résiduel
 *    cesse d'être ramené sous `RAYON_CIBLE` et le noyau se tronque à
 *    `TAPS_MAX`. Rayon écran effectif maximal : `TAPS_MAX × 2^NIVEAUX_MAX` =
 *    2 048 texels. À ce régime, l'écran entier est déjà une seule teinte —
 *    la saturation est donc inobservable, mais elle est écrite ici plutôt que
 *    découverte.
 * 3. **Le bord de l'écran ment un peu.** Un flou d'écran échantillonne en
 *    `clamp-to-edge` : près du bord, il étale le pixel du bord au lieu d'aller
 *    chercher l'encre hors champ. Un trait flouté qui sort de la vue n'a donc
 *    pas exactement le même bord selon qu'on l'a cadré ou non.
 */

/**
 * Rayon (en TEXELS) au-delà duquel on descend d'un niveau de pyramide.
 *
 * Il fixe à lui seul le coût de pointe, et il se lit ainsi : le noyau
 * séparable fait `2r+1` taps, appliqué DEUX fois (H puis V). Le pire cas est
 * `r = RAYON_CIBLE` au niveau 0 (plein écran) — 9 taps × 2 = 18 lectures de
 * texture par pixel. Tout rayon plus grand descend d'un cran et divise le
 * nombre de pixels par 4 : la courbe de coût MONTE jusqu'ici puis redescend.
 *
 * 4 plutôt que les « ~32 px écran » du plan, et c'est un écart assumé : 32 px
 * CSS valent 64 texels sur l'écran Retina de la machine plancher, soit 129 taps
 * × 2 sur 5,2 M de pixels — de l'ordre du milliard de lectures par frame. Le
 * plan chiffrait un ordre de grandeur, pas un réglage ; le réglage se mesure.
 */
const RAYON_CIBLE = 4
/** Borne DURE de la boucle du shader (le compilateur GLSL la déroule). Au-delà,
 * le noyau est tronqué — et RENORMALISÉ, donc sans perte d'énergie : le flou
 * cesse de s'élargir, il ne s'éclaircit pas. */
const TAPS_MAX = 8
/**
 * Réductions maximales, et TAILLE PLANCHER d'un niveau.
 *
 * ⚠️ Le plancher se mesure sur les DEUX côtés, et c'est la HAUTEUR qui mord :
 * sur une fenêtre 1440×900, un plancher à 8 px logiques arrête la descente à
 * 6 niveaux (900/128 = 7 < 8) alors que la largeur en autoriserait 7. Poser la
 * garde sur le seul côté « qui suffit en général » est exactement le défaut de
 * la leçon n°85 ; et comme ce plancher fixe le rayon écran maximal
 * (`TAPS_MAX × 2^niveaux`), un cran perdu le divise par deux.
 *
 * À 4 px logiques (8 texels à resolution 2) : 8 niveaux atteignables, donc un
 * rayon écran effectif de `8 × 2⁸ = 2 048` texels = 1 024 px CSS. Un flou de
 * cette taille couvre la fenêtre entière, donc la saturation est hors du
 * domaine observable — au lieu de commencer à 256 px CSS, ce qui était visible.
 */
const NIVEAUX_MAX = 8
const TAILLE_MIN = 4

/**
 * σ = rayon / 2. Le noyau est donc tronqué à 2σ (~4,6 % de la masse) et les
 * poids sont RENORMALISÉS par leur somme : la troncature change la forme de la
 * queue, jamais la luminosité. Le choix se lit à la main de l'utilisateur —
 * σ = r/3 (troncature à 3σ, plus « propre ») rend un flou visiblement plus
 * faible à réglage égal, donc un curseur dont la première moitié ne fait rien.
 */
const SIGMA_SUR_RAYON = 0.5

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

/**
 * UNE passe pour les DEUX rôles — flou 1D et copie d'échelle.
 *
 * `uRayon <= 0` rend la copie : un seul `texture()`, ce qui est EXACTEMENT
 * l'échantillonnage bilinéaire dont la réduction ×2 a besoin (un tap au centre
 * d'un bloc 2×2 de la source EST la moyenne de ce bloc) et dont le
 * ré-étalement ×2 a besoin (reconstruction bilinéaire). Deux shaders auraient
 * été deux façons de diverger sur le même échantillonnage.
 *
 * Les textures sont PRÉMULTIPLIÉES (le RT du calque est rendu sur du
 * transparent) : flouter les quatre canaux tels quels est correct, et c'est
 * précisément à quoi sert le prémultiplié. Une moyenne de couleurs DROITES
 * ferait remonter la teinte des pixels transparents dans les bords flous.
 */
const FRAGMENT_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 finalColor;

  uniform sampler2D uTex;
  /** Pas d'UN texel, dans la direction de la passe (H ou V). */
  uniform vec2 uPas;
  /** Rayon du noyau, en texels de la cible. <= 0 : simple copie. */
  uniform float uRayon;

  void main() {
    if (uRayon <= 0.0) {
      finalColor = texture(uTex, vUV);
      return;
    }
    // exposant gaussien -0.5·(i/σ)² avec σ = SIGMA_SUR_RAYON·rayon. La
    // constante est DÉRIVÉE de la déclaration (jamais recopiée en dur) : deux
    // écritures du même σ finiraient par ne plus dire le même flou.
    float k = ${(-0.5 / (SIGMA_SUR_RAYON * SIGMA_SUR_RAYON)).toFixed(6)} / (uRayon * uRayon);
    vec4 somme = texture(uTex, vUV);
    float poids = 1.0;
    for (int i = 1; i <= ${TAPS_MAX}; i++) {
      float fi = float(i);
      if (fi > uRayon) break;
      float w = exp(k * fi * fi);
      somme += w * (texture(uTex, vUV + uPas * fi) + texture(uTex, vUV - uPas * fi));
      poids += 2.0 * w;
    }
    finalColor = somme / poids;
  }
`

/**
 * RAYON du flou de NETTETÉ, en TEXELS d'écran — fixe, et c'est un arbitrage.
 *
 * Tous les autres rayons de cette vague sont en unités MONDE, pour que l'effet
 * suive le dessin. La netteté fait exception parce qu'elle n'est pas une
 * grandeur du dessin : elle renforce la transition entre pixels VOISINS, et
 * « voisin » se dit à l'écran. En unités monde, le même réglage serait un
 * no-op sous-pixel au dézoom et un halo de contraste local à fort zoom — deux
 * choses qui ne s'appellent pas « netteté ». La divergence est écrite au
 * dossier : c'est le seul effet de la vague qui appartienne à la vitre.
 */
export const SHARPEN_RAYON_TEXELS = 1.5

/**
 * LE NEUTRE D'UNE PASSE, écrit ICI et nulle part ailleurs (leçon n°76 + n°66).
 *
 * `ajust.ts` le DÉLÈGUE à cette fonction dans la déclaration de chaque effet R,
 * et `layers.ts` l'appelle pour savoir quelles passes sont réellement actives.
 * Trois écritures du même fait auraient fini par ne plus s'accorder — et un
 * neutre sur lequel deux modules ne s'accordent pas, c'est une passe qui tourne
 * pour rien d'un côté et un indicateur éteint de l'autre.
 *
 * Une passe INCONNUE est déclarée neutre : elle ne s'appliquera pas, plutôt que
 * de s'appliquer avec des paramètres que personne ne sait lire.
 */
export function fxNeutre(passe: string, r: Record<string, number>): boolean {
  const v = (k: string): number => r[k] ?? 0
  if (passe === 'flou') return v('rayon') <= 0
  // Motion : c'est la LONGUEUR qui décide, jamais l'angle — un flou de course
  // nulle ne floute rien, quelle que soit sa direction.
  if (passe === 'motion') return v('longueur') <= 0
  if (passe === 'sharpen') return v('intensite') <= 0
  if (passe === 'noise') return v('intensite') <= 0
  // Bloom : c'est le BURN (l'intensité, cf. handbook) qui décide — un bloom de
  // taille 40 mais d'intensité nulle n'ajoute aucune lumière.
  if (passe === 'bloom') return v('burn') <= 0
  if (passe === 'chroma') return v('amount') <= 0
  if (passe === 'persp') return v('amount') <= 0
  // Trame : c'est le PAS qui décide — un pas nul n'est pas une trame fine, c'est
  // pas de trame du tout.
  if (passe === 'trame') return v('pas') <= 0
  if (passe === 'glitch') return v('amount') <= 0
  return true
}

/**
 * LES LONGUEURS DU DESSIN — pour chaque passe, la clef de son réglage qui est
 * une LONGUEUR en unités MONDE (A34) : le rayon du flou, la course du flou de
 * mouvement, l'étalement de la lueur. Chacune est multipliée par
 * `camera.zoom` au rendu (`layers.ts`, `appliquerUnFx`) : elle suit le dessin.
 *
 * Écrite ICI, UNE fois, et lue par les deux sites qui doivent savoir qu'une
 * valeur est une longueur et pas un pourcentage : `ajust.ts`, qui en fait un
 * canal réglé et lu en px ÉCRAN, et `encre.ts`, qui la relit sans la borne ±360
 * des autres réglages. Une longueur monde n'a pas de borne haute que le fichier
 * connaisse : 60 px posés à ×0,1 valent 600 u — la course du glissé est en px,
 * c'est au zoom de dire ce qu'elle vaut en monde.
 *
 * ⚠️ Pas le bruit (Scale), la trame (Taille) ni le glitch (Block Size, Zoom),
 * bien qu'en unités monde eux aussi : leurs passes les planchent en MONDE
 * (0,5 u, 0,05 u, 0,01 u) et évaluent le motif en coordonnées monde f32 — les
 * régler en px exige de reprendre ces passes, ce qui n'est pas cette tranche.
 */
const LONGUEURS: Readonly<Record<string, string>> = { flou: 'rayon', motion: 'longueur', bloom: 'size' }

export function fxEstLongueur(passe: string, clef: string): boolean {
  return Object.hasOwn(LONGUEURS, passe) && LONGUEURS[passe] === clef
}

/**
 * UNE LONGUEUR MONDE en toutes lettres — l'unité « u » que le document garde
 * pour les rayons des flous et de la lueur.
 *
 * Depuis A34 elle n'est plus un entier : réglée en px au zoom du geste, 18 px
 * posés à ×38 valent 0,47 u, et 1,8e-8 u à ×10⁹. L'arrondi à l'unité l'aurait
 * annoncée « 0 u » sur un calque bel et bien flouté (leçon n°78) : deux chiffres
 * significatifs sous 10, l'entier au-delà — un entier s'écrit comme avant.
 * Écrite ICI, une fois, pour la pastille du panneau et pour la lecture de la
 * barre d'ajustement (leçon n°66).
 */
export function fxLongueur(u: number): string {
  return u >= 10 || u === 0 ? String(Math.round(u)) : String(Number(u.toPrecision(2))).replace('.', ',')
}

/**
 * Ce qu'une passe réglée DIT à l'utilisateur — une ligne, avec ses unités.
 *
 * Écrit ici, à côté du neutre, parce que les deux répondent à la même question
 * (« que porte ce calque ? ») et que trois messages qui la posent — la pastille
 * du panneau, le refus de fusion, le refus d'export — ne doivent pas avoir
 * chacun leur idée de la réponse (leçon n°66). L'unité fait partie de la
 * grandeur (n°78) : « 20 » ne veut rien dire, « 20 u » se vérifie.
 */
export function fxLibelle(passe: string, r: Record<string, number>): string {
  const v = (k: string): number => Math.round(r[k] ?? 0)
  if (passe === 'flou') return `flou gaussien ${fxLongueur(r.rayon ?? 0)} u`
  if (passe === 'motion') return `flou de mouvement ${fxLongueur(r.longueur ?? 0)} u à ${v('angle')}°`
  if (passe === 'sharpen') return `netteté ${v('intensite')} %`
  if (passe === 'noise') return `bruit ${v('intensite')} %`
  if (passe === 'bloom') return `lueur ${v('burn')} % (taille ${fxLongueur(r.size ?? 0)} u)`
  if (passe === 'chroma') return `aberration ${v('amount')} %`
  if (passe === 'persp') return `flou de perspective ${v('amount')} %`
  if (passe === 'trame') return `trame ${v('pas')} u`
  if (passe === 'glitch') return `glitch ${v('amount')} %`
  return passe
}

/** Ce que la passe a fait de son dernier appel — la porte de lecture du banc.
 * Toutes les grandeurs sont NOMMÉES avec leur unité (leçon n°78) : un rayon
 * sans son référentiel est invérifiable, et il y en a trois ici (monde, px
 * écran CSS, texels de la cible). */
export interface EtatFlou {
  /** Rayon demandé, en unités MONDE (ce que porte le calque). */
  rayonMonde: number
  /** Le même, en px ÉCRAN CSS : `rayonMonde × zoom`. */
  rayonEcran: number
  /** Le même, en TEXELS de l'écran : `rayonEcran × resolution`. */
  rayonTexels: number
  /** Réductions ×2 appliquées. 0 = le flou est calculé à pleine résolution. */
  niveaux: number
  /** Rayon RÉELLEMENT appliqué au niveau réduit, en texels de ce niveau. */
  rayonNiveau: number
  /** Le noyau a-t-il été TRONQUÉ (rayon résiduel > TAPS_MAX, saturation) ? */
  sature: boolean
  /** Taps du noyau 1D (2r+1, borné). */
  taps: number
  /** Rendus soumis au GPU pour ce flou (réductions + H + V + ré-étalements). */
  passes: number
  /** Millisecondes CPU de SOUMISSION, jamais le temps GPU — `renderer.render`
   * empile des commandes, il n'attend pas la carte. La vraie mesure du budget
   * est la frame entière (`__encre.perf().compose`, `tickMs`, fps). */
  ms: number
}

/**
 * Le flou gaussien plein écran, avec ses textures de travail.
 *
 * MÉMOIRE : deux textures pleine taille (ping-pong du niveau 0) plus une paire
 * par niveau de pyramide, chacune quatre fois plus petite que la précédente —
 * soit au plus `2 + 2/3` textures pleine taille, et TOUTES paresseuses. Sur la
 * machine plancher (MacBook Air 8 Go, 1440×900 CSS à resolution 2) : 20,7 Mo
 * la texture pleine, donc ~55 Mo au pire. Rien n'est alloué tant qu'aucun flou
 * n'existe — c'est la même discipline que `accumB`/`clipTex` de `layers.ts`,
 * et c'est ce qui laisse le chemin neutre strictement inchangé.
 */
export class PasseFlou {
  private readonly mesh: Mesh<Geometry, Shader>
  /**
   * PARENT du quad, et il n'est pas décoratif : le `blendMode` de la RACINE
   * d'une passe `renderer.render({ container })` est IGNORÉ par Pixi
   * (`groupBlendMode` n'est calculé que via la chaîne parent — leçon n°38, le
   * bug des modes de fusion « qui ne faisaient rien » trouvé par Reda). Rendre
   * le mesh nu marcherait ici PAR ACCIDENT, parce que toutes nos cibles sont
   * effacées à zéro et que « normal » sur du transparent rend la source telle
   * quelle ; le jour où une passe voudrait `clear: false`, elle se composerait
   * en silence au lieu d'écrire. Même enveloppe que `blendRoot`, pour la même
   * raison.
   */
  private readonly racine = new Container()
  private pleinA: RenderTexture | null = null
  private pleinB: RenderTexture | null = null
  /** Paires de la pyramide, index 0 = niveau 1 (moitié). */
  private niv: Array<{ a: RenderTexture; b: RenderTexture }> = []
  private w = 0
  private h = 0
  private res = 1
  private etatDernier: EtatFlou = {
    rayonMonde: 0, rayonEcran: 0, rayonTexels: 0, niveaux: 0,
    rayonNiveau: 0, sature: false, taps: 0, passes: 0, ms: 0,
  }

  constructor() {
    const geometry = new Geometry({
      attributes: {
        aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' },
      },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    })
    const shader = Shader.from({
      gl: { vertex: VERTEX_SRC, fragment: FRAGMENT_SRC },
      resources: {
        // Sampler TOUJOURS lié, comme `uClipTex` de `BlendPass` : un shader
        // dont une ressource naît nulle se lie en silence à zéro (leçon n°8).
        uTex: Texture.WHITE.source,
        flouUniforms: {
          uPas: { value: new Float32Array([0, 0]), type: 'vec2<f32>' },
          uRayon: { value: 0, type: 'f32' },
        },
      },
    })
    this.mesh = new Mesh({ geometry, shader })
    // Mêmes deux lignes que `BlendPass`, pour les mêmes deux raisons : le
    // résultat est ABSOLU (on écrit ce qu'on calcule, on ne fusionne pas), et
    // la cible d'une passe plein écran n'a rien à voir avec le depth buffer des
    // chunks (leçon n°63 : une capacité ne vaut que si la cible la porte —
    // ici on ne lui en demande aucune).
    this.mesh.blendMode = 'none'
    this.mesh.state.depthTest = false
    this.racine.addChild(this.mesh)
  }

  etat(): EtatFlou {
    return { ...this.etatDernier }
  }

  /**
   * Floute `src` et rend la texture à blitter. Rien n'est alloué si
   * `rayonEcran <= 0` — mais l'appelant ne doit PAS s'y fier : le neutre est un
   * COURT-CIRCUIT en amont (leçon n°76), et cette garde n'est là que pour que
   * la fonction reste juste appelée à vide.
   *
   * `w`/`h` sont en px LOGIQUES (CSS), `res` la résolution du renderer, et
   * `rayonEcran` en px LOGIQUES lui aussi : les deux membres du produit qui
   * donne les texels sont donc dans le même référentiel (leçon n°50 — c'est
   * exactement le genre de `a × b` où l'un des deux avait déjà été mis à
   * l'échelle).
   */
  appliquer(
    renderer: Renderer,
    src: TextureSource,
    w: number,
    h: number,
    res: number,
    rayonEcran: number,
    rayonMonde: number,
    /**
     * DIRECTION du flou, en composantes d'écran normalisées. `null` = flou
     * GAUSSIEN (isotrope), obtenu par deux passes orthogonales — c'est la
     * séparabilité de la gaussienne, et elle n'existe que pour elle. Une
     * direction = flou de MOUVEMENT : UNE seule passe orientée, parce qu'un
     * flou directionnel EST une convolution 1D le long de son axe.
     *
     * ⚠️ La pyramide, elle, réduit ISOTROPIQUEMENT : un flou de mouvement très
     * long perd donc un peu de netteté EN TRAVERS de son axe, là où un vrai
     * flou de vitesse resterait net. Le corriger demanderait des réductions
     * anisotropes (une chaîne de mips par direction) ; le défaut est borné par
     * le même plafond que le reste et il est écrit au dossier.
     */
    dir: { x: number; y: number } | null = null,
  ): Texture | null {
    if (rayonEcran <= 0 || w <= 0 || h <= 0) return null
    const t0 = performance.now()
    // Le rayon vit désormais en TEXELS : c'est la seule unité dans laquelle un
    // noyau de convolution a un sens.
    const rayonTexels = rayonEcran * res
    /**
     * SOUS UN TEXEL, LE FLOU EST L'IDENTITÉ — démontré, pas estimé : la boucle
     * du shader sort sur `1.0 > uRayon` avant son premier tap latéral, il ne
     * reste que le tap central, et un tap central sur un centre de texel est
     * une copie exacte. On économise donc deux passes plein écran sans changer
     * un bit — le cas est celui du dézoom, où un flou de 3 unités monde à ×0,1
     * ne couvre plus un pixel. C'est le même raisonnement que le neutre (leçon
     * n°76), poussé jusqu'au bout de son domaine : ne pas calculer ce qui ne
     * peut rien changer.
     */
    if (rayonTexels < 1) {
      this.etatDernier = {
        rayonMonde, rayonEcran, rayonTexels, niveaux: 0,
        rayonNiveau: rayonTexels, sature: false, taps: 1, passes: 0,
        ms: +(performance.now() - t0).toFixed(3),
      }
      return null
    }
    this.ensure(w, h, res)
    let r = rayonTexels
    let niveaux = 0
    while (
      r > RAYON_CIBLE &&
      niveaux < NIVEAUX_MAX &&
      Math.round(w / 2 ** (niveaux + 1)) >= TAILLE_MIN &&
      Math.round(h / 2 ** (niveaux + 1)) >= TAILLE_MIN
    ) {
      r *= 0.5
      niveaux++
    }
    let passes = 0
    // 1. RÉDUCTION en chaîne — chaque palier est une copie bilinéaire dans une
    //    cible deux fois plus petite, c'est-à-dire la moyenne exacte des blocs
    //    2×2 de la source.
    let source = src
    for (let k = 1; k <= niveaux; k++) {
      const cible = this.paire(k).a
      this.rendre(renderer, source, cible, 0, 0, 0)
      source = cible.source
      passes++
    }
    // 2. LE FLOU, au niveau réduit.
    /**
     * ⚠️ LE CHAÎNAGE — depuis la T6, l'entrée d'une passe peut être la SORTIE
     * d'une autre, donc l'une de NOS propres textures pleine taille.
     *
     * Écrire dans la texture qu'on est en train de lire, dans la même passe,
     * c'est un résultat indéfini (le GPU ne garantit rien). Le cas n'existait
     * pas en T5 (l'entrée était toujours le RT du calque) et il apparaît dès
     * qu'un calque porte DEUX effets : flou puis mouvement, la seconde passe
     * recevait `pleinB` et voulait y écrire.
     *
     * On choisit donc les deux ardoises EN FONCTION de l'entrée, plutôt que de
     * les figer. Le niveau 0 est le seul concerné : dès qu'il y a réduction,
     * l'entrée est consommée par la première copie vers `paire(1).a`, qui n'est
     * jamais une texture pleine taille.
     */
    const entreeEstB = this.pleinB !== null && src === this.pleinB.source
    const [hh, vv] = niveaux === 0
      ? entreeEstB
        ? [this.pleinA!, this.pleinB!]
        : [this.pleinB!, this.pleinA!]
      : [this.paire(niveaux).b, this.paire(niveaux).a]
    const lw = Math.max(1, Math.round(w / 2 ** niveaux)) * res
    const lh = Math.max(1, Math.round(h / 2 ** niveaux)) * res
    /** La texture qui PORTE le flou à la fin de cette étape — nommée plutôt que
     * déduite : en pyramide, `source` EST `vv` (les deux valent `paire(n).a`),
     * si bien qu'écrire le résultat dans `vv` ferait lire et écrire la même
     * texture dans la même passe. Le gaussien y échappait par accident (il
     * passe par `hh` d'abord) ; la passe orientée, non. */
    let flou: RenderTexture
    if (dir === null) {
      // GAUSSIEN : deux passes orthogonales (la séparabilité n'existe que pour
      // la gaussienne).
      this.rendre(renderer, source, hh, 1 / lw, 0, r)
      this.rendre(renderer, hh.source, vv, 0, 1 / lh, r)
      flou = vv
      passes += 2
    } else {
      // MOUVEMENT : UNE passe le long de l'axe — un flou directionnel EST une
      // convolution 1D. Le pas est en UV, donc chaque composante se divise par
      // la taille de SON axe, sinon la direction se déformerait avec le rapport
      // d'aspect de la fenêtre (leçon n°50 : deux membres, deux référentiels).
      this.rendre(renderer, source, hh, dir.x / lw, dir.y / lh, r)
      flou = hh
      passes += 1
    }
    // 3. RÉ-ÉTALEMENT en chaîne, ×2 par palier. Un seul étirement ×2^n
    //    donnerait les facettes bilinéaires classiques des flous « en blocs » :
    //    chaque palier, lui, reconstruit un signal déjà lissé sur au moins
    //    `RAYON_CIBLE` texels, régime où le bilinéaire ne se voit pas.
    let sortie: RenderTexture = flou
    for (let k = niveaux - 1; k >= 1; k--) {
      const cible = this.paire(k).b
      this.rendre(renderer, sortie.source, cible, 0, 0, 0)
      sortie = cible
      passes++
    }
    if (niveaux >= 1) {
      // Même précaution qu'au niveau 0 : le dernier ré-étalement ne doit pas
      // atterrir dans la texture qui portait l'ENTRÉE de la passe, qu'un
      // effet précédent peut encore désigner.
      const cible = entreeEstB ? this.pleinA! : this.pleinB!
      this.rendre(renderer, sortie.source, cible, 0, 0, 0)
      sortie = cible
      passes++
    }
    this.etatDernier = {
      rayonMonde,
      rayonEcran,
      rayonTexels,
      niveaux,
      rayonNiveau: r,
      sature: r > TAPS_MAX,
      taps: 2 * Math.min(TAPS_MAX, Math.floor(r)) + 1,
      passes,
      ms: +(performance.now() - t0).toFixed(3),
    }
    return sortie
  }

  /** Une passe : `rayon <= 0` = copie bilinéaire, sinon flou 1D le long de
   * (`pasX`, `pasY`) — en UV, donc déjà divisés par la taille en texels. */
  private rendre(
    renderer: Renderer,
    src: TextureSource,
    cible: RenderTexture,
    pasX: number,
    pasY: number,
    rayon: number,
  ): void {
    this.mesh.shader!.resources.uTex = src
    const u = (
      this.mesh.shader!.resources.flouUniforms as {
        uniforms: { uPas: Float32Array; uRayon: number }
      }
    ).uniforms
    u.uPas[0] = pasX
    u.uPas[1] = pasY
    u.uRayon = rayon
    // Le quad est unitaire : sa mise à l'échelle est la taille LOGIQUE de la
    // cible (la résolution est portée par la projection du render target).
    this.mesh.scale.set(cible.width, cible.height)
    renderer.render({ container: this.racine, target: cible, clear: true, clearColor: [0, 0, 0, 0] })
  }

  /** Paire du niveau `k` (1 = moitié), allouée au premier usage. Jamais
   * détruite en cours de session : une texture encore référencée par un sprite
   * monté ne se détruit pas (méta-piège n°6). */
  private paire(k: number): { a: RenderTexture; b: RenderTexture } {
    while (this.niv.length < k) {
      const n = this.niv.length + 1
      const lw = Math.max(1, Math.round(this.w / 2 ** n))
      const lh = Math.max(1, Math.round(this.h / 2 ** n))
      this.niv.push({
        a: RenderTexture.create({ width: lw, height: lh, resolution: this.res, dynamic: true }),
        b: RenderTexture.create({ width: lw, height: lh, resolution: this.res, dynamic: true }),
      })
    }
    return this.niv[k - 1]!
  }

  /**
   * Alloue / redimensionne les textures de travail. `dynamic: true` est
   * OBLIGATOIRE (leçon n°39) : sans lui, un sprite qui porte une de ces
   * textures n'écoute pas la mise à jour de frame/UVs au redimensionnement de
   * la fenêtre et garde l'ancienne taille de quad — c'est le « décalage
   * pointe/trait » trouvé par Reda en vague 3.
   */
  private ensure(w: number, h: number, res: number): void {
    if (this.pleinA && this.w === w && this.h === h && this.res === res) return
    this.w = w
    this.h = h
    this.res = res
    if (!this.pleinA) {
      this.pleinA = RenderTexture.create({ width: w, height: h, resolution: res, dynamic: true })
      this.pleinB = RenderTexture.create({ width: w, height: h, resolution: res, dynamic: true })
    } else {
      this.pleinA.resize(w, h, res)
      this.pleinB!.resize(w, h, res)
      for (let k = 1; k <= this.niv.length; k++) {
        const lw = Math.max(1, Math.round(w / 2 ** k))
        const lh = Math.max(1, Math.round(h / 2 ** k))
        this.niv[k - 1]!.a.resize(lw, lh, res)
        this.niv[k - 1]!.b.resize(lw, lh, res)
      }
    }
  }
}

// ═══════════════════ T6 — NETTETÉ (masque flou) ═══════════════════

const COMBINE_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 finalColor;
  uniform sampler2D uNet;    // l'original
  uniform sampler2D uFlou;   // sa version transformée (floutée, ou seuillée+floutée)
  uniform float uK;          // intensité
  /** 0 = DIFFÉRENCE (netteté : on rajoute ce que le flou a retiré) ;
   *  1 = ADDITION (bloom : on ajoute une lueur qui n'était pas là). */
  uniform float uAdditif;

  void main() {
    vec4 o = texture(uNet, vUV);
    vec4 f = texture(uFlou, vUV);
    // MASQUE FLOU : original + k·(original − flou). Le détail, c'est
    // exactement ce que le flou a retiré ; on le rajoute.
    //
    // ⚠️ SUR LE RGB PRÉMULTIPLIÉ SEUL, l'alpha rendu tel quel. Renforcer aussi
    // l'alpha creuserait un liseré de transparence autour de chaque trait — un
    // halo qu'aucun réglage ne rattrape. Et le résultat est borné à [0, a] :
    // hors de cet intervalle un prémultiplié n'est plus une couleur valide, et
    // le blit d'après en ferait n'importe quoi.
    vec3 rgb = uAdditif > 0.5 ? o.rgb + uK * f.rgb : o.rgb + uK * (o.rgb - f.rgb);
    /**
     * ⚠️ L'ALPHA DU BLOOM EST CELUI DE L'ORIGINAL, et c'est une limite assumée,
     * pas un oubli : une vraie lueur DÉBORDE de la silhouette qui l'émet, or
     * notre couche est bornée par son propre alpha. La lueur s'arrête donc au
     * bord de l'encre au lieu de rayonner dans le vide du calque. Le corriger
     * demanderait de laisser le bloom écrire de l'alpha — donc d'agrandir la
     * silhouette du calque, ce qui change ce que les calques du dessus écrêtent.
     * Écrit au dossier plutôt que décidé ici.
     */
    finalColor = vec4(clamp(rgb, 0.0, o.a), o.a);
  }
`

/** La passe à DEUX entrées qui manquait au socle : elle recombine une image
 * avec une version transformée d'elle-même. Écrite pour la netteté, elle sert
 * telle quelle à tout effet « original ⊕ f(original) » (le Bloom de la T7 est
 * le même motif, avec un seuil en plus). */
export class PasseCombine {
  private readonly mesh: Mesh<Geometry, Shader>
  private readonly racine = new Container()

  constructor() {
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    })
    const shader = Shader.from({
      gl: { vertex: VERTEX_SRC, fragment: COMBINE_SRC },
      resources: {
        uNet: Texture.WHITE.source,
        uFlou: Texture.WHITE.source,
        combineUniforms: { uK: { value: 0, type: 'f32' }, uAdditif: { value: 0, type: 'f32' } },
      },
    })
    this.mesh = new Mesh({ geometry, shader })
    this.mesh.blendMode = 'none'
    this.mesh.state.depthTest = false
    this.racine.addChild(this.mesh)
  }

  rendre(
    renderer: Renderer,
    net: TextureSource,
    flou: TextureSource,
    k: number,
    cible: RenderTexture,
    additif = false,
  ): void {
    this.mesh.shader!.resources.uNet = net
    this.mesh.shader!.resources.uFlou = flou
    const uc = (this.mesh.shader!.resources.combineUniforms as { uniforms: { uK: number; uAdditif: number } }).uniforms
    uc.uK = k
    uc.uAdditif = additif ? 1 : 0
    this.mesh.scale.set(cible.width, cible.height)
    renderer.render({ container: this.racine, target: cible, clear: true, clearColor: [0, 0, 0, 0] })
  }
}

// ═══════════════════ T6 — BRUIT PROCÉDURAL ═══════════════════

/**
 * BRUIT DE VALEUR ANCRÉ AU MONDE, calculé au fragment.
 *
 * ─────────────────────────── L'ANCRAGE, ET SON PRIX ─────────────────────────
 *
 * Le bruit est échantillonné en coordonnées MONDE, comme le grain de la 8.9 et
 * pour la même raison : le monde est la seule grandeur que la caméra ne change
 * pas, donc le bruit reste COLLÉ au dessin. En espace écran il « nagerait »
 * sous le trait à chaque pan — le défaut le plus visible qu'un bruit puisse
 * avoir. Le prix est le même qu'en 8.9 : un bruit de taille monde GRANDIT quand
 * on zoome. Procreate régénère le sien à l'échelle de l'écran ; les deux sont
 * défendables, et nous restons cohérents avec notre propre grain.
 *
 * ⚠️ LE REPÈRE MONDE ARRIVE PAR UNIFORMES, jamais reconstruit depuis la matrice
 * de la passe — c'est la leçon n°87 mot pour mot : une grandeur reconstruite du
 * repère de la PASSE se décale dès qu'on rend dans un cadre translaté (export
 * piloté, vignette cadrée), et le décalage est invisible à l'écran ordinaire.
 * Ancré à la pose caméra, le bruit est juste dans toutes les passes par
 * construction.
 *
 * ───────────────────────── PÉRIODIQUE OU INFINI : INFINI ────────────────────
 *
 * Le grain de la 8.9 est PÉRIODIQUE parce qu'il cuit une texture qui doit se
 * répéter sans couture. Ici rien n'est cuit : le hachage se calcule au point,
 * donc le champ est infini et sans motif répété — ce que demande un canvas
 * infini, où une période finirait par se voir en dézoomant.
 */
/**
 * LE HACHAGE, écrit UNE fois et partagé par toutes les passes qui ont besoin
 * d'aléa (le bruit de la T6, le glitch de la T8).
 *
 * Extrait à la T8 plutôt que recopié : deux hachages, ce sont deux champs
 * aléatoires différents qui divergeraient au premier ajustement de constante,
 * et rien à l'écran ne le dirait. Il est DÉTERMINISTE — même point, même
 * valeur, toujours — ce qui est la condition pour que deux frames au même état
 * rendent la même image. Aucune passe n'appelle jamais un générateur de hasard
 * de l'hôte : une image qui change sans que l'état change n'est pas mesurable.
 */
const HASH_GLSL = /* glsl */ `
  float hash(vec2 p) {
    // Hachage entier-flottant classique : pas de texture, donc pas de période.
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
`

const BRUIT_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 finalColor;

  uniform sampler2D uTex;
  /** Repère ÉCRAN → MONDE, en uniformes (leçon n°87). */
  uniform vec2 uTaille;   // taille écran en px CSS
  uniform vec2 uMondeO;   // monde au centre de l'écran
  uniform vec2 uMondeA;   // monde par px écran, axe x
  uniform vec2 uMondeB;   // monde par px écran, axe y
  uniform float uIntensite; // 0..1
  uniform float uEchelle;   // taille du grain, en unités monde
  uniform float uOctaves;   // 1..6
  uniform float uTurbulence;// 0..1
  uniform float uMode;      // 0 Clouds, 1 Billows, 2 Ridges
  uniform float uMulti;     // 0 monochrome, 1 couleur
  uniform float uAdditif;   // 0 remplace, 1 ajoute

${HASH_GLSL}

  /** Bruit de VALEUR : hachage aux quatre coins d'une cellule, interpolation
   * lissée (Hermite) — la même famille que le générateur du module de grain, dont
   * seule la fabrication diffère (là une texture cuite, ici un calcul). */
  float valeur(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  /** Somme d'octaves, repliée selon le MODE. Les trois modes du handbook ne
   * sont pas trois bruits : c'est le même champ, replié différemment. */
  float champ(vec2 p) {
    float somme = 0.0;
    float amp = 0.5;
    float total = 0.0;
    for (int o = 0; o < 6; o++) {
      if (float(o) >= uOctaves) break;
      float v = valeur(p);
      if (uMode > 1.5) {
        // RIDGES : crêtes — 1 − |signé|, au carré pour les affûter.
        float r = 1.0 - abs(2.0 * v - 1.0);
        v = r * r;
      } else if (uMode > 0.5) {
        // BILLOWS : bourgeons — |signé|, plus fin et plus texturé que Clouds.
        v = abs(2.0 * v - 1.0);
      }
      somme += v * amp;
      total += amp;
      amp *= 0.5;
      p *= 2.0;
    }
    return somme / max(total, 1e-5);
  }

  void main() {
    vec4 src = texture(uTex, vUV);
    // Rien sous le pixel : pas de bruit. Un ajustement porte sur l'ENCRE du
    // calque, pas sur le vide autour — sinon le bruit remplirait tout l'écran
    // et le calque cesserait d'être transparent là où il l'était.
    if (src.a <= 0.0) { finalColor = src; return; }
    vec2 px = vUV * uTaille - uTaille * 0.5;
    vec2 monde = uMondeO + uMondeA * px.x + uMondeB * px.y;
    vec2 p = monde / max(uEchelle, 0.0001);
    // TURBULENCE : on tord le DOMAINE avant de l'échantillonner (domain warp).
    // Déformer la sortie changerait le contraste ; déformer l'entrée déplace le
    // motif, ce que le mot « tord » décrit.
    if (uTurbulence > 0.0) {
      vec2 w = vec2(valeur(p + 5.2), valeur(p + 1.3)) - 0.5;
      p += w * uTurbulence * 4.0;
    }
    vec3 n = uMulti > 0.5
      ? vec3(champ(p), champ(p + 17.0), champ(p + 43.0))
      : vec3(champ(p));
    vec3 rgb;
    if (uAdditif > 0.5) {
      // ADDITIF : le bruit s'AJOUTE (semi-transparent par-dessus l'encre).
      rgb = src.rgb + n * uIntensite * src.a;
    } else {
      // OPAQUE : il REMPLACE, à hauteur de l'intensité — c'est le « masque le
      // dessous à 100 % » du handbook quand le curseur est à fond.
      rgb = mix(src.rgb, n * src.a, uIntensite);
    }
    finalColor = vec4(clamp(rgb, 0.0, src.a), src.a);
  }
`

/** Les trois modes du handbook, dans son ordre. Exporté pour que la
 * déclaration de l'effet et le shader ne puissent pas diverger sur l'indice. */
export const BRUIT_MODES: readonly string[] = ['clouds', 'billows', 'ridges']

export class PasseBruit {
  private readonly mesh: Mesh<Geometry, Shader>
  private readonly racine = new Container()

  constructor() {
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    })
    const shader = Shader.from({
      gl: { vertex: VERTEX_SRC, fragment: BRUIT_SRC },
      resources: {
        uTex: Texture.WHITE.source,
        bruitUniforms: {
          uTaille: { value: new Float32Array([1, 1]), type: 'vec2<f32>' },
          uMondeO: { value: new Float32Array([0, 0]), type: 'vec2<f32>' },
          uMondeA: { value: new Float32Array([1, 0]), type: 'vec2<f32>' },
          uMondeB: { value: new Float32Array([0, 1]), type: 'vec2<f32>' },
          uIntensite: { value: 0, type: 'f32' },
          uEchelle: { value: 8, type: 'f32' },
          uOctaves: { value: 3, type: 'f32' },
          uTurbulence: { value: 0, type: 'f32' },
          uMode: { value: 0, type: 'f32' },
          uMulti: { value: 0, type: 'f32' },
          uAdditif: { value: 0, type: 'f32' },
        },
      },
    })
    this.mesh = new Mesh({ geometry, shader })
    this.mesh.blendMode = 'none'
    this.mesh.state.depthTest = false
    this.racine.addChild(this.mesh)
  }

  rendre(
    renderer: Renderer,
    src: TextureSource,
    cible: RenderTexture,
    w: number,
    h: number,
    /** Repère écran → monde, DÉRIVÉ DE LA CAMÉRA et non de la passe (n°87). */
    repere: { ox: number; oy: number; ax: number; ay: number; bx: number; by: number },
    r: Record<string, number>,
  ): void {
    this.mesh.shader!.resources.uTex = src
    const u = (this.mesh.shader!.resources.bruitUniforms as { uniforms: Record<string, Float32Array | number> })
      .uniforms as {
      uTaille: Float32Array; uMondeO: Float32Array; uMondeA: Float32Array; uMondeB: Float32Array
      uIntensite: number; uEchelle: number; uOctaves: number; uTurbulence: number
      uMode: number; uMulti: number; uAdditif: number
    }
    u.uTaille[0] = w; u.uTaille[1] = h
    u.uMondeO[0] = repere.ox; u.uMondeO[1] = repere.oy
    u.uMondeA[0] = repere.ax; u.uMondeA[1] = repere.ay
    u.uMondeB[0] = repere.bx; u.uMondeB[1] = repere.by
    u.uIntensite = Math.max(0, Math.min(1, (r.intensite ?? 0) / 100))
    u.uEchelle = Math.max(0.5, r.echelle ?? 8)
    u.uOctaves = Math.max(1, Math.min(6, Math.round(r.octaves ?? 3)))
    u.uTurbulence = Math.max(0, Math.min(1, (r.turbulence ?? 0) / 100))
    u.uMode = Math.max(0, Math.min(2, Math.round(r.mode ?? 0)))
    u.uMulti = (r.multi ?? 0) > 0 ? 1 : 0
    u.uAdditif = (r.additif ?? 0) > 0 ? 1 : 0
    this.mesh.scale.set(cible.width, cible.height)
    renderer.render({ container: this.racine, target: cible, clear: true, clearColor: [0, 0, 0, 0] })
  }
}

// ═══════════════════ T7 — SEUIL (l'entrée du Bloom) ═══════════════════

/**
 * ISOLE LES ZONES QUI ÉMETTENT LA LUEUR, avant de les flouter.
 *
 * Le handbook (l.«Bloom») décrit DEUX réglages qui parlent tous deux des tons
 * touchés : le curseur principal (« % bas = seules les zones claires ; % élevé =
 * la lueur s'étend aux tons sombres ») et **Transition** (« à 0 % = tous les
 * tons ; vers la droite = réduit le Bloom sur les tons sombres/moyens »). Les
 * deux décrivent presque la même chose, en sens inverse l'un de l'autre — la
 * source ne dit pas comment ils se composent. Retenu ici, et signalé comme
 * question de gate plutôt qu'inventé (leçon n°82) : **un seul seuil**, dont
 * `transition` règle la DURETÉ du bord (le « genou »), là où le curseur
 * principal règle sa POSITION.
 */
const SEUIL_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 finalColor;
  uniform sampler2D uTex;
  uniform float uSeuil;      // luminance à partir de laquelle ça rayonne
  uniform float uTransition; // 0 = bord doux (genou large), 1 = bord dur

  void main() {
    vec4 s = texture(uTex, vUV);
    if (s.a <= 0.0) { finalColor = vec4(0.0); return; }
    // Couleur DROITE pour juger la luminance : un prémultiplié sombre et un
    // translucide clair ont le même rgb, et seul le droit dit la vraie teinte.
    vec3 c = s.rgb / max(s.a, 1e-6);
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    // Genou : large quand la transition est basse, franc quand elle est haute.
    float genou = mix(0.35, 0.01, clamp(uTransition, 0.0, 1.0));
    float k = smoothstep(uSeuil - genou, uSeuil + genou, l);
    // On rend la part ÉMETTRICE, re-prémultipliée : le flou qui suit travaille
    // dans le même espace que tout le reste de ce module.
    finalColor = vec4(c * k * s.a, s.a);
  }
`

/** La passe de seuil du Bloom. Séparée de la combinaison parce qu'elle a un
 * autre rôle — choisir CE QUI rayonne, pas comment on le rajoute — et parce que
 * le Glitch de la T8 aura besoin du même « isole une bande de tons ». */
export class PasseSeuil {
  private readonly mesh: Mesh<Geometry, Shader>
  private readonly racine = new Container()

  constructor() {
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    })
    const shader = Shader.from({
      gl: { vertex: VERTEX_SRC, fragment: SEUIL_SRC },
      resources: {
        uTex: Texture.WHITE.source,
        seuilUniforms: { uSeuil: { value: 0.7, type: 'f32' }, uTransition: { value: 0, type: 'f32' } },
      },
    })
    this.mesh = new Mesh({ geometry, shader })
    this.mesh.blendMode = 'none'
    this.mesh.state.depthTest = false
    this.racine.addChild(this.mesh)
  }

  rendre(renderer: Renderer, src: TextureSource, cible: RenderTexture, seuil: number, transition: number): void {
    this.mesh.shader!.resources.uTex = src
    const u = (this.mesh.shader!.resources.seuilUniforms as { uniforms: { uSeuil: number; uTransition: number } }).uniforms
    u.uSeuil = seuil
    u.uTransition = transition
    this.mesh.scale.set(cible.width, cible.height)
    renderer.render({ container: this.racine, target: cible, clear: true, clearColor: [0, 0, 0, 0] })
  }
}

// ═══════════════════ T7 — ABERRATION CHROMATIQUE ═══════════════════

/**
 * DÉCALE LES PLANS ROUGE ET BLEU, façon défaut d'objectif.
 *
 * Deux régimes, vérifiés à la ligne au handbook :
 *  - **Perspective** : radial autour d'un POINT FOCAL déplaçable, avec
 *    `transition` (douceur des bords : 0 % doux, 100 % francs) et `falloff`
 *    (distance radiale avant que l'effet ne commence : 0 % immédiat) ;
 *  - **Displace** : uniforme et directionnel, sans point focal.
 *
 * Le vert n'est jamais déplacé : c'est ce qui fait lire le défaut comme une
 * dispersion d'objectif et non comme un flou de couleur.
 */
const CHROMA_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 finalColor;
  uniform sampler2D uTex;
  uniform vec2 uTaille;    // écran en px CSS
  uniform vec2 uFoyer;     // point focal, en px CSS écran
  uniform float uAmount;   // 0..1
  uniform float uTransition;
  uniform float uFalloff;
  uniform float uDisplace; // 0 = perspective (radial), 1 = displace (uniforme)
  uniform vec2 uDir;       // direction du displace, normalisée

  void main() {
    vec2 px = vUV * uTaille;
    vec2 dec;
    if (uDisplace > 0.5) {
      // DISPLACE : même décalage partout, direction et distance données.
      dec = uDir * uAmount * 40.0;
    } else {
      // PERSPECTIVE : le décalage croît avec la distance au foyer, après le
      // délai du falloff, et avec un bord d autant plus franc que la
      // transition est haute.
      vec2 v = px - uFoyer;
      float d = length(v) / max(length(uTaille) * 0.5, 1.0);
      float debut = uFalloff;
      float fin = mix(1.0, debut + 0.02, uTransition);
      float k = smoothstep(debut, max(fin, debut + 0.001), d);
      dec = (d > 1e-5 ? v / (d * max(length(uTaille) * 0.5, 1.0)) : vec2(0.0)) * k * uAmount * 40.0;
    }
    vec2 duv = dec / uTaille;
    // Le ROUGE part d'un côté, le BLEU de l'autre, le VERT ne bouge pas.
    float r = texture(uTex, vUV + duv).r;
    vec4 g = texture(uTex, vUV);
    float b = texture(uTex, vUV - duv).b;
    // L'alpha reste celui du pixel NON décalé : laisser les plans décalés
    // écrire l'alpha élargirait la silhouette du calque, donc changerait ce que
    // les calques écrêtés du dessus voient (même raison qu'au bloom).
    finalColor = vec4(clamp(vec3(r, g.g, b), 0.0, g.a), g.a);
  }
`

export class PasseChroma {
  private readonly mesh: Mesh<Geometry, Shader>
  private readonly racine = new Container()

  constructor() {
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    })
    const shader = Shader.from({
      gl: { vertex: VERTEX_SRC, fragment: CHROMA_SRC },
      resources: {
        uTex: Texture.WHITE.source,
        chromaUniforms: {
          uTaille: { value: new Float32Array([1, 1]), type: 'vec2<f32>' },
          uFoyer: { value: new Float32Array([0, 0]), type: 'vec2<f32>' },
          uDir: { value: new Float32Array([1, 0]), type: 'vec2<f32>' },
          uAmount: { value: 0, type: 'f32' },
          uTransition: { value: 0, type: 'f32' },
          uFalloff: { value: 0, type: 'f32' },
          uDisplace: { value: 0, type: 'f32' },
        },
      },
    })
    this.mesh = new Mesh({ geometry, shader })
    this.mesh.blendMode = 'none'
    this.mesh.state.depthTest = false
    this.racine.addChild(this.mesh)
  }

  rendre(
    renderer: Renderer,
    src: TextureSource,
    cible: RenderTexture,
    w: number,
    h: number,
    /** Le foyer, déjà projeté en px ÉCRAN par l'appelant — c'est lui qui a la
     * caméra, et le shader n'a pas à refaire une projection (leçon n°87). */
    foyer: [number, number],
    r: Record<string, number>,
  ): void {
    this.mesh.shader!.resources.uTex = src
    const u = (this.mesh.shader!.resources.chromaUniforms as { uniforms: Record<string, Float32Array | number> })
      .uniforms as {
      uTaille: Float32Array; uFoyer: Float32Array; uDir: Float32Array
      uAmount: number; uTransition: number; uFalloff: number; uDisplace: number
    }
    u.uTaille[0] = w; u.uTaille[1] = h
    u.uFoyer[0] = foyer[0]; u.uFoyer[1] = foyer[1]
    const a = (r.angle ?? 0) * (Math.PI / 180)
    u.uDir[0] = Math.cos(a); u.uDir[1] = Math.sin(a)
    u.uAmount = Math.max(0, Math.min(1, (r.amount ?? 0) / 100))
    u.uTransition = Math.max(0, Math.min(1, (r.transition ?? 0) / 100))
    u.uFalloff = Math.max(0, Math.min(1, (r.falloff ?? 0) / 100))
    u.uDisplace = (r.displace ?? 0) > 0 ? 1 : 0
    this.mesh.scale.set(cible.width, cible.height)
    renderer.render({ container: this.racine, target: cible, clear: true, clearColor: [0, 0, 0, 0] })
  }
}

// ═══════════════════ T8 — FLOU DE PERSPECTIVE ═══════════════════

/**
 * FLOU RADIAL « zoom / blast » autour d'un point focal, vérifié à la ligne :
 *  - **Positional** : rayonne dans TOUTES les directions depuis le disque ;
 *  - **Directional** : le long d'un axe, avec une flèche de direction réglable.
 *
 * Dans les deux cas la LONGUEUR de la trainée croît avec la distance au foyer —
 * c'est ce qui distingue ce flou du flou de mouvement (uniforme partout) et ce
 * qui lui donne son air de vitesse vers l'avant.
 *
 * Pas de pyramide ici, et c'est une limite assumée : le noyau n'est pas
 * séparable (chaque pixel a sa propre direction et sa propre longueur), donc on
 * échantillonne le long du rayon à nombre de taps FIXE. Le coût est constant,
 * la qualité se dégrade quand la trainée devient très longue — des taps espacés
 * finissent par se lire comme des copies fantômes. Borné, et dit au dossier.
 */
const PERSP_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 finalColor;
  uniform sampler2D uTex;
  uniform vec2 uTaille;
  uniform vec2 uFoyer;
  uniform float uAmount;
  uniform float uDirectionnel;
  uniform vec2 uDir;

  void main() {
    vec2 px = vUV * uTaille;
    vec2 v = px - uFoyer;
    // La trainée pointe vers le foyer (Positional) ou suit l'axe donné
    // (Directional), et sa longueur croît avec la distance au foyer.
    vec2 axe = uDirectionnel > 0.5 ? uDir : (length(v) > 1e-4 ? normalize(v) : vec2(0.0));
    float longueur = length(v) * uAmount;
    vec4 somme = vec4(0.0);
    float poids = 0.0;
    for (int i = 0; i < 12; i++) {
      float t = float(i) / 11.0 - 0.5;
      vec2 uv = (px - axe * longueur * t) / uTaille;
      // Un poids uniforme donnerait une trainée à bords francs ; le triangle
      // la fait s'éteindre à ses deux bouts, ce qu'une vraie trainée fait.
      float w = 1.0 - abs(t) * 2.0 * 0.8;
      somme += texture(uTex, uv) * w;
      poids += w;
    }
    finalColor = somme / max(poids, 1e-5);
  }
`

export class PassePerspective {
  private readonly mesh: Mesh<Geometry, Shader>
  private readonly racine = new Container()
  constructor() {
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    })
    const shader = Shader.from({
      gl: { vertex: VERTEX_SRC, fragment: PERSP_SRC },
      resources: {
        uTex: Texture.WHITE.source,
        perspUniforms: {
          uTaille: { value: new Float32Array([1, 1]), type: 'vec2<f32>' },
          uFoyer: { value: new Float32Array([0, 0]), type: 'vec2<f32>' },
          uDir: { value: new Float32Array([1, 0]), type: 'vec2<f32>' },
          uAmount: { value: 0, type: 'f32' },
          uDirectionnel: { value: 0, type: 'f32' },
        },
      },
    })
    this.mesh = new Mesh({ geometry, shader })
    this.mesh.blendMode = 'none'
    this.mesh.state.depthTest = false
    this.racine.addChild(this.mesh)
  }
  rendre(
    renderer: Renderer, src: TextureSource, cible: RenderTexture,
    w: number, h: number, foyer: [number, number], r: Record<string, number>,
  ): void {
    this.mesh.shader!.resources.uTex = src
    const u = (this.mesh.shader!.resources.perspUniforms as { uniforms: Record<string, Float32Array | number> })
      .uniforms as { uTaille: Float32Array; uFoyer: Float32Array; uDir: Float32Array; uAmount: number; uDirectionnel: number }
    u.uTaille[0] = w; u.uTaille[1] = h
    u.uFoyer[0] = foyer[0]; u.uFoyer[1] = foyer[1]
    const a = (r.angle ?? 0) * (Math.PI / 180)
    u.uDir[0] = Math.cos(a); u.uDir[1] = Math.sin(a)
    u.uAmount = Math.max(0, Math.min(1, (r.amount ?? 0) / 100)) * 0.5
    u.uDirectionnel = (r.directionnel ?? 0) > 0 ? 1 : 0
    this.mesh.scale.set(cible.width, cible.height)
    renderer.render({ container: this.racine, target: cible, clear: true, clearColor: [0, 0, 0, 0] })
  }
}

// ═══════════════════ T8 — TRAME (Halftone) ═══════════════════

/**
 * TRAME D'IMPRIMERIE — trois modes vérifiés à la ligne :
 *  - **Full Color** : trame couleur, le fond garde ses couleurs d'origine ;
 *  - **Screen Print** : trame couleur, le BLANC traverse le fond (sérigraphie) ;
 *  - **Newspaper** : trame en niveaux de gris.
 *
 * ─────────────── LE PAS DE TRAME EST EN UNITÉS MONDE, et pourquoi ───────────
 *
 * La question s'est posée dans les deux sens. Une trame d'imprimerie est bien
 * une propriété du TIRAGE — donc de la vitre, comme la netteté. Mais chez nous
 * le « tirage » n'existe pas à une taille : le même document sort en PNG à ×1
 * comme à ×4, et une trame ancrée à l'écran donnerait **deux images
 * différentes** — des points quatre fois plus fins à ×4, c'est-à-dire une autre
 * œuvre, pas la même en plus grand. C'est déjà ce qui a obligé la netteté à
 * s'annoncer au panneau d'export ; sur un effet aussi structurant qu'une trame,
 * l'avertissement ne suffirait pas.
 *
 * Ancrée au MONDE, la trame est collée au dessin : elle ne nage pas au pan, et
 * elle sort identique à toutes les tailles d'export. Le prix, dit franchement :
 * **zoomer grossit les points**, comme quand on approche le nez d'une affiche
 * imprimée. C'est physiquement juste et c'est une divergence avec Procreate,
 * dont la toile finie fixe une taille d'écran une fois pour toutes.
 */
const TRAME_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 finalColor;
  uniform sampler2D uTex;
  uniform vec2 uTaille;
  uniform vec2 uMondeO;
  uniform vec2 uMondeA;
  uniform vec2 uMondeB;
  uniform float uPas;    // pas de trame, en unités monde
  uniform float uMode;   // 0 Full Color, 1 Screen Print, 2 Newspaper

  /** Un point de trame : rayon proportionnel à la racine de la couverture. */
  float point(vec2 p, float v) {
    vec2 c = fract(p) - 0.5;
    float rayon = sqrt(clamp(v, 0.0, 1.0)) * 0.72;
    return 1.0 - smoothstep(rayon - 0.08, rayon + 0.08, length(c));
  }

  void main() {
    vec4 s = texture(uTex, vUV);
    if (s.a <= 0.0) { finalColor = s; return; }
    vec3 c = s.rgb / max(s.a, 1e-6);
    vec2 px = vUV * uTaille - uTaille * 0.5;
    vec2 monde = uMondeO + uMondeA * px.x + uMondeB * px.y;
    vec2 g = monde / max(uPas, 0.0001);
    vec3 sortie;
    if (uMode > 1.5) {
      // NEWSPAPER : une seule trame, en niveaux de gris.
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      sortie = vec3(point(g, l));
    } else {
      // Trames COULEUR : les trois canaux sur des réseaux tournés, comme les
      // angles de trame d'une quadrichromie — sans quoi les trois points se
      // superposeraient exactement et la couleur ne se recomposerait pas.
      mat2 r15 = mat2(0.966, -0.259, 0.259, 0.966);
      mat2 r75 = mat2(0.259, -0.966, 0.966, 0.259);
      sortie = vec3(point(r15 * g, c.r), point(g, c.g), point(r75 * g, c.b));
    }
    /**
     * ⚠️ CE QUE CHAQUE PASSE FAIT DE L'ALPHA — la famille, en un endroit.
     *
     * L'alpha d'un calque n'est pas une décoration : c'est la SILHOUETTE que
     * les calques écrêtés du dessus prennent pour masque (le masque est copié
     * APRÈS la chaîne d'effets, T5). Les trois comportements de la vague :
     *
     *  - le FLOU (gaussien, mouvement, perspective) ÉLARGIT la silhouette — un
     *    bord flou déborde, donc le masque déborde avec lui ;
     *  - le BLOOM et l'ABERRATION la PRÉSERVENT — ils rendent l'alpha de
     *    l'original tel quel (au prix, pour le bloom, d'une lueur qui ne
     *    rayonne pas dans le vide : réserve écrite à sa passe) ;
     *  - la TRAME en Screen Print la PERFORE — hors des points, l'encre cède,
     *    donc le masque se troue.
     *
     * Conséquence assumée et écrite au dossier : un calque écrêté sur une base
     * tramée devient tramé aux points. C'est la cohérence du principe (le
     * masque suit la silhouette RENDUE, jamais une silhouette d'avant les
     * effets), et c'est une question de gate — « écrêter aux points : garder,
     * ou prendre le masque avant la trame ? » — pas une décision d'auteur.
     *
     * SCREEN PRINT : « le blanc traverse le fond » (handbook). C'est l'ALPHA
     * qui porte la différence, pas la couleur : hors des points, l'encre CÈDE
     * et laisse voir ce qu'il y a dessous, là où Full Color repose une couleur
     * pleine. Les deux modes ne peuvent donc pas se distinguer en ne touchant
     * qu'au RGB.
     *
     * ⚠️ Ma première écriture le faisait pourtant : un maximum entre la sortie
     * et zéro, sur des valeurs déjà positives — une branche MORTE, donc deux modes rendant
     * la même image sous deux noms différents. L'onglet annonçait un état que
     * le rendu ne produisait pas (leçon n°83), et rien ne l'aurait dit sans la
     * comparaison d'empreintes : un succès indiscernable d'un échec (n°64).
     */
    float couv = uMode > 0.5 && uMode < 1.5 ? max(sortie.r, max(sortie.g, sortie.b)) : 1.0;
    float aOut = s.a * couv;
    finalColor = vec4(clamp(sortie * aOut, 0.0, aOut), aOut);
  }
`

export class PasseTrame {
  private readonly mesh: Mesh<Geometry, Shader>
  private readonly racine = new Container()
  constructor() {
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    })
    const shader = Shader.from({
      gl: { vertex: VERTEX_SRC, fragment: TRAME_SRC },
      resources: {
        uTex: Texture.WHITE.source,
        trameUniforms: {
          uTaille: { value: new Float32Array([1, 1]), type: 'vec2<f32>' },
          uMondeO: { value: new Float32Array([0, 0]), type: 'vec2<f32>' },
          uMondeA: { value: new Float32Array([1, 0]), type: 'vec2<f32>' },
          uMondeB: { value: new Float32Array([0, 1]), type: 'vec2<f32>' },
          uPas: { value: 4, type: 'f32' },
          uMode: { value: 0, type: 'f32' },
        },
      },
    })
    this.mesh = new Mesh({ geometry, shader })
    this.mesh.blendMode = 'none'
    this.mesh.state.depthTest = false
    this.racine.addChild(this.mesh)
  }
  rendre(
    renderer: Renderer, src: TextureSource, cible: RenderTexture, w: number, h: number,
    repere: { ox: number; oy: number; ax: number; ay: number; bx: number; by: number },
    r: Record<string, number>,
  ): void {
    this.mesh.shader!.resources.uTex = src
    const u = (this.mesh.shader!.resources.trameUniforms as { uniforms: Record<string, Float32Array | number> })
      .uniforms as { uTaille: Float32Array; uMondeO: Float32Array; uMondeA: Float32Array; uMondeB: Float32Array; uPas: number; uMode: number }
    u.uTaille[0] = w; u.uTaille[1] = h
    u.uMondeO[0] = repere.ox; u.uMondeO[1] = repere.oy
    u.uMondeA[0] = repere.ax; u.uMondeA[1] = repere.ay
    u.uMondeB[0] = repere.bx; u.uMondeB[1] = repere.by
    u.uPas = Math.max(0.5, r.pas ?? 4)
    u.uMode = Math.max(0, Math.min(2, Math.round(r.mode ?? 0)))
    this.mesh.scale.set(cible.width, cible.height)
    renderer.render({ container: this.racine, target: cible, clear: true, clearColor: [0, 0, 0, 0] })
  }
}

// ═══════════════════ T8 — GLITCH ═══════════════════

/**
 * QUATRE TYPES DE CORRUPTION, vérifiés à la ligne au handbook :
 *  - **Artifact** : lignes horizontales éparses + blocs décalés (Amount = blocs,
 *    Block Size) ;
 *  - **Wave** : désalignement analogique — décalage horizontal ondulant
 *    (Amplitude = décalage horizontal, Frequency = décalage vertical) ;
 *  - **Signal** : lignes horizontales CONNECTÉES + blocs épars + léger offset ;
 *  - **Diverge** : artefact + aberration chromatique (Red / Green / Blue Shift).
 * Plus un **Zoom** commun aux quatre, qui change l'échelle du motif.
 *
 * ────────────────────── L'ALÉA EST DÉTERMINISTE, ET ANCRÉ ──────────────────
 *
 * Aucun appel à un générateur de hasard : le champ vient de `HASH_GLSL`, le même
 * que le bruit de la T6, évalué en coordonnées MONDE. Deux frames au même état
 * rendent donc la MÊME image — condition sans laquelle rien de tout ceci ne
 * serait mesurable, et sans laquelle un export ne rendrait pas ce que l'écran
 * montrait. Le prix est le même que pour le bruit : le motif est collé au
 * dessin, donc il grandit au zoom au lieu de rester à l'échelle de la vitre.
 */
const GLITCH_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 finalColor;
  uniform sampler2D uTex;
  uniform vec2 uTaille;
  uniform vec2 uMondeO;
  uniform vec2 uMondeA;
  uniform vec2 uMondeB;
  uniform float uType;    // 0 Artifact, 1 Wave, 2 Signal, 3 Diverge
  uniform float uAmount;  // 0..1
  uniform float uTaille2; // « Block Size » / Amplitude selon le type
  uniform float uFreq;    // Frequency (Wave) / densité des blocs
  uniform float uZoom;    // échelle commune du motif
${HASH_GLSL}

  /**
   * LE BORD DE L'ÉCRAN, et pourquoi on le laisse au sampler.
   *
   * Les déplacements vont jusqu'à ±0,12 en UV : près du bord, ils
   * échantillonnent HORS de la texture, et c'est le CLAMP-TO-EDGE (mode par
   * défaut de nos render targets) qui répond. C'est la bonne réponse des trois
   * possibles : un WRAP importerait le bord opposé de l'écran — de l'encre qui
   * n'a rien à faire là, et qui bougerait à chaque pan ; un bord NOIR creuserait
   * des bandes sombres franches le long des quatre côtés, qu'aucun réglage ne
   * rattrape. Le clamp étire le pixel du bord : visible si on cherche, mais
   * continu. Même limite que le flou de la T5, pour la même raison — un effet
   * d'écran ne peut pas aller chercher ce qui n'a pas été rendu.
   */
  void main() {
    vec2 px = vUV * uTaille - uTaille * 0.5;
    vec2 monde = uMondeO + uMondeA * px.x + uMondeB * px.y;
    // Le motif vit en MONDE, à l'échelle donnée par Zoom : c'est ce qui le colle
    // au dessin au lieu de le laisser nager sous lui.
    vec2 g = monde / max(uZoom, 0.01);
    float bande = floor(g.y / max(uTaille2, 0.05));
    float alea = hash(vec2(bande, 3.7));
    vec2 duv = vec2(0.0);
    vec4 c;
    if (uType < 0.5) {
      // ARTIFACT : quelques bandes tirées au sort partent en biais, et des
      // blocs se décalent horizontalement.
      float bloc = hash(vec2(bande, floor(g.x / max(uTaille2, 0.05))));
      float actif = step(1.0 - uAmount * 0.5, alea);
      duv.x = (bloc - 0.5) * actif * uAmount * 0.12;
      c = texture(uTex, vUV + duv);
    } else if (uType < 1.5) {
      // WAVE : décalage horizontal ONDULANT — pas de tirage, une sinusoïde,
      // c'est ce qui distingue un désalignement analogique d'une corruption.
      duv.x = sin(g.y * max(uFreq, 0.01)) * uAmount * 0.06;
      c = texture(uTex, vUV + duv);
    } else if (uType < 2.5) {
      // SIGNAL : bandes CONNECTÉES (le tirage varie lentement le long de y) +
      // un léger offset général.
      float lent = hash(vec2(floor(bande * 0.25), 11.0));
      float actif = step(1.0 - uAmount * 0.7, lent);
      duv.x = (hash(vec2(bande, 5.0)) - 0.5) * actif * uAmount * 0.08 + uAmount * 0.004;
      c = texture(uTex, vUV + duv);
    } else {
      // DIVERGE : artefact PLUS séparation chromatique — les trois plans
      // partent chacun de leur côté, ce qui est ce que le handbook décrit.
      float actif = step(1.0 - uAmount * 0.6, alea);
      float d = actif * uAmount * 0.05;
      vec2 dr = vec2(d, 0.0);
      vec2 dg = vec2(0.0, d * 0.35);
      vec2 db = vec2(-d, 0.0);
      vec4 base = texture(uTex, vUV);
      c = vec4(
        texture(uTex, vUV + dr).r,
        texture(uTex, vUV + dg).g,
        texture(uTex, vUV + db).b,
        base.a
      );
      c.rgb = clamp(c.rgb, 0.0, base.a);
    }
    finalColor = c;
  }
`

export class PasseGlitch {
  private readonly mesh: Mesh<Geometry, Shader>
  private readonly racine = new Container()
  constructor() {
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    })
    const shader = Shader.from({
      gl: { vertex: VERTEX_SRC, fragment: GLITCH_SRC },
      resources: {
        uTex: Texture.WHITE.source,
        glitchUniforms: {
          uTaille: { value: new Float32Array([1, 1]), type: 'vec2<f32>' },
          uMondeO: { value: new Float32Array([0, 0]), type: 'vec2<f32>' },
          uMondeA: { value: new Float32Array([1, 0]), type: 'vec2<f32>' },
          uMondeB: { value: new Float32Array([0, 1]), type: 'vec2<f32>' },
          uType: { value: 0, type: 'f32' },
          uAmount: { value: 0, type: 'f32' },
          uTaille2: { value: 4, type: 'f32' },
          uFreq: { value: 1, type: 'f32' },
          uZoom: { value: 8, type: 'f32' },
        },
      },
    })
    this.mesh = new Mesh({ geometry, shader })
    this.mesh.blendMode = 'none'
    this.mesh.state.depthTest = false
    this.racine.addChild(this.mesh)
  }
  rendre(
    renderer: Renderer, src: TextureSource, cible: RenderTexture, w: number, h: number,
    repere: { ox: number; oy: number; ax: number; ay: number; bx: number; by: number },
    r: Record<string, number>,
  ): void {
    this.mesh.shader!.resources.uTex = src
    const u = (this.mesh.shader!.resources.glitchUniforms as { uniforms: Record<string, Float32Array | number> })
      .uniforms as {
      uTaille: Float32Array; uMondeO: Float32Array; uMondeA: Float32Array; uMondeB: Float32Array
      uType: number; uAmount: number; uTaille2: number; uFreq: number; uZoom: number
    }
    u.uTaille[0] = w; u.uTaille[1] = h
    u.uMondeO[0] = repere.ox; u.uMondeO[1] = repere.oy
    u.uMondeA[0] = repere.ax; u.uMondeA[1] = repere.ay
    u.uMondeB[0] = repere.bx; u.uMondeB[1] = repere.by
    u.uType = Math.max(0, Math.min(3, Math.round(r.type ?? 0)))
    u.uAmount = Math.max(0, Math.min(1, (r.amount ?? 0) / 100))
    u.uTaille2 = Math.max(0.05, r.bloc ?? 4)
    u.uFreq = Math.max(0.01, r.freq ?? 1)
    u.uZoom = Math.max(0.01, r.zoom ?? 8)
    this.mesh.scale.set(cible.width, cible.height)
    renderer.render({ container: this.racine, target: cible, clear: true, clearColor: [0, 0, 0, 0] })
  }
}

// ═══════════════════ T9 — LE MASQUE (mode Pencil) ═══════════════════

/**
 * UN TRAIT DE MASQUE — la même matière que l'encre : une polyligne et un rayon.
 *
 * Pas un raster : sur un zoom qui court sur 10¹², une image cuite est fausse
 * partout ailleurs qu'à l'échelle où on l'a cuite. Des traits sont justes à
 * toute échelle par construction, et l'ardoise qu'on en tire est recalculée à
 * l'échelle de TRAVAIL — jamais persistée, jamais relue.
 *
 * `pts` est une suite plate `x, y, x, y…` en unités MONDE ; `r` le rayon, en
 * unités monde lui aussi. `retrait` marque un trait de GOMME de masque.
 */
export interface MasqueTrait {
  pts: number[]
  r: number
  retrait?: boolean
}

/**
 * SIGNATURE D'UN MASQUE — la SEULE écriture de « ces deux masques sont-ils le
 * même ? ».
 *
 * Elle vivait en deux exemplaires recopiés à l'identique : la fusion, dans
 * `LayerStack.masqueSignature`, et l'engagement d'un ajustement, dans
 * `memeMasque` de `main.ts` — ce dernier sous un commentaire qui invoquait la
 * leçon n°66 en la commettant. Deux formules pour une même question finissent
 * par ne plus répondre pareil, et celle-ci décide à la fois d'un REFUS DE
 * FUSION et d'un PAS D'ANNULATION : le jour où elles divergeraient, un calque
 * fusionnerait en mentant, ou un ⌘Z ne rendrait pas ce qu'il a pris.
 *
 * `null` et un masque VIDE rendent la même chaîne vide : « pas de masque » est
 * un seul état, quelle que soit la façon dont l'appelant le représente.
 */
export function signatureMasque(m: { traits: readonly MasqueTrait[]; inverse: boolean } | null): string {
  if (m === null || m.traits.length === 0) return ''
  return (m.inverse ? 'i|' : '') +
    m.traits.map((x) => (x.retrait === true ? 'g' : 'p') + x.r.toFixed(3) + ':' + x.pts.map((v) => v.toFixed(2)).join(',')).join(';')
}

const MASQUE_SRC = /* glsl */ `#version 300 es
  precision highp float;
  in vec2 vUV;
  out vec4 finalColor;
  uniform sampler2D uOrig;   // le calque AVANT ses effets
  uniform sampler2D uEffet;  // le calque APRÈS la chaîne d'effets
  uniform sampler2D uCouv;   // la couverture du masque (rouge = peint)
  uniform float uInverse;

  void main() {
    vec4 o = texture(uOrig, vUV);
    vec4 e = texture(uEffet, vUV);
    float c = texture(uCouv, vUV).r;
    if (uInverse > 0.5) c = 1.0 - c;
    // LE MASQUE MODULE LA CHAÎNE ENTIÈRE, une fois, et non chaque passe : un
    // masque vit par CALQUE, donc « les effets s'appliquent ici » se dit en
    // mélangeant le résultat de la chaîne avec l'original. Une modulation par
    // passe coûterait autant de lectures que de passes pour le même pixel.
    finalColor = mix(o, e, clamp(c, 0.0, 1.0));
  }
`

/** Mélange « avant » et « après » selon la couverture peinte. */
export class PasseMasque {
  private readonly mesh: Mesh<Geometry, Shader>
  private readonly racine = new Container()
  constructor() {
    const geometry = new Geometry({
      attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } },
      indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]),
    })
    const shader = Shader.from({
      gl: { vertex: VERTEX_SRC, fragment: MASQUE_SRC },
      resources: {
        uOrig: Texture.WHITE.source,
        uEffet: Texture.WHITE.source,
        uCouv: Texture.WHITE.source,
        masqueUniforms: { uInverse: { value: 0, type: 'f32' } },
      },
    })
    this.mesh = new Mesh({ geometry, shader })
    this.mesh.blendMode = 'none'
    this.mesh.state.depthTest = false
    this.racine.addChild(this.mesh)
  }
  rendre(
    renderer: Renderer, orig: TextureSource, effet: TextureSource, couv: TextureSource,
    cible: RenderTexture, inverse: boolean,
  ): void {
    this.mesh.shader!.resources.uOrig = orig
    this.mesh.shader!.resources.uEffet = effet
    this.mesh.shader!.resources.uCouv = couv
    ;(this.mesh.shader!.resources.masqueUniforms as { uniforms: { uInverse: number } }).uniforms.uInverse = inverse ? 1 : 0
    this.mesh.scale.set(cible.width, cible.height)
    renderer.render({ container: this.racine, target: cible, clear: true, clearColor: [0, 0, 0, 0] })
  }
}

/**
 * RAYON ÉCRAN au-delà duquel un disque de masque n'est plus un `circle` de Pixi
 * (~2,3·√(2r) sommets : 147 ici, 3 250 à 10⁶ px, une boucle sans fin à l'infini)
 * mais sa seule partie VISIBLE (`disqueBorne`). En deçà — tout masque vu à un
 * zoom ordinaire —, le disque d'avant, au bit.
 */
const RAYON_CERCLE_MAX_PX = 2048
/** Erreur de corde tolérée sur l'arc visible d'un grand disque, px écran — celle
 * du `circle` de Pixi qu'il remplace (~0,03 px) : à 0,25, le bord RECULAIT de
 * jusqu'à 0,22 px au franchissement de `rMax` (garde d'A53). */
const FLECHE_ARC_PX = 0.03
/** Plafond de sommets de l'arc visible d'un disque — ~136 au pire en 1280×800
 * (à `rp = rMax`, l'arc le plus ouvert), c'est la borne dure de la garde. */
const ARC_SOMMETS_MAX = 256
/** Tampon du quad rogné (≤ 8 sommets), recopié à la pose (Pixi garde la
 * référence du tableau qu'il reçoit). */
const quadRogne: number[] = []

/**
 * UN DISQUE DE MASQUE, SOUS LA GARDE DU TRACÉ (A53) — centre `(x, y)` et rayon
 * `rp` en px ÉCRAN de la cible (`[0, w] × [0, h]`). Quatre cas, par
 * l'emprise `rho` (le demi-diamètre de la fenêtre élargie de `TRACE_MARGE_PX`,
 * centrée sur C) et la distance `d` du centre du disque à C :
 *
 *  1. `rp ≤ rMax` et le centre dans la garde (`pointTracable`) → le `circle`
 *     d'avant, visible ou non : c'est tout masque vu à un zoom ordinaire, et ses
 *     appels restent ceux d'avant, au bit ;
 *  2. entièrement dehors (`d > rp + rho` — ce qui est le cas de tout disque de
 *     rayon `≤ rMax` dont le centre sort de la garde), ou non fini → rien ;
 *  3. la fenêtre entière dedans (`d + rho ≤ rp`) → un rectangle qui la couvre ;
 *  4. un grand disque dont le bord TRAVERSE la fenêtre → son arc visible et deux
 *     points intérieurs. L'arc balaie l'angle sous lequel le centre du disque
 *     VOIT le disque d'emprise (`asin(rho / d)`, et `d > rho` ici puisque
 *     `rp > 2·rho`) ; la corde intérieure est posée à `L ≥ 2·rho` sous le bord,
 *     plus profond que tout point de la fenêtre (`rp − d < rho`). Le polygone
 *     couvre donc exactement le disque DANS la fenêtre, et ses sommets restent à
 *     quelques `rho` de C quel que soit le zoom. Les points de l'arc s'écrivent
 *     depuis C, par la flèche `2·rp·sin²(φ/2)`, et jamais `centre + rp·u(θ)` :
 *     deux nombres de 10⁸ px qui s'annulent y perdraient le pixel.
 */
function disqueBorne(
  g: Graphics, x: number, y: number, rp: number, teinte: number,
  w: number, h: number, rho: number, rMax: number,
): void {
  if (rp <= rMax && pointTracable(x, y)) {
    g.circle(x, y, rp).fill(teinte)
    return
  }
  const vx = x - w / 2
  const vy = y - h / 2
  const d = Math.hypot(vx, vy)
  // Dehors, ou non fini. (Un disque de rayon `≤ rMax` arrive ici seulement si son
  // centre est hors garde, donc à plus de 10⁶ px : il est dehors.)
  if (!Number.isFinite(d) || !(d <= rp + rho) || rp <= rMax) return
  if (d + rho <= rp) {
    g.rect(-TRACE_MARGE_PX, -TRACE_MARGE_PX, w + 2 * TRACE_MARGE_PX, h + 2 * TRACE_MARGE_PX).fill(teinte)
    return
  }
  // `u` : du centre du disque VERS C ; `v` : sa normale.
  const ux = -vx / d
  const uy = -vy / d
  const e = rp - d // enfoncement de C sous le bord, |e| < rho
  const delta = Math.asin(Math.min(1, rho / d))
  const pas = 2 * Math.sqrt((2 * FLECHE_ARC_PX) / rp)
  const k = Math.min(ARC_SOMMETS_MAX, Math.max(2, Math.ceil((2 * delta) / pas)))
  const L = Math.min(3 * rho, rp)
  const pts: number[] = []
  for (let i = 0; i <= k; i++) {
    const phi = -delta + (2 * delta * i) / k
    const s = Math.sin(phi / 2)
    const a = e - 2 * rp * s * s // le long de u, depuis C
    const b = rp * Math.sin(phi) // le long de la normale
    pts.push(w / 2 + a * ux - b * uy, h / 2 + a * uy + b * ux)
  }
  // Les deux points intérieurs, à L sous les extrémités de l'arc (vers le centre
  // du disque, le long de leur rayon).
  for (const phi of [delta, -delta]) {
    const s = Math.sin(phi / 2)
    const a = e - 2 * rp * s * s - L * Math.cos(phi)
    const b = (rp - L) * Math.sin(phi)
    pts.push(w / 2 + a * ux - b * uy, h / 2 + a * uy + b * ux)
  }
  g.poly(pts).fill(teinte)
}

/**
 * RASTERISE les traits de masque en COUVERTURE, à l'échelle de la vue.
 *
 * Mini-tessellateur DÉLIBÉRÉ, et il faut dire pourquoi il ne réutilise pas
 * celui de l'encre : `tessellateStroke` produit un ruban destiné à être VU —
 * fuseaux d'extrémité, streamline, LOD, pression. Une couverture de masque n'a
 * besoin d'aucun des quatre : elle veut un disque à chaque point et un quad
 * entre deux points, ce qui tient en quarante lignes et ne peut pas dériver du
 * jour où le ruban de l'encre changera de forme. Le critère de qualité est
 * aussi tout autre — ici un demi-pixel de bord ne se voit pas, là il se voit.
 */
export class MasqueArdoise {
  private tex: RenderTexture | null = null
  private gfx = new Graphics()
  private conteneur = new Container()
  /**
   * Pose caméra et version du masque de la dernière rasterisation — l'ardoise
   * ne se refait QUE sur différence (patron du mémo du disque).
   *
   * ⚠️ LA POSE SE LIT SUR DEUX POINTS PROJETÉS, et c'est un correctif. Un seul
   * point — l'origine du monde — n'épingle que la TRANSLATION : à
   * `camera.x = y = 0` (l'état de départ, et celui qui suit chaque rebasage
   * d'origine flottante) il tombe au centre de la fenêtre QUEL QUE SOIT l'angle
   * du canevas. Tourner le dessin ne changeait donc rien de ce qui était
   * comparé, et le masque gardait son orientation pendant que l'encre tournait
   * dessous. Le mémo déclarait bien un champ `a`… que personne n'écrivait ni ne
   * lisait — un garde-fou en trompe-l'œil.
   *
   * Deux points donnent QUATRE nombres, qui épinglent les quatre degrés de
   * liberté (deux de translation, la rotation, l'échelle), et ils se DÉRIVENT
   * de la projection au lieu d'énumérer les champs de la caméra — qui en
   * gagnera un cinquième un jour (leçon n°51). `z` reste à côté d'eux, et ce
   * n'est pas une redondance gratuite : au dézoom extrême, `p1 − p0` devient si
   * petit devant `p0` qu'un changement d'échelle n'a plus de bit où s'inscrire,
   * alors que `echelle` le porte toujours exactement.
   */
  private memo = { x: 0, y: 0, x2: 0, y2: 0, z: 0, v: -1, w: 0, h: 0 }

  constructor() {
    this.conteneur.addChild(this.gfx)
  }

  /** La texture de couverture, rasterisée si besoin. `version` change à chaque
   * mutation du masque : c'est ce qui distingue « rien n'a bougé » de « la
   * caméra n'a pas bougé mais le masque, si ». */
  couverture(
    renderer: Renderer, traits: readonly MasqueTrait[], version: number,
    w: number, h: number, res: number,
    projeter: (wx: number, wy: number) => [number, number],
    echelle: number,
  ): TextureSource {
    if (this.tex === null) {
      this.tex = RenderTexture.create({ width: w, height: h, resolution: res, dynamic: true })
    } else if (this.tex.width !== w || this.tex.height !== h || this.tex.source.resolution !== res) {
      this.tex.resize(w, h, res)
    }
    const m = this.memo
    const p0 = projeter(0, 0)
    // L'image de l'unité MONDE en x : (p1 − p0) porte l'angle du canevas ET
    // l'échelle, que l'origine seule ne pouvait pas dire.
    const p1 = projeter(1, 0)
    if (
      m.v === version && m.x === p0[0] && m.y === p0[1] &&
      m.x2 === p1[0] && m.y2 === p1[1] && m.z === echelle && m.w === w && m.h === h
    ) {
      return this.tex.source
    }
    m.v = version; m.x = p0[0]; m.y = p0[1]; m.x2 = p1[0]; m.y2 = p1[1]; m.z = echelle; m.w = w; m.h = h
    const g = this.gfx
    g.clear()
    // LA GARDE DU TRACÉ (A53, `trace.ts`) : le rayon d'un disque est en px
    // ÉCRAN (`r` monde × `echelle`, le zoom de la projection) et il croît comme
    // le zoom — Pixi pose ~2,3·√(2r) sommets par disque, c'est ce qui faisait
    // +368 Mo et 1,5 s par frame à ×10⁶ (mesuré, 123 disques), et une boucle sans
    // fin au zoom infini. Chaque disque et chaque quad passent donc par la garde
    // (`disqueBorne`, `rognerPolygone`) ; un masque au zoom ordinaire garde ses
    // appels d'avant, au bit.
    const rho = Math.hypot(w, h) / 2 + TRACE_MARGE_PX
    const rMax = Math.max(RAYON_CERCLE_MAX_PX, 2 * rho)
    for (const t of traits) {
      const n = t.pts.length / 2
      if (n === 0) continue
      // Le retrait peint en NOIR : la couverture est un canal, et retirer y est
      // écrire zéro — pas effacer, ce qui laisserait passer le fond.
      const teinte = t.retrait === true ? 0x000000 : 0xffffff
      const rp = Math.max(0.75, t.r * echelle)
      let [px, py] = projeter(t.pts[0]!, t.pts[1]!)
      disqueBorne(g, px, py, rp, teinte, w, h, rho, rMax)
      for (let i = 1; i < n; i++) {
        const [cx, cy] = projeter(t.pts[i * 2]!, t.pts[i * 2 + 1]!)
        const dx = cx - px
        const dy = cy - py
        const len = Math.hypot(dx, dy)
        if (len > 1e-6) {
          const nx = (-dy / len) * rp
          const ny = (dx / len) * rp
          const q = [px + nx, py + ny, cx + nx, cy + ny, cx - nx, cy - ny, px - nx, py - ny]
          if (tousTracables(q, 4)) g.poly(q).fill(teinte)
          else if (rognerPolygone(q, 4, w, h, quadRogne) >= 3) g.poly(quadRogne.slice()).fill(teinte)
        }
        disqueBorne(g, cx, cy, rp, teinte, w, h, rho, rMax)
        px = cx
        py = cy
      }
    }
    renderer.render({ container: this.conteneur, target: this.tex, clear: true, clearColor: [0, 0, 0, 1] })
    return this.tex.source
  }
}
