import { hsvToRgb, rgbToHsv } from './couleur-pur'
import type { OpPhoto } from './types'

/**
 * LES FORMULES DES AJUSTEMENTS DE COULEUR, SANS DOM (image-T8b) — extraites de
 * `ajust.ts`, qui les importe : la MÊME écriture sert l'encre (le menu Ajustements,
 * la passe budgétée) et les photos, dont le Worker du décodeur CUIT les niveaux
 * texel par texel (`cuiseur`). Deux écritures d'une même formule finissent par
 * diverger au premier arrondi (leçon n°66) — c'est pour cela que la photo est
 * exacte AU BIT, et non à ±1 : il n'y a qu'une fonction.
 *
 * Ce module ne connaît ni le DOM, ni le document, ni Pixi : des entiers 0xrrggbb
 * entrent, des entiers sortent.
 */

/**
 * Le réglage : une valeur par CANAL, indexée par la clef du canal. Un `Record`
 * et non trois champs nommés depuis la T2 — les effets n'ont ni le même nombre
 * de canaux ni les mêmes noms (HSB en a 3, Color Balance 9, Inverser 0), et
 * trois champs auraient fait de chaque effet nouveau un cas particulier dans la
 * coquille. La forme `{h, s, b}` du banc T1 reste valide telle quelle.
 */
export type Reglage = Record<string, number>

/** Lecture d'un canal : absent = 0. La seule porte de lecture du réglage, pour
 * qu'un canal jamais touché ne se distingue pas d'un canal remis à zéro. */
export function lire(r: Reglage, clef: string): number {
  return r[clef] ?? 0
}

/** Une PLAGE TONALE — un onglet de plus au-dessus des canaux. */
export interface AjustOngletDef {
  clef: string
  nom: string
  titre: string
}

/**
 * Luminance Rec. 709 sur des composantes 0-255 — la GRANDEUR VERS LAQUELLE une
 * désaturation ramène une encre.
 *
 * Mêmes poids que `tintLuma` (teinte de sélection) et que le `luminance` des
 * thèmes, et ce n'est pas une troisième vérité : ces trois-là ne répondent pas à
 * la même question (quel accent poser ? un thème est-il lisible ? quel gris a la
 * même clarté que cette couleur ?), elles partagent seulement une formule de
 * proxy perceptuel. Les fondre en une seule est un chantier légitime, pas un
 * effet de bord de cette tranche.
 */
export function luma(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Approche `c` de `cible` de `t` (0 → 1), sur 0-255. Une seule algèbre pour
 * les quatre poussées de la fonction ci-dessous : ce sont les CIBLES qui
 * changent, jamais le calcul. */
function vers(c: number, cible: number, t: number): number {
  return Math.round(c + (cible - c) * t)
}

/**
 * HSB sur UNE couleur d'encre : `0xrrggbb` → `0xrrggbb`.
 *
 * NEUTRE EN TÊTE (leçon n°76) : les trois réglages à zéro rendent l'entier
 * d'entrée LUI-MÊME, sans aller-retour TSV ni arrondi. Le précédent de la
 * maison est `colordyn.ts:207` (`if (neutreActif) return primaire`), et c'est le
 * même raisonnement : une identité mathématique qui traverse une machinerie
 * d'échantillonnage n'est pas une identité numérique. Chaque canal porte EN
 * PLUS sa propre porte : régler la seule teinte ne fait pas passer la couleur
 * par les deux autres étages.
 *
 * TROIS CANAUX, TROIS ALGÈBRES, et le choix de chacune est un arbitrage mesuré
 * — la version naïve « tout en TSV » a été écrite d'abord, et deux de ses trois
 * canaux étaient inutilisables :
 *
 * 1. **TEINTE** = rotation sur la roue. Le seul canal qui EXIGE l'aller-retour
 *    TSV : une rotation de teinte n'a pas d'expression en RVB. Sur un gris pur
 *    elle ne fait rien, et c'est juste — la roue n'a pas de position à
 *    saturation nulle.
 * 2. **SATURATION** = vers le GRIS DE MÊME LUMINANCE (négatif) ou vers la
 *    couleur PURE (positif). Pas `s` de TSV poussé vers 0 : dans TSV, `s = 0`
 *    à `v = 1` c'est du BLANC — un rouge vif désaturé à fond y devient blanc au
 *    lieu de gris (mesuré : `ff3b30` → `ffffff`). Toute une moitié de course
 *    aurait délavé le dessin au lieu de le décolorer.
 * 3. **LUMINOSITÉ** = vers le NOIR (négatif) ou vers le BLANC (positif) — le
 *    motif exact des canaux Lightness/Darkness de `colordyn.ts`. Pas `v` de TSV
 *    poussé vers 1 : `v` d'une couleur saturée vaut DÉJÀ 1, si bien que le
 *    curseur était MORT sur toute sa moitié droite pour toutes les encres vives
 *    (mesuré : `ff3b30` à +40 % rendait `ff3b30`). Une réponse imperceptible est
 *    inexistante pour la main (leçon n°18).
 */
/** Le neutre de HSB, écrit UNE fois : la porte en tête de `ajusterRgb` et le
 * `neutre` de la déclaration sont le MÊME appel. Ils étaient deux expressions
 * jumelles, ce que la leçon n°66 punit — et une sonde qui les compare vaut moins
 * qu'une écriture qui rend la divergence impossible. */
export function hsbNeutre(r: Reglage): boolean {
  return lire(r, 'h') === 0 && lire(r, 's') === 0 && lire(r, 'b') === 0
}

export function ajusterRgb(rgb: number, r: Reglage): number {
  if (hsbNeutre(r)) return rgb
  return ajusterHsb(rgb, lire(r, 'h'), lire(r, 's'), lire(r, 'b'))
}

/** Le CORPS de `ajusterRgb`, sur trois NOMBRES (image-T8b) : la photo cuite au
 * Worker l'appelle sans relire un `Reglage` à chaque texel. Trois zéros rendent
 * l'entier d'entrée (chaque canal a sa porte), comme le neutre en tête. */
export function ajusterHsb(rgb: number, h: number, s: number, b: number): number {
  let rr = (rgb >> 16) & 255
  let gg = (rgb >> 8) & 255
  let bb = rgb & 255
  if (h !== 0) {
    const hsv = rgbToHsv(rr, gg, bb)
    // La roue BOUCLE : un décalage sort du domaine par les deux bouts.
    const o = hsvToRgb((((hsv[0] + h) % 360) + 360) % 360, hsv[1], hsv[2])
    rr = o[0]
    gg = o[1]
    bb = o[2]
  }
  // Un gris PUR n'a pas de teinte : la saturer inventerait la teinte 0 (du
  // rouge) à partir de rien. Les quasi-gris, eux, en ont une — faible, mais
  // réelle : ils montent normalement.
  if (s !== 0 && !(s > 0 && rr === gg && gg === bb)) {
    const t = Math.abs(s) / 100
    if (s < 0) {
      const l = luma(rr, gg, bb)
      rr = vers(rr, l, t)
      gg = vers(gg, l, t)
      bb = vers(bb, l, t)
    } else {
      const hsv = rgbToHsv(rr, gg, bb)
      const pur = hsvToRgb(hsv[0], 1, hsv[2])
      rr = vers(rr, pur[0]!, t)
      gg = vers(gg, pur[1]!, t)
      bb = vers(bb, pur[2]!, t)
    }
  }
  if (b !== 0) {
    const t = Math.abs(b) / 100
    const cible = b > 0 ? 255 : 0
    rr = vers(rr, cible, t)
    gg = vers(gg, cible, t)
    bb = vers(bb, cible, t)
  }
  return (rr << 16) | (gg << 8) | bb
}

// ═══════════════ T2 — Color Balance ═══════════════

/** Les trois plages tonales, dans l'ordre du handbook. */
export const ONGLETS_BALANCE: AjustOngletDef[] = [
  { clef: 'o', nom: 'Ombres', titre: 'Agit surtout sur les encres SOMBRES' },
  { clef: 'm', nom: 'Tons moyens', titre: 'Agit surtout sur les encres de clarté moyenne' },
  { clef: 'h', nom: 'Hautes lumières', titre: 'Agit surtout sur les encres CLAIRES' },
]

/** Les trois axes appariés, dans l'ordre du handbook. Chaque axe agit sur UN
 * canal RVB : ajouter du cyan, c'est retirer du rouge — ce sont deux façons de
 * dire la même chose, et c'est ce qui rend le curseur monotone d'un bout à
 * l'autre au lieu d'avoir un point mort au milieu. */
export const AXES: Array<{ clef: string; nom: string; canal: 0 | 1 | 2 }> = [
  { clef: 'rc', nom: 'Rouge ↔ Cyan', canal: 0 },
  { clef: 'vm', nom: 'Vert ↔ Magenta', canal: 1 },
  { clef: 'bj', nom: 'Bleu ↔ Jaune', canal: 2 },
]

/** Les clefs `axe_plage` des neuf canaux, composées UNE fois (image-T8b) : composer
 * la chaîne à chaque couleur coûtait ~1,6 µs — invisible sur les quelques couleurs
 * d'un dessin, 19 s sur une photo de 12 Mpx cuite au Worker (mesuré). Même ordre,
 * mêmes clefs, même arithmétique : l'encre rend le même entier. */
const CLES_AXES: readonly (readonly string[])[] = AXES.map((a) => ONGLETS_BALANCE.map((p) => `${a.clef}_${p.clef}`))
/** Les mêmes, à plat : l'ordre des neuf valeurs d'une op `balance` (`types.ts`). */
const CLES_BALANCE = CLES_AXES.flat()

/**
 * POIDS d'une PLAGE TONALE pour une luminance donnée — la pièce où se joue la
 * divergence §2.2 du plan, et elle mérite d'être lue avant d'être jugée.
 *
 * `l01` est la luminance Rec. 709 du TRAIT, ramenée dans [0, 1]. Les trois poids
 * forment une **partition de l'unité** : ils somment exactement à 1 pour toute
 * luminance (sous 0,5 : `(1−2l) + 2l + 0` ; au-dessus : `0 + (2−2l) + (2l−1)`).
 * C'est la propriété qui compte, parce qu'elle garantit qu'un même réglage posé
 * sur les TROIS plages agit uniformément — donc qu'on ne peut pas fabriquer un
 * trou tonal en réglant les trois pareil.
 *
 * ⚠️ LA DIVERGENCE, écrite ici parce que c'est ici qu'elle naît : chez
 * Procreate, ce poids se calcule par PIXEL ; chez nous par TRAIT, qui n'a
 * qu'une couleur donc qu'une luminance. Un trait sombre est traité comme un
 * tout, y compris là où il croise du clair. C'est plus grossier, et c'est
 * exactement ce que veut dire « une couleur par trait » — à juger à l'usage,
 * pas à cacher (dossier de vague, arbitrage annoncé).
 */
export function poidsPlage(clef: string, l01: number): number {
  if (clef === 'o') return l01 >= 0.5 ? 0 : 1 - 2 * l01
  if (clef === 'h') return l01 <= 0.5 ? 0 : 2 * l01 - 1
  return l01 < 0.5 ? 2 * l01 : 2 - 2 * l01
}

/**
 * COLOR BALANCE sur UNE couleur d'encre.
 *
 * NEUTRE EN TÊTE, comme partout (leçon n°76) : les neuf réglages à zéro rendent
 * l'entier d'entrée, sans lire la luminance ni pondérer quoi que ce soit. Et le
 * neutre est indépendant de la PLAGE choisie — le sélecteur ne fait que dire
 * quels trois curseurs sont sous la main, il n'est pas un réglage.
 *
 * L'algèbre est celle de la T1, `vers()`, pour la même raison : un axe pousse
 * son canal RVB vers 255 (côté primaire) ou vers 0 (côté complémentaire), donc
 * la course est monotone, les deux extrêmes sont exactement atteignables, et
 * rien n'écrête. Une addition brute `c + t·255` aurait saturé bien avant le bout
 * du curseur, c'est-à-dire un curseur mort sur sa fin de course.
 *
 * La somme pondérée des trois plages reste dans [−1, 1] : les poids somment à 1
 * et chaque valeur est bornée à ±1. Aucun écrêtage à prévoir, donc, et c'est
 * démontré plutôt que constaté.
 */
export function equilibrerRgb(rgb: number, r: Reglage): number {
  if (balanceNeutre(r)) return rgb
  return equilibrerValeurs(rgb, valeursBalance(r))
}

/** Les neuf valeurs d'un réglage de balance, dans l'ordre axes × plages — celui de
 * l'op `balance` d'une photo (image-T8b-2, le menu les pose telles quelles). */
export function valeursBalance(r: Reglage): number[] {
  return CLES_BALANCE.map((k) => lire(r, k))
}

/** Le CORPS de `equilibrerRgb`, sur les neuf VALEURS dans l'ordre axes × plages
 * (image-T8b) : relire neuf clefs d'un `Reglage` par texel coûtait plus que toute
 * la formule (accès par clef variable). Neuf zéros rendent l'entier d'entrée. */
export function equilibrerValeurs(rgb: number, v: readonly number[]): number {
  const c = [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255]
  // La luminance se lit sur la couleur D'ORIGINE, une fois, avant toute
  // poussée : la pondérer par un canal déjà déplacé ferait dépendre le résultat
  // de l'ordre des trois axes.
  const l01 = luma(c[0]!, c[1]!, c[2]!) / 255
  const np = ONGLETS_BALANCE.length
  for (let i = 0; i < AXES.length; i++) {
    const axe = AXES[i]!
    let t = 0
    for (let k = 0; k < np; k++) {
      const x = v[i * np + k]!
      if (x !== 0) t += (x / 100) * poidsPlage(ONGLETS_BALANCE[k]!.clef, l01)
    }
    if (t === 0) continue
    c[axe.canal] = vers(c[axe.canal]!, t > 0 ? 255 : 0, Math.abs(t))
  }
  return (c[0]! << 16) | (c[1]! << 8) | c[2]!
}

export function balanceNeutre(r: Reglage): boolean {
  for (const cles of CLES_AXES) {
    for (const c of cles) {
      if (lire(r, c) !== 0) return false
    }
  }
  return true
}

// ═══════════════ T2 — Inverser ═══════════════

/**
 * INVERSER : `255 − c` par canal, soit un XOR sur les 24 bits.
 *
 * Le premier effet SANS réglage, et il n'a donc PAS de neutre : `neutre` rend
 * toujours faux, et c'est exact — ouvrir Inverser, c'est déjà demander quelque
 * chose. Ce n'est pas une exception à la leçon n°76 mais son autre face : le
 * court-circuit d'identité de la coquille (`identite`) ne dépend PAS du neutre
 * d'un effet, si bien qu'annuler une inversion rend les couleurs de base au bit
 * exactement comme annuler un HSB à zéro.
 *
 * L'involution est exacte (`0xffffff ^ (0xffffff ^ x) === x`) : appliquer deux
 * fois rend le document au bit, sans passer par l'historique.
 */
export function inverserRgb(rgb: number): number {
  return 0xffffff ^ rgb
}

// ═══════════════ Les photos (image-T8b) ═══════════════

/** L'INDEX DE LUMINANCE d'une couleur, 0-255 arrondi — l'entrée de la Carte de
 * dégradé : `mapperRgb` (l'encre) et l'op `lut-luma` (les photos) le lisent ici. */
export function indexLuma(rgb: number): number {
  return Math.max(0, Math.min(255, Math.round(luma((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255))))
}

/** Une valeur bornée à ±`m` — les bornes de `ajustementsLus`, tenues AUSSI ici :
 * une liste posée en mémoire sans passer par la lecture (une porte d'API oubliée)
 * ne fait pas sortir les formules de 0-255 (la couleur reconstruite reste un
 * octet par canal, jamais un débordement d'un canal sur l'autre). */
function borne(v: number, m: number): number {
  return v > m ? m : v < -m ? -m : v
}

/**
 * UNE OPÉRATION DE PHOTO, PRÉPARÉE : la fonction `0xrrggbb` → `0xrrggbb` qu'elle
 * est, par les fonctions mêmes de l'encre — son réglage bâti UNE fois (et non à
 * chaque texel). La cuisson du Worker (`cuiseur`) et l'ORACLE du banc
 * (`appliquerOp`, `__encre.ajustOracle`) passent par elle : ce que le Worker cuit
 * et ce que le banc attend sont la même fonction, donc l'écart attendu est NUL.
 */
export function preparerOp(op: OpPhoto): (rgb: number) => number {
  switch (op.g) {
    case 'hsb': {
      const h = borne(op.h, 180)
      const s = borne(op.s, 100)
      const b = borne(op.b, 100)
      return (rgb) => ajusterHsb(rgb, h, s, b)
    }
    case 'balance': {
      const v = CLES_BALANCE.map((_, i) => borne(op.v[i] ?? 0, 100))
      return (rgb) => equilibrerValeurs(rgb, v)
    }
    case 'inverser':
      return inverserRgb
    case 'lut-canaux': {
      const l = op.lut
      return (rgb) => (l[(rgb >> 16) & 255]! << 16) | (l[256 + ((rgb >> 8) & 255)]! << 8) | l[512 + (rgb & 255)]!
    }
    case 'lut-luma': {
      const l = op.lut
      return (rgb) => {
        const k = indexLuma(rgb)
        return (l[k]! << 16) | (l[256 + k]! << 8) | l[512 + k]!
      }
    }
  }
}

/** UNE opération sur UNE couleur droite — l'oracle du banc. */
export function appliquerOp(op: OpPhoto, rgb: number): number {
  return preparerOp(op)(rgb)
}

/** Le cache de cuisson : 2¹⁸ couleurs (2 Mo), réutilisé d'une cuisson à l'autre. */
const BITS_CACHE = 18
const clesCache = new Int32Array(1 << BITS_CACHE)
const valsCache = new Int32Array(1 << BITS_CACHE)

/**
 * LA CUISSON D'UN NIVEAU (le Worker du décodeur, `niveau`) : chaque texel VISIBLE
 * d'octets RVBA à alpha DROIT (`getImageData`) passe par la liste, dans l'ordre —
 * AVANT la prémultiplication, comme l'encre ajuste une couleur et non un mélange.
 * Un texel d'alpha nul n'a pas de couleur (la prémultiplication l'annule) : sauté.
 *
 * Rend le CUISEUR de la liste : `(d, k0, k1)` cuit les octets `[k0, k1)` — le Worker
 * le fait PAR BANDES de lignes et vérifie entre deux qu'on ne l'a pas annulé
 * (image-T8b, garde : une cuisson de 4 096² dure des secondes ; elle ne doit pas
 * aller au bout pour une liste déjà remplacée).
 *
 * MÉMOÏSÉE, parce que la liste est une fonction PURE de la couleur : la couleur
 * précédente d'abord (les plages unies : ciel, fond, aplat d'un scan), puis un
 * cache à correspondance directe de 2¹⁸ couleurs — une photo a beaucoup moins de
 * couleurs distinctes que de texels. Le résultat est le même entier qu'un calcul
 * direct (exact au bit, c'est la même fonction) ; seul le temps change. Aucune
 * table des 2²⁴ couleurs (64 Mo) sur l'Air. Le pire cas — un bruit où presque
 * chaque texel est une couleur neuve — reste un calcul par texel, mesuré au banc.
 * Un cuiseur à la fois (le cache est celui du module) : le Worker n'en mène qu'un.
 */
export function cuiseur(ops: readonly OpPhoto[]): (d: Uint8ClampedArray, k0: number, k1: number) => void {
  const f = ops.map(preparerOp)
  const n = f.length
  const masque = (1 << BITS_CACHE) - 1
  // −1 n'est jamais une couleur 24 bits : le cache est vide pour cette liste.
  clesCache.fill(-1)
  let avant = -1
  let apres = 0
  return (d, k0, k1) => {
    for (let k = k0; k < k1; k += 4) {
      if (d[k + 3] === 0) continue
      const rgb = (d[k]! << 16) | (d[k + 1]! << 8) | d[k + 2]!
      if (rgb !== avant) {
        const h = (Math.imul(rgb, 0x9e3779b1) >>> (32 - BITS_CACHE)) & masque
        if (clesCache[h] === rgb) apres = valsCache[h]!
        else {
          let c = rgb
          for (let i = 0; i < n; i++) c = f[i]!(c)
          clesCache[h] = rgb
          valsCache[h] = c
          apres = c
        }
        avant = rgb
      }
      d[k] = (apres >> 16) & 255
      d[k + 1] = (apres >> 8) & 255
      d[k + 2] = apres & 255
    }
  }
}
