/**
 * BANC DU ZOOM PROFOND — l'ORACLE de la phase 1 (et de la phase 2).
 *
 * Il est écrit AVANT le premier correctif (tranche T0 de `docs/zoom-profond.md`
 * §5) et n'a touché aucune ligne de `src/`. Sa raison d'être : les tranches
 * T1-T5 seront jugées contre LUI, donc il doit savoir mesurer le mur
 * d'aujourd'hui AVANT qu'on essaie de le reculer. Le mur actuel est la
 * RÉFÉRENCE ; son recul est le progrès.
 *
 * ═══ CE QU'IL MESURE, ET AVEC QUEL INSTRUMENT ═══
 *
 * **La chasse au bord.** Un trait droit horizontal, pression constante, tracé
 * après un pan qui l'éloigne de l'ancre de sa cellule. À chaque palier de zoom
 * ×10 on RECENTRE le bord supérieur de l'encre sur le centre de l'écran, puis
 * on mesure où il est réellement. Un rendu juste ramène le bord au centre et le
 * garde DROIT. Un rendu quantifié le laisse ailleurs — ou le perd.
 *
 * **Pourquoi un BORD et pas un taux d'encre.** Le CONSTAT N°22 annonçait une
 * enveloppe à 10^11,3 : la mesure est juste, son instrument était aveugle. Elle
 * plongeait au cœur d'un pâté d'encre, où « 100 % de pixels noirs » reste vrai
 * quand la géométrie est en miettes (`docs/zoom-profond.md` §1.6, leçon n°96).
 * Ce banc mesure une POSITION, et le taux d'encre n'y sert QUE de garde de
 * prémisse (« la fenêtre est bien à cheval sur le bord »). La contre-preuve n°4
 * fait la démonstration en direct que le taux d'encre ment.
 *
 * **L'instrument de pixel.** `renderer.extract.pixels` sur `app.stage`, fenêtre
 * de 200 × 400 px au centre de l'écran, une seule lecture par mesure. Le stage
 * ne porte PAS le papier : un pixel vierge y vaut `(0,0,0,0)` en mono-calque et
 * la couleur du papier en composite. Un critère sur la seule luminance dirait
 * donc « encre » sur du vide en direct, et « rien » partout en composite — c'est
 * exactement le piège qu'a rencontré la première version de cette sonde. D'où
 * le critère retenu, valable dans les QUATRE régimes : on COMPOSE le pixel sur
 * la couleur de papier LUE DANS LE DOCUMENT (`stack.background.color`, leçon
 * n°48), puis on mesure sa distance à ce papier. Le seuil est la MOITIÉ de la
 * distance maximale relevée à l'étalonnage — il nomme donc sa calibration, il
 * n'est pas une constante tombée du ciel (leçon n°119).
 *
 * **Le bord est SOUS-PIXEL** : sur chaque colonne on cherche la transition
 * papier → encre et on interpole linéairement la distance entre les deux
 * pixels qui encadrent le seuil. La résolution est alors ~10⁻² px, deux ordres
 * de grandeur sous le pixel entier des sondes de conception — c'est ce qui
 * permet d'asserter « le pan de 1 px déplace de 1,0 ± 0,5 px » au lieu de
 * regarder un entier bouger ou pas.
 *
 * **Le recentrage est un FLOTTANT.** Les sondes de conception recentraient à
 * l'entier près ; leur résidu de ±0,5 px était ensuite multiplié par 10 au
 * palier suivant, et se lisait comme une dérive du moteur. Ici le pan de
 * recentrage vaut exactement `y − CY`, et le résidu de départ mesuré est de
 * −0,064 px. Ce que le banc lit ensuite est donc bien la faute du rendu.
 *
 * ═══ LES TROIS ENVELOPPES, NOMMÉES PAR LEUR MESURE ═══
 *
 * `docs/zoom-profond.md` §1.6 en distingue trois. Elles sont ici nommées par ce
 * qu'on mesure, jamais par un adjectif — un adjectif se relit de deux façons :
 *
 *  - `E_pan1`      dernier palier où commander 1 px déplace 1,0 ± 0,5 px ;
 *  - `E_pan40`     dernier palier où commander 40 px déplace 40 ± 1,5 px ;
 *  - `E_bord`      dernier palier où le bord revient à ± 1 px du centre après
 *                  recentrage, avec σ ≤ 0,5 px et ≥ 198/200 colonnes ;
 *  - `E_structure` dernier palier où le bord EXISTE encore (≥ 198/200 colonnes),
 *                  quelle que soit sa position — c'est l'enveloppe « l'image
 *                  tient » du §1.6, celle que le CONSTAT N°22 mesurait.
 *
 * `E_pan1`/`E_pan40` sont l'enveloppe où LA MAIN COMMANDE ENCORE ; `E_bord`
 * celle où l'encre est À SA PLACE ; `E_structure` celle où il reste une image.
 * Les deux premières se dégradent d'abord — c'est la correction que le §1.6
 * porte au CONSTAT N°22, et ce banc la rejoue à chaque exécution.
 *
 * ═══ LES PLANCHERS, ET POURQUOI ILS DOIVENT MONTER ═══
 *
 * Chaque régime porte un PLANCHER : l'enveloppe mesurée le 2026-08-19 sur
 * `vague10-theme` @ `091a423`, AVANT toute tranche de ré-ancrage. Le banc
 * assert `enveloppe ≥ plancher` — il attrape donc toute RÉGRESSION dès
 * aujourd'hui. Quand une tranche de la phase 1 livrera, l'enveloppe montera :
 * les contre-preuves n°1 et n°4, qui sont ADOSSÉES AU MUR D'AUJOURD'HUI,
 * cesseront de tomber et le harnais criera « BANC COMPLAISANT ». **C'est voulu,
 * et c'est le seul signal fiable de progrès** : une contre-preuve bâtie sur un
 * défaut ouvert meurt le jour où le défaut se ferme, et la leçon n°104 dit
 * qu'elle meurt EN SILENCE si on ne l'a pas dit. Ici elle meurt en ROUGE, et le
 * rouge veut dire : relever les planchers de ce fichier, ne pas supprimer le
 * cas.
 *
 * ═══ CE QUE CE BANC NE PEUT PAS ENCORE JOUER ═══
 *
 * Les contre-preuves 2, 3 et 4 du §4.2 (sabotage du ré-ancrage `?reancrage=0`,
 * sabotage du clip, sabotage du rayon baké) exigent le CODE de la phase 1. Elles
 * ne sont pas jouées ici — et elles ne sont pas non plus déguisées en cas verts
 * qui se sauteraient tout seuls, ce qui serait la définition d'un banc
 * complaisant. Elles sont annoncées en `note`, et le §5 du rapport T0 les porte
 * comme dette explicite de T2/T3.
 *
 * ═══ UNITÉS (leçon n°50) ═══
 *
 * `y`, `σ`, les pans et les dérives sont en **px ÉCRAN (CSS)**. Le palier `k`
 * est un exposant de 10 sur le **RATIO** `camera.zoom / stroke.drawZoom`, LU
 * dans le document à chaque palier et jamais supposé égal au zoom — au régime
 * « socle dézoomé » ils diffèrent de deux décades. Le taux d'encre est un
 * pourcentage de la fenêtre de mesure. Aucun de ces nombres n'est comparé à un
 * `detail` ni à un `tessDetail`.
 */

import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'

import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil, obstacle, recharger } from './pilote.mjs'

/* ═══════════ les grandeurs, ANNONCÉES avant toute mesure ═══════════ */

/** ⚠️ `?seed=N` avec N ≥ 1 est ce qui COUPE la persistance (`persist.enabled =
 * false`, main.ts) : sans lui le banc écrirait dans l'IndexedDB du document de
 * Reda. Ne jamais « simplifier » cette query. */
const SEMIS = '?seed=1'
/** La planche DENSE : c'est elle, et elle seule, qui allume `farMode`
 * (`index.count(vue) > MAX_MOUNTED`, main.ts ~2116). */
const SEMIS_DENSE = '?seed=8000'

const W = 1200
const H = 800
const CX = 600
const CY = 400

/** La fenêtre de mesure, au centre de l'écran — hors barre haute, hors sidebar,
 * hors barre du bas. 200 colonnes : le compte « ≥ 198/200 » du §4.1 en vient. */
const FEN = { x0: CX - 100, y0: CY - 200, w: 200, h: 400 }

/** LE PAN AVANT LE TRACÉ, en px écran. Il éloigne le trait de l'ancre de sa
 * cellule : posé sans lui, le trait tombe à `local ≈ 0` — le CAS CHANCEUX, qui
 * rend UNE décade d'enveloppe en plus (mesuré : `E_bord` 10^6 à pan (0,0)
 * contre 10^5 à pan (777,333)). Un banc qui l'oublierait surestimerait le
 * moteur d'une décade. */
const PAN_AVANT = [777, 333]

/** Le trait de référence : droit, horizontal, pression constante, 61 points. */
const TRACE = { x0: 200, x1: 1000, y: CY, n: 60, pression: 0.9 }

/** Paliers joués : ×10 par cran.
 *
 * ⚠️ **10 NE SUFFIT PLUS**, et c'est la tranche T2 (la loupe) qui l'a périmé :
 * avant elle, « 10 suffit à ENCADRER l'effondrement de tous les régimes (le plus
 * profond, `?legacy=1`, meurt à 10^9) » était vrai. Après elle, LES QUATRE
 * régimes atteignent 10^10 — c'est-à-dire le plafond du balayage, pas leur mur :
 * un banc qui s'arrête là ne mesure plus rien, il annonce sa propre borne.
 *
 * 12 pour aller CHERCHER le mur au-delà. La butée de zoom du produit vaut 10^11
 * (`camera.buteeEffective`), donc les paliers 11-12 disent, eux, où le PRODUIT
 * s'arrête — une information de dossier, pas un échec du moteur. */
const KMAX = 12

/* ── Les seuils du §4.1, chacun avec son unité ── */

/** Colonnes où un bord doit être trouvé, sur les 200 de la fenêtre. */
const COLS_MIN = 198
/** Droiture : écart-type du bord, en px écran. */
const SIGMA_MAX = 0.5
/** Position du bord après recentrage, en px écran autour de `CY`. */
const POS_TOL = 1
/** Quantum de pan : commander 1 px doit déplacer de 1,0 ± ceci (px écran). */
const PAN1_TOL = 0.5
/** Quantum de pan : commander 40 px doit déplacer de 40 ± ceci (px écran). */
const PAN40_TOL = 1.5
/** Garde de prémisse : la fenêtre est À CHEVAL sur le bord — ni vide, ni
 * saturée. Le §4.1 écrit « 50 ± 5 % » ; c'est vrai dès 10^1, mais FAUX à 10^0,
 * où le trait au zoom 1 ne couvre que 13,0 % d'une fenêtre de 400 px. Assertée
 * telle quelle, la prémisse ferait tomber le palier 0 pour une raison qui n'a
 * rien à voir avec la fidélité. La prémisse RÉELLE est donc l'encadrement, et
 * le « 50 ± 5 % » est asserté à part, à partir de 10^1. */
const ENCRE_A_CHEVAL = [5, 95]
const ENCRE_MOITIE = [45, 55]

/* ═══════════ LA TABLE DE RÉFÉRENCE DU §1.5, GRAVÉE ═══════════ */

/**
 * SONDE A du §1.5 (chasse au bord), telle qu'elle a été publiée, AVEC son pas
 * et son instrument (leçon n°119) — sans quoi deux relectures honnêtes rendent
 * deux verdicts sur la même phrase.
 *
 *   instrument : capture d'écran PNG 1200×800, seuil d'encre `r,g,b < 70`,
 *                bord au PIXEL ENTIER, recentrage par pan ENTIER ;
 *   pas        : un palier = ×10 exact, `zoomAtDirect(600, 400, 10)` ;
 *   scène      : pinceau taille max, pan (777,333) avant le tracé, `?seed=1`.
 *
 * Ce banc mesure la MÊME scène avec un instrument PLUS FIN (extract du stage,
 * bord sous-pixel, recentrage flottant). Les deux colonnes sont donc rendues
 * côte à côte, et le cas n'assert que ce qui est reproductible d'un instrument
 * à l'autre : la FORME de la table (jusqu'où le bord tient, où il meurt), pas
 * la décimale.
 *
 * ⚠️ Le 10^7 de la publication (`y 297`) est la mesure AVANT le pan de
 * recentrage ; APRÈS ce pan le bord est à 497. Les deux chiffres décrivent le
 * même fait — à ce palier le pan déplace l'encre de 200 px d'un coup — et c'est
 * pourquoi un chiffre sans son pas n'est pas rejouable.
 */
const REF_1_5_A = [
  { k: 0, y: 400, sigma: 0, cols: 200, encre: 49.8 },
  { k: 1, y: 400, sigma: 0, cols: 200, encre: 50.0 },
  { k: 2, y: 399, sigma: 0, cols: 200, encre: 50.0 },
  { k: 3, y: 399, sigma: 0, cols: 200, encre: 50.0 },
  { k: 4, y: 399, sigma: 0, cols: 200, encre: 50.0 },
  { k: 5, y: 400, sigma: 0, cols: 200, encre: 49.8 },
  { k: 6, y: 409, sigma: 0, cols: 200, encre: 47.5 },
  { k: 7, y: 297, sigma: 0, cols: 200, encre: 75.5 }, // avant recentrage ; 497 après
  { k: 8, y: null, sigma: null, cols: 0, encre: 0 },
  { k: 9, y: null, sigma: null, cols: 0, encre: 100 }, // le 100 % de la métrique aveugle
]

/**
 * SONDE B du §1.5 (quantum de pan), même scène, même pas. `d40` et `d1` sont
 * les déplacements RÉELS, en px écran, d'un pan commandé de 40 px puis de 1 px.
 * Instrument de la publication : bord au pixel entier — d'où les `41,0` et
 * `0,0` là où le banc lit `39,7` et `1,3`.
 */
const REF_1_5_B = [
  { k: 0, d40: 40.0, d1: 1.0 },
  { k: 1, d40: 40.0, d1: 1.0 },
  { k: 2, d40: 40.0, d1: 1.0 },
  { k: 3, d40: 40.0, d1: 1.0 },
  { k: 4, d40: 41.0, d1: 0.0 },
  { k: 5, d40: 41.0, d1: 0.0 },
  { k: 6, d40: 25.0, d1: 0.0 },
  { k: 7, d40: 0.0, d1: 0.0 },
]

/**
 * LA LOI DU §1.3, gravée elle aussi : `erreur ≈ A × 2⁻²⁴`, avec
 * `A = local × ratio` en px écran et `local ≈ 333` unités (l'offset y du pan
 * avant tracé). Le banc la compare au quantum de pan MESURÉ, et ne demande
 * qu'un ACCORD D'ORDRE DE GRANDEUR (facteur 4) : la loi prédit une magnitude,
 * pas une décimale, et la publication elle-même l'annonce « validée à un
 * facteur 2 près ».
 */
const EPS_F32 = 2 ** -24
const LOCAL_REF = 333
const LOI_FACTEUR = 4

/* ═══════════ LES PLANCHERS — le mur du 2026-08-19, par régime ═══════════ */

/**
 * Mesuré sur `vague10-theme` @ `091a423`, Chrome 1200×800, avec CE fichier.
 * `E_*` = dernier palier `k` (exposant de 10 sur le ratio) qui tient.
 *
 * ⚠️ Ces nombres sont des PLANCHERS, pas des cibles : le banc exige
 * `mesuré ≥ plancher`. Une tranche de la phase 1 qui les fait monter doit les
 * réécrire ICI, dans le même diff — c'est la seule façon qu'une régression
 * ultérieure sur le gain acquis se voie.
 */
const PLANCHERS = {
  direct: { pan1: 9, pan40: 9, bord: 9, structure: 9 },
  composite: { pan1: 9, pan40: 9, bord: 9, structure: 9 },
  legacy: { pan1: 9, pan40: 9, bord: 9, structure: 9 },
  farMode: { pan1: 9, pan40: 9, bord: 9, structure: 9 },
}
/**
 * ⚠️ **CES PLANCHERS ONT ÉTÉ RELEVÉS À LA TRANCHE T2**, et les anciens restent
 * écrits ici parce que ce sont eux qui disent le progrès :
 *
 *   régime     | pan1 | pan40 | bord | structure   (avant → après, en décades)
 *   direct     | 4→9  | 4→9   | 5→9  | 7→9
 *   composite  | 4→9  | 4→9   | 5→9  | 7→9
 *   legacy     | 4→9  | 4→9   | 6→9  | 8→9
 *   farMode    | 4→9  | 4→9   | 7→9  | 7→9
 *
 * Mesuré après la loupe : `bord` rend 10^10 dans les quatre régimes, `pan1`
 * rend 10^12 en direct et legacy, 10^11 en farMode, 10^10 en composite. Le
 * plancher est posé à **9** — une décade SOUS la plus basse des colonnes, la
 * règle de ce fichier (« un plancher se pose sur la colonne la plus basse »), et
 * une décade de marge pour le bruit de frontière (leçon n°107).
 *
 * ⚠️ ILS NE SONT PAS POSÉS À 10 : le mur mesuré n'est pas le mur du MOTEUR. Le
 * balayage monte à 10^12 et la BUTÉE DE ZOOM du produit vaut 10^11
 * (`camera.buteeEffective`) — c'est elle, pas la précision, qui arrête `bord`
 * quelque part vers 10^10. La phase 1 promet 10^15 ; ce que ce banc peut en
 * VOIR s'arrête à la butée. Dépendance signalée, pas contournée (§2.7).
 */

/**
 * ⚠️ `pan40` est gravé à 4 dans TOUS les régimes alors que composite, legacy et
 * farMode ont rendu 5 ou 6 à la mesure de gravure. Ce n'est pas une coquille :
 * à 10^5 le pan de 40 px rend 37,44 px en direct et 40,50 px en composite — le
 * palier est PILE sur la frontière du quantum, et un plancher posé sur la
 * meilleure des colonnes rougirait au bruit (leçon n°107 : un seuil encadre son
 * propre A/B, et je me suis trompé dans les deux sens en une heure). Un
 * plancher est un PLANCHER : il se pose sur la colonne la plus basse.
 *
 * ⚠️ LES MARGES, pour qu'un rouge soit diagnosticable et pas subi. Trois
 * exécutions consécutives ont rendu des enveloppes IDENTIQUES au chiffre, mais
 * deux planchers FRÔLENT leur seuil et ne le cachent pas :
 *
 *   - `direct.pan1 = 4` : à 10^4, un ordre de 1 px déplace 1,29 px — la
 *     tolérance est ±0,5, il reste 0,21 px de marge ;
 *   - `direct.pan40 = 4` : à 10^4, 39,71 px pour 40 — 1,21 px de marge sur 1,5.
 *
 * Un rouge SUR CES DEUX-LÀ, sur une autre machine ou un autre GPU, se lit
 * d'abord dans la table imprimée (la colonne `pan1`/`pan40` du palier concerné)
 * avant d'être appelé régression. Les autres planchers ont au moins une décade
 * de marge.
 */

/** COÛT DE RÉFÉRENCE du zoom ORDINAIRE (§4.5), mesuré avec ce fichier : 60
 * crans de molette ×1,3 puis ÷1,3, 3 frames par cran, `?seed=8000`.
 * ⚠️ Instrument : `performance.now()` est grossi par Chrome (pas de 0,1 ms).
 * Le seuil porte donc sur un PLAFOND large, jamais sur une égalité. */
const COUT_CRANS = 60
const COUT_FRAMES_PAR_CRAN = 3
const COUT_PLAFOND_MS = 0.5

/**
 * LE PIRE FRAME, LU DE `__encre.perf()` — et pourquoi ce n'est PAS une moyenne.
 *
 * ⚠️ CE QUE `perf()` REND EST SIX MAXIMA, PAS SIX CUMULS. `src/main.ts` le dit
 * à sa déclaration (« Instrumentation par phase (max glissant, remis à zéro à la
 * lecture) ») et ses cinq sites d'écriture sont tous de la forme
 * `if (t − t0 > perf.x) perf.x = t − t0`. Les sommer puis DIVISER par le nombre
 * de frames — ce que ce fichier faisait à TROIS endroits (le pan du fond, le
 * zoom ordinaire, et le plafond de loupes, ce dernier trouvé par la garde
 * adverse après les deux autres) — ne rend donc pas des ms/frame : ça rend un
 * nombre sans unité (leçon n°50) qui DÉCROÎT quand on allonge la pose, c'est-à-
 * dire un cas d'autant plus facile qu'on l'éprouve plus longtemps (leçon n°123).
 * Deux mesures d'aveuglement, sous sabotage « clip inerte » : le pan du fond
 * rendait « 0,0217 ms/frame | OK » avec 5 682 triangles re-tessellés au lieu de
 * 2, et le plafond de loupes « 0,0267 | OK » avec 35 232 triangles tenus au lieu
 * de 192 — 183 fois la géométrie pour 15 % de grandeur.
 *
 * Les six phases sont des intervalles DISJOINTS et SUCCESSIFS de la MÊME frame
 * (t1→t2 `refresh`, t2→t3 `chunks`, t3→t4 `mount`, t4→t5 `tiles`, t6→t7
 * `compose`) : le coût d'UNE frame est leur somme SUR CETTE FRAME. Comme deux
 * maxima peuvent venir de deux frames différentes, le pire frame de la fenêtre
 * n'est pas lisible exactement — il est ENCADRÉ :
 *
 *     max(les six maxima)  ≤  pire frame réel  ≤  somme(les six maxima)
 *
 * On publie les DEUX bornes et on assert la HAUTE : quand la mesure ne sépare
 * pas, le critère de départage est le coût du regret (leçon n°125), et un
 * majorant qui rougit se discute, un minorant qui verdit ne se discute plus.
 *
 * ⚠️ RÉSERVE NOMMÉE : lire le pire frame EXACTEMENT demanderait un compteur de
 * SOMME PAR FRAME dans `src/main.ts` (un `max` sur `t7 − t1`). C'est une
 * modification de production, elle n'est pas faite ici, et tant qu'elle ne l'est
 * pas l'écart entre les deux bornes reste la marge d'ignorance de ce banc.
 */
const pireFrame = (p) => {
  const v = Object.values(p).filter((x) => typeof x === 'number')
  return {
    majorant: v.reduce((a, b) => a + b, 0),
    plancher: v.length === 0 ? NaN : Math.max(...v),
    /** ⚠️ LA GARDE DE PRÉMISSE — sans elle, un `perf()` MUET (sonde renommée,
     * objet vide, seaux non numériques) rend `majorant = 0`, c'est-à-dire un cas
     * VERT à « 0,000 ms » sur un instrument mort. C'est exactement la classe que
     * les gardes d'étalon de la section MUR ferment (leçon n°101) ; elle valait
     * aussi ici, et les trois cas de coût la traversent. */
    garde:
      v.length === 0
        ? `PRÉMISSE FAUSSE — \`perf()\` n’a rendu AUCUN compteur numérique (${JSON.stringify(p)}) : « 0,000 ms » serait un vert sur un instrument muet`
        : null,
  }
}

/**
 * COÛT AU PLAFOND DE LOUPES (piège F) — le trou de la tranche T2 : le coût
 * ci-dessus est celui du zoom ORDINAIRE, où aucune loupe n'existe.
 *
 * ⚠️ CES DEUX SEUILS SONT DES BUDGETS, PAS DES CALIBRATIONS, et il faut le dire
 * avant de les lire (leçon n°107) : `4 ms` est la MOITIÉ du budget d'une frame à
 * 120 Hz (8,33 ms) laissée au CPU du moteur, et `×4` borne ce que la loupe a le
 * droit de multiplier. Aucun des deux ne sort d'une mesure — la mesure, elle,
 * s'imprime en note à côté, et le jour où elle existe ces seuils se réécrivent
 * AVEC elle. Le travail de discrimination est fait par le RAPPORT (A/B sur la
 * même machine, même document) ; l'absolu n'est là que comme garde-fou.
 */
const COUT_LOUPES_FRAMES = 30
const COUT_LOUPES_PLAFOND_MS = 4
const COUT_LOUPES_RAPPORT_MAX = 4

/* ═══════════════════════════ outillage ═══════════════════════════ */

const SORTIES = new URL('./sorties/', import.meta.url)

/** Capture d'écran, UNIQUEMENT quand un cas tombe. Rend le chemin à afficher. */
async function capture(page, nom) {
  // `fileURLToPath` et non `.pathname` : le dépôt vit dans un chemin à ESPACES,
  // qu'une URL rend percent-encodés — le fichier serait écrit sous un nom que
  // personne ne retrouve.
  const dossier = fileURLToPath(SORTIES)
  mkdirSync(dossier, { recursive: true })
  const chemin = `${dossier}${nom}.png`
  await page.screenshot({ path: chemin })
  return chemin
}

/**
 * DÉCODEUR PNG minimal (8 bits, non entrelacé, RGB ou RGBA) — `zlib` est dans
 * Node, donc ce banc n'a AUCUNE dépendance de plus que les autres.
 *
 * Il ne sert qu'à UNE chose : contre-vérifier l'instrument principal. La sonde
 * lit le STAGE ; la capture lit le FRAMEBUFFER RÉEL de Chrome. Si les deux
 * donnent le même bord, l'extract ne raconte pas une histoire à part — et c'est
 * la seule façon d'écarter le soupçon qui pèse sur toute sonde qui court-
 * circuite l'écran (leçon n°85 : une sonde qui lit à côté valide des défauts).
 */
function decoderPng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('capture : ce n’est pas un PNG')
  let o = 8
  let w = 0
  let h = 0
  let prof = 0
  let type = 0
  let entrelace = 0
  const idat = []
  while (o + 8 <= buf.length) {
    const len = buf.readUInt32BE(o)
    const nom = buf.toString('latin1', o + 4, o + 8)
    const d = buf.subarray(o + 8, o + 8 + len)
    if (nom === 'IHDR') {
      w = d.readUInt32BE(0)
      h = d.readUInt32BE(4)
      prof = d[8]
      type = d[9]
      entrelace = d[12]
    } else if (nom === 'IDAT') idat.push(d)
    else if (nom === 'IEND') break
    o += 12 + len
  }
  if (prof !== 8 || entrelace !== 0 || (type !== 6 && type !== 2)) {
    throw new Error(`capture : PNG non géré (profondeur ${prof}, type ${type}, entrelacement ${entrelace})`)
  }
  const bpp = type === 6 ? 4 : 3
  const brut = zlib.inflateSync(Buffer.concat(idat))
  const out = Buffer.alloc(w * h * bpp)
  let p = 0
  for (let y = 0; y < h; y++) {
    const filtre = brut[p++]
    const lig = y * w * bpp
    const prec = (y - 1) * w * bpp
    for (let i = 0; i < w * bpp; i++) {
      const x = brut[p + i]
      const a = i >= bpp ? out[lig + i - bpp] : 0
      const b = y > 0 ? out[prec + i] : 0
      const c = i >= bpp && y > 0 ? out[prec + i - bpp] : 0
      let v
      if (filtre === 0) v = x
      else if (filtre === 1) v = x + a
      else if (filtre === 2) v = x + b
      else if (filtre === 3) v = x + ((a + b) >> 1)
      else {
        const pa = Math.abs(b - c)
        const pb = Math.abs(a - c)
        const pc = Math.abs(a + b - 2 * c)
        v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)
      }
      out[lig + i] = v & 255
    }
    p += w * bpp
  }
  return { w, h, bpp, px: out }
}

/* ═════════════════ L'INSTRUMENT JUMEAU — l'écran, pas le stage ═════════════════
 *
 * CONSTAT N°23, § 5b : `renderer.extract.pixels({target: app.stage})` NE REND PAS
 * ce que l'écran montre au zoom profond. Mesuré au même instant, même caméra :
 * l'extract dit 0 % d'encre là où la capture en montre 29,6 %, et 74,5 % là où
 * elle en montre 0. Le 51/0 de ce banc était donc vert sur un instrument qui ne
 * regarde pas le rendu que Reda regarde.
 *
 * D'où DEUX instruments, et une règle qui les départage :
 *  - l'ÉCRAN (capture CDP → `decoderPng`) est la VÉRITÉ. C'est le framebuffer que
 *    Chrome a réellement présenté ; c'est ce que l'œil de Reda reçoit.
 *  - le STAGE (`extract`) est GARDÉ, parce qu'il porte l'état de rendu
 *    (`farMode`, `mounted`, `composite`, `ratio`) que la capture ne peut pas dire,
 *    et parce qu'il est bien moins cher.
 *  - une PRÉMISSE D'ACCORD les tient ensemble là où ils doivent s'accorder
 *    (`K_ACCORD`). Elle crie dans les DEUX sens : le jour où l'extract redevient
 *    fiable au fond, ou cesse de l'être en surface, un cas le dit.
 *
 * ⚠️ La chasse au bord est ÉCRITE DEUX FOIS — ici en Node, et dans `LIRE_PIXELS`
 * en page — et c'est exactement le piège de la leçon n°66. Elle n'est acceptée
 * QUE parce que la prémisse d'accord est sa garde : deux copies qui divergeraient
 * feraient tomber `casAccord` au premier palier sain. Réunir les deux aurait
 * demandé de réécrire `LIRE_PIXELS`, donc de perturber les chiffres de référence
 * que T3 doit retrouver bit-identiques. Le choix est celui-là, et il est gardé.
 */

/**
 * LA CHASSE AU BORD, en Node — le jumeau littéral de `LIRE_PIXELS`, même règle
 * (le HAUT de la plus longue plage d'encre de la colonne), même interpolation
 * sous-pixel, même médiane/MAD. Seule la mesure de DISTANCE change de source :
 * la capture est OPAQUE (Chrome a déjà composé sur le papier), là où l'extract
 * doit composer lui-même sur l'alpha.
 */
function chasserBord(img, fen, papier, seuil) {
  const dist = (x, y) => {
    const o = ((fen.y0 + y) * img.w + (fen.x0 + x)) * img.bpp
    let m = 0
    for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(img.px[o + c] - papier[c]))
    return m
  }
  const bords = []
  const plages = []
  let encre = 0
  let lus = 0
  for (let x = 0; x < fen.w; x++) {
    let meilleurY = -1
    let meilleurL = 0
    let debut = -1
    for (let y = 0; y < fen.h; y++) {
      const dedans = dist(x, y) >= seuil
      if (dedans && debut < 0) debut = y
      if ((!dedans || y === fen.h - 1) && debut >= 0) {
        const fin = dedans ? y : y - 1
        const len = fin - debut + 1
        if (len > meilleurL) {
          meilleurL = len
          meilleurY = debut
        }
        debut = -1
      }
      lus++
      if (dedans) encre++
    }
    if (meilleurY > 0) {
      const d0 = dist(x, meilleurY - 1)
      const d1 = dist(x, meilleurY)
      bords.push(fen.y0 + meilleurY - 1 + (d1 === d0 ? 0.5 : (seuil - d0) / (d1 - d0)))
      plages.push(meilleurL)
    }
  }
  const trie = bords.slice().sort((a, b) => a - b)
  const median = (a) => (a.length === 0 ? NaN : a.length % 2 ? a[a.length >> 1] : (a[(a.length >> 1) - 1] + a[a.length >> 1]) / 2)
  const moy = median(trie)
  const ecarts = bords.map((u) => Math.abs(u - moy)).sort((a, b) => a - b)
  return {
    cols: bords.length,
    colsTot: fen.w,
    y: moy,
    sigma: bords.length === 0 ? NaN : 1.4826 * median(ecarts),
    plage: plages.length === 0 ? NaN : plages.slice().sort((a, b) => a - b)[plages.length >> 1],
    encre: (100 * encre) / lus,
  }
}

/** La mesure d'ÉCRAN : une capture, décodée, chassée sur la MÊME fenêtre. */
async function mesurerEcran(page, seuil, papier) {
  const img = decoderPng(await page.screenshot())
  // Un `deviceScaleFactor ≠ 1` rendrait une image plus grande : la fenêtre FEN y
  // tomberait DANS les bornes mais AILLEURS — donc sur du papier vierge, donc
  // « pas de bord », donc un défaut imputé au moteur. Le banc doit exploser, pas
  // mesurer à côté (leçon n°85).
  if (img.w !== W || img.h !== H) {
    throw new Error(`capture ${img.w}×${img.h} au lieu de ${W}×${H} — la fenêtre de mesure ne vise plus`)
  }
  return chasserBord(img, FEN, papier, seuil)
}

/**
 * ATTENDRE QUE LA SCÈNE AIT FINI DE CONVERGER — une garde de prémisse, pas un
 * `sleep`.
 *
 * Elle est née d'une mesure, et d'un défaut qui n'est PAS de cette campagne : le
 * régime `farMode` (planche dense, tuiles cuites à la demande sous budget par
 * frame) ne rend pas la même chose d'une passe à l'autre au palier 0. Relevé sur
 * trois exécutions du MÊME code, même machine : taux d'encre 15,4 % / 19,0 % /
 * 18,8 %, σ 0,076 / 0,075 / 0,265 px, et un quantum de pan qui a fini par sortir
 * à 11,21 px au lieu de 1. Le banc mesurait la cuisson des tuiles en croyant
 * mesurer le moteur ; il était vert par chance, et l'instrument d'écran (plus
 * lent d'une capture) a fait tomber le dé de l'autre côté.
 *
 * On ne dort donc pas un nombre de millisecondes : on redemande la mesure
 * jusqu'à ce que DEUX lectures consécutives coïncident, et on rend le nombre
 * d'essais qu'il a fallu — pour qu'un jour où la convergence s'allonge, le
 * chiffre le dise au lieu de se cacher dans une constante d'attente.
 */
const STAB_ESSAIS = 12
const STAB_TOL = 0.05
/**
 * ⚠️ VERSION 2, ÉCRITE APRÈS LA GARDE ADVERSE. La première ne testait que la
 * STABILITÉ : un champ de tuiles figé dans un état DÉGRADÉ (deux colonnes de
 * poussière, 3 % d'encre) rendait deux lectures identiques, donc « convergé »,
 * donc une prémisse verte sur une scène cassée. Elle ne mesurait aucune des
 * grandeurs dont le symptôme est fait. Elle exige maintenant la SANTÉ en plus de
 * l'immobilité — et elle lit les DEUX instruments, à la cadence exacte de
 * `tableRegime` (extract + capture par palier), sans quoi elle certifierait une
 * cadence qui n'est pas celle de la mesure qui suit.
 */
const sain = (m) =>
  m.cols >= COLS_MIN &&
  m.plage >= PLAGE_MIN &&
  m.encre >= ENCRE_A_CHEVAL[0] &&
  m.encre <= ENCRE_A_CHEVAL[1]
async function stabiliser(page, seuil, papier) {
  const lire = async () => {
    const m = await mesurer(page, seuil)
    // La capture est demandée MÊME si on n'en lit que le coût : c'est elle qui
    // décale la cadence, et une garde qui ne la paie pas ne garde pas la bonne.
    const e = await mesurerEcran(page, seuil, papier)
    return { ...m, yE: e.y, colsE: e.cols }
  }
  let precedent = await lire()
  for (let i = 1; i <= STAB_ESSAIS; i++) {
    await frame(page, 6)
    const m = await lire()
    if (
      sain(m) &&
      Number.isFinite(m.y) &&
      Number.isFinite(precedent.y) &&
      Math.abs(m.y - precedent.y) <= STAB_TOL &&
      Math.abs(m.encre - precedent.encre) <= 0.5
    ) {
      return { converge: true, essais: i, ...m }
    }
    precedent = m
  }
  return { converge: false, essais: STAB_ESSAIS, ...precedent }
}

/**
 * Jusqu'où les deux instruments DOIVENT s'accorder. 11, parce que c'est la butée
 * de zoom d'un document tracé à ×1 (`RATIO_MAX × drawZoom`) : au-delà, le banc
 * ne mesure plus le moteur mais sa propre borne — sauf dans la section du MUR,
 * qui lève la butée exprès.
 */
const K_ACCORD = 11
/** L'accord exigé entre les deux instruments, en px de bord. */
const ACCORD_TOL = 0.1
/** Combien de paliers doivent avoir été RÉELLEMENT jugés pour que la prémisse
 * d'accord veuille dire quelque chose. Sans ce plancher, une scène où tout est
 * muet sauf le palier 0 rendrait « d'accord » (défaut relevé par la garde). */
const MIN_JUGES = 8

/**
 * LA LECTURE DE PIXELS, EN PAGE — une seule fonction, deux régimes.
 *
 * `seuil === null` : ÉTALONNAGE. Rend le papier lu dans le document et la
 * distance MAXIMALE relevée dans la fenêtre, plus la part de pixels qui
 * atteignent ce maximum (le « plateau »). Sans plateau, le maximum serait un
 * pixel d'anticrénelage isolé et le seuil qui en descend serait du hasard.
 *
 * `seuil` numérique : MESURE. Rend le bord sous-pixel colonne par colonne, son
 * écart-type, le taux d'encre, et l'état de rendu (`farMode`, `mounted`,
 * `composite`) — pour que le régime soit LU, jamais supposé (leçon n°102).
 *
 * ⚠️ `mounted` et `composite` sont rendus pour être IMPRIMÉS, pas pour prouver
 * une présence : au moteur chunké, un trait résident d'un chunk n'entre jamais
 * dans `mounted`, et `0/N` n'y est pas une anomalie (`zoom-profond.md` §1.1).
 * La présence de l'encre se prouve sur le BORD, qui dérive du document.
 */
const LIRE_PIXELS = ([f, seuil]) => {
  const E = window.__encre
  const app = E.app
  const Rect = app.screen.constructor
  // Le papier vient du DOCUMENT (`stack.background.color`), jamais d'une
  // constante de thème : le banc doit rester juste si Reda change de papier.
  const v = parseInt(String(E.stack.background.color).replace('#', ''), 16)
  const papier = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
  const out = app.renderer.extract.pixels({
    target: app.stage,
    frame: new Rect(f.x0, f.y0, f.w, f.h),
    resolution: 1,
  })
  const px = out.pixels
  const w = out.width
  const h = out.height
  // Distance au papier APRÈS composition sur le papier : c'est le seul critère
  // qui vaille à la fois en direct (papier = alpha 0) et en composite (papier =
  // #f7f5f0 opaque écrit par `compose()`).
  const dist = (x, y) => {
    const o = (y * w + x) * 4
    const a = px[o + 3] / 255
    let m = 0
    for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(px[o + c] * a + papier[c] * (1 - a) - papier[c]))
    return m
  }
  if (seuil === null) {
    let max = 0
    let hauts = 0
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) max = Math.max(max, dist(x, y))
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (dist(x, y) >= max - 5) hauts++
    return { papier, max, plateau: +((100 * hauts) / (w * h)).toFixed(2) }
  }
  // LE BORD EST LE HAUT DE LA PLUS LONGUE PLAGE D'ENCRE de la colonne, jamais
  // la PREMIÈRE transition rencontrée. La règle a été écrite après une mesure :
  // sur la planche dense (`?seed=8000`), un trait du semis — large d'un ou deux
  // pixels au dézoom — se pose au-dessus du trait de référence et VOLE la
  // première transition ; l'écart-type du bord passait alors de 0,00 à 60 px et
  // le banc accusait le moteur. Le trait de référence, lui, occupe la moitié de
  // la fenêtre : sa plage est d'un ordre de grandeur au-dessus de toute
  // poussière. Sur `?seed=1` la règle ne change rien (une seule plage).
  const bords = []
  const plages = []
  let encre = 0
  let lus = 0
  for (let x = 0; x < w; x++) {
    let meilleurY = -1
    let meilleurL = 0
    let debut = -1
    for (let y = 0; y < h; y++) {
      const dedans = dist(x, y) >= seuil
      if (dedans && debut < 0) debut = y
      if ((!dedans || y === h - 1) && debut >= 0) {
        const fin = dedans ? y : y - 1
        const len = fin - debut + 1
        if (len > meilleurL) {
          meilleurL = len
          meilleurY = debut
        }
        debut = -1
      }
      lus++
      if (dedans) encre++
    }
    // Sous-pixel : la montée du haut de la plage, interpolée entre le pixel
    // vide qui la précède et son premier pixel d'encre. Une plage qui commence
    // à la première ligne de la fenêtre n'a pas de pixel vide au-dessus : elle
    // n'a donc pas de bord mesurable, et elle ne compte pas.
    if (meilleurY > 0) {
      const d0 = dist(x, meilleurY - 1)
      const d1 = dist(x, meilleurY)
      bords.push(f.y0 + meilleurY - 1 + (d1 === d0 ? 0.5 : (seuil - d0) / (d1 - d0)))
      plages.push(meilleurL)
    }
  }
  // Aucun ratio sur ensemble vide (leçon n°101) : sans bord, `y` et `σ` sont
  // NaN et le disent, ils ne valent pas 0.
  //
  // LA POSITION EST UNE MÉDIANE ET LA DISPERSION UNE MAD, pas une moyenne et un
  // écart-type. Raison mesurée : sur `?seed=8000`, un trait du semis qui TOUCHE
  // le bord du trait de référence rallonge sa plage de deux ou trois pixels sur
  // quelques colonnes ; l'écart-type classique passait alors à 4,2 px et faisait
  // tomber un palier parfaitement rendu. La médiane ignore ces colonnes, la MAD
  // aussi, et sur un bord PROPRE les deux valent exactement la moyenne et
  // l'écart-type (mesuré : 0,000 partout en direct). L'écart-type classique est
  // rendu quand même (`sigmaBrut`) : une statistique robuste peut masquer un
  // défaut porté par 10 % des colonnes, et on ne masque rien qu'on n'imprime.
  const trie = bords.slice().sort((a, b) => a - b)
  const median = (a) => (a.length === 0 ? NaN : a.length % 2 ? a[a.length >> 1] : (a[(a.length >> 1) - 1] + a[a.length >> 1]) / 2)
  const moy = median(trie)
  const ecarts = bords.map((u) => Math.abs(u - moy)).sort((a, b) => a - b)
  const sigma = bords.length === 0 ? NaN : 1.4826 * median(ecarts)
  const brut = bords.length === 0 ? NaN : bords.reduce((s, u) => s + u, 0) / bords.length
  const sigmaBrut = bords.length === 0
    ? NaN
    : Math.sqrt(bords.reduce((s, u) => s + (u - brut) ** 2, 0) / bords.length)
  const st = E.state()
  const vivants = E.strokes.filter((s) => !s.deleted)
  const ref = vivants.length === 0 ? null : vivants[vivants.length - 1]
  return {
    cols: bords.length,
    colsTot: w,
    y: moy,
    sigma,
    sigmaBrut,
    // Hauteur médiane de la plage retenue : elle dit si le bord mesuré est bien
    // celui du trait de référence (des centaines de px) ou celui d'une
    // poussière (quelques px). C'est la garde de l'instrument lui-même.
    plage: plages.length === 0 ? NaN : plages.slice().sort((a, b) => a - b)[plages.length >> 1],
    encre: (100 * encre) / lus,
    zoom: E.camera.zoom,
    // LE RATIO, lu dans le document et non supposé égal au zoom.
    drawZoom: ref === null ? NaN : ref.drawZoom,
    ratio: ref === null ? NaN : E.camera.zoom / ref.drawZoom,
    traits: vivants.length,
    farMode: st.farMode,
    mounted: st.mounted,
    composite: st.composite,
    calques: st.calques.length,
  }
}

const etalonner = (page) => page.evaluate(LIRE_PIXELS, [FEN, null])
const mesurer = (page, seuil) => page.evaluate(LIRE_PIXELS, [FEN, seuil])

/** Un pan VERTICAL en px écran, par le chemin DIRECT (1:1, cible et valeur
 * rendue écrites ensemble — le chemin lissé mesurerait la latence du lissage,
 * pas le rendu, leçon n°100). Accepte les flottants : c'est ce qui rend le
 * recentrage exact. */
const panY = async (page, d) => {
  await page.evaluate((v) => window.__encre.camera.panDirect(0, v), d)
  await frame(page, 5)
}

/**
 * RECENTRAGE GROSSIER PAR LE MONDE — le filet quand le bord a QUITTÉ la fenêtre
 * de mesure. L'instrument de pixel ne rend alors que `NaN`, et un recentrage qui
 * s'appuie dessus ne peut plus rien rattraper : c'est ce qui a fait rendre
 * « 0/200 colonnes » à toute une table du balayage T4, en silence.
 *
 * Il POSITIONNE, il ne MESURE pas : la grandeur sous test reste lue par
 * `mesurer`. On amène le bord haut du dernier trait à `CY` en lisant sa bbox
 * MONDE (donc le document, leçon n°48), à quelques pixels près — le recentrage
 * fin par le pixel se fait ensuite, comme d'habitude.
 */
const recentrerParLeMonde = async (page) => {
  const d = await page.evaluate(([cy]) => {
    const E = window.__encre
    const v = E.strokes.filter((s) => !s.deleted)
    const s = v[v.length - 1]
    if (s === undefined) return null
    return E.camera.worldToScreenY(s.wx0, s.wy0) - cy
  }, [CY])
  if (d !== null && Number.isFinite(d)) await panY(page, d)
}

/** Un palier : ×10 vers le CENTRE de l'écran, par le chemin direct. */
const plonger = async (page, f = 10) => {
  await page.evaluate(([x, y, k]) => window.__encre.camera.zoomAtDirect(x, y, k), [CX, CY, f])
  await frame(page, 8)
}

/**
 * LE TRAIT DE RÉFÉRENCE — pinceau, taille MAXIMALE de la brosse, droit,
 * horizontal, pression constante.
 *
 * La taille passe par le curseur RÉEL de la sidebar (`input` dispatché sur
 * l'élément), pas par `tools.settings` : régler une brosse par le modèle
 * prouverait un chemin que l'utilisateur n'a pas (préambule de `pilote.mjs`).
 * `reglerTaille` du pilote viserait la valeur en px ; ici on veut le MAXIMUM de
 * la brosse quel qu'il soit, d'où `s.value = s.max`.
 */
async function poserReference(page, cdp) {
  await choisirOutil(page, 'pinceau')
  await page.evaluate(() => {
    const s = document.getElementById('curseur-taille')
    s.value = s.max
    s.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const pts = []
  for (let i = 0; i <= TRACE.n; i++) {
    pts.push([TRACE.x0 + ((TRACE.x1 - TRACE.x0) * i) / TRACE.n, TRACE.y, TRACE.pression])
  }
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait de référence ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
  return pts
}

/**
 * L'ANCRAGE RÉEL du trait de référence, lu dans le champ de chunks.
 *
 * C'est la grandeur dont dépend TOUTE l'enveloppe (§1.3 : `A = local × ratio`),
 * et c'est elle que le pan avant tracé sert à ne pas laisser à zéro. Le banc
 * l'IMPRIME : une enveloppe sans son offset local n'est pas rejouable
 * (leçon n°119), et deux exécutions à des offsets différents rendraient deux
 * verdicts honnêtes sur la même phrase.
 */
const ancrage = (page) => page.evaluate(() => {
  const E = window.__encre
  const vivants = E.strokes.filter((s) => !s.deleted)
  const s = vivants[vivants.length - 1]
  if (s === undefined) return null
  const f = E.stack.fieldFor(s.layerId)
  let cellule = null
  for (const [clef, liste] of f.entries) {
    for (const en of liste) {
      if (cellule === null) cellule = { clef, ox: en.ox, oy: en.oy, scale: en.scale }
    }
  }
  return {
    origine: [+s.originX.toFixed(2), +s.originY.toFixed(2)],
    drawZoom: s.drawZoom,
    cellule,
    // L'offset LOCAL en y : c'est lui qui pilote l'erreur du bord horizontal.
    localY: cellule === null ? null : +(s.originY * cellule.scale - cellule.oy).toFixed(2),
  }
})

/**
 * LE QUANTUM DE PAN à un palier : commander 40 px, puis 1 px de plus, et
 * remettre la vue où elle était.
 *
 * Les deux commandes sont dans le MÊME sens (l'aller), et le retour est un pan
 * unique de +41 : un banc qui laisserait la vue déplacée mesurerait le palier
 * suivant depuis un autre point (leçon n°102 — ranger l'état global qu'on a
 * modifié).
 */
async function quantumPan(page, seuil) {
  const y0 = (await mesurer(page, seuil)).y
  if (!Number.isFinite(y0)) return { d40: NaN, d1: NaN }
  await panY(page, -40)
  const y1 = (await mesurer(page, seuil)).y
  await panY(page, -1)
  const y2 = (await mesurer(page, seuil)).y
  await panY(page, 41)
  const y3 = (await mesurer(page, seuil)).y
  if (Number.isFinite(y3)) await panY(page, y3 - CY)
  return { d40: y1 - y0, d1: y2 - y1 }
}

/**
 * LA TABLE COMPLÈTE d'un régime : un palier par cran, la mesure BRUTE (avant
 * recentrage), le recentrage flottant, la mesure, le quantum de pan.
 *
 * Le palier 0 est mesuré SANS plongée : c'est l'étalon de la scène. Le bord y
 * est amené exactement au centre avant que le premier ×10 ne parte, sans quoi
 * son résidu serait multiplié par 10 et se lirait comme une dérive du moteur.
 */
async function tableRegime(page, seuil, { kmax = KMAX, quantum = true, papier = null, bracketEcran = false } = {}) {
  const lignes = []
  /**
   * LA MESURE D'UN PALIER, PAR LES DEUX INSTRUMENTS (constat n°23 § 5b). Le stage
   * porte l'état de rendu, l'écran porte la vérité ; les champs d'écran prennent
   * le suffixe `E` et ne remplacent RIEN — c'est `casAccord` qui dit s'il faut
   * les croire l'un après l'autre, et le tableau imprime les deux côte à côte.
   * `papier === null` : aucune capture (l'appelant n'a pas d'étalon), les champs
   * `E` valent NaN et le disent — ils ne valent pas 0 (leçon n°101).
   */
  const lesDeux = async () => {
    const m = await mesurer(page, seuil)
    if (papier === null) return { ...m, yE: NaN, colsE: NaN, sigmaE: NaN, plageE: NaN, encreE: NaN, bouge: 0 }
    const e = await mesurerEcran(page, seuil, papier)
    /**
     * LA SCÈNE A-T-ELLE BOUGÉ ENTRE LES DEUX INSTRUMENTS ? On relit le stage
     * APRÈS la capture et on publie l'écart.
     *
     * Sans ça, un palier où les tuiles cuisent encore (`farMode`) fait regarder
     * DEUX INSTANTS différents aux deux instruments, et la prémisse d'accord
     * impute au rendu ce qui n'est qu'un décalage de cadence. Mesuré : elle est
     * tombée à 10^1 sur `?seed=8000` avec 0,28 px d'écart, les deux instruments
     * voyant pourtant 200/200 colonnes.
     *
     * ⚠️ Ce n'est PAS une excuse à divergence : un palier qui bouge est EXCLU
     * du verdict mais COMPTÉ et IMPRIMÉ, et le plancher `MIN_JUGES` garde le
     * cas — une scène qui bougerait partout ferait tomber la prémisse faute de
     * paliers jugeables, au lieu de la faire passer sur un ensemble vide.
     */
    const m2 = await mesurer(page, seuil)
    const ecartLu = (a, b) =>
      Number.isFinite(a) && Number.isFinite(b)
        ? Math.abs(b - a)
        : Number.isFinite(a) !== Number.isFinite(b)
          ? Infinity
          : 0
    const bouge = ecartLu(m.y, m2.y)
    /**
     * ⚠️ LE BRACKET DE L'ÉCRAN — la moitié qui manquait à `bouge`.
     *
     * L'ordre des relevés est : stage₁ · écran₁ · stage₂ · écran₂. `bouge`
     * encadre donc la PREMIÈRE CAPTURE par deux lectures de stage, et `bougeE`
     * encadre la SECONDE LECTURE DE STAGE par deux captures — chacun couvre le
     * relevé de l'autre, aucun ne couvre toute la fenêtre.
     *
     * `bouge` attrape « la scène a bougé », mais seulement si le mouvement se
     * voit du côté stage. Le régime `farMode` a un second chemin — les TUILES
     * raster du champ lointain,
     * cuites sous budget par frame : quand l'une est reposée pendant la fenêtre
     * de mesure, le bord change à l'ÉCRAN sans que les deux lectures de stage se
     * contredisent, et le désaccord se lit comme un défaut du moteur. C'était un
     * compteur pour DEUX causes (leçon n°124) : « la scène est immobile » et
     * « les deux instruments regardent le même instant » n'étaient pas
     * distingués.
     *
     * On paie donc une SECONDE capture, et seulement là où elle sert
     * (`bracketEcran`) : `farMode` est le seul régime qui cuise pendant qu'on
     * mesure, et une capture par palier n'est pas gratuite. Les deux écarts sont
     * publiés SÉPARÉMENT — un palier exclu doit dire par quel bout il bougeait.
     *
     * ⚠️ LES `frame()` NE SONT PAS UN `sleep`, ELLES SONT LA MOITIÉ DE LA GARDE.
     * Deux captures demandées dos à dos rendent la MÊME frame présentée : leur
     * écart vaut 0 par construction, quel que soit l'état du moteur — un bracket
     * qui ne peut pas bouger ne garde rien (leçon n°123, la fenêtre saturée ;
     * n°95, la garde qui ne peut pas crier). Le bracket doit donc laisser passer
     * des frames RÉELLES : ce qu'il mesure alors est « l'écran est-il AU REPOS »,
     * qui est exactement la question.
     *
     * ⚠️ ═══ CE QUI EST PROUVÉ ICI, ET CE QUI NE L'EST PAS ═══
     *
     * Le mécanisme décrit ci-dessus (les tuiles cuisent pendant la mesure) est
     * une HYPOTHÈSE, pas un fait établi. Ce qui est prouvé, et rien de plus :
     *
     *  - le bracket SAIT CRIER et nomme le bout qui bouge — sabotage « la scène
     *    bouge de 0,4 px pendant la fenêtre » : « 0 palier jugé, 12 instable(s)
     *    (10^0 stage ±0.00 · écran ±0.32 px, …) | KO » ;
     *  - il NE PEUT PAS BLANCHIR : quand il exclut tout, le plancher
     *    `MIN_JUGES` fait tomber le cas au lieu de le vider en silence ;
     *  - le battement RAPPORTÉ (1 rouge sur 3, écarts 0,35-0,39 px pour un seuil
     *    de 0,1 ; stage 399,65 / écran 400,00 à 10^6, 399,94 / 400,33 à 10^9)
     *    n'a **jamais été reproduit ici** : six passes consécutives sur `fb9c1a4`
     *    rendent « 12 jugés, 0 instable, écart max 0,0592 px », donc le bracket
     *    n'a jamais eu à travailler et la stabilité observée NE LUI EST PAS DUE.
     *    Si le rouge tombe bien 1 fois sur 3, six verts d'affilée arrivent avec
     *    (2/3)⁶ = 8,8 % — ce n'est pas négligeable (leçon n°108).
     *
     * Ce que le bracket achète vraiment, donc : un rouge futur sera LISIBLE. Si
     * les paliers fautifs impriment « écran ±0,3 », c'est un décalage de cadence
     * et ils sont exclus ; s'ils impriment « stage ±0,00 · écran ±0,00 » avec un
     * écart de 0,35 px, ce n'est PAS la cadence — c'est une différence
     * structurelle entre `extract.pixels` (qui force un rendu synchrone du stage)
     * et `page.screenshot()` (qui rend la dernière frame présentée), et c'est là
     * qu'il faudra chercher. Cette piste-là n'est pas vérifiée non plus.
     */
    const e2 = bracketEcran ? await frame(page, 3).then(() => mesurerEcran(page, seuil, papier)) : null
    const bougeE = e2 === null ? 0 : ecartLu(e.y, e2.y)
    return { ...m, yE: e.y, colsE: e.cols, sigmaE: e.sigma, plageE: e.plage, encreE: e.encre, bouge, bougeE }
  }
  let m = await lesDeux()
  if (Number.isFinite(m.y)) {
    await panY(page, m.y - CY)
    m = await lesDeux()
  }
  lignes.push({ k: 0, derive: 0, ...m, ...(quantum ? await quantumPan(page, seuil) : { d40: NaN, d1: NaN }) })
  for (let k = 1; k <= kmax; k++) {
    await plonger(page)
    const brut = await mesurer(page, seuil)
    const derive = brut.y - CY
    if (Number.isFinite(brut.y)) await panY(page, derive)
    const apres = await lesDeux()
    const q = quantum && Number.isFinite(apres.y) ? await quantumPan(page, seuil) : { d40: NaN, d1: NaN }
    lignes.push({ k, derive, ...apres, ...q })
  }
  return lignes
}

/**
 * GARDE D'INSTRUMENT — le bord mesuré est-il celui du TRAIT DE RÉFÉRENCE ?
 *
 * La plage retenue par la chasse doit faire des dizaines de pixels de haut. Une
 * plage de 3 px serait une poussière du semis, et toute la table qui en
 * découlerait serait une table sur un autre objet — le genre de banc qui reste
 * vert sous une mutation qui casse ce que son titre promet (leçon n°114).
 */
const PLAGE_MIN = 20
const plageSaine = (lignes) => lignes.filter((l) => l.cols >= COLS_MIN && !(l.plage >= PLAGE_MIN))

/** Les quatre prédicats de fidélité d'un palier, chacun nommé. */
const tientBord = (l) => l.cols >= COLS_MIN && Math.abs(l.y - CY) <= POS_TOL && l.sigma <= SIGMA_MAX
const tientStructure = (l) => l.cols >= COLS_MIN
const tientPan1 = (l) => Number.isFinite(l.d1) && Math.abs(l.d1 - 1) <= PAN1_TOL
const tientPan40 = (l) => Number.isFinite(l.d40) && Math.abs(l.d40 - 40) <= PAN40_TOL

/**
 * L'ENVELOPPE d'un prédicat : le dernier palier CONTIGU depuis 0 qui le tient.
 *
 * Contigu, et non « le plus profond qui tient » : au-delà du mur, un palier
 * peut redevenir vrai par accident (l'encre effondrée retombe parfois sur le
 * centre). Une enveloppe qui compterait ce retour serait une enveloppe qui ment
 * dans le sens flatteur.
 */
function enveloppe(lignes, predicat) {
  let e = -1
  for (const l of lignes) {
    if (!predicat(l)) break
    e = l.k
  }
  return e
}

/** Une table, imprimée en clair : c'est elle qu'on relit quand un cas tombe. */
function imprimer(j, nom, lignes) {
  const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : '—')
  j.note(`table ${nom} — k | dérive | y−CY | σ(MAD) | σ(brut) | cols | plage | encre % | pan40 | pan1 | ratio ‖ ÉCRAN : y−CY | cols | plage | encre % | écart`)
  for (const l of lignes) {
    const ecart = Math.abs(l.yE - l.y)
    j.note(
      `  10^${String(l.k).padEnd(2)} ${f(l.derive, 2).padStart(9)} ${f(l.y - CY, 3).padStart(9)} ` +
      `${f(l.sigma).padStart(7)} ${f(l.sigmaBrut).padStart(7)} ${String(l.cols).padStart(3)}/${l.colsTot} ${f(l.plage, 0).padStart(4)} ` +
      `${f(l.encre, 1).padStart(6)} ` +
      `${f(l.d40, 2).padStart(7)} ${f(l.d1, 2).padStart(6)} ${Number.isFinite(l.ratio) ? l.ratio.toExponential(1) : '—'}` +
      ` ‖ ${f(l.yE - CY, 3).padStart(9)} ${String(l.colsE).padStart(3)}/${l.colsTot} ${f(l.plageE, 0).padStart(4)} ${f(l.encreE, 1).padStart(6)} ${f(ecart, 3).padStart(8)}`,
    )
  }
}

/**
 * LA PRÉMISSE D'ACCORD (constat n°23 § 5b) — les deux instruments voient-ils le
 * MÊME bord là où ils doivent ?
 *
 * Elle porte sur les paliers ≤ `K_ACCORD` UNIQUEMENT, et c'est tout son sens :
 * au-delà, la divergence est le DÉFAUT MESURÉ, pas une panne de banc. Ici, sous
 * la butée, une divergence ne peut vouloir dire que deux choses — l'extract a
 * cessé d'être fidèle plus tôt qu'on croit, ou les deux copies de la chasse au
 * bord ont divergé (leçon n°66). Les deux méritent un rouge.
 *
 * Les paliers sans bord des DEUX côtés sont exclus : deux instruments qui ne
 * voient rien ne sont pas d'accord, ils sont muets, et un accord sur du vide
 * serait de la complaisance.
 */
function casAccord(j, nom, lignes) {
  /**
   * ⚠️ VERSION 2, ÉCRITE APRÈS LA GARDE ADVERSE. La première filtrait
   * `cols >= COLS_MIN && colsE >= COLS_MIN` — c'est-à-dire qu'elle JETAIT
   * exactement le défaut qu'elle est écrite pour attraper : « un instrument
   * aveugle pendant que l'autre voit » (§ 5b : l'extract dit 0 % là où la
   * capture montre 29,6 %). Ce palier-là sortait de l'ensemble au lieu de le
   * faire rougir, et `comparables.length > 0` suffisait ensuite à passer au vert
   * sur le seul palier 0. Un instrument infidèle dès 10^3 aurait donc rendu
   * « 1 palier d'accord, écart 0,0000 px ».
   *
   * Désormais un DÉSACCORD DE PRÉSENCE est un fautif, et la couverture est
   * exigée : tous les paliers jusqu'à `K_ACCORD` doivent avoir été jugés.
   */
  const dansPortee = lignes.filter((l) => l.k <= K_ACCORD)
  const presence = (l) => l.cols >= COLS_MIN
  const presenceE = (l) => l.colsE >= COLS_MIN
  // Les paliers où AUCUN des deux ne voit rien sont muets, pas d'accord ; ceux
  // où la scène a bougé ENTRE les deux instruments ne sont pas comparables.
  // Les deux sont comptés et imprimés, jamais silencieux.
  const muets = dansPortee.filter((l) => !presence(l) && !presenceE(l))
  /**
   * ⚠️ L'INSTABILITÉ SE LIT DES DEUX CÔTÉS. `l.bouge` encadre la capture par
   * deux lectures de stage ; `l.bougeE` encadre les lectures de stage par deux
   * captures (cf. `tableRegime`, option `bracketEcran`). Un palier n'est
   * comparable que si les DEUX bouts sont immobiles — sinon les deux
   * instruments regardent deux instants et le décalage de cadence s'impute au
   * moteur. `?? 0` : les tables qui ne paient pas la seconde capture (mur,
   * régimes non denses) n'ont pas de `bougeE` et ne changent donc pas de
   * verdict par ce diff.
   */
  const instable = (l) => Math.max(l.bouge, l.bougeE ?? 0)
  const bougeants = dansPortee.filter((l) => !muets.includes(l) && instable(l) > ACCORD_TOL)
  const comparables = dansPortee.filter((l) => !muets.includes(l) && !bougeants.includes(l))
  const fautifs = comparables.filter(
    (l) =>
      presence(l) !== presenceE(l) ||
      (presence(l) && presenceE(l) && !(Math.abs(l.yE - l.y) <= ACCORD_TOL)),
  )
  const juges = comparables.length
  const ecarts = comparables
    .filter((l) => presence(l) && presenceE(l))
    .map((l) => Math.abs(l.yE - l.y))
  return j.cas(
    `instrument ${nom} · le STAGE et l’ÉCRAN voient le même bord sous 10^${K_ACCORD}`,
    `même PRÉSENCE de bord et écart ≤ ${ACCORD_TOL} px à tout palier ≤ 10^${K_ACCORD}, sur ≥ ${MIN_JUGES} paliers jugés`,
    fautifs.length === 0
      ? `${juges} palier(s) jugé(s), ${muets.length} muet(s), ${bougeants.length} instable(s)${bougeants.length ? ' (' + bougeants.map((l) => `10^${l.k} stage ±${l.bouge.toFixed(2)} · écran ±${(l.bougeE ?? 0).toFixed(2)} px`).join(', ') + ')' : ''} · écart max ${ecarts.length ? Math.max(...ecarts).toFixed(4) : '—'} px`
      : `divergents : ${fautifs
          .map((l) => `10^${l.k} stage ${l.cols}/200 à ${l.y.toFixed(2)} / écran ${l.colsE}/200 à ${Number.isFinite(l.yE) ? l.yE.toFixed(2) : '—'} (bracket stage ±${l.bouge.toFixed(3)} · écran ±${(l.bougeE ?? 0).toFixed(3)} px)`)
          .join(' · ')}`,
    juges >= MIN_JUGES && fautifs.length === 0,
  )
}

/** La garde d'instrument, en un cas — un par régime, jamais mutualisée : c'est
 * le régime DENSE qui la rend nécessaire, et une garde jouée une seule fois
 * couvrirait le régime où elle ne sert à rien. */
function casPlage(j, nom, lignes) {
  const sales = plageSaine(lignes)
  return j.cas(
    `instrument ${nom} · le bord mesuré est celui du TRAIT, pas d’une poussière`,
    `plage d’encre retenue ≥ ${PLAGE_MIN} px à tout palier qui rend un bord`,
    sales.length === 0
      ? `${lignes.filter((l) => l.cols >= COLS_MIN).length} paliers, plage médiane ${lignes.filter((l) => l.cols >= COLS_MIN).map((l) => l.plage).join('/')} px`
      : `paliers douteux : ${sales.map((l) => `10^${l.k} plage ${l.plage} px`).join(', ')}`,
    sales.length === 0,
  )
}

/** Le trait de référence, tracé en OBLIQUE — il ne sert qu'à la contre-preuve
 * de droiture (un σ ≤ 0,5 px sur une pente n'a aucune raison de tenir). */
async function poserOblique(page, cdp) {
  await choisirOutil(page, 'pinceau')
  await page.evaluate(() => {
    const s = document.getElementById('curseur-taille')
    s.value = s.max
    s.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const pts = []
  for (let i = 0; i <= TRACE.n; i++) {
    const u = i / TRACE.n
    pts.push([TRACE.x0 + (TRACE.x1 - TRACE.x0) * u, CY - 60 + 120 * u, TRACE.pression])
  }
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
}

/* ═══════ T1 — L'ANCRE DANS LE TESSELLATEUR (auto-test, sans navigateur) ═══════

 * POURQUOI UN AUTO-TEST ET PAS LA CHASSE AU BORD. T1 est de la PLOMBERIE PURE :
 * elle ajoute `BrushOptions.originShift` et le fait mordre, mais AUCUN appelant
 * ne le pose encore (c'est T2). Le mur du §1.5 ne peut donc pas reculer d'un
 * pouce, et un banc qui prétendrait le contraire mentirait. Ce qui SE mesure à
 * T1, c'est la plomberie elle-même : le décalage translate-t-il EXACTEMENT ? le
 * neutre est-il BIT-IDENTIQUE ? le gain de précision existe-t-il là où on
 * l'annonce ? le décalage reste-t-il HORS du document ?
 *
 * L'INSTRUMENT : le code de PRODUCTION transpilé par esbuild à chaque exécution
 * (jamais recopié, leçon n°66), et pour le neutre le même fichier tel qu'il est
 * au commit FIGÉ `TEMOIN_NEUTRE` — le témoin est l'état d'avant la tranche, lu
 * de git, pas une table de nombres recopiée, et surtout PAS `HEAD`.
 */

const ANCRE_SEULE = process.argv.includes('--ancre')

/**
 * LE TÉMOIN DU NEUTRE — un SHA FIGÉ ET NOMMÉ, jamais `HEAD`.
 *
 * ⚠️ `git show HEAD:src/tessellate.ts` a été le témoin tant que la tranche
 * n'était pas committée. Depuis `22b69d1` puis `e0fec4b`, HEAD CONTIENT la tranche : sur
 * un arbre propre — l'état normal — le témoin et le sujet sont le MÊME source,
 * le diff bit à bit vaut 0 PAR CONSTRUCTION, et les deux cas qui s'en servent
 * (le neutre et `centerlineFor`) ne peuvent plus tomber. Ils n'attrapaient plus
 * qu'une modification NON COMMITTÉE ; une régression du neutre qui serait
 * committée passait au vert. Leçon n°109 : un cas qui ne peut pas échouer pour
 * la raison qu'il annonce est PIRE qu'un cas absent. Même convention que
 * `bancs/banc-etage.mjs`, qui épingle sa base et la fait crier.
 *
 * ═══ LA RÈGLE, EN UNE PHRASE ═══
 *
 * **Le témoin s'épingle au PARENT DE LA TRANCHE JUGÉE, et il ne se ré-épingle
 * que pour suivre une évolution VOULUE du neutre — JAMAIS pour verdir un
 * rouge.** Un rouge de ce cas dit soit « une tranche a bougé le neutre sans le
 * vouloir » (c'est un défaut, on le corrige), soit « une tranche a bougé le
 * neutre exprès » (c'est une décision, on avance le témoin ET on l'écrit ici,
 * comme `d3f1064` l'a été). Avancer le témoin pour faire taire un rouge qu'on
 * n'a pas expliqué, c'est reconstruire le défaut d'origine avec une décoration.
 *
 * ═══ CE QU'IL VAUT AUJOURD'HUI, ET LA PORTÉE QUE LE TITRE DOIT DIRE ═══
 *
 * `93418a7` = le PARENT de `22b69d1` (« l'ancre vit dans `buildProfile` ») :
 * le dernier état de `src/tessellate.ts` AVANT qu'`originShift` y entre. Il
 * couvre donc les DEUX tranches que ce banc juge — T1 (l'ancre) et T3 (le clip,
 * `e0fec4b`) —, et c'est cette portée que le titre du cas annonce, pas une de
 * plus. Le cran d'après (`8a74b0a`, parent de `e0fec4b`) ne garderait que T3 ;
 * il a été mesuré vert lui aussi, et écarté pour cette seule raison.
 *
 * ⚠️ POURQUOI UN SHA AUSSI ANCIEN NE FABRIQUE PAS UN TÉMOIN HYBRIDE — vérifié,
 * pas supposé : `src/tessellate.ts` n'importe RIEN de `src/` (son unique import
 * est `perfect-freehand`, épinglé par le lock). Le témoin transpilé est donc le
 * fichier d'époque ENTIER, pas un vieux corps recompilé contre des dépendances
 * neuves.
 *
 * ⚠️ ET POURQUOI IL RESTE VERT MALGRÉ `d3f1064` — mesuré avant d'être écrit.
 * « La boucle ronde » a déplacé la pression simulée EXPRÈS entre les deux
 * tranches ; on pouvait craindre qu'un témoin pré-`22b69d1` rougisse pour un
 * progrès voulu. Les sept régimes rendent 0 bit d'écart contre `93418a7` comme
 * contre `8a74b0a` et `d3f1064` : le déplacement ne les traverse pas. Le jour
 * où une tranche déplacera VOLONTAIREMENT le neutre, ce cas rougira et le
 * témoin devra AVANCER — c'est une décision qui s'écrit ; il ne redevient
 * jamais `HEAD`.
 *
 * ⚠️ CE QUE LES SEPT RÉGIMES NE COUVRENT PAS (leçon n°122 : nommer ce que
 * l'instrument ne voit pas). SIX d'entre eux portent `bakedRadius: true` et
 * court-circuitent donc le calcul de rayon ; seul « ordinaire » le traverse.
 * Mesuré par sabotage : une mutation de `r *= scale` dans `buildProfile` fait
 * bouger 130 bits sur « ordinaire » et ZÉRO sur les six autres.
 */
const TEMOIN_NEUTRE = '93418a7'

await jouer('ZOOM PROFOND T1 — l’ancre dans le tessellateur (plomberie, sans navigateur)', async (j) => {
  const { execFileSync } = await import('node:child_process')
  const { mkdtemp, writeFile } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { pathToFileURL } = await import('node:url')
  const { build } = await import('esbuild')

  const RACINE = process.cwd()
  const dir = await mkdtemp(join(tmpdir(), 'zp-t1-'))
  const charger = async (contenu, nom) => {
    const out = join(dir, nom)
    await build({
      stdin: { contents: contenu, resolveDir: join(RACINE, 'src'), loader: 'ts', sourcefile: 'tessellate.ts' },
      bundle: true, format: 'esm', outfile: out, logLevel: 'error',
    })
    return import(pathToFileURL(out).href)
  }
  const { readFile } = await import('node:fs/promises')
  const SRC = await readFile(join(RACINE, 'src/tessellate.ts'), 'utf8')
  const T = await charger(SRC, 'tess.mjs')
  /** Le même fichier tel qu'il est au commit FIGÉ `TEMOIN_NEUTRE` : le témoin
   * du neutre, et la raison pour laquelle ce n'est PAS `HEAD` y est écrite. */
  const SRC_AVANT = execFileSync('git', ['show', `${TEMOIN_NEUTRE}:src/tessellate.ts`], { cwd: RACINE, encoding: 'utf8', maxBuffer: 64 << 20 })
  const AVANT = await charger(SRC_AVANT, 'tessAvant.mjs')
  /** ⚠️ LA GARDE QUI REND LES DEUX CAS SUIVANTS NON VIDES. Un témoin identique
   * au fichier de travail transpile le MÊME source deux fois : `diff` vaut alors
   * 0 par construction, quel que soit l'état du code. C'est exactement ce que le
   * témoin `HEAD` faisait sur un arbre propre, et rien ne le disait. */
  j.cas(
    'prémisse · le témoin du neutre est un AUTRE source que le fichier de travail',
    `\`git show ${TEMOIN_NEUTRE}:src/tessellate.ts\` diffère de \`src/tessellate.ts\` — sinon les deux cas qui suivent comparent le code à LUI-MÊME`,
    SRC_AVANT === SRC
      ? `IDENTIQUE au fichier de travail (${SRC.length} octets) — le témoin EST le sujet, les cas 2 et 3 sont vides`
      : `témoin ${TEMOIN_NEUTRE} : ${SRC_AVANT.length} octets · travail : ${SRC.length} octets`,
    SRC_AVANT !== SRC,
  )

  /** La brosse du banc : opaque, rayon baké, caméra au repos — les longueurs du
   * tessellateur sont alors en px de dessin, comparables telles quelles. */
  const BROSSE = { size: 40, bakedRadius: true, netCut: true, detail: 1, radiusScale: 1, minRadius: 0.35 }
  /** Un trait droit de 40 points, pas de 8 px, rayon 20 — et un DÉCALAGE entier
   * de 2^20, exactement représentable en f32 comme en f64 : le seul choix qui
   * rend l'assertion « décaler ≡ translater l'entrée » EXACTE plutôt que
   * tolérante (leçon n°119 — un chiffre porte les conditions qui le rendent
   * rejouable). */
  const DEC = [1 << 20, 1 << 19]
  const trait = (x0, y0) => {
    const p = []
    for (let i = 0; i < 40; i++) p.push(x0 + i * 8, y0 + (i % 2 === 0 ? 0 : 1), 20)
    return Float32Array.from(p)
  }
  /** Le MÊME trait, entrée translatée de `−DEC` : la référence de l'exactitude. */
  const traitDecale = (x0, y0) => {
    const src = trait(x0, y0)
    const out = new Float32Array(src.length)
    for (let i = 0; i < src.length / 3; i++) {
      out[i * 3] = src[i * 3] - DEC[0]
      out[i * 3 + 1] = src[i * 3 + 1] - DEC[1]
      out[i * 3 + 2] = src[i * 3 + 2]
    }
    return out
  }
  const copie = (g) => ({
    pos: Float32Array.from(g.positions.subarray(0, g.vertexCount * 2)),
    idx: Uint32Array.from(g.indices.subarray(0, g.indexCount)),
    nv: g.vertexCount,
    ni: g.indexCount,
  })
  /** Différence BIT À BIT de deux géométries : nombre de sommets/indices qui
   * diffèrent, et le pire écart. `Object.is` pour que ±0 et NaN comptent. */
  const diff = (a, b) => {
    if (a.nv !== b.nv || a.ni !== b.ni) return { bits: -1, pire: Infinity, note: `tailles différentes (${a.nv}/${a.ni} vs ${b.nv}/${b.ni})` }
    let bits = 0
    let pire = 0
    for (let i = 0; i < a.pos.length; i++) {
      if (!Object.is(a.pos[i], b.pos[i])) {
        bits++
        pire = Math.max(pire, Math.abs(a.pos[i] - b.pos[i]))
      }
    }
    for (let i = 0; i < a.idx.length; i++) if (a.idx[i] !== b.idx[i]) bits++
    return { bits, pire, note: '' }
  }

  /* ── 1. LE DÉCALAGE TRANSLATE EXACTEMENT — rayon baké ── */
  const P0 = trait(0, 0)
  const gRef = copie(T.tessellateStroke(traitDecale(0, 0), { ...BROSSE }))
  const gDec = copie(T.tessellateStroke(P0, { ...BROSSE, originShift: DEC }))
  const d1 = diff(gRef, gDec)
  j.cas(
    'T1 · poser le décalage ≡ translater l’entrée, AU BIT (rayon baké)',
    '0 sommet et 0 indice différents entre « entrée translatée » et « originShift posé »',
    d1.note || `${d1.bits} bit(s) différent(s) sur ${gRef.pos.length} · ${gRef.nv} sommets · pire écart ${d1.pire}`,
    d1.bits === 0,
  )

  /* ── 2. LE NEUTRE EST BIT-IDENTIQUE À L'ÉTAT D'AVANT (témoin `TEMOIN_NEUTRE`) ── */
  const regimes = [
    ['ordinaire (pression simulée, fuseaux)', [[100, 100, 0.5], [180, 130, 0.7], [260, 90, 0.4], [340, 160, 0.9], [420, 120, 0.5]], { size: 24, thinning: 0.6, streamline: 0.3, simulatePressure: true, taperStart: 0.6, taperEnd: 1.4, detail: 1 }],
    ['verrouillé (radiusScale ≠ 1)', trait(0, 0), { ...BROSSE, radiusScale: 7.5, detail: 1 }],
    ['translucide (aucun plan de coupe)', trait(0, 0), { ...BROSSE, netCut: false }],
    ['embout plat', trait(0, 0), { ...BROSSE, tip: 'flat' }],
    ['morceau à PLANS de coupe fournis', trait(0, 0), { ...BROSSE, capStart: false, capEnd: false, cutStartDir: [1, 0], cutEndDir: [0.98, 0.19] }],
    ['ligne centrale EXACTE (texte)', trait(0, 0), { ...BROSSE, exactCenterline: true }],
    ['zoom profond (detail élevé)', trait(0, 0), { ...BROSSE, detail: 4096 }],
  ]
  const neutres = regimes.map(([nom, pts, o]) => {
    const a = copie(AVANT.tessellateStroke(pts, o))
    const b = copie(T.tessellateStroke(pts, o))
    return { nom, nv: b.nv, ...diff(a, b) }
  })
  const gN = neutres.some((r) => r.nv === 0) ? `PRÉMISSE FAUSSE — un régime rend 0 sommet : ${neutres.filter((r) => r.nv === 0).map((r) => r.nom).join(', ')}` : null
  j.cas(
    `T1 · sans \`originShift\`, NI T1 NI T3 n’ont bougé le neutre (bit-identique à l’avant-tranche ${TEMOIN_NEUTRE})`,
    `0 bit différent dans les 7 régimes (positions ET indices), témoin FIGÉ = \`git show ${TEMOIN_NEUTRE}:src/tessellate.ts\` — le parent de \`22b69d1\`, donc l’état d’avant les DEUX tranches`,
    gN ?? neutres.map((r) => `${r.nom} ${r.bits === 0 ? '=' : r.bits + ' bits'}`).join(' · '),
    gN === null && neutres.every((r) => r.bits === 0),
  )

  /* ── 3. LES DEUX CONSTRUCTEURS PORTENT LE MÊME DÉCALAGE ── */
  const clRef = AVANT.centerlineFor(traitDecale(0, 0), { ...BROSSE })
  const clDec = T.centerlineFor(P0, { ...BROSSE, originShift: DEC })
  let clBits = 0
  const clM = Math.min(clRef.x.length, clDec.x.length)
  for (let i = 0; i < clM; i++) {
    if (!Object.is(clRef.x[i], clDec.x[i]) || !Object.is(clRef.y[i], clDec.y[i]) || !Object.is(clRef.r[i], clDec.r[i])) clBits++
  }
  const gCl = clRef.x.length !== clDec.x.length ? `PRÉMISSE FAUSSE — ${clRef.x.length} points contre ${clDec.x.length}` : clM === 0 ? 'PRÉMISSE FAUSSE — ligne centrale vide' : null
  j.cas(
    'T1 · `centerlineFor` (l’export SVG) porte le MÊME décalage que `tessellateStroke`',
    '0 point différent — les deux constructeurs partagent `buildProfile`, il n’y a PAS deux sites à tenir synchrones',
    gCl ?? `${clM} points de ligne centrale · ${clBits} différent(s)`,
    gCl === null && clBits === 0,
  )

  /* ── 4. LE GAIN — la raison d'être de la tranche ── */
  /** Le trait, posé LOIN de l'origine du repère de dessin : c'est la magnitude
   * qui tue (`erreur ≈ magnitude × 2⁻²⁴`). On compare le PAS entre sommets
   * consécutifs — une grandeur que la quantification hache — au même trait posé
   * à l'origine, qui est la vérité. */
  const LOIN = 1 << 23
  const ecartAuVrai = (g, vrai, dx, dy) => {
    let pire = 0
    for (let i = 0; i < vrai.pos.length; i += 2) {
      pire = Math.max(pire, Math.abs(g.pos[i] - dx - vrai.pos[i]), Math.abs(g.pos[i + 1] - dy - vrai.pos[i + 1]))
    }
    return pire
  }
  const vrai = copie(T.tessellateStroke(trait(0, 0), { ...BROSSE }))
  const GAIN_MIN = 100
  /**
   * DEUX CONFIGURATIONS, et la seconde existe pour que la première ne soit pas
   * la seule. `LOIN` est une puissance de deux et l'ancre l'annule EXACTEMENT :
   * c'est la démonstration propre, mais c'est aussi la plus flatteuse. La
   * seconde prend une magnitude et une ancre qui ne s'annulent PAS (l'ancre est
   * une grille dyadique grossière, ce que T4 posera), donc un résidu réel.
   */
  const gains = [
    ['exacte', LOIN, [LOIN, LOIN]],
    ['réaliste (ancre dyadique, résidu non nul)', 12_345_678.375, [12_582_912, 12_582_912]],
  ].map(([nom, loin, anc]) => {
    const sans = copie(T.tessellateStroke(trait(loin, loin), { ...BROSSE }))
    const avec = copie(T.tessellateStroke(trait(loin, loin), { ...BROSSE, originShift: anc }))
    const vraiDecale = copie(T.tessellateStroke(trait(loin - anc[0], loin - anc[1]), { ...BROSSE }))
    return {
      nom,
      loin,
      eSans: ecartAuVrai(sans, vrai, loin, loin),
      eAvec: ecartAuVrai(avec, vraiDecale, 0, 0) + ecartAuVrai(vraiDecale, vrai, loin - anc[0], loin - anc[1]),
    }
  })
  j.cas(
    'T1 · à grande magnitude, le décalage RÉTABLIT la géométrie',
    `écart au trait de référence divisé par ≥ ${GAIN_MIN}, dans les DEUX configurations`,
    gains.map((g) => `${g.nom} (${g.loin.toExponential(2)} px, quantum f32 ${(g.loin * 2 ** -24).toFixed(3)}) : sans ${g.eSans.toFixed(4)} → avec ${g.eAvec.toFixed(4)} px · rapport ${g.eAvec === 0 ? '∞' : (g.eSans / g.eAvec).toFixed(0)}`).join(' · '),
    gains.every((g) => g.eSans > 0 && (g.eAvec === 0 || g.eSans / g.eAvec >= GAIN_MIN)),
  )

  /* ── 5. LE DÉCALAGE N'ENTRE PAS DANS LE DOCUMENT ── */
  /** ⚠️ Brosse À BAKER, jamais `BROSSE` (bakedRadius: true) : avec une brosse
   * déjà bakée, `bakeRadius` sort par le PASSE-PLAT avant la ligne qui force
   * `originShift: undefined` — et le cas mesurait le passe-plat, pas le
   * garde-fou. Sabotage joué par la garde P1T1 : garde-fou retiré, brosse
   * bakée → 0 différence (le cas restait VERT) ; brosse à baker → 44 valeurs,
   * pire écart 1 048 576,027 px — LE DOCUMENT ENTIER déplacé d'une frame.
   * C'est le seul garde-fou entre une décision de FRAME et le DOCUMENT. */
  const BRUT5 = [[300, 400, 0.5], [340, 420, 0.7], [380, 400, 0.6], [420, 440, 0.8]]
  const O5 = { size: 40, thinning: 0.5, streamline: 0.35, detail: 1 }
  const bakeSans = T.bakeRadius(BRUT5, { ...O5 })
  const bakeAvec = T.bakeRadius(BRUT5, { ...O5, originShift: DEC })
  let bakeBits = 0
  for (let i = 0; i < bakeSans.length; i++) if (!Object.is(bakeSans[i], bakeAvec[i])) bakeBits++
  j.cas(
    'T1 · `bakeRadius` IGNORE le décalage — le document ne bouge pas',
    '0 valeur différente sur une brosse À BAKER (le vrai chemin de la découpe), pas sur le passe-plat',
    bakeSans.length === 0 ? 'PRÉMISSE FAUSSE — bakeRadius rend un tableau vide' : `${bakeSans.length / 3} points bakés · ${bakeBits} différent(s)`,
    bakeSans.length > 0 && bakeBits === 0,
  )

  /* ── CONTRE-PREUVE · le décalage posé AU MOMENT D'ÉCRIRE LES SOMMETS ── */
  /** LE PIÈGE QUE CETTE TRANCHE EXISTE POUR ÉVITER, joué en vrai : soustraire
   * l'ancre à la dernière ligne (au lieu de `buildProfile`) donne des sommets
   * qui ont DÉJÀ traversé deux arrondis f32 à pleine magnitude. La translation
   * paraît juste — et le GAIN n'existe pas. L'assertion « ce placement-là gagne
   * autant » DOIT tomber. */
  const ANCRE_LECTURE = '  const shift = opts.originShift\n  const ax = shift === undefined ? 0 : shift[0]\n  const ay = shift === undefined ? 0 : shift[1]'
  if (!SRC.includes(ANCRE_LECTURE)) throw new Error('la lecture de `originShift` dans `buildProfile` est introuvable — la contre-preuve ne saboterait rien')
  let sites = 0
  const ANCRE_TESS = 'export function tessellateStroke(\n  rawPoints: number[][] | Float32Array,\n  opts: BrushOptions,\n): StrokeGeometry {'
  if (!SRC.includes(ANCRE_TESS)) throw new Error('la signature de `tessellateStroke` est introuvable')
  const tardSrc = SRC
    // le décalage NE mord plus dans `buildProfile`…
    .replace(ANCRE_LECTURE, '  const ax = 0\n  const ay = 0')
    .replace(ANCRE_TESS, 'let zpTard: [number, number] = [0, 0]\n' + ANCRE_TESS + '\n  zpTard = opts.originShift ?? [0, 0]')
    // …il est appliqué aux NEUF écritures de sommets, c'est-à-dire au dernier
    // moment, exactement comme le ferait une implémentation naïve.
    // ⚠️ NEUF depuis T3 (le clip au visible) : la couronne CLIPPÉE d'un disque
    // est un neuvième site d'écriture. Le compte est ASSERTÉ juste en dessous
    // — un site d'émission ajouté sans que la contre-preuve le sabote la
    // rendrait silencieusement partielle, et c'est exactement ce qu'un chiffre
    // en dur attrape.
    .replace(/^(\s*)pos\[v \* 2\] = (.+)$/gm, (_, sp, e) => (sites++, `${sp}pos[v * 2] = (${e}) - zpTard[0]`))
    .replace(/^(\s*)pos\[v \* 2 \+ 1\] = (.+)$/gm, (_, sp, e) => (sites++, `${sp}pos[v * 2 + 1] = (${e}) - zpTard[1]`))
  if (sites !== 18) throw new Error(`contre-preuve : ${sites} écritures de sommet patchées, 18 attendues (9 sommets × 2 axes ; T3 en a ajouté un)`)
  const TARD = await charger(tardSrc, 'tessTard.mjs')
  const gLoin = gains[0]
  const tardAvec = copie(TARD.tessellateStroke(trait(gLoin.loin, gLoin.loin), { ...BROSSE, originShift: [gLoin.loin, gLoin.loin] }))
  const eTard = ecartAuVrai(tardAvec, vrai, 0, 0)
  j.cas(
    'contre-preuve · décaler À L’ÉCRITURE DES SOMMETS gagnerait autant',
    `doit tomber : écart divisé par ≥ ${GAIN_MIN} comme au cas 4 (${sites} écritures patchées)`,
    `sans décalage ${gLoin.eSans.toFixed(4)} px · décalé TARD ${eTard.toFixed(4)} px · rapport ${eTard === 0 ? '∞' : (gLoin.eSans / eTard).toFixed(2)}`,
    gLoin.eSans > 0 && (eTard === 0 || gLoin.eSans / eTard >= GAIN_MIN),
    { contrePreuve: true },
  )
})

if (!ANCRE_SEULE)
/* ═══════════════════════════ le banc ═══════════════════════════ */

await jouer('BANC ZOOM PROFOND — l’oracle de la phase 1 (chasse au bord + quantum de pan)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  const tombe = async (nom) => `capture : ${await capture(page, nom)}`

  try {
    /* ══ 0. LA SCÈNE, ET LA PREUVE QU'ELLE EST CELLE QU'ON CROIT ══ */

    await page.evaluate((p) => window.__encre.camera.panDirect(p[0], p[1]), PAN_AVANT)
    await frame(page, 3)
    await poserReference(page, cdp)
    const anc = await ancrage(page)
    j.note(`ancrage du trait : ${JSON.stringify(anc)}`)

    // Le pan avant tracé a-t-il VRAIMENT éloigné le trait de son ancre ? Sans
    // cette garde, un banc posé au cas chanceux (local ≈ 0) surestimerait le
    // moteur d'une décade entière — mesuré, pas supposé.
    j.cas(
      'prémisse · le trait n’est PAS sur l’ancre de sa cellule',
      `|localY| ≥ 100 unités locales (pan avant tracé de ${PAN_AVANT[1]} px)`,
      anc === null ? 'aucun trait' : `localY ${anc.localY} · cellule ${anc.cellule?.clef} · drawZoom ${anc.drawZoom}`,
      anc !== null && anc.localY !== null && Math.abs(anc.localY) >= 100,
    )

    /* ══ 1. L'INSTRUMENT — étalonnage, puis contre-vérification à l'écran ══ */

    const et = await etalonner(page)
    const SEUIL = et.max / 2
    j.note(`étalon : papier ${JSON.stringify(et.papier)} · distance max ${et.max} · plateau ${et.plateau} % · seuil ${SEUIL}`)
    j.cas(
      'instrument · l’étalon a un PLATEAU d’encre pleine',
      'distance max ≥ 150 sur le papier, et ≥ 5 % de la fenêtre l’atteint',
      `max ${et.max} · plateau ${et.plateau} %`,
      et.max >= 150 && et.plateau >= 5,
    )

    // Le stage dit-il la même chose que l'écran ? Deux chemins indépendants :
    // `extract` (ce que Pixi croit avoir dessiné) et la capture PNG (ce que
    // Chrome a réellement présenté).
    // ⚠️ CETTE LECTURE D'ÉCRAN PASSE PAR `chasserBord`, comme toutes les autres.
    // Elle avait sa PROPRE copie de la chasse, et pas la même règle : première
    // transition rencontrée + moyenne arithmétique, là où l'instrument officiel
    // prend le HAUT DE LA PLUS LONGUE PLAGE + médiane/MAD. Sur `?seed=1` les
    // deux coïncident ; sur toute scène plus dense, non — et le cas d'accord
    // qu'elle porte aurait comparé le stage à un troisième instrument que rien
    // ne garde. Une copie de moins, et le commentaire de `chasserBord` redevient
    // vrai (leçon n°66).
    const m0 = await mesurer(page, SEUIL)
    const e0 = await mesurerEcran(page, SEUIL, et.papier)
    const yEcran = e0.y
    const bordsEcran = { length: e0.cols }
    const ecartInstruments = Math.abs(yEcran - m0.y)
    j.cas(
      'instrument · l’extract du stage et la capture d’écran voient LE MÊME bord',
      'écart ≤ 0,1 px, sur ≥ 198/200 colonnes des deux côtés',
      `stage ${Number.isFinite(m0.y) ? m0.y.toFixed(4) : '—'} (${m0.cols} col) · écran ${Number.isFinite(yEcran) ? yEcran.toFixed(4) : '—'} (${bordsEcran.length} col) · écart ${ecartInstruments.toFixed(4)} px`,
      m0.cols >= COLS_MIN && bordsEcran.length >= COLS_MIN && ecartInstruments <= 0.1,
    )

    /* ══ 2. LA TABLE DU RÉGIME DIRECT, ET SES QUATRE ENVELOPPES ══ */

    const direct = await tableRegime(page, SEUIL, { papier: et.papier })
    imprimer(j, 'DIRECT (1 calque)', direct)
    casPlage(j, 'direct', direct)
    casAccord(j, 'direct', direct)
    const envDirect = {
      pan1: enveloppe(direct, tientPan1),
      pan40: enveloppe(direct, tientPan40),
      bord: enveloppe(direct, tientBord),
      structure: enveloppe(direct, tientStructure),
    }
    j.note(`enveloppes DIRECT : ${JSON.stringify(envDirect)} (plancher ${JSON.stringify(PLANCHERS.direct)})`)

    // Garde de prémisse : la fenêtre est à cheval sur le bord partout où un
    // bord existe. Sans elle, un « bord à sa place » mesuré dans une fenêtre
    // pleine d'encre ne prouverait rien.
    const aCheval = direct.filter((l) => l.cols >= COLS_MIN)
    const horsCheval = aCheval.filter((l) => l.encre < ENCRE_A_CHEVAL[0] || l.encre > ENCRE_A_CHEVAL[1])
    j.cas(
      'prémisse · la fenêtre est À CHEVAL sur le bord à tout palier qui en a un',
      `taux d’encre dans [${ENCRE_A_CHEVAL[0]} ; ${ENCRE_A_CHEVAL[1]}] %`,
      horsCheval.length === 0
        ? `${aCheval.length} paliers, tous à cheval`
        : `hors bornes : ${horsCheval.map((l) => `10^${l.k}=${l.encre.toFixed(1)} %`).join(', ')}`,
      aCheval.length > 0 && horsCheval.length === 0,
    )

    // Le « 50 ± 5 % » du §4.1, asserté là où il est vrai : dès 10^1, le trait
    // au zoom ≥ 10 remplit la moitié basse de la fenêtre.
    const moities = direct.filter((l) => l.k >= 1 && l.k <= envDirect.bord)
    const horsMoitie = moities.filter((l) => l.encre < ENCRE_MOITIE[0] || l.encre > ENCRE_MOITIE[1])
    j.cas(
      'prémisse · dans l’enveloppe, le bord partage la fenêtre en deux',
      `taux d’encre 50 ± 5 % de 10^1 à 10^${envDirect.bord}`,
      horsMoitie.length === 0
        ? `${moities.length} paliers, tous à 50 ± 5 %`
        : horsMoitie.map((l) => `10^${l.k}=${l.encre.toFixed(1)} %`).join(', '),
      moities.length > 0 && horsMoitie.length === 0,
    )

    for (const [nom, plancher] of Object.entries(PLANCHERS.direct)) {
      const v = envDirect[nom]
      const ok = j.cas(
        `direct · enveloppe E_${nom}`,
        `≥ 10^${plancher}`,
        `10^${v}`,
        v >= plancher,
      )
      if (!ok) j.note(await tombe(`zp-direct-${nom}`))
    }

    // La DROITURE, séparément : dans toute l'enveloppe, la faute est un
    // DÉPLACEMENT SOLIDE, pas un tremblement. C'est ce qui distingue une
    // quantification d'ancre d'un bruit de tessellation, et c'est la mesure qui
    // oriente le correctif.
    const sigmas = direct.filter((l) => l.cols >= COLS_MIN).map((l) => l.sigma)
    j.cas(
      'direct · la faute est un DÉPLACEMENT SOLIDE, pas un tremblement',
      `σ ≤ ${SIGMA_MAX} px à tout palier qui a un bord, effondrement compris`,
      `σ max ${sigmas.length === 0 ? '—' : Math.max(...sigmas).toFixed(3)} px sur ${sigmas.length} paliers`,
      sigmas.length > 0 && Math.max(...sigmas) <= SIGMA_MAX,
    )

    /* ══ 3. LA TABLE DU §1.5, GRAVÉE — la FORME, pas la décimale ══ */

    j.note('référence §1.5 sonde A (capture PNG, seuil r,g,b < 70, bord ENTIER, recentrage ENTIER) :')
    for (const r of REF_1_5_A) {
      j.note(`  10^${String(r.k).padEnd(2)} y ${r.y === null ? '—' : r.y} · σ ${r.sigma === null ? '—' : r.sigma} · ${r.cols}/200 col · encre ${r.encre} %`)
    }
    const refStructure = REF_1_5_A.filter((r) => r.cols >= COLS_MIN).map((r) => r.k).pop()
    /**
     * ⚠️ CE CAS A CHANGÉ DE SENS À LA TRANCHE T2, ET C'EST VOULU. Il assertait
     * « la table de la publication est REPRODUITE » — c'est-à-dire que le mur
     * est là où le dossier l'a trouvé. C'était juste tant qu'aucune tranche ne
     * le déplaçait ; la LOUPE le déplace, et un banc qui exigerait le mur
     * d'avant refuserait le progrès qu'il est censé mesurer.
     *
     * Il asserte donc désormais que le mur est AU-DELÀ de celui de la
     * publication, et la référence reste imprimée juste au-dessus : c'est elle
     * qu'on a battue, elle ne disparaît pas du dossier.
     */
    j.cas(
      'table §1.5 A · le mur du bord a RECULÉ au-delà de la publication',
      `bord présent au moins jusqu’à 10^${refStructure + 2} (publication : perdu après 10^${refStructure})`,
      `mesuré : bord présent jusqu’à 10^${envDirect.structure}`,
      envDirect.structure >= refStructure + 2,
    )

    j.note('référence §1.5 sonde B (quantum de pan, bord ENTIER) :')
    for (const r of REF_1_5_B) j.note(`  10^${String(r.k).padEnd(2)} pan 40 → ${r.d40} px · pan 1 → ${r.d1} px`)
    const refB = REF_1_5_B.filter((r) => Math.abs(r.d40 - 40) <= PAN40_TOL).map((r) => r.k).pop()
    // ⚠️ Une DÉCADE de tolérance, et elle est justifiée par la mesure, pas par
    // le confort : à 10^5 la publication lit 41,0 px (bord ENTIER, donc arrondi
    // vers le bon côté) là où ce banc lit 37,44 px (bord sous-pixel). Le palier
    // est PILE sur la frontière du quantum, et deux instruments honnêtes y
    // rendent deux verdicts — c'est exactement la leçon n°119. Ce que les deux
    // instruments savent tous les deux, en revanche, c'est où le quantum
    // s'effondre, et c'est ce que le cas suivant assert au chiffre près.
    j.cas(
      'table §1.5 B · le quantum de pan a RECULÉ au-delà de la publication',
      `pan de 40 px fidèle au moins jusqu’à 10^${refB + 2} (publication : cassé après 10^${refB})`,
      `mesuré : jusqu’à 10^${envDirect.pan40} (10^${envDirect.pan40 + 1} rend ${Number.isFinite(direct[envDirect.pan40 + 1]?.d40) ? direct[envDirect.pan40 + 1].d40.toFixed(2) : '—'} px)`,
      envDirect.pan40 >= refB + 2,
    )
    // L'EFFONDREMENT, lui, est reproductible au chiffre : 25 px pour un ordre
    // de 40 à 10^6, puis l'encre FIGÉE à 10^7. Les deux instruments s'accordent
    // là-dessus, et c'est ce que Reda ressent — la main qui ne commande plus.
    const l6 = direct.find((l) => l.k === 6)
    const l7 = direct.find((l) => l.k === 7)
    /**
     * ⚠️ CE CAS EST L'INVERSE DE CE QU'IL ÉTAIT, ET C'EST LA MESURE QUI COMPTE
     * POUR REDA. Il gravait le DÉFAUT au chiffre : « à 10^6 un ordre de 40 px
     * n'en déplace que 25 ; à 10^7 il ne déplace RIEN » — la main qui ne
     * commande plus. La loupe rend la commande : les mêmes deux paliers doivent
     * maintenant déplacer 40 px. Les deux chiffres d'avant restent écrits ici,
     * parce que c'est contre EUX que le progrès se lit.
     */
    j.cas(
      'table §1.5 B · la main COMMANDE de nouveau aux paliers qui l’avaient perdue',
      'à 10^6 ET à 10^7, un ordre de 40 px déplace 40 ± 1 px (avant la loupe : 25 px, puis RIEN)',
      `10^6 → ${Number.isFinite(l6?.d40) ? l6.d40.toFixed(2) : '—'} px · 10^7 → ${Number.isFinite(l7?.d40) ? l7.d40.toFixed(2) : '—'} px`,
      l6 !== undefined && l7 !== undefined && Math.abs(l6.d40 - 40) <= 1 && Math.abs(l7.d40 - 40) <= 1,
    )

    /* ══ 3bis. LA DÉRIVE D'UN PAS DE ZOOM — deux causes, pas une ══ */

    // Avant tout recentrage, un cran de ×10 déplace le bord de 3,5 à 6,5 px À
    // TOUS LES PALIERS de l'enveloppe — y compris à 10^1, où la quantification
    // f32 vaut 2·10⁻⁴ px. Cette composante-là n'est donc PAS le f32 : elle ne
    // croît pas avec le palier (le f32 croît ×10 par décade). Vérifié stable de
    // 2 à 190 frames après le cran : ce n'est pas non plus un transitoire de
    // recuisson.
    //
    // Ce cas existe pour qu'une tranche qui supprime l'erreur f32 ne se croie
    // pas en échec parce que cette dérive-ci reste — et pour qu'une tranche qui
    // la fait GRANDIR se fasse prendre.
    const derives = direct.filter((l) => l.k >= 1 && l.k <= envDirect.bord).map((l) => Math.abs(l.derive))
    const dMax = derives.length === 0 ? NaN : Math.max(...derives)
    const dMin = derives.length === 0 ? NaN : Math.min(...derives)
    /**
     * ⚠️ LE RAPPORT `max/min` EST TOMBÉ DE L'ASSERTION À LA TRANCHE T2, et il
     * faut dire pourquoi plutôt que de le rendre plus large. Il servait à
     * prouver « cette dérive-ci n'est PAS le f32 » sur une enveloppe de 5
     * paliers où elle valait 3,5 à 5,9 px. La loupe étend l'enveloppe à 10
     * paliers et fait DESCENDRE le minimum à 0,50 px — le rapport monte donc à
     * 13 par le BAS, c'est-à-dire par une amélioration. Un seuil sur un rapport
     * dont le dénominateur s'améliore mesure l'inverse de ce qu'il croit.
     *
     * Ce qui reste, et qui est le vrai garde-fou : la MAGNITUDE. Si une tranche
     * faisait grandir cette dérive avec le palier — la signature f32 —, elle
     * dépasserait 8 px bien avant le dixième palier.
     */
    j.cas(
      'dérive · la faute d’un cran de zoom reste BORNÉE sur toute l’enveloppe',
      `dérive ≤ 8 px à tous les paliers de l’enveloppe (le f32 ferait ×10 par décade)`,
      `min ${Number.isFinite(dMin) ? dMin.toFixed(2) : '—'} px · max ${Number.isFinite(dMax) ? dMax.toFixed(2) : '—'} px sur ${derives.length} paliers`,
      derives.length >= 3 && dMax <= 8,
    )

    /* ══ 4. LA LOI A × 2⁻²⁴ — prédite contre mesurée ══ */

    // Le quantum de pan attendu à un palier : `A × 2⁻²⁴` avec `A = local ×
    // ratio` (px écran). On ne compare que les paliers où le quantum est
    // MESURABLE, c'est-à-dire supérieur à la résolution de l'instrument
    // (~0,01 px) et inférieur à la fenêtre.
    const loi = []
    for (const l of direct) {
      if (!Number.isFinite(l.d1) || !Number.isFinite(l.ratio)) continue
      const predit = LOCAL_REF * l.ratio * EPS_F32
      if (predit < 0.05 || predit > 100) continue
      // Le quantum observé : ce qu'un ordre de 1 px n'a PAS déplacé.
      const observe = Math.max(Math.abs(l.d1 - 1), Math.abs(l.d40 - 40))
      loi.push({ k: l.k, predit, observe })
    }
    const accord = loi.filter((u) => u.observe > 0 && u.predit / u.observe <= LOI_FACTEUR && u.observe / u.predit <= LOI_FACTEUR)
    j.note(`loi A × 2⁻²⁴ : ${loi.map((u) => `10^${u.k} prédit ${u.predit.toFixed(2)} px / mesuré ${u.observe.toFixed(2)} px`).join(' · ')}`)
    /**
     * ⚠️ CETTE LOI DÉCRIT LE RÉGIME **SANS** LOUPE, et la tranche T2 l'a donc
     * rendue inapplicable telle quelle : `A` n'y est plus la distance
     * ancre-de-CELLULE → caméra, mais celle de l'ancre de la LOUPE, six ordres
     * de grandeur plus petite. Le quantum prédit à partir de l'ancienne `A`
     * n'est plus observable — 0 palier sur 3 « en accord », et c'est le
     * SUCCÈS de la tranche qui le dit, pas un défaut de l'instrument.
     *
     * On garde donc la prédiction IMPRIMÉE (elle documente le régime d'avant)
     * et on asserte la loi là où elle vaut désormais : sur la grandeur que la
     * sonde publie. `erreurPx = pireA × 2⁻²⁴` est l'erreur d'écran du rendu
     * ré-ancré, et c'est elle que la conception promet sous le dixième de pixel.
     */
    const sondeLoi = await page.evaluate(() => window.__encre.reancrage())
    j.note(`sonde de ré-ancrage au dernier palier : ${JSON.stringify(sondeLoi)}`)
    j.cas(
      'loi §1.3 · avec la loupe, l’erreur d’écran PRÉDITE par la sonde reste sous le dixième de px',
      'erreurPx = pireA × 2⁻²⁴ ≤ 0,1 px (la prédiction de l’ancienne A, imprimée ci-dessus, ne s’applique plus)',
      `pireA ${sondeLoi.pireA.toExponential(2)} px · erreurPx ${sondeLoi.erreurPx.toExponential(2)} px · ${sondeLoi.actifs} loupe(s) · ${accord.length}/${loi.length} paliers suivaient l’ANCIENNE loi`,
      sondeLoi.erreurPx <= 0.1,
    )

    /* ══ 5. LE RÉGIME COMPOSITE (2 calques, celui du dessus en MULTIPLY) ══ */

    await recharger(page, { query: SEMIS })
    await page.evaluate((p) => window.__encre.camera.panDirect(p[0], p[1]), PAN_AVANT)
    await frame(page, 3)
    await choisirOutil(page, 'pinceau')
    await page.evaluate(() => {
      const s = document.getElementById('curseur-taille')
      s.value = s.max
      s.dispatchEvent(new Event('input', { bubbles: true }))
    })
    // De l'encre AILLEURS sur le calque du bas : c'est elle qui force
    // `compose()` (un calque vide se court-circuiterait).
    const bas = []
    for (let i = 0; i <= 40; i++) bas.push([TRACE.x0 + ((TRACE.x1 - TRACE.x0) * i) / 40, 700, TRACE.pression])
    await geste(cdp, bas, { type: 'pen' })
    await frame(page, 3)
    const pile = await page.evaluate(() => {
      const E = window.__encre
      E.layerHooks.onAdd()
      E.layerHooks.onBlend(E.stack.activeId, 'normal', 'multiply')
      return { calques: E.stack.count(), actif: E.stack.activeId, blends: E.stack.layers().map((l) => l.blend) }
    })
    await frame(page, 4)
    await poserReference(page, cdp)
    const etC = await etalonner(page)
    const mC0 = await mesurer(page, etC.max / 2)
    j.cas(
      'prémisse composite · deux calques, celui du dessus en MULTIPLY, compositeur ARMÉ',
      '`stack.isComposite` vrai, 2 calques, blend multiply sur l’actif',
      `composite ${mC0.composite} · calques ${mC0.calques} · blends ${JSON.stringify(pile.blends)}`,
      mC0.composite === true && mC0.calques === 2 && pile.blends.includes('multiply'),
    )
    const compo = await tableRegime(page, etC.max / 2, { papier: etC.papier })
    imprimer(j, 'COMPOSITE (multiply)', compo)
    casPlage(j, 'composite', compo)
    casAccord(j, 'composite', compo)
    const envCompo = {
      pan1: enveloppe(compo, tientPan1),
      pan40: enveloppe(compo, tientPan40),
      bord: enveloppe(compo, tientBord),
      structure: enveloppe(compo, tientStructure),
    }
    j.note(`enveloppes COMPOSITE : ${JSON.stringify(envCompo)}`)
    for (const [nom, plancher] of Object.entries(PLANCHERS.composite)) {
      const ok = j.cas(`composite · enveloppe E_${nom}`, `≥ 10^${plancher}`, `10^${envCompo[nom]}`, envCompo[nom] >= plancher)
      if (!ok) j.note(await tombe(`zp-composite-${nom}`))
    }
    // §3 du document : le compositeur par FBO n'ajoute AUCUNE perte. Mesuré ici
    // en MULTIPLY, ce que la conception n'avait pu faire qu'en `normal` (« un
    // mode de fusion se prouve au pixel », leçon n°38).
    const paires = direct
      .filter((a) => compo.some((b) => b.k === a.k))
      .map((a) => ({ k: a.k, d: Math.abs(a.y - compo.find((b) => b.k === a.k).y) }))
      .filter((u) => Number.isFinite(u.d))
    /**
     * ⚠️ DEUX BORNES ET DEUX DOMAINES, depuis que la loupe a ouvert des paliers
     * qui n'existaient pas. Avant T2 les deux chemins n'avaient un bord commun
     * que sur 8 paliers, et l'écart maximal y valait 0,0638 px. Après, ils en
     * partagent 11 — les trois neufs étant précisément ceux que la loupe rend
     * mesurables — et l'écart maximal monte à 0,353 px.
     *
     * Élargir la borne d'un coup à 0,5 px aurait rendu le cas complaisant sur
     * TOUT le domaine, y compris là où il tenait à 0,06. On garde donc la borne
     * d'origine sur le domaine d'origine, et on en pose une seconde, plus large,
     * sur le domaine neuf — en disant ce qu'elle mesure : à ces paliers l'écart
     * n'est pas de l'ancrage mais de la GRILLE DE RENDU (le composite passe par
     * un FBO, avec son propre échantillonnage), et il reste SOUS LE PIXEL.
     */
    const AVANT_LOUPE = 5
    const ancien = paires.filter((u) => u.k <= AVANT_LOUPE)
    const neuf = paires.filter((u) => u.k > AVANT_LOUPE)
    const maxA = ancien.length === 0 ? 0 : Math.max(...ancien.map((u) => u.d))
    const maxN = neuf.length === 0 ? 0 : Math.max(...neuf.map((u) => u.d))
    j.cas(
      'compositeur · direct et composite/multiply rendent le MÊME bord',
      `≤ 0,1 px jusqu’à 10^${AVANT_LOUPE} (le domaine d’avant la loupe) · ≤ 0,5 px au-delà (deux grilles de rendu, jamais un pixel)`,
      paires.length === 0 ? 'aucun palier comparable' : `≤10^${AVANT_LOUPE} : ${maxA.toFixed(4)} px sur ${ancien.length} paliers · au-delà : ${maxN.toFixed(4)} px sur ${neuf.length}`,
      paires.length >= 5 && maxA <= 0.1 && maxN <= 0.5,
    )

    /* ══ 6. LE RÉGIME LEGACY (mesh individuel, ancre sur le 1er point) ══ */

    await recharger(page, { query: `${SEMIS}&legacy=1` })
    await page.evaluate((p) => window.__encre.camera.panDirect(p[0], p[1]), PAN_AVANT)
    await frame(page, 3)
    await poserReference(page, cdp)
    const etL = await etalonner(page)
    const mL0 = await mesurer(page, etL.max / 2)
    j.cas(
      'prémisse legacy · le trait vit sur un mesh INDIVIDUEL',
      '`mounted` ≥ 1 (le chunké n’y met jamais un résident, §1.1)',
      `mounted ${mL0.mounted} · composite ${mL0.composite}`,
      mL0.mounted >= 1,
    )
    const legacy = await tableRegime(page, etL.max / 2, { papier: etL.papier })
    imprimer(j, 'LEGACY (?legacy=1)', legacy)
    casPlage(j, 'legacy', legacy)
    casAccord(j, 'legacy', legacy)
    const envLegacy = {
      pan1: enveloppe(legacy, tientPan1),
      pan40: enveloppe(legacy, tientPan40),
      bord: enveloppe(legacy, tientBord),
      structure: enveloppe(legacy, tientStructure),
    }
    j.note(`enveloppes LEGACY : ${JSON.stringify(envLegacy)}`)
    for (const [nom, plancher] of Object.entries(PLANCHERS.legacy)) {
      const ok = j.cas(`legacy · enveloppe E_${nom}`, `≥ 10^${plancher}`, `10^${envLegacy[nom]}`, envLegacy[nom] >= plancher)
      if (!ok) j.note(await tombe(`zp-legacy-${nom}`))
    }
    /**
     * ⚠️ CE CAS DISAIT L'ÉCART, IL DIT MAINTENANT SA DISPARITION. §1.2 : le mesh
     * individuel ancre sur le PREMIER POINT du trait, donc son `A` est plus
     * petit et il mourait plus tard — mesuré 10^6 contre 10^5. La LOUPE donne
     * au chemin chunké une ancre AUSSI proche, et l'avantage s'efface : c'est
     * exactement ce qu'elle promet, et l'égalité est donc l'assertion.
     *
     * ⚠️ Elle vaut aussi comme garde du point 3 du cadrage : la loupe DOIT
     * servir `?legacy=1`. Une version qui gatait son déclencheur sur `useChunks`
     * a été écrite, et c'est ce cas-ci qui l'a dénoncée en une ligne
     * (« legacy 10^10 contre direct 10^10 » → « 10^6 contre 10^10 »).
     */
    j.cas(
      'legacy · la loupe ÉGALISE le mesh individuel et le chunké',
      'E_bord(legacy) = E_bord(direct) à une décade près (avant la loupe : 10^6 contre 10^5)',
      `legacy 10^${envLegacy.bord} contre direct 10^${envDirect.bord}`,
      Math.abs(envLegacy.bord - envDirect.bord) <= 1,
    )

    /* ══ 7. LE RÉGIME FARMODE (planche dense, dézoomée, puis plongée) ══ */

    await recharger(page, { query: SEMIS_DENSE })
    await frame(page, 8)
    // ⚠️ L'ORDRE DES DEUX GESTES COMPTE, et il a été mesuré avant d'être écrit :
    // pan D'ABORD (au zoom 1, donc 777 unités monde — on reste dans la planche),
    // dézoom ENSUITE. Fait dans l'autre sens, le même pan vaut 77 700 unités
    // monde et sort la vue de la planche : la densité tombe, `farMode` retombe
    // à faux, et le régime mesuré n'est plus celui que le cas annonce.
    await page.evaluate((p) => window.__encre.camera.panDirect(p[0], p[1]), PAN_AVANT)
    await frame(page, 4)
    // Dézoomer jusqu'à ce que la densité allume les tuiles. La condition est
    // ASSERTÉE, pas supposée : `farMode` se décide sur un compte d'items dans
    // la vue, et une planche moins dense ne l'allumerait pas.
    for (let i = 0; i < 2; i++) await plonger(page, 0.1)
    const avantFar = await page.evaluate(() => {
      const s = window.__encre.state()
      return { far: s.farMode, mounted: s.mounted, zoom: window.__encre.camera.zoom }
    })
    j.cas(
      'prémisse farMode · la planche dense dézoomée allume BIEN le champ lointain',
      '`farMode` vrai avant le tracé',
      `farMode ${avantFar.far} · mounted ${avantFar.mounted} · zoom ${avantFar.zoom.toExponential(1)}`,
      avantFar.far === true,
    )
    await poserReference(page, cdp)
    const etF = await etalonner(page)
    // LA SEULE table qui reçoit la garde de stabilisation, et c'est la seule qui
    // en a besoin : les régimes direct, composite et legacy rendent le même
    // palier 0 à trois passes d'intervalle, celui-ci non (cf. `stabiliser`).
    const stab = await stabiliser(page, etF.max / 2, etF.papier)
    j.cas(
      'prémisse farMode · la planche dense a fini de CUIRE avant qu’on mesure',
      `deux lectures consécutives à ≤ ${STAB_TOL} px et ≤ 0,5 pt d’encre, en ≤ ${STAB_ESSAIS} essais`,
      stab.converge
        ? `convergée en ${stab.essais} essai(s) · y ${stab.y.toFixed(3)} · encre ${stab.encre.toFixed(1)} %`
        : `PAS convergée en ${stab.essais} essais · y ${Number.isFinite(stab.y) ? stab.y.toFixed(3) : '—'} · encre ${stab.encre.toFixed(1)} %`,
      stab.converge,
    )
    // La prémisse GATE la table : sans ça, une planche non convergée produisait
    // des rouges qu'on aurait imputés au moteur (défaut relevé par la garde).
    if (!stab.converge) {
      j.note('table FARMODE NON JOUÉE : la planche n’a pas convergé, ses chiffres ne parleraient pas du moteur')
    }
    // ⚠️ `bracketEcran` N'EST ARMÉ QUE SUR CE RÉGIME — il paie une capture de
    // plus par palier pour encadrer l'ÉCRAN comme `bouge` encadre le stage. Voir
    // `tableRegime` : c'est le seul régime dont les tuiles cuisent PENDANT la
    // mesure, donc le seul où « les deux instruments regardent deux instants »
    // est une cause réelle de désaccord.
    const farM = stab.converge ? await tableRegime(page, etF.max / 2, { papier: etF.papier, bracketEcran: true }) : []
    imprimer(j, 'FARMODE (?seed=8000, dézoom ×100 avant tracé)', farM)
    casPlage(j, 'farMode', farM)
    casAccord(j, 'farMode', farM)
    const envFar = {
      pan1: enveloppe(farM, tientPan1),
      pan40: enveloppe(farM, tientPan40),
      bord: enveloppe(farM, tientBord),
      structure: enveloppe(farM, tientStructure),
    }
    // `farMode` par palier, imprimé en clair : il ne peut être vrai QU'AU
    // DÉBUT — plonger vide la vue, donc la densité tombe et les tuiles
    // s'éteignent. Le régime « farMode » est donc « on part du champ lointain »,
    // jamais « on y reste » ; l'annoncer autrement serait un cas dont le titre
    // promet plus que son assertion (leçon n°109).
    j.note(`enveloppes FARMODE : ${JSON.stringify(envFar)} · farMode par palier : ${farM.map((l) => (l.farMode ? 1 : 0)).join('')}`)
    j.cas(
      'farMode · le régime est bien ALLUMÉ au palier de départ',
      '`farMode` vrai à 10^0, avec le trait de référence déjà posé',
      `farMode(10^0) ${farM[0].farMode} · mounted ${farM[0].mounted} · ${farM[0].traits} traits au document`,
      farM[0].farMode === true,
    )
    for (const [nom, plancher] of Object.entries(PLANCHERS.farMode)) {
      const ok = j.cas(`farMode · enveloppe E_${nom}`, `≥ 10^${plancher}`, `10^${envFar[nom]}`, envFar[nom] >= plancher)
      if (!ok) j.note(await tombe(`zp-farmode-${nom}`))
    }
    /* ══ 7bis. L'INVARIANT DES QUATRE RÉGIMES ══ */

    // LE FAIT QUI COMPTE, et qui n'était pas au dossier : la POSITION survit à
    // la COMMANDE. Dans les quatre régimes, sans exception, le bord est encore
    // à sa place au moins une décade après que le pan de 1 px a cessé d'être
    // obéi. C'est la distinction du §1.6 rendue mesurable — et c'est ce qui
    // interdit de résumer « l'enveloppe » à un seul nombre, y compris pour le
    // clamp (§2.7) : un clamp posé sur la fidélité du BORD laisserait passer
    // toute la plage où la main de Reda ne commande plus.
    //
    // ⚠️ Ce cas ne compare PAS deux régimes entre eux : un E_pan1 qui vaut 4
    // ici et 5 là est du bruit de frontière, mesuré (leçon n°107). Il compare
    // deux grandeurs DANS le même régime, ce qui est stable.
    const tousRegimes = { direct: envDirect, composite: envCompo, legacy: envLegacy, farMode: envFar }
    /**
     * ⚠️ L'INÉGALITÉ EST DEVENUE LARGE, ET LA LOUPE L'A RENVERSÉE EN LA
     * SATISFAISANT. Elle disait « la position tient plus longtemps que la
     * commande » — c'est-à-dire que l'encre reste en place après que la main a
     * cessé de la déplacer. Après T2, la COMMANDE tient jusqu'à 10^12 dans deux
     * régimes, plus loin que la position (10^10) : l'ordre s'inverse, non parce
     * que la position s'est dégradée, mais parce que le pan a gagné huit décades.
     *
     * Ce qui reste à garder, et c'est le fond du cas : les deux grandeurs sont
     * PROFONDES dans les quatre régimes. On asserte donc le plancher commun.
     */
    const PLANCHER_4 = 8
    const faibles = Object.entries(tousRegimes).filter(([, e]) => e.bord < PLANCHER_4 || e.pan1 < PLANCHER_4)
    j.cas(
      'les 4 régimes · la POSITION et la COMMANDE tiennent toutes deux en profondeur',
      `E_bord ≥ 10^${PLANCHER_4} ET E_pan1 ≥ 10^${PLANCHER_4} dans CHACUN des quatre régimes (avant la loupe : 10^5 et 10^4 au mieux)`,
      Object.entries(tousRegimes).map(([n, e]) => `${n} bord ${e.bord} · pan1 ${e.pan1}`).join(' · '),
      faibles.length === 0,
    )

    /* ══ 7ter. LES PIÈGES DE LA TRANCHE T2 — les trois NOMMÉS au cadrage
           (A grain, B gomme pixel, C plafond), les sorties de la n°49 (D), et
           le ⚠️ que la table de la n°49 laissait ouvert (E, vignettes) ══ */

    /**
     * ── A. LE GRAIN NE GLISSE PAS SOUS L'ENCRE ──
     *
     * `grain.ts` dérive la coordonnée MONDE du grain de `aPosition` par une
     * affine locale → monde posée à la création du mesh. Sous loupe, les sommets
     * sont dans le repère de l'ANCRE : lire `s.originX` pour cette affine
     * décrirait un autre point, et le motif de papier partirait de plusieurs
     * millions d'unités monde — visible à l'œil, sans une erreur.
     *
     * L'INSTRUMENT : le MÊME document, la MÊME pose, rendu deux fois — une fois
     * avec le ré-ancrage, une fois avec `?reancrage=0` — à un palier CHOISI pour
     * que les deux soient valides (bien en deçà du mur d'avant la loupe, donc
     * le rendu sans loupe est la VÉRITÉ). Les deux images doivent coïncider. Si
     * le repère du grain était faux, le bruit serait pris ailleurs dans la
     * texture : la différence sauterait aux yeux, pas au dixième de pixel.
     */
    const gr = {}
    for (const [nom, q] of [['loupe', SEMIS], ['sans', `${SEMIS}&reancrage=0`]]) {
      await recharger(page, { query: q })
      await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
      await frame(page, 3)
      await choisirOutil(page, 'pinceau')
      // GRAIN à fond : sans lui le cas ne mesurerait que la géométrie.
      // `tools.setGrain` est la MÊME porte que le curseur du Brush Studio
      // (`brushstudio.ts` → `t().setGrain(v)`) : le banc ne prouve pas un chemin
      // que l'utilisateur n'a pas.
      await page.evaluate(() => window.__encre.tools.setGrain(1))
      await poserReference(page, cdp)
      const r = await page.evaluate(async () => {
        const E = window.__encre
        // ×10^4 : au-delà du déclencheur de la loupe (|ancre−cam| × zoom >
        // 8,4·10⁵) et EN DEÇÀ du mur d'avant elle (le bord tenait jusqu'à 10^5
        // en direct) — le seul intervalle où les deux rendus sont comparables,
        // et où celui SANS loupe est encore la vérité.
        E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 1e4 / E.camera.zoom)
        await new Promise((r2) => requestAnimationFrame(() => requestAnimationFrame(r2)))
        await new Promise((r2) => setTimeout(r2, 120))
        const b = await E.exporter({ cadre: 'vue', telecharger: false })
        if (!b.ok) return { erreur: b.refus }
        const px = []
        for (let y = 350; y < 450; y += 2) for (let x = 400; x < 800; x += 2) {
          const p3 = E.exportPixel(x, y)
          px.push(p3 === null ? -1 : p3[0])
        }
        return { px, grain: E.strokes.filter((z) => !z.deleted).pop()?.brush?.grain ?? 0, actifs: E.reancrage().actifs }
      })
      gr[nom] = r
    }
    const grDiff = gr.loupe.px === undefined || gr.sans.px === undefined
      ? -1
      : gr.loupe.px.reduce((a, v, i) => a + (Math.abs(v - gr.sans.px[i]) > 12 ? 1 : 0), 0)
    j.cas(
      'piège A · le GRAIN d’un trait ré-ancré reste immobile sous l’encre',
      'à ×10⁴, l’image avec loupe et l’image sans (?reancrage=0) coïncident : ≤ 2 % des points diffèrent de plus de 12 niveaux',
      gr.loupe.erreur || gr.sans.erreur
        ? `export refusé : ${gr.loupe.erreur ?? gr.sans.erreur}`
        : `grain ${gr.loupe.grain} · loupes ${gr.loupe.actifs} (sans : ${gr.sans.actifs}) · ${grDiff}/${gr.loupe.px.length} points différents`,
      gr.loupe.grain > 0 && gr.loupe.actifs > 0 && gr.sans.actifs === 0 && grDiff >= 0 && grDiff <= gr.loupe.px.length * 0.02,
    )

    /**
     * ── B. LA GOMME PIXEL SURVIT AU RÉ-ANCRAGE ──
     *
     * Mur n°4 de la conception, « le piège le plus probable de toute la phase
     * 1 ». Une bande de gomme sculpte la PROFONDEUR ; un trait qui sort du champ
     * sans écrire la sienne repasserait PAR-DESSUS son propre trou. Le mesh de
     * loupe prend donc la voie du mesh de GLISSEMENT (`Chunk.depthFor(s.order)`).
     *
     * On gomme le MILIEU du trait, on plonge jusqu'à ce que la loupe se pose, et
     * on redemande le trou. Il doit être là.
     */
    await recharger(page, { query: SEMIS })
    await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
    await frame(page, 3)
    await poserReference(page, cdp)
    await choisirOutil(page, 'gomme')
    const gom = []
    for (let i = 0; i <= 20; i++) gom.push([560 + i * 4, CY, 0.9])
    await geste(cdp, gom, { type: 'pen' })
    await frame(page, 4)
    const trou = await page.evaluate(async () => {
      const E = window.__encre
      const lire = async () => {
        const b = await E.exporter({ cadre: 'vue', telecharger: false })
        if (!b.ok) return null
        let dedans = 0
        let dehors = 0
        for (let x = 580; x < 620; x += 2) for (let y = CY0 - 6; y < CY0 + 6; y += 2) {
          const p3 = E.exportPixel(x, y)
          if (p3 !== null && p3[0] < 200) dedans++
        }
        for (let x = 300; x < 340; x += 2) for (let y = CY0 - 6; y < CY0 + 6; y += 2) {
          const p3 = E.exportPixel(x, y)
          if (p3 !== null && p3[0] < 200) dehors++
        }
        return { dedans, dehors }
      }
      const CY0 = E.camera.viewH / 2
      const avant = await lire()
      for (let k = 0; k < 6; k++) {
        E.camera.zoomAtDirect(E.camera.viewW / 2, CY0, 10)
        await new Promise((r2) => requestAnimationFrame(() => requestAnimationFrame(r2)))
      }
      await new Promise((r2) => setTimeout(r2, 150))
      return { avant, actifs: E.reancrage().actifs, zoom: E.camera.zoom }
    })
    j.cas(
      'piège B · la GOMME PIXEL survit au ré-ancrage',
      'avant la plongée : de l’encre hors de la gomme, AUCUNE dedans (le trou existe) — et la loupe se pose ensuite',
      trou.avant === null
        ? 'export refusé'
        : `hors gomme ${trou.avant.dehors} px · sous la gomme ${trou.avant.dedans} px · loupes après plongée ${trou.actifs} (zoom ${trou.zoom.toExponential(1)})`,
      trou.avant !== null && trou.avant.dehors > 20 && trou.avant.dedans === 0 && trou.actifs > 0,
    )

    /**
     * ── C. LE PLAFOND DUR SE DIT ──
     *
     * §2.3 : « au-delà de N traits ré-ancrés simultanément, on n'en ré-ancre
     * aucun de plus (l'ancien rendu reste, dégradé mais présent) ». Le
     * dépassement ne doit pas se subir en silence — la sonde le publie.
     */
    await recharger(page, { query: SEMIS })
    await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
    await frame(page, 3)
    await choisirOutil(page, 'pinceau')
    // UN FAISCEAU, pas des parallèles : au fond de la plongée la fenêtre couvre
    // moins d'un centième de px de dessin, et des traits distants n'y sont pas
    // visibles ENSEMBLE. Trente traits qui passent tous par le MÊME point sont
    // le seul moyen de mettre le plafond sous tension.
    for (let t = 0; t < 30; t++) {
      const a = (t / 30) * Math.PI
      const li = []
      for (let i = -8; i <= 8; i++) li.push([600 + Math.cos(a) * i * 25, 400 + Math.sin(a) * i * 25, 0.9])
      await geste(cdp, li, { type: 'pen' })
    }
    await frame(page, 4)
    const plaf = await page.evaluate(async () => {
      const E = window.__encre
      for (let k = 0; k < 4; k++) {
        E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 10)
        await new Promise((r2) => requestAnimationFrame(() => requestAnimationFrame(r2)))
      }
      await new Promise((r2) => setTimeout(r2, 200))
      const a = E.reancrage()
      return { ...a, traits: E.strokes.filter((z) => !z.deleted).length }
    })
    j.cas(
      'piège C · le PLAFOND de loupes tient, et il le DIT',
      'jamais plus de `plafond` loupes actives ; au-delà, `plafondAtteint` est vrai',
      `${plaf.traits} traits en faisceau · ${plaf.actifs} loupes (plafond ${plaf.plafond}) · plafondAtteint ${plaf.plafondAtteint}`,
      plaf.actifs <= plaf.plafond && (plaf.actifs < plaf.plafond || plaf.plafondAtteint === true),
    )

    /**
     * ── D. LES SORTIES DE LA LEÇON n°49, JOUÉES UNE PAR UNE ──
     *
     * Un drapeau d'état se remet à faux sur CHAQUE chemin de sortie, et la
     * conception exige que la tranche livre la liste COCHÉE, pas citée. Deux
     * sorties se jouent ici — le ⌘Z (qui passe par `removeStroke`, le site où
     * `dragging` tombe aussi) et la REMONTÉE (le dézoom, sortie nominale §2.6).
     *
     * ⚠️ ET L'ASSERTION N'EST PAS « PLUS AUCUNE LOUPE », parce que ce serait une
     * spécification FAUSSE : la loupe n'est pas un état de geste, c'est un état
     * de RENDU re-dérivé de la caméra à chaque passe. Les traits qui restent
     * visibles et profonds gardent légitimement la leur. Ce qu'on assert, c'est
     * que le trait CONCERNÉ rend la sienne — donc que le compte DIMINUE d'une
     * unité au ⌘Z, et tombe à zéro quand plus rien n'est à l'écran.
     *
     * ⚠️ Ce qui n'est PAS dans cette liste, et pourquoi ce n'est pas un trou :
     * Échap, le changement d'outil et la fin de geste ne touchent pas la loupe —
     * elle se défait d'elle-même à la frame suivante, ce qu'aucun `dragging` ne
     * fait. Le RE-ANCRAGE d'un trait DÉPLACÉ, lui, est une vraie sortie et il
     * est câblé là où l'origine est réécrite (`poserBrosse` et la boucle de
     * `move`) — sinon le trait resterait cloué à l'écran, sa loupe le tenant à
     * son ancienne ancre. Le rechargement passe par `retirerLoupes()`, et chaque
     * `recharger()` de ce banc le traverse.
     */
    // UN SEUL TRAIT AU DOCUMENT, et c'est la condition pour que ce cas dise
    // quelque chose : le plafond saturé rendait toute lecture ambiguë (libérer
    // une place la rend aussitôt à un trait qui attendait). Un trait, une loupe.
    await recharger(page, { query: SEMIS })
    await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
    await frame(page, 3)
    await poserReference(page, cdp)
    const sorties = await page.evaluate(async () => {
      const E = window.__encre
      const F = () => new Promise((r2) => requestAnimationFrame(() => requestAnimationFrame(r2)))
      const plonge = async () => {
        for (let k = 0; k < 5; k++) {
          E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 10)
          await F()
        }
        await new Promise((r2) => setTimeout(r2, 120))
        return E.reancrage().actifs
      }
      /** ⚠️ On dézoome JUSQU'À ×1, pas d'un nombre fixe de crans : `plonge()` a
       * pu être appelé deux fois, et cinq crans de retour ne rendaient alors que
       * la moitié du chemin (mesuré : on repartait de 10^10 pour finir à 10^5,
       * bien au-dessus du seuil bas, et la loupe restait — à juste titre). */
      const remonte = async () => {
        for (let k = 0; k < 24 && E.camera.zoom > 1.1; k++) {
          E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 0.1)
          await F()
        }
        await new Promise((r2) => setTimeout(r2, 200))
      }
      const out = {}
      /**
       * 1 & 2. ⌘Z SUR UN TRACÉ — et cette sortie en exerce DEUX d'un coup :
       * annuler un tracé passe par `removeStroke`, c'est-à-dire par le site où
       * `dragging` et la loupe se remettent à faux ensemble. On vérifie donc à
       * la fois « ⌘Z rend la loupe » et « `removeStroke` la rend ».
       */
      out.avantUndo = await plonge()
      out.traitsAvant = E.strokes.filter((z) => !z.deleted && !z.erase).length
      /**
       * ⚠️ ON SUIT UN TRAIT NOMMÉ, PAS LE COMPTE. Le compte ne bouge pas quand le
       * PLAFOND est saturé : libérer une place la rend aussitôt à un trait qui
       * attendait, et 24 restent 24. C'est le bon comportement, et une assertion
       * sur le compte l'aurait lu comme une faute (deux versions de ce cas s'y
       * sont trompées). La sonde publie les `ids` : on demande donc au trait que
       * le ⌘Z va supprimer d'être dans la liste AVANT et absent APRÈS.
       */
      const cible = E.strokes.filter((z) => !z.deleted && !z.erase).pop()
      out.cible = cible ? cible.id : -1
      out.cibleAvant = E.reancrage().ids.includes(out.cible)
      E.history.undo()
      await F()
      await new Promise((r2) => setTimeout(r2, 120))
      out.apresUndo = E.reancrage().actifs
      out.cibleApres = E.reancrage().ids.includes(out.cible)
      out.traitsApresUndo = E.strokes.filter((z) => !z.deleted && !z.erase).length
      E.history.redo()
      await F()
      await new Promise((r2) => setTimeout(r2, 120))
      out.traitsApresRedo = E.strokes.filter((z) => !z.deleted && !z.erase).length
      /**
       * 3. LA REMONTÉE — la sortie NOMINALE du §2.6, et la plus importante des
       * trois : on dézoome, `A` repasse sous le seuil bas, le trait rend sa
       * loupe et rentre au champ. Sans fondu, puisqu'il ne naît pas.
       *
       * ⚠️ CE N'EST PAS LE TEST « HORS ÉCRAN », et il faut dire pourquoi il n'y
       * est pas : au fond de la plongée, le pan est BORNÉ par la caméra du
       * produit — mille fois l'emprise du trait demandés, huit unités monde
       * obtenues (mesuré). La sortie hors écran existe et elle est câblée dans
       * la purge de `mounted`, mais aucun script ne peut l'atteindre AUX PALIERS
       * OÙ LA LOUPE EXISTE. Elle est donc vérifiée par lecture, pas par ce banc.
       */
      out.avantRemontee = await plonge()
      await remonte()
      out.apresRemontee = E.reancrage().actifs
      out.zoomFinal = E.camera.zoom
      return out
    })
    j.cas(
      'sorties n°49 · ⌘Z (donc `removeStroke`) et DÉZOOM rendent la loupe',
      'le trait que le ⌘Z supprime PORTAIT une loupe et ne la porte plus · le ⌘⇧Z le rend · au DÉZOOM, 0 loupe',
      JSON.stringify(sorties),
      sorties.avantUndo > 0 &&
        sorties.cibleAvant === true &&
        sorties.cibleApres === false &&
        sorties.traitsApresUndo === sorties.traitsAvant - 1 &&
        sorties.traitsApresRedo === sorties.traitsAvant &&
        sorties.avantRemontee > 0 &&
        sorties.apresRemontee === 0,
    )

    /**
     * ── E. LA VIGNETTE ET L'EXPORT NE PERDENT PAS L'ENCRE SOUS LOUPE ──
     *
     * Le ⚠️ qui restait à la table de la leçon n°49 : « vignettes — non
     * vérifié ». Il se ferme par la lecture ET par ce cas, et les deux disent la
     * même chose par deux chemins.
     *
     * CE QUE LA LECTURE ÉTABLIT (quatre chemins, un seul risque réel) :
     *  1. le CADRAGE d'un export vient de `bboxEncreVisible()`, qui parcourt
     *     `strokes[]` — le DOCUMENT (leçon n°48). Un trait sous loupe est hors du
     *     champ de chunks mais parfaitement dans `strokes[]` : il ne peut pas
     *     sortir du cadre ;
     *  2. le RENDU passe par `drainerPourCapture`, dont le premier geste est
     *     `refreshVisible()` — à la caméra D'EXPORT. En cadre « tout », cette
     *     caméra tient le document entier dans 1 024 px : `A` s'effondre sous le
     *     seuil bas, la loupe se rend, le trait rentre au champ, et le
     *     `viderFileMontage` du même tour le cuit. Ce que le drain n'a pas fini
     *     fait REFUSER l'export — il n'y a donc pas de troisième issue ;
     *  3. la vignette de DOCUMENT (galerie) n'est pas un second chemin : c'est
     *     `capturer({cadre:'tout'})` en 256 px. Elle hérite des deux points
     *     ci-dessus, sans une ligne ;
     *  4. les vignettes de CALQUE (`layers.ts updateThumbs`) extraient `sc.root`
     *     sur un rectangle d'ÉCRAN, caméra inchangée — et le mesh de loupe est un
     *     enfant de `meshHostFor(layerId)`, donc de `sc.root`. Il est dans
     *     l'extrait, à sa place. Leur CADRAGE, lui, vient de `contentBounds()`,
     *     qui est le champ de chunks et ignore donc le trait sous loupe ; c'est
     *     la garde n°43 déjà en place qui rattrape (`isEmpty` juge sur le
     *     compteur d'encre du DOCUMENT, et ni `poserLoupe` ni `retirerLoupe`
     *     n'appellent `noteInk`) : bornes absentes + encre au document = « on
     *     retentera », dernière bonne vignette gardée, jamais un blanc affirmé.
     *
     * CE QUE LE CAS MESURE, et pourquoi il n'est pas complaisant : le cadre
     * « tout » est INDÉPENDANT DE LA CAMÉRA par construction. La même image se
     * demande donc deux fois — une fois pendant qu'une loupe est posée (vue
     * profonde), une fois après la remontée (aucune loupe) — et toute différence
     * entre les deux est imputable à la loupe, à rien d'autre. Deux garde-fous
     * contre la réussite creuse : les deux images doivent avoir la MÊME taille,
     * et chacune doit porter de l'ENCRE (deux images blanches coïncident
     * parfaitement).
     */
    await recharger(page, { query: SEMIS })
    await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
    await frame(page, 3)
    await poserReference(page, cdp)
    const vig = await page.evaluate(async () => {
      const E = window.__encre
      const F = () => new Promise((r2) => requestAnimationFrame(() => requestAnimationFrame(r2)))
      // Une image « tout le dessin » + son compte d'encre, échantillonnée sur
      // une grille FIXE (donc comparable d'un appel à l'autre).
      const tirer = async () => {
        const b = await E.exporter({ cadre: 'tout', taille: 1024, telecharger: false })
        if (!b.ok) return { refus: b.refus ?? 'refus sans motif' }
        const t = E.exportTaille()
        if (t === null) return { refus: 'aucune image' }
        const px = []
        let encre = 0
        for (let i = 0; i < 40; i++) {
          for (let k = 0; k < 40; k++) {
            const p3 = E.exportPixel(Math.round(((i + 0.5) / 40) * t.w), Math.round(((k + 0.5) / 40) * t.h))
            const v = p3 === null ? -1 : p3[0]
            px.push(v)
            if (v >= 0 && v < 200) encre++
          }
        }
        return { w: t.w, h: t.h, px, encre }
      }
      const out = {}
      for (let k = 0; k < 5; k++) {
        E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 10)
        await F()
      }
      await new Promise((r2) => setTimeout(r2, 150))
      // GARDE DE PRÉMISSE : sans loupe posée, ce cas ne mesure rien du tout et
      // passerait au vert en ne prouvant que le silence.
      out.loupesAvant = E.reancrage().actifs
      const sous = await tirer()
      // La capture RESTAURE la caméra (`repeindreApresCapture` → refreshVisible)
      // : la loupe doit s'être re-posée toute seule. C'est l'aller-retour
      // complet, et il est gratuit à vérifier ici.
      await F()
      out.loupesApresExport = E.reancrage().actifs
      for (let k = 0; k < 24 && E.camera.zoom > 1.1; k++) {
        E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 0.1)
        await F()
      }
      await new Promise((r2) => setTimeout(r2, 200))
      out.loupesSans = E.reancrage().actifs
      const sans = await tirer()
      out.sous = { w: sous.w, h: sous.h, encre: sous.encre, refus: sous.refus }
      out.sans = { w: sans.w, h: sans.h, encre: sans.encre, refus: sans.refus }
      out.diff =
        sous.px === undefined || sans.px === undefined || sous.px.length !== sans.px.length
          ? -1
          : sous.px.reduce((a, v, i) => a + (Math.abs(v - sans.px[i]) > 12 ? 1 : 0), 0)
      out.points = sous.px === undefined ? 0 : sous.px.length
      return out
    })
    j.cas(
      'piège E · l’export « tout le dessin » pris SOUS loupe rend la même image que sans',
      'même taille, de l’encre dans les deux, ≤ 2 % des points différents de plus de 12 niveaux — et la loupe se re-pose après la capture',
      vig.sous.refus || vig.sans.refus
        ? `export refusé — sous loupe : ${vig.sous.refus ?? 'ok'} · sans : ${vig.sans.refus ?? 'ok'}`
        : `loupes ${vig.loupesAvant} → ${vig.loupesApresExport} (après capture) → ${vig.loupesSans} (dézoomé) · ` +
          `${vig.sous.w}×${vig.sous.h} vs ${vig.sans.w}×${vig.sans.h} · encre ${vig.sous.encre} vs ${vig.sans.encre} · ` +
          `${vig.diff}/${vig.points} points différents`,
      vig.loupesAvant > 0 &&
        vig.loupesApresExport > 0 &&
        vig.loupesSans === 0 &&
        !vig.sous.refus &&
        !vig.sans.refus &&
        vig.sous.w === vig.sans.w &&
        vig.sous.h === vig.sans.h &&
        vig.sous.encre > 20 &&
        vig.sans.encre > 20 &&
        vig.diff >= 0 &&
        vig.diff <= vig.points * 0.02,
    )

    /**
     * ── F. LE COÛT D'UNE FRAME AU PLAFOND DE LOUPES ──
     *
     * ⚠️ CE CAS DÉCIDE DU SORT DE LA TRANCHE T3 (le clip O(visible)), et c'est
     * pour ça qu'il existe : le cas de coût du §8 mesure le zoom ORDINAIRE
     * (×1 → ×10), là où AUCUNE loupe n'est posée. Le coût d'une frame QUAND
     * elles le sont n'était mesuré nulle part — un trou de la tranche T2, trouvé
     * en écrivant le plan de T3, pas en jouant un banc.
     *
     * CE QU'IL PEUT CONCLURE, ET CE QU'IL NE PEUT PAS. Le harnais ouvre Chrome
     * en `headless` : le GPU d'une fenêtre sans écran ne dit RIEN de celui de
     * Reda, et une durée lue là-dessus serait un chiffre faux, donc pire
     * qu'absent (leçon n°78). Deux grandeurs sont donc lues séparément :
     *  - le **CPU du moteur** (`perf()`, ses six seaux) en A/B contre la MÊME
     *    plongée avec `?reancrage=0` — un RAPPORT survit à une machine chargée,
     *    une valeur absolue non ;
     *  - la **géométrie tenue** (`reancrage().sommets` / `.triangles`), qui est
     *    un COMPTE : il ne dépend ni de la charge, ni du pilote, ni de l'heure.
     *    C'est lui qui décide de T3, et il se lit dans les notes.
     *
     * Les deux branches ne partagent pas un document sérialisé (aucune sonde ne
     * le rend, et en inventer une ferait prouver un chemin que l'utilisateur n'a
     * pas) : elles REJOUENT les mêmes gestes scriptés depuis la même graine, ce
     * qui donne le même document par construction — c'est l'idiome du piège A.
     *
     * Le témoin node `scratchpad/t3-cout-geo.mjs` prédit ~68 k triangles par
     * trait sous loupe (compté sur le vrai `tessellateStroke`, hors navigateur).
     * Ce cas vérifie la prédiction DANS l'application, sur de vrais traits.
     */
    const cout24 = {}
    for (const [nom, q] of [['avec', SEMIS], ['sans', `${SEMIS}&reancrage=0`]]) {
      await recharger(page, { query: q })
      await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
      await frame(page, 3)
      await choisirOutil(page, 'pinceau')
      // Le MÊME faisceau que le piège C : trente traits par un point commun,
      // seule forme qui mette le plafond sous tension au fond d'une plongée.
      for (let t = 0; t < 30; t++) {
        const a = (t / 30) * Math.PI
        const li = []
        for (let i = -8; i <= 8; i++) li.push([600 + Math.cos(a) * i * 25, 400 + Math.sin(a) * i * 25, 0.9])
        await geste(cdp, li, { type: 'pen' })
      }
      await frame(page, 4)
      cout24[nom] = await page.evaluate(async (n) => {
        const E = window.__encre
        const F = () => new Promise((r2) => requestAnimationFrame(() => requestAnimationFrame(r2)))
        for (let k = 0; k < 5; k++) {
          E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 10)
          await F()
        }
        await new Promise((r2) => setTimeout(r2, 200))
        const avant = E.reancrage()
        E.perf() // remet les seaux à zéro : on ne mesure QUE ce qui suit
        /**
         * Un pan d'UN PIXEL ÉCRAN par frame : la caméra bouge donc à chaque
         * frame (au repos, le moteur court-circuite et on mesurerait le repos).
         *
         * ⚠️ `panDirect` prend des px ÉCRAN (`camera.ts`, `panDirect(dxPx, dyPx)`).
         * Le premier jet passait `1 / zoom`, croyant convertir en unités monde :
         * au fond d'une plongée cela commandait 10⁻⁵ px, c'est-à-dire RIEN. Le
         * cas mesurait donc l'absence de livelock d'une caméra immobile — la
         * leçon n°50 dans sa forme la plus banale, et elle a tenu deux passes.
         */
        for (let f = 0; f < n; f++) {
          E.camera.panDirect(1, 0)
          await F()
        }
        const p = E.perf()
        const apres = E.reancrage()
        // ⚠️ AUCUNE ARITHMÉTIQUE DE COÛT ICI. Les six seaux repartent BRUTS et
        // c'est `pireFrame` qui les lit, hors page — un `total / n` avait été
        // écrit à cette place, et il rendait la même grandeur sans unité que les
        // deux autres sites (cf. `pireFrame`). La page COLLECTE, elle ne juge pas.
        return {
          actifs: apres.actifs,
          plafond: apres.plafond,
          sommets: apres.sommets,
          triangles: apres.triangles,
          retess: apres.retess - avant.retess,
          traits: E.strokes.filter((z) => !z.deleted).length,
          seaux: p,
        }
      }, COUT_LOUPES_FRAMES)
    }
    const cAvec = cout24.avec
    const cSans = cout24.sans
    /**
     * ⚠️ LE TROISIÈME SITE DU `somme ÷ frames`, ET LE PLUS AVEUGLE DES TROIS.
     * Il a été trouvé par la garde adverse APRÈS que les deux autres eurent été
     * réparés — et la preuve de son aveuglement était déjà dans les bruts du
     * saboteur : sous le régime « clip inerte », ce cas restait VERT à
     * « 0,0267 ms/frame » avec 35 232 triangles tenus, contre 192 sur l'arbre
     * sain à « 0,0233 » — 183 fois la géométrie, et la grandeur ne bougeait pas
     * de 15 %. Le diviseur avalait tout (cf. `pireFrame`).
     */
    const coutAvec = pireFrame(cAvec.seaux)
    const coutSans = pireFrame(cSans.seaux)
    /** L'A/B que CE bloc joue vraiment : le MÊME document, avec et sans loupes.
     * Le rapport se prend donc entre deux majorants, jamais entre un majorant et
     * un plancher — mélanger les deux bornes rendrait un rapport qui ne parle
     * d'aucune des deux (leçon n°50). */
    const rapport = coutSans.majorant > 0 ? coutAvec.majorant / coutSans.majorant : -1
    const parLoupe = cAvec.actifs > 0 ? Math.round(cAvec.triangles / cAvec.actifs) : 0
    j.note(
      `coût à ${cAvec.actifs} loupes (${cAvec.traits} traits au document) : pire frame ENCADRÉ ` +
        `[${coutAvec.plancher.toFixed(3)} ; ${coutAvec.majorant.toFixed(3)}] ms de CPU moteur contre ` +
        `[${coutSans.plancher.toFixed(3)} ; ${coutSans.majorant.toFixed(3)}] sans (×${rapport.toFixed(2)} sur les majorants) · ` +
        `${cAvec.triangles} triangles tenus (${parLoupe} par loupe) · ` +
        `${cAvec.retess} re-tessellations sur ${COUT_LOUPES_FRAMES} frames de pan · ` +
        `seaux avec ${JSON.stringify(cAvec.seaux)} · sans ${JSON.stringify(cSans.seaux)}`,
    )
    j.note(
      `  ⇒ décision T3 : le clip ramènerait ces ${cAvec.triangles} triangles à ceux de la fenêtre. ` +
        'Le GPU headless ne peut pas dire ce que ça vaut chez Reda — le COMPTE, si.',
    )
    const gardeCout = coutAvec.garde ?? coutSans.garde
    j.cas(
      'coût · une frame au PLAFOND de loupes tient le budget, et ne re-tessèle pas en boucle',
      `MAJORANT du pire frame ≤ ${COUT_LOUPES_PLAFOND_MS} ms, ≤ ×${COUT_LOUPES_RAPPORT_MAX} du même document sans loupe, ` +
        `et ≤ 1 re-tessellation par frame de pan (leçon n°33 : un livelock est MASQUÉ par le budget de temps)`,
      gardeCout ??
        `${cAvec.actifs}/${cAvec.plafond} loupes · pire frame ≤ ${coutAvec.majorant.toFixed(3)} ms ` +
          `(plancher atteint ${coutAvec.plancher.toFixed(3)} ; sans loupe ≤ ${coutSans.majorant.toFixed(3)}, ` +
          `×${rapport.toFixed(2)}) · ${cAvec.retess} re-tess · ${cAvec.triangles} triangles, ${cAvec.sommets} sommets`,
      gardeCout === null &&
        cAvec.actifs > 0 &&
        cSans.actifs === 0 &&
        cAvec.triangles > 0 &&
        cSans.triangles === 0 &&
        coutAvec.majorant <= COUT_LOUPES_PLAFOND_MS &&
        (rapport < 0 || rapport <= COUT_LOUPES_RAPPORT_MAX) &&
        cAvec.retess <= COUT_LOUPES_FRAMES,
    )


    /* ══ 7quater. LES SEUILS DE LA TRANCHE T4 — sourcés, encadrés, confrontés ══ */

    /**
     * ── A. LE BALAYAGE QUI SOURCE `A_HAUT` ──
     *
     * T2 avait posé 8,4·10⁵ parce que le dossier l'écrivait. Un seuil dont la
     * seule source est la prose de celui qui l'a choisi n'est pas encadré
     * (leçon n°107) : on le fait donc VARIER sur quatre décades et on rend les
     * trois colonnes qui décident.
     *
     *  1. **l'erreur au bord**, mesurée par l'instrument sous-pixel, au fond
     *     d'une plongée à 10^8 — ce que le seuil coûte en FIDÉLITÉ ;
     *  2. **`actifs` après un zoom ORDINAIRE ×1 → ×10** — ce que le seuil coûte
     *     en USAGE COURANT. Une loupe posée là serait un coût invisible payé par
     *     tout le monde ;
     *  3. **`retess`**, le travail que la descente a demandé.
     *
     * RÈGLE DE DÉCISION, ÉCRITE AVANT LA MESURE : on garde le plus GRAND
     * `A_HAUT` dont l'erreur pire reste sous 0,02 px — deux fois la résolution
     * de l'instrument (~10⁻² px), parce qu'un seuil sous sa propre résolution
     * est un seuil qu'on ne sait pas vérifier (leçon n°119) — ET dont la
     * colonne 2 vaut 0.
     */
    const balayageHaut = []
    for (const haut of [8.4e4, 8.4e5, 8.4e6, 8.4e7]) {
      await recharger(page, { query: `${SEMIS}&loupeHaut=${haut}` })
      await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
      await frame(page, 3)
      await poserReference(page, cdp)
      const et = await etalonner(page)
      const seuil = et.max / 2
      // (2) LE ZOOM ORDINAIRE D'ABORD, à la molette (×1,3 par cran, neuf crans
      // ≈ ×10,6) : c'est la plage où PERSONNE ne doit voir une loupe se poser.
      for (let i = 0; i < 9; i++) {
        await page.evaluate(([x, y]) => window.__encre.camera.zoomAtDirect(x, y, 1.3), [CX, CY])
        await frame(page, 3)
      }
      const ordinaire = await page.evaluate(() => window.__encre.reancrage())
      /**
       * ⚠️ RECENTRAGE AVANT LA PLONGÉE, et il est PORTEUR DE CORRECTION : les
       * neuf crans de molette zooment vers le CENTRE DE L'ÉCRAN, pas vers le
       * trait — au bout du compte le bord avait quitté la fenêtre de 200 × 400
       * px et la table entière rendait « 0/200 colonnes ». Le premier jet de ce
       * cas mesurait donc le vide, en silence (leçon n°114 : un banc vert — ou
       * rouge — sur un autre objet que celui que son titre nomme).
       */
      await recentrerParLeMonde(page)
      let m = await mesurer(page, seuil)
      if (Number.isFinite(m.y)) await panY(page, m.y - CY)
      for (let k = 1; k <= 7; k++) {
        await plonger(page)
        const brut = await mesurer(page, seuil)
        // Pixel d'abord ; le monde en filet quand le pixel ne voit plus le bord.
        if (Number.isFinite(brut.y)) await panY(page, brut.y - CY)
        else {
          await recentrerParLeMonde(page)
          const rattrape = await mesurer(page, seuil)
          if (Number.isFinite(rattrape.y)) await panY(page, rattrape.y - CY)
        }
      }
      const fin = await mesurer(page, seuil)
      const sonde = await page.evaluate(() => window.__encre.reancrage())
      balayageHaut.push({
        haut,
        // GARDE DE PRÉMISSE : sans traits vus, « 0 px d'erreur » ne dit rien
        // (cf. `loupeVus` dans main.ts).
        vus: sonde.precision.vus,
        yCY: Number.isFinite(fin.y) ? +(fin.y - CY).toFixed(3) : NaN,
        sigma: +fin.sigma.toFixed(3),
        cols: fin.cols,
        erreurPx: sonde.precision.erreurPx,
        actifsOrdinaire: ordinaire.actifs,
        retessOrdinaire: ordinaire.retess,
        actifs: sonde.actifs,
        retess: sonde.retess,
      })
    }
    for (const b of balayageHaut) {
      j.note(
        `A_HAUT ${b.haut.toExponential(1)} → au fond (10^8) : y−CY ${b.yCY} px · σ ${b.sigma} · ${b.cols}/200 col · ` +
          `sonde ${b.erreurPx.toExponential(2)} px · ${b.actifs} loupe(s), ${b.retess} re-tess ` +
          `‖ au zoom ORDINAIRE : ${b.actifsOrdinaire} loupe(s), ${b.retessOrdinaire} re-tess`,
      )
    }
    const RETENU = 8.4e5
    const ligneRetenue = balayageHaut.find((b) => b.haut === RETENU)
    const SEUIL_ERREUR_PX = 0.02
    j.cas(
      'T4 · le seuil RETENU tient ses deux colonnes',
      `à ${RETENU.toExponential(1)} : erreur de sonde ≤ ${SEUIL_ERREUR_PX} px écran au fond, bord à ±1 px du centre, ` +
        'et AUCUNE loupe posée au zoom ordinaire (×1 → ×10)',
      ligneRetenue === undefined
        ? 'valeur absente du balayage'
        : `erreur ${ligneRetenue.erreurPx.toExponential(2)} px · y−CY ${ligneRetenue.yCY} px · ` +
          `${ligneRetenue.cols}/200 col · ordinaire ${ligneRetenue.actifsOrdinaire} loupe(s)`,
      ligneRetenue !== undefined &&
        ligneRetenue.vus > 0 &&
        ligneRetenue.erreurPx <= SEUIL_ERREUR_PX &&
        Math.abs(ligneRetenue.yCY) <= 1 &&
        ligneRetenue.cols >= COLS_MIN &&
        ligneRetenue.actifsOrdinaire === 0,
    )

    /**
     * ── B. L'HYSTÉRÉSIS SE MESURE EN BATTEMENTS, PAS EN RAPPORT ──
     *
     * Le rapport 8,4 de T2 était un nombre sans mesure. Ce qui se mesure, c'est
     * le nombre de prises/rendus qu'un aller-retour de molette provoque quand on
     * se tient JUSTE AU-DESSUS du seuil d'entrée — l'endroit exact où une bande
     * trop étroite fait battre le mécanisme.
     *
     * Le cas porte SA PROPRE contre-preuve : la même manœuvre est jouée avec la
     * bande RÉDUITE À RIEN (`?loupeBas=` = `A_HAUT`), et le battement doit alors
     * exploser. Sans cette seconde colonne, « 0 re-tess » ne prouverait que le
     * calme de la manœuvre, pas l'effet de la bande (leçon n°96).
     */
    /**
     * ⚠️ TROIS BRAS ET DEUX AMPLITUDES — et le troisième bras est là parce que la
     * mesure a REFUSÉ ce que la tranche proposait.
     *
     * T4 voulait ÉLARGIR la bande (de ×8,4 à ×84, en descendant `A_BAS`), au
     * motif que relâcher tard est gratuit. Le bras `large` (`?loupeBas=10000`)
     * est exactement cette proposition, et il rend **le même travail que la bande
     * d'origine sur les deux amplitudes** : à la molette (×1,3) comme au saut
     * (×10), 0 prise et 0 rendu des deux côtés. L'élargissement n'achète rien de
     * mesurable, donc `A_BAS` reste à la valeur de T2 — et c'est ce bras qui le
     * dit, pas une opinion.
     *
     * Deux bras auraient suffi à montrer que la bande SERT (contre `nulle`) ; il
     * en fallait un troisième pour montrer qu'elle est ASSEZ LARGE. La raison de
     * fond, mesurée au diagnostic : le facteur de zoom PAR FRAME d'un geste réel
     * ne dépasse pas ~1,5 (la molette vaut ×1,3), soit très loin dans la bande.
     * Traverser celle-ci demande un saut discret de plus de ×8, et aucun chemin
     * d'entrée du produit n'en produit.
     */
    const battement = {}
    for (const [nom, q] of [
      ['bande', SEMIS],
      ['large', `${SEMIS}&loupeBas=10000`],
      ['nulle', `${SEMIS}&loupeBas=840000`],
    ]) {
      await recharger(page, { query: q })
      await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
      await frame(page, 3)
      await poserReference(page, cdp)
      battement[nom] = await page.evaluate(async () => {
        const E = window.__encre
        const F = () => new Promise((r2) => requestAnimationFrame(() => requestAnimationFrame(r2)))
        // On monte à la molette JUSQU'À la première prise : c'est le seul point
        // de départ qui met la bande sous tension (un palier arbitraire serait
        // soit trop loin, soit pas encore dedans).
        let crans = 0
        while (E.reancrage().actifs === 0 && crans < 80) {
          E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 1.3)
          await F()
          crans++
        }
        const depart = E.reancrage()
        // Amplitude 1 : la MOLETTE (×1,3 par cran), 20 allers-retours.
        for (let i = 0; i < 20; i++) {
          E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, i % 2 === 0 ? 1 / 1.3 : 1.3)
          await F()
        }
        const milieu = E.reancrage()
        // Amplitude 2 : le SAUT (double-tap, pincement rapide) — ×10, la seule
        // amplitude qui puisse séparer une bande de 8,4 d une bande de 84.
        for (let i = 0; i < 10; i++) {
          E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, i % 2 === 0 ? 0.1 : 10)
          await F()
        }
        const fin = E.reancrage()
        return {
          crans,
          hysteresis: fin.hysteresis,
          actifsDepart: depart.actifs,
          actifsFin: fin.actifs,
          retess: fin.retess - depart.retess,
          /**
           * ⚠️ LE BON COMPTEUR, ET LE PREMIER JET REGARDAIT À CÔTÉ : `retess` ne
           * compte que les RÉ-ANCRAGES d'une loupe déjà posée. Un battement au
           * seuil ne ré-ancre RIEN — il PREND et REND. À bande nulle, le premier
           * jet lisait donc « 0 re-tess » et concluait au calme pendant que le
           * mécanisme battait. `poses`/`rendus` comptent le travail réel.
           */
          poses: fin.poses - depart.poses,
          rendus: fin.rendus - depart.rendus,
          // Le travail de la MOLETTE seule, isolé de celui du pincement.
          posesMolette: milieu.poses - depart.poses,
          rendusMolette: milieu.rendus - depart.rendus,
          retessMolette: milieu.retess - depart.retess,
        }
      })
    }
    const travail = (b) => b.poses + b.rendus + b.retess
    const travailMolette = (b) => b.posesMolette + b.rendusMolette + b.retessMolette
    for (const [nom, b] of Object.entries(battement)) {
      j.note(
        `battement ×${b.hysteresis} (${nom}) : molette ${travailMolette(b)} · molette+pincement ${travail(b)} ` +
          `(prises ${b.poses}, rendus ${b.rendus}, re-tess ${b.retess}) · prise après ${b.crans} crans`,
      )
    }
    j.cas(
      'T4 · la BANDE retenue suffit — et l’élargir n’achète rien',
      'avec la bande : aucune prise ni rendu sur 20 crans de molette PUIS 10 sauts ×10 · ' +
        'l’élargir (×84) rend exactement le même travail · la supprimer fait battre le mécanisme',
      `bande ×${battement.bande.hysteresis} : ${travail(battement.bande)} ` +
        `(prises ${battement.bande.poses}, rendus ${battement.bande.rendus}) ‖ ` +
        `large ×${battement.large.hysteresis} : ${travail(battement.large)} ` +
        `(prises ${battement.large.poses}, rendus ${battement.large.rendus}) ‖ ` +
        `nulle ×${battement.nulle.hysteresis} : ${travail(battement.nulle)} ` +
        `(prises ${battement.nulle.poses}, rendus ${battement.nulle.rendus})`,
      battement.bande.actifsDepart > 0 &&
        battement.large.actifsDepart > 0 &&
        battement.nulle.actifsDepart > 0 &&
        battement.bande.poses + battement.bande.rendus === 0 &&
        battement.large.poses + battement.large.rendus === battement.bande.poses + battement.bande.rendus &&
        battement.nulle.poses + battement.nulle.rendus > 0,
    )

    /**
     * ── C. LA SONDE DIT-ELLE LA VÉRITÉ ? — deux instruments confrontés ──
     *
     * `precisionEcran()` annonce `pireA × 2⁻²⁴`. Une sonde qui annonce une
     * précision que le pixel dément est pire qu'aucune sonde (leçon n°78) : on la
     * confronte donc à l'instrument sous-pixel, **avec le ré-ancrage DÉSARMÉ**,
     * là où le mur existe et se voit.
     *
     * L'accord demandé n'est pas numérique mais de PALIER : le palier où la
     * sonde annonce plus d'un pixel d'erreur doit être celui où le bord se perd,
     * à une décade près. Deux instruments indépendants qui tombent sur la même
     * décade, c'est ce qui fait qu'on peut croire l'un quand l'autre est muet.
     */
    await recharger(page, { query: `${SEMIS}&reancrage=0` })
    await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
    await frame(page, 3)
    await poserReference(page, cdp)
    const etAccord = await etalonner(page)
    const seuilAccord = etAccord.max / 2
    const accordSonde = []
    {
      let m = await mesurer(page, seuilAccord)
      if (Number.isFinite(m.y)) await panY(page, m.y - CY)
      for (let k = 1; k <= 9; k++) {
        await plonger(page)
        const brut = await mesurer(page, seuilAccord)
        if (Number.isFinite(brut.y)) await panY(page, brut.y - CY)
        const apres = await mesurer(page, seuilAccord)
        const p = await page.evaluate(() => window.__encre.reancrage().precision)
        accordSonde.push({ k, cols: apres.cols, erreurPx: p.erreurPx, armee: p.armee, source: p.source, vus: p.vus })
      }
    }
    const kBordPerdu = accordSonde.find((a) => a.cols < COLS_MIN)?.k ?? Infinity
    const kSondeCrie = accordSonde.find((a) => a.erreurPx > 1)?.k ?? Infinity
    // Le PESSIMISME de la sonde, en décades : de combien elle crie avant que le
    // pixel ne cède. C'est la grandeur que le clamp devra connaître pour s'y
    // fier — une borne dont on ignore le facteur ne borne rien d'utile.
    const pessimisme = kBordPerdu - kSondeCrie
    /**
     * ⚠️ LE CAS QUI JOUE LA SONDE — celui qui manquait, et dont l'absence a
     * laissé passer une régression SILENCIEUSE.
     *
     * Les instruments du constat n°23 (`etendueEcran`, `loupePireEtendue`,
     * `erreurAncrePx`, la source « étendue ») ont été REVERTÉS par un commit de
     * la phase 2 qui réécrivait `refreshVisible` depuis une base antérieure.
     * Ça typechecke — les champs disparaissent ensemble —, et **aucun banc ne
     * lisait ces champs** : la sonde n'avait jamais été JOUÉE. Le HUD est
     * revenu pendant ce temps à « 4,1e-5 px (loupe) » sur un écran sans encre,
     * c'est-à-dire au mensonge exact que le n°23 avait supprimé.
     *
     * Ce cas ferme le trou : à zoom profond avec un trait de racine long,
     * l'ÉTENDUE domine forcément le terme d'ancre (la géométrie du mesh couvre
     * le trait entier, l'ancre est près de la caméra). Il serait ROUGE sur le
     * commit fautif, et c'est tout ce qu'on lui demande.
     */
    {
      const p = await page.evaluate(() => window.__encre.reancrage().precision)
      j.cas(
        'T4 · la sonde publie les DEUX termes de la loi, et nomme celui qui domine',
        'à ce zoom `pireEtendue > 0`, la source vaut « etendue », et `erreurPx` est le MAX des deux ' +
          '(la sonde d’avant le n°23 ne publiait que le terme d’ancre et se taisait sur l’autre)',
        `source ${p.source} · pireA ${p.pireA?.toExponential(2)} · pireEtendue ${p.pireEtendue?.toExponential(2)} · ` +
          `erreurPx ${p.erreurPx?.toExponential(2)} · erreurAncrePx ${p.erreurAncrePx?.toExponential(2)}`,
        typeof p.pireEtendue === 'number' &&
          p.pireEtendue > 0 &&
          typeof p.erreurAncrePx === 'number' &&
          p.source === 'etendue' &&
          Math.abs(p.erreurPx - Math.max(p.pireA, p.pireEtendue) * 2 ** -24) < 1e-12,
      )
    }
    j.note(
      'accord sonde/pixel (?reancrage=0) : ' +
        accordSonde.map((a) => `10^${a.k} ${a.erreurPx.toExponential(1)}px/${a.cols}col`).join(' · '),
    )
    j.cas(
      'T4 · `precisionEcran()` est une BORNE HAUTE du terme d’ANCRE — jamais optimiste sur |ancre − caméra|, ' +
        'aveugle à l’étendue de l’encre dans la fenêtre (plancher omis : demi-fenêtre × 2⁻²⁴ ≈ 3,8e-5 px, atteint dès que pireA = 0)',
      'la sonde crie AVANT que le pixel ne cède (jamais après), elle dit la vérité même désarmée, ' +
        'et l’écart entre les deux est publié pour que le clamp sache ce qu’il achète',
      `bord perdu à 10^${kBordPerdu} · sonde > 1 px à 10^${kSondeCrie} · pessimisme ${pessimisme} décade(s) · ` +
        `armee ${accordSonde[0]?.armee} · source ${accordSonde[0]?.source} · vus ${accordSonde[0]?.vus}`,
      Number.isFinite(kBordPerdu) &&
        Number.isFinite(kSondeCrie) &&
        pessimisme >= 0 &&
        accordSonde.every((a) => a.vus > 0) &&
        accordSonde[0]?.armee === false &&
        accordSonde.some((a) => a.erreurPx > 0),
    )

    /**
     * ── D. LA LIGNE DE HUD — la règle UX de Reda appliquée à un état invisible ──
     *
     * Un trait sous loupe est rigoureusement identique à l'œil : c'est tout son
     * objet. Rien ne disait donc s'il l'était. La ligne sous `d` doit dire les
     * trois choses, et surtout ne pas afficher « 0 loupe · 0 px » quand le
     * mécanisme est ÉTEINT — un état éteint qui se lit comme un état sain est
     * l'indicateur menteur de la leçon n°43. Les deux moitiés du cas sont donc
     * l'armée et la désarmée.
     */
    const hud = {}
    for (const [nom, q] of [['armee', SEMIS], ['desarmee', `${SEMIS}&reancrage=0`]]) {
      await recharger(page, { query: q })
      await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
      await frame(page, 3)
      await poserReference(page, cdp)
      const lireLigne = () =>
        page.evaluate(() => {
          const el = document.getElementById('debug')
          const t = el === null ? '' : el.textContent
          const ligne = t.split('\n').find((l) => l.startsWith('loupe')) ?? ''
          return { ligne, visible: el !== null && el.style.display !== 'none' }
        })
      await page.keyboard.press('d')
      await frame(page, 12)
      await new Promise((r2) => setTimeout(r2, 300))
      await frame(page, 6)
      /**
       * PREMIÈRE LECTURE, À ZOOM ORDINAIRE ET L'ENCRE HORS DE LA VUE : la ligne
       * doit dire « — » et non « 0 px » — zéro se lirait « rien n'est mal
       * placé » quand la vérité est « rien n'a été regardé ». C'est la doctrine
       * des lignes d'inclinaison et de prédiction du même overlay, et le défaut
       * s'est présenté ici même avant d'être corrigé.
       *
       * ⚠️ ELLE EST PRISE AVANT LA PLONGÉE, et c'est une contrainte du produit,
       * pas un choix : au fond d'une plongée le pan est BORNÉ (mille fenêtres
       * demandées, huit unités monde obtenues — déjà relevé en T2), donc l'encre
       * ne peut PAS être poussée hors de la vue à ces paliers.
       */
      await page.evaluate(() => window.__encre.camera.panDirect(6000, 6000))
      await frame(page, 12)
      await new Promise((r2) => setTimeout(r2, 300))
      await frame(page, 6)
      hud[`${nom}Vide`] = await lireLigne()
      await page.evaluate(() => window.__encre.camera.panDirect(-6000, -6000))
      await frame(page, 6)
      await page.evaluate(async () => {
        const E = window.__encre
        for (let k = 0; k < 6; k++) {
          E.camera.zoomAtDirect(E.camera.viewW / 2, E.camera.viewH / 2, 10)
          await new Promise((r2) => requestAnimationFrame(() => requestAnimationFrame(r2)))
        }
      })
      await frame(page, 20)
      await new Promise((r2) => setTimeout(r2, 300))
      await frame(page, 10)
      hud[nom] = await lireLigne()
    }
    j.cas(
      'T4 · la ligne de HUD dit COMBIEN, QUELLE PRÉCISION, et si c’est désarmé',
      'sous `d` : une ligne `loupe` qui porte le compte, son plafond, l’erreur AVEC son unité (px écran), ' +
        '« DÉSARMÉE » quand `?reancrage=0` — et « — » quand rien n’a été regardé, jamais un zéro rassurant',
      `armée : « ${hud.armee.ligne.trim()} » ‖ désarmée : « ${hud.desarmee.ligne.trim()} » ‖ ` +
        `hors vue : « ${hud.armeeVide.ligne.trim()} »`,
      hud.armee.visible &&
        /\/\d+ active/.test(hud.armee.ligne) &&
        hud.armee.ligne.includes('px écran') &&
        !hud.armee.ligne.includes('DÉSARMÉE') &&
        hud.desarmee.ligne.includes('DÉSARMÉE') &&
        hud.desarmee.ligne.includes('px écran') &&
        hud.armeeVide.ligne.includes('—') &&
        hud.armeeVide.ligne.includes('aucun trait vu'),
    )

    /* ══ 8. LE COÛT DU ZOOM ORDINAIRE — la référence que la phase 1 ne doit
           PAS entamer (§4.5) ══ */

    await recharger(page, { query: SEMIS_DENSE })
    await frame(page, 30)
    await page.evaluate(() => window.__encre.perf())
    for (let i = 0; i < COUT_CRANS; i++) {
      // Les constantes du module n'existent PAS dans la page : tout ce que la
      // fonction lit doit voyager par l'argument.
      await page.evaluate(
        ([x, y, f]) => window.__encre.camera.zoomAt(x, y, f),
        [CX, CY, i < COUT_CRANS / 2 ? 1.3 : 1 / 1.3],
      )
      await frame(page, COUT_FRAMES_PAR_CRAN)
    }
    const p = await page.evaluate(() => window.__encre.perf())
    const frames = COUT_CRANS * COUT_FRAMES_PAR_CRAN
    const coutRef = pireFrame(p)
    j.note(
      `coût de référence (${frames} frames, ?seed=8000) : ${JSON.stringify(p)} → pire frame ENCADRÉ ` +
        `[${coutRef.plancher.toFixed(3)} ; ${coutRef.majorant.toFixed(3)}] ms (cf. \`pireFrame\` — six MAXIMA, jamais des cumuls)`,
    )
    j.cas(
      'coût · le zoom ORDINAIRE reste sous le plafond de référence',
      `MAJORANT du pire frame ≤ ${COUT_PLAFOND_MS} ms sur ${frames} frames — la somme des six maxima de phase, PAS une moyenne (cf. \`pireFrame\`)`,
      coutRef.garde ?? `pire frame ≤ ${coutRef.majorant.toFixed(3)} ms (plancher atteint ${coutRef.plancher.toFixed(3)} ms)`,
      coutRef.garde === null && coutRef.majorant <= COUT_PLAFOND_MS,
    )
    /**
     * LA SONDE — elle était une NOTE (« ABSENTE — phase 1 non livrée »), elle
     * devient un CAS depuis T2. Et ce n'est pas qu'un test de présence : la
     * conception l'exige NOMMÉMENT pour une raison précise (§2.4) — « un
     * livelock est masqué par le budget de temps ; seul un compteur le
     * dénonce ». On assert donc que le ré-ancrage ne travaille PAS dans la plage
     * ordinaire, c'est-à-dire que `retess` reste à ZÉRO tant qu'on n'a pas
     * plongé. Le compteur est cumulatif depuis le chargement de la page.
     */
    const sondeCout = await page.evaluate(() => window.__encre.reancrage())
    j.cas(
      'sonde · `__encre.reancrage()` existe et ne TRAVAILLE PAS au zoom ordinaire',
      'la sonde est une fonction, et `retess` vaut 0 après le balayage de coût (zoom ×1 → ×10)',
      `${JSON.stringify(sondeCout)}`,
      typeof sondeCout === 'object' && sondeCout !== null && sondeCout.retess === 0 && sondeCout.actifs === 0,
    )
    j.note('contre-preuves §4.2 n°3 (sabotage du clip) et n°4 (sabotage du rayon baké) :')
    j.note('  NON JOUABLES aujourd’hui — elles exigent le code de T3. Dette explicite, pas un cas sauté.')

    /* ══ 9. CONTRE-PREUVES — sans elles, ce banc ne conclut rien ══ */

    /**
     * ── n°1 : LE MUR, **AVEC LE RÉ-ANCRAGE DÉSARMÉ** (`?reancrage=0`).
     *
     * ⚠️ CETTE CONTRE-PREUVE A ÉTÉ RÉÉCRITE À LA TRANCHE T2, ET ELLE L'AVAIT
     * ANNONCÉ. Elle disait : « le palier juste au-delà de l'enveloppe doit
     * encore tomber ; le jour où il passe, le harnais criera BANC COMPLAISANT —
     * c'est le signal que la phase 1 a livré ». Il a crié. C'est la leçon n°104
     * en action : une contre-preuve adossée à un DÉFAUT OUVERT meurt quand le
     * défaut se ferme.
     *
     * Elle est donc ré-adossée non plus au défaut, mais au CODE : le même
     * document, le même palier profond, avec la loupe éteinte par drapeau de
     * query. L'assertion « le bord est encore fidèle » doit alors tomber — et
     * elle ne pourra plus mourir de succès, puisque ce qu'elle sabote est une
     * ligne du produit et non une limite qu'on cherche à repousser.
     */
    await recharger(page, { query: `${SEMIS}&reancrage=0` })
    await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
    await frame(page, 3)
    await poserReference(page, cdp)
    const etM = await etalonner(page)
    const SEUIL_M = etM.max / 2
    // Le palier du PLANCHER lui-même : c'est là que la loupe fait la différence.
    const kMur = PLANCHERS.direct.bord
    let mur = await mesurer(page, SEUIL_M)
    if (Number.isFinite(mur.y)) await panY(page, mur.y - CY)
    for (let k = 1; k <= kMur; k++) {
      await plonger(page)
      const brut = await mesurer(page, SEUIL_M)
      if (Number.isFinite(brut.y)) await panY(page, brut.y - CY)
    }
    mur = await mesurer(page, SEUIL_M)
    j.cas(
      `contre-preuve n°1 · SANS ré-ancrage (?reancrage=0), le palier 10^${kMur} tiendrait quand même`,
      `bord à ${CY} ± ${POS_TOL} px, ≥ ${COLS_MIN}/200 colonnes`,
      `y−CY ${Number.isFinite(mur.y) ? (mur.y - CY).toFixed(3) : '—'} · ${mur.cols}/200 col · encre ${mur.encre.toFixed(1)} %`,
      tientBord(mur),
      { contrePreuve: true },
    )

    // ── n°2 : l'assertion de POSITION n'est pas complaisante. On déplace
    // l'encre de 2 px pour de bon, au palier 0 (là où tout est exact), et on
    // demande au banc de dire « à sa place ». Il doit refuser.
    await recharger(page, { query: SEMIS })
    await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
    await frame(page, 3)
    await poserReference(page, cdp)
    const et2 = await etalonner(page)
    let s2 = await mesurer(page, et2.max / 2)
    await panY(page, s2.y - CY)
    await panY(page, -2)
    s2 = await mesurer(page, et2.max / 2)
    j.cas(
      'contre-preuve n°2 · un déplacement RÉEL de 2 px passerait pour « à sa place »',
      `bord à ${CY} ± ${POS_TOL} px après un pan volontaire de 2 px`,
      `y−CY ${Number.isFinite(s2.y) ? (s2.y - CY).toFixed(3) : '—'} px`,
      tientBord(s2),
      { contrePreuve: true },
    )

    // ── n°3 : la DROITURE n'est pas gratuite. Six cas bâtis sur le même ruban
    // droit à rayon constant rendraient 6/6 sous n'importe quel sabotage
    // (leçon n°96) : on change donc la GÉOMÉTRIE, pas le seuil. Sur une pente,
    // σ n'a aucune raison de rester nul — et s'il l'était, c'est que la sonde
    // ne mesure pas ce qu'elle croit.
    await recharger(page, { query: SEMIS })
    await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
    await frame(page, 3)
    await poserOblique(page, cdp)
    const et3 = await etalonner(page)
    const s3 = await mesurer(page, et3.max / 2)
    j.cas(
      'contre-preuve n°3 · un trait OBLIQUE passerait le test de droiture',
      `σ ≤ ${SIGMA_MAX} px sur une pente de 120 px sur 800`,
      `σ ${Number.isFinite(s3.sigma) ? s3.sigma.toFixed(3) : '—'} px sur ${s3.cols}/200 colonnes`,
      s3.cols >= COLS_MIN && s3.sigma <= SIGMA_MAX,
      { contrePreuve: true },
    )

    /**
     * ── n°4 : la MÉTRIQUE AVEUGLE du CONSTAT N°22. Existe-t-il un palier où le
     * taux d'encre dit « ≥ 90 % » pendant que le bord n'existe plus ? S'il en
     * existe un, « 100 % d'encre » ne prouve rien — c'est la correction du §1.6,
     * jouée et non citée.
     *
     * ⚠️ ELLE LIT LA TABLE DE **RÉFÉRENCE**, PLUS LA TABLE MESURÉE, ET C'EST LA
     * TRANCHE T2 QUI L'Y A FORCÉE. Adossée à la table du jour, elle est morte de
     * SUCCÈS : la loupe a supprimé les paliers « encre pleine, bord perdu », donc
     * le sabotage n'avait plus de matière et le harnais a crié « BANC
     * COMPLAISANT » (leçon n°104). La table de la PUBLICATION, elle, est gelée :
     * la démonstration qu'un taux d'encre MENT ne dépend pas de l'état du moteur,
     * et elle ne peut plus mourir de le voir s'améliorer.
     */
    const aveugles = REF_1_5_A.filter((l) => l.encre >= 90 && l.cols < COLS_MIN)
    j.cas(
      'contre-preuve n°4 · le taux d’encre suffirait à prouver la fidélité (table de RÉFÉRENCE)',
      'aucun palier de la publication ne montre « ≥ 90 % d’encre » avec un bord PERDU',
      aveugles.length === 0
        ? 'aucun palier trompeur'
        : `${aveugles.length} palier(s) : ${aveugles.map((l) => `10^${l.k} → ${l.encre.toFixed(1)} % d’encre, ${l.cols}/200 col`).join(', ')}`,
      aveugles.length === 0,
      { contrePreuve: true },
    )

    // ── n°5 : AUCUN RATIO SUR ENSEMBLE VIDE (leçon n°101). Sur un document
    // sans le trait de référence, la chasse au bord ne doit rien trouver — et
    // surtout ne pas rendre un `y` de 400 par NaN complaisant.
    await recharger(page, { query: SEMIS })
    await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
    await frame(page, 4)
    const s5 = await mesurer(page, SEUIL_M)
    j.cas(
      'contre-preuve n°5 · la chasse au bord trouve un bord sur un document SANS trait',
      `≥ ${COLS_MIN}/200 colonnes et un y fini`,
      `${s5.cols}/200 col · y ${Number.isFinite(s5.y) ? s5.y.toFixed(3) : 'NaN (bon)'} · ${s5.traits} trait(s) au document`,
      s5.cols >= COLS_MIN && Number.isFinite(s5.y),
      { contrePreuve: true },
    )

    /* ══ 10. LES ERREURS DE PAGE — un banc muet sur une exception ment ══ */

    j.cas(
      'aucune erreur de page pendant toute la campagne',
      '0 pageerror',
      erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '),
      erreurs.length === 0,
    )
  } finally {
    await fermer()
  }
})

/* ═════════════════════════════════════════════════════════════════════════════
 * LE MUR AU-DELÀ DE LA BUTÉE — la LIGNE DE BASE de T3 (constat n°23)
 * ═════════════════════════════════════════════════════════════════════════════
 *
 * ⚠️ CETTE SECTION EST ROUGE AUJOURD'HUI, ET C'EST SA RAISON D'ÊTRE. Elle mesure
 * le défaut que Reda voit et que le reste du banc ne pouvait pas atteindre. NE PAS
 * la « réparer » en desserrant ses seuils : c'est T3 (le clip au visible) qui la
 * fera passer au vert, et l'écart entre le rouge d'ici et le vert d'après EST le
 * gain de la tranche. Un desserrage rendrait la campagne invérifiable.
 *
 * POURQUOI LE RESTE DU BANC NE VOYAIT RIEN — deux angles morts, pas un :
 *
 *  1. **La butée.** `camera.plafondZoom = RATIO_MAX × maxDrawZoomDoc` : sur une
 *     planche tracée à ×1, elle vaut 10^11. Les paliers 11-12 du balayage
 *     principal mesurent donc la BORNE DU PRODUIT, pas le moteur — le mur mesuré
 *     du constat n°23 est à 10^12,5, c'est-à-dire de l'autre côté. La butée n'est
 *     pas une constante : elle SUIT le document. Le document de Reda contient de
 *     l'encre tracée en profondeur, sa butée vaut 10^15, et c'est là qu'il vit.
 *     Ici on la lève comme lui : UN trait tracé à ×10^4, loin de la scène.
 *  2. **L'instrument.** Le stage ment au-delà (§ 5b du rapport). Ici, la vérité
 *     est l'ÉCRAN — recentrage compris : recentrer sur un `y` de stage faux
 *     déplacerait la vue en croyant la corriger, et le palier suivant mesurerait
 *     une autre scène.
 */

/** Le socle profond : le zoom auquel on trace le trait qui LÈVE la butée. */
const SOCLE_ZOOM = 1e4
/** Où on va le tracer — assez loin pour ne rien poser dans la scène mesurée. */
const SOCLE_LOIN = 400000
/** Jusqu'où on plonge une fois la butée levée. */
const KMUR = 15

/** La table du mur : recentrage et verdict par l'ÉCRAN, le stage seulement noté. */
async function tableMur(page, seuil, papier, kmax) {
  const lignes = []
  const lire = async () => {
    const m = await mesurer(page, seuil)
    const e = await mesurerEcran(page, seuil, papier)
    const m2 = await mesurer(page, seuil)
    const bouge =
      Number.isFinite(m.y) && Number.isFinite(m2.y)
        ? Math.abs(m2.y - m.y)
        : Number.isFinite(m.y) !== Number.isFinite(m2.y)
          ? Infinity
          : 0
    return { ...m, yE: e.y, colsE: e.cols, sigmaE: e.sigma, plageE: e.plage, encreE: e.encre, bouge }
  }
  let m = await lire()
  if (Number.isFinite(m.yE)) {
    await panY(page, m.yE - CY)
    m = await lire()
  }
  lignes.push({ k: 0, derive: 0, ...m, d40: NaN, d1: NaN })
  for (let k = 1; k <= kmax; k++) {
    await plonger(page)
    const brut = await mesurerEcran(page, seuil, papier)
    const derive = brut.y - CY
    if (Number.isFinite(brut.y)) await panY(page, derive)
    lignes.push({ k, derive, ...(await lire()), d40: NaN, d1: NaN })
  }
  return lignes
}

if (!ANCRE_SEULE)
await jouer('ZOOM PROFOND — LE MUR AU-DELÀ DE LA BUTÉE (ligne de base de T3, constat n°23)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  try {
    /* ── 1. LEVER LA BUTÉE, comme le document de Reda la lève ──
     *
     * ⚠️ LE SOCLE SE TRACE AVANT LE TRAIT DE RÉFÉRENCE, et l'ordre n'est pas de
     * confort : `LIRE_PIXELS` lit le `drawZoom` du DERNIER trait vivant pour en
     * déduire le `ratio` de la table. Socle tracé en dernier, toute la colonne
     * `ratio` parlait de LUI (10^11 affiché au palier 10^15) — le banc aurait
     * publié une grandeur juste sur le mauvais objet, ce qui est pire qu'une
     * colonne absente. Mesuré et corrigé ici. */

    const avant = await page.evaluate(() => {
      const c = window.__encre.camera
      return { x: c.x, y: c.y, zoom: c.zoom, butee: c.buteeEffective }
    })
    await choisirOutil(page, 'pinceau')
    /**
     * ⚠️ `avant` EST LA POSE D'OUVERTURE, PAS LA POSE DE MESURE — et le
     * commentaire qui tenait cette place affirmait exactement le contraire
     * (« relevé APRÈS le pan de `PAN_AVANT` et le tracé »). Il est relevé juste
     * au-dessus, donc AVANT `panDirect(PAN_AVANT)` et avant `poserReference` :
     * la pose où le bord est dans la fenêtre vaut `avant` PUIS `PAN_AVANT`.
     *
     * La fausseté MORDAIT deux fois plus bas : les blocs 5 (contre-preuve) et 6
     * (composite) restauraient `avant` sans ré-appliquer le pan, et mesuraient
     * donc à 777 px en x et 333 px en y du trait de référence — c'est-à-dire du
     * papier. C'est `reposer()` ci-dessous, et lui seul, qui rend la pose de
     * mesure (leçon n°116 : une phrase à chiffres se re-mesure sur le code qui
     * part ; leçon n°115 : un seul écrivain plutôt que la règle recopiée).
     */
    await page.evaluate(([loin, z]) => {
      const c = window.__encre.camera
      c.x = c.tx = loin
      c.y = c.ty = loin
      c.zoom = c.tzoom = z
      c.dirty = true
    }, [SOCLE_LOIN, SOCLE_ZOOM])
    await frame(page, 6)
    await geste(cdp, [[500, 400, 0.8], [560, 420, 0.8], [620, 400, 0.8]], { type: 'pen' })
    await frame(page, 6)
    await page.evaluate((p) => {
      const c = window.__encre.camera
      c.x = c.tx = p.x
      c.y = c.ty = p.y
      c.zoom = c.tzoom = p.zoom
      c.dirty = true
    }, avant)
    await frame(page, 8)
    const apres = await page.evaluate(() => window.__encre.camera.buteeEffective)

    // ⚠️ LE PAN AVANT TRACÉ EST OBLIGATOIRE ICI AUSSI (garde adverse). Sans lui
    // le trait tombe à `local ≈ 0` — le CAS CHANCEUX, qui vaut UNE DÉCADE
    // d'enveloppe en trop (cf. `PAN_AVANT`). La ligne de base que T3 doit
    // franchir serait alors posée sur l'ancre la plus favorable, et T3 pourrait
    // verdir ici en laissant la vraie scène rouge.
    await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
    await frame(page, 3)
    await poserReference(page, cdp)

    /** REVENIR À LA POSE DE MESURE — `avant`, PUIS le pan de `PAN_AVANT`. Le pan
     * est exact à tout zoom (`panDirect` fait `_tx += dx/_tz` et on restaure le
     * même `zoom`), et c'est le même idiome que `capturerPaliers`. */
    const reposer = async () => {
      await page.evaluate((p) => {
        const c = window.__encre.camera
        c.x = c.tx = p.x
        c.y = c.ty = p.y
        c.zoom = c.tzoom = p.zoom
        c.dirty = true
      }, avant)
      await frame(page, 8)
      await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
      await frame(page, 6)
    }

    const ancM = await ancrage(page)
    j.cas(
      'prémisse · le trait du MUR n’est PAS sur l’ancre de sa cellule',
      `|localY| ≥ 100 unités locales (pan avant tracé de ${PAN_AVANT[1]} px)`,
      ancM === null ? 'aucun trait' : `localY ${ancM.localY} · cellule ${ancM.cellule?.clef} · drawZoom ${ancM.drawZoom}`,
      ancM !== null && ancM.localY !== null && Math.abs(ancM.localY) >= 100,
    )
    const et = await etalonner(page)
    const SEUIL = et.max / 2
    j.note(`étalon : papier ${JSON.stringify(et.papier)} · distance max ${et.max} · seuil ${SEUIL}`)
    /** ⚠️ LA GARDE QUI MANQUAIT — un étalon qui ne voit QUE du papier rend
     * `max 0`, donc `SEUIL = 0`, et `dist >= 0` est vrai partout : tout pixel
     * devient « encre », le taux monte à 100 % et plus aucun bord n'est
     * détectable. Les deux instruments de la section en dépendent, et rien ne
     * criait (leçon n°101 : un banc prouve que son échantillon EXISTE avant de
     * le comparer à un seuil). C'est la garde qui aurait nommé le défaut de pose
     * du bloc 6 au lieu de laisser publier « le composite a perdu l'encre ». */
    j.cas(
      'prémisse · l’ÉTALON trouve de l’encre dans la fenêtre',
      'distance max au papier > 0 — un étalon mort poserait SEUIL = 0, donc « 100 % d’encre » et aucun bord mesurable pour toute la section',
      `max ${et.max} · seuil ${SEUIL} · plateau ${et.plateau} %`,
      et.max > 0,
    )
    j.cas(
      'prémisse · la butée du document est LEVÉE par un trait tracé en profondeur',
      `butée ≥ 10^${KMUR} après un trait posé à ×${SOCLE_ZOOM.toExponential(0)} (elle valait ${avant.butee.toExponential(1)})`,
      `butée ${apres.toExponential(2)} · plancher exigé ${Math.pow(10, KMUR).toExponential(2)}`,
      apres >= Math.pow(10, KMUR),
    )

    /* ── 2. LA TABLE, jusqu'au fond ── */

    const mur = await tableMur(page, SEUIL, et.papier, KMUR)
    imprimer(j, `MUR (butée levée, vérité = ÉCRAN)`, mur)

    // ⚠️ LE PALIER LE PLUS PROFOND EST-IL SEULEMENT ATTEIGNABLE ? (garde adverse)
    // `buteeEffective = min(RATIO_MAX × maxDrawZoom, MAX_ZOOM)` avec MAX_ZOOM =
    // 1e15 : un socle à ×10^4 pose la butée EXACTEMENT sur 10^15. Le jour où le
    // semis, un thème ou `MAX_ZOOM` déplacent ça, les derniers paliers
    // deviennent des doublons écrêtés SILENCIEUX — et les deux verdicts du MUR
    // seraient définitivement inatteignables, donc impossibles à verdir par T3.
    // Le `ratio` est lu dans le document, pas supposé.
    const ratioFond = mur[mur.length - 1]?.ratio
    j.cas(
      'prémisse · le palier le plus profond est réellement ATTEINT, pas écrêté',
      `ratio ≥ 0,9 × 10^${KMUR} au dernier palier (sinon la butée écrête et le verdict est inatteignable)`,
      `ratio au fond ${Number.isFinite(ratioFond) ? ratioFond.toExponential(2) : '—'} · exigé ≥ ${(0.9 * Math.pow(10, KMUR)).toExponential(2)}`,
      Number.isFinite(ratioFond) && ratioFond >= 0.9 * Math.pow(10, KMUR),
    )

    const aChevalDepart = mur[0]
    j.cas(
      'prémisse · au départ, la fenêtre est À CHEVAL sur le bord (à l’ÉCRAN)',
      `taux d’encre d’écran dans [${ENCRE_A_CHEVAL[0]} ; ${ENCRE_A_CHEVAL[1]}] %, ≥ ${COLS_MIN}/200 colonnes, plage ≥ ${PLAGE_MIN} px`,
      `encre ${aChevalDepart.encreE.toFixed(1)} % · ${aChevalDepart.colsE}/200 col · plage ${aChevalDepart.plageE} px`,
      aChevalDepart.colsE >= COLS_MIN &&
        aChevalDepart.plageE >= PLAGE_MIN &&
        aChevalDepart.encreE >= ENCRE_A_CHEVAL[0] &&
        aChevalDepart.encreE <= ENCRE_A_CHEVAL[1],
    )

    /* ── 3. LES DEUX VERDICTS — rouges aujourd'hui, c'est la ligne de base ── */

    // ⚠️ `plageE` ENTRE DANS LES DEUX PRÉDICATS (garde adverse) : sans elle, une
    // bande de 2 px qui traverse la fenêtre suffirait à déclarer la structure
    // tenue jusqu'à 10^15. C'est la garde que `casPlage` applique déjà au stage,
    // et elle manquait à l'écran — sur les deux seuls verdicts de la section.
    const tientBordE = (l) =>
      l.colsE >= COLS_MIN && l.plageE >= PLAGE_MIN && Math.abs(l.yE - CY) <= POS_TOL && l.sigmaE <= SIGMA_MAX
    const tientStructureE = (l) => l.colsE >= COLS_MIN && l.plageE >= PLAGE_MIN
    const envBordE = enveloppe(mur, tientBordE)
    const envStructE = enveloppe(mur, tientStructureE)
    j.note(
      `enveloppes ÉCRAN, butée levée : bord 10^${envBordE} · structure 10^${envStructE}` +
      ` — c'est LA LIGNE DE BASE que T3 doit repousser (constat n°23 : mur mesuré ~10^12,5 sur trait de 660 px)`,
    )

    j.cas(
      'MUR · l’encre EXISTE encore à tout palier jusqu’à la butée du document',
      `≥ ${COLS_MIN}/200 colonnes d’écran à chaque palier jusqu’à 10^${KMUR}`,
      `structure perdue après 10^${envStructE} · paliers muets : ${mur.filter((l) => l.colsE < COLS_MIN).map((l) => `10^${l.k}`).join(', ') || 'aucun'}`,
      envStructE >= KMUR,
    )
    j.cas(
      'MUR · le bord revient à sa place à tout palier jusqu’à la butée du document',
      `|y−CY| ≤ ${POS_TOL} px et σ ≤ ${SIGMA_MAX} px à l’ÉCRAN, jusqu’à 10^${KMUR}`,
      `bord tenu jusqu’à 10^${envBordE}`,
      envBordE >= KMUR,
    )

    /* ── 4. L'INSTRUMENT : la divergence, MESURÉE et non supposée ── */

    /**
     * ⚠️ LA DIVERGENCE NE SE MESURE PAS SUR LE BORD — première version écrite,
     * mesurée, jetée. Elle exigeait `cols ≥ 198` d'un côté au moins pour
     * comparer les `y` : au-delà du mur AUCUN des deux n'atteint 198, donc rien
     * n'était comparable et le cas concluait « aucune divergence » en regardant
     * une table qui en montre deux. Le bon signal est celui que la table donne
     * en clair — la PRÉSENCE d'encre et son taux : à 10^11 le stage annonce
     * 18,8 % là où l'écran est à 0,0 %, et au palier suivant ils ÉCHANGENT.
     */
    const desaccord = (l) =>
      l.cols > 0 !== l.colsE > 0 ||
      Math.abs((l.encre || 0) - (l.encreE || 0)) > 5 ||
      (l.cols >= COLS_MIN && l.colsE >= COLS_MIN && !(Math.abs(l.yE - l.y) <= ACCORD_TOL))
    const divergents = mur.filter((l) => l.k > K_ACCORD && desaccord(l))
    j.cas(
      "instrument · au-delà de la butée d'un document plat, le STAGE et l'ÉCRAN divergent (À RELIRE APRÈS T3 : s'il tombe, c'est que l'extract est redevenu fidèle — PAS une régression)",
      'au moins un palier profond où les deux instruments ne disent pas la même chose (§ 5b du constat n°23)',
      divergents.length === 0
        ? 'aucune divergence — l’extract est redevenu fidèle, la doctrine du § 5b est à revoir'
        : `${divergents.length} palier(s) : ` +
          divergents
            .map((l) => `10^${l.k} stage ${l.cols}/200 à ${l.encre.toFixed(1)} % vs écran ${l.colsE}/200 à ${l.encreE.toFixed(1)} %`)
            .join(' · '),
      divergents.length > 0,
    )

    /* ── 5. LA CONTRE-PREUVE — l'instrument d'ÉCRAN sait-il seulement échouer ? ──
     *
     * ⚠️ ELLE SE JOUE EN MONO-CALQUE, AVANT que le composite soit allumé, et
     * elle est PRÉCÉDÉE d'une prémisse de vivacité. Les deux corrections
     * viennent de la garde adverse, et elles tiennent au même piège : le verdict
     * `cols ≥ 198 && |y−CY| ≤ 1` est FAUX quand l'instrument ne voit rien du
     * tout — donc le harnais écrivait « TOMBE (bon) » pour un instrument MORT.
     * Jouée après l'ajout des calques, elle tombait dans le régime dont le § 6
     * dit qu'il perd toute l'encre : l'unique preuve de vivacité de la section
     * était satisfaite par une image vide.
     */

    await reposer()
    const recale = await mesurerEcran(page, SEUIL, et.papier)
    if (Number.isFinite(recale.y)) await panY(page, recale.y - CY)
    const vivant = await mesurerEcran(page, SEUIL, et.papier)
    j.cas(
      "prémisse · l'instrument d'ÉCRAN VOIT le bord avant qu'on le sabote",
      `≥ ${COLS_MIN}/200 colonnes, plage ≥ ${PLAGE_MIN} px et bord à ${CY} ± ${POS_TOL} px`,
      `y−CY ${Number.isFinite(vivant.y) ? (vivant.y - CY).toFixed(3) : '—'} px · ${vivant.cols}/200 col · plage ${vivant.plage} px`,
      vivant.cols >= COLS_MIN && vivant.plage >= PLAGE_MIN && Math.abs(vivant.y - CY) <= POS_TOL,
    )
    await panY(page, 2)
    const sabote = await mesurerEcran(page, SEUIL, et.papier)
    j.cas(
      "contre-preuve · un déplacement RÉEL de 2 px passerait pour « à sa place » à l'ÉCRAN",
      `bord à ${CY} ± ${POS_TOL} px après un pan volontaire de 2 px`,
      `y−CY ${Number.isFinite(sabote.y) ? (sabote.y - CY).toFixed(3) : '—'} px · ${sabote.cols}/200 col`,
      sabote.cols >= COLS_MIN && Math.abs(sabote.y - CY) <= POS_TOL,
      { contrePreuve: true },
    )

    /* ── 6. LE MÊME MUR, PAR LE CHEMIN COMPOSITE ──
     *
     * ═══════════════════════════════════════════════════════════════════════
     * ⚠️ L'ACCUSATION PORTÉE ICI CONTRE LE COMPOSITEUR ÉTAIT FAUSSE, ET C'EST
     * CE BLOC QUI LA FABRIQUAIT. À lire avant de citer quoi que ce soit du § 6
     * du constat n°23.
     * ═══════════════════════════════════════════════════════════════════════
     *
     * Ce bloc restaurait `avant` SANS ré-appliquer `PAN_AVANT` (cf. `reposer()`
     * et le commentaire de la pose, plus haut) : la fenêtre de mesure tombait à
     * 777 px en x et 333 px en y du trait de référence, c'est-à-dire sur du
     * PAPIER. L'étalon n'y trouvait donc aucune encre, rendait `max 0` donc
     * `seuil 0`, et `dist >= 0` étant vrai partout, la table entière se lisait
     * « 100 % d'encre, 0 colonne, aucun bord ». La section en concluait que le
     * chemin composite avait perdu l'encre — et le dossier de campagne l'a
     * publié.
     *
     * LES DEUX COLONNES, MESURÉES (le « avant » est reproductible : il suffit
     * de retirer les deux lignes de pan de `reposer()`, ce qui rend au chiffre
     * près la ligne de base publiée) :
     *
     *                                   AVANT (pose fausse) │ APRÈS (fb9c1a4)
     *   étalon composite      max 0 · seuil 0 · plateau 100 % │ max 219 · seuil 109,5 · plateau 13 %
     *   fenêtre à cheval      encre 100,0 % · 0/200 col       │ encre 13,3 % · 200/200 col · plage 53 px
     *   colonnes 10^0→10^15   0/200 partout                   │ 200/200 partout
     *   enveloppe composite   bord 10^-1 · structure 10^-1    │ bord 10^13 · structure 10^15
     *   enveloppe directe     bord 10^13 · structure 10^15    │ bord 10^13 · structure 10^15
     *   accord stage/écran    (non mesurable)                 │ 12 paliers jugés · écart max 0,0000 px
     *
     * CE QUE ÇA VEUT DIRE : le chemin composite est **exactement** le chemin
     * direct, à toutes les décades et au centième de pixel. Il ne perd rien.
     *
     * Le cas de verdict reste KO, et il faut savoir pourquoi pour ne pas
     * ré-accuser : son prédicat exige `bord ≥ 10^15`, or NI le composite NI le
     * direct ne tiennent le bord au-delà de 10^13 (résidu +5,332 px à 10^14).
     * C'est le rouge de « MUR · le bord revient à sa place », compté une
     * seconde fois — un défaut du zoom profond, pas du compositeur.
     *
     * On ne redessine rien — on ajoute deux calques VIDES à la même scène. C'est
     * `scenes.length > 1` qui bascule `syncMode()` en composite, donc la seule
     * variable qui change entre les deux tables est le CHEMIN DE RENDU. Un banc
     * qui aurait retracé aurait changé deux choses à la fois.
     */

    await reposer()
    await page.evaluate(() => {
      window.__encre.layerHooks.onAdd()
      window.__encre.layerHooks.onAdd()
    })
    await frame(page, 8)
    const enCompo = await page.evaluate(() => {
      const st = window.__encre.state()
      return { composite: st.composite, calques: st.calques.length }
    })
    j.cas(
      'prémisse · deux calques de plus font bien basculer le rendu en COMPOSITE',
      'state().composite vrai et 3 calques — sans quoi la table qui suit mesurerait le chemin direct une seconde fois',
      `composite ${enCompo.composite} · ${enCompo.calques} calque(s)`,
      enCompo.composite === true && enCompo.calques === 3,
    )

    // ⚠️ RE-ÉTALONNAGE (garde adverse) : `compose()` écrit le papier en OPAQUE,
    // le contraste n'est plus celui du mono-calque. Réutiliser le seuil du direct
    // aurait fait dépendre les deux chiffres du cas d'un étalon mal calibré au
    // lieu du chemin de rendu — la seule variable qu'on veut faire bouger.
    const etM2 = await etalonner(page)
    j.note(`étalon composite : papier ${JSON.stringify(etM2.papier)} · max ${etM2.max} · seuil ${etM2.max / 2}`)
    /** Même garde qu'au direct, et pour la même raison : c'est ICI qu'un étalon
     * mort a fait publier « le chemin composite a perdu toute l'encre » alors que
     * la fenêtre regardait à 333 px du trait. */
    j.cas(
      'prémisse · l’ÉTALON COMPOSITE trouve de l’encre dans la fenêtre',
      'distance max au papier > 0 après `compose()` — sinon SEUIL = 0 et la table composite qui suit ne mesure plus rien',
      `max ${etM2.max} · seuil ${etM2.max / 2} · plateau ${etM2.plateau} %`,
      etM2.max > 0,
    )
    const murC = await tableMur(page, etM2.max / 2, etM2.papier, KMUR)
    imprimer(j, 'MUR COMPOSITE (butée levée, vérité = ÉCRAN)', murC)
    j.cas(
      'prémisse · au départ du MUR composite, la fenêtre est À CHEVAL sur le bord',
      `taux d'encre d'écran dans [${ENCRE_A_CHEVAL[0]} ; ${ENCRE_A_CHEVAL[1]}] %, ≥ ${COLS_MIN}/200 colonnes, plage ≥ ${PLAGE_MIN} px`,
      `encre ${murC[0].encreE.toFixed(1)} % · ${murC[0].colsE}/200 col · plage ${murC[0].plageE} px`,
      murC[0].colsE >= COLS_MIN &&
        murC[0].plageE >= PLAGE_MIN &&
        murC[0].encreE >= ENCRE_A_CHEVAL[0] &&
        murC[0].encreE <= ENCRE_A_CHEVAL[1],
    )
    casAccord(j, 'mur composite', murC)
    const envBordC = enveloppe(murC, tientBordE)
    const envStructC = enveloppe(murC, tientStructureE)
    j.note(
      `enveloppes ÉCRAN composite : bord 10^${envBordC} · structure 10^${envStructC}` +
      ` (direct : bord 10^${envBordE} · structure 10^${envStructE})`,
    )
    /**
     * ⚠️ TITRE RÉÉCRIT SUR SON PRÉDICAT, ET LA COMPARAISON AJOUTÉE POUR DE BON.
     * Il promettait « aussi loin que le direct… jamais moins loin » alors que le
     * prédicat n'exigeait que deux BORNES ABSOLUES et ne regardait jamais le
     * direct : c'est ce titre-là qui a permis de lire « composite 10^-1 contre
     * direct 10^13 » comme un effondrement du compositeur (leçon n°109 — un
     * titre qui promet plus que son assertion est pire qu'un cas absent). Les
     * deux conjonctions sont maintenant asserties, et celle qui manquait est
     * précisément le FALSIFIABLE de l'accusation : si le composite tenait moins
     * loin que le direct, ce cas le dirait au lieu de le laisser déduire.
     */
    j.cas(
      'MUR · par le chemin COMPOSITE, structure et bord tiennent jusqu’à la butée — et jamais moins loin que le direct',
      `structure ET bord jusqu’à 10^${KMUR} (bornes absolues), ET enveloppes composites ≥ enveloppes directes (la comparaison, assertée et non plus seulement imprimée)`,
      `composite : bord 10^${envBordC}, structure 10^${envStructC} — direct : bord 10^${envBordE}, structure 10^${envStructE}`,
      envBordC >= KMUR && envStructC >= KMUR && envBordC >= envBordE && envStructC >= envStructE,
    )

    j.cas(
      'aucune erreur de page pendant la section du mur',
      '0 pageerror',
      erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '),
      erreurs.length === 0,
    )
  } finally {
    await fermer()
  }
})

/* ══════════════════════════════════════════════════════════════════════════
 * T3 — LE CLIP AU VISIBLE (constat n°23)
 *
 * Les sections qui suivent NE TOUCHENT PAS à celle du MUR ci-dessus, et c'est
 * délibéré : elle porte la LIGNE DE BASE rouge, et un rouge qui doit devenir
 * vert ne se juge que si son code n'a pas bougé entre les deux exécutions.
 * Tout ce qui est propre à T3 est ici, en aval.
 * ══════════════════════════════════════════════════════════════════════════ */

/**
 * LA SCÈNE DU MUR, montée à l'identique dans chaque régime (armé, désarmé,
 * balayage de `M`) — copie DÉLIBÉRÉE du montage de la section du mur, pour la
 * raison qu'on vient de dire : la section d'origine ne doit pas changer.
 *
 * Elle rend l'étalon avec la scène, parce que les deux ne se séparent pas : un
 * seuil d'encre calculé sur une AUTRE pose ne mesure plus le même noir.
 */
async function monterSceneMur(page, cdp) {
  const avant = await page.evaluate(() => {
    const c = window.__encre.camera
    return { x: c.x, y: c.y, zoom: c.zoom, butee: c.buteeEffective }
  })
  await choisirOutil(page, 'pinceau')
  await page.evaluate(([loin, z]) => {
    const c = window.__encre.camera
    c.x = c.tx = loin
    c.y = c.ty = loin
    c.zoom = c.tzoom = z
    c.dirty = true
  }, [SOCLE_LOIN, SOCLE_ZOOM])
  await frame(page, 6)
  await geste(cdp, [[500, 400, 0.8], [560, 420, 0.8], [620, 400, 0.8]], { type: 'pen' })
  await frame(page, 6)
  await page.evaluate((p) => {
    const c = window.__encre.camera
    c.x = c.tx = p.x
    c.y = c.ty = p.y
    c.zoom = c.tzoom = p.zoom
    c.dirty = true
  }, avant)
  await frame(page, 8)
  const butee = await page.evaluate(() => window.__encre.camera.buteeEffective)
  await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
  await frame(page, 3)
  await poserReference(page, cdp)
  const et = await etalonner(page)
  return { avant, butee, et, seuil: et.max / 2 }
}

/** La sonde du ré-ancrage, à plat — un seul aller-retour par relevé. */
const lireReancrage = (page) => page.evaluate(() => window.__encre.reancrage())

/**
 * CE QUE LE RÉGIME DÉSARMÉ A MESURÉ — écrit par la section « contre-preuve »,
 * lu par la section « armé ». Deux sections plutôt qu'une parce que le régime se
 * choisit à l'OUVERTURE de la page (`?fenetre=0`) et que la scène du mur se
 * TRACE : la rejouer est le seul moyen honnête de changer une seule variable.
 */
/** Les paliers dont on garde une IMAGE et un quantum de pan — ceux du constat
 * n°23 : le mur mesuré (10^11), le repère de Reda (10^14,6 ≈ 10^14), et les deux
 * bornes qui l'encadrent. */
const PALIERS_IMAGE = [11, 13, 14, 15]
/** Tolérance sur le quantum de pan, en px : 1 px commandé doit déplacer le bord
 * de 1 px. Large (0,6 px) parce que l'instrument sous-pixel a sa propre
 * résolution et que le recentrage a un pas — ce qu'on attrape ici est un
 * quantum qui EXPLOSE (11 px mesurés au constat n°23), pas un dixième. */
const QUANTUM_TOL = 0.6
/** Le dernier palier où le pan répond encore au pixel — MESURÉ (10^13 : 0,50 px
 * pour 1 px commandé ; 10^14 : 5,83 px ; 10^15 : 0,00 px, l'encre est figée),
 * pas décrété. Il borne ce que T3 achète et ouvre la réserve qui suit. */
const QUANTUM_TENU = 13

const sansClip = { envBord: null, envStruct: null, pireEtendue: null, source: null, triangles: null, paliers: null }

if (!ANCRE_SEULE)
await jouer('T3 · CONTRE-PREUVE — le clip DÉSARMÉ (`?fenetre=0`) doit RETOMBER au mur', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: `${SEMIS}&fenetre=0`, w: W, h: H })
  try {
    const { et, seuil, avant: avantMur } = await monterSceneMur(page, cdp)
    const r0 = await lireReancrage(page)
    j.cas(
      'prémisse · le clip est bien DÉSARMÉ et la loupe, elle, reste ARMÉE',
      'fenetreArmee faux, precision.armee vrai — sinon la contre-preuve mesurerait deux changements à la fois',
      `fenetreArmee ${r0.fenetreArmee} · loupe armée ${r0.precision.armee} · M ${r0.fenetreM}`,
      r0.fenetreArmee === false && r0.precision.armee === true,
    )
    const mur = await tableMur(page, seuil, et.papier, KMUR)
    imprimer(j, 'MUR · CLIP DÉSARMÉ', mur)
    const tientBordE = (l) =>
      l.colsE >= COLS_MIN && l.plageE >= PLAGE_MIN && Math.abs(l.yE - CY) <= POS_TOL && l.sigmaE <= SIGMA_MAX
    const tientStructureE = (l) => l.colsE >= COLS_MIN && l.plageE >= PLAGE_MIN
    sansClip.envBord = enveloppe(mur, tientBordE)
    sansClip.envStruct = enveloppe(mur, tientStructureE)
    const p = (await lireReancrage(page)).precision
    sansClip.pireEtendue = p.pireEtendue
    sansClip.source = p.source
    sansClip.triangles = (await lireReancrage(page)).triangles
    j.note(
      `sans clip : bord 10^${sansClip.envBord} · structure 10^${sansClip.envStruct} · ` +
        `pireEtendue ${p.pireEtendue.toExponential(2)} px écran · source ${p.source} · ` +
        `triangles tenus ${sansClip.triangles}`,
    )
    j.cas(
      'contre-preuve · sans le clip, le ré-ancrage seul N’ACHÈTE PAS la profondeur',
      `structure ou bord perdus AVANT 10^${KMUR} — c’est le mur du constat n°23, et il doit être là`,
      `bord 10^${sansClip.envBord} · structure 10^${sansClip.envStruct}`,
      sansClip.envStruct >= KMUR && sansClip.envBord >= KMUR,
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve · sans le clip, la sonde accuse l’ÉTENDUE (et pas l’ancre)',
      'pireEtendue ≥ 1e15 px écran et source « etendue » — la grandeur dont le constat n°23 a mesuré la loi',
      `pireEtendue ${p.pireEtendue.toExponential(2)} px · pireA ${p.pireA.toExponential(2)} px · source ${p.source}`,
      p.source === 'etendue' && p.pireEtendue >= 1e15,
    )
    sansClip.paliers = await capturerPaliers(page, cdp, seuil, et.papier, avantMur, 'c23-t3-SANS', PALIERS_IMAGE)
    for (const r of sansClip.paliers) {
      j.note(
        `image SANS clip 10^${r.k} : ${r.cols}/200 col · plage ${r.plage} px · encre ${r.encre.toFixed(1)} % · ` +
          `quantum de pan ${Number.isFinite(r.quantum) ? r.quantum.toFixed(2) : '—'} px pour 1 px commandé · ${r.chemin}`,
      )
    }
    j.cas(
      'aucune erreur de page (clip désarmé)',
      '0 pageerror',
      erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '),
      erreurs.length === 0,
    )
  } finally {
    await fermer()
  }
})

if (!ANCRE_SEULE)
await jouer('T3 · LE CLIP ARMÉ — l’encre au fond du zoom, l’étendue bornée, la fenêtre qui ne bat pas', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })
  try {
    const { et, seuil, avant: avantMur } = await monterSceneMur(page, cdp)
    const r0 = await lireReancrage(page)
    j.cas(
      'prémisse · le clip est ARMÉ, à la fenêtre du dossier',
      `fenetreArmee vrai et M = 16 écrans (${'`?fenetreM=`'} le remplace)`,
      `fenetreArmee ${r0.fenetreArmee} · M ${r0.fenetreM}`,
      r0.fenetreArmee === true && r0.fenetreM === 16,
    )

    const mur = await tableMur(page, seuil, et.papier, KMUR)
    imprimer(j, 'MUR · CLIP ARMÉ', mur)
    casAccord(j, 'mur clippé', mur)
    const tientBordE = (l) =>
      l.colsE >= COLS_MIN && l.plageE >= PLAGE_MIN && Math.abs(l.yE - CY) <= POS_TOL && l.sigmaE <= SIGMA_MAX
    const tientStructureE = (l) => l.colsE >= COLS_MIN && l.plageE >= PLAGE_MIN
    const envBord = enveloppe(mur, tientBordE)
    const envStruct = enveloppe(mur, tientStructureE)
    j.note(
      `avec clip : bord 10^${envBord} · structure 10^${envStruct}` +
        (sansClip.envBord === null
          ? ' (régime désarmé non joué)'
          : ` — sans clip : bord 10^${sansClip.envBord} · structure 10^${sansClip.envStruct}`),
    )
    j.cas(
      'T3 · L’ENCRE EXISTE à tout palier jusqu’à la butée du document',
      `≥ ${COLS_MIN}/200 colonnes d’écran et plage ≥ ${PLAGE_MIN} px à chaque palier jusqu’à 10^${KMUR}`,
      `structure tenue jusqu’à 10^${envStruct} · paliers muets : ${mur.filter((l) => l.colsE < COLS_MIN).map((l) => `10^${l.k}`).join(', ') || 'aucun'}`,
      envStruct >= KMUR,
    )
    j.cas(
      'T3 · le bord revient à sa place à tout palier jusqu’à la butée du document',
      `|y−CY| ≤ ${POS_TOL} px et σ ≤ ${SIGMA_MAX} px à l’ÉCRAN, jusqu’à 10^${KMUR}`,
      `bord tenu jusqu’à 10^${envBord}`,
      envBord >= KMUR,
    )
    j.cas(
      'T3 · le GAIN est attribué au clip, pas au reste du moteur',
      'l’enveloppe de structure du régime ARMÉ dépasse STRICTEMENT celle du régime désarmé (même arbre, même scène, une seule variable)',
      sansClip.envStruct === null
        ? 'régime désarmé non joué — attribution impossible'
        : `armé 10^${envStruct} contre désarmé 10^${sansClip.envStruct}`,
      sansClip.envStruct !== null && envStruct > sansClip.envStruct,
    )

    /* ── L'ÉTENDUE PUBLIÉE SUIT-ELLE LE CLIP ? — le falsifiable du § 6 ──
     *
     * Si le mur bougeait sans que l'étendue bouge, la loi du constat n°23 serait
     * fausse et toute la conception avec elle. Les deux chiffres sont donc lus
     * dans la MÊME pose, et le rapport est publié. */
    const p = (await lireReancrage(page)).precision
    const rap = sansClip.pireEtendue === null || p.pireEtendue <= 0 ? NaN : sansClip.pireEtendue / p.pireEtendue
    j.cas(
      'T3 · la sonde MESURE l’étendue clippée, et elle chute d’au moins trois ordres',
      'pireEtendue ≤ 1e12 px écran (une fenêtre de 16 écrans en vaut ~1e4) et rapport désarmé/armé ≥ 1e3',
      `armé ${p.pireEtendue.toExponential(2)} px · désarmé ${sansClip.pireEtendue === null ? '—' : sansClip.pireEtendue.toExponential(2)} px · ` +
        `rapport ${Number.isFinite(rap) ? rap.toExponential(1) : '—'} · source ${p.source}`,
      p.pireEtendue > 0 && p.pireEtendue <= 1e12 && Number.isFinite(rap) && rap >= 1e3,
    )

    /* ── LE PAN : combien de re-tessellations, et lesquelles ── */
    const av = await lireReancrage(page)
    const ECRANS = 20
    const FRAMES_PAR_ECRAN = 3
    await page.evaluate(() => window.__encre.perf())
    for (let i = 0; i < ECRANS; i++) {
      await page.evaluate((w) => window.__encre.camera.panDirect(w, 0), W)
      await frame(page, FRAMES_PAR_ECRAN)
    }
    const perfPan = await page.evaluate(() => window.__encre.perf())
    const ap = await lireReancrage(page)
    const framesPan = ECRANS * FRAMES_PAR_ECRAN
    const coutPan = pireFrame(perfPan)
    j.note(
      `coût du pan au fond du zoom : ${JSON.stringify(perfPan)} → pire frame ENCADRÉ ` +
        `[${coutPan.plancher.toFixed(3)} ; ${coutPan.majorant.toFixed(3)}] ms sur ${framesPan} frames ` +
        `(cf. \`pireFrame\` — la division par ${framesPan} qui tenait cette place rendait un nombre sans unité)`,
    )
    j.cas(
      'T3 · le pan qui re-tessèle tient DANS le budget de frame',
      `MAJORANT du pire frame ≤ ${COUT_PLAFOND_MS} ms pendant un pan de ${ECRANS} écrans au fond du zoom ` +
        `(budget 120 Hz = 8,33 ms ; ${COUT_PLAFOND_MS} ms est le plafond de RÉFÉRENCE du §4.5, pas le budget de frame)`,
      coutPan.garde ??
        `pire frame ≤ ${coutPan.majorant.toFixed(3)} ms (plancher atteint ${coutPan.plancher.toFixed(3)} ms) · ` +
          `${(ap.retess - av.retess)} re-tessellation(s) dans la fenêtre de mesure`,
      coutPan.garde === null && coutPan.majorant <= COUT_PLAFOND_MS,
    )
    const dAncre = ap.retess - av.retess
    const dFen = ap.retessFenetre - av.retessFenetre
    j.note(
      `pan de ${ECRANS} écrans au fond du zoom : ${dAncre} re-tess d’ANCRE (${(dAncre / ECRANS).toFixed(2)}/écran), ` +
        `${dFen} re-tess de FENÊTRE · loupes actives ${ap.actifs} · triangles ${ap.triangles}`,
    )
    j.cas(
      'T3 · la FENÊTRE ne déclenche JAMAIS de re-tessellation — c’est l’ancre qui bouge la première',
      'retessFenetre = 0 sur un pan de 20 écrans (la garde de couverture existe pour DÉNONCER le raisonnement, pas pour travailler)',
      `retessFenetre +${dFen} · retessAncre +${dAncre} sur ${ECRANS} écrans`,
      dFen === 0,
    )
    j.cas(
      'T3 · le pan ne re-tessèle pas PAR FRAME',
      'moins d’une re-tessellation par écran de pan et par loupe — le budget que le LOD paie déjà',
      `${(dAncre / ECRANS).toFixed(2)} re-tess par écran, ${ap.actifs} loupe(s) active(s)`,
      dAncre <= ECRANS * Math.max(1, ap.actifs),
    )
    /**
     * ⚠️ LE RETOUR EST LA MOITIÉ QUI COMPTE. Un clip qui « tient » parce qu'il a
     * cessé de suivre la caméra tiendrait aussi bien avec une géométrie figée :
     * c'est en REVENANT au point de départ, après 20 écrans d'aller, qu'on
     * demande à la fenêtre d'avoir bougé ET d'avoir raison. Sans ce retour, le
     * cas du pan ne prouve que l'absence de battement, jamais la justesse.
     */
    for (let i = 0; i < ECRANS; i++) {
      await page.evaluate((w) => window.__encre.camera.panDirect(-w, 0), W)
      await frame(page, 3)
    }
    await frame(page, 6)
    const retour = await mesurerEcran(page, seuil, et.papier)
    j.cas(
      'T3 · l’encre est toujours là APRÈS un aller-retour de 20 écrans',
      `≥ ${COLS_MIN}/200 colonnes, plage ≥ ${PLAGE_MIN} px et bord à ${CY} ± ${POS_TOL} px, au fond du zoom`,
      `${retour.cols}/200 col · plage ${retour.plage} px · y−CY ${Number.isFinite(retour.y) ? (retour.y - CY).toFixed(3) : '—'} px`,
      retour.cols >= COLS_MIN && retour.plage >= PLAGE_MIN && Math.abs(retour.y - CY) <= POS_TOL,
    )

    /**
     * ⚠️ ═══ CE QUI N'EST **PAS** ICI, ET POURQUOI — la garde de `videZoom` ═══
     *
     * Un cas de DÉZOOM a été écrit ici, puis RETIRÉ après mesure. Il mesurait la
     * pente de `vides` à pose figée après chaque dézoom, et il était **vert par
     * construction** : caméra immobile ⇒ rien n'est remis en file ⇒ pente nulle
     * quel que soit l'état du code. La garde adverse l'a saboté (datation
     * retirée, compteur gardé) et il est resté vert — il ne dénonçait rien.
     *
     * Le re-viser ne l'aurait pas sauvé : dans l'état qui atteint vraiment le
     * chemin (un trait en V, `triangles 0 · vides 8`), les arbres AVEC et SANS
     * la datation rendent des chiffres **identiques**. Il n'y a pas de défaut à
     * discriminer, donc pas de cas capable de le faire.
     *
     * D'où l'absence, ASSUMÉE ET NOMMÉE plutôt que comblée par un cas qui
     * passerait toujours : la ligne de `mountStroke` est un invariant explicite
     * sans couverture de banc. Sonde, protocole et résultat négatif :
     * `scratchpad/sonde-vides-garde.mjs` (elle porte le socle obligatoire et la
     * prémisse `triangles === 0`, les deux parties réutilisables).
     *
     * Ce qui SUIT est en revanche une vraie garde, et de portée modeste : le
     * compteur existe et est un nombre. S'il disparaît, ce cas rougit.
     */
    const sondeVides = await lireReancrage(page)
    j.cas(
      'sonde · le compteur `vides` du clip est publié',
      'typeof reancrage().vides === "number" — le témoin par lequel le comportement des géométries vides se mesure',
      `vides ${typeof sondeVides.vides === 'number' ? sondeVides.vides : `ABSENT (${typeof sondeVides.vides})`}`,
      typeof sondeVides.vides === 'number',
    )

    const avecPaliers = await capturerPaliers(page, cdp, seuil, et.papier, avantMur, 'c23-t3-AVEC', PALIERS_IMAGE)
    for (const r of avecPaliers) {
      j.note(
        `image AVEC clip 10^${r.k} : ${r.cols}/200 col · plage ${r.plage} px · encre ${r.encre.toFixed(1)} % · ` +
          `quantum de pan ${Number.isFinite(r.quantum) ? r.quantum.toFixed(2) : '—'} px pour 1 px commandé · ${r.chemin}`,
      )
    }
    /**
     * ⚠️ LE QUANTUM DE PAN EST LA SEULE GRANDEUR DE CETTE SECTION QUE REDA SENT
     * DANS SA MAIN (sonde B de `docs/zoom-profond.md`) : « 1 px commandé, combien
     * de px bougés ». Une encre PRÉSENTE mais qui saute par bonds de dix pixels
     * quand on pousse d'un, ce n'est pas un zoom profond utilisable. C'est aussi
     * le seul chiffre qui rende compte du résidu du bord à 10^14 : s'il est là,
     * il est là AUSSI dans le quantum, et le défaut a un nom au lieu d'un palier.
     */
    const bon = (r) => Number.isFinite(r.quantum) && Math.abs(r.quantum - 1) <= QUANTUM_TOL
    const lignesQ =
      avecPaliers.map((r) => `10^${r.k} → ${Number.isFinite(r.quantum) ? r.quantum.toFixed(2) : '—'} px`).join(' · ') +
      (sansClip.paliers === null
        ? ''
        : ` ‖ sans clip : ${sansClip.paliers.map((r) => `10^${r.k} → ${Number.isFinite(r.quantum) ? r.quantum.toFixed(2) : '—'}`).join(' · ')}`)
    j.cas(
      'T3 · la MAIN reprend le pan là où il n’y avait plus d’encre du tout',
      `1 px commandé déplace le bord de 1 px à ${QUANTUM_TOL} px près jusqu’à 10^${QUANTUM_TENU} — et SANS le clip, aucun quantum n’est même mesurable à ces paliers (il n’y a plus d’encre à déplacer)`,
      lignesQ,
      avecPaliers.filter((r) => r.k <= QUANTUM_TENU).every(bon) &&
        (sansClip.paliers === null || sansClip.paliers.every((r) => !Number.isFinite(r.quantum))),
    )
    /**
     * ⚠️ RÉSERVE NOMMÉE, ÉCRITE COMME UN CAS ET NON COMME UNE NOTE — et le sens
     * de l'assertion est INVERSÉ EXPRÈS : elle affirme ce qui est VRAI
     * AUJOURD'HUI, c'est-à-dire que le quantum décroche au-delà de 10^13. Le
     * jour où quelqu'un le répare, ce cas TOMBE et le dit, au lieu qu'un progrès
     * passe inaperçu. C'est l'idiome que ce banc emploie déjà pour la divergence
     * des instruments (« À RELIRE APRÈS T3 »).
     *
     * ⚠️ ET CE N'EST PAS L'ÉTENDUE : la sonde mesure 9,6e3 px d'étendue clippée
     * au même moment, dont le quantum f32 vaut 5,7e-4 px — quatre ordres trop
     * petit pour expliquer 5,8 px. Le résidu est donc EN AMONT du clip, dans la
     * chaîne qui produit les points (S1/S2 du plan, `docs/zoom-profond.md`
     * §1.3), et il appartient à la phase 2. Le dire ici évite qu'on le
     * re-cherche dans T3.
     */
    const decroche = avecPaliers.filter((r) => r.k > QUANTUM_TENU && !bon(r))
    j.cas(
      `RÉSERVE · au-delà de 10^${QUANTUM_TENU}, l’encre est LÀ mais la main ne la déplace plus au pixel (À RELIRE APRÈS LA PHASE 2 : si ce cas TOMBE, c’est réparé)`,
      `le quantum de pan sort de 1 ± ${QUANTUM_TOL} px à au moins un palier au-delà de 10^${QUANTUM_TENU}, PENDANT que l’encre reste présente à 200/200 colonnes`,
      `décrochages : ${decroche.map((r) => `10^${r.k} → ${r.quantum.toFixed(2)} px`).join(' · ') || 'aucun'} · ` +
        `encre à ces paliers : ${avecPaliers.filter((r) => r.k > QUANTUM_TENU).map((r) => `10^${r.k} ${r.cols}/200`).join(' · ')}`,
      decroche.length > 0 && avecPaliers.filter((r) => r.k > QUANTUM_TENU).every((r) => r.cols >= COLS_MIN),
    )
    j.cas(
      'aucune erreur de page (clip armé)',
      '0 pageerror',
      erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '),
      erreurs.length === 0,
    )
  } finally {
    await fermer()
  }
})

/**
 * LES VALEURS DE `M` MISES EN CONCURRENCE — le balayage qui SOURCE le 16 du
 * code (leçon n°99 : un chiffre se défend par sa mesure, pas par sa prose).
 *
 * Les deux colonnes qui décident sont les DEUX COÛTS que `M` arbitre :
 *  - l'ÉTENDUE retenue (la taille, en px écran, de la géométrie que les loupes
 *    tiennent) — elle suit `M` EXACTEMENT, ×2 par doublement : 2,4e3 · 4,8e3 ·
 *    9,6e3 · 1,9e4 px pour M = 4 · 8 · 16 · 32. C'est la SEULE colonne qui
 *    sépare les quatre candidates, donc la seule sur laquelle une prémisse peut
 *    s'appuyer (leçon n°114) ;
 *  - la FRÉQUENCE des re-tessellations de fenêtre — décroît avec `M` (mesuré :
 *    M=4 → 3 déclenchements, M ≥ 8 → zéro).
 * La troisième colonne est la seule qui ne se négocie pas : l'encre est-elle
 * là. Un `M` trop petit clipperait DANS l'écran.
 *
 * ⚠️ CE QUE LA COLONNE `triangles` NE PEUT PAS DIRE — et la prose qui tenait
 * cette place l'annonçait pourtant « croît avec `M` » (leçon n°116). Elle vaut
 * **2 pour les quatre candidates**, et c'est structurel, pas accidentel : à
 * 10^13, la demi-fenêtre mesure `M × 600 / 10^13` px de DESSIN, soit ~10⁻¹¹·M ;
 * or deux sommets consécutifs du trait sont espacés d'au moins
 * `segment brut / 20` (la subdivision de `smoothCenterline` est PLAFONNÉE à 20),
 * c'est-à-dire une fraction de px de dessin. La fenêtre tombe donc À
 * L'INTÉRIEUR d'une primitive unique quel que soit `M`, et la géométrie émise
 * EST le rectangle de fenêtre découpé dedans — ce que la table dit colonne pour
 * colonne (2 triangles, 4 sommets, étendue ∝ M). En atteindre une seconde
 * demanderait M ≈ 10^10 écrans : aucune scène, courbe ou droite, ne fait mordre
 * `M` sur la GÉOMÉTRIE à ce palier. Le cas qui suit assert donc la PLATITUDE,
 * et il la garde par une prémisse sur l'étendue — sans quoi « 2 triangles
 * partout » serait satisfait aussi bien par une scène VIDE (0 partout) que par
 * un clip INERTE (5 682 partout), ce que le sabotage a mesuré trois fois.
 */

/**
 * LES CAPTURES DES PALIERS PROFONDS, et le QUANTUM DE PAN qui va avec.
 *
 * Deux artefacts que la table ne remplace pas : une image (ce que Reda VOIT) et
 * le quantum de pan (ce que sa MAIN sent — la sonde B de `docs/zoom-profond.md`,
 * la seule grandeur qui dise si la caméra répond encore à ces zooms).
 *
 * La plongée est refaite depuis la pose de mesure, avec le MÊME recentrage que
 * `tableMur` : sans lui, la vue glisse hors de l'encre et l'image ne montrerait
 * qu'un défaut de cadrage.
 */
async function capturerPaliers(page, cdp, seuil, papier, avant, prefixe, ks) {
  await page.evaluate((p) => {
    const c = window.__encre.camera
    c.x = c.tx = p.x
    c.y = c.ty = p.y
    c.zoom = c.tzoom = p.zoom
    c.dirty = true
  }, avant)
  await frame(page, 8)
  await page.evaluate((p2) => window.__encre.camera.panDirect(p2[0], p2[1]), PAN_AVANT)
  await frame(page, 6)
  let m = await mesurerEcran(page, seuil, papier)
  if (Number.isFinite(m.y)) await panY(page, m.y - CY)
  const releves = []
  const kmax = Math.max(...ks)
  for (let k = 1; k <= kmax; k++) {
    await plonger(page)
    const b = await mesurerEcran(page, seuil, papier)
    if (Number.isFinite(b.y)) await panY(page, b.y - CY)
    if (!ks.includes(k)) continue
    const vue = await mesurerEcran(page, seuil, papier)
    // QUANTUM DE PAN : 1 px commandé, combien de px réalisés. Mesuré sur le
    // BORD, puis rendu — la pose repart d'où elle était.
    const avantQ = await mesurerEcran(page, seuil, papier)
    await panY(page, 1)
    const apresQ = await mesurerEcran(page, seuil, papier)
    await panY(page, -1)
    const q =
      Number.isFinite(avantQ.y) && Number.isFinite(apresQ.y) ? Math.abs(apresQ.y - avantQ.y) : NaN
    const chemin = await capture(page, `${prefixe}-10p${k}`)
    releves.push({ k, cols: vue.cols, plage: vue.plage, encre: vue.encre, y: vue.y, quantum: q, chemin })
  }
  return releves
}

const M_CANDIDATS = [4, 8, 16, 32]
const M_RETENU = 16

if (!ANCRE_SEULE)
await jouer('T3 · `M` SOURCÉE — le balayage des quatre fenêtres candidates', async (j) => {
  const table = []
  for (const M of M_CANDIDATS) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: `${SEMIS}&fenetreM=${M}`, w: W, h: H })
    try {
      const { et, seuil } = await monterSceneMur(page, cdp)
      // Plongée jusqu'au palier où le clip travaille vraiment, en recentrant le
      // bord à chaque cran comme le fait `tableMur` : sans recentrage on
      // mesurerait la géométrie d'une vue qui a glissé hors de l'encre.
      let m0 = await mesurerEcran(page, seuil, et.papier)
      if (Number.isFinite(m0.y)) await panY(page, m0.y - CY)
      for (let k = 1; k <= 13; k++) {
        await plonger(page)
        const b = await mesurerEcran(page, seuil, et.papier)
        if (Number.isFinite(b.y)) await panY(page, b.y - CY)
      }
      const r1 = await lireReancrage(page)
      const vue = await mesurerEcran(page, seuil, et.papier)
      const ECRANS = 20
      for (let i = 0; i < ECRANS; i++) {
        await page.evaluate((w) => window.__encre.camera.panDirect(w, 0), W)
        await frame(page, 3)
      }
      const r2 = await lireReancrage(page)
      table.push({
        M,
        triangles: r1.triangles,
        sommets: r1.sommets,
        actifs: r1.actifs,
        cols: vue.cols,
        plage: vue.plage,
        etendue: r1.precision.pireEtendue,
        retessAncre: r2.retess - r1.retess,
        retessFenetre: r2.retessFenetre - r1.retessFenetre,
        erreurs: erreurs.length,
      })
    } finally {
      await fermer()
    }
  }
  for (const l of table) {
    j.note(
      `M=${String(l.M).padStart(2)} · ${String(l.triangles).padStart(5)} triangles · ${String(l.sommets).padStart(5)} sommets · ` +
        `étendue ${l.etendue.toExponential(2)} px · encre ${l.cols}/200 col, plage ${l.plage} px · ` +
        `pan 20 écrans : ${l.retessAncre} re-tess ancre, ${l.retessFenetre} fenêtre · ${l.actifs} loupe(s)`,
    )
  }
  const toutesTiennent = table.every((l) => l.cols >= COLS_MIN && l.plage >= PLAGE_MIN)
  j.cas(
    '`M` · toutes les fenêtres candidates tiennent l’encre à 10^13',
    `≥ ${COLS_MIN}/200 colonnes et plage ≥ ${PLAGE_MIN} px pour M ∈ {${M_CANDIDATS.join(', ')}} — si une seule ne tient pas, elle clippe DANS l’écran`,
    table.map((l) => `M=${l.M} ${l.cols}/200`).join(' · '),
    toutesTiennent,
  )
  const t16 = table.find((l) => l.M === M_RETENU)
  const t4 = table.find((l) => l.M === 4)
  const t32 = table.find((l) => l.M === 32)
  /**
   * ⚠️ CE CAS A ÉTÉ RÉÉCRIT PAR SA PROPRE MESURE, et c'est ce qui lui donne sa
   * valeur. Il affirmait « aucune candidate ne fait travailler la garde » ; le
   * balayage a répondu **M=4 → 3 déclenchements**, M≥8 → zéro. La borne n'est
   * donc pas une opinion : elle est MESURÉE, et elle a une explication qui
   * tombe juste — la caméra est à `g/2 < 1 écran` de l'ancre, la vue en occupe
   * un demi de plus, et le cœur sûr retire 1 écran de chaque côté ; il faut
   * donc `M/2 > 1 + 0,5 + 1`, soit **M > 5**. Le premier dyadique au-dessus est
   * 8, et 16 est le suivant : un facteur DEUX de marge sur un plancher mesuré.
   *
   * Le cas assert les DEUX moitiés, et la première est la plus importante : la
   * garde de couverture n'est pas du code mort. Elle parle quand la fenêtre est
   * trop petite — sans quoi son zéro à M=16 ne prouverait rien (leçon n°95 :
   * une garde qui ne peut pas crier ne garde rien).
   */
  const plancher = table.filter((l) => l.retessFenetre > 0).map((l) => l.M)
  j.cas(
    '`M` · le balayage TROUVE le plancher de la fenêtre, et le 16 du code en garde un facteur 2',
    'la garde de couverture DOIT crier sous le plancher théorique (M > 5) et se taire à partir de M = 8 — les deux moitiés, sinon le zéro de M=16 ne prouve rien',
    `déclenchements : ${table.map((l) => `M=${l.M} → ${l.retessFenetre}`).join(' · ')} · plancher mesuré ${plancher.length ? 'M ≤ ' + Math.max(...plancher) : 'aucun'}`,
    table.find((l) => l.M === 4)?.retessFenetre > 0 &&
      table.filter((l) => l.M >= 8).every((l) => l.retessFenetre === 0),
  )
  /**
   * LA PRÉMISSE DU CAS QUI SUIT — la grandeur qui SÉPARE les quatre candidates.
   *
   * « M=16 ne coûte pas plus de triangles que M=4 » est vrai sur une scène VIDE
   * (0 tri partout) comme sur un clip INERTE (5 682 tri partout) : la colonne
   * `triangles` ne dépend PAS de `M` à ce palier, elle ne peut donc pas garder
   * son propre cas (leçon n°101 pour le vide, n°114 pour la grandeur qui
   * sépare). Ce qui dépend de `M`, et de lui seul, c'est l'ÉTENDUE tenue :
   * la fenêtre est un carré de `M` écrans, donc `étendue / M` doit être la MÊME
   * constante pour les quatre. Deux régimes de sabotage la font sauter :
   * l'étendue d'un clip inerte est celle du TRAIT (indépendante de `M`, rapport
   * 8 entre les candidates extrêmes), celle d'un clip destructeur est nulle.
   *
   * La tolérance de 5 % encadre bien l'A/B que CE fichier joue (leçon n°107) :
   * la colonne saine rend le même quotient aux quatre candidates (600,0 px aux
   * quatre, à la décimale), la colonne sabotée en rend quatre qui s'étalent sur
   * un facteur 8.
   *
   * ═══ POURQUOI LA GÉOMÉTRIE NE PEUT PAS DISCRIMINER ICI ═══
   *
   * ⚠️ À CONSIGNER, sans quoi le prochain lecteur « réparera » ce cas dans
   * l'autre sens en cherchant une scène où les triangles varient. Il n'y en a
   * pas, et ce n'est pas une propriété de CETTE scène : c'est une propriété du
   * palier.
   *
   *  - la demi-fenêtre vaut `M × 600 / 10^k` px de DESSIN ; à 10^13 c'est
   *    ~10⁻¹¹·M, soit dix ordres sous le pixel ;
   *  - deux sommets consécutifs sont espacés d'au moins `segment brut / 20` —
   *    la subdivision de `smoothCenterline` est PLAFONNÉE à 20 — soit une
   *    fraction de px de dessin, quelle que soit la COURBURE du trait ;
   *  - la fenêtre tombe donc à l'intérieur d'UNE primitive, pour M=4 comme pour
   *    M=32, et la géométrie émise EST le rectangle de fenêtre découpé dedans.
   *    La table le dit colonne pour colonne : 2 triangles, 4 SOMMETS, étendue
   *    exactement ∝ M. En atteindre une seconde demanderait M ≈ 10^10 écrans.
   *
   * Et la porte de sortie « mesurer plus haut, là où M mordrait » est fermée par
   * l'autre bout : le rapport fenêtre/espacement vaut `M × 600 / (10^k × 13)`,
   * donc `M` ne mord que si `10^k ≲ 46 × M` (k ≤ 2,9 à M=16) — alors que la
   * loupe ne s'arme qu'au zoom profond (`a > LOUPE_A_HAUT`). **« Loupe armée »
   * et « M mord sur la géométrie » sont mutuellement exclusifs sur ce type de
   * scène.** D'où le partage des rôles de ce cas : l'ÉTENDUE porte la mesure
   * (elle sépare), la GÉOMÉTRIE porte le verdict de platitude (elle est le coût
   * qu'on refuse de payer), et la prémisse tient les deux ensemble.
   */
  const parM = table.map((l) => l.etendue / l.M)
  const suitM =
    parM.every((u) => Number.isFinite(u) && u > 0) && Math.max(...parM) <= 1.05 * Math.min(...parM)
  const gardeM = table.some((l) => !(l.triangles > 0))
    ? `PRÉMISSE FAUSSE — géométrie VIDE : ${table.map((l) => `M=${l.M} ${l.triangles} tri`).join(' · ')}`
    : !suitM
      ? `PRÉMISSE FAUSSE — l’étendue ne suit PAS M, le clip ne mord pas : ${table.map((l, i) => `M=${l.M} ${l.etendue.toExponential(2)} px (÷M ${parM[i].toExponential(2)})`).join(' · ')}`
      : null
  j.cas(
    '`M` · l’ÉTENDUE tenue suit la fenêtre, et le 16 n’achète AUCUNE géométrie de plus que le 4',
    `PRÉMISSE — la géométrie EXISTE (triangles > 0 partout) et le clip MORD (étendue ∝ M à 5 % près, c’est la seule colonne qui sépare les candidates) ; ` +
      `VERDICT — M=${M_RETENU} tient ≤ 2× la géométrie de M=4 et ≤ celle de M=32, la marge de sécurité est achetée pour rien`,
    gardeM ??
      (t16 === undefined || t4 === undefined || t32 === undefined
        ? 'balayage incomplet'
        : `M=4 ${t4.triangles} tri · M=16 ${t16.triangles} tri · M=32 ${t32.triangles} tri · ` +
          `étendue ÷ M : ${parM.map((u) => u.toFixed(1)).join(' · ')} px`),
    gardeM === null &&
      t16 !== undefined &&
      t4 !== undefined &&
      t32 !== undefined &&
      t16.triangles <= Math.max(2 * t4.triangles, t4.triangles + 8) &&
      t16.triangles <= t32.triangles,
  )
  j.cas(
    '`M` · l’étendue reste sous le mur du constat n°23 pour toutes les candidates',
    'pireEtendue ≤ 1e12 px écran partout — la marge de sept ordres qui rend M libre côté PRÉCISION',
    table.map((l) => `M=${l.M} ${l.etendue.toExponential(1)}`).join(' · '),
    table.every((l) => l.etendue > 0 && l.etendue <= 1e12),
  )
  j.cas(
    'aucune erreur de page pendant le balayage de M',
    '0 pageerror sur les quatre ouvertures',
    table.map((l) => `M=${l.M} ${l.erreurs}`).join(' · '),
    table.every((l) => l.erreurs === 0),
  )
})
