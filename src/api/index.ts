import { installBadge } from './badge'
import { FileCommandes, estApiErreur, type EtatFile } from './file'
import { Chrono } from './perf'
import { erreur, type ApiErreur, type Commande, type Reponse, type Schema } from './schema'
import { commandesMeta, VERSION_API, type FicheCommande } from './commandes/meta'
import { SESSION_DEFAUT, commandesSession, type Session } from './commandes/session'
import { commandesDessin } from './commandes/dessin'
import { commandesVision } from './commandes/vision'
import { commandesCamera } from './commandes/camera'
import { resoudreCadre } from './cadre'
import { kitVide } from './style'
import type { ApiHote } from './hote'

export interface EtatApi {
  version: string
  file: EtatFile
  badge: boolean
  lotOuvert: string | null
  cadre: unknown
  rythme: 'instant' | 'vivant'
  vitesse: number
  clients: number
}

export interface EncreApi {
  version: string
  appeler(nom: string, entree?: unknown): Promise<Reponse>
  schemas(): Record<string, { entree: Schema; description: string; mutante: boolean }>
  aide(nom: string): string | null
  etat(): EtatApi
  /** Appelé une fois par frame par `main.ts`, APRÈS le rendu. */
  drainer(nowMs: number): void
  /**
   * RACCOURCIS PAR FAMILLE (spec §7) — `encre.dessin.chemins({…})` au lieu de
   * `encre.appeler('dessin.chemins', {…})`. Ils sont DÉRIVÉS de la table des
   * commandes, jamais énumérés à la main : une commande de plus les obtient
   * gratuitement, et il n'existe pas de raccourci vers une commande morte
   * (leçon n°79). Ils appellent `appeler`, donc ils héritent de la validation,
   * de la file et de l'enveloppe `{ ok, … }` — ce ne sont pas une seconde
   * porte, juste une autre façon d'écrire la même.
   */
  [famille: string]: unknown
}

/**
 * L'ASSEMBLAGE. Un seul point d'entrée pour `main.ts` — c'est ce qui rend la
 * contrainte de bundle vérifiable : `src/api/` n'est atteint que par ici.
 */
export function creerApi(hote: ApiHote): EncreApi {
  const session: Session = { ...SESSION_DEFAUT }
  const chrono = new Chrono()
  const file = new FileCommandes(() => hote.gesteEnCours(), (now) => chrono.frame(now))

  const table = new Map<string, Commande<never, unknown>>()
  const inscrire = (cs: Commande<never, unknown>[]): void => {
    for (const c of cs) table.set(c.nom, c)
  }

  /**
   * LA SEULE SOURCE de ce que la façade dit d'elle-même : la table des
   * commandes INSCRITES, chacune portant son schéma. La commande `api.schemas`
   * et la méthode `encre.schemas()` appellent cette fonction-ci ; la commande
   * `api.aide` et la méthode `encre.aide()` appellent `fiche`. Deux façons
   * d'écrire la même question ne peuvent donc plus recevoir deux réponses.
   *
   * La seule différence subsistante est celle du CONTRAT, et elle est voulue :
   * sur un nom inconnu, la commande jette `inconnu` (une erreur typée, ce que
   * le modèle doit lire) et la méthode rend `null` (ce qu'une lecture de
   * console attend). Même table, deux formes de « rien ».
   */
  const schemasDeLaTable = (): Record<string, FicheCommande> => {
    const out: Record<string, FicheCommande> = {}
    for (const [nom, c] of table) out[nom] = { entree: c.entree, description: c.description, mutante: c.mutante }
    return out
  }
  const fiche = (nom: string): FicheCommande | undefined => {
    const c = table.get(nom)
    return c === undefined ? undefined : { entree: c.entree, description: c.description, mutante: c.mutante }
  }

  const etat = (): EtatApi => ({
    version: VERSION_API,
    file: file.etat(),
    badge: badge.visible(),
    lotOuvert: null, // renseigné en T5
    cadre: session.cadre,
    rythme: session.rythme,
    vitesse: session.vitesse,
    clients: session.clients,
  })

  const badge = installBadge(() => {
    /**
     * « COUPER » COUPE TOUT, et c'est la définition d'une sortie (règle UX de
     * Reda). Vider la file en laissant un brouillon ouvert et un lot pendant
     * laisserait l'utilisateur devant un calque « Brouillon IA » qu'aucun
     * bouton ne referme — un état sans sortie, exactement ce que ce badge
     * existe pour empêcher. L'ordre compte : la file d'abord (plus rien ne
     * pousse), le brouillon ensuite (il annule ce qui a été poussé).
     */
    const n = file.annulerTout()
    const b = rejeterBrouillonOuvert()
    hote.toast(
      n > 0 || b
        ? `Pilotage coupé — ${n} commande(s) annulée(s)${b ? ', brouillon rejeté' : ''}`
        : 'Pilotage coupé',
    )
    /**
     * REDONDANT AUJOURD'HUI, PAS DEMAIN : `annulerTout()` a déjà notifié
     * `onChange`. Mais `rejeterBrouillonOuvert()` (T8) changera `lotOuvert`
     * SANS passer par la file, et le badge doit le refléter. Un appel de
     * clic ne coûte rien ; l'oublier coûterait un badge qui survit à sa
     * propre sortie.
     */
    rafraichirBadge()
  })
  /**
   * Rejette le brouillon ouvert s'il y en a un, et rend `true` dans ce cas.
   * En T1 il n'existe pas encore : la fonction rend `false`, et la Task 8 la
   * remplace par la vraie. Déclaration de fonction, donc hissée au-dessus de
   * `installBadge` qui la capture (leçon n°11 : le typecheck ne voit pas cette
   * classe de piège).
   */
  function rejeterBrouillonOuvert(): boolean {
    return false
  }

  /**
   * LE SEUL ÉCRIVAIN DU BADGE, et il n'est appelé que sur TRANSITION :
   * `file.onChange` (soumission, commande drainée, `annulerTout`) et le clic
   * de « Couper ». Jamais par frame — voir la note de `drainer` plus bas.
   *
   * ⚠️ `nbEnAttente()` ET NON `etat()` : une commande drainée notifie une fois,
   * mais un lot de quarante chemins en notifie quarante à la suite. Lire le
   * compte par `etat()` y allouerait deux objets par notification pour un seul
   * entier.
   */
  function rafraichirBadge(): void {
    badge.maj(file.nbEnAttente(), false /* lot : T5 */, session.clients)
  }
  file.onChange = rafraichirBadge

  /**
   * LE KIT DE STYLE — en mémoire seulement en T2. Sa persistance et les
   * commandes `style.*` arrivent en T6 ; jusque-là il est vide, et un
   * `style: "…"` rend `inconnu` en NOMMANT les presets connus (aucun).
   */
  const kit = kitVide()
  /**
   * UN TRAIT POSÉ = UNE OP D'HISTORIQUE + UNE ÉCRITURE DISQUE, et c'est la
   * façade qui les décide, jamais l'hôte : lui seul sait si le trait fait
   * partie d'un lot. Le lot (un pas d'undo pour tout un dessin) arrive en T8 ;
   * en T2, chaque trait est son propre pas, donc ⌘Z les défait un par un.
   */
  const noterAjout = (id: number): void => {
    hote.history.push({ type: 'add', id })
    hote.marquerSale(id)
  }

  inscrire(commandesMeta(hote.build, schemasDeLaTable, fiche))
  inscrire(commandesSession(session, etat, (c) => resoudreCadre(c, hote)))
  inscrire(commandesDessin(hote, session, () => kit, noterAjout, null, {
    point: () => {},
    trait: () => {},
  }))
  /**
   * LA FABRIQUE D'ÉTIQUETTES RESTE `null` JUSQU'À LA TASK 8, où les objets
   * nommés existent : d'ici là, `annoter: { objets: true }` ne dessine aucune
   * étiquette, et c'est VRAI — il n'y a aucun objet à encadrer. Une fabrique
   * qui rendrait une liste vide dirait la même chose en plus long ; celle-ci
   * dit en plus que la porte n'est pas encore branchée.
   */
  inscrire(commandesVision(hote, session, null))
  inscrire(commandesCamera(hote, session))

  const api: EncreApi = {
    version: VERSION_API,
    async appeler(nom: string, entreeBrute?: unknown): Promise<Reponse> {
      const c = table.get(nom)
      if (c === undefined) {
        /**
         * LE SEUL REFUS IMMÉDIAT, et il l'est par nécessité : sans commande,
         * il n'y a rien à mettre en file. Aucun travail n'est fait pour le
         * produire — une lecture de `Map` et la liste des clés.
         */
        return { ok: false, erreur: erreur('inconnu', `commande inconnue : ${nom}`, { connues: [...table.keys()] }) }
      }
      try {
        /**
         * L'ENTRÉE PART BRUTE. La validation est un pas DRAINÉ (`file.ts`,
         * règle 1) : elle a lieu sous la garde de geste et sous le budget, pas
         * dans la tâche de l'appelant. Un modèle ne peut donc pas choisir le
         * moment où le moteur paie la descente de son arbre d'entrée.
         */
        const sortie = await file.soumettre(c, entreeBrute ?? {})
        return { ok: true, sortie }
      } catch (err) {
        // RIEN DE BRUT NE TRAVERSE LA FAÇADE (spec §5) : une exception non
        // typée devient `interne`, avec son message, jamais une pile.
        const e: ApiErreur = estApiErreur(err)
          ? err
          : erreur('interne', String(err instanceof Error ? err.message : err))
        return { ok: false, erreur: e }
      }
    },
    schemas: schemasDeLaTable,
    aide: (nom: string) => fiche(nom)?.description ?? null,
    etat,
    /**
     * ⚠️ **AUCUN RAFRAÎCHISSEMENT DE BADGE ICI**, et c'est un correctif de
     * garde, pas une économie. `rafraichirBadge()` était appelé à chaque
     * frame : dès que la file n'était pas vide, `badge.maj` écrivait
     * `el.hidden = false`, construisait un tableau et un gabarit, joignait, et
     * réécrivait `txt.textContent` sous `aria-live` — 120 fois par seconde.
     *
     * Or « file non vide » et « geste en cours » COÏNCIDENT par construction :
     * la file ne se draine pas pendant un trait (règle 3 de `file.ts`), donc
     * elle ne peut se remplir durablement QUE pendant que la main dessine.
     * L'appel par frame écrivait donc dans le DOM exactement pendant les
     * frames qu'il fallait laisser tranquilles.
     *
     * `file.onChange` couvre déjà les trois transitions du compte — une
     * soumission, une commande drainée, `annulerTout()` — et il ne se déclenche
     * que quand le compte a bougé. Ce qui viendra plus tard (`lotOuvert` en T5,
     * `clients` en T3) aura ses propres notifications, jamais un sondage.
     * Le ticker est ainsi gratuit au repos ET pendant le geste PAR
     * CONSTRUCTION, et non parce qu'une sortie sèche l'aurait rattrapé.
     */
    drainer: (nowMs: number) => file.drainer(nowMs),
  }

  /**
   * LES RACCOURCIS PAR FAMILLE, dérivés de la table. `dessin.chemins` devient
   * `api.dessin.chemins`. Un nom à trois segments (`historique.lot.ouvrir`)
   * donne `api.historique.lot.ouvrir` — la boucle descend l'arbre au lieu de
   * supposer deux niveaux.
   *
   * ⚠️ ELLE RESTE LA DERNIÈRE CHOSE QUE `creerApi` FAIT. Une commande inscrite
   * après elle n'aurait pas de raccourci — un manque silencieux, exactement ce
   * que la dérivation existe pour empêcher.
   */
  for (const nom of table.keys()) {
    const parties = nom.split('.')
    let noeud = api as unknown as Record<string, unknown>
    for (let i = 0; i < parties.length - 1; i++) {
      const p = parties[i]!
      if (typeof noeud[p] !== 'object' || noeud[p] === null) noeud[p] = {}
      noeud = noeud[p] as Record<string, unknown>
    }
    noeud[parties[parties.length - 1]!] = (entree?: unknown) => api.appeler(nom, entree)
  }
  return api
}
