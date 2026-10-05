# 12 — Contre-expertise de la coupe exacte
[mesuré] État audité : `84ad10d`, 05/10/2026 ; aucun changement de `src/`, `docs/`, branche ou commit. Banc externe, Chrome 154 HEADLESS, profil temporaire, port 4198, Apple M2/8 Go ; aucune application Encre ni persistance de Reda ouverte.
[code] Référence relue intégralement : `docs/conception-coupe-exacte.md:56` ; dépendance installée : Pixi **8.19.0**, `node_modules/pixi.js/package.json:3`.
[hypothèse] Le modèle « source immuable + régions » répond à la cause des aiguilles ; **les garanties de rendu et de coût annoncées pour R4 doivent être resserrées avant implémentation**.

## 1. Faits du §4 : vrais, conditionnels ou réfutés
[code] Encre demande WebGL, antialiasing et résolution ≤2, sans fixer les échantillons du backbuffer : `src/main.ts:553`. Pixi demande `stencil:true` au contexte : `node_modules/pixi.js/lib/rendering/renderers/gl/context/GlContextSystem.mjs:67`.
[code] Le mode DIRECT attache la racine du calque au stage et court-circuite la composition : `src/layers.ts:2734`, `src/layers.ts:1835`. Le backbuffer privé de Pixi est désactivé par défaut : `node_modules/pixi.js/lib/rendering/renderers/gl/GlBackBufferSystem.mjs:137`.
[code] DIRECT utilise le framebuffer du canvas (`null`), pas le RT de calque : `node_modules/pixi.js/lib/rendering/renderers/gl/renderTarget/GlRenderTargetAdaptor.mjs:163`. L'ajout tardif d'un stencil à ce framebuffer est impossible par `_initStencil` : même fichier:330.
[mesuré] Avec les paramètres de contexte d'Encre, ce prototype obtient en DIRECT **4 samples / depth 24 / stencil 8**. Le stencil existe donc ici ; « MSAA×4 partout » n'est pas une garantie portable du seul `antialias:true`.
[hypothèse] Pour DIRECT, contrôler les attributs/bits/samples du contexte ; si insuffisants, forcer un RT compatible avec résolution puis composition. Aucun RT supplémentaire n'est nécessaire sur le contexte Air mesuré.
[code] Le RT de calque déclare MSAA+depth+stencil : `src/layers.ts:2746`. Pixi alloue effectivement 4 échantillons couleur et DEPTH24_STENCIL8×4 : `node_modules/pixi.js/lib/rendering/renderers/gl/renderTarget/GlRenderTargetAdaptor.mjs:314`, même fichier:354.
[hypothèse] À taille logique égale, résolution ×2 quadruple la surface physique et les stockages MSAA ; le budget doit intégrer cette surface.
[mesuré] RT complet, 4/24/8 ; un RT « depth seul » donne aussi 4/24/8. Un RenderTexture MSAA nu donne 4/0/0, puis 4/24/8 après son premier masque natif.
[code] Explication : Pixi alloue le tampon combiné si **depth OU stencil**, et le masque appelle `ensureDepthStencil` : `node_modules/pixi.js/lib/rendering/renderers/gl/renderTarget/GlRenderTargetAdaptor.mjs:130`, `node_modules/pixi.js/lib/rendering/renderers/shared/renderTarget/RenderTargetSystem.mjs:308`.
[code] Le précédent A44 est bien un stencil par lot à deux bits : `src/tiles.ts:305`, `src/tiles.ts:332`. Mais sa cible n'a pas d'antialiasing : `src/tiles.ts:1335` ; valeur par défaut false, `node_modules/pixi.js/lib/rendering/renderers/shared/renderTarget/RenderTarget.mjs:137`.
[code] `discard` est déjà utilisé : `src/chunks.ts:103` ; les fragments abandonnés n'écrivent ni couleur ni profondeur, selon [GLSL ES 3.00, §6.4](https://registry.khronos.org/OpenGL/specs/es/3.0/GLSL_ES_Specification_3.00.pdf). Cela ne donne pas, seul, une couverture de bord par échantillon.
[mesuré] **L'absence générale de gl_SampleMask en WebGL2 est réfutée sur cet Air** : `OES_sample_variables` présent ; shader utilisant gl_SampleMask/gl_SampleID/gl_SamplePosition compilé. [Extension officielle Khronos](https://registry.khronos.org/webgl/extensions/OES_sample_variables/).
[code] Le banc active l'extension et teste la position de chaque échantillon : `preuves/coupe-exacte/mesure.mjs:20`, même fichier:77 ; l'usage de SampleID/Position impose le shading par échantillon selon la [spécification OES](https://registry.khronos.org/OpenGL/extensions/OES/OES_sample_variables.txt).
[hypothèse] R1 a donc une variante **R1-S**, anticrénelée sur les appareils compatibles ; coût shader potentiellement multiplié par le nombre d'échantillons, disponibilité à vérifier sur les autres appareils. R1 core reste crénelé.

## 2. R4 natif : le coût suit les plages ordonnées, pas seulement les lassos
[code] Push/pop cassent trois fois le batch ; le pop rejoue le dessin du masque : `node_modules/pixi.js/lib/rendering/mask/stencil/StencilMaskPipe.mjs:17`, même fichier:42, :58, :66.
[code] Chaque couple push/pop impose quatre régimes stencil et quatre changements de masque couleur : `node_modules/pixi.js/lib/rendering/mask/stencil/StencilMaskPipe.mjs:84`, même fichier:86, :91, :95, :97, :107, :109.
[hypothèse] Formule correcte : **2 × draws du masque + draws du contenu, par plage compatible**. « 3 draws pour 400 morceaux » suppose un masque en un draw, un contenu en un draw et une seule plage ; ce n'est pas une propriété du moteur actuel.
[code] Un chunk est limité à 256 traits, avec autres fermetures par capacité, distance et LOD : `src/chunkfield.ts:69`, `src/chunkfield.ts:593`. Quatre cents traits nécessitent déjà plusieurs draws de contenu.
[code] Les doux ont un mesh instancié et une texture de données **par trait**, sans écriture depth : `src/couverture/maillage.ts:325`, `src/couverture/maillage.ts:380` ; le masque ne les fusionne pas automatiquement en un draw.
[code] Les translucides doivent conserver leur ordre de dessin : `src/chunkfield.ts:52`. Le précédent `couperFlux` coupe les plages et conserve les coupures en session : `src/chunkfield.ts:141`, `src/chunkfield.ts:173`.
[hypothèse] Contre-exemple : A(R), B(Q), C(R), trois translucides dans cet ordre. Regrouper A et C sous R déplace B dans l'empilement ; il faut **R/Q/R**, ou un masque déjà disponible que l'on teste sans réordonner.
[code] Le repère de rendu individuel loupe/glissement est déjà inséré dans le flux : `src/chunkfield.ts:731`. Le nouveau protocole doit couvrir ce chemin, les chunks et les meshes legacy, pas seulement le RT.
[code] Les morceaux actuels héritent tous de l'ordre du parent : `src/order.ts:129` ; leur profondeur en découle : `src/chunks.ts:392`. Ce contrat de déduplication doit survivre à la partition.

## 3. I1 mesuré : GPU, et non durée de soumission JavaScript
[mesuré] Banc Pixi isolé, viewport 800×600 ; **400 quads simples regroupés en UN mesh par lot**, pas 400 traits Encre. Pan ±2 px / zoom ±1 %, 8 frames de chauffe puis 40 requêtes GPU valides par cas ; création/tessellation exclues.
[mesuré] Ci-dessous résolution ×2, RT MSAA4 ; médiane/p95 en ms. « Sans masque » est le témoin de la même géométrie, pas une soustraction universelle de coût : le stencil modifie aussi le remplissage visible.
| Cas | Lots | GPU sans masque, médiane | GPU R4, médiane / p95 | Draws R4 |
|---|---:|---:|---:|---:|
| [mesuré] petits disjoints, 4 sommets | 10 | 1,43 | 1,53 / 2,06 | 30 |
| [mesuré] petits disjoints, 4 sommets | 50 | 1,96 | 1,98 / 2,33 | 150 |
| [mesuré] petits disjoints, 4 sommets | 200 | 2,58 | 3,36 / 3,48 | 600 |
| [mesuré] grands superposés, 1 200 sommets | 10 | 2,85 | 4,40 / 4,51 | 30 |
| [mesuré] grands superposés, 1 200 sommets | 50 | 10,66 | 10,46 / 15,50 | 150 |
| [mesuré] grands superposés, 1 200 sommets | 200 | 12,08 | **77,51 / 79,63** | 600 |
[mesuré] À résolution ×1, 50 grands lots : témoin 2,88 ms, R4 5,70 / 7,23 ms. En DIRECT ×1, petits lots : 10 → 0,52 / 0,72 ms ; 50 → 0,63 / 0,81 ms, sans blit intermédiaire.
[mesuré] À 50 lots natifs : 150 draws, 200 stencilFunc, 200 stencilOp, 200 colorMask. À 200 grands lots ×2 : soumission JS médiane **0,80 ms**, contre **77,51 ms GPU** ; gl.finish chronométré côté JS ne remplace pas le timer GPU.
[mesuré] Tous les cas : zéro erreur JS/GL ; preuve complète [I1-performance.json](preuves/coupe-exacte/I1-performance.json). Le critère « 50 régions <2 ms » passe de justesse en médiane pour les petits lots, échoue en p95 et sur les grandes surfaces.
[hypothèse] Ce résultat **ne certifie pas Encre** : meshes/chunks réels, régions entrelacées, brosses et recoupes ajouteront des contraintes ; surface physique, complexité du masque et nombre de plages doivent faire partie du budget, pas uniquement le nombre de régions.

## 4. I2 mesuré : un bord exact, sous un contrat de composition précis
[mesuré] Comparaison RGBA stricte sur cible 256×256, quadrilatère oblique ; tolérance **0/255**. Stencil R4 contre bord dessiné géométriquement : **0 pixel différent**, même 498 pixels de couverture partielle.
[mesuré] Parent translucide alpha effectif 114/255, dedans+dehors sur **la même cible MSAA avant résolution** : **0 pixel différent, écart maximal 0**, R4 et R1-S.
[mesuré] Moitiés opaques résolues dans **deux RT séparés**, puis composées : **498 pixels différents, écart maximal 63/255**. Le stencil seul ne garantit donc pas la réunion au pixel à travers plusieurs résolutions.
[code] Pixi résout seulement la couleur, sans transférer le stencil/depth : `node_modules/pixi.js/lib/rendering/renderers/gl/renderTarget/GlRenderTargetAdaptor.mjs:135`. Chaque calque est rendu séparément dans le RT avant composition : `src/layers.ts:1925`.
[hypothèse] Au bord, deux couvertures complémentaires f et 1−f composées après résolution donnent alpha 1−f(1−f), pas 1. Le contrat exact exige une réunion par échantillon avant résolution, ou un contrat distinct explicite pour calques/effets séparés.
[mesuré] R1 core contre géométrie : 498 pixels différents, max 191/255 ; R1-S : **4 pixels**, max 64/255. R1-S réunit néanmoins exactement ses deux prédicats complémentaires ; son bord isolé n'est pas bit-identique au rasteriseur géométrique.
[mesuré] Sans MSAA, le stencil donne aussi 498 pixels différents, max 191/255. Preuves [I2-bords.json](preuves/coupe-exacte/I2-bords.json), PNG et [rejeu](preuves/coupe-exacte/REJOUER.md) ; ces résultats ne remplacent pas un banc sur trois brosses Encre.

## 5. Budget stencil : incompatibilité concrète, pas simplement « un bit de plus »
[code] Le masque natif Pixi est un **compteur INCR/DECR**, comparé sur le byte entier (masque 255), pas une allocation de bits indépendants : `node_modules/pixi.js/lib/rendering/renderers/gpu/state/GpuStencilModesToPixi.mjs:10`, `node_modules/pixi.js/lib/rendering/renderers/gl/GlStencilSystem.mjs:78`.
[code] A44 utilise au contraire read/write masks et REPLACE, avec remise en état du cache Pixi : `src/tiles.ts:1429`, `src/tiles.ts:1450`. On ne peut pas imbriquer ces protocoles tels quels.
[mesuré] Contre-preuve isolée : stencil initialisé à 1 (bit A44 présent), puis masque natif Pixi → **35 099 pixels différents**, max 255/255 ; le contenu passe hors région. Ce n'est pas un rejeu complet de la cuisson A44.
[hypothèse] Huit bits ne signifient ni huit lassos dans le document, ni huit masques natifs maximum : un compteur 8 bits autorise théoriquement 255 niveaux positifs, mais doit rester isolé des bits A44 ; overflow et imbrications restent à tester.
[hypothèse] Pour R4 : réserver les deux bits A44, définir slots/scratch réutilisables pour les expressions de régions, puis combiner lecture région + écrêtage + Alpha Lock. Protocole INVERT/parité pour lasso, REPLACE/union pour gomme ; préserver les autres bits lors du clear.
[hypothèse] Écrire les régions sans couleur **et sans écriture/test de profondeur**, sauf besoin explicite ; restaurer les caches Pixi à chaque transition. Compiler les intersections récursives sous budget, sans « un bit permanent par recoupe ».

## 6. Modèle et consommateurs : les points qui peuvent détruire l'exactitude
[code] Le lasso est ancré au nœud caméra pour éviter l'effondrement à ×10²⁰ ; les candidats ont leurs propres nœuds : `src/main.ts:13643`, `src/main.ts:13667`. Le rebasage du lasso racine a déjà une dette documentée : `src/main.ts:13652`.
[hypothèse] Une forme partagée ne peut être simultanément locale à tous les parents : stocker **forme immuable + nœud/ancre**, avec transformation par référence. La clé de lot doit inclure pose/nœud/expression, pas seulement l'id du lasso ; prouver rebasage et zoom profond.
[code] Distort est une **homographie**, pas une affine : `src/main.ts:20414`, `src/main.ts:20479`. Transformer seulement les points puis retesseller ne garantit pas de conserver la silhouette du maillage source.
[hypothèse] La recette immuable nécessite une pose séparée, éventuellement projective, et des overrides de matériau par morceau ; région et géométrie partagent cette pose. Une coloration d'une moitié ne doit pas muter la source de l'autre.
[code] Le champ retesselle actuellement par StrokeRec puis recopie sa géométrie : `src/chunkfield.ts:1418`, `src/chunkfield.ts:1453`. Sans cache source+LOD, chaque recoupe du parent entier répète ce travail et son stockage.
[hypothèse] « Coût nul au zoom » et « mémoire ≤1 % » ne sont donc pas établis : il faut partager points **et géométrie**, borner le cache, maintenir des bornes visibles et éviter de rasteriser tout le parent pour une minuscule région.
[code] La triangulation d'aplat appelle earcut et reconnaît les anneaux croisés comme cas d'échec : `src/aplat-rendu.ts:50`, `src/aplat-rendu.ts:64`. Ce n'est pas un compilateur universel de lassos auto-intersectés.
[hypothèse] Fixer la règle de remplissage avant le rendu : parité/even-odd pour lasso auto-croisé, union des primitives pour une bande. Les intersections et compléments doivent être identiques au clic, au lasso et au rendu.
[code] Tuiles ordinaires : AA false, `src/tiles.ts:1042`, `src/tiles.ts:1335` ; tuiles douces : champ temporaire et RT MSAA depth, `src/couverture/tuiles.ts:835`, `src/couverture/tuiles.ts:928`. Le stencil de ce dernier est physiquement disponible via le tampon combiné Pixi.
[hypothèse] Les régions doivent entrer dans **les deux cuissons** avant activation utilisateur ; sinon le champ lointain revient au parent entier. A44 seul ne prouve pas l'égalité des bords MSAA ; I5 doit inclure bascule proche/tuile et coutures entre tuiles.
[code] PNG prépare déjà une cible AA/depth/stencil : `src/exporter.ts:754`. Les vignettes passent par extract.canvas : `src/layers.ts:2221`, `src/layers.ts:2364` ; le masque natif peut ajouter le stencil tardivement, sans certifier tout le chemin de profondeur/extraction.
[hypothèse] Déclarer les cibles nécessaires avant la première encre et tester les extractions ; un rendu correct au stage ne suffit pas pour vignettes, PNG, loupe et legacy.
[code] Le grain et sa modulation restent dans le shader des chunks : `src/chunks.ts:67`, `src/chunks.ts:105` ; le doux a sa couverture propre, `src/couverture/maillage.ts:325`. Un stencil dur peut clipper ces matériaux sans les polygoniser.
[hypothèse] Le stencil binaire décrit une gomme dure attachée, pas une future gomme à opacité continue ; celle-ci aurait besoin d'un masque de couverture. La validité de R4 pour le lasso doux ne prouve pas une gomme douce définitive.
[code] Un clipPath ne répare pas les limites vectorielles actuelles : gommes/Alpha Lock/écrêtage/doux sont explicitement signalés, `src/vectoriel.ts:229`, :240, :245, :251. La région ferme la découpe géométrique ; pas la parité complète écran/export.
[code] La sérialisation filtre explicitement les propriétés et ne porte aucune région : `src/encre.ts:724`. Livrer les nouveaux morceaux avant persistance/historique ferait perdre leur restriction à l'enregistrement/export du document.
[hypothèse] La tranche « rendu » doit rester sur documents jetables sous drapeau ; **persistance, historique, appartenance/boîtes et tous rendus actifs** précèdent le premier essai sur le document réel de Reda.

## 7. Option supplémentaire et verdict
[code] Le canal aGrain.y est libre, mais au format **unorm8x2** : `src/chunks.ts:27`, `src/chunks.ts:305`. R1 ne peut y loger un id de région arbitraire : table de slots bornée ou autre attribut nécessaire.
[hypothèse] **R4 avec slots de régions réutilisés** manque à la comparaison : calculer quelques expressions stencil, conserver leurs bits et parcourir le flux dans l'ordre ; évincer/recalculer sous budget. Cela réduit les push/pop de R/Q/R sans réordonner les translucides ; gains à mesurer, pas acquis.
[hypothèse] **R1-S** peut être meilleur quand le flux fragmente fortement les lots, à condition d'indexer spatialement les arêtes et de conserver les shaders de matière ; une boucle de 1 200 arêtes ×4 par fragment pourrait être pire que R4. Aucun verdict de vitesse R1 n'a été mesuré ici.
[hypothèse] Prochain banc décisif : vrais Pinceau/Surligneur/D1 + grain, flux R/Q/R, recoupes auto-croisées, A44/Alpha Lock, partage vers un autre calque, deep zoom, proche↔tuile, PNG/vignettes, undo/rechargement ; mesurer GPU, mémoire et création des régions, avec limites de surface/plages explicites.
[mesuré] I1 et I2 sont renseignés par ce prototype ; I3 complet, I4 avec empilements Encre, I5 et I6 restent ouverts. Le dépôt reste intact ; le banc, ses données et ses limites sont archivés dans `preuves/coupe-exacte/`.
[hypothèse] **Verdict : R4 comme rendu de référence, sous conditions — protocole de bits explicite, plages ordonnées, partage source/LOD, composition avant résolution et consommateurs complets. Pas le R4 natif « trois draws par lasso » tel que promis. Comparer R1-S sur l'Air avant de choisir le repli ; ne pas imposer d'emblée un bord crénelé à Reda.**
