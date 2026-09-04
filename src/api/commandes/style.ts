import { SCHEMA_STYLE_DEFINIR, SCHEMA_STYLE_OUBLIER, SCHEMA_STYLE_PROMPT, VIDE, erreur, type Commande } from '../schema'
import { PROMPT_MAX, aPreset, serialiserKit, type Kit } from '../style'
import type { ApiHote } from '../hote'

/**
 * LE KIT DE STYLE DU CANEVAS — des presets nommés, rangés AVEC le document.
 *
 * Sa raison d'être tient en une phrase : un chemin dit `style: "trait-fin"` au
 * lieu de répéter quatre paramètres à chaque appel, et le canevas garde donc
 * son allure d'un appel à l'autre, d'une session à l'autre.
 *
 * ⚠️ `mutante: false` SUR LES CINQ, ET CE N'EST PAS UNE DISTRACTION. `mutante`
 * a un sens précis (`Commande`, `schema.ts`) : « elle change le document, donc
 * elle rend un `opId` et alimente le lot ouvert ». Définir un preset ne pose
 * aucune encre, ne pousse aucun pas d'annulation, et ⌘Z ne le défait pas — le
 * marquer mutant ferait promettre un `opId` qui n'existe pas et ferait entrer
 * ces appels dans un lot qu'ils ne peuvent pas peupler. Ce qu'ils changent est
 * un RÉGLAGE DE CANEVAS, persisté comme les guides ou les réglages de texte, et
 * ceux-là non plus ne sont pas dans la pile d'undo (leçon n°36 : jamais d'op
 * d'historique inventée).
 */
export function commandesStyle(hote: ApiHote, kit: () => Kit): Commande<never, unknown>[] {
  /** LE SEUL ÉCRIVAIN DU KIT SUR LE DISQUE. Les deux commandes qui touchent
   * aux presets passent par ici : une écriture oubliée d'un côté aurait donné
   * un preset qui vit jusqu'au rechargement puis disparaît (leçon n°80). */
  const enregistrer = (): void => hote.ecrireMeta('style', serialiserKit(kit()))
  const lecture = (): { presets: Kit['presets']; palette: string[] } =>
    ({ presets: { ...kit().presets }, palette: [...kit().palette] })
  return [
    {
      nom: 'style.kit', mutante: false,
      entree: VIDE,
      description: 'Le kit du canevas : les presets nommés et la palette.',
      executer: () => lecture(),
    },
    {
      nom: 'style.definir', mutante: false,
      entree: SCHEMA_STYLE_DEFINIR,
      description:
        'Définit un preset nommé, rangé avec le document. Un chemin dira `style: "<nom>"` au lieu de quatre paramètres.',
      executer: (e: { nom: string; brosse: string; taille: number; couleur: string; opacite?: number }) => {
        kit().presets[e.nom] = { brosse: e.brosse, taille: e.taille, couleur: e.couleur, opacite: e.opacite ?? 1 }
        enregistrer()
        return { nom: e.nom, presets: Object.keys(kit().presets) }
      },
    },
    {
      nom: 'style.oublier', mutante: false,
      entree: SCHEMA_STYLE_OUBLIER,
      description: 'Retire un preset du kit du canevas.',
      executer: (e: { nom: string }) => {
        /**
         * UN OUBLI QUI N'OUBLIE RIEN EST UN ÉCHEC, ET IL SE DIT. Rendre « ok »
         * sur un nom absent serait indiscernable d'un vrai retrait : le modèle
         * croirait avoir corrigé une faute de frappe qu'il vient de commettre
         * (leçon n°64). Le message NOMME les presets qui existent.
         */
        if (!aPreset(kit(), e.nom)) {
          throw erreur('inconnu',
            `preset « ${e.nom} » inconnu — connus : ${Object.keys(kit().presets).join(', ') || '(aucun)'}`)
        }
        delete kit().presets[e.nom]
        enregistrer()
        return { oublie: e.nom, presets: Object.keys(kit().presets) }
      },
    },
    {
      nom: 'style.prompt', mutante: false,
      entree: VIDE,
      description: 'Le prompt système propre à ce canevas.',
      executer: () => ({ texte: kit().prompt }),
    },
    {
      nom: 'style.promptDefinir', mutante: false,
      entree: SCHEMA_STYLE_PROMPT,
      description: 'Écrit le prompt système propre à ce canevas. Persisté avec le document.',
      executer: (e: { texte: string }) => {
        /**
         * SA PROPRE CLEF DE MÉTA, et non un champ du kit : un prompt de
         * plusieurs milliers de caractères réécrit à chaque retouche ne doit pas
         * faire repartir tous les presets avec lui à chaque autosave.
         *
         * Le `slice` est la borne de RELECTURE appliquée aussi à l'écriture :
         * le schéma coupe déjà à 8 000, et les deux disent la même chose.
         */
        kit().prompt = e.texte.slice(0, PROMPT_MAX)
        hote.ecrireMeta('promptCanevas', kit().prompt)
        return { texte: kit().prompt }
      },
    },
  ] as Commande<never, unknown>[]
}
