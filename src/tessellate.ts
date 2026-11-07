import { getStrokePoints } from 'perfect-freehand'
import type { StrokePoint } from 'perfect-freehand'
import type { OpaciteTrait } from './couverture/opacite'

/**
 * Tessellation d'un trait en triangles : lissage spline de la ligne centrale
 * (courbes quadratiques par points milieux, subdivision adaptative à l'angle),
 * puis un quad par segment + des disques ronds aux extrémités et dans les
 * virages serrés (joints). L'auto-intersection (zigzags, boucles, gribouillis)
 * ne produit que du recouvrement opaque — jamais de zones parasites remplies.
 *
 * Buffers scratch réutilisés entre les appels : zéro allocation en régime
 * établi pendant le dessin.
 */

export interface BrushOptions {
  size: number
  thinning: number
  streamline: number
  simulatePressure: boolean
  /** Rayon plancher (défaut 0,35). À mettre à l'échelle pour le Thickness Lock. */
  minRadius?: number
  /**
   * Facteur de zoom apparent (zoom courant / zoom de dessin, défaut 1).
   * Augmente le nombre de segments des disques et la finesse de la spline
   * pour que les bords restent ronds quand on zoome sur le trait (LOD).
   */
  detail?: number
  /** Fuseau du début de trait (px de dessin) — la largeur monte de 0 à plein. */
  taperStart?: number
  /** Fuseau de fin de trait (px de dessin) — la largeur redescend vers 0. */
  taperEnd?: number
  /**
   * Épaisseur RÉSIDUELLE au bout du fuseau, en fraction du rayon plein (le
   * « Tip » de Procreate ; défaut 0 = la pointe va à zéro, comportement
   * historique). La rampe part de cette fraction au lieu de partir de rien :
   * un trait effilé garde alors une amorce visible au lieu de naître d'un
   * cheveu, ce que demande un tracé à la plume large.
   */
  taperTip?: number
  /** Embout : 'round' (défaut) ou 'flat' (rectangulaire, façon marqueur). */
  tip?: 'round' | 'flat'
  /**
   * Ce bout est-il une VRAIE extrémité de tracé (défaut) ou une COUPURE ?
   * Ne concerne que l'embout `flat`, qui traite une extrémité en supprimant
   * son disque et en prolongeant le quad en cap carré. À une coupure, ce
   * traitement laisse une COUTURE : le disque qui existait au point de
   * jonction disparaît des DEUX côtés, et le surligneur y perd ~35 d'alpha
   * sur ~24 px (mesuré, linéaire en nombre de coupures). Un bout coupé garde
   * donc son disque et ne reçoit pas de cap : les deux morceaux se raccordent
   * exactement comme le tracé d'origine. Même esprit que le fuseau, que le
   * bakage du rayon (point 3) neutralise déjà.
   *
   * Sous `netCut` (T20), un bout coupé est en plus TRANCHÉ : voir ci-dessous.
   */
  capStart?: boolean
  capEnd?: boolean
  /**
   * TRANCHAGE NET des bouts coupés (vague 6, T20 — demande de Reda au test du
   * cutter, 2026-07-27 : « une lame ne laisse pas un bout arrondi »).
   *
   * Décidé au RENDU et jamais persisté : c'est `tessOptionsFor` — et le callback
   * de recuisson LOD, son jumeau (leçon n°66) — qui le pose, à partir de
   * l'opacité du trait. Réservé à l'encre OPAQUE, et c'est le MUR n°4 du plan de
   * vague : sur du translucide, trancher la géométrie fait apparaître à
   * l'intérieur du ruban des arêtes à couverture partielle qui se lisent comme
   * une perte d'encre — la coupe EN PLACE devient une couture claire (mesuré le
   * 2026-07-27 : 1 264 px différents et un creux de 250 → 184 dans la colonne de
   * coupure, contre 155 px et aucun creux sans tranchage ; trois variantes
   * écrites, aucune ne referme). Un bout coupé translucide garde donc son
   * disque, donc son arrondi, et sa géométrie est celle d'avant ce diff à la
   * ligne près — limite CONNUE, arbitrage de Reda en attente.
   */
  netCut?: boolean
  /**
   * LE PLAN DE COUPE VOYAGE AVEC LE MORCEAU (découpe transverse) — normale du
   * plan qui a tranché, en px de DESSIN et dans le repère LOCAL du morceau,
   * celui de `points`. C'est la normale de l'ARÊTE DU LASSO au point de coupure
   * (`transverse.ts`, `planFrontiere`) ; à défaut d'arête utilisable, la tangente
   * du tracé PARENT à ce point.
   *
   * Sans elle, le bloc `netCut` DEVINE la normale de son plan sur le premier
   * (resp. dernier) segment BRUT du morceau. Sur un morceau LONGITUDINAL ce
   * segment suit la ligne centrale du parent et la devinette tombe juste. Sur un
   * ruban TRANSVERSE elle est fausse : le premier point est le point de
   * frontière bissecté, décalé LATÉRALEMENT de `mid · r`, donc le premier
   * segment part en biais — mesuré −64° sur un trait HORIZONTAL. Le plan ne fait
   * alors plus face à l'embout, `clampS`/`clampE` ne rabattent presque rien, et
   * les disques des sub-points suivants reforment le bout ROND que la leçon n°65
   * dit qu'on ne peut retirer qu'en TRANCHANT (mesuré : +481 px d'encre, +7,7 %
   * de la surface prise, entièrement en deux croissants aux deux bouts).
   *
   * ⚠️ C'est de la GÉOMÉTRIE du morceau, pas une décision de la frame : ces deux
   * champs sont donc PERSISTÉS — contrairement à `netCut`, qui est du RENDU et
   * que `tessOptionsFor` dérive de l'opacité à chaque tessellation. Corollaire :
   * ils vivent dans un repère que `applyXformToStroke` RÉÉCRIT, donc ils tournent
   * (et se mirroitent) avec le morceau, sinon une rotation rouvrirait l'arrondi
   * en silence.
   *
   * Convention, la MÊME pour les deux bouts : le vecteur pointe dans le SENS DU
   * TRACÉ. `cutEndDir` n'est pas retourné ici — le bloc `netCut` le retourne
   * lui-même, exactement comme il retournait `rawX[n−1] − rawX[n−2]`. Ni la
   * norme ni la finitude ne sont supposées : une direction dégénérée fait
   * retomber sur la devinette d'avant, AU BIT.
   */
  cutStartDir?: [number, number]
  cutEndDir?: [number, number]
  /**
   * Le 3e canal des points est le RAYON (px de dessin, échelle 1), et non la
   * pression : les points SONT la ligne centrale. La passe 1 les prend tels
   * quels — ni streamline, ni pression, ni fuseau (cf. `bakeRadius`).
   */
  bakedRadius?: boolean
  /**
   * Multiplicateur du rayon baké (Thickness Lock). Sur le chemin normal, la
   * mise à l'échelle passe par `size` et `minRadius` ; un rayon baké, lui, est
   * déjà calculé — c'est ici qu'on le remet à l'échelle. Défaut 1.
   */
  radiusScale?: number
  /**
   * GRAIN « Texturized » (8.9) : 0 = aucun (le défaut de toutes les brosses),
   * 1 = l'encre est entièrement modulée par la texture de grain.
   *
   * Il vit dans `BrushOptions` — donc sur le trait, donc PERSISTÉ — et non dans
   * les options de RENDU comme `netCut` ou `detail` : c'est une propriété de la
   * brosse qui a servi, pas une décision de la frame. Un trait grainé le reste,
   * même si l'on change de brosse ensuite.
   *
   * Le tessellateur ne le lit PAS : la géométrie d'un trait grainé est
   * exactement celle d'un trait lisse. Le champ voyage ici parce que c'est le
   * sac que le trait porte déjà jusqu'au chunk, où le shader le consomme.
   */
  grain?: number
  /**
   * GÉOMÉTRIE EXACTE (constat n°18) : la ligne centrale est celle des points
   * rangés, sans lissage spline. `smoothCenterline` est écrit pour un tracé À
   * MAIN LEVÉE — chaque sommet intérieur y devient le point de CONTRÔLE d'une
   * quadratique, donc n'est plus SUR la courbe. Sur un contour de glyphe, dont
   * les sommets sont la lettre elle-même, ça coupe les angles du E, du L et du
   * V (9 px de dessin mesurés à 200 px de corps, contre 0,004 px de tolérance
   * d'aplatissement de la fonte).
   *
   * Il vit dans `BrushOptions`, comme `grain` : c'est une propriété de ce qui a
   * produit les points, pas une décision de la frame — donc persisté, propagé
   * par `tessOptionsFor` et conservé par `bakedBrush` (un morceau de texte
   * DÉCOUPÉ reste exact, comme son parent).
   *
   * ⚠️ DISTINCT de `bakedRadius`, et ça n'est pas un doublon : tous les
   * morceaux découpés portent `bakedRadius`, et ils doivent continuer de se
   * lisser EXACTEMENT comme leur parent intact — les en dispenser rouvrirait la
   * leçon n°56 (un morceau qui diverge de l'original). Ce drapeau-ci est propre
   * à ce dont la géométrie est DÉJÀ la vérité.
   */
  exactCenterline?: boolean
  /**
   * DÉCALAGE D'ORIGINE — l'ANCRE DU ZOOM PROFOND (phase 1, tranche T1 de
   * `docs/zoom-profond.md`). En px de DESSIN, dans le repère du trait, et lu en
   * f64 : `(ax, ay) = ((P.x − s.originX) × s.drawZoom, …)` pour un point monde
   * `P` choisi près de la caméra.
   *
   * ⚠️ CE QU'IL CORRIGE, et pourquoi il ne peut pas être ailleurs. Trois sites
   * quantifient la géométrie en f32, et les trois ont la même loi :
   * `erreur ≈ magnitude × 2⁻²⁴`. Le troisième (S3) est la sortie de ce fichier.
   * À zoom profond, la magnitude d'un sommet dans le repère du trait, ramenée à
   * l'écran, atteint des millions de pixels : le quantum f32 devient visible et
   * l'encre se disloque. Soustraire l'ancre AVANT l'écriture f32 rend la
   * magnitude petite — c'est tout le gain, et il n'existe que si la soustraction
   * se fait en f64.
   *
   * ⚠️ **ELLE SE FAIT DONC DANS `buildProfile`, PAS AU MOMENT D'ÉCRIRE LES
   * SOMMETS.** `rawX`/`rawY` puis `subX`/`subY` sont DÉJÀ des `Float32Array` :
   * un sommet décalé à la dernière ligne aurait traversé deux arrondis f32 à
   * pleine magnitude et n'aurait rien gagné. Le seul endroit qui vaut est le
   * premier, avant que la coordonnée n'entre dans un f32.
   *
   * COROLLAIRE, et c'est la leçon n°66 réglée par construction : `buildProfile`
   * est partagé par les DEUX constructeurs de géométrie (`tessellateStroke` et
   * `centerlineFor`, dont le second alimente l'export SVG). Le décalage ne peut
   * donc pas être appliqué à l'un sans l'autre — il n'y a pas deux sites à tenir
   * synchronisés, il y en a un.
   *
   * ⚠️ **JAMAIS PERSISTÉ, ET `bakeRadius` LE FORCE À `undefined`.** C'est une
   * décision de la FRAME (où est la caméra), pas une propriété du trait —
   * exactement comme `netCut` ou `detail`, et à l'inverse de `grain` ou
   * `exactCenterline`. Un décalage qui entrerait dans les points bakés d'un
   * morceau découpé déplacerait le morceau dans le DOCUMENT, une fois pour
   * toutes ; le contrat est forcé au même endroit et pour la même raison que
   * `radiusScale: 1` l'est déjà.
   *
   * Absent, il ne coûte rien au sommet : la lecture est faite UNE fois par
   * tessellation, hors de la boucle d'émission, et `x − 0` est l'identité au bit
   * pour tout f64, ±0 compris (leçon n°76 : un neutre se court-circuite).
   */
  originShift?: [number, number]
  /**
   * ═══ LA FENÊTRE DU CLIP AU VISIBLE — T3 du zoom profond (constat n°23) ═══
   *
   * `[x0, y0, x1, y1]`, en px de DESSIN et dans le repère du TRAIT : la MÊME
   * unité et le MÊME référentiel qu'`originShift` et que `points` (leçon n°50).
   * La géométrie émise est l'intersection EXACTE de la géométrie complète avec
   * ce rectangle ; en dehors, plus un seul sommet.
   *
   * ⚠️ CE QU'ELLE CORRIGE, ET POURQUOI `originShift` NE SUFFISAIT PAS. Le
   * décalage d'origine corrige le terme de TRANSLATION (où le mesh est posé) ;
   * il ne touche pas au terme d'ÉTENDUE (ce que le mesh CONTIENT). Mesuré au
   * constat n°23 : un trait de 660 px de dessin sous loupe à ×7,9e14 pose des
   * sommets à **5,15e17 px de l'écran**, et le rendu casse dès ~1e15 px
   * d'étendue écran — l'écran tombe alors à l'intérieur d'un unique triangle
   * dont le rastériseur f32 place le bord où il veut. Résultat vu par Reda :
   * l'encre DISPARAÎT, et le fond du canevas est ce qui reste.
   *
   * Le clip borne l'étendue à celle de la fenêtre, quelle que soit la longueur
   * du trait et quel que soit le zoom : c'est ce qui rend la profondeur
   * INDÉPENDANTE de ce qui est dessiné.
   *
   * ⚠️ **C'EST UN CLIP GÉOMÉTRIQUE, PAS UNE SÉLECTION DE POINTS**, et la
   * différence est tout le correctif. À ces zooms la fenêtre est à l'INTÉRIEUR
   * du ruban : le rayon de la brosse (10 px de dessin ≈ 1e16 px écran) déborde
   * la fenêtre de douze ordres de grandeur. Ne garder que les points proches
   * laisserait donc des disques d'étendue 1e16 — au-delà du mur. Ce sont les
   * COURONNES et les QUADS eux-mêmes qui sont clippés, en f64, avant que la
   * moindre coordonnée n'entre dans un `Float32Array`.
   *
   * ⚠️ **JAMAIS PERSISTÉE, ET RÉSERVÉE AU RENDU À L'ÉCRAN**, pour la raison
   * exacte d'`originShift` : c'est une décision de la FRAME. `optionsEcran()`
   * est son seul producteur ; l'export SVG, la vignette et le bakage passent par
   * `tessOptionsFor` et ne doivent JAMAIS la voir — un SVG clippé à l'écran
   * serait un SVG amputé.
   *
   * Absente, elle ne coûte rien : une lecture par tessellation, et chaque site
   * d'émission garde son chemin d'avant AU BIT (leçon n°76 — le neutre est le
   * court-circuit, pas une branche jumelle).
   */
  fenetre?: [number, number, number, number]
  /**
   * ═══ CE TRACÉ EST UN CONTOUR FERMÉ : IL N'A PAS DEUX BOUTS, IL A UNE
   * JONCTION ═══ (constat de Reda au gate : « la jonction doit être parfaite »)
   *
   * Un carré, une étoile, un cercle posés par QuickShape ou par l'API reviennent
   * exactement à leur point de départ. Le tessellateur, lui, les traitait comme
   * un geste ayant un DÉBUT et une FIN, et trois mécanismes distincts laissaient
   * chacun leur marque au même endroit — mesurés séparément, sonde de
   * rasterisation déterministe, fenêtre 50 × 50 px, brosse de rayon 6 :
   *
   *  1. **LE FILTRE ARRIVE FROID.** `getStrokePoints` lisse par une moyenne
   *     exponentielle qui part du premier point : la ligne centrale ARRIVE en
   *     retard sur la main et n'atteint donc JAMAIS son point de départ. Sur un
   *     cercle de rayon 240, la jonction perdait 1,4 % d'encre à `streamline`
   *     0,3 et **10,8 %** à 0,45 — une encoche, sans aucun rapport avec les
   *     embouts (`round` et `flat` rendaient le MÊME chiffre).
   *  2. **LE SOMMET DE LA JONCTION N'EST PAS ARRONDI.** La passe de spline
   *     arrondit les sommets d'indice 1 à n−2 et laisse le premier et le dernier
   *     EXACTS. Sur un polygone fermé, le coin de départ était donc le seul coin
   *     VIF des quatre : +6,3 % d'encre à `streamline` 0, **+16,3 %** à 0,3,
   *     **+21,5 %** à 0,45.
   *  3. **LES EMBOUTS.** Un embout `flat` pose un cap carré à chaque extrémité :
   *     deux caps qui se rejoignent sur un coin laissent un angle à découvert,
   *     et sur un cercle deux caps à 2,8° l'un de l'autre laissent une dent.
   *
   * ⚠️ **CE DRAPEAU NE CRÉE PAS LA FERMETURE, IL LA DÉCLARE — et le
   * tessellateur la VÉRIFIE avant d'y croire.** `contourFerme` relit les deux
   * bouts du tracé reçu : un `ferme: true` posé sur un tracé ouvert est ignoré,
   * sans erreur et sans effet. Ce n'est pas une ceinture de confort, c'est la
   * seule chose qui rende le drapeau sûr à PERSISTER : il vit dans `s.brush`,
   * donc un morceau découpé au lasso l'hériterait de son parent fermé — et
   * refermerait sur lui-même un tronçon que personne n'a refermé (leçon n°56,
   * la famille « les morceaux héritent de ce que le parent était »).
   *
   * ⚠️ ABSENT OU FAUX, IL NE COÛTE QU'UNE COMPARAISON DE BOOLÉEN et la
   * géométrie est celle d'avant AU BIT : les trois traitements sont des
   * BRANCHES neuves, aucune ligne existante n'est réécrite (leçon n°76).
   */
  ferme?: boolean
  /**
   * ═══ LE TRAIT DOUX (moteur de brosses, tranche D1 — voie D) ═══
   *
   * Présent : ce trait ne se rend PAS en ruban. Sa ligne centrale (les mêmes
   * `buildProfile` et `smoothCenterline` que le ruban, via `ligneCentraleDans`)
   * devient une couverture analytique évaluée au pixel (`src/couverture/`) :
   * bord doux réglé par `durete` (fraction du rayon à pleine couverture, 0 =
   * tout en dégradé, 1 = bord net), croisements sans perle ni strie.
   *
   * Il vit dans `BrushOptions` pour la raison exacte de `grain` : c'est une
   * propriété de la brosse qui a servi, donc du TRAIT — posé par `brushParams`
   * (l'Aérographe), étalé par `makeBrush`, rangé tel quel par `addStroke`,
   * persisté avec la brosse (IndexedDB et `.encre` la passent entière), hérité
   * par les morceaux d'une découpe (`bakedBrush` étale). Absent = le trait
   * d'aujourd'hui, au bit : ce module ne le lit NULLE PART (la couverture n'est
   * pas une géométrie de ruban), c'est `main.ts` qui route.
   *
   * Un OBJET et non un booléen + un nombre : c'est l'amorce de l'instantané de
   * rendu (`RenduTrait`, spec § 3.3) — les réglages riches des tranches
   * suivantes (pression → opacité, grain en alpha…) s'y ajouteront en champs
   * optionnels, absents = valeur de D1.
   *
   * `opacite` (D2) : les réglages d'opacité de la brosse — pression, vitesse,
   * fondus, atténuation (`src/couverture/opacite.ts`). ABSENT tant qu'ils sont
   * au neutre (le trait est alors celui de D1, au bit). Lus au TRACÉ seulement
   * (saisie et relâché) : ce que le trait en garde est son canal `opa`, figé par
   * point — la brosse n'en porte qu'une mémoire que personne ne rejoue.
   */
  couverture?: { durete: number; opacite?: OpaciteTrait }
  /**
   * ═══ ÉCHANTILLONNAGE, VERSION 2 (A38a) — « les points SONT la ligne lissée » ═══
   * (Reda : « une pression et une stabilisation harmonieuses, pas de saccade sur
   * les arrondis »)
   *
   * ABSENT (toute valeur autre que `2`) : l'algorithme d'avant, AU BIT — les
   * points bruts passent par `getStrokePoints`, dont le lissage est une moyenne
   * PAR ÉCHANTILLON et qui SAUTE les points tant que la longueur parcourue
   * n'atteint pas `size`. C'est ce qui laissait une CORDE droite au départ, une
   * longueur parcourue gonflée (le bulbe de départ, A39 : le disque plein posé à
   * ~4 px du point de pose), et un retard qui dépendait de la CADENCE du stylet
   * (quatre fois plus à 60 Hz qu'à 240 Hz, et qui ondulait sous une cadence
   * irrégulière).
   *
   * `2` : le lissage a eu lieu À LA SAISIE, à constante de TEMPS
   * (`lisserPas`, appelé par `ingerer` de `main.ts` et par l'essai du Studio) —
   * c'est la seule place où l'horodatage existe, les points rangés n'en portent
   * pas. Le tessellateur prend donc les points TELS QUELS (`echantillonsV2`) :
   * aucun saut, longueur parcourue VRAIE, aucune densification, aucune amorce.
   * Et sur le RUBAN VIF, le fuseau de départ est FIXE (cf. `buildProfile`) : sans
   * le saut, un fuseau qui grandirait avec le trait rongerait après coup une tête
   * déjà affichée — l'encre fantôme du 2e jet d'A28.
   *
   * La même version porte la GÉOMÉTRIE d'A38 — une sémantique par version (leçon
   * n°66) : la rampe de départ BORNÉE (`r(s) ≤ r₀ + s`, `buildProfile`) et le
   * CONTOUR (A38b, `tessellateStroke`) — quads tangents aux disques, raccords de
   * disque, disques emboîtés omis ; l'export vectoriel suit (`emettreContour`).
   *
   * ⚠️ PERSISTÉ, comme `grain` ou `exactCenterline` : c'est une propriété de ce
   * qui a PRODUIT les points (le trait a été lissé à la saisie), pas une décision
   * de la frame. Posé par le seul `makeBrush` (le trait de la main et l'essai du
   * Studio) ; les tracés SYNTHÉTISÉS (QuickShape, mode ligne, API) ne le portent
   * pas et gardent l'algorithme d'avant. Lu par une égalité STRICTE à chaque
   * usage (leçon n°152) : une valeur inconnue relue d'un fichier rend l'ancien
   * algorithme, jamais une géométrie inventée. Un morceau découpé l'hérite sans
   * dommage — ses points sont bakés (`bakedRadius`), l'échantillonneur ne les
   * relit plus.
   */
  echantillonnage?: 2
  /**
   * ═══ LE PLANCHER DES FUSEAUX (P1, « l'encre sous la pointe dès la première
   * image ») — rayon MINIMAL du fuseau de DÉPART, en px de dessin (avant le
   * Thickness Lock) ═══
   *
   * ABSENT (ou ≤ 0) : la géométrie d'avant, AU BIT. Mesuré par
   * `banc:premiere-image` sur 4da83ae : aux cinq brosses dont la pointe de
   * fuseau vaut 0 (Stylo, Pinceau, Plume d'encrage, Plume calligraphique,
   * Pinceau souple), le POSÉ seul ne montre rien (rayon 0,05 au point de pose),
   * et à la SOURIS (un échantillon par image) rien non plus tant que le trait n'a
   * pas QUATRE points : à deux points les deux bouts sont pincés (fuseau de
   * départ ET fuseau de fin du ruban vif), à trois le point du milieu n'est
   * qu'un contrôle de la spline — trois images sans encre sous la pointe.
   *
   * Présent : la rampe de DÉPART part de `m = min(corps, plancherFuseau)` — la
   * pointe de fuseau (`taperTip`) relevée à `m / corps` quand c'est plus large,
   * pour le départ seulement (`pointeDepartPlancher`) ; le corps et le fuseau de
   * fin ne sont pas touchés. Sur le ruban vif ET sur le trait posé (une seule
   * écriture, `buildProfile`) : l'encre montrée à une image est dans le trait
   * fini (aucune encre fantôme), et le départ reste effilé — il part d'une goutte
   * de `2 × plancher` de large au lieu d'un cheveu (détails et mesures au site).
   *
   * PERSISTÉ comme `echantillonnage` (propriété de ce qui a produit le trait),
   * posé par le seul `makeBrush` (le geste de la main et l'essai du Studio),
   * retiré des tracés synthétisés (`brosseSynthetique`) ; un morceau découpé
   * l'hérite sans dommage (ses rayons sont bakés). Lu à un seul site, et en
   * VERSION 2 seulement (`echantillonnage: 2`) : ailleurs il est ignoré.
   */
  plancherFuseau?: number
}

/**
 * LA MÊME BROSSE, POUR UN TRACÉ FERMÉ PAR CONSTRUCTION — sans fuseau, et
 * déclarée FERMÉE au tessellateur.
 *
 * ═══ POURQUOI ELLE EXISTE ═══
 *
 * Sur une forme fermée, le départ et l'arrivée tombent au même endroit : les
 * deux fuseaux y ramènent la largeur à zéro côte à côte et la jonction se lit
 * comme un défaut — coin « crocheté » d'un carré, pointe d'étoile amincie
 * (constats de Reda au gate, captures). Le tessellateur sait déjà effacer les
 * fuseaux d'une boucle, mais son bloc de fermeture exige une continuité de
 * TANGENTE entre les deux bouts, sans quoi il prendrait un « P » ou un
 * hachurage pour une boucle. L'ellipse la lui donne ; un COIN ne la donne
 * jamais. Une forme fermée par construction n'a pas à être devinée : celui qui
 * la produit le SAIT, et c'est lui qui le dit ici.
 *
 * ═══ POURQUOI ELLE EST ICI, ET POURQUOI IL N'Y EN A QU'UNE ═══
 *
 * Trois producteurs posent des formes fermées — la cristallisation QuickShape,
 * `dessin.primitive` et `dessin.chemins` de l'API. Trois `{ ...b, taperStart: 0,
 * taperEnd: 0 }` recopiés seraient trois endroits où corriger le jour où le
 * fuseau gagne un troisième champ, c'est-à-dire la leçon n°66 réinstallée.
 *
 * ═══ CE QU'ELLE NE FAIT PAS ═══
 *
 * Elle ne touche ni à `tip`, ni à `capStart`/`capEnd`, ni à `netCut`. Les
 * embouts sont gouvernés par `ferme`, qui les SUPPRIME aux deux bouts et rend la
 * jonction identique à un sommet intérieur — et non par `capStart: false`, qui
 * voudrait dire COUPÉ, donc TRANCHÉ sous `netCut` : exactement le contraire de
 * ce qu'une jonction demande.
 *
 * `taperTip` est laissé tel quel : sans longueur de fuseau, sa rampe ne
 * s'exécute pas. Et une brosse DÉJÀ sans fuseau se rend elle-même, sans copie —
 * le neutre est un court-circuit, jamais une arithmétique réglée à l'identité
 * (leçon n°76), et c'est ce qui garde les octets du surligneur, du marqueur et
 * du stylo technique intacts.
 */
export function brosseFermee(b: BrushOptions): BrushOptions {
  if ((b.taperStart ?? 0) === 0 && (b.taperEnd ?? 0) === 0 && b.ferme === true) return b
  return { ...b, taperStart: 0, taperEnd: 0, ferme: true }
}

export interface StrokeGeometry {
  /** Buffers partagés : ne lire que les `vertexCount * 2` / `indexCount` premiers éléments. */
  positions: Float32Array
  uvs: Float32Array
  indices: Uint32Array
  vertexCount: number
  indexCount: number
  /**
   * L'ÉTENDUE RÉELLEMENT ÉMISE — `max(|x|, |y|)` sur les sommets écrits, en px
   * de DESSIN et dans le repère DÉCALÉ (celui des sommets, donc relatif à
   * `originShift` quand il y en a un).
   *
   * ⚠️ **VAUT `-1` QUAND AUCUNE `fenetre` N'EST POSÉE — « non mesurée », et non
   * « mesurée à zéro ».** La relever coûterait un `max` par SOMMET sur le chemin
   * pointeur→pixel, pour une valeur dont seul un trait clippé a besoin : sans
   * fenêtre, l'étendue est celle de la bbox du trait et l'appelant la dérive en
   * O(1). Les deux zéros distincts (« rien émis » et « rien regardé ») sont la
   * confusion exacte que la leçon n°43 nomme, d'où la valeur négative plutôt
   * qu'un zéro de plus.
   *
   * ⚠️ **MESURÉE, JAMAIS DÉDUITE**, et c'est ce qui la rend utile : c'est la
   * grandeur dont le constat n°23 a mesuré la loi (le rendu casse vers 1e15 px
   * d'étendue ÉCRAN = cette valeur × `camZoom / drawZoom`), donc celle que la
   * sonde `precisionEcran()` publie et que le banc confronte au pixel. Publier
   * à la place la borne CONÇUE (« la fenêtre fait M écrans ») certifierait
   * l'hypothèse au lieu de la vérifier — c'est la leçon n°43, et c'est
   * exactement l'erreur qui a laissé le HUD annoncer « 4,1e-5 px » sur un écran
   * sans encre.
   */
  etendue: number
}

const BASE_SPLINE_STEPS = 10
/** Rayon d'arrondi max (px) d'un virage : les angles vifs entre longs segments restent vifs. */
const CORNER_CLAMP = 16

/** Paliers de finesse des disques (LOD) et LUT sin/cos par palier. */
const SEGMENT_TIERS = [12, 16, 24, 32, 48, 64, 96]
const LUTS = new Map<number, { cos: Float64Array; sin: Float64Array }>()
function lutFor(n: number): { cos: Float64Array; sin: Float64Array } {
  let lut = LUTS.get(n)
  if (!lut) {
    lut = { cos: new Float64Array(n), sin: new Float64Array(n) }
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      lut.cos[k] = Math.cos(a)
      lut.sin[k] = Math.sin(a)
    }
    LUTS.set(n, lut)
  }
  return lut
}

/** Nombre de segments pour que l'erreur de silhouette apparente reste < ~0,75 px. */
function segmentsFor(maxRadius: number, detail: number): number {
  const rApp = maxRadius * detail
  for (const n of SEGMENT_TIERS) {
    if (rApp * (1 - Math.cos(Math.PI / n)) < 0.75) return n
  }
  return SEGMENT_TIERS[SEGMENT_TIERS.length - 1]!
}

// --- buffers scratch ---
let posCap = 1 << 15
let idxCap = 1 << 15
let scratchPos = new Float32Array(posCap)
let scratchUv = new Float32Array(posCap) // jamais écrit : que des zéros
let scratchIdx = new Uint32Array(idxCap)

let rawCap = 1 << 12
let rawX = new Float32Array(rawCap)
let rawY = new Float32Array(rawCap)
let rawR = new Float32Array(rawCap)

let subCap = 1 << 13
let subX = new Float32Array(subCap)
let subY = new Float32Array(subCap)
let subR = new Float32Array(subCap)

function ensureGeometry(floats: number, indices: number): void {
  if (floats > posCap) {
    while (posCap < floats) posCap *= 2
    scratchPos = new Float32Array(posCap)
    scratchUv = new Float32Array(posCap)
  }
  if (indices > idxCap) {
    while (idxCap < indices) idxCap *= 2
    scratchIdx = new Uint32Array(idxCap)
  }
}

/**
 * UN pas de l'accumulateur de pression SIMULÉE (souris/trackpad : la largeur
 * vient de la vitesse, pas du stylet).
 *
 * C'est une RÉCURRENCE : la pression d'un point dépend de TOUS les précédents.
 * D'où le bug de la leçon n°56 — un morceau découpé qui la rejoue depuis zéro
 * repart de 0,5 (épais) et n'a pas la longueur nécessaire pour redescendre.
 * C'est l'un des trois canaux par lesquels la largeur dépend du tracé entier
 * (avec les fuseaux et le streamline) ; c'est pour ça qu'on bake le RAYON et
 * non la pression (leçon n°59).
 */
/**
 * PAS DE RÉFÉRENCE de la pression simulée — la distance, entre deux points de
 * trait, à laquelle la main est réputée aller « vite ».
 *
 * ═══ POURQUOI UNE CONSTANTE, ET PLUS `size` ═══
 *
 * La ligne d'avant divisait par la TAILLE DE BROSSE. Une même main donnait donc
 * un régime différent selon la brosse, et sur les petites elle SATURAIT : dès
 * que le pas dépasse la taille, `sp` vaut 1, donc `rp` vaut 0, et la récurrence
 * ne peut plus que faire CHUTER la pression, de moitié à chaque point. Un O
 * tracé vite avance de ~17 px par échantillon ; les brosses d'usine mesurent 5,
 * 6, 12 et 22. Les trois premières étaient donc en butée d'un bout à l'autre du
 * geste — mesuré, la plume rendait 41 % de sa largeur nominale et le pinceau
 * 31 %, et le même serpentin de main y occupait 25 % de la largeur du trait
 * contre 4,7 % au surligneur (banc `banc-boucle-ronde`, cas 1).
 *
 * ═══ D'OÙ SORT LE CHIFFRE (leçon n°99 : une constante se SOURCE) ═══
 *
 * L'invariant qu'il pose : **un geste à la vitesse de référence rend EXACTEMENT
 * la taille qu'affiche le curseur**, et sur toutes les brosses. La récurrence
 * converge vers `p* = 1 − sp` ; à `sp = 1/2` elle converge vers `p* = 1/2`, et
 * `r = size · (0,5 − thinning · (0,5 − p))` vaut alors `size/2` quel que soit
 * `thinning`. Le pas de référence est donc DEUX FOIS le pas du geste de
 * référence.
 *
 * Geste de référence = celui du constat de Reda, « un O tracé vite » : un rond
 * de ~220 px de diamètre refermé en ~0,4 s, soit ~1 730 px/s. Les pointeurs qui
 * passent ici sont la souris et le trackpad (le stylet a une vraie pression et
 * ne descend jamais dans cette fonction) ; ils rendent ~100 à 125 échantillons
 * coalescés par seconde, soit **14 à 17 px par point**. D'où 2 × 17 ≈ 34.
 *
 * ⚠️ L'UNITÉ EST LE PIXEL ÉCRAN AU MOMENT DU TRACÉ, et c'est ce qui rend la
 * constante invariante au zoom. `livePoints` range des coordonnées CLIENT
 * (`main.ts`, l'appel à `ingerer` sur chaque échantillon coalescé) et `size`
 * est réglée dans la même unité ; le zoom du moment part à côté, dans
 * `drawZoom`. Le rapport `distance / size` d'avant était invariant au zoom
 * parce que ses deux termes l'étaient ; celui-ci l'est parce que son numérateur
 * l'est et que son dénominateur est un nombre. Un trait RANGÉ garde ses points
 * dans ce même repère : le rejouer à un autre zoom ne change ni `distance`, ni
 * la pression, ni le rayon (vérifié au bit, banc cas 9).
 *
 * ⚠️ CE QU'IL FAUT SAVOIR AVANT DE LE BOUGER (leçon n°59) : la pression simulée
 * est une RÉCURRENCE que les traits déjà rangés REJOUENT — `addStroke` range
 * les points bruts `(x, y, pression)`, pas un rayon. Changer ce nombre change
 * donc aussi l'encre DÉJÀ POSÉE au prochain re-tessellage (LOD, cuisson d'un
 * chunk, rechargement). Ce n'est pas un effet de bord discret : c'est mesuré au
 * cas 7 du banc, et c'est une question de gate, pas une décision de ce fichier.
 * Seuls les morceaux DÉCOUPÉS y échappent, parce qu'ils portent `bakedRadius`.
 */
const PAS_REFERENCE = 34

/**
 * ⚠️ PORTE DE MESURE `?pression=v1` — INSTRUMENT DE GATE, À RETIRER APRÈS
 * L'ARBITRAGE DE REDA.
 *
 * Elle force l'ancienne normalisation par `size`. Elle n'existe pas pour offrir
 * un choix : elle existe parce que la correction ci-dessus est RÉTROACTIVE sur
 * les documents déjà dessinés — la pression simulée est une récurrence que
 * `addStroke` ne bake pas, donc chaque trait souris déjà posé la rejoue au
 * prochain re-tessellage et s'épaissit (mesuré : +131 % à la plume, +212 % au
 * pinceau, +26 % au surligneur). Séparer les deux mondes proprement demanderait
 * de baker le rayon AU POSÉ, ce qui est dans `main.ts` et hors du périmètre de
 * cette tranche. À défaut de séparer les mondes, on donne de quoi COMPARER : la
 * porte permet à Reda de basculer d'un rechargement, sur SES dessins, entre ce
 * qu'ils étaient et ce qu'ils deviennent.
 *
 * Trois issues possibles, et c'est lui qui tranche au doigt : (a) garder le
 * rétroactif comme une réparation de l'existant, (b) exiger la tranche
 * « baker au posé » avant de livrer, (c) rester en v1 pour toujours.
 *
 * Même idiome que `?legacy=1` et `?reancrage=0` : un drapeau de query lu UNE
 * fois au chargement du module, donc rien dans le chemin chaud — la branche
 * ci-dessous est une lecture de booléen déjà en cache.
 *
 * ⚠️ Le garde `typeof location` n'est pas de la superstition : ce module est le
 * seul du chemin de rendu à tourner AUSSI hors navigateur (le banc l'appelle
 * directement depuis Node, et c'est ce qui rend ses mesures indépendantes de la
 * charge machine). Sans lui, l'import lèverait et le banc ne pourrait plus rien
 * mesurer du tout.
 */
const PRESSION_V1 = ((): boolean => {
  try {
    if (typeof location === 'undefined') return false
    return new URLSearchParams(location.search).get('pression') === 'v1'
  } catch {
    return false
  }
})()

function stepSimPressure(prev: number, distance: number, size: number): number {
  // LA PORTE EST ICI, et nulle part ailleurs : un seul dénominateur change.
  const sp = Math.min(1, distance / (PRESSION_V1 ? size : PAS_REFERENCE))
  const rp = Math.min(1, 1 - sp)
  return Math.min(1, prev + (rp - prev) * (sp / 2))
}

/** Valeur initiale de l'accumulateur (perfect-freehand). */
const SIM_PRESSURE_START = 0.5

function ensureRaw(points: number): void {
  if (points > rawCap) {
    while (rawCap < points) rawCap *= 2
    rawX = new Float32Array(rawCap)
    rawY = new Float32Array(rawCap)
    rawR = new Float32Array(rawCap)
  }
}

function ensureSub(points: number): void {
  if (points > subCap) {
    while (subCap < points) subCap *= 2
    subX = new Float32Array(subCap)
    subY = new Float32Array(subCap)
    subR = new Float32Array(subCap)
  }
}

/**
 * Recopie rawX/rawY/rawR[0..n) dans subX/subY/subR — la ligne centrale EST la
 * polyligne d'entrée, au bit près. Deux appelants : un tracé trop court pour
 * qu'une spline ait un sens (n ≤ 2), et `exactCenterline` (contour de glyphe,
 * constat n°18). EXTRAITE plutôt que dupliquée : ces trois lignes sont le
 * court-circuit du lissage, et deux copies divergeraient au premier correctif
 * (leçon n°66).
 */
function copyCenterline(n: number): number {
  ensureSub(n)
  for (let i = 0; i < n; i++) {
    subX[i] = rawX[i]!
    subY[i] = rawY[i]!
    subR[i] = rawR[i]!
  }
  return n
}

/**
 * Lisse rawX/rawY/rawR[0..n) vers subX/subY/subR : la courbe passe par les
 * points milieux avec les points d'entrée comme contrôles. La subdivision est
 * proportionnelle à l'angle du virage — les lignes droites ne coûtent rien.
 * Retourne le nombre de points lissés.
 *
 * `exact` court-circuite tout le lissage : la ligne centrale sort telle qu'elle
 * est entrée (cf. `BrushOptions.exactCenterline`).
 */
/**
 * LA PASSE DE SPLINE D'UN CONTOUR **FERMÉ** — défaut n°2 de `BrushOptions.ferme`.
 *
 * `smoothCenterline` arrondit les sommets d'indice 1 à n−2 et laisse le PREMIER
 * et le DERNIER exacts, parce qu'un geste a deux bouts qu'il faut honorer. Un
 * contour n'en a pas : son sommet de départ était donc le seul coin VIF de la
 * figure, et il se voyait — +6,3 % d'encre à `streamline` 0, +16,3 % à 0,3,
 * +21,5 % à 0,45 sur un carré de 300 px (sonde de rasterisation, fenêtre
 * 50 × 50). Ici tous les sommets sont intérieurs : on tourne.
 *
 * ⚠️ DEUX CONSÉQUENCES, ET LA SECONDE EST LE VRAI GAIN. (a) Le sommet de la
 * jonction reçoit exactement l'arrondi que reçoivent ses trois pairs. (b) Le
 * point de DÉPART de la ligne centrale n'est plus un sommet : c'est l'ancre
 * d'entrée de son arrondi, donc un point du CÔTÉ, là où la tangente est
 * continue. Les deux bouts du ruban s'y raccordent alors comme deux morceaux
 * d'un même trait droit — mesuré : le rapport « jonction sur même position
 * ailleurs » passe à 1,000 pour l'embout plat et 0,991 pour l'embout rond.
 *
 * ⚠️ AUCUN `first`/`last` : c'est toute la différence avec sa jumelle, et c'est
 * pourquoi c'est une FONCTION à part plutôt qu'un drapeau dans la boucle
 * d'à-côté. Les deux partagent leur arithmétique d'arrondi ligne pour ligne ;
 * ce qu'elles ne partagent pas, c'est ce qu'elles font aux bouts — et un `if`
 * de plus dans la boucle chaude du cas courant paierait pour un cas qu'il ne
 * prend jamais.
 *
 * `n` compte le point de fermeture ; les sommets DISTINCTS sont `n − 1`.
 */
function smoothCenterlineFermee(n: number, quality: number): number {
  /**
   * ⚠️ LE CYCLE PORTE **TOUS** LES ÉCHANTILLONS, y compris le dernier — et c'est
   * un correctif mesuré, pas une commodité. Une première version prenait
   * `k = n − 1`, en supposant que le dernier échantillon DOUBLE le premier comme
   * le fait le point de fermeture de l'entrée. C'est faux APRÈS l'amorce : la
   * coupure entre l'amorce et le contour tombe au milieu d'un pas, si bien que
   * le premier échantillon gardé est légèrement en avance sur le dernier. Jeter
   * ce dernier revenait alors à jeter cette fraction-là — et le sommet de la
   * jonction, rogné d'autant, RESSORTAIT PLUS PAUVRE que ses pairs : étoile à
   * cinq branches mesurée à 0,93 (stylo), 0,93 (plume), 0,83 (calligraphie), et
   * le défaut EMPIRAIT quand on allongeait l'amorce (0,65 et 0,25 à quarante
   * points) — la signature d'une coupure qui mange le contour, pas d'un filtre
   * qui n'a pas convergé.
   *
   * MAIS BOUCLER SUR LES `n` DANS TOUS LES CAS EST FAUX AUSSI, et le balayage le
   * dit des deux côtés : quand les deux bouts coïncident VRAIMENT, garder le
   * dernier ajoute un sommet de plus au même endroit et rouvre l'écart sur le
   * carré (0,0 % → 4,2 / 3,5 / 3,0 % selon la brosse). La question n'a donc pas
   * de réponse fixe : elle se MESURE sur les échantillons reçus.
   *
   * On compare le pas de fermeture au premier pas du contour. Sous un quart de
   * celui-ci, les deux bouts SONT le même sommet et le dernier se jette ; au-delà
   * c'est un pas réel, et le garder est exactement ce qui manquait. Un quart :
   * assez bas pour qu'un vrai pas ne s'y glisse pas, assez haut pour absorber le
   * demi-pas d'une coupure d'amorce.
   */
  const pas0 = Math.hypot(rawX[1]! - rawX[0]!, rawY[1]! - rawY[0]!)
  const ferm = Math.hypot(rawX[n - 1]! - rawX[0]!, rawY[n - 1]! - rawY[0]!)
  const k = ferm <= pas0 * 0.25 ? n - 1 : n
  const maxSteps = Math.min(80, Math.ceil(BASE_SPLINE_STEPS * quality))
  ensureSub(k * (maxSteps + 2) + 2)
  let m = 0
  for (let j = 0; j < k; j++) {
    const cx = rawX[j]!
    const cy = rawY[j]!
    const cr = rawR[j]!
    const ip = (j + k - 1) % k
    const inx = (j + 1) % k
    const pxv = rawX[ip]!
    const pyv = rawY[ip]!
    const prv = rawR[ip]!
    const nxv = rawX[inx]!
    const nyv = rawY[inx]!
    const nrv = rawR[inx]!
    const l1 = Math.hypot(cx - pxv, cy - pyv)
    const l2 = Math.hypot(nxv - cx, nyv - cy)
    if (l1 < 1e-4 && l2 < 1e-4) continue
    let angle = 0
    if (l1 > 1e-4 && l2 > 1e-4) {
      let dot = ((cx - pxv) * (nxv - cx) + (cy - pyv) * (nyv - cy)) / (l1 * l2)
      if (dot < -1) dot = -1
      else if (dot > 1) dot = 1
      angle = Math.acos(dot)
    }
    let dmax = Number.POSITIVE_INFINITY
    if (angle > 0.6) {
      const t = Math.min(1, (angle - 0.6) / 0.6)
      dmax = CORNER_CLAMP + (1 - t) * 60
    }
    const d1 = Math.min(l1 / 2, dmax)
    const d2 = Math.min(l2 / 2, dmax)
    const t1 = l1 > 1e-4 ? d1 / l1 : 0
    const t2 = l2 > 1e-4 ? d2 / l2 : 0
    const sx = cx - (cx - pxv) * t1
    const sy = cy - (cy - pyv) * t1
    const sr = cr - (cr - prv) * t1
    const ex = cx + (nxv - cx) * t2
    const ey = cy + (nyv - cy) * t2
    const er = cr + (nrv - cr) * t2
    if (m === 0 || Math.hypot(sx - subX[m - 1]!, sy - subY[m - 1]!) > 0.01) {
      subX[m] = sx
      subY[m] = sy
      subR[m] = sr
      m++
    }
    let steps = 1 + Math.floor(angle * 5 * quality)
    if (steps > maxSteps) steps = maxSteps
    for (let st = 1; st <= steps; st++) {
      const t = st / steps
      const u = 1 - t
      const w0 = u * u
      const w1 = 2 * u * t
      const w2 = t * t
      subX[m] = w0 * sx + w1 * cx + w2 * ex
      subY[m] = w0 * sy + w1 * cy + w2 * ey
      subR[m] = w0 * sr + w1 * cr + w2 * er
      m++
    }
  }
  /**
   * ON REFERME SUR LE PREMIER POINT ÉMIS, EXACTEMENT. Sans lui, le dernier
   * arrondi s'arrêterait à son ancre de sortie et laisserait un trou de la
   * largeur d'une ancre — la jonction qu'on vient de soigner, rouverte au
   * dernier tour de boucle.
   */
  if (m > 0 && Math.hypot(subX[0]! - subX[m - 1]!, subY[0]! - subY[m - 1]!) > 0.01) {
    subX[m] = subX[0]!
    subY[m] = subY[0]!
    subR[m] = subR[0]!
    m++
  }
  return m
}

function smoothCenterline(n: number, quality: number, exact: boolean, ferme = false): number {
  if (exact || n <= 2) return copyCenterline(n)
  if (ferme && n >= 4) return smoothCenterlineFermee(n, quality)
  const maxSteps = Math.min(80, Math.ceil(BASE_SPLINE_STEPS * quality))
  ensureSub((n - 2) * (maxSteps + 1) + 2)
  subX[0] = rawX[0]!
  subY[0] = rawY[0]!
  subR[0] = rawR[0]!
  let m = 1
  for (let i = 1; i < n - 1; i++) {
    const cx = rawX[i]!
    const cy = rawY[i]!
    const cr = rawR[i]!
    const first = i === 1
    const last = i === n - 2

    // Ancres de l'arrondi : à mi-segment au plus, bornées à CORNER_CLAMP px
    // du sommet pour que les angles vifs entre longs segments restent vifs.
    const pxv = rawX[i - 1]!
    const pyv = rawY[i - 1]!
    const prv = rawR[i - 1]!
    const nxv = rawX[i + 1]!
    const nyv = rawY[i + 1]!
    const nrv = rawR[i + 1]!
    const l1 = Math.hypot(cx - pxv, cy - pyv)
    const l2 = Math.hypot(nxv - cx, nyv - cy)
    if (l1 < 1e-4 && l2 < 1e-4) continue

    // Angle du virage (sur les segments bruts).
    let angle = 0
    if (l1 > 1e-4 && l2 > 1e-4) {
      let dot = ((cx - pxv) * (nxv - cx) + (cy - pyv) * (nyv - cy)) / (l1 * l2)
      if (dot < -1) dot = -1
      else if (dot > 1) dot = 1
      angle = Math.acos(dot)
    }

    // Arrondi adaptatif : virage doux (geste courbe) → arrondi complet à
    // mi-segment ; virage brutal (pointe voulue) → arrondi serré CORNER_CLAMP.
    let dmax = Number.POSITIVE_INFINITY
    if (angle > 0.6) {
      const t = Math.min(1, (angle - 0.6) / 0.6)
      dmax = CORNER_CLAMP + (1 - t) * 60
    }
    const d1 = Math.min(l1 / 2, dmax)
    const d2 = Math.min(l2 / 2, dmax)
    const t1 = l1 > 1e-4 ? d1 / l1 : 0
    const t2 = l2 > 1e-4 ? d2 / l2 : 0
    const sx = first ? rawX[0]! : cx - (cx - pxv) * t1
    const sy = first ? rawY[0]! : cy - (cy - pyv) * t1
    const sr = first ? rawR[0]! : cr - (cr - prv) * t1
    const ex = last ? nxv : cx + (nxv - cx) * t2
    const ey = last ? nyv : cy + (nyv - cy) * t2
    const er = last ? nrv : cr + (nrv - cr) * t2

    // Point d'entrée de l'arrondi (le segment droit précédent s'y raccorde).
    const lx = subX[m - 1]!
    const ly = subY[m - 1]!
    if (Math.hypot(sx - lx, sy - ly) > 0.01) {
      subX[m] = sx
      subY[m] = sy
      subR[m] = sr
      m++
    }

    let steps = 1 + Math.floor(angle * 5 * quality)
    if (steps > maxSteps) steps = maxSteps
    for (let s = 1; s <= steps; s++) {
      const t = s / steps
      const u = 1 - t
      const w0 = u * u
      const w1 = 2 * u * t
      const w2 = t * t
      subX[m] = w0 * sx + w1 * cx + w2 * ex
      subY[m] = w0 * sy + w1 * cy + w2 * ey
      subR[m] = w0 * sr + w1 * cr + w2 * er
      m++
    }
  }
  // Dernier point exact du trait.
  if (Math.hypot(rawX[n - 1]! - subX[m - 1]!, rawY[n - 1]! - subY[m - 1]!) > 0.01) {
    subX[m] = rawX[n - 1]!
    subY[m] = rawY[n - 1]!
    subR[m] = rawR[n - 1]!
    m++
  }
  return m
}

let warnedFlatten = false

/**
 * Tableau de points → triplets compactés (l'inverse de `toInput`).
 *
 * Le 3e canal manquant vaut 0 : contrairement à une pression, **un rayon n'a
 * pas de valeur neutre** (0,5 est le milieu d'une échelle bornée, un rayon en
 * px n'a pas de milieu). 0 → écrêté au plancher → un cheveu : conservateur,
 * immédiatement lisible comme anormal, et surtout jamais un pâté. Mais c'est
 * une dégradation, donc elle se SIGNALE — même norme que le repli de
 * `order.ts` (leçon n°30). Pas de `throw` : cette fonction est atteignable
 * depuis la boucle de rendu, et perdre le canvas sur une assertion serait un
 * remède pire que le mal.
 */
function flattenPoints(pts: number[][]): Float32Array {
  const out = new Float32Array(pts.length * 3)
  let missing = 0
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!
    out[i * 3] = p[0]!
    out[i * 3 + 1] = p[1]!
    if (p[2] === undefined) missing++
    out[i * 3 + 2] = p[2] ?? 0
  }
  if (missing > 0 && !warnedFlatten) {
    warnedFlatten = true
    console.warn(
      `[tessellate] ${missing} point(s) sans rayon en régime baké → écrêtés au plancher. ` +
        `Un tracé baké porte (x, y, RAYON) — cf. bakeRadius().`,
    )
  }
  return out
}

/** Triplets compactés (traits stockés) → tableau de points perfect-freehand. */
/**
 * LE TRACÉ REÇU SE REFERME-T-IL VRAIMENT SUR LUI-MÊME ?
 *
 * C'est la garde de `BrushOptions.ferme` : le drapeau DÉCLARE, cette fonction
 * VÉRIFIE. Elle lit les deux bouts du tracé d'ENTRÉE — jamais la ligne centrale
 * lissée, qui ne se referme précisément pas (c'est le défaut n°1 que `ferme`
 * existe pour corriger, et le prendre pour juge serait la leçon n°77 à l'envers).
 *
 * ⚠️ TOLÉRANCE DÉRIVÉE DU TRACÉ, jamais un nombre en px : `polyPoints` referme
 * au BIT, `ellipsePoints` à ~10⁻¹⁶ près (`cos(a₀+2π) ≠ cos a₀`), un `Z` de
 * chemin SVG par `a + (b − a)`, qui ne rend pas `b`. Un milliardième de
 * l'étendue laisse neuf ordres de grandeur de marge au-dessus de ces trois-là et
 * reste très en deçà de tout écart qu'une main pourrait laisser.
 *
 * ⚠️ QUATRE POINTS AU MOINS. En dessous il n'y a pas de contour à refermer, et
 * l'amorce n'aurait rien à prélever.
 */
function contourFerme(rawPoints: number[][] | Float32Array): boolean {
  const plat = !Array.isArray(rawPoints)
  const n = plat ? (rawPoints as Float32Array).length / 3 : (rawPoints as number[][]).length
  if (n < 4) return false
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i < n; i++) {
    const x = plat ? (rawPoints as Float32Array)[i * 3]! : (rawPoints as number[][])[i]![0]!
    const y = plat ? (rawPoints as Float32Array)[i * 3 + 1]! : (rawPoints as number[][])[i]![1]!
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  const eps = (x1 - x0 + (y1 - y0)) * 1e-9
  const ax = plat ? (rawPoints as Float32Array)[0]! : (rawPoints as number[][])[0]![0]!
  const ay = plat ? (rawPoints as Float32Array)[1]! : (rawPoints as number[][])[0]![1]!
  const bx = plat ? (rawPoints as Float32Array)[(n - 1) * 3]! : (rawPoints as number[][])[n - 1]![0]!
  const by = plat ? (rawPoints as Float32Array)[(n - 1) * 3 + 1]! : (rawPoints as number[][])[n - 1]![1]!
  return Math.abs(bx - ax) <= eps && Math.abs(by - ay) <= eps
}

/**
 * NOMBRE DE POINTS D'AMORCE d'un contour fermé — le bout de queue qu'on fait
 * relire au filtre pour qu'il arrive CHAUD à la jonction.
 *
 * ⚠️ HUIT, ET LE CHIFFRE EST MESURÉ, pas choisi. Balayage de la sonde de
 * rasterisation sur un carré de 300 px et un cercle de rayon 240, aux deux
 * `streamline` que les brosses d'usine emploient :
 *
 *      amorce   carré (jonction/pairs)      cercle (jonction/arc)
 *        0      1,163  ·  1,215             0,986  ·  0,892
 *        8      1,043  ·  1,033             1,010  ·  1,005
 *       16      1,043  ·  1,033             1,010  ·  1,006
 *       32      1,043  ·  1,033             1,010  ·  1,006
 *
 * Huit points suffisent, seize n'achètent rien : la moyenne exponentielle a
 * convergé. (Le résidu du carré est le défaut n°2 — le sommet non arrondi — que
 * la passe de spline cyclique traite séparément.)
 *
 * ⚠️ ET UNE AMORCE PROPORTIONNELLE AU LISSAGE A ÉTÉ ESSAYÉE PUIS RETIRÉE. Sur la
 * plume calligraphique (`streamline` 0,65, le plus fort du dépôt) il reste 8,7 %
 * d'écart entre le coin de la jonction et ses pairs ; `8 + 48 · streamline`
 * points d'amorce — soit le double, écrêté au quart du contour — n'en retire
 * RIEN (8,7 % avant comme après). Le résidu n'est donc pas la convergence du
 * filtre : c'est le demi-pas d'écart entre la fin de l'amorce et le début du
 * contour, qui laisse le sommet de la jonction arrondi de 0,67 px de plus que
 * ses pairs (10,93 contre 10,26 px relevés). Le fermer demanderait de
 * ré-échantillonner le contour sur la grille du filtre, ce qui est un chantier
 * et pas un paramètre. Un réglage qui n'achète rien est une promesse vide
 * (leçon n°48) : il ne reste donc pas dans le code.
 *
 * ⚠️ ET IL EST PLAFONNÉ AU QUART DU CONTOUR, parce que le balayage a aussi
 * mesuré ce qui arrive quand l'amorce devient un TOUR : à 64 points sur un carré
 * qui en compte 65, elle recouvre la jonction elle-même et le rapport repart à
 * 1,255 puis 1,433. Une amorce n'est utile qu'aussi longtemps que le filtre met
 * à converger ; au-delà elle redevient du tracé.
 */
function amorceFermeture(n: number): number {
  return Math.min(8, Math.floor((n - 1) / 4))
}

function toInput(rawPoints: number[][] | Float32Array): number[][] {
  if (Array.isArray(rawPoints)) return rawPoints
  const count = rawPoints.length / 3
  const input = new Array<number[]>(count)
  for (let i = 0; i < count; i++) {
    input[i] = [rawPoints[i * 3]!, rawPoints[i * 3 + 1]!, rawPoints[i * 3 + 2]!]
  }
  return input
}

/**
 * DEUX POINTS BRUTS GARDENT LEUR PRESSION (constat A28 de l'atelier).
 *
 * `getStrokePoints` densifie un tracé de deux points en cinq, par
 * `lrp(p₀, p₁, i/4)` — un vecteur à DEUX composantes : les quatre points
 * fabriqués perdent la pression et prennent la valeur par défaut, 0,5. Une
 * touche posée à 0,8 sortait donc à 0,5 partout sauf sur son premier point. On
 * fait ici la même densification, AUX MÊMES POSITIONS (l'expression de `lrp`,
 * `A + (B − A)·t`, donc les mêmes bits), en interpolant la pression : la
 * bibliothèque reçoit cinq points et ne densifie plus rien.
 *
 * Tampon de MODULE, réécrit à chaque appel : `getStrokePoints` ne garde aucune
 * référence à ses entrées (il recopie les coordonnées) et ce fichier est
 * synchrone de bout en bout — aucune allocation sur le chemin du ruban vif.
 */
const DEUX_POINTS: number[][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]
/** L'entrée de la version 2 : jamais lue ni modifiée (cf. `buildProfile`). */
const AUCUNE_ENTREE: number[][] = []
function deuxPointsPresses(a: number[], b: number[]): number[][] {
  const d0 = DEUX_POINTS[0]!
  d0[0] = a[0]!
  d0[1] = a[1]!
  d0[2] = a[2]!
  for (let i = 1; i < 5; i++) {
    const t = i / 4
    const d = DEUX_POINTS[i]!
    d[0] = a[0]! + (b[0]! - a[0]!) * t
    d[1] = a[1]! + (b[1]! - a[1]!) * t
    d[2] = a[2]! + (b[2]! - a[2]!) * t
  }
  return DEUX_POINTS
}

/**
 * ═══ LE LISSAGE À CONSTANTE DE TEMPS — la saisie de l'échantillonnage v2 (A38a) ═══
 *
 * Ce que `getStrokePoints` fait PAR ÉCHANTILLON (`x += t·(p − x)`, `t` tiré du
 * StreamLine), fait ici PAR MILLISECONDE : le retard ne dépend plus de la
 * cadence du stylet. Par échantillon, il valait `pas·(1 − t)/t` — le pas étant
 * `vitesse / cadence`, un stylet à 60 Hz traînait quatre fois plus qu'à 240 Hz,
 * et une cadence irrégulière faisait onduler la ligne dans les virages (un
 * échantillon court y traîne moins qu'un long).
 *
 * LE FILTRE : `dx/dt = (p(t) − x)/τ`, résolu EXACTEMENT sur chaque intervalle en
 * supposant la main en ligne droite à vitesse constante entre deux
 * échantillons. Découper un intervalle en deux ne change donc rien au résultat —
 * c'est ce qui rend la ligne indépendante de la cadence (au dessin près de ce
 * que l'échantillonnage n'a pas vu : une courbe prise à 60 Hz a des cordes plus
 * longues, aucun filtre ne les rend). En régime établi le retard vaut `τ·v` :
 * nul à l'arrêt, donc la fin d'un trait, où la main ralentit, tombe où la pointe
 * s'est levée.
 *
 * `τ` est calé pour que, à la cadence de RÉFÉRENCE de 240 Hz (celle du stylet de
 * tous les bancs et de `stabilize.ts`), le retard soit exactement celui de
 * l'ancien filtre : `τ = Δt_ref·(1 − t)/t`. Un trait de la main au stylet à
 * cette cadence garde donc sa douceur ; seul ce qui dépendait de la cadence
 * disparaît. StreamLine 0 → `τ = 0` → la ligne est la main, au bit.
 *
 * Le PREMIER point passe tel quel (le trait part sous la pointe) ; un intervalle
 * nul ou négatif (deux échantillons au même instant) ne déplace pas la ligne —
 * c'est la solution exacte d'une main qui aurait sauté en un temps nul — mais la
 * main est mémorisée, et le point suivant rattrape l'écart.
 */
const DT_LISSAGE_REF = 1000 / 240

/** Constante de temps (ms) du lissage v2 pour un StreamLine donné ; 0 = aucun lissage. */
export function tauLissage(streamline: number): number {
  const t = 0.15 + (1 - streamline) * 0.85
  return t >= 1 ? 0 : (DT_LISSAGE_REF * (1 - t)) / t
}

/** État du lissage d'UN chemin de saisie (le canvas, l'essai du Studio) — jamais
 * partagé entre deux chemins (leçon n°55). `x, y` : la ligne lissée courante ;
 * `bx, by` : la main au dernier échantillon ; `t` : son instant ; `n` : 0 = geste
 * neuf, le prochain point passe tel quel. */
export interface EtatLissage {
  x: number
  y: number
  bx: number
  by: number
  t: number
  n: number
}

export function nouvelEtatLissage(): EtatLissage {
  return { x: 0, y: 0, bx: 0, by: 0, t: 0, n: 0 }
}

/**
 * Un échantillon de la main → la ligne lissée, écrite dans `e.x`, `e.y`.
 * CHEMIN CHAUD — une fois par point ingéré : une exponentielle, aucune
 * allocation.
 */
export function lisserPas(e: EtatLissage, x: number, y: number, tMs: number, tau: number): void {
  if (e.n === 0 || !(tau > 0)) {
    e.x = x
    e.y = y
    e.bx = x
    e.by = y
    e.t = tMs
    e.n = 1
    return
  }
  const dt = tMs - e.t
  if (dt > 0) {
    // e(t) = (e₀ + τ·v)·e^(−dt/τ) − τ·v, avec e = ligne − main et v la vitesse
    // de la main sur l'intervalle : la solution exacte pour une main rectiligne.
    const E = Math.exp(-dt / tau)
    const k = tau / dt
    const dx = x - e.bx
    const dy = y - e.by
    e.x = x + (e.x - e.bx + k * dx) * E - k * dx
    e.y = y + (e.y - e.by + k * dy) * E - k * dy
    e.t = tMs
  }
  e.bx = x
  e.by = y
  e.n++
}

/**
 * LES ÉCHANTILLONS DE LA VERSION 2 — les points rangés TELS QUELS (ils sont déjà
 * la ligne lissée, cf. `lisserPas`), sous la forme que `buildProfile` lit de
 * `getStrokePoints` : `point`, `pressure`, `distance`, `runningLength`.
 *
 * Ce qui change, et c'est tout le correctif du départ : AUCUN saut (la
 * bibliothèque jetait tout point tant que la longueur parcourue n'atteignait pas
 * `size`), une longueur parcourue VRAIE (elle y cumulait les distances au premier
 * point des points sautés — d'où le rayon plein posé à ~4 px de la pose), aucune
 * densification de deux points (elle en fabriquait cinq, sans leur pression).
 * Seuls les points CONFONDUS avec leur prédécesseur sont écartés, comme le fait
 * la bibliothèque : ils n'ont ni direction ni longueur.
 *
 * ⚠️ SAUF LE POINT SEUL (le tap) : il reçoit le second point que la bibliothèque
 * lui fabriquait — décalé de (1, 1), rapproché par son lissage —, AU BIT. C'est
 * lui qui oriente l'embout PLAT d'un tap : sans lui, le tap du Marqueur passait
 * d'un losange de 43 px à un disque de 30 (mesuré, `banc:tap`). Un tap garde sa
 * forme d'une version à l'autre ; `streamline` ne sert qu'à ce point-là.
 *
 * Bassin d'objets RÉUTILISÉS d'une tessellation à l'autre (le ruban vif en fait
 * une par frame) : aucune allocation en régime établi, là où la bibliothèque
 * rendait un objet neuf par point et par frame. Rend le NOMBRE d'échantillons —
 * le bassin, lui, peut être plus long.
 */
const V2: StrokePoint[] = []
const V2_VECTEUR: [number, number] = [0, 0]
function echantillonsV2(raw: number[][] | Float32Array, streamline: number): number {
  const plat = !Array.isArray(raw)
  const N = plat ? (raw as Float32Array).length / 3 : (raw as number[][]).length
  let n = 0
  let run = 0
  let px = 0
  let py = 0
  for (let i = 0; i < N; i++) {
    const x = plat ? (raw as Float32Array)[i * 3]! : (raw as number[][])[i]![0]!
    const y = plat ? (raw as Float32Array)[i * 3 + 1]! : (raw as number[][])[i]![1]!
    const p = plat ? (raw as Float32Array)[i * 3 + 2] : (raw as number[][])[i]![2]
    if (n > 0 && x === px && y === py) continue
    const d = n === 0 ? 0 : Math.hypot(x - px, y - py)
    run += d
    let s = V2[n]
    if (s === undefined) {
      s = { point: [0, 0], pressure: 0, distance: 0, runningLength: 0, vector: V2_VECTEUR }
      V2[n] = s
    }
    s.point[0] = x
    s.point[1] = y
    // Même repli que la bibliothèque pour une pression absente ou invalide
    // (`NaN >= 0` est faux) — sauf au premier point, où elle mettait 0,25 : un
    // point n'a pas de raison d'être plus fin parce qu'il est le premier.
    s.pressure = p !== undefined && p >= 0 ? p : 0.5
    s.distance = d
    s.runningLength = run
    px = x
    py = y
    n++
  }
  if (n === 1) {
    // L'arithmétique EXACTE de la bibliothèque : `lrp(P0, P0 + (1, 1), t)`, puis
    // la distance par `hypot(dy, dx)` — dans cet ordre, pour le bit.
    const t = 0.15 + (1 - streamline) * 0.85
    const x = px + (px + 1 - px) * t
    const y = py + (py + 1 - py) * t
    let s = V2[1]
    if (s === undefined) {
      s = { point: [0, 0], pressure: 0, distance: 0, runningLength: 0, vector: V2_VECTEUR }
      V2[1] = s
    }
    s.point[0] = x
    s.point[1] = y
    s.pressure = V2[0]!.pressure
    s.distance = Math.hypot(y - py, x - px)
    s.runningLength = s.distance
    n = 2
  }
  return n
}

/**
 * BAKAGE DU RAYON (moteur-ordre Temps 2, point 3 — le fix de la déformation,
 * leçon n°56).
 *
 * Problème : la largeur d'un trait n'est stockée NULLE PART. Elle est
 * recalculée à chaque tessellation, et elle dépend du tracé ENTIER par trois
 * canaux — la récurrence de pression simulée (souris/trackpad), les fuseaux
 * d'extrémité (fonction de la longueur parcourue) et le lissage streamline.
 * Découper produit donc des morceaux qui recalculent tout depuis leur propre
 * début : la pression repart à 0,5 (épais) → « gros pâtés » ; les fuseaux se
 * réappliquent à chaque bout → chaque morceau se termine en pointe d'aiguille.
 *
 * Solution : figer le RAYON EFFECTIF de chaque point avant de découper — et
 * pas seulement la pression, qui ne suffit pas :
 * - le fuseau ne se reconstruit pas depuis les points (il dépend de
 *   `runningLength`, non reconstructible : perfect-freehand SAUTE les premiers
 *   points d'un tracé tant que la longueur parcourue n'atteint pas `size`, et
 *   la distance enregistrée ne permet pas de retrouver ce qui a été sauté) ;
 * - ce même saut rend le rebakage NON NEUTRE : mesuré sur un geste humain à
 *   départ lent, un point disparaît et la ligne centrale glisse de 9,8 px.
 *
 * Le tracé baké porte donc `(x, y, rayon)` et se retessellise avec
 * `bakedBrush()` : la passe 1 le prend tel quel, sans jamais rappeler
 * perfect-freehand. Plus rien ne dépend du reste du tracé — exact PAR
 * CONSTRUCTION, et non plus « exact aux cas que le banc couvre ».
 *
 * Le rayon est stocké à l'échelle 1 et SANS le plancher de 0,05 px : le
 * Thickness Lock (`radiusScale`) le remet à l'échelle au rendu, exactement
 * comme il le faisait via `size` et `minRadius` sur le chemin normal.
 *
 * Hors chemin chaud : appelé au moment d'une DÉCOUPE (geste utilisateur),
 * jamais par frame — d'où l'allocation assumée.
 */
export function bakeRadius(rawPoints: number[][] | Float32Array, opts: BrushOptions): Float32Array {
  if (opts.bakedRadius) {
    // Déjà baké : copie. Cas NOMINAL, pas une erreur — recouper un morceau
    // déjà découpé doit marcher, et le rayon est déjà la bonne grandeur.
    return Array.isArray(rawPoints) ? flattenPoints(rawPoints) : Float32Array.from(rawPoints)
  }
  // `radiusScale: 1` FORCÉ, pas seulement supposé : le contrat de cette
  // fonction est « rayon stocké à l'échelle 1 », et toute l'algèbre du
  // Thickness Lock en dépend. Or le geste naturel de l'appelant qui écrira la
  // découpe est `bakeRadius(s.points, tessOptionsFor(s))` — dont l'`opts`
  // porte `radiusScale = mult`. Le facteur serait alors CUIT dans le rayon
  // puis réappliqué au rendu : à ×10 de zoom, un trait verrouillé découpé
  // sortirait 100 fois trop épais. Contrat vrai par construction.
  // ⚠️ `originShift: undefined` FORCÉ, pour la MÊME raison que `radiusScale: 1`
  // juste au-dessus : ce que cette fonction rend part dans le DOCUMENT. Un
  // décalage d'ancre est une décision de la FRAME ; cuit dans les points d'un
  // morceau découpé, il déplacerait ce morceau une fois pour toutes, et le
  // déplacement grandirait avec le zoom auquel la découpe a été faite. Contrat
  // vrai par construction, pas par discipline d'appelant.
  const n = buildProfile(rawPoints, { ...opts, radiusScale: 1, originShift: undefined }, false)
  const out = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    out[i * 3] = rawX[i]!
    out[i * 3 + 1] = rawY[i]!
    out[i * 3 + 2] = rawR[i]!
  }
  return out
}

/** Réglages de brosse à appliquer aux points issus de `bakeRadius`. */
export function bakedBrush(opts: BrushOptions): BrushOptions {
  return { ...opts, bakedRadius: true }
}

/** Résultat d'une simplification : la polyligne retenue et ce qu'elle a coûté. */
export interface SimplifyResult {
  /** Triplets (x, y, RAYON) retenus. Le tableau SOURCE lui-même quand rien n'a
   * été retiré — l'appelant qui veut une copie la fait (cf. `bakeRadius`). */
  points: Float32Array
  /** Écart maximal, en px de dessin, entre un sommet SUPPRIMÉ et la polyligne
   * qui le remplace — en position OU en rayon (cf. `simplifyBaked`). EXACT et non estimé : quand Douglas-Peucker ferme un
   * intervalle [a, b], c'est qu'aucun de ses sommets intérieurs ne sera retenu,
   * donc le segment (a, b) contre lequel il vient de les mesurer EST une arête
   * du résultat. La grandeur tombe donc du calcul, sans la seconde boucle en
   * O(n × m) qu'une mesure a posteriori demanderait. */
  deviation: number
}

/**
 * SIMPLIFICATION d'un tracé BAKÉ (vague 6, T16) — Douglas-Peucker sur (x, y),
 * le rayon des sommets retenus recopié TEL QUEL.
 *
 * Le mur de la rangée est nommé au plan : un tracé porte son rayon baké PAR
 * POINT (leçon n°59), donc simplifier c'est rééchantillonner une LARGEUR et pas
 * seulement une polyligne. La réponse tient en une contrainte : on ne FABRIQUE
 * aucun point. Douglas-Peucker ne sait que SUPPRIMER des sommets, si bien que
 * chaque survivant garde le rayon exact qu'il portait — aucune interpolation de
 * largeur, aucun rebakage, et pas un appel à perfect-freehand. Ce qui bouge est
 * la ligne CENTRALE, et de moins que `tolerance` par construction.
 *
 * `tolerance` est en **px de dessin** — l'unité de `baked` ET de `brush.size`,
 * toutes deux mesurées à l'échelle du zoom auquel le trait a été tracé. La même
 * valeur vaut donc la même fraction d'épaisseur sur un trait fait à ×1 et sur un
 * trait fait à ×100 ; une tolérance en px monde ou en px écran n'aurait pas
 * cette propriété (leçon n°50).
 *
 * ⚠️ LE RAYON COMPTE COMME LA POSITION (A28, garde du 30/09). Un sommet dont le
 * rayon s'écarte de l'interpolation linéaire de plus de `tolerance` est gardé,
 * même aligné sur la corde — même unité, même seuil. Sans lui, le corps d'un tap
 * fini (une paire de rayon plein posée SUR la corde de ~0,75 px entre deux bouts
 * de rayon nul) partait au premier « Simplifier » : rayon max 3,72 → 0 px, la
 * touche effacée. Et un sommet DOUBLÉ garde son jumeau : un point de contrôle
 * seul n'est pas un point de passage de la spline (cf. le bloc du plateau de
 * `buildProfile`) — garder un seul exemplaire perdrait le même corps au rendu.
 * Pour la MÊME raison, un résultat ne garde jamais UN seul point intérieur : à
 * trois points, la spline n'est qu'une quadratique d'un bout à l'autre et le
 * rayon du milieu n'atteint aucun sous-point (jeté de 40 px au Stylo 6,
 * tolérance 2 : rayon rendu 3,72 → 0,05). On garde alors son voisin d'origine.
 *
 * Les deux EXTRÉMITÉS sont toujours retenues : un tracé simplifié commence et
 * finit exactement où l'original commençait et finissait. Sans quoi la jonction
 * de deux morceaux d'une découpe s'ouvrirait, et l'embout de coupure (`capStart`
 * / `capEnd`) changerait de place.
 *
 * Itératif et non récursif : un geste de 12 s au stylet fait ~3 000 points, et
 * le pire cas de Douglas-Peucker est une profondeur égale au nombre de points.
 *
 * Hors chemin chaud : appelé sur commande de l'utilisateur, jamais par frame.
 */
export function simplifyBaked(baked: Float32Array, tolerance: number): SimplifyResult {
  const n = baked.length / 3
  // NEUTRE = COURT-CIRCUIT (leçon n°76) : à tolérance nulle on ne traverse pas
  // la machinerie réglée à zéro, on rend le tableau source lui-même.
  if (!(tolerance > 0) || n < 3) return { points: baked, deviation: 0 }
  const keep = new Uint8Array(n)
  keep[0] = 1
  keep[n - 1] = 1
  const tol2 = tolerance * tolerance
  let devMax2 = 0
  // Pile explicite d'intervalles [a, b] à examiner (paires empilées à plat).
  const pile: number[] = [0, n - 1]
  while (pile.length > 0) {
    const b = pile.pop()!
    const a = pile.pop()!
    if (b - a < 2) continue
    const ax = baked[a * 3]!
    const ay = baked[a * 3 + 1]!
    const ar = baked[a * 3 + 2]!
    const vx = baked[b * 3]! - ax
    const vy = baked[b * 3 + 1]! - ay
    const vr = baked[b * 3 + 2]! - ar
    const len2 = vx * vx + vy * vy
    let pire = -1
    let pireD2 = 0
    for (let i = a + 1; i < b; i++) {
      const px = baked[i * 3]! - ax
      const py = baked[i * 3 + 1]! - ay
      // Distance au SEGMENT et non à la droite, avec l'écrêtage en [0, 1] de
      // `strokeHitAt` et de la projection des Ciseaux : sur un tracé qui revient
      // sur lui-même (boucle, demi-tour) les deux bornes peuvent être
      // confondues, et la droite n'existe alors pas.
      let t = len2 > 0 ? (px * vx + py * vy) / len2 : 0
      if (t < 0) t = 0
      else if (t > 1) t = 1
      const dx = px - vx * t
      const dy = py - vy * t
      const dr = baked[i * 3 + 2]! - (ar + vr * t)
      const d2 = Math.max(dx * dx + dy * dy, dr * dr)
      if (d2 > pireD2) {
        pireD2 = d2
        pire = i
      }
    }
    if (pire < 0 || pireD2 <= tol2) {
      // Intervalle FERMÉ : (a, b) est une arête du résultat, et `pireD2` est
      // donc l'écart réel du sommet le plus éloigné qu'on vient de supprimer.
      if (pireD2 > devMax2) devMax2 = pireD2
      continue
    }
    keep[pire] = 1
    pile.push(a, pire, pire, b)
  }
  let interieurs = 0
  let dernier = 0
  for (let i = 1; i < n - 1; i++) {
    if (keep[i] === 1) {
      interieurs++
      dernier = i
    }
  }
  if (interieurs === 1 && n >= 4) keep[dernier + 1 < n - 1 ? dernier + 1 : dernier - 1] = 1
  for (let i = 1; i < n; i++) {
    if ((keep[i] === 1 || keep[i - 1] === 1) && baked[i * 3] === baked[i * 3 - 3] && baked[i * 3 + 1] === baked[i * 3 - 2]) {
      keep[i] = 1
      keep[i - 1] = 1
    }
  }
  let m = 0
  for (let i = 0; i < n; i++) m += keep[i]!
  if (m === n) return { points: baked, deviation: 0 }
  const out = new Float32Array(m * 3)
  let k = 0
  for (let i = 0; i < n; i++) {
    if (keep[i] === 0) continue
    out[k * 3] = baked[i * 3]!
    out[k * 3 + 1] = baked[i * 3 + 1]!
    out[k * 3 + 2] = baked[i * 3 + 2]!
    k++
  }
  return { points: out, deviation: Math.sqrt(devMax2) }
}

/** Extrait les points `[a, b)` d'un tableau de triplets (bornes incluses côté b). */
function slicePoints(pts: Float32Array, a: number, b: number): Float32Array {
  return pts.subarray(a * 3, Math.min(pts.length, b * 3))
}

/**
 * AIRE D'ENCRE d'un tracé = Σ rayon × longueur d'arc. C'est la grandeur
 * honnête pour comparer un tracé à ses morceaux, et elle a fallu deux
 * itérations pour être trouvée :
 *
 * - une MOYENNE est fausse : les morceaux partagent leur point de jonction,
 *   donc leur nombre total de points dépasse celui de l'original (60 → 71) et
 *   la moyenne chute de 15 % sans qu'aucune encre ait bougé ;
 * - une SOMME de pressions est aveugle : elle ignore les fuseaux, `minRadius`
 *   et le plancher — elle déclarait « ×1,016, excellent » sur des morceaux
 *   dont chaque extrémité était pincée à 0,05 px de rayon (relevé par la garde
 *   du chemin chaud) ;
 * - pondérer par la longueur d'ARC règle les deux d'un coup : un point de
 *   jonction dupliqué porte une distance nulle et ne compte pas, et le rayon
 *   fait entrer fuseaux et écrêtages dans la mesure.
 */
function inkArea(pts: Float32Array, opts: BrushOptions): number {
  const n = buildProfile(pts, opts)
  let a = 0
  for (let i = 1; i < n; i++) {
    const dx = rawX[i]! - rawX[i - 1]!
    const dy = rawY[i]! - rawY[i - 1]!
    a += ((rawR[i]! + rawR[i - 1]!) / 2) * Math.hypot(dx, dy)
  }
  return a
}

/**
 * Preuve exécutable du bakage (banc : `__encre.bake()`), en deux affirmations
 * qu'on ne veut pas se contenter de raconter :
 *
 * 1. **Le bakage ne déforme rien** : retesseller les points bakés donne la
 *    MÊME géométrie que l'original (même nombre de sommets, écart de position
 *    nul). Sinon le remède serait pire que le mal.
 * 2. **Il corrige bien la découpe** : couper le tracé BRUT en `k` morceaux fait
 *    exploser l'aire d'encre (chaque morceau rejoue la récurrence de pression
 *    depuis 0,5 = épais et se re-pince aux deux bouts par ses fuseaux) — les
 *    « gros pâtés » et le « chapelet de saucisses » ; couper le tracé BAKÉ la
 *    conserve exactement.
 */
export function bakeSelfTest(
  points: Float32Array,
  opts: BrushOptions,
  k = 12,
): {
  sommets: number
  ecartSommets: number
  ecartPosition: number
  ecartRayon: number
  aireOriginale: number
  ratioNaif: number
  ratioBake: number
  ecartLocalNaif: number
  ecartLocalBake: number
} {
  // Profil de référence de l'ORIGINAL : copié IMMÉDIATEMENT, avant tout autre
  // appel à `buildProfile` — l'échafaudage `rawX/rawY/rawR` est partagé, et
  // capturer ces repères plus bas les remplirait avec le profil BAKÉ, c'est-à-
  // dire avec le chemin qu'on prétend juger. La métrique deviendrait circulaire
  // (vérifié : un glissement de 20 px de la ligne centrale passait alors pour
  // parfait — relevé par la garde du chemin chaud).
  const refN = buildProfile(points, opts)
  const refR = Float32Array.from(rawR.subarray(0, refN))
  const oxs = Float32Array.from(rawX.subarray(0, refN))
  const oys = Float32Array.from(rawY.subarray(0, refN))
  const ref = tessellateStroke(points, opts)
  const refPos = Float32Array.from(ref.positions.subarray(0, ref.vertexCount * 2))
  const refCount = ref.vertexCount

  const baked = bakeRadius(points, opts)
  const bOpts = bakedBrush(opts)
  const gotN = buildProfile(baked, bOpts)
  let ecartR = 0
  for (let i = 0; i < Math.min(refN, gotN); i++) {
    const d = Math.abs(refR[i]! - rawR[i]!)
    if (d > ecartR) ecartR = d
  }
  const got = tessellateStroke(baked, bOpts)
  let ecart = 0
  const common = Math.min(refCount, got.vertexCount) * 2
  for (let i = 0; i < common; i++) {
    const d = Math.abs(refPos[i]! - got.positions[i]!)
    if (d > ecart) ecart = d
  }

  /**
   * Découpe en `k` morceaux, puis écart LOCAL de largeur : pour chaque point
   * d'un morceau, on compare son rayon à celui de l'original AU MÊME ENDROIT
   * DU PAPIER (plus proche point de la ligne centrale d'origine).
   *
   * Local et pas global : le défaut de la découpe naïve est un morceau GONFLÉ
   * au départ et PINCÉ aux bouts, et ces deux erreurs se compensent largement
   * dans une aire totale (mesuré : ×0,72 à ×1,08, ce qui aurait laissé croire
   * à un défaut mineur). L'œil, lui, voit les pâtés et les pointes.
   */
  const cut = (pts: Float32Array, o: BrushOptions): [number, number] => {
    const n = pts.length / 3
    const per = Math.max(2, Math.ceil(n / k))
    let area = 0
    let worst = 1
    for (let s = 0; s + 1 < n; s += per) {
      const seg = slicePoints(pts, s, Math.min(n, s + per + 1))
      if (seg.length < 6) continue
      area += inkArea(seg, o)
      const m = buildProfile(seg, o)
      for (let i = 0; i < m; i++) {
        const px = rawX[i]!
        const py = rawY[i]!
        const pr = rawR[i]!
        let best = 0
        let bestD = Infinity
        for (let j = 0; j < refN; j++) {
          const d = (oxs[j]! - px) ** 2 + (oys[j]! - py) ** 2
          if (d < bestD) {
            bestD = d
            best = refR[j]!
          }
        }
        if (best > 1e-6) {
          const ratio = pr > best ? pr / best : best / pr
          if (ratio > worst) worst = ratio
        }
      }
    }
    return [area, worst]
  }

  const aire = inkArea(points, opts)
  const [aNaif, wNaif] = cut(points, opts)
  const [aBake, wBake] = cut(baked, bOpts)
  return {
    sommets: refCount,
    ecartSommets: got.vertexCount - refCount,
    ecartPosition: ecart,
    ecartRayon: ecartR,
    aireOriginale: aire,
    ratioNaif: aire > 0 ? aNaif / aire : 0,
    ratioBake: aire > 0 ? aBake / aire : 0,
    /** Pire écart LOCAL de largeur d'un morceau vs l'original (1 = parfait). */
    ecartLocalNaif: wNaif,
    ecartLocalBake: wBake,
  }
}

/** Rayon maximal du dernier profil construit (sortie secondaire de `buildProfile`). */
let profileMaxR = 0

/**
 * Rayon du CORPS à la pression `p` — avant fuseaux, échelle et plancher. Une
 * seule expression pour la boucle de `buildProfile` et pour l'échantillon du
 * plateau (A28) : deux copies divergeraient au premier réglage (leçon n°66).
 */
function rayonCorps(p: number, opts: BrushOptions): number {
  return Math.max(opts.size * (0.5 - opts.thinning * (0.5 - p)), opts.minRadius ?? 0.35)
}

/**
 * Les deux rampes de fuseau appliquées à `r`, à la longueur parcourue
 * `parcouru` : `pointe + (1 − pointe)·t·(2 − t)`. À `pointe = 0` (le défaut)
 * l'expression se réduit exactement à `t·(2 − t)`, la rampe d'avant la tranche
 * — c'est ce qui rend le neutre bit-identique.
 *
 * ⚠️ `r` EST MULTIPLIÉ DEUX FOIS, dans cet ordre, et pas par le produit des
 * deux rampes : `(r·a)·b` et `r·(a·b)` diffèrent d'un ulp, et la boucle de
 * `buildProfile` garde ainsi ses bits. `rampes(1, …)` rend le multiplicateur.
 */
function rampes(
  r: number,
  parcouru: number,
  total: number,
  tStart: number,
  tEnd: number,
  pointe: number,
  /** La pointe du fuseau de DÉPART seulement (P1, plancher des fuseaux) ; par
   * défaut la même que celle de fin — l'expression d'avant, au bit. */
  pointeDepart = pointe,
): number {
  if (tStart > 0 && parcouru < tStart) {
    const t = parcouru / tStart
    r *= pointeDepart + (1 - pointeDepart) * t * (2 - t)
  }
  if (tEnd > 0) {
    const rem = total - parcouru
    if (rem < tEnd) {
      const t = rem / tEnd
      r *= pointe + (1 - pointe) * t * (2 - t)
    }
  }
  return r
}

/**
 * P1 — LA POINTE DU FUSEAU DE DÉPART sous le plancher des fuseaux : la rampe de
 * départ part de `min(corps, plancher)` au lieu de `pointe × corps` quand c'est
 * plus large (cf. `BrushOptions.plancherFuseau`).
 */
function pointeDepartPlancher(pointe: number, corps: number, plancher: number): number {
  const p = plancher >= corps ? 1 : plancher / corps
  return p > pointe ? p : pointe
}

/**
 * Pression de l'échantillon `i` — réelle, ou SIMULÉE par la récurrence de la
 * boucle de `buildProfile`, rejouée depuis le premier point (O(i)). Réservée à
 * l'échantillon du plateau, qui ne s'insère que sur un trait court.
 */
function pressionEn(pts: StrokePoint[], i: number, opts: BrushOptions): number {
  if (!opts.simulatePressure) return pts[i]!.pressure
  let sp = SIM_PRESSURE_START
  for (let j = 0; j <= i; j++) sp = stepSimPressure(sp, pts[j]!.distance, opts.size)
  return sp
}

/**
 * Les deux échantillons NATURELS que moyenne le sous-point `j` de
 * `smoothCenterline` sur un tracé droit : le premier point, puis le milieu de
 * chaque paire intérieure `(j, j + 1)`, puis le dernier — et à deux ou trois
 * points, les deux bouts seuls (la spline n'a alors qu'une quadratique, dont le
 * point du milieu n'est que le contrôle).
 */
function sousA(j: number, n: number): number {
  if (n < 4) return j === 0 ? 0 : n - 1
  return j === n - 2 ? n - 1 : j
}
function sousB(j: number, n: number): number {
  if (n < 4) return j === 0 ? 0 : n - 1
  return j === 0 ? 0 : j === n - 2 ? n - 1 : j + 1
}

/** Écart minimal (px de dessin) entre l'échantillon du plateau et l'échantillon
 * naturel qui le précède : en deçà de 1e-4 px, `smoothCenterline` fondrait les
 * deux sommets et l'échantillon ne serait jamais émis (cf. le bloc du plateau). */
const ECART_PLATEAU = 0.01

/**
 * PASSE 1 — remplit l'échafaudage `rawX/rawY/rawR` (ligne centrale + rayon par
 * point) et renvoie le nombre de points. UNE seule implémentation, appelée par
 * la tessellation ET par le bakage : deux copies de cette passe divergeraient
 * en silence, et c'est exactement le genre d'écart qui a produit la leçon n°56.
 *
 * Deux régimes :
 * - **normal** : perfect-freehand lisse la ligne (streamline), la pression est
 *   réelle (stylet) ou SIMULÉE par la vitesse (souris) via une récurrence,
 *   puis les fuseaux d'extrémité modulent le rayon selon la longueur parcourue ;
 * - **baké** (`opts.bakedRadius`) : les points SONT déjà la ligne centrale et
 *   portent leur rayon. On ne rappelle pas perfect-freehand du tout — ni
 *   lissage, ni pression, ni fuseau, ni longueur parcourue. C'est ce qui rend
 *   un morceau découpé exact : plus rien ne dépend du RESTE du tracé.
 *
 * `floorRadius = false` : ne pas appliquer le plancher dur de 0,05 px — réservé
 * au bakage, qui doit stocker le rayon à l'échelle 1 pour que le Thickness Lock
 * puisse le remettre à l'échelle au rendu.
 *
 * `plateau = false` : le tracé est EN COURS (cf. `tessellateStroke`) — pas
 * d'échantillon du plateau (A28, fin de fonction).
 *
 * CONTRAT SUR LES POINTS, à ne pas resserrer sans raison : d'un tableau de
 * tableaux, on ne lit QUE `p[0]`, `p[1]`, `p[2]` — ici comme dans
 * `flattenPoints` et dans perfect-freehand. Tout ce qui suit est ignoré, et des
 * points PLUS LONGS sont donc légitimes : le bloc d'essai du Brush Studio range
 * des 4-uplets `(x, y, pression brute, horodatage)` pour pouvoir rejouer la
 * VITESSE à chaque redessin (vague 4, tranches 4-5), et les passe tels quels
 * quand aucun réglage d'entrée n'est actif. Un `Float32Array`, lui, reste
 * strictement des triplets — c'est la forme rangée dans `StrokeRec.points`.
 */
function buildProfile(
  rawPoints: number[][] | Float32Array,
  opts: BrushOptions,
  floorRadius = true,
  plateau = true,
): number {
  let maxR = 0
  const scale = opts.radiusScale ?? 1
  /**
   * L'ANCRE DU ZOOM PROFOND, lue UNE fois — cf. `BrushOptions.originShift`.
   * C'est ICI qu'elle mord, et nulle part ailleurs — mais ce que « ici » achète
   * DIFFÈRE PAR BRANCHE, mesuré (garde P1T1) : sur le trait EN COURS
   * (`livePoints`, du f64), `rawX`/`rawY` sont le premier `Float32Array` de la
   * chaîne et le décalage est EXACT (0,000000 px jusqu'à 2²³) ; sur un trait
   * STOCKÉ, `Stroke.points` est DÉJÀ un `Float32Array` (types.ts) — la
   * quantification a eu lieu chez l'appelant, `rawX` est le SECOND f32, et le
   * décalage ne rend qu'une PARTIE de la précision (0,0076 à 0,27 px de résidu
   * selon la magnitude). C'est S1/S2 du plan (`docs/zoom-profond.md` §1.3), que
   * T2 traite en sortant le trait du champ. Absente, `ax` et `ay` valent zéro
   * et `v − 0` rend `v` au bit (±0 compris) : le neutre est le court-circuit,
   * pas une branche jumelle.
   */
  const shift = opts.originShift
  const ax = shift === undefined ? 0 : shift[0]
  const ay = shift === undefined ? 0 : shift[1]
  if (opts.bakedRadius) {
    // `number[][]` accepté ici aussi : sans ça, un appelant qui en passe un
    // tomberait dans le régime NORMAL et lirait le 3e canal comme une PRESSION
    // au lieu d'un rayon — un résultat faux, sans erreur ni trace. Le coût
    // (une conversion) ne concerne que ce cas, jamais le rendu d'un morceau.
    const src = Array.isArray(rawPoints) ? flattenPoints(rawPoints) : rawPoints
    const n = src.length / 3
    if (n === 0) {
      profileMaxR = 0
      return 0
    }
    ensureRaw(n)
    for (let i = 0; i < n; i++) {
      rawX[i] = src[i * 3]! - ax
      rawY[i] = src[i * 3 + 1]! - ay
      let r = src[i * 3 + 2]! * scale
      if (floorRadius && r < 0.05) r = 0.05
      rawR[i] = r
      if (r > maxR) maxR = r
    }
    profileMaxR = maxR
    return n
  }

  /**
   * ═══ L'AMORCE D'UN CONTOUR FERMÉ — le filtre doit arriver CHAUD à la
   * jonction (défaut n°1 de `BrushOptions.ferme`) ═══
   *
   * `getStrokePoints` lisse par une moyenne exponentielle qui DÉMARRE au premier
   * point : sa sortie traîne derrière l'entrée et n'atteint jamais le point de
   * départ. Sur un contour fermé, cela veut dire que la ligne centrale ne se
   * referme PAS — mesuré, le cercle de rayon 240 perdait 10,8 % d'encre à sa
   * jonction avec `streamline` 0,45, et le même chiffre exactement pour les deux
   * embouts (donc ce n'était pas les embouts).
   *
   * On fait relire au filtre les derniers points du contour AVANT son premier :
   * il arrive alors à la jonction dans l'état où il la QUITTE, et les deux bouts
   * de la ligne centrale coïncident. C'est le traitement standard d'un filtre
   * causal appliqué à un cycle.
   *
   * ⚠️ L'AMORCE EST JETÉE, elle ne devient JAMAIS de l'encre. On coupe la sortie
   * à la première position dont la longueur parcourue atteint celle de l'amorce,
   * et toutes les longueurs sont rebasées sur elle : `total` et les rampes de
   * fuseau parlent donc du CONTOUR, pas du contour plus sa queue. Sans ce
   * rebasage, un fuseau se serait replié sur une longueur qui n'existe pas.
   *
   * ⚠️ CE QU'ELLE COÛTE, DIT PLUTÔT QUE TU. Un tableau de `n + 8` sous-tableaux
   * au lieu de `n` : sur le chemin d'un trait RANGÉ, `toInput` en allouait déjà
   * un de `n` (il convertit le `Float32Array`), donc le surcoût est de huit
   * entrées. Sur le chemin VIF — la forme cristallisée qu'on édite sous ⌥ —
   * `toInput` ne copiait rien, et ce tableau-là est une allocation neuve par
   * frame ; elle est du même ordre que les quarante-neuf sous-tableaux que
   * `polygonePoints` alloue déjà à chaque `pointermove` de cette édition. Hors
   * contour fermé, rien de tout ceci ne s'évalue : une comparaison de booléen.
   */
  const fermeIn = opts.ferme === true && contourFerme(rawPoints)
  /**
   * VERSION 2 (A38a, cf. `BrushOptions.echantillonnage`) : les points rangés sont
   * déjà la ligne lissée, et `echantillonsV2` les prend tels quels. Rien de ce
   * qui suit jusqu'à `pts` ne s'y applique — ni l'amorce d'un contour fermé (elle
   * réchauffe un filtre qui n'existe plus ici), ni la densification de deux
   * points, ni `getStrokePoints` ; l'entrée n'est même pas recopiée. Hors version
   * 2 : une comparaison, et le chemin d'avant AU BIT.
   */
  const v2 = opts.echantillonnage === 2
  const nV2 = v2 ? echantillonsV2(rawPoints, opts.streamline) : 0
  let entree = v2 ? AUCUNE_ENTREE : toInput(rawPoints)
  let baseArc = 0
  if (fermeIn && !v2) {
    const k = amorceFermeture(entree.length)
    if (k > 0) {
      const queue = entree.slice(entree.length - 1 - k, entree.length - 1)
      for (let i = 1; i < queue.length; i++) {
        baseArc += Math.hypot(queue[i]![0]! - queue[i - 1]![0]!, queue[i]![1]! - queue[i - 1]![1]!)
      }
      baseArc += Math.hypot(entree[0]![0]! - queue[queue.length - 1]![0]!,
        entree[0]![1]! - queue[queue.length - 1]![1]!)
      entree = queue.concat(entree)
    }
  }
  // Deux points bruts : la pression est rendue avant que la bibliothèque ne la
  // perde (cf. `deuxPointsPresses`). Rien sous pression SIMULÉE, qui ignore le
  // canal, ni si une pression est invalide (le repli reste celui de la
  // bibliothèque). Hors de ce cas : une comparaison de longueur.
  if (entree.length === 2 && !opts.simulatePressure) {
    const a = entree[0]!
    const b = entree[1]!
    const pa = a[2]
    const pb = b[2]
    if (pa !== undefined && pa >= 0 && pb !== undefined && pb >= 0) entree = deuxPointsPresses(a, b)
  }
  const brut = v2 ? V2 : getStrokePoints(entree, { size: opts.size, streamline: opts.streamline })
  /**
   * LE PREMIER POINT DU CONTOUR DANS LA SORTIE — celui dont la longueur
   * parcourue atteint l'amorce. Recherche linéaire sur au plus huit points
   * d'entrée : le filtre n'en rend jamais plus qu'il n'en reçoit.
   */
  let depart = 0
  if (baseArc > 0) {
    while (depart + 1 < brut.length && brut[depart + 1]!.runningLength < baseArc) depart++
  }
  const pts = depart === 0 ? brut : brut.slice(depart)
  // Version 2 : le bassin peut être plus long que ce tracé-ci.
  const n = v2 ? nV2 : pts.length
  if (n === 0) {
    profileMaxR = 0
    return 0
  }
  // `+ 2` : la place de l'échantillon du plateau (A28, fin de fonction).
  ensureRaw(n + 2)
  // Les longueurs sont REBASÉES sur le début du contour : l'amorce n'a pas de
  // longueur pour ce qui suit (cf. le bloc ci-dessus). `arc0` vaut 0 hors
  // contour fermé, et l'arithmétique est alors celle d'avant AU BIT.
  const arc0 = depart === 0 ? 0 : pts[0]!.runningLength
  const total = pts[n - 1]!.runningLength - arc0
  // Sur un trait court, les fuseaux se réduisent pour ne jamais l'avaler.
  /**
   * ⚠️ SAUF LE FUSEAU DE DÉPART DU RUBAN VIF EN VERSION 2 (`plateau` faux = tracé
   * EN COURS), qui garde sa longueur réglée. Réduit à `0,4 × total`, il GRANDIT
   * avec le trait : un point posé à 2 px du départ s'affiche épais tant que le
   * trait est court, puis s'amincit quand `total` atteint `2,5 × taperStart` —
   * une encre montrée puis retirée à chaque trait, l'encre fantôme que la garde
   * a refusée au 2e jet d'A28. L'ancien échantillonnage la cachait par son saut
   * (rien d'affiché avant `size` px… puis le bulbe) ; sans le saut, il faut
   * que le rayon d'un point ne dépende que de SON abscisse. Le fuseau de FIN,
   * lui, ne rogne rien quand il grandit (le bout ne fait qu'avancer). Le trait
   * FINI garde la règle d'avant : un trait court y garde son corps, et le
   * relâché n'y fait qu'AJOUTER de l'encre au départ (`fini ⊇ dernière frame`).
   *
   * ⚠️ CET AJOUT EST LE PRIX DU FUSEAU FIXE, et il est MESURÉ (contre-garde A38,
   * `banc:ruban-vif` (B), rouge connu `A38-fuseau-depart`) : sur un trait plus
   * court que 2,5 fuseaux, le relâché raccourcit le fuseau et ÉPAISSIT le
   * départ, au-delà de ce qu'ajoute la version 1 (+ 0,05 disque) —
   *  - 12 boucles sur 1 056, toutes Plume calligraphique 30 sur R15 : jusqu'à
   *    0,166 disque contre 0,005 (souris, 0,9 tour, 2 500 px/s : 117,5 px²) ;
   *    en surface, jusqu'à 122,5 px² (stylet, 0,9 tour, 2 500 px/s : 0,113 disque) ;
   *  - 142 gestes courts ouverts sur 3 960 à 240 Hz, tous Plume calligraphique
   *    12 et 30 : pire en valeur 0,654 contre 0,515 (crochet de 30 px, 2 500
   *    px/s) ; plus grand ÉCART à la version 1 : 0,425 contre 0,119 (souris,
   *    crochet de 30 px, 300 px/s ; une droite de 30 px : 0,421 contre 0,127) ;
   *  - 54 sur 3 960 à 120 Hz (Plume calligraphique, Pinceau et Pinceau souple
   *    à 30) : pire en valeur 0,426 contre 0,330 ; plus grand écart 0,226
   *    contre 0,000.
   * Au fuseau RÉDUIT comme le trait fini, l'ajout retombe à la version 1 (0,000
   * à 0,005 disque sur ces boucles) mais l'encre FANTÔME revient : 0,024 à
   * 0,166 disque sur ces boucles, jusqu'à 0,150 sur ces gestes. Fantôme
   * pendant le tracé, ou ajout au lever : le CHOIX est au dossier de Reda. Pour
   * mesure, la version 1 ajoute elle-même au relâché d'un trait court jusqu'à
   * 1,37 disque — l'échantillon du plateau (A28), voulu.
   */
  const tStart = v2 && !plateau ? (opts.taperStart ?? 0) : Math.min(opts.taperStart ?? 0, total * 0.4)
  const tEnd = Math.min(opts.taperEnd ?? 0, total * 0.4)
  /**
   * Épaisseur RÉSIDUELLE au bout du fuseau (le « Tip » de Procreate), et le
   * levier par lequel un fuseau s'EFFACE — cf. le bloc de fermeture ci-dessous.
   * Constante du tracé, comme les deux longueurs ci-dessus : lue une fois, pas
   * à chaque point.
   */
  let pointe = opts.taperTip ?? 0
  /**
   * LES FUSEAUX S'EFFACENT QUAND LE TRACÉ SE REFERME SUR LUI-MÊME
   * (constat de Reda « la boucle n'est pas vraiment ronde », 2026-08-19).
   *
   * Sur un O, le départ et l'arrivée tombent au MÊME endroit. Les deux fuseaux
   * y ramènent la largeur à zéro côte à côte, et le rond finit en filet sur son
   * propre départ : mesuré à la plume, 7,9 % du tour sous 40 % de la largeur du
   * trait. C'est le seul endroit d'une boucle où l'œil ait une référence exacte
   * — les deux bords devraient coïncider — donc le seul où le défaut se lise
   * comme « pas rond ».
   *
   * ═══ CE QUE LA RÈGLE DIT EXACTEMENT ═══
   *
   * Pas « les deux bouts sont proches », mais **le tracé se referme ET repart
   * comme il est parti**. La distance seule prend un « P », un « B », un « D »
   * ou un hachurage aller-retour, qui repassent près de leur départ sans rien
   * refermer ; au pinceau, dont la fenêtre est la plus large, ils y tombaient
   * tous. C'est la continuité de TANGENTE qui fait la différence, et c'est elle
   * qui donne à la règle sa portée réelle.
   *
   * ═══ TROIS FACTEURS, ET AUCUN N'EST UN ÉCHELON ═══
   *
   * Le détail de chacun est au bloc de calcul, plus bas. Ce qu'il faut savoir
   * ici : ils sont TROIS, continus, et l'on retient le plus PROTECTEUR
   * (`max`) — jamais un prédicat franc. La raison est que le trait EN COURS est
   * re-tessellé à chaque frame et que deux de ces grandeurs CHANGENT pendant
   * qu'on dessine : un seuil net ferait disparaître les fuseaux d'une frame à
   * l'autre, et surtout rendrait deux gestes voisins radicalement différents.
   * Une version antérieure de ce bloc portait un tel prédicat sur la longueur,
   * et un rond de rayon 7,6 gardait ses fuseaux quand un rond de rayon 7,7 les
   * perdait entièrement.
   *
   * ⚠️ POLARITÉ (leçon n°117) : un trait OUVERT ne doit rien payer et rien
   * changer. Deux sorties le protègent — la brosse sans fuseau ne franchit même
   * pas le `if` ci-dessous, et le trait dont les bouts sont éloignés sort sur la
   * comparaison de distance. `tStart`/`tEnd` ne sont réécrits que dans la
   * fenêtre de fermeture, et seulement si le facteur retenu est < 1 : partout
   * ailleurs ils gardent leurs bits (banc, cas 3, 5a, 6a, 6c).
   *
   * ⚠️ La sensibilité des seuils est IMPRIMÉE par le banc (cas 8) plutôt que
   * recopiée ici : une table de mesures dans un commentaire survit au code
   * qu'elle décrivait (leçons n°104 et n°116).
   */
  if (tStart > 0 || tEnd > 0) {
    const seuil = tStart + tEnd
    /**
     * LES BOUTS DU GESTE, lus dans la forme où ils sont arrivés — et lus BRUTS,
     * pas sur la ligne lissée. C'est un correctif, pas une commodité :
     * `getStrokePoints` est un retard, et son dernier point TRAÎNE derrière la
     * main. Sur une boucle refermée EXACTEMENT, l'écart entre premier et dernier
     * points LISSÉS valait encore 8,7 px (mesuré, plume d'usine) — de quoi passer
     * sous le nez d'un seuil qui en vaut 12. Le lissage est notre filtre, pas
     * l'intention de l'utilisateur : « la main a-t-elle refermé sa boucle ? » se
     * demande à l'entrée. C'est la leçon n°77 prise dans l'autre sens — un filtre
     * ne doit pas non plus servir de JUGE à ce qu'on lui a demandé.
     */
    let x0, y0, x1, y1
    if (Array.isArray(rawPoints)) {
      const a = rawPoints[0]!
      const b = rawPoints[rawPoints.length - 1]!
      x0 = a[0]!; y0 = a[1]!; x1 = b[0]!; y1 = b[1]!
    } else {
      const k = rawPoints.length - 3
      x0 = rawPoints[0]!; y0 = rawPoints[1]!; x1 = rawPoints[k]!; y1 = rawPoints[k + 1]!
    }
    const dEcartX = x1 - x0
    const dEcartY = y1 - y0
    const ecart2 = dEcartX * dEcartX + dEcartY * dEcartY
    const fenetre = 2 * seuil
    // Comparaison au CARRÉ : la racine ne se paie que dans la fenêtre. `NaN` est
    // faux ici comme il l'était avec la distance, donc une entrée dégénérée
    // retombe sur le comportement d'avant, au bit.
    /**
     * LE GARDE COMPTE LES POINTS **BRUTS** — le tableau que les tangentes
     * LISENT — et pas `n` (la sortie LISSÉE de `getStrokePoints`). La garde
     * adverse a prouvé l'écart au TypeError : sur UN point posé (le geste le
     * plus banal de Reda), perfect-freehand fabrique n = 2 points lissés
     * pendant que `rawPoints[1]` n'existe pas — le bloc entrait, et la lecture
     * du voisin jetait hors de la frame (aucun catch dans le ticker). D'où :
     *  - `nBrut >= 3` : en dessous, `rawPoints[1]` / `[len − 2]` ne donnent pas
     *    deux segments DISTINCTS — à 2 points bruts exactement, les deux
     *    tangentes sont le même segment, `cos` vaut 1 par construction et
     *    `fAngle` serait tautologiquement permissif ;
     *  - les lectures de voisins vivent DANS ce bloc : un garde qui protège des
     *    lectures faites 20 lignes plus haut ne protège rien.
     */
    const nBrut = Array.isArray(rawPoints) ? rawPoints.length : (rawPoints.length / 3) | 0
    if (nBrut >= 3 && ecart2 < fenetre * fenetre) {
      /**
       * TROIS FACTEURS, ET AUCUN N'EST UN ÉCHELON — c'est la contrainte qui
       * commande la forme de ce bloc, pas une élégance.
       *
       * Le trait EN COURS est re-tessellé à CHAQUE frame, et `total` comme
       * `ecart` CHANGENT pendant qu'on dessine. Un prédicat franc sur l'un
       * d'eux ferait disparaître les deux fuseaux d'une frame à l'autre — dont
       * celui du DÉPART, à l'autre bout du geste, déjà dessiné. Pire, il rendrait
       * deux tracés voisins radicalement différents : à la version précédente de
       * ce bloc, un rond de rayon 7,6 gardait ses fuseaux et un rond de rayon 7,7
       * les perdait entièrement (relevé par la garde adverse). Chaque facteur va
       * donc de 0 à 1 continûment, et l'on prend le PLUS PROTECTEUR des trois.
       *
       * 1. `fEcart` — la fermeture géométrique. Le seuil EST la longueur d'encre
       *    que les fuseaux amincissent (`tStart + tEnd`) : c'est la seule
       *    grandeur qui réponde à la vraie question, « la zone amincie d'un bout
       *    touche-t-elle l'encre pleine de l'autre ? ». Elle se règle donc seule
       *    avec la brosse — 12 px à la plume d'usine, 33,6 px au pinceau.
       *
       * 2. `fCourt` — un tracé n'est une boucle que s'il est plusieurs fois plus
       *    long que l'écart qui le déclare fermé. Sans ce terme, « les deux bouts
       *    sont proches » serait vrai par construction du moindre petit trait,
       *    qui perdrait son fuseau et deviendrait un pâté à plat.
       *
       * 3. `fAngle` — **une boucle REPART comme elle est partie.** C'est ce qui
       *    distingue un « o » d'un « P », d'un « B » ou d'un hachurage, qui
       *    repassent près de leur départ sans rien refermer. Sans ce terme, la
       *    portée réelle de la règle n'aurait pas été « le O » mais « la majeure
       *    partie d'une écriture cursive » — au pinceau, dont la fenêtre vaut
       *    67 px, un P et un hachurage y tombaient tous les deux. Mesuré sur des
       *    formes types, tangentes lues sur le geste BRUT (le bloc des
       *    tangentes ci-dessous dit pourquoi la ligne lissée mentait) :
       *    boucles de 0,75 à 0,97 (sonde adverse jusqu'à 0,707) ; P, B, D vers
       *    0,10 ; hachurage à −1,00. La rampe [0,2 ; 0,6] passe entre les deux
       *    paquets — marge d'au moins 0,10 du côté des boucles, pas 0,31 :
       *    le chiffre confortable venait d'une mesure sur la ligne lissée.
       *
       * ⚠️ LIMITE CONNUE, ET ELLE N'EST PAS DANS CE FICHIER : sous prédiction
       * d'entrée active, `main.ts` ajoute des points EXTRAPOLÉS à la fin de
       * `rawPoints` juste avant la tessellation, et les retire après. Le
       * « dernier point du geste » lu ici est alors le point PRÉDIT, en avance
       * de l'horizon réglé, et l'encre commise au lâcher ne verra pas le même
       * `ecart` que le rendu vif. Dormant au défaut (`horizonMs = 0`), mais
       * réglable depuis le Studio : le jour où ce réglage sert, c'est
       * `predict.ts` qui doit dire combien de points il a ajoutés, ce que le
       * tessellateur ne peut pas deviner.
       */
      const fEcart = Math.max(0, Math.sqrt(ecart2) / seuil - 1)
      const fCourt = Math.min(1, Math.max(0, 2 - total / (4 * seuil)))
      // Les VOISINS des deux bouts, pour les tangentes — mêmes conventions
      // d'accès que les extrémités, et LUS ICI SEULEMENT : nBrut >= 3 les rend
      // sûrs, un accès hors du garde a déjà jeté sur un point posé.
      let xa, ya, xb, yb
      if (Array.isArray(rawPoints)) {
        const a2 = rawPoints[1]!
        const b2 = rawPoints[rawPoints.length - 2]!
        xa = a2[0]!; ya = a2[1]!; xb = b2[0]!; yb = b2[1]!
      } else {
        const k2 = rawPoints.length - 6
        xa = rawPoints[3]!; ya = rawPoints[4]!; xb = rawPoints[k2]!; yb = rawPoints[k2 + 1]!
      }
      /**
       * ⚠️ LES TANGENTES SE LISENT SUR LE GESTE BRUT, comme l'écart — et pour la
       * même raison, découverte deux fois. Prises sur la ligne LISSÉE, elles ne
       * sont pas comparables entre elles : celle d'arrivée porte sur un
       * échantillon, mais `getStrokePoints` saute les points tant que la
       * longueur parcourue n'atteint pas `size`, si bien que celle de DÉPART
       * porte sur une corde d'environ `size` px. Le cosinus dépendait donc de
       * la TAILLE DE BROSSE et du lissage, pas seulement de la forme : sur la
       * plume calligraphique (taille 12, StreamLine 0,65), un « P » montait de
       * 0,087 à 0,290 et se faisait rogner un quart de son fuseau.
       *
       * Sur le geste brut, à un échantillon de chaque côté, la séparation est
       * franche et ne dépend d'aucun réglage : lettres à fût et hachurages de
       * −1,00 à 0,10, boucles de 0,75 à 0,97. La rampe ci-dessous passe au
       * milieu, avec de la marge des deux côtés.
       */
      const ax = xa - x0
      const ay = ya - y0
      const bx = x1 - xb
      const by = y1 - yb
      const na = Math.sqrt(ax * ax + ay * ay)
      const nb = Math.sqrt(bx * bx + by * by)
      // Directions dégénérées : on ne conclut rien, donc on protège.
      const cos = na > 1e-9 && nb > 1e-9 ? (ax * bx + ay * by) / (na * nb) : -1
      const fAngle = Math.min(1, Math.max(0, (0.6 - cos) / 0.4))
      const f = Math.max(fEcart, fCourt, fAngle)
      /**
       * ═══ LE FONDU PORTE SUR LA PROFONDEUR DU FUSEAU, PAS SUR SA LONGUEUR ═══
       *
       * Raccourcir le fuseau NE L'EFFACE PAS continûment, et c'est un piège que
       * seul un balayage trouve. La rampe vaut `pointe + (1 − pointe)·t·(2 − t)`
       * avec `t = 0` au bout : le point terminal est donc pincé à zéro QUEL QUE
       * SOIT `tEnd`, fût-il de 0,03 px. Seul `tEnd == 0` exactement supprime le
       * pincement, si bien qu'un `f` qui tend vers 0 laissait un saut fini à
       * l'arrivée — mesuré, le rayon du dernier point sautait de 0,05 à 3,00 px
       * quand `total` franchissait le haut de la rampe de `fCourt`, soit 1,7 %
       * d'encre en un pas de rayon de 0,05 px.
       *
       * On garde donc la longueur et l'on remonte le PLANCHER : à `f = 0` la
       * pointe résiduelle vaut la pleine largeur, la rampe devient plate, et le
       * fuseau a disparu sans jamais avoir sauté. Entre les deux, il s'aplatit.
       *
       * `f === 1` n'écrit rien : le neutre est un court-circuit, jamais une
       * arithmétique réglée à l'identité (leçon n°76). Et la composition
       * respecte le réglage de l'utilisateur — à `f = 1` la pointe reste
       * exactement son `taperTip`.
       */
      if (f < 1) {
        pointe = pointe + (1 - pointe) * (1 - f)
      }
    }
  }
  let simPressure = SIM_PRESSURE_START
  /**
   * ═══ LA RAMPE DE DÉPART BORNÉE (A38, version 2 seulement) — `r(s) ≤ r₀ + s` ═══
   *
   * Un fuseau de départ plus RAIDE que 45° (`dr/ds > 1` : Feutre, Fusain, Pinceau
   * sec, Plume d'encrage… dès que la pression est tenue à la pose) pose des
   * disques qui débordent le disque de pose EN ARRIÈRE : de l'encre là où la
   * pointe n'est pas passée — mesuré jusqu'à 10 px au Feutre 30 appuyé. L'ancien
   * échantillonnage le cachait sous son saut des `size` premiers px (sa rampe
   * s'étalait sur la corde), la version 2 le montrait ; c'est aussi le bulbe que
   * la lame et le lasso tranchent (A39). Borné ici, AUCUN disque ne s'étend
   * derrière celui de la pose, sur un départ droit ; une rampe douce (`dr/ds ≤ 1`)
   * n'est pas touchée.
   *
   * `r₀` est le rayon du PREMIER échantillon, `s` la longueur parcourue VRAIE
   * (version 2), tous deux en px de dessin AVANT le Thickness Lock : la borne fait
   * partie de la forme de la brosse, comme les fuseaux dont les longueurs sont
   * elles aussi en px de dessin — et le bakage (échelle 1) la reproduit donc au
   * bit, à tout zoom. L'échantillon du plateau (A28, plus bas) n'y est PAS soumis :
   * la touche d'un tap EST là où la pointe s'est posée.
   *
   * ⚠️ `r₀` SUIT LA RÈGLE DE FERMETURE, et c'est un compromis MESURÉ DANS LES
   * DEUX SENS. Cette règle (plus haut) relève `pointe` quand le tracé repasse
   * près de son départ, et le ruban vif la RECALCULE à chaque frame : un crochet
   * qui revient vers son départ puis s'en écarte la monte puis la redescend, et
   * `r₀` avec elle — la tête déjà affichée grossit puis maigrit.
   *  - ENCRE FANTÔME (ce qu'une frame a montré et que le trait fini n'a pas) :
   *    0,071 disque contre 0,000 en version 1 sur UN rejeu de 3 960 (Plume
   *    d'encrage 6, souris, crochet de 120 px à 2 500 px/s, 240 Hz) — le rouge
   *    connu `A38-fermeture-vif` de `banc:ruban-vif`, attribué par rejeu. Le
   *    défaut est PRÉEXISTANT et plus fort en version 1 : 93 boucles sur 792 au-
   *    dessus de 0,05 disque chez la garde, pire 0,743 ; sur les 1 056 boucles
   *    du cas (B) du banc, 45 en version 1 (pire 0,230) contre 19 en version 2
   *    (pire 0,157).
   *  - ENCRE AJOUTÉE AU RELÂCHÉ (le trait fini hors de la dernière frame) : la
   *    fermeture n'en ajoute pas — sur ces 1 056 boucles, la version 2 reste à
   *    la version 1 + 0,05 disque, sauf 12 rejeux (Plume calligraphique 30 sur
   *    R15, jusqu'à 0,166 disque — 117,5 px² — et 122,5 px² en surface) qui
   *    relèvent du fuseau de départ
   *    FIXE du ruban vif, pas de cette règle : ils ne bougent pas quand on la
   *    neutralise (cf. `tStart`, plus haut, et ses chiffres).
   * L'autre choix — geler `r₀` sur le ruban vif en y prenant la pointe de la
   * brosse SANS la fermeture (le remède « a′ ») — a été REFUSÉ par la garde : il
   * ôtait le fantôme du crochet mais déplaçait le défaut au relâché, en plus
   * gros. Pendant le tracé d'une boucle presque fermée, un gros point au départ,
   * un étranglement, un cône — puis tout se remplit au lever : 187 boucles sur
   * 792 au-dessus de 0,05 disque, jusqu'à 0,431 disque, ~75 px² (Plume
   * calligraphique 12, stylet, R60 fermé à 90 %, 800 px/s : de l'écriture
   * normale) et, en surface, jusqu'à 390,8 px² (Pinceau sec 30, stylet, R60,
   * 0,9 tour, 2 500 px/s : 0,337 disque) ; au cas (B), 314 rejeux sur 1 056 où
   * il ajoute plus que l'arbre ET que la version 1, jusqu'à 0,428 disque
   * (74,5 px²) et, en surface, 389,5 px² (Pinceau sec 30, 0,336 disque). C'est
   * sa contre-preuve.
   * Hors de cette règle — tracé ouvert, brosse sans fuseau — le rayon d'un point
   * ne dépend que de SON abscisse et du premier point.
   */
  let r0Depart = 0
  // Une sémantique par version (leçon n°66) : le plancher n'existe qu'avec
  // l'échantillonnage v2, le seul que `makeBrush` lui associe ; sur un trait
  // d'avant, il est ignoré et la géométrie reste celle d'avant, au bit.
  const plancherF = v2 ? (opts.plancherFuseau ?? 0) : 0
  for (let i = 0; i < n; i++) {
    const p = pts[i]!
    // Le lissage de `getStrokePoints` a tourné sur les coordonnées d'ORIGINE,
    // en f64 : son erreur y vaut `L × 2⁻⁵³`, sans commune mesure avec le f32
    // qu'on protège. On décale sa SORTIE, qui est encore un f64.
    rawX[i] = p.point[0]! - ax
    rawY[i] = p.point[1]! - ay
    let pressure = p.pressure
    if (opts.simulatePressure) {
      simPressure = stepSimPressure(simPressure, p.distance, opts.size)
      pressure = simPressure
    }
    // Longueur parcourue REBASÉE (cf. l'amorce plus haut) : `arc0` vaut 0 hors
    // contour fermé, donc `p.runningLength - 0` est l'expression d'avant, au bit.
    // Corps puis rampes des fuseaux : les expressions d'avant la tranche A28,
    // extraites sans changer une opération (cf. `rayonCorps`, `rampes`).
    const parcouru = p.runningLength - arc0
    const corps = rayonCorps(pressure, opts)
    /**
     * P1 — le PLANCHER DES FUSEAUX (cf. `BrushOptions.plancherFuseau`) : la rampe
     * de DÉPART part de `m = min(corps, plancher)` — exactement une pointe de
     * fuseau (`taperTip`) relevée à `m / corps`. Absent : l'appel d'avant, au bit.
     *
     * POURQUOI LA POINTE, et pas un plancher posé sur le rayon : la rampe à
     * pointe reste CONCAVE (`a + (1 − a)·t(2 − t)`), et la borne `r ≤ r₀ + s` aussi
     * — leur minimum l'est, le contour du départ n'a ni cassure ni cou. Mesuré par
     * `banc:harmonie` A38-1a (crans du départ, témoin 18 sur 99 traits) : un
     * `max(r, m)` y laissait 42 crans, une somme quadratique pondérée 40 (creux
     * 0,56 px), un maximum lisse 42 (creux 0,66) — tout plancher posé APRÈS la
     * rampe fait un genou CONVEXE là où elle le croise.
     *
     * LE DÉPART SEULEMENT : la pointe du fuseau de FIN n'est pas touchée. Au bout
     * VIF du ruban (le fuseau de fin, qui suit la pointe), un plancher montrait sa
     * tête à chaque image hors du trait fini dans les crochets rapides — la spline
     * du posé coupe le coin là où la dernière image s'arrêtait (`banc:ruban-vif`
     * (F) v2 à 240 Hz, Stylo bille 2,5 : jusqu'à 0,380 disque d'encre fantôme
     * contre 0,230 en version 1, 16 rejeux au-dessus).
     *
     * Le prix, nommé : `r₀ = m`, et la borne `r ≤ m + s` laisse les disques
     * suivants border le point de pose en arrière jusqu'à `m` (le disque de pose
     * lui-même) — le départ est une goutte de `2m` de large au lieu d'un cheveu,
     * puis la rampe à 45° au plus, comme avant.
     */
    let r = plancherF > 0
      ? rampes(corps, parcouru, total, tStart, tEnd, pointe, pointeDepartPlancher(pointe, corps, plancherF))
      : rampes(corps, parcouru, total, tStart, tEnd, pointe)
    if (v2) {
      if (i === 0) r0Depart = r
      else if (r > r0Depart + parcouru) r = r0Depart + parcouru
    }
    // Thickness Lock appliqué EN FIN de calcul, pas via `size` : voir le
    // commentaire de `radiusScale`. `max(a,b)·s = max(a·s, b·s)` pour s > 0,
    // donc l'ancienne mise à l'échelle de `size`/`minRadius` est reproduite à
    // l'identique — mais SANS contaminer le seuil de longueur minimale ni la
    // récurrence de pression, qui lisent `size` eux aussi.
    r *= scale
    if (floorRadius && r < 0.05) r = 0.05
    rawR[i] = r
    if (r > maxR) maxR = r
  }
  /**
   * ═══ LE PLATEAU QUE LES ÉCHANTILLONS NE PORTENT PAS (constat A28 de
   * l'atelier : un tap, ou une touche courte, ne laissait AUCUNE encre aux onze
   * brosses à fuseaux) ═══
   *
   * Le modèle CONTINU est juste : corps × rampe de départ × rampe de fin, les
   * fuseaux plafonnés à 40 % de la longueur chacun — il garde donc toujours un
   * plateau plein d'au moins 20 %, centré en `sP`. Ce sont ses ÉCHANTILLONS qui
   * le perdent : `getStrokePoints` saute tout point tant que la longueur
   * parcourue n'atteint pas `size` (son « TODO: Backfill »), si bien qu'un geste
   * plus court que la brosse n'a que ses deux bouts, pincés par la rampe (un tap
   * reçoit un second point fabriqué à ~0,8 px) ; et `smoothCenterline` ne passe
   * que par le premier point, les MILIEUX des paires intérieures et le dernier —
   * à trois points, celui du milieu n'est qu'un contrôle, son rayon plein
   * n'atteint aucun sous-point (jeté de 120 px en 3 points : 92,8 × 0,1 px).
   *
   * On ajoute au centre du plateau un échantillon SYNTHÉTIQUE dont le poids
   * s'annule quand les échantillons naturels le couvrent :
   *
   *     rayon = enveloppe(sP) + (1 − g) × corps(pression en sP)
   *
   * où `g` et `enveloppe` sont le multiplicateur de fuseau et le rayon (sans
   * échelle ni plancher) que la ligne DESSINÉE a déjà en `sP`, lus sur les
   * sous-points qu'émettra `smoothCenterline` (`sousA`/`sousB`), pas sur les
   * points bruts. À pression constante `enveloppe = g × corps` : l'échantillon
   * vaut le corps quel que soit `g`. Quand `g` atteint 1, il coïnciderait avec
   * l'enveloppe et n'est plus inséré : deux gestes voisins ne diffèrent pas d'un
   * saut, et tout trait dont le plateau est couvert — tout trait dense plus long
   * que ses fuseaux — sort AU BIT comme avant.
   *
   * ⚠️ RÉSERVÉ AU TRAIT FINI : jamais sur le ruban VIF (`plateau = false`). Le
   * 2e jet l'insérait aussi pendant le tracé, et la garde a mesuré de l'ENCRE
   * FANTÔME : le corps posé en `sP` près du point de pose, puis `tStart =
   * min(taperStart, 0,4·total)` qui grandit avec le trait et ronge après coup la
   * tête déjà affichée, puis, à la bascule, la rampe naturelle de la spline qui
   * reprend bien plus loin — une encre affichée puis retirée à chaque trait
   * (Pinceau souple 14 : demi-largeur 9,3 → 0,0 en ~80 ms au point de pose). Le
   * ruban vif reste donc celui d'avant la tranche, et le trait fini vaut sa
   * dernière frame PLUS cet échantillon.
   *
   * ⚠️ PAS NON PLUS sur un contour FERMÉ ni sur une ligne centrale EXACTE :
   * `sousA`/`sousB` décrivent la spline OUVERTE de `smoothCenterline`, alors que
   * `smoothCenterlineFermee` émet d'autres sous-points (`mid(0, 1)`,
   * `mid(n − 2, n − 1)`) et que `copyCenterline` n'en fabrique aucun. Un contour
   * fermé n'a de toute façon pas de fuseau (`brosseFermee`).
   *
   * ⚠️ DANS LE PROFIL BRUT, ET DOUBLÉ. Un point de contrôle doublé est un point
   * de passage : seul, la spline passerait à côté de son rayon ; doublé, la
   * quadratique qui y arrive s'y termine (`l2 = 0`) et le second exemplaire est
   * dédoublonné (d'où `ECART_PLATEAU`). Et dans le profil parce que c'est ce que
   * rend `bakeRadius` : l'ÉCRAN, le BAKÉ (morceaux de découpe, simplification),
   * la gomme (`sommetDansEncre`) et l'export voient la MÊME touche — un tap
   * gommé ou découpé ne bouge pas. Le rayon est calculé sans échelle ni plancher
   * PUIS mis à l'échelle et planché comme les échantillons naturels : le bakage
   * (échelle 1, sans plancher) le reproduit au bit.
   *
   * ⚠️ LE PRIX, MESURÉ ET ARBITRÉ (A28, 3e jet) : un sommet ajouté au profil
   * change les arcs de ses voisins, donc sur un geste court et COURBE la ligne
   * centrale finale n'est pas tout à fait celle de la dernière frame du ruban vif
   * (~0,7 px dans un crochet de rayon 12 tracé vite) — au relâché, un liseré
   * peut disparaître à l'intérieur du virage : 3 gestes sur 1 980 au-delà de
   * 0,02 disque de corps, 0,035 au pire. L'autre option — poser l'échantillon
   * APRÈS le lissage, sur la ligne déjà dessinée — n'ôte jamais rien au relâché,
   * mais le baké ne redonne plus l'écran (jusqu'à 0,45 disque : un tap gommé ou
   * découpé bougeait). L'orchestrateur a retenu celle-ci ; `banc:ruban-vif`
   * tient la tolérance (0,05 disque) et l'égalité écran ≡ baké.
   *
   * Coût : une comparaison pour une brosse sans fuseau ; sinon une recherche
   * dichotomique et quatre rampes, puis — seulement si l'on insère, donc sur un
   * trait court — un décalage des tampons et au plus six rejeux de la pression
   * simulée. Aucune allocation.
   */
  let nOut = n
  if ((tStart > 0 || tEnd > 0) && n >= 2 && plateau && !fermeIn && opts.exactCenterline !== true) {
    const sP = (tStart + (total - tEnd)) / 2
    // `k` : le dernier échantillon naturel à ou avant `sP` (longueurs
    // strictement croissantes : la bibliothèque saute les points confondus).
    let k = 0
    let hi = n - 1
    while (hi - k > 1) {
      const mi = (k + hi) >> 1
      if (pts[mi]!.runningLength - arc0 <= sP) k = mi
      else hi = mi
    }
    // `j` : le sous-point qui précède `sP` — celui de `k − 1` le précède
    // toujours, le suivant au plus un pas plus loin.
    const nS = n >= 4 ? n - 1 : 2
    let j = n >= 4 && k > 1 ? k - 1 : 0
    while (j + 2 < nS && (pts[sousA(j + 1, n)]!.runningLength + pts[sousB(j + 1, n)]!.runningLength) / 2 - arc0 <= sP) j++
    const a0 = sousA(j, n)
    const b0 = sousB(j, n)
    const a1 = sousA(j + 1, n)
    const b1 = sousB(j + 1, n)
    const la0 = pts[a0]!.runningLength - arc0
    const lb0 = pts[b0]!.runningLength - arc0
    const la1 = pts[a1]!.runningLength - arc0
    const lb1 = pts[b1]!.runningLength - arc0
    const w = (sP - (la0 + lb0) / 2) / ((la1 + lb1) / 2 - (la0 + lb0) / 2)
    // P1 : la pointe de départ du plancher, lue au corps de l'échantillon `k`
    // pour le multiplicateur, au corps de chaque échantillon pour l'enveloppe —
    // les mêmes rampes que la boucle ; absent, la pointe d'avant (au bit). Lue
    // seulement si l'une des quatre abscisses tombe dans le fuseau de départ —
    // `rampes` n'y lit `pointeDepart` que sous `parcouru < tStart` : ailleurs le
    // résultat est le même au bit, sans rejouer la pression (`pressionEn` est
    // O(k), et ce site passe à chaque tessellation d'un trait fini long).
    const pdP = plancherF > 0 && (la0 < tStart || lb0 < tStart || la1 < tStart || lb1 < tStart)
      ? pointeDepartPlancher(pointe, rayonCorps(pressionEn(pts, k, opts), opts), plancherF)
      : pointe
    const g0 = (rampes(1, la0, total, tStart, tEnd, pointe, pdP) + rampes(1, lb0, total, tStart, tEnd, pointe, pdP)) / 2
    const g1 = (rampes(1, la1, total, tStart, tEnd, pointe, pdP) + rampes(1, lb1, total, tStart, tEnd, pointe, pdP)) / 2
    const g = g0 + (g1 - g0) * w
    if (g < 1) {
      const ca0 = rayonCorps(pressionEn(pts, a0, opts), opts)
      const cb0 = rayonCorps(pressionEn(pts, b0, opts), opts)
      const ca1 = rayonCorps(pressionEn(pts, a1, opts), opts)
      const cb1 = rayonCorps(pressionEn(pts, b1, opts), opts)
      const e0 = (rampes(ca0, la0, total, tStart, tEnd, pointe, plancherF > 0 ? pointeDepartPlancher(pointe, ca0, plancherF) : pointe) +
        rampes(cb0, lb0, total, tStart, tEnd, pointe, plancherF > 0 ? pointeDepartPlancher(pointe, cb0, plancherF) : pointe)) / 2
      const e1 = (rampes(ca1, la1, total, tStart, tEnd, pointe, plancherF > 0 ? pointeDepartPlancher(pointe, ca1, plancherF) : pointe) +
        rampes(cb1, lb1, total, tStart, tEnd, pointe, plancherF > 0 ? pointeDepartPlancher(pointe, cb1, plancherF) : pointe)) / 2
      const lk = pts[k]!.runningLength - arc0
      const f = (sP - lk) / (pts[k + 1]!.runningLength - arc0 - lk)
      const pk = pressionEn(pts, k, opts)
      const corps = rayonCorps(pk + (pressionEn(pts, k + 1, opts) - pk) * f, opts)
      let rp = (e0 + (e1 - e0) * w + (1 - g) * corps) * scale
      if (floorRadius && rp < 0.05) rp = 0.05
      // Position : sur la corde k → k + 1, à la même fraction de longueur
      // parcourue — décalée en f64, comme les échantillons naturels.
      const pA = pts[k]!.point
      const pB = pts[k + 1]!.point
      const ux = pB[0]! - pA[0]!
      const uy = pB[1]! - pA[1]!
      const seg = Math.hypot(ux, uy)
      const fp = f * seg < ECART_PLATEAU && seg > 2 * ECART_PLATEAU ? ECART_PLATEAU / seg : f
      const qx = pA[0]! + ux * fp - ax
      const qy = pA[1]! + uy * fp - ay
      rawX.copyWithin(k + 3, k + 1, n)
      rawY.copyWithin(k + 3, k + 1, n)
      rawR.copyWithin(k + 3, k + 1, n)
      rawX[k + 1] = qx
      rawX[k + 2] = qx
      rawY[k + 1] = qy
      rawY[k + 2] = qy
      rawR[k + 1] = rp
      rawR[k + 2] = rp
      if (rp > maxR) maxR = rp
      nOut = n + 2
    }
  }
  profileMaxR = maxR
  return nOut
}

/**
 * PLANS DE COUPE du tracé en cours de tessellation (px de dessin). Au niveau
 * module comme le reste des tampons de ce fichier : la tessellation est sur le
 * chemin pointeur→pixel, elle n'alloue rien et ne crée aucune fermeture par
 * appel. Écrits en tête de `tessellateStroke`, lus dans sa seule boucle de
 * sommets, jamais entre deux appels — pas de ré-entrance possible (le module
 * est synchrone de bout en bout).
 *
 * Convention : `n` est la normale INTÉRIEURE (elle pointe vers la matière du
 * morceau), si bien qu'un sommet est « derrière le plan » quand
 * `dot(sommet − p, n) < 0`.
 */
let cutSOn = false
let cutSpx = 0
let cutSpy = 0
let cutSnx = 0
let cutSny = 0
let cutEOn = false
let cutEpx = 0
let cutEpy = 0
let cutEnx = 0
let cutEny = 0
/**
 * Le plan a-t-il été FOURNI par le découpeur (`cutStartDir`/`cutEndDir`) plutôt
 * que deviné ? Ce n'est pas qu'une provenance : c'est ce qui commande la
 * FENÊTRE du rabattement, et le pourquoi est au bloc `netCut` (« LA FENÊTRE
 * D'UN PLAN FOURNI »). Faux sur toute coupe longitudinale, donc sur tout ce qui
 * existait avant ces deux champs.
 */
let cutSFourni = false
let cutEFourni = false

/**
 * TAMPONS DU CLIP DE POLYGONE — deux jeux, en ping-pong entre les demi-plans.
 *
 * Deux clients, et c'est le second qui fixe la taille : le rabattement d'un QUAD
 * de morceau coupé (4 sommets, 2 plans, au plus 6 en sortie) et le CLIP AU
 * VISIBLE (T3, `BrushOptions.fenetre`), qui clippe la COURONNE d'un disque —
 * jusqu'à `SEGMENT_TIERS[dernier] = 96` sommets — par les 2 plans de coupe PUIS
 * les 4 bords de la fenêtre, soit au plus 96 + 6 = 102 sommets. 112 places : la
 * marge est là pour qu'un dépassement soit impossible plutôt qu'improbable.
 * Au niveau module et jamais réalloués.
 */
/** Laisse du rabattement des QUADS, en rayons d'arc depuis la coupure. */
const QUAD_LAISSE = 1.4

const QCAP = 112
const qAx = new Float64Array(QCAP)
const qAy = new Float64Array(QCAP)
const qBx = new Float64Array(QCAP)
const qBy = new Float64Array(QCAP)

/**
 * LA LAISSE D'UN PLAN FOURNI, en multiples du rayon LOCAL : au-delà de tant
 * d'arc depuis le bout coupé, le plan ne tranche plus rien.
 *
 * Pourquoi une laisse d'ARC, et pas la grandeur cumulée `Σ|Δ·n|` qui vivait ici :
 * cette dernière est bornée par l'arc (`|Δ·n| ≤ |Δ|`), donc sa fenêtre était un
 * SUR-ensemble de `arc < r` et rouvrait la classe d'échec des 443 px. Pire, elle
 * PLAFONNE dès que le morceau court PARALLÈLEMENT au plan : mesuré sur un morceau
 * de rayon 20 qui tourne à 90° cinq pixels après sa coupure, `avance` se fige à 5
 * et la fenêtre ne se referme JAMAIS — le plan de DÉPART finissait par trancher à
 * plat l'embout de l'AUTRE bout, 200 px plus loin (210 px² d'encre valide
 * mangés, 2,3 %). L'arc, lui, ne plafonne pas : c'est la seule des trois
 * grandeurs qui croît toujours, donc la seule qui ferme à coup sûr.
 *
 * Pourquoi plus que 1 (`arc < r`, la règle d'avant, gardée telle quelle pour les
 * plans DEVINÉS) : sur un ruban transverse l'arc est GONFLÉ par le saut latéral
 * du premier segment — le ruban naît en pointe au point de frontière, puis
 * traverse la largeur du parent. Relevé sur la géométrie du banc (trait
 * horizontal de rayon 20, bande de pente 6) : `arc = 20,89` au sub-point 1 pour
 * `r = 20`, donc `arc < r` ferme AVANT le premier disque qui ait quelque chose à
 * trancher. Il faut ~1,46 r d'arc pour que le ruban ait fini de traverser.
 *
 * LA LAISSE EST EXACTEMENT LE CROCHET LE PLUS SERRÉ QU'ON PROTÈGE — c'est la
 * façon honnête de la lire, et elle dispense de la « régler ». La fenêtre est
 * ouverte tant que `arc < laisse · r` ; donc un morceau qui fait DEMI-TOUR et
 * revient frôler son propre plan AVANT `laisse` rayons d'arc se fait raser (la
 * classe des 443 px), et tout ce qui boucle plus large est protégé. Monter la
 * laisse, c'est élargir cet ensemble ; la baisser, c'est refermer la fenêtre
 * avant que le ruban transverse ait fini de traverser. Il n'y a pas de valeur
 * sans défaut, il y a une BANDE.
 *
 * ⚠️ CE COMMENTAIRE NE RECOPIE PLUS AUCUN CHIFFRE DE BANC, et c'est une décision
 * prise après que la même faute s'est produite TROIS FOIS dans la même journée
 * (leçon n°104, puis n°116) : une table de mesures recopiée ici survit au code
 * qu'elle décrivait. La dernière fois, sept cellules sur huit étaient périmées en
 * moins d'une heure — pas par négligence, mais parce qu'un second correctif dans
 * le même fichier avait changé toutes les valeurs.
 *
 * LES CHIFFRES VIVENT DANS `banc:plans-coupe`, où chaque cas IMPRIME sa valeur et
 * son témoin à chaque exécution. Ce qu'on écrit ici, c'est ce qui ne bouge pas :
 * la STRUCTURE de la règle, et quel cas défend quoi.
 *
 * ═══════════════ LES TROIS TERMES, ET CE QUI DÉFEND CHACUN ═══════════════
 *
 *     arc < max( r , min( PLAN_LAISSE · r , arcTotal − r(bout d'en face) ) )
 *
 *  · le PLANCHER à `r` — la règle d'ORIGINE, celle d'avant `PLAN_LAISSE`. Sans
 *    lui, un morceau plus court que son rayon voit sa fenêtre ne jamais s'ouvrir,
 *    ses deux bouts redeviennent RONDS et il emporte deux bulbes : c'est
 *    l'arrondi de coupure que `netCut` existe pour supprimer, et le constat
 *    fondateur de Reda. **Défendu par les cas 8 (oracle de SURPLUS) ET 11
 *    (l'embout du crochet)** — le sabotage du plancher fait tomber LES DEUX
 *    (−20,1 % / −22,9 % au cas 11), mesuré par contre-garde sur CE build.
 *    ⚠️ ET IL SE PAIE, sur un seul régime : un morceau COURT détaché près d'un
 *    BOUT ROND. Le plancher y remonte la fenêtre à `r` alors que la laisse seule
 *    la laissait à `1,4 r` ; le plan tranche donc moins près de la coupure et le
 *    morceau emporte quelques points de DÉBORD de plus (`banc:coupe-biais`
 *    cas 10, qui le reporte). L'échange est assumé dans ce sens-là et pas dans
 *    l'autre : le débord est de l'encre EN TROP qui suit le morceau, l'amputation
 *    est de l'encre DÉTRUITE. Il se retire en une ligne si Reda tranche autrement.
 *  · la LAISSE — au-delà, le plan ne tranche plus. Sans elle, un morceau qui
 *    s'éloigne puis revient LONGER son plan se fait raser loin de la coupure :
 *    c'est la famille des 443 px. **Défendue par les cas 2 ET 7.**
 *  · la BORNE DU BOUT D'EN FACE — le plan ne doit pas atteindre l'autre
 *    extrémité et raboter son embout. Sans elle, une recoupe DÉTRUIT de l'encre.
 *    **Défendue par le cas 6, et lui seul.**
 *
 * Les trois sont nécessaires — mais ce n'est PAS « un cas chacun », et la phrase
 * qui le disait était fausse. L'attribution ci-dessus est celle des sabotages
 * JOUÉS sur CETTE version, chacun retirant UN terme de l'expression :
 *   · plancher retiré → les cas 8 (11 061 px² au-delà des plans, borne 500)
 *     ET 11 (l'embout du crochet tombe de −20,1 % / −22,9 %) ;
 *   · laisse retirée  → les cas 2 (MANQUE 156 px², borne 50) ET 7 (297,25 px²
 *     retirés, borne 50) ;
 *   · borne retirée   → le cas 6 SEUL (MANQUE 77,5 px² contre un TÉMOIN de 6,0 à
 *     r = 20 ; le cas imprime aussi le couple à r = 60). Le cas 2 y reste VERT à
 *     8,5 px² et le cas 5 à 4,0 px² pour une borne de 50 : ni l'un ni l'autre ne
 *     défend cette borne, contrairement à ce qui était écrit ici et dans
 *     `banc-plans-coupe`.
 * Les valeurs vivent dans le banc, qui les imprime ; ce qui est écrit ici, c'est
 * QUEL cas tombe, pas combien il rend (leçon n°116).
 *
 * ⚠️ ET LE RAYON EST CELUI DU BOUT D'EN FACE, PAS LE RAYON LOCAL. Le prendre
 * local a été la cause COMMUNE de deux régressions : sur un ruban transverse —
 * qui s'effile en POINTE à ses frontières — le rayon local vaut jusqu'à la
 * demi-largeur du parent alors que le bout d'en face n'a AUCUN disque à
 * protéger ; la borne mordait donc là où il n'y avait rien à garder, et le plan
 * redevenait inerte sur une brosse épaisse coupée par une bande étroite.
 *
 * ═══════════ LA SECONDE BORNE : NE JAMAIS TOUCHER L'AUTRE BOUT ═══════════
 *
 * La laisse ne fait que la MOITIÉ du travail. Un morceau plus court qu'elle n'a
 * pas assez de longueur pour sortir de sa propre fenêtre : le plan atteint alors
 * son bout OPPOSÉ et rabote son embout. D'où `arcTotal − r(bout d'en face)`,
 * INCONDITIONNELLE — elle ne demande rien sur ce qu'il y a en face, c'est le
 * RAYON de ce bout qui le lui dit (une POINTE la désarme d'elle-même).
 *
 * Ce que cette borne ajoute, et ce qu'elle n'ajoute pas : par rapport à « la
 * laisse seule », elle ne change RIEN sur le ruban transverse, l'équerre et le
 * retour loin, et tout sur la RECOUPE et sur le morceau qui BOUCLE court. Les
 * valeurs sont imprimées par les cas 5 et 6 à chaque exécution du banc, avec
 * leur témoin ; aucune n'est recopiée ici.
 *
 * ═══════════ LA MARCHE — CE QU'ELLE ÉTAIT, CE QU'IL EN RESTE ═══════════
 *
 * L'HISTOIRE, parce qu'elle sera reprise. Un morceau plus court que sa fenêtre
 * n'a pas assez de longueur pour en sortir : le plan atteint alors son bout
 * OPPOSÉ et rabote son embout. Sur un morceau COUDÉ, `h` plafonne et l'embout
 * reste exposé même loin ; sur un morceau DROIT, `h ≈ arc` et le test `h < r` le
 * protège tout seul. Cette différence droit/coudé a coûté deux règles :
 *
 *  · une borne INCONDITIONNELLE `min(laisse·r, arcTotal − r)` fermait la marche
 *    mais rendait le plan inerte sur une brosse ÉPAISSE coupée par une bande
 *    ÉTROITE — le croissant de Reda, entier, revenu ;
 *  · la même borne CONDITIONNÉE à « le bout d'en face est une coupure » rendait
 *    le croissant, mais laissait un morceau à CROCHET terminal perdre 22,6 % de
 *    son embout — cinq fois le défaut qu'elle fermait. ⚠️ Ce 22,6 % est HÉRITÉ
 *    du build d'AVANT le rabattement des quads, jamais reproduit sur celui-ci :
 *    la contre-garde y rejoue le même régime à 1,7 % / 0,6 %.
 *
 * CE QUI LES A REMPLACÉES, et pourquoi ça ferme les deux : le PLANCHER à `r` (la
 * règle d'origine) garantit une fenêtre minimale dans TOUS les cas, donc plus
 * besoin de demander ce qu'il y a en face ; et la borne se fonde sur le rayon DU
 * BOUT D'EN FACE, donc elle est inerte là où ce bout est une POINTE (un ruban
 * transverse) et active là où c'est un DISQUE (un embout rond).
 *
 * CE QU'IL EN RESTE, et c'est le cas 11 du banc qui l'imprime : l'embout du
 * crochet perd moins de 5 % de son disque. Le « 22,6 % » de la règle conditionnée
 * est un chiffre HÉRITÉ (build d'avant le rabattement des quads) — rejoué sur ce
 * build, le même régime rend 1,7 % / 0,6 %. Le résidu n'est pas nul et le cas le
 * rapporte à chaque exécution.
 *
 * ═══════════ IL N'Y A PLUS DE DISCRIMINANT ═══════════
 *
 * Une version antérieure ne posait la seconde borne QUE si l'autre bout était
 * lui-même une COUPURE. Cette condition n'existe plus, et ce sont le PLANCHER à
 * `r` et le rayon DU BOUT D'EN FACE qui l'ont rendue inutile : le premier
 * garantit une fenêtre minimale partout, le second désarme la borne là où il n'y
 * a pas de disque à garder. Deux lectures du discriminant ont été essayées avant
 * eux, et les deux sont MESURÉES FAUSSES — elles restent écrites ici parce
 * qu'elles seront re-proposées :
 *
 *  · « conditionner au plan FOURNI d'en face » — à la recoupe, le bout d'en face
 *    est une coupure NEUVE, donc à plan DEVINÉ : la condition désarme la
 *    protection exactement là où elle sert (523,3 px² détruits, inchangés) ;
 *  · « conditionner à un PLAN d'en face » — un ruban transverse a TOUJOURS ses
 *    deux bouts coupés, donc la condition ne le protège jamais ; et sur un
 *    morceau qui TOURNE à moins d'un rayon du plan, bout d'en face rond, elle
 *    laissait l'embout perdre **22,6 % de sa surface, 2 538 px² à r = 60** — cinq
 *    fois le défaut de recoupe qu'elle servait à fermer. (Chiffre HÉRITÉ du build
 *    d'avant le rabattement des quads ; rejoué ici : 1,7 % / 0,6 %.)
 *
 * ⚠️ ET LE BOUT PLAT DU SURLIGNEUR N'EST PAS L'EXEMPLE QU'ON CROIT. On lisait
 * ici « il porte un plan (`clipEnd` vient de `capEnd === false`) » : c'est faux
 * au code. `capEnd === false` veut dire **COUPÉ**, pas plat ; l'embout marqueur
 * est `opts.tip === 'flat'`, un drapeau ORTHOGONAL, et à une vraie extrémité
 * `capEnd !== false` donc `clipEnd` est FAUX. Le surligneur n'est donc protégé ni
 * par ça ni par la fenêtre, mais par UNE ligne : `netCut: s.alpha >= 1`
 * (`main.ts:1044` et `1290`). Translucide, il n'a AUCUN plan — ni fenêtre, ni
 * rabattement de disque, ni rabattement de quad.
 *
 * ⚠️ CE N'EST PAS SUPPOSÉ, C'EST MESURÉ, parce que c'est la brosse qui a coûté
 * trois retours à Reda (leçon n°69). `banc:plans-coupe` cas 13 le rejoue à chaque
 * exécution : un trait translucide rend la MÊME géométrie, au sommet près, avec
 * et sans plans fournis — et le même trait en OPAQUE, lui, diffère. Le cas tombe
 * si l'on retire `netCut` de `clipStart`/`clipEnd` (sabotage joué).
 * L'autre garde-fou qu'on invoquait ici — « les quads ne sont jamais rabattus » —
 * est TOMBÉ dans ce même diff, et c'est pourquoi le cas 13 existe : il ne restait
 * plus qu'une protection au lieu de deux. Un trait OPAQUE à embout plat, lui,
 * existe (le remplissage, `main.ts:11328` ; toute brosse passée en
 * « Rectangulaire » au Brush Studio, `brushstudio.ts:1583`) : sa VRAIE extrémité
 * n'a pas de plan, donc rien ne la clippe, et sur une extrémité COUPÉE il est
 * traité comme n'importe quelle encre opaque.
 *
 * ═══════════ POURQUOI 1,4, ET PAS UN CHIFFRE ROND ═══════════
 *
 * Re-logé ici parce que le diff qui a réécrit ce bloc l'avait perdu, et que
 * c'est la règle la plus chère du chantier. 1,4 est pris à 8 % au-dessus d'une
 * borne BASSE mesurée : sous ~1,3 la fenêtre se referme avant qu'un ruban
 * transverse ait fini de traverser la largeur du parent (le plan redevient à
 * moitié inerte) ; à partir de 1,5 elle atteint le demi-tour que le cas 5
 * protège, et la perte y saute d'un coup. La bascule est FRANCHE — la fenêtre
 * est ouverte ou fermée, jamais entre les deux —, donc l'intervalle est une
 * CONTRAINTE et non un goût. Les valeurs sont celles que les cas 1, 2, 4 et 5
 * impriment ; aucune n'est recopiée ici.
 *
 * ⚠️ ET CORRECTION D'UNE AFFIRMATION QUI A ÉTÉ ÉCRITE ICI : j'avais d'abord posé
 * 2, « au milieu d'un plateau ». Le plateau était réel, mais mesuré sur des
 * géométries qui ne rebouclent JAMAIS — il ne plafonnait rien, et dès qu'un
 * morceau revient sur son plan, 2 mange des centaines de px² là où 1,4 en laisse
 * quelques-uns. **Un plateau observé sur un axe n'est pas un plateau** : c'est ce
 * qu'on balaie (rayon × courbure × largeur de bande) qui fait un plateau.
 *
 * ⚠️ IL N'Y A PLUS DE DÉGRADATION ASSUMÉE ICI NON PLUS. On lisait à cet endroit
 * qu'un morceau plus court que son propre rayon et coupé aux DEUX bouts voyait
 * sa fenêtre ne jamais s'ouvrir (`arcTotal − r` négatif), et que lui rendre des
 * bords ronds valait mieux que l'amputer. C'est le PLANCHER qui a tranché
 * autrement, et il a raison contre ce paragraphe : ces bulbes-là sont l'arrondi
 * de coupure du constat fondateur de Reda, pas un moindre mal. Les cas 8 et 11
 * mesurent ce qu'il en reste, et ce qu'il en resterait sans plancher.
 */
const PLAN_LAISSE = 1.4

/**
 * ═══ LE TRANCHAGE NET EN PIÈCES PARTAGÉES (B58) — l'écran et l'export ═══
 *
 * Les bouts coupés d'un trait OPAQUE sont tranchés par un plan (`netCut`, T20).
 * Jusqu'à B58, ce tranchage n'existait QUE dans la passe 3 de
 * `tessellateStroke` : l'export vectoriel, qui ne voit que la ligne centrale
 * (`centerlineFor`), posait un disque ENTIER au bout de chaque morceau — et
 * l'encoche d'une gomme se REFERMAIT dans le fichier dès que le rayon du trait
 * atteignait celui de la gomme (mesuré : encoche de 31 px, rayon 19,7, encre à
 * 100 % dans le PDF comme dans le SVG).
 *
 * Les décisions du tranchage vivent donc ICI, une fois, et les deux producteurs
 * de contour les appellent (leçon n°66) : le PLAN (`planDeCoupe`, son recul
 * `epsCoupe`), les FENÊTRES d'arc où il mord (`fenetreFournie`, `laisseQuad`) et
 * le disque de bout qui SAUTE (`disqueDeBoutSaute`). Chacune reprend AU BIT
 * l'expression qu'elle a remplacée dans `tessellateStroke` ; sur le trait en
 * cours, aucune n'est appelée (toutes sont derrière un booléen de coupe faux).
 */

/** Un plan de coupe : un point et la normale INTÉRIEURE (vers la matière), en px
 * de DESSIN dans le repère local du morceau — celui de `subX`/`subY`. */
export interface PlanCoupe {
  px: number
  py: number
  nx: number
  ny: number
  /** Direction FOURNIE par le découpeur (`cutStartDir`/`cutEndDir`) plutôt que
   * devinée : c'est elle qui ouvre la LAISSE longue (`fenetreFournie`). */
  fourni: boolean
}

/**
 * LE RECUL DU PLAN, en px de DESSIN : ~0,7 px au zoom APPARENT du trait, pour
 * que deux morceaux d'une même coupure se chevauchent d'un peu moins d'un pixel
 * (leçon n°61). Le pourquoi de `apparent` est au bloc `netCut` de
 * `tessellateStroke`.
 */
export function epsCoupe(detail: number, radiusScale: number | undefined): number {
  const rs = radiusScale ?? 1
  const apparent = Math.max(detail, rs > 1e-9 ? 1 / rs : 1)
  return 0.7 / apparent
}

/**
 * LE PLAN D'UN BOUT COUPÉ, ou `null` si sa direction est dégénérée. Lit les
 * tampons de la passe 1 (`rawX`/`rawY`, `n` points) et de la passe 2
 * (`subX`/`subY`, `m` sub-points) : à n'appeler qu'après elles.
 *
 * Direction FOURNIE d'abord ; dégénérée ou non finie (`hypot` rend NaN, que
 * `> 1e-9` écarte), on retombe sur la devinette — le premier / dernier segment
 * BRUT. La direction est celle du SENS DU TRACÉ aux deux bouts ; c'est la
 * normale de FIN qui la retourne vers l'intérieur du morceau.
 *
 * Écrit dans `planTmp` et le rend : aucune allocation (la tessellation d'un
 * morceau coupé recuit en tâche de fond). L'appelant RECOPIE les champs avant
 * l'appel suivant.
 */
const planTmp: PlanCoupe = { px: 0, py: 0, nx: 0, ny: 0, fourni: false }
function planDeCoupe(fin: boolean, f: [number, number] | undefined, n: number, m: number, eps: number): PlanCoupe | null {
  const fL = f === undefined ? 0 : Math.hypot(f[0], f[1])
  const donnee = f !== undefined && fL > 1e-9
  const dx = donnee ? f[0] : fin ? rawX[n - 1]! - rawX[n - 2]! : rawX[1]! - rawX[0]!
  const dy = donnee ? f[1] : fin ? rawY[n - 1]! - rawY[n - 2]! : rawY[1]! - rawY[0]!
  const L = donnee ? fL : Math.hypot(dx, dy)
  if (!(L > 1e-9)) return null
  planTmp.fourni = donnee
  planTmp.nx = fin ? -dx / L : dx / L
  planTmp.ny = fin ? -dy / L : dy / L
  planTmp.px = (fin ? subX[m - 1]! : subX[0]!) - planTmp.nx * eps
  planTmp.py = (fin ? subY[m - 1]! : subY[0]!) - planTmp.ny * eps
  return planTmp
}

/** LA FENÊTRE D'ARC du disque sous un plan FOURNI (cf. `PLAN_LAISSE`, ses trois
 * termes) ; sous un plan deviné, la fenêtre est `r` et l'appelant ne paie pas
 * cet appel. `rOppose` : le rayon du bout d'EN FACE. */
export function fenetreFournie(r: number, arcTotal: number, rOppose: number): number {
  return Math.max(r, Math.min(r * PLAN_LAISSE, arcTotal - rOppose))
}

/** LA FENÊTRE D'ARC d'un QUAD sous un plan de coupe, deviné ou fourni (cf. la
 * FENÊTRE DU QUAD dans `tessellateStroke`). */
export function laisseQuad(r: number): number {
  return r * QUAD_LAISSE
}

/** LE DISQUE DE BOUT SAUTE-T-IL ? L'embout plat (`plat`), et le bout tranché à
 * plan DEVINÉ (`coupe && !fourni`) : sous lui, la corde du plan passe par le
 * centre et le disque ne sert plus à rien. Jamais sur un contour fermé. */
export function disqueDeBoutSaute(m: number, fermeGeo: boolean, plat: boolean, coupe: boolean, fourni: boolean): boolean {
  return !fermeGeo && m > 1 && (plat || (coupe && !fourni))
}

/** Les plans d'un morceau coupé, tels que l'écran les tranche (B58). */
export interface CoupesTrait {
  debut: PlanCoupe | null
  fin: PlanCoupe | null
  /** Disques de bout qui SAUTENT, au sens de `disqueDeBoutSaute` : embout plat,
   * ou bout tranché à plan deviné — les mêmes arguments que `tessellateStroke`. */
  sauteDebut: boolean
  sauteFin: boolean
  /** CAP CARRÉ d'un VRAI bout à embout plat (ni coupé, ni contour fermé) : le
   * premier / dernier quad est prolongé d'un rayon, comme à l'écran. */
  platDebut: boolean
  platFin: boolean
}

/**
 * LIGNE CENTRALE LISSÉE + RAYON par sub-point — c'est-à-dire les deux premières
 * passes de `tessellateStroke`, arrêtées juste avant l'émission des triangles.
 *
 * Exposée pour l'export vectoriel (7.6). Le contour d'un SVG doit être LE
 * contour de l'écran, pas une seconde interprétation du tracé : refaire la
 * spline ailleurs, c'est la leçon n°59 (figer une grandeur intermédiaire ne
 * suffit pas — le rayon FINAL dépend du tracé entier) doublée de la n°66 (deux
 * constructeurs de géométrie divergent au premier correctif appliqué à un seul).
 * Les deux PASSES sont donc partagées : `buildProfile` et `smoothCenterline`
 * n'existent qu'en un exemplaire, et c'est ce qui rend le contour identique.
 *
 * ⚠️ LEUR MISE EN PLACE, ELLE, EXISTE EN DEUX EXEMPLAIRES — les trois
 * expressions ci-dessous (`buildProfile`, l'écrêtage de `detail`, le
 * `smoothCenterline(n, min(20, √detail), exactCenterline)`) sont dupliquées
 * entre `centerlineFor` et `tessellateStroke`. **Les modifier ici sans les
 * modifier là-bas désynchronise le SVG de l'écran EN SILENCE** : aucun
 * typecheck, aucun test unitaire ne le verrait, seul un A/B visuel le
 * rattraperait (leçon n°66).
 * Signalé plutôt qu'extrait : sortir ces lignes du corps de `tessellateStroke`,
 * qui est sur le chemin pointeur→pixel, coûterait plus cher que le renvoi.
 *
 * Rend des COPIES (l'appelant garde le résultat le temps d'écrire un fichier,
 * alors que les tampons du module sont réutilisés au trait suivant). C'est
 * acceptable parce qu'aucun appelant n'est sur le chemin pointeur→pixel — et
 * c'est justement pour ça que la fonction est séparée plutôt qu'un drapeau de
 * plus dans `tessellateStroke`.
 *
 * Elle porte aussi, depuis B58, les PLANS DE COUPE du tranchage net (`coupe`) —
 * et, depuis les finitions d'export, le CAP CARRÉ d'un embout plat (`platDebut`,
 * `platFin`, et ses disques de bout qui sautent) :
 * un morceau OPAQUE coupé (`netCut` et `capStart`/`capEnd === false`, la même
 * condition que `tessellateStroke`) les reçoit, calculés par les MÊMES pièces
 * (`planDeCoupe`, `epsCoupe`, `disqueDeBoutSaute`). Avant, un bout coupé
 * ressortait ROND dans le fichier et l'encoche d'une gomme s'y refermait.
 * Absent : bouts RONDS, comme à l'écran (trait entier à embout rond, encre
 * translucide coupée).
 */
export function centerlineFor(
  rawPoints: number[][] | Float32Array,
  opts: BrushOptions,
): { x: Float64Array; y: Float64Array; r: Float64Array; coupe?: CoupesTrait } {
  const n = buildProfile(rawPoints, opts)
  if (n === 0) return { x: new Float64Array(0), y: new Float64Array(0), r: new Float64Array(0) }
  const detail = Math.min(Math.max(opts.detail ?? 1, 1), 1e6)
  const fermeGeo = opts.ferme === true && contourFerme(rawPoints)
  const m = smoothCenterline(n, Math.min(20, Math.sqrt(detail)), opts.exactCenterline === true, fermeGeo)
  const x = new Float64Array(m)
  const y = new Float64Array(m)
  const r = new Float64Array(m)
  for (let i = 0; i < m; i++) {
    x[i] = subX[i]!
    y[i] = subY[i]!
    r[i] = subR[i]!
  }
  // Les drapeaux de bout de `tessellateStroke`, aux mêmes expressions : un bout
  // COUPÉ n'a jamais de cap carré, un contour FERMÉ n'a pas de bout.
  const cutStart = opts.capStart === false
  const cutEnd = opts.capEnd === false
  const flat = opts.tip === 'flat'
  const flatStart = flat && !cutStart && !fermeGeo
  const flatEnd = flat && !cutEnd && !fermeGeo
  const clipStart = opts.netCut === true && cutStart
  const clipEnd = opts.netCut === true && cutEnd
  if (!(clipStart || clipEnd || flat)) return { x, y, r }
  const eps = clipStart || clipEnd ? epsCoupe(detail, opts.radiusScale) : 0
  const pS = clipStart && n >= 2 ? planDeCoupe(false, opts.cutStartDir, n, m, eps) : null
  const debut = pS === null ? null : { ...pS }
  const pE = clipEnd && n >= 2 ? planDeCoupe(true, opts.cutEndDir, n, m, eps) : null
  const fin = pE === null ? null : { ...pE }
  // Comme `sauteDebut`/`sauteFin` de `tessellateStroke`, argument pour argument
  // (`flatStart` au début, `flat` à la fin : l'asymétrie est celle de l'écran).
  // Un plan dégénéré (`null`) saute QUAND MÊME son disque, comme à l'écran.
  const sauteDebut = disqueDeBoutSaute(m, fermeGeo, flatStart, clipStart, debut?.fourni === true)
  const sauteFin = disqueDeBoutSaute(m, fermeGeo, flat, clipEnd, fin?.fourni === true)
  if (debut === null && fin === null && !sauteDebut && !sauteFin && !flatStart && !flatEnd) return { x, y, r }
  return { x, y, r, coupe: { debut, fin, sauteDebut, sauteFin, platDebut: flatStart, platFin: flatEnd } }
}

/** Ligne centrale lissée, en VUE sur les tampons du module (cf. `ligneCentraleDans`). */
export interface LigneCentraleVue {
  n: number
  x: Float32Array
  y: Float32Array
  r: Float32Array
  /** Opacité par sous-point (D2), en vue elle aussi ; `null` = 1 partout (le trait n'a pas de canal `opa`). */
  o: Float32Array | null
}

/**
 * L'OPACITÉ D'UN TRAIT DOUX sur son profil (`rawO`) puis sur sa ligne lissée
 * (`subO`) — moteur de brosses, D2. Tampons du module comme leurs voisins,
 * grandis à la demande, jamais rendus : le trait vif les relit à chaque frame.
 * Un ruban ne les touche jamais.
 */
let rawO = new Float32Array(0)
let subO = new Float32Array(0)

/**
 * PASSE 1 BIS (D2) — l'opacité de chaque échantillon du PROFIL que `buildProfile`
 * vient d'écrire, interpolée sur les points RANGÉS par longueur d'arc.
 *
 * La longueur d'arc et pas l'indice, parce que le profil n'est pas les points :
 * en version 2 il les reprend un pour un mais écarte les points confondus, donne
 * au tap son second point et au trait fini son échantillon de plateau (A28, posé
 * SUR la corde) ; en version 1, `getStrokePoints` saute le départ et lisse la
 * ligne. La longueur parcourue se lit des deux côtés — et en version 2 celle d'un
 * échantillon naturel est EXACTEMENT celle de son point (mêmes flottants, mêmes
 * racines, un point confondu y ajoute zéro) : il reçoit l'opacité de SON point au
 * bit, le plateau celle de sa corde, interpolée. En version 1 (façade, formes
 * synthétisées) la correspondance est approchée du retard du lissage — c'est dit.
 *
 * Deux curseurs monotones, O(points + échantillons), sans fermeture ni
 * allocation hors croissance : le trait vif l'appelle à chaque frame.
 */
function opaciteProfil(raw: number[][] | Float32Array, opa: ArrayLike<number>, n: number): void {
  if (rawO.length < rawCap) rawO = new Float32Array(rawCap)
  const plat = !Array.isArray(raw)
  const P = raw as Float32Array
  const Q = raw as number[][]
  const N = plat ? P.length / 3 : Q.length
  if (N <= 1) {
    const v = N === 1 ? opa[0]! : 1
    for (let k = 0; k < n; k++) rawO[k] = v
    return
  }
  // Le segment courant des points rangés : i → i + 1, longueurs parcourues sA → sB.
  let i = 0
  let ax = plat ? P[0]! : Q[0]![0]!
  let ay = plat ? P[1]! : Q[0]![1]!
  let bx = plat ? P[3]! : Q[1]![0]!
  let by = plat ? P[4]! : Q[1]![1]!
  let sA = 0
  let sB = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay))
  let a = 0
  for (let k = 0; k < n; k++) {
    if (k > 0) {
      const ex = rawX[k]! - rawX[k - 1]!
      const ey = rawY[k]! - rawY[k - 1]!
      a += Math.sqrt(ex * ex + ey * ey)
    }
    // `<` strict : à longueur ÉGALE on reste sur le premier des points
    // confondus, celui que la version 2 garde (`echantillonsV2`).
    while (i + 2 < N && sB < a) {
      i++
      ax = bx
      ay = by
      bx = plat ? P[(i + 1) * 3]! : Q[i + 1]![0]!
      by = plat ? P[(i + 1) * 3 + 1]! : Q[i + 1]![1]!
      sA = sB
      sB += Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay))
    }
    const d = sB - sA
    const t = d > 0 ? (a - sA) / d : 0
    const o0 = opa[i]!
    const o1 = opa[i + 1]!
    rawO[k] = t <= 0 ? o0 : t >= 1 ? o1 : o0 + (o1 - o0) * t
  }
}

/**
 * La spline de `smoothCenterline` appliquée à l'OPACITÉ du profil (D2) — la MÊME
 * fonction, pas une copie (leçon n°66) : on lui fait lisser `rawO` comme si
 * c'était le rayon. Ses décisions (sous-points gardés, pas des arcs) ne lisent
 * que les POSITIONS, jamais le rayon : les sous-points de ce passage sont donc
 * ceux du passage des rayons, et chacun reçoit l'opacité avec les poids mêmes de
 * son rayon. L'appelant compare les deux comptes, par précaution.
 *
 * Le moyen : échanger, le temps d'un appel, `rawR ↔ rawO` et `subR ↔ subO`, et les
 * rendre dans un `finally` — une exception (un tampon qui ne peut plus grandir)
 * ne doit pas laisser le ruban lire l'opacité comme un rayon. `ensureSub` peut
 * réallouer les trois tampons pendant l'appel : `subO` reprend alors le NEUF,
 * qui porte l'opacité, et `subR` un tampon à la capacité du jour.
 */
function splineOpacite(n: number, qualite: number, exact: boolean, ferme: boolean): number {
  if (subO.length < subCap) subO = new Float32Array(subCap)
  const r = rawR
  const s = subR
  rawR = rawO
  subR = subO
  let m = -1
  try {
    m = smoothCenterline(n, qualite, exact, ferme)
  } finally {
    subO = subR
    rawR = r
    subR = s.length >= subCap ? s : new Float32Array(subCap)
  }
  return m
}

/**
 * LA LIGNE CENTRALE D'UN TRAIT DOUX (moteur de brosses, D1) — les deux
 * premières passes de `tessellateStroke`, arrêtées avant les triangles, SANS
 * COPIE : `sortie.x/y/r` sont des vues sur les tampons du module, valables
 * jusqu'à la prochaine tessellation. C'est ce qui permet au trait vif de la
 * relire à chaque frame sans rien allouer (le chemin pointeur→pixel), là où
 * `centerlineFor` copie pour l'export.
 *
 * `vif` a le sens exact de `tessellateStroke` : tracé EN COURS, pas
 * d'échantillon de plateau (A28).
 *
 * ⚠️ TROISIÈME EXEMPLAIRE DES TROIS EXPRESSIONS DE MISE EN PLACE (le
 * `buildProfile`, l'écrêtage de `detail`, le `smoothCenterline(n, min(20,
 * √detail), exactCenterline, fermé)`) — cf. `centerlineFor`, qui en est le
 * deuxième. Même règle : les modifier dans `tessellateStroke` sans les modifier
 * ici désynchronise le trait doux du ruban EN SILENCE. `banc:couverture` le
 * garde : la ligne rendue ici est comparée au bit à celle de `centerlineFor`.
 * Signalé plutôt qu'extrait, pour la raison de `centerlineFor` : le corps de
 * `tessellateStroke` est sur le chemin pointeur→pixel et ne bouge pas d'un
 * octet dans les tranches D (spec § 3.6).
 *
 * `opa` (D2) : le canal d'opacité FIGÉ du trait, un nombre par point rangé
 * (`StrokeRec.opa`, ou la frame du trait vif), ou `null` — `sortie.o` est alors
 * `null` et rien de ce qui suit ne s'exécute. Présent, il passe sur le profil
 * (`opaciteProfil`) puis sur la ligne lissée (`splineOpacite`), et `sortie.o`
 * porte une opacité par sous-point.
 */
export function ligneCentraleDans(
  rawPoints: number[][] | Float32Array,
  opts: BrushOptions,
  vif: boolean,
  sortie: LigneCentraleVue,
  opa: ArrayLike<number> | null = null,
): LigneCentraleVue {
  const n = buildProfile(rawPoints, opts, true, !vif)
  if (n === 0) {
    sortie.n = 0
    sortie.o = null
    return sortie
  }
  const detail = Math.min(Math.max(opts.detail ?? 1, 1), 1e6)
  const qualite = Math.min(20, Math.sqrt(detail))
  const exact = opts.exactCenterline === true
  const ferme = opts.ferme === true && contourFerme(rawPoints)
  // L'opacité AVANT les rayons : son passage de spline réutilise les tampons de
  // sous-points, que celui des rayons doit laisser tels qu'ils sortent.
  let mO = -1
  if (opa !== null) {
    opaciteProfil(rawPoints, opa, n)
    mO = splineOpacite(n, qualite, exact, ferme)
  }
  sortie.n = smoothCenterline(n, qualite, exact, ferme)
  sortie.x = subX
  sortie.y = subY
  sortie.r = subR
  sortie.o = mO === sortie.n ? subO : null
  return sortie
}


/**
 * CLIP D'UN POLYGONE CONVEXE PAR UN DEMI-PLAN (Sutherland–Hodgman, un seul
 * plan). Garde le côté `dot(P − p, n) >= 0`, lit `qA*`, écrit `qB*`, rend le
 * nombre de sommets écrits.
 *
 * ⚠️ LES SOMMETS GLISSENT LE LONG DES ARÊTES DU QUAD, ils ne sont pas PROJETÉS
 * sur le plan — et c'est la même distinction qui a réglé le liseré de Reda sur
 * les disques (leçon n°69, 8 px d'encre devenus papier, éclat de 7 × 20 px).
 * Projeter un coin tire le bord EXTÉRIEUR du ruban vers l'intérieur et y ouvre
 * un croissant clair ; couper l'arête à son intersection exacte laisse le bord
 * intact et ne retire que ce qui est derrière le plan. Pour un disque l'analogue
 * était de glisser le long du CERCLE ; pour un quad, c'est le long de ses
 * ARÊTES, c'est-à-dire un vrai clip polygonal.
 */
function clipDemiPlan(n: number, px: number, py: number, nx: number, ny: number): number {
  let out = 0
  for (let k = 0; k < n; k++) {
    const j = k + 1 === n ? 0 : k + 1
    const ax = qAx[k]!
    const ay = qAy[k]!
    const bx = qAx[j]!
    const by = qAy[j]!
    const da = (ax - px) * nx + (ay - py) * ny
    const db = (bx - px) * nx + (by - py) * ny
    if (da >= 0) {
      qBx[out] = ax
      qBy[out] = ay
      out++
    }
    if (da >= 0 !== db >= 0) {
      // `da - db` ne peut pas être nul ici : les deux signes diffèrent.
      const t = da / (da - db)
      qBx[out] = ax + (bx - ax) * t
      qBy[out] = ay + (by - ay) * t
      out++
    }
  }
  return out
}
/**
 * LE PING-PONG DU CLIP : `clipDemiPlan` lit `qA` et écrit `qB` ; enchaîner
 * plusieurs plans demande de recopier `qB` dans `qA` entre deux passes. Le
 * chaînage à SIX plans du clip au visible (2 plans de coupe + 4 bords de
 * fenêtre) écrivait cette recopie six fois ; elle est ici, une fois, et rend le
 * compte pour que l'appel se lise `cnt = echangerClip(clipDemiPlan(...))`.
 *
 * Fonction de MODULE et non fermeture locale : elle est appelée par primitive
 * clippée, et le chemin pointeur→pixel ne paie aucune allocation ici (un trait
 * sans fenêtre ni coupure ne l'appelle jamais).
 */
function echangerClip(cnt: number): number {
  for (let k = 0; k < cnt; k++) {
    qAx[k] = qBx[k]!
    qAy[k] = qBy[k]!
  }
  return cnt
}

/**
 * INCLINAISON DES TANGENTES EXTÉRIEURES communes à deux disques (A38b) : le
 * sinus de l'angle dont elles tournent par rapport à l'axe `P1 → P2`, pour des
 * rayons `r1`, `r2` à une distance `len`. Les points de contact sont
 * `P ± r·(cos α·n) + r·sin α·u` (`n` la normale, `u` l'axe). NaN quand un disque
 * contient l'autre (`|r1 − r2| ≥ len`) : pas de tangente extérieure, et le quad
 * perpendiculaire est alors tout entier dans le plus grand disque.
 *
 * UNE expression pour les deux producteurs de contour — la tessellation et
 * `emettreContour` (export SVG/PDF, masque du pot de peinture) : deux copies
 * divergeraient au premier réglage (leçon n°66).
 */
export function inclinaisonTangente(r1: number, r2: number, len: number): number {
  const s = (r1 - r2) / len
  return s > -1 && s < 1 ? s : NaN
}

const DEUX_PI = 2 * Math.PI
/** Angle de `(x, y)` ramené dans `[0, 2π)`, l'intervalle des sommets de disque. */
function angleTour(y: number, x: number): number {
  const a = Math.atan2(y, x)
  return a < 0 ? a + DEUX_PI : a
}
/** Écart d'angle ramené dans `(−π, π]` : l'arc COURT, signé. */
function demiTour(d: number): number {
  let e = d % DEUX_PI
  if (e > Math.PI) e -= DEUX_PI
  else if (e <= -Math.PI) e += DEUX_PI
  return e
}
/** Écart d'angle ramené dans `[0, 2π)`. */
function modTour(d: number): number {
  const e = d % DEUX_PI
  return e < 0 ? e + DEUX_PI : e
}

/**
 * ═══ LE RACCORD DES COINS DE QUADS À LEUR DISQUE (A38b, version 2) ═══
 *
 * Un disque est un POLYGONE à `N` côtés (`segmentsFor`), inscrit dans le cercle ;
 * les coins des quads sont posés SUR le cercle. Là où le bord passe d'un quad au
 * disque, il tombait donc du cercle sur la corde du polygone : une MARCHE de la
 * profondeur de la flèche `r·(1 − cos π/N)` — 0,3 px à la brosse de 9 px, 0,5 à
 * 15 —, à l'extérieur de chaque virage et au pied de chaque embout. C'était le
 * cran des arrondis (A38-1b). Les quads TANGENTS le rendaient partout (leurs
 * coins ne tombent plus sur un sommet du polygone, même sur un trait droit), et
 * en ajoutaient un second : leur bord de bout est une corde DÉCALÉE du centre de
 * `r·sin α`, si bien qu'entre elle, le rayon du coin et le polygone restait une
 * écharde découverte de la même profondeur (mesurée : 0,18 px à 9 px de rayon).
 *
 * Le raccord pose des ÉCLATS : des triangles dont les TROIS sommets sont sur
 * le cercle (sommets du polygone, coins des quads) — il est donc DANS le disque
 * vrai et ne pose aucune encre que le modèle (disques et quads tangents) n'a
 * pas. Pour l'arc qui va du coin `q1` (angle `a1`) au coin `q2`, dans le sens
 * `sens`, d'ouverture `ouverture`, avec `s₀` le sommet du polygone qui PRÉCÈDE
 * `q1` et `s₃` celui qui SUIT `q2` : sans sommet entre les deux coins, les
 * éclats `(s₀, q1, q2)` et `(s₀, q2, s₃)` couvrent le quadrilatère inscrit
 * `s₀ q1 q2 s₃` (convexe : quatre points du cercle, dans l'ordre) ; sinon
 * `(s₀, q1, s₁)` et `(s₂, q2, s₃)`, `s₁` et `s₂` les sommets de l'arc les plus
 * proches de chaque coin — le polygone couvre le reste. Le bord est alors une
 * suite de cordes du cercle : convexe, sans marche ni écharde. Deux triangles,
 * six indices, aucun sommet créé.
 *
 * ⚠️ DES ÉCLATS, PAS DES SECTEURS partis du centre (garde A38, bloquant) : un
 * secteur recouvre le polygone que le disque a déjà peint, et la première
 * écriture coûtait +44 % de triangles à chaque trait neuf — au ruban vif à
 * chaque frame, et dans chaque cellule de chunk. Les éclats rendent le même
 * bord (0,000 px² d'écart mesuré par la garde, crans identiques) pour +29 %.
 * (Triangles des traits finis du corpus de `banc:harmonie` contre ceux du
 * témoin sur les mêmes gestes, gestes presque fermés exclus ; +52 % et +34 %
 * en les comptant. Les sommets, eux, ne bougent que de +5 %.)
 *
 * Réservé aux disques émis avec leurs `N` sommets (entiers, ou rabattus par un
 * plan de coupe — leurs sommets glissent SUR le cercle, devant le plan) et aux
 * quads ordinaires : un disque clippé au visible, un quad clippé n'ont plus ces
 * indices-là. Aucune allocation.
 */
function raccord(
  idx: Uint32Array, ii: number, c: number, N: number,
  q1: number, a1: number, q2: number, sens: number, ouverture: number,
): number {
  const pas = DEUX_PI / N
  const s = sens < 0 ? -1 : 1
  const o = ouverture > 0 ? ouverture : 0
  const a2 = a1 + s * o
  // Sommets : celui qui précède `q1`, le premier et le dernier STRICTEMENT dans
  // l'arc, celui qui suit `q2` — en indices non réduits, dans le sens `s`.
  const kAv = s > 0 ? Math.floor(a1 / pas) : Math.ceil(a1 / pas)
  const k1 = s > 0 ? Math.floor(a1 / pas) + 1 : Math.ceil(a1 / pas) - 1
  const k2 = s > 0 ? Math.ceil(a2 / pas) - 1 : Math.floor(a2 / pas) + 1
  const kAp = s > 0 ? Math.ceil(a2 / pas) : Math.floor(a2 / pas)
  const dedans = s > 0 ? k2 >= k1 : k2 <= k1
  const s0 = c + 1 + (((kAv % N) + N) % N)
  const s3 = c + 1 + (((kAp % N) + N) % N)
  if (dedans) {
    idx[ii++] = s0
    idx[ii++] = q1
    idx[ii++] = c + 1 + (((k1 % N) + N) % N)
    idx[ii++] = c + 1 + (((k2 % N) + N) % N)
    idx[ii++] = q2
    idx[ii++] = s3
  } else {
    idx[ii++] = s0
    idx[ii++] = q1
    idx[ii++] = q2
    idx[ii++] = s0
    idx[ii++] = q2
    idx[ii++] = s3
  }
  return ii
}

/**
 * `vif` — le tracé est EN COURS (le ruban vif du canvas, l'essai sous la main
 * du bloc d'essai) : sa géométrie reste celle d'avant la tranche A28, sans
 * l'échantillon du plateau que reçoit le trait FINI (cf. `buildProfile`).
 *
 * ⚠️ UN ARGUMENT, ET PAS UN CHAMP DE `BrushOptions` : `liveBrush` est rangé TEL
 * QUEL dans le trait par `addStroke` au relâché. Un drapeau posé sur lui serait
 * persisté, et priverait le trait fini de l'échantillon pour toujours.
 *
 * ⚠️ TOUT RENDU D'UN TRACÉ « EN TRAIN DE SE FAIRE » le passe à `true` — dont le
 * futur REJEU ANIMÉ (P2), qui retesselle chaque trait PRÉFIXE PAR PRÉFIXE : sans
 * lui, chaque préfixe court recevrait son échantillon et le rejeu montrerait
 * l'encre fantôme que la garde a mesurée sur le 2e jet d'A28 (un corps posé près
 * du point de pose, puis rongé à mesure que le trait s'allonge). Seul le dernier
 * préfixe — le trait fini — le passe à `false`.
 */
export function tessellateStroke(
  rawPoints: number[][] | Float32Array,
  opts: BrushOptions,
  vif = false,
): StrokeGeometry {
  const n = buildProfile(rawPoints, opts, true, !vif)
  if (n === 0) {
    return {
      positions: scratchPos,
      uvs: scratchUv,
      indices: scratchIdx,
      vertexCount: 0,
      indexCount: 0,
      etendue: opts.fenetre === undefined ? -1 : 0,
    }
  }
  const detail = Math.min(Math.max(opts.detail ?? 1, 1), 1e6)
  const maxR = profileMaxR

  /**
   * ═══ LE CLIP AU VISIBLE (T3) — la fenêtre, ramenée dans le repère des sommets ═══
   *
   * `opts.fenetre` est donnée dans le repère du TRAIT ; `subX`/`subY` vivent dans
   * le repère DÉCALÉ par `originShift`. La conversion se fait ICI, UNE fois, en
   * f64 — jamais par sommet, et jamais après qu'une coordonnée soit passée par un
   * `Float32Array` : à ×1e15, un f32 de magnitude 24 px de dessin porte déjà un
   * quantum de 1e9 px ÉCRAN, si bien qu'un clip calculé sur les sommets émis
   * placerait le bord n'importe où. Le clip doit précéder le f32, pas le suivre.
   *
   * Les deux membres de chaque comparaison sont alors en px de DESSIN, repère
   * décalé : la même unité et le même référentiel (leçon n°50).
   */
  const fen = opts.fenetre
  const fenOn = fen !== undefined
  const shiftT = opts.originShift
  const shiftTx = shiftT === undefined ? 0 : shiftT[0]
  const shiftTy = shiftT === undefined ? 0 : shiftT[1]
  const fx0 = fenOn ? fen[0] - shiftTx : 0
  const fy0 = fenOn ? fen[1] - shiftTy : 0
  const fx1 = fenOn ? fen[2] - shiftTx : 0
  const fy1 = fenOn ? fen[3] - shiftTy : 0
  /** L'étendue RÉELLEMENT émise (cf. `StrokeGeometry.etendue`) — relevée sur la
   * géométrie ÉCRITE, et SOUS `fenOn` uniquement : hors clip elle reste à `-1`,
   * « non mesurée », et le chemin pointeur→pixel ne paie pas un `max` par
   * sommet pour une valeur que personne ne lui demande. */
  let etendue = fenOn ? 0 : -1

  // Passe 2 — lissage spline de la ligne centrale (finesse ∝ √zoom apparent).
  // Cap 20 (et non 8) : à ×100-200 de zoom apparent, le cap à 8 laissait des
  // encoches en dents de scie sur les courbes intérieures (retour Reda,
  // tranche D) — la flèche de corde dépassait le pixel écran.
  //
  // ⚠️ CES TROIS EXPRESSIONS (le `buildProfile` ci-dessus, l'écrêtage de
  // `detail`, ce `smoothCenterline`) existent en DEUX exemplaires depuis la 7.6 :
  // ici et dans `centerlineFor`, qui alimente l'export SVG. Les modifier d'un
  // seul côté désynchronise le fichier exporté de ce que montre l'écran, **en
  // silence** — rien dans le typecheck ne le verrait (leçon n°66).
  const m = smoothCenterline(n, Math.min(20, Math.sqrt(detail)), opts.exactCenterline === true,
    opts.ferme === true && contourFerme(rawPoints))

  // Passe 3 — géométrie (borne haute : un disque par point + un quad par segment).
  const JOIN_SEGMENTS = segmentsFor(maxR, detail)
  const { cos: COS, sin: SIN } = lutFor(JOIN_SEGMENTS)
  const quads = Math.max(0, m - 1)
  /**
   * BUDGET DU QUAD : 4 sommets d'ordinaire, 6 au pire sur un morceau COUPÉ.
   * Clipper un quadrilatère convexe par UN demi-plan donne au plus 5 sommets ;
   * par les DEUX (un morceau tranché à ses deux bouts, plus court que sa propre
   * fenêtre), 6. Le trait ORDINAIRE garde son budget d'avant AU BIT — le
   * prédicat se lit sur `opts`, pas sur les drapeaux de plan, qui ne sont
   * calculés que plus bas.
   */
  const quadCoupe = opts.netCut === true && (opts.capStart === false || opts.capEnd === false)
  /**
   * BUDGET SOUS FENÊTRE (T3) : quatre bords de plus à clipper, donc au plus
   * quatre sommets de plus par primitive — et un éventail de `cnt − 2`
   * triangles là où le disque en émettait `JOIN_SEGMENTS`. Une borne HAUTE, pas
   * une prédiction : le clip émet presque toujours beaucoup moins (c'est tout
   * son objet), mais `ensureGeometry` doit couvrir le pire, sinon un
   * dépassement s'écrirait hors tampon.
   *
   * `+ 4` au disque : la couronne de `JOIN_SEGMENTS` sommets clippée par 2 plans
   * de coupe puis 4 bords rend au plus `JOIN_SEGMENTS + 6` sommets — mais le
   * chemin clippé n'émet PAS le sommet central (l'éventail part du polygone),
   * d'où `JOIN_SEGMENTS + 6` contre `JOIN_SEGMENTS + 1` alloués, soit `+ 5` ;
   * on prend `+ 6` pour n'avoir pas à raisonner à un sommet près.
   */
  /**
   * CONTOUR DE LA VERSION 2 (A38b) : quads TANGENTS aux disques et RACCORDS de
   * disque (cf. `raccord`). Un trait d'avant garde ses quads perpendiculaires et
   * son budget, au bit. Budget des raccords : deux éclats par côté et par
   * disque — `12` indices par sous-point, plus un raccord par embout (`12`),
   * sans aucun sommet de plus (ils réutilisent les sommets des disques et les
   * coins des quads).
   */
  const tangentes = opts.echantillonnage === 2
  ensureGeometry(
    (m * (JOIN_SEGMENTS + (fenOn ? 6 : 1)) + quads * (quadCoupe ? (fenOn ? 10 : 6) : fenOn ? 8 : 4)) * 2,
    m * (JOIN_SEGMENTS + (fenOn ? 4 : 0)) * 3 + quads * (quadCoupe ? (fenOn ? 24 : 12) : fenOn ? 18 : 6) + (tangentes ? m * 12 + 12 : 0),
  )
  const pos = scratchPos
  const idx = scratchIdx
  const flat = opts.tip === 'flat'
  /**
   * Bouts COUPÉS (découpe au lasso) : un bout tranché n'est pas une extrémité
   * de tracé. Il garde donc son disque et ne reçoit PAS de cap carré — le
   * traitement d'extrémité de l'embout plat y laisserait une couture (−35
   * d'alpha sur un surligneur, mesuré).
   *
   * Les deux morceaux voisins dessinent chacun leur disque au point de
   * jonction, et ça ne double PAS l'encre : ils partagent l'`order` du parent
   * (cf. `allocateSplitOrders`), donc la même profondeur, donc `LESS` rejette
   * le second exactement comme il rejette les auto-recouvrements d'un trait
   * unique. Ne supprimer qu'un des deux disques ferait perdre son embout au
   * morceau une fois DÉPLACÉ (fin tronquée à plat, asymétrique).
   */
  const cutStart = opts.capStart === false
  const cutEnd = opts.capEnd === false
  /**
   * UN CONTOUR FERMÉ N'A PAS D'EXTRÉMITÉ À COIFFER — défaut n°3 de
   * `BrushOptions.ferme`. Deux caps carrés qui se rejoignent sur un coin
   * laissent l'angle à découvert, et sur une courbe ils se croisent à l'angle du
   * pas. Ni cap carré, donc, ni quad prolongé : les deux bouts se raccordent
   * comme deux points voisins d'un même côté. Le disque de la jonction, lui, est
   * RÉÉMIS (cf. `skipDisk`) — c'est exactement ce qu'un sommet intérieur reçoit,
   * embout plat compris.
   *
   * ⚠️ CE N'EST PAS `capStart: false`, ET LA DISTINCTION EST TOUT LE POINT :
   * `capStart === false` veut dire COUPÉ, donc TRANCHÉ par un plan sous
   * `netCut`. Une jonction n'est pas une coupure ; elle demande l'inverse d'une
   * lame.
   */
  const fermeGeo = opts.ferme === true && contourFerme(rawPoints)
  const flatStart = flat && !cutStart && !fermeGeo
  const flatEnd = flat && !cutEnd && !fermeGeo
  /**
   * TRANCHAGE NET (T20, `netCut`) — l'arrondi de coupure disparaît pour de bon.
   *
   * SAUTER LE DISQUE DE BOUT NE SUFFIT PAS, et c'est la leçon n°65 : les disques
   * des sub-points SUIVANTS sont centrés à quelques px du point de coupure et
   * débordent CHACUN d'un rayon en arrière du plan ; leur union reformait un
   * bout arrondi de 14 px (profil relevé de x=386 à x=400, brosse de rayon 21).
   * Il faut TRANCHER la géométrie, pas déshabiller l'extrémité.
   *
   * Hors `netCut` — encre translucide — `clipStart`/`clipEnd` sont faux et rien
   * de ce qui suit ne s'évalue : la géométrie est celle d'avant ce diff.
   */
  const netCut = opts.netCut === true
  const clipStart = netCut && cutStart
  const clipEnd = netCut && cutEnd
  // Normale des plans = direction du PREMIER / DERNIER segment BRUT, et non du
  // premier sub-segment de la spline. C'est ce qui garantit que les deux
  // morceaux d'une même coupure sont tranchés par le MÊME plan : leur segment
  // commun est celui que le point de coupure a scindé, donc colinéaire des deux
  // côtés, là où deux voisinages de spline différents donneraient deux plans
  // légèrement tournés — un jour d'épaisseur sub-pixel, invisible à ×1 et bien
  // visible au zoom profond (leçon n°61 : mesurer à plusieurs paliers).
  //
  // …SAUF quand le découpeur a FOURNI le plan (`cutStartDir`/`cutEndDir`) : la
  // devinette ci-dessus suppose que le premier segment du morceau suit la ligne
  // centrale du parent, ce qui est vrai d'une coupe longitudinale et FAUX d'un
  // ruban transverse (cf. `BrushOptions.cutStartDir`). La direction fournie est
  // la normale de l'ARÊTE DU LASSO au point de coupure. L'invariant « les deux
  // côtés d'une même coupure portent la MÊME droite » n'est PAS garanti par
  // l'identité d'arête (un côté peut n'en élire aucune — mesuré, 28,3° d'écart) :
  // c'est `apparier` (`transverse.ts`) qui le tient, en donnant le plan trouvé
  // au côté qui n'a rien trouvé, sous la condition de faisabilité
  // `2·r·tanθ ≤ pas·cosθ` — au-delà, repli sur la tangente PARTAGÉE.
  //
  // Toujours en px de DESSIN, dans le repère local du morceau : la même unité et
  // le même référentiel que `rawX`/`rawY` qu'elle remplace (leçon n°50).
  cutSOn = false
  cutEOn = false
  cutSFourni = false
  cutEFourni = false
  // Les deux morceaux se CHEVAUCHENT d'un peu moins d'un pixel écran au lieu de
  // se toucher exactement : le plan est reculé de `eps` vers l'extérieur. Sans
  // ça, les pixels à cheval sur la frontière ne reçoivent que la couverture
  // PARTIELLE d'un seul des deux morceaux. Le chevauchement est GRATUIT : les
  // morceaux partagent l'`order` du parent, donc la même profondeur, donc le
  // second est rejeté par `LESS` exactement comme les auto-recouvrements d'un
  // trait unique (leçon n°61).
  //
  // `eps` est en px de DESSIN : on divise 0,7 px ÉCRAN par le zoom APPARENT du
  // trait, pour que le débord vaille ~0,7 px à l'écran à tous les paliers.
  // Le zoom apparent n'est PAS toujours `detail` : sur un trait à épaisseur
  // VERROUILLÉE, `tessOptionsFor` force `detail = 1` et met le zoom apparent
  // dans `radiusScale` (= drawZoom / camZoom). Lire `detail` seul aurait donné
  // 0,7 px de dessin, soit 7 px ÉCRAN à ×10 — un débord bien visible sur un
  // morceau séparé (leçon n°50 : la bonne unité mais le mauvais référentiel).
  //
  // Deux régimes où la promesse « ~0,7 px écran » ne tient pas, tous deux sans
  // conséquence visible et consignés pour que personne ne les redécouvre :
  //  - brosse plus fine que 0,7 px de dessin (`maxR < eps`) : le plan est reculé
  //    plus loin que la couronne ne porte, donc plus rien n'est rabattu et le
  //    bout reste rond — d'un rayon inférieur au pixel, invisible ;
  //  - `apparent` au-delà de ~2·10⁴ : `eps` tombe sous le quantum Float32 des
  //    coordonnées et le recul est avalé par l'arrondi.
  //
  // Le bloc entier est sous `(clipStart || clipEnd) && n >= 2` : le TRAIT EN
  // COURS n'a pas de bout coupé, il ne paie donc pas même la division de `eps`.
  // Ce qui lui reste de ce diff, par sub-point, ce sont deux lectures de
  // booléens faux et leur `&&` — le reste est court-circuité.
  if ((clipStart || clipEnd) && n >= 2) {
    // Le plan, son recul et sa direction : `epsCoupe` et `planDeCoupe`, partagés
    // avec l'export vectoriel (B58). Les champs sont RECOPIÉS : `planDeCoupe`
    // rend toujours le même objet.
    const eps = epsCoupe(detail, opts.radiusScale)
    if (clipStart) {
      const p = planDeCoupe(false, opts.cutStartDir, n, m, eps)
      if (p !== null) {
        cutSOn = true
        cutSFourni = p.fourni
        cutSnx = p.nx
        cutSny = p.ny
        cutSpx = p.px
        cutSpy = p.py
      }
    }
    if (clipEnd) {
      const p = planDeCoupe(true, opts.cutEndDir, n, m, eps)
      if (p !== null) {
        cutEOn = true
        cutEFourni = p.fourni
        cutEnx = p.nx
        cutEny = p.ny
        cutEpx = p.px
        cutEpy = p.py
      }
    }
  }
  /**
   * FENÊTRE, en longueur d'ARC depuis le bout coupé : un disque centré à l'arc
   * `s` ne peut déborder du plan QUE si `s < r`. C'est la borne exacte du débord
   * dû à la coupe, avec le rayon LOCAL. `arc` et `subR` sont l'un et l'autre en
   * px de dessin, et `subR` porte déjà `radiusScale` — exactement le facteur qui
   * a servi à décaler les sommets (leçon n°50).
   *
   * Le total ne se calcule que pour un morceau coupé ; un trait ordinaire ne
   * paie pas cette boucle.
   *
   * ⚠️ LA FENÊTRE D'UN PLAN FOURNI EST PLUS LARGE, ET SANS ÇA LE PLAN EST INERTE.
   * Mesuré, pas déduit : sur un ruban TRANSVERSE, `arc < r` ne s'ouvre JAMAIS.
   * Le ruban commence là où la section prise a une largeur nulle, puis grossit
   * en TRAVERSANT la largeur du parent — son arc et son rayon montent donc du
   * même pas (relevé sur un lasso à 81° d'un trait horizontal de rayon 20 :
   * deuxième point à l'arc 17,4 pour un rayon 16,4, donc fenêtre FERMÉE), et le
   * disque de rayon 16,4 qui débordait de 10,7 px en arrière du plan restait
   * entier : c'est le croissant que Reda voyait (+22,6 % d'encre en trop à 81°).
   * Poser le bon plan sans ouvrir cette fenêtre ne changeait pas UN pixel — les
   * deux moitiés du correctif ne valent que réunies.
   *
   * La grandeur reste donc l'ARC, avec une LAISSE plus longue (`PLAN_LAISSE`, où
   * le chiffre **1,4** est mesuré et non choisi — sa calibration est au bloc de
   * `PLAN_LAISSE`, « POURQUOI 1,4 ») — et surtout PAS la distance au plan
   * `h` : celle-ci SATURE sous le rayon quand le morceau revient LONGER le plan,
   * et le rabattement finissait par couvrir tout le morceau (**443 px d'encre
   * perdus**, mesurés sur une coupe longitudinale en courbe ; voir « LES QUADS
   * SONT RABATTUS — MAIS SEULEMENT PRÈS D'UNE COUPURE », qui a remplacé
   * l'invariant inverse dans cette même tranche). Une avance cumulée le long de la normale
   * (`Σ|Δ·n|`) partage exactement ce défaut : elle plafonne là où `h` sature.
   *
   * La laisse LONGUE est réservée aux plans FOURNIS (`cutSFourni`/`cutEFourni`) :
   * un plan DEVINÉ garde `arc < r` AU BIT, avec la mesure des 443 px qui l'a
   * réglée.
   */
  const needArc = cutSOn || cutEOn
  let arcTotal = 0
  if (needArc) {
    for (let i = 1; i < m; i++) {
      arcTotal += Math.hypot(subX[i]! - subX[i - 1]!, subY[i]! - subY[i - 1]!)
    }
  }
  /** Rayons des DEUX bouts, constants pour tout le morceau : la borne du bout
   * d'en face les lit (cf. la fenêtre plus bas). Un ruban transverse s'effile en
   * POINTE à ses frontières, donc `rFin ≈ 0` et la borne y est inerte — ce qui
   * est juste : une pointe n'a pas de disque à protéger. */
  const rDeb = m > 0 ? subR[0]! : 0
  const rFin = m > 0 ? subR[m - 1]! : 0
  let arc = 0
  let v = 0
  let ii = 0
  /**
   * RACCORDS (A38b, version 2 — cf. `raccord`) : le centre du disque courant
   * s'il est raccordable (émis avec ses `N` sommets, rabattu ou non ; pas clippé
   * au visible),
   * sinon `-1` ; les deux coins de FIN du quad précédent, posés SUR ce disque, et
   * leurs angles (`-1` : pas de quad précédent raccordable).
   */
  let rcC = -1
  let rcL = -1
  let rcR = -1
  let rcAL = 0
  let rcAR = 0
  /**
   * LES DEUX DISQUES DE BOUT QUI SAUTENT (cf. `skipDisk`), une fois pour tout le
   * tracé : l'embout plat, et le bout tranché à plan deviné. Lus par `skipDisk`,
   * par l'omission des disques contenus et par les quads tangents (A38b) — qui
   * ne doivent JAMAIS s'appuyer sur un disque absent.
   */
  const sauteDebut = disqueDeBoutSaute(m, fermeGeo, flatStart, clipStart, cutSFourni)
  const sauteFin = disqueDeBoutSaute(m, fermeGeo, flat, clipEnd, cutEFourni)

  for (let i = 0; i < m; i++) {
    const x = subX[i]!
    const y = subY[i]!
    const r = subR[i]!
    rcC = -1
    // LA FENÊTRE D'UN PLAN FOURNI, en une expression et trois termes (cf.
    // `PLAN_LAISSE`) : un PLANCHER à `r` — la règle d'origine, celle qui
    // protégeait déjà l'embout d'en face —, un plafond à la LAISSE, et entre les
    // deux la borne du BOUT D'EN FACE. Chaque clamp lit le rayon de SON bout
    // opposé (`rFin` pour le plan de début, `rDeb` pour celui de fin) : c'est ce
    // rayon-là qui dit la taille du disque à ne pas raboter, et le prendre LOCAL
    // était la cause commune de deux régressions.
    //
    // COÛT EXACT SUR UN TRAIT ORDINAIRE, dit sans l'arrondir : `fenS`/`fenE` sont
    // DEUX AFFECTATIONS par sub-point, hissées au-dessus des deux clamps — elles
    // ne sont donc PAS sous le court-circuit, contrairement à ce qui était écrit
    // ici. Ce qui l'est, c'est leur contenu : `cutSFourni` étant faux hors d'un
    // morceau coupé, le ternaire ne fait que recopier `r` — ni `Math.max`, ni
    // `Math.min`, ni multiplication, ni allocation. Mesuré sur la tessellation
    // COMPLÈTE d'un trait de 900 points, cette version contre `92a4cb7` :
    // 0,0877 ms contre 0,0864, séries entrelacées dont les plages se
    // CHEVAUCHENT — sous le bruit, pour un budget de frame de 8,33 ms.
    const fenS = cutSFourni ? fenetreFournie(r, arcTotal, rFin) : r
    const fenE = cutEFourni ? fenetreFournie(r, arcTotal, rDeb) : r
    const clampS = cutSOn && arc < fenS
    const clampE = cutEOn && arcTotal - arc < fenE
    const anyClamp = clampS || clampE

    // Disque à CHAQUE point : cap aux extrémités, joint rond partout ailleurs.
    // Le trou d'onglet entre deux quads est proportionnel au rayon (et
    // multiplié par le zoom) : seul le disque systématique est étanche à
    // toutes les épaisseurs et tous les niveaux de zoom.
    // Embout plat : pas de disque aux extrémités (le quad est prolongé en
    // cap carré à la place) — le rendu marqueur du surligneur.
    // Disque de fin sauté dès que l'embout est PLAT — vraie extrémité (cap
    // carré à la place) comme bout coupé (le disque de départ du morceau
    // suivant le fournit : exactement un par jonction, mesuré meilleur que
    // deux, qui assombrissent de +35). Un embout ROND, lui, ne saute jamais
    // rien : un morceau détaché puis DÉPLACÉ garde ainsi son bout arrondi au
    // lieu de finir tronqué à plat, et le double disque y est gratuit
    // (même `order` ⇒ même profondeur ⇒ rejet par `LESS`).
    // BOUT TRANCHÉ (`netCut`) : le disque du point de coupure ne sert plus à rien
    // — le ruban s'arrête sur la corde du plan — et les suivants sont clippés
    // juste dessous.
    //
    // ⚠️ …SAUF SI LE PLAN EST FOURNI, et c'est le JUMEAU du rabattement des
    // quads : les deux reposaient sur la même hypothèse θ = 0. Elle était vraie
    // tant que la normale du plan était DÉRIVÉE du premier segment (le disque du
    // point de coupure était alors exactement sous la corde, donc inutile) ; un
    // plan FOURNI la découple, θ vaut jusqu'à 64° sur un ruban transverse, et ce
    // disque-là devient précisément ce qui remplit le coin entre le quad clippé
    // et le plan. Le sauter tout en clippant les quads remplacerait une DENT par
    // une ENCOCHE — d'où « les deux ensemble, ou aucun ». Son budget est déjà
    // alloué (`m` disques ci-dessus, celui-ci compris) : le réémettre est
    // gratuit. Plan DEVINÉ : comportement d'avant AU BIT.
    // `!fermeGeo` : la jonction d'un contour fermé reçoit son disque comme
    // n'importe quel sommet intérieur — c'est la seconde moitié de la
    // suppression des embouts, et sans elle un embout plat laisserait un trou
    // là où le cap carré ne vient plus.
    const skipDisk = (i === 0 && sauteDebut) || (i === m - 1 && sauteFin)
    /**
     * UN DISQUE CONTENU DANS SON VOISIN N'EST PAS ÉMIS (A38b, version 2).
     *
     * Là où le rayon varie aussi vite que l'abscisse (`|dr/ds| ≥ 1` : la rampe de
     * départ bornée de `buildProfile`, un fuseau de fin très raide), les cercles
     * voisins sont emboîtés — intérieurement tangents au pire. Leurs POLYGONES,
     * eux, ne le sont pas : près du point de contact, les sommets du petit
     * dépassent les cordes du grand, et l'union y gagnait des coins RENTRANTS
     * (mesuré : jusqu'à 0,21 px au départ du Fusain en spirale). Le grand disque
     * contient déjà tout le petit (le cercle vrai, comme le quad perpendiculaire
     * qui les relie) : on ne l'émet pas. « Contenu dans le suivant » est large
     * (tangent compris, à la tolérance près), « contenu dans le précédent »
     * strict : une chaîne d'inclusions a des rayons strictement croissants, elle
     * finit donc toujours sur un disque émis.
     *
     * ⚠️ …SAUF SI LE GRAND N'EST PAS ÉMIS, et c'est ce qui décide de la règle :
     * le premier et le dernier disque sautent sur un embout plat ou un bout
     * tranché (`skipDisk`). Omettre le petit à côté d'eux faisait un TROU dans
     * les morceaux de découpe — mesuré au relevé A39, jusqu'à 378 px² d'encre
     * perdue au lasso et 361 à la lame. On ne s'appuie donc que sur un voisin
     * émis (rabattu par un plan, il reste émis : le petit l'aurait été par le
     * même plan).
     */
    let inclus = false
    if (tangentes && m > 1) {
      const sauteSuivant = i + 1 === m - 1 && sauteFin
      const sautePrecedent = i - 1 === 0 && sauteDebut
      if (i + 1 < m && !sauteSuivant) {
        const d = Math.hypot(subX[i + 1]! - x, subY[i + 1]! - y)
        inclus = subR[i + 1]! - r >= d - 1e-6 * (1 + d)
      }
      if (!inclus && i > 0 && !sautePrecedent) {
        const d = Math.hypot(x - subX[i - 1]!, y - subY[i - 1]!)
        inclus = subR[i - 1]! - r > d + 1e-6 * (1 + d)
      }
    }
    /**
     * ═══ LE CLIP AU VISIBLE, CÔTÉ DISQUE (T3) — trois cas, et deux d'entre eux
     * ne coûtent qu'une comparaison de bbox ═══
     *
     *  - **DEHORS** : la bbox du disque ne touche pas la fenêtre → rien n'est
     *    émis. C'est le cas MAJORITAIRE au zoom profond, et c'est lui qui fait
     *    tomber le compte de triangles.
     *  - **DEDANS** : la bbox du disque tient entièrement dans la fenêtre → le
     *    chemin d'avant, AU BIT, sommet pour sommet (leçon n°76).
     *  - **À CHEVAL** : la couronne est clippée par les bords de la fenêtre.
     *
     * ⚠️ **LE CAS À CHEVAL EST LE CAS NORMAL AU FOND DU ZOOM**, contre-intuitif
     * mais mesuré : à ×1e15 la fenêtre est mille milliards de fois plus petite
     * que le rayon de la brosse, si bien que l'écran est à l'INTÉRIEUR du ruban
     * et qu'un seul disque le recouvre tout entier. C'est précisément pour ce
     * cas-là que le clip est géométrique et pas une sélection de points.
     *
     * ⚠️ Le clip à cheval passe par `clipDemiPlan` — un VRAI clip polygonal —
     * et non par le glissement le long du cercle du bloc `anyClamp`. Les deux
     * sont d'accord au sommet près (le glissement pose le sommet SUR le cercle,
     * le clip sur la CORDE du polygone inscrit) et le clip est le plus
     * conservateur des deux ; surtout, il compose avec les plans de coupe sans
     * les réécrire, donc sans jumeau à tenir (leçon n°66).
     */
    const disqueDehors = fenOn && (x + r < fx0 || x - r > fx1 || y + r < fy0 || y - r > fy1)
    const disqueACheval = fenOn && !disqueDehors && (x - r < fx0 || x + r > fx1 || y - r < fy0 || y + r > fy1)
    if (fenOn && !skipDisk && !inclus && !disqueDehors && disqueACheval) {
      // COURONNE BRUTE dans les tampons du clip, puis les plans de coupe
      // (`netCut`) et enfin les quatre bords de la fenêtre. L'éventail part du
      // sommet 0 du polygone résultant : une intersection de convexes est
      // convexe, donc l'éventail est toujours valide.
      for (let k = 0; k < JOIN_SEGMENTS; k++) {
        qAx[k] = x + COS[k]! * r
        qAy[k] = y + SIN[k]! * r
      }
      let cnt = JOIN_SEGMENTS
      if (clampS) cnt = echangerClip(clipDemiPlan(cnt, cutSpx, cutSpy, cutSnx, cutSny))
      if (clampE && cnt >= 3) cnt = echangerClip(clipDemiPlan(cnt, cutEpx, cutEpy, cutEnx, cutEny))
      if (cnt >= 3) cnt = echangerClip(clipDemiPlan(cnt, fx0, 0, 1, 0))
      if (cnt >= 3) cnt = echangerClip(clipDemiPlan(cnt, fx1, 0, -1, 0))
      if (cnt >= 3) cnt = echangerClip(clipDemiPlan(cnt, 0, fy0, 0, 1))
      if (cnt >= 3) cnt = echangerClip(clipDemiPlan(cnt, 0, fy1, 0, -1))
      if (cnt >= 3) {
        const c = v
        for (let k = 0; k < cnt; k++) {
          const vx = qAx[k]!
          const vy = qAy[k]!
          pos[v * 2] = vx
          pos[v * 2 + 1] = vy
          v++
          const e = Math.max(Math.abs(vx), Math.abs(vy))
          if (e > etendue) etendue = e
        }
        for (let k = 1; k + 1 < cnt; k++) {
          idx[ii++] = c
          idx[ii++] = c + k
          idx[ii++] = c + k + 1
        }
      }
    } else if (!skipDisk && !inclus && !disqueDehors) {
      if (fenOn) {
        // DEDANS : l'étendue émise est celle de la bbox du disque. Majorant sous
        // `anyClamp` (le rabattement rentre des sommets), et c'est le bon sens :
        // un indicateur de précision se trompe vers le PIRE, jamais vers le
        // parfait (leçon n°43).
        const e = Math.max(Math.abs(x) + r, Math.abs(y) + r)
        if (e > etendue) etendue = e
      }
      const c = v
      // ⚠️ LES RACCORDS (A38b, `raccord`) LISENT CET ORDRE : le centre en `c`,
      // puis les `JOIN_SEGMENTS` sommets de couronne en `c + 1 + k`, DANS L'ORDRE
      // DE LA LUT (angle `2πk/N`) — ici comme dans le rabattement ci-dessous.
      // Réordonner, sauter ou insérer un sommet de couronne sans les reprendre
      // ferait pointer leurs éclats sur de mauvais sommets, en silence.
      // Le CENTRE n'est jamais derrière un plan (le plan est reculé de `eps`
      // au-delà de l'extrémité, et le centre est un sub-point du morceau).
      pos[v * 2] = x
      pos[v * 2 + 1] = y
      v++
      if (anyClamp) {
        /**
         * VRAI CLIP DU DISQUE, et c'est ce qui a réglé le liseré de Reda
         * (2026-07-28, leçon n°69). Un sommet de couronne situé derrière le plan
         * n'est pas PROJETÉ dessus — il est GLISSÉ LE LONG DU CERCLE jusqu'à
         * l'intersection cercle ∩ plan. La différence est tout le défaut :
         * projeter tire le sommet vers l'INTÉRIEUR, donc rentre le bord extérieur
         * du ruban et y ouvre un croissant clair (mesuré 8 px d'encre devenus
         * papier, éclat de 7 × 20 px, sur un arc de rayon 90 à la brosse de rayon
         * 80) ; glisser le long du cercle garde le bord extérieur INTACT et ne
         * coupe que par la corde du plan — c'est la définition du demi-disque.
         *
         * Les sommets d'un même côté s'effondrent sur le même point : les
         * triangles intermédiaires deviennent d'aire nulle et ne peignent rien,
         * ce qui est exactement voulu et ne coûte AUCUN sommet de plus (le budget
         * de `ensureGeometry` reste valable).
         *
         * `h` = distance du centre au plan. `h >= r` ⇒ le disque est entièrement
         * devant, rien à clipper (cas majoritaire dès qu'on s'éloigne du bout).
         */
        const hS = clampS ? (x - cutSpx) * cutSnx + (y - cutSpy) * cutSny : r
        const hE = clampE ? (x - cutEpx) * cutEnx + (y - cutEpy) * cutEny : r
        const cutS = clampS && hS < r
        const cutE = clampE && hE < r
        // corde du plan de début : base ± tangente × demi-corde
        let s1x = 0, s1y = 0, s2x = 0, s2y = 0
        if (cutS) {
          const demi = Math.sqrt(Math.max(0, r * r - hS * hS))
          const bx = x - cutSnx * hS
          const by = y - cutSny * hS
          s1x = bx - cutSny * demi
          s1y = by + cutSnx * demi
          s2x = bx + cutSny * demi
          s2y = by - cutSnx * demi
        }
        let e1x = 0, e1y = 0, e2x = 0, e2y = 0
        if (cutE) {
          const demi = Math.sqrt(Math.max(0, r * r - hE * hE))
          const bx = x - cutEnx * hE
          const by = y - cutEny * hE
          e1x = bx - cutEny * demi
          e1y = by + cutEnx * demi
          e2x = bx + cutEny * demi
          e2y = by - cutEnx * demi
        }
        for (let k = 0; k < JOIN_SEGMENTS; k++) {
          let vx = x + COS[k]! * r
          let vy = y + SIN[k]! * r
          if (cutS && (vx - cutSpx) * cutSnx + (vy - cutSpy) * cutSny < 0) {
            // côté de la corde : le signe de la composante TANGENTE
            const t = (vx - x) * -cutSny + (vy - y) * cutSnx
            vx = t >= 0 ? s1x : s2x
            vy = t >= 0 ? s1y : s2y
          }
          if (cutE && (vx - cutEpx) * cutEnx + (vy - cutEpy) * cutEny < 0) {
            const t = (vx - x) * -cutEny + (vy - y) * cutEnx
            vx = t >= 0 ? e1x : e2x
            vy = t >= 0 ? e1y : e2y
          }
          pos[v * 2] = vx
          pos[v * 2 + 1] = vy
          v++
        }
      } else {
        for (let k = 0; k < JOIN_SEGMENTS; k++) {
          pos[v * 2] = x + COS[k]! * r
          pos[v * 2 + 1] = y + SIN[k]! * r
          v++
        }
      }
      // Tous les triangles du fan sont émis, y compris ceux dont les deux
      // sommets de couronne sont rabattus. Une version les sautait comme
      // « d'aire nulle » : c'était FAUX (relevé par la garde adverse sur la
      // branche d'origine) — le troisième sommet est le CENTRE, jamais derrière
      // le plan puisque le plan est reculé de `eps` au-delà de l'extrémité. Ces
      // triangles portent donc de la vraie couverture, précisément la bande de
      // recouvrement que `eps` existe pour créer.
      for (let k = 0; k < JOIN_SEGMENTS; k++) {
        idx[ii++] = c
        idx[ii++] = c + 1 + k
        idx[ii++] = c + 1 + ((k + 1) % JOIN_SEGMENTS)
      }
      if (tangentes) {
        // Rabattu par un plan de coupe (`anyClamp`), le disque garde ses `N`
        // sommets dans l'ordre, glissés SUR le cercle et devant le plan : un
        // raccord (sommets de couronne et coins d'un quad ordinaire, tous devant
        // le plan) reste devant lui — convexe.
        rcC = c
        // L'EMBOUT DE FIN : l'arc de devant, du coin gauche au coin droit du
        // dernier quad, dans le sens horaire (par l'avant).
        if (i === m - 1 && rcL >= 0) {
          ii = raccord(idx, ii, c, JOIN_SEGMENTS, rcL, rcAL, rcR, -1, modTour(rcAL - rcAR))
        }
      }
    }

    // Quad vers le point suivant.
    if (i < m - 1) {
      // Les coins du quad PRÉCÉDENT sont lus ici une fois, puis oubliés : seul un
      // quad ordinaire (non clippé) les remplace, plus bas.
      const pL = rcL
      const pR = rcR
      const pAL = rcAL
      const pAR = rcAR
      rcL = -1
      rcR = -1
      let x2 = subX[i + 1]!
      let y2 = subY[i + 1]!
      let x1 = x
      let y1 = y
      const dx0 = x2 - x1
      const dy0 = y2 - y1
      const len0 = Math.hypot(dx0, dy0)
      if (flat && len0 > 0.0005) {
        // caps carrés : le premier/dernier quad déborde d'un demi-rayon —
        // seulement aux VRAIES extrémités, jamais à une coupure.
        if (i === 0 && flatStart) {
          x1 -= (dx0 / len0) * r
          y1 -= (dy0 / len0) * r
        }
        if (i === m - 2 && flatEnd) {
          const r2f = subR[i + 1]!
          x2 += (dx0 / len0) * r2f
          y2 += (dy0 / len0) * r2f
        }
      }
      const dx = x2 - x1
      const dy = y2 - y1
      const len = Math.hypot(dx, dy)
      if (len > 0.0005) {
        const nx = -dy / len
        const ny = dx / len
        const r2 = subR[i + 1]!
        // A38b (version 2) : l'inclinaison des tangentes communes aux deux disques
        // (cf. `inclinaisonTangente`) — 0 hors version 2, quand les rayons sont
        // égaux, et contre un disque de BOUT QUI SAUTE (`sauteDebut`/`sauteFin` :
        // cap carré, bout tranché à plan deviné). ⚠️ Le quad tangent commence à la
        // corde de contact, décalée de `r·sin α` du centre : sans le disque du
        // bout, la bande entre le point de coupure et cette corde restait VIDE —
        // mesuré au relevé A39, un bout de 3 points coupé à la lame perdait 153
        // px² (la bande entière). Le quad perpendiculaire part du point même.
        // NaN quand un disque contient l'autre.
        const sa = tangentes && !((i === 0 && sauteDebut) || (i === m - 2 && sauteFin)) ? inclinaisonTangente(r, r2, len) : 0
        const tangent = sa !== 0 && sa === sa
        /**
         * LES QUADS SONT RABATTUS — MAIS SEULEMENT PRÈS D'UNE COUPURE, et
         * c'est le renversement d'une décision dont la prémisse est morte.
         *
         * CE QUI DISAIT LE CONTRAIRE ICI, et pourquoi c'était vrai : « un quad
         * a ses deux arêtes AUX sub-points, et le premier sub-point EST le point
         * de coupure ; un quad ne peut donc pas déborder du plan à cause de la
         * coupe ». L'argument est TAUTOLOGIQUE — sous la condition θ = 0, où θ
         * est l'angle entre la normale du plan et la direction locale du
         * segment. Et θ = 0 était garanti par construction : la normale était
         * DÉRIVÉE du premier segment brut, donc l'arête du premier quad vivait
         * littéralement DANS le plan. `fb35589` découple les deux — c'est tout
         * son objet — et θ vaut désormais jusqu'à 64° sur un ruban transverse.
         * La prémisse tombe, la décision avec.
         *
         * CE QUI DÉPASSE, exactement : les deux coins d'un quad sont
         * `P ± r·ŵ`, `ŵ` la perpendiculaire du segment, donc leur distance
         * signée au plan vaut `h ± r·(ŵ·n)` et `|ŵ·n| = sin θ` — **un coin
         * passe derrière le plan de `r·sin θ − h`**, indépendant du pas de
         * sub-point (le pas ne fixe que la PÉRIODE de la dentelure). Mesuré sur
         * un ruban droit de rayon 20, encre restée derrière le plan :
         *
         *   θ    | total    | QUAD seul | disque seul | profondeur | r·sin θ
         *   45°  |  208 px² |  **183**  |     11      |  14,0 px   | 14,14
         *   64°  |  420 px² |  **379**  |     31      |  17,8 px   | 17,98
         *   81°  | 1273 px² | **1176**  |     86      |  19,6 px   | 19,75
         *
         * — 88 à 92 % du résidu ne sont touchés QUE par des triangles de quad.
         *
         * ⚠️ CE QUE LA DÉCISION PROTÉGEAIT RESTE ENTIER, et c'est pourquoi le
         * rabattement est sous `clampS`/`clampE` et pas inconditionnel : le
         * régime visé par l'ancien commentaire est le retour du ruban par
         * COURBURE, LOIN de la coupure, contre un plan INFINI — la famille des
         * 443 px. Cette encre-là appartient au morceau et aucun autre ne la
         * fournit ; la fenêtre, restreinte au voisinage de la coupe, ne l'atteint
         * pas. Rabattre SANS fenêtre casserait cette protection et coûterait plus
         * cher que le peigne.
         *
         * ⚠️ ET LE LISERÉ DE 8 px du même commentaire n'argumente PAS contre : il
         * porte sur la MÉTHODE (projeter rentre le bord, glisser ne le rentre
         * pas), et l'analogue correct pour un quad est de glisser le long de ses
         * ARÊTES — c'est `clipDemiPlan`. Le chevauchement voulu de `eps` survit :
         * le plan est déjà reculé de `eps` au-delà de l'extrémité, et on clippe
         * sur CE plan-là.
         *
         * ⚠️ SON JUMEAU EST `skipDisk` : le disque du point de coupure remplit le
         * coin entre le quad clippé et le plan. Les deux ensemble, ou la
         * silhouette gagne une ENCOCHE là où elle avait une DENT.
         */
        let l1x, l1y, r1x, r1y, l2x, l2y, r2x, r2y
        if (tangent) {
          /**
           * QUAD TANGENT (A38b) : ses côtés sont les tangentes EXTÉRIEURES
           * communes aux deux disques, touchés en `P ± r·m`, `m = ±cos α·n +
           * sin α·u`. Le quad perpendiculaire (`P ± r·n`) s'en écarte vers
           * l'intérieur dès que le rayon varie — c'était le CRAN entre deux
           * disques d'une rampe de fuseau, profond de ~`r·α²/2` quel que soit le
           * pas. Ici l'union disques + quads est exactement l'enveloppe convexe
           * de chaque paire de disques : plus de cran. Même anneau (L1, R1, L2,
           * R2), toujours convexe : les triangles, les plans de coupe et le clip
           * au visible le lisent sans rien savoir de l'inclinaison.
           */
          const ca = Math.sqrt(1 - sa * sa)
          const ux = dx / len
          const uy = dy / len
          const mlx = nx * ca + ux * sa
          const mly = ny * ca + uy * sa
          const mrx = -nx * ca + ux * sa
          const mry = -ny * ca + uy * sa
          l1x = x1 + mlx * r
          l1y = y1 + mly * r
          r1x = x1 + mrx * r
          r1y = y1 + mry * r
          l2x = x2 + mlx * r2
          l2y = y2 + mly * r2
          r2x = x2 + mrx * r2
          r2y = y2 + mry * r2
        } else {
          l1x = x1 + nx * r
          l1y = y1 + ny * r
          r1x = x1 - nx * r
          r1y = y1 - ny * r
          l2x = x2 + nx * r2
          l2y = y2 + ny * r2
          r2x = x2 - nx * r2
          r2y = y2 - ny * r2
        }
        // FENÊTRE DU QUAD : la LAISSE SEULE (`QUAD_LAISSE`), SANS le plancher ni
        // la borne du bout d'en face qui bornent celle du disque. Elle n'est donc
        // JAMAIS plus serrée qu'elle — la phrase inverse a vécu ici et elle était
        // fausse — et elle est plus large de 40 % sur un plan DEVINÉ (`1,4 r`
        // contre `r`, cf. `fenS`/`fenE`).
        // ⚠️ CE N'EST PAS QU'UNE NUANCE DE RÉDACTION : sur un plan DEVINÉ — donc
        // sur tout ce qui existait avant les plans fournis (coupe longitudinale,
        // gomme) — le rabattement du quad mord LÀ OÙ LE DISQUE NE MORD PLUS. Un
        // morceau qui TOURNE serré fait passer des quads derrière son plan :
        // mesuré sur CETTE version, arc balayé sur 2 r, 2,9 à 79,9 px² retirés à
        // Rc/r ∈ [0,25 ; 0,35] pour r = 20/60/90, 0,00 px² dès Rc/r ≥ 0,5 — et
        // 0,00 px² EN AVANT du plan partout (aucun liseré). `banc:plans-coupe`
        // cas 14 le rejoue. Aligner cette fenêtre sur `fenS`/`fenE` reste
        // possible et n'a PAS été fait ici : ce serait un second sujet, qui
        // déplace toutes les mesures de la tranche.
        // Puis « un coin passe-t-il derrière ce plan ? », quatre produits
        // scalaires par plan.
        // ⚠️ LE PRÉDICAT EST ÉCRIT DEUX FOIS EN TOUTES LETTRES, et c'est délibéré :
        // une fonction locale le factoriserait joliment mais serait ALLOUÉE par
        // quad — donc par sub-point ET par frame sur le TRAIT EN COURS, qui
        // traverse ce bloc à chaque re-tessellation. Le chemin pointeur→pixel ne
        // paie ici aucune allocation, et le `&&` court-circuite avant la première
        // multiplication quand le trait n'a pas de plan.
        const coupeS =
          cutSOn &&
          arc < laisseQuad(r) &&
          ((l1x - cutSpx) * cutSnx + (l1y - cutSpy) * cutSny < 0 ||
            (r1x - cutSpx) * cutSnx + (r1y - cutSpy) * cutSny < 0 ||
            (l2x - cutSpx) * cutSnx + (l2y - cutSpy) * cutSny < 0 ||
            (r2x - cutSpx) * cutSnx + (r2y - cutSpy) * cutSny < 0)
        const coupeE =
          cutEOn &&
          arcTotal - arc < laisseQuad(r) &&
          ((l1x - cutEpx) * cutEnx + (l1y - cutEpy) * cutEny < 0 ||
            (r1x - cutEpx) * cutEnx + (r1y - cutEpy) * cutEny < 0 ||
            (l2x - cutEpx) * cutEnx + (l2y - cutEpy) * cutEny < 0 ||
            (r2x - cutEpx) * cutEnx + (r2y - cutEpy) * cutEny < 0)
        /**
         * LE CLIP AU VISIBLE, CÔTÉ QUAD (T3) — la MÊME lecture en trois cas que
         * pour le disque, et elle se greffe sur la machinerie de coupe qui
         * existe déjà : le rabattement par demi-plans ne fait qu'accueillir
         * quatre plans de plus, ceux des bords de la fenêtre. Aucun chemin
         * jumeau, aucun sommet recalculé ailleurs.
         *
         * La bbox se lit sur les QUATRE coins déjà calculés (`l1`…`r2`) — pas
         * sur la ligne centrale : c'est le ruban qui doit toucher la fenêtre,
         * pas son axe, et à ces zooms l'axe est hors écran de douze ordres de
         * grandeur pendant que le ruban recouvre tout.
         */
        // ⚠️ LES QUATRE `min`/`max` SONT SOUS `fenOn`, ET CE N'EST PAS DU STYLE :
        // ce bloc traverse le TRAIT EN COURS, par sub-point et par frame. Huit
        // appels de plus par quad y auraient été le premier coût réel de ce diff
        // sur le chemin pointeur→pixel. Hors fenêtre, ce qui reste est quatre
        // ternaires sur un booléen faux.
        const qMinX = fenOn ? Math.min(l1x, r1x, l2x, r2x) : 0
        const qMaxX = fenOn ? Math.max(l1x, r1x, l2x, r2x) : 0
        const qMinY = fenOn ? Math.min(l1y, r1y, l2y, r2y) : 0
        const qMaxY = fenOn ? Math.max(l1y, r1y, l2y, r2y) : 0
        const quadDehors = fenOn && (qMaxX < fx0 || qMinX > fx1 || qMaxY < fy0 || qMinY > fy1)
        const quadACheval =
          fenOn && !quadDehors && (qMinX < fx0 || qMaxX > fx1 || qMinY < fy0 || qMaxY > fy1)
        if (quadDehors) {
          // Rien : le ruban de ce segment ne touche pas la fenêtre.
        } else if (!coupeS && !coupeE && !quadACheval) {
          // CHEMIN D'AVANT, AU BIT : mêmes sommets, même ordre, mêmes deux
          // triangles. Un trait ordinaire ne quitte jamais cette branche, et un
          // morceau coupé n'en sort que pour les quads réellement à cheval.
          if (fenOn) {
            const e = Math.max(Math.abs(qMinX), Math.abs(qMaxX), Math.abs(qMinY), Math.abs(qMaxY))
            if (e > etendue) etendue = e
          }
          // ⚠️ LES RACCORDS (A38b) LISENT CET ORDRE : L1, R1, L2, R2 en `a` …
          // `a + 3` — les coins de départ en `a` (gauche) et `a + 1` (droite), ceux
          // de fin en `a + 2` et `a + 3` (retenus plus bas dans `rcL`/`rcR` pour le
          // disque suivant). Le changer sans les reprendre raccorderait le
          // mauvais côté.
          const a = v
          pos[v * 2] = l1x
          pos[v * 2 + 1] = l1y
          v++
          pos[v * 2] = r1x
          pos[v * 2 + 1] = r1y
          v++
          pos[v * 2] = l2x
          pos[v * 2 + 1] = l2y
          v++
          pos[v * 2] = r2x
          pos[v * 2 + 1] = r2y
          v++
          idx[ii++] = a
          idx[ii++] = a + 1
          idx[ii++] = a + 2
          idx[ii++] = a + 1
          idx[ii++] = a + 3
          idx[ii++] = a + 2
          if (tangentes) {
            // Angles des deux points de contact, les MÊMES aux deux bouts du quad.
            const aL = tangent ? angleTour(l1y - y1, l1x - x1) : angleTour(ny, nx)
            const aR = tangent ? angleTour(r1y - y1, r1x - x1) : angleTour(-ny, -nx)
            if (rcC >= 0) {
              if (pL >= 0) {
                // JOINT : l'arc court entre le coin du quad précédent et celui-ci,
                // de chaque côté.
                const dL = demiTour(aL - pAL)
                const dR = demiTour(aR - pAR)
                ii = raccord(idx, ii, rcC, JOIN_SEGMENTS, pL, pAL, a, dL < 0 ? -1 : 1, Math.abs(dL))
                ii = raccord(idx, ii, rcC, JOIN_SEGMENTS, pR, pAR, a + 1, dR < 0 ? -1 : 1, Math.abs(dR))
              } else if (i === 0) {
                // L'EMBOUT DE DÉPART : l'arc de derrière, du coin droit au coin
                // gauche, dans le sens horaire (par l'arrière).
                ii = raccord(idx, ii, rcC, JOIN_SEGMENTS, a + 1, aR, a, -1, modTour(aR - aL))
              }
            }
            // Les coins de FIN de ce quad (L2 en `a + 2`, R2 en `a + 3` — cf. l'ordre
            // d'émission ci-dessus), posés sur le disque suivant.
            rcL = a + 2
            rcR = a + 3
            rcAL = aL
            rcAR = aR
          }
        } else {
          // ANNEAU du quad, dans l'ordre : L1 → L2 → R2 → R1.
          qAx[0] = l1x
          qAy[0] = l1y
          qAx[1] = l2x
          qAy[1] = l2y
          qAx[2] = r2x
          qAy[2] = r2y
          qAx[3] = r1x
          qAy[3] = r1y
          let cnt = 4
          if (coupeS) cnt = echangerClip(clipDemiPlan(cnt, cutSpx, cutSpy, cutSnx, cutSny))
          if (coupeE && cnt >= 3) cnt = echangerClip(clipDemiPlan(cnt, cutEpx, cutEpy, cutEnx, cutEny))
          // LES QUATRE BORDS DE LA FENÊTRE, après les plans de coupe : l'ordre
          // est indifférent (l'intersection est commutative), la position ici
          // ne l'est pas — ils ne doivent s'évaluer QUE sous `quadACheval`,
          // sinon un morceau coupé sans fenêtre paierait quatre clips pour rien.
          if (quadACheval) {
            if (cnt >= 3) cnt = echangerClip(clipDemiPlan(cnt, fx0, 0, 1, 0))
            if (cnt >= 3) cnt = echangerClip(clipDemiPlan(cnt, fx1, 0, -1, 0))
            if (cnt >= 3) cnt = echangerClip(clipDemiPlan(cnt, 0, fy0, 0, 1))
            if (cnt >= 3) cnt = echangerClip(clipDemiPlan(cnt, 0, fy1, 0, -1))
          }
          // Moins de trois sommets : le quad est ENTIÈREMENT derrière le plan et
          // ne peint rien. C'est un cas nominal au premier quad d'une coupe très
          // oblique, pas une erreur.
          if (cnt >= 3) {
            const a = v
            for (let k = 0; k < cnt; k++) {
              const vx = qAx[k]!
              const vy = qAy[k]!
              pos[v * 2] = vx
              pos[v * 2 + 1] = vy
              v++
              if (fenOn) {
                const e = Math.max(Math.abs(vx), Math.abs(vy))
                if (e > etendue) etendue = e
              }
            }
            for (let k = 1; k + 1 < cnt; k++) {
              idx[ii++] = a
              idx[ii++] = a + k
              idx[ii++] = a + k + 1
            }
          }
        }
      }
    }

    // Arc parcouru jusqu'au sub-point SUIVANT. Sur les positions de la spline,
    // pas sur `x1`/`x2` que le cap carré de l'embout plat déplace ; et sous
    // `needArc`, pour ne pas ajouter un `Math.hypot` par sub-point au trait en
    // cours, à chaque frame, pour un cas qui ne s'y présente jamais.
    if (needArc && i < m - 1) {
      const ddx = subX[i + 1]! - x
      const ddy = subY[i + 1]! - y
      arc += Math.hypot(ddx, ddy)
    }
  }

  return { positions: pos, uvs: scratchUv, indices: idx, vertexCount: v, indexCount: ii, etendue }
}
