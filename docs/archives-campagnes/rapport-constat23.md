# CONSTAT N°23 — les parasites de couleur à 10^14,9 MALGRÉ la loupe

Enquête, lecture seule. Dépôt intact (`git status` propre, aucune ligne de `src/`
touchée). Serveur dédié port 5245, fermé en fin d'enquête ; le 5173 de Reda n'a
jamais été approché.

**Réserve de recevabilité, à lire avant les chiffres.** La machine était chargée
pendant toute l'enquête (`load` 94 → 128, une quarantaine d'agents de la session).
**Aucun chiffre de TEMPS n'est donc rapporté** — ni ms, ni fps, ni budget de frame.
Tout ce qui suit est de la GÉOMÉTRIE et du PIXEL : déterministe, indépendant de la
charge. Preuve que ça l'est : deux exécutions indépendantes de la plongée rendent
des captures **identiques au bit** (`c23C-z13.png` et `c23D-armee-z13.png`,
même SHA-1 `9487eae9…`).

---

## 1. L'ÉTAGE COUPABLE, ISOLÉ

**Ce sont les MESHES INDIVIDUELS des traits — c'est-à-dire les traits SOUS LOUPE
eux-mêmes — qui peignent les aplats.** Pas les tuiles, pas le champ de chunks,
pas le composite des calques, pas le fond.

Attribution par coupure d'étage à 10^14,9, sur la scène reproduite (§2), chaque
étage coupé par `renderable = false` puis relu à l'écran :

| coupure | ce que l'écran devient |
|---|---|
| aucune (référence) | l'aplat noir à bord droit net |
| **sans le champ de chunks** (`stack.fieldFor(0).layer`) | **rigoureusement identique — même SHA-1 que la référence** |
| **sans les meshes** (`stack.meshHostFor(0)`) | **papier propre, plus un pixel d'aplat** |

Les tuiles sont hors de cause par constat direct et pas par déduction :
`state().farMode = false` à tous les paliers, et l'énumération des enfants de
`app.stage` montre `tiles.layer` **sans un seul enfant** pendant toute la plongée.

Le fond est hors de cause : il est ce qui RESTE quand on coupe les meshes.

## 2. LA REPRODUCTION (contexte neuf, jamais le document de Reda)

`?seed=240` (semis synthétique, persistance coupée) **+ 26 traits épais tracés au
harnais CDP** qui se croisent tous au centre de l'écran, **+ 1 trait tracé à ×10^4
très loin** pour relever `maxDrawZoomDoc` et ouvrir la butée à 10^15. Total 267
traits — la planche de Reda en fait 266. Plongée par `zoomAtDirect` au point de
croisement, palier par palier.

Au fond du zoom la caméra est **au cœur du croisement des 26 traits** : la bonne
réponse à l'écran est **100 % d'encre**, à tous les paliers, sans exception.
Mesuré sur la CAPTURE D'ÉCRAN (zone canevas), pas sur l'extract — cf. §5 :

| zoom | encre à l'écran | attendu |
|---|---|---|
| 10^11 → **10^12** | **100 %** | 100 % — sain |
| **10^12,5** | **44,7 %** | ← le mur |
| 10^13 | 29,6 % | |
| 10^13,5 | 0 % | |
| 10^14 | 29,6 % | |
| 10^14,5 | 0 % | |
| **10^14,9** | **29,6 %** | l'aplat de Reda |

L'enveloppe réelle de cette planche est donc **~10^12** — 0,7 décade au-dessus du
10^11,3 du constat n°22, et **rien de plus**. Les captures `c23C-z*.png`,
`c23D-*`, `c23E-*`, `c23F-*` sont au scratchpad.

L'aplat n'est pas figé : un pan de 1 px à 10^14,9 change l'image (SHA-1
différent, 29,6 → 29,7 %), un pan de 400 px la fait passer à 47,4 %. La géométrie
est VIVANTE — elle est simplement FAUSSE.

## 3. POURQUOI LA LOUPE N'Y CHANGE RIEN — la mesure qui tranche

**À 10^14,9, l'image loupe ARMÉE et l'image `?reancrage=0` sont identiques AU
BIT** (même SHA-1 `5d27a75d…`). La loupe déplace le trait d'un étage à l'autre
(champ → mesh individuel) sans déplacer un seul pixel du résultat.

La raison est dans la géométrie que la loupe met dans le mesh. Lue sur les meshes
POSÉS (`geometry.positions`), pas re-dérivée :

```
mesh sous loupe, 10^14,9 :  1 472 abscisses distinctes
                            min = -3,300e+2   max = +3,187e+2   → étendue 648,8
                            échelle du nœud   = 7,94e14
                            ⇒ ÉTENDUE À L'ÉCRAN = 5,15e17 px
source du trait (s.points) : Float32Array, min 0, max 6,600e+2, drawZoom 1
```

`optionsEcran()` (main.ts:1362) passe bien un `originShift` au tessellateur, et
`layoutStroke` pose bien le nœud sur l'ancre de loupe. Mais **la géométrie
produite couvre toujours le TRAIT ENTIER en unités de dessin** : ±330, alors que
la fenêtre visible à ce zoom mesure 1,5e-12 unité de dessin. La loupe corrige le
terme de TRANSLATION (où le mesh est posé) ; elle ne touche pas au terme
d'ÉTENDUE (ce que le mesh contient). Au fond du zoom l'écran tombe donc à
l'intérieur d'un unique triangle dont les trois sommets sont à ~10^17 px, et le
« bord net » que voit Reda est la frontière que le rastériseur f32 du GPU place
là — pas un bord d'encre.

`buildProfile` (tessellate.ts:815) **documente déjà cette limite** : « sur un
trait STOCKÉ, `Stroke.points` est DÉJÀ un Float32Array — le décalage ne rend
qu'une PARTIE de la précision […] C'est S1/S2 du plan, **que T2 traite en sortant
le trait du champ** ». C'est cette dernière proposition qui est fausse : sortir le
trait du champ ne traite ni S1 ni S2.

## 4. LA LOI DU MUR — mesurée, pas déduite

Même plongée, traits **16,5× plus courts** (40 px au lieu de 660) :

| zoom | traits de 660 px | traits de 40 px |
|---|---|---|
| 10^12 | 100 % | 100 % |
| **10^12,5** | **44,7 %** ← mur | 100 % |
| 10^13 | 29,6 % | 100 % |
| **10^13,5** | 0 % | **83,2 %** ← mur |
| 10^14,9 | 29,6 % | 0 % |

**Le mur recule d'autant de décades que le trait est court.** La grandeur qui
commande n'est ni le zoom absolu, ni le ratio `camZoom/drawZoom` seul : c'est
**l'ÉTENDUE À L'ÉCRAN DU MESH = étendue_du_trait × camZoom / drawZoom**. Elle
casse dans les deux cas au même endroit, **~10^15 px d'étendue écran** (660 px :
sain à 6,5e14, cassé à 2,1e15 ; 40 px : sain à 4,4e14, premier défaut à 1,4e15).

C'est le raffinement du constat n°22 : le ratio 10^11,3 y était mesuré sur un
gribouillis épais, donc sur une étendue particulière. La constante universelle
est l'étendue écran, pas le ratio.

**Conséquence pour le correctif** : la réponse n'est pas de stocker `s.points` en
f64 (utile mais insuffisant : l'étendue resterait la même), c'est **le CLIP AU
VISIBLE** — ne tesseller que la portion du trait qui entre dans la fenêtre, ré-ancrée.
C'est nommément la tranche que le code appelle déjà **« T3, le clip O(visible) »**
(commentaire de `__encre.reancrage()`, main.ts:19170). L'enquête dit qu'elle n'est
pas optionnelle : sans elle, la loupe (T2) n'achète **rien** au-delà de ~10^12.

## 5. DEUX INSTRUMENTS QUI MENTENT — à corriger avant tout banc de la suite

**a) La sonde de la loupe certifie « parfait » une image fausse à 70 %.**
`precisionEcran()` rend `erreurPx = pireA × 2^-24`, où `pireA` ne mesure que la
distance ANCRE→CAMÉRA. Relevé pendant toute la plongée : **`erreurPx = 0,00e+0`**
alors que l'écran est un aplat. Le HUD de Reda dit « 4,1e-5 px (loupe) » pour la
même raison. La sonde est aveugle au terme d'étendue ; sa loi complète serait
`erreur ≈ max(A, étendue_écran) × 2^-24`. C'est la forme exacte de la leçon n°43
(l'indicateur menteur), et c'est ce qui explique que Reda voie le bug PENDANT que
son HUD annonce une loupe saine.

**b) `renderer.extract.pixels({target: app.stage})` ne voit pas ce que l'écran
montre, à ces zooms.** Mesuré : à 10^13, l'extract rend **0 % d'encre** pendant que
la capture d'écran en montre **29,6 %** ; à 10^14,5 il rend 74,5 % là où la capture
en montre 0 %. Toute ma table du §2 est donc prise sur la CAPTURE. **`bancs/banc-zoom-profond.mjs`
mesure par l'extract** — son 51/0 est vert sur un instrument qui ne regarde pas le
même rendu que Reda. À vérifier avant de s'appuyer sur lui pour juger le correctif.

## 6. LA DÉPENDANCE AUX CALQUES (la piste non élucidée du n°22)

Elle EXISTE, et elle va dans l'autre sens que je l'attendais. Même scène, mêmes
traits, répartis sur **3 calques** (`composite = true`) :

| zoom | 1 calque | 3 calques |
|---|---|---|
| 10^12 | 100 % | 100 % |
| 10^14,9 | 29,6 % (aplat) | **0 % — l'encre disparaît entièrement** |

Le chemin composite ne fabrique donc pas les aplats : il les **efface**. Les deux
régimes sont faux, différemment. Le n°22 peut rester ouvert sur ce point : je
n'ai pas reproduit « le jaune du calque du dessous fait surface à travers
l'orange » — il faudrait la planche de Reda (fond jaune, calque 2 orange) pour
départager, et je ne l'ai pas touchée.

## 7. CE QUE JE N'AI PAS PU VÉRIFIER

- **La combinaison exacte de Reda** : fond coloré + 2 calques + palette
  verte/jaune. Mes aplats sont noirs (une seule couleur d'encre) parce que je
  n'ai pas trouvé de porte de banc pour changer la couleur active (`paletteApi`
  n'est pas exposé dans `__encre`, et piloter le sélecteur au CDP ouvre un
  popover qui avale les gestes suivants). **Les aplats DE COULEURS DIFFÉRENTES
  qu'il voit sont donc cohérents avec mon mécanisme mais non reproduits tels quels.**
- **`?legacy=1`** : pas rejoué. Le run `?reancrage=0` en tient lieu partiellement
  (les traits restent au champ de chunks et l'image est identique au bit), mais ce
  n'est pas le moteur legacy.
- **Le seuil ~10^15 px d'étendue écran** est EMPIRIQUE (deux longueurs de trait,
  deux encadrements). Je n'ai pas identifié la limite matérielle exacte qui le
  produit (bande de garde du rastériseur ? point fixe sub-pixel ?) — l'explication
  « f32 × 2^-24 » ne prédit pas ce seuil-là, elle prédirait une casse bien plus tôt.
- **Aucun coût mesuré** (charge machine, cf. en-tête). La taille du correctif est
  estimée sur la structure du code, pas sur un profil.

## 8. TAILLE ESTIMÉE DU CORRECTIF

Le clip au visible est une tranche de moteur, pas une ligne. Elle est **déjà
conçue et nommée** (T3, `docs/zoom-profond.md`), et son point d'attache est
étroit — deux fonctions : `optionsEcran()` (qui sait déjà décaler) doit aussi
BORNER, et `tessellateStroke` doit accepter une fenêtre. Le gros du travail est
ailleurs : décider quoi faire des bouts coupés (les capuchons ne doivent pas
apparaître au bord de l'écran), et surtout **re-tesseller quand la fenêtre bouge**,
donc rebrancher `recalerLoupe` sur la fenêtre et plus seulement sur l'ancre de
grille. Deux corrections d'instrument (§5) sont à faire AVANT, sinon aucun banc ne
saura dire si la tranche a marché.

---

# ADDENDUM — la repro exacte de Reda : « le fond du canvas perce l'encre »

Reda a donné sa repro (son document, repère « Repère 7 » à ×3,919e14 ≈ 10^14,59) :
haut de l'écran ORANGE (l'encre), bas JAUNE-VERT (le fond du canvas), frontière
horizontale à bord net. Je n'ai pas pu charger SON document (IndexedDB =
profil navigateur ; mon contexte CDP est vierge, et c'est voulu) — reproduit sur
ma propre scène, fond de canvas mis à `#c9d64b` (jaune-vert), encre sombre,
26 traits croisés, plongée au cœur du croisement.

## Le fond ne perce rien : L'ENCRE EST ABSENTE

| zoom | encre à l'écran | attendu |
|---|---|---|
| 10^0 | 27,8 % | la gerbe de traits, correcte |
| **10^12** | **100 %** | caméra au cœur du croisement — sain |
| **10^13** | **29,6 %** | ← le cas de Reda : une part d'encre, le reste en FOND, bord net |
| **10^14,59** (son repère) | **0 %** | tout l'écran est le fond du canvas |

**La preuve, sans confusion possible** : à 10^14,59, la capture de référence et la
capture prise **meshes coupés** (`meshHostFor(0).renderable = false`) sont
**identiques au bit** — même SHA-1 `e7d0566b…`. Les 24 traits sous loupe sont
pourtant bien là : présents dans la scène, `visible = true`, positionnés,
`meshEnfants = 24`, `loupes = 24`. **Ils ne peignent pas un seul pixel.**

Donc la formulation à corriger dans le constat : **rien ne peint par-dessus
l'encre**. Le fond du canvas est visible parce qu'à cet endroit **aucune encre
n'est dessinée** — le fond est ce qui reste, pas ce qui perce. C'est le même
mécanisme qu'au §3 : l'écran tombe entre deux sommets d'un mesh dont l'étendue
écran vaut ~10^17 px, et le triangle qui devrait le couvrir n'est pas rastérisé.

**Piste écartée par la mesure : ce n'est PAS une frontière de tuile.** Relevé au
moment même de chaque capture, à tous les paliers : `farMode = false` et
`tuilesEnfants = 0` — la couche de tuiles n'a **aucun enfant**, elle ne rend rien.
La frontière nette est un bord de TRIANGLE mal rastérisé, pas un bord de tuile.

⚠️ **Un piège de méthode, pour le prochain qui mesurera.** Ma première version du
test éteignait le fond (`setBackgroundVisible(false)`) pour voir si les plaques
devenaient le damier. Elles le deviennent — mais **éteindre le fond bascule le
moteur en COMPOSITE** (`composite` passe à `true`, cf. `syncMode()`), et le chemin
composite perd TOUTE l'encre à ce zoom (§6). Le test aurait donc « prouvé »
l'absence d'encre avec le mauvais argument. La version retenue ci-dessus coupe
les meshes au lieu du fond : `composite` reste `false`, un seul étage change.

## Sa version (0fa5d4e) contre HEAD (43478c8)

Six commits séparent les deux, et ils sont T4 (`aca16cf` — seuils sourcés,
hystérésis, `precisionEcran()` et le HUD de la loupe). **T4 ne touche pas à la
géométrie** : il fixe des seuils et ajoute l'instrument. Toutes les mesures de ce
rapport sont prises sur **HEAD 43478c8**, et le bug y est entier. Passer à HEAD
n'apportera donc à Reda que le HUD — pas le correctif. (Non rejoué sur 0fa5d4e :
il aurait fallu un worktree, et l'enquête est en lecture seule.)

---

# ÉTAPE 1 — CONCEPTION D'IMPLÉMENTATION DE T3 (« le clip au visible »)

Écrite sur `docs/zoom-profond.md` § 2.5 (qui tient : la forme en 4 points est la
bonne et la machinerie de coupe existe déjà) PLUS ce que l'enquête a mesuré et
qui n'y était pas. Ce qui suit ne redit pas le § 2.5 — il le **corrige en deux
points**, le chiffre, et le découpe.

## 1. CE QUE L'ENQUÊTE CHANGE À LA CONCEPTION

### 1.1 ⚠️ Le § 2.8 (« coût par frame du pan : nul ») NE SURVIT PAS AU CLIP

C'est le point le plus important de cette conception, et il inverse un chiffre
publié. Le § 2.8 calcule qu'après ré-ancrage `A ≈ 2 400 px` contre un seuil à
8,4·10⁵, donc **700 largeurs d'écran de pan avant le prochain ré-ancrage**. Ce
calcul reste juste — **pour l'ANCRE**. Mais une géométrie CLIPÉE ne couvre plus
que la fenêtre : au premier écran de pan elle est vide, bien avant que l'ancre
ait bougé. Le clip introduit donc un SECOND déclencheur, que le § 2.8 ne connaît
pas, et « zéro coût par frame de pan » devient « zéro par frame, un par
`(M−1)/2` écrans » où `M` est la largeur de la fenêtre tessellée en écrans.

### 1.2 En échange, `M` est LIBRE — et c'est le cadeau de la mesure

La contrainte de précision est `étendue_écran ≲ 10^15 px` (§ 4 du rapport). La
géométrie clipée mesure `M × 1 200 px`. Même `M = 10^8` resterait **sept ordres
de grandeur** sous le mur. Autrement dit :

> `M` ne se choisit PAS sur la précision — elle a une marge absurde — mais
> uniquement sur le COÛT de la géométrie retenue et la FRÉQUENCE des
> re-tessellations. C'est un réglage de confort, pas un compromis de justesse.

**Valeur proposée : `M = 16`** (fenêtre tessellée = 16 écrans de large), soit une
re-tessellation tous les ~7,5 écrans de pan, et une géométrie ~16× la fenêtre —
négligeable devant les 1 566 triangles par loupe d'aujourd'hui. À confirmer au
banc de coût, pas à décréter : c'est un chiffre à SOURCER (leçon n°99).

### 1.3 Le capuchon des bouts coupés se dissout au lieu de se traiter

Le § 2.5 s'inquiète des extrémités clipées. Avec `M ≥ 2` la coupe tombe au moins
à une demi-fenêtre hors écran : **elle n'est jamais visible**, quel que soit son
capuchon. La règle devient donc une PRÉMISSE de banc (« la coupe est hors de la
fenêtre visible d'au moins un rayon de brosse apparent ») et non un traitement
géométrique. `netCut` reste néanmoins exigé, pour la raison du § 2.5 : un
capuchon rond coûte des triangles pour rien.

## 2. LES QUATRE SITES, ET CE QUE CHACUN REÇOIT

| site | change | pourquoi lui |
|---|---|---|
| `tessellate.ts` · `BrushOptions` | `+ fenetre?: { x0, y0, x1, y1 }` en px de DESSIN, repère du trait (la même unité qu'`originShift`, leçon n°50) | l'unité doit être celle des points, la conversion se fait UNE fois chez l'appelant |
| `tessellate.ts` · `buildProfile` | balaye les points, retient les PLAGES qui intersectent `fenetre` (+1 point de garde de chaque côté), et **exige `bakedRadius`** dès que `fenetre` est posée | c'est le site partagé par `centerlineFor` ET `tessellateStroke` — l'endroit où T1 a déjà mis `originShift`, donc un seul site à tenir |
| `main.ts` · `optionsEcran()` | pose `fenetre` en plus d'`originShift`, dérivée de `camera.viewWorldBounds` élargie ×`M`, convertie en px de dessin | c'est déjà la FRONTIÈRE du rendu à l'écran : l'export SVG, la vignette et le bake passent par `tessOptionsFor` et ne doivent JAMAIS voir la fenêtre — un SVG clipé à l'écran serait un SVG amputé |
| `main.ts` · `refreshVisible` / `recalerLoupe` | second prédicat de ré-ancrage : la caméra est-elle sortie du CŒUR SÛR de la fenêtre tessellée | l'ancre et la fenêtre sont deux causes de la même action ; une seule fonction, deux prédicats |

### 2.1 L'hystérésis de la fenêtre (leçon n°33 — le livelock que le budget masque)

La forme, calquée sur celle de l'ancre qui a déjà fait ses preuves : on tessèle
une fenêtre de demi-largeur `M·W/2` centrée sur un **point de grille dyadique**
(le même `ancreGrille()`, donc le même escalier), et on re-tessèle quand la
caméra quitte le carré de demi-largeur `(M−2)·W/2`. La bande morte vaut une
fenêtre entière : aller-retour de pan au seuil = **zéro** re-tessellation, ce que
`__encre.reancrage().retess` doit prouver, comme il le prouve déjà pour l'ancre.

⚠️ **Le compteur de la sonde ne doit PAS être partagé** entre les deux causes. Un
`retess` unique dirait « 12 » sans dire lequel des deux mécanismes bat. Deux
compteurs (`retessAncre`, `retessFenetre`), sinon un livelock de la fenêtre se
lira comme un livelock de l'ancre et on corrigera le mauvais.

## 3. LE COÛT, CHIFFRÉ — et une correction de vocabulaire

Le brief demande « O(visible), jamais O(trait) ». **La sortie l'est ; le balayage
ne peut pas l'être**, et c'est à dire avant de coder :

- **par frame** : inchangé, une comparaison par trait sous loupe (≤ 24). Nul.
- **par re-tessellation, en SORTIE** : O(points visibles) — c'est le gain. Chiffre
  de départ, lu dans le banc de référence : **37 584 triangles tenus par 24
  loupes (1 566 par loupe)**. À `M = 16` et au fond du zoom, une fenêtre contient
  une poignée de segments : deux à trois ordres de grandeur de moins.
- **par re-tessellation, en BALAYAGE** : O(points du trait) — irréductible sans
  un index spatial PAR TRAIT, qui n'existe pas et qu'il ne faut pas construire
  ici. Quelques milliers de points, une fois tous les ~7,5 écrans de pan : c'est
  le coût d'une recuisson de LOD, que le moteur paie déjà et budgète déjà.

La phrase juste pour le dossier est donc : **« le clip rend la GÉOMÉTRIE
O(visible) ; le balayage reste O(trait), une fois par fenêtre, jamais par frame »**.

## 4. LE CAS MULTI-CALQUES — une réserve NOMMÉE, pas un silence

Mesuré (§ 6) : au fond du zoom, le chemin composite ne fabrique pas d'aplats, il
**perd toute l'encre**. Les deux chemins sont faux différemment, et **rien ne dit
que T3 répare le second** : le clip agit sur la géométrie versée dans le render
target d'un calque, pas sur ce que `compose()` en fait ensuite.

D'où la position retenue, écrite AVANT de coder pour qu'elle ne puisse pas se
transformer en oubli :

1. Le banc corrigé porte **une table de mur COMPOSITE** à côté de la directe,
   sur la MÊME scène (deux calques vides ajoutés — seule la variable « chemin de
   rendu » change). Elle est rouge aujourd'hui.
2. Si T3 la fait passer au vert : tant mieux, c'était la même cause.
3. Si elle reste rouge : **T3 est livrée quand même**, et le composite devient un
   chantier nommé (« le compositeur au zoom profond »), avec sa table rouge au
   dossier comme preuve d'existence. Ce qui est interdit, c'est de livrer T3 en
   annonçant « le zoom profond est réparé » avec une table composite rouge sous
   le tapis.

## 5. LE DÉCOUPAGE, ET SES GARDES

| tranche | contenu | garde bloquante |
|---|---|---|
| **T3a — la fenêtre dans le tessellateur** | `BrushOptions.fenetre`, plages + garde, `netCut`, exigence `bakedRadius`. AUCUN appelant ne la pose encore. | **neutre BIT-IDENTIQUE** sans `fenetre` (le court-circuit est l'identité, leçon n°76) — le patron exact de T1 |
| **T3b — la loupe l'emprunte** | `optionsEcran()` pose la fenêtre ; second prédicat de ré-ancrage + hystérésis + `retessFenetre` | le banc du MUR passe au vert ; `retess*` = 0 sur un aller-retour de pan au seuil |
| **T3c — les contre-preuves** | § 4.2 n°3 (ré-ancrer SANS clipper) et n°4 (re-simuler la pression au lieu du rayon baké) — aujourd'hui portées au banc comme dette explicite | les deux doivent TOMBER ; si n°4 ne tombe pas, la leçon n°56 n'est pas réellement gardée |

## 6. CE QUI ME DONNERAIT TORT

Un seul test tranche, et il est déjà outillé. Après T3a+T3b, la sonde publie
`pireEtendue` (patch figé, § 5a). Si le mur mesuré au banc du MUR **ne suit pas**
`étendue_écran` — c'est-à-dire s'il reste au même palier alors que l'étendue a
chuté de trois ordres — alors la loi du § 4 est fausse, l'étendue n'est pas la
grandeur qui commande, et toute cette conception tombe avec elle. Dans ce cas la
piste suivante est le **domaine de rastérisation du pilote** (bande de garde),
qui se teste en réduisant la fenêtre `M` jusqu'à ce que le mur bouge.

---

# ÉTAPE 0 — LES INSTRUMENTS (fait)

## 0.1 Ce que le banc ne pouvait pas voir — DEUX angles morts, pas un

Le § 5b annonçait l'extract menteur. En corrigeant le banc j'ai trouvé que ce
n'était que la moitié de la raison du 51/0.

**Angle mort n°1 — LA BUTÉE.** `camera.plafondZoom = RATIO_MAX × maxDrawZoomDoc` :
sur une planche tracée à ×1, elle vaut **10^11**. Le balayage montait à `KMAX=12`,
mais les paliers 11 et 12 rendaient tous les deux `ratio 1.0e+11` — le banc
mesurait sa propre borne. Le mur du constat n°23 est à 10^12,5 : **de l'autre
côté de la butée, hors de portée du banc, par construction**. Or la butée n'est
pas une constante : elle SUIT le document. Celui de Reda contient de l'encre
tracée en profondeur, sa butée vaut 10^15, et c'est là qu'il vit. Un banc dont
toute l'encre est à `drawZoom = 1` ne pourra JAMAIS reproduire ce qu'il voit.

**Angle mort n°2 — l'instrument**, comme annoncé au § 5b.

## 0.2 Ce que le banc corrigé fait maintenant

1. **Deux instruments, UNE algèbre.** `chasserBord()` en Node applique la chasse
   au bord (plus longue plage, interpolation sous-pixel, médiane/MAD) aux pixels
   décodés de la capture CDP. L'extract est GARDÉ — il porte `farMode`,
   `mounted`, `composite`, `ratio`, que la capture ne peut pas dire — mais la
   VÉRITÉ est l'écran, recentrage compris dans la section du mur.
2. **La prémisse d'accord**, `casAccord`, jouée sur les QUATRE régimes : sous
   10^11 les deux instruments doivent voir le même bord à 0,1 px. Elle crie dans
   les deux sens, et elle est aussi la garde de la duplication de l'algèbre.
3. **Une section « LE MUR AU-DELÀ DE LA BUTÉE »** qui lève la butée comme le
   document de Reda la lève (un trait tracé à ×10^4, loin de la scène) et plonge
   jusqu'à 10^15, table DIRECTE puis table COMPOSITE sur la même scène.

## 0.3 LA LIGNE DE BASE DE T3 — le rouge, et ce qu'il vaut

```
enveloppes ÉCRAN, butée levée   : bord 10^10 · structure 10^10
enveloppes ÉCRAN composite      : bord 10^10 · structure 10^10
✗ MUR · l'encre EXISTE encore à tout palier jusqu'à la butée   → perdue après 10^10
✗ MUR · le bord revient à sa place jusqu'à la butée            → tenu jusqu'à 10^10
✗ MUR · le chemin COMPOSITE tient l'encre aussi loin que le direct
```

**NE PAS « RÉPARER » CES TROIS CAS EN DESSERRANT LEURS SEUILS.** C'est T3 qui doit
les faire passer. L'écart entre ce rouge et le vert d'après EST le gain mesuré de
la tranche.

Et la divergence des instruments est désormais un cas VERT qui la nomme :
`10^12 stage 0/200 à 0,0 % vs écran 100/200 à 18,8 %` — l'extract déclare l'encre
absente là où l'écran la montre. Le jour où l'extract redeviendrait fidèle, ce
cas tombe et prévient.

## 0.4 DEUX DÉFAUTS D'OUTILLAGE TROUVÉS EN CHEMIN

**(a) Le régime `farMode` n'est pas reproductible au palier 0 — et il ne l'était
pas avant moi.** Trois exécutions du MÊME code, même machine : taux d'encre
15,4 % / 19,0 % / 18,8 %, σ 0,076 / 0,075 / 0,265 px, et le quantum de pan sorti
une fois à **11,21 px au lieu de 1** — ce qui fait tomber `E_pan1` de 10^11 à −1.
Cause : la planche dense cuit ses tuiles sous budget par frame, et le banc
mesurait pendant la cuisson. Il était vert PAR CHANCE ; l'instrument d'écran,
plus lent d'une capture, a fait tomber le dé de l'autre côté.
→ Corrigé par une **garde de stabilisation** (`stabiliser()`) : on redemande la
mesure jusqu'à ce que deux lectures consécutives coïncident, et le nombre
d'essais est PUBLIÉ — pas un `sleep`, dont la constante aurait menti le jour où
la convergence s'allonge.

**(b) `bancs/harnais.mjs` · `jouer()` écrase le code de sortie à chaque section.**
`process.exitCode = b.vert ? 0 : 1` : dans un fichier à plusieurs `jouer`, une
section ROUGE suivie d'une section verte sort **0**. « Un banc rouge doit
BLOQUER » (son propre commentaire) est donc faux dès qu'il y a deux sections.
Ici l'accident joue en notre faveur (ma section rouge est la dernière, la sortie
vaut 1), mais c'est de la chance.
→ **NON CORRIGÉ, délibérément** : `harnais.mjs` est partagé par tous les bancs du
dépôt et d'autres fronts tournent. Le correctif est d'une ligne
(`if (!b.vert) process.exitCode = 1`) et ne peut que rendre le rouge PLUS
collant, jamais moins — mais il fera rougir les fichiers multi-sections qui
passaient. **Décision au lead**, pas à moi, et pas au milieu d'une campagne.

## 0.5 Le patch de la sonde — FIGÉ, non appliqué

`c23-instruments.patch` (+ blobs `f44eb4b8` pour `src/main.ts`, `d2e4c30`
pour `src/debug.ts`, README à côté). Il ajoute le second terme, publie la loi
complète `max(A, étendue) × 2⁻²⁴`, les deux termes séparément, et une source
`'etendue'` au HUD. **Typecheck vert. Aucune ligne lue par le rendu.** `src/` du
worktree est rendu intact (`git status` : seul `bancs/` modifié).

⚠️ Le patch touche **`src/debug.ts` en plus de `src/main.ts`**, qui n'était pas
dans la réserve annoncée : sans lui le HUD afficherait « loupe » là où le pire
vient de l'étendue, c'est-à-dire exactement l'étiquette menteuse qu'on corrige.

⚠️ **Le patch n'est pas JOUÉ.** Le banc du zoom profond mesure des pixels, pas la
sonde ; le cas qui confrontera `pireEtendue` au pixel n'a de sens qu'AVEC T3,
quand la sonde aura une valeur à défendre. Tant qu'il n'est pas joué, il est
« typé juste », pas « prouvé juste ».

## 0.6 CE QUE LA GARDE ADVERSE A FAIT TOMBER — et pourquoi ça valait la passe

La garde a rendu **quatre bloquants et cinq sérieux** sur mon propre banc. Tous
corrigés avant commit. Les trois qui comptent :

1. **`casAccord` filtrait exactement la panne qu'elle est écrite pour attraper.**
   Elle exigeait `cols ≥ 198` **des deux côtés** pour comparer — or le défaut du
   § 5b est « un instrument aveugle pendant que l'autre voit ». Ce palier-là
   sortait de l'ensemble au lieu de le faire rougir, et `comparables.length > 0`
   suffisait ensuite : un extract infidèle dès 10^3 aurait rendu « 1 palier
   d'accord, écart 0,0000 px » sur une table où l'écran est noir jusqu'à 10^11.
   → Le désaccord de PRÉSENCE est maintenant un fautif, avec un plancher de
   paliers jugés (`MIN_JUGES = 8`).
2. **La section du MUR posait son trait sans le pan d'avant tracé** — le cas
   chanceux, que le banc lui-même chiffre à **une décade d'enveloppe en trop**.
   La ligne de base que T3 doit franchir aurait été posée sur l'ancre la plus
   favorable : T3 aurait pu verdir ici en laissant la vraie scène rouge.
3. **La seule contre-preuve de la section passait sur un instrument MORT.** Son
   verdict (`cols ≥ 198 && |y−CY| ≤ 1`) est faux quand rien n'est vu — donc le
   harnais écrivait « TOMBE (bon) » pour une image vide, et elle se jouait dans
   le régime composite qui perd toute l'encre. Déplacée en mono-calque,
   précédée d'une prémisse de vivacité.

Les autres : `stabiliser()` certifiait l'immobilité sans la santé ; rien ne
vérifiait que 10^15 est **atteignable** (butée exactement `1e15` — les deux
verdicts auraient pu devenir inatteignables en silence) ; table composite sur
l'étalon du direct ; garde de plage absente à l'écran ; `--ancre` qui lançait
Chrome ; colonne `plage` disparue de l'impression alors qu'un cas juge dessus ;
et une **TROISIÈME** copie de la chasse au bord, avec une autre règle (première
transition + moyenne), qui appelle désormais `chasserBord`.

## 0.7 L'ÉTAT COMMITÉ — `f3f3a52` sur `wt-c23` (worktree, PAS de merge)

```
section T1 (plomberie)      5 OK · 0 KO · 1 contre-preuve
section ORACLE             56 OK · 0 KO · 5 contre-preuves   (51 avant, aucun perdu)
section MUR                10 OK · 3 KO · 1 contre-preuve    ← la ligne de base
```

Les 5 cas de plus de l'oracle sont les 4 prémisses d'accord + la garde de
stabilisation `farMode`. **Aucun cas d'origine n'a été perdu ni desserré**, et les
enveloppes des quatre régimes sont identiques à la référence
(`pan1:11, pan40:11, bord:10, structure:10` en farMode, etc.).

Fichiers au scratchpad : `banc-zp-reference.txt` (avant), `banc-zp-commit.txt`
(après), `c23-instruments.patch` + `c23-harnais-exitcode.patch` (figés, non
appliqués) avec leurs README et leurs blobs.

---

# ⛔ MISE EN QUARANTAINE DES MESURES (2026-08-19, ~19h30)

**Toutes les mesures des sections « ÉTAPE 0 » ci-dessus ont tourné HORS VERROU**,
avant l'institution du jeton (`JETON-MESURE.md`) et pendant des charges machine
de 20 à 128. **Elles sont REFUSÉES D'OFFICE** par la règle à dents du lead, et
elles ne doivent servir de preuve à rien tant qu'elles n'ont pas été rejouées
sous verrou, à mon tour de file (priorité 4, derrière garde-brosses, zoom-t0,
enq-boucle).

Ce qui reste VALIDE sans re-mesure, parce que ce n'est pas une mesure :

| acquis | statut |
|---|---|
| Le code du banc double-instrument (commit `f3f3a52`, wt-c23) | **écrit, à REJOUER** |
| Les 9 défauts trouvés par la garde adverse et leurs correctifs | **valides** (lecture de code) |
| Les deux angles morts (butée 10^11 ; extract menteur) | **valides** (lecture de code + arithmétique de `plafondZoom`) |
| La conception T3 (§ ÉTAPE 1) | **valide** (raisonnement sur des mesures d'enquête antérieures) |
| `c23-instruments-sur-p2t1.patch` | **typecheck vert, NON MESURÉ** |

⚠️ **Les chiffres de la ligne de base (bord 10^10 · structure 10^10) sont à
considérer comme PROVISOIRES.** Ils sont cohérents entre quatre passes
indépendantes, mais une ligne de base qui juge une tranche de correctif doit
être posée sous verrou. Premier bloc à demander quand mon tour vient :
**rejouer `banc-zoom-profond.mjs` en entier** et regraver les trois nombres.

# LE PATCH DES INSTRUMENTS, CHAÎNÉ (2026-08-19, ~19h40)

`c23-instruments-sur-p2t1.patch` — 8 hunks, 158 lignes, sha256 `05995f78…`.
Base : **2506a9a + p2t1.patch**. Worktree `wt-enq-zoom23-p2t1`
(`node_modules` en clone APFS, conformément à la règle révisée).

- **Chaîne vérifiée en aller-retour** : arbre nu → `p2t1.patch` → mon patch,
  les deux en `--check` puis appliqués. Elle se rejoue de zéro.
- **Typecheck vert** sur la chaîne complète.
- **Le recouvrement avec p2t1 était RÉEL** : p2t1 insère `formatEtage()` dans
  `src/debug.ts` à `@@ -60`, mon hunk modifie la ligne ~59 **dans** `formatLoupe`,
  juste au-dessus. Adjacents. L'ancien `c23-instruments.patch` (base `de2d780`)
  aurait pu passer en fuzz ou casser — d'où un patch **ré-engendré sur l'arbre
  p2t1 appliqué**, jamais rebasé à l'aveugle. `src/` est identique entre
  `2506a9a` et `de2d780` (diff vide), donc rien d'autre n'a bougé sous mes hunks.
- ⚠️ **L'empreinte de `p2t1.patch` ne correspond pas à celle annoncée.** Le lead
  a nommé `518dec00…` ; le fichier porte `0a5e8643…` au moment du chaînage.
  À lever avant commit. Je n'ai pas cassé la chaîne, je la signale.

# RE-CHAÎNAGE SUR `78dfc74` (P2-T1 committée) — 2026-08-19 ~21h40

`c23-instruments.patch` — base **`78dfc74`**, plus aucun patch intermédiaire.
8 hunks (`src/main.ts` ×7, `src/debug.ts` ×1), sha256 `05995f78…`.

- **Appliqué sans le moindre décalage** : `git apply --check` passe sur l'arbre nu,
  zéro offset, zéro fuzz — puis vérifié en aller-retour.
- **Le sha du delta est INCHANGÉ** par rapport à la version chaînée sur
  `2506a9a + p2t1.patch` : le contenu du patch est bit-identique, seule sa BASE
  déclarée a changé. Les replis de zoom-t0 n'ont donc touché aucune de mes lignes
  de contexte.
- **Le recouvrement redouté dans `src/debug.ts` est résolu proprement** : P2-T1
  insère `formatEtage()` juste SOUS `formatLoupe`, mon hunk modifie la ligne ~59
  DEDANS. Adjacents, sans conflit, dans le commit final.
- **Typecheck vert** sur `78dfc74` + le patch. Rendu inchangé (aucune de ces
  lignes n'est lue par le rendu). **NON MESURÉ** — le cas qui confronte
  `pireEtendue` au pixel n'a de sens qu'avec T3.

Périmés, à ne plus utiliser : `c23-instruments-sur-p2t1.patch` et l'ancien
`c23-instruments.patch` (base `de2d780`, écrasé).
