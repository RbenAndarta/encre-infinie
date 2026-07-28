import type { Camera } from './camera'

/**
 * Navigation : molette/pincement (calibrage du viewer EP), pan trackpad,
 * espace+glisser / clic molette, deux doigts tactiles. Écouteurs natifs
 * non-passifs — la page ne zoome/défile jamais.
 *
 * Calibrage zoom (analyse-zoom-endlesspaper.md) : normalisation deltaMode,
 * correction par périphérique (souris à crans → ±100, trackpad → ×0,625),
 * facteur 1 − 0,0025·Δ clampé [0,7 ; 1,3] par événement, zoom vers le
 * curseur, lissage temporel dans Camera.update.
 */

export interface NavHooks {
  isDrawing(): boolean
  cancelStroke(): void
  /** Un GESTE est en cours (tracé, gomme, lasso, déplacement, transformation).
   * Distinct d'`isDrawing`, qui n'arbitre que la molette et ignore la
   * transformation : celui-ci VERROUILLE undo/redo, comme Procreate. */
  gestureActive(): boolean
  /** tap bref à 2 doigts */
  undo(): void
  /** tap bref à 3 doigts */
  redo(): void
}

export interface Navigation {
  /** Vrai si ce pointerdown appartient à la navigation (le dessin doit l'ignorer). */
  capturesPointer(e: PointerEvent): boolean
}

export function installNavigation(
  surface: HTMLCanvasElement,
  camera: Camera,
  hooks: NavHooks,
): Navigation {
  // --- molette / pincement trackpad ---
  window.addEventListener(
    'wheel',
    (e) => {
      // Molette au-dessus de l'UI (panneaux, popovers, listes) : défilement
      // NATIF — le zoom ne confisque la molette que sur le canvas
      // (retour Reda : « simplifier le scroll dans la partie »).
      if (e.target !== surface) return
      e.preventDefault()
      if (hooks.isDrawing()) return
      const mode = e.deltaMode
      const norm = (d: number) => (mode === 1 ? d * 16 : mode === 2 ? d * camera.viewH : d)
      let dy = norm(e.deltaY)
      const dx = norm(e.deltaX)
      // Souris à crans : gros deltas entiers verticaux (ou deltaMode LINE).
      const notched = mode === 1 || (Math.abs(dy) >= 100 && Number.isInteger(dy) && dx === 0)
      if (e.ctrlKey || e.metaKey || notched) {
        if (dy > 120) dy = 120
        else if (dy < -120) dy = -120
        const d = notched ? Math.sign(dy) * 100 : dy * 0.625
        let f = 1 - 0.0025 * d
        if (f < 0.7) f = 0.7
        else if (f > 1.3) f = 1.3
        camera.zoomAt(e.clientX, e.clientY, f)
      } else {
        camera.panBy(dx, dy)
      }
    },
    { passive: false, capture: true },
  )

  // --- espace+glisser / clic molette = pan à la souris ---
  let spaceHeld = false
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      spaceHeld = true
      e.preventDefault()
    }
  })
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') spaceHeld = false
  })

  let panPointer = -1
  let lastPX = 0
  let lastPY = 0

  // --- deux doigts tactiles = pan + pincement 1:1 ; tap bref 2/3 doigts =
  // undo/redo (façon Procreate) ---
  const touches = new Map<number, { x: number; y: number }>()
  let tapMax = 0
  let tapStart = 0
  let tapMoved = false

  const isMousePan = (e: PointerEvent) =>
    (e.pointerType === 'mouse' || e.pointerType === 'pen') &&
    (e.button === 1 || (e.button === 0 && spaceHeld))

  surface.addEventListener('pointerdown', (e) => {
    if (isMousePan(e)) {
      panPointer = e.pointerId
      lastPX = e.clientX
      lastPY = e.clientY
      try {
        surface.setPointerCapture(e.pointerId)
      } catch {
        // pointeur déjà relâché (stylet sorti de proximité, événement synthétique)
      }
      e.preventDefault()
      return
    }
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (touches.size === 1) {
        tapMax = 1
        tapStart = performance.now()
        tapMoved = false
      }
      if (touches.size > tapMax) tapMax = touches.size
      if (touches.size === 2) hooks.cancelStroke()
    }
  })

  surface.addEventListener('pointermove', (e) => {
    if (e.pointerId === panPointer) {
      camera.panDirect(lastPX - e.clientX, lastPY - e.clientY)
      lastPX = e.clientX
      lastPY = e.clientY
      return
    }
    if (e.pointerType === 'touch' && touches.has(e.pointerId) && touches.size === 2) {
      let ox = 0
      let oy = 0
      for (const [id, t] of touches) {
        if (id !== e.pointerId) {
          ox = t.x
          oy = t.y
        }
      }
      const prev = touches.get(e.pointerId)!
      const pcx = (prev.x + ox) / 2
      const pcy = (prev.y + oy) / 2
      const pd = Math.hypot(prev.x - ox, prev.y - oy)
      const ncx = (e.clientX + ox) / 2
      const ncy = (e.clientY + oy) / 2
      const nd = Math.hypot(e.clientX - ox, e.clientY - oy)
      if (Math.abs(pcx - ncx) + Math.abs(pcy - ncy) > 1.5 || Math.abs(nd - pd) > 3) tapMoved = true
      camera.panDirect(pcx - ncx, pcy - ncy)
      if (pd > 30 && nd > 30) camera.zoomAtDirect(ncx, ncy, nd / pd)
      prev.x = e.clientX
      prev.y = e.clientY
    }
  })

  const release = (e: PointerEvent): void => {
    if (e.pointerId === panPointer) panPointer = -1
    if (touches.delete(e.pointerId) && touches.size === 0 && tapMax >= 2) {
      const dt = performance.now() - tapStart
      // Undo/redo VERROUILLÉS pendant un geste. Ce `pointerup` s'exécute AVANT
      // celui de main.ts (la navigation est installée en premier) : un geste en
      // cours n'y est pas encore retombé, et dépiler sous lui détruirait des
      // ops au lâcher (le geste pousse la sienne après coup).
      if (!tapMoved && dt < 350 && !hooks.gestureActive()) {
        if (tapMax === 2) hooks.undo()
        else hooks.redo()
      }
      tapMax = 0
    }
  }
  surface.addEventListener('pointerup', release)
  surface.addEventListener('pointercancel', release)

  /**
   * FILET DE SORTIE du pan (leçon n°49 : un état de geste se démonte sur CHAQUE
   * sortie, pas seulement la nominale). `release` n'est posé que sur la surface,
   * ce qui suppose que le relâché y revienne — vrai tant que la capture tient.
   * Deux fuites RÉELLES, les mêmes que celles du filet de geste de main.ts :
   * `setPointerCapture` peut échouer (stylet sorti de proximité, événement
   * synthétique — le `catch` du posé), et le relâché tombe alors là où est le
   * pointeur, hors du canvas ; et un changement d'onglet en plein pan ne nous
   * rend jamais la main. `panPointer` resterait armé, donc CHAQUE `pointermove`
   * panoramiquerait pour le reste de la session, sans indicateur ni sortie.
   *
   * Filtré par SON pointeur : le relâché d'un doigt étranger (un bouton tapé de
   * l'autre main pendant le pan) ne termine rien — même règle que le porteur de
   * geste de main.ts, et que le filet de la sidebar. Aucune propagation arrêtée,
   * aucun `preventDefault` : ce filet ne fait que démonter son propre état.
   * Le `blur`, lui, éteint INCONDITIONNELLEMENT (aucun événement de pointeur
   * n'arrivera plus, il n'y a personne à filtrer).
   */
  const oublierPan = (e: PointerEvent): void => {
    if (e.pointerId === panPointer) panPointer = -1
  }
  window.addEventListener('pointerup', oublierPan)
  window.addEventListener('pointercancel', oublierPan)
  window.addEventListener('blur', () => {
    panPointer = -1
    // TROISIÈME exemplaire du même latch : `spaceHeld` n'a de sortie que son
    // `keyup`, et un onglet quitté Espace TENU ne le rend jamais. Le drapeau
    // resterait vrai pour la session — et comme `isMousePan` le lit, le clic
    // gauche suivant PANORAMIQUERAIT au lieu de dessiner, sans indicateur ni
    // sortie. Rien à filtrer ici non plus : plus aucun événement clavier de
    // cette touche n'arrivera.
    spaceHeld = false
  })

  return {
    // Un doigt seul dessine ; à partir de deux doigts c'est de la navigation.
    capturesPointer: (e) => isMousePan(e) || (e.pointerType === 'touch' && touches.size >= 2),
  }
}
