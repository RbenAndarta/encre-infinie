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

/**
 * UNE CLÉ **PROPRE**, jamais héritée — et c'est un correctif de revue, pas une
 * précaution de style.
 *
 * `'constructor' in objet` vaut `true` sur n'importe quel objet, par
 * `Object.prototype`. La fermeture des schémas reposait sur `in` : une entrée
 * `{ rythme: 'instant', constructor: 5 }` franchissait donc la porte « clé
 * inconnue », n'était validée par rien (la boucle de validation n'itère que les
 * clés PROPRES du schéma), et disparaissait en silence de la sortie. Un modèle
 * qui se trompe doit lire le refus ; il lisait un succès amputé.
 *
 * Le même trou existait sur les profils de pression, où `'toString'` serait
 * devenu un profil nommé valide qui rend une fonction.
 */
function aClePropre(o: object, cle: string): boolean {
  return Object.prototype.hasOwnProperty.call(o, cle)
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
        if (!aClePropre(s.champs, cle)) {
          const connues = Object.keys(s.champs).join(', ')
          return refus(chemin ? `${chemin}.${cle}` : cle,
            `clé inconnue — les clés acceptées ici sont : ${connues || '(aucune)'}`)
        }
      }
      const out: Record<string, unknown> = {}
      for (const cle of s.requis) {
        // `aClePropre` AVANT la lecture : sans lui, un champ requis nommé
        // `toString` serait « présent » sur n'importe quelle entrée.
        if (!aClePropre(src, cle) || src[cle] === undefined) {
          return refus(chemin ? `${chemin}.${cle}` : cle, 'champ obligatoire absent')
        }
      }
      for (const [cle, sousSchema] of Object.entries(s.champs)) {
        if (!aClePropre(src, cle) || src[cle] === undefined) continue
        const r = valider(sousSchema, src[cle], chemin ? `${chemin}.${cle}` : cle)
        if (!r.ok) return r
        out[cle] = r.valeur
      }
      return { ok: true, valeur: out }
    }
    case 'union': {
      /**
       * LE REFUS D'UNE UNION DOIT DIRE POURQUOI CHAQUE FORME A ÉCHOUÉ.
       * « aucune des formes acceptées ne correspond » nommait l'union et
       * perdait le champ fautif : un cadre `{ type: 'boite', w: 0 }` ne
       * s'entendait pas dire que `cadre.w` doit être positif, alors que la
       * descente l'avait su. On garde les raisons des membres, dans l'ordre
       * des formes — c'est le seul message qui permette de corriger l'entrée
       * sans deviner.
       */
      const raisons: string[] = []
      for (const membre of s.de) {
        const r = valider(membre, v, chemin)
        if (r.ok) return r
        raisons.push(r.erreur.message)
      }
      return refus(chemin, `aucune des formes acceptées ne correspond — ${raisons.join(' ; ')}`)
    }
    case 'pression': {
      if (typeof v === 'number') {
        return v >= 0 && v <= 1 ? { ok: true, valeur: v } : refus(chemin, 'une pression est entre 0 et 1')
      }
      if (typeof v === 'string') {
        return aClePropre(PROFILS_NOMMES, v)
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
    case 'point': {
      if (!Array.isArray(v)) return refus(chemin, 'un point [x, y] ou [x, y, p] est attendu')
      if (v.length < 2 || v.length > 3) {
        return refus(chemin, `un point a 2 ou 3 nombres (reçu ${v.length})`)
      }
      const x: unknown = v[0]
      const y: unknown = v[1]
      if (typeof x !== 'number' || !Number.isFinite(x)) return refus(`${chemin}[0]`, 'un nombre fini est attendu')
      if (typeof y !== 'number' || !Number.isFinite(y)) return refus(`${chemin}[1]`, 'un nombre fini est attendu')
      if (v.length === 2) return { ok: true, valeur: [x, y] }
      const p: unknown = v[2]
      if (typeof p !== 'number' || !Number.isFinite(p)) return refus(`${chemin}[2]`, 'un nombre fini est attendu')
      // LA MÊME BORNE QUE `pression`, et c'est tout l'objet de ce cas : les deux
      // portes de la façade écrivent dans le même canal de largeur.
      if (p < 0 || p > 1) return refus(`${chemin}[2]`, `une pression est entre 0 et 1 (reçu ${p})`)
      return { ok: true, valeur: [x, y, p] }
    }
  }
}
