import { Container, Geometry, Mesh, RenderTexture, Shader, Texture, type Renderer, type TextureSource } from 'pixi.js'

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
  return true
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
  if (passe === 'flou') return `flou gaussien ${v('rayon')} u`
  if (passe === 'motion') return `flou de mouvement ${v('longueur')} u à ${v('angle')}°`
  if (passe === 'sharpen') return `netteté ${v('intensite')} %`
  if (passe === 'noise') return `bruit ${v('intensite')} %`
  if (passe === 'bloom') return `lueur ${v('burn')} % (taille ${v('size')} u)`
  if (passe === 'chroma') return `aberration ${v('amount')} %`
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

  float hash(vec2 p) {
    // Hachage entier-flottant classique : pas de texture, donc pas de période.
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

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
