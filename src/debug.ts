/**
 * Overlay debug d'entrée (touche `d`). Hors chemin chaud : les compteurs sont
 * de simples incréments, le DOM n'est touché qu'au plus toutes les 200 ms et
 * seulement quand l'overlay est visible.
 */

import { inclinaison as tiltInclinaison } from './tilt'

function formatZoom(zoom: number): string {
  if (zoom >= 1000 || zoom <= 0.001) return `10^${Math.log10(zoom).toFixed(1)}`
  return zoom.toFixed(2)
}

/** Drapeaux de `gestureActive` (main.ts), dans l'ordre des bits de
 * `DebugFrameInfo.gesture`. */
const GESTES = ['tracé', 'gomme', 'lasso', 'déplacement', 'transformation', 'cutter']

function formatGesture(mask: number, porteur: number, refus: number): string {
  // Le compteur de refus est CUMULÉ sur la session (jamais remis à zéro) : une
  // paume posée trente secondes plus tôt doit encore avoir laissé sa trace.
  // D'où le « cumul » écrit en toutes lettres — un témoin qu'on croirait
  // instantané se lirait à l'envers.
  const r = ` · refusés ${refus} (cumul)`
  if (mask === 0) return (porteur === -1 ? 'aucun' : `aucun (porteur périmé @${porteur})`) + r
  const out: string[] = []
  for (let i = 0; i < GESTES.length; i++) if (mask & (1 << i)) out.push(GESTES[i]!)
  // Contrat de la tranche 1bis : tout geste actif a un pointeur PORTEUR. Un
  // geste sans porteur n'est pas cosmétique — c'est le repli du filet
  // `window.pointerup`, qui redevient alors avortable par n'importe quel doigt
  // (le trait se coupe sur un tap d'interface). D'où le `@!` bien visible.
  const p = porteur === -1 ? '@! SANS PORTEUR' : `@${porteur}`
  return `${out.join('+')} ${p} (⌘Z verrouillé)${r}`
}

/**
 * LA LIGNE DU ZOOM PROFOND (T4). Formatée ICI et pas dans le ticker : `frame()`
 * sort à sa première ligne quand l'overlay est fermé, donc aucune de ces
 * chaînes n'existe en usage normal.
 *
 * La précision s'écrit avec SON UNITÉ (« px écran ») et en notation
 * exponentielle sous le millième : « 0,000 px » ne dit pas si l'on est à 10⁻⁴
 * ou à 10⁻¹⁵, alors que c'est exactement l'écart que la phase 1 achète.
 */
function formatLoupe(n: number, plafond: number, erreurPx: number, source: number, vus: number): string {
  // « — » et NON « 0 px » quand la dernière requête n'a vu aucun trait : zéro
  // voudrait dire « rien n'est mal placé », alors que la vérité est « rien n'a
  // été regardé ». C'est la même honnêteté que les lignes d'inclinaison et de
  // prédiction ci-dessous, et le défaut s'est présenté au banc T4 (« 1/24
  // active · pire écart 0 px » sur une vue où l'encre était hors champ).
  const err = vus === 0 ? '—' : erreurPx === 0 ? '0' : erreurPx < 1e-3 ? erreurPx.toExponential(1) : erreurPx.toFixed(3)
  // DÉSARMÉE : on dit que le mécanisme est éteint, ET on continue d'afficher la
  // précision — c'est justement là qu'elle est intéressante (elle montre le mur).
  const etat = n < 0 ? 'DÉSARMÉE (?reancrage=0)' : `${n}/${plafond} active${n > 1 ? 's' : ''}`
  // Limite connue : `pireSource` n'est promu « loupe » que sous `aRen > pireA` —
  // quand une loupe est active et que `pireA` reste exactement 0 (caméra posée
  // sur son point de grille), la ligne dit « champ » alors qu'une loupe rend.
  // L'écart est purement d'étiquette (le chiffre 0 est juste) ; à revoir quand
  // la sonde sera branchée sur une décision.
  const d = vus === 0 ? 'aucun trait vu' : source === 1 ? 'loupe' : 'champ'
  return `${etat} · pire écart ${err} px écran (${d})`
}

export interface DebugFrameInfo {
  fps: number
  /** coût CPU de notre boucle par frame (moyenne mobile, ms). */
  tickMs: number
  strokes: number
  visibleStrokes: number
  livePoints: number
  /** Avance du suffixe PRÉDIT de la dernière frame, en px écran (4.14). Zéro
   * quand le réglage est éteint, quand la main ralentit, et quand plus aucun
   * échantillon n'arrive. Ce n'est PAS de la donnée : les points prédits ne sont
   * comptés nulle part ailleurs, `livePoints` reste le compte réel. */
  predictionPx: number
  pointerType: string
  zoom: number
  thicknessLock: boolean
  /** Masque des gestes en cours (bit 0 tracé, 1 gomme, 2 lasso, 3 déplacement,
   * 4 transformation) — un ENTIER et non une chaîne : ce champ est construit à
   * chaque frame, y compris overlay fermé, et le formatage ne doit pas allouer
   * dans le ticker. C'est l'INDICATEUR du verrou undo/redo : un geste bloqué se
   * voit ici au lieu de rendre ⌘Z muet en silence. */
  gesture: number
  /** Pointeur PORTEUR du geste (`gesturePointer` de main.ts, `-1` = aucun).
   * Un ENTIER, pour la même raison que `gesture` : construit à chaque frame,
   * jamais formaté hors overlay visible. Rend OBSERVABLE l'invariant de la
   * tranche 1bis — « geste actif ⇒ porteur renseigné » — dont la violation
   * n'a aucun autre symptôme visible qu'un trait qui se coupe. */
  gesturePointer: number
  /** Événements refusés à un pointeur qui n'est pas le porteur (posé, mouvement,
   * annulation), CUMULÉS sur la session — le témoin des pointeurs concurrents
   * de la tranche 1ter, qui autrement ne se voit à rien : sa réussite, c'est
   * l'ABSENCE de dégât. Entier, même discipline non allouante que `gesture`. */
  gestureRefusals: number
  /** QUICKSHAPE A VERROUILLÉ LE GESTE (`quickShaped` de main.ts) — constat D3.
   * Distinct de la FORME obtenue, et c'est tout l'intérêt : le verrou se lève
   * AVANT la classification, et un gribouillis non classifiable (le cas le plus
   * fréquent) le laisse levé sans aucune forme. Le geste est alors verrouillé
   * pour de bon — plus de prédiction d'entrée, plus de Ruler Snap au lâcher,
   * jamais de seconde tentative — et rien, nulle part, ne le disait. Un booléen,
   * même discipline non allouante que `gesture`. */
  quickShape: boolean
  /**
   * LOUPES ACTIVES (zoom profond, T4) — combien de traits sont rendus sur une
   * ancre RÉ-ANCRÉE près de la caméra, et **`-1` = mécanisme DÉSARMÉ**
   * (`?reancrage=0`). Le sentinel est celui de `gesturePointer` juste au-dessus,
   * pour la même raison : `0` voudrait dire « armé, rien à ré-ancrer », ce qui
   * n'est pas du tout « éteint ».
   *
   * Cet état n'avait AUCUN témoin : un trait sous loupe est rigoureusement
   * identique à l'œil (c'est tout son objet), et rien ne disait s'il l'était.
   * Un état sans indicateur est ce que la règle UX de Reda proscrit.
   */
  loupes: number
  /** Plafond de loupes simultanées — affiché AVEC le compte, sans quoi « 24 »
   * ne se lit pas comme « saturé ». */
  loupePlafond: number
  /** PRÉCISION D'ÉCRAN de la pose : de combien de px l'encre la plus mal placée
   * peut être déplacée par la quantification f32 (`pireA × 2⁻²⁴`). En px ÉCRAN
   * — l'unité s'écrit à l'affichage, faute de quoi elle se relira un jour en px
   * de dessin (leçon n°50). */
  loupeErreurPx: number
  /** D'où vient ce pire : `1` = un trait SOUS LOUPE, `0` = un trait du champ.
   * Entier et non chaîne, même discipline non allouante que `gesture`. */
  loupeSource: number
  /** Traits pesés par la dernière requête de visibilité — `0` fait afficher
   * « — » plutôt qu'un zéro qui se lirait « tout va bien ». */
  loupeVus: number
}

export class DebugOverlay {
  private el = document.getElementById('debug') as HTMLDivElement
  private visible = false
  private moveEvents = 0
  private points = 0
  private lastPressure = 0
  /** Inclinaison BRUTE du dernier échantillon (4.13) — voir `sample`. */
  private lastTilt = 0
  private lastTiltX = 0
  private lastTiltY = 0
  private lastFlush = performance.now()
  private hz = 0
  private pointsRate = 0
  private lastRender = 0

  toggle(): void {
    this.visible = !this.visible
    this.el.style.display = this.visible ? 'block' : 'none'
  }

  sample(e: PointerEvent, coalescedCount: number): void {
    if (!this.visible) return
    this.moveEvents++
    this.points += coalescedCount
    this.lastPressure = e.pressure
    /**
     * INCLINAISON BRUTE (4.13), lue INCONDITIONNELLEMENT et pas seulement quand
     * le réglage de tilt est actif — c'est tout l'intérêt du diagnostic.
     * `tiltX/tiltY` valent 0 par défaut pour tout appareil sans capteur, donc
     * « stylet vertical » et « pas de capteur » produisent rigoureusement la
     * même chose : sans cet affichage, « le tilt ne marche pas » resterait
     * indécidable entre le réglage, le matériel et le navigateur (leçon n°64 —
     * un succès indiscernable d'un échec est un bug). Le coût est payé
     * uniquement overlay OUVERT : `sample` sort à la première ligne sinon.
     */
    this.lastTiltX = e.tiltX
    this.lastTiltY = e.tiltY
    this.lastTilt = tiltInclinaison(e.tiltX, e.tiltY)
  }

  frame(info: DebugFrameInfo): void {
    if (!this.visible) return
    const now = performance.now()
    if (now - this.lastRender < 200) return
    this.lastRender = now
    const dt = (now - this.lastFlush) / 1000
    if (dt >= 1) {
      this.hz = Math.round(this.moveEvents / dt)
      this.pointsRate = Math.round(this.points / dt)
      this.moveEvents = 0
      this.points = 0
      this.lastFlush = now
    }
    this.el.textContent =
      `build      ${__ENCRE_BUILD__}\n` +
      `fps        ${info.fps.toFixed(0)}\n` +
      `tick       ${info.tickMs.toFixed(2)} ms\n` +
      `zoom       ×${formatZoom(info.zoom)}\n` +
      `verrou ép. ${info.thicknessLock ? 'ON' : 'off'}\n` +
      `geste      ${formatGesture(info.gesture, info.gesturePointer, info.gestureRefusals)}\n` +
      `pointer    ${info.pointerType}\n` +
      `pression   ${this.lastPressure.toFixed(3)}\n` +
      // « — » et non « 0° » quand les deux tilts sont nuls : c'est la lecture
      // HONNÊTE. Zéro veut dire « stylet parfaitement vertical OU pas de
      // capteur », et afficher un angle laisserait croire à une mesure.
      `inclinaison ${
        this.lastTiltX === 0 && this.lastTiltY === 0
          ? '— (aucun tilt remonté)'
          : `${this.lastTilt.toFixed(1)}°  (x ${this.lastTiltX} / y ${this.lastTiltY})`
      }\n` +
      `events/s   ${this.hz}\n` +
      `points/s   ${this.pointsRate}\n` +
      `pts trait  ${info.livePoints}\n` +
      // « — » et non « 0 px » : zéro veut dire « réglage éteint » OU « pointe
      // à l'arrêt », et afficher une longueur laisserait croire à une mesure là
      // où il n'y a peut-être aucun réglage (même honnêteté que la ligne
      // d'inclinaison ci-dessus).
      `prédiction ${info.predictionPx === 0 ? '—' : `+${info.predictionPx.toFixed(1)} px`}\n` +
      // « — » et non « off » : hors tracé, il n'y a rien à verrouiller, et
      // afficher un état laisserait croire à une mesure (même honnêteté que les
      // deux lignes ci-dessus).
      `quickshape ${(info.gesture & 1) === 0 ? '—' : info.quickShape ? 'VERROUILLÉ' : 'libre'}\n` +
      // ZOOM PROFOND (T4) — trois choses en une ligne, et pas une de plus : le
      // COMPTE avec son plafond, la PRÉCISION d'écran avec son unité, et d'OÙ
      // elle vient. « désarmée » quand le mécanisme est éteint : un état éteint
      // qui s'afficherait « 0 loupe · 0,000 px » se lirait comme un état sain
      // (leçon n°43, l'indicateur qui affirme ce qu'il ne sait pas).
      `loupe      ${formatLoupe(info.loupes, info.loupePlafond, info.loupeErreurPx, info.loupeSource, info.loupeVus)}\n` +
      `traits     ${info.visibleStrokes}/${info.strokes} visibles`
  }
}
