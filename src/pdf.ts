import type { BlendKind } from './layers'
import {
  decimalesPour,
  emettreAplat,
  emettreContour,
  emettreRegion,
  estAplatVectoriel,
  estImageVectorielle,
  nb,
  num,
  octetsEstimes,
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
import { composerAffine } from './images/orientation'

/**
 * VAGUE 7, TRANCHE 7 — PDF VECTORIEL, PÉRIMÈTRE A (docs/vague7-tranches.md
 * rangée 7.7). Le chantier que `CLAUDE.md` annonce depuis l'étape 6.
 *
 * PÉRIMÈTRE A, tel que le plan le borne : **une page, un cadre, les traits non
 * gommés en chemins remplis, un alpha constant par trait, les calques aplatis
 * dans l'ordre**. Le périmètre B — la gomme rendue par géométrie booléenne —
 * est un mur nommé (n°3, famille Clipper2), pas un oubli.
 *
 * ─────────────────────── ÉCRIT À LA MAIN, ET POURQUOI ───────────────────────
 *
 * Aucune dépendance : le projet n'en a que deux (Pixi, perfect-freehand) et le
 * conteneur `.encre` de la 7.2 a déjà été roulé à la main. Un PDF de périmètre A
 * est un format d'objets numérotés avec une table d'offsets — c'est du travail
 * d'octets, pas d'algorithme, et la table est justement ce que le banc vérifie.
 *
 * ────────────────────── CE QUE LE PDF PARTAGE AVEC LE SVG ────────────────────
 *
 * Tout, sauf la syntaxe. Le contour d'un trait, le sens de parcours, le devis
 * et les avertissements viennent de `vectoriel.ts` — et c'est la condition pour
 * que les deux fichiers montrent la même image. Ce qui diffère tient en trois
 * points, tous conséquences du format :
 *
 *  1. **Pas d'opérateur d'ARC.** Un disque s'écrit en quatre courbes de Bézier
 *     cubiques (constante de cercle κ = 0,5522847498), erreur maximale au rayon
 *     ~0,027 % — invisible, et c'est l'approximation universelle des dessinateurs
 *     PDF. Le SVG, lui, garde de vrais arcs.
 *  2. **Y VERS LE HAUT.** L'origine PDF est en bas à gauche. Plutôt que
 *     d'inverser chaque coordonnée — et de se tromper une fois sur deux —, on
 *     pose UN retournement en tête du flux : tout ce qui suit s'écrit alors dans
 *     le même repère que le SVG, matrice de trait comprise.
 *  3. **La règle non nulle est le DÉFAUT** de l'opérateur `f` (`f*` demanderait
 *     la règle pair-impair). L'union offerte au rasterizer marche donc telle
 *     quelle, avec exactement la même condition d'orientation.
 */

/**
 * Les 16 modes du jeu W3C, dans l'orthographe du PDF (`/BM`). Ce sont les mêmes
 * que ceux du SVG — le mur n°4 note que c'est le même chiffre pour les deux
 * formats, ce qui simplifie la règle : ces 16 passent, les 10 modes maison
 * retombent en Normal avec leurs calques NOMMÉS.
 */
const BLENDS_PDF: Readonly<Partial<Record<BlendKind, string>>> = {
  multiply: 'Multiply',
  screen: 'Screen',
  overlay: 'Overlay',
  darken: 'Darken',
  lighten: 'Lighten',
  'color-dodge': 'ColorDodge',
  'color-burn': 'ColorBurn',
  'hard-light': 'HardLight',
  'soft-light': 'SoftLight',
  difference: 'Difference',
  exclusion: 'Exclusion',
  hue: 'Hue',
  saturation: 'Saturation',
  color: 'Color',
  luminosity: 'Luminosity',
}

export function blendPdf(b: BlendKind): string | null {
  return BLENDS_PDF[b] ?? null
}

/** Le jeu transposable, pour l'inventaire (`normal` compris : il n'a pas
 * d'entrée `/BM` mais il n'est pas perdu pour autant). */
export const BLENDS_PDF_CONNUS: ReadonlySet<BlendKind> = new Set<BlendKind>([
  'normal',
  ...(Object.keys(BLENDS_PDF) as BlendKind[]),
])

/**
 * BUDGET, en octets de FICHIER. 24 Mo — et le chiffre vient d'une mesure, pas
 * d'une intuition : sur le semis de banc, 100 000 points de tracé produisent
 * 10,2 Mo de fichier en **2,3 secondes** de génération (§ 7.7 du dossier). 24 Mo
 * valent donc environ 235 000 points, soit ~5 s d'attente — le point où le prix
 * cesse d'être une gêne pour devenir un abandon.
 *
 * C'EST LE TEMPS QUI BORNE, PAS LA TAILLE, et c'est pour ça que la ligne de
 * lecture affiche les deux. Le plan tablait sur 40 à 60 Mo pour 100 000 traits ;
 * mesuré, c'est 127 Mo et une demi-minute — l'estimation du cadrage était
 * optimiste d'un facteur deux, et le budget est réglé sur la mesure.
 *
 * Au-delà : refus chiffré, et on plaide ce que le plan plaide — **un cadre, une
 * page**, jamais « tout le dessin » par réflexe.
 */
const BUDGET_OCTETS = 24 * 1024 * 1024

/**
 * OCTETS DE FICHIER PAR POINT D'ENTRÉE. MESURÉ au banc sur TROIS documents d'un
 * facteur 100 d'écart — 101,7 / 101,9 / 101,8 octets par point de la main à
 * 1 000, 8 000 et 100 000 traits. Une stabilité pareille sur deux ordres de
 * grandeur est ce qui rend un coefficient utilisable (leçon n°58).
 *
 * PREMIÈRE VALEUR ÉCRITE, ET FAUSSE : 88, choisie « au jugé » en comparant la
 * syntaxe PDF à la syntaxe SVG. Le flux BRUT vaut en réalité ~309 octets par
 * point et se comprime d'un facteur 3,03 — le devis sous-estimait donc de 3,5×
 * avant compression, et n'était juste sur le fichier que par accident. Un
 * facteur de format ne se déduit pas d'un autre format : il se mesure.
 */
const OCTETS_PAR_POINT = 102

/**
 * OCTETS PAR SOMMET D'APLAT (ColorDrop T8a), dans le fichier COMPRESSÉ — MESURÉ
 * au banc (`banc:aplat-export` D : trois aplats de 1 500 sommets à bord
 * irrégulier, à ×1) : 19 829 octets de fichier pour 4 500 sommets, soit 4,2 par
 * sommet une fois l'en-tête ôté (~30 octets bruts `x y l`, comprimés ~7×). La
 * première valeur, 7, écrite « au jugé », surestimait le fichier de 59 % —
 * un coefficient se mesure (cf. `OCTETS_PAR_POINT`).
 */
const OCTETS_PAR_SOMMET = 4.2

/**
 * LA COMPRESSION DU FLUX, celle du même calibrage : 309 octets de flux BRUT par
 * point, ÷ 3,03 = les 102 octets de FICHIER ci-dessus. Le devis d'un trait compté
 * exactement (`octetsTraitPdf`, B59-bis et B59-quater) la reprend : sans elle,
 * il comptait le flux brut, ~×3 le fichier, et sautait d'autant au passage de
 * k = 1 (le coefficient, déjà en octets compressés) à k > 1 (le compte exact) —
 * un PDF de 8 à 24 Mo vu zoomé était REFUSÉ à tort. Une estimation du fichier,
 * plus un majorant : mesuré à ×0,9-1,15 du fichier compressé (`banc:export-zoom`
 * K et L), dans la même grandeur que le coefficient.
 */
const COMPRESSION_FLUX = 3.03

/** MILLISECONDES DE GÉNÉRATION PAR POINT, mesurées : 2 306 ms pour 100 227
 * points. C'est le coût que la main SENT, et il est affiché à côté de la taille
 * — un devis qui ne parle que d'octets tait la moitié du prix. */
const MS_PAR_POINT = 0.023

/** Constante de cercle : longueur des poignées de Bézier pour approcher un
 * quart de cercle. `4/3 · (√2 − 1)`. */
const KAPPA = 0.5522847498307936

/** Côté maximal d'une page PDF, en points (200 pouces). Au-delà, l'unité de
 * dessin ne peut plus valoir un point : on met le cadre à l'échelle et on
 * ANNONCE le rapport obtenu, plutôt que d'écrire une page que le format
 * n'admet pas. */
const COTE_MAX_PT = 14400

export interface PdfSource {
  /** Cadre, en unités de dessin (repère à Y vers le bas, comme le SVG). */
  w: number
  h: number
  fond: string | null
  calques: CalqueVectoriel[]
  inventaire: InventaireVectoriel
  /** Ce que le fichier dira de lui-même. */
  titre: string
  build: string
  /** Les PHOTOS préparées (calque-image T7b-2), une par référence — chacune
   * devient UN XObject image, partagé par toutes ses occurrences. */
  photos?: PhotoVectorielle[]
}

// ------------------------------------------------------------------ le devis

export function planifierPdf(inv: InventaireVectoriel, w: number, h: number): PlanVectoriel {
  const s = echellePage(w, h)
  const pw = w * s
  const ph = h * s
  const dpi = 72 / s
  const plan = planifierVectoriel(inv, {
    nom: 'PDF',
    octetsParPoint: OCTETS_PAR_POINT,
    octetsParSommet: OCTETS_PAR_SOMMET,
    budget: BUDGET_OCTETS,
    // Le chiffre DIT ses hypothèses (leçon n°78) : à quelle échelle la page est
    // posée, et donc à quelle définition le dessin y est gravé.
    hypothese:
      `≈ ${num(inv.pointsBruts * MS_PAR_POINT / 1000, 1)} s de génération. Page ${num(pw, 0)} × ${num(ph, 0)} pt (${num((pw / 72) * 2.54, 1)} × ${num((ph / 72) * 2.54, 1)} cm à ${num(dpi, 0)} dpi). Estimations mesurées au banc à ${OCTETS_PAR_POINT} octets et ${MS_PAR_POINT} ms par point, sur des documents de 1 000 à 100 000 traits.` +
      ((inv.photos ?? 0) > 0 ? ' Photos : les JPEG à leur taille d’origine ; les autres en pixels dégonflés, estimés sans décoder (le fichier juge sur les octets réels).' : ''),
    sortie: 'Exportez « Vue actuelle » plutôt que tout le dessin — un cadre, une page.',
  })
  if (plan.refus === null && s < 1) {
    plan.avertissements.push(
      `Cadre plus grand qu'une page PDF (${nb(COTE_MAX_PT)} pt de côté au maximum) : le dessin est mis à l'échelle ${num(s, 4)}, soit ${num(dpi, 0)} dpi.`,
    )
  }
  return plan
}

/** Le devis dépasse-t-il le budget ? — la règle qui décide la RÉDUCTION des
 * photos non JPEG (T7b-2, décision du lead) : jamais tant que le fichier tient. */
export function pdfDepasseBudget(inv: InventaireVectoriel): boolean {
  if (sabotageBudgetSansAplats) return inv.pointsPonderes * OCTETS_PAR_POINT + inv.octetsFenetre + (inv.photosOctets ?? 0) > BUDGET_OCTETS
  return octetsEstimes(inv, { octetsParPoint: OCTETS_PAR_POINT, octetsParSommet: OCTETS_PAR_SOMMET }) > BUDGET_OCTETS
}

/** CONTRE-PREUVE de `banc:aplat-export` (R) : vrai = la règle de réduction compte
 * l'ANCIENNE somme, sans les sommets d'aplats (garde T8a). Hors production : seul
 * `__encre` l'écrit. */
let sabotageBudgetSansAplats = false
export function saboterBudgetSansAplats(on: boolean): void {
  sabotageBudgetSansAplats = on
}

/** L'échelle unité de dessin → point. 1 par défaut (72 dpi) ; réduite quand le
 * cadre dépasse ce qu'une page peut mesurer. */
function echellePage(w: number, h: number): number {
  const grand = Math.max(w, h)
  return grand > COTE_MAX_PT ? COTE_MAX_PT / grand : 1
}

// ------------------------------------------------------------------- octets

/** Le PDF est un format d'OCTETS : ses offsets se comptent en octets, pas en
 * caractères, et le flux compressé est binaire. On assemble donc des morceaux
 * et on tient la longueur au fur et à mesure. */
class Tampon {
  private morceaux: Array<Uint8Array | Blob> = []
  private enc = new TextEncoder()
  longueur = 0
  /** Un morceau est un Blob (le JPEG d'origine d'une photo, T7b-2) : le fichier
   * ne se rend qu'en Blob, sans jamais recopier ses octets en mémoire. */
  aDesBlobs = false

  texte(s: string): void {
    this.octets(this.enc.encode(s))
  }

  octets(u: Uint8Array | Blob): void {
    this.morceaux.push(u)
    if (u instanceof Blob) {
      this.longueur += u.size
      this.aDesBlobs = true
    } else this.longueur += u.length
  }

  fin(): Uint8Array {
    const out = new Uint8Array(this.longueur)
    let o = 0
    for (const m of this.morceaux) {
      if (m instanceof Blob) throw new Error('Tampon PDF : un morceau Blob ne se lit qu’en Blob')
      out.set(m, o)
      o += m.length
    }
    return out
  }

  blob(): Blob {
    return new Blob(this.morceaux as BlobPart[], { type: 'application/pdf' })
  }
}

/** `#rrggbb` → « r g b » en composantes 0..1, l'opérateur `rg` du PDF. */
function couleurPdf(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return '0 0 0'
  const v = parseInt(m[1]!, 16)
  return `${num(((v >> 16) & 255) / 255, 4)} ${num(((v >> 8) & 255) / 255, 4)} ${num((v & 255) / 255, 4)}`
}

/**
 * Une chaîne PDF. ASCII pur → littérale `(...)`, parenthèses et antislash
 * échappés ; sinon → chaîne HEXADÉCIMALE en UTF-16BE précédée de sa marque
 * d'ordre (`FEFF`), qui est la façon dont le format porte l'Unicode.
 *
 * La première version remplaçait tout non-ASCII par `?` : c'était honnête mais
 * illisible, et pdf.js le montrait noir sur blanc — « Export vectoriel,
 * p?rim?tre A » dans les propriétés du document. Sur une application dont
 * toute l'interface est en français, mutiler les accents des métadonnées n'est
 * pas un compromis, c'est un défaut.
 */
function litteral(s: string): string {
  if (/^[\x20-\x7e]*$/.test(s)) {
    return `(${s.replace(/[\\()]/g, (c) => `\\${c}`)})`
  }
  let hex = 'FEFF'
  for (const ch of s) {
    const cp = ch.codePointAt(0)!
    if (cp > 0xffff) {
      // Hors du plan multilingue de base : paire de substitution, comme
      // l'exige UTF-16 (un emoji dans un nom de calque, par exemple).
      const v = cp - 0x10000
      hex += (0xd800 + (v >> 10)).toString(16).padStart(4, '0').toUpperCase()
      hex += (0xdc00 + (v & 0x3ff)).toString(16).padStart(4, '0').toUpperCase()
    } else {
      hex += cp.toString(16).padStart(4, '0').toUpperCase()
    }
  }
  return `<${hex}>`
}

// ------------------------------------------------------------ flux de contenu

/**
 * Le FLUX, c'est-à-dire le dessin. Un seul, pour une seule page.
 *
 * `q 1 0 0 -1 0 H cm` en tête : c'est LE retournement de l'axe Y, posé une fois.
 * Tout ce qui suit — les matrices de trait, les coordonnées de contour — s'écrit
 * ensuite dans le repère à Y vers le bas du reste du programme, sans conversion
 * et donc sans occasion de se tromper de sens.
 */
/** Un XObject image du fichier : la photo, son filtre (`/Interpolate` est une
 * clé de l'XObject — une même photo nette ET lisse en fait deux), son nom. */
interface XObjetPhoto {
  nom: string
  def: PhotoVectorielle
  net: boolean
}

function fluxContenu(src: PdfSource, etats: Map<string, string>, xobjets: Map<string, XObjetPhoto>): string {
  const s = echellePage(src.w, src.h)
  const ph = src.h * s
  const out: string[] = []
  // Le fond d'abord, dans le repère de la PAGE (avant le retournement) : un
  // rectangle plein n'a pas de haut ni de bas.
  if (src.fond !== null) {
    out.push(`${couleurPdf(src.fond)} rg 0 0 ${num(src.w * s, 3)} ${num(ph, 3)} re f`)
  }
  out.push(`q ${num(s, 6)} 0 0 ${num(-s, 6)} 0 ${num(ph, 3)} cm`)
  const defs = new Map<string, PhotoVectorielle>()
  for (const d of src.photos ?? []) defs.set(d.ref, d)
  const etat = (alpha: number, bm: string | null): string => {
    const cle = `${num(alpha, 4)}|${bm ?? ''}`
    let nom = etats.get(cle)
    if (nom === undefined) {
      nom = `G${etats.size}`
      etats.set(cle, nom)
    }
    return nom
  }
  for (const c of src.calques) {
    if (c.traits.length === 0) continue
    const bm = blendPdf(c.blend)
    for (const t of c.traits) {
      // Une PHOTO (calque-image T7b-2) : son XObject, à SA place dans la pile, sous
      // l'état graphique du CALQUE (opacité, fusion) — `/SMask` porte son alpha.
      if (estImageVectorielle(t)) {
        const def = defs.get(t.ref)
        if (def?.pdf === undefined || def.pdf.sorte === 'cmjn') continue
        const alpha = Math.max(0, Math.min(1, c.opacite))
        if (alpha <= 0) continue
        const cle = `${t.ref}|${t.net ? 1 : 0}`
        let x = xobjets.get(cle)
        if (x === undefined) {
          x = { nom: `I${xobjets.size}`, def, net: t.net }
          xobjets.set(cle, x)
        }
        out.push(blocPhoto(t, def, x.nom, etat(alpha, bm)))
        continue
      }
      // Alpha EFFECTIF : celui du trait multiplié par l'opacité du calque.
      // Aplatir l'opacité de groupe trait par trait densifie les recouvrements
      // internes d'un même calque — c'est nommé dans les avertissements, et
      // c'est la frontière du périmètre A (un groupe de transparence PDF est du
      // périmètre B).
      const alpha = Math.max(0, Math.min(1, t.alpha * c.opacite))
      if (alpha <= 0) continue
      const nomEtat = etat(alpha, bm)
      const b = estAplatVectoriel(t) ? blocAplat(t, nomEtat) : blocTrait(t, nomEtat)
      if (b !== null) out.push(b)
    }
  }
  out.push('Q')
  return out.join('\n')
}

/**
 * Le bloc d'UNE photo : `q /G gs M cm /I Do Q`. L'espace d'un XObject image est
 * le CARRÉ UNITÉ, origine en BAS à gauche — sa première ligne de pixels en haut
 * (v = 1). Le flux étant déjà retourné (Y vers le bas), le pixel des octets
 * `(x, y)` vaut `(lw·u, lh·(1 − v))` du carré : `M = mat · [lw, 0, 0, −lh, 0, lh]`,
 * `mat` étant la matrice f64 de T7b-1 (repère du cadre · `m` · orientation).
 */
function blocPhoto(t: ImageVectorielle, def: PhotoVectorielle, nomX: string, nomEtat: string): string {
  const m = composerAffine([...t.mat], [def.lw, 0, 0, -def.lh, 0, def.lh])
  return `q /${nomEtat} gs ${num(m[0], 8)} ${num(m[1], 8)} ${num(m[2], 8)} ${num(m[3], 8)} ${num(m[4], 6)} ${num(m[5], 6)} cm /${nomX} Do Q`
}

/** Le dictionnaire et le flux d'une photo (`annexe` : le numéro d'objet de son
 * masque `/SMask`, ou de son profil ICC, s'il en a un). */
function objetPhoto(x: XObjetPhoto, annexe: number | null): { entete: string; flux: Uint8Array | Blob } {
  const p = x.def.pdf!
  const base = `/Type /XObject /Subtype /Image /Width ${x.def.lw} /Height ${x.def.lh} /BitsPerComponent 8 /Interpolate ${x.net ? 'false' : 'true'}`
  if (p.sorte === 'dct') {
    // Les octets d'ORIGINE, tels quels : ni décodés ni ré-encodés. Leur profil ICC
    // (garde T7b-2, mineur 1) : `/ICCBased`, sinon l'espace du périphérique.
    const espace = annexe !== null ? `[/ICCBased ${annexe} 0 R]` : `/${p.composantes === 1 ? 'DeviceGray' : 'DeviceRGB'}`
    return {
      entete: `<< ${base} /ColorSpace ${espace} /Filter /DCTDecode /Length ${p.octets.size} >>`,
      flux: p.octets,
    }
  }
  // `cmjn` n'arrive jamais ici : `fluxContenu` ne la place pas.
  if (p.sorte !== 'flate') throw new Error('PDF : photo CMJN placée')
  return {
    entete: `<< ${base} /ColorSpace /DeviceRGB /Filter /FlateDecode${annexe === null ? '' : ` /SMask ${annexe} 0 R`} /Length ${p.rvb.size} >>`,
    flux: p.rvb,
  }
}

/** Le bloc d'UN trait dans le flux de contenu (sa matrice, sa couleur, son
 * état graphique, son contour, `f`), ou `null` s'il n'a rien à écrire — le
 * même pour le fichier (`fluxContenu`) et pour le devis (`octetsTraitPdf`). */
function blocTrait(t: TraitVectoriel, nomEtat: string): string | null {
  const dec = decimalesPour(t.k)
  const corps: string[] = []
  emettreContour(t, {
    disque(cx, cy, r) {
      // Quatre Béziers, dans le sens des angles CROISSANTS du repère courant
      // (Y vers le bas après le retournement) : gauche → HAUT (cy − r) →
      // droite → BAS (cy + r), aire de lacet positive comme les arcs SVG et
      // les quads réorientés. La première version passait par le BAS d'abord
      // — le sens contraire — et chaque disque creusait les quads qu'il
      // croisait (+1 −1 = 0) : le trait sortait en LENTILLES dans tous les
      // lecteurs. Mesuré aux pixels de Quartz et de poppler par
      // `banc:pdf-union`, pas raisonné.
      const o = r * KAPPA
      corps.push(
        `${num(cx - r, dec)} ${num(cy, dec)} m`,
        `${num(cx - r, dec)} ${num(cy - o, dec)} ${num(cx - o, dec)} ${num(cy - r, dec)} ${num(cx, dec)} ${num(cy - r, dec)} c`,
        `${num(cx + o, dec)} ${num(cy - r, dec)} ${num(cx + r, dec)} ${num(cy - o, dec)} ${num(cx + r, dec)} ${num(cy, dec)} c`,
        `${num(cx + r, dec)} ${num(cy + o, dec)} ${num(cx + o, dec)} ${num(cy + r, dec)} ${num(cx, dec)} ${num(cy + r, dec)} c`,
        `${num(cx - o, dec)} ${num(cy + r, dec)} ${num(cx - r, dec)} ${num(cy + o, dec)} ${num(cx - r, dec)} ${num(cy, dec)} c`,
        'h',
      )
    },
    quad(ax, ay, bx, by, cx, cy, dx, dy) {
      corps.push(
        `${num(ax, dec)} ${num(ay, dec)} m`,
        `${num(bx, dec)} ${num(by, dec)} l`,
        `${num(cx, dec)} ${num(cy, dec)} l`,
        `${num(dx, dec)} ${num(dy, dec)} l`,
        'h',
      )
    },
    // Un bout TRANCHÉ (B58) : disque ou quad coupé par le plan, déjà orienté.
    polygone(xs, ys, n) {
      corps.push(`${num(xs[0]!, dec)} ${num(ys[0]!, dec)} m`)
      for (let k = 1; k < n; k++) corps.push(`${num(xs[k]!, dec)} ${num(ys[k]!, dec)} l`)
      corps.push('h')
    },
  })
  if (corps.length === 0) return null
  // UN MORCEAU DE COUPE EXACTE (tranche 4-export) : sa région ÉCRÊTE, maillon par
  // maillon — chaque `W* n` (pair-impair, sans peindre) INTERSECTE le chemin
  // d'écrêtage courant, posé APRÈS la matrice (le contour est dans le repère de la
  // ligne) et rendu par le `Q` du bloc.
  const ecretage: string[] = []
  if (t.region !== undefined) {
    const visible = emettreRegion(t, {
      debut(x, y) { ecretage.push(`${num(x, dec)} ${num(y, dec)} m`) },
      point(x, y) { ecretage.push(`${num(x, dec)} ${num(y, dec)} l`) },
      fermer() { ecretage.push('h') },
      maillon() { ecretage.push('W* n') },
    })
    if (!visible) return null
  }
  return [
    matricePdf(t),
    ...ecretage,
    `${couleurPdf(t.couleur)} rg /${nomEtat} gs`,
    corps.join('\n'),
    // `f` et non `f*` : la règle NON NULLE est le défaut, et c'est elle qui
    // transforme l'empilement de sous-chemins en union.
    'f',
    'Q',
  ].join('\n')
}

/** La matrice d'un trait ou d'un aplat : `translate · rotate · scale`, aplaties
 * en une matrice — la même que le `transform` du SVG, dans la même convention
 * (a b c d e f). */
function matricePdf(t: { tx: number; ty: number; deg: number; k: number }): string {
  const cosA = Math.cos((t.deg * Math.PI) / 180)
  const sinA = Math.sin((t.deg * Math.PI) / 180)
  const a = cosA * t.k
  const b = sinA * t.k
  const cc = -sinA * t.k
  const d = cosA * t.k
  return `q ${num(a, 8)} ${num(b, 8)} ${num(cc, 8)} ${num(d, 8)} ${num(t.tx, 4)} ${num(t.ty, 4)} cm`
}

/** Le bloc d'UN aplat (ColorDrop T8a) : un sous-chemin par anneau, rempli
 * PAIR-IMPAIR (`f*`) — les trous se creusent quel que soit leur sens. `null`
 * s'il n'a aucun anneau à écrire. */
function blocAplat(t: AplatVectoriel, nomEtat: string): string | null {
  const dec = decimalesPour(t.k)
  const corps: string[] = []
  const n = emettreAplat(t, {
    debut(x, y) { corps.push(`${num(x, dec)} ${num(y, dec)} m`) },
    point(x, y) { corps.push(`${num(x, dec)} ${num(y, dec)} l`) },
    fermer() { corps.push('h') },
  })
  if (n === 0) return null
  return [
    matricePdf(t),
    `${couleurPdf(t.couleur)} rg /${nomEtat} gs`,
    corps.join('\n'),
    sabotageAplatsExport.nonzero ? 'f' : 'f*',
    'Q',
  ].join('\n')
}

/** CONTRE-PREUVE de `banc:export-zoom` (L, B59-quater) : vrai = le devis compte
 * le flux BRUT, comme avant. Hors production : seul `__encre` l'écrit. */
let sabotageFluxBrut = false
export function saboterDevisFluxBrut(on: boolean): void {
  sabotageFluxBrut = on
}

/** Les octets d'un trait dans le FICHIER, estimés sur son bloc exact du flux
 * de contenu ramené par la compression du calibrage (`COMPRESSION_FLUX`) — le
 * devis des traits écrits à la fenêtre (B59-bis) ou à spline subdivisée
 * (B59-quater). Avant B59-quater, le flux brut tel quel : un majorant ~×3. */
export function octetsTraitPdf(t: TraitVectoriel): number {
  const b = blocTrait(t, 'G0')
  return b === null ? 0 : (b.length + 1) / (sabotageFluxBrut ? 1 : COMPRESSION_FLUX)
}

// ------------------------------------------------------------------ le fichier

async function deflate(u: Uint8Array): Promise<Uint8Array> {
  // `deflate` et NON `gzip` : `/FlateDecode` attend le format zlib (RFC 1950),
  // que `CompressionStream('deflate')` produit. `'gzip'` ajouterait un en-tête
  // de 10 octets que le lecteur PDF refuserait — une erreur silencieuse à
  // l'écriture, illisible à l'ouverture.
  const flux = new Blob([u as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(flux).arrayBuffer())
}

/**
 * Assemble le fichier. Structure minimale et complète : catalogue, arbre de
 * pages, page, flux de contenu, un état graphique par couple (alpha, fusion),
 * table d'offsets, bande-annonce.
 *
 * La table `xref` est le seul endroit où une erreur ne se voit pas à l'œil et
 * casse tout : chaque entrée fait EXACTEMENT vingt octets et porte l'offset en
 * octets de son objet depuis le début du fichier. C'est ce que le banc
 * revérifie, offset par offset.
 */
export async function ecrirePdf(src: PdfSource): Promise<Uint8Array> {
  const t = await assembler(src)
  return t.aDesBlobs ? new Uint8Array(await t.blob().arrayBuffer()) : t.fin()
}

/** Le fichier en BLOB (le chemin du bouton, photos comprises) : les JPEG d'origine
 * y entrent par morceaux, sans copie. */
export async function ecrirePdfBlob(src: PdfSource): Promise<Blob> {
  return (await assembler(src)).blob()
}

async function assembler(src: PdfSource): Promise<Tampon> {
  const etats = new Map<string, string>()
  const xobjets = new Map<string, XObjetPhoto>()
  const contenu = fluxContenu(src, etats, xobjets)
  const brut = new TextEncoder().encode(contenu)
  const comprime = await deflate(brut)
  const s = echellePage(src.w, src.h)
  const pw = src.w * s
  const ph = src.h * s

  const plan = planifierPdf(src.inventaire, src.w, src.h)
  // Ce que le fichier ne peut pas porter est écrit DANS le fichier, en
  // métadonnée : celui qui le rouvre dans six mois n'aura pas eu le bandeau.
  const notes = plan.avertissements.length > 0 ? ` — Limites : ${plan.avertissements.join(' ')}` : ''

  const objets: Array<string | { entete: string; flux: Uint8Array | Blob }> = []
  // 1 catalogue, 2 pages, 3 page, 4 contenu, 5 info, puis les états graphiques,
  // puis les photos (T7b-2).
  const idInfo = 5
  const idEtat0 = 6
  const ressourcesGs = [...etats.entries()]
    .map(([, nom], i) => `/${nom} ${idEtat0 + i} 0 R`)
    .join(' ')
  // Les PHOTOS (T7b-2) après les états : un objet par XObject, et un de plus pour
  // son `/SMask` quand elle a de la transparence, ou pour son profil ICC.
  let prochain = idEtat0 + etats.size
  const photosObjets: Array<{ x: XObjetPhoto; id: number; annexe: number | null }> = []
  for (const x of xobjets.values()) {
    const id = prochain++
    const p = x.def.pdf!
    const annexe = (p.sorte === 'flate' && p.alpha !== null) || (p.sorte === 'dct' && p.icc !== null) ? prochain++ : null
    photosObjets.push({ x, id, annexe })
  }
  const ressourcesX = photosObjets.length === 0
    ? ''
    : ` /XObject << ${photosObjets.map((o) => `/${o.x.nom} ${o.id} 0 R`).join(' ')} >>`
  objets.push('<< /Type /Catalog /Pages 2 0 R >>')
  objets.push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  objets.push(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(pw, 3)} ${num(ph, 3)}] ` +
      // GROUPE DE TRANSPARENCE : sans lui, les modes de fusion autres que Normal
      // sont composés contre un fond indéfini et les lecteurs divergent. Une
      // seule entrée de dictionnaire, et elle rend `/BM` prévisible.
      `/Group << /S /Transparency /CS /DeviceRGB >> ` +
      `/Resources << /ExtGState << ${ressourcesGs} >>${ressourcesX} >> /Contents 4 0 R >>`,
  )
  objets.push({ entete: `<< /Length ${comprime.length} /Filter /FlateDecode >>`, flux: comprime })
  objets.push(
    `<< /Producer ${litteral(`Encre Infinie ${src.build}`)} /Creator ${litteral('Encre Infinie')} ` +
      `/Title ${litteral(src.titre)} /Subject ${litteral(`Export vectoriel, périmètre A${notes}`)} >>`,
  )
  for (const [cle, nom] of etats) {
    const [a, bm] = cle.split('|')
    const modes = bm ? ` /BM /${bm}` : ''
    // `CA` (contours) et `ca` (remplissages) ensemble : on ne trace que des
    // remplissages, mais un état graphique incohérent est un piège pour le
    // prochain qui ajoutera un contour.
    objets.push(`<< /Type /ExtGState /CA ${a} /ca ${a}${modes} >> % ${nom}`)
  }
  for (const o of photosObjets) {
    objets.push(objetPhoto(o.x, o.annexe))
    const p = o.x.def.pdf!
    if (o.annexe !== null && p.sorte === 'dct' && p.icc !== null) {
      // Le profil tel quel (`/N` = ses composantes ; l'espace du périphérique en
      // repli pour un lecteur qui ne lit pas l'ICC).
      objets.push({
        entete: `<< /N ${p.composantes} /Alternate /${p.composantes === 1 ? 'DeviceGray' : 'DeviceRGB'} /Length ${p.icc.length} >>`,
        flux: p.icc,
      })
    }
    if (o.annexe !== null && p.sorte === 'flate' && p.alpha !== null) {
      objets.push({
        entete: `<< /Type /XObject /Subtype /Image /Width ${o.x.def.lw} /Height ${o.x.def.lh} /ColorSpace /DeviceGray /BitsPerComponent 8 /Interpolate ${o.x.net ? 'false' : 'true'} /Filter /FlateDecode /Length ${p.alpha.size} >>`,
        flux: p.alpha,
      })
    }
  }

  const t = new Tampon()
  // 1.4 : la version qui introduit la transparence (`/ca`, `/BM`). Le commentaire
  // binaire de la seconde ligne est la convention qui fait traiter le fichier
  // comme binaire par les outils qui transfèrent en mode texte.
  // 1.7 SEULEMENT si le fichier embarque un profil ICC v4 (octet 8 du profil ;
  // garde T7b-2, passe 2) : c'est la version qui les admet. Sinon 1.4, au bit.
  const iccV4 = [...xobjets.values()].some((x) => x.def.pdf?.sorte === 'dct' && x.def.pdf.icc !== null && x.def.pdf.icc[8]! >= 4)
  t.texte(iccV4 ? '%PDF-1.7\n' : '%PDF-1.4\n')
  t.octets(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]))
  const offsets: number[] = []
  for (let i = 0; i < objets.length; i++) {
    offsets.push(t.longueur)
    const o = objets[i]!
    if (typeof o === 'string') {
      t.texte(`${i + 1} 0 obj\n${o}\nendobj\n`)
    } else {
      t.texte(`${i + 1} 0 obj\n${o.entete}\nstream\n`)
      t.octets(o.flux)
      t.texte('\nendstream\nendobj\n')
    }
  }
  const debutXref = t.longueur
  t.texte(`xref\n0 ${objets.length + 1}\n`)
  // Vingt octets par entrée, EXACTEMENT — c'est une table à position fixe, et
  // un octet de trop la décale entièrement.
  t.texte('0000000000 65535 f \n')
  for (const off of offsets) {
    t.texte(`${String(off).padStart(10, '0')} 00000 n \n`)
  }
  t.texte(
    `trailer\n<< /Size ${objets.length + 1} /Root 1 0 R /Info ${idInfo} 0 R >>\nstartxref\n${debutXref}\n%%EOF\n`,
  )
  return t
}

/**
 * AUTO-TEST de l'approximation du cercle (leçon n°75 : une garde se prouve).
 * Échantillonne les quatre Béziers et rend l'écart maximal au rayon — s'il
 * dépassait le dixième de pour-cent, l'approximation ne serait plus invisible.
 */
export function pdfCercleSelfTest(r = 100): { ecartMax: number; relatif: number } {
  const o = r * KAPPA
  // Les quatre arcs dans l'ORDRE et le SENS de `fluxContenu` (gauche → haut →
  // droite → bas, Y vers le bas).
  const arcs: number[][] = [
    [-r, 0, -r, -o, -o, -r, 0, -r],
    [0, -r, o, -r, r, -o, r, 0],
    [r, 0, r, o, o, r, 0, r],
    [0, r, -o, r, -r, o, -r, 0],
  ]
  let ecart = 0
  for (const a of arcs) {
    for (let i = 0; i <= 40; i++) {
      const u = i / 40
      const v = 1 - u
      const x = v * v * v * a[0]! + 3 * v * v * u * a[2]! + 3 * v * u * u * a[4]! + u * u * u * a[6]!
      const y = v * v * v * a[1]! + 3 * v * v * u * a[3]! + 3 * v * u * u * a[5]! + u * u * u * a[7]!
      ecart = Math.max(ecart, Math.abs(Math.hypot(x, y) - r))
    }
  }
  return { ecartMax: +ecart.toFixed(6), relatif: +(ecart / r).toFixed(8) }
}
