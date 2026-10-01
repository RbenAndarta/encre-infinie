import { OBJET_MEMBRES_MAX, fiche, erreur, type Cadre, type CadreResolu, type Commande } from '../schema'
import { boiteDesTraits, resoudreCadre } from '../cadre'
import type { RegistreObjets } from '../objets'
import type { ApiHote } from '../hote'
import type { Session } from './session'

/**
 * LE PLAFOND DE RETOUCHE — combien de traits une commande d'objet accepte de
 * réécrire d'un coup.
 *
 * ⚠️ IL EST PLUS BAS QUE `OBJET_MEMBRES_MAX` (2 048) PARCE QU'IL MESURE AUTRE
 * CHOSE. Nommer coûte une écriture de champ par trait ; retoucher coûte une
 * RE-TESSELLATION par trait (`setStrokeGeometry`), c'est-à-dire deux ordres de
 * grandeur de plus. Le contrat de `file.ts` demande que le coût d'une commande
 * atomique soit borné À L'ÉCRITURE DU SCHÉMA : le voici, et il l'est par ce
 * nombre plutôt que par une découpe — découper une transformation laisserait un
 * objet à moitié agrandi sans op d'historique qui le décrive, ce que toute
 * cette conception refuse (leçon n°36).
 *
 * La sortie, quand un dessin le dépasse, est celle que la convention de nommage
 * offre déjà : `maison/toit`, `maison/mur`, et l'on retouche par morceaux. Le
 * refus le dit.
 */
export const OBJET_RETOUCHE_MAX = 256

export function commandesObjets(
  hote: ApiHote,
  session: Session,
  registre: () => RegistreObjets,
  /** Range le registre sur le disque — après CHAQUE écriture, jamais avant. */
  enregistrer: () => void,
): Commande<never, unknown>[] {
  /**
   * DE UN NOM À DES IDS, avec les trois refus qui vont avec — et ils sont
   * NOMMÉS et CHIFFRÉS, parce qu'ils se corrigent différemment : relire la
   * liste des objets, redessiner, ou découper le nom.
   */
  const idsDe = (nom: string, retessellation: boolean): { ids: number[]; groupId: number } => {
    const o = registre().parNom(nom)
    if (o === null) {
      const connus = registre().lister().map((x) => x.nom)
      throw erreur('inconnu',
        `objet « ${nom} » inconnu — ${connus.length === 0 ? 'aucun objet n’est nommé pour l’instant' : `connus : ${connus.join(', ')}`}`)
    }
    const ids = hote.idsParGroupe([o.groupId]).get(o.groupId) ?? []
    if (ids.length === 0) throw erreur('inconnu', `l’objet « ${nom} » ne contient plus aucun trait vivant`)
    /**
     * ⚠️ DEUX PLAFONDS, ET CHACUN MESURE CE QU'IL COÛTE. Le petit
     * (`OBJET_RETOUCHE_MAX`) ne vaut QUE pour l'échelle et la rotation, qui
     * re-tessellent chaque trait ; la couleur, le déplacement et la suppression
     * coûtent une écriture de champ par trait et vivent sous le plafond de
     * MEMBRES, celui-là même que `objets.nommer` accepte.
     *
     * Les appliquer tous les deux au petit chiffre avait une conséquence
     * absurde : `dessin.chemins { objet }` peut poser en un appel jusqu'à
     * 64 × 64 = 4 096 traits sous un nom, soit DEUX FOIS `OBJET_MEMBRES_MAX` —
     * et l'objet ainsi créé n'était ensuite ni déplaçable ni SUPPRIMABLE par
     * son nom. Le refus lui conseillait même de
     * « nommer en morceaux », ce qui ne veut rien dire pour une suppression.
     */
    const plafond = retessellation ? OBJET_RETOUCHE_MAX : OBJET_MEMBRES_MAX
    if (ids.length > plafond) {
      throw erreur('budget', retessellation
        ? `l’objet « ${nom} » porte ${ids.length} traits, au-delà des ${plafond} qu’une mise à l’échelle ou une rotation ` +
          `redessine en un pas — nomme-le en morceaux (le « / » est fait pour ça : ${nom}/haut, ${nom}/bas) et ` +
          'transforme-les l’un après l’autre'
        : `l’objet « ${nom} » porte ${ids.length} traits, au-delà des ${plafond} qu’une commande touche en un pas — ` +
          'découpe-le en plusieurs objets nommés, ou agis calque par calque')
    }
    return { ids, groupId: o.groupId }
  }

  /**
   * LE NŒUD COMMUN D'UN OBJET, ou un refus. Un déplacement se dit en unités du
   * CADRE et s'applique en unités MONDE d'un nœud : si les traits de l'objet ne
   * vivent pas tous dans le nœud du cadre, additionner les deux serait le piège
   * d'unité n°50 dans sa forme la plus coûteuse — le dessin partirait à un
   * endroit qui n'existe pas, et la sortie annoncerait un succès.
   *
   * L'état est réel : un objet peut être nommé sur des traits nés à des
   * profondeurs différentes. Il est rare, il refuse, et il se corrige en
   * donnant un `cadre` du bon nœud.
   */
  const memeNoeudQueLeCadre = (nom: string, ids: readonly number[], r: CadreResolu): void => {
    for (const id of ids) {
      const nd = hote.noeudDuTrait(id)
      if (nd !== null && nd !== r.nd) {
        throw erreur('entree-invalide',
          `l’objet « ${nom} » a un trait né dans le nœud ${nd}, alors que le cadre est celui du nœud ${r.nd} — ` +
          'les unités des deux ne s’additionnent pas ; donne un cadre de ce nœud-là (cadre.nd) pour le retoucher')
      }
    }
  }

  /**
   * ON NE RETOUCHE PAS CE QUE LA MAIN EST EN TRAIN DE DÉPLACER.
   *
   * Un trait en glissement est SORTI de son champ de chunks pour la durée du
   * geste ; les chemins de retouche (`moveStrokes`, `setStrokeGeometry`) le
   * rendraient au champ au milieu du déplacement, là où le moteur, lui, écrit
   * la géométrie à la main puis referme le geste d'un bloc. Refuser coûte un
   * refus pendant une salve de flèches ; ne pas refuser coûte un trait rendu au
   * champ à l'instant où la main le bouge.
   */
  const pasEnGlissement = (nom: string, ids: readonly number[]): void => {
    const id = hote.enGlissement(ids)
    if (id !== null) {
      throw erreur('verrou',
        `le trait ${id} de l’objet « ${nom} » est en cours de déplacement à la main — termine le geste avant de le retoucher`)
    }
  }

  return [
    {
      ...fiche('objets.lister'),
      executer: (e: { cadre?: Cadre }) => {
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        const objets = registre().lister()
        // UN SEUL balayage du document pour tous les objets — voir la note de
        // `ApiHote.idsParGroupe`.
        const parGroupe = hote.idsParGroupe(objets.map((o) => o.groupId))
        return {
          objets: objets.map((o) => {
            const ids = parGroupe.get(o.groupId) ?? []
            const s = ids.length > 0 ? hote.strokes[ids[0]!] : undefined
            return {
              nom: o.nom,
              tags: o.tags,
              ids,
              calqueId: s?.layerId ?? null,
              /** `null` quand l'objet n'a plus de trait vivant DANS ce cadre —
               * jamais une boîte à zéro, qui désignerait un point du dessin. */
              boite: boiteDesTraits(hote, ids, r),
            }
          }),
        }
      },
    },
    {
      ...fiche('objets.nommer'),
      executer: (e: { ids: number[]; nom: string; tags?: string[] }) => {
        const vivants = e.ids.filter((id) => {
          const s = hote.strokes[id]
          return s !== undefined && !s.deleted
        })
        if (vivants.length === 0) throw erreur('inconnu', 'aucun de ces ids ne désigne un trait vivant')
        /**
         * UN NOM DÉJÀ PRIS GARDE SON GROUPE, et c'est ce qui permet d'AJOUTER à
         * un objet en le renommant : `objets.nommer` avec le nom d'un objet
         * existant fait entrer les traits donnés dans SON groupe, au lieu d'en
         * fabriquer un second que le premier nom ne désignerait plus. Ses tags
         * survivent aussi, sauf si l'appel en donne d'autres.
         */
        const existant = registre().parNom(e.nom)
        const gid = existant?.groupId ?? hote.nouveauGroupe()
        /**
         * ⚠️ NOMMER PEUT AMPUTER UN AUTRE OBJET, ET IL FAUT LE DIRE. Un trait
         * n'appartient qu'à UN groupe (règle du moteur, `types.ts`) : le ranger
         * ici le retire de là-bas, et l'objet d'origine perd des membres —
         * silencieusement jusqu'ici, ce qui obligeait le modèle à relister pour
         * s'en apercevoir.
         *
         * Relevé AVANT le groupement, sur les groupes que les traits portent
         * encore. Le champ reste VIDE dans le cas courant, qui est celui de
         * traits jamais nommés.
         */
        const amputes = new Set<number>()
        for (const id of vivants) {
          const g = hote.strokes[id]?.groupId
          if (g !== undefined && g !== gid) amputes.add(g)
        }
        const retiresDe = amputes.size === 0
          ? []
          : registre().lister().filter((o) => amputes.has(o.groupId)).map((o) => o.nom)
        const opId = hote.grouperTraits(vivants, gid)
        registre().nommer(e.nom, gid, e.tags ?? existant?.tags ?? [])
        enregistrer()
        return {
          nom: e.nom,
          ids: hote.idsParGroupe([gid]).get(gid) ?? [],
          poses: vivants.length,
          retiresDe,
          opId,
        }
      },
    },
    {
      ...fiche('objets.modifier'),
      executer: (e: {
        cadre?: Cadre
        nom: string
        couleur?: string
        deplacer?: { dx: number; dy: number }
        echelle?: { k: number; cx?: number; cy?: number }
        rotation?: number
      }) => {
        const geometrique = e.deplacer !== undefined || e.echelle !== undefined || e.rotation !== undefined
        if (e.couleur === undefined && !geometrique) {
          throw erreur('entree-invalide',
            'objets.modifier : donne au moins couleur, deplacer, echelle ou rotation')
        }
        // Le petit plafond ne vaut QUE si une échelle ou une rotation est
        // demandée : elles seules re-tessellent chaque trait.
        const { ids } = idsDe(e.nom, e.echelle !== undefined || e.rotation !== undefined)
        /**
         * LE CADRE DE L'APPEL L'EMPORTE SUR CELUI DE LA SESSION, sans le
         * changer — la règle d'`objets.lister` et de `document.*`, appliquée
         * ici parce que le refus de nœud y ENVOIE : « donne un cadre de ce
         * nœud-là ». `session.cadre` ne sait pas désigner un nœud profond sans
         * devenir le cadre par défaut de tout ce qui suit.
         */
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        /**
         * ⚠️ TOUT CE QUI PEUT REFUSER SE CALCULE ICI, AVANT LA PREMIÈRE
         * ÉCRITURE — les deux gardes ET les trois conversions.
         *
         * La version d'origine posait la garde de nœud entre la recoloration et
         * le déplacement ; corrigée, elle laissait trois refus DERRIÈRE la
         * première mutation : la finitude du déplacement converti, la boîte
         * introuvable, et la finitude du centre d'échelle. `objets.modifier
         * { nom, couleur, deplacer: { dx: 1e308 } }` recolorait donc, poussait
         * son pas, PUIS refusait — exactement le défaut qu'on venait de fermer
         * une branche plus loin.
         *
         * Les trois sont des CALCULS PURS : rien n'oblige à les faire au milieu
         * des mutations. Ils remontent, le corps ne garde que les écritures, et
         * la propriété devient structurelle plutôt que surveillée — « un refus
         * laisse l'état inchangé » ne dépend plus de l'ordre dans lequel un
         * futur champ sera ajouté.
         *
         * `cos`/`sin` du cadre, une fois pour les deux conversions : elles
         * décrivent le même cadre.
         */
        const co = Math.cos(r.a)
        const si = Math.sin(r.a)
        if (geometrique) {
          memeNoeudQueLeCadre(e.nom, ids, r)
          pasEnGlissement(e.nom, ids)
        }
        /**
         * UNITÉS DE CADRE → UNITÉS MONDE : `u`, ET la rotation du cadre. Un
         * cadre de repère est penché quand la vue mémorisée l'était ; ses axes
         * sont alors ceux de l'écran à cette pose. La formule est exactement
         * celle que `versMonde` applique aux POINTS — elle s'applique ici au
         * VECTEUR, sans son origine (leçon n°50 : deux nombres d'un référentiel
         * différent ne s'additionnent pas).
         *
         * La finitude se teste malgré les bornes du schéma : celui-ci borne ce
         * que le MODÈLE écrit, ce test borne ce que le CADRE en fait — un `u`
         * énorme sort du domaine à partir d'entrées pourtant valides.
         */
        let deplacement: { dx: number; dy: number } | null = null
        if (e.deplacer !== undefined) {
          const dx = (e.deplacer.dx * co + e.deplacer.dy * si) * r.u
          const dy = (e.deplacer.dy * co - e.deplacer.dx * si) * r.u
          if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
            throw erreur('entree-invalide',
              `deplacer : ce déplacement ne s’exprime pas dans ce cadre (${dx}, ${dy} en unités monde) — réduis-le, ou choisis un cadre plus large`)
          }
          deplacement = { dx, dy }
        }
        /**
         * LE CENTRE PAR DÉFAUT EST CELUI DE LA BOÎTE, et il se convertit par
         * `versMonde` (l'origine du cadre COMPTE, contrairement au vecteur de
         * déplacement juste au-dessus). `cx`/`cy` sont en unités de cadre,
         * comme tout ce que le modèle écrit.
         */
        let transformation: { centre: { x: number; y: number }; k: number; theta: number } | null = null
        if (e.echelle !== undefined || e.rotation !== undefined) {
          const b = boiteDesTraits(hote, ids, r)
          if (b === null) throw erreur('inconnu', `l’objet « ${e.nom} » n’a pas de boîte mesurable dans ce cadre`)
          /**
           * ⚠️ LE CENTRE PAR DÉFAUT SUIT LE DÉPLACEMENT DU MÊME APPEL, et c'est
           * un correctif, pas un raffinement. La boîte est lue AVANT que le
           * déplacement soit appliqué (tout ce qui peut refuser se calcule
           * d'abord) ; s'en servir telle quelle faisait tourner et grossir
           * l'objet autour d'un centre PÉRIMÉ, celui d'avant le déplacement.
           * `{ deplacer: { dx: 120 }, echelle: { k: 2 } }` envoyait alors la
           * boîte à c₀ + 2·120 au lieu de c₀ + 120 — le double du déplacement
           * demandé, en répondant `ok`, sans un mot.
           *
           * `b` et `deplacer` sont tous deux en unités de CADRE : l'addition est
           * homogène, et elle a lieu AVANT toute écriture, donc la propriété
           * « toutes les gardes avant la première mutation » tient toujours.
           *
           * ⚠️ UN CENTRE EXPLICITE, LUI, NE BOUGE PAS. `cx`/`cy` désignent un
           * point du CADRE, pas un point de l'objet : le modèle qui écrit
           * `cx: 500` veut dire « autour de l'abscisse 500 », et le déplacement
           * qu'il demande dans le même appel n'y change rien.
           */
          const cf = {
            x: e.echelle?.cx ?? b.x + b.w / 2 + (e.deplacer?.dx ?? 0),
            y: e.echelle?.cy ?? b.y + b.h / 2 + (e.deplacer?.dy ?? 0),
          }
          const centre = {
            x: r.xm + (cf.x * co + cf.y * si) * r.u,
            y: r.ym + (cf.y * co - cf.x * si) * r.u,
          }
          if (!Number.isFinite(centre.x) || !Number.isFinite(centre.y)) {
            throw erreur('entree-invalide',
              `echelle : le centre (${cf.x}, ${cf.y}) ne s’exprime pas dans ce cadre — donne un cadre utilisable`)
          }
          transformation = { centre, k: e.echelle?.k ?? 1, theta: ((e.rotation ?? 0) * Math.PI) / 180 }
          // Une IMAGE que cette matrice rendrait illisible (calque-image T2) : refus
          // ICI, avant la première écriture, comme les trois conversions au-dessus.
          const refus = hote.refusTransformation(ids, centre, transformation.k, transformation.theta)
          if (refus !== null) {
            throw erreur('entree-invalide', `echelle/rotation : une image deviendrait illisible (${refus})`)
          }
        }

        /* ── À partir d'ici, plus rien ne refuse : on n'écrit que du sûr. ── */
        const ops: number[] = []
        if (e.couleur !== undefined) {
          // `null` = la couleur demandée est déjà celle de tous les traits :
          // aucun pas n'est poussé, et `operations` le dit.
          const op = hote.recolorerTraits(ids, e.couleur)
          if (op !== null) ops.push(op)
        }
        if (deplacement !== null) ops.push(hote.deplacerTraits(ids, deplacement.dx, deplacement.dy))
        if (transformation !== null) {
          const op = hote.transformerObjet(ids, transformation.centre, transformation.k, transformation.theta)
          if (op !== null) ops.push(op)
        }
        hote.repeindre()
        /**
         * L'`opId` RENDU EST CELUI DU DERNIER PAS POUSSÉ — celui qu'un premier
         * `historique.annuler` retirera. Une commande qui combine couleur et
         * échelle en pousse DEUX, donc coûte deux annulations : `operations` le
         * dit, plutôt que de le laisser deviner. Sous un lot ouvert, les deux
         * portent le même identifiant et partent ensemble.
         */
        return { nom: e.nom, ids, operations: ops.length, opId: ops[ops.length - 1] ?? null }
      },
    },
    {
      ...fiche('objets.supprimer'),
      executer: (e: { nom: string }) => {
        // Gomme LOGIQUE : rien n'est re-tessellé, donc le plafond de MEMBRES.
        const { ids } = idsDe(e.nom, false)
        const opId = hote.effacerTraits(ids)
        /**
         * LE NOM PART, L'ENCRE REVIENT AVEC ⌘Z, ET LE NOM NE REVIENT PAS.
         * C'est une asymétrie assumée : le registre n'est pas dans
         * l'historique (il est rangé avec le document, comme les repères), et
         * l'y mettre demanderait une op de plus dont l'annulation devrait
         * s'accorder avec celle des groupes de traits. La conséquence est
         * bornée et réparable — `objets.nommer` repose le nom sur les mêmes
         * traits, dont le `groupId` a survécu à la gomme logique. Écrit ici
         * pour que ce soit une divergence connue, pas une surprise.
         */
        registre().oublier(e.nom)
        enregistrer()
        hote.repeindre()
        return { nom: e.nom, traits: ids.length, opId }
      },
    },
  ] as Commande<never, unknown>[]
}
