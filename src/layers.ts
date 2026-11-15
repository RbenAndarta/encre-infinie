import { jeton } from './theme'
import {
  Container,
  Matrix,
  Rectangle,
  RenderContainer,
  RenderTarget,
  RenderTexture,
  Sprite,
  Texture,
  TilingSprite,
  type Renderer,
} from 'pixi.js'
import { ChunkField, type VueCamera } from './chunkfield'
import { FONDU_S, etatChunks, meshesDeChunk } from './chunks'
import { grainFrame } from './grain'
import { ADVANCED_MODE, BlendPass, NATIVE_BLENDS, SHADER_MODE, type BlendKind } from './blendmodes'
import { MasqueArdoise, PasseBruit, PasseChroma, PasseCombine, PasseFlou, PasseGlitch, PasseMasque, PassePerspective, PasseSeuil, PasseTrame, SHARPEN_RAYON_TEXELS, fxLibelle, fxNeutre, signatureMasque, type EtatFlou } from './fx'
import type { MasqueTrait } from './fx'
import type { StrokeRec } from './types'
import type { StrokeGeometry } from './tessellate'
import type { Camera } from './camera'
import { ereDe as ereDansPlanchers } from './order'
import { aTete, marqueurStencil, poserTete, retirerTete, sousFilet, marqueursInertes } from './stencilere'
import { rangSous } from './order'
import { nomBorne } from './citer'

export type { BlendKind } from './blendmodes'

/**
 * Vague 3 — calques (docs/vague3-calques.md). Chaque calque possède son
 * ChunkField (chunks + depth par trait, inchangés) et son conteneur de
 * meshes individuels (traits verrouillés + moteur legacy). La composition
 * passe par UN RenderTarget MSAA+depth partagé (piège vérifié : une
 * RenderTexture nue n'a PAS de depth buffer — le depth test des chunks
 * serait silencieusement faux) et UN accumulateur effacé au papier, où
 * chaque calque est blitté avec son opacité et son blend mode natif GL.
 * Mémoire constante quel que soit le nombre de calques ; alloué
 * paresseusement : zéro coût tant qu'un seul calque existe (chemin direct
 * strictement identique à l'actuel — bancs ?seed inchangés).
 */

export interface LayerRec {
  /** Identifiant stable (persistance) — l'ordre vient de la liste. */
  id: number
  name: string
  visible: boolean
  /** 0..1 — appliquée au calque APLATI (sémantique « glaze »). */
  opacity: number
  blend: BlendKind
  /** Alpha Lock : les tracés ne peignent que sur l'encre existante. */
  alphaLock?: boolean
  /**
   * DRAWING ASSIST (8.5) — ce calque cale-t-il ses tracés sur le guide ?
   *
   * Par CALQUE et pas globalement, comme Procreate : on garde un calque libre
   * pour ce qui ne suit pas la règle. Champ OPTIONNEL, absent tant qu il vaut
   * faux — un document d avant la 8.5 se relit sans lui.
   */
  assisted?: boolean
  /**
   * LE CALQUE DE RÉFÉRENCE DU POT DE PEINTURE (ColorDrop T7, `remplissage/spec.md`
   * § 1.6) — « Reference » de Procreate : quand il existe, le pot lit SES lignes
   * (la source) et remplit le calque ACTIF (la cible) — le flux d'encrage (traits
   * sur « Encrage », couleurs sur un calque dessous). UN SEUL par document
   * (`LayerStack.setEncrage`) ; masqué, il compte encore (Q6). Champ OPTIONNEL,
   * absent tant qu'il vaut faux.
   *
   * ⚠️ « encrage » et pas « référence » DANS LE CODE : l'image de référence
   * (`reference.ts`, une image HORS document) porte déjà ce mot — deux sens, deux
   * noms (même piège que `locked` / `thicknessLocked`). L'interface dit « Calque
   * de référence », badge « Réf. ».
   */
  encrage?: boolean
  /**
   * VERROU DE CALQUE (vague 6, T15 — Procreate « Lock »). Rien n'y entre et
   * rien n'en sort : ni tracé, ni gomme, ni sélection, ni dépôt de traits
   * venus d'ailleurs. Le calque reste VISIBLE et se compose normalement —
   * verrouiller n'est pas masquer, et c'est toute la différence avec l'œil.
   *
   * À ne PAS confondre avec `alphaLock` (qui restreint où l'encre se dépose,
   * pas si elle se dépose) ni avec le verrou d'ÉPAISSEUR d'un trait
   * (`StrokeRec.thicknessLocked`). Les trois portaient le mot « lock » ; c'est
   * la T15 qui a séparé les sens.
   */
  locked?: boolean
  /** Masque d'écrêtage (3C) : le calque n'est visible que sur l'encre du
   * calque de base en dessous (premier non-écrêté). Le drapeau est POSÉ sur
   * le calque ; l'effet est POSITIONNEL (rangée du bas = jamais écrêtée,
   * redevient actif dès qu'un calque repasse dessous — façon Procreate). */
  clip?: boolean
  /**
   * LE PLANCHER D'ÉCRÊTAGE (A62 B7) — posé quand la BASE de ce calque écrêté a
   * été fusionnée vers le bas dans `base` : le masque ne retient plus que
   * l'encre de `base` d'`order` ≥ `p` (l'ancienne base, et ce qu'on dessinera
   * ensuite), pas l'encre que `base` avait avant la fusion. Ne vaut QUE tant que
   * la base effective du calque est `base` (`plancherClipDe`) : désécrêté ou
   * déplacé ailleurs, il se tait. Optionnel : absent = le masque est toute la
   * base, comme avant.
   */
  clipPlancher?: { base: number; p: number }
  /** Groupe (3D, dossiers Procreate) : id du groupe d'appartenance.
   * INVARIANT : les membres d'un groupe sont CONSÉCUTIFS dans la pile
   * (maintenu par les opérations, jamais par normalisation silencieuse). */
  groupId?: number
  /**
   * FLOU GAUSSIEN du calque (vague 9, T5) — rayon en unités MONDE, absent ou 0
   * = aucun flou, donc aucune passe du tout.
   *
   * C'est un ATTRIBUT DE CALQUE et non une cuisson, et c'est LA décision de la
   * tranche : un flou n'a aucune expression dans « une couleur par trait », il
   * ne peut donc pas se réécrire dans le document comme le font les quatre
   * corrections de couleur (voie V, T1→T4). Les deux issues étaient (1) le
   * garder vivant et le rejouer à chaque frame, (2) le cuire en raster une fois
   * pour toutes. La (2) contredit le zoom infini — un raster cuit à une échelle
   * est faux à toutes les autres — et l'arbitrage-mère de la vague la refuse.
   * D'où (1) : le calque PORTE son flou, le rendu le rejoue, `⌘Z` le retire, et
   * le rayon reste en unités monde donc le flou suit le dessin.
   *
   * Champ OPTIONNEL, absent tant qu'il vaut zéro — un document d'avant la T5 se
   * relit sans lui (même facture que `assisted` et `locked`).
   *
   * ⚠️ HÉRITÉ DE LA T5, LU MAIS PLUS ÉCRIT depuis la T6 : les effets vivent
   * désormais dans `fx` (plusieurs par calque). Il reste ici pour que les
   * documents enregistrés par la T5 se relisent — `migrerFx` le replie dans
   * `fx.flou` au chargement. À supprimer quand plus aucun document de cette
   * fenêtre-là ne circule ; d'ici là, le retirer PERDRAIT le flou de Reda.
   */
  flou?: number
  /**
   * EFFETS RASTER DU CALQUE (vague 9, T6) — un réglage par PASSE, appliquées
   * dans l'ordre déclaré `ORDRE_FX`. Absent = aucun effet, donc aucune passe.
   *
   * ─────────── POURQUOI UNE CARTE ET NON UN SEUL EFFET À LA FOIS ───────────
   *
   * La T5 portait `flou: number` : un calque, un effet. La T6 en ajoute trois,
   * et il fallait trancher. « Un seul à la fois, avec remplacement » aurait été
   * plus simple à écrire, mais il demande à l'interface de dire « poser Netteté
   * va retirer ton flou » et à l'utilisateur d'y consentir — un état qu'on
   * détruit en silence, ou une question de plus à chaque geste.
   *
   * La carte est retenue, et son coût est BORNÉ PAR CONSTRUCTION : un calque ne
   * peut pas porter plus d'effets qu'il n'existe de passes déclarées (quatre
   * aujourd'hui), et chacune court-circuite sur son propre neutre. Le pire cas
   * par frame est donc connu d'avance et mesurable, ce qu'une pile libre
   * d'effets répétables n'aurait pas offert.
   *
   * L'ORDRE est déclaré une fois (`ORDRE_FX`) et ne dépend pas de l'ordre où
   * l'utilisateur les a posés : deux calques portant les mêmes effets rendent
   * la même image, ce qui est la seule règle qu'on puisse expliquer. Le prix,
   * dit au dossier : on ne peut pas demander « bruite PUIS floute » — l'ordre
   * est celui du moteur, pas du geste.
   *
   * Procreate, lui, CUIT chaque ajustement : la question ne s'y pose pas, et
   * c'est justement parce que nos effets restent vivants qu'elle se pose ici.
   */
  fx?: Record<string, Record<string, number>>
  /**
   * MASQUE DES EFFETS (vague 9, T9 — le « mode Pencil » du handbook) : les
   * zones du calque où ses effets s'appliquent.
   *
   * Des TRAITS, pas un raster — la même matière que l'encre, donc juste à toute
   * échelle. L'ardoise de couverture qu'on en tire vit à l'échelle de la vue et
   * n'est JAMAIS persistée.
   *
   * UN masque par CALQUE et non par passe : une ardoise au lieu de quatre, un
   * seul geste, et une phrase explicable — « cette zone du calque reçoit ses
   * effets ». Prix assumé, au dossier : flouter une zone et bruiter l'autre
   * demande deux calques.
   *
   * ⚠️ LE NEUTRE DU MASQUE EST « PAS DE MASQUE », ET IL VAUT EFFET PLEIN.
   * Absent ou vide, les effets s'appliquent PARTOUT — surtout pas « rien ne
   * passe ». Un masque vide qui éteindrait les effets ferait disparaître le
   * travail de quelqu'un au premier trait de gomme de masque.
   */
  fxMasque?: MasqueTrait[]
  /** Complémente la couverture (le « Inverser » du masque). */
  fxMasqueInverse?: boolean
}

/**
 * L'ORDRE DES PASSES, et il fait loi — jamais l'ordre où l'utilisateur a posé
 * ses effets. Deux calques portant les mêmes effets doivent rendre la même
 * image ; un ordre par historique de geste rendrait ça indémontrable.
 *
 * Le choix de CET ordre : les deux flous d'abord (ils étalent la matière),
 * la netteté ensuite (elle réagit à ce qui est là, et l'appliquer avant un flou
 * reviendrait à l'effacer), le bruit en dernier (il se pose SUR l'image finie —
 * un bruit flouté n'est plus du bruit, c'est une tache).
 *
 * T7 — LUEUR ET ABERRATION s'insèrent APRÈS la netteté et AVANT le bruit, et
 * les deux places se justifient :
 *
 * - **`bloom` après `sharpen`** : la lueur émane de ce que l'œil verra, donc de
 *   l'image déjà nette. Avant, la netteté rehausserait les bords de la lueur
 *   elle-même — on affûterait un halo, ce qui est le contraire de ce qu'on lui
 *   demande.
 * - **`bloom` AVANT `noise`** : c'est le choix qui change le plus l'image, et
 *   il est délibéré. Après le bruit, le seuil du bloom verrait des grains
 *   clairs isolés et allumerait une lueur autour de CHAQUE grain — une image
 *   qui scintille. Avant, la lueur est celle du dessin, et le bruit se pose
 *   dessus comme sur le reste.
 * - **`chroma` après `bloom`** : l'aberration est un défaut d'OBJECTIF, elle
 *   s'applique donc à l'image formée, lueur comprise — un halo réel se
 *   décompose lui aussi en franges colorées.
 *
 * T8 — deux places de plus :
 *
 * - **`persp` avec les FLOUS**, juste après le mouvement : c'est un flou, il
 *   étale la matière, et tout ce qui réagit au contenu (netteté, seuil de
 *   lueur) doit voir la matière déjà étalée. Le mettre après la lueur ferait
 *   traîner le halo en éventail — un effet qu'on peut vouloir, mais qui n'est
 *   plus « la lueur de ce dessin ».
 * - **`glitch` AVANT `trame`, et c'est la nature des deux qui tranche** : un
 *   glitch est un défaut de SIGNAL — il corrompt l'image AVANT qu'elle soit
 *   imprimée — tandis qu'une trame est un défaut de TIRAGE. Dans cet ordre, la
 *   trame imprime une image déjà corrompue, ce qui est la chaîne réelle. Dans
 *   l'autre, le glitch déchirerait des points de trame déjà posés : lisible
 *   aussi, mais c'est l'histoire d'un tirage abîmé après coup, pas d'un signal
 *   corrompu. Deux images, deux récits ; on garde celui de la chaîne physique.
 * - **`trame` EN DERNIER, après le bruit** : une trame est ce qui IMPRIME
 *   l'image finie. Tout ce qui la précède est le dessin ; elle, c'est le
 *   tirage. La poser avant le bruit ferait bruiter les points de trame
 *   eux-mêmes, donc casserait la régularité qui fait qu'on la lit comme une
 *   trame.
 */
export const ORDRE_FX: readonly string[] = ['flou', 'motion', 'persp', 'sharpen', 'bloom', 'chroma', 'noise', 'glitch', 'trame']

/** Le « aucun effet » partagé, rendu par `fxActifs` au cas neutre. Une constante
 * et non un `[]` neuf : la fonction est appelée par calque et par frame dans la
 * boucle de composition. Elle n'est jamais mutée — ses appelants ne font que la
 * parcourir. */
const VIDE_FX: ReadonlyArray<{ passe: string; r: Record<string, number> }> = []
/** Le « aucun masque » partagé — jamais muté, seulement parcouru. */
const VIDE_MASQUE: readonly MasqueTrait[] = []

/**
 * CE CALQUE PORTE-T-IL UN EFFET RASTER ? — sur l'ENREGISTREMENT seul, sans
 * passer par la pile.
 *
 * C'est le prédicat que `syncMode` interroge pour forcer le chemin composite, et
 * il doit rester lisible depuis un `LayerRec` NU : `syncMode` tourne pendant
 * `addLayer`, à un instant où la scène n'est pas encore dans `byId`.
 *
 * ⚠️ IL A DÉJÀ MORDU, à la T6, et de la façon exacte que la T5 avait documentée :
 * en passant de `flou: number` à la carte `fx`, j'ai changé le champ ÉCRIT sans
 * changer le champ LU ici. Le prédicat ne voyait plus rien, le document restait
 * en chemin DIRECT, et les passes ne tournaient tout simplement pas — quatre
 * images bit-identiques au banc, effets « posés » dans le document et invisibles
 * à l'écran. C'est la leçon n°52/63 pour la troisième fois : une capacité qui
 * exige une ressource du render target doit l'EXIGER, et le site qui l'exige
 * doit lire la même vérité que celui qui l'écrit.
 *
 * ⚠️ ET IL NE LIT QUE `rec.fx` — le repli vers le `rec.flou` hérité a été RETIRÉ
 * (relevé par la relecture adverse). Il n'y avait pas de bug vivant, mais ce
 * repli faisait de ce site le SEUL défensif sur les quatre lecteurs de « ce
 * calque porte-t-il des effets » (`fxActifs`, `fxSignature`, `fxEngage` lisent
 * `rec.fx` seul) : l'accord des quatre reposait donc sur un invariant tenu
 * ailleurs, pendant que le commentaire d'à côté affirmait une unité qui
 * n'existait pas. C'est le mécanisme EXACT de la récidive 52/63 — pas son
 * symptôme, son mécanisme. Un lecteur défensif de plus n'aurait fait
 * qu'institutionnaliser la divergence.
 *
 * L'invariant est donc porté par `migrerFx` SEUL, et il est écrit là-bas.
 */
export function fxPorteEffet(rec: LayerRec): boolean {
  if (rec.fx === undefined) return false
  for (const [passe, r] of Object.entries(rec.fx)) {
    if (!fxNeutre(passe, r)) return true
  }
  return false
}

/**
 * L'INVARIANT DE LA CARTE D'EFFETS, et le seul endroit qui le tienne :
 *
 *   **tout `LayerRec` qui entre dans la pile a sa carte `fx` à jour, et
 *   `rec.flou` n'est plus lu par personne après ce point.**
 *
 * Tous les lecteurs (`fxActifs`, `fxPorteEffet`, `fxSignature`, `fxEngage`)
 * dérivent de `rec.fx` seul, sans repli — c'est ce qui les rend d'accord par
 * construction plutôt que par vigilance répétée quatre fois.
 *
 * D'où l'obligation, pour tout chemin qui fait entrer un enregistrement venu
 * d'ailleurs, de passer par ici. Les trois qui existent sont couverts :
 * `addLayer(rec)` (undo d'une suppression, duplication, collage, restauration),
 * `restoreAll` (chargement du disque) et la lecture `.encre`. **Un quatrième
 * chemin d'entrée devra appeler `migrerFx` — c'est ici que le doute se ferme,
 * jamais dans un lecteur.**
 *
 * Idempotente : un enregistrement déjà migré n'est pas touché.
 */
export function migrerFx(rec: LayerRec): LayerRec {
  if (rec.flou !== undefined && rec.flou > 0 && rec.fx?.flou === undefined) {
    rec.fx = { ...(rec.fx ?? {}), flou: { rayon: rec.flou } }
  }
  return rec
}

/** Groupe de calques (3D) — décision Reda 2026-07-20 : zéro cuisson, zéro
 * perte. Le groupe est PASS-THROUGH pour la composition (chaque membre
 * garde son blend/opacité sur le fond, comme Procreate) : seul son œil
 * entre dans la visibilité effective des membres. */
export interface LayerGroup {
  id: number
  name: string
  visible: boolean
  /** Replié dans le panneau (état d'UI, persisté comme Procreate). */
  collapsed: boolean
}

/** Nombre max de calques. La mémoire de composition est CONSTANTE quel
 * que soit le nombre (RT partagé + accumulateurs) et les calques vides
 * sont sautés à la composition — le coût réel suit le CONTENU visible,
 * pas le compte. 64 = garde-fou anti-pathologique, pas une limite d'usage
 * (demande Reda : « autant que je veux »). */
export const MAX_LAYERS = 64

/** Bitmap d'une vignette du panneau Calques (bloc 7, Calques T1) : le 2× d'une
 * vignette affichée 68 × 44. L'extraction se plafonne à la MÊME largeur que la
 * toile qui la reçoit — deux cotes écrites à deux endroits finiraient par
 * diverger, et une extraction plus étroite que sa toile y serait agrandie floue. */
export const VIGNETTE_W = 136
export const VIGNETTE_H = 88

/** Papier — identique au fond de scène et aux tuiles. */
const PAPER_RGBA: [number, number, number, number] = [0xf7 / 255, 0xf5 / 255, 0xf0 / 255, 1]

/**
 * FOND D'USINE — la valeur d'un document NEUF, et l'état initial de la pile.
 * Exportée depuis la 7.4 : ouvrir un autre document doit remettre le fond à
 * l'usine quand le document ouvert n'en enregistre pas, et le programme ne doit
 * connaître qu'UNE valeur d'usine (la relire ici plutôt que la recopier).
 */
export const FOND_USINE: { color: string; visible: boolean } = { color: '#f7f5f0', visible: true }

/** Les planchers d'un calque qui n'en a pas (A40) — lu, jamais écrit. */
const AUCUN_PLANCHER: readonly number[] = []

/**
 * Mémo du troc de champs du REJEU (T8). Opaque à l'appelant — il le reçoit de
 * `rejeuDebut` et le rend à `rejeuFin`, sans jamais avoir à le lire : la scène
 * qu'il désigne est privée à ce module, et c'est très bien ainsi.
 */
export type RejeuMemo = Array<{
  sc: LayerScene
  /** Le champ DE TRAVAIL, mis de côté intact le temps du rejeu. */
  champ: ChunkField
  meshesVisible: boolean
  /** Même raison que `meshesVisible`, pour les masques de gomme en cours de
   * déplacement : une bande laissée là creuserait un trou anachronique dès la
   * première image de la vidéo. */
  dragEraseVisible: boolean
  /**
   * Visibilité des champs des AUTRES NŒUDS (zoom ∞, T2a), mémorisée nœud par
   * nœud. Ils s'éteignent pendant un rejeu pour la raison EXACTE des meshes :
   * ce sont des traits que la vidéo n'a pas encore posés, et les laisser
   * allumés les ferait apparaître dès l'image 1.
   *
   * Vide en T2a (aucun trait ne naît hors racine) — écrit maintenant parce
   * qu'une branche qu'on ajoute quand l'état arrive est une branche qu'on
   * oublie (classe n°49). */
  noeudsVisibles: Array<[number, boolean]>
  /**
   * A116-0 — LES CHAMPS DE NŒUD DE TRAVAIL, mis de côté intacts comme `champ` :
   * le rejeu les troque contre une map NEUVE, où `fieldFor` crée les champs de
   * nœud du rejeu (hébergés par le champ de rejeu, détruits avec lui). Avant, il
   * ne troquait que le champ racine : un trait d'un nœud ≠ 0 était remonté dans
   * le champ de nœud VIVANT, éteint — absent de la vidéo, et cuit une SECONDE
   * fois dans ce champ, qui revenait après le rejeu (`banc:rejeu-noeuds`).
   */
  noeuds: Map<number, ChunkField>
  /** Les meshes et les bandes déplacées des GROUPES D'ÈRE (A40), éteints pour
   * les raisons exactes de `meshesVisible` et `dragEraseVisible` : [groupe,
   * meshes visibles, bandes visibles]. Vide hors calque à planchers. */
  eresVisibles: Array<[GroupeEre, boolean, boolean]>
}>

interface LayerScene {
  rec: LayerRec
  /** [(gommes en déplacement), chunks.layer, meshes, (liveMesh si actif)] —
   * rendu direct ou en RT. */
  root: Container
  /** LE CHAMP DE LA RACINE (nœud 0) — celui qui existait avant la phase 2, et
   * dont l'identité comme le conteneur ne bougent pas d'un iota. */
  chunks: ChunkField
  /**
   * LES CHAMPS DES AUTRES NŒUDS (zoom ∞, phase 2, T2a) — un champ de chunks par
   * (calque, nœud), exactement le motif de `fieldFor(layerId)` prolongé d'un
   * cran. **VIDE en T2a**, et ce n'est pas un oubli : aucun trait ne naît hors
   * racine tant que T2b+T3 ne sont pas là ensemble.
   *
   * Il existe quand même dès maintenant pour une raison précise : chaque boucle
   * qui parcourt les champs (`layout`, `shift`, `maintain`, `destroy`, l'échange
   * du rejeu) doit le parcourir AUSSI. Les écrire toutes pendant que la map est
   * vide, c'est la seule façon de garantir qu'aucune ne sera oubliée le jour où
   * elle ne le sera plus — la classe n°49 prise à l'envers : on liste les
   * branches AVANT que l'état n'existe.
   */
  chunksParNoeud: Map<number, ChunkField>
  /** Meshes individuels (verrouillés + legacy), zIndex = `order` (moteur-ordre :
   * l'empilement est DÉCOUPLÉ de l'id — un morceau découpé a un id neuf). */
  meshes: Container
  /** Bandes de GOMME PIXEL en cours de déplacement — rendues AVANT le champ,
   * comme l'aperçu de gomme vive : elles n'écrivent qu'une profondeur, et tout
   * ce qui suit est rejeté là où elles passent. `null` tant qu'aucune gomme de
   * ce calque n'a été déplacée (alloué à la demande). */
  dragErase: Container | null
  /**
   * LES ÈRES > 0 DU CALQUE (constat A40, cf. `ereDe` dans `order.ts`) — un
   * groupe de rendu par plancher, rangés par plancher croissant JUSTE APRÈS
   * `meshes` (et avant le ruban vif, ajouté en dernier) : tout ce qui dessine
   * l'ère d'avant — bandes, chunks, champs de nœud, meshes individuels — est
   * passé quand le groupe commence, donc ses bandes ne peuvent plus le mordre.
   * Même tampon de profondeur que le reste du calque : une bande d'ère 0 (sans
   * plancher, dessinée en tête de tout) mord toujours toutes les ères.
   *
   * VIDE sur tout calque sans plancher : la scène est alors exactement celle
   * d'avant la tranche.
   */
  eres: Map<number, GroupeEre>
}

/** Le groupe de rendu d'une ère > 0 (A40) — le patron de la scène en réduction :
 * [bandes déplacées (0), chunks du champ racine (1), chunks des champs de nœud
 * (2), meshes individuels (3)], par zIndex. */
interface GroupeEre {
  root: Container
  meshes: Container
  dragErase: Container | null
}

/**
 * LA VUE D'UN NŒUD, SOUS LA FORME QU'UN CHAMP DE CHUNKS CONSOMME (zoom ∞, T3).
 *
 * `ChunkField` range de la géométrie dans les unités du nœud de ses traits, et
 * projette avec la pose qu'on lui donne. Lui donner la pose COMPOSÉE de la
 * racine — ce que faisaient `layout` et `maintain` pour TOUS les champs — était
 * juste tant que tous les champs étaient à la racine, et faux d'un facteur
 * 2^(32·profondeur) à la seconde où un champ de nœud porte de l'encre : le
 * chunk serait posé à des milliards de pixels de sa place, et son LOD demandé à
 * une échelle d'un autre étage (n°50 — deux référentiels dans un même produit).
 *
 * UN SEUL OBJET, réutilisé — mais l'objet n'est pas tout ce qui se paie :
 * `poserVue` ALLOUE une chaîne (`table.chaine()`) dès que le nœud n'est pas
 * celui de la caméra, donc deux fois par nœud et par frame (`layout` +
 * `maintain`). C'est la dette **C1** du registre, étendue de la pioche au
 * rendu : borné par le nombre de champs de nœud — pas par le nombre d'entrées —
 * et nul aujourd'hui, la map étant vide.
 *
 * Sa durée de vie est celle d'UN appel : `ChunkField` recopie les huit scalaires
 * en tête de `layout` et ne garde aucune référence (`maintain`/`pickRebake` ne
 * lisent que `zoom`, dans l'appel même). Ce n'est donc pas un état au sens de la
 * classe n°49 — écrit puis lu sans qu'aucun appel ne s'intercale, la discipline
 * de `camera._cx/_cy`.
 */
class VueNoeud implements VueCamera {
  x = 0
  y = 0
  zoom = 1
  viewW = 0
  viewH = 0
  angle = 0
  cosA = 1
  sinA = 0
  /** La MÊME expression que `Camera.worldToScreenX/Y` et que
   * `Camera.noeudVersEcran`, opérande pour opérande — au nœud de la caméra les
   * trois rendent le même bit. (Aucun appelant de `ChunkField` ne les emploie
   * aujourd'hui ; l'interface les demande, et une projection qui mentirait
   * serait pire qu'absente.) */
  worldToScreenX(wx: number, wy: number): number {
    return (wx - this.x) * this.zoom * this.cosA - (wy - this.y) * this.zoom * this.sinA + this.viewW / 2
  }
  worldToScreenY(wx: number, wy: number): number {
    return (wx - this.x) * this.zoom * this.sinA + (wy - this.y) * this.zoom * this.cosA + this.viewH / 2
  }
}

/** Taille de la clé du cache de tracé (`LayerStack.cleDe`). */
const CLE_N = 22

function clesEgales(a: Float64Array, b: Float64Array): boolean {
  for (let i = 0; i < CLE_N; i++) if (a[i] !== b[i]) return false
  return true
}

/**
 * L'EMPREINTE du contenu caché : nombre de nœuds et somme des `uid` (exacts, en
 * f64), plus un mélange FNV des propriétés qui changent l'image d'un nœud.
 * Aucun tableau alloué : les bits d'un f64 passent par une vue partagée.
 *
 * `etrangers` : les vues dessinables qui ne sont PAS des meshes de chunk
 * (images, aplats, traits verrouillés, loupes, aperçus de découpe…) et les
 * nœuds filtrés ou masqués. Leur image peut changer sans qu'aucune propriété
 * lue ici ne bouge — un uniforme, une texture qui finit de charger. La
 * tranche 1 ne les suit pas : un seul suffit à refuser le cache (`cacheTrace`),
 * et la marche s'arrête à lui.
 */
const empreinte = { n: 0, uids: 0, h: 0, etrangers: 0 }
const MIX_F64 = new Float64Array(1)
const MIX_I32 = new Int32Array(MIX_F64.buffer)

function mixer(h: number, v: number): number {
  MIX_F64[0] = v
  h = Math.imul(h ^ MIX_I32[0]!, 0x01000193)
  return Math.imul(h ^ MIX_I32[1]!, 0x01000193)
}

function empreinteDe(c: Container): void {
  // Le premier étranger suffit à refuser le cache : inutile de payer le reste
  // de la marche (garde m3).
  if (empreinte.etrangers > 0) return
  // Un marqueur INERTE (tête, encadrement, couleur) ne dessine rien : ni du
  // contenu, ni un étranger (garde B7).
  if (marqueursInertes.has(c)) return
  empreinte.n++
  empreinte.uids += c.uid
  let h = empreinte.h
  h = mixer(h, c.uid)
  h = mixer(h, (c.visible ? 2 : 0) | (c.renderable ? 1 : 0))
  h = mixer(h, c.zIndex)
  h = mixer(h, c.alpha)
  h = mixer(h, c.tint)
  h = mixer(h, c.x)
  h = mixer(h, c.y)
  h = mixer(h, c.scale.x)
  h = mixer(h, c.scale.y)
  h = mixer(h, c.rotation)
  h = mixer(h, c.children.length)
  empreinte.h = h
  // Un nœud masqué ou non dessinable ne dessine rien de ses descendants : ses
  // deux bits suffisent.
  if (!c.visible || !c.renderable) return
  // Une VUE qui n'est pas un mesh de chunk — qu'elle ait des enfants ou non —,
  // et tout nœud filtré ou masqué : leur image peut changer sans qu'aucune
  // propriété lue ici ne bouge (garde m2).
  const filtres = c.filters
  if (
    ((c as unknown as { renderPipeId?: string }).renderPipeId !== undefined && !meshesDeChunk.has(c)) ||
    c.mask != null ||
    (filtres !== undefined && filtres !== null && filtres.length > 0)
  ) {
    empreinte.etrangers++
    return
  }
  const k = c.children
  if (k.length === 0) return
  // L'ordre des enfants est celui que le RENDU verra — `sortChildren` est ce
  // que `collectRenderables` ferait de toute façon, et il est sans effet quand
  // rien n'a bougé.
  if (c.sortableChildren) c.sortChildren()
  for (let i = 0; i < k.length; i++) empreinteDe(k[i]!)
}

/** Un conteneur a-t-il du CONTENU — un enfant qui n'est pas un marqueur inerte
 * (garde B7) ? Les marqueurs sont en tête : on s'arrête au premier autre. */
function aDesEnfants(c: Container): boolean {
  for (const e of c.children) if (!marqueursInertes.has(e)) return true
  return false
}

function ajusterTexture(t: RenderTexture | null, w: number, h: number, res: number): void {
  if (t !== null && (t.width !== w || t.height !== h || t.source.resolution !== res)) t.resize(w, h, res)
}

export class LayerStack {
  /** Seul enfant de la scène : root direct (1 calque) ou sprite composé. */
  readonly host = new Container()
  /** Notifié sur changement STRUCTUREL (liste/actif/nom/visibilité). */
  onChange: (() => void) | null = null
  activeId = 0

  private scenes: LayerScene[] = []
  private byId = new Map<number, LayerScene>()
  /** id → position dans la pile, reconstruit aux seuls changements
   * structurels : orderIndex() doit rester O(1) SANS closure (il est
   * appelé par trait pendant la cuisson des tuiles — revue hot-path). */
  private orderById = new Map<number, number>()
  private nextId = 0
  private live: Container | null = null
  /** Aperçu de la gomme pixel : rendu AVANT les chunks (premier enfant du
   * root actif) — il écrit sa profondeur, les traits dessinés ensuite sont
   * rejetés là où il passe (effacement live). */
  private liveErase: Container | null = null
  /** Solo (maintien sur la case de visibilité) : état de VUE, ni persisté
   * ni historisé — null = pas de solo. */
  soloId: number | null = null
  /** Sélection SECONDAIRE (modèle Procreate Primary/Secondary) : état de
   * VUE comme le Solo, ni persisté ni historisé. Le Primary est `activeId`
   * et n'y figure jamais. Vit ICI et non dans le panneau parce que l'OUTIL
   * de sélection doit le lire : la transformation s'applique à tous les
   * calques choisis (handbook Procreate §Organize). */
  readonly secondary = new Set<number>()

  /** Calque concerné par les opérations en LOT — lasso (sélection, dépla-
   * cement, copier/couper vers calques, suppression) et réordonnancement de
   * calques. Le TRACÉ (dessin, gomme) reste, lui, sur le seul Primary. */
  inSelectionGroup(layerId: number): boolean {
    return layerId === this.activeId || this.secondary.has(layerId)
  }
  /** Fond de canvas (rangée « Background » de Procreate) : couleur + œil.
   * Masqué → mode composite forcé (base transparente) + damier dessous. */
  readonly background = { ...FOND_USINE }
  private bgRGBA: [number, number, number, number] = PAPER_RGBA
  /**
   * CAPTURE EN COURS (vague 7, T1 — export PNG/JPEG). Deux effets, et deux
   * seulement :
   *  - le DAMIER de transparence ne s'exporte jamais : c'est une convention
   *    d'affichage, pas un pixel du document (décision B du plan de vague) ;
   *  - `fondTransparent` fait céder le fond du canvas pour cette capture, sans
   *    toucher au modèle (`background.visible`) : passer par le vrai réglage
   *    rebasculerait le mode de composition et reconstruirait le panneau deux
   *    fois pour un état qui doit revenir identique.
   *
   * Posé et retiré dans la MÊME tâche synchrone par l'exporteur (`finally`) :
   * aucune frame ne peut s'intercaler, donc aucune branche de montage, de
   * cuisson ou de vignette n'a à le connaître. C'est ce qui le distingue d'un
   * drapeau de geste (leçon n°49) — il n'a pas de durée.
   */
  capture: { fondTransparent: boolean } | null = null
  /**
   * IMAGE DE RÉFÉRENCE SOUS L'ENCRE (constat A22 de l'atelier) — le conteneur
   * de `reference.ts`, posé par l'hôte quand l'image est montée SOUS l'encre,
   * `null` quand elle est au-dessus. Un pointeur et non un import : l'image
   * reste hors du document, `LayerStack` ne sait que la rendre dans le fond de
   * l'accumulateur (`compose`). Lu une fois par frame, jamais écrit ici.
   */
  referenceSous: Container | null = null
  private maintainCursor = 0
  private composite = false
  /** Vue dense couverte par les tuiles : chunks cachés, accumulateur en
   * base TRANSPARENTE (les tuiles restent visibles dessous — jamais de
   * bascule binaire d'un plan entier, règle tranche D). */
  private farMode = false

  // Ressources de composition partagées (paresseuses, jamais par calque).
  private msaaRT: RenderTarget | null = null
  private blitSprite: Sprite | null = null
  /** Parent du sprite de blit : le blendMode de la RACINE d'une passe de
   * rendu est ignoré par Pixi (groupBlendMode n'est calculé que via la
   * chaîne parent, updateRenderGroupTransforms) — on rend donc TOUJOURS ce
   * conteneur, jamais le sprite nu. Bug trouvé par Reda (« aucune
   * différence entre les modes »). */
  private blitRoot = new Container()
  /** Accumulateurs en PING-PONG : les modes natifs blittent dans le
   * courant ; un mode avancé lit le courant (backdrop) et écrit dans le
   * jumeau, puis bascule. Le jumeau et la passe sont paresseux (zéro coût
   * tant qu'aucun mode avancé n'est utilisé). */
  private accumA: RenderTexture | null = null
  private accumB: RenderTexture | null = null
  private accumCur: 0 | 1 = 0
  private blendPass: BlendPass | null = null
  /** Damier de transparence sous l'accumulateur (fond de canvas masqué). */
  private checker: TilingSprite | null = null
  /** Masque d'écrêtage : copie du calque de BASE de la chaîne courante
   * (alpha lu par la passe de fusion). Paresseux — zéro coût sans écrêtage. */
  private clipTex: RenderTexture | null = null
  /** Parent du quad de fusion (même règle de racine que blitRoot). */
  private blendRoot = new Container()
  private accumSprite: Sprite | null = null
  private nothing = new Container()
  /** Passe d'effet raster (T5) — paresseuse : rien n'existe tant qu'aucun flou
   * n'a été demandé, et le chemin neutre ne la traverse jamais. */
  private flouPass: PasseFlou | null = null
  private combinePass: PasseCombine | null = null
  private bruitPass: PasseBruit | null = null
  private seuilPass: PasseSeuil | null = null
  private chromaPass: PasseChroma | null = null
  private perspPass: PassePerspective | null = null
  private tramePass: PasseTrame | null = null
  private glitchPass: PasseGlitch | null = null
  private masquePass: PasseMasque | null = null
  private masqueArdoise: MasqueArdoise | null = null
  /** Version du masque : incrémentée à chaque mutation. C'est elle qui distingue
   * « la caméra n'a pas bougé » de « le masque a changé » pour le mémo de
   * l'ardoise — sans elle, peindre sous une caméra immobile ne re-rasteriserait
   * rien (le défaut de l'onglet de la T6, transposé). */
  private masqueVersion = 0
  /** Deux ardoises pleine taille pour les passes qui ne sont pas le flou
   * (netteté, bruit). Elles n'appartiennent PAS à `PasseFlou`, donc une passe
   * qui reçoit une sortie de flou peut écrire ici sans lire et écrire la même
   * texture — le piège de chaînage déjà fermé côté flou. Paresseuses. */
  private fxScratch: [RenderTexture | null, RenderTexture | null] = [null, null]

  /** Une ardoise pleine taille qui n'est ni `a` ni `b`. Deux suffisent : une
   * passe lit au plus deux entrées et n'en écrit qu'une. */
  private ardoiseLibre(a: Texture, b: Texture | null, w: number, h: number, res: number): RenderTexture {
    for (let i = 0; i < 2; i++) {
      if (this.fxScratch[i] === null) {
        this.fxScratch[i] = RenderTexture.create({ width: w, height: h, resolution: res, dynamic: true })
      } else {
        const t = this.fxScratch[i]!
        if (t.width !== w || t.height !== h || t.source.resolution !== res) t.resize(w, h, res)
      }
    }
    const t0 = this.fxScratch[0]!
    return t0 !== a && t0 !== b ? t0 : this.fxScratch[1]!
  }
  /** Texture du RT MSAA, sous sa forme blittable. Extraite d'`ensureResources`
   * parce que le blit a maintenant DEUX sources possibles : le calque nu, ou le
   * calque passé par un effet. */
  private blitTexMsaa: Texture | null = null

  constructor(
    private renderer: Renderer,
    private strokes: StrokeRec[],
    private tessellate: (s: StrokeRec, detail: number) => StrokeGeometry,
  ) {
    this.addLayer() // calque par défaut (id 0)
  }

  // ---------------------------------------------------------------- modèle

  /** Ordre bas → haut. */
  layers(): readonly LayerRec[] {
    return this.scenes.map((s) => s.rec)
  }

  get active(): LayerRec {
    return this.byId.get(this.activeId)!.rec
  }

  /** Racine de rendu du calque ACTIF — la même que les vignettes extraient.
   * Exposée pour la pipette (T10), qui sait prélever soit le composite à
   * l'écran, soit ce calque-ci : deux réponses différentes sous un calque
   * translucide, et c'est tout l'intérêt de la bascule. */
  activeRoot(): Container {
    return this.byId.get(this.activeId)!.root
  }

  /** Racine de rendu d'un calque QUELCONQUE — `null` s'il n'existe plus (pas de
   * repli sur le bas de pile : un calque supprimé ne reçoit rien). Exposée pour
   * l'aperçu de la gomme « tous les calques » (A41), qui range une sœur du ruban
   * de gomme vif en PREMIER enfant de chaque calque de la portée. */
  rootOf(id: number): Container | null {
    return this.byId.get(id)?.root ?? null
  }

  count(): number {
    return this.scenes.length
  }

  orderIndex(id: number): number {
    return this.orderById.get(id) ?? -1
  }

  /** Le mode de fusion ENGAGÉ d'un calque, pour les tuiles (A44, 2e moitié) :
   * elles en cuisent les modes NATIFS (Produit, Écran, Ajout), les autres en
   * normal. Pendant l'aperçu au survol, le mode d'ORIGINE (`fusionsAvantApercu`) :
   * une tuile cuite pendant le survol ne garde pas un mode abandonné. */
  blendOf(id: number): BlendKind {
    return this.fusionsAvantApercu.get(id) ?? this.byId.get(id)?.rec.blend ?? 'normal'
  }

  /** Le mode d'origine des calques en APERÇU de fusion (`setBlendApercu`) — vidé
   * au retour à l'origine (survol quitté, ou clic sur le mode d'origine) et à
   * l'engagement (`setBlend`). Les tuiles le lisent (`blendOf`) : l'aperçu ne les
   * recuit pas — un `tiles.clear()` par mode survolé ferait clignoter le champ
   * lointain en papier (même règle que le grain et le fond, `main.ts`). */
  private fusionsAvantApercu = new Map<number, BlendKind>()

  /** Opacité effective pour les tuiles : 0 si masqué (Solo compris). Un
   * calque écrêté dont la base est masquée est invisible aussi, comme dans
   * `compose` (chaîne sans support). L'écrêtage lui-même se cuit dans la
   * tuile (A44, `clipBaseOf`) ; les blend modes NATIFS aussi (`blendOf`), les
   * autres y restent approximés en normal (leçon n°31 : les tuiles ne vivent
   * qu'aux échelles où l'à-peu-près ne ment pas trop). */
  alphaOf(id: number): number {
    const sc = this.byId.get(id)
    if (!sc || !this.effVisible(sc.rec)) return 0
    if (this.soloId === null && this.isClipped(id)) {
      const base = this.clipBaseRec(id)
      if (base && !this.effVisible(base)) return 0
    }
    return sc.rec.opacity
  }

  /** Base d'écrêtage EFFECTIVE pour les tuiles (A44) : l'id de la base quand le
   * calque est écrêté (drapeau posé, pas rangée du bas) hors Solo — le calque
   * isolé se montre BRUT, comme dans `compose` (`clipOn`) ; −1 sinon. */
  clipBaseOf(id: number): number {
    if (this.soloId !== null || !this.isClipped(id)) return -1
    return this.clipBaseRec(id)?.id ?? -1
  }

  /**
   * ÉPOQUE DES CHAÎNES D'ÉCRÊTAGE (A44), lue par les tuiles qui cuisent
   * l'écrêtage : elles se recuisent quand elle bouge. Une chaîne est
   * POSITIONNELLE — sa base est le premier calque non écrêté en dessous — donc
   * un changement de STRUCTURE de la pile la recompose sans toucher un trait :
   * un calque vide glissé entre la base et l'écrêté change la base, et aucune
   * invalidation par bbox ne le voit. Deux écrivains, et ce sont les seuls :
   *  - `reindex`, passage OBLIGÉ de l'ajout, de la suppression, du déplacement,
   *    du réordonnancement et de la restauration de la pile — donc aussi de
   *    leurs annulations, qui rappellent ces mêmes méthodes, du collage, de la
   *    duplication, de la fusion, du chargement et de l'import ;
   *  - `setClip`.
   * `reindex` ne la bouge que si la pile porte un calque écrêté : sans
   * écrêtage, aucune recuisson de plus. (Supprimer le DERNIER écrêté ne
   * recompose aucune autre chaîne — un écrêté n'est la base de personne — et ses
   * traits, retirés, invalident déjà leurs tuiles.)
   */
  chainesEpoque = 0

  /** Écrêtage EFFECTIF (positionnel) : drapeau posé ET pas rangée du bas. */
  isClipped(id: number): boolean {
    const i = this.orderIndex(id)
    return i > 0 && this.scenes[i]!.rec.clip === true
  }

  /** Calque de BASE d'un calque écrêté : premier non-écrêté en dessous
   * (existe toujours — la rangée du bas n'est jamais écrêtée). */
  clipBaseRec(id: number): LayerRec | null {
    let i = this.orderIndex(id)
    if (i <= 0 || this.scenes[i]!.rec.clip !== true) return null
    for (i--; i > 0; i--) {
      if (this.scenes[i]!.rec.clip !== true) break
    }
    return this.scenes[i]!.rec
  }

  has(id: number): boolean {
    return this.byId.has(id)
  }

  /** Crée un calque au-dessus de l'actif (ou à `index`, ou depuis `rec`
   * pour un redo/restore). Retourne null si plafond atteint. */
  addLayer(rec?: LayerRec, index?: number): LayerRec | null {
    if (this.scenes.length >= MAX_LAYERS) return null
    const r: LayerRec = rec
      ? migrerFx({ ...rec })
      : {
          id: this.nextId,
          name: `Calque ${this.nextId + 1}`,
          visible: true,
          opacity: 1,
          blend: 'normal',
        }
    if (r.id >= this.nextId) this.nextId = r.id + 1
    const at =
      index !== undefined
        ? Math.max(0, Math.min(index, this.scenes.length))
        : this.scenes.length === 0
          ? 0
          : this.orderIndex(this.activeId) + 1
    const scene = this.makeScene(r)
    this.scenes.splice(at, 0, scene)
    this.byId.set(r.id, scene)
    this.reindex()
    this.applyVisibility()
    this.setActive(r.id)
    this.syncMode()
    this.onChange?.()
    return r
  }

  /** Supprime un calque (ses traits doivent déjà être retirés par
   * l'appelant). Refuse s'il n'en reste qu'un. */
  deleteLayer(id: number): { rec: LayerRec; index: number } | null {
    if (this.scenes.length <= 1) return null
    const index = this.orderIndex(id)
    if (index < 0) return null
    const scene = this.scenes[index]!
    this.scenes.splice(index, 1)
    this.byId.delete(id)
    this.secondary.delete(id) // jamais de calque mort dans la sélection
    this.fusionsAvantApercu.delete(id) // ni d'aperçu de fusion orphelin (A44)
    this.reindex()
    if (this.activeId === id) {
      this.setActive(this.scenes[Math.min(index, this.scenes.length - 1)]!.rec.id)
    }
    // le liveMesh ne nous appartient pas : jamais détruit avec un calque
    if (this.live && this.live.parent === scene.root) this.live.removeFromParent()
    if (this.liveErase && this.liveErase.parent === scene.root) this.liveErase.removeFromParent()
    if (this.soloId === id) {
      // Supprimer le calque en Solo réaffiche TOUTE la pile : `applyVisibility`
      // va écrire `sc.root.visible` faux→vrai partout, donc changer le sujet
      // des captures. Ça se passait déjà bien, mais par effet de bord (entrer
      // en Solo avait touché tout le monde) — on rend la propriété DIRECTE
      // plutôt qu'émergente. Chemin froid (leçon n°51).
      this.soloId = null
      for (const sc of this.scenes) this.touch(sc.rec.id)
    }
    this.applyVisibility()
    // Ressources GPU du calque : chunks détruits explicitement (geometry +
    // buffers — mesh.destroy() seul ne suffit pas, méta-piège n°6).
    for (const f of this.champs(scene)) f.destroy()
    scene.root.destroy({ children: true })
    this.syncMode()
    this.onChange?.()
    return { rec: scene.rec, index }
  }

  /** Réordonne (indices dans la pile). Retourne false si sans effet. */
  moveLayerIndex(from: number, to: number): boolean {
    if (from === to || from < 0 || to < 0 || from >= this.scenes.length || to >= this.scenes.length)
      return false
    const [sc] = this.scenes.splice(from, 1)
    this.scenes.splice(to, 0, sc!)
    this.reindex()
    this.onChange?.()
    return true
  }

  setActive(id: number): void {
    if (!this.byId.has(id)) return
    this.epoqueRendu++
    this.activeId = id
    this.secondary.delete(id) // le Primary n'est jamais aussi Secondary
    const root = this.byId.get(id)!.root
    if (this.liveErase) root.addChildAt(this.liveErase, 0)
    if (this.live) root.addChild(this.live)
    this.onChange?.()
  }

  setOpacity(id: number, v: number): void {
    const sc = this.byId.get(id)
    if (!sc) return
    sc.rec.opacity = Math.max(0, Math.min(1, v))
    this.syncMode()
  }

  setVisible(id: number, v: boolean): void {
    const sc = this.byId.get(id)
    if (!sc) return
    sc.rec.visible = v
    this.applyVisibility()
    // `applyVisibility` écrit sur `sc.root`, la CIBLE même de l'extraction
    // des vignettes : sans ce touch, le mémo d'intérim ferait traverser le
    // basculement de l'œil à une vignette périmée (caméra garée).
    this.touch(id)
    this.onChange?.()
  }

  /** Visibilité effective (Solo prime sur la case). */
  effVisible(rec: LayerRec): boolean {
    if (this.soloId !== null) return rec.id === this.soloId
    if (!rec.visible) return false
    // l'œil du GROUPE éteint tous ses membres (pass-through sinon)
    if (rec.groupId !== undefined) {
      const g = this.groups.get(rec.groupId)
      if (g && !g.visible) return false
    }
    return true
  }

  // ------------------------------------------------------- groupes (3D)

  /** Groupes par id. Un enregistrement peut survivre VIDE le temps de la
   * session (l'undo d'une suppression de calques doit retrouver le groupe) ;
   * seuls les groupes habités sont persistés/affichés. */
  readonly groups = new Map<number, LayerGroup>()
  private nextGroupId = 1

  groupOf(layerId: number): LayerGroup | null {
    const sc = this.byId.get(layerId)
    if (!sc || sc.rec.groupId === undefined) return null
    return this.groups.get(sc.rec.groupId) ?? null
  }

  /** Membres d'un groupe, en ordre de pile (bas → haut). */
  membersOf(gid: number): number[] {
    const out: number[] = []
    for (const sc of this.scenes) if (sc.rec.groupId === gid) out.push(sc.rec.id)
    return out
  }

  /** Assigne un groupe à des calques (SUPPOSÉS consécutifs — le caller
   * réordonne d'abord). gid explicite = restauration par l'historique. */
  assignGroup(memberIds: number[], name: string, gid?: number): LayerGroup {
    const id = gid ?? this.nextGroupId++
    if (id >= this.nextGroupId) this.nextGroupId = id + 1
    let g = this.groups.get(id)
    if (!g) {
      g = { id, name, visible: true, collapsed: false }
      this.groups.set(id, g)
    }
    for (const mid of memberIds) {
      const sc = this.byId.get(mid)
      if (sc) sc.rec.groupId = id
    }
    this.markGroupDirty(id)
    this.onChange?.()
    return g
  }

  /** Dissout un groupe : les calques restent, seuls les liens partent. */
  dissolveGroup(gid: number): void {
    for (const sc of this.scenes) {
      if (sc.rec.groupId === gid) delete sc.rec.groupId
    }
    this.groups.delete(gid)
    // plus de groupe → plus de vignette d'entête à entretenir
    this.groupThumbDirty.delete(gid)
    this.groupInterimPose.delete(gid)
    this.onChange?.()
  }

  /** Fait entrer/sortir UN calque d'un groupe (drop dans/hors du bloc). */
  setLayerGroup(layerId: number, gid: number | undefined): void {
    const sc = this.byId.get(layerId)
    if (!sc) return
    const old = sc.rec.groupId
    if (gid === undefined) delete sc.rec.groupId
    else sc.rec.groupId = gid
    // le membre-set change des DEUX côtés du déplacement
    if (old !== undefined) this.markGroupDirty(old)
    if (gid !== undefined) this.markGroupDirty(gid)
    this.onChange?.()
  }

  setGroupVisible(gid: number, v: boolean): void {
    const g = this.groups.get(gid)
    if (!g) return
    g.visible = v
    this.applyVisibility()
    // même raison que setVisible : la cible des captures change pour tous
    // les membres — leurs vignettes sont à ré-examiner
    for (const mid of this.membersOf(gid)) this.touch(mid)
    this.onChange?.()
  }

  renameGroup(gid: number, name: string): void {
    const g = this.groups.get(gid)
    if (!g) return
    g.name = name
    this.onChange?.()
  }

  setGroupCollapsed(gid: number, v: boolean): void {
    const g = this.groups.get(gid)
    if (!g) return
    g.collapsed = v
    // replié → l'entête doit porter le composite frais des membres
    this.markGroupDirty(gid)
    this.onChange?.()
  }

  /** Groupes HABITÉS, pour la persistance (les vides ne survivent pas à
   * la session). */
  groupsList(): LayerGroup[] {
    const inhabited = new Set<number>()
    for (const sc of this.scenes) {
      if (sc.rec.groupId !== undefined) inhabited.add(sc.rec.groupId)
    }
    return [...this.groups.values()].filter((g) => inhabited.has(g.id)).map((g) => ({ ...g }))
  }

  /** Restauration au chargement. */
  loadGroups(groups: LayerGroup[]): void {
    this.groups.clear()
    for (const g of groups) {
      // A67 : un nom de groupe géant (document empoisonné AVANT la borne de
      // l'importeur) est ramené à `NOM_MAX` à la relecture — le panneau ne gèle plus.
      const court = typeof g.name === 'string' ? nomBorne(g.name) : null
      this.groups.set(g.id, court === null ? { ...g } : { ...g, name: court })
      if (g.id >= this.nextGroupId) this.nextGroupId = g.id + 1
    }
    this.applyVisibility()
  }

  /** Visibilité effective par id, en O(1) — pour le chemin de sélection,
   * qui la teste par TRAIT et ne peut pas se permettre de chercher le rec. */
  visibleById(layerId: number): boolean {
    const sc = this.byId.get(layerId)
    return sc !== undefined && this.effVisible(sc.rec)
  }

  /** Bascule le Solo (re-solo du même calque = sortie). */
  toggleSolo(id: number): void {
    this.soloId = this.soloId === id ? null : id
    this.applyVisibility()
    // le Solo change la visibilité EFFECTIVE de TOUTE la pile, pas d'un
    // seul calque : toutes les vignettes sont à ré-examiner (cf. setVisible)
    for (const sc of this.scenes) this.touch(sc.rec.id)
    this.onChange?.()
  }

  private applyVisibility(): void {
    for (const sc of this.scenes) sc.root.visible = this.effVisible(sc.rec)
  }

  setBlend(id: number, b: BlendKind): void {
    const sc = this.byId.get(id)
    if (!sc) return
    sc.rec.blend = b
    this.fusionsAvantApercu.delete(id)
    this.syncMode()
    // A44 (2e moitié) : les tuiles cuisent la fusion NATIVE du calque — la fusion
    // engagée les fait recuire (les six écrivains passent ici, n°66). TOUJOURS, pas
    // « si elle change » : le panneau l'a déjà écrite par l'aperçu au survol
    // (`setBlendApercu`), l'engagement arrive à valeur égale.
    this.surFusionChangee?.(id)
    this.onChange?.()
  }

  /** Une fusion de calque a été ENGAGÉE (`setBlend`) : `main.ts` y fait recuire
   * les tuiles du champ lointain (A44, 2e moitié). */
  surFusionChangee: ((id: number) => void) | null = null

  /** APERÇU d'un mode de fusion (Calques T5) — la facture de `setOpacity` :
   * l'écriture et le mode de composition, SANS `onChange`. Le panneau ne se
   * reconstruit pas sous la pointe qui survole la liste des modes ; ni
   * historique ni persistance : c'est `onBlend` qui engage (main.ts). */
  setBlendApercu(id: number, b: BlendKind): void {
    const sc = this.byId.get(id)
    if (!sc) return
    // A44 : l'origine retenue au premier mode survolé, oubliée au retour
    const origine = this.fusionsAvantApercu.get(id) ?? sc.rec.blend
    if (b === origine) this.fusionsAvantApercu.delete(id)
    else this.fusionsAvantApercu.set(id, origine)
    sc.rec.blend = b
    this.syncMode()
  }

  /** LE CALQUE DE RÉFÉRENCE (ColorDrop T7) : son id, `null` sans. Le premier de la
   * pile s'il y en avait deux (un ⌘Z de suppression qui en ramène un second —
   * l'unicité est tenue par `setEncrage`, la lecture reste définie). */
  encrageId(): number | null {
    for (const l of this.layers()) if (l.encrage === true) return l.id
    return null
  }

  /** Pose le calque de référence (`null` : aucun) — et l'ÔTE de tout autre : un
   * seul par document (spec § 1.6). */
  setEncrage(id: number | null): void {
    for (const l of this.layers()) {
      const sc = this.byId.get(l.id)
      if (!sc) continue
      if (l.id === id) sc.rec.encrage = true
      else if (sc.rec.encrage !== undefined) delete sc.rec.encrage
    }
    this.onChange?.()
  }

  /** DRAWING ASSIST par calque (8.5). Même facture que `setAlphaLock`. */
  setAssisted(id: number, v: boolean): void {
    const sc = this.byId.get(id)
    if (!sc) return
    sc.rec.assisted = v
    this.onChange?.()
  }

  setAlphaLock(id: number, v: boolean): void {
    const sc = this.byId.get(id)
    if (!sc) return
    sc.rec.alphaLock = v
    if (v) this.lockEver = true
    this.syncMode()
    this.onChange?.()
  }

  /**
   * VERROU DE CALQUE (T15). Aucun appel à `syncMode()` : contrairement à
   * l'Alpha Lock, verrouiller ne change RIEN au rendu — pas de blend custom,
   * pas d'exigence de render target, aucune raison de rebasculer le mode de
   * composition. C'est une règle d'ENTRÉE, pas une règle de peinture, et c'est
   * exactement ce qui la rend gratuite.
   */
  setLocked(id: number, v: boolean): void {
    const sc = this.byId.get(id)
    if (!sc) return
    sc.rec.locked = v || undefined
    this.onChange?.()
  }

  /** Ce calque refuse-t-il qu'on le touche ? Un id inconnu répond « non » —
   * l'appelant a déjà d'autres raisons de refuser dans ce cas. */
  isLocked(id: number): boolean {
    return this.byId.get(id)?.rec.locked === true
  }

  /** Le plancher d'écrêtage EFFECTIF d'un calque (A62 B7) : `p` tant que sa base
   * effective est celle de la fusion qui l'a posé, 0 sinon (O(pile) au plus,
   * `clipBaseRec`). */
  plancherClipDe(id: number): number {
    const sc = this.byId.get(id)
    const cp = sc?.rec.clipPlancher
    if (cp === undefined || !this.isClipped(id)) return 0
    return this.clipBaseRec(id)?.id === cp.base ? cp.p : 0
  }

  /** Pose (ou retire) le plancher d'écrêtage d'un calque — et l'ÈRE qu'il ouvre
   * dans sa base, pour que le masque puisse la séparer (`compose`). */
  setClipPlancher(id: number, v: { base: number; p: number } | undefined): void {
    const sc = this.byId.get(id)
    if (!sc) return
    if (v === undefined) delete sc.rec.clipPlancher
    else {
      sc.rec.clipPlancher = { base: v.base, p: v.p }
      this.ajouterPlancher(v.base, v.p)
    }
    this.chainesEpoque++
  }

  setClip(id: number, v: boolean): void {
    const sc = this.byId.get(id)
    if (!sc) return
    sc.rec.clip = v
    this.chainesEpoque++
    this.syncMode()
    this.onChange?.()
  }

  /** Réordonne TOUTE la pile selon une liste d'ids (bas → haut) — undo du
   * déplacement groupé Primary/Secondary. Refuse une liste incohérente. */
  reorder(order: number[]): boolean {
    const next: LayerScene[] = []
    for (const id of order) {
      const sc = this.byId.get(id)
      if (!sc || next.includes(sc)) return false
      next.push(sc)
    }
    if (next.length !== this.scenes.length) return false
    this.scenes = next
    this.reindex()
    this.onChange?.()
    return true
  }

  /** Le document contient des traits verrouillés (dessinés ou chargés) :
   * le blend DST_ALPHA exige un render target par calque → composite. */
  notifyLockedContent(): void {
    if (this.lockEver) return
    this.lockEver = true
    this.syncMode()
  }
  private lockEver = false

  /** Le document contient de la GOMME PIXEL (dessinée, chargée ou copiée).
   * Son mécanisme est le DEPTH BUFFER : la bande de gomme écrit sa
   * profondeur avant l'opaque, et les traits plus anciens sont rejetés là
   * où elle passe. Or le chemin direct rend dans le backbuffer, qui n'offre
   * pas ce tampon — la gomme n'y fait alors RIEN, en silence.
   * MESURÉ (bug trouvé par Reda via une fusion) : sur un document à UN
   * calque, un coup de gomme n'ouvrait aucun trou ; ajouter un calque —
   * donc basculer en composite — le faisait apparaître aussitôt. Même
   * raison que `lockEver` pour l'Alpha Lock : la fonction exige un render
   * target par calque, donc le composite. */
  notifyEraseContent(): void {
    if (this.eraseEver) return
    this.eraseEver = true
    this.syncMode()
  }
  private eraseEver = false

  /**
   * DES TUILES DE CALQUE SONT MONTRÉES (moteur de brosses, D3′a,
   * `couverture/tuiles.ts`) — ou plus aucune. Une tuile REMPLACE le pixel du
   * calque sous son masque (blend `none`) : dans le backbuffer du chemin direct,
   * elle effacerait le papier et l'image de référence qu'il porte — elle exige un
   * render target par calque, à fond transparent, donc le composite (leçon n°52,
   * la forme de `lockEver` / `eraseEver`).
   *
   * Mais PAS « à vie » comme eux : leur exigence est celle du CONTENU (une bande
   * de gomme agit à chaque frame), celle-ci n'est que celle d'un AFFICHAGE. Sans
   * tuile montrée (sélection, geste, zoom non cuit…), le sas des traits doux se
   * rend par le chemin d'avant, direct sur un document à un calque — le sas y
   * coûte ×1,3 à ×1,6 de moins qu'en composite (mesuré, 50 grands doux, dpr 2).
   * Appelé par le gestionnaire à chaque frame, ne bascule qu'au changement ;
   * jamais pour un document sans trait doux.
   */
  exigerCompositeDoux(v: boolean): void {
    if (v === this.douxExige) return
    this.douxExige = v
    this.syncMode()
  }
  private douxExige = false

  /**
   * LE DOCUMENT PORTE DES IMAGES (calque-image T3, spec § 2.3-4) — ou plus aucune.
   * Une image se rend dans le champ de son calque, à la PROFONDEUR de son `order` :
   * l'encre plus récente la recouvre, la gomme pixel la troue. Le chemin direct
   * rend au backbuffer, sans profondeur fiable (leçon n°52) : une photo seule dans
   * un document à un calque y passerait PAR-DESSUS le dessin qu'on fait dessus.
   * Elle exige donc le composite, par la STRUCTURE et non par un drapeau « Ever »
   * (leçon n°79) : l'hôte passe `images vivantes > 0`, tenu aux seules portes de
   * naissance et de mort des images (naissance, suppression, résurrection, document
   * vidé — le motif de `noteInk`). Ne bascule qu'au changement.
   */
  exigerCompositeImages(v: boolean): void {
    if (v === this.imagesExige) return
    this.imagesExige = v
    this.syncMode()
  }
  private imagesExige = false

  /**
   * L'APERÇU D'UN DÉGRADÉ VERROUILLÉ (G3b, cibles « Sur l'encre » et « Calque
   * écrêté ») — ou plus. L'aperçu se mélange en `alpha-lock` : il LIT l'alpha de
   * sa destination, que seul le render target d'un calque porte (leçon n°52 ; le
   * backbuffer du chemin direct est opaque partout, l'aperçu y couvrirait la vue).
   * Exigence d'AFFICHAGE, pas de contenu : posée à l'ouverture de la séance,
   * retirée à sa fin, quelle que soit la sortie — une séance annulée rend le
   * document à son chemin exact d'avant (le motif de `fxApercu`). L'aplat posé,
   * lui, exige le composite par `notifyLockedContent`.
   */
  exigerCompositeDegrade(v: boolean): void {
    if (v === this.degradeExige) return
    this.degradeExige = v
    this.syncMode()
  }
  private degradeExige = false

  /**
   * AUTOUR DE L'EXTRACTION D'UNE VIGNETTE (D3′a) : `true` juste avant, `false`
   * juste après. Une extraction rend la racine du calque dans une cible SANS
   * profondeur : une tuile de calque y passerait sur l'encre plus récente qu'elle
   * remplace d'ordinaire par le test de profondeur. L'hôte cache ses tuiles le
   * temps de la capture (le sas reprend l'image) — `null` : rien à faire.
   */
  surExtraction: ((avant: boolean) => void) | null = null
  /**
   * LES BORNES MONDE (racine) DU CONTENU QUI N'EST PAS DANS LES CHUNKS d'un
   * calque — les IMAGES (calque-image, constat A91), posées par `main.ts`. Le
   * cadrage des vignettes ne lisait que `contentBounds` des chunks : un calque
   * qui ne porte qu'une photo n'avait aucun cadre, et comme le DOCUMENT le dit
   * non vide (compteur d'encre), sa vignette n'était ni vidée ni capturée — vide
   * à vie ; avec un trait de plus, cadrée sur le trait seul. Même unité que
   * `contentBounds` (monde de la racine, n°50).
   */
  bornesHorsChamp: ((layerId: number) => { x0: number; y0: number; x1: number; y1: number } | null) | null = null

  /** Le cadre CONTENU d'un calque pour sa vignette : chunks ∪ hors champ (A91). */
  /**
   * ═══ A3 — LE CADRE ÉCRAN D'UNE VIGNETTE : L'ENCRE DANS LA VUE COURANTE ═══
   *
   * Une vignette montre ce que ses calques ont DANS LA VUE : l'encre de la
   * racine (champ + hors champ, `bornesVignette`) ET celle de chaque champ de
   * nœud joignable depuis la caméra (la chaîne, et les voisins rendus — jamais un
   * écarté, A97b). Deux bbox de nœuds différents ne s'unissent pas en MONDE (n°50) ;
   * leurs PROJECTIONS à l'écran, si : c'est le seul repère commun, et c'est celui
   * du cadrage (`updateThumbs` le borne à l'écran). Avant, un calque portant de
   * l'encre de nœud était SAUTÉ — sa vignette ne se rafraîchissait plus jamais,
   * vide si toute son encre était en profondeur (constat A3).
   *
   * La racine garde le chemin d'avant, AU BIT : l'union MONDE de ses bornes
   * projetée UNE fois (`worldRectToScreen`). Les nœuds s'y ajoutent à l'écran.
   * ⚠️ SEULE L'ENCRE QUI COUPE L'ÉCRAN compte (`w × h`) : vue d'un étage, l'encre
   * de la racine posée ailleurs se projette à 10¹³ px — unie au bloc de l'étage,
   * elle noyait le cadre (une vignette d'écran entier, quasi vide). Une source
   * HORS de l'écran est écartée ; à la racine seule, rien ne change (hors écran,
   * le cadre d'avant tombait de toute façon sous les seuils de `updateThumbs` :
   * la dernière bonne vignette était gardée).
   * `null` : aucune encre bornée qui coupe l'écran, dans aucun champ joignable.
   */
  private cadreEcran(scenes: readonly LayerScene[], camera: Camera, w: number, h: number): [number, number, number, number] | null {
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (const sc of scenes) {
      const box = this.bornesVignette(sc)
      if (!box) continue
      if (box.x0 < x0) x0 = box.x0
      if (box.y0 < y0) y0 = box.y0
      if (box.x1 > x1) x1 = box.x1
      if (box.y1 > y1) y1 = box.y1
    }
    let sx0 = Infinity
    let sy0 = Infinity
    let sx1 = -Infinity
    let sy1 = -Infinity
    if (x0 <= x1) {
      const r = camera.worldRectToScreen(x0, y0, x1, y1)
      if (r[2] >= 0 && r[0] <= w && r[3] >= 0 && r[1] <= h) [sx0, sy0, sx1, sy1] = r
    }
    let vuePosee = false
    for (const sc of scenes) {
      if (sc.chunksParNoeud.size === 0) continue
      for (const [nd, f] of sc.chunksParNoeud) {
        if (this.noeudsEcartes.has(nd)) continue
        const b = f.contentBounds()
        if (b === null) continue
        const v = this.vuePourNoeud(camera, nd)
        vuePosee = true
        if (v === null || !Number.isFinite(v.zoom) || v.zoom <= 0) continue
        // les quatre coins, par la vue de SON nœud (même projection que le champ)
        const kc = v.zoom * v.cosA
        const ks = v.zoom * v.sinA
        let a0 = Infinity
        let b0 = Infinity
        let a1 = -Infinity
        let b1 = -Infinity
        for (let c = 0; c < 4; c++) {
          const X = (c & 1 ? b.x1 : b.x0) - v.x
          const Y = (c & 2 ? b.y1 : b.y0) - v.y
          const sx = X * kc - Y * ks + v.viewW / 2
          const sy = X * ks + Y * kc + v.viewH / 2
          if (sx < a0) a0 = sx
          if (sy < b0) b0 = sy
          if (sx > a1) a1 = sx
          if (sy > b1) b1 = sy
        }
        // hors de l'écran : écartée (cf. la doc)
        if (a1 < 0 || a0 > w || b1 < 0 || b0 > h) continue
        if (a0 < sx0) sx0 = a0
        if (b0 < sy0) sy0 = b0
        if (a1 > sx1) sx1 = a1
        if (b1 > sy1) sy1 = b1
      }
    }
    // la vue de la caméra remise derrière (convention de `vuePourNoeud`)
    if (vuePosee) camera.poserVue(camera.node)
    return sx0 <= sx1 && Number.isFinite(sx0) && Number.isFinite(sy0) && Number.isFinite(sx1) && Number.isFinite(sy1) ? [sx0, sy0, sx1, sy1] : null
  }

  /** LA POSE d'un extrait d'intérim (A3) : à la racine la pose composée d'avant ;
   * dans un étage la pose LOCALE du nœud (la composée y perd ses derniers bits —
   * deux poses distinctes y comparaient égales, l'intérim ne se refaisait plus). */
  private cleDePose(camera: Camera): { x: number; y: number; z: number; a: number; nd: number } {
    if (camera.node === 0) return { x: camera.x, y: camera.y, z: camera.zoom, a: camera.angle, nd: 0 }
    camera.poserVue(camera.node)
    return { x: camera.vueX, y: camera.vueY, z: camera.vueZoom, a: camera.angle, nd: camera.node }
  }
  /** CONTRE-PREUVE du banc A3 (`banc:a3-vignette-profonde`) : l'avant-A3. */
  sabotageA3SauterNoeuds = false

  private memePose(p: { x: number; y: number; z: number; a: number; nd: number } | undefined, q: { x: number; y: number; z: number; a: number; nd: number }): boolean {
    return p !== undefined && p.x === q.x && p.y === q.y && p.z === q.z && p.a === q.a && p.nd === q.nd
  }

  private bornesVignette(sc: LayerScene): { x0: number; y0: number; x1: number; y1: number } | null {
    const a = sc.chunks.contentBounds()
    const b = this.bornesHorsChamp?.(sc.rec.id) ?? null
    if (a === null || b === null) return a ?? b
    return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }
  }

  // ------------------------------------------------ planchers de gomme (A40)

  /**
   * LES PLANCHERS DE CHAQUE CALQUE (constat A40) — les `plancher` de ses bandes
   * de gomme, et les `plancherVerrou` de ses objets sous Alpha Lock (A62), triés,
   * sans doublon. Ils découpent le calque en ÈRES (`ereDe`,
   * `order.ts`) que le champ et la scène dessinent l'une après l'autre.
   *
   * UN tableau par calque, jamais remplacé : les champs du calque (racine, nœuds,
   * rejeu) en gardent la RÉFÉRENCE et le lisent à chaque trait routé. Il survit
   * à la scène (un calque supprimé puis rendu par ⌘Z retrouve ses ères) et ne se
   * vide qu'au remplacement du document (`restoreAll`) ou se reconstruit après
   * une compaction des ordres (`refairePlanchers`).
   *
   * Enregistré à la NAISSANCE d'une bande (`ajouterPlancher`, via `addStroke` et
   * le recalage des copies), donc avant tout montage : rechargement, fusion,
   * duplication posent leurs traits puis la frame suivante les monte, ère connue.
   * Jamais retiré en session : une bande effacée peut revenir par ⌘Z, et une ère
   * vide ne coûte qu'un conteneur.
   */
  private planchers = new Map<number, number[]>()

  /** Les planchers d'un calque, en LECTURE (les tuiles) — sans rien créer. */
  planchersDe(layerId: number): readonly number[] {
    return this.planchers.get(layerId) ?? AUCUN_PLANCHER
  }

  /** LE tableau d'un calque, créé vide au besoin — celui que ses champs gardent. */
  private tableauPlanchers(layerId: number): number[] {
    let pl = this.planchers.get(layerId)
    if (pl === undefined) {
      pl = []
      this.planchers.set(layerId, pl)
    }
    return pl
  }

  /** Enregistre un plancher (idempotent). Hors chemin chaud : une fois par bande
   * recopiée ou relue. */
  ajouterPlancher(layerId: number, p: number): void {
    if (!(p > 0)) return
    const pl = this.tableauPlanchers(layerId)
    let lo = 0
    let hi = pl.length
    while (lo < hi) {
      const mi = (lo + hi) >> 1
      if (pl[mi]! < p) lo = mi + 1
      else hi = mi
    }
    if (pl[lo] !== p) pl.splice(lo, 0, p)
  }

  /** Le plus haut plancher ENREGISTRÉ, tous calques confondus — supprimés compris
   * (leur registre survit, cf. ci-dessus) ; 0 sans plancher. L'ouverture d'un
   * créneau d'ordre (pot de peinture T4) refuse de déplacer une ère. */
  plancherMax(): number {
    let m = 0
    for (const pl of this.planchers.values()) if (pl.length > 0 && pl[pl.length - 1]! > m) m = pl[pl.length - 1]!
    return m
  }

  /** Les planchers RECONSTRUITS sur le document (après une compaction des
   * ordres, qui les a recalés) — en place, les champs gardent leurs références. */
  refairePlanchers(strokes: readonly StrokeRec[]): void {
    for (const pl of this.planchers.values()) pl.length = 0
    const avaient = [...this.planchersVerrou].filter(([, pl]) => pl.length > 0).map(([id]) => id)
    for (const pl of this.planchersVerrou.values()) pl.length = 0
    try {
      this.refaireDepuis(strokes)
    } finally {
      // Un calque qui n'a PLUS de plancher de verrou est désarmé (B3) : ses
      // champs et ses têtes de conteneur perdent leurs marqueurs.
      for (const id of avaient) if (!this.verrouille(id)) this.desarmer(id)
    }
  }

  private refaireDepuis(strokes: readonly StrokeRec[]): void {
    // LES PLANCHERS D'ÉCRÊTAGE (A62 B7) ouvrent une ère dans la base qu'ils
    // désignent : le masque restreint en a besoin (`compose`).
    for (const sc of this.scenes) {
      const cp = sc.rec.clipPlancher
      if (cp !== undefined && cp.p > 0) this.ajouterPlancher(cp.base, cp.p)
    }
    for (const s of strokes) {
      if (s.forme === undefined && s.erase && s.plancher !== undefined) this.ajouterPlancher(s.layerId, s.plancher)
      // Le PLANCHER DE VERROU (A62) ouvre une ère lui aussi : l'étiquette que le
      // stencil lit (`stencilere.ts`).
      if (s.alphaLocked && !s.erase && s.plancherVerrou !== undefined) this.ajouterPlancherVerrou(s.layerId, s.plancherVerrou)
    }
  }

  /**
   * LES PLANCHERS DE VERROU DE CHAQUE CALQUE (A62) — sous-ensemble des
   * `planchers` : ceux qu'un objet sous Alpha Lock porte. Un tableau par calque,
   * jamais remplacé, PARTAGÉ avec ses champs comme `planchers` : non vide, le
   * champ pose ses marqueurs de stencil (`ChunkField.armerVerrous`). Même vie que
   * `planchers` (jamais retiré en session, vidé par `restoreAll`).
   */
  private planchersVerrou = new Map<number, number[]>()

  private tableauPlanchersVerrou(layerId: number): number[] {
    let pl = this.planchersVerrou.get(layerId)
    if (pl === undefined) {
      pl = []
      this.planchersVerrou.set(layerId, pl)
    }
    return pl
  }

  /** Les planchers de verrou d'un calque, en LECTURE (bancs, tuiles en B4). */
  planchersVerrouDe(layerId: number): readonly number[] {
    return this.planchersVerrou.get(layerId) ?? AUCUN_PLANCHER
  }

  /** Le calque pose-t-il des marqueurs de stencil (un plancher de verrou) ? */
  verrouille(layerId: number): boolean {
    return (this.planchersVerrou.get(layerId)?.length ?? 0) > 0
  }

  /**
   * L'EXTRACTION D'UNE RACINE VERROUILLÉE (A62, B3) — vignettes et pipette.
   * `extract` de Pixi re-rend la racine dans une texture SANS tampon de stencil
   * (`generateTexture`) : les marqueurs n'y testent rien, et le débord d'un
   * Verrou alpha y reparaissait. Une racine à planchers de verrou se rend donc
   * ici, dans UNE cible gardée (depth + stencil, comme `msaaRT`), cadrée comme
   * `generateTexture` la cadre (translation de −frame, même arrondi) ; `null`
   * pour toute autre racine — l'extraction de Pixi, exactement comme avant.
   * La texture rendue est une VUE sur la cible : l'appelant la lit tout de suite
   * et la détruit sans sa source.
   */
  extraireRacineVerrouillee(layerId: number, frame: Rectangle, resolution: number): Texture | null {
    const sc = this.byId.get(layerId)
    if (sc === undefined || (!this.verrouille(layerId) && !this.extractionGardee)) return null
    const w = Math.max(frame.width, 1 / resolution) | 0
    const h = Math.max(frame.height, 1 / resolution) | 0
    const rt = (this.cibleExtraction ??= new RenderTarget({
      width: w, height: h, resolution, colorTextures: 1, depth: true, stencil: true,
      antialias: this.renderer.view.antialias,
    }))
    if (rt.width !== w || rt.height !== h || rt.resolution !== resolution) rt.resize(w, h, resolution)
    const transform = new Matrix().translate(-frame.x, -frame.y)
    sousFilet(this.renderer, () => this.renderer.render({ container: sc.root, target: rt, clear: true, clearColor: [0, 0, 0, 0], transform }))
    return new Texture({ source: rt.colorTexture })
  }
  private cibleExtraction: RenderTarget | null = null
  /**
   * COUPE EXACTE (tranche 1, `?coupe=exacte`) : TOUTE racine s'extrait par la cible
   * gardée. Un morceau à région se borne par le stencil ; dans la cible de Pixi,
   * sans stencil, son marqueur l'éteindrait (`src/coupe-exacte.ts`) et la vignette
   * le perdrait. Faux hors drapeau : l'extraction d'avant, au bit.
   */
  extractionGardee = false

  /** Une vignette : par la cible gardée si la racine est verrouillée, sinon par Pixi. */
  private extraireCanvas(sc: LayerScene, frame: Rectangle, resolution: number): HTMLCanvasElement {
    const t = this.extraireRacineVerrouillee(sc.rec.id, frame, resolution)
    if (t === null) return this.renderer.extract.canvas({ target: sc.root, frame, resolution }) as HTMLCanvasElement
    try {
      return this.renderer.extract.canvas(t) as HTMLCanvasElement
    } finally {
      t.destroy(false)
    }
  }

  /** Enregistre un plancher de VERROU (idempotent) : une ère comme les autres,
   * plus les marqueurs de stencil des champs du calque. Hors chemin chaud. */
  ajouterPlancherVerrou(layerId: number, p: number): void {
    if (!(p > 0)) return
    this.ajouterPlancher(layerId, p)
    const pl = this.tableauPlanchersVerrou(layerId)
    let lo = 0
    let hi = pl.length
    while (lo < hi) {
      const mi = (lo + hi) >> 1
      if (pl[mi]! < p) lo = mi + 1
      else hi = mi
    }
    if (pl[lo] === p) return
    pl.splice(lo, 0, p)
    const sc = this.byId.get(layerId)
    if (sc === undefined) return
    sc.chunks.armerVerrous()
    for (const f of sc.chunksParNoeud.values()) f.armerVerrous()
    this.armerTetes(sc)
  }

  /** Le RANG d'une ère (ou d'un plancher) dans son calque — l'étiquette de
   * stencil (`stencilere.ts`), relue à chaque exécution des marqueurs. */
  rangEre(layerId: number, p: number): number {
    return p > 0 ? rangSous(this.planchersDe(layerId), p) : 0
  }

  /**
   * LES TÊTES DES CONTENEURS DE MESHES (B3) d'un calque verrouillé : ENCRE de
   * l'ère en tête de chaque conteneur de meshes individuels (une ère sans chunk
   * n'a pas de champ pour rouvrir son encre), NEUTRE en tête de chaque conteneur
   * de bandes déplacées (une bande ne marque rien). Idempotent.
   */
  private armerTetes(sc: LayerScene): void {
    if (!this.verrouille(sc.rec.id)) return
    const id = sc.rec.id
    poserTete(sc.meshes, () => marqueurStencil('encre', () => 0))
    if (sc.dragErase !== null) poserTete(sc.dragErase, () => marqueurStencil('neutre', () => 0))
    for (const [p, g] of sc.eres) {
      poserTete(g.meshes, () => marqueurStencil('encre', () => this.rangEre(id, p)))
      if (g.dragErase !== null) poserTete(g.dragErase, () => marqueurStencil('neutre', () => 0))
    }
  }

  /** Désarme un calque qui n'a plus de plancher de verrou (cf. `refairePlanchers`).
   * Les ENCADREMENTS des meshes individuels déjà montés restent jusqu'à leur
   * prochain remontage (`rebatirApresOrdres` les nettoie) : inertes — sans
   * plancher, tout rang retombe à 0 (TESTER LEQUAL 0 passe, ENCRE 0 = neutre) —
   * mais pas « au bit » la scène d'avant (garde B3, point 5). */
  private desarmer(layerId: number): void {
    const sc = this.byId.get(layerId)
    if (sc === undefined) return
    for (const f of this.champs(sc)) f.desarmerVerrous()
    retirerTete(sc.meshes)
    if (sc.dragErase !== null) retirerTete(sc.dragErase)
    for (const g of sc.eres.values()) {
      retirerTete(g.meshes)
      if (g.dragErase !== null) retirerTete(g.dragErase)
    }
  }

  /** L'ère d'un trait dans son calque (0 hors calque à planchers). */
  ereDe(s: StrokeRec): number {
    const pl = this.planchers.get(s.layerId)
    return pl === undefined ? 0 : ereDansPlanchers(pl, s)
  }

  /** L'ère du PROCHAIN trait d'un calque — la dernière : un trait neuf est plus
   * récent que tout plancher (le ruban doux vif s'y range). */
  ereDeTete(layerId: number): number {
    const pl = this.planchers.get(layerId)
    return pl === undefined || pl.length === 0 ? 0 : pl[pl.length - 1]!
  }

  /**
   * Le groupe de rendu de l'ère `p` > 0 d'une scène, créé au premier besoin et
   * inséré à SA place : après `meshes` et les ères plus basses, avant les plus
   * hautes (et avant le ruban vif, toujours ajouté en dernier).
   */
  private groupeEre(sc: LayerScene, p: number): GroupeEre {
    let g = sc.eres.get(p)
    if (g === undefined) {
      const root = new Container()
      root.sortableChildren = true
      const meshes = new Container()
      meshes.sortableChildren = true
      meshes.zIndex = 3
      root.addChild(meshes)
      let i = sc.root.getChildIndex(sc.meshes) + 1
      for (const q of sc.eres.keys()) if (q < p) i++
      g = { root, meshes, dragErase: null }
      sc.eres.set(p, g)
      sc.root.addChildAt(root, i)
    }
    return g
  }

  /** Le placeur des conteneurs d'ère d'un champ (cf. `ChunkField.placer`). */
  private placeurEres(layerId: number, nd: number): (p: number, c: Container) => void {
    return (p, c) => {
      const sc = this.byId.get(layerId)
      if (sc === undefined) return
      c.zIndex = nd === 0 ? 1 : 2
      this.groupeEre(sc, p).root.addChild(c)
    }
  }

  // ------------------------------------------------ effets raster (T5)

  /**
   * Réglage TRANSITOIRE d'un effet, le temps qu'on le règle : jamais persisté,
   * jamais cuit, jamais un pas d'annulation. Il PRIME sur la valeur engagée du
   * calque, et sa disparition rend exactement l'état d'avant — c'est le
   * pendant, pour la voie R, de « l'aperçu écrit `s.color` en mémoire » de la
   * T1. Écrit à côté de `rec` et non dedans, pour qu'aucun `markLayers` déclenché
   * par autre chose ne puisse l'envoyer sur le disque.
   */
  private fxApercu: { layerId: number; passe: string; r: Record<string, number> } | null = null

  /**
   * Le réglage EFFECTIF d'une passe sur un calque : l'aperçu s'il porte sur
   * CETTE passe de CE calque, sinon la valeur engagée. UNE dérivation, lue par
   * `compose` comme par le prédicat de mode — deux lectures séparées auraient
   * fini par diverger.
   *
   * ⚠️ L'aperçu ne masque QUE sa propre passe : régler le bruit d'un calque
   * déjà flouté doit continuer de montrer le flou. Un aperçu qui remplacerait
   * toute la carte ferait disparaître les autres effets pendant le réglage,
   * puis les ferait revenir à la sortie — un clignotement que rien n'explique.
   */
  fxOf(id: number, passe: string): Record<string, number> | null {
    if (this.fxApercu !== null && this.fxApercu.layerId === id && this.fxApercu.passe === passe) {
      return this.fxApercu.r
    }
    return this.fxEngage(id, passe)
  }

  /** Le réglage ENGAGÉ d'une passe, l'aperçu ignoré — ce que le calque porte
   * vraiment, donc ce que l'historique mémorise et ce que le disque enregistre.
   * Le confondre avec `fxOf` ferait pousser dans l'historique la valeur qu'on
   * est en train de régler : ⌘Z ne rendrait plus l'état d'avant le mode. */
  fxEngage(id: number, passe: string): Record<string, number> | null {
    return this.byId.get(id)?.rec.fx?.[passe] ?? null
  }

  /** Les passes ACTIVES d'un calque, aperçu compris, dans l'ordre du moteur.
   * Une seule dérivation pour `compose`, `syncMode`, la pastille, les refus de
   * fusion et d'export — le genre de liste qui, réénumérée, finit par ne plus
   * dire la même chose d'un site à l'autre (leçon n°79). */
  fxActifs(id: number): ReadonlyArray<{ passe: string; r: Record<string, number> }> {
    /**
     * LE CAS NEUTRE N'ALLOUE RIEN, et c'est la boucle de composition qui
     * l'exige : cette fonction y est appelée UNE FOIS PAR CALQUE ET PAR FRAME.
     * Sans cette sortie, un document sans le moindre effet fabriquait un tableau
     * vide par calque et par frame — du déchet à 60 Hz pour répondre « rien ».
     * Le tableau littéral ci-dessous n'est donc atteint que quand un effet
     * existe vraiment (relevé par la relecture adverse).
     */
    const rec = this.byId.get(id)?.rec
    if (rec === undefined) return VIDE_FX
    if (rec.fx === undefined && (this.fxApercu === null || this.fxApercu.layerId !== id)) return VIDE_FX
    const out: Array<{ passe: string; r: Record<string, number> }> = []
    for (const p of ORDRE_FX) {
      const r = this.fxOf(id, p)
      if (r !== null && !fxNeutre(p, r)) out.push({ passe: p, r })
    }
    return out
  }

  /**
   * Pose (ou retire, avec `null`) l'aperçu d'effet.
   *
   * ⚠️ `null` veut dire « AUCUN aperçu en cours », et un rayon de ZÉRO est un
   * aperçu comme un autre — celui d'un calque qu'on est en train de rendre net.
   * Confondre les deux ferait tomber puis remonter `fxApercu` chaque fois que
   * le glissement traverse zéro, donc `syncMode()` — qui re-parente TOUTES les
   * racines de calque — à l'intérieur d'un `pointermove`. C'est la classe de la
   * leçon n°49 : un état transitoire doit avoir la même durée que le geste qui
   * le porte, pas la durée de la valeur qu'il transporte.
   *
   * D'où le contrat : `syncMode` n'est appelé qu'aux DEUX bouts du mode
   * (ouverture, fermeture), jamais entre — reposer un rayon est O(1).
   */
  setFxApercu(layerId: number, passe: string, r: Record<string, number> | null): void {
    const avait = this.fxApercu !== null
    this.fxApercu = r === null ? null : { layerId, passe, r: { ...r } }
    if ((this.fxApercu !== null) !== avait) this.syncMode()
  }

  /**
   * ENGAGE le réglage d'une passe sur un calque (undo, redo et « Appliquer »
   * passent tous par ici).
   *
   * Un réglage NEUTRE retire la passe de la carte plutôt que d'y écrire des
   * zéros, et une carte devenue vide retire le champ : un document sans effet
   * doit se relire comme un document d'avant la vague 9 — sinon chaque calque
   * jamais flouté traînerait un `fx: {}` sur le disque, et la migration des
   * versions suivantes aurait à distinguer « pas d'effet » de « effets remis à
   * zéro », ce qui est la même chose.
   */
  setFx(id: number, passe: string, r: Record<string, number> | null): void {
    const sc = this.byId.get(id)
    if (!sc) return
    const carte = { ...(sc.rec.fx ?? {}) }
    if (r === null || fxNeutre(passe, r)) delete carte[passe]
    else carte[passe] = { ...r }
    sc.rec.fx = Object.keys(carte).length > 0 ? carte : undefined
    // Le champ hérité de la T5 s'efface avec : le laisser vivre ferait relire
    // un flou que la carte ne porte plus (deux vérités, la plus vieille gagnant
    // au prochain chargement).
    sc.rec.flou = undefined
    // `syncMode` relit ce qu'on vient d'écrire : rien à notifier, rien à
    // mémoriser. Le mode monte quand un effet apparaît et redescend quand le
    // dernier disparaît.
    this.syncMode()
    this.touch(id)
    this.onChange?.()
  }

  /**
   * SIGNATURE des effets ENGAGÉS d'un calque : deux calques de même signature
   * rendent la même image, et c'est tout ce dont les refus ont besoin.
   *
   * Dérivée de `ORDRE_FX` et des réglages, jamais réénumérée par l'appelant :
   * la fusion et l'export comparaient un seul rayon en T5, et à trois passes de
   * plus chacun aurait fini par en oublier une (leçon n°79). Ajouter une passe
   * étend les deux refus sans les toucher.
   */
  fxSignature(id: number): string {
    const parts: string[] = []
    for (const p of ORDRE_FX) {
      const r = this.fxEngage(id, p)
      if (r === null || fxNeutre(p, r)) continue
      const clefs = Object.keys(r).sort()
      parts.push(p + ':' + clefs.map((k) => `${k}=${r[k]}`).join(','))
    }
    return parts.join('|')
  }

  /** Les effets ENGAGÉS d'un calque, en toutes lettres — pour les messages de
   * refus. « aucun effet » quand il n'y en a pas : un message qui dit « et
   * rien » se lit, un message qui dit « et  » accuse un bug. */
  fxDescription(id: number): string {
    const parts: string[] = []
    for (const p of ORDRE_FX) {
      const r = this.fxEngage(id, p)
      if (r !== null && !fxNeutre(p, r)) parts.push(fxLibelle(p, r))
    }
    return parts.length > 0 ? parts.join(' + ') : 'aucun effet'
  }

  /** Les traits de masque d'un calque (vide = aucun masque = effet PLEIN). */
  masqueDe(id: number): readonly MasqueTrait[] {
    return this.byId.get(id)?.rec.fxMasque ?? VIDE_MASQUE
  }

  /** Écrit le masque d'un calque. Un tableau vide RETIRE le champ : un document
   * sans masque doit se relire comme un document d'avant la T9. */
  setMasque(id: number, traits: readonly MasqueTrait[] | null, inverse?: boolean): void {
    const sc = this.byId.get(id)
    if (!sc) return
    const vide = traits === null || traits.length === 0
    sc.rec.fxMasque = vide ? undefined : traits.map((t) => ({ ...t, pts: [...t.pts] }))
    // RETIRER LE MASQUE RETIRE SON INVERSION. Sans ça, le drapeau survivait à
    // son sujet : reposer un masque plus tard le rendait inversé sans que rien
    // ne l'ait demandé, et le bouton « Inverser » se serait retrouvé allumé sur
    // un état que l'utilisateur croyait effacé — un état sans sortie, ce que la
    // règle UX interdit. Trouvé au banc, en lisant la signature.
    if (vide) sc.rec.fxMasqueInverse = undefined
    else if (inverse !== undefined) sc.rec.fxMasqueInverse = inverse || undefined
    this.masqueVersion++
    this.touch(id)
    this.onChange?.()
  }

  /**
   * POSE VIVE — le masque PENDANT un geste de peinture (T9, le geste).
   *
   * Même écriture que `setMasque`, aux deux notifications près : ni `touch` ni
   * `onChange`. Le trait en cours ré-écrit le champ à chaque segment, et
   * `onChange` reconstruit le PANNEAU DOM des calques (`panel.refresh`) — une
   * reconstruction par `pointermove` sous le doigt, pour une rangée dont rien
   * n'a bougé. La vignette et le panneau se rattrapent au relâché, par
   * `setMasque` : ils décrivent un état stable, et un trait en cours n'en est
   * pas un.
   *
   * La COPIE, elle, reste : c'est l'invariant de `setMasque` (l'historique
   * aliase des instantanés, personne ne mute un trait en place), et elle coûte
   * O(points) là où la rasterisation qu'elle déclenche coûte ~0,5 ms.
   */
  setMasqueVif(id: number, traits: readonly MasqueTrait[], inverse: boolean): void {
    const sc = this.byId.get(id)
    if (!sc) return
    const vide = traits.length === 0
    sc.rec.fxMasque = vide ? undefined : traits.map((t) => ({ ...t, pts: [...t.pts] }))
    if (vide) sc.rec.fxMasqueInverse = undefined
    else sc.rec.fxMasqueInverse = inverse || undefined
    this.masqueVersion++
  }

  /**
   * CONTEXTE GL RESTAURÉ (A30). Pixi re-téléverse tout ce qui a une source
   * (tampons, images, canvas) mais recrée VIERGES les textures de rendu — or la
   * couverture du masque (`MasqueArdoise`) y est mémorisée, et son mémo la dit
   * encore valide. Mesuré au banc : l'effet masqué disparaissait jusqu'au
   * premier pixel de caméra (418 px d'encre floutés avant, 1 345 nets après).
   * Tout raster mémorisé par la pile doit tomber ici.
   */
  contexteRestaure(): void {
    this.masqueVersion++
  }

  /** SIGNATURE du masque — pour que la fusion voie ce que `fxSignature` ne voit
   * pas : deux calques aux mêmes effets mais aux masques DIFFÉRENTS ne
   * fusionnent pas sans mentir (le visuel n'est pas préservable). */
  masqueSignature(id: number): string {
    const rec = this.byId.get(id)?.rec
    if (rec === undefined) return ''
    // La FORMULE vit dans `fx.ts`, avec le type qu'elle décrit, et elle est la
    // même que celle de l'engagement d'un ajustement (leçon n°66) : ici on ne
    // fait que dire QUEL masque on signe.
    return signatureMasque({ traits: rec.fxMasque ?? VIDE_MASQUE, inverse: rec.fxMasqueInverse === true })
  }

  /** Lecture du banc : quels calques portent quoi, et ce que la dernière passe
   * a réellement fait. `derniere` est celle du dernier appel, tous calques et
   * toutes passes confondus — c'est un instrument de coût, pas un journal. */
  fxEtat(): {
    calques: Array<{ layerId: number; passes: ReadonlyArray<{ passe: string; r: Record<string, number> }> }>
    apercu: { layerId: number; passe: string } | null
    derniere: EtatFlou | null
  } {
    const calques: Array<{ layerId: number; passes: ReadonlyArray<{ passe: string; r: Record<string, number> }> }> = []
    for (const sc of this.scenes) {
      const passes = this.fxActifs(sc.rec.id)
      if (passes.length > 0) calques.push({ layerId: sc.rec.id, passes })
    }
    return {
      calques,
      apercu: this.fxApercu === null ? null : { layerId: this.fxApercu.layerId, passe: this.fxApercu.passe },
      derniere: this.flouPass?.etat() ?? null,
    }
  }

  /** Aperçu de couleur du fond PENDANT un drag du sélecteur : compose()
   * lit bgRGBA par frame, l'aperçu est gratuit — AUCUNE notification
   * (pas de refresh du panneau par pointermove, revue hot-path). */
  setBackgroundPreview(color: string): void {
    const m = /^#?([0-9a-f]{6})$/i.exec(color.trim())
    if (!m) return
    const v = parseInt(m[1]!, 16)
    this.background.color = '#' + m[1]!.toLowerCase()
    this.bgRGBA = [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255, 1]
  }

  /** Couleur du fond de canvas (hex #rrggbb), engagement définitif. Le
   * renderer.background (mode direct) et les tuiles du champ lointain
   * sont resynchronisés par main. */
  setBackground(color: string): void {
    this.setBackgroundPreview(color)
    this.onChange?.()
  }

  /** Fond masqué = base transparente (composite forcé) + damier dessous. */
  setBackgroundVisible(v: boolean): void {
    if (this.background.visible === v) return
    this.background.visible = v
    this.syncMode()
    this.onChange?.()
  }

  rename(id: number, name: string): void {
    const sc = this.byId.get(id)
    if (!sc) return
    sc.rec.name = name
    this.onChange?.()
  }

  /** Remplace toute la pile (chargement persistance — AVANT tout trait). Rend
   * `true` si un second calque de référence a été ôté (T7) : à réécrire. */
  restoreAll(recs: LayerRec[]): boolean {
    if (recs.length === 0) return false
    this.live?.removeFromParent()
    this.liveErase?.removeFromParent()
    this.soloId = null
    this.secondary.clear()
    this.fusionsAvantApercu.clear() // aucun aperçu de fusion ne survit au document (A44)
    for (const sc of this.scenes) {
      for (const f of this.champs(sc)) f.destroy()
      sc.root.destroy({ children: true })
    }
    this.scenes = []
    this.byId.clear()
    // Les planchers du document qu'on quitte (A40) : le suivant pose les siens à
    // la naissance de ses bandes, APRÈS cet appel (calques avant traits).
    this.planchers.clear()
    this.planchersVerrou.clear()
    /**
     * LA VERSION DU MASQUE CHANGE ICI, parce que TOUT le document change (T9).
     *
     * `masqueVersion` n'était incrémentée que par les écrivains de masque
     * (`setMasque`, `setMasqueVif`) — or un chargement disque, une bascule de
     * Galerie ou un import `.encre` posent `fxMasque` directement sur les
     * enregistrements, puis passent par ici. `MasqueArdoise` vit sur le
     * `LayerStack` et SURVIT donc au remplacement : elle gardait le `v` du
     * document précédent, et à pose caméra identique de part et d'autre (deux
     * documents à leur pose initiale) le masque du document A modulait les
     * effets du document B, jusqu'au premier pixel de caméra.
     *
     * Le compteur est bougé là où le remplacement se DÉCIDE, à côté des deux
     * autres grandeurs que cette fonction recompte pour la même raison (l'encre,
     * `nextId`) : une dérivation qui manque un chemin d'entrée est la famille de
     * la leçon n°51, et `restoreAll` est ce chemin-là.
     */
    this.masqueVersion++
    // les compteurs d'encre se recomptent depuis le document (un seul
    // balayage, au chargement — jamais dans une frame)
    this.ink.clear()
    for (const s of this.strokes) {
      if (!s.deleted && !s.erase) this.noteInk(s.layerId, 1)
    }
    // Le compteur d'ids REPART de la pile restaurée (7.4). Il ne faisait que
    // monter, ce qui était sans conséquence tant qu'un onglet ne voyait qu'un
    // document : depuis la Galerie, un canvas neuf ouvert après un document à
    // six calques aurait appelé son second calque « Calque 8 ». Au chargement
    // le résultat est INCHANGÉ — la valeur retombe sur `max(id) + 1`, ce que
    // la montée seule donnait déjà (le constructeur ne l'avait mise qu'à 1).
    this.nextId = 0
    let repare = false
    for (const r of recs.slice(0, MAX_LAYERS)) {
      // A67 — LE POINT DE PASSAGE UNIQUE des noms de calques relus (disque et
      // `.encre`) : un nom géant d'un document empoisonné AVANT la borne de
      // l'importeur est ramené à `NOM_MAX`, et le disque RÉPARÉ (`true`).
      const court = typeof r.name === 'string' ? nomBorne(r.name) : null
      if (court !== null) repare = true
      const scene = this.makeScene(migrerFx(court === null ? { ...r } : { ...r, name: court }))
      this.scenes.push(scene)
      this.byId.set(r.id, scene)
      if (r.id >= this.nextId) this.nextId = r.id + 1
    }
    // UN SEUL CALQUE DE RÉFÉRENCE (ColorDrop T7) : un document abîmé ou hostile
    // (disque, `.encre`) qui en porterait deux garde le PREMIER, et le dit — et
    // le REND (`true`) : l'appelant réécrit les calques, le disque est réparé
    let encrage = false
    for (const sc of this.scenes) {
      if (sc.rec.encrage !== true) continue
      if (encrage) {
        delete sc.rec.encrage
        repare = true
        console.warn(`[encre] calque « ${sc.rec.name} » : second calque de référence — ôté (un seul par document)`)
      } else encrage = true
    }
    this.reindex()
    this.activeId = this.scenes[this.scenes.length - 1]!.rec.id
    const root = this.byId.get(this.activeId)!.root
    if (this.liveErase) root.addChildAt(this.liveErase, 0)
    if (this.live) root.addChild(this.live)
    this.syncMode()
    this.onChange?.()
    return repare
  }

  // ---------------------------------------------------------------- moteur

  /**
   * LE CHAMP DE CHUNKS D'UN (CALQUE, NŒUD).
   *
   * `nd = 0` rend **exactement l'expression d'avant la phase 2** — le même
   * objet, le même conteneur, aucune allocation, aucune recherche de map. C'est
   * ce qui rend le câblage de T2a neutre au bit : tant que tout le document est
   * à la racine, ce chemin est le seul emprunté.
   *
   * Pour un autre nœud, le champ est créé À LA DEMANDE et son conteneur inséré
   * JUSTE APRÈS celui de la racine dans le même calque — VIDE : il est HÉBERGÉ.
   *
   * A89b — L'ORDRE ENTRE CHAMPS EST CELUI DE L'`order`. Tant que chaque champ
   * dessinait dans son conteneur, l'empilement entre deux nœuds était celui des
   * CONTENEURS (racine d'abord) : une arête ancienne rangée au champ de la caméra
   * (A89) passait sous un translucide plus récent de l'ancêtre, qui avait gravé
   * sa profondeur avant elle — le surligneur sur le papier (`banc:gomme-regle`
   * X bis). Un champ de nœud range désormais tout ce qu'il pose dans les
   * conteneurs du champ RACINE en place (`chunks`, cf. `ChunkField.hote`), triés
   * par le même zIndex : les bandes de gomme de TOUS les nœuds, puis leur opaque,
   * puis leur flux — la règle d'un champ unique, et le depth tranche le reste.
   * Conséquence voulue : la bande d'un nœud tient aussi l'encre plus ancienne de
   * ses ancêtres à l'écran (avant, seule sa bande sœur le pouvait).
   * LIMITE NOMMÉE : deux chunks du FLUX de deux nœuds dont les plages d'`order`
   * s'entrelacent ne se fendent pas l'un l'autre (les coupures sont par champ) —
   * entre deux translucides de nœuds différents, l'ordre est celui des zIndex de
   * chunk (leur plus grand `order`), pas celui de chaque trait.
   *
   * L'HÔTE EST LE CHAMP RACINE EN PLACE, `chunks`, et la map est celle EN PLACE
   * (A116-0) : hors rejeu, le champ de travail et ses nœuds ; pendant un rejeu,
   * le champ de rejeu et les nœuds du rejeu — troqués ensemble par
   * `rejeuDebut`, rendus ensemble par `rejeuFin`. Un champ de nœud ne vit
   * jamais plus longtemps que son hôte.
   */
  /** CONTRE-PREUVE de `banc:ordre-champs` (A89b) : posé AVANT la naissance des
   * champs de nœud, ils dessinent dans leur propre conteneur, comme avant. */
  sabotageSansHote = false
  /** CONTRE-PREUVE (cas C) : hébergés, mais coupures hors champ par champ. */
  sabotageCoupesLocales = false
  /** CONTRE-PREUVE de `banc:rejeu-noeuds` (A116-0) : le rejeu ne troque que le
   * champ racine, comme avant — ses traits de nœud retournent aux champs vivants. */
  sabotageRejeuNoeudsVivants = false

  fieldFor(layerId: number, nd = 0): ChunkField {
    const sc = this.byId.get(layerId) ?? this.scenes[0]!
    if (nd === 0) return sc.chunks
    let f = sc.chunksParNoeud.get(nd)
    if (f === undefined) {
      f = new ChunkField(this.strokes, this.tessellate, this.tableauPlanchers(sc.rec.id), this.placeurEres(sc.rec.id, nd), this.tableauPlanchersVerrou(sc.rec.id), this.sabotageSansHote ? null : sc.chunks, this.sabotageCoupesLocales)
      sc.root.addChildAt(f.layer, sc.root.getChildIndex(sc.chunks.layer) + 1)
      sc.chunksParNoeud.set(nd, f)
    }
    return f
  }

  /** Le champ d'un (calque, nœud) S'IL EXISTE — jamais créé (sondes de banc,
   * garde T3a N7). `null` : calque inconnu, ou nœud sans champ. */
  champExistant(layerId: number, nd = 0): ChunkField | null {
    const sc = this.byId.get(layerId)
    if (sc === undefined) return null
    return nd === 0 ? sc.chunks : (sc.chunksParNoeud.get(nd) ?? null)
  }

  /** Tous les champs d'une scène — racine d'abord, puis les nœuds. UNE seule
   * écriture de ce parcours, pour que les cinq boucles qui en ont besoin ne
   * puissent pas diverger (n°66). */
  /** L'instant du dernier ajout d'encre dans CE calque, tous nœuds confondus.
   * Une seule écriture, pour que les deux lecteurs de vignette ne divergent
   * pas (n°66). */
  private dernierAjout(sc: LayerScene): number {
    let t = sc.chunks.lastAddAt
    for (const f of sc.chunksParNoeud.values()) if (f.lastAddAt > t) t = f.lastAddAt
    return t
  }

  private champs(sc: LayerScene): ChunkField[] {
    if (sc.chunksParNoeud.size === 0) return [sc.chunks]
    return [sc.chunks, ...sc.chunksParNoeud.values()]
  }

  /** TOUS les champs de TOUS les calques — l'ouverture d'un créneau d'ordre (pot
   * de peinture T4) décale des `order` du DOCUMENT, tous calques confondus, et
   * chacun de ces champs en a cuit. Par `champs`, la même liste que les autres
   * boucles (n°66). Hors rejeu (l'appelant refuse pendant : les champs de
   * travail y sont mis de côté, hors de `scenes`). */
  pourChaqueChamp(fn: (f: ChunkField) => void): void {
    for (const sc of this.scenes) for (const f of this.champs(sc)) fn(f)
  }

  /** `ere` (A40) : l'ère du trait (`ereDe`) — 0, le conteneur d'avant ; sinon
   * celui de son groupe d'ère, après tout ce qui dessine les ères plus basses. */
  meshHostFor(layerId: number, ere = 0): Container {
    const sc = this.byId.get(layerId) ?? this.scenes[0]!
    const c = ere === 0 ? sc.meshes : this.groupeEre(sc, ere).meshes
    // Calque verrouillé (A62) : la tête du conteneur, posée à sa naissance
    // seulement (une lecture de Map, puis de WeakMap, sinon — garde B3).
    if (this.verrouille(sc.rec.id) && !aTete(c)) this.armerTetes(sc)
    return c
  }

  /**
   * Le conteneur des bandes de GOMME PIXEL en cours de déplacement, pour CE
   * calque — rendu AVANT son champ de chunks, donc sa profondeur masque tout ce
   * qui suit dans le même render target.
   *
   * Un conteneur PAR CALQUE, et pas un seul partagé : le depth buffer est remis
   * à neuf à chaque calque (`compose` rend chaque root avec `clear`), donc une
   * bande ne peut masquer que l'encre de SON calque — et une sélection déplacée
   * traverse les calques (`bandesSoeurs`).
   *
   * JAMAIS le conteneur de `attachLiveErase` : celui-là appartient au ruban de
   * gomme VIF, il suit le calque ACTIF et son mesh est unique pour la session.
   *
   * Alloué à la demande : un document où l'on n'a jamais déplacé de gomme a la
   * scène EXACTE d'avant cette tranche, sans un enfant de plus à parcourir.
   */
  dragEraseHostFor(layerId: number, ere = 0): Container {
    const sc = this.byId.get(layerId) ?? this.scenes[0]!
    // Une bande À PLANCHER (A40) se déplace en tête de SON ère, jamais en tête du
    // calque : elle y mordrait l'encre des ères d'avant, celle qu'elle ne mord pas.
    if (ere !== 0) {
      const g = this.groupeEre(sc, ere)
      if (g.dragErase === null) {
        g.dragErase = new Container()
        g.dragErase.zIndex = 0
        g.root.addChild(g.dragErase)
      }
      if (this.verrouille(sc.rec.id) && !aTete(g.dragErase)) this.armerTetes(sc)
      return g.dragErase
    }
    if (sc.dragErase === null) {
      sc.dragErase = new Container()
      // index 0 : avant le champ, quoi qu'il arrive ensuite au reste du root
      // (`setActive` réinsère le ruban de gomme vif en 0 — deux écrivains de
      // profondeur voisins, dont l'ordre relatif est sans effet : le depth test
      // garde le MINIMUM, donc la gomme la plus récente gagne dans les deux
      // sens).
      sc.root.addChildAt(sc.dragErase, 0)
    }
    if (this.verrouille(sc.rec.id) && !aTete(sc.dragErase)) this.armerTetes(sc)
    return sc.dragErase
  }

  /**
   * REJEU VIDÉO (vague 10, T8) — chaque calque troque son champ de chunks
   * contre un champ VIDE, et rend le mémo qui les remet.
   *
   * C'est un TROC, pas un vidage, et c'est toute la propriété qui rend le rejeu
   * sûr : les champs de travail ne sont ni parcourus, ni vidés, ni recuits — ils
   * sont mis de côté intacts, donc le retour est bit-exact et gratuit, quoi qu'il
   * arrive au rejeu (fin normale, Échap, exception). Reconstruire le document
   * dans les vrais champs aurait coûté deux O(N) et laissé, en cas d'abandon, un
   * état de rendu que rien ne saurait prouver identique à celui d'avant.
   *
   * Le champ neuf prend la PLACE EXACTE de l'ancien dans les enfants du root
   * (`getChildIndex`) : l'aperçu de gomme pixel s'insère AVANT lui et le ruban
   * vif APRÈS — un `addChild` naïf aurait fait passer les chunks par-dessus la
   * bande d'effacement, c'est-à-dire changé l'ordre de rendu du calque.
   *
   * Les meshes INDIVIDUELS (traits à épaisseur verrouillée, aperçus de découpe
   * en attente) sont éteints le temps du rejeu : ils ne vivent pas dans un champ
   * et se montreraient donc d'emblée, entiers, dès la première image. Leur
   * absence est une divergence NOMMÉE dans le panneau, pas un oubli. (Depuis
   * A5, un verrouillé chunké hors champ lointain est rangé DANS le champ de son
   * calque : il s'absente avec le champ mis de côté par le troc, et revient
   * intact avec lui ; seuls ceux du conteneur des meshes — champ lointain,
   * Alpha Lock — passent encore par cette extinction.)
   *
   * Les MASQUES de gomme en cours de déplacement s'éteignent pour la raison
   * SYMÉTRIQUE : eux ne montreraient rien, ils CREUSERAIENT — un trou
   * anachronique dès l'image 1, à une position que le rejeu n'a pas encore
   * atteinte. La fenêtre existe : une salve de flèches n'est pas dans
   * `gestureActive`, donc rien n'empêche d'ouvrir le rejeu pendant qu'elle vit.
   */
  rejeuDebut(): RejeuMemo {
    const memo: RejeuMemo = this.scenes.map((sc) => ({
      sc,
      champ: sc.chunks,
      meshesVisible: sc.meshes.visible,
      dragEraseVisible: sc.dragErase?.visible ?? true,
      noeudsVisibles: [...sc.chunksParNoeud].map(([nd, f]) => [nd, f.layer.visible] as [number, boolean]),
      noeuds: sc.chunksParNoeud,
      eresVisibles: [...sc.eres.values()].map((g) => [g, g.meshes.visible, g.dragErase?.visible ?? true] as [GroupeEre, boolean, boolean]),
    }))
    for (const e of memo) {
      // Le champ de rejeu a les ères du calque, comme celui qu'il remplace (A40).
      const neuf = new ChunkField(this.strokes, this.tessellate, this.tableauPlanchers(e.sc.rec.id), this.placeurEres(e.sc.rec.id, 0), this.tableauPlanchersVerrou(e.sc.rec.id))
      const i = e.sc.root.getChildIndex(e.champ.layer)
      e.sc.root.removeChild(e.champ.layer)
      e.sc.root.addChildAt(neuf.layer, i)
      // Ses ères, elles, RESTENT dans la scène (leurs groupes) : on les éteint.
      e.champ.afficherEres(false)
      e.sc.chunks = neuf
      e.sc.meshes.visible = false
      if (e.sc.dragErase) e.sc.dragErase.visible = false
      for (const f of e.sc.chunksParNoeud.values()) f.afficher(false)
      // Et une map NEUVE pour les nœuds du rejeu (A116-0) : `fieldFor` y crée, à la
      // demande, des champs hébergés par le champ de rejeu.
      if (!this.sabotageRejeuNoeudsVivants) e.sc.chunksParNoeud = new Map()
      for (const [g] of e.eresVisibles) {
        g.meshes.visible = false
        if (g.dragErase) g.dragErase.visible = false
      }
    }
    return memo
  }

  /** Fin du rejeu : les champs de travail reprennent leur place, le champ de
   * rejeu rend ses ressources GPU (`destroy` — un `removeChild` seul laisserait
   * les geometries et leurs buffers derrière lui). */
  rejeuFin(memo: RejeuMemo): void {
    for (const e of memo) {
      // Les champs de nœud du rejeu D'ABORD (A116-0) : hébergés, ils quittent le
      // groupe de leur hôte avant que celui-ci ne soit détruit ; puis la map de
      // travail reprend sa place.
      if (e.sc.chunksParNoeud !== e.noeuds) {
        for (const f of e.sc.chunksParNoeud.values()) {
          e.sc.root.removeChild(f.layer)
          f.destroy()
        }
        e.sc.chunksParNoeud = e.noeuds
      }
      const rejeu = e.sc.chunks
      const i = e.sc.root.getChildIndex(rejeu.layer)
      e.sc.root.removeChild(rejeu.layer)
      rejeu.destroy()
      e.sc.root.addChildAt(e.champ.layer, i)
      // Ses ères reprennent la visibilité de son conteneur, qu'elles suivent.
      e.champ.afficherEres(e.champ.layer.visible)
      e.sc.chunks = e.champ
      e.sc.meshes.visible = e.meshesVisible
      for (const [g, mv, dv] of e.eresVisibles) {
        g.meshes.visible = mv
        if (g.dragErase) g.dragErase.visible = dv
      }
      // `dragErase` a pu naître PENDANT le rejeu (un déplacement de gomme lancé
      // depuis la fenêtre de rejeu) : on ne restaure que ce qu'on a éteint, et
      // la valeur mémorisée d'un conteneur alors inexistant est `true`.
      if (e.sc.dragErase) e.sc.dragErase.visible = e.dragEraseVisible
      // Même doctrine pour les champs de nœud : on ne rallume QUE ceux qu'on a
      // éteints, à leur visibilité d'avant. (Un champ né pendant le rejeu est
      // né dans la map du rejeu — A116-0 — et il est détruit plus haut.)
      for (const [nd, vis] of e.noeudsVisibles) {
        const f = e.sc.chunksParNoeud.get(nd)
        if (f !== undefined) f.afficher(vis)
      }
    }
  }

  /** Calque de repli (bas de pile) pour un trait orphelin. */
  bottomId(): number {
    return this.scenes[0]!.rec.id
  }

  /** Le trait en cours vit dans le root du calque actif (au-dessus). */
  attachLive(live: Container): void {
    this.live = live
    this.byId.get(this.activeId)!.root.addChild(live)
  }

  /** L'aperçu de gomme pixel vit en PREMIER enfant du root actif. */
  attachLiveErase(mesh: Container): void {
    this.liveErase = mesh
    this.byId.get(this.activeId)!.root.addChildAt(mesh, 0)
  }

  /** Origine flottante déplacée : décale tous les champs de chunks. */
  shift(dx: number, dy: number): void {
    // LA RACINE SEULEMENT (garde T5c, correctif B-1) : le rite d'origine
    // flottante translate le monde de la RACINE — les champs PAR NŒUD sont en
    // unités de leur nœud, INVARIANTS par ce rite. Les décaler les déplaçait
    // de 2^(32·étage) fois le bon vecteur, en divergence des recs (que la
    // boucle du rite filtre désormais pareil, main.ts).
    for (const sc of this.scenes) sc.chunks.shift(dx, dy)
  }

  /**
   * LA VUE DU NŒUD `nd`, prête pour un champ — ou `null` si le nœud n'est pas
   * joignable depuis la caméra (inconnu, ou dans une autre branche du zoom).
   *
   * `null` veut dire « je ne sais pas où est cette encre », et l'appelant
   * s'abstient de PROJETER : c'est la convention de `layoutStroke`, qui ne pose
   * pas son mesh plutôt que de le poser à la racine — afficher de l'encre au
   * mauvais endroit avec l'aplomb d'un calcul juste est pire que ne rien faire
   * (n°64).
   *
   * ⚠️ Un CHAMP n'est pas un mesh de trait, et la suite diffère : un trait
   * laissé en place reste au bon endroit à une frame près, alors qu'un champ
   * porte des CENTAINES de chunks dont le transform devient périmé au moment
   * même où le nœud cesse d'être joignable (une bascule d'étage). L'appelant le
   * CACHE donc, cf. `ChunkField.cacherTout`.
   */
  private vuePourNoeud(camera: Camera, nd: number): VueNoeud | null {
    if (!camera.poserVue(nd)) return null
    const v = this.vueNoeud
    v.x = camera.vueX
    v.y = camera.vueY
    v.zoom = camera.vueZoom
    // Le CADRE, lui, ne dépend d'aucun nœud : la fenêtre et l'angle du canevas
    // sont les mêmes pour tous les étages (des px écran, et un angle).
    v.viewW = camera.viewW
    v.viewH = camera.viewH
    v.angle = camera.angle
    v.cosA = camera.cosA
    v.sinA = camera.sinA
    return v
  }
  private readonly vueNoeud = new VueNoeud()

  /**
   * A97b — les nœuds VOISINS que `refreshVisible` a ÉCARTÉS (au-delà de leur
   * plafond de montage) à sa dernière passe : écrit par lui seul (vidé puis
   * rempli à chaque passe), lu ici. Leur champ est CACHÉ comme celui d'un nœud
   * injoignable, et il ne recuit pas : il garderait sinon les chunks cuits lors
   * d'une visite passée — une encre PARTIELLE, qui dépend de l'historique, là
   * où le legacy (qui ne monte rien) n'en montre aucune. Une absence stable et
   * nommée (dette A97-dense, zoom-profond.md § 6.5) plutôt qu'un fragment.
   */
  readonly noeudsEcartes = new Set<number>()

  /**
   * Un transform par chunk et par frame, tous calques.
   *
   * LE CHAMP DE LA RACINE REÇOIT `camera` LUI-MÊME — pas une copie, pas une
   * recomposition : c'est ce qui rend la tranche neutre AU BIT tant que
   * `chunksParNoeud` est vide, c'est-à-dire tant qu'aucune encre ne naît en
   * profondeur. Les champs de NŒUD, eux, reçoivent la vue de LEUR nœud, parce
   * que leurs coordonnées sont dans ses unités.
   */
  layout(camera: Camera): number {
    let visible = 0
    for (const sc of this.scenes) {
      visible += sc.chunks.layout(camera)
      for (const [nd, f] of sc.chunksParNoeud) {
        // Voisin ÉCARTÉ (A97b) : caché comme un injoignable, sans même poser sa vue.
        const v = this.noeudsEcartes.has(nd) ? null : this.vuePourNoeud(camera, nd)
        // Nœud injoignable : on ne PROJETTE pas (ce serait de l'encre à 2^32 de
        // sa place), et on ne laisse pas non plus le transform de la dernière
        // frame joignable s'afficher — `cacherTout` dit pourquoi.
        if (v === null) f.cacherTout()
        else visible += f.layout(v)
      }
    }
    return visible
  }

  /** Recuisson LOD/compaction : budget TEMPS partagé, départ tournant
   * (jamais de famine d'un calque). */
  maintain(camera: Camera, allowWork: boolean, budgetMs = 2.5): void {
    if (!allowWork || this.scenes.length === 0) return
    const deadline = performance.now() + budgetMs
    const n = this.scenes.length
    this.maintainCursor = (this.maintainCursor + 1) % n
    for (let k = 0; k < n; k++) {
      const remaining = deadline - performance.now()
      if (remaining <= 0.1) return
      // Le budget se partage entre les champs de la scène, nœuds compris : un
      // champ de nœud qui recuirait hors budget mangerait la frame d'un geste.
      const sc = this.scenes[(this.maintainCursor + k) % n]!
      // Le nombre de PARTS, racine comprise — `champs(sc).length`, sans le
      // tableau : le budget se partage exactement comme avant, et vaut la part
      // entière tant que la map est vide.
      //
      // ⚠️ IL COMPTE DES PARTS QUE LES INJOIGNABLES NE CONSOMMENT PAS : la
      // boucle du dessous saute les nœuds hors chaîne, si bien que la racine ne
      // reçoit qu'une fraction du budget et que le reste n'est dépensé par
      // personne — la recuisson LOD ralentit d'autant, et le transitoire de zone
      // froide s'allonge. À resserrer à la levée (compter les parts
      // effectivement servies) : registre des dettes, B9/G3.
      const parts = 1 + sc.chunksParNoeud.size
      {
        const part = deadline - performance.now()
        if (part <= 0.1) return
        sc.chunks.maintain(camera, true, part / parts)
      }
      // Les champs de NŒUD recuisent sous la vue de LEUR nœud : `pickRebake`
      // choisit la cellule la plus dérivée par `camera.zoom / e.scale`, et le
      // zoom de la racine y comparerait deux échelles d'étages différents
      // (n°50) — la recuisson choisirait au hasard et re-tessellerait à un
      // détail faux. Nœud injoignable : on ne recuit pas, comme on ne pose pas.
      for (const [nd, f] of sc.chunksParNoeud) {
        const part = deadline - performance.now()
        if (part <= 0.1) return
        // Voisin ÉCARTÉ (A97b) : caché, donc rien à recuire (leçon n°33).
        if (this.noeudsEcartes.has(nd)) continue
        const v = this.vuePourNoeud(camera, nd)
        if (v !== null) f.maintain(v, true, part / parts)
      }
    }
  }

  /** Vue dense couverte par les tuiles : cacher les CHUNKS de tous les
   * calques (les meshes verrouillés restent visibles, comme avant). */
  setFarHidden(hidden: boolean): void {
    this.farMode = hidden
    for (const sc of this.scenes) for (const f of this.champs(sc)) f.afficher(!hidden)
  }

  /** Les chunks sont-ils CACHÉS (vue dense couverte par les tuiles) ? L'état
   * posé par le dernier `setFarHidden`, en lecture : « vue dense » ne le dit
   * pas — une vue dense sans couverture montre ses chunks (A59, garde D1). */
  get chunksCaches(): boolean {
    return this.farMode
  }

  /**
   * Fin de ticker, avant le rendu de la scène : en mode composite, rend
   * chaque calque visible dans le RT MSAA partagé puis le blitte dans
   * l'accumulateur (papier) avec opacité + blend. En mode direct : rien.
   */
  /**
   * LA CAMÉRA ENTIÈRE depuis la T6, et non plus le seul zoom : un effet raster
   * a besoin du zoom (rayons en unités monde → px écran) ET de l'angle du
   * canevas (une direction de flou est ancrée au DESSIN, pas à la vitre). La
   * passer plutôt que d'en recopier deux champs évite un second état caméra à
   * tenir d'accord avec le vrai (leçon n°50 — le référentiel voyage avec la
   * grandeur, et T7/T8 en demanderont d'autres).
   */
  compose(camera: Camera): void {
    if (!this.composite || !this.host.visible) return
    this.ensureResources()
    const renderer = this.renderer
    const w = renderer.screen.width
    const h = renderer.screen.height
    const res = renderer.resolution
    this.ajusterRTs(w, h, res)
    // En vue dense (tuiles à l'écran) : base TRANSPARENTE — seuls les
    // meshes (verrouillés, récents) se composent PAR-DESSUS les tuiles,
    // les blend modes n'ont pas de backdrop valable → normal. Fond masqué :
    // base transparente aussi, le damier (dessous) montre la transparence.
    const base: [number, number, number, number] =
      this.farMode || !this.background.visible || this.capture?.fondTransparent === true
        ? [0, 0, 0, 0]
        : this.bgRGBA
    if (this.checker) {
      this.checker.visible = !this.background.visible && !this.farMode && this.capture === null
      if (this.checker.visible && (this.checker.width !== w || this.checker.height !== h)) {
        this.checker.width = w
        this.checker.height = h
      }
    }
    this.accumCur = 0
    const accums = (): [RenderTexture, RenderTexture | null] =>
      this.accumCur === 0 ? [this.accumA!, this.accumB] : [this.accumB!, this.accumA]
    // Écrêtage : hors champ lointain (approximé en normal, comme les blend
    // modes — leçon n°31, l'à-peu-près réservé aux échelles où il ne ment
    // pas trop) et hors Solo (le calque isolé se montre BRUT).
    const clipOn = !this.farMode && this.soloId === null
    /** Le masque (clipTex) contient la base VIVANTE de la chaîne courante. */
    let maskValid = false
    /** La base de la chaîne courante, et le plancher d'écrêtage que le masque
     * porte en ce moment (A62 B7 : 0 = toute la base). */
    let baseChaine: LayerScene | null = null
    let maskPlancher = 0
    let first = true
    /**
     * LA RÉFÉRENCE « SOUS L'ENCRE » FAIT PARTIE DU FOND (constat A22).
     *
     * En direct, l'image est un enfant du `stage` posé juste sous `host` : on
     * voit papier + image + encre. Ici l'accumulateur part d'une base OPAQUE et
     * son sprite la recouvre — dès le 2ᵉ calque, décalquer devenait impossible,
     * sans un mot. On la rend donc DANS l'accumulateur, au clear de la base, et
     * `first` tombe : aucune branche ne re-vide, les calques se composent
     * par-dessus (les modes avancés la lisent comme ils lisent le papier). Le
     * sprite est déjà posé en px écran par `layoutReference` (ticker, avant
     * nous), dans le repère exact des `sc.root` rendus plus bas.
     *
     * ⚠️ CE « REPÈRE EXACT » TIENT À DEUX FAITS NON ÉCRITS AILLEURS (garde A22) :
     *  - `render` prend la transformation LOCALE de `ref` et ignore celle de
     *    son parent : l'égalité avec l'écran ne vaut que parce que le `stage`
     *    n'est JAMAIS déplacé (ni position, ni échelle, ni rotation, ni pivot).
     *    Le jour où il le serait, l'image se décalerait ici en silence.
     *  - le premier appel fait de `ref` un GROUPE DE RENDU pour de bon
     *    (`enableRenderGroup`) ; il n'est pas détaché du `stage` et son rendu y
     *    reste identique (transformation recalculée à chaque frame).
     * Bords : `accumA` n'est pas MSAA — en composite, le contour de l'image est
     * crénelé (invisible à angle 0, un escalier possible canevas TOURNÉ, leçon
     * n°15) ; rendre via `msaaRT` coûterait une passe : à trancher au ressenti.
     *
     * Chaque exclusion est porteuse :
     *  - `visible` : l'export ET le rejeu vidéo éteignent les surcouches, et le
     *    rejeu ne pose PAS `capture` — c'est ce test qui l'exclut. Et Pixi sort
     *    de `render` AVANT le clear sur une racine masquée : sans lui,
     *    l'accumulateur garderait l'image de la frame d'avant.
     *  - `children` : `oublierReference` vide le conteneur sans prévenir
     *    l'hôte ; vide, il coûterait une passe par frame pour rien.
     *  - `farMode` : base transparente, l'image du `stage` se voit déjà entre
     *    les tuiles et l'accumulateur — la rendre ici la doublerait.
     *  - `capture` : « hors export » (`reference.ts`), dit ici en toutes lettres.
     */
    const ref = this.referenceSous
    if (ref !== null && ref.visible && ref.children.length > 0 && !this.farMode && this.capture === null) {
      renderer.render({ container: ref, target: accums()[0], clear: true, clearColor: base })
      first = false
    }
    for (let i = 0; i < this.scenes.length; i++) {
      const sc = this.scenes[i]!
      const isClip = clipOn && i > 0 && sc.rec.clip === true
      // tout calque non-écrêté ouvre une nouvelle chaîne potentielle
      if (!isClip) maskValid = false
      if (!this.effVisible(sc.rec) || sc.rec.opacity <= 0) continue
      // Calque sans le moindre contenu à dessiner (chunks cachés/vides,
      // pas de meshes, pas de trait en cours) : sauter ses passes plein
      // écran — une passe MSAA par calque vide, c'est le « lag au dézoom
      // profond » ressenti par Reda.
      if (!this.sceneDrawable(sc)) continue
      // base masquée ou vide → sa chaîne écrêtée n'a aucun support
      if (isClip && !maskValid) continue
      // LE PLANCHER D'ÉCRÊTAGE (A62 B7) : un écrêté dont la base a absorbé une
      // fusion ne lit que l'encre de sa base AU-DESSUS du plancher — le masque est
      // refait, base restreinte, quand ce plancher n'est pas celui qu'il porte.
      // Une passe de plus, seulement pour ces chaînes (et une seule par chaîne
      // tant que ses écrêtés partagent leur plancher, le cas que pose la fusion).
      if (isClip && baseChaine !== null) {
        const pc = this.plancherClipDe(sc.rec.id)
        if (pc !== maskPlancher) {
          this.masqueRestreint(baseChaine, pc, w, h, res, camera)
          maskPlancher = pc
        }
      }
      // Sous FILET (A62) : un calque à planchers de verrou pose des marqueurs de
      // stencil ; avant son rendu le masque doit être plein (le clear efface le
      // stencil), après, plus rien ne doit rester gaté. Seuls ces calques en
      // posent : les autres rendent exactement comme avant.
      if (this.filetSabote || !this.verrouille(sc.rec.id)) renderer.render({ container: sc.root, target: this.msaaRT!, clear: true, clearColor: [0, 0, 0, 0] })
      else sousFilet(renderer, () => renderer.render({ container: sc.root, target: this.msaaRT!, clear: true, clearColor: [0, 0, 0, 0] }))
      /**
       * LA COUTURE DES EFFETS RASTER (T5), et c'est la seule du moteur.
       *
       * Entre les deux lignes qui l'encadrent, le calque est un bitmap plein
       * écran ISOLÉ : c'est le seul instant où un filtre a un sujet qui soit
       * exactement « ce calque, et rien d'autre ». Tout ce qui suit — masque
       * d'écrêtage, blit natif, passe de fusion avancée — lit désormais
       * `src` et non plus le RT nu, en UNE branche : trois lectures séparées
       * auraient fini par ne plus montrer la même chose (leçon n°66).
       */
      const src = this.passeFx(sc, w, h, res, camera)
      if (this.blitSprite!.texture !== src) this.blitSprite!.texture = src
      // Base d'une chaîne écrêtée : copier son contenu BRUT dans le masque
      // AVANT son blit (l'opacité du calque ne rogne pas le masque). Le masque
      // est pris APRÈS l'effet : une chaîne écrêtée sur une base floutée suit
      // la silhouette floutée, ce qui est la seule lecture cohérente.
      if (!isClip && clipOn && this.chainAbove(i)) {
        this.ensureClipTex()
        this.blitSprite!.alpha = 1
        this.blitSprite!.blendMode = 'normal'
        renderer.render({ container: this.blitRoot, target: this.clipTex!, clear: true, clearColor: [0, 0, 0, 0] })
        maskValid = true
        baseChaine = sc
        maskPlancher = 0
      }
      const blend: BlendKind = this.farMode ? 'normal' : sc.rec.blend
      if (isClip) {
        // Calque écrêté : TOUS les modes (natifs compris) passent par la
        // passe de fusion — le masque exige la lecture du backdrop.
        this.ensureAdvanced(w, h, res)
        if (first) {
          renderer.render({ container: this.nothing, target: accums()[0], clear: true, clearColor: base })
        }
        const [cur] = accums()
        this.blendPass!.set(cur.source, src.source, SHADER_MODE[blend], sc.rec.opacity, w, h, this.clipTex!.source)
        this.accumCur = this.accumCur === 0 ? 1 : 0
        renderer.render({
          container: this.blendRoot,
          target: accums()[0],
          clear: true,
          clearColor: [0, 0, 0, 0],
        })
      } else if (NATIVE_BLENDS.has(blend)) {
        this.blitSprite!.alpha = sc.rec.opacity
        this.blitSprite!.blendMode = blend as 'normal' | 'multiply' | 'screen' | 'add'
        renderer.render({
          container: this.blitRoot,
          target: accums()[0],
          clear: first,
          clearColor: base,
        })
      } else {
        // mode AVANCÉ : lit le backdrop → passe plein écran vers le jumeau
        this.ensureAdvanced(w, h, res)
        if (first) {
          // backdrop valide requis : base nue dans l'accumulateur courant
          renderer.render({ container: this.nothing, target: accums()[0], clear: true, clearColor: base })
        }
        const [cur] = accums()
        this.blendPass!.set(cur.source, src.source, ADVANCED_MODE[blend] ?? 0, sc.rec.opacity, w, h, null)
        this.accumCur = this.accumCur === 0 ? 1 : 0
        renderer.render({
          container: this.blendRoot,
          target: accums()[0],
          clear: true,
          clearColor: [0, 0, 0, 0],
        })
      }
      first = false
    }
    // aucun calque dessiné : accumulateur = base nue (une passe légère)
    if (first) {
      renderer.render({ container: this.nothing, target: accums()[0], clear: true, clearColor: base })
    }
    const shown = accums()[0]
    if (this.accumSprite!.texture !== shown) this.accumSprite!.texture = shown
  }

  get isComposite(): boolean {
    return this.composite
  }

  // ------------------------------------------------ cache de scène (tracé)

  /**
   * LE CACHE DE SCÈNE PENDANT UN TRACÉ (docs/atelier/diag-trace-lent.md).
   *
   * Le coût d'une frame en zone dense est le RECOUVREMENT : chaque trait qui
   * couvre l'écran repeint un plein écran de fragments × MSAA, à chaque frame
   * (Retina : > 16,7 ms dès ~50 traits couvrant la vue). Pendant un tracé la
   * caméra est figée et la scène sous la pointe ne bouge pas : ce travail est
   * refait pour rien. Le contenu du calque est donc rendu UNE fois dans `msaaRT`
   * (même MSAA ×4, même D24S8, même papier que le backbuffer), puis chaque frame
   * dessine ce sprite, le ruban vif et ses répliques.
   *
   * ⚠️ RENDU RETOURNÉ, RECOPIÉ RETOURNÉ — sans quoi l'image n'est PAS la même.
   * Un RT est rastérisé à l'envers de l'écran (convention des textures) : les
   * mêmes triangles, mirés, couvrent d'autres échantillons MSAA aux arêtes.
   * Mesuré : 61 985 px d'écart (jusqu'à 160/255 aux croisements translucides)
   * entre l'écran et le même contenu passé par un RT ; 0 px avec une
   * transformation qui compense le retournement (`cacheRetourne`) et un sprite
   * retourné (`banc:cache-scene`, section I).
   *
   * TRANCHE 1 : le chemin DIRECT seulement (un calque neutre — `sceneCachable`).
   * Le composite, le legacy et la vue lointaine ne passent jamais ici.
   *
   * POSÉ POUR UNE SEULE PASSE DE RENDU. `cacheTrace` (ticker, juste avant le
   * rendu de Pixi) pose le sprite et rend le contenu non dessinable ;
   * `cacheTraceRetirer` (juste après) remet tout. Hors de cette fenêtre, la
   * scène est EXACTEMENT celle d'avant : exports, vignettes, pipette, `pick`,
   * rejeu et tout rendu hors ticker ne voient jamais le cache.
   *
   * INVALIDATION — la clé (`cleDe`) est relue à chaque frame, toute différence
   * reconstruit : la caméra (pose, étage), l'écran (taille, résolution), le
   * papier, les uniformes de grain, `etatChunks.epoque` (toute écriture d'un
   * chunk), `epoqueRendu` (les écrivains de la pile), et l'EMPREINTE du
   * contenu : chaque nœud visible du contenu — identité, visibilité, ordre,
   * zIndex, alpha, teinte, transform. Ce qui ne s'y voit pas est REFUSÉ : un
   * fondu de naissance en cours (l'image change sans qu'un tampon bouge), quoi
   * que ce soit de dessinable sous `host` (tuiles, référence sous l'encre), et
   * toute vue du contenu qui n'est pas un mesh de chunk (`empreinte.etrangers`)
   * — la tranche 2 dira comment les suivre.
   */
  private cacheSprite: Sprite | null = null
  /** Le sprite est posé et le contenu rendu non dessinable (la passe en cours). */
  private cachePose = false
  /** Les conteneurs rendus non dessinables par la pose — et eux seuls. */
  private readonly cacheMasques: Container[] = []
  /** Le CONTENU de la scène cachée, dans l'ordre du root (relu à chaque frame). */
  private readonly cacheContenu: Container[] = []
  private readonly cacheTmp: Container[] = []
  /** Le retournement vertical de la passe de cache (y → h − y), réécrit à
   * chaque construction avec la hauteur de l'écran. */
  private readonly cacheRetourne = new Matrix()
  private cacheValide = false
  /** Une construction a eu lieu, et rien ne prouve encore que la scène est
   * calme : la suivante attend une frame de clé inchangée. Une scène qui bouge
   * à chaque frame ne paie ainsi pas une passe de cache par frame pour rien. */
  private cacheAttente = false
  private readonly cacheCle = new Float64Array(CLE_N)
  private readonly cleFrame = new Float64Array(CLE_N)
  private readonly clePrec = new Float64Array(CLE_N)
  private clePrecOk = false
  /** Les écrivains de la pile qui changent ce qui se dessine (`touch`,
   * `syncMode`, `reindex`, `setActive`) — lu par la clé du cache. */
  private epoqueRendu = 0
  /** SONDE de banc : constructions, poses, attentes (scène instable), refus (vue étrangère). */
  readonly cacheStats = { constructions: 0, poses: 0, attentes: 0, refus: 0 }
  /** CONTRE-PREUVE de banc : la clé n'est plus relue — le cache garde l'image
   * de sa construction, quoi qu'il arrive. Jamais posé par l'app. */
  cacheSabote = false
  /** CONTRE-PREUVE de banc (garde B1) : le cache ne redimensionne que `msaaRT`
   * et `compose` reprend l'ancien témoin unique. Jamais posé par l'app. */
  cacheSaboteRedim = false
  /** CONTRE-PREUVE de banc (A62) : `compose` rend les racines SANS le filet de
   * stencil — l'état GL de la passe fuit dans la suite. Jamais posé par l'app. */
  filetSabote = false

  /** Le contexte GL est perdu ou restauré : le RT n'a plus d'image. */
  oublierCacheTrace(): void {
    this.cacheValide = false
  }

  /**
   * La décision de la frame, juste AVANT le rendu de Pixi (ticker, `LOW + 1`) :
   * après tout ce que la frame écrit dans la scène. `voulu` dit le GESTE (tracé
   * d'encre en cours, hors rejeu, vol, perte de contexte, legacy, vue lointaine)
   * — la pile dit le reste.
   */
  cacheTrace(camera: Camera, voulu: boolean): void {
    this.cacheTraceRetirer()
    const sc = this.sceneCachable(voulu)
    if (sc === null) {
      this.cacheValide = false
      this.cacheAttente = false
      this.clePrecOk = false
      return
    }
    this.contenuDe(sc)
    this.cleDe(sc, camera, this.cleFrame)
    if (empreinte.etrangers > 0) {
      this.cacheValide = false
      this.cacheAttente = false
      this.clePrecOk = false
      this.cacheStats.refus++
      return
    }
    if (this.cacheValide && (this.cacheSabote || clesEgales(this.cleFrame, this.cacheCle))) {
      this.cacheAttente = false
    } else {
      this.cacheValide = false
      if (this.cacheAttente && !(this.clePrecOk && clesEgales(this.cleFrame, this.clePrec))) {
        this.clePrec.set(this.cleFrame)
        this.clePrecOk = true
        this.cacheStats.attentes++
        return
      }
      this.construireCache(sc)
      this.cacheCle.set(this.cleFrame)
      this.cacheValide = true
      this.cacheAttente = true
      this.cacheStats.constructions++
    }
    this.clePrec.set(this.cleFrame)
    this.clePrecOk = true
    this.poserCache(sc)
    this.cacheStats.poses++
  }

  /** Juste APRÈS le rendu de Pixi (ticker, `LOW − 1`) — et en tête de
   * `cacheTrace`, au cas où une exception aurait sauté ce rappel. */
  cacheTraceRetirer(): void {
    if (!this.cachePose) return
    this.cachePose = false
    for (const c of this.cacheMasques) if (!c.destroyed) c.renderable = true
    this.cacheMasques.length = 0
    this.cacheSprite?.removeFromParent()
  }

  /** La scène qu'on peut cacher cette frame, ou `null`. */
  private sceneCachable(voulu: boolean): LayerScene | null {
    if (!voulu || this.composite || this.farMode || !this.host.visible || this.scenes.length !== 1) return null
    const sc = this.scenes[0]!
    // Le ruban vif DANS ce root : c'est lui que la pose garde dessinable.
    if (this.live === null || this.live.parent !== sc.root) return null
    // Racine masquée : Pixi sort de `render` avant le clear, le RT garderait
    // l'image d'avant. Racine triable : le sprite posé en tête pourrait passer
    // derrière un enfant de zIndex négatif — on ne le suppose pas.
    if (sc.root.sortableChildren) return null
    // La passe de cache rend le root SANS ses ancêtres et REMPLACE sa
    // transformation locale par le retournement : root, `host` et le stage
    // doivent être neutres — identité (pivot, biais, origine compris), opaques,
    // sans teinte, sans filtre ni masque, en mode normal. Ils le sont toujours
    // en chemin direct ; le jour où l'un ne l'est plus, le cache se refuse.
    const stage = this.host.parent
    if (stage === null || !LayerStack.neutre(sc.root) || !LayerStack.neutre(this.host) || !LayerStack.neutre(stage)) return null
    // Un fondu de naissance en cours change l'image sans qu'un tampon bouge.
    if (etatChunks.horloge < etatChunks.naissanceMax + FONDU_S) return null
    // Rien de dessinable SOUS `host` (les tuiles dans leurs fondus, la
    // référence sous l'encre) : le sprite est opaque, il le recouvrirait.
    for (const c of stage.children) {
      if (c === this.host) break
      if (LayerStack.dessine(c)) return null
    }
    return sc
  }

  /** Le nœud est-il NEUTRE pour ses descendants (cf. `sceneCachable`) ?
   * `updateLocalTransform` ne recalcule que si une propriété a bougé. */
  private static neutre(c: Container): boolean {
    if (!c.visible || !c.renderable || c.alpha !== 1 || c.tint !== 0xffffff) return false
    if (c.blendMode !== 'inherit' && c.blendMode !== 'normal') return false
    if (c.mask != null || (c.filters !== undefined && c.filters !== null && c.filters.length > 0)) return false
    c.updateLocalTransform()
    const m = c.localTransform
    return m.a === 1 && m.b === 0 && m.c === 0 && m.d === 1 && m.tx === 0 && m.ty === 0
  }

  /** Le nœud dessine-t-il quelque chose ? (vue Pixi dessinable, ou un
   * descendant qui l'est). Sous `host` : les tuiles, la référence. */
  private static dessine(c: Container): boolean {
    if (!c.visible || !c.renderable || c.alpha <= 0) return false
    const k = c.children
    if (k.length === 0) return (c as unknown as { renderPipeId?: string }).renderPipeId !== undefined
    for (let i = 0; i < k.length; i++) if (LayerStack.dessine(k[i]!)) return true
    return false
  }

  /**
   * Le CONTENU du root, dans son ordre : ce que la pile y range elle-même —
   * champs (racine et nœuds), meshes, ères, bandes de gomme en déplacement,
   * aperçu de gomme. Tout le reste (ruban vif, répliques de symétrie) n'entre
   * pas dans l'image et reste dessiné par-dessus.
   */
  private contenuDe(sc: LayerScene): void {
    const out = this.cacheContenu
    out.length = 0
    for (const c of sc.root.children) {
      if (
        c === sc.chunks.layer ||
        c === sc.meshes ||
        c === sc.dragErase ||
        (this.liveErase !== null && c === this.liveErase) ||
        LayerStack.estChampOuEre(sc, c)
      ) {
        out.push(c)
      }
    }
  }

  /** Par frame de tracé : sans nœud ni ère (le cas courant), pas même un
   * itérateur. */
  private static estChampOuEre(sc: LayerScene, c: Container): boolean {
    if (sc.chunksParNoeud.size > 0) for (const f of sc.chunksParNoeud.values()) if (f.layer === c) return true
    if (sc.eres.size > 0) for (const g of sc.eres.values()) if (g.root === c) return true
    return false
  }

  private cleDe(sc: LayerScene, camera: Camera, out: Float64Array): void {
    const r = this.renderer
    const fond = r.background.colorRgba
    const g = grainFrame.uniforms as { uGrainEchelle: number; uGrainPapier: Float32Array }
    out[0] = camera.x
    out[1] = camera.y
    out[2] = camera.zoom
    out[3] = camera.angle
    out[4] = camera.node
    out[5] = r.screen.width
    out[6] = r.screen.height
    out[7] = r.resolution
    out[8] = fond[0]!
    out[9] = fond[1]!
    out[10] = fond[2]!
    out[11] = fond[3]!
    out[12] = g.uGrainEchelle
    out[13] = g.uGrainPapier[0]!
    out[14] = g.uGrainPapier[1]!
    out[15] = g.uGrainPapier[2]!
    out[16] = etatChunks.epoque
    out[17] = this.epoqueRendu
    out[18] = sc.root.uid
    empreinte.n = 0
    empreinte.uids = 0
    empreinte.h = 0x811c9dc5
    empreinte.etrangers = 0
    for (const c of this.cacheContenu) empreinteDe(c)
    out[19] = empreinte.n
    out[20] = empreinte.uids
    out[21] = empreinte.h
  }

  /** Rend le contenu dans `msaaRT`, sur le papier et RETOURNÉ — la passe que
   * le backbuffer ferait, au même MSAA et dans le même sens de rastérisation. */
  private construireCache(sc: LayerScene): void {
    this.ensureMsaa()
    const r = this.renderer
    const rt = this.msaaRT!
    const w = r.screen.width
    const h = r.screen.height
    const res = r.resolution
    if (this.cacheSaboteRedim) {
      if (rt.width !== w || rt.height !== h || rt.resolution !== res) rt.resize(w, h, res)
    } else {
      this.ajusterRTs(w, h, res)
    }
    const fond = r.background.colorRgba
    // Ce qui n'est pas du contenu ne va pas dans l'image : remis aussitôt.
    const tmp = this.cacheTmp
    tmp.length = 0
    for (const c of sc.root.children) {
      if (c.renderable && this.cacheContenu.indexOf(c) < 0) {
        c.renderable = false
        tmp.push(c)
      }
    }
    this.cacheRetourne.set(1, 0, 0, -1, 0, h)
    try {
      r.render({ container: sc.root, target: rt, clear: true, clearColor: fond, transform: this.cacheRetourne })
    } finally {
      for (const c of tmp) c.renderable = true
      tmp.length = 0
    }
  }

  private poserCache(sc: LayerScene): void {
    if (this.cacheSprite === null || this.cacheSprite.destroyed) {
      this.cacheSprite = new Sprite(this.blitTexMsaa!)
      // Recopié RETOURNÉ : la passe de cache l'a rendu à l'envers.
      this.cacheSprite.scale.y = -1
    }
    this.cacheSprite.y = this.renderer.screen.height
    sc.root.addChildAt(this.cacheSprite, 0)
    for (const c of this.cacheContenu) {
      if (c.renderable) {
        c.renderable = false
        this.cacheMasques.push(c)
      }
    }
    this.cachePose = true
  }

  // ------------------------------------------------------------- vignettes

  private thumbDirty = new Set<number>()
  private lastThumbAt = 0
  /** Pose caméra de la dernière capture d'INTÉRIM, par calque. Un calque
   * bloqué en intérim reste sale exprès ; sans ce mémo il repayait, toutes
   * les 400 ms et indéfiniment, un contentBounds + une lecture GPU
   * synchrone — hors chemin pointeur, mais pile dans la fenêtre
   * INTER-TRAIT d'un croquis en zoom profond, où le readback cale le
   * pipeline juste au départ du trait suivant (revue de la garde).
   *
   * L'ANGLE en fait partie depuis la T22 : il déplace les pixels extraits
   * exactement comme le fait un pan, donc il est un ÉCRIVAIN du sujet mémorisé
   * et un mémo qui l'ignore fige une vignette droite sur un canevas tourné
   * (leçon n°51 — énumérer TOUS les écrivains, pas seulement l'évident). */
  private interimPose = new Map<number, { x: number; y: number; z: number; a: number; nd: number }>()

  /** Vignettes de GROUPES REPLIÉS (3D) : jumelles des vignettes simples,
   * mais chaque entrée est le COMPOSITE des membres visibles (empilés
   * bas→haut). Même budget (une par appel, throttle 400 ms, jamais pendant
   * un tracé) et mêmes gardes (leçons 43/48/54). Le mémo d'intérim évite de
   * repayer N lectures GPU au repos quand rien n'a changé. */
  private groupThumbDirty = new Set<number>()
  private lastGroupThumbAt = 0
  private groupInterimPose = new Map<number, { x: number; y: number; z: number; a: number; nd: number }>()

  /** Nombre de traits ENCRÉS vivants par calque (gomme exclue). Tenu à
   * jour par main.ts aux trois seuls points où l'appartenance change
   * (création, suppression, restauration) : c'est la VÉRITÉ du document,
   * là où le champ de chunks n'est qu'un état de rendu (un trait pas
   * encore monté, verrouillé ou en cours de déplacement n'y figure pas).
   * O(1) — jamais de balayage des traits pour répondre « vide ? ». */
  private ink = new Map<number, number>()

  noteInk(layerId: number, delta: number): void {
    this.ink.set(layerId, (this.ink.get(layerId) ?? 0) + delta)
  }

  /** Le calque est-il RÉELLEMENT vide (aucune encre au document) ?
   *
   * PUBLIQUE depuis la 4.15 : le scrub à trois doigts doit dire à l'utilisateur
   * ce qu'il vient de faire, et « vidé » ne doit pas être annoncé quand il n'y
   * avait rien à vider (un succès indiscernable d'un échec est un bug, leçon
   * n°64). Il fallait donc LA vérité du document, celle qui est O(1) — surtout
   * pas un balayage de `strokes[]` par geste. */
  /** Nombre de traits ENCRÉS vivants d'un calque — O(1), le compteur tenu aux
   * trois points où l'appartenance change. Exposé pour la voie R, qui a besoin
   * du COMPTE pour l'annoncer sans avoir à parcourir le document (leçon n°48 :
   * la vérité vient du document, mais elle ne coûte pas un balayage). */
  inkOf(layerId: number): number {
    return this.ink.get(layerId) ?? 0
  }

  isEmpty(layerId: number): boolean {
    return (this.ink.get(layerId) ?? 0) <= 0
  }

  /** Contenu du calque modifié → vignette à rafraîchir. Le mémo d'intérim
   * tombe avec : la pose caméra n'a peut-être pas bougé, mais le CONTENU
   * si — sans cet oubli, un trait dessiné en zoom profond ne rafraîchirait
   * plus jamais sa vignette. */
  touch(layerId: number): void {
    this.epoqueRendu++
    this.thumbDirty.add(layerId)
    this.interimPose.delete(layerId)
    // contenu d'un membre modifié → le composite du groupe REPLIÉ change
    const gid = this.byId.get(layerId)?.rec.groupId
    if (gid !== undefined) this.markGroupDirty(gid)
  }

  touchAll(): void {
    this.epoqueRendu++
    for (const sc of this.scenes) this.thumbDirty.add(sc.rec.id)
  }

  /** Vignette d'un groupe REPLIÉ à refaire. Le mémo d'intérim tombe avec —
   * comme touch() pour les vignettes simples, tout écrivain du sujet capturé
   * doit invalider le mémo (leçon n°51). */
  private markGroupDirty(gid: number): void {
    this.groupThumbDirty.add(gid)
    this.groupInterimPose.delete(gid)
  }

  /**
   * Vignettes du panneau : UNE par appel maximum, throttlées (≥ 400 ms),
   * jamais pendant un tracé. Readback GPU minuscule (≤ VIGNETTE_W px) — hors
   * chemin chaud par construction.
   *
   * Cadrage CONTENU (retour Reda) : la vignette montre la boîte englobante
   * de l'encre du calque, pas la vue caméra. Comme l'extraction ne peut
   * lire que ce qui est effectivement rendu, un calque dont le contenu est
   * hors vue (zoom profond ailleurs) GARDE sa dernière vignette au lieu de
   * se vider — il reste marqué sale et se rafraîchit au prochain passage
   * en vue globale.
   */
  updateThumbs(
    onThumb: (id: number, canvas: HTMLCanvasElement) => void,
    allow: boolean,
    // Type COMPLET depuis la T22 : le cadrage d'une vignette a maintenant
    // besoin de l'angle et de la projection, pas seulement de la pose. Le
    // triplet structurel d'avant nommait exactement ce qui était lu ; il ne le
    // ferait plus, et une liste de dépendances fausse est pire qu'un import.
    camera: Camera,
  ): void {
    if (!allow || this.farMode || this.thumbDirty.size === 0) return
    const now = performance.now()
    if (now - this.lastThumbAt < 400) return
    // un balayage même infructueux consomme la fenêtre (revue hot-path :
    // sinon, contenu hors vue = O(calques × chunks) à chaque frame)
    this.lastThumbAt = now
    const w = this.renderer.screen.width
    const h = this.renderer.screen.height
    if (w <= 0 || h <= 0) return
    for (const id of this.thumbDirty) {
      const sc = this.byId.get(id)
      if (!sc) {
        this.thumbDirty.delete(id)
        this.interimPose.delete(id)
        continue
      }
      // Calque MASQUÉ (œil décoché ou écarté par un Solo) : `sc.root.visible`
      // est faux, et l'extraction Pixi ne rend alors RIEN — mesuré : une
      // vignette pleine passe à blanc puis revient au ré-affichage. Capturer
      // ici afficherait donc « calque vide » d'un calque qui a du contenu
      // (leçon n°43). On garde la dernière bonne vignette, le calque reste
      // sale et se recapture au ré-affichage. Sortie O(1), avant tout coût.
      if (!this.effVisible(sc.rec)) continue
      // Champ ENCORE EN MOUVEMENT : un trait vient d'y être ajouté (montage
      // différé d'un collage, d'un undo, d'une zone froide…) et émerge en
      // fondu de naissance (tramage Bayer ≤ 220 ms). Capturer maintenant
      // lirait du papier et se figerait en « planche vide » définitive —
      // mesuré au banc : collage de 3 calques, la copie portant la gomme
      // capturée à +2 frames = 0 pixel, déclarée finale (leçon n°54, la
      // n°41 appliquée aux vignettes ; bug trouvé par Reda). Le calque
      // reste sale, on repasse quand le champ est au calme. Sortie O(1).
      // Le champ le PLUS RÉCEMMENT écrit, tous nœuds confondus : si l'un d'eux
      // vient de recevoir de l'encre, la vignette doit attendre comme avant —
      // sinon elle capturerait un fondu de naissance en cours et se figerait
      // sur du papier (leçon n°54).
      if (performance.now() - this.dernierAjout(sc) < 300) continue
      // Extrait d'intérim DÉJÀ pris sous cette pose caméra exacte, contenu
      // inchangé depuis (touch() oublie le mémo) : refaire la capture
      // donnerait le pixel identique. On sort avant contentBounds ET avant
      // la lecture GPU. `allow` garantit déjà la caméra au repos, la
      // comparaison est donc exacte et O(1).
      const cle = this.cleDePose(camera)
      if (this.memePose(this.interimPose.get(id), cle)) continue
      // L'ENCRE DANS LA VUE COURANTE (A3) : racine ET champs de nœud joignables,
      // unis à l'ÉCRAN (`cadreEcran`) — un calque dont l'encre vit en profondeur
      // n'est plus sauté.
      // CONTRE-PREUVE du banc A3 : l'avant — un calque à encre de nœud est sauté
      if (this.sabotageA3SauterNoeuds) {
        let deNoeud = false
        for (const f of sc.chunksParNoeud.values()) if (f.aDuContenu()) deNoeud = true
        if (deNoeud) continue
      }
      const cadre = this.cadreEcran([sc], camera, w, h)
      if (!cadre) {
        // Pas de bornes de chunks ≠ calque vide : un trait pas encore
        // monté (zone froide), verrouillé (mesh) ou en cours de
        // déplacement n'est pas dans le champ. On ne VIDE la vignette que
        // si le document dit le calque réellement vide — sinon on garde la
        // dernière bonne (leçon n°43 : un indicateur d'état ne doit jamais
        // affirmer un état faux ; le « calque vidé » vu par Reda).
        if (this.isEmpty(id)) {
          this.thumbDirty.delete(id)
          const blank = document.createElement('canvas')
          blank.width = 88
          blank.height = 62
          onThumb(id, blank)
          return
        }
        continue // contenu réel non encore monté : on retentera
      }
      // Cadre ÉCRAN du contenu : quatre coins depuis la T22, parce que sous
      // canevas tourné la bbox monde arrive penchée et deux coins ne la bornent
      // plus. Le cadrage reste celui du CONTENU (leçon n°43), jamais de la vue.
      const [sx0, sy0, sx1, sy1] = cadre
      const bw = Math.max(sx1 - sx0, 1)
      const bh = Math.max(sy1 - sy0, 1)
      const ix = Math.max(0, Math.min(sx1, w) - Math.max(sx0, 0))
      const iy = Math.max(0, Math.min(sy1, h) - Math.max(sy0, 0))
      // Exiger 65 % du contenu à l'écran laissait la vignette vierge À VIE
      // dès que le contenu déborde de la vue — il ne PEUT alors jamais
      // atteindre le seuil (trouvé par Reda : traits plus longs que l'écran,
      // 0,644 mesuré contre 0,65 ; puis traits sortant par la droite,
      // 0,58 — « les traits noirs n'apparaissent plus »). On accepte donc un
      // EXTRAIT dès qu'il est représentatif : une part notable du contenu à
      // l'écran, OU du contenu qui remplit l'écran. Ce qu'on refuse reste ce
      // que visait la leçon n°43 : capturer alors que le contenu est
      // essentiellement HORS vue (on garde la dernière bonne vignette). Le
      // cadrage suit toujours le CONTENU borné à l'écran, jamais la vue nue.
      const visFrac = (ix * iy) / (bw * bh) // part du contenu à l'écran
      const screenFrac = (ix * iy) / (w * h) // part de l'écran couverte
      if (visFrac < 0.35 && screenFrac < 0.25) continue
      // Extrait d'INTÉRIM (peu du contenu visible mais l'écran est couvert,
      // ex. zoom profond dans un coin du dessin) : la vignette est mise à
      // jour mais le calque RESTE sale — un cadrage plus complet la
      // remplacera dès que possible. Sans ça, un gros plan de trois traits
      // se figeait comme vignette « à jour » du calque entier (revue de la
      // garde — le miroir de la leçon n°43 : vignette fausse au lieu de
      // vignette blanche).
      const interim = visFrac < 0.35
      const pad = Math.max(bw, bh) * 0.06
      const fx = Math.max(0, sx0 - pad)
      const fy = Math.max(0, sy0 - pad)
      const fw = Math.min(w, sx1 + pad) - fx
      const fh = Math.min(h, sy1 + pad) - fy
      if (fw < 1 || fh < 1) continue
      this.thumbDirty.delete(id)
      // delete PUIS re-add : le calque repart en FIN de rotation du Set —
      // les autres vignettes sales passent d'abord (pas de famine)
      if (interim) {
        this.thumbDirty.add(id)
        this.interimPose.set(id, cle)
      } else this.interimPose.delete(id)
      this.surExtraction?.(true)
      let canvas: HTMLCanvasElement
      try {
        // Sous filet (A62) : l'extraction RE-REND la racine, marqueurs compris.
        canvas = this.extraireCanvas(sc, new Rectangle(fx, fy, fw, fh),
          // petit contenu re-rendu net (vectoriel), plafonné en largeur ET
          // en hauteur pour la mémoire (contenu filiforme vertical)
          Math.min(VIGNETTE_W / fw, 352 / fh, 4))
      } finally {
        this.surExtraction?.(false)
      }
      onThumb(id, canvas)
      // Ce `return` est PORTEUR DE CORRECTION, pas une optimisation : on
      // vient de muter `thumbDirty` (delete + re-add) PENDANT son itération.
      // Sémantique des Set : l'élément ré-ajouté repart en fin et SERAIT
      // revisité par le même itérateur. Traiter plusieurs vignettes par
      // appel sans revoir ce point ferait boucler à l'infini sur un calque
      // en intérim, dans une seule frame (revue de la garde).
      return
    }
  }

  /**
   * Vignettes des groupes REPLIÉS : le COMPOSITE de tous les membres
   * VISIBLES, empilés bas→haut au MÊME cadre et à la MÊME résolution.
   * Jumelle de `updateThumbs` — un groupe par appel, throttlée (≥ 400 ms),
   * jamais pendant un tracé (garanti par `allow`). Opacité/blend par calque
   * ignorés (cohérent avec la vignette simple, qui extrait `sc.root` brut).
   * Le cadrage suit le CONTENU (union des bbox d'encre), jamais la vue nue,
   * et refuse tout état faux (garde la dernière bonne vignette dans le
   * doute — leçons 43/48/54).
   */
  updateGroupThumbs(
    onGroupThumb: (gid: number, canvas: HTMLCanvasElement) => void,
    allow: boolean,
    // Type COMPLET depuis la T22 : le cadrage d'une vignette a maintenant
    // besoin de l'angle et de la projection, pas seulement de la pose. Le
    // triplet structurel d'avant nommait exactement ce qui était lu ; il ne le
    // ferait plus, et une liste de dépendances fausse est pire qu'un import.
    camera: Camera,
  ): void {
    if (!allow || this.farMode || this.groupThumbDirty.size === 0) return
    const now = performance.now()
    if (now - this.lastGroupThumbAt < 400) return
    this.lastGroupThumbAt = now
    const w = this.renderer.screen.width
    const h = this.renderer.screen.height
    if (w <= 0 || h <= 0) return
    for (const gid of this.groupThumbDirty) {
      const g = this.groups.get(gid)
      // Groupe disparu ou DÉPLIÉ : plus de vignette de groupe à entretenir
      // (déplié = chaque membre affiche la sienne via updateThumbs). O(1).
      if (!g || !g.collapsed) {
        this.groupThumbDirty.delete(gid)
        this.groupInterimPose.delete(gid)
        continue
      }
      // Groupe MASQUÉ (œil du groupe décoché) : l'extraction ne rendrait RIEN
      // → on garde la dernière bonne, le groupe reste sale (leçon n°43).
      if (!g.visible) continue
      // Membres VISIBLES en ordre de pile (bas→haut : this.scenes l'est).
      const members: LayerScene[] = []
      for (const sc of this.scenes) {
        if (sc.rec.groupId === gid && this.effVisible(sc.rec)) members.push(sc)
      }
      // Aucun membre affiché (Solo hors du groupe, tous les œils décochés) :
      // garder la dernière bonne, rester sale (même esprit que n°43).
      if (members.length === 0) continue
      // Un membre ENCORE EN MOUVEMENT (montage différé, undo, zone froide) :
      // capturer lirait du papier et se figerait vide (leçon n°54). On
      // diffère avant tout coût GPU ; le groupe reste sale.
      let moving = false
      for (const sc of members) {
        if (performance.now() - this.dernierAjout(sc) < 300) {
          moving = true
          break
        }
      }
      if (moving) continue
      // Composite DÉJÀ pris sous cette pose caméra exacte, rien touché depuis
      // (markGroupDirty oublie le mémo) : refaire donnerait le même pixel —
      // on sort avant l'union ET avant les N lectures GPU. O(1).
      const cle = this.cleDePose(camera)
      if (this.memePose(this.groupInterimPose.get(gid), cle)) continue
      // L'encre des membres DANS LA VUE COURANTE (A3) : l'union MONDE de leurs
      // bornes racine projetée une fois (le chemin d'avant), plus leurs champs de
      // nœud à l'écran (`cadreEcran`). Un membre sans bornes ne contribue rien —
      // pas une preuve de vacuité, cf. n°48.
      const cadre = this.cadreEcran(members, camera, w, h)
      if (cadre === null) {
        // Aucune borne pour aucun membre. Vide RÉEL (document) → vignette
        // vierge ; sinon contenu non encore monté → on retentera (n°48).
        if (members.every((sc) => this.isEmpty(sc.rec.id))) {
          this.groupThumbDirty.delete(gid)
          const blank = document.createElement('canvas')
          blank.width = 88
          blank.height = 62
          onGroupThumb(gid, blank)
          return
        }
        continue
      }
      // Projection écran + gardes IDENTIQUES à la vignette simple.
      const [sx0, sy0, sx1, sy1] = cadre
      const bw = Math.max(sx1 - sx0, 1)
      const bh = Math.max(sy1 - sy0, 1)
      const ix = Math.max(0, Math.min(sx1, w) - Math.max(sx0, 0))
      const iy = Math.max(0, Math.min(sy1, h) - Math.max(sy0, 0))
      const visFrac = (ix * iy) / (bw * bh)
      const screenFrac = (ix * iy) / (w * h)
      if (visFrac < 0.35 && screenFrac < 0.25) continue
      const interim = visFrac < 0.35
      const pad = Math.max(bw, bh) * 0.06
      const fx = Math.max(0, sx0 - pad)
      const fy = Math.max(0, sy0 - pad)
      const fw = Math.min(w, sx1 + pad) - fx
      const fh = Math.min(h, sy1 + pad) - fy
      if (fw < 1 || fh < 1) continue
      this.groupThumbDirty.delete(gid)
      if (interim) {
        this.groupThumbDirty.add(gid)
        this.groupInterimPose.set(gid, cle)
      } else this.groupInterimPose.delete(gid)
      // Extraire chaque membre au MÊME frame + MÊME résolution → dimensions
      // identiques, empilables au pixel. Composer bas→haut.
      const frame = new Rectangle(fx, fy, fw, fh)
      const resolution = Math.min(VIGNETTE_W / fw, 352 / fh, 4)
      let composite: HTMLCanvasElement | null = null
      let cctx: CanvasRenderingContext2D | null = null
      // Même raison que `updateThumbs` (cf. `surExtraction`).
      this.surExtraction?.(true)
      try {
        for (const sc of members) {
          const layerCanvas = this.extraireCanvas(sc, frame, resolution)
          if (!composite) {
            composite = document.createElement('canvas')
            composite.width = layerCanvas.width
            composite.height = layerCanvas.height
            cctx = composite.getContext('2d')
          }
          cctx?.drawImage(layerCanvas, 0, 0)
        }
      } finally {
        this.surExtraction?.(false)
      }
      if (composite) onGroupThumb(gid, composite)
      // Même raison que updateThumbs : on a muté groupThumbDirty pendant son
      // itération (delete + éventuel re-add) — on sort après un groupe.
      return
    }
  }

  // ---------------------------------------------------------------- privé

  private reindex(): void {
    this.epoqueRendu++
    this.orderById.clear()
    let ecrete = false
    for (let i = 0; i < this.scenes.length; i++) {
      const rec = this.scenes[i]!.rec
      this.orderById.set(rec.id, i)
      if (rec.clip === true) ecrete = true
    }
    if (ecrete) this.chainesEpoque++
  }

  /** Le calque a-t-il quelque chose à dessiner cette frame ? */
  private sceneDrawable(sc: LayerScene): boolean {
    const liveHere = this.live !== null && this.live.parent === sc.root && this.live.visible
    // ⚠️ TOUS LES CHAMPS, pas seulement celui de la racine. Un calque dont
    // l'encre ne vivrait QUE dans un nœud rendrait `false` ici et ne serait
    // JAMAIS composé : de l'encre invisible, sans un message. C'est un LECTEUR
    // du champ, pas une boucle qui le parcourt — et c'est cette distinction que
    // ma première énumération avait manquée.
    // Toutes ères comprises (A40) : un calque fusionné dont l'encre d'avant a été
    // effacée ne vit plus que dans ses ères — l'oublier ici le rendrait invisible.
    const chunksToDraw = this.champs(sc).some((f) => f.layer.visible && f.aDuContenu())
    if (chunksToDraw || aDesEnfants(sc.meshes) || liveHere) return true
    if (sc.eres.size === 0) return false
    for (const g of sc.eres.values()) if (aDesEnfants(g.meshes)) return true
    return false
  }

  /**
   * Fait passer le calque, déjà rendu seul dans `msaaRT`, par ses effets
   * raster — et rend la texture à blitter.
   *
   * LE NEUTRE EST UN COURT-CIRCUIT (leçon n°76), et il est en tête : sans flou,
   * cette fonction rend la texture du RT elle-même, sans allouer, sans
   * soumettre une passe, sans même lire la résolution. Un flou de rayon 0 n'est
   * PAS calculé comme un flou de rayon 0 — il n'est pas calculé du tout. C'est
   * ce qui rend la promesse « aucun effet actif ⇒ le chemin exact d'avant »
   * démontrable par construction plutôt que par mesure.
   *
   * ⚠️ CE QUE CETTE FONCTION NE PEUT PAS COUVRIR — le mur n°2 du plan, écrit
   * ici parce que c'est ici qu'il se voit. En vue DENSE, `setFarHidden` cache
   * les chunks de tous les calques et ce sont les TUILES qui affichent : le
   * calque qui arrive ici est alors presque vide, et son flou ne porte sur
   * rien. Les tuiles, elles, sont cuites À PLAT (tous calques confondus, lots
   * dans l'ordre (calque, order) — `tiles.ts`), donc elles n'ont aucun moyen d'isoler la
   * contribution d'un calque pour la flouter. Rendre le flou au champ lointain
   * demande de séparer les tuiles PAR CALQUE : c'est un chantier de tuiles, pas
   * une branche à ajouter ici.
   */
  private passeFx(sc: LayerScene, w: number, h: number, res: number, camera: Camera): Texture {
    const actifs = this.fxActifs(sc.rec.id)
    if (actifs.length === 0) return this.blitTexMsaa!
    this.flouPass ??= new PasseFlou()
    /**
     * LA CHAÎNE : chaque passe lit la SORTIE de la précédente, dans l'ordre du
     * moteur (`ORDRE_FX`). `fxActifs` a déjà écarté les neutres, donc aucune
     * passe ne tourne pour rien — le court-circuit n'est pas ici, il est plus
     * haut, et il est ainsi le même pour `compose`, pour la pastille et pour
     * les refus de fusion et d'export.
     */
    const origine: Texture = this.blitTexMsaa!
    let src: Texture = origine
    for (const { passe, r } of actifs) {
      const out = this.appliquerUnFx(passe, r, src, w, h, res, camera)
      if (out !== null) src = out
    }
    /**
     * LE MASQUE, UNE FOIS, EN FIN DE CHAÎNE (T9).
     *
     * Un masque vit par CALQUE : « les effets s'appliquent ici » se dit donc en
     * mélangeant le résultat de la chaîne avec l'ORIGINAL, selon la couverture
     * peinte. Le moduler passe par passe coûterait autant de lectures que de
     * passes pour dire exactement la même chose.
     *
     * ⚠️ NEUTRE : pas de masque ⇒ pas de mélange, effet PLEIN. C'est un
     * court-circuit en tête, pas un mélange à couverture 1 — même discipline
     * que le neutre des passes (leçon n°76), et surtout la seule sémantique
     * sûre : un masque vide qui éteindrait les effets ferait disparaître le
     * travail au premier trait de gomme.
     */
    const traits = this.masqueDe(sc.rec.id)
    if (traits.length === 0 || src === origine) return src
    this.masquePass ??= new PasseMasque()
    this.masqueArdoise ??= new MasqueArdoise()
    const couv = this.masqueArdoise.couverture(
      this.renderer, traits, this.masqueVersion, w, h, res,
      (wx, wy) => [camera.worldToScreenX(wx, wy), camera.worldToScreenY(wx, wy)],
      camera.zoom,
    )
    const cible = this.ardoiseLibre(src, origine, w, h, res)
    this.masquePass.rendre(
      this.renderer, origine.source, src.source, couv, cible,
      sc.rec.fxMasqueInverse === true,
    )
    return cible
  }

  /** UNE passe. Rend `null` quand elle n'a rien produit (rayon sous le texel) :
   * l'appelant garde alors l'entrée, ce qui est exactement ce qu'une passe sans
   * effet doit laisser derrière elle. */
  private appliquerUnFx(
    passe: string,
    r: Record<string, number>,
    src: Texture,
    w: number,
    h: number,
    res: number,
    camera: Camera,
  ): Texture | null {
    const p = this.flouPass!
    // MONDE → ÉCRAN : `camera.zoom` est en px CSS par unité monde, les rayons en
    // unités monde, donc le produit est en px CSS — la même unité que `w`/`h`,
    // qui est ce que la passe attend (elle convertit elle-même en texels).
    if (passe === 'flou') {
      return p.appliquer(this.renderer, src.source, w, h, res, (r.rayon ?? 0) * camera.zoom, r.rayon ?? 0)
    }
    if (passe === 'sharpen') {
      /**
       * NETTETÉ = masque flou : `original + k × (original − flou)`. On
       * RÉUTILISE la passe gaussienne pour produire le flou, plutôt que
       * d'écrire un noyau de netteté — un second noyau aurait sa propre
       * pyramide, son propre plafond et sa propre saturation à tenir d'accord
       * avec la première (leçon n°66).
       *
       * Le rayon est en TEXELS d'écran, fixe : c'est le seul effet de la vague
       * qui appartienne à la vitre, et `SHARPEN_RAYON_TEXELS` dit pourquoi.
       */
      const flou = p.appliquer(this.renderer, src.source, w, h, res, SHARPEN_RAYON_TEXELS / res, 0)
      if (flou === null) return null
      this.combinePass ??= new PasseCombine()
      // La cible ne peut être NI l'entrée NI le flou : la passe lit les deux.
      const cible = this.ardoiseLibre(src, flou, w, h, res)
      this.combinePass.rendre(this.renderer, src.source, flou.source, (r.intensite ?? 0) / 100, cible)
      return cible
    }
    if (passe === 'bloom') {
      /**
       * BLOOM = seuil → flou → additif, et les TROIS briques existaient déjà.
       *
       * `PasseFlou` resserve **telle quelle** (promesse tenue). `PasseCombine`
       * resserve dans sa STRUCTURE mais pas à l'identique : la netteté ajoute
       * une DIFFÉRENCE (`o − f`), le bloom ajoute la transformée elle-même
       * (`f`). Un uniforme de mode les sépare — je l'avais annoncée « telle
       * quelle », c'était un uniforme trop optimiste, et c'est dit au dossier.
       *
       * Le rayon (`size`) est en unités MONDE comme les deux flous : une lueur
       * ÉMANE de l'encre, elle appartient donc au dessin. C'est l'inverse de la
       * netteté, qui appartient à la vitre — et les deux exceptions sont
       * nommées là où elles naissent plutôt que déduites d'une règle générale.
       */
      this.seuilPass ??= new PasseSeuil()
      this.combinePass ??= new PasseCombine()
      const emis = this.ardoiseLibre(src, null, w, h, res)
      // `1 − amount` : le curseur du handbook monte quand la lueur GAGNE les
      // tons sombres, donc le seuil de luminance DESCEND quand il monte.
      this.seuilPass.rendre(
        this.renderer,
        src.source,
        emis,
        1 - Math.max(0, Math.min(1, (r.amount ?? 50) / 100)),
        (r.transition ?? 0) / 100,
      )
      const taille = r.size ?? 0
      const lueur = p.appliquer(this.renderer, emis.source, w, h, res, taille * camera.zoom, taille) ?? emis
      const cible = this.ardoiseLibre(src, lueur, w, h, res)
      this.combinePass.rendre(this.renderer, src.source, lueur.source, (r.burn ?? 0) / 100, cible, true)
      return cible
    }
    if (passe === 'chroma') {
      this.chromaPass ??= new PasseChroma()
      const cible = this.ardoiseLibre(src, null, w, h, res)
      // Le FOYER est projeté ICI, par l'appelant qui a la caméra : le shader ne
      // refait aucune projection, donc il est juste dans un export cadré comme
      // à l'écran (leçon n°87, même discipline que le bruit).
      // Pas de repli « centre de l'écran » : `camera` n'est pas nullable, et un
      // repli sur un paramètre qui ne peut pas manquer est un résultat FAUX ET
      // PLAUSIBLE en attente — il s'activerait en silence le jour où quelqu'un
      // rendrait le paramètre nullable. Mieux vaut échouer bruyamment.
      const foyer: [number, number] = [
        camera.worldToScreenX(r.foyerX ?? 0, r.foyerY ?? 0),
        camera.worldToScreenY(r.foyerX ?? 0, r.foyerY ?? 0),
      ]
      this.chromaPass.rendre(this.renderer, src.source, cible, w, h, foyer, r)
      return cible
    }
    if (passe === 'persp') {
      this.perspPass ??= new PassePerspective()
      const cible = this.ardoiseLibre(src, null, w, h, res)
      const foyer: [number, number] = [
        camera.worldToScreenX(r.foyerX ?? 0, r.foyerY ?? 0),
        camera.worldToScreenY(r.foyerX ?? 0, r.foyerY ?? 0),
      ]
      this.perspPass.rendre(this.renderer, src.source, cible, w, h, foyer, r)
      return cible
    }
    if (passe === 'glitch') {
      this.glitchPass ??= new PasseGlitch()
      const cible = this.ardoiseLibre(src, null, w, h, res)
      const cg = Math.cos(camera.angle) / camera.zoom
      const sg = Math.sin(camera.angle) / camera.zoom
      this.glitchPass.rendre(this.renderer, src.source, cible, w, h, {
        ox: camera.x, oy: camera.y, ax: cg, ay: -sg, bx: sg, by: cg,
      }, r)
      return cible
    }
    if (passe === 'trame') {
      this.tramePass ??= new PasseTrame()
      const cible = this.ardoiseLibre(src, null, w, h, res)
      const c2 = Math.cos(camera.angle) / camera.zoom
      const s2 = Math.sin(camera.angle) / camera.zoom
      this.tramePass.rendre(this.renderer, src.source, cible, w, h, {
        ox: camera.x, oy: camera.y, ax: c2, ay: -s2, bx: s2, by: c2,
      }, r)
      return cible
    }
    if (passe === 'noise') {
      this.bruitPass ??= new PasseBruit()
      const cible = this.ardoiseLibre(src, null, w, h, res)
      /**
       * LE REPÈRE ÉCRAN → MONDE, dérivé de la CAMÉRA et non de la matrice de la
       * passe (leçon n°87) : c'est ce qui rend le bruit juste dans un EXPORT
       * cadré, où la racine est translatée.
       *
       * ⚠️ Pas « ou une vignette » : une vignette n'atteint jamais cette
       * fonction — elle extrait `sc.root` directement, donc sans compositing et
       * sans aucune passe d'effet. Que les vignettes ne montrent aucun effet est
       * une réserve à part (T5, au dossier), et l'écrire ici revenait à
       * revendiquer une justesse sur un chemin qu'on ne traverse pas.
       *
       * Inverse de `worldToScreen` : (dx, dy) écran depuis le centre, rotation
       * inverse, division par le zoom.
       */
      const c = Math.cos(camera.angle) / camera.zoom
      const s = Math.sin(camera.angle) / camera.zoom
      this.bruitPass.rendre(this.renderer, src.source, cible, w, h, {
        ox: camera.x, oy: camera.y, ax: c, ay: -s, bx: s, by: c,
      }, r)
      return cible
    }
    if (passe === 'motion') {
      const l = r.longueur ?? 0
      /**
       * L'ANGLE EST EN MONDE, et il faut y ajouter celui du CANEVAS.
       *
       * Le réglage mémorise la direction par rapport au DESSIN (c'est ce qui
       * fait qu'une trainée de vitesse reste sur son axe quand on tourne le
       * canevas, T22). L'écran, lui, voit `angle_monde + camera.angle` : sans ce
       * terme, tourner le canevas ferait pivoter le flou par rapport au trait
       * qu'il floute — un flou qui « nage » sous le dessin, le défaut le plus
       * visible qu'un effet ancré puisse avoir.
       */
      const a = (r.angle ?? 0) * (Math.PI / 180) + camera.angle
      return p.appliquer(this.renderer, src.source, w, h, res, l * camera.zoom, l, {
        x: Math.cos(a),
        y: Math.sin(a),
      })
    }
    return null
  }

  /** Y a-t-il, juste au-dessus de la scène i, une chaîne écrêtée qui va
   * réellement se dessiner ? (borne la copie du masque aux frames utiles) */
  /**
   * LE MASQUE RESTREINT (A62 B7) — la base `base` rendue avec ses ères sous `pc`
   * MUETTES (0 : toute la base), effet compris (`passeFx`, comme le masque
   * plein), dans `clipTex`.
   *
   * On n'ÉTEINT rien (garde B7) : une bande de gomme de l'ère 0 mord par la
   * profondeur l'encre de TOUTES les ères — éteinte avec son conteneur, elle
   * laissait le masque voir l'encre gommée (S visible par-dessus la gomme, de
   * près seulement) ; et basculer `visible` reconstruit les instructions du
   * groupe de rendu à chaque frame. Un MARQUEUR permanent en tête de chaque
   * conteneur d'ère (`marqueCouleur`) coupe l'écriture de COULEUR des ères sous
   * `pc` le temps de cette passe seulement (`passeRestreinte`, −1 ailleurs : le
   * marqueur est inerte) : leur profondeur, plus lointaine que toute encre ≥ pc,
   * ne cache rien, et les bandes de toutes les ères continuent de mordre.
   * Coût : une passe de la base de plus par frame composée, pour ces seules
   * chaînes (nommé ; mémoïsable si la machine plancher le réclame).
   */
  private masqueRestreint(base: LayerScene, pc: number, w: number, h: number, res: number, camera: Camera): void {
    const renderer = this.renderer
    if (pc > 0) {
      // Le GROUPE de l'ère du plancher, même vide (garde B7, 2e passe) : les
      // groupes naissent à la demande, et sans lui le dernier marqueur rencontré
      // avant le TRAIT VIF (ajouté en fin de racine, `order` ≥ pc) serait muet —
      // le vif sortait sans couleur du masque, S apparaissait au relâché.
      this.groupeEre(base, pc)
      // Les marqueurs ne se posent qu'à la naissance d'un conteneur : tant que la
      // base garde le même nombre de groupes d'ère et de champs de nœud, rien à
      // reparcourir (garde B7, 3e passe : pas d'itérateur par frame).
      const forme = base.eres.size * 4096 + base.chunksParNoeud.size
      // (Le champ racine peut être TROQUÉ — rejeu : sa présence se vérifie aussi.)
      if (this.marquesBase.get(base) !== forme || !this.marquesCouleur.has(base.chunks.layer)) {
        this.marqueCouleur(base.chunks.layer, 0)
        this.marqueCouleur(base.meshes, 0)
        for (const f of base.chunksParNoeud.values()) this.marqueCouleur(f.layer, 0)
        for (const [p, g] of base.eres) this.marqueCouleur(g.root, p)
        this.marquesBase.set(base, forme)
      }
      this.passeRestreinte = pc
    }
    try {
      if (this.filetSabote || !this.verrouille(base.rec.id)) renderer.render({ container: base.root, target: this.msaaRT!, clear: true, clearColor: [0, 0, 0, 0] })
      else sousFilet(renderer, () => renderer.render({ container: base.root, target: this.msaaRT!, clear: true, clearColor: [0, 0, 0, 0] }))
    } finally {
      // Le filet : couleur rendue quoi qu'il arrive, marqueurs inertes.
      this.passeRestreinte = -1
      const gl = (renderer as unknown as { gl?: WebGL2RenderingContext }).gl
      gl?.colorMask(true, true, true, true)
    }
    const src = this.passeFx(base, w, h, res, camera)
    if (this.blitSprite!.texture !== src) this.blitSprite!.texture = src
    this.blitSprite!.alpha = 1
    this.blitSprite!.blendMode = 'normal'
    renderer.render({ container: this.blitRoot, target: this.clipTex!, clear: true, clearColor: [0, 0, 0, 0] })
  }

  /** −1 hors de la passe restreinte ; sinon le plancher d'écrêtage qu'elle sert. */
  private passeRestreinte = -1
  private marquesCouleur = new WeakMap<Container, RenderContainer>()
  /** La « forme » (groupes d'ère, champs de nœud) d'une base dont les marqueurs
   * de couleur sont posés. */
  private marquesBase = new WeakMap<LayerScene, number>()
  /** Pose (une fois) le marqueur de couleur en TÊTE d'un conteneur d'ère (trié :
   * zIndex sous toute tête de stencil et toute bande) — l'ère `p` du conteneur.
   * Inerte hors de `masqueRestreint`. */
  private marqueCouleur(c: Container, p: number): void {
    if (this.marquesCouleur.has(c)) return
    const m = new RenderContainer((r: Renderer) => {
      const pc = this.passeRestreinte
      if (pc < 0) return
      const gl = (r as unknown as { gl?: WebGL2RenderingContext }).gl
      if (gl === undefined) return
      const on = p >= pc
      gl.colorMask(on, on, on, on)
    })
    m.zIndex = -3e15
    marqueursInertes.add(m)
    c.addChildAt(m, 0)
    this.marquesCouleur.set(c, m)
  }

  private chainAbove(i: number): boolean {
    for (let k = i + 1; k < this.scenes.length; k++) {
      const sc = this.scenes[k]!
      if (sc.rec.clip !== true) return false
      if (this.effVisible(sc.rec) && sc.rec.opacity > 0 && this.sceneDrawable(sc)) return true
    }
    return false
  }

  /** RT du masque d'écrêtage — allouée au premier usage, jamais détruite
   * en cours de session (pool partagé, méta-piège n°6). */
  private ensureClipTex(): void {
    if (this.clipTex) return
    this.clipTex = RenderTexture.create({
      width: this.renderer.screen.width,
      height: this.renderer.screen.height,
      resolution: this.renderer.resolution,
      dynamic: true,
    })
  }

  private makeScene(rec: LayerRec): LayerScene {
    // A62 B7 : un calque qui NAÎT de son enregistrement (chargement, import,
    // restauration) avec un plancher d'écrêtage ouvre l'ère qu'il désigne dans sa
    // base — `refairePlanchers` ne tourne qu'au compactage. Le tableau d'une base
    // pas encore née est créé ici et repris par son champ (`tableauPlanchers`).
    if (rec.clipPlancher !== undefined && rec.clipPlancher.p > 0) this.ajouterPlancher(rec.clipPlancher.base, rec.clipPlancher.p)
    const root = new Container()
    const chunks = new ChunkField(this.strokes, this.tessellate, this.tableauPlanchers(rec.id), this.placeurEres(rec.id, 0), this.tableauPlanchersVerrou(rec.id))
    const meshes = new Container()
    meshes.sortableChildren = true
    root.addChild(chunks.layer, meshes)
    root.visible = rec.visible
    return { rec, root, chunks, chunksParNoeud: new Map(), meshes, dragErase: null, eres: new Map() }
  }

  /** Direct (pipeline actuel) ssi un seul calque « neutre » ; sinon les
   * roots sont détachés et rendus manuellement dans compose(). */
  private syncMode(): void {
    this.epoqueRendu++
    const wantComposite =
      this.scenes.length > 1 ||
      this.scenes[0]!.rec.opacity < 1 ||
      this.scenes[0]!.rec.blend !== 'normal' ||
      this.lockEver ||
      this.eraseEver ||
      this.douxExige ||
      this.imagesExige ||
      this.degradeExige ||
      /**
       * T5 — UN EFFET RASTER EXIGE LE COMPOSITE, et il l'exige de deux façons.
       *
       * La passe lit le calque rendu SEUL dans un render target plein écran, et
       * seul le composite en fournit un : dans le chemin direct, qui rend au
       * backbuffer, il n'y a rien à filtrer et l'effet ne ferait RIEN, en
       * silence. C'est mot pour mot la leçon n°52 (la gomme pixel qui n'a jamais
       * fonctionné sur un document à UN calque) et sa récidive n°63.
       *
       * `fxApercu` = un ajustement raster OUVERT. Il exige le RT dès l'aperçu,
       * avant même qu'un rayon soit posé — sinon le premier cran de glissement
       * basculerait le mode de composition sous la main — et il redescend à la
       * fermeture : ouvrir un flou puis annuler rend le document à son chemin
       * exact d'avant.
       *
       * ⚠️ Le flou ENGAGÉ, lui, est lu dans le balayage des scènes juste en
       * dessous, et surtout PAS par un drapeau « Ever ». `lockEver` et
       * `eraseEver` en sont parce que leur exigence vient du CONTENU DES TRAITS,
       * que `LayerStack` n'énumère pas : il faut qu'on la lui notifie, et une
       * notification s'oublie. Ici l'exigence vient du `LayerRec` lui-même, que
       * ce balayage parcourt DÉJÀ pour l'Alpha Lock et l'écrêtage — la dériver
       * de la structure la rend impossible à oublier (leçon n°79) et couvre du
       * même coup les six chemins qui posent un `flou` sans passer par
       * `setFlou` : chargement du disque, import `.encre`, undo d'une
       * suppression de calque, duplication, fusion, collage. En `Ever`, un
       * document RECHARGÉ avec un flou serait reparti dans le chemin direct,
       * donc avec un flou muet, au premier coup d'œil de Reda.
       */
      this.fxApercu !== null ||
      !this.background.visible ||
      this.scenes.some(
        (sc) => sc.rec.alphaLock === true || sc.rec.clip === true || fxPorteEffet(sc.rec),
      )
    this.composite = wantComposite
    this.host.removeChildren()
    if (wantComposite) {
      this.ensureResources()
      for (const sc of this.scenes) sc.root.removeFromParent()
      // damier SOUS l'accumulateur : visible uniquement quand le fond est
      // masqué (compose() gère sa visibilité par frame)
      this.host.addChild(this.checker!, this.accumSprite!)
    } else {
      this.host.addChild(this.scenes[0]!.root)
    }
  }

  /**
   * LES RT PLEIN ÉCRAN, à la taille de l'écran — CHACUN jugé sur SA taille.
   *
   * `compose` jugeait tout sur la taille de `msaaRT` seul : vrai tant que lui
   * seul le redimensionnait. Le cache de tracé redimensionne `msaaRT` en chemin
   * direct ; composite une fois (accumulateurs à la taille S1), direct, fenêtre
   * redimensionnée (S2), un tracé (msaaRT passe en S2), retour au composite :
   * le témoin disait « à jour » et les accumulateurs restaient en S1 — l'encre
   * composée décalée (garde du cache, classe de la leçon n°39). Appelé par
   * `compose` ET par le cache ; les ardoises des effets se jugent déjà elles-mêmes
   * (`ardoiseLibre`).
   */
  private ajusterRTs(w: number, h: number, res: number): void {
    const m = this.msaaRT
    if (this.cacheSaboteRedim) {
      // CONTRE-PREUVE de banc : l'ancien témoin unique.
      if (m !== null && (m.width !== w || m.height !== h || m.resolution !== res)) {
        m.resize(w, h, res)
        this.accumA?.resize(w, h, res)
        this.accumB?.resize(w, h, res)
        this.clipTex?.resize(w, h, res)
      }
      return
    }
    if (m !== null && (m.width !== w || m.height !== h || m.resolution !== res)) m.resize(w, h, res)
    // Trois appels et pas un tableau : `compose` passe ici à chaque frame.
    ajusterTexture(this.accumA, w, h, res)
    ajusterTexture(this.accumB, w, h, res)
    ajusterTexture(this.clipTex, w, h, res)
  }

  /**
   * Le RT MSAA et sa texture blittable, SEULS — extraits d'`ensureResources`
   * parce que le cache de tracé (chemin direct) en a besoin sans l'accumulateur
   * ni le damier : une RenderTarget de plus aurait doublé ~150 Mo de GPU en
   * Retina pour une session qui passe un jour en composite. Le RT est partagé :
   * le composite l'écrase à chaque calque, et le cache n'est jamais lu hors du
   * chemin direct (`sceneCachable`).
   */
  private ensureMsaa(): void {
    if (this.msaaRT) return
    // MSAA×4 + depth + stencil : même qualité que le backbuffer (leçon
    // n°15 — jamais de passe intermédiaire sans antialiasing), et le depth
    // test des chunks reste valable dans le RT.
    this.msaaRT = new RenderTarget({
      width: this.renderer.screen.width,
      height: this.renderer.screen.height,
      resolution: this.renderer.resolution,
      colorTextures: 1,
      antialias: true,
      depth: true,
      stencil: true,
    })
    // dynamic: true OBLIGATOIRE — sans lui, les sprites n'écoutent pas les
    // mises à jour de frame/UVs de leur texture : après un redimensionnement
    // de fenêtre, leurs quads gardent l'ANCIENNE taille et tout le dessin se
    // compose décalé/agrandi (le « décalage pointe/trait » de Reda).
    this.blitTexMsaa = new Texture({ source: this.msaaRT.colorTexture, dynamic: true })
  }

  private ensureResources(): void {
    if (this.accumA) return
    this.ensureMsaa()
    const w = this.renderer.screen.width
    const h = this.renderer.screen.height
    const res = this.renderer.resolution
    this.blitSprite = new Sprite(this.blitTexMsaa!)
    this.blitRoot.addChild(this.blitSprite)
    this.accumA = RenderTexture.create({ width: w, height: h, resolution: res, dynamic: true })
    this.accumSprite = new Sprite(this.accumA)
    // Damier de transparence (fond masqué) — texture 2×2 cases, écran fixe.
    // Les deux gris se lisent aux jetons du damier : la moitié CSS (pastille
    // de fond du panneau de calques) et cette moitié GPU disaient le même gris
    // en DEUX endroits, et rien ne les tenait d'accord. Une seule vérité
    // désormais. Ces jetons appartiennent au groupe CANVAS : ils ne changent PAS
    // avec l'apparence de l'interface, donc aucune invalidation ici — la texture
    // est cuite une fois, comme avant.
    const cnv = document.createElement('canvas')
    cnv.width = cnv.height = 32
    const ctx = cnv.getContext('2d')!
    ctx.fillStyle = jeton('damier-clair')
    ctx.fillRect(0, 0, 32, 32)
    ctx.fillStyle = jeton('damier-sombre')
    ctx.fillRect(0, 0, 16, 16)
    ctx.fillRect(16, 16, 16, 16)
    this.checker = new TilingSprite({ texture: Texture.from(cnv), width: w, height: h })
    this.checker.visible = false
  }

  /** PRÉCHAUFFAGE des modes avancés (Calques T5) : l'entrée du pointeur dans
   * la liste des modes établit d'avance ce que le PREMIER mode avancé de la
   * session payait au survol (68 à 96 ms mesurés en headless). Sans changer de mode ;
   * seulement en composite (sinon rien n'est à établir), et une fois.
   * L'allocation ne suffit pas (mesuré : le pic restait au premier survol) :
   * c'est le PREMIER rendu de la passe qui compile son programme et lie sa
   * cible. D'où une passe à blanc vers le jumeau — toute composition qui
   * l'emploie le re-vide (`clear: true`), et il n'est montré par personne. */
  prechaufferAvance(): void {
    if (!this.composite || this.accumB) return
    this.ensureResources()
    const r = this.renderer
    const w = r.screen.width
    const h = r.screen.height
    // Contexte perdu PENDANT la passe : on rend la place, sans quoi la garde
    // `accumB` croirait l'établissement fait et le premier mode avancé
    // composerait sur une passe à moitié montée. Le préchauffage est facultatif.
    try {
      this.ensureAdvanced(w, h, r.resolution)
      this.blendPass!.set(this.accumA!.source, this.accumA!.source, 0, 0, w, h, null)
      r.render({ container: this.blendRoot, target: this.accumB!, clear: true, clearColor: [0, 0, 0, 0] })
    } catch {
      if (this.blendPass) this.blendRoot.removeChild(this.blendPass.mesh)
      this.blendPass = null
      this.accumB = null
    }
  }

  /** Jumeau + passe de fusion, alloués au premier mode avancé utilisé. */
  private ensureAdvanced(w: number, h: number, res: number): void {
    if (this.accumB) return
    this.accumB = RenderTexture.create({ width: w, height: h, resolution: res, dynamic: true })
    this.blendPass = new BlendPass(this.accumA!.source, this.msaaRT!.colorTexture)
    this.blendRoot.addChild(this.blendPass.mesh)
  }
}
