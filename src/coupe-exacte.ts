import { Matrix, RenderContainer, type Container, type Renderer } from 'pixi.js'
import { encadrer, leverStencil, marqueursInertes } from './stencilere'
import { ORDER_UNIT } from './order'
import type { RegionTrait } from './types'

/**
 * LA COUPE EXACTE, TRANCHE 1 — LE RENDU D'UN MORCEAU À RÉGION PAR LE STENCIL
 * (`docs/conception-coupe-exacte.md` § 3-5, § 13 R4, § 14 ; drapeau `?coupe=exacte`).
 *
 * Un morceau à région porte la recette INTACTE de son parent (mêmes points, même
 * brosse, même tessellation) et un pochoir (`RegionTrait`). Il vit sur un MESH
 * INDIVIDUEL, rangé à son `order` comme une loupe ou un verrou (`rangerMesh`), et
 * ce mesh est ENCADRÉ par deux marqueurs frères (`encadrer`, le patron B3 de
 * `stencilere.ts`) :
 *  - AVANT : le contour de la région est écrit dans le stencil (éventail de
 *    triangles en INVERT sur un bit : la parité = le remplissage pair-impair, juste
 *    pour un lasso qui se recoupe), puis le test est posé pour le mesh ;
 *  - APRÈS : le bit est remis à zéro sur l'emprise de l'éventail, et le stencil
 *    est rendu NEUTRE (`leverStencil`) — c'est l'état de tout calque sans plancher
 *    de verrou, le seul où un morceau à région peut naître (option B ci-dessous).
 * Le stencil est testé PAR ÉCHANTILLON MSAA : le bord coupé est anticrénelé comme un
 * bord de trait (mesuré par Codex : 0 pixel de différence, § 12).
 *
 * ═══ LE PROTOCOLE DE BITS RÉEL (06/11) — PAS CELUI DU § 13 ═══
 *
 * Le § 13 réservait BASE=1, PROPRE=2, slots 4-32, parité 64, accumulateur 128. Il est
 * PÉRIMÉ depuis A62 B4 : l'octet est déjà pris, deux fois.
 *  - CIBLE DE CALQUE (RT MSAA×4 + depth + stencil de `layers.ts`, et le backbuffer en
 *    chemin direct, qui a lui aussi son stencil — `GlContextSystem`, `stencil: true`) :
 *    SEULS les calques qui portent un PLANCHER DE VERROU y écrivent, et sur l'octet
 *    ENTIER (rang d'ère en REPLACE sous masque 0xff, test LEQUAL — `marqueurStencil`).
 *    Tout autre calque laisse l'octet à zéro.
 *  - TUILE (champ lointain, `tiles.ts`) : `BIT_BASE` = 0x80 et l'étiquette d'ère sur
 *    les 7 bits bas (`MASQUE_ERE` = 0x7f). Les morceaux à région n'y entrent PAS en
 *    tranche 1 (`appendStroke` les écarte) : ils restent sur leur mesh, par-dessus.
 * D'où la règle de la tranche 1 (décision du lead, option B) : un morceau à région
 * ne naît QUE dans un calque SANS plancher de verrou — ailleurs, repli nommé vers le
 * morceau classique (sonde `replisVerrou`). Dans ces calques-là, ce module prend :
 *   BIT_REGION = 0x40 — la parité du contour, écrite AVANT le mesh et remise à zéro
 *   APRÈS : entre deux morceaux, l'octet est rendu tel qu'il était.
 * Un seul bit suffit à la tranche 1 (une région par morceau, un morceau à la fois).
 * DETTE (tranche 4, avec les tuiles) : le partage de l'octet avec les ères — réduire
 * leurs étiquettes (A) ou une passe séparée (C) — et les slots LRU du § 13.
 *
 * ═══ CE QUE LE MARQUEUR TOUCHE À GL, ET CE QU'IL REND ═══
 *
 * Il dessine l'éventail avec SON programme et SON tampon, en GL brut (comme
 * `stencilere`, qui pose l'état de stencil en GL brut). Pixi garde en cache le
 * programme, le VAO, le tampon lié, le masque de couleur, la profondeur, le
 * culling : le marqueur LIT chacun avant et le REND après, si bien que le cache de
 * Pixi reste vrai. Le batch est déjà rompu devant un `RenderContainer`
 * (`CustomRenderPipe`).
 *
 * ⚠️ UNE CIBLE SANS STENCIL (un rendu qu'on n'aurait pas prévu) : le test serait
 * ignoré et le mesh dessinerait le PARENT ENTIER — l'encre fantôme (n°48). Le
 * marqueur le détecte (`STENCIL_BITS`) et éteint alors la couleur du mesh : le
 * morceau n'est PAS dessiné, et c'est compté (`sansStencil`). Toutes les cibles
 * connues en ont un : RT de calque, backbuffer, extraction des vignettes, export PNG.
 *
 * Hors chemin pointeur→pixel : un morceau à région n'existe qu'après une coupe, et
 * son coût est de trois éventails par frame où il est visible (pas de tessellation).
 */

export const BIT_REGION = 0x40

/** Sonde (`__encre.regions()`) : ce que le rendu des régions a réellement fait. */
export const sondeRegions = {
  /** Passages d'un marqueur AVANT (une fois par morceau dessiné et par passe). */
  dessines: 0,
  /** Passages où la cible n'avait pas de stencil : morceau éteint, jamais fantôme. */
  sansStencil: 0,
  /** Programme GL (re)construit — 1 au premier rendu, +1 par perte de contexte. */
  programmes: 0,
  /** La dernière cible sans stencil rencontrée (taille, écran ou non) — pour la nommer. */
  cibleSansStencil: '',
  /** Paires d'aperçu non frères (`encadrerPaire`) : éteintes, jamais fantômes. */
  pairesOrphelines: 0,
}

/**
 * SABOTAGE DE BANC (contre-preuve, `__encre.regionsSabotage`) : `sans-test` dessine
 * le mesh SANS le test de région — chaque morceau montre alors le parent entier, et
 * `banc:a39-moteur` en coupe exacte DOIT rougir. Hors production.
 */
export const sabotageRegions = {
  sansTest: false,
  /** Lève UNE exception dans le marqueur AVANT d'un morceau « dedans », état de test
   * posé — la frame suivante doit être rendue (filet `prerender` de `main.ts`). */
  exceptionUneFois: false,
  /** Coupe le filet `prerender` : contre-preuve du précédent. */
  sansFilet: false,
}

const VS = `#version 300 es
in vec2 aPos;
uniform mat3 uM;
void main() {
  vec3 p = uM * vec3(aPos, 1.0);
  gl_Position = vec4(p.xy, 0.0, 1.0);
}`
const FS = `#version 300 es
precision mediump float;
out vec4 o;
void main() { o = vec4(0.0); }`

interface Prog {
  prog: WebGLProgram
  uM: WebGLUniformLocation
  aPos: number
  /** La génération de contexte qui l'a créé (cf. `generation`). */
  gen: number
}
const progs = new WeakMap<WebGL2RenderingContext, Prog>()

/**
 * LA GÉNÉRATION DU CONTEXTE, sans aller-retour GPU. `gl.isProgram`/`isVertexArray`
 * sont des appels SYNCHRONES vers le processus GPU de Chrome (mesuré, headless : la
 * version qui les appelait coûtait ~1 ms par morceau et par passe). Une perte de
 * contexte (A30) se voit par `isContextLost()`, lu côté client : la première passe
 * qui la voit passée change la génération, et tout ce qui avait été créé avant est
 * reconstruit.
 */
let generation = 0
let perduVu = false
function suivreContexte(gl: WebGL2RenderingContext): boolean {
  if (gl.isContextLost()) {
    perduVu = true
    return false
  }
  if (perduVu) {
    perduVu = false
    generation++
  }
  return true
}

function programme(gl: WebGL2RenderingContext): Prog | null {
  const p = progs.get(gl)
  if (p !== undefined && p.gen === generation) return p
  const sh = (t: number, src: string): WebGLShader | null => {
    const s = gl.createShader(t)
    if (s === null) return null
    gl.shaderSource(s, src)
    gl.compileShader(s)
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null
  }
  const v = sh(gl.VERTEX_SHADER, VS)
  const f = sh(gl.FRAGMENT_SHADER, FS)
  const prog = gl.createProgram()
  if (v === null || f === null || prog === null) return null
  gl.attachShader(prog, v)
  gl.attachShader(prog, f)
  gl.linkProgram(prog)
  gl.deleteShader(v)
  gl.deleteShader(f)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  const uM = gl.getUniformLocation(prog, 'uM')
  if (uM === null) return null
  sondeRegions.programmes++
  const r = { prog, uM, aPos: gl.getAttribLocation(prog, 'aPos'), gen: generation }
  progs.set(gl, r)
  return r
}

/** Le tampon de l'éventail d'un CONTOUR, par contexte. Indexé par `region.poly`,
 * que les deux morceaux d'une coupe PARTAGENT : un seul tampon par coupe. Libéré
 * quand le contour est oublié — et seulement s'il appartient au contexte COURANT
 * (un objet d'un contexte perdu ne se supprime pas : « object does not belong to
 * this context »). */
interface Eventail {
  gl: WebGL2RenderingContext
  vao: WebGLVertexArrayObject
  vbo: WebGLBuffer
  n: number
  gen: number
}
const eventails = new WeakMap<Float32Array, Eventail>()
const liberation = new FinalizationRegistry<{ gl: WebGL2RenderingContext; vao: WebGLVertexArrayObject; vbo: WebGLBuffer; gen: number }>(
  (e) => {
    if (e.gen !== generation || e.gl.isContextLost()) return
    e.gl.deleteVertexArray(e.vao)
    e.gl.deleteBuffer(e.vbo)
  },
)

/**
 * LE CONTEXTE A ÉTÉ RESTAURÉ (A30) — appelé par le `webglcontextrestored` de
 * `main.ts`. Sans lui, la génération n'avançait que si un marqueur VOYAIT la perte :
 * une perte vécue hors de toute passe laissait un programme et des VAO morts en
 * cache, et le morceau « dehors » montrait le parent entier (garde 1a, n°7).
 */
export function regionsContexteRestaure(): void {
  generation++
  perduVu = false
}

function eventail(gl: WebGL2RenderingContext, p: Prog, region: RegionTrait): Eventail | null {
  const e = eventails.get(region.poly)
  if (e !== undefined && e.gl === gl && e.gen === generation) return e
  const vao = gl.createVertexArray()
  const vbo = gl.createBuffer()
  if (vao === null || vbo === null) return null
  // Liaisons LUES puis RENDUES : le VAO et le tampon courants sont ceux de Pixi.
  const vaoAvant = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null
  const vboAvant = gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
  gl.bufferData(gl.ARRAY_BUFFER, region.poly, gl.STATIC_DRAW)
  gl.enableVertexAttribArray(p.aPos)
  gl.vertexAttribPointer(p.aPos, 2, gl.FLOAT, false, 0, 0)
  gl.bindVertexArray(vaoAvant)
  gl.bindBuffer(gl.ARRAY_BUFFER, vboAvant)
  const r = { gl, vao, vbo, n: region.poly.length / 2, gen: generation }
  eventails.set(region.poly, r)
  liberation.register(region.poly, { gl, vao, vbo, gen: generation })
  return r
}

/**
 * LE STENCIL D'UNE CIBLE : en a-t-elle un ? Lu UNE fois par framebuffer — APRÈS
 * `ensureDepthStencil` (cf. le marqueur AVANT), si bien qu'un 0 n'est jamais
 * mémorisé pour une cible qui peut en recevoir un. `STENCIL_BITS` est un aller-retour
 * GPU. `null` = le framebuffer par défaut (l'écran), rangé à part.
 */
const bitsParCible = new WeakMap<WebGLFramebuffer, number>()
let bitsEcran = -1
let bitsGen = -1
function aUnStencil(gl: WebGL2RenderingContext): boolean {
  if (bitsGen !== generation) {
    bitsEcran = -1
    bitsGen = generation
  }
  const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
  if (fb === null) {
    if (bitsEcran < 0) bitsEcran = gl.getParameter(gl.STENCIL_BITS) as number
    return bitsEcran > 0
  }
  let b = bitsParCible.get(fb)
  if (b === undefined) {
    b = gl.getParameter(gl.STENCIL_BITS) as number
    if (b > 0) bitsParCible.set(fb, b)
  }
  return b > 0
}

const M_TOTALE = new Matrix()
const M_MONDE = new Matrix()
const UM = new Float32Array(9)

/** L'état GL que les éventails changent, lu avant et rendu après (cache de Pixi
 * intact). UNE sauvegarde par marqueur, quel que soit le nombre d'éventails. */
const etat = {
  prog: null as WebGLProgram | null,
  vao: null as WebGLVertexArrayObject | null,
  /** Le masque de couleur en 4 bits (r, g, b, a) — sans tableau alloué par frame. */
  masque: 0b1111,
  depthTest: false,
  depthMask: true,
  cull: false,
}

/**
 * Le masque de couleur COURANT, en 4 bits — lu dans le VRAI état GL.
 *
 * ⚠️ PAS DANS LE CACHE DE PIXI (garde 1a, passe 2, bloquant B) : la passe restreinte
 * d'un calque à plancher d'écrêtage (A62 B7, `marqueCouleur` de `layers.ts`) écrit
 * `gl.colorMask` DIRECTEMENT pour éteindre une ère ; le cache de Pixi croit encore le
 * masque plein, et le « rendre » rallumait l'ère éteinte (l'écrêté débordait).
 * `getParameter(COLOR_WRITEMASK)` rend un tableau NEUF — une petite allocation
 * NOMMÉE, une fois par marqueur et seulement sous le drapeau `?coupe=exacte`
 * (l'API ne permet pas de la réutiliser) ; le chemin hors drapeau n'y passe jamais.
 */
function masqueCourant(gl: WebGL2RenderingContext): number {
  const m = gl.getParameter(gl.COLOR_WRITEMASK) as boolean[]
  return (m[0] ? 1 : 0) | (m[1] ? 2 : 0) | (m[2] ? 4 : 0) | (m[3] ? 8 : 0)
}
function poserMasque(gl: WebGL2RenderingContext, m: number): void {
  gl.colorMask((m & 1) !== 0, (m & 2) !== 0, (m & 4) !== 0, (m & 8) !== 0)
}

function sauver(gl: WebGL2RenderingContext): void {
  etat.prog = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null
  etat.vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null
  etat.masque = masqueCourant(gl)
  etat.depthTest = gl.isEnabled(gl.DEPTH_TEST)
  etat.depthMask = gl.getParameter(gl.DEPTH_WRITEMASK) as boolean
  etat.cull = gl.isEnabled(gl.CULL_FACE)
}

function rendre(gl: WebGL2RenderingContext): void {
  gl.useProgram(etat.prog)
  gl.bindVertexArray(etat.vao)
  poserMasque(gl, etat.masque)
  if (etat.depthTest) gl.enable(gl.DEPTH_TEST)
  gl.depthMask(etat.depthMask)
  if (etat.cull) gl.enable(gl.CULL_FACE)
}

/**
 * Prépare le dessin des éventails de la région : programme, matrice, VAO, couleur et
 * profondeur éteintes. La matrice est celle du MESH du morceau : projection × monde
 * du groupe de rendu (décalage compris) × `groupTransform` du mesh — exactement ce
 * que son shader applique à ses sommets, si bien que le contour tombe sur l'encre au
 * sous-pixel près. Rend le nombre de sommets, ou 0 si rien n'est dessinable.
 */
function preparerEventail(gl: WebGL2RenderingContext, r: Renderer, mesh: Container, region: RegionTrait): number {
  const p = programme(gl)
  if (p === null) return 0
  const e = eventail(gl, p, region)
  if (e === null || e.n < 3) return 0
  const g = (r as unknown as {
    globalUniforms: { globalUniformData: { projectionMatrix: Matrix; worldTransformMatrix: Matrix; offset: { x: number; y: number } } }
  }).globalUniforms.globalUniformData
  M_MONDE.copyFrom(g.worldTransformMatrix)
  M_MONDE.tx -= g.offset.x
  M_MONDE.ty -= g.offset.y
  M_TOTALE.copyFrom(g.projectionMatrix).append(M_MONDE).append(mesh.groupTransform)
  UM[0] = M_TOTALE.a
  UM[1] = M_TOTALE.b
  UM[2] = 0
  UM[3] = M_TOTALE.c
  UM[4] = M_TOTALE.d
  UM[5] = 0
  UM[6] = M_TOTALE.tx
  UM[7] = M_TOTALE.ty
  UM[8] = 1
  gl.useProgram(p.prog)
  gl.uniformMatrix3fv(p.uM, false, UM)
  gl.bindVertexArray(e.vao)
  gl.colorMask(false, false, false, false)
  gl.disable(gl.DEPTH_TEST)
  gl.depthMask(false)
  gl.disable(gl.CULL_FACE)
  gl.enable(gl.STENCIL_TEST)
  gl.stencilFunc(gl.ALWAYS, 0, 0xff)
  gl.stencilMask(BIT_REGION)
  return e.n
}

/** Le point local (px de dessin) est-il GARDÉ par la région ? Pair-impair, comme
 * le remplissage du stencil — le même contour, la même règle. */
export function gardeParRegion(x: number, y: number, region: RegionTrait): boolean {
  const p = region.poly
  const m = p.length / 2
  let n = 0
  for (let i = 0, j = m - 1; i < m; j = i++) {
    const xi = p[i * 2]!
    const yi = p[i * 2 + 1]!
    const xj = p[j * 2]!
    const yj = p[j * 2 + 1]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) n++
  }
  return (n % 2 === 1) === region.dedans
}

function glDe(r: Renderer): WebGL2RenderingContext | undefined {
  return (r as unknown as { gl?: WebGL2RenderingContext }).gl
}

/**
 * ENCADRE le mesh d'un morceau à région (à rappeler après CHAQUE pose : `encadrer`
 * retire l'ancien encadrement, et l'événement `removed` du mesh le nettoie).
 */
export function encadrerRegion(mesh: Container, region: RegionTrait): void {
  const { avant, apres } = marqueurs(mesh, region, false)
  encadrer(mesh, avant, apres)
}

/**
 * L'APERÇU D'UNE ATTENTE (tranche 1b) : « dedans » et « dehors », le trait entier
 * deux fois, sous UN contour. AVANT écrit la parité et pose le test du dedans,
 * BASCULE retourne le test vers le dehors (un `stencilFunc`, sans lecture d'état),
 * APRÈS efface et lève. Soit 3 éventails et 2 sauvegardes d'état par trait, au lieu
 * de 6 et 4 avec deux encadrements (garde 1b, mineur 3). Les deux meshes doivent
 * être frères ET voisins (`dedans` puis `dehors`) ; les marqueurs vivent et meurent
 * avec leur conteneur, détruit d'un bloc (`destroyPreviewHost`) — rien ne les
 * suit d'un parent à l'autre, à la différence d'`encadrer`.
 */
export function encadrerPaire(dedans: Container, dehors: Container, poly: Float32Array): void {
  const parent = dedans.parent
  if (parent === null || dehors.parent !== parent) {
    // Garde passe 2 de la 1b : jamais une sortie MUETTE sur ce mécanisme — deux meshes
    // sans région montreraient le parent entier, deux fois (fantôme). Inatteignable
    // aujourd'hui (`hoteDeRegion` les ajoute frères juste avant) : filet compté.
    dedans.renderable = false
    dehors.renderable = false
    sondeRegions.pairesOrphelines++
    return
  }
  const { avant, apres, bascule } = marqueurs(dedans, { poly, dedans: true }, true)
  avant.zIndex = dedans.zIndex - 0.125 / ORDER_UNIT
  bascule!.zIndex = (dedans.zIndex + dehors.zIndex) / 2
  apres.zIndex = dehors.zIndex + 0.125 / ORDER_UNIT
  // Non trié, l'index fait foi ; trié, le zIndex tranche — les deux disent le même ordre.
  parent.addChildAt(avant, parent.getChildIndex(dedans))
  parent.addChildAt(bascule!, parent.getChildIndex(dedans) + 1)
  parent.addChildAt(apres, parent.getChildIndex(dehors) + 1)
}

/** Les marqueurs d'un contour : AVANT (parité + test de `region.dedans`), APRÈS
 * (effacement + levée) et, sur demande, BASCULE (le test retourné vers le dehors). */
function marqueurs(
  mesh: Container,
  region: RegionTrait,
  avecBascule: boolean,
): { avant: RenderContainer; apres: RenderContainer; bascule: RenderContainer | null } {
  /** La passe en cours a-t-elle ouvert ce morceau (marqueur AVANT exécuté) ? */
  let ouvert = false
  let eteint = false
  const avant = new RenderContainer((r) => {
    const gl = glDe(r as Renderer)
    if (gl === undefined || !suivreContexte(gl)) return
    sondeRegions.dessines++
    ouvert = true
    eteint = false
    // Une cible SANS stencil (extraction de Pixi pour la loupe-pipette, la sonde
    // `pick`) en reçoit un, comme le font les masques de Pixi : la pipette lit
    // alors la région, pas le parent.
    ;(r as unknown as { renderTarget?: { ensureDepthStencil?(): void } }).renderTarget?.ensureDepthStencil?.()
    sauver(gl)
    const n = aUnStencil(gl) ? preparerEventail(gl, r as Renderer, mesh, region) : 0
    if (n === 0) {
      // Sans stencil, le test serait ignoré : le parent ENTIER sortirait. Éteint.
      rendre(gl)
      sondeRegions.sansStencil++
      const rt = (r as unknown as { renderTarget?: { renderTarget?: { width: number; height: number; isRoot?: boolean } } }).renderTarget?.renderTarget
      sondeRegions.cibleSansStencil = rt === undefined ? '?' : `${rt.width}×${rt.height}${rt.isRoot ? ' (écran)' : ''}`
      eteint = true
      gl.colorMask(false, false, false, false)
      return
    }
    // Le bit remis à zéro sur l'emprise, puis la parité du contour : pair-impair.
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO)
    gl.drawArrays(gl.TRIANGLE_FAN, 0, n)
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT)
    gl.drawArrays(gl.TRIANGLE_FAN, 0, n)
    rendre(gl)
    // Le test du mesh : le bit vaut la parité du contour ; le mesh n'écrit rien.
    gl.stencilFunc(gl.EQUAL, region.dedans ? BIT_REGION : 0, BIT_REGION)
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
    gl.stencilMask(0)
    if (sabotageRegions.sansTest) gl.disable(gl.STENCIL_TEST)
    if (sabotageRegions.exceptionUneFois && region.dedans) {
      sabotageRegions.exceptionUneFois = false
      throw new Error('[encre] sabotage de banc : exception entre deux marqueurs de région')
    }
  })
  const apres = new RenderContainer((r) => {
    const gl = glDe(r as Renderer)
    if (gl === undefined || gl.isContextLost() || !ouvert) return
    ouvert = false
    if (eteint) poserMasque(gl, etat.masque)
    else {
      sauver(gl)
      const n = preparerEventail(gl, r as Renderer, mesh, region)
      if (n > 0) {
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO)
        gl.drawArrays(gl.TRIANGLE_FAN, 0, n)
      }
      rendre(gl)
    }
    // LE STENCIL EST RENDU NEUTRE, et le cache de Pixi vidé (le patron `leverStencil`
    // des tuiles et des ères) : relire l'état d'avant coûterait des allers-retours
    // GPU, et il est CONNU — un morceau à région ne vit que dans un calque sans
    // plancher de verrou (option B), où rien d'autre ne pose le stencil entre deux
    // meshes. `leverStencil` éteint le test, rouvre le masque et fait reposer à
    // Pixi son propre mode au prochain usage.
    leverStencil(r as Renderer)
  })
  marqueursInertes.add(avant)
  marqueursInertes.add(apres)
  if (!avecBascule) return { avant, apres, bascule: null }
  const bascule = new RenderContainer((r) => {
    const gl = glDe(r as Renderer)
    if (gl === undefined || gl.isContextLost() || !ouvert || eteint) return
    gl.stencilFunc(gl.EQUAL, 0, BIT_REGION)
    if (sabotageRegions.sansTest) gl.disable(gl.STENCIL_TEST)
  })
  marqueursInertes.add(bascule)
  return { avant, apres, bascule }
}
