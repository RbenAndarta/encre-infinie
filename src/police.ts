/**
 * VAGUE 8, TRANCHE 7 — LE LECTEUR DE FONTES (sfnt / TrueType `glyf`).
 *
 * ───────────────────────── POURQUOI CE FICHIER EXISTE ──────────────────────
 *
 * La décision E du plan (docs/vague8-tranches.md §4) livre le texte en CONTOUR :
 * chaque contour de glyphe devient un TRAIT ORDINAIRE, et hérite ainsi du zoom,
 * du LOD, des chunks, des tuiles, de la gomme, de la sélection, de l'export.
 * Pour ça il faut les contours — c'est-à-dire lire la fonte nous-mêmes.
 *
 * **Aucun navigateur n'expose les contours d'une police système** : c'est une
 * protection contre le fingerprinting, pas un oubli d'API. On ne peut vectoriser
 * que les fontes dont on possède le FICHIER. D'où les deux sources, et elles
 * traversent EXACTEMENT le même code (leçon n°66 — deux constructeurs de la même
 * chose divergent au premier correctif appliqué à un seul) :
 *
 *   • les fontes EMBARQUÉES (`public/polices/`, DejaVu réduit à ~230 caractères
 *     latins : 2,8 Mo → 176 Ko, glyphes prouvés identiques à l'original) ;
 *   • les fontes IMPORTÉES par l'utilisateur (glisser-déposer d'un `.ttf` /
 *     `.ttc`), qui sont les mêmes octets lus par le même parseur.
 *
 * ────────────────────────── CE QU'IL SAIT, ET PAS ──────────────────────────
 *
 * TrueType `glyf` (contours quadratiques, composites compris). **PAS** CFF /
 * PostScript (`OTTO`), **PAS** WOFF/WOFF2 : ces trois-là exigent un second
 * décodeur (charstrings Type 2 ; Brotli). Ils sont REFUSÉS EN LE DISANT plutôt
 * que d'échouer en silence — un import muet serait indiscernable d'un bug
 * (leçon n°64), et la règle UX de Reda veut que la limite s'affiche.
 *
 * Zéro dépendance : le PDF de la 7.7 a été écrit à la main, celui-ci aussi.
 *
 * ─────────────────────────── CE QU'IL NE FAIT PAS ──────────────────────────
 *
 * Aucun crénage AUTOMATIQUE (`kern` hérité, GPOS) : la table est lue par
 * personne, l'espacement vient des seules avances `hmtx` plus les réglages de
 * l'utilisateur. Réserve écrite au dossier plutôt que devinée à l'usage.
 */

/** Un glyphe, tel que le moteur de mise en page le consomme. */
export interface Glyphe {
  /** Contours FERMÉS, en unités de fonte (y vers le HAUT, convention sfnt).
   * Chaque entrée est une suite plate `x, y, x, y…` dont le dernier point
   * RÉPÈTE le premier : un contour est une boucle, et le ruban du tessellateur
   * doit la refermer. */
  contours: Float64Array[]
  /** Avance horizontale, en unités de fonte. */
  avance: number
}

export interface Police {
  /** Clef STABLE : c'est elle qui est persistée, jamais l'index dans une liste
   * (une fonte importée décale toute la suite). */
  cle: string
  famille: string
  /** « Book », « Regular », « Bold », « Oblique »… tel que la fonte se nomme. */
  style: string
  /** Unités par em — le dénominateur de toute conversion en px. */
  upem: number
  /** Métriques de ligne, en unités de fonte (`hhea`). */
  ascender: number
  descender: number
  lineGap: number
  /** Souligné (`post`), en unités de fonte. Négatif = sous la ligne de base. */
  souligneY: number
  souligneEpaisseur: number
  /** Y a-t-il un glyphe pour ce point de code ? (0 = `.notdef`) */
  gid(cp: number): number
  avance(gid: number): number
  /**
   * Contours APLATIS pour la tolérance donnée, EN UNITÉS DE FONTE. L'appelant
   * convertit sa tolérance de px de dessin en unités de fonte (`tol × upem /
   * taille`) : c'est lui qui connaît l'échelle finale, et une tolérance
   * exprimée dans la mauvaise unité est très exactement la leçon n°50.
   */
  glyphe(gid: number, tolerance: number): Glyphe
  /**
   * Ce que cette fonte a coûté ANORMALEMENT, ou `null` — budget de composants
   * épuisé sur un ou plusieurs glyphes, table de caractères démesurée.
   *
   * Le décodage est PARESSEUX (un glyphe se décode quand on l'écrit) : une
   * alerte peut donc naître longtemps après le chargement, et c'est pour ça
   * qu'elle se LIT au lieu d'être rendue une fois par `lirePolice`. Une fonte
   * piégée qui rendrait « lue, 0 contour » en silence serait un succès
   * indiscernable d'un échec (leçon n°64).
   */
  alerte(): string | null
  /**
   * Décode un glyphe SANS l'aplatir — la moitié coûteuse, mise en cache.
   *
   * Elle existe pour une raison de MESURE, pas de performance : `alerte()` ne
   * peut parler que de ce qui a déjà été décodé, et le décodage est paresseux.
   * Sans préchauffage, lire l'alerte juste après une frappe la trouvait vide et
   * une fonte piégée redevenait muette — mesuré au banc des fontes piégées, où
   * la bombe rendait « 0 contour » sans un mot.
   */
  prechauffer(gid: number): void
  /** Les octets d'origine — pour `FontFace`, qui donne l'aperçu du nom de la
   * fonte DANS sa fonte (le patron du handbook). Le rendu VECTORIEL, lui, ne
   * doit rien au navigateur. */
  octets: ArrayBuffer
}

/** Ce qu'un fichier refusé DIT. Jamais `null` tout court : un import muet est
 * indiscernable d'un bug (leçon n°64). */
export interface RefusPolice {
  erreur: string
}

export function estRefus(v: Police[] | RefusPolice): v is RefusPolice {
  return (v as RefusPolice).erreur !== undefined
}

// ─────────────────────────────── lecture sfnt ────────────────────────────────

const TAG_TRUETYPE = 0x00010000
const TAG_TRUE = 0x74727565 // 'true' (vieilles fontes Mac)
const TAG_TTCF = 0x74746366 // 'ttcf' (collection)
const TAG_OTTO = 0x4f54544f // 'OTTO' (CFF)
const TAG_WOFF = 0x774f4646 // 'wOFF'
const TAG_WOF2 = 0x774f4632 // 'wOF2'

interface Table {
  off: number
  len: number
}

function tag4(dv: DataView, o: number): string {
  return String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3))
}

/**
 * Lit le répertoire de tables d'UNE face. `base` est le décalage de la face
 * (0 hors collection).
 */
function repertoire(dv: DataView, base: number): Map<string, Table> {
  const num = dv.getUint16(base + 4)
  const t = new Map<string, Table>()
  for (let i = 0; i < num; i++) {
    const o = base + 12 + i * 16
    if (o + 16 > dv.byteLength) break
    t.set(tag4(dv, o), { off: dv.getUint32(o + 8), len: dv.getUint32(o + 12) })
  }
  return t
}

/**
 * Le NOM de la fonte. Priorité à la plateforme 3 (Windows, UTF-16BE), repli sur
 * la 1 (Mac Roman) : une fonte n'a pas toujours les deux, et une famille vide
 * dans la liste serait un choix qu'on ne peut pas faire.
 *
 * ET LA LANGUE COMPTE, ce que la première version ignorait : une collection
 * système du Mac porte le même nom en quinze langues, et prendre le premier
 * enregistrement venu donnait « Helvetica / Negreta obliqua » — mesuré au banc.
 * L'anglais (0x0409 côté Windows, 0 côté Mac) passe donc devant, faute de quoi
 * le panneau nomme les styles dans une langue tirée au sort.
 */
function nomsDe(dv: DataView, t: Table): Map<number, string> {
  const out = new Map<number, string>()
  if (t.len < 6) return out
  const n = t.off
  const count = dv.getUint16(n + 2)
  const chaines = n + dv.getUint16(n + 4)
  const rang = new Map<number, number>()
  for (let i = 0; i < count; i++) {
    const r = n + 6 + i * 12
    if (r + 12 > dv.byteLength) break
    const plateforme = dv.getUint16(r)
    const langue = dv.getUint16(r + 4)
    const id = dv.getUint16(r + 6)
    const len = dv.getUint16(r + 8)
    const off = chaines + dv.getUint16(r + 10)
    if (id > 6 || off + len > dv.byteLength) continue
    const anglais = plateforme === 3 ? langue === 0x0409 : langue === 0
    const score = plateforme === 3 ? (anglais ? 4 : 3) : plateforme === 1 ? (anglais ? 2 : 1) : 0
    if (score === 0 || score <= (rang.get(id) ?? 0)) continue
    let s = ''
    if (plateforme === 3) for (let k = 0; k + 1 < len; k += 2) s += String.fromCharCode(dv.getUint16(off + k))
    else for (let k = 0; k < len; k++) s += String.fromCharCode(dv.getUint8(off + k))
    // Une fonte tronquée peut rendre une chaîne pleine de zéros : elle ne
    // remplacerait rien d'utile, et un nom invisible est pire qu'un nom absent.
    s = s.replace(/ /g, '').trim()
    if (s === '') continue
    out.set(id, s)
    rang.set(id, score)
  }
  return out
}

/** `cmap` → table des points de code. Formats 4 (BMP) et 12 (plein Unicode),
 * les deux seuls que produisent les fontes latines modernes. Rend aussi le
 * DÉPASSEMENT de budget, pour qu'une table démesurée soit nommée et non subie. */
function lireCmap(dv: DataView, t: Table): { m: Map<number, number>; tronquee: boolean } {
  const m = new Map<number, number>()
  let reste = BUDGET_CMAP
  if (t.len < 4) return { m, tronquee: false }
  const c = t.off
  const n = dv.getUint16(c + 2)
  let meilleur = -1
  let score = -1
  for (let i = 0; i < n; i++) {
    const r = c + 4 + i * 8
    if (r + 8 > dv.byteLength) break
    const p = dv.getUint16(r)
    const e = dv.getUint16(r + 2)
    const s = p === 3 && e === 10 ? 4 : p === 3 && e === 1 ? 3 : p === 0 ? 2 : p === 3 && e === 0 ? 1 : 0
    if (s > score) {
      score = s
      meilleur = c + dv.getUint32(r + 4)
    }
  }
  if (meilleur < 0 || meilleur + 4 > dv.byteLength) return { m, tronquee: false }
  const fmt = dv.getUint16(meilleur)
  if (fmt === 4) {
    const segX2 = dv.getUint16(meilleur + 6)
    const seg = segX2 >> 1
    const fin = meilleur + 14
    const debut = fin + segX2 + 2
    const delta = debut + segX2
    const plage = delta + segX2
    for (let i = 0; i < seg; i++) {
      const e = dv.getUint16(fin + i * 2)
      const s = dv.getUint16(debut + i * 2)
      const d = dv.getInt16(delta + i * 2)
      const ro = dv.getUint16(plage + i * 2)
      // 0xFFFF est le segment sentinelle obligatoire du format : le sauter
      // évite de fabriquer 65 000 entrées pour rien.
      if (s === 0xffff) continue
      for (let ch = s; ch <= e && ch <= 0xfffe; ch++) {
        // Le budget se décompte À L'ITÉRATION, pas aux entrées retenues : une
        // table piégée peut boucler des milliards de fois sans rien insérer.
        if (--reste <= 0) return { m, tronquee: true }
        let g: number
        if (ro === 0) g = (ch + d) & 0xffff
        else {
          const gi = plage + i * 2 + ro + (ch - s) * 2
          if (gi + 1 >= dv.byteLength) continue
          g = dv.getUint16(gi)
          if (g !== 0) g = (g + d) & 0xffff
        }
        if (g !== 0) m.set(ch, g)
      }
    }
  } else if (fmt === 12) {
    const groupes = dv.getUint32(meilleur + 12)
    for (let i = 0; i < groupes; i++) {
      const g = meilleur + 16 + i * 12
      if (g + 12 > dv.byteLength) break
      const s = dv.getUint32(g)
      const e = dv.getUint32(g + 4)
      const gid = dv.getUint32(g + 8)
      // Borne PAR GROUPE (un groupe corrompu couvre tout Unicode) ET budget
      // TOTAL : sans le second, quelques milliers de groupes bornés chacun
      // refont exactement le même gel.
      for (let ch = s; ch <= e && ch - s < 65536; ch++) {
        if (--reste <= 0) return { m, tronquee: true }
        m.set(ch, gid + (ch - s))
      }
    }
  }
  return { m, tronquee: false }
}

// ─────────────────────────── les contours d'un glyphe ────────────────────────

/** Points BRUTS d'un contour : `x, y` plus le drapeau « sur la courbe ». */
interface ContourBrut {
  x: Float64Array
  y: Float64Array
  sur: Uint8Array
}

/** Le maximum de segments par courbe quadratique. Un plafond, pas un réglage :
 * au-delà, on paie des points que le rasteriseur ne distingue plus (et un
 * chemin de repli non exercé est un bug en attente, leçon n°58 — celui-ci l'est
 * par les grandes tailles). */
const SEG_MAX = 24

/**
 * BUDGET DE TRAVAIL d'un décodage de glyphe — le nombre total de composants
 * visités, tous niveaux confondus.
 *
 * BORNER LA PROFONDEUR NE BORNE PAS LE TRAVAIL, et l'écart entre les deux est
 * une bombe : `K` composants pointant chacun vers le glyphe lui-même coûtent
 * `K + K² + … + K⁶` visites. La garde adverse l'a fabriquée et mesurée sur du
 * code compilé — **24 composants dans 320 octets = 2 249 ms**, courbe collée à
 * K⁶ au centième, et K = 100 dans 768 octets extrapolé à **trois heures et
 * demie**. Pire que le gel : `lirePolice` rendait un SUCCÈS (« lue, 0 contour »),
 * donc l'onglet mourait sur une fonte déclarée valide, autosave débouncée
 * comprise.
 *
 * Le plafond est un COMPTEUR TOTAL, pas une profondeur : c'est la grandeur qui
 * pilote le coût (leçon n°74 — plafonner ce qui coûte, pas ce qui se compte
 * facilement). 256 laisse deux ordres de grandeur de marge sur les vrais
 * composites : un diacritique vietnamien empile 3 à 4 composants sur 2 à
 * 3 niveaux.
 */
const BUDGET_COMPOSANTS = 256

/**
 * BUDGET DE TRAVAIL d'une `cmap`. Même classe de défaut, autre table : un
 * format 4 « bien formé » peut déclarer 32 768 segments couvrant chacun tout le
 * BMP, soit ~2,1 milliards d'itérations (~20 s de gel) sans qu'aucun offset ne
 * soit invalide. Un format 12 peut faire pire encore.
 *
 * 300 000 entrées : Arial Unicode, la plus grosse fonte du Mac, en déclare
 * ~50 000. Le dépassement ne jette pas la fonte — les caractères déjà lus sont
 * bons — mais il est NOMMÉ.
 */
const BUDGET_CMAP = 300000

class PoliceTT implements Police {
  readonly cle: string
  readonly famille: string
  readonly style: string
  readonly upem: number
  readonly ascender: number
  readonly descender: number
  readonly lineGap: number
  readonly souligneY: number
  readonly souligneEpaisseur: number
  readonly octets: ArrayBuffer

  private dv: DataView
  private glyfOff: number
  private loca: Uint32Array
  private nbGlyphes: number
  private cmap: Map<number, number>
  private hmtx: Table | null
  private nbHMetrics: number
  /** Cache des contours BRUTS par gid : le décodage `glyf` est le vrai coût, et
   * un mot retape ses mêmes lettres à chaque frappe. L'aplatissement, lui, est
   * refait — il dépend de la tolérance, donc de la taille. */
  private cacheBrut = new Map<number, ContourBrut[]>()
  /** Budget de composants du décodage EN COURS (cf. `BUDGET_COMPOSANTS`). */
  private budget = BUDGET_COMPOSANTS
  /** Glyphes dont le décodage a épuisé son budget : leur contour est INCOMPLET,
   * et ça se DIT. Un `Set` parce que le même gid ne doit être compté qu'une
   * fois, quel que soit le nombre de fois qu'on l'affiche. */
  private tronques = new Set<number>()
  /** La `cmap` a-t-elle été tronquée par son propre budget ? */
  private cmapTronquee = false

  constructor(cle: string, octets: ArrayBuffer, dv: DataView, base: number, t: Map<string, Table>) {
    this.cle = cle
    this.octets = octets
    this.dv = dv
    const head = t.get('head')!
    const maxp = t.get('maxp')!
    const hhea = t.get('hhea')
    this.upem = dv.getUint16(head.off + 18) || 1000
    this.nbGlyphes = dv.getUint16(maxp.off + 4)
    this.ascender = hhea ? dv.getInt16(hhea.off + 4) : Math.round(this.upem * 0.8)
    this.descender = hhea ? dv.getInt16(hhea.off + 6) : -Math.round(this.upem * 0.2)
    this.lineGap = hhea ? dv.getInt16(hhea.off + 8) : 0
    this.nbHMetrics = hhea ? dv.getUint16(hhea.off + 34) : 0
    this.hmtx = t.get('hmtx') ?? null
    const post = t.get('post')
    this.souligneY = post && post.len >= 12 ? dv.getInt16(post.off + 8) : -Math.round(this.upem * 0.1)
    this.souligneEpaisseur = post && post.len >= 12 ? dv.getInt16(post.off + 10) : Math.round(this.upem * 0.05)
    const noms = nomsDe(dv, t.get('name') ?? { off: 0, len: 0 })
    this.famille = noms.get(1) ?? 'Sans nom'
    // « Book » est le nom que DejaVu donne à son régulier ; l'oreille attend
    // « Regular », et deux mots pour la même chose dans une liste de styles est
    // exactement le genre de détail qui fait douter d'un choix.
    const brut = noms.get(2) ?? 'Regular'
    this.style = brut === 'Book' ? 'Regular' : brut
    const cm = lireCmap(dv, t.get('cmap') ?? { off: 0, len: 0 })
    this.cmap = cm.m
    this.cmapTronquee = cm.tronquee
    const glyf = t.get('glyf')!
    const loca = t.get('loca')!
    this.glyfOff = glyf.off
    const long = dv.getInt16(head.off + 50) === 1
    const n = this.nbGlyphes
    this.loca = new Uint32Array(n + 1)
    for (let i = 0; i <= n; i++) {
      const o = loca.off + (long ? i * 4 : i * 2)
      if (o + (long ? 4 : 2) > dv.byteLength) break
      this.loca[i] = long ? dv.getUint32(o) : dv.getUint16(o) * 2
    }
    void base
  }

  gid(cp: number): number {
    return this.cmap.get(cp) ?? 0
  }

  avance(gid: number): number {
    const h = this.hmtx
    if (h === null || this.nbHMetrics === 0) return Math.round(this.upem / 2)
    const k = Math.min(gid, this.nbHMetrics - 1)
    const o = h.off + k * 4
    if (o + 2 > this.dv.byteLength) return Math.round(this.upem / 2)
    return this.dv.getUint16(o)
  }

  alerte(): string | null {
    const bouts: string[] = []
    if (this.tronques.size > 0) {
      bouts.push(
        `${this.tronques.size} glyphe${this.tronques.size > 1 ? 's' : ''} trop complexe${this.tronques.size > 1 ? 's' : ''} (budget de ${BUDGET_COMPOSANTS} composants dépassé) — contour incomplet`,
      )
    }
    if (this.cmapTronquee) bouts.push(`table de caractères démesurée — lecture arrêtée à ${BUDGET_CMAP} entrées`)
    return bouts.length === 0 ? null : bouts.join(' ; ')
  }

  prechauffer(gid: number): void {
    this.brut(gid)
  }

  glyphe(gid: number, tolerance: number): Glyphe {
    const bruts = this.brut(gid)
    const contours: Float64Array[] = []
    for (const c of bruts) {
      const plat = aplatir(c, tolerance)
      if (plat !== null) contours.push(plat)
    }
    return { contours, avance: this.avance(gid) }
  }

  /**
   * Décode UNE fois par gid, sous BUDGET. Le résultat est mémorisé — budget
   * épuisé compris : un glyphe piégé se paie une fois, pas à chaque frappe.
   */
  private brut(gid: number): ContourBrut[] {
    const memo = this.cacheBrut.get(gid)
    if (memo !== undefined) return memo
    const out: ContourBrut[] = []
    this.budget = BUDGET_COMPOSANTS
    this.decoder(gid, 1, 0, 0, 1, 0, 0, 0, out)
    if (this.budget <= 0) {
      // NOMMÉ, pas subi : un glyphe tronqué en silence rendrait « lu, 0 contour »
      // — un succès indiscernable d'un échec (leçon n°64).
      this.tronques.add(gid)
    }
    this.cacheBrut.set(gid, out)
    return out
  }

  /**
   * Décode un glyphe `glyf`, composites compris. La matrice `(a b c d e f)` est
   * celle du parent : un composite est une transformation affine appliquée à un
   * autre glyphe, et l'accent d'un « é » n'existe que comme ça.
   *
   * DEUX bornes, et la seconde est celle qui compte. `prof` empêche la pile de
   * déborder ; `this.budget` empêche le TRAVAIL d'exploser — voir
   * `BUDGET_COMPOSANTS` : borner la profondeur à 5 laisse passer `K⁶` visites,
   * mesurées à 2,2 s pour K = 24 et extrapolées à trois heures et demie pour
   * K = 100, sur un fichier de 768 octets.
   */
  private decoder(
    gid: number, a: number, b: number, c: number, d: number, e: number, f: number,
    prof: number, out: ContourBrut[],
  ): void {
    if (gid >= this.nbGlyphes || prof > 5 || this.budget <= 0) return
    const debut = this.loca[gid]!
    const len = this.loca[gid + 1]! - debut
    if (len < 10) return // glyphe VIDE (l'espace) : loca[i] === loca[i+1]
    const dv = this.dv
    const o = this.glyfOff + debut
    if (o + len > dv.byteLength) return
    const nc = dv.getInt16(o)
    if (nc < 0) {
      let p = o + 10
      for (;;) {
        if (p + 4 > dv.byteLength) return
        // LE BUDGET SE DÉCOMPTE ICI, à chaque composant VISITÉ, et il est porté
        // par l'instance pour toute la durée du `brut()` : un compteur local à
        // l'appel se réinitialiserait à chaque niveau et ne bornerait rien.
        if (--this.budget <= 0) return
        const drapeaux = dv.getUint16(p)
        const sous = dv.getUint16(p + 2)
        p += 4
        let dx: number
        let dy: number
        if (drapeaux & 1) {
          dx = dv.getInt16(p)
          dy = dv.getInt16(p + 2)
          p += 4
        } else {
          dx = dv.getInt8(p)
          dy = dv.getInt8(p + 1)
          p += 2
        }
        // ARGS_ARE_XY_VALUES absent = les arguments sont des NUMÉROS DE POINT à
        // faire coïncider. Personne ne s'en sert en latin ; on place le
        // composant sans décalage plutôt que de lire des points au hasard.
        if (!(drapeaux & 2)) {
          dx = 0
          dy = 0
        }
        let a2 = 1
        let b2 = 0
        let c2 = 0
        let d2 = 1
        // F2Dot14 : entier signé 16 bits dont 14 bits de fraction.
        if (drapeaux & 8) {
          a2 = d2 = dv.getInt16(p) / 16384
          p += 2
        } else if (drapeaux & 0x40) {
          a2 = dv.getInt16(p) / 16384
          d2 = dv.getInt16(p + 2) / 16384
          p += 4
        } else if (drapeaux & 0x80) {
          a2 = dv.getInt16(p) / 16384
          b2 = dv.getInt16(p + 2) / 16384
          c2 = dv.getInt16(p + 4) / 16384
          d2 = dv.getInt16(p + 6) / 16384
          p += 8
        }
        this.decoder(
          sous,
          a2 * a + b2 * c, a2 * b + b2 * d,
          c2 * a + d2 * c, c2 * b + d2 * d,
          dx * a + dy * c + e, dx * b + dy * d + f,
          prof + 1, out,
        )
        if (!(drapeaux & 0x20)) break
      }
      return
    }
    const fins = new Uint16Array(nc)
    for (let i = 0; i < nc; i++) fins[i] = dv.getUint16(o + 10 + i * 2)
    const npts = nc === 0 ? 0 : fins[nc - 1]! + 1
    if (npts === 0) return
    let p = o + 10 + nc * 2
    p += 2 + dv.getUint16(p) // les instructions de hinting sont ignorées
    const drapeaux = new Uint8Array(npts)
    for (let i = 0; i < npts; ) {
      if (p >= dv.byteLength) return
      const fl = dv.getUint8(p++)
      drapeaux[i++] = fl
      if (fl & 8) {
        let r = dv.getUint8(p++)
        while (r-- > 0 && i < npts) drapeaux[i++] = fl
      }
    }
    const xs = new Int32Array(npts)
    const ys = new Int32Array(npts)
    let v = 0
    for (let i = 0; i < npts; i++) {
      const fl = drapeaux[i]!
      if (fl & 2) {
        const dxv = dv.getUint8(p++)
        v += fl & 16 ? dxv : -dxv
      } else if (!(fl & 16)) {
        v += dv.getInt16(p)
        p += 2
      }
      xs[i] = v
    }
    v = 0
    for (let i = 0; i < npts; i++) {
      const fl = drapeaux[i]!
      if (fl & 4) {
        const dyv = dv.getUint8(p++)
        v += fl & 32 ? dyv : -dyv
      } else if (!(fl & 32)) {
        v += dv.getInt16(p)
        p += 2
      }
      ys[i] = v
    }
    let s = 0
    for (let i = 0; i < nc; i++) {
      const n = fins[i]! - s + 1
      if (n > 0) {
        const cx = new Float64Array(n)
        const cy = new Float64Array(n)
        const sur = new Uint8Array(n)
        for (let k = 0; k < n; k++) {
          const j = s + k
          cx[k] = xs[j]! * a + ys[j]! * c + e
          cy[k] = xs[j]! * b + ys[j]! * d + f
          sur[k] = drapeaux[j]! & 1
        }
        out.push({ x: cx, y: cy, sur })
      }
      s = fins[i]! + 1
    }
  }
}

/**
 * APLATISSEMENT d'un contour TrueType.
 *
 * Un contour `glyf` alterne points SUR la courbe et points de CONTRÔLE
 * quadratiques, avec deux règles qu'il faut connaître pour ne pas produire des
 * lettres presque justes : (1) deux points de contrôle consécutifs impliquent
 * un point SUR la courbe à leur milieu ; (2) un contour peut n'avoir AUCUN
 * point sur la courbe (un « o » parfaitement ovale), et il faut alors en
 * synthétiser un.
 *
 * Le nombre de segments par courbe est ADAPTATIF : la flèche d'une quadratique
 * vaut `|P0 − 2C + P1| / 8`, donc `n = √(flèche / tolérance)` la ramène sous la
 * tolérance. Une subdivision fixe serait grossière sur les grandes lettres et
 * gaspilleuse sur les petites — c'est le raisonnement de la spline adaptative
 * du tessellateur (leçon n°2), appliqué aux glyphes.
 */
function aplatir(c: ContourBrut, tolerance: number): Float64Array | null {
  const n = c.x.length
  if (n < 2) return null
  const tol = tolerance > 1e-6 ? tolerance : 1e-6
  // Point de départ SUR la courbe, synthétisé au besoin.
  let d = -1
  for (let i = 0; i < n; i++) {
    if (c.sur[i]! === 1) {
      d = i
      break
    }
  }
  let x0: number
  let y0: number
  if (d < 0) {
    d = 0
    x0 = (c.x[0]! + c.x[n - 1]!) / 2
    y0 = (c.y[0]! + c.y[n - 1]!) / 2
  } else {
    x0 = c.x[d]!
    y0 = c.y[d]!
  }
  const pts: number[] = [x0, y0]
  let cx = x0
  let cy = y0
  let ctrlX = 0
  let ctrlY = 0
  let aCtrl = false
  const quad = (qx: number, qy: number, px: number, py: number): void => {
    const fx = cx - 2 * qx + px
    const fy = cy - 2 * qy + py
    const fleche = Math.hypot(fx, fy) / 8
    let seg = Math.ceil(Math.sqrt(fleche / tol))
    if (!(seg >= 1)) seg = 1
    else if (seg > SEG_MAX) seg = SEG_MAX
    for (let k = 1; k <= seg; k++) {
      const t = k / seg
      const u = 1 - t
      pts.push(u * u * cx + 2 * u * t * qx + t * t * px, u * u * cy + 2 * u * t * qy + t * t * py)
    }
    cx = px
    cy = py
  }
  // Le contour se parcourt en boucle : `d + n` inclus pour revenir au départ.
  for (let k = 1; k <= n; k++) {
    const i = (d + k) % n
    const px = c.x[i]!
    const py = c.y[i]!
    const sur = c.sur[i]! === 1
    if (!sur) {
      if (aCtrl) {
        // deux contrôles de suite : le point implicite est leur milieu
        quad(ctrlX, ctrlY, (ctrlX + px) / 2, (ctrlY + py) / 2)
      }
      ctrlX = px
      ctrlY = py
      aCtrl = true
    } else {
      if (aCtrl) quad(ctrlX, ctrlY, px, py)
      else {
        pts.push(px, py)
        cx = px
        cy = py
      }
      aCtrl = false
    }
  }
  // Fermeture : le dernier contrôle rejoint le point de départ.
  if (aCtrl) quad(ctrlX, ctrlY, x0, y0)
  else if (cx !== x0 || cy !== y0) pts.push(x0, y0)
  if (pts.length < 6) return null
  return Float64Array.from(pts)
}

// ────────────────────────────── la porte d'entrée ────────────────────────────

/**
 * Lit un fichier de fonte. Rend TOUTES ses faces (une collection `.ttc` en
 * porte plusieurs — les fontes système du Mac sont souvent des collections) ou
 * un refus NOMMÉ.
 *
 * `prefixe` sert à fabriquer des clefs stables : c'est le nom du fichier pour
 * un import, un identifiant fixe pour une fonte embarquée.
 */
export function lirePolice(octets: ArrayBuffer, prefixe: string): Police[] | RefusPolice {
  if (octets.byteLength < 12) return { erreur: 'fichier trop court pour être une fonte' }
  const dv = new DataView(octets)
  const sig = dv.getUint32(0)
  if (sig === TAG_OTTO) {
    return {
      erreur:
        'fonte OpenType/CFF (contours PostScript) — non lue. Le vectoriel du projet lit les contours TrueType (`glyf`) ; un décodeur CFF est un second parseur, il n’est pas dans cette tranche.',
    }
  }
  if (sig === TAG_WOFF || sig === TAG_WOF2) {
    return {
      erreur:
        'fonte WOFF/WOFF2 (compressée) — non lue. Convertissez-la en `.ttf`, ou déposez la version d’origine : la décompression est un second décodeur.',
    }
  }
  const bases: number[] = []
  if (sig === TAG_TTCF) {
    const n = dv.getUint32(8)
    for (let i = 0; i < n && i < 64; i++) {
      const o = 12 + i * 4
      if (o + 4 <= dv.byteLength) bases.push(dv.getUint32(o))
    }
  } else if (sig === TAG_TRUETYPE || sig === TAG_TRUE) {
    bases.push(0)
  } else {
    return { erreur: `signature inconnue (0x${sig.toString(16)}) — ce n’est pas une fonte TrueType` }
  }
  const out: Police[] = []
  const refus: string[] = []
  for (let i = 0; i < bases.length; i++) {
    const base = bases[i]!
    /**
     * `repertoire` EST DANS LE TRY, et ce n'était pas le cas : une collection
     * dont l'offset de face pointe au-delà du fichier fait lever `DataView` par
     * `RangeError`, hors de toute protection — trois variantes mesurées par la
     * garde. Le `try` doit couvrir TOUT ce qui touche des octets étrangers, pas
     * seulement le constructeur : c'est la lecture qui est hostile, pas
     * l'objet qu'on en tire.
     */
    try {
      const t = repertoire(dv, base)
      const manque = ['head', 'maxp', 'glyf', 'loca', 'cmap'].filter((n) => !t.has(n))
      if (manque.length > 0) {
        // Une face de collection sans `glyf` est presque toujours une face CFF :
        // on NOMME ce qu'on saute au lieu de rendre une liste mystérieusement
        // courte (la même exigence que la liste de polices elle-même).
        refus.push(`face ${i + 1} : table${manque.length > 1 ? 's' : ''} ${manque.join(', ')} absente${manque.length > 1 ? 's' : ''}`)
        continue
      }
      out.push(new PoliceTT(`${prefixe}#${i}`, octets, dv, base, t))
    } catch (e) {
      refus.push(`face ${i + 1} : ${(e as Error).message}`)
    }
  }
  if (out.length === 0) {
    return {
      erreur:
        refus.length > 0
          ? `aucune face lisible — ${refus.join(' ; ')}`
          : 'aucune face lisible dans ce fichier',
    }
  }
  return out
}
