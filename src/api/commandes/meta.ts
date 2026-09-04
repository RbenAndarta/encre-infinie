import { fiche, erreur, type Schema, type Commande } from '../schema'

export const VERSION_API = '1'

/** Ce que la façade sait dire d'UNE commande — sa carte d'identité publique. */
export interface FicheCommande {
  entree: Schema
  description: string
  /** Elle pousse un pas d'annulation et alimente le lot ouvert. */
  mutante: boolean
  /** Elle écrit une donnée persistée que l'historique ne défait pas — les deux
   * booléens sont indépendants, voir leur note sur `Commande` (`schema.ts`). */
  durable: boolean
}

/**
 * LES COMMANDES MÉTA — et **une seule source** pour ce qu'elles racontent.
 *
 * ⚠️ CORRECTIF DE REVUE. `api.schemas` rendait le littéral `SCHEMAS` pendant
 * que la méthode `encre.schemas()` dérivait de la table des commandes
 * INSCRITES ; `api.aide` lisait `SCHEMAS` là où `encre.aide()` lisait la table.
 * Deux réponses à la même question, identiques tant que les six entrées le
 * sont, divergentes au premier ajout dissymétrique. Et la divergence n'aurait
 * pas été symétrique en conséquences : c'est `api.schemas` que le MCP donnera
 * au modèle comme définitions d'outils, donc une commande inscrite sans entrée
 * dans `SCHEMAS` serait INVISIBLE, et une entrée sans commande ferait inventer
 * un appel qui répond `inconnu`.
 *
 * D'où ces deux accesseurs : `schemas()` et `ficheDe(nom)` lisent la table des
 * commandes inscrites, exactement comme les méthodes homonymes de la façade.
 * Il n'y a plus qu'une table, donc plus de divergence possible — pas « pas
 * encore constatée » : impossible (leçon n°79).
 *
 * ⚠️ ET LA REVUE FINALE A FERMÉ L'AUTRE MOITIÉ. La table des commandes
 * inscrites ne pouvait garantir la cohérence que de ce qu'elle portait : dix
 * commandes déclaraient leur schéma CHEZ ELLES, donc `SCHEMAS` — la table que
 * le MCP servira — les ignorait. Depuis, chaque commande s'ouvre sur
 * `...fiche('son.nom')` (`schema.ts`), qui étale les quatre champs de la
 * table : il n'y a plus d'endroit où écrire une description qui ne soit pas
 * celle-là.
 *
 * Effet de bord heureux : la lecture passe par une `Map`, qui n'a pas de
 * chaîne de prototypes. Le trou de `SCHEMAS['toString']` — qui rendait la
 * fonction héritée, donc pas `undefined`, donc une réponse « ok » vide — est
 * fermé par construction et non plus par un garde.
 */
export function commandesMeta(
  build: string,
  schemas: () => Record<string, FicheCommande>,
  ficheDe: (nom: string) => FicheCommande | undefined,
): Commande<never, unknown>[] {
  return [
    {
      ...fiche('api.version'),
      executer: () => ({ version: VERSION_API, build }),
    },
    {
      ...fiche('api.schemas'),
      executer: () => ({ version: VERSION_API, schemas: schemas() }),
    },
    {
      ...fiche('api.aide'),
      executer: (e: { commande: string }) => {
        const f = ficheDe(e.commande)
        if (f === undefined) {
          throw erreur('inconnu', `commande inconnue : ${e.commande}`, { connues: Object.keys(schemas()) })
        }
        return {
          commande: e.commande, description: f.description, entree: f.entree,
          mutante: f.mutante, durable: f.durable,
        }
      },
    },
  ] as Commande<never, unknown>[]
}
