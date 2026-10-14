import type { BlendKind } from './layers'
import { inclinaisonTangente } from './tessellate'

/**
 * VAGUE 7 — CE QUE LES DEUX FORMATS VECTORIELS PARTAGENT (SVG en 7.6, PDF en
 * 7.7). Créé en 7.7, par extraction de `svg.ts` : les deux formats décrivent la
 * MÊME géométrie avec deux syntaxes, et un second producteur de contours aurait
 * divergé au premier correctif appliqué à un seul (leçon n°66 — c'est le motif
 * exact des deux constructeurs d'options de tessellation).
 *
 * ─────────────── LE CONTOUR : UNE UNION OFFERTE AU RASTERIZER ───────────────
 *
 * Le ruban que dessine le moteur est l'UNION d'un disque par sub-point et d'un
 * quadrilatère par sub-segment (leçon n°4). La calculer géométriquement
 * demanderait Clipper2, que le projet n'a pas (mur n°3). On ne la calcule pas :
 * chaque primitive devient un SOUS-CHEMIN d'un chemin unique, rempli selon la
 * règle NON NULLE — les recouvrements comptent +2, +3… donc remplissent, et le
 * résultat visible est exactement l'union.
 *
 * Les deux formats l'offrent : `fill-rule="nonzero"` est explicite en SVG, et
 * c'est le comportement par DÉFAUT de l'opérateur `f` en PDF.
 *
 * ⚠️ LE SENS DE PARCOURS EST UNE CONDITION DE CORRECTION, pas un détail de
 * style : un disque parcouru à l'envers d'un quad CREUSERAIT un trou à leur
 * intersection (+1 −1 = 0). C'est pour ça que l'orientation vit ICI, une seule
 * fois, et qu'elle est décidée par une aire signée MESURÉE plutôt que par un
 * raisonnement sur la convention de chaque format.
 */

/**
 * Un trait prêt à écrire, dans l'un ou l'autre format. La ligne centrale est en
 * px de DESSIN (repère local du trait) et le placement passe par la matrice :
 * c'est ce qui garde les coordonnées petites, quelle que soit la position du
 * trait dans un monde qui va jusqu'à 10¹².
 */
export interface TraitVectoriel {
  x: Float64Array
  y: Float64Array
  r: Float64Array
  /** `translate(tx, ty) rotate(deg) scale(k)`, dans un repère à Y VERS LE BAS. */
  tx: number
  ty: number
  deg: number
  k: number
  couleur: string
  alpha: number
  /**
   * Quads TANGENTS aux disques (A38b) : vrai pour un trait de la version 2
   * (`BrushOptions.echantillonnage`), comme à l'écran. Absent : les quads
   * perpendiculaires d'avant, au bit. Les disques du fichier sont de vrais
   * cercles — ni facettes ni raccords à reproduire ici, la tangente suffit.
   */
  tangentes?: boolean
}

export interface CalqueVectoriel {
  nom: string
  opacite: number
  blend: BlendKind
  traits: TraitVectoriel[]
}

/**
 * LE DEVIS, et lui seul. Tout y est BON MARCHÉ : des compteurs et des drapeaux
 * de calque, rien qui demande de tessélliser. C'est ce qui permet de le
 * recalculer à chaque changement de réglage sans figer l'interface — mesuré à
 * 2,2 ms sur 100 000 traits, contre 300 ms quand il passait par la géométrie.
 */
export interface InventaireVectoriel {
  traits: number
  /** Points de la MAIN (pas de contour) — c'est l'unité du devis. */
  pointsBruts: number
  gommes: number
  alphaLock: number
  ecretes: string[]
  boutsCoupes: number
  /** Traits DOUX (moteur de brosses, D1) : leur couverture en dégradé n'a pas
   * d'équivalent en chemin — ils sortent en contour NET, et c'est dit. */
  doux: number
  /** APLATS (pot de peinture) : visibles à l'écran et en PNG depuis T3, pas
   * encore écrits dans le fichier vectoriel (T8) — ils y MANQUENT, et c'est dit. */
  aplats: number
  /** IMAGES (calque-image T2) : pas encore rendues (T3) ni exportées (T7) — elles
   * MANQUENT au fichier, et c'est dit, jamais perdu en silence. */
  images: number
  /** Calques dont le mode de fusion n'a pas d'équivalent dans le format. */
  blendsPerdus: Array<{ nom: string; blend: BlendKind }>
  /** Calques à opacité < 1 : leur opacité de GROUPE est aplatie trait par
   * trait, ce qui densifie les recouvrements internes (cf. `planifier`). */
  opacitesGroupe: string[]
}

export interface PlanVectoriel {
  traits: number
  points: number
  octets: number
  refus: string | null
  avertissements: string[]
  lecture: string
  lecturesUi: string[]
}

// ------------------------------------------------------------------ lisibilité

export function nb(n: number): string {
  return Math.round(n).toLocaleString('fr-FR')
}

export function mo(octets: number): string {
  return octets >= 1048576
    ? `${(octets / 1048576).toFixed(1).replace('.', ',')} Mo`
    : `${Math.round(octets / 1024)} Ko`
}

/** Nombre au plus court, jamais en notation exponentielle : `1e-7` est un
 * nombre valide en SVG mais **pas** en PDF, dont l'analyseur syntaxique ne
 * connaît que les réels décimaux. Une seule fonction pour les deux, donc la
 * plus stricte des deux règles. */
export function num(v: number, dec: number): string {
  if (!Number.isFinite(v)) return '0'
  const s = v.toFixed(dec)
  // `-0` et les zéros de queue : trois octets par coordonnée sur un fichier qui
  // en compte des millions.
  return s.replace(/\.?0+$/, '').replace(/^-0$/, '0') || '0'
}

/**
 * Décimales du chemin d'un trait. Les coordonnées sont en px de DESSIN et la
 * matrice les multiplie par `k` : c'est donc `k` qui décide combien de
 * décimales valent un dixième d'unité de sortie. Deux unités de part et d'autre
 * d'un même arrondi, c'est la leçon n°50 — on convertit avant d'arrondir.
 */
export function decimalesPour(k: number): number {
  if (!(k > 0) || !Number.isFinite(k)) return 2
  const d = Math.ceil(Math.log10(1 / (0.1 * k)))
  return Math.max(0, Math.min(4, d))
}

// -------------------------------------------------- le producteur de contours

/** Ce que le format sait écrire. Le producteur ne connaît que ça — il ne sait
 * ni ce qu'est un `<path>` ni ce qu'est un opérateur `f`. */
export interface SortieContour {
  disque(cx: number, cy: number, r: number): void
  quad(
    ax: number, ay: number, bx: number, by: number,
    cx: number, cy: number, dx: number, dy: number,
  ): void
}

/**
 * LE PRODUCTEUR — un disque par sub-point, un quad par sub-segment, tous dans
 * le MÊME sens de parcours. C'est le seul endroit du programme qui décide de la
 * forme d'un trait exporté, pour SVG comme pour PDF.
 *
 * Le sens de référence est celui des disques, que chaque format émet dans le
 * sens des angles CROISSANTS de son propre repère ; les quads s'y alignent par
 * leur aire signée, calculée ici. Rend le nombre de primitives émises.
 *
 * ⚠️ Le sens du DISQUE, lui, n'est pas mesuré ici : il est écrit par chaque
 * format. Le PDF l'a eu faux de sa naissance (7.7) au 14/10 — des lentilles
 * dans tous les lecteurs, invisibles aux bancs d'octets. C'est
 * `banc:pdf-union` qui le prouve, aux pixels de lecteurs réels.
 */
export function emettreContour(t: TraitVectoriel, sortie: SortieContour): number {
  const n = t.x.length
  let emises = 0
  for (let i = 0; i < n; i++) {
    const r = t.r[i]!
    if (!(r > 0)) continue
    sortie.disque(t.x[i]!, t.y[i]!, r)
    emises++
  }
  for (let i = 0; i + 1 < n; i++) {
    const x0 = t.x[i]!
    const y0 = t.y[i]!
    const x1 = t.x[i + 1]!
    const y1 = t.y[i + 1]!
    const dx = x1 - x0
    const dy = y1 - y0
    const L = Math.hypot(dx, dy)
    if (L < 1e-9) continue // sub-points confondus : le disque suffit
    const nx = -dy / L
    const ny = dx / L
    const r0 = t.r[i]!
    const r1 = t.r[i + 1]!
    // Quad TANGENT (version 2) : la même inclinaison que la tessellation
    // (`inclinaisonTangente`), sinon le quad perpendiculaire d'avant.
    const sa = t.tangentes === true ? inclinaisonTangente(r0, r1, L) : 0
    const tg = sa !== 0 && sa === sa
    const ca = tg ? Math.sqrt(1 - sa * sa) : 1
    const lx = tg ? nx * ca + (dx / L) * sa : nx
    const ly = tg ? ny * ca + (dy / L) * sa : ny
    const rx = tg ? -nx * ca + (dx / L) * sa : -nx
    const ry = tg ? -ny * ca + (dy / L) * sa : -ny
    const ax = tg ? x0 + lx * r0 : x0 + nx * r0
    const ay = tg ? y0 + ly * r0 : y0 + ny * r0
    const bx = tg ? x1 + lx * r1 : x1 + nx * r1
    const by = tg ? y1 + ly * r1 : y1 + ny * r1
    const cx = tg ? x1 + rx * r1 : x1 - nx * r1
    const cy = tg ? y1 + ry * r1 : y1 - ny * r1
    const ex = tg ? x0 + rx * r0 : x0 - nx * r0
    const ey = tg ? y0 + ry * r0 : y0 - ny * r0
    // Aire signée (lacet) : positive = même sens que le disque, dans un repère
    // à Y VERS LE BAS. Mesurée, jamais supposée — c'est elle qui empêche le
    // trou de la règle non nulle.
    const aire =
      ax * by - bx * ay + (bx * cy - cx * by) + (cx * ey - ex * cy) + (ex * ay - ax * ey)
    if (aire >= 0) sortie.quad(ax, ay, bx, by, cx, cy, ex, ey)
    else sortie.quad(ax, ay, ex, ey, cx, cy, bx, by)
    emises++
  }
  return emises
}

// -------------------------------------------------------------------- le devis

/**
 * Ce que l'export produirait, SANS rien construire : les avertissements et le
 * refus se lisent AVANT le clic (règle UX de Reda), et l'estimation dit ses
 * hypothèses (leçon n°78).
 *
 * Le texte des avertissements NOMME le format, parce que les deux ne perdent
 * pas exactement les mêmes choses — mais la LISTE de ce qui est perdu, elle,
 * est commune : c'est le même document et les mêmes murs.
 */
export function planifierVectoriel(
  inv: InventaireVectoriel,
  fmt: { nom: string; octetsParPoint: number; budget: number; hypothese: string; sortie: string },
): PlanVectoriel {
  const traits = inv.traits
  const points = inv.pointsBruts
  const octets = points * fmt.octetsParPoint
  const av: string[] = []
  const pertes: string[] = []
  const avertir = (detail: string, court: string): void => { av.push(detail); pertes.push(`⚠ ${court}`) }
  if (inv.gommes > 0) {
    avertir(
      inv.gommes > 1
        ? `${nb(inv.gommes)} coups de gomme ne peuvent pas être représentés : le ${fmt.nom} n'a pas de test de profondeur, l'encre sortira NON GOMMÉE.`
        : `Un coup de gomme ne peut pas être représenté : le ${fmt.nom} n'a pas de test de profondeur, l'encre sortira NON GOMMÉE.`,
      `Encre NON GOMMÉE · ${nb(inv.gommes)} gomme(s)`,
    )
  }
  if (inv.blendsPerdus.length > 0) {
    const noms = inv.blendsPerdus.map((b) => `« ${b.nom} » (${b.blend})`).join(', ')
    avertir(`Modes de fusion sans équivalent ${fmt.nom}, ramenés à Normal : ${noms}.`, `Fusion ramenée à Normal · ${inv.blendsPerdus.length} calque(s)`)
  }
  if (inv.alphaLock > 0) {
    avertir(
      `${nb(inv.alphaLock)} trait${inv.alphaLock > 1 ? 's ont' : ' a'} été tracé${inv.alphaLock > 1 ? 's' : ''} sous verrou alpha : en ${fmt.nom} l'encre s'étalera partout où sa géométrie va.`,
      `Verrou alpha ignoré · ${nb(inv.alphaLock)} trait(s)`,
    )
  }
  if (inv.ecretes.length > 0) {
    avertir(`Écrêtage non représenté (calques ${inv.ecretes.join(', ')}) : ils sortiront entiers.`, `Écrêtage ignoré · ${inv.ecretes.length} calque(s)`)
  }
  if (inv.boutsCoupes > 0) {
    avertir(`${nb(inv.boutsCoupes)} bout(s) de trait découpé(s) ressortiront ARRONDIS (le tranchage net est une opération de rendu).`, `Bouts arrondis · ${nb(inv.boutsCoupes)} trait(s)`)
  }
  if (inv.doux > 0) {
    avertir(
      `${nb(inv.doux)} trait${inv.doux > 1 ? 's' : ''} DOUX (aérographe) ${inv.doux > 1 ? 'sortiront' : 'sortira'} en contour NET, sans leur bord doux ni leur opacité variable : leur dégradé de couverture n'a pas encore d'équivalent ${fmt.nom} (image ou masque doux : à venir). L'export PNG, lui, le rend tel qu'à l'écran.`,
      `Doux : contour NET · ${nb(inv.doux)} trait(s)`,
    )
  }
  if (inv.aplats > 0) {
    avertir(
      `${nb(inv.aplats)} aplat${inv.aplats > 1 ? 's' : ''} (pot de peinture) ${inv.aplats > 1 ? 'manqueront' : 'manquera'} au ${fmt.nom} : leur export vectoriel n'existe pas encore. L'export PNG, lui, les rend tels qu'à l'écran.`,
      `Aplats absents · ${nb(inv.aplats)}`,
    )
  }
  if (inv.images > 0) {
    avertir(
      `${nb(inv.images)} image${inv.images > 1 ? 's' : ''} ${inv.images > 1 ? 'manqueront' : 'manquera'} au ${fmt.nom} : leur export n'existe pas encore.`,
      `Images absentes · ${nb(inv.images)}`,
    )
  }
  if (inv.opacitesGroupe.length > 0) {
    avertir(
      `Opacité de calque appliquée TRAIT PAR TRAIT (${inv.opacitesGroupe.join(', ')}) : là où deux traits d'un même calque se recouvrent, le fichier sera plus dense que l'écran.`,
      `Recouvrements plus denses · ${inv.opacitesGroupe.length} calque(s)`,
    )
  }
  const refus =
    traits === 0
      ? inv.aplats > 0
        ? `Rien à exporter en ${fmt.nom} — le document ne porte que des aplats, et leur export vectoriel n'existe pas encore (l'export PNG les rend)`
        : 'Rien à exporter — aucune encre visible dans le document'
      : octets > fmt.budget
        ? `Ce ${fmt.nom} ferait environ ${mo(octets)} (${nb(traits)} traits, ${nb(points)} points de tracé) — au-delà du budget de ${mo(fmt.budget)}. ${fmt.sortie}`
        : null
  const lecture = refus ?? `≈ ${mo(octets)} — ${nb(traits)} traits, ${nb(points)} points de tracé. ${fmt.hypothese}`
  const lecturesUi = [`≈ ${mo(octets)} estimés`, `${nb(traits)} traits · ${nb(points)} points`]
  if (refus !== null) {
    lecturesUi.push(traits === 0 ? `⚠ Aucune encre exportable en ${fmt.nom}` : `⚠ Budget dépassé · maximum ${mo(fmt.budget)}`)
    lecturesUi.push('⚠ Choisir PNG ou Vue actuelle')
  }
  lecturesUi.push(...pertes)
  return { traits, points, octets, refus, avertissements: av, lecture, lecturesUi }
}
