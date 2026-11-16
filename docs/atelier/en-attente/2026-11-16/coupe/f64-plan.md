# Plan — ZOOM PROFOND DES MORCEAUX À RÉGION (lecture seule, 15/11)

Lignes du worktree `coupe-v1` (b0172ed + 4-export + culling). Aucun code, aucun banc.

## 1. La loupe aujourd'hui
- **Déclencheur** : dans la requête de l'index de `refreshVisible`, `a = aChamp(s)` = max(|origine − centre de vue|) × zoom du nœud (px écran).
  - Au-delà de `LOUPE_A_HAUT` (8,4·10⁵) le trait devient candidat ; il rend sa loupe sous `LOUPE_A_BAS` (10⁵), c'est l'hystérésis.
  - Au-delà de `zoomₐ` 2⁴⁸ (`camera.exigeExact`), c'est le régime ARÊTE.
  - **Les morceaux à région n'y passent jamais** : `if (aRegion(s)) return` (~7869). Leur boucle à part (verrouillés/régions) ne décide aucune loupe, et `refusRegion` refuse la coupe sous loupe ou au-delà du seuil (~14469).
- **Ancre** : `ancresLoupe` (Map, ~4907). Elle porte `x/y` (unités du nœud du trait, sur une grille dyadique `ancreGrilleTrait`, ~6847), la fenêtre de clip `fx0…fy1` et `arete`. `poserLoupe` (~6907) sort le trait du champ et monte un mesh individuel ; `recalerLoupe` (~6861) le retessèle quand l'ancre change de pas ; `retirerLoupe` (~6934) le rend.
- **Géométrie** : `geoEcran` (~4646) appelle `tessellateStroke(points, optionsEcran(s))`, où `optionsEcran` / `ancrageEcran` (~4483) ajoutent `originShift = (ancre − origine) × drawZoom` (px de dessin, soustrait en f64 dans le tessellateur) et la FENÊTRE. Les sommets sont donc petits et relatifs à l'ancre.
- **Pose** : `layoutStroke` (~4772) pose le mesh à `ancreX/ancreY` (`placerMeshTrait`). En régime arête, `geoArete` met les sommets en unités du nœud de la CAMÉRA, avec l'échelle du zoom local.
- **Retessellation** : `recalerLoupe` (pas de grille, changement de régime), `retessVisible` (~32765, LOD), `mountStroke`.

## 2. Ce qu'il faut pour le CONTOUR d'une région
- **Constat clé** : le cas 7 (coupé à ×1, vu à ×10⁶) ne vient PAS de la précision du contour. Le contour f32 d'un lasso tracé à ×1 est quantifié à ~3·10⁻⁵ px de dessin, très en dessous de la précision du geste (1 px écran à ×1). Les deux morceaux partagent le MÊME contour quantifié : ils restent complémentaires, sans jour ni recouvrement.
  - Le défaut vient du RENDU. Le mesh n'est jamais ancré (pas de loupe), et l'éventail du stencil est en px de dessin relatifs à l'origine. À ×10⁶, les sommets valent ~300 px × 10⁶ en coordonnées GPU f32, d'où des dizaines de px d'erreur.
- **Pour le rendu (but 1)** : l'éventail doit vivre dans le repère du mesh SOUS loupe, c'est-à-dire `poly − originShift`, calculé en f64 puis écrit en f32. Il faut aussi le DÉCOUPER par la fenêtre de la loupe, sinon un lasso de 1 200 sommets dont un bout est à 300 px de dessin redonne des coordonnées GPU énormes. C'est exactement `regionRecalee` de 4-export (translation + Sutherland-Hodgman, parité conservée dans la fenêtre) : on la RÉUTILISE (n°66).
  - Le cache de l'éventail (`eventails`, clé `region.poly`) devient (poly, décalage, fenêtre). Il est reconstruit à chaque pose : `encadrerMorceau` est déjà rappelé après chaque pose du mesh.
- **Pour la coupe sous loupe (but 2)** : là, la précision COMPTE. Un lasso tracé à ×10⁶ doit être résolu à 10⁻⁶ px de dessin ; f32 sur ~300 px n'en donne que 2·10⁻⁵, soit ~20 px écran. Il faut donc :
  - **contour en f64** (`Float64Array`) quand il naît sous loupe ou au-delà du seuil. EN DEÇÀ, il reste arrondi f32 comme aujourd'hui (au bit) ;
  - **`polyToStrokeLocal` relatif à l'ANCRE** : il soustrait aujourd'hui `noeudVersEcran(origine)`, qui vaut ~A px écran. Jusqu'à 2⁴⁸ × 300 ≈ 8·10¹⁶, l'ulp f64 y fait 16 px. Il faut passer par l'ancre de loupe (proche de la vue), puis ajouter `originShift`. Même correction pour `osx/osy` du juge du lasso (`selectByLasso` → `jugerEncreVisible`, `toutDedansProuve`, `rencontreLasso`, `boiteVisibleEcran`) ;
  - **persistance** : IndexedDB clone un `Float64Array` tel quel (`regionLisible` doit l'accepter). Le `.encre` porte des nombres JSON : un contour f64 doit faire écrire le fichier en **v5**, refusé par les lecteurs v4, qui l'arrondiraient en f32 (`maillonsLus`).

## 3. Sites à toucher, par fonction
1. `refreshVisible`, boucle verrouillés/régions : décider la loupe des régions (candidats, recalés, rendus, arête) par le MÊME code que la requête de l'index, à extraire en une fonction (sinon deux jumeaux, n°66).
2. `encadrerMorceau` → `encadrerRegion(mesh, region, ancrage)` ; `coupe-exacte.ts` : `eventail` et `ecrireChaine` lisent le contour décalé et découpé, avec sa clé de cache.
3. `refusRegion` : lever « zoom profond » (garder un refus DIT en régime arête tant que la sous-tranche c n'est pas faite).
4. `polyToStrokeLocal`, les `osx/osy` du juge, `couperParRegion`, `runsRegion.set(…, Float32Array.from(local))` (~18649), `__encre.coupeExacte` : f64 et ancre.
5. `types.ts` / `persist.ts` (`SavedMaillon`, `regionLisible`) / `encre.ts` (v5, `maillonsLus`) ; `chaineLue`, `boiteDeRegion`, `hoteDeRegion` (types).
6. Lecteurs du contour, à vérifier tous (classe n°105) : `gardeParRegion`, `boiteDe`/`bandesDe`, `boiteVisible`, `transformer` (affine), `copierObjet`, export (`maillons` → `RegionVectorielle`, qui accepte déjà f64), API (`maillons`).

## 4. Risques
- **Stencil en f32 GPU** : sain si l'éventail est découpé par la fenêtre (coordonnées de la taille de la fenêtre). La matrice `uM` est celle du mesh, donc même précision que l'encre. MSAA : inchangé, le test reste par échantillon.
- **Plafond des loupes** : il est partagé avec les traits ordinaires. Une vue profonde dense de morceaux pourrait le saturer. Au-delà, comportement à lire (repli non ancré = dislocation) : à mesurer, à dire.
- **Coût** : un Sutherland-Hodgman par maillon et par pas d'ancre (~1 200 sommets, de l'ordre de 0,05 ms ; c'est rare, la grille est dyadique), plus 3k+2 éventails par frame comme aujourd'hui.
- **Geste et transformation en profondeur** : `retirerLoupes` à la sortie du geste et `layoutStrokeXform` pendant. Un morceau GLISSÉ à ×10⁶ perd sa loupe le temps du geste, comme un trait ordinaire. À vérifier au banc, pas à supposer.
- **Le juge du lasso à ces échelles** (budgets d'échantillons en unités locales, `jugerCorps` en cours de modification chez toi) : à remesurer.

## 5. Découpage
- **a — Loupe des morceaux + éventail ancré et découpé (but 1).** Aucun changement de modèle : au bit sous le seuil, puisque la loupe ne s'arme pas.
  - Banc : cas 7 de `banc:coupe-exacte` au VERT. `banc:coupe-zoom` étendu à ×10⁴…×10⁸ avec des sondes de POSITION du bord (encre 20 px sous la coupe, papier 20 px au-dessus) dans les deux morceaux, racine et nd ≥ 1, retour à ×1 au pixel.
  - Contre-preuve : éventail non décalé (ou non découpé), qui doit tomber à ×10⁶.
- **b — Contour f64 + coupe acceptée sous loupe (but 2), la plainte de Reda.**
  - Banc : zoomé ×10⁴ à ×10⁶ dans un trait épais, un petit lasso dans l'épaisseur. Prémisses : attente PAR RÉGION, morceau f64. Puis séparation : perdus 0 / emportés 0 (méthode d'a39). Aller-retour `.encre` v5 et IndexedDB au bit. Témoin v4 qui refuse le fichier.
  - Contre-preuve : contour arrondi en f32, qui doit montrer l'erreur de bord.
- **c — Régime ARÊTE (`zoomₐ` > 2⁴⁸).** À la fenêtre, une région est pleine, vide ou une arête, comme `evaluerArete` pour l'encre. Les sommets passent en unités du nœud de la caméra, avec un calcul exact. Jusque-là, refus DIT.
  - Banc : cas `banc:zoom-profond` + morceau.

## 6. Ce que je ne sais pas encore
- Le comportement exact au plafond des loupes avec des morceaux (repli, ordre de priorité).
- Si le juge du lasso tient ses budgets à ×10⁶ (échantillons en px de dessin).
- Le régime arête pour une région : faisabilité du calcul exact du contour contre la fenêtre, et son coût.
- Si `retessVisible` et le LOD retessèlent les morceaux sous loupe sans repasser par `encadrerMorceau` (à lire avant a).
- L'interaction avec ton correctif `jugerCorps` (passe 3), une fois reporté.
