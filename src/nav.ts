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
 *
 * Inertie du pan (4.11) : ce module DÉRIVE la vitesse (px écran/ms, EMA) et la
 * remet à `Camera.startGlide` au relâché ; l'amortissement, lui, vit dans
 * `Camera.update` — aucun second ticker. Les deux sources de pan 1:1 la
 * nourrissent (souris/Espace, deux doigts) ; le pan trackpad par `panBy` non
 * (macOS envoie son propre momentum).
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
      // La molette reprend la main sur la glisse d'inertie AVANT le tri
      // ci-dessous : une molette au-dessus d'un panneau reste un geste de la
      // main, et une caméra qui continue de filer sous un panneau qu'on fait
      // défiler serait exactement l'état sans sortie que Reda refuse. Le
      // trackpad, lui, n'a jamais d'inertie de notre fait : macOS envoie déjà
      // ses propres événements de momentum après le lever des doigts, la nôtre
      // s'y ajouterait (pan par `panBy`, cible seule, lissée à 90 ms).
      camera.stopGlide()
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
      camera.stopGlide() // la touche de pan reprend la main
      e.preventDefault()
    }
  })
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') spaceHeld = false
  })

  /**
   * TOUT posé de pointeur tue la glisse d'inertie — canvas, panneau Calques,
   * sidebar, popovers, second doigt. En phase de CAPTURE sur `window`, comme la
   * fermeture de salve de flèches de main.ts : elle précède tous les autres
   * écouteurs, y compris ceux qui arrêtent la propagation, si bien qu'aucune
   * interaction ne peut commencer pendant que la caméra file encore. La main
   * reprend TOUJOURS la main. Coût : deux affectations par posé, rien par frame.
   */
  window.addEventListener('pointerdown', () => camera.stopGlide(), true)

  let panPointer = -1
  let lastPX = 0
  let lastPY = 0

  // --- vitesse du pan, pour l'inertie du lâcher (tranche 4.11) ---
  // Dérivée en px ÉCRAN/ms — l'unité des deltas de `panDirect`, jamais du monde
  // (leçon n°50). Lissée par EMA : un seul échantillon est du bruit (un
  // `pointermove` peut valoir 1 px en 2 ms, soit un « lancer » à 0,5 px/ms).
  const VEL_TAU_MS = 40
  /** Au-delà, le dernier mouvement est trop vieux pour être un lancer : la main
   * s'était posée avant de lever. C'est ce qui distingue le lâcher POSÉ du
   * lâcher lancé, et ce qui rend un tap (aucun mouvement) inerte par nature. */
  const VEL_STALE_MS = 90
  let velX = 0
  let velY = 0
  let velT = 0

  /** Armement au DÉBUT d'un pan : sans remise à zéro, la vitesse d'un geste
   * précédent lancerait la glisse d'un lâcher lent (l'EMA n'a pas de mémoire de
   * gestes, seulement d'échantillons). */
  const armerVitesse = (): void => {
    velX = 0
    velY = 0
    velT = performance.now()
  }

  /** Un échantillon de pan : EXACTEMENT les deltas passés à `panDirect`.
   * Coût : un `exp` et six opérations par `pointermove` de PAN — jamais sur le
   * chemin du trait, qui ne passe pas par ici. L'A/B « identique au bit » de la
   * tranche décrit donc l'ÉTAT rendu, pas le travail : chaque mouvement de pan
   * paie désormais cette dérivée (des dizaines de ns), et c'est mesurable au
   * profileur même quand aucun pixel ne bouge. */
  const echantillonner = (dx: number, dy: number): void => {
    const now = performance.now()
    const dt = now - velT
    // Deux bornes DIFFÉRENTES, et c'est voulu : le poids se borne à 100 ms (une
    // frame perdue ne doit ni écraser l'EMA ni la laisser intacte), le diviseur
    // garde le dt RÉEL (plancher 1 ms) — le borner ferait passer un mouvement
    // lent arrivé en retard pour un lancer.
    const w = 1 - Math.exp(-(dt < 1 ? 1 : dt > 100 ? 100 : dt) / VEL_TAU_MS)
    const div = dt < 1 ? 1 : dt
    velX += (dx / div - velX) * w
    velY += (dy / div - velY) * w
    velT = now
  }

  /** Lâcher d'un pan : la caméra continue si le dernier mouvement est FRAIS.
   * `pointercancel` n'appelle jamais ceci — un geste avorté ne lance rien. */
  const lacherPan = (): void => {
    if (performance.now() - velT > VEL_STALE_MS) return
    camera.startGlide(velX, velY)
  }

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
      armerVitesse()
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
      if (touches.size === 2) {
        hooks.cancelStroke()
        armerVitesse() // le pan à deux doigts commence ici
      }
    }
  })

  surface.addEventListener('pointermove', (e) => {
    if (e.pointerId === panPointer) {
      const dx = lastPX - e.clientX
      const dy = lastPY - e.clientY
      camera.panDirect(dx, dy)
      echantillonner(dx, dy)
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
      const dx = pcx - ncx
      const dy = pcy - ncy
      camera.panDirect(dx, dy)
      // Vitesse du CENTROÏDE seul : un pincement pur (doigts qui s'écartent,
      // centre immobile) ne lance donc aucune glisse, alors qu'il lève bien
      // `tapMoved`.
      echantillonner(dx, dy)
      if (pd > 30 && nd > 30) camera.zoomAtDirect(ncx, ncy, nd / pd)
      prev.x = e.clientX
      prev.y = e.clientY
    }
  })

  const release = (e: PointerEvent): void => {
    if (e.pointerId === panPointer) {
      panPointer = -1
      if (e.type === 'pointerup') lacherPan()
    }
    if (touches.delete(e.pointerId) && touches.size === 0 && tapMax >= 2) {
      // Glisse au lever du DERNIER doigt seulement : tant qu'il en reste un
      // posé, la main est encore sur le canvas et rien ne doit filer sous elle.
      // `tapMoved` sépare proprement les deux issues d'un geste à deux doigts —
      // il a bougé (glisse possible) ou non (tap undo/redo ci-dessous).
      if (tapMoved && e.type === 'pointerup') lacherPan()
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
    if (e.pointerId === panPointer) {
      panPointer = -1
      // Un pan relâché HORS canvas reste un pan relâché : il lance sa glisse
      // par le même chemin. `release` (surface) s'exécute avant ce filet
      // (window, phase de bouillonnement) et a déjà démonté `panPointer` quand
      // le relâché revient sur le canvas — le second passage est donc inerte,
      // jamais un second lancement.
      if (e.type === 'pointerup') lacherPan()
    }
  }
  window.addEventListener('pointerup', oublierPan)
  window.addEventListener('pointercancel', oublierPan)
  window.addEventListener('blur', () => {
    panPointer = -1
    // Quatrième sortie de la glisse (posé, molette, Espace, et ici) : un onglet
    // quitté ne rendra jamais la main, et une caméra qui filerait encore au
    // retour serait un mouvement que personne n'a demandé.
    camera.stopGlide()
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
