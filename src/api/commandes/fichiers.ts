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

/**
 * LA TRANCHE D'ENCODAGE, EN OCTETS — et **c'est un multiple de 3**, parce que
 * `btoa` remplit son dernier groupe avec des `=` : deux tranches mal découpées
 * se concatèneraient en un base64 invalide. 32 766 = 3 × 10 922, soit « 32 ko
 * arrondi au groupe base64 inférieur ».
 *
 * Le grain vient de la mesure, pas d'une intuition : 0,7 ms pour une tranche,
 * donc quatre tiennent dans le budget de 3 ms de la file, et le pas rend la
 * main entre deux. Sans découpe, les 4 Mo du plafond coûtaient **77,8 ms** en
 * une fois — cinq frames, dans une microtâche, hors budget et hors garde de
 * geste, c'est-à-dire potentiellement sous la pointe de Reda.
 */
const TRANCHE_B64 = 32766

export function commandesFichiers(hote: ApiHote): Commande<never, unknown>[] {
  return [
    {
      nom: 'fichiers.exporter', mutante: false,
      entree: SCHEMAS['fichiers.exporter']!.entree,
      description: SCHEMAS['fichiers.exporter']!.description,
      /**
       * DÉCOUPABLE EN TROIS TEMPS, et chacun a sa raison :
       *
       *  1. **LANCER** la compression du document. Elle est asynchrone (le
       *     moteur passe par un flux de compression) : le pas se contente de
       *     la démarrer et rend la main.
       *  2. **ATTENDRE** — un test de champ par frame, rien d'autre. Tant que
       *     la commande est en tête de file, rien derrière elle ne double
       *     l'export.
       *  3. **ENCODER PAR TRANCHES**, sous la borne de la frame. C'est le
       *     correctif de garde : `btoa` sur les 4 Mo du plafond coûte 77,8 ms
       *     d'un bloc (mesuré), et il s'exécutait dans une microtâche APRÈS
       *     l'`await` — donc hors du budget de la file ET hors de sa garde de
       *     geste, c'est-à-dire potentiellement sous la pointe.
       */
      demarrer: () => {
        let etape = 0
        let ecrit: { ok: boolean; refus: string | null; nom: string | null; octets: number; traits: number } | null = null
        let echec: string | null = null
        let i = 0
        let tranches = 0
        /**
         * LA GÉNÉRATION DES OCTETS, CAPTURÉE À LA RÉSOLUTION DE NOTRE ÉCRITURE
         * — dans le `then` lui-même, et pas au pas suivant : c'est le seul
         * instant où l'on sait que `derniersOctets` est bien le nôtre (le
         * moteur vient de l'écrire, dans la tâche qui résout cette promesse).
         */
        let gen = -1
        const morceaux: string[] = []
        return {
          pas(finMs: number): boolean {
            if (etape === 0) {
              // Seconde garde : la première est la file, qui ne draine pas
              // pendant un geste. Celle-ci couvre le jour où une commande
              // arriverait par un autre chemin.
              if (hote.gesteEnCours()) throw erreur('verrou', 'Termine le geste avant d’exporter')
              hote.exporterDocument().then(
                (r) => { ecrit = r; gen = hote.octetsGeneration() },
                (e: unknown) => { echec = e instanceof Error ? e.message : String(e) },
              )
              etape = 1
              return false
            }
            if (etape === 1) {
              if (echec !== null) throw erreur('interne', echec)
              if (ecrit === null) return false // la compression court encore
              if (!ecrit.ok) {
                throw erreur('interne', ecrit.refus ?? 'l’écriture du document a échoué sans motif')
              }
              etape = 2
              // Trop gros pour être rendu en ligne : il n'y a rien à encoder.
              return ecrit.octets > OCTETS_EN_LIGNE_MAX
            }
            /**
             * ⚠️ LES OCTETS SONT-ILS ENCORE LES NÔTRES ? Ils vivent dans une
             * variable de module que QUATRE chemins réécrivent hors de la file
             * — le bouton « Exporter » du panneau, le bandeau « sans
             * sauvegarde », une sonde, un autre export de la façade. Tant que
             * la lecture était d'un bloc, il n'y avait pas de fenêtre ; depuis
             * le découpage, il y en a une de ~30 frames. Sans cette
             * comparaison, un clic sur « Exporter » pendant qu'un agent exporte
             * faisait concaténer les octets de DEUX fichiers, sous les `octets`
             * et les `traits` du premier et un `ok: true` — un `.encre`
             * illisible présenté comme valide.
             *
             * `verrou` : rien n'est mal formé, c'est le monde qui a bougé sous
             * la commande. Une comparaison d'entier par tranche.
             */
            if (hote.octetsGeneration() !== gen) {
              throw erreur('verrou',
                'un autre export a remplacé les octets pendant l’encodage — rappelle la commande')
            }
            const n = hote.octetsLongueur()
            while (i < n) {
              morceaux.push(hote.octetsBase64Tranche(i, TRANCHE_B64))
              i += TRANCHE_B64
              tranches++
              if (performance.now() >= finMs) return i >= n
            }
            return true
          },
          sortie() {
            const r = ecrit!
            const enLigne = r.octets <= OCTETS_EN_LIGNE_MAX
            return {
              format: 'encre',
              nom: r.nom,
              octets: r.octets,
              traits: r.traits,
              base64: enLigne ? morceaux.join('') : null,
              tranches,
              raison: enLigne
                ? null
                : `${r.octets} octets dépassent les ${OCTETS_EN_LIGNE_MAX} rendus en ligne — le fichier est écrit, ses octets ne sont pas dans cette réponse`,
            }
          },
          /** « Couper » en pleine écriture : le fichier est écrit ou en train
           * de l'être, mais rien n'a touché au document — il n'y a donc aucun
           * bilan à rendre au-delà de ce qui a été encodé. */
          annule() {
            return { octets: ecrit?.octets ?? 0, tranchesEncodees: tranches }
          },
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
