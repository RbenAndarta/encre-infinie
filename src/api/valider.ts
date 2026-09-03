import { erreur, type ApiErreur, type Schema } from './schema'

/**
 * VALIDATION MAISON, SCHÉMAS FERMÉS.
 *
 * Pas de dépendance : un validateur JSON Schema tiers pèserait plus lourd que
 * tout ce sous-projet et n'aurait rien de mieux à dire. Ce qui compte ici,
 * c'est le MESSAGE — un modèle qui se trompe de clé doit lire laquelle et où,
 * pas « invalid input ».
 *
 * Le chemin du champ fautif est construit à la descente, et il est le seul
 * détail que le message porte en plus de la règle violée.
 */

/** Le raccourci nommé du profil de pression, et le seul. */
export const PROFILS_NOMMES: Readonly<Record<string, ReadonlyArray<readonly [number, number]>>> = {
  'fin>plein>fin': [[0, 0.3], [0.5, 1], [1, 0.3]],
  'plein>fin': [[0, 1], [1, 0.3]],
  'fin>plein': [[0, 0.3], [1, 1]],
}

export type Verdict = { ok: true; valeur: unknown } | { ok: false; erreur: ApiErreur }

function refus(chemin: string, quoi: string): Verdict {
  return { ok: false, erreur: erreur('entree-invalide', `${chemin || 'entrée'} : ${quoi}`) }
}

export function valider(s: Schema, v: unknown, chemin = ''): Verdict {
  switch (s.t) {
    case 'nombre': {
      if (typeof v !== 'number' || !Number.isFinite(v)) return refus(chemin, 'un nombre fini est attendu')
      if (s.entier === true && !Number.isInteger(v)) return refus(chemin, 'un entier est attendu')
      if (s.min !== undefined && v < s.min) return refus(chemin, `au moins ${s.min} (reçu ${v})`)
      if (s.max !== undefined && v > s.max) return refus(chemin, `au plus ${s.max} (reçu ${v})`)
      return { ok: true, valeur: v }
    }
    case 'texte': {
      if (typeof v !== 'string') return refus(chemin, 'un texte est attendu')
      if (s.max !== undefined && v.length > s.max) return refus(chemin, `au plus ${s.max} caractères (reçu ${v.length})`)
      if (s.motif !== undefined && !new RegExp(s.motif).test(v)) return refus(chemin, `ne correspond pas à ${s.motif}`)
      return { ok: true, valeur: v }
    }
    case 'booleen':
      return typeof v === 'boolean' ? { ok: true, valeur: v } : refus(chemin, 'un booléen est attendu')
    case 'enum':
      return typeof v === 'string' && s.valeurs.includes(v)
        ? { ok: true, valeur: v }
        : refus(chemin, `l’une de ces valeurs : ${s.valeurs.join(', ')} (reçu ${JSON.stringify(v)})`)
    case 'liste': {
      if (!Array.isArray(v)) return refus(chemin, 'une liste est attendue')
      if (s.min !== undefined && v.length < s.min) return refus(chemin, `au moins ${s.min} élément(s) (reçu ${v.length})`)
      if (s.max !== undefined && v.length > s.max) return refus(chemin, `au plus ${s.max} élément(s) (reçu ${v.length})`)
      const out: unknown[] = []
      for (let i = 0; i < v.length; i++) {
        const r = valider(s.de, v[i], `${chemin}[${i}]`)
        if (!r.ok) return r
        out.push(r.valeur)
      }
      return { ok: true, valeur: out }
    }
    case 'objet': {
      if (typeof v !== 'object' || v === null || Array.isArray(v)) return refus(chemin, 'un objet est attendu')
      const src = v as Record<string, unknown>
      // FERMÉ : la clé inconnue est nommée, et les clés connues sont listées.
      for (const cle of Object.keys(src)) {
        if (!(cle in s.champs)) {
          const connues = Object.keys(s.champs).join(', ')
          return refus(chemin ? `${chemin}.${cle}` : cle,
            `clé inconnue — les clés acceptées ici sont : ${connues || '(aucune)'}`)
        }
      }
      const out: Record<string, unknown> = {}
      for (const cle of s.requis) {
        if (src[cle] === undefined) return refus(chemin ? `${chemin}.${cle}` : cle, 'champ obligatoire absent')
      }
      for (const [cle, sousSchema] of Object.entries(s.champs)) {
        if (src[cle] === undefined) continue
        const r = valider(sousSchema, src[cle], chemin ? `${chemin}.${cle}` : cle)
        if (!r.ok) return r
        out[cle] = r.valeur
      }
      return { ok: true, valeur: out }
    }
    case 'union': {
      for (const membre of s.de) {
        const r = valider(membre, v, chemin)
        if (r.ok) return r
      }
      return refus(chemin, 'aucune des formes acceptées ne correspond')
    }
    case 'pression': {
      if (typeof v === 'number') {
        return v >= 0 && v <= 1 ? { ok: true, valeur: v } : refus(chemin, 'une pression est entre 0 et 1')
      }
      if (typeof v === 'string') {
        return v in PROFILS_NOMMES
          ? { ok: true, valeur: v }
          : refus(chemin, `profil nommé inconnu — connus : ${Object.keys(PROFILS_NOMMES).join(', ')}`)
      }
      if (!Array.isArray(v)) return refus(chemin, 'un nombre, un profil nommé ou une liste de paires [t, p]')
      let tPrec = -1
      for (let i = 0; i < v.length; i++) {
        const paire: unknown = v[i]
        if (!Array.isArray(paire) || paire.length !== 2) return refus(`${chemin}[${i}]`, 'une paire [t, p] est attendue')
        const [t, p] = paire as [unknown, unknown]
        if (typeof t !== 'number' || typeof p !== 'number' || !Number.isFinite(t) || !Number.isFinite(p)) {
          return refus(`${chemin}[${i}]`, 'deux nombres finis sont attendus')
        }
        if (t < 0 || t > 1) return refus(`${chemin}[${i}][0]`, 't est entre 0 et 1')
        if (p < 0 || p > 1) return refus(`${chemin}[${i}][1]`, 'p est entre 0 et 1')
        if (t <= tPrec) return refus(`${chemin}[${i}][0]`, 't doit croître strictement le long du chemin')
        tPrec = t
      }
      return v.length >= 1 ? { ok: true, valeur: v } : refus(chemin, 'au moins une paire [t, p]')
    }
  }
}
