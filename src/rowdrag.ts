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
 *    est ajouté en `absolute` et se place depuis la PADDING box de son contenu,
 *    `scrollTop` compris quand c'est `host` lui-même qui défile (le liseré du
 *    panneau, lui, n'est pas repris : voir `update`) ;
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
      // Même conversion que le `top` d'`update`, sur l'autre axe : `scrollLeft`
      // ramène du viewport vers le contenu. Il vaut 0 sur les trois panneaux
      // d'aujourd'hui — non par vertu du `overflow`, qui laisse la boîte
      // défilable des DEUX côtés dès qu'un axe défile (mesuré : `overflow-y:
      // auto` calcule `x: auto`, et même `hidden` reste défilable par script),
      // mais parce que chaque enfant large sait se rétrécir (`.rep-nom` tronque,
      // le champ de renommage porte `min-width: 0`). C'est un invariant tenu par
      // les ENFANTS, donc perdu au premier badge à largeur fixe : le terme est
      // écrit ici pour que l'axe X ne dépende plus d'eux. Figé au démarrage du
      // glisser, à la différence du `top` : un défilement horizontal survenu en
      // cours de geste ne se rattraperait pas — cas sans occurrence tant que
      // rien ne déborde, et qui se verrait à l'œil s'il en avait une.
      ghost.style.left = `${srcRect.left - panelRect.left + host.scrollLeft}px`
      host.appendChild(ghost)
      gap = document.createElement('div')
      gap.className = 'drop-gap'
      gap.style.height = `${row.offsetHeight}px`
    }

    const update = (clientY: number): void => {
      // Le fantôme est un enfant ABSOLU de `host` : son `top` se compte depuis
      // le haut du CONTENU, jamais depuis le haut de la partie visible. Quand
      // `host` est lui-même la boîte qui défile — `#reperes` porte `max-height`
      // + `overflow: auto`, là où les Calques délèguent leur ascenseur à la
      // liste et gardent donc un `scrollTop` de panneau nul — il faut ajouter
      // `scrollTop`, sinon le fantôme est dessiné d'autant TROP HAUT et vient
      // chevaucher les premières rangées pendant que l'espace de dépôt, mesuré
      // en coordonnées de viewport, reste juste : la rangée traînée semble être
      // à deux endroits et sa destination à un troisième. Reste l'épaisseur du
      // LISERÉ de `host` — `panelRect` est sa border box quand le `top` part de
      // sa padding box : 1 px, constant à tout `scrollTop`, hérité du glisser
      // des calques et sans rapport avec ce que corrige la ligne.
      // RELU À CHAQUE MOUVEMENT, jamais mémorisé avec `panelRect` : c'est ce
      // qui immunise le fantôme contre un défilement survenu PENDANT le geste
      // (le contenu recule de S à l'écran, le fantôme avance de S dedans — il
      // ne bouge pas sous le curseur), y compris celui que le navigateur impose
      // en rabotant `scrollTop` quand le retrait de l'espace raccourcit la
      // liste en bout de course. Seul cas non couvert : un défilement SANS
      // mouvement de pointeur, `update` ne courant que sur `pointermove` — le
      // fantôme dérive alors jusqu'au geste suivant, qui le remet en place, et
      // rien de l'état du glisser n'est faussé entre-temps.
      if (ghost) ghost.style.top = `${clientY - grabDY - panelRect.top + host.scrollTop}px`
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
