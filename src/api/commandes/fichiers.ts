import { fiche, erreur, type ApiErreur, type Commande } from '../schema'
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

/**
 * LA TRANCHE DE DÉCODAGE, EN CARACTÈRES — et **c'est un multiple de 4**, parce
 * qu'`atob` lit le base64 par groupes de quatre caractères : une tranche mal
 * découpée décalerait tout ce qui suit d'un ou deux bits, et rendrait un
 * fichier illisible sans qu'aucun refus ne le dise.
 *
 * ⚠️ ELLE EST DÉRIVÉE DE `TRANCHE_B64`, PAS CHOISIE. Quatre caractères font
 * trois octets : `32 766 / 3 × 4` = 43 688 caractères produisent exactement les
 * 32 766 octets que l'encodage consomme par tranche. Les deux sens de la
 * conversion coûtent donc le même travail par pas, et il n'y a qu'UN chiffre à
 * régler le jour où la mesure changera (leçon n°79). Écrire « 32 766 » ici
 * aurait été plus symétrique à l'œil et faux : 32 766 n'est pas un multiple
 * de 4.
 *
 * ⚠️ SEULE LA DERNIÈRE TRANCHE PEUT NE PAS L'ÊTRE, et c'est correct : le reste
 * de la chaîne est son dernier groupe, avec ou sans son `=` de bourrage —
 * `atob` accepte les deux, et il n'y a rien derrière lui à décaler.
 */
const TRANCHE_B64_CAR = (TRANCHE_B64 / 3) * 4

/**
 * LE REFUS D'UNE TRANCHE DE BASE64, ET IL NOMME LA CAUSE LA PLUS PROBABLE.
 *
 * `atob` implémente le *forgiving-base64 decode* : il RETIRE d'abord tous les
 * blancs ASCII. Un base64 MIME sur 76 colonnes — ce que rend n'importe quel
 * encodeur en ligne de commande, ou un copier-coller depuis un fichier texte —
 * est donc parfaitement décodable D'UN BLOC, mais plus par TRANCHES : la
 * longueur EFFECTIVE de chaque tranche n'est plus un multiple de 4, et selon le
 * nombre de blancs qu'elle porte, `atob` jette ou décode moins d'octets que
 * prévu en décalant tout ce qui suit. Les deux issues arrivaient sous le même
 * « ce n'est pas du base64 valide », ou pire, plus loin, sous un « fichier
 * illisible » qui ne disait pas quoi corriger.
 *
 * ⚠️ LE TEST DE BLANCS NE TOURNE QUE SUR LE CHEMIN DE REFUS, jamais dans la
 * boucle de décodage : une commande qui réussit ne le paie pas. Et la chaîne
 * n'est pas nettoyée à l'entrée — ce serait un parcours de plus sur 80 Mo, dans
 * un pas budgété à 3 ms, pour un cas d'usage que le message suffit à corriger.
 */
function refusTranche(tranche: string): ApiErreur {
  return /\s/.test(tranche)
    ? erreur('entree-invalide',
      'encre : le base64 contient des espaces ou des retours à la ligne — envoie-le d’un seul tenant')
    : erreur('entree-invalide', 'encre : ce n’est pas du base64 valide')
}

/**
 * LE BILAN DU MOTEUR, TRADUIT EN L'UN DES SIX CODES.
 *
 * ⚠️ UN REFUS EST UNE ERREUR, JAMAIS UNE SORTIE `{ ok: false }`. Le moteur, lui,
 * parle en toasts et rend un bilan ; la façade doit rendre l'un des six codes,
 * sans quoi un appelant qui aiguille sur `ok` croirait avoir importé.
 *
 * TROIS CAUSES, TROIS CODES, et le tri se lit sur `cause` :
 *  · `null` — le SEUL refus du moteur qui n'en porte pas est celui du geste en
 *    cours (« termine le geste »), et il est testé trois fois, dont une APRÈS
 *    l'écriture asynchrone de la copie. C'est un `verrou` : rien n'est mal
 *    formé, il faut réessayer.
 *  · `copie` — la sauvegarde du document REMPLACÉ a échoué, donc rien n'a été
 *    touché : panne d'entretien, `interne`.
 *  · tout le reste — le fichier lui-même : `entree-invalide`.
 *
 * Hors de la commande parce que `sortie()` la CHAÎNE sur la promesse de
 * l'import : une fonction nommée s'y lit mieux qu'un `then` de vingt lignes.
 */
function traduire(r: {
  ok: boolean; refus: string | null; cause: string | null
  traits: number; calques: number; avertissements: string[]; copie: string | null
}): unknown {
  if (!r.ok) {
    throw erreur(
      r.cause === null ? 'verrou' : r.cause === 'copie' ? 'interne' : 'entree-invalide',
      r.refus ?? 'import refusé sans motif', { cause: r.cause })
  }
  return {
    traits: r.traits, calques: r.calques,
    avertissements: r.avertissements, copie: r.copie,
  }
}

export function commandesFichiers(hote: ApiHote): Commande<never, unknown>[] {
  return [
    {
      ...fiche('fichiers.exporter'),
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
      ...fiche('fichiers.importer'),
      /**
       * DÉCOUPABLE, ET C'EST LE MIROIR EXACT DE L'EXPORT.
       *
       * ⚠️ ELLE L'EST PARCE QUE SON SCHÉMA ACCEPTE 80 Mo DE BASE64. Le décodage
       * était SYNCHRONE dans le pas : `atob` sur la chaîne entière, puis un
       * `charCodeAt` par octet — 99 ms au plafond du schéma (mesuré), soit six
       * frames mangées d'un bloc, sous le budget de 3 ms que la file promet.
       * C'était la panne symétrique de celle que la garde de T10 a fermée du
       * côté de l'écriture, et elle était restée ouverte pour la seule raison
       * qu'on regardait l'export.
       *
       * TROIS TEMPS, comme l'export :
       *
       *  1. **DÉCODER PAR TRANCHES**, sous la borne de la frame. Rien n'est
       *     écrit nulle part : une reprise coupée ici ne laisse aucune trace au
       *     document, d'où l'absence d'`annule()`.
       *  2. **LANCER** l'import, en rendant sa promesse depuis `sortie()`. La
       *     file la marque alors `enVol` : elle reste en tête, rien ne la
       *     double, et « Couper » ne la rattrape pas — il le DIT (« elle ira au
       *     bout »), ce qui reste exactement vrai.
       *  3. **TRADUIRE LE REFUS** du moteur en l'un des six codes.
       *
       * ⚠️ LA GARDE DE JETON DE LA FILE COUVRE LA PHASE 1 SANS UNE LIGNE ICI :
       * un document qui bascule pendant le décodage fait refuser la reprise en
       * `verrou`, et rien n'a été touché. Elle ne couvre pas la phase 2, et
       * c'est juste : à partir de là, c'est l'import LUI-MÊME qui change le
       * document.
       */
      demarrer: (e: { encre: string }) => {
        if (hote.gesteEnCours()) throw erreur('verrou', 'Termine le geste avant d’importer')
        const n = e.encre.length
        /**
         * ALLOUÉ UNE FOIS, AU PLUS LARGE — quatre caractères font au plus trois
         * octets, et le bourrage `=` n'en retire qu'un ou deux à la toute fin.
         * L'alternative (un tableau de morceaux concaténé à la fin) doublerait
         * la mémoire au pic sur un fichier de soixante mégaoctets, ce que la
         * machine plancher ne pardonne pas.
         *
         * ⚠️ ET C'EST 60 Mo ALLOUÉS D'UN COUP AU PLAFOND DU SCHÉMA (80 Mo de
         * base64), dans le PREMIER pas drainé — un tampon que le moteur
         * zéro-remplit, donc une frame possiblement sautée sur la machine
         * plancher. C'est assumé et non une distraction : le gain net est contre
         * les 99 ms synchrones de l'ancien décodage en une fois, l'alternative
         * par morceaux doublerait le pic mémoire, et la garde de geste
         * (`file.ts`) empêche que ça tombe pendant un trait.
         */
        const octets = new Uint8Array(Math.ceil(n / 4) * 3)
        let i = 0
        let ecrit = 0
        return {
          pas(finMs: number): boolean {
            while (i < n) {
              // La DERNIÈRE tranche est tout ce qui reste : c'est elle, et elle
              // seule, qui a le droit de ne pas être un multiple de 4.
              const fin = Math.min(n, i + TRANCHE_B64_CAR)
              const tranche = e.encre.slice(i, fin)
              let brut: string
              try {
                brut = atob(tranche)
              } catch {
                // `atob` jette une `DOMException` sur du base64 mal formé : elle
                // ne traverse pas la façade (spec §5), et le code est celui de
                // l'entrée — c'est le champ qui est faux, pas le document.
                throw refusTranche(tranche)
              }
              /**
               * LA TRANCHE A-T-ELLE RENDU CE QU'ELLE DEVAIT ? UNE COMPARAISON,
               * ET ELLE FERME UN DÉCALAGE SILENCIEUX.
               *
               * `atob` ne jette que si la longueur EFFECTIVE de la tranche vaut
               * 1 modulo 4 : avec un autre nombre de blancs dedans, il décode
               * sans se plaindre, MOINS d'octets que prévu, et tout ce qui suit
               * est décalé d'un ou deux octets — un fichier illisible que rien
               * n'expliquait. Le `try` ci-dessus n'attrape donc qu'une partie du
               * cas ; c'est cette comparaison qui le ferme.
               *
               * L'attendu se calcule sans parcours : trois octets pour quatre
               * caractères, moins le bourrage `=` — que SEULE la dernière
               * tranche peut porter, puisque les autres font exactement
               * `TRANCHE_B64_CAR` caractères d'un flux valide.
               */
              const bourrage = e.encre.charCodeAt(fin - 1) === 61
                ? (e.encre.charCodeAt(fin - 2) === 61 ? 2 : 1)
                : 0
              if (brut.length !== Math.floor(((fin - i - bourrage) * 3) / 4)) throw refusTranche(tranche)
              for (let k = 0; k < brut.length; k++) octets[ecrit + k] = brut.charCodeAt(k)
              ecrit += brut.length
              i = fin
              if (performance.now() >= finMs) return i >= n
            }
            return true
          },
          /** LA PROMESSE PART D'ICI, et la file la reconnaît : `rendre` la
           * chaîne au lieu de la rendre telle quelle, et l'entrée reste en tête
           * jusqu'à ce qu'elle tienne. */
          sortie(): Promise<unknown> {
            return hote.importerDocument(octets.subarray(0, ecrit)).then(traduire)
          },
        }
      },
    },
  ] as Commande<never, unknown>[]
}
