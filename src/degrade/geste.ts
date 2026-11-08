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
  /** Les RÉGLAGES du panneau (forme, étendue, inversion), opaques pour ce module : la
   * pile locale (G3c-2) les capture avec A et B, et les rend à ⌘Z. */
  reglages(): unknown
  restaurerReglages(r: unknown): void
  /** La CROIX d'actions (G3c-2, spec § 5.3 étape 9), ouverte au tap (px d'écran) ; et sa fermeture. */
  croix(x: number, y: number): void
  fermerCroix(): void
  /** Une retouche vient d'entrer dans la pile locale (contre-preuve du banc seulement). */
  retoucheEmpilee(): void
  /** L'aperçu VIVANT de la séance (ou `null` : retiré). Appelé par la frame quand
   * A, B ou la vue ont changé. */
  apercu(s: SeanceDegrade | null): void
  /** Terminé : l'aplat entre au document, UN pas d'historique. Rend FAUX si la séance
   * doit RESTER OUVERTE (refus réparable, DIT par l'hôte : hors de portée de la vue) ;
   * `implicite` : un Terminé imposé (changer d'outil…), que le mode ne survivra pas. */
  poser(s: SeanceDegrade, implicite: boolean): boolean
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
export const sabotageGeste = { racine: false, ecran: false, cercleCosinus: false, cancelCommeLacher: false, poserToujoursVrai: false, sansTranslation: false, chevronSurPoignee: false, blurSansAbandon: false }
/**
 * LA SÉANCE D'AVANT LA SAISIE (garde G3a, défaut 1) : copiée à chaque saisie, `null`
 * si la saisie a CRÉÉ la séance. Un second doigt (pincement) abandonne la saisie :
 * la séance revient telle qu'elle était, ou disparaît (`degradeAbandonnerSaisie`).
 */
let avantSaisie: SeanceDegrade | null = null
/**
 * LA PILE LOCALE DE SÉANCE (G3c-2, spec § 5.3 « ⌘Z pendant la séance ») : chaque
 * retouche — glisser une poignée, retracer, régler le panneau, réinitialiser — y
 * empile l'état D'AVANT (A, B, nœud, échelle, réglages) ; ⌘Z le rend ; pile vide, ⌘Z
 * ANNULE la séance. Elle n'écrit JAMAIS dans l'historique du document (décision du
 * lead) : seul Terminé y pousse un pas. Vidée à toute fin de séance (`finirSeance`) et
 * quand la cible change (`reciblerDegrade` : les états d'avant parlent d'un autre nœud).
 */
interface InstantaneDegrade {
  s: SeanceDegrade
  r: unknown
}
const pile: InstantaneDegrade[] = []
/** L'état du PREMIER tracé de la séance — ce que « Réinitialiser » rend. */
let premier: InstantaneDegrade | null = null
/** Un posé HORS des poignées en séance, pas encore décidé : TAP (relâché à moins de
 * `TAP_PX`, la croix) ou RETRACE (au-delà, décidée à la frame — jamais dans `pointermove`). */
let attente: { x: number; y: number } | null = null
const TAP_PX = 8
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

/** Terminé : la séance entre au document ; le mode reste OUVERT (étape 10). Un refus
 * réparable de l'hôte (hors de portée de la vue) GARDE la séance ouverte — jamais une
 * séance qui finit en silence (garde de G3c-2). */
export function terminerDegrade(implicite = false): void {
  if (hote === null || mode !== 'seance' || seance === null) return
  appliquerPointeur()
  // CONTRE-PREUVE `poserToujoursVrai` : l'ancien câblage, la séance finie quoi qu'il arrive.
  if (!hote.poser(seance, implicite) && !sabotageGeste.poserToujoursVrai) return
  finirSeance()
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
  if (mode === 'seance') terminerDegrade(true)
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
  attente = null
  pile.length = 0
  premier = null
  chevA.actif = false
  chevB.actif = false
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
  // Un posé sur la toile referme la croix (elle n'est jamais un état sans sortie).
  hote.fermerCroix()
  // Une saisie d'un AUTRE pointeur est en cours (garde de G3c-3) : ce posé ne lui prend
  // rien — ni chevron, ni poignée, ni retrace —, et AVANT de toucher à `avantSaisie`,
  // qui est à elle (la pile empilerait sinon un état d'avant faux). Mais la garde n'est
  // jamais CAPTANTE : un posé du MÊME pointeur, ou de la souris quand la saisie est à la
  // souris (un seul pointeur souris), dit que le relâché de l'ancienne a été PERDU —
  // elle est abandonnée (sa poignée revient), et ce posé-ci est pris normalement. (Le
  // `blur` de la fenêtre l'abandonne aussi, côté hôte.)
  if (pointeur !== -1) {
    if (e.pointerId !== pointeur && !(e.pointerType === 'mouse' && pointeurType === 'mouse')) return true
    degradeAbandonnerSaisie()
  }
  // Ce que la saisie pourrait avoir à rendre (un pincement l'abandonne).
  avantSaisie = seance === null ? null : { ...seance }
  if (seance !== null) {
    // Un CHEVRON (G3c-3) : le tap cadre A et B — il ne saisit rien.
    if ((chevA.actif && Math.hypot(chevA.x - e.offsetX, chevA.y - e.offsetY) <= PRISE_PX) ||
      (chevB.actif && Math.hypot(chevB.x - e.offsetX, chevB.y - e.offsetY) <= PRISE_PX)) {
      avantSaisie = null
      cadrerDegrade()
      return true
    }
    const p = poigneeSous(e.offsetX, e.offsetY)
    if (p !== null) {
      saisie = p
      attacher(e)
      return true
    }
    // HORS des poignées en séance : tap (la croix) ou retrace (Q4) — décidé plus tard.
    attente = { x: e.offsetX, y: e.offsetY }
    saisie = null
    attacher(e)
    return true
  }
  ouvrirSeanceA(e.offsetX, e.offsetY, false)
  if (seance !== null) attacher(e)
  return true
}

/** Une séance neuve (ou une retrace, Q4) : A = (x, y), dans le nœud de la CIBLE (ou de
 * la RACINE, sabotage) ; faux si refusée (dit par l'hôte) — une retrace refusée laisse
 * la séance telle qu'elle était. */
function ouvrirSeanceA(x: number, y: number, retrace: boolean): boolean {
  if (hote === null) return false
  const cam = hote.camera
  const c = hote.ouvrirCible(x, y, retrace)
  if (c === null) return false
  const nd = sabotageGeste.racine ? 0 : c
  if (!cam.ecranVersNoeud(x, y, nd)) return false
  if (!cam.poserVue(nd)) return false
  seance = { nd, ax: cam.ptX, ay: cam.ptY, bx: cam.ptX, by: cam.ptY, drawZoom: cam.vueZoom }
  aEcranX = x
  aEcranY = y
  mode = 'seance'
  saisie = 'B'
  sale = true
  hote.barre(mode)
  return true
}

/** L'état présent, copié (séance et réglages), pour la pile. */
function instantane(): InstantaneDegrade | null {
  if (hote === null || seance === null) return null
  return { s: { ...seance }, r: hote.reglages() }
}
function empiler(i: InstantaneDegrade | null): void {
  if (i === null) return
  pile.push(i)
  hote?.retoucheEmpilee()
}

/** Le panneau va changer un réglage (G3c-2) : l'état d'avant entre dans la pile. Hors
 * séance : rien (le réglage vaudra pour la prochaine). */
export function degradeNoterRetouche(): void {
  if (mode !== 'seance' || pointeur !== -1) return
  empiler(instantane())
}

/**
 * DÉFAIRE (⌘Z, deux doigts, « Défaire » de la croix) pendant la séance : la dernière
 * retouche est rendue ; pile vide, la séance est ANNULÉE. Une saisie en cours est
 * d'abord abandonnée (la poignée revient). Rend vrai si la touche a servi au dégradé.
 */
export function defaireDegrade(): boolean {
  if (mode !== 'seance' || hote === null) return false
  hote.fermerCroix()
  if (pointeur !== -1) {
    degradeAbandonnerSaisie()
    return true
  }
  const i = pile.pop()
  if (i === undefined) return annulerSeanceDegrade()
  seance = { ...i.s }
  hote.restaurerReglages(i.r)
  sale = true
  return true
}

/** RÉINITIALISER (croix) : l'état du premier tracé ; une retouche comme une autre — ⌘Z la reprend. */
export function reinitialiserDegrade(): void {
  if (mode !== 'seance' || hote === null || premier === null || pointeur !== -1) return
  empiler(instantane())
  seance = { ...premier.s }
  hote.restaurerReglages(premier.r)
  sale = true
}

/**
 * UN SECOND DOIGT ABANDONNE LA SAISIE (appelé par `abandonGeste` de l'hôte : le
 * pincement commence, la saisie du premier doigt n'était pas un geste de dégradé).
 * La saisie a CRÉÉ la séance → elle est annulée ; elle tirait une poignée (ou
 * retraçait, Q4) → la séance revient telle qu'elle était avant l'appui. Hors
 * saisie : rien.
 */
/**
 * LE RITE D'ORIGINE FLOTTANTE (`camera.rebaseAppliquer`, la boucle des détenteurs de
 * `main.ts`) translate le monde de la RACINE : une séance née à la racine y est un
 * détenteur de coordonnées comme les autres (garde de G3c-3, défaut hérité de G3a).
 * Sans cette ligne, un zoom ou un pan qui franchit le rite en séance faisait SAUTER
 * poignées et aperçu, et Terminé posait l'aplat ailleurs — persisté. Tout ce que le
 * module tient en unités de nœud est décalé si son nœud est la racine : la séance,
 * l'état d'avant la saisie, CHAQUE état de la pile locale et le premier tracé (des
 * états complets, chacun dans SON nœud — une retrace peut en changer). Les px d'écran
 * (appui, posé indécis, chevrons) n'en sont pas. Rend vrai si la séance est à la racine
 * (l'hôte décale alors l'origine de sa zone). Comme `shiftTexte` : un nœud autre que la
 * racine est invariant par le rite.
 */
export function translaterSeanceDegrade(dx: number, dy: number): boolean {
  if (seance === null || sabotageGeste.sansTranslation) return false
  translaterAuNoeudRacine(avantSaisie, dx, dy)
  for (const i of pile) translaterAuNoeudRacine(i.s, dx, dy)
  if (premier !== null) translaterAuNoeudRacine(premier.s, dx, dy)
  if (seance.nd !== 0) return false
  translaterAuNoeudRacine(seance, dx, dy)
  sale = true
  return true
}
function translaterAuNoeudRacine(s: SeanceDegrade | null, dx: number, dy: number): void {
  if (s === null || s.nd !== 0) return
  s.ax -= dx
  s.ay -= dy
  s.bx -= dx
  s.by -= dy
}

export function degradeAbandonnerSaisie(): void {
  if (pointeur === -1 || mode !== 'seance') return
  // Un posé encore indécis (tap ou retrace) : rien n'a changé, il s'oublie.
  if (attente !== null) {
    attente = null
    avantSaisie = null
    pointeur = -1
    detacher()
    return
  }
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
  // Les états d'avant parlent de l'ANCIENNE cible (un autre nœud, une autre zone) :
  // la pile repart d'ici, et le premier tracé devient celui-ci.
  pile.length = 0
  premier = instantane()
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
/** Le type du pointeur de la saisie (`mouse`, `pen`, `touch`) — lu par la garde du second posé. */
let pointeurType = ''
let coinX = 0
let coinY = 0
function attacher(e: PointerEvent): void {
  pointeur = e.pointerId
  pointeurType = e.pointerType
  const r = (e.target as HTMLElement).getBoundingClientRect()
  coinX = r.left
  coinY = r.top
  noter(e)
  window.addEventListener('pointermove', bouger)
  window.addEventListener('pointerup', lacher)
  window.addEventListener('pointercancel', annulerPointeur)
}
function detacher(): void {
  window.removeEventListener('pointermove', bouger)
  window.removeEventListener('pointerup', lacher)
  window.removeEventListener('pointercancel', annulerPointeur)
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
  if (attente !== null) {
    // Relâché sans avoir franchi `TAP_PX` (sinon la frame aurait commencé la retrace) :
    // s'il a bougé au-delà entre deux frames, la retrace se fait ici ; sinon, un TAP.
    if (Math.hypot(px - attente.x, py - attente.y) > TAP_PX) commencerRetrace()
    else {
      const t = attente
      attente = null
      avantSaisie = null
      pointeur = -1
      detacher()
      hote?.croix(t.x, t.y)
      return
    }
  }
  // Le relâché s'applique TOUT DE SUITE (B exact sous la pointe, pas à la frame d'après).
  appliquerPointeur()
  // La saisie a CHANGÉ la séance : son état d'avant entre dans la pile ; elle l'a CRÉÉE :
  // c'est le premier tracé (« Réinitialiser » y revient).
  if (avantSaisie !== null && seance !== null) {
    const a = avantSaisie
    if (a.ax !== seance.ax || a.ay !== seance.ay || a.bx !== seance.bx || a.by !== seance.by || a.nd !== seance.nd) {
      empiler(hote === null ? null : { s: a, r: hote.reglages() })
    }
  } else if (seance !== null && premier === null) premier = instantane()
  saisie = null
  pointeur = -1
  avantSaisie = null
  detacher()
}

/**
 * LE POINTEUR ANNULÉ (`pointercancel` — le système reprend le contact : geste du
 * système, paume, perte de capture) n'est PAS un relâché (garde de G3c-2) : il n'ouvre
 * jamais la croix et n'applique jamais une poignée. Un posé indécis est oublié ; une
 * poignée tirée (ou une retrace) REVIENT à sa place ; une séance née de ce posé est
 * annulée — le chemin du pincement (`degradeAbandonnerSaisie`), rien d'empilé. Le
 * relâché PERDU (`buttons === 0` dans `bouger`), lui, reste un vrai relâché.
 * `sabotageGeste.cancelCommeLacher` : l'ancien câblage (contre-preuve du banc).
 */
function annulerPointeur(e: PointerEvent): void {
  if (e.pointerId !== pointeur) return
  if (sabotageGeste.cancelCommeLacher) {
    lacher(e)
    return
  }
  degradeAbandonnerSaisie()
}

/** Le posé indécis a franchi `TAP_PX` : c'est une RETRACE (Q4) — A au posé, B suit. */
function commencerRetrace(): void {
  const t = attente
  attente = null
  if (t === null) return
  if (!ouvrirSeanceA(t.x, t.y, true)) {
    // Refusée : la séance reste, la saisie s'arrête.
    avantSaisie = null
    pointeur = -1
    detacher()
  }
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
  // Un posé indécis qui a franchi `TAP_PX` devient une retrace — ici, à la frame, et
  // pas dans `pointermove` (rien de plus qu'une note par événement, spec § 5.7).
  if (attente !== null && Math.hypot(px - attente.x, py - attente.y) > TAP_PX) commencerRetrace()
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
  chevA.actif = false
  chevB.actif = false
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
  // LES CHEVRONS (G3c-3, spec § 5.6) : une poignée HORS de la vue se signale au bord,
  // dans sa direction ; un tap dessus cadre A et B (`cadrerDegrade`).
  tracerChevron(g, chevA, ax, ay, W, H)
  tracerChevron(g, chevB, bx, by, W, H)
}

/**
 * LES CHEVRONS : leur position ÉCRAN à la dernière frame tracée, lue par le posé
 * (`degradeSaisir`). `actif` est remis à faux à chaque tracé et à la fin de séance :
 * un chevron qu'on ne voit plus ne capte rien.
 */
interface Chevron {
  actif: boolean
  x: number
  y: number
}
const chevA: Chevron = { actif: false, x: 0, y: 0 }
const chevB: Chevron = { actif: false, x: 0, y: 0 }
/** Retrait du chevron depuis le bord de la vue (px), sa taille (px). */
const CHEVRON_RETRAIT = 28
const CHEVRON_TAILLE = 10
/**
 * Un chevron pour la poignée (x, y) si elle est HORS de la vue : posé sur le bord
 * (rentré de `CHEVRON_RETRAIT`), sur la demi-droite du centre de la vue vers elle,
 * pointé vers elle. Rien d'alloué ; borné par construction (sur le bord de la vue)
 * quelle que soit la distance de la poignée — y compris au-delà de la garde du tracé.
 */
function tracerChevron(g: Graphics, c: Chevron, x: number, y: number, W: number, H: number): void {
  if (x >= 0 && x <= W && y >= 0 && y <= H) return
  const cx = W / 2
  const cy = H / 2
  const dx = x - cx
  const dy = y - cy
  const L = Math.hypot(dx, dy)
  if (!(L > 0) || !Number.isFinite(L)) return
  const ux = dx / L
  const uy = dy / L
  // Le pas jusqu'au bord rentré, le long de (ux, uy) : le plus petit des deux axes.
  const tx = ux > 0 ? (W - CHEVRON_RETRAIT - cx) / ux : ux < 0 ? (CHEVRON_RETRAIT - cx) / ux : Infinity
  const ty = uy > 0 ? (H - CHEVRON_RETRAIT - cy) / uy : uy < 0 ? (CHEVRON_RETRAIT - cy) / uy : Infinity
  const t = Math.min(tx, ty)
  if (!Number.isFinite(t)) return
  // CONTRE-PREUVE `chevronSurPoignee` : le chevron posé SUR la poignée (non borné).
  const px = sabotageGeste.chevronSurPoignee ? x : cx + ux * t
  const py = sabotageGeste.chevronSurPoignee ? y : cy + uy * t
  const k = CHEVRON_TAILLE
  g.moveTo(px + ux * k, py + uy * k)
    .lineTo(px - ux * k * 0.6 - uy * k, py - uy * k * 0.6 + ux * k)
    .lineTo(px - ux * k * 0.6 + uy * k, py - uy * k * 0.6 - ux * k)
    .closePath()
    .fill({ color: 0x2f7cf6 })
    .stroke({ width: 2, color: 0xffffff })
  etendre(px - 2 * k, py - 2 * k)
  etendre(px + 2 * k, py + 2 * k)
  c.actif = true
  c.x = px
  c.y = py
}

/**
 * CADRER A ET B (le tap sur un chevron, spec § 5.6) : un VOL de la caméra (le vol entre
 * repères, A36 — animé, jamais un saut) vers le milieu de A et B, dans le NŒUD de la
 * séance, au zoom qui met |AB| à la moitié du plus petit côté de la vue (la rotation
 * du canevas ne peut pas le faire déborder). La séance continue ; refus DIT.
 */
export function cadrerDegrade(): boolean {
  if (hote === null || seance === null) return false
  const cam = hote.camera
  const d = Math.hypot(seance.bx - seance.ax, seance.by - seance.ay)
  let zoom: number
  if (d > 0 && Number.isFinite(d)) zoom = (0.5 * Math.min(cam.viewW, cam.viewH)) / d
  else if (cam.poserVue(seance.nd)) zoom = cam.vueZoom
  else zoom = NaN
  if (!cam.lancerVol(seance.nd, (seance.ax + seance.bx) / 2, (seance.ay + seance.by) / 2, zoom)) {
    hote.toast('Le dégradé ne peut pas être cadré d’ici — rapprochez-vous ou Annuler')
    return false
  }
  return true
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
  pile: number
  chevrons: ([number, number] | null)[]
  pointeur: number
  overlay: { x0: number; y0: number; x1: number; y1: number } | null
} {
  return {
    mode,
    seance: seance === null ? null : { ...seance },
    saisie,
    pile: pile.length,
    chevrons: [chevA.actif ? [chevA.x, chevA.y] : null, chevB.actif ? [chevB.x, chevB.y] : null],
    pointeur,
    overlay: emprise.vide ? null : { x0: emprise.x0, y0: emprise.y0, x1: emprise.x1, y1: emprise.y1 },
  }
}
