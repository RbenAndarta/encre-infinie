import { erreur, estCodeErreur, type ApiErreur, type Commande } from './schema'
import { valider } from './valider'

/**
 * LA FILE — le seul endroit du sous-projet qui touche à la cadence.
 *
 * TROIS RÈGLES, et chacune est une contrainte du chemin chaud, pas un confort :
 *
 *  1. **Rien ne s'exécute à l'appel — LA VALIDATION COMPRISE.** `soumettre`
 *     rend une promesse et pose la commande en file avec son entrée BRUTE ;
 *     c'est le pas drainé qui la valide, sous la garde de geste et sous le
 *     budget. Valider dans la tâche de l'appelant paraissait gratuit — c'est
 *     une descente d'arbre — mais un modèle qui envoie quarante chemins de
 *     4 096 points y ferait descendre quarante arbres de 4 096 feuilles
 *     PENDANT que la main dessine, à un moment que la façade ne choisit pas.
 *     Le refus d'entrée revient donc par la promesse une frame plus tard,
 *     exactement comme une erreur de corps.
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
 *
 * ⚠️ **ET LA VALIDATION NE SE DÉCOUPE PAS.** Elle est le premier pas d'une
 * entrée, mais elle est ATOMIQUE : `valider` descend l'arbre d'un trait et
 * rend un verdict, sans borne de temps ni reprise. Ce qui la garde sous le
 * budget n'est donc pas le découpage, c'est **la taille bornée des schémas** —
 * chaque `texte` porte son `max` et chaque `liste` le sien, si bien que le
 * coût d'une validation a un plafond connu à l'écriture du schéma (en T1, le
 * plus long est `api.aide.commande`, 64 caractères ; les tranches de dessin
 * borneront la chaîne d'un chemin et le nombre de points).
 *
 * D'où la seconde règle, qui vaut pour `schema.ts` et non pour `file.ts` :
 * **un `texte` ou une `liste` sans `max` est une violation de ce contrat**. Il
 * ouvrirait une entrée dont la validation seule peut manger la frame, et
 * aucune découpe ne la rattraperait — le grain de reprise s'arrête au pas,
 * jamais à l'intérieur d'un `valider`.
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
  /** Ce que l'appelant a passé, TEL QUEL. La validation est un pas drainé. */
  entreeBrute: unknown
  /** Le fruit de la validation, `null` tant qu'elle n'a pas eu lieu. */
  valide: { valeur: unknown } | null
  resoudre(v: unknown): void
  rejeter(e: ApiErreur): void
  commande: Commande<never, unknown>
  /** Créé au premier pas d'une commande découpable, `null` pour une atomique. */
  travail: { pas(finMs: number): boolean; sortie(): unknown; annule?(): unknown } | null
  /**
   * LE JETON DE DOCUMENT AU MOMENT OÙ LE TRAVAIL A COMMENCÉ. `-1` tant qu'il
   * n'a pas commencé — voir la garde de reprise dans `drainer`.
   */
  jetonAuDebut: number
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
    /**
     * LE JETON DU DOCUMENT OUVERT — voir la garde de reprise dans `drainer`.
     * Il vit ICI et non dans chaque commande découpable : la panne qu'il ferme
     * est la même pour toutes, et un garde recopié dans chacune serait oublié
     * par la prochaine (leçon n°79).
     */
    private jetonDocument: () => number,
  ) {}

  soumettre(commande: Commande<never, unknown>, entreeBrute: unknown): Promise<unknown> {
    return new Promise((resoudre, rejeter) => {
      this.attente.push({
        nom: commande.nom, entreeBrute, valide: null, commande, travail: null, jetonAuDebut: -1,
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
        /**
         * LA VALIDATION EST LE PREMIER PAS, et elle est DANS le try : un refus
         * d'entrée sort par le même chemin qu'une erreur de corps, donc par la
         * promesse, avec son `entree-invalide`. Elle est comptée dans `dt`,
         * donc elle mange le budget comme le reste — c'est le but.
         */
        if (e.valide === null) {
          const v = valider(e.commande.entree, e.entreeBrute)
          if (!v.ok) throw v.erreur
          e.valide = { valeur: v.valeur }
        }
        if (e.commande.demarrer !== undefined) {
          if (e.travail === null) {
            e.travail = e.commande.demarrer(e.valide.valeur as never)
            e.jetonAuDebut = this.jetonDocument()
          } else if (e.jetonAuDebut !== this.jetonDocument()) {
            /**
             * ⚠️ LE DOCUMENT A CHANGÉ ENTRE DEUX PAS — bascule de Galerie,
             * import d'un `.encre`, vidage. La reprise décrirait ou modifierait
             * un AUTRE document avec l'état qu'elle a capturé du précédent : un
             * cadre résolu sur une caméra qui n'existe plus, des ids de traits
             * réattribués, un calque disparu. C'est la panne dont T8 a montré
             * la forme sur le registre d'objets (« agrandis maison/toit »
             * agrandissait un autre dessin en répondant `ok`).
             *
             * Le garde est ICI parce que la panne est celle de TOUTES les
             * commandes découpées, et non d'une seule : `dessin.chemins`,
             * `document.traits` et `document.trait` en profitent sans une ligne
             * chacune, et celle qui viendra aussi.
             *
             * `verrou` : rien n'est mal formé, c'est le monde qui a bougé sous
             * la commande. Le message dit quoi faire — rappeler.
             */
            /**
             * ⚠️ ET IL PORTE LE BILAN, exactement comme « Couper ». Une
             * `dessin.chemins` coupée au trentième chemin en a laissé
             * vingt-neuf au document PRÉCÉDENT, chacun avec son op : un refus
             * nu laisserait l'appelant devant un dessin à moitié posé sans
             * savoir lequel, c'est-à-dire l'état sans sortie que la règle UX
             * interdit. Même `try` que là-bas, et pour la même raison : un
             * bilan qui jetterait remplacerait le refus que l'appelant doit
             * lire par une panne d'entretien.
             */
            let fait: unknown
            try {
              fait = e.travail.annule?.()
            } catch {
              fait = { bilanIndisponible: true }
            }
            throw erreur('verrou',
              `le document a changé pendant « ${e.nom} » — rappelle la commande sur le document ouvert`, fait)
          }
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
          const sortie = e.commande.executer!(e.valide.valeur as never)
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

  /**
   * Vide la file. Chaque commande en attente est REJETÉE et le dit.
   *
   * ⚠️ UNE COMMANDE COUPÉE EN PLEINE REPRISE DIT CE QU'ELLE A DÉJÀ FAIT.
   * `dessin.chemins` pose ses chemins un par un : coupée au trentième, elle en
   * a laissé vingt-neuf au document, chacun annulable par ⌘Z. Un refus nu
   * laisserait l'appelant devant un dessin à moitié posé sans savoir lequel.
   * `travail.annule()` rend ce bilan, et il part dans le `detail` — la
   * commande décide de ce qu'elle a à dire, la file ne le devine pas.
   */
  annulerTout(): number {
    const n = this.attente.length
    for (const e of this.attente) {
      /**
       * ⚠️ LE BILAN NE PEUT PAS EMPÊCHER LA COUPURE. « Couper » est la SORTIE
       * du badge (règle UX de Reda) : si le bilan d'une commande jetait, la
       * boucle s'arrêterait au milieu, les commandes suivantes resteraient en
       * file et le bouton de sortie serait cassé par ce qu'il devait couper.
       * Un bilan indisponible se dit ; il ne bloque rien.
       */
      let fait: unknown
      try {
        fait = e.travail?.annule?.()
      } catch {
        fait = { bilanIndisponible: true }
      }
      e.rejeter(erreur('annule', 'file coupée par « Couper » du badge de pilotage', fait))
    }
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

/**
 * EST-CE UNE ERREUR DE LA FAÇADE — c'est-à-dire une erreur que la façade a
 * elle-même fabriquée, et donc qu'elle peut laisser sortir telle quelle ?
 *
 * ⚠️ LE DUCK-TYPING NE SUFFIT PAS, et c'est un correctif de revue. Tester
 * `'code' in e && 'message' in e` laissait passer une `DOMException` : elle
 * porte les deux, par son prototype, et traversait la façade avec un `code`
 * NUMÉRIQUE (11 pour `InvalidStateError`) et sa pile — exactement le « rien de
 * brut ne traverse » que la spec § 5 interdit. Un consommateur qui aiguille sur
 * `erreur.code` recevait un nombre là où son type promet une chaîne fermée.
 *
 * Le filtre est donc l'APPARTENANCE à la liste des codes, testée à l'exécution.
 * Tout le reste — `DOMException`, `TypeError`, un objet d'une bibliothèque —
 * devient `interne`, avec son message seul et jamais sa pile.
 */
export function estApiErreur(e: unknown): e is ApiErreur {
  if (typeof e !== 'object' || e === null) return false
  const o = e as { code?: unknown; message?: unknown }
  return estCodeErreur(o.code) && typeof o.message === 'string'
}
