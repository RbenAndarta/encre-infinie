import { RenderContainer, type Renderer } from 'pixi.js'

/**
 * LE DOMAINE D'UN VERROU ALPHA PAR LE STENCIL (constat A62, chantier B).
 *
 * Un trait sous Alpha Lock ne dépose son encre que là où son calque en a déjà :
 * le blend `alpha-lock` lit l'ALPHA du tampon du calque. Fusionné dans un autre
 * calque, ce domaine devenait « toute l'encre du fusionné » — le trait débordait
 * sur l'encre du dessous (A62). Le plancher de verrou (`plancherVerrou`, B1) dit
 * le domaine d'origine : l'encre d'`order` ≥ plancher. Il ouvre une ÈRE ; l'alpha
 * ne sait pas la dire, le STENCIL si :
 *  - toute ENCRE d'une ère de rang k ≥ 1 y écrit k (au seul passage de la
 *    profondeur : une encre gommée ne marque rien) ; l'ère 0 n'écrit rien — le
 *    stencil est vidé à chaque calque, et les ères se dessinent dans l'ordre
 *    croissant, donc une étiquette ne fait que monter ;
 *  - un trait VERROUILLÉ teste « étiquette ≥ rang de son plancher », sans rien
 *    écrire ; plancher 0 (verrou natif) = toujours : le comportement d'avant.
 * Les BANDES de gomme n'écrivent rien (ce n'est pas de l'encre) : chaque
 * conteneur d'ère s'ouvre en NEUTRE, et passe en ENCRE après ses bandes.
 *
 * L'état se pose par des MARQUEURS — des `RenderContainer` rangés entre les
 * meshes (spike B0, `docs/atelier/a62/regles-B2.md`) : Pixi les exécute à leur
 * place dans la liste d'instructions (`batch.break` avant chacun), et ne touche
 * au stencil qu'aux changements de cible, par son cache (« désactivé »). Ils
 * n'existent que dans les calques qui portent un plancher de verrou, et ces
 * calques sont toujours en composite (`notifyLockedContent`) : le chemin direct
 * et son cache de scène n'en voient jamais.
 *
 * Le RANG se relit à chaque exécution (`ref`) : un plancher ajouté plus bas
 * décale les rangs, jamais les marqueurs.
 */

type GL = WebGL2RenderingContext

export type ModeStencil = 'neutre' | 'encre' | 'tester'

function glDe(r: unknown): GL | undefined {
  return (r as { gl?: GL }).gl
}

/**
 * Un MARQUEUR : `neutre` (test éteint, masque plein) ; `encre` (rang 0 → neutre ;
 * sinon ALWAYS, REPLACE du rang au passage, masque plein) ; `tester` (LEQUAL :
 * passe si le rang ≤ l'étiquette, rien d'écrit). `ref` : le rang, relu à chaque
 * exécution. Aucune allocation à l'exécution.
 */
export function marqueurStencil(mode: ModeStencil, ref: () => number): RenderContainer {
  return new RenderContainer((r) => {
    const gl = glDe(r)
    if (gl === undefined) return
    const k = mode === 'neutre' ? 0 : ref()
    if (mode === 'neutre' || (mode === 'encre' && k === 0)) {
      gl.disable(gl.STENCIL_TEST)
      gl.stencilMask(0xff)
      return
    }
    gl.enable(gl.STENCIL_TEST)
    if (mode === 'encre') {
      gl.stencilFunc(gl.ALWAYS, k, 0xff)
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE)
      gl.stencilMask(0xff)
    } else {
      gl.stencilFunc(gl.LEQUAL, k, 0xff)
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
      gl.stencilMask(0)
    }
  })
}

/**
 * LE FILET — après (et avant) TOUT rendu d'une racine de calque : test éteint,
 * masque plein (le `CLEAR.ALL` de la cible suivante n'efface le stencil que sous
 * masque plein), et le cache du système de stencil de Pixi vidé, pour qu'il
 * repose fonction et opérations à son prochain mode au lieu de croire les
 * siennes en place (le patron `leverStencil` des tuiles, A44). Une passe qui lève
 * ne laisse ainsi rien de gaté derrière elle.
 */
export function leverStencil(renderer: Renderer): void {
  const gl = glDe(renderer)
  if (gl === undefined) return
  gl.disable(gl.STENCIL_TEST)
  gl.stencilMask(0xff)
  ;(renderer as unknown as { stencil?: { resetState(): void } }).stencil?.resetState()
}

/** Rend `fn` (un rendu de racine) sous filet : levé avant, levé après, même sur
 * une exception. */
export function sousFilet<T>(renderer: Renderer, fn: () => T): T {
  leverStencil(renderer)
  try {
    return fn()
  } finally {
    leverStencil(renderer)
  }
}
