# 13 — Mesure réaliste de la coupe exacte — 05/10/2026
[mesuré] Verdict : **R4-slots comme base ; R1-S désactivé par défaut sur cet Air**. Le contrat au pixel passe ; le budget de 4 ms p95 ne passe pas pour toute charge, ni même pour le témoin RT ×2.
[mesuré] Banc archivé : [REJOUER.md](preuves/coupe-exacte-realiste/REJOUER.md), [données GPU complètes](preuves/coupe-exacte-realiste/gpu-complet.csv), JSON et PNG dans le même dossier. Aucune écriture dans le dépôt, aucun commit ; Chrome headless, profil temporaire, port 4199, `?seed=1`.

**Périmètre et méthode**
[code] Les vrais modules sont bundlés par esbuild avec `write:false` : tessellation, transverse, Chunk, couverture D1, grain et Pixi ; `preuves/coupe-exacte-realiste/entree-reelle.mjs:1`, `lancer.mjs:6`, `fixtures.mjs:75`. Transverse est importé ; les morceaux exacts ne recuisent pas le parent.
[code] Recettes d’usine : Stylo, Pinceau, Surligneur alpha 0,45, Pinceau sec grain 0,85, Aérographe D1 doux ; `src/tools.ts:241`, `:242`, `:244`, `:256`, `:260`. Seule la taille est remplacée par 32–40 px, pression de stylet explicite ; `preuves/coupe-exacte-realiste/fixtures.mjs:57`.
[mesuré] Tag ENCRE : 50 parents, 10 de chaque brosse, 26 913 sommets / 80 670 indices et 197 cellules D1 au LOD2 ; viewport 800×600, cibles 800×600 et 1600×1200. Chrome 154, Pixi 8.19, ANGLE Metal / Apple M2 ; bundle exact archivé, SHA-256 dans MANIFESTE.json.
[code] Lassos de 300 et 1 200 sommets : cercles ondulés, huit et boucles auto-croisées pair-impair. Flux entrelacé R/Q/R, jusqu’à quatre régions par parent dans la charge 200 ; `preuves/coupe-exacte-realiste/regions.mjs:37`, `mesure.mjs:20`, `:22`.
[mesuré] Surface = boîte du contour recadrée au viewport, pas son aire remplie : petites ~8 950–10 380 px² (~1,9–2,2 %) ; grandes ~271 800–300 000 px² (~56,6–62,5 %).
[mesuré] Test individuel au pixel : petites 1/10/50/200 toutes actives ; grandes 1/10/29/119 actives pour 1/10/50/200 soumises. Les grandes 200 comprennent 74 couvrant entièrement leur victime et 7 vides ; leur coût conservateur reste inclus.
[code] Ce sont des régions affectées aux parents du flux, pas 200 sélections successives traversant toutes les victimes. Certaines feuilles vides restent dessinées ; aucune fusion des partitions complémentaires ; `preuves/coupe-exacte-realiste/mesure.mjs:22`, `:51`.
[hypothèse] Ces chiffres bornent ce prototype sans fusion. Avec la même pose et matière, des feuilles complémentaires peuvent revenir à un draw du parent ; après modifications indépendantes, cette réduction n’est plus générale. Ne pas convertir le nombre historique de lassos en plafond de rendu.
[code] R4 partage les buffers entre meshes ; R1 regroupe les morceaux en chunks, coupe le run à chaque D1, encode un slot local 1–255 dans `aGrain.y`, avec quatre prédicats maximum ; `preuves/coupe-exacte-realiste/fixtures.mjs:137`, `:156`, `mesure.mjs:49`, `:52`.
[code] Le moteur existant sépare opaques spatiaux et translucides ordonnés ; le batching mixte du prototype R1 est donc une adaptation à garder lors de l’intégration, pas le chemin actuel inchangé ; `src/chunkfield.ts:43`, `:131`, `:552`.
[code] Minuteries `EXT_disjoint_timer_query_webgl2`, une seule requête en vol, attente de disponibilité ; `finish` après `endQuery`, uniquement au banc ; `preuves/coupe-exacte-realiste/mesure.mjs:57`. Pan ±2 px et zoom ±1 % pour invalider les slots. Pas de retessellation par frame.
[mesuré] 128 cas comparatifs + 64 confirmations R4, 8 témoins ; erreur GL 0, aucun disjoint, aucune requête manquante. 40 échantillons ; † = 8 pour les 23 cas R1 très lents, p95 empirique = maximum, estimation grossière. Première campagne à file GPU saturée exclue.
[code] Le RT inclut clear, masques, matière et résolution MSAA ; DIRECT exclut la résolution/présentation implicite du navigateur. Composition des calques, effets, tuiles et DOM exclus ; `preuves/coupe-exacte-realiste/mesure.mjs:16`, `:55`, `:58`. Comparer les méthodes dans le même mode.

**GPU — médiane / p95, millisecondes, 1 200 sommets**
[mesuré] R4 : confirmation seule, sans passes R1 intercalées. Les 300 sommets et la campagne comparative sont intégralement dans le CSV.
| Statut / régions soumises / actives | DIRECT ×1 | RT ×1 | DIRECT ×2 | RT ×2 |
|---|---:|---:|---:|---:|
| [mesuré] Petites 1/1 | 1.07 / 1.19 | 1.83 / 2.66 | 2.84 / 3.63 | 4.76 / 7.13 |
| [mesuré] Petites 10/10 | 1.33 / 1.79 | 2.12 / 3.00 | 3.43 / 4.27 | 5.37 / 8.38 |
| [mesuré] Petites 50/50 | 2.60 / 3.09 | 3.54 / 4.45 | 6.46 / 9.11 | 8.77 / 12.23 |
| [mesuré] Petites 200/200 | 9.32 / 14.53 | 8.09 / 20.62 | 10.68 / 12.13 | 19.77 / 30.54 |
| [mesuré] Grandes 1/1 | 1.96 / 2.74 | 2.78 / 3.98 | 4.84 / 5.58 | 7.19 / 9.74 |
| [mesuré] Grandes 10/10 | 7.88 / 9.06 | 8.56 / 10.44 | 12.53 / 18.34 | 12.66 / 21.49 |
| [mesuré] Grandes 50/29 | 8.79 / 12.44 | 8.20 / 11.92 | 13.02 / 21.97 | 13.22 / 21.29 |
| [mesuré] Grandes 200/119 | 20.25 / 28.90 | 20.69 / 29.59 | 39.07 / 41.19 | 45.16 / 51.01 |

[mesuré] R1-S : campagne comparative, table de slots bornée + index Y à 64 bandes + cellules 32×32 ; pas un balayage complet des 1 200 arêtes.
| Statut / régions soumises / actives | DIRECT ×1 | RT ×1 | DIRECT ×2 | RT ×2 |
|---|---:|---:|---:|---:|
| [mesuré] Petites 1/1 | 6.31 / 11.99 | 7.48 / 14.88 | 6.82 / 13.60 | 6.33 / 11.35 |
| [mesuré] Petites 10/10 | 9.04 / 16.86 | 7.38 / 14.55 | 14.38 / 17.94 | 14.96 / 18.96 |
| [mesuré] Petites 50/50 | 41.26 / 52.50 | 40.46 / 58.34 | 78.94 / 242.08 † | 89.21 / 645.01 † |
| [mesuré] Petites 200/200 | 997.48 / 4371.17 † | 966.02 / 3743.65 † | 1889.47 / 7798.87 † | 1889.38 / 6698.91 † |
| [mesuré] Grandes 1/1 | 9.06 / 11.51 | 12.30 / 20.84 | 22.76 / 23.36 | 27.77 / 30.06 |
| [mesuré] Grandes 10/10 | 22.44 / 38.39 | 19.73 / 29.09 | 59.48 / 124.05 † | 56.32 / 421.62 † |
| [mesuré] Grandes 50/29 | 24.36 / 27.52 | 20.14 / 25.97 | 60.20 / 179.28 † | 59.29 / 428.79 † |
| [mesuré] Grandes 200/119 | 561.30 / 2333.25 † | 636.09 / 2423.17 † | 1462.00 / 5969.52 † | 1660.15 / 5600.64 † |
[mesuré] Témoins de confirmation, DIRECT×1 / RT×1 / DIRECT×2 / RT×2 : **1,46/3,53 ; 2,75/4,41 ; 2,73/6,22 ; 5,36/7,66 ms**. Dispersion visible ; aucune garantie universelle à 4 ms p95 sur cet Air en activité.
[mesuré] Petites ×1 : la médiane dépasse 4 ms entre 50 et 200 régions actives ; grandes ×1 : entre 1 et 10. DIRECT×2 : 50 petites et 1 grande dépassent 4 ms en médiane ; RT×2 : le témoin dépasse déjà 4 ms.
[mesuré] Au p95, même 1 petite à 300 sommets dépasse parfois 4 ms (DIRECT×1 : 4,22). À 1 200 sommets, 50 petites DIRECT×1 passent (3,09), mais RT×1 échoue à 50 (4,45) et DIRECT×2 à 10 (4,27). Ce sont des points testés, pas des seuils interpolés.
[mesuré] R1 : minimum de p95 sur les 64 cas = **8,02 ms** ; aucune configuration testée respecte 4 ms p95. Le cas 200 grandes / 119 actives, RT×2 : R4 **45,16/51,01**, R1 **1 660,15/5 600,64 ms** (8 échantillons).
[mesuré] Exemple 50 petites RT×1 : R4 100 meshes + 50 écritures de région ; R1 31 draws de corps et 0 masque. À 200 petites : R4 604 meshes + 200 écritures, R1 163 corps ; moins de draw calls ne suffit pas à rendre R1 rapide.
[hypothèse] Pour contenir la charge : cuire dans les tuiles sous budget en arrière-plan, réveiller seulement les régions rencontrées par le viewport, fusionner les feuilles complémentaires de même pose/matière et éliminer les prédicats constants prouvés. Ne jamais simplifier approximativement le bord ni regrouper globalement R/Q/R.
[hypothèse] Point de départ en médiane : ≤50 petites ×1, ≤10 petites DIRECT×2 avec marge insuffisante ; grandes ×1, une seule avant cuisson. Pour 4 ms p95, calibration par appareil et cache indispensables ; aucun quota de régions seul ne donne cette garantie.

**Protocole R4 et exactitude**
[code] Octet : **BASE=1, PROPRE=2** exclusivement A44 / Alpha Lock ; **4,8,16,32** quatre slots LRU ; **64** scratch de parité ; **128** accumulateur d’intersection. Aucun INCR/DECR natif ; chaque clear/write masque ses seuls bits ; `src/tiles.ts:332`, `:1429`, `preuves/coupe-exacte-realiste/regions.mjs:6`, `:186`.
[code] Une région s’écrit par éventail de triangles sous INVERT ; jusqu’à quatre prédicats, test EQUAL combiné. Au-delà, intersection séquentielle scratch→accumulateur, sans bit persistant par recoupe ; quads dans le repère cible, contours dans le repère scène ; `preuves/coupe-exacte-realiste/regions.mjs:197`, `:259`.
[code] A44 en marquage : test BASE=1, référence BASE|PROPRE, écriture PROPRE seule ; en lecture : test BASE|PROPRE. Les bits région s’ajoutent au masque/référence, sans écriture dans 1/2 ; `preuves/coupe-exacte-realiste/regions.mjs:281`, `mesure.mjs:51`.
[mesuré] Cinq brosses × petites/grandes × 1/3 recoupes × R4/R1 : **0 pixel RGBA différent, max 0/255**, dedans et dehors réunis sur UNE cible avant résolution. Dedans seul est non trivial à une recoupe et après trois grandes ; l’intersection des trois petites est vide. Les régions individuelles coupent réellement l’encre.
[mesuré] Six recoupes R4 (320 morceaux), pan (2,−3), zoom 0,95 : **0 pixel différent** ; même résultat avec bits A44 posés, pan (3,2), zoom 0,97. Accumulateur forcé à trois niveaux : 0 différence.
[mesuré] Alpha Lock réel DST_ALPHA / ONE_MINUS_SRC_ALPHA + bits A44 marqués par la destination + trois recoupes : R4/R1 **0 différence** ; 82 737 pixels changent réellement de couleur. Lecture et marquage A44 préservés, pas seulement un stencil prérempli sans contenu.
[code] Le blend et depthMask=false reproduisent le contrat existant ; `src/main.ts:578`, `src/chunkfield.ts:531`, `preuves/coupe-exacte-realiste/mesure.mjs:62`. Le banc reproduit les régimes A44, sans lancer les vraies cuissons de tuiles.
[mesuré] Tag R/Q/R : 0 différence dans les deux méthodes ; contre-témoin trié par région : **146 pixels différents**, max 12. Le contrôle détecte effectivement la rupture d’ordre.
[mesuré] Bord contre découpe CPU indépendante des triangles du vrai Pinceau : 0 pixel à 0/15/45/75/90° ; 1 pixel à 30°, 2 à 60°, max 64/255. R4 et R1 identiques entre eux ; pas d’égalité parfaite avec cet oracle aux sept angles.
[hypothèse] Ces trois pixels correspondent à un échantillon MSAA ; l’arrondi/règle de rasterisation de l’oracle est une cause possible, non localisée ici. Ce défaut de concordance du bord ne change pas l’union exacte parent = dedans ∪ dehors, prouvée séparément.
[mesuré] Reconstruction expérimentale de la matière au centre du pixel écartée : 38 pixels grain à 1/255 ; les résultats retenus gardent les vrais shaders matière. Une composition entre deux cibles résolues séparément n’est pas couverte par le contrat d’union testé.

**Portabilité et mémoire**
[mesuré] Chrome et WebKit Playwright (UA Safari 26.5, pas Safari installé) : WebGL2, DIRECT 4 samples / depth24 / stencil8 ; RT RGBA8 + DEPTH24_STENCIL8 complets à 0/2/4 samples ; formats supportés [4,2], demande 1 arrondie à 2. MAX_TEXTURE_SIZE 16 384, 16 textures fragment, highp 23 bits.
[mesuré] OES_sample_variables présent et shader compilé sur les deux ; minuterie GPU présente sur Chrome, absente sur WebKit. Aucun chiffre GPU Safari inventé ; ce sondage ne certifie pas tous les appareils des testeurs.
[code] R4 de rendu n’exige aucune extension ; il exige un stencil disponible sur la cible. R1 requiert `GL_OES_sample_variables`, et utilise des textures nearest/texelFetch, pas de rendu flottant ; `preuves/coupe-exacte-realiste/regions.mjs:120`, `mesure.mjs:35`, `:47`. [Extension Khronos](https://registry.khronos.org/webgl/extensions/OES_sample_variables/).
[hypothèse] Base portable : demander stencil+antialias, vérifier bits/samples, utiliser un RT explicite si nécessaire, choisir le nombre de samples commun aux formats. Sans MSAA utilisable : supersampling sur cible commune à mesurer, puis seulement en dernier recours R1 au centre crénelé. [API WebGL2](https://registry.khronos.org/webgl/specs/latest/2.0/).
[mesuré] Source LOD2 : **943 438 octets** géométrie+couverture, grain partagé **262 144**, recettes sérialisées ~33 272. LOD1 : 648 076 ; les deux résidents coûteraient 1 591 514 octets, hors objets/driver ; seul LOD2 est gardé au banc.
[code] Payload Chunk = 22 octets/sommet + 4/indice ; D1 = 24/cellule, texture alignée 4 096 octets/ligne ; `src/chunks.ts:299`, `:368`, `src/couverture/modele.ts:781`, `:786`. Le moteur actuel recuit au LOD ; le partage immuable est un prototype, `src/chunkfield.ts:1418`.
[mesuré] Région R4 : contour CPU **2 400 / 9 600 octets** pour 300/1 200 sommets, même payload GPU de fan ; aucun nouveau contour par morceau. Région R1 : atlas moyen **7,8 / 25,8 Ko**, cellules **4 096 octets** + bounds16, plus padding ; 200 régions à 1 200 : atlas+cellules+bounds **6 084 864 octets**.
[mesuré] R4 : géométrie/LOD partagés, **0 octet GPU de géométrie supplémentaire par morceau** ; objets Mesh/état et refs CPU non chiffrés. R1 : recette/LOD source partagés, mais géométrie repackée par morceau : **1 794 860 octets** pour 100 morceaux, **9 898 880** pour 604, plus source résidente.
[code] R1 alloue **8 192 octets de métadonnées par run**, 32 octets par slot utile ; slots 1–255, 0 réservé. Grilles rangées horizontalement, 200→1024×224, pas une texture verticale de 6 400 lignes ; `preuves/coupe-exacte-realiste/mesure.mjs:26`, `:49`, `fixtures.mjs:168`.
[mesuré] À 604 morceaux : métadonnées R1 **90 112 octets** ; données R4 région GPU à 1 200 sommets **1 920 000**. Aucun coût JS/Pixi/driver prétendu égal à 32 octets par morceau.
[hypothèse] Cible 800×600 à DPR2, 4 samples : colorMSAA+depth/stencil+color résolue ≈**69,12 Mo** ; le stencil occupe déjà le depth/stencil, sans texture de masque additionnelle R4. Budget hors double buffering et objets driver.
[mesuré] Préparation de scène, campagne comparative, contours générés avant chrono : 1 200 sommets petites RT×1, N=1/10/50/200 : R4 **2,2/1,2/1,6/3,8 ms CPU**, R1 **1,8/3,2/13,1/51,1**. À 200, soumission par frame médiane/p95 R4 **1,6/1,7 ms**, R1 **0,5/0,7** ; compilation/import/init grain hors chrono GPU.
[hypothèse] Construire l’index d’une nouvelle région ou mettre à jour une page en arrière-plan, partager source/LOD par parent, plafonner le cache LOD et les atlas visibles. Ne pas recopier tout l’atlas au relâché ; les 51,1 ms initiaux R1 ne sont pas acceptables sur le chemin de saisie.

**Conditions du verdict**
[code] Les chemins tuiles, calques et DIRECT ont des contrats distincts : A44 RT sans AA déclaré, tuiles douces AA/depth, RT calque AA/depth/stencil ; `src/tiles.ts:1335`, `src/couverture/tuiles.ts:928`, `src/layers.ts:2733`, `:2746`.
[hypothèse] À garder avant livraison : un seul propriétaire du byte stencil, invalidation des slots par cible/clear/pose ; ordre conservé ; sources/LOD partagés ; résolution commune jusqu’à composition. Ce banc ne valide pas les nœuds profonds, poses individuelles/homographies, copie entre calques, bascule proche↔tuile, vignettes ou persistance.
[hypothèse] **Mon choix : R4-slots de base WebGL2, avec cuisson budgétée et régions dormantes. R1-S seulement option expérimentale sur appareil compatible qui prouve un gain et l’exactitude ; aucune accélération R1-S recommandée sur cet Air. Plafond de départ : 50 petites ×1 en médiane, 10 grandes déjà hors budget ; 4 ms p95 n’est pas garanti, et RT×2 dépasse ce budget sans région.**
