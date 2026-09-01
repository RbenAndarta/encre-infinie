/**
 * UN CURSEUR N'EST PAS UN CHAMP DE SAISIE (KO V9, campagne de finalisation).
 *
 * Deux questions vivaient jusqu'ici dans UN prédicat recopié en ligne dans
 * quatre gestionnaires de touches (main.ts, tools.ts, palette.ts, texte.ts) —
 * et la plus grossière l'emportait :
 *
 * 1. « la cible ÉCRIT-elle du texte ? » — un renommage de calque, le champ
 *    hexadécimal : elle garde TOUTES ses touches, Échap, lettres, ⌘Z compris.
 *    C'est `dansUnChamp`, et il ne compte que `textarea`, `select`,
 *    `contenteditable` et les `input` de SAISIE (texte, nombre, date…) ;
 * 2. « la cible se PILOTE-t-elle aux flèches ? » — un `input[type=range]`
 *    (les curseurs Taille/Opacité de la sidebar), une case, un radio : les
 *    flèches lui appartiennent, mais Échap, `f`, `e`, `1`, ⌘Z, Suppr sont des
 *    touches d'ÉTAT que rien n'oblige à lui donner. C'est `capteLesFleches`.
 *
 * Avant : toucher un curseur de la sidebar à la souris neutralisait TOUS les
 * raccourcis jusqu'au prochain clic ailleurs — sous un ajustement ouvert,
 * Échap ne faisait rien alors que la barre annonce « Échap = annuler ».
 *
 * UN SEUL module, importé par les quatre gestionnaires : une garde recopiée
 * quatre fois se corrige une fois sur quatre (garde du 2026-09-02). Aucune
 * dépendance : ce fichier ne peut créer de cycle.
 */

/** Types d'`input` qui NE saisissent PAS de texte : ils n'ont rien à faire des
 * touches d'état, et aucun n'utilise Échap. */
const INPUTS_SANS_SAISIE = new Set([
  'range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file', 'image',
])

export function dansUnChamp(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null
  if (t === null) return false
  if (t.isContentEditable) return true
  if (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return true
  if (t.tagName !== 'INPUT') return false
  // `type` rend toujours une chaîne (« text » par défaut) sur un HTMLInputElement.
  return !INPUTS_SANS_SAISIE.has((t as HTMLInputElement).type.toLowerCase())
}

/** Les flèches, elles, appartiennent AUSSI aux contrôles qui s'ajustent avec :
 * le nudge de sélection ne doit pas doubler le déplacement d'un curseur. */
export function capteLesFleches(e: KeyboardEvent): boolean {
  if (dansUnChamp(e)) return true
  const t = e.target as HTMLElement | null
  if (t === null || t.tagName !== 'INPUT') return false
  const type = (t as HTMLInputElement).type.toLowerCase()
  return type === 'range' || type === 'radio' || type === 'checkbox'
}
