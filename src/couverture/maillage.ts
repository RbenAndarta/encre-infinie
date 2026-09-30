import { Bounds, Buffer, BufferImageSource, BufferUsage, Geometry, GlProgram, Mesh, Shader, UniformGroup } from 'pixi.js'
import type { LigneCentraleVue } from '../tessellate'
import {
  type Cellules,
  type Elements,
  FLOTTANTS_PAR_CELLULE,
  FLOTTANTS_PAR_ELEMENT,
  LARGEUR_DONNEES,
  type LigneCentrale,
  type Lot,
  type Rect,
  type Rendu,
  type TraitEmpaquetable,
  boiteEmpreinte,
  construireCellules,
  decimer,
  empaqueter,
  empaqueterDans,
  nouveauxElements,
  nouvellesCellules,
  tailleCellule,
  tolerancesPour,
} from './modele'
import { ADRESSE, FONCTION_M } from './shader'

/**
 * LE TRAIT DOUX DANS PIXI (moteur de brosses, tranche D1) — l'enveloppe du
 * shader de couverture pour le moteur, le mesh qui la porte, et le constructeur
 * qui passe d'une ligne centrale à ce que le mesh charge.
 *
 * UN mesh par trait doux (le « sas » du § 6 ter : les tuiles de calque viendront
 * en D3′) — le trait VIF et le trait POSÉ sont des instances de la MÊME classe,
 * avec le MÊME shader, et le posé REPREND le mesh du vif au relâché (identité au
 * pixel par construction, spec § 3.5).
 *
 * Ce que Pixi impose, LU AU SOURCE de la 8.19 (leçon n°8) et non deviné :
 *  • uniformes du pipe synchronisés par NOM : `uProjectionMatrix`,
 *    `uWorldTransformMatrix`, `uWorldColorAlpha`, `uResolution` (groupe 100,
 *    `GlobalUniformSystem`), `uTransformMatrix`, `uColor` (groupe 101,
 *    `MeshPipe`) — `uColor` est la teinte × l'alpha du mesh, PRÉMULTIPLIÉE
 *    (`color32BitToUniform`) : c'est par elle que passe la couleur (A30 : aucune
 *    ressource par couleur) ;
 *  • instanciation : attribut `instance: true` (diviseur posé par
 *    `GlGeometrySystem`), nombre d'instances = `geometry.instanceCount`, et
 *    `getSize()` lit le PREMIER attribut — d'où `aCoin` en tête ;
 *  • texture de données : `BufferImageSource` RGBA32F, `nearest`, SANS mipmaps,
 *    et `alphaMode: 'no-premultiply-alpha'` — le défaut de Pixi est de
 *    prémultiplier à l'envoi (`UNPACK_PREMULTIPLY_ALPHA_WEBGL`), ce qui
 *    multiplierait chaque donnée par la quatrième composante de son texel ;
 *  • un Shader par mesh, le programme partagé (même architecture que les chunks
 *    et les meshes grainés), construit en UN seul site (`shaderCouverture`) :
 *    la fonction de synchronisation est mémorisée PAR PROGRAMME, générée depuis
 *    le premier shader lié.
 *
 * LA TAILLE D'UN PIXEL est calculée DANS le vertex, depuis les matrices de la
 * passe et `uResolution` (la taille EN PIXELS de la cible) : elle est donc juste
 * à l'écran, dans un render target de calque, dans une extraction et dans un
 * export, sans qu'aucun site ait à la pousser (la leçon n°137 portée au shader :
 * la cible mesurée est celle où l'on dessine, toujours).
 *
 * Aucun accent grave dans le GLSL : il vit dans un template literal (leçon
 * n°86).
 */

const VERTEX = /* glsl */ `#version 300 es
  precision highp float;
  precision highp int;
  precision highp sampler2D;

  in vec2 aCoin;
  in vec4 aCellule;
  in vec2 aListe;

  uniform sampler2D uDonnees;
  uniform mat3 uProjectionMatrix;
  uniform mat3 uWorldTransformMatrix;
  uniform vec4 uWorldColorAlpha;
  uniform vec2 uResolution;
  uniform mat3 uTransformMatrix;
  uniform vec4 uColor;
  // Profondeur du trait, convention des chunks (Chunk.depthFor(order)) ; 0 =
  // devant tout (le trait vif, le plus recent de son calque).
  uniform float uDepth;

  out highp vec2 vLocal;
  flat out ivec2 vListe;
  // (durete, accumulation, corde, plafond)
  flat out vec4 vRendu;
  // Taille d un pixel de la CIBLE en unites locales.
  flat out float vPixel;
  flat out vec4 vCouleur;
${ADRESSE}
  void main() {
    vec2 p = aCellule.xy + aCoin * aCellule.z;
    vLocal = p;
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(p, 1.0)).xy, uDepth, 1.0);
    // Pixels de la cible par unite locale, le long de x local : le clip est
    // [-1, 1] sur uResolution pixels. La transformation est une similitude
    // (rotation + echelle uniforme) : une direction suffit.
    vPixel = 1.0 / length(vec2(mvp[0][0], mvp[0][1]) * uResolution * 0.5);
    int s = 2 * int(aCellule.w);
    vec4 st0 = texelFetch(uDonnees, adresse(s), 0);
    vec4 st1 = texelFetch(uDonnees, adresse(s + 1), 0);
    vRendu = vec4(st1.xyz, st0.a);
    vCouleur = uColor * uWorldColorAlpha;
    vListe = ivec2(aListe);
  }
`

const FRAGMENT = /* glsl */ `#version 300 es
  precision highp float;
  precision highp int;
  precision highp sampler2D;

  uniform sampler2D uDonnees;
  uniform int uBaseElements;
  uniform int uBaseListes;

  in highp vec2 vLocal;
  flat in ivec2 vListe;
  flat in vec4 vRendu;
  flat in float vPixel;
  flat in vec4 vCouleur;

  out vec4 finalColor;
${ADRESSE}
${FONCTION_M}
  void main() {
    float M = couvertureM(vLocal, vListe, vRendu.x, vRendu.y, vRendu.z, vRendu.w, vPixel);
    // Couleur deja premultipliee (teinte x alpha) : l over premultiplie du pipe.
    finalColor = vCouleur * M;
  }
`

let programme: GlProgram | null = null

/**
 * LE SEUL SITE qui construit un shader de couverture (leçon n°8, et le même
 * contrat que `chunkShader`/`grainMeshShader` : mêmes ressources, même ordre,
 * pour tous). La texture de données et son style sous deux noms, comme la
 * texture de grain.
 */
function shaderCouverture(donnees: BufferImageSource, lot: UniformGroup): Shader {
  programme ??= GlProgram.from({ vertex: VERTEX, fragment: FRAGMENT })
  return new Shader({
    glProgram: programme,
    resources: {
      couvertureLot: lot,
      uDonnees: donnees,
      uDonneesSampler: donnees.style,
    },
  })
}

/**
 * Accumulation ENTRE passages d'un trait doux (spec § 3.2 et Q1) : 1 = le
 * « over » complet, un trait doux qui se recroise FONCE au croisement — le
 * Light Glaze de Procreate, défaut retenu par l'arbitrage du 30/09 (§ 6, Q1),
 * à trancher au ressenti. Constante du MODÈLE v1 et non réglage : un trait posé
 * ne porte pas cette valeur (elle viendra, optionnelle, avec le glacis de R4 —
 * absente = celle-ci).
 */
export const ACCUMULATION_V1 = 1

/**
 * PLAFOND D'ÉVALUATIONS du trait VIF, par frame (spec § 6 ter) : M évalué au
 * plus 30 M fois — Σ (K × pixels) sur ses cellules, comptées comme si toutes
 * étaient à l'écran (majorant). La TAILLE de l'Aérographe est bornée (course
 * d'usine, `tools.ts`) pour que ce plafond ne se franchisse que par un trait qui
 * repasse de nombreuses fois sur l'écran ; quand il l'est, le trait n'est ni
 * tronqué ni ralenti en silence : c'est DIT (`majVifDoux`, main.ts). Mesuré au
 * banc de charge (D1) : un trait vif qui couvre l'écran à dpr 2 coûte ~1,5 ms.
 */
export const PLAFOND_EVALUATIONS_VIF = 30e6

/**
 * PLAFOND DE CELLULES d'un trait (mémoire). Une cellule coûte 24 o d'instance
 * plus K entrées de liste ; sans plafond, un gros trait doux vu à ×100 se
 * paverait en centaines de milliers de cellules de 64 px. Au-delà, la taille de
 * cellule DOUBLE (puissance de 2, donc arêtes exactes) jusqu'à passer dessous :
 * la mémoire est bornée, le prix est un K plus grand par cellule — c'est-à-dire
 * du temps GPU, que le plafond d'évaluations borne et DIT (D1b).
 */
export const PLAFOND_CELLULES = 4096

/**
 * Aire (unités locales²) des capsules gonflées de `marge + taille/√2`, SOMMÉES —
 * une borne haute du nombre de cellules × taille² que `construireCellules`
 * émettra. Une passe sur les éléments, sans allocation. ⚠️ Une SOMME : les
 * recouvrements y comptent autant de fois qu'ils sont repassés — seule, elle
 * gonflait les cellules ×2 à ×6 sur tout trait qui se recroise (garde D1 :
 * gribouillis de 12 tours, taille 120 → 683 M évaluations au lieu de 109 M).
 * L'appelant la borne donc aussi par la BOÎTE de l'empreinte.
 */
function aireEmpreinte(el: Elements, gonfle: number): number {
  let aire = 0
  const d = el.d
  for (let j = 0; j < el.n; j++) {
    const b = j * FLOTTANTS_PAR_ELEMENT
    const r = Math.max(d[b + 4]!, d[b + 4]! + d[b + 5]!) + gonfle
    aire += (Math.hypot(d[b + 2]!, d[b + 3]!) + 2 * r) * 2 * r
  }
  return aire
}

/**
 * LE CONSTRUCTEUR d'un trait doux : ligne centrale → éléments décimés → cellules
 * disjointes → lot empaqueté. Ses tableaux sont RÉUTILISÉS d'un appel à l'autre
 * (le trait vif le rappelle à chaque frame, § 6 b : rien n'est alloué en régime
 * établi, hors croissance) ; le lot qu'il rend est le SIEN, et le mesh qui le
 * charge le référence (`MaillageCouverture.charger`) — d'où `ceder`, qui donne
 * le lot au posé et en recommence un neuf.
 *
 * UNITÉS (leçon n°50) : tout est en unités LOCALES du mesh — px de dessin
 * relatifs à l'origine (ou à l'ancre de loupe) du trait pour un posé, px CSS
 * relatifs au premier point pour le vif (qui a la même échelle au relâché).
 * `pixel` = taille d'un pixel de la CIBLE en unités locales : la tolérance de
 * décimation, la marge des listes et la taille de cellule en dérivent. Le
 * shader, lui, relit la taille du pixel dans ses matrices à chaque frame.
 */
export class ConstructeurCouverture {
  elements: Elements = nouveauxElements(256)
  cellules: Cellules = nouvellesCellules(256)
  lot: Lot = empaqueter([])
  /** Boîte de l'empreinte construite (cellules comprises), unités locales. */
  readonly bornes: Rect = { x0: 0, y0: 0, x1: 0, y1: 0 }
  /** Évaluations de M si toute l'empreinte était à l'écran : Σ K × aire des cellules en pixels. */
  evaluations = 0
  private readonly rendu: Rendu = { durete: 1, plafond: 1, accumulation: ACCUMULATION_V1 }
  private readonly trait: TraitEmpaquetable = {
    elements: this.elements,
    cellules: this.cellules,
    rendu: this.rendu,
    // La couleur passe par la TEINTE du mesh (`uColor`) : le style porte du blanc.
    couleur: [1, 1, 1],
  }
  private readonly traits: TraitEmpaquetable[] = [this.trait]
  private readonly ligne: { n: number; x: Float32Array; y: Float32Array; r: Float32Array; o: Float32Array | null } = {
    n: 0,
    x: new Float32Array(0),
    y: new Float32Array(0),
    r: new Float32Array(0),
    o: null,
  }

  /**
   * Construit le trait depuis sa ligne centrale (`ligneCentraleDans`) et rend le
   * nombre de cellules (0 = rien à dessiner). `diametre` : le diamètre NOMINAL de
   * la brosse en unités locales (taille × échelle de rayon — une constante du
   * trait, cf. `tolerancesPour`). `clip` (unités locales, ou null) : seules les
   * cellules qui le touchent sont construites.
   */
  construire(vue: LigneCentraleVue, pixel: number, diametre: number, durete: number, plafond: number, clip: Rect | null): number {
    const l: LigneCentrale = this.ligne
    this.ligne.n = vue.n
    this.ligne.x = vue.x
    this.ligne.y = vue.y
    this.ligne.r = vue.r
    // L'opacité par sous-point (D2), ou `null` = 1 partout : `decimer` la garde
    // dans sa tolérance (1/128) et l'émet aux deux bouts de chaque élément.
    this.ligne.o = vue.o
    this.rendu.durete = durete
    this.rendu.plafond = plafond
    decimer(l, tolerancesPour(pixel, diametre), this.elements)
    // Marge des listes : DEUX pixels et non un. Le mesh n'est reconstruit qu'à
    // ×1,35 de dérive de zoom (`retessVisible`) ; un pixel dont le centre est à
    // un demi-pixel (√½ en diagonale) hors de la cellule doit encore y trouver
    // tous ses éléments quand le pixel a grandi de 35 %.
    const marge = 2 * pixel
    let taille = tailleCellule(this.elements, pixel)
    // Sous une fenêtre (loupe, zoom profond), seules les cellules qui la touchent
    // naissent : c'est son aire qui borne le compte, pas celle du trait entier —
    // sinon, à ×10⁶, le trait « pèserait » des millions de cellules et la taille
    // doublerait jusqu'à des cellules plus grandes que l'écran (K explose).
    //
    // Et la BOÎTE de l'empreinte gonflée de la même marge : la somme des
    // capsules compte n fois une zone repassée n fois (cf. `aireEmpreinte`) ;
    // la vraie aire de l'union est sous les deux.
    const bo = boiteEmpreinte(this.elements)
    for (;;) {
      const g = marge + taille * Math.SQRT1_2
      const aireClip = clip === null ? Infinity : (clip.x1 - clip.x0 + 2 * taille) * (clip.y1 - clip.y0 + 2 * taille)
      const aireBoite = bo === null ? 0 : (bo.x1 - bo.x0 + 2 * g) * (bo.y1 - bo.y0 + 2 * g)
      if (Math.min(aireEmpreinte(this.elements, g), aireBoite, aireClip) / (taille * taille) <= PLAFOND_CELLULES) break
      taille *= 2
    }
    construireCellules(this.elements, taille, marge, clip, this.cellules)
    const c = this.cellules
    const px2 = (taille / pixel) * (taille / pixel)
    let ev = 0
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (let i = 0; i < c.n; i++) {
      ev += c.k[i]! * px2
      const cx = c.cx[i]! * taille
      const cy = c.cy[i]! * taille
      if (cx < x0) x0 = cx
      if (cy < y0) y0 = cy
      if (cx + taille > x1) x1 = cx + taille
      if (cy + taille > y1) y1 = cy + taille
    }
    this.evaluations = ev
    this.bornes.x0 = x0
    this.bornes.y0 = y0
    this.bornes.x1 = x1
    this.bornes.y1 = y1
    empaqueterDans(this.traits, this.lot)
    return c.n
  }

  /**
   * Le lot construit PART avec le mesh qui l'a chargé (le posé reprend le mesh
   * du vif) : on en recommence un neuf, pour que la frame suivante n'écrive pas
   * dans les tableaux qu'une texture posée référence encore (Pixi les relit à
   * la restauration d'un contexte perdu — leçon n°167).
   */
  ceder(): void {
    this.lot = empaqueter([])
  }
}

/**
 * LE MESH D'UN TRAIT DOUX : un quad par cellule (instancié), une texture de
 * données, le shader de couverture. Vif ou posé, c'est la même classe.
 *
 * Profondeur : `depthTest` VRAI et `depthMask` FAUX (spec § 3.2, « test de
 * profondeur SANS écriture ») — un trait plus récent (opaque, gomme) le rejette
 * là où il a écrit la sienne, et lui ne grave rien : ses cellules sont des
 * carrés dont les coins ont M = 0, ils ne doivent rien masquer.
 */
export class MaillageCouverture extends Mesh<Geometry, Shader> {
  private readonly instances: Buffer
  private readonly donnees: BufferImageSource
  private readonly lotU: UniformGroup
  private readonly bornesLocales = new Bounds()
  /** Lot actuellement chargé (ses tableaux sont la ressource de la texture). */
  lot: Lot | null = null
  /** Évaluations de M estimées pour ce trait (cf. `ConstructeurCouverture`). */
  evaluations = 0

  constructor() {
    const coins = new Buffer({ data: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), usage: BufferUsage.VERTEX })
    const instances = new Buffer({
      data: new Float32Array(FLOTTANTS_PAR_CELLULE),
      usage: BufferUsage.VERTEX | BufferUsage.COPY_DST,
    })
    const geometry = new Geometry({
      attributes: {
        // EN TÊTE : `Geometry.getSize()` compte les sommets sur le premier attribut.
        aCoin: { buffer: coins, format: 'float32x2' },
        aCellule: { buffer: instances, format: 'float32x4', stride: FLOTTANTS_PAR_CELLULE * 4, offset: 0, instance: true },
        aListe: { buffer: instances, format: 'float32x2', stride: FLOTTANTS_PAR_CELLULE * 4, offset: 16, instance: true },
      },
      topology: 'triangle-strip',
      instanceCount: 0,
    })
    const donnees = new BufferImageSource({
      resource: new Float32Array(LARGEUR_DONNEES * 4),
      width: LARGEUR_DONNEES,
      height: 1,
      format: 'rgba32float',
      alphaMode: 'no-premultiply-alpha',
      scaleMode: 'nearest',
      addressMode: 'clamp-to-edge',
      autoGenerateMipmaps: false,
    })
    const lotU = new UniformGroup({
      uBaseElements: { value: 0, type: 'i32' },
      uBaseListes: { value: 0, type: 'i32' },
      uDepth: { value: 0, type: 'f32' },
    })
    super({ geometry, shader: shaderCouverture(donnees, lotU) })
    this.instances = instances
    this.donnees = donnees
    this.lotU = lotU
    this.state.depthTest = true
    this.state.depthMask = false
  }

  /**
   * Charge un lot construit : instances, texture de données, bases, boîte.
   * Le lot est RÉFÉRENCÉ (pas copié) : son propriétaire ne doit plus l'écrire
   * (cf. `ConstructeurCouverture.ceder`), sauf le vif qui le recharge aussitôt.
   */
  charger(lot: Lot, bornes: Rect, evaluations: number): void {
    this.lot = lot
    this.evaluations = evaluations
    const n = lot.nCellules
    this.instances.data = lot.instances.subarray(0, n * FLOTTANTS_PAR_CELLULE)
    this.geometry.instanceCount = n
    const u = this.lotU.uniforms as { uBaseElements: number; uBaseListes: number }
    u.uBaseElements = lot.baseElements
    u.uBaseListes = lot.baseListes
    // La texture suit le lot : même hauteur, ou plus grande tant que le tableau
    // de données la couvre (le vif ne réalloue pas à chaque frame). Pixi relit
    // `resource` sur toute sa hauteur : il faut qu'elle y soit. Elle grandit
    // ×2 comme le tableau (`empaqueterDans`), bornée par lui : une hauteur à la
    // ligne près réallouait la texture à chaque frame de croissance du vif.
    const src = this.donnees
    src.resource = lot.donnees
    const h = src.pixelHeight
    const capacite = lot.donnees.length / (LARGEUR_DONNEES * 4)
    if (lot.lignes > h || capacite < h) src.resize(LARGEUR_DONNEES, Math.min(capacite, Math.max(lot.lignes, 2 * h)))
    else src.update()
    const b = this.bornesLocales
    b.minX = bornes.x0
    b.minY = bornes.y0
    b.maxX = bornes.x1
    b.maxY = bornes.y1
    this.onViewUpdate()
  }

  /** Profondeur du trait (convention `Chunk.depthFor`), ou 0 = devant tout. */
  set profondeur(d: number) {
    ;(this.lotU.uniforms as { uDepth: number }).uDepth = d
  }

  /**
   * Le lot du VIF, cédé au posé (`transfertDoux`), porte la marge de croissance
   * ×2 (`empaqueterDans`) : il est ROGNÉ à sa taille utile, pour que chaque trait
   * posé ne retienne que ce qu'il dessine. Même contenu, donc même image
   * (identité vif → posé) ; une recopie et un téléversement, au relâché.
   */
  rogner(): void {
    const lot = this.lot
    if (lot === null) return
    const nD = lot.lignes * LARGEUR_DONNEES * 4
    const nI = lot.nCellules * FLOTTANTS_PAR_CELLULE
    if (lot.donnees.length === nD && lot.instances.length === nI) return
    lot.donnees = lot.donnees.slice(0, nD)
    lot.instances = lot.instances.slice(0, nI)
    const b = this.bornesLocales
    this.charger(lot, { x0: b.minX, y0: b.minY, x1: b.maxX, y1: b.maxY }, this.evaluations)
  }

  /** Les bornes locales sont celles des CELLULES : il n'y a pas d'`aPosition`. */
  override get bounds(): Bounds {
    return this.bornesLocales
  }

  /**
   * Tout ce que ce mesh possède : shader (le programme reste, partagé), buffers,
   * texture. `Shader.destroy` est idempotent — `detruireMeshGrain` (main.ts) le
   * rappelle après nous sans dommage.
   */
  override destroy(): void {
    // IDEMPOTENT : un calque supprimé détruit ses enfants (`root.destroy({
    // children: true })`), puis le démontage du trait rappelle `destroy` — la
    // géométrie serait alors déjà partie.
    if (this.destroyed) return
    const geometry = this.geometry
    const shader = this.shader
    super.destroy()
    shader?.destroy()
    geometry.destroy(true)
    this.donnees.destroy()
  }
}
