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
  /** Un GESTE est en cours : tracé, gomme, lasso, CUTTER, déplacement,
   * transformation — les six de `gestureActive`. Distinct d'`isDrawing`, qui
   * n'arbitre que la molette et ignore la transformation : celui-ci VERROUILLE
   * undo/redo, comme Procreate. */
  gestureActive(): boolean
  /** tap bref à 2 doigts */
  undo(): void
  /** tap bref à 3 doigts */
  redo(): void
  /** SCRUB à 3 doigts (va-et-vient) = vider le calque actif. Le hook fait le
   * travail ET l'annonce : ce module ne connaît ni les calques ni le DOM. */
  scrubClear(): void
}

export interface Navigation {
  /** Vrai si ce pointerdown appartient à la navigation (le dessin doit l'ignorer). */
  capturesPointer(e: PointerEvent): boolean
  /** Diagnostic du scrub à trois doigts (4.15), exposé en `__encre.scrub()`.
   * Il sert à RÉGLER le seuil de dérive sur une vraie main plutôt que sur mon
   * idée de ce qu'est un frottement — cf. `docs/tests-tablette.md` §6. */
  scrubDiag(): {
    /** Plus grande dérive relative vue sur un demi-tour candidat (session). */
    deriveVue: number
    /** Seuil au-delà duquel un demi-tour est refusé. */
    deriveSeuil: number
    /** Demi-tours RETENUS, et demi-tours refusés par la dérive (session). */
    demiToursVus: number
    refusesParDerive: number
    /** Les trois autres seuils, pour que la lecture se suffise à elle-même. */
    passePx: number
    demiToursExiges: number
    fenetreMs: number
  }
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

  /**
   * ═══ SCRUB À TROIS DOIGTS = VIDER LE CALQUE (tranche 4.15) ═══
   *
   * CE QUE DIT LA SOURCE, et c'est un geste MULTI-TOUCH, pas un geste de tracé :
   * « **Three-Finger Scrub** (va-et-vient latéral) = vider le calque (Clear) »
   * (`docs/procreate-handbook/interface-gestures.md:87`, repris au glossaire des
   * gestes composés `actions.md:218` — « Scrub (3 doigts) » — et à la rangée
   * *Layer content* `actions.md:214`). Le comparatif (§1.1) le chiffre pareil :
   * « Scrub 3 doigts = vider le calque | `nav.ts` ne mesure que `tapMax` |
   * détection de va-et-vient ».
   *
   * CE QUE ÇA ÉCARTE GRATUITEMENT : le faux positif redouté — « hachurer vite
   * EST un frottement » — n'existe pas ici. On ne hachure pas à trois doigts, et
   * un trait en cours est de toute façon déjà mort quand le troisième arrive
   * (`hooks.cancelStroke()` part au DEUXIÈME doigt, plus bas). Le détecteur vit
   * donc dans la navigation, jamais dans la chaîne d'ingestion.
   *
   * CE QUI RESTE À ÉCARTER, et ce sont les vrais voisins :
   * - le **tap à 3 doigts = redo** : il exige `!tapMoved` et < 350 ms. Un scrub
   *   lève `tapMoved` dès son premier vrai déplacement (ci-dessous) — sans ça,
   *   un frottement bref aurait vidé le calque PUIS rétabli ;
   * - un **pincement** : la mesure porte sur le CENTROÏDE, que des doigts qui
   *   s'écartent ne déplacent pas ;
   * - un **cercle** : et celui-là m'a eu. J'avais écrit qu'un mouvement
   *   circulaire « ne produit jamais de demi-tour franc » — c'est FAUX, et le
   *   banc l'a montré en vidant le calque : projeté sur un axe FIXE, un cercle
   *   est exactement une sinusoïde, donc un va-et-vient parfait. Une projection
   *   ne peut pas distinguer les deux, par construction : elle jette justement
   *   ce qui les sépare. D'où la mesure de DÉRIVE LATÉRALE ci-dessous — un vrai
   *   frottement revient sur ses pas, un cercle s'écarte d'un rayon entier ;
   * - un **appui qui tremble** : chaque passe doit valoir `SCRUB_PASSE_PX`.
   *
   * SÛRETÉ : trois demi-tours d'au moins 40 px, tous dans la même seconde, à
   * trois doigts simultanés, hors de tout geste en cours — et l'effet est UN pas
   * d'undo annoncé par un toast. Un faux positif est censé être impossible ; il
   * resterait réparable d'un ⌘Z, et l'utilisateur saurait de quoi.
   */
  /** Amplitude minimale d'une passe, en px ÉCRAN — c'est la main qu'on mesure,
   * pas le document (un seuil en px monde vaudrait mille fois plus au dézoom). */
  const SCRUB_PASSE_PX = 40
  /** Retour exigé pour déclarer un demi-tour : hystérésis, pour qu'un tremblement
   * au sommet d'une passe n'en compte pas trois. */
  const SCRUB_RETOUR_PX = 12
  /** Demi-tours exigés — → ← → ←. Deux suffiraient à décrire un va-et-vient ;
   * trois est le cran de SÛRETÉ, et c'est le seul chiffre de cette tranche qui
   * demande un avis à la main (cf. docs/tests-tablette.md). */
  const SCRUB_DEMI_TOURS = 3
  /** Au-delà, le va-et-vient n'est plus un FROTTEMENT : le compteur repart de
   * zéro sans rien déclencher. */
  const SCRUB_FENETRE_MS = 1000
  /**
   * Dérive LATÉRALE tolérée sur une passe, en fraction de son amplitude — le
   * seul critère qui sépare un frottement d'un cercle (cf. l'encadré).
   *
   * Un cercle donne exactement 1,0 : sa demi-passe couvre 2r le long de l'axe ET
   * 2r en travers. Un frottement humain reste sous 0,2 (la main revient sur ses
   * pas). 0,35 laisse donc largement passer un frottement en arc — 42 px de
   * travers sur une passe de 120 — tout en rejetant un cercle par un facteur
   * trois.
   */
  const SCRUB_DERIVE_RATIO = 0.35

  /** Axe du va-et-vient (unitaire), figé sur la première passe ; `scrubDir` à 0
   * = pas encore de direction, donc rien à compter. */
  let scrubAxeX = 0
  let scrubAxeY = 0
  let scrubDir = 0
  /** Abscisse du centroïde le long de l'axe, et les deux bornes de la passe
   * courante (départ, extrême atteint). */
  let scrubS = 0
  let scrubDebut = 0
  let scrubExtreme = 0
  /** Ordonnée PERPENDICULAIRE à l'axe, et son enveloppe sur la passe courante :
   * c'est elle qui dit si la main revient sur ses pas ou décrit une boucle. */
  let scrubW = 0
  let scrubWMin = 0
  let scrubWMax = 0
  let scrubTours = 0
  let scrubDernierTour = 0
  /** Dernier centroïde, en px écran. */
  let scrubCX = 0
  let scrubCY = 0
  /** UN geste = UN effet (même règle que « un clic = un trait effacé »,
   * leçon n°19) : continuer à frotter ne re-vide pas. Ne retombe qu'au lever du
   * DERNIER doigt, pour qu'un troisième doigt qui vacille ne rouvre pas le
   * droit de vider. */
  let scrubFait = false
  /** Diagnostic de SESSION (jamais remis à zéro par un geste, comme l'angle max
   * de la 4.13) : la plus grande dérive relative vue sur un demi-tour candidat,
   * le nombre de demi-tours retenus, et le nombre refusés par la dérive. Lu par
   * `__encre.scrub()` — c'est l'instrument du réglage à la main. */
  let scrubDeriveVue = 0
  let scrubDeriveRefus = 0
  let scrubToursVus = 0

  /**
   * Point de sortie du centroïde, RÉUTILISÉ d'un appel à l'autre — même contrat
   * que le point de sortie de `stabilize.ts` : on lit `.x`/`.y` tout de suite,
   * on ne STOCKE jamais la référence. Il est lu une fois par `pointermove` de la
   * phase à trois doigts, soit jusqu'à ~240 fois par seconde : un objet neuf par
   * appel serait autant d'allocations sur un chemin d'entrée.
   */
  const centro = { x: 0, y: 0 }

  /** Centroïde des contacts courants. Le centroïde et non un doigt : c'est la
   * MAIN qui frotte, et il est insensible au pincement par construction. */
  const centroide = (): { x: number; y: number } => {
    let sx = 0
    let sy = 0
    for (const t of touches.values()) {
      sx += t.x
      sy += t.y
    }
    const n = touches.size || 1
    centro.x = sx / n
    centro.y = sy / n
    return centro
  }

  /** Arme la détection sur la pose courante : appelé quand le TROISIÈME doigt
   * arrive, et à chaque fois qu'on y revient. */
  const scrubArmer = (): void => {
    const c = centroide()
    scrubCX = c.x
    scrubCY = c.y
    scrubAxeX = 0
    scrubAxeY = 0
    scrubDir = 0
    scrubS = 0
    scrubDebut = 0
    scrubExtreme = 0
    scrubW = 0
    scrubWMin = 0
    scrubWMax = 0
    scrubTours = 0
    scrubDernierTour = 0
  }

  /** Sortie complète, `scrubFait` compris — au lever du dernier doigt et au
   * `blur` (leçon n°71 : un état de geste a une sortie qui ne dépend pas du
   * retour du pointeur). */
  const scrubOublier = (): void => {
    scrubArmer()
    scrubFait = false
  }

  /** Un échantillon de frottement : avance la détection d'un pas, et déclenche
   * le vidage si le compte y est. Ne rend rien — le seul effet observable est
   * l'appel au hook, et le diagnostic ci-dessous. */
  const scrubEchantillon = (cx: number, cy: number): void => {
    const dx = cx - scrubCX
    const dy = cy - scrubCY
    scrubCX = cx
    scrubCY = cy
    const now = performance.now()
    if (scrubDir === 0) {
      // Première passe : l'axe se fige sur la direction du premier vrai
      // déplacement. Sous le pixel, c'est du bruit de contact — on attend.
      const n = Math.hypot(dx, dy)
      if (n < 1) return
      scrubAxeX = dx / n
      scrubAxeY = dy / n
      scrubDir = 1
      scrubS = 0
      scrubDebut = 0
      scrubExtreme = 0
      scrubW = 0
      scrubWMin = 0
      scrubWMax = 0
      scrubDernierTour = now
      return
    }
    // Fenêtre : un aller-retour qui traîne n'est pas un frottement. On repart de
    // la position courante SANS toucher à l'axe — la main n'a pas changé d'idée,
    // elle a été trop lente.
    if (scrubTours > 0 && now - scrubDernierTour > SCRUB_FENETRE_MS) {
      scrubTours = 0
      scrubDebut = scrubS
      scrubExtreme = scrubS
      scrubWMin = scrubW
      scrubWMax = scrubW
    }
    scrubS += dx * scrubAxeX + dy * scrubAxeY
    // Perpendiculaire de l'axe : (−axeY, axeX).
    scrubW += dx * -scrubAxeY + dy * scrubAxeX
    if (scrubW < scrubWMin) scrubWMin = scrubW
    if (scrubW > scrubWMax) scrubWMax = scrubW
    let demiTour = false
    if (scrubDir > 0) {
      if (scrubS > scrubExtreme) scrubExtreme = scrubS
      demiTour = scrubExtreme - scrubDebut >= SCRUB_PASSE_PX && scrubS <= scrubExtreme - SCRUB_RETOUR_PX
    } else {
      if (scrubS < scrubExtreme) scrubExtreme = scrubS
      demiTour = scrubDebut - scrubExtreme >= SCRUB_PASSE_PX && scrubS >= scrubExtreme + SCRUB_RETOUR_PX
    }
    if (!demiTour) return
    /**
     * LA PASSE ÉTAIT-ELLE RECTILIGNE ? C'est ici, et pas dans le critère axial,
     * que se joue la différence entre frotter et tourner. Si la main s'est
     * écartée de l'axe de plus de `SCRUB_DERIVE_RATIO` fois l'amplitude qu'elle
     * vient de parcourir, ce n'est pas un va-et-vient : on ne compte pas ce
     * demi-tour, ET on désarme complètement (compteur à zéro, axe à re-figer au
     * prochain mouvement). Sur un cercle, ce désarmement retombe à chaque
     * quart de tour et le compteur ne monte jamais.
     */
    const ampl = Math.abs(scrubExtreme - scrubDebut)
    const ratio = ampl > 0 ? (scrubWMax - scrubWMin) / ampl : 0
    // DIAGNOSTIC (`__encre.scrub()`) : le ratio de dérive de CHAQUE demi-tour
    // candidat, retenu au maximum sur la session. C'est le seul chiffre qui
    // permette de régler ce seuil sur une VRAIE main — sans lui, « ça ne se
    // déclenche pas » resterait indécidable entre le geste, la main et le
    // seuil (leçon n°64). Un maximum et non un journal : une valeur lisible,
    // pas une ligne par mouvement.
    if (ratio > scrubDeriveVue) scrubDeriveVue = ratio
    if (ratio > SCRUB_DERIVE_RATIO) {
      scrubDeriveRefus++
      scrubDir = 0
      scrubTours = 0
      return
    }
    scrubTours++
    scrubToursVus++
    scrubDir = -scrubDir
    scrubDebut = scrubExtreme
    scrubExtreme = scrubS
    scrubWMin = scrubW
    scrubWMax = scrubW
    scrubDernierTour = now
    if (scrubTours < SCRUB_DEMI_TOURS || scrubFait) return
    /**
     * Le verrou de geste (un lasso, un déplacement, une transformation au stylet
     * pendant que la main pose trois doigts) n'est PAS ici : il est dans le
     * hook, avec le toast qui l'annonce — même forme que `shellHooks.onUndo`,
     * qui refuse et le DIT. Un refus muet serait le pire silence possible sur le
     * geste le plus indiscernable du projet.
     *
     * Conséquence assumée : le latch tombe même quand le hook refuse, donc un
     * geste refusé ne se rattrape pas tout seul si la main continue de frotter.
     * C'est exactement ce que le message demande — terminer, puis refaire le
     * geste — et c'est plus sûr qu'un vidage qui surviendrait à retardement au
     * milieu d'un frottement déjà commencé.
     */
    scrubFait = true
    hooks.scrubClear()
  }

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
      // Le TROISIÈME doigt arme le frottement sur la pose courante (4.15) —
      // c'est la MONTÉE vers trois. La DESCENTE (un quatrième doigt qui se
      // lève) ré-arme de son côté, dans `release` : le va-et-vient se compte
      // toujours sur une main posée, jamais à cheval sur un changement du
      // nombre de contacts, où le centroïde saute d'un coup.
      if (touches.size === 3) scrubArmer()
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
      return
    }
    /**
     * TROIS doigts : le frottement (4.15). C'est la seule chose que trois
     * contacts fassent — la caméra, elle, ne bouge pas (la branche ci-dessus
     * exige exactement deux doigts, et c'était déjà le cas avant cette tranche).
     *
     * ⚠️ EFFET DE BORD DÉCLARÉ ET MESURÉ : ce branchement REND À JOUR les
     * positions du `touches` pendant la phase à trois doigts, ce que personne ne
     * faisait. Un passage 3 → 2 repartait donc des positions du POSÉ, et le
     * premier mouvement à deux doigts sautait de toute la distance parcourue à
     * trois — **204 px mesurés pour un mouvement demandé de 4 px**, contre 4 px
     * exactement depuis ce diff (champ témoin, banc 15). C'est une conséquence
     * directe du sujet (il me faut le centroïde courant), pas un « tant qu'on y
     * est » ; mais ça ferme un défaut de pan qui n'était pas le mien, et ça se
     * dit plutôt que ça ne se découvre.
     */
    if (e.pointerType === 'touch' && touches.has(e.pointerId) && touches.size === 3) {
      const t = touches.get(e.pointerId)!
      t.x = e.clientX
      t.y = e.clientY
      const c = centroide()
      // `tapMoved` AVANT toute autre conséquence : un frottement n'est pas un
      // tap, et sans cette ligne un scrub bref aurait vidé le calque puis
      // déclenché le REDO du tap à trois doigts au relâché.
      if (Math.abs(c.x - scrubCX) + Math.abs(c.y - scrubCY) > 1.5) tapMoved = true
      scrubEchantillon(c.x, c.y)
    }
  })

  const release = (e: PointerEvent): void => {
    if (e.pointerId === panPointer) {
      panPointer = -1
      if (e.type === 'pointerup') lacherPan()
    }
    // Sortie du frottement au lever du DERNIER doigt — y compris quand le geste
    // n'a jamais atteint trois contacts (`scrubOublier` est idempotent) et quand
    // il se termine par une ANNULATION système, que le `release` couvre aussi.
    if (touches.has(e.pointerId) && touches.size === 1) scrubOublier()
    const retire = touches.delete(e.pointerId)
    // DESCENTE 4 → 3 : la moitié symétrique de l'armement du posé, et elle
    // manquait. Le centroïde d'une main SAUTE quand un contact disparaît (un
    // tiers de la distance au doigt levé) : sans ré-armement, le premier
    // échantillon d'après lirait ce saut comme un déplacement de la main, et il
    // pouvait à lui seul compter un faux demi-tour. On repart donc de la
    // nouvelle pose — après le `delete`, pour que le centroïde soit celui des
    // trois doigts qui RESTENT et non des quatre.
    if (retire && touches.size === 3) scrubArmer()
    if (retire && touches.size === 0 && tapMax >= 2) {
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
    // Le frottement se démonte ici aussi (4.15). Il ne peut pas se déclencher
    // tout seul — il faut trois contacts ET un va-et-vient — mais un compteur de
    // demi-tours laissé à 2 par un onglet quitté ferait déclencher le PROCHAIN
    // frottement un demi-tour trop tôt. La `Map` des contacts, elle, n'est pas
    // purgée ici : c'est une fuite CONNUE et consignée au backlog tactile de
    // `docs/vague4-tranches.md`, antérieure à cette tranche.
    scrubOublier()
  })

  return {
    // Un doigt seul dessine ; à partir de deux doigts c'est de la navigation.
    capturesPointer: (e) => isMousePan(e) || (e.pointerType === 'touch' && touches.size >= 2),
    scrubDiag: () => ({
      deriveVue: +scrubDeriveVue.toFixed(3),
      deriveSeuil: SCRUB_DERIVE_RATIO,
      demiToursVus: scrubToursVus,
      refusesParDerive: scrubDeriveRefus,
      passePx: SCRUB_PASSE_PX,
      demiToursExiges: SCRUB_DEMI_TOURS,
      fenetreMs: SCRUB_FENETRE_MS,
    }),
  }
}
