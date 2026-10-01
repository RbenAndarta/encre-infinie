import { fiche, erreur, type Commande } from '../schema'
import { PRESETS_MAX, PROMPT_MAX, aPreset, serialiserKit, type Kit } from '../style'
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
 *
 * ⚠️ MAIS « NON MUTANTE » NE VOULAIT PAS DIRE « SANS CONSÉQUENCE », ET LA
 * REVUE FINALE A EXIGÉ QU'ON LE DISE. `style.oublier` et `style.promptDefinir`
 * écrivent sur le DISQUE et rien ne les défait : un modèle qui lisait le seul
 * `mutante: false` les croyait aussi anodines qu'un `style.kit`. Les trois
 * écritures portent donc `durable: true` dans la table, et c'est ce booléen-là
 * — non `mutante` — que le MCP lira pour demander une confirmation.
 */
export function commandesStyle(hote: ApiHote, kit: () => Kit): Commande<never, unknown>[] {
  /** LE SEUL ÉCRIVAIN DU KIT SUR LE DISQUE. Les deux commandes qui touchent
   * aux presets passent par ici : une écriture oubliée d'un côté aurait donné
   * un preset qui vit jusqu'au rechargement puis disparaît (leçon n°80). */
  const enregistrer = (): void => hote.ecrireMeta('style', serialiserKit(kit()))
  const lecture = (): { presets: Kit['presets'] } => ({ presets: { ...kit().presets } })
  return [
    {
      ...fiche('style.kit'),
      executer: () => lecture(),
    },
    {
      ...fiche('style.definir'),
      executer: (e: { nom: string; brosse: string; taille: number; couleur: string; opacite?: number }) => {
        /**
         * LA BROSSE DOIT EXISTER AU MOMENT OÙ ON LA NOMME (L2a) — d'usine, ou perso
         * par son nom. Le nom est RANGÉ tel quel (le preset suit un renommage s'il
         * désigne l'identifiant, pas s'il désigne le nom) ; à l'usage, une brosse
         * disparue depuis est un refus nommé (`profilDuStyle`).
         */
        const id = hote.resoudreBrosse(e.brosse)
        if (typeof id !== 'string') throw erreur('inconnu', `brosse : ${id.refus}`)
        /**
         * LE PLAFOND REFUSE UNE ENTRÉE NEUVE, JAMAIS UNE MISE À JOUR. Redéfinir
         * un preset qui existe ne fait pas grossir le kit : le refuser au
         * plafond bloquerait la seule action qui aide — corriger une couleur —
         * exactement quand le kit est plein. Le message NOMME la sortie, qui est
         * `style.oublier` et non « recommence ».
         */
        if (!aPreset(kit(), e.nom) && Object.keys(kit().presets).length >= PRESETS_MAX) {
          throw erreur('budget',
            `le kit porte déjà ${PRESETS_MAX} presets, le plafond d’un canevas — ` +
            'oublies-en un (style.oublier), ou redéfinis un preset existant')
        }
        kit().presets[e.nom] = { brosse: e.brosse, taille: e.taille, couleur: e.couleur, opacite: e.opacite ?? 1 }
        enregistrer()
        return { nom: e.nom, presets: Object.keys(kit().presets) }
      },
    },
    {
      // LA BIBLIOTHÈQUE (L2a) : ce que `brosse` peut désigner, d'usine et perso.
      ...fiche('style.brosses'),
      executer: () => ({ brosses: hote.bibliotheque() }),
    },
    {
      ...fiche('style.oublier'),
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
      ...fiche('style.prompt'),
      executer: () => ({ texte: kit().prompt }),
    },
    {
      ...fiche('style.promptDefinir'),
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
