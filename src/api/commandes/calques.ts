import { SCHEMAS, erreur, type Commande } from '../schema'
import type { ApiHote } from '../hote'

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
       * ATOMIQUE, ET SON COÛT EST CELUI DE CE QU'ON SUPPRIME — le même que le
       * bouton du panneau, sur le même chemin. Le découper laisserait un calque
       * à moitié vidé sans op d'historique qui le décrive, c'est-à-dire de
       * l'encre perdue pour ⌘Z : la borne de `file.ts` cède ici devant celle de
       * la leçon n°36, et c'est écrit plutôt que subi.
       */
      executer: (e: { id: number }) => {
        if (!hote.calqueExiste(e.id)) throw erreur('inconnu', `aucun calque ${e.id}`)
        const r = hote.supprimerCalque(e.id)
        if (r === null) {
          throw erreur('verrou',
            `le calque ${e.id} ne peut pas être supprimé : il est verrouillé, ou c’est le dernier de la pile`)
        }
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
