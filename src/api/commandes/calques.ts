import { OBJET_MEMBRES_MAX, SCHEMAS, erreur, type Commande } from '../schema'
import type { ApiHote } from '../hote'

/**
 * COMBIEN DE TRAITS UNE SUPPRESSION DE CALQUE RETIRE EN UN PAS.
 *
 * ⚠️ CE PLAFOND EXISTE PARCE QUE LA DÉCOUPE EST INTERDITE ICI. Vider un calque
 * en plusieurs frames laisserait un calque à moitié vidé sans op d'historique
 * qui le décrive — de l'encre perdue pour ⌘Z, exactement ce que la leçon n°36
 * défend. La commande reste donc ATOMIQUE, et c'est son ENTRÉE qui est bornée :
 * le seul moyen de tenir le contrat de `file.ts` (« une commande atomique a un
 * coût connu à l'écriture du schéma ») sans mentir sur l'annulation.
 *
 * La valeur est celle du plafond de membres d'un objet, et pour la même raison
 * : c'est ce qu'une commande de la façade efface en un pas sans approcher le
 * coût d'une capture — 74 ms au temps mur pour 2 048 traits, mesuré au banc sur
 * un document dont les tuiles sont cuites. Le bouton du panneau, lui, n'a pas
 * de plafond : il part d'un clic délibéré sur un calque qu'on regarde, pas d'un
 * modèle qui enchaîne.
 *
 * La sortie est nommée par le refus : vider à la gomme, supprimer en plusieurs
 * fois, ou le faire à la main dans le panneau — et elle est nommée APRÈS les
 * refus structurels, sans quoi un calque verrouillé ou dernier de sa pile se
 * verrait conseiller deux portes fermées.
 *
 * `OBJET_MEMBRES_MAX` porte le détail de la mesure et la réserve sur `?legacy=1`.
 */
export const CALQUE_TRAITS_MAX = OBJET_MEMBRES_MAX

/**
 * LES CALQUES — la pile, telle que le panneau la montre.
 *
 * ⚠️ AUCUNE DE CES COMMANDES NE RÉINVENTE UN CHEMIN. Créer, supprimer,
 * réordonner, changer l'opacité ou la fusion passent par les mêmes appels de
 * `LayerStack` et poussent les mêmes ops que les boutons du panneau : c'est ce
 * qui garantit qu'un ⌘Z sur un calque créé par l'API se comporte comme sur un
 * calque créé à la main, et que les deux se persistent pareil.
 *
 * ⚠️ CE QUI EST ANNULABLE ET CE QUI NE L'EST PAS suit la même règle que le
 * panneau, sans exception nouvelle : l'opacité et le mode de fusion sont des
 * états de DOCUMENT (ops `layer-opacity`, `layer-blend`) ; la visibilité et le
 * choix du calque actif sont des états d'ÉDITION, que le panneau n'historise
 * pas non plus. Un ⌘Z qui rallumerait un œil serait une surprise pour qui
 * connaît l'application.
 */
export function commandesCalques(hote: ApiHote): Commande<never, unknown>[] {
  return [
    {
      nom: 'calques.lister', mutante: false,
      entree: SCHEMAS['calques.lister']!.entree,
      description: SCHEMAS['calques.lister']!.description,
      executer: () => ({ calques: hote.calques(), actif: hote.calqueCourant() }),
    },
    {
      nom: 'calques.creer', mutante: true,
      entree: SCHEMAS['calques.creer']!.entree,
      description: SCHEMAS['calques.creer']!.description,
      executer: (e: { nom?: string; auDessusDe?: number }) => {
        const sous = e.auDessusDe ?? hote.calqueCourant()
        // LE REFUS AVANT LA CRÉATION, et il distingue ses deux causes : un
        // calque qui n'existe pas ne se corrige pas comme un plafond atteint.
        if (!hote.calqueExiste(sous)) throw erreur('inconnu', `aucun calque ${sous}`)
        const c = hote.creerCalque(e.nom, sous)
        if (c === null) {
          throw erreur('budget', 'plafond de 64 calques atteint — supprime un calque avant d’en créer un autre')
        }
        return { id: c.id, nom: c.nom, auDessusDe: sous, opId: c.opId }
      },
    },
    {
      nom: 'calques.modifier', mutante: true,
      entree: SCHEMAS['calques.modifier']!.entree,
      description: SCHEMAS['calques.modifier']!.description,
      executer: (e: { id: number; visible?: boolean; opacite?: number; fusion?: string; actif?: boolean }) => {
        if (
          e.visible === undefined && e.opacite === undefined &&
          e.fusion === undefined && e.actif === undefined
        ) {
          throw erreur('entree-invalide',
            'calques.modifier : donne au moins visible, opacite, fusion ou actif')
        }
        const r = hote.modifierCalque(e)
        if (r === null) throw erreur('inconnu', `aucun calque ${e.id}`)
        hote.repeindre()
        // `opId` à `null` = rien d'ANNULABLE n'a changé (seule la visibilité ou
        // le calque actif a bougé, ou les valeurs demandées étaient déjà là).
        // Le dire vaut mieux que rendre l'identifiant d'un pas d'avant.
        return { id: r.id, opId: r.opId }
      },
    },
    {
      nom: 'calques.supprimer', mutante: true,
      entree: SCHEMAS['calques.supprimer']!.entree,
      description: SCHEMAS['calques.supprimer']!.description,
      /**
       * ATOMIQUE, ET BORNÉE PAR SON ENTRÉE — voir `CALQUE_TRAITS_MAX`. La
       * découpe est interdite ici (elle laisserait un calque à moitié vidé sans
       * op d'historique), donc c'est le nombre de traits qui refuse.
       */
      executer: (e: { id: number }) => {
        /**
         * ⚠️ LES REFUS STRUCTURELS D'ABORD, LE BUDGET EN DERNIER — l'ordre est
         * un correctif, pas une préférence. Le plafond de traits était testé en
         * premier : sur un calque chargé QUI EST AUSSI verrouillé ou le dernier
         * de la pile, le message conseillait deux sorties FERMÉES — la gomme
         * refuse un calque verrouillé, et le panneau refuse le verrou comme le
         * dernier calque. On envoyait donc l'appelant contre deux murs.
         *
         * Un refus doit nommer une sortie qui existe. Et les deux causes
         * structurelles sont DISTINGUÉES, comme la revue T7 l'a fait pour les
         * deux refus d'un repère : elles ne se corrigent pas pareil
         * (déverrouiller ; créer un calque de plus).
         */
        const pile = hote.calques()
        const rec = pile.find((l) => l.id === e.id)
        if (rec === undefined) throw erreur('inconnu', `aucun calque ${e.id}`)
        if (rec.verrouille) {
          throw erreur('verrou',
            `le calque ${e.id} « ${rec.nom} » est verrouillé — déverrouille-le pour pouvoir le supprimer`)
        }
        if (pile.length <= 1) {
          throw erreur('verrou',
            `le calque ${e.id} « ${rec.nom} » est le dernier de la pile — un document a toujours au moins un calque ; crées-en un autre avant de supprimer celui-ci`)
        }
        const n = hote.traitsDuCalque(e.id)
        if (n > CALQUE_TRAITS_MAX) {
          throw erreur('budget',
            `le calque ${e.id} porte ${n} traits, au-delà des ${CALQUE_TRAITS_MAX} qu’une suppression retire en un ` +
            'pas d’annulation — efface-en une partie d’abord, ou supprime le calque depuis le panneau, ' +
            'où le geste part d’un clic et peut prendre son temps')
        }
        const r = hote.supprimerCalque(e.id)
        // Les trois causes connues ont été écartées au-dessus : un `null` ici
        // ne peut venir que d'un état que la façade ne sait pas nommer.
        if (r === null) throw erreur('interne', `le calque ${e.id} a refusé d’être supprimé, sans cause connue`)
        hote.repeindre()
        return { supprime: e.id, traits: r.traits, opId: r.opId }
      },
    },
    {
      nom: 'calques.reordonner', mutante: true,
      entree: SCHEMAS['calques.reordonner']!.entree,
      description: SCHEMAS['calques.reordonner']!.description,
      executer: (e: { ordre: number[] }) => {
        const opId = hote.reordonnerCalques(e.ordre)
        if (opId === null) {
          throw erreur('entree-invalide',
            `ordre : la liste doit contenir exactement tous les ids de la pile, une fois chacun — la pile est ${hote.calques().map((l) => l.id).join(', ')}`)
        }
        hote.repeindre()
        return { ordre: e.ordre, opId }
      },
    },
  ] as Commande<never, unknown>[]
}
