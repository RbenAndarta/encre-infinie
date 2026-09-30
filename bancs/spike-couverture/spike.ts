/**
 * SPIKE D0′ — le shader de couverture HORS MOTEUR, sur le GPU réel.
 *
 * Page WebGL2 autonome (pas de Pixi) qui importe LE module de construction
 * (`src/couverture/modele.ts`), LE GLSL de production (`shader.ts`) et l'oracle
 * f64 (`oracle.ts`), et expose ses mesures à `bancs/banc-spike-couverture.mjs`
 * par `window.__spike`. Tout ce qui se mesure ici se mesure dans le navigateur
 * où le geste aura lieu (leçon n°160 : une constante calibrée sous node ment).
 *
 * Cible de rendu : une texture hors écran de 2 880 × 1 800 (l'Air à dpr 2) —
 * même travail GPU qu'à l'écran, sans dépendre de la taille de la fenêtre. Le
 * canvas visible n'en montre qu'une réduction, à la fin, pour l'œil.
 */

import {
  type Cellules,
  type Elements,
  type Lot,
  type Rect,
  type Rendu,
  type TraitEmpaquetable,
  FLOTTANTS_PAR_CELLULE,
  LARGEUR_DONNEES,
  TRAITS_PAR_LOT,
  boiteEmpreinte,
  construireCellules,
  decimer,
  empaqueter,
  empaqueterDans,
  nouveauxElements,
  nouvellesCellules,
  tailleCellule,
  tolerancesPour,
} from '../../src/couverture/modele'
import { ATTRIBUTS_COUVERTURE, COUVERTURE_FRAGMENT, COUVERTURE_VERTEX, MARQUEUR_OPACITE } from '../../src/couverture/shader'
import { type ImageOracle, composerRGBA, oracleBande, oracleM, rendreOracle, zigzagReference } from '../../src/couverture/oracle'
import {
  HAUTEUR,
  LARGEUR,
  type TraitSynthetique,
  type Vue,
  alea,
  elementsPourVue,
  genererScene,
  ligneVive,
} from './scene'

/* ───────────────────────────── contexte ───────────────────────────── */

const toile = document.getElementById('toile') as HTMLCanvasElement
const journal = document.getElementById('journal') as HTMLElement
const glOuNul = toile.getContext('webgl2', {
  antialias: false,
  alpha: false,
  depth: false,
  stencil: false,
  premultipliedAlpha: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
})
if (glOuNul === null) throw new Error('WebGL2 indisponible')
const gl: WebGL2RenderingContext = glOuNul

const extFloat = gl.getExtension('EXT_color_buffer_float')
const extFloatBlend = gl.getExtension('EXT_float_blend')
const extChrono = gl.getExtension('EXT_disjoint_timer_query_webgl2') as {
  TIME_ELAPSED_EXT: number
  GPU_DISJOINT_EXT: number
} | null
const extInfo = gl.getExtension('WEBGL_debug_renderer_info')

function noter(txt: string): void {
  journal.textContent = `${txt}\n${journal.textContent ?? ''}`.slice(0, 4000)
}

/* ───────────────────────────── programmes ───────────────────────────── */

function compiler(type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`shader : ${gl.getShaderInfoLog(s)}`)
  return s
}

interface Programme {
  p: WebGLProgram
  uLocalVersClip: WebGLUniformLocation | null
  uPixel: WebGLUniformLocation | null
  uBaseElements: WebGLUniformLocation | null
  uBaseListes: WebGLUniformLocation | null
  uDonnees: WebGLUniformLocation | null
}

/**
 * `saboter` : facteur appliqué à l'opacité — la contre-preuve de l'oracle.
 * `fragment` : un autre fragment (les variantes de DIAGNOSTIC, jamais le rendu).
 */
function programme(saboter: number | null, fragment: string = COUVERTURE_FRAGMENT): Programme {
  let fs = fragment
  if (saboter !== null) {
    const f = fs.replace(MARQUEUR_OPACITE, `(${MARQUEUR_OPACITE} * ${saboter.toFixed(6)})`)
    if (f === fs) throw new Error('sabotage sans effet : marqueur introuvable (contre-preuve vide)')
    fs = f
  }
  const p = gl.createProgram()!
  gl.attachShader(p, compiler(gl.VERTEX_SHADER, COUVERTURE_VERTEX))
  gl.attachShader(p, compiler(gl.FRAGMENT_SHADER, fs))
  ATTRIBUTS_COUVERTURE.forEach((nom, i) => gl.bindAttribLocation(p, i, nom))
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`lien : ${gl.getProgramInfoLog(p)}`)
  return {
    p,
    uLocalVersClip: gl.getUniformLocation(p, 'uLocalVersClip'),
    uPixel: gl.getUniformLocation(p, 'uPixel'),
    uBaseElements: gl.getUniformLocation(p, 'uBaseElements'),
    uBaseListes: gl.getUniformLocation(p, 'uBaseListes'),
    uDonnees: gl.getUniformLocation(p, 'uDonnees'),
  }
}

const PROG = programme(null)

// Quad unité en bande de triangles, partagé par tous les lots.
const bufQuad = gl.createBuffer()!
gl.bindBuffer(gl.ARRAY_BUFFER, bufQuad)
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)

/* ───────────────────────────── lots GPU ───────────────────────────── */

interface LotGPU {
  tex: WebGLTexture
  vao: WebGLVertexArrayObject
  inst: WebGLBuffer
  n: number
  baseElements: number
  baseListes: number
  lignes: number
  octetsTexture: number
  octetsInstances: number
}

/**
 * Texture de données : RGBA32F, `nearest`, SANS mipmaps (§ 6 f). `filtreDefaut`
 * laisse les filtres par défaut de WebGL (min = NEAREST_MIPMAP_LINEAR) : la
 * texture est alors INCOMPLÈTE et `texelFetch` lit du noir — la contre-preuve
 * de l'assertion du texel.
 */
function texture(lot: Lot, filtreDefaut = false): WebGLTexture {
  const tex = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, tex)
  if (!filtreDefaut) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, LARGEUR_DONNEES, lot.lignes, 0, gl.RGBA, gl.FLOAT,
    lot.donnees.subarray(0, lot.lignes * LARGEUR_DONNEES * 4))
  return tex
}

function vaoPour(inst: WebGLBuffer): WebGLVertexArrayObject {
  const vao = gl.createVertexArray()!
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, bufQuad)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0)
  gl.bindBuffer(gl.ARRAY_BUFFER, inst)
  const pas = FLOTTANTS_PAR_CELLULE * 4
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, pas, 0)
  gl.vertexAttribDivisor(1, 1)
  gl.enableVertexAttribArray(2)
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, pas, 16)
  gl.vertexAttribDivisor(2, 1)
  gl.bindVertexArray(null)
  return vao
}

function televerser(lot: Lot, filtreDefaut = false): LotGPU {
  const tex = texture(lot, filtreDefaut)
  const inst = gl.createBuffer()!
  gl.bindBuffer(gl.ARRAY_BUFFER, inst)
  gl.bufferData(gl.ARRAY_BUFFER, lot.instances.subarray(0, lot.nCellules * FLOTTANTS_PAR_CELLULE), gl.STATIC_DRAW)
  return {
    tex,
    vao: vaoPour(inst),
    inst,
    n: lot.nCellules,
    baseElements: lot.baseElements,
    baseListes: lot.baseListes,
    lignes: lot.lignes,
    octetsTexture: lot.lignes * LARGEUR_DONNEES * 16,
    octetsInstances: lot.nCellules * FLOTTANTS_PAR_CELLULE * 4,
  }
}

function liberer(lots: LotGPU[]): void {
  for (const l of lots) {
    gl.deleteTexture(l.tex)
    gl.deleteBuffer(l.inst)
    gl.deleteVertexArray(l.vao)
  }
}

/* ───────────────────────────── cibles ───────────────────────────── */

type Format = 'rgba8' | 'rgba16f' | 'rgba32f' | 'msaa4'

interface Cible {
  fbo: WebGLFramebuffer
  w: number
  h: number
  format: Format
  /** MSAA : la cible de résolution (RGBA8). */
  resolue: Cible | null
  liberer(): void
}

function cible(w: number, h: number, format: Format): Cible {
  const fbo = gl.createFramebuffer()!
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  let tex: WebGLTexture | null = null
  let rb: WebGLRenderbuffer | null = null
  let resolue: Cible | null = null
  if (format === 'msaa4') {
    rb = gl.createRenderbuffer()!
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb)
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, w, h)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb)
  } else {
    tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    const interne = format === 'rgba8' ? gl.RGBA8 : format === 'rgba16f' ? gl.RGBA16F : gl.RGBA32F
    gl.texStorage2D(gl.TEXTURE_2D, 1, interne, w, h)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  }
  const etat = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
  if (etat !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`cible ${format} incomplète (0x${etat.toString(16)})`)
  if (format === 'msaa4') resolue = cible(w, h, 'rgba8')
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return {
    fbo,
    w,
    h,
    format,
    resolue,
    liberer() {
      gl.deleteFramebuffer(fbo)
      if (tex !== null) gl.deleteTexture(tex)
      if (rb !== null) gl.deleteRenderbuffer(rb)
      resolue?.liberer()
    },
  }
}

/* ───────────────────────────── dessin ───────────────────────────── */

interface VueGPU {
  /** clip = local · (sx, sy) + (ox, oy) */
  sx: number
  sy: number
  ox: number
  oy: number
  pixel: number
}

/** Vue centrée sur l'origine locale : clip = local · (2Z/W, −2Z/H) (y écran vers le bas). */
function vueCentree(w: number, h: number, zoom: number): VueGPU {
  return { sx: (2 * zoom) / w, sy: (-2 * zoom) / h, ox: 0, oy: 0, pixel: 1 / zoom }
}

function dessiner(
  lots: readonly LotGPU[],
  c: Cible,
  v: VueGPU,
  fond: readonly [number, number, number, number],
  prog: Programme = PROG,
  repetitions = 1,
): void {
  gl.bindFramebuffer(gl.FRAMEBUFFER, c.fbo)
  gl.viewport(0, 0, c.w, c.h)
  gl.disable(gl.DEPTH_TEST)
  gl.clearColor(fond[0], fond[1], fond[2], fond[3])
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.useProgram(prog.p)
  gl.uniform4f(prog.uLocalVersClip, v.sx, v.sy, v.ox, v.oy)
  gl.uniform1f(prog.uPixel, v.pixel)
  gl.uniform1i(prog.uDonnees, 0)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.activeTexture(gl.TEXTURE0)
  for (let r = 0; r < repetitions; r++) {
    for (const l of lots) {
      gl.bindTexture(gl.TEXTURE_2D, l.tex)
      gl.uniform1i(prog.uBaseElements, l.baseElements)
      gl.uniform1i(prog.uBaseListes, l.baseListes)
      gl.bindVertexArray(l.vao)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.n)
    }
  }
  gl.bindVertexArray(null)
  gl.disable(gl.BLEND)
  if (c.resolue !== null) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, c.fbo)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, c.resolue.fbo)
    gl.blitFramebuffer(0, 0, c.w, c.h, 0, 0, c.w, c.h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
  }
}

/** Relit une cible flottante (lignes depuis le BAS, comme GL). */
function lireFlottants(c: Cible): Float32Array {
  const buf = new Float32Array(c.w * c.h * 4)
  gl.bindFramebuffer(gl.FRAMEBUFFER, c.fbo)
  gl.readPixels(0, 0, c.w, c.h, gl.RGBA, gl.FLOAT, buf)
  return buf
}

function lireOctets(c: Cible): Uint8Array {
  const buf = new Uint8Array(c.w * c.h * 4)
  gl.bindFramebuffer(gl.FRAMEBUFFER, (c.resolue ?? c).fbo)
  gl.readPixels(0, 0, c.w, c.h, gl.RGBA, gl.UNSIGNED_BYTE, buf)
  return buf
}

/** Synchronisation : un pixel relu force la fin du travail GPU de la cible. */
const unPixel = new Uint8Array(4)
function attendreGPU(c: Cible): void {
  gl.bindFramebuffer(gl.FRAMEBUFFER, (c.resolue ?? c).fbo)
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, unPixel)
}

/* ───────────────────────────── utilitaires ───────────────────────────── */

function centile(v: number[], p: number): number {
  if (v.length === 0) return NaN
  const s = [...v].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(p * s.length))]!
}

function resume(v: number[]): { n: number; moy: number; p50: number; p95: number; p99: number; max: number } {
  let somme = 0
  let max = -Infinity
  for (const x of v) {
    somme += x
    if (x > max) max = x
  }
  const moy = somme / Math.max(1, v.length)
  return { n: v.length, moy: arr(moy), p50: arr(centile(v, 0.5)), p95: arr(centile(v, 0.95)), p99: arr(centile(v, 0.99)), max: arr(max) }
}

function arr(x: number, n = 3): number {
  return Math.round(x * 10 ** n) / 10 ** n
}

function base64(octets: Uint8Array | Uint8ClampedArray): string {
  let s = ''
  const pas = 0x8000
  for (let i = 0; i < octets.length; i += pas) s += String.fromCharCode(...octets.subarray(i, i + pas))
  return btoa(s)
}

const pause = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

/* ───────────────────────────── scène par vue ───────────────────────────── */

const params = new URLSearchParams(location.search)
const REPARTITION = params.get('repartition') === 'uniforme' ? 'uniforme' : 'log'
const t0Scene = performance.now()
const SCENE = genererScene(2000, 20260930, REPARTITION)
const msScene = performance.now() - t0Scene
const PAPIER: [number, number, number] = [0.97, 0.96, 0.94]

interface TraitVue {
  el: Elements
  cel: Cellules
  rendu: Rendu
  couleur: [number, number, number]
  boite: Rect
}

interface SceneVue {
  vue: Vue
  pixel: number
  traits: TraitVue[]
  lots: LotGPU[]
  ms: { elements: number; cellules: number; empaquetage: number; televersement: number }
  nElements: number
  nCellules: number
  nEntrees: number
  octetsTexture: number
  octetsInstances: number
}

interface OptionsVue {
  /** false : tolérances quasi nulles (la contre-preuve de K). */
  decime?: boolean
  /** Taille de cellule ≈ facteur × rayon max du trait (puissance de 2, bornée). */
  facteurCellule?: number
  /** false : pas de téléversement (statistiques seules). */
  gpu?: boolean
}

/**
 * Construit la scène vue par `v` : éléments (décimés ou non), cellules
 * découpées à la vue, lots de 256 traits, téléversés. Seuls les traits qui ont
 * au moins une cellule visible sont gardés, dans l'ordre de la scène.
 */
function construireSceneVue(traits: readonly TraitSynthetique[], v: Vue, o: OptionsVue = {}): SceneVue {
  const decime = o.decime ?? true
  const facteurCellule = o.facteurCellule ?? 1
  const avecGpu = o.gpu ?? true
  const pixel = 1 / v.zoom
  const clip: Rect = { x0: -LARGEUR / 2 / v.zoom, y0: -HAUTEUR / 2 / v.zoom, x1: LARGEUR / 2 / v.zoom, y1: HAUTEUR / 2 / v.zoom }
  const ms = { elements: 0, cellules: 0, empaquetage: 0, televersement: 0 }
  const garde: TraitVue[] = []
  let nEl = 0
  let nCel = 0
  let nEnt = 0
  for (const t of traits) {
    let a = performance.now()
    const el = elementsPourVue(t, v, decime)
    ms.elements += performance.now() - a
    if (el.n === 0) continue
    a = performance.now()
    const cel = construireCellules(el, tailleCellule(el, pixel, facteurCellule), pixel, clip, nouvellesCellules(16))
    ms.cellules += performance.now() - a
    if (cel.n === 0) continue
    garde.push({ el, cel, rendu: t.rendu, couleur: t.couleur, boite: boiteEmpreinte(el)! })
    nEl += el.n
    nCel += cel.n
    nEnt += cel.nEntrees
  }
  const lots: LotGPU[] = []
  let octetsTexture = 0
  let octetsInstances = 0
  for (let i = 0; i < garde.length; i += TRAITS_PAR_LOT) {
    const tranche: TraitEmpaquetable[] = garde.slice(i, i + TRAITS_PAR_LOT).map((t) => ({
      elements: t.el,
      cellules: t.cel,
      rendu: t.rendu,
      couleur: t.couleur,
    }))
    let a = performance.now()
    const lot = empaqueter(tranche)
    ms.empaquetage += performance.now() - a
    octetsTexture += lot.lignes * LARGEUR_DONNEES * 16
    octetsInstances += lot.nCellules * FLOTTANTS_PAR_CELLULE * 4
    if (!avecGpu) continue
    a = performance.now()
    lots.push(televerser(lot))
    ms.televersement += performance.now() - a
  }
  return { vue: v, pixel, traits: garde, lots, ms, nElements: nEl, nCellules: nCel, nEntrees: nEnt, octetsTexture, octetsInstances }
}

const VUE1: Vue = { cx: LARGEUR / 2, cy: HAUTEUR / 2, zoom: 1 }
let scene1: SceneVue | null = null
function sceneX1(): SceneVue {
  if (scene1 === null) scene1 = construireSceneVue(SCENE, VUE1)
  return scene1
}

/** Point dense (centile 99 de la profondeur mesurée), fixé par `exactitudeScene`. */
let pointDense: { x: number; y: number; profondeur: number } | null = null

/* ───────────────────────────── les mesures ───────────────────────────── */

function info() {
  return {
    rendu: extInfo ? String(gl.getParameter(extInfo.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER)),
    vendeur: extInfo ? String(gl.getParameter(extInfo.UNMASKED_VENDOR_WEBGL)) : String(gl.getParameter(gl.VENDOR)),
    version: String(gl.getParameter(gl.VERSION)),
    extensions: {
      EXT_color_buffer_float: extFloat !== null,
      EXT_float_blend: extFloatBlend !== null,
      EXT_disjoint_timer_query_webgl2: extChrono !== null,
    },
    maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    maxVaryings: gl.getParameter(gl.MAX_VARYING_VECTORS) as number,
    maxAttributs: gl.getParameter(gl.MAX_VERTEX_ATTRIBS) as number,
    maxBlocUniforme: gl.getParameter(gl.MAX_UNIFORM_BLOCK_SIZE) as number,
    precisionFragmentHighp: (() => {
      const f = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)
      return f ? { min: f.rangeMin, max: f.rangeMax, precision: f.precision } : null
    })(),
    repartition: REPARTITION,
    msGenerationScene: arr(msScene, 1),
    dpr: devicePixelRatio,
    visibilite: document.visibilityState,
  }
}

/* — § 6 f : un texel lu n'est pas nul — */

const VS_TEXEL = `#version 300 es
void main() { gl_Position = vec4(0.0, 0.0, 0.0, 1.0); gl_PointSize = 1.0; }`
const FS_TEXEL = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uDonnees;
uniform ivec2 uTexel;
out vec4 sortie;
void main() { sortie = texelFetch(uDonnees, uTexel, 0); }`
let progTexel: WebGLProgram | null = null

function lireTexel(tex: WebGLTexture, n: number): number[] {
  if (progTexel === null) {
    progTexel = gl.createProgram()!
    gl.attachShader(progTexel, compiler(gl.VERTEX_SHADER, VS_TEXEL))
    gl.attachShader(progTexel, compiler(gl.FRAGMENT_SHADER, FS_TEXEL))
    gl.linkProgram(progTexel)
  }
  const c = cible(1, 1, 'rgba32f')
  gl.bindFramebuffer(gl.FRAMEBUFFER, c.fbo)
  gl.viewport(0, 0, 1, 1)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  gl.useProgram(progTexel)
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.uniform1i(gl.getUniformLocation(progTexel, 'uDonnees'), 0)
  gl.uniform2i(gl.getUniformLocation(progTexel, 'uTexel'), n % LARGEUR_DONNEES, Math.floor(n / LARGEUR_DONNEES))
  gl.drawArrays(gl.POINTS, 0, 1)
  const px = lireFlottants(c)
  c.liberer()
  return Array.from(px)
}

/**
 * Relit par `texelFetch` le premier texel d'élément du zigzag et le compare à
 * la valeur écrite par le CPU. `contrePreuve` : même texture avec les filtres
 * PAR DÉFAUT (incomplète) — l'assertion doit tomber.
 */
function verifierTexel(contrePreuve = false) {
  const z = zigzagReference()
  const el = decimer(z.ligne, tolerancesPour(1))
  const cel = construireCellules(el, tailleCellule(el, 1), 1, null)
  const lot = empaqueter([{ elements: el, cellules: cel, rendu: z.rendu, couleur: z.couleur }])
  const tex = texture(lot, contrePreuve)
  const n = lot.baseElements
  const lu = lireTexel(tex, n)
  gl.deleteTexture(tex)
  const attendu = Array.from(lot.donnees.subarray(n * 4, n * 4 + 4))
  const nonNul = lu.some((v) => v !== 0)
  const egal = lu.every((v, i) => v === attendu[i])
  return { lu, attendu, nonNul, egal }
}

/* — (a) exactitude : zigzag, M seul — */

interface Ecarts {
  horsBande: { max: number; nSup2: number; n: number }
  bande: { max: number; nSup2: number; n: number }
  moyenne: number
}

/** Écarts en NIVEAUX (×255) entre M du GPU (alpha d'une cible flottante) et l'oracle. */
function ecartsM(gpu: Float32Array, o: ImageOracle, w: number, h: number): Ecarts {
  const e: Ecarts = { horsBande: { max: 0, nSup2: 0, n: 0 }, bande: { max: 0, nSup2: 0, n: 0 }, moyenne: 0 }
  let somme = 0
  for (let j = 0; j < h; j++) {
    const jgl = h - 1 - j
    for (let i = 0; i < w; i++) {
      const p = j * w + i
      const d = Math.abs(gpu[(jgl * w + i) * 4 + 3]! - o.M[p]!) * 255
      somme += d
      const b = o.bande[p] ? e.bande : e.horsBande
      b.n++
      if (d > b.max) b.max = d
      if (d > 2) b.nSup2++
    }
  }
  e.moyenne = arr(somme / (w * h), 5)
  e.horsBande.max = arr(e.horsBande.max, 4)
  e.bande.max = arr(e.bande.max, 4)
  return e
}

/**
 * Le zigzag de référence, à un zoom donné, centré sur `(cx, cy)` (px de
 * l'image). Rend les écarts, et à ×1 les images (oracle, GPU, écart ×32).
 */
function exactitudeZigzag(zoom = 1, cx = 700, cy = 600, w = 1400, h = 1200, saboter: number | null = null, images = false) {
  const z = zigzagReference()
  const pixel = 1 / zoom
  // Repère LOCAL centré sur la vue : la soustraction se fait en f64, ici.
  const n = z.ligne.n
  const xs = new Float64Array(n)
  const ys = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    xs[i] = z.ligne.x[i]! - cx
    ys[i] = z.ligne.y[i]! - cy
  }
  const el = decimer({ n, x: xs, y: ys, r: z.ligne.r, o: z.ligne.o }, tolerancesPour(pixel), nouveauxElements())
  const clip: Rect = { x0: (-w / 2) * pixel, y0: (-h / 2) * pixel, x1: (w / 2) * pixel, y1: (h / 2) * pixel }
  const cel = construireCellules(el, tailleCellule(el, pixel), pixel, clip)
  const lot = empaqueter([{ elements: el, cellules: cel, rendu: z.rendu, couleur: z.couleur }])
  const g = televerser(lot)
  const c = cible(w, h, 'rgba32f')
  const prog = saboter === null ? PROG : programme(saboter)
  dessiner([g], c, vueCentree(w, h, zoom), [0, 0, 0, 0], prog)
  const gpu = lireFlottants(c)
  c.liberer()
  liberer([g])
  const t = performance.now()
  const o = rendreOracle(el, z.rendu, { largeur: w, hauteur: h, ox: (-w / 2) * pixel, oy: (-h / 2) * pixel, pas: pixel })
  const msOracle = performance.now() - t
  const ecarts = ecartsM(gpu, o, w, h)
  let encre = 0
  for (let p = 0; p < o.M.length; p++) if (o.M[p]! > 0) encre++
  const res: Record<string, unknown> = {
    zoom,
    elements: el.n,
    cellules: cel.n,
    taille: cel.taille,
    pxEncre: encre,
    ecarts,
    msOracle: arr(msOracle, 0),
    saboter,
  }
  if (images) {
    const Mgpu = new Float64Array(w * h)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) Mgpu[j * w + i] = gpu[((h - 1 - j) * w + i) * 4 + 3]!
    const diff = new Uint8ClampedArray(w * h * 4)
    for (let p = 0; p < w * h; p++) {
      const d = Math.min(255, Math.abs(Mgpu[p]! - o.M[p]!) * 255 * 32)
      diff[p * 4] = o.bande[p] ? 255 : d
      diff[p * 4 + 1] = o.bande[p] ? 60 : d
      diff[p * 4 + 2] = o.bande[p] ? 60 : d
      diff[p * 4 + 3] = 255
    }
    res.images = {
      w,
      h,
      oracle: base64(composerRGBA(o.M, z.couleur, z.fond)),
      gpu: base64(composerRGBA(Mgpu, z.couleur, z.fond)),
      ecart: base64(diff),
    }
  }
  return res
}

/* — (a) exactitude : la scène, sur un échantillon de pixels — */

/**
 * 20 000 pixels tirés au sort : composition « over » de tous les traits dans
 * l'ordre, en f64 par l'oracle (force brute sur TOUS les éléments de chaque
 * trait, jamais les listes), contre la cible RGBA32F (mélange flottant) et
 * contre la cible RGBA8 (le chemin réel, dont l'arrondi par mélange s'ajoute).
 * Mesure aussi la PROFONDEUR (traits à M > 0 par pixel).
 */
function exactitudeScene(nEchantillons = 20000) {
  const s = sceneX1()
  const w = LARGEUR
  const h = HAUTEUR
  const formatFlottant: Format = extFloatBlend !== null ? 'rgba32f' : 'rgba16f'
  const cf = cible(w, h, formatFlottant)
  dessiner(s.lots, cf, vueCentree(w, h, 1), [PAPIER[0], PAPIER[1], PAPIER[2], 1])
  const gf = lireFlottants(cf)
  cf.liberer()
  const c8 = cible(w, h, 'rgba8')
  dessiner(s.lots, c8, vueCentree(w, h, 1), [PAPIER[0], PAPIER[1], PAPIER[2], 1])
  const g8 = lireOctets(c8)
  c8.liberer()
  // Index grossier des boîtes d'empreinte (64 × 40 cases sur la vue).
  const NX = 64
  const NY = 40
  const cases: number[][] = Array.from({ length: NX * NY }, () => [])
  const cx = (x: number) => Math.min(NX - 1, Math.max(0, Math.floor(((x + w / 2) / w) * NX)))
  const cy = (y: number) => Math.min(NY - 1, Math.max(0, Math.floor(((y + h / 2) / h) * NY)))
  s.traits.forEach((t, k) => {
    for (let j = cy(t.boite.y0); j <= cy(t.boite.y1); j++) for (let i = cx(t.boite.x0); i <= cx(t.boite.x1); i++) cases[j * NX + i]!.push(k)
  })
  const r = alea(7)
  const hors: number[] = []
  const dans: number[] = []
  const hors8: number[] = []
  const profondeurs: number[] = []
  let nBande = 0
  let pire = { d: 0, i: 0, j: 0, profondeur: 0 }
  const denses: { x: number; y: number; p: number }[] = []
  for (let e = 0; e < nEchantillons; e++) {
    const i = Math.floor(r() * w)
    const j = Math.floor(r() * h)
    const x = i + 0.5 - w / 2
    const y = j + 0.5 - h / 2
    let cr = PAPIER[0]
    let cg = PAPIER[1]
    let cb = PAPIER[2]
    let prof = 0
    let bande = false
    for (const k of cases[cy(y) * NX + cx(x)]!) {
      const t = s.traits[k]!
      if (x < t.boite.x0 || x > t.boite.x1 || y < t.boite.y0 || y > t.boite.y1) continue
      const M = oracleM(t.el, t.rendu, x, y, 1)
      if (!bande && oracleBande(t.el, t.rendu, x, y, 1)) bande = true
      if (M <= 0) continue
      prof++
      cr = cr * (1 - M) + t.couleur[0] * M
      cg = cg * (1 - M) + t.couleur[1] * M
      cb = cb * (1 - M) + t.couleur[2] * M
    }
    const q = ((h - 1 - j) * w + i) * 4
    const d = Math.max(Math.abs(gf[q]! - cr), Math.abs(gf[q + 1]! - cg), Math.abs(gf[q + 2]! - cb)) * 255
    const d8 = Math.max(
      Math.abs(g8[q]! - Math.round(cr * 255)),
      Math.abs(g8[q + 1]! - Math.round(cg * 255)),
      Math.abs(g8[q + 2]! - Math.round(cb * 255)),
    )
    profondeurs.push(prof)
    denses.push({ x, y, p: prof })
    if (bande) {
      nBande++
      dans.push(d)
    } else {
      hors.push(d)
      hors8.push(d8)
      if (d > pire.d) pire = { d, i, j, profondeur: prof }
    }
  }
  // L'image RGBA8 réduite de moitié (moyenne 2 × 2), remise à l'endroit : pour l'œil.
  const W2 = w / 2
  const H2 = h / 2
  const reduite = new Uint8ClampedArray(W2 * H2 * 4)
  for (let j = 0; j < H2; j++) {
    for (let i = 0; i < W2; i++) {
      for (let c = 0; c < 4; c++) {
        let sm = 0
        for (let dj = 0; dj < 2; dj++) for (let di = 0; di < 2; di++) sm += g8[((h - 1 - (2 * j + dj)) * w + 2 * i + di) * 4 + c]!
        reduite[(j * W2 + i) * 4 + c] = sm / 4
      }
    }
  }
  denses.sort((a, b) => a.p - b.p)
  const choisi = denses[Math.floor(denses.length * 0.99)]!
  pointDense = { x: choisi.x + w / 2, y: choisi.y + h / 2, profondeur: choisi.p }
  const encres = profondeurs.filter((p) => p > 0)
  return {
    format: formatFlottant,
    echantillons: nEchantillons,
    horsBande: { ...resume(hors), nSup2: hors.filter((d) => d > 2).length },
    bande: { n: nBande, ...(dans.length > 0 ? resume(dans) : {}), nSup2: dans.filter((d) => d > 2).length },
    rgba8HorsBande: { ...resume(hors8), nSup2: hors8.filter((d) => d > 2).length },
    pire: { ...pire, d: arr(pire.d, 4) },
    profondeur: {
      tous: resume(profondeurs),
      encres: resume(encres),
      partEncree: arr(encres.length / profondeurs.length),
      partProfondeur3ParmiEncres: arr(encres.filter((p) => p >= 3).length / Math.max(1, encres.length)),
    },
    pointDense,
    image: { w: W2, h: H2, rgba: base64(reduite) },
  }
}

/* — (c) K par cellule — */

/**
 * K (éléments par liste) sur les cellules de la vue. ×1 : la scène entière ;
 * au-delà, la vue centrée sur le point dense (le pire endroit où plonger).
 * `limite` : ne prendre que les N premiers traits (la contre-preuve sans
 * décimation ferait sinon des dizaines de millions d'entrées).
 */
function statsK(zoom: number, decime = true, facteurCellule = 1, limite = 0) {
  const v: Vue = zoom === 1 ? VUE1 : { cx: pointDense?.x ?? VUE1.cx, cy: pointDense?.y ?? VUE1.cy, zoom }
  const source = limite > 0 ? SCENE.slice(0, limite) : SCENE
  const s = zoom === 1 && decime && facteurCellule === 1 && limite === 0
    ? sceneX1()
    : construireSceneVue(source, v, { decime, facteurCellule, gpu: false })
  const ks: number[] = []
  const kpx: number[] = [] // K pondéré par la surface (échantillonné : 1 valeur par 64 px² de cellule)
  for (const t of s.traits) {
    const aire = (t.cel.taille / s.pixel) ** 2
    const poids = Math.max(1, Math.round(aire / 64))
    for (let c = 0; c < t.cel.n; c++) {
      const k = t.cel.k[c]!
      ks.push(k)
      for (let q = 0; q < poids; q++) kpx.push(k)
    }
  }
  const res = {
    zoom,
    decime,
    facteurCellule,
    limite,
    vue: v,
    traits: s.traits.length,
    elements: s.nElements,
    cellules: s.nCellules,
    entrees: s.nEntrees,
    kParCellule: resume(ks),
    kParSurface: resume(kpx),
    octetsTexture: s.octetsTexture,
    octetsInstances: s.octetsInstances,
    ms: Object.fromEntries(Object.entries(s.ms).map(([k, v]) => [k, arr(v, 1)])),
  }
  if (s !== scene1) liberer(s.lots)
  return res
}

/* — (d) mémoire, construction, trait vif — */

function construction() {
  const s = sceneX1()
  const total = s.ms.elements + s.ms.cellules + s.ms.empaquetage + s.ms.televersement
  return {
    traits: s.traits.length,
    elements: s.nElements,
    cellules: s.nCellules,
    entrees: s.nEntrees,
    lots: s.lots.length,
    octetsTexture: s.octetsTexture,
    octetsInstances: s.octetsInstances,
    octetsParElement: arr((s.octetsTexture + s.octetsInstances) / s.nElements, 1),
    ms: { ...Object.fromEntries(Object.entries(s.ms).map(([k, v]) => [k, arr(v, 1)])), total: arr(total, 1) },
  }
}

/**
 * Le trait VIF reconstruit EN ENTIER à chaque frame (§ 6 b) : décimation,
 * cellules, empaquetage dans un lot réutilisé, téléversement. Temps CPU (le
 * téléversement est la copie côté JS / processus GPU, pas son exécution).
 */
function traitVif(nPoints = 600, iterations = 300) {
  const ligne = ligneVive(nPoints)
  const tol = tolerancesPour(1)
  const el = nouveauxElements(256)
  const cel = nouvellesCellules(256)
  const clip: Rect = { x0: -LARGEUR / 2, y0: -HAUTEUR / 2, x1: LARGEUR / 2, y1: HAUTEUR / 2 }
  const rendu: Rendu = { durete: 0.3, plafond: 0.9, accumulation: 0.6 }
  const trait: TraitEmpaquetable = { elements: el, cellules: cel, rendu, couleur: [0.2, 0.3, 0.8] }
  const lot = empaqueter([])
  const tex = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  const inst = gl.createBuffer()!
  let lignesAllouees = 0
  const tJs: number[] = []
  const tTout: number[] = []
  for (let it = 0; it < iterations; it++) {
    const a = performance.now()
    decimer(ligne, tol, el)
    construireCellules(el, tailleCellule(el, 1), 1, clip, cel)
    empaqueterDans([trait], lot)
    const b = performance.now()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    const donnees = lot.donnees.subarray(0, lot.lignes * LARGEUR_DONNEES * 4)
    if (lot.lignes > lignesAllouees) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, LARGEUR_DONNEES, lot.lignes, 0, gl.RGBA, gl.FLOAT, donnees)
      lignesAllouees = lot.lignes
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LARGEUR_DONNEES, lot.lignes, gl.RGBA, gl.FLOAT, donnees)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, inst)
    gl.bufferData(gl.ARRAY_BUFFER, lot.instances.subarray(0, lot.nCellules * FLOTTANTS_PAR_CELLULE), gl.DYNAMIC_DRAW)
    const c = performance.now()
    tJs.push(b - a)
    tTout.push(c - a)
  }
  gl.deleteTexture(tex)
  gl.deleteBuffer(inst)
  return {
    points: nPoints,
    elements: el.n,
    cellules: cel.n,
    entrees: cel.nEntrees,
    lignesTexture: lot.lignes,
    msConstruction: resume(tJs.slice(20)),
    msAvecTeleversement: resume(tTout.slice(20)),
  }
}

/* — (b) le chronomètre GPU — */

/**
 * `frames` passes chronométrées, chacune synchronisée par la relecture d'un
 * pixel (qui ne rend la main qu'une fois la cible finie) : temps mur
 * CPU + GPU d'une frame, borne HAUTE du temps GPU. `vide` : effacement seul
 * (le coût fixe de la mesure) ; `repetitions` : la scène dessinée N fois (le
 * chronomètre doit voir la charge).
 */
function chronoSync(
  lots: readonly LotGPU[],
  c: Cible,
  v: VueGPU,
  frames: number,
  repetitions: number,
  prog: Programme = PROG,
  sync: 'pixel' | 'finish' = 'pixel',
) {
  const t: number[] = []
  const fond: [number, number, number, number] = [PAPIER[0], PAPIER[1], PAPIER[2], 1]
  const attendre = () => (sync === 'pixel' ? attendreGPU(c) : gl.finish())
  for (let i = 0; i < 30; i++) {
    dessiner(lots, c, v, fond, prog, repetitions)
    attendre()
  }
  for (let i = 0; i < frames; i++) {
    const a = performance.now()
    dessiner(lots, c, v, fond, prog, repetitions)
    attendre()
    t.push(performance.now() - a)
  }
  return t
}

/**
 * Évaluations d'éléments par frame : Σ sur les cellules de (aire VISIBLE en px
 * × K). C'est la grandeur que le coût GPU suit ; rapportée au temps, elle donne
 * un coût par évaluation qui permet d'extrapoler à d'autres scènes.
 */
function evaluations(sv: SceneVue): { evaluations: number; fragments: number; pxEcran: number } {
  const demiW = LARGEUR / 2 / sv.vue.zoom
  const demiH = HAUTEUR / 2 / sv.vue.zoom
  let ev = 0
  let fr = 0
  for (const t of sv.traits) {
    const S = t.cel.taille
    for (let c = 0; c < t.cel.n; c++) {
      const x0 = Math.max(t.cel.cx[c]! * S, -demiW)
      const x1 = Math.min((t.cel.cx[c]! + 1) * S, demiW)
      const y0 = Math.max(t.cel.cy[c]! * S, -demiH)
      const y1 = Math.min((t.cel.cy[c]! + 1) * S, demiH)
      if (x1 <= x0 || y1 <= y0) continue
      const aire = ((x1 - x0) * (y1 - y0)) / (sv.pixel * sv.pixel)
      fr += aire
      ev += aire * t.cel.k[c]!
    }
  }
  return { evaluations: Math.round(ev), fragments: Math.round(fr), pxEcran: LARGEUR * HAUTEUR }
}

/** Temps GPU pur par `EXT_disjoint_timer_query_webgl2`, si le navigateur l'expose. */
async function chronoRequetes(lots: readonly LotGPU[], c: Cible, v: VueGPU, frames: number) {
  if (extChrono === null) return null
  const fond: [number, number, number, number] = [PAPIER[0], PAPIER[1], PAPIER[2], 1]
  const enVol: WebGLQuery[] = []
  const t: number[] = []
  let disjoint = 0
  for (let i = 0; i < frames; i++) {
    const q = gl.createQuery()!
    gl.beginQuery(extChrono.TIME_ELAPSED_EXT, q)
    dessiner(lots, c, v, fond)
    gl.endQuery(extChrono.TIME_ELAPSED_EXT)
    enVol.push(q)
    if (i % 4 === 3) await pause()
    while (enVol.length > 0 && gl.getQueryParameter(enVol[0]!, gl.QUERY_RESULT_AVAILABLE)) {
      const q0 = enVol.shift()!
      if (gl.getParameter(extChrono.GPU_DISJOINT_EXT)) disjoint++
      else t.push(Number(gl.getQueryParameter(q0, gl.QUERY_RESULT)) / 1e6)
      gl.deleteQuery(q0)
    }
  }
  for (let essai = 0; essai < 200 && enVol.length > 0; essai++) {
    await pause()
    while (enVol.length > 0 && gl.getQueryParameter(enVol[0]!, gl.QUERY_RESULT_AVAILABLE)) {
      const q0 = enVol.shift()!
      t.push(Number(gl.getQueryParameter(q0, gl.QUERY_RESULT)) / 1e6)
      gl.deleteQuery(q0)
    }
  }
  return { ...resume(t.slice(30)), disjoint }
}

/**
 * Une série de chronométrage. ×1 : la scène entière ; ×10 et ×100 : la vue
 * centrée sur le point dense (information : la plongée dans un lavis épais).
 */
async function chrono(frames = 600) {
  const s = sceneX1()
  const w = LARGEUR
  const h = HAUTEUR
  const v = vueCentree(w, h, 1)
  const c8 = cible(w, h, 'rgba8')
  const res: Record<string, unknown> = {}
  // `frames` pour la mesure qui juge (×1) ; des fractions pour les mesures
  // d'appoint, afin que trois séries espacées tiennent dans le temps du banc.
  res.vide = resume(chronoSync([], c8, v, frames, 1))
  const x1 = resume(chronoSync(s.lots, c8, v, frames, 1))
  res.x1 = x1
  res.x1Finish = resume(chronoSync(s.lots, c8, v, 60, 1, PROG, 'finish'))
  res.x1Double = resume(chronoSync(s.lots, c8, v, Math.floor(frames / 6), 2))
  const req = await chronoRequetes(s.lots, c8, v, Math.floor(frames / 4))
  // Le chronomètre à requêtes d'ANGLE-Metal a rendu 41,67 × le temps réel au
  // premier passage (10⁹ / 24·10⁶ : l'horloge GPU Apple à 24 MHz convertie deux
  // fois ?) — on le rend BRUT avec son rapport au temps synchronisé, jamais
  // comme verdict.
  res.x1Requetes = req === null ? null : { ...req, rapportAuSync: arr(req.p50 / x1.p50, 2) }
  res.evaluationsX1 = evaluations(s)
  const cm = cible(w, h, 'msaa4')
  res.x1Msaa4 = resume(chronoSync(s.lots, cm, v, Math.floor(frames / 4), 1))
  cm.liberer()
  // Sans `exactitudeScene` jouée avant (banc --chrono-seul), le point dense
  // n'est pas connu : la plongée se fait alors au CENTRE, et le dit.
  for (const zoom of [10, 100]) {
    const sv = construireSceneVue(SCENE, { cx: pointDense?.x ?? VUE1.cx, cy: pointDense?.y ?? VUE1.cy, zoom })
    res[`x${zoom}`] = {
      ou: pointDense === null ? 'centre' : 'point dense',
      ...resume(chronoSync(sv.lots, c8, vueCentree(w, h, zoom), Math.floor(frames / 6), 1)),
      traits: sv.traits.length,
      cellules: sv.nCellules,
      ...evaluations(sv),
    }
    liberer(sv.lots)
  }
  // L'image de la scène ×1 sur le canvas visible, pour l'œil.
  dessiner(s.lots, c8, v, [PAPIER[0], PAPIER[1], PAPIER[2], 1])
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, c8.fbo)
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null)
  gl.blitFramebuffer(0, 0, w, h, 0, 0, toile.width, toile.height, gl.COLOR_BUFFER_BIT, gl.LINEAR)
  c8.liberer()
  return res
}

/**
 * Le coût GPU ×1 selon la taille de cellule (≈ facteur × rayon max) : le
 * compromis gaspillage de fragments (grandes cellules) contre duplication des
 * listes (petites). Information pour D1/D3 : le critère se juge au défaut (1).
 */
function chronoCellules(frames = 300) {
  const w = LARGEUR
  const h = HAUTEUR
  const v = vueCentree(w, h, 1)
  const c8 = cible(w, h, 'rgba8')
  const res: Record<string, unknown> = {}
  for (const f of [0.25, 0.5, 1, 2]) {
    const sv = f === 1 ? sceneX1() : construireSceneVue(SCENE, VUE1, { facteurCellule: f })
    res[`f${f}`] = {
      ...resume(chronoSync(sv.lots, c8, v, frames, 1)),
      cellules: sv.nCellules,
      entrees: sv.nEntrees,
      octets: sv.octetsTexture + sv.octetsInstances,
    }
    if (sv !== scene1) liberer(sv.lots)
  }
  c8.liberer()
  return res
}

/* — D1 : le trait vif (et les posés) lus dans un UBO, contre la texture — */

/**
 * Le fragment de PRODUCTION, éléments lus dans un bloc uniforme (16 Ko = 512
 * éléments, spec § 6 ter) au lieu de la texture ; les listes et le style restent
 * dans la texture. Transformation TEXTUELLE du GLSL de production : si ses deux
 * lectures d'élément changent de forme, la variante refuse de naître plutôt que
 * de mesurer autre chose.
 */
const FS_UBO_PRODUCTION = (() => {
  const a = 'vec4 A = texelFetch(uDonnees, adresse(e), 0);'
  const b = 'vec4 B = texelFetch(uDonnees, adresse(e + 1), 0);'
  const s = 'out vec4 sortie;'
  if (!COUVERTURE_FRAGMENT.includes(a) || !COUVERTURE_FRAGMENT.includes(b) || !COUVERTURE_FRAGMENT.includes(s)) {
    throw new Error('variante UBO : lectures d éléments introuvables dans le fragment de production')
  }
  return COUVERTURE_FRAGMENT.replace(s, `${s}\n  layout(std140) uniform Bloc { vec4 uBloc[1024]; };`)
    .replace(a, 'vec4 A = uBloc[e - uBaseElements];')
    .replace(b, 'vec4 B = uBloc[e + 1 - uBaseElements];')
})()

/**
 * UBO CONTRE TEXTURE, sur le GLSL de production (D1, amendement du § 6 ter :
 * « mesure les deux, garde le gagnant »). Deux scènes, à 2 880 × 1 800 :
 *  - `vif` : UN trait vif plein écran (zigzag de 8 allers-retours, rayon 160 px
 *    d'appareil — l'Aérographe à 160 px CSS, dpr 2, du banc de charge) ;
 *  - `remplissage` : 50 traits sinueux de rayon ≤ 120 px (le banc de charge),
 *    chacun son lot et son bloc, comme 50 meshes posés.
 * Chaque trait tient dans un bloc (≤ 512 éléments, vérifié). Les deux chemins
 * sont joués DOS À DOS, deux tours entrelacés, et doivent rendre les MÊMES
 * octets (sinon la mesure compare deux calculs différents).
 */
function vifUbo(frames = 200) {
  const w = LARGEUR
  const h = HAUTEUR
  const v = vueCentree(w, h, 1)
  const clip: Rect = { x0: -w / 2, y0: -h / 2, x1: w / 2, y1: h / 2 }
  const rendu: Rendu = { durete: 0, plafond: 1, accumulation: 1 }
  const trait = (xs: number[], ys: number[], rs: number[]) => {
    const l = { n: xs.length, x: Float64Array.from(xs), y: Float64Array.from(ys), r: Float64Array.from(rs), o: null }
    const el = decimer(l, tolerancesPour(1, 2 * Math.max(...rs)), nouveauxElements(64))
    const cel = construireCellules(el, tailleCellule(el, 1), 1, clip, nouvellesCellules(64))
    return { el, cel }
  }
  const zig = (() => {
    const xs: number[] = []
    const ys: number[] = []
    const rs: number[] = []
    for (let i = 0; i <= 400; i++) {
      const t = i / 400
      const passe = Math.min(7, Math.floor(t * 8))
      const f = t * 8 - passe
      xs.push(-w / 2 + 120 + (passe % 2 === 0 ? f : 1 - f) * (w - 240))
      ys.push(-h / 2 + 140 + passe * ((h - 280) / 7) + f * ((h - 280) / 7))
      rs.push(160)
    }
    return [trait(xs, ys, rs)]
  })()
  const sinus = (() => {
    let graine = 5
    const hasard = () => ((graine = (graine * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
    const res: ReturnType<typeof trait>[] = []
    for (let k = 0; k < 50; k++) {
      const y0 = -h / 2 + 160 + hasard() * (h - 320)
      const ph = hasard() * 6
      const xs: number[] = []
      const ys: number[] = []
      const rs: number[] = []
      for (let i = 0; i <= 40; i++) {
        const t = i / 40
        xs.push(-w / 2 + 240 + t * (w - 480))
        ys.push(y0 + 120 * Math.sin(ph + t * 5))
        rs.push(120 * (0.5 + 0.3 * Math.sin(t * 3)))
      }
      res.push(trait(xs, ys, rs))
    }
    return res
  })()
  const progUbo = programme(null, FS_UBO_PRODUCTION)
  gl.uniformBlockBinding(progUbo.p, gl.getUniformBlockIndex(progUbo.p, 'Bloc'), 0)
  const c8 = cible(w, h, 'rgba8')
  const fond: [number, number, number, number] = [PAPIER[0], PAPIER[1], PAPIER[2], 1]
  const mesurer = (traits: ReturnType<typeof trait>[]) => {
    const lots: LotGPU[] = []
    const blocs: WebGLBuffer[] = []
    let elements = 0
    let cellules = 0
    let evals = 0
    for (const t of traits) {
      if (t.el.n > 512) throw new Error(`variante UBO : ${t.el.n} éléments > 512`)
      const lot = empaqueter([{ elements: t.el, cellules: t.cel, rendu, couleur: [0.2, 0.3, 0.8] }])
      lots.push(televerser(lot))
      const bloc = gl.createBuffer()!
      gl.bindBuffer(gl.UNIFORM_BUFFER, bloc)
      const contenu = new Float32Array(4096)
      contenu.set(lot.donnees.subarray(lot.baseElements * 4, (lot.baseElements + 2 * t.el.n) * 4))
      gl.bufferData(gl.UNIFORM_BUFFER, contenu, gl.STATIC_DRAW)
      blocs.push(bloc)
      elements += t.el.n
      cellules += t.cel.n
      for (let c = 0; c < t.cel.n; c++) {
        const S = t.cel.taille
        const x0 = Math.max(t.cel.cx[c]! * S, -w / 2)
        const x1 = Math.min((t.cel.cx[c]! + 1) * S, w / 2)
        const y0 = Math.max(t.cel.cy[c]! * S, -h / 2)
        const y1 = Math.min((t.cel.cy[c]! + 1) * S, h / 2)
        if (x1 > x0 && y1 > y0) evals += (x1 - x0) * (y1 - y0) * t.cel.k[c]!
      }
    }
    // Le dessin : un lot (et son bloc) par trait, comme un mesh posé par trait.
    const dessin = (ubo: boolean) => {
      const prog = ubo ? progUbo : PROG
      gl.bindFramebuffer(gl.FRAMEBUFFER, c8.fbo)
      gl.viewport(0, 0, w, h)
      gl.disable(gl.DEPTH_TEST)
      gl.clearColor(fond[0], fond[1], fond[2], fond[3])
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(prog.p)
      gl.uniform4f(prog.uLocalVersClip, v.sx, v.sy, v.ox, v.oy)
      gl.uniform1f(prog.uPixel, v.pixel)
      gl.uniform1i(prog.uDonnees, 0)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.activeTexture(gl.TEXTURE0)
      for (let i = 0; i < lots.length; i++) {
        const l = lots[i]!
        gl.bindTexture(gl.TEXTURE_2D, l.tex)
        if (ubo) gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, blocs[i]!)
        gl.uniform1i(prog.uBaseElements, l.baseElements)
        gl.uniform1i(prog.uBaseListes, l.baseListes)
        gl.bindVertexArray(l.vao)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.n)
      }
      gl.bindVertexArray(null)
      gl.disable(gl.BLEND)
    }
    const chronometrer = (ubo: boolean | null) => {
      const t: number[] = []
      for (let i = 0; i < frames + 20; i++) {
        const a = performance.now()
        if (ubo === null) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, c8.fbo)
          gl.clear(gl.COLOR_BUFFER_BIT)
        } else dessin(ubo)
        attendreGPU(c8)
        t.push(performance.now() - a)
      }
      return resume(t.slice(20))
    }
    dessin(false)
    const octetsTexture = lireOctets(c8)
    dessin(true)
    const octetsUbo = lireOctets(c8)
    let differents = 0
    for (let i = 0; i < octetsTexture.length; i++) if (octetsTexture[i] !== octetsUbo[i]) differents++
    let encre = 0
    for (let i = 0; i < octetsTexture.length; i += 4) if (octetsTexture[i] !== octetsTexture[4]) encre++
    const res: Record<string, unknown> = { traits: traits.length, elements, cellules, evaluations: Math.round(evals), octetsDifferents: differents, pxEncre: encre }
    for (let tour = 0; tour < 2; tour++) {
      res[`vide${tour}`] = chronometrer(null)
      res[`texture${tour}`] = chronometrer(false)
      res[`ubo${tour}`] = chronometrer(true)
    }
    liberer(lots)
    for (const b of blocs) gl.deleteBuffer(b)
    return res
  }
  const res = { vif: mesurer(zig), remplissage: mesurer(sinus) }
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, null)
  gl.deleteProgram(progUbo.p)
  c8.liberer()
  return res
}

/* — diagnostic : où part le temps — */

const ADRESSE_DIAG = `
  ivec2 adresse(int n) { return ivec2(n & ${LARGEUR_DONNEES - 1}, n >> ${Math.log2(LARGEUR_DONNEES)}); }
`
const TETE_DIAG = `#version 300 es
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  uniform sampler2D uDonnees;
  uniform float uPixel;
  uniform int uBaseElements;
  uniform int uBaseListes;
  in highp vec2 vLocal;
  flat in ivec2 vListe;
  flat in vec4 vCouleur;
  flat in vec3 vRendu;
  out vec4 sortie;
${ADRESSE_DIAG}`

/** Remplissage seul : les mêmes cellules, aucune liste lue (tramage + mélange). */
const FS_REMPLISSAGE = `${TETE_DIAG}
  void main() {
    float M = 0.001 * float(vListe.y) + 0.0 * uPixel + 0.0 * float(uBaseElements + uBaseListes) + 0.0 * vLocal.x;
    sortie = vec4(vCouleur.rgb * M, M) + 0.0 * texelFetch(uDonnees, ivec2(0), 0) + vec4(0.0 * vRendu, 0.0);
  }`

/** Lectures seules : la liste et les deux texels de chaque élément, sans la géométrie. */
const FS_LECTURE = `${TETE_DIAG}
  void main() {
    float acc = 0.0;
    vec4 quatre = vec4(0.0);
    int k = vListe.y;
    int liste = uBaseListes * 4 + vListe.x;
    for (int i = 0; i < k; i++) {
      if ((i & 3) == 0) quatre = texelFetch(uDonnees, adresse((liste + i) >> 2), 0);
      int e = uBaseElements + 2 * int(quatre[i & 3]);
      vec4 A = texelFetch(uDonnees, adresse(e), 0);
      vec4 B = texelFetch(uDonnees, adresse(e + 1), 0);
      acc += A.x * 1e-9 + B.w * 1e-9;
    }
    float M = clamp(acc, 0.0, 0.001) + 0.0 * uPixel + 0.0 * vLocal.x + 0.0 * vRendu.x;
    sortie = vec4(vCouleur.rgb * M, M);
  }`

/**
 * Lectures DIRECTES : deux texels par élément comme en production, mais
 * l'adresse ne dépend pas de la liste (aucune lecture dépendante). Si c'est
 * nettement plus rapide que `lecture`, le coût est la LATENCE de la double
 * indirection (liste → élément) et recopier les éléments dans les listes paie.
 */
const FS_LECTURE_DIRECTE = `${TETE_DIAG}
  void main() {
    float acc = 0.0;
    int k = vListe.y;
    int base = uBaseElements + 2 * (vListe.x & 1023);
    for (int i = 0; i < k; i++) {
      vec4 A = texelFetch(uDonnees, adresse(base + 2 * i), 0);
      vec4 B = texelFetch(uDonnees, adresse(base + 2 * i + 1), 0);
      acc += A.x * 1e-9 + B.w * 1e-9;
    }
    float M = clamp(acc, 0.0, 0.001) + 0.0 * uPixel + 0.0 * vLocal.x + 0.0 * vRendu.x + 0.0 * float(uBaseListes);
    sortie = vec4(vCouleur.rgb * M, M);
  }`

/** Un seul texel par élément, adresse directe : le coût suit-il le NOMBRE de lectures ? */
const FS_LECTURE_UN = `${TETE_DIAG}
  void main() {
    float acc = 0.0;
    int k = vListe.y;
    int base = uBaseElements + 2 * (vListe.x & 1023);
    for (int i = 0; i < k; i++) {
      vec4 A = texelFetch(uDonnees, adresse(base + 2 * i), 0);
      acc += A.x * 1e-9;
    }
    float M = clamp(acc, 0.0, 0.001) + 0.0 * uPixel + 0.0 * vLocal.x + 0.0 * vRendu.x + 0.0 * float(uBaseListes);
    sortie = vec4(vCouleur.rgb * M, M);
  }`

/**
 * Lectures DIRECTES depuis un bloc UNIFORME (UBO de 16 Ko) au lieu de la
 * texture : même nombre de lectures que `lectureDirecte`. Si c'est nettement
 * plus rapide, ranger les éléments d'un lot dans des UBO (quitte à multiplier
 * les draw calls) est un levier de premier ordre.
 */
const FS_LECTURE_UBO = `${TETE_DIAG}
  layout(std140) uniform Bloc { vec4 uBloc[1024]; };
  void main() {
    float acc = 0.0;
    int k = vListe.y;
    int base = 2 * (vListe.x & 255);
    for (int i = 0; i < k; i++) {
      vec4 A = uBloc[(base + 2 * i) & 1023];
      vec4 B = uBloc[(base + 2 * i + 1) & 1023];
      acc += A.x * 1e-9 + B.w * 1e-9;
    }
    float M = clamp(acc, 0.0, 0.001) + 0.0 * uPixel + 0.0 * vLocal.x + 0.0 * vRendu.x + 0.0 * float(uBaseListes + uBaseElements)
      + 0.0 * texelFetch(uDonnees, ivec2(0), 0).x;
    sortie = vec4(vCouleur.rgb * M, M);
  }`

/**
 * La formule de production, liste lue par QUATRE sans indexation dynamique d'un
 * vec4 (candidate : même calcul, autre forme de boucle).
 */
const FS_DEROULE = `${TETE_DIAG}
  float gAmax;
  float gProduit;
  float gM;
  float gUPrec;
  float gRPrec;
  void contribuer(int idx) {
    int e = uBaseElements + 2 * idx;
    vec4 A = texelFetch(uDonnees, adresse(e), 0);
    vec4 B = texelFetch(uDonnees, adresse(e + 1), 0);
    vec2 w = vLocal - A.xy;
    vec2 D = A.zw;
    float r0 = B.x;
    float dr = B.y;
    float wd = dot(w, D);
    float den = r0 * dot(D, D) + dr * wd;
    float t = den > 0.0 ? clamp((r0 * wd + dr * dot(w, w)) / den, 0.0, 1.0) : (dr > 0.0 ? 1.0 : 0.0);
    float r = r0 + t * dr;
    float d = length(w - t * D);
    if (!(d < r)) return;
    int op = int(B.z);
    float oA = float(op >> 12) * (1.0 / 4095.0);
    float oB = float(op & 4095) * (1.0 / 4095.0);
    float a = mix(oA, oB, t) * (1.0 - smoothstep(min(vRendu.x, 1.0 - uPixel / r), 1.0, d / r));
    float u = B.w + t * length(D);
    if (u - gUPrec > vRendu.z * max(r, gRPrec)) {
      gProduit *= 1.0 - gM;
      gM = a;
    } else {
      gM = max(gM, a);
    }
    gUPrec = u;
    gRPrec = r;
    gAmax = max(gAmax, a);
  }
  void main() {
    gAmax = 0.0;
    gProduit = 1.0;
    gM = 0.0;
    gUPrec = -3.0e38;
    gRPrec = 0.0;
    int k = vListe.y;
    int liste = (uBaseListes * 4 + vListe.x) >> 2;
    for (int i = 0; i < k; i += 4) {
      vec4 q = texelFetch(uDonnees, adresse(liste + (i >> 2)), 0);
      contribuer(int(q.x));
      if (i + 1 < k) contribuer(int(q.y));
      if (i + 2 < k) contribuer(int(q.z));
      if (i + 3 < k) contribuer(int(q.w));
    }
    gProduit *= 1.0 - gM;
    float M = min(mix(gAmax, 1.0 - gProduit, vRendu.y), vCouleur.a);
    sortie = vec4(vCouleur.rgb * M, M);
  }`

/**
 * Temps ×1 de variantes du fragment, jouées DOS À DOS dans les mêmes conditions
 * (seul le rapport entre elles compte sur une machine chargée) : remplissage
 * seul, lectures seules, production. Dit si le coût est dans le tramage des
 * cellules, dans les lectures de texture, ou dans le calcul.
 */
function diagnostic(frames = 200) {
  const s = sceneX1()
  const w = LARGEUR
  const h = HAUTEUR
  const v = vueCentree(w, h, 1)
  const c8 = cible(w, h, 'rgba8')
  const pUbo = programme(null, FS_LECTURE_UBO)
  const bloc = gl.createBuffer()!
  gl.bindBuffer(gl.UNIFORM_BUFFER, bloc)
  const contenu = new Float32Array(4096)
  for (let i = 0; i < contenu.length; i++) contenu[i] = (i % 97) * 0.5
  gl.bufferData(gl.UNIFORM_BUFFER, contenu, gl.STATIC_DRAW)
  gl.uniformBlockBinding(pUbo.p, gl.getUniformBlockIndex(pUbo.p, 'Bloc'), 0)
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, bloc)
  const variantes: [string, Programme][] = [
    ['remplissage', programme(null, FS_REMPLISSAGE)],
    ['lectureUbo', pUbo],
    ['lecture', programme(null, FS_LECTURE)],
    ['lectureDirecte', programme(null, FS_LECTURE_DIRECTE)],
    ['lectureUnTexel', programme(null, FS_LECTURE_UN)],
    ['deroule', programme(null, FS_DEROULE)],
    ['production', PROG],
  ]
  const res: Record<string, unknown> = {}
  // Deux tours entrelacés : une dérive de charge pendant la mesure se voit.
  for (let tour = 0; tour < 2; tour++) {
    for (const [nom, p] of variantes) {
      res[`${nom}${tour}`] = resume(chronoSync(s.lots, c8, v, frames, 1, p))
    }
  }
  c8.liberer()
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, null)
  gl.deleteBuffer(bloc)
  return res
}

declare global {
  interface Window {
    __spike: Record<string, unknown>
  }
}

window.__spike = {
  info,
  verifierTexel,
  exactitudeZigzag,
  exactitudeScene,
  statsK,
  construction,
  traitVif,
  chrono,
  chronoCellules,
  diagnostic,
  vifUbo,
  pret: false,
}

// § 6 f, au DÉMARRAGE : une texture de données qui lit du noir arrête tout.
const texel = verifierTexel(false)
if (!texel.nonNul || !texel.egal) {
  noter(`TEXEL NUL OU FAUX : ${JSON.stringify(texel)}`)
  throw new Error(`texel de données illisible : ${JSON.stringify(texel)}`)
}
window.__spike.pret = true
noter(`prêt — ${info().rendu} — scène ${SCENE.length} traits (${REPARTITION})`)
