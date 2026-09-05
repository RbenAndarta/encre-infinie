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
 */
import { estIdRepere, OPTIONS_CAPTURE } from './ressources.js'

const INVITES = [
  {
    name: 'dessiner',
    description: 'Dessiner dans le cadre d’un repère, en brouillon d’abord, avec la capture du cadre sous les yeux.',
    arguments: [
      {
        name: 'repere',
        description: 'L’id NUMÉRIQUE du repère où dessiner — un nombre, pas un nom (voir encre://reperes).',
        required: true,
      },
      { name: 'demande', description: 'Ce qu’il faut dessiner, en français.', required: true },
      { name: 'style', description: 'Le nom d’un preset du kit de style (voir encre://style).', required: false },
    ],
  },
  {
    name: 'critiquer',
    description: 'Regarder le cadre d’un repère et dire ce qui cloche, SANS rien dessiner.',
    arguments: [{
      name: 'repere',
      description: 'L’id NUMÉRIQUE du repère à regarder — un nombre, pas un nom (voir encre://reperes).',
      required: true,
    }],
  },
  {
    name: 'tester',
    description: 'Un gabarit de test pour le développement : mesurer, dessiner, remesurer, comparer les captures.',
    arguments: [{ name: 'scenario', description: 'Ce qu’il faut éprouver, en français.', required: true }],
  },
]

export function listeInvites() { return INVITES }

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
 * « Dessine dans le cadre du repère NaN : » serait un refus déguisé en texte.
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
 * LES ARGUMENTS PRÉSENTS MAIS HORS DOMAINE — aujourd'hui `repere`, et lui seul.
 *
 * ⚠️ **UN ARGUMENT FAUTIF N'EST PAS UN ARGUMENT MANQUANT**, et les deux ne se
 * corrigent pas de la même façon : l'un se complète, l'autre se relit. D'où
 * deux fonctions et deux phrases, plutôt qu'un « argument invalide » qui
 * couvrirait les deux sans dire lequel.
 *
 * ⚠️ **POURQUOI UN `id` ET NON UN NOM.** Il aurait été possible d'accepter
 * « Test » et de le résoudre par `reperes.lister` avant de dicter. C'est refusé
 * pour une raison qui tient au contrat de ce fichier : **une invite doit se
 * rendre MÊME SANS ONGLET** — c'est ce qui la rend utile au moment où elle sert
 * le plus, au début, et le banc le mesure. Or résoudre un nom exige un appel à
 * la façade, donc un onglet : l'invite devrait alors soit refuser quand
 * l'onglet manque (contrat rompu), soit dicter un cadre inventé (le défaut
 * qu'on répare). Et le gabarit `encre://capture/repere/{id}` désigne déjà par
 * l'id : deux conventions pour une seule chose seraient une de trop. Le modèle
 * lit `encre://reperes` — la ressource écrite pour ça — et y trouve les ids.
 *
 * @param {string} nom @param {Record<string, string>} args
 * @returns {string[]} des phrases prêtes à lire, vide si tout va bien
 */
export function argumentsFautifs(nom, args) {
  const invite = INVITES.find((i) => i.name === nom)
  if (invite === undefined) return []
  if (!invite.arguments.some((a) => a.name === 'repere')) return []
  const brut = String(args?.repere ?? '')
  if (estIdRepere(brut)) return []
  /**
   * ⚠️ **LA VALEUR REÇUE EST CITÉE, ET BORNÉE.** Sans elle, le modèle ne sait
   * pas ce que le serveur a lu et réessaie à l'aveugle ; entière, elle ferait
   * repartir vers `stdout` ce qu'un client y a mis, aussi long qu'il veut.
   * Quarante caractères suffisent à reconnaître son propre argument.
   */
  const vu = brut.length > 40 ? `${brut.slice(0, 40)}… (${brut.length} caractères)` : brut
  return [
    `« repere » doit être l’id NUMÉRIQUE d’un repère, pas un nom (reçu « ${vu} ») — ` +
    'les ids se lisent dans la ressource encre://reperes, ou par l’outil reperes_lister',
  ]
}

/**
 * @param {string} nom @param {Record<string, string>} args
 * @returns {{ description: string, lectures: Array<{ commande: string, entree: object }>, texte: string } | null}
 */
export function planDInvite(nom, args) {
  /**
   * ⚠️ **`Number` NE VOIT ICI QU'UN ENTIER SÛR**, parce que `argumentsFautifs`
   * est passé avant (`serveur/mcp.js`). Ce n'est pas une supposition de
   * confort, et il a fallu DEUX tours pour le tenir : sans le contrôle de
   * FORME, `Number('Test')` rendait `NaN` ; sans le contrôle de VALEUR,
   * 309 chiffres rendaient `Infinity`. Les deux fois, cette fonction dictait au
   * modèle un `dessin.chemins` à un `cadre.id` impossible — un ordre d'écriture
   * faux, sorti d'une invite qui ne mute rien. Et rien en aval ne l'aurait
   * rattrapé : une invite n'appelle pas la façade, elle DICTE.
   */
  const id = Number(args?.repere)
  const capture = {
    commande: 'vision.capturer',
    entree: { cadre: { type: 'repere', id }, ...OPTIONS_CAPTURE },
  }
  if (nom === 'dessiner') {
    return {
      description: `Dessiner « ${args.demande} » au repère ${id}`,
      lectures: [capture],
      texte: [
        `Dessine dans le cadre du repère ${id} : ${args.demande}`,
        args.style === undefined || args.style === '' ? '' : `Style demandé : le preset « ${args.style} » du kit de ce canevas.`,
        '',
        'L’image ci-jointe EST le cadre où tu vas dessiner, à l’échelle : 1000 unités de large,',
        'la grille est de 100 unités, une unité de cadre = un pixel de cette image.',
        '',
        'La marche à suivre, dans cet ordre :',
        '1. `brouillon.ouvrir` — tout ce que tu poses ensuite part dans un calque de brouillon,',
        '   et se retire d’un seul coup.',
        `2. \`dessin.chemins\` avec \`cadre: { type: "repere", id: ${id} }\` — un trait par \`d\`,`,
        '   en chemins SVG. Pose la structure avant le détail.',
        '3. `vision.capturer` sur le même cadre — REGARDE ce que tu viens de faire.',
        '4. Corrige : `objets.modifier` si tu as nommé, sinon `historique.annuler` puis repose.',
        '5. `brouillon.valider` quand c’est juste, `brouillon.rejeter` sinon.',
        '',
        'Lis `encre://api` si tu hésites sur une unité, un plafond ou un profil de pression.',
      ].join('\n'),
    }
  }
  if (nom === 'critiquer') {
    return {
      description: `Critiquer le repère ${id}`,
      lectures: [capture],
      texte: [
        `Regarde le cadre du repère ${id} — l’image ci-jointe — et dis ce qui cloche.`,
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
        '1. `vision.vue` — la capture AVANT.',
        '2. `perf.mesurer` avec `dureeMs: 3000` — la mesure au repos (elle observe, elle n’attend pas).',
        '3. Joue le scénario par des appels d’outils.',
        '4. `perf.mesurer` à nouveau, PENDANT que le scénario tourne si c’est possible.',
        '5. `vision.vue` — la capture APRÈS.',
        '6. Rends un tableau : fps, pire frame, frames sautées, commandes drainées, avant et après.',
        '',
        'Dis ce que tu as mesuré, pas ce que tu attendais. Un chiffre sans son unité ne compte pas.',
      ].join('\n'),
    }
  }
  return null
}
