/**
 * Glisser-déposer de RANGÉES (DOM, hors chemin pointeur→pixel) : un FANTÔME
 * visible suit le curseur et un ESPACE pointillé s'ouvre à la destination.
 *
 * Ce code vient TEL QUEL de `installLayerPanel` (tranche 3D (B), demande Reda
 * point 6, gaté par lui) : il est sorti ici pour que le panneau des PALETTES
 * (vague 5 T6) réordonne ses rangées avec le MÊME mécanisme. Le recopier aurait
 * signifié re-signer ses deux garanties durement acquises — la parité de
 * `dropTargetIndex` et le nettoyage multi-instance de la leçon n°55 — dans un
 * second exemplaire qui aurait dérivé au premier correctif.
 *
 * Contrat attendu de l'appelant, identique aux deux panneaux :
 *  • `host` est POSITIONNÉ (les panneaux sont `position: fixed`) — le fantôme y
 *    est ajouté en `absolute` et se place en coordonnées relatives à sa boîte ;
 *  • `rows` contient les rangées, et chaque rangée déposable porte son index de
 *    destination dans `dataset.stack` (les autres enfants sont ignorés : entête
 *    de groupe replié, rangée « Fond de canvas », espaces de dépôt) ;
 *  • la feuille de style de l'appelant porte les trois classes `glisse`,
 *    `drag-ghost` et `drop-gap` — elles sont posées ici, jamais en ligne (un
 *    style en ligne neutraliserait silencieusement la feuille, leçon n°83).
 */

export interface RowDragApi {
  /** Index de pile visé par un dépôt à `clientY` : la rangée AFFICHÉE la plus
   * proche (les entêtes de groupe et les membres repliés faussaient l'ancien
   * calcul « delta × hauteur de rangée »). */
  dropTargetIndex(clientY: number): number
  /** Arme un glisser depuis un `pointerdown` déjà filtré par l'appelant (bouton
   * gauche, modificateurs, propagation). `onClick` = geste sans déplacement ;
   * `onDrop(target)` reçoit l'index de pile BRUT — l'appelant garde sa propre
   * condition de validité. */
  begin(
    e: PointerEvent,
    row: HTMLElement,
    onClick: () => void,
    onDrop: (target: number) => void,
  ): void
}

export function installRowDrag(host: HTMLElement, rows: HTMLElement): RowDragApi {
  function dropTargetIndex(clientY: number): number {
    let best = -1
    let bestD = Infinity
    for (const el of rows.children) {
      const ds = (el as HTMLElement).dataset.stack
      if (ds === undefined) continue
      const r = (el as HTMLElement).getBoundingClientRect()
      const d = Math.abs(clientY - (r.top + r.bottom) / 2)
      if (d < bestD) {
        bestD = d
        best = Number(ds)
      }
    }
    return best
  }

  /** Le calcul `dropTargetIndex` est INCHANGÉ : la rangée source reste en flux
   * (juste dimmée) et l'espace est RETIRÉ avant chaque mesure puis réinséré —
   * les rangées mesurées gardent donc leur position naturelle. Panel DOM,
   * événements discrets (jamais par pointermove de tracé) : hors chemin chaud. */
  function begin(
    e: PointerEvent,
    row: HTMLElement,
    onClick: () => void,
    onDrop: (target: number) => void,
  ): void {
    const pid = e.pointerId
    const startY = e.clientY
    const srcRect = row.getBoundingClientRect()
    const grabDY = e.clientY - srcRect.top
    let panelRect = host.getBoundingClientRect()
    let dragging = false
    let ghost: HTMLElement | null = null
    let gap: HTMLDivElement | null = null

    // Retire TOUS les espaces avant une mesure : garantit dropTargetIndex
    // intact même si un 2e doigt glisse une autre rangée en même temps
    // (chaque closure ne connaît que SON gap — garde hot-path B).
    const clearGaps = (): void => {
      for (const g of rows.querySelectorAll('.drop-gap')) g.remove()
    }

    const startDrag = (): void => {
      dragging = true
      panelRect = host.getBoundingClientRect()
      row.classList.add('glisse') // source dimmée, laissée en flux
      ghost = row.cloneNode(true) as HTMLElement
      ghost.classList.remove('glisse')
      ghost.classList.add('drag-ghost')
      ghost.style.width = `${srcRect.width}px`
      ghost.style.left = `${srcRect.left - panelRect.left}px`
      host.appendChild(ghost)
      gap = document.createElement('div')
      gap.className = 'drop-gap'
      gap.style.height = `${row.offsetHeight}px`
    }

    const update = (clientY: number): void => {
      if (ghost) ghost.style.top = `${clientY - grabDY - panelRect.top}px`
      // mesurer SANS aucun espace (les retirer d'abord) → dropTargetIndex
      // intact, puis placer le nôtre du côté de la rangée cible selon son
      // milieu (cohérent avec le drop)
      clearGaps()
      const target = dropTargetIndex(clientY)
      let ref: HTMLElement | null = null
      for (const el of rows.children) {
        if ((el as HTMLElement).dataset.stack === String(target)) {
          ref = el as HTMLElement
          break
        }
      }
      if (gap && ref) {
        const r = ref.getBoundingClientRect()
        if (clientY < (r.top + r.bottom) / 2) rows.insertBefore(gap, ref)
        else rows.insertBefore(gap, ref.nextSibling)
      }
    }

    const cleanup = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      row.classList.remove('glisse')
      if (ghost && ghost.parentNode) ghost.remove()
      if (gap && gap.parentNode) gap.remove()
      ghost = null
      gap = null
    }

    const move = (ev: PointerEvent): void => {
      if (ev.pointerId !== pid) return
      if (!dragging && Math.abs(ev.clientY - startY) > 6) startDrag()
      if (dragging) update(ev.clientY)
    }
    const cancel = (ev: PointerEvent): void => {
      if (ev.pointerId !== pid) return
      cleanup() // pointercancel : nettoyage SANS drop
    }
    const up = (ev: PointerEvent): void => {
      if (ev.pointerId !== pid) return
      const wasDragging = dragging
      cleanup() // retire l'espace AVANT de mesurer (layout naturel)
      if (!wasDragging) {
        onClick()
        return
      }
      clearGaps() // parité dropTargetIndex même si un autre drag laisse un gap
      onDrop(dropTargetIndex(ev.clientY))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }

  return { dropTargetIndex, begin }
}
