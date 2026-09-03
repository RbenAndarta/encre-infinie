/**
 * LES SCHÉMAS DE LA FAÇADE — source UNIQUE.
 *
 * Ils servent trois consommateurs : la validation d'entrée (`valider.ts`),
 * `api.schemas` (ce que le sous-projet 2 donnera à Claude comme définitions
 * d'outils) et `api.aide`. Écrits une fois, jamais traduits : une seconde
 * description des mêmes commandes divergerait au premier ajout (leçon n°79 —
 * dériver de la structure, jamais réénumérer).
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
  /** Mutante = elle change le document, donc elle rend un `opId` et alimente
   * le lot ouvert. Les lectures ne passent PAS par l'historique. */
  mutante: boolean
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
  demarrer?(e: E): { pas(finMs: number): boolean; sortie(): S }
}

const VIDE: Schema = { t: 'objet', champs: {}, requis: [] }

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
 * LA TABLE. Une entrée par commande ; elle est remplie tranche par tranche.
 * `mutante` y figure parce que c'est ce que le sous-projet 2 lira pour décider
 * s'il faut demander une confirmation avant d'appeler.
 */
export const SCHEMAS: Record<string, { entree: Schema; description: string; mutante: boolean }> = {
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
    description: 'File, badge, lot ouvert, cadre courant, rythme, clients connectés.',
    mutante: false,
  },
}
