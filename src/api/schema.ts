import { POINTS_MAX_BEZIER } from '../primitives'
import { SHADER_MODE } from '../blendmodes'

/**
 * LES SCHÉMAS DE LA FAÇADE — source UNIQUE, et elle l'est VRAIMENT depuis la
 * revue finale.
 *
 * Ils servent trois consommateurs : la validation d'entrée (`valider.ts`),
 * `api.schemas` (ce que le sous-projet 2 donnera à Claude comme définitions
 * d'outils) et `api.aide`. Écrits une fois, jamais traduits : une seconde
 * description des mêmes commandes divergerait au premier ajout (leçon n°79 —
 * dériver de la structure, jamais réénumérer).
 *
 * ⚠️ « SOURCE UNIQUE » A ÉTÉ UNE INTENTION AVANT D'ÊTRE UN FAIT, ET C'EST
 * L'ÉCART QUE CE BLOC FERME. La table ne portait que 36 des 46 commandes —
 * `dessin.texte`, les quatre `document.*` et les cinq `style.*` déclaraient
 * leur schéma et leur description DANS leur fichier de commande — et trois
 * commandes de dessin en avaient DEUX, dont deux descriptions divergentes. Or
 * c'est `api.schemas` que le MCP donnera au modèle comme définitions d'outils :
 * une commande absente de la table y aurait été invisible, et une description
 * en double aurait laissé le modèle apprendre celle des deux qui n'est pas
 * servie. Les treize fichiers de commandes LISENT désormais cette table-ci
 * (`SCHEMAS['x']!.entree` / `.description`) et n'écrivent plus une ligne de
 * schéma ni de description ; les constantes de schéma ne sortent plus de ce
 * fichier, ce qui rend le contournement impossible et non plus seulement
 * déconseillé. Le banc a un cas STRUCTUREL : toute commande inscrite a son
 * entrée ici, et `api.aide` sert la description de la table.
 *
 * Ils sont FERMÉS par construction : une clé absente de `champs` est une
 * erreur qui la NOMME. Un modèle qui invente `opacité` au lieu d'`opacite`
 * doit l'apprendre du message, pas d'un silence.
 */

/**
 * LES CODES D'ERREUR, ÉNUMÉRÉS UNE FOIS.
 *
 * La LISTE est la source, le TYPE en est dérivé — et non l'inverse. C'est ce
 * qui permet à `estApiErreur` de tester l'appartenance à l'exécution : un type
 * TypeScript s'évapore au build, une liste survit. Ajouter un code ici l'ajoute
 * au type ET au filtre, sans qu'on puisse en oublier un (leçon n°79 — dériver
 * de la structure, jamais réénumérer).
 */
export const CODES_ERREUR = [
  'entree-invalide',
  'inconnu',
  'verrou',
  'budget',
  'annule',
  'interne',
] as const

export type CodeErreur = (typeof CODES_ERREUR)[number]

const CODES = new Set<string>(CODES_ERREUR)

/** `x` est-il l'un des codes de la façade ? Testé à l'EXÉCUTION. */
export function estCodeErreur(x: unknown): x is CodeErreur {
  return typeof x === 'string' && CODES.has(x)
}

export interface ApiErreur {
  code: CodeErreur
  message: string
  detail?: unknown
}

export type Reponse<S = unknown> =
  | { ok: true; sortie: S }
  | { ok: false; erreur: ApiErreur }

/** Fabrique la seule forme d'échec que la façade laisse sortir. */
export function erreur(code: CodeErreur, message: string, detail?: unknown): ApiErreur {
  return detail === undefined ? { code, message } : { code, message, detail }
}

export type Schema =
  | { t: 'nombre'; min?: number; max?: number; entier?: boolean }
  | { t: 'texte'; max?: number; motif?: string }
  | { t: 'booleen' }
  | { t: 'enum'; valeurs: readonly string[] }
  | { t: 'liste'; de: Schema; min?: number; max?: number }
  | { t: 'objet'; champs: Readonly<Record<string, Schema>>; requis: readonly string[] }
  | { t: 'union'; de: readonly Schema[] }
  /** Nombre OU liste de paires `[t, p]` OU raccourci nommé — le profil de
   * pression, seule forme qui ne se dit pas dans les briques ci-dessus. */
  | { t: 'pression' }
  /**
   * UN POINT DE TRACÉ : `[x, y]` ou `[x, y, p]`, où `p` est une pression entre
   * 0 et 1.
   *
   * ⚠️ IL EXISTE PARCE QU'UNE `liste` NE SAIT PAS DIRE « le troisième est
   * différent des deux premiers ». `points` était déclaré
   * `liste de liste de nombre`, donc `x` et `y` étaient bornés par rien (ce qui
   * est juste : ce sont des coordonnées) et `p` non plus (ce qui ne l'est pas).
   * Une pression de 7 traversait la validation et descendait dans le troisième
   * canal du trait, où elle multiplie la largeur — pendant que `dessin.chemins`,
   * lui, borne la sienne à [0, 1] par `pression`. Deux portes vers le même
   * canal, deux règles : la façade doit dire la même chose des deux côtés.
   */
  | { t: 'point' }

/** LE CADRE — toute commande géométrique en porte un. */
export type Cadre =
  | { type: 'repere'; id: number }
  | { type: 'boite'; x: number; y: number; w: number; h: number; nd?: number }
  | { type: 'vue' }

/**
 * LE CADRE RÉSOLU — ce que `cadre.ts` en fait, et la seule forme que le reste
 * de la façade manipule.
 *
 * ⚠️ UNITÉS (leçon n°50). Trois référentiels cohabitent ici et chacun est
 * nommé : `xm/ym/wm/hm` sont en unités MONDE du nœud `nd` ; `u` est le facteur
 * monde-par-unité-de-cadre ; les coordonnées de CADRE valent 0..1000 en
 * largeur et 0..`hUnites` en hauteur. `drawZoom` est le zoom de DESSIN qu'un
 * trait posé dans ce cadre portera — il vaut `1000 / wm` par construction,
 * c'est-à-dire l'inverse de `u` : **une unité de cadre = un pixel de dessin**,
 * ce qui fait que `taille: 6` veut dire « 6 unités de cadre » sans conversion.
 */
export interface CadreResolu {
  nd: number
  xm: number
  ym: number
  u: number
  /** Angle du cadre, en radians, au sens de `camera.angle`. */
  a: number
  wm: number
  hm: number
  hUnites: number
  drawZoom: number
}

/** Une commande de la façade. `E` = entrée validée, `S` = sortie JSON. */
export interface Commande<E, S> {
  nom: string
  /**
   * Mutante = elle change le document, donc elle rend un `opId` et alimente le
   * lot ouvert. Les lectures ne passent PAS par l'historique.
   *
   * ⚠️ `opId` A **UNE** SÉMANTIQUE, ET LA VOICI : c'est l'identifiant du PAS
   * D'ANNULATION que la commande a poussé — ce qu'`historique.annuler` défera.
   * `null` quand la commande n'a rien poussé (une modification qui ne modifie
   * rien). Et **si un lot est ouvert, c'est l'identifiant du LOT** : les
   * quarante commandes d'une session de dessin rendent alors le même nombre,
   * parce qu'elles partiront ensemble.
   *
   * Il valait `ids.length` sur `dessin.chemins` et l'id du trait sur
   * `dessin.trait` : un compte d'un côté, un identifiant de l'autre, sous le
   * même nom. Un modèle qui apprenait l'un se trompait sur l'autre, et rien ne
   * l'en avertissait.
   */
  mutante: boolean
  /**
   * DURABLE = ELLE ÉCRIT UNE DONNÉE PERSISTÉE QUE L'HISTORIQUE NE DÉFAIT PAS.
   *
   * ⚠️ IL EXISTE PARCE QUE `mutante` AVAIT PRIS DEUX SENS. Le sien est
   * mécanique et se vérifie (« elle rend un `opId` et alimente le lot ») ; on
   * lui faisait porter en plus une question d'USAGE — « faut-il demander une
   * confirmation ? » —, et les deux ne coïncident pas. `style.oublier` et
   * `style.promptDefinir` ne poussent aucun pas d'annulation, donc
   * `mutante: false` est JUSTE ; mais elles écrivent sur le disque, ⌘Z ne les
   * défait pas, et un modèle qui lisait « non mutante » les croyait sans
   * conséquence. Le kit d'un canevas partait alors sans que rien ne puisse le
   * rendre.
   *
   * Les deux booléens sont donc INDÉPENDANTS, et les quatre combinaisons
   * existent : `dessin.chemins` est mutante et non durable (⌘Z la défait
   * entièrement) ; `style.definir` est durable et non mutante ;
   * `objets.nommer` est les deux (son op de groupe s'annule, le NOM qu'elle
   * inscrit au registre ne revient pas — voir `objets.supprimer`) ;
   * `document.traits` n'est ni l'un ni l'autre.
   *
   * ⚠️ UNE DONNÉE DU DOCUMENT, ET NON LA VUE. Ce qui décrit où l'on REGARDE —
   * la pose de caméra, persistée elle aussi hors historique — n'est pas une
   * donnée du document : `camera.pose`, `camera.cadrer`, `camera.zoomer` et
   * `camera.allerRepere` ne sont donc PAS durables, bien qu'elles partent sur
   * le disque par `persist.markCamera`. Sans cette phrase, la définition
   * mécanique les inclut, et le prochain lecteur tranche dans l'autre sens —
   * ce qui ferait demander une confirmation avant de bouger une vue, alors que
   * rien n'est perdu : le dessin est intact, et un second appel revient.
   *
   * ⚠️ ET IL DÉCRIT CE QUE LA COMMANDE FAIT TOUJOURS, pas ce qu'elle peut
   * faire. `dessin.chemins { objet }` inscrit un nom au registre, donc laisse
   * cette trace-là ; `dessin.chemins` sans `objet` n'écrit rien de durable. Un
   * booléen par commande ne sait pas dire « selon le champ » : il est déclaré
   * `false`, qui est vrai de l'usage ordinaire, et c'est écrit ici pour que
   * personne ne le lise comme une garantie sur le champ `objet`.
   */
  durable: boolean
  entree: Schema
  description: string
  /** Exécution ATOMIQUE : rend la sortie ou jette une `ApiErreur`. */
  executer?(e: E): S
  /**
   * Exécution DÉCOUPABLE. `pas(finMs)` travaille jusqu'à la borne et rend
   * `true` quand il n'y a plus rien à faire.
   *
   * ⚠️ LE GRAIN DE REPRISE EST LE CHEMIN, jamais un morceau de chemin : un
   * `addStroke` ne se coupe pas en deux, et un chemin est borné à 4 096 points
   * par le parseur. Une reprise à l'intérieur d'un trait laisserait un
   * enregistrement à moitié écrit dans le document.
   */
  demarrer?(e: E): {
    pas(finMs: number): boolean
    sortie(): S
    /**
     * CE QUE LA COMMANDE A DÉJÀ FAIT quand la file la coupe en pleine reprise
     * (« Couper » du badge). Optionnel : une commande découpable qui n'écrit
     * rien avant sa `sortie()` n'a rien à dire.
     *
     * ⚠️ IL EXISTE PARCE QU'UNE REPRISE COUPÉE LAISSE DES TRACES. `dessin.chemins`
     * pose ses traits un par un, chacun avec son op d'historique : les vingt-neuf
     * chemins entrés avant la coupure RESTENT au document. Un refus `annule` nu
     * laisserait l'appelant devant un dessin à moitié posé sans savoir lequel —
     * un état sans sortie, exactement ce que la règle UX interdit. Le fruit part
     * dans le `detail` de l'erreur `annule`.
     */
    annule?(): unknown
    /**
     * CE TRAVAIL PILOTE LE RUBAN VIF (rythme `vivant`). La file en a besoin
     * pour ne pas se bloquer sur son propre geste : pendant le vivant,
     * `gesteEnCours()` répond vrai parce que la façade EST le geste.
     */
    vivante?: boolean
  }
}

/** Le schéma d'une commande SANS entrée — une seule écriture pour toutes.
 * Fermé comme les autres : une clef passée à une commande qui n'en attend
 * aucune est REFUSÉE et nommée, pas ignorée. */
export const VIDE: Schema = { t: 'objet', champs: {}, requis: [] }

/** Le cadre, en schéma. Réutilisé par toutes les commandes géométriques. */
export const S_CADRE: Schema = {
  t: 'union',
  de: [
    { t: 'objet', champs: { type: { t: 'enum', valeurs: ['repere'] }, id: { t: 'nombre', entier: true, min: 0 } }, requis: ['type', 'id'] },
    {
      t: 'objet',
      champs: {
        type: { t: 'enum', valeurs: ['boite'] },
        x: { t: 'nombre' }, y: { t: 'nombre' },
        w: { t: 'nombre', min: 1e-300 }, h: { t: 'nombre', min: 1e-300 },
        nd: { t: 'nombre', entier: true, min: 0 },
      },
      requis: ['type', 'x', 'y', 'w', 'h'],
    },
    { t: 'objet', champs: { type: { t: 'enum', valeurs: ['vue'] } }, requis: ['type'] },
  ],
}

/**
 * LE PROFIL DE STYLE — les cinq champs que toute commande de dessin accepte,
 * écrits UNE fois et étalés là où ils servent.
 *
 * ⚠️ LA LISTE DES BROSSES EST CELLE DE `BrushKind` (`src/types.ts`), recopiée
 * ici parce qu'un type TypeScript s'évapore au build et qu'un `enum` de schéma
 * doit vivre à l'exécution. Depuis L2a (bibliothèque vivante) elle est
 * DOCUMENTAIRE : c'est l'énumération que le modèle voit, mais l'existence d'une
 * brosse se juge à l'usage, sur la table du moteur (`tools.resoudreBrosse`) — une
 * brosse ajoutée au moteur et oubliée ici reste utilisable, elle manque seulement
 * à la liste montrée ; un nom inconnu est REFUSÉ « inconnu », bruyamment.
 *
 * `aerographe` (moteur de brosses, D1, le premier trait DOUX) est accepté par la
 * façade SANS le drapeau « Expérimental » : ce drapeau ne règle que la
 * BIBLIOTHÈQUE de l'interface (`experimentalActif`, prefs.ts), et un appelant
 * de l'API qui nomme l'Aérographe le demande explicitement. Le prix est le même
 * qu'à la main (au-delà d'une quarantaine de grands traits doux à l'écran, la
 * frame ralentit — D3′).
 */
export const BROSSES = [
  'pen', 'paint', 'tech', 'highlight', 'crayon', 'crayonGras', 'fusain', 'bille',
  'plume', 'calligraphie', 'monoligne', 'traceur', 'marqueur', 'feutre',
  'pinceauSouple', 'pinceauSec', 'aerographe',
] as const

/**
 * LES BORNES DU PROFIL, EXPORTÉES — parce que la RELECTURE d'un kit de style
 * rangé sur le disque ne passe par aucun schéma et doit pourtant appliquer les
 * mêmes (`chargerKit`, `src/api/style.ts`). Deux jeux de bornes auraient laissé
 * entrer par le disque ce que la façade refuse à l'entrée : un preset de brosse
 * inconnue traverse alors jusqu'à `brushParams`, qui jette — et un problème de
 * DONNÉES ressortirait en `interne`, c'est-à-dire « la façade a un bug ».
 */
export const BORNES_STYLE = {
  taille: { min: 0.1, max: 4000 },
  opacite: { min: 0.01, max: 1 },
  nom: { max: 64 },
  /** Le prompt système du canevas. Il est ici et non dans `style.ts` parce que
   * ce module-ci ne peut pas importer celui-là (le cycle) alors que l'inverse
   * marche : la valeur vit du côté qui peut être LU par les deux. */
  prompt: { max: 8000 },
} as const

/** Le motif d'une couleur hex — une seule écriture pour le schéma et pour la
 * relecture défensive du kit. */
export const MOTIF_HEX = '^#[0-9a-fA-F]{6}$'

/**
 * LA BROSSE D'UN PROFIL (L2a, bibliothèque vivante) — une brosse d'USINE par son
 * identifiant (`BROSSES`, l'énumération que le modèle voit), OU une brosse PERSO
 * par son NOM (« Encre fine ») ou son identifiant (`perso-…`). Le texte libre
 * n'est borné ici qu'en longueur : l'EXISTENCE se juge à l'usage
 * (`profilDuStyle`, `style.definir`), qui refuse « inconnu » en nommant les
 * brosses connues — une brosse perso naît et meurt pendant la session, une
 * énumération figée au chargement des schémas mentirait.
 */
const S_BROSSE: Schema = {
  t: 'union',
  de: [{ t: 'enum', valeurs: BROSSES }, { t: 'texte', max: BORNES_STYLE.nom.max }],
}

const S_PROFIL_STYLE: Readonly<Record<string, Schema>> = {
  style: { t: 'texte', max: BORNES_STYLE.nom.max },
  brosse: S_BROSSE,
  taille: { t: 'nombre', ...BORNES_STYLE.taille },
  couleur: { t: 'texte', max: 9, motif: MOTIF_HEX },
  opacite: { t: 'nombre', ...BORNES_STYLE.opacite },
}

/** `BrushOptions` en schéma — l'échappatoire brute de `dessin.trait`. */
export const S_PROFIL_BRUT: Schema = {
  t: 'objet',
  champs: {
    size: { t: 'nombre', min: 0.01, max: 4000 },
    thinning: { t: 'nombre', min: -1, max: 1 },
    streamline: { t: 'nombre', min: 0, max: 1 },
    simulatePressure: { t: 'booleen' },
    minRadius: { t: 'nombre', min: 0, max: 1000 },
    taperStart: { t: 'nombre', min: 0, max: 4000 },
    taperEnd: { t: 'nombre', min: 0, max: 4000 },
    taperTip: { t: 'nombre', min: 0, max: 1 },
    tip: { t: 'enum', valeurs: ['round', 'flat'] },
  },
  requis: ['size', 'thinning', 'streamline', 'simulatePressure'],
}

/**
 * ⚠️ LES TROIS BORNES DE CE SCHÉMA SONT LE CONTRAT DE `file.ts`, pas un
 * confort. La validation ne se découpe pas : ce qui la garde sous le budget de
 * 3 ms est la taille BORNÉE de ce qu'elle descend. `d` ≤ 20 000 caractères,
 * 64 chemins par appel, et pour `dessin.trait` `POINTS_MAX_BEZIER` points —
 * la MÊME constante que celle qui borne la sortie du générateur de courbes,
 * lue et non réécrite (leçon n°66).
 */
/**
 * LE PLAFOND D'UN CHEMIN SVG, en caractères — et il est EXPORTÉ parce que
 * `document.trait` doit rendre un `d` que `dessin.chemins` accepte. La symétrie
 * lecture/écriture que la spec promet n'est pas une intention : elle est bornée
 * par ce nombre-ci, et le relecteur le LIT au lieu d'en recopier un second qui
 * divergerait au premier ajustement (leçon n°79).
 */
export const D_MAX = 20000

const SCHEMA_CHEMINS: Schema = {
  t: 'objet',
  champs: {
    cadre: S_CADRE,
    calqueId: { t: 'nombre', entier: true, min: 0 },
    objet: { t: 'texte', max: 120 },
    chemins: {
      t: 'liste', min: 1, max: 64,
      de: {
        t: 'objet',
        champs: { d: { t: 'texte', max: D_MAX }, ...S_PROFIL_STYLE, pression: { t: 'pression' } },
        requis: ['d'],
      },
    },
  },
  requis: ['chemins'],
}

const SCHEMA_TRAIT: Schema = {
  t: 'objet',
  champs: {
    cadre: S_CADRE,
    calqueId: { t: 'nombre', entier: true, min: 0 },
    profil: S_PROFIL_BRUT,
    ...S_PROFIL_STYLE,
    points: {
      t: 'liste', min: 1, max: POINTS_MAX_BEZIER,
      de: { t: 'point' },
    },
  },
  requis: ['points'],
}

/**
 * LES FORMES PARFAITES DE `dessin.primitive`.
 *
 * La LISTE est la source, le TYPE en est dérivé — comme `CODES_ERREUR`, et pour
 * la même raison : un type TypeScript s'évapore au build, une liste survit et
 * peut être citée par un message d'erreur (leçon n°79).
 */
export const FORMES = [
  'ligne', 'polyligne', 'polygone', 'rectangle', 'carre',
  'ellipse', 'cercle', 'arc', 'etoile', 'bezier',
] as const
export type Forme = (typeof FORMES)[number]

/**
 * LES CHAMPS OBLIGATOIRES PAR FORME. Une table et non un `switch` : c'est elle
 * que le message d'erreur cite, donc la liste que le modèle lit est LA liste
 * que le code exige — pas une seconde énumération à tenir d'accord (n°79).
 *
 * ⚠️ `rectangle` PREND SES DEUX COINS et non un centre plus une taille : c'est
 * la signature de `rectPoints` dans `src/primitives.ts`, et l'API n'invente pas
 * un second paramétrage de la même forme. `carre`, lui, prend un centre et un
 * côté — parce que c'est ainsi qu'on le nomme, et parce que la conversion tient
 * en une ligne au site d'appel.
 *
 * ⚠️ CETTE TABLE NE REMPLACE PAS LE SCHÉMA, elle le COMPLÈTE. Le schéma dit ce
 * qu'un champ a le droit de valoir (`cotes` entier de 3 à 64, `coins` ≥ 0) et
 * refuse tout champ qu'il ne connaît pas ; la table dit lesquels une forme
 * DONNÉE exige. Un schéma seul ne sait pas dire « `r` est obligatoire pour un
 * cercle et interdit de sens pour une ligne » — c'est une contrainte entre
 * champs, et elle vit ici.
 */
export const REQUIS_PAR_FORME: Readonly<Record<Forme, readonly string[]>> = {
  ligne: ['x1', 'y1', 'x2', 'y2'],
  polyligne: ['sommets'],
  polygone: ['cx', 'cy', 'r', 'cotes'],
  rectangle: ['x1', 'y1', 'x2', 'y2'],
  carre: ['cx', 'cy', 'cote'],
  ellipse: ['cx', 'cy', 'rx', 'ry'],
  cercle: ['cx', 'cy', 'r'],
  arc: ['cx', 'cy', 'r', 'a0', 'a1'],
  etoile: ['cx', 'cy', 'rExt', 'rInt', 'branches'],
  bezier: ['x1', 'y1', 'cx1', 'cy1', 'cx2', 'cy2', 'x2', 'y2'],
}

/**
 * LES CHAMPS COMMUNS À TOUTES LES FORMES — cadrage, calque, nom, style. Ils ne
 * décrivent aucune géométrie, donc aucune forme ne les ignore.
 */
const CHAMPS_COMMUNS: readonly string[] = [
  'cadre', 'calqueId', 'objet', 'forme',
  'style', 'brosse', 'taille', 'couleur', 'opacite', 'pression',
]

/**
 * LES CHAMPS GÉOMÉTRIQUES FACULTATIFS QUE CHAQUE FORME SAIT LIRE — ce que
 * `REQUIS_PAR_FORME` n'exige pas mais que la forme HONORE.
 *
 * ⚠️ `rotation` N'EST PAS COMMUNE, ET C'EST TOUT L'INTÉRÊT DE CETTE TABLE.
 * `cercle` l'ignore délibérément (il est invariant par rotation autour de son
 * centre, et le faire tourner quand même changerait ses octets sans changer sa
 * géométrie — leçon n°76). L'écrire dans une liste commune la ferait accepter
 * puis jeter en silence sur `cercle`, ce qui est précisément le mode d'échec
 * que cette tranche ferme.
 *
 * `coins` n'est lu que par les deux formes rectangulaires.
 */
const OPTIONNELS_PAR_FORME: Readonly<Record<Forme, readonly string[]>> = {
  ligne: ['rotation'],
  polyligne: ['rotation'],
  polygone: ['rotation'],
  rectangle: ['coins', 'rotation'],
  carre: ['coins', 'rotation'],
  ellipse: ['rotation'],
  cercle: [],
  arc: ['rotation'],
  etoile: ['rotation'],
  bezier: ['rotation'],
}

/**
 * CE QU'UNE FORME LIT DE GÉOMÉTRIE, EN CLAIR — la phrase que le refus cite.
 *
 * Les champs de cadrage et de style en sont ABSENTS à dessein : toute forme les
 * accepte, les répéter dans chaque message noierait le champ fautif sous neuf
 * noms qui ne sont pas en cause. Le message dit donc la géométrie, puis renvoie
 * le reste à une catégorie.
 */
export function geometrieDe(f: Forme): string {
  return [...REQUIS_PAR_FORME[f], ...OPTIONNELS_PAR_FORME[f]].join(', ')
}

/**
 * TOUT CE QU'UNE FORME ACCEPTE — communs + requis + facultatifs, DÉRIVÉ des
 * trois tables au lieu d'être une quatrième énumération (leçon n°79).
 *
 * ⚠️ ELLE EXISTE PARCE QU'UN SCHÉMA PLAT DIT OUI À CE QU'IL VA JETER. Le
 * schéma déclare tous les champs géométriques du monde, puisqu'il doit servir
 * dix formes ; il acceptait donc `{ forme: 'cercle', cx, cy, r, coins: 40 }` et
 * la commande jetait `coins` sans un mot. Pour un modèle, c'est le pire mode
 * d'échec qui soit : il croit avoir arrondi son cercle, la sortie dit « ok », et
 * rien nulle part ne le détrompe. Un champ de trop est maintenant REFUSÉ, et le
 * refus le NOMME avec ce que la forme accepte à la place.
 *
 * Le refus est `entree-invalide` et non un avertissement : c'est une demande
 * qui ne peut pas être honorée telle qu'elle est écrite, et la corriger est du
 * ressort de l'appelant.
 */
export const CHAMPS_PAR_FORME: Readonly<Record<Forme, ReadonlySet<string>>> = (() => {
  // La boucle porte sur `FORMES`, donc la table est TOTALE par construction :
  // une forme ajoutée à la liste reçoit son entrée ici sans qu'on y pense, et
  // ne compile pas tant qu'elle manque à `REQUIS_PAR_FORME` ou à
  // `OPTIONNELS_PAR_FORME`, qui sont tous deux des `Record<Forme, …>`.
  const table = {} as Record<Forme, ReadonlySet<string>>
  for (const f of FORMES) {
    table[f] = new Set<string>([
      ...CHAMPS_COMMUNS, ...REQUIS_PAR_FORME[f], ...OPTIONNELS_PAR_FORME[f],
    ])
  }
  return table
})()

/**
 * ⚠️ LES BORNES DE CE SCHÉMA SONT CE QUI REND LA COMMANDE ATOMIQUE. `executer`
 * est réservé à ce qui est borné par construction (contrat de `file.ts`) : ici,
 * `cotes` ≤ 64, `branches` ≤ 32 et `sommets` ≤ 256 plafonnent le nombre de
 * points qu'un générateur peut rendre, donc le coût de la commande est connu à
 * l'écriture du schéma. Les DEUX plafonds de côtés sont ceux des générateurs
 * (`polygonePoints`, `etoilePoints`) : les recopier plus haut ferait passer par
 * la façade une demande que le générateur refuserait ensuite en `RangeError`,
 * c'est-à-dire un refus deux fois écrit et une fois faux.
 */
const SCHEMA_PRIMITIVE: Schema = {
  t: 'objet',
  champs: {
    cadre: S_CADRE,
    calqueId: { t: 'nombre', entier: true, min: 0 },
    objet: { t: 'texte', max: 120 },
    forme: { t: 'enum', valeurs: FORMES },
    ...S_PROFIL_STYLE,
    /**
     * ⚠️ UN NOMBRE, ET NON LE PROFIL DE `dessin.chemins`. Les générateurs de
     * `src/primitives.ts` portent UNE pression, recopiée dans chaque point :
     * accepter ici le `{ t: 'pression' }` des chemins — une rampe, une liste de
     * paires — laisserait la façade dire oui à une variation qu'elle
     * remplacerait ensuite par 0,5 en silence. Un schéma qui promet plus que le
     * code ne tient est pire qu'un schéma étroit.
     */
    pression: { t: 'nombre', min: 0, max: 1 },
    x1: { t: 'nombre' }, y1: { t: 'nombre' }, x2: { t: 'nombre' }, y2: { t: 'nombre' },
    cx1: { t: 'nombre' }, cy1: { t: 'nombre' }, cx2: { t: 'nombre' }, cy2: { t: 'nombre' },
    cx: { t: 'nombre' }, cy: { t: 'nombre' },
    r: { t: 'nombre', min: 1e-6 }, rx: { t: 'nombre', min: 1e-6 }, ry: { t: 'nombre', min: 1e-6 },
    cote: { t: 'nombre', min: 1e-6 },
    /** Rayon des coins arrondis d'un `rectangle` ou d'un `carre`. `0` = coins
     * vifs ; au-delà de la moitié du plus petit côté, `rectArrondiPoints`
     * ÉCRÊTE — la forme reste dans sa boîte au lieu de se croiser elle-même. */
    coins: { t: 'nombre', min: 0 },
    cotes: { t: 'nombre', entier: true, min: 3, max: 64 },
    branches: { t: 'nombre', entier: true, min: 3, max: 32 },
    rExt: { t: 'nombre', min: 1e-6 }, rInt: { t: 'nombre', min: 1e-6 },
    /**
     * Degrés — l'unité qu'un modèle écrit. Convertis en radians au seul site
     * d'appel des générateurs, qui eux travaillent en radians comme tout
     * `src/primitives.ts`.
     *
     * ⚠️ `rotation` PIVOTE AUTOUR DU CENTRE DE LA FORME, **sauf pour une
     * `polyligne`, qui pivote autour de son PREMIER SOMMET**. Ce n'est pas un
     * oubli : une polyligne ouverte n'a pas de centre — ni centroïde de sommets
     * ni milieu de boîte ne décrivent quoi que ce soit qu'un modèle ait
     * demandé —, alors que son premier sommet est le point qu'il a écrit en
     * premier et qu'il voit. Un modèle qui attendrait le centroïde recevrait
     * une figure déplacée sans savoir pourquoi ; il le lit ici.
     *
     * `cercle` IGNORE `rotation` (il est invariant par rotation autour de son
     * centre, et le faire tourner quand même changerait ses OCTETS sans changer
     * sa géométrie — leçon n°76). `arc` la prend comme un vrai pivot, en plus
     * de ses `a0`/`a1`.
     */
    /**
     * ⚠️ ±3 600°, ET CE PLAFOND EST UNE GARDE DE COÛT, PAS UN GOÛT. La densité
     * d'un `arc` est une FRACTION de celle d'un cercle (`nArc`,
     * `commandes/dessin.ts`) : elle suit l'ouverture, donc un `a1` de 10⁶ ou de
     * 10³⁰⁰ demanderait un nombre de points du même ordre, dans une commande
     * ATOMIQUE que la file ne sait pas découper. Dix tours de part et d'autre
     * couvrent tout ce qu'un arc décrit, et le refus NOMME le champ au lieu de
     * laisser l'onglet mourir. Le générateur porte le MÊME plafond de son côté,
     * parce qu'un plafond de schéma ne protège que cet appelant-ci.
     *
     * `rotation` n'en a pas besoin : elle ne gouverne aucune densité, elle
     * tourne des points déjà comptés.
     */
    a0: { t: 'nombre', min: -3600, max: 3600 }, a1: { t: 'nombre', min: -3600, max: 3600 },
    rotation: { t: 'nombre' },
    /**
     * ⚠️ 256 SOMMETS ET NON 512, et le chiffre se calcule : `polyPoints`
     * densifie à seize échantillons par segment, donc 256 sommets font
     * 4 081 points — juste sous `POINTS_MAX_BEZIER`. Annoncer 512 laisserait la
     * moitié du domaine déclaré se faire refuser en `budget` après coup,
     * c'est-à-dire un mur d'usage à l'intérieur du contrat (leçon n°48). Une
     * polyligne plus longue se pose par `dessin.chemins`, dont la densité suit
     * la taille de brosse au lieu d'être fixe.
     */
    sommets: { t: 'liste', min: 2, max: 256, de: { t: 'liste', min: 2, max: 2, de: { t: 'nombre' } } },
  },
  requis: ['forme'],
}

/**
 * L'ENTRÉE DES DEUX COMMANDES DE VISION (T7), écrite UNE fois : `vision.vue`
 * n'est que `vision.capturer` dont le cadre est forcé à la vue.
 *
 * ⚠️ `largeurPx` EST LA LARGEUR DE L'IMAGE, en pixels, et la hauteur s'en
 * DÉDUIT par la forme du cadre (`hUnites`) — elle n'est pas un second réglage.
 * C'est la conséquence directe de la convention du cadre « mille » : 1000
 * unités de cadre = la largeur du cadre, donc `largeurPx / 1000` est le seul
 * facteur de conversion de toute la chaîne de capture (leçon n°50 — un nombre
 * sans son référentiel ne veut rien dire, celui-ci a le sien dans son nom).
 *
 * Le plafond de 2048 n'est pas le plafond de l'exporteur (12 Mpx, lu au
 * runtime) : c'est celui d'une image qu'un modèle de vision lit encore. Un
 * cadre très allongé peut faire dépasser le second sans toucher au premier —
 * `vision.capturer` le refuse alors AVANT de redimensionner quoi que ce soit.
 */
const CHAMPS_CAPTURE_VUE: Readonly<Record<string, Schema>> = {
  largeurPx: { t: 'nombre', entier: true, min: 32, max: 2048 },
  fond: { t: 'booleen' },
  format: { t: 'enum', valeurs: ['png', 'jpeg'] },
  annoter: {
    t: 'objet',
    champs: {
      grille: { t: 'nombre', min: 1, max: 1000 },
      graduations: { t: 'booleen' },
      objets: { t: 'booleen' },
    },
    requis: [],
  },
}

const SCHEMA_CAPTURE: Schema = {
  t: 'objet',
  champs: { cadre: S_CADRE, ...CHAMPS_CAPTURE_VUE },
  requis: [],
}

/**
 * `vision.vue` EST `vision.capturer` MOINS LE CADRE, et le schéma le dit —
 * il est DÉRIVÉ du même littéral, jamais réécrit à côté. Laisser `vision.vue`
 * accepter un `cadre` qu'il remplace ensuite par la vue serait la faute que la
 * façade refuse partout ailleurs : deux façons de dire la même chose dont une
 * seule gagne, en silence. Ici la clé est refusée en NOMMANT `vision.capturer`.
 */
const SCHEMA_CAPTURE_VUE: Schema = {
  t: 'objet',
  champs: CHAMPS_CAPTURE_VUE,
  requis: [],
}

/* ═══════════════════ T8 — lot, brouillon, objets, calques ═══════════════ */

/**
 * LE NOM D'UN OBJET, en schéma — écrit UNE fois pour ses trois commandes.
 * 120 caractères : `RegistreObjets` coupe au même chiffre à la RELECTURE d'une
 * méta (qui, elle, ne passe par aucun schéma), et les deux bornes disent la
 * même chose du même champ.
 */
const S_NOM_OBJET: Schema = { t: 'texte', max: 120 }

/**
 * LE PLAFOND DE MEMBRES D'UN OBJET — combien de traits une commande de la
 * façade groupe, déplace, recolore ou efface **en un seul pas**.
 *
 * ⚠️ CE CHIFFRE EST MESURÉ, PAS DÉRIVÉ, et il a changé pour cette raison. Il
 * valait d'abord `64 × 64` = 4 096, « ce que `dessin.chemins` peut poser en un
 * appel » — une dérivation élégante et fausse : elle décrivait ce qu'on peut
 * POSER, alors que ce plafond borne ce qu'on peut RETOUCHER, et les deux n'ont
 * pas le même coût. Au banc, sur un document d'environ 4 500 traits dont les
 * tuiles sont cuites, un objet de 4 096 traits coûtait 98 puis 108 ms au temps
 * mur pour un simple déplacement : au niveau d'une capture d'image, c'est-à-dire
 * du pas le plus cher de toute la façade.
 *
 * À 2 048, la même mesure donne **65 ms pour un déplacement et 74 ms pour une
 * suppression** (temps mur, donc plancher compris : aller-retour de pilotage
 * plus une frame de drainage). Le cas de banc les tient sous 100 ms.
 *
 * ⚠️ LE FACTEUR DOMINANT N'EST PAS LE NOMBRE DE TRAITS, c'est le nombre de
 * TUILES CUITES : `moveStrokes` invalide les tuiles trait par trait, et sur un
 * document jamais capturé les mêmes 4 096 traits ne coûtent que 21 ms. Le
 * plafond borne donc le pire cas, pas le cas courant — et c'est bien le pire
 * cas qu'une commande atomique doit tenir.
 *
 * ⚠️ IL EST FRANCHISSABLE PAR ACCUMULATION, et c'est assumé. `dessin.chemins
 * { objet }` (jusqu'à 4 096 traits en un appel) puis `objets.nommer` sous le
 * même nom ajoutent au MÊME groupe : un objet peut donc dépasser ce plafond et
 * devenir irretouchable d'un bloc. La sortie est celle que la convention de
 * nommage offre déjà — renommer un sous-ensemble sous `nom/partie` —, et c'est
 * exactement ce que le refus indique.
 *
 * ⚠️ `?legacy=1` (l'ancien moteur, un mesh par trait) n'entre pas dans ce
 * chiffre : c'est un repli de secours, et le `mounted.indexOf` de `removeStroke`
 * y rend une suppression de masse quadratique. Hors périmètre de la façade,
 * dit ici pour que personne ne prenne la mesure ci-dessus pour universelle.
 */
export const OBJET_MEMBRES_MAX = 2048

const SCHEMA_OBJET_NOMMER: Schema = {
  t: 'objet',
  champs: {
    ids: { t: 'liste', min: 1, max: OBJET_MEMBRES_MAX, de: { t: 'nombre', entier: true, min: 0 } },
    nom: S_NOM_OBJET,
    tags: { t: 'liste', max: 32, de: { t: 'texte', max: 40 } },
  },
  requis: ['ids', 'nom'],
}

/**
 * ⚠️ CE SCHÉMA NE PORTE NI `opacite` NI `calqueId`, ET C'EST UN REFUS ASSUMÉ.
 * La spec §4 les liste ; aucun des deux n'a de chemin d'annulation dans le
 * moteur d'aujourd'hui — l'op `recolor` ne porte que la couleur, et déplacer
 * un trait d'un calque à l'autre n'existe que par `layer-paste` / `layer-merge`,
 * qui **créent** de nouveaux traits. Les livrer sans op mettrait le document et
 * sa pile en désaccord (leçon n°36). Absents du schéma, ils reçoivent le refus
 * fermé standard, qui les NOMME — jamais un succès amputé.
 */
/**
 * LE DOMAINE D'UNE LONGUEUR DE CADRE, en unités de cadre — et c'est le mur
 * d'ENTRÉE, celui qui refuse avant tout calcul.
 *
 * ⚠️ IL EXISTE PARCE QU'UN NOMBRE « FINI » NE SUFFIT PAS. `dx: 1e308` passe la
 * validation (il est fini), puis la conversion vers le monde le multiplie par
 * `u` et rend `Infinity` : la commande refusait alors APRÈS avoir recoloré. Le
 * corps garde son test de finitude — lui borne ce que le CADRE fait du nombre,
 * celui-ci borne ce que le MODÈLE écrit —, mais l'entrée absurde n'a plus
 * besoin d'aller jusque-là.
 *
 * 10^12 unités de cadre, c'est un milliard de fois la largeur du cadre : rien
 * de ce qu'un dessin demande, et très loin sous le domaine du f64 après
 * multiplication par `u`.
 */
const S_LONGUEUR_CADRE: Schema = { t: 'nombre', min: -1e12, max: 1e12 }

const SCHEMA_OBJET_MODIFIER: Schema = {
  t: 'objet',
  champs: {
    /**
     * ⚠️ LE CADRE EST ICI PARCE QUE LE REFUS DE LA COMMANDE LE CONSEILLAIT
     * DÉJÀ. Un objet dont les traits sont nés dans un nœud profond fait refuser
     * `objets.modifier` — les unités de deux référentiels ne s'additionnent
     * pas —, et le message dit « donne un cadre de ce nœud-là (cadre.nd) ». Le
     * schéma, lui, était FERMÉ sans champ `cadre` : suivre le conseil rendait
     * « clé inconnue : cadre ». Deux refus qui se contredisent valent moins
     * qu'un seul, et c'est celui de la commande qui avait raison.
     *
     * `objets.lister`, `document.traits` et `document.trait` le prennent tous
     * de la même façon — un cadre d'appel qui l'emporte sur celui de la
     * session, sans le changer.
     */
    cadre: S_CADRE,
    nom: S_NOM_OBJET,
    couleur: { t: 'texte', max: 9, motif: MOTIF_HEX },
    deplacer: {
      t: 'objet',
      champs: { dx: S_LONGUEUR_CADRE, dy: S_LONGUEUR_CADRE },
      requis: ['dx', 'dy'],
    },
    echelle: {
      t: 'objet',
      champs: { k: { t: 'nombre', min: 1e-6, max: 1e6 }, cx: S_LONGUEUR_CADRE, cy: S_LONGUEUR_CADRE },
      requis: ['k'],
    },
    rotation: { t: 'nombre', min: -3600, max: 3600 },
  },
  requis: ['nom'],
}

/* ─────────── T9 : le kit de style, le texte, la lecture du document ─────────── */

/** Le NOM d'un preset. Son plafond est celui que `chargerKit` applique à la
 * relecture (`NOM_MAX`, `src/api/style.ts`) : une seule borne, deux portes. */
const S_NOM_PRESET: Schema = { t: 'texte', max: BORNES_STYLE.nom.max }

/**
 * UN PRESET SE DÉFINIT AVEC LES CHAMPS DU PROFIL DE STYLE, ET AVEC EUX SEULS —
 * `brosse`, `taille`, `couleur` et `opacite` sont LUS dans `S_PROFIL_STYLE`,
 * jamais recopiés. La liste des seize brosses n'existe donc qu'une fois : une
 * brosse ajoutée au moteur et déclarée là-haut est utilisable ici le même jour,
 * et il n'y a pas de seconde liste à oublier (leçon n°79).
 */
const SCHEMA_STYLE_DEFINIR: Schema = {
  t: 'objet',
  champs: {
    nom: S_NOM_PRESET,
    brosse: S_PROFIL_STYLE.brosse!,
    taille: S_PROFIL_STYLE.taille!,
    couleur: S_PROFIL_STYLE.couleur!,
    opacite: S_PROFIL_STYLE.opacite!,
  },
  requis: ['nom', 'brosse', 'taille', 'couleur'],
}

const SCHEMA_STYLE_OUBLIER: Schema = {
  t: 'objet', champs: { nom: S_NOM_PRESET }, requis: ['nom'],
}

/** Le plafond du prompt du canevas — le MÊME à l'entrée et à la RELECTURE d'une
 * méta trafiquée, qui, elle, ne passe par aucun schéma (`chargerKit`). */
const SCHEMA_STYLE_PROMPT: Schema = {
  t: 'objet', champs: { texte: { t: 'texte', max: BORNES_STYLE.prompt.max } }, requis: ['texte'],
}

/**
 * LE TEXTE.
 *
 * ⚠️ IL NE PREND NI `brosse` NI la `taille` DU PROFIL DE STYLE, et l'omission
 * est le contrat : une lettre est posée PLEINE, en aplat opaque (`main.ts`, le
 * poseur de bloc), pas avec une brosse du dessinateur. `taille` désigne donc
 * ici le CORPS du texte, en unités de cadre — un même mot pour deux grandeurs
 * aurait fait apprendre au modèle la mauvaise. Un `style` de preset reste
 * accepté : il n'y sert qu'à la couleur (et à l'opacité, en contour). PLEIN par
 * défaut ; `contour: true` pose le texte en contour et honore alors `epaisseur`
 * et `opacite`, qu'en plein la réponse déclare ignorées (`avertissements`).
 */
const SCHEMA_TEXTE: Schema = {
  t: 'objet',
  champs: {
    cadre: S_CADRE,
    calqueId: { t: 'nombre', entier: true, min: 0 },
    objet: { t: 'texte', max: 120 },
    x: { t: 'nombre' },
    /**
     * ⚠️ `y` EST LA PREMIÈRE LIGNE, PAS LE CENTRE DU BLOC — et c'est délibéré.
     * La hauteur d'un bloc ne se connaît qu'APRÈS sa mise en page (elle dépend
     * de la police, de l'interligne et de la césure) : promettre un centre
     * obligerait l'appelant à deviner combien de lignes son texte fera pour
     * savoir où il atterrira. `y` est donc la ligne de DÉPART, prévisible sans
     * rien composer ; `x`, lui, est bien le centre horizontal de la colonne.
     */
    y: { t: 'nombre' },
    /**
     * LE PLAFOND D'UN BLOC POSÉ PAR L'API, ET IL EST MESURÉ.
     *
     * `dessin.texte` est ATOMIQUE — une mise en page ne se coupe pas en deux, et
     * une reprise à l'intérieur laisserait la moitié d'un mot au document — donc
     * son coût doit tenir dans une frame par CONSTRUCTION, et non par chance.
     * Mesuré au banc sur le MacBook Air (le plancher de conception), en lisant
     * le PAS de la file et non le temps mur : 60 caractères = 3,9 ms, 120 = 5,2,
     * 180 = 6,5, 240 = 8,4, 300 = 8,9. Soit ~2,6 ms fixes et 0,021 ms par
     * caractère, donc ~11 ms à 400 — sous les 16 ms d'une frame, avec la marge
     * qu'un document plus dense demandera.
     *
     * Le module de texte, lui, accepte mille caractères au clavier : là, les
     * glyphes arrivent un par un et rien n'est atomique. Un texte plus long se
     * pose en plusieurs appels.
     */
    texte: { t: 'texte', max: 400 },
    police: { t: 'texte', max: 64 },
    /** Le CORPS, en unités de cadre. Les bornes serrées vivent dans
     * `TEXTE_BORNES` et s'appliquent après conversion en px de dessin — elles
     * dépendent du zoom courant, donc elles ne peuvent pas s'écrire ici. */
    taille: { t: 'nombre', min: 0.01, max: 1e6 },
    /** Largeur utile du bloc, en unités de cadre — c'est elle qui décide du
     * retour à la ligne. Absente, elle serre le texte autour de `x`. */
    largeur: { t: 'nombre', min: 0.01, max: 1e6 },
    alignement: { t: 'enum', valeurs: ['gauche', 'centre', 'droite', 'justifie'] },
    style: S_PROFIL_STYLE.style!,
    couleur: S_PROFIL_STYLE.couleur!,
    opacite: S_PROFIL_STYLE.opacite!,
    /** L'attribut Contour : absent ou faux = lettres pleines. */
    contour: { t: 'booleen' },
    /** Épaisseur du contour, en unités de cadre (lue en contour seulement). */
    epaisseur: { t: 'nombre', min: 0.0001, max: 1e6 },
  },
  requis: ['x', 'y', 'texte', 'taille'],
}

/** Le filtre de `document.traits` : une boîte EN UNITÉS DE CADRE, dans laquelle
 * le trait doit avoir quelque chose. Absente, c'est le cadre entier. */
const S_BOITE_CADRE: Schema = {
  t: 'objet',
  champs: { x: S_LONGUEUR_CADRE, y: S_LONGUEUR_CADRE, w: { t: 'nombre', min: 0, max: 1e12 }, h: { t: 'nombre', min: 0, max: 1e12 } },
  requis: ['x', 'y', 'w', 'h'],
}

const SCHEMA_DOC_TRAITS: Schema = {
  t: 'objet',
  champs: {
    cadre: S_CADRE,
    boite: S_BOITE_CADRE,
    calqueId: { t: 'nombre', entier: true, min: 0 },
    objet: S_NOM_OBJET,
    max: { t: 'nombre', entier: true, min: 1, max: 5000 },
  },
  requis: [],
}

const SCHEMA_DOC_TRAIT: Schema = {
  t: 'objet',
  champs: { id: { t: 'nombre', entier: true, min: 0 }, cadre: S_CADRE },
  requis: ['id'],
}

/**
 * LES MODES DE FUSION, DÉRIVÉS DE `SHADER_MODE` et jamais réénumérés — c'est la
 * seule table du moteur qui porte les vingt-six `BlendKind` à l'EXÉCUTION (un
 * type TypeScript s'évapore au build). Une recopie ici aurait offert huit modes
 * sur vingt-six, et le modèle aurait appris que les dix-huit autres n'existent
 * pas (leçon n°79).
 */
const S_FUSION: Schema = { t: 'enum', valeurs: Object.keys(SHADER_MODE) }

/**
 * CE QUE LA TABLE DIT D'UNE COMMANDE — les quatre champs, et LA SEULE écriture
 * de chacun. `Commande` (plus haut) et `FicheCommande` (`commandes/meta.ts`)
 * les reprennent ; `fiche()` juste en dessous les étale dans le littéral de la
 * commande, si bien qu'aucun fichier de commande n'a plus à les recopier.
 */
export interface FicheSchema {
  entree: Schema
  description: string
  mutante: boolean
}

/**
 * LES COMMANDES DURABLES — celles qui écrivent une donnée persistée que
 * l'historique ne défait pas. Voir le champ `durable` de `Commande` pour ce que
 * le mot dit exactement, et pourquoi il ne se confond pas avec `mutante`.
 *
 * ⚠️ UNE LISTE ET NON UN CHAMP PAR ENTRÉE. Sept noms se lisent d'un coup et se
 * vérifient à l'œil ; quarante-six `durable: false` se recopient sans se
 * relire, et le jour où l'un devrait être `true` personne ne s'en aperçoit —
 * c'est la même raison qui fait de `CODES_ERREUR` et de `FORMES` des listes
 * (leçon n°79 : dériver de la structure). `fiche()` la consulte, et la table
 * ne porte donc que ce qui lui est propre.
 */
const DURABLES = new Set<string>([
  // Le carnet de repères — rangé avec le document, hors de la pile d'undo.
  'reperes.creer',
  // Le registre des noms d'objets : l'encre revient avec ⌘Z, le nom non
  // (voir `objets.supprimer`).
  'objets.nommer', 'objets.supprimer',
  // Le kit du canevas et son prompt — trois écritures disque qu'aucun ⌘Z ne
  // rattrape, et c'est l'écart que `mutante: false` cachait.
  'style.definir', 'style.oublier', 'style.promptDefinir',
  // Elle REMPLACE le document, historique compris : la plus irréversible de
  // toutes, et la seule qui soit mutante ET durable pour cette raison-là.
  'fichiers.importer',
])

/**
 * LA TABLE — 47 commandes (L2a : `style.brosses`), une entrée chacune, et rien nulle part ailleurs.
 *
 * `mutante` et `durable` y figurent parce que c'est ce que le MCP lira pour
 * décider s'il faut demander une confirmation avant d'appeler : voir la note
 * des deux champs sur `Commande`.
 *
 * ⚠️ SES CLEFS SONT LITTÉRALES (`satisfies` et non une annotation
 * `Record<string, …>`), et c'est ce qui rend `fiche('dessin.chemin')` — la
 * faute de frappe — une ERREUR DE COMPILATION plutôt qu'un `undefined` au
 * chargement de la page. Une table qui prétend être la source unique doit
 * refuser les noms qu'elle ne porte pas, à l'écriture et non à l'exécution.
 */
export const SCHEMAS = {
  'api.version': {
    entree: VIDE,
    description: 'Version de la façade et build de l’application.',
    mutante: false,
  },
  'api.schemas': {
    entree: VIDE,
    description: 'Tous les schémas d’entrée, prêts à servir de définitions d’outils.',
    mutante: false,
  },
  'api.aide': {
    entree: { t: 'objet', champs: { commande: { t: 'texte', max: 64 } }, requis: ['commande'] },
    description: 'Documentation courte d’une commande.',
    mutante: false,
  },
  'session.cadre': {
    entree: { t: 'objet', champs: { cadre: S_CADRE }, requis: ['cadre'] },
    description:
      'Fixe le cadre de travail par défaut et rend son mapping : boîte monde, unités, nœud. 1000 unités = la largeur du cadre.',
    mutante: false,
  },
  'session.rythme': {
    entree: {
      t: 'objet',
      champs: {
        rythme: { t: 'enum', valeurs: ['instant', 'vivant'] },
        vitesse: { t: 'nombre', min: 50, max: 20000 },
      },
      requis: ['rythme'],
    },
    description:
      'instant = chaque chemin est posé d’un bloc ; vivant = le trait se dessine à une vitesse humaine (unités par seconde, défaut 1500).',
    mutante: false,
  },
  'session.etat': {
    entree: VIDE,
    description:
      'File (en attente, sorties de la file, pire pas, frames drainées et sautées, points et traits du rythme vivant), badge, lot ouvert, cadre courant, rythme, clients connectés.',
    mutante: false,
  },
  'dessin.chemins': {
    entree: SCHEMA_CHEMINS,
    description:
      'Pose un ou plusieurs traits décrits en chemins SVG (M L H V C S Q T A Z) dans le cadre. C’est la commande principale : un trait = un `d`. `objet` nomme d’un coup tout ce qui est posé.',
    mutante: true,
  },
  'dessin.primitive': {
    entree: SCHEMA_PRIMITIVE,
    description:
      'Pose une forme parfaite : ligne, polyligne, polygone régulier, rectangle (coins arrondis et rotation possibles), carré, ellipse, cercle, arc, étoile, bézier cubique. Angles en degrés. Les mêmes générateurs que ceux de la main.',
    mutante: true,
  },
  'dessin.trait': {
    entree: SCHEMA_TRAIT,
    description:
      'Pose UN trait à partir de points bruts [[x, y, p?], …] dans le cadre. Le niveau brut : rejeu de gestes, bancs bit-identiques au semis.',
    mutante: true,
  },
  'dessin.texte': {
    entree: SCHEMA_TEXTE,
    description:
      'Pose un texte en LETTRES PLEINES (opaques, les trous des lettres percés) ; `contour: true` le pose en contour (traits), avec `epaisseur` (unités de cadre) et `opacite`. `x` est le centre horizontal de la colonne, `y` la ligne de DÉPART ; `taille` est le corps et `largeur` la colonne (le retour à la ligne), tous en unités de cadre. Un seul pas d’annulation pour tout le bloc. En plein, `epaisseur` et `opacite` sont ignorées et la réponse le dit dans `avertissements` : l’opacité d’un texte plein se règle à son calque. Les réglages du panneau de texte ne s’appliquent pas : ce qui n’est pas demandé ici est à sa valeur d’usine.',
    mutante: true,
  },
  /* ─────────────────────── T7 — voir et cadrer ─────────────────────────── */
  'vision.capturer': {
    entree: SCHEMA_CAPTURE,
    description:
      'Rend une image du cadre, en base64. Une unité de cadre = un pixel de l’image (largeurPx = 1000 par défaut). `annoter` ajoute grille, graduations et noms d’objets SUR L’IMAGE, jamais dans le document.',
    mutante: false,
  },
  'vision.vue': {
    entree: SCHEMA_CAPTURE_VUE,
    description:
      'La vue courante, avec les mêmes options que vision.capturer — sauf `cadre`, qui est la vue par définition. Pour capturer autre chose, appelle vision.capturer.',
    mutante: false,
  },
  'camera.pose': {
    entree: VIDE,
    description:
      'La pose courante : x, y, zoom dans les unités du nœud, angle en degrés, nœud, étage et log₂ du zoom total.',
    mutante: false,
  },
  'camera.allerRepere': {
    entree: {
      t: 'objet',
      champs: { id: { t: 'nombre', entier: true, min: 0 }, instantane: { t: 'booleen' } },
      requis: ['id'],
    },
    description:
      'Va à un repère. `instantane` (défaut) saute ; sinon la vue GLISSE sur quelques frames — la pose rendue est alors celle VISÉE, et `enCoursDAtteinte` vaut vrai jusqu’à ce qu’elle soit atteinte. Rappelle camera.pose pour lire la pose réellement atteinte.',
    mutante: false,
  },
  'camera.cadrer': {
    entree: {
      t: 'objet',
      champs: { cadre: S_CADRE, marge: { t: 'nombre', min: 0, max: 0.9 } },
      requis: [],
    },
    description:
      'Amène la vue sur un cadre, avec une marge en fraction de sa largeur (0,05 par défaut).',
    mutante: false,
  },
  'camera.zoomer': {
    entree: { t: 'objet', champs: { facteur: { t: 'nombre', min: 1e-9, max: 1e9 } }, requis: ['facteur'] },
    description: 'Multiplie le zoom autour du centre de la vue.',
    mutante: false,
  },
  'reperes.lister': {
    entree: VIDE,
    description: 'Tous les repères du document, avec leur nœud et leur étage.',
    mutante: false,
  },
  'reperes.creer': {
    entree: { t: 'objet', champs: { nom: { t: 'texte', max: 40 } }, requis: [] },
    description: 'Pose un repère sur la vue courante. Son nœud est matérialisé s’il était provisoire.',
    mutante: true,
  },
  /* ───────────── T8 — annuler, brouillon, objets, calques ──────────────── */
  'historique.annuler': {
    entree: VIDE,
    description:
      'Annule le dernier pas — celui dont les commandes mutantes ont rendu l’`opId`. Un lot ouvert est refermé d’abord, donc tout ce qu’il porte part d’un coup.',
    mutante: true,
  },
  'historique.retablir': {
    entree: VIDE,
    description: 'Rétablit le dernier pas annulé.',
    mutante: true,
  },
  'historique.lot.ouvrir': {
    entree: { t: 'objet', champs: { nom: { t: 'texte', max: 60 } }, requis: ['nom'] },
    description:
      'Ouvre un lot : tout ce qui suit ne coûtera qu’UN pas d’annulation, et rendra le même `opId`. Les lots ne s’imbriquent pas — si un lot est déjà ouvert, la commande REFUSE en le nommant, elle ne le referme pas à ta place.',
    mutante: false,
  },
  'historique.lot.fermer': {
    entree: VIDE,
    description: 'Ferme le lot ouvert et le pousse comme un seul pas d’annulation.',
    mutante: true,
  },
  'brouillon.ouvrir': {
    entree: {
      t: 'objet',
      champs: { calqueCible: { t: 'nombre', entier: true, min: 0 }, nom: { t: 'texte', max: 60 } },
      requis: [],
    },
    description:
      'Crée un calque « Brouillon IA » au-dessus de la cible (le calque courant par défaut), en fait le calque actif, et ouvre un lot. Le dessin naît là, et se valide ou se rejette d’un seul geste.',
    mutante: true,
  },
  'brouillon.valider': {
    entree: VIDE,
    description:
      'Fusionne le brouillon dans sa cible et ferme le lot : tout le dessin ne coûte qu’UN annuler. Valider, c’est dessiner DANS la cible : l’encre y prend son opacité et son mode de fusion, que la réponse rend dans `aspectCible` quand ils ne sont pas Normal à 100 %. Refuse (`verrou`) si le brouillon porte de l’encre et que sa cible est masquée, ou si le brouillon n’est plus Normal, à 100 % et visible.',
    mutante: true,
  },
  'brouillon.rejeter': {
    entree: VIDE,
    description:
      'Annule tout le lot du brouillon : il ne reste ni trait ni calque. Deux réserves : un « Rétablir » juste après le remet, calque compris, mais sans son lot — le brouillon n’est alors plus ouvert et son calque se referme à la main ; et un rechargement de la page pendant qu’un brouillon est ouvert laisse son calque dans le document, le lot ne vivant qu’en mémoire.',
    mutante: true,
  },
  'objets.lister': {
    entree: { t: 'objet', champs: { cadre: S_CADRE }, requis: [] },
    description:
      'Tous les objets nommés : leurs ids, leur boîte en unités de cadre, leur calque et leurs tags.',
    mutante: false,
  },
  'objets.nommer': {
    entree: SCHEMA_OBJET_NOMMER,
    description:
      'Groupe des traits et leur donne un nom. Le « / » y fait une hiérarchie PLATE (maison/toit) : une convention de lecture, pas un arbre. Un nom déjà pris garde son groupe, donc rappeler la commande AJOUTE des traits à l’objet. ⚠️ Un trait n’appartient qu’à UN objet : nommer des traits déjà membres d’un autre les lui RETIRE, et la sortie liste les objets ainsi amputés dans `retiresDe`.',
    mutante: true,
  },
  'objets.modifier': {
    entree: SCHEMA_OBJET_MODIFIER,
    description:
      'Retouche un objet sans le redessiner : couleur, déplacement, échelle, rotation. Les longueurs sont en unités de cadre, les angles en degrés. Pour changer son opacité ou son calque, redessine-le.',
    mutante: true,
  },
  'objets.supprimer': {
    entree: { t: 'objet', champs: { nom: S_NOM_OBJET }, requis: ['nom'] },
    description: 'Efface l’encre d’un objet (gomme LOGIQUE, annulable) et oublie son nom.',
    mutante: true,
  },
  'calques.lister': {
    entree: VIDE,
    description:
      'La pile, du bas vers le haut : id, nom, visibilité, opacité, mode de fusion, verrou — plus l’id du calque actif.',
    mutante: false,
  },
  'calques.creer': {
    entree: {
      t: 'objet',
      champs: { nom: { t: 'texte', max: 60 }, auDessusDe: { t: 'nombre', entier: true, min: 0 } },
      requis: [],
    },
    description:
      'Ajoute un calque au-dessus de celui indiqué (le calque actif par défaut) et le rend actif. Plafond : 64 calques.',
    mutante: true,
  },
  'calques.modifier': {
    entree: {
      t: 'objet',
      champs: {
        id: { t: 'nombre', entier: true, min: 0 },
        visible: { t: 'booleen' },
        opacite: { t: 'nombre', min: 0, max: 1 },
        fusion: S_FUSION,
        actif: { t: 'booleen' },
      },
      requis: ['id'],
    },
    description:
      'Change visibilité, opacité, mode de fusion, ou rend le calque actif. Opacité et fusion sont annulables ; la visibilité et le choix du calque actif sont des états d’édition, comme au panneau.',
    mutante: true,
  },
  'calques.supprimer': {
    entree: { t: 'objet', champs: { id: { t: 'nombre', entier: true, min: 0 } }, requis: ['id'] },
    description:
      'Supprime un calque et son encre, en un pas d’annulation. Refuse un calque verrouillé, ou le dernier de la pile.',
    mutante: true,
  },
  'calques.reordonner': {
    entree: {
      t: 'objet',
      champs: { ordre: { t: 'liste', min: 1, max: 64, de: { t: 'nombre', entier: true, min: 0 } } },
      requis: ['ordre'],
    },
    description:
      'Réordonne la pile, du bas vers le haut. La liste doit contenir tous les ids de la pile, une fois chacun.',
    mutante: true,
  },
  /* ─────── T9 — le kit de style et la relecture du document ───────────── */
  'style.kit': {
    entree: VIDE,
    description: 'Le kit du canevas : les presets nommés. Il ne porte pas de palette.',
    mutante: false,
  },
  'style.brosses': {
    entree: VIDE,
    description:
      'La bibliothèque de brosses : celles d’usine (à désigner par leur identifiant, `pen`, `fusain`…) et les brosses perso de cet appareil (à désigner par leur NOM, ou leur identifiant `perso-…`). Une brosse `cachee` (expérimentale) reste utilisable ici.',
    mutante: false,
  },
  'style.definir': {
    entree: SCHEMA_STYLE_DEFINIR,
    description:
      'Définit un preset nommé, rangé avec le document. Un chemin dira `style: "<nom>"` au lieu de quatre paramètres.',
    mutante: false,
  },
  'style.oublier': {
    entree: SCHEMA_STYLE_OUBLIER,
    description: 'Retire un preset du kit du canevas.',
    mutante: false,
  },
  'style.prompt': {
    entree: VIDE,
    description: 'Le prompt système propre à ce canevas.',
    mutante: false,
  },
  'style.promptDefinir': {
    entree: SCHEMA_STYLE_PROMPT,
    description: 'Écrit le prompt système propre à ce canevas. Persisté avec le document.',
    mutante: false,
  },
  'document.infos': {
    entree: VIDE,
    description:
      'Le contexte du canevas en un appel : nom, version, nombre de traits, bornes de l’encre en unités de cadre, calques, repères, objets nommés, kit de style et prompt du canevas.',
    mutante: false,
  },
  'document.traits': {
    entree: SCHEMA_DOC_TRAITS,
    description:
      'Résumés des traits visibles dans le cadre : id, calque, objet, couleur, opacité, taille, boîte en unités de cadre, nombre de points. La BROSSE n’est pas restituable — le document ne garde pas son nom — donc redonne-la au rejeu. `max` plafonne la réponse (200 par défaut) et `tronque` dit si elle a été coupée.',
    mutante: false,
  },
  'document.trait': {
    entree: SCHEMA_DOC_TRAIT,
    description:
      'Un trait, RE-EXPRIMÉ en chemin SVG dans le cadre, avec son profil de pression approché (`null` sur un trait à rayon baké, comme le texte). Le modèle relit dans le langage où il écrit. La BROSSE n’est pas restituable — le document ne garde pas son nom — donc redonne-la au rejeu. Un trait très dense est DÉCIMÉ pour que le `d` reste rejouable (`decime`, `nbPointsOrigine`) ; `degenere` dit qu’un `d` d’un seul sommet ne se rejoue pas.',
    mutante: false,
  },
  'document.selection': {
    entree: VIDE,
    description: 'Les ids de la sélection courante de l’utilisateur.',
    mutante: false,
  },
  /* ──────────── T10 — mesurer, écrire et relire le document ────────────── */
  'perf.mesurer': {
    entree: {
      t: 'objet',
      /**
       * ⚠️ 15 s ET NON 30, ET C'EST LA CAPACITÉ DU CHRONO QUI LE DIT. Sa
       * fenêtre glissante garde 2 048 horodatages, soit ~17 s à 120 Hz : une
       * fenêtre plus longue ne compterait que les 2 048 dernières frames et
       * rendrait un `fps` faussé VERS LE BAS, sans un mot (leçon n°78 — un
       * chiffre faux est pire qu'un chiffre absent). La borne du schéma est la
       * seule chose qui rende cette limite lisible par l'appelant.
       */
      champs: { dureeMs: { t: 'nombre', entier: true, min: 100, max: 15000 } },
      requis: ['dureeMs'],
    },
    description:
      'Mesure une fenêtre (100 à 15000 ms) : frames, fps, pire frame, frames sautées, commandes sorties de la file (rendues ou refusées). Elle OBSERVE pendant que le reste travaille — elle ne passe pas par la file, et elle n’allume pas le badge : une lecture n’est pas un état.',
    mutante: false,
  },
  'fichiers.exporter': {
    entree: {
      t: 'objet',
      champs: { format: { t: 'enum', valeurs: ['encre'] } },
      requis: ['format'],
    },
    description:
      'Écrit le document au format natif « encre » : nom, poids et octets en base64, sans rien télécharger. Pour une IMAGE, passe par vision.capturer ; SVG et PDF ne passent pas encore par la façade.',
    mutante: false,
  },
  'fichiers.importer': {
    entree: {
      t: 'objet',
      champs: { encre: { t: 'texte', max: 80_000_000 } },
      requis: ['encre'],
    },
    description:
      'Importe un « encre » donné en base64. Il REMPLACE le document courant, historique compris, après avoir téléchargé une copie de sécurité du précédent.',
    mutante: true,
  },
} satisfies Record<string, FicheSchema>

/** LE NOM D'UNE COMMANDE, dérivé de la table et non réénuméré — c'est lui qui
 * fait refuser `fiche('dessin.chemin')` au typecheck (leçon n°79). */
export type NomCommande = keyof typeof SCHEMAS

/**
 * L'EN-TÊTE D'UNE COMMANDE, ÉTALÉ DEPUIS LA TABLE.
 *
 * ⚠️ ELLE EXISTE POUR QU'IL N'Y AIT PLUS D'ENDROIT OÙ RECOPIER. Chaque
 * commande écrivait quatre lignes — son nom, son schéma, sa description, sa
 * mutabilité — dont trois étaient déjà dans la table ; deux descriptions
 * avaient déjà divergé. `{ ...fiche('objets.nommer'), executer }` ne laisse
 * plus qu'UN endroit où le nom est écrit dans le fichier de commande, et ce
 * nom est vérifié par le typecheck. Le corollaire est la propriété que le banc
 * assert : toute commande inscrite a une entrée dans la table, par
 * construction et non par surveillance.
 */
export function fiche(nom: NomCommande): FicheSchema & { nom: string; durable: boolean } {
  return { nom, ...SCHEMAS[nom], durable: DURABLES.has(nom) }
}
