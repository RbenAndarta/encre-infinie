import { SCHEMAS, erreur, type Cadre, type CadreResolu, type Commande } from '../schema'
import { resoudreCadre, versMonde } from '../cadre'
import {
  ETIQUETTES_MAX, LIGNES_MAX, PAS_GRADUATION, PAS_MIN_PX, annoter,
  type Annotations, type Etiquette,
} from '../annoter'
import type { ApiHote } from '../hote'
import type { Session } from './session'

interface EntreeCapture {
  cadre?: Cadre
  largeurPx?: number
  fond?: boolean
  format?: 'png' | 'jpeg'
  annoter?: Annotations
}

/** La largeur d'image par défaut : une unité de cadre = un pixel d'image. */
const LARGEUR_DEFAUT = 1000

/**
 * ⚠️ **LE BUDGET DE CUISSON D'UNE CAPTURE D'API — UNE FRAME, PAS QUATRE
 * SECONDES.** C'est le correctif central de la revue de garde.
 *
 * `Exporteur.capturer` prend un `drainMs` et son défaut est `DRAIN_MS`
 * = 4 000 ms : généreux, parce qu'un export part d'un CLIC et qu'un humain
 * accepte d'attendre le fichier qu'il a demandé. Une capture d'API ne part pas
 * d'un clic : elle tourne dans le ticker de drainage, entre deux frames de
 * dessin, et un modèle qui capture après chaque pas la rejoue à la cadence de
 * la machine. Quatre secondes y sont quatre secondes de gel — la main qui
 * repose la pointe pendant ce temps attend, et la garde de geste ne protège
 * que le trait EN COURS, jamais le suivant.
 *
 * 16 ms = une frame à 60 Hz, l'ordre de grandeur du rendu qui suit. Le budget
 * est PASSÉ À `drainerPourCapture`, qui en dérive TOUS ses sous-budgets
 * (`fin` borne la file de montage, et les plafonds des tuiles et du LOD sont
 * pris en `Math.min` avec lui) : un seul chiffre borne donc les trois termes.
 *
 * ET CE QUI N'EST PAS CUIT FAIT REFUSER, il n'est pas attendu. Le refus porte
 * le message CHIFFRÉ de l'exporteur (« N traits n'étaient pas encore cuits
 * après X ms »), son code est `budget`, et il dit de réessayer : le modèle
 * rappelle une frame plus tard, sur un document qui a cuit entre-temps par le
 * ticker ordinaire. C'est le contrat de la spec — « l'API ne peut pas faire ce
 * que la main ne peut pas » — sans le prix du gel.
 */
const DRAIN_CAPTURE_MS = 16

/**
 * LE PLAFOND D'ATTENTE DE L'ENCODAGE. `toBlob` rend la main tout de suite et
 * rappelle plus tard ; si le rappel n'arrive jamais (onglet suspendu, mémoire
 * refusée sans exception), la commande resterait en tête de file pour
 * toujours et rien derrière elle ne passerait. Cinq secondes : très au-dessus
 * d'un PNG de 2048 px, très en dessous d'une session perdue.
 */
const ENCODAGE_MAX_MS = 5000

/**
 * VOIR — `vision.capturer` et `vision.vue`.
 *
 * ⚠️ **DÉCOUPABLE, ET C'EST UNE OBLIGATION DE `file.ts`, PAS UN CONFORT.** Le
 * budget de la file (`BUDGET_MS = 3`) est testé AVANT d'appeler une commande,
 * jamais pendant : une commande ATOMIQUE qui coûte 300 ms les paie en entier
 * et la frame est perdue. La capture engage un drain de cuisson, un rendu
 * plein format et un encodage — trois termes qu'aucune borne d'entrée ne
 * rendait petits. Elle passe donc par `demarrer`, en QUATRE pas d'une frame
 * chacun :
 *
 *  1. **PRÉPARER** — résoudre le cadre, calculer la taille de l'image et
 *     refuser tout ce qui ne tiendra pas (plafonds de l'exporteur, grille
 *     illisible, géométrie non finie). Ce pas ne touche RIEN : un refus
 *     arrive avant que la caméra, le renderer ou le GPU aient bougé.
 *  2. **CAPTURER** — épingler la pose, cuire sous `DRAIN_CAPTURE_MS`, rendre,
 *     extraire, restaurer. C'est le pas cher, et il vaut une frame à la taille
 *     demandée (≤ 2048 px de large) : accepté, et signalé au gate.
 *  3. **ENCODER** — `toBlob`, qui rend la main IMMÉDIATEMENT et fait son
 *     travail dans une tâche du navigateur, hors de notre ticker. C'est le
 *     terme qui, en `toDataURL`, était synchrone et non borné.
 *  4. **ATTENDRE** — un test et un retour `false` par frame, jusqu'au rappel
 *     de l'encodeur, sous `ENCODAGE_MAX_MS`.
 *
 * ⚠️ **LA CAPTURE NE DÉPLACE PAS LA CAMÉRA, ELLE L'EMPRUNTE.** Le pas 2 se
 * joue dans une seule tâche JS : le navigateur ne peint pas au milieu d'une
 * tâche, donc la pose de capture n'est JAMAIS affichée, même quand elle exige
 * de descendre dans un autre nœud.
 *
 * ⚠️ **ET LE CADRE SE DÉCRIT DANS SON PROPRE NŒUD.** Un cadre de repère
 * profond ne peut PAS se dire en coordonnées de racine : `Camera.poserVue`
 * refuse un nœud qui n'est pas un ancêtre du nœud courant (la chaîne remonte,
 * elle ne descend pas), et une caméra ramenée à la racine ne verrait RIEN de
 * l'encre née en profondeur. La façade rend donc à l'hôte un centre, un angle
 * et un zoom LOCAUX — jamais un rectangle du monde de la racine.
 */
export function commandesVision(
  hote: ApiHote,
  session: Session,
  /**
   * Les boîtes des objets nommés, en unités de cadre. `null` = la façade n'a pas
   * de registre à interroger, et `annoter: { objets: true }` ne dessine alors
   * aucune étiquette — ce qui est VRAI, il n'y a rien à encadrer.
   */
  etiquettes: ((r: CadreResolu) => Etiquette[]) | null,
): Commande<never, unknown>[] {
  /** Ce que le pas 1 calcule et que les suivants consomment. */
  interface Plan {
    r: CadreResolu
    largeurPx: number
    hauteurPx: number
    format: 'png' | 'jpeg'
    fond: boolean
    opts: Annotations
    centreX: number
    centreY: number
    zoom: number
    /**
     * Les étiquettes d'objets, calculées au PAS 1 — donc COMPTÉES avant que
     * quoi que ce soit ait été touché, comme les lignes de grille.
     */
    etiquettes: readonly Etiquette[]
  }

  /** PAS 1 — préparer et refuser. Ne touche ni la caméra ni le GPU. */
  const preparer = (e: EntreeCapture, cadreForce: Cadre | null): Plan => {
    /**
     * ON NE CAPTURE PAS SOUS LA POINTE. Seconde garde : la première est la
     * file, qui ne draine pas pendant un geste (règle 3 de `file.ts`). Celle-ci
     * couvre le jour où une commande arriverait par un autre chemin.
     */
    if (hote.gesteEnCours()) throw erreur('verrou', 'Termine le geste avant de capturer')
    const r = resoudreCadre(cadreForce ?? e.cadre ?? session.cadre, hote)
    const largeurPx = e.largeurPx ?? LARGEUR_DEFAUT
    const opts = e.annoter ?? {}
    // px d'image par unité de cadre — LA conversion, écrite une fois ici et
    // relue à l'identique par `annoter` (leçon n°50).
    const k = largeurPx / 1000
    const hauteurPx = Math.max(1, Math.round(r.hUnites * k))

    /**
     * LE REFUS AVANT LE REDIMENSIONNEMENT, et c'est l'ordre qui compte : la
     * capture redimensionne le renderer à la taille de l'image, donc une
     * hauteur déduite d'un cadre très allongé (`w: 1`, `h: 10⁶`) demanderait
     * une allocation absurde AVANT que l'exporteur ait eu son mot à dire. Les
     * plafonds sont ceux de l'exporteur, publiés par l'hôte — pas une seconde
     * vérité posée ici.
     */
    const p = hote.plafondsImage()
    if (!(hauteurPx <= p.cote) || largeurPx > p.cote || largeurPx * hauteurPx > p.pixels) {
      throw erreur('budget',
        `image ${largeurPx} × ${hauteurPx} px — ce cadre (${Math.round(r.hUnites)} unités de haut pour 1000 de large) ` +
        `dépasse ce que la capture sait produire (${p.cote} px de côté, ${p.pixels} pixels au total). ` +
        'Réduis `largeurPx`, ou choisis un cadre moins allongé.')
    }
    const eti = opts.objets === true && etiquettes !== null ? etiquettes(r) : []
    verifierAnnotations(opts, r, largeurPx, k, eti.length)

    // Le CENTRE du cadre passe par `versMonde` et non par `xm + wm / 2` : sous
    // rotation, le milieu du cadre n'est pas le milieu de ses côtés monde.
    const c = versMonde(r, 500, r.hUnites / 2)
    const zoom = largeurPx / r.wm
    /**
     * GARDE DE FINITUDE AVANT LA POSE (même famille que celle de T6). `wm`
     * fini et positif ne suffit pas : un cadre dénormal rend un zoom infini,
     * et une caméra épinglée à `Infinity` sort des `NaN` sur toute la frame.
     */
    if (!Number.isFinite(zoom) || !(zoom > 0) || !Number.isFinite(c.x) || !Number.isFinite(c.y)) {
      throw erreur('entree-invalide',
        `cadre : cette géométrie ne donne pas de pose de capture utilisable — centre (${c.x}, ${c.y}), zoom ${zoom}`)
    }
    return {
      r, largeurPx, hauteurPx, format: e.format ?? 'png', fond: e.fond ?? true,
      opts, centreX: c.x, centreY: c.y, zoom, etiquettes: eti,
    }
  }

  /** PAS 2 — épingler, cuire, rendre, extraire, restaurer, annoter. */
  const capturer = (plan: Plan): HTMLCanvasElement => {
    const vu = hote.capturerCadre({
      nd: plan.r.nd, centreX: plan.centreX, centreY: plan.centreY, angle: plan.r.a,
      zoom: plan.zoom, largeurPx: plan.largeurPx, hauteurPx: plan.hauteurPx,
      fond: plan.fond, format: plan.format, drainMs: DRAIN_CAPTURE_MS,
    })
    if (vu.canvas === null) {
      /**
       * LE REFUS DE L'EXPORTEUR, TEL QUEL, PLUS CE QUE L'API AJOUTE : elle
       * n'attend pas. Son message est déjà chiffré (leçon n°78) ; ce qu'il ne
       * peut pas dire, c'est que le bon geste ici est de RÉESSAYER — le ticker
       * ordinaire cuit pendant ce temps, et l'appel suivant trouvera le
       * document prêt. `budget` et non `interne` : ce n'est pas une panne,
       * c'est une demande que ce document ne peut pas honorer maintenant.
       */
      if (vu.refus !== null) {
        throw erreur('budget',
          `${vu.refus} (la capture ne cuit que ${DRAIN_CAPTURE_MS} ms, pour ne pas geler le dessin — réessaie dans un instant)`,
          { reste: vu.reste })
      }
      throw erreur('interne', 'la capture n’a rien produit, et sans refus')
    }
    return annoter(vu.canvas, plan.r, plan.largeurPx, plan.opts, plan.etiquettes)
  }

  /**
   * PAS 3 — L'ENCODAGE, HORS DU TICKER.
   *
   * ⚠️ `toBlob` ET NON `toDataURL`, et c'est un correctif de garde. `toDataURL`
   * encode SYNCHRONEMENT : sur une image de 2048 px il payait son PNG entier
   * dans la frame de drainage, sans borne et sans que la file puisse
   * l'interrompre. `toBlob` rend la main immédiatement et rappelle depuis une
   * tâche du navigateur ; le pas 4 se contente de tester un champ par frame.
   */
  const encoder = (
    c: HTMLCanvasElement,
    format: 'png' | 'jpeg',
    fini: (url: string | null, erreurEncodage: string | null) => void,
  ): void => {
    c.toBlob(
      (blob) => {
        if (blob === null) {
          fini(null, 'l’encodeur du navigateur n’a rien produit — image trop grande ?')
          return
        }
        const fr = new FileReader()
        fr.onload = () => fini(String(fr.result), null)
        fr.onerror = () => fini(null, 'la lecture de l’image encodée a échoué')
        fr.readAsDataURL(blob)
      },
      format === 'png' ? 'image/png' : 'image/jpeg',
      0.9,
    )
  }

  const travail = (e: EntreeCapture, cadreForce: Cadre | null): {
    pas(finMs: number): boolean
    sortie(): unknown
    annule(): unknown
  } => {
    let etape = 0
    let plan: Plan | null = null
    let toile: HTMLCanvasElement | null = null
    let image: string | null = null
    let echec: string | null = null
    let debutEncodage = 0
    return {
      /**
       * ⚠️ `finMs` N'EST PAS DÉCLARÉ, ET C'EST UN CHOIX QUI SE DIT ICI. Le
       * contrat de `file.ts` passe la borne de la frame à `pas`, pour qu'une
       * commande travaille jusqu'à elle puis rende la main. Aucun des quatre
       * pas ci-dessous ne sait s'arrêter en cours de route : un rendu ne se
       * scinde pas, un `toBlob` ne se met pas en pause. Le découpage est donc
       * ENTRE les pas, jamais dedans — chacun rend `false` sitôt fini, et la
       * file passe à la frame suivante. Ce qui les tient sous la frame n'est
       * pas la borne, ce sont leurs propres budgets : `DRAIN_CAPTURE_MS` pour
       * la cuisson, la taille de l'image (≤ 2048 px) pour le rendu,
       * `ENCODAGE_MAX_MS` pour l'attente.
       */
      pas(): boolean {
        if (etape === 0) {
          plan = preparer(e, cadreForce)
          etape = 1
          return false
        }
        if (etape === 1) {
          toile = capturer(plan!)
          etape = 2
          return false
        }
        if (etape === 2) {
          debutEncodage = performance.now()
          encoder(toile!, plan!.format, (url, err) => {
            image = url
            echec = err
          })
          etape = 3
          return false
        }
        if (echec !== null) throw erreur('interne', echec)
        if (image !== null) return true
        if (performance.now() - debutEncodage > ENCODAGE_MAX_MS) {
          throw erreur('budget',
            `l’encodage de l’image ${plan!.largeurPx} × ${plan!.hauteurPx} n’a pas rendu de réponse en ` +
            `${ENCODAGE_MAX_MS} ms — demande une image plus petite`)
        }
        return false
      },
      sortie() {
        const p = plan!
        const c = toile!
        return {
          image: image!,
          largeur: c.width,
          hauteur: c.height,
          cadre: {
            nd: p.r.nd, x: p.r.xm, y: p.r.ym, w: p.r.wm, h: p.r.hm,
            unites: { largeur: 1000, hauteur: +p.r.hUnites.toFixed(2) },
          },
        }
      },
      /**
       * COUPÉE EN PLEINE REPRISE (« Couper » du badge) : une capture n'écrit
       * RIEN au document, il n'y a donc aucun fruit à rendre — seulement
       * l'étape où elle en était.
       *
       * ⚠️ ET ON LÂCHE NOTRE RÉFÉRENCE À LA TOILE, RIEN DE PLUS. Une toile de
       * 2048² pèse 16 Mo, et la garder dans la closure d'une commande morte la
       * ferait vivre aussi longtemps que la promesse rejetée. Mais ce n'est PAS
       * une libération : un `toBlob` en vol retient le canvas jusqu'à son
       * rappel, et l'encodage ne s'annule pas. Le geste est « je ne le retiens
       * plus », pas « il est libéré » — le dire autrement promettrait une
       * garantie que ce code ne donne pas.
       */
      annule() {
        const ou = ['préparation', 'capture', 'encodage', 'attente de l’encodeur'][etape] ?? 'fin'
        toile = null
        image = null
        return { coupeePendant: ou, rienEcritAuDocument: true }
      },
    }
  }

  return [
    {
      nom: 'vision.capturer', mutante: false,
      entree: SCHEMAS['vision.capturer']!.entree,
      description: SCHEMAS['vision.capturer']!.description,
      demarrer: (e: EntreeCapture) => travail(e, null),
    },
    {
      nom: 'vision.vue', mutante: false,
      entree: SCHEMAS['vision.vue']!.entree,
      description: SCHEMAS['vision.vue']!.description,
      demarrer: (e: EntreeCapture) => travail(e, { type: 'vue' }),
    },
  ] as Commande<never, unknown>[]
}

/**
 * CE QUE L'ANNOTATION VA DESSINER, COMPTÉ AVANT DE LE DESSINER.
 *
 * ⚠️ DEUX BORNES, ET CHACUNE A SA RAISON. Le PAS EN PIXELS dit si la grille
 * sera lisible : sous deux pixels, deux lignes voisines se touchent et la
 * grille devient un aplat. Le NOMBRE DE LIGNES dit ce qu'elle va coûter : sur
 * un cadre très allongé, l'axe vertical se compte en unités de cadre, dont il
 * peut y avoir des centaines de milliers — un pas en pixels honorable y donne
 * quand même des milliers de lignes et autant de textes, tracés dans le ticker
 * de drainage. La première borne seule laissait passer ~8 000 lignes et
 * ~5 000 textes (relevé de la garde) ; les deux ensemble bornent les deux axes
 * ET les graduations.
 *
 * Les deux refusent en CHIFFRANT ce qui a été demandé : un mur nommé, jamais
 * une annotation silencieusement tronquée.
 */
function verifierAnnotations(
  o: Annotations, r: CadreResolu, largeurPx: number, k: number, nEtiquettes: number,
): void {
  /**
   * LE PLAFOND D'ÉTIQUETTES, désormais ATTEIGNABLE et EXERCÉ. Il a été posé à la
   * T7, quand la boucle d'`annoter` est née mais qu'aucun objet n'existait
   * encore : `nEtiquettes` valait alors toujours zéro, la branche ne pouvait pas
   * tomber, et le commentaire d'origine le disait — un plafond posé avant le
   * défaut plutôt qu'après. La T8 a branché la fabrique d'étiquettes sur le
   * registre d'objets, donc ce refus est maintenant joignable, et le banc de la
   * façade le fait tomber avec 257 objets nommés dans un même cadre.
   */
  if (o.objets === true && nEtiquettes > ETIQUETTES_MAX) {
    throw erreur('entree-invalide',
      `annoter.objets : ce cadre contient ${nEtiquettes} objets nommés, au-delà du plafond de ${ETIQUETTES_MAX} ` +
      'étiquettes — l’image serait illisible et leur tracé mangerait la frame. Choisis un cadre plus petit.')
  }
  const grille = o.grille ?? 0
  if (grille > 0 && grille * k < PAS_MIN_PX) {
    throw erreur('entree-invalide',
      `annoter.grille : un pas de ${grille} unités vaut ${(grille * k).toFixed(2)} px sur une image de ` +
      `${largeurPx} px de large — sous ${PAS_MIN_PX} px les lignes se touchent. Prends un pas plus grand, ` +
      'ou une image plus large.')
  }
  if (grille <= 0 && o.graduations !== true) return
  // Le pas des graduations est celui de la grille, ou `PAS_GRADUATION` quand
  // il n'y en a pas — la MÊME constante qu'`annoter` applique, IMPORTÉE d'elle
  // et non recopiée : deux chiffres pour une règle divergent en silence.
  const pas = grille > 0 ? grille : PAS_GRADUATION
  const enX = Math.floor(1000 / pas) + 1
  const enY = Math.floor(r.hUnites / pas) + 1
  if (enX > LIGNES_MAX || enY > LIGNES_MAX) {
    throw erreur('entree-invalide',
      `annoter : un pas de ${pas} unités demande ${enX} lignes en largeur et ${enY} en hauteur sur ce cadre ` +
      `(${Math.round(r.hUnites)} unités de haut pour 1000 de large) — le plafond est de ${LIGNES_MAX} par axe. ` +
      'Prends un pas plus grand, ou un cadre moins allongé.')
  }
}
