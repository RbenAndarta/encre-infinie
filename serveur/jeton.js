// @ts-check
import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
// Le port par défaut vit dans `pont.js` et NULLE PART AILLEURS (ruling C14).
import { PONT_PORT_DEFAUT } from './pont.js'

/** Le fichier local du jeton — jamais committé (voir `.gitignore`). */
export const FICHIER_JETON = '.encre-mcp.json'

/**
 * LES DROITS EXIGÉS DU FICHIER : `0600`, lisible du seul utilisateur qui l'a
 * créé. Un secret sur disque dont personne ne mesure les droits est un secret
 * sur parole.
 */
export const DROITS_JETON = 0o600

/**
 * LA FORME D'UN JETON VALIDE, ET C'EST L'ALPHABET QU'ON GÉNÈRE VRAIMENT :
 * `randomBytes(16).toString('hex')`, soit 32 caractères hexadécimaux minuscules
 * (128 bits). Une simple longueur `>= 32` acceptait un fichier bricolé à la
 * main portant 32 « x » — mesuré — et le serveur s'appuyait alors sur un secret
 * qui n'en est pas un. Le `{32,}` laisse passer un jeton plus long qu'une
 * version future produirait, jamais un plus court.
 */
const FORME_JETON = /^[0-9a-f]{32,}$/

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
      if (typeof brut.jeton === 'string' && FORME_JETON.test(brut.jeton)) {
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
        return { jeton: brut.jeton, port: Number(brut.port) || PONT_PORT_DEFAUT, chemin, neuf: false }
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
  const port = Number(process.env.ENCRE_PONT_PORT) || PONT_PORT_DEFAUT
  writeFileSync(chemin, `${JSON.stringify({ jeton, port }, null, 2)}\n`, { mode: DROITS_JETON })
  // `writeFileSync` n'applique `mode` qu'à la CRÉATION : sur un fichier qui
  // existait déjà avec d'autres droits, il ne changerait rien. On le pose donc
  // explicitement, dans les deux cas.
  chmodSync(chemin, DROITS_JETON)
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
