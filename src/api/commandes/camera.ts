import { SCHEMAS, erreur, type Cadre, type Commande } from '../schema'
import { resoudreCadre } from '../cadre'
import type { ApiHote } from '../hote'
import type { Session } from './session'

/** La marge par défaut de `camera.cadrer`, en fraction de la largeur du cadre. */
const MARGE_DEFAUT = 0.05

/**
 * CADRER — la caméra et les repères.
 *
 * ⚠️ AUCUNE DE CES COMMANDES N'EST « MUTANTE » SAUF `reperes.creer` : déplacer
 * la vue ne change pas le document. C'est ce que le sous-projet 2 lira pour
 * savoir qu'un cadrage ne demande aucune confirmation, et qu'un repère posé
 * en demande une.
 *
 * ⚠️ UN SEUL PILOTAGE DE CAMÉRA. Les trois commandes qui déplacent la vue
 * passent par `hote.allerA`, c'est-à-dire par le voyage des repères, extrait
 * tel quel dans `main.ts` (leçon n°66 : deux pilotages pour une même règle
 * divergeraient — et celui-là porte le voyage à trois branches qui a soldé le
 * bug n°1 du gate, « je clique un repère et je perds le dessin »).
 */
export function commandesCamera(hote: ApiHote, session: Session): Commande<never, unknown>[] {
  return [
    {
      nom: 'camera.pose', mutante: false,
      entree: SCHEMAS['camera.pose']!.entree,
      description: SCHEMAS['camera.pose']!.description,
      executer: () => hote.poseCourante(),
    },
    {
      nom: 'camera.allerRepere', mutante: false,
      entree: SCHEMAS['camera.allerRepere']!.entree,
      description: SCHEMAS['camera.allerRepere']!.description,
      executer: (e: { id: number; instantane?: boolean }) => {
        const r = hote.repereParId(e.id)
        /**
         * `inconnu` ET NON `entree-invalide` : un identifiant bien formé qui ne
         * désigne rien s'apprend en relisant `reperes.lister`, pas en relisant
         * le schéma. C'est la distinction que `cadre.ts` fait déjà pour le
         * cadre de repère, et elle vaut ici mot pour mot.
         */
        if (r === null) throw erreur('inconnu', `aucun repère ${e.id}`)
        const instantane = e.instantane ?? true
        const parti = hote.allerA(
          { x: r.x, y: r.y, zoom: r.zoom, angle: r.angle, ...(r.nd === undefined ? {} : { nd: r.nd }) },
          instantane,
        )
        /**
         * ⚠️ UN VOYAGE QUI N'A PAS EU LIEU NE S'ANNONCE PAS COMME UN SUCCÈS.
         * Le repère existe, mais son NŒUD peut être absent de ce document — un
         * `.encre` importé sans son étage. L'hôte s'abstient alors (il le dit
         * par un toast à l'utilisateur) ; sans ce garde, la commande rendait la
         * pose VISÉE et `enCoursDAtteinte: true` pour une caméra qui n'avait pas
         * bougé d'un bit.
         *
         * `inconnu` et non `entree-invalide`, exactement comme `resoudreCadre`
         * pour un cadre de repère : ce n'est pas l'entrée qui est mal formée,
         * c'est ce qu'elle DÉSIGNE qui manque au document.
         */
        if (!parti) {
          throw erreur('inconnu',
            `le repère ${e.id} vit dans le nœud ${r.nd}, inconnu de ce document — la caméra n’a pas bougé`)
        }
        /**
         * ⚠️ LA POSE **VISÉE** QUAND ÇA GLISSE, JAMAIS CELLE D'AVANT LE VOYAGE.
         * Un voyage non instantané n'écrit que les cibles : l'interpolation du
         * ticker fait le trajet sur plusieurs frames, et `poseCourante()`
         * rendrait ici la pose de DÉPART en la présentant comme le résultat de
         * la commande (leçon n°78 — un chiffre faux est invérifiable, donc
         * pire qu'absent). On rend donc où la caméra VA, et `enCoursDAtteinte`
         * dit qu'elle n'y est pas encore. Aucune attente, aucun refus : le
         * modèle qui veut la pose atteinte rappelle `camera.pose`.
         */
        return { ...(instantane ? hote.poseCourante() : hote.poseVisee()), enCoursDAtteinte: !instantane }
      },
    },
    {
      nom: 'camera.cadrer', mutante: false,
      entree: SCHEMAS['camera.cadrer']!.entree,
      description: SCHEMAS['camera.cadrer']!.description,
      executer: (e: { cadre?: Cadre; marge?: number }) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        // La marge est une FRACTION DE LA LARGEUR DU CADRE, donc une longueur
        // du monde de `nd` une fois multipliée par `wm` — jamais des pixels
        // d'écran (leçon n°50 ; `Camera.fitTo`, lui, prend des px et n'est pas
        // ce qu'on appelle ici).
        const m = (e.marge ?? MARGE_DEFAUT) * r.wm
        const bouge = hote.cadrerRectangle(
          { x0: r.xm - m, y0: r.ym - m, x1: r.xm + r.wm + m, y1: r.ym + r.hm + m },
          r.nd, r.a,
        )
        /**
         * ⚠️ DEUX CAUSES, DEUX CODES — et aucun cas de banc, parce qu'aucune
         * des deux ne peut TOMBER aujourd'hui : `resoudreCadre` valide le nœud
         * avant (`cadre.ts`, pour la boîte comme pour le repère), et la borne
         * `w ≥ 1e-300` du schéma garde le quotient `viewW / w` fini. Un cas qui
         * ne peut pas échouer ne prouve rien ; ce commentaire dit pourquoi il
         * n'y en a pas, et le discriminant existe pour que le jour où l'une des
         * deux gardes amont bouge, le message reste VRAI au lieu de nommer la
         * mauvaise cause.
         */
        if (bouge === 'zoom-inutilisable') {
          throw erreur('budget',
            `cadre : ce rectangle (${r.wm} × ${r.hm} unités monde) ne donne pas de zoom de cadrage ` +
            'utilisable — la caméra n’a pas bougé. Élargis le cadre.')
        }
        if (bouge === 'noeud-inconnu') {
          throw erreur('inconnu',
            `cadre : le nœud ${r.nd} est inconnu de ce document — la caméra n’a pas bougé`)
        }
        return hote.poseCourante()
      },
    },
    {
      nom: 'camera.zoomer', mutante: false,
      entree: SCHEMAS['camera.zoomer']!.entree,
      description: SCHEMAS['camera.zoomer']!.description,
      executer: (e: { facteur: number }) => {
        hote.zoomer(e.facteur)
        return hote.poseCourante()
      },
    },
    {
      nom: 'reperes.lister', mutante: false,
      entree: SCHEMAS['reperes.lister']!.entree,
      description: SCHEMAS['reperes.lister']!.description,
      executer: () => ({ reperes: hote.reperes() }),
    },
    {
      nom: 'reperes.creer', mutante: true,
      entree: SCHEMAS['reperes.creer']!.entree,
      description: SCHEMAS['reperes.creer']!.description,
      /**
       * ⚠️ PAS D'`opId`, et c'est délibéré. Les commandes de dessin en rendent
       * un parce qu'elles poussent une op dans l'historique ; un repère ne
       * passe pas par l'historique (⌘Z ne défait pas un repère, il défait de
       * l'encre). Rendre ici l'identifiant du repère sous le nom `opId`
       * donnerait au modèle une clé d'annulation qui ne désigne rien — pire
       * qu'absente.
       */
      executer: (e: { nom?: string }) => {
        const r = hote.creerRepere(e.nom)
        /**
         * ⚠️ DEUX CAUSES AU `null`, ET ELLES N'ONT PAS LE MÊME CODE.
         * `ajouterRepere` refuse quand un geste est en cours (l'appelant
         * réessaie : `verrou`) ET quand le panneau des repères n'a pas d'hôte
         * (rien à réessayer, c'est un défaut de montage : `interne`). Un seul
         * message disant « un geste est PEUT-ÊTRE en cours » couvrait la
         * première et devinait la seconde — et « peut-être » n'est pas une
         * information (leçon n°78). La question se pose à la porte que la
         * façade a déjà, `gesteEnCours`, dans la même tâche : la réponse est
         * donc celle du refus qu'on vient de recevoir, pas une supposition.
         */
        if (r === null) {
          throw hote.gesteEnCours()
            ? erreur('verrou', 'Termine le geste avant de poser un repère')
            : erreur('interne', 'le panneau des repères n’est pas monté — le repère n’a pas pu être posé')
        }
        return r
      },
    },
  ] as Commande<never, unknown>[]
}
