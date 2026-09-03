import { SCHEMAS, erreur, type Commande } from '../schema'

export const VERSION_API = '1'

export function commandesMeta(build: string): Commande<never, unknown>[] {
  return [
    {
      nom: 'api.version', mutante: false,
      entree: SCHEMAS['api.version']!.entree,
      description: SCHEMAS['api.version']!.description,
      executer: () => ({ version: VERSION_API, build }),
    },
    {
      nom: 'api.schemas', mutante: false,
      entree: SCHEMAS['api.schemas']!.entree,
      description: SCHEMAS['api.schemas']!.description,
      executer: () => ({ version: VERSION_API, schemas: SCHEMAS }),
    },
    {
      nom: 'api.aide', mutante: false,
      entree: SCHEMAS['api.aide']!.entree,
      description: SCHEMAS['api.aide']!.description,
      executer: (e: { commande: string }) => {
        const s = SCHEMAS[e.commande]
        if (s === undefined) {
          throw erreur('inconnu', `commande inconnue : ${e.commande}`, { connues: Object.keys(SCHEMAS) })
        }
        return { commande: e.commande, description: s.description, entree: s.entree, mutante: s.mutante }
      },
    },
  ] as Commande<never, unknown>[]
}
