import { hsvToRgb, rgbToHsv } from './palette'
import { togglePopover } from './tools'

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
 * `plage` (Color Balance) range le canal dans une PLAGE TONALE : les canaux
 * d'une même plage s'affichent ensemble, le sélecteur choisit laquelle. Absent =
 * le canal est visible quelle que soit la plage, ce qui est le cas de HSB.
 */
export interface AjustCanalDef {
  clef: string
  nom: string
  min: number
  max: number
  unite: string
  titre: string
  plage?: string
}

/** Une PLAGE TONALE — un onglet de plus au-dessus des canaux. */
export interface AjustPlageDef {
  clef: string
  nom: string
  titre: string
}

/**
 * UN EFFET DE LA MOITIÉ « CORRECTIONS ».
 *
 * Tout ce que la coquille a besoin de savoir tient ici : son nom à l'écran, ses
 * canaux (zéro pour Inverser — la barre s'adapte, elle ne fait pas de cas
 * particulier), ses plages, sa porte de neutre et son algèbre. Ajouter T3/T4,
 * c'est ajouter une entrée à `AJUST_EFFETS` ; la barre, le glissement, la passe
 * budgétée, l'op d'historique et les portes de banc suivent sans une ligne.
 *
 * `neutre` est SÉPARÉ de `couleur` bien que `couleur` porte déjà sa propre
 * porte en tête : la coquille a besoin de la question « ce réglage change-t-il
 * quelque chose ? » sans avoir une couleur sous la main (pour l'engagement à
 * vide, pour la lecture). Deux expressions du même fait, donc — et c'est le
 * genre de doublon que la leçon n°66 punit. Elles sont écrites l'une SOUS
 * l'autre, dans le même objet, et l'auto-test les compare sur tout le domaine.
 */
interface AjustDef {
  nom: string
  canaux: AjustCanalDef[]
  plages: AjustPlageDef[]
  neutre(r: Reglage): boolean
  couleur(rgb: number, r: Reglage): number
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
const PLAGES: AjustPlageDef[] = [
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
 * POIDS d'une plage tonale pour une luminance donnée — la pièce où se joue la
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
    for (const p of PLAGES) {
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
    for (const p of PLAGES) {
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

/**
 * LES EFFETS. Ajouter T3/T4 se fait ICI et nulle part ailleurs : la barre, le
 * glissement, la passe, l'historique et les portes de banc s'y branchent seuls.
 */
const AJUST_DEFS = {
  hsb: {
    nom: 'Teinte, saturation, luminosité',
    canaux: [
      { clef: 'h', nom: 'Teinte', min: -180, max: 180, unite: '°', titre: 'Décalage de teinte, en degrés sur la roue (−180 à +180)' },
      { clef: 's', nom: 'Saturation', min: -100, max: 100, unite: ' %', titre: 'Vers le gris de même clarté (négatif) ou vers la couleur pure (positif)' },
      { clef: 'b', nom: 'Luminosité', min: -100, max: 100, unite: ' %', titre: 'Vers le noir (négatif) ou vers le blanc (positif)' },
    ],
    plages: [],
    neutre: hsbNeutre,
    couleur: ajusterRgb,
  },
  balance: {
    nom: 'Balance des couleurs',
    // NEUF canaux, trois visibles à la fois — c'est le modèle de Procreate et
    // de Photoshop : chaque plage tonale garde SES trois valeurs. Un jeu unique
    // de trois curseurs que le sélecteur réinterpréterait aurait perdu le
    // réglage de la plage qu'on quitte, en silence.
    canaux: PLAGES.flatMap((p) =>
      AXES.map((a) => ({
        clef: `${a.clef}_${p.clef}`,
        nom: a.nom,
        min: -100,
        max: 100,
        unite: ' %',
        titre: `${a.nom} — ${p.titre.toLowerCase()}`,
        plage: p.clef,
      })),
    ),
    plages: PLAGES,
    neutre: balanceNeutre,
    couleur: equilibrerRgb,
  },
  invert: {
    nom: 'Inverser',
    canaux: [],
    plages: [],
    // Pas de neutre : ouvrir Inverser, c'est déjà demander l'inversion.
    neutre: () => false,
    couleur: (rgb: number) => inverserRgb(rgb),
  },
} as const satisfies Record<string, AjustDef>

export type AjustEffet = keyof typeof AJUST_DEFS

/** Les noms d'effet, pour le menu et le banc. */
export const AJUST_EFFETS: Record<AjustEffet, string> = {
  hsb: AJUST_DEFS.hsb.nom,
  balance: AJUST_DEFS.balance.nom,
  invert: AJUST_DEFS.invert.nom,
}

function def(): AjustDef {
  return AJUST_DEFS[effet]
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
  morts: Record<string, number>
  /** Somme des poids des trois plages, écart max à 1 sur tout le domaine de
   * luminance (T2). C'est la propriété qui fait de la pondération tonale une
   * PARTITION : si elle dérive, régler les trois plages pareil creuserait un
   * trou tonal au lieu d'agir uniformément. */
  partition: number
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
    // LE NEUTRE DES DEUX EFFETS RÉGLABLES, sur le même domaine : un effet de
    // plus, une ligne de plus, jamais un second auto-test (leçon n°79).
    const rendus = [rendu, equilibrerRgb(c, {})]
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
      for (const r of epreuves) {
        // `saboter = 2` déclare TOUT neutre : la sonde doit alors crier sur
        // chaque réglage actif. C'est le temps 1 de la leçon n°75 — sans lui,
        // « 0 désaccord » ne dirait pas si l'instrument regarde le bon endroit.
        const dit = saboter === 2 ? true : d.neutre(r)
        if (dit && d.couleur(c, r) !== c) desaccords++
      }
    }
  }
  // La partition de l'unité, sur 1 001 luminances : la propriété se DÉMONTRE
  // par morceaux (deux droites de chaque côté de 0,5) mais un balayage la garde
  // contre un futur poids ajouté sans son complément.
  let partition = 0
  for (let i = 0; i <= 1000; i++) {
    const l = i / 1000
    const somme = PLAGES.reduce((s, p) => s + poidsPlage(p.clef, l), 0)
    partition = Math.max(partition, Math.abs(somme - 1))
  }
  return {
    total: cas.length,
    neutre: { echecs, premiers },
    morts,
    partition: +partition.toExponential(2),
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
  /** Traits du calque écartés parce que VERROUILLÉS (`StrokeRec.locked`) : un
   * trait verrouillé ne se recolore pas, et le compte le DIT plutôt que de
   * laisser croire à un ajustement qui aurait raté (leçon n°69). */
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
   */
  cible(): AjustCible | null
  /**
   * Prédicat « ce trait est-il sous les yeux ? », dérivé de la caméra AU MOMENT
   * de l'appel. Une fermeture par TRANCHE et non un appel par trait : la vue se
   * lit une fois, pas cent mille fois.
   */
  filtreVisible(): (id: number) => boolean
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
/** Le canal que le GLISSEMENT règle, et la plage tonale visible (T2). `''`
 * quand l'effet n'a pas de canal (Inverser) : la barre s'adapte, elle ne fait
 * pas de cas particulier. */
let canal = ''
let plage = ''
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
let plagesEl: HTMLElement | null = null
let railEl: HTMLElement | null = null
let reinitEl: HTMLElement | null = null

export function ajustActif(): boolean {
  return actif
}

/** Réglage courant (banc + lecture). */
export function ajustReglage(): Reglage {
  return { ...reglage }
}

function couleurDe(base: number): number {
  if (identite) return base
  const memoise = memo.get(base)
  if (memoise !== undefined) return memoise
  const out = def().couleur(base, reglage)
  memo.set(base, out)
  return out
}

/** Nouvelle génération : le réglage a changé, tout est à repeindre. */
function generation(): void {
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
 * tampons. `Buffer.update` de Pixi n'écrit rien au GPU — il marque une plage
 * sale et émet un événement ; le téléversement réel a lieu à la liaison du
 * mesh, pendant le rendu de la frame. Le budget borne donc notre part, pas la
 * frame entière : c'est le banc, avec ses `?seed=100000`, qui doit mesurer la
 * frame (point 3 du dossier).
 */
function passe(budgetMs: number): void {
  const c = cible
  if (c === null || hote === null) return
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
  return actif && cible !== null && (curVisible < cible.ids.length || curReste < cible.ids.length)
}

/**
 * Appelé une fois par frame par le ticker de `main.ts`. Sort sur une comparaison
 * de booléen quand aucun ajustement n'est ouvert — c'est-à-dire pendant qu'on
 * dessine.
 */
export function ajustTick(budgetMs: number): void {
  if (!actif) return
  if (lectureSale) {
    majLecture()
    lectureSale = false
  }
  passe(budgetMs)
}

/** Traits restant à repeindre dans la génération courante (banc). */
function restant(): number {
  if (cible === null) return 0
  let n = 0
  for (let i = 0; i < peints.length; i++) if (peints[i] === 0) n++
  return n
}

// ═══════════════ entrée, sortie, réglage ═══════════════

/** Les canaux VISIBLES : ceux de la plage courante, plus ceux qui n'ont pas de
 * plage. Une seule dérivation, lue par la barre, par le rail et par la lecture —
 * trois filtres séparés auraient fini par ne plus montrer la même chose. */
function canauxVisibles(): AjustCanalDef[] {
  return def().canaux.filter((c) => c.plage === undefined || c.plage === plage)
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
  const c = hote.cible()
  // `null` = refus DÉJÀ annoncé par l'hôte (leçon n°69 : une portée muette est
  // indiscernable d'un outil cassé).
  if (c === null) return
  cible = c
  effet = quoi
  // Les clefs du réglage sont posées DEPUIS les canaux de l'effet, et les
  // anciennes retirées : un réglage qui garderait les clefs de l'effet
  // précédent ferait mentir `neutre` et l'auto-test (leçon n°79 — dériver de la
  // structure, jamais réénumérer).
  for (const k of Object.keys(reglage)) delete reglage[k]
  for (const cd of def().canaux) reglage[cd.clef] = 0
  plage = def().plages[0]?.clef ?? ''
  canal = canauxVisibles()[0]?.clef ?? ''
  identite = false
  peints = new Uint8Array(c.ids.length)
  // Les tampons de lot ne portent qu'un LOT, pas la cible entière : 16 Ko au
  // lieu de 800 Ko sur 100 000 traits, et c'est tout ce qu'un tour de boucle
  // peut y écrire.
  const taille = Math.min(c.ids.length, LOT)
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
      `Calque « ${c.nom} » — ${c.ids.length} trait${c.ids.length > 1 ? 's' : ''}` +
      (v > 0 ? ` (${v} verrouillé${v > 1 ? 's' : ''} ignoré${v > 1 ? 's' : ''})` : '')
  }
  majLecture()
  majBouton()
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
  if (engager) {
    const apres = new Uint32Array(c.ids.length)
    const d = def()
    for (let i = 0; i < c.ids.length; i++) apres[i] = d.couleur(c.base[i]!, reglage)
    hote?.engager(c, apres)
  } else {
    identite = true
    generation()
    passe(Infinity)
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
  peints = new Uint8Array(0)
  lotIds = new Uint32Array(0)
  lotRgb = new Uint32Array(0)
  memo.clear()
  barreEl?.classList.remove('ouvert')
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
  const n = Number.isFinite(v) ? Math.max(k.min, Math.min(k.max, Math.round(v))) : 0
  if (n === reglage[clef]) return false
  reglage[clef] = n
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
 * trois de la plage visible.
 *
 * Deux raisons, et la seconde est la vraie. C'est la parité Procreate ; mais
 * surtout, « Réinitialiser » veut dire « retour au neutre de l'effet », ce qui
 * est la même notion que le court-circuit d'identité de la coquille. Une remise
 * à zéro partielle laisserait des valeurs actives dans une plage qu'on ne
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
  if (change) generation()
  majLecture()
}

/**
 * Choisit la PLAGE TONALE visible (T2). Ce n'est PAS un réglage : les neuf
 * valeurs de Color Balance vivent toutes en même temps, la plage dit seulement
 * lesquelles sont sous la main. Changer de plage ne repeint donc rien — d'où
 * l'absence de `generation()` ici, et la lecture qui se contente de suivre.
 */
export function ajustPlage(clef: string): void {
  if (!actif || plage === clef) return
  if (!def().plages.some((p) => p.clef === clef)) return
  // LE DOIGT POSÉ REND LA MAIN D'ABORD, à sa valeur courante (jumeau du
  // correctif « second pointeur » de la T1, sur l'autre porte). Un glissement
  // est lié au canal qu'il a saisi : le laisser vivre pendant qu'on change de
  // plage ferait écrire un canal DEVENU INVISIBLE — en T1 on voyait au moins
  // l'ancien canal bouger dans la lecture, ici la plage cache le témoin.
  geste?.fin()
  plage = clef
  canal = canauxVisibles()[0]?.clef ?? ''
  batirOnglets()
  majLecture()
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
  canal: string
  plage: string
  reglage: Reglage
  compare: boolean
  neutre: boolean
  cible: { layerId: number; nom: string; traits: number; verrouilles: number } | null
  restant: number
  passe: { dernierMs: number; pireMs: number; traits: number }
} {
  return {
    actif,
    effet,
    canal,
    plage,
    reglage: { ...reglage },
    // `compare` garde son nom de la T1 (le banc le lit) : c'est le court-circuit
    // d'identité, dont le maintien d'« Aperçu » est l'un des deux usages.
    compare: identite,
    // Ce réglage change-t-il quelque chose ? Faux pour Inverser, toujours.
    neutre: def().neutre(reglage),
    cible:
      cible === null
        ? null
        : {
            layerId: cible.layerId,
            nom: cible.nom,
            traits: cible.ids.length,
            verrouilles: cible.verrouilles,
          },
    restant: restant(),
    passe: { dernierMs: +passeDernierMs.toFixed(3), pireMs: +passePireMs.toFixed(3), traits: passeTraits },
  }
}

/** Les ids de la cible (banc : empreinte des couleurs avant/après). */
export function ajustCibleIds(): Uint32Array | null {
  return cible === null ? null : cible.ids
}

// ═══════════════ le geste : glisser sur le canvas ═══════════════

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
  const k = canalDef(canal)
  // Un effet SANS canal (Inverser) n'a rien à régler : le posé est quand même
  // AVALÉ — il ne doit surtout pas dessiner par-dessus l'aperçu — mais il
  // n'ouvre aucun geste. C'est ce `return true` qui tient la promesse « en mode
  // ajustement, le posé ne dessine pas » pour les effets sans curseur.
  if (k === null) return true
  const pid = e.pointerId
  const x0 = e.clientX
  const canalDuGeste = canal
  const depart = lire(reglage, canalDuGeste)
  // COURSE : la largeur de la fenêtre balaie la PLAGE ENTIÈRE du canal. Les
  // deux membres sont en px ÉCRAN ; le quotient est sans dimension, et c'est lui
  // seul qui multiplie une amplitude exprimée dans l'unité du canal.
  const amplitude = (k.max - k.min) / Math.max(1, innerWidth)
  const bouger = (ev: PointerEvent): void => {
    if (ev.pointerId !== pid) return
    if (reglerUn(canalDuGeste, depart + (ev.clientX - x0) * amplitude)) generation()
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
  const visibles = canauxVisibles()
  // RAIL ET « RÉINITIALISER » suivent la présence de canaux, ils ne sont pas
  // cachés par un test d'effet : un rail sans canal à montrer et un bouton qui
  // ne remet rien à zéro seraient deux contrôles muets (règle UX de Reda).
  const aDesCanaux = visibles.length > 0
  railEl.style.display = aDesCanaux ? '' : 'none'
  reinitEl.style.display = aDesCanaux ? '' : 'none'
  if (!aDesCanaux) {
    // Inverser : il n'y a rien à lire, il y a quelque chose à DÉCIDER.
    lectureEl.textContent = identite
      ? 'Inversé — aperçu : AVANT (relâche pour revoir le résultat)'
      : 'Inversé — Appliquer pour écrire ces couleurs, Annuler pour les rendre'
    return
  }
  const parts: string[] = []
  for (const k of visibles) {
    const v = lire(reglage, k.clef)
    const txt = `${k.nom} ${v > 0 ? '+' : ''}${v}${k.unite}`
    parts.push(k.clef === canal ? `▸ ${txt}` : txt)
  }
  lectureEl.textContent = identite ? `${parts.join('   ')}   — aperçu : AVANT` : parts.join('   ')
  const k = canalDef(canal)
  if (k !== null) {
    jaugeEl.style.left = `${((lire(reglage, canal) - k.min) / (k.max - k.min)) * 100}%`
  }
}

/**
 * (Re)construit les deux rangées d'onglets DEPUIS la déclaration de l'effet —
 * les canaux visibles, et les plages tonales s'il y en a. Le DOM est refait à
 * l'ouverture et au changement de plage, deux gestes d'interface : jamais par
 * frame, jamais pendant un glissement.
 *
 * Construit plutôt qu'écrit en dur dans le HTML parce que le nombre d'onglets
 * dépend de l'effet (3 pour HSB, 3 sur 9 pour Color Balance, 0 pour Inverser).
 * Trois jeux de boutons figés dans la page auraient été trois listes à tenir
 * d'accord avec `AJUST_DEFS` (leçon n°79).
 */
function batirOnglets(): void {
  if (canauxEl === null || plagesEl === null) return
  const d = def()
  plagesEl.textContent = ''
  plagesEl.style.display = d.plages.length > 0 ? '' : 'none'
  for (const p of d.plages) {
    const b = document.createElement('button')
    b.className = p.clef === plage ? 'sobre actif' : 'sobre'
    b.textContent = p.nom
    b.title = p.titre
    b.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      ajustPlage(p.clef)
    })
    plagesEl.appendChild(b)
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
      // Même règle qu'au changement de plage : le doigt posé rend la main à sa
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
  barreEl = document.getElementById('ajust-barre')
  lectureEl = document.getElementById('ajust-lecture')
  jaugeEl = document.getElementById('ajust-jauge')
  porteeEl = document.getElementById('ajust-portee')
  nomEl = document.getElementById('ajust-nom')
  canauxEl = document.getElementById('ajust-canaux')
  plagesEl = document.getElementById('ajust-plages')
  railEl = document.getElementById('ajust-rail')
  reinitEl = document.getElementById('ajust-reinit')
  if (
    barreEl === null || lectureEl === null || jaugeEl === null || porteeEl === null ||
    nomEl === null || canauxEl === null || plagesEl === null || railEl === null || reinitEl === null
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
  bouton('ajust-reinit', reinitialiser)
  bouton('ajust-appliquer', () => fermerAjust(true))
  bouton('ajust-annuler', () => {
    if (fermerAjust(false)) hote?.toast('Ajustement annulé — les couleurs sont revenues')
  })
  majBouton()
}
