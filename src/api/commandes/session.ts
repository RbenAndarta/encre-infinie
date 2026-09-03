import { SCHEMAS, type Cadre, type Commande } from '../schema'

/** L'état de session de la façade : ce qui persiste d'un appel à l'autre. */
export interface Session {
  cadre: Cadre
  rythme: 'instant' | 'vivant'
  vitesse: number
  clients: number
}

export const SESSION_DEFAUT: Session = {
  cadre: { type: 'vue' },
  rythme: 'instant',
  vitesse: 1500,
  clients: 0,
}

export function commandesSession(
  session: Session,
  etatComplet: () => unknown,
  // `resoudre` est branché en T2 ; en T1 il rend `null` et `session.cadre`
  // se contente d'enregistrer le cadre demandé.
  resoudre: ((c: Cadre) => unknown) | null,
): Commande<never, unknown>[] {
  return [
    {
      nom: 'session.cadre', mutante: false,
      entree: SCHEMAS['session.cadre']!.entree,
      description: SCHEMAS['session.cadre']!.description,
      /**
       * ⚠️ ON RÉSOUT AVANT D'ENREGISTRER, et l'ordre est le correctif : en T1,
       * `session.cadre` posait le cadre PUIS le résolvait. Un repère qui
       * n'existe pas fait maintenant échouer la résolution — et si
       * l'affectation avait déjà eu lieu, la session garderait un cadre par
       * défaut invalide que chaque commande de dessin suivante rejetterait, sans
       * que rien ne dise pourquoi. Un refus doit laisser l'état INCHANGÉ.
       */
      executer: (e: { cadre: Cadre }) => {
        const mapping = resoudre === null ? null : resoudre(e.cadre)
        session.cadre = e.cadre
        return { cadre: e.cadre, mapping }
      },
    },
    {
      nom: 'session.rythme', mutante: false,
      entree: SCHEMAS['session.rythme']!.entree,
      description: SCHEMAS['session.rythme']!.description,
      executer: (e: { rythme: 'instant' | 'vivant'; vitesse?: number }) => {
        session.rythme = e.rythme
        if (e.vitesse !== undefined) session.vitesse = e.vitesse
        return { rythme: session.rythme, vitesse: session.vitesse }
      },
    },
    {
      nom: 'session.etat', mutante: false,
      entree: SCHEMAS['session.etat']!.entree,
      description: SCHEMAS['session.etat']!.description,
      executer: () => etatComplet(),
    },
  ] as Commande<never, unknown>[]
}
