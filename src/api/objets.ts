/**
 * LE REGISTRE DES OBJETS NOMMÉS.
 *
 * Un objet, c'est un NOM posé sur un `groupId` — le groupe de traits de la
 * vague 6 (T14), qui existe déjà, se persiste déjà par trait
 * (`SavedStroke.groupId`) et survit déjà à l'undo par l'op `group`. Le registre
 * n'ajoute donc qu'une table nom → groupe, rangée avec le document dans la
 * méta `objets`.
 *
 * C'est ce qui rend « agrandis le toit » possible sans redessiner : le modèle
 * nomme une fois, retouche ensuite.
 *
 * Le `/` du nom est une HIÉRARCHIE PLATE (`maison/toit`) : une convention de
 * lecture, jamais un arbre. Un arbre demanderait une navigation — entrer,
 * sortir, montrer où l'on est — que rien ne réclame ici, exactement comme les
 * groupes de traits n'ont qu'un seul niveau. C'est aussi la réponse aux deux
 * plafonds — celui de RETOUCHE (`OBJET_RETOUCHE_MAX`, 256, `commandes/objets.ts`)
 * et celui de MEMBRES (`OBJET_MEMBRES_MAX`, 2 048, `schema.ts`) : un dessin
 * trop gros pour être touché d'un bloc se découpe en sous-noms.
 */
export interface Objet {
  nom: string
  groupId: number
  tags: string[]
  /** Horodatage de création, pour trier une liste sans la re-trier ailleurs. */
  cree: number
}

/** Le plafond du NOM, et il est celui du schéma (`objets.nommer.nom`) — pas une
 * seconde borne : ce qui entre par la façade est déjà coupé là. Il reste ici
 * pour la RELECTURE d'une méta trafiquée, qui, elle, ne passe par aucun schéma. */
const NOM_MAX = 120

export class RegistreObjets {
  private parNomMap = new Map<string, Objet>()

  /**
   * RELECTURE DÉFENSIVE, CHAMP PAR CHAMP : une méta illisible ne doit jamais
   * empêcher un document de s'ouvrir (même doctrine que `SavedStroke.nd` et que
   * les repères). Un objet douteux est ignoré et NOMMÉ dans la console ; le
   * reste du registre entre.
   */
  charger(brut: unknown): void {
    this.parNomMap.clear()
    if (typeof brut !== 'object' || brut === null) return
    const src = (brut as { objets?: unknown }).objets
    if (!Array.isArray(src)) return
    let ignores = 0
    for (const o of src) {
      if (typeof o !== 'object' || o === null) {
        ignores++
        continue
      }
      const r = o as Record<string, unknown>
      if (
        typeof r.nom !== 'string' || r.nom.length === 0 ||
        typeof r.groupId !== 'number' || !Number.isInteger(r.groupId) || r.groupId < 0
      ) {
        ignores++
        continue
      }
      const nom = r.nom.slice(0, NOM_MAX)
      this.parNomMap.set(nom, {
        nom,
        groupId: r.groupId,
        tags: Array.isArray(r.tags) ? r.tags.filter((t): t is string => typeof t === 'string') : [],
        cree: typeof r.cree === 'number' && Number.isFinite(r.cree) ? r.cree : Date.now(),
      })
    }
    // UN SEUL avertissement pour tout le chargement : une méta trafiquée de
    // mille entrées ne doit pas produire mille lignes (même règle que les
    // groupes de traits à la relecture des enregistrements).
    if (ignores > 0) {
      console.warn(`[encre] objets : ${ignores} entrée(s) illisible(s) ignorée(s) — nom ou groupe invalide`)
    }
  }

  /** La forme rangée sur le disque. `v` est le numéro de FORME, pas une date :
   * une relecture future saura ce qu'elle lit sans le deviner. */
  serialiser(): { v: 1; objets: Objet[] } {
    return { v: 1, objets: [...this.parNomMap.values()].map((o) => ({ ...o, tags: [...o.tags] })) }
  }

  /** Les objets, du plus ancien au plus récent. Le nom départage deux créations
   * de la même milliseconde — sinon l'ordre dépendrait de l'insertion dans la
   * `Map`, c'est-à-dire de rien de nommable. */
  lister(): Objet[] {
    return [...this.parNomMap.values()].sort((a, b) => a.cree - b.cree || a.nom.localeCompare(b.nom))
  }

  /**
   * LE NOM POSÉ SUR UN GROUPE, ou `null`.
   *
   * ⚠️ ELLE PARCOURT LA TABLE VIVANTE, là où `lister()` copie tout et TRIE
   * (`localeCompare` sur chaque paire). Ce tri sert à qui affiche une liste
   * stable ; l'appelant qui cherche UN nom le payait pour rien, et le doc de
   * son site promettait justement une « recherche directe ».
   */
  nomDuGroupe(groupId: number): string | null {
    for (const o of this.parNomMap.values()) if (o.groupId === groupId) return o.nom
    return null
  }

  /** Groupe → nom, en UN balayage et sans tri — pour qui pose la question des
   * milliers de fois (`document.traits`). */
  nomsParGroupe(): Map<number, string> {
    const m = new Map<number, string>()
    for (const o of this.parNomMap.values()) m.set(o.groupId, o.nom)
    return m
  }

  parNom(nom: string): Objet | null {
    return this.parNomMap.get(nom) ?? null
  }

  /**
   * Pose (ou repose) un nom sur un groupe. Renommer n'existe pas : nommer à
   * nouveau le même groupe suffit, et un nom déjà pris est REMPLACÉ — c'est ce
   * que « appelle ça la maison » veut dire.
   *
   * ⚠️ UN GROUPE N'A QU'UN NOM, ET C'EST CETTE LIGNE QUI LE TIENT. Sans elle,
   * `objets.nommer` sur un groupe DÉJÀ nommé laissait les deux entrées vivre
   * côte à côte, et les deux lecteurs du registre ne répondaient alors pas la
   * même chose : `nomDuGroupe` (recherche directe, `document.trait`) rend le
   * PREMIER inscrit, `nomsParGroupe` (table, `document.traits`) le DERNIER,
   * puisqu'il écrase. Le même trait s'appelait donc « toit » dans une commande
   * et « toiture » dans l'autre, sans qu'aucun refus ne le dise — deux vérités
   * sur la même chose, la forme la plus coûteuse de la leçon n°79. Le nom qu'on
   * vient de poser gagne, l'ancien part, et les deux lecteurs redeviennent
   * d'accord par construction.
   */
  nommer(nom: string, groupId: number, tags: string[]): Objet {
    const clef = nom.slice(0, NOM_MAX)
    for (const [k, v] of this.parNomMap) {
      if (v.groupId === groupId && k !== clef) this.parNomMap.delete(k)
    }
    const o: Objet = { nom: clef, groupId, tags: [...tags], cree: Date.now() }
    this.parNomMap.set(o.nom, o)
    return o
  }

  oublier(nom: string): boolean {
    return this.parNomMap.delete(nom)
  }
}
