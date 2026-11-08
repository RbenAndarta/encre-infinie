import type { MeshSimple } from 'pixi.js'
import type { MaillageCouverture } from './couverture/maillage'
import type { BrushOptions } from './tessellate'
import type { PeintureDegrade } from './degrade/peinture'

/**
 * LES SEIZE BROSSES (B2). Les quatre premières sont les historiques et n'ont pas
 * bougé d'un octet ; les douze suivantes sont des PRESETS — aucune ligne de
 * moteur, ce sont les mêmes leviers (taille, pression, courbe, lissage,
 * effilage, embout, grain, vitesse, inclinaison) réglés autrement.
 *
 * ⚠️ Ajouter un membre ICI fait rougir **TREIZE** sites typés (mesuré sur CET
 * arbre, pas sur B1 : les cinq témoins `Record<Cle*, true>`, les DEUX tables
 * `USINE` de `tilt`/`dynamics`, et les SIX de `tools.ts`). Les tables par outil
 * des modules, elles, ne rougissent plus : B2 les a DÉRIVÉES de `CLES`, donc
 * elles ne peuvent plus être oubliées du tout. Treize sites = treize décisions
 * qu'aucun défaut ne peut prendre à la place ; le reste suit tout seul.
 */
export type BrushKind =
  | 'pen'
  | 'paint'
  | 'tech'
  | 'highlight'
  | 'crayon'
  | 'crayonGras'
  | 'fusain'
  | 'bille'
  | 'plume'
  | 'calligraphie'
  | 'monoligne'
  | 'traceur'
  | 'marqueur'
  | 'feutre'
  | 'pinceauSouple'
  | 'pinceauSec'
  // D1 du moteur de brosses : le premier trait DOUX (couverture analytique,
  // `src/couverture/`), et la première brosse qui n'est pas un ruban.
  | 'aerographe'

/**
 * ═══ LA BIBLIOTHÈQUE VIVANTE (moteur de brosses, L1) ═══
 *
 * `BrushKind` CESSE D'ÊTRE LA LISTE DES BROSSES : c'est désormais la liste des
 * brosses d'USINE, c'est-à-dire des MOTEURS (bornes de taille, réponse à la
 * pression, ruban ou couverture) — immuables, et chacune le `moteur` d'une
 * brosse perso. L'ensemble des brosses qu'on choisit est OUVERT : une brosse
 * PERSO (dupliquée, renommée, supprimée par l'utilisateur) porte un identifiant
 * `perso-…` que le compilateur distingue d'une brosse d'usine — chaque table
 * indexée par une brosse doit donc DIRE ce qu'elle fait d'une clef qu'elle n'a
 * pas écrite (les tables d'usine restent des `Record<BrushKind, …>` littéraux).
 *
 * Aucun TRAIT ne porte cet identifiant : un trait porte son instantané
 * (`BrushOptions`, recopié au posé), jamais une référence vivante — modifier,
 * renommer ou supprimer une brosse ne peut donc changer aucun trait posé.
 */
export type IdPerso = `perso-${string}`
export type IdBrosse = BrushKind | IdPerso

/** Cet identifiant est-il celui d'une brosse PERSO ? Fonction hissée, comme les
 * prédicats d'outil plus bas (leçon n°11). */
export function estPerso(t: string): t is IdPerso {
  return t.startsWith('perso-')
}

/**
 * Les outils qui DÉSIGNENT au lieu de peindre — le vocabulaire d'outils vit ici,
 * dans le module FEUILLE, et non dans `tools.ts`.
 *
 * Il y a été déplacé en T10, quand les Ciseaux sont devenus le second : cinq
 * sites de `pressure.ts`, `dynamics.ts`, `stabilize.ts` et `tools.ts` écrivaient
 * `kind === 'lasso' ? null : kind` pour dire « cet outil n'a pas de brosse ». Un
 * outil de plus, et chacun de ces cinq sites l'aurait rangé du côté des brosses.
 * Le compilateur les attrape tous (la cible est `BrushKind | 'eraser' | null`),
 * mais la réparation aurait été cinq fois la même — et `tools.ts` importe déjà
 * ces trois modules, donc leur faire importer le prédicat de LÀ-BAS aurait créé
 * un cycle (celui que `PRESET_COMPLET` documente, mesuré, dans `tools.ts`).
 */
/**
 * Ceux qui COUPENT (Ciseaux T10, lame T20) : un sous-ensemble NOMMÉ, et non un
 * `||` recopié sur place. Ils partagent trois règles de posé que le lasso n'a
 * pas — l'intérieur de la boîte ne déplace pas sous eux, un raté ne vide pas la
 * sélection (elle est le RÉSULTAT de leur dernière coupe, pas une intention), et
 * ils mutent le document sans passer par la découpe différée. Un troisième outil
 * de coupe hériterait des trois en s'ajoutant ici.
 */
export type OutilCoupe = 'scissors' | 'cut'
export type OutilSelection = 'lasso' | OutilCoupe
export type ToolKind = IdBrosse | 'eraser' | OutilSelection

/**
 * Témoins de COMPLÉTUDE, pas de secondes listes : typés `Record<Union,…>`, ils
 * ne compilent pas si un membre est ajouté à l'union sans être posé ici (même
 * garde au TYPE que `PRESET_COMPLET`, leçon n°80). Ce sont eux que les prédicats
 * interrogent — jamais une chaîne de `===` qu'un outil de plus laisserait muette.
 */
const OUTILS_SELECTION: Record<OutilSelection, true> = { lasso: true, scissors: true, cut: true }
const OUTILS_COUPE: Record<OutilCoupe, true> = { scissors: true, cut: true }

/**
 * Cet outil DÉSIGNE-t-il ? Deux familles de lecteurs, et c'est pour ça que le
 * prédicat est partagé : `main.ts` en tire le routage du posé (la boîte de
 * transform capte ses poignées d'abord, la sélection survit au changement
 * d'outil), les modules de réglage en tirent « pas de brosse, donc pas de
 * courbe, pas de dynamique, pas de stabilisation, pas de mémoire ».
 *
 * Déclaration de FONCTION (donc hissée) et non arrow : `tools.install()`
 * s'exécute au milieu du module de `main.ts` (leçon n°11, trois récidives).
 */
export function estOutilSelection(t: ToolKind): t is OutilSelection {
  return Object.prototype.hasOwnProperty.call(OUTILS_SELECTION, t)
}

/** Cet outil COUPE-t-il ? Même forme, même raison que ci-dessus. */
export function estOutilCoupe(t: ToolKind): t is OutilCoupe {
  return Object.prototype.hasOwnProperty.call(OUTILS_COUPE, t)
}

/**
 * CE POSÉ EST-IL CELUI DU BOUT GOMME DU STYLET ? (P0 n°4, écarts V1 IG1)
 *
 * Pointer Events, table « Pen eraser button » de la spécification W3C :
 * `pointerType 'pen'`, `button` 5 au posé et au relâché (`buttons & 32` en
 * glissé, que personne ici ne lit : tout se décide au POSÉ, puis se suit par
 * `pointerId`). C'est ainsi que Blink présente un stylet de type `kEraser`.
 *
 * PARTAGÉ, comme les deux prédicats ci-dessus : main.ts (router le geste vers
 * la gomme), nav.ts (Espace/R + bout gomme naviguent), et les modes qui tiennent
 * le posé (texte, guides, masque d'ajustement) posent tous LA MÊME question —
 * trois copies divergeraient au premier pilote qui présenterait la gomme
 * autrement (leçon n°79).
 */
export function estBoutGomme(e: PointerEvent): boolean {
  return e.pointerType === 'pen' && e.button === 5
}

/**
 * ═══ LES GENRES D'OBJETS DU DOCUMENT (pot de peinture, tranche T2) ═══
 *
 * `strokes[]` ne range plus seulement des traits : c'est une UNION DISCRIMINÉE
 * par `forme` — un trait (`forme` absente, tous les documents d'avant), un
 * APLAT (`remplissage/spec.md` § 3.1), et demain une image (`calque-image/
 * spec.md` § 2.2) : un membre de plus ici, jamais un tableau à part. Tout ce
 * qui est indexé par `id` et `order` (index spatial, historique, calques,
 * persistance, sélection) les porte sans une ligne de plus.
 *
 * ⚠️ LA GÉOMÉTRIE D'UN APLAT NE S'APPELLE PAS `points`, ET C'EST TOUTE LA GARDE.
 * Un drapeau optionnel sur le trait aurait laissé chacun des ~145 lecteurs de
 * `.points` dessiner un polygone comme une ligne centrale, en silence ; ici le
 * compilateur les a TOUS rougis, et chacun a dû dire ce qu'il fait d'un aplat
 * (la garde au type de `PRESET_COMPLET` et des témoins `Record<>`, leçons
 * n°79-80, appliquée au plus grand mur du projet).
 */
export interface ObjetCommun {
  /** IDENTITÉ : numéro unique = index dans `strokes[]`, clef de persistance,
   * de l'index spatial, des slots de chunk. NE sert PLUS à l'ordre d'empilement
   * (voir `order`) — un trait DÉCOUPÉ garde son identité mais reçoit un `order`
   * hérité du parent. */
  id: number
  /** ORDRE D'EMPILEMENT (moteur-ordre) : clé flottante qui pilote profondeur,
   * zIndex, portée de gomme, contiguïté de recuisson — DÉCOUPLÉE de l'`id`.
   * À la création : `order = id`. À la DÉCOUPE : les morceaux héritent
   * `order = parent.order + ε·i` (ils se glissent dans le créneau du parent →
   * empilement et gomme préservés). Un trait plus récent a un `order` plus grand
   * (devant) ; une gomme n'efface que les `order` INFÉRIEURS au sien.
   *
   * CONTRAT NUMÉRIQUE (Temps 2) : positif, multiple de `1/ORDER_UNIT`, borné
   * par `ORDER_MAX` — c'est ce qui garde le tri d'empilement des tuiles en tri
   * par base sur clé entière (chemin budgété, 60 000 traits). Détail, mesures
   * et repli explicite : `src/order.ts`. */
  order: number
  /** Calque d'appartenance (vague 3) — l'empilement inter-calques prime. */
  layerId: number
  /**
   * NŒUD D'APPARTENANCE (zoom ∞, phase 2, T2) — le référentiel dans lequel
   * `originX/originY` et les points sont exprimés. **Absent ⇒ 0, la racine**,
   * et c'est ce qui fait qu'un document existant se relit à l'identique sans
   * bump de version (leçon n°80 : champ optionnel, absent = valeur d'avant).
   *
   * ⚠️ En T2a **AUCUN trait ne naît hors racine** : le champ existe, tout le
   * moteur DIT désormais de quel nœud il parle, et la valeur reste 0 partout.
   * C'est délibéré — le risque de perte de données naît exactement au moment
   * où un trait peut naître à `nd ≠ 0`, et ce moment-là (T2b) ne se sépare
   * jamais de sa persistance (T3).
   *
   * Deux nombres d'un nœud différent ne se comparent pas et ne s'additionnent
   * pas : ils ne sont pas dans la même unité (n°50). Tout site qui manipule
   * `originX`, un rayon, une bbox ou une tolérance doit donc savoir de quel
   * nœud il parle — c'est tout l'objet du câblage de `vue(nd)`.
   */
  nd?: number
  /** Mesh monté, ou null si le trait est hors vue (dormant). */
  mesh: MeshSimple | MaillageCouverture | null
  /** Effacé (gomme/lasso) mais conservé pour l'undo illimité. */
  deleted: boolean
  /** Trait de GOMME PIXEL (vague 3B) : couleur (0,0,0,0) mais écrit sa
   * profondeur — les traits plus anciens du calque sont rejetés au depth
   * test là où il passe. Vectoriel, valable à tout zoom. */
  erase: boolean
  /** Tracé sous ALPHA LOCK (vague 3B.2) : blend (DST_ALPHA, 1−αs) — ne
   * peint que là où le calque a déjà de l'encre. Capturé au tracé. */
  alphaLocked: boolean
  /**
   * LE PLANCHER DE VERROU d'un objet sous Alpha Lock (constat A62) — l'`order`
   * sous lequel l'encre de son calque ne lui sert plus de domaine : il ne
   * dépose la sienne que là où le calque a de l'encre d'`order` dans
   * [plancherVerrou, order[. Le jumeau de `TraitRec.plancher` (la bande de
   * gomme, A40) pour le verrou alpha.
   *
   * ABSENT (= 0) sur tout objet posé à la main : il peint sur toute l'encre plus
   * ancienne de son calque, le comportement de toujours. Jamais AU-DESSUS de
   * l'`order` de l'objet (égal : domaine vide, que produit le recalage d'une
   * copie). Il ne vit que sur un objet `alphaLocked` qui n'est pas une gomme, et il ouvre une ÈRE dans son
   * calque (`LayerStack.ajouterPlancher`), comme le plancher d'une bande — c'est
   * l'étiquette que le stencil lira (chantier B, tranches B2-B5). Posé par la
   * fusion (B6) ; transmis tel quel par ce qui garde l'`order` (relecture,
   * découpe, recollage), recalé par ce qui le change (copies, Arranger,
   * compaction des ordres).
   */
  plancherVerrou?: number
  /** Translucidité uniforme (surligneur) — 1 = opaque. */
  alpha: number
  /** Origine monde (f64, relative à l'origine flottante). */
  originX: number
  originY: number
  drawZoom: number
  /**
   * VERROU D'ÉPAISSEUR (« Thickness Lock », étape 2) : ce trait garde la même
   * épaisseur À L'ÉCRAN quel que soit le zoom, donc il vit sur un mesh
   * individuel retessellé au lieu d'entrer dans le champ de chunks.
   *
   * Il s'appelait `locked` jusqu'à la T15, et c'était une COLLISION DE
   * VOCABULAIRE à trancher avant d'écrire une ligne : le verrou que Procreate
   * et Endless Paper appellent ainsi est tout autre chose (« ce trait ne se
   * sélectionne ni ne se modifie »), et livrer deux sens pour un mot aurait
   * garanti qu'un site lise un jour le mauvais. Le renommage a été fait SEUL,
   * `tsc` vert AVANT que le second verrou n'existe : chacun de ses sites est
   * donc prouvé migré, et non pas relu à l'œil.
   */
  thicknessLocked: boolean
  /**
   * VERROU D'OBJET (vague 6, T15) — le sens que Procreate et EP donnent au mot :
   * un trait verrouillé ne se sélectionne pas, donc ne se déplace, ne se
   * transforme, ne se supprime et ne se recolore pas. Il reste PARFAITEMENT
   * visible et la gomme au passage continue de le mordre (elle sculpte l'encre
   * du calque, elle ne « modifie » pas un objet — leçon n°53).
   *
   * `undefined` = pas verrouillé, et c'est le cas de tous les traits jusqu'à ce
   * qu'on en verrouille un : champ optionnel, absent du disque tant qu'il vaut
   * faux. Sa SORTIE est globale et comptée (« Tout déverrouiller — n traits »),
   * parce qu'un trait verrouillé qu'on ne peut plus désigner est le cas d'école
   * de l'état sans sortie.
   */
  /**
   * VERROU D'OBJET (vague 6, T15) — le sens que Procreate et Endless Paper
   * donnent au mot, et que le renommage ci-dessus a libéré : un trait
   * verrouillé **ne se sélectionne pas**, donc il ne se déplace, ne se
   * transforme, ne se supprime, ne se recolore et ne se coupe pas. Il reste
   * PARFAITEMENT visible, et la gomme au passage continue de le mordre — elle
   * sculpte l'encre d'un calque, elle ne modifie pas un objet (leçon n°53).
   *
   * `undefined` = pas verrouillé, ce qui est le cas de tous les traits tant que
   * personne n'en a verrouillé un : champ optionnel, absent du disque tant
   * qu'il vaut faux. Sa SORTIE est globale et COMPTÉE (« Tout déverrouiller —
   * n traits ») : un trait verrouillé qu'on ne peut plus désigner est le cas
   * d'école de l'état sans sortie que la règle UX de Reda interdit.
   *
   * Ajouté APRÈS que le renommage a été prouvé complet (`tsc` vert sans aucun
   * champ nommé `locked` dans le type) : aucun site ancien ne peut donc le lire
   * par accident, ce qu'un renommage-et-ajout en un seul pas n'aurait pas
   * garanti — le compilateur n'aurait rien eu à dire.
   */
  locked?: boolean
  tessAtZoom: number
  /** La couleur de l'objet — celle d'un trait, ou d'un aplat à peinture unie
   * (`AplatRec.peinture`), qui n'en porte pas d'autre. */
  color: string
  /** TEINTE DE SÉLECTION (vague 6 T1) — couleur de RENDU tant que le trait est
   * sélectionné, `null` sinon. Ce n'est PAS une seconde couleur de document :
   * `color` reste la vérité, rien ici n'est persisté, et un seul site l'écrit
   * (`tintSelected`) contre deux qui l'effacent — `untintSelected`, par où
   * passent la désélection en bloc, l'Automatic et les booléens, et
   * `removeStroke` au point de SORTIE du trait (les deux seuls endroits qui
   * sortent un trait de `selected`).
   *
   * Elle vit sur le trait et non dans un appel de repeinte parce que la couleur
   * d'un chunk est reconstruite depuis le DOCUMENT à chaque cuisson ET à chaque
   * recuisson de LOD (`packColor(s.selTint ?? s.color, s.alpha)`, deux sites de
   * `chunkfield.ts`). Une teinte posée par repeinte seule se défaisait donc
   * toute seule au premier changement de zoom — mesuré avant ce diff : écart
   * ramené à 0 sur les quatre encres du banc après un aller-retour (leçon
   * n°66, le même piège que les deux constructeurs d'options de tessellation). */
  selTint: string | null
  /** BBox locale des centres (px de dessin). */
  minX: number
  minY: number
  maxX: number
  maxY: number
  /** BBox monde (marge de rayon incluse) + taille — pour l'index spatial. */
  wx0: number
  wy0: number
  wx1: number
  wy1: number
  wSize: number
  /** Marquage de visibilité de la passe courante. */
  epoch: number
  queued: boolean
  /** Déplacement au lasso EN COURS (3C) : le trait quitte le champ de
   * chunks le temps du geste et vit sur un mesh individuel qui suit la
   * pointe. Sans ça, chaque pointermove le retirait/réinsérait dans le
   * chunk avec un fondu de naissance qui redémarre → invisible pendant
   * tout le déplacement (« la sélection est vide », retour Reda). */
  dragging: boolean
  /** DÉCOUPE DIFFÉRÉE (moteur-ordre point 7) : ce trait est le PARENT d'une
   * découpe EN ATTENTE — le lasso l'a trouvé à cheval mais n'a rien muté. Il
   * quitte le champ de chunks (comme `dragging`) et son rendu est assuré par
   * un mesh d'aperçu PAR TRONÇON (`previewMeshes` dans main.ts : `mesh` n'en
   * porte qu'un). Même discipline que `dragging` : aucune branche de montage
   * ne doit le remettre en file, et le fondu de naissance ne le concerne
   * jamais (il ne fait pas son apparition, il était déjà là — leçon n°47). */
  previewSplit: boolean
  /**
   * LOUPE (zoom profond, phase 1, tranche T2) : ce trait est RÉ-ANCRÉ près de
   * la caméra. Il quitte le champ de chunks — comme `dragging` et
   * `previewSplit` — et vit sur un mesh individuel dont la géométrie est
   * tessellée avec `BrushOptions.originShift`, si bien que ses coordonnées
   * restent PETITES au lieu de valoir des millions de pixels écran.
   *
   * POURQUOI : trois sites quantifient la géométrie en f32 et tous suivent
   * `erreur ≈ magnitude × 2⁻²⁴` (`docs/zoom-profond.md` §1.3). Au zoom profond
   * la magnitude d'un sommet, ramenée à l'écran, atteint des millions de
   * pixels : l'encre se disloque. La loupe ramène cette magnitude à la fenêtre.
   *
   * MÊME DISCIPLINE QUE `dragging` : aucune branche de montage ne doit le
   * remettre au champ, et le fondu de naissance ne le concerne JAMAIS — le
   * trait était déjà à l'écran, il change de chemin, il n'apparaît pas
   * (leçon n°47). Son ANCRE ne vit pas ici mais dans une table de module
   * (`ancresLoupe`, main.ts) : une poignée de traits la portent à la fois,
   * alors que ce drapeau-ci pèse sur les cent mille.
   */
  loupe: boolean
  /**
   * GROUPE DE TRAITS (vague 6, T14) — ≠ groupe de CALQUES (3D, `LayerRec.groupId`).
   * Deux traits du même groupe se sélectionnent ensemble : viser l'un prend
   * l'autre. `undefined` = pas groupé, et c'est le cas de l'immense majorité
   * des traits — d'où le champ OPTIONNEL, absent de la mémoire comme du disque
   * tant que personne n'a groupé.
   *
   * UN SEUL NIVEAU, jamais d'imbrication : regrouper une sélection qui contient
   * déjà un groupe REMPLACE son appartenance. Un arbre de groupes coûterait une
   * navigation (entrer, sortir, montrer où l'on est) que rien ne réclame — la
   * divergence est écrite au dossier.
   */
  groupId?: number
}

/** UN TRAIT — le genre de tous les documents écrits avant les aplats. */
export interface TraitRec extends ObjetCommun {
  /** ABSENTE, et c'est ce qui garde un document de traits identique au bit : ni
   * la mémoire, ni le disque, ni le fichier n'écrivent la clef pour un trait. */
  forme?: undefined
  /** triplets x, y, pression en px « écran de dessin », relatifs au premier point. */
  points: Float32Array
  /**
   * CANAL D'OPACITÉ d'un trait DOUX (moteur de brosses, D2) — une opacité par
   * point de `points`, dans [0, 1] : pression, vitesse, fondus et atténuation
   * FIGÉS au relâché (`src/couverture/opacite.ts`). Jamais recalculé : relecture,
   * copie, undo et transformation le portent tel quel (leçon n°59) ; immuable et
   * partagé comme `points` (une copie de trait le partage, ne le recopie pas).
   *
   * ABSENT sur tout ruban, et sur un trait doux dont toutes les opacités valent
   * 1 : le trait est alors celui de D1, au bit. `addStroke` le vérifie à la
   * naissance (longueur, valeurs) et l'écarte en le NOMMANT (leçon n°152).
   */
  opa?: Float32Array
  /**
   * LE PLANCHER D'UNE BANDE DE GOMME (constat A40) — l'`order` en dessous duquel
   * cette bande ne MORD PLUS : elle n'entame que l'encre de son calque dont
   * l'`order` est dans [plancher, order[ (cf. `ereDe`, `src/order.ts`).
   *
   * ABSENT (= 0) sur toute bande tracée à la main : elle mord toute l'encre plus
   * ancienne de son calque, le comportement de toujours. Posé SEULEMENT quand une
   * opération fait renaître des bandes AU-DESSUS d'une encre qu'elles ne mordaient
   * pas (la fusion vers un calque encré) ; recalé par celles qui recopient des
   * bandes qui en portent déjà un à des `order` neufs (fusion, duplication, copie
   * vers un calque), transmis tel quel par celles qui gardent l'`order` (découpe,
   * recollage). Jamais sur un aplat ni sur un trait d'encre.
   */
  plancher?: number
  /**
   * LA RÉGION D'UN MORCEAU DE COUPE EXACTE (`docs/conception-coupe-exacte.md`,
   * tranche 1, drapeau `?coupe=exacte`) — le pochoir posé sur la recette INTACTE
   * du parent : `points` et `brush` sont ceux du parent, PARTAGÉS au bit, et seule
   * la partie du trait que cette région garde est dessinée (stencil, cf.
   * `src/coupe-exacte.ts`). Dedans ∪ dehors d'une même région = le parent, au
   * pixel et à tout angle.
   *
   * ABSENTE sur tout trait ordinaire, et c'est ce qui garde un document de traits
   * identique au bit. Immuable comme `points` : une transformation en crée une
   * neuve (`applyXformToStroke`), une copie la partage (`copierObjet`).
   */
  region?: RegionTrait
  brush: BrushOptions
}

/**
 * UN POCHOIR DE COUPE EXACTE — un maillon d'une CHAÎNE immuable (tranche 2) : le
 * morceau garde l'INTERSECTION de tous les maillons (`suite` compris). Recouper un
 * morceau pose un maillon neuf DEVANT sa chaîne, qu'il partage avec son frère :
 * rien ne se dégrade à la n-ième coupe (`conception-coupe-exacte.md` § 3).
 */
export interface RegionTrait {
  /** Le contour (x, y) en px de DESSIN, relatifs à `originX/originY` — l'unité et
   * le repère mêmes que `points` (leçon n°50). Rempli en PAIR-IMPAIR : un lasso
   * qui se recoupe garde la parité, comme le prédicat du lasso. */
  poly: Float32Array
  /** Ce morceau garde-t-il l'intérieur du contour (vrai) ou l'extérieur ? */
  dedans: boolean
  /** Les maillons d'avant (la région du morceau qu'on a recoupé) ; absent = un seul. */
  suite?: RegionTrait
}

/** Les maillons d'une chaîne, du plus récent au plus ancien. */
export function maillons(r: RegionTrait): RegionTrait[] {
  const out: RegionTrait[] = []
  for (let m: RegionTrait | undefined = r; m !== undefined; m = m.suite) out.push(m)
  return out
}

/**
 * LA PEINTURE D'UN APLAT — ce qu'il met DANS sa zone. `unie` : la couleur est
 * `color`, rien d'autre. `degrade` (`degrade/spec.md` § 2.2, tranche G0) : le
 * dégradé du module pur `degrade/peinture.ts` — `color` y est la couleur de son
 * PREMIER arrêt (l'écrivain, `appliquerPeinture`, la pose), le repli des chemins
 * qui ne savent qu'une couleur (le rendu jusqu'à G1). Un lecteur qui rencontre un
 * genre qu'il ne connaît pas REFUSE le document comme « d'une version plus
 * récente » (`genrePeintureConnu`), il ne le lit jamais comme un uni.
 *
 * IMMUABLE : une peinture se REMPLACE (op `peinture`), elle ne se mute jamais —
 * les copieurs (`copierObjet`) la partagent, comme les anneaux.
 */
export type Peinture = { genre: 'unie' } | PeintureDegrade

/**
 * UN APLAT (pot de peinture, `remplissage/spec.md` § 3.1) — une ZONE polygonale
 * à trous, dans le repère de son nœud, qui porte une PEINTURE.
 *
 * ⚠️ T2 : AUCUN RENDU. Il vit dans le document (index spatial, historique,
 * calques, persistance, `.encre`, façade) et chaque chemin de rendu l'ignore en
 * le nommant (« T3 ») — chunks, tuiles, loupe, vignettes, export.
 */
export interface AplatRec extends ObjetCommun {
  forme: 'aplat'
  /** (x, y) en px de DESSIN, relatifs à `originX/originY`, anneaux enchaînés —
   * l'unité et le repère mêmes que les points d'un trait (leçon n°50). */
  anneaux: Float32Array
  /** Premier SOMMET de chaque anneau dans `anneaux` (0 en tête, strictement
   * croissants, ≥ 3 sommets chacun) : l'anneau 0 est le contour extérieur, les
   * suivants sont ses trous. */
  debutsAnneaux: Uint32Array
  peinture: Peinture
}

/** Le filtre de rendu d'une image (spec § 3.2) — NON destructif : appliqué au
 * rendu (T3), jamais aux texels. « Lisse » = bilinéaire, défaut de Procreate. */
export type FiltreImage = 'lisse' | 'net' | 'bicubique'

/**
 * LES RÉGLAGES DE COULEUR d'une photo (image-T8a ; spec § 7.1) — NON destructifs,
 * relus au RENDU (shader de `dessinerImage` et de près : de près, en tuile, en
 * vignette, à l'export) : `desature` — la luminance Rec. 709 (`ajust.ts`) ;
 * `attenue` — 60 % vers le PAPIER du document, relu au rendu (le papier change,
 * la photo pâle suit). Immuable : un réglage en pose un neuf. `null` sur la photo
 * = NEUTRE (jamais `{ false, false }` : `couleurImage` normalise).
 */
export interface CouleurImage {
  readonly desature: boolean
  readonly attenue: boolean
}

/** La forme NORMALISÉE d'un réglage : `null` quand rien n'est coché. */
export function couleurImage(desature: boolean, attenue: boolean): CouleurImage | null {
  return desature || attenue ? { desature, attenue } : null
}

/**
 * UN AJUSTEMENT DE COULEUR d'une photo (image-T8b ; spec § 1.4, décision du 08/11 :
 * EXACT AU BIT) — la MÊME fonction point par point que l'encre reçoit
 * (`ajust-pur.ts`, l'unique écriture des formules, n°66), CUITE dans les niveaux de
 * la photo par le Worker du décodeur (texel par texel, une fois par liste), non
 * destructive — l'original au magasin ne change pas :
 *  - `hsb` : `ajusterRgb` (h en degrés, s et b en %) ;
 *  - `balance` : `equilibrerRgb` — les neuf valeurs dans l'ordre axes × plages
 *    (`rc_o rc_m rc_h vm_o vm_m vm_h bj_o bj_m bj_h`) ;
 *  - `inverser` : `inverserRgb` ;
 *  - `lut-canaux` : Courbes — 768 octets, `r[x] v[x] b[x]` déjà composés avec la
 *    courbe Gamma (`luts.r[luts.gamma[x]]`…) ;
 *  - `lut-luma` : Carte de dégradé — 768 octets, la couleur `r v b` pour chaque
 *    luminance arrondie (`mapperRgb`).
 * Une photo en porte une LISTE, appliquée dans l'ordre, au plus 8
 * (`AJUSTEMENTS_MAX`). Immuable : un ajustement en pose une liste neuve.
 */
export type OpPhoto =
  | { readonly g: 'hsb'; readonly h: number; readonly s: number; readonly b: number }
  | { readonly g: 'balance'; readonly v: readonly number[] }
  | { readonly g: 'inverser' }
  | { readonly g: 'lut-canaux'; readonly lut: readonly number[] }
  | { readonly g: 'lut-luma'; readonly lut: readonly number[] }

/** Le plafond d'opérations empilées par photo (décision du lead, 08/11). */
export const AJUSTEMENTS_MAX = 8

/** Une liste d'opérations relue défensivement (disque, fichier, API) : une
 * opération mal formée — ou HORS DE SES BORNES (h ∈ [−180, 180], s, b et chaque
 * valeur de la balance ∈ [−100, 100] : les courses du menu, hors desquelles les
 * formules sortiraient de 0-255) — écarte TOUTE la liste (`null`, la photo rendue
 * sans ajustement), jamais une liste tronquée qui changerait l'ordre des effets. */
export function ajustementsLus(v: unknown): readonly OpPhoto[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > AJUSTEMENTS_MAX) return null
  const fini = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
  const borne = (x: unknown, m: number): x is number => fini(x) && x >= -m && x <= m
  const octets = (x: unknown): x is number[] => Array.isArray(x) && x.length === 768 && x.every((k) => Number.isInteger(k) && k >= 0 && k <= 255)
  const out: OpPhoto[] = []
  for (const o of v as Array<Record<string, unknown>>) {
    if (typeof o !== 'object' || o === null) return null
    if (o.g === 'hsb' && borne(o.h, 180) && borne(o.s, 100) && borne(o.b, 100)) out.push({ g: 'hsb', h: o.h, s: o.s, b: o.b })
    else if (o.g === 'balance' && Array.isArray(o.v) && o.v.length === 9 && o.v.every((x) => borne(x, 100))) out.push({ g: 'balance', v: [...o.v] })
    else if (o.g === 'inverser') out.push({ g: 'inverser' })
    else if ((o.g === 'lut-canaux' || o.g === 'lut-luma') && octets(o.lut)) out.push({ g: o.g, lut: [...o.lut] })
    else return null
  }
  return out
}

/** Le réglage sur le DISQUE et dans le `.encre` : seules les clefs cochées sont
 * écrites ; une photo neutre n'a PAS de clef `couleur` (une base ou un fichier
 * sans réglage s'écrit comme avant image-T8a, au bit). */
export interface CouleurSauvee {
  desature?: true
  attenue?: true
}

export function couleurEcrite(c: CouleurImage | null): CouleurSauvee | undefined {
  if (c === null) return undefined
  return { ...(c.desature ? { desature: true as const } : {}), ...(c.attenue ? { attenue: true as const } : {}) }
}

/** Relu défensivement (disque, fichier) : seul `true` coche. */
export function couleurLue(v: unknown): CouleurImage | null {
  if (typeof v !== 'object' || v === null) return null
  const o = v as { desature?: unknown; attenue?: unknown }
  return couleurImage(o.desature === true, o.attenue === true)
}

/**
 * UNE IMAGE (calque-image, T2 ; spec § 2.2) — une photo posée dans un calque :
 * l'EMPREINTE de son original (le magasin d'images, `src/images/magasin.ts`, la
 * garde ; l'objet ne porte jamais les octets) et une HOMOGRAPHIE texel → repère
 * du nœud.
 *
 * ⚠️ T2 : AUCUN RENDU (T3). Elle vit dans le document — index spatial,
 * historique, calques, persistance, `.encre`, sélection entière — et chaque
 * chemin de rendu l'ignore en le NOMMANT (« T3 ») : champ de chunks, file de
 * montage, meshes, tuiles, loupe, vignettes, exports, rejeu.
 *
 * Les champs communs sans objet pour elle ont leur valeur NEUTRE, posée par son
 * seul constructeur (`addImage`) : `erase` faux, `alpha` 1 (l'opacité se règle au
 * calque, spec Q6), `thicknessLocked` faux, `color` un gris neutre (une photo n'a
 * pas UNE couleur : la recoloration la refuse).
 */
export interface ImageRec extends ObjetCommun {
  forme: 'image'
  /** SHA-256 (hex) de l'original dans le magasin — la clef qui le GARDE à la purge. */
  img: string
  /** Taille de l'original ORIENTÉ (EXIF appliqué), en texels. */
  w: number
  h: number
  /**
   * L'HOMOGRAPHIE texel → px de DESSIN relatifs à `originX/originY` (9 réels, en
   * ligne : [m0 m1 m2 ; m3 m4 m5 ; m6 m7 m8], le point (u, v) du texel va en
   * ((m0u+m1v+m2)/q, (m3u+m4v+m5)/q) avec q = m6u+m7v+m8). L'UNITÉ ET LE REPÈRE
   * MÊMES que les anneaux d'un aplat et les points d'un trait (leçon n°50) : le
   * monde est `origine + m(texel) / drawZoom`, si bien que toute transformation
   * qui sait reposer un aplat sait reposer une image. Affine tant que m6 = m7 = 0.
   * En f64 : la persistance la rend AU BIT. Immuable comme `points` — une
   * transformation en crée une neuve.
   */
  m: Float64Array
  filtre: FiltreImage
  /** Désaturer / Atténuer (image-T8a) — `null` : neutre. */
  couleur: CouleurImage | null
  /** Les ajustements de couleur (image-T8b), dans l'ordre — `null` : aucun. Appliqués
   * AVANT Désaturer / Atténuer (la photo pâle reste la dernière étape). */
  ajustements: readonly OpPhoto[] | null
}

export type StrokeRec = TraitRec | AplatRec | ImageRec
/** Les genres qui ne sont PAS des traits — ceux que porte `forme`. */
export type FormeObjet = AplatRec['forme'] | ImageRec['forme']

/** Témoins de complétude (leçon n°80) : un genre ajouté à l'union sans être
 * posé ici ne compile pas, donc aucun lecteur ne l'accepterait par oubli. */
const FORMES_CONNUES: Record<FormeObjet, true> = { aplat: true, image: true }
const PEINTURES_CONNUES: Record<Peinture['genre'], true> = { unie: true, degrade: true }

/** Ce `forme` lu sur le disque ou dans un fichier est-il un genre que CE build
 * sait lire ? (`undefined` = un trait, toujours lisible.) Fonction hissée,
 * comme les prédicats d'outil ci-dessus (leçon n°11). */
export function formeConnue(f: unknown): f is FormeObjet | undefined {
  return f === undefined || (typeof f === 'string' && Object.prototype.hasOwnProperty.call(FORMES_CONNUES, f))
}

/** Même question pour la peinture d'un aplat (`peinture.genre`). */
export function genrePeintureConnu(g: unknown): g is Peinture['genre'] {
  return typeof g === 'string' && Object.prototype.hasOwnProperty.call(PEINTURES_CONNUES, g)
}

/** Le témoin d'un `switch` EXHAUSTIF sur `forme` : un genre de plus dans l'union
 * rend son `default` incompilable, donc le site doit décider. Ne s'exécute pas. */
export function genreInattendu(x: never): never {
  throw new Error(`genre d'objet inattendu : ${String((x as { forme?: unknown } | null)?.forme)}`)
}

/**
 * LA NOTE D'UNE CARTE PLATE SOUS LA GOMME (bloc 7, gomme comme Procreate) — son
 * bout y est arrondi (`tipGomme`, tools.ts). Ici, dans le module FEUILLE : le
 * panneau (tools.ts) et le Studio (brushstudio.ts) la montrent tous deux, et
 * brushstudio.ts n'importe de tools.ts que des types (tools.ts l'importe déjà).
 */
export const NOTE_BOUT_ARRONDI = 'Bout arrondi sous la gomme : PDF et SVG ne gomment pas un bout carré'
export const NOTE_BOUT_ARRONDI_DETAIL =
  'Une gomme à bout carré ne se découpe pas encore : elle garderait sa bande, que l’export vectoriel n’efface pas. Fuseaux, pointe, pression et lissage de la carte passent.'
