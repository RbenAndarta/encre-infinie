/**
 * GESTES CONFIGURABLES (vague 10, T5) — la seule tranche de la vague qui entre
 * dans le chemin pointeur→pixel.
 *
 * ————— LA RÈGLE D'OR, écrite avant le code —————
 *
 * Rendre configurable ce qui était en dur, c'est littéralement « ajouter une
 * indirection dans la boucle » — l'anti-pattern n°1 du `CLAUDE.md`. La parade
 * est structurelle, pas une intention :
 *
 *  - la configuration se **COMPILE** en structures PLATES à l'écriture des
 *    préférences et au chargement, jamais pendant un geste ;
 *  - au moment du pointeur, on lit **UN INDEX DE TABLEAU TYPÉ** et **UNE
 *    VARIABLE DE MODULE**. Pas de `Map`, pas d'objet de config, pas d'appel de
 *    fonction, pas de lecture de `localStorage`, zéro allocation ;
 *  - les valeurs traversent les modules par **liaison vive ESM** : `nav.ts`
 *    écrit `tapVers[n]` et `seuilTapMs` comme il écrivait `350` — même forme,
 *    même coût. Recompiler met à jour le tampon EN PLACE ; l'importateur n'a
 *    rien à ré-obtenir.
 *
 * C'est la doctrine d'`order.ts` : contrat de point fixe, résolution hors chemin
 * chaud.
 *
 * ————— CE QUE LA TRANCHE NE FAIT PAS —————
 *
 * Elle rend configurables les gestes qui EXISTENT. Elle n'en invente aucun : un
 * déclencheur du handbook sans équivalent web (double-tap du Pencil, squeeze,
 * hover) se LISTE comme non applicable plutôt que d'être simulé. Un panneau qui
 * promet un geste inexistant, c'est la leçon n°64 : l'utilisateur essaie, rien
 * ne se passe, et il ne peut pas savoir si c'est cassé ou absent.
 */

/**
 * Les actions assignables, en entiers. Des entiers et pas des chaînes parce que
 * la comparaison se fait DANS le gestionnaire de relâché : `a === G_ANNULER`
 * est une comparaison de mots machine, `a === 'annuler'` une comparaison de
 * chaînes. L'écart est négligeable à l'échelle d'un tap ; le principe ne l'est
 * pas, et c'est lui que la garde doit pouvoir vérifier d'un coup d'œil.
 */
export const G_AUCUNE = 0
export const G_ANNULER = 1
export const G_RETABLIR = 2
export const G_VIDER = 3
export const G_PLEIN_ECRAN = 4

/** Identifiants persistés des actions. L'ordre de ce tableau EST l'encodage :
 * l'indice est le code entier ci-dessus. Une seule table, donc pas de second
 * dictionnaire à tenir d'accord (leçon n°79). */
export const ACTIONS = ['aucune', 'annuler', 'retablir', 'vider', 'plein-ecran'] as const
export type ActionGeste = (typeof ACTIONS)[number]

/** Libellés d'interface, dans le même ordre — même raison. */
export const ACTIONS_LIBELLE = ['Aucune', 'Annuler', 'Rétablir', 'Vider le calque', 'Plein écran'] as const

/**
 * LA TABLE CHAUDE : nombre de doigts → code d'action.
 *
 * `Int8Array` et non un tableau ordinaire : sa taille est fixe, ses cases sont
 * des entiers, et **le tampon ne change jamais d'identité** — recompiler écrit
 * dedans. `nav.ts` peut donc l'importer une fois et l'indexer, sans jamais
 * re-lire quoi que ce soit.
 *
 * Onze cases pour dix doigts. Les cases 6 à 10 existent parce que le code
 * d'avant la tranche traitait TOUT tap de trois doigts ou plus par un `else` :
 * pour rester identique au bit, la queue de la table suit le dernier échelon
 * configurable (voir `compiler`). Sans ces cases, un tap à six doigts — que le
 * trackpad d'un Mac sait produire — perdrait son effet en silence.
 */
export const tapVers = new Int8Array(11)

/**
 * Seuil du tap bref, en millisecondes. `let` exporté : la liaison ESM est VIVE,
 * donc `nav.ts` lit l'identifiant et voit la valeur courante sans appel de
 * fonction. C'est la seule façon d'exposer un réglage à un chemin chaud sans
 * lui faire payer une indirection.
 */
export let seuilTapMs = 0

/** Le frottement à trois doigts vide-t-il le calque ? Même forme, même raison. */
export let scrubActif = false

/**
 * ⚠️ LES VALEURS DE NAISSANCE CI-DESSUS SONT INERTES, ET C'EST DÉLIBÉRÉ.
 *
 * `seuilTapMs = 0` rend `dt < seuilTapMs` toujours faux : avant compilation,
 * aucun tap ne déclenche rien. On aurait pu naître à 350 et à `true` — les
 * valeurs d'usine — et c'est ce que faisait la première version. Le saboteur
 * l'a démasquée : avec les valeurs d'usine en naissance, un état « JAMAIS
 * COMPILÉ » est indistinguable d'un état « compilé aux défauts », donc
 * l'auto-test restait vert sur un moteur mort. C'est la leçon n°85 mot pour
 * mot — une valeur par défaut qui coïncide avec une valeur légitime du domaine
 * ne sépare plus les deux cas.
 *
 * Le risque que ce choix introduit est BORNÉ et déjà fermé : la compilation est
 * appelée sur les DEUX chemins de chargement des préférences, y compris celui
 * où `localStorage` refuse de répondre. Et s'il venait à s'ouvrir un jour, la
 * panne serait bruyante (plus aucun tap) au lieu d'être silencieuse — ce qui
 * est exactement le sens de la leçon n°64.
 */

/**
 * La configuration, sous la forme où elle est persistée : une action par
 * échelon de doigts, plus le scrub. Cinq champs de CHOIX ordinaires — ils
 * passent donc par la même lecture défensive et la même garde à deux étages que
 * tous les autres réglages, sans qu'un format de sérialisation soit inventé
 * pour eux.
 */
export interface ConfigGestes {
  tap2: ActionGeste
  tap3: ActionGeste
  tap4: ActionGeste
  tap5: ActionGeste
  scrub: boolean
  seuilMs: number
}

/**
 * LES DÉFAUTS SONT LE COMPORTEMENT D'AVANT LA TRANCHE, À LA LETTRE.
 *
 * `nav.ts` lisait `if (tapMax === 2) undo() else redo()` : deux doigts annulent,
 * **trois, quatre et cinq rétablissent** — y compris quatre, qui ne fait donc
 * pas encore le plein écran du handbook (il arrive en T7 avec la fonction qu'il
 * déclenchera ; l'assigner ici serait promettre un geste sans effet).
 */
export const GESTES_USINE: ConfigGestes = {
  tap2: 'annuler',
  tap3: 'retablir',
  tap4: 'retablir',
  tap5: 'retablir',
  scrub: true,
  seuilMs: 350,
}

/** Code entier d'un identifiant d'action, ou `G_AUCUNE` si inconnu. */
export function codeAction(a: ActionGeste): number {
  const i = ACTIONS.indexOf(a)
  return i < 0 ? G_AUCUNE : i
}

/**
 * COMPILE la configuration dans les structures chaudes. Appelée au chargement
 * et à chaque écriture de préférence — **jamais pendant un geste**, et c'est
 * l'invariant que la garde doit vérifier : aucun appelant ne doit être un
 * `pointer*`.
 *
 * Écrit dans le tampon EXISTANT (`tapVers.fill`, puis affectations) plutôt que
 * d'en fabriquer un neuf : un tampon remplacé casserait la liaison de
 * `nav.ts`, qui garde la référence importée.
 */
export function compiler(cfg: ConfigGestes): void {
  tapVers.fill(G_AUCUNE)
  tapVers[2] = codeAction(cfg.tap2)
  tapVers[3] = codeAction(cfg.tap3)
  tapVers[4] = codeAction(cfg.tap4)
  tapVers[5] = codeAction(cfg.tap5)
  // La QUEUE (6 doigts et plus) suit le dernier échelon réglable : c'est ce qui
  // reproduit exactement le `else` d'avant la tranche, où tout tap de trois
  // doigts ou plus rétablissait. Le panneau n'expose pas ces échelons — personne
  // ne règle un tap à sept doigts — mais les laisser à « aucune » aurait été
  // une régression silencieuse sur un geste que le matériel sait produire.
  const queue = codeAction(cfg.tap5)
  for (let n = 6; n < tapVers.length; n++) tapVers[n] = queue
  scrubActif = cfg.scrub
  seuilTapMs = cfg.seuilMs
}

/**
 * DÉTECTION DE CONFLITS — le « icônes d'avertissement jaunes » du handbook §2,
 * transposé à ce que notre modèle peut RÉELLEMENT produire.
 *
 * ————— Ce qui n'est PAS un conflit, et pourquoi la première version se trompait
 *
 * J'ai d'abord écrit « une même action sur deux déclencheurs = conflit ». Les
 * défauts d'usine l'ont réfuté à la première exécution de l'auto-test :
 * « Rétablir » est sur trois, quatre ET cinq doigts depuis toujours, parce que
 * le code d'avant traitait tout tap de trois doigts ou plus par un seul `else`.
 * Le détecteur criait donc au conflit sur le comportement de référence.
 *
 * Et il avait tort sur le fond, pas seulement sur les défauts : le handbook
 * autorise explicitement « assigner PLUSIEURS raccourcis à une fonction ». Ce
 * qu'il interdit, c'est de dupliquer une assignation ENTRE fonctions — deux
 * actions sur un même déclencheur — et **notre modèle le rend impossible par
 * construction**, puisque la table est indexée par le nombre de doigts.
 *
 * ————— Le conflit qui existe vraiment chez nous
 *
 * Il ne vit pas dans la table, il vit ENTRE DEUX GESTES QUI PARTAGENT UN NOMBRE
 * DE DOIGTS : le tap à trois doigts et le FROTTEMENT à trois doigts. Les deux
 * coexistent parce que l'un ne bouge pas et l'autre oui — mais si le tap à trois
 * doigts se voit assigner « Vider le calque », alors les mêmes trois doigts
 * font la MÊME chose destructrice qu'ils bougent ou non, et le seuil de
 * mouvement devient la seule chose qui sépare deux gestes identiques à la main.
 * C'est le seul cas où notre configuration peut fabriquer une ambiguïté, et
 * c'est celui-là qu'on nomme.
 *
 * On AVERTIT sans interdire : refuser la saisie priverait d'un réglage
 * légitime, se taire reproduirait la leçon n°64 (un geste qu'on croit cassé
 * sans savoir pourquoi). Le message nomme les deux gestes en cause.
 */
export function conflits(cfg: ConfigGestes): Array<{ action: ActionGeste; doigts: number[] }> {
  const out: Array<{ action: ActionGeste; doigts: number[] }> = []
  if (cfg.scrub && cfg.tap3 === 'vider') out.push({ action: 'vider', doigts: [3] })
  return out
}

/**
 * Auto-test (`__encre.gestes()`), sur le patron du projet. Il vérifie les deux
 * promesses de la tranche : **les défauts reproduisent l'ancien code au geste
 * près**, et le détecteur de conflits voit ce qu'il doit voir.
 *
 * `saboter = 1` laisse la queue de la table à « aucune » — l'erreur naturelle,
 * celle qui perdrait en silence les taps de six doigts et plus. Les deux cas de
 * queue DOIVENT alors passer au rouge.
 */
export function gestesSelfTest(saboter = 0): {
  saboter: number
  total: number
  echecs: number
  details: Array<{ cas: string; ok: boolean; obtenu: unknown; attendu: unknown }>
} {
  const details: Array<{ cas: string; ok: boolean; obtenu: unknown; attendu: unknown }> = []
  const v = (cas: string, obtenu: unknown, attendu: unknown): void => {
    details.push({ cas, ok: obtenu === attendu, obtenu, attendu })
  }
  // On compile dans une COPIE de la table pour ne pas piétiner l'état vivant :
  // une sonde qui mute ce qu'elle mesure n'est pas une sonde (leçon n°86).
  const avant = Int8Array.from(tapVers)
  const avantSeuil = seuilTapMs
  const avantScrub = scrubActif

  /**
   * DEUX SABOTEURS, et ils ne qualifient pas la même surface (observation de la
   * garde en T5) :
   *
   *  · `1` ne vide que la QUEUE — il qualifie les deux cas de tap à six doigts
   *    et plus, et laisse les onze autres verts. C'est le témoin FIN, celui qui
   *    prouve que ces deux cas-là regardent bien quelque chose.
   *  · `2` saute la compilation ENTIÈRE — la table reste à zéro, le seuil et le
   *    scrub à leurs valeurs de naissance. Les TREIZE doivent tomber. C'est le
   *    témoin LARGE, celui qui prouve que l'auto-test ne mesure pas du silence
   *    sur les onze cas que le témoin fin laissait passer.
   *
   * Un instrument dont on n'a vu qu'une partie sonner est un instrument dont on
   * ignore la surface aveugle (leçon n°75, prise par l'autre bout).
   */
  if (saboter !== 2) compiler(GESTES_USINE)
  if (saboter === 1) for (let n = 6; n < tapVers.length; n++) tapVers[n] = G_AUCUNE

  // 1-6 : l'ancien code, à la lettre — `tapMax === 2 ? undo : redo`.
  v('2 doigts → Annuler', tapVers[2], G_ANNULER)
  v('3 doigts → Rétablir', tapVers[3], G_RETABLIR)
  v('4 doigts → Rétablir (pas encore le plein écran)', tapVers[4], G_RETABLIR)
  v('5 doigts → Rétablir', tapVers[5], G_RETABLIR)
  v('6 doigts → Rétablir (la queue du `else` d’avant)', tapVers[6], G_RETABLIR)
  v('10 doigts → Rétablir', tapVers[10], G_RETABLIR)
  // 7-9 : ce qu'un tap ne peut pas déclencher, et les deux autres réglages.
  v('1 doigt → aucune action de tap', tapVers[1], G_AUCUNE)
  v('seuil du tap = 350 ms', seuilTapMs, 350)
  v('scrub actif par défaut', scrubActif, true)

  // 10-13 : les conflits. Le premier cas est celui qui a réfuté ma première
  // définition — l'usine met « Rétablir » sur 3, 4 et 5 doigts, et ce n'est PAS
  // un conflit : le handbook autorise plusieurs déclencheurs par fonction.
  v('usine → aucun conflit', conflits(GESTES_USINE).length, 0)
  const repete = { ...GESTES_USINE, tap2: 'retablir' as ActionGeste }
  v('même action sur 2 déclencheurs → toléré', conflits(repete).length, 0)
  // Le seul conflit RÉEL : le tap et le frottement à trois doigts feraient la
  // même chose destructrice, séparés par le seul seuil de mouvement.
  const ambigu = { ...GESTES_USINE, tap3: 'vider' as ActionGeste }
  v('Vider sur le tap 3 doigts + scrub actif → conflit', conflits(ambigu).length, 1)
  v('le même, scrub ÉTEINT → plus de conflit', conflits({ ...ambigu, scrub: false }).length, 0)

  tapVers.set(avant)
  seuilTapMs = avantSeuil
  scrubActif = avantScrub
  return { saboter, total: details.length, echecs: details.filter((d) => !d.ok).length, details }
}
