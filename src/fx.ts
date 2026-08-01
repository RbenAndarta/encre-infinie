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
    // 2. LE FLOU, séparable : H puis V, au niveau réduit.
    const [hh, vv] = niveaux === 0
      ? [this.pleinB!, this.pleinA!]
      : [this.paire(niveaux).b, this.paire(niveaux).a]
    const lw = Math.max(1, Math.round(w / 2 ** niveaux)) * res
    const lh = Math.max(1, Math.round(h / 2 ** niveaux)) * res
    this.rendre(renderer, source, hh, 1 / lw, 0, r)
    this.rendre(renderer, hh.source, vv, 0, 1 / lh, r)
    passes += 2
    // 3. RÉ-ÉTALEMENT en chaîne, ×2 par palier. Un seul étirement ×2^n
    //    donnerait les facettes bilinéaires classiques des flous « en blocs » :
    //    chaque palier, lui, reconstruit un signal déjà lissé sur au moins
    //    `RAYON_CIBLE` texels, régime où le bilinéaire ne se voit pas.
    let sortie: RenderTexture = vv
    for (let k = niveaux - 1; k >= 1; k--) {
      const cible = this.paire(k).b
      this.rendre(renderer, sortie.source, cible, 0, 0, 0)
      sortie = cible
      passes++
    }
    if (niveaux >= 1) {
      this.rendre(renderer, sortie.source, this.pleinA!, 0, 0, 0)
      sortie = this.pleinA!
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
