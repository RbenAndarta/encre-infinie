/**
 * L'EMPREINTE D'UN ORIGINAL D'IMAGE (calque-image, T1) — SHA-256 de ses octets
 * d'origine, en hexadécimal minuscule. C'est la CLEF du magasin `images` et ce
 * que le lecteur `.encre` recalcule pour dire une image « manquante » : une seule
 * écriture pour les deux, sinon le magasin rangerait sous une clef que le lecteur
 * ne retrouverait pas (n°66).
 *
 * Module SANS moteur (ni Pixi, ni IndexedDB) : `encre.ts` l'importe sans rien
 * devoir au reste. Hors chemin chaud par construction — on hache UN fichier, à
 * son import ou à la relecture d'un `.encre`, jamais le document dans la boucle de
 * dessin. `crypto.subtle` n'existe que sur une adresse SÛRE (https, localhost) :
 * l'appelant le vérifie et le DIT.
 */

/** La forme d'une empreinte bien écrite (64 chiffres hexadécimaux minuscules). */
export const FORME_EMPREINTE = /^[0-9a-f]{64}$/

/** `crypto.subtle` est-il là ? Faux hors d'une adresse sûre. */
export function empreinteDisponible(): boolean {
  return typeof crypto !== 'undefined' && crypto.subtle !== undefined
}

export async function empreinteOctets(octets: ArrayBuffer | Uint8Array): Promise<string> {
  // Une VUE (`subarray` du `.encre` relu) se hache sur ses seuls octets — le
  // `buffer` sous-jacent n'est jamais partagé (`SharedArrayBuffer`) ici.
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', octets as BufferSource))
  let s = ''
  for (const o of h) s += o.toString(16).padStart(2, '0')
  return s
}
