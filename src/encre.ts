import type { BrushOptions } from './tessellate'
import { migrerFx } from './layers'
import { fxEstLongueur } from './fx'
import type { MasqueTrait } from './fx'
import type { BlendKind, LayerGroup, LayerRec } from './layers'
// LA RÈGLE DE RELECTURE D'UN `nd`, IMPORTÉE ET NON RECOPIÉE — une seule
// écriture pour les six surfaces (`etage.ts`), comme le fait déjà `reperes.ts`.
// Une septième copie aurait divergé au premier durcissement (n°66).
import { ndValide } from './etage'
import { couvertureLisible } from './couverture/modele'
// LA TABLE DES MÉTAS DE LA FAÇADE, IMPORTÉE ET NON RECOPIÉE (constat I4).
// `src/metas.ts` est un module SANS MOTEUR — la constante et son type, rien
// d'autre : ce module peut donc en dériver ses six sites sans rien devoir à
// `persist.ts` ni à IndexedDB, ce qui est tout ce qui fait sa valeur.
import { CLES_META_API, type CleMetaApi } from './metas'
import { citer, couper, MESSAGE_MAX, nomBorne, sabotageCiter } from './citer'
// LES GENRES D'OBJETS (T2) — les prédicats du module feuille et la règle de
// géométrie du module pur : ni l'un ni l'autre ne sait rien du moteur.
import { ajustementsLus, couleurEcrite, couleurLue, formeConnue, genreInattendu, genrePeintureConnu, type CouleurSauvee, type FiltreImage, type OpPhoto, type Peinture } from './types'
import { degradeDuFutur, relirePeinture } from './degrade/peinture'
import { raisonAnneauxInvalides } from './aplat'
// LA RELECTURE D'UNE IMAGE (calque-image T2) — la règle du module pur, la même
// qu'à la relecture du disque et qu'à la pose (n°66).
import { raisonImageInvalide } from './images/geometrie'
// L'EMPREINTE DES ORIGINAUX D'IMAGES (calque-image T1) — le module feuille que le
// magasin partage : la même clef à l'écriture du magasin et à la relecture d'ici.
import { empreinteDisponible, empreinteOctets, FORME_EMPREINTE } from './images/empreinte'

/**
 * VAGUE 7, TRANCHE 2/3 — LE FORMAT NATIF `.encre` (docs/vague7-tranches.md,
 * rangées 7.2/7.3 et décisions B/C).
 *
 * Ce module ne sait RIEN du moteur : il transforme un document décrit par
 * `EncreSource` en octets, et des octets en `EncreDoc` validé. C'est délibéré —
 * il doit rester lisible par un programme qui n'est pas cette application (le
 * banc le relit en Node, en réimplémentant le conteneur depuis la description
 * ci-dessous : un format qui n'est lisible que par le code qui l'écrit n'est pas
 * un format, c'est un cache).
 *
 * ─────────────────────────── POURQUOI IL EXISTE ───────────────────────────
 *
 * Il est LE FILET de la Galerie (7.4). L'argument d'ordre du plan §3 tient en
 * une phrase : on ne migre pas le schéma d'une base qui n'a aucun moyen d'en
 * sortir une copie, et une copie qu'on n'a jamais rechargée n'est pas une
 * sauvegarde, c'est une croyance. D'où 7.2 (écrire) → 7.3 (relire, ce qui prouve
 * la copie) → 7.4 (migrer, filet en main).
 *
 * ────────────────────────── LE CONTENEUR, EN CLAIR ─────────────────────────
 *
 * Le fichier est un GZIP (`CompressionStream('gzip')`, API navigateur native,
 * aucune dépendance nouvelle). Une fois décompressé :
 *
 *   octets 0..7    magie ASCII « ENCREDOC »
 *   octets 8..11   uint32 petit-boutiste : longueur du manifeste, en octets
 *   octets 12..    manifeste JSON en UTF-8, PADDÉ à un multiple de 4 par des
 *                  espaces (le padding est dans la longueur annoncée)
 *   ensuite        la RÉGION BINAIRE : les points de chaque trait, bout à bout,
 *                  en Float32 petit-boutiste. Chaque trait dit son `off` (octets
 *                  depuis le début de la région) et son `n` (nombre de flottants).
 *
 * Le manifeste est donc lisible avec trois lignes de code et les points ne
 * passent jamais par JSON — mesuré au banc, c'est le rapport de taille qui
 * décide (décision C : un `JSON.parse` sur 150 Mo de texte est un mur mémoire
 * avant d'être une lenteur, sur la machine plancher de 8 Go).
 *
 * L'alignement sur 4 octets n'est pas cosmétique : il permet de créer les
 * `Float32Array` en VUE sur le tampon, sans recopier — c'est ce qui rend la
 * lecture d'un gros document tenable.
 *
 * ───────────────────── L'ORIGINE FLOTTANTE (décision B) ─────────────────────
 *
 * Toutes les coordonnées monde du fichier (origines de traits, caméra, et
 * depuis la 7.5 les repères spatiaux) vivent dans UN SEUL référentiel : celui
 * de la session qui a exporté. Ce référentiel
 * n'a aucun ancrage absolu — `main.ts` le déplace spontanément quand
 * `|centre| × zoom` dépasse 1e12 (mur n°6). À l'intérieur d'un fichier tout est
 * donc cohérent, parce que tout a été décalé du même offset au même instant ;
 * ENTRE deux fichiers, rien ne l'est.
 *
 * C'est exactement pourquoi l'import v1 REMPLACE au lieu de fusionner : adopter
 * le référentiel du fichier en bloc est trivialement correct, alors que
 * fusionner imposerait de re-normaliser les coordonnées ET de remapper ids,
 * `layerId` et `order` — les leçons n°36 et n°38 réunies dans une seule
 * opération. Le manifeste écrit la convention pour que ce soit une propriété
 * LUE et non devinée, et il joint la bbox d'encre : un futur importeur qui
 * voudrait fusionner y trouve l'ancre dont il a besoin.
 *
 * ────────────────────────────── LA CORBEILLE ───────────────────────────────
 *
 * Les traits `deleted` sont EXCLUS. Un fichier n'exporte pas la corbeille : ils
 * ne sont gardés en mémoire que pour l'undo, l'historique ne survit déjà pas à
 * un rechargement (leçon n°37), et les embarquer ferait grossir le fichier de
 * données qu'aucun lecteur ne pourrait rendre. Le manifeste le DIT
 * (`corbeille: 'exclue'`) plutôt que de laisser deviner un compte qui ne tombe
 * pas juste.
 */

export const ENCRE_MAGIE = 'ENCREDOC'
/** Version du CONTENEUR et du manifeste — distincte du `v:` par trait de la
 * persistance IndexedDB, qui garde sa propre vie (décision C).
 *
 * v2 (pot de peinture, T2) = le manifeste peut porter des objets qui ne sont PAS
 * des traits (`forme`) — LA montée des genres non-traits, une seule pour les
 * aplats, les images (`calque-image/spec.md` § 5.5) et les dégradés. Elle n'est
 * écrite QUE si le document en porte : un document de traits sort en v1,
 * identique à l'octet, et un lecteur v1 refuse déjà un fichier v2 (« version
 * plus récente ») au lieu d'y lire des aplats comme des traits.
 *
 * Un trait à CANAL D'OPACITÉ (moteur de brosses, D2, `opaOff`) la demande aussi —
 * doctrine R9, « refuser plutôt que perdre en silence » : un lecteur v1 l'ouvrait
 * `ok` et sans avertissement, à opacité pleine, et son ré-export PERDAIT le canal
 * (mesuré par la garde D2). RÉSIDU NOMMÉ : le seul lecteur qui accepte la v2 sans
 * connaître le canal est `d046684` (ColorDrop T2 seul, jamais publié).
 *
 * Une bande à PLANCHER (constat A40, `plancher`) la demande aussi, pour la même
 * raison : relue sans lui, elle mordrait l'encre que la fusion avait épargnée. Les
 * lecteurs v2 d'avant A40 (`d046684` → 4c4cd2d) l'ouvrent sans le connaître
 * (clef inconnue, ignorée) : résidu nommé, comme celui du canal.
 *
 * v3 (calque-image T1) = le fichier porte une RÉGION D'ORIGINAUX d'images après
 * les points. Un lecteur v2 (d046684 → 4c4cd2d) l'aurait refusée sous « corrompu »
 * (son empreinte couvrait toute la région) : la version le fait dire « version
 * plus récente », la seule phrase qui donne la sortie (mettre à jour). Écrite
 * QUE s'il y a des originaux ; un fichier sans image garde sa version d'avant.
 *
 * v4 (coupe exacte, tranche 2) = un trait peut porter une CHAÎNE DE RÉGIONS
 * (`region`). Un lecteur v3 le relirait comme son parent ENTIER — l'encre doublée,
 * puis réécrite sans la coupe (R9) : la version le fait REFUSER. Écrite QUE si le
 * document porte un morceau de coupe exacte. C'est la plus haute que CE lecteur
 * accepte. */
export const ENCRE_VERSION = 4
/** La version d'un fichier à ORIGINAUX d'images, sans morceau de coupe exacte. */
const ENCRE_VERSION_ORIGINAUX = 3
/** La version d'un fichier à objets non-traits, à canal d'opacité ou à bande à
 * plancher, SANS original d'image. */
const ENCRE_VERSION_GENRES = 2
/** La version d'un fichier sans aucun objet non-trait — celle d'avant T2. */
const ENCRE_VERSION_TRAITS = 1
const ENTETE = 12 // magie (8) + longueur du manifeste (4)

/** Un trait, tel que le manifeste le décrit (les points sont dans la région
 * binaire, désignés par `off`/`n`). */
export interface EncreTraitMeta {
  /** Absente pour un trait — jamais écrite (fichier de traits identique au bit). */
  forme?: undefined
  id: number
  order: number
  /**
   * NŒUD D'APPARTENANCE (zoom ∞, phase 2, T3) — le référentiel de `ox/oy` et
   * des points. **Absent ⇒ 0, la racine** : tout document écrit avant cette
   * tranche se relit à l'identique, sans bump de version (leçon n°80).
   *
   * ⚠️ RELECTURE DÉFENSIVE : un `nd` inconnu de la table des nœuds est NOMMÉ
   * puis rabattu sur la racine — **jamais fatal, et le trait n'est jamais
   * jeté**. Perdre un trait parce qu'on ne sait plus où il vit serait la
   * pire des réponses : il est plus honnête de le montrer au mauvais étage
   * que de le faire disparaître du document de quelqu'un.
   */
  nd?: number
  layerId: number
  groupId?: number
  erase: boolean
  alock: boolean
  objLock?: boolean
  ox: number
  oy: number
  drawZoom: number
  brush: BrushOptions
  color: string
  alpha: number
  /** Verrou d'ÉPAISSEUR. La clef garde le nom qu'elle a sur le disque
   * IndexedDB depuis l'étape 5 : un seul vocabulaire de sérialisation. */
  locked: boolean
  /** Position des points dans la région binaire : octets, puis nb de flottants. */
  off: number
  n: number
  /**
   * CANAL D'OPACITÉ d'un trait doux (moteur de brosses, D2) : position, en
   * octets depuis le début de la région binaire, de ses `n / 3` flottants (un
   * par point), écrits juste après les points du trait. Absent sur tout autre
   * trait — un document sans trait doux à opacité variable a donc un manifeste
   * et une région identiques à l'octet près à ceux d'avant. PRÉSENT, il fait
   * écrire le fichier en v2 (cf. `ENCRE_VERSION_GENRES`) : un lecteur d'avant les genres
   * le REFUSE au lieu de l'ouvrir à opacité pleine ; l'empreinte de la région
   * couvre ces octets comme les autres.
   */
  opaOff?: number
  /**
   * LE PLANCHER d'une bande de gomme (constat A40, `TraitRec.plancher`) : l'`order`
   * sous lequel elle ne mord plus. Absent sur toute autre bande et tout trait — un
   * document sans fusion de gommes sur de l'encre a un manifeste identique à
   * l'octet. PRÉSENT, il fait écrire le fichier en v2, comme `opaOff` : un lecteur
   * d'avant l'ouvrirait sans lui, et la bande y mordrait l'encre qu'elle épargnait.
   */
  plancher?: number
  /**
   * LE PLANCHER DE VERROU d'un objet sous Alpha Lock (constat A62,
   * `ObjetCommun.plancherVerrou`) : l'`order` sous lequel l'encre de son calque
   * ne lui sert plus de domaine. Absent sur tout objet posé à la main — un
   * document sans fusion de Verrou alpha a un manifeste identique à l'octet.
   * PRÉSENT, il fait écrire le fichier en v2, comme `plancher`.
   */
  plancherVerrou?: number
  /**
   * LA CHAÎNE DE RÉGIONS d'un morceau de coupe exacte (tranche 2), du maillon le
   * plus récent au plus ancien : le contour en px de dessin relatifs à `ox/oy`
   * (paires x, y — des flottants 32 bits, que le JSON rend au bit) et le côté
   * gardé. Absente sur tout autre trait. PRÉSENTE, elle fait écrire le fichier en
   * v4 (`ENCRE_VERSION`).
   */
  region?: Array<{ poly: number[]; dedans: boolean }>
}

/**
 * UN APLAT (pot de peinture, T2), tel que le manifeste le décrit : ses anneaux
 * sont dans la MÊME région binaire que les points des traits (paires x, y en
 * Float32, `off`/`n` avec `n` pair), donc sous la même empreinte FNV ; leurs
 * débuts et la peinture, dans le manifeste. Mêmes clefs que le trait pour tout
 * ce qu'ils partagent, et la même règle : optionnel = absent tant qu'il vaut
 * son défaut. Ni brosse, ni gomme, ni verrou d'épaisseur, ni opacité (un aplat
 * est OPAQUE par construction — `addAplat`, spec § 1.8).
 */
export interface EncreAplatMeta {
  forme: 'aplat'
  id: number
  order: number
  nd?: number
  layerId: number
  groupId?: number
  alock: boolean
  objLock?: boolean
  ox: number
  oy: number
  drawZoom: number
  color: string
  /** Débuts des anneaux en SOMMETS, `nAnneaux + 1` entrées (`AplatRec.debutsAnneaux`). */
  debuts: number[]
  peinture: Peinture
  off: number
  n: number
  /** Le plancher de verrou (A62), comme sur le trait — absent tant qu'il n'est pas posé. */
  plancherVerrou?: number
}

/**
 * UNE IMAGE (calque-image T2), telle que le manifeste la décrit : l'empreinte de
 * son original (dans la région des originaux, `images`), sa taille en texels, son
 * filtre, et son HOMOGRAPHIE — dans le MANIFESTE et non la région binaire : la
 * région est en Float32, et `JSON` rend un f64 AU BIT (le plus court décimal qui
 * le redonne). Ni `off` ni `n` : elle n'a pas de géométrie dans la région. Mêmes
 * clefs que l'aplat pour tout ce qu'ils partagent, même règle des optionnels.
 */
export interface EncreImageObjetMeta {
  forme: 'image'
  id: number
  order: number
  nd?: number
  layerId: number
  groupId?: number
  alock: boolean
  objLock?: boolean
  ox: number
  oy: number
  drawZoom: number
  img: string
  w: number
  h: number
  m: number[]
  filtre: FiltreImage
  /** Désaturer / Atténuer (image-T8a) — absent : neutre (fichier identique à avant). */
  couleur?: CouleurSauvee
  /** Les ajustements de couleur (image-T8b) — absent : aucun. */
  ajustements?: readonly OpPhoto[]
  /** Le plancher de verrou (A62), comme sur le trait — absent tant qu'il n'est pas posé. */
  plancherVerrou?: number
}

export type EncreStrokeMeta = EncreTraitMeta | EncreAplatMeta | EncreImageObjetMeta

/**
 * UN ORIGINAL D'IMAGE (calque-image T1, spec § 5.5), tel que le manifeste le
 * décrit — ses OCTETS d'origine sont dans la région binaire, APRÈS tous les
 * points, chacun aligné sur 4. `off` : octets depuis le début de la région (la
 * convention des traits), `n` : leur NOMBRE d'octets (pas de flottants ici).
 *
 * ⚠️ L'EMPREINTE `pointsFnv` NE COUVRE QUE LES POINTS, et c'est voulu : un
 * original abîmé ne doit pas faire refuser tout le fichier. Chacun est vérifié
 * par sa propre empreinte `img` (SHA-256), RECALCULÉE à la relecture ; fausse,
 * l'image est dite « manquante » et le reste du document se relit (Q12).
 */
export interface EncreImageMeta {
  img: string
  type: string
  w: number
  h: number
  orientation: number
  opaque: boolean
  nom: string
  /** Ses familles de désignateurs (`ImageStockee.usages`, `persist.ts`) — transportées
   * telles quelles : c'est le magasin qui les juge à la purge. */
  usages: string[]
  off: number
  n: number
}

/** Un original relu et VÉRIFIÉ : ses métadonnées + ses octets (en vue sur le tampon). */
export type EncreImageLue = EncreImageMeta & { octets: Uint8Array }

export interface EncreManifeste extends Partial<Record<CleMetaApi, unknown>> {
  format: 'encre'
  version: number
  app: string
  build: string
  date: string
  /** Description du conteneur, DANS le fichier : il se relit sans ce module. */
  layout: string
  corbeille: 'exclue'
  origine: {
    convention: string
    note: string
    /** Bbox d'encre dans le référentiel du fichier — l'ancre d'une fusion future. */
    bbox: { x0: number; y0: number; x1: number; y1: number } | null
  }
  camera: { x: number; y: number; zoom: number; angle: number; nd?: number }
  /**
   * LA TABLE DES NŒUDS (zoom ∞, T3) — absente ou vide ⇒ un seul nœud racine,
   * c'est-à-dire tout fichier écrit avant la phase 2. Les nœuds PROVISOIRES
   * (aucun trait n'y est né) n'y entrent pas : un aller-retour de zoom ne doit
   * pas faire grossir le fichier.
   */
  noeuds?: Array<{ id: number; parent: number; ox: number; oy: number }>
  background: { color: string; visible: boolean }
  /** Préférence d'APPLICATION, informative : l'import ne l'applique pas
   * (elle changerait la couleur courante de l'utilisateur, cf. `appliquerTheme`). */
  theme: string | null
  nextOrder: number
  /** FNV-1a de la région des POINTS — toute la région binaire quand le fichier ne
   * porte aucun original d'image (qui ont chacun leur empreinte, `images[].img`).
   * Le gzip ne couvre que le transport. */
  pointsFnv: string
  layers: LayerRec[]
  groups: LayerGroup[]
  strokes: EncreStrokeMeta[]
  /** LES ORIGINAUX D'IMAGES (calque-image T1) — absent tant qu'il n'y en a pas :
   * un fichier sans image a un manifeste identique à l'octet près à celui d'avant. */
  images?: EncreImageMeta[]
  /**
   * REPÈRES SPATIAUX (7.5) — champ OPTIONNEL, et ce n'est pas une négligence :
   * `strokes` et `layers` sont structurels (leur absence est fatale, cf. le
   * durcissement de la 7.3) parce que leur « usine » serait un document VIDE.
   * Les repères, eux, ont une usine qui a un sens — aucun repère — donc leur
   * absence est un document sans repères, pas un document abîmé. Un fichier
   * écrit avant la 7.5 se relit sans eux.
   *
   * Leurs coordonnées vivent dans le MÊME référentiel que les `ox/oy` des
   * traits et que la caméra : la convention d'origine inscrite dans `origine`
   * les couvre par construction, et c'est ce que la décision A exigeait.
   */
  bookmarks?: unknown
  /**
   * GUIDES DE DESSIN (8.1) — champ OPTIONNEL, pour la même raison que
   * `bookmarks` : l'usine d'un guide a un sens (aucun guide), donc son absence
   * est un document sans guide, pas un document abîmé. Un fichier écrit avant la
   * 8.1 se relit sans lui, et un document QUI N'EN A PAS n'écrit pas la clef —
   * son manifeste est alors identique à l'octet près à celui d'avant la tranche.
   *
   * L'axe vit dans le MÊME référentiel que les `ox/oy` des traits, la caméra et
   * les repères : la convention inscrite dans `origine` le couvre déjà.
   */
  guides?: unknown
  /**
   * RÉGLAGES DE TEXTE (8.7) — champ OPTIONNEL, troisième application de la même
   * règle : ce sont des réglages d'outil (police, corps, alignement), pas du
   * contenu — le contenu, lui, est déjà dans `strokes` (décision E : un contour
   * de glyphe EST un trait). Absent tant que les réglages sont ceux de l'usine,
   * si bien qu'un document sans texte a un manifeste identique à l'octet près à
   * celui d'avant la tranche.
   */
  texte?: unknown
  /* Bloc SANS champ à documenter, et c'est le sujet : les métas de la façade
     viennent du `extends`, plus d'une énumération. Il reste ici, à leur ancienne
     place, parce que c'est là qu'on les cherche.

   * LES MÉTAS DE LA FAÇADE (`CLES_META_API`, `src/metas.ts`) — aujourd'hui les
   * objets nommés, le kit de style, le prompt du canevas et les zones nommées.
   *
   * ⚠️ ELLES NE SONT PLUS ÉNUMÉRÉES ICI (constat I4) : le `extends
   * Partial<Record<CleMetaApi, unknown>>` de la déclaration ci-dessus les DÉRIVE
   * de la table, et les quatre autres sites de ce fichier (les deux `spread`,
   * l'ensemble `CONNUS`, `EncreSource`) en dérivent aussi. Une CINQUIÈME clef
   * ajoutée à la table suit donc tout le chemin sans qu'aucun site ne l'oublie —
   * ce qui n'était vrai d'aucun d'eux, et que `tsc` ne signalait pas.
   *
   * Champs OPTIONNELS,
   * quatrième application de la règle de `bookmarks` : leur usine a un sens
   * (aucun objet, aucun preset, pas de prompt, aucune zone), donc leur absence
   * est un document sans eux et non un document abîmé. Un fichier écrit avant ce bloc se relit sans eux, et
   * un document QUI N'EN A PAS n'écrit pas les clefs — son manifeste est alors
   * identique à l'octet près à celui d'avant.
   *
   * ⚠️ ILS ENTRENT PARCE QUE LE FICHIER LES PERDAIT EN SILENCE. `fichiers.ts`
   * annonçait que le format natif « rend les métas de la façade » ; il ne les
   * portait pas. Un `.encre` exporté puis réimporté rendait donc l'encre, les
   * calques et les repères — et laissait tomber les noms d'objets, les presets
   * et le prompt, c'est-à-dire tout ce qui permet à un modèle de reprendre le
   * canevas là où il l'avait laissé (« agrandis le toit » ne désignait plus
   * rien).
   *
   * OPAQUES ICI, comme les repères et les guides : ce module les transporte, il
   * ne les comprend pas. Leur relecture défensive vit chez ceux qui les
   * protègent — `RegistreObjets.charger` et `chargerKit` (`src/api/`), et
   * `chargerSelections` (`src/selections.ts`) pour la quatrième.
   *
   * ⚠️ `selections` (A19) ENTRE ICI PARCE QU'ELLE EST DANS `CLES_META_API`, et
   * les deux chemins de remplacement de `main.ts` itèrent sur cette table :
   * l'oublier au manifeste aurait rendu une zone écrite sur le disque, relue à
   * l'ouverture, et perdue au premier aller-retour `.encre` — le pire des deux
   * mondes. ⚠️ SES COORDONNÉES sont dans le MÊME référentiel que les `ox/oy`
   * des traits (la convention inscrite dans `origine` les couvre), et l'entrée
   * porte EN PLUS son origine flottante : c'est ce qui lui permet de se refuser
   * plutôt que de désigner du vide (voir `src/selections.ts`).
   */
}

/** Ce que `main.ts` fournit pour écrire. Les points sont donnés tels quels. */
export interface EncreSource extends Partial<Record<CleMetaApi, unknown>> {
  build: string
  camera: { x: number; y: number; zoom: number; angle: number; nd?: number }
  /** La table des nœuds à écrire au manifeste (T3) — vide sur un document qui
   * n'a jamais dessiné en profondeur, donc fichier identique à avant. */
  noeuds?: Array<{ id: number; parent: number; ox: number; oy: number }>
  background: { color: string; visible: boolean }
  theme: string | null
  nextOrder: number
  layers: readonly LayerRec[]
  groups: readonly LayerGroup[]
  bbox: { x0: number; y0: number; x1: number; y1: number } | null
  strokes: ReadonlyArray<EncreSourceObjet>
  /** Les originaux d'images à embarquer (calque-image T1) — leurs octets d'origine
   * en `Blob`, qui ne passent jamais par le tas JS avant la compression. Absent ou
   * vide : fichier identique à l'octet. */
  images?: ReadonlyArray<Omit<EncreImageMeta, 'off' | 'n'> & { octets: Blob }>
  /** Repères spatiaux (7.5) — opaques pour ce module : il les transporte, il ne
   * les comprend pas. C'est `reperes.ts` qui valide à la relecture. */
  bookmarks?: unknown
  /** Guides de dessin (8.1) — opaques ici aussi : `guides.ts` valide. */
  guides?: unknown
  /** Réglages de texte (8.7) — opaques ici aussi : `texte.ts` valide. */
  texte?: unknown
  /* Les métas de la façade viennent du `extends` (`CLES_META_API`), comme pour
     `EncreManifeste` — opaques ici aussi : `RegistreObjets.charger`,
     `chargerKit` et `chargerSelections` valident à la relecture. */
}

/** Un objet à écrire : les points d'un trait, ou les anneaux d'un aplat, donnés tels quels.
 * `opa` (D2) : le canal d'opacité d'un trait doux, un flottant par point — écrit à la suite de ses points. */
/** Un maillon de région tel que le moteur le tient (`RegionTrait`, sans la chaîne). */
export interface EncreMaillon {
  poly: Float32Array
  dedans: boolean
}
export type EncreSourceObjet =
  | (Omit<EncreTraitMeta, 'off' | 'n' | 'id' | 'opaOff' | 'region'> & { points: Float32Array; opa?: Float32Array; maillons?: EncreMaillon[] })
  | (Omit<EncreAplatMeta, 'off' | 'n' | 'id' | 'debuts'> & { anneaux: Float32Array; debuts: Uint32Array })
  | (Omit<EncreImageObjetMeta, 'id' | 'm'> & { m: Float64Array })

/** Un objet relu : ses métadonnées validées + sa géométrie reliée (en VUE sur le tampon).
 * `opa` (D2) : le canal d'opacité d'un trait doux, en vue lui aussi (longueur vérifiée à la lecture, valeurs par `addStroke`). */
export type EncreDocObjet =
  | (Omit<EncreTraitMeta, 'region'> & { points: Float32Array; opa?: Float32Array; maillons?: EncreMaillon[] })
  /** `peintureIllisible` (dégradé G0) : sa peinture était CORROMPUE, l'aplat est
   * relu uni — le remplacement de document la COMPTE (`peinturesIllisibles`). */
  | (EncreAplatMeta & { anneaux: Float32Array; debutsAnneaux: Uint32Array; peintureIllisible?: true })
  | (Omit<EncreImageObjetMeta, 'm'> & { m: Float64Array })

/** Ce que la lecture rend : le manifeste validé + les points reliés. */
export interface EncreDoc {
  manifeste: EncreManifeste
  strokes: EncreDocObjet[]
  /** Champs inconnus ou invalides, NOMMÉS et ignorés (leçon n°80 : on n'expulse
   * pas le dessinateur pour la ligne oubliée d'un développeur). */
  avertissements: string[]
  /** Les originaux d'images relus, empreinte VÉRIFIÉE (calque-image T1). */
  images: EncreImageLue[]
  /** Les originaux que le fichier annonce et ne rend pas — empreinte fausse,
   * octets hors du fichier : NOMMÉS un par un (le bilan, la « photo manquante »
   * de T2), jamais tus, et le reste du document relu quand même. */
  imagesManquantes: Array<{ img: string; nom: string; raison: string }>
}

/** Refus NOMMÉ. Chaque cause a son message : « le fichier est illisible » ne dit
 * pas à l'utilisateur s'il doit changer de fichier ou mettre à jour l'app. */
export class EncreErreur extends Error {
  constructor(
    readonly cause_: 'gzip' | 'magie' | 'tronque' | 'json' | 'version' | 'schema' | 'corrompu',
    message: string,
  ) {
    super(message)
    this.name = 'EncreErreur'
  }
}

/**
 * EMPREINTE DE LA RÉGION BINAIRE (FNV-1a, 32 bits).
 *
 * Le gzip porte déjà un CRC, mais il ne couvre QUE le transport : un fichier
 * dont les octets ont été abîmés puis recompressés — un écrivain bogué, une
 * réparation maladroite, une copie reconstruite — est un gzip parfaitement
 * valide qui contient de la géométrie fausse. Sans cette empreinte, l'import
 * l'accepterait en silence et rendrait des traits en charpie.
 *
 * Mesuré : sans elle, un octet retourné dans les points passait — `ok: true`,
 * zéro avertissement. C'est le pire des échecs pour un FILET de sauvegarde, dont
 * le seul travail est de rendre exactement ce qu'on lui a confié.
 */
function empreinteBinaire(octets: Uint8Array, debut: number, fin: number): string {
  let h = 2166136261
  for (let i = debut; i < fin; i++) h = Math.imul(h ^ octets[i]!, 16777619)
  return (h >>> 0).toString(16)
}

// ------------------------------------------------------------------ gzip

async function gzip(octets: Uint8Array): Promise<Uint8Array> {
  return gzipFlux(new Blob([octets as BlobPart]))
}

async function gzipFlux(source: Blob): Promise<Uint8Array> {
  const flux = source.stream().pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(flux).arrayBuffer())
}

async function gunzip(octets: Uint8Array): Promise<Uint8Array> {
  try {
    const flux = new Blob([octets as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Uint8Array(await new Response(flux).arrayBuffer())
  } catch {
    throw new EncreErreur('gzip', "Ce fichier n'est pas un .encre valide : la décompression a échoué.")
  }
}

// ---------------------------------------------------------------- écriture

/**
 * Écrit le document. Rend les octets GZIPPÉS, prêts à télécharger.
 *
 * Deux passes sur les traits, et c'est voulu : la première mesure la région
 * binaire pour allouer UNE fois, la seconde recopie. Un `Array.push` d'octets
 * suivi d'un `concat` allouerait deux fois la taille du document au pic, ce que
 * la machine plancher ne pardonne pas sur un fichier de dizaines de mégaoctets.
 */
export async function ecrireEncre(src: EncreSource): Promise<Uint8Array> {
  let taille = 0
  const metas: EncreStrokeMeta[] = []
  // L'empreinte se calcule DANS la passe de mesure, octet par octet, dans
  // l'ordre exact où la région sera écrite : FNV est séquentiel, donc le
  // résultat est celui de la région assemblée — sans jamais l'assembler deux
  // fois. Matérialiser la région pour la hacher coûterait une copie pleine
  // taille au pic, ce que la machine plancher ne pardonne pas.
  let h = 2166136261
  // LA VERSION SUIT LE CONTENU (T2) : v2 dès qu'un objet n'est pas un trait,
  // v1 sinon — un document de traits sort donc à l'octet près comme avant.
  let version = ENCRE_VERSION_TRAITS
  for (let i = 0; i < src.strokes.length; i++) {
    const s = src.strokes[i]!
    // UNE IMAGE (calque-image T2) : tout dans le manifeste, rien dans la région —
    // un genre non-trait, donc au moins la v2 (ses ORIGINAUX, eux, font la v3).
    if (s.forme === 'image') {
      version = Math.max(version, ENCRE_VERSION_GENRES)
      metas.push({ ...stripImage(s), id: i })
      continue
    }
    // La géométrie de l'objet, dans la MÊME région : points d'un trait, anneaux
    // d'un aplat — l'empreinte ci-dessous les couvre sans rien savoir du genre.
    const flottants = geometrieSource(s)
    // Les ids sont RÉÉCRITS en 0..N−1 dans l'ordre d'écriture : le fichier sort
    // donc déjà compacté, et la relecture n'a aucune renumérotation à faire
    // (leçon n°36 fermée par construction plutôt que par une passe de plus).
    if (s.forme === undefined) {
      metas.push({ ...stripPoints(s), id: i, off: taille, n: flottants.length })
      // Une bande à PLANCHER (A40) demande la v2, comme un canal d'opacité : un
      // lecteur v1 la relirait sans lui, en silence.
      if (s.plancher !== undefined || s.plancherVerrou !== undefined) version = Math.max(version, ENCRE_VERSION_GENRES)
      // Un morceau de COUPE EXACTE (tranche 2) : la v4, que les lecteurs d'avant refusent.
      if (s.maillons !== undefined) version = ENCRE_VERSION
    } else {
      version = Math.max(version, ENCRE_VERSION_GENRES)
      metas.push({ ...stripAnneaux(s), id: i, off: taille, n: flottants.length })
    }
    taille += flottants.length * 4
    const o = new Uint8Array(flottants.buffer, flottants.byteOffset, flottants.length * 4)
    for (let k = 0; k < o.length; k++) h = Math.imul(h ^ o[k]!, 16777619)
    // Le canal d'opacité d'un trait doux (D2) suit ses points, dans le MÊME ordre
    // ici et à l'assemblage — l'empreinte est celle de la région telle qu'écrite.
    // Un canal qui ne compte pas un flottant par point n'est pas écrit (le moteur
    // n'en produit pas ; c'est la forme que la relecture exige). ÉCRIT, il fait
    // passer le fichier en v2, comme un aplat (cf. `ENCRE_VERSION_GENRES`).
    const meta = metas[i]!
    if (s.forme === undefined && meta.forme === undefined) {
      const opa = s.opa
      if (opa !== undefined && opa.length * 3 === s.points.length) {
        version = Math.max(version, ENCRE_VERSION_GENRES)
        meta.opaOff = taille
        taille += opa.length * 4
        const q = new Uint8Array(opa.buffer, opa.byteOffset, opa.length * 4)
        for (let k = 0; k < q.length; k++) h = Math.imul(h ^ q[k]!, 16777619)
      }
    }
  }
  /**
   * LES ORIGINAUX D'IMAGES (calque-image T1) — APRÈS les points, chacun aligné
   * sur 4, HORS de l'empreinte `pointsFnv` (déjà close ci-dessus : chaque original
   * a la sienne, `img`). Ils font passer le fichier en v3 (cf. `ENCRE_VERSION`) ;
   * sans image, rien de ce bloc n'existe dans le fichier.
   */
  const taillePoints = taille
  const imagesSrc = src.images ?? []
  const imagesMeta: EncreImageMeta[] = []
  for (const im of imagesSrc) {
    version = Math.max(version, ENCRE_VERSION_ORIGINAUX)
    imagesMeta.push({
      img: im.img, type: im.type, w: im.w, h: im.h, orientation: im.orientation, opaque: im.opaque, nom: im.nom,
      usages: [...im.usages], off: taille, n: im.octets.size,
    })
    taille += aligne4(im.octets.size)
  }
  /**
   * LES MÉTAS DE LA FAÇADE, DÉRIVÉES DE LA TABLE (constat I4) — la règle est
   * exactement celle des quatre `spread` littéraux d'avant : `null` comme
   * `undefined` n'écrivent PAS la clef, donc un document qui n'a jamais été
   * piloté sort à l'octet près comme avant ce bloc. Boucle sur `CLES_META_API`,
   * jamais quatre lignes : c'est le seul moyen qu'une cinquième clef parte avec
   * le document sans qu'on y pense.
   */
  const metasFacade: Partial<Record<CleMetaApi, unknown>> = {}
  for (const cle of CLES_META_API) {
    const v = src[cle]
    if (v !== undefined && v !== null) metasFacade[cle] = v
  }
  const manifeste: EncreManifeste = {
    format: 'encre',
    version,
    app: 'Encre Infinie',
    build: src.build,
    date: new Date().toISOString(),
    layout: imagesMeta.length === 0
      ? 'gzip( "ENCREDOC" | uint32LE longueurManifeste | manifesteJSON UTF-8 paddé à 4 | points Float32LE bout à bout, adressés par strokes[].off/.n )'
      : 'gzip( "ENCREDOC" | uint32LE longueurManifeste | manifesteJSON UTF-8 paddé à 4 | points Float32LE bout à bout, adressés par strokes[].off/.n | originaux d’images bout à bout, chacun aligné sur 4, adressés par images[].off/.n (octets) ) — pointsFnv couvre les seuls points (jusqu’au premier original) ; chaque original se vérifie par son SHA-256 images[].img',
    corbeille: 'exclue',
    origine: {
      convention: 'flottante-relative-a-la-session',
      note:
        "Toutes les coordonnées monde de ce fichier (ox/oy des traits, caméra, repères spatiaux) vivent dans UN référentiel commun, celui de la session qui a exporté. Il n'a pas d'ancrage absolu : l'application le déplace quand |centre| x zoom dépasse 1e12. Ne jamais mélanger ces coordonnées avec celles d'un autre document sans re-normaliser — c'est pourquoi l'import v1 remplace au lieu de fusionner.",
      bbox: src.bbox,
      // DE QUEL NŒUD parle la convention ci-dessus — TOUJOURS la racine :
      // l'origine flottante (le rebasage) opère en unités de racine, quel que
      // soit l'étage où la caméra se trouve. Découplé de `camera.nd` (garde
      // T5b, N-a) : depuis que la caméra persiste SA pose locale, son nd
      // décrit SON référentiel, pas celui de la convention d'origine. Écrit
      // seulement quand le document est multi-référentiel : un fichier
      // ordinaire reste identique à ce qu'il était avant la phase 2.
      ...(src.noeuds !== undefined && src.noeuds.length > 0 ? { nd: 0 } : {}),
    },
    camera: src.camera,
    ...(src.noeuds !== undefined && src.noeuds.length > 0 ? { noeuds: src.noeuds } : {}),
    background: src.background,
    theme: src.theme,
    nextOrder: src.nextOrder,
    pointsFnv: (h >>> 0).toString(16),
    layers: src.layers.map((l) => ({ ...l })),
    groups: src.groups.map((g) => ({ ...g })),
    strokes: metas,
    // Pas d'image, pas de clef : un fichier de traits reste identique à l'octet.
    ...(imagesMeta.length === 0 ? {} : { images: imagesMeta }),
    // Absent quand il n'y en a pas : un document sans repère n'écrit pas la
    // clef, exactement comme un trait non groupé n'écrit pas `groupId`.
    ...(src.bookmarks === undefined || src.bookmarks === null ? {} : { bookmarks: src.bookmarks }),
    // Idem pour les guides : pas de guide, pas de clef.
    ...(src.guides === undefined || src.guides === null ? {} : { guides: src.guides }),
    // Idem pour le texte : réglages d'usine, pas de clef.
    ...(src.texte === undefined || src.texte === null ? {} : { texte: src.texte }),
    // Idem pour les métas de la façade : pas d'objet nommé, pas de clef. Elles
    // sont assemblées au-dessus, par la table.
    ...metasFacade,
  }
  let json = new TextEncoder().encode(JSON.stringify(manifeste))
  // Padding à 4 octets : la région binaire doit être alignée pour que la
  // relecture y pose des `Float32Array` en VUE, sans recopie.
  const bourre = (4 - ((ENTETE + json.length) % 4)) % 4
  if (bourre > 0) {
    const j2 = new Uint8Array(json.length + bourre)
    j2.set(json)
    j2.fill(0x20, json.length) // espaces : le JSON reste valide tel quel
    json = j2
  }
  const total = ENTETE + json.length + taillePoints
  const buf = new Uint8Array(total)
  const vue = new DataView(buf.buffer)
  for (let i = 0; i < 8; i++) buf[i] = ENCRE_MAGIE.charCodeAt(i)
  vue.setUint32(8, json.length, true)
  buf.set(json, ENTETE)
  const base = ENTETE + json.length
  for (let i = 0; i < src.strokes.length; i++) {
    const m = metas[i]!
    // Une image n'a rien dans la région (son homographie est au manifeste).
    if (m.forme === 'image') continue
    const p = geometrieSource(src.strokes[i]!)
    buf.set(new Uint8Array(p.buffer, p.byteOffset, p.length * 4), base + m.off)
    const s = src.strokes[i]!
    if (m.forme === undefined && m.opaOff !== undefined && s.forme === undefined && s.opa !== undefined) {
      buf.set(new Uint8Array(s.opa.buffer, s.opa.byteOffset, s.opa.length * 4), base + m.opaOff)
    }
  }
  if (imagesSrc.length === 0) return gzip(buf)
  // EN FLUX : les `Blob` d'origine suivent l'en-tête et les points dans la
  // compression sans jamais être recopiés dans le tas JS (spec § 5.5, A35).
  const parties: BlobPart[] = [buf as BlobPart]
  for (const im of imagesSrc) {
    parties.push(im.octets)
    const bourrage = aligne4(im.octets.size) - im.octets.size
    if (bourrage > 0) parties.push(new Uint8Array(bourrage))
  }
  return gzipFlux(new Blob(parties))
}

/** Arrondi au multiple de 4 supérieur — l'alignement de la région binaire. */
function aligne4(n: number): number {
  return (n + 3) & ~3
}

/** Les flottants qu'un objet range dans la région binaire — un `switch` sur le
 * genre, et le témoin `never` fait rougir tout genre de plus (leçon n°80). */
function geometrieSource(s: EncreSourceObjet): Float32Array {
  switch (s.forme) {
    case undefined:
      return s.points
    case 'aplat':
      return s.anneaux
    case 'image':
      // Rien dans la région (les deux boucles d'écriture l'écartent avant).
      return VIDE_REGION
    default:
      return genreInattendu(s)
  }
}
const VIDE_REGION = new Float32Array(0)

/** Le jumeau de `stripAnneaux` pour une image : les clefs partagées, la même
 * règle des optionnels, l'homographie en tableau JSON (f64 au bit). */
function stripImage(
  s: Omit<EncreImageObjetMeta, 'id' | 'm'> & { m: Float64Array },
): Omit<EncreImageObjetMeta, 'id'> {
  const { order, layerId, groupId, nd, alock, objLock, ox, oy, drawZoom, img, w, h, m: mat, filtre } = s
  const m: Omit<EncreImageObjetMeta, 'id'> = {
    forme: 'image', order, layerId, alock, ox, oy, drawZoom, img, w, h, m: Array.from(mat), filtre,
  }
  if (groupId !== undefined) m.groupId = groupId
  if (nd !== undefined && nd > 0) m.nd = nd
  if (objLock === true) m.objLock = true
  if (s.couleur !== undefined) m.couleur = s.couleur
  if (s.ajustements !== undefined) m.ajustements = s.ajustements
  if (s.plancherVerrou !== undefined) m.plancherVerrou = s.plancherVerrou
  return m
}

function stripPoints(
  s: Omit<EncreTraitMeta, 'off' | 'n' | 'id' | 'opaOff' | 'region'> & { points: Float32Array; opa?: Float32Array; maillons?: EncreMaillon[] },
): Omit<EncreTraitMeta, 'off' | 'n' | 'id'> {
  const { order, layerId, groupId, nd, erase, alock, objLock, ox, oy, drawZoom, brush, color, alpha, locked } = s
  const m: Omit<EncreTraitMeta, 'off' | 'n' | 'id'> = {
    order, layerId, erase, alock, ox, oy, drawZoom, brush, color, alpha, locked,
  }
  // Champs OPTIONNELS : absents du fichier tant qu'ils valent leur défaut, comme
  // sur le disque IndexedDB. Un document sans groupe ni verrou n'en paie rien.
  if (groupId !== undefined) m.groupId = groupId
  // LE NŒUD (T3), au MÊME régime : absent ⇒ racine. Sans cette ligne, la clef
  // que `documentPourEncre` fournit déjà tombait ICI, en silence — le fichier
  // rangeait tous les traits à la racine et le manifeste annonçait des `noeuds`
  // dont plus aucun trait ne se réclamait. Un document racine (le cas de tous
  // les jours) sort à l'octet près comme avant.
  if (nd !== undefined && nd > 0) m.nd = nd
  if (objLock === true) m.objLock = true
  // Le PLANCHER d'une bande (A40), au même régime : absent tant qu'il n'est pas posé.
  if (s.plancher !== undefined) m.plancher = s.plancher
  // Le PLANCHER DE VERROU (A62), au même régime.
  if (s.plancherVerrou !== undefined) m.plancherVerrou = s.plancherVerrou
  // La CHAÎNE DE RÉGIONS (coupe exacte, tranche 2), au même régime.
  if (s.maillons !== undefined) m.region = s.maillons.map((x) => ({ poly: Array.from(x.poly), dedans: x.dedans }))
  return m
}

/** Le jumeau de `stripPoints` pour un aplat — mêmes clefs partagées, même règle
 * des optionnels ; les débuts d'anneaux passent en tableau JSON (quelques
 * entiers), la géométrie reste dans la région binaire. */
function stripAnneaux(
  s: Omit<EncreAplatMeta, 'off' | 'n' | 'id' | 'debuts'> & { anneaux: Float32Array; debuts: Uint32Array },
): Omit<EncreAplatMeta, 'off' | 'n' | 'id'> {
  const { order, layerId, groupId, nd, alock, objLock, ox, oy, drawZoom, color, debuts, peinture } = s
  const m: Omit<EncreAplatMeta, 'off' | 'n' | 'id'> = {
    forme: 'aplat', order, layerId, alock, ox, oy, drawZoom, color,
    debuts: Array.from(debuts), peinture: { ...peinture },
  }
  if (groupId !== undefined) m.groupId = groupId
  if (nd !== undefined && nd > 0) m.nd = nd
  if (objLock === true) m.objLock = true
  if (s.plancherVerrou !== undefined) m.plancherVerrou = s.plancherVerrou
  return m
}

// ----------------------------------------------------------------- lecture

const BLENDS: BlendKind[] = [
  'normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn',
  'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity',
  'add', 'subtract', 'divide', 'linear-burn', 'linear-light', 'vivid-light', 'pin-light',
  'hard-mix', 'darker-color', 'lighter-color',
]

const nombre = (v: unknown, defaut: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : defaut
const entier = (v: unknown, defaut: number): number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : defaut
const booleen = (v: unknown): boolean => v === true
const hexa = (v: unknown, defaut: string): string =>
  typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : defaut

/**
 * Lit et VALIDE. Les mêmes gardes que la migration de la persistance (leçon
 * n°80) : champ par champ, bornes du modèle, un champ douteux est NOMMÉ puis
 * remplacé par son usine — jamais fatal. Ce qui est fatal, en revanche, c'est
 * ce qui rendrait le document faux sans qu'on puisse le dire : gzip invalide,
 * magie absente, fichier tronqué, JSON illisible, version future.
 *
 * Ne touche à RIEN : elle rend une structure. C'est l'appelant qui décide de
 * remplacer le document — et il ne le fait qu'après avoir obtenu cette
 * structure, ce qui garantit qu'un fichier refusé laisse le document intact.
 */
export async function lireEncre(donnees: Uint8Array | ArrayBuffer): Promise<EncreDoc> {
  const brut = donnees instanceof Uint8Array ? donnees : new Uint8Array(donnees)
  const buf = await gunzip(brut)
  if (buf.length < ENTETE) {
    throw new EncreErreur('tronque', 'Fichier .encre tronqué : il ne contient même pas son en-tête.')
  }
  let magie = ''
  for (let i = 0; i < 8; i++) magie += String.fromCharCode(buf[i]!)
  if (magie !== ENCRE_MAGIE) {
    throw new EncreErreur('magie', `Ce n'est pas un fichier .encre (signature « ${citer(magie)} » au lieu de « ${ENCRE_MAGIE} »).`)
  }
  const vue = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  const lenJson = vue.getUint32(8, true)
  if (ENTETE + lenJson > buf.length) {
    throw new EncreErreur('tronque', `Fichier .encre tronqué : le manifeste annonce ${lenJson} octets, il n'en reste que ${buf.length - ENTETE}.`)
  }
  let m: Record<string, unknown>
  try {
    m = JSON.parse(new TextDecoder().decode(buf.subarray(ENTETE, ENTETE + lenJson))) as Record<string, unknown>
  } catch {
    throw new EncreErreur('json', 'Manifeste .encre illisible : le JSON est corrompu.')
  }
  if (m.format !== 'encre') {
    throw new EncreErreur('schema', `Ce fichier annonce le format « ${citer(m.format)} », pas « encre ».`)
  }
  const version = entier(m.version, 0)
  if (version > ENCRE_VERSION) {
    throw new EncreErreur('version', `Ce fichier a été écrit par une version plus récente (format v${version}, cette application lit jusqu'à v${ENCRE_VERSION}). Mettez l'application à jour.`)
  }
  const avertissements: string[] = []
  const noter = (msg: string): void => {
    // A67 : un message ne recopie jamais une chaîne du fichier en entier (les
    // citations passent par `citer`) — la borne de longueur est le filet.
    if (avertissements.length < 12) avertissements.push(msg.length <= MESSAGE_MAX || sabotageCiter.sansBorne ? msg : `${couper(msg, MESSAGE_MAX)}…`)
    else if (avertissements.length === 12) avertissements.push('… (autres avertissements omis)')
  }
  // Champs du manifeste qu'on ne connaît pas : NOMMÉS, jamais fatals — c'est ce
  // qui permettra à une v2 d'ajouter une clef sans casser cette version-ci.
  const CONNUS = new Set<string>([
    'format', 'version', 'app', 'build', 'date', 'layout', 'corbeille', 'origine',
    'camera', 'background', 'theme', 'nextOrder', 'pointsFnv', 'layers', 'groups', 'strokes',
    'bookmarks', 'guides', 'texte', 'noeuds', 'images',
    // Les métas de la façade viennent de la TABLE (constat I4) : sans ça, une
    // cinquième clef écrite par l'écrivain d'à côté se serait fait annoncer
    // « champ de manifeste inconnu » par le lecteur du même fichier.
    ...CLES_META_API,
  ])
  for (const k of Object.keys(m)) if (!CONNUS.has(k)) noter(`champ de manifeste inconnu, ignoré : « ${citer(k)} »`)

  const base = ENTETE + lenJson
  /**
   * DEUX CHAMPS SONT STRUCTURELS, et leur absence est FATALE — pas un
   * avertissement. La règle de la leçon n°80 (« un champ douteux est nommé puis
   * remplacé par son usine, jamais fatal ») vaut pour les champs PÉRIPHÉRIQUES,
   * ceux dont l'usine a un sens. `strokes` et `layers` n'en ont pas : leur
   * « usine » serait un document VIDE, et un import qui remplace viderait alors
   * le travail de l'utilisateur sur la foi d'un manifeste abîmé.
   *
   * Mesuré avant ce durcissement : un manifeste privé de `strokes` était accepté
   * avec un simple avertissement et ramenait le document à 0 trait. Un fichier
   * malformé ne doit pas pouvoir faire ce qu'aucune commande ne fait.
   *
   * Une liste VIDE, elle, reste parfaitement licite : c'est un document vide,
   * et c'est différent d'un document dont on ignore le contenu.
   */
  if (!Array.isArray(m.strokes)) {
    throw new EncreErreur('schema', "Manifeste .encre incomplet : la liste « strokes » est absente. Refusé plutôt que lu comme un document vide.")
  }
  if (!Array.isArray(m.layers)) {
    throw new EncreErreur('schema', "Manifeste .encre incomplet : la liste « layers » est absente. Refusé plutôt que lu comme un document vide.")
  }
  /**
   * UN GENRE INCONNU REFUSE LE FICHIER (pot de peinture, T2) — un objet qu'on ne
   * sait pas lire n'est ni lu comme un trait ni sauté : sauté, il disparaîtrait
   * au premier enregistrement, en silence. C'est un fichier d'une version plus
   * récente, et on le dit comme la version du conteneur le dit.
   *
   * ⚠️ AVANT L'EMPREINTE, et c'est voulu : un format plus récent peut ranger
   * après les points une région que ce lecteur ne connaît pas (les originaux
   * d'images, `calque-image/spec.md` § 5.5) — l'empreinte y crierait
   * « corrompu », ce qui serait faux et ne dirait pas quoi faire.
   */
  for (const brutObjet of m.strokes as unknown[]) {
    if (brutObjet === null || typeof brutObjet !== 'object') continue
    const r = brutObjet as Record<string, unknown>
    if (!formeConnue(r.forme)) {
      throw new EncreErreur('version', `Ce fichier contient un objet de genre « ${citer(r.forme)} » que cette application ne sait pas lire : il a été écrit par une version plus récente. Mettez l'application à jour.`)
    }
    if (r.forme === 'aplat') {
      const p = r.peinture as Record<string, unknown> | null | undefined
      const genre = p !== null && typeof p === 'object' ? p.genre : undefined
      if (!genrePeintureConnu(genre)) {
        throw new EncreErreur('version', `Ce fichier contient un aplat à peinture « ${citer(genre)} » que cette application ne sait pas lire : il a été écrit par une version plus récente. Mettez l'application à jour.`)
      }
      // Un DÉGRADÉ d'une version plus récente (une forme, une étendue… que ce
      // build ne connaît pas, plus d'arrêts que son plafond) : même refus — lu
      // comme une corruption, il serait réécrit UNI et perdu (garde G0).
      if (genre === 'degrade' && degradeDuFutur(p)) {
        throw new EncreErreur('version', `Ce fichier contient un dégradé que cette application ne sait pas lire : il a été écrit par une version plus récente. Mettez l'application à jour.`)
      }
    }
  }
  /**
   * OÙ FINISSENT LES POINTS (calque-image T1) : au premier original d'image, dont
   * la région suit. Sans image, à la fin du fichier — exactement comme avant.
   * Un `off` d'image qui mentirait vers l'intérieur des points raccourcirait la
   * région hachée : l'empreinte tomberait, le fichier serait refusé — le défaut
   * va du côté du refus, jamais de la géométrie en charpie.
   */
  const brutImages = Array.isArray(m.images) ? (m.images as unknown[]) : []
  let finPoints = buf.length
  for (const bi of brutImages) {
    const off = entier((bi as Record<string, unknown> | null)?.off, -1)
    if (off >= 0 && base + off < finPoints) finPoints = base + off
  }
  // EMPREINTE DE LA RÉGION BINAIRE : le gzip ne garantit que le transport.
  // Absente (fichier d'une version qui ne l'écrivait pas) → on n'invente pas de
  // refus ; présente et fausse → la géométrie est abîmée, et un filet qui rend
  // des traits en charpie est pire qu'un filet qui refuse.
  if (typeof m.pointsFnv === 'string') {
    const reel = empreinteBinaire(buf, base, finPoints)
    if (reel !== m.pointsFnv) {
      throw new EncreErreur('corrompu', `Fichier .encre corrompu : les points ne correspondent pas à leur empreinte (${reel} au lieu de ${citer(m.pointsFnv)}). Le fichier est lisible mais son dessin est abîmé — utilisez une autre copie.`)
    }
  } else {
    noter("empreinte des points absente du manifeste — la géométrie n'a pas pu être vérifiée")
  }
  const brutStrokes = m.strokes as Record<string, unknown>[]
  const strokes: EncreDoc['strokes'] = []
  for (let i = 0; i < brutStrokes.length; i++) {
    const r = brutStrokes[i]!
    // UN APLAT (T2) — sa propre relecture, puis le trait suivant. Le genre a déjà
    // été jugé connu plus haut ; ici, sa GÉOMÉTRIE : illisible, il est NOMMÉ et
    // ignoré, comme un trait aux points hors du fichier (leçon n°80).
    // UNE IMAGE (calque-image T2) — sa propre relecture : homographie f64 au bit
    // depuis le manifeste, la règle du module pur ; illisible, NOMMÉE et ignorée.
    if (r.forme === 'image') {
      const im = lireImageObjet(r, i, noter)
      if (im !== null) strokes.push({ ...im, id: strokes.length })
      continue
    }
    if (r.forme === 'aplat') {
      const a = lireAplat(r, i, buf, base, finPoints, noter)
      if (a !== null) strokes.push({ ...a, id: strokes.length })
      continue
    }
    const off = entier(r.off, -1)
    const n = entier(r.n, -1)
    // `off % 4` avec les autres, et pas laissé au constructeur : un décalage non
    // aligné fait jeter `new Float32Array(buffer, …)` par une RangeError du
    // moteur JS — sûr, mais muet et en anglais, là où ses trois voisins disent
    // « trait ignoré » et laissent le reste du document se charger. Un même
    // défaut mérite un même traitement, sinon la robustesse dépend de quel
    // champ est abîmé.
    if (off < 0 || off % 4 !== 0 || n < 0 || n % 3 !== 0 || base + off + n * 4 > finPoints) {
      noter(`trait #${i} : points hors du fichier ou mal alignés (off=${citer(r.off)}, n=${citer(r.n)}) — trait ignoré`)
      continue
    }
    const br = r.brush as Record<string, unknown> | undefined
    if (!br || typeof br !== 'object' || typeof br.size !== 'number') {
      noter(`trait #${i} : brosse absente ou invalide — trait ignoré`)
      continue
    }
    // TRAIT DOUX (moteur de brosses, D1) : `couverture` illisible → le champ
    // est RETIRÉ et NOMMÉ, le reste de la brosse passe entier (cf. ci-dessous) ;
    // le trait se lit comme un ruban. `addStroke` refait le même contrôle pour
    // les autres entrées (disque, façade) — un seul prédicat, `couvertureLisible`.
    let brosse = br
    if ('couverture' in br && br.couverture !== undefined && !couvertureLisible(br.couverture)) {
      noter(`trait #${i} : couverture illisible (${citer(br.couverture)}) — champ retiré, trait lu comme un ruban`)
      const { couverture: _retiree, ...reste } = br
      brosse = reste
    }
    // CANAL D'OPACITÉ (D2) : un flottant par point, en VUE comme les points.
    // Mal placé ou mal aligné → écarté et NOMMÉ, le trait passe à opacité pleine
    // (jamais une exception, jamais une opacité décalée d'un point) ; ses
    // VALEURS se vérifient à la naissance du trait (`addStroke`, un seul prédicat).
    let opa: Float32Array | undefined
    if (r.opaOff !== undefined) {
      const oo = entier(r.opaOff, -1)
      if (oo < 0 || oo % 4 !== 0 || base + oo + (n / 3) * 4 > finPoints) {
        noter(`trait #${i} : canal d'opacité hors du fichier ou mal aligné (opaOff=${citer(r.opaOff)}) — canal ignoré, trait lu à opacité pleine`)
      } else {
        opa = new Float32Array(buf.buffer, buf.byteOffset + base + oo, n / 3)
      }
    }
    // LA CHAÎNE DE RÉGIONS (coupe exacte, tranche 2). Illisible, le FICHIER est
    // refusé (R9, « refuser plutôt que perdre » — la base, elle, PRÉSERVE un tel
    // enregistrement) : relu sans elle, le morceau montrerait son trait ENTIER (n°48),
    // et l'écarter perdrait son encre en silence. Un trait (pas une bande) seulement.
    let maillons: EncreMaillon[] | undefined
    if (r.region !== undefined) {
      maillons = maillonsLus(r.region)
      if (maillons === undefined || booleen(r.erase)) {
        throw new EncreErreur('corrompu', `Ce fichier porte un morceau de coupe exacte illisible (trait #${i}) — import refusé : relu sans sa région, il montrerait son trait entier.`)
      }
    }
    // LE PLANCHER d'une bande (A40) : un nombre fini ≥ 0, sur une bande — sinon
    // écarté et NOMMÉ, la bande mord alors tout son calque (comme tracée là).
    let plancher: number | undefined
    if (r.plancher !== undefined) {
      const p = r.plancher
      if (typeof p === 'number' && Number.isFinite(p) && p >= 0 && booleen(r.erase)) plancher = p
      else noter(`trait #${i} : plancher illisible (${citer(p)}) — ignoré, la bande mord tout son calque`)
    }
    strokes.push({
      id: strokes.length,
      order: nombre(r.order, strokes.length),
      layerId: entier(r.layerId, 0),
      ...(entier(r.groupId, -1) >= 0 ? { groupId: entier(r.groupId, 0) } : {}),
      /**
       * LE NŒUD (T3) — TRANSPORTÉ, pas jugé. `ndValide` écarte ici ce qui n'est
       * pas un entier positif (une chaîne `"1"` survit à un champ déclaré
       * `number` et irait dans un index fantôme) ; c'est `ndRestaure`, chez
       * l'appelant, qui sait si le nœud EXISTE dans la table du document — lui
       * seul la tient, et lui seul compte les rabattus. Valider deux fois
       * l'existence ici ferait diverger deux verdicts au premier correctif.
       */
      ...(ndValide(r.nd) > 0 ? { nd: ndValide(r.nd) } : {}),
      erase: booleen(r.erase),
      alock: booleen(r.alock),
      ...(r.objLock === true ? { objLock: true as const } : {}),
      ox: nombre(r.ox, 0),
      oy: nombre(r.oy, 0),
      drawZoom: nombre(r.drawZoom, 1) || 1,
      /**
       * LA BROSSE PASSE ENTIÈRE, ET DOIT LE RESTER. Tous ses voisins ici sont
       * validés champ par champ avec repli d'usine (leçon n°80) ; elle, non — et
       * c'est ce qui la sauve. `capStart`/`capEnd` y sont OPTIONNELS et la
       * convention de lecture est `!== false` (`tessellate.ts`) : un champ qu'un
       * validateur zélé oublierait de recopier revient donc à `undefined`, donc
       * à un embout ROND. Un document déjà enregistré perdrait ses coupes nettes
       * AU RECHARGEMENT, en silence — exactement le défaut d'« ARRONDI » que
       * Reda a vu le 2026-08-02, mais ressuscité par la porte de la relecture.
       * Valider cette structure = énumérer TOUS ses champs, embouts compris.
       */
      brush: brosse as unknown as BrushOptions,
      color: hexa(r.color, '#1c1c1e'),
      alpha: Math.min(1, Math.max(0, nombre(r.alpha, 1))),
      locked: booleen(r.locked),
      off,
      n,
      // VUE sur le tampon, pas une copie : c'est l'alignement à 4 qui le permet.
      points: new Float32Array(buf.buffer, buf.byteOffset + base + off, n),
      ...(opa !== undefined ? { opaOff: entier(r.opaOff, 0), opa } : {}),
      ...(plancher !== undefined ? { plancher } : {}),
      ...plancherVerrouLu(r, `trait #${i}`, noter),
      ...(maillons !== undefined ? { maillons } : {}),
    })
  }

  const brutLayers = Array.isArray(m.layers) ? (m.layers as Record<string, unknown>[]) : []
  const layers: LayerRec[] = []
  for (let i = 0; i < brutLayers.length; i++) {
    const r = brutLayers[i]!
    const id = entier(r.id, -1)
    if (id < 0) {
      noter(`calque #${i} : identifiant invalide — calque ignoré`)
      continue
    }
    let blend = r.blend as BlendKind
    if (!BLENDS.includes(blend)) {
      if (r.blend !== undefined) noter(`calque #${i} : mode de fusion inconnu « ${citer(r.blend)} » — ramené à Normal`)
      blend = 'normal'
    }
    // A67 : un nom RANGÉ est borné (`NOM_MAX`), et la troncature est dite.
    let name = typeof r.name === 'string' && r.name.length > 0 ? r.name : `Calque ${id + 1}`
    const nomCourt = nomBorne(name)
    if (nomCourt !== null) {
      noter(`calque #${i} : nom de ${name.length.toLocaleString('fr-FR')} caractères — tronqué à ${nomCourt.length}`)
      name = nomCourt
    }
    const rec: LayerRec = {
      id,
      name,
      visible: r.visible !== false,
      opacity: Math.min(1, Math.max(0, nombre(r.opacity, 1))),
      blend,
    }
    if (r.alphaLock === true) rec.alphaLock = true
    if (r.assisted === true) rec.assisted = true
    // ColorDrop T7 : le calque de référence — relu champ par champ, comme les
    // autres (leçon n°80 : écrit avec le `LayerRec` entier, jamais relu sinon)
    // — et UN SEUL : un fichier qui en porte deux garde le premier, et le dit
    if (r.encrage === true) {
      if (layers.some((l) => l.encrage === true)) noter(`calque #${i} : second calque de référence — ôté (un seul par document)`)
      else rec.encrage = true
    }
    if (r.locked === true) rec.locked = true
    if (r.clip === true) rec.clip = true
    // LE PLANCHER D'ÉCRÊTAGE (A62 B7) : écrit avec le `LayerRec` entier, relu ici
    // champ par champ (leçon n°80) — deux nombres FINIS, `p` > 0, sinon écarté.
    const cp = r.clipPlancher as { base?: unknown; p?: unknown } | undefined
    if (cp !== undefined && cp !== null && typeof cp === 'object') {
      if (Number.isInteger(cp.base) && Number.isFinite(cp.p) && (cp.p as number) > 0) rec.clipPlancher = { base: cp.base as number, p: cp.p as number }
      else noter(`calque #${i} : plancher d’écrêtage illisible — écarté, le masque lit toute sa base`)
    }
    // FLOU (vague 9, T5). L'ÉCRITURE l'emportait déjà — elle étale le `LayerRec`
    // entier (l.289) — mais la LECTURE énumère ses champs à la main : sans cette
    // ligne, un `.encre` exporté d'un document flouté serait réimporté net, en
    // silence. C'est la leçon n°80 mot pour mot (un réglage écrit et jamais
    // relu), et la moitié qui manque n'est jamais celle qu'on regarde.
    // Borné à la course du curseur : un fichier qui annoncerait 10 000 ferait
    // descendre la pyramide jusqu'à sa saturation pour un écran uni.
    if (Number.isFinite(r.flou) && (r.flou as number) > 0) {
      rec.flou = Math.min(60, r.flou as number)
    }
    /**
     * LA CARTE D'EFFETS (T6). Relue passe par passe, et chaque valeur BORNÉE :
     * un fichier n'est pas une source de confiance. On garde les nombres FINIS
     * uniquement — un `NaN` traverserait tout le pipeline jusqu'au shader, où il
     * ne se voit qu'à l'écran noir. Les LONGUEURS monde (A34) ne sont bornées
     * qu'à zéro : leur valeur légitime dépend du zoom où elles ont été réglées,
     * et un rayon démesuré ne coûte rien de plus — la pyramide SATURE (`fx.ts`,
     * `NIVEAUX_MAX`), elle ne s'emballe pas.
     */
    if (r.fx !== null && typeof r.fx === 'object') {
      const carte: Record<string, Record<string, number>> = {}
      for (const [passe, brut] of Object.entries(r.fx as Record<string, unknown>)) {
        if (brut === null || typeof brut !== 'object') continue
        const reglage: Record<string, number> = {}
        for (const [k, v] of Object.entries(brut as Record<string, unknown>)) {
          if (typeof v === 'number' && Number.isFinite(v)) {
            // Une LONGUEUR monde (rayon, course, étalement) n'a pas de borne
            // haute que le fichier connaisse (A34) : réglée en px, elle vaut
            // 600 u posée à ×0,1. La borne ±360 la ramenait en silence à 360,
            // donc −40 % à l'aller-retour. Seul le signe se garde : une
            // longueur n'est pas négative.
            reglage[k] = fxEstLongueur(passe, k) ? Math.max(0, v) : Math.max(-360, Math.min(360, v))
          }
        }
        if (Object.keys(reglage).length > 0) carte[passe] = reglage
      }
      if (Object.keys(carte).length > 0) rec.fx = carte
    }
    /**
     * LE MASQUE (T9). Relu comme la carte, et BORNÉ : un fichier n'est pas une
     * source de confiance. Les points hors du fini sont écartés — un NaN
     * traverserait jusqu'au rasterizer, où il ne se voit qu'à l'écran vide.
     *
     * ⚠️ ON ÉCARTE DES POINTS, PAS DES NOMBRES, et c'est un correctif. `pts` est
     * une suite `x, y, x, y…` : filtrer valeur par valeur retirait UNE
     * coordonnée et décalait toutes les suivantes — l'abscisse du point d'après
     * devenait son ordonnée, et une longueur IMPAIRE laissait un dernier point
     * dont l'ordonnée valait `undefined`, donc le NaN que ce garde prétend
     * fermer, reparu à sa sortie. Le couple entier tombe : la longueur reste
     * paire par construction, et les points survivants gardent leur géométrie.
     */
    if (Array.isArray(r.fxMasque)) {
      const traits: MasqueTrait[] = []
      for (const brut of r.fxMasque as Record<string, unknown>[]) {
        if (brut === null || typeof brut !== 'object' || !Array.isArray(brut.pts)) continue
        const bruts = brut.pts as unknown[]
        const pts: number[] = []
        for (let i = 0; i + 1 < bruts.length; i += 2) {
          const x = bruts[i]
          const y = bruts[i + 1]
          if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) continue
          pts.push(x, y)
        }
        if (pts.length < 2) continue
        const t: MasqueTrait = { pts, r: Math.max(0.01, Math.min(10000, Number(brut.r) || 1)) }
        if (brut.retrait === true) t.retrait = true
        traits.push(t)
      }
      if (traits.length > 0) rec.fxMasque = traits
      if (r.fxMasqueInverse === true) rec.fxMasqueInverse = true
    }
    // Un `.encre` de la T5 (champ `flou` seul) se replie dans la carte ici, par
    // la MÊME fonction que le disque et l'undo — jamais une seconde migration.
    migrerFx(rec)
    if (entier(r.groupId, -1) >= 0) rec.groupId = entier(r.groupId, 0)
    layers.push(rec)
  }
  if (layers.length === 0) {
    noter('aucun calque lisible — un calque par défaut est créé')
    layers.push({ id: 0, name: 'Calque 1', visible: true, opacity: 1, blend: 'normal' })
  }
  // Un trait qui désigne un calque absent irait au calque du bas côté moteur ;
  // on le DIT ici, une fois, plutôt que de le laisser découvrir à l'écran.
  const idsCalques = new Set(layers.map((l) => l.id))
  const orphelins = strokes.filter((s) => !idsCalques.has(s.layerId)).length
  if (orphelins > 0) noter(`${orphelins} traits désignent un calque absent — ils iront au calque du bas`)

  const brutGroups = Array.isArray(m.groups) ? (m.groups as Record<string, unknown>[]) : []
  const groups: LayerGroup[] = []
  for (const r of brutGroups) {
    const id = entier(r.id, -1)
    if (id < 0) continue
    let name = typeof r.name === 'string' && r.name.length > 0 ? r.name : `Groupe ${id}`
    const nomCourt = nomBorne(name)
    if (nomCourt !== null) {
      noter(`groupe ${id} : nom de ${name.length.toLocaleString('fr-FR')} caractères — tronqué à ${nomCourt.length}`)
      name = nomCourt
    }
    groups.push({
      id,
      name,
      visible: r.visible !== false,
      collapsed: r.collapsed === true,
    })
  }

  /**
   * LES ORIGINAUX D'IMAGES (calque-image T1) — chacun RE-HACHÉ (SHA-256) et
   * comparé à son empreinte : faux, hors du fichier ou illisible, il est dit
   * « manquant » et NOMMÉ (`imagesManquantes`, et la ligne d'avertissement), et
   * le reste du document se relit (Q12). Jamais rendu sous une empreinte qui
   * n'est pas la sienne : le magasin le rangerait sous une clef fausse.
   */
  const images: EncreImageLue[] = []
  const imagesManquantes: EncreDoc['imagesManquantes'] = []
  const imagesVues = new Set<string>()
  for (let i = 0; i < brutImages.length; i++) {
    const r = (brutImages[i] ?? {}) as Record<string, unknown>
    let nom = typeof r.nom === 'string' && r.nom.length > 0 ? r.nom : `image #${i}`
    const nomCourt = nomBorne(nom)
    if (nomCourt !== null) {
      noter(`image #${i} : nom de ${nom.length.toLocaleString('fr-FR')} caractères — tronqué à ${nomCourt.length}`)
      nom = nomCourt
    }
    const manque = (img: string, raison: string): void => {
      imagesManquantes.push({ img, nom, raison })
      noter(`image « ${citer(nom)} » MANQUANTE : ${raison} — le reste du document est relu`)
    }
    const img = typeof r.img === 'string' && FORME_EMPREINTE.test(r.img) ? r.img : null
    if (img === null) {
      manque(citer(r.img ?? ''), 'empreinte absente ou illisible')
      continue
    }
    if (imagesVues.has(img)) {
      noter(`image « ${citer(nom)} » : original en double dans le manifeste — ignoré`)
      continue
    }
    const off = entier(r.off, -1)
    const n = entier(r.n, -1)
    const w = entier(r.w, 0)
    const h = entier(r.h, 0)
    if (off < 0 || off % 4 !== 0 || n < 0 || base + off < finPoints || base + off + n > buf.length) {
      manque(img, `octets hors du fichier (off=${citer(r.off)}, n=${citer(r.n)})`)
      continue
    }
    if (w === 0 || h === 0) {
      manque(img, `dimensions illisibles (${citer(r.w)} × ${citer(r.h)})`)
      continue
    }
    if (!empreinteDisponible()) {
      manque(img, 'empreinte invérifiable hors d’une adresse sûre (https ou localhost)')
      continue
    }
    const octets = buf.subarray(base + off, base + off + n)
    const reelle = await empreinteOctets(octets)
    if (reelle !== img) {
      manque(img, 'empreinte fausse : les octets ne sont plus ceux de l’original')
      continue
    }
    imagesVues.add(img)
    const orientation = entier(r.orientation, 1)
    images.push({
      img,
      type: typeof r.type === 'string' ? r.type : '',
      w,
      h,
      orientation: orientation >= 1 && orientation <= 8 ? orientation : 1,
      opaque: r.opaque === true,
      nom,
      // Absentes ou illisibles → aucune famille : le magasin le GARDERA à vie
      // (jamais purgeable) plutôt que de deviner qui le désigne.
      usages: Array.isArray(r.usages) ? (r.usages as unknown[]).filter((u): u is string => typeof u === 'string') : [],
      off,
      n,
      octets,
    })
  }

  // UNE IMAGE DONT L'ORIGINAL N'EST PAS RENDU (calque-image T2) — absent du
  // fichier, ou déjà dit faux ci-dessus : l'OBJET reste (sa place, sa
  // transformation : la « photo manquante » de T3), et il est NOMMÉ une fois par
  // empreinte. Jamais jeté (leçon n°80).
  for (const s of strokes) {
    if (s.forme !== 'image' || imagesVues.has(s.img)) continue
    if (imagesManquantes.some((x) => x.img === s.img)) continue
    imagesManquantes.push({ img: s.img, nom: `image #${s.id}`, raison: 'original absent du fichier' })
    noter(`image #${s.id} : son original n’est pas dans le fichier — l’objet est gardé, « photo manquante »`)
  }

  const cam = (m.camera ?? {}) as Record<string, unknown>
  const bg = (m.background ?? {}) as Record<string, unknown>
  let maxOrder = 0
  for (const s of strokes) if (s.order + 1 > maxOrder) maxOrder = s.order + 1
  /**
   * LES MÉTAS DE LA FAÇADE, DÉRIVÉES DE LA TABLE À LA RELECTURE AUSSI (I4) — et
   * la règle est exactement celle des quatre `spread` d'avant : absent → absent,
   * jamais `null`. « Pas de clef » (fichier écrit avant ce bloc) et « la valeur
   * est vide » sont deux faits différents, et c'est `remplacerDocument` qui les
   * distingue — le premier EFFACE la méta, le second la remplace.
   */
  const metasLues: Partial<Record<CleMetaApi, unknown>> = {}
  for (const cle of CLES_META_API) {
    if (m[cle] !== undefined) metasLues[cle] = m[cle]
  }
  const manifeste: EncreManifeste = {
    format: 'encre',
    version,
    app: typeof m.app === 'string' ? m.app : '?',
    build: typeof m.build === 'string' ? m.build : '?',
    date: typeof m.date === 'string' ? m.date : '',
    layout: typeof m.layout === 'string' ? m.layout : '',
    corbeille: 'exclue',
    origine: (m.origine ?? { convention: '?', note: '', bbox: null }) as EncreManifeste['origine'],
    camera: {
      x: nombre(cam.x, 0),
      y: nombre(cam.y, 0),
      zoom: nombre(cam.zoom, 1) || 1,
      angle: nombre(cam.angle, 0),
      /**
       * LE NŒUD DE LA POSE — absent ⇒ racine. Depuis T5b, l'écrivain
       * (`documentPourEncre`) exporte la pose LOCALE et son `nd` (omis quand
       * la caméra est à la racine ou sur un nœud provisoire) : les `x/y/zoom`
       * de ce manifeste sont en unités de `nd` quand il est présent.
       *
       * Il traverse jusqu'à `remplacerDocument`, qui DÉCIDE : nd connu de la
       * table du fichier → restauration dans l'étage ; inconnu → l'origine,
       * annoncée — jamais une pose locale posée en racine (2^32 fois trop
       * loin par étage, un document parfaitement chargé qui paraît vide).
       */
      ...(ndValide(cam.nd) > 0 ? { nd: ndValide(cam.nd) } : {}),
    },
    /**
     * LA TABLE DES NŒUDS (T3) — reportée TELLE QUELLE, comme les repères et les
     * guides : sa validation entrée par entrée vit dans `TableNoeuds.charger`,
     * avec le modèle qu'elle protège (et `noeudsSelfTest` la garde). Seule la
     * forme est vérifiée ici, parce que `charger` attend un tableau.
     *
     * Absent → absent, jamais `[]` : « pas de clef » (fichier d'avant la
     * phase 2) et « zéro nœud » sont deux faits différents.
     */
    ...(Array.isArray(m.noeuds) ? { noeuds: m.noeuds as EncreManifeste['noeuds'] } : {}),
    background: { color: hexa(bg.color, '#f7f5f0'), visible: bg.visible !== false },
    theme: typeof m.theme === 'string' ? m.theme : null,
    // Le compteur d'ordre du document ne se re-dérive JAMAIS à la baisse : un
    // `nextOrder` inférieur au plus grand ordre lu ferait poser le prochain
    // trait AU MILIEU de la pile (le contrat du moteur-ordre, § persist.ts).
    nextOrder: Math.max(entier(m.nextOrder, 0), maxOrder),
    pointsFnv: typeof m.pointsFnv === 'string' ? m.pointsFnv : '',
    layers,
    groups,
    // Reporté TEL QUEL : la validation vit dans `reperes.ts`, avec le modèle
    // qu'elle protège. Absent → absent (et non `[]` : « pas de clef » et « zéro
    // repère » sont deux faits différents, le premier étant celui d'un fichier
    // écrit avant la 7.5).
    ...(m.bookmarks === undefined ? {} : { bookmarks: m.bookmarks }),
    // Reporté TEL QUEL, comme les repères : la validation vit dans `guides.ts`.
    ...(m.guides === undefined ? {} : { guides: m.guides }),
    // Idem pour les réglages de texte : `texte.ts` valide.
    ...(m.texte === undefined ? {} : { texte: m.texte }),
    // Idem pour les métas de la façade : assemblées au-dessus, par la table.
    ...metasLues,
    // Le manifeste RENDU ne porte que les métadonnées : les points vivent dans
    // `doc.strokes`, en vue sur le tampon. Deux structures, un seul tableau
    // d'octets — recopier les points ici doublerait la mémoire du document lu.
    strokes: strokes.map(metaSeule),
    // Les originaux VÉRIFIÉS, sans leurs octets (en vue dans `doc.images`) ;
    // absent → absent, comme les repères.
    ...(Array.isArray(m.images) ? { images: images.map(({ octets: _o, ...meta }) => meta) } : {}),
  }
  return { manifeste, strokes, avertissements, images, imagesManquantes }
}

/** Les métadonnées d'un objet relu, sans sa géométrie (en vue sur le tampon). */
function metaSeule(s: EncreDocObjet): EncreStrokeMeta {
  switch (s.forme) {
    case undefined: {
      // Le canal d'opacité (D2) est une géométrie comme les points : hors du manifeste rendu.
      const { points: _p, opa: _o, ...meta } = s
      return meta
    }
    case 'aplat': {
      const { anneaux: _a, debutsAnneaux: _d, ...meta } = s
      return meta
    }
    case 'image':
      // L'homographie EST une métadonnée (au manifeste) : rendue en tableau.
      return { ...s, m: Array.from(s.m) }
    default:
      return genreInattendu(s)
  }
}

/**
 * LE PLANCHER DE VERROU relu (A62) — un nombre fini dans [0, order de l'objet], sur
 * un objet sous Alpha Lock qui n'est pas une gomme ; sinon écarté et NOMMÉ : l'objet peint alors sur
 * tout son calque, comme posé là (leçon n°80). Une aide pour les trois genres.
 */
/** Une chaîne de régions relue : au moins un maillon, chacun un contour d'au moins
 * trois sommets finis (paires) et un côté booléen — sinon `undefined`. */
function maillonsLus(v: unknown): EncreMaillon[] | undefined {
  if (!Array.isArray(v) || v.length === 0) return undefined
  const out: EncreMaillon[] = []
  for (const m of v) {
    const poly = (m as { poly?: unknown } | null)?.poly
    const dedans = (m as { dedans?: unknown } | null)?.dedans
    if (!Array.isArray(poly) || poly.length < 6 || poly.length % 2 !== 0 || typeof dedans !== 'boolean') return undefined
    if (!poly.every((x) => typeof x === 'number' && Number.isFinite(x))) return undefined
    out.push({ poly: Float32Array.from(poly as number[]), dedans })
  }
  return out
}

function plancherVerrouLu(r: Record<string, unknown>, quoi: string, noter: (msg: string) => void): { plancherVerrou?: number } {
  if (r.plancherVerrou === undefined) return {}
  const p = r.plancherVerrou
  // Au plus l'`order` de l'objet : un plancher au-dessus de lui (fichier hostile)
  // ouvrirait une ère pour rien (cf. `poserPlancherVerrou`).
  const order = typeof r.order === 'number' ? r.order : -1
  if (typeof p === 'number' && Number.isFinite(p) && p >= 0 && p <= order && booleen(r.alock) && !booleen(r.erase)) return { plancherVerrou: p }
  noter(`${quoi} : plancher de verrou illisible (${citer(p)}${typeof p === 'number' && p > order ? ', au-dessus de l’objet' : ''}) — ignoré, l’objet peint sur tout son calque`)
  return {}
}

/**
 * RELIT UNE IMAGE (calque-image T2) — la défense de l'aplat : chaque champ avec
 * son usine, et ce qui rendrait la GÉOMÉTRIE fausse (homographie non finie ou
 * dégénérée, empreinte mal formée) l'écarte en la NOMMANT. Son ORIGINAL n'est
 * pas exigé ici : absent ou faux, l'objet reste (la « photo manquante » de T3),
 * et `lireEncre` le nomme dans `imagesManquantes`.
 */
function lireImageObjet(
  r: Record<string, unknown>,
  i: number,
  noter: (msg: string) => void,
): Omit<Extract<EncreDocObjet, { forme: 'image' }>, 'id'> | null {
  const brute = Array.isArray(r.m) ? (r.m as unknown[]) : null
  const m = brute !== null && brute.length === 9 && brute.every((x) => typeof x === 'number')
    ? Float64Array.from(brute as number[])
    : null
  const raison = raisonImageInvalide(r.img, r.w, r.h, m)
  if (raison !== null || m === null) {
    noter(`image #${i} : ${raison ?? 'homographie illisible'} — image ignorée`)
    return null
  }
  return {
    forme: 'image',
    order: nombre(r.order, i),
    layerId: entier(r.layerId, 0),
    ...(entier(r.groupId, -1) >= 0 ? { groupId: entier(r.groupId, 0) } : {}),
    ...(ndValide(r.nd) > 0 ? { nd: ndValide(r.nd) } : {}),
    alock: booleen(r.alock),
    ...(r.objLock === true ? { objLock: true as const } : {}),
    ox: nombre(r.ox, 0),
    oy: nombre(r.oy, 0),
    drawZoom: nombre(r.drawZoom, 1) || 1,
    img: r.img as string,
    w: r.w as number,
    h: r.h as number,
    m,
    filtre: r.filtre === 'net' || r.filtre === 'bicubique' ? r.filtre : 'lisse',
    ...((c) => (c === undefined ? {} : { couleur: c }))(couleurEcrite(couleurLue(r.couleur))),
    ...((a) => (a === null ? {} : { ajustements: a }))(ajustementsLus(r.ajustements)),
    ...plancherVerrouLu(r, `image #${i}`, noter),
  }
}

/**
 * RELIT UN APLAT (T2) — même défense que les traits : chaque champ est validé
 * avec son usine, et ce qui rendrait la GÉOMÉTRIE fausse (anneaux hors du
 * fichier, débuts incohérents, coordonnée non finie) écarte l'aplat en le
 * NOMMANT. Le genre de peinture est déjà prouvé connu (le refus plus haut) : il
 * est reconstruit ici, jamais recopié tel quel. `fin` : la fin de la région des
 * points (les originaux d'images, s'il y en a, viennent après).
 */
function lireAplat(
  r: Record<string, unknown>,
  i: number,
  buf: Uint8Array,
  base: number,
  fin: number,
  noter: (msg: string) => void,
): Omit<Extract<EncreDocObjet, { forme: 'aplat' }>, 'id'> | null {
  const off = entier(r.off, -1)
  const n = entier(r.n, -1)
  if (off < 0 || off % 4 !== 0 || n < 0 || n % 2 !== 0 || base + off + n * 4 > fin) {
    noter(`aplat #${i} : anneaux hors du fichier ou mal alignés (off=${citer(r.off)}, n=${citer(r.n)}) — aplat ignoré`)
    return null
  }
  const brutDebuts = Array.isArray(r.debuts) ? (r.debuts as unknown[]) : null
  if (brutDebuts === null || brutDebuts.some((d) => entier(d, -1) < 0)) {
    noter(`aplat #${i} : débuts d’anneaux absents ou invalides — aplat ignoré`)
    return null
  }
  const debuts = Uint32Array.from(brutDebuts as number[])
  // VUE sur le tampon, pas une copie — comme les points d'un trait.
  const anneaux = new Float32Array(buf.buffer, buf.byteOffset + base + off, n)
  const raison = raisonAnneauxInvalides(anneaux, debuts)
  if (raison !== null) {
    noter(`aplat #${i} : géométrie illisible (${raison}) — aplat ignoré`)
    return null
  }
  // LA PEINTURE (dégradé, G0) : son genre est prouvé CONNU plus haut ; un dégradé
  // invalide (arrêts illisibles, repère singulier) est NOMMÉ et l'aplat GARDÉ,
  // uni à sa couleur — jamais expulsé pour un champ douteux (leçon n°80).
  const relue = relirePeinture(r.peinture)
  if (relue.raison !== null) noter(`aplat #${i} : peinture illisible (${relue.raison}) — gardé uni à sa couleur`)
  return {
    forme: 'aplat',
    order: nombre(r.order, i),
    layerId: entier(r.layerId, 0),
    ...(entier(r.groupId, -1) >= 0 ? { groupId: entier(r.groupId, 0) } : {}),
    // Le NŒUD, TRANSPORTÉ comme celui d'un trait : c'est `ndRestaure`, chez
    // l'appelant, qui sait s'il existe.
    ...(ndValide(r.nd) > 0 ? { nd: ndValide(r.nd) } : {}),
    alock: booleen(r.alock),
    ...(r.objLock === true ? { objLock: true as const } : {}),
    ox: nombre(r.ox, 0),
    oy: nombre(r.oy, 0),
    drawZoom: nombre(r.drawZoom, 1) || 1,
    color: hexa(r.color, '#1c1c1e'),
    debuts: Array.from(debuts),
    peinture: relue.peinture,
    ...(relue.raison !== null ? { peintureIllisible: true as const } : {}),
    off,
    n,
    anneaux,
    debutsAnneaux: debuts,
    ...plancherVerrouLu(r, `aplat #${i}`, noter),
  }
}

/** Nom de fichier du jour, date LOCALE (pas UTC : un export à minuit et demi
 * porterait la veille et l'utilisateur chercherait au mauvais jour). */
export function nomFichierEncre(prefixe = 'encre'): string {
  const j = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${prefixe}-${j.getFullYear()}-${p(j.getMonth() + 1)}-${p(j.getDate())}-${p(j.getHours())}${p(j.getMinutes())}.encre`
}
