/**
 * L'ÉCHELLE COMME ON LA LIT (bloc 7, T5 — vocabulaire).
 *
 * Une seule écriture du « ×3,0·10⁸ » pour toute l'interface : la pilule de vue
 * (`texteVueHud`), la rangée d'un repère et les butées de zoom l'écrivaient
 * chacune à sa façon — « ×298896681 » brut dans les Repères, « 10^12 » dans
 * les toasts. Deux écritures de la même grandeur finissent par diverger : la
 * notation à exposant vit ici, une fois.
 *
 * Tout part du log₁₀ : à 10^400 le zoom n'est plus un nombre fini, son
 * logarithme si (la pilule ne forme jamais `2 ** log2` hors de la plage où il
 * est petit).
 */

/** Chiffres en exposant — l'exposant est un ENTIER calculé, jamais un `10^N` en dur. */
const EXPOSANTS = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const ENTIER_FR = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

export function exposant(n: number): string {
  const s = String(Math.abs(n))
  let out = n < 0 ? '⁻' : ''
  for (let i = 0; i < s.length; i++) out += EXPOSANTS[s.charCodeAt(i) - 48]
  return out
}

/** « 3,0·10⁸ » depuis le log₁₀ : mantisse à une décimale, l'arrondi qui
 * atteint 10 remonte l'exposant (9,96·10⁸ s'écrit 1,0·10⁹, pas 10,0·10⁸). */
export function notationExposant(l10: number): string {
  let n = Math.floor(l10)
  let m = Math.round(10 ** (l10 - n) * 10) / 10
  if (m >= 10) {
    m = 1
    n++
  }
  return `${m.toFixed(1).replace('.', ',')}·10${exposant(n)}`
}

/** Une échelle (zoom d'un repère, butée de zoom) : en clair de ×0,01 à
 * ×10 000, à exposant au-delà et en deçà — les seuils de la pilule de vue. */
export function texteEchelle(z: number): string {
  if (!Number.isFinite(z)) return '×∞'
  if (z <= 0) return '×0'
  const l10 = Math.log10(z)
  if (l10 >= 4 || l10 < -2) return `×${notationExposant(l10)}`
  if (z >= 100) return `×${ENTIER_FR.format(z)}`
  return `×${(z >= 1 ? z.toFixed(1) : z.toPrecision(2)).replace('.', ',')}`
}
