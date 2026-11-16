# Plans de la suite (lecture seule, 15/11) : (a) le plafond des loupes, (b) f64-b

Lignes du worktree `coupe-v1` (31ef684 + f64-a, figé). Aucun code, aucun banc.

## (a) Le plafond des loupes avec des morceaux : la piste retenue

**Le défaut** (f64a-rapport § 5) : `LOUPE_MAX = 24` est un plafond DUR en NOMBRE (`refreshVisible`, ~8235 : « au-delà, aucune loupe de plus n'est posée, l'ancien rendu reste »). Un morceau visible sans loupe, à A ≫ seuil, se déplace d'un bloc (encre et éventail partagent la même erreur f32) et peint de l'encre côté papier : +3 400 px à ×10⁶, +84 459 px à ×10⁸, pour 6 morceaux sur 30.

**Pourquoi 24 ne tient plus** (son commentaire, ~5150) : « les traits qui recouvrent physiquement la fenêtre se comptent sur une main ». La coupe exacte viole cette hypothèse PAR CONSTRUCTION : un trait coupé en place met DEUX morceaux sur la même fenêtre (dedans et dehors), une recoupe trois. Une peinture en couches multiplie encore. Le commentaire note déjà que le geste de Reda (dessiner à toutes les profondeurs le long d'un même axe) l'avait violée pour les arêtes.

**Les pistes, et pourquoi j'en écarte deux :**
- **Budget à part, en NOMBRE, pour les morceaux** (à la `ARETE_MAX`) : il ne fait que DÉPLACER le seuil. 30 traits coupés en place, c'est 60 morceaux ; une recoupe, 90. Le KO revient au-delà, même scène, plus de couches. Écartée seule.
- **Ne pas dessiner, au plafond, un morceau non ancré** : c'est de l'encre MANQUANTE là où il est le seul à couvrir, un KO de l'autre signe. Écartée.
- **RETENUE : le plafond devient un budget de TEMPS par passe, pas un nombre** (la règle qui ferme la classe, « une bonne fois pour toutes »).
  - Les candidats se posent dans l'ordre jusqu'à épuisement d'un budget de ~2 ms par passe ; le reste à la passe suivante, comme `processMountQueue`. Tout morceau visible finit ancré en quelques frames, quel que soit le nombre de couches.
  - Un garde-fou MÉMOIRE reste en nombre, mais au niveau de `MAX_MOUNTED` (meshes montés), pas à 24.
  - Pour les morceaux, deux réductions de coût, dans la même tranche :
    1. les deux jumeaux d'une coupe (même recette, même ancre, même fenêtre) PARTAGENT une tessellation de loupe (le patron `geoJumelle` de la naissance, appliqué à `geoEcran`) ;
    2. la porte « encre visible » de f64-a, déjà faite.
  - Elle vaudrait aussi pour les traits ordinaires (même limite, préexistante) : à décider avec toi, pour ne pas élargir la tranche.

**La mesure qui départage** (headless sur l'Air, build statique) :
1. **Coût par loupe** au pas de grille : N morceaux superposés, ×10⁶, un pan d'un pas d'ancre dyadique. Temps de la passe `refreshVisible` + `recalerLoupe` pour N = 24, 64, 128, 256, avec et sans partage des jumeaux. Si une passe tient sous ~2 ms pour 64 et que la courbe est linéaire, le budget de temps converge en 1 à 3 frames sur un empilement réaliste.
2. **Le transitoire** : zoom LISSÉ de ×10⁴ à ×10⁸ (pas un saut) sur 60 morceaux, planche-contact par frame. Nombre de frames avec de l'encre côté papier au-dessus du plancher de l'instrument (critère : 0). Le défaut d'un morceau non ancré grandit avec A × 2⁻²⁴ ; au seuil (8,4·10⁵) il vaut 0,05 px. C'est ce chiffre qui dit si les loupes rattrapent un zoom réel.
3. **Contre-preuve** : le plafond dur à 24 rétabli → le cas « N = 30, ×10⁸ » rougit (+84 459 px).

## (b) f64-b : la coupe SOUS loupe (plainte de Reda : ×10^3,4 dans un trait large, un petit lasso ou rectangle ne prend rien)

**Constat à chiffrer d'abord** : à ×10^3,4 (≈ 2 500), A = |origine − vue| × zoom vaut ~7,5·10⁵ pour un point à 300 px de dessin de l'origine. On est AU seuil de la loupe (8,4·10⁵ pour la prise), et la coupe est refusée par `refusRegion` dès que `s.loupe || aChamp(s) > LOUPE_A_BAS` (10⁵, ~14469). Le refus mord donc dès ×330 à 300 px de l'origine, bien avant toute perte réelle de précision.
- La précision réelle d'un contour f32 : ulp(300 px) ≈ 3·10⁻⁵ px de dessin, soit 0,1 px écran à ×3 000 et 3 px à ×10⁵.

**Découpage en deux, le premier sans changement de format :**

**b1 — lever le refus « zoom profond » tant que le contour f32 suffit (≤ ~×10⁴, ce qui couvre le cas de Reda).** Critère PAR TRAIT, sur le document : `zoomₐ × ulp(max |poly|) < 0,25 px`. Au-delà, refus DIT (b2). Sites :
1. `refusRegion` : remplacer « `s.loupe || aChamp > LOUPE_A_BAS` » par ce critère de précision.
2. **L'APERÇU de l'attente** (`hoteDeRegion`, ~22379 ; `buildPreviewHost`, `encadrerPaire`) : il tessèle `tessOptionsFor(s)` SANS ancrage. Sous loupe, le parent est ancré, l'aperçu doit l'être aussi : `optionsEcran(s)`, et `encadrerPaire` / `encadrerRegion` avec `ancrageEcran(s)` (le contour de l'aperçu ramené au repère ancré par `regionAncree`, déjà là depuis f64-a). À lire avant : ce que `beginPreviewSplit` fait de la LOUPE du parent (sortie du champ, mesh de loupe démonté ?).
3. **La matérialisation** (`couperParRegion`) : les morceaux naissent sous loupe. `poserRegionNee`, puis le premier `refreshVisible` décide leur loupe (f64-a), et `encadrerMorceau` les ancre. Rien de neuf : à prouver au banc.
4. **Le juge du lasso** (`selectByLasso` → `jugerEncreVisible`, `toutDedansProuve`, `rencontreLasso`, `boiteVisibleEcran`, la passe 3 de `jugerCorps` d'A112) : il travaille en px ÉCRAN depuis `osx/osy = noeudVersEcran(origine)`. À ×10⁴ et 300 px, osx ≈ 3·10⁶ px, et l'ulp f64 vaut 5·10⁻¹⁰ : sans danger dans le domaine de b1. Les budgets (`ECHANTILLONS_*`, `PAS_ECHANTILLON_PX`) sont en px écran : à remesurer dans l'épaisseur d'un trait zoomé (le cas d'A112).
5. `polyToStrokeLocal` : f64, puis `Float32Array.from` (~18649, `couperParRegion`). Sans danger dans le domaine de b1 (critère ci-dessus).

**b2 — le contour f64, pour la coupe plus profonde (×10⁴ à 2⁴⁸).**
1. `RegionTrait.poly` : `Float32Array | Float64Array`, f64 seulement si le contour naît au-delà du critère de b1 (en deçà, f32 comme aujourd'hui : au bit).
2. L'éventail : `bufferData` doit recevoir du f32. Hors loupe, un contour f64 passe par `Float32Array.from` (sous loupe, `regionAncree` le fait déjà).
3. `polyToStrokeLocal` et `osx/osy` du juge RELATIFS À L'ANCRE de loupe (sinon, vers 2⁴⁸ × 300 ≈ 8·10¹⁶ px, l'ulp f64 fait 16 px).
4. Persistance : IndexedDB clone le `Float64Array` (`regionLisible` doit l'accepter) ; `.encre` en **v5** dès qu'un contour f64 existe (refusé par les lecteurs v4, qui l'arrondiraient : `maillonsLus`).
5. Tous les lecteurs du contour (classe n°105, liste au f64-plan § 3-6), dont l'export (`RegionVectorielle`, qui accepte déjà f64).

**Bancs de b1** (la scène de Reda, geste réel, build statique) :
- Pinceau 32 et 40, zoom ×10^3,4 puis ×10⁴ AU MILIEU de l'épaisseur. Un PETIT lasso, puis un PETIT rectangle (modes main levée et Rectangle) posés dans l'encre.
- Prémisses lues sur le document : attente PAR RÉGION, morceaux nés.
- Mesures : déplacement, puis perdus / emportés / laissés = 0 (méthode d'a39, à l'écran, papier du document) ; retour à ×1, bord au contour ; la sonde de position de coupe-zoom sur ces morceaux.
- Témoin : 31ef684 (la coupe retombe sur le classique, ou ne prend rien).
- Contre-preuve : le refus « zoom profond » rétabli.

**Bancs de b2** : la même scène à ×10⁶ et ×10⁸, aller-retour `.encre` v5 et IndexedDB au bit. Contre-preuve : contour arrondi en f32 (erreur de bord mesurée).

**Ordre que je propose** : (a) d'abord, parce que b1 multiplie les morceaux sous loupe et rendrait le plafond plus fréquent ; puis b1 (la plainte de Reda) ; puis b2 ; puis f64-c (l'arête).
- Si tu préfères la plainte de Reda d'abord : b1 seul est sûr tant qu'il y a peu de couches, et le défaut de plafond reste borné à la scène mesurée (30 couches, ×10⁶ et au-delà).

## Reçu de la garde f64-a, seconde passe (15/11) : trois mineurs À PRENDRE DANS (a) « plafond », pas avant
Verdict de la garde : RAS, ni bloquant ni majeur. Le lead reporte sur 4563d8c. **Ne pas commencer b1 avant qu'il donne le sha.**
1. **Le gel ne couvre ni la purge de `mounted` ni le balayage des orphelines** (main.ts ~8208).
   - Cas : un morceau sélectionné, glissé hors de sa marge, puis ramené dans la vue pendant le même geste, revient SANS loupe et avec un bord faux jusqu'au relâché.
   - Même transitoire pour une copie (⌥-glisser, née sans loupe) et pour la molette pendant le geste (dézoom > ×16 : fenêtre rognée).
   - À faire : exclure les morceaux gelés du balayage, traiter copie et molette, un cas de banc pour chacun.
2. **L'hystérésis n'a pas d'éviction** (~8210-8212).
   - Cas : plus de 24 morceaux dans la bande vue ± 1 écran ; ceux hors vue tiennent des places, et un morceau qui ENTRE dans la vue n'a pas de loupe.
   - À faire : au plafond, rendre d'abord les loupes de la bande avant de refuser un candidat visible, ou montrer que le budget de temps supprime le plafond.
3. **Salve de flèches très longue** (`moveStrokes` ~15207).
   - Cas : au-delà d'environ 7 écrans, la partie ramenée dans la vue sort de la fenêtre et reste rognée jusqu'à la fin de la salve.
   - À faire : un recalage ponctuel quand le déplacement cumulé approche la demi-fenêtre, avec son cas de banc.

## File après (a) (lead, 15/11)
- `banc:coupe-cout` sort rc=1 faute de contre-preuve (préexistant, lié à A115) : lui donner sa contre-preuve et un vert franc.
