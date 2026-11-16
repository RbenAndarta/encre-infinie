# Sous-tranche f64-b1 : la coupe exacte en zoom profond, la scène de Reda (rapport, 15/11)

Worktree `coupe-v1`, sur **2088cca** (f64-a reporté). **Rien n'est committé.** Patch : `…/scratchpad/coupe/b1.patch` (sha1 au § 7).

## 1. Le diff

`src/main.ts`, `src/coupe-exacte.ts`, `bancs/banc-coupe-profonde.mjs` (nouveau), `package.json` (`banc:coupe-profonde`), et trois commentaires ou attendus de banc qui citaient l'ancien refus (`banc-coupe-exacte` cas 2, `banc-coupe-cout`, `banc-lasso-epaisseur`).

En bref : le refus « zoom profond » du trait devient un critère de précision du CONTOUR, jugé par trait au lasso. Au-delà de ce critère, le trait est laissé, et le toast le dit. L'aperçu de l'attente est ancré et fenêtré comme une loupe.

1. **Le critère** (`refusPrecision`, nouveau). Il remplace `s.loupe || aChamp > LOUPE_A_BAS` (supprimé de `refusRegion`).
   - Erreur d'un sommet rangé en f32 = ½ ulp₃₂(m) × k px écran, avec k = `vueZoom / drawZoom`. `m` majore les sommets d'un lasso tracé dans la vue : distance par axe de l'origine au centre de vue, plus la demi-diagonale de l'écran.
   - Seuil : `PRECISION_CONTOUR_PX` = 0,25 px.
   - Il ne joue qu'AU LASSO : dans `selectByLasso` (`refusRegion(s) ?? refusPrecision(s)`) et dans la porte d'API `coupeExacte`. La matérialisation ne le rejuge pas : le contour est déjà rangé, et le zoom d'alors ne dit plus rien de lui.
   - Domaine : 500 px de l'origine → jusqu'à ×10⁴ ; 300 px → ×1,6·10⁴ ; 650 px → ×8 000.
2. **Au-delà du critère, jamais un « ne prend rien » muet** (`selectByLasso`).
   - Un trait que le lasso entame (à cheval par sa ligne, ou le juge `jugerEncreVisible` voit de son encre dans le lasso) n'est PAS coupé au tracé (classique, inexact). Il est LAISSÉ et compté (`profondLaisses`, aussi dans `regions()`), et le toast dit : « N trait(s) laissé(s) — zoom trop profond pour couper ce trait exactement : dézoomez un peu ».
   - Un trait dont la ligne est tout entière dedans garde le chemin d'avant (pris entier).
   - Avant, la porte « hors de portée » sautait en silence le lasso posé dans l'épaisseur.
   - Un MORCEAU refusé garde le chemin d'avant (`prendreSansRecoupe`, pris entier et dit), avec la nouvelle phrase.
3. **L'aperçu de l'attente ancré** (`hoteDeRegion`, `encadrerPaire(…, ancrage)`, `layoutPreviewOf`).
   - Choix de l'ancre : celle de la loupe du parent ; sinon, au-delà du seuil (le parent a rendu la sienne en quittant `mounted`), le centre de vue ; sous le seuil, aucune, au bit d'avant.
   - FENÊTRE carrée de 16 écrans autour de l'ancre, comme une loupe. Sans elle, zoomer pendant l'attente tessellerait le trait ENTIER au détail du zoom (jusqu'à 10⁶).
   - Le contour des marqueurs reçoit le même décalage, en f64 avant l'arrondi. Le repère du GRAIN est reposé sur l'ancre.
   - L'ancre est rangée RELATIVE à l'origine (`ancresApercu`, WeakMap sur le conteneur), ce qui la protège du rebasage d'origine flottante.
   - `retessPreview` refait aussi l'aperçu quand la vue sort de sa fenêtre (`apercuCouvre`).
   - Une ancre de loupe vieille, dont la fenêtre ne couvrirait pas la vue, cède au centre de vue : sinon l'aperçu se referait à chaque frame (n°33).
   - Une fenêtre vide au refait donne un hôte VIDE ancré, et non `null` : `null` garderait l'ancien hôte non couvrant, refait à chaque frame.
4. **Sondes et sabotages** (hors production) : `sondeRegions.apercusRefaits`, `regionsDoc.profondLaisses`. Sabotages `refusProfond`, `apercuNonAncre`, `apercuFige`, via `__encre.regionsLoupeSabotage({…})`. `regionsSabotage` n'est pas touché, pas plus que `jugerCorps` ni `restorePreviewParent`. Dans `selectByLasso`, seul le bloc de coupe exacte est touché (le refus, plus la branche « au-delà du critère »).

## 2. Auto-checklist (§ 2)
1. **Unités (n°50)**.
   - `refusPrecision` : `max|origine − vue|` est en unités du nœud ; × `vueZoom` donne des px écran ; + demi-diagonale (px écran) ; ÷ k donne des px de dessin, l'unité de `RegionTrait.poly`. L'erreur ½ ulp en px de dessin × k donne des px écran, comparés à 0,25 px écran.
   - `hoteDeRegion` : `dx = (ancre − origine) × drawZoom`, en px de dessin, l'unité d'`originShift`. La fenêtre, `demi = M × max(w, h) / vueZoom / 2 × drawZoom`, est en px de dessin dans le repère non décalé, l'unité de `BrushOptions.fenetre` (la même que `ancrageEcran`).
   - `layoutPreviewOf` : `origine + dx / drawZoom`, en unités du nœud.
   - `apercuCouvre` : tout en px de dessin relatifs à l'origine.
2. **État transitoire (n°49)**.
   - Aucun drapeau nouveau. L'ancre d'aperçu vit sur le conteneur (WeakMap) et meurt avec lui : `destroyPreviewHost` sur toutes les sorties (Échap, désélection, matérialisation, `retessPreview`).
   - `profondLaisses` est local au relâché ; le compteur de document est cumulatif.
   - Le parent en attente perd sa loupe au balayage des orphelines, comme avant b1 pour tout trait en attente. D'où l'ancre de repli au centre de vue.
3. **TDZ (n°11)**.
   - `ancresApercu` est déclaré en tête de module (l. ~6271). Son seul lecteur au chargement possible est `layoutPreviewOf`, appelé depuis le ticker ou un lasso.
   - `refusPrecision`, `REFUS_PROFOND` et `PRECISION_CONTOUR_PX` ne sont lus qu'au lasso.
   - `LOUPE_FENETRE_M` (l. 5102) est déclaré avant.
4. **Boucle de fond (n°33)**. `retessPreview` est la seule boucle touchée. Elle se stabilise par construction : l'aperçu refait est couvrant, ou c'est un hôte vide ancré, couvrant tant que la vue reste dans sa fenêtre. Mesuré :
   - pan de 12 écrans le long du bord : 1 refait, puis 0 sur 30 frames immobiles ;
   - 12 écrans vers le papier (fenêtre vide) : 1, puis 0 ;
   - retour : 1.
5. **Fondu (n°47)** : rien ne passe par un chemin à fondu. L'aperçu refait se pose sans fondu, comme avant.
6. **Vérité document (n°48)**.
   - Le critère se juge sur le document (l'origine du trait) et la caméra.
   - Le banc prouve l'attente sur le document (`previewSplit`), et les refus sur `regions()`.
   - Les verdicts visuels sont au pixel, avec la référence de l'écran d'avant.
   - Le seuil de 0,25 px est atteignable : tous les cas nominaux sont dans le domaine, ×10⁵ en est dehors.

## 3. Typecheck
`npx tsc --noEmit -p .` rc=0.

## 4. Le banc de b1 : `banc:coupe-profonde` (headless, build statique sur 4197)
Décor :
- un Pinceau 30 horizontal (x 300 → 900 à ×1) ;
- vue zoomée sur x = 800, à 500 px de dessin de son départ, dans sa moitié basse : la vue ENTIÈRE dans l'encre, le trait sous LOUPE (A ≈ 1,3·10⁶ à ×10^3,4) ;
- variantes : bord du trait au centre de la vue (trait horizontal, puis trait à 45°).

Pour chaque cas :
- **prémisses** : sous loupe ; en attente après le lasso, sans refus ni repli ;
- **PRIS au pixel** : teinte ≥ 97 % dans le lasso érodé, 0 noir dedans, ≤ 4 px de teinte dehors ;
- **APERÇU = écran d'avant** hors du lasso dilaté de 3 px, à 2 niveaux près ;
- **Échap = écran d'avant**, à 40 près ;
- **reposé puis déplacé de 120 px** : 0 laissé, 0 perdu, l'arrivée ≥ 99 % noire.

Cas joués :

| cas | résultat |
|---|---|
| ×10^3,4 petit rectangle | tout vert |
| ×10^3,4 petite patate (main levée) | tout vert |
| ×10⁴ petit rectangle | tout vert |
| ×10⁴ petite patate | tout vert |
| ×10^3,4 GRAND rectangle | tout vert |
| ×10^3,4 DEUX traits superposés, petit rectangle | tout vert |
| ×10⁴ DEUX traits superposés, petite patate | tout vert |
| ×10⁴ bord horizontal dans la vue | tout vert |
| ×10⁴ bord à 45° dans la vue | tout vert |
| ×10⁴ bord à 45°, ZOOM ×100 pendant l'attente | l'aperçu refait = le trait sans attente : 0 px |
| PAN de 12 écrans pendant l'attente (le long du bord, puis vers le papier) | voir § 2.4 ; 0 px d'écart |
| **×10⁵, au-delà du critère** | aucune attente, 0 teinte, `profondLaisses` +1, toast « 1 trait laissé — zoom trop profond pour couper ce trait exactement : dézoomez un peu » |

Contre-preuves, toutes TOMBENT :
- `refusProfond` (le refus d'avant) : le petit rectangle à ×10^3,4 ne prend rien (teinte 0, 17 136 px noirs dedans) ;
- `apercuNonAncre`, zoomé ×100 pendant l'attente : 11 760 px d'écart ;
- `apercuFige`, pan de 12 écrans : 331 485 px d'écart.

**Résultat : 65 OK · 0 KO · 3 CP, aucune ratée.**

**Témoin 2088cca** (même banc, version finale) : **31 OK · 34 KO**, 2 contre-preuves ratées (rien n'y est en attente, donc rien à faire tomber). La première version du banc y donnait 11 OK · 32 KO. Le lasso ne prend RIEN à ×10^3,4 ni à ×10⁴, petit ou grand, un ou deux traits : c'est la plainte de Reda, reproduite. Au-delà du critère, rien n'était dit (toast vide).

**À savoir, mesuré** : dans le domaine du critère (×10⁴, 500 px), un aperçu NON ancré ne s'écarte pas encore de 2 niveaux de l'écran d'avant (0 px, y compris avec un bord à 45° dans la vue). L'ancrage ne devient visible qu'en zoomant pendant l'attente : la contre-preuve est donc portée par ce cas.

## 5. Non-régression (build b1, 4197, un banc à la fois)
| banc | OK | KO | CP |
|---|---|---|---|
| coupe-zoom | 150 | 0 | 12 |
| coupe-exacte | 22 | 0 | 2, plus 1 rouge connu (cas 5) ; le cas 2 attend désormais « zoom trop profond » |
| loupes-orphelines | 16 | 0 | 4 |
| loupe-vide | 4 | 0 | 1 |
| lasso-annule | 11 | 0 | 1 |
| lasso-epaisseur | 14 | 0 | 1 |
| coupe-conso | 75 | 0 | 3 |
| coupe-disque | 35 | 0 | 2 |
| coupe-export | 42 | 0 | 4 |
| coupe-cout | 19 | 0 | 0 — rc=1 « aucune contre-preuve », identique au témoin (préexistant) ; ×10⁶ : 9 ms, aucune longtask |

## 6. Risques et questions ouvertes
- ~~Un morceau au-delà du critère reste « pris entier »~~ : tranché, même règle (§ 8).
- **Le plafond des loupes** (tranche a) : b1 multiplie les morceaux nés sous loupe. Le défaut de plafond reste celui mesuré (30 couches, ×10⁶ et au-delà).
- **Le grain d'un aperçu non ancré** (sous le seuil) n'est pas reposé au rebasage d'origine flottante : c'est l'état d'avant, je ne l'ai pas touché.
- **Pas de vrai Chrome** : tout a été joué en headless.

## 7. Patch figé
`…/scratchpad/coupe/b1.patch`, **sha1 ff832fff31e69cacab410e9300ed0d0fac5fd8ea** (`git diff HEAD` sur **2088cca**, nouveau banc compris via `git add -N` ; 7 fichiers, +676 / −32). tsc rc=0. Build servi sur **4197** (`index-Bmn2dEYs.js`, construit après la dernière modification de `src/`). Témoin 2088cca gardé : `build-temoin-2088cca`. Journaux : `b1-8.log` (banc final), `b1-temoin2.log`, `b1-<banc>.log`.

## 8. Un morceau au-delà du critère : la même règle (décision du lead), regelé
- `selectByLasso` : un MORCEAU refusé par `refusPrecision` est pris entier seulement s'il est PROUVÉ tout dedans (`toutDedansProuve`). Sinon, si le lasso entame son encre visible (le juge y voit de l'encre, ou n'a pas pu conclure et sa boîte rencontre le lasso), il est LAISSÉ, compté (`profondLaisses`) et dit, avec la même phrase que pour un trait. Les autres refus d'un morceau (calque verrouillé depuis, chaîne pleine) gardent `prendreSansRecoupe`.
- Banc, cas nouveau : un trait coupé à ×1 par la porte `coupeExacte`, puis ×10⁵ sur son « dehors » (sous loupe), puis un petit rectangle. Résultat : aucune attente, aucune sélection, 0 teinte, `profondLaisses` +1, toast « 1 trait laissé — zoom trop profond… », et le document identique (nombre de traits, morceaux vivants, contours au caractère près).
  - Pas de contre-preuve propre pour cette ligne : le cas distingue « laissé et dit » de l'ancien « pris entier », qui sélectionnerait le morceau (sélection 1, teinte > 0). Je ne l'ai pas rejoué sur le build d'avant la ligne, qui a été écrasé.
- **coupe-profonde 67 OK · 0 KO · 3 CP**, toutes tombent. **coupe-zoom 150/0** (12 CP). **coupe-exacte 22/0** (2 CP, 1 rouge connu). tsc rc=0.
- **REGELÉ** : `b1.patch`, **sha1 8fad727e0a5621f85e74585dd60130ed039f59fc** (sur 2088cca). L'ancien est gardé sous `b1-ff832ff.patch`.

## 9. Garde b1 : six mineurs, tous corrigés avant le commit (16/11)
**REGELÉ** : `b1.patch`, **sha1 f48fc587c3b919249eba713e5b83a7b62c96de23** (sur 2088cca, 7 fichiers, +966 / −41). Le précédent est gardé sous `b1-8fad727.patch` ; le delta brut est dans `delta-b1-8fad727.diff`. tsc rc=0. Build sur 4197.

### 9.1 Le delta
1. **`refusPrecision(s, local)`** juge `m` sur le CONTOUR RÉEL dans le repère du trait (la plus grande |coordonnée| de `local`), plus sur une borne tirée de la vue.
   - Dans `selectByLasso`, `local` est calculé UNE fois, avant le refus (`refusRegion(s)` nul), et réutilisé par la coupe.
   - Même ordre dans la porte d'API `coupeExacte`.
   - Sabotage `precisionVue` : la borne d'avant.
2. **Au-delà du critère, un trait ordinaire passe par le juge.**
   - Ligne tout dedans ET visible prouvé dans le lasso (`toutDedansProuve` sur `REGION_NEUTRE`) : pris entier.
   - Sinon (à cheval, largeur mordue, ou encre vue par le juge) : LAISSÉ et dit, jamais coupé au tracé.
   - Sabotage `profondClassique` : la ligne tout dedans reprend le chemin classique.
3. **Non conclu** : n'est compté et dit que si `rencontreLasso` (la boîte visible touche le lasso), comme pour les morceaux.
4. **`hoteDeRegion`** passe la FENÊTRE (`dx ± demi`) à `encadrerRegion` : les maillons anciens d'une recoupe sont découpés. **`encadrerPaire`** décale ET découpe le contour par `regionAncree` ; un contour tout hors de la fenêtre éteint le « dedans », et le « dehors » y est le trait entier.
5. **(FAIT maintenant, peu de lignes)**
   - (i) Le balayage des loupes orphelines épargne un parent EN ATTENTE (`!s.previewSplit`) : il garde sa loupe, et `restorePreviewParent` le remonte sous elle dans le même geste.
   - (ii) `couperParRegion` pose la loupe du parent sur ses morceaux à la naissance (`poserLoupe`, même ancre) au lieu de `mountStroke`.
   - Sabotage `sansLoupeNee`.
6. **Sabotage `morceauPrisEntier`** : remet `prendreSansRecoupe` pour un morceau au-delà du critère.
7. **Trouvé en écrivant le banc du mineur 1** : la fermeture d'un chemin polygonal (`fermerChemin`) toastait « Sélection fermée — N traits » PAR-DESSUS les causes du lasso, et la phrase « zoom trop profond » mourait avant d'être lue. Le toast de fermeture reprend maintenant les causes du dernier `selectByLasso` (`causesDuLasso`, déclaré à côté de `chemin`, au-dessus de `tools.install`). Préexistant pour toutes les causes (doux pris, rabats…) en polygonal.
8. **Instrument** : la sonde du décor commençait sous la pilule du toast (y = 100) et la prenait pour de l'encre. Elle commence à y = 150.

### 9.2 Banc : `banc:coupe-profonde`, 115 OK · 0 KO · 7 CP, toutes tombent
Nouveaux cas :
- RECOUPE d'un morceau sous loupe, à ×10⁴ : attente, pris au pixel, aperçu = écran d'avant (0 px), Échap, déplacé 0/0.
- POLYGONE étiré par un pan (dernier sommet posé de retour, vue près de l'origine) : refusé et DIT au toast de fermeture.
- LIGNE tout dedans, largeur mordue, à ×1 (sommet à 9·10⁶ px) : laissé et dit.
- Lasso À CÔTÉ, ×10⁵ : 0 laissé, aucun toast.
- Dans chaque cas existant :
  - « le parent en attente garde sa loupe » ;
  - « Échap : le parent revient sous sa loupe à l'instant même », lu sans frame ;
  - « les morceaux NAISSENT sous loupe dès la première flèche ».

Contre-preuves :

| sabotage | résultat |
|---|---|
| `sansLoupeNee` | morceaux sans loupe, [false, false] |
| `precisionVue` | polygone en attente, non refusé |
| `profondClassique` | ligne tout dedans coupée au tracé (attente) |
| `morceauPrisEntier` | sélection 1, pris entier |
| `refusProfond` | rien de pris |
| `apercuNonAncre` | 11 760 px d'écart |
| `apercuFige` | 331 485 px d'écart |

**Témoin 8fad727** (le b1 d'avant cette garde, même banc) : **100 OK · 15 KO**. Ce qui rougit :
- les morceaux nés sans loupe (11 cas) ;
- le parent d'une RECOUPE qui perd sa loupe en attente et revient sans elle à Échap ;
- le polygone (toast de fermeture muet) ;
- la ligne tout dedans (coupée au tracé).

Le cas « lasso à côté » ne départage pas sans épuiser le budget du juge (non conclu) ; il est vert sur les deux builds.

### 9.3 Non-régression (build regelé)
| banc | OK | KO | CP |
|---|---|---|---|
| coupe-zoom | 150 | 0 | 12 |
| coupe-exacte | 22 | 0 | 2, plus 1 rouge connu |
| loupes-orphelines | 16 | 0 | 4 (le balayage est touché par 5-i) |
| loupe-vide | 4 | 0 | 1 |
| lasso-annule | 11 | 0 | 1 |
| lasso-epaisseur | 14 | 0 | 1 |
| coupe-conso | 75 | 0 | 3 |
| coupe-export | 42 | 0 | 4 |
| coupe-disque | (en cours) | | |

**`banc:lasso-profond`** (joué parce que le toast polygonal change) : 127 OK · **2 KO**, IDENTIQUES sur le témoin 2088cca (avant b1). Les cas « A52 · dézoom à ×10⁸, au-dessus du nœud du lasso : tracé caché proprement » et « chemin injoignable : le posé suivant l'abandonne » attendent un nœud injoignable et en trouvent un JOIGNABLE. C'est préexistant et hors de mon diff, mais c'est un KO ouvert : à mettre dans la file.

### 9.4 Checklist du delta
- **Unités** : `m` en px de dessin (`local` est dans le repère du trait) ; la fenêtre des maillons dans le repère non décalé (celui de `regionAncree`).
- **TDZ** : `causesDuLasso` est déclaré à côté de `chemin`, au-dessus de `tools.install` ; `fermerChemin` n'est appelé que par un geste. Les sabotages sont des champs de `sabotageRegions`.
- **État transitoire** :
  - le parent en attente garde sa loupe. Ses sorties : Échap (`restorePreviewParent`, remonté sous elle), coupe (`removeStroke` la rend), ⌘Z ou changement de calque (`retirerLoupes`) ;
  - elle tient une place sous le plafond le temps de l'attente (borné par le nombre de traits en attente ; tranche a) ;
  - son ancre ne suit plus la grille hors de `mounted` : à Échap, une fenêtre qui ne couvrirait plus la vue est reprise par `forcesLoupe`.
- **Boucle de fond** : rien de neuf ; `poserLoupe` à la naissance est un acte, pas une boucle.
