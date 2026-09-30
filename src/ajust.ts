import { jeton, onApparence } from './theme'
import { fxEstLongueur, fxLongueur, fxNeutre } from './fx'
import type { MasqueTrait } from './fx'
import { hexToRgb, hsvToRgb, rgbToHsv } from './palette'
import { pressionDe } from './pressure'
import { togglePopover } from './tools'
import { estBoutGomme } from './types'

/**
 * VAGUE 9 — LE MENU AJUSTEMENTS ET SES EFFETS DE COULEUR.
 *
 * T1 (coquille non destructive + HSB), puis T2 (Color Balance + Inverser). Le
 * menu (`docs/vague9-tranches.md` §2.1) et les effets qui le traversent : le
 * mode nommé, le geste de réglage, la passe budgétée, la sortie honnête.
 *
 * CE QUE LA T2 A CHANGÉ DANS LA COQUILLE, et pourquoi c'est le contraire d'un
 * cas particulier : un effet DÉCLARE ses canaux et ses plages (`AJUST_DEFS`), et
 * tout le reste s'y règle — la barre bâtit ses onglets, le glissement lit les
 * bornes du canal actif, la lecture nomme les unités, l'auto-test balaie les
 * effets. Color Balance a neuf canaux répartis en trois plages tonales,
 * Inverser n'en a AUCUN (ni rail, ni « Réinitialiser », et un posé qui ne
 * dessine toujours pas) : deux formes que la T1 n'aurait pas pu porter, et
 * aucune ligne de `if (effet === …)` pour les distinguer.
 *
 * CE MODULE NE CONNAÎT PAS LE DOCUMENT. Il tient un réglage, une cible figée et
 * deux curseurs ; c'est `main.ts` (l'hôte) qui sait ce qu'est un trait, un
 * chunk, une tuile. La frontière est celle de `region.ts` : le module fait
 * l'état et le geste, l'hôte fait la matière.
 *
 * ⚠️ NE PAS CONFONDRE avec `reference.ts`, qui exporte déjà `ouvrirAjustement`
 * / `fermerAjustement` / `layoutAjustement` — c'est le cadrage de l'IMAGE DE
 * RÉFÉRENCE (7.9), un tout autre sujet. D'où le préfixe `ajust` ici, choisi
 * pour que les deux familles ne se ressemblent pas dans une liste d'imports.
 *
 * LES TROIS PROMESSES DE LA TRANCHE, et où elles sont tenues :
 *
 * 1. **Le neutre est un COURT-CIRCUIT** (leçon n°76) — première ligne de chaque
 *    algèbre. Réglages à zéro : aucune conversion TSV, aucune pondération
 *    tonale, aucune quantification, l'entier d'entrée ressort tel quel. C'est ce
 *    qui rend « ouvrir, ne rien toucher, ressortir » bit-identique par
 *    CONSTRUCTION, et non par mesure.
 * 2. **Rien ne s'engage en silence** (arbitrage 3) — `fermerAjust(false)` lève
 *    le court-circuit d'IDENTITÉ (`identite`) et repasse sur TOUTE la cible :
 *    les couleurs de base reviennent au bit, sans opération inverse rejouée
 *    (doctrine du re-swap de la 3E). Porté par la coquille et non par le neutre
 *    d'un effet, parce qu'**Inverser n'a pas de neutre** : ouvrir Inverser,
 *    c'est déjà demander l'inversion. Échap, « Annuler » et la fermeture du
 *    mode passent tous par là.
 * 3. **L'aperçu ne touche ni les tuiles ni la persistance** (arbitrage 5) — il
 *    n'appelle QUE `hote.peindre`, dont c'est tout le contrat ; les tuiles, le
 *    disque, la vignette et l'historique n'existent que dans `hote.engager`.
 *
 * CE QUE L'APERÇU ÉCRIT, ET POURQUOI CE N'EST PAS UN ENGAGEMENT. Il écrit la
 * couleur de document EN MÉMOIRE (`s.color`), pas seulement le tampon GPU du
 * chunk — parce que la cuisson ET la recuisson de LOD relisent `s.color` par
 * elles-mêmes (`chunkfield.ts`, deux sites). Un aperçu qui ne vivrait que dans
 * les tampons se DÉFERAIT au premier changement de zoom : c'est exactement la
 * leçon n°66, celle des deux constructeurs d'options de tessellation, et elle a
 * déjà mordu la teinte de sélection. Une seule vérité relue par tous les chemins
 * de rendu, donc — et rien d'autre : ni tuile invalidée, ni octet écrit sur le
 * disque, ni pas d'annulation poussé. La sortie sans « Appliquer » réécrit les
 * couleurs de base.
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
function lire(r: Reglage, clef: string): number {
  return r[clef] ?? 0
}

/**
 * UN CANAL d'un effet : ce qu'il vaut, comment il s'appelle, dans quelle unité.
 * L'unité fait partie de la grandeur (leçon n°78 : un chiffre affiché sans ses
 * hypothèses est invérifiable).
 *
 * `onglet` (Color Balance) range le canal dans une PLAGE TONALE : les canaux
 * d'une même plage s'affichent ensemble, le sélecteur choisit laquelle. Absent =
 * le canal est visible quel que soit l'onglet, ce qui est le cas de HSB.
 */
export interface AjustCanalDef {
  clef: string
  nom: string
  min: number
  max: number
  unite: string
  titre: string
  onglet?: string
  /**
   * CANAL CONTINU — sa valeur n'est PAS arrondie à l'unité.
   *
   * Tous les autres canaux de la vague sont des réglages qu'on lit (« 40 % »,
   * « 12 u ») : l'arrondi y rend la lecture stable et ne coûte rien. Les
   * coordonnées d'un DISQUE ne sont pas des réglages qu'on lit, ce sont des
   * positions du monde — et l'arrondi y faisait deux dégâts : la position écran
   * se quantifiait sur un pas de `zoom` px (6 px de saut à ×6, 40 à ×40), et
   * surtout, entre deux crans, `reglerUn` rendait FAUX, donc `generation()`
   * n'était jamais appelée : **l'aperçu était mort entre les sauts**.
   *
   * Déclaré sur le CANAL et lu par l'unique porte d'écriture — pas une seconde
   * porte : l'invariant d'aliasing de la T6 (« jamais de mutation en place d'un
   * Record de passe ») tient précisément parce que l'écriture passe par un seul
   * endroit.
   */
  continu?: true
}

/** Une PLAGE TONALE — un onglet de plus au-dessus des canaux. */
export interface AjustOngletDef {
  clef: string
  nom: string
  titre: string
}

/**
 * UN EFFET DU MENU — ce que la coquille a besoin d'en savoir.
 *
 * Son nom à l'écran, ses canaux (zéro pour Inverser — la barre s'adapte, elle
 * ne fait pas de cas particulier), ses onglets, sa porte de neutre. Ajouter un
 * effet, c'est ajouter une entrée à `AJUST_DEFS` ; la barre, le glissement, la
 * passe budgétée, l'op d'historique et les portes de banc suivent sans une
 * ligne.
 *
 * `neutre` est SÉPARÉ de l'algèbre bien que celle-ci porte déjà sa propre porte
 * en tête : la coquille a besoin de la question « ce réglage change-t-il quelque
 * chose ? » sans avoir une couleur sous la main (pour l'engagement à vide, pour
 * la lecture). Deux expressions du même fait, donc — et c'est le genre de
 * doublon que la leçon n°66 punit. Elles sont écrites l'une SOUS l'autre, dans
 * le même objet, et l'auto-test les compare sur tout le domaine.
 */
interface AjustDefCommun {
  nom: string
  canaux: AjustCanalDef[]
  onglets: AjustOngletDef[]
  /**
   * ÉDITEUR à monter dans la barre, à la place (ou en plus) des curseurs. `'courbes'`
   * en T3, et c'est le seul aujourd'hui. Une CAPACITÉ déclarée, pas une identité
   * d'effet : le seul site qui la lit monte l'éditeur nommé, il ne demande jamais
   * « est-ce que c'est Curves ? ».
   *
   * Un effet à éditeur porte son état AILLEURS que dans `Reglage` (une courbe
   * n'est pas un nombre) : ses `neutre`/`couleur` lisent l'état du module. C'est
   * la seule entorse à « tout l'effet tient dans sa déclaration », elle est
   * assumée, et elle est bornée à ce champ-là.
   */
  editeur?: string
  neutre(r: Reglage): boolean
}

/**
 * VOIE V — l'effet réécrit la COULEUR DE CHAQUE TRAIT (T1→T4).
 *
 * Le résultat est *une autre couleur d'encre*, donc exprimable dans le modèle :
 * le zoom infini reste parfait, l'undo est exact au bit, les tuiles recuisent
 * la vraie couleur, l'export sort juste.
 */
interface AjustDefV extends AjustDefCommun {
  voie: 'V'
  couleur(rgb: number, r: Reglage): number
}

/**
 * VOIE R — l'effet est une PASSE DE RENDU sur le calque composé (T5→T8).
 *
 * Le résultat est *un voisinage de pixels* : un flou n'a aucune expression dans
 * « une couleur par trait », et il n'en aura jamais. Un effet R ne déclare donc
 * NI `couleur` NI la moindre algèbre d'encre — le type l'en empêche — il
 * déclare le NOM DE SA PASSE, que l'hôte sait poser sur un calque. C'est
 * l'union discriminée qui tient la promesse : on ne peut pas écrire un effet
 * raster qui recolore par mégarde, ni un effet de couleur sans algèbre.
 *
 * Son réglage vit dans le MÊME `Reglage` que les autres (un rayon est un
 * nombre) : le glissement, le rail, la lecture, « Réinitialiser » et le neutre
 * marchent sans une ligne de plus. Ce qui change est ce que la coquille FAIT
 * d'une génération — repeindre des traits, ou reposer un paramètre de rendu.
 */
interface AjustDefR extends AjustDefCommun {
  voie: 'R'
  passe: string
  /**
   * LE GLISSÉ DONNE DEUX GRANDEURS — c'est le geste du Motion Blur, et le
   * handbook est explicite (`adjustments.md` l.81 : « glisser dans n'importe
   * quelle direction (dont diagonale) définit intensité ET direction »).
   *
   * Une CAPACITÉ déclarée, comme `editeur` : le site qui la lit règle deux
   * canaux au lieu d'un, il ne demande jamais « est-ce que c'est Motion ? ».
   * Absent = glissé horizontal ordinaire, celui de tous les autres effets.
   */
  geste2D?: { angle: string; longueur: string }
  /**
   * Le canal qui reçoit l'INDEX de l'onglet courant (Bruit : Clouds/Billows/
   * Ridges). Un onglet choisit d'ordinaire ce qu'on a SOUS LA MAIN sans rien
   * régler ; ici il choisit une variante de l'algèbre, donc il DOIT descendre
   * dans le réglage — sinon la passe ne saurait pas ce que l'utilisateur a
   * choisi, et l'onglet serait un indicateur sans effet (leçon n°83).
   * Déclaré plutôt que codé en dur : le prochain effet à variantes l'hérite.
   */
  ongletCanal?: string
  /**
   * DISQUE MANIPULABLE — un point du MONDE que l'utilisateur pose sur le canvas
   * (le « Focal Point » du handbook, l.«Chromatic Aberration»). Nomme les deux
   * canaux qui portent sa position ; absent = l'effet n'a pas de disque.
   *
   * CAPACITÉ déclarée, comme `editeur` et `geste2D` : le site qui la lit dessine
   * le disque et le saisit, il ne demande jamais « est-ce l'aberration ? ». La
   * T8 (Perspective Blur) la reprendra telle quelle.
   *
   * La position vit dans le `Reglage` en DEUX CANAUX NUMÉRIQUES, en unités
   * MONDE. Ce n'est pas un détail d'encodage : `layer-fx` porte le Reglage
   * entier, donc l'undo la rend, la persistance et le `.encre` la transportent,
   * et `fxSignature` la compare — sans une ligne de plus nulle part.
   */
  disque?: { x: string; y: string }
}

type AjustDef = AjustDefV | AjustDefR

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
function luma(r: number, g: number, b: number): number {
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
function hsbNeutre(r: Reglage): boolean {
  return lire(r, 'h') === 0 && lire(r, 's') === 0 && lire(r, 'b') === 0
}

export function ajusterRgb(rgb: number, r: Reglage): number {
  if (hsbNeutre(r)) return rgb
  const h = lire(r, 'h')
  const s = lire(r, 's')
  const b = lire(r, 'b')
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
const ONGLETS_BALANCE: AjustOngletDef[] = [
  { clef: 'o', nom: 'Ombres', titre: 'Agit surtout sur les encres SOMBRES' },
  { clef: 'm', nom: 'Tons moyens', titre: 'Agit surtout sur les encres de clarté moyenne' },
  { clef: 'h', nom: 'Hautes lumières', titre: 'Agit surtout sur les encres CLAIRES' },
]

/** Les trois axes appariés, dans l'ordre du handbook. Chaque axe agit sur UN
 * canal RVB : ajouter du cyan, c'est retirer du rouge — ce sont deux façons de
 * dire la même chose, et c'est ce qui rend le curseur monotone d'un bout à
 * l'autre au lieu d'avoir un point mort au milieu. */
const AXES: Array<{ clef: string; nom: string; canal: 0 | 1 | 2 }> = [
  { clef: 'rc', nom: 'Rouge ↔ Cyan', canal: 0 },
  { clef: 'vm', nom: 'Vert ↔ Magenta', canal: 1 },
  { clef: 'bj', nom: 'Bleu ↔ Jaune', canal: 2 },
]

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
function poidsPlage(clef: string, l01: number): number {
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
  const c = [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255]
  // La luminance se lit sur la couleur D'ORIGINE, une fois, avant toute
  // poussée : la pondérer par un canal déjà déplacé ferait dépendre le résultat
  // de l'ordre des trois axes.
  const l01 = luma(c[0]!, c[1]!, c[2]!) / 255
  for (const axe of AXES) {
    let t = 0
    for (const p of ONGLETS_BALANCE) {
      const v = lire(r, `${axe.clef}_${p.clef}`)
      if (v !== 0) t += (v / 100) * poidsPlage(p.clef, l01)
    }
    if (t === 0) continue
    c[axe.canal] = vers(c[axe.canal]!, t > 0 ? 255 : 0, Math.abs(t))
  }
  return (c[0]! << 16) | (c[1]! << 8) | c[2]!
}

function balanceNeutre(r: Reglage): boolean {
  for (const axe of AXES) {
    for (const p of ONGLETS_BALANCE) {
      if (lire(r, `${axe.clef}_${p.clef}`) !== 0) return false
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

// ═══════════════ T3 — Curves ═══════════════

/** Un nœud de courbe : entrée et sortie, tous deux en 0-255. Le graphe est en
 * px DOM, la courbe en valeurs de canal — la conversion vit dans le seul
 * endroit qui touche au DOM (`grapheVersValeur`), jamais dans l'algèbre. */
export interface Noeud {
  x: number
  y: number
}

/** Les quatre courbes, dans l'ordre du handbook (« défaut = tous (gamma) »). */
const COURBES: AjustOngletDef[] = [
  { clef: 'gamma', nom: 'Gamma', titre: 'La courbe composite — elle agit sur les trois canaux' },
  { clef: 'r', nom: 'Rouge', titre: 'La courbe du canal rouge seul' },
  { clef: 'v', nom: 'Vert', titre: 'La courbe du canal vert seul' },
  { clef: 'b', nom: 'Bleu', titre: 'La courbe du canal bleu seul' },
]

/** Nœuds MAXIMUM par courbe — le chiffre du handbook. */
export const NOEUDS_MAX = 11

/** L'identité : deux nœuds aux coins. Toute courbe naît comme ça, et c'est
 * l'état que `courbesNeutres` reconnaît. */
function courbeIdentite(): Noeud[] {
  return [
    { x: 0, y: 0 },
    { x: 255, y: 255 },
  ]
}

/**
 * SPLINE CUBIQUE MONOTONE (Fritsch-Carlson, 1980), et ce n'est pas un goût.
 *
 * Une Catmull-Rom — le réflexe pour faire passer une courbe par des points —
 * DÉPASSE : entre deux nœuds proches en x et éloignés en y, elle sort de
 * l'intervalle de ses propres nœuds. Sur une courbe de couleur, ce dépassement
 * tombe hors de [0, 255] et se fait écrêter à la construction de la LUT : un
 * **écrêtage caché**, c'est-à-dire une portion de courbe que l'utilisateur a
 * dessinée et que le moteur ne rend pas, sans le dire.
 *
 * Fritsch-Carlson borne les tangentes (`alpha² + beta² > 9` → réduction par
 * `tau = 3/√(alpha²+beta²)`) de sorte que l'interpolant est monotone sur chaque
 * intervalle. Conséquence : la sortie reste TOUJOURS entre les `y` des deux
 * nœuds qui l'encadrent, donc dans [0, 255] par construction — l'écrêtage
 * n'existe plus, il n'est pas « rare ». Mesuré contre Catmull-Rom dans
 * `ajustNeutreSelfTest` (`depassements`).
 */
function tangentes(n: Noeud[]): number[] {
  const k = n.length
  if (k < 2) return [0]
  const delta: number[] = []
  for (let i = 0; i < k - 1; i++) {
    const dx = n[i + 1]!.x - n[i]!.x
    delta.push(dx === 0 ? 0 : (n[i + 1]!.y - n[i]!.y) / dx)
  }
  const m: number[] = new Array<number>(k)
  m[0] = delta[0]!
  m[k - 1] = delta[k - 2]!
  for (let i = 1; i < k - 1; i++) {
    /**
     * TANGENTE NULLE AUX EXTREMUMS LOCAUX — la règle que j'avais oubliée, et
     * que ma propre contre-preuve a attrapée : sans elle, `depassements.monotone`
     * valait **492** contre 289 à Catmull-Rom, c'est-à-dire que la spline
     * « monotone » dépassait PLUS que celle qu'elle devait remplacer.
     *
     * La raison est nette : le limiteur de Fritsch-Carlson (ci-dessous) borne
     * les tangentes sur un intervalle où la pente ne change pas de signe. À un
     * sommet — là où `delta` change de signe — la moyenne des deux pentes est
     * non nulle et fait BOSSER la courbe au-delà du nœud. Annuler la tangente y
     * est la clause standard de l'algorithme monotone, et c'est elle qui rend la
     * borne « la sortie reste entre les y des deux nœuds » vraie PARTOUT.
     */
    m[i] = delta[i - 1]! * delta[i]! <= 0 ? 0 : (delta[i - 1]! + delta[i]!) / 2
  }
  for (let i = 0; i < k - 1; i++) {
    if (delta[i] === 0) {
      // Palier : les deux tangentes s'annulent, sinon la courbe ondulerait
      // autour d'un segment plat que l'utilisateur a demandé droit.
      m[i] = 0
      m[i + 1] = 0
      continue
    }
    const alpha = m[i]! / delta[i]!
    const beta = m[i + 1]! / delta[i]!
    const s = alpha * alpha + beta * beta
    if (s > 9) {
      const tau = 3 / Math.sqrt(s)
      m[i] = tau * alpha * delta[i]!
      m[i + 1] = tau * beta * delta[i]!
    }
  }
  return m
}

/**
 * Les tangentes de Catmull-Rom — l'interpolation qu'on écrit spontanément.
 * ELLE N'EST PAS UTILISÉE PAR LE MOTEUR : elle n'existe que pour la
 * contre-preuve de `ajustNeutreSelfTest`, qui compte ses dépassements contre
 * ceux de la nôtre. Sans ce témoin, « notre spline ne dépasse pas » serait une
 * affirmation sans instrument (leçon n°75, temps 1).
 */
function tangentesCatmull(n: Noeud[]): number[] {
  const k = n.length
  const m: number[] = new Array<number>(k)
  for (let i = 0; i < k; i++) {
    const p = n[Math.max(0, i - 1)]!
    const q = n[Math.min(k - 1, i + 1)]!
    const dx = q.x - p.x
    m[i] = dx === 0 ? 0 : (q.y - p.y) / dx
  }
  return m
}

/**
 * La LUT 256 d'une courbe. Reconstruite au changement de nœud — jamais par
 * couleur, jamais par frame : l'application d'une courbe est ensuite une simple
 * indexation, c'est-à-dire le coût d'une lecture de tableau par canal.
 *
 * `Uint8Array` : la sortie EST un octet, et l'arrondi se fait ici, une fois.
 */
export function construireLut(noeuds: Noeud[]): Uint8Array {
  const lut = new Uint8Array(256)
  const n = [...noeuds].sort((a, b) => a.x - b.x)
  if (n.length === 0) {
    for (let i = 0; i < 256; i++) lut[i] = i
    return lut
  }
  const m = tangentes(n)
  let seg = 0
  for (let x = 0; x < 256; x++) {
    // Avant le premier nœud / après le dernier : on tient la valeur du nœud.
    // Prolonger la tangente sortirait du domaine et redemanderait un écrêtage.
    if (x <= n[0]!.x) {
      lut[x] = Math.round(n[0]!.y)
      continue
    }
    if (x >= n[n.length - 1]!.x) {
      lut[x] = Math.round(n[n.length - 1]!.y)
      continue
    }
    while (seg < n.length - 2 && x > n[seg + 1]!.x) seg++
    const p0 = n[seg]!
    const p1 = n[seg + 1]!
    const h = p1.x - p0.x
    if (h === 0) {
      lut[x] = Math.round(p1.y)
      continue
    }
    const t = (x - p0.x) / h
    const t2 = t * t
    const t3 = t2 * t
    // Base de Hermite.
    const y =
      (2 * t3 - 3 * t2 + 1) * p0.y +
      (t3 - 2 * t2 + t) * h * m[seg]! +
      (-2 * t3 + 3 * t2) * p1.y +
      (t3 - t2) * h * m[seg + 1]!
    // Le `clamp` est une CEINTURE, pas la bretelle : la monotonie garantit déjà
    // que `y` est entre `p0.y` et `p1.y`, tous deux dans [0, 255]. Il reste
    // contre une poussière flottante d'un demi-ulp au bord, et l'auto-test
    // compte combien de fois il mord réellement (réponse attendue : jamais).
    lut[x] = y < 0 ? 0 : y > 255 ? 255 : Math.round(y)
  }
  return lut
}

/** Une courbe est-elle l'IDENTITÉ ? Se lit sur les NŒUDS et jamais sur la LUT :
 * une LUT identité échantillonnée n'est pas une identité numérique — c'est le
 * cas d'école de la leçon n°76, celui qui a déplacé tous les traits d'un ulp à
 * la T4 de la vague 4. */
function courbeEstIdentite(n: Noeud[]): boolean {
  return n.length === 2 && n[0]!.x === 0 && n[0]!.y === 0 && n[1]!.x === 255 && n[1]!.y === 255
}

/**
 * ÉTAT DE L'ÉDITEUR DE COURBES — hors du `Reglage`, et il faut le dire.
 *
 * `Reglage` est un `Record<string, number>` : une courbe n'est pas un nombre,
 * elle est une liste de nœuds. Plutôt que de l'encoder en nombres (neuf clefs
 * par courbe, quatre courbes, et une sérialisation à tenir juste), l'éditeur
 * porte son propre état, déclaré par `AjustDef.editeur`. Les deux vivent côte à
 * côte et se remettent à zéro au même endroit (`ouvrirAjust`).
 */
const courbes: Record<string, Noeud[]> = {}
/** Les quatre LUT, reconstruites à chaque changement de nœud. */
const luts: Record<string, Uint8Array> = {}
/**
 * INITIALISÉES AU CHARGEMENT DU MODULE, et pas seulement à l'ouverture du mode.
 *
 * Ce n'est pas une précaution de style : sans cette ligne, `courbes` est vide au
 * repos, donc `courbesNeutres()` rend FAUX (une liste vide n'est pas la paire de
 * nœuds de l'identité) et `courberRgb` va chercher `luts.gamma`, qui n'existe
 * pas. Tout appelant hors du mode — l'auto-test qui balaie les effets, une porte
 * de banc, un futur aperçu de vignette — jetterait. L'état d'usine d'un effet
 * doit être VALIDE avant que quiconque l'ouvre.
 */
reinitCourbes()

function courbesNeutres(): boolean {
  for (const c of COURBES) {
    if (!courbeEstIdentite(courbes[c.clef] ?? [])) return false
  }
  return true
}

/** Remet les quatre courbes à l'identité et reconstruit leurs LUT. */
function reinitCourbes(): void {
  for (const c of COURBES) {
    courbes[c.clef] = courbeIdentite()
    luts[c.clef] = construireLut(courbes[c.clef]!)
  }
}

/**
 * REMET TOUS LES ÉTATS D'ÉDITEUR À L'USINE — la porte unique, appelée à
 * l'OUVERTURE et à la FERMETURE du mode, plus par « Réinitialiser ».
 *
 * Elle existe parce que l'état d'un éditeur SURVIVAIT à la sortie du mode : après
 * « ouvrir Courbes, tirer un nœud, Annuler », les couleurs revenaient bien au
 * bit, mais `courbes` gardait le nœud tiré. L'auto-test, qui lit cet état
 * VIVANT, criait alors sur un document parfaitement sain — l'instrument mentait
 * (leçon n°85, prise par l'autre bout : une sonde dont la grandeur ne décrit
 * plus ce qu'elle prétend décrire).
 *
 * Posée dans la porte de FERMETURE et non dans chaque effet : le prochain
 * éditeur (T4, la carte de dégradé) héritera de la remise à l'usine en
 * s'ajoutant ici, sans que personne n'ait à y penser (leçon n°49 — une sortie se
 * tient en un point, pas par énumération).
 */
function reinitEditeurs(): void {
  reinitCourbes()
  noeudTenu = -1
  reinitDegrade()
  pointTenu = -1
  selecteurCible = null
}

/**
 * COURBES sur UNE couleur d'encre.
 *
 * NEUTRE EN TÊTE (leçon n°76) : quatre courbes à l'identité → l'entier d'entrée
 * ressort tel quel, **sans traverser la moindre LUT**. C'est le cas d'école de
 * la leçon : une LUT d'identité est une identité MATHÉMATIQUE, pas numérique —
 * elle rend `round(f(x))`, et il suffit d'un jour où `f` passe par une spline
 * pour que 99 999 valeurs sur 100 001 cessent de rendre `x`.
 *
 * ORDRE : le GAMMA d'abord, les canaux ENSUITE. Le handbook ne le dit pas — il
 * décrit les contrôles (« défaut = tous (gamma) ; taper Red/Green/Blue pour
 * isoler un canal ») et jamais leur composition ; c'est la leçon n°82, une
 * source de rétro-ingénierie décrit l'EFFET, pas la RÈGLE. Le choix est donc
 * NÔTRE et il est écrit ici : le gamma est une correction TONALE de l'ensemble,
 * les courbes de canal sont des corrections de COULEUR posées par-dessus le ton
 * corrigé. C'est aussi l'ordre de Photoshop. Les deux ordres coûtent
 * exactement pareil (une composition de LUT, faite une fois), donc le choix est
 * sémantique et non un compromis de performance.
 */
function courberRgb(rgb: number): number {
  if (courbesNeutres()) return rgb
  const g = luts.gamma!
  return (
    (luts.r![g[(rgb >> 16) & 255]!]! << 16) |
    (luts.v![g[(rgb >> 8) & 255]!]! << 8) |
    luts.b![g[rgb & 255]!]!
  )
}

// ═══════════════ T4 — Gradient Map ═══════════════

/** Un point du dégradé : sa position sur la rampe de LUMINANCE (0-255) et sa
 * couleur. Même unité que les nœuds de courbe, et pour la même raison — c'est
 * une luminance d'encre qui indexe, pas un pourcentage de bande. */
export interface PointDegrade {
  pos: number
  hex: string
}

/** Points MAXIMUM d'un dégradé perso — le chiffre du handbook. */
export const DEGRADE_MAX = 12

/**
 * LES HUIT PRÉRÉGLAGES, aux noms du handbook (`adjustments.md` l.61) : Mystic,
 * Breeze, Instant, Venice, Blaze, Neon, Noir, Mocha.
 *
 * ⚠️ LES NOMS viennent de la source ; les COULEURS, non — le handbook ne donne
 * aucune valeur, il ne donne que la liste. Elles sont donc COMPOSÉES ici, à
 * partir de ce que chaque nom évoque, et c'est une divergence à assumer, pas une
 * parité (leçon n°82 : une source de rétro-ingénierie décrit ce qu'elle décrit,
 * et ce qu'elle tait ne se déduit pas). Reda les jugera à l'œil.
 *
 * Chacun VA de 0 à 255 : un préréglage qui ne couvrirait pas toute la rampe
 * laisserait une plage de luminance figée sur une couleur, ce qui se lit comme
 * un aplat et non comme un dégradé. L'auto-test le garde.
 */
const PRESETS: Array<{ nom: string; points: PointDegrade[] }> = [
  { nom: 'Mystic', points: [
    { pos: 0, hex: '#160a2b' }, { pos: 96, hex: '#5b2a8c' },
    { pos: 176, hex: '#c94fb0' }, { pos: 255, hex: '#9fe8ff' },
  ] },
  { nom: 'Breeze', points: [
    { pos: 0, hex: '#07203f' }, { pos: 110, hex: '#1f7a8c' },
    { pos: 190, hex: '#8fd6c6' }, { pos: 255, hex: '#fbf6e4' },
  ] },
  { nom: 'Instant', points: [
    { pos: 0, hex: '#2c1810' }, { pos: 110, hex: '#9c5a2d' },
    { pos: 190, hex: '#e0a256' }, { pos: 255, hex: '#f7ecc9' },
  ] },
  { nom: 'Venice', points: [
    { pos: 0, hex: '#0d2c34' }, { pos: 100, hex: '#2f6f6b' },
    { pos: 185, hex: '#c19a5b' }, { pos: 255, hex: '#f0e0bd' },
  ] },
  { nom: 'Blaze', points: [
    { pos: 0, hex: '#120200' }, { pos: 90, hex: '#a81c07' },
    { pos: 175, hex: '#f2760c' }, { pos: 255, hex: '#ffe07a' },
  ] },
  // NEON n'est PAS monotone en luminance, et c'est voulu : c'est ce qui fait un
  // néon. Il sert aussi de contre-exemple à l'auto-test — la propriété qu'on
  // garde n'est pas la monotonie (aucun dégradé ne la doit), c'est l'exactitude
  // aux points de contrôle et le confinement dans l'enveloppe des couleurs.
  { nom: 'Neon', points: [
    { pos: 0, hex: '#1b0033' }, { pos: 80, hex: '#ff2d95' },
    { pos: 150, hex: '#7a1fd6' }, { pos: 205, hex: '#00e5ff' },
    { pos: 255, hex: '#f2ffff' },
  ] },
  { nom: 'Noir', points: [
    { pos: 0, hex: '#000000' }, { pos: 128, hex: '#7c8087' },
    { pos: 255, hex: '#ffffff' },
  ] },
  { nom: 'Mocha', points: [
    { pos: 0, hex: '#1a0f0a' }, { pos: 105, hex: '#6b4430' },
    { pos: 190, hex: '#b98f6b' }, { pos: 255, hex: '#efe3d2' },
  ] },
]

/**
 * NORMALISE un dégradé : positions bornées et entières, triées, sans doublon,
 * couleurs relues, plafonné à `DEGRADE_MAX`.
 *
 * Le jumeau de `normaliserNoeuds` (T3), avec le même suivi du point tenu et la
 * même raison : la LUT suppose des positions strictement croissantes, et une
 * porte de banc peut envoyer n'importe quoi. Deux normalisations séparées
 * auraient été deux idées du même geste.
 */
export function normaliserDegrade(bruts: PointDegrade[], suivi = -1): { points: PointDegrade[]; suivi: number } {
  const b = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(255, Math.round(v))) : 0)
  const tries = bruts
    .map((p, i) => ({ pos: b(p.pos), hex: hexValide(p.hex), src: i }))
    .sort((p, q) => p.pos - q.pos || (p.src === suivi ? 1 : q.src === suivi ? -1 : 0))
  const out: Array<{ pos: number; hex: string; src: number }> = []
  for (const p of tries) {
    if (out.length > 0 && out[out.length - 1]!.pos === p.pos) out[out.length - 1] = p
    else out.push(p)
  }
  if (out.length === 0) out.push({ pos: 0, hex: '#000000', src: -1 })
  while (out.length > DEGRADE_MAX) {
    let i = Math.floor(out.length / 2)
    if (out[i]!.src === suivi && suivi >= 0) i = i > 1 ? i - 1 : i + 1
    out.splice(i, 1)
  }
  return {
    points: out.map((p) => ({ pos: p.pos, hex: p.hex })),
    suivi: suivi < 0 ? -1 : out.findIndex((p) => p.src === suivi),
  }
}

/** Une couleur lisible, ou du noir. Le seul analyseur du module : une couleur
 * illisible ne doit pas produire `NaN` dans une LUT. */
function hexValide(hex: string): string {
  const c = hexToRgb(hex)
  return c === null ? '#000000' : '#' + ((c[0] << 16) | (c[1] << 8) | c[2]).toString(16).padStart(6, '0')
}

/**
 * La LUT du dégradé : 256 couleurs packées `0xrrggbb`, indexées par la LUMINANCE
 * de l'encre. Reconstruite au changement de dégradé, comme celle des courbes —
 * appliquer la carte est ensuite une seule indexation.
 *
 * INTERPOLATION LINÉAIRE EN RVB entre points, et MAINTIEN aux deux bouts (sous
 * le premier point, sa couleur ; au-dessus du dernier, la sienne). Le maintien
 * plutôt qu'une extrapolation : prolonger une pente sortirait de l'enveloppe des
 * couleurs choisies, c'est-à-dire inventerait une couleur que personne n'a mise
 * dans le dégradé.
 */
export function construireLutDegrade(points: PointDegrade[]): Uint32Array<ArrayBuffer> {
  const lut = new Uint32Array(256)
  const p = normaliserDegrade(points).points
  // Les composantes sont décodées UNE fois, en tableaux plats : un `hexToRgb`
  // par entrée de LUT relirait 256 chaînes pour 12 couleurs.
  const cr: number[] = []
  const cv: number[] = []
  const cb: number[] = []
  for (const q of p) {
    const c = hexToRgb(q.hex) ?? [0, 0, 0]
    cr.push(c[0])
    cv.push(c[1])
    cb.push(c[2])
  }
  const dernier = p.length - 1
  const pack = (i: number): number => (cr[i]! << 16) | (cv[i]! << 8) | cb[i]!
  let seg = 0
  for (let x = 0; x < 256; x++) {
    // MAINTIEN aux deux bouts : sous le premier point sa couleur, au-dessus du
    // dernier la sienne. Prolonger la pente sortirait de l'enveloppe des
    // couleurs choisies — donc inventerait une couleur que personne n'a mise
    // dans le dégradé.
    if (x <= p[0]!.pos) {
      lut[x] = pack(0)
      continue
    }
    if (x >= p[dernier]!.pos) {
      lut[x] = pack(dernier)
      continue
    }
    while (seg < dernier - 1 && x > p[seg + 1]!.pos) seg++
    const h = p[seg + 1]!.pos - p[seg]!.pos
    const t = h === 0 ? 0 : (x - p[seg]!.pos) / h
    const r = Math.round(cr[seg]! + (cr[seg + 1]! - cr[seg]!) * t)
    const v = Math.round(cv[seg]! + (cv[seg + 1]! - cv[seg]!) * t)
    const bl = Math.round(cb[seg]! + (cb[seg + 1]! - cb[seg]!) * t)
    lut[x] = (r << 16) | (v << 8) | bl
  }
  return lut
}

/** ÉTAT DE L'ÉDITEUR DE DÉGRADÉ — hors du `Reglage`, comme les courbes, et pour
 * la même raison : une liste de points colorés n'est pas un nombre. */
let degrade: PointDegrade[] = []
let lutDegrade: Uint32Array<ArrayBuffer> = new Uint32Array(256)
/** Le préréglage choisi, ou `''` quand le dégradé a été édité à la main. Il
 * n'est pas une seconde vérité : le dégradé fait foi, ce nom ne sert qu'à
 * allumer la bonne pastille — et il s'éteint dès qu'on touche un point. */
let preset = ''

function reinitDegrade(): void {
  preset = PRESETS[0]!.nom
  degrade = PRESETS[0]!.points.map((p) => ({ ...p }))
  lutDegrade = construireLutDegrade(degrade)
}
reinitDegrade()

/**
 * GRADIENT MAP sur UNE couleur d'encre : sa LUMINANCE choisit la couleur.
 *
 * PAS DE NEUTRE, et ce n'est pas un oubli : aucun dégradé ne rend l'identité
 * (il faudrait qu'il soit exactement la rampe de gris, et même là seules les
 * encres grises seraient inchangées). C'est le second effet à identité pure
 * après Inverser — la sortie sans engagement passe par le court-circuit
 * `identite` de la coquille, qui ne dépend d'aucun neutre.
 *
 * La luminance est celle de `luma`, la MÊME que la pondération tonale de Color
 * Balance : une seconde formule de « quelle est la clarté de cette encre »
 * aurait fait répondre deux choses différentes à la même question (leçon n°66).
 */
function mapperRgb(rgb: number): number {
  const l = luma((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255)
  return lutDegrade[Math.max(0, Math.min(255, Math.round(l)))]!
}

/**
 * LES EFFETS. Ajouter un effet se fait ICI et nulle part ailleurs : la barre,
 * le glissement, la passe, l'historique et les portes de banc s'y branchent
 * seuls.
 *
 * La table porte les DEUX physiques du menu, et c'est voulu — la fracture
 * annoncée au §6 du plan de vague se lit ici, sur un champ (`voie`) :
 * `'V'` = la couleur des traits est réécrite (net à tout zoom, undo au bit) ;
 * `'R'` = une passe de rendu s'applique au calque composé (rendu à l'échelle de
 * la vue). Les quatre corrections sont en V, le flou est en R, et rien dans la
 * coquille ne demande jamais « est-ce que c'est le flou ? ».
 */
const AJUST_DEFS = {
  hsb: {
    voie: 'V',
    nom: 'Teinte, saturation, luminosité',
    canaux: [
      { clef: 'h', nom: 'Teinte', min: -180, max: 180, unite: '°', titre: 'Décalage de teinte, en degrés sur la roue (−180 à +180)' },
      { clef: 's', nom: 'Saturation', min: -100, max: 100, unite: ' %', titre: 'Vers le gris de même clarté (négatif) ou vers la couleur pure (positif)' },
      { clef: 'b', nom: 'Luminosité', min: -100, max: 100, unite: ' %', titre: 'Vers le noir (négatif) ou vers le blanc (positif)' },
    ],
    onglets: [],
    neutre: hsbNeutre,
    couleur: ajusterRgb,
  },
  balance: {
    voie: 'V',
    nom: 'Balance des couleurs',
    // NEUF canaux, trois visibles à la fois — c'est le modèle de Procreate et
    // de Photoshop : chaque plage tonale garde SES trois valeurs. Un jeu unique
    // de trois curseurs que le sélecteur réinterpréterait aurait perdu le
    // réglage de l'onglet qu'on quitte, en silence.
    canaux: ONGLETS_BALANCE.flatMap((p) =>
      AXES.map((a) => ({
        clef: `${a.clef}_${p.clef}`,
        nom: a.nom,
        min: -100,
        max: 100,
        unite: ' %',
        titre: `${a.nom} — ${p.titre.toLowerCase()}`,
        onglet: p.clef,
      })),
    ),
    onglets: ONGLETS_BALANCE,
    neutre: balanceNeutre,
    couleur: equilibrerRgb,
  },
  invert: {
    voie: 'V',
    nom: 'Inverser',
    canaux: [],
    onglets: [],
    // Pas de neutre : ouvrir Inverser, c'est déjà demander l'inversion.
    neutre: () => false,
    couleur: (rgb: number) => inverserRgb(rgb),
  },
  gradient: {
    voie: 'V',
    nom: 'Carte de dégradé',
    // Ni canal ni onglet : les huit préréglages sont des BOUTONS de l'éditeur,
    // pas des onglets — choisir un préréglage ÉCRIT le dégradé (donc repeint),
    // là où un onglet ne fait que changer ce qu'on a sous la main. Les ranger
    // dans `onglets` aurait confondu deux gestes que tout sépare.
    canaux: [],
    onglets: [],
    editeur: 'degrade',
    // Aucun dégradé ne rend l'identité : second effet à identité pure après
    // Inverser, et la coquille s'en charge (`identite`).
    neutre: () => false,
    couleur: (rgb: number) => mapperRgb(rgb),
  },
  curves: {
    voie: 'V',
    nom: 'Courbes',
    // AUCUN canal : une courbe n'est pas un curseur. Les quatre onglets
    // choisissent la courbe qu'on ÉDITE, exactement comme les trois onglets de
    // Color Balance choisissent les curseurs qu'on VOIT — même mécanique, deux
    // sens, et c'est pour ça que le mot « plage » a été généralisé en « onglet ».
    canaux: [],
    onglets: COURBES,
    editeur: 'courbes',
    // `neutre` et `couleur` ignorent le `Reglage` : l'état de cet effet est
    // celui de son ÉDITEUR (cf. `courbes`), pas une liste de nombres.
    neutre: () => courbesNeutres(),
    couleur: (rgb: number) => courberRgb(rgb),
  },
  blur: {
    // LE PREMIER EFFET DE LA VOIE R (T5). Il ne déclare aucune algèbre d'encre
    // — le type le lui interdit — il déclare la PASSE que l'hôte sait poser sur
    // un calque. Tout le reste (rail, glissement, lecture, Réinitialiser,
    // neutre, sorties forcées) est celui des quatre corrections, sans une ligne.
    voie: 'R',
    nom: 'Flou gaussien',
    passe: 'flou',
    canaux: [
      {
        clef: 'rayon',
        nom: 'Flou',
        min: 0,
        // 60 PX ÉCRAN au glissé (A34), et la borne se justifie par la matière,
        // pas par le coût (la pyramide rend un grand rayon MOINS cher qu'un
        // petit) : 60 est la taille de la plus large brosse du programme (la
        // gomme, `tools.ts:138` — le surligneur monte à 48), et une taille de
        // brosse se pose elle aussi en px écran au zoom du tracé. Un rayon de
        // flou égal à la largeur entière du trait le plus gros DISSOUT ce
        // trait ; au-delà, il n'y a plus de forme à lire, seulement une tache
        // qui pâlit.
        max: 60,
        unite: ' px',
        titre:
          'Rayon du flou, réglé en px à l’écran au zoom courant — il est gardé en unités de DESSIN, donc il suit le dessin : zoomer agrandit le flou avec le trait',
      },
    ],
    onglets: [],
    // Rayon nul = pas de passe DU TOUT (pas un flou de rayon zéro) : le
    // court-circuit est en tête de `passeFx` dans `layers.ts` (leçon n°76).
    // DÉLÉGUÉ à `fx.ts`, qui possède les passes : le neutre décide à la fois de
    // ce que la barre affiche, de ce que `compose` exécute et de ce que la
    // pastille allume. Trois écritures auraient fini par ne plus s'accorder,
    // et un neutre discordant, c'est une passe qui tourne pour rien d'un côté
    // et un indicateur éteint de l'autre (leçon n°66).
    neutre: (r: Reglage) => fxNeutre('flou', r),
  },
  motion: {
    voie: 'R',
    nom: 'Flou de mouvement',
    passe: 'motion',
    // LE GESTE DONNE LES DEUX : la direction du glissé écrit l'angle, sa
    // longueur écrit l'intensité (handbook l.81). Les deux canaux existent
    // quand même comme canaux ordinaires — la barre les affiche, le banc les
    // pose, et un glissé horizontal reste possible sur le canal choisi.
    geste2D: { angle: 'angle', longueur: 'longueur' },
    canaux: [
      {
        clef: 'longueur',
        nom: 'Course',
        min: 0,
        max: 60,
        unite: ' px',
        titre: 'Longueur de la trainée, réglée en px à l’écran au zoom courant et gardée en unités de DESSIN — glisse sur le canvas dans la direction voulue',
      },
      {
        clef: 'angle',
        nom: 'Direction',
        min: -180,
        max: 180,
        unite: '°',
        // L'angle est mémorisé par rapport au DESSIN : tourner le canevas ne
        // fait pas pivoter la trainée par rapport au trait qu'elle floute.
        titre: 'Direction de la trainée, en degrés — ancrée au DESSIN, elle suit le canevas quand il tourne',
      },
    ],
    onglets: [],
    neutre: (r: Reglage) => fxNeutre('motion', r),
  },
  sharpen: {
    voie: 'R',
    nom: 'Netteté',
    passe: 'sharpen',
    canaux: [
      {
        clef: 'intensite',
        nom: 'Netteté',
        min: 0,
        // 0-100 % — le domaine du handbook (l.116), pas un choix.
        max: 100,
        unite: ' %',
        titre: 'Renforce les transitions clair/sombre — le seul effet de la vague dont le rayon est en pixels d’ÉCRAN, parce que « voisin » se dit à l’écran',
      },
    ],
    onglets: [],
    neutre: (r: Reglage) => fxNeutre('sharpen', r),
  },
  noise: {
    voie: 'R',
    nom: 'Bruit',
    passe: 'noise',
    // Les modes du handbook (l.100) sont des ONGLETS : ils choisissent le
    // repliement du champ, pas une valeur. Single/Multi/Additive sont, eux,
    // des canaux BOOLÉENS — le handbook décrit Additive comme un TOGGLE de
    // transparence (l.102), pas comme un troisième mode exclusif, et c'est ce
    // qui interdisait d'en faire un quatrième onglet.
    ongletCanal: 'mode',
    onglets: [
      { clef: 'clouds', nom: 'Clouds', titre: 'Grain grossier, nuageux à grande échelle' },
      { clef: 'billows', nom: 'Billows', titre: 'Comme Clouds, mais plus fin et plus texturé' },
      { clef: 'ridges', nom: 'Ridges', titre: 'Très détaillé, façon reflets sur l’eau' },
    ],
    canaux: [
      { clef: 'intensite', nom: 'Intensité', min: 0, max: 100, unite: ' %', titre: 'Quantité de bruit posée sur l’encre du calque' },
      { clef: 'echelle', nom: 'Scale', min: 1, max: 60, unite: ' u', titre: 'Taille du grain, en unités de DESSIN — il grandit donc avec le zoom, comme le grain de brosse' },
      { clef: 'octaves', nom: 'Octaves', min: 1, max: 6, unite: '', titre: 'Couches de détail empilées' },
      { clef: 'turbulence', nom: 'Turbulence', min: 0, max: 100, unite: ' %', titre: 'Tord le motif en déformant son domaine' },
      { clef: 'multi', nom: 'Multi', min: 0, max: 1, unite: '', titre: '0 = Single (monochrome), 1 = Multi (multicolore)' },
      { clef: 'additif', nom: 'Additive', min: 0, max: 1, unite: '', titre: '0 = le bruit remplace, 1 = il s’ajoute (semi-transparent)' },
    ],
    neutre: (r: Reglage) => fxNeutre('noise', r),
  },
  bloom: {
    voie: 'R',
    nom: 'Lueur (Bloom)',
    passe: 'bloom',
    // Les QUATRE réglages du handbook, avec sa sémantique vérifiée à la ligne.
    // ⚠️ « Burn » y est décrit comme l'INTENSITÉ du bloom, pas comme un
    // assombrissement — le nom suggère le contraire, la source est explicite,
    // et on suit la source (leçon n°82).
    canaux: [
      { clef: 'burn', nom: 'Burn', min: 0, max: 100, unite: ' %', titre: 'Intensité de la lueur (le mot du handbook : Burn = intensité, pas assombrissement)' },
      { clef: 'amount', nom: 'Seuil', min: 0, max: 100, unite: ' %', titre: 'Quels tons rayonnent : bas = les zones claires seules, haut = la lueur gagne les tons sombres' },
      { clef: 'size', nom: 'Size', min: 0, max: 60, unite: ' px', titre: 'Étalement de la lueur, réglé en px à l’écran au zoom courant et gardé en unités de DESSIN — elle émane de l’encre, donc elle appartient au dessin' },
      { clef: 'transition', nom: 'Transition', min: 0, max: 100, unite: ' %', titre: 'Dureté du bord de sélection des tons (0 = doux, 100 = franc)' },
    ],
    onglets: [],
    neutre: (r: Reglage) => fxNeutre('bloom', r),
  },
  chroma: {
    voie: 'R',
    nom: 'Aberration chromatique',
    passe: 'chroma',
    // LE DISQUE : deux canaux de position, en unités MONDE. Déclarés comme
    // n'importe quels canaux, donc portés par layer-fx, rendus par l'undo,
    // persistés et transportés par le .encre sans une ligne de plus.
    disque: { x: 'foyerX', y: 'foyerY' },
    canaux: [
      { clef: 'amount', nom: 'Amount', min: 0, max: 100, unite: ' %', titre: 'Distance de séparation du rouge et du bleu' },
      { clef: 'transition', nom: 'Transition', min: 0, max: 100, unite: ' %', titre: 'Douceur du bord de l’effet (0 = doux, 100 = franc) — régime Perspective' },
      { clef: 'falloff', nom: 'Fall off', min: 0, max: 100, unite: ' %', titre: 'Distance radiale avant que l’effet ne commence (0 = immédiat) — régime Perspective' },
      { clef: 'displace', nom: 'Displace', min: 0, max: 1, unite: '', titre: '0 = Perspective (radial autour du point focal), 1 = Displace (uniforme et directionnel)' },
      { clef: 'angle', nom: 'Direction', min: -180, max: 180, unite: '°', titre: 'Direction de la séparation — régime Displace seul' },
      { clef: 'foyerX', nom: 'Foyer X', min: -100000, max: 100000, unite: ' u', continu: true, titre: 'Position du point focal — pose-le en le glissant sur le canvas' },
      { clef: 'foyerY', nom: 'Foyer Y', min: -100000, max: 100000, unite: ' u', continu: true, titre: 'Position du point focal — pose-le en le glissant sur le canvas' },
    ],
    onglets: [],
    neutre: (r: Reglage) => fxNeutre('chroma', r),
  },
  persp: {
    voie: 'R',
    nom: 'Flou de perspective',
    passe: 'persp',
    // LA VALIDATION DU PARI DE LA T7 : le disque se déclare, et rien d'autre
    // n'est écrit pour lui — ni overlay, ni saisie, ni resync, ni undo, ni
    // persistance. Si cette ligne avait demandé une seule retouche au site qui
    // lit la capacité, c'est que la capacité aurait fui.
    disque: { x: 'foyerX', y: 'foyerY' },
    canaux: [
      { clef: 'amount', nom: 'Amount', min: 0, max: 100, unite: ' %', titre: 'Longueur de la trainée — elle croît avec la distance au disque' },
      { clef: 'directionnel', nom: 'Directional', min: 0, max: 1, unite: '', titre: '0 = Positional (rayonne dans toutes les directions), 1 = Directional (le long d’un axe)' },
      { clef: 'angle', nom: 'Direction', min: -180, max: 180, unite: '°', titre: 'Axe de la trainée — régime Directional seul' },
      { clef: 'foyerX', nom: 'Foyer X', min: -100000, max: 100000, unite: ' u', continu: true, titre: 'Origine du rayonnement — pose-la en glissant le disque' },
      { clef: 'foyerY', nom: 'Foyer Y', min: -100000, max: 100000, unite: ' u', continu: true, titre: 'Origine du rayonnement — pose-la en glissant le disque' },
    ],
    onglets: [],
    neutre: (r: Reglage) => fxNeutre('persp', r),
  },
  trame: {
    voie: 'R',
    nom: 'Trame (Halftone)',
    passe: 'trame',
    ongletCanal: 'mode',
    onglets: [
      { clef: 'full', nom: 'Full Color', titre: 'Trame couleur, le fond garde ses couleurs d’origine (façon magazine)' },
      { clef: 'screen', nom: 'Screen Print', titre: 'Trame couleur, le blanc traverse le fond (façon sérigraphie)' },
      { clef: 'news', nom: 'Newspaper', titre: 'Trame en niveaux de gris (façon journal)' },
    ],
    canaux: [
      { clef: 'pas', nom: 'Taille', min: 0, max: 40, unite: ' u', titre: 'Pas de la trame en unités de DESSIN — elle est collée au dessin, donc identique à toutes les tailles d’export' },
    ],
    neutre: (r: Reglage) => fxNeutre('trame', r),
  },
  glitch: {
    voie: 'R',
    nom: 'Glitch',
    passe: 'glitch',
    ongletCanal: 'type',
    onglets: [
      { clef: 'artifact', nom: 'Artifact', titre: 'Corruption numérique — lignes éparses et blocs décalés' },
      { clef: 'wave', nom: 'Wave', titre: 'Désalignement analogique — décalage horizontal ondulant' },
      { clef: 'signal', nom: 'Signal', titre: 'Interférence — lignes horizontales connectées et blocs épars' },
      { clef: 'diverge', nom: 'Diverge', titre: 'Artefact + séparation chromatique des plans R/V/B' },
    ],
    canaux: [
      { clef: 'amount', nom: 'Amount', min: 0, max: 100, unite: ' %', titre: 'Intensité de la corruption' },
      { clef: 'bloc', nom: 'Block Size', min: 0.1, max: 40, unite: ' u', continu: true, titre: 'Hauteur des bandes / taille des blocs (Amplitude en mode Wave)' },
      { clef: 'freq', nom: 'Frequency', min: 0.1, max: 20, unite: '', continu: true, titre: 'Fréquence de l’ondulation — mode Wave' },
      { clef: 'zoom', nom: 'Zoom', min: 0.5, max: 60, unite: ' u', continu: true, titre: 'Échelle du motif, commune aux quatre types' },
    ],
    neutre: (r: Reglage) => fxNeutre('glitch', r),
  },
} as const satisfies Record<string, AjustDef>

/**
 * GARDE DE DÉVELOPPEMENT — un canal DISCRET à borne FRACTIONNAIRE est un bug.
 *
 * L'invariant de reglerUn (« les bornes d'un canal discret sont entières ») a
 * été écrit à la T7… et violé à la T8, deux heures plus tard, par trois canaux
 * du Glitch (0,1 / 0,1 / 0,5). Une ligne de documentation ne fait pas respecter
 * un invariant ; un avertissement au chargement, si.
 *
 * Ce qu'un tel canal produit : l'arrondi ramène tout ce qui est sous 0,5 à
 * ZÉRO — donc une valeur SOUS le minimum déclaré part dans l'op d'historique,
 * sur le disque et dans le .encre — et la plage [0,1 ; 0,5) n'existe pas : une
 * zone morte au bas du rail, ce que la leçon n°18 appelle une réponse
 * inexistante pour la main.
 *
 * Elle tourne INCONDITIONNELLEMENT, et c'est un écart assumé au « en dev
 * seulement » : le projet ne type pas import.meta.env, et lui en ajouter un
 * pour économiser une trentaine de comparaisons faites UNE fois au chargement
 * serait payer plus cher que ce qu'on évite. Une garde qui ne tournerait qu'en
 * dev ne protégerait pas non plus quelqu'un qui teste un build.
 */
{
  for (const [nom, d] of Object.entries(AJUST_DEFS)) {
    for (const c of d.canaux as readonly AjustCanalDef[]) {
      if (c.continu === true) continue
      if (Number.isInteger(c.min) && Number.isInteger(c.max)) continue
      console.warn(
        "[encre] ajust : le canal « " + nom + "." + c.clef + " » est DISCRET mais ses " +
          "bornes (" + c.min + ", " + c.max + ") ne sont pas entières — l'arrondi rendra " +
          "une partie du rail morte et pourra écrire une valeur hors bornes. " +
          "Déclarer continu: true.",
      )
    }
  }
}

export type AjustEffet = keyof typeof AJUST_DEFS

/** Les noms d'effet, pour le menu et le banc. */
export const AJUST_EFFETS: Record<AjustEffet, string> = {
  hsb: AJUST_DEFS.hsb.nom,
  balance: AJUST_DEFS.balance.nom,
  invert: AJUST_DEFS.invert.nom,
  curves: AJUST_DEFS.curves.nom,
  gradient: AJUST_DEFS.gradient.nom,
  blur: AJUST_DEFS.blur.nom,
  motion: AJUST_DEFS.motion.nom,
  sharpen: AJUST_DEFS.sharpen.nom,
  noise: AJUST_DEFS.noise.nom,
  bloom: AJUST_DEFS.bloom.nom,
  chroma: AJUST_DEFS.chroma.nom,
  persp: AJUST_DEFS.persp.nom,
  trame: AJUST_DEFS.trame.nom,
  glitch: AJUST_DEFS.glitch.nom,
}

function def(): AjustDef {
  return AJUST_DEFS[effet]
}

/** L'effet ouvert est-il une PASSE DE RENDU (voie R) ? La seule question que la
 * coquille pose sur la voie — et elle la pose sur le champ, jamais sur
 * l'identité d'un effet. */
function voieR(): AjustDefR | null {
  const d = def()
  return d.voie === 'R' ? d : null
}

/**
 * CANAL RÉGLÉ EN PX ÉCRAN, STOCKÉ EN UNITÉS MONDE (A34) — une LONGUEUR du
 * dessin : rayon d'un flou, course d'une trainée, étalement d'une lueur. La
 * liste vit dans `fx.ts` (`fxEstLongueur`), UNE fois, parce que `encre.ts` doit
 * la connaître aussi : c'est la déclaration de la PASSE qui dit qu'une clef est
 * une longueur, pas celle du curseur.
 *
 * Le STOCKAGE ne change pas : l'effet suit le dessin (`layers.ts`, `rayon ×
 * camera.zoom`), et l'undo, le disque et le `.encre` portent l'unité monde
 * telle quelle — aucune migration. Ce qui change, c'est le GESTE et la
 * LECTURE : l'artiste règle ce qu'il VOIT. Avant, le glissé écrivait des
 * unités monde comme des px, et le même geste qui rend 18 px à ×1 rendait
 * 684 px à ×38 — la lumière de la lampe dissoute (atelier S1).
 *
 * Donc : `min`/`max` du canal sont des px ÉCRAN, bornes du GLISSÉ ; le glissé
 * avance par crans de 1 px ; la valeur écrite est `px × mondeParPixel`, au zoom
 * du posé. Et la porte d'écriture ne la borne ni ne l'arrondit EN MONDE :
 * 60 px posés à ×0,1 valent 600 u, 18 px posés à ×38 valent 0,47 u, et rouvrir
 * l'effet ailleurs ne doit ni écrêter l'un ni arrondir l'autre à zéro. Seul
 * zéro est une borne commune aux deux unités : la porte ne garde que lui (une
 * longueur n'est pas négative), et les trois canaux partent de `min: 0`.
 */
function canalEcran(k: AjustCanalDef): boolean {
  const d = voieR()
  return d !== null && fxEstLongueur(d.passe, k.clef)
}

/**
 * Auto-test des DEUX propriétés que les curseurs doivent tenir, sur le cube RVB
 * à pas de 17 (4 096 couleurs, les deux extrêmes de chaque canal inclus) plus
 * les 256 gris purs — le cas dégénéré que `colorRoundTripSelfTest` garde déjà.
 *
 * 1. `neutre` : les trois réglages à zéro rendent l'entier d'entrée.
 * 2. `morts` : combien de couleurs qu'un réglage EXTRÊME laisse INCHANGÉES,
 *    canal par canal, HORS des immobilités légitimes (un gris n'a pas de
 *    teinte à tourner ni de saturation à monter, une couleur déjà pure non
 *    plus, le blanc ne s'éclaircit pas). C'est la vérification qui a de la
 *    valeur ici, et elle a MORDU : mesurée sur ce domaine de 4 352 couleurs, la
 *    première écriture — toute en TSV — laissait **720 couleurs (16,5 %)**
 *    strictement immobiles à +100 % de luminosité (toutes celles dont `v`
 *    valait déjà 1, c'est-à-dire toutes les encres vives), et transformait ces
 *    mêmes **720** en BLANC PUR à −100 % de saturation au lieu d'un gris. Un
 *    curseur mort sur un sixième de son domaine et une désaturation qui délave,
 *    rien d'autre ne les aurait dits avant la main de Reda.
 *
 * DEUX SABOTAGES, parce qu'il y a deux instruments à qualifier (leçon n°75).
 * `saboter = 2` déclare TOUT réglage neutre : `desaccords` doit alors exploser
 * (mesuré : 0 sain contre **84 984** saboté — la sonde sépare).
 *
 * `saboter = 1` retire le court-circuit du neutre et le fait passer par la
 * machinerie — même intention, sur l'autre sonde.
 * ⚠️ IL REND 0 : mesuré, l'aller-retour TSV de la maison est bit-exact sur ce
 * domaine (c'est ce que `colorRoundTripSelfTest` garantit par ailleurs). Le
 * court-circuit ne SAUVE donc pas le bit aujourd'hui ; il garantit qu'aucune
 * machinerie future (LUT, gamma, espace de travail) ne le cassera, et il évite
 * la conversion pour les 100 % d'utilisateurs qui n'ont pas d'ajustement. La
 * preuve du neutre de la TRANCHE n'est pas ici : c'est `__encre.ajustEmpreinte`,
 * sur le document, dont la contre-preuve est un vrai réglage.
 */
export function ajustNeutreSelfTest(saboter = 0): {
  total: number
  neutre: { echecs: number; premiers: Array<{ entree: string; rendu: string }> }
  /** Canaux MORTS, hors immobilités légitimes. **Tous à 0** est l'assertion
   * qu'on veut pouvoir écrire d'un coup d'œil — c'est pour ça que le compteur de
   * points fixes des courbes vit à côté et non dedans (son succès vaut 3). */
  morts: Record<string, number>
  /** Points FIXES d'une courbe en S (T3) : **3 attendus**, ses intersections
   * avec la diagonale. 256 voudrait dire un éditeur mort. */
  fixesCourbes: number
  /**
   * LES TROIS PROPRIÉTÉS DU DÉGRADÉ (T4). **Tous à 0.**
   *
   * La monotonie en luminance N'EN EST PAS UNE, et il fallait le trancher : un
   * dégradé n'a aucune raison d'être monotone — Neon monte, redescend et
   * remonte, et c'est ce qui en fait un néon. La garder aurait été inventer une
   * contrainte que l'outil ne doit pas avoir. Ce qui se garde vraiment :
   *
   *  - `interpolation` : la LUT rend EXACTEMENT la couleur de chaque point de
   *    contrôle à sa position. C'est la seule promesse qu'un dégradé fait à
   *    l'œil — « la couleur que j'ai posée là est là ».
   *  - `enveloppe` : aucune entrée de LUT ne sort, canal par canal, de
   *    l'intervalle des couleurs choisies. L'analogue du non-dépassement de la
   *    spline (T3) : une interpolation linéaire ne doit jamais inventer une
   *    couleur plus saturée ou plus sombre que celles qu'on lui a données.
   *  - `presetsMalFormes` : chaque préréglage a ≥ 2 points, couvre 0 ET 255, et
   *    n'a que des couleurs lisibles. Un préréglage qui ne couvrirait pas la
   *    rampe laisserait une plage de clarté figée — un aplat déguisé en dégradé.
   */
  degrade: { interpolation: number; enveloppe: number; presetsMalFormes: number }
  /** Somme des poids des trois plages, écart max à 1 sur tout le domaine de
   * luminance (T2). C'est la propriété qui fait de la pondération tonale une
   * PARTITION : si elle dérive, régler les trois plages pareil creuserait un
   * trou tonal au lieu d'agir uniformément. */
  partition: number
  /**
   * DÉPASSEMENTS de la spline (T3) : sur 400 jeux de nœuds tirés
   * DÉTERMINISTEMENT, combien de valeurs de LUT sortiraient de [0, 255] avant
   * écrêtage. `monotone` est notre Fritsch-Carlson, `catmull` l'interpolation
   * qu'on écrit spontanément — c'est la contre-preuve qui justifie le choix
   * (leçon n°75) : une Catmull-Rom dépasse, et le dépassement devient un
   * ÉCRÊTAGE CACHÉ, c'est-à-dire une portion de courbe dessinée que le moteur
   * ne rend pas, sans le dire.
   */
  depassements: { monotone: number; catmull: number }
  /** L'involution d'Inverser : appliquer deux fois doit rendre l'entier. GARDE
   * ANTI-RÉÉCRITURE assumée — elle est vraie par construction d'un XOR, et son
   * rôle est de crier si quelqu'un remplace un jour l'algèbre par autre chose.
   * Idem pour `morts.invert`. */
  involution: number
  /**
   * L'IMPLICATION `neutre(r) ⇒ ∀rgb, couleur(rgb, r) === rgb`, mesurée sur des
   * réglages NON triviaux : clefs inconnues (le vrai risque d'un `Record`),
   * zéros explicites, mélanges de clefs d'un autre effet, et réglages actifs
   * (pour lesquels l'implication est vide mais l'algèbre s'exécute).
   *
   * Ce qu'elle NE mesure pas, et c'est volontaire : la réciproque. Un réglage
   * non neutre peut parfaitement laisser une couleur donnée inchangée — c'est
   * `morts` qui garde ce côté-là, et seulement hors des immobilités légitimes.
   *
   * (Première écriture : une comparaison sur le seul réglage VIDE. Elle était
   * vraie des deux côtés quel que soit le code, donc elle ne mesurait rien —
   * leçon n°75, une vérification qui reste vraie quand le défaut est là n'est
   * pas une vérification. Relevée par la relecture adverse.)
   */
  desaccords: number
} {
  /** Réglages d'épreuve pour l'implication ci-dessus. Les clefs inconnues sont
   * là parce qu'un `Record` ouvert est précisément ce qui peut faire mentir un
   * `neutre` : `{inconnu: 100}` DOIT être déclaré neutre et rendre l'identité. */
  const epreuves: Reglage[] = [
    {},
    { inconnu: 100 },
    { h: 0, s: 0, b: 0 },
    { h: 0, s: 0, b: 0, inconnu: -50 },
    { rc_o: 0, vm_m: 0, bj_h: 0 },
    // Clefs d'un AUTRE effet : neutres pour celui qu'on interroge, donc
    // identité attendue (c'est la garde de `reglerUn` vue depuis l'algèbre).
    { rc_o: 100, vm_m: -100 },
    { h: 40, s: -20 },
    { h: 180 },
    { s: 100 },
    { b: -100 },
    { rc_o: 100 },
    { bj_h: -100 },
    { rc_o: 100, rc_m: 100, rc_h: 100 },
  ]
  /**
   * L'AUTO-TEST EST FROID : il mesure l'état d'USINE des éditeurs, jamais celui
   * du moment — et il le rend intact en sortant.
   *
   * `AJUST_DEFS.curves.couleur` lit les courbes VIVANTES (une courbe n'est pas
   * un nombre, elle ne tient pas dans le `Reglage`). Sans cette mise au froid,
   * interroger l'auto-test pendant qu'une courbe est tirée le fait crier sur un
   * document parfaitement sain : **4 342 faux échecs sur 4 352**, mesuré. La
   * remise à l'usine dans `fermerAjust` ne couvrait que la sortie du mode ; ici
   * c'est l'instrument lui-même qui doit être indépendant de l'état.
   *
   * SAUVE-RESTAURE plutôt que « remets à l'usine » : appelée pendant qu'un
   * ajustement est ouvert, une remise sèche détruirait la courbe que
   * l'utilisateur est en train de dessiner. Une sonde ne modifie pas son sujet.
   */
  const memoire = ajustCourbes()
  reinitCourbes()
  const rendreLesCourbes = (): void => {
    for (const c of COURBES) ecrireCourbe(c.clef, memoire[c.clef] ?? courbeIdentite())
  }
  const hex = (v: number): string => '#' + v.toString(16).padStart(6, '0')
  const cas: number[] = []
  for (let r = 0; r < 256; r += 17) {
    for (let g = 0; g < 256; g += 17) {
      for (let b = 0; b < 256; b += 17) cas.push((r << 16) | (g << 8) | b)
    }
  }
  for (let v = 0; v < 256; v++) cas.push((v << 16) | (v << 8) | v)
  let echecs = 0
  const premiers: Array<{ entree: string; rendu: string }> = []
  const morts: Record<string, number> = { h: 0, s: 0, b: 0, rc: 0, vm: 0, bj: 0, invert: 0 }
  let involution = 0
  let desaccords = 0
  for (const c of cas) {
    // Le sabotage n'invente pas un défaut : il fait EXACTEMENT ce que ferait un
    // neutre écrit comme un calcul plutôt que comme une porte.
    const rendu =
      saboter === 1
        ? (() => {
            const hsv = rgbToHsv((c >> 16) & 255, (c >> 8) & 255, c & 255)
            const o = hsvToRgb((((hsv[0] + 0) % 360) + 360) % 360, hsv[1], hsv[2])
            return (o[0] << 16) | (o[1] << 8) | o[2]
          })()
        : ajusterRgb(c, {})
    // LE NEUTRE DES TROIS EFFETS À NEUTRE, sur le même domaine : un effet de
    // plus, une ligne de plus, jamais un second auto-test (leçon n°79).
    // Curves y entre par son état d'USINE (quatre courbes droites), celui que le
    // module pose à son chargement.
    const rendus = [rendu, equilibrerRgb(c, {}), courberRgb(c)]
    for (const x of rendus) {
      if (x !== c) {
        echecs++
        if (premiers.length < 8) premiers.push({ entree: hex(c), rendu: hex(x) })
      }
    }
    // Les immobilités LÉGITIMES sont exclues, sans quoi la vérification
    // crierait sur ce qu'elle approuve (leçon n°75 par l'autre bout : une
    // sonde qui compte des cas conformes ne sépare plus rien). Un gris n'a ni
    // teinte à tourner ni saturation à monter ; une couleur déjà pure (canal
    // minimal à 0) est au bout de sa saturation ; le blanc est au bout de sa
    // clarté ; un canal déjà à 255 ne monte plus.
    const cr = (c >> 16) & 255
    const cg = (c >> 8) & 255
    const cb = c & 255
    const gris = cr === cg && cg === cb
    const pur = Math.min(cr, cg, cb) === 0
    const blanc = cr === 255 && cg === 255 && cb === 255
    if (!gris && ajusterRgb(c, { h: 120 }) === c) morts.h!++
    if (!gris && !pur && ajusterRgb(c, { s: 100 }) === c) morts.s!++
    if (!blanc && ajusterRgb(c, { b: 100 }) === c) morts.b!++
    // Color Balance : le réglage extrême est posé sur les TROIS plages à la
    // fois, sinon on compterait comme « mort » ce qui est simplement hors de la
    // plage tonale du trait — et cette immobilité-là est la FONCTION même du
    // sélecteur, pas un défaut.
    const composantes = [cr, cg, cb]
    for (let i = 0; i < AXES.length; i++) {
      const a = AXES[i]!
      const plein: Reglage = { [`${a.clef}_o`]: 100, [`${a.clef}_m`]: 100, [`${a.clef}_h`]: 100 }
      if (composantes[a.canal]! !== 255 && equilibrerRgb(c, plein) === c) morts[a.clef]!++
    }
    if (inverserRgb(inverserRgb(c)) !== c) involution++
    if (inverserRgb(c) === c) morts.invert!++
    // L'IMPLICATION, sur tous les effets × tous les réglages d'épreuve : ce qui
    // est déclaré neutre doit rendre l'entier d'entrée. L'algèbre est exécutée
    // dans les deux cas — un réglage actif ne peut donc pas jeter en silence.
    for (const d of Object.values(AJUST_DEFS) as AjustDef[]) {
      // La voie R n'a pas d'algèbre d'encre à confronter à son neutre : son
      // neutre se prouve au RENDU (aucune passe soumise), pas sur une couleur.
      // Le laisser passer ici ferait compter zéro désaccord sur zéro épreuve —
      // une sous-vérification vraie des deux côtés, exactement ce que la leçon
      // n°75 interdit d'écrire.
      if (d.voie !== 'V') continue
      for (const r of epreuves) {
        // `saboter = 2` déclare TOUT neutre : la sonde doit alors crier sur
        // chaque réglage actif. C'est le temps 1 de la leçon n°75 — sans lui,
        // « 0 désaccord » ne dirait pas si l'instrument regarde le bon endroit.
        const dit = saboter === 2 ? true : d.neutre(r)
        if (dit && d.couleur(c, r) !== c) desaccords++
      }
    }
  }
  /**
   * T3 — une courbe NON droite bouge-t-elle vraiment ? Le pendant de `morts`
   * pour l'éditeur : une courbe en S doit déplacer presque tout son domaine.
   *
   * ⚠️ HORS de `morts`, et c'est le point : ici la valeur attendue est **3**, pas
   * 0 (les trois intersections de la courbe en S avec la diagonale — les deux
   * bouts et le croisement). Rangée parmi les `morts`, elle rendait fausse la
   * seule assertion qu'on veut pouvoir écrire d'un coup d'œil, « morts tous à
   * 0 », et faisait mentir tous les rapports qui disent « auto-tests à 0
   * partout ». Un compteur dont le succès n'est pas 0 ne vit pas dans une
   * structure dont le succès est 0.
   */
  let fixesCourbes = 0
  {
    const s = construireLut([
      { x: 0, y: 0 },
      { x: 64, y: 32 },
      { x: 192, y: 224 },
      { x: 255, y: 255 },
    ])
    for (let x = 0; x < 256; x++) if (s[x] === x) fixesCourbes++
  }
  // ——— T3 : la spline dépasse-t-elle ? ———
  // Tirage DÉTERMINISTE (mulberry32, la graine fixe de `colordyn.ts`) : une
  // preuve qui ne se rejoue pas n'est pas une preuve — une seule courbe fautive
  // sur 400 et la session suivante ne la retrouve pas (leçon n°76 du sélecteur).
  let graine = 0x9e3779b9
  const alea = (): number => {
    graine = (graine + 0x6d2b79f5) | 0
    let t = Math.imul(graine ^ (graine >>> 15), 1 | graine)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const depassements = { monotone: 0, catmull: 0 }
  for (let essai = 0; essai < 400; essai++) {
    const k = 2 + Math.floor(alea() * (NOEUDS_MAX - 2))
    const bruts: Noeud[] = [{ x: 0, y: Math.round(alea() * 255) }]
    for (let i = 1; i < k - 1; i++) bruts.push({ x: Math.round(alea() * 255), y: Math.round(alea() * 255) })
    bruts.push({ x: 255, y: Math.round(alea() * 255) })
    const n = normaliserNoeuds(bruts).noeuds
    // Notre spline, évaluée SANS l'écrêtage final, pour voir ce que l'écrêtage
    // aurait eu à rattraper. (Avec l'écrêtage, la sonde ne verrait rien : elle
    // serait aveugle à ce qu'elle mesure — leçon n°73.)
    const m = tangentes(n)
    const cat = tangentesCatmull(n)
    for (let seg = 0; seg < n.length - 1; seg++) {
      const p0 = n[seg]!
      const p1 = n[seg + 1]!
      const h = p1.x - p0.x
      if (h <= 0) continue
      for (let s = 1; s < 16; s++) {
        const t = s / 16
        const t2 = t * t
        const t3 = t2 * t
        const h00 = 2 * t3 - 3 * t2 + 1
        const h10 = t3 - 2 * t2 + t
        const h01 = -2 * t3 + 3 * t2
        const h11 = t3 - t2
        const yMono = h00 * p0.y + h10 * h * m[seg]! + h01 * p1.y + h11 * h * m[seg + 1]!
        const yCat = h00 * p0.y + h10 * h * cat[seg]! + h01 * p1.y + h11 * h * cat[seg + 1]!
        if (yMono < -0.5 || yMono > 255.5) depassements.monotone++
        if (yCat < -0.5 || yCat > 255.5) depassements.catmull++
      }
    }
  }
  // La partition de l'unité, sur 1 001 luminances : la propriété se DÉMONTRE
  // par morceaux (deux droites de chaque côté de 0,5) mais un balayage la garde
  // contre un futur poids ajouté sans son complément.
  let partition = 0
  for (let i = 0; i <= 1000; i++) {
    const l = i / 1000
    const somme = ONGLETS_BALANCE.reduce((s, p) => s + poidsPlage(p.clef, l), 0)
    partition = Math.max(partition, Math.abs(somme - 1))
  }
  // ——— T4 : les trois propriétés du dégradé ———
  const deg = { interpolation: 0, enveloppe: 0, presetsMalFormes: 0 }
  for (const p of PRESETS) {
    const pts = normaliserDegrade(p.points).points
    if (pts.length < 2 || pts[0]!.pos !== 0 || pts[pts.length - 1]!.pos !== 255) deg.presetsMalFormes++
    if (p.points.some((q) => hexToRgb(q.hex) === null)) deg.presetsMalFormes++
    const lut = construireLutDegrade(pts)
    // Exactitude AUX POINTS DE CONTRÔLE.
    for (const q of pts) {
      const c = hexToRgb(q.hex) ?? [0, 0, 0]
      if (lut[q.pos] !== ((c[0] << 16) | (c[1] << 8) | c[2])) deg.interpolation++
    }
    // ENVELOPPE, canal par canal.
    const cx = pts.map((q) => hexToRgb(q.hex) ?? [0, 0, 0])
    for (let k = 0; k < 3; k++) {
      const dec = 16 - 8 * k
      let lo = 255
      let hi = 0
      for (const c of cx) {
        const v = c[k]!
        if (v < lo) lo = v
        if (v > hi) hi = v
      }
      for (let x = 0; x < 256; x++) {
        const v = (lut[x]! >> dec) & 255
        if (v < lo || v > hi) deg.enveloppe++
      }
    }
  }
  // L'état de l'éditeur rendu tel qu'il était, AVANT le retour : une sonde qui
  // laisse son sujet déplacé n'est pas une sonde.
  rendreLesCourbes()
  return {
    total: cas.length,
    neutre: { echecs, premiers },
    morts,
    fixesCourbes,
    degrade: deg,
    partition: +partition.toExponential(2),
    depassements,
    involution,
    desaccords,
  }
}

// ═══════════════ la cible et l'hôte ═══════════════

/**
 * Ce sur quoi l'ajustement porte, FIGÉ à l'entrée du mode : le calque ACTIF
 * seul (arbitrage 4), ses traits encrés non verrouillés, et leur couleur de
 * départ. Figé, parce que la sortie doit pouvoir rendre exactement ce qu'elle a
 * pris — et parce qu'un ajustement dont la portée bougerait pendant qu'on règle
 * n'aurait aucune annulation exacte à offrir.
 */
export interface AjustCible {
  layerId: number
  nom: string
  ids: Uint32Array
  /** Couleur de DOCUMENT de chaque trait à l'entrée (`0xrrggbb`). */
  base: Uint32Array
  /**
   * NOMBRE de traits encrés du calque — annoncé par la barre.
   *
   * Séparé de `ids.length` depuis la T8, et c'est tout l'objet du découpage :
   * la voie R n'a PAS besoin de la liste (elle ne touche aucun trait), mais
   * elle a besoin du COMPTE pour dire sa portée. Le lire au compteur d'encre
   * (O(1)) au lieu de le déduire d'un tableau qu'on aurait construit pour rien
   * fait tomber l'ouverture d'un effet raster sur 100 000 traits de dizaines de
   * millisecondes à zéro.
   */
  nbTraits: number
  /** Traits du calque écartés parce que VERROUILLÉS (`StrokeRec.locked`) : un
   * trait verrouillé ne se recolore pas, et le compte le DIT plutôt que de
   * laisser croire à un ajustement qui aurait raté (leçon n°69).
   *
   * TOUJOURS 0 SUR LA VOIE R, et ce n'est pas un raccourci : une passe de rendu
   * ne modifie aucun trait, elle filtre le calque COMPOSÉ. Un trait verrouillé
   * y passe comme les autres — il n'y a donc rien à écarter, et annoncer
   * « n verrouillés ignorés » y serait un indicateur qui ment (leçon n°83). */
  verrouilles: number
}

export interface AjustHote {
  /**
   * Pourquoi ce n'est PAS le moment d'ouvrir un ajustement, ou `null`. UNE
   * porte et non un booléen par cause : les raisons vivent chez l'hôte, qui
   * seul les connaît (une pointe posée, un bloc de texte en composition), et
   * une cause de plus s'ajoute à un seul endroit au lieu d'un `&&` recopié ici
   * — c'est la forme que la leçon n°49 réclame pour les listes de sorties,
   * appliquée aux listes d'entrées.
   */
  refusDOuverture(): string | null
  toast(msg: string): void
  /**
   * La cible du moment, ou `null` — et dans ce cas l'hôte a DÉJÀ dit pourquoi
   * (calque verrouillé, masqué, sans encre). Le refus se nomme là où il se
   * décide : c'est l'hôte qui sait ce qu'il a trouvé.
   *
   * `voie` change ce que « la cible » VEUT DIRE, et c'est pour ça qu'elle
   * traverse : la voie V recolore des traits, donc elle écarte les traits
   * verrouillés et refuse s'il n'en reste aucun ; la voie R filtre le calque
   * composé, donc sa portée est le calque ENTIER, verrouillés compris. Sans ce
   * paramètre, un calque dont tous les traits sont verrouillés se serait vu
   * refuser un flou qu'il pouvait parfaitement recevoir — et la barre aurait
   * annoncé des « verrouillés ignorés » qui ne l'étaient pas.
   */
  cible(voie: 'V' | 'R'): AjustCible | null
  /**
   * Prédicat « ce trait est-il sous les yeux ? », dérivé de la caméra AU MOMENT
   * de l'appel. Une fermeture par TRANCHE et non un appel par trait : la vue se
   * lit une fois, pas cent mille fois.
   */
  filtreVisible(): (id: number) => boolean
  /**
   * Ouvre le sélecteur de couleur CIBLÉ sur un point du dégradé (T4) — le motif
   * du fond de canvas (`pickFor`). L'hôte connaît la palette, le module non.
   * `final` distingue l'aperçu (glissement dans le sélecteur) de l'engagement
   * (relâché) : les deux repeignent, seul le second est un état stable.
   */
  choisirCouleur(label: string, poser: (hex: string, final: boolean) => void, initial: string): void
  /**
   * CONGÉDIE le sélecteur ciblé — la sortie symétrique de `choisirCouleur`.
   *
   * Sans elle, fermer l'ajustement pendant que le sélecteur est ouvert laissait
   * à l'écran un bandeau « Couleur du point N du dégradé » désignant un mode
   * MORT : un indicateur qui ment, et sans sortie propre. C'est la règle UX de
   * Reda mot pour mot. L'hôte referme le popover de la palette, dont la
   * fermeture solde le geste en cours puis retire la destination
   * (`palette.ts`, l'observateur de classe).
   */
  congedierCouleur(): void
  /**
   * L'HISTOGRAMME de la cible (T3) : 256 casiers par canal, chaque couleur
   * PONDÉRÉE par l'aire d'encre approximée de son trait. Calculé sur le
   * DOCUMENT, sans lecture GPU — c'est la remarque du plan §2.3, et c'est ce qui
   * le rend O(traits) au lieu d'un readback synchrone (leçon n°54).
   *
   * Il décrit donc **le document**, pas la vue : il ne bouge pas quand la caméra
   * bouge. Sur un canvas infini, un histogramme qui dépend du cadrage ne veut
   * rien dire.
   */
  histogramme(cible: AjustCible): { r: Float64Array; v: Float64Array; b: Float64Array; max: number }
  /**
   * Peint une liste de traits : couleur de document, tampon de couleur de leur
   * chunk (UN téléversement par chunk touché) et mesh individuel s'ils en ont
   * un. NE TOUCHE NI AUX TUILES NI À LA PERSISTANCE — c'est tout le contrat de
   * l'aperçu (arbitrage 5), et c'est ce qui sépare cette fonction d'`engager`.
   */
  peindre(layerId: number, ids: Uint32Array, rgb: Uint32Array, n: number): void
  /** ENGAGE : pas d'annulation, tuiles, persistance, vignette — une fois. */
  engager(cible: AjustCible, apres: Uint32Array): void
  /**
   * VOIE R (T5) — les trois portes d'une PASSE DE RENDU, jumelles exactes des
   * trois de la couleur (`cible().base` / `peindre` / `engager`) :
   *
   * - `fxLire` rend le réglage ENGAGÉ du calque. C'est le `base` de la voie R :
   *   ce à quoi « Appliquer » se compare (pour savoir s'il y a quelque chose à
   *   écrire) et ce que « Annuler » rend. Un ajustement raster n'ouvre donc PAS
   *   à zéro sur un calque déjà flouté — il ouvre sur son réglage, et
   *   « Réinitialiser » (retour à zéro) veut dire « retire le flou ».
   * - `fxApercu` pose le réglage TRANSITOIRE, ou le retire avec `null`. Il ne
   *   touche ni au document persisté, ni aux tuiles, ni au disque, ni à
   *   l'historique — c'est l'arbitrage 5 de la vague, sur l'autre voie.
   * - `fxEngager` l'écrit sur le calque avec son pas d'annulation.
   */
  /** MONDE → ÉCRAN, pour poser le disque là où l'utilisateur l'a mis. */
  ecranDe(wx: number, wy: number): [number, number]
  /** ÉCRAN → MONDE, pour lire où il vient de le poser. */
  mondeDe(sx: number, sy: number): [number, number]
  /**
   * COMBIEN D'UNITÉS MONDE VAUT UN PIXEL ÉCRAN (T9, le pinceau de masque).
   *
   * Le rayon du pinceau se pense en px ÉCRAN (une taille sous la main), le
   * masque se stocke en unités MONDE (il doit zoomer avec le dessin, comme le
   * rayon d'un flou). Le facteur vient donc de l'hôte, EXACT et en une lecture
   * — le dériver de deux `mondeDe` se paierait en annulation catastrophique au
   * zoom profond, là où deux coordonnées monde voisines n'ont plus de chiffres
   * significatifs à se partager.
   */
  mondeParPixel(): number
  /**
   * LE MASQUE DU CALQUE VISÉ (T9) — par COPIE. La coquille garde ces traits le
   * temps d'un geste et y ajoute les siens : un alias sur le document ferait
   * écrire le calque par un chemin qui ne pousse aucun pas.
   */
  masqueLire(layerId: number): { traits: MasqueTrait[]; inverse: boolean }
  /**
   * ÉCRIT le masque du calque. `vif` distingue les deux moments d'un geste,
   * comme le `final` de `choisirCouleur` : `true` pendant le trait (l'image
   * change, mais ni la vignette ni le panneau ne se refont sous le doigt),
   * `false` à l'état stable du relâché.
   *
   * ⚠️ AUCUN PAS D'ANNULATION NI DANS L'UN NI DANS L'AUTRE. Le masque peint est
   * TRANSITOIRE tant que le mode vit — même doctrine que l'aperçu de la voie R
   * (arbitrage 5) : ce que l'utilisateur a fait est UN geste (« applique cet
   * effet, ici »), donc UN pas, poussé à l'engagement par l'hôte. C'est aussi
   * lui qui rend le masque d'ouverture quand on annule.
   */
  masqueEcrire(layerId: number, traits: MasqueTrait[], inverse: boolean, vif: boolean): void
  fxLire(layerId: number, passe: string): Reglage
  fxApercu(layerId: number, passe: string, r: Reglage | null): void
  fxEngager(cible: AjustCible, passe: string, r: Reglage): void
  /**
   * LE MODE SE FERME — appelé sur les DEUX chemins, en dernier.
   *
   * `engage = false` : les couleurs de base viennent d'être rendues, et l'hôte
   * répare ici ce que l'aperçu n'a pas pu empêcher. Trois structures ont pu
   * MÉMORISER une couleur d'aperçu pendant qu'on réglait, chacune parce qu'un
   * autre mécanisme écrit à sa guise : le disque (rebasage d'origine flottante,
   * file débouncée déjà pleine), les TUILES du champ lointain (une cuisson
   * tombée pendant l'aperçu fige la couleur qu'elle a lue) et la VIGNETTE du
   * calque. Aucune n'est invalidée par l'aperçu, qui n'y touche justement pas.
   *
   * `engage = true` : `engager` a déjà tout fait, il ne reste que le relâchement
   * des ressources.
   */
  ferme(cible: AjustCible, engage: boolean): void
}

// ═══════════════ l'état du mode ═══════════════

let hote: AjustHote | null = null
let actif = false
let cible: AjustCible | null = null
/** MUTÉ EN PLACE, jamais remplacé : le glissement l'écrit à chaque
 * `pointermove` et le dossier promet qu'un réglage n'alloue rien. Les deux
 * sorties publiques (`ajustReglage`, `ajustEtat`) en rendent des copies, donc
 * personne d'autre ne peut l'écrire. Ses clefs sont posées à l'ouverture depuis
 * les canaux de l'effet — jamais à la main. */
const reglage: Reglage = {}
/** L'effet ouvert. Lu par `def()`, qui est la seule porte vers son algèbre. */
let effet: AjustEffet = 'hsb'
/** Le canal que le GLISSEMENT règle, et l'onglet courant (plage tonale en T2, courbe en T3). `''`
 * quand l'effet n'a pas de canal (Inverser) : la barre s'adapte, elle ne fait
 * pas de cas particulier. */
let canal = ''
let onglet = ''
/**
 * COURT-CIRCUIT D'IDENTITÉ : tant qu'il est levé, la cible reprend ses couleurs
 * de BASE, quel que soit l'effet et quel que soit son réglage.
 *
 * Deux usages, un seul mécanisme. (a) « Aperçu » MAINTENU — la comparaison
 * avant/après de Procreate. (b) La SORTIE sans engagement. La T1 faisait (b) en
 * remettant le réglage à zéro et en s'appuyant sur le neutre de l'effet ; ça ne
 * pouvait pas survivre à la T2, où **Inverser n'a pas de neutre** (ouvrir
 * Inverser, c'est déjà demander l'inversion). Le court-circuit est donc porté
 * par la coquille et non par l'algèbre : annuler une inversion rend les
 * couleurs de base au bit exactement comme annuler un HSB à zéro, et le
 * prochain effet sans neutre héritera de la même garantie sans y penser.
 */
let identite = false

/**
 * VOIE R — le réglage ENGAGÉ du calque à l'entrée du mode, ou `null` hors d'un
 * effet raster. Strict pendant d'`AjustCible.base` (les couleurs d'entrée) : la
 * sortie doit pouvoir rendre exactement ce qu'elle a pris, et l'engagement doit
 * savoir s'il a quelque chose à écrire. C'est ce qui distingue « rien n'a
 * changé » de « le neutre » — sur un calque déjà flouté, ramener le rayon à
 * zéro est un vrai changement, alors que c'est le neutre de l'effet.
 */
let fxBase: Reglage | null = null

/**
 * LA PASSE BUDGÉTÉE (mur n°1 du plan). Recolorer 100 000 traits en un tick
 * dépasse les 8,33 ms : le travail se répartit sur les frames, comme les
 * recuissons de coulisse, et il COMMENCE PAR CE QUI EST À L'ÉCRAN.
 *
 * `peints` marque ce que la génération courante a déjà traité — deux curseurs
 * balaient le même tableau, le premier ne retenant que le visible, le second
 * ramassant le reste. Une génération = un réglage : bouger un curseur remet les
 * deux à zéro et vide `peints`.
 *
 * CONVERGENCE (leçon n°33) : rien dans la passe ne fait avancer une génération.
 * Seule une action de l'utilisateur en ouvre une, et les deux curseurs ne font
 * que croître jusqu'à la longueur de la cible — après quoi `passe` sort sur une
 * comparaison d'entiers. Repeindre un trait ne déclenche aucune recuisson (le
 * détail de tessellation et l'ordre ne bougent pas), donc aucun ré-armement par
 * effet de bord.
 */
let peints = new Uint8Array(0)
let lotIds = new Uint32Array(0)
let lotRgb = new Uint32Array(0)
let curVisible = 0
let curReste = 0
/** Mémo `couleur de base → couleur ajustée` de la génération courante. Un
 * document a beaucoup de traits et peu d'encres : c'est ce mémo qui rend le
 * réglage indépendant du nombre de traits. */
const memo = new Map<number, number>()

/** La lecture affichée est en retard d'une frame au plus : le geste écrit un
 * booléen, le ticker écrit le DOM. Aucune écriture de DOM par `pointermove`. */
let lectureSale = false
/**
 * A34 — la lecture affiche-t-elle un canal écran, et à quel `mondeParPixel` en
 * a-t-elle converti la valeur en px. C'est un MÉMO D'INVARIANCE (leçon n°51) :
 * ce que la lecture dit d'un canal écran dépend du réglage ET du zoom. Les
 * écrivains du réglage lèvent déjà `lectureSale` ; le zoom n'en lève aucun, donc
 * `ajustTick` compare ce mémo au zoom de la frame. Reposés par `majLecture`
 * seule, à chaque lecture. Un BOOLÉEN à part plutôt qu'une sentinelle
 * `lectureMpp = 0` : au-delà de l'étage 32, `mondeParPixel` vaut 0 pour de vrai,
 * et la sentinelle se confondait avec « aucun canal écran ».
 */
let lectureEcran = false
let lectureMpp = 0

/** Geste de réglage en cours (un seul porteur — leçons n°70/71). */
let geste: { pid: number; fin: () => void } | null = null
/** Maintien d'« Aperçu » en cours. Rangé comme le glissement, et pour la même
 * raison : `fermerAjust` doit pouvoir éteindre TOUT ce que le mode a allumé,
 * sans quoi un Échap sous le doigt laisse des écouteurs `window` derrière lui. */
let maintien: { fin: () => void } | null = null

/** Instrumentation du banc : ce que la passe a coûté et ce qu'il lui reste. */
let passeDernierMs = 0
let passePireMs = 0
let passeTraits = 0

let barreEl: HTMLElement | null = null
let lectureEl: HTMLElement | null = null
let jaugeEl: HTMLElement | null = null
let porteeEl: HTMLElement | null = null
let nomEl: HTMLElement | null = null
let canauxEl: HTMLElement | null = null
let ongletsEl: HTMLElement | null = null
let railEl: HTMLElement | null = null
let reinitEl: HTMLElement | null = null
let grapheEl: HTMLCanvasElement | null = null
let bandeEl: HTMLCanvasElement | null = null
let presetsEl: HTMLElement | null = null
/** LE DISQUE MANIPULABLE (T7) — un overlay DOM, hors du chemin pointeur→pixel.
 * Il n'est repeint que quand sa position à l'écran CHANGE (caméra ou réglage),
 * jamais par frame : le ticker compare deux nombres et n'écrit le style que sur
 * différence. */
let disqueEl: HTMLElement | null = null
let disquePose: [number, number] | null = null
/** La rangée du masque (T9) et ses quatre boutons. Montée seulement sur la voie
 * R : un effet de COULEUR n'a pas de masque, et une rangée grisée qui ne sert
 * jamais serait un contrôle muet (règle UX de Reda). */
let masqueEl: HTMLElement | null = null
let masqueInfoEl: HTMLElement | null = null
let aideEl: HTMLElement | null = null
const masqueBtns = new Map<string, HTMLElement>()

/**
 * CE QUE LE POSÉ SUR LE CANVAS FAIT (T9 — le « mode Pencil » du handbook).
 *
 * `regler` est le défaut et le comportement de toujours : glisser règle le
 * canal, un posé près du foyer saisit le disque. `peindre` et `gomme` font du
 * posé un PINCEAU DE MASQUE — la zone peinte reçoit les effets du calque, la
 * zone frottée les perd.
 *
 * ⚠️ LE SOUS-MODE DÉCIDE, JAMAIS LA DISTANCE. Le conflit disque/réglage se
 * tranche au rayon de prise parce que ces deux-là n'ont pas de mode ; le
 * pinceau, lui, doit pouvoir peindre SUR le foyer. Deux arbitres pour un même
 * posé auraient fait une zone de 28 px où le pinceau ne peint pas, sans que
 * rien ne le dise.
 */
export type AjustSousMode = 'regler' | 'peindre' | 'gomme'
let sousMode: AjustSousMode = 'regler'

/**
 * RAYON DU PINCEAU DE MASQUE, en px ÉCRAN — converti en unités MONDE au moment
 * du posé (`hote.mondeParPixel`), donc le masque zoome avec le dessin comme le
 * rayon d'un flou.
 *
 * 26 px de rayon : on masque une ZONE (« ce coin-là est flou »), pas un détail
 * — un pinceau fin demanderait vingt allers-retours pour couvrir un visage.
 */
const MASQUE_RAYON_PX = 26
/**
 * RÉPONSE À LA PRESSION : de 40 % à 100 % du rayon. Une plage étroite est une
 * réponse INEXISTANTE pour la main (leçon n°18, deux fois payée) ; 2,5× entre
 * l'effleuré et l'appuyé se voit sans rendre le pinceau impossible à viser.
 */
const MASQUE_PRESSION_MIN = 0.4
/**
 * QUANTIFICATION DU RAYON, en pas géométriques de 12 %.
 *
 * Un `MasqueTrait` porte UN rayon pour toute sa polyligne : suivre la pression
 * demande donc de commencer un trait neuf quand elle change. Quantifier borne
 * ce découpage — le bruit de main d'un stylet ne le déclenche plus — et 12 %
 * sur un bord de couverture (qui n'est ni vu ni comparé au pixel près, cf. le
 * mini-tessellateur de `MasqueArdoise`) ne se voit pas.
 */
const MASQUE_PAS = Math.log(1.12)
/** Sous 2 px écran, un `pointermove` est du bruit de main : le point est
 * ignoré. Le même seuil borne la longueur de la polyligne d'un geste lent. */
const MASQUE_PAS_MIN_PX = 2

/**
 * RAYON DE PRISE du disque, en px écran. Sous ce rayon, un posé SAISIT LE
 * DISQUE ; au-delà, il tombe dans le glissé-réglage ordinaire de la coquille.
 *
 * 28 px : la cible tactile confortable (le disque en fait 22 de diamètre), et
 * assez petite pour qu'on puisse régler l'intensité au glissé juste à côté sans
 * déplacer le point focal par mégarde. Le conflit de gestes est tranché par la
 * DISTANCE et non par un mode : rien à armer, rien à désarmer.
 */
const DISQUE_PRISE = 28

export function ajustActif(): boolean {
  return actif
}

/** Réglage courant (banc + lecture). */
export function ajustReglage(): Reglage {
  return { ...reglage }
}

/**
 * Le réglage d'un effet R, l'index de son onglet compris. Une seule fabrique,
 * appelée par l'aperçu comme par l'engagement : deux constructions du même
 * réglage auraient fini par ne pas transmettre le même onglet (leçon n°66).
 */
function reglageAvecOnglet(d: AjustDefR): Reglage {
  const out: Reglage = { ...reglage }
  if (d.ongletCanal !== undefined) {
    const i = d.onglets.findIndex((o) => o.clef === onglet)
    out[d.ongletCanal] = i < 0 ? 0 : i
  }
  return out
}

function couleurDe(base: number): number {
  if (identite) return base
  const memoise = memo.get(base)
  if (memoise !== undefined) return memoise
  const d = def()
  // Un effet de la voie R n'a pas d'algèbre d'encre, et `passe()` sort avant
  // d'arriver jusqu'ici : la branche est celle du compilateur, pas un repli.
  const out = d.voie === 'V' ? d.couleur(base, reglage) : base
  memo.set(base, out)
  return out
}

/**
 * Nouvelle génération : le réglage a changé.
 *
 * VOIE V — tout est à repeindre, et la passe budgétée s'en charge sur les
 * frames qui viennent. VOIE R — il n'y a rien à repeindre : on repose le
 * paramètre de rendu, et c'est O(1).
 *
 * ⚠️ Le court-circuit d'identité (« Aperçu » maintenu) repose le réglage
 * D'ENTRÉE, il ne RETIRE PAS l'aperçu. Les deux montrent la même image — c'est
 * la même valeur — mais retirer l'aperçu ferait redescendre l'exigence de
 * composite, donc rebasculer le mode de rendu du document deux fois par appui
 * sur « Aperçu ». Un aperçu vit le temps du MODE, pas le temps d'une valeur ;
 * sa seule levée est la fermeture (`fermerAjust`), où elle est explicite.
 */
function generation(): void {
  const r = voieR()
  if (r !== null) {
    if (cible !== null) hote?.fxApercu(cible.layerId, r.passe, identite ? (fxBase ?? {}) : reglageAvecOnglet(r))
    lectureSale = true
    return
  }
  memo.clear()
  peints.fill(0)
  curVisible = 0
  curReste = 0
  lectureSale = true
}

/**
 * Taille d'un LOT : le grain du budget. Le travail réel n'est pas dans la
 * boucle qui remplit les tableaux (deux écritures et un `Map.get` par trait,
 * quelques dizaines de nanosecondes) mais dans `hote.peindre`, qui remplit les
 * tampons de couleur — ~200 sommets × 4 octets par trait. Le budget ne peut
 * donc se mesurer QU'ENTRE deux appels à `peindre` : c'est tout l'objet du
 * découpage en lots, et une première écriture qui ne mesurait que la boucle de
 * remplissage avait un budget purement décoratif.
 *
 * 2 048 traits ≈ 0,4 M d'octets de couleur écrits, de l'ordre de la
 * milliseconde sur la machine plancher. La borne réelle est donc
 * « budget + un lot », et c'est ce que la signature promet — pas plus.
 */
const LOT = 2048

/**
 * Une tranche de repeinte, bornée par le temps. `budgetMs = Infinity` la mène à
 * son terme (sortie du mode, engagement, banc) — c'est la MÊME fonction, jamais
 * un second chemin qui pourrait diverger de l'aperçu.
 *
 * CE QUE LE BUDGET COUVRE, et il faut le dire : le CPU de remplissage des
 * tampons. `Buffer.update` de Pixi n'écrit rien au GPU — il marque un onglet
 * sale et émet un événement ; le téléversement réel a lieu à la liaison du
 * mesh, pendant le rendu de la frame. Le budget borne donc notre part, pas la
 * frame entière : c'est le banc, avec ses `?seed=100000`, qui doit mesurer la
 * frame (point 3 du dossier).
 */
function passe(budgetMs: number): void {
  const c = cible
  if (c === null || hote === null) return
  // VOIE R : rien à repeindre — l'effet vit dans le rendu, pas dans les
  // couleurs du document. Sortie avant toute lecture d'horloge, donc un
  // ajustement raster ne coûte pas même une mesure de temps par frame.
  if (voieR() !== null) return
  const n = c.ids.length
  if (curVisible >= n && curReste >= n) return
  const t0 = performance.now()
  let total = 0
  for (;;) {
    // Une lecture de la vue par LOT (unités monde des deux côtés) : elle suit la
    // caméra si elle bouge pendant une longue repeinte, sans coûter un appel
    // par trait.
    const vu = curVisible < n ? hote.filtreVisible() : null
    let k = 0
    // 1. CE QUI EST SOUS LES YEUX. Le balayage traverse aussi les traits hors
    //    champ (une comparaison de bbox chacun, ~0,5 ms sur 100 000) : ils sont
    //    laissés à la seconde boucle, qui les retrouve par `peints`.
    while (k < LOT && curVisible < n && vu !== null) {
      const i = curVisible++
      if (peints[i] === 1 || !vu(c.ids[i]!)) continue
      peints[i] = 1
      lotIds[k] = c.ids[i]!
      lotRgb[k] = couleurDe(c.base[i]!)
      k++
    }
    // 2. LE RESTE, une fois l'écran juste. Conditionné à la fin de la première
    //    boucle : tant qu'elle n'a pas fini, ce qu'on voit passe d'abord.
    while (k < LOT && curVisible >= n && curReste < n) {
      const i = curReste++
      if (peints[i] === 1) continue
      peints[i] = 1
      lotIds[k] = c.ids[i]!
      lotRgb[k] = couleurDe(c.base[i]!)
      k++
    }
    if (k > 0) {
      hote.peindre(c.layerId, lotIds, lotRgb, k)
      total += k
    }
    // Le temps se lit APRÈS le travail, jamais avant : c'est `peindre` qu'il
    // s'agit de borner.
    if (curVisible >= n && curReste >= n) break
    if (performance.now() - t0 > budgetMs) break
    // Un lot vide alors qu'il reste des curseurs à avancer ne peut pas arriver
    // (chaque tour consomme au moins un index), mais s'il arrivait il ferait
    // une boucle infinie : la garde coûte une comparaison par lot.
    if (k === 0) break
  }
  passeDernierMs = performance.now() - t0
  if (passeDernierMs > passePireMs) passePireMs = passeDernierMs
  passeTraits += total
}

/**
 * Une repeinte est-elle EN VOL ? Lu par le ticker de `main.ts` pour suspendre
 * la recuisson de LOD le temps qu'elle converge : chaque cran de glissement
 * repeint toute la cible, ce qui annule le job de recuisson en cours
 * (`ChunkField.recolorBatch`), que `maintain` ré-arme à la frame suivante pour
 * le faire annuler encore. Oscillation bornée mais pure perte — et une
 * recuisson qui lit des couleurs à moitié rafraîchies n'a de toute façon rien à
 * cuire de bon. Elle reprend d'elle-même dès la convergence, donc dès que la
 * main s'arrête.
 */
export function ajustPasseEnCours(): boolean {
  // Voie R : aucune repeinte n'est jamais en vol, donc la recuisson de LOD ne
  // se suspend pas — un flou ne touche à aucune couleur de trait, il n'y a rien
  // dont une cuisson pourrait lire une version à moitié rafraîchie.
  if (voieR() !== null) return false
  return actif && cible !== null && (curVisible < cible.ids.length || curReste < cible.ids.length)
}

/**
 * Appelé une fois par frame par le ticker de `main.ts`. Sort sur une comparaison
 * de booléen quand aucun ajustement n'est ouvert — c'est-à-dire pendant qu'on
 * dessine.
 */
export function ajustTick(budgetMs: number): void {
  if (!actif) return
  majDisque()
  // A34 : zoomer barre ouverte change ce que vaut À L'ÉCRAN un canal écran,
  // sans toucher au réglage. Une comparaison par frame (`Object.is` : un NaN
  // égale un NaN, sinon il relirait à chaque frame) ; la lecture n'est refaite
  // que sur les frames où le zoom a bougé, et n'écrit le DOM que sur différence.
  if (lectureEcran && hote !== null && !Object.is(hote.mondeParPixel(), lectureMpp)) lectureSale = true
  if (lectureSale) {
    majLecture()
    lectureSale = false
  }
  passe(budgetMs)
}

/**
 * Place le disque à l'écran, ou le cache.
 *
 * Écrit le DOM **seulement si la position projetée a bougé** : la caméra n'est
 * pas forcément immobile pendant un ajustement (on peut zoomer en réglant),
 * donc cette fonction tourne à chaque frame — mais elle ne touche au style
 * qu'au pixel près, sur différence.
 *
 * ⚠️ LA RÈGLE DU MÉMO, et elle a mordu : **`disquePose` compare des
 * PROJECTIONS, il ne POSSÈDE pas le foyer.** Le foyer n'a qu'un propriétaire,
 * le `Reglage`. Tant que le mémo n'est comparé qu'à une projection recalculée
 * depuis ce propriétaire, il est juste ; dès qu'un chemin RECHARGE le réglage
 * sans l'invalider, il fige une position calculée depuis une valeur périmée et
 * l'interface MENT — le disque s'affiche là où le foyer n'est plus.
 *
 * D'où `force`, à passer par tout chemin qui recharge le réglage (ouverture du
 * mode, « Réinitialiser ») : le mémo tombe, la projection repart du réglage.
 */
function majDisque(force = false): void {
  const d = voieR()
  const cfg = d?.disque
  if (disqueEl === null) return
  if (cfg === undefined || hote === null) {
    if (disquePose !== null) {
      disqueEl.classList.remove('montre')
      disquePose = null
    }
    return
  }
  if (force) disquePose = null
  const [sx, sy] = hote.ecranDe(lire(reglage, cfg.x), lire(reglage, cfg.y))
  const rx = Math.round(sx)
  const ry = Math.round(sy)
  if (disquePose !== null && disquePose[0] === rx && disquePose[1] === ry) return
  disquePose = [rx, ry]
  disqueEl.classList.add('montre')
  disqueEl.style.transform = `translate(${rx}px, ${ry}px)`
}

/** La phrase d'aide du sous-mode « Régler » — celle de la barre depuis la T1,
 * gardée ici parce que `majMasque` doit pouvoir la REMETTRE. Déclarée AVANT son
 * lecteur : une constante de module lue par une fonction d'interface est le
 * couloir même de la leçon n°11, et le typecheck ne le voit pas. */
const AIDE_REGLER = 'Glisse horizontalement sur le canvas pour régler le canal choisi. Échap = annuler.'

/**
 * LA CONSIGNE DU GESTE 2D (A26, atelier S1 : les reflets). Le Flou de mouvement
 * ne se règle pas « horizontalement sur le canal choisi » : le glissé DÉSIGNE
 * la traînée — son sens donne la Direction, sa longueur la Course, les deux à la
 * fois, quel que soit l'onglet allumé. L'ancienne phrase a fait choisir
 * « Direction » puis glisser à l'horizontale : la Course bougeait, l'angle
 * restait à 0°. Dite au TOAST d'entrée (texte de l'étude 4 § 1.2) et gardée
 * dans la ligne d'aide ; posée par la CAPACITÉ `geste2D`, jamais par le nom de
 * l'effet.
 */
const CONSIGNE_GESTE_2D = 'Glisse dans le sens de la traînée : la longueur règle la course'

/** La ligne d'aide du sous-mode « Régler » pour l'effet OUVERT. */
function aideRegler(): string {
  return voieR()?.geste2D !== undefined ? `${CONSIGNE_GESTE_2D}. Échap = annuler.` : AIDE_REGLER
}

/**
 * LA RANGÉE DU MASQUE, ET CE QU'ELLE DIT (T9).
 *
 * Trois choses au même endroit, parce qu'elles décrivent le même état et que
 * les séparer les ferait diverger : quel sous-mode est ALLUMÉ, ce que le masque
 * PORTE, et ce qu'un posé sur le canvas va FAIRE. La règle UX de Reda demande
 * les trois — un mode qui ne se voit pas est un mode dont on ne sort pas.
 *
 * Appelée aux gestes d'interface (ouverture, clic de sous-mode, relâché d'un
 * trait, inversion, fermeture) et JAMAIS par frame ni par `pointermove`.
 */
function majMasque(): void {
  if (masqueEl === null) return
  const montre = actif && voieR() !== null
  masqueEl.style.display = montre ? '' : 'none'
  if (masqueInfoEl !== null) masqueInfoEl.style.display = montre ? '' : 'none'
  for (const [clef, el] of masqueBtns) {
    // `inverser` n'est pas un sous-mode mais une BASCULE : son allumage lit le
    // document, pas la variable de mode — deux vérités pour un même état
    // finiraient par ne pas dire la même chose (leçon n°66).
    if (clef !== 'inverser') el.classList.toggle('actif', clef === sousMode)
  }
  if (!montre || cible === null || hote === null) {
    // La ligne d'aide reprend sa phrase de toujours dès que la rangée disparaît
    // (voie V, mode fermé) : laissée sur « peins sur le canvas », elle
    // décrirait un geste qui n'existe plus.
    if (aideEl !== null) aideEl.textContent = AIDE_REGLER
    return
  }
  const m = hote.masqueLire(cible.layerId)
  masqueBtns.get('inverser')?.classList.toggle('actif', m.inverse)
  if (masqueInfoEl !== null) {
    masqueInfoEl.textContent =
      m.traits.length === 0
        ? 'Aucun masque — l’effet porte sur tout le calque.'
        : `Masque : ${m.traits.length} trait${m.traits.length > 1 ? 's' : ''}` +
          (m.inverse ? ' — INVERSÉ (l’effet porte hors de la zone peinte).' : ' — l’effet porte sur la zone peinte.')
  }
  if (aideEl !== null) {
    aideEl.textContent =
      sousMode === 'peindre'
        ? 'Peins sur le canvas : la zone peinte reçoit l’effet. Échap = revenir au réglage.'
        : sousMode === 'gomme'
          ? 'Frotte sur le canvas : la zone frottée perd l’effet. Échap = revenir au réglage.'
          : aideRegler()
  }
}

/**
 * CHANGE DE SOUS-MODE. Porte des quatre boutons ET du banc — un seul chemin,
 * donc l'interface ne peut pas atteindre un état que le banc ne sait pas poser.
 *
 * Les deux refus sont ANNONCÉS plutôt que silencieux (leçon n°64) :
 * - hors voie R, il n'y a pas de masque à peindre ;
 * - une GOMME sur un masque VIDE éteindrait l'effet PARTOUT au lieu de retirer
 *   une zone. Le neutre du masque est « pas de masque = effet plein », mais dès
 *   qu'un trait existe la couverture se calcule depuis une ardoise NOIRE : le
 *   premier trait de gomme d'un masque vierge est donc un interrupteur, pas une
 *   gomme. Refuser et le dire vaut mieux que laisser le calque s'éteindre.
 */
export function ajustSousMode(m: AjustSousMode): void {
  if (!actif || hote === null || cible === null) return
  if (voieR() === null) {
    hote.toast('Le masque est réservé aux effets de rendu — celui-ci recolore l’encre, calque par calque')
    return
  }
  if (m === 'gomme' && hote.masqueLire(cible.layerId).traits.length === 0) {
    hote.toast('Rien à gommer — peins d’abord une zone (sans masque, l’effet porte partout)')
    return
  }
  if (m === sousMode) return
  // Un sous-mode qui change SOUS LE DOIGT laisserait un geste écrire ce que la
  // barre ne montre plus : le trait en cours se solde d'abord, à sa valeur —
  // même règle qu'au changement de canal.
  geste?.fin()
  sousMode = m
  majMasque()
}

/**
 * INVERSE la couverture du masque. Une BASCULE, pas un sous-mode : elle écrit le
 * document (l'état vit sur le calque), et son allumage se lit là.
 */
export function ajustMasqueInverser(): void {
  if (!actif || hote === null || cible === null || voieR() === null) return
  /**
   * LE TRAIT EN COURS SE SOLDE D'ABORD — même règle qu'au changement de
   * sous-mode et de canal, et ici elle CORRIGE : le trait en cours réécrit le
   * masque avec l'inversion qu'il a lue à son posé, donc un « Inverser » tapé
   * de l'autre main pendant qu'on peint aurait été effacé au segment suivant.
   * La barre arrête la propagation de ses posés (c'est un contrôle, pas une
   * surface de dessin), donc le filet `autreDoigt` du geste ne les voit jamais
   * — cette ligne est la seule qui puisse le dire.
   */
  geste?.fin()
  const m = hote.masqueLire(cible.layerId)
  if (m.traits.length === 0) {
    hote.toast('Rien à inverser — sans masque, l’effet porte déjà partout')
    return
  }
  hote.masqueEcrire(cible.layerId, m.traits, !m.inverse, false)
  majMasque()
}

/**
 * ÉCHAP REMONTE D'UN CRAN (T9).
 *
 * En Peindre ou en Gomme, il rend le sous-mode « Régler » et le mode reste
 * OUVERT ; en Régler, il n'a rien à consommer et l'annulation du mode suit son
 * cours (`fermerAjust(false)`, inchangé). C'est la sortie que la ligne d'aide
 * annonce, et l'ordre habituel des modes empilés : on quitte le plus intérieur
 * d'abord. Rend VRAI si la touche a été consommée.
 */
export function ajustEchapSousMode(): boolean {
  if (!actif || sousMode === 'regler') return false
  geste?.fin()
  sousMode = 'regler'
  majMasque()
  return true
}

/** Traits restant à repeindre dans la génération courante (banc). */
function restant(): number {
  if (cible === null) return 0
  let n = 0
  for (let i = 0; i < peints.length; i++) if (peints[i] === 0) n++
  return n
}

// ═══════════════ entrée, sortie, réglage ═══════════════

/** Les canaux VISIBLES : ceux de l'onglet courante, plus ceux qui n'ont pas de
 * onglet. Une seule dérivation, lue par la barre, par le rail et par la lecture —
 * trois filtres séparés auraient fini par ne plus montrer la même chose. */
function canauxVisibles(): AjustCanalDef[] {
  return def().canaux.filter((c) => c.onglet === undefined || c.onglet === onglet)
}

function canalDef(clef: string): AjustCanalDef | null {
  return def().canaux.find((c) => c.clef === clef) ?? null
}

/**
 * Ouvre le mode sur un effet. Toute la coquille se règle sur la DÉCLARATION de
 * l'effet (`AJUST_DEFS`) : ses canaux, ses plages, son nom. Un effet sans canal
 * (Inverser) ouvre une barre sans rail ni « Réinitialiser » — pas un cas
 * particulier, juste une liste vide qui traverse le même code.
 */
export function ouvrirAjust(quoi: AjustEffet = 'hsb'): void {
  if (hote === null || actif) return
  const refus = hote.refusDOuverture()
  if (refus !== null) {
    hote.toast(refus)
    return
  }
  // L'effet est choisi AVANT la cible : c'est sa voie qui dit ce que « la
  // cible » veut dire (les traits recolorables, ou le calque entier).
  effet = quoi
  const c = hote.cible(def().voie)
  // `null` = refus DÉJÀ annoncé par l'hôte (leçon n°69 : une portée muette est
  // indiscernable d'un outil cassé).
  if (c === null) return
  cible = c
  // Les clefs du réglage sont posées DEPUIS les canaux de l'effet, et les
  // anciennes retirées : un réglage qui garderait les clefs de l'effet
  // précédent ferait mentir `neutre` et l'auto-test (leçon n°79 — dériver de la
  // structure, jamais réénumérer).
  for (const k of Object.keys(reglage)) delete reglage[k]
  for (const cd of def().canaux) reglage[cd.clef] = 0
  /**
   * VOIE R — le réglage part de ce que le calque PORTE DÉJÀ, pas de zéro.
   *
   * C'est la conséquence directe de « l'effet raster est un attribut de calque
   * persistant » : ouvrir le flou sur un calque flouté, c'est venir le
   * MODIFIER. Ouvrir à zéro montrerait le calque net d'un coup et obligerait à
   * retrouver son réglage à la main — et surtout, « ce que l'aperçu montre » ne
   * serait plus « ce que le calque porte » à l'instant où l'on entre.
   * `fxBase` retient cette valeur d'entrée : c'est le `base` de la couleur, et
   * c'est à lui que l'engagement se compare (pas au neutre — un rayon ramené à
   * zéro sur un calque flouté EST un changement à écrire).
   */
  fxBase = null
  const dR = voieR()
  if (dR !== null) {
    fxBase = hote.fxLire(c.layerId, dR.passe)
    for (const cd of def().canaux) reglerUn(cd.clef, fxBase[cd.clef] ?? 0)
  }
  // L'état de l'ÉDITEUR se remet à l'usine au même endroit que le réglage : ce
  // sont les deux moitiés d'un même « à quoi cet effet est réglé », et les
  // séparer ferait rouvrir Curves sur les nœuds de la fois d'avant.
  reinitEditeurs()
  onglet = def().onglets[0]?.clef ?? ''
  canal = canauxVisibles()[0]?.clef ?? ''
  identite = false
  // L'HISTOGRAMME décrit la cible telle qu'elle est MAINTENANT, et il ne bougera
  // plus : il montre l'AVANT pendant qu'on règle. Calculé sur le DOCUMENT, sans
  // la moindre lecture GPU (leçon n°54 — c'est ce readback-là qui calait le
  // pipeline aux vignettes).
  histo = def().editeur === 'courbes' ? hote.histogramme(c) : null
  // Les tampons de la passe de repeinte n'existent QUE pour la voie V : sur un
  // calque de 100 000 traits, la voie R n'a rien à repeindre et ces trois
  // allocations (un octet par trait + deux lots) seraient du déchet pur.
  peints = new Uint8Array(dR === null ? c.ids.length : 0)
  // Les tampons de lot ne portent qu'un LOT, pas la cible entière : 16 Ko au
  // lieu de 800 Ko sur 100 000 traits, et c'est tout ce qu'un tour de boucle
  // peut y écrire.
  const taille = dR === null ? Math.min(c.ids.length, LOT) : 0
  lotIds = new Uint32Array(taille)
  lotRgb = new Uint32Array(taille)
  passePireMs = 0
  passeTraits = 0
  actif = true
  generation()
  togglePopover(null)
  barreEl?.classList.add('ouvert')
  if (nomEl !== null) nomEl.textContent = def().nom
  batirOnglets()
  if (porteeEl !== null) {
    const v = c.verrouilles
    porteeEl.textContent =
      `Calque « ${c.nom} » — ${c.nbTraits} trait${c.nbTraits > 1 ? 's' : ''}` +
      (v > 0 ? ` (${v} verrouillé${v > 1 ? 's' : ''} ignoré${v > 1 ? 's' : ''})` : '') +
      // La voie R filtre le calque COMPOSÉ : sa portée est le calque entier, et
      // la barre le dit — sinon « 12 traits » laisserait croire à une opération
      // trait par trait, qui n'a aucun sens pour un flou.
      (voieR() !== null ? ' — tout le calque (effet de rendu)' : '')
  }
  majLecture()
  /**
   * LE GRAPHE EN DERNIER, et c'est un correctif.
   *
   * Il se dimensionne sur son `clientWidth`, donc sur la largeur de la barre —
   * qui n'est PAS connue tant que la barre n'a pas reçu tout son contenu : le
   * nom de l'effet, les onglets, la portée (« Calque "X" — N traits ») et la
   * lecture la font grandir au-delà de son `min-width`. Appelé avant eux, le
   * canvas prenait un tampon à l'ANCIENNE largeur que la CSS étirait ensuite —
   * mesuré au banc : tampon de 390 pour 585 px CSS, soit un rapport de 1,5
   * exact. Conséquence : NETTETÉ seulement (le pointage passe par un
   * `getBoundingClientRect` vivant, donc les nœuds tombaient juste), et rattrapée
   * au premier geste — mais le premier coup d'œil était flou, sur l'écran d'un
   * dessinateur.
   *
   * C'est la leçon n°9 (« ce qui se remplit après le layout se positionne après
   * le layout ») dans sa version DOM. Mon commentaire d'origine l'invoquait pour
   * justifier de passer APRÈS l'ouverture de la barre… et la violait deux lignes
   * plus bas en passant AVANT son contenu. Une loi citée n'est pas une loi
   * appliquée.
   */
  majEditeurs()
  // LE DISQUE SE RESYNCHRONISE ICI, depuis le réglage qu'on vient de charger —
  // et pas à la frame suivante. Sans ça, le mémo de projection survivait à la
  // fermeture précédente et l'overlay repartait d'un foyer périmé : le disque
  // s'affichait au centre alors que le foyer valait ce que l'utilisateur avait
  // posé. C'est aussi ce qui le rend juste AVANT la première frame, donc
  // saisissable dès l'ouverture.
  majDisque(true)
  // LE SOUS-MODE REPART À « RÉGLER » À CHAQUE OUVERTURE (T9) : un mode s'ouvre
  // sur son comportement de toujours, jamais sur celui qu'on avait laissé la
  // fois d'avant — et surtout pas sur un pinceau, qui écrirait le calque au
  // premier posé de quelqu'un venu régler un rayon.
  sousMode = 'regler'
  majMasque()
  majBouton()
  // A26 : le geste 2D se DIT en entrant, là où l'œil est (le toast se range
  // sous la carte d'ajustement, 5952c4c) — la ligne d'aide le répète ensuite.
  if (dR?.geste2D !== undefined) hote.toast(CONSIGNE_GESTE_2D)
}

/**
 * Ferme le mode. `engager` : la couleur devient celle du document, avec son pas
 * d'annulation. Sinon on RESTAURE — court-circuit d'identité levé, passe menée à
 * son terme, donc les couleurs de base au bit, sans dépendre du neutre de
 * l'effet (Inverser n'en a pas).
 *
 * Rend VRAI si le mode était ouvert : Échap sait alors que sa touche a été
 * consommée et n'ira pas toucher au document derrière.
 */
export function fermerAjust(engager = false): boolean {
  if (!actif || cible === null) return false
  const c = cible
  const d = def()
  if (engager && d.voie === 'R') {
    /**
     * VOIE R — l'engagement compare au réglage D'ENTRÉE, jamais au neutre.
     *
     * Sur la voie V, « le réglage est neutre » et « rien n'a changé » sont la
     * même chose, parce que le point de départ EST le document. Ici le point de
     * départ est ce que le calque portait : ramener un flou de 20 à 0 est
     * neutre POUR L'EFFET et pourtant c'est le changement le plus fréquent
     * qu'on lui demande (retirer un flou). Confondre les deux aurait rendu le
     * retrait d'un flou impossible autrement qu'en supprimant le calque.
     */
    let change = false
    for (const cd of d.canaux) {
      if (lire(reglage, cd.clef) !== (fxBase?.[cd.clef] ?? 0)) change = true
    }
    if (change) hote?.fxEngager(c, d.passe, reglageAvecOnglet(d))
    else hote?.toast('Réglage inchangé — rien n’a été appliqué')
  } else if (engager) {
    // Pas de garde de voie ici : la branche R est sortie plus haut, donc `d` est
    // forcément un effet de couleur. Le ternaire qui traînait était MORT, et un
    // repli mort sur un chemin d'engagement est un résultat faux en attente.
    const apres = new Uint32Array(c.ids.length)
    for (let i = 0; i < c.ids.length; i++) apres[i] = (d as AjustDefV).couleur(c.base[i]!, reglage)
    hote?.engager(c, apres)
  } else if (d.voie === 'V') {
    identite = true
    generation()
    passe(Infinity)
  }
  /**
   * L'APERÇU DE LA VOIE R EST LEVÉ ICI, UNE FOIS, SUR LES DEUX CHEMINS.
   *
   * C'est sa seule sortie, et elle est explicite plutôt que dérivée du
   * court-circuit d'identité : l'aperçu vit le temps du MODE, il ne doit ni
   * survivre à sa fermeture (il forcerait le composite à jamais et masquerait
   * la valeur engagée) ni disparaître pendant (chaque appui sur « Aperçu »
   * rebasculerait le mode de rendu du document).
   *
   * APRÈS l'engagement, jamais avant : à cet instant le calque porte déjà la
   * valeur écrite, donc la levée ne change pas un pixel. Dans l'autre ordre,
   * une frame pourrait s'intercaler et montrer le calque nu.
   */
  if (d.voie === 'R') hote?.fxApercu(c.layerId, d.passe, null)
  // LE SÉLECTEUR CIBLÉ EST CONGÉDIÉ AVANT TOUT LE RESTE : tant qu'il vit, il
  // porte à l'écran un bandeau qui nomme un point d'un mode qu'on est en train
  // de fermer. Sortie symétrique de l'entrée (`choisirCouleur`), et posée ICI —
  // dans la porte de fermeture — pour que le prochain éditeur qui ouvrira un
  // sélecteur en hérite sans y penser.
  if (selecteurCible !== null) {
    selecteurCible = null
    hote?.congedierCouleur()
  }
  hote?.ferme(c, engager)
  actif = false
  cible = null
  // Le mode peut se refermer EN PLEIN GESTE (Échap d'une autre main) : chacun
  // démonte ses propres écouteurs, sinon ils survivraient au mode qui les a fait
  // naître (motif de `region.ts`). LES DEUX, pas seulement le glissement — le
  // maintien d'« Aperçu » en est un aussi, et il vit sur `window` comme lui.
  // APRÈS `actif = false` : les deux `fin` s'en servent pour ne pas toucher à
  // l'état d'un mode qui n'existe plus.
  geste?.fin()
  maintien?.fin()
  // L'ÉTAT DES ÉDITEURS repart à l'usine ICI, dans la porte de fermeture : il
  // survivait à la sortie du mode, si bien qu'après « ouvrir, tirer un nœud,
  // Annuler » les couleurs revenaient au bit mais l'auto-test — qui lit l'état
  // vivant — criait sur un document sain.
  reinitEditeurs()
  peints = new Uint8Array(0)
  lotIds = new Uint32Array(0)
  lotRgb = new Uint32Array(0)
  // Le réglage d'entrée de la voie R meurt avec le mode : gardé, il ferait
  // comparer le prochain ajustement à l'état d'un calque qu'il ne vise pas.
  fxBase = null
  memo.clear()
  barreEl?.classList.remove('ouvert')
  // LE DISQUE DISPARAÎT AVEC LE MODE : un point focal qui survivrait à
  // l'ajustement serait un état sans sortie (règle UX de Reda).
  disqueEl?.classList.remove('montre')
  disquePose = null
  // LE SOUS-MODE MEURT AVEC LE MODE, et sa rangée avec lui : un pinceau de
  // masque qui survivrait à la fermeture serait un état sans indicateur (la
  // barre est partie) et sans sortie (plus un bouton à cliquer). `majMasque`
  // remet aussi la ligne d'aide à sa phrase de réglage.
  sousMode = 'regler'
  majMasque()
  majBouton()
  return true
}

/**
 * Écrit UN canal, EN PLACE. Le mutateur unique de `reglage` : le glissement
 * passe par lui à chaque `pointermove`, et il n'alloue rien — ni l'objet
 * littéral d'un appel nommé, ni un `reglage` de remplacement. Rend VRAI si la
 * valeur a bougé (l'arrondi à l'unité fait que la plupart des mouvements de
 * quelques pixels ne changent rien).
 */
function reglerUn(clef: string, v: number): boolean {
  const k = canalDef(clef)
  // Un canal inconnu de l'effet courant est IGNORÉ, pas écrit : sans ça, le
  // banc pourrait poser une clef `h` sur Color Balance et fabriquer un réglage
  // que `neutre` ne sait pas lire — un état dont aucune sortie ne se relève.
  if (k === null) return false
  /**
   * Borné d'abord, arrondi ENSUITE et seulement si le canal est discret.
   *
   * ⚠️ INVARIANT : **les bornes d'un canal DISCRET sont entières.** Cet ordre
   * (`round ∘ clamp`) ne rend le même résultat que l'ancien (`clamp ∘ round`)
   * que grâce à ça — vérifié sur toutes les bornes du fichier (±100, ±180,
   * 0/1, 0/60, 0/100, 1/6, 1/60). Le jour où une passe déclarera un canal
   * discret à borne FRACTIONNAIRE, les deux ordres divergeront au bord.
   */
  // UN CANAL ÉCRAN S'ÉCRIT ICI EN MONDE, sans borne ni arrondi de monde (A34) :
  // ses bornes et son cran sont des px, appliqués par le glissé.
  // Écrêter ici à 60 u ferait fondre un flou posé en plein dézoom à sa
  // réouverture, et arrondir ferait d'un flou posé à ×38 un flou nul.
  const ecran = canalEcran(k)
  const borne = !Number.isFinite(v) ? 0 : ecran ? Math.max(0, v) : Math.max(k.min, Math.min(k.max, v))
  const n = k.continu === true || ecran ? borne : Math.round(borne)
  // Comparaison des valeurs TELLES QU'ÉCRITES, sans epsilon : un seuil « assez
  // proche » sur un canal continu serait une re-quantification déguisée, donc
  // le défaut qu'on vient de retirer, sous un autre nom.
  if (n === reglage[clef]) return false
  reglage[clef] = n
  return true
}

/**
 * L'ÉCHELLE D'UN GESTE SUR UN CANAL ÉCRAN (A34) : combien d'unités monde vaut
 * un px au POSÉ — ou `null` quand le zoom est hors du domaine où un px a une
 * taille monde représentable (au-delà de l'étage 32, `camera.zoom` déborde et
 * `mondeParPixel` vaut 0 ; au bord, la valeur en place ramenée en px déborde).
 * `null` = le geste est AVALÉ sans rien écrire : écrire là-bas, c'était écrire
 * `NaN`, que la porte change en 0 — l'effet effacé par un simple posé.
 */
function echelleGeste(k: AjustCanalDef): number | null {
  if (hote === null) return null
  const mpp = hote.mondeParPixel()
  return mpp > 0 && Number.isFinite(lire(reglage, k.clef) / mpp) ? mpp : null
}

/** Le posé AVALÉ d'un canal écran hors d'échelle : rien n'est écrit, et on le
 * DIT — un posé sans effet ni message serait indiscernable d'une panne (leçon
 * n°64). La lecture le dit aussi, tant que la vue reste là (`majLecture`). */
function horsEchelle(): true {
  hote?.toast('Trop profond pour régler cette longueur à l’écran — dézoome un peu : la valeur posée est gardée')
  lectureSale = true
  return true
}

/** Écrit un réglage — porte des boutons et du banc. Le glissement passe par
 * `reglerUn` directement (zéro allocation) ; les deux finissent sur le même
 * mutateur, donc il n'existe qu'une façon de régler. Les clefs sont GÉNÉRIQUES
 * depuis la T2 : `{h, s, b}` pour HSB, `{rc_o, vm_m, …}` pour Color Balance —
 * la forme du banc T1 reste valide telle quelle. */
export function ajustRegler(r: Reglage): void {
  if (!actif) return
  let change = false
  for (const clef of Object.keys(r)) {
    if (reglerUn(clef, r[clef]!)) change = true
  }
  if (change) generation()
}

/**
 * REMET TOUS LES CANAUX DE L'EFFET À ZÉRO — les NEUF de Color Balance, pas les
 * trois de l'onglet visible.
 *
 * Deux raisons, et la seconde est la vraie. C'est la parité Procreate ; mais
 * surtout, « Réinitialiser » veut dire « retour au neutre de l'effet », ce qui
 * est la même notion que le court-circuit d'identité de la coquille. Une remise
 * à zéro partielle laisserait des valeurs actives dans un onglet qu'on ne
 * regarde pas : un état à moitié caché, que le bouton prétendrait avoir effacé.
 *
 * DÉRIVÉ de la déclaration de l'effet, jamais réénuméré : la version d'origine
 * écrivait `{h, s, b}` à la main et ne faisait donc **rigoureusement rien** sur
 * Color Balance — les trois clefs y sont inconnues, et la garde de `reglerUn`
 * les ignorait en silence. Un bouton affiché qui n'agit pas, dans la tranche
 * même qui cite la leçon n°79.
 */
function reinitialiser(): void {
  if (!actif) return
  let change = false
  for (const c of def().canaux) {
    if (reglerUn(c.clef, 0)) change = true
  }
  // Et l'ÉDITEUR, s'il y en a un : « Réinitialiser » veut dire « retour au
  // neutre de l'effet », et le neutre de Curves vit dans ses nœuds. Le tester
  // AVANT de remettre à l'identité — sinon on repeindrait pour rien à chaque
  // clic sur une courbe déjà droite.
  if (def().editeur === 'courbes' && !courbesNeutres()) {
    reinitCourbes()
    change = true
  }
  // Pour la carte de dégradé, « Réinitialiser » ne peut pas vouloir dire « le
  // neutre » — elle n'en a pas. Il veut dire « reviens au PREMIER préréglage »,
  // c'est-à-dire à l'état d'ouverture : le seul point de repère que l'effet
  // possède, et celui que la main cherche quand elle a trop édité.
  if (def().editeur === 'degrade') {
    const p0 = PRESETS[0]!
    if (ecrireDegrade(p0.points.map((q) => ({ ...q })), -1, p0.nom).change) change = true
  }
  if (change) generation()
  majEditeurs()
  // « Réinitialiser » recharge le réglage, foyer compris : même invalidation.
  majDisque(true)
  majLecture()
}

/**
 * Choisit l'ONGLET courant : ce qui est SOUS LA MAIN, jamais une valeur.
 *
 * Le mot a été généralisé en T3, et le renommage `plage → onglet` a été fait
 * SEUL, `tsc` vert, avant que Curves n'existe — même discipline que le
 * `locked → thicknessLocked` de types.ts, et pour la même raison : à partir du
 * moment où un mot désigne deux choses, un site finit par lire la mauvaise.
 * Ce que l'onglet désigne dépend de l'effet, et c'est tout l'intérêt :
 *  - Color Balance : une PLAGE TONALE (ombres / tons moyens / hautes lumières),
 *    qui choisit lesquels des neuf curseurs sont visibles ;
 *  - Curves : une COURBE (gamma / R / V / B), qui choisit laquelle on édite.
 * Dans les deux cas, changer d'onglet ne modifie AUCUNE valeur — d'où l'absence
 * de `generation()` ici, et la lecture qui se contente de suivre.
 */
export function ajustOnglet(clef: string): void {
  if (!actif || onglet === clef) return
  if (!def().onglets.some((p) => p.clef === clef)) return
  // LE DOIGT POSÉ REND LA MAIN D'ABORD, à sa valeur courante (jumeau du
  // correctif « second pointeur » de la T1, sur l'autre porte). Un glissement
  // est lié au canal qu'il a saisi : le laisser vivre pendant qu'on change
  // d'onglet ferait écrire un canal DEVENU INVISIBLE — en T1 on voyait au moins
  // l'ancien canal bouger dans la lecture, ici l'onglet cache le témoin.
  geste?.fin()
  onglet = clef
  canal = canauxVisibles()[0]?.clef ?? ''
  /**
   * ⚠️ UN ONGLET QUI ÉCRIT UN CANAL DOIT RÉGÉNÉRER L'APERÇU.
   *
   * Le commentaire ci-dessus disait « changer d'onglet ne modifie AUCUNE
   * valeur, d'où l'absence de generation() ici ». C'était VRAI jusqu'à la T5 —
   * une plage de Color Balance et une courbe de Curves choisissent ce qu'on a
   * SOUS LA MAIN, pas ce que l'image montre. La T6 l'a rendu FAUX en
   * introduisant `ongletCanal` : le mode du bruit, le type du glitch et le mode
   * de la trame descendent, eux, dans le réglage et changent le rendu.
   *
   * Le défaut vécu (relevé par la relecture adverse) : cliquer « Ridges » en
   * plein aperçu ne changeait pas un octet — l'onglet disait Ridges, l'image
   * montrait Clouds — jusqu'à ce qu'on touche un curseur sans rapport, qui
   * rattrapait le mode au passage. C'est la leçon n°83 au produit : l'état
   * était appliqué, il n'était pas VISIBLE.
   *
   * La distinction n'est pas une liste d'effets, c'est la DÉCLARATION : un
   * effet qui déclare `ongletCanal` fait de son onglet une valeur, donc une
   * génération ; les autres n'ont rien à re-rendre. Un effet futur à onglets
   * hérite du bon comportement en déclarant — ou en ne déclarant pas.
   */
  const d = def()
  if (d.voie === 'R' && d.ongletCanal !== undefined) generation()
  batirOnglets()
  majEditeurs()
  majLecture()
}

/** Nom de la T2, gardé VIVANT parce que le banc de la tranche précédente
 * l'appelle et que ses scripts sont archivés tels quels. Un alias d'une ligne
 * coûte moins qu'une preuve qu'on ne peut plus rejouer. */
export const ajustPlage = ajustOnglet

// ═══════════════ T3 — l'éditeur de courbes ═══════════════

/**
 * NORMALISE une liste de nœuds : bornée, entière, triée, sans doublon d'abscisse,
 * avec ses deux extrémités, plafonnée à `NOEUDS_MAX`.
 *
 * Tout ce qui entre dans l'état passe par ici — le graphe comme le banc. Deux
 * portes qui normaliseraient chacune à leur façon, ce serait deux courbes
 * différentes pour le même geste ; et la LUT, elle, suppose des abscisses
 * strictement croissantes (division par `p1.x - p0.x`).
 */
export function normaliserNoeuds(bruts: Noeud[], suivi = -1): { noeuds: Noeud[]; suivi: number } {
  const b = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(255, Math.round(v))) : 0)
  const tries = bruts.map((n, i) => ({ x: b(n.x), y: b(n.y), src: i }))
  /**
   * LE NŒUD TENU GAGNE, STRUCTURELLEMENT — clef de tri secondaire.
   *
   * La première écriture disait « le dernier gagne, donc celui qu'on tient
   * l'emporte » : c'était FAUX une fois sur deux. `Array.sort` est stable, donc
   * à abscisse égale l'ordre du tableau d'entrée survit, et le survivant du
   * dédoublonnage dépendait du SENS du glissement — traîner un nœud vers la
   * droite le faisait gagner, vers la gauche il perdait, et la hauteur qu'on
   * venait de régler était jetée sous le doigt.
   *
   * Ici le nœud suivi est explicitement trié EN DERNIER parmi ses ex æquo : la
   * règle « le dernier gagne » devient alors une propriété, plus une espérance.
   */
  tries.sort((p, q) => p.x - q.x || (p.src === suivi ? 1 : q.src === suivi ? -1 : 0))
  const out: Array<{ x: number; y: number; src: number }> = []
  for (const n of tries) {
    if (out.length > 0 && out[out.length - 1]!.x === n.x) out[out.length - 1] = n
    else out.push(n)
  }
  if (out.length === 0 || out[0]!.x !== 0) out.unshift({ x: 0, y: out[0]?.y ?? 0, src: -1 })
  if (out[out.length - 1]!.x !== 255) out.push({ x: 255, y: out[out.length - 1]!.y, src: -1 })
  // Le plafond mord au MILIEU : les deux extrémités ne se retirent jamais (une
  // courbe sans bord n'a plus de domaine défini), et JAMAIS le nœud tenu — le
  // doigt perdrait son sujet en plein geste.
  while (out.length > NOEUDS_MAX) {
    let i = Math.floor(out.length / 2)
    if (out[i]!.src === suivi && suivi >= 0) i = i > 1 ? i - 1 : i + 1
    out.splice(i, 1)
  }
  return {
    noeuds: out.map((n) => ({ x: n.x, y: n.y })),
    suivi: suivi < 0 ? -1 : out.findIndex((n) => n.src === suivi),
  }
}

function memesNoeuds(a: Noeud[], b: Noeud[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i]!.x !== b[i]!.x || a[i]!.y !== b[i]!.y) return false
  }
  return true
}

/**
 * ÉCRIT une courbe — le mutateur unique, par lequel passent le glissement de
 * nœud, le tap d'ajout, la suppression, « Réinitialiser » et le banc. Rend VRAI
 * si quelque chose a bougé (donc si une repeinte est due).
 */
export function ecrireCourbe(clef: string, bruts: Noeud[], suivi = -1): { change: boolean; suivi: number } {
  if (!COURBES.some((c) => c.clef === clef)) return { change: false, suivi: -1 }
  const n = normaliserNoeuds(bruts, suivi)
  if (memesNoeuds(n.noeuds, courbes[clef] ?? [])) return { change: false, suivi: n.suivi }
  courbes[clef] = n.noeuds
  luts[clef] = construireLut(n.noeuds)
  return { change: true, suivi: n.suivi }
}

/**
 * Pose une courbe entière (banc). MÊME chemin que le graphe : `ecrireCourbe`
 * normalise, reconstruit la LUT, et la génération de repeinte part d'ici comme
 * elle partirait d'un glissement de nœud. Un second chemin de banc mesurerait
 * une courbe que personne ne peut dessiner.
 */
export function ajustCourbe(clef: string, noeuds: Noeud[]): void {
  if (!actif) return
  // `.change` et non l'objet lui-même : un objet est TOUJOURS vrai, et le
  // typecheck ne dit rien d'une condition sur un objet. Sans ce champ, poser
  // deux fois la même courbe relançait une repeinte complète de la cible pour
  // rien — et le banc n'aurait eu aucun moyen de distinguer « ça a changé » de
  // « c'était déjà ça ».
  if (ecrireCourbe(clef, noeuds).change) generation()
  majEditeurs()
  majLecture()
}

// ═══════════════ T4 — l'éditeur de dégradé ═══════════════

/**
 * ÉCRIT le dégradé — le mutateur unique, par lequel passent la bande, les
 * préréglages, le sélecteur de couleur et le banc. Jumeau d'`ecrireCourbe`.
 *
 * `depuisPreset` : le nom du préréglage qui écrit, ou `''` quand c'est une
 * édition à la main. Le nom n'est PAS une seconde vérité (le dégradé fait foi) ;
 * il n'allume qu'une pastille, et il s'éteint dès qu'on touche un point —
 * sinon la barre continuerait d'annoncer « Neon » sur un dégradé que
 * l'utilisateur a modifié.
 */
function ecrireDegrade(bruts: PointDegrade[], suivi = -1, depuisPreset = ''): { change: boolean; suivi: number } {
  const n = normaliserDegrade(bruts, suivi)
  const memes =
    n.points.length === degrade.length &&
    n.points.every((p, i) => p.pos === degrade[i]!.pos && p.hex === degrade[i]!.hex)
  if (memes && depuisPreset === preset) return { change: false, suivi: n.suivi }
  degrade = n.points
  lutDegrade = construireLutDegrade(degrade)
  preset = depuisPreset
  return { change: !memes, suivi: n.suivi }
}

/** Pose un dégradé entier (banc) — MÊME chemin que les pastilles. */
export function ajustDegrade(points: PointDegrade[]): void {
  if (!actif) return
  if (ecrireDegrade(points).change) generation()
  // Le plafond REFUSE EN LE DISANT sur cette porte comme sur la bande : une
  // normalisation qui rabote en silence laisserait le banc (ou un futur
  // appelant) croire que ses douze points de plus ont été posés.
  if (points.length > degrade.length) {
    hote?.toast(`${DEGRADE_MAX} points au maximum — ${points.length - degrade.length} écarté(s)`)
  }
  majEditeurs()
  majLecture()
}

/** Choisit un PRÉRÉGLAGE par son nom (banc + boutons). Un nom inconnu est
 * refusé en le disant : silencieux, il serait indiscernable d'un préréglage
 * qui ne changerait rien (leçon n°64). */
export function ajustPreset(nom: string): void {
  if (!actif) return
  const p = PRESETS.find((q) => q.nom.toLowerCase() === nom.toLowerCase())
  if (p === undefined) {
    hote?.toast(`Préréglage « ${nom} » inconnu — ${PRESETS.map((q) => q.nom).join(', ')}`)
    return
  }
  if (ecrireDegrade(p.points.map((q) => ({ ...q })), -1, p.nom).change) generation()
  majEditeurs()
  majLecture()
}

/** Le dégradé courant et le préréglage allumé (banc + lecture). */
export function ajustDegradeEtat(): { preset: string; points: PointDegrade[] } {
  return { preset, points: degrade.map((p) => ({ ...p })) }
}

/** Les noms des huit préréglages, dans l'ordre du handbook. */
export function ajustPresets(): string[] {
  return PRESETS.map((p) => p.nom)
}

/** Les courbes courantes (banc + lecture) — copie, l'état ne s'écrit que par
 * `ecrireCourbe`. */
export function ajustCourbes(): Record<string, Noeud[]> {
  const out: Record<string, Noeud[]> = {}
  for (const c of COURBES) out[c.clef] = (courbes[c.clef] ?? []).map((n) => ({ ...n }))
  return out
}

/** Mène la passe à son terme (sortie du mode, banc). Rend ce qu'elle a coûté. */
export function ajustFinir(): { traits: number; ms: number } {
  const avant = passeTraits
  const t0 = performance.now()
  passe(Infinity)
  return { traits: passeTraits - avant, ms: +(performance.now() - t0).toFixed(3) }
}

/** État complet — la porte du banc. Les mêmes grandeurs que la barre affiche. */
export function ajustEtat(): {
  actif: boolean
  effet: AjustEffet
  /** `'V'` = la couleur des traits est réécrite ; `'R'` = une passe de rendu
   * s'applique au calque composé (T5). Le banc en a besoin pour savoir QUELLE
   * sonde qualifie le neutre : une empreinte de couleurs pour la voie V, un
   * pixel rendu pour la voie R (leçon n°85 — une sonde doit séparer les cas
   * qu'elle prétend distinguer, et l'empreinte des couleurs ne bouge JAMAIS
   * sous un flou). */
  voie: 'V' | 'R'
  /**
   * CE QUE LE POSÉ FAIT (T9) et CE QUE LE MASQUE PORTE — les deux observables
   * du geste de masque, lisibles côté PRODUIT.
   *
   * `masque` compte des traits ET des points : un banc qui ne verrait que le
   * nombre de traits ne saurait pas distinguer « le geste a peint » de « le
   * posé a déposé un point et les `pointermove` ne sont arrivés à personne ».
   * Il rend `traits: 0` hors voie R, où il n'y a pas de masque — jamais une
   * valeur du calque précédent (leçon n°83 : un indicateur ne ment pas).
   */
  sousMode: AjustSousMode
  masque: { traits: number; points: number; inverse: boolean }
  canal: string
  onglet: string
  reglage: Reglage
  compare: boolean
  neutre: boolean
  courbes: Record<string, Noeud[]> | null
  /** État de l'éditeur de DÉGRADÉ (T4) — `preset` : le préréglage allumé (`''`
   * quand le dégradé a été édité à la main) ; `points` : la rampe telle qu'elle
   * est ; `tenu` : l'index du point sous le doigt, ou −1. */
  degrade: { preset: string; points: PointDegrade[]; tenu: number } | null
  /** Journal du dernier posé sur le graphe (T3) — `saisi` : l'index saisi au
   * posé ; `bord` : était-ce une extrémité (abscisse épinglée) ; `tenu` : où en
   * est le suivi. Trois causes indiscernables à l'image, séparées ici. */
  graphe: { saisi: number; bord: boolean; tenu: number }
  cible: { layerId: number; nom: string; traits: number; verrouilles: number } | null
  restant: number
  passe: { dernierMs: number; pireMs: number; traits: number }
} {
  const mq = actif && cible !== null && voieR() !== null ? hote?.masqueLire(cible.layerId) ?? null : null
  return {
    actif,
    effet,
    voie: def().voie,
    sousMode,
    masque: {
      traits: mq?.traits.length ?? 0,
      points: mq === null ? 0 : mq.traits.reduce((n, t) => n + t.pts.length / 2, 0),
      inverse: mq?.inverse ?? false,
    },
    canal,
    onglet,
    reglage: { ...reglage },
    // `compare` garde son nom de la T1 (le banc le lit) : c'est le court-circuit
    // d'identité, dont le maintien d'« Aperçu » est l'un des deux usages.
    compare: identite,
    // Ce réglage change-t-il quelque chose ? Faux pour Inverser, toujours.
    neutre: def().neutre(reglage),
    // L'état de l'ÉDITEUR, quand l'effet en déclare un (T3) : les quatre
    // courbes telles qu'elles sont, pas une reconstruction.
    courbes: def().editeur === 'courbes' ? ajustCourbes() : null,
    /**
     * L'ÉTAT DU DÉGRADÉ (T4) — même motif que `courbes` et `graphe` juste
     * au-dessus : le préréglage allumé (`''` = édité à la main), les points tels
     * qu'ils sont, et l'index du point TENU.
     *
     * Il manquait, et mon rapport de tranche l'annonçait quand même : une porte
     * décrite et non câblée est un chemin que personne n'a exercé (leçon n°58),
     * et elle a coûté au banc son premier essai. `ajustDegradeEtat()` existait
     * bien — mais elle n'était appelée par personne, ce qui revient au même.
     */
    degrade: def().editeur === 'degrade' ? { ...ajustDegradeEtat(), tenu: pointTenu } : null,
    /**
     * LE JOURNAL DU DERNIER GESTE DE GRAPHE — l'observable qui manquait.
     *
     * Un banc qui voit « le mauvais nœud a bougé » ne peut pas dire POURQUOI :
     * mauvais nœud saisi au posé, index périmé en route, ou nœud d'extrémité
     * dont l'abscisse est épinglée ? Ces trois-là produisent la même image et
     * demandent trois correctifs différents. Les trois grandeurs sont donc
     * lisibles : ce que le posé a saisi, si c'était une extrémité, et où le
     * suivi en est. Sans elles, on rejoue à l'aveugle.
     */
    graphe: { saisi: grapheSaisi, bord: grapheBord, tenu: noeudTenu },
    cible:
      cible === null
        ? null
        : {
            layerId: cible.layerId,
            nom: cible.nom,
            // `nbTraits` et NON `ids.length` : la voie R ne récolte plus la
            // liste, donc la longueur y vaut zéro alors que le calque est
            // plein. Une porte de banc qui répondrait « 0 traits » sur un
            // calque de 100 000 serait un indicateur qui ment (leçon n°83).
            traits: cible.nbTraits,
            verrouilles: cible.verrouilles,
          },
    restant: restant(),
    passe: { dernierMs: +passeDernierMs.toFixed(3), pireMs: +passePireMs.toFixed(3), traits: passeTraits },
  }
}

/** Les ids de la cible (banc : empreinte des couleurs avant/après). */
export function ajustCibleIds(): Uint32Array | null {
  /**
   * ⚠️ `null` QUAND LA RÉCOLTE A ÉTÉ SAUTÉE — et pas un tableau vide.
   *
   * La voie R ne récolte pas d'ids (T8) : son `cible.ids` est vide parce qu'il
   * n'EXISTE pas, pas parce que le calque serait vide. Rendre ce tableau vide
   * désarmait l'instrument de neutralité de la vague : `ajustEmpreinte` branche
   * sur « ids non nul », bouclait zéro fois et rendait la graine FNV nue —
   * la MÊME valeur des deux côtés de n'importe quelle comparaison. Une sonde
   * qui ne peut plus échouer ne mesure plus rien (leçon n°75), et elle ne
   * pouvait plus échouer tant qu'un mode raster était ouvert.
   *
   * Le correctif est ICI et non au site de test : une porte qui rend « vide »
   * là où la vérité est « rien à récolter » ment sur ce qu'elle rend, et le
   * prochain appelant retomberait dans le même trou. `null` dit la vérité, et
   * `ajustEmpreinte` retombe alors sur son balayage du calque actif — la bonne
   * réponse pour un effet de rendu, qui ne change aucune couleur de document.
   */
  if (cible === null || voieR() !== null) return null
  return cible.ids
}

// ═══════════════ le geste : glisser sur le canvas ═══════════════

/**
 * LE PINCEAU DE MASQUE (T9) — le posé peint la zone où les effets portent.
 *
 * MÊME GRAMMAIRE DE GESTE que le disque et le glissé-réglage : porteur unique
 * rangé dans `geste`, écouteurs sur `window` (un relâché hors canvas ne colle
 * pas le pinceau à la pointe), filtre par `pointerId`, et `blur` sans filtre
 * (leçon n°71 — plus personne à filtrer). Toutes les sorties SOLDENT le trait à
 * l'état où il en est, y compris le second doigt : un demi-état (« ton
 * pincement a effacé ce que tu venais de peindre ») serait pire que l'arrêt
 * net, et c'est déjà l'arbitrage du glissé-réglage juste en dessous.
 *
 * CE QUI EST ÉCRIT, ET QUAND. À chaque segment accepté, le masque du calque est
 * ré-écrit en mode VIF : l'image change sous la pointe (la couverture se voit se
 * poser, ~0,5 ms de rasterisation, une seule par frame quoi qu'il arrive
 * puisque l'ardoise se refait sur différence de version) mais ni la vignette ni
 * le panneau ne se refont. Au relâché, une écriture STABLE les rattrape. AUCUN
 * pas d'annulation dans les deux cas : le masque est transitoire tant que le
 * mode vit, et l'hôte le solde à la fermeture — un geste, un pas.
 */
function peindreMasque(e: PointerEvent): boolean {
  if (hote === null || cible === null) return true
  // L'hôte est capturé une fois : il est posé à l'installation et ne redevient
  // jamais nul, et le relire dans chaque fermeture n'apporterait qu'un `!`.
  const h = hote
  const id = cible.layerId
  // Le BOUT GOMME du stylet (P0 n°4) EFFACE le masque, même en Peindre : jamais
  // il ne le peint. Latché au posé, comme le sous-mode.
  const retrait = sousMode === 'gomme' || estBoutGomme(e)
  const pid = e.pointerId
  /**
   * LE MASQUE D'ENTRÉE, PAR COPIE, FIGÉ POUR LE GESTE. Les morceaux du trait en
   * cours s'y ajoutent, et c'est ce tableau-là qui part à chaque segment : rien
   * n'est relu du document en cours de route, donc un rafraîchissement
   * quelconque ne peut pas doubler ce qu'on vient de poser.
   */
  const base = h.masqueLire(id)
  const traits = base.traits
  /**
   * Rayon en px ÉCRAN, de 40 % à 100 % selon la pression, lue par `pressionDe`
   * comme l'encre (A37) : la souris garde son repli 0,5, et un stylet qui rend 0
   * au lever garde la dernière pression RETENUE de ce geste, `tenue`, au lieu de
   * faire remonter le dernier morceau du masque de ~11 à ~18 px (rayon à 0,5 contre
   * rayon à une pression quasi nulle). `tenue` vit dans la fermeture du geste :
   * chaque posé la repart du repli, et rien d'autre ne la lit ni ne la nettoie.
   */
  let tenue = 0.5
  const rayonEcran = (ev: PointerEvent): number => {
    tenue = pressionDe(ev, tenue)
    const p = Math.min(1, Math.max(0, tenue))
    return MASQUE_RAYON_PX * (MASQUE_PRESSION_MIN + (1 - MASQUE_PRESSION_MIN) * p)
  }
  const pasDe = (rp: number): number => Math.round(Math.log(rp) / MASQUE_PAS)
  const neuf = (wx: number, wy: number, rp: number): MasqueTrait => {
    // UNITÉS : `rp` est en px ÉCRAN, `mondeParPixel` est le facteur monde/px, le
    // produit est en unités MONDE — celles de `MasqueTrait.r`, que l'ardoise
    // reprojette en px écran par `r × zoom`.
    const t: MasqueTrait = { pts: [wx, wy], r: rp * h.mondeParPixel() }
    if (retrait) t.retrait = true
    traits.push(t)
    return t
  }
  let re = rayonEcran(e)
  let pas = pasDe(re)
  let [wx, wy] = h.mondeDe(e.clientX, e.clientY)
  let vif = neuf(wx, wy, re)
  let sx = e.clientX
  let sy = e.clientY
  h.masqueEcrire(id, traits, base.inverse, true)
  const bouger = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid) return
    // Sous 2 px écran, c'est du bruit de main : ni point ajouté, ni ardoise
    // refaite. Les deux membres sont en px ÉCRAN.
    if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < MASQUE_PAS_MIN_PX) return
    sx = ev.clientX
    sy = ev.clientY
    // `mondeParPixel` et `mondeDe` sont relus À CHAQUE POINT : une molette
    // pendant le geste change les deux, et un facteur figé au posé ferait un
    // trait dont la fin est à la mauvaise échelle ET au mauvais endroit.
    const [px, py] = h.mondeDe(sx, sy)
    re = rayonEcran(ev)
    const p2 = pasDe(re)
    if (p2 !== pas) {
      // LA PRESSION A CHANGÉ DE PAS : un `MasqueTrait` ne porte qu'un rayon,
      // donc le suivi de pression est un trait NEUF — qui repart du DERNIER
      // point posé, sans quoi la bande se romprait à chaque changement.
      pas = p2
      vif = neuf(wx, wy, re)
    }
    wx = px
    wy = py
    vif.pts.push(wx, wy)
    h.masqueEcrire(id, traits, base.inverse, true)
  }
  const fin = (): void => {
    window.removeEventListener('pointermove', bouger)
    window.removeEventListener('pointerup', relacher)
    window.removeEventListener('pointercancel', relacher)
    window.removeEventListener('pointerdown', autreDoigt)
    window.removeEventListener('blur', fin)
    geste = null
    /**
     * LE MODE A PU SE REFERMER SOUS LE DOIGT (Échap d'une autre main,
     * « Appliquer » tapé de l'autre). `fermerAjust` a alors DÉJÀ soldé le
     * masque — l'hôte a rendu celui d'ouverture, ou poussé le pas de
     * l'engagement — et il appelle ce `fin` juste après, pour démonter les
     * écouteurs. Réécrire ici ressusciterait la peinture qu'on vient d'annuler.
     * Même garde, mot pour mot, que le maintien d'« Aperçu ».
     */
    if (!actif) return
    h.masqueEcrire(id, traits, base.inverse, false)
    majMasque()
  }
  const relacher = (ev: PointerEvent): void => {
    if (ev.pointerId === pid) fin()
  }
  const autreDoigt = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid) fin()
  }
  geste = { pid, fin }
  window.addEventListener('pointermove', bouger)
  window.addEventListener('pointerup', relacher)
  window.addEventListener('pointercancel', relacher)
  window.addEventListener('pointerdown', autreDoigt)
  window.addEventListener('blur', fin)
  return true
}

/**
 * LE POSÉ RÈGLE, IL NE DESSINE PAS — et le mode le DIT (la barre est à l'écran
 * tout du long). Appelé en tête du `pointerdown` du canvas, comme `texteSaisir`
 * et `guidesSaisir` : sort sur une comparaison de booléen quand aucun ajustement
 * n'est ouvert, donc rien n'est ajouté au chemin pointeur→pixel du dessin.
 *
 * Le geste vit sur `window` (motif de `rowdrag.ts`/`region.ts`) : un relâché
 * hors du canvas — capture refusée, stylet sorti de proximité — ne peut pas
 * laisser le réglage collé à la pointe. Il est FILTRÉ par son porteur, et
 * `blur` l'éteint sans filtre (leçon n°71 : plus personne à filtrer).
 */
export function ajustSaisir(e: PointerEvent): boolean {
  if (!actif) return false
  if (geste !== null) return true // un second doigt ne vole pas le geste
  /**
   * LE PINCEAU DE MASQUE PASSE EN PREMIER (T9), avant le disque et avant le
   * canal : en Peindre ou en Gomme, le posé peint OÙ QU'IL TOMBE. Le disque
   * reste dessiné — il dit toujours où est le foyer — mais il n'est plus
   * saisissable, et un effet sans canal (aucun aujourd'hui sur la voie R) n'en
   * perdrait pas son pinceau pour autant.
   */
  if (sousMode !== 'regler' && voieR() !== null) return peindreMasque(e)
  // En Régler, le BOUT GOMME (P0 n°4) ne règle rien : avalé sans effet — le
  // comportement d'avant la tranche, et surtout pas un trait de gomme dessous.
  if (estBoutGomme(e)) return true
  const k = canalDef(canal)
  // Un effet SANS canal (Inverser) n'a rien à régler : le posé est quand même
  // AVALÉ — il ne doit surtout pas dessiner par-dessus l'aperçu — mais il
  // n'ouvre aucun geste. C'est ce `return true` qui tient la promesse « en mode
  // ajustement, le posé ne dessine pas » pour les effets sans curseur.
  if (k === null) return true
  const pid = e.pointerId
  const x0 = e.clientX
  const y0 = e.clientY
  /**
   * GESTE 2D (T6, Motion Blur) — le glissé donne la DIRECTION et la COURSE.
   *
   * Il part du réglage à zéro plutôt que de la valeur en place, et c'est
   * délibéré : un glissé directionnel DÉSIGNE un vecteur, il ne l'incrémente
   * pas. Reprendre l'ancien angle ferait que le même geste rendrait un résultat
   * différent selon ce qui était posé — un geste dont l'effet dépend d'un état
   * invisible est un geste qu'on ne peut pas viser.
   *
   * L'angle est en degrés ÉCRAN au moment du geste ; `layers.ts` y ajoute
   * l'angle du canevas pour rendre, et c'est ce qui l'ancre au dessin.
   */
  /**
   * LE DISQUE GAGNE DANS SON RAYON DE PRISE, et il est testé AVANT tout autre
   * geste : un posé à moins de `DISQUE_PRISE` du point focal le DÉPLACE, un
   * posé plus loin règle la valeur. Désigner un point n'est pas l'incrémenter —
   * le disque prend la position du doigt, il ne s'y ajoute pas, donc reprendre
   * le geste repart de là où le disque est.
   */
  const dsq = voieR()?.disque ?? null
  if (dsq !== null && hote !== null) {
    /**
     * ⚠️ LA PRISE SE MESURE SUR LE FOYER, PAS SUR LE MÉMO D'AFFICHAGE.
     *
     * Lire `disquePose` ici aurait fait dépendre la saisie d'un état de RENDU :
     * si les deux divergent — ce qui est exactement ce qui est arrivé à la
     * réouverture — le disque devient saisissable là où il n'est PAS dessiné,
     * ou insaisissable là où il l'est. Deux vérités pour une position, et
     * l'utilisateur au milieu. La projection est donc refaite ici, depuis le
     * seul propriétaire du foyer : le `Reglage`.
     */
    const [fx, fy] = hote.ecranDe(lire(reglage, dsq.x), lire(reglage, dsq.y))
    const dx0 = e.clientX - fx
    const dy0 = e.clientY - fy
    if (Math.hypot(dx0, dy0) <= DISQUE_PRISE) {
      const poser = (ev: PointerEvent): void => {
        if (ev.pointerId !== pid || hote === null) return
        const [wx, wy] = hote.mondeDe(ev.clientX, ev.clientY)
        let ch = reglerUn(dsq.x, wx)
        if (reglerUn(dsq.y, wy)) ch = true
        if (ch) generation()
      }
      const finD = (): void => {
        window.removeEventListener('pointermove', poser)
        window.removeEventListener('pointerup', relD)
        window.removeEventListener('pointercancel', relD)
        window.removeEventListener('pointerdown', autreD)
        window.removeEventListener('blur', finD)
        geste = null
      }
      const relD = (ev: PointerEvent): void => { if (ev.pointerId === pid) finD() }
      const autreD = (ev: PointerEvent): void => { if (ev.pointerId !== pid) finD() }
      geste = { pid, fin: finD }
      poser(e)
      window.addEventListener('pointermove', poser)
      window.addEventListener('pointerup', relD)
      window.addEventListener('pointercancel', relD)
      window.addEventListener('pointerdown', autreD)
      window.addEventListener('blur', finD)
      return true
    }
  }
  const d2 = voieR()?.geste2D ?? null
  if (d2 !== null) {
    const kL = canalDef(d2.longueur)
    const kA = canalDef(d2.angle)
    if (kL !== null && kA !== null) {
      // A34 : la course d'un canal écran se règle en px, convertis au zoom du
      // POSÉ ; hors du domaine du zoom, le posé est avalé sans rien écrire.
      const ecran2 = canalEcran(kL)
      const mpp2 = ecran2 ? echelleGeste(kL) : 1
      if (mpp2 === null) return horsEchelle()
      const bouger2 = (ev: PointerEvent): void => {
        if (ev.pointerId !== pid) return
        const dx = ev.clientX - x0
        const dy = ev.clientY - y0
        // La COURSE suit la longueur du glissé, à la même échelle que le glissé
        // horizontal des autres effets (la largeur de fenêtre balaie la plage).
        // Elle DÉSIGNE une longueur depuis zéro, elle n'en incrémente aucune :
        // l'arrondir au px ne recale donc rien de ce qui était posé avant.
        const long = (Math.hypot(dx, dy) / Math.max(1, innerWidth)) * (kL.max - kL.min)
        let change = reglerUn(d2.longueur, ecran2 ? Math.round(Math.min(kL.max, long)) * mpp2 : long)
        // L'ANGLE n'est écrit qu'au-delà d'un seuil : sous quelques pixels, la
        // direction d'un glissé est du bruit de main, et elle ferait tourner la
        // trainée follement au départ du geste.
        if (Math.hypot(dx, dy) >= 6) {
          if (reglerUn(d2.angle, (Math.atan2(dy, dx) * 180) / Math.PI)) change = true
        }
        if (change) generation()
      }
      const fin2 = (): void => {
        window.removeEventListener('pointermove', bouger2)
        window.removeEventListener('pointerup', relacher2)
        window.removeEventListener('pointercancel', relacher2)
        window.removeEventListener('pointerdown', autre2)
        window.removeEventListener('blur', fin2)
        geste = null
      }
      const relacher2 = (ev: PointerEvent): void => {
        if (ev.pointerId === pid) fin2()
      }
      const autre2 = (ev: PointerEvent): void => {
        if (ev.pointerId !== pid) fin2()
      }
      geste = { pid, fin: fin2 }
      window.addEventListener('pointermove', bouger2)
      window.addEventListener('pointerup', relacher2)
      window.addEventListener('pointercancel', relacher2)
      window.addEventListener('pointerdown', autre2)
      window.addEventListener('blur', fin2)
      return true
    }
  }
  const canalDuGeste = canal
  /**
   * A34 — UN CANAL ÉCRAN SE GLISSE EN PX ÉCRAN : sa valeur de départ (monde)
   * est ramenée en px au zoom du POSÉ, et chaque cran y retourne par le même
   * facteur. Un canal ordinaire garde `mpp = 1`, donc le départ tel quel.
   *
   * `haut` : un rayon posé à un autre zoom peut dépasser la course en px (18 u
   * posés à ×1 font 684 px à ×38). La borne haute du geste devient alors ce
   * départ, et la largeur de fenêtre balaie `[min, haut]` au lieu de la course :
   * le glissé le ramène vers la course sans SAUT au premier cran, sans onze
   * largeurs d'écran, et un glissé vers la droite ne le fait jamais fondre.
   */
  const ecran = canalEcran(k)
  const mpp = ecran ? echelleGeste(k) : 1
  if (mpp === null) return horsEchelle()
  const departMonde = lire(reglage, canalDuGeste)
  const depart = departMonde / mpp
  const haut = Math.max(k.max, depart)
  // COURSE : la largeur de la fenêtre balaie la PLAGE ENTIÈRE du canal. Les
  // deux membres sont en px ÉCRAN ; le quotient est sans dimension, et c'est lui
  // seul qui multiplie une amplitude exprimée dans l'unité du canal.
  const amplitude = ((ecran ? haut : k.max) - k.min) / Math.max(1, innerWidth)
  const bouger = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid) return
    const brut = (ev.clientX - x0) * amplitude
    /**
     * CANAL ÉCRAN : c'est le DÉPLACEMENT qui se quantifie au px, jamais la
     * valeur. Arrondir la valeur absolue recalait le départ sur la grille des
     * px du zoom courant au premier `pointermove`, même immobile : 18 u
     * rouverts à ×0,01 (0,18 px) tombaient à 0, à ×37,9 à 17,9947 u — et
     * « Appliquer » l'engageait. Cran nul (ou départ en butée) : la valeur
     * MONDE d'origine, au bit.
     */
    let change: boolean
    if (ecran) {
      const cran = Math.round(brut)
      const px = Math.max(k.min, Math.min(haut, depart + cran))
      change = reglerUn(canalDuGeste, cran === 0 || px === depart ? departMonde : px * mpp)
    } else {
      change = reglerUn(canalDuGeste, depart + brut)
    }
    if (change) generation()
  }
  const fin = (): void => {
    window.removeEventListener('pointermove', bouger)
    window.removeEventListener('pointerup', relacher)
    window.removeEventListener('pointercancel', relacher)
    window.removeEventListener('pointerdown', autreDoigt)
    window.removeEventListener('blur', fin)
    geste = null
  }
  const relacher = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid) return
    fin()
  }
  /**
   * UN SECOND DOIGT TERMINE LE RÉGLAGE, à la valeur où il en est — comme si on
   * avait levé le doigt.
   *
   * Sans ça, pincer pour zoomer pendant un ajustement fait les DEUX à la fois :
   * `nav.capturesPointer` détourne le second contact bien avant que le
   * `pointerdown` du canvas n'arrive jusqu'ici, mais le PREMIER doigt, lui,
   * continue d'envoyer ses `pointermove` à `bouger` — la vue zoome et la teinte
   * tourne. L'écoute est donc sur `window` : elle voit le contact que le
   * handler du canvas ne verra jamais.
   *
   * On ne restaure PAS la valeur de départ : un demi-état (« ton pincement a
   * annulé ton réglage ») serait pire que l'arrêt net. Les boutons de la barre
   * ne la déclenchent pas, ils arrêtent la propagation de leur posé.
   */
  const autreDoigt = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid) fin()
  }
  geste = { pid, fin }
  window.addEventListener('pointermove', bouger)
  window.addEventListener('pointerup', relacher)
  window.addEventListener('pointercancel', relacher)
  window.addEventListener('pointerdown', autreDoigt)
  window.addEventListener('blur', fin)
  return true
}

// ═══════════════ la coquille DOM ═══════════════

function majBouton(): void {
  document.getElementById('btn-ajust')?.classList.toggle('actif', actif)
}

function majLecture(): void {
  if (lectureEl === null || jaugeEl === null || railEl === null || reinitEl === null) return
  // Éteint à CHAQUE lecture, avant les sorties anticipées des éditeurs : seule
  // une lecture qui affiche un canal écran le rallume (plus bas).
  lectureEcran = false
  const visibles = canauxVisibles()
  // RAIL ET « RÉINITIALISER » suivent la présence de canaux, ils ne sont pas
  // cachés par un test d'effet : un rail sans canal à montrer et un bouton qui
  // ne remet rien à zéro seraient deux contrôles muets (règle UX de Reda).
  const aDesCanaux = visibles.length > 0
  railEl.style.display = aDesCanaux ? '' : 'none'
  // « Réinitialiser » suit ce qu'il y a À REMETTRE À ZÉRO — des curseurs OU un
  // éditeur. Le lier au seul rail l'aurait fait disparaître sur Curves, qui en a
  // pourtant le plus besoin (redresser quatre courbes à la main, sinon).
  reinitEl.style.display = aDesCanaux || def().editeur !== undefined ? '' : 'none'
  if (!aDesCanaux) {
    if (def().editeur === 'courbes') {
      // La lecture d'un ÉDITEUR n'est pas une valeur, c'est un état : quelle
      // courbe on tient, combien de nœuds elle a, et — le point important — que
      // l'histogramme montre l'AVANT. Sans cette phrase, un histogramme qui ne
      // bouge pas pendant qu'on règle passe pour un graphe figé (leçon n°64 :
      // un comportement voulu, indiscernable d'une panne, est un défaut).
      const n = (courbes[onglet] ?? []).length
      const nom = COURBES.find((c) => c.clef === onglet)?.nom ?? onglet
      // COMPTE À LARGEUR FIXE : la lecture est en fonte à chasse fixe, donc un
      // compte cadré sur deux caractères garde la même largeur de 2 à 11 nœuds.
      // Sans ça, passer de 9 à 10 gagne un caractère et peut ÉLARGIR la barre en
      // plein glissement — le rect relu à chaque événement encaisse le coup,
      // mais autant ne pas le provoquer à chaque nœud posé.
      const compte = String(n).padStart(2, ' ')
      lectureEl.textContent = identite
        ? `${nom} — aperçu : AVANT (relâche pour revoir le résultat)`
        : `${nom} — ${compte} nœud${n > 1 ? 's' : ''} sur ${NOEUDS_MAX}` +
          (courbesNeutres() ? '   (courbes droites : rien ne change)' : '') +
          '   · l’histogramme montre l’AVANT'
      return
    }
    if (def().editeur === 'degrade') {
      const n = degrade.length
      lectureEl.textContent = identite
        ? 'Carte de dégradé — aperçu : AVANT (relâche pour revoir le résultat)'
        : `${preset === '' ? 'Dégradé perso' : preset} — ${String(n).padStart(2, ' ')} point${n > 1 ? 's' : ''} sur ${DEGRADE_MAX}` +
          '   · tape la bande pour ajouter, une pastille pour sa couleur, relâche dehors pour retirer'
      return
    }
    // Inverser : il n'y a rien à lire, il y a quelque chose à DÉCIDER.
    lectureEl.textContent = identite
      ? 'Inversé — aperçu : AVANT (relâche pour revoir le résultat)'
      : 'Inversé — Appliquer pour écrire ces couleurs, Annuler pour les rendre'
    return
  }
  const parts: string[] = []
  // A34 : un canal écran se LIT en px à l'écran AU ZOOM COURANT — sa valeur
  // (monde) suit le dessin, donc ce qu'elle vaut à l'écran change quand on
  // zoome. L'unité monde reste dite entre parenthèses : c'est elle que le
  // document garde, et la pastille du panneau la répète. Le nombre de px est
  // cadré sur quatre caractères (la lecture est en chasse fixe) : suivre un zoom
  // barre ouverte ne fait pas respirer la barre à chaque dizaine franchie.
  // Hors d'échelle (au-delà de l'étage 32), le px n'a plus de taille monde
  // représentable : la lecture le DIT au lieu d'afficher « NaN px ».
  const mpp = hote?.mondeParPixel() ?? 1
  for (const k of visibles) {
    const v = lire(reglage, k.clef)
    let txt: string
    if (!canalEcran(k)) {
      txt = `${k.nom} ${v > 0 ? '+' : ''}${v}${k.unite}`
    } else {
      lectureEcran = true
      lectureMpp = mpp
      const px = v / mpp
      txt = mpp > 0 && Number.isFinite(px)
        ? `${k.nom} ${`${v > 0 ? '+' : ''}${Math.round(px)}`.padStart(4, '\u2007')}${k.unite} à l’écran (${fxLongueur(v)} u)`
        : `${k.nom} hors d’échelle à cette profondeur (${fxLongueur(v)} u gardés) — dézoome pour le régler`
    }
    parts.push(k.clef === canal ? `▸ ${txt}` : txt)
  }
  /**
   * LA PHYSIQUE DE L'EFFET SE LIT DANS LA BARRE, tout du long — c'est le
   * traitement du risque n°1 du plan de vague (deux physiques dans le même
   * menu). Personne ne lit un plan de vague : on lit un menu, puis une barre.
   *
   * Et la phrase dit les DEUX limites du raster, celles que le dossier de gate
   * demande à Reda de chercher exprès : le champ lointain ne porte pas l'effet
   * (mur n°2), et le calcul a une résolution qu'un zoom assez fort atteint
   * (mur n°3). Les taire ferait passer deux comportements voulus pour des
   * pannes (leçon n°64).
   */
  const suffixe =
    def().voie === 'R'
      ? '   · rendu à l’échelle de la vue — la vue dense (tuiles) ne le porte pas, et un zoom fort finit par montrer son grain'
      : ''
  // Le DOM n'est réécrit que sur DIFFÉRENCE (motif de `majDisque`) : suivre un
  // zoom barre ouverte relit la lecture à chaque frame qui bouge, et une frame
  // qui ne change aucun chiffre ne doit rien écrire. La comparaison se fait
  // contre le DOM lui-même, pas contre un mémo : les éditeurs écrivent aussi ce
  // nœud (plus haut), et un mémo qu'ils ne tiendraient pas figerait un texte faux.
  const texte = identite ? `${parts.join('   ')}   — aperçu : AVANT` : parts.join('   ') + suffixe
  if (lectureEl.textContent !== texte) lectureEl.textContent = texte
  const k = canalDef(canal)
  if (k !== null) {
    // La jauge d'un canal écran se place en px, comme son glissé ; un rayon
    // posé à un autre zoom peut dépasser la course, et la jauge reste alors en
    // butée plutôt que de sortir du rail (et à zéro si la valeur est illisible).
    const v = canalEcran(k) ? lire(reglage, canal) / mpp : lire(reglage, canal)
    const p = ((v - k.min) / (k.max - k.min)) * 100
    const left = `${Number.isFinite(p) ? Math.min(100, p) : p > 0 ? 100 : 0}%`
    if (jaugeEl.style.left !== left) jaugeEl.style.left = left
  }
}

/**
 * LE GRAPHE — DOM et Canvas 2D, jamais Pixi, jamais le chemin pointeur→pixel.
 *
 * Même raisonnement que le rectangle de `region.ts` : un graphe d'édition ne
 * fait pas partie du dessin, il ne doit pas pouvoir entrer dans un
 * `renderer.extract`, et il n'a rien à faire dans la boucle du trait. Il vit
 * dans la barre du mode, sous les onglets — pas dans un panneau flottant : la
 * barre est déjà l'endroit que l'œil regarde, et un second cadre à déplacer
 * aurait été un état de plus à ranger.
 *
 * Il se redessine sur GESTE (ouverture, nœud bougé, onglet changé), jamais par
 * frame : au repos il ne coûte rien.
 */
const GRAPHE_PRISE = 14

/** px du canvas → valeur 0-255. Les DEUX conversions vivent ici et nulle part
 * ailleurs : ce sont les seules lignes du module où un pixel d'écran rencontre
 * une valeur de canal (leçon n°50 — la classe d'erreur la plus fréquente du
 * projet est justement ce croisement-là). `y` est RETOURNÉ : en DOM l'origine
 * est en haut, sur une courbe tonale le clair est en haut. */
export function grapheVersValeur(px: number, py: number, w: number, h: number): Noeud {
  return { x: (px / Math.max(1, w)) * 255, y: (1 - py / Math.max(1, h)) * 255 }
}
export function valeurVersGraphe(n: Noeud, w: number, h: number): [number, number] {
  return [(n.x / 255) * w, (1 - n.y / 255) * h]
}

/** Histogramme de la cible, calculé une fois à l'ouverture (cf. `hote.histogramme`). */
let histo: { r: Float64Array; v: Float64Array; b: Float64Array; max: number } | null = null

/**
 * MONTRE L'ÉDITEUR DÉCLARÉ par l'effet, et lui seul. Une table clef → élément :
 * ajouter un éditeur, c'est ajouter une ligne ici et un `editeur:` dans la
 * déclaration — jamais un `if (effet === …)`. La classe `.montre` porte les deux
 * états côté feuille (le correctif de la T3, généralisé au second éditeur).
 */
function majEditeurs(): void {
  const quel = def().editeur ?? ''
  if (grapheEl !== null) grapheEl.classList.toggle('montre', quel === 'courbes')
  if (bandeEl !== null) bandeEl.classList.toggle('montre', quel === 'degrade')
  if (presetsEl !== null) presetsEl.classList.toggle('montre', quel === 'degrade')
  if (quel === 'courbes') majGraphe()
  if (quel === 'degrade') majBande()
}

/**
 * LA BANDE DE DÉGRADÉ — le second éditeur, en Canvas 2D comme le graphe et pour
 * les mêmes raisons (hors du dessin, hors du chemin pointeur→pixel, impossible à
 * faire entrer dans un `renderer.extract`).
 *
 * Elle montre la rampe telle que la LUT la rend — pas une seconde évaluation du
 * dégradé. Si les deux divergeaient un jour, la bande mentirait sur ce que le
 * moteur applique (leçon n°66), et c'est gratuit puisque la LUT est déjà là.
 */
function majBande(): void {
  if (bandeEl === null) return
  const ctx = bandeEl.getContext('2d')
  if (ctx === null) return
  const dpr = Math.min(3, Math.max(1, devicePixelRatio || 1))
  const w = bandeEl.clientWidth
  const h = bandeEl.clientHeight
  if (w <= 0 || h <= 0) return
  if (bandeEl.width !== Math.round(w * dpr) || bandeEl.height !== Math.round(h * dpr)) {
    bandeEl.width = Math.round(w * dpr)
    bandeEl.height = Math.round(h * dpr)
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const hRampe = h - 14
  for (let x = 0; x < 256; x++) {
    const c = lutDegrade[x]!
    ctx.fillStyle = '#' + c.toString(16).padStart(6, '0')
    ctx.fillRect((x / 255) * w, 0, Math.max(1, w / 256) + 0.5, hRampe)
  }
  // Les PASTILLES sous la rampe : leur couleur, un liseré, et la tenue mise en
  // évidence — un point tenu qu'on ne voit pas grossir est un geste dont on ne
  // sait pas s'il a pris (même règle que les nœuds du graphe).
  for (let i = 0; i < degrade.length; i++) {
    const p = degrade[i]!
    const px = (p.pos / 255) * w
    ctx.beginPath()
    ctx.arc(px, hRampe + 6, i === pointTenu ? 6.5 : 5, 0, Math.PI * 2)
    ctx.fillStyle = p.hex
    ctx.fill()
    ctx.strokeStyle = i === pointTenu ? ACCENT_TENU : jeton('cerne-vif')
    ctx.lineWidth = i === pointTenu ? 2 : 1
    ctx.stroke()
  }
}

/** Index du point de dégradé tenu, ou −1. */
let pointTenu = -1

/**
 * LE POINT confié au sélecteur de couleur ciblé, par son IDENTITÉ (position +
 * couleur) et non par son index — `null` quand aucun sélecteur n'est armé.
 *
 * L'index ne survit pas : pendant que le sélecteur est ouvert, choisir un
 * préréglage remplace le dégradé ENTIER, et un index capturé au tap désignerait
 * alors une autre pastille — ou aucune. Troisième occurrence de cette famille
 * dans la vague (les nœuds de la T3, un cadre périmé au banc) ; la bande avait
 * été corrigée par l'index rendu par l'écriture, ce rappel-ci ne l'avait pas
 * suivi.
 *
 * Il vaut AUSSI de sortie : tant qu'il n'est pas nul, un sélecteur ciblé porte
 * notre bandeau à l'écran, et c'est ce qui permet de le congédier quand le mode
 * se ferme.
 */
let selecteurCible: PointDegrade | null = null

/**
 * Le rappel du sélecteur ciblé. UNE fonction nommée, et pas une fermeture par
 * tap : c'est ce qui la rend démontable depuis la fermeture du mode.
 *
 * TROIS GARDES, et chacune ferme un chemin réel :
 *  - `!actif` — le mode a pu se fermer pendant que le sélecteur était ouvert
 *    (Échap ferme l'ajustement en PREMIER et rend la main, le popover de la
 *    palette, lui, reste ouvert). C'était le seul écrivain du module sans garde
 *    d'activité ;
 *  - l'effet a changé — un autre ajustement a pu être ouvert entre-temps ;
 *  - le point a DISPARU — un préréglage a remplacé le dégradé sous le sélecteur.
 *    On ne recolore alors rien plutôt que la mauvaise pastille, en silence.
 */
function rappelCouleur(c: string): void {
  if (!actif || def().editeur !== 'degrade' || selecteurCible === null) return
  const cible = selecteurCible
  const i = degrade.findIndex((q) => q.pos === cible.pos && q.hex === cible.hex)
  if (i === -1) return
  const liste = degrade.map((q, k) => (k === i ? { pos: q.pos, hex: c } : q))
  if (ecrireDegrade(liste).change) generation()
  // L'identité SUIT la couleur qu'on vient d'écrire : sans ça, le second aperçu
  // du même glissement ne retrouverait plus son point (il chercherait encore la
  // couleur d'avant).
  //
  // `hexValide` et non `c` brut : `degrade` ne stocke QUE la forme canonique
  // (la normalisation la passe par là), donc mémoriser la chaîne telle que la
  // palette l'émet ferait dépendre l'identité de la casse de l'appelant. Elle
  // émet du canonique aujourd'hui ; le jour où un autre appelant de `pickFor`
  // n'en émettra plus, le point cesserait de répondre au milieu d'un
  // glissement, en silence. Les deux côtés de la comparaison passent désormais
  // par la même porte.
  selecteurCible = { pos: cible.pos, hex: hexValide(c) }
  majBande()
  majLecture()
}

/**
 * Le geste de la bande. Même grammaire que le graphe des courbes, à un geste
 * près : un tap SUR une pastille sans la déplacer ouvre le sélecteur de couleur
 * CIBLÉ (le motif du fond de canvas, `pickFor`) au lieu de ne rien faire.
 */
function saisirBande(ev: PointerEvent): void {
  if (!actif || bandeEl === null || def().editeur !== 'degrade') return
  ev.stopPropagation()
  ev.preventDefault()
  if (geste !== null) return
  const cadre = (): DOMRect => bandeEl!.getBoundingClientRect()
  const r0 = cadre()
  const posDe = (clientX: number, r: DOMRect): number =>
    Math.max(0, Math.min(255, ((clientX - r.left) / Math.max(1, r.width)) * 255))
  let idx = -1
  let meilleur = GRAPHE_PRISE
  for (let i = 0; i < degrade.length; i++) {
    const px = (degrade[i]!.pos / 255) * r0.width
    const d = Math.abs(ev.clientX - r0.left - px)
    if (d <= meilleur) {
      meilleur = d
      idx = i
    }
  }
  if (idx === -1) {
    if (degrade.length >= DEGRADE_MAX) {
      hote?.toast(`${DEGRADE_MAX} points au maximum — retires-en un pour en poser un autre`)
      return
    }
    // Le point neuf prend la couleur que la rampe a DÉJÀ à cet endroit : poser
    // un point ne déforme pas le dégradé, il ouvre un point de contrôle.
    const pos = Math.round(posDe(ev.clientX, r0))
    const c = lutDegrade[pos]!
    const liste = [...degrade, { pos, hex: '#' + c.toString(16).padStart(6, '0') }]
    idx = ecrireDegrade(liste, liste.length - 1).suivi
    if (idx < 0) return
  }
  const pid = ev.pointerId
  pointTenu = idx
  const depart = degrade[idx]!.pos
  let bouge = false
  majBande()
  const bouger = (e2: PointerEvent): void => {
    if (e2.pointerId !== pid) return
    const r = cadre()
    const pos = posDe(e2.clientX, r)
    if (!bouge && Math.abs(pos - depart) < 2) return
    bouge = true
    const liste = degrade.map((p, i) => (i === pointTenu ? { pos, hex: p.hex } : p))
    const ecrit = ecrireDegrade(liste, pointTenu)
    if (ecrit.change) {
      if (ecrit.suivi >= 0) pointTenu = ecrit.suivi
      generation()
      majBande()
      majLecture()
    }
  }
  const fin = (): void => {
    window.removeEventListener('pointermove', bouger)
    window.removeEventListener('pointerup', relacher)
    window.removeEventListener('pointercancel', relacher)
    window.removeEventListener('pointerdown', autreDoigt)
    window.removeEventListener('blur', fin)
    geste = null
    pointTenu = -1
    majBande()
  }
  const autreDoigt = (e2: PointerEvent): void => {
    if (e2.pointerId !== pid) fin()
  }
  const relacher = (e2: PointerEvent): void => {
    if (e2.pointerId !== pid) return
    const r = cadre()
    const dedans =
      e2.clientX >= r.left - 4 && e2.clientX <= r.right + 4 &&
      e2.clientY >= r.top - 4 && e2.clientY <= r.bottom + 12
    const tenu = pointTenu
    if (!bouge && dedans) {
      // TAP SUR UNE PASTILLE = choisir sa couleur, par le sélecteur CIBLÉ (le
      // motif du fond de canvas). L'aperçu est gratuit pendant le glissement du
      // sélecteur, l'engagement au relâché — donc on repeint dans les deux cas,
      // mais seul le second est un état stable.
      const p = degrade[tenu]
      if (p !== undefined) {
        // Le point est mémorisé par son IDENTITÉ (position + couleur), pas par
        // son index : voir `cible` ci-dessous.
        selecteurCible = { pos: p.pos, hex: p.hex }
        hote?.choisirCouleur(`Couleur du point ${tenu + 1} du dégradé`, rappelCouleur, p.hex)
      }
    } else if (!dedans && degrade.length > 2) {
      // SUPPRESSION par « relâcher hors bande », comme les nœuds du graphe. Le
      // plancher est de DEUX points : un dégradé à un seul point est un aplat,
      // et on ne peut plus en sortir sans en reposer un.
      if (ecrireDegrade(degrade.filter((_, i) => i !== tenu)).change) generation()
    }
    fin()
    majLecture()
  }
  geste = { pid, fin }
  window.addEventListener('pointermove', bouger)
  window.addEventListener('pointerup', relacher)
  window.addEventListener('pointercancel', relacher)
  window.addEventListener('pointerdown', autreDoigt)
  window.addEventListener('blur', fin)
}

/**
 * ACCENT DE TENUE (T3) : le bleu système iOS des nœuds tenus. Il ne suit PAS
 * l'apparence — c'est une signalétique de geste (« ce nœud est sous ton doigt »),
 * pas une couleur de chrome, et il doit rester reconnaissable dans les deux
 * modes. C'est aussi le troisième bleu du projet, relevé en T2 : sa valeur est
 * une question de design pour la T9, pas de bascule.
 */
const ACCENT_TENU = '#0a84ff'

function majGraphe(): void {
  if (grapheEl === null) return
  /**
   * VISIBILITÉ PAR CLASSE, et c'est un correctif.
   *
   * La première écriture affectait une chaîne VIDE au display en ligne pour
   * montrer le graphe. Une chaîne vide n'est pas « visible » : elle EFFACE
   * l'override et retombe sur la feuille — or la feuille pose ici un display à
   * `none` comme état de base. Le graphe n'apparaissait donc JAMAIS, et seul un
   * banc de RENDU pouvait le dire (`offsetParent` nul) : c'est la famille de la
   * leçon n°83, un style en ligne et une feuille qui se neutralisent, un état
   * « appliqué » qui n'est pas un état « visible ».
   *
   * LA RÈGLE, pour les quatre autres bascules de ce module : effacer l'override
   * n'est correct que si l'état de BASE de la feuille est l'état VISIBLE.
   * Vérifié élément par élément — `.aj-rail` (aucun display déclaré, donc
   * `block`), `#ajust-reinit` (un `button`, donc `inline-block`), `.aj-canaux`
   * et `.aj-plages` (`flex`) : les quatre retombent sur du visible, ils sont
   * justes. Le graphe était le seul dont la base était cachée.
   *
   * Une CLASSE plutôt qu'une valeur en ligne parce que c'est l'idiome de la
   * maison (`.ouvert` des popovers, `.actif` des boutons) : les deux états
   * vivent dans la feuille, et le module ne dit que « lequel ».
   *
   * (Le motif fautif n'est PAS recopié tel quel dans ce commentaire, et c'est
   * délibéré : cité verbatim, il faisait sonner tous les `grep` d'audit sur une
   * ligne de prose et donnait à croire que le défaut était encore là.)
   */
  const montre = def().editeur === 'courbes'
  grapheEl.classList.toggle('montre', montre)
  if (!montre) return
  const ctx = grapheEl.getContext('2d')
  if (ctx === null) return
  // Le canvas est dimensionné en px CSS × dpr : sans ça le graphe est flou sur
  // un écran Retina, et les positions de nœud tomberaient à côté du curseur.
  const dpr = Math.min(3, Math.max(1, devicePixelRatio || 1))
  const w = grapheEl.clientWidth
  const h = grapheEl.clientHeight
  // TAILLE NULLE = on ne dessine PAS, et on ne redimensionne surtout pas le
  // canvas à zéro : la barre vient peut-être d'être montrée et le layout n'a pas
  // encore donné sa largeur. Un canvas ramené à 0×0 resterait vide jusqu'au
  // prochain redessin, et les nœuds tomberaient tous sur le bord gauche — la
  // variante DOM de la leçon n°9 (ce qui se remplit après le layout se
  // positionne après le layout). L'appel suivant (resize, geste, onglet)
  // rattrape.
  if (w <= 0 || h <= 0) return
  if (grapheEl.width !== Math.round(w * dpr) || grapheEl.height !== Math.round(h * dpr)) {
    grapheEl.width = Math.round(w * dpr)
    grapheEl.height = Math.round(h * dpr)
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  // 1. L'HISTOGRAMME EN FOND. Il décrit l'AVANT et ne bouge pas pendant qu'on
  //    règle : c'est la distribution de la cible telle qu'elle était à
  //    l'ouverture. La barre le dit en toutes lettres.
  if (histo !== null && histo.max > 0) {
    const canaux: Array<[Float64Array, string]> = [
      [histo.r, 'rgba(255,80,80,0.45)'],
      [histo.v, 'rgba(80,255,120,0.45)'],
      [histo.b, 'rgba(90,140,255,0.45)'],
    ]
    for (const [data, couleur] of canaux) {
      ctx.fillStyle = couleur
      for (let i = 0; i < 256; i++) {
        const v = data[i]! / histo.max
        if (v <= 0) continue
        ctx.fillRect((i / 255) * w, h - v * h, Math.max(1, w / 256), v * h)
      }
    }
  }
  // 2. La diagonale d'identité, repère de « je n'ai rien changé ».
  ctx.strokeStyle = jeton('voile-18')
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(0, h)
  ctx.lineTo(w, 0)
  ctx.stroke()
  // 3. La courbe de l'onglet courant, tracée DEPUIS SA LUT — pas depuis une
  //    seconde évaluation de la spline. C'est exactement ce que le moteur
  //    appliquera : si les deux divergeaient un jour, le graphe mentirait
  //    (leçon n°66, et c'est gratuit ici puisque la LUT est déjà là).
  const lut = luts[onglet] ?? construireLut(courbeIdentite())
  ctx.strokeStyle = jeton('trait-graphe')
  ctx.lineWidth = 1.5
  ctx.beginPath()
  for (let x = 0; x < 256; x++) {
    const px = (x / 255) * w
    const py = (1 - lut[x]! / 255) * h
    if (x === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.stroke()
  // 4. Les nœuds.
  const n = courbes[onglet] ?? []
  for (let i = 0; i < n.length; i++) {
    const [px, py] = valeurVersGraphe(n[i]!, w, h)
    ctx.beginPath()
    ctx.arc(px, py, i === noeudTenu ? 6 : 4.5, 0, Math.PI * 2)
    ctx.fillStyle = i === noeudTenu ? ACCENT_TENU : jeton('trait-graphe')
    ctx.fill()
    ctx.strokeStyle = jeton('cerne-noeud')
    ctx.lineWidth = 1
    ctx.stroke()
  }
}

/** Index du nœud tenu, ou −1. Sert au rendu (le nœud saisi grossit) autant
 * qu'au geste : un nœud tenu qu'on ne voit pas grossir est un geste dont on ne
 * sait pas s'il a pris. */
let noeudTenu = -1
/** Journal du dernier posé sur le graphe (banc) : quel index a été saisi, et
 * était-ce une extrémité. Écrits au posé, lus par `ajustEtat` — ce sont les
 * deux grandeurs qui séparent trois causes indiscernables à l'image. */
let grapheSaisi = -1
let grapheBord = false

/**
 * Le geste du graphe. Vit sur `window` avec son porteur, comme les deux autres
 * gestes du module — et pour la même raison : un relâché hors du canvas ne doit
 * pas laisser un nœud collé à la pointe.
 */
function saisirGraphe(ev: PointerEvent): void {
  if (!actif || grapheEl === null || def().editeur !== 'courbes') return
  ev.stopPropagation()
  ev.preventDefault()
  if (geste !== null) return
  /**
   * LE CADRE SE RELIT À CHAQUE ÉVÉNEMENT, il n'est pas figé au posé.
   *
   * Figé, c'était un mémo qui survit à son sujet (leçon n°51) : il faussait
   * l'échelle, décalait le nœud, et surtout faussait le test « relâché hors du
   * graphe » — donc supprimait un nœud qu'on gardait, ou gardait celui qu'on
   * jetait.
   *
   * DEUX causes de géométrie mouvante, pas une. Le redimensionnement de fenêtre
   * est la plus évidente ; l'autre est le CONTENU DE LA BARRE lui-même, dont la
   * largeur suit son texte le plus long — la lecture « N nœuds sur 11 » gagne un
   * caractère en passant de 9 à 10, ce qui peut élargir la barre EN PLEIN
   * GLISSEMENT. Une géométrie ne se mémorise pas parce qu'on ne voit pas ce qui
   * pourrait la changer.
   *
   * Une lecture de `getBoundingClientRect` par `pointermove` coûte un calcul de
   * layout sur un petit élément fixe ; c'est un geste d'ÉDITEUR, pas le chemin
   * du trait.
   */
  const cadre = (): DOMRect => grapheEl!.getBoundingClientRect()
  const r0 = cadre()
  const cible0 = grapheVersValeur(ev.clientX - r0.left, ev.clientY - r0.top, r0.width, r0.height)
  const liste = [...(courbes[onglet] ?? courbeIdentite())]
  // Nœud sous la pointe ? La prise se mesure en px ÉCRAN (c'est une cible pour
  // un doigt), pas en valeurs de canal — d'où la conversion des deux côtés.
  let idx = -1
  let meilleur = GRAPHE_PRISE
  for (let i = 0; i < liste.length; i++) {
    const [px, py] = valeurVersGraphe(liste[i]!, r0.width, r0.height)
    const d = Math.hypot(ev.clientX - r0.left - px, ev.clientY - r0.top - py)
    if (d <= meilleur) {
      meilleur = d
      idx = i
    }
  }
  if (idx === -1) {
    if (liste.length >= NOEUDS_MAX) {
      hote?.toast(`${NOEUDS_MAX} nœuds au maximum — retires-en un pour en poser un autre`)
      return
    }
    // Poser un nœud SUR la courbe (pas à la hauteur du tap) : le tap ajoute un
    // point de contrôle, il ne déforme pas encore. C'est ce que fait Procreate,
    // et ça évite qu'un tap approximatif tire la courbe d'un coup.
    const lut = luts[onglet] ?? construireLut(courbeIdentite())
    const x = Math.max(0, Math.min(255, Math.round(cible0.x)))
    liste.push({ x, y: lut[x]! })
    // L'index du nœud posé vient de l'ÉCRITURE, jamais d'une redécouverte par
    // valeur : c'est elle qui sait où il a atterri après tri et dédoublonnage.
    idx = ecrireCourbe(onglet, liste, liste.length - 1).suivi
    if (idx < 0) return
  }
  const pid = ev.pointerId
  noeudTenu = idx
  const bord = idx === 0 || idx === (courbes[onglet] ?? []).length - 1
  grapheSaisi = idx
  grapheBord = bord
  majGraphe()
  const bouger = (e2: PointerEvent): void => {
    if (e2.pointerId !== pid) return
    const n = [...(courbes[onglet] ?? [])]
    if (noeudTenu < 0 || noeudTenu >= n.length) return
    const r = cadre()
    const v = grapheVersValeur(e2.clientX - r.left, e2.clientY - r.top, r.width, r.height)
    // Un nœud d'EXTRÉMITÉ garde son abscisse : sans les deux bords, la courbe
    // n'a plus de domaine. Sa hauteur, elle, se règle (c'est le noir et le blanc
    // de sortie).
    n[noeudTenu] = { x: bord ? n[noeudTenu]!.x : v.x, y: v.y }
    /**
     * L'INDEX VIENT DE L'ÉCRITURE. Il était auparavant redécouvert par
     * `findIndex(p => p.x === Math.round(v.x))` — sur une abscisse NON bornée
     * (hors du graphe, `grapheVersValeur` rend du négatif) comparée à des
     * abscisses bornées par la normalisation. Le `findIndex` rendait −1, l'index
     * restait celui d'avant sur un tableau qui avait pu RÉTRÉCIR (fusion avec
     * une extrémité), et le doigt se retrouvait à traîner le nœud d'à côté.
     * Trace de la relecture adverse : nœud (100,100) tenu, tiré à x = −30 → le
     * doigt tenait (200,200).
     */
    const ecrit = ecrireCourbe(onglet, n, noeudTenu)
    if (ecrit.change) {
      if (ecrit.suivi >= 0) noeudTenu = ecrit.suivi
      generation()
      majGraphe()
      majLecture()
    }
  }
  const fin = (): void => {
    window.removeEventListener('pointermove', bouger)
    window.removeEventListener('pointerup', relacher)
    window.removeEventListener('pointercancel', relacher)
    window.removeEventListener('pointerdown', autreDoigt)
    window.removeEventListener('blur', fin)
    geste = null
    noeudTenu = -1
    majGraphe()
  }
  /**
   * UN SECOND DOIGT TERMINE LE GESTE, à la valeur où il en est — troisième
   * geste du module à recevoir cette sortie, après le glissement de canal (T1)
   * et le maintien d'« Aperçu » (T2). Sans elle, poser deux doigts sur le canvas
   * de DESSIN pendant qu'on tient un nœud fait panner la vue ET bouger la
   * courbe : `nav.capturesPointer` détourne le second contact bien avant le
   * handler du canvas, mais le premier doigt continue d'écrire ici.
   */
  const autreDoigt = (e2: PointerEvent): void => {
    if (e2.pointerId !== pid) fin()
  }
  const relacher = (e2: PointerEvent): void => {
    if (e2.pointerId !== pid) return
    const rect = cadre()
    // SUPPRESSION : relâcher HORS du graphe retire le nœud (jamais une
    // extrémité). Le handbook dit « tap → Delete » ; ce menu-là suppose un
    // second niveau d'interface pour un geste qui doit être immédiat, et
    // « traîner dehors pour jeter » est le geste que la main connaît déjà du
    // panneau de calques. Divergence assumée, écrite au dossier.
    const dedans =
      e2.clientX >= rect.left - 4 && e2.clientX <= rect.right + 4 &&
      e2.clientY >= rect.top - 4 && e2.clientY <= rect.bottom + 4
    if (!dedans && !bord) {
      const n = (courbes[onglet] ?? []).filter((_, i) => i !== noeudTenu)
      if (ecrireCourbe(onglet, n).change) generation()
    }
    fin()
    majLecture()
  }
  geste = { pid, fin }
  window.addEventListener('pointermove', bouger)
  window.addEventListener('pointerup', relacher)
  window.addEventListener('pointercancel', relacher)
  window.addEventListener('pointerdown', autreDoigt)
  window.addEventListener('blur', fin)
}

/**
 * (Re)construit les deux rangées d'onglets DEPUIS la déclaration de l'effet —
 * les canaux visibles, et les plages tonales s'il y en a. Le DOM est refait à
 * l'ouverture et au changement d'onglet, deux gestes d'interface : jamais par
 * frame, jamais pendant un glissement.
 *
 * Construit plutôt qu'écrit en dur dans le HTML parce que le nombre d'onglets
 * dépend de l'effet (3 pour HSB, 3 sur 9 pour Color Balance, 0 pour Inverser).
 * Trois jeux de boutons figés dans la page auraient été trois listes à tenir
 * d'accord avec `AJUST_DEFS` (leçon n°79).
 */
function batirOnglets(): void {
  if (canauxEl === null || ongletsEl === null) return
  const d = def()
  ongletsEl.textContent = ''
  ongletsEl.style.display = d.onglets.length > 0 ? '' : 'none'
  for (const p of d.onglets) {
    const b = document.createElement('button')
    b.className = p.clef === onglet ? 'sobre actif' : 'sobre'
    b.textContent = p.nom
    b.title = p.titre
    b.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      ajustPlage(p.clef)
    })
    ongletsEl.appendChild(b)
  }
  const visibles = canauxVisibles()
  canauxEl.textContent = ''
  canauxEl.style.display = visibles.length > 0 ? '' : 'none'
  for (const k of visibles) {
    const b = document.createElement('button')
    b.className = k.clef === canal ? 'sobre actif' : 'sobre'
    b.textContent = k.nom
    b.title = k.titre
    b.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      // Même règle qu'au changement d'onglet : le doigt posé rend la main à sa
      // valeur courante avant que l'onglet ne bascule. `canalDuGeste` est bien
      // figé côté glissement, mais un geste qui continue d'écrire un canal que
      // la barre ne montre plus est un état sans témoin.
      geste?.fin()
      canal = k.clef
      for (const autre of canauxEl!.children) autre.classList.remove('actif')
      b.classList.add('actif')
      majLecture()
    })
    canauxEl.appendChild(b)
  }
}

/**
 * Les boutons de la barre. `pointerdown` + `stopPropagation` comme tous les
 * contrôles de la coquille : un tap d'interface ne doit jamais atteindre les
 * filets `window.pointer*` de `main.ts` (leçon n°70, le tap qui tronquait le
 * trait en cours).
 */
function bouton(id: string, run: () => void): void {
  document.getElementById(id)?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    run()
  })
}

export function installAjust(h: AjustHote): void {
  // Idem pour les deux éditeurs graphiques des ajustements (courbes, rampe de
  // dégradé) : redessinés à la bascule, et à elle seule.
  onApparence(() => {
    majGraphe()
    majBande()
  })
  barreEl = document.getElementById('ajust-barre')
  lectureEl = document.getElementById('ajust-lecture')
  jaugeEl = document.getElementById('ajust-jauge')
  porteeEl = document.getElementById('ajust-portee')
  nomEl = document.getElementById('ajust-nom')
  canauxEl = document.getElementById('ajust-canaux')
  ongletsEl = document.getElementById('ajust-plages')
  railEl = document.getElementById('ajust-rail')
  reinitEl = document.getElementById('ajust-reinit')
  grapheEl = document.getElementById('ajust-graphe') as HTMLCanvasElement | null
  bandeEl = document.getElementById('ajust-bande') as HTMLCanvasElement | null
  presetsEl = document.getElementById('ajust-presets')
  disqueEl = document.getElementById('ajust-disque')
  masqueEl = document.getElementById('ajust-masque')
  masqueInfoEl = document.getElementById('ajust-masque-info')
  aideEl = document.getElementById('ajust-aide')
  if (
    barreEl === null || lectureEl === null || jaugeEl === null || porteeEl === null ||
    nomEl === null || canauxEl === null || ongletsEl === null || railEl === null ||
    reinitEl === null || grapheEl === null
  ) {
    console.warn('[encre] Ajustements : coquille absente du DOM')
    return
  }
  // `hote` est posé APRÈS le garde, et c'est ce qui rend le module INERTE quand
  // sa coquille manque : `ouvrirAjust` sort sur `hote === null`. Posé avant, le
  // banc (ou un futur raccourci) aurait pu ouvrir un mode sans bandeau, sans
  // lecture et sans bouton de sortie — l'état sans indicateur ni sortie que la
  // règle UX interdit, et sans même Échap pour en sortir puisque la barre est
  // ce qui l'annonce.
  hote = h
  // La barre est un contrôle, pas une surface de dessin : aucun de ses posés ne
  // descend vers le canvas ni vers les filets de `main.ts`.
  barreEl.addEventListener('pointerdown', (ev) => ev.stopPropagation())
  // Le graphe est DANS la barre, donc déjà protégé du canvas par la ligne
  // ci-dessus ; ce second écouteur est celui qui ÉDITE (il arrête à son tour la
  // propagation pour que le posé sur un nœud ne soit pas lu comme un posé sur
  // la barre).
  grapheEl.addEventListener('pointerdown', saisirGraphe)
  bandeEl?.addEventListener('pointerdown', saisirBande)
  // Les huit préréglages, bâtis DEPUIS la table : un préréglage ajouté câble son
  // bouton tout seul (leçon n°79).
  if (presetsEl !== null) {
    for (const p of PRESETS) {
      const b = document.createElement('button')
      b.className = 'sobre'
      b.textContent = p.nom
      b.title = `Préréglage « ${p.nom} » — les noms viennent du handbook, les couleurs sont les nôtres`
      b.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation()
        ev.preventDefault()
        ajustPreset(p.nom)
      })
      presetsEl.appendChild(b)
    }
  }
  // Le graphe se redimensionne avec la fenêtre : sans ce redessin, son canvas
  // garderait la taille en px de la dernière ouverture et la courbe tomberait à
  // côté des nœuds (la conversion px ↔ valeur lit `clientWidth`).
  addEventListener('resize', () => {
    if (actif) majEditeurs()
  })
  document.getElementById('btn-ajust')?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    // Mode ouvert : le menu ne se rouvre pas par-dessus. La barre est le seul
    // pilote tant qu'un ajustement vit — et elle nomme ses sorties.
    if (actif) hote?.toast('Ajustement en cours — Appliquer, Annuler ou Échap')
    else togglePopover('ajust')
  })
  // Les entrées du menu : une par effet, dérivées de `AJUST_DEFS` et non
  // réénumérées ici — un effet ajouté à la table câble son bouton tout seul,
  // pourvu que le HTML porte l'id qui va avec (leçon n°79).
  for (const clef of Object.keys(AJUST_EFFETS) as AjustEffet[]) {
    bouton(`ajust-${clef}`, () => ouvrirAjust(clef))
  }
  /**
   * « Aperçu » se TIENT (comparaison avant/après de Procreate) : il rend les
   * couleurs de base tant que le doigt est dessus, et le réglage au relâché.
   *
   * Son `fin` est rangé dans `maintien`, exactement comme le glissement range le
   * sien dans `geste` : `fermerAjust` éteint les DEUX. Sans cette poignée, un
   * Échap pendant le maintien laissait trois écouteurs `window` vivants jusqu'au
   * relâché — et rouvrir un ajustement avant de relâcher faisait basculer
   * `identite` sous le mode NEUF, donc une repeinte complète de sa cible pour un
   * bouton qui n'existait plus. Un état de geste se démonte au point de sortie
   * de ce qui l'a fait naître (leçon n°49).
   */
  const apercuEl = document.getElementById('ajust-apercu')
  apercuEl?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    if (!actif || maintien !== null) return
    identite = true
    apercuEl.classList.add('actif')
    generation()
    // FILTRÉ PAR LE PORTEUR, comme le glissement : sans ce filtre, le relâché
    // d'un doigt étranger — l'autre main sur le canvas, un stylet approché —
    // rendrait le réglage alors que le bouton est toujours tenu. C'est la leçon
    // n°71 prise à l'envers, et l'asymétrie entre les deux gestes du même module
    // était le vrai signal.
    const pid = ev.pointerId
    const fin = (): void => {
      apercuEl.classList.remove('actif')
      window.removeEventListener('pointerup', relacher)
      window.removeEventListener('pointercancel', relacher)
      window.removeEventListener('blur', fin)
      maintien = null
      // La comparaison ne se lève QUE si le mode qui l'a demandée vit encore :
      // appelé depuis `fermerAjust`, `identite` porte la RESTAURATION, et la
      // baisser ici rendrait les couleurs d'aperçu au lieu des couleurs de base.
      if (!actif) return
      identite = false
      generation()
    }
    const relacher = (e2: PointerEvent): void => {
      if (e2.pointerId !== pid) return
      fin()
    }
    maintien = { fin }
    window.addEventListener('pointerup', relacher)
    window.addEventListener('pointercancel', relacher)
    // `blur` SANS filtre : plus aucun événement de pointeur n'arrivera, il n'y a
    // personne à filtrer (leçon n°71).
    window.addEventListener('blur', fin)
  })
  /**
   * LES QUATRE BOUTONS DU MASQUE (T9), câblés depuis une table pour la raison
   * de toujours (leçon n°79) : un sous-mode de plus se câble tout seul, et il
   * n'existe qu'UNE façon d'en changer — `ajustSousMode`, celle du banc.
   *
   * « Inverser » est à part parce qu'il n'est pas un sous-mode : c'est une
   * bascule qui écrit le calque, et son allumage se lit sur le document.
   */
  for (const m of ['regler', 'peindre', 'gomme'] as AjustSousMode[]) {
    const el = document.getElementById(`ajust-m-${m}`)
    if (el === null) continue
    masqueBtns.set(m, el)
    el.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      ajustSousMode(m)
    })
  }
  const invEl = document.getElementById('ajust-m-inverser')
  if (invEl !== null) {
    masqueBtns.set('inverser', invEl)
    invEl.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      ajustMasqueInverser()
    })
  }
  // La rangée part CACHÉE : elle n'existe que pendant un effet de rendu, et le
  // HTML ne peut pas le savoir.
  majMasque()
  bouton('ajust-reinit', reinitialiser)
  bouton('ajust-appliquer', () => fermerAjust(true))
  bouton('ajust-annuler', () => {
    if (fermerAjust(false)) hote?.toast('Ajustement annulé — les couleurs sont revenues')
  })
  majBouton()
}
