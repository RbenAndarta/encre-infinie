import { SCHEMA_CHEMINS, SCHEMA_TRAIT, erreur, type Cadre, type CadreResolu, type Commande } from '../schema'
import { estApiErreur } from '../file'
import { resoudreCadre, triadePourAddStroke, versCadre } from '../cadre'
import { echantillonnerChemin, type ProfilPression } from '../chemin'
import { profilDuStyle, type Kit } from '../style'
import type { ApiHote, BrushOptions } from '../hote'
import type { Session } from './session'

interface EntreeChemins {
  cadre?: Cadre
  calqueId?: number
  objet?: string
  chemins: Array<{
    d: string
    style?: string
    brosse?: string
    taille?: number
    couleur?: string
    opacite?: number
    pression?: ProfilPression
  }>
}

interface EntreeTrait {
  cadre?: Cadre
  points: number[][]
  style?: string
  brosse?: string
  taille?: number
  couleur?: string
  opacite?: number
  profil?: Record<string, unknown>
  calqueId?: number
}

/**
 * LA BOÎTE D'UN LOT DE TRAITS, EN UNITÉS DE CADRE — et elle se lit sur
 * `strokes[]`, la vérité du DOCUMENT, jamais sur un chunk, un mesh ou une tuile
 * (leçon n°48).
 */
function boiteDesTraits(hote: ApiHote, ids: number[], r: CadreResolu): {
  x: number; y: number; w: number; h: number
} | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const id of ids) {
    const s = hote.strokes[id]
    if (s === undefined || s.deleted) continue
    for (const [wx, wy] of [[s.wx0, s.wy0], [s.wx1, s.wy0], [s.wx1, s.wy1], [s.wx0, s.wy1]] as const) {
      const c = versCadre(r, wx, wy)
      if (c.x < x0) x0 = c.x
      if (c.x > x1) x1 = c.x
      if (c.y < y0) y0 = c.y
      if (c.y > y1) y1 = c.y
    }
  }
  return x1 > x0 ? { x: +x0.toFixed(3), y: +y0.toFixed(3), w: +(x1 - x0).toFixed(3), h: +(y1 - y0).toFixed(3) } : null
}

/**
 * L'UNION DES EMPRISES D'UN PAS, en unités MONDE du nœud de naissance — ce que
 * l'hôte invalidera EN UN APPEL à la fin du pas.
 *
 * ⚠️ ELLE EXISTE PARCE QU'`invalidate` ABANDONNE LA CUISSON EN COURS. Appelée
 * une fois par trait, sur un lot découpé en seize frames, elle relance puis
 * retue le job de tuile à chaque frame : aucune tuile ne finit, et la zone
 * reste vide tant que dure le lot. Une fois par pas, la cuisson perd une frame
 * par pas et reprend.
 */
interface Emprise { wx0: number; wy0: number; wx1: number; wy1: number; vide: boolean }
function empriseVide(): Emprise {
  return { wx0: Infinity, wy0: Infinity, wx1: -Infinity, wy1: -Infinity, vide: true }
}
function etendreEmprise(e: Emprise, hote: ApiHote, id: number): void {
  const s = hote.strokes[id]
  if (s === undefined) return
  if (s.wx0 < e.wx0) e.wx0 = s.wx0
  if (s.wy0 < e.wy0) e.wy0 = s.wy0
  if (s.wx1 > e.wx1) e.wx1 = s.wx1
  if (s.wy1 > e.wy1) e.wy1 = s.wy1
  e.vide = false
}

/**
 * ATTACHER LES IDS DÉJÀ POSÉS À UN REFUS. Un lot qui échoue au trentième chemin
 * en a posé vingt-neuf — ils sont au document, annulables par ⌘Z, et
 * l'appelant doit pouvoir les nommer. Une erreur muette laisserait un état sans
 * sortie (règle UX de Reda).
 */
function avecIds(err: unknown, ids: readonly number[]): unknown {
  if (!estApiErreur(err)) return err
  const detail = typeof err.detail === 'object' && err.detail !== null ? err.detail : {}
  return { ...err, detail: { ...detail, ids: [...ids] } }
}

/** « 10^N » au-delà de 10⁴ — la même lecture que le toast de butée du moteur. */
function echelle(z: number): string {
  if (!Number.isFinite(z)) return '∞'
  return z < 1e4 ? String(Math.round(z * 1000) / 1000) : `10^${Math.round(Math.log10(z))}`
}

export function commandesDessin(
  hote: ApiHote,
  session: Session,
  kit: () => Kit,
  /** Pousse l'op d'un trait posé (dans le lot ouvert s'il y en a un). */
  noterAjout: (id: number) => void,
  /** Nomme d'un coup ce qui vient d'être posé (branché en T8, `null` avant). */
  nommer: ((ids: number[], nom: string) => void) | null,
  /**
   * Les deux compteurs du rythme vivant (branchés plus tard). Ils vivent sur la
   * file, parce que c'est elle que le banc interroge — et une règle non comptée
   * par l'instrument n'est qu'une intention (leçon n°104). En T2 : deux
   * fonctions vides, le rythme `vivant` n'existant pas encore.
   */
  compteurs: { point(): void; trait(): void },
): Commande<never, unknown>[] {
  const calqueVise = (demande: number | undefined): number => {
    const id = demande ?? hote.calqueCourant()
    const refus = hote.refusDeCalque(id)
    if (refus !== null) throw erreur('verrou', refus)
    return id
  }

  /**
   * L'API NE PEUT PAS FAIRE CE QUE LA MAIN NE PEUT PAS.
   *
   * La main ne dessine jamais plus profond que la butée de zoom du document :
   * c'est elle qui borne son zoom. Un cadre minuscule contournerait ce mur —
   * `w: 1e-300` donne `drawZoom` 10^303 — et le trait posé relèverait
   * `maxDrawZoomDoc`, donc la butée de TOUT le document, jusqu'au rechargement.
   * Le refus est `budget` : ce n'est pas une entrée mal formée, c'est une
   * demande que ce document ne peut pas honorer, et le message donne les deux
   * grandeurs pour qu'on sache de combien élargir le cadre.
   */
  const refuserZoomHorsButee = (r: CadreResolu): void => {
    const b = hote.buteeDeZoom(r.drawZoom, r.nd)
    if (b.demande > b.butee) {
      throw erreur('budget',
        `cadre trop petit pour ce document : zoom demandé ${echelle(b.demande)} > butée ${echelle(b.butee)} — élargis le cadre`)
    }
  }

  return [
    {
      nom: 'dessin.chemins', mutante: true,
      entree: SCHEMA_CHEMINS,
      description:
        'Pose un ou plusieurs traits décrits en chemins SVG (M L H V C S Q T A Z) dans le cadre. C’est la commande principale : un trait = un `d`.',
      /**
       * DÉCOUPABLE AU GRAIN DU CHEMIN. Un `addStroke` ne se coupe pas en deux —
       * il écrirait un enregistrement à moitié fait dans le document. Un chemin
       * est borné à `POINTS_MAX_BEZIER` points d'échantillonnage par le
       * parseur, donc ce grain a un coût borné, et c'est ce qui rend le budget
       * de 3 ms tenable sans jamais laisser le document dans un état
       * intermédiaire.
       *
       * ⚠️ « COUPER » PENDANT UNE REPRISE NE REVIENT PAS EN ARRIÈRE. Les
       * chemins déjà posés RESTENT au document — ils y sont entrés un par un,
       * chacun avec son op d'historique, et ⌘Z les défait comme n'importe quel
       * trait. Un rollback partiel serait une seconde façon de défaire, muette
       * et invisible dans la pile d'undo. Le refus les NOMME (`detail.ids`,
       * par `annule()`), et le badge annonce une file coupée, pas un document
       * restauré.
       *
       * ⚠️ `nommer` N'A LIEU QU'AU SUCCÈS COMPLET (`sortie()`) : un objet
       * nommé à moitié serait un objet dont personne ne connaît la frontière.
       * `repeindre`, lui, a lieu à la fin de CHAQUE pas — sinon les traits
       * d'un lot coupé en cours de route resteraient invisibles jusqu'à la
       * prochaine frame que quelqu'un d'autre salirait.
       */
      demarrer: (e: EntreeChemins) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        refuserZoomHorsButee(r)
        /**
         * ⚠️ PAS DE `materialiserNoeud` ICI. `addStroke` le fait lui-même à la
         * naissance de chaque trait (main.ts), et le faire AVANT matérialiserait
         * le nœud même quand le lot échoue en entier — c'est-à-dire la traînée
         * de nœuds vides que le doc d'`addStroke` existe pour éviter. Un nœud
         * entre au fichier parce qu'un trait y est né, jamais parce qu'on a
         * envisagé d'y dessiner.
         */
        const layerId = calqueVise(e.calqueId)
        const ids: number[] = []
        let i = 0
        return {
          pas(finMs: number): boolean {
            /**
             * LA GARDE DE CALQUE SE REPREND À CHAQUE PAS. Un lot s'étale sur
             * seize frames ; entre deux, l'utilisateur peut verrouiller ou
             * masquer le calque visé. Le prendre une fois au départ laisserait
             * la façade écrire dans un calque que la main venait de fermer.
             */
            const refus = hote.refusDeCalque(layerId)
            if (refus !== null) throw avecIds(erreur('verrou', refus), ids)
            const emprise = empriseVide()
            try {
              while (i < e.chemins.length) {
                const c = e.chemins[i]!
                const profil = profilDuStyle(kit(), c, hote)
                /**
                 * UN `d` REND AUTANT DE TRAITS QUE DE SOUS-CHEMINS. Un `M` en
                 * milieu de chaîne COUPE — sinon la liaison entre la fin d'un
                 * morceau et le début du suivant serait dessinée, et ce
                 * segment n'est écrit nulle part dans le `d`.
                 *
                 * Ils comptent tous dans les `ids` rendus et dans l'emprise du
                 * pas ; le grain de reprise, lui, reste le chemin de l'entrée —
                 * découper à l'intérieur d'un `d` couperait une figure au
                 * milieu, et l'appelant ne l'a pas demandée en morceaux.
                 */
                const sousChemins = echantillonnerChemin(c.d, {
                  taille: profil.brosse.size,
                  pression: c.pression ?? 0.5,
                })
                for (const sc of sousChemins) {
                  const t = triadePourAddStroke(r, sc.points)
                  const id = hote.poserTrait({
                    points: t.points, ox: t.ox, oy: t.oy, drawZoom: t.drawZoom,
                    brosse: profil.brosse, couleur: profil.couleur, alpha: profil.alpha,
                    layerId, nd: t.nd,
                  })
                  ids.push(id)
                  etendreEmprise(emprise, hote, id)
                  noterAjout(id)
                  compteurs.trait()
                }
                i++
                if (performance.now() >= finMs) return i >= e.chemins.length
              }
              return true
            } catch (err) {
              throw avecIds(err, ids)
            } finally {
              /**
               * ⚠️ CE `finally` NE DOIT JAMAIS DEVENIR L'ERREUR QU'ON LIT.
               *
               * Une exception levée ici REMPLACERAIT celle du corps : le refus
               * `budget` ou `verrou` que l'appelant doit lire disparaîtrait au
               * profit d'une panne d'entretien de rendu, et avec lui les
               * `detail.ids` des traits déjà posés. Ces deux appels sont de
               * l'ENTRETIEN — une tuile à recuire, une frame à redemander — et
               * l'entretien ne parle pas plus fort que le travail. Il se
               * journalise et il se tait.
               *
               * ⚠️ DEUX `try` ET NON UN SEUL, et la différence est la frame :
               * sous un `try` commun, un échec de `rafraichirEmprise` sautait
               * `repeindre`, donc l'encre déjà posée par ce pas restait à
               * l'écran telle qu'elle était — invisible jusqu'à ce qu'un autre
               * geste salisse la vue. Une panne de tuile ne doit pas coûter la
               * repeinture ; c'est le geste le moins cher et le plus visible
               * des deux.
               */
              try {
                // UNE fois par pas, jamais par trait — voir `Emprise`.
                if (!emprise.vide) {
                  hote.rafraichirEmprise({
                    wx0: emprise.wx0, wy0: emprise.wy0, wx1: emprise.wx1, wy1: emprise.wy1, layerId,
                  })
                }
              } catch (entretien) {
                console.warn('[encre] dessin.chemins : invalidation d’emprise en échec après un pas', entretien)
              }
              try {
                hote.repeindre()
              } catch (entretien) {
                console.warn('[encre] dessin.chemins : repeinture refusée après un pas', entretien)
              }
            }
          },
          sortie() {
            if (e.objet !== undefined && nommer !== null) nommer(ids, e.objet)
            return { ids, boite: boiteDesTraits(hote, ids, r), opId: ids.length }
          },
          /** Ce que la file met dans le refus quand « Couper » vide la file. */
          annule() {
            return { ids: [...ids], poses: ids.length, demandes: e.chemins.length }
          },
        }
      },
    },
    {
      nom: 'dessin.trait', mutante: true,
      entree: SCHEMA_TRAIT,
      description:
        'Pose UN trait à partir de points bruts [[x, y, p?], …] dans le cadre. Le niveau brut : rejeu de gestes, bancs bit-identiques au semis.',
      /**
       * ATOMIQUE, ET BORNÉ PAR SON SCHÉMA. `executer` est réservé à ce qui est
       * borné par construction (contrat de `file.ts`) : `points` porte son
       * `max` = `POINTS_MAX_BEZIER`, donc le coût de cette commande a un
       * plafond connu à l'écriture du schéma — un trait, jamais un lot.
       */
      executer: (e: EntreeTrait) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        refuserZoomHorsButee(r)
        // Le nœud est matérialisé par `addStroke`, à la naissance du trait —
        // voir la note de `dessin.chemins`.
        const layerId = calqueVise(e.calqueId)
        if (e.profil !== undefined && (e.style !== undefined || e.brosse !== undefined || e.taille !== undefined)) {
          /**
           * DEUX FAÇONS DE DIRE LA MÊME CHOSE, ET UNE SEULE GAGNERAIT — donc on
           * refuse. `profil` court-circuite `profilDuStyle` par construction :
           * accepter `profil` ET `brosse` laisserait la brosse demandée
           * disparaître en silence, et le modèle lirait un succès amputé. Le
           * refus NOMME l'alternative.
           */
          throw erreur('entree-invalide',
            'profil : l’échappatoire brute exclut `style`, `brosse` et `taille` — donne l’un OU l’autre')
        }
        /**
         * `profil` — L'ÉCHAPPATOIRE BRUTE, et elle a une raison unique : rendre
         * `dessin.trait` capable de reproduire un enregistrement EXISTANT au bit
         * près (le semis, un rejeu, un `.encre` relu). Le construire par
         * `profilDuStyle` y ajouterait les champs de `brushParams` et l'égalité
         * ne serait plus qu'approximative. Les champs absents restent ABSENTS
         * de l'objet stocké : c'est ce qui rend l'identité littérale.
         */
        const p = e.profil !== undefined
          ? { brosse: e.profil as unknown as BrushOptions,
              couleur: e.couleur ?? '#000000', alpha: e.opacite ?? 1 }
          : profilDuStyle(kit(), e, hote)
        const t = triadePourAddStroke(r, e.points)
        const id = hote.poserTrait({
          points: t.points, ox: t.ox, oy: t.oy, drawZoom: t.drawZoom,
          brosse: p.brosse, couleur: p.couleur, alpha: p.alpha, layerId, nd: t.nd,
        })
        noterAjout(id)
        compteurs.trait()
        const s = hote.strokes[id]
        if (s !== undefined) {
          hote.rafraichirEmprise({ wx0: s.wx0, wy0: s.wy0, wx1: s.wx1, wy1: s.wy1, layerId })
        }
        hote.repeindre()
        return { id, opId: id }
      },
    },
  ] as Commande<never, unknown>[]
}
