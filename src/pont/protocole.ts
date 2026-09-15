/**
 * LE PROTOCOLE DU PONT — écrit ICI, et miroité en JS dans `serveur/pont.js`.
 *
 * ⚠️ IL Y A DEUX COPIES DE CES NOMBRES, et c'est assumé : `serveur/` est un
 * paquet Node séparé qui ne compile pas le TypeScript de l'app, et lui faire
 * importer `src/` reviendrait à lui donner une dépendance sur le bundle. Ce
 * qui les tient d'accord n'est donc pas le compilateur, c'est le banc : le cas
 * « le plafond des deux côtés est le même » de `banc-mcp.mjs` lit les deux
 * fichiers et compare les nombres. Une copie non vérifiée serait la leçon
 * n°66 ; une copie vérifiée par un instrument est une frontière de paquet.
 */
export const PONT_VERSION = 1
export const PONT_PORT_DEFAUT = 7331
/** Plafond d'un message, dans les DEUX sens. Une capture de 2048 px encodée
 * en base64 pèse quelques mégaoctets ; 16 Mio les laisse passer largement et
 * ferment la porte à un message qui mangerait la mémoire de l'onglet. */
export const PONT_MESSAGE_MAX = 16 * 1024 * 1024
/** Délai au bout duquel un appel sans réponse est abandonné. Une capture
 * coûte quatre à cinq frames et peut refuser en `budget` plusieurs fois ;
 * un import de `.encre` est plus long encore. */
export const PONT_DELAI_MS = 60_000

export const PONT_FERMETURE = {
  jetonInvalide: 4001,
  ongletDejaConnecte: 4002,
  protocole: 4003,
  messageTropGros: 4004,
  coupeParUtilisateur: 4005,
  /**
   * L'ARRÊT DU SERVEUR — **UN CODE À LUI** (ruling C1). Le confondre avec
   * 4005 faisait qu'un onglet ne se reconnectait plus jamais après un
   * redémarrage du serveur MCP : il lisait « l'utilisateur a coupé » et
   * s'arrêtait pour de bon, alors que le jeton persistant existe précisément
   * pour qu'il revienne tout seul. Un geste de l'utilisateur est définitif,
   * un serveur qui s'arrête ne l'est pas.
   */
  serveurArrete: 4006,
} as const

/** Onglet → serveur, PREMIER message et rien d'autre avant lui. */
export interface MessageOnglet {
  v: 1
  type: 'onglet'
  version: string
  schemas: Record<string, unknown>
}

/**
 * Onglet → serveur, à l'appairage et à chaque `visibilitychange` (gate IA,
 * D.3.2 / D.4.1 / D.4.2). Un onglet MASQUÉ — en arrière-plan, ou sa fenêtre
 * entièrement recouverte — n'a plus de boucle de rendu, donc plus de file
 * drainée : le serveur refuse ses appels tout de suite au lieu d'attendre
 * `PONT_DELAI_MS`, et l'onglet refuse de son côté ceux qui l'atteindraient
 * quand même (ceinture, si ce message est en retard d'un aller-retour).
 */
export interface MessageVisibilite {
  v: 1
  type: 'visibilite'
  masque: boolean
}

/** Serveur → onglet. */
export type MessageServeur =
  | { v: 1; type: 'accepte' }
  | { v: 1; type: 'appel'; id: number; commande: string; entree: unknown }

/** Onglet → serveur, une fois accepté. */
export interface MessageReponse {
  v: 1
  id: number
  reponse: { ok: true; sortie: unknown } | { ok: false; erreur: { code: string; message: string; detail?: unknown } }
}
