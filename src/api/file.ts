import { erreur, type ApiErreur, type Commande } from './schema'

/**
 * LA FILE — le seul endroit du sous-projet qui touche à la cadence.
 *
 * TROIS RÈGLES, et chacune est une contrainte du chemin chaud, pas un confort :
 *
 *  1. **Rien ne s'exécute à l'appel.** `soumettre` rend une promesse et pose la
 *     commande en file. Un modèle qui envoie quarante chemins ne peut donc pas
 *     décider du moment où le moteur les paie.
 *  2. **Le drainage a lieu APRÈS le rendu**, dans un ticker de priorité
 *     `UPDATE_PRIORITY.UTILITY`, sous `BUDGET_MS`. Une commande découpable
 *     reprend à la frame suivante, au grain du CHEMIN.
 *  3. **Un geste réel en cours ⇒ on ne draine pas du tout.** Pas « moins », pas
 *     « en priorité basse » : rien. C'est la seule forme qui tienne la promesse
 *     « un trait tracé à la main pendant ce temps ne perd pas une frame », et
 *     le compteur `framesSautees` la rend mesurable (leçon n°104 : une règle
 *     non comptée est une intention).
 *
 * ⚠️ **LE CONTRAT DU BUDGET, ET SA LIMITE.** `BUDGET_MS` est testé AVANT
 * d'exécuter une commande, jamais pendant : une commande ATOMIQUE (`executer`)
 * qui coûte 40 ms les paie en entier, budget dépassé, et la frame est perdue.
 * La file ne peut pas l'en empêcher — elle ne sait pas ce qu'une commande va
 * coûter tant qu'elle ne l'a pas appelée. D'où la règle que toute tranche
 * suivante doit tenir : **une commande qui peut coûter plus de `BUDGET_MS`
 * DOIT être découpable et passer par `demarrer`**, qui reçoit la borne `finMs`
 * et rend la main. `executer` est réservé à ce qui est borné par construction
 * — lire un état, poser un réglage, rendre un schéma.
 */
export const BUDGET_MS = 3

export interface EtatFile {
  enAttente: number
  drainees: number
  execMaxMs: number
  framesSautees: number
  framesDrainees: number
}

interface Entree {
  nom: string
  entreeValidee: unknown
  resoudre(v: unknown): void
  rejeter(e: ApiErreur): void
  commande: Commande<never, unknown>
  /** Créé au premier pas d'une commande découpable, `null` pour une atomique. */
  travail: { pas(finMs: number): boolean; sortie(): unknown } | null
}

export class FileCommandes {
  private attente: Entree[] = []
  private drainees = 0
  private execMaxMs = 0
  private framesSautees = 0
  private framesDrainees = 0
  /**
   * LE VIF TIENT LA MAIN. Pendant le rythme `vivant`, la façade est
   * elle-même l'auteur du geste : `gesteEnCours()` répond vrai, et la règle 3
   * bloquerait la file sur sa PROPRE commande. Ce drapeau est local à la file,
   * et il ne peut donc jamais masquer un geste de la main.
   */
  vif = false
  /** Notifié à chaque changement de longueur — le badge s'y accroche. */
  onChange: (() => void) | null = null

  constructor(
    private gesteEnCours: () => boolean,
    private mesurer: (nowMs: number) => void,
  ) {}

  soumettre(commande: Commande<never, unknown>, entreeValidee: unknown): Promise<unknown> {
    return new Promise((resoudre, rejeter) => {
      this.attente.push({
        nom: commande.nom, entreeValidee, commande, travail: null,
        resoudre, rejeter: (e) => rejeter(e),
      })
      this.onChange?.()
    })
  }

  /**
   * LE COMPTE, SANS RIEN ALLOUER — et c'est pour cela qu'il existe à côté
   * d'`etat()`.
   *
   * Le badge n'écoute que `onChange`, jamais le ticker. Mais `onChange` est
   * notifié UNE FOIS PAR CHANGEMENT DE COMPTE : un lot de quarante chemins
   * soumis d'affilée le déclenche quarante fois à la montée, puis quarante
   * fois à la descente. Lire le compte par `etat()` y allouerait deux objets
   * par notification pour un seul entier, en rafale et pendant que la file
   * travaille. `nbEnAttente()` rend l'entier, et rien d'autre.
   */
  nbEnAttente(): number {
    return this.attente.length
  }

  /**
   * Appelé une fois par frame, APRÈS le rendu.
   *
   * @param nowMs millisecondes de `performance.now()` — **la même horloge que
   *   le budget** (leçon n°50 : les deux membres de `performance.now() < fin`
   *   doivent venir du même référentiel, et `fin = nowMs + BUDGET_MS` fait de
   *   `nowMs` le seul endroit où cette égalité d'horloge peut être rompue).
   *   Un `nowMs` tiré de `Date.now()` ou du `deltaTime` de Pixi rendrait le
   *   budget arbitrairement grand ou négatif, sans rien casser de visible.
   */
  drainer(nowMs: number): void {
    this.mesurer(nowMs)
    if (this.attente.length === 0) return
    if (this.gesteEnCours() && !this.vif) {
      this.framesSautees++
      return
    }
    this.framesDrainees++
    const fin = nowMs + BUDGET_MS
    while (this.attente.length > 0 && performance.now() < fin) {
      const e = this.attente[0]!
      const t0 = performance.now()
      try {
        if (e.commande.demarrer !== undefined) {
          if (e.travail === null) e.travail = e.commande.demarrer(e.entreeValidee as never)
          const finiPas = e.travail.pas(fin)
          if (!finiPas) {
            const dt = performance.now() - t0
            if (dt > this.execMaxMs) this.execMaxMs = Math.round(dt * 1000) / 1000
            return // la frame est finie, la commande reprend à la suivante
          }
          const sortie = e.travail.sortie()
          this.attente.shift()
          this.drainees++
          e.resoudre(sortie)
        } else {
          const sortie = e.commande.executer!(e.entreeValidee as never)
          this.attente.shift()
          this.drainees++
          e.resoudre(sortie)
        }
      } catch (err) {
        this.attente.shift()
        e.rejeter(estApiErreur(err) ? err : erreur('interne', String(err instanceof Error ? err.message : err)))
      }
      const dt = performance.now() - t0
      if (dt > this.execMaxMs) this.execMaxMs = Math.round(dt * 1000) / 1000
      this.onChange?.()
    }
  }

  /** Vide la file. Chaque commande en attente est REJETÉE et le dit. */
  annulerTout(): number {
    const n = this.attente.length
    for (const e of this.attente) e.rejeter(erreur('annule', 'file coupée par « Couper » du badge de pilotage'))
    this.attente.length = 0
    this.vif = false
    this.onChange?.()
    return n
  }

  etat(): EtatFile {
    return {
      enAttente: this.attente.length,
      drainees: this.drainees,
      execMaxMs: this.execMaxMs,
      framesSautees: this.framesSautees,
      framesDrainees: this.framesDrainees,
    }
  }
}

export function estApiErreur(e: unknown): e is ApiErreur {
  return typeof e === 'object' && e !== null && 'code' in e && 'message' in e
}
