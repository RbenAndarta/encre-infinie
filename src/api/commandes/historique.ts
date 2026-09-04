import { SCHEMAS, erreur, type Commande } from '../schema'
import type { ApiHote } from '../hote'

/** Le brouillon ouvert : son calque, sa cible, et le nom de son lot. */
export interface Brouillon {
  calqueId: number
  cible: number
  nom: string
}

/**
 * LE BROUILLON RÉELLEMENT OUVERT, ou `null` — et il se corrige en passant.
 *
 * ⚠️ EXPORTÉE, ET C'EST LE POINT. `courant` est un pense-bête, pas une vérité :
 * sa validité se DÉDUIT du document (le lot est-il encore ouvert, le calque
 * existe-t-il encore ?). Tant que la déduction vivait à l'intérieur de ce
 * fichier, le bouton « Couper » de `index.ts` lisait le drapeau NU — le seul
 * endroit du sous-projet qui croyait encore le pense-bête, donc le seul qui
 * pouvait annoncer « brouillon rejeté » pour un brouillon détruit par un ⌘Z au
 * clavier. Une règle, un écrivain.
 */
export function brouillonOuvert(
  hote: Pick<ApiHote, 'history' | 'calqueExiste'>,
  etat: { courant: Brouillon | null },
): Brouillon | null {
  const b = etat.courant
  if (b === null) return null
  if (hote.history.lotOuvert() === null || !hote.calqueExiste(b.calqueId)) {
    etat.courant = null
    return null
  }
  return b
}

/** Le nom par défaut du calque de brouillon — et il dit ce qu'il est, en
 * français, dans la langue du panneau. Jamais « Endless Paper », jamais un
 * anglicisme : l'utilisateur voit ce calque apparaître dans sa pile. */
const NOM_BROUILLON = 'Brouillon IA'

/**
 * ANNULER, RÉTABLIR, ET LE BROUILLON.
 *
 * ⚠️ LE LOT NE VIT PAS ICI. Il est dans `History` (`src/history.ts`), et c'est
 * la décision structurante de cette tranche : une session de dessin pousse des
 * ops depuis des endroits de `main.ts` qui ne connaissent pas la façade (la
 * fusion d'un calque, un bloc de texte). Un lot tenu par la façade les
 * manquerait, et « ⌘Z retire toute la maison d'un coup » deviendrait « ⌘Z
 * retire la maison SAUF la fusion ». Ici, on ne fait que l'ouvrir et le fermer.
 *
 * ⚠️ ET LE BROUILLON NE SE MÉMORISE PAS SEUL. `courant` est un pense-bête, pas
 * une vérité : sa validité se DÉDUIT du document (le lot est-il encore ouvert,
 * le calque existe-t-il encore ?) par `ouvert()` ci-dessous. C'est ce qui le
 * rend incapable de survivre à ce qui le détruit — un ⌘Z au clavier, une
 * bascule de document, la suppression du calque à la main. Un drapeau qu'il
 * aurait fallu penser à baisser à chacun de ces endroits aurait fini par rester
 * levé sur l'un d'eux (leçon n°49).
 */
export function commandesHistorique(
  hote: ApiHote,
  etatBrouillon: { courant: Brouillon | null },
): Commande<never, unknown>[] {
  /**
   * OUVRE UN LOT, OU REFUSE EN LE NOMMANT — écrit UNE fois pour les deux
   * commandes qui ouvrent (`historique.lot.ouvrir` et `brouillon.ouvrir`).
   *
   * ⚠️ AUCUNE REFERMETURE IMPLICITE. Elle paraissait pratique et poussait un
   * `batch` en silence : `historique.lot.ouvrir` est déclarée NON mutante, et
   * elle changeait pourtant la pile d'annulation. Un modèle qui oublie de
   * fermer reçoit maintenant un refus qui NOMME le lot ouvert et le geste qui
   * le referme, plutôt qu'un pas d'annulation qu'il n'a pas demandé.
   */
  const ouvrirLot = (nom: string): number => {
    const dejaLa = hote.history.lotOuvert()
    if (dejaLa !== null) {
      throw erreur('verrou',
        `un lot « ${dejaLa} » est déjà ouvert — ferme-le par historique.lot.fermer avant d’en ouvrir un autre, ils ne s’imbriquent pas`)
    }
    const opId = hote.history.ouvrirLot(nom)
    // `null` ne peut pas arriver : la garde ci-dessus vient de lire l'état, et
    // rien ne s'exécute entre les deux (un seul fil). On le dit quand même,
    // parce qu'un `!` aurait fait passer un jour un `null` pour un identifiant.
    if (opId === null) throw erreur('interne', 'un lot s’est ouvert entre la garde et l’ouverture')
    return opId
  }

  const ouvert = (): Brouillon | null => brouillonOuvert(hote, etatBrouillon)

  return [
    {
      nom: 'historique.annuler', mutante: true,
      entree: SCHEMAS['historique.annuler']!.entree,
      description: SCHEMAS['historique.annuler']!.description,
      executer: () => {
        /**
         * ON FERME LE LOT ICI, EXPLICITEMENT, avant de regarder s'il y a
         * quelque chose à annuler. `History.undo` le ferait de toute façon,
         * mais l'ordre importe pour le REFUS : un lot ouvert et vide sur une
         * pile vide aurait fait répondre « annulé » à une commande qui n'a rien
         * défait — un succès indiscernable d'un échec (leçon n°64).
         */
        const lot = hote.history.fermerLot()
        if (!hote.history.canUndo()) {
          throw erreur('inconnu',
            lot === null
              ? 'rien à annuler'
              : `le lot « ${lot.nom} » était vide, et il n’y a rien d’autre à annuler`)
        }
        hote.history.undo()
        hote.repeindre()
        return { canUndo: hote.history.canUndo(), canRedo: hote.history.canRedo() }
      },
    },
    {
      nom: 'historique.retablir', mutante: true,
      entree: SCHEMAS['historique.retablir']!.entree,
      description: SCHEMAS['historique.retablir']!.description,
      executer: () => {
        if (!hote.history.canRedo()) throw erreur('inconnu', 'rien à rétablir')
        hote.history.redo()
        hote.repeindre()
        return { canUndo: hote.history.canUndo(), canRedo: hote.history.canRedo() }
      },
    },
    {
      nom: 'historique.lot.ouvrir', mutante: false,
      entree: SCHEMAS['historique.lot.ouvrir']!.entree,
      description: SCHEMAS['historique.lot.ouvrir']!.description,
      /**
       * NON MUTANTE, et ce n'est pas une subtilité : ouvrir un lot ne change
       * pas une ligne du document. C'est `mutante` que le sous-projet 2 lira
       * pour décider s'il faut une confirmation ; en demander une pour ouvrir
       * un lot serait demander à confirmer une intention.
       */
      executer: (e: { nom: string }) => {
        // L'ORDRE EST ÉCRIT, PAS DEVINÉ : lire `lotOuvert` dans le littéral de
        // retour l'aurait évalué AVANT l'ouverture (les propriétés s'évaluent
        // de haut en bas) et la commande aurait annoncé le lot PRÉCÉDENT sous
        // le nom de celui qu'elle vient d'ouvrir.
        const opId = ouvrirLot(e.nom)
        return { lotOuvert: hote.history.lotOuvert(), opId }
      },
    },
    {
      nom: 'historique.lot.fermer', mutante: true,
      entree: SCHEMAS['historique.lot.fermer']!.entree,
      description: SCHEMAS['historique.lot.fermer']!.description,
      executer: () => {
        /**
         * UN BROUILLON OUVERT A SES DEUX SORTIES, ET CE N'EST PAS CELLE-CI.
         * Fermer son lot par ici laisserait un calque « Brouillon IA » que plus
         * rien ne valide ni ne rejette — l'état sans sortie que la règle UX
         * interdit. Le refus NOMME les deux commandes qui, elles, referment.
         */
        const b = ouvert()
        if (b !== null) {
          throw erreur('verrou',
            `un brouillon est ouvert (calque ${b.calqueId}) — ferme-le par brouillon.valider ou brouillon.rejeter, qui referment aussi son lot`)
        }
        const r = hote.history.fermerLot()
        if (r === null) throw erreur('inconnu', 'aucun lot ouvert')
        return { nom: r.nom, operations: r.n, opId: r.opId }
      },
    },
    {
      nom: 'brouillon.ouvrir', mutante: true,
      entree: SCHEMAS['brouillon.ouvrir']!.entree,
      description: SCHEMAS['brouillon.ouvrir']!.description,
      executer: (e: { calqueCible?: number; nom?: string }) => {
        const dejaLa = ouvert()
        if (dejaLa !== null) {
          throw erreur('verrou',
            `un brouillon est déjà ouvert (calque ${dejaLa.calqueId}, « ${dejaLa.nom} ») — valide-le ou rejette-le d’abord`)
        }
        const cible = e.calqueCible ?? hote.calqueCourant()
        // LA CIBLE EST GARDÉE AVANT QUOI QUE CE SOIT : c'est dans elle que la
        // fusion versera, donc un calque verrouillé ou masqué doit refuser ici,
        // et non au moment de valider — quand le dessin serait déjà fait.
        const refus = hote.refusDeCalque(cible)
        if (refus !== null) throw erreur('verrou', refus)
        const nom = e.nom ?? NOM_BROUILLON
        /**
         * LE LOT S'OUVRE AVANT LA CRÉATION DU CALQUE. Sans cela, le `layer-add`
         * du brouillon resterait HORS du lot et un seul ⌘Z laisserait le calque
         * vide derrière lui — le banc 6 le mesure exactement là.
         */
        const opId = ouvrirLot(nom)
        const c = hote.creerCalque(nom, cible)
        if (c === null) {
          // ON REND L'ÉTAT COMME ON L'A TROUVÉ. Le lot vient d'être ouvert et
          // n'a rien avalé : le refermer ne pousse rien (`fermerLot` sur zéro
          // op), et l'appelant ne repart pas avec un lot fantôme qu'il n'a pas
          // demandé.
          hote.history.fermerLot()
          throw erreur('budget',
            'plafond de 64 calques atteint — supprime un calque avant d’ouvrir un brouillon')
        }
        etatBrouillon.courant = { calqueId: c.id, cible, nom }
        return { calqueId: c.id, nom: c.nom, cible, lotOuvert: hote.history.lotOuvert(), opId }
      },
    },
    {
      nom: 'brouillon.valider', mutante: true,
      entree: SCHEMAS['brouillon.valider']!.entree,
      description: SCHEMAS['brouillon.valider']!.description,
      executer: () => {
        const b = ouvert()
        if (b === null) throw erreur('inconnu', 'aucun brouillon ouvert')
        /**
         * LA FUSION PASSE PAR LE MÊME CHEMIN QUE LE BOUTON DU PANNEAU
         * (`layerOps.onMergeDown`) : ses trois refus (écrêtage, flou, masque)
         * sont ceux que l'utilisateur connaît, et son op `layer-merge` tombe
         * dans le lot puisque le lot vit dans `History`.
         *
         * ⚠️ ET CE CHEMIN REFUSE EN SILENCE — il toaste et rend la main. Le
         * croire sur parole aurait refermé le lot sur un calque de brouillon
         * resté en place : un état sans sortie, et un « fusionné: true » faux.
         * On garde donc le brouillon OUVERT sur un refus, et on nomme les deux
         * gestes qui débloquent.
         */
        const fusion = hote.fusionnerVersLeBas(b.calqueId)
        if (!fusion.fusionne) {
          throw erreur('verrou',
            `la fusion du brouillon (calque ${b.calqueId}) dans le calque ${fusion.cible ?? b.cible} a été refusée — le message du panneau dit laquelle des trois causes (écrêtage, effets, masque) ; le brouillon reste ouvert, tu peux le rejeter`)
        }
        const r = hote.history.fermerLot()
        etatBrouillon.courant = null
        hote.repeindre()
        /**
         * ⚠️ LA CIBLE RENDUE EST CELLE OÙ L'ENCRE A RÉELLEMENT VERSÉ. « Fusionner
         * vers le bas » désigne le calque D'EN DESSOUS dans l'ordre COURANT de
         * la pile, pas celui qu'on visait à l'ouverture : un `calques.reordonner`
         * entre les deux fait verser ailleurs. Rendre `b.cible` était donc un
         * chiffre juste-en-apparence, du même genre que la pose d'un voyage qui
         * n'a pas eu lieu (leçon n°78).
         *
         * `cibleDemandee` n'apparaît QUE si les deux diffèrent : le dire à
         * chaque appel noierait le cas normal sous un champ toujours redondant.
         */
        const cible = fusion.cible ?? b.cible
        return {
          fusionne: true,
          operations: r?.n ?? 0,
          calqueCible: cible,
          ...(cible === b.cible ? {} : { cibleDemandee: b.cible }),
          opId: r?.opId ?? null,
        }
      },
    },
    {
      nom: 'brouillon.rejeter', mutante: true,
      entree: SCHEMAS['brouillon.rejeter']!.entree,
      description: SCHEMAS['brouillon.rejeter']!.description,
      executer: () => {
        const b = ouvert()
        if (b === null) throw erreur('inconnu', 'aucun brouillon ouvert')
        const r = hote.history.fermerLot()
        etatBrouillon.courant = null
        // UN SEUL `undo`, parce que le lot est UNE op : c'est la garantie qu'on
        // vend à l'utilisateur, exercée ici sur nous-mêmes.
        if (r !== null && r.n > 0) hote.history.undo()
        hote.repeindre()
        return { rejete: true, operations: r?.n ?? 0 }
      },
    },
  ] as Commande<never, unknown>[]
}
