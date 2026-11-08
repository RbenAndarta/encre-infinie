# Zoom profond — ré-ancrage à la volée (phase 1) et hiérarchie de référentiels (phase 2)

> **Statut : CONCEPTION, phase 1 ET phase 2, prêtes à implémenter.** Aucune
> ligne de `src/` n'a été touchée pour l'écrire.
> Écrit le 2026-08-19 sur `vague10-theme` (HEAD `1431dae`), à la demande de Reda
> (« je veux qu'il soit beaucoup — 2 fois plus profond »), en amont des tranches
> nommées à l'arbitrage du CONSTAT N°22 (`docs/gate-manuel-constats.md`).
> **Trois amendements du même jour** (`6038dd2`, `65975ff`, puis la décision de
> coder la phase 2 dans la campagne) ont porté la cible de 10^22 à 10^40, puis
> à **aucune cible** — la profondeur se COMPOSE —, et transformé l'esquisse de
> phase 2 en conception complète (§6). La phase 1 n'a pas bougé : elle reste le
> cœur du document et la prochaine tranche de code.
> Toutes les mesures de ce document ont été prises dans le worktree jetable
> `scratchpad/wt-zoom` (commit `fdb8dd7`, serveur sur le port 5195, Chrome
> 1200×800, `?seed=1`), avec les sondes `zp-*.mjs` du scratchpad de session.
> **Les paliers sont des puissances de 10 exactes ; les mesures d'écran sont au
> pixel entier ; les seuils d'encre sont `r,g,b < 70`** (leçon n°119 : un chiffre
> nomme son pas et son instrument).

---

## 0. Ce que ce document tranche, en six lignes

1. Le chemin qui rend l'encre au zoom profond est **le champ de chunks**, et le
   `0/N visibles` du HUD ne parle pas de lui (§1.1).
2. La grandeur qui tue n'est pas le zoom, ni exactement le ratio : c'est
   **A = distance ancre→caméra, mesurée en PIXELS ÉCRAN**. L'erreur de position
   vaut `A × 2⁻²⁴` (§1.3), vérifiée par deux observables indépendants (§1.5).
3. **L'enveloppe annoncée au CONSTAT N°22 (10^11,3) est une mesure aveugle** :
   elle plongeait au cœur d'un pâté d'encre, où « 100 % d'encre » reste vrai
   quand la géométrie est en miettes. Mesurée sur un BORD, l'enveloppe fidèle
   d'une encre ancienne est à **ratio ~10^4–10^5** (§1.6).
4. Le ré-ancrage doit être **render-side**, et il doit mordre **jusque dans le
   tessellateur** : il y a trois sites de quantification, et n'en corriger qu'un
   ne gagne rien (§2.2).
5. **Le compositeur par FBO est hors de cause** : direct et composite rendent le
   même bord AU PIXEL PRÈS à tous les paliers, jusque dans l'effondrement (§3).
6. **La phase 2 n'a plus de plafond** : la profondeur devient un ENTIER d'étage
   qui se compose, la bascule d'étage est **exacte** (mesurée : 250 000
   bascules, 0 pixel altéré), et l'encre ancienne au-delà de 2 étages se rend
   par arithmétique EXACTE, en croissance linéaire (§6).

---

## 1. La carte du chemin de rendu au zoom profond

### 1.1 Qui rend l'encre quand le HUD dit « traits 0/266 visibles »

Le compteur du HUD est `mounted.length` (`src/main.ts:14430`, affiché par
`src/debug.ts:159`). Or `mounted` ne contient **que les meshes INDIVIDUELS** :
traits à épaisseur verrouillée, traits en glissement, aperçus de découpe, et
tout le monde en `?legacy=1`. Un trait résident d'un chunk n'y entre jamais —
`processMountQueue` le dit en clair : « résident en chunk : pas de liste
mounted, pas de démontage » (`src/main.ts:2216-2222`).

Donc `0/266` au zoom profond **n'est pas une anomalie** : c'est la lecture
normale du moteur chunké. Vérifié sur pièce (sonde `zp-carte.mjs`, gribouillis
épais, plongée par `zoomAtDirect` au centre de l'encre) :

| palier | `farMode` | `mounted` | meshes de chunk (visibles) |
|---|---|---|---|
| 10^0 → 10^12 | `false` à tous les paliers | **0** | **2 (2 visibles)** |

L'encre vient donc, à tous ces paliers, de **deux meshes de chunk**, positionnés
par `ChunkField.layout` (`src/chunkfield.ts:429-500`). Les tuiles ne s'allument
pas (`farMode` reste faux : `index.count(...) > MAX_MOUNTED` est faux — une vue
profonde est vide, pas dense, `src/main.ts:2116`), et rien ne passe par le
chemin `mounted`. **La zone froide, les tuiles et le champ lointain ne sont pas
au dossier de ce chantier.**

### 1.2 Les quatre repères empilés (leçon n°50 : nommer l'unité ET le référentiel)

| repère | unité | porté par |
|---|---|---|
| **document / monde** | unité monde (f64, relative à l'origine flottante) | `s.originX/Y`, `camera.x/y`, bornes de l'index |
| **dessin** (« draw px ») | px écran **au zoom du tracé** | `s.points` (Float32Array), sortie du tessellateur |
| **local de chunk** | px de dessin × `2^level`, relatifs à l'ancre de cellule | sommets `aPosition` du mesh de chunk |
| **écran** | px CSS | `worldToScreenX/Y`, `mesh.position` |

Les passages :

- dessin → local de chunk : `ChunkField.convert` (`src/chunkfield.ts:160-182`),
  `converted = positions × (e.scale / s.drawZoom) + (originX × e.scale − e.ox)`.
  **Le résultat est écrit dans un `Float32Array`.**
- local → écran : la matrice du mesh, posée en f64 côté CPU
  (`src/chunkfield.ts:216-224` à la création, `:453-482` à chaque frame), puis
  **uploadée en f32** (`uTransformMatrix` = `mesh.groupTransform`, Pixi
  `MeshPipe.mjs:82`) et consommée par le vertex shader
  `mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix`
  (`src/chunks.ts:59`) puis `gl_Position = mvp * vec3(aPosition, 1.0)`
  (`src/chunks.ts:62`). **Tout ce produit est en f32.**

L'ancre de cellule est **structurelle** : `cellKey = ${level}:${cellX}:${cellY}`
avec `cellX = floor(originX × 2^level / CELL)`, `CELL = 2048`
(`src/chunkfield.ts:34, 155, 251-264`), et `makeEntry` en dérive `wx = cellX ×
CELL / scale` (`:184-192`). Conséquence directe : **les coordonnées locales d'un
trait vont jusqu'à 2048** (plus son extension), et rien ne les rapproche jamais
de la caméra. Seul le FLUX translucide choisit son ancre en fonction du contenu
(`STREAM_DIST`, `src/chunkfield.ts:38-40` et le test de routage `:294-298`,
commenté « précision des coordonnées locales f32 ») — le précédent existe donc
déjà dans le fichier, mais il ancre sur le CONTENU, jamais sur la CAMÉRA.

Le chemin des meshes individuels (legacy, verrouillés) ancre, lui, sur le
PREMIER POINT du trait : `mesh.position = worldToScreen(originX, originY)`,
`mesh.scale = camZoom / drawZoom` (`layoutStroke`, `src/main.ts:1293-1313`).
C'est le même mécanisme avec une ancre **plus proche** — ce qui explique, sans
rien ajouter, pourquoi `?legacy=1` meurt plus tard que le chunké au CONSTAT
N°22 (95 % contre 63,6 % à 10^11,4) : son A est plus petit.

### 1.3 Les trois sites de quantification — et leur loi commune

Tous les trois ont **la même forme** : `erreur ≈ magnitude × 2⁻²⁴`
(2⁻²⁴ = 5,96·10⁻⁸ = la précision relative d'un f32 à 24 bits de mantisse).

| # | site | magnitude quantifiée | erreur ramenée à l'écran |
|---|---|---|---|
| **S1** | produit `mvp × aPosition` **sur le GPU** (`chunks.ts:59-62`) et translation de la matrice, uploadée en f32 | position ÉCRAN de l'ancre du chunk, `A = |ancre − caméra| × zoom` | `A × 2⁻²⁴` |
| **S2** | écriture des sommets convertis dans un `Float32Array` (`chunkfield.ts:169-176`) | coordonnée LOCALE du sommet (≤ 2048 + extension) | `local × R × 2⁻²⁴` |
| **S3** | sortie du tessellateur (`scratchPos`, `Float32Array`, `tessellate.ts:197`) | coordonnée du sommet dans le repère du TRAIT (≤ longueur du trait) | `L × R × 2⁻²⁴` |

où `R = camZoom / échelle de la géométrie` (le « ratio » du CONSTAT N°22).

S1 et S2 partagent leur magnitude (la coordonnée locale, vue en px écran) :
**A = local × R**. S3 a la sienne, plus petite en général mais du même ordre.
Le tessellateur CONNAÎT déjà ce mur et l'a consigné : « `apparent` au-delà de
~2·10⁴ : `eps` tombe sous le quantum Float32 des coordonnées »
(`src/tessellate.ts:1313`). C'est le même 2⁻²⁴, écrit pour un autre besoin.

**Corollaire de conception, décisif : ré-ancrer S1 seul (déplacer la matrice)
ne gagne RIEN**, parce que S2 et S3 gardent leur magnitude. Le ré-ancrage doit
descendre jusqu'à la production des sommets.

Ce qui n'est PAS une source d'erreur, vérifié : la chaîne f64 (monde et caméra)
est protégée par l'origine flottante — `rebaseIfNeeded` ramène le centre à zéro
dès que `|centre| × zoom ≥ 1e12` (`src/camera.ts:46, 460-472`), donc l'erreur
f64 ramenée à l'écran vaut au plus `1e12 × 2⁻⁵³ ≈ 1,1·10⁻⁴ px`, **à tout zoom**.

### 1.4 Ce que la recuisson LOD fait — et ses trois plafonds

`ChunkField.maintain` (`:504-512`) → `pickRebake` (`:514-645`) → `stepRebake`
(`:700-820`). Déclencheur : `drift = |ln(desired / e.tessDetail)| > 0,15`
(`:545, 564`), avec `desired = clamp(camera.zoom / e.scale, 1, 1e6)`
(`:545, 586, 631` et `:711` pour l'appel réel au tessellateur). Budget 2,5 ms,
chunks de coulisse, bascule atomique (leçon n°13).

Trois plafonds, tous atteints bien avant les zooms dont parle Reda :

1. **`desired` est écrêté à 10⁶** (`:545/586/631/711`, et de nouveau dans le
   tessellateur, `tessellate.ts:1140` et `:1201`). Au-delà, la recuisson ne
   demande plus rien de plus fin : le LOD est **figé**.
2. **La subdivision de spline est écrêtée à 80 pas par segment**
   (`maxSteps = min(80, ceil(BASE_SPLINE_STEPS × quality))`,
   `tessellate.ts:290`, avec `quality = min(20, √detail)`, `:1141/1214`).
3. **Les disques plafonnent à 96 côtés** (`SEGMENT_TIERS`, `tessellate.ts:169`,
   consommé par `segmentsFor`, `:186-192`, qui vise 0,75 px d'erreur de
   silhouette — promesse intenable dès que `maxRadius × detail` dépasse ~1 400).

Et surtout : **la recuisson ne déplace jamais l'ancre**. `openFresh` reprend
`level`, `ox`, `oy` de l'échantillon pour une cellule spatiale
(`src/chunkfield.ts:666-700`). C'est exactement le trou que la phase 1 comble.

### 1.5 Les mesures — deux observables indépendants, une seule loi

**Sonde A — la chasse au bord** (`zp-chasse2.mjs`). Un trait droit horizontal,
pression constante ; à chaque palier on RECENTRE la vue sur son bord supérieur
par un pan en px écran, puis on zoome ×10 vers le centre de l'écran. Un rendu
juste garde le bord au centre (± le pas de recentrage) et **droit**. Trait posé
au zoom 1 après un pan de (777, 333) px — son offset local vaut ~333 unités.

| zoom (= ratio ici) | encre | bord trouvé | y du bord | écart-type |
|---|---|---|---|---|
| 10^0 → 10^5 | 49,8 % | 200/200 col | 399–400 | **0,00** |
| 10^6 | 47,5 % | 200/200 | **409** | 0,00 |
| 10^7 | 75,5 % | 200/200 | **297** | 0,00 |
| 10^8 | 0 % | 0/200 | — (sorti du cadre) | — |
| 10^9 | **100 %** | 0/200 | — | — |

L'écart-type reste NUL : la faute n'est pas un tremblement, c'est un
**déplacement solide** de toute la géométrie. Et le 100 % de 10^9 est
exactement le piège de la métrique aveugle (leçon n°96 : une métrique d'union
est aveugle).

**Sonde B — le quantum de pan** (`zp-pan.mjs`), la conséquence PERÇUE :

| zoom | pan commandé de 40 px → déplacement réel | puis 1 px de plus → |
|---|---|---|
| 10^0 → 10^3 | **40,0 px** | **1,0 px** |
| 10^4 | 41,0 px | 0,0 px |
| 10^5 | 41,0 px | 0,0 px |
| 10^6 | **25,0 px** | 25,0 px |
| 10^7 | **0,0 px** (l'encre est figée) | 0,0 px |

Prédiction de la loi `A × 2⁻²⁴` avec `local ≈ 333` : 0,2 px de quantum à 10^4,
2 px à 10^5, **20 px à 10^6** (mesuré 25), 200 px à 10^7 (mesuré : ≥ 40, gelé).
**La loi est validée à un facteur 2 près sur deux observables indépendants.**

**Sonde C — la même géométrie cuite À l'échelle de la vue** (`zp-frais.mjs`) :
un pavé d'encre posé au zoom 1, puis une bande de GOMME PIXEL posée au zoom
10^3 (donc `level = 10`, `scale = 1024`), dont on chasse le bord :

| zoom absolu | 10^3 → 10^7 | 10^8 | 10^9 | 10^10 |
|---|---|---|---|---|
| y du bord | **400,0** (200/200 col, σ 0,00) | 402,0 | 429,0 | perdu |

Trois décades de plus que la sonde A, **au même ratio** (`camZoom/scale`).
C'est la preuve, **par un chemin qui existe déjà**, que ré-ancrer la géométrie
sur l'échelle de la vue rend l'enveloppe — c'est ce que la phase 1 automatise.

### 1.6 Correction à porter au dossier (CONSTAT N°22)

Le CONSTAT N°22 annonce « l'enveloppe réelle meurt à ~10^11,3 ». **Cette
mesure est juste mais son instrument est aveugle** : elle plonge au cœur d'un
gribouillis épais et compte le taux de pixels noirs. J'ai reproduit sa table au
chiffre près (100 % jusqu'à 10^11,2, 63,6 % à 10^11,4, 0 % à partir de 10^11,8 —
`zp-carte.mjs`), puis mesuré la MÊME plongée sur un BORD : la fidélité est
perdue **six décades plus tôt**. Les deux tables sont vraies ; elles ne mesurent
pas la même chose (leçon n°119, sœur de la n°96).

Lecture honnête des trois enveloppes, pour l'arbitrage du CLAMP :

| enveloppe | ratio | ce qui se passe au-delà |
|---|---|---|
| **fidèle** (sous le pixel) | **~10^4** (garanti ~10^3 dans le pire cas d'ancre) | l'encre est déplacée en bloc, sans référence visible |
| **habitable** (la main commande encore) | **~10^5** | le pan avance par sauts (25 px à 10^6), puis se fige (10^7) |
| **structurelle** (l'image tient) | **~10^11,3** | bandes et fragments à bords droits — les parasites de Reda |

⚠️ **Ce que ça change pour la tranche CLAMP** (qui n'est pas la mienne) : un
clamp à 10^11 laisse passer toute la plage où la main ne commande plus. Si le
clamp doit dire « au-delà, on ne promet plus rien », son chiffre honnête
AUJOURD'HUI est ~10^5, pas 10^11. Je recommande fortement que le clamp
n'inscrive **aucune constante** mais lise une fonction (§2.7) : la phase 1 la
fait alors reculer toute seule, et le clamp n'est pas à réécrire.

---

## 2. La conception du ré-ancrage (phase 1)

### 2.1 Render-side ou document-side ? — RENDER-SIDE, et sans hésitation

Document-side (réécrire `originX/Y` et `drawZoom` du trait, re-encoder ses
points) coûterait, en une liste que je n'ai pas eu à deviner :

- **une mutation du document par mouvement de caméra** : `persist` marque, l'
  autosave débouncé s'arme (`docs` de l'étape 5), le disque écrit pendant un
  zoom — un anti-pattern de `CLAUDE.md` (« persistance synchrone dans un
  handler » est déjà interdite ; l'écriture différée par le zoom est sa cousine) ;
- **un pas d'undo qui n'a rien à montrer**, ou pire, un ⌘Z qui ramène une
  géométrie ré-ancrée d'une session précédente ;
- **une re-quantification à chaque passage** : `points` est un `Float32Array`
  (`types.ts`), le ré-encodage est LOSSY et cumulatif — c'est exactement la
  classe de la leçon n°56 (découper re-simulait la pression et faisait des
  pâtés) transposée au zoom ;
- **une collision frontale avec le Thickness Lock**, dont toute la définition
  est « `drawZoom` fixe l'épaisseur écran » (`tessOptionsFor`,
  `src/main.ts:1262-1291`) : changer `drawZoom` change l'épaisseur du trait ;
- **une collision avec l'index spatial, les bbox monde, les tuiles et l'ordre**
  (chaque champ dérivé serait à recalculer par zoom).

Render-side ne touche rien de tout ça : **le document ne bouge pas d'un octet.**
Le seul prix est un chemin de rendu de plus — et il en existe déjà deux du même
genre (`dragging`, `previewSplit`), avec leur discipline écrite.

### 2.2 Où l'ancre doit mordre — les trois sites, une seule ancre

Décision : **une ancre unique, en f64, portée de la tessellation jusqu'à la
matrice**, qui neutralise S1, S2 et S3 ensemble.

Concrètement, pour un trait `s` ré-ancré sur un point monde `P` :

1. **S3** — le tessellateur reçoit un décalage d'origine en px de DESSIN,
   `(ax, ay) = ((P.x − s.originX) × s.drawZoom, (P.y − s.originY) × s.drawZoom)`,
   calculé en f64, et écrit `x − ax` au lieu de `x` dans son `Float32Array`.
   La soustraction se fait **avant** l'écriture f32 : c'est tout le gain.
2. **S2** — la géométrie ré-ancrée ne passe PAS par `ChunkField.convert` (le
   trait a quitté le champ, §2.3) : ses sommets sont déjà dans le repère de `P`.
3. **S1** — `mesh.position = worldToScreen(P)` (f64, magnitude ≤ la fenêtre),
   `mesh.scale = camZoom / s.drawZoom` inchangé. Le GPU multiplie alors un
   **très grand** facteur d'échelle par une **très petite** coordonnée locale :
   c'est le régime où le f32 est excellent (précision RELATIVE), et non le
   régime de l'annulation catastrophique.

Budget d'erreur après ré-ancrage, calculé sur les mêmes lois :

| source | expression | valeur à ratio 10^15 |
|---|---|---|
| translation de la matrice (f32) | `|worldToScreen(P)| × 2⁻²⁴` ≤ 1 200 × 5,96e−8 | **7·10⁻⁵ px** |
| facteur d'échelle (f32) | erreur relative 2⁻²⁴ sur 1 200 px de fenêtre | **7·10⁻⁵ px** |
| sommet local (f32) | précision RELATIVE : ~10⁻⁷ de sa propre valeur | **~10⁻⁴ px** |
| chaîne monde f64 (origine flottante) | `1e12 × 2⁻⁵³` | **1,1·10⁻⁴ px** |
| **annulation f64 dans le repère du trait** | `L × R × 2⁻⁵³`, `L` = longueur du trait en px de dessin | **0,11 px à `L` = 10³ et `R` = 10^15** |

**C'est cette dernière ligne qui fixe le plafond de la phase 1 : ratio ~10^15**
— et c'est exactement le `MAX_ZOOM = 1e15` déjà écrit dans `src/camera.ts:45`.
La phase 1 rend donc **toute l'enveloppe f64**, ni plus ni moins. Au-delà, il
faut que le DOCUMENT porte plusieurs échelles : c'est la phase 2 (§6).

### 2.3 La forme retenue : la LOUPE (mesh individuel ré-ancré)

Deux formes possibles. Je tranche pour la seconde.

**(a) Recuisson de chunk ré-ancrée** — la recuisson existe, elle est budgétée,
elle sait basculer atomiquement. Mais : `cellKey` **est** l'ancre (`level:cellX:
cellY`, `:260-264`), `add()` re-dérive la cellule d'un trait depuis son origine
(`:251-254`) et route vers la TÊTE de cette clef (`:276-300`) ; `topCache` en
dépend ; la contiguïté des plages d'`order` et la bascule du snapshot en
dépendent (leçons n°40-41). Donner à une entrée une ancre qui ne correspond
plus à sa clef, c'est mentir à quatre lecteurs dans **la zone la plus minée du
dépôt** (`docs/protocole-modif.md` §3), pour un régime où il n'y a que deux
meshes à l'écran.

**(b) La LOUPE — le trait visible SORT du champ et vit sur un mesh individuel
ré-ancré**, exactement comme un trait en glissement (`dragging`) ou un parent
de découpe en attente (`previewSplit`). Ce chemin :

- est **déjà écrit et éprouvé** : `refreshVisible` sait ne pas remettre en file
  (`src/main.ts:2124-2129`), `processMountQueue` sait sauter (`:2207-2211`),
  `poserMeshDeTrait` + `layoutStroke` savent poser et positionner
  (`:1236-1252`, `:1293-1313`), `retessVisible` sait re-tesseller sous budget
  avec hystérésis logarithmique (`:12985-13008`), `sceneDrawable` sait qu'un
  calque à mesh est dessinable (`src/layers.ts:1860-1864`) ;
- **ne touche pas `chunkfield.ts`** — le diff se lit dans `main.ts` + une option
  de `tessellate.ts` ;
- est **dimensionné** : à ratio ≥ 10^5, la fenêtre couvre moins de 10⁻² px de
  dessin ; les traits visibles sont ceux qui recouvrent physiquement ce point.
  Mesuré à `?seed=8000` : 30 traits dans la vue à 10^0, 0 dès 10^1 hors zone
  d'encre. **Plafond dur à poser dans le code** (comme `pendingSplits`,
  `src/main.ts:1760-1770`) : au-delà de N traits ré-ancrés simultanément, on
  n'en ré-ancre aucun de plus (l'ancien rendu reste, dégradé mais présent).

Ce que la loupe NE fait pas, et qu'il faut écrire noir sur blanc : elle ne
répare pas la géométrie des chunks VOISINS restés dans le champ. Deux ancres
différentes se déplaçant différemment, une couture est possible en lisière. À
ces ratios la fenêtre ne voit qu'un trait ou deux, donc la lisière est hors
champ ; mais c'est un **mur nommé** (§5).

### 2.4 Le déclencheur, l'hystérésis, et le cycle « convergence + 1 zoom »

Le déclencheur ne se lit PAS sur le ratio : il se lit sur **A**, en px écran.

```
A(trait) = max(|ancre.x − cam.x|, |ancre.y − cam.y|) × cam.zoom
```

où `ancre` est l'ancre EFFECTIVE du rendu courant du trait : l'ancre de cellule
s'il est dans le champ, `P` s'il est déjà ré-ancré. Deux seuils :

- **entrée** : `A > A_HAUT = 8,4·10⁵ px` (soit 0,05 px d'erreur). Un trait
  visible qui dépasse sort du champ et prend sa loupe.
- **sortie** : le trait rentre au champ quand `A_cellule < A_BAS = 1,0·10⁵ px`
  (0,006 px d'erreur), `A_cellule` étant recalculé **avec l'ancre de cellule
  qu'il retrouverait**. Rapport 8,4 entre les deux seuils.

`P` n'est pas la caméra, **c'est un point de grille** : `P = round(cam / g) × g`
avec `g = 2^ceil(log2(fenêtre_monde))`, `fenêtre_monde = viewW / zoom`. Trois
propriétés, et ce sont elles qui tuent la boucle :

1. `P` est une **fonction en escalier** de la caméra : bouger la caméra d'un
   demi-pas ne change pas `P`, donc ne re-tesselle rien.
2. `|P − cam| ≤ g` par construction, donc `A ≤ 2 × viewW ≈ 2 400 px` juste
   après ré-ancrage — **six ordres de grandeur sous `A_HAUT`**.
3. Le pas `g` est **dyadique** : entre deux zooms voisins, `g` est identique ou
   double/moitié, et la grille du niveau fin est un sous-ensemble de celle du
   niveau grossier — pas d'oscillation de `P` autour d'une frontière.

**Déroulé du cycle « après convergence + 1 zoom »** (leçon n°33, exigé) :

- *convergence* : trait ré-ancré sur `P₀`, `A ≈ 10³ px`, aucun travail par frame
  (`retessVisible` compare `|ln(zoom / tessAtZoom)|` à 0,3 et sort).
- *+1 cran de molette (×1,3)* : `A` passe à 1,3·10³ — sous `A_HAUT` ; `g` ne
  change pas (dyadique, ×1,3 < ×2) ; `P` ne change pas ; le drift LOD vaut
  `ln(1,3) = 0,26 < 0,3` → **aucune re-tessellation**. Stable.
- *+3 crans (×2,2)* : le drift LOD franchit 0,3 → **une** re-tessellation,
  budgetée (2 traits/frame), sur la même ancre `P₀` si `g` n'a pas changé. Le
  résultat repose `tessAtZoom = zoom` : le déclencheur retombe. Stable.
- *dézoom continu* : `g` double ; `P₀` reste un point de la nouvelle grille une
  fois sur deux — dans le cas contraire, `P` bouge d'un pas, ce qui déclenche
  **une** re-tessellation, jamais deux (le nouveau `P` est point fixe de sa
  grille). Puis `A_cellule` passe sous `A_BAS` → retour au champ, et le trait
  n'est plus candidat (il est dans le champ, donc `A` = `A_cellule` < `A_BAS`
  ≪ `A_HAUT`). Stable.
- *effet de bord d'un append* : un trait dessiné pendant que la loupe est active
  entre dans le champ par `add()` normalement ; il ne touche NI `P` NI le
  compteur — **aucun chemin par lequel un ajout ré-arme un ré-ancrage** (c'est
  précisément la faute de la leçon n°33, ici évitée par construction : la loupe
  ne partage aucune structure avec la recuisson).

Le compteur de re-tessellations de loupe doit être **exposé** (`__encre.
reancrage()` → `{ actifs, retess, ancres, seuil }`) : c'est lui que le banc
assert à ZÉRO dans la plage ordinaire (§4). Un livelock est masqué par le
budget de temps ; seul un compteur le dénonce.

### 2.5 Le clip de la portion visible — une CORRECTION, pas une optimisation

À ratio 10^13, un trait de 600 px de dessin mesure 6·10^15 px à l'écran : ses
extrémités, exprimées dans le repère de `P` puis multipliées par `R` sur le GPU,
**dépassent le domaine du f32** (max 3,4·10³⁸ atteint dès `R ≈ 10^35`, et bien
avant lui le domaine des positions de rasterisation et du guard-band du
pilote). Une géométrie non clipée ré-ancrée n'est donc pas seulement chère :
elle est **fausse** (triangles dégénérés, coordonnées non finies dont un pilote
fait ce qu'il veut). Le clip est donc dans le contrat, pas dans l'optimisation.

Forme retenue :

1. **Fenêtre monde élargie** : la vue + une marge d'un rayon de brosse apparent.
2. **Balayage des points du trait** (`s.points`, O(points), quelques milliers au
   pire, une fois par ré-ancrage — jamais par frame) : on garde les PLAGES de
   points dont le segment intersecte la fenêtre, avec un point de garde de
   chaque côté.
3. **Tessellation de chaque plage avec bouts coupés** : la machinerie existe
   (`clipStart`/`clipEnd`, `cutStartDir`, `netCut`, `tessellate.ts:1290-1340`),
   elle est née de la découpe transverse et elle est mesurée.
4. **RAYON BAKÉ OBLIGATOIRE** : re-tesseller un MORCEAU en re-simulant la
   pression déforme le tracé — c'est la leçon n°56, qui a fait REVERTER la 3F.1.
   Le chemin baké existe et coïncide « au demi-ulp près » avec le chemin normal
   (`__encre.bake`, `src/main.ts:18155-18159`). **La loupe doit l'emprunter, et
   le banc doit le prouver** (une plage clipée au milieu d'un trait doit rendre
   la même silhouette que la portion correspondante du trait entier).

Coût : O(points du trait) par ré-ancrage, et le ré-ancrage arrive une fois par
~1 000 écrans de pan (§2.8) ou par doublement de `g`. **Zéro coût par frame.**

### 2.6 La descente ET la remontée

- **Descente** (on zoome) : `A` franchit `A_HAUT` → sortie du champ +
  loupe. Le trait est **déjà à l'écran** : rien n'APPARAÎT. Donc **jamais de
  fondu de naissance** sur ce chemin (leçon n°47 ; `previewSplit` a exactement
  cette clause, `types.ts` : « il ne fait pas son apparition, il était déjà
  là »). `field.remove(id)` puis `poserMeshDeTrait` dans la même frame : pas
  d'inter-frame vide.
- **Remontée** (on dézoome) : `A_cellule < A_BAS` → le mesh est démonté et le
  trait ré-entre au champ par le chemin normal, `fade = false`. Là encore
  aucun fondu : c'est un DÉPLACEMENT de chemin, pas une naissance.
- **Sorties non-zoom** : suppression du trait, ⌘Z, changement de calque,
  fusion, export, rechargement, changement de fenêtre. Chacune doit être
  énumérée dans le diff de la tranche (leçon n°49) ; le point d'appui est que
  `removeStroke` remet déjà `dragging` à faux et démonte — le drapeau de loupe
  doit être remis à faux **au même endroit**, jamais dans une fonction jumelle.

### 2.7 Interaction avec le CLAMP (tranche précédente)

Le clamp doit devenir un **prédicat lu**, pas une constante écrite :

```
// à exposer par le moteur, une seule dérivation, lue par le clamp ET par le banc
precisionEcran() → { pireA: number, erreurPx: number, source: 'chunk' | 'loupe' }
```

- Sans phase 1, `erreurPx` dépasse 1 px vers ratio 10^5 : le clamp mord là.
- Avec phase 1, `erreurPx` reste sous 10⁻³ px jusqu'à ratio ~10^15 : le clamp
  recule **tout seul**, sans une ligne modifiée.
- Avec phase 2, idem au-delà.

Si la tranche clamp livre malgré tout une constante (`1e11`), la phase 1 devra
la reprendre — c'est une **dépendance à signaler AVANT**, pas après.

Deux exigences de la règle UX de Reda restent au clamp, pas ici : la butée est
ANNONCÉE, et elle est atteignable/sortable sans état caché.

### 2.8 Le pan au zoom profond

Le pan ne re-déclenche PAS de ré-ancrage à chaque frame, et le chiffre le dit :
après ré-ancrage `A ≈ 2 400 px`, le seuil est à 8,4·10⁵ px, donc il faut
s'éloigner de `(8,4·10⁵ − 2,4·10³) / 1 200 ≈ **700 largeurs d'écran**` avant
qu'un ré-ancrage soit dû. **Coût par frame du pan : nul** (une comparaison par
trait ré-ancré, soit une poignée). Coût à la 700ᵉ fenêtre : une
re-tessellation clipée, budgétée comme celles du LOD.

Ce que le pan GAGNE, en revanche, est la raison d'être de la tranche : le
quantum de pan (sonde B) retombe à `2 400 × 2⁻²⁴ ≈ 1,4·10⁻⁴ px` — **la main
recommande à tous les paliers**.

### 2.9 L'auto-checklist des 6 classes, appliquée à la CONCEPTION

1. **Unités (n°50)** — le déclencheur est en **px écran** des deux côtés
   (`A` et `A_HAUT`) ; le décalage d'ancre passé au tessellateur est en **px de
   dessin** (comme `s.points`), jamais en monde ni en écran ; le pas de grille
   `g` est en **unités monde**. Trois grandeurs, trois unités nommées, aucune
   comparaison croisée. Le piège identifié : `detail` (relatif à `drawZoom`) et
   `tessDetail` (relatif à l'échelle de cellule) ne doivent PAS servir de
   déclencheur — d'où le choix de `A`, qui ne dépend d'aucun des deux.
2. **État transitoire (n°49)** — le drapeau `loupe` sur `StrokeRec` doit être
   honoré par : `refreshVisible` (branche normale ET branche dense), la purge de
   `mounted`, `processMountQueue`, `mountStroke`, `unmountStroke`, `add`/`remove`
   du champ, `compose`/`sceneDrawable`, les vignettes, les tuiles, l'export, le
   rejeu. Et remis à faux sur : pointerup/cancel, Échap, Suppr, ⌘Z, changement
   d'outil, suppression du trait, suppression/fusion du calque, rechargement.
   **La tranche qui l'implémente doit livrer cette liste COCHÉE, pas citée.**
3. **TDZ (n°11)** — toute variable de module ajoutée pour la loupe (compteur,
   seuils, ensemble des traits ré-ancrés) est lue par `clearSelection` ou par un
   callback de `tools.install` dès qu'elle sert à une sortie de geste :
   **déclaration en tête de module, avant `tools.install`**. Trois récidives sur
   ce couloir ; la quatrième serait de la négligence.
4. **Boucle de fond (n°33)** — déroulé complet au §2.4, avec les quatre cas
   (cran de molette, franchissement de LOD, doublement de `g`, append). La
   garantie structurelle : `P` est une fonction en escalier ; le compteur
   `__encre.reancrage().retess` rend le livelock OBSERVABLE (un livelock est
   masqué par le budget de temps, il ne se voit qu'au compteur).
5. **Fondu et geste (n°47/41)** — aucun chemin de la loupe ne passe par
   `fade = true` : un trait ré-ancré ne naît pas, il change de chemin (§2.6).
   Toute mesure de banc post-bascule attend des ms RÉELLES.
6. **Vérité document vs rendu (n°48/43)** — le banc prouve « l'encre est là »
   sur un BORD dérivé du document (position monde du trait), jamais sur un
   compte de chunks ou de meshes ; et `visibleStrokes` du HUD **ne doit pas**
   être utilisé comme preuve de présence (§1.1). Le seuil de qualité retenu
   (0,05 px d'erreur) est atteignable dans le domaine réel : il l'est déjà
   aujourd'hui pour toute encre fraîche (sonde C).

### 2.10 Ce que la phase 1 NE promet PAS

- Elle ne relève **aucun des trois plafonds de LOD** du §1.4 : au-delà de
  `detail = 10⁶`, les disques restent des 96-gones et la spline garde 80 pas.
  Une plongée dans une COURBE finira par montrer un polygone. C'est une tranche
  distincte (relever les plafonds coûte des sommets ; le faire pour la portion
  VISIBLE seulement est justement ce que le clip rend abordable).
- Elle ne corrige pas la géométrie des chunks restés au champ (§2.3).
- Elle ne change rien au-dessus de ratio ~10^15 (§2.2) : c'est la phase 2.

---

## 3. Le mystère des calques — élucidé, et ce qui reste borné

**Ce qui est mesuré (sonde `zp-calques.mjs`)** : le MÊME geste, à la MÊME pose
caméra, rendu (a) en mono-calque — chemin DIRECT — et (b) avec un second calque
porteur d'encre — chemin COMPOSITE. Position du bord, palier par palier :

| zoom | 10^0 | 10^1 | 10^2 | 10^3 | 10^4 | 10^5 | 10^6 | 10^7 | 10^8 | 10^9 |
|---|---|---|---|---|---|---|---|---|---|---|
| direct | 373 | 407 | 405 | 409 | 410 | 400 | 409 | 497 | — | — |
| composite | 373 | 407 | 405 | 409 | 410 | 400 | 409 | 497 | — | — |

**Identiques aux dix paliers, y compris dans l'effondrement.** Le compositeur
n'ajoute donc AUCUNE perte de précision, et c'est explicable par construction :
`compose()` ne dessine que des quads PLEIN ÉCRAN à l'échelle 1:1
(`src/layers.ts:1364-1490` — `msaaRT`, `blitSprite`, `accumA/B` sont tous
dimensionnés `renderer.screen`), ses coordonnées **ne dépendent pas du zoom**,
donc elles ne peuvent pas se dégrader avec lui.

**Second contrôle** (sonde `zp-deuxtraits.mjs`) : deux traits d'origines
différentes (tracés en sens opposés), un par calque, sur la même bande ; leurs
bords sont mesurés séparément par l'œil du panneau. Écart A−B = **0,0 px à tous
les paliers jusqu'à la perte commune**. Deux traits de même offset local
dérivent donc **ensemble**.

**D'où vient alors la dépendance au calque voisin que Reda décrit ?** De la
seule variable qui distingue deux encres : **leur ancre**. Deux traits n'ont la
même dérive que s'ils partagent leur ancre effective, c'est-à-dire s'ils sont
dans la même cellule au même `level`. Or `level = round(log2(drawZoom))`
(`chunkfield.ts:155`) : **deux traits posés à des zooms différents n'ont ni la
même grille de cellules, ni la même ancre, ni donc la même dérive** — la sonde C
le montre en grand (trois décades d'écart entre une encre cuite à l'échelle 1 et
une cuite à l'échelle 10^3). Quand deux calques portent des encres posées à des
zooms différents, elles glissent l'une par rapport à l'autre en plongeant, et
celle du dessous **fait surface** dans les trous de celle du dessus. C'est
exactement la description de Reda (« en fonction du calque en dessous ou au
dessus qui n'est pas censé parasiter »), et le fond JAUNE de sa capture est le
cas limite : il ne dérive pas du tout (c'est une couleur de fond, pas de la
géométrie), donc il apparaît partout où l'orange s'est déplacé ou effondré.

**Ce que je n'ai PAS pu conclure**, et le protocole qui conclura :

1. *Le cas exact de Reda* — deux calques, encres posées à des zooms différents,
   fond coloré — n'a pas été rejoué au pixel. **Protocole** : `?seed=1`, fond
   jaune (panneau de fond), calque 1 = aplat orange posé au zoom 1, calque 2 =
   trait posé au zoom 10^6 par-dessus ; plonger par paliers de ×10 de 10^6 à
   10^14 en mesurant, à chaque palier, la position du bord de CHAQUE calque
   isolément (œil du panneau) ; l'écart entre les deux dérives est le parasite.
   Prédiction à falsifier : l'écart croît comme `|local₁ − local₂ × 2^Δlevel| ×
   zoom × 2⁻²⁴`.
2. *Les passes AVANCÉES du compositeur* (multiply/overlay via `blendPass`,
   écrêtage `clipTex`, effets raster `passeFx`) n'ont été mesurées qu'en
   `normal`. Elles sont plein écran 1:1 comme le reste — l'argument de
   construction tient —, mais **l'argument n'est pas une mesure** (leçon n°38 :
   un mode de fusion se prouve au pixel). **Protocole** : la même table qu'au
   §3, jouée avec le calque du dessus en `multiply` puis en `overlay`, plus une
   passe en Alpha Lock et une en écrêtage.
3. *Le MSAA* : `msaaRT` est résolu à chaque calque ; un demi-pixel systématique
   ne se verrait pas dans ma table (mesurée au pixel entier). **Protocole** :
   même chasse au bord avec une détection sous-pixel (interpolation du niveau de
   gris sur la transition) ; assertion : écart direct/composite ≤ 0,1 px.

---

## 4. Le banc — `banc:zoom-profond`

À écrire dans `bancs/banc-zoom-profond.mjs`, au-dessus de `harnais.mjs` +
`pilote.mjs` (gestes CDP de confiance, bilan une ligne par cas, contre-preuve
obligatoire — le harnais REFUSE de conclure vert sans elle).

### 4.1 L'oracle (le cœur du banc)

**La chasse au bord**, §1.5 sonde A, en tout point : trait droit horizontal à
pression constante, pan de (777, 333) px AVANT le tracé (pour que l'offset local
ne soit pas le cas chanceux — c'est ce qui distingue mes deux premières sondes,
et l'écart entre elles est d'une décade entière), puis à chaque palier :
recentrage par pan en px écran, ×10, mesure.

Assertions par palier, toutes STRICTES et sur plusieurs lignes (leçon n°96) :

| assertion | seuil |
|---|---|
| bord détecté | ≥ 198 / 200 colonnes |
| écart-type du bord (droiture) | ≤ 0,5 px |
| position du bord après recentrage | 400 ± 1 px |
| taux d'encre dans la fenêtre | 50 ± 5 % |
| quantum de pan : commander 1 px | déplace 1,0 ± 0,5 px |
| quantum de pan : commander 40 px | déplace 40 ± 1,5 px |

**Le taux d'encre n'est JAMAIS une assertion seule** — c'est lui qui a fait
passer l'enveloppe de 10^5 pour 10^11 (§1.6). Il n'est là que comme garde de
prémisse (« la fenêtre est bien à cheval sur le bord »).

Paliers : 10^0 → 10^15 par décade, **plus** trois paliers fins autour du mur
annoncé (10^14,5 / 10^15 / 10^15,5) pour que le mur soit ENCADRÉ, pas frôlé.

### 4.2 Les contre-preuves (sans elles, le banc ne conclut pas)

1. **Un palier au-delà du mur annoncé DOIT rougir** : 10^16 en phase 1. S'il
   passe, c'est que l'oracle ne mesure pas ce qu'il croit.
2. **Sabotage du ré-ancrage** (`?reancrage=0`, drapeau d'URL de banc) : tous les
   paliers ≥ 10^5 doivent rougir, et le banc doit AFFICHER la table saine
   d'aujourd'hui (celle du §1.5) comme référence — c'est la preuve que la
   fonctionnalité, et non le hasard, tient les paliers profonds.
3. **Sabotage du clip** (ré-ancrer sans clipper) : les paliers ≥ 10^12 doivent
   rougir (coordonnées hors domaine f32).
4. **Sabotage du rayon baké** (re-simuler la pression sur la plage clipée) : la
   silhouette de la portion clipée doit s'écarter de la portion correspondante
   du trait entier de > 1 px (leçon n°56 rendue observable).

### 4.3 Les modes (leçon n°27 — chaque règle dans CHAQUE mode)

Le banc joue la table complète dans **quatre** régimes : `direct` (1 calque),
`composite` (2 calques, dont un en `multiply`), `?legacy=1`, et `farMode`
(planche dense `?seed=8000` dézoomée puis plongée). Un régime absent = une
régression annoncée corrigée qui réapparaîtra sous un autre moteur.

### 4.4 Le geste (ce qui compte pour Reda)

- **Poser un trait à 10^12 après ré-ancrage** : le trait naît sous la pointe
  (≤ 1 px entre le point CDP et le centre de gravité de l'encre nouvelle), il
  survit au relâché, et ⌘Z le retire sans toucher au trait ré-ancré.
- **Échap / Suppr / changement d'outil pendant une plongée** : le drapeau de
  loupe retombe (`__encre.reancrage().actifs === 0`) et l'image ne bouge pas.
- **Undo → blanc → redo au pixel** (leçon n°41), au palier 10^10, en attendant
  le fondu en ms RÉELLES.

### 4.5 Le coût (le ré-ancrage ne doit rien coûter au zoom ordinaire)

Référence mesurée AUJOURD'HUI (sonde `zp-cout.mjs`, `?seed=8000`, 60 crans de
molette ×1,3 puis ÷1,3, 3 frames par cran, soit 180 frames) :

```
perf() cumulé : refresh 0,2 · chunks 3,0 · mount 0,1 · tiles 0,1 · compose 0 · autres 0  (ms)
→ 0,019 ms de boucle mesurée par frame
```

⚠️ **Instrument** : `performance.now()` est grossi par Chrome (pas de 0,1 ms) ;
ces chiffres sont donc des ordres de grandeur, et l'assertion doit porter sur un
écart, pas sur une valeur absolue.

Budget imposé à la tranche :

| grandeur | seuil |
|---|---|
| `__encre.reancrage().retess` sur les 180 frames, zoom ≤ 10^3 | **= 0** (exactement) |
| `perf().chunks` cumulé, même parcours | ≤ référence + 0,5 ms sur 180 frames |
| `tickMs` moyen, même parcours | ≤ référence + 0,05 ms |
| ré-ancrages pendant un PAN de 20 écrans à 10^10 | **= 0** (§2.8) |

---

## 5. Chiffrage, murs, et ce qui renverserait la conception

Format `docs/decoupe-transverse.md` : une tranche = un diff mono-sujet, une
garde bloquante, un banc.

| tranche | contenu | h-agent |
|---|---|---|
| **T0 — l'oracle** | `bancs/banc-zoom-profond.mjs` : chasse au bord + quantum de pan + 4 modes + 4 contre-preuves, **sur le code d'aujourd'hui**, avec la table du §1.5 gravée comme référence. Aucune ligne de `src/`. | **3 – 4** |
| **T1 — l'ancre dans le tessellateur** | `BrushOptions.originShift?: [number, number]` (px de dessin, f64) soustrait dans **`buildProfile`** — le point d'entrée PARTAGÉ par les deux constructeurs (`centerlineFor` et `tessellateStroke`), donc UN SEUL site et non deux à tenir synchrones : la leçon n°66 réglée par construction. Sur le trait EN COURS (f64) le décalage est EXACT (0,000000 px jusqu'à 2²³, mesuré) ; sur un trait STOCKÉ (`Stroke.points` déjà f32) il ne rend qu'une partie (0,0076-0,27 px de résidu) — c'est S1/S2, que T2 traite. Neutre = **court-circuit** (leçon n°76) ; preuve **bit-identique** sur 19 régimes. | **3 – 5** |
| **T2 — la loupe** | drapeau `loupe` sur `StrokeRec`, sortie/entrée du champ, mesh individuel, la liste EXHAUSTIVE de la n°49 cochée, plafond dur du nombre de loupes, sonde `__encre.reancrage()`. | **5 – 7** |
| **T3 — le clip O(visible)** | plages visibles + bouts coupés + **rayon baké** (leçon n°56), avec sa contre-preuve de sabotage. | **4 – 6** |
| **T4 — seuil et hystérésis** | `A`, `A_HAUT`/`A_BAS`, grille dyadique de `P`, `precisionEcran()` exposé pour le clamp, ligne de HUD sous `d`. | **2 – 3** |
| **T5 — les modes et la garde** | passage des quatre régimes, garde adverse bloquante, banc complet vert + contre-preuves rouges, dossier de gate. | **3 – 4** |
| **total phase 1** | | **20 – 29 h-agent** |

*(La phase 2 — hiérarchie de référentiels, sans plafond — est chiffrée à
22 – 30 h au §6.10, soit **42 – 59 h-agent** pour les deux. Elle se code dans la
même campagne : son ordre de tranches est bâti pour que chaque préfixe committé
laisse l'application saine.)*

### Les murs, nommés

1. **`chunkfield.ts` n'est pas touché — tant qu'il ne l'est pas.** Si T2 dérape
   vers « et pendant qu'on y est, ré-ancrons les cellules », le diff entre dans
   la zone minée et le chiffrage double. C'est le point de vigilance n°1.
2. **La lisière** (§2.3) : deux ancres voisines ne dérivent pas pareil. Invisible
   au régime visé, catastrophique si un jour deux chunks se partagent la vue à
   ratio 10^8. À écrire au dossier, pas à corriger dans cette tranche.
3. **Les plafonds de LOD** (§1.4) : la phase 1 rend la POSITION juste, pas la
   FINESSE. Une courbe très zoomée montrera son polygone. Tranche distincte.
4. **La gomme pixel dépend du depth buffer** (leçon n°52) : une loupe qui sort
   un trait du champ lui retire le trou de sa gomme — **c'est textuellement la
   leçon n°95**, qui a déjà mordu sur `beginPreviewSplit`. Le mesh de loupe doit
   écrire la profondeur `Chunk.depthFor(s.order)` comme le fait le mesh de
   glissement (`src/main.ts:1243`), et le banc doit exercer **un trait gommé,
   puis ré-ancré**. C'est le piège le plus probable de toute la phase 1.
5. **`?legacy=1`** ancre sur le premier point du trait : la loupe doit y valoir
   aussi (son mesh EST le chemin legacy), donc T2 y est gratuit — mais le banc
   doit le prouver, pas le supposer.

### Ce qui RENVERSERAIT cette conception

- Si une mesure montrait que l'erreur ne suit pas `A × 2⁻²⁴` mais dépend d'autre
  chose (par exemple d'un arrondi côté pilote), tout le §2 tombe. **Test qui
  tranche** : la sonde C (géométrie cuite à l'échelle de la vue) tient trois
  décades de plus au même ratio — déjà joué, déjà vert.
- Si le nombre de traits visibles à ratio ≥ 10^5 pouvait être grand (document
  très surpeint en un point), la loupe deviendrait chère. **Test qui tranche** :
  `index.count` sur la fenêtre aux paliers profonds, sur les planches de banc
  ET sur un document de Reda ; si le compte dépasse le plafond, la conception
  bascule vers (a) — recuisson de chunk ré-ancrée — et le chiffrage double.
- Si le tessellateur ne pouvait pas recevoir un décalage sans coûter au trait EN
  COURS, T1 tombe. **Test qui tranche** : la preuve bit-identique de T1 et le
  banc de latence de la vague 4.

---

## 6. Phase 2 — la hiérarchie de référentiels : CONCEPTION COMPLÈTE

> **Amendée trois fois le 2026-08-19** (commits `6038dd2`, `65975ff`, et la
> décision de faire coder la phase 2 dans la campagne) : la cible n'est plus
> 10^22, ni 10^40 — **il n'y a plus de cible**. La profondeur se COMPOSE, donc
> aucun nombre ne la borne. Cette section n'est plus une esquisse : c'est le
> plan d'implémentation, tranché, chiffré, avec ses bancs.

### 6.0 L'invariant de cap : aucun `10^N` n'est admis dans le code

Un seul interdit gouverne toute la section : **aucune constante de profondeur
maximale**, nulle part — ni caméra, ni nœud, ni banc « jusqu'à N ». Les seules
constantes admises sont des **seuils de BASCULE** (quand un étage passe la main
au suivant), qui sont des grandeurs LOCALES et bornées par construction.

Ce que ça remplace concrètement : `MAX_ZOOM = 1e15` et `MIN_ZOOM = 1e-9`
(`src/camera.ts:44-45`) cessent d'être des bornes de profondeur pour devenir la
**bande stable d'un étage** — la caméra n'y bute plus, elle y bascule.

### 6.1 La représentation — le NŒUD, l'adresse, l'exposant composé

**Un nœud** est un référentiel : `{ id, parent, ox, oy }`, dont l'unité vaut
`2⁻ᴱ` unité du parent, avec **E = 32** (une constante de STRUCTURE, pas de
profondeur : chaque étage couvre 2³² ≈ 4,29·10⁹, soit 9,63 décades).

```
point_parent = (ox, oy) + point_enfant × 2⁻ᴱ          (E = 32, exact : puissance de 2)
```

- **La caméra** est `{ node, x, y, zoom, angle }` — `x`, `y`, `zoom` en unités
  du nœud, donc **des f64 petits, toujours**. C'est le point clef : la caméra
  ne porte JAMAIS un grand nombre.
- **Un trait** porte `nd` (son nœud) ; `originX/Y` et `drawZoom` restent ce
  qu'ils sont, exprimés **dans les unités de `nd`**. Un trait posé à 10^400 vit
  dans le nœud de profondeur 400 avec un `drawZoom` de l'ordre de l'unité :
  **rien de grand n'est jamais écrit**.
- **La profondeur** d'un nœud est un ENTIER : `etage = etage(parent) + 1`, et la
  profondeur totale affichée vaut `etage × E + log₂(zoom)` bits, soit
  `(etage × E + log₂ zoom) × log₁₀2` décades. **C'est cet entier qui compose
  sans borne** : un entier JS est exact jusqu'à 2⁵³, soit 9·10¹⁵ étages, soit
  10^(8,7·10¹⁶) de profondeur. Ce n'est pas une cible, c'est une conséquence de
  la représentation — et le jour où elle gênerait, `etage` devient un `bigint`
  **dans le sérialiseur seul**, sans qu'une ligne du moteur bouge (le moteur ne
  lit jamais que `etage_caméra − etage_trait`, un petit entier).

**Une adresse profonde** (repère, téléportation, banc) est la chaîne
`[(ox, oy)]` de la racine au nœud, plus la pose locale. Poids : 16 octets par
étage, soit **1,7 octet par décade** pour l'adresse complète ; l'exposant seul
coûte le minimum théorique, `log₂10 = 3,32 bits par décade` (≈ 1 octet par
2,4 décades). Une adresse à 10^1000 pèse donc ~1,7 ko — un repère, pas un
fichier.

### 6.2 Les quatre oracles numériques, mesurés AVANT d'écrire une ligne

Sonde `zp-etage4.mjs` (Node, arithmétique pure, aucun navigateur) :

1. **La bascule d'étage est EXACTE.** 250 000 bascules enchaînées, jusqu'à
   10^482 : **0 position écran altérée, pire écart 0 px**. La raison est
   structurelle et vaut preuve : `(x − o)` est exacte par **Sterbenz** (`o` est
   à un facteur 2 de `x`), et `× 2ᴱ` est exacte (puissance de 2). *Donc une
   bascule ne peut pas se voir* — c'est l'assertion que le banc grave.
2. **L'ancrage de la bascule tient le budget de la phase 1.** En prenant
   `o = round(cam × 2²⁰) × 2⁻²⁰` (grille dyadique, Q = 20), `A` juste après
   bascule vaut **≤ 4,03·10³ px** — deux ordres sous le seuil `A_HAUT = 8,4·10⁵`
   du §2.4. La phase 1 et la phase 2 se branchent donc sans négociation.
   Contre-preuve armée : sans recentrage (`o = 0`), `A ≈ 1,7·10¹³ px`, soit
   2·10⁷ fois le seuil — le rendu casse, et le banc doit le montrer rouge.
3. **On ne convertit JAMAIS un point ancien vers le bas.** Exprimer un point de
   la racine dans les unités d'un nœud profond **déborde le f64 à l'étage 32**,
   c'est-à-dire à 10^308 — le maximum du double lui-même. La conséquence
   dirige tout le §6.6 : **2b travaille vers le HAUT, sur des DIFFÉRENCES.**
4. **La frontière naïf/exact est mesurée, pas décrétée.** Le centre de la
   fenêtre calculé naïvement en f64 le long de la chaîne porte une erreur allant
   jusqu'à **4,55·10⁻¹³ unité d'ancêtre** (c'est l'ulp des origines de nœud, de
   magnitude ≤ 4 096 : `4096 × 2⁻⁵³`), à comparer à la LARGEUR DE LA FENÊTRE
   dans ces mêmes unités, `viewW / zoomₐ` : **2,79·10⁻⁷** quand
   `zoomₐ = 2³²` (l'erreur est 6 ordres SOUS la fenêtre → le f64 nu suffit) et
   **6,51·10⁻¹⁷** quand `zoomₐ = 2⁶⁴` (l'erreur est 7 000 fois PLUS LARGE que la
   fenêtre → le f64 nu ne veut plus rien dire).

> **LA GRANDEUR UNIQUE DU CHANTIER, et c'est sa charnière.**
> `zoomₐ` = le zoom de la caméra **exprimé dans les unités du nœud du trait
> traité** = `z × 2^(E·Δ)`. Elle subsume Δ, le ratio et le « camZoom/drawZoom »
> du CONSTAT N°22. Trois régimes, un seul test :
>
> | régime | condition | chemin |
> |---|---|---|
> | ordinaire | `A = |ancre − cam| × zoomₐ ≤ 8,4·10⁵ px` | champ de chunks, **inchangé** |
> | ré-ancré | `A` dépassé, `log₂ zoomₐ ≤ 48` | **loupe de la phase 1** |
> | exact | `log₂ zoomₐ > 48` | **2b** (§6.6) |
>
> `zoomₐ` **ne se calcule jamais comme un nombre** — il déborderait le f64 dès
> Δ = 32. On compare des EXPOSANTS : `log₂ zoomₐ = log₂ z + E·Δ`, un petit
> flottant plus un entier. C'est ce qui rend l'interdit du §6.0 tenable : il n'y
> a aucun `10^N` à écrire, seulement une addition d'exposants.
> Le seuil 48 est mesuré (2⁴⁸ = 2,8·10¹⁴, soit 8× de marge sous les 2,6·10¹⁵ où
> l'erreur d'adresse égale la fenêtre), et il tombe **sous** le plafond de la
> phase 1 (~10^15) : les deux mécanismes se recouvrent, ils ne se frôlent pas.

### 6.3 La bascule d'étage : seuils, hystérésis, propriétaire de l'état

- **Bande stable** du zoom local : `[2⁻⁴, 2³²)`.
- **Descente** (on plonge) quand `zoom ≥ 2³²` : création/adoption d'un nœud
  enfant d'origine `o = round(cam × 2²⁰) × 2⁻²⁰`, `cam ← (cam − o) × 2³²`,
  `zoom ← zoom × 2⁻³²` — le zoom local atterrit dans `[1, 2)`.
- **Montée** quand `zoom < 2⁻⁴` : `cam ← o + cam × 2⁻³²`, `zoom ← zoom × 2³²` —
  le zoom local atterrit dans `[2²⁸, 2³²)`.
- **Hystérésis : facteur 16 au minimum, des deux côtés.** Après une descente on
  atterrit dans `[1, 2)` : la remontée exige de redescendre sous `2⁻⁴`, soit un
  facteur ≥ 16 — **11 à 13 crans de molette** (un cran vaut ×1,3) —, tandis que
  la re-descente en exige ~82. Après une montée on atterrit dans `[2²⁸, 2³²)` :
  la re-descente exige **11 crans** au pire et la re-montée ~84. **Le pire cas
  du cycle est donc de 11 crans consécutifs dans le même sens** — un ordre de
  grandeur au-dessus du bruit d'un geste de molette ou d'un pincement.

**Déroulé « convergence + 1 zoom » (leçon n°33)** : caméra stabilisée à
`zoom = 1,4` dans le nœud N (juste après une descente). +1 cran → 1,82 : sous
2³², rien ; au-dessus de 2⁻⁴, rien. 11 crans en arrière → 0,078 : encore
au-dessus de 2⁻⁴ = 0,0625, **rien**. Le 12ᵉ → 0,060 : la montée a lieu, et elle
place le zoom à 2,6·10⁸ ≈ 2²⁸ — dont la re-descente exige 11 crans de plus. **Aucune séquence ne peut osciller**, et **rien
d'autre que la caméra ne peut déclencher une bascule** (ni un append, ni une
recuisson, ni le montage d'un trait, ni un ré-ancrage de la phase 1 — qui lit
`zoomₐ` mais n'écrit jamais l'étage).

**Propriétaire de l'état** : la CAMÉRA possède `node` ; la TABLE DE NŒUDS
appartient au document (elle est persistée). Un nœud créé par une bascule dans
le vide est **provisoire** : il n'entre dans la table persistée qu'au moment où
un trait y naît (sinon un aller-retour de zoom laisserait une traînée de nœuds
vides dans le fichier).

### 6.4 Qui consomme `camera.zoom` — le grep, classé

107 occurrences de `camera.zoom`/`camZoom` dans 12 fichiers (`main.ts` 46,
`chunkfield.ts` 24, `layers.ts` 15, puis `exporter`, `guides`, `nav`, `grain`,
`rejeu`, `tiles`, `texte`, `tessellate`, `encre`). Classées :

| classe | ce qu'elles veulent | combien | ce qu'elles lisent après la phase 2 |
|---|---|---|---|
| **A — zoom LOCAL** : px écran par unité du nœud de l'objet traité (culling, LOD, rayons, tolérances de clic, layout de chunk, marges) | un rapport écran/monde | **~105** | `vue(nd).zoom` — et `vue(nd) === camera` quand `nd === camera.node`, donc **expression bit-identique** dans le cas courant |
| **B — profondeur TOTALE** : ce qui AFFICHE ou MÉMORISE une profondeur (HUD `formatZoom`, repères, pose persistée, galerie) | un exposant | **2 sites** (`main.ts:14440` HUD, `main.ts:18176` `pose()`) + repères/persistance | `camera.profondeur()` → `{ etage, zoom }` |

C'est le résultat qui rend la phase 2 abordable : **la quasi-totalité du moteur
n'a jamais eu besoin d'autre chose que d'un rapport local.** L'unique
transformation de masse est mécanique : `camera.zoom` → `vue(nd).zoom` aux
endroits qui traitent un objet d'un nœud donné.

**`vue(nd)`** est la caméra vue depuis le nœud `nd` : `{ x, y, zoom }` en unités
de `nd`, calculée une fois par frame et par nœud actif (une poignée), par
composition exacte de la chaîne. Trois sites de rendu la consomment :
`ChunkField.layout` (paramètres caméra), `layoutStroke` (mesh individuel),
`refreshVisible` (bornes de vue + seuil de taille).

### 6.5 Le rendu inter-étages, cas par cas

| relation trait ↔ caméra | test | chemin |
|---|---|---|
| **même nœud, ancre proche** | `A ≤ 8,4·10⁵ px` | **inchangé, bit pour bit** |
| **vers le haut, `log₂ zoomₐ ≤ 48`** | l'adresse tient en f64 nu | `vue(nd)` + **loupe de la phase 1** |
| **vers le haut, `log₂ zoomₐ > 48`** | l'adresse exige les expansions | **2b** (§6.6) : plein / vide / une arête |
| **vers le bas** (encre plus profonde) | ~~taille apparente ≤ 2⁻ᴱ de l'écran~~ — FAUX, cf. l'amendement A97 ci-dessous | **les ENFANTS DIRECTS de la caméra sont VIVANTS** (`noeudsVisibles`, `poserVueVoisin`) ; au-delà (petits-enfants), culling existant (`minWorld = BASE_MIN_PX / zoom`) |
| **à côté** (un FRÈRE : autre enfant du même parent) | sa boîte d'encre coupe la vue | **VIVANT** (A97b) : vue par la différence exacte des origines (`(o_cam − o_frère)·2ᴱ + cam`) |

⚠️ **Δ = 1 ne garantit RIEN à lui seul** : un trait posé au zoom local 2⁻⁴ puis
regardé depuis un enfant au zoom local 2³² donne `log₂ zoomₐ = 68`. C'est
pourquoi le test porte sur `zoomₐ` et jamais sur Δ — l'erreur aurait été de
croire qu'un étage d'écart borne le ratio.

**Le champ de chunks devient per-(calque, nœud)** — exactement le motif de
`stack.fieldFor(layerId)` qui existe déjà. Un nœud à Δ ≥ 2 n'a **pas** de champ
vivant : ses traits sont démontés et rendus par 2b. Au retour, le montage
différé les remonte par le chemin normal.

**AMENDEMENT A97 (2026-11-08) — Δ = 1 VIVANT POUR LES VOISINS.** La ligne « vers
le bas : taille apparente ≤ 2⁻ᴱ » oubliait l'hystérésis du §6.3 : un étage est
gardé jusqu'à un zoom local de 2⁻⁴, on y dessine donc à une échelle VISIBLE depuis
son parent — et un FRÈRE naît d'une replongée à une ancre voisine (grille 2⁻²⁰).
Constat A97 (`banc:a97-remontee`) : un cercle de 88 px né dans un étage
disparaissait à la remontée et restait invisible sur toute la bande de la racine.
Désormais `refreshVisible` interroge `noeudsVisibles()` = la chaîne + les ENFANTS
DIRECTS du nœud de la caméra et ses FRÈRES dont la boîte d'encre (racine « loose »
de l'index, majorant) coupe la vue — triée dans le repère de la CAMÉRA, jamais du
parent (ulp). `poserVue` délègue à `poserVueVoisin` hors de la chaîne : les champs
et les meshes de ces nœuds sont posés et rendus comme ceux de la chaîne. Les
petits-enfants restent sous le culling (≤ 2⁻²⁸ de leur taille vus d'ici), les
enfants d'un grand-parent ne se voient qu'en y étant. Les PIOCHES (gomme,
sélection, ColorDrop…) suivent en A97c. Non couverts : la précuisson du vol
(`bornesDeVue`, chaîne seule) et le champ lointain (tuiles) d'une vue dense où des
voisins seraient visibles.

**`farMode` NE LIT QUE LA CHAÎNE** (garde A97b, bloquant) : les tuiles ne cuisent
que la RACINE, donc des voisins denses qui feraient passer `farMode` ne seraient
rendus par personne — et plus rien ne se monterait. La densité se compte sur
`noeudsActifs()` comme avant ; les voisins se montent hors `farMode`, sous leur
PROPRE plafond (ce qui reste de `MAX_MOUNTED` après la chaîne), et ceux qui n'y
tiennent pas sont écartés et COMPTÉS (`sondeVoisins`). **DETTE A97-dense** : un
voisin dont l'encre dans la vue dépasse ce qui reste du plafond (une vue dense
remontée au-dessus d'un étage dense, ou un frère dense) n'est PAS rendu — ni
monté, ni cuit en tuiles — tant que la caméra n'y redescend pas.

**L'ÉCARTÉ EST CACHÉ, et DE LA MÊME FAÇON PARTOUT** (décision du lead, A97b) :
son champ de chunks est caché comme celui d'un nœud injoignable
(`LayerStack.noeudsEcartes` → `cacherTout`, et pas de recuisson). Sans cela, le
moteur chunké montrait les chunks cuits lors d'une visite PASSÉE — une encre
partielle, qui dépend de l'historique — là où le legacy (qui ne monte rien) n'en
montrait aucune. La dette couvre donc un comportement DÉTERMINISTE : 0 px de
l'étage écarté, en direct, composite et legacy (`banc:a97-remontee`, cas D).
En `farMode`, TOUS les voisins sont écartés (garde passe 2, m1) : les tuiles ne
les portent pas, et une grille qui ne couvre pas encore laisserait sinon leurs
chunks d'une visite passée s'afficher. Un voisin écarté ne monte pas non plus ses
verrouillés ni ses morceaux à région (m2), et le legacy ne GARDE pas ses meshes
pendant la cuisson des tuiles : son encre est cachée tout entière, jamais à moitié
(`banc:a97-remontee`, cas L : legacy, chaîne devenue dense, grille pas encore
couvrante — 0 px du voisin à l'export ; contre-preuve « écartés non cachés »).

**VERSÉS À A97c** (avec les pioches, décision du lead, garde A97b passe 1) :
- **m2 — ColorDrop et les voisins** : l'aplat du pot de peinture lit ses contours
  sur la chaîne ; il doit prendre aussi les voisins rendus (au lot), sans quoi une
  encre VISIBLE d'un voisin ne ferme pas une zone ;
- **m3 — bascule d'étage pendant un geste de TEXTE ou de GUIDE** : le voisin
  devenu chaîne (ou l'inverse) au milieu d'un geste — rester dans le nœud du
  début du geste, ou basculer : à DÉCIDER explicitement, avec un banc.

### 6.5 bis A99 — le champ lointain d'un nœud (tuiles PAR NŒUD)

**Le constat** (A99, majeur) : un étage profond DENSE, vu depuis lui-même, est un
écran vide. `farMode` y bascule (la densité de la chaîne dépasse `MAX_MOUNTED`), mais
il n'existe qu'UN `TileField`, construit sur l'index de la RACINE, posé sur la pose
caméra composée vers la racine : il cuit du papier, se déclare couvrant, et
`setFarHidden` éteint les chunks du nœud.

**Les décisions** (lead, 08/11) — tuiles PAR NŒUD, dans le repère du nœud de la
caméra, sans palliatif (le plafond relevé déplacerait le mur au prix de ~1 ms de
`refreshVisible` par millier d'objets visibles, à chaque frame de pan) :
- **a1, plomberie INERTE** (fait) — voir plus bas ;
- **a2, le rendu** : `update` dans la vue du nœud caméra et `indexFor(nd)` ; les
  tuiles restent À PLAT (tous calques, opacité pré-mélangée, fusion approximée en
  Normal — vague3 § 1.7) et sous toute la pile, fond papier gardé. Les ANCÊTRES qui
  COUVRENT la tuile y sont cuits en aplat plein à leur rang (exact) ; ceux dont un
  bord TRAVERSE la vue restent en chunks, au-dessus. **Limite nommée** : un bord de
  lavis plus ANCIEN que l'encre du nœud passe au-dessus d'elle (⌛ au banc R1) — les
  passer DESSOUS exigerait de sortir leurs champs de la pile ou une passe composite
  de plus par frame en vue dense, refusé sur l'Air ;
- **a2b** : les traversants cuits DANS la tuile, géométrie découpée au rectangle de
  la tuile en f64 avant f32, bord rendu par le MÊME évaluateur que les chunks
  (arête exacte, § 6.6) ; banc de bascule chunks ↔ tuile (≤ 2/255, aucune frontière
  qui saute) et coût mesuré — prohibitif sur l'Air : on garde la limite, consignée ;
- **a3** : vol (visée dans le nœud d'arrivée), capture, export ;
- **A97-dense reste en dette** (hors a3).

**a1 — ce qui est en place.**
- `TileField.invalidate(nd, …)`, `nd` OBLIGATOIRE : une bbox est dans les unités de
  SON nœud ; elle n'invalide que les tuiles de ce nœud, et seule la racine prévient
  les tuiles de calque (D3′a, racine seulement). Ferme le défaut d'unités LATENT
  (n°50) des 33 sites d'appel, qui passaient la bbox d'un trait de nœud à la grille
  de la racine (tuiles sans rapport tombées, cuisson en cours abandonnée). Le
  compteur `invalidations` compte toujours tous les appels.
- Les LOTS invalident une union PAR NŒUD (`unionTuiles` : recoloration, collage et
  glissement d'une sélection à cheval ; l'emprise d'un pas de la façade porte son
  `nd`) — à la racine seule, l'appel unique d'avant.
- `nd` dans la clé (`cleTuile` : la clé racine est inchangée, au bit) et dans le job ;
  `TileField.ndVue` (le nœud servi) vaut toujours 0 en a1.
- `clear(nd?)` : total comme avant ; `clear(0)` pour le RITE d'origine flottante, qui
  ne déplace que la grille de la racine (A90 translate `(ox, oy)` des enfants, pas
  leur encre).
- **R2 vérifié** : ColorDrop ne lit AUCUN pixel rendu — son lot est rastérisé au
  Worker depuis les POINTS du document (`remplissage/noyau.ts`, `LotSource`) ; les
  tuiles ne le concernent pas.

**a2-1 — le champ lointain d'un étage cuit SON encre** (proposé en tranche à part).
- `TileField.update` sert le nœud de la CAMÉRA (`ndVue = camera.node`) : à la
  racine, les grandeurs d'avant mot pour mot (`camera.x/zoom`, `viewWorldBounds` —
  au bit) ; dans un étage, la vue de SON nœud (`camera.poserVue`) et l'AABB de la
  fenêtre dans ses unités, recalculée sans réécrire les bornes de
  `refreshVisible`. La collecte lit `indexFor(nd)` (le curseur est porté par le
  job) ; une tuile se place par la vue de SON nœud, et une tuile d'un autre nœud
  qui s'efface après une bascule par la sienne (cachée si injoignable, n°64).
- Changer de nœud servi remet `coverageComplete` à faux (A56 : la couverture d'un
  autre nœud ne dit rien de celui-ci).
- En vue dense, les traits RÉCENTS restent montés s'ils coupent la vue de LEUR
  nœud (la bbox d'un trait d'étage comparée aux bornes de la racine le démontait
  avant que sa tuile le porte — n°49).
- **Une image n'est retirée que si la tuile du nœud SERVI la porte** (garde a2-1,
  B1) : aujourd'hui une photo de la racine sous des tuiles racine.
- **L'INTÉRIM (b) des photos d'étage** (garde a2-1 v2-v3, B1′ et B1″) : quand une
  photo de la CHAÎNE (l'étage ou un ancêtre, chacune contre les bornes de SON nœud)
  coupe la vue d'un étage, ses tuiles — qui n'en portent aucune — ne couvrent pas,
  ET `farMode` se décide au plafond de capture (`CAPTURE_ETAGE_MAX`) : toute l'encre
  de la vue monte dans les champs, celle d'un document ROUVERT comprise, et la photo
  reste DANS son champ, à sa profondeur — sous l'encre plus récente, Alpha Lock,
  écrêtage et gomme justes ; l'encre des ancêtres s'y rallume aussi. (Rangée
  au-dessus des tuiles opaques, en v2, la photo passait sur le tracé qui la
  calque ; en v3, la couverture seule refusée laissait la file gelée, et l'encre
  froide n'existait que dans la tuile, sous la photo.) Coût déclaré, headless : un
  pan dans une vue d'étage à photo et 13 900 aplats montés tient la frame à
  16,7 ms (p95, vsync). **Limite nommée A99-photo-dense** : au-delà de
  `CAPTURE_ETAGE_MAX`, l'encre froide d'un étage à photo reste dans la tuile, sous
  la photo. **La vraie solution est la tranche nommée a2-img** :
  cuire les photos d'étage et d'ancêtres dans les tuiles d'étage.
- **Une capture d'une vue d'étage ne passe pas par les tuiles** (garde a2-1, B2) :
  elles ne portent ni ancêtres ni images. Le temps de la capture, le plafond de la
  chaîne est `CAPTURE_ETAGE_MAX` (4 × `MAX_MOUNTED`) : en dessous, le chemin NON
  dense, tout monté, ancêtres compris ; au-delà, refus NOMMÉ (« L'export de cette
  vue d'étage très dense n'est pas encore possible — dézoomez ou rapprochez-vous »),
  jamais un fichier partiel. Les VOISINS gardent le plafond de l'écran : l'export
  dit ce que l'écran dit (dette A97-dense).
  En legacy, après une telle capture, les meshes montés sont ramenés à ceux que
  coupe la vue de l'écran (`repeindreApresCapture`). **Dette A99-capture-mémoire** :
  en chunké, ce que la capture a monté reste RÉSIDENT (les chunks ne se démontent
  pas) — jusqu'à `CAPTURE_ETAGE_MAX` traits, soit, pour des traits de ~300 sommets
  à ~16 o, de l'ordre de 70 Mo de géométrie GPU tenue après un export d'étage très
  dense (des aplats : bien moins) ; non mesuré sur l'Air.
- **Limites nommées** : (1) les ANCÊTRES sont ABSENTS de la vue dense d'un étage —
  `setFarHidden` éteint aussi leurs champs, et les tuiles ne cuisent que le nœud
  de la caméra (a2-2 : couvrants cuits à leur rang, traversants au-dessus) ;
  (2) une IMAGE d'étage n'a pas de tuile (l'intérim (b) ; a2-img) ;
  (3) la visée d'un VOL vers un étage est ignorée (a3).
- **PARQUÉ après a2-1** (décision de Reda, focus V1) : a2-2, a2b, a3 et a2-img
  restent des dettes nommées (constat A99) ; A97-dense reste en dette.
- Banc : `banc:a99-etage-dense` (Q et Z verts aux étages 1 et 2, profil égal au
  contrôle racine ; R1 en rouge CONNU ⌛ — dette A99-ancetres, levée en a2-2).

### 6.6 2b — les arêtes anciennes en arithmétique EXACTE

**Où ça vit** : au CPU, **au moment du ré-ancrage de la phase 1** (donc une fois
par ré-ancrage, jamais par frame), dans un module `src/exact.ts` sans aucune
dépendance au reste.

**Ce que ça calcule** : pour un trait `S` d'un nœud ancêtre tel que
`log₂ zoomₐ > 48`, et la fenêtre visible `W` :

1. le centre de `W` dans le repère de `S`, comme **expansion exacte**
   (Shewchuk : `two-sum`/`two-product`, ~120 lignes) — la somme
   `Σ oᵢ × 2^(−E·i)` est une somme de f64 EXACTS, donc exactement représentable
   par une expansion de `Δ+1` doubles ; **aucun arrondi** ;
2. pour chaque sommet candidat `v` de `S` (ses points, O(points)), la
   **différence** `v − centre` en expansion, **puis** arrondi f64 : l'erreur est
   alors relative à la DIFFÉRENCE (minuscule), jamais à la magnitude — c'est
   toute l'astuce, et c'est ce que le §6.2-4 mesure ;
3. la réponse, qui à cette échelle ne peut être que l'une de trois :
   - `{ plein: true }` — la fenêtre est entièrement dans l'encre ;
   - `{ vide: true }` — entièrement hors ;
   - `{ poly: Float32Array }` — **une arête**, émise comme un demi-plan écrêté
     à la fenêtre (4 à 6 sommets), **déjà dans le repère local de la loupe**.

**Le contrat avec le tessellateur : il n'y en a pas.** 2b n'appelle pas
`tessellateStroke` et n'ajoute aucune option à `BrushOptions`. Il produit un
polygone, que le chemin de mesh existant (`poserMeshDeTrait`, couleur, `order`,
profondeur) consomme comme n'importe quelle géométrie. C'est délibéré : le
tessellateur est dans le chemin chaud du trait EN COURS, et rien de ce chantier
n'a à y entrer (la phase 1 y ajoute déjà un décalage d'origine — c'est assez).

**Justification de la simplicité du résultat** : au seuil (`log₂ zoomₐ = 48`)
la fenêtre couvre `1200 × 2⁻⁴⁸ ≈ 4,3·10⁻¹²` unité d'ancêtre, et bien moins
au-delà. La courbure d'un ruban de rayon ~10 unités y fait dévier la silhouette
de `w²/(8r) ≈ 2,3·10⁻²⁴` unité, soit **6·10⁻¹¹ pixel** : à cette profondeur,
toute arête EST une droite, et ce n'est pas une approximation choisie, c'est une
propriété mesurable. (Le calcul se refait à toute profondeur : la déviation
décroît comme le CARRÉ de la fenêtre, l'écart se creuse.)

**Croissance** : `Δ+1` doubles d'expansion, soit **3,32 bits par décade**, payés
uniquement sur les quelques arêtes à l'écran. À 10^1000 : ~104 étages, des
expansions de 105 doubles, quelques centaines de sommets candidats — de l'ordre
de la **microseconde**, une fois par ré-ancrage. **Aucun mur.**

### 6.7 Dessiner en profondeur — le vrai cas d'usage — et la persistance

C'est l'honnêteté produit à porter au dossier de gate : **à 10^40 dans du
contenu ancien, on voit de l'uni ou une arête exacte.** La richesse ne vient pas
de la contemplation de vieux pixels, elle vient de **dessiner à chaque
profondeur**. La hiérarchie n'est donc pas un dispositif d'observation, c'est ce
qui rend le DESSIN à profondeur arbitraire natif : un trait posé à 10^400 naît
dans le nœud de 10^400, avec des coordonnées de l'ordre de l'unité, et il est
aussi net que le premier trait du document.

**Ce que ça impose au disque** (les deux formats, même discipline que la
leçon n°80 — champ optionnel, absent = valeur d'avant) :

| format | ajout | absent ⇒ |
|---|---|---|
| IndexedDB (`SavedStroke`, `persist.ts:29-74`) | `nd?: number` | `0` (racine) — **tout document existant se relit à l'identique** |
| IndexedDB (`meta`) | entrée `noeuds` : `[{ id, parent, ox, oy }]` | table vide = un seul nœud racine |
| IndexedDB (`SavedCamera`) | `nd?: number` | `0` |
| `.encre` (`EncreStrokeMeta`, `encre.ts:83-103`) | `nd?: number` | `0` |
| `.encre` (manifeste) | `noeuds: EncreNoeud[]`, et `camera.nd` | `[]`, `0` |
| repères (`Repere`, `reperes.ts:55-71`) | `nd?: number` | `0` |

**Pas de bump de version** : ce sont des champs optionnels ajoutés à des schémas
qui en portent déjà (`groupId`, `objLock`…), et la relecture est défensive champ
par champ. **Migration = l'absence.** Un `nd` inconnu (nœud absent de la table)
est NOMMÉ puis rabattu sur la racine, jamais fatal.

⚠️ **Un fichier `.encre` devient multi-référentiel** : la convention d'origine
flottante écrite dans son manifeste (`encre.ts:47-66`) doit dire lequel des
nœuds elle décrit. Une ligne de manifeste, pas un chantier — mais elle est
obligatoire, sinon un futur importeur fusionnera des coordonnées incomparables.

### 6.8 La téléportation — et pourquoi elle n'est pas optionnelle

Naviguer continûment jusqu'à 10^1000 prendrait des minutes : **une profondeur
sans téléportation est une profondeur morte.** Le chemin existe déjà et il est
minimal :

- `Pose` (`reperes.ts:86-91`) reçoit `nd?: number` ; `allerA(p, instantane)`
  (`main.ts:16553-16566`) pose `camera.node = p.nd ?? 0` avant les six champs
  qu'il pose déjà. **C'est tout** — et `instantane: true` existe déjà.
- Un repère devient donc une **adresse profonde**, pour ~1,7 octet par décade.
- Sonde de banc : `__encre.teleporter(adresse)` où `adresse` est la chaîne
  `[{ ox, oy }]` + la pose locale — **la seule façon d'atteindre un palier
  au-delà de 10^308**, puisqu'on ne peut pas y scroller.

**Exigence produit induite, à porter à la vague repères** : la liste des repères
doit AFFICHER la profondeur (« ×10^412 »), et le retour à la racine doit être à
un clic — un utilisateur perdu à 10^412 sans bouton de retour est un état sans
sortie (règle UX de Reda).

### 6.9 Le banc au-delà de 10^308 — le palier qui prouve la composition

**Le palier nommé : 10^400 et 10^1000.** Le premier est *juste* au-delà du
maximum du double (10^308), donc il est **impossible à représenter par un
nombre seul** : s'il passe, c'est que la composition marche. Le second prouve
que rien ne change en montant encore.

Protocole (il ne peut pas être un « scroll ») :

1. `__encre.teleporter(adresse(400))` — pose instantanée par la chaîne.
2. **Dessiner** un trait droit à cette profondeur (gestes CDP réels).
3. **L'oracle de bord du §4** s'applique tel quel : il est RELATIF, il n'a
   jamais lu de zoom absolu. Assertions identiques (bord sur ≥ 198/200 colonnes,
   σ ≤ 0,5 px, quantum de pan 1 px → 1 ± 0,5 px).
4. **Aller-retour disque** : `__encre.encreExporter()` → `encreImporter()` →
   le trait est au même endroit, à la même profondeur, au pixel.
5. **Remonter** de 42 étages jusqu'à la racine (bascules successives) et
   vérifier que l'ancienne encre de la racine est intacte au pixel.
6. **Contre-preuves** : (a) sabotage des expansions (`?exact=0` → f64 nu) : les
   cas Δ ≥ 2 doivent ROUGIR ; (b) sabotage du recentrage de bascule (`o = 0`) :
   rouge ; (c) un palier où l'on convertit vers le bas doit rougir par
   débordement (c'est le §6.2-3 mis en banc).

### 6.10 Les tranches — chiffrées, ordonnées pour se DÉGRADER proprement

**Le NEUTRE du chantier, valable à CHAQUE tranche** : un document à un seul nœud
avec la caméra dans sa bande stable — c'est-à-dire **tout ce qui existe
aujourd'hui, et tout zoom sous 2³² ≈ 4,3·10⁹** — doit rester **bit-identique**. Preuve à
chaque tranche : `?seed=100000`, empreinte de capture avant/après + la table de
l'oracle de bord du §4.1 identique ligne à ligne.

**LA DÉPENDANCE, en une ligne** : **T0 est indépendante** (arithmétique pure,
aucun appelant) et peut se coder en parallèle de la phase 1. **T1 à T6 exigent
la loupe de la phase 1** (ses T2-T4) : sans elle, la caméra peut bien composer
ses étages, le garde-fou reste à `A ≤ 8,4·10⁵ px` et **la profondeur ne recule
pas d'une décade**. L'ordre global est donc : phase 1 T0-T5 → phase 2 T0-T6,
avec la seule permutation licite de coder la phase 2 T0 quand on veut.

**Le GARDE-FOU qui rend chaque préfixe sain** : la caméra refuse de descendre
plus bas que ce que la tranche livrée sait rendre fidèlement, en lisant le
prédicat `precisionEcran()` du §2.7 — **le même que celui de la tranche clamp**.
Chaque tranche ne fait que *reculer* ce garde-fou. Aucune tranche ne laisse donc
l'application « à moitié dans le mur » : au pire, elle bute plus tôt, en le
disant.

| tranche | contenu | garde-fou après | h-agent |
|---|---|---|---|
| **T0 — représentation pure** | `src/etage.ts` + `src/exact.ts` : nœud, adresse, `vue()`, bascule, expansions Shewchuk. **Aucun appelant.** Auto-tests `__encre.etage(saboter)` avec les 4 oracles du §6.2 rejoués en page. | inchangé (10^9) | **3 – 4** |
| **T1 — la caméra composée** | `camera.node`, bascule + hystérésis, `profondeur()`, HUD, `vue(nd)` câblée aux 3 sites de rendu. Les traits restent tous au nœud 0 ; le garde-fou à 48 borne mécaniquement Δ à 1 (Δ = 2 impose `log₂ zoomₐ ≥ 60`), donc **T4 n'est pas encore requise**. Banc : bascule invisible au bit. | `log₂ zoomₐ ≤ 48` | **4 – 5** |
| **T2 — dessiner en profondeur** | `s.nd`, champ de chunks et index **par nœud**, naissance d'un nœud persistant au premier trait, démontage des champs d'un nœud sorti de la bande (le chemin que T4 remplira). | `log₂ zoomₐ ≤ 48`, mais on y DESSINE | **4 – 5** |
| **T3 — persistance** | `.encre` + IndexedDB + repères : `nd`, table de nœuds, relecture défensive, aller-retour prouvé au pixel. | inchangé | **2 – 3** |
| **T4 — 2b, les arêtes exactes** | `evaluerArete()` branchée sur la loupe de la phase 1, ses 3 réponses, ses contre-preuves. | **AUCUN** (retiré) | **4 – 6** |
| **T5 — téléportation & repères profonds** | `Pose.nd`, `allerA`, `__encre.teleporter`, profondeur affichée dans la liste, retour racine. | — | **2 – 3** |
| **T6 — proxy de nœud + modes + garde** | le point d'un nœud plus profond vu de loin ; passage direct/composite/legacy/farMode ; garde adverse ; banc complet 10^400 et 10^1000. | — | **3 – 4** |
| **total phase 2** | | | **22 – 30** |
| **TOTAL phase 1 + phase 2** | | | **42 – 59 h-agent** |

**Ordre de dégradation** (si le temps manque, on s'arrête à n'importe quel
préfixe) : après **T1** on a un zoom composé sain jusqu'à `log₂ zoomₐ = 48`
(~10^14 de ratio, déjà 9 décades de plus qu'aujourd'hui) ; après **T2** on y
dessine et le document le garde en mémoire ; après **T3** il le garde
sur le disque — *c'est le premier préfixe qui vaut d'être montré à Reda* ; après
**T4** la profondeur n'a plus de borne. **T5/T6 sont du confort et de la
preuve.** Un préfixe qui s'arrête à T2 sans T3 perdrait le dessin profond au
rechargement : **ne jamais committer T2 sans T3** — c'est la seule contrainte
d'appariement du chantier.

### Les murs de la phase 2, nommés

1. **Le nœud provisoire.** Une bascule dans le vide crée un nœud ; si on le
   persiste, un aller-retour de zoom laisse des nœuds morts dans le fichier ; si
   on ne le persiste pas, un trait qui y naît doit le matérialiser AVANT
   d'écrire. C'est le point d'ordre le plus délicat de T2/T3.
2. **`refreshVisible` et le multi-nœud.** La branche dense (`farMode`) décide sur
   un COMPTE d'items : avec plusieurs index, ce compte devient une somme.
   Décider `farMode` sur le seul nœud de la caméra est le choix par défaut —
   à écrire, sinon il sera fait par accident.
3. **La gomme pixel traverse-t-elle un étage ?** Une gomme du nœud N n'entame
   que l'encre du nœud N (elle passe par le depth buffer d'un champ). Une gomme
   posée en profondeur ne mordra donc PAS l'encre de la racine visible en
   arrière-plan par 2b. **C'est une limite de conception, à écrire au dossier de
   gate** (et à ne PAS corriger dans ce chantier).
4. **Le rebasage d'origine flottante** reste inchangé DANS un nœud ; il doit
   aussi corriger l'origine du nœud courant (`node.ox += d`) pour ne pas
   déplacer le nœud sous ses enfants. Sur la racine il n'y a pas de parent :
   **bit-identique à aujourd'hui**.
5. **L'export** (PNG/PDF/SVG) cadre un rectangle monde : il faudra qu'il nomme
   son nœud. Hors périmètre — mais un export lancé en profondeur doit REFUSER
   plutôt que produire un cadre faux.

### Ce qui renverserait la phase 2

- **Si `vue(nd)` ne rendait pas `camera.zoom` au bit quand `nd === camera.node`.**
  Test qui tranche : l'empreinte `?seed=100000` de T1. C'est le neutre ; s'il
  tombe, la conception du §6.4 est fausse et il faut deux chemins séparés au
  lieu d'un paramètre.
- **Si le nombre de nœuds actifs simultanément dépassait la poignée attendue**
  (document dessiné à toutes les profondeurs le long d'un même axe visuel). Test
  qui tranche : compter les nœuds à Δ ≤ 1 à chaque frame au banc ; au-delà de
  ~8, le champ par nœud coûte des passes de composition et la conception
  bascule vers un champ unique multi-nœud (plus complexe, +8 h).
- **Si la bascule n'était pas invisible sur GPU** (par exemple à cause du MSAA ou
  d'un cache de tuiles indexé sur le zoom). Test qui tranche : les captures
  avant/après bascule du banc T1, en direct **et** en composite.
## Annexe — les sondes de ce document

Toutes dans le scratchpad de session, jouées contre `wt-zoom` (port 5195) :

| sonde | ce qu'elle mesure | §  |
|---|---|---|
| `zp-carte.mjs` | census du chemin de rendu par palier (meshes de chunk, ancres, coordonnées locales, `farMode`, `mounted`) | 1.1 |
| `zp-chasse.mjs` / `zp-chasse2.mjs` | chasse au bord (l'oracle), avec et sans offset d'ancre | 1.5 |
| `zp-pan.mjs` | quantum de pan par palier | 1.5 |
| `zp-frais.mjs` | géométrie cuite à l'échelle de la vue (gomme posée à 10^3) | 1.5 |
| `zp-calques.mjs` | direct vs composite, même geste, même pose | 3 |
| `zp-deuxtraits.mjs` | deux traits, deux calques, dérive relative | 3 |
| `zp-matrices.mjs` | matrices réellement uploadées (`groupTransform`) + émulation f32 du vertex shader | 1.3 |
| `zp-cout.mjs` | coût de référence du zoom ordinaire | 4.5 |
| `zp-densite.mjs` | nombre de traits dans la vue par palier | 2.3 |
| `zp-etage.mjs` / `zp-etage4.mjs` | **phase 2** : exactitude de la bascule d'étage (250 000 bascules, 0 px), budget `A` après bascule, débordement f64 de la conversion vers le bas, frontière naïf/exact à Δ = 2 | 6.2 |

**Ces sondes sont jetables ; le banc du §4 est ce qui doit rester au dépôt.**
