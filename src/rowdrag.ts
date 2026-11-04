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
 *
 * Le glisser écoute aussi `keydown` le temps du geste : Échap l'ANNULE, sans
 * `preventDefault` — l'appelant garde sa propre réaction à la touche (les
 * popovers se referment comme avant, le geste ne dépose simplement plus rien).
 *
 * ⚠️ Pour qui PILOTE ce module (bancs) : un `pointermove` fabriqué doit porter
 * `buttons: 1`. La valeur par défaut est 0, et `move` la lit comme un bouton
 * relâché ailleurs — le geste se désarmerait au premier mouvement.
 */

/**
 * OÙ L'ESPACE S'OUVRE : la rangée de référence et le côté (`apres` : sous elle).
 * C'est la vérité du dépôt — le lâcher reçoit la MÊME cible que celle qui a
 * placé l'espace (constat C1 : on ne passait que l'index de la rangée la plus
 * proche, sans le côté, et un calque descendu dans la moitié haute d'une
 * rangée atterrissait un cran sous l'espace qu'on lui avait montré).
 */
export interface Cible {
  ref: HTMLElement
  apres: boolean
}

/** Le sens d'un balayage, celui du doigt. */
export type Sens = 'gauche' | 'droite'

/** Course horizontale, en px CSS de viewport, au-delà de laquelle un balayage
 * lâché est VALIDÉ dans le sens du doigt (A3, A7). Exportée : le trackpad des
 * Calques (`wheel` horizontal) cumule jusqu'au MÊME seuil. */
export const SEUIL_BALAYAGE = 32

/**
 * LE BALAYAGE HORIZONTAL (Calques T7, § A3 et A7) — OPT-IN. Sans lui (palettes,
 * entêtes de groupe) le geste est celui d'avant, au bit près : seuil vertical de
 * 6 px, l'horizontale ignorée. Avec lui, rien n'est décidé tant que le pointeur
 * reste à moins de `VERROU` px de son posé sur les DEUX axes ; au franchissement,
 * l'axe dominant gagne pour tout le geste : vertical = le glisser de toujours,
 * horizontal = balayage — ni dépôt ni clic ensuite. Le module ne dessine rien du
 * balayage : il dit à l'appelant quand il commence, où en est le doigt, comment
 * il finit.
 */
export interface Balayage {
  /** L'horizontale vient de gagner : une fois par geste. */
  debut(): void
  /** L'écart horizontal depuis le posé (px CSS de viewport, négatif à gauche),
   * à chaque mouvement du balayage. */
  suivre(dx: number): void
  /** Une fois par geste. `sens` : |dx| ≥ `SEUIL_BALAYAGE` au lâcher ; `null` sinon
   * — lâcher court, Échap, pointercancel, bouton relâché ailleurs, panneau
   * refermé sous le geste : rien ne doit se décider. */
  fin(sens: Sens | null): void
}

export interface RowDragApi {
  /** Index de pile visé par un dépôt à `clientY` : la rangée AFFICHÉE la plus
   * proche (les entêtes de groupe et les membres repliés faussaient l'ancien
   * calcul « delta × hauteur de rangée »). */
  dropTargetIndex(clientY: number): number
  /** Arme un glisser depuis un `pointerdown` déjà filtré par l'appelant (bouton
   * gauche, modificateurs, propagation). `onClick` = geste sans déplacement ;
   * `onDrop(target, cible)` reçoit l'index de pile BRUT de la rangée de
   * référence et la CIBLE où l'espace était ouvert — l'appelant garde sa propre
   * condition de validité. `corriger` (facultatif) déplace la cible avant
   * qu'elle ne serve, à l'affichage comme au dépôt : là où deux places
   * d'espace désignent le même dépôt, l'appelant n'en montre qu'une.
   * `balayage` (facultatif) arme le verrou de direction : voir `Balayage`. */
  begin(
    e: PointerEvent,
    row: HTMLElement,
    onClick: () => void,
    onDrop: (target: number, cible: Cible) => void,
    corriger?: (c: Cible) => Cible,
    balayage?: Balayage,
  ): void
}

export function installRowDrag(host: HTMLElement, rows: HTMLElement): RowDragApi {
  /** Tolérance de survol, en px CSS de viewport — l'unité de `clientX/Y` comme
   * des rects : un lâcher pile sur le liseré de la liste reste un dépôt. */
  const MARGE_SURVOL = 6
  /** Le verrou de direction d'un geste qui peut balayer, en px CSS de viewport
   * (l'unité de `clientX/Y`) : en deçà sur les deux axes, rien n'est décidé. */
  const VERROU = 8

  /** LE POINTEUR EST-IL ENCORE SUR LA LISTE ? `dropTargetIndex` ne lit que le
   * Y : sans cette garde, un lâcher 700 px À CÔTÉ du panneau ou 300 px DESSOUS
   * déposait quand même, sur la rangée la plus proche verticalement (corpus
   * G20). Hors de la liste = ANNULATION, comme Procreate et le Finder — le
   * pointillé de cible s'efface dès qu'on sort, revient dès qu'on rentre, et
   * le lâché ne décide plus rien. Le rect des RANGÉES est CROISÉ avec celui de
   * la boîte qui DÉFILE : la liste des repères n'est pas sa propre boîte
   * défilante et son rect déborde de la partie visible — c'est le défilant qui
   * borne là où la liste ne borne pas. Depuis le bloc 7 (T2), ce défilant est
   * le CORPS du panneau (`.panneau-corps`), sous un en-tête FIXE : croisé avec
   * la seule coquille, survoler le titre ou la barre « ＋ » comptait comme
   * survoler la liste — l'espace s'ouvrait près d'une rangée cachée sous
   * l'en-tête et le lâché y déposait (`banc:drag-rangees`, § 5 bis). Sans
   * corps (Calques : la liste défile elle-même), la coquille borne comme
   * avant. Le corps se cherche au moment du geste, pas à l'installation : la
   * liste des palettes est bâtie hors du document, et le sous-arbre Couleurs
   * déménage entre le dock et la fenêtre (T7). Panneau refermé
   * (`display: none`) : rects tous nuls, donc rien ne survole — même verdict
   * que `hoteVivant`. */
  function surLaListe(clientX: number, clientY: number): boolean {
    const l = rows.getBoundingClientRect()
    const h = (rows.parentElement?.closest('.panneau-corps') ?? host).getBoundingClientRect()
    return (
      clientX >= Math.max(l.left, h.left) - MARGE_SURVOL &&
      clientX <= Math.min(l.right, h.right) + MARGE_SURVOL &&
      clientY >= Math.max(l.top, h.top) - MARGE_SURVOL &&
      clientY <= Math.min(l.bottom, h.bottom) + MARGE_SURVOL
    )
  }

  /** La rangée AFFICHÉE la plus proche de `clientY` (centre à centre). Rendue
   * comme ÉLÉMENT, pas comme index : deux rangées peuvent porter le même
   * `dataset.stack` (l'entête d'un groupe et son membre du haut), et relire
   * l'élément par son index désignait l'entête quand la pointe visait le membre. */
  function rangeeProche(clientY: number): HTMLElement | null {
    let best: HTMLElement | null = null
    let bestD = Infinity
    for (const el of rows.children) {
      if ((el as HTMLElement).dataset.stack === undefined) continue
      const r = (el as HTMLElement).getBoundingClientRect()
      const d = Math.abs(clientY - (r.top + r.bottom) / 2)
      if (d < bestD) {
        bestD = d
        best = el as HTMLElement
      }
    }
    return best
  }

  function dropTargetIndex(clientY: number): number {
    const r = rangeeProche(clientY)
    return r === null ? -1 : Number(r.dataset.stack)
  }

  /** Le calcul `dropTargetIndex` est INCHANGÉ : la rangée source reste en flux
   * (juste dimmée) et l'espace est RETIRÉ avant chaque mesure puis réinséré —
   * les rangées mesurées gardent donc leur position naturelle. Panel DOM,
   * événements discrets (jamais par pointermove de tracé) : hors chemin chaud. */
  function begin(
    e: PointerEvent,
    row: HTMLElement,
    onClick: () => void,
    onDrop: (target: number, cible: Cible) => void,
    corriger?: (c: Cible) => Cible,
    balayage?: Balayage,
  ): void {
    const pid = e.pointerId
    /** LA cible, pour l'espace comme pour le dépôt — une seule fonction, mesurée
     * dans le layout naturel (espaces retirés) : rangée la plus proche, côté
     * par sa moitié, puis la correction de l'appelant. */
    const cibleA = (clientY: number): Cible | null => {
      const ref = rangeeProche(clientY)
      if (ref === null) return null
      const r = ref.getBoundingClientRect()
      const c = { ref, apres: clientY >= (r.top + r.bottom) / 2 }
      return corriger ? corriger(c) : c
    }
    const startY = e.clientY
    const startX = e.clientX
    const srcRect = row.getBoundingClientRect()
    const grabDY = e.clientY - srcRect.top
    let panelRect = host.getBoundingClientRect()
    let dragging = false
    /** L'horizontale a gagné (jamais avec `dragging`) : vrai jusqu'à la SEULE
     * sortie qui rend `balayage.fin` — le lâcher, ou `cleanup` pour toutes les
     * autres. */
    let balaye = false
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
      // LE POINT DE PRISE, pour une feuille qui réduit le fantôme AUTOUR de lui
      // (la mini-rangée des Calques, T11a : le point tenu reste sous le curseur
      // pendant que la rangée rapetisse). Des propriétés PERSONNALISÉES, en px
      // de la boîte de la rangée : une feuille qui ne les lit pas (palettes,
      // pellicule) n'en voit rien — aucune propriété réelle n'est posée en
      // ligne, la leçon n°83 tient.
      ghost.style.setProperty('--prise-x', `${startX - srcRect.left}px`)
      ghost.style.setProperty('--prise-y', `${grabDY}px`)
      host.appendChild(ghost)
      gap = document.createElement('div')
      gap.className = 'drop-gap'
      gap.style.height = `${row.offsetHeight}px`
    }

    const update = (clientX: number, clientY: number): void => {
      // Le fantôme est un enfant ABSOLU de `host` : son `top` se compte depuis
      // le haut du CONTENU, jamais depuis le haut de la partie visible. Quand
      // `host` est lui-même la boîte qui défile — c'était `#reperes` jusqu'au
      // bloc 7 (T2), qui délègue désormais son ascenseur à son corps, comme les
      // Calques à leur liste : leur `scrollTop` de panneau est nul — il faut
      // ajouter `scrollTop`, sinon le fantôme est dessiné d'autant TROP HAUT et vient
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
      // Sorti de la liste : plus aucune cible n'est annoncée — l'espace reste
      // retiré (le lâché annulera), le fantôme, lui, continue de suivre la main.
      if (!surLaListe(clientX, clientY)) return
      const c = cibleA(clientY)
      if (gap && c) rows.insertBefore(gap, c.apres ? c.ref.nextSibling : c.ref)
    }

    const cleanup = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', echap)
      // Un balayage interrompu (Échap, pointercancel, bouton relâché ailleurs)
      // finit ici SANS effet ; le lâcher, lui, l'a déjà rendu avant d'appeler.
      if (balaye) {
        balaye = false
        balayage?.fin(null)
      }
      row.classList.remove('glisse')
      if (ghost && ghost.parentNode) ghost.remove()
      if (gap && gap.parentNode) gap.remove()
      ghost = null
      gap = null
    }

    /**
     * LE GESTE A-T-IL ENCORE SA SURFACE ? Un panneau refermé sous le glisser est
     * en `display: none` : toutes ses boîtes mesurent 0×0, donc `dropTargetIndex`
     * compare des distances TOUTES ÉGALES et sa comparaison stricte garde la
     * PREMIÈRE rangée du DOM. Le dépôt n'est alors pas approximatif, il est
     * arbitraire — index 0 pour les repères, et le HAUT de la pile pour les
     * calques, dont le DOM descend (`total − 1 − displayIndex`). Il est de plus
     * PERSISTÉ : `deplacer` splice, réaffecte le dossier d'après la position
     * d'arrivée, puis appelle `enregistrer`. Mesuré avant correctif, panneau
     * fermé par Échap puis lâché : repères `[15,14,13,12] → [12,15,14,13]`,
     * calques `[0,1,2,3,4] → [1,2,3,4,0]` (le calque du bas passe tout en haut).
     *
     * LA GÉOMÉTRIE, ET NON LA CLASSE `ouvert` : le panneau des palettes vit
     * tantôt dans le dock, tantôt dans une fenêtre flottante (T7). Détaché,
     * `#palette` est masqué pendant que `#selecteur-couleur` — le `host` de ce
     * glisser-là — reste bien visible ailleurs : un test de classe le déclarerait
     * mort à tort, une boîte mesurée le voit vivant.
     *
     * Ce que ce test NE couvre pas : `visibility: hidden` et `opacity: 0`, qui
     * laissent une boîte non nulle. Les trois panneaux ferment par `display`
     * (`.popover` sans `.ouvert`, bascule sèche, aucune transition) — la règle
     * serait à revoir si l'un d'eux changeait de mode de fermeture.
     */
    const hoteVivant = (): boolean => {
      const r = host.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    }

    const move = (ev: PointerEvent): void => {
      if (ev.pointerId !== pid) return
      // Le bouton a été relâché AILLEURS (autre onglet, autre application) : le
      // `pointerup` n'est jamais arrivé, et sans ce test la rangée continuerait
      // de suivre le curseur sans que rien ne la tienne — mesuré sur l'arbre
      // d'avant : après une bascule d'onglet, fantôme et espace toujours là, et
      // le fantôme repart au premier mouvement, bouton relevé.
      // `blur`, `visibilitychange` et `pointercancel` n'ont PAS été observés par
      // le harnais headless (compteurs en capture : 0, 0, 0) — ce qui décrit le
      // harnais, pas le navigateur : `main.ts` s'appuie au contraire sur un
      // `window.blur` réel pour ses gestes de dessin. Ce filet ne repose donc sur
      // aucun des trois, mais sur l'état du bouton porté par l'événement
      // lui-même, vrai dans les deux environnements — et plus général que
      // `blur`, puisqu'il couvre aussi le relâché hors fenêtre sans perte de
      // focus. (Un banc qui fabrique ses `pointermove` doit poser `buttons: 1` :
      // à défaut la valeur vaut 0 et son geste se désarmera ici.)
      if (ev.buttons === 0) {
        cleanup()
        return
      }
      if (!dragging && !balaye) {
        if (balayage === undefined) {
          if (Math.abs(ev.clientY - startY) > 6) startDrag()
        } else {
          // Le verrou de direction : décidé UNE fois, au franchissement ; à
          // égalité, le vertical (le geste de toujours) l'emporte.
          const dx = Math.abs(ev.clientX - startX)
          const dy = Math.abs(ev.clientY - startY)
          if (Math.max(dx, dy) >= VERROU) {
            if (dx > dy) {
              balaye = true
              balayage.debut()
            } else startDrag()
          }
        }
      }
      if (dragging) update(ev.clientX, ev.clientY)
      else if (balaye) balayage?.suivre(ev.clientX - startX)
    }
    const cancel = (ev: PointerEvent): void => {
      if (ev.pointerId !== pid) return
      cleanup() // pointercancel : nettoyage SANS drop
    }
    /** Échap ANNULE le geste, et tout de suite — la règle UX de Reda veut une
     * sortie qui réponde au moment où on la demande, pas au relâché suivant.
     * Avant le seuil de glissement il annule aussi le clic : un geste abandonné
     * ne doit pas se retrouver à naviguer vers le repère qu'on tenait.
     *
     * UN SEUL CHEMIN LE REND MUET, et il est inoffensif : pendant une
     * composition de texte, `texte.ts` écoute le clavier en CAPTURE et consomme
     * Échap par `stopImmediatePropagation` (il VALIDE le bloc). Ce handler-ci,
     * en bulle, n'est alors jamais appelé — mais le grand `keydown` de `main.ts`
     * non plus : le panneau ne se ferme pas, `hoteVivant` reste vrai, et le lâché
     * dépose à la place visée. C'est la SORTIE qui manque là, pas la correction. */
    const echap = (ev: KeyboardEvent): void => {
      if (ev.key !== 'Escape') return
      cleanup()
    }
    const up = (ev: PointerEvent): void => {
      if (ev.pointerId !== pid) return
      const wasDragging = dragging
      const vivant = hoteVivant()
      const etaitBalaye = balaye
      balaye = false // rendu ci-dessous : `cleanup` ne l'annule plus
      cleanup() // retire l'espace AVANT de mesurer (layout naturel)
      // Un balayage ne dépose ni ne clique : il se valide ou s'annule, et le
      // panneau disparu sous lui l'annule comme il annule le dépôt.
      if (etaitBalaye) {
        const dx = ev.clientX - startX
        balayage?.fin(vivant && Math.abs(dx) >= SEUIL_BALAYAGE ? (dx < 0 ? 'gauche' : 'droite') : null)
        return
      }
      // Le panneau a disparu sous le geste : on nettoie et on ne décide RIEN —
      // ni dépôt (il serait arbitraire, cf. `hoteVivant`), ni clic (il
      // naviguerait depuis une surface que l'utilisateur vient de fermer).
      // Le test est ICI et pas dans `move` : entre la fermeture et le relâché,
      // `update` continue de tourner (espace retiré et réinséré, fantôme
      // repositionné) dans un sous-arbre invisible. Ça n'écrit rien au document
      // et `cleanup` emporte tout — le geste n'est donc pas gelé à la fermeture,
      // il est seulement rendu SANS EFFET, ce qui suffit.
      if (!vivant) return
      if (!wasDragging) {
        onClick()
        return
      }
      clearGaps() // parité dropTargetIndex même si un autre drag laisse un gap
      // Lâché HORS de la liste : ANNULATION — la rangée revient à sa place,
      // rien n'est écrit, aucun pas d'undo. Mesuré ICI, après `clearGaps`,
      // dans le layout naturel qui sert aussi à `dropTargetIndex` : le geste
      // dépose exactement là où le pointillé l'annonçait encore, et nulle part
      // s'il avait disparu.
      if (!surLaListe(ev.clientX, ev.clientY)) return
      const c = cibleA(ev.clientY)
      if (c !== null) onDrop(Number(c.ref.dataset.stack), c)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', echap)
  }

  return { dropTargetIndex, begin }
}
