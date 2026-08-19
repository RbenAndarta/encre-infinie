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
async function tableRegime(page, seuil, { kmax = KMAX, quantum = true } = {}) {
  const lignes = []
  let m = await mesurer(page, seuil)
  if (Number.isFinite(m.y)) {
    await panY(page, m.y - CY)
    m = await mesurer(page, seuil)
  }
  lignes.push({ k: 0, derive: 0, ...m, ...(quantum ? await quantumPan(page, seuil) : { d40: NaN, d1: NaN }) })
  for (let k = 1; k <= kmax; k++) {
    await plonger(page)
    const brut = await mesurer(page, seuil)
    const derive = brut.y - CY
    if (Number.isFinite(brut.y)) await panY(page, derive)
    const apres = await mesurer(page, seuil)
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
  j.note(`table ${nom} — k | dérive | y−CY | σ(MAD) | σ(brut) | cols | plage | encre % | pan40 | pan1 | ratio`)
  for (const l of lignes) {
    j.note(
      `  10^${String(l.k).padEnd(2)} ${f(l.derive, 2).padStart(9)} ${f(l.y - CY, 3).padStart(9)} ` +
      `${f(l.sigma).padStart(7)} ${f(l.sigmaBrut).padStart(7)} ${String(l.cols).padStart(3)}/${l.colsTot} ${f(l.plage, 0).padStart(4)} ` +
      `${f(l.encre, 1).padStart(6)} ` +
      `${f(l.d40, 2).padStart(7)} ${f(l.d1, 2).padStart(6)} ${Number.isFinite(l.ratio) ? l.ratio.toExponential(1) : '—'}`,
    )
  }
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
 * (jamais recopié, leçon n°66), et pour le neutre le MÊME fichier tel qu'il est
 * dans `HEAD` — le témoin est l'état d'avant la tranche, lu de git, pas une
 * table de nombres recopiée.
 */

const ANCRE_SEULE = process.argv.includes('--ancre')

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
  /** Le MÊME fichier tel qu'il est dans `HEAD` : le témoin du neutre. */
  const AVANT = await charger(execFileSync('git', ['show', 'HEAD:src/tessellate.ts'], { cwd: RACINE, encoding: 'utf8', maxBuffer: 64 << 20 }), 'tessAvant.mjs')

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

  /* ── 2. LE NEUTRE EST BIT-IDENTIQUE À L'ÉTAT D'AVANT ── */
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
    'T1 · sans `originShift`, la géométrie est BIT-IDENTIQUE à HEAD',
    '0 bit différent dans les 7 régimes (positions ET indices), témoin = `git show HEAD:src/tessellate.ts`',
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
    // …il est appliqué aux HUIT écritures de sommets, c'est-à-dire au dernier
    // moment, exactement comme le ferait une implémentation naïve.
    .replace(/^(\s*)pos\[v \* 2\] = (.+)$/gm, (_, sp, e) => (sites++, `${sp}pos[v * 2] = (${e}) - zpTard[0]`))
    .replace(/^(\s*)pos\[v \* 2 \+ 1\] = (.+)$/gm, (_, sp, e) => (sites++, `${sp}pos[v * 2 + 1] = (${e}) - zpTard[1]`))
  if (sites !== 16) throw new Error(`contre-preuve : ${sites} écritures de sommet patchées, 16 attendues`)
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
    const m0 = await mesurer(page, SEUIL)
    const img = decoderPng(await page.screenshot())
    const bordsEcran = []
    {
      const at = (x, y) => {
        const o = (y * img.w + x) * img.bpp
        return [img.px[o], img.px[o + 1], img.px[o + 2]]
      }
      const d = (p) => Math.max(...p.map((v, i) => Math.abs(v - et.papier[i])))
      for (let x = FEN.x0; x < FEN.x0 + FEN.w; x++) {
        for (let y = FEN.y0; y + 1 < FEN.y0 + FEN.h; y++) {
          const d0 = d(at(x, y))
          const d1 = d(at(x, y + 1))
          if (d0 < SEUIL && d1 >= SEUIL) {
            bordsEcran.push(y + (d1 === d0 ? 0.5 : (SEUIL - d0) / (d1 - d0)))
            break
          }
        }
      }
    }
    const yEcran = bordsEcran.length === 0
      ? NaN
      : bordsEcran.reduce((s, u) => s + u, 0) / bordsEcran.length
    const ecartInstruments = Math.abs(yEcran - m0.y)
    j.cas(
      'instrument · l’extract du stage et la capture d’écran voient LE MÊME bord',
      'écart ≤ 0,1 px, sur ≥ 198/200 colonnes des deux côtés',
      `stage ${Number.isFinite(m0.y) ? m0.y.toFixed(4) : '—'} (${m0.cols} col) · écran ${Number.isFinite(yEcran) ? yEcran.toFixed(4) : '—'} (${bordsEcran.length} col) · écart ${ecartInstruments.toFixed(4)} px`,
      m0.cols >= COLS_MIN && bordsEcran.length >= COLS_MIN && ecartInstruments <= 0.1,
    )

    /* ══ 2. LA TABLE DU RÉGIME DIRECT, ET SES QUATRE ENVELOPPES ══ */

    const direct = await tableRegime(page, SEUIL)
    imprimer(j, 'DIRECT (1 calque)', direct)
    casPlage(j, 'direct', direct)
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
    const compo = await tableRegime(page, etC.max / 2)
    imprimer(j, 'COMPOSITE (multiply)', compo)
    casPlage(j, 'composite', compo)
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
    const legacy = await tableRegime(page, etL.max / 2)
    imprimer(j, 'LEGACY (?legacy=1)', legacy)
    casPlage(j, 'legacy', legacy)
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
    const farM = await tableRegime(page, etF.max / 2)
    imprimer(j, 'FARMODE (?seed=8000, dézoom ×100 avant tracé)', farM)
    casPlage(j, 'farMode', farM)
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
        const total = Object.values(p).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0)
        return {
          actifs: apres.actifs,
          plafond: apres.plafond,
          sommets: apres.sommets,
          triangles: apres.triangles,
          retess: apres.retess - avant.retess,
          traits: E.strokes.filter((z) => !z.deleted).length,
          msParFrame: total / n,
          seaux: p,
        }
      }, COUT_LOUPES_FRAMES)
    }
    const cAvec = cout24.avec
    const cSans = cout24.sans
    const rapport = cSans.msParFrame > 0 ? cAvec.msParFrame / cSans.msParFrame : -1
    const parLoupe = cAvec.actifs > 0 ? Math.round(cAvec.triangles / cAvec.actifs) : 0
    j.note(
      `coût à ${cAvec.actifs} loupes (${cAvec.traits} traits au document) : ` +
        `${cAvec.msParFrame.toFixed(4)} ms/frame de CPU moteur contre ${cSans.msParFrame.toFixed(4)} sans ` +
        `(×${rapport.toFixed(2)}) · ${cAvec.triangles} triangles tenus (${parLoupe} par loupe) · ` +
        `${cAvec.retess} re-tessellations sur ${COUT_LOUPES_FRAMES} frames de pan`,
    )
    j.note(
      `  ⇒ décision T3 : le clip ramènerait ces ${cAvec.triangles} triangles à ceux de la fenêtre. ` +
        'Le GPU headless ne peut pas dire ce que ça vaut chez Reda — le COMPTE, si.',
    )
    j.cas(
      'coût · une frame au PLAFOND de loupes tient le budget, et ne re-tessèle pas en boucle',
      `CPU moteur ≤ ${COUT_LOUPES_PLAFOND_MS} ms/frame, ≤ ×${COUT_LOUPES_RAPPORT_MAX} du même document sans loupe, ` +
        `et ≤ 1 re-tessellation par frame de pan (leçon n°33 : un livelock est MASQUÉ par le budget de temps)`,
      `${cAvec.actifs}/${cAvec.plafond} loupes · ${cAvec.msParFrame.toFixed(4)} ms/frame ` +
        `(sans : ${cSans.msParFrame.toFixed(4)}, ×${rapport.toFixed(2)}) · ${cAvec.retess} re-tess · ` +
        `${cAvec.triangles} triangles, ${cAvec.sommets} sommets`,
      cAvec.actifs > 0 &&
        cSans.actifs === 0 &&
        cAvec.triangles > 0 &&
        cSans.triangles === 0 &&
        cAvec.msParFrame <= COUT_LOUPES_PLAFOND_MS &&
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
    const total = Object.values(p).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0)
    j.note(`coût de référence (${frames} frames, ?seed=8000) : ${JSON.stringify(p)} → ${(total / frames).toFixed(4)} ms/frame`)
    j.cas(
      'coût · le zoom ORDINAIRE reste sous le plafond de référence',
      `boucle mesurée ≤ ${COUT_PLAFOND_MS} ms/frame sur ${frames} frames`,
      `${(total / frames).toFixed(4)} ms/frame`,
      total / frames <= COUT_PLAFOND_MS,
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
