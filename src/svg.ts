import type { BlendKind } from './layers'

/**
 * VAGUE 7, TRANCHE 6 — EXPORT SVG (docs/vague7-tranches.md rangée 7.6,
 * murs n°3 et n°4).
 *
 * C'est le format le moins cher de la vague, et pour une raison de fond : notre
 * géométrie est DÉJÀ vectorielle. Le moteur ne rasterise pas un trait, il
 * l'assemble — une ligne centrale lissée et un rayon par sub-point. Un SVG
 * n'est donc pas une conversion, c'est une autre façon d'écrire la même chose.
 *
 * ───────────────── LE CONTOUR EST CELUI DE L'ÉCRAN, PAS UN AUTRE ────────────
 *
 * La ligne centrale vient de `centerlineFor`, c'est-à-dire des DEUX MÊMES
 * passes que la tessellation GPU exécute avant d'émettre ses triangles. Refaire
 * la spline ici aurait été la leçon n°59 (une re-simulation déforme) doublée de
 * la n°66 (deux constructeurs de géométrie divergent au premier correctif).
 *
 * ─────────────── L'UNION SANS BOOLÉENS : `fill-rule: nonzero` ───────────────
 *
 * Le ruban que dessine le moteur est l'UNION d'un disque par sub-point et d'un
 * quadrilatère par sub-segment (leçon n°4 : un disque à CHAQUE point, seule
 * couverture étanche à toute épaisseur et tout zoom). Calculer cette union
 * géométriquement demanderait Clipper2 — la brique que le projet n'a pas
 * (mur n°3).
 *
 * On ne la calcule pas : on la DÉLÈGUE au rasterizer. Un seul `<path>` par
 * trait, dont chaque primitive est un sous-chemin, et `fill-rule="nonzero"` :
 * les recouvrements de sous-chemins de MÊME sens comptent +2, +3… donc
 * remplissent, et le résultat visible est exactement l'union. C'est gratuit,
 * c'est exact, et c'est la même image que le GPU produit avec son depth test.
 *
 * LE SENS DE PARCOURS EST DONC UNE CONDITION DE CORRECTION, pas un détail : un
 * disque parcouru à l'envers d'un quad CREUSERAIT un trou à leur intersection
 * (+1 −1 = 0). Les quads sont donc réorientés par leur aire signée, mesurée,
 * jamais supposée.
 *
 * ──────────────────── CE QUE LE SVG NE SAIT PAS DIRE ────────────────────────
 *
 * Trois choses, toutes ANNONCÉES avant l'export et jamais aplaties en silence :
 *  • la GOMME (mur n°3) — une bande de profondeur, sans équivalent dans un
 *    format qui n'a pas de depth test. L'encre sort NON GOMMÉE ;
 *  • 10 de nos 26 modes de fusion (mur n°4) — les 16 du jeu W3C passent tels
 *    quels en `mix-blend-mode`, les autres retombent en Normal ;
 *  • l'ALPHA LOCK et l'ÉCRÊTAGE, qui sont des restrictions de peinture : en SVG
 *    l'encre s'étale partout où sa géométrie va.
 */

/** Les 16 modes que CSS/SVG partagent avec nous, mot pour mot (mur n°4). */
export const BLENDS_SVG: ReadonlySet<BlendKind> = new Set<BlendKind>([
  'normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten',
  'color-dodge', 'color-burn', 'hard-light', 'soft-light',
  'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity',
])

/**
 * BUDGET, en octets. Un document dense produit un SVG énorme : le contour d'un
 * trait coûte deux primitives par sub-point, et la spline en fabrique jusqu'à
 * dix par point d'entrée. 48 Mo est le point où le fichier cesse d'être
 * ouvrable confortablement (Illustrator, Inkscape et les navigateurs y passent
 * la minute) — au-delà on REFUSE en chiffrant, plutôt que de produire un
 * fichier que personne n'ouvrira (règle UX : les refus s'annoncent).
 */
const BUDGET_OCTETS = 48 * 1024 * 1024

export interface SvgTrait {
  /** Ligne centrale lissée, en px de DESSIN (repère du trait). */
  x: Float64Array
  y: Float64Array
  r: Float64Array
  /** Placement : `translate(tx, ty) rotate(deg) scale(k)`. Les coordonnées du
   * chemin restent donc en px de dessin — petites par construction, jamais les
   * ~10¹² du monde (précision f32 des lecteurs SVG). */
  tx: number
  ty: number
  deg: number
  k: number
  couleur: string
  alpha: number
}

export interface SvgCalque {
  nom: string
  opacite: number
  blend: BlendKind
  traits: SvgTrait[]
}

/**
 * LE DEVIS, et lui seul. Tout y est BON MARCHÉ : des compteurs et des drapeaux
 * de calque, rien qui demande de tessélliser. C'est ce qui permet de le
 * recalculer à chaque changement de réglage sans figer l'interface.
 */
export interface SvgInventaire {
  traits: number
  /** Points de la MAIN (pas de contour) — cf. `OCTETS_PAR_POINT`. */
  pointsBruts: number
  /** Ce que le format ne sait pas rendre, compté sur le DOCUMENT. */
  gommes: number
  alphaLock: number
  ecretes: string[]
  boutsCoupes: number
  /** Modes de fusion non transposables, par calque (mur n°4). */
  blendsPerdus: Array<{ nom: string; blend: BlendKind }>
}

export interface SvgSource {
  /** Cadre, en unités SVG : `viewBox="0 0 w h"`. */
  w: number
  h: number
  /** Fond opaque, ou `null` pour un SVG transparent. */
  fond: string | null
  calques: SvgCalque[]
  /** Le même inventaire : il sert au devis AVANT, et à l'en-tête du fichier
   * APRÈS. Un seul jeu de comptes, donc pas deux vérités. */
  inventaire: SvgInventaire
}

// ------------------------------------------------------------------ lisibilité

function nb(n: number): string {
  return Math.round(n).toLocaleString('fr-FR')
}

function mo(octets: number): string {
  return octets >= 1048576
    ? `${(octets / 1048576).toFixed(1).replace('.', ',')} Mo`
    : `${Math.round(octets / 1024)} Ko`
}

/** Nombre au plus court, sans notation exponentielle (un lecteur SVG lit `1e-7`
 * comme un nombre, mais `d` reste plus lisible et plus court en décimal). */
function num(v: number, dec: number): string {
  const s = v.toFixed(dec)
  // `-0` et les zéros de queue : trois octets par coordonnée sur un fichier qui
  // en compte des millions.
  return s.replace(/\.?0+$/, '').replace(/^-0$/, '0') || '0'
}

const echapper = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// -------------------------------------------------------------------- le plan

export interface SvgPlan {
  traits: number
  points: number
  octets: number
  refus: string | null
  avertissements: string[]
  lecture: string
}

/**
 * Ce que l'export produirait, SANS rien construire — les avertissements et le
 * refus se lisent AVANT le clic (règle UX de Reda), et l'estimation dit ses
 * hypothèses.
 */
export function planifierSvg(inv: SvgInventaire): SvgPlan {
  const traits = inv.traits
  const points = inv.pointsBruts
  const octets = points * OCTETS_PAR_POINT
  const av: string[] = []
  if (inv.gommes > 0) {
    av.push(
      inv.gommes > 1
        ? `${nb(inv.gommes)} coups de gomme ne peuvent pas être représentés : le SVG n'a pas de test de profondeur, l'encre sortira NON GOMMÉE.`
        : `Un coup de gomme ne peut pas être représenté : le SVG n'a pas de test de profondeur, l'encre sortira NON GOMMÉE.`,
    )
  }
  if (inv.blendsPerdus.length > 0) {
    const noms = inv.blendsPerdus.map((b) => `« ${b.nom} » (${b.blend})`).join(', ')
    av.push(`Modes de fusion sans équivalent SVG, ramenés à Normal : ${noms}.`)
  }
  if (inv.alphaLock > 0) {
    av.push(
      `${nb(inv.alphaLock)} trait${inv.alphaLock > 1 ? 's ont' : ' a'} été tracé${inv.alphaLock > 1 ? 's' : ''} sous Alpha Lock : en SVG l'encre s'étalera partout où sa géométrie va.`,
    )
  }
  if (inv.ecretes.length > 0) {
    av.push(`Écrêtage non représenté (calques ${inv.ecretes.join(', ')}) : ils sortiront entiers.`)
  }
  if (inv.boutsCoupes > 0) {
    av.push(`${nb(inv.boutsCoupes)} bout(s) de trait découpé(s) ressortiront ARRONDIS (le tranchage net est une opération de rendu).`)
  }
  const refus =
    traits === 0
      ? "Rien à exporter — aucune encre visible dans le document"
      : octets > BUDGET_OCTETS
        ? `Ce SVG ferait environ ${mo(octets)} (${nb(traits)} traits, ${nb(points)} points de tracé) — au-delà du budget de ${mo(BUDGET_OCTETS)}. Exporte « Vue actuelle » plutôt que tout le dessin, ou choisis le PNG.`
        : null
  const lecture = refus
    ? refus
    : `≈ ${mo(octets)} — ${nb(traits)} traits, ${nb(points)} points de tracé. Estimation à ${OCTETS_PAR_POINT} octets par point, mesurée au banc sur des documents de 1 000 et 8 000 traits ; un dessin fait très zoomé produit une spline plus fine, donc un fichier plus gros.`
  return { traits, points, octets, refus, avertissements: av, lecture }
}

/**
 * OCTETS PAR POINT D'ENTRÉE — le facteur du DEVIS, MESURÉ au banc et non
 * supposé : 149,9 puis 150,4 octets par point de la main, sur deux documents
 * d'un ordre de grandeur d'écart (1 000 et 8 000 traits, cf.
 * `docs/tests-vague7.md` § 7.6). Un coefficient qui ne bouge pas entre les deux
 * bouts du domaine est un coefficient utilisable (leçon n°58).
 *
 * C'EST LE POINT D'ENTRÉE, ET C'EST DÉLIBÉRÉ. Estimer sur les points de CONTOUR
 * serait plus juste — mais les compter demande de tessélliser tout le document,
 * mesuré à **300 ms sur 100 000 traits**, et le devis se recalcule à CHAQUE
 * changement de réglage du panneau. Un devis qui fige l'interface trois dixièmes
 * de seconde pour annoncer un chiffre est un mauvais échange : on estime sur ce
 * qu'on sait déjà (leçon n°74 — plafonner la grandeur qui pilote le coût, mais
 * la LIRE là où elle est gratuite).
 *
 * Domaine de la mesure, à citer avec le chiffre : tracés de semis à l'échelle
 * du cadre « tout le dessin » (finesse de spline 1,56 sub-point par point
 * d'entrée). Un document dessiné très zoomé produit une spline plus fine et
 * donc un fichier plus gros que le devis — la ligne de lecture dit « environ »
 * et nomme son hypothèse (leçon n°78).
 */
const OCTETS_PAR_POINT = 150

// ------------------------------------------------------------------ l'écriture

/**
 * Le contour d'UN trait : un disque par sub-point, un quad par sub-segment,
 * tous dans le MÊME sens de parcours (cf. l'en-tête). Rend la chaîne `d`.
 */
function cheminTrait(t: SvgTrait, dec: number): string {
  const n = t.x.length
  if (n === 0) return ''
  const p: string[] = []
  // Les DISQUES, en deux arcs. Le sens (`sweep-flag = 1`) est fixé une fois
  // pour toutes : c'est lui qui définit le sens de référence auquel les quads
  // s'alignent.
  for (let i = 0; i < n; i++) {
    const r = t.r[i]!
    if (!(r > 0)) continue
    const cx = t.x[i]!
    const cy = t.y[i]!
    const d = num(r * 2, dec)
    p.push(
      `M${num(cx - r, dec)} ${num(cy, dec)}a${num(r, dec)} ${num(r, dec)} 0 1 1 ${d} 0a${num(r, dec)} ${num(r, dec)} 0 1 1 -${d} 0Z`,
    )
  }
  // Les QUADS, réorientés par leur AIRE SIGNÉE pour tomber dans le même sens
  // que les disques. Un quad à l'envers ne ferait pas « un peu moins bien » :
  // il PERCERAIT un trou à chaque intersection avec son disque (nonzero, +1−1).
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
    const ax = x0 + nx * r0
    const ay = y0 + ny * r0
    const bx = x1 + nx * r1
    const by = y1 + ny * r1
    const cx = x1 - nx * r1
    const cy = y1 - ny * r1
    const ex = x0 - nx * r0
    const ey = y0 - ny * r0
    // Aire signée (lacet) : positive = même sens que l'arc `sweep-flag = 1`
    // dans un repère à Y VERS LE BAS, celui du SVG.
    const aire =
      ax * by - bx * ay + (bx * cy - cx * by) + (cx * ey - ex * cy) + (ex * ay - ax * ey)
    const q =
      aire >= 0
        ? [ax, ay, bx, by, cx, cy, ex, ey]
        : [ax, ay, ex, ey, cx, cy, bx, by]
    p.push(
      `M${num(q[0]!, dec)} ${num(q[1]!, dec)}L${num(q[2]!, dec)} ${num(q[3]!, dec)}L${num(q[4]!, dec)} ${num(q[5]!, dec)}L${num(q[6]!, dec)} ${num(q[7]!, dec)}Z`,
    )
  }
  return p.join('')
}

/**
 * Décimales du chemin d'un trait. Les coordonnées sont en px de DESSIN et le
 * `transform` les multiplie par `k` : c'est donc `k` qui décide combien de
 * décimales valent un dixième d'unité SVG. Deux unités différentes de part et
 * d'autre d'un même arrondi, c'est la leçon n°50 — on convertit avant d'arrondir.
 */
function decimalesPour(k: number): number {
  if (!(k > 0) || !Number.isFinite(k)) return 2
  const d = Math.ceil(Math.log10(1 / (0.1 * k)))
  return Math.max(0, Math.min(4, d))
}

export function ecrireSvg(src: SvgSource): string {
  const t0: string[] = []
  t0.push(
    `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(src.w, 2)} ${num(src.h, 2)}" width="${num(src.w, 2)}" height="${num(src.h, 2)}">\n`,
  )
  // Ce que le fichier NE DIT PAS se lit DANS le fichier : quelqu'un qui le
  // rouvre dans six mois n'aura pas le bandeau d'avertissement sous les yeux.
  const plan = planifierSvg(src.inventaire)
  if (plan.avertissements.length > 0) {
    t0.push(`<!--\n  Encre Infinie — export SVG. Ce que ce format ne peut pas porter :\n`)
    for (const a of plan.avertissements) t0.push(`  - ${a.replace(/--/g, '—')}\n`)
    t0.push(`-->\n`)
  }
  if (src.fond !== null) {
    t0.push(`<rect x="0" y="0" width="${num(src.w, 2)}" height="${num(src.h, 2)}" fill="${echapper(src.fond)}"/>\n`)
  }
  for (const c of src.calques) {
    if (c.traits.length === 0) continue
    const attrs: string[] = [`data-nom="${echapper(c.nom)}"`]
    if (c.opacite < 1) attrs.push(`opacity="${num(c.opacite, 3)}"`)
    // Les 16 du jeu W3C passent tels quels ; les 10 autres sont déjà retombés à
    // `normal` côté appelant, qui les a NOMMÉS dans les avertissements.
    if (c.blend !== 'normal' && BLENDS_SVG.has(c.blend)) {
      attrs.push(`style="mix-blend-mode:${c.blend}"`)
    }
    t0.push(`<g ${attrs.join(' ')}>\n`)
    for (const t of c.traits) {
      const dec = decimalesPour(t.k)
      const d = cheminTrait(t, dec)
      if (d.length === 0) continue
      const tr =
        t.deg === 0
          ? `translate(${num(t.tx, 2)} ${num(t.ty, 2)}) scale(${num(t.k, 6)})`
          : `translate(${num(t.tx, 2)} ${num(t.ty, 2)}) rotate(${num(t.deg, 4)}) scale(${num(t.k, 6)})`
      const op = t.alpha < 1 ? ` fill-opacity="${num(t.alpha, 3)}"` : ''
      t0.push(`<path transform="${tr}" fill="${echapper(t.couleur)}"${op} fill-rule="nonzero" d="${d}"/>\n`)
    }
    t0.push(`</g>\n`)
  }
  t0.push(`</svg>\n`)
  return t0.join('')
}

/**
 * AUTO-TEST du sens de parcours (leçon n°75, temps 1 : une garde se prouve en
 * ayant vu la sonde dire « défaut »). Il échantillonne l'arc du disque et le
 * quad, et compare leurs aires signées : elles DOIVENT avoir le même signe,
 * sinon l'union nonzero se creuse. Lisible par le banc — le raisonnement sur le
 * `sweep-flag` ne vaut pas une mesure.
 */
export function svgSensSelfTest(): { disque: number; quad: number; memeSens: boolean } {
  // Le disque tel qu'il est écrit : (cx−r, cy) → arc sweep 1 → (cx+r, cy) →
  // arc sweep 1 → retour. Échantillonné en suivant la définition SVG d'un arc
  // « sweep-flag = 1 » : angle CROISSANT dans le repère du fichier (Y en bas).
  let aireD = 0
  const N = 720
  for (let i = 0; i < N; i++) {
    const a0 = Math.PI + (i / N) * Math.PI * 2
    const a1 = Math.PI + ((i + 1) / N) * Math.PI * 2
    const x0 = Math.cos(a0)
    const y0 = Math.sin(a0)
    const x1 = Math.cos(a1)
    const y1 = Math.sin(a1)
    aireD += x0 * y1 - x1 * y0
  }
  // Le quad tel que `cheminTrait` l'émet APRÈS réorientation, sur un segment
  // horizontal de rayon 1.
  const q = [0, 1, 1, 1, 1, -1, 0, -1]
  let aireQ = 0
  for (let i = 0; i < 4; i++) {
    const x0 = q[i * 2]!
    const y0 = q[i * 2 + 1]!
    const x1 = q[((i + 1) % 4) * 2]!
    const y1 = q[((i + 1) % 4) * 2 + 1]!
    aireQ += x0 * y1 - x1 * y0
  }
  if (aireQ < 0) aireQ = -aireQ // c'est la réorientation que fait `cheminTrait`
  return { disque: +aireD.toFixed(4), quad: aireQ, memeSens: aireD > 0 === aireQ > 0 }
}
