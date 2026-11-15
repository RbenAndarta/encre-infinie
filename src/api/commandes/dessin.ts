import {
  CHAMPS_PAR_FORME, REQUIS_PAR_FORME, fiche, erreur, geometrieDe,
  type Cadre, type CadreResolu, type Commande, type Forme,
} from '../schema'
/**
 * ⚠️ TOUTE LA GÉOMÉTRIE DE `dessin.primitive` VIENT D'ICI. Cette liste
 * d'imports EST la preuve lisible de la propriété que la tranche annonce : rien
 * dans ce fichier ne construit un point de forme, il n'y a que des appels.
 */
import {
  POINTS_MAX_BEZIER, TOL_PRIMITIVE, arcPoints, bezierPoints, ellipsePoints, ellipseSegments,
  estFerme, etoilePoints, linePoints, polyPoints, polygonePoints, rectArrondiPoints, rectPoints,
  tournerPoints,
} from '../../primitives'
/**
 * ⚠️ LE SEUL IMPORT DE CE FICHIER QUI NE SOIT PAS DE LA GÉOMÉTRIE — et il est
 * là pour la même raison que la liste ci-dessus : `brosseFermee` est le SEUL
 * producteur de « cette brosse, pour un tracé fermé » du dépôt, partagé avec la
 * cristallisation QuickShape de `main.ts`. Le recopier ici en ferait un second,
 * donc une divergence en attente (leçon n°66).
 */
import { brosseFermee } from '../../tessellate'
import { estApiErreur } from '../file'
import { boiteDesTraits, mondeX, mondeY, resoudreCadre, triadePourAddStroke, versMonde, versMondeDans } from '../cadre'
import { echantillonnerChemin, type CheminEchantillonne, type ProfilPression } from '../chemin'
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
 * L'ENTRÉE DE `dessin.primitive`, TELLE QUE LE SCHÉMA L'A DÉJÀ VALIDÉE.
 *
 * Tous les champs géométriques y sont optionnels, et ce n'est pas un relâchement
 * : c'est `REQUIS_PAR_FORME` qui dit lesquels sont obligatoires, forme par
 * forme, et le type ne sait pas exprimer cette dépendance. Les déclarer requis
 * ici obligerait à en fournir dix pour poser une ligne.
 */
interface EntreePrimitive {
  cadre?: Cadre
  calqueId?: number
  objet?: string
  forme: Forme
  style?: string
  brosse?: string
  taille?: number
  couleur?: string
  opacite?: number
  pression?: number
  /**
   * ⚠️ LES CHAMPS GÉOMÉTRIQUES SONT DÉCLARÉS ICI, TOUS, ET C'EST UNE GARDE DE
   * COMPILATION, pas de la décoration. Ils étaient lus à travers un
   * `Record<string, unknown>` indexé par des chaînes libres : une faute de
   * frappe — `n('cx1')` au lieu de `n('cx')` — rendait `undefined as number`,
   * donc `NaN` dans TOUS les points de la forme, posés sans un mot (classe
   * d'échec documentée à `main.ts:1484`). Déclarés, `tsc` refuse la frappe
   * fautive, et `ChampNombre` en dérive la liste au lieu de la réénumérer
   * (leçon n°79).
   *
   * Optionnels, et ce n'est pas un relâchement : c'est `REQUIS_PAR_FORME` qui
   * dit lesquels sont obligatoires, forme par forme, et le type ne sait pas
   * exprimer cette dépendance. Les déclarer requis obligerait à en fournir dix
   * pour poser une ligne.
   */
  x1?: number
  y1?: number
  x2?: number
  y2?: number
  cx1?: number
  cy1?: number
  cx2?: number
  cy2?: number
  cx?: number
  cy?: number
  r?: number
  rx?: number
  ry?: number
  cote?: number
  coins?: number
  cotes?: number
  branches?: number
  rExt?: number
  rInt?: number
  a0?: number
  a1?: number
  rotation?: number
  sommets?: number[][]
}

/**
 * LES CHAMPS NUMÉRIQUES DE L'ENTRÉE, DÉRIVÉS DU TYPE et jamais réénumérés
 * (leçon n°79). Tout `K` dont la valeur accepte un `number` en fait partie ;
 * `sommets`, `forme`, `objet` et `cadre` en sont exclus par construction.
 *
 * C'est ce qui donne au lecteur de champ ci-dessous sa garde : `n('cx1')` sur
 * une forme qui n'a pas de `cx1` reste une faute de FRAPPE possible, mais
 * `n('cxx1')` ne compile plus.
 */
type ChampNombre = {
  [K in keyof EntreePrimitive]-?: number extends EntreePrimitive[K] ? K : never
}[keyof EntreePrimitive]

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
interface Emprise { wx0: number; wy0: number; wx1: number; wy1: number; vide: boolean; nd: number }
function empriseVide(): Emprise {
  return { wx0: Infinity, wy0: Infinity, wx1: -Infinity, wy1: -Infinity, vide: true, nd: 0 }
}
/**
 * ⚠️ UNE EMPRISE, UN NŒUD (A99 a1) : ses bornes sont dans les unités du nœud de
 * naissance, et l'union de deux nœuds ne veut rien dire (n°50). Les traits d'un
 * pas naissent tous dans le nœud du repère de la requête ; un trait d'un AUTRE
 * nœud (jamais vu) fait d'abord vider l'emprise courante — une invalidation de
 * plus, jamais une union fausse.
 */
function etendreEmprise(e: Emprise, hote: ApiHote, id: number): void {
  const s = hote.strokes[id]
  if (s === undefined) return
  const nd = s.nd ?? 0
  if (!e.vide && nd !== e.nd) {
    // de l'ENTRETIEN, comme au `finally` de `dessin.chemins` : il se journalise
    // et se tait, jamais il ne remplace l'erreur du travail
    try {
      hote.rafraichirEmprise({ wx0: e.wx0, wy0: e.wy0, wx1: e.wx1, wy1: e.wy1, nd: e.nd, layerId: s.layerId })
    } catch (entretien) {
      console.warn('[encre] dessin : invalidation d’emprise en échec (changement de nœud dans un pas)', entretien)
    }
    e.wx0 = Infinity
    e.wy0 = Infinity
    e.wx1 = -Infinity
    e.wy1 = -Infinity
    e.vide = true
  }
  e.nd = nd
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

/**
 * LE PAS DE TEMPS MAXIMAL D'UNE FRAME DU RYTHME VIVANT, en ms — la même valeur
 * que le `maxElapsedMS` du ticker de Pixi (minFPS 10), et pour la même raison :
 * après un hoquet, on ÉTIRE le mouvement dans le temps au lieu de le rattraper
 * d'un bond.
 */
const DT_MAX_MS = 100

/** « 10^N » au-delà de 10⁴ — la même lecture que le toast de butée du moteur. */
function echelle(z: number): string {
  if (!Number.isFinite(z)) return '∞'
  return z < 1e4 ? String(Math.round(z * 1000) / 1000) : `10^${Math.round(Math.log10(z))}`
}

/**
 * COMBIEN DE TEMPS `dessin.texte` ATTEND SES POLICES AVANT DE REFUSER.
 *
 * ⚠️ L'ATTENTE A CHANGÉ DE PLACE, ET C'EST TOUT L'OBJET DE CE CHIFFRE. Elle
 * avait lieu dans `appeler`, AVANT la mise en file : le `await` rendait la main
 * à la boucle d'événements, si bien qu'un `dessin.texte` soumis avant un
 * `dessin.chemins` entrait en file APRÈS lui. La file est un FIFO, elle promet
 * l'ordre de SOUMISSION, et le premier appel d'une session — celui qui paie les
 * 176 ko de fontes — le cassait silencieusement : le texte se posait sous les
 * traits censés venir après, avec des `opId` dans le désordre. Un ordre qui
 * dépend du cache du navigateur est indiscernable d'un bug (leçon n°64).
 *
 * L'attente est donc DANS le pas, où elle ne double personne. Elle a un délai
 * maximal parce qu'un pas ne peut pas attendre indéfiniment : un `fetch` de
 * fontes qui ne revient jamais tiendrait la tête de file pour toujours, et la
 * file entière avec elle. Cinq secondes : les fontes sont EMBARQUÉES (aucun
 * réseau tiers), donc ce délai n'est pas un budget de téléchargement mais une
 * borne de panne — au-delà, quelque chose est cassé et le dire vaut mieux que
 * de se taire. `budget` et non `interne` : la façade n'a pas de bug, elle n'a
 * pas eu ce qu'il lui faut à temps, et le message dit de rappeler.
 */
const POLICES_ATTENTE_MAX_MS = 5000

export function commandesDessin(
  hote: ApiHote,
  session: Session,
  kit: () => Kit,
  /**
   * Pousse l'op d'un trait posé (dans le lot ouvert s'il y en a un) et rend
   * l'`opId` du pas d'annulation auquel elle appartient — voir `Commande` dans
   * `schema.ts` pour ce que ce nombre promet.
   */
  noterAjout: (id: number) => number,
  /**
   * Nomme d'un coup ce qui vient d'être posé, et rend l'`opId` du pas de
   * GROUPEMENT qu'elle pousse — `null` tant que la porte n'est pas branchée.
   *
   * ⚠️ CE RETOUR N'EST PAS DÉCORATIF. Hors lot, nommer pousse une op APRÈS les
   * `add` des traits : c'est donc ELLE que le premier `historique.annuler`
   * défait, et rendre l'`opId` du dernier trait posé aurait désigné un pas qu'il
   * faut annuler DEUX fois pour atteindre. Sous un lot, les deux valent
   * l'identifiant du lot et le choix ne change rien.
   */
  nommer: ((ids: number[], nom: string) => number | null) | null,
  /**
   * Les deux compteurs du rythme vivant (branchés plus tard). Ils vivent sur la
   * file, parce que c'est elle que le banc interroge — et une règle non comptée
   * par l'instrument n'est qu'une intention (leçon n°104). En T2 : deux
   * fonctions vides, le rythme `vivant` n'existant pas encore.
   */
  compteurs: { point(): void; trait(): void },
  /**
   * LES POLICES EMBARQUÉES, DEMANDÉES ET MÉMOÏSÉES PAR `creerApi`. Appelée par
   * `dessin.texte` DEPUIS SON PAS, jamais depuis `appeler` — voir la note de
   * `POLICES_ATTENTE_MAX_MS`.
   */
  polices: () => Promise<void>,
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

  /**
   * POURQUOI CE CADRE NE PEUT PAS SE DESSINER AU RYTHME VIVANT — ou `null`
   * quand il le peut. Les deux refus sont des impossibilités, et le message
   * les dit à l'appelant plutôt que de le laisser deviner un ralenti absent.
   */
  const refusDuVivant = (r: CadreResolu): string | null => {
    /**
     * ⚠️ LA CAMÉRA DOIT ÊTRE AU REPOS, ET C'EST LA PREMIÈRE CONDITION.
     *
     * Le trait vif fige la pose au départ et refuse dès qu'elle bouge (sinon
     * l'encre sortirait avec une marche). Or une caméra qui vient d'être
     * pannée GLISSE encore pendant ~90 ms, et une qui vient d'être visée
     * converge sur plusieurs frames : démarrer là-dedans ferait échouer le
     * premier pas À COUP SÛR, avec un `annule` que l'appelant n'a rien fait
     * pour mériter. On retombe donc sur `instant` — la commande POSE, elle ne
     * refuse pas — et on dit pourquoi.
     */
    if (!hote.cameraAuRepos()) {
      return 'la caméra bouge encore (voyage ou inertie) — pose instantanée, réessaie quand elle est arrivée'
    }
    const nd = hote.noeudCourant()
    if (r.nd !== nd) {
      return `le cadre est dans le nœud ${r.nd}, la caméra dans le nœud ${nd} — pose instantanée`
    }
    /**
     * ⚠️ LA VISIBILITÉ SE MESURE SUR LES QUATRE COINS, pas sur le centre : un
     * cadre plus grand que l'écran a son centre dehors aussi souvent que
     * dedans. On projette la boîte du cadre et on demande si elle CROISE la
     * fenêtre — c'est la question qu'on pose vraiment.
     */
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    const cam = hote.camera
    /**
     * LES QUATRE COINS SANS GABARIT : le tableau littéral était alloué — avec
     * ses quatre paires — à CHAQUE appel, c'est-à-dire une fois par commande
     * vivante et une fois par sous-chemin. Deux ternaires coûtent moins qu'un
     * tableau de tableaux, et le motif est celui de tout le fichier.
     * k : 0 → (0, 0), 1 → (1000, 0), 2 → (1000, h), 3 → (0, h).
     */
    for (let k = 0; k < 4; k++) {
      const fx = k === 1 || k === 2 ? 1000 : 0
      const fy = k >= 2 ? r.hUnites : 0
      versMondeDans(r, fx, fy)
      if (!hote.mondeVersEcran(mondeX, mondeY, r.nd)) {
        return 'le cadre ne se projette pas à l’écran — pose instantanée'
      }
      if (cam.ecrX < x0) x0 = cam.ecrX
      if (cam.ecrX > x1) x1 = cam.ecrX
      if (cam.ecrY < y0) y0 = cam.ecrY
      if (cam.ecrY > y1) y1 = cam.ecrY
    }
    if (x1 < 0 || y1 < 0 || x0 > cam.viewW || y0 > cam.viewH) {
      return 'le cadre est hors de la vue — le rythme vivant existe pour être regardé, pose instantanée'
    }
    return null
  }

  /**
   * LE PILOTE DU RYTHME VIVANT.
   *
   * Il avance le long du chemin DÉJÀ ÉCHANTILLONNÉ, à `vitesse` unités de
   * cadre par seconde, et pousse chaque position atteinte dans le ruban
   * PROVISOIRE — le même que la main. Arrivé au bout d'un sous-chemin, il
   * appelle la fin de trait ORDINAIRE. Le trait qui en sort n'est pas « comme »
   * un trait de la main : c'en est un, avec son fondu, son Ruler Snap, sa
   * symétrie et son op d'historique — celle que la fin de trait pousse
   * elle-même, et c'est pourquoi ce pilote n'appelle JAMAIS `noterAjout` (elle
   * pousserait une seconde op `add` pour le même trait, et il faudrait deux ⌘Z
   * pour le retirer).
   *
   * ⚠️ IL TRAVAILLE EN PX ÉCRAN, parce que c'est l'unité du ruban. La
   * conversion passe par `versMonde` puis `mondeVersEcran`, dans le nœud du
   * cadre — qui est celui de la caméra, `refusDuVivant` l'a vérifié, et le
   * pilote le REVÉRIFIE à chaque frame parce que la caméra peut descendre d'un
   * étage entre deux (n°50, sous sa forme la plus coûteuse).
   *
   * ⚠️ IL REND LA MAIN À CHAQUE FRAME SANS CONSOMMER LE BUDGET : le vif est une
   * ATTENTE, pas un travail. Une commande vivante ne peut donc pas faire
   * dépasser les 3 ms — elle pousse quelques points, puis rend `false`.
   *
   * ⚠️ ET UN TRAIT PAR FRAME AU PLUS : un `d` en seize morceaux se dessine en
   * seize gestes, pas en un seul éclair suivi d'une attente.
   */
  function pilotageVivant(
    e: EntreeChemins, r: CadreResolu, layerId: number, ids: number[],
  ): { pas(): boolean; sortie(): unknown; annule(): unknown; vivante: boolean } {
    let iChemin = 0
    let sous: CheminEchantillonne[] | null = null
    let profil: { brosse: BrushOptions; couleur: string; alpha: number } | null = null
    let iSous = 0
    let iPoint = 0
    let commence = false
    let dernierT = 0
    let reste = 0
    let opId: number | null = null
    /**
     * LA LONGUEUR DE `strokes` AU DÉPART DU TRAIT EN COURS — pour retrouver ce
     * qu'une interruption a laissé au document. `window.blur` FINALISE le
     * demi-trait (l'encre posée n'est jamais jetée) : sans ce repère, il
     * n'entrerait ni dans `ids` ni dans le `detail` du refus, et l'appelant
     * aurait un trait au document que rien ne nomme (règle UX de Reda).
     */
    let avantTrait = -1

    /**
     * CADRE → PX ÉCRAN, **SANS ALLOUER** : deux conversions partagées, lues
     * tout de suite dans `cam.ecrX/ecrY`. Appelée une fois par point poussé —
     * un objet par point est ce que le chemin chaud n'accepte pas.
     */
    const cam = hote.camera
    const ecran = (p: readonly number[]): boolean => {
      versMondeDans(r, p[0]!, p[1]!)
      return hote.mondeVersEcran(mondeX, mondeY, r.nd)
    }

    const avancer = (): boolean => {
      const now = performance.now()
      /**
       * ⚠️ UN GESTE DE LA MAIN ENTRE DEUX SOUS-CHEMINS, ET ON S'ARRÊTE AVANT
       * DE TRAVAILLER.
       *
       * L'entrée reste `vivante` tant que la commande est en tête, donc la
       * garde de geste de la file la laisse passer — c'est ce qui permet au
       * ruban d'avancer. Mais entre deux sous-chemins il n'y a PAS de ruban :
       * la frame du posé de Reda voyait alors `echantillonnerChemin` tourner
       * sur le chemin suivant (jusqu'à 4 096 points) avant que `vifDebut` ne
       * refuse — du travail sur la frame qu'il fallait laisser tranquille, et
       * un `verrou` là où tous les autres abandons par la main sont `annule`.
       *
       * Le test ne vaut QUE hors ruban : pendant un trait vif, `gesteEnCours()`
       * est vrai à cause du vif lui-même.
       */
      if (!commence && hote.gesteEnCours()) {
        throw erreur('annule', 'un geste de la main a commencé — le trait vif s’arrête ici')
      }
      /**
       * ⚠️ LA CAMÉRA A-T-ELLE BOUGÉ SOUS NOUS ? C'EST LA GARDE D'UNITÉS DE
       * CETTE TRANCHE (n°50), et elle ne porte pas que sur le NŒUD.
       *
       * `livePoints` est en px ÉCRAN, et la fin de trait convertit avec la
       * caméra de LA FIN. Un pan, une rotation, un zoom ou même la glisse
       * d'inertie entre deux frames font que les points poussés avant et après
       * désignent des endroits différents du papier : le trait sort avec une
       * MARCHE, et la sortie dit « ok ». Sous la main, l'invariant tient tout
       * seul ; ici le trait reste ouvert des secondes, les mains libres.
       *
       * Deux formes, selon qu'un ruban court ou non : tant qu'il court, on
       * compare à la pose FIGÉE au départ ; entre deux traits, on repose les
       * conditions d'entrée du vivant, qui incluent le repos et la visibilité.
       */
      if (commence ? !hote.vifCameraImmobile() : refusDuVivant(r) !== null) {
        throw erreur('annule',
          'la caméra a bougé pendant le trait vif (pan, zoom, rotation ou inertie) — rappelle la commande')
      }
      while (iChemin < e.chemins.length) {
        const c = e.chemins[iChemin]!
        if (sous === null) {
          profil = profilDuStyle(kit(), c, hote)
          sous = echantillonnerChemin(c.d, {
            taille: profil.brosse.size, pression: c.pression ?? 0.5,
          })
          iSous = 0
          commence = false
        }
        if (iSous >= sous.length) {
          sous = null
          iChemin++
          continue
        }
        const pts = sous[iSous]!.points
        // Un sous-chemin sans point ne se dessine pas : `M 100 100` seul en
        // produit un, et poser la pointe dessus laisserait un ruban ouvert.
        if (pts.length === 0) {
          iSous++
          commence = false
          continue
        }
        if (!commence) {
          if (!ecran(pts[0]!)) {
            throw erreur('interne', 'le premier point du chemin ne se projette pas à l’écran')
          }
          avantTrait = hote.strokes.length
          // LE REFUS VIENT DE L'HÔTE, NOMMÉ : « geste en cours » et « calque
          // verrouillé » ne se corrigent pas pareil (leçon n°78).
          const refus = hote.vifDebut({
            x: cam.ecrX, y: cam.ecrY, p: pts[0]![2] ?? 0.5,
            brosse: profil!.brosse, couleur: profil!.couleur, alpha: profil!.alpha, layerId,
          })
          if (refus !== null) throw erreur('verrou', refus)
          compteurs.point()
          commence = true
          iPoint = 1
          reste = 0
          dernierT = now
          // La pointe est POSÉE, et rien d'autre : une main marque un temps
          // avant de partir, et la frame suivante mesurera une vraie durée.
          return false
        }
        /**
         * LE RUBAN EST-IL ENCORE LE NÔTRE ? C'est LA question de l'état
         * transitoire de cette tranche. La main peut l'avoir repris (une
         * pointe posée pendant le vif), ou le moteur l'avoir refermé sans
         * nous (Échap, `window.blur`, `pointercancel`). Continuer à pousser
         * écrirait nos points dans le trait de quelqu'un d'autre.
         */
        if (!hote.vifTientLeRuban()) {
          throw erreur('annule',
            'le trait vif a été interrompu — un geste de la main a repris le canevas (pointe posée, lasso, Échap, perte de focus)')
        }
        /**
         * ⚠️ LE DELTA EST ÉCRÊTÉ À 100 ms, comme le `maxElapsedMS` du ticker de
         * Pixi. Après un onglet masqué, un GC ou une frame de plusieurs
         * secondes, `now - dernierT` vaut la pause ENTIÈRE : une seule frame
         * consommerait tout le sous-chemin (jusqu'à 4 096 points), c'est-à-dire
         * exactement le trait posé d'un bloc que le rythme vivant existe pour
         * ne pas faire — et un pas de file arbitrairement long avec. Le sens
         * conservateur est le bon : mieux vaut un trait qui a l'air de repartir
         * qu'un trait qui se téléporte.
         */
        reste += (Math.min(now - dernierT, DT_MAX_MS) / 1000) * session.vitesse
        dernierT = now
        while (iPoint < pts.length) {
          const a = pts[iPoint - 1]!
          const b = pts[iPoint]!
          const d = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!)
          if (d > reste) break
          reste -= d
          // DEUX CAUSES, DEUX MESSAGES : « le nœud n'est plus projetable » et
          // « le ruban ne nous appartient plus » ne se corrigent pas pareil, et
          // les fondre sous un seul texte envoyait chercher le mauvais coupable.
          if (!ecran(b)) {
            throw erreur('annule',
              `le point du chemin ne se projette plus à l’écran — le nœud ${r.nd} a quitté la chaîne de la caméra`)
          }
          if (!hote.vifPoint(cam.ecrX, cam.ecrY, b[2] ?? 0.5)) {
            throw erreur('annule', 'le ruban vif s’est refermé pendant l’avance du trait')
          }
          compteurs.point()
          iPoint++
        }
        if (iPoint < pts.length) return false // on reprend à la frame suivante
        const fait = hote.vifFin()
        if (fait === null) {
          throw erreur('annule', 'la fin du trait vif a été refusée — le ruban n’était plus le sien')
        }
        compteurs.trait()
        // ⚠️ LES IDS SE LISENT SUR LE DOCUMENT, jamais sur le ruban (n°48) :
        // c'est la fin de trait qui sait combien de traits elle a posés (une
        // symétrie active en pose plusieurs).
        for (const id of fait.ids) ids.push(id)
        if (fait.opId !== null) opId = fait.opId
        avantTrait = -1
        iSous++
        commence = false
        return false
      }
      return true
    }

    return {
      vivante: true,
      pas(): boolean {
        try {
          return avancer()
        } catch (err) {
          /**
           * ⚠️ ON RAMASSE D'ABORD CE QUE L'INTERRUPTION A LAISSÉ AU DOCUMENT.
           * `window.blur` et `pointercancel` passent par `abortGestures()`, qui
           * FINALISE le demi-trait : l'encre est posée, annulable par ⌘Z, et
           * sans ces lignes elle n'apparaîtrait ni dans `ids` ni dans le
           * `detail` du refus — un trait au document que rien ne nomme, donc
           * l'état sans sortie que la règle UX interdit.
           */
          if (avantTrait >= 0) {
            for (let id = avantTrait; id < hote.strokes.length; id++) {
              if (!hote.strokes[id]!.deleted) ids.push(id)
            }
            avantTrait = -1
          }
          // TOUT CHEMIN D'ERREUR REND LE RUBAN ET LE CALQUE EMPRUNTÉ. Sans
          // cette ligne, un refus laisserait un trait vif ouvert sans personne
          // pour le finir — l'état de geste sans sortie de la leçon n°49.
          hote.vifAnnuler()
          throw avecIds(err, ids)
        }
      },
      sortie() {
        const opNom = e.objet !== undefined && nommer !== null ? nommer(ids, e.objet) : null
        hote.repeindre()
        return {
          ids, boite: boiteDesTraits(hote, ids, r), opId: opNom ?? opId,
          rythme: 'vivant', raison: null,
        }
      },
      /** « Couper » du badge : le ruban en cours meurt avec la commande. */
      annule() {
        hote.vifAnnuler()
        return { ids: [...ids], poses: ids.length, demandes: e.chemins.length }
      },
    }
  }

  return [
    {
      ...fiche('dessin.chemins'),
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
         * LE RYTHME VIVANT NE S'APPLIQUE QUE SI LE CADRE EST DEVANT NOUS.
         *
         * Deux conditions, et chacune est une impossibilité, pas une frilosité :
         *  · le cadre doit être dans le nœud de la CAMÉRA — la fin de trait
         *    convertit l'écran vers le nœud du REGARD, donc poser un ruban
         *    d'un autre nœud écrirait l'encre à 2³² de sa place (n°50) ;
         *  · le cadre doit être à l'écran — le rythme vivant existe pour être
         *    REGARDÉ, et l'appliquer hors champ ne fait qu'attendre.
         *
         * Sinon on retombe sur `instant` et on le DIT dans la sortie (règle UX
         * de Reda : un comportement dégradé s'annonce, il ne se devine pas).
         */
        const raisonInstant = session.rythme !== 'vivant' ? null : refusDuVivant(r)
        const vivant = session.rythme === 'vivant' && raisonInstant === null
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
        /**
         * L'`opId` DU PAS, ET NON LE NOMBRE DE TRAITS. Il valait `ids.length`
         * ici et `id` sur les deux autres commandes : le même nom portait un
         * compte d'un côté et un identifiant de l'autre, donc un modèle qui
         * apprenait l'un se trompait sur l'autre. C'est maintenant, aux trois
         * sites, l'identifiant du pas d'annulation que `historique.annuler`
         * défera — et sous un lot ouvert, c'est celui du LOT, le même pour les
         * soixante-quatre chemins, parce qu'ils partiront ensemble.
         *
         * Tenu à travers la reprise : un lot découpé sur seize frames pousse
         * autant d'ops, toutes du même pas hors lot ? Non — hors lot, chaque
         * trait est son propre pas, et c'est le DERNIER qui est rendu, celui
         * qu'un ⌘Z retire en premier. `null` tant que rien n'est posé.
         */
        let opId: number | null = null
        let i = 0
        if (vivant) return pilotageVivant(e, r, layerId, ids)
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
                    /**
                     * UN SOUS-CHEMIN FERMÉ N'A PAS DEUX BOUTS À EFFILER — un
                     * `Z` ramène l'arrivée sur le départ, et les deux fuseaux
                     * s'y rejoignent en une jonction visible (le raisonnement
                     * est à `brosseFermee`). La fermeture se lit sur les POINTS,
                     * la MÊME question qu'à `dessin.primitive` et qu'à la
                     * cristallisation : `sc.ferme` dit la même chose pour un
                     * `Z`, mais pas pour un `d` qui revient à son départ sans
                     * l'écrire — et celui-là est fermé aussi.
                     */
                    brosse: estFerme(sc.points) ? brosseFermee(profil.brosse) : profil.brosse,
                    couleur: profil.couleur, alpha: profil.alpha,
                    layerId, nd: t.nd,
                  })
                  ids.push(id)
                  etendreEmprise(emprise, hote, id)
                  opId = noterAjout(id)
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
                    wx0: emprise.wx0, wy0: emprise.wy0, wx1: emprise.wx1, wy1: emprise.wy1, nd: emprise.nd, layerId,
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
            // L'opId DU NOMMAGE GAGNE quand il existe : son op est poussée
            // APRÈS celles des traits, donc c'est elle que `historique.annuler`
            // retire en premier.
            const opNom = e.objet !== undefined && nommer !== null ? nommer(ids, e.objet) : null
            return {
              ids, boite: boiteDesTraits(hote, ids, r), opId: opNom ?? opId,
              rythme: 'instant', raison: raisonInstant,
            }
          },
          /** Ce que la file met dans le refus quand « Couper » vide la file. */
          annule() {
            return { ids: [...ids], poses: ids.length, demandes: e.chemins.length }
          },
        }
      },
    },
    {
      ...fiche('dessin.primitive'),
      /**
       * ATOMIQUE, ET SA SORTIE EST BORNÉE FORME PAR FORME — même contrat que
       * `dessin.trait`. `cotes` ≤ 64, `branches` ≤ 32 et `sommets` ≤ 256
       * plafonnent ce que les générateurs à côtés peuvent rendre ; les courbes,
       * dont la densité suit une tolérance, sont bornées dans le générateur
       * (`POINTS_MAX_BEZIER` pour la bézier) ou au site d'appel
       * (`ellipseSegments` clampé à 256, `nArc` à son quadruple). UN trait,
       * jamais un lot : rien à découper.
       */
      executer: (e: EntreePrimitive) => {
        /**
         * LES CHAMPS OBLIGATOIRES, LUS DANS LA TABLE QUE LE MESSAGE CITE.
         *
         * `hasOwnProperty` et non `in` : `'constructor' in e` vaut `true` sur
         * tout objet, et un `e.constructor` hérité aurait fait passer une forme
         * incomplète pour complète (le même piège que la fermeture des schémas
         * de la T1). Et `undefined` compte comme absent : `{ r: undefined }`
         * est un champ que le modèle croit avoir donné.
         */
        const requis = REQUIS_PAR_FORME[e.forme]
        const brut = e as unknown as Record<string, unknown>
        for (const champ of requis) {
          if (!Object.prototype.hasOwnProperty.call(brut, champ) || brut[champ] === undefined) {
            throw erreur('entree-invalide',
              `${champ} : obligatoire pour la forme « ${e.forme} » — elle exige ${requis.join(', ')}`)
          }
        }
        /**
         * UN CHAMP QUE LA FORME IGNORERAIT EST REFUSÉ, JAMAIS JETÉ EN SILENCE.
         *
         * Le schéma est plat — il doit décrire dix formes — donc il dit oui à
         * `{ forme: 'cercle', cx, cy, r, coins: 40 }` et la commande jetait
         * `coins`. Pour un modèle c'est le pire mode d'échec : il croit avoir
         * arrondi son cercle, la sortie dit « ok », rien ne le détrompe.
         * `CHAMPS_PAR_FORME` dit ce que CETTE forme lit, et le refus le NOMME.
         *
         * ⚠️ `Object.keys` ET NON `for…in` : `for…in` remonte la chaîne de
         * prototypes, et la validation a déjà refusé les clés héritées (T1) —
         * les relire ici ferait refuser deux fois la même chose, avec deux
         * messages différents.
         *
         * ⚠️ ET UNE CLÉ À `undefined` EST UNE CLÉ ABSENTE, exactement comme
         * au-dessus. Un appelant programmatique construit son entrée en une
         * fois — `{ forme, cx, cy, r, coins: options.coins }` — et les options
         * qu'il n'a pas renseignées valent `undefined` : `Object.keys` les VOIT
         * quand même. Les refuser ferait tomber un appel qui ne demande rien de
         * plus que ce que la forme lit, et les deux boucles diraient deux
         * choses différentes du même mot « absent ».
         */
        const acceptes = CHAMPS_PAR_FORME[e.forme]
        for (const champ of Object.keys(brut)) {
          if (brut[champ] !== undefined && !acceptes.has(champ)) {
            throw erreur('entree-invalide',
              `${champ} : n’a pas de sens pour la forme « ${e.forme} » — elle lit ${geometrieDe(e.forme)}, plus les champs de cadrage et de style`)
          }
        }
        /**
         * UN ARC TROP COURT POUR ÊTRE UN ARC SE REFUSE ICI, ET LE CRITÈRE EST
         * UNE LONGUEUR.
         *
         * ⚠️ UNE OUVERTURE NULLE PASSAIT TOUTES LES GARDES : deux nombres
         * finis, deux champs obligatoires présents, aucun champ de trop.
         * `arcPoints` rendait alors quarante-neuf points CONFONDUS, et le
         * tessellateur recevait quarante-huit segments de direction indéfinie —
         * un `0/0` par normale. Ce que ça pose est un pâté au rayon de la
         * brosse, sous un `ok: true` et un `ids` d'un trait : le modèle croit
         * avoir tracé un arc.
         *
         * ⚠️ MAIS `a0 === a1` NE FERMAIT LA DÉGÉNÉRESCENCE QU'À L'ÉGALITÉ
         * EXACTE : `a1 = a0 + 1e-15` passait, et reposait les mêmes points
         * confondus sous le même `ok`. Le critère juste est la LONGUEUR de
         * l'arc — `|a1 − a0|` en radians × `r` — comparée à `TOL_PRIMITIVE`,
         * la tolérance d'aplatissement des générateurs : sous elle, deux
         * échantillons voisins sont le MÊME point pour tout le reste de la
         * chaîne. C'est LA MÊME constante, et surtout pas une seconde écrite ici
         * (leçon n°79). Les unités sont homogènes : un rayon d'entrée est en
         * unités de cadre, et `TOL_PRIMITIVE` vaut « deux centièmes de l'unité
         * de l'appelant » — la même que celle d'`errFleche` plus bas
         * (leçon n°50).
         *
         * ⚠️ LA CONVERSION EST ÉCRITE EN CLAIR ET NON PAR `deg()` : celui-ci
         * est déclaré plus bas, avec le reste du décodage des champs, et
         * l'appeler d'ici serait une TDZ que le typecheck ne voit pas
         * (leçon n°11). Remonter sa déclaration déplacerait le problème sans
         * rien gagner : cette garde doit rester AVANT `resoudreCadre`.
         *
         * `entree-invalide` : c'est la demande qui ne peut pas être honorée
         * telle qu'elle est écrite, et la corriger appartient à l'appelant. Le
         * message dit la sortie : un tour complet se demande par `cercle`, qui
         * existe pour ça.
         */
        if (e.forme === 'arc' && (Math.abs(e.a1! - e.a0!) * Math.PI * e.r!) / 180 < TOL_PRIMITIVE) {
          throw erreur('entree-invalide',
            `a0 = ${e.a0} et a1 = ${e.a1} : au rayon ${e.r}, cet arc est plus court que ` +
            `${TOL_PRIMITIVE} unité de cadre et ne pose que des points confondus — écarte les ` +
            'deux angles, agrandis le rayon, ou demande la forme « cercle »')
        }
        const r = resoudreCadre(e.cadre ?? session.cadre, hote)
        // L'API NE PEUT PAS FAIRE CE QUE LA MAIN NE PEUT PAS : même butée de
        // zoom que `dessin.chemins` et `dessin.trait`.
        refuserZoomHorsButee(r)
        // Le nœud est matérialisé par `addStroke`, à la naissance du trait —
        // voir la note de `dessin.chemins`. Le faire ici laisserait un nœud vide
        // au fichier quand la commande échoue.
        const layerId = calqueVise(e.calqueId)
        const profil = profilDuStyle(kit(), e, hote)
        const p = e.pression ?? 0.5
        const deg = (v: number): number => (v * Math.PI) / 180
        const rot = e.rotation === undefined ? 0 : deg(e.rotation)
        /**
         * LE LECTEUR DE CHAMP, TYPÉ. `ChampNombre` vient du `keyof` de
         * `EntreePrimitive` : une clé qui n'existe pas ne compile pas. La
         * valeur, elle, est garantie présente par la boucle `REQUIS_PAR_FORME`
         * juste au-dessus pour les champs obligatoires de la forme — et la
         * garde de finitude plus bas rattrape tout ce que ces deux-là auraient
         * laissé passer.
         */
        const n = (c: ChampNombre): number => e[c] as number
        const arrondi = e.coins ?? 0
        /**
         * LA DENSITÉ DES COURBES, CALCULÉE ET NON FIGÉE.
         *
         * ⚠️ L'ERREUR DE FLÈCHE EST CELLE DE LA BÉZIER, MOT POUR MOT — la même
         * expression qu'à `case 'bezier'` un peu plus bas. C'est le point : une
         * ellipse et une bézier posées par le même appel, avec la même brosse,
         * n'ont aucune raison d'être échantillonnées à deux précisions
         * différentes. `TOL_PRIMITIVE` est le plancher (la précision du trait) ;
         * un centième de la taille de brosse le relève quand la brosse est
         * large, parce qu'un écart plus fin que ça ne se voit pas sous l'encre.
         *
         * ⚠️ LES UNITÉS SONT HOMOGÈNES, ET C'EST CE QUI REND LE CALCUL LICITE :
         * dans le cadre « mille », une unité de cadre EST un pixel de dessin
         * (voir `CadreResolu`), donc le rayon, la tolérance et `size` se
         * comparent sans conversion (leçon n°50).
         *
         * ⚠️ `nMax = 256` ET NON LES 128 PAR DÉFAUT. Le plafond MORD — c'est
         * écrit dans `ellipseSegments` — et à cette erreur-là il mordrait dès
         * une centaine d'unités de rayon, c'est-à-dire sur la plupart des
         * cercles qu'un modèle dessine dans un cadre de mille. 256 est le même
         * ordre que le plafond de sommets d'une polyligne, et reste seize fois
         * sous `POINTS_MAX_BEZIER`.
         */
        const errFleche = Math.max(TOL_PRIMITIVE, profil.brosse.size * 0.01)
        /**
         * ⚠️ ARRONDI AU MULTIPLE DE 4 SUPÉRIEUR, ET C'EST UNE PROPRIÉTÉ, PAS UN
         * ARRONDI DE CONFORT. `ellipsePoints` échantillonne aux angles
         * `i · 2π / n` : quand `n` est multiple de 4, un échantillon tombe
         * EXACTEMENT sur chacun des quatre demi-axes, donc la boîte de la forme
         * est celle de ses rayons et un cercle est isotrope AU BIT. Le 64 figé
         * d'hier l'était par accident ; un nombre adaptatif ne l'est pas, et le
         * banc l'a dit tout de suite — un cercle de rayon 220 rendait
         * 439,960 × 439,980, c'est-à-dire une ellipse qu'on avait demandée ronde
         * (leçon n°76 : le neutre se prouve).
         */
        const segments = (rayon: number): number =>
          Math.ceil(ellipseSegments(rayon, errFleche, 1, 256) / 4) * 4
        /**
         * ⚠️ TOUT SORT DE `src/primitives.ts`, SANS EXCEPTION. Cette commande
         * n'est qu'un aiguillage : elle lit les champs, convertit les degrés en
         * radians, et appelle. Une seule ligne de géométrie écrite ici ferait de
         * l'API le quatrième producteur que les tranches P1 à P5 viennent de
         * supprimer (leçon n°66).
         *
         * ⚠️ ET UNE `RangeError` D'UN GÉNÉRATEUR DEVIENT UN REFUS TYPÉ. Les
         * générateurs lèvent en français sur un nombre de côtés impossible ;
         * laissée passer, cette exception ressortirait en `interne` — c'est-à-dire
         * « la façade a un bug » — alors que c'est l'entrée qui est fautive, et
         * le modèle n'aurait pas la phrase qui le lui dit.
         */
        let pts: number[][]
        let centreRot: [number, number] = [0, 0]
        try {
          switch (e.forme) {
            case 'ligne':
              pts = linePoints(n('x1'), n('y1'), n('x2'), n('y2'), p)
              centreRot = [(n('x1') + n('x2')) / 2, (n('y1') + n('y2')) / 2]
              break
            case 'polyligne': {
              const som = e.sommets!.map((s) => [s[0]!, s[1]!, p])
              pts = polyPoints(som, false, p)
              centreRot = [som[0]![0]!, som[0]![1]!]
              break
            }
            case 'polygone':
              pts = polygonePoints(n('cx'), n('cy'), n('r'), n('cotes'), rot, p)
              centreRot = [n('cx'), n('cy')]
              break
            case 'rectangle':
              pts = arrondi > 0
                ? rectArrondiPoints(n('x1'), n('y1'), n('x2'), n('y2'), arrondi, p)
                : rectPoints(n('x1'), n('y1'), n('x2'), n('y2'), p)
              centreRot = [(n('x1') + n('x2')) / 2, (n('y1') + n('y2')) / 2]
              break
            case 'carre': {
              const d = n('cote') / 2
              pts = arrondi > 0
                ? rectArrondiPoints(n('cx') - d, n('cy') - d, n('cx') + d, n('cy') + d, arrondi, p)
                : rectPoints(n('cx') - d, n('cy') - d, n('cx') + d, n('cy') + d, p)
              centreRot = [n('cx'), n('cy')]
              break
            }
            case 'ellipse':
              // Le rayon qui gouverne la densité est le GRAND : c'est lui qui
              // porte la plus grande flèche, donc lui qui décide.
              pts = ellipsePoints(n('cx'), n('cy'), n('rx'), n('ry'), 0, 1, p, rot,
                segments(Math.max(n('rx'), n('ry'))))
              centreRot = [n('cx'), n('cy')]
              break
            case 'cercle':
              // LE MÊME GÉNÉRATEUR QUE L'ELLIPSE, avec `rx === ry` : un cercle
              // n'est pas une seconde forme, c'est une ellipse dont on a dit
              // le rayon une fois. `rot` n'y est pas passé — faire tourner un
              // cercle autour de son centre ne change rien à sa géométrie mais
              // changerait ses OCTETS (leçon n°76 : le neutre se prouve).
              pts = ellipsePoints(n('cx'), n('cy'), n('r'), n('r'), 0, 1, p, 0, segments(n('r')))
              centreRot = [n('cx'), n('cy')]
              break
            case 'arc': {
              /**
               * ⚠️ UN ARC N'EST PAS UN TOUR COMPLET, DONC SA DENSITÉ EST UNE
               * FRACTION. `segments()` rend le nombre pour 2π ; on en prend la
               * part que l'arc balaie, avec un plancher de 2 (un arc a au moins
               * un segment, donc deux points). Le prendre entier aurait donné à
               * un arc de dix degrés la densité d'un cercle entier, c'est-à-dire
               * trente-six fois trop de points.
               *
               * ⚠️ ET LA FRACTION EST PLAFONNÉE, PARCE QUE `span` NE L'EST PAS
               * PAR LUI-MÊME. Le schéma borne `a0` et `a1` à ±3 600°, mais un
               * plafond de schéma ne protège que CET appelant-ci : le générateur
               * doit tenir seul. Sans ce `min`, un span de dix tours demande dix
               * fois la densité d'un cercle — dans une commande ATOMIQUE, que la
               * file ne peut plus découper une fois lancée (contrat de
               * `file.ts` : ce qui peut coûter plus que le budget doit être
               * découpable).
               *
               * QUATRE TOURS DE DENSITÉ, et le chiffre se justifie : passé UN
               * tour, l'arc se recouvre lui-même et un point de plus ne dessine
               * rien. Le quadruple laisse donc toute la marge utile et borne la
               * sortie à 4 × 256 + 1 = 1 025 points, l'ordre de grandeur des
               * autres formes (leçon n°48 : la borne est dehors du domaine réel,
               * pas dedans).
               */
              const span = Math.abs(deg(n('a1')) - deg(n('a0')))
              const nArc = Math.min(
                4 * segments(n('r')),
                Math.max(2, Math.round((segments(n('r')) * span) / (Math.PI * 2))))
              pts = arcPoints(n('cx'), n('cy'), n('r'), deg(n('a0')), deg(n('a1')), p, nArc)
              centreRot = [n('cx'), n('cy')]
              break
            }
            case 'etoile':
              pts = etoilePoints(n('cx'), n('cy'), n('rExt'), n('rInt'), n('branches'), rot, p)
              centreRot = [n('cx'), n('cy')]
              break
            case 'bezier':
              pts = bezierPoints(
                n('x1'), n('y1'), n('cx1'), n('cy1'), n('cx2'), n('cy2'), n('x2'), n('y2'),
                p, Math.max(TOL_PRIMITIVE, profil.brosse.size * 0.01))
              centreRot = [(n('x1') + n('x2')) / 2, (n('y1') + n('y2')) / 2]
              break
          }
        } catch (boum) {
          if (boum instanceof RangeError) throw erreur('entree-invalide', boum.message)
          throw boum
        }
        /**
         * LA ROTATION EST APPLIQUÉE UNE SEULE FOIS, ET SEULEMENT AUX FORMES QUI
         * N'ONT PAS DE PARAMÈTRE `rot`. `polygone`, `ellipse` et `etoile` l'ont
         * reçu dans leur générateur (elles savent tourner sans déformation) ;
         * les autres passent par `tournerPoints`, le rotateur commun. La
         * tourner deux fois serait un doublement silencieux — d'où cette liste
         * explicite, écrite en négatif de ce que le `switch` vient de faire.
         *
         * `cercle` et `arc` n'y figurent pas et c'est exact : le premier est
         * invariant par rotation autour de son centre, le second porte déjà ses
         * deux angles — `rotation` y est donc un vrai pivot, pas un doublon.
         */
        const dejaTournee = e.forme === 'polygone' || e.forme === 'ellipse' || e.forme === 'etoile'
        if (rot !== 0 && !dejaTournee) pts = tournerPoints(pts, centreRot[0], centreRot[1], rot)
        /**
         * LA COURBE SORTIE TRONQUÉE EST REFUSÉE — le MÊME test que
         * `verserCourbe` (`src/api/chemin.ts`), au caractère près, et pour la
         * même raison : `bezierPoints` cesse d'émettre à `POINTS_MAX_BEZIER`
         * puis ajoute son point d'arrivée, si bien qu'une courbe tronquée
         * compte EXACTEMENT `POINTS_MAX_BEZIER + 1` points et remplace la fin
         * de son parcours par un segment droit. C'est le seul signal que le
         * générateur donne, et il est muet si personne ne le lit — une
         * géométrie fausse posée avec l'aplomb d'un calcul juste (leçon n°48).
         *
         * `=== plafond + 1` et surtout pas `≥ plafond`, qui déclarerait tronquée
         * une récursion terminée d'elle-même sur sa 4 096ᵉ feuille.
         *
         * ⚠️ ET IL NE VAUT QUE POUR LA BÉZIER. Toutes les autres formes ont un
         * compte BORNÉ, par deux mécanismes selon la forme. Celles qui comptent
         * des côtés le tiennent de leur SCHÉMA — `cotes` ≤ 64 fait 1 025 points,
         * `branches` ≤ 32 en fait autant, `sommets` ≤ 256 en fait 4 081, le
         * rectangle arrondi 257. Celles dont la densité suit le RAYON le
         * tiennent d'`ellipseSegments`, qui clampe dans [24, 256] segments :
         * c'est le cas de l'ellipse et du cercle, et de l'arc au QUADRUPLE de ce
         * plafond (`nArc`), soit 1 025 points au plus. Dans les deux cas le
         * domaine annoncé est exactement celui qu'elles savent servir. Écrire ici un plafond commun ferait refuser en
         * `budget` des entrées que le schéma déclare acceptables, c'est-à-dire
         * un mur d'usage à l'intérieur du contrat (leçon n°48).
         */
        if (e.forme === 'bezier' && pts.length === POINTS_MAX_BEZIER + 1) {
          throw erreur('budget',
            `bezier : cette courbe dépasse ${POINTS_MAX_BEZIER} points d’échantillonnage — rapproche ses points de contrôle ou découpe-la`)
        }
        /**
         * AUCUN POINT NON FINI NE DESCEND DANS LE DOCUMENT.
         *
         * ⚠️ C'EST LA DERNIÈRE BARRIÈRE, ET ELLE GARDE UN ÉCHEC QUI NE SE VOIT
         * PAS. Un `NaN` dans les points ne lève rien : il traverse
         * `triadePourAddStroke`, entre dans le `Float32Array` du trait, et le
         * trait est POSÉ — invisible, non sélectionnable, avec une bbox `NaN`
         * qui empoisonne l'index spatial et la boîte de sélection. La commande
         * répond « ok ». C'est la classe d'échec documentée à `main.ts:1484`, et
         * la seule façon de la voir est de la chercher ici.
         *
         * Deux origines possibles, et la garde les attrape toutes les deux :
         *   • UN DÉFAUT DE LA FAÇADE — une clé mal orthographiée rendrait
         *     `undefined`, donc `NaN` dans TOUS les points. `ChampNombre` rend
         *     cette faute impossible à compiler ; cette garde est la ceinture
         *     qui va avec la bretelle.
         *   • UN DÉBORDEMENT ARITHMÉTIQUE depuis des entrées pourtant valides :
         *     le schéma exige des nombres FINIS (`valider.ts`) mais ne borne pas
         *     les coordonnées, et `1e308 + 1e308` vaut `Infinity`.
         *
         * Le code est `interne` dans les DEUX cas, et c'est une simplification
         * assumée : pour la seconde origine c'est bien l'entrée qui est en
         * cause, pas la façade. Le message porte donc la forme ET l'indice du
         * premier point fautif, ce qui rend les deux diagnosticables — un code
         * qui trierait ces deux origines demanderait de rejouer le calcul pour
         * savoir d'où vient l'infini, et ne dirait rien de plus à qui lit.
         */
        for (let i = 0; i < pts.length; i++) {
          const q = pts[i]!
          if (!Number.isFinite(q[0]) || !Number.isFinite(q[1]) || !Number.isFinite(q[2])) {
            throw erreur('interne',
              `${e.forme} : le point ${i} n’est pas fini (${q[0]}, ${q[1]}, ${q[2]}) — rien n’a été posé`)
          }
        }
        const t = triadePourAddStroke(r, pts)
        const id = hote.poserTrait({
          points: t.points, ox: t.ox, oy: t.oy, drawZoom: t.drawZoom,
          /**
           * UNE FORME FERMÉE PERD SES FUSEAUX — voir `brosseFermee` pour le
           * pourquoi (la pointe d'étoile amincie du gate en est le symptôme le
           * plus lisible). Elle se reconnaît sur SES POINTS et non sur
           * `e.forme` : une liste de formes fermées serait une liste à tenir à
           * jour au prochain générateur, c'est-à-dire la leçon n°66 posée dans
           * le fichier écrit pour la tuer. Le prédicat dit oui au polygone, au
           * rectangle (arrondi compris), au carré, à l'ellipse, au cercle, à
           * l'étoile, à un arc de tour complet et à une bézier qui revient à son
           * départ ; non à la ligne, à la polyligne ouverte et à l'arc partiel.
           */
          brosse: estFerme(pts) ? brosseFermee(profil.brosse) : profil.brosse,
          couleur: profil.couleur, alpha: profil.alpha, layerId, nd: t.nd,
        })
        try {
          const opId = noterAjout(id)
          compteurs.trait()
          // Même règle qu'à `dessin.chemins` : l'op du nommage est poussée
          // après celle du trait, donc c'est elle que l'annulation retire.
          const opNom = e.objet !== undefined && nommer !== null ? nommer([id], e.objet) : null
          return { ids: [id], boite: boiteDesTraits(hote, [id], r), opId: opNom ?? opId }
        } finally {
          /**
           * L'ENTRETIEN NE PARLE PAS PLUS FORT QUE LE TRAVAIL — même doctrine
           * que `dessin.chemins`, et deux `try` pour la même raison : une panne
           * de tuile ne doit pas coûter la repeinture, qui est le geste le
           * moins cher et le plus visible des deux.
           */
          try {
            const s = hote.strokes[id]
            if (s !== undefined) {
              hote.rafraichirEmprise({ wx0: s.wx0, wy0: s.wy0, wx1: s.wx1, wy1: s.wy1, nd: s.nd ?? 0, layerId })
            }
          } catch (entretien) {
            console.warn('[encre] dessin.primitive : invalidation d’emprise en échec', entretien)
          }
          try {
            hote.repeindre()
          } catch (entretien) {
            console.warn('[encre] dessin.primitive : repeinture refusée', entretien)
          }
        }
      },
    },
    {
      ...fiche('dessin.texte'),
      /**
       * LA POSE EST ATOMIQUE ; L'ATTENTE DES POLICES NE L'EST PAS.
       *
       * ⚠️ LA POSE reste d'un bloc, et c'est le champ `texte` de `SCHEMA_TEXTE`
       * qui le paie : une mise en page ne se coupe pas en deux, une reprise à
       * l'intérieur laisserait la moitié d'un mot au document, donc le coût doit
       * tenir dans une frame par CONSTRUCTION. Le plafond de ce champ n'est pas
       * un chiffre rond : il est MESURÉ, et la table des mesures vit à côté de
       * lui dans `schema.ts`.
       *
       * ⚠️ MAIS ELLE PASSE PAR `demarrer` QUAND MÊME, POUR L'ORDRE DE LA FILE.
       * L'attente des fontes se faisait dans `appeler`, avant la mise en file :
       * son `await` laissait passer les commandes soumises après elle. Ici, la
       * commande entre en file à sa place, et c'est son PAS qui attend — voir
       * `POLICES_ATTENTE_MAX_MS`. Les pas d'attente ne coûtent rien (deux
       * lectures de champ) et n'écrivent rien, d'où l'absence d'`annule()`.
       */
      demarrer: (e: {
        cadre?: Cadre; x: number; y: number; texte: string
        police?: string; taille: number; largeur?: number
        couleur?: string; style?: string; opacite?: number
        alignement?: 'gauche' | 'centre' | 'droite' | 'justifie'
        calqueId?: number; objet?: string
        contour?: boolean; epaisseur?: number
      }) => {
        /**
         * LA DEMANDE PART AU PREMIER PAS, ET ELLE EST MÉMOÏSÉE CHEZ L'APPELANT
         * (`creerApi`) : dix `dessin.texte` ne font qu'un chargement. Le
         * `then` n'écrit que deux champs locaux — rien de ce qu'il touche ne
         * survit à la commande.
         */
        const debut = performance.now()
        let pretes = false
        let echec: string | null = null
        void polices().then(
          () => { pretes = true },
          (err: unknown) => { echec = err instanceof Error ? err.message : String(err) },
        )
        /** Nommée `pose` et non `res` : `poser()` déclare son propre `res`
         * (le bilan du module de texte), et deux `res` imbriqués sont un piège
         * que le typecheck ne voit pas (leçon n°11). */
        let pose: unknown = null
        const poser = (): unknown => {
          const r = resoudreCadre(e.cadre ?? session.cadre, hote)
          /**
           * ⚠️ LE TEXTE VIT EN REPÈRE DE RACINE, et c'est le moteur qui le dit :
           * le poseur de bloc écrit `nd = 0` en dur, jamais le nœud du regard,
           * parce que la boîte de composition tout entière (son ancre, son
           * `zoomBase`, ses projections) est exprimée en racine. Un cadre profond
           * ne peut donc pas encore recevoir de texte, et on le DIT plutôt que de
           * poser les glyphes à 2³² de leur place.
           *
           * `budget` et non `verrou` : rien n'est verrouillé, c'est une portée que
           * le module de texte n'a pas encore. Le message donne la RÈGLE et la
           * SORTIE, pas seulement le refus (leçon n°64).
           */
          if (r.nd !== 0) {
            throw erreur('budget',
              `dessin.texte : texte en racine seulement — le module de texte vit en repère de racine, et ce cadre est dans le nœud ${r.nd}. Utilise dessin.chemins, ou un cadre de racine.`)
          }
          const layerId = calqueVise(e.calqueId)
          const centre = versMonde(r, e.x, e.y)
          /**
           * LE PRESET N'EST LU QUE POUR SA COULEUR ET SON OPACITÉ, et le schéma
           * dit déjà pourquoi : une lettre est posée avec une géométrie fixe
           * (aplat plein, ou contour à rayon baké), pas avec une brosse du
           * dessinateur. `profilDuStyle` est quand même le chemin — c'est lui qui
           * REFUSE un preset inconnu en nommant les connus, et se le réécrire ici
           * en aurait fait un second refus à tenir d'accord (leçon n°79). Sans
           * `style`, on ne l'appelle pas : il exigerait une brosse et une taille
           * que cette commande n'a pas.
           *
           * PLEIN par défaut, CONTOUR sur demande (`contour: true`, arbitrage du
           * lead du 15/11). En plein, une `epaisseur` ou une `opacite` reçue n'a
           * rien à quoi s'appliquer : elle est IGNORÉE et la réponse le dit
           * (`avertissements`) — jamais une erreur, jamais le silence (n°64).
           */
          const preset = e.style === undefined ? null : profilDuStyle(kit(), { style: e.style }, hote)
          const n0 = hote.strokes.length
          /**
           * LE POSEUR DE BLOC ÉCRIT DANS LE CALQUE ACTIF (c'est le chemin du
           * bouton, et on ne s'en écarte pas) : un `calqueId` demandé ne peut donc
           * être honoré qu'en empruntant l'actif le temps de l'appel.
           *
           * L'EMPRUNT REND UNE FONCTION, ET ELLE EST APPELÉE DANS UN `finally` :
           * elle remet l'actif ET la sélection secondaire que `setActive` mord au
           * passage. Tout se passe dans la même tâche JS, sans frame entre les
           * deux — mais un refus qui laisserait le calque courant déplacé
           * changerait l'outil du dessinateur sous sa main (leçon n°49).
           */
          const rendreLeCalque = hote.emprunterCalque(layerId)
          let res: ReturnType<ApiHote['poserTexte']>
          try {
            res = hote.poserTexte({
              centre,
              texte: e.texte,
              police: e.police,
              /**
               * ⚠️ LE CORPS PART EN UNITÉS MONDE, et la conversion vers les px de
               * dessin appartient au module de texte — lui seul connaît le zoom
               * que la composition va figer. `e.taille` est en unités de cadre,
               * `r.u` est le facteur monde-par-unité-de-cadre : le produit est une
               * longueur de MONDE, et c'est la seule grandeur qui traverse la
               * porte sans ambiguïté (leçon n°50).
               */
              tailleMonde: e.taille * r.u,
              // La largeur suit la MÊME conversion que le corps : unités de cadre
              // → monde par `r.u`. C'est elle qui rend la césure indépendante du
              // zoom auquel l'utilisateur regardait.
              largeurMonde: e.largeur === undefined ? undefined : e.largeur * r.u,
              alignement: e.alignement,
              // Sans couleur ni preset, le module de texte prend la couleur ACTIVE
              // de la palette — le comportement du bouton, et donc le seul que
              // l'utilisateur reconnaîtra.
              couleur: e.couleur ?? preset?.couleur,
              contour: e.contour === true,
              // L'épaisseur suit la MÊME conversion que le corps : unités de
              // cadre → monde par `r.u`, la conversion vers le dessin restant au
              // module de texte (leçon n°50).
              epaisseurMonde: e.epaisseur === undefined ? undefined : e.epaisseur * r.u,
              // Explicite, ou celle du preset — seulement si l'un des deux la
              // donne : en plein, sa simple PRÉSENCE vaut un avertissement.
              opacite: e.opacite ?? (e.contour === true ? preset?.alpha : undefined),
            })
          } finally {
            rendreLeCalque()
          }
          /**
           * LE REFUS DU MODULE DE TEXTE EST RENDU TEL QU'IL EST NÉ, code compris.
           * Le réécrire en `interne` aurait dit « la façade a un bug » pour un
           * corps hors bornes ou un calque verrouillé — deux refus que l'appelant
           * corrige, et qu'un code fourre-tout lui aurait cachés (leçon n°78 : un
           * refus déjà chiffré ne se réécrit pas plus mal).
           */
          if (!res.ok) throw erreur(res.code ?? 'interne', `texte refusé — ${res.raison ?? 'raison inconnue'}`)
          /**
           * LES IDS SONT LUS SUR LE DOCUMENT, jamais comptés d'après ce qu'on
           * croit avoir demandé : c'est le poseur qui décide combien d'aplats
           * (ou de traits, en contour) un « É » fait (leçon n°48).
           */
          const ids: number[] = []
          for (let id = n0; id < hote.strokes.length; id++) {
            if (!hote.strokes[id]!.deleted) ids.push(id)
          }
          /**
           * ⚠️ AUCUNE OP D'HISTORIQUE N'EST POUSSÉE ICI. Le poseur de bloc en a
           * déjà poussé UNE — un `batch` qui retire tout le bloc d'un seul ⌘Z —
           * et en ajouter une seconde ferait diverger la pile du document (leçon
           * n°36). L'`opId` rendu est celui de CE pas-là, que l'hôte remonte ;
           * sous un lot ouvert, c'est celui du lot, comme partout ailleurs. Et
           * l'op du NOMMAGE gagne quand elle existe : elle est poussée après, donc
           * c'est elle que le premier `historique.annuler` retire.
           */
          const opNom = e.objet !== undefined && nommer !== null ? nommer(ids, e.objet) : null
          hote.repeindre()
          return {
            ids, boite: boiteDesTraits(hote, ids, r), opId: opNom ?? res.opId,
            // Présent seulement s'il y a quelque chose à dire (la forme d'une
            // réponse sans surprise reste celle d'avant).
            ...(res.avertissements.length > 0 ? { avertissements: res.avertissements } : {}),
          }
        }
        return {
          pas(): boolean {
            if (echec !== null) {
              throw erreur('interne', `dessin.texte : polices illisibles — ${echec}`)
            }
            if (!pretes) {
              const attendu = performance.now() - debut
              if (attendu > POLICES_ATTENTE_MAX_MS) {
                throw erreur('budget',
                  `dessin.texte : polices pas prêtes après ${Math.round(attendu)} ms ` +
                  `(plafond ${POLICES_ATTENTE_MAX_MS}) — rappelle la commande`)
              }
              return false
            }
            pose = poser()
            return true
          },
          sortie: () => pose,
        }
      },
    },
    {
      ...fiche('dessin.trait'),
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
        const opId = noterAjout(id)
        compteurs.trait()
        const s = hote.strokes[id]
        if (s !== undefined) {
          hote.rafraichirEmprise({ wx0: s.wx0, wy0: s.wy0, wx1: s.wx1, wy1: s.wy1, nd: s.nd ?? 0, layerId })
        }
        hote.repeindre()
        return { id, opId }
      },
    },
  ] as Commande<never, unknown>[]
}
