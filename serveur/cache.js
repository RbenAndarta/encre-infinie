// @ts-check
/**
 * LE CACHE DES SCHÉMAS — CE QUE LE SERVEUR SE RAPPELLE DE L'APPLICATION.
 *
 * ⚠️ **UN CLIENT MCP LISTE LES OUTILS AU DÉMARRAGE DE SA SESSION**, c'est-à-dire
 * avant que qui que ce soit ait ouvert un onglet. Sans mémoire d'une session à
 * l'autre, Claude Code ne verrait que les deux outils du pont au moment exact où
 * il se fait une idée de ce que ce serveur sait faire, et il faudrait relancer
 * la session après chaque appairage.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { pourLeJournal, VERSION_MAX_CARACTERES } from './pont.js'

/** Le cache local des schémas — LOCAL à cette machine, jamais versionné (`.gitignore`). */
export const FICHIER_CACHE = '.encre-mcp-schemas.json'

/**
 * ⚠️ **IL NE CONTIENT JAMAIS LE JETON**, et rien ici ne peut l'y mettre : on
 * n'écrit que `version` et `schemas`, tous deux venus de l'onglet. C'est la même
 * règle que le journal et que `stdout` (ruling C7) — un secret recopié dans un
 * fichier que personne ne relit est un secret perdu.
 *
 * ⚠️ **CE QUE LA VERSION FAIT ICI, ET CE QU'ELLE N'Y FAIT PAS.** Le fichier est
 * DATÉ par la version de façade de l'onglet qui l'a écrit, et il est remplacé à
 * chaque appairage : il ne peut donc jamais décrire une façade plus vieille que
 * le dernier onglet vu. Mais **cette fonction ne compare la version à rien**, et
 * il faut le dire au lieu de le laisser croire : sans onglet, ce serveur n'a
 * AUCUNE version de référence — il ne charge pas `src/`, et y inscrire un
 * numéro en dur créerait une seconde source de vérité qui dériverait en
 * silence. La comparaison a donc lieu là où une référence existe, à l'ARRIVÉE
 * d'un onglet (`serveur/mcp.js`), et ce qui se contrôle ici est la FORME : une
 * version doit être une chaîne non vide et bornée, sans quoi elle n'a pas été
 * écrite par nous et le fichier entier est suspect.
 *
 * ⚠️ **ET CHAQUE REFUS SE JOURNALISE, UNE FOIS.** Huit formes de fichier abîmé
 * étaient rejetées en silence : Reda voyait deux outils au lieu de quarante-huit
 * sans un mot sur `stderr` pour lui dire de supprimer le fichier. Un refus muet
 * n'est pas une protection, c'est une panne déguisée.
 *
 * @param {string} racine
 * @param {(msg: string) => void} [journal]
 * @returns {{ version: string, schemas: Record<string, any> } | null}
 */
export function lireCache(racine, journal = () => {}) {
  const chemin = join(racine, FICHIER_CACHE)
  // L'ABSENCE N'EST PAS UN DÉFAUT : c'est l'état d'un serveur qui n'a encore
  // jamais vu d'onglet. Elle ne se journalise pas.
  if (!existsSync(chemin)) return null
  let brut
  try {
    brut = JSON.parse(readFileSync(chemin, 'utf8'))
  } catch (e) {
    /**
     * ⚠️ **UN CACHE ILLISIBLE N'EST PAS UNE PANNE : C'EST UN CACHE ABSENT.**
     * Ce fichier est une commodité, jamais une source de vérité — l'onglet reste
     * la seule. Jeter ici tuerait le serveur MCP au démarrage pour un fichier
     * qu'un `rm` répare, et le client verrait son serveur disparaître sans
     * message lisible. Mais on le DIT, borné : `String(e)` porte le contenu du
     * fichier dans le message d'erreur de `JSON.parse`.
     */
    journal(`cache de schémas illisible, ignoré (${FICHIER_CACHE}) : ${pourLeJournal(String(e))}`)
    return null
  }
  if (typeof brut?.version !== 'string') {
    journal(`cache de schémas sans version utilisable, ignoré : ${pourLeJournal(brut?.version)}`)
    return null
  }
  if (brut.version === '' || brut.version.length > VERSION_MAX_CARACTERES) {
    journal(
      `cache de schémas à la version hors bornes (1 à ${VERSION_MAX_CARACTERES} caractères), ` +
      `ignoré : ${pourLeJournal(brut.version)}`,
    )
    return null
  }
  if (typeof brut.schemas !== 'object' || brut.schemas === null || Array.isArray(brut.schemas)) {
    journal(`cache de schémas dont les schémas ne sont pas un objet, ignoré : ${pourLeJournal(brut.schemas)}`)
    return null
  }
  return { version: brut.version, schemas: brut.schemas }
}

/**
 * ⚠️ **ÉCRITURE ATOMIQUE — FICHIER TEMPORAIRE PUIS `renameSync`.** Un
 * `writeFileSync` direct tronque la cible AVANT d'écrire : un serveur tué à cet
 * instant précis — et il l'est à chaque fin de session de Claude Code — laissait
 * un JSON coupé en deux que le démarrage suivant rejetterait. `rename` est
 * atomique sur le même système de fichiers : le lecteur voit l'ancien fichier ou
 * le nouveau, jamais un demi.
 *
 * ⚠️ **ET L'ÉCHEC SE JOURNALISE, COMME LES REFUS DE LECTURE.** Le `catch` était
 * VIDE, et le symptôme est exactement celui que la lecture a corrigé : sur un
 * dossier en lecture seule ou un disque plein, Reda voit deux outils au lieu de
 * quarante-huit à CHAQUE démarrage à froid, pour toujours, sans un mot sur
 * `stderr`. Un refus muet n'est pas une protection, c'est une panne déguisée —
 * et deux chemins vers le même fichier ne peuvent pas avoir deux règles.
 *
 * On journalise, et on continue : un cache qu'on ne peut pas écrire ne doit pas
 * empêcher le serveur de servir. On perd la liste au prochain démarrage, rien
 * de plus, et on sait désormais pourquoi.
 *
 * @param {string} racine
 * @param {string} version
 * @param {Record<string, any>} schemas
 * @param {(msg: string) => void} [journal]
 */
export function ecrireCache(racine, version, schemas, journal = () => {}) {
  const chemin = join(racine, FICHIER_CACHE)
  const provisoire = `${chemin}.tmp`
  try {
    writeFileSync(provisoire, `${JSON.stringify({ version, schemas }, null, 2)}\n`)
    renameSync(provisoire, chemin)
  } catch (e) {
    /**
     * ⚠️ **LES DEUX MEMBRES PASSENT PAR `pourLeJournal`, Y COMPRIS LE CHEMIN.**
     * Le message d'erreur le portait déjà borné ; le chemin, lui, était
     * interpolé NU — or il vient de `ENCRE_CACHE_DIR`, c'est-à-dire de
     * l'environnement, la seule surface non validée de ce sous-projet. Un
     * dossier de 3 000 caractères écrivait 3 164 caractères sur `stderr` à
     * chaque appairage. Le fichier reste NOMMÉ, pour que la ligne soit
     * actionnable : c'est celui-là qu'il faut débloquer.
     */
    journal(`cache de schémas non écrit (${pourLeJournal(chemin)}) : ${pourLeJournal(String(e))}`)
  }
}
