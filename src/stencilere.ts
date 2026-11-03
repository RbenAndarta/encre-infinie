import { RenderContainer, type Container, type Renderer } from 'pixi.js'
import { ORDER_UNIT } from './order'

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
/**
 * LES MARQUEURS INERTES (A62 B7, garde) — têtes, encadrements, marqueurs de
 * couleur : des `RenderContainer` qui ne dessinent rien et ne posent un état GL
 * qu'en passe composite d'un calque à planchers. Ils ne sont PAS du contenu :
 * `sceneDrawable` et l'empreinte du cache de tracé (`empreinteDe`) les ignorent
 * — sinon une base vidée coûterait une passe par frame et le cache du tracé se
 * refuserait pour la session.
 */
export const marqueursInertes = new WeakSet<object>()

export function marqueurStencil(mode: ModeStencil, ref: () => number): RenderContainer {
  const m = new RenderContainer((r) => {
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
  marqueursInertes.add(m)
  return m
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

/**
 * L'ENCADREMENT D'UN MESH INDIVIDUEL (B3) — loupe, glissement, verrou
 * d'épaisseur, legacy, doux, aperçu de découpe : deux marqueurs FRÈRES, dans le
 * même parent (trié par zIndex), à ±⅛ de créneau du mesh. Rien d'autre ne tombe
 * entre eux et lui : les meshes d'un conteneur sont à leur `order` (multiples
 * d'un créneau, `ORDER_UNIT`), les doux et hors champ du flux à +½ créneau.
 *
 * Le NETTOYAGE est central : l'événement `removed` du mesh (démontage,
 * destruction, re-parentage vers un AUTRE parent) retire et détruit ses
 * marqueurs. Un `addChild` vers le MÊME parent ne l'émet pas (Pixi 8.19) : c'est
 * sans conséquence, `encadrer` commence par `desencadrer`. Chaque site de POSE
 * ré-encadre donc après son `addChild`, et aucun site de destruction n'a à y
 * penser.
 */
const encadrements = new WeakMap<Container, [RenderContainer, RenderContainer, () => void]>()

export function encadrer(obj: Container, avant: RenderContainer, apres: RenderContainer): void {
  desencadrer(obj)
  const parent = obj.parent
  if (parent === null) {
    avant.destroy()
    apres.destroy()
    return
  }
  avant.zIndex = obj.zIndex - 0.125 / ORDER_UNIT
  apres.zIndex = obj.zIndex + 0.125 / ORDER_UNIT
  // Un parent NON trié (garde B3) ignore le zIndex : l'index fait alors foi,
  // `avant` juste devant le mesh et `apres` juste derrière. Trié, le tri tranche.
  const i = parent.getChildIndex(obj)
  parent.addChildAt(avant, i)
  parent.addChildAt(apres, i + 2)
  const quitter = (): void => desencadrer(obj)
  obj.once('removed', quitter)
  encadrements.set(obj, [avant, apres, quitter])
}

export function desencadrer(obj: Container): void {
  const e = encadrements.get(obj)
  if (e === undefined) return
  encadrements.delete(obj)
  obj.off('removed', e[2])
  for (const m of [e[0], e[1]]) {
    m.removeFromParent()
    m.destroy()
  }
}

/** Le marqueur posé en TÊTE d'un conteneur (meshes, bandes déplacées), s'il y en a un. */
const tetes = new WeakMap<Container, RenderContainer>()

/**
 * Pose (une fois) le marqueur de TÊTE d'un conteneur : trié (zIndex très bas) ou
 * non (index 0). Les meshes d'une ère n'héritent ainsi jamais de l'état laissé
 * par l'ère d'avant (une ère sans chunk n'a pas de conteneur de champ pour le
 * rouvrir).
 */
export function poserTete(c: Container, m: () => RenderContainer): void {
  if (tetes.has(c)) return
  const t = m()
  if (c.sortableChildren) {
    t.zIndex = -1e15
    c.addChild(t)
  } else c.addChildAt(t, 0)
  tetes.set(c, t)
}

/** Le conteneur a-t-il déjà sa tête ? (une lecture de WeakMap) */
export function aTete(c: Container): boolean {
  return tetes.has(c)
}

export function retirerTete(c: Container): void {
  const t = tetes.get(c)
  if (t === undefined) return
  tetes.delete(c)
  t.removeFromParent()
  t.destroy()
}
