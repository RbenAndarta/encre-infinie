# Enquête 2 — repro du « fond dans l'encre noire » (captures HUD #4-#8)

> Agent `enq2`, 2026-08-22. **Lecture seule** : aucun fichier du dépôt touché,
> aucun commit. Worktree jetable `wt-enq2-repro` sur `66a8039` (le build exact
> des captures de Reda), node_modules par clone APFS, serveur 5360, jeton pris
> et rendu par blocs, verrou d'autrui jamais cassé.
>
> **Le rapport est en DEUX parties.** La partie I est l'enquête initiale
> (matrice distances × états × chemins de rendu), close sur « non reproduit
> dans ses hypothèses » — gardée telle quelle, c'est l'archive qui a ÉLIMINÉ
> H1/H2/H3-rastériseur. La partie II (§ 7+) est la reprise après le debug
> IN-SITU du lead sur le canvas réel de Reda, qui a nommé le mécanisme : LE
> MUR f64 DE LA LOUPE pour un trait à drawZoom ≪ 1 — reproduit ici en
> headless, loi validée, banc-témoin livré.

# ═══ VERDICT FINAL ═══

**1. NON REPRODUIT sur montages à drawZoom ≥ 0,077** (partie I : 8 cellules
valides, 100 % d'encre partout) — requalifié en **CONFIRMATION EN CREUX du
facteur drawZoom** : tous ces drawZoom placent le mur f64 hors des fenêtres de
test (loi du § 8.2), c'est exactement pourquoi rien n'y cassait.
**2. MÉCANISME CLOUÉ IN-SITU par le lead** sur le canvas réel de Reda (voir
`rapport-debug-insitu.md` : trait id 158, nd 0, **drawZoom 1e-9** tracé en
plein dézoom, casse à ×10^9,13 — géométrie de loupe quantifiée sur la grille
2^-47 lue dans le buffer `aPosition` : 7,105427357601002e-15 exactement, puis
écrasée à zéro, quad d'aire nulle, mesh monté-visible-vide, sondes vertes ;
**dettes B23/B24** transmises au registre via impl-v2).
**3. REPRODUCTION HEADLESS : FAITE, loi validée** (partie II) — un trait tracé
à drawZoom 1e-9, regardé en montant à la molette : la table maîtresse montre
la grille (minAbs en multiples exacts de 2^-47 : 28 → … → 1,0 = 7,11e-15),
l'aire s'effondre, l'écran passe de 100,0 % à 0,0 % en UN cran (×10^9,52,
zoomₐ 3,33e18) pendant que les sondes restent vertes — le HUD des cinq
captures, à l'identique. **La loi `zoom_casse ∝ drawZoom/coord` tient sur 9
cellules** (zoomₐ_casse ≈ 1,7e20/coord, invariant sur 3 ordres de drawZoom ;
MAX_ZOOM protège l'encre à drawZoom ≳ 0,01). Le banc-témoin rejouable (rouge
de référence + témoin-vert drawZoom 1) est `enq2/banc-mur-f64.mjs`. Détail aux
§ 7-12 ; le script console reste en confirmation croisée OPTIONNELLE chez
Reda, plus un pivot.

---

# PARTIE I — l'enquête initiale (close ; ses réfutations restent acquises)

## 0. Verdict de la partie I : NON REPRODUIT dans ses hypothèses — deux des trois éliminées

Huit cellules valides, deux yeux indépendants (screenshot du compositing réel
+ export), le VRAI GPU (ANGLE Metal / Apple M2), l'état-caméra exact des
captures (étage 1, zoom local < 1, hystérésis) créé par le chemin réel et TENU
cran par cran, les deux profils d'encre (drawZoom 1 sous loupe ; drawZoom
~3,5e8 et drawZoom local 0,077 dans les chunks — nd 0 et nd 1), le rite de
rebasage RÉELLEMENT traversé, le composite multi-calques : **aucun pixel
d'encre n'a jamais disparu**. Diff avec le document vide : 100 % (loupe) /
couverture 88 % tenue (chunks) sur toutes les traversées [10^8,55 ; 10^10].

- **H1 (rebasage / A3 dangereux) : RÉFUTÉE** — par le code (le rite REFUSE hors
  racine : il ne peut pas se déclencher dans l'état étage-1 de Reda) ET par la
  mesure (à la racine, le rite réel tombe PILE à 10^8,92 — dans sa fenêtre — et
  coûte zéro pixel : `retessFenetre` 0→1 répare dans la même passe).
- **H2 (mélange local/total sous « étage ≥ 1, local < 1 ») : RÉFUTÉE dans
  toutes les formes testées** — trois distances, deux chemins de rendu, deux
  nd, composite compris.
- **H3 (le rastériseur / la machine et le document de Reda) : VIVANTE, la
  seule** — resserrée par le fait que le juge headless était déjà Metal/M2 et
  que écran et extract n'ont jamais divergé. Le prochain coup est chez LUI :
  `script-console-reda.txt` (livrable 3) départage en un collage géométrie vs
  compositing, et dumpe ce que le HUD ne dit pas (les traits sous la vue et
  leur chemin de rendu réel).
  **ERRATUM (recadrage du lead, même nuit — la lecture ci-dessus est close)** :
  H3 s'est RÉSOLUE, et pas en rastériseur — le debug in-situ
  (`rapport-debug-insitu.md`) a montré la géométrie nulle CÔTÉ CPU (buffer
  `aPosition`), donc le GPU n'a jamais rien eu à jeter. Le facteur que toutes
  les cellules de cette partie manquaient est le **drawZoom ≪ 1** du trait
  regardé (id 158 : 1e-9) : voir la partie II. Le « prochain coup chez lui »
  n'est plus un pivot — le script console reste en confirmation optionnelle.

Découvertes latérales payées par l'enquête : **B14 confirmée expérimentalement
deux fois** (un export remonte la caméra à la racine — a détruit un montage
entier avant d'être compris), et la preuve que **le HUD peut être entièrement
sain pendant qu'une encre chunkée disparaîtrait** (aucun compteur ne parle des
chunks — « 1/355 visibles » ne compte que les meshes).

## 1. Ce que les captures + le code tranchent AVANT toute mesure

Les cinq captures sont arithmétiquement cohérentes entre elles et avec le code
(`E = 32`, bande stable `[2⁻⁴, 2³²)`, `etage.ts:91-92`) :

| image | zoom total | étage | local | bascules | loupe | pire écart | mounted | écran |
|---|---|---|---|---|---|---|---|---|
| #4 | 2^28,9 (×10^8,7) | 1 | ×0,117 | 7 | 1/24 | 8,7e-4 (étendue) | 1/355 | NOIR (sain) |
| #5 | 2^30,1 (×10^9,1) | 1 | ×0,268 | 7 | 1/24 | 9,6e-4 (étendue) | 1/355 | FOND plein écran |
| #6 | 2^47,9 | 1 | ×10^4,8 | 7 | 1/24 | 8,8e-6 (loupe) | 1/355 | fond |
| #7 | 2^48,2 | 1 | ×10^4,9 | 7 | 1/24 | 6,0e-4 (étendue) | 1/355 | fond |
| #8 | 2^86,4 | 2 | ×10^6,7 | 8 | 1/24 | 6,0e-4 (étendue) | 1/355 | fond |

La 8ᵉ bascule tombe PILE à la traversée de 2^64 (descente d'étage 1→2 quand le
zoom local atteint 2³²) : la trajectoire de Reda est bien une montée à la
molette continue depuis l'état #4, sans autre événement de caméra.

**Cinq faits gravés :**

1. **« traits 1/355 visibles » = `mounted.length`** (main.ts:17445 →
   debug.ts:269). Ce n'est PAS le compte de la requête quadtree (`vus`) : c'est
   le nombre de MESHES INDIVIDUELS MONTÉS. Pendant tout le symptôme, un mesh de
   loupe est monté.
2. **« pire écart X (étendue) »** = `pireEtendue × 2⁻²⁴` (debug.ts:44-64,
   `precisionEcran()` main.ts:2989). À 9,6e-4 px, `pireEtendue` ≈ 16 100 px
   écran ≈ **la fenêtre de clip de 16 écrans, PLEINE** (`LOUPE_FENETRE_M = 16`,
   main.ts:1701). Or `daterLoupeVide` remet `etendue` à 0 : si le clip avait
   rendu une géométrie vide, l'étiquette n'aurait pas pu rester « (étendue) »
   avec cette magnitude, et `mounted` serait tombé à 0.
   **⇒ Le symptôme n'est PAS « clip vide » : c'est un mesh MONTÉ, PLEIN
   (étendue ≈ fenêtre), déclaré précis à ~1e-4 px — et invisible.** Trois
   familles restent : (a) mesh posé au mauvais endroit (layout), (b) géométrie
   clippée autour du mauvais point (fenêtre/ancre à côté), (c) rastériseur qui
   jette (constat n°23).
3. **Aucun rebasage ne peut se déclencher dans l'état du symptôme.**
   `rebaseIfNeeded` REFUSE hors racine (`if (this.node !== 0) return null`,
   camera.ts:1165) — et Reda est à l'étage 1 (node ≠ 0) de #4 à #7. Le produit
   surveillé est d'ailleurs le produit LOCAL (`|_x| × _z`, camera.ts:1131-1134),
   pas |centre monde| × zoom total. **La forme forte de H1 — « le rite se
   déclenche quand |centre|×zoom franchit 1e12 et le symptôme naît là » — est
   réfutée par le code pour l'état de Reda.** Elle reste jouable à la RACINE
   (cellule de contrôle) : là, le rite se déclenche réellement à 1e12.
4. **A3 « sens dangereux » est géométriquement inatteignable pour ce symptôme.**
   Le rite décale bien `a.x/a.y` des loupes (main.ts:17100-17103) et PAS
   `fx0…fy1` (la dette est réelle). Mais après un rebasage, la vue vit autour
   de 0 et l'ancienne fenêtre autour de l'ancienne position (ex. 1200 u) avec
   une demi-largeur de ~8 écrans monde (~1e-5 u au zoom du symptôme) :
   `fenetreCouvre` répond « pas couvert », force une re-tessellation
   (`forcesLoupe`, main.ts:3285-3293) et répare en une frame — le sens BÉNIN
   déjà mesuré (`retessFenetre` 0→4). Pour que la garde AFFIRME couvrir à tort,
   il faudrait que la vue post-rebasage retombe DANS la fenêtre pré-rebasage :
   impossible dès que le pâté est à plus de 8 écrans monde de l'origine — soit
   toujours, dans le régime du symptôme.
5. **L'état « étage 1, zoom local < 1 » ne peut PAS venir d'`allerA`.** Un
   repère est toujours une adresse de racine (`poseCourante` enregistre les
   accesseurs composés, main.ts:19713) et `allerA` écrit les setters — qui
   appellent `racine()` (camera.ts:296-337) ; un `nd` non nul est nommé en
   console et posé à la racine quand même (main.ts:19730-19732). L'état de Reda
   vient donc de la molette seule : téléportation ×4,7e8 (racine, local 4,7e8 <
   2³², pas de bascule), montée molette au-delà de 2³² (descente, bascule),
   puis REDESCENTE molette jusqu'à 2^28,9 — le local (0,117) reste au-dessus du
   seuil de remontée (2⁻⁴ = 0,0625, hystérésis), la caméra RESTE à l'étage 1.
   C'est exactement le montage joué ici (chemin (b) du brief) — et l'état que
   les cinq montages A-E de l'enquête précédente n'ont jamais joué (tous en
   `zoomAtDirect` depuis la racine, local ≥ 1).

## 2. Le montage, et les trois instruments jetés en route (déclarés, leçon n°126 — le troisième est au § 3.3)

Worktree `wt-enq2-repro` sur `66a8039` exactement (0 fichier modifié dans
`src/`, sha au manifeste), serveur vite 5360, Chrome headless 1200×800 via le
harnais du dépôt (`bancs/harnais.mjs`), `?seed=1`. **Le rastériseur qui juge
est le VRAI GPU : « ANGLE Metal Renderer: Apple M2 »** — pas SwiftShader —
c'est-à-dire la même famille que la machine de Reda (l'œil « écran » du montage
a donc du poids face à H3 ; ce qui reste hors de portée : son dpr 2 et son
document réel).

Le pâté : 14 traits opaques épais superposés (drawZoom 1, nd 0), couvrant la
zone de mesure autour du point monde `(distance, 0)` ; la plongée se fait au
cœur du trait-cœur — au fond, 1 seul trait visible, 1 loupe active, comme le
« 1/355 » de Reda. Trajectoire fidèle : téléportation type `allerA` (setters)
à ×4,7e8, puis molette RÉELLE par CDP (`mouseWheel` notched ×1,25 par cran)
jusqu'à la bascule (étage 1), redescente molette (×0,75) sous 2^28,4, puis la
plage de mesure en crans fins ctrl-wheel (f ≈ 1,1), stabilisation aux
conditions de snap de `Camera.update` à chaque cran.

**Run 1 — instrument mort, déclaré.** Les gestes du pâté démarraient à
x=40/y=40 : sur le rail d'outils et la toolbar. 2 gestes sur 13 ont tracé ;
le témoin ×1 rendait 1,4 %. La garde de prémisse (n°101) a refusé de mesurer
(`PRÉMISSE FAUSSE — le témoin ×1 ne discrimine pas`) au lieu de publier des
« 0 % de fond » — sorties archivées `*.RUN1-instrument-mort.txt`.

**Run 2 — l'œil export DÉTRUISAIT l'objet mesuré, et c'est une confirmation
expérimentale de la dette B14.** La cellule étage-1 partait de l'état exact de
Reda (node 1, étage 1, local ×0,0765, 1 loupe, 1 mesh — départ validé), mais
dès le cran 1 la caméra était revenue à la racine : **l'export de l'instrument
lui-même** — `exporter.ts` restaure la pose par les six setters, qui appellent
`racine()` (dette B14 du registre) — remontait la caméra à chaque capture.
Reda n'exporte pas pendant sa montée : ces crans-là ne jouaient plus sa
trajectoire. Sortie archivée `*.RUN2-invalide-B14-export-remonte-la-camera.txt`.
Depuis le run 3, l'œil par cran est le SCREENSHOT seul (non perturbant,
vérifié : l'étage survit) ; l'export ne se prend qu'au premier cran de fond
détecté (A/B écran-extract, protocole n°23) et au dernier cran.

**La cellule RACINE du run 2 est, elle, VALIDE** (à la racine, `racine()` est
un no-op : l'export n'y perturbe rien) — c'est elle qui règle H1, voir § 3.

## 3. La matrice

### 3.1 Cellule racine, 1200 u, [10^8,59 ; 10^9,29] — RUN 2, VALIDE : le rite a TOURNÉ, l'encre n'a pas bougé

C'est la table qui règle H1 par la mesure. Le pâté est à 1200 u de l'origine ;
`camX` vaut 1,20e3 et `produitRebase` monte cran après cran : 4,7e11 → 1,0e12.
**Entre les crans 8 (10^8,92) et 9 (10^8,96), le rebasage d'origine flottante
s'est réellement déclenché** : `camX` saute à 0, le produit retombe à 0, et
`retessFenetre` passe de 0 à 1 — la garde de couverture (`fenetreCouvre`) a vu
la fenêtre non décalée (dette A3) et a FORCÉ une re-tessellation, dans la même
passe. Diff avec le document vide : **100,00 % à tous les crans, sur les DEUX
yeux (export et écran)**, y compris au cran du rite et à celui d'après.

Le seuil du rite (|1200| × zoom ≥ 1e12 ⇒ ×8,3e8 = 10^8,92) tombe PILE dans la
fenêtre du symptôme de Reda [10^8,7 ; 10^9,1] — la coïncidence arithmétique
du brief est réelle, le rite se déclenche bien là — mais il ne coûte AUCUN
pixel : le sens dangereux d'A3 ne s'exprime pas, le sens bénin (une retess
forcée) fait exactement ce que le code promet.

### 3.2 Matrice étage-1, chemin LOUPE (run 3 — instrument screenshot, fidèle) : PAS DE FOND, partout

Trois cellules, pâté drawZoom 1 sous loupe, état étage-1 TENU sur toute la
traversée (l'étage, le compteur de bascules et le zoom local sont relevés à
CHAQUE cran — aucune remontée parasite cette fois) :

| cellule | plage traversée | état tenu | diff écran | verdict |
|---|---|---|---|---|
| **1200 u** (la fenêtre de Reda) | 10^8,56 → 10^9,26 (18 crans) | étage 1, local 0,084 → 0,425 | **100,00 % partout** | PAS DE FOND |
| **240 u** (la fenêtre du repère « bug 2 » ×4,2e9) | 10^9,3 → 10^10 (18 crans) | étage 1 | 100,00 % partout | PAS DE FOND |
| **2400 u** | 10^8,55 → 10^9,2 (17 crans) | étage 1 | 100,00 % partout | PAS DE FOND |

Export de contrôle au dernier cran de chaque cellule : `ENCRE-SOMBRE #1c1c1e
100 %` — les deux yeux d'accord. Le mesh de loupe du dernier cran est sain
partout (1 quad clippé ±6,7e-6 px dessin, emprise écran ≈ 16 écrans ⊃ vue).
Le seuil d'apparition ne SUIT PAS la distance du pâté à l'origine : il n'y a
pas de seuil, il n'y a pas de fond, sur ce chemin de rendu.

### 3.3 Le chemin de rendu que la matrice loupe NE couvre PAS — et qui est
### très probablement celui de l'encre de Reda (run 4)

L'écran noir de Reda à ×4,7e8 est de l'encre TRACÉE vers ce zoom (il y
dessine — ses repères le disent). De tels traits ont `drawZoom ≈ 4,7e8` et des
origines à ~1e-6 unités du point regardé : `aChamp = |origine − caméra| × zoom
≈ 2e3 px ≪ 8,4e5` — **aucune loupe ne se pose, l'encre vit dans le champ de
CHUNKS**, dont AUCUN compteur du HUD ne parle (« traits 1/355 visibles » ne
compte que les meshes ; la seule loupe visible de ses captures porte un AUTRE
trait, ancien). Le commentaire d'`aChamp` (main.ts:2814) le dit lui-même :
le déclencheur lit l'origine du TRAIT, pas l'ancre de sa CELLULE de chunk —
« la loupe se pose un peu tard, jamais trop tôt ».

**Run 4 — troisième instrument jeté, déclaré.** Le verdict « fond si diff
< 95 % » était calibré pour le chemin loupe (départ plein à 100 %) ; le pâté
chunks tracé en passes espacées de 40 px ne couvrait que 35 % à son échelle,
et zoomer ne referme JAMAIS ces gouttières (elles grandissent comme les
traits) : le verdict criait « fond » au premier cran sur une couverture qui
MONTAIT (43,8 % contre 35,1 % au départ — rien n'avait disparu). Sorties
archivées `*.RUN4-seuil-absolu-artefact.txt`. Le montage, lui, était bon et
riche : chunks-racine = traits nd 0 drawZoom 3,53e8, 0 loupe, 0 mesh ;
chunks-etage = **traits nd 1, drawZoom local 0,0765 — l'encre de la levée,
née à l'étage** ; et B14 re-confirmée une seconde fois (l'export du protocole
de bissection a remis node 0). Depuis le run 5 : pâté en passes de 12 px
(vrai aplat) et verdict par PERTE RELATIVE (fond = couverture < 55 % de la
ligne de base de départ, plancher 20 %).

**Run 5 (instrument valide : aplat en passes de 12 px, ligne de base 88,0 %,
verdict = perte relative) — PAS DE FOND sur les deux profils chunks :**

| cellule | encre | état tenu | couverture | verdict |
|---|---|---|---|---|
| chunks-racine | 15 traits nd 0, drawZoom 3,53e8 — l'encre PRÉ-levée de Reda | racine, 0 loupe, 0 mesh | tient sur 18 crans (10^8,6 → 10^9,3), export final 100 % encre | PAS DE FOND |
| chunks-etage | 15 traits **nd 1, drawZoom local 0,0765** — l'encre POST-levée, née à l'étage | étage 1, 0 loupe, 0 mesh | tient sur 18 crans, export final 100 % encre | PAS DE FOND |

L'œil écran et l'export concordent partout — aucune divergence écran/extract
observée sur aucune cellule d'aucun run (la famille n°23 ne s'est jamais
exprimée en headless Metal).

### 3.4 Le composite multi-calques (run 6) — le pipeline du document de Reda : PAS DE FOND

Cellule `chunks-etage-composite` : le pâté (47 traits, aplat 88 %) vit sur un
SECOND calque (traits nd 1, drawZoom local 0,0765), le rendu passe par le
compositing FBO par calque (leçon n°52 appliquée dans les deux sens : le mode
riche se teste aussi). La couverture tient sur 18 crans, export final 100 %
d'encre. Le chemin composite n'est pas le coupable non plus.

### 3.5 La complétude que la table 2400 u a offerte par accident

Le dump des meshes de la cellule 2400 u montre des origines DÉCALÉES de la
distance (originX −120 = 2280 − 2400) : le rite s'était déclenché pendant la
MONTÉE de préparation (produit 2400 × 4,2e8 ≥ 1e12, caméra encore à la
racine). L'arithmétique qui s'en déduit ferme une variable entière : **le
régime « étage 1 avec pose composée lointaine » est inatteignable.** Quelle que
soit la position P de la plongée : si |P| < 232 u, la bascule (2³²) arrive
avant le seuil du rite (1e12/|P|) et le nœud d'étage est ancré à moins de
232 u ; si |P| > 232 u, le rite nettoie AVANT la bascule et le nœud est ancré
près de 0. Dans les deux cas la pose composée au moment d'une bascule reste
bornée (~2 300 u avec les marges) — la matrice 240/1200/2400 u couvre donc le
domaine entier atteignable, pas trois points arbitraires.

## 4. Ce que deviennent les hypothèses

**H1 — le rebasage (A3 sens dangereux) : RÉFUTÉE, deux fois.**
Par le code pour l'état de Reda : `rebaseIfNeeded` refuse hors racine
(camera.ts:1165) et surveille le produit LOCAL — à l'étage 1, aucun rite ne
peut se déclencher pendant sa montée. Par la mesure pour l'état racine : le
rite RÉEL, traversé au cran près (camX 1200 → 0, produit 1,0e12 → 0) PILE à
10^8,92 — dans sa fenêtre [10^8,7 ; 10^9,1] —, coûte zéro pixel : la garde
`fenetreCouvre` force une re-tessellation (`retessFenetre` 0→1) et répare dans
la même passe. La coïncidence arithmétique (1200 u × 8,3e8 = 1e12) est réelle
et TROMPEUSE : le seuil existe, il tombe au bon endroit, et il est inoffensif.

**H2 — un site qui mélange zoom local/total sous « étage ≥ 1, local < 1 » :
RÉFUTÉE dans toutes les formes testées.** L'état exact des captures (étage 1,
local 0,08 → 0,43, hystérésis) a été créé par le chemin réel (téléportation
type allerA + molette CDP, bascule vraie) et TENU sur toute la traversée,
vérifié cran par cran. Ni le chemin loupe (3 distances, 3 fenêtres de zoom),
ni le chemin chunks (drawZoom 3,5e8 nd 0 ; drawZoom local 0,077 nd 1), ni le
composite multi-calques (§ 3.4) n'ont perdu un pixel. Les sites relus au code
(`ancreGrille`, `optionsEcran`, `layoutStroke`, `aChamp`, `fenetreCouvre`,
`viewWorldBounds`, `bornesVue`) lisent tous la pose COMPOSÉE — cohérents entre
eux — et la mesure confirme.

**H3 — le rastériseur / la machine de Reda : VIVANTE, mais resserrée.**
L'argument « headless = SwiftShader » est tombé : le montage a jugé sur
**ANGLE Metal / Apple M2**, le vrai GPU, et l'œil écran (compositing Chrome
complet) n'a jamais divergé de l'extract. Ce qui reste EXCLUSIF à sa machine
et non joué ici : **son document réel** (355 traits, gomme pixel, calques
multiples avec leur historique, chargé depuis IndexedDB, session longue — 7
bascules, loupes posées/rendues au fil de téléportations répétées), son
devicePixelRatio 2, sa fenêtre, et l'état ACCUMULÉ du moteur au moment du
symptôme. Le discriminant est le script console (livrable 3) : il départage en
un collage « géométrie/pose » (export = fond aussi) de « rastériseur/compositing »
(export = encre pendant que l'écran montre le fond), et dumpe la distribution
drawZoom/nd des traits sous la vue — la donnée qui dit quel chemin de rendu
porte son encre noire.

**La question qui reste ouverte, nommée sans détour** : pourquoi son HUD
affiche-t-il « 1/24 loupe · 1/355 visibles · pire écart (étendue) ~1e-3 px »
pendant le fond ? Mon montage prouve que ces compteurs peuvent être SAINS
pendant que l'encre visible vit ailleurs (dans les chunks, dont aucun compteur
ne parle) : le HUD de ses captures ne dit RIEN de l'état de l'encre qui a
disparu — il decrit un mesh de loupe périphérique. La disparition est donc
compatible avec « les chunks ont cessé de couvrir » sans qu'aucun compteur du
HUD ne bouge — et c'est exactement ce que le script console ira regarder chez
lui (traitsSousLaVue + export A/B).

## 5. Les sondes, pour rejouer

- `enq2/sonde-repro.mjs` (v4 finale) — une cellule par exécution :
  `node sonde-repro.mjs <port> <distance> <etat> <log10min> <log10max>` avec
  `etat` ∈ {`etage1`, `racine`, `chunks-racine`, `chunks-etage`,
  `chunks-etage-composite`}. Instrument par cran : SCREENSHOT clippé hors UI
  (l'export est réservé à la bissection — il détruit l'état d'étage, B14),
  différence avec le document VIDE sur la même trajectoire, verdict par PERTE
  RELATIVE à la couverture de départ (jamais un seuil absolu). Molette réelle
  CDP (`mouseWheel` notched ×1,25 en préparation, ctrl-pinch f≈1,1 en mesure),
  stabilisation aux conditions de snap de `Camera.update`, état moteur complet
  relevé à chaque cran (étage/local/bascules/loupes/retess/produitRebase/camX),
  gardes de prémisse (témoin discriminant, stabilité du vide, `elementFromPoint`
  sur la zone de tracé, compte de traits post-tracé), dump des meshes + export
  A/B au premier cran de fond et au dernier cran.
- `enq2/bloc-enq2.sh` — jeton matériel (boucle d'attente, trap qui vérifie le
  propriétaire), idle ≥ 35 %, serveur 5360 chauffé par requête, manifeste
  5 empreintes par sortie (leçons 127/128).
- `script-console-reda.txt` — le bloc à coller dans la console de SA page au
  moment du symptôme (mode d'emploi en tête, 3 lignes) : dump JSON robuste
  (try/catch par champ) de etageCam/pose/reancrage/precision/state/noeuds,
  **traitsSousLaVue** (distribution drawZoom/nd/loupe/mesh des traits de racine
  sous la vue + les profonds du document — la donnée que le HUD ne montre pas),
  meshes des loupes avec emprise écran calculée, puis EXPORT de la vue et
  verdict automatique clair/sombre : « EXPORT = FOND » ⇒ géométrie/pose ;
  « EXPORT = ENCRE » ⇒ écran et extract divergent, famille n°23.

## 6. Manifeste (leçons 127/128 — chaque sortie porte son manifeste complet en pied de fichier)

Src joué : `66a8039bc586f2b4ecd2773df99143c8bbea3a77`, 0 fichier modifié dans
`src/` sur TOUTES les cellules (main.ts `8cab177b…`, camera.ts `960762d4…`).
CWD : `/private/tmp/wt-enq2-repro`. Idle : 64-85 % (verdicts déterministes,
seuil 35 % respecté). La sonde a évolué entre runs (v2→v4) : chaque sortie
porte le sha de la version qui l'a produite, et les versions jetées sont
archivées avec leur raison dans le NOM du fichier.

| sortie (enq2/) | sha sortie | statut |
|---|---|---|
| mesure-1200u-racine.RUN2-VALIDE.txt | 86e67f2b… | VALIDE (rite réel traversé) |
| mesure-1200u-etage1.txt (run 3) | ea27012b… | VALIDE |
| mesure-240u-etage1.txt (run 3) | 7f7d43a5… | VALIDE |
| mesure-2400u-etage1.txt (run 3) | 1d101b1b… | VALIDE |
| mesure-1200u-chunks-racine.txt (run 5) | d342ab82… | VALIDE |
| mesure-1200u-chunks-etage.txt (run 5) | 7d05fcb9… | VALIDE |
| mesure-1200u-chunks-etage-composite.txt (run 6) | c1461478… | VALIDE |
| *.RUN1-instrument-mort.txt | — | JETÉ : gestes sur l'UI, témoin ×1 à 1,4 % |
| *.RUN2-invalide-B14-…txt | — | JETÉ : l'export de l'instrument remontait la caméra (B14) |
| *.RUN4-seuil-absolu-artefact.txt | — | JETÉ : seuil absolu sur pâté clairsemé |

JSON bruts (échantillons de pixels compris) : `enq2/sortie-*.json`.

---

# PARTIE II — LE MUR f64 DE LA LOUPE (reprise sur recadrage du lead, debug in-situ)

## 7. Le mécanisme, au code de 66a8039

Le lead a debuggé in-situ sur le canvas réel (trait visible id 158 : nd 0,
**drawZoom = 1e-9** — tracé en plein dézoom —, coordonnées d'ordre ~50 unités
après rebasage) : à ×10^9,13, les sommets du buffer `aPosition` de sa loupe
valent des multiples de 2^-47 puis s'écrasent à zéro. La chaîne, ligne par
ligne :

1. **`optionsEcran` (main.ts:1435-1436)** : `dx = (a.x − s.originX) ×
   s.drawZoom` — l'ancre de loupe convertie en px de DESSIN. Pour un trait
   drawZoom ≪ 1 regardé à `coord` px de dessin de son origine, `dx` est
   d'ordre `coord` (~50).
2. **`buildProfile` (tessellate.ts:1237** — chemin normal ; :1001 chemin
   bakedRadius ; :741/747 chemin live) : `rawX[i] = p.point[0]! − ax` — LA
   soustraction f64. Les deux opérandes sont d'ordre `coord` : le résidu est
   un multiple de **ulp(coord) = 2^-47 ≈ 7,1e-15 px de dessin** pour l'ordre
   32-64. Le commentaire du fichier (tessellate.ts:160-172) explique pourquoi
   la soustraction est là (« avant que la coordonnée n'entre dans un f32 ») —
   elle y est bien, mais le f64 lui-même a un plancher, et c'est lui le mur.
3. **La fenêtre de clip** (demi-côté `8·W/zoomₐ` px de dessin, avec
   `zoomₐ = zoom/drawZoom`) rétrécit avec le zoom. Quand elle passe sous
   ~ulp/2, les 4 coins du quad clippé tombent sur les mêmes valeurs
   quantifiées : **aire nulle, encre absente, papier au premier plan**.
4. La loi : `zoomₐ_casse ≈ 16·W·2^52/(k·coord)`, k ∈ [0,5 ; 3] selon le point
   regardé — soit `zoom_casse ≈ (2,9e19..1,7e20)·drawZoom/coord` pour
   W = 1200. Pour le trait de Reda (drawZoom 1e-9, coord ~50) : ×10^8,8-9,5 —
   SA fenêtre.

**Pourquoi la partie I ne pouvait pas le voir** : aucun de ses montages (ni
aucun des 5 montages de l'enquête précédente) n'avait de trait à drawZoom < 1
approchant zoomₐ ~1e18 — le montage D « multi-échelles » s'arrêtait à
drawZoom 1·71·1e4 et zoomₐ ≤ 1e15. Le mécanisme est 100 % CPU-f64 (la
géométrie est nulle AVANT le GPU) : le headless le reproduit dès que le
montage est le bon — c'est le § 8.

## 8. La reproduction, et la loi

### 8.1 La cellule maîtresse (drawZoom 1e-9, coord 50) — la table qui montre la grille

`enq2/mur-1e-9-50.txt` (sha dd3cac55…) : ligne de base 100,0 % d'encre à
×10^7,68 ; montée molette CDP ×1,25 par cran ; à CHAQUE cran le buffer
`aPosition` du mesh est lu. La colonne `minAbs/2^-47` descend en MULTIPLES
EXACTS de l'ulp — 28 → 20 → 15 → 11 → 8 → 5,9 → 4 → 3 → 2 → 1,6 → **1,0
(= 7,11e-15, la valeur lue in-situ par le lead)** → 0,9 → 0,6 → puis la
fenêtre passe SOUS l'ulp : au cran 19 (×10^9,52, zoomₐ 3,33e18), le buffer
tombe à 4 sommets tous quantifiés, **aire 0,0, diff écran 100,0 % → 0,0 % en
UN cran**. La casse arrive quand la fenêtre (8W/zoomₐ = 2,9e-15) ≈ 0,4 ulp —
la cohérence est arithmétique, pas seulement qualitative.

**Le mensonge des sondes, mesuré au cran de casse** : pire écart 7,1e-4 px
(étendue) · 1/24 loupe active · 1 visible — les compteurs des cinq captures de
Reda, verts pendant que l'encre est morte. `precisionEcran()` mesure l'ANCRE
(pireA) et l'ÉTENDUE (pireEtendue) : AUCUN de ses deux termes ne voit une
aire nulle.

### 8.2 La table drawZoom × coord — la loi, validée sur 9 cellules

Chaque cellule : trait tracé À drawZoom d (caméra téléportée à ×d, geste
réel), compagnon drawZoom 4,7e8 hors vue (butée levée à 4,7e19 comme un
document multi-échelles réel), montée molette CDP ×1,25 sur une fenêtre
auto-calée [prédiction/12 ; ×12, borné MAX_ZOOM]. Le zoom de CASSE mesuré
(diff écran 100 % → 0 % + aire du buffer → 0) :

| drawZoom \ coord (px dessin) | 5 | 50 | 500 |
|---|---|---|---|
| **1e-9** | ×10^10,52 · zoomₐ **3,33e19** | ×10^9,52 · zoomₐ **3,33e18** | ×10^8,62 · zoomₐ **4,17e17** |
| **1e-6** | ×10^13,52 · zoomₐ **3,33e19** | ×10^12,52 · zoomₐ **3,33e18** | ×10^11,62 · zoomₐ **4,17e17** |
| **1e-3** | pas de casse → 10^14,97 — **ATTENDU** (casse ≫ MAX_ZOOM) | pas de casse → 10^15,00 — **frontière** (casse réelle ≈ 10^15,5, juste au-delà de la borne) | ×10^14,62 · zoomₐ **4,17e17** |

**Les trois invariants qui font la preuve :**
1. `zoomₐ_casse` dépend de `coord` SEUL — identique au chiffre près à travers
   trois ordres de drawZoom (colonnes constantes).
2. `zoom_casse ∝ drawZoom` exactement — trois décades de zoom par ×1000 de
   drawZoom (lignes décalées de 3,00 en log10).
3. `zoomₐ_casse ∝ 1/coord` à UN cran de molette près (le ratio mesuré/prédit
   vaut 5,78 ou 7,23 = 5,78 × 1,25 — la casse tombe entre deux crans ×1,25).

**Loi empirique : `zoomₐ_casse ≈ 1,7e20/coord` (±25 %)** — soit, en fenêtre
de clip : la casse arrive quand `8·W/zoomₐ` passe sous ~0,4 ulp(coord).
Corollaire de protection : avec MAX_ZOOM = 1e15 et un geste borné à
~1200 px de dessin, **seule l'encre à drawZoom ≲ 0,01 est exposée** — les
deux cellules 1e-3/5 et 1e-3/50 le confirment par la borne, la 1e-3/500 par
la casse. L'encre ordinaire (drawZoom ≥ 1) est hors d'atteinte du mur ;
l'encre du dézoom profond (celle de Reda, 1e-9) casse dès ×10^8,6-10,5.

## 9. Le pré-filtre du patch (dépôt principal, lecture seule) — pourquoi la fenêtre morte

Le working tree patché ajoute `vueExigeExact` (camera.ts:504-542 du dépôt
principal) : sur le chemin NEUTRE (`nd === node`, Δ=0), il vaut **`false` en
dur** (ligne 520) ; sinon `this._z > 2^(SEUIL_EXACT − ETAGE_E·Δ)` (ligne 542).
Le critère se décide donc sur le zoom LOCAL de la VUE et **ignore le drawZoom
du trait** : pour un trait à drawZoom ≪ 1, `zoomₐ = vueZoom/drawZoom` crève
2^48 bien avant que `_z` n'approche son seuil — à Δ=0 la bande stable
(`_z < 2³²`) garantit même `false` pour toujours. L'arête exacte (2b) ne
s'arme qu'à Δ=1 et `_z > 2^16`, soit un zoom total > 2^48 ≈ ×10^14,45 —
exactement la « fenêtre morte ~10^9,1 → ~10^14,5 » mesurée in-situ par le
lead sur le build patché. Sur 66a8039 (pas d'arêtes) : fond éternel au-delà de
la casse — les cinq captures de Reda.

## 10. Les livrables de la partie II

- `enq2/sonde-mur-f64.mjs` — une cellule (drawZoom × coord) par exécution,
  fenêtre auto-calée sur la casse prédite, oracle triple (pixels vs vide ·
  buffer aPosition · sondes du moteur), pompe `ticker.update` en secours du
  rAF, manifeste 5 empreintes par `bloc-mur.sh`.
- `enq2/banc-mur-f64.mjs` — LE BANC-TÉMOIN prêt à verser dans `bancs/` :
  attendus SAINS (« l'encre survit », « la sonde voit »), donc ROUGE de
  référence sur tout arbre où le mur existe, VERT après la tranche corrective
  sans réécriture ; contre-preuve jouée (aire nulle au palier sain : tombe).
- `script-console-reda.txt` — confirmation croisée légère sur SA machine :
  dump {zoom, étage, local, drawZoom/zoomₐ par loupe, nonZero, sommets[0..8],
  aire, scale} + verdict automatique « mesh à géométrie NULLE = mur confirmé ».

## 11. Le banc-témoin, JOUÉ (rouge de référence certifié — v2 avec le témoin-vert)

`enq2/banc-mur-f64.rouge-de-reference.txt` (sha b19c4576…, banc befc11b7…,
idle 92 % ; v1 sans témoin archivée `*.V1-sans-temoin-drawzoom1.txt`) :
**4 OK · 2 KO · contre-preuve tombée · rc 1 — l'état attendu.**
Au palier sain (zoomₐ 4,8e16) la géométrie vit (aire 1,6e-25, 8 sommets — les
chiffres de la table maîtresse au même zoomₐ) et le centre est de l'encre
[28,28,30] ; au palier cassé (zoomₐ 5e18) le centre est du PAPIER
[247,245,240] et la sonde du moteur dit 0. **Le témoin-vert de spécificité
(demandé au recadrage)** : le même montage à drawZoom 1, poussé à ×9e14 (zoomₐ
9e14, 4,5 décades sous SON mur), garde aire 4,6e-22 et pixel encre [28,28,30]
— le rouge n'accuse pas le zoom en général, mais le facteur drawZoom ≪ 1.
Nuance honnête : le banc atteint le palier cassé par TÉLÉPORTATION (le mesh de
loupe n'y est pas reposé — « 0 loupe » — l'état final est le même symptôme par
un chemin plus court) ; la voie molette fidèle, avec le mesh vivant et sa
géométrie écrasée sous les yeux, est celle de `sonde-mur-f64.mjs` (§ 8.1).
Pour VERSER le banc dans `bancs/` : remplacer l'import absolu du harnais par
`./harnais.mjs`.

## 12. Manifeste de la partie II

Src joué : `66a8039` (0 modif src/) partout ; CWD `/private/tmp/wt-enq2-repro`
(worktree LAISSÉ EN PLACE pour rejeu immédiat — à retirer quand le lead n'en
veut plus) ; idle 64-91 %.

| sortie (enq2/) | sha |
|---|---|
| mur-1e-9-5.txt | 23216c1a… |
| mur-1e-9-50.txt (maîtresse) | dd3cac55… |
| mur-1e-9-500.txt | 894d7578… |
| mur-1e-6-5.txt | f0c0ec2a… |
| mur-1e-6-50.txt | 205e5f3e… |
| mur-1e-6-500.txt | 67b81436… |
| mur-1e-3-5.txt (témoin MAX_ZOOM) | 1337b5b3… |
| mur-1e-3-50.txt (frontière) | 7b73cafe… |
| mur-1e-3-500.txt | f10c0ffa… |
| banc-mur-f64.rouge-de-reference.txt | 25f40813… |

JSON bruts par cellule : `enq2/mur-*.json`.

---

# ERRATA (adjoints le 2026-08-22 après la tranche corrective A — l'archive ci-dessus n'est pas réécrite, leçon n°126)

## Erratum 1 — le cas « palier cassé » du banc v2 mesurait un DÉSERT, pas le mur

Ma promesse (« seule retouche = l'import ; les 2 KO passeront verts sans autre
changement ») a été RÉFUTÉE par la mesure d'impl-A, garde comprise, des deux
côtés. Le mécanisme : la téléportation du palier SAIN déclenchait le rite de
rebasage (produit 3,4e18 ≥ 1e12), qui décalait le monde SOUS la coordonnée
`xM` mémorisée AVANT ; la seconde téléportation (palier cassé) atterrissait à
7e10 unités du trait — la caméra regardait le vide (sonde dédiée : nu →
`vus=0 · actifs=0 · cam.x=−7e10` ; patché → `poses=1 · evals=1 · pleines=1 ·
rendus=1`). Ma note du § 11 (« le mesh n'y est pas reposé — même symptôme par
un chemin plus court ») décrivait ce désert comme un raccourci : c'était la
vue À CÔTÉ du sujet — un KO vrai pour une raison fausse. **La matrice et la
loi du § 8 ne sont PAS affectées** (montée continue à la molette, sans
re-téléportation) : la loi 1,7e20/coord est confirmée par la tranche A et
entre au registre. Le correctif d'instrument (xM re-dérivé du monde à chaque
saut + deux prémisses `vus ≥ 1`) est dans le banc VERSÉ (v2 d'impl-A, l'oracle
officiel de la tranche : rouge sur nu 6/2, vert sur corrigé 8/0, rejoué au bit
par la garde, `?legacy=1` compris).

## Erratum 2 — les « sha sortie » de mes manifestes sont auto-référentiels à frontière mouvante (motif n°116)

Le sha annoncé au § 11 pour `banc-mur-f64.rouge-de-reference.txt`
(« b19c4576… ») est FAUX pour quiconque vérifie le fichier livré, qui rend
**2cea069b…**. Mécanisme, DÉMONTRÉ à la re-mesure : dans les trois blocs
(`bloc-enq2.sh`, `bloc-mur.sh`, `bloc-banc.sh`), la substitution
`$(shasum "$OUT")` s'évalue PENDANT le groupe `{ … } >> "$OUT"` — après que
les trois premières lignes du manifeste sont déjà écrites. Le sha annoncé
décrit donc « le fichier + 3 lignes de son propre manifeste » (vérifié :
`head -n <ligne rc>` du fichier livré rend exactement b19c4576). **Portée :
tous les « sha sortie » des .txt de cette enquête ont cette frontière** ; les
sha de sonde/banc/src, calculés sur des fichiers que l'append ne touche pas,
sont sains. Règle de re-vérification d'archive : le sha annoncé = sha du
fichier tronqué à sa ligne `rc` incluse. Règle corrective pour tout futur
bloc : calculer le sha dans une variable AVANT d'ouvrir le bloc d'append.
