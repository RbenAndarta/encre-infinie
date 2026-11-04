/**
 * `O` TENU + GLISSER = OPACITÉ DU CALQUE ACTIF (Calques T11b, spec
 * `docs/ui-procreate/2-calques-couleurs.md` § A5, le raccourci « deux doigts »
 * de Procreate porté au clavier + pointeur).
 *
 * `O` tenu (sans modificateur, hors saisie) arme le geste et le MONTRE : une
 * barre sous la barre haute, « Opacité du calque · 72 % », piste remplie. Un
 * posé sur la toile, puis un glisser horizontal n'importe où : 400 px CSS = 100 %
 * (vers la droite = plus opaque), par pas de 1 %, aperçu en direct par le chemin
 * du curseur du panneau (`apercu` = `onOpacityLive`). Le relâché ENGAGE (un pas
 * d'historique, `onOpacityCommit`) ; Échap, `pointercancel`, l'onglet quitté :
 * ANNULÉ, l'opacité d'avant rendue, rien d'écrit. Relâcher `O` en cours de
 * glisser ne coupe rien : le geste finit au relâché du pointeur.
 *
 * Hors chemin pointeur→pixel : au posé, une comparaison de booléen quand `O`
 * n'est pas tenu (le cas de tout trait) ; pendant le geste, aucune cuisson,
 * une écriture DOM seulement quand le pourcentage CHANGE.
 */
import { dansUnChamp } from './champs'

export interface OpaciteOHooks {
  /** Le calque actif et son opacité (0-1), ou `null` s'il n'y en a pas. */
  actif(): { id: number; opacite: number } | null
  /** Aperçu en direct, sans historique (le curseur du panneau en cours de glisser). */
  apercu(id: number, v: number): void
  /** Le glisser engagé : un pas d'historique de `de` à `a`. */
  engager(id: number, de: number, a: number): void
}

/** Course horizontale pour 0 → 100 %, en px CSS de viewport (l'unité de `clientX`). */
export const COURSE_OPACITE_O = 400

export function installOpaciteO(h: OpaciteOHooks): { saisir(e: PointerEvent): boolean; enCours(): boolean } {
  const barre = document.createElement('div')
  barre.id = 'opacite-o'
  barre.setAttribute('role', 'status')
  const lib = document.createElement('span')
  lib.className = 'lib'
  lib.textContent = 'Opacité du calque'
  const val = document.createElement('span')
  val.className = 'val'
  const piste = document.createElement('span')
  piste.className = 'piste'
  const aide = document.createElement('span')
  aide.className = 'aide'
  aide.textContent = 'glisser ← →'
  barre.append(lib, piste, val, aide)
  document.body.appendChild(barre)

  let tenu = false
  /** Le geste en cours, `null` hors geste. */
  let geste: { pid: number; id: number; v0: number; x0: number; v: number } | null = null
  let affiche = -1

  const montrer = (v: number): void => {
    const pc = Math.round(v * 100)
    if (pc !== affiche) {
      affiche = pc
      val.textContent = `${pc} %`
      piste.style.setProperty('--v', `${pc}%`)
    }
    if (!barre.classList.contains('visible')) {
      // La barre prend la voie haute : un toast qui l'occupait s'efface.
      document.getElementById('toast')?.classList.remove('visible')
      barre.classList.add('visible')
    }
  }
  const cacher = (): void => {
    barre.classList.remove('visible')
    affiche = -1
  }
  /** Après un geste : la barre reste tant que `O` est tenu (état armé visible). */
  const apresGeste = (): void => {
    const a = tenu ? h.actif() : null
    if (a !== null) montrer(a.opacite)
    else cacher()
  }

  const finir = (engager: boolean): void => {
    const g = geste
    if (g === null) return
    geste = null
    window.removeEventListener('pointermove', move, true)
    window.removeEventListener('pointerup', up, true)
    window.removeEventListener('pointercancel', cancel, true)
    if (engager) {
      if (g.v !== g.v0) h.engager(g.id, g.v0, g.v)
    } else if (g.v !== g.v0) h.apercu(g.id, g.v0)
    apresGeste()
  }
  const move = (e: PointerEvent): void => {
    if (geste === null || e.pointerId !== geste.pid) return
    // Bouton relâché AILLEURS (le `pointerup` n'est jamais arrivé) : engagé tel
    // quel, comme un relâché — l'aperçu montré EST la valeur que la main a posée.
    if (e.buttons === 0) {
      finir(true)
      return
    }
    const brut = geste.v0 + (e.clientX - geste.x0) / COURSE_OPACITE_O
    const v = Math.round(Math.max(0, Math.min(1, brut)) * 100) / 100
    if (v === geste.v) return
    geste.v = v
    h.apercu(geste.id, v)
    montrer(v)
  }
  const up = (e: PointerEvent): void => {
    if (geste === null || e.pointerId !== geste.pid) return
    finir(true)
  }
  const cancel = (e: PointerEvent): void => {
    if (geste === null || e.pointerId !== geste.pid) return
    finir(false)
  }

  window.addEventListener(
    'keydown',
    (e) => {
      // Échap pendant le geste : ANNULÉ, et rien d'autre (consommé — il ne vide
      // pas la sélection, ne referme pas un panneau).
      if (geste !== null && e.key === 'Escape') {
        e.preventDefault()
        e.stopImmediatePropagation()
        finir(false)
        return
      }
      // ⌘ enfoncé pendant que `O` est tenu : sous macOS, le `keyup` d'une lettre
      // relâchée ⌘ tenu n'arrive jamais — `O` resterait armé et le clic suivant
      // réglerait l'opacité au lieu de dessiner. Le geste ⌘ désarme `O` (le
      // glisser en cours, lui, finit normalement au relâché du pointeur).
      if (tenu && (e.key === 'Meta' || e.metaKey)) {
        tenu = false
        if (geste === null) cacher()
        return
      }
      if (e.code !== 'KeyO' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || dansUnChamp(e)) return
      if (e.repeat) return
      tenu = true
      const a = h.actif()
      if (a !== null && geste === null) montrer(a.opacite)
    },
    true,
  )
  window.addEventListener('keyup', (e) => {
    if (e.code !== 'KeyO') return
    tenu = false
    if (geste === null) cacher()
  })
  // L'onglet quitté `O` tenu ne rendra jamais son `keyup` (leçon n°71) : sans ce
  // filet, le clic suivant réglerait l'opacité au lieu de dessiner.
  window.addEventListener('blur', () => {
    tenu = false
    if (geste !== null) finir(false)
    else cacher()
  })

  return {
    enCours: () => geste !== null,
    saisir(e: PointerEvent): boolean {
      // Un SECOND pointeur pendant le glisser (stylet + souris, doigt) est AVALÉ :
      // il ne dessine pas sur le calque en aperçu.
      if (geste !== null) {
        if (e.pointerId !== geste.pid) return true
        // Le MÊME pointeur reposé : son relâché s'est perdu (stylet levé hors de
        // la fenêtre). Le glisser est engagé tel quel, et ce posé repart neuf.
        finir(true)
      }
      if (!tenu || e.button !== 0) return false
      const a = h.actif()
      if (a === null) return false
      geste = { pid: e.pointerId, id: a.id, v0: a.opacite, x0: e.clientX, v: a.opacite }
      window.addEventListener('pointermove', move, true)
      window.addEventListener('pointerup', up, true)
      window.addEventListener('pointercancel', cancel, true)
      montrer(a.opacite)
      return true
    },
  }
}
