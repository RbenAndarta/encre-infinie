# TRANCHE A — la bascule loupe→arête PAR TRAIT (B23/B24) : rapport

> Implémenteur, 2026-08-22. Base 485e31c (`vague10-theme`), arbre propre à
> l'entrée, diff APPLIQUÉ au working tree, RIEN de committé. Le 5173 de Reda
> n'a jamais été touché (mes serveurs : 5371/5372, éteints ; jeton pris/rendu).

## 1. Résumé du diff

- `src/camera.ts` : le champ `vueExigeExact: boolean` devient
  `vueSeuilExact: number` = `2^(SEUIL_EXACT − E·Δ)` (la moitié « vue » du
  seuil, posée par `poserVue` ; `Infinity` sur refus, constante pré-élevée
  `SEUIL_EXACT_LIN` sur le chemin neutre Δ=0) + la méthode
  **`exigeExact(drawZoom, enArete)`** : `(enArete ? _z×4 : _z) >
  vueSeuilExact × drawZoom` — la bascule par trait, avec sa bande de sortie
  ×4 (`EXACT_SORTIE`). Deux constantes de module, docs réécrits.
- `src/main.ts` : le site de décision de `refreshVisible` passe de
  `if (camera.vueExigeExact)` à
  `if (camera.exigeExact(s.drawZoom, s.loupe && ancreArete(s)))` ;
  `ancreGrilleNoeud()` rend la grille RÉELLE à la racine
  (`return ancreGrille()`) au lieu de l'objet figé `{0,0}` dont la prémisse
  (« aucune arête n'existe à la racine ») tombe avec la bascule par trait ;
  trois blocs de prose mis à jour AVEC le remède (doc du drapeau `arete`,
  bloc du site de décision, sonde `seuilExact`) — les phrases que B18/B24
  listaient.
- `bancs/banc-mur-f64.mjs` (NOUVEAU, versé de l'enquête) + script
  `banc:mur-f64` au `package.json`.

En trois lignes : le régime exact (arête 2b) se décide désormais PAR TRAIT
sur SON `zoomₐ` (zoom composé vers le nœud du trait / drawZoom du trait), au
seuil existant 2⁴⁸, hystérésis de sortie ×4. La « fenêtre morte » où l'encre
à `drawZoom ≪ 1` était remplacée par le fond (les 5 captures de Reda) est
fermée : le banc-témoin passe de 6 OK · 2 KO à 8 OK · 0 KO, et le monde
ordinaire est bit-identique (attributions au bit pour les trois écarts).

## 2. Conception

**Où la décision vit.** Le calcul du seuil reste dans `poserVue`
(camera.ts:528/533/553 — une écriture scalaire par pose, aucune branche de
plus) ; la décision est la méthode `exigeExact` (camera.ts), consommée au
SEUL site qui aiguillait déjà les régimes (main.ts, `refreshVisible`,
~3622). Elle est posée par l'appel à `aChamp(s)` juste au-dessus (qui pose
la vue du nœud du trait) — la discipline existante « écrit puis lu dans la
même expression, rien ne s'intercale » est conservée.

**Unités (n°50).** `zoomₐ = (zoom composé vers le nœud du trait) / drawZoom`
= px écran par px de DESSIN — la grandeur de fidélité de la chaîne loupe
(clip + tessellation en px de dessin). La condition `zoomₐ > 2^S` se réécrit
sans jamais matérialiser `zoomₐ` (qui déborde dès Δ=32) :
`_z > 2^(S − E·Δ) × drawZoom`. Membres : px-écran-par-unité-du-nœud-caméra
des deux côtés (le `2^(E·Δ)` du seuil porte la conversion nœud-du-trait →
nœud-caméra). O(1), zéro logarithme, zéro allocation : une multiplication et
une comparaison par trait visible ; le Map.get de l'hystérésis est
court-circuité par `s.loupe` (payé pour ≤ 24 loupes, jamais pour le champ).
Débordements PAR CONSTRUCTION sûrs : seuil sous-normal ou nul à Δ ≥ 34 →
« exact partout » (juste à ces profondeurs) ; `vueZoom = Infinity` n'est
jamais lu par la décision.

**La marge, contre la loi de l'enquête** (9 cellules, `zoomₐ_casse ≈
1,7e20/coord ± 25 %`, `coord` = px de dessin des points au voisinage
regardé — bancs/banc-mur-f64.mjs, registre B23). Au seuil 2⁴⁸ ≈ 2,8e14 :

| coord (px dessin) | zoomₐ_casse | marge au seuil |
|---|---|---|
| 50 (le geste type, le t158 de Reda) | 3,4e18 | ×12 000 (4,1 ordres) |
| 500 | 3,4e17 | ×1 200 (3,1 ordres) |
| 2 000 (écran + pan) | 8,5e16 | ×300 (2,5 ordres) |
| 2e5 | 8,5e14 | **×3 seulement** |
| ≈ 6e5 | 2,8e14 | **effondrée** (casse AU seuil) |

⚠️ **Le brief disait « ≥ 3 ordres de marge pour coord ≤ 2e5 » — c'est
inexact : les 3 ordres tiennent pour coord ≤ ~500** ; à 2e5 il reste ×3, et
la marge s'effondre vers 6e5 px de dessin. Déclaré ici plutôt que
complexifié (le brief le prévoyait) : les points d'un GESTE sont bornés par
l'écran plus le pan pendant le trait (ordre 10³-10⁴) ; des coordonnées de
dessin à 6e5 exigeraient un pan de ~400 écrans PENDANT un seul trait, ou une
transformation extrême. Le cas est déclaré comme limite du seuil, pas gardé.

**L'hystérésis (leçon n°33).** Entrée au seuil PLEIN (2⁴⁸ — une borne de
fidélité ne se retarde pas) ; sortie à ×4 dessous (2⁴⁶). La bande ×4 (deux
exposants, donc toujours une arithmétique d'exposants) est intraversable par
le bruit d'un geste : facteur de zoom par frame ≤ ~1,5, cran de molette
×1,3, deux crans ×1,69 — il faut cinq crans DANS LE MÊME SENS pour la
traverser. Rester en arête ×4 sous le seuil ne coûte aucune fidélité (l'arête
est exacte partout ; à ces ratios la géométrie vraie dévie d'un demi-plan de
~6e-11 px — commentaire de `geoArete`) ; redescendre la loupe à 2⁴⁶ la rend
avec ×4 de marge de plus que le seuil. Précédents cités au code : le couple
`A_HAUT/A_BAS` (×8,4 — même partage tolérance/battement) et le ×1,35 de
`retessVisible`. Le cycle n°33 déroulé : la décision est PURE (elle ne
modifie rien) ; les bascules passent par `recalesArete`/`candidatsArete` →
`recalerLoupe`/`poserLoupe`, qui ne re-tessellent QUE sur changement d'état
(la condition d'ancre 3626) ; un aller-retour au bord coûte 1 re-tess à
l'entrée + 1 à la sortie, jamais un battement par frame.

**Les deux sens (brief d), vérifiés au code.**
- ENTRÉE (loupe→arête) : branche exacte → `anc.arete` faux → `recalesArete`
  → `recalerLoupe(s, pNoeud, false, true)` : écrit `a.arete=true` PUIS
  re-tessèle (`geoEcran`→`geoArete`) PUIS repose le mesh — dans le même
  appel, donc dans la frame.
- SORTIE (arête→loupe) : `exigeExact` faux (sous 2⁴⁶) → branche A :
  `a > A_BAS` et `ancreArete(s)` vrai → `recalesLoupe` →
  `recalerLoupe(s, pGrille, false, false)` — le commentaire existant
  (« `anc.arete` EN TÊTE : un trait qui SORT du régime exact… ») décrit
  exactement ce chemin ; ou `a ≤ A_BAS` → `rendusLoupe` →
  `retirerLoupe(s, true)` → remonté au champ immédiatement. Dans la frame
  aussi.
- COHÉRENCE géométrie/layout : les DEUX seuls écrivains de `a.arete`
  (`recalerLoupe`:3009, `poserLoupe`:3053) re-tessellent dans le même geste ;
  `layoutStroke` et `geoEcran` lisent le MÊME drapeau → un mesh dont la
  géométrie et l'échelle parlent de deux référentiels ne peut pas naître par
  ces chemins. Le résidu est nommé au § 7 (risque 2).

**`evaluerArete` à Δ=0** (le cas que la tranche OUVRE — trait de racine vu
depuis la racine) : `chaine(nd, nd)` rend `[]` (etage.ts:303) → delta=0,
composition d'ancre identité, `centreExact` et le point du bord montés en
EXPANSIONS avec `produitExact(bake, 1/drawZoom)` — l'exactitude est
indépendante de Δ ET de drawZoom par construction. Mesuré au banc : PLEIN
au cœur du ruban, aire 2,7e8 px² d'unités de nœud (= (2×demi)² avec
demi = 16·1200/(2·1,164), le chiffre attendu), pixel [28,28,30].

## 3. Auto-checklist §2 (les 6 classes, sur CE diff)

1. **Unités (n°50)** : traité au § 2 (la seule comparaison nouvelle est
   `_z·k > seuil × drawZoom`, les deux membres en px-écran-par-unité-du-
   nœud-caméra ; le seuil intègre le 2^(E·Δ) de conversion). `pNoeud` à la
   racine = `ancreGrille()` — « même couple au bit » était déjà documenté au
   site. Le mesh d'arête à Δ=0 : sommets en unités du nœud caméra, échelle
   `vueZoom` local, ancre `pNoeud` du même repère — les trois grandeurs d'un
   même nœud (la règle du commentaire de `layoutStroke`).
2. **État transitoire (n°49)** : AUCUN drapeau nouveau. L'hystérésis lit
   `anc.arete` (existant), dont les 2 seuls écrivains couplent écriture et
   re-tessellation, et dont les sorties existantes (`retirerLoupe`,
   `retirerLoupes` — ⌘Z, changement de calque, rechargement, bascule
   Galerie, rejeu) détruisent l'entrée entière. Branches de
   montage/démontage : refreshVisible (les deux branches : la dense/farMode
   ne pose NI ne recale d'arêtes — mur nommé, § 6), processMountQueue
   (`geoEcran` relit `anc.arete` courant), purge de `mounted`
   (`retirerLoupe`), compose/tuiles/vignettes : les meshes de loupe/arête y
   étaient déjà des meshes individuels — aucun chemin nouveau.
3. **TDZ (n°11)** : aucune variable ajoutée à `clearSelection` ni à un
   callback de `tools.install` ; `exigeExact` est une méthode de la classe
   Camera (instanciée avant tout), `SEUIL_EXACT_LIN`/`EXACT_SORTIE` sont des
   constantes de module camera.ts évaluées à l'import ; `ancreArete` est une
   `function` hoistée déjà lue par ce couloir. Sans objet, argumenté.
4. **Boucle de fond (n°33)** : « après convergence + 1 cran » déroulé au
   § 2 (hystérésis) : la décision est pure, les re-tessellations n'arrivent
   que sur changement d'état ou pas de grille, et `daterLoupeVide` couvre le
   cas « arête vide » (pas de remise en file par frame — le mécanisme
   `videZoom` existant). Le sabotage l'a contre-prouvé en creux : sans le
   facteur drawZoom, RIEN ne boucle non plus, le régime est simplement faux.
5. **Fondu et geste (n°47/41)** : les bascules loupe↔arête passent par
   `mountStroke(s, false)` / `recalerLoupe` → `poserMeshDeTrait` — JAMAIS
   par le fondu de naissance (le chemin existant, non modifié). Rien de ce
   qui se déplace ne transite par un fade.
6. **Vérité document vs rendu (n°48/43)** : la décision lit `s.drawZoom`
   (document) et la pose caméra ; `anc.arete` (état de RENDU) n'est lu que
   pour l'HYSTÉRÉSIS — c'est-à-dire précisément pour stabiliser l'état de
   rendu lui-même, le seul rôle où l'état de rendu est la bonne référence
   (même statut que `s.loupe` dans le couple A_HAUT/A_BAS existant). Les
   seuils sont atteignables dans le domaine réel (MIN_ZOOM = 1e-9 permet de
   tracer à drawZoom 1e-9 ; la bascule arrive à ×2,8e5 de zoom total pour ce
   drawZoom — des valeurs de tous les jours pour l'encre du dézoom).

## 4. `npm run build`

VERT (tsc + vite, « ✓ built in 2.67s ») sur le dépôt principal patché.
Aucune référence restante à `vueExigeExact`/`ANCRE_NOEUD_RACINE` (grep vide
sur src/ et bancs/).

## 5. Les tables (l'oracle de la tranche)

### 5.1 banc:mur-f64 — rouge avant / vert après / sabotage

| run | src | banc | bilan | rc | sha sortie |
|---|---|---|---|---|---|
| AVANT (nu 485e31c) | nu | v2 | **6 OK · 2 KO** — aire 0,0 · 4 sommets · pixel [247,245,240] · sonde verte 5,7e-4 px · 1 loupe (la signature in-situ au chiffre) | 1 | 2c36d88f… |
| APRÈS (patché) | patché | v2 | **8 OK · 0 KO** — arête PLEINE, aire 2,7e8, pixel [28,28,30], prémisses `vus=1` vertes, CP tombée | 0 | 8524e5d4… |
| SABOTAGE (drawZoom retiré d'`exigeExact`) | saboté | v2 | 6 OK · 2 KO | 1 | **2c36d88f… = LE SHA DU NU, au bit** |
| RESTAURÉ | patché | v2 | 8 OK · 0 KO | 0 | **8524e5d4… = LE SHA DU VERT, au bit** |

Le sabotage rend la sortie de l'arbre nu AU BIT : la ligne
`× drawZoom` est, à elle seule, la frontière entre les deux mondes.
Le témoin drawZoom 1 à ×9e14 : OK et IDENTIQUE (aire 8,4e-3) sur nu,
patché et saboté — la décision par trait à drawZoom = 1 rend l'ancienne
au bit, mesuré.

### 5.2 ⚠️ ERRATUM D'INSTRUMENT (banc v1 → v2), déclaré sans lissage

Le banc livré par l'enquête (v1) mémorisait la position du palier
(`xM = ox + coord/dz`) AVANT ses téléportations ; or le palier SAIN déclenche
le rite de rebasage (|−7e10| × 4,8e7 = 3,4e18 ≥ 1e12), qui décale TOUT le
monde racine — la 2ᵉ téléportation (palier cassé) atterrissait dans un
DÉSERT : `vus = 0`, `0 loupe`, papier d'un endroit VIDE, **sur l'arbre sain
comme sur le cassé** (prouvé par sonde dédiée : compteurs
`poses=1 · evals=1 · pleines=1 · rendus=1` — l'arête du palier sain avait
été posée puis rendue quand la vue est partie ailleurs). Le rouge v1
accusait le mur en mesurant en partie un désert (leçons n°46 : une sonde se
re-dérive du monde ; n°126 : l'instrument qui ne voit plus son sujet).
CORRECTIF D'INSTRUMENT (jamais des attendus) : la position se re-dérive de
`originX` au moment de CHAQUE saut (`posDe`), et deux PRÉMISSES nouvelles
assertent `vus ≥ 1` aux deux paliers. Avec l'instrument corrigé, le rouge du
nu est le VRAI mur (mesh monté-visible-VIDE : aire 0,0, 4 sommets écrasés,
sonde verte — exactement le debug in-situ). Les sorties v1 sont archivées
(`*.AVANT-nu.txt`, `*.APRES-patche.txt`) avec cet erratum pour lecture.
Le « 3 OK · 2 KO » du brief était le bilan d'une v1 d'enq2 ; la référence
certifiée d'enq2 portait déjà 4 OK · 2 KO ; le banc v2 livré rend 6 OK · 2 KO
(deux prémisses de plus). ⚠️ ERRATUM DE SHA HÉRITÉ (R1 garde banc, n°116) :
le sha « b19c4576… » que la première version de ce paragraphe recopiait du
rapport d'enquête (ligne 503) ne correspond PAS au fichier réel
`enq2/banc-mur-f64.rouge-de-reference.txt`, qui porte `2cea069b…` — le
CONTENU, lui, concorde mot pour mot (4 OK · 2 KO · rc 1). Faute amont du
dossier d'enquête, consignée ici pour les archives.

PRÉCISION DE LA GARDE BANC (compteurs de la sonde-désert, PAR ARBRE) : les
quatre compteurs `poses=1 · evals=1 · pleines=1 · rendus=1` cités ci-dessus
sont ceux de l'arbre PATCHÉ (le seul où une arête existe au palier sain) ;
sur l'arbre NU ils valent `poses=1 · evals=0 · pleines=0 · rendus=1` (la
loupe posée puis rendue, aucune évaluation 2b) ; `vus=0` au palier décalé
sur LES DEUX arbres — le désert frappe les deux côtés. Artefacts archivés :
ma sonde rejouée par la garde (`garde-a/rejeu-sonde-desert-nu.txt` sha
cf7b2355…, `garde-a/rejeu-sonde-desert-patche.txt` sha fa07500c…) et MON
rejeu archivé au regel (`tranche-a/sonde-palier-casse.patche.txt`, sha au
manifeste).

### 5.3 Le monde ordinaire (nr-*, A/B nu vs patché — 18 runs + 2 rejeux)

| banc | verdict A/B | détail |
|---|---|---|
| loupe-vide | BIT-IDENTIQUE | 7a5a052a… des deux côtés |
| rotation | BIT-IDENTIQUE | 8f00c5e1… |
| gestes | BIT-IDENTIQUE | 3b246cf2… |
| etage | BIT-IDENTIQUE | ae2c588d… |
| clamp-zoom | BIT-IDENTIQUE | cadbb403… (= le sha de référence du plan-t4 v2) |
| profondeur | BIT-IDENTIQUE | f554b691… — le monde profond 10^40 n'a pas bougé d'un bit |
| encre-noeuds | ÉCART ATTRIBUÉ | 1 ligne : taille de l'export .encre 48280→48276 car. La date ISO du manifeste (encre.ts:302) traverse le gzip. **PREUVE au bit : nu run2 = bca00c9a… = le sha du patché** — deux runs du même arbre nu rendent les deux valeurs |
| zoom-profond | VERDICTS IDENTIQUES | exit 1 des DEUX côtés = les rouges de coût C3 du registre ; **110/110 lignes de verdict identiques** (noms + OK/KO, chiffres exclus) ; seuls chronos et notes varient (le banc chronomètre, il n'est pas bit-reproductible entre deux runs quelconques) |
| naissance-profonde | ÉCART ATTRIBUÉ | cas 6ter « 0 px KO » au run 1 patché = l'INTERMITTENCE B19 du registre (déjà observée au sain, « course de repaint après réimport »). **PREUVE au bit : patché run2 = d6cc7e50… = le sha du nu ET la sortie de référence v1/v2 du plan-t4** |

## 6. Chemins hors périmètre, DÉCLARÉS (brief f)

- **farMode/dense** : la boucle par trait ne tourne pas — aucune arête posée
  NI recalée ; une arête vivante à travers une bascule d'étage en vue dense
  est le mur nommé du rapport plan-t4 v2 § 8. Inchangé ici.
- **`?legacy=1`** : le site de décision N'EST PAS gaté sur `useChunks` (le
  commentaire du déclencheur le veut ainsi — « le legacy souffre du même
  mur ») : la bascule par trait s'y applique donc par le même chemin, et
  `poserLoupe`/`layoutStroke` n'ont pas de branche legacy divergente.
  → MESURÉ PAR LA GARDE BANC (levée de ma déclaration « non mesuré ») : le
  banc-mur joué en `?seed=1&legacy=1` sur l'arbre patché rend **8 OK · 0 KO,
  rc 0, sortie BIT-IDENTIQUE au run chunks** (8524e5d4… —
  `garde-a/rejeu-mur-patche-LEGACY.txt`, banc modifié 2 lignes
  `garde-a/banc-mur-f64.legacy.mjs` sha def78803…, prémisse `useChunks=false`
  vérifiée). Limite honnête de la garde : cela valide le chemin DU BANC-MUR
  en legacy, pas le mode legacy en général.
- **`thicknessLocked`** : exclu par la condition EXISTANTE du déclencheur
  (`!s.thicknessLocked`) — jamais de loupe ni d'arête ; son mur propre est
  inchangé.
- **B25** (les sondes de la loupe mesurent l'ancre, jamais l'aire) : reste
  OUVERTE. La sonde passive « aire nulle sous réponse non-vide » n'a PAS été
  posée : la casse rend une étendue de quelques ulps (pas un zéro exact), un
  compteur exigerait un seuil de conception — un seuil arbitraire serait un
  refus déguisé (n°48). Le banc-mur-f64 (cas « la sonde du moteur VOIT la
  casse ») documente le trou de l'extérieur en attendant.
- **B21/B22** (le saut au seuil : l'uni au bord) : INCHANGÉS et toujours à
  l'arbitrage de Reda. Ma tranche déplace leur DOMAINE : pour l'encre à
  `drawZoom ≪ 1`, le franchissement du seuil (désormais à
  zoom total ≈ 2,8e14 × drawZoom) remplace la loupe par l'uni/bord exact —
  c'est l'effet B21 connu, à la place du FOND d'avant.

## 7. Risques & questions ouvertes (sans lissage)

1. **La sortie ×4 change le point de bascule descendant du monde profond à
   drawZoom ≈ 1** (avant : sortie au seuil sec 2^16 local à Δ=1 ; après :
   2^14). `banc:profondeur` et `banc:etage` sont BIT-IDENTIQUES (leurs
   trajectoires ne redescendent pas dans la bande), mais un geste réel qui
   redescend ×4 sous le seuil avec une arête vivante rendra sa loupe deux
   crans plus tard qu'avant — voulu (hystérésis), à sentir par Reda.
2. **Coïncidence d'ancre à travers une bascule d'étage** (préexistant,
   ÉTENDU par la tranche) : la condition de recalage d'une arête compare
   `anc.x/y` à `pNoeud` (valeurs) ; si la caméra change de NŒUD et que les
   deux grilles rendent par hasard la même valeur (réaliste surtout à 0,0
   pile), l'arête garde une géométrie de l'ancien repère layoutée au zoom
   local du nouveau — un mesh faux d'un facteur 2^32 jusqu'au prochain pas
   de grille. Fenêtre étroite (il faut l'égalité EXACTE des deux ancres,
   deux grilles de pas différents — les valeurs communes sont rares hors 0),
   jamais observée ; le remède propre serait de mémoriser le nœud du repère
   de l'ancre dans l'entrée et de recaler sur changement — un champ de plus
   (n°49), HORS de ce diff mono-sujet. À trancher par le lead.
3. **`retessVisible` et `camera.zoom = Infinity`** (préexistant) : le drift
   de recuisson lit le zoom COMPOSÉ ; à Δ ≥ 32 étages il vaut Infinity et le
   drift force une re-tessellation par tour de curseur (budget 2/frame, pas
   un livelock). Ma tranche n'y touche pas ; les arêtes de racine qu'elle
   crée ont un zoom composé fini.
4. **Le rite de rebasage décale toutes les ancres** (`a.x/y`) : pour les
   arêtes de RACINE que ma tranche crée, l'ancre est en unités racine — le
   décalage est JUSTE pour elles (et la géométrie, relative à l'ancre, suit).
   Une arête d'un nœud PROFOND pendant un rite racine reste le trou
   théorique préexistant (le rite refuse hors racine ; la coexistence exige
   une remontée + un produit ≥ 1e12 dans la même fenêtre — non constructible
   au banc à ce jour).
5. **Marge du seuil pour coord énorme** : § 2 — s'effondre vers 6e5 px de
   dessin. Domaine hors geste ; si une transformation sait un jour fabriquer
   de tels points, le seuil devra descendre ou la loi être re-mesurée.
6. **L'intermittence B19 reste vivante** (vue une 3ᵉ fois ici, côté patché
   run 1) — la sonde du § 8.9 du rapport de la levée reste non jouée ;
   l'entrée B19 du registre pourrait s'enrichir de cette occurrence (props
   au lead : c'est son registre, je n'ai pas touché aux docs versionnés).
7. **Idle des runs mur-f64** : relevé au début du bloc (83,8 %) et par-run
   pour la série nr (82-96 %) — pas de relevé individuel par run mur-f64 ;
   tous des verdicts déterministes (seuil 35 % largement tenu), déclaré.
   Et R3 de la garde banc, de forme : le CWD à espaces était consigné
   GLOBALEMENT au manifeste (« CWD de TOUS les runs »), pas répété par ligne
   du journal nr — à consigner PAR RUN la prochaine fois (les rejeux de la
   garde depuis ce CWD rendent les shas au bit, la règle est tenue en
   pratique).

## 8. Script de banc pour Reda (le gate ressenti, navigateur)

Sur SON document réel (localhost:5173, build patché) :
1. Retrouver la zone de ses 5 captures (le repère « ADAM BASE ×1,6e-9 » —
   l'encre noire tracée en plein dézoom). Overlay `d` allumé.
2. Refaire SA trajectoire : molette montante continue de ×10^8 vers ×10^15
   sur l'encre noire. ATTENDU : **l'encre ne disparaît plus jamais** — plus
   de fond plein écran entre ×10^9,1 et ×10^14,5 (la fenêtre morte). Dès
   ×~2,8e5 de zoom total sur cette encre (drawZoom 1e-9), le HUD doit
   montrer les compteurs d'arêtes qui vivent (`pleines`/`bords` montent) et
   le bord du trait devient un bord modèle (droit/uni — l'effet B21 connu,
   arbitrage en cours) au lieu du bord tessellé. À AUCUN cran le papier ne
   doit remplacer l'encre.
3. Redescendre à la molette sur la même encre : la loupe reprend ~2 crans
   sous le point d'entrée (hystérésis ×4) — vérifier qu'aucun battement
   visuel (clignotement arête↔loupe) n'apparaît en oscillant d'un cran
   autour du seuil.
4. Cas synthétique : `?seed=1`, dézoomer au plancher (×1e-9), tracer un
   trait, remonter à la molette jusqu'au fond (×10^15). ATTENDU : l'encre
   tient à tous les crans (avant la tranche : fond éternel dès ×10^9 sur
   66a8039, fenêtre morte sur 485e31c).
5. Monde ordinaire : dessiner/zoomer/annuler comme d'habitude à drawZoom ~1
   — RIEN ne doit avoir changé (mesuré bit-identique en headless ; le
   ressenti de Reda est le juge).

## 9. Livrables et environnement

- Diff APPLIQUÉ au working tree du dépôt principal (non committé) ;
  `git status` : `src/camera.ts`, `src/main.ts`, `package.json` modifiés,
  `bancs/banc-mur-f64.mjs` nouveau. `git log 485e31c..HEAD -- src/ bancs/`
  = 0 commit (check de non-régression par symbole).
- `tranche-a/tranche-a.patch` (sha 9e979a3c…), `tranche-a.SHAS.txt`
  (manifeste complet), sorties brutes, `*.final`/`*.sain`,
  `serie-nr.journal.txt` (sha + exit + idle par run), la sonde d'autopsie
  `sonde-palier-casse.mjs`.
- Worktrees `wt-a-nu` (5371) et `wt-a-patche` (5372) LAISSÉS EN PLACE pour
  le rejeu de la garde (serveurs éteints, jeton rendu, `wt-a-patche`
  restauré au patch exact — shas vérifiés). Ils m'appartiennent
  (préfixe wt-a-) ; à retirer par moi sur demande du lead.
- Le 5173 de Reda : jamais utilisé ; l'édition de src/ du dépôt principal a
  fait recharger sa page par HMR (accepté par lui au brief).
