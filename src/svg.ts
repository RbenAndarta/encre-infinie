import type { BlendKind } from './layers'
import {
  decimalesPour,
  emettreContour,
  num,
  planifierVectoriel,
  type CalqueVectoriel,
  type InventaireVectoriel,
  type PlanVectoriel,
  type TraitVectoriel,
} from './vectoriel'

/**
 * VAGUE 7, TRANCHE 6 — EXPORT SVG (docs/vague7-tranches.md rangée 7.6,
 * murs n°3 et n°4).
 *
 * C'est le format le moins cher de la vague, et pour une raison de fond : notre
 * géométrie est DÉJÀ vectorielle. Le moteur ne rasterise pas un trait, il
 * l'assemble — une ligne centrale lissée et un rayon par sub-point. Un SVG
 * n'est donc pas une conversion, c'est une autre façon d'écrire la même chose.
 *
 * CE MODULE N'EST PLUS QU'UNE SYNTAXE. Depuis la 7.7, tout ce que les deux
 * formats vectoriels ont en commun — le contour d'un trait, le sens de
 * parcours, le devis, les avertissements des murs n°3 et n°4 — vit dans
 * `vectoriel.ts`. Deux producteurs de contours auraient divergé au premier
 * correctif appliqué à un seul (leçon n°66). Ce qui reste ici est ce qui est
 * PROPRE au SVG : des arcs `a`, des `<g>`, et `mix-blend-mode`.
 *
 * Le contour lui-même vient de `centerlineFor`, c'est-à-dire des DEUX MÊMES
 * passes que la tessellation GPU exécute avant d'émettre ses triangles.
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

/**
 * OCTETS PAR POINT D'ENTRÉE — le facteur du DEVIS, MESURÉ au banc et non
 * supposé : 149,9 puis 150,4 octets par point de la main, sur deux documents
 * d'un ordre de grandeur d'écart (1 000 et 8 000 traits, cf.
 * `docs/tests-vague7.md` § 7.6). Un coefficient qui ne bouge pas entre les deux
 * bouts du domaine est un coefficient utilisable (leçon n°58).
 *
 * C'EST LE POINT D'ENTRÉE, ET C'EST DÉLIBÉRÉ. Estimer sur les points de CONTOUR
 * serait plus juste — mais les compter demande de tessélliser tout le document,
 * mesuré à 300 ms sur 100 000 traits, et le devis se recalcule à CHAQUE
 * changement de réglage du panneau (leçon n°74 : lire la grandeur là où elle
 * est gratuite).
 */
const OCTETS_PAR_POINT = 150

export interface SvgSource {
  /** Cadre, en unités SVG : `viewBox="0 0 w h"`. */
  w: number
  h: number
  /** Fond opaque, ou `null` pour un SVG transparent. */
  fond: string | null
  calques: CalqueVectoriel[]
  /** Le même inventaire sert au devis AVANT et à l'en-tête du fichier APRÈS :
   * un seul jeu de comptes, donc pas deux vérités. */
  inventaire: InventaireVectoriel
}

const echapper = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function planifierSvg(inv: InventaireVectoriel): PlanVectoriel {
  return planifierVectoriel(inv, {
    nom: 'SVG',
    octetsParPoint: OCTETS_PAR_POINT,
    budget: BUDGET_OCTETS,
    hypothese: `Estimation à ${OCTETS_PAR_POINT} octets par point, mesurée au banc sur des documents de 1 000 et 8 000 traits ; un dessin fait très zoomé produit une spline plus fine, donc un fichier plus gros.`,
    sortie: 'Exporte « Vue actuelle » plutôt que tout le dessin, ou choisis le PNG.',
  })
}

/** Le contour d'UN trait, en syntaxe SVG. Les disques sont de VRAIS arcs (`a`)
 * — ils restent donc parfaits à tout zoom dans un éditeur vectoriel, là où la
 * ligne centrale, elle, garde la finesse du cadre exporté. */
function cheminTrait(t: TraitVectoriel, dec: number): string {
  const p: string[] = []
  emettreContour(t, {
    disque(cx, cy, r) {
      const d = num(r * 2, dec)
      const rr = num(r, dec)
      // Deux demi-arcs, `sweep-flag = 1` : angles croissants dans le repère du
      // fichier (Y en bas). C'est le sens de référence auquel `emettreContour`
      // aligne les quads.
      p.push(`M${num(cx - r, dec)} ${num(cy, dec)}a${rr} ${rr} 0 1 1 ${d} 0a${rr} ${rr} 0 1 1 -${d} 0Z`)
    },
    quad(ax, ay, bx, by, cx, cy, dx, dy) {
      p.push(
        `M${num(ax, dec)} ${num(ay, dec)}L${num(bx, dec)} ${num(by, dec)}L${num(cx, dec)} ${num(cy, dec)}L${num(dx, dec)} ${num(dy, dec)}Z`,
      )
    },
    // Un bout TRANCHÉ (B58) : disque ou quad coupé par le plan, déjà orienté.
    polygone(xs, ys, n) {
      let d = `M${num(xs[0]!, dec)} ${num(ys[0]!, dec)}`
      for (let k = 1; k < n; k++) d += `L${num(xs[k]!, dec)} ${num(ys[k]!, dec)}`
      p.push(`${d}Z`)
    },
  })
  return p.join('')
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
 * sinon l'union non nulle se creuse. Le raisonnement sur le `sweep-flag` ne
 * vaut pas une mesure.
 */
export function svgSensSelfTest(): { disque: number; quad: number; memeSens: boolean } {
  let aireD = 0
  const N = 720
  for (let i = 0; i < N; i++) {
    const a0 = Math.PI + (i / N) * Math.PI * 2
    const a1 = Math.PI + ((i + 1) / N) * Math.PI * 2
    aireD += Math.cos(a0) * Math.sin(a1) - Math.cos(a1) * Math.sin(a0)
  }
  // Le quad tel que `emettreContour` l'émet APRÈS réorientation, sur un segment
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
  if (aireQ < 0) aireQ = -aireQ
  return { disque: +aireD.toFixed(4), quad: aireQ, memeSens: aireD > 0 === aireQ > 0 }
}
