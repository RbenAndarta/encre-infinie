/**
 * BRUSH STUDIO — la coquille (vague 4, tranche 3). DOM pur, hors chemin chaud.
 *
 * L'éditeur de brosse à 3 zones de Procreate : sections à gauche, propriétés de
 * la section au centre, bloc d'essai à droite. La coquille est écrite en dur
 * dans `index.html` ; ce module la garnit, la câble au MODÈLE et dessine le
 * bloc d'essai. Les tranches 4.4 à 4.7 (courbe de pression, dynamique, filtre
 * de mouvement, effilage réglable) emménagent dans les sections déjà là.
 *
 * DEUX RÈGLES DE FOND, qui expliquent presque tout le fichier :
 *
 * 1. **Zéro second état.** Le Studio ne stocke aucun réglage. Il lit
 *    `tools.facets()` et écrit par `tools.setFacet` / `togglePressure` /
 *    `setEraserMode` — les MÊMES objets que les curseurs de la sidebar, la même
 *    sortie vers le moteur. Il s'inscrit à `tools.onRefresh` : quand n'importe
 *    quelle autre entrée bouge le modèle (curseur, `[`/`]`, changement d'outil),
 *    le Studio se remet à jour tout seul, sans que personne recopie personne.
 *
 * 2. **Fermé, il ne travaille pas.** Aucun ticker, aucun rAF permanent : le
 *    bloc d'essai se redessine sur ÉVÉNEMENT (pointeur, réglage), coalescé par
 *    un rAF à un coup, et rien n'est planifié quand le panneau est fermé.
 *    `refresh()` sort sur un booléen de module dès sa première ligne — c'est-à-
 *    dire pendant tout le temps où l'on dessine. Le contexte 2D lui-même n'est
 *    obtenu qu'à la première ouverture. Précision qui compte : les écouteurs du
 *    bloc posés sur `window` (les filets de sortie) ne sont pas RETIRÉS à la
 *    fermeture, ils deviennent INERTES — chacun coûte une comparaison d'entiers
 *    par relâché de pointeur, et rien de plus. Les démonter donnerait un état
 *    d'installation de plus à tenir, pour économiser deux comparaisons.
 *
 * 3. **Son travail est BORNÉ.** Un redessin retessellise tout ce que le bloc
 *    retient : la borne porte donc sur les POINTS cumulés (`MAX_POINTS`), pas
 *    sur le nombre de traits — dix gribouillis ne coûtent pas comme dix
 *    virgules. Voir `bornerEssais` pour ce que la borne ne couvre pas.
 *
 * Quatre sorties (règle UX de Reda : jamais d'état sans indicateur ni sortie) :
 * la croix, Échap, un clic dehors, et le bouton « modifier » de la sidebar dont
 * le second tap referme. L'INDICATEUR est ce même bouton, allumé tant que le
 * Studio est ouvert.
 */

import { closeAide } from './aide'
import { tessellateStroke, type BrushOptions } from './tessellate'
import type { Tools } from './tools'

export interface StudioHooks {
  /** Profil de trait de l'outil COURANT, construit par le MÊME `makeBrush` que
   * le canvas principal : l'essai ne peut pas diverger du vrai trait. Le
   * `pointerType` est celui du geste d'essai — comme au canvas, un stylet donne
   * la pression réelle et une souris la pression simulée. */
  brush(pointerType: string): { brush: BrushOptions; alpha: number }
  /** Couleur d'encre courante. */
  color(): string
  /** Referme les popovers (bibliothèque, couleur, calques). Le Studio est un
   * panneau PLEIN : un popover laissé ouvert dessous serait un état masqué,
   * sans indicateur ni sortie tant que le Studio est là. Passé en crochet
   * plutôt qu'importé de `tools` — ce serait un cycle d'imports à l'exécution. */
  closePopovers(): void
}

/** Une section de la colonne de gauche. `aVenir` nomme la tranche qui la
 * garnira — la coquille définit la maison, les tranches suivantes emménagent. */
interface Section {
  id: string
  nom: string
  aVenir: string | null
  /** Visible seulement pour certains outils (la gomme a sa section). */
  visible?: () => boolean
  el: HTMLDivElement
  bouton: HTMLButtonElement
  /** Recopie le MODÈLE dans les contrôles de cette section. Jamais l'inverse. */
  refresh: () => void
}

/** Traits d'essai retenus. Le bloc se redessine ENTIÈREMENT à chaque changement
 * de réglage (c'est ce qui le rend « live »), donc son coût doit être borné par
 * construction et pas par la patience de l'utilisateur. */
const MAX_ESSAIS = 10
/**
 * Plafond de POINTS CUMULÉS — c'est LUI la vraie borne. Compter les traits ne
 * bornait rien : dix gribouillis valent dix fois plus de travail que dix
 * virgules, et c'est le nombre de POINTS qui pilote la tessellation.
 *
 * 900, et le chiffre sort d'une MESURE, pas d'un espoir. Un point de tracé coûte
 * une quinzaine de triangles (un disque à chaque sub-point) et chaque triangle
 * quatre appels canvas — du JS, donc indépendant du GPU. Mesuré au banc, dans un
 * navigateur qui rasterise en LOGICIEL (donc borne HAUTE) : le redessin PLAFONNE
 * à **17,8 ms** dès qu'on dépasse le plafond, et il reste à 17,8 ms qu'on ait
 * empilé 8 ou 20 essais — c'est exactement ce que la borne doit produire.
 * Baisser à 600 ne change RIEN (mesuré) : à cette échelle le coût est celui d'UN
 * trait plein cadre, pas celui de la liste. 900 laisse donc la place à deux ou
 * trois essais courts sans rien coûter de plus.
 *
 * Ce que ce plafond NE couvre pas, et la piste : cf. `bornerEssais` et
 * `dessinerPad`. L'élargir franchement demande de dessiner des DISQUES et des
 * quads (`bakeRadius`) au lieu de la soupe de triangles — environ huit fois
 * moins d'appels canvas.
 */
const MAX_POINTS = 900
/**
 * Triangles par appel de `fill`. Au-delà d'environ un millier de sous-chemins,
 * la construction d'un chemin canvas devient QUADRATIQUE (mesuré, cf.
 * `dessinerPad`) ; 500 tient largement dans la zone linéaire tout en gardant
 * peu d'appels.
 */
const LOT_TRIANGLES = 500

/** Gris neutre de l'essai à la GOMME : sur un bloc vierge, un trait de gomme ne
 * découvrirait rien: on montre sa FORME (taille, fuseaux, réponse à la
 * pression), qui est ce que le Studio règle. La barre du bloc le dit. */
const GRIS_GOMME = '#8a8a90'

interface Essai {
  pts: number[][]
  /** Type de pointeur du geste — rejoué tel quel à chaque redessin. */
  type: string
  color: string
}

let el: HTMLDivElement | null = null
/** Miroir de la classe `ouvert`, tenu ICI : le filtre du clic dehors s'exécute
 * au posé de CHAQUE trait, il ne doit pas coûter une lecture du DOM. */
let ouvert = false
let tools: Tools | null = null
let hooks: StudioHooks | null = null

const sections: Section[] = []
let sectionActive = ''
let listeEl: HTMLElement | null = null
let corpsEl: HTMLElement | null = null
let titreOutil: HTMLElement | null = null
let modifyBtn: HTMLElement | null = null

// ——— bloc d'essai ———
let cnv: HTMLCanvasElement | null = null
let ctx: CanvasRenderingContext2D | null = null
/** Toile de travail : chaque essai s'y dessine OPAQUE, puis se reporte sur le
 * bloc à son alpha. C'est ce qui permet de remplir par LOTS sans mentir —
 * deux lots opaques qui se recouvrent restent opaques, alors que deux lots
 * translucides se composeraient deux fois (le trait s'auto-assombrirait à
 * chaque boucle du ruban : le défaut des leçons n°40-42/61). */
let scratch: HTMLCanvasElement | null = null
let sctx: CanvasRenderingContext2D | null = null
let padW = 0
let padH = 0
let padBarre: HTMLElement | null = null
const essais: Essai[] = []
/** Porteur du geste d'essai (-1 = aucun) et le trait qu'il alimente. Les deux
 * montent et retombent ENSEMBLE, sur tous les chemins (leçons n°49/55). */
let padPointer = -1
let essaiEnCours: Essai | null = null
let padSale = false
let padRaf = 0
/** Outil du dernier rendu : le bloc montre la brosse qu'on ÉDITE, il se vide
 * donc quand on change d'outil (sinon un trait de pinceau serait rejoué avec le
 * profil de la gomme — un essai qui ment). */
let padOutil = ''

/** Ferme le Studio. Renvoie VRAI s'il était ouvert — l'appelant sait alors que
 * sa touche a été consommée (Échap ne doit pas, en plus, désélectionner). */
export function closeStudio(): boolean {
  if (!ouvert || el === null) return false
  ouvert = false
  el.classList.remove('ouvert')
  modifyBtn?.classList.remove('actif')
  // Le redessin en attente n'a plus de cible visible : on le désarme au lieu de
  // le laisser courir (un rAF à un coup, mais autant qu'il n'existe pas).
  if (padRaf !== 0) {
    cancelAnimationFrame(padRaf)
    padRaf = 0
  }
  padSale = false
  // Un geste d'essai peut être en cours au moment où le panneau disparaît (clic
  // dehors d'un second doigt) : son porteur n'aurait plus aucune sortie.
  padPointer = -1
  essaiEnCours = null
  return true
}

export function toggleStudio(): void {
  if (el === null) return
  if (closeStudio()) return
  ouvert = true
  el.classList.add('ouvert')
  modifyBtn?.classList.add('actif')
  // Les deux panneaux PLEINS s'excluent : même `z-index`, tous deux opaques —
  // l'aide-mémoire ouvert derrière le Studio serait un état ouvert que personne
  // ne voit (règle UX de Reda). L'import croisé avec `aide.ts` est un cycle
  // ESM, sûr ici parce qu'aucun des deux modules n'appelle l'autre pendant son
  // ÉVALUATION : les deux fonctions sont des déclarations, donc hoistées, et
  // seules des touches ou des clics les atteignent.
  closeAide()
  hooks?.closePopovers()
  // APRÈS la fermeture des popovers : le bloc d'essai se mesure sur un layout
  // définitif (les popovers sont en `position: fixed`, mais on ne fait pas
  // dépendre une mesure d'un détail de mise en page — leçon n°50, on mesure ce
  // qui est déjà stable).
  mesurerPad()
  refresh()
}

export function isStudioOpen(): boolean {
  return ouvert
}

/** Recopie le modèle dans la section visible et redemande un rendu du bloc.
 * Inscrite à `tools.onRefresh` : appelée à CHAQUE `input` de curseur (jusqu'à
 * ~120/s en glissement), d'où la sortie immédiate quand le panneau est fermé. */
function refresh(): void {
  if (!ouvert || tools === null) return
  const f = tools.facets()
  if (titreOutil !== null) titreOutil.textContent = f.nom
  if (f.nom !== padOutil) {
    padOutil = f.nom
    essais.length = 0
  }
  // Sections dont la visibilité dépend de l'outil (la gomme) : la liste suit,
  // et si la section active vient de disparaître on retombe sur la première.
  let actifVisible = false
  for (const s of sections) {
    const vu = s.visible === undefined || s.visible()
    s.bouton.style.display = vu ? '' : 'none'
    if (vu && s.id === sectionActive) actifVisible = true
  }
  if (!actifVisible) selectSection(sections[0]!.id)
  for (const s of sections) if (s.id === sectionActive) s.refresh()
  if (padBarre !== null) {
    padBarre.textContent = f.eraserMode !== null ? 'Forme de la gomme — trace ici' : "Bloc d'essai — trace ici"
  }
  planifierPad()
}

function selectSection(id: string): void {
  sectionActive = id
  for (const s of sections) {
    s.bouton.classList.toggle('actif', s.id === id)
    s.el.style.display = s.id === id ? '' : 'none'
  }
  const s = sections.find((x) => x.id === id)
  if (s !== undefined) s.refresh()
}

// ═══════════════ fabriques de contrôles ═══════════════

/** Un curseur + son cartouche de valeur, à l'identique du popover de réglages
 * (mêmes classes, même densité) — mais qui écrit dans le MODÈLE, jamais dans
 * un état à lui. */
function curseur(
  host: HTMLElement,
  libelle: string,
  astuce: string,
  ecrire: (v: number) => void,
): { input: HTMLInputElement; valeur: HTMLSpanElement } {
  const row = document.createElement('div')
  row.className = 'reglage'
  const lab = document.createElement('label')
  lab.textContent = libelle
  lab.title = astuce
  const input = document.createElement('input')
  input.type = 'range'
  input.title = astuce
  const valeur = document.createElement('span')
  valeur.className = 'valeur'
  // Le posé ne doit jamais traverser jusqu'au canvas (même garde que le popover).
  input.addEventListener('pointerdown', (ev) => ev.stopPropagation())
  input.addEventListener('input', () => ecrire(Number(input.value)))
  row.append(lab, input, valeur)
  host.appendChild(row)
  return { input, valeur }
}

function bouton(host: HTMLElement, libelle: string, astuce: string, fn: () => void): HTMLButtonElement {
  const b = document.createElement('button')
  b.textContent = libelle
  b.title = astuce
  b.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    fn()
  })
  host.appendChild(b)
  return b
}

/** Ligne de LECTURE : une valeur que la coquille montre sans encore la régler
 * (fuseaux, embout). Elle dit la vérité du modèle — pas un espoir. */
function lecture(host: HTMLElement, libelle: string): HTMLElement {
  const row = document.createElement('div')
  row.className = 'lecture'
  const lab = document.createElement('span')
  lab.textContent = libelle
  const val = document.createElement('b')
  row.append(lab, val)
  host.appendChild(row)
  return val
}

function intro(host: HTMLElement, texte: string): void {
  const p = document.createElement('p')
  p.className = 'studio-intro'
  p.textContent = texte
  host.appendChild(p)
}

function titre(host: HTMLElement, texte: string): void {
  const h = document.createElement('h3')
  h.textContent = texte
  host.appendChild(h)
}

// ═══════════════ le bloc d'essai ═══════════════

function mesurerPad(): void {
  if (cnv === null) return
  const r = cnv.getBoundingClientRect()
  if (r.width < 1 || r.height < 1) return
  const dpr = window.devicePixelRatio || 1
  cnv.width = Math.round(r.width * dpr)
  cnv.height = Math.round(r.height * dpr)
  // Taille CSS RE-DÉRIVÉE de la taille en pixels d'appareil, et non l'inverse :
  // `Math.round` a pu déplacer le bord d'un demi-pixel, et c'est cette
  // taille-là qui doit servir de repère. Sans ça, le report de la toile de
  // travail (`drawImage`) demanderait une destination de `r.width` px CSS pour
  // une source de `round(r.width·dpr)` px d'appareil : un rééchantillonnage
  // d'un demi-pixel, donc un flou, à chaque redessin (leçon n°50 — même unité,
  // et surtout même RÉFÉRENTIEL des deux côtés).
  padW = cnv.width / dpr
  padH = cnv.height / dpr
  if (ctx === null) ctx = cnv.getContext('2d')
  if (scratch === null) scratch = document.createElement('canvas')
  scratch.width = cnv.width
  scratch.height = cnv.height
  if (sctx === null) sctx = scratch.getContext('2d')
  // Coordonnées en px CSS des DEUX côtés (et des deux toiles) : les points
  // d'essai, la tessellation et le remplissage vivent dans le même référentiel
  // (leçon n°50).
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
  sctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

/** Un redessin AU PLUS par frame, armé à la demande. Ce n'est pas un ticker :
 * rien n'est planifié tant que rien ne change, et la fermeture le désarme. */
function planifierPad(): void {
  if (!ouvert || padSale) return
  padSale = true
  padRaf = requestAnimationFrame(() => {
    padRaf = 0
    padSale = false
    dessinerPad()
  })
}

function dessinerPad(): void {
  if (ctx === null || sctx === null || scratch === null || hooks === null) return
  ctx.clearRect(0, 0, padW, padH)
  for (const e of essais) {
    const { brush, alpha } = hooks.brush(e.type)
    const geo = tessellateStroke(e.pts, brush)
    if (geo.indexCount === 0) continue
    const pos = geo.positions
    const idx = geo.indices
    sctx.clearRect(0, 0, padW, padH)
    sctx.fillStyle = e.color
    /**
     * Rempli par LOTS, et c'est le point de perf du fichier. Accumuler tout le
     * trait dans UN chemin est QUADRATIQUE — mesuré au banc, et c'est du JS,
     * pas du rasterizer (donc vrai sur toute machine) : 7 000 triangles = 244 ms
     * rien qu'à construire le chemin, 56 000 = 11,4 s, et un `Path2D` comme un
     * chemin de contexte se comportent pareil. Par lots, le coût redevient
     * LINÉAIRE : 175 ms pour les mêmes 56 000, soit ×65.
     *
     * Les lots se CHEVAUCHENT d'un triangle. Deux triangles qui partagent une
     * arête mais sont remplis dans deux appels distincts composent leur
     * couverture d'antialiasing au lieu de la saturer : il reste un cheveu
     * clair sur l'arête. Le chevauchement garantit que toute paire d'indices
     * CONSÉCUTIFS tombe entière dans au moins un lot.
     *
     * PORTÉE EXACTE DE CETTE GARANTIE, à ne pas surestimer : elle vaut pour les
     * voisins d'INDEX, pas pour les voisins GÉOMÉTRIQUES. Elle repose donc sur
     * une propriété de `tessellateStroke` que rien ici n'impose — que deux
     * triangles partageant une arête soient émis consécutivement (c'est le cas
     * aujourd'hui : le disque d'un point sort en éventail, puis le quad du
     * segment suivant). Si l'ordre d'émission changeait, la couture
     * reviendrait EN SILENCE. Vérifié à l'œil ET au pixel sur le cas le plus
     * défavorable — grosse brosse sur une courbe plus serrée que son épaisseur,
     * le régime de la leçon n°69 : aucune couture (chiffres au banc `banc-3d`).
     */
    for (let base = 0; base < geo.indexCount; base += LOT_TRIANGLES * 3) {
      const debut = base === 0 ? 0 : base - 3
      const fin = Math.min(geo.indexCount, base + LOT_TRIANGLES * 3)
      sctx.beginPath()
      remplirLot(sctx, pos, idx, debut, fin)
      sctx.fill('nonzero')
    }
    ctx.globalAlpha = alpha
    ctx.drawImage(scratch, 0, 0, padW, padH)
  }
  ctx.globalAlpha = 1
}

/** Ajoute les triangles `[debut, fin[` au chemin courant de `g`. */
function remplirLot(
  g: CanvasRenderingContext2D,
  pos: Float32Array,
  idx: Uint32Array,
  debut: number,
  fin: number,
): void {
  for (let k = debut; k < fin; k += 3) {
    const a = idx[k]! * 2
    const b = idx[k + 1]! * 2
    const c = idx[k + 2]! * 2
    const ax = pos[a]!
    const ay = pos[a + 1]!
    const bx = pos[b]!
    const by = pos[b + 1]!
    const cx = pos[c]!
    const cy = pos[c + 1]!
    /**
     * ORIENTATION NORMALISÉE avant l'ajout au chemin. Le remplissage « non
     * nul » somme des tours SIGNÉS : deux triangles de sens opposés se
     * soustraient, et un ruban qui revient sur lui-même (grosse brosse sur une
     * courbe serrée — leçon n°69) se perforerait. Tous émis dans le même sens,
     * le tour ne peut que s'ajouter : l'union est pleine, et les arêtes
     * intérieures d'un même lot disparaissent.
     */
    const aire = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
    if (aire === 0) continue // dégénérés (bouts tranchés, disques écrasés)
    g.moveTo(ax, ay)
    if (aire > 0) {
      g.lineTo(bx, by)
      g.lineTo(cx, cy)
    } else {
      g.lineTo(cx, cy)
      g.lineTo(bx, by)
    }
    g.closePath()
  }
}

function pointEssai(e: PointerEvent, r: DOMRect): number[] {
  return [e.clientX - r.left, e.clientY - r.top, e.pressure || 0.5]
}

/**
 * Borne le TRAVAIL du bloc, pas seulement la longueur de sa liste : les plus
 * vieux essais tombent dès que le total de points dépasse le plafond.
 *
 * Le trait EN COURS n'est jamais rogné — on ne tronque pas un geste sous la
 * main, ce serait mentir sur le trait qu'on est en train de juger. La borne
 * réelle est donc « MAX_POINTS + le geste courant », exactement comme le trait
 * vif du canvas, dont `livePoints` n'est pas plafonné non plus : le bloc n'est
 * jamais plus lourd que le chemin qu'il imite.
 */
function bornerEssais(): void {
  let n = 0
  for (const e of essais) n += e.pts.length
  while (essais.length > 1 && (n > MAX_POINTS || essais.length > MAX_ESSAIS)) {
    n -= essais.shift()!.pts.length
  }
}

function installPad(): void {
  cnv = document.getElementById('studio-pad') as HTMLCanvasElement
  padBarre = cnv.parentElement!.querySelector('.studio-pad-barre span')
  let rect: DOMRect | null = null
  cnv.addEventListener('pointerdown', (e) => {
    // Le posé ne traverse JAMAIS jusqu'au canvas de dessin.
    e.stopPropagation()
    e.preventDefault()
    // Le porteur ne se laisse pas voler : un second doigt n'ouvre pas un second
    // essai et son relâché n'arrête pas celui du premier (leçon n°55).
    if (padPointer !== -1 || tools === null || hooks === null) return
    padPointer = e.pointerId
    try {
      cnv!.setPointerCapture(e.pointerId)
    } catch {
      // pointeur déjà relâché (événement synthétique, stylet sorti)
    }
    // Rectangle lu UNE fois au posé : le panneau ne bouge pas pendant le geste,
    // donc aucune lecture de layout par événement (même règle que la pastille
    // de valeur de la sidebar).
    rect = cnv!.getBoundingClientRect()
    essaiEnCours = {
      pts: [pointEssai(e, rect)],
      type: e.pointerType,
      // Couleur figée au tracé : ce n'est PAS un réglage de brosse, donc elle
      // ne suit pas les changements « live » (l'opacité, elle, les suit).
      color: tools.facets().eraserMode !== null ? GRIS_GOMME : hooks.color(),
    }
    essais.push(essaiEnCours)
    bornerEssais()
    planifierPad()
  })
  cnv.addEventListener('pointermove', (e) => {
    if (e.pointerId !== padPointer || essaiEnCours === null || rect === null) return
    // Événements coalescés comme au canvas : même densité de points, donc même
    // tracé — un essai qui reçoit moins de points mentirait sur le lissage.
    const co = e.getCoalescedEvents ? e.getCoalescedEvents() : []
    if (co.length > 0) for (const ev of co) essaiEnCours.pts.push(pointEssai(ev, rect))
    else essaiEnCours.pts.push(pointEssai(e, rect))
    // Le total grossit PENDANT le geste, pas seulement à son début : c'est ici
    // que le plafond doit mordre. Coût : une boucle sur ≤ 10 essais.
    bornerEssais()
    planifierPad()
  })
  /** Fin de l'essai. Avec événement : seul SON pointeur peut la déclencher.
   * Sans : extinction forcée (plus aucun événement n'arrivera). */
  const finEssai = (e?: PointerEvent): void => {
    if (padPointer === -1) return
    if (e !== undefined && e.pointerId !== padPointer) return
    padPointer = -1
    essaiEnCours = null
    rect = null
  }
  cnv.addEventListener('pointerup', finEssai)
  cnv.addEventListener('pointercancel', finEssai)
  // Filets de sortie, même famille que ceux du pan et du sélecteur de couleur :
  // la capture peut échouer et le relâché tomber ailleurs, et un changement
  // d'onglet ne rend jamais la main.
  window.addEventListener('pointerup', finEssai)
  window.addEventListener('pointercancel', finEssai)
  window.addEventListener('blur', () => finEssai())
  document.getElementById('studio-pad-vider')!.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    essais.length = 0
    essaiEnCours = null
    padPointer = -1
    planifierPad()
  })
  // Le panneau est dimensionné en % de la fenêtre : sa toile doit se re-mesurer
  // quand elle change, mais UNIQUEMENT s'il est ouvert (fermé, il ne coûte rien).
  window.addEventListener('resize', () => {
    if (!ouvert) return
    mesurerPad()
    planifierPad()
  })
}

// ═══════════════ les sections ═══════════════

function ajouterSection(
  id: string,
  nom: string,
  aVenir: string | null,
  garnir: (host: HTMLDivElement) => () => void,
  visible?: () => boolean,
): void {
  const b = document.createElement('button')
  b.title = aVenir === null ? nom : `${nom} — à venir (${aVenir})`
  b.append(document.createTextNode(nom))
  if (aVenir !== null) {
    const tag = document.createElement('span')
    tag.className = 'a-venir'
    tag.textContent = 'à venir'
    b.appendChild(tag)
  }
  b.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    selectSection(id)
  })
  listeEl!.appendChild(b)
  const host = document.createElement('div')
  host.style.display = 'none'
  corpsEl!.appendChild(host)
  const refresh = garnir(host)
  sections.push({ id, nom, aVenir, visible, el: host, refresh, bouton: b })
}

function construireSections(): void {
  const t = (): Tools => tools!

  ajouterSection('proprietes', 'Propriétés', null, (host) => {
    titre(host, 'Propriétés')
    intro(host, "Taille et opacité de la brosse. Ce sont les mêmes réglages que les deux curseurs de la barre latérale — une seule valeur, deux endroits pour l'atteindre.")
    const taille = curseur(host, 'Taille', 'Taille du trait, en px de dessin', (v) => t().setFacet('size', v))
    const opac = curseur(host, 'Opacité', 'Opacité de la brosse', (v) => t().setFacet('opacity', v))
    const bornes = lecture(host, 'Bornes de taille')
    return () => {
      const f = t().facets()
      taille.input.min = String(f.size.min)
      taille.input.max = String(f.size.max)
      taille.input.step = String(f.size.step)
      taille.input.value = String(f.size.value)
      taille.input.disabled = !f.size.actif
      taille.valeur.textContent = f.size.actif ? libTaille(f.size.value) : '—'
      opac.input.min = String(f.opacity.min)
      opac.input.max = String(f.opacity.max)
      opac.input.step = String(f.opacity.step)
      opac.input.value = String(f.opacity.value)
      opac.input.disabled = !f.opacity.actif
      opac.valeur.textContent = f.opacity.actif ? libOpacite(f.opacity.value) : '—'
      bornes.textContent = f.size.actif ? `${libTaille(f.size.min)} → ${libTaille(f.size.max)}` : '—'
    }
  })

  ajouterSection('pencil', 'Apple Pencil', '4.4', (host) => {
    titre(host, 'Apple Pencil')
    intro(host, "La pression pilote l'épaisseur du trait. Au stylet, c'est la pression réelle ; à la souris et au doigt, elle est simulée par la vitesse.")
    const row = document.createElement('div')
    row.className = 'reglage'
    const lab = document.createElement('label')
    lab.textContent = 'Pression'
    row.appendChild(lab)
    const b = bouton(row, 'Pression → épaisseur', 'Activer/désactiver la réponse à la pression', () => t().togglePressure())
    host.appendChild(row)
    intro(host, 'À VENIR (tranche 4.4) — courbe de pression éditable à 4 nœuds, et pression → opacité.')
    return () => {
      const f = t().facets()
      b.classList.toggle('actif', f.pressure.value)
      b.disabled = !f.pressure.actif
    }
  })

  ajouterSection('stabilisation', 'Stabilisation', '4.6', (host) => {
    titre(host, 'Stabilisation')
    intro(host, 'Le lissage (StreamLine) tire le trait vers la moyenne du geste : plus il est haut, plus la ligne est calme et plus elle traîne derrière la pointe.')
    const c = curseur(host, 'Lissage', 'StreamLine — lissage du tracé', (v) => t().setFacet('streamline', v))
    intro(host, 'À VENIR (tranche 4.6) — filtre de mouvement (Motion Filtering) en plus du lissage.')
    return () => {
      const f = t().facets()
      c.input.min = String(f.streamline.min)
      c.input.max = String(f.streamline.max)
      c.input.step = String(f.streamline.step)
      c.input.value = String(f.streamline.value)
      c.input.disabled = !f.streamline.actif
      c.valeur.textContent = f.streamline.actif ? `${Math.round(f.streamline.value * 100)} %` : '—'
    }
  })

  ajouterSection('effilage', 'Effilage', '4.7', (host) => {
    titre(host, 'Effilage (taper)')
    intro(host, "Les fuseaux d'extrémité : la largeur monte de zéro au début du trait et redescend à la fin. Aujourd'hui ils sont fixés par brosse ; la tranche 4.7 les rendra réglables.")
    const deb = lecture(host, 'Fuseau de début')
    const fin = lecture(host, 'Fuseau de fin')
    return () => {
      const f = t().facets()
      deb.textContent = libTaille(f.taperStart)
      fin.textContent = libTaille(f.taperEnd)
    }
  })

  ajouterSection('dynamique', 'Dynamique', '4.5', (host) => {
    titre(host, 'Dynamique')
    intro(host, "À VENIR (tranche 4.5) — la vitesse du geste pilotera la taille et l'opacité, avec leur part d'aléatoire (jitter). Aucun réglage de cette section n'existe encore : le bloc d'essai à droite reste fidèle à ce que fait le moteur aujourd'hui.")
    return () => {}
  })

  ajouterSection('forme', 'Forme', null, (host) => {
    titre(host, 'Forme')
    intro(host, "L'embout du ruban : rond partout, rectangulaire pour le surligneur (le moteur sait déjà faire les deux ; le choisir librement viendra avec la bibliothèque de brosses).")
    const emb = lecture(host, 'Embout')
    return () => {
      emb.textContent = t().facets().tip === 'flat' ? 'rectangulaire' : 'rond'
    }
  })

  ajouterSection(
    'gomme',
    'Gomme',
    null,
    (host) => {
      titre(host, 'Gomme')
      intro(host, 'Pixel efface au passage comme un pinceau ; Trait retire le trait entier touché.')
      const row = document.createElement('div')
      row.className = 'reglage'
      const lab = document.createElement('label')
      lab.textContent = 'Mode'
      row.appendChild(lab)
      const bp = bouton(row, 'Pixel', 'Efface au passage, comme un pinceau', () => t().setEraserMode('pixel'))
      const bt = bouton(row, 'Trait', 'Retire le trait entier touché', () => t().setEraserMode('stroke'))
      host.appendChild(row)
      intro(host, "À VENIR (tranche 4.8) — opacité de gomme et forme propre : la gomme finira de devenir une brosse comme les autres.")
      return () => {
        const m = t().facets().eraserMode
        bp.classList.toggle('actif', m === 'pixel')
        bt.classList.toggle('actif', m === 'stroke')
      }
    },
    () => tools !== null && tools.tool === 'eraser',
  )
}

/** Mêmes libellés que la sidebar (px de dessin, virgule décimale française). */
function libTaille(v: number): string {
  return (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',')) + ' px'
}
function libOpacite(v: number): string {
  return Math.round(v * 100) + ' %'
}

export function installStudio(t: Tools, h: StudioHooks): void {
  tools = t
  hooks = h
  el = document.getElementById('studio') as HTMLDivElement
  listeEl = document.getElementById('studio-sections')
  corpsEl = document.getElementById('studio-reglages')
  titreOutil = document.getElementById('studio-outil')
  modifyBtn = document.getElementById('btn-modify')
  construireSections()
  selectSection(sections[0]!.id)
  installPad()
  document.getElementById('studio-fermer')!.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    closeStudio()
  })
  /**
   * Clic DEHORS = fermer, et RIEN d'autre : en phase de CAPTURE, avec arrêt de
   * propagation, pour que ce clic-là ne dépose pas aussi un trait sous le
   * panneau qu'il vient de refermer (même filet que l'aide-mémoire). Le
   * early-return sur le booléen de module garde le posé d'un trait à exactement
   * une comparaison quand le Studio est fermé — c'est-à-dire toujours, pendant
   * qu'on dessine.
   */
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (!ouvert || el === null) return
      if (el.contains(ev.target as Node)) return
      ev.stopPropagation()
      ev.preventDefault()
      closeStudio()
    },
    true,
  )
  // Le Studio est un REFLET du modèle, jamais une copie : toute autre entrée
  // qui bouge un réglage (curseur de la sidebar, `[`/`]`, changement d'outil)
  // le met à jour par ce seul canal.
  t.onRefresh(refresh)
}
