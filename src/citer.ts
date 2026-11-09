/**
 * A67 — CE QU'UN FICHIER DIT, BORNÉ AVANT D'ÊTRE RÉPÉTÉ OU RANGÉ.
 *
 * Un `.encre` est un fichier PARTAGEABLE, et `fichiers.importer` (MCP) l'ouvre à
 * distance : chaque chaîne qu'il porte est une entrée hostile possible. Mesuré
 * (garde L2a-bis) : un `format` ou une empreinte de 31 M caractères recopiés dans
 * un toast gelaient 3,5 à 4,2 s ; un nom de calque de 30 Mo rangé tel quel gelait
 * 3,1 s CHAQUE ouverture du panneau Calques, pour toujours.
 *
 * Deux règles, une par usage :
 *  - CITER (un message, un avertissement) : au plus quelques dizaines de
 *    caractères, et la longueur dite au-delà — on montre la valeur, on ne la
 *    recopie pas ;
 *  - RANGER (un nom qui vivra dans le document) : tronqué à `NOM_MAX`, assez long
 *    pour tout nom honnête (un nom de fichier fait au plus 255 caractères), et la
 *    troncature est DITE par l'appelant.
 *
 * Module FEUILLE : aucune dépendance, utilisable du lecteur `.encre` comme de
 * `main.ts`.
 */

/** Longueur d'une citation dans un message (caractères). */
export const CITATION_MAX = 40

/** Longueur d'un nom RANGÉ depuis un fichier (calque, groupe, image). */
export const NOM_MAX = 256

/** Longueur d'un message d'import, et nombre de messages gardés. */
export const MESSAGE_MAX = 300
export const MESSAGES_MAX = 30

/** CONTRE-PREUVE de banc (`banc:encre-hostile`, `__encre.citerSabotage`) : les
 * trois bornes éteintes — l'importeur d'avant A67. */
export const sabotageCiter = { sansBorne: false }

/**
 * LES `max` PREMIÈRES UNITÉS UTF-16 de `s`, sans jamais laisser une DEMI-PAIRE :
 * couper un émoji (deux unités) au milieu laisserait une surrogate haute seule,
 * que l'affichage rend en U+FFFD et que l'encodage UTF-8 du `.encre` réécrit en
 * octets de remplacement (garde A67).
 */
export function couper(s: string, max: number): string {
  if (s.length <= max) return s
  const c = s.charCodeAt(max - 1)
  return c >= 0xd800 && c <= 0xdbff ? s.slice(0, max - 1) : s.slice(0, max)
}

/** Une valeur venue d'un fichier, citée : chaîne tronquée (longueur dite),
 * nombre tel quel, objet ou tableau DÉCRIT sans être sérialisé (le sérialiser
 * coûterait sa taille entière). */
export function citer(v: unknown, max = CITATION_MAX): string {
  if (sabotageCiter.sansBorne) return typeof v === 'string' ? v : JSON.stringify(v) ?? String(v)
  if (v === null) return 'null'
  if (Array.isArray(v)) return `[tableau de ${v.length}]`
  if (typeof v === 'object') return '[objet]'
  const s = typeof v === 'string' ? v : String(v)
  if (s.length <= max) return s.replace(/[\r\n\t]/g, ' ')
  return `${couper(s, max).replace(/[\r\n\t]/g, ' ')}… (${s.length.toLocaleString('fr-FR')} caractères)`
}

/** Un nom RANGÉ : `null` s'il tient tel quel (rien à dire), sinon la version
 * tronquée — à l'appelant de le noter. */
export function nomBorne(s: string, max = NOM_MAX): string | null {
  return s.length <= max || sabotageCiter.sansBorne ? null : couper(s, max)
}

/** Une liste de messages bornée : `MESSAGES_MAX` messages d'au plus
 * `MESSAGE_MAX` caractères, et le compte de ce qui est omis. */
export function bornerMessages(liste: readonly string[]): string[] {
  if (sabotageCiter.sansBorne) return [...liste]
  const out = liste.slice(0, MESSAGES_MAX).map((m) => (m.length <= MESSAGE_MAX ? m : `${couper(m, MESSAGE_MAX)}…`))
  if (liste.length > MESSAGES_MAX) out.push(`… et ${(liste.length - MESSAGES_MAX).toLocaleString('fr-FR')} autre(s) avertissement(s) omis`)
  return out
}
