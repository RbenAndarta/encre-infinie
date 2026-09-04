import { SCHEMAS, erreur, type Commande } from '../schema'
import type { ApiHote } from '../hote'

/**
 * ÉCRIRE ET RELIRE LE DOCUMENT — les deux seules commandes qui font sortir le
 * dessin de la page, et celle qui le remplace en entier.
 *
 * ⚠️ **UN SEUL FORMAT, ET LE REFUS DES AUTRES EST DANS LE SCHÉMA.** `encre`
 * est le format natif, celui qui rend tout : l'encre, les calques, les
 * repères, les nœuds, les métas de la façade. Les trois familles absentes le
 * sont chacune pour une raison qui se dit :
 *
 *  · **PNG et JPEG** ne sont pas ici parce qu'ils y sont DÉJÀ, ailleurs :
 *    `vision.capturer` rend l'image d'un cadre en base64, avec ses plafonds,
 *    son budget de cuisson et ses annotations. Les remettre sous
 *    `fichiers.exporter` ferait un second producteur d'images, donc deux
 *    vérités sur la taille, le fond et le refus (leçon n°66).
 *  · **SVG et PDF** demandent une tranche à part : leurs planificateurs
 *    prennent un `ExportCadre` NOMMÉ (vue, sélection, document) et non un
 *    rectangle monde, et leur apprendre le cadre de la façade veut dire
 *    traverser deux planificateurs vectoriels, leurs refus et leurs
 *    avertissements. Un refus nommé vaut mieux qu'un export qui cadrerait
 *    autre chose que ce qui a été demandé.
 */

/**
 * LE POIDS AU-DELÀ DUQUEL LES OCTETS NE SONT PLUS RENDUS EN LIGNE.
 *
 * L'encodage base64 est SYNCHRONE et non découpable : sur un document lourd il
 * mangerait la frame de drainage en entier, c'est-à-dire exactement ce que le
 * budget de la file existe pour empêcher. Quatre mégaoctets ≈ 5,3 Mo de
 * base64 et quelques millisecondes ; au-delà, le champ vaut `null` et la
 * sortie DIT pourquoi, avec les deux chiffres — un champ absent qui s'explique
 * vaut mieux qu'une frame perdue en silence (leçon n°78).
 */
const OCTETS_EN_LIGNE_MAX = 4 * 1024 * 1024

export function commandesFichiers(hote: ApiHote): Commande<never, unknown>[] {
  return [
    {
      nom: 'fichiers.exporter', mutante: false,
      entree: SCHEMAS['fichiers.exporter']!.entree,
      description: SCHEMAS['fichiers.exporter']!.description,
      /**
       * ATOMIQUE ET ASYNCHRONE : la façade rend la PROMESSE, et la file la
       * chaîne pour l'appelant en gardant la commande en tête jusqu'à ce
       * qu'elle soit tenue (`file.ts`, `rendre`). Rien de ce qui suit ne
       * double un export en cours.
       */
      executer: async (): Promise<unknown> => {
        // Seconde garde : la première est la file, qui ne draine pas pendant
        // un geste. Celle-ci couvre le jour où une commande arriverait par un
        // autre chemin — et l'écriture est asynchrone, donc un geste peut
        // aussi commencer PENDANT (le moteur refuse alors lui-même).
        if (hote.gesteEnCours()) throw erreur('verrou', 'Termine le geste avant d’exporter')
        const r = await hote.exporterDocument()
        if (!r.ok) throw erreur('interne', r.refus ?? 'l’écriture du document a échoué sans motif')
        const enLigne = r.octets <= OCTETS_EN_LIGNE_MAX
        return {
          format: 'encre',
          nom: r.nom,
          octets: r.octets,
          traits: r.traits,
          base64: enLigne ? hote.octetsBase64() : null,
          raison: enLigne
            ? null
            : `${r.octets} octets dépassent les ${OCTETS_EN_LIGNE_MAX} rendus en ligne — le fichier est écrit, ses octets ne sont pas dans cette réponse`,
        }
      },
    },
    {
      nom: 'fichiers.importer', mutante: true,
      entree: SCHEMAS['fichiers.importer']!.entree,
      description: SCHEMAS['fichiers.importer']!.description,
      executer: async (e: { encre: string }): Promise<unknown> => {
        if (hote.gesteEnCours()) throw erreur('verrou', 'Termine le geste avant d’importer')
        let octets: Uint8Array
        try {
          const brut = atob(e.encre)
          octets = new Uint8Array(brut.length)
          for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i)
        } catch {
          // `atob` jette une `DOMException` sur du base64 mal formé : elle ne
          // traverse pas la façade (spec §5), et le code est celui de l'entrée
          // — c'est le champ qui est faux, pas le document.
          throw erreur('entree-invalide', 'encre : ce n’est pas du base64 valide')
        }
        const r = await hote.importerDocument(octets)
        if (!r.ok) {
          /**
           * UN REFUS EST UNE ERREUR, JAMAIS UNE SORTIE `{ ok: false }`. Le
           * moteur, lui, parle en toasts et rend un bilan ; la façade doit
           * rendre l'un des six codes, sans quoi un appelant qui aiguille sur
           * `ok` croirait avoir importé.
           *
           * TROIS CAUSES, TROIS CODES, et le tri se lit sur `cause` :
           *  · `null` — le SEUL refus du moteur qui n'en porte pas est celui du
           *    geste en cours (« termine le geste »), et il est testé trois
           *    fois, dont une APRÈS l'écriture asynchrone de la copie. C'est un
           *    `verrou` : rien n'est mal formé, il faut réessayer.
           *  · `copie` — la sauvegarde du document REMPLACÉ a échoué, donc rien
           *    n'a été touché : panne d'entretien, `interne`.
           *  · tout le reste — le fichier lui-même : `entree-invalide`.
           */
          throw erreur(
            r.cause === null ? 'verrou' : r.cause === 'copie' ? 'interne' : 'entree-invalide',
            r.refus ?? 'import refusé sans motif', { cause: r.cause })
        }
        return {
          traits: r.traits, calques: r.calques,
          avertissements: r.avertissements, copie: r.copie,
        }
      },
    },
  ] as Commande<never, unknown>[]
}
