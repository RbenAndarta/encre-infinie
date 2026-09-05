// @ts-check
import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
// Le port par défaut vit dans `pont.js` et NULLE PART AILLEURS (ruling C14).
import { jetonValide, PONT_PORT_DEFAUT, portValide } from './pont.js'

/** Le fichier local du jeton — jamais committé (voir `.gitignore`). */
export const FICHIER_JETON = '.encre-mcp.json'

/**
 * LES DROITS EXIGÉS DU FICHIER : `0600`, lisible du seul utilisateur qui l'a
 * créé. Un secret sur disque dont personne ne mesure les droits est un secret
 * sur parole.
 */
export const DROITS_JETON = 0o600

/**
 * ⚠️ LA FORME D'UN JETON VALIDE VIT DÉSORMAIS DANS `pont.js`, ET C'EST UN
 * CORRECTIF : elle était contrôlée ICI et nulle part ailleurs, si bien que le
 * jeton venu de `ENCRE_JETON` échappait à la règle que le fichier subissait.
 * Une seule définition de « ce qu'est un secret valable », trois lecteurs
 * (ce fichier, `serveur/mcp.js`, le pont lui-même). Ce qu'elle refuse et
 * pourquoi : voir `jetonValide`.
 */

/**
 * ÉCRIT LE FICHIER, ET POSE SES DROITS.
 *
 * ⚠️ `writeFileSync` n'applique `mode` qu'à la CRÉATION : sur un fichier qui
 * existait déjà avec d'autres droits, il ne changerait rien. Le `chmod` qui
 * suit n'est donc pas une redondance — c'est lui qui agit sur le chemin de
 * réparation, où le fichier existe forcément.
 *
 * @param {string} chemin @param {string} jeton @param {number} port
 */
function ecrire(chemin, jeton, port) {
  writeFileSync(chemin, `${JSON.stringify({ jeton, port }, null, 2)}\n`, { mode: DROITS_JETON })
  chmodSync(chemin, DROITS_JETON)
}

/**
 * LE JETON PERSISTE, ET C'EST TOUT L'INTÉRÊT.
 *
 * Un jeton tiré à chaque démarrage obligerait Reda à rouvrir un lien
 * d'appairage à CHAQUE session de Claude Code — c'est-à-dire plusieurs fois
 * par jour, pour rien : le secret protège d'une page web tierce, pas du
 * temps qui passe. Ici, l'onglet ouvert hier garde son jeton en
 * `localStorage`, se reconnecte de lui-même quand le serveur revient, et
 * l'appairage n'est fait qu'une fois.
 *
 * Le fichier est en `0600` : lisible par le seul utilisateur qui l'a créé.
 *
 * @param {string} racine le dossier du dépôt
 * @param {(msg: string) => void} [journal] jamais `stdout` — le transport MCP
 *   y vit. Et jamais le jeton lui-même : ces messages parlent du FICHIER.
 * @returns {{ jeton: string, port: number, chemin: string, neuf: boolean }}
 */
export function lireOuCreerJeton(racine, journal = () => {}) {
  const chemin = join(racine, FICHIER_JETON)
  if (existsSync(chemin)) {
    try {
      const brut = JSON.parse(readFileSync(chemin, 'utf8'))
      if (jetonValide(brut.jeton)) {
        /**
         * ⚠️ **LES DROITS SE RÉPARENT À CHAQUE LECTURE, PAS SEULEMENT À LA
         * CRÉATION.** Le chemin de création posait `0600` et celui-ci ne
         * regardait rien : un fichier revenu d'une sauvegarde, copié par `cp`,
         * synchronisé par `rsync` ou écrit sous un umask large restait lisible
         * par tout compte de la machine — mesuré : posé en 0600 puis
         * `chmod 644`, la relecture rendait 644 sans un mot. On répare, et on
         * le DIT : un secret élargi en silence est pire qu'un secret élargi.
         */
        const trouves = statSync(chemin).mode & 0o777
        if ((trouves & ~DROITS_JETON) !== 0) {
          chmodSync(chemin, DROITS_JETON)
          journal(`droits du jeton resserrés : ${chemin} était en ` +
            `${trouves.toString(8).padStart(3, '0')}, remis en 600`)
        }
        /**
         * ⚠️ **UN PORT ABÎMÉ EST REMPLACÉ ET RÉÉCRIT, comme un jeton abîmé.**
         * `Number(brut.port) || PONT_PORT_DEFAUT` acceptait `99999`, `1.5` et
         * `-7` : `demarrerPont` jetait alors un `RangeError` SYNCHRONE au
         * sommet de `serveur/mcp.js`, hors de tout `try` — une pile Node sans
         * phrase, c'est-à-dire la panne muette que ce sous-projet s'interdit,
         * et exactement celle que le round précédent venait de supprimer pour
         * les variables d'environnement.
         *
         * On répare plutôt que de refuser, parce que c'est la politique déjà
         * choisie pour ce fichier : un jeton illisible est remplacé, un jeton
         * mal formé est remplacé, des droits trop larges sont resserrés. Un
         * réglage local abîmé se répare tout seul ; ce qui ne doit jamais se
         * réparer en silence, c'est un SECRET — d'où le journal, borné parce
         * que `brut.port` vient d'un fichier que nous n'écrivons pas seuls.
         */
        const portLu = Number(brut.port)
        if (portValide(portLu)) return { jeton: brut.jeton, port: portLu, chemin, neuf: false }
        const abime = JSON.stringify(brut.port)
        journal(`port illisible dans ${chemin} (${abime.length > 40 ? `${abime.slice(0, 40)}…` : abime}) ` +
          `— remis au défaut ${PONT_PORT_DEFAUT}`)
        ecrire(chemin, brut.jeton, PONT_PORT_DEFAUT)
        return { jeton: brut.jeton, port: PONT_PORT_DEFAUT, chemin, neuf: false }
      }
      // Un jeton présent mais MAL FORMÉ tombe dans le chemin de création
      // ci-dessous : mieux vaut un appairage à refaire qu'un faux secret.
    } catch {
      // Fichier illisible ou tronqué : on le REMPLACE plutôt que de mourir.
      // Un appairage cassé se répare en rouvrant un lien ; un serveur qui ne
      // démarre pas ne se répare qu'en lisant du code.
    }
  }
  const jeton = randomBytes(16).toString('hex')
  // La MÊME règle que partout ailleurs : un `ENCRE_PONT_PORT` absurde ne
  // s'écrit pas dans le fichier, il se rabat sur le défaut.
  const voulu = Number(process.env.ENCRE_PONT_PORT)
  const port = portValide(voulu) ? voulu : PONT_PORT_DEFAUT
  ecrire(chemin, jeton, port)
  return { jeton, port, chemin, neuf: true }
}

/**
 * L'URL À OUVRIR pour appairer un onglet. Le jeton voyage dans l'URL parce
 * que c'est le seul geste à UN temps : Reda colle le lien, la page range le
 * jeton et nettoie son adresse. Voir `src/pont/index.ts`.
 *
 * @param {{ jeton: string, port: number, portApp?: number }} o
 */
export function lienAppairage({ jeton, port, portApp = 5173 }) {
  return `http://localhost:${portApp}/?pont=1&jeton=${jeton}${port === PONT_PORT_DEFAUT ? '' : `&pontPort=${port}`}`
}
