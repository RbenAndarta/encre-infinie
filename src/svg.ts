import type { BlendKind } from './layers'
import {
  decimalesPour,
  emettreAplat,
  emettreContour,
  emettreRegion,
  estAplatVectoriel,
  estImageVectorielle,
  num,
  planifierVectoriel,
  sabotageAplatsExport,
  type AplatVectoriel,
  type CalqueVectoriel,
  type ImageVectorielle,
  type InventaireVectoriel,
  type PhotoVectorielle,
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

/**
 * OCTETS PAR SOMMET D'APLAT (ColorDrop T8a) — MESURÉ au banc (`banc:aplat-export`
 * D : trois aplats de 1 500 sommets à bord irrégulier, à ×1, une décimale) :
 * 53 052 octets de fichier pour 4 500 sommets, soit 11,7 par sommet une fois
 * l'en-tête ôté — `L` puis deux nombres de la taille de la page. Pondéré par les
 * décimales comme les points des traits (`poidsDecimales`).
 */
const OCTETS_PAR_SOMMET = 12

export interface SvgSource {
  /** Cadre, en unités SVG : `viewBox="0 0 w h"`. */
  w: number
  h: number
  /** Fond opaque, ou `null` pour un SVG transparent. */
  fond: string | null
  calques: CalqueVectoriel[]
  /** Les OCTETS des photos (calque-image T7b), une définition par empreinte (ou
   * par déformation) : écrits UNE fois dans `<defs>`, posés par `<use>` autant
   * de fois que la photo revient (décision du lead, § 9-4). */
  photos?: PhotoVectorielle[]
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
    octetsParSommet: OCTETS_PAR_SOMMET,
    budget: BUDGET_OCTETS,
    hypothese: `Estimation à ${OCTETS_PAR_POINT} octets par point, mesurée au banc sur des documents de 1 000 et 8 000 traits ; un dessin fait très zoomé produit une spline plus fine, donc un fichier plus gros.`,
    sortie: 'Exportez « Vue actuelle » plutôt que tout le dessin, ou choisissez le PNG.',
  })
}

/** Le contour d'UN trait, en syntaxe SVG. Les disques sont de VRAIS arcs (`a`)
 * — ils restent donc parfaits à tout zoom dans un éditeur vectoriel, là où la
 * ligne centrale, elle, garde la finesse du cadre exporté. */
function cheminTrait(t: TraitVectoriel, dec: number): string {
  const p: string[] = []
  emettreContour(t, {
    disque(cx, cy, r) {
      // Le rayon s'arrondit UNE fois, et la corde vaut EXACTEMENT son double
      // (doubler un binaire est exact). Arrondis séparément, `r` et `2r`
      // donnaient une corde plus COURTE que le diamètre une fois sur quatre ;
      // sous `large-arc = 1`, chaque demi-arc DÉBORDAIT alors du cercle —
      // jusqu'à 1,47 unité, 7 % du rayon, de chaque côté : le trait sortait
      // FESTONNÉ dès qu'on zoomait dans le fichier (mesuré le 14/10).
      const rr = num(r, dec)
      const d = num(2 * Number(rr), dec)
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

/** La ligne `<path>` d'UN trait, ou `''` s'il n'a rien à écrire — la même pour
 * le fichier (`ecrireSvg`) et pour le devis (`octetsTraitSvg`). `ids` : le compteur
 * des `<clipPath>` du FICHIER (uniques) ; le devis en passe un représentatif. */
function ligneTrait(t: TraitVectoriel, ids: { n: number }): string {
  const dec = decimalesPour(t.k)
  const d = cheminTrait(t, dec)
  if (d.length === 0) return ''
  const op = t.alpha < 1 ? ` fill-opacity="${num(t.alpha, 3)}"` : ''
  if (t.region === undefined) return `<path transform="${transformSvg(t)}" fill="${echapper(t.couleur)}"${op} fill-rule="nonzero" d="${d}"/>\n`
  /**
   * UN MORCEAU DE COUPE EXACTE (tranche 4-export) : le trait parent ÉCRÊTÉ par sa
   * région, un `<clipPath>` PAIR-IMPAIR par maillon, appliqués par des `<g>` IMBRIQUÉS
   * (l'intersection). Le placement est porté par le `<g>` EXTÉRIEUR, et les groupes
   * d'écrêtage n'ont pas de `transform` à eux : en `userSpaceOnUse`, le contour se lit
   * dans le repère de la ligne même — les px de dessin du trait, sans ambiguïté sur la
   * place du `transform` de l'élément écrêté.
   */
  const clips: string[] = []
  const noms: string[] = []
  let c = ''
  const visible = emettreRegion(t, {
    debut(x, y) { c += `M${num(x, dec)} ${num(y, dec)}` },
    point(x, y) { c += `L${num(x, dec)} ${num(y, dec)}` },
    fermer() { c += 'Z' },
    maillon() {
      const id = `r${ids.n++}`
      noms.push(id)
      clips.push(`<clipPath id="${id}"><path clip-rule="evenodd" d="${c}"/></clipPath>`)
      c = ''
    },
  })
  if (!visible) return ''
  const ouvre = noms.map((id) => `<g clip-path="url(#${id})">`).join('')
  const ferme = '</g>'.repeat(noms.length)
  return `<g transform="${transformSvg(t)}">${clips.join('')}${ouvre}<path fill="${echapper(t.couleur)}"${op} fill-rule="nonzero" d="${d}"/>${ferme}</g>\n`
}

/** Le placement d'un trait ou d'un aplat : `translate · rotate · scale`. */
function transformSvg(t: { tx: number; ty: number; deg: number; k: number }): string {
  return t.deg === 0
    ? `translate(${num(t.tx, 2)} ${num(t.ty, 2)}) scale(${num(t.k, 6)})`
    : `translate(${num(t.tx, 2)} ${num(t.ty, 2)}) rotate(${num(t.deg, 4)}) scale(${num(t.k, 6)})`
}

/** La ligne `<path>` d'UN aplat (ColorDrop T8a) : un sous-chemin par anneau,
 * PAIR-IMPAIR — les trous se creusent quel que soit leur sens. `''` s'il n'a
 * aucun anneau à écrire. */
function ligneAplat(a: AplatVectoriel): string {
  const dec = decimalesPour(a.k)
  let d = ''
  const n = emettreAplat(a, {
    debut(x, y) { d += `M${num(x, dec)} ${num(y, dec)}` },
    point(x, y) { d += `L${num(x, dec)} ${num(y, dec)}` },
    fermer() { d += 'Z' },
  })
  if (n === 0) return ''
  const op = a.alpha < 1 ? ` fill-opacity="${num(a.alpha, 3)}"` : ''
  const regle = sabotageAplatsExport.nonzero ? 'nonzero' : 'evenodd'
  return `<path transform="${transformSvg(a)}" fill="${echapper(a.couleur)}"${op} fill-rule="${regle}" d="${d}"/>\n`
}

/** Les octets EXACTS d'un trait dans le SVG (B59-bis : le devis des traits
 * écrits à la fenêtre). Le fichier est en ASCII, sauf la couleur échappée. */
export function octetsTraitSvg(t: TraitVectoriel): number {
  // Les ids des `<clipPath>` d'un morceau de coupe exacte comptés à SIX chiffres
  // (garde 4-export, mineur 1) : le fichier numérote au fil de ses morceaux, pas
  // depuis `r0` — un majorant jusqu'à 900 000 maillons par fichier.
  return new TextEncoder().encode(ligneTrait(t, { n: 1e5 })).length
}

/**
 * UNE PHOTO POSÉE (calque-image T7b) : un `<use>` de sa définition, par la
 * matrice affine qui envoie le pixel de ses octets dans l'unité du fichier — six
 * nombres f64, la partie linéaire à 8 décimales, la translation à 4 : l'erreur
 * reste sous le millième d'unité de sortie pour une photo de 10⁴ px de côté.
 */
function lignePhoto(p: ImageVectorielle, filtres: Map<string, string>): string {
  const m = p.mat
  const style = p.net ? ' style="image-rendering:pixelated"' : ''
  const f = p.couleur === undefined ? undefined : filtres.get(valeursCouleur(p.couleur))
  const filtre = f === undefined ? '' : ` filter="url(#${f})"`
  return `<use xlink:href="#${p.ref}" transform="matrix(${num(m[0], 8)} ${num(m[1], 8)} ${num(m[2], 8)} ${num(m[3], 8)} ${num(m[4], 4)} ${num(m[5], 4)})"${style}${filtre}/>\n`
}

/** Les `values` d'un `feColorMatrix` (image-T8a) — aussi la clef de partage du filtre. */
function valeursCouleur(m: readonly number[]): string {
  return m.map((v) => num(v, 6)).join(' ')
}

export function ecrireSvg(src: SvgSource): string {
  return ecrireSvgMorceaux(src).join('')
}

/**
 * LE FICHIER EN MORCEAUX (garde T7b-1, pic mémoire) : avec des photos, la chaîne
 * jointe doublerait leurs dizaines de Mo de base64 — l'écrivain les passe tels
 * quels à `new Blob([...morceaux])`.
 */
export function ecrireSvgMorceaux(src: SvgSource): string[] {
  const t0: string[] = []
  const photos = src.photos ?? []
  const filtres = new Map<string, string>()
  // `xlink:href` (et son espace de noms) plutôt que le `href` nu de SVG 2 : les
  // éditeurs vectoriels qui ouvriront le fichier ne lisent pas tous le second.
  // L'espace de noms seulement AVEC des photos : un fichier sans photo reste
  // identique à l'octet à celui d'avant T7b.
  const xlink = photos.length > 0 ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : ''
  t0.push(
    `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg"${xlink} viewBox="0 0 ${num(src.w, 2)} ${num(src.h, 2)}" width="${num(src.w, 2)}" height="${num(src.h, 2)}">\n`,
  )
  // Ce que le fichier NE DIT PAS se lit DANS le fichier : quelqu'un qui le
  // rouvre dans six mois n'aura pas le bandeau d'avertissement sous les yeux.
  const plan = planifierSvg(src.inventaire)
  if (plan.avertissements.length > 0) {
    t0.push(`<!--\n  Encre Infinie — export SVG. Ce que ce format ne peut pas porter :\n`)
    for (const a of plan.avertissements) t0.push(`  - ${a.replace(/--/g, '—')}\n`)
    t0.push(`-->\n`)
  }
  if (photos.length > 0) {
    // Les définitions, UNE fois chacune : les octets d'ORIGINE (JPEG à
    // l'orientation remise à 1, PNG) ou transcodés / rastérisés. `width` et
    // `height` sont ceux des OCTETS, `preserveAspectRatio="none"` : c'est la
    // matrice du `<use>` qui place, oriente et déforme — rien d'autre.
    t0.push('<defs>\n')
    for (const p of photos) {
      t0.push(
        `<image id="${p.ref}" width="${p.lw}" height="${p.lh}" preserveAspectRatio="none" xlink:href="${p.dataUrl}"/>\n`,
      )
    }
    // DÉSATURER / ATTÉNUER (image-T8a) : un filtre par matrice distincte, en sRGB
    // (`color-interpolation-filters` vaut `linearRGB` par défaut : la luminance y
    // serait calculée sur des valeurs linéarisées, l'écran ne le fait pas).
    for (const c of src.calques) {
      for (const t of c.traits) {
        if (!estImageVectorielle(t) || t.couleur === undefined) continue
        const v = valeursCouleur(t.couleur)
        if (filtres.has(v)) continue
        const id = `c${filtres.size}`
        filtres.set(v, id)
        t0.push(`<filter id="${id}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${v}"/></filter>\n`)
      }
    }
    t0.push('</defs>\n')
  }
  if (src.fond !== null) {
    t0.push(`<rect x="0" y="0" width="${num(src.w, 2)}" height="${num(src.h, 2)}" fill="${echapper(src.fond)}"/>\n`)
  }
  // Les `<clipPath>` des morceaux de coupe exacte : un compteur pour tout le fichier.
  const ids = { n: 0 }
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
      if (estImageVectorielle(t)) {
        t0.push(lignePhoto(t, filtres))
        continue
      }
      if (estAplatVectoriel(t)) {
        const l = ligneAplat(t)
        if (l !== '') t0.push(l)
        continue
      }
      const l = ligneTrait(t, ids)
      if (l !== '') t0.push(l)
    }
    t0.push(`</g>\n`)
  }
  t0.push(`</svg>\n`)
  return t0
}

/**
 * AUTO-TEST du sens de parcours (leçon n°75, temps 1 : une garde se prouve en
 * ayant vu la sonde dire « défaut »). Il fait émettre UN trait — un disque, un
 * quad, un second disque — par `cheminTrait`, l'émetteur même du fichier, puis
 * fait REMPLIR ce chemin par le navigateur (`Path2D`, règle NON NULLE) et lit
 * deux points :
 *  - `dedans` : sous le disque de départ ET sous le quad — rempli seulement si
 *    les deux tournent dans le MÊME sens (+1 +1) ; à l'envers, +1 −1 = 0, papier ;
 *  - `temoin` : sous le quad SEUL — rempli dans les deux cas (la prémisse : le
 *    chemin est bien lu, le point bien placé).
 *
 * LA VERSION D'AVANT ÉTAIT TAUTOLOGIQUE : elle échantillonnait un cercle ÉCRIT
 * dans le test et un quad recopié, sans jamais lire ce que le fichier émet — elle
 * aurait dit « même sens » d'un émetteur faux (constat du 14/10, PDF en
 * lentilles). `saboter` RETOURNE les `sweep-flag` du chemin émis : le test doit
 * alors répondre `memeSens: false`.
 */
export function svgSensSelfTest(saboter = false): { dedans: boolean; temoin: boolean; memeSens: boolean; chemin: string } {
  const t: TraitVectoriel = {
    x: Float64Array.of(0, 10),
    y: Float64Array.of(0, 0),
    r: Float64Array.of(5, 5),
    tx: 0, ty: 0, deg: 0, k: 1, couleur: '#000000', alpha: 1,
  }
  const brut = cheminTrait(t, 2)
  const chemin = saboter ? brut.replace(/ 0 1 1 /g, ' 0 1 0 ') : brut
  if (typeof Path2D === 'undefined' || typeof OffscreenCanvas === 'undefined') {
    return { dedans: false, temoin: false, memeSens: false, chemin }
  }
  const g = new OffscreenCanvas(1, 1).getContext('2d')
  if (g === null) return { dedans: false, temoin: false, memeSens: false, chemin }
  const p = new Path2D(chemin)
  // (2, 1) : à 2,2 du centre du disque de départ (rayon 5), dans le quad, à 8,1
  // du second disque. (5, 4,5) : dans le quad, à 6,7 des deux centres.
  const dedans = g.isPointInPath(p, 2, 1, 'nonzero')
  const temoin = g.isPointInPath(p, 5, 4.5, 'nonzero')
  return { dedans, temoin, memeSens: dedans && temoin, chemin }
}
