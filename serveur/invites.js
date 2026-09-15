// @ts-check

/**
 * LES INVITES — LA DISCIPLINE DU PROJET, ÉCRITE UNE FOIS.
 *
 * « brouillon → critique → validation » n'est pas une politesse : c'est ce qui
 * fait qu'un dessin raté se retire d'UN `⌘Z` au lieu de laisser quarante
 * traits à effacer un par un. Sans invite, cette discipline devrait être
 * réexpliquée à chaque conversation, et elle serait oubliée une fois sur deux.
 *
 * ⚠️ **UNE INVITE NE DESSINE PAS.** Elle prépare un message : elle peut LIRE
 * (une capture, la liste des repères) mais elle n'appelle aucune commande
 * mutante. C'est ce qui permet de la déclencher sans rien risquer — et le banc
 * le prouve sur le DOCUMENT, en comptant les traits avant et après.
 *
 * ═══ UN SEUL ARGUMENT TEXTE, ET LE REPÈRE SE LIT DEDANS (gate IA, 06/09) ═══
 *
 * L'invite `dessiner` déclarait trois arguments (`repere`, `demande`, `style`).
 * Claude Code découpe la ligne tapée après la commande SUR LES ESPACES et
 * distribue les mots un par argument : « 2 une maison simple au trait » donnait
 * `repere: "2"`, `demande: "une"`, `style: "maison"`, et le reste était JETÉ.
 * Les guillemets ne protègent pas non plus (mesuré : `demande: "\"une"`). Une
 * demande de plusieurs mots ne pouvait donc JAMAIS arriver entière. Reda veut
 * parler en langage naturel — « dessine-moi une maison au repère 2 » — et c'est
 * la seule forme qui survive à ce découpage : UN argument, dont le serveur
 * extrait lui-même le repère (`cibleDemandee`), par son NUMÉRO ou par son NOM
 * (`resoudreNom`, après `reperes.lister`). Sans repère nommé, c'est la VUE
 * courante de l'utilisateur qui sert de cadre.
 *
 * ⚠️ **ET LE TEXTE PRÉVIENT LE MODÈLE QUE LA DEMANDE PEUT ÊTRE TRONQUÉE** : si
 * le client ne transmet que le premier mot, le modèle a quand même sous les
 * yeux la ligne complète que l'utilisateur a tapée, et l'invite lui dit de la
 * reprendre. Un serveur ne peut pas corriger le découpage d'un client ; il
 * peut dire au lecteur ce qui lui manque.
 */
import { estIdRepere, OPTIONS_CAPTURE } from './ressources.js'

/**
 * LE DÉLAI DE LA LECTURE D'UNE INVITE — la capture jointe — EN MILLISECONDES.
 *
 * ⚠️ **BIEN SOUS LE BUDGET DU PONT (60 s), ET C'EST UN CORRECTIF** (journal du
 * 06/09, § 12). Claude Code borne `prompts/get` par un délai PLUS COURT que
 * les soixante secondes du pont : quand l'onglet ne répondait pas (masqué), le
 * client abandonnait la requête, puis FERMAIT la liaison stdio avec le serveur
 * — la réponse arrivait trop tard et tout le serveur repartait de zéro. Une
 * capture qui marche coûte quatre à cinq frames ; huit secondes couvrent
 * largement une zone froide à cuire, et laissent l'invite se rendre « Image
 * jointe : NON » avant que le client ne coupe.
 */
export const INVITE_LECTURE_DELAI_MS = 8_000

/** La longueur d'un nom cité dans un refus : de quoi reconnaître son propre
 * argument sans renvoyer sur `stdout` ce qu'un client y a mis, aussi long
 * qu'il veut. */
const CITATION_MAX = 40
/** @param {unknown} v */
const citer = (v) => {
  const s = String(v ?? '')
  return s.length > CITATION_MAX ? `${s.slice(0, CITATION_MAX)}… (${s.length} caractères)` : s
}

const INVITES = [
  {
    name: 'dessiner',
    description:
      'Dessiner ce que tu demandes, en brouillon d’abord, avec la capture du cadre quand elle est disponible. ' +
      'Une seule phrase en français, repère compris : « une maison simple au trait au repère 2 » ' +
      '(le numéro OU le nom du repère ; sans repère, c’est la vue courante de l’utilisateur).',
    arguments: [
      {
        name: 'demande',
        description:
          'Ce qu’il faut dessiner, en français, avec le repère où le faire — son numéro (« au repère 2 ») ' +
          'ou son nom exact. Sans repère : la vue courante de l’utilisateur.',
        required: true,
      },
    ],
  },
  {
    name: 'critiquer',
    description: 'Regarder le cadre d’un repère et dire ce qui cloche, SANS rien dessiner.',
    arguments: [{
      name: 'repere',
      description: 'Le repère à regarder : son numéro (« 2 ») ou son nom exact (voir encre://reperes).',
      required: true,
    }],
  },
  {
    name: 'tester',
    description: 'Un gabarit de test pour le développement : mesurer, dessiner, remesurer, comparer les captures.',
    arguments: [{ name: 'scenario', description: 'Ce qu’il faut éprouver, en français.', required: true }],
  },
]

/**
 * ⚠️ **UNE COPIE, PAS LE TABLEAU DU MODULE.** `listeRessources()` reconstruit
 * le sien ; les deux listes sortent du serveur par le même chemin et n'avaient
 * pas la même règle. Rien ne mute celle-ci aujourd'hui — mais une liste qu'un
 * appelant peut modifier est une liste dont la stabilité dépend de lui.
 */
export function listeInvites() { return INVITES.map((i) => ({ ...i, arguments: [...i.arguments] })) }

/**
 * QUELS ARGUMENTS REQUIS MANQUENT ? `null` si l'invite elle-même est inconnue.
 *
 * ⚠️ **C'EST LA SEULE PORTE QUI DIT « CETTE INVITE EXISTE-T-ELLE ? »**, et
 * c'est délibéré : un handler qui poserait la question deux fois — ici et par
 * le `null` de `planDInvite` — aurait deux réponses à tenir d'accord. Un
 * argument requis absent est un fait DIFFÉRENT d'une invite inconnue, et les
 * deux se corrigent autrement (relire la liste, ou compléter l'appel) : le
 * message doit donc les séparer.
 *
 * ⚠️ **UNE CHAÎNE VIDE COMPTE COMME ABSENTE.** Les arguments d'invite MCP sont
 * des chaînes ; un client qui envoie `""` a laissé le champ vide, et rendre
 * « Dessine : » serait un refus déguisé en texte.
 *
 * @param {string} nom @param {Record<string, string>} args
 * @returns {string[] | null}
 */
export function argumentsManquants(nom, args) {
  const invite = INVITES.find((i) => i.name === nom)
  if (invite === undefined) return null
  return invite.arguments
    .filter((a) => a.required && String(args?.[a.name] ?? '').trim() === '')
    .map((a) => a.name)
}

/**
 * OÙ DESSINER, LU DANS LA PHRASE.
 *
 * Rend `{ id }` pour un numéro, `{ nom }` pour un nom, `null` si la phrase ne
 * nomme aucun repère. Formes reconnues (le mot « repère » avec ou sans accent,
 * casse libre) :
 *  - « au repère 2 », « repère n° 2 », « repère #2 », « #2 »            → `{ id: 2 }`
 *  - « repère Salon », « repère « Coin gauche » », « repère "Test" »   → `{ nom }`
 *    (le nom court jusqu'à la fin de la phrase ou à la première virgule ; c'est
 *    `resoudreNom` qui le confronte aux repères réels, par préfixe)
 *  - une phrase qui n'est QU'un entier (« 2 »)                          → `{ id: 2 }`
 *  - avec `nomSeulSiRien` (l'argument de `critiquer`), toute autre phrase EST
 *    un nom : « Salon » → `{ nom: 'Salon' }`
 *
 * ⚠️ **UN NUMÉRO N'EST UN ID QUE S'IL EST UN ENTIER SÛR** (`estIdRepere`, la
 * même règle que l'URI `encre://capture/repere/{id}`) : « 9 » × 400 n'est pas
 * un numéro, c'est un nom que personne ne porte — et le refus le dira sans
 * jamais rendre `Infinity` au modèle.
 *
 * @param {unknown} texte @param {{ nomSeulSiRien?: boolean }} [o]
 * @returns {{ id: number } | { nom: string } | null}
 */
export function extraireCible(texte, o = {}) {
  const t = String(texte ?? '').trim()
  if (t === '') return null
  if (estIdRepere(t)) return { id: Number(t) }
  // `(?!…|\.\d)` : « repère 1.5 » n'est PAS le repère 1 suivi d'un point — c'est un nom que personne ne porte.
  const numero = /rep[èeé]re\s*(?:n[°o]\s*|#\s*)?(\d+)(?![\d\p{L}]|\.\d)/iu.exec(t)
  if (numero !== null && estIdRepere(numero[1])) return { id: Number(numero[1]) }
  const diese = /(?:^|\s)#(\d+)(?![\d\p{L}]|\.\d)/u.exec(t)
  if (diese !== null && estIdRepere(diese[1])) return { id: Number(diese[1]) }
  // Le nom court jusqu'à une ponctuation — sauf un point SUIVI d'un chiffre (« 1.5 » reste entier).
  const nomme = /rep[èeé]re\s+(?:«\s*([^»]+?)\s*»|"([^"]+)"|((?:[^,.;:!?\n]|\.(?=\d))+))/iu.exec(t)
  if (nomme !== null) {
    const nom = String(nomme[1] ?? nomme[2] ?? nomme[3] ?? '').trim()
    if (nom !== '') return { nom }
  }
  return o.nomSeulSiRien === true ? { nom: t } : null
}

/**
 * LA CIBLE QUE L'INVITE DEMANDE, avant toute résolution : `dessiner` la lit
 * dans `demande`, `critiquer` dans `repere` (où toute phrase qui n'est pas un
 * numéro est un nom), `tester` n'en a pas.
 *
 * @param {string} nom @param {Record<string, string>} args
 * @returns {{ id: number } | { nom: string } | null}
 */
export function cibleDemandee(nom, args) {
  if (nom === 'dessiner') return extraireCible(args?.demande)
  if (nom === 'critiquer') return extraireCible(args?.repere, { nomSeulSiRien: true })
  return null
}

/** Sans accents ni casse, pour comparer des noms que l'utilisateur a tapés de
 * mémoire. @param {unknown} s */
const plat = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/**
 * QUEL REPÈRE PORTE CE NOM ? Exact d'abord (sans accents ni casse), puis le
 * repère dont le nom est un PRÉFIXE de ce qui a été lu — « repère Salon avec
 * un toit rouge » désigne « Salon » — le plus long préfixe l'emporte. `null`
 * si aucun ne convient : c'est l'appelant qui refuse, en listant les noms.
 *
 * @param {string} nom @param {Array<{ id: number, nom?: string }>} reperes
 * @returns {{ id: number, nom?: string } | null}
 */
export function resoudreNom(nom, reperes) {
  const voulu = plat(nom)
  if (voulu === '') return null
  const liste = Array.isArray(reperes) ? reperes.filter((r) => r !== null && typeof r === 'object' && estIdRepere(r.id)) : []
  const exact = liste.find((r) => plat(r.nom) === voulu)
  if (exact !== undefined) return exact
  let meilleur = null
  for (const r of liste) {
    const n = plat(r.nom)
    if (n === '' || !voulu.startsWith(n)) continue
    // Le préfixe doit s'arrêter sur une frontière de mot : « Sal » ne désigne
    // pas « Salon », mais « Salon avec un toit » désigne bien « Salon ».
    const suite = voulu.charAt(n.length)
    if (suite !== '' && /[\p{L}\d]/u.test(suite)) continue
    if (meilleur === null || n.length > plat(meilleur.nom).length) meilleur = r
  }
  return meilleur
}

/**
 * LA LISTE DES REPÈRES, EN UNE PHRASE — pour un refus qui dit ce qui existe.
 * @param {Array<{ id: number, nom?: string }>} reperes
 */
export function reperesEnClair(reperes) {
  const liste = Array.isArray(reperes) ? reperes.filter((r) => r !== null && typeof r === 'object' && estIdRepere(r.id)) : []
  if (liste.length === 0) return 'aucun repère n’est posé sur ce document'
  return liste.map((r) => `${r.id} « ${citer(r.nom ?? '')} »`).join(', ')
}

/**
 * @typedef {{ type: 'repere', id: number } | { type: 'vue' }} Cible
 * @param {string} nom @param {Record<string, unknown> & { cible?: Cible }} args
 * @returns {{ description: string, lectures: Array<{ commande: string, entree: object }>, texte: string } | null}
 */
export function planDInvite(nom, args) {
  /**
   * ⚠️ **CETTE FONCTION NE PEUT PAS RENDRE UN TEXTE CONTENANT `NaN` OU
   * `Infinity`, QUEL QUE SOIT SON APPELANT** — et il a fallu TROIS tours pour en
   * arriver là avec l'ancien argument `repere` (`Number('Test')` rendait `NaN`,
   * 309 chiffres rendaient `Infinity`, un `repere` ABSENT contournait la
   * ceinture). La cible arrive maintenant RÉSOLUE par l'appelant
   * (`cibleDemandee` → `resoudreNom` → `{ cible }`), et la ceinture juge cette
   * cible : un `dessiner` ou un `critiquer` sans cible, ou avec un id qui n'est
   * pas un entier sûr, JETTE — jamais un texte à moitié faux.
   *
   * ⚠️ **UN JET, ET NON UN `null`.** `null` a DÉJÀ un sens ici — « cette invite
   * n'existe pas » — et lui en donner un second confondrait deux faits que
   * `serveur/mcp.js` sépare en deux phrases. Le jet, lui, ne peut pas être
   * ignoré par distraction. Il est INATTEIGNABLE depuis le serveur, qui résout
   * la cible avant : c'est une ceinture, écrite parce que la même classe
   * d'erreur a mordu trois fois dans cette fonction précise.
   */
  const invite = INVITES.find((i) => i.name === nom)
  if (invite === undefined) return null
  const cible = /** @type {Cible | undefined} */ (args?.cible)
  if (nom === 'dessiner' || nom === 'critiquer') {
    const bonne = cible !== undefined && cible !== null && typeof cible === 'object' && (
      (cible.type === 'repere' && estIdRepere(cible.id)) ||
      (cible.type === 'vue' && nom === 'dessiner'))
    if (!bonne) {
      throw new Error(
        `planDInvite(${nom}) : « repere » non résolu — la cible ({ type: "repere", id: entier sûr }` +
        `${nom === 'dessiner' ? ' ou { type: "vue" }' : ''}) doit être résolue AVANT, par cibleDemandee() ` +
        'puis resoudreNom(), et passée dans { cible }',
      )
    }
  }
  const id = cible !== undefined && cible.type === 'repere' ? Number(cible.id) : null
  const capture = id === null
    ? { commande: 'vision.vue', entree: { ...OPTIONS_CAPTURE } }
    : { commande: 'vision.capturer', entree: { cadre: { type: 'repere', id }, ...OPTIONS_CAPTURE } }
  if (nom === 'dessiner') {
    const demande = String(args.demande ?? '')
    const ou = id === null ? 'la VUE COURANTE de l’utilisateur (ce qu’il regarde en ce moment)' : `le cadre du repère ${id}`
    const cadreJson = id === null ? '{ type: "vue" }' : `{ type: "repere", id: ${id} }`
    return {
      description: id === null ? `Dessiner « ${demande} » dans la vue courante` : `Dessiner « ${demande} » au repère ${id}`,
      lectures: [capture],
      texte: [
        `Dessine dans ${ou} : ${demande}`,
        '',
        '⚠️ Si la demande ci-dessus paraît TRONQUÉE (un seul mot, une phrase coupée), c’est que',
        'ton client n’a transmis que le début de la ligne : reprends la phrase COMPLÈTE que',
        'l’utilisateur a tapée après la commande — c’est elle qui fait foi.',
        id === null
          ? 'Aucun repère n’était nommé dans la demande : tu dessines donc là où l’utilisateur regarde. ' +
            'Pour viser un repère, la demande dit « au repère 2 » (son numéro) ou son nom.'
          : '',
        '',
        'Le cadre où tu vas dessiner fait 1000 unités de large ; sur une capture, la grille',
        'est de 100 unités et une unité de cadre vaut un pixel de l’image.',
        '',
        'La marche à suivre, dans cet ordre :',
        '1. `brouillon_ouvrir` — tout ce que tu poses ensuite part dans un calque de brouillon,',
        '   et se retire d’un seul coup.',
        `2. \`dessin_chemins\` avec \`cadre: ${cadreJson}\` — un trait par \`d\`,`,
        '   en chemins SVG. Pose la structure avant le détail.',
        `3. \`${id === null ? 'vision_vue' : 'vision_capturer'}\` sur le même cadre — REGARDE ce que tu viens de faire.`,
        '4. Corrige : `objets_modifier` si tu as nommé, sinon `historique_annuler` puis repose.',
        '5. `brouillon_valider` quand c’est juste, `brouillon_rejeter` sinon.',
        '',
        'Un style demandé dans la phrase (« au crayon », « en rouge », « comme le preset X ») se',
        'traduit en `brosse`/`couleur`/`taille` par trait, ou par un preset du kit (`encre://style`)',
        'S’IL EXISTE — ne cite jamais un preset que tu n’as pas vu dans le kit.',
        '',
        'Ce sont les noms des OUTILS, avec un « _ » — ceux que tu appelles. `encre://api` et la',
        'documentation de la façade décrivent les mêmes commandes en écriture pointée ; c’est la',
        'même chose, et il n’y a rien à convertir : appelle ce qui est écrit ci-dessus.',
        '',
        'Lis `encre://api` si tu hésites sur une unité, un plafond ou un profil de pression.',
      ].filter((l, i, tout) => !(l === '' && tout[i - 1] === '')).join('\n'),
    }
  }
  if (nom === 'critiquer') {
    return {
      description: `Critiquer le repère ${id}`,
      lectures: [capture],
      texte: [
        `Regarde le cadre du repère ${id} et dis ce qui cloche.`,
        '',
        'NE DESSINE RIEN. N’appelle aucune commande mutante. Ta réponse est du texte :',
        'proportions, équilibre, densité de trait, ce qui manque, ce qui est en trop.',
        'Sois précis en unités de cadre (1000 de large, grille de 100).',
      ].join('\n'),
    }
  }
  if (nom === 'tester') {
    return {
      description: `Éprouver : ${args.scenario}`,
      lectures: [],
      texte: [
        `Scénario à éprouver : ${args.scenario}`,
        '',
        'Protocole, dans cet ordre :',
        '1. `vision_vue` — la capture AVANT.',
        '2. `perf_mesurer` avec `dureeMs: 3000` — la mesure au repos (elle observe, elle n’attend pas).',
        '3. Joue le scénario par des appels d’outils.',
        '4. `perf_mesurer` à nouveau, PENDANT que le scénario tourne. ⚠️ Tes appels partent l’un',
        '   après l’autre, jamais en parallèle : pour qu’une mesure chevauche un dessin, passe',
        '   d’abord `session_rythme` en `vivant` (le dessin se joue alors dans le temps), pose les',
        '   chemins, puis mesure — ou demande à l’utilisateur de dessiner à la main pendant la mesure.',
        '5. `vision_vue` — la capture APRÈS.',
        '6. Rends un tableau : fps, pire frame, frames sautées, commandes drainées, avant et après.',
        '',
        'Dis ce que tu as mesuré, pas ce que tu attendais. Un chiffre sans son unité ne compte pas.',
      ].join('\n'),
    }
  }
  return null
}
