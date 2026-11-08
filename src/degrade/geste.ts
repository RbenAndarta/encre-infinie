import type { Graphics } from 'pixi.js'
import type { Camera } from '../camera'
import { pointTracable, rog, rognerSegment, tousTracables, tracerPolyligneRognee, TRACE_MARGE_PX } from '../trace'
import type { FormeDegrade } from './peinture'

/**
 * LE GESTE DU DÉGRADÉ (tranches G3a-G3b, `docs/degrade/spec.md` § 5) — le MODE et
 * la SÉANCE ; la CIBLE (§ 4.1) est résolue par l'hôte à l'appui (`ouvrirCible`).
 *
 * CE MODULE NE CONNAÎT PAS LE DOCUMENT (la frontière d'`ajust.ts`) : il tient la
 * machine d'états, les deux poignées et leur overlay ; l'hôte (`main.ts`) sait ce
 * qu'est un aplat, un calque, un pas d'historique, et pose l'aperçu dans la scène.
 *
 * LA MACHINE : `ferme` → (G, menu, QuickMenu) → `ouvert` → (appui sur la toile) →
 * `seance` → (Terminé : l'aplat naît, UN pas) → `ouvert` ; Annuler/Échap en séance →
 * `ouvert`, Échap sans séance → `ferme`. Les SORTIES de l'hôte (leçon n°49) :
 * changement d'outil et ouverture d'un autre mode = Terminé implicite puis `ferme`
 * (`degradeTerminerImplicite`) ; ⌘Z en séance = Annuler ; document remplacé =
 * tout annulé (`degradeAnnulerTout`).
 *
 * LES POIGNÉES vivent dans les unités du NŒUD de la séance (celui de la cible au
 * premier appui : la sélection ou l'aplat visés, sinon le regard), jamais en px
 * d'écran : projetées à chaque frame par
 * `noeudVersEcran`, et un glisser repasse par `ecranVersNoeud` (leçon n°177). Une
 * molette ou un pincement pendant le glisser bouge la vue ; A reste au point MONDE
 * de l'appui, B suit la pointe.
 *
 * LE CHEMIN CHAUD (spec § 5.7) : `degradeSaisir` sort sur une comparaison de chaîne
 * quand le mode est fermé ; en séance, `pointermove` ne fait que NOTER la position,
 * la frame (`degradeFrame`) écrit le repère et l'overlay.
 */

export type ModeDegrade = 'ferme' | 'ouvert' | 'seance'

/** La séance : A, B (unités du nœud `nd`), l'échelle de dessin de l'aplat (px de
 * dessin par unité du nœud = le zoom du nœud au premier appui). */
export interface SeanceDegrade {
  nd: number
  ax: number
  ay: number
  bx: number
  by: number
  drawZoom: number
}

export interface HoteGesteDegrade {
  camera: Camera
  /**
   * LA CIBLE (G3b, spec § 4.1) : l'hôte la résout sous l'appui `(x, y)` (px d'écran)
   * — le choix de la bande, ou la première qui s'applique — et rend le NŒUD de la
   * séance (celui de la sélection, de l'aplat, ou du regard), ou `null` : refus DIT
   * par l'hôte, aucune séance. `retrace` (Q4) : la cible de la séance en cours est
   * gardée, son nœud relu.
   */
  ouvrirCible(x: number, y: number, retrace: boolean): number | null
  /** La forme du panneau C3 (G3c-1) : le radial et l'angulaire tracent leur cercle. */
  forme(): FormeDegrade
  /** L'aperçu VIVANT de la séance (ou `null` : retiré). Appelé par la frame quand
   * A, B ou la vue ont changé. */
  apercu(s: SeanceDegrade | null): void
  /** Terminé : l'aplat entre au document, UN pas d'historique. */
  poser(s: SeanceDegrade): void
  /** R7 : l'ouverture du dégradé termine les autres modes qui tiennent le posé. */
  fermerAutresModes(): void
  /** Un refus d'ouvrir, DIT (geste en cours, bloc de texte en saisie), ou `null`. */
  refusOuverture(): string | null
  toast(msg: string): void
  /** La barre du mode (DOM) suit l'état. */
  barre(mode: ModeDegrade): void
  /** L'overlay (un Graphics des surcouches). */
  overlay: Graphics
}

let hote: HoteGesteDegrade | null = null
let mode: ModeDegrade = 'ferme'
let seance: SeanceDegrade | null = null
/** La poignée saisie par le pointeur `pointeur` (`A`, `B`), ou `null`. */
let saisie: 'A' | 'B' | null = null
let pointeur = -1
/** La dernière position ÉCRAN du pointeur, et ⇧, notées par `pointermove`. */
let px = 0
let py = 0
let maj = false
/** Quelque chose a changé depuis la dernière frame (pointeur noté, séance neuve). */
let sale = false
/** L'emprise écran des tracés de la dernière frame (sonde du banc : l'overlay borné). */
const emprise = { x0: 0, y0: 0, x1: 0, y1: 0, vide: true }
/** CONTRE-PREUVES : `racine` (`sabotageDegradeGesteRacine`) — poignées en unités de
 * RACINE ; `ecran` (`sabotageDegradeGesteEcran`) — A collée à son px d'ÉCRAN (reconvertie
 * à chaque frame) : une molette pendant le glisser la fait glisser sur le dessin. */
export const sabotageGeste = { racine: false, ecran: false, cercleCosinus: false }
/**
 * LA SÉANCE D'AVANT LA SAISIE (garde G3a, défaut 1) : copiée à chaque saisie, `null`
 * si la saisie a CRÉÉ la séance. Un second doigt (pincement) abandonne la saisie :
 * la séance revient telle qu'elle était, ou disparaît (`degradeAbandonnerSaisie`).
 */
let avantSaisie: SeanceDegrade | null = null
/** L'appui de A en px d'écran (lu par le sabotage `ecran` seulement). */
let aEcranX = 0
let aEcranY = 0

const RAYON_POIGNEE = 11
const PRISE_PX = 22
const PAS_ANGLE = Math.PI / 12

export function installerGesteDegrade(h: HoteGesteDegrade): void {
  hote = h
}

export function modeDegrade(): ModeDegrade {
  return mode
}

/** Ouvre le mode (G, menu, QuickMenu). Rouvrir pendant une séance = Terminé (spec § 5.3, étape 10). */
export function ouvrirDegrade(): void {
  if (hote === null) return
  if (mode === 'seance') {
    terminerDegrade()
    return
  }
  if (mode === 'ouvert') return
  const refus = hote.refusOuverture()
  if (refus !== null) {
    hote.toast(refus)
    return
  }
  hote.fermerAutresModes()
  mode = 'ouvert'
  hote.barre(mode)
}

/** G : bascule (ouvre, ou ferme hors séance). */
export function basculerDegrade(): void {
  if (mode === 'ferme') ouvrirDegrade()
  else if (mode === 'ouvert') fermerDegrade()
  else terminerDegrade()
}

/** Terminé : la séance entre au document ; le mode reste OUVERT (étape 10). */
export function terminerDegrade(): void {
  if (hote === null || mode !== 'seance' || seance === null) return
  appliquerPointeur()
  const s = seance
  finirSeance()
  hote.poser(s)
  mode = 'ouvert'
  hote.barre(mode)
}

/** Annuler (Échap, bouton, ⌘Z en séance) : rien au document ni à l'historique. Rend
 * vrai si une séance a été annulée. */
export function annulerSeanceDegrade(): boolean {
  if (mode !== 'seance') return false
  finirSeance()
  mode = 'ouvert'
  hote?.barre(mode)
  return true
}

/** Échap : la séance d'abord, puis le mode. Rend vrai si Échap a servi. */
export function echapDegrade(): boolean {
  if (mode === 'seance') return annulerSeanceDegrade()
  if (mode === 'ouvert') {
    fermerDegrade()
    return true
  }
  return false
}

/** Ferme le mode (hors séance : une séance se termine ou s'annule d'abord). */
export function fermerDegrade(): void {
  if (mode === 'seance') finirSeance()
  if (mode === 'ferme') return
  mode = 'ferme'
  hote?.barre(mode)
}

/** Changer d'outil, ouvrir un autre mode : Terminé implicite, puis le mode se ferme. */
export function degradeTerminerImplicite(): void {
  if (mode === 'seance') terminerDegrade()
  fermerDegrade()
}

/** Document remplacé (Galerie, nouveau, import) : TOUT est annulé, rien n'est posé. */
export function degradeAnnulerTout(): void {
  fermerDegrade()
}

function finirSeance(): void {
  seance = null
  saisie = null
  pointeur = -1
  avantSaisie = null
  detacher()
  hote?.apercu(null)
  if (hote !== null) {
    hote.overlay.clear()
    emprise.vide = true
  }
}

/**
 * LE POSÉ SUR LA TOILE — en tête du `pointerdown` du canvas (spec § 5.7). Fermé :
 * une comparaison, rien d'autre. Ouvert ou en séance : le posé est à nous (le trait
 * n'est jamais posé) — il saisit une poignée, ou commence (retrace, Q4) une séance.
 */
export function degradeSaisir(e: PointerEvent): boolean {
  if (mode === 'ferme') return false
  if (hote === null || e.button !== 0) return true
  const cam = hote.camera
  // Ce que la saisie pourrait avoir à rendre (un pincement l'abandonne).
  avantSaisie = seance === null ? null : { ...seance }
  if (seance !== null) {
    const p = poigneeSous(e.offsetX, e.offsetY)
    if (p !== null) {
      saisie = p
      attacher(e)
      return true
    }
  }
  // Une séance neuve (ou une retrace, Q4) : A = l'appui, dans le nœud de la CIBLE (ou
  // de la RACINE, sabotage).
  const c = hote.ouvrirCible(e.offsetX, e.offsetY, seance !== null)
  if (c === null) {
    // Refusée (dit par l'hôte) : une retrace refusée laisse la séance telle qu'elle était.
    return true
  }
  const nd = sabotageGeste.racine ? 0 : c
  if (!cam.ecranVersNoeud(e.offsetX, e.offsetY, nd)) return true
  if (!cam.poserVue(nd)) return true
  seance = { nd, ax: cam.ptX, ay: cam.ptY, bx: cam.ptX, by: cam.ptY, drawZoom: cam.vueZoom }
  aEcranX = e.offsetX
  aEcranY = e.offsetY
  mode = 'seance'
  saisie = 'B'
  hote.barre(mode)
  attacher(e)
  return true
}

/**
 * UN SECOND DOIGT ABANDONNE LA SAISIE (appelé par `abandonGeste` de l'hôte : le
 * pincement commence, la saisie du premier doigt n'était pas un geste de dégradé).
 * La saisie a CRÉÉ la séance → elle est annulée ; elle tirait une poignée (ou
 * retraçait, Q4) → la séance revient telle qu'elle était avant l'appui. Hors
 * saisie : rien.
 */
export function degradeAbandonnerSaisie(): void {
  if (pointeur === -1 || mode !== 'seance') return
  if (avantSaisie === null) {
    annulerSeanceDegrade()
    return
  }
  seance = avantSaisie
  avantSaisie = null
  saisie = null
  pointeur = -1
  detacher()
  sale = true
}

/**
 * LA CIBLE CHANGE PENDANT LA SÉANCE (un tap dans la bande C2) : A et B restent où
 * ils sont À L'ÉCRAN, repris dans le nœud de la nouvelle cible ; une cible refusée
 * (dit par l'hôte) annule la séance — jamais une séance tenue dans une cible qui ne
 * s'applique plus. Hors séance : rien (le prochain appui résout la cible).
 */
export function reciblerDegrade(): void {
  if (hote === null || mode !== 'seance' || seance === null) return
  const cam = hote.camera
  if (!cam.noeudVersEcran(seance.ax, seance.ay, seance.nd)) {
    annulerSeanceDegrade()
    return
  }
  const ax = cam.ecrX
  const ay = cam.ecrY
  if (!cam.noeudVersEcran(seance.bx, seance.by, seance.nd)) {
    annulerSeanceDegrade()
    return
  }
  const bx = cam.ecrX
  const by = cam.ecrY
  const c = hote.ouvrirCible(ax, ay, false)
  const nd = c === null ? 0 : sabotageGeste.racine ? 0 : c
  if (c === null || !cam.poserVue(nd) || !cam.ecranVersNoeud(ax, ay, nd)) {
    annulerSeanceDegrade()
    return
  }
  const nax = cam.ptX
  const nay = cam.ptY
  if (!cam.ecranVersNoeud(bx, by, nd)) {
    annulerSeanceDegrade()
    return
  }
  seance.nd = nd
  seance.ax = nax
  seance.ay = nay
  seance.bx = cam.ptX
  seance.by = cam.ptY
  seance.drawZoom = cam.vueZoom
  aEcranX = ax
  aEcranY = ay
  sale = true
}

function poigneeSous(x: number, y: number): 'A' | 'B' | null {
  if (hote === null || seance === null) return null
  const cam = hote.camera
  for (const k of ['B', 'A'] as const) {
    const ok = k === 'A' ? cam.noeudVersEcran(seance.ax, seance.ay, seance.nd) : cam.noeudVersEcran(seance.bx, seance.by, seance.nd)
    if (ok && Math.hypot(cam.ecrX - x, cam.ecrY - y) <= PRISE_PX) return k
  }
  return null
}

/* ── le glisser : sur `window`, porteur filtré (le motif de `rowdrag.ts`) ── */

/** Le coin du canvas, lu UNE fois à l'appui (aucune lecture de mise en page par
 * `pointermove`). */
let coinX = 0
let coinY = 0
function attacher(e: PointerEvent): void {
  pointeur = e.pointerId
  const r = (e.target as HTMLElement).getBoundingClientRect()
  coinX = r.left
  coinY = r.top
  noter(e)
  window.addEventListener('pointermove', bouger)
  window.addEventListener('pointerup', lacher)
  window.addEventListener('pointercancel', lacher)
}
function detacher(): void {
  window.removeEventListener('pointermove', bouger)
  window.removeEventListener('pointerup', lacher)
  window.removeEventListener('pointercancel', lacher)
}
function noter(e: PointerEvent): void {
  px = e.clientX - coinX
  py = e.clientY - coinY
  maj = e.shiftKey
  sale = true
}
function bouger(e: PointerEvent): void {
  if (e.pointerId !== pointeur) return
  // Plus aucun bouton enfoncé : le relâché a été perdu (hors fenêtre, capture) —
  // il s'applique ici, sans laisser la poignée suivre une pointe levée.
  if (e.buttons === 0) {
    lacher(e)
    return
  }
  noter(e)
}
function lacher(e: PointerEvent): void {
  if (e.pointerId !== pointeur) return
  noter(e)
  // Le relâché s'applique TOUT DE SUITE (B exact sous la pointe, pas à la frame d'après).
  appliquerPointeur()
  saisie = null
  pointeur = -1
  avantSaisie = null
  detacher()
}

/** Écrit la poignée saisie depuis la dernière position du pointeur (vue COURANTE). */
function appliquerPointeur(): void {
  if (hote === null || seance === null || saisie === null) return
  const cam = hote.camera
  if (sabotageGeste.ecran && cam.ecranVersNoeud(aEcranX, aEcranY, seance.nd)) {
    seance.ax = cam.ptX
    seance.ay = cam.ptY
  }
  if (!cam.ecranVersNoeud(px, py, seance.nd)) return
  let x = cam.ptX
  let y = cam.ptY
  if (maj) {
    // ⇧ : l'angle A→B (ou B→A) par pas de 15°, la longueur gardée.
    const ox = saisie === 'B' ? seance.ax : seance.bx
    const oy = saisie === 'B' ? seance.ay : seance.by
    const dx = x - ox
    const dy = y - oy
    const L = Math.hypot(dx, dy)
    const a = Math.round(Math.atan2(dy, dx) / PAS_ANGLE) * PAS_ANGLE
    x = ox + L * Math.cos(a)
    y = oy + L * Math.sin(a)
  }
  if (saisie === 'B') {
    seance.bx = x
    seance.by = y
  } else {
    seance.ax = x
    seance.ay = y
  }
  sale = true
}

/**
 * LA FRAME (appelée par le ticker de l'hôte) : le pointeur noté s'applique, l'aperçu
 * et l'overlay suivent — seulement si quelque chose a bougé (`sale`) ou si la vue a
 * changé (`vueBougee`). Mode fermé : une comparaison.
 */
export function degradeFrame(vueBougee: boolean): void {
  if (mode !== 'seance' || hote === null || seance === null) return
  if (!sale && !vueBougee) return
  if (saisie !== null) appliquerPointeur()
  sale = false
  hote.apercu(seance)
  dessinerOverlay()
}

function dessinerOverlay(): void {
  if (hote === null || seance === null) return
  const g = hote.overlay
  const cam = hote.camera
  g.clear()
  emprise.vide = true
  const okA = cam.noeudVersEcran(seance.ax, seance.ay, seance.nd)
  const ax = cam.ecrX
  const ay = cam.ecrY
  const okB = cam.noeudVersEcran(seance.bx, seance.by, seance.nd)
  const bx = cam.ecrX
  const by = cam.ecrY
  if (!okA || !okB) return
  const W = cam.viewW
  const H = cam.viewH
  if (rognerSegment(ax, ay, bx, by, W, H)) {
    g.moveTo(rog.x0, rog.y0).lineTo(rog.x1, rog.y1).stroke({ width: 2, color: 0xffffff, alpha: 0.9 })
    etendre(rog.x0, rog.y0)
    etendre(rog.x1, rog.y1)
  }
  // RADIAL et ANGULAIRE (G3c-1, spec § 5.2) : le cercle de rayon |AB| autour de A — le
  // bord où t = 1 ; l'angulaire y ajoute son rayon de départ, qui EST la ligne A→B.
  if (hote.forme() !== 'lineaire' && tracerCercle(g, ax, ay, Math.hypot(bx - ax, by - ay), W, H)) {
    etendre(boiteCercle.x0, boiteCercle.y0)
    etendre(boiteCercle.x1, boiteCercle.y1)
  }
  // Deux appels et pas une boucle sur un tableau : rien d'alloué par frame de séance.
  tracerPoignee(g, ax, ay, W, H)
  tracerPoignee(g, bx, by, W, H)
}
/**
 * UN CERCLE D'OVERLAY SOUS LA GARDE DU TRACÉ (leçons n°179, n°182) : son coût ne croît
 * JAMAIS avec le zoom. Petit (rayon ≤ 2 diagonales de vue) : le cercle entier, assez de
 * côtés pour une flèche ≤ ½ px (24 à 128). Grand : seul l'ARC qui passe dans la vue
 * élargie (l'angle où le cercle est à moins d'une demi-diagonale du centre de la vue),
 * en 64 côtés — la flèche y reste sous le pixel. Hors de la vue : rien. Une polyligne
 * dont un sommet sort de la borne est ROGNÉE (`tracerPolyligneRognee`). Aucun tableau
 * alloué : un tampon de module.
 */
const CERCLE = new Float64Array(2 * 129)
/** L'emprise du dernier cercle TRACÉ, bornée à la vue élargie et toujours finie. */
export const boiteCercle = { x0: 0, y0: 0, x1: 0, y1: 0 }
/** Vrai s'il a tracé quelque chose (alors `boiteCercle` est à jour). Exportée pour la
 * sonde du banc (`__encre.degradeCercle`), qui l'exerce aux bornes du f64. */
export function tracerCercle(g: Graphics, cx: number, cy: number, r: number, W: number, H: number): boolean {
  if (!(r > 0.5) || !Number.isFinite(r) || !Number.isFinite(cx) || !Number.isFinite(cy)) return false
  // Au-delà de 2⁵², l'ulp d'un f64 dépasse le pixel : l'arc serait DÉCALÉ — on s'abstient,
  // comme une poignée hors de `TRACE_BORNE_PX` (leçon n°179 : jamais un trait faux).
  if (Math.max(r, Math.abs(cx), Math.abs(cy)) > 2 ** 52) return false
  const vx = W / 2
  const vy = H / 2
  const demi = Math.hypot(W, H) / 2 + TRACE_MARGE_PX
  const d = Math.hypot(vx - cx, vy - cy)
  // L'anneau ne passe pas dans le disque de la vue élargie : rien à tracer.
  if (!(Math.abs(d - r) <= demi)) return false
  let n: number
  let a0: number
  let pas: number
  let ferme: boolean
  if (r <= 4 * demi) {
    n = Math.min(128, Math.max(24, Math.ceil(Math.PI / Math.acos(Math.max(-1, 1 - 0.5 / r)))))
    a0 = 0
    pas = (2 * Math.PI) / n
    ferme = true
  } else {
    // L'arc visible est ±φ autour de V : |P − V|² = δ² + 4rd·sin²(φ/2) ≤ demi², δ = d − r.
    // La forme STABLE (garde de G3c-1) : la loi des cosinus soustrait r² + d² ≈ 2r² à
    // demi² et perd tout à r ≫ demi (×10⁹ : cos arrondi à 1, φ = 0, plus d'arc) ; ici,
    // aucun terme de taille r² n'est soustrait ; et les deux racines sont prises À PART
    // (√(a)·√(b), a = (demi − δ)/2r, b = (demi + δ)/2d) : le produit 4rd déborderait au-delà
    // de r ~ 10¹⁵⁴, et sin²(φ/2) ~ (demi/r)² sous-déborderait bien avant.
    const dl = d - r
    const sin2 = Math.sqrt(Math.max(0, (demi - dl) / (2 * r))) * Math.sqrt(Math.max(0, (demi + dl) / (2 * d)))
    // CONTRE-PREUVE `cercleCosinus` : l'ancienne loi des cosinus (l'arc perdu à r ≫ demi).
    const phi = sabotageGeste.cercleCosinus
      ? Math.acos(Math.min(1, Math.max(-1, (r * r + d * d - demi * demi) / (2 * r * d))))
      : 2 * Math.asin(Math.min(1, sin2))
    if (!Number.isFinite(phi) || !(phi > 0)) return false
    n = 64
    a0 = Math.atan2(vy - cy, vx - cx) - phi
    pas = (2 * phi) / n
    ferme = false
  }
  const m = ferme ? n : n + 1
  for (let i = 0; i < m; i++) {
    const a = a0 + i * pas
    CERCLE[2 * i] = cx + r * Math.cos(a)
    CERCLE[2 * i + 1] = cy + r * Math.sin(a)
  }
  let trace: boolean
  if (tousTracables(CERCLE, m)) {
    g.moveTo(CERCLE[0]!, CERCLE[1]!)
    for (let i = 1; i < m; i++) g.lineTo(CERCLE[2 * i]!, CERCLE[2 * i + 1]!)
    if (ferme) g.closePath()
    trace = true
  } else trace = tracerPolyligneRognee(g, CERCLE, m, ferme, W, H)
  if (!trace) return false
  g.stroke({ width: 1.5, color: 0xffffff, alpha: 0.8 })
  // L'emprise : la boîte du cercle, bornée à la vue élargie (ce qui se voit). Une borne
  // non finie (cx ± r au-delà du f64) prend celle de la vue : jamais un NaN dans la sonde.
  const M = TRACE_MARGE_PX
  const fin = (v: number, repli: number): number => (Number.isFinite(v) ? v : repli)
  boiteCercle.x0 = Math.min(W + M, Math.max(-M, fin(cx - r, -M)))
  boiteCercle.y0 = Math.min(H + M, Math.max(-M, fin(cy - r, -M)))
  boiteCercle.x1 = Math.max(-M, Math.min(W + M, fin(cx + r, W + M)))
  boiteCercle.y1 = Math.max(-M, Math.min(H + M, fin(cy + r, H + M)))
  return true
}

function tracerPoignee(g: Graphics, x: number, y: number, W: number, H: number): void {
  // Une poignée HORS de la vue élargie ne se trace pas (le chevron est G3c).
  if (!pointTracable(x, y) || x < -TRACE_MARGE_PX || y < -TRACE_MARGE_PX || x > W + TRACE_MARGE_PX || y > H + TRACE_MARGE_PX) return
  g.circle(x, y, RAYON_POIGNEE).fill({ color: 0x2f7cf6 }).stroke({ width: 2, color: 0xffffff })
  etendre(x - RAYON_POIGNEE, y - RAYON_POIGNEE)
  etendre(x + RAYON_POIGNEE, y + RAYON_POIGNEE)
}
function etendre(x: number, y: number): void {
  if (emprise.vide) {
    emprise.x0 = emprise.x1 = x
    emprise.y0 = emprise.y1 = y
    emprise.vide = false
    return
  }
  if (x < emprise.x0) emprise.x0 = x
  if (x > emprise.x1) emprise.x1 = x
  if (y < emprise.y0) emprise.y0 = y
  if (y > emprise.y1) emprise.y1 = y
}

/** Sonde du banc. */
export function sondeGesteDegrade(): {
  mode: ModeDegrade
  seance: SeanceDegrade | null
  saisie: 'A' | 'B' | null
  overlay: { x0: number; y0: number; x1: number; y1: number } | null
} {
  return {
    mode,
    seance: seance === null ? null : { ...seance },
    saisie,
    overlay: emprise.vide ? null : { x0: emprise.x0, y0: emprise.y0, x1: emprise.x1, y1: emprise.y1 },
  }
}
