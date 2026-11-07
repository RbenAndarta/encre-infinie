import { installApparence, setChoixApparence, type Apparence, type ChoixApparence } from './theme'
import { ACTIONS, ACTIONS_LIBELLE, compiler, conflits, GESTES_USINE, type ActionGeste } from './gestes'
import { auBoutonUi, fermerBulles, poserLectures } from './panneau-ui'
import { refleterMenu } from './menu-ui'

/**
 * PRÉFÉRENCES D'APPLICATION (vague 10, T1) — le socle, et le hub qui l'héberge.
 *
 * Neuf vagues ont posé leurs réglages là où ils tombaient : vingt-sept clés
 * `localStorage`, une courbe de pression globale logée dans le Brush Studio
 * « en attendant les Préférences », un horizon de prédiction qui se déclare
 * lui-même global dans son propre commentaire. Ce module leur construit une
 * maison. Il n'en RAPATRIE aucun aujourd'hui : inventer un modèle et migrer
 * vingt-sept clés dans le même diff, c'est rejouer la leçon n°36 — celle qui a
 * coûté un trait à Reda. Le hub les adoptera plus tard, par leur API, sans
 * jamais toucher à leurs données.
 *
 * UN seul locataire ici, et il est choisi pour être le plus petit possible : le
 * délai de rafale d'annulation (« Rapid Undo Delay », handbook Actions §8). Il
 * suffit à prouver la plomberie de bout en bout — modèle → panneau →
 * consommateur → persistance → défaut — sans rien risquer d'autre.
 *
 * DEUX PROPRIÉTÉS QUI NE SE NÉGOCIENT PAS :
 *
 *  - **Un utilisateur qui n'ouvre jamais ce panneau ne voit RIEN changer.** Les
 *    valeurs d'usine SONT le comportement d'avant la tranche, au bit.
 *  - **Une seule dépendance, et elle est une FEUILLE.** Depuis la T3, ce module
 *    importe `theme.ts` (le résolveur d'apparence) — qui, lui, n'importe rien
 *    du tout. La chaîne reste donc acyclique par construction, et `tools.ts`
 *    peut continuer d'y lire son délai sans risque.
 *
 * Il ne touche pas le chemin pointeur→pixel : sa seule lecture chaude est un
 * accès de champ, au POSÉ d'un bouton d'annulation — jamais par frame.
 */

/**
 * Le modèle. Un champ = un réglage global, indépendant du document ET de la
 * brosse (c'est la règle de tri de la vague : ce qui appartient à une brosse
 * reste dans la brosse, ce qui appartient au document reste dans le document).
 */
export interface Prefs {
  /**
   * Maintien sur ↶ / ↷ avant que les coups s'enchaînent, en millisecondes.
   * Handbook Actions §8 : « Rapid Undo Delay — slider 0 à 1,5 s ». La PÉRIODE
   * de la rafale, elle, n'est pas exposée chez Procreate et ne l'est pas ici.
   */
  rafaleDelaiMs: number
  /** Apparence de l'interface, telle que l'utilisateur la CHOISIT (T3). */
  apparence: ChoixApparence
  /**
   * Apparence RÉSOLUE au dernier calcul — un CACHE, jamais une seconde source.
   *
   * Il n'existe que pour supprimer le flash au chargement : le script en tête de
   * `index.html` doit poser l'attribut AVANT le premier rendu, donc avant que le
   * moindre module soit évalué. Lui faire refaire la résolution supposerait d'y
   * recopier la règle (et, pour « suivre le canvas », la table des six thèmes) —
   * deux vérités à tenir d'accord, exactement ce que la leçon n°79 interdit. Il
   * relit donc simplement ce que le résolveur a écrit la dernière fois.
   *
   * Péremption assumée et bornée : si l'environnement a changé entre deux
   * sessions (macOS passé en clair, thème de canvas changé), le cache est faux
   * pendant l'intervalle entre le premier rendu et `installPrefs()` — une frame.
   * C'est le prix du zéro-flash, et il est payé dans le seul cas où l'ancienne
   * valeur était de toute façon la bonne à l'instant où l'utilisateur a quitté.
   */
  apparenceResolue: Apparence
  /**
   * La main qui DESSINE (T4) — le « Right-hand interface » du handbook, nommé
   * par sa cause plutôt que par son effet.
   *
   * Aucune résolution : contrairement à l'apparence, ce choix EST déjà sa
   * réponse. Il n'a donc pas de cache — le script anti-flash le lit tel quel.
   */
  main: 'droite' | 'gauche'
  /**
   * GESTES (T5) — un champ de CHOIX par échelon de doigts, plus le scrub et le
   * seuil du tap. Six champs ordinaires, et c'est délibéré : ils passent par la
   * même lecture défensive et la même garde à deux étages que tout le reste, au
   * lieu qu'un format de sérialisation soit inventé pour eux. Leur COMPILATION
   * en table chaude vit dans `gestes.ts` ; ici on ne stocke que le choix.
   */
  gesteTap2: ActionGeste
  gesteTap3: ActionGeste
  gesteTap4: ActionGeste
  gesteTap5: ActionGeste
  gesteScrub: 'actif' | 'inactif'
  gesteSeuilMs: number
  /**
   * ÉCHELLE DU TEXTE de l'interface (T6) — le « Dynamic Type » du handbook §3.
   * Multiplie les 113 tailles de la feuille, toutes passées en `rem` par cette
   * tranche. 1 = le rendu d'avant, au pixel.
   */
  echelleTexte: number
  /**
   * ANNONCE DU NOM de la couleur active à chaque changement (les « Color
   * Description Notifications » du handbook §3). ÉTEINTE par défaut : un
   * message à chaque pastille serait bavard pour qui n'en a pas besoin, et la
   * règle de la vague est qu'un réglage neuf ne change rien tant que personne
   * ne l'a ouvert.
   */
  annonceCouleur: 'actif' | 'inactif'
  /**
   * PRÉSENTATION DE LA BARRE DE SÉLECTION (constat n°31 : « le modal de
   * sélection est très mal présenté, trop d'options, tout en vrac »).
   *
   * `'deux'` = une barre par OUTIL, façon Procreate — « Sélection » sous S,
   * « Transformation » sous V, le reste dans le menu « Plus ⋯ ».
   * `'classique'` = l'ancien modal unique, tous les boutons à plat.
   *
   * SEULE PRÉFÉRENCE DE CE MODULE DONT L'USINE N'EST PAS LE COMPORTEMENT
   * D'AVANT LA TRANCHE, et c'est délibéré : la tranche existe parce que le
   * comportement d'avant a été jugé, avec des mots, mauvais. `'classique'` est
   * la marche arrière, pas le défaut.
   */
  barreSelection: 'deux' | 'classique'
  /**
   * QUICKSHAPE (A12) — les deux seuils qui règlent un geste DESTRUCTIF, et
   * l'interrupteur qui manquait.
   *
   * `qsMaintienMs` : combien de temps la pointe doit rester immobile avant que
   * la forme remplace le tracé. **Source de l'usine : décision de Reda,
   * 2026-08-19, « ressenti Procreate ~1 s ».** Domaine 300 à 3 000 ms : sous
   * 300 ms, une hésitation ordinaire de fin de trait déclencherait la
   * cristallisation (c'est le défaut que la décision de Reda a corrigé en
   * passant de 550 à 1 000) ; au-delà de 3 000 ms, le geste cesse d'être
   * tenable à la main.
   *
   * `qsImmobilePx` : de combien la pointe a le droit de trembler sans que le
   * chrono reparte, en px ÉCRAN. **VALEUR D'USINE HÉRITÉE, NON SOURCÉE**
   * (leçon n°99) — ni le handbook Procreate ni `docs/recherche-procreate.md`
   * n'en donnent : elle est reprise telle quelle et devient réglable, ce qui
   * est exactement ce qu'une constante sans source doit devenir. Domaine 1 à
   * 12 px : à 0 le moindre bruit du numériseur relancerait le chrono, au-delà
   * de 12 px la « pointe immobile » couvrirait un vrai déplacement.
   *
   * `quickShape` : ACTIF d'usine — la tranche ne retire rien à personne. Sa
   * sortie est ce qui manquait le plus : un geste destructif sans interrupteur.
   */
  qsMaintienMs: number
  qsImmobilePx: number
  quickShape: 'actif' | 'inactif'
  /**
   * BROSSES EXPÉRIMENTALES (moteur de brosses, D1) — l'Aérographe, premier trait
   * DOUX, n'apparaît dans la bibliothèque que si ce réglage est ACTIF (ou avec
   * `?labo=1`) tant que ses tuiles de calque (D3′) ne sont pas là : au-delà
   * d'une quarantaine de grands traits doux à l'écran, il ralentit. ÉTEINT
   * d'usine — la règle de la vague : un réglage neuf ne change rien tant que
   * personne ne l'a ouvert. Il ne CACHE jamais une donnée : un trait doux déjà
   * posé s'affiche toujours.
   */
  experimental: 'actif' | 'inactif'
  /**
   * PIPETTE AU MAINTIEN (Calques T11d, spec `2-calques-couleurs.md` § C) — le
   * « toucher et maintenir » de Procreate (Préférences › Gestes › Pipette) :
   * une brosse POSÉE et tenue immobile `pipetteMaintienMs` devient la pipette —
   * le point d'encre posé s'efface, la loupe paraît sous la pointe, le relâché
   * prélève. ÉTEINTE d'usine, comme le veut la spec : au stylet, un point tenu
   * est aussi un geste de PEINTRE (un point appuyé, A28), et la règle de la
   * vague tient — un réglage neuf ne change rien tant que personne ne l'a ouvert.
   *
   * L'immobilité se juge au seuil `qsImmobilePx` (« Tremblement », px ÉCRAN) :
   * une seule idée de la pointe immobile dans l'app, pas deux réglages qui
   * divergent. Délai : 500 ms d'usine — moitié du maintien de QuickShape. Les
   * deux domaines se chevauchent : au posé, `main.ts` borne le délai effectif à
   * 50 ms SOUS le maintien de QuickShape (si elle est active), si bien qu'un
   * point tenu ne peut jamais devenir une forme avant d'être la pipette.
   */
  pipetteMaintien: 'actif' | 'inactif'
  pipetteMaintienMs: number
  /**
   * LE POT DE PEINTURE (ColorDrop T5, `docs/remplissage/spec.md` § 1.4) — réglés
   * par le GESTE, jamais par un panneau : goutte tenue immobile sur la zone, puis
   * glisser horizontal (seuil) ou vertical (fermeture), comme le « ColorDrop
   * Threshold » de Procreate. Mémorisés au RELÂCHÉ qui valide (un Échap ne
   * mémorise rien).
   *  - `colorDropSeuil` : en %, une encre fait barrière si son contraste avec la
   *    graine le DÉPASSE ; plafonné à 97,6 % comme Procreate ; 40 % d'usine (la
   *    constante de T4, recopiée sans être touchée : la tranche est neutre tant
   *    que personne ne règle).
   *  - `colorDropFermeture` : en px ÉCRAN au moment du geste — la largeur d'un
   *    interstice traité comme fermé (« Fermer les trous ») ; 3 px d'usine (la
   *    constante de T4).
   */
  colorDropSeuil: number
  colorDropFermeture: number
}

/**
 * VALEURS D'USINE — et le premier des deux étages de garde de la leçon n°80.
 * Le type `Required<Prefs>` fait que **l'ajout d'un champ à `Prefs` sans son
 * usine NE COMPILE PAS**. Un frère oublié n'est plus un oubli silencieux, c'est
 * une erreur de `tsc`.
 *
 * `rafaleDelaiMs: 350` n'est pas un chiffre choisi ici : c'est la constante qui
 * vivait en dur dans `tools.ts` depuis la vague 4, déplacée sans être touchée.
 * C'est ce qui rend la tranche neutre par construction.
 */
const USINE: Required<Prefs> = {
  rafaleDelaiMs: 350,
  // SOMBRE et non « auto », et c'est argumenté : sombre est l'état validé par
  // Reda depuis l'étape 1. Avec « auto » par défaut, un `prefers-color-scheme:
  // light` sur son Mac ferait basculer toute son interface au premier
  // chargement après la mise à jour — un changement qu'il n'a pas demandé, posé
  // par une tranche censée être neutre. Auto est un CHOIX, pas un défaut.
  apparence: 'sombre',
  apparenceResolue: 'sombre',
  // DROITIER par défaut : c'est la disposition qui existe depuis l'étape 1, et
  // celle de Procreate. Le mode gaucher ne se DEVINE pas — aucun signal
  // n'indique la main d'un utilisateur, et se tromper déplacerait toute son
  // interface sans qu'il l'ait demandé.
  main: 'droite',
  // Les défauts des gestes ne sont pas choisis ici : ils sont RECOPIÉS de
  // `GESTES_USINE`, qui est lui-même la transcription littérale du code d'avant
  // la tranche. Une seule source, donc rien à tenir d'accord.
  gesteTap2: GESTES_USINE.tap2,
  gesteTap3: GESTES_USINE.tap3,
  gesteTap4: GESTES_USINE.tap4,
  gesteTap5: GESTES_USINE.tap5,
  gesteScrub: GESTES_USINE.scrub ? 'actif' : 'inactif',
  gesteSeuilMs: GESTES_USINE.seuilMs,
  echelleTexte: 1,
  annonceCouleur: 'inactif',
  barreSelection: 'deux',
  // Les CONSTANTES D'AUJOURD'HUI, recopiées sans être touchées : c'est ce qui
  // rend la tranche neutre par construction (même geste que `rafaleDelaiMs`).
  qsMaintienMs: 1000,
  qsImmobilePx: 3,
  quickShape: 'actif',
  experimental: 'inactif',
  pipetteMaintien: 'inactif',
  pipetteMaintienMs: 500,
  colorDropSeuil: 40,
  colorDropFermeture: 3,
}

/**
 * Domaine de chaque réglage, dans l'unité du réglage. Même garde au TYPE que
 * l'usine (`Record<keyof Prefs, …>`) : un champ ajouté sans son domaine ne
 * compile pas non plus. Le `pas` est celui du curseur — un modèle hors grille
 * afficherait un autre nombre que celui qu'il porte, donc deux états au lieu
 * d'un (la remarque est déjà écrite sur `surGrille`, dans `tools.ts`).
 */
type Domaine =
  | { type: 'nombre'; min: number; max: number; pas: number }
  | { type: 'choix'; valeurs: readonly string[] }

const DOMAINE: Record<keyof Prefs, Domaine> = {
  rafaleDelaiMs: { type: 'nombre', min: 0, max: 1500, pas: 50 },
  apparence: { type: 'choix', valeurs: ['auto', 'sombre', 'clair', 'canvas'] },
  apparenceResolue: { type: 'choix', valeurs: ['sombre', 'clair'] },
  main: { type: 'choix', valeurs: ['droite', 'gauche'] },
  gesteTap2: { type: 'choix', valeurs: ACTIONS },
  gesteTap3: { type: 'choix', valeurs: ACTIONS },
  gesteTap4: { type: 'choix', valeurs: ACTIONS },
  gesteTap5: { type: 'choix', valeurs: ACTIONS },
  gesteScrub: { type: 'choix', valeurs: ['actif', 'inactif'] },
  // 120 ms : au-dessous, un tap bref cesse d'être détectable à la main. 800 ms :
  // au-dessus, ce n'est plus un tap mais un maintien, et le geste entrerait en
  // concurrence avec le pincement.
  gesteSeuilMs: { type: 'nombre', min: 120, max: 800, pas: 10 },
  // 0,8 a 1,6 : au-dela l'interface deborde de l'ecran (mesure a la vague 5 :
  // la barre d'onglets du selecteur debordait deja a l'echelle 1).
  echelleTexte: { type: 'nombre', min: 0.8, max: 1.6, pas: 0.1 },
  annonceCouleur: { type: 'choix', valeurs: ['actif', 'inactif'] },
  barreSelection: { type: 'choix', valeurs: ['deux', 'classique'] },
  qsMaintienMs: { type: 'nombre', min: 300, max: 3000, pas: 50 },
  qsImmobilePx: { type: 'nombre', min: 1, max: 12, pas: 1 },
  quickShape: { type: 'choix', valeurs: ['actif', 'inactif'] },
  experimental: { type: 'choix', valeurs: ['actif', 'inactif'] },
  pipetteMaintien: { type: 'choix', valeurs: ['actif', 'inactif'] },
  // 200 ms : en dessous, la moindre hésitation au posé ouvrirait la pipette.
  // 1 500 ms : au-delà, le geste n'est plus tenable à la main.
  pipetteMaintienMs: { type: 'nombre', min: 200, max: 1500, pas: 50 },
  // 97,6 % : le plafond de Procreate (au-delà, tout fait barrière sauf la graine
  // elle-même). Au dixième : le geste avance de 1 % pour 4 px.
  colorDropSeuil: { type: 'nombre', min: 0, max: 97.6, pas: 0.1 },
  // 20 px écran : au-delà, la fermeture avale des zones voulues (deux traits
  // parallèles proches) ; 0 = aucune fermeture.
  colorDropFermeture: { type: 'nombre', min: 0, max: 20, pas: 1 },
}

const LS_PREFS = 'encre-prefs-v1'

/** Version affichée à l'à-propos. Le tampon (commit court + heure de build) est
 * injecté par `vite.config.ts` ; hors build, on le DIT au lieu d'afficher un
 * vide qui ressemblerait à une panne. */
const VERSION_BUILD = typeof __ENCRE_BUILD__ === 'string' ? __ENCRE_BUILD__ : 'développement'

/**
 * Numéro de schéma ÉCRIT dans la charge utile, et **jamais relu** — c'est écrit
 * ici pour qu'aucun lecteur ne le prenne pour un verrou de compatibilité.
 *
 * La compatibilité de ce module tient par le NOM des champs et par la lecture
 * défensive champ par champ : un enregistrement d'un autre schéma est relu
 * exactement comme les autres, et ce qui n'est plus lisible retombe sur son
 * usine. `lirePrefs` n'inspecte donc pas `v`, et le cas 10 de l'auto-test le
 * PROUVE (`{"v":99,…}` rend bien sa valeur). La rupture, si elle devient un jour
 * nécessaire, se fera par la CLÉ (`encre-prefs-v2`), qui est le seul mécanisme
 * capable d'ignorer un ancien enregistrement sans le détruire.
 *
 * Il reste écrit parce qu'il coûte quatre octets et qu'il datera l'enregistrement
 * pour un humain qui ouvrirait la base à la main.
 */
const SCHEMA = 1

let valeurs: Required<Prefs> = { ...USINE }
let charge = false
let sale = false

/**
 * Ramène une valeur DANS son domaine : sur la grille pour un nombre, dans la
 * liste pour un choix. Rend `null` quand la valeur n'appartient pas au domaine
 * et qu'aucun rattrapage n'a de sens — c'est ce `null` qui fait retomber le
 * champ sur son usine ET le fait NOMMER par la lecture défensive.
 */
function dansDomaine(clef: keyof Prefs, v: unknown): number | string | null {
  const d = DOMAINE[clef]
  if (d.type === 'nombre') {
    if (typeof v !== 'number' || !Number.isFinite(v)) return null
    const k = Math.round((v - d.min) / d.pas)
    return Math.min(d.max, Math.max(d.min, +(d.min + k * d.pas).toFixed(4)))
  }
  // Un choix hors liste ne se « rapproche » pas : on ne devine pas ce qu'un
  // « sombree » voulait dire. Il retombe sur son usine et son nom part au
  // journal, comme un champ absent.
  return typeof v === 'string' && d.valeurs.includes(v) ? v : null
}

/**
 * LECTURE DÉFENSIVE, champ par champ — le second étage de la leçon n°80.
 *
 * Fonction PURE (elle prend le texte brut, elle ne lit pas la base) pour que
 * l'auto-test puisse l'exercer sur des enregistrements fabriqués, y compris
 * ceux qu'aucun utilisateur n'a jamais produits.
 *
 * Elle **NOMME** ce qui manque au lieu de le taire, et elle **NE JETTE PAS**
 * l'enregistrement pour autant : on n'expulse pas le dessinateur pour la ligne
 * oubliée d'un développeur. Un champ illisible, hors bornes ou hors grille
 * retombe sur son usine, et son nom part dans `manquants`. Un champ ABSENT
 * (une préférence ajoutée après l'enregistrement — ColorDrop T5) prend son
 * usine EN SILENCE et part dans `absents` : ce n'est pas une panne, c'est un
 * profil plus ancien que l'app, et l'avertir à CHAQUE chargement salirait la
 * console de tous les utilisateurs d'avant (garde T5). Le chargeur réécrit
 * alors le profil complet, aussitôt.
 *
 * `saboter = 1` SAUTE le balayage et prend l'enregistrement tel quel : c'est le
 * temps 1 de la leçon n°75 — sans avoir vu la sonde dire « défaut », « tout va
 * bien » ne mesure que du silence.
 */
export function lirePrefs(
  brut: string | null,
  saboter = 0,
): { prefs: Required<Prefs>; manquants: string[]; absents: string[] } {
  const out: Required<Prefs> = { ...USINE }
  const manquants: string[] = []
  const absents: string[] = []
  if (brut === null) return { prefs: out, manquants, absents }
  let obj: Record<string, unknown>
  try {
    const p: unknown = JSON.parse(brut)
    if (p === null || typeof p !== 'object') {
      return { prefs: out, manquants: ['(enregistrement illisible)'], absents }
    }
    obj = p as Record<string, unknown>
  } catch {
    return { prefs: out, manquants: ['(JSON illisible)'], absents }
  }
  if (saboter === 1) {
    // Le témoin : on recopie sans rien vérifier. Un champ absent reste absent,
    // un « vite » reste une chaîne — et l'auto-test DOIT le voir.
    for (const clef of Object.keys(USINE) as Array<keyof Prefs>) {
      ;(out as Record<string, unknown>)[clef] = obj[clef]
    }
    return { prefs: out, manquants, absents }
  }
  for (const clef of Object.keys(USINE) as Array<keyof Prefs>) {
    if (!(clef in obj)) {
      absents.push(clef)
      continue
    }
    const v = dansDomaine(clef, obj[clef])
    if (v === null) {
      manquants.push(clef)
      continue
    }
    ;(out as Record<string, unknown>)[clef] = v
  }
  return { prefs: out, manquants, absents }
}

/**
 * Charge à la PREMIÈRE demande, jamais à l'import. Deux lecteurs l'appellent —
 * le consommateur (`rafaleDelaiMs`, au posé d'un bouton) et le panneau (à son
 * installation) — et il n'y a qu'un chemin de chargement, donc pas de fenêtre
 * où l'un lirait l'usine pendant que l'autre a déjà lu le disque.
 */
/**
 * COMPILE les gestes dans leur table chaude (T5). Appelée à la fin du
 * chargement et après CHAQUE écriture d'un champ `geste*` — jamais depuis un
 * gestionnaire de pointeur, et c'est l'invariant que la garde doit vérifier.
 *
 * Un seul point de code fait le pont entre le modèle persisté et la structure
 * lue par `nav.ts` : deux chemins de compilation auraient fini par diverger, et
 * c'est le genre de divergence qui ne se voit qu'à la main.
 */
function compilerGestes(): void {
  compiler({
    tap2: valeurs.gesteTap2,
    tap3: valeurs.gesteTap3,
    tap4: valeurs.gesteTap4,
    tap5: valeurs.gesteTap5,
    scrub: valeurs.gesteScrub === 'actif',
    seuilMs: valeurs.gesteSeuilMs,
  })
}

function assurerCharge(): void {
  if (charge) return
  charge = true
  let brut: string | null = null
  try {
    brut = localStorage.getItem(LS_PREFS)
  } catch {
    // Mode privé, quota, stockage refusé : on dessine quand même, aux valeurs
    // d'usine. Une préférence perdue ne vaut pas un canvas perdu.
    //
    // ⚠️ La compilation des gestes est OBLIGATOIRE ici aussi, et c'est un piège
    // que ce chemin a bien failli garder : la table chaude naît à zéro, donc un
    // retour anticipé la laisserait vide et TOUS les taps deviendraient inertes
    // — annuler et rétablir morts, en navigation privée, sans un message. Un
    // chemin de repli qui saute l'initialisation est exactement le « chemin non
    // exercé » de la leçon n°58.
    compilerGestes()
    return
  }
  const { prefs, manquants, absents } = lirePrefs(brut)
  valeurs = prefs
  for (const nom of manquants) {
    console.warn(`[encre] Préférences : « ${nom} » illisible ou hors domaine — valeur d'usine appliquée`)
  }
  // un profil plus ancien que l'app : complété en silence et RÉÉCRIT complet
  // TOUT DE SUITE (le chargement est un point de repos). Pas par `sale` : le
  // `pagehide` de cet onglet réécrirait alors, sans que personne n'ait rien
  // réglé ici, par-dessus ce qu'un autre onglet (ou le banc) a écrit entre-temps
  // — mesuré au premier jet (`banc:qs-modif`, « usine 1 000 ms » rouge).
  if (brut !== null && absents.length > 0) {
    try {
      localStorage.setItem(LS_PREFS, JSON.stringify({ v: SCHEMA, ...valeurs }))
    } catch {
      // le stockage peut refuser : l'usine vaut pour cette session, rien de cassé
    }
  }
  // ICI et pas à l'installation du panneau : `nav.ts` peut recevoir un tap
  // AVANT que le hub ne soit installé, et il lirait alors une table vide. La
  // compilation suit donc le CHARGEMENT, qui est lui-même déclenché par le
  // premier lecteur — quel qu'il soit.
  compilerGestes()
}

/** Écrit si quelque chose a bougé. Appelée aux points de REPOS (relâché d'un
 * curseur, fermeture de page), jamais à chaque échantillon d'un glissement :
 * `localStorage` est une écriture synchrone. */
export function enregistrerPrefs(): void {
  if (!sale) return
  sale = false
  try {
    localStorage.setItem(LS_PREFS, JSON.stringify({ v: SCHEMA, ...valeurs }))
  } catch {
    // idem : le stockage peut refuser, le dessin continue.
  }
}

/** L'état courant, en copie — personne ne mute le modèle par la bande. */
export function prefsCourantes(): Required<Prefs> {
  assurerCharge()
  return { ...valeurs }
}

/** Règle un champ (sur grille) et marque à écrire. L'écriture, elle, attend
 * `enregistrerPrefs()`. */
export function reglerPref<K extends keyof Prefs>(clef: K, v: Prefs[K]): void {
  assurerCharge()
  const propre = dansDomaine(clef, v)
  // Une valeur hors domaine posée PAR LE CODE est un bug de code, pas une base
  // abîmée : elle se signale au lieu d'être silencieusement remplacée par
  // l'usine (ce que fait la lecture, elle, parce qu'elle lit un disque qu'on ne
  // contrôle pas).
  if (propre === null) {
    console.warn(`[encre] Préférences : valeur hors domaine pour « ${clef} » — ignorée`)
    return
  }
  if (valeurs[clef] === propre) return
  ;(valeurs as Record<string, unknown>)[clef] = propre
  sale = true
  // RECOMPILATION à l'ÉCRITURE — le seul moment où la table chaude change, et
  // il est aussi loin d'un geste qu'on peut l'être : on vient de taper un bouton
  // du panneau. Le test de préfixe est dérivé du NOM du champ plutôt qu'écrit en
  // liste : un septième réglage de geste se compilera sans qu'on y pense, là où
  // une énumération l'aurait oublié (leçon n°79).
  if (clef.startsWith('geste')) compilerGestes()
  // Les brosses expérimentales (D1) : la bibliothèque se refait à l'écriture,
  // case du panneau ou « Valeurs d'usine » — un seul site, pas deux.
  if (clef === 'experimental') for (const f of abonnesExperimental) f()
}

/**
 * LE CONSOMMATEUR — lu au POSÉ du bouton d'annulation, jamais par frame, jamais
 * pendant un trait. C'est une lecture de champ derrière un booléen déjà vrai.
 *
 * Lu à CHAQUE posé et non capturé une fois : c'est ce qui fait qu'un réglage
 * change le comportement tout de suite, sans rechargement.
 */
export function rafaleDelaiMs(): number {
  assurerCharge()
  return valeurs.rafaleDelaiMs
}

/**
 * LA PRÉSENTATION DE LA BARRE DE SÉLECTION (constat n°31) — lue par
 * `syncSelectionBar`, c'est-à-dire à chaque changement de sélection ou d'outil.
 * Jamais par frame, jamais pendant un trait : c'est une lecture de champ
 * derrière un booléen déjà vrai, exactement comme `rafaleDelaiMs`.
 *
 * Lue à CHAQUE synchronisation et non capturée une fois : c'est ce qui fait que
 * le réglage s'applique à chaud, sans rechargement.
 */
export function barreSelection(): 'deux' | 'classique' {
  assurerCharge()
  return valeurs.barreSelection
}

/**
 * L'APPLICATION À CHAUD, côté main.ts. Un abonné, pas un import : `prefs.ts`
 * n'a qu'une dépendance et elle est une FEUILLE (`theme.ts`) — appeler
 * `syncSelectionBar` d'ici ferait un cycle `prefs → main → prefs`. C'est le
 * même motif que `onPopoverChange` dans `tools.ts`.
 */
const abonnesBarre: Array<() => void> = []
export function onBarreSelection(fn: () => void): void {
  abonnesBarre.push(fn)
}

/**
 * LES BROSSES EXPÉRIMENTALES (D1) : le réglage, OU `?labo=1` dans l'adresse
 * (bancs, démonstration — jamais écrit sur le disque). Lu à l'installation de
 * la bibliothèque et à chaque changement du réglage (`onExperimental`), jamais
 * par frame.
 */
const LABO = typeof location !== 'undefined' && new URLSearchParams(location.search).get('labo') === '1'
export function experimentalActif(): boolean {
  assurerCharge()
  return LABO || valeurs.experimental === 'actif'
}
const abonnesExperimental: Array<() => void> = []
export function onExperimental(fn: () => void): void {
  abonnesExperimental.push(fn)
}

/**
 * LES TROIS LECTEURS DE QUICKSHAPE (A12) — des SCALAIRES, et c'est une
 * contrainte de chemin chaud, pas un goût. `prefsCourantes()` rend une COPIE
 * de l'objet ; l'appeler depuis le ticker allouerait par frame. Ces trois-là
 * rendent un nombre ou un booléen derrière un `assurerCharge()` déjà passé.
 *
 * Leur appelant les lit UNE FOIS PAR GESTE, au posé — pas ici : c'est
 * `main.ts` qui latche, comme il latche déjà la portée de la gomme.
 */
export function qsMaintienMs(): number { assurerCharge(); return valeurs.qsMaintienMs }
/** Le pot de peinture (T5) : lus à l'APPUI sur la pastille, jamais par frame. */
export function colorDropSeuil(): number { assurerCharge(); return valeurs.colorDropSeuil }
export function colorDropFermeture(): number { assurerCharge(); return valeurs.colorDropFermeture }
/** Mémorise le réglage VALIDÉ d'un remplissage (au relâché — un point de repos :
 * `localStorage` est une écriture synchrone). */
export function memoriserColorDrop(seuil: number, fermeture: number): void {
  reglerPref('colorDropSeuil', seuil)
  reglerPref('colorDropFermeture', fermeture)
  enregistrerPrefs()
}
export function qsImmobilePx(): number { assurerCharge(); return valeurs.qsImmobilePx }
export function pipetteMaintienActif(): boolean { assurerCharge(); return valeurs.pipetteMaintien === 'actif' }
export function pipetteMaintienMs(): number { assurerCharge(); return valeurs.pipetteMaintienMs }
export function quickShapeActif(): boolean { assurerCharge(); return valeurs.quickShape === 'actif' }

/**
 * Période de la rafale, une fois enclenchée. ~13,3 coups/s : le pas de 90 ms
 * d'avant ne donnait que 11,1/s, sous la fourchette visée de 12-15/s. Elle vit
 * ICI et non dans `tools.ts` depuis que le libellé du panneau doit la citer :
 * **un seul point de code produit la grandeur, pour ses deux usages** — le
 * mécanisme et l'affichage (leçon n°78, où deux copies d'un même modèle
 * annonçaient un chiffre faux).
 */
export const RAFALE_PERIODE_MS = 75

/**
 * PLANCHER DE LA PREMIÈRE RÉPÉTITION, en ms depuis le posé — l'invariant
 * « un appui BREF vaut UN pas, TOUJOURS ».
 *
 * Sans lui, le mécanisme comptait double sur un tap dès que le réglage
 * descendait sous ~125 ms : le coup du posé part immédiatement, puis
 * `setInterval` livre sa première répétition une période après l'amorçage —
 * soit 75 ms après le posé à réglage 0. Un tap humain dure ~100 ms : il
 * franchissait ce seuil et annulait deux fois.
 *
 * 200 ms et non 75 : le seuil doit être au-dessus du DOMAINE du tap, pas au
 * ras d'un de ses tirages. C'est le même raisonnement que le seuil de tap bref
 * de `nav.ts` (350 ms), pris ici à sa borne basse pour ne pas manger la moitié
 * de la plage du réglage.
 *
 * Il ne touche PAS le défaut : à 350 ms, `350 + 75 = 425 > 200`, donc le
 * plancher n'a rien à corriger et la rafale d'avant la tranche est rendue au
 * bit. Il ne mord que sous 125 ms de réglage, c'est-à-dire exactement là où le
 * comptage double existait.
 */
export const RAFALE_PLANCHER_MS = 200

/**
 * Le délai à ARMER pour un réglage donné — fonction PURE, pour que l'auto-test
 * l'exerce sans toucher au modèle vivant (une sonde qui mute ce qu'elle mesure
 * n'est pas une sonde).
 *
 * `saboter = 1` retire le plancher : c'est la contre-preuve du temps 1 de la
 * leçon n°75. Sans elle, « un tap ne compte jamais double » ne mesurerait que
 * du silence — il faut avoir VU la sonde annoncer le double comptage.
 */
export function delaiAmorcagePour(delaiMs: number, saboter = 0): number {
  if (saboter === 1) return delaiMs
  return Math.max(delaiMs, RAFALE_PLANCHER_MS - RAFALE_PERIODE_MS)
}

/** L'instant de la PREMIÈRE répétition pour un réglage donné, en ms depuis le
 * posé. Un seul point de code le produit ; le mécanisme, le libellé et
 * l'auto-test le lisent tous les trois ici. */
export function premiereRepetitionPour(delaiMs: number, saboter = 0): number {
  return delaiAmorcagePour(delaiMs, saboter) + RAFALE_PERIODE_MS
}

/** Le délai à ARMER pour le réglage COURANT — ce que `tools.ts` passe à
 * `setTimeout`. Le réglage gouverne QUAND la rafale s'enclenche ; le plancher
 * garantit seulement que sa première répétition ne tombe jamais dans la durée
 * d'un tap. */
export function delaiAmorcageMs(): number {
  return delaiAmorcagePour(rafaleDelaiMs())
}

/**
 * L'instant de la première répétition pour le réglage courant. C'est la
 * grandeur que l'utilisateur RESSENT, donc celle que le libellé affiche quand
 * elle diffère du réglage — sinon le panneau annoncerait « immédiate » pour
 * quelque chose qui prend 200 ms, et le lecteur ne pourrait ni le confirmer ni
 * le contredire (leçon n°78).
 */
export function premiereRepetitionMs(): number {
  return premiereRepetitionPour(rafaleDelaiMs())
}

// ————————————————————————————————————————————————— le hub à onglets

/** Les vues du hub, dans l'ordre où elles s'affichent. Chacune n'est écrite
 * qu'avec ce qu'elle montre : un onglet qui n'affiche rien est un état sans
 * contenu (« Information » est arrivé en T7, « Aide » en T9 avec le bandeau de
 * raccourcis qu'elle a retiré de l'écran). Le rejeu vidéo, lui, n'a PAS pris
 * d'onglet : c'est un export, il vit sous « Partager ». « Ajouter » et « Toile »
 * (TB) arrivent en tête, l'ordre de Procreate, avec le Texte et les Guides que
 * la barre du haut leur a rendus. */
export type HubVue = 'ajouter' | 'toile' | 'partager' | 'prefs' | 'info' | 'aide'

const VUES: readonly HubVue[] = ['ajouter', 'toile', 'partager', 'prefs', 'info', 'aide']

/**
 * Montre une vue du hub. L'état actif est porté par une CLASSE et stylé par la
 * feuille — jamais par un style en ligne posé à la construction, qui bat
 * silencieusement toute la feuille pour cet élément (leçon n°83, où deux
 * boutons rendaient la même couleur depuis toujours). C'est ce qui rend
 * l'indicateur mesurable AU RENDU, et pas seulement présent dans le DOM.
 */
/**
 * Ce que le hub sait demander au DOCUMENT pour son onglet Information (T7).
 * Des fonctions et non des valeurs : elles ne sont appelées qu'à l'OUVERTURE de
 * l'onglet, jamais par frame — et `main.ts`, qui les fournit, est le seul à
 * savoir où vivent ces vérités.
 */
export interface InfosDoc {
  /** Vivants et effacés SÉPARÉMENT : « 12 400 traits » sans dire s'il compte la
   * corbeille est un piège (leçon n°78). */
  traits(): { vivants: number; effaces: number }
  calques(): { calques: number; groupes: number }
  /** Bbox MONDE de l'encre visible, ou `null` si le document est vide. */
  etendue(): { x0: number; y0: number; x1: number; y1: number } | null
  /** Nom et date d'écriture, quand la galerie est disponible. La date de
   * CRÉATION existe dans l'index (`DocEntree.cree`) mais n'est pas exposée par
   * `galerieEtat()` : je ne l'ajoute pas ici — élargir l'API de la galerie pour
   * une ligne d'affichage serait un second sujet dans ce diff. */
  document(): { nom: string; modifie: number } | null
}

let infos: InfosDoc | null = null

type PagePrefs = 'accueil' | 'apparence' | 'pression' | 'gestes' | 'accessibilite'
let pagePrefs: PagePrefs = 'accueil'

function afficherPagePrefs(page: PagePrefs, focaliser: boolean): void {
  const root = document.getElementById('hub-vue-prefs')
  if (root === null) return
  fermerBulles(root)
  for (const vue of root.querySelectorAll<HTMLElement>('[data-pref-page]')) {
    const cacher = vue.dataset.prefPage !== page
    if (vue.hidden !== cacher) vue.hidden = cacher
  }
  pagePrefs = page
  root.scrollTop = 0
  if (focaliser) document.getElementById(`pref-titre-${page}`)?.focus({ preventScroll: true })
}

/** Sortie de panneau/onglet : aucune bulle ni saisie ne survit cachée. */
export function reinitialiserNavigationPrefs(): void {
  const root = document.getElementById('hub-vue-prefs')
  if (root === null) return
  const hub = document.getElementById('actions')
  if (hub !== null) fermerBulles(hub)
  const actif = document.activeElement
  if (actif instanceof HTMLElement && root.contains(actif)) actif.blur()
  afficherPagePrefs('accueil', false)
}

/** Appelée après la priorité des saisies et des modes, jamais au pointeur. */
export function prefsEchap(): boolean {
  const root = document.getElementById('hub-vue-prefs')
  if (root === null || !root.classList.contains('actif') || !document.getElementById('actions')?.classList.contains('ouvert')) return false
  if (fermerBulles(root, true)) return true
  if (pagePrefs === 'accueil') return false
  const precedente = pagePrefs
  afficherPagePrefs('accueil', false)
  root.querySelector<HTMLElement>(`[data-pref-ouvrir="${precedente}"]`)?.focus({ preventScroll: true })
  return true
}

export function hubVue(vue: HubVue): void {
  const hub = document.getElementById('actions')
  if (hub !== null) fermerBulles(hub)
  if (vue !== 'prefs') reinitialiserNavigationPrefs()
  for (const v of VUES) {
    const onglet = document.getElementById(`hub-tab-${v}`)
    const panneau = document.getElementById(`hub-vue-${v}`)
    if (onglet === null || panneau === null) continue
    const actif = v === vue
    onglet.classList.toggle('actif', actif)
    onglet.setAttribute('aria-selected', actif ? 'true' : 'false')
    panneau.classList.toggle('actif', actif)
  }
  // Le SEUL déclencheur du calcul des chiffres : l'ouverture de l'onglet. Pas
  // l'ouverture du hub (qui se fait toujours sur Partager — garantie de la T1),
  // pas une frame, pas un intervalle. Fermer et rouvrir recalcule, ce qui est
  // exactement ce qu'on attend d'un panneau d'information.
  if (vue === 'info') majInfos()
}

/** Formate un nombre à la française — l'UI est en français, et un séparateur de
 * milliers change tout à la lecture de « 124000 ». */
function nb(n: number): string {
  return Math.round(n).toLocaleString('fr-FR')
}

/**
 * Remplit l'onglet Information. Le COÛT est mesuré et AFFICHÉ : l'étendue de
 * l'encre est le seul chiffre qui ne se lit pas d'un compteur, elle balaie les
 * bbox déjà en cache de chaque trait (`wx0…wy1`, tenues à la tessellation). Sur
 * un document de 100 000 traits c'est 100 000 tours de quatre comparaisons —
 * quelques millisecondes, payées UNE fois, à l'ouverture d'un onglet, jamais
 * pendant qu'on dessine. C'est le même calcul que celui du panneau Partager,
 * qui le paie déjà à chaque changement de cadre.
 */
function majInfos(): void {
  if (infos === null) return
  const t0 = performance.now()
  const tr = infos.traits()
  const ca = infos.calques()
  const et = infos.etendue()
  const doc = infos.document()
  const ms = performance.now() - t0

  const elDoc = document.getElementById('info-doc')
  if (elDoc !== null) elDoc.textContent = doc?.nom ?? 'Sans nom'
  const elStockage = document.getElementById('info-stockage')
  if (elStockage !== null) poserLectures(elStockage, doc === null
    ? ['⚠ Galerie indisponible dans ce navigateur']
    : [doc.modifie > 0 ? `Enregistré : ${new Date(doc.modifie).toLocaleDateString('fr-FR')} · ${new Date(doc.modifie).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Jamais enregistré depuis l’ouverture'])
  const elC = document.getElementById('info-contenu')
  if (elC !== null) poserLectures(elC, [`${nb(tr.vivants)} traits · ${nb(ca.calques)} calques`, `${nb(tr.effaces)} traits effacés, annulables`, `${nb(ca.groupes)} groupes`])
  const elE = document.getElementById('info-etendue')
  if (elE !== null) {
    if (et === null) poserLectures(elE, ['Aucune encre visible'])
    else {
      const w = et.x1 - et.x0
      const h = et.y1 - et.y0
      const a4 = (w * h) / (794 * 1123)
      poserLectures(elE, [`${nb(w)} × ${nb(h)} unités de dessin`, `≈ ${a4 < 0.1 ? a4.toFixed(2).replace('.', ',') : nb(a4)} pages A4 · 96 ppp`, `Calcul : ${ms.toFixed(1).replace('.', ',')} ms`])
    }
  }

  const elV = document.getElementById('info-version')
  if (elV !== null) elV.textContent = `Version ${VERSION_BUILD}`
}

/**
 * Délai réellement ressenti avant la première répétition, en secondes.
 * Le modèle et le curseur restent en ms ; le plancher est dérivé du moteur.
 */
function libelleRafale(): string {
  // Aucun paramètre, et c'est voulu : le libellé et le mécanisme lisent LE MÊME
  // modèle. Un `ms` passé en argument aurait pu, un jour, ne plus être celui que
  // `premiereRepetitionMs()` dérive — deux vérités pour un seul chiffre.
  return `${(premiereRepetitionMs() / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 3 })} s`
}

/**
 * Installe le hub et le panneau. Le balisage est écrit EN DUR dans
 * `index.html`, comme celui de l'aide : zéro construction, zéro allocation, et
 * rien à payer tant que le panneau est fermé.
 *
 * Aucune SORTIE n'est inventée ici : le popover `#actions` en a déjà trois, et
 * elles couvrent le panneau du seul fait qu'il vit dedans — second appui sur la
 * clé à molette, Échap (`togglePopover(null, false)`), et l'ouverture de
 * n'importe quel autre popover. Ajouter une quatrième sortie propre à ce
 * panneau ferait un second écrivain pour un invariant qui n'en a qu'un.
 */
export function installPrefs(infosDoc?: InfosDoc): void {
  assurerCharge()
  // Optionnel, et c'est délibéré : sans les crochets, l'onglet Information
  // reste vide plutôt que de mentir. C'est le cas du mode banc, où `main.ts`
  // peut installer le hub avant que le document existe.
  if (infosDoc !== undefined) infos = infosDoc

  const root = document.getElementById('hub-vue-prefs')
  // Une case conserve son Espace natif : nav.ts réserve sinon cette touche au
  // pan. Listener local, posé une fois ; aucun changement au clavier canvas.
  for (const s of root?.querySelectorAll<HTMLInputElement>('input.ui-interrupteur') ?? []) {
    s.addEventListener('keydown', (ev) => {
      if (ev.key === ' ') ev.stopPropagation()
    })
  }
  for (const b of root?.querySelectorAll<HTMLButtonElement>('[data-pref-ouvrir]') ?? []) {
    auBoutonUi(b, () => {
      afficherPagePrefs(b.dataset.prefOuvrir as PagePrefs, true)
    })
  }
  for (const b of root?.querySelectorAll<HTMLButtonElement>('[data-pref-retour]') ?? []) {
    auBoutonUi(b, () => {
      const precedente = pagePrefs
      afficherPagePrefs('accueil', false)
      root?.querySelector<HTMLElement>(`[data-pref-ouvrir="${precedente}"]`)?.focus({ preventScroll: true })
    })
  }

  for (const v of VUES) {
    const onglet = document.getElementById(`hub-tab-${v}`)
    if (onglet === null) {
      console.warn(`[encre] Hub Actions : onglet « ${v} » absent du DOM`)
      continue
    }
    /**
     * `pointerdown` avec `stopPropagation`, comme TOUS les boutons de l'app
     * (`press`, dans `tools.ts`) : un tap d'interface ne doit jamais atteindre
     * les filets `window.pointer*` de `main.ts` — leçon n°70, où un tap
     * tronquait le trait en cours.
     *
     * Le CLAVIER passe par un seul écouteur transverse (lot P0 d'interface,
     * main.ts, `boutonAuClavier`) : Entrée ou Espace sur un onglet focalisé par
     * Tab rejoue ce tap. Rien à câbler ici — c'était la condition pour ne pas
     * faire de ces onglets un widget navigable au milieu de vingt-six qui ne
     * l'étaient pas.
     */
    onglet.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      hubVue(v)
    })
  }

  /**
   * APPARENCE (T3). L'ordre compte : on applique le choix persisté AVANT de
   * câbler quoi que ce soit, pour que la résolution vraie corrige tout de suite
   * le cache anti-flash si l'environnement a changé entre deux sessions.
   */
  installApparence()
  const majApparence = (): void => {
    const resolue = setChoixApparence(valeurs.apparence)
    // Le résultat est REMIS au cache : c'est lui que le script de tête relira au
    // prochain chargement. Un cache qu'on ne rafraîchit pas est un cache qui
    // ment un peu plus à chaque session.
    reglerPref('apparenceResolue', resolue)
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-apparence-choix]')) {
      const actif = b.dataset.apparenceChoix === valeurs.apparence
      b.classList.toggle('actif', actif)
      b.setAttribute('aria-checked', actif ? 'true' : 'false')
    }
    const lect = document.getElementById('pref-apparence-lecture')
    if (lect !== null) {
      // La lecture montre le résultat ; la rangée d'accueil porte le choix.
      lect.textContent = `Apparence actuelle : ${resolue}`
    }
    const resume = document.getElementById('pref-apparence-resume')
    if (resume !== null) {
      const libelles: Record<ChoixApparence, string> = { auto: 'Système', sombre: 'Sombre', clair: 'Clair', canvas: 'Papier' }
      resume.textContent = valeurs.apparence === 'auto' || valeurs.apparence === 'canvas'
        ? `${libelles[valeurs.apparence]} · ${resolue}` : libelles[valeurs.apparence]
    }
  }
  majApparence()
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-apparence-choix]')) {
    b.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      reglerPref('apparence', b.dataset.apparenceChoix as ChoixApparence)
      majApparence()
      enregistrerPrefs()
    })
  }

  /**
   * MAIN (T4). Une écriture d'attribut, et rien d'autre : le miroir vit
   * entièrement dans la feuille de style (un seul bloc, cf. `index.html`). La
   * bascule est donc VIVANTE — pas de rechargement, pas de reconstruction de
   * DOM, et strictement rien par frame : ce code ne s'exécute qu'au tap.
   */
  const mainEl = document.getElementById('pref-main-gaucher') as HTMLInputElement | null
  const majMain = (): void => {
    document.documentElement.dataset.main = valeurs.main
    if (mainEl !== null) mainEl.checked = valeurs.main === 'gauche'
  }
  majMain()
  mainEl?.addEventListener('change', () => {
    reglerPref('main', mainEl.checked ? 'gauche' : 'droite')
    majMain()
    enregistrerPrefs()
  })

  /**
   * BARRE DE SÉLECTION (constat n°31). Un interrupteur, un reflet, une écriture ;
   * la CONSÉQUENCE ne vit pas ici. Le panneau ne sait pas
   * regrouper des boutons ; il prévient `main.ts`, qui possède
   * `syncSelectionBar` et en est le seul écrivain. Deux chemins d'application
   * auraient fini par diverger, et celui-là se voit à l'œil.
   */
  const barreEl = document.getElementById('pref-barre-classique') as HTMLInputElement | null
  const majBarre = (): void => {
    if (barreEl !== null) barreEl.checked = valeurs.barreSelection === 'classique'
    for (const f of abonnesBarre) f()
  }
  majBarre()
  barreEl?.addEventListener('change', () => {
    reglerPref('barreSelection', barreEl.checked ? 'classique' : 'deux')
    majBarre()
    enregistrerPrefs()
  })

  /**
   * GESTES (T5). Tout se passe DANS le panneau : le chemin chaud, lui, ne voit
   * jamais ce code — il lit la table que `reglerPref` a recompilée.
   */
  const scrubEl = document.getElementById('pref-scrub') as HTMLInputElement | null
  const seuilEl = document.getElementById('pref-tapseuil') as HTMLInputElement | null
  const seuilVal = document.getElementById('pref-tapseuil-val')
  const conflitEl = document.getElementById('pref-gestes-conflit')
  const selects = [...document.querySelectorAll<HTMLSelectElement>('select[data-geste]')]
  for (const s of selects) {
    for (let i = 0; i < ACTIONS.length; i++) {
      const o = document.createElement('option')
      o.value = ACTIONS[i]!
      o.textContent = ACTIONS_LIBELLE[i]!
      s.append(o)
    }
  }
  const majGestes = (): void => {
    for (const s of selects) {
      s.value = String(valeurs[s.dataset.geste as keyof Prefs])
      // Posée sans `change` (Réinitialiser les gestes) : la rangée relit.
      refleterMenu(s)
    }
    if (scrubEl !== null) scrubEl.checked = valeurs.gesteScrub === 'actif'
    if (seuilEl !== null) seuilEl.value = String(valeurs.gesteSeuilMs)
    if (seuilVal !== null) seuilVal.textContent = `${valeurs.gesteSeuilMs} ms`
    if (conflitEl === null) return
    /**
     * LE CONFLIT SE DIT, ET IL NOMME SES DEUX DÉCLENCHEURS. Un avertissement
     * qui dirait seulement « conflit » laisserait l'utilisateur chercher lequel
     * — et un geste qu'on croit cassé sans savoir pourquoi, c'est la leçon n°64.
     * On n'INTERDIT pas la saisie : on la laisse, on la nomme, et on dit ce
     * qu'elle coûte. Refuser en silence serait pire que prévenir.
     */
    const c = conflits({
      tap2: valeurs.gesteTap2,
      tap3: valeurs.gesteTap3,
      tap4: valeurs.gesteTap4,
      tap5: valeurs.gesteTap5,
      scrub: valeurs.gesteScrub === 'actif',
      seuilMs: valeurs.gesteSeuilMs,
    })
    conflitEl.classList.toggle('refus', c.length > 0)
    poserLectures(conflitEl,
      c.length === 0
        ? []
        : c
            .flatMap((x) => {
              const nom = ACTIONS_LIBELLE[ACTIONS.indexOf(x.action)] ?? x.action
              return [`⚠ ${x.action === 'vider' ? 'Vider' : nom} · ${x.doigts.join('+')} doigts`, 'Toucher + frotter']
            })
    )
  }
  majGestes()
  for (const s of selects) {
    s.addEventListener('change', () => {
      reglerPref(s.dataset.geste as 'gesteTap2', s.value as ActionGeste)
      majGestes()
      enregistrerPrefs()
    })
  }
  scrubEl?.addEventListener('change', () => {
    reglerPref('gesteScrub', scrubEl.checked ? 'actif' : 'inactif')
    majGestes()
    enregistrerPrefs()
  })
  seuilEl?.addEventListener('input', () => {
    reglerPref('gesteSeuilMs', Number(seuilEl.value))
    majGestes()
  })
  seuilEl?.addEventListener('change', enregistrerPrefs)
  document.getElementById('pref-gestes-usine')?.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    reglerPref('gesteTap2', GESTES_USINE.tap2)
    reglerPref('gesteTap3', GESTES_USINE.tap3)
    reglerPref('gesteTap4', GESTES_USINE.tap4)
    reglerPref('gesteTap5', GESTES_USINE.tap5)
    reglerPref('gesteScrub', GESTES_USINE.scrub ? 'actif' : 'inactif')
    reglerPref('gesteSeuilMs', GESTES_USINE.seuilMs)
    majGestes()
    enregistrerPrefs()
  })

  /**
   * ACCESSIBILITÉ (T6). L'échelle s'applique en écrivant UN jeton sur la racine
   * — les 113 tailles de la feuille sont en `rem`, elles suivent donc toutes
   * seules. Aucune n'est retouchée une par une, et c'est ce qui rend le réglage
   * complet par construction plutôt que par entretien.
   */
  const echelleEl = document.getElementById('pref-echelle') as HTMLInputElement | null
  const echelleVal = document.getElementById('pref-echelle-val')
  const annonceEl = document.getElementById('pref-annonce') as HTMLInputElement | null
  const experimentalEl = document.getElementById('pref-experimental') as HTMLInputElement | null
  const majAcces = (): void => {
    document.documentElement.style.setProperty('--echelle-texte', String(valeurs.echelleTexte))
    if (echelleEl !== null) echelleEl.value = String(valeurs.echelleTexte)
    if (echelleVal !== null) echelleVal.textContent = `${Math.round(valeurs.echelleTexte * 100)} %`
    if (annonceEl !== null) annonceEl.checked = valeurs.annonceCouleur === 'actif'
    // La case dit le RÉGLAGE ; `?labo=1` l'active en plus sans l'écrire.
    if (experimentalEl !== null) experimentalEl.checked = valeurs.experimental === 'actif'
  }
  majAcces()
  echelleEl?.addEventListener('input', () => {
    reglerPref('echelleTexte', Number(echelleEl.value))
    majAcces()
  })
  echelleEl?.addEventListener('change', enregistrerPrefs)
  annonceEl?.addEventListener('change', () => {
    reglerPref('annonceCouleur', annonceEl.checked ? 'actif' : 'inactif')
    majAcces()
    enregistrerPrefs()
  })
  experimentalEl?.addEventListener('change', () => {
    reglerPref('experimental', experimentalEl.checked ? 'actif' : 'inactif')
    majAcces()
    enregistrerPrefs()
  })

  document
    .getElementById('sortie-plein-ecran')
    ?.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
      setPleinEcran(false)
    })

  /**
   * QUICKSHAPE (A12). Deux curseurs et un interrupteur, sur le motif des
   * sections au-dessus — un reflet, deux événements (`input` applique, `change`
   * enregistre), zéro construction de DOM.
   *
   * ⚠️ `majQs()` est appelée par `refleter()` juste en dessous, et c'est la
   * partie qui compte : le bouton « Valeurs d'usine » écrit toutes les clefs
   * puis n'appelle QUE `refleter()`. Trois curseurs qui ne s'y raccrocheraient
   * pas resteraient figés sur l'ancienne valeur après un retour à l'usine —
   * un panneau qui ment sur son propre modèle.
   *
   * Les libellés portent leur UNITÉ (leçons n°50 et n°78) : des millisecondes
   * pour le maintien, des px ÉCRAN pour le tremblement — le référentiel dans
   * lequel le seuil est réellement comparé, et pas le px de dessin, qui vaudrait
   * autre chose à chaque zoom.
   */
  const qsMaintienEl = document.getElementById('pref-qs-maintien') as HTMLInputElement | null
  const qsMaintienVal = document.getElementById('pref-qs-maintien-val')
  const qsImmobileEl = document.getElementById('pref-qs-immobile') as HTMLInputElement | null
  const qsImmobileVal = document.getElementById('pref-qs-immobile-val')
  const qsEl = document.getElementById('pref-quickshape') as HTMLInputElement | null
  // PIPETTE AU MAINTIEN (T11d) : même motif, même reflet — `majQs` porte aussi
  // ces deux-là, pour que « Valeurs d'usine » ne laisse aucun contrôle menteur.
  const pmEl = document.getElementById('pref-pipette-maintien') as HTMLInputElement | null
  const pmDelaiEl = document.getElementById('pref-pipette-delai') as HTMLInputElement | null
  const pmDelaiVal = document.getElementById('pref-pipette-delai-val')
  const majQs = (): void => {
    if (pmEl !== null) pmEl.checked = valeurs.pipetteMaintien === 'actif'
    if (pmDelaiEl !== null) pmDelaiEl.value = String(valeurs.pipetteMaintienMs)
    // Le délai EFFECTIF est borné sous le maintien de QuickShape (main.ts, au
    // posé) : le libellé le dit plutôt que d'afficher une valeur non appliquée.
    const pmEffectif = valeurs.quickShape === 'actif' ? Math.min(valeurs.pipetteMaintienMs, valeurs.qsMaintienMs - 50) : valeurs.pipetteMaintienMs
    if (pmDelaiVal !== null) {
      pmDelaiVal.textContent = pmEffectif === valeurs.pipetteMaintienMs ? `${valeurs.pipetteMaintienMs} ms` : `${pmEffectif} ms (avant les formes)`
    }
    if (qsMaintienEl !== null) qsMaintienEl.value = String(valeurs.qsMaintienMs)
    if (qsMaintienVal !== null) qsMaintienVal.textContent = `${valeurs.qsMaintienMs} ms`
    if (qsImmobileEl !== null) qsImmobileEl.value = String(valeurs.qsImmobilePx)
    if (qsImmobileVal !== null) qsImmobileVal.textContent = `${valeurs.qsImmobilePx} px écran`
    if (qsEl !== null) qsEl.checked = valeurs.quickShape === 'actif'
  }
  majQs()
  qsMaintienEl?.addEventListener('input', () => {
    reglerPref('qsMaintienMs', Number(qsMaintienEl.value))
    majQs()
  })
  qsMaintienEl?.addEventListener('change', enregistrerPrefs)
  qsImmobileEl?.addEventListener('input', () => {
    reglerPref('qsImmobilePx', Number(qsImmobileEl.value))
    majQs()
  })
  qsImmobileEl?.addEventListener('change', enregistrerPrefs)
  qsEl?.addEventListener('change', () => {
    reglerPref('quickShape', qsEl.checked ? 'actif' : 'inactif')
    majQs()
    enregistrerPrefs()
  })
  pmEl?.addEventListener('change', () => {
    reglerPref('pipetteMaintien', pmEl.checked ? 'actif' : 'inactif')
    majQs()
    enregistrerPrefs()
  })
  pmDelaiEl?.addEventListener('input', () => {
    reglerPref('pipetteMaintienMs', Number(pmDelaiEl.value))
    majQs()
  })
  pmDelaiEl?.addEventListener('change', enregistrerPrefs)

  const rafale = document.getElementById('pref-rafale') as HTMLInputElement | null
  const rafaleVal = document.getElementById('pref-rafale-val') as HTMLElement | null
  const usine = document.getElementById('pref-usine') as HTMLButtonElement | null
  if (rafale === null || rafaleVal === null || usine === null) {
    console.warn('[encre] Préférences : contrôle absent du DOM')
    return
  }

  const refleter = (): void => {
    rafale.value = String(valeurs.rafaleDelaiMs)
    rafaleVal.textContent = libelleRafale()
    // Les trois de QuickShape avec (A12) : `refleter()` est ce que le bouton
    // « Valeurs d'usine » appelle, et un contrôle qu'il oublierait garderait à
    // l'écran une valeur que le modèle n'a plus.
    majQs()
    majApparence()
    majMain()
    majBarre()
    majAcces()
    majGestes()
    rafale.setAttribute('aria-valuetext', libelleRafale())
  }
  refleter()

  // Deux événements, deux rôles : `input` APPLIQUE (à chaque échantillon du
  // glissement, gratuit), `change` ENREGISTRE (au relâché, une écriture).
  rafale.addEventListener('input', () => {
    reglerPref('rafaleDelaiMs', Number(rafale.value))
    rafaleVal.textContent = libelleRafale()
    rafale.setAttribute('aria-valuetext', libelleRafale())
  })
  rafale.addEventListener('change', enregistrerPrefs)

  usine.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation()
    ev.preventDefault()
    for (const clef of Object.keys(USINE) as Array<keyof Prefs>) reglerPref(clef, USINE[clef])
    refleter()
    enregistrerPrefs()
  })

  /**
   * FILET D'ÉCRITURE. `change` couvre le relâché d'un curseur, mais pas l'onglet
   * qu'on ferme au milieu d'un glissement — et une préférence réglée puis perdue
   * est pire qu'une préférence jamais offerte. `pagehide` plutôt que
   * `beforeunload` : c'est celui que les navigateurs mobiles émettent
   * réellement.
   */
  window.addEventListener('pagehide', enregistrerPrefs)
}

// ————————————————————————————————————————————————— auto-test

/**
 * AUTO-TEST de la lecture défensive (`__encre.prefs()`), sur le patron des
 * auto-tests du projet (`colorDynSelfTest`, `themesSelfTest`, `polyRuleSelfTest`).
 *
 * Il ne vérifie pas des goûts : il vérifie les deux promesses du socle — un
 * enregistrement abîmé ne casse rien, et un champ manquant se NOMME.
 *
 * `saboter = 1` désarme le balayage. Les cas 4 à 7 DOIVENT alors échouer : c'est
 * cette ligne-là qui qualifie l'instrument (leçon n°75, temps 1). Un auto-test
 * qui ne passe jamais au rouge ne mesure rien.
 */
export function prefsSelfTest(saboter = 0): {
  saboter: number
  total: number
  echecs: number
  details: Array<{ cas: string; ok: boolean; obtenu: unknown; attendu: unknown }>
} {
  const details: Array<{ cas: string; ok: boolean; obtenu: unknown; attendu: unknown }> = []
  const verifier = (cas: string, obtenu: unknown, attendu: unknown): void => {
    details.push({ cas, ok: obtenu === attendu, obtenu, attendu })
  }
  const lu = (brut: string | null): Required<Prefs> => lirePrefs(brut, saboter).prefs
  const noms = (brut: string | null): string => lirePrefs(brut, saboter).manquants.join(',')
  const absents = (brut: string | null): string => lirePrefs(brut, saboter).absents.join(',')

  // 1-3 : les chemins qui n'exercent PAS le balayage — vrais des deux côtés du
  // saboteur, et c'est normal : ils gardent l'usine avant lui.
  verifier('rien en base → usine', lu(null).rafaleDelaiMs, 350)
  verifier('JSON illisible → usine', lu('{pas du json').rafaleDelaiMs, 350)
  verifier('valeur valide → relue', lu('{"v":1,"rafaleDelaiMs":800}').rafaleDelaiMs, 800)

  // 4-7 : les cas que le balayage traite. Le saboteur les fait tomber.
  verifier('champ ABSENT → usine', lu('{"v":1}').rafaleDelaiMs, 350)
  /**
   * L'attendu est DÉRIVÉ de la structure, jamais réénuméré : un enregistrement
   * vide doit compter TOUS les champs comme absents, quels qu'ils soient. La
   * version d'avant comparait à une liste écrite à la main (`'rafaleDelaiMs'`)
   * et elle a cassé au premier champ ajouté — l'auto-test attrapait la maladie
   * qu'il était censé dépister (leçon n°79, second étage : le gardien qui
   * réénumère partage l'angle mort de ce qu'il garde).
   *
   * ABSENT ≠ ILLISIBLE (garde ColorDrop T5) : l'absent est complété EN SILENCE
   * (un profil plus ancien que l'app), l'illisible reste NOMMÉ (n°80).
   */
  verifier('enregistrement VIDE → tous les champs absents', absents('{"v":1}'), Object.keys(USINE).join(','))
  verifier('enregistrement VIDE → aucun avertissement', noms('{"v":1}'), '')
  verifier('champ présent mais illisible → NOMMÉ', noms('{"v":1,"colorDropSeuil":"x"}'), 'colorDropSeuil')
  verifier('non numérique → usine', lu('{"v":1,"rafaleDelaiMs":"vite"}').rafaleDelaiMs, 350)
  verifier('sous la borne → borné', lu('{"v":1,"rafaleDelaiMs":-400}').rafaleDelaiMs, 0)
  verifier('au-dessus → borné', lu('{"v":1,"rafaleDelaiMs":9999}').rafaleDelaiMs, 1500)
  verifier('hors grille → sur grille', lu('{"v":1,"rafaleDelaiMs":377}').rafaleDelaiMs, 400)

  // 8 : un `v` inconnu ne fait pas jeter l'enregistrement — la migration
  // ascendante du document (`persist.ts`) suit la même règle.
  verifier('version inconnue → champs relus', lu('{"v":99,"rafaleDelaiMs":600}').rafaleDelaiMs, 600)

  /**
   * 9-13 : L'INVARIANT DU TAP — « un appui BREF vaut UN pas, toujours ».
   *
   * Un tap humain dure ~100 ms. La première répétition doit donc tomber APRÈS,
   * quel que soit le réglage. Le défaut par 350 ms est vérifié inchangé : c'est
   * lui qui rend la tranche neutre pour qui n'ouvre jamais le panneau.
   *
   * Le saboteur retire le plancher, et les trois réglages bas passent au rouge —
   * à 0 la première répétition retombe à 75 ms, DANS la durée d'un tap. C'est
   * exactement le double comptage qu'on répare, vu par la sonde avant d'être
   * corrigé (leçon n°75, temps 1).
   */
  verifier('rafale à 0 → 1re répétition hors du tap', premiereRepetitionPour(0, saboter), 200)
  verifier('rafale à 100 → hors du tap', premiereRepetitionPour(100, saboter), 200)
  verifier('rafale à 125 → hors du tap', premiereRepetitionPour(125, saboter), 200)
  verifier('rafale à 150 → le réglage reprend la main', premiereRepetitionPour(150, saboter), 225)
  verifier('DÉFAUT 350 → inchangé par le plancher', premiereRepetitionPour(350, saboter), 425)

  /**
   * 14-16 : L'APPARENCE (T3) — la lecture défensive d'un CHOIX, qui n'est pas un
   * nombre. Un choix hors liste ne se rapproche pas : il retombe sur l'usine.
   */
  verifier('apparence valide → relue', String(lu('{"v":1,"apparence":"clair"}').apparence), 'clair')
  verifier('apparence inconnue → usine', String(lu('{"v":1,"apparence":"sombree"}').apparence), 'sombre')
  verifier('apparence numérique → usine', String(lu('{"v":1,"apparence":3}').apparence), 'sombre')

  /**
   * 17-20 : QUICKSHAPE (A12) — un nombre borné, un nombre sur grille, un choix.
   * Les trois seuls réglages de ce module qui arbitrent un geste DESTRUCTIF :
   * une base abîmée y coûterait un tracé, pas un détail d'interface.
   */
  verifier('qsMaintien absent → usine', lu('{"v":1}').qsMaintienMs, 1000)
  verifier('qsMaintien sous la borne → borné', lu('{"v":1,"qsMaintienMs":10}').qsMaintienMs, 300)
  verifier('qsImmobile hors grille → sur grille', lu('{"v":1,"qsImmobilePx":4.6}').qsImmobilePx, 5)
  verifier('quickShape inconnu → usine', String(lu('{"v":1,"quickShape":"peut-être"}').quickShape), 'actif')
  verifier('pipetteMaintien absent → éteinte', String(lu('{"v":1}').pipetteMaintien), 'inactif')
  verifier('pipetteMaintienMs au-delà de la borne → borné', lu('{"v":1,"pipetteMaintienMs":9000}').pipetteMaintienMs, 1500)

  return { saboter, total: details.length, echecs: details.filter((d) => !d.ok).length, details }
}

/**
 * L'annonce du nom de couleur est-elle demandée (T6) ? Lue par `palette.ts` à
 * chaque changement de couleur active — un geste d'interface, jamais une frame.
 */
export function annonceCouleurActive(): boolean {
  assurerCharge()
  return valeurs.annonceCouleur === 'actif'
}

/**
 * PLEIN ÉCRAN (T7) — « rien que l'œuvre et la main ».
 *
 * Un attribut, et rien d'autre : le masquage vit entièrement dans la feuille,
 * en une règle STRUCTURELLE qui atteint tout enfant direct de `body` sauf la
 * toile et l'indicateur de sortie. Le moteur ne sait même pas que ce mode
 * existe — le canvas continue de dessiner, ce qui EST la fonctionnalité.
 *
 * L'état a son indicateur (le bandeau de coin, qui n'apparaît que là) et TROIS
 * sorties : sa propre pression, `Échap`, et le raccourci qui l'a ouvert. Un
 * mode qui masque toute l'interface sans dire comment en sortir serait
 * indistinguable d'une application cassée.
 */
/**
 * ⚠️ CE MODE NE SE PERSISTE PAS, ET C'EST VOULU.
 *
 * Il vit dans un attribut du document, jamais dans les préférences : un mode de
 * VUE transitoire ne se garde pas d'une session à l'autre. Rouvrir l'application
 * sur une interface entièrement masquée, sans se souvenir de l'avoir demandée,
 * ressemble à une application cassée — et le seul indice serait un petit bandeau
 * de coin qu'on n'a aucune raison de chercher. C'est la différence avec
 * l'apparence et la main, qui sont des PRÉFÉRENCES et se persistent, elles.
 */
export function pleinEcranActif(): boolean {
  return document.documentElement.dataset.pleinEcran === '1'
}

export function setPleinEcran(on: boolean): void {
  if (on) document.documentElement.dataset.pleinEcran = '1'
  else delete document.documentElement.dataset.pleinEcran
  /**
   * L'INDICATEUR DU « ••• » SUIT L'ÉTAT, et il le suit ICI (T9, déplacement C).
   * Le mode a QUATRE entrées — le bouton, le tap à quatre doigts, la touche
   * assignée, Échap pour sortir — et une seule écrit l'état : cette fonction.
   * Poser `aria-pressed` dans le gestionnaire du bouton l'aurait laissé mentir
   * dès qu'on serait sorti autrement, ce qui est le trou classique du miroir à
   * deux écrivains. Dérivé de l'écrivain unique, il ne peut pas diverger.
   */
  document.getElementById('btn-masquer')?.setAttribute('aria-pressed', on ? 'true' : 'false')
}

/** Rend VRAI si le mode était actif — l'appelant sait alors que sa touche a été
 * consommée et qu'Échap ne doit pas, en plus, désélectionner. Même contrat que
 * `closeAide`. */
export function sortirPleinEcran(): boolean {
  if (!pleinEcranActif()) return false
  setPleinEcran(false)
  return true
}
