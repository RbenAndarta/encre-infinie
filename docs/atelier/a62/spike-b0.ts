// SPIKE B0 (jetable, hors dépôt) — un marqueur de stencil `RenderContainer` au
// milieu des meshes non batchés : ordre, remises à zéro de Pixi, coût.
import { Container, Mesh, MeshGeometry, RenderContainer, RenderTarget, RenderTexture, Sprite, Texture, BlurFilter, type Renderer } from 'pixi.js'

type GL = WebGL2RenderingContext
const glDe = (r: Renderer): GL => (r as unknown as { gl: GL }).gl

/** Un marqueur : `mode` 'ecrire' (ALWAYS, REPLACE ref), 'tester' (LEQUAL ref, KEEP), 'eteindre'. */
export function marqueur(mode: 'ecrire' | 'tester' | 'eteindre', ref = 1, compteur?: { n: number }): RenderContainer {
  return new RenderContainer((r) => {
    if (compteur) compteur.n++
    const gl = glDe(r as Renderer)
    if (mode === 'eteindre') {
      gl.disable(gl.STENCIL_TEST)
      gl.stencilMask(0xff)
      return
    }
    gl.enable(gl.STENCIL_TEST)
    if (mode === 'ecrire') {
      gl.stencilFunc(gl.ALWAYS, ref, 0xff)
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE)
      gl.stencilMask(0xff)
    } else {
      gl.stencilFunc(gl.LEQUAL, ref, 0xff)
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
      gl.stencilMask(0)
    }
  })
}

function quad(x0: number, y0: number, x1: number, y1: number, tint: number, profondeur: boolean): Mesh {
  const geo = new MeshGeometry({
    positions: new Float32Array([x0, y0, x1, y0, x1, y1, x0, y1]),
    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  })
  const m = new Mesh({ geometry: geo, texture: Texture.WHITE })
  m.tint = tint
  // Comme les chunks : un état à profondeur rend le mesh NON batché.
  if (profondeur) {
    m.state.depthTest = true
    m.state.depthMask = false
  }
  return m
}

/**
 * Scène 64×64 dans une cible MSAA depth+stencil (comme `msaaRT`) :
 *  rouge plein (non batché) · ÉCRIRE 1 · vert moitié gauche · TESTER ≥ 1 · bleu plein
 *  (non batché) · sprite jaune plein (BATCHÉ) · [variante : un filtre] · bleu clair plein
 *  · ÉTEINDRE · magenta coin haut droit.
 * Attendu : gauche = bleu clair (gaté), droite = rouge, coin haut droit magenta.
 */
export function test(r: Renderer, variante: 'base' | 'filtre' | 'recible' = 'base'): Record<string, unknown> {
  const W = 64
  const scene = new Container()
  scene.sortableChildren = true
  const n = { n: 0 }
  const enfants: Container[] = [
    quad(0, 0, W, W, 0xff0000, true),
    marqueur('ecrire', 1, n),
    quad(0, 0, W / 2, W, 0x00ff00, true),
    marqueur('tester', 1, n),
    quad(0, 0, W, W, 0x0000ff, true),
  ]
  const sp = new Sprite(Texture.WHITE)
  sp.width = W
  sp.height = W
  sp.tint = 0xffff00
  enfants.push(sp)
  if (variante === 'filtre') {
    const f = new Container()
    const q = quad(0, 0, 4, 4, 0x000000, false)
    f.addChild(q)
    f.filters = [new BlurFilter({ strength: 1 })]
    enfants.push(f)
  }
  enfants.push(quad(0, 0, W, W, 0x80c0ff, true))
  enfants.push(marqueur('eteindre', 0, n))
  enfants.push(quad(W - 8, 0, W, 8, 0xff00ff, true))
  enfants.forEach((e, i) => { e.zIndex = i; scene.addChild(e) })
  const rt = new RenderTarget({ width: W, height: W, colorTextures: 1, depth: true, stencil: true, antialias: true })
  const tex = RenderTexture.create({ width: W, height: W })
  r.render({ container: scene, target: rt, clear: true, clearColor: [1, 1, 1, 1] })
  if (variante === 'recible') {
    // un rendu vers une AUTRE cible entre deux passes sur rt (comme compose entre deux calques)
    const autre = RenderTexture.create({ width: 8, height: 8 })
    r.render({ container: new Container(), target: autre, clear: true })
    autre.destroy(true)
  }
  r.renderTarget.copyToTexture(rt, tex, { x: 0, y: 0 }, { width: W, height: W }, { x: 0, y: 0 })
  const px = r.extract.pixels(tex).pixels
  const at = (x: number, y: number): string => { const i = (y * W + x) * 4; return `${px[i]},${px[i + 1]},${px[i + 2]}` }
  const g = glDe(r)
  const etatApres = { stencilTest: g.isEnabled(g.STENCIL_TEST), mask: g.getParameter(g.STENCIL_WRITEMASK) }
  rt.destroy()
  tex.destroy(true)
  scene.destroy({ children: true })
  return { variante, gauche: at(8, 40), droite: at(56, 40), coin: at(60, 3), marqueursJoues: n.n, etatApres,
    ok: at(8, 40) === '128,192,255' && at(56, 40) === '255,0,0' && at(60, 3) === '255,0,255' }
}

/** Coût : un marqueur ÉCRIRE avant CHAQUE mesh de chaque calque (borne haute), et ÉTEINDRE en fin de racine. */
const poses: Array<[Container, RenderContainer]> = []
export function marquer(racines: Container[], parMesh: boolean): number {
  const n = { n: 0 }
  for (const racine of racines) {
    const visiter = (c: Container): void => {
      for (const e of [...c.children]) {
        if (e instanceof Mesh && parMesh) {
          const m = marqueur('ecrire', 1, n)
          m.zIndex = e.zIndex
          c.addChildAt(m, c.getChildIndex(e))
          poses.push([c, m])
        } else if (!(e instanceof Mesh)) visiter(e)
      }
    }
    const debut = marqueur('ecrire', 1, n)
    debut.zIndex = -1e9
    racine.addChildAt(debut, 0)
    poses.push([racine, debut])
    visiter(racine)
    const fin = marqueur('eteindre', 0, n)
    fin.zIndex = 1e9
    racine.addChild(fin)
    poses.push([racine, fin])
  }
  ;(window as unknown as { __spikeJoues: { n: number } }).__spikeJoues = n
  return poses.length
}
export function demarquer(): void {
  for (const [c, m] of poses) { c.removeChild(m); m.destroy() }
  poses.length = 0
}
