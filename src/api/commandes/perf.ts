import { SCHEMAS, erreur, type Commande } from '../schema'

/**
 * `perf.mesurer` EST TRAITÉE HORS FILE — l'interception vit dans `creerApi`.
 *
 * ⚠️ POURQUOI HORS FILE. La file est un FIFO : y mettre une mesure de fenêtre
 * la ferait attendre derrière le travail qu'elle est censée mesurer, puis
 * mesurer le silence qui suit. Ici elle observe pendant que le reste draine —
 * c'est ce qui en fait un instrument et pas un chronomètre de salle d'attente.
 *
 * Cette entrée-ci existe pour que la TABLE des commandes ne mente pas :
 * `api.schemas` et `api.aide` la décrivent comme les autres, et un client qui
 * la lit la trouve. Son `executer` est inatteignable — et il le DIT plutôt que
 * de rendre un objet vide, ce qui serait un succès indiscernable d'un échec
 * (leçon n°64).
 */
export function commandesPerf(): Commande<never, unknown>[] {
  return [
    {
      nom: 'perf.mesurer', mutante: false,
      entree: SCHEMAS['perf.mesurer']!.entree,
      description: SCHEMAS['perf.mesurer']!.description,
      executer: () => {
        throw erreur('interne', 'perf.mesurer est traitée hors file — ce chemin est inatteignable')
      },
    },
  ] as Commande<never, unknown>[]
}
