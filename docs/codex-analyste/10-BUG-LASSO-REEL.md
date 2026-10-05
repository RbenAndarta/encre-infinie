# Bug réel du lasso — déplacement, retour et désélection

[mesuré] Le geste confirmé de Reda est reproduit SANS gomme ; le petit lasso C01 et les défauts de bandes P1/P2 ne décrivaient pas ce symptôme précis.
[mesuré] Les quatre images ont été ouvertes : encoches/éclats aux croisements obliques et aux bouts. Sur 1/3, mon comptage indépendant donne 5 995 pixels perdus et 369 gagnés à RGB<150, annotations chromatiques exclues ; 4 205 pixels pleins deviennent papier.
[mesuré] Les 6 241 annoncés par Claude ne sont pas un compteur que je reproduis à l’identique : seuils/méthodes diffèrent ; mes résultats détaillés sont dans reda-pixels.json.

**1 — Reproduction et témoins**

[mesuré] HEAD e34fa73, Chrome headless 1720×1280, DPR=1, port 4193, ?seed=1 ; 16 traits, pinceau taille 35, alpha=1, pression=0,9 ; cercle libre de rayon 380 ; zoom=1, magnétisme coupé, aucun effacement.
[mesuré] Dix traits de 110 px à angles variés, six de 58 px dont le bout dépasse la frontière de 3 px ; angle nominal médiane/tangente du cercle. Le trait de semis hors vue est exclu des comptes ci-dessous.

| Geste | Pixels perdus / gagnés | Traits visibles avant → après |
|---|---:|---:|
| (c) +100 px, relâcher, −100 px, relâcher, désélectionner | [mesuré] **3 498 / 12** | [mesuré] **16 → 32** |
| (a) Lasso puis désélection, sans saisir | [mesuré] **0 / 0** | [mesuré] **16 → 16** |
| (b) Saisir et relâcher au même pixel, sans bouger | [mesuré] **0 / 0** | [mesuré] **16 → 16** |
| Complément : +100 puis −100 dans UN geste tenu | [mesuré] **3 498 / 11** | [mesuré] **16 → 32** |

[mesuré] ROI [340,140,1380,1140], encre=luminance<150 ; perdus=avant\après, gagnés=après\avant. Pour (c), 2 536 pixels pleins deviennent papier : ce n’est pas seulement de l’anticrénelage.
[mesuré] Deux passages (c) donnent 3 493/14 puis 3 498/12 ; le tableau utilise le dernier. Retour des origines exact dans les données, tampons/brosses inchangés entre déplacement et retour ; le trait pris entier reste identique.
[mesuré] Avant mouvement : 15 parents en découpe différée, seul id=11 pris entier ; après : attente vide, enfants matérialisés. Tous leurs ordres restent ceux des parents ; aucune gomme et aucun Simplifier.

| Angle nominal | Trait traversant : perdu/gagné | Bout à cheval : perdu/gagné |
|---:|---:|---:|
| 90° | [mesuré] 2/0 | [mesuré] 0/0, pris entier |
| 75° | [mesuré] 2/0 | — |
| 60° | [mesuré] 5/0 | [mesuré] 214/0 |
| 45° | [mesuré] 31/2 | [mesuré] 307/3 |
| 30° | [mesuré] 135/1 | [mesuré] 402/1 |
| 20° | [mesuré] 229/1 | — |
| 15° | [mesuré] 261/1 | [mesuré] 472/1 |
| 10° | [mesuré] 302/2 | — |
| 5° | [mesuré] 317/0 | [mesuré] 500/0 |
| 2° | [mesuré] 319/0 | — |

**2 — Cause localisée**

[code] Le témoin (b) est DÉJÀ protégé : matérialisation seulement au premier mouvement au-delà de 6 px, src/main.ts:3833, src/main.ts:22490 ; le commentaire parlant du pointerdown à src/main.ts:24393 est périmé.
[code] Mouvement réel → beginSelectionDrag → materializeSelection → splitStroke/remplacement du parent : src/main.ts:22492, src/main.ts:18144, src/main.ts:17693, src/main.ts:10513.
[code] Le split entre immédiatement dans l’historique ; l’aperçu quitte pendingSplits. clearSelection ne peut alors rendre que les parents encore différés : src/main.ts:17710, src/main.ts:17593, src/main.ts:17786.
[code] Retour net nul : sealPendingSplitOp conserve la découpe ; deux gestes inverses conservent également les enfants : src/main.ts:24394, src/main.ts:17742, src/main.ts:17732.
[code] T1 mesure des intervalles sur des sections échantillonnées, sans fabriquer de géométrie : src/transverse.ts:386 ; T2 déplace les centres et rétrécit les rayons : src/transverse.ts:2213.
[code] T2 redonne aussi le rayon plein aux vrais caps ; puis le tessellateur relisse les NOUVEAUX centres. bakedRadius fige les rayons, pas cette spline : src/transverse.ts:2213, src/tessellate.ts:148, src/tessellate.ts:2967.
[mesuré] Sur 576 sections du cercle de référence, dedans + complément = 2 exactement ; pourtant l’union des vrais triangles des enfants perd 3 475 centres de pixels contre le parent. Complémenter les sections ne partitionne donc pas sa surface.
[mesuré] Même analyse géométrique, netCut coupé : 3 265 centres perdus ; sans netCut NI relissage : encore 3 197. Instrument géométrique sans AA, distinct des captures GPU.
[mesuré] Contre-épreuve GPU à alpha=0,99, donc netCut désactivé : **3 505 pixels perdus**. Le plan net n’est pas la cause unique ; la reconstruction T2 suffit à produire le défaut.
[code] Les plans ont leurs approximations : repli sur la tangente si planFaisable refuse, fenêtre locale et marge ; ils ne représentent pas un clip général du lasso : src/transverse.ts:1747, src/transverse.ts:2075, src/tessellate.ts:3116, src/tessellate.ts:3249.
[code] Incohérence supplémentaire : rayon interpolé fr calculé, mais rayon du sommet r envoyé au garde ; src/transverse.ts:2258, src/transverse.ts:2316. Son effet propre sur pression variable n’est pas mesuré ici.
[code] Pas d’appel automatique à Simplifier dans ce trajet ; re-bakage/embouts/rebasage Float32 puis nouvelle tessellation suffisent : src/main.ts:10417, src/main.ts:10461, src/main.ts:10477.
[code] C’est la cause explicitement reconnue pour la gomme par la leçon 161 : « T2 ne coupe pas, il reconstruit », src/transverse.ts:745 ; elle est également exercée ici par le lasso.

**3 — Filet immédiat : rendre les parents au retour identitaire**

[hypothèse] OUI, avec une identité GLOBALE depuis l’état d’avant matérialisation : le seul delta nul du dernier geste ne couvre pas +100 puis −100 en deux gestes.
[hypothèse] Conserver la lignée parent→tous ses enfants pendant la sélection ; si tout revient à sa pose initiale sans autre mutation, retirer les enfants et restaurer les vrais parents, plutôt que reconstruire leurs points.
[code] selOriginal capture déjà les enfants après la coupe et ne suffit pas ; une restitution join existe dans l’historique : src/main.ts:17715, src/history.ts:88, src/history.ts:603.
[mesuré] Simulation via les hooks natifs et joins fusionnés avec le dernier retour : **16 parents, image initiale identique au pixel près** ; undo retrouve les enfants à +100, redo rend l’image initiale. Aucun src changé.
[hypothèse] Pour un geste unique identitaire, annuler aussi son split sans laisser un pas historique vide ; pour deux gestes, conserver un undo cohérent du retour. Éviter un undo générique qui pourrait retirer une autre opération.
[hypothèse] Gardes : tous les enfants dedans/dehors, géométrie, brosse, couleur, calque, ordre, groupes et verrous inchangés ; identité dans le repère local, snapshots remis au repère courant. Ne pas confondre erreur numérique et tolérance de geste de 6 px.
[hypothèse] Ce filet ferme le geste de Reda, mais pas les coins manquants pendant/après un déplacement réel, ni une lame ou gomme définitivement matérialisée.

**4 — Coupe exacte : ce qui peut réellement tenir le contrat**

[code] D impose les rubans ordinaires ; E est écartée pour coutures sous LESS, coût et export divergent : docs/decoupe-transverse.md:24, docs/decoupe-transverse.md:97, docs/decoupe-transverse.md:108.
[hypothèse] Raffiner T2, ajouter des points ou élargir les recouvrements peut réduire l’erreur ; cela ne prouve jamais une partition exacte à tout angle. Clipper après coup une forme reconstruite ne rend pas l’encre déjà perdue.
[hypothèse] Recommandation définitive à prototyper : **source de trait immuable + fragments comme vues de cette source + régions complémentaires exactes**. Garder profil/spline, voisins, caps et matière du parent ; partager ses buffers/LOD, plutôt que cuire deux nouvelles splines.
[hypothèse] Le recouvrement généreux devient utile s’il reproduit la SOURCE ; le clip porte sur la région entière du fragment, dans son repère, pas seulement deux plans d’embout. Lasso = intersection/complément ; lame = demi-plans ; gomme = différence de région.
[hypothèse] Piste de rendu : restriction stencil par échantillon, ou couverture de source composée avant partition. Tessellateur toujours ruban, aucune triangulation d’outline ; les régions de sélection sont traitées à part.
[code] Deux clips adoucis appliqués indépendamment aux primitives recréent la couture : la première couverture partielle écrit le depth, la seconde est rejetée par LESS, src/tessellate.ts:65.
[hypothèse] Donc clips complémentaires au niveau des échantillons, sans nouvelle frange intérieure, ou composition commune AVANT découpe ; préserver la couverture extérieure du parent. Le stencil seul, sans ce contrat d’AA, n’est pas une preuve d’exactitude.
[code] Le doux calcule M et n’écrit pas le depth ; le grain dépend de coordonnées de motif : src/couverture/maillage.ts:130, src/couverture/maillage.ts:329, src/chunks.ts:72.
[hypothèse] Doux/grain doivent garder leur champ de couverture et son repère ; découper des polygones seuls n’est pas une soustraction exacte de cette matière.
[hypothèse] E sur les primitives ORIGINALES peut rester oracle ou calcul différé, avec attributs préservés ; aucun feu vert pour son coût interactif ni pour le translucide. Un booléen d’outline réintroduit l’union des auto-intersections et le modèle interdit.
[hypothèse] Coût : buffers/source partagés, régions normalisées et caches par cellules visibles, travaux progressifs ; aucun journal de clips rejoué à chaque tessellation. La complexité réelle des découpes reste à budgéter, pas à promettre constante.
[hypothèse] Ce choix conserve le tessellateur, mais exige une nouvelle représentation des fragments/régions, persistance, undo, transformations et exports cohérents. Il ne tient pas dans les seuls triplets bakés ordinaires de D.
[hypothèse] Une bande libre pourrait disparaître après conversion vers une restriction attachée à ses victimes, visuellement invariante ; « matérialiser exactement » ne signifie alors pas reconstruire un ruban ordinaire sans restriction.

[hypothèse] Première tranche : filet de restitution parent avec banc rouge/vert ci-dessus, puis prototype d’UNE source partitionnée aux angles 2°–90°, opaque/translucide/doux/grain, caps et recoupes ; union au pixel près, zoom/retour, déplacement, undo/fichier et budget <10 ms à démontrer.
[mesuré] Scripts, captures et données : [preuves/bug-lasso-reel](preuves/bug-lasso-reel/resultats.json), [pixels](preuves/bug-lasso-reel/pixels.json), [géométrie](preuves/bug-lasso-reel/geometrie.json), [restitution](preuves/bug-lasso-reel/restitution.json). Chrome/serveur fermés, dépôt propre, aucun commit.
