/**
 * LA PEINTURE D'UN DÉGRADÉ (tranche G0, `docs/degrade/spec.md` § 2.2) — module
 * PUR : ni DOM, ni Pixi, aucun import. Les types, la NORMALISATION (seule porte
 * d'entrée d'un dégradé dans le document, à la pose comme à la relecture), la
 * fonction t → rgba (`evaluer`, f64) et l'algèbre du REPÈRE affine.
 *
 * `evaluer` est LA fonction CPU du dégradé : aperçu de barre, bibliothèque,
 * exports, et l'oracle des bancs. Le shader (G1a) en sera la seconde écriture,
 * liée à elle par un banc au pixel — la leçon n°66 tenue par la preuve.
 *
 * La règle d'interpolation est celle de SVG et de PDF : deux pistes (couleur,
 * opacité) interpolées SÉPARÉMENT, en valeurs DROITES ; la prémultiplication est
 * l'affaire du rendu. Hors de [t₀, tₙ], maintien aux bouts (`construireLutDegrade`,
 * `ajust.ts`, fait de même).
 */

export type FormeDegrade = 'lineaire' | 'radial' | 'angulaire'
export type EtendueDegrade = 'prolonger' | 'repeter' | 'miroir'
/** « Classique » (composantes sRGB, celles de SVG et de PDF) | « Perceptuel » (OKLab). */
export type EspaceDegrade = 'srgb' | 'oklab'
/** `fondu` = destination-out (G7, spec § 4.4) — porté dès G0, sans effet de rendu avant. */
export type RoleDegrade = 'peindre' | 'fondu'

/**
 * ESPACE DU DÉGRADÉ → px de DESSIN de l'aplat (relatifs à `originX/originY`),
 * affine, f64 : x = a·u + c·v + e ; y = b·u + d·v + f. A = (e, f) = image de
 * (0, 0) ; B = image de (1, 0). Linéaire : t = u ; radial : t = √(u² + v²) ;
 * angulaire : t = atan2(v, u) / 2π ramené à [0, 1).
 */
export type Repere = [number, number, number, number, number, number]

export interface ArretCouleur {
  readonly t: number
  /** `#rrggbb`, minuscules (la normalisation le relit). */
  readonly hex: string
}
export interface ArretOpacite {
  readonly t: number
  /** Opacité DROITE, dans [0, 1]. */
  readonly a: number
}

/** IMMUABLE, au type ET à l'exécution (`normaliserDegrade` la gèle en
 * profondeur) : une peinture se remplace, elle ne se mute jamais — les copies
 * d'un aplat et les pas d'historique la PARTAGENT. */
export interface PeintureDegrade {
  readonly genre: 'degrade'
  readonly forme: FormeDegrade
  readonly repere: Readonly<Repere>
  /** 2 à `ARRETS_MAX`, `t` dans [0, 1], triés ; deux `t` égaux = ARRÊT DUR. */
  readonly couleurs: readonly ArretCouleur[]
  /** 1 à `ARRETS_MAX` ; un seul arrêt à 1 = piste neutre. */
  readonly opacites: readonly ArretOpacite[]
  readonly etendue: EtendueDegrade
  readonly espace: EspaceDegrade
  readonly role: RoleDegrade
}

/** Plafond d'arrêts par piste (spec § 2.2 : celui de la Carte de dégradé). */
export const ARRETS_MAX = 12
/** Repère inversible : |det| ≥ `DET_MIN_RELATIF` × (a² + b² + c² + d²). */
export const DET_MIN_RELATIF = 1e-12

/** Témoins de complétude des valeurs énumérées (leçon n°80) : une valeur ajoutée
 * au type sans l'être ici ne compile pas. */
const FORMES: Record<FormeDegrade, true> = { lineaire: true, radial: true, angulaire: true }
const ETENDUES: Record<EtendueDegrade, true> = { prolonger: true, repeter: true, miroir: true }
const ESPACES: Record<EspaceDegrade, true> = { srgb: true, oklab: true }
const ROLES: Record<RoleDegrade, true> = { peindre: true, fondu: true }

const dans = <K extends string>(table: Record<K, true>, v: unknown): v is K =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(table, v)

/** Les clefs connues d'un dégradé et de ses arrêts : une clef de PLUS est celle
 * d'une version plus récente (voir `normaliserDegrade`). */
const CLEFS: Record<keyof PeintureDegrade, true> = {
  genre: true, forme: true, repere: true, couleurs: true, opacites: true, etendue: true, espace: true, role: true,
}
const CLEFS_COULEUR: Record<keyof ArretCouleur, true> = { t: true, hex: true }
const CLEFS_OPACITE: Record<keyof ArretOpacite, true> = { t: true, a: true }
const clefsConnues = (o: object, table: Record<string, true>): boolean =>
  Object.keys(o).every((k) => Object.prototype.hasOwnProperty.call(table, k))

const HEX = /^#[0-9a-fA-F]{6}$/

/**
 * Un réel du document : fini, et jamais −0 — un −0 sort « 0 » de JSON, et le
 * `.encre` ne le rendrait pas au bit (l'aller-retour IndexedDB, lui, le
 * garderait : deux vérités pour un même dégradé).
 */
const reel = (x: number): number => (x === 0 ? 0 : x)
const borne01 = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x)

/**
 * LA NORMALISATION (le jumeau de `normaliserDegrade`, `ajust.ts`) — la SEULE
 * porte d'entrée d'un dégradé : la pose (`__encre.poserDegrade`, la façade en
 * G9) et les deux relectures (IndexedDB, `.encre`). Rend un objet NEUF, aux
 * seules clefs connues :
 *  - `t` et `a` finis, bornés à [0, 1] ; tri STABLE par `t` (deux `t` égaux
 *    gardent leur ordre : c'est l'arrêt dur) ;
 *  - 2 à 12 arrêts de couleur, 1 à 12 d'opacité — au-delà, refus NOMMÉ (jamais
 *    une troncature muette) ;
 *  - `hex` relu (`#rrggbb`), rendu en minuscules ;
 *  - `repere` : six réels finis, inversible (`DET_MIN_RELATIF`).
 * Rend un objet GELÉ en profondeur (repère, pistes, chaque arrêt).
 *
 * DEUX REFUS, et la différence est celle entre une VERSION PLUS RÉCENTE et un
 * disque ABÎMÉ (garde G0) :
 *  - `inconnu: true` — une valeur BIEN TYPÉE hors du vocabulaire de ce build :
 *    une forme, une étendue, un espace ou un rôle en chaîne qu'il ne connaît
 *    pas, plus d'arrêts que `ARRETS_MAX`, une clef de plus sur le dégradé ou sur
 *    un arrêt. C'est un dégradé d'une version future : le lecteur le traite
 *    comme un genre inconnu (préservé, écriture coupée — `enregistrementLisible` ;
 *    fichier refusé « version plus récente » — `lireEncre`), JAMAIS comme une
 *    corruption, sinon le premier enregistrement le remplacerait par un uni ;
 *  - `inconnu: false` — une vraie corruption (mauvais type, non fini, couleur
 *    illisible, repère singulier, trop peu d'arrêts) : gardé UNI, nommé.
 * À la pose, les deux refusent pareil (la raison est dite).
 */
export function normaliserDegrade(
  brut: unknown,
): { ok: true; peinture: PeintureDegrade } | { ok: false; raison: string; inconnu: boolean } {
  const casse = (raison: string) => ({ ok: false as const, raison, inconnu: false })
  const futur = (raison: string) => ({ ok: false as const, raison, inconnu: true })
  /** Une chaîne hors vocabulaire est d'une version future ; tout autre type, une casse. */
  const enum_ = <K extends string>(table: Record<K, true>, v: unknown, nom: string): string | null =>
    dans(table, v) ? null : `${nom} « ${String(v)} » inconnu${nom === 'forme' || nom === 'étendue' ? 'e' : ''}`
  if (brut === null || typeof brut !== 'object') return casse('peinture absente')
  const p = brut as Record<string, unknown>
  if (p.genre !== 'degrade') return casse(`genre « ${String(p.genre)} » au lieu de « degrade »`)
  for (const [table, v, nom] of [[FORMES, p.forme, 'forme'], [ETENDUES, p.etendue, 'étendue'], [ESPACES, p.espace, 'espace'], [ROLES, p.role, 'rôle']] as const) {
    const r = enum_(table as Record<string, true>, v, nom)
    if (r !== null) return typeof v === 'string' ? futur(r) : casse(r)
  }
  if (!clefsConnues(p, CLEFS)) return futur(`clef inconnue (${Object.keys(p).filter((k) => !(k in CLEFS)).join(', ')})`)
  // Les quatre valeurs sont prouvées dans leur vocabulaire juste au-dessus.
  const forme = p.forme as FormeDegrade
  const etendue = p.etendue as EtendueDegrade
  const espace = p.espace as EspaceDegrade
  const role = p.role as RoleDegrade

  const r = p.repere
  if (!Array.isArray(r) || r.length !== 6 || !r.every((x) => typeof x === 'number' && Number.isFinite(x))) {
    return casse('repère illisible (six réels finis attendus)')
  }
  const repere = (r as number[]).map(reel) as Repere
  if (!repereInversible(repere)) return casse('repère singulier (A et B confondus, ou aplati)')

  const c = p.couleurs
  if (!Array.isArray(c)) return casse('arrêts de couleur absents')
  if (c.length < 2) return casse(`${c.length} arrêt de couleur — il en faut au moins 2`)
  if (c.length > ARRETS_MAX) return futur(`${c.length} arrêts de couleur — ${ARRETS_MAX} au plus`)
  const couleurs: ArretCouleur[] = []
  for (const x of c as unknown[]) {
    const o = x as Record<string, unknown> | null
    if (o === null || typeof o !== 'object' || typeof o.t !== 'number' || !Number.isFinite(o.t)) {
      return casse('arrêt de couleur illisible (position non finie)')
    }
    if (typeof o.hex !== 'string' || !HEX.test(o.hex)) return casse(`couleur d’arrêt illisible (« ${String(o.hex)} »)`)
    if (!clefsConnues(o, CLEFS_COULEUR)) return futur('arrêt de couleur à clef inconnue')
    couleurs.push(Object.freeze({ t: reel(borne01(o.t)), hex: o.hex.toLowerCase() }))
  }

  const a = p.opacites
  if (!Array.isArray(a)) return casse('arrêts d’opacité absents')
  if (a.length < 1) return casse('aucun arrêt d’opacité — il en faut au moins 1')
  if (a.length > ARRETS_MAX) return futur(`${a.length} arrêts d’opacité — ${ARRETS_MAX} au plus`)
  const opacites: ArretOpacite[] = []
  for (const x of a as unknown[]) {
    const o = x as Record<string, unknown> | null
    if (o === null || typeof o !== 'object' || typeof o.t !== 'number' || !Number.isFinite(o.t) ||
      typeof o.a !== 'number' || !Number.isFinite(o.a)) {
      return casse('arrêt d’opacité illisible (position ou opacité non finie)')
    }
    if (!clefsConnues(o, CLEFS_OPACITE)) return futur('arrêt d’opacité à clef inconnue')
    opacites.push(Object.freeze({ t: reel(borne01(o.t)), a: reel(borne01(o.a)) }))
  }
  // Tri STABLE (garanti par le langage) : deux positions égales gardent leur ordre.
  couleurs.sort((u, v) => u.t - v.t)
  opacites.sort((u, v) => u.t - v.t)
  return {
    ok: true,
    peinture: Object.freeze({
      genre: 'degrade' as const, forme, repere: Object.freeze(repere), couleurs: Object.freeze(couleurs),
      opacites: Object.freeze(opacites), etendue, espace, role,
    }),
  }
}

/** Ce dégradé brut est-il d'une VERSION PLUS RÉCENTE (cf. `normaliserDegrade`) ?
 * Le lecteur de base et celui du `.encre` le traitent comme un genre inconnu. */
export function degradeDuFutur(brut: unknown): boolean {
  const n = normaliserDegrade(brut)
  return !n.ok && n.inconnu
}

/**
 * LA RELECTURE D'UNE PEINTURE D'APLAT (IndexedDB, `.encre`) — le genre est déjà
 * prouvé CONNU par l'appelant, et un dégradé d'une version plus récente
 * (`degradeDuFutur`) déjà PRÉSERVÉ ou refusé : il n'arrive jamais ici. Ne reste
 * que la vraie CORRUPTION : rendue UNIE, avec sa `raison` — l'appelant la NOMME
 * et garde l'aplat à sa couleur `color` (leçon n°80 : on n'expulse pas le dessin
 * pour un champ douteux). ⚠️ Ce dégradé corrompu est PERDU à la prochaine
 * écriture de l'aplat (elle écrit l'uni) : c'est voulu — il est illisible par
 * CE build comme par les suivants, et le garder ne rendrait rien.
 */
export function relirePeinture(brut: unknown): { peinture: { genre: 'unie' } | PeintureDegrade; raison: string | null } {
  const g = brut !== null && typeof brut === 'object' ? (brut as { genre?: unknown }).genre : undefined
  if (g === 'unie') return { peinture: { genre: 'unie' }, raison: null }
  const n = normaliserDegrade(brut)
  return n.ok ? { peinture: n.peinture, raison: null } : { peinture: { genre: 'unie' }, raison: n.raison }
}

/** OPAQUE : rôle « peindre » et toutes les opacités à 1 — le seul dégradé que la
 * bande opaque rend (G1a-1) ; un translucide ou un fondu attend le flux (G1b). */
export function peintureOpaque(p: PeintureDegrade): boolean {
  // Une boucle, pas `every` : lu par les sites de routage à chaque passe de
  // visibilité, sans fermeture allouée. Jamais de cache DANS la peinture (une
  // clef de plus y serait lue comme celle d'une version future).
  if (p.role !== 'peindre') return false
  for (let i = 0; i < p.opacites.length; i++) if (p.opacites[i]!.a !== 1) return false
  return true
}

/* ───────────────────────────── l'algèbre du repère ───────────────────────────── */

/** Le repère d'un dégradé tiré de A vers B (une similitude) : u = A→B, v = u
 * tourné d'un quart de tour vers +y (le sens horaire À L'ÉCRAN, y en bas). */
export function repereDepuisAB(ax: number, ay: number, bx: number, by: number): Repere {
  const dx = bx - ax
  const dy = by - ay
  return [reel(dx), reel(dy), reel(-dy), reel(dx), reel(ax), reel(ay)]
}

export function determinant(r: Readonly<Repere>): number {
  return r[0] * r[3] - r[1] * r[2]
}

export function repereInversible(r: Readonly<Repere>): boolean {
  const n2 = r[0] * r[0] + r[1] * r[1] + r[2] * r[2] + r[3] * r[3]
  return n2 > 0 && Number.isFinite(n2) && Math.abs(determinant(r)) >= DET_MIN_RELATIF * n2
}

/** L'image de (u, v) par le repère. */
export function appliquerRepere(r: Readonly<Repere>, u: number, v: number): [number, number] {
  return [r[0] * u + r[2] * v + r[4], r[1] * u + r[3] * v + r[5]]
}

/** L'inverse (px de dessin → espace du dégradé) ; `null` si singulier. */
export function inverserRepere(r: Readonly<Repere>): Repere | null {
  if (!repereInversible(r)) return null
  const [a, b, c, d, e, f] = r
  const det = a * d - b * c
  const ia = d / det
  const ib = -b / det
  const ic = -c / det
  const id = a / det
  return [ia, ib, ic, id, -(ia * e + ic * f), -(ib * e + id * f)]
}

/** M ∘ R : le repère R transporté par l'affine M (même convention de six
 * réels) — le transport EXACT d'un dégradé par une transformation (G5). */
export function composerAffine(m: Readonly<Repere>, r: Readonly<Repere>): Repere {
  return [
    m[0] * r[0] + m[2] * r[1],
    m[1] * r[0] + m[3] * r[1],
    m[0] * r[2] + m[2] * r[3],
    m[1] * r[2] + m[3] * r[3],
    m[0] * r[4] + m[2] * r[5] + m[4],
    m[1] * r[4] + m[3] * r[5] + m[5],
  ]
}

/** La valeur de t (AVANT l'étendue) au point (x, y) en px de dessin de l'aplat. */
export function tAuPoint(p: PeintureDegrade, x: number, y: number): number {
  const inv = inverserRepere(p.repere)
  if (inv === null) return NaN
  const u = inv[0] * x + inv[2] * y + inv[4]
  const v = inv[1] * x + inv[3] * y + inv[5]
  switch (p.forme) {
    case 'lineaire':
      return u
    case 'radial':
      return Math.hypot(u, v)
    case 'angulaire': {
      const t = Math.atan2(v, u) / (2 * Math.PI)
      return t < 0 ? t + 1 : t
    }
  }
}

/* ───────────────────────────── l'évaluation ───────────────────────────── */

/**
 * LES SABOTAGES DE BANC (contre-preuves, leçon n°95) — faux en production, posés
 * par `__encre.degrade` seulement. `premultiplie` : interpoler la couleur en
 * PRÉMULTIPLIÉ (le piège que la règle SVG/PDF écarte) — `banc:degrade-document`
 * doit alors rougir contre sa référence.
 */
export const sabotagesPeinture = { premultiplie: false }

/** L'étendue : t brut → t dans la piste. `prolonger` = maintien aux bouts. */
export function etendre(e: EtendueDegrade, t: number): number {
  switch (e) {
    case 'prolonger':
      return t
    case 'repeter':
      return t - Math.floor(t)
    case 'miroir': {
      const m = t - 2 * Math.floor(t / 2)
      return m <= 1 ? m : 2 - m
    }
  }
}

/**
 * LE SEGMENT d'une piste triée pour `t` : l'indice `i` du DERNIER arrêt tel que
 * tᵢ ≤ t, et le poids w vers l'arrêt suivant. Avant le premier arrêt : (0, 0) ;
 * au dernier ou au-delà : (n − 1, 0). Deux arrêts au même t (arrêt dur) : t pile
 * dessus prend le SECOND — la couleur d'après le saut.
 */
function segment(ts: ArrayLike<number>, t: number, sortie: Float64Array): void {
  const n = ts.length
  if (!(t >= ts[0]!)) {
    sortie[0] = 0
    sortie[1] = 0
    return
  }
  let i = 0
  while (i + 1 < n && ts[i + 1]! <= t) i++
  sortie[0] = i
  sortie[1] = i + 1 < n ? (t - ts[i]!) / (ts[i + 1]! - ts[i]!) : 0
}

const tampon = new Float64Array(2)

const versLineaire = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const versSrgb = (c: number): number => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

/** sRGB (composantes 0-1) → OKLab (B. Ottosson, 2020 — les matrices publiées). */
export function srgbVersOklab(r: number, g: number, b: number): [number, number, number] {
  const lr = versLineaire(r)
  const lg = versLineaire(g)
  const lb = versLineaire(b)
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

/** OKLab → sRGB (composantes 0-1), ÉCRÊTÉ au gamut en lumière linéaire. */
export function oklabVersSrgb(L: number, A: number, B: number): [number, number, number] {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  const lr = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  return [versSrgb(borne01(lr)), versSrgb(borne01(lg)), versSrgb(borne01(lb))]
}

const canal = (hex: string, k: number): number => Number.parseInt(hex.slice(1 + 2 * k, 3 + 2 * k), 16) / 255

/**
 * LA COULEUR DU DÉGRADÉ en t (brut, AVANT l'étendue) : `[r, g, b, a]` en f64,
 * composantes sRGB DROITES dans [0, 1] (non prémultipliées), opacité dans [0, 1].
 * Hors du chemin chaud (le rendu est le shader, G1a) : alloue son résultat.
 */
export function evaluer(p: PeintureDegrade, tBrut: number): [number, number, number, number] {
  const t = etendre(p.etendue, tBrut)
  const tsA = p.opacites.map((o) => o.t)
  segment(tsA, t, tampon)
  const ia = tampon[0]!
  const wa = tampon[1]!
  const a0 = p.opacites[ia]!.a
  const a = wa === 0 ? a0 : a0 + (p.opacites[ia + 1]!.a - a0) * wa

  segment(p.couleurs.map((c) => c.t), t, tampon)
  const i = tampon[0]!
  const w = tampon[1]!
  const c0 = p.couleurs[i]!.hex
  const c1 = w === 0 ? c0 : p.couleurs[i + 1]!.hex
  let r: number
  let g: number
  let b: number
  if (p.espace === 'oklab') {
    const o0 = srgbVersOklab(canal(c0, 0), canal(c0, 1), canal(c0, 2))
    const o1 = w === 0 ? o0 : srgbVersOklab(canal(c1, 0), canal(c1, 1), canal(c1, 2))
    ;[r, g, b] = oklabVersSrgb(o0[0] + (o1[0] - o0[0]) * w, o0[1] + (o1[1] - o0[1]) * w, o0[2] + (o1[2] - o0[2]) * w)
  } else {
    r = canal(c0, 0) + (canal(c1, 0) - canal(c0, 0)) * w
    g = canal(c0, 1) + (canal(c1, 1) - canal(c0, 1)) * w
    b = canal(c0, 2) + (canal(c1, 2) - canal(c0, 2)) * w
  }
  if (sabotagesPeinture.premultiplie && w !== 0) {
    // SABOTAGE : la couleur pondérée par l'opacité de CHAQUE arrêt de couleur
    // (lue sur la piste d'opacité à sa position), puis divisée — l'interpolation
    // prémultipliée, que la règle droite de SVG/PDF exclut.
    const aDe = (tc: number): number => {
      segment(tsA, tc, tampon)
      const j = tampon[0]!
      const v = tampon[1]!
      const x = p.opacites[j]!.a
      return v === 0 ? x : x + (p.opacites[j + 1]!.a - x) * v
    }
    const ta = aDe(p.couleurs[i]!.t)
    const tb = aDe(p.couleurs[i + 1]!.t)
    const am = ta + (tb - ta) * w
    if (am > 0) {
      r = (canal(c0, 0) * ta + (canal(c1, 0) * tb - canal(c0, 0) * ta) * w) / am
      g = (canal(c0, 1) * ta + (canal(c1, 1) * tb - canal(c0, 1) * ta) * w) / am
      b = (canal(c0, 2) * ta + (canal(c1, 2) * tb - canal(c0, 2) * ta) * w) / am
    }
  }
  return [r, g, b, a]
}

/* ───────────────────────────── la couleur moyenne ───────────────────────────── */

/** Au-delà de ce nombre de sommets d'anneaux, la moyenne prend les centres des
 * triangles (pondérés par leur aire) plutôt qu'une grille testée pair-impair. */
const MOYENNE_SOMMETS_MAX = 4096

/**
 * LA COULEUR MOYENNE d'un aplat dégradé (G2a, spec § 3.6) — sa MASSE PERÇUE
 * (leçon n°14), pour les PETITS (< 16 px de tuile) et le surplus du plafond, écrits
 * dans le lot : moyenne PRÉMULTIPLIÉE de la peinture sur une grille G × G de son
 * emprise (`minX…maxY`, px de dessin), les seuls points DANS la zone (pair-impair
 * sur les anneaux). G = 16 pour l'angulaire et les étendues périodiques (répéter,
 * miroir), 8 sinon (décision du lead, 08/11). Au-delà de `MOYENNE_SOMMETS_MAX`
 * sommets, ou si aucun point de grille ne tombe dans une zone trop fine : les
 * centres des triangles, pondérés par leur aire (exact pour une rampe affine sur
 * chaque triangle). Rend la couleur DROITE (sRGB 0-1) et l'alpha moyen. Hors chemin
 * chaud : une fois par aplat et par peinture (le cuiseur la garde en cache).
 */
export function moyennePeinture(
  p: PeintureDegrade,
  anneaux: Float32Array,
  debuts: Uint32Array,
  indices: Uint32Array,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): [number, number, number, number] {
  const inv = inverserRepere(p.repere)
  // Sommes PRÉMULTIPLIÉES (r·a, g·a, b·a), de l'alpha, et des poids.
  let sr = 0
  let sg = 0
  let sb = 0
  let sa = 0
  let sw = 0
  const ajouter = (x: number, y: number, w: number): void => {
    if (inv === null) return
    const u = inv[0] * x + inv[2] * y + inv[4]
    const v = inv[1] * x + inv[3] * y + inv[5]
    let t: number
    if (p.forme === 'lineaire') t = u
    else if (p.forme === 'radial') t = Math.hypot(u, v)
    else {
      t = Math.atan2(v, u) / (2 * Math.PI)
      if (t < 0) t += 1
    }
    const c = evaluer(p, t)
    sr += c[0] * c[3] * w
    sg += c[1] * c[3] * w
    sb += c[2] * c[3] * w
    sa += c[3] * w
    sw += w
  }
  const nSommets = anneaux.length / 2
  if (nSommets <= MOYENNE_SOMMETS_MAX && maxX > minX && maxY > minY) {
    const G = p.forme === 'angulaire' || p.etendue !== 'prolonger' ? 16 : 8
    for (let j = 0; j < G; j++) {
      const y = minY + ((j + 0.5) * (maxY - minY)) / G
      for (let i = 0; i < G; i++) {
        const x = minX + ((i + 0.5) * (maxX - minX)) / G
        // Pair-impair sur TOUS les anneaux (`debuts` porte la borne de fin).
        let dedans = false
        for (let k = 0; k + 1 < debuts.length; k++) {
          const a0 = debuts[k]!
          const a1 = debuts[k + 1]!
          for (let q = a0, r = a1 - 1; q < a1; r = q++) {
            const yq = anneaux[2 * q + 1]!
            const yr = anneaux[2 * r + 1]!
            if (yq > y !== yr > y) {
              const xq = anneaux[2 * q]!
              const xr = anneaux[2 * r]!
              if (x < ((xr - xq) * (y - yq)) / (yr - yq) + xq) dedans = !dedans
            }
          }
        }
        if (dedans) ajouter(x, y, 1)
      }
    }
  }
  if (sw === 0) {
    for (let k = 0; k + 2 < indices.length; k += 3) {
      const i0 = 2 * indices[k]!
      const i1 = 2 * indices[k + 1]!
      const i2 = 2 * indices[k + 2]!
      const x0 = anneaux[i0]!
      const y0 = anneaux[i0 + 1]!
      const x1 = anneaux[i1]!
      const y1 = anneaux[i1 + 1]!
      const x2 = anneaux[i2]!
      const y2 = anneaux[i2 + 1]!
      const aire = Math.abs((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)) / 2
      if (aire > 0) ajouter((x0 + x1 + x2) / 3, (y0 + y1 + y2) / 3, aire)
    }
  }
  if (sa <= 0 || sw <= 0) {
    const c = evaluer(p, p.couleurs[0]!.t)
    return [c[0], c[1], c[2], 0]
  }
  return [sr / sa, sg / sa, sb / sa, sa / sw]
}
