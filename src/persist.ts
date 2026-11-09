import type { BrushOptions } from './tessellate'
import type { LayerGroup, LayerRec } from './layers'
import { ndValide } from './etage'
import { formeConnue, genreInattendu, genrePeintureConnu, type CouleurSauvee, type FiltreImage, type OpPhoto, type Peinture } from './types'
import { degradeDuFutur } from './degrade/peinture'
// LA TABLE DES MÉTAS DE LA FAÇADE, IMPORTÉE ET NON DÉCLARÉE ICI — elle vit dans
// `src/metas.ts` depuis le constat I4, pour que `encre.ts` puisse en dériver
// sans importer ce module. Ré-exportée plus bas : les importateurs d'ici ne
// changent pas de chemin.
import { CLES_META_API, type CleMetaApi } from './metas'

/**
 * Persistance locale SIMPLE (IndexedDB), entièrement hors du chemin chaud :
 * les traits modifiés sont marqués sales, l'écriture est débouncée (800 ms
 * d'accalmie). Format versionné par enregistrement. La caméra est sauvée à
 * part (meta) pour rouvrir le canvas là où on l'a laissé. Vague 3 : la
 * pile de calques vit dans meta['layers'] et chaque trait porte son
 * layerId (v:2 ; les v:1 chargés vont au calque du bas). v:3 ajoute `order`
 * (moteur-ordre) : l'empilement ne se déduit plus de l'id.
 *
 * VAGUE 7, T4 — MULTI-DOCUMENT. Le schéma ne bouge PAS d'un octet : c'est la
 * BASE qui se dédouble (une base IndexedDB par document, décision D du plan).
 * Cette classe apprend donc trois choses, et rien d'autre : ouvrir une base
 * NOMMÉE, vider sa file débouncée à la demande (`flushNow`), et se fermer
 * (`close`). Le document actuel garde `BASE_DEFAUT` — il est adopté tel quel,
 * aucun de ses enregistrements n'est réécrit (leçon n°36 : une réécriture d'ids
 * en masse a déjà coûté un trait à Reda, et ici il n'y a aucune raison d'en
 * payer une).
 */

/** La base du document HISTORIQUE. La Galerie l'adopte telle quelle comme
 * document n°1 : ce nom est donc une donnée du format, pas un détail. */
export const BASE_DEFAUT = 'encre-infinie'

/**
 * CE QU'UNE ÉCRITURE A EMPORTÉ AVEC ELLE — capturé à l'émission de la
 * transaction, relu seulement si elle échoue (cf. `reprendre`).
 *
 * On garde les VALEURS et non des drapeaux : entre l'émission et l'échec, les
 * champs de la classe ont déjà été remis à zéro (c'est le principe du flush), et
 * un drapeau seul ne saurait pas quoi réécrire.
 */
interface Lot {
  /** Une transaction refusée émet SOUVENT `error` PUIS `abort` — mesuré au banc :
   * le bandeau nommait « error » pendant que la console nommait « abort », donc
   * `reprendre` tournait deux fois sur le même lot. Le re-marquage est idempotent
   * (un `Set`), mais pas la correction de `traitsEcrits` : d'où ce drapeau, qui
   * fait de la reprise une opération à UN SEUL coup par lot. */
  repris: boolean
  readonly base: string
  readonly ids: number[]
  /** Les MÉTAS ci-dessous sont prises à la DERNIÈRE tranche (cf. `Vol`) : avant,
   * elles valent « rien » (`null`, `false`, vide) et restent dans leurs files. */
  camera: SavedCamera | null
  layers: LayerRec[] | null
  groups: LayerGroup[] | null
  background: SavedBackground | null
  bookmarks: unknown
  guides: unknown
  guidesSale: boolean
  texte: unknown
  texteSale: boolean
  grain: unknown
  grainSale: boolean
  /** Les métas de la façade emportées par cette transaction (`CLES_META_API`).
   * Capturées comme les douze autres surfaces, et reprises comme elles. */
  metaApi: ReadonlyMap<CleMetaApi, unknown>
  /**
   * LA TABLE DES NŒUDS (zoom ∞, T3) — capturée comme les onze autres surfaces,
   * et pour une raison plus dure qu'elles : si une transaction avorte, les
   * TRAITS repartent au flush suivant (ils sont re-marqués) mais la table, si
   * elle n'était pas ici, ne repartirait JAMAIS. Au rechargement, `ndRestaure`
   * ne trouverait plus le nœud et l'encre reviendrait à la racine **en
   * silence** — un trait déplacé sans un mot, ce qui est pire qu'un trait
   * perdu bruyamment.
   */
  noeuds: unknown
}

/**
 * ═══ L'ÉCRITURE EN TRANCHES (pot de peinture T4 — une ouverture de place) ═══
 *
 * `flush` émettait tous ses `put` dans UNE tâche, et un `put` sérialise
 * l'enregistrement ENTIER (points compris) en synchrone : mesuré sur un document
 * relu du disque, ~5,6 µs par objet — 59 ms à 10 000 objets, 560 ms à 100 000,
 * la frame qui la subit avec. Une ouverture de place (et son ⌘Z / ⇧⌘Z) réécrit
 * tout ce qui est au-dessus de l'encre du bord : le document entier quand le
 * contour est le premier objet tracé.
 *
 * Les `put` partent donc par TRANCHES de `TRANCHE_MS`, chacune lancée depuis le
 * `onsuccess` du dernier `put` de la précédente — c'est la règle d'IndexedDB qui
 * garde la transaction ACTIVE : TOUT part dans la MÊME transaction, donc tout
 * arrive ou rien (un décalage à moitié écrit donnerait des inversions
 * d'empilement au rechargement). Entre deux tranches, la frame passe.
 *
 * LA COHÉRENCE DE L'INSTANTANÉ — le prix des tranches, et sa parade : les
 * enregistrements sont lus au moment où leur tranche part, plus tous au même
 * instant. Un changement qui touche plusieurs objets (une ouverture puis son ⌘Z,
 * un Arranger, une découpe et ses morceaux NEUFS) pourrait alors partir à moitié
 * avant, à moitié après. D'où la règle : TANT QUE DES TRANCHES RESTENT À PARTIR,
 * TOUTE MARQUE VA DANS LE VOL (`enfiler`) — un objet déjà écrit y est REMIS EN
 * QUEUE (son `put` suivant écrase le premier dans la même transaction), un objet
 * encore en file n'y change rien (il sera lu frais), un objet neuf s'y ajoute —,
 * et les MÉTAS (caméra, calques, nœuds…) ne partent qu'avec la DERNIÈRE tranche.
 * La dernière tranche part dans une seule tâche : à son instant T, tout objet
 * marqué depuis le début du vol a été lu APRÈS sa dernière marque, tout autre
 * n'a pas changé — la transaction est l'instantané du document à T, entier.
 *
 * ⚠️ JAMAIS « une marque REND le vol » (le premier jet, garde T4 passe 2) : sous
 * une activité soutenue (tracés, gomme, ⌘Z), chaque marque d'un objet encore en
 * file annulait la transaction et la relançait — RIEN n'arrivait au disque, les
 * traits neufs compris : la famine que `ATTENTE_MAX_MS` avait fermée, rouverte.
 * Le vol se termine donc toujours : la file avance de ~700 objets par tranche (au
 * pas de la base : mesuré ~10 s pour réécrire 100 000 objets en headless, sous
 * activité — le commit d'avant les tranches attendait la base autant), et seul un vol plus vieux que `VOL_MAX_MS` — des ⌘Z / ⇧⌘Z d'une
 * ouverture de place sur un très gros document, en rafale soutenue pendant une
 * demi-minute, plus vite que la file ne s'écoule — finit le reste D'UN BLOC : la
 * seule pointe (≤ ~5,6 µs par objet restant), bornée, que seul ce cas paie. Le
 * plafond est large exprès : plus court, il tomberait sur l'écriture ORDINAIRE
 * d'une ouverture de place sous la main, et la pointe avec.
 * L'interruption reste, mais pour les seules sorties : la page s'en va
 * (`ecrireMaintenant`), la base se ferme (`close`), une autre s'ouvre (`init`),
 * le document est renuméroté (`compact`).
 *
 * LES DOUBLONS se fusionnent à la constitution du vol (un remplissage, son ⌘Z et
 * son ⇧⌘Z en moins de 800 ms = trois lots des MÊMES objets : un seul `put` par
 * objet), par le même marqueur que la file (`enAttente`).
 *
 * `commitDemande` (la page s'en va) écrit TOUT d'un bloc, comme avant : des
 * tranches qui attendent un `onsuccess` ne partiraient jamais. `flushNow` aussi
 * (une bascule de document) : rien ne peut alors interrompre son écriture.
 */
const TRANCHE_MS = 4
/** Reprises immédiates en série sans un objet écrit (moteur strict) : au-delà, la
 * série s'arrête et le dit (cf. `Persistence.reprisesSerie`). */
const REPRISES_MAX = 4
/** Relances automatiques après des refus CONSÉCUTIFS de la base (`reprendre`). */
const REPRISES_BASE_MAX = 3
/** Passages de `flushNow` au plus (le premier compris), chacun conditionné à un
 * PROGRÈS du précédent. */
const FLUSHNOW_PASSES = 3
/** L'âge au-delà duquel un vol finit d'un bloc (cf. ci-dessus) : il se termine. */
const VOL_MAX_MS = 30_000
interface Vol {
  readonly tx: IDBTransaction
  readonly lot: Lot
  /** La FILE de l'écriture, dans l'ordre où ses objets partent : `file[0, longueur)`,
   * agrandie par doublement quand une marque s'y ajoute (`enfiler`). */
  file: Uint32Array
  longueur: number
  /** Le prochain à partir (`file[curseur]`). Tant que `curseur < longueur`, le vol
   * est ACTIF : les marques y vont. */
  curseur: number
  /** Indexé par id : 1 = dans la file, pas encore écrit. Alloué à la constitution
   * quand la file vient de plusieurs sources (le dédoublonnage), sinon quand la
   * première tranche ne suffit pas (une petite écriture n'en paie pas
   * l'allocation) — donc TOUJOURS présent quand le vol est actif. */
  enAttente: Uint8Array | null
  /** `performance.now()` à la constitution : au-delà de `VOL_MAX_MS`, la
   * tranche suivante écrit tout le reste. */
  readonly debut: number
  /** Une écriture demandée pendant le vol : elle part à sa fin. */
  suite: boolean
  /** La file est consommée mais la DERNIÈRE tranche (métas, refusés, retenus)
   * attend le `onsuccess` qui suit un refus (garde T4 passe 6) : le vol est
   * encore actif — un minuteur qui tirerait là ouvrirait un vol neuf, et
   * l'ancienne dernière tranche ne partirait jamais. */
  suiteEnAttente: boolean
  readonly fin: Promise<void>
}
/**
 * ═══ LA VERSION DE LA BASE, MONTÉE PARESSEUSEMENT (pot de peinture, T2) ═══
 *
 * Une base de TRAITS reste en v1, identique à l'octet à ce qu'elle était : un
 * document sans aplat ne voit jamais passer ce qui suit. Elle passe en v2 — LA
 * montée des genres non-traits, une seule pour les aplats, les images
 * (`calque-image/spec.md` § 5.2) et les dégradés (`degrade/spec.md` § 2.3) —
 * juste AVANT que son premier enregistrement non-trait parte (`monterVersion`).
 *
 * POURQUOI LA VERSION ET PAS LE `v:` DE L'ENREGISTREMENT : un build antérieur ne
 * relit jamais `v` (aucun lecteur), il prendrait un aplat pour un trait sans
 * points et pourrait le réécrire tel. Il ouvre sa base à la version 1 : une base
 * v2 lui rend `VersionError`, il REFUSE au lieu de corrompre (R9 de la spec).
 *
 * Ce build-ci ouvre SANS numéro (la base à la version qu'elle a) et refuse
 * lui-même tout ce qui dépasse `DB_VERSION_GENRES` (`BasePlusRecente`).
 *
 * UN TRAIT À CANAL D'OPACITÉ (moteur de brosses, D2) EXIGE AUSSI LA V2 (`exigeV2`)
 * — décision de l'orchestrateur, doctrine R9 « refuser plutôt que perdre en
 * silence » : un build d'avant le lirait comme un trait à opacité pleine, puis le
 * RÉÉCRIRAIT sans son canal au premier enregistrement (mesuré par la garde D2).
 * Refusé par la version, il ne peut plus le perdre. RÉSIDU NOMMÉ : le seul build
 * qui accepte la v2 sans connaître le canal est `d046684` (ColorDrop T2 seul,
 * jamais publié) — il lirait un trait à canal à opacité pleine. Une base sans
 * trait à canal ni aplat reste en v1, à l'octet.
 *
 * UNE BANDE À PLANCHER (constat A40) EXIGE AUSSI LA V2, même doctrine : un build
 * d'avant les genres la relirait sans plancher et la réécrirait telle, et elle
 * mordrait l'encre que la fusion lui avait laissée. RÉSIDU NOMMÉ, plus large que
 * celui du canal : les builds v2 d'avant A40 (`d046684` → `4c4cd2d`, branche
 * jamais déployée) acceptent la base sans connaître la clef — et celui d'entre
 * eux qui COMPACTE les ordres au chargement (`ORDER_COMPACT_SEUIL`) réécrit
 * toutes les bandes SANS elle : perte définitive (rouvrir une ancienne branche
 * sur le même navigateur après A40). Risque accepté par l'orchestrateur.
 */
const DB_VERSION_GENRES = 2

/**
 * CET ENREGISTREMENT EXIGE-T-IL UNE BASE V2 ? — un objet qui n'est pas un trait
 * (T2), un trait qui porte un canal d'opacité (D2), une bande à plancher (A40),
 * ou un trait à plancher de verrou (A62, même doctrine que la bande : un build
 * d'avant le relirait sans lui et le réécrirait tel). LE prédicat des trois
 * sites qui décident (`flush`, les deux passes de `compact`) : une règle dite en
 * un seul endroit ne peut pas être vraie d'un site et fausse d'un autre (n°105).
 */
function exigeV2(snap: SavedStroke): boolean {
  return snap.forme !== undefined || snap.opa !== undefined || snap.plancher !== undefined || snap.plancherVerrou !== undefined
}

/**
 * LA BASE A ÉTÉ ÉCRITE PAR UNE VERSION PLUS RÉCENTE — elle dépasse ce que ce
 * build sait lire. Une classe à part, comme `OuvertureBloquee` : l'appelant doit
 * pouvoir le DIRE (« mets l'application à jour »), pas « IndexedDB indisponible ».
 */
export class BasePlusRecente extends Error {}

/** La phrase de ce refus — la même que celle de la copie de secours (`refusBase`)
 * et que celle du fichier `.encre` : un seul sens pour « version plus récente ». */
const MESSAGE_PLUS_RECENTE = 'ce document a été écrit par une version plus récente de l’application'

/** UN TRAIT sur le disque — tous les enregistrements d'avant les aplats. */
export interface SavedTrait {
  /** Absente : la clef n'est jamais écrite pour un trait (disque identique au bit). */
  forme?: undefined
  v: 1 | 2 | 3
  id: number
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
  /**
   * ORDRE D'EMPILEMENT (moteur-ordre, v:3) — absent avant : on retombe alors
   * sur l'`id` ENREGISTRÉ, qui portait l'ordre à lui seul jusqu'ici.
   *
   * Il DOIT être persisté séparément : au chargement les ids sont compactés
   * (leçon n°36) et un `order` re-dérivé du nouvel id perdrait l'empilement
   * d'un document contenant des traits découpés. Et il ne doit surtout PAS
   * être recompacté au chargement — ce serait muter le document, la moitié
   * de la leçon n°36 qui ne s'applique QU'aux ids.
   */
  order?: number
  /** Calque d'appartenance (absent sur les v:1 → calque du bas). */
  layerId?: number
  /**
   * GROUPE DE TRAITS (vague 6, T14) — absent avant, et absent sur l'immense
   * majorité des traits ensuite : un trait non groupé n'écrit pas la clef.
   * Aucun changement de `v` : un champ OPTIONNEL ajouté à un schéma qui en a
   * déjà quatre ne casse aucun lecteur, et un enregistrement v:3 écrit hier se
   * relit à l'identique (leçon n°80 — la relecture est défensive, champ par
   * champ, et un `groupId` invalide est NOMMÉ puis ignoré, jamais fatal).
   */
  groupId?: number
  /** Trait de gomme pixel (absent avant la vague 3B → false). */
  erase?: boolean
  /** Trait tracé sous Alpha Lock (absent avant la 3B.2 → false). */
  alock?: boolean
  ox: number
  oy: number
  drawZoom: number
  brush: BrushOptions
  color: string
  /** Verrou d'ÉPAISSEUR (Thickness Lock). La clef garde son nom d'origine :
   * elle est écrite dans les documents depuis l'étape 5, et la renommer les
   * ferait tous rouvrir sans leur verrou. En mémoire le champ s'appelle
   * `thicknessLocked` depuis la T15 (collision de vocabulaire) — la traduction
   * se fait aux deux frontières, snapshot et relecture. */
  locked: boolean
  /** Verrou d'OBJET (T15) — absent avant, et absent tant qu'il vaut faux. */
  objLock?: boolean
  alpha: number
  deleted: boolean
  /** triplets x, y, pression (px de dessin, relatifs au premier point). */
  points: Float32Array
  /**
   * CANAL D'OPACITÉ d'un trait doux (moteur de brosses, D2) — une valeur par
   * point, figée au relâché (`StrokeRec.opa`). Absent sur tout autre trait : un
   * enregistrement d'hier se relit à l'identique. PRÉSENT, il exige une base v2
   * (`exigeV2`) — l'enregistrement garde son `v:3`, c'est la BASE qui monte ; un
   * canal illisible est écarté et NOMMÉ par `addStroke` (leçon n°152).
   */
  opa?: Float32Array
  /**
   * LE PLANCHER d'une bande de gomme (constat A40, `TraitRec.plancher`). Absent sur
   * toute autre bande et tout trait : un enregistrement d'hier se relit à
   * l'identique. PRÉSENT, il exige une base v2 (`exigeV2`), comme `opa` — un
   * build d'avant les genres le perdrait au premier enregistrement, et la bande
   * mordrait alors l'encre du dessous. Illisible : écarté et NOMMÉ (`poserPlancher`).
   */
  plancher?: number
  /**
   * LE PLANCHER DE VERROU d'un objet sous Alpha Lock (constat A62,
   * `ObjetCommun.plancherVerrou`). Absent sur tout objet posé à la main : un
   * enregistrement d'hier se relit à l'identique. PRÉSENT, il exige une base v2
   * (`exigeV2`), comme `plancher`. Illisible ou hors Alpha Lock : écarté et NOMMÉ
   * (`poserPlancherVerrou`).
   */
  plancherVerrou?: number
}

/**
 * UN APLAT sur le disque (pot de peinture, T2). `v: 4` — le premier
 * enregistrement qui n'est pas un trait, le même numéro que les images
 * (`calque-image/spec.md` § 5.2) : un lecteur futur distingue sans deviner.
 * Il n'existe QUE dans une base v2 (`monterVersion`, gardé par `flush`).
 *
 * Mêmes clefs que le trait pour tout ce qu'ils partagent (`ox/oy`, `order`,
 * `nd`, `layerId`, `groupId`, `alock`, `objLock`), et la même règle : optionnel =
 * absent tant qu'il vaut son défaut. Ni `brush`, ni `erase`, ni verrou
 * d'épaisseur, ni `alpha` : un aplat n'en a pas (il est OPAQUE par construction,
 * `addAplat` — l'opacité se règle au calque, spec § 1.8).
 */
export interface SavedAplat {
  forme: 'aplat'
  v: 4
  id: number
  nd?: number
  order?: number
  layerId?: number
  groupId?: number
  alock?: boolean
  ox: number
  oy: number
  drawZoom: number
  color: string
  objLock?: boolean
  deleted: boolean
  /** (x, y) en px de dessin relatifs à `ox/oy`, anneaux bout à bout (`AplatRec.anneaux`). */
  anneaux: Float32Array
  /** Débuts des anneaux en sommets, `nAnneaux + 1` entrées (`AplatRec.debutsAnneaux`). */
  debuts: Uint32Array
  peinture: Peinture
  /** Le plancher de verrou (A62), comme sur le trait — absent tant qu'il n'est pas posé. */
  plancherVerrou?: number
}

/**
 * UNE IMAGE sur le disque (calque-image, T2 ; spec § 5.2). `v: 4`, comme l'aplat.
 * Mêmes clefs que lui pour tout ce qu'ils partagent, et la même règle :
 * optionnel = absent tant qu'il vaut son défaut. Ni couleur, ni brosse, ni
 * gomme : l'objet ne porte que l'EMPREINTE de son original (le magasin `images`
 * de la même base le garde, `DESIGNATEURS`) et son homographie.
 */
export interface SavedImage {
  forme: 'image'
  v: 4
  id: number
  nd?: number
  order?: number
  layerId?: number
  groupId?: number
  alock?: boolean
  ox: number
  oy: number
  drawZoom: number
  objLock?: boolean
  deleted: boolean
  img: string
  w: number
  h: number
  /** 9 réels en f64 (`ImageRec.m`) — le clone structuré les rend au bit. */
  m: Float64Array
  filtre: FiltreImage
  /** Désaturer / Atténuer (image-T8a) — absent : neutre. */
  couleur?: CouleurSauvee
  /** Les ajustements de couleur (image-T8b) — absent : aucun. */
  ajustements?: readonly OpPhoto[]
  /** Le plancher de verrou (A62), comme sur le trait — absent tant qu'il n'est pas posé. */
  plancherVerrou?: number
}

/**
 * UN MORCEAU DE COUPE EXACTE sur le disque (coupe exacte, tranche 2). Un trait en
 * tout point (`SavedTrait`), plus sa CHAÎNE de régions, du maillon le plus récent au
 * plus ancien (`RegionTrait.suite`).
 *
 * ⚠️ POURQUOI UN `forme` ET PAS UNE CLEF DE PLUS. Un build d'avant la coupe exacte
 * relirait un morceau sans sa région : le PARENT ENTIER, deux fois (dedans et
 * dehors), puis il le RÉÉCRIRAIT tel au premier enregistrement — la coupe perdue,
 * l'encre doublée (n°48, R9 « refuser plutôt que perdre »). Le seul champ que les
 * builds v2 relisent pour décider s'ils savent lire un enregistrement est `forme`
 * (`enregistrementLisible`) : un genre inconnu y est PRÉSERVÉ et l'écriture se
 * coupe. Et `exigeV2` (un `forme` présent) tient les builds d'avant les genres hors
 * de la base. RÉSIDU NOMMÉ : aucun — tout build qui ouvre une base v2 connaît la
 * préservation des genres inconnus.
 * En mémoire, un morceau reste un TRAIT (`forme` absent) : la traduction se fait aux
 * deux frontières, l'instantané (`main.ts`) et la relecture (`appliquerBase`).
 */
export const FORME_TRAIT_REGION = 'trait-region'
export interface SavedMaillon {
  poly: Float32Array
  dedans: boolean
}
export interface SavedTraitRegion extends Omit<SavedTrait, 'forme'> {
  forme: typeof FORME_TRAIT_REGION
  region: SavedMaillon[]
}

/** La chaîne d'un morceau est-elle lisible (au moins un maillon, chacun un contour
 * d'au moins trois sommets finis et un côté booléen) ? */
export function regionLisible(r: unknown): r is SavedMaillon[] {
  if (!Array.isArray(r) || r.length === 0) return false
  for (const m of r) {
    const poly = (m as { poly?: unknown } | null)?.poly
    if (!(poly instanceof Float32Array) || poly.length < 6 || poly.length % 2 !== 0) return false
    for (let i = 0; i < poly.length; i++) if (!Number.isFinite(poly[i]!)) return false
    if (typeof (m as { dedans?: unknown }).dedans !== 'boolean') return false
  }
  return true
}

export type SavedStroke = SavedTrait | SavedTraitRegion | SavedAplat | SavedImage

/**
 * UN ORIGINAL D'IMAGE sur le disque (calque-image, T1 ; spec § 5.1) — le magasin
 * `images`, clef = `img`, qui n'existe que dans une base v2 (`monterVersion`).
 * Les OCTETS d'origine, intacts (un `Blob` reste sur le disque tant qu'on ne le
 * lit pas), et ce qu'en a dit le décodeur à l'import (`src/images/`). Partagé
 * avec les formes et grains-image du moteur de brosses : même clef, même purge.
 */
export interface ImageStockee {
  /** SHA-256 (hex) des octets d'origine — l'EMPREINTE, et la clef du magasin. */
  img: string
  /** Type MIME reconnu aux octets (`image/jpeg`…). */
  type: string
  octets: Blob
  /** Taille de l'image ORIENTÉE (EXIF appliqué), en texels. */
  w: number
  h: number
  /** L'orientation EXIF d'origine (1-8) — pour l'export, qui rend les octets tels quels. */
  orientation: number
  /** Aucun texel à α < 255 (tout JPEG ; un PNG mesuré au décodage). */
  opaque: boolean
  /** Le nom du fichier d'origine (calque, toast, bilan de relecture). */
  nom: string
  /** PNG de 256 px de côté au plus : relecture sans décoder l'original. */
  vignette: Blob
  /**
   * LES FAMILLES DE DÉSIGNATEURS de cet original (garde T1, bloquant) — qui, dans le
   * document, PEUT le désigner : `'calque'` = un objet image d'un calque (T2). Une
   * forme de brosse-image écrira la sienne. Écrites à l'import, par le magasin.
   *
   * C'est ce qui rend la purge SÛRE d'un build à l'autre : un build ne purge un
   * original que s'il CONNAÎT toutes ses familles (`USAGES_CONNUS`) et qu'aucun
   * enregistrement ne le désigne. Une famille qu'il ne connaît pas veut dire « je ne
   * sais pas lire ce qui le désigne » : GARDÉ et nommé, jamais jugé orphelin.
   */
  usages: Usage[]
}

/** La famille des originaux posés comme IMAGES dans un calque (calque-image). */
export const USAGE_CALQUE = 'calque'

/**
 * LES FAMILLES DE DÉSIGNATEURS ET LEURS DÉSIGNATEURS (calque-image T2, dette de la
 * garde de T1) — UNE table typée, d'où se DÉDUISENT les familles que ce build
 * connaît : une famille sans désignateur ne compile plus (le type exige une
 * entrée par membre de `Usage`), et une entrée sans famille non plus. Ce que la
 * garde craignait — « ajouter une famille ici sans ses désignateurs » — est
 * devenu inexprimable.
 *
 * Chaque désignateur dit, pour UN enregistrement LISIBLE, les originaux qu'il
 * désigne dans SA famille ; son `switch` sur `forme` est exhaustif (témoin
 * `never`) : un genre de plus rougit chaque famille, qui doit dire s'il désigne.
 */
export type Usage = typeof USAGE_CALQUE
const AUCUN_ORIGINAL: readonly string[] = []
const DESIGNATEURS: { readonly [U in Usage]: (rec: SavedStroke) => readonly string[] } = {
  /** Un objet IMAGE désigne son original ; un trait ou un aplat, rien. */
  calque: (rec) => {
    switch (rec.forme) {
      case undefined:
      case FORME_TRAIT_REGION:
      case 'aplat':
        return AUCUN_ORIGINAL
      case 'image':
        return [rec.img]
      default:
        return genreInattendu(rec)
    }
  },
}

/**
 * LES FAMILLES DE DÉSIGNATEURS QUE CE BUILD SAIT LIRE — DÉDUITES de `DESIGNATEURS`
 * (jamais énumérées à part : deux listes divergeraient au premier ajout).
 *
 * DEUX RÈGLES QUE CHAQUE TRANCHE SUIVANTE DOIT TENIR (garde de T1) — sinon un build
 * plus ANCIEN, rouvert sur la même origine, purgera un original encore désigné :
 *  - UNE FAMILLE EST FERMÉE : ses désignateurs sont fixés le jour où elle entre
 *    ici. Un NOUVEAU chemin de désignation (un masque de calque, une forme de
 *    brosse…) prend une NOUVELLE famille, jamais une famille existante ;
 *  - un original RÉUTILISÉ (dédoublonné par empreinte) par une nouvelle famille
 *    reçoit cette famille dans `usages` AVANT d'être désigné.
 * (Dette T2 : une table typée `DESIGNATEURS` par famille, d'où se déduirait cet
 * ensemble, ferait refuser à la compilation une famille sans désignateur.)
 */
const USAGES_CONNUS: ReadonlySet<string> = new Set(Object.keys(DESIGNATEURS))

/** Ce que l'INDEX en mémoire garde d'un original — ses champs, jamais ses octets.
 * `usages` en CHAÎNES : une base écrite par un build plus récent peut porter une
 * famille que ce build ne connaît pas, et c'est justement ce qui le garde. */
export type FicheImage = Omit<ImageStockee, 'octets' | 'vignette' | 'usages'> & { usages: string[]; taille: number }

/**
 * CET ORIGINAL NON DÉSIGNÉ EST-IL PURGEABLE PAR CE BUILD ? — seulement si on
 * connaît TOUTES ses familles. Aucune famille (un enregistrement écrit sans elles)
 * ou une famille inconnue (un build plus récent) : non.
 */
function usagesConnus(f: FicheImage): boolean {
  return f.usages.length > 0 && f.usages.every((u) => USAGES_CONNUS.has(u))
}

/**
 * Relecture DÉFENSIVE d'un original (leçon n°80) : ce qui vient du disque est une
 * donnée étrangère. Illisible ⇒ `null` (l'appelant le NOMME) ; il n'est pas purgé
 * pour autant — purger ce qu'on ne sait pas lire, c'est la perte silencieuse.
 */
function ficheLisible(v: unknown): FicheImage | null {
  if (typeof v !== 'object' || v === null) return null
  const r = v as Record<string, unknown>
  if (typeof r.img !== 'string' || !(r.octets instanceof Blob)) return null
  const entier = (x: unknown): boolean => typeof x === 'number' && Number.isInteger(x) && x > 0
  if (!entier(r.w) || !entier(r.h)) return null
  return {
    img: r.img,
    type: typeof r.type === 'string' ? r.type : '',
    w: r.w as number,
    h: r.h as number,
    orientation: typeof r.orientation === 'number' && r.orientation >= 1 && r.orientation <= 8 ? r.orientation : 1,
    opaque: r.opaque === true,
    nom: typeof r.nom === 'string' ? r.nom : '',
    // Absentes ou illisibles → AUCUNE famille → jamais purgeable (`usagesConnus`).
    usages: Array.isArray(r.usages) ? r.usages.filter((u): u is string => typeof u === 'string') : [],
    taille: r.octets.size,
  }
}

/**
 * LES ORIGINAUX QU'UN ENREGISTREMENT DÉSIGNE, toutes familles confondues — ce qui
 * les GARDE à la purge du chargement (`DESIGNATEURS`).
 *
 * ⚠️ N'appeler que sur un enregistrement LISIBLE (`enregistrementLisible`) : un
 * genre inconnu tombe sur le témoin `never`, et c'est voulu — un document qui
 * porte un genre inconnu ne purge AUCUN original (`init`).
 */
function originauxDesignes(rec: SavedStroke, dans: Set<string>): void {
  for (const u of Object.keys(DESIGNATEURS) as Usage[]) for (const img of DESIGNATEURS[u](rec)) dans.add(img)
}

/**
 * CET ENREGISTREMENT EST-IL D'UN GENRE QUE CE BUILD SAIT LIRE ? — un `forme`
 * connu, et pour un aplat une peinture connue. Faux = écrit par une version plus
 * récente : il n'est ni purgé (`init`) ni chargé, il est PRÉSERVÉ et l'écriture
 * se coupe (`appliquerBase`, `main.ts`) — jamais lu comme un trait, jamais perdu.
 */
export function enregistrementLisible(rec: { forme?: unknown; peinture?: unknown; region?: unknown }): boolean {
  // Un morceau de coupe exacte (tranche 2) : lisible si sa chaîne l'est — sinon
  // PRÉSERVÉ, jamais relu comme le parent entier.
  if (rec.forme === FORME_TRAIT_REGION) return regionLisible(rec.region)
  if (!formeConnue(rec.forme)) return false
  if (rec.forme === 'aplat') {
    const p = rec.peinture as { genre?: unknown } | null | undefined
    // Un DÉGRADÉ d'une version plus récente (valeur bien typée hors du vocabulaire
    // de ce build, plus d'arrêts que son plafond, clef de plus) est un genre
    // inconnu lui aussi : lu comme une corruption, il serait réécrit UNI au
    // premier enregistrement de l'aplat et perdu (garde G0).
    return typeof p === 'object' && p !== null && genrePeintureConnu(p.genre) && !(p.genre === 'degrade' && degradeDuFutur(p))
  }
  return true
}

export interface SavedCamera {
  x: number
  y: number
  zoom: number
  /**
   * LE NŒUD de la caméra (zoom ∞, T3) — absent ⇒ 0.
   *
   * ⚠️ Aujourd'hui TOUJOURS absent, et ce n'est pas un oubli : la pose
   * enregistrée vient des accesseurs COMPOSÉS de la caméra, donc c'est une pose
   * de RACINE quel que soit l'étage où elle se trouve. L'omettre garde les
   * enregistrements strictement identiques à ceux d'avant la phase 2.
   *
   * Le champ existe pour le jour où l'on rouvrira un document DANS son étage.
   * Ce jour-là, `x/y/zoom` seront dans les unités de `nd`, et restaurer la pose
   * sans le nœud mettrait la caméra 2³² fois trop loin — le document
   * paraîtrait vide.
   */
  nd?: number
}

/**
 * LE PLAFOND D'ATTENTE DU DÉBOUNCE, en millisecondes — le pire délai entre une
 * marque et son écriture disque. Sa justification vit sur `schedule`, qui est
 * le seul lecteur.
 */
const ATTENTE_MAX_MS = 5000

/**
 * LA TABLE DES MÉTAS DE LA FAÇADE, RÉ-EXPORTÉE — elle vit dans `src/metas.ts`
 * depuis le constat I4 de la revue de branche, parce que `encre.ts` doit en
 * dériver lui aussi et qu'il ne peut pas importer ce module-ci (il ne sait rien
 * du moteur, ni d'IndexedDB, et c'est tout ce qui fait sa valeur). La
 * ré-exportation garde les importateurs d'ici — `main.ts`, `src/api/hote.ts` —
 * sur le chemin qu'ils connaissent : un seul déplacement, aucun churn d'import.
 */
export { CLES_META_API } from './metas'
export type { CleMetaApi } from './metas'

/** Fond de canvas (3B.2) — meta 'background'. */
export interface SavedBackground {
  color: string
  visible: boolean
}

/**
 * L'UNION par id de la table des nœuds EN BASE et de celle EN MÉMOIRE (T5a,
 * B28). Les nœuds sont IMMUABLES une fois créés : un autosave ne peut donc
 * qu'AJOUTER des entrées — jamais en retirer ni en modifier. Le `put` direct
 * d'avant était le mécanisme de la perte : une table mémoire plus PAUVRE que
 * la base (onglet ouvert avant que d'autres nœuds naissent, état dégradé)
 * écrasait les entrées que des traits DÉJÀ PERSISTÉS référencent — au
 * rechargement, leur encre ne trouvait plus son étage. Ici, la base ne recule
 * jamais : ses entrées passent d'abord, la mémoire n'apporte que ses ids
 * NOUVEAUX. En cas de conflit d'id (impossible sous le verrou d'écriture
 * mono-onglet, l'autre moitié de la garantie), la BASE gagne, pour la même
 * raison. Trié par id : `charger` lit les parents avant les enfants.
 */
const cleId = (e: unknown): number => {
  const id = (e as { id?: unknown } | null)?.id
  return typeof id === 'number' && Number.isFinite(id) ? id : Number.MAX_SAFE_INTEGER
}
function fusionnerNoeuds(enBase: unknown, enMemoire: unknown): unknown {
  if (!Array.isArray(enBase) || enBase.length === 0) return enMemoire
  const mem = Array.isArray(enMemoire) ? enMemoire : []
  const ids = new Set<unknown>()
  const out: unknown[] = []
  for (const e of enBase) {
    const id = (e as { id?: unknown } | null)?.id
    if (id !== undefined) {
      if (ids.has(id)) continue
      ids.add(id)
    }
    out.push(e)
  }
  for (const e of mem) {
    const id = (e as { id?: unknown } | null)?.id
    if (id === undefined || ids.has(id)) continue
    ids.add(id)
    out.push(e)
  }
  out.sort((a, b) => cleId(a) - cleId(b))
  return out
}

/**
 * L'OUVERTURE BLOQUÉE (11A-1, panne c) — une AUTRE fenêtre tient encore la
 * base et empêche la nôtre de s'ouvrir. Une classe à part, et pas un message
 * parmi d'autres : c'est la seule cause d'échec d'ouverture qui ait une SORTIE
 * (fermer les autres onglets), et l'appelant doit pouvoir la nommer à
 * l'utilisateur au lieu de dire « IndexedDB indisponible ».
 */
export class OuvertureBloquee extends Error {}

const MESSAGE_OUVERTURE_BLOQUEE = 'une autre fenêtre de ce canvas tient encore la base — fermez les autres onglets, puis « Recharger »'

/** Le pire délai d'une ouverture SAINE, très au-delà : une ouverture ne lit rien
 * (la lecture des traits vient après, dans sa propre transaction). Au-delà, elle
 * attend une fenêtre qui ne lâchera pas — voir `borne` d'`openDb`. */
const ATTENTE_OUVERTURE_MS = 10_000

/**
 * LA BORNE EXPIRÉE SANS `blocked` (garde T1, retouche de T2) — on ne sait pas QUI
 * retient la base (une montée en file derrière une fenêtre ancienne, un disque
 * lent, le fil principal pris au démarrage) : on le dit sans affirmer la cause.
 * `blocked`, lui, prouve une autre fenêtre : il garde `MESSAGE_OUVERTURE_BLOQUEE`.
 */
const MESSAGE_SANS_REPONSE =
  `la base ne répond pas depuis ${ATTENTE_OUVERTURE_MS / 1000} s (une autre fenêtre la tient peut-être) — fermez les autres onglets, puis « Recharger »`

/**
 * ⚠️ `onblocked` EST OBLIGATOIRE (11A-1, panne c). Sans lui, une ouverture
 * bloquée ne rend NI `success` NI `error` : la promesse ne se règle **jamais**.
 * Au démarrage c'est un `await` de top-level — l'évaluation du module se
 * suspend pour toujours, donc pas de `catch`, pas de bandeau, et rien de ce qui
 * suit ne s'exécute ; à la bascule de Galerie, c'est `occupe = true` à vie
 * (panneau ouvert et non refermable). Une promesse qui ne se règle pas n'est
 * pas une attente, c'est une panne muette : on REFUSE, et on dit pourquoi.
 *
 * `regle` garde les sorties (trois événements, et la borne plus bas) parce qu'elles ne s'excluent pas : `blocked`
 * peut être suivi, quand l'autre onglet se ferme, d'un `success` en retard.
 * Une connexion arrivée après le refus est FERMÉE — la garder ouverte
 * bloquerait à son tour la fenêtre qu'on vient d'inviter à recharger.
 */
/**
 * `version` : ABSENTE (le cas de toutes les ouvertures) = la base à la version
 * qu'elle a, créée en v1 si elle n'existe pas — exactement ce que l'ancien
 * numéro fixe `1` faisait sur une base v1, et la seule façon de relire une base
 * v2. `DB_VERSION_GENRES` : la montée (`monterVersion`), qui crée au passage le
 * magasin `images` — les originaux de calque-image T1 (`ImageStockee`, clef en
 * ligne = l'empreinte `img`) : c'est ce qui fait de cette montée la SEULE des
 * genres non-traits.
 *
 * ⚠️ `borne` : UNE OUVERTURE PEUT AUSSI PENDRE SANS `blocked` (garde T2). Toute
 * ouverture d'une base passe EN FILE derrière une montée de version qu'une
 * fenêtre ancienne (sans `onversionchange`) bloque — et cette montée SURVIT au
 * rechargement comme à la fermeture de la page qui l'a émise (sonde du 30/09 :
 * ouverture sans numéro PENDUE tant que la fenêtre ancienne reste ouverte ; à sa
 * fermeture, la montée d'une page morte est ABANDONNÉE, la base reste v1). Seule
 * la requête de montée reçoit `blocked` ; celles qui attendent derrière elle, rien.
 * Même doctrine que `onblocked` : au-delà d'`ATTENTE_OUVERTURE_MS`, on REFUSE
 * (`MESSAGE_SANS_REPONSE` : la cause n'est pas prouvée, elle n'est pas affirmée).
 * `false` : la seule ouverture qui DOIT attendre — celle qui suit une montée
 * bloquée (`rouvrirApresMontee`), que personne n'attend.
 *
 * `revenue` (garde T1) : la requête REFUSÉE pour attente (`blocked` ou borne)
 * aboutit quand même plus tard. La connexion est refermée comme avant, mais ce
 * n'est plus SILENCIEUX : l'appelant le dit (« la base répond de nouveau »), parce
 * que la sortie qu'il a affichée (« Recharger ») réussira désormais.
 */
function openDb(name: string, version?: number, borne = true, revenue?: () => void): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = version === undefined ? indexedDB.open(name) : indexedDB.open(name, version)
    let regle = false
    /** Refusée pour ATTENTE (borne ou `blocked`) — la seule issue qu'un succès en retard dément. */
    let refuseeEnAttente = false
    const minuteur = !borne
      ? null
      : setTimeout(() => {
          if (regle) return
          regle = true
          refuseeEnAttente = true
          reject(new OuvertureBloquee(MESSAGE_SANS_REPONSE))
        }, ATTENTE_OUVERTURE_MS)
    const fin = (): void => {
      regle = true
      if (minuteur !== null) clearTimeout(minuteur)
    }
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('strokes')) db.createObjectStore('strokes', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta')
      if (db.version >= DB_VERSION_GENRES && !db.objectStoreNames.contains('images')) {
        db.createObjectStore('images', { keyPath: 'img' })
      }
    }
    req.onsuccess = () => {
      if (regle) {
        req.result.close()
        if (refuseeEnAttente) revenue?.()
        return
      }
      fin()
      // PLUS RÉCENTE QUE CE BUILD : refusée ici, comme un build antérieur refuse
      // une v2 par `VersionError` — sans rien lire, donc sans rien écrire.
      if (req.result.version > DB_VERSION_GENRES) {
        req.result.close()
        reject(new BasePlusRecente(MESSAGE_PLUS_RECENTE))
        return
      }
      resolve(req.result)
    }
    req.onerror = () => {
      if (regle) return
      fin()
      // La montée (`version` fournie) rencontre une base DÉJÀ plus haute : même refus.
      reject(req.error?.name === 'VersionError' ? new BasePlusRecente(MESSAGE_PLUS_RECENTE) : (req.error as Error))
    }
    req.onblocked = () => {
      if (regle) return
      fin()
      refuseeEnAttente = true
      reject(new OuvertureBloquee(MESSAGE_OUVERTURE_BLOQUEE))
    }
  })
}

/** Le refus d'écriture d'un original d'image, DIT en français et avec sa sortie
 * (le nom technique entre parenthèses sert au diagnostic, pas au message). */
function raisonEcriture(err: DOMException | null): string {
  const nom = err?.name ?? ''
  if (nom === 'QuotaExceededError') return 'il n’y a plus de place sur le disque pour cette image — libérez de l’espace, puis réessayez'
  if (nom === 'UnknownError') return 'le navigateur a refusé d’écrire l’image sur le disque (espace insuffisant ?) — libérez de la place, puis réessayez'
  return `la base a refusé l’écriture de l’image${nom === '' ? '' : ` (${nom})`}`
}

/**
 * LES ORIGINAUX QU'UN EXPORT TIENT (calque-image T7b-2, garde mineur 3) : un PDF
 * porte les octets d'origine d'un JPEG par un Blob d'IndexedDB, lu jusqu'à la fin
 * du téléchargement. La purge des orphelins ne touche pas un original tenu.
 */
const originauxTenus = new Map<string, number>()
export function tenirOriginaux(imgs: Iterable<string>, ms: number): void {
  const liste = [...new Set(imgs)]
  for (const i of liste) originauxTenus.set(i, (originauxTenus.get(i) ?? 0) + 1)
  setTimeout(() => {
    for (const i of liste) {
      const n = (originauxTenus.get(i) ?? 1) - 1
      if (n <= 0) originauxTenus.delete(i)
      else originauxTenus.set(i, n)
    }
  }, ms)
}

export class Persistence {
  private db: IDBDatabase | null = null
  private dirty = new Set<number>()
  /** Les objets marqués EN BLOC (`markDirtyLot`) — une ouverture de place en
   * marque jusqu'au document entier : un `Set.add` par objet coûtait ~4 ms pour
   * 100 000, dans la réponse du Worker. Le tableau est gardé tel quel (il
   * appartient à l'historique, qui ne le modifie jamais) ; un objet présent dans
   * deux files n'est écrit qu'une fois (dédoublonné à la constitution du vol). */
  private lots: Uint32Array[] = []
  /** L'écriture en tranches en cours (cf. `Vol`), `null` hors d'elle. */
  private vol: Vol | null = null
  /**
   * Enregistrements de TRAIT réellement écrits depuis le chargement (vague 9,
   * T1). Un compteur, pas un journal : il répond à « le disque a-t-il pu
   * recevoir quelque chose depuis cet instant ? », qui est la question de
   * l'aperçu d'un ajustement — il promet de ne rien écrire, et il doit pouvoir
   * le PROUVER plutôt qu'énumérer les causes qui écrivent à sa place (rebasage
   * de l'origine flottante, file débouncée déjà pleine à l'ouverture…). Une
   * énumération oublie ; un compteur, non.
   */
  traitsEcrits = 0
  /**
   * ═══ UN ENREGISTREMENT QUI JETTE N'EMPÊCHE JAMAIS LES AUTRES (garde T4, passes
   * 3 et 4) ═══ — la règle qui ferme la classe, au lieu d'un filet de plus.
   * Chaque `put` d'objet et chaque écriture de méta est isolé : s'il jette
   * (clonage refusé, instantané illisible), CET enregistrement est REFUSÉ — pas
   * écrit, mais GARDÉ en file (jamais écarté : pas de coupable à désigner, donc
   * pas d'innocent perdu en cascade) — et la transaction des autres continue et se
   * commite. Le refus est DIT : console une fois par enregistrement, bandeau
   * (`onEchec`) tant qu'un refus reste en file ; il est réessayé à l'écriture
   * suivante, jamais relancé de lui-même (n°33). `refusObjets` / `refusMetas` :
   * ce qui est refusé et pas encore réécrit ; `objetsRefuses` : le compte de la
   * session (`__encre.ecriture()`).
   */
  objetsRefuses = 0
  private refusObjets = new Set<number>()
  private refusMetas = new Set<string>()
  /** Les refusés MODIFIÉS depuis leur refus (une marque est passée) : retentés
   * une fois — même par une bascule (`flushNow`, `mettreRefusDeCote` ne les met
   * pas de côté) ; la tentative les retire d'ici (garde T4 passe 7). */
  private refusModifies = new Set<number>()
  /** Les métas réellement écrites (le PROGRÈS d'un passage de `flushNow`). */
  private metasEcrites = 0
  /**
   * LES REPRISES IMMÉDIATES EN SÉRIE sans un seul objet écrit entre elles
   * (moteur strict, cf. `flush`) — remis à 0 à chaque `put` réussi. Au-delà de
   * `REPRISES_MAX`, la série s'ARRÊTE : le reste attend une marque, et c'est dit.
   * La règle de la série (garde T4 passe 7) : toute boucle ou récursion de la
   * persistance porte une condition de PROGRÈS et un PLAFOND DUR, et dit ce qui
   * reste au-delà.
   */
  private reprisesSerie = 0
  /** La boucle des reprises est en cours (une reprise demandée PENDANT elle est
   * itérée par elle, jamais imbriquée — `reprendreTout`). */
  private enReprise = false
  private repriseDemandee = false
  private cameraDirty: SavedCamera | null = null
  private layersDirty: LayerRec[] | null = null
  private groupsDirty: LayerGroup[] | null = null
  private backgroundDirty: SavedBackground | null = null
  /** Repères spatiaux (7.5) — meta 'bookmarks'. Opaque ici : c'est
   * `reperes.ts` qui en connaît la forme, et qui la valide à la relecture. */
  private bookmarksDirty: unknown = null
  /**
   * Guides de dessin (8.1) — meta 'guides'. Opaque ici pour la même raison que
   * les repères : la forme et sa validation vivent dans `guides.ts`, avec le
   * modèle qu'elles protègent.
   *
   * DEUX champs, comme le texte : `guidesEnregistrement()` rend `undefined`
   * quand aucun guide n'est allumé, et ce `undefined` VEUT DIRE « efface la
   * clef ». Un garde qui teste la VALEUR le prenait pour « rien à faire » —
   * mesuré : allumer la symétrie, l'éteindre, recharger, elle REVENAIT.
   */
  private guidesDirty: unknown = null
  private guidesSale = false
  /** Réglages de TEXTE (8.7) — meta 'texte'. Opaque ici pour la même raison que
   * les repères et les guides : la forme et sa validation vivent dans
   * `texte.ts`, avec le modèle qu'elles protègent. Même paire que les guides,
   * et pour la même raison : `undefined` = « efface la clef ». */
  private texteDirty: unknown = null
  private texteSale = false
  /**
   * LES MÉTAS DE LA FAÇADE EN ATTENTE (`CLES_META_API`). Une `Map` et non un
   * champ par clef : c'est elle qui fait que T9 n'ajoutera pas de septième
   * endroit à tenir d'accord. La PRÉSENCE d'une clef dit « à écrire » ; sa
   * valeur `undefined` dit « efface-la » (même règle que les guides).
   */
  private metaApiDirty = new Map<CleMetaApi, unknown>()
  private timer: ReturnType<typeof setTimeout> | null = null
  /**
   * L'INSTANT DE LA PREMIÈRE MARQUE DEPUIS LE DERNIER FLUSH (`0` = aucune) —
   * c'est lui qui borne l'attente, voir `ATTENTE_MAX_MS` et `schedule`.
   */
  private premiereMarque = 0
  /**
   * LA DERNIÈRE TRANSACTION DE `flush` PAS ENCORE RÉPONDUE (garde A30) — `null`
   * dès son `complete` ou son `abort`. `flush` vide les files SYNCHRONEMENT, avant
   * que le disque n'ait rien confirmé : « rien à écrire » ne vaut donc pas
   * « écrit » tant qu'elle vole, et `ecrireMaintenant` la rend à sa place.
   */
  private txEnVol: IDBTransaction | null = null
  /** Désactivée en mode semis (?seed=) : canvas de test, pas de sauvegarde. */
  enabled = true
  /** Base OUVERTE (T4). Lue par la Galerie pour refuser de supprimer le
   * document qu'on est en train de dessiner. */
  base = BASE_DEFAUT
  /**
   * Horodatage de la dernière écriture RÉELLE sur le disque (0 = jamais).
   *
   * C'est la seule grandeur du programme qui dise quand la base a changé, et la
   * Galerie s'en sert pour dater ses entrées : une date prise au moment où la
   * Galerie écrit son index dirait « modifié quand j'ai regardé », ce qui est
   * faux et invérifiable (leçon n°78).
   */
  lastWriteAt = 0

  /**
   * @param snapshot  l'enregistrement d'un trait, ou `null` s'il n'existe plus.
   * @param onEchec   APPELÉ QUAND UNE ÉCRITURE EST REFUSÉE PAR LA BASE. Optionnel
   *   pour que les bancs et les tests puissent construire une `Persistence` nue,
   *   mais l'application le passe : sans lui, une écriture avortée serait de
   *   nouveau silencieuse, et c'est précisément le défaut qu'on ferme.
   */
  /** Un refus a-t-il été signalé et pas encore démenti ? C'est ce qui rend
   * `onReprise` UTILE : sans lui, chaque écriture réussie de la session
   * appellerait le rappel « le calme est revenu », y compris quand rien n'a
   * jamais échoué. */
  private echecSignale = false
  /**
   * UNE SEULE RÉOUVERTURE AUTOMATIQUE PAR DOCUMENT (11A-1, panne b). Bornée, et
   * c'est le point : une réouverture qui se relance à chaque perte ferait une
   * BOUCLE DE FOND de période 800 ms sur une base définitivement morte —
   * invisible aux bancs, qui ne comptent pas les timers. Une tentative rattrape
   * la fermeture accidentelle (éviction de stockage) ; la seconde perte est une
   * panne, et une panne se DIT au lieu de se rejouer.
   */
  private reouvertureTentee = false
  /**
   * LE JETON DE LA CONNEXION COURANTE — incrémenté à chaque `init` et à chaque
   * `close`. Une réouverture est asynchrone : entre sa demande et son arrivée,
   * `close()` (bascule de Galerie) ou `init(autre)` ont pu passer. Sans ce
   * jeton, la connexion en retard s'installerait par-dessus, et les 800 ms
   * suivantes écriraient l'encre du document PRÉCÉDENT dans la base du nouveau.
   */
  private generation = 0
  /**
   * LA MONTÉE EN V2 EN VOL (`monterVersion`) — `null` hors d'elle. Pendant
   * qu'elle vole, `db` est `null` : `flush` sort sur son garde et la file reste
   * intacte, `compact` se met en attente, `flushNow` l'ATTEND (sans quoi une
   * bascule de Galerie y lirait une panne qui n'en est pas une).
   */
  private montee: Promise<void> | null = null
  /** UNE montée par document, comme la réouverture (`reouvertureTentee`) : une
   * base qui refuse de monter ne se relance pas à chaque flush — ce serait une
   * boucle de fermetures-réouvertures. Remise à faux par `init`. */
  private monteeRefusee = false
  /** La compaction demandée PENDANT une montée : elle part juste après, avant
   * toute autre écriture (`compact` ne peut pas se perdre, leçon n°36). */
  private compactionEnAttente: { count: number; noeuds?: unknown } | null = null
  /**
   * LA RÉOUVERTURE D'APRÈS-MONTÉE EN VOL (`rouvrirApresMontee`) — `null` hors
   * d'elle. La montée, elle, est déjà RÉGLÉE (personne ne l'attend plus) ; mais
   * `db` reste nul jusqu'à cette réouverture, qui peut durer autant que la
   * fenêtre qui bloque. Une compaction demandée entre-temps l'attend, comme
   * pendant la montée. Remise à `null` par `init` : elle appartient à la base.
   */
  private rouverture: Promise<void> | null = null

  constructor(
    private snapshot: (id: number) => SavedStroke | null,
    private onEchec?: (raison: string) => void,
    /** APPELÉ quand une écriture RÉUSSIT après un refus signalé — le retour du
     * calme. Il existe parce qu'un message d'alarme qui ne sait pas se retirer
     * devient du bruit, et qu'on n'y croit plus la fois d'après. */
    private onReprise?: () => void,
    /**
     * APPELÉ quand l'écriture cesse POUR DE BON (11A-1, panne b : connexion
     * perdue et non rouverte, ou base reprise par une autre fenêtre).
     *
     * ⚠️ Ce n'est PAS `onEchec` : celui-là dit « ton travail est là, il repart »,
     * ce qui serait FAUX ici — plus rien ne repartira de la session. Une phrase
     * fausse à l'instant où elle s'affiche est pire qu'un silence (banc de
     * l'écriture refusée, bloquant n°1 de la garde). Absent, on retombe sur la
     * console : muet dans l'interface, mais jamais menteur.
     */
    private onPanne?: (raison: string) => void,
    /**
     * APPELÉ quand l'écriture REPART EN SESSION après une panne annoncée — un
     * seul cas : la montée BLOQUÉE (T2) qui aboutit quand l'autre fenêtre lâche
     * la base. C'est le pendant vivant de `repriseApresPanne` d'`init` : le
     * bandeau fatal cesse d'être vrai sans qu'aucune bascule ne le dise.
     */
    private onRetablie?: () => void,
    /**
     * APPELÉ quand la base d'un `init` REFUSÉ pour attente (`blocked`, borne de
     * 10 s) répond quand même plus tard, et que rien n'a été rouvert depuis
     * (garde T1). L'écriture ne repart PAS d'elle-même — le document n'a pas été
     * chargé — mais « Recharger » réussira désormais : le bandeau doit le dire.
     */
    private onBaseRevenue?: (raison: string) => void,
  ) {}

  /**
   * ═══ LE FILET DES ÉCRITURES REFUSÉES ═══
   *
   * `flush()` vide `dirty` SYNCHRONEMENT, juste après avoir émis ses `put` —
   * donc AVANT que la transaction ait commité. Si elle avorte (quota atteint,
   * éviction de stockage, base abîmée), les traits ne sont plus marqués nulle
   * part : la prochaine écriture ne porte que les SUIVANTS, et ceux-là sont
   * perdus pour de bon. Mesuré avant correctif : un seul avortement forcé,
   * 65 traits en mémoire, **45 sur le disque après rechargement**, et pas un
   * message — ni bandeau, ni console, ni `pageerror`. C'est la leçon n°36, à
   * l'endroit exact où elle avait déjà mordu.
   *
   * Ce que ce filet fait, et pas plus : il REMET le lot dans `dirty` (le
   * prochain flush le reprendra) et il PARLE. Il ne réessaie pas tout de suite —
   * une base qui vient de refuser refusera encore, et une boucle de reprise
   * immédiate transformerait une panne de disque en boucle de fond.
   *
   * ═══ LES QUATRE PIÈGES, ET LEUR TRAITEMENT ═══
   *
   * 1. **Un trait disparu entre-temps** — `snapshot` rend `null` pour un `id`
   *    que `strokes[]` ne porte plus ; on ne le re-marque pas. ⚠️ Un trait
   *    SUPPRIMÉ, lui, existe toujours et porte `deleted: true` : il DOIT être
   *    réécrit, sinon la suppression ne survivrait pas au rechargement.
   * 2. **Un changement de DOCUMENT** — le lot appartient à la base qui l'a émis.
   *    Après une bascule de Galerie, les mêmes ids désignent d'autres traits :
   *    re-marquer y écrirait l'encre d'un autre dessin. D'où `base` capturée
   *    à l'émission et comparée à la reprise.
   * 3. **Une valeur PLUS RÉCENTE déjà en attente** — entre l'échec et sa
   *    notification, un `markCamera` a pu déposer une pose neuve. On ne restaure
   *    donc un champ de meta QUE s'il est encore vide : restaurer par-dessus
   *    ferait REVENIR une valeur périmée, c'est-à-dire réparer une perte en
   *    créant une régression.
   * 4. **Deux avortements qui s'enchaînent** — chaque flush porte SON lot,
   *    `dirty` est un `Set` (donc idempotent), et la reprise d'un champ de meta
   *    est gardée par le piège 3. Rien ne se compose de travers.
   */
  private reprendre(lot: Lot, quoi: string): void {
    // Un seul coup par lot : `error` et `abort` peuvent tomber tous les deux.
    if (lot.repris) return
    lot.repris = true
    // LE COMPTEUR SE CORRIGE DANS TOUS LES CAS, y compris quand le lot n'est
    // plus reprenable : ces `put` n'ont pas atteint le disque, quel que soit le
    // document courant (garde adverse, constat parqué n°2).
    this.traitsEcrits -= lot.ids.length
    // ⚠️ ON PARLE AVANT DE SORTIR. Le garde de base ci-dessous interdit le
    // RE-MARQUAGE — et il a raison, les ids d'un autre document désignent une
    // autre encre —, mais il ne doit pas interdire l'AVERTISSEMENT : un refus
    // survenu après une bascule de Galerie était de nouveau TOTALEMENT MUET,
    // c'est-à-dire exactement la classe de défaut que ce filet ferme, laissée
    // ouverte sur une fenêtre étroite (garde adverse, constat parqué n°1).
    if (lot.base !== this.base) {
      console.warn(
        `[encre] écriture refusée par la base (${quoi}) — ${lot.ids.length} trait(s) PERDUS : ` +
          `le lot appartenait au document « ${lot.base} », on est passé à « ${this.base} »`,
      )
      this.echecSignale = true
      this.onEchec?.(`une écriture du document précédent a été refusée (${quoi})`)
      return
    }
    let repris = 0
    for (const id of lot.ids) {
      // Piège 1 : un `id` que le document ne porte plus n'est pas ressuscité.
      if (this.snapshot(id) !== null) {
        this.dirty.add(id)
        repris++
      }
    }
    this.restaurerMetas(lot)
    // Ré-armer le minuteur : sans lui, le lot repris dormirait jusqu'à la
    // prochaine action de l'utilisateur — et si celle-ci n'arrive jamais (il
    // pose son stylet et ferme l'onglet), la reprise n'aurait servi à rien.
    // PLAFOND (garde T4 passe 8, la règle de la série) : au-delà de
    // `REPRISES_BASE_MAX` refus CONSÉCUTIFS (remis à 0 au premier `complete`),
    // on ne réarme plus — sous un refus durable (quota plein), chaque essai
    // était un vol entier, toutes les 800 ms, sans fin. La marque suivante
    // réessaie, et c'est DIT.
    this.echecsConsecutifs++
    this.echecSignale = true
    if (this.echecsConsecutifs <= REPRISES_BASE_MAX) {
      this.schedule()
      console.warn(`[encre] écriture refusée par la base (${quoi}) — ${repris} trait(s) remis en file`)
      // Le message est TRANSITOIRE côté interface : le lot est en file, le travail
      // est là. C'est `onReprise` qui l'effacera quand une écriture repassera.
      this.onEchec?.(`une écriture a été refusée par la base (${quoi})`)
    } else {
      console.warn(`[encre] la base refuse durablement (${this.echecsConsecutifs} refus de suite, ${quoi}) — ${repris} trait(s) en file, nouvel essai à la prochaine modification`)
      this.onEchec?.(`la base refuse durablement (${quoi}) — nouvel essai à la prochaine modification`)
    }
  }
  /** Refus CONSÉCUTIFS de la base (`reprendre`), remis à 0 au premier `complete`. */
  private echecsConsecutifs = 0

  /** Les surfaces de meta d'un lot rendu, remises en file (`reprendre`) — piège
   * 3 : on ne restaure que ce qui n'a pas été ré-écrit depuis. (Un vol rendu par
   * `interrompreVol` n'a pas pris les siennes : elles partent à la dernière
   * tranche.) */
  private restaurerMetas(lot: Lot): void {
    if (this.cameraDirty === null) this.cameraDirty = lot.camera
    if (this.layersDirty === null) this.layersDirty = lot.layers
    if (this.groupsDirty === null) this.groupsDirty = lot.groups
    if (this.backgroundDirty === null) this.backgroundDirty = lot.background
    if (this.bookmarksDirty === null) this.bookmarksDirty = lot.bookmarks
    // La table des nœuds, même règle que les autres : on ne restaure que ce qui
    // n'a pas été ré-écrit depuis. `null` est sa valeur « rien à écrire », donc
    // le test est le même que pour la caméra.
    if (this.noeudsDirty === null) this.noeudsDirty = lot.noeuds
    // Piège 3 pour les métas de la façade : on ne restaure QUE ce que personne
    // n'a réécrit depuis. `has` et non la valeur — `undefined` y est une valeur
    // légitime (« efface la clef »), et un test sur la valeur ferait repartir
    // une méta déjà remplacée par une plus fraîche.
    for (const [cle, v] of lot.metaApi) {
      if (!this.metaApiDirty.has(cle)) this.metaApiDirty.set(cle, v)
    }
    if (!this.guidesSale && lot.guidesSale) {
      this.guidesDirty = lot.guides
      this.guidesSale = true
    }
    if (!this.texteSale && lot.texteSale) {
      this.texteDirty = lot.texte
      this.texteSale = true
    }
    if (!this.grainSale && lot.grainSale) {
      this.grainDirty = lot.grain
      this.grainSale = true
    }
  }

  /**
   * L'ÉCRITURE EN TRANCHES EST RENDUE (cf. `Vol`) — aux SEULES sorties : la page
   * s'en va (`ecrireMaintenant`), la base se ferme (`close`), une autre s'ouvre
   * (`init`), le document est renuméroté (`compact`). Jamais par une marque (la
   * famine du premier jet). La transaction est ANNULÉE — rien n'en est écrit — et
   * TOUTE sa file repart, ensemble, dans l'écriture suivante (un lot). Ses métas
   * n'ont pas à être rendues : elles ne partent qu'avec la dernière tranche, et
   * un vol qui a encore des tranches à partir ne les a pas prises. Reprise
   * SILENCIEUSE et faite ici, tout de suite : ce n'est pas un refus de la base, et
   * l'événement `abort` qui suivra trouve le lot déjà repris. Sans effet si toutes
   * ses tranches sont déjà parties : l'instantané est complet.
   */
  private interrompreVol(): void {
    const v = this.vol
    if (v === null || (v.curseur >= v.longueur && !v.suiteEnAttente)) return
    this.vol = null
    v.lot.repris = true
    this.traitsEcrits -= v.lot.ids.length
    if (v.lot.base === this.base) this.lots.push(v.file.slice(0, v.longueur))
    try {
      v.tx.abort()
    } catch {
      // déjà finie : rien à rendre (le lot repart quand même, sans dommage)
    }
    this.schedule()
  }

  /** Le vol a-t-il encore des tranches à partir ? (Les marques y vont alors.) */
  private volActif(): Vol | null {
    const v = this.vol
    return v !== null && (v.curseur < v.longueur || v.suiteEnAttente) ? v : null
  }

  /**
   * UNE MARQUE PENDANT UN VOL ACTIF (cf. `Vol`) : l'objet entre dans la file du
   * vol, sauf s'il y attend déjà (il sera lu frais). Déjà écrit, il y est REMIS
   * EN QUEUE — sa nouvelle valeur écrasera l'ancienne dans la même transaction.
   * Une lecture d'octet dans le cas courant ; les deux tableaux grandissent par
   * doublement (un objet NEUF peut dépasser le marqueur).
   */
  private enfiler(v: Vol, id: number): void {
    let e = v.enAttente!
    if (id >= e.length) {
      const plus = new Uint8Array(Math.max(id + 1, 2 * e.length))
      plus.set(e)
      e = v.enAttente = plus
    }
    if (e[id] === 1) return
    e[id] = 1
    if (v.longueur === v.file.length) {
      const plus = new Uint32Array(Math.max(16, 2 * v.file.length))
      plus.set(v.file)
      v.file = plus
    }
    v.file[v.longueur++] = id
  }

  /**
   * ═══ LA CONNEXION SE SURVEILLE (11A-1, panne b) ═══
   *
   * Une base ouverte peut se fermer SANS que personne ici ne l'ait demandé :
   * une autre fenêtre lance une migration (`versionchange`), ou le navigateur
   * force la fermeture (éviction de stockage, base abîmée — `close`). Ces deux
   * événements n'étaient écoutés par personne : le premier signe de la panne
   * était `db.transaction()` qui jette 800 ms plus tard, depuis un `setTimeout`
   * où plus aucun appelant ne peut la rattraper.
   *
   * Les deux causes ne se traitent PAS pareil :
   *  • `versionchange` — une autre fenêtre attend qu'on lâche la base. On la
   *    lâche (sans quoi on la bloque, panne c vue de l'autre côté) et on NE
   *    ROUVRE PAS : rouvrir aussitôt rendrait sa migration impossible. Panne
   *    définitive de notre côté, sortie = recharger.
   *  • `close` — fermeture subie. Une réouverture (une seule) a de bonnes
   *    chances d'aboutir, et le travail est toujours en file.
   */
  private surveillerConnexion(db: IDBDatabase): void {
    db.onversionchange = () => {
      if (this.db !== db) return
      this.perteConnexion('une autre fenêtre met la base à jour', true)
    }
    db.onclose = () => {
      if (this.db !== db) return
      this.perteConnexion('la base s’est fermée toute seule', false)
    }
  }

  /**
   * ═══ LA MONTÉE EN V2 (pot de peinture, T2) ═══ — la base passe au format des
   * genres non-traits juste avant que son premier aplat parte. Appelée par
   * `flush` et `compact` quand ils en TIENNENT un face à une base v1 ; jamais
   * depuis le chemin chaud (un `setTimeout` de débounce, ou le chargement).
   *
   * Fermer puis rouvrir en v2 : une montée ne se fait pas sur une connexion
   * ouverte. Pendant l'aller-retour, `db` est nul (la file ne bouge pas) ; les
   * AUTRES fenêtres sur cette base reçoivent `versionchange` et lâchent la leur
   * (`surveillerConnexion` : panne annoncée de leur côté, sortie = recharger —
   * leur connexion v1 ne sait de toute façon plus rien écrire ici).
   *
   * REFUS (disque plein, base déjà plus haute) : on rouvre la base À SA version
   * pour que les traits continuent de partir, on le DIT, et on ne retente pas
   * avant le prochain document (`monteeRefusee`) — les aplats de la session
   * restent en mémoire, jamais écrits dans une base qu'un build antérieur lirait
   * de travers.
   *
   * ⚠️ BLOCAGE ≠ REFUS (garde T2). Une fenêtre qui ne lâche pas (build antérieur
   * sans `onversionchange`) rend `blocked`, et la requête de montée RESTE EN
   * VIE : toute ouverture de cette base passe en file derrière elle. La promesse
   * de la montée se RÈGLE pourtant tout de suite — l'attendre (réouverture DANS
   * elle) pendait `flushNow`, donc la bascule de Galerie, pour aussi longtemps
   * que la fenêtre restait ouverte. La réouverture part à côté, tirée et oubliée
   * (`rouvrirApresMontee`), et le bandeau dit la VÉRITÉ : RIEN ne s'écrit tant
   * que l'autre fenêtre tient la base — ni aplat, ni trait. Quand elle lâche, la
   * montée passe, la réouverture trouve la v2, et la panne se LÈVE (`onRetablie`).
   */
  private monterVersion(): void {
    const ancienne = this.db
    if (this.montee !== null || this.monteeRefusee || ancienne === null) return
    if (ancienne.version >= DB_VERSION_GENRES) return
    const gen = this.generation
    const base = this.base
    this.db = null
    ancienne.close()
    // Le champ `montee` se vide EN TÊTE de chaque issue, pas dans un `finally` :
    // la compaction en attente y repart, et `compact` la remettrait en attente
    // d'une montée qu'il croirait encore en vol (leçon n°36).
    const p: Promise<void> = openDb(base, DB_VERSION_GENRES).then(
      (neuve) => {
        if (this.montee === p) this.montee = null
        if (this.generation !== gen) {
          neuve.close()
          return
        }
        this.db = neuve
        this.surveillerConnexion(neuve)
        console.log(`[encre] base « ${base} » passée au format v${DB_VERSION_GENRES} (premier objet qui l’exige : un aplat, un trait à canal d’opacité, ou un original d’image)`)
        this.reprendreApresMontee()
      },
      (err: unknown) => {
        if (this.montee === p) this.montee = null
        if (this.generation !== gen) return
        const bloquee = err instanceof OuvertureBloquee
        if (bloquee) {
          console.warn('[encre] montée de la base BLOQUÉE par une autre fenêtre — rien ne s’écrit tant qu’elle la tient')
          this.annoncerPanne(
            'une autre fenêtre de ce canvas tient la base : RIEN n’est enregistré tant qu’elle est ouverte — fermez-la, l’enregistrement reprendra de lui-même',
          )
        } else this.refuserMontee(err instanceof Error ? err.message : String(err))
        this.rouvrirApresMontee(gen, base, bloquee)
      },
    )
    this.montee = p
  }

  /** LE REFUS de la montée — dit, et définitif pour ce document : les traits
   * repartent sur la base à sa version, les aplats restent en mémoire. */
  private refuserMontee(raison: string): void {
    this.monteeRefusee = true
    console.warn(`[encre] la base n’a pas pu passer au format v${DB_VERSION_GENRES} (${raison}) — les aplats, les images et les traits doux à opacité variable ne seront pas enregistrés`)
    this.echecSignale = true
    this.onEchec?.(`les aplats, les images et les traits doux à opacité variable de cette session ne peuvent pas être enregistrés (${raison})`)
  }

  /**
   * LA RÉOUVERTURE QUI SUIT UNE MONTÉE REFUSÉE OU BLOQUÉE — tirée et oubliée,
   * gardée par le jeton comme celle de `perteConnexion` : la montée est déjà
   * réglée, et personne n'attend CECI.
   *
   * Après un BLOCAGE, elle est en file derrière la requête de montée et
   * n'aboutit qu'après elle : sur une base v2 si la montée a fini par passer (le
   * cas attendu — la panne annoncée se lève, l'aplat part), v1 si elle a échoué
   * entre-temps (on retombe sur le refus ordinaire). Non bornée (`borne` à faux) :
   * attendre la fenêtre est ici le comportement juste, et rien ne pend derrière.
   */
  private rouvrirApresMontee(gen: number, base: string, bloquee: boolean): void {
    const r: Promise<void> = openDb(base, undefined, false).then(
      (rouverte) => {
        if (this.rouverture === r) this.rouverture = null
        if (this.generation !== gen || this.db !== null) {
          rouverte.close()
          return
        }
        this.db = rouverte
        this.surveillerConnexion(rouverte)
        if (bloquee) {
          // La panne cesse d'être vraie : l'écriture repart. Levée AVANT un
          // éventuel refus, qui prend alors sa place — un transitoire ne
          // s'affiche pas par-dessus un fatal.
          this.panneAnnoncee = false
          this.onRetablie?.()
          if (rouverte.version >= DB_VERSION_GENRES) {
            console.log(`[encre] base « ${base} » passée au format v${DB_VERSION_GENRES} en différé (l’autre fenêtre a lâché la base)`)
          } else this.refuserMontee('la mise à jour a échoué après le départ de l’autre fenêtre')
        }
        this.reprendreApresMontee()
      },
      (e: unknown) => {
        if (this.rouverture === r) this.rouverture = null
        if (this.generation !== gen) return
        this.annoncerPanne(`la base ne se rouvre plus (${e instanceof Error ? e.message : String(e)}) — plus rien ne sera enregistré`)
      },
    )
    this.rouverture = r
  }

  /** LA FILE REPREND après la montée (faite, différée ou refusée) : la
   * compaction demandée entre-temps PASSE D'ABORD (elle vide les clefs hautes),
   * puis le minuteur. */
  private reprendreApresMontee(): void {
    const c = this.compactionEnAttente
    this.compactionEnAttente = null
    if (c !== null) this.compact(c.count, c.noeuds)
    this.schedule()
  }

  /**
   * UN OBJET QUI N'EST PAS UN TRAIT VIENT D'ÊTRE POSÉ (T2) — la montée part TOUT
   * DE SUITE, sans attendre le flush débouncé : sinon un aplat posé puis
   * l'onglet fermé dans les 800 ms partait avec la page (le flush de `pagehide`
   * le RETIENT face à une base v1, et la montée qu'il lance n'a pas le temps
   * d'aboutir). Hors de la tâche de l'appelant, comme l'écriture (`schedule`) :
   * l'outil de T4 posera ses aplats depuis un relâché.
   */
  preparerGenres(): void {
    if (!this.enabled || this.db === null || this.db.version >= DB_VERSION_GENRES) return
    const gen = this.generation
    setTimeout(() => {
      if (this.generation === gen) this.monterVersion()
    }, 0)
  }

  /**
   * LA CONNEXION EST TOMBÉE — le point de passage UNIQUE des trois façons de
   * l'apprendre (`versionchange`, `close`, et `transaction()` qui jette).
   *
   * Ce qu'il fait, et rien de plus : il OUBLIE la connexion morte (donc plus
   * une seule tentative d'écriture dessus — `flush` sort sur son garde `!db`),
   * il GARDE le travail en file (`dirty` et les onze marques ne sont pas
   * touchées : la perte est constatée AVANT que `flush` ne vide quoi que ce
   * soit), il PARLE, et il tente UNE réouverture quand elle a un sens.
   */
  private perteConnexion(quoi: string, fatale: boolean): void {
    const db = this.db
    if (db === null) return // déjà constatée par l'un des trois chemins
    this.db = null
    try {
      db.close()
    } catch {
      /* déjà fermée : c'est justement le cas qu'on traite */
    }
    // LA LECTURE SEULE N'A RIEN À DIRE NI RIEN À ROUVRIR (réserve 3 de la
    // garde). `?ro=1` ou verrou perdu : cet onglet ne doit RIEN écrire, et son
    // état est déjà annoncé par le bandeau de lecture seule. Rouvrir lui
    // donnerait une connexion qu'il n'utilisera jamais — et cette connexion
    // bloquerait la migration de l'onglet de travail, c'est-à-dire la panne (c)
    // provoquée par le correctif de la panne (b).
    if (!this.enabled) return
    this.echecSignale = true
    if (fatale || this.reouvertureTentee) {
      this.annoncerPanne(`la base n’est plus accessible (${quoi}) — plus rien ne sera enregistré`)
      return
    }
    this.reouvertureTentee = true
    console.warn(`[encre] connexion à la base perdue (${quoi}) — réouverture`)
    // Message TRANSITOIRE, et il dit vrai : rien n'a été vidé, la file part au
    // prochain flush. C'est `onReprise` (sur le `complete` de ce flush-là) qui
    // l'effacera.
    this.onEchec?.(`la connexion à la base s’est fermée (${quoi}) — elle se rouvre, votre travail est en file`)
    const gen = this.generation
    const base = this.base
    openDb(base)
      .then((neuve) => {
        // Le jeton, pas le nom de base : `close()` puis `init(même base)` rend
        // le nom identique alors que la connexion attendue n'est plus celle-ci.
        if (this.generation !== gen || this.db !== null) {
          neuve.close()
          return
        }
        this.db = neuve
        this.surveillerConnexion(neuve)
        // Ré-armer le minuteur, comme `reprendre` : sans lui la file dormirait
        // jusqu'à la prochaine action de l'utilisateur — et s'il pose son stylet
        // et ferme l'onglet, la réouverture n'aurait servi à rien.
        this.schedule()
      })
      .catch((err) => {
        if (this.generation !== gen) return
        console.warn('[encre] réouverture de la base impossible', err)
        this.annoncerPanne(
          `la base ne se rouvre plus (${err instanceof Error ? err.message : String(err)}) — plus rien ne sera enregistré`,
        )
      })
  }

  /** LE NIVEAU FATAL, vu d'ici. La console reçoit TOUJOURS la trace : un
   * appelant qui ne branche pas `onPanne` (bancs, tests) ne doit pas rendre la
   * panne invisible pour autant. */
  private annoncerPanne(raison: string): void {
    console.error(`[encre] ENREGISTREMENT SUSPENDU — ${raison}`)
    this.panneAnnoncee = true
    this.onPanne?.(raison)
  }

  /**
   * UNE PANNE A-T-ELLE ÉTÉ ANNONCÉE ET PAS ENCORE DÉMENTIE ? (réserve 4 de la
   * garde.) Le bandeau fatal n'a pas de sortie par contrat — sauf quand son
   * état cesse d'être VRAI, et c'est exactement ce qui arrive quand une base
   * se rouvre : `init` a réussi, l'écriture repart, et un bandeau qui dirait
   * encore « ton travail n'est plus sauvegardé » mentirait (règle UX de Reda,
   * même raisonnement que `leverSuspensionPreservation`). C'est `init` qui le
   * consomme et le rend à l'appelant : ici on ne connaît pas le DOM.
   */
  private panneAnnoncee = false

  /**
   * LA BASE RÉPOND APRÈS LE REFUS DE `init` (garde T1, retouche de T2) — la
   * connexion arrivée en retard est déjà refermée (`openDb`) : le document n'a pas
   * été chargé, rien ne s'écrit. On le DIT, seulement si rien n'a été rouvert
   * depuis : après une bascule ratée, `init(precedente)` a changé le jeton, et
   * l'onglet travaille sur un autre document que cette base ne concerne plus.
   */
  private baseRevenue(gen: number, base: string): void {
    if (this.generation !== gen || this.db !== null) return
    console.log(`[encre] la base « ${base} » répond de nouveau après le refus de son ouverture`)
    this.onBaseRevenue?.('la base répond de nouveau — « Recharger » rouvre le document et reprend l’enregistrement')
  }

  /**
   * Ouvre `base` et rend tout ce qu'elle contient. Le nom par défaut est celui
   * du document historique : un appelant qui l'ignore obtient exactement le
   * comportement d'avant la 7.4, à l'octet près.
   *
   * `purger: false` — LE REPLI D'UNE BASCULE RATÉE (garde calque-image T2). La
   * purge (effacés, originaux orphelins) n'est sûre qu'au CHARGEMENT, là où
   * l'historique est déjà perdu. Le repli rouvre la base d'un document resté EN
   * MÉMOIRE avec son historique : y purger, c'est purger en session — un ⇧⌘Z
   * ramenait alors une image SANS sa photo, sans un mot (perte définitive).
   */
  async init(base = BASE_DEFAUT, { purger = true }: { purger?: boolean } = {}): Promise<{
    strokes: SavedStroke[]
    camera: SavedCamera | null
    layers: LayerRec[] | null
    groups: LayerGroup[] | null
    background: SavedBackground | null
    /**
     * LA TABLE DES NŒUDS (zoom ∞, T3) — rendue BRUTE, comme les repères et les
     * guides : sa validation vit dans `etage.ts`, avec le modèle qu'elle
     * protège. Clef de meta neuve, purement additive — un document écrit avant
     * la phase 2 n'en a pas et se relit sans elle, table vide = racine seule.
     */
    noeuds: unknown
    /**
     * REPÈRES (7.5) — rendus BRUTS, volontairement : leur validation vit dans
     * `reperes.ts`, avec le modèle qu'elle protège. Une clef de meta neuve est
     * purement additive — un document écrit avant la 7.5 n'en a pas, il se
     * relit sans elle, et son enregistrement par trait reste v:3.
     */
    bookmarks: unknown
    /** GUIDES (8.1) — rendus BRUTS pour la même raison : leur validation vit
     * dans `guides.ts`. Clef de meta neuve, purement additive : un document
     * écrit avant la 8.1 n'en a pas, il se relit sans elle. */
    guides: unknown
    /** TEXTE (8.7) — idem : validation dans `texte.ts`, clef purement additive
     * (et jamais écrite tant que les réglages sont ceux de l'usine). */
    texte: unknown
    /** GRAIN (8.9) — taille du motif, réglage de document. Clef additive. */
    grain: unknown
    /**
     * LES MÉTAS DE LA FAÇADE (`CLES_META_API`) — rendues BRUTES, comme les
     * repères, les guides et le texte : leur validation vit avec le modèle
     * qu'elle protège (`src/api/objets.ts`). Clefs purement additives : un
     * document écrit avant la T8 n'en a aucune et se relit sans elles.
     */
    metaApi: Record<CleMetaApi, unknown>
    /**
     * L'ÉCRITURE REPART APRÈS UNE PANNE ANNONCÉE (réserve 4 de la garde) — la
     * SEULE sortie du bandeau fatal de connexion, et elle est rendue à
     * l'appelant plutôt que criée par un rappel de plus : `persist` ne connaît
     * pas le DOM, et c'est `main.ts` qui sait quel bandeau occupe la voie.
     *
     * Vrai UNIQUEMENT quand une panne avait été annoncée AVANT cette ouverture.
     * Une ouverture ordinaire rend `false` : sans cette garde, chaque bascule
     * effacerait un bandeau qu'elle n'a pas le droit de toucher (lecture seule,
     * préservation).
     */
    repriseApresPanne: boolean
    /**
     * L'INDEX DES ORIGINAUX D'IMAGES (calque-image T1) — les fiches, jamais les
     * octets ; vide pour une base v1 (pas de magasin). Les orphelins purgés au
     * chargement n'y sont plus.
     */
    images: FicheImage[]
  }> {
    // LE JETON AVANT L'ATTENTE (11A-1, panne b) : une réouverture partie juste
    // avant peut aboutir PENDANT cet `await`. Invalidée d'emblée, elle se
    // referme d'elle-même au lieu de s'installer — sinon elle deviendrait une
    // connexion ouverte que plus personne ne tient, et qui bloquerait la
    // prochaine migration.
    const gen = ++this.generation
    const neuve = await openDb(base, undefined, true, () => this.baseRevenue(gen, base))
    // ET RELU AU RETOUR (réserve 5 de la garde) : l'ouverture, elle aussi, dure.
    // Un `close()` ou un `init(autre)` passé pendant cette attente rend CETTE
    // ouverture périmée — l'installer rouvrirait une base que quelqu'un vient
    // de fermer, et rendrait un document qui n'est plus celui qu'on demande.
    // Même règle que la réouverture, au même endroit du raisonnement.
    if (this.generation !== gen) {
      neuve.close()
      throw new Error('ouverture périmée — un autre document a été demandé pendant l’ouverture')
    }
    this.db = neuve
    this.base = base
    // Le crédit de réouverture repart à chaque OUVERTURE RÉUSSIE (`init`), et
    // non à chaque connexion : une réouverture automatique ne le rend PAS, sinon
    // deux pertes successives rejoueraient la boucle qu'il sert à borner.
    this.reouvertureTentee = false
    // La montée aussi : elle appartient à la base, et une compaction en attente
    // désignait les ids du document précédent. Une réouverture d'après-montée
    // encore en file se refermera d'elle-même (jeton) : on cesse de l'attendre.
    this.monteeRefusee = false
    this.compactionEnAttente = null
    this.rouverture = null
    this.surveillerConnexion(this.db)
    // La mémoire de la panne se CONSOMME ici : l'état « plus rien ne sera
    // enregistré » vient de cesser d'être vrai, et il ne doit pas re-signaler
    // une reprise à la bascule suivante.
    const apresPanne = this.panneAnnoncee
    this.panneAnnoncee = false
    // La date d'écriture appartient à la BASE, pas à la session : la garder en
    // changeant de document ferait dater le nouveau des travaux de l'ancien.
    this.lastWriteAt = 0
    /**
     * LES FILES DÉBOUNCÉES SE VIDENT ICI (relevé par la garde de la 7.4).
     *
     * Le minuteur de 800 ms ne porte AUCUNE identité de base : ce qu'il finira
     * par écrire, il l'écrira dans la base courante au moment où il tire. Or
     * `close()` puis `await init(autre)` laissent une fenêtre d'attente pendant
     * laquelle le document PRÉCÉDENT est encore à l'écran et vivant — un
     * `markCamera` du ticker (`main.ts`, sous `camera.dirty`) y déposerait la
     * pose de l'ANCIEN document, qui s'écrirait 800 ms plus tard dans la base du
     * NOUVEAU.
     *
     * Le vidage est APRÈS l'ouverture, et c'est le point : on jette ce qui a été
     * marqué PENDANT l'attente. Placé avant, il aurait laissé passer exactement
     * le cas qu'il vise. Un minuteur armé pendant l'attente devient inoffensif
     * de lui-même — `flush()` sort tôt sur des files vides.
     *
     * La règle est vraie indépendamment du minutage, et c'est ce qui la rend
     * sûre : ouvrir une base, c'est déclarer que rien de ce qu'on a en mémoire
     * ne la concerne encore.
     */
    this.interrompreVol()
    this.dirty.clear()
    this.lots.length = 0
    // les refus de l'ANCIEN document ne bloquent pas le bandeau du nouveau
    // (garde T4 passe 5 : `onReprise` restait verrouillé à vie)
    this.refusObjets.clear()
    this.refusMetas.clear()
    this.refusModifies.clear()
    this.reprisesSerie = 0
    this.echecsConsecutifs = 0
    this.cameraDirty = null
    this.layersDirty = null
    this.groupsDirty = null
    this.backgroundDirty = null
    this.bookmarksDirty = null
    // La table des nœuds AUSSI (garde, correctif N2 — même classe que B28) :
    // elle manquait seule à ce bloc. Un lot armé pendant l'`await` de bascule
    // aurait fusionné la table de l'ANCIEN document dans le NOUVEAU.
    this.noeudsDirty = null
    this.guidesDirty = null
    this.guidesSale = false
    this.texteDirty = null
    this.texteSale = false
    this.grainDirty = null
    this.grainSale = false
    // Les métas de la façade AUSSI (même correctif que la table des nœuds
    // au-dessus) : un registre d'objets armé pendant l'`await` de bascule
    // s'écrirait dans le document SUIVANT, qui n'a pas ces groupes de traits.
    this.metaApiDirty.clear()
    const db = this.db
    return new Promise((resolve, reject) => {
      // Le magasin d'images n'existe que dans une base v2 : une base de traits
      // garde EXACTEMENT la transaction d'avant (calque-image T1).
      const avecImages = db.objectStoreNames.contains('images')
      const tx = db.transaction(avecImages ? ['strokes', 'meta', 'images'] : ['strokes', 'meta'], 'readwrite')
      const out: SavedStroke[] = []
      const purge: number[] = []
      /** Les originaux que désigne un enregistrement GARDÉ sur le disque — purgés
       * ou non, c'est la seule question que la purge des images pose. */
      const designes = new Set<string>()
      let genreInconnu = false
      const store = tx.objectStore('strokes')
      store.openCursor().onsuccess = (ev) => {
        const cur = (ev.target as IDBRequest<IDBCursorWithValue>).result
        if (cur) {
          const rec = cur.value as SavedStroke
          // T5a (B28) : on ne purge que ce qu'on sait INTERPRÉTER. Un effacé
          // qui désigne un ÉTAGE (nd > 0) reste sur le disque : si sa table
          // est perdue, le purger détruirait un enregistrement qu'on ne sait
          // plus lire ; s'il est légitime, `compact` ou une écriture de
          // session recouvrira sa clef de toute façon (les effacés ne
          // survivent jamais longtemps, ils ne font que mourir moins tôt).
          // Même règle pour un GENRE inconnu (pot de peinture, T2), et plus
          // dure : effacé ou non, il part au chargeur, qui refuse le document
          // (« version plus récente ») au lieu d'en purger une partie.
          const lisible = enregistrementLisible(rec)
          if (rec.deleted && lisible) {
            if (ndValide(rec.nd) === 0) purge.push(rec.id)
            else originauxDesignes(rec, designes)
          } else {
            out.push(rec)
            if (lisible) originauxDesignes(rec, designes)
            else genreInconnu = true
          }
          cur.continue()
        }
      }
      const fiches: FicheImage[] = []
      let originauxIllisibles = 0
      if (avecImages) {
        tx.objectStore('images').openCursor().onsuccess = (ev) => {
          const cur = (ev.target as IDBRequest<IDBCursorWithValue>).result
          if (cur) {
            const f = ficheLisible(cur.value)
            if (f === null || f.img !== cur.primaryKey) originauxIllisibles++
            else fiches.push(f)
            cur.continue()
          }
        }
      }
      const camReq = tx.objectStore('meta').get('camera')
      const layersReq = tx.objectStore('meta').get('layers')
      const groupsReq = tx.objectStore('meta').get('groups')
      const bgReq = tx.objectStore('meta').get('background')
      const bmReq = tx.objectStore('meta').get('bookmarks')
      const gdReq = tx.objectStore('meta').get('guides')
      const txReq = tx.objectStore('meta').get('texte')
      const grReq = tx.objectStore('meta').get('grain')
      const ndReq = tx.objectStore('meta').get('noeuds')
      // LES MÉTAS DE LA FAÇADE, lues par la TABLE : une clef ajoutée en T9 se
      // lit sans qu'on y pense, et sans qu'on puisse l'oublier ici.
      const apiReqs = CLES_META_API.map((cle) => [cle, tx.objectStore('meta').get(cle)] as const)
      tx.oncomplete = () => {
        /**
         * LES ORIGINAUX ORPHELINS (calque-image T1, spec § 5.4) — ceux qu'aucun
         * enregistrement GARDÉ ne désigne partent avec les effacés, dans la même
         * transaction : un objet effacé purgé emporte l'original qu'il était seul
         * à désigner. Jamais en session (l'annulation doit retrouver l'original) :
         * seulement ici, au chargement, où l'historique est déjà perdu (n°37).
         *
         * ⚠️ « NE PURGER QUE CE QU'ON SAIT LIRE », sur les deux bouts :
         *  • un enregistrement d'un genre INCONNU (une image d'un build plus récent)
         *    → AUCUNE purge : on ne sait pas ce qu'il désigne, et le document sera
         *    préservé tel quel (`appliquerBase`) ;
         *  • un original dont une FAMILLE de désignateurs est inconnue de ce build
         *    (`usages` — une forme de brosse-image posée par un build plus récent,
         *    désignée par un TRAIT d'un genre connu dont ce build ne lit pas la
         *    brosse) ou absente → GARDÉ et nommé, jamais jugé orphelin ;
         *  • un original illisible → gardé hors de l'index, nommé.
         */
        const orphelins: FicheImage[] = []
        let usagesInconnus = 0
        if (purger && this.enabled && !genreInconnu) {
          for (const f of fiches) {
            if (designes.has(f.img) || originauxTenus.has(f.img)) continue
            if (usagesConnus(f)) orphelins.push(f)
            else usagesInconnus++
          }
        }
        if (usagesInconnus > 0) {
          console.warn(`[encre] ${usagesInconnus} original(aux) d’image d’un usage que ce build ne connaît pas — gardé(s), jamais purgé(s)`)
        }
        // Purge des traits effacés (l'undo ne survit pas à la session).
        // `enabled` la garde (T5a) : en lecture seule (?ro=1, verrou perdu),
        // OUVRIR un document ne doit rien écrire — la purge est une écriture.
        // `purger` la garde aussi : le repli d'une bascule ratée est en SESSION.
        if (purger && this.enabled && (purge.length > 0 || orphelins.length > 0)) {
          const tx2 = db.transaction(orphelins.length > 0 ? ['strokes', 'images'] : 'strokes', 'readwrite')
          for (const id of purge) tx2.objectStore('strokes').delete(id)
          for (const f of orphelins) tx2.objectStore('images').delete(f.img)
        }
        if (originauxIllisibles > 0) {
          console.warn(`[encre] ${originauxIllisibles} original(aux) d’image illisible(s) au disque — gardé(s), hors de l’index`)
        }
        // Tri par ORDRE d'empilement, pas par id (moteur-ordre) : l'ordre
        // d'itération ici FIXE les nouveaux ids, et on veut que les ids
        // compactés suivent la pile. Sur un document sans découpe c'est
        // rigoureusement le même tri (`order` absent → l'id enregistré), donc
        // bit-identique ; sur un document découpé, trier par id donnerait des
        // ids dont l'ordre contredit l'empilement — un piège dormant pour
        // toute lecture qui croirait encore les deux alignés.
        out.sort((a, b) => (a.order ?? a.id) - (b.order ?? b.id) || a.id - b.id)
        resolve({
          strokes: out,
          camera: (camReq.result as SavedCamera | undefined) ?? null,
          layers: (layersReq.result as LayerRec[] | undefined) ?? null,
          groups: (groupsReq.result as LayerGroup[] | undefined) ?? null,
          background: (bgReq.result as SavedBackground | undefined) ?? null,
          bookmarks: bmReq.result ?? null,
          guides: gdReq.result ?? null,
          texte: txReq.result ?? null,
          grain: grReq.result ?? null,
          noeuds: ndReq.result ?? null,
          metaApi: Object.fromEntries(
            apiReqs.map(([cle, req]) => [cle, req.result ?? null]),
          ) as Record<CleMetaApi, unknown>,
          repriseApresPanne: apresPanne,
          images: orphelins.length === 0 ? fiches : fiches.filter((f) => !orphelins.includes(f)),
        })
      }
      tx.onerror = () => reject(tx.error as Error)
    })
  }

  /**
   * ÉCRIT UN ORIGINAL D'IMAGE dans le magasin de la base `base` (calque-image T1,
   * spec § 5.3) — et rend la main quand le disque a CONFIRMÉ (`complete`), ou
   * JETTE avec la raison dite. Appelée par `src/images/magasin.ts`, hors du
   * chemin chaud (un import est un geste d'interface).
   *
   * La base monte en v2 d'abord si elle ne l'est pas (`baseGenres`) : LA montée
   * des genres non-traits, la même que celle d'un aplat. Un seul `put` dans sa
   * propre transaction : tout ou rien — un refus (quota, base fermée) ne laisse
   * aucune écriture partielle.
   *
   * `base` : celle du document qui a DEMANDÉ l'import. Une bascule de Galerie
   * survenue pendant le décodage rend la demande caduque — l'original irait dans
   * le document suivant.
   */
  async ecrireOriginal(rec: ImageStockee, base: string): Promise<void> {
    if (!this.enabled) throw new Error('rien n’est enregistré dans cet onglet (lecture seule ou mode d’essai)')
    const db = await this.baseGenres(base)
    await new Promise<void>((resolve, reject) => {
      let tx: IDBTransaction
      try {
        tx = db.transaction('images', 'readwrite')
      } catch {
        reject(new Error('la base a refusé l’écriture de l’image — rechargez la page, puis réessayez'))
        return
      }
      tx.objectStore('images').put(rec)
      tx.oncomplete = () => resolve()
      const echec = (): void => reject(new Error(raisonEcriture(tx.error)))
      tx.onerror = echec
      tx.onabort = echec
    })
    this.lastWriteAt = Date.now()
  }

  /**
   * RELIT UN ORIGINAL de la base ouverte — `null` s'il n'y est pas (base v1,
   * purgé, connexion tombée). Lecture seule : le `Blob` rendu reste sur le disque
   * tant qu'on ne lit pas ses octets.
   */
  lireOriginal(img: string): Promise<ImageStockee | null> {
    const db = this.db
    if (db === null || !db.objectStoreNames.contains('images')) return Promise.resolve(null)
    return new Promise((resolve) => {
      let tx: IDBTransaction
      try {
        tx = db.transaction('images', 'readonly')
      } catch {
        resolve(null)
        return
      }
      const q = tx.objectStore('images').get(img)
      tx.oncomplete = () => resolve((q.result as ImageStockee | undefined) ?? null)
      tx.onerror = () => resolve(null)
      tx.onabort = () => resolve(null)
    })
  }

  /**
   * LA BASE AU FORMAT DES GENRES (v2), montée s'il le faut — attendue, jamais
   * supposée. La montée elle-même est celle d'un aplat (`monterVersion`) : réglée
   * vite dans tous les cas, BLOQUÉE comprise (on n'attend jamais la fenêtre qui
   * bloque). Après elle : v2 ouverte → on écrit ; refusée ou bloquée → on JETTE
   * avec la phrase du bandeau, et l'image n'est pas posée.
   */
  private async baseGenres(base: string): Promise<IDBDatabase> {
    const gen = this.generation
    if (this.montee !== null) await this.montee
    if (this.db !== null && this.db.version < DB_VERSION_GENRES && !this.monteeRefusee) {
      this.monterVersion()
      if (this.montee !== null) await this.montee
    }
    if (this.generation !== gen || this.base !== base) {
      throw new Error('le document a changé pendant l’import — l’image n’a pas été posée')
    }
    const db = this.db
    if (db !== null && db.version >= DB_VERSION_GENRES) return db
    if (this.monteeRefusee) throw new Error('cette base n’a pas pu passer au format des images — l’image n’a pas été posée')
    if (this.rouverture !== null) throw new Error(MESSAGE_OUVERTURE_BLOQUEE)
    throw new Error('la base de ce document n’est pas accessible — l’image n’a pas été posée')
  }

  markDirty(id: number): void {
    if (!this.enabled) return
    if (this.refusObjets.size > 0 && this.refusObjets.has(id)) this.refusModifies.add(id)
    const v = this.volActif()
    if (v !== null) this.enfiler(v, id)
    else this.dirty.add(id)
    this.schedule()
  }

  /** Marque SANS reprogrammer l'écriture — pour les lots (déplacement d'une
   * sélection) : appeler `schedulePending()` une seule fois après la boucle.
   * Sinon c'est un clearTimeout+setTimeout par trait ET par frame, soit des
   * centaines de milliers d'opérations de timer par seconde sur une grosse
   * sélection glissée. */
  markDirtyQuiet(id: number): void {
    if (!this.enabled) return
    if (this.refusObjets.size > 0 && this.refusObjets.has(id)) this.refusModifies.add(id)
    const v = this.volActif()
    if (v !== null) this.enfiler(v, id)
    else this.dirty.add(id)
  }

  /**
   * Marque un LOT d'objets d'un bloc et programme l'écriture (pot de peinture
   * T4 : une ouverture de place, son ⌘Z / ⇧⌘Z) — sans un `Set.add` par objet.
   * Pendant un vol actif, le lot entre dans sa file (cf. `Vol`) : un changement
   * coordonné ne part jamais à moitié dans deux transactions.
   */
  markDirtyLot(ids: Uint32Array): void {
    if (!this.enabled || ids.length === 0) return
    if (this.refusObjets.size > 0) for (let i = 0; i < ids.length; i++) if (this.refusObjets.has(ids[i]!)) this.refusModifies.add(ids[i]!)
    const v = this.volActif()
    if (v !== null) this.enfilerLot(v, ids)
    else this.lots.push(ids)
    this.schedule()
  }

  /**
   * `enfiler` pour un LOT, en deux boucles serrées et UNE croissance au plus
   * (`banc:colordrop`, P : un appel par objet coûtait ~7 ms pour 100 000 objets,
   * dans la réponse du Worker et dans chaque ⌘Z / ⇧⌘Z d'une ouverture de place —
   * trois fois le reste de la tâche). Mêmes règles qu'`enfiler`.
   */
  private enfilerLot(v: Vol, ids: Uint32Array): void {
    let max = 0
    for (let i = 0; i < ids.length; i++) if (ids[i]! > max) max = ids[i]!
    let e = v.enAttente!
    if (max >= e.length) {
      const plus = new Uint8Array(Math.max(max + 1, 2 * e.length))
      plus.set(e)
      e = v.enAttente = plus
    }
    let f = v.file
    let n = v.longueur
    if (n + ids.length > f.length) {
      const plus = new Uint32Array(Math.max(n + ids.length, 2 * f.length))
      plus.set(f.subarray(0, n))
      f = v.file = plus
    }
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]!
      if (e[id] === 1) continue
      e[id] = 1
      f[n++] = id
    }
    v.longueur = n
  }

  schedulePending(): void {
    if (!this.enabled) return
    this.schedule()
  }

  /**
   * LA TABLE DES NŒUDS a changé (un trait est né dans un nœud neuf).
   *
   * Écrite en BLOC et non par entrée : elle compte une poignée d'entrées, et un
   * bloc rend l'écriture atomique — une table à moitié écrite rangerait des
   * traits sous des nœuds absents.
   */
  noeudsDirty: unknown = null
  markNoeuds(entrees: unknown): void {
    // `enabled` comme les onze autres files (T5a) : la garde manquait, et en
    // lecture seule c'était la SEULE marque qui écrivait encore.
    if (!this.enabled) return
    this.noeudsDirty = entrees
    this.schedule()
  }

  /**
   * UNE MÉTA DE LA FAÇADE A CHANGÉ (`CLES_META_API`). `undefined` efface la
   * clef. `enabled` comme les douze autres marques : en lecture seule ou en
   * mode semis, rien ne part.
   */
  markMetaApi(cle: CleMetaApi, v: unknown): void {
    if (!this.enabled) return
    this.metaApiDirty.set(cle, v)
    this.schedule()
  }

  markCamera(cam: SavedCamera): void {
    if (!this.enabled) return
    this.cameraDirty = cam
    this.schedule()
  }

  /** Pile de calques (ordonnée bas → haut) — copie défensive. */
  markLayers(layers: readonly LayerRec[]): void {
    if (!this.enabled) return
    this.layersDirty = layers.map((l) => ({ ...l }))
    this.schedule()
  }

  /** Groupes de calques (3D) — copie défensive, meta 'groups'. */
  markGroups(groups: LayerGroup[]): void {
    if (!this.enabled) return
    this.groupsDirty = groups.map((g) => ({ ...g }))
    this.schedule()
  }

  /** Fond de canvas — copie défensive. */
  markBackground(bg: SavedBackground): void {
    if (!this.enabled) return
    this.backgroundDirty = { ...bg }
    this.schedule()
  }

  /** Repères spatiaux (7.5). L'appelant rend un état DÉJÀ copié (`etatReperes`
   * clone ses tableaux) : pas de seconde copie ici, elle serait sans effet sur
   * un objet qu'on ne partage avec personne. */
  /**
   * `object` et non `unknown`, et c'est la garde qui empêche le défaut des
   * guides de renaître ici.
   *
   * Les repères n'ont PAS de sémantique d'effacement : `etatReperes()` rend
   * toujours un enregistrement, vide au pire (`{ reperes: [], dossiers: [],
   * nextId: 0 }`), et l'écrire dit exactement la vérité. Le garde par la valeur
   * est donc juste pour cette file-ci — mais il ne le resterait pas si
   * quelqu'un lui faisait rendre `undefined` un jour. Le type le refuse
   * désormais : l'auteur devra choisir la paire valeur + drapeau des guides et
   * du texte, délibérément, au lieu de perdre une écriture en silence.
   *
   * Même raisonnement pour `markCamera`, `markLayers`, `markGroups` et
   * `markBackground` : leurs paramètres sont déjà des types concrets non
   * optionnels, donc `undefined` n'y compile pas.
   */
  markBookmarks(v: object): void {
    if (!this.enabled) return
    this.bookmarksDirty = v
    this.schedule()
  }

  /** Guides de dessin (8.1). L'appelant rend un état DÉJÀ copié (`etatGuides`
   * étale son objet) : pas de seconde copie ici. */
  /** `undefined` = « aucun guide sur ce document » : la clef est EFFACÉE, pas
   * laissée en place (cf. `guidesSale`). */
  markGuides(v: unknown): void {
    if (!this.enabled) return
    this.guidesDirty = v ?? null
    this.guidesSale = true
    this.schedule()
  }

  /** GRAIN (8.9) — meta 'grain' : la TAILLE du motif, réglage de DOCUMENT.
   * Même paire valeur + drapeau que les guides et le texte : `undefined` veut
   * dire « valeur d'usine, efface la clef ». */
  private grainDirty: unknown = null
  private grainSale = false
  markGrain(v: unknown): void {
    if (!this.enabled) return
    this.grainDirty = v ?? null
    this.grainSale = true
    this.schedule()
  }

  /** `undefined` = « ces réglages sont ceux de l'usine » : la clef est EFFACÉE,
   * pas laissée en place (cf. `texteSale`). */
  markTexte(v: unknown): void {
    if (!this.enabled) return
    this.texteDirty = v ?? null
    this.texteSale = true
    this.schedule()
  }

  /**
   * Ré-aligne la base sur les ids de session après renumérotation. Au
   * chargement, les traits sont re-numérotés 0..N-1 alors que la base garde
   * les anciens ids ÉPARS (trous laissés par les purges) : sans compaction,
   * le prochain trait dessiné prend l'id N et son écriture ÉCRASE
   * silencieusement l'ancien enregistrement qui occupait cette clef —
   * perte de données réelle (leçon n°36). Une seule transaction : tout est
   * réécrit sous les nouveaux ids, puis TOUTE clef ≥ N supprimée.
   *
   * T5a — la suppression se fait PAR PLAGE et non plus en itérant les anciens
   * ids de session : après un REMPLACEMENT de document, la base peut porter
   * des clefs qu'aucune session n'a jamais eues en mémoire (traits préservés
   * d'un état dégradé, effacés d'étage laissés par la purge restreinte). La
   * règle de la n°36 est « les clefs de la base ÉGALENT les ids de session » ;
   * la plage l'applique en entier. ⚠️ Ne tourne JAMAIS tant que des traits
   * sont préservés (l'appelant coupe `enabled` et saute l'appel) : ici, toute
   * clef hors session est réputée remplaçable.
   *
   * `noeuds` — la table du document de REMPLACEMENT, écrite dans la MÊME
   * transaction que ses traits : sans elle, un réimport laissait pendant les
   * 800 ms du débounce une base aux traits NEUFS sous la table de l'ANCIEN
   * document (une fermeture dans la fenêtre rangeait l'encre importée sous
   * des nœuds étrangers). C'est un remplacement ASSUMÉ, pas une fusion :
   * remplacer un document remplace sa table, comme la plage ses traits.
   */
  compact(count: number, noeuds?: unknown): void {
    // PENDANT UNE MONTÉE (T2), `db` est nul : sans cette file, le garde suivant
    // PERDRAIT la compaction en silence — la leçon n°36 mot pour mot. De même
    // pendant la réouverture qui la suit (montée refusée ou bloquée).
    if (this.montee !== null || this.rouverture !== null) {
      this.compactionEnAttente = { count, noeuds }
      return
    }
    if (!this.db || !this.enabled) return
    // UNE ÉCRITURE EN TRANCHES EN VOL (T4) porte des ids d'AVANT la
    // renumérotation : rendue, sa file repart (relue sous les ids d'aujourd'hui,
    // un id ≥ `count` n'y trouve plus rien) après la compaction.
    this.interrompreVol()
    // UNE SEULE PASSE de snapshots, relue ensuite : un aplat ne part JAMAIS vers
    // une base v1 (un build antérieur le lirait comme un trait). S'il y en a un,
    // la compaction entière attend la montée — jamais une moitié sans l'autre.
    const snaps: (SavedStroke | null)[] = new Array(count)
    let nonTrait = false
    /** Les objets dont l'instantané ou le `put` a jeté (cf. `refusObjets`) — et
     * leur marque par id (un test en O(1) dans la boucle sur `count` : un
     * `includes` y était O(n × refusés), au démarrage — garde T4 passe 6). */
    let refuses: number[] | null = null
    let refuseMarque: Uint8Array | null = null
    const refuser = (i: number, err: unknown): void => {
      ;(refuses ??= []).push(i)
      ;(refuseMarque ??= new Uint8Array(count))[i] = 1
      this.refuserObjet(i, err)
    }
    for (let i = 0; i < count; i++) {
      let snap: SavedStroke | null = null
      try {
        snap = this.snapshot(i)
      } catch (err) {
        refuser(i, err)
      }
      snaps[i] = snap
      if (snap !== null && exigeV2(snap)) nonTrait = true
    }
    const v1 = this.db.version < DB_VERSION_GENRES
    if (nonTrait && v1 && !this.monteeRefusee) {
      this.compactionEnAttente = { count, noeuds }
      this.monterVersion()
      return
    }
    // Le MÊME garde que `flush` (11A-1, panne b) : ce site-ci est appelé depuis
    // le chargement, où une exception synchrone abandonnerait la compaction au
    // milieu — et la leçon n°105 dit qu'un motif corrigé à un seul de ses deux
    // sites n'est pas corrigé.
    //
    // ⚠️ MAIS FATALE ICI, ET C'EST LA DIFFÉRENCE (réserve 1 de la garde) : une
    // compaction perdue n'a AUCUNE file de reprise — elle ne se rejoue jamais.
    // Les clefs ≥ `count` survivent alors sur le disque, et le prochain trait
    // dessiné prend une clef déjà occupée : c'est la leçon n°36 mot pour mot,
    // l'écrasement silencieux qui a déjà coûté un trait à Reda. La rejouer en
    // TRANSITOIRE afficherait « ton travail est en file » alors que rien n'est
    // en file : un message faux au moment où il s'affiche.
    let tx: IDBTransaction
    try {
      tx = this.db.transaction(noeuds === undefined ? ['strokes'] : ['strokes', 'meta'], 'readwrite')
    } catch (err) {
      console.warn('[encre] compaction impossible', err)
      this.perteConnexion('la base a refusé la compaction du chargement', true)
      return
    }
    const store = tx.objectStore('strokes')
    /**
     * LA MÊME RÈGLE QUE `flush` (garde T4 passe 5) : un `put` qui jette n'emporte
     * pas la compaction à MOITIÉ — c'était un commit sans le `delete` des clefs
     * hautes ni la table des nœuds, et les clefs ≥ `count` survivaient (n°36).
     *  - un objet NON CLONABLE (son instantané refuse le clonage) : REFUSÉ, sa
     *    clef VIDÉE (jamais un ancien occupant sous un id d'aujourd'hui), lui
     *    gardé en file pour l'écriture suivante, et dit ;
     *  - toute autre exception (la transaction elle-même, ou l'objet devenu
     *    impossible à vider) : la compaction ENTIÈRE est rendue et c'est FATAL,
     *    comme une transaction refusée (`perteConnexion`) — le disque garde son
     *    état d'avant, cohérent, et plus rien ne s'y écrit sous les ids neufs.
     */
    const rendre = (err: unknown): void => {
      console.warn('[encre] compaction abandonnée (une écriture a jeté)', err)
      try {
        tx.abort()
      } catch {
        // déjà finie
      }
      this.perteConnexion('la compaction du chargement n’a pas pu s’écrire', true)
    }
    for (let i = 0; i < count; i++) {
      const snap = snaps[i]!
      try {
        // Base restée en v1 parce qu'elle a REFUSÉ de monter (déjà annoncé) : la
        // clef de l'aplat est VIDÉE plutôt que laissée à un ancien occupant — les
        // clefs de la base égalent les ids de session, ou n'existent pas (n°36).
        if (snap !== null && exigeV2(snap) && v1) store.delete(i)
        else if (snap) store.put(snap)
        else if (refuseMarque !== null && (refuseMarque as Uint8Array)[i] === 1) store.delete(i)
      } catch (err) {
        if (snap === null || seClone(snap)) return rendre(err)
        refuser(i, err)
        try {
          store.delete(i)
        } catch (err2) {
          return rendre(err2)
        }
      }
    }
    try {
      store.delete(IDBKeyRange.lowerBound(count))
      if (noeuds !== undefined) tx.objectStore('meta').put(noeuds, 'noeuds')
    } catch (err) {
      return rendre(err)
    }
    if (refuses !== null) {
      const n = (refuses as number[]).length
      // Gardés en file pour la session — mais leur clef est VIDÉE (jamais un
      // ancien occupant sous un id d'aujourd'hui, n°36) : tant qu'une écriture
      // ne les a pas repris, ils sont ABSENTS du prochain chargement. Le dire
      // ainsi, pas « gardés en file » seul (garde T4 passe 6).
      this.lots.push(Uint32Array.from(refuses as number[]))
      console.warn(`[encre] compaction : ${n} objet(s) refusé(s) par la base — non enregistré(s), absent(s) au prochain chargement s’ils ne le sont pas d’ici là`)
      this.echecSignale = true
      this.onEchec?.(`${n} objet(s) non enregistré(s) — absent(s) au prochain chargement`)
    }
    // L'échec ASYNCHRONE (quota plein pendant la réécriture) était muet : même
    // conséquence que le jet synchrone ci-dessus, donc même verdict FATAL.
    // `addEventListener`, jamais `tx.onabort =` (voir `flush`).
    const echec = (): void => {
      console.warn('[encre] compaction abandonnée par la base', tx.error)
      this.perteConnexion('la base a abandonné la compaction du chargement', true)
    }
    tx.addEventListener('abort', echec)
    tx.addEventListener('error', echec)
  }

  /**
   * LE DÉBOUNCE A UN PLAFOND, ET SANS LUI IL N'EN AVAIT AUCUN.
   *
   * ⚠️ UN DÉBOUNCE PUR REPOUSSE À L'INFINI. Chaque marque relançait les 800 ms :
   * une salve régulière plus rapide que ça — vingt `style.definir` espacés de
   * 300 ms, ce qu'un agent fait sans y penser en réglant un kit — repoussait
   * l'écriture indéfiniment, ET AVEC ELLE les traits que la MAIN venait de
   * poser, qui attendent dans la même file. Le pilotage pouvait donc retarder
   * la sauvegarde du dessin de Reda aussi longtemps qu'il parlait, sans qu'un
   * seul indicateur ne le dise. C'est la leçon n°36 par un chemin nouveau : le
   * document et son disque divergent, et rien ne l'annonce.
   *
   * `ATTENTE_MAX_MS` est le pire délai qu'on accepte entre une marque et son
   * écriture. Cinq secondes : six fois le débounce, assez pour que la salve la
   * plus dense n'écrive pas à chaque frappe, très en deçà du temps qu'il faut à
   * quelqu'un pour fermer un onglet — et la fermeture propre, elle, passe par
   * `flushNow`, qui ne dépend pas de ce chiffre.
   *
   * ⚠️ AU-DELÀ DU PLAFOND ON NE FLUSHE PAS ICI : ON CESSE DE REPOUSSER. Appeler
   * `flush()` depuis `schedule()` mettrait une transaction IndexedDB dans la
   * tâche de l'appelant, et `schedule` est appelé par une vingtaine de sites
   * dont certains touchent au relâché du pinceau — exactement ce que le
   * débounce existe pour tenir hors du chemin chaud. Le minuteur déjà armé fait
   * le travail : l'écriture a donc lieu au plus tard `ATTENTE_MAX_MS + 800` ms
   * après la première marque, et jamais dans une tâche qu'on n'a pas choisie.
   */
  private schedule(): void {
    const now = performance.now()
    if (this.timer === null) {
      this.premiereMarque = now
    } else if (now - this.premiereMarque >= ATTENTE_MAX_MS) {
      // Le minuteur en cours arrive à échéance : on le laisse écrire.
      return
    } else {
      clearTimeout(this.timer)
    }
    this.timer = setTimeout(() => {
      this.timer = null
      this.premiereMarque = 0
      this.flush()
    }, 800)
  }

  /**
   * ÉCRIT TOUT DE SUITE, et rend la main quand le disque a confirmé (T4).
   *
   * C'EST LE PIÈGE DE LA TRANCHE. L'écriture est débouncée de 800 ms — c'est ce
   * qui la tient hors du chemin chaud — donc, à l'instant où l'on quitte un
   * document, les 800 dernières millisecondes de dessin ne sont PAS sur le
   * disque : elles vivent dans `dirty` et dans un `setTimeout` qu'on s'apprête à
   * rendre inatteignable en fermant la base. Un trait posé juste avant une
   * bascule disparaîtrait, en silence, exactement comme la leçon n°36.
   *
   * La promesse attendue par `close()` est ATTENDUE, pas supposée : la
   * transaction est réputée terminée à son événement `complete`, et c'est lui
   * qu'on attend. `db.close()` laisse bien finir les transactions en cours (le
   * spec le garantit), mais « ça finira » et « c'est fini » ne sont pas la même
   * affirmation quand la suite consiste à ouvrir une AUTRE base.
   */
  /** `passe` (interne) : le rang du passage dans la boucle de `flushNow` — cf.
   * `chaine` (garde T4 passe 7 : progrès ET plafond). */
  flushNow(passe = 0): Promise<void> {
    // UNE MONTÉE EN VOL (T2) : `db` est nul le temps de l'aller-retour, et le
    // garde ci-dessous y lirait une panne. On l'attend, puis on écrit — elle se
    // règle toujours vite, BLOQUÉE comprise (`monterVersion`) : on n'attend
    // jamais la fenêtre qui bloque, seulement la réponse du navigateur.
    if (this.montee !== null) return this.montee.then(() => this.flushNow(passe))
    // UNE ÉCRITURE EN TRANCHES EN VOL. Encore des tranches à partir : elle est
    // rendue et TOUT repart d'un bloc ci-dessous (garde T4 passe 3 : l'attendre,
    // c'était figer la bascule de Galerie ~10 s à 100 000 objets, sans
    // indicateur ; d'un bloc, ~560 ms). Toutes parties, elle attend son
    // `complete` : on l'attend (« écrit » ne vaut qu'une fois elle commitée).
    if (this.volActif() !== null) this.interrompreVol()
    else if (this.vol !== null) return this.vol.fin.then(() => this.flushNow(passe))
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    // L'attente repart de zéro : ce qui suivra est une nouvelle salve.
    this.premiereMarque = 0
    /**
     * ⚠️ LA PERTE SILENCIEUSE DE LA BASCULE (réserve 2 de la garde). Sous
     * connexion perdue, `flush` rend `null` exactement comme s'il n'y avait rien
     * à écrire — et l'appelant enchaîne `close()` puis `init(autre)`, qui VIDE
     * `dirty` et les onze marques. Jusqu'à 800 ms d'encre et la pose de la
     * caméra disparaissent alors sans un mot, juste après un bandeau qui venait
     * de promettre « ton travail est en file ». On ne peut plus les écrire ;
     * on peut au moins ne pas mentir sur leur sort.
     */
    if (this.db === null && !this.rienAEcrire()) {
      this.annoncerPanne('des écritures en attente n’ont pas pu être enregistrées avant la bascule')
    }
    // D'UN BLOC, jamais en tranches (garde T4 passe 2) : une écriture en tranches
    // pouvait être rendue en cours de route, et la promesse résolvait sur son
    // `abort` comme sur un succès — l'appelant fermait la base, `init` vidait la
    // file, et le dernier remplissage partait avec. Une écriture d'un bloc ne
    // s'interrompt pas ; son prix (≤ ~5,6 µs par objet, une fois) est payé au
    // moment d'une bascule de document, pas sous la pointe.
    // LE PROGRÈS de ce passage se mesure contre son départ (cf. `chaine`)
    const ecritsAvant = this.traitsEcrits + this.metasEcrites
    const resteAvant = this.resteEcrivable().n
    const tx = this.flush(true)
    // LA MONTÉE A PU PARTIR PENDANT CE FLUSH (T2) : il a retenu un aplat face à
    // une base v1. « Écrit » ne vaut qu'une fois la montée faite et l'aplat
    // parti — sinon une bascule fermerait la base avec l'aplat encore en file.
    // (Relu APRÈS `flush` : le compilateur garde le rétrécissement du garde
    // d'entrée, alors que `flush` a pu écrire le champ entre-temps.)
    const montee = this.montee as Promise<void> | null
    // DES OBJETS REFUSÉS ENCORE EN FILE au moment où l'on rend la main (une
    // bascule va fermer la base, `init` videra la file) : ils ne seront pas
    // enregistrés, et c'est dit À CE MOMENT-LÀ (garde T4 passe 5, n°36).
    const direRefusRestants = (): void => {
      const n = this.refusObjets.size
      if (n === 0) return
      console.warn(`[encre] ${n} objet(s) refusé(s) par la base restent NON enregistrés`)
      this.echecSignale = true
      this.onEchec?.(`${n} objet(s) refusé(s) par la base n’ont pas été enregistrés`)
    }
    const puis = (): Promise<void> => {
      direRefusRestants()
      // une montée partie pendant ce passage : le passage suivant, pas un neuf
      return montee === null ? Promise.resolve() : montee.then(() => (passe < FLUSHNOW_PASSES - 1 ? this.flushNow(passe + 1) : undefined))
    }
    if (tx === null) return puis()
    /** La fin d'UNE transaction (succès, refus ou annulation). */
    const fin = (t: IDBTransaction): Promise<void> =>
      new Promise<void>((resolve) => {
        t.addEventListener('complete', () => resolve())
        // Un échec d'écriture ne bloque pas la bascule : il se voit, il ne se
        // pend pas. L'appelant a déjà pris sa copie .encre — c'est elle le filet,
        // pas cette promesse.
        t.addEventListener('error', () => {
          console.warn('[encre] écriture finale refusée par la base', t.error)
          resolve()
        })
        t.addEventListener('abort', () => resolve())
      })
    /**
     * LA FIN DE LA CHAÎNE, pas de la première (garde T4 passe 6) : après un refus
     * sur un moteur strict, la suite part dans une transaction NEUVE, ouverte
     * pendant celle-ci (`flush`, branche « inactive ») — `txEnVol` la désigne.
     * Puis, tant qu'il reste en file un objet HORS des refusés (marqué pendant
     * la chaîne), on réécrit : chaque passage consomme sa file, la boucle se
     * termine ; les refusés seuls ne la prolongent jamais.
     */
    const chaine = async (t: IDBTransaction): Promise<void> => {
      await fin(t)
      for (let suivante = this.txEnVol; suivante !== null && suivante !== t; suivante = this.txEnVol) {
        t = suivante
        await fin(t)
      }
      // PROGRÈS ET PLAFOND (garde T4 passe 7) : un passage de plus SEULEMENT si
      // celui-ci a écrit (un objet ou une méta) ET si ce qui reste a changé, et
      // au plus `FLUSHNOW_PASSES` passages. Sinon on résout, et l'on DIT ce qui
      // reste — jamais une bascule de Galerie suspendue à une file qui ne part
      // pas (une base tenue en v1 qui retient ses aplats à chaque écriture).
      const reste = this.resteEcrivable()
      if (reste.n > 0) {
        const progres = this.traitsEcrits + this.metasEcrites > ecritsAvant && reste.n !== resteAvant
        if (progres && passe < FLUSHNOW_PASSES - 1) return this.flushNow(passe + 1)
        console.warn(`[encre] écriture finale : ${reste.n} écriture(s) encore en file n’ont pas pu partir`)
        this.echecSignale = true
        this.onEchec?.(`${reste.n} écriture(s) en file n’ont pas pu être enregistrées`)
      }
      if (reste.retenus > 0) {
        console.warn(`[encre] ${reste.retenus} objet(s) (aplats, images, traits doux) attendent une base à jour — NON enregistrés`)
        this.echecSignale = true
        this.onEchec?.(`${reste.retenus} objet(s) attendent une base à jour et n’ont pas été enregistrés`)
      }
    }
    return chaine(tx).then(puis)
  }

  /**
   * CE QUI RESTE EN FILE ET PEUT PARTIR — la condition de reprise de `flushNow`.
   * N'y comptent ni les refusés (sauf modifiés depuis), ni les objets qu'une base
   * restée en v1 après une montée REFUSÉE retient à chaque écriture (`exigeV2`) :
   * ceux-là, comptés à part (`retenus`), ne partiront pas, et le compter comme
   * « à écrire » bouclait la bascule sans fin (garde T4 passe 7).
   */
  private resteEcrivable(): { n: number; retenus: number } {
    if (this.db === null || !this.enabled) return { n: 0, retenus: 0 }
    const bloques = this.monteeRefusee && this.db.version < DB_VERSION_GENRES
    let n = 0
    let retenus = 0
    const compter = (id: number): void => {
      if (this.refusObjets.has(id) && !this.refusModifies.has(id)) return
      if (bloques) {
        let snap: SavedStroke | null = null
        try {
          snap = this.snapshot(id)
        } catch {
          return
        }
        if (snap !== null && exigeV2(snap)) {
          retenus++
          return
        }
      }
      n++
    }
    for (const id of this.dirty) compter(id)
    for (const l of this.lots) for (let i = 0; i < l.length; i++) compter(l[i]!)
    const metas =
      !!this.cameraDirty || !!this.layersDirty || !!this.groupsDirty || !!this.backgroundDirty || !!this.bookmarksDirty ||
      this.guidesSale || this.texteSale || this.grainSale || this.metaApiDirty.size > 0 || !!this.noeudsDirty
    if (metas && this.refusMetas.size === 0) n++
    return { n, retenus }
  }

  /**
   * ÉCRIRE AVANT DE PARTIR (revue du 28/09) : `visibilitychange` → caché et
   * `pagehide` appellent ceci. Ni promesse ni annonce : la page s'en va peut-être,
   * et une panne déjà constatée a son propre bandeau. `commit()` demande au
   * navigateur de ne pas attendre la fin de la tâche pour valider la transaction.
   *
   * Rend la transaction lancée — ou, sans rien de neuf à écrire, celle de
   * `flush` qui vole encore (`txEnVol`) —, `null` s'il n'y a RIEN à écrire ni
   * en vol, `false` si des écritures attendent sans avoir pu partir (écriture
   * coupée, base fermée, transaction refusée). La perte de l'affichage (A30)
   * annonce le sort du dessin sur ce retour : un `null` unique confondait « rien
   * à écrire », « pas encore gravé » et « plus de base », et aurait fait dire
   * « enregistré » à tort. Les transactions `readwrite` de même portée sont
   * sérialisées : une neuve ne répond qu'après celle qui volait.
   */
  ecrireMaintenant(): IDBTransaction | null | false {
    if (!this.enabled || this.db === null) return this.rienAEcrire() ? this.txEnVol : false
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    this.premiereMarque = 0
    // Une écriture en tranches en vol ne finirait pas si la page s'en va (ses
    // tranches attendent un `onsuccess`) : elle est rendue, et TOUT repart ici,
    // d'un bloc, avec le reste.
    this.interrompreVol()
    return this.flush(true) ?? (this.rienAEcrire() ? this.txEnVol : false)
  }

  /**
   * Ferme la base (T4) — après `flushNow`, jamais à sa place. Une écriture
   * programmée qui survivrait à la fermeture irait chercher une base qui n'est
   * plus là : on désarme le minuteur ici aussi, c'est la sortie de cet état
   * transitoire-là (leçon n°49).
   */
  close(): void {
    // Après `flushNow` le vol est fini ; sinon il est rendu — ses tranches liraient
    // le document SUIVANT pour l'écrire dans cette base.
    this.interrompreVol()
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    // Le jeton AVANT la fermeture : une réouverture demandée juste avant ce
    // `close` ne doit pas s'installer après lui (11A-1, panne b).
    this.generation++
    this.db?.close()
    this.db = null
  }

  /**
   * LES DOUZE FILES SONT-ELLES VIDES ? L'early-out de `flush`, EXTRAIT (réserve
   * 2 de la garde) — parce que `flushNow` a besoin de poser la même question
   * SANS lancer d'écriture : `flush` rend `null` aussi bien pour « rien à
   * écrire » que pour « plus de base », et ces deux `null`-là ne veulent pas
   * dire la même chose à l'instant d'une bascule de document.
   */
  private rienAEcrire(): boolean {
    return (
      !this.dirty.size &&
      this.lots.length === 0 &&
      !this.cameraDirty &&
      !this.layersDirty &&
      !this.groupsDirty &&
      !this.backgroundDirty &&
      !this.bookmarksDirty &&
      // `guidesSale` / `texteSale` et non la valeur : elle peut légitimement
      // être `null` (« efface la clef »), et un garde qui teste la valeur
      // laisserait cette écriture-là dormir. Trouvé au banc — les réglages
      // n'atteignaient le disque QUE lorsqu'autre chose était sale par
      // hasard, ce qui est le pire des symptômes : intermittent.
      !this.guidesSale &&
      !this.texteSale &&
      !this.grainSale &&
      this.metaApiDirty.size === 0
    )
  }

  /**
   * Rend la transaction lancée (ou `null` : rien à écrire), pour que
   * `flushNow` puisse en attendre la fin. Le chemin débouncé l'ignore.
   *
   * `commitDemande` (`ecrireMaintenant`) : ne PAS commiter tout de suite si la
   * table des nœuds est en cours de fusion (`lu.onsuccess` n'a pas encore
   * répondu) — un `commit()` prématuré passe la transaction en `committing`,
   * et le `put` qui suit jetterait `TransactionInactiveError` : les traits
   * partiraient SANS leur table, un `nd` orphelin au rechargement (T5a, B28,
   * en pire). Au pire, la page meurt avant l'aller-retour IndexedDB : la
   * transaction entière avorte, jamais un disque désaccordé.
   */
  private flush(commitDemande = false): IDBTransaction | null {
    // `enabled` ici aussi (revue du 28/09) : c'est le SEUL passage vers le disque,
    // donc la garde qui couvre les chemins d'écriture qu'on aurait oubliés.
    if (!this.db || !this.enabled || this.rienAEcrire()) return null
    // LA SÉRIE APPARTIENT À UNE ÉCRITURE (garde T4 passe 8) : remise à 0 à
    // l'entrée de chaque écriture de PREMIER niveau ; ne cumule que dans une
    // chaîne `reprendreTout`. Sinon quatre écritures du seul refusé (on retouche
    // l'objet empoisonné) menaient au plafond, et l'écriture suivante — traits
    // écrivables et métas compris — s'arrêtait à son premier refus.
    if (!this.enReprise) this.reprisesSerie = 0
    // UNE ÉCRITURE EN TRANCHES EN VOL : celle-ci partira à sa fin (`Vol.suite`).
    // `commitDemande` ne passe pas ici avec un vol actif (`ecrireMaintenant` l'a
    // rendu, `flushNow` a attendu sa fin) ; un vol dont toutes les tranches sont
    // parties ne retient rien.
    if (!commitDemande && this.volActif() !== null) {
      this.vol!.suite = true
      return null
    }
    /**
     * ⚠️ `db.transaction()` JETTE EN SYNCHRONE (`InvalidStateError`) quand la
     * connexion a été fermée sans nous — et on est ici dans un `setTimeout`,
     * c'est-à-dire sans aucun appelant pour rattraper. Avant ce garde :
     * exception non rattrapée, puis le trait suivant reprogramme et rejette de
     * nouveau, indéfiniment, sans qu'un mot n'atteigne l'utilisateur (11A-1,
     * panne b). RIEN n'a encore été vidé à cet instant : la file entière est
     * intacte, et c'est ce qui rend la reprise gratuite.
     */
    let tx: IDBTransaction
    try {
      tx = this.db.transaction(['strokes', 'meta'], 'readwrite')
    } catch (err) {
      console.warn('[encre] transaction impossible', err)
      this.perteConnexion('la base a refusé d’ouvrir une transaction', false)
      return null
    }
    // APRÈS la transaction, jamais avant : dater une écriture qui n'a même pas
    // pu commencer ferait mentir la Galerie sur l'âge du document.
    this.lastWriteAt = Date.now()
    const store = tx.objectStore('strokes')
    // LE LOT de cette transaction : ses objets s'y inscrivent au fil des `put`,
    // ses MÉTAS à la dernière tranche (`prendreMetas`) — l'instantané à T (cf.
    // `Vol`). D'ici là, elles restent dans leurs files.
    const lot: Lot = {
      repris: false,
      base: this.base,
      ids: [],
      camera: null,
      layers: null,
      groups: null,
      background: null,
      bookmarks: null,
      metaApi: new Map(),
      guides: null,
      guidesSale: false,
      texte: null,
      texteSale: false,
      grain: null,
      grainSale: false,
      noeuds: null,
    }
    // UN APLAT NE PART JAMAIS VERS UNE BASE V1 (T2), NI UN TRAIT À CANAL
    // D'OPACITÉ (D2, `exigeV2`) : il reste en file, la montée part, et la file
    // reprend à son retour (`monterVersion`). Le trait ordinaire, lui, n'attend
    // personne — une base qui n'a jamais vu l'un ou l'autre ne voit rien changer.
    const v1 = this.db.version < DB_VERSION_GENRES
    let retenus: number[] | null = null
    // LA FILE de cette écriture : `dirty`, puis les lots, vidés SYNCHRONEMENT —
    // ce qui est marqué ensuite appartient au vol (`enfiler`) ou à l'écriture
    // suivante. DÉDOUBLONNÉE dès qu'il y a des lots (garde T4 passe 2) : un
    // remplissage, son ⌘Z et son ⇧⌘Z en moins de 800 ms faisaient trois `put` par
    // objet — et le marqueur d'attente passait à 0 au premier, l'objet n'était
    // plus reconnu comme en file. `dirty` seul est un `Set`, déjà sans doublon :
    // l'écriture ordinaire (quelques traits) n'alloue pas le marqueur.
    let total = this.dirty.size
    for (const l of this.lots) total += l.length
    const file = new Uint32Array(Math.max(total, 1))
    let longueur = 0
    let enAttente: Uint8Array | null = null
    if (this.lots.length === 0) {
      for (const id of this.dirty) file[longueur++] = id
    } else {
      let max = 0
      for (const id of this.dirty) if (id > max) max = id
      for (const l of this.lots) for (let i = 0; i < l.length; i++) if (l[i]! > max) max = l[i]!
      enAttente = new Uint8Array(max + 1)
      for (const id of this.dirty) {
        enAttente[id] = 1
        file[longueur++] = id
      }
      for (const l of this.lots) {
        for (let i = 0; i < l.length; i++) {
          const id = l[i]!
          if (enAttente[id] === 1) continue
          enAttente[id] = 1
          file[longueur++] = id
        }
      }
    }
    this.dirty.clear()
    this.lots.length = 0
    let resoudre: () => void = () => {}
    /** Les objets refusés de ce vol (cf. `refusObjets`), rendus à `dirty` à la
     * dernière tranche — un vol rendu renvoie de toute façon toute sa file. */
    let refuses: number[] | null = null
    /** Les refus NEUFS de cette écriture (dits une fois, `direRefus`). */
    let refusNeufs = 0
    /** La transaction a été rendue (filet, base) : aucune suite ne repart. */
    let rendu = false
    const vol: Vol = {
      tx, lot, file, longueur, curseur: 0, enAttente, debut: performance.now(), suite: false, suiteEnAttente: false,
      fin: new Promise<void>((r) => (resoudre = r)),
    }
    /**
     * UNE TRANCHE (cf. `Vol`) : ≤ `TRANCHE_MS` de `put`, la suivante lancée par le
     * `onsuccess` du dernier — TOUT d'un bloc sous `commitDemande`, ou quand le
     * vol a dépassé `VOL_MAX_MS` (il se termine toujours). La dernière prend les
     * métas.
     */
    const tranche = (): void => {
      // Un document a remplacé celui du lot (ses tranches liraient l'autre), ou
      // l'écriture a été coupée entre deux tranches (lecture seule, semis) :
      // rien de plus ne part. Le vol se referme sur l'`abort`.
      if (lot.base !== this.base || !this.enabled) {
        // Coupée (lecture seule, semis) : ce n'est pas un refus de la base, et
        // `reprendre` ne doit pas l'annoncer comme tel (garde T4 passe 3). Un
        // document remplacé, lui, garde son avertissement : son lot est perdu.
        if (lot.base === this.base && !lot.repris) {
          lot.repris = true
          this.traitsEcrits -= lot.ids.length
        }
        try {
          tx.abort()
        } catch {
          // déjà finie
        }
        return
      }
      vol.suiteEnAttente = false
      const fin = commitDemande || performance.now() - vol.debut >= VOL_MAX_MS ? Infinity : performance.now() + TRANCHE_MS
      let dernier: IDBRequest | null = null
      /** Un objet vient d'être refusé dans CETTE tâche (cf. plus bas). */
      let refusIci = false
      while (vol.curseur < vol.longueur) {
        const id = vol.file[vol.curseur++]!
        if (vol.enAttente !== null) vol.enAttente[id] = 0
        let snap: SavedStroke | null = null
        try {
          snap = this.snapshot(id)
          // un objet qui n'existe plus n'a plus de refus à porter
          if (snap === null && this.refusObjets.size > 0) this.refusObjets.delete(id)
          if (snap) {
            if (v1 && exigeV2(snap)) {
              ;(retenus ??= []).push(id)
              continue
            }
            if (this.refusModifies.size > 0) this.refusModifies.delete(id)
            dernier = store.put(snap)
            this.traitsEcrits++
            this.reprisesSerie = 0
            lot.ids.push(id)
            if (this.refusObjets.size > 0) this.refusObjets.delete(id)
          }
        } catch (err) {
          // CET objet refusé — sauf si l'erreur n'est pas la sienne : son
          // instantané se clone (l'erreur vient de la transaction : la tranche
          // s'arrête, le filet de `trancheGardee` prend le relais, rien n'est
          // imputé à personne).
          if (snap !== null && seClone(snap)) throw err
          ;(refuses ??= []).push(id)
          if (this.refuserObjet(id, err)) refusNeufs++
          // LA TRANCHE S'ARRÊTE ICI (garde T4 passe 5) : selon le spec, le
          // clonage d'un `put` met la transaction INACTIVE, et une erreur de
          // clonage peut l'y LAISSER pour le reste de la tâche — chaque `put`
          // suivant jetterait `TransactionInactiveError`, innocent, et le filet
          // annulerait tout. Chromium la rend active (mesuré) ; WebKit n'a pas pu
          // être joué. La suite repart dans une tâche où la transaction est de
          // nouveau active : le `onsuccess` d'une requête (ci-dessous).
          refusIci = true
          break
        }
        // L'échéance À CHAQUE objet (garde T4 passe 3) : un lot de gros traits
        // (des milliers de points chacun) passait les 4 ms entre deux relevés
        // pris tous les seize objets.
        if (dernier !== null && performance.now() >= fin) break
      }
      // Après un refus sans requête réussie dans cette tâche : une requête
      // anodine sert de point d'accroche (`count` d'une clef), si la transaction
      // l'accepte encore.
      if (refusIci && dernier === null) {
        /**
         * UNE TRANCHE COUPÉE PAR UN REFUS SANS AUCUN `put` RÉUSSI : un pas de la
         * série (`reprisesSerie`, remis à 0 par chaque `put` réussi). PLAFOND DUR,
         * pour TOUT moteur (garde T4 passes 7-8) : au-delà de `REPRISES_MAX`, la
         * série s'arrête — le reste attend une marque, et c'est DIT. Sans lui, un
         * refus systématique faisait, sous Chromium, une tranche accrochée à
         * `count(0)` par objet (100 000 tranches) ; sous un moteur strict, une
         * reprise par objet.
         */
        const auPlafond = ++this.reprisesSerie > REPRISES_MAX
        let accroche = false
        if (!auPlafond) {
          try {
            dernier = store.count(0)
            accroche = true
          } catch {
            // INACTIVE pour le reste de la tâche (moteur strict) : cf. ci-dessous
          }
        }
        if (!accroche) {
          // Plus rien ne s'accroche à cette transaction (plafond atteint, ou
          // transaction INACTIVE — moteur strict), qui se commitera avec ce
          // qu'elle porte déjà. Hors plafond, la suite part dans une transaction
          // NEUVE, TOUT DE SUITE (garde T4 passe 6 — jamais un minuteur :
          // `flushNow` et le `pagehide` n'attendaient que la première), sur le
          // reste PRIVÉ des refusés connus, ITÉRÉE par `reprendreTout` ; les
          // refusés repartent en `lots` APRÈS elle, sans relance (n°33).
          vol.suiteEnAttente = false
          const reste = vol.file.slice(vol.curseur, vol.longueur)
          vol.curseur = vol.longueur
          if (this.vol === vol) this.vol = null
          if (retenus !== null) {
            for (const id of retenus) this.dirty.add(id)
            this.monterVersion()
          }
          this.direRefus(refusNeufs)
          const aCote = this.mettreRefusDeCote(refuses)
          refuses = null
          for (const id of reste) if (!this.refusObjets.has(id) || this.refusModifies.has(id)) this.dirty.add(id)
          if (auPlafond) {
            this.reprisesSerie = 0
            const n = this.dirty.size
            console.warn(`[encre] écriture interrompue : ${aCote.length} objet(s) refusé(s) en série — ${n} objet(s) attendent la prochaine modification`)
            this.echecSignale = true
            this.onEchec?.(`écriture interrompue : ${aCote.length} objet(s) refusé(s) en série — le reste attend la prochaine modification`)
          } else this.reprendreTout(commitDemande)
          if (aCote.length > 0) this.lots.push(Uint32Array.from(aCote))
          return
        }
      }
      // Après un refus, même au bout de la file, la suite — les métas de la
      // dernière tranche comprises — attend une tâche où la transaction est active.
      if (vol.curseur < vol.longueur || refusIci) {
        // La suite attend : les objets encore à écrire sont ceux qu'une marque
        // doit savoir reconnaître (`enfiler`).
        if (vol.enAttente === null) {
          let max = 0
          for (let i = vol.curseur; i < vol.longueur; i++) if (vol.file[i]! > max) max = vol.file[i]!
          vol.enAttente = new Uint8Array(max + 1)
          for (let i = vol.curseur; i < vol.longueur; i++) vol.enAttente[vol.file[i]!] = 1
        }
        vol.suiteEnAttente = vol.curseur >= vol.longueur
        // `commitDemande` ne pose pas `this.vol` : sa suite est gardée par `rendu`
        dernier!.onsuccess = () => {
          if (!rendu && (commitDemande || this.vol === vol)) trancheGardee()
        }
        return
      }
      if (retenus !== null) {
        for (const id of retenus) this.dirty.add(id)
        this.monterVersion()
      }
      // les REFUSÉS restent en file : réessayés à l'écriture suivante, sans
      // relance d'eux-mêmes (la marque suivante, ou le départ de la page), et en
      // FIN de sa file (`lots` suit `dirty`) — derrière une requête réussie ; dits
      // UNE fois pour toute l'écriture
      if (refuses !== null) this.lots.push(Uint32Array.from(refuses))
      this.direRefus(refusNeufs)
      // LA DERNIÈRE TRANCHE : les métas partent avec elle, dans la même tâche
      // fin de l'écriture : la série s'achève avec elle
      this.reprisesSerie = 0
      if (this.prendreMetas(tx, lot, commitDemande)) return
      if (commitDemande) tx.commit()
    }
    /**
     * LE FILET : une exception qui n'est imputable à AUCUN enregistrement (la
     * transaction elle-même — `TransactionInactiveError`, `InvalidStateError` —,
     * ou un instantané propre dont le `put` jette). Les refus d'objets et de métas
     * ne passent plus ici (isolés à la source). Rien n'est écarté : la
     * transaction est rendue et TOUTE la file repart dans `lots`, les métas déjà
     * prises aussi ; c'est DIT (bandeau) ; aucune relance d'elle-même — la marque
     * suivante, ou le départ de la page, réessaie (n°33). L'exception remonte
     * (leçon n°189).
     */
    const trancheGardee = (): void => {
      try {
        tranche()
      } catch (err) {
        rendu = true
        if (this.vol === vol) this.vol = null
        lot.repris = true
        this.traitsEcrits -= lot.ids.length
        if (lot.base === this.base) {
          this.lots.push(vol.file.slice(0, vol.longueur))
          this.restaurerMetas(lot)
          this.echecSignale = true
          this.onEchec?.(`une écriture a échoué (${err instanceof Error ? err.name : String(err)}) — rien n’est perdu, elle repartira à la prochaine modification`)
        }
        try {
          tx.abort()
        } catch {
          // déjà finie
        }
        throw err
      }
    }
    if (!commitDemande) this.vol = vol
    const finVol = (ev: Event): void => {
      if (ev.type === 'abort') rendu = true
      if (this.vol === vol) {
        this.vol = null
        // Rendue par la base (pas par `interrompreVol`) : TOUTE la file repart
        // (garde T4 passe 3) — pas seulement les objets jamais partis : les
        // RETENUS (un aplat face à une base v1) ont été consommés par le curseur
        // sans entrer dans `lot.ids`, et ne rejoignent `dirty` qu'à la dernière
        // tranche. Le dédoublonnage de la constitution absorbe la redite avec
        // ceux que `reprendre` remet en file.
        // Toujours, même file consommée (garde T4 passe 7) : pendant
        // `suiteEnAttente`, refusés et retenus n'ont pas encore rejoint les files.
        if (ev.type === 'abort' && lot.base === this.base) this.lots.push(vol.file.slice(0, vol.longueur))
        // L'écriture demandée pendant le vol — après un SUCCÈS seulement : après
        // un refus, la reprise débouncée de `reprendre` suffit (jamais de boucle
        // de reprise immédiate sur une base qui refuse).
        if (vol.suite && ev.type === 'complete') this.flush()
      }
      resoudre()
    }
    tx.addEventListener('complete', finVol)
    tx.addEventListener('abort', finVol)
    /**
     * ⚠️ `addEventListener` et JAMAIS `tx.onabort = …` : `flushNow()` écrit
     * `tx.oncomplete`/`tx.onerror`/`tx.onabort` sur cette même transaction, et
     * une affectation ici écraserait — ou serait écrasée par — la sienne. Les
     * deux mécanismes doivent coexister : le sien résout une promesse, celui-ci
     * répare l'état. Le filet est donc posé sur les DEUX sorties d'échec, parce
     * qu'elles sont distinctes : `error` est une requête refusée (quota), `abort`
     * est la transaction entière rendue.
     */
    tx.addEventListener('abort', () => this.reprendre(lot, 'abort'))
    tx.addEventListener('error', () => this.reprendre(lot, 'error'))
    // LE RETOUR DU CALME — et il est gardé par `echecSignale`, sinon chaque
    // écriture ordinaire de la session appellerait un rappel qui n'a rien à
    // démentir.
    tx.addEventListener('complete', () => {
      this.echecsConsecutifs = 0
      // un refus encore en file : le bandeau ne se lève pas, il resterait faux
      if (!this.echecSignale || this.refusObjets.size > 0 || this.refusMetas.size > 0) return
      this.echecSignale = false
      this.onReprise?.()
    })
    // `abort` suit toujours `error` (aucun `preventDefault` ici) : deux sorties
    // suffisent. Le garde d'identité : une transaction plus récente a pris la place.
    this.txEnVol = tx
    const repondu = () => {
      if (this.txEnVol === tx) this.txEnVol = null
    }
    tx.addEventListener('complete', repondu)
    tx.addEventListener('abort', repondu)
    trancheGardee()
    return tx
  }

  /**
   * UN OBJET REFUSÉ (cf. `refusObjets`) : gardé en file par l'appelant. Nommé à la
   * console pour les trois premiers d'une écriture ; le bandeau, lui, parle UNE
   * fois par écriture (`direRefus`, garde T4 passe 5 — un `onEchec` par objet,
   * c'était cent mille à cent mille objets). Rend `true` si le refus est NEUF.
   */
  private refuserObjet(id: number, err: unknown): boolean {
    if (this.refusObjets.has(id)) return false
    this.refusObjets.add(id)
    this.objetsRefuses++
    if (this.refusNommes < 3) {
      this.refusNommes++
      console.warn(`[encre] objet #${id} : son enregistrement est refusé (${err instanceof Error ? err.name : String(err)}) — gardé en file, réessayé à la prochaine écriture ; les autres partent`)
    }
    return true
  }
  private refusNommes = 0

  /**
   * LA REPRISE IMMÉDIATE (moteur strict, cf. `flush`), ITÉRÉE et non imbriquée :
   * une reprise demandée PENDANT la boucle (le `flush` qu'elle lance retombe sur
   * un refus) la fait tourner une fois de plus ; le plafond est
   * `reprisesSerie`. `commitDemande` est celui de l'écriture qui s'arrête : une
   * écriture de fond reprend EN TRANCHES (jamais ~560 ms d'un bloc sous la
   * pointe), une sortie de page ou une bascule d'un bloc.
   */
  private reprendreTout(commitDemande: boolean): void {
    if (this.enReprise) {
      this.repriseDemandee = true
      return
    }
    this.enReprise = true
    try {
      do {
        this.repriseDemandee = false
        this.flush(commitDemande)
      } while (this.repriseDemandee)
    } finally {
      this.enReprise = false
    }
  }

  /**
   * LES REFUSÉS MIS DE CÔTÉ avant une transaction neuve immédiate (moteur strict,
   * cf. `flush`) : ceux de l'écriture qui s'arrête, et tous ceux qui attendent
   * déjà dans `dirty` et `lots` — retirés des files, rendus par l'appelant APRÈS
   * la transaction neuve. Sans quoi elle retomberait sur eux, et ainsi de suite.
   */
  private mettreRefusDeCote(ceux: readonly number[] | null): number[] {
    const out = ceux === null ? [] : [...ceux]
    if (this.refusObjets.size === 0) return out
    // un refusé MODIFIÉ depuis son refus reste en file : il est retenté une fois
    const aCote = (id: number): boolean => this.refusObjets.has(id) && !this.refusModifies.has(id)
    for (const id of this.dirty) {
      if (aCote(id)) {
        this.dirty.delete(id)
        out.push(id)
      }
    }
    for (let k = 0; k < this.lots.length; k++) {
      const l = this.lots[k]!
      let garde = 0
      for (let i = 0; i < l.length; i++) if (!aCote(l[i]!)) garde++
      if (garde === l.length) continue
      const neuf = new Uint32Array(garde)
      let n = 0
      for (let i = 0; i < l.length; i++) {
        const id = l[i]!
        if (aCote(id)) out.push(id)
        else neuf[n++] = id
      }
      this.lots[k] = neuf
    }
    return out
  }

  /** Les refus neufs d'une écriture, dits UNE fois (console, bandeau — n°36, n°64 :
   * une perte, même provisoire, ne se tait pas). */
  private direRefus(neufs: number): void {
    this.refusNommes = 0
    if (neufs === 0) return
    console.warn(`[encre] ${neufs} objet(s) refusé(s) par la base dans cette écriture — gardé(s) en file`)
    this.echecSignale = true
    this.onEchec?.(`${neufs} objet(s) n’ont pas pu être enregistrés — le reste l’est ; ils sont gardés en file`)
  }

  /** UNE MÉTA REFUSÉE : même règle que `refuserObjet` — elle reste dans sa file
   * (son champ n'est pas vidé), dite une fois, et les autres écritures partent. */
  private refuserMeta(cle: string, err: unknown): void {
    if (this.refusMetas.has(cle)) return
    this.refusMetas.add(cle)
    const nom = err instanceof Error ? err.name : String(err)
    console.warn(`[encre] la donnée « ${cle} » du document est refusée par la base (${nom}) — gardée en file, réessayée à la prochaine écriture ; le dessin, lui, part`)
    this.echecSignale = true
    this.onEchec?.(`la donnée « ${cle} » du document n’a pas pu être enregistrée (${nom}) — le dessin l’est ; elle est gardée en file`)
  }

  /** Une écriture de méta ISOLÉE : `true` si elle est partie (sa file peut se
   * vider), `false` si elle a jeté (refusée, cf. `refuserMeta`). */
  private ecrireMeta(cle: string, ecrire: () => void): boolean {
    try {
      ecrire()
    } catch (err) {
      this.refuserMeta(cle, err)
      return false
    }
    if (this.refusMetas.size > 0) this.refusMetas.delete(cle)
    this.metasEcrites++
    return true
  }

  /**
   * LES MÉTAS DE LA TRANSACTION, prises et écrites à la DERNIÈRE tranche (cf.
   * `Vol`) : l'instantané du document à cet instant, objets ET métas. Chacune est
   * inscrite au lot (la reprise d'un refus la rend, piège 3) et vidée de sa file
   * — SI elle est partie : chaque écriture est isolée (`ecrireMeta`), une méta qui
   * jette reste dans sa file et n'annule rien (garde T4 passe 4 : la transaction
   * entière, traits compris, était rendue à chaque essai).
   * Rend `true` quand la fusion de la table des nœuds est en vol : c'est elle qui
   * commitera (`commitDemande`), après son `put`.
   */
  private prendreMetas(tx: IDBTransaction, lot: Lot, commitDemande: boolean): boolean {
    lot.camera = this.cameraDirty
    lot.layers = this.layersDirty
    lot.groups = this.groupsDirty
    lot.background = this.backgroundDirty
    lot.bookmarks = this.bookmarksDirty
    lot.metaApi = new Map(this.metaApiDirty)
    lot.guides = this.guidesDirty
    lot.guidesSale = this.guidesSale
    lot.texte = this.texteDirty
    lot.texteSale = this.texteSale
    lot.grain = this.grainDirty
    lot.grainSale = this.grainSale
    lot.noeuds = this.noeudsDirty
    const meta = tx.objectStore('meta')
    const camera = this.cameraDirty
    if (camera && this.ecrireMeta('camera', () => meta.put(camera, 'camera'))) this.cameraDirty = null
    // La table des nœuds AVANT les traits n'aurait pas de sens ici : tout part
    // dans la MÊME transaction, donc soit les deux arrivent, soit aucun — et
    // sur un échec, `Lot.noeuds` la reprend comme les ids reprennent les
    // traits. C'est cette SECONDE moitié qui fait la garantie : sans elle, les
    // traits repartaient au flush suivant et la table jamais, ce qui ramenait
    // l'encre à la racine sans un mot au rechargement.
    //
    // FUSION, JAMAIS REMPLACEMENT (T5a, B28) : la table en base est relue DANS
    // cette même transaction (l'atomicité tient — les requêtes enchaînées dans
    // un `onsuccess` restent dans la transaction), et c'est l'UNION qui part.
    // Un `put` direct de la mémoire pouvait faire RECULER la base — cf.
    // `fusionnerNoeuds`, qui porte la règle et sa raison.
    // `fusionEnVol` (garde) : tant que la fusion n'a pas répondu, le `commit()`
    // de la dernière tranche doit attendre — sinon il tombe AVANT le `put` de la
    // table, qui jetterait sur une transaction déjà `committing`.
    let fusionEnVol = false
    if (this.noeudsDirty) {
      const memoire = this.noeudsDirty
      // La LECTURE hors d'`ecrireMeta` (garde T4 passe 5) : elle n'est pas une
      // écriture, et la compter réussie retirait « noeuds » des refus — la fusion
      // toujours refusée était redite à chaque écriture. Un `get` qui jette dit
      // une transaction morte : le filet.
      const requete = meta.get('noeuds')
      {
        this.noeudsDirty = null
        fusionEnVol = true
        requete.onsuccess = () => {
          // Isolée elle aussi : un `put` qui jette dans un `onsuccess` ANNULERAIT
          // la transaction (règle d'IndexedDB), traits compris. Refusée, la table
          // revient dans sa file (sauf si une plus fraîche l'y a remplacée).
          if (!this.ecrireMeta('noeuds', () => meta.put(fusionnerNoeuds(requete.result, memoire), 'noeuds'))) {
            if (this.noeudsDirty === null) this.noeudsDirty = memoire
          }
          if (commitDemande) tx.commit()
        }
      }
    }
    const layers = this.layersDirty
    if (layers && this.ecrireMeta('layers', () => meta.put(layers, 'layers'))) this.layersDirty = null
    const groups = this.groupsDirty
    if (groups && this.ecrireMeta('groups', () => meta.put(groups, 'groups'))) this.groupsDirty = null
    const background = this.backgroundDirty
    if (background && this.ecrireMeta('background', () => meta.put(background, 'background'))) this.backgroundDirty = null
    const bookmarks = this.bookmarksDirty
    if (bookmarks && this.ecrireMeta('bookmarks', () => meta.put(bookmarks, 'bookmarks'))) this.bookmarksDirty = null
    if (this.guidesSale) {
      const v = this.guidesDirty
      if (this.ecrireMeta('guides', () => (v === null ? meta.delete('guides') : meta.put(v, 'guides')))) {
        this.guidesDirty = null
        this.guidesSale = false
      }
    }
    if (this.texteSale) {
      const v = this.texteDirty
      if (this.ecrireMeta('texte', () => (v === null ? meta.delete('texte') : meta.put(v, 'texte')))) {
        this.texteDirty = null
        this.texteSale = false
      }
    }
    if (this.grainSale) {
      const v = this.grainDirty
      if (this.ecrireMeta('grain', () => (v === null ? meta.delete('grain') : meta.put(v, 'grain')))) {
        this.grainDirty = null
        this.grainSale = false
      }
    }
    if (this.metaApiDirty.size > 0) {
      // une clef à la fois : celle qui jette reste, les autres quittent la file
      for (const [cle, v] of this.metaApiDirty) {
        if (this.ecrireMeta(cle, () => (v === undefined ? meta.delete(cle) : meta.put(v, cle)))) this.metaApiDirty.delete(cle)
      }
    }
    return fusionEnVol
  }
}

/** Cet instantané passe-t-il le clonage structuré ? (Le refus d'un `put` est
 * imputé à l'objet SEULEMENT si oui : sinon l'erreur vient d'ailleurs.) */
function seClone(v: unknown): boolean {
  try {
    structuredClone(v)
    return true
  } catch {
    return false
  }
}

/* ═══════════ LE VERROU D'ÉCRITURE MONO-ONGLET (T5a, B28) ═══════════ */

let relacherVerrou: (() => void) | null = null

/**
 * UN SEUL ONGLET ÉCRIT UNE BASE À LA FOIS. Le mécanisme du B28 était deux
 * autosaves entrelacés : la table de nœuds d'un onglet périmé écrite
 * par-dessus celle qui portait les nœuds des traits de l'autre. La fusion
 * (`fusionnerNoeuds`) empêche le recul de la table ; le verrou empêche la
 * FOURCHE elle-même — deux mémoires divergentes qui se prennent chacune pour
 * le document.
 *
 * Web Locks, et pour deux propriétés qu'aucun drapeau maison n'offre : le
 * verrou MEURT avec l'onglet (crash compris — aucun nettoyage à garantir), et
 * `ifAvailable` répond tout de suite (jamais d'attente au boot). Il est tenu
 * tant que la promesse rendue au callback ne résout pas : à vie de l'onglet,
 * ou jusqu'au prochain appel (bascule de document — le verrou suit la base).
 *
 * Sans Web Locks (navigateur ancien) ou sur un refus de l'API : on rend
 * `true`, c'est-à-dire exactement le monde d'avant la tranche — un repli
 * PERMISSIF documenté, pas une garantie. La donnée reste alors protégée par
 * la fusion seule.
 */
export function prendreVerrouEcriture(base: string): Promise<boolean> {
  if (relacherVerrou !== null) {
    relacherVerrou()
    relacherVerrou = null
  }
  if (typeof navigator === 'undefined' || !('locks' in navigator)) return Promise.resolve(true)
  return new Promise((resolve) => {
    navigator.locks
      .request(`encre-ecrivain:${base}`, { ifAvailable: true }, (verrou) => {
        if (verrou === null) {
          resolve(false)
          return
        }
        resolve(true)
        return new Promise<void>((rendu) => {
          relacherVerrou = rendu
        })
      })
      // Un échec de l'API ne doit pas empêcher un document de s'ouvrir : repli
      // permissif (le `resolve` d'en haut, s'il est déjà passé, gagne).
      .catch(() => resolve(true))
  })
}

/** L'onglet DÉTIENT-il un verrou d'écriture ? Une LECTURE pour la sonde de
 * banc (`__encre.ecriture()`) — c'est elle qui rend N1 falsifiable (« un
 * lecteur ne doit jamais être détenteur »). Repli sans Web Locks : `false`,
 * fidèle (rien n'est tenu). */
export function detientVerrouEcriture(): boolean {
  return relacherVerrou !== null
}

/**
 * DÉTRUIRE UN DOCUMENT SOUS SON VERROU D'ÉCRITURE (revue du 28/09). `fn` ne tourne
 * que si AUCUN onglet n'écrit dans `base`, et le verrou est gardé pendant toute la
 * destruction : personne ne peut l'ouvrir en écriture entre-temps.
 *
 * ⚠️ PERMISSIF UNIQUEMENT QUAND L'API EST ABSENTE (comme `prendreVerrouEcriture`) —
 * si elle existe mais REJETTE (ex. `SecurityError`), ce n'est PAS un repli : `fn`
 * ne tourne pas, l'exception remonte à l'appelant, qui doit la montrer plutôt que
 * de supprimer en silence (garde, round 1).
 */
export async function sousVerrouEcriture(base: string, fn: () => Promise<void>): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('locks' in navigator)) {
    await fn()
    return true
  }
  let libre = false
  await navigator.locks.request(`encre-ecrivain:${base}`, { ifAvailable: true }, async (verrou) => {
    if (verrou === null) return
    libre = true
    await fn()
  })
  return libre
}

/* ═══════════ LA COPIE DE SECOURS SUR DISQUE (tas 2, A27) ═══════════ */

/**
 * COPIE BRUTE D'UNE BASE, store à store — et non un `.encre`.
 *
 * `copieSecurite()` de `main.ts` sérialise le document EN MÉMOIRE : elle ne
 * peut donc copier que le document OUVERT. La suppression, elle, détruit un
 * document qui n'est PAS ouvert (la Galerie la refuse sur le courant), et il
 * n'existe aucun moyen d'en obtenir un `.encre` sans l'ouvrir — c'est-à-dire
 * sans faire, pour sauvegarder, exactement le geste risqué qu'on veut éviter.
 *
 * Une copie d'enregistrements bruts n'a pas ce problème et n'invente aucun
 * format : ce qui sort de `getAll` rentre par `put`, et une base restaurée est
 * celle qui a été copiée. Le prix est nommé : la copie ne SAIT pas ce qu'elle
 * contient au-delà du compte d'enregistrements, et elle ne se relit donc pas
 * comme un document tant qu'elle n'est pas restaurée.
 *
 * ⚠️ UN ENREGISTREMENT PAR ENREGISTREMENT, jamais une valeur unique qui les
 * porterait tous (constat 1 de la garde). La sérialisation structurée d'une
 * valeur IndexedDB se fait SYNCHRONEMENT sur le thread principal : un document
 * de 240 Mo écrit en un seul `put` gèlerait l'onglet le temps de la
 * sérialisation, paierait deux fois le document en mémoire, et se ferait
 * refuser par Chromium bien avant le quota, sous un nom d'erreur qui ne parle
 * pas de place. Un `put` par enregistrement, c'est exactement ce que fait
 * `copierBase` (`galerie.ts`) depuis la 7.4.
 *
 * ⚠️ HORS DU CHEMIN CHAUD, par construction : rien ici n'est appelé par un
 * handler de pointeur, par le ticker ni par la tessellation. Le seul appelant
 * de `ecrireSecours` est `supprimerDoc` (galerie.ts), c'est-à-dire un clic sur
 * un panneau modal qui a déjà arrêté le dessin.
 */

/** La base de la réserve. Une base À PART, et c'est délibéré : la copie ne doit
 * vivre ni dans la base qu'on s'apprête à détruire, ni dans l'index de la
 * Galerie — qui peut lui-même être abîmé (`alertesIndex`) et qui n'est qu'un
 * catalogue. */
export const BASE_SECOURS = 'encre-secours'
const SECOURS_VERSION = 1
/** Le store des enregistrements copiés, clefs `[slot, nomStore, rang]`. */
const STORE_COPIES = 'copies'
/**
 * … et celui des FICHES, une par emplacement (`'courant'`, `'attente'`).
 *
 * DEUX stores et non un seul : `infoSecours()` est une lecture d'affichage
 * (« y a-t-il quelque chose en réserve, et quoi ? »). Rangée avec les
 * enregistrements, la fiche aurait obligé à les parcourir tous pour lire quatre
 * champs. Elle est écrite et effacée dans les MÊMES transactions qu'eux, donc
 * ils ne peuvent pas diverger ; et `infoSecours` ne croit la fiche que si le
 * store des copies porte réellement quelque chose (leçon n°48 : la fiche est un
 * rendu, les enregistrements sont la vérité).
 */
const STORE_INFOS = 'infos'
/** La fiche PUBLIÉE : celle d'une copie dont la suppression a réussi. */
const FICHE_COURANT = 'courant'
/**
 * La fiche EN ATTENTE : celle d'une copie prise, dont la suppression n'a pas
 * encore abouti. Elle ne devient jamais visible de `infoSecours`.
 *
 * ⚠️ C'EST LE CŒUR DU CONSTAT 2 DE LA GARDE. `supprimerBase` peut échouer (un
 * autre onglet tient la base, ou elle ne répond pas en 3 s) : le document n'est
 * alors PAS détruit. Écrire la copie directement en `'courant'` aurait, dans ce
 * cas, effacé la copie de secours de la suppression PRÉCÉDENTE — c'est-à-dire
 * sacrifié le seul filet d'un geste destructeur à un geste qui n'a rien
 * détruit. On écrit donc à côté, et on ne promeut qu'après le `deleteDatabase`
 * réussi.
 */
const FICHE_ATTENTE = 'attente'
/**
 * Les DEUX emplacements d'enregistrements, et il n'en faut pas plus : la
 * réserve publiée occupe l'un, la copie en attente occupe l'autre, et une copie
 * neuve prend toujours celui que la fiche courante n'utilise pas. Deux noms
 * fixes plutôt qu'un jeton unique : rien à faire expirer, rien à purger, et
 * l'emplacement repris est vidé avant d'être réécrit — un abandon qui aurait
 * laissé des enregistrements derrière lui ne peut donc pas s'accumuler.
 */
const SLOTS = ['a', 'b'] as const
type Slot = (typeof SLOTS)[number]
/** Le store dont le compte fait le `traits` de la fiche : c'est la seule chose
 * qu'une copie brute sache dire d'elle-même sans être restaurée. */
const STORE_TRAITS = 'strokes'
/** Enregistrements relus d'un coup par `restaurerSecours`. Un plafond de
 * MÉMOIRE, pas un réglage de vitesse : c'est ce qui borne le pic d'une
 * restauration de gros document. */
const LOT_RESTAURATION = 500

export interface InfoSecours {
  /** Le nom de la base copiée. */
  base: string
  /** Le nom du document, tel que la Galerie l'affiche. */
  nom: string
  /** `Date.now()` de la copie. */
  quand: number
  /**
   * Enregistrements du store `strokes` — un COMPTE, pas une taille.
   *
   * ⚠️ Des ENREGISTREMENTS, donc les effacés compris (`deleted: true`, que le
   * chargement purge) : c'est le compte de ce que la copie CONTIENT, pas celui
   * des traits qu'un document rouvert montrerait. Le dire ici est la moitié du
   * travail ; la Task 8, qui l'affiche, doit le formuler sans promettre l'autre
   * chiffre (leçon n°48 — un compte de rendu et un compte de document ne sont
   * pas la même grandeur).
   */
  traits: number
}

/** Un enregistrement copié, AVEC sa clef : les stores à clef externe (`meta`)
 * la perdraient sinon, et une méta sans sa clef n'est plus une méta. */
interface EnregSecours {
  clef: IDBValidKey
  valeur: unknown
}

/** Un store copié, avec de quoi le RECRÉER à l'identique. `keyPath` décide, à
 * la restauration, entre `put(valeur)` et `put(valeur, clef)` : se tromper
 * ferait rejeter tout le lot par la base. */
interface DescStore {
  nom: string
  keyPath: string | string[] | null
  autoIncrement: boolean
  /** Enregistrements écrits pour ce store — le banc et la restauration s'y
   * fient plutôt que de recompter les clefs. */
  compte: number
}

/** La FICHE : tout ce qu'on sait d'une copie sans lire ses enregistrements. */
interface FicheSecours {
  base: string
  nom: string
  quand: number
  traits: number
  /** La version de la base SOURCE, pour rouvrir la restaurée à l'identique.
   * 1 pour un document de traits, `DB_VERSION_GENRES` (2) dès son premier
   * aplat (T2) — la copie ne suppose ni l'une ni l'autre. */
  version: number
  /** L'emplacement où vivent ses enregistrements. */
  slot: Slot
  /** TOUS les stores de la source, ÉNUMÉRÉS (`objectStoreNames`) et jamais
   * nommés en dur : le jour où le format gagne un store, une copie qui
   * connaîtrait la liste par cœur le laisserait derrière elle en silence. */
  stores: DescStore[]
}

/**
 * LA BASE À COPIER N'EXISTE PAS — distinct d'un échec de copie, et il faut
 * bien les distinguer : une entrée de catalogue qui désigne une base absente
 * (base jamais créée, ou détruite par ailleurs) doit rester SUPPRIMABLE.
 * Refuser sa suppression au motif qu'on n'a pas pu copier ce qui n'existe pas
 * enfermerait l'utilisateur avec une ligne fantôme qu'il ne peut plus retirer.
 */
export class SecoursSansSource extends Error {}

/**
 * TOUTES LES CLEFS D'UN EMPLACEMENT, en une plage.
 *
 * L'ordre des clefs d'IndexedDB fait le travail : un tableau plus court vient
 * avant son prolongement (`['a'] < ['a', 'strokes', 0]`) et un tableau vient
 * après toute chaîne (`['a', 'strokes', 0] < ['a', []]`). La plage couvre donc
 * exactement les enregistrements de `slot`, et jamais ceux de l'autre.
 */
const plageSlot = (slot: Slot): IDBKeyRange => IDBKeyRange.bound([slot], [slot, []])

/**
 * LE REFUS D'UNE BASE, DIT EN FRANÇAIS ET AVEC SA SORTIE.
 *
 * Le message finit dans un toast de la Galerie : y laisser passer le
 * `DOMException` du navigateur donnerait « la copie de secours a échoué (The
 * quota has been exceeded.) », une phrase anglaise qui ne dit pas quoi faire.
 * Le nom technique est gardé entre parenthèses — il sert au diagnostic, il ne
 * porte pas le message.
 */
function refusBase(err: unknown, defaut: string): Error {
  const nom = err instanceof DOMException || err instanceof Error ? err.name : ''
  if (nom === 'QuotaExceededError') {
    return new Error(
      'il n’y a plus de place pour la copie de secours — libérez de l’espace disque, puis réessayez',
    )
  }
  if (nom === 'VersionError') {
    return new Error('ce document a été écrit par une version plus récente de l’application')
  }
  if (nom === 'InvalidStateError' || nom === 'TransactionInactiveError') {
    return new Error('la connexion à la base a été fermée en cours de route — rechargez la page, puis réessayez')
  }
  if (nom === 'UnknownError') {
    return new Error('le navigateur a refusé d’écrire sur le disque (espace insuffisant ?) — libérez de la place, puis réessayez')
  }
  return new Error(nom === '' ? defaut : `${defaut} (${nom})`)
}

/**
 * L'OUVERTURE DE LA RÉSERVE. Elle ne passe pas par `openDb` pour deux raisons :
 * `openDb` crée `strokes`/`meta`, qui n'ont rien à faire ici, et c'est le
 * chemin d'ouverture du DOCUMENT au démarrage — on ne l'élargit pas pour une
 * réserve. La discipline, elle, est la même (trois sorties, `onblocked`
 * obligatoire) : une promesse qui ne se règle jamais n'est pas une attente,
 * c'est une panne muette.
 */
function ouvrirSecours(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BASE_SECOURS, SECOURS_VERSION)
    let regle = false
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_COPIES)) db.createObjectStore(STORE_COPIES)
      if (!db.objectStoreNames.contains(STORE_INFOS)) db.createObjectStore(STORE_INFOS)
    }
    req.onsuccess = () => {
      if (regle) {
        req.result.close()
        return
      }
      regle = true
      resolve(req.result)
    }
    req.onerror = () => {
      if (regle) return
      regle = true
      reject(refusBase(req.error, 'la base de secours a refusé de s’ouvrir'))
    }
    req.onblocked = () => {
      if (regle) return
      regle = true
      reject(new Error('la base de secours est tenue par une autre fenêtre — fermez les autres onglets'))
    }
  })
}

/**
 * OUVRIR LA SOURCE, SANS LA CRÉER. `indexedDB.open` créerait une base vide si
 * elle n'existe pas : on la détecte (`upgradeneeded` sur une base qu'on n'a pas
 * demandé de migrer), on efface ce qu'on vient de faire naître — EN ATTENDANT
 * QUE L'EFFACEMENT ABOUTISSE (constat 6 de la garde : une base vide restée là
 * ferait passer la copie suivante pour valide, avec ses zéro store et ses zéro
 * trait) — et on le DIT. Copier une base fantôme rendrait une réserve vide qui
 * se prendrait pour une sauvegarde.
 *
 * Aucune version demandée : la source s'ouvre à celle qu'elle a. Exiger un
 * numéro ferait échouer l'ouverture d'une base plus récente (`VersionError`) —
 * c'est-à-dire refuser de copier précisément un document qu'on ne sait pas lire.
 */
function ouvrirSource(nom: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(nom)
    let creee = false
    let regle = false
    req.onupgradeneeded = () => {
      creee = true
    }
    req.onsuccess = () => {
      if (regle) {
        req.result.close()
        return
      }
      regle = true
      if (!creee) {
        resolve(req.result)
        return
      }
      req.result.close()
      const sup = indexedDB.deleteDatabase(nom)
      const fini = (suite: string): void => {
        reject(new SecoursSansSource(`la base « ${nom} » est introuvable${suite}`))
      }
      sup.onsuccess = () => fini('')
      sup.onerror = () =>
        fini(` (et la base vide créée en la cherchant n’a pas pu être effacée : ${sup.error?.name ?? 'refus'})`)
      sup.onblocked = () => fini(' (et la base vide créée en la cherchant est restée, tenue par une autre fenêtre)')
    }
    req.onerror = () => {
      if (regle) return
      regle = true
      reject(refusBase(req.error, `la base « ${nom} » a refusé de s’ouvrir`))
    }
    req.onblocked = () => {
      if (regle) return
      regle = true
      reject(new Error(`la base « ${nom} » est tenue par une autre fenêtre — fermez-la puis réessayez`))
    }
  })
}

/** La fiche d'un emplacement, telle qu'elle est sur le disque (non validée). */
function lireFiche(db: IDBDatabase, cle: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_INFOS, 'readonly')
    const g = tx.objectStore(STORE_INFOS).get(cle)
    tx.oncomplete = () => resolve(g.result as unknown)
    tx.onerror = () => reject(refusBase(tx.error, 'lecture de la réserve refusée'))
    tx.onabort = () => reject(refusBase(tx.error, 'lecture de la réserve interrompue'))
  })
}

/** Relecture DÉFENSIVE d'une fiche (leçon n°80) : ce qui vient du disque est
 * une donnée étrangère, y compris quand c'est nous qui l'avons écrite. */
function ficheValide(brut: unknown): FicheSecours | null {
  if (typeof brut !== 'object' || brut === null) return null
  const o = brut as Record<string, unknown>
  if (typeof o.base !== 'string' || typeof o.nom !== 'string') return null
  if (typeof o.quand !== 'number' || typeof o.traits !== 'number') return null
  if (typeof o.version !== 'number' || o.version < 1) return null
  if (typeof o.slot !== 'string' || !SLOTS.includes(o.slot as Slot)) return null
  if (!Array.isArray(o.stores)) return null
  const stores: DescStore[] = []
  for (const s of o.stores as unknown[]) {
    if (typeof s !== 'object' || s === null) return null
    const t = s as Record<string, unknown>
    if (typeof t.nom !== 'string' || typeof t.compte !== 'number') return null
    const kp = t.keyPath
    const keyPath =
      typeof kp === 'string' || (Array.isArray(kp) && kp.every((x) => typeof x === 'string'))
        ? (kp as string | string[])
        : null
    stores.push({ nom: t.nom, keyPath, autoIncrement: t.autoIncrement === true, compte: t.compte })
  }
  return {
    base: o.base,
    nom: o.nom,
    quand: o.quand,
    traits: o.traits,
    version: o.version,
    slot: o.slot as Slot,
    stores,
  }
}

/**
 * Copie la base `base` dans la base de secours, EN ATTENTE de publication.
 * Rend l'info écrite, ou JETTE.
 *
 * ⚠️ LE CONTRAT EST À TROIS TEMPS, et l'appelant les doit TOUS LES TROIS :
 *   1. ici — la copie est écrite, EN ATTENTE, et rien n'est encore publié ;
 *   2. destruction RÉUSSIE → `promouvoirSecours(base)` publie l'attente ;
 *   3. destruction REFUSÉE → l'attente est GARDÉE, jamais jetée, parce que
 *      `deleteDatabase` peut aboutir plus tard : c'est alors `succesTardif`
 *      (`src/galerie.ts`) qui la promeut, au moment où elle sert.
 *
 * Le seul appelant d'aujourd'hui (`supprimerDoc`) fait les trois. Une attente
 * jamais promue reste invisible de `infoSecours` et son emplacement est repris
 * au prochain appel — rien ne s'accumule, et c'est ce qui rend le temps 3
 * gratuit. C'est le prix de la garantie du constat 2 : la réserve publiée n'est
 * jamais touchée par une suppression qui n'aboutit pas.
 *
 * ⚠️ La source est refermée AVANT que l'appelant ne détruise quoi que ce soit :
 * une connexion laissée ouverte ferait BLOQUER le `deleteDatabase` qui suit, et
 * la suppression échouerait à cause de sa propre sauvegarde.
 */
export async function ecrireSecours(base: string, nom: string): Promise<InfoSecours> {
  try {
    const src = await ouvrirSource(base)
    const stores: DescStore[] = []
    const enregs = new Map<string, EnregSecours[]>()
    const version = src.version
    try {
      const noms = Array.from(src.objectStoreNames)
      // Une transaction de portée VIDE jette : une base sans aucun store se
      // copie en zéro store, ce qui est fidèle.
      if (noms.length > 0) {
        await new Promise<void>((resolve, reject) => {
          const tx = src.transaction(noms, 'readonly')
          const attente: Array<{
            d: DescStore
            valeurs: IDBRequest<unknown[]>
            clefs: IDBRequest<IDBValidKey[]>
          }> = []
          for (const n of noms) {
            const st = tx.objectStore(n)
            const d: DescStore = {
              nom: n,
              // `keyPath` est typé non-nul par le DOM alors qu'il vaut `null`
              // sur un store à clef externe (`meta`) : la lecture est ramenée
              // à la vérité d'exécution.
              keyPath: (st.keyPath as string | string[] | null) ?? null,
              autoIncrement: st.autoIncrement,
              compte: 0,
            }
            stores.push(d)
            // Les deux requêtes parcourent le MÊME store dans l'ordre croissant
            // des clefs : leurs index se correspondent un à un.
            attente.push({ d, valeurs: st.getAll(), clefs: st.getAllKeys() })
          }
          tx.oncomplete = () => {
            for (const a of attente) {
              const v = (a.valeurs.result as unknown[] | undefined) ?? []
              const k = a.clefs.result ?? []
              if (v.length !== k.length) {
                console.warn(
                  `[encre] secours : ${a.d.nom} — ${v.length} valeur(s) pour ${k.length} clef(s), la copie est tronquée`,
                )
              }
              const c = Math.min(v.length, k.length)
              const lot: EnregSecours[] = []
              for (let i = 0; i < c; i++) lot.push({ clef: k[i]!, valeur: v[i] })
              a.d.compte = lot.length
              enregs.set(a.d.nom, lot)
            }
            resolve()
          }
          tx.onerror = () => reject(refusBase(tx.error, 'lecture de la base refusée'))
          tx.onabort = () => reject(refusBase(tx.error, 'lecture de la base interrompue'))
        })
      }
    } finally {
      src.close()
    }
    const db = await ouvrirSecours()
    try {
      // L'emplacement NEUF est celui que la réserve publiée n'occupe pas : la
      // copie précédente reste lisible pendant toute l'écriture de la nouvelle.
      const publiee = ficheValide(await lireFiche(db, FICHE_COURANT))
      const slot: Slot = publiee !== null && publiee.slot === 'a' ? 'b' : 'a'
      const fiche: FicheSecours = {
        base,
        nom,
        quand: Date.now(),
        traits: stores.find((s) => s.nom === STORE_TRAITS)?.compte ?? 0,
        version,
        slot,
        stores,
      }
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_COPIES, STORE_INFOS], 'readwrite')
        const cop = tx.objectStore(STORE_COPIES)
        // L'emplacement repris est VIDÉ d'abord, dans la même transaction : une
        // tentative abandonnée n'y laisse jamais de restes qui s'ajouteraient
        // aux enregistrements neufs.
        cop.delete(plageSlot(slot))
        for (const d of stores) {
          const lot = enregs.get(d.nom) ?? []
          // UN `put` PAR ENREGISTREMENT (constat 1) : N sérialisations
          // indépendantes, comme `copierBase`, et jamais une valeur géante.
          for (let i = 0; i < lot.length; i++) cop.put(lot[i], [slot, d.nom, i])
        }
        tx.objectStore(STORE_INFOS).put(fiche, FICHE_ATTENTE)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(refusBase(tx.error, 'écriture de la copie refusée'))
        tx.onabort = () => reject(refusBase(tx.error, 'écriture de la copie interrompue'))
      })
      return { base: fiche.base, nom: fiche.nom, quand: fiche.quand, traits: fiche.traits }
    } finally {
      db.close()
    }
  } catch (err) {
    console.warn(`[encre] secours : la copie de « ${base} » a échoué`, err)
    throw err
  }
}

/**
 * PUBLIE la copie en attente de la base `base` : elle devient la réserve, et
 * l'ancienne est effacée. Appelée UNIQUEMENT après une destruction réussie.
 *
 * ⚠️ `base` EST UNE VÉRIFICATION, pas un confort. Il n'y a qu'UNE attente, et
 * deux suppressions peuvent se croiser : A refusée (attente = A), puis B
 * supprimé (l'attente devient B), puis la fenêtre qui bloquait A se ferme et la
 * destruction de A aboutit. Publier « l'attente » à cet instant publierait la
 * copie de B au nom de A — un filet qui ne nomme pas ce qu'il contient, et deux
 * toasts faux en sens inverse. On REFUSE, on le trace, et l'appelant le dit.
 *
 * Une transaction courte : deux écritures de fiche et un effacement de plage,
 * aucun enregistrement recopié — promouvoir ne doit pas coûter une seconde
 * copie du document.
 */
export async function promouvoirSecours(base: string): Promise<void> {
  const db = await ouvrirSecours()
  try {
    const attente = ficheValide(await lireFiche(db, FICHE_ATTENTE))
    if (attente === null) throw new Error('aucune copie en attente à publier')
    if (attente.base !== base) {
      console.warn(
        `[encre] secours : publication refusée — l’attente est celle de « ${attente.nom} » (${attente.base}), pas de ${base}`,
      )
      throw new Error(`la copie en attente est celle de « ${attente.nom} », pas celle de ce document`)
    }
    const publiee = ficheValide(await lireFiche(db, FICHE_COURANT))
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_COPIES, STORE_INFOS], 'readwrite')
      const inf = tx.objectStore(STORE_INFOS)
      inf.put(attente, FICHE_COURANT)
      inf.delete(FICHE_ATTENTE)
      // L'ancienne réserve part APRÈS que la neuve soit publiée, dans la même
      // transaction : à aucun instant observable il n'y a zéro copie.
      if (publiee !== null && publiee.slot !== attente.slot) {
        tx.objectStore(STORE_COPIES).delete(plageSlot(publiee.slot))
      }
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(refusBase(tx.error, 'publication de la copie refusée'))
      tx.onabort = () => reject(refusBase(tx.error, 'publication de la copie interrompue'))
    })
  } finally {
    db.close()
  }
}

/**
 * JETTE la copie en attente : la réserve publiée n'a pas bougé.
 *
 * ⚠️ SANS APPELANT AUJOURD'HUI, ET GARDÉE EXPRÈS — réservée à la Galerie (T8+),
 * dont elle est le seul moyen de jeter une attente ORPHELINE. Depuis le fix
 * round 1, la Galerie GARDE l'attente quand `deleteDatabase` rapporte un refus,
 * parce que la requête peut aboutir plus tard et que le document aurait alors
 * besoin de sa copie ; aucun chemin n'abandonne donc plus, et c'est voulu. Une
 * attente jamais promue est invisible de `infoSecours` et son emplacement est
 * repris au prochain `ecrireSecours` : rien ne s'accumule, donc rien n'oblige à
 * l'appeler. Comptée comme non exercée, au même titre que `restaurerSecours`.
 */
export async function abandonnerSecours(): Promise<void> {
  const db = await ouvrirSecours()
  try {
    const attente = ficheValide(await lireFiche(db, FICHE_ATTENTE))
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_COPIES, STORE_INFOS], 'readwrite')
      tx.objectStore(STORE_INFOS).delete(FICHE_ATTENTE)
      if (attente !== null) tx.objectStore(STORE_COPIES).delete(plageSlot(attente.slot))
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(refusBase(tx.error, 'abandon de la copie refusé'))
      tx.onabort = () => reject(refusBase(tx.error, 'abandon de la copie interrompu'))
    })
  } finally {
    db.close()
  }
}

/**
 * L'info de la copie en réserve, ou `null` s'il n'y en a pas.
 *
 * `null` veut dire « rien en réserve », et RIEN D'AUTRE : une réserve
 * illisible se NOMME (`console.warn`) puis se rend `null` faute de pouvoir en
 * faire une offre, mais une réserve qu'on n'a pas pu OUVRIR jette — dire
 * « aucune copie » quand on n'en sait rien serait le mensonge de la leçon n°48.
 */
export async function infoSecours(): Promise<InfoSecours | null> {
  const db = await ouvrirSecours()
  try {
    const brut = await lireFiche(db, FICHE_COURANT)
    if (brut === undefined) return null
    const fiche = ficheValide(brut)
    if (fiche === null) {
      console.warn('[encre] secours : la fiche de la réserve est illisible — ignorée', brut)
      return null
    }
    // La fiche ne suffit pas : on exige que l'emplacement porte EXACTEMENT le
    // nombre d'enregistrements qu'elle annonce. `count` sur la plage les compte
    // sans en désérialiser un seul (leçon n°48 — la fiche est un rendu, les
    // enregistrements la vérité), et comparer à la somme plutôt qu'à zéro fait
    // dire à la garantie « il y a TOUT » au lieu de « il y a quelque chose ».
    const attendus = fiche.stores.reduce((n, s) => n + s.compte, 0)
    if (attendus === 0) {
      // UNE RÉSERVE VIDE N'EST PAS UN FILET (G4). La copie d'une base sans
      // aucun enregistrement est fidèle, mais elle n'a rien à rendre : l'offrir
      // ferait proposer « restaurer » un document qui ne contient rien. C'est
      // aussi le comportement d'avant la comparaison exacte, gardé exprès.
      return null
    }
    const presents = await new Promise<number>((resolve, reject) => {
      const tx = db.transaction(STORE_COPIES, 'readonly')
      const c = tx.objectStore(STORE_COPIES).count(plageSlot(fiche.slot))
      tx.oncomplete = () => resolve(c.result)
      tx.onerror = () => reject(refusBase(tx.error, 'lecture de la réserve refusée'))
      tx.onabort = () => reject(refusBase(tx.error, 'lecture de la réserve interrompue'))
    })
    if (presents !== attendus) {
      console.warn(
        `[encre] secours : la réserve porte ${presents} enregistrement(s) pour ${attendus} annoncé(s) — copie incomplète, ignorée`,
      )
      return null
    }
    return { base: fiche.base, nom: fiche.nom, quand: fiche.quand, traits: fiche.traits }
  } finally {
    db.close()
  }
}

/**
 * Réécrit la copie en réserve dans une base NEUVE `vers`. Rend le compte.
 *
 * ⚠️ La cible doit être NEUVE, et le refus est la garantie : restaurer
 * PAR-DESSUS un document existant en écraserait une partie sans le dire (les
 * clefs communes seulement — la leçon n°36, à la lettre). « Neuve » se mesure
 * sur `oldVersion === 0` et non sur la simple venue d'`upgradeneeded`, qui se
 * déclenche AUSSI pour la migration d'une base existante (constat 4).
 *
 * SA PORTE est `restaurerCopie` (`galerie.ts`), derrière le bouton « Restaurer
 * dans un nouveau document » de la ligne de secours de la Galerie, et c'est ce
 * bouton que `bancs/banc-secours.mjs` clique (A27b). Restent NON exercés : la
 * relance de la boucle par lots (les cas du banc tiennent dans un seul lot), le
 * chemin d'erreur avec nettoyage de la cible, et le refus « la base existe
 * déjà ».
 */
export async function restaurerSecours(vers: string): Promise<{ traits: number }> {
  const db = await ouvrirSecours()
  let fiche: FicheSecours | null = null
  try {
    fiche = ficheValide(await lireFiche(db, FICHE_COURANT))
  } finally {
    db.close()
  }
  if (fiche === null) throw new Error('aucune copie de secours exploitable en réserve')
  const copie = fiche
  const cible = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(vers, copie.version)
    let neuve = false
    let existeDeja = false
    // Même discipline que `ouvrirSecours`/`ouvrirSource` : une connexion arrivée
    // APRÈS un refus est fermée, sinon elle tiendrait `vers` pour la session et
    // bloquerait toute tentative suivante sur ce nom.
    let regle = false
    const refusExiste = (): Error =>
      new Error(`la base « ${vers} » existe déjà — une restauration n’écrase jamais un document`)
    req.onupgradeneeded = (ev) => {
      neuve = ev.oldVersion === 0
      if (!neuve) {
        // ABANDONNER LA TRANSACTION DE VERSION, et pas seulement refuser plus
        // tard : la laisser aboutir monterait la base EXISTANTE à
        // `copie.version` sans la migrer, et la rendrait inouvrable par le
        // reste de l'application — un refus qui abîme ce qu'il refuse.
        existeDeja = true
        req.transaction?.abort()
        return
      }
      const d = req.result
      for (const s of copie.stores) {
        if (!d.objectStoreNames.contains(s.nom)) {
          d.createObjectStore(s.nom, { keyPath: s.keyPath, autoIncrement: s.autoIncrement })
        }
      }
    }
    req.onsuccess = () => {
      if (regle || !neuve) {
        req.result.close()
        if (!regle) {
          regle = true
          reject(refusExiste())
        }
        return
      }
      regle = true
      resolve(req.result)
    }
    // L'abandon ci-dessus arrive ICI (`AbortError`) : le refus doit garder son
    // vrai motif, pas celui de l'abandon qui l'a exécuté.
    req.onerror = () => {
      if (regle) return
      regle = true
      reject(existeDeja ? refusExiste() : refusBase(req.error, `la base « ${vers} » a refusé de s’ouvrir`))
    }
    req.onblocked = () => {
      if (regle) return
      regle = true
      reject(new Error(`la base « ${vers} » est tenue par une autre fenêtre`))
    }
  })
  try {
    const noms = copie.stores.map((s) => s.nom)
    if (noms.length > 0) {
      const source = await ouvrirSecours()
      try {
        /**
         * PAR LOTS, ET C'EST UNE OBLIGATION DE LA PLATEFORME autant qu'une
         * question de mémoire. Une transaction IndexedDB se referme dès qu'elle
         * n'a plus de requête en cours et que la main revient à la boucle
         * d'événements : un curseur qui lit la RÉSERVE en nourrissant une
         * transaction ouverte sur la CIBLE aurait trouvé cette dernière déjà
         * commitée au premier enregistrement. Chaque lot est donc lu dans sa
         * transaction, puis écrit dans la sienne, toutes requêtes émises d'un
         * bloc — et jamais plus de `LOT_RESTAURATION` enregistrements en
         * mémoire à la fois.
         */
        let borne: IDBValidKey | null = null
        for (;;) {
          const lot = await new Promise<Array<{ cle: IDBValidKey; enr: EnregSecours }>>((resolve, reject) => {
            const plage =
              borne === null
                ? plageSlot(copie.slot)
                : IDBKeyRange.bound(borne, [copie.slot, []], true, false)
            const tx = source.transaction(STORE_COPIES, 'readonly')
            const st = tx.objectStore(STORE_COPIES)
            const valeurs = st.getAll(plage, LOT_RESTAURATION)
            const clefs = st.getAllKeys(plage, LOT_RESTAURATION)
            tx.oncomplete = () => {
              const v = (valeurs.result as unknown[] | undefined) ?? []
              const k = clefs.result ?? []
              const out: Array<{ cle: IDBValidKey; enr: EnregSecours }> = []
              for (let i = 0; i < Math.min(v.length, k.length); i++) {
                out.push({ cle: k[i]!, enr: v[i] as EnregSecours })
              }
              resolve(out)
            }
            tx.onerror = () => reject(refusBase(tx.error, 'lecture de la réserve refusée'))
            tx.onabort = () => reject(refusBase(tx.error, 'lecture de la réserve interrompue'))
          })
          if (lot.length === 0) break
          await new Promise<void>((resolve, reject) => {
            const tx = cible.transaction(noms, 'readwrite')
            for (const { cle, enr } of lot) {
              const nomStore = String((cle as IDBValidKey[])[1])
              const d = copie.stores.find((s) => s.nom === nomStore)
              if (d === undefined) continue
              const st = tx.objectStore(nomStore)
              // Clef INTERNE (`keyPath`) : la passer en second argument ferait
              // rejeter le `put` par la base. Clef externe : l'omettre le ferait
              // aussi. C'est pour cette décision que `keyPath` est copié.
              if (d.keyPath === null) st.put(enr.valeur, enr.clef)
              else st.put(enr.valeur)
            }
            tx.oncomplete = () => resolve()
            tx.onerror = () => reject(refusBase(tx.error, 'écriture de la restauration refusée'))
            tx.onabort = () => reject(refusBase(tx.error, 'écriture de la restauration interrompue'))
          })
          borne = lot[lot.length - 1]!.cle
        }
      } finally {
        source.close()
      }
    }
  } catch (err) {
    /**
     * UNE RESTAURATION RATÉE NE LAISSE PAS DE FANTÔME (constat 5). `vers` a été
     * CRÉÉE avec ses stores avant l'écriture : la laisser à moitié remplie
     * rendrait ce nom refusé pour toujours, sans que rien ne dise pourquoi.
     */
    cible.close()
    let suite = ''
    await new Promise<void>((fini) => {
      const sup = indexedDB.deleteDatabase(vers)
      sup.onsuccess = () => fini()
      sup.onerror = () => {
        suite = ` (et la base « ${vers} » à moitié restaurée n’a pas pu être effacée : ${sup.error?.name ?? 'refus'})`
        fini()
      }
      sup.onblocked = () => {
        suite = ` (et la base « ${vers} » à moitié restaurée est restée, tenue par une autre fenêtre)`
        fini()
      }
    })
    // Le nettoyage raté part AVEC le message, comme dans `ouvrirSource` : un
    // fantôme resté sur le disque change ce que l'appelant peut retenter, et
    // une console que personne ne lit ne le lui dira pas.
    if (suite !== '') {
      console.warn(`[encre] secours : restauration ratée${suite}`)
      throw new Error((err instanceof Error ? err.message : String(err)) + suite)
    }
    throw err
  }
  cible.close()
  return { traits: copie.stores.find((s) => s.nom === STORE_TRAITS)?.compte ?? 0 }
}

/**
 * Jette la copie. Appelée par la Task 8 (et par le rangement des bancs), jamais
 * automatiquement. Elle vide TOUT — la réserve publiée comme une éventuelle
 * copie en attente.
 *
 * Les stores sont VIDÉS, la base n'est pas détruite : `deleteDatabase` BLOQUE
 * tant qu'une connexion traîne, et un « oublier » qui ne peut pas aboutir est
 * pire qu'une base vide de trois kilo-octets. L'espace, lui, est bien rendu.
 */
export async function oublierSecours(): Promise<void> {
  const db = await ouvrirSecours()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_COPIES, STORE_INFOS], 'readwrite')
      tx.objectStore(STORE_COPIES).clear()
      tx.objectStore(STORE_INFOS).clear()
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(refusBase(tx.error, 'effacement de la réserve refusé'))
      tx.onabort = () => reject(refusBase(tx.error, 'effacement de la réserve interrompu'))
    })
  } finally {
    db.close()
  }
}
