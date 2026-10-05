# Synthèse commune — échange gomme, itération 3/3

**Accords et verdict**

[mesuré] P1 protège l’encre à destination dans les scènes rejouées ; simulation sur e34fa73, Chrome headless, port 4193, sans modification de src ni commit.
[code] Le déplacement conserve les ordres, donc transporte le pouvoir d’effacer de la bande : src/main.ts:10584 ; les copies/fusions le bornent déjà par A40 : src/main.ts:23195, src/main.ts:25903.
[code] L’attachement, l’export fidèle et le nettoyage sont déjà le plan de Reda avant vente : docs/plan-v1-testeurs.md:150.
[hypothèse] Accord : conserver la bande fidèle au geste, éviter une soustraction destructive de toute morsure au relâché, traiter la famille de problèmes plutôt que seulement le viseur.
[hypothèse] Je révise la portée de mon objection précédente : un bloc neuf en tête permet une première tranche sans nouveau format ; cela ne constitue pas encore une propriété permanente par identifiant.

**P1/P2 — preuves et conditions**

[mesuré] Scène (i) : lasso libre ~140×90 px, puis +150 px sur l’ancien et encore +150 px sur le récent ; ancien=1, A=2, bande=3, récent=4.
[mesuré] Première simulation : déplacement réel, ⌘X vers un calque temporaire, fusion vers l’original ; les vrais copieurs/planchers sont appelés. Ce détour n’est pas une implémentation du futur geste.
[mesuré] Avant déplacement : selectionIds()=[], découpes différées A id=2/bande id=3 ; après déplacement : ids=[5,7], attente=[] ; après couper/fusion : ids=[], nouveaux A=11/bande=12.
[mesuré] Ancien : 3 001 pixels bleus devenus papier sur HEAD → **0 après P1**, sur 7 926 pixels bleus initiaux ; bande déplacée [0,3[ → [7,8[.
[mesuré] Second déplacement des MÊMES objets : hooks moveStrokes/applyOrders, ordres 9/10 réellement réservés par deux petits traits ensuite supprimés ; bande [9,10[. Aucun second lasso ne prend l’encre du dessous.
[mesuré] Récent : **0 pixel devenu papier**. Les 159 pixels ayant changé de couleur sont recouverts par le trait déplacé ; « aucun effacement » ne signifie pas « aucune occlusion ».
[mesuré] Scène (ii), bande commune A/B : 2 982 pixels bleus devenus papier avant P1 → **0 après** ; fenêtre de B inchangée au pixel près, trou conservé.
[mesuré] Chaque simulation est groupée en un pas d’undo : 3 opérations pour la première, 5 pour la seconde ; undo/redo reproduisent exactement les images attendues dans [400,370,1220,790].
[mesuré] Export/réimport natif .encre après le second déplacement : image identique dans cette fenêtre, portée [9,10[ conservée ; aucun pageerror. Cela teste le fichier natif, pas un redémarrage avec IndexedDB.
[mesuré] P2 au clic n’est pas implémenté ni rejoué ici ; le rebouchage du clic a été mesuré en itération 1 : 270 pixels sombres à la source gommée contre 1 560 à destination.
[code] **Ne pas réutiliser le copieur tel quel** : il alloue un ordre par objet, src/main.ts:23350, src/main.ts:23103 ; les morceaux doivent garder leurs égalités pour éviter le double blend, src/order.ts:110, src/order.ts:129.
[hypothèse] P1 doit mapper chaque valeur d’ordre distincte vers une valeur neuve, commune aux morceaux concernés, et réserver un bloc sans objet étranger intercalé.
[code] **Ne pas donner aveuglément le premier ordre neuf à toutes les bandes** : les bandes déjà bornées nécessitent le recalage de leur propre plancher, src/main.ts:23224 ; sinon elles pourraient mordre des éléments sélectionnés auparavant protégés.
[code] Copier recrée les identifiants et n’emporte pas ici groupId/verrou d’objet : src/main.ts:23350, src/main.ts:23105 ; sérialisation de ces propriétés : src/main.ts:24854, src/main.ts:24867.
[hypothèse] Préférer la remontée en place de l’encre, pour conserver ses identités et métadonnées ; cloner seulement les bandes nécessaires, après découverte, en laissant l’original pour B.
[code] Un batch s’annule en ordre inverse, src/history.ts:703 ; ordre/plancher ont des snapshots before/after, src/history.ts:95 ; les naissances avancent nextOrder, src/main.ts:23103, contrairement à applyOrders, src/main.ts:16631.
[code] Les nœuds sont portés par le copieur, src/main.ts:23350, et le delta du déplacement est converti vers le nœud commun, src/main.ts:22501 ; une sélection traversant plusieurs nœuds est refusée dans ce chemin.
[code] Ordres, nd et planchers sont déjà sérialisés/restaurés : src/main.ts:24845, src/main.ts:24877, src/main.ts:25288.
[code] Pendant le glissement, moveStrokes est appelé à chaque événement sans remontée d’ordre : src/main.ts:22527, src/main.ts:10584.
[hypothèse] P1 seulement au relâché laisserait donc l’aperçu masquer l’ancien puis le faire réapparaître ; la protection doit valoir aussi pendant le geste, avec engagement atomique de l’historique.
[code] Réordonner un calque à planchers peut parcourir tous les traits et reprendre les ères ; le doux recoupe aussi son flux : src/main.ts:16588, src/main.ts:16635.
[hypothèse] Aucun feu vert de performance : doux/grain, morceaux translucides, nœuds profonds, scène dense et longues répétitions restent à rejouer ; éviter toute recuisson globale synchrone au relâché.
[hypothèse] P2 garde M original pour B et ajoute M′ pour A : le trou de B tient si M reste intact et M′ est bornée. Le clone de la BANDE ENTIÈRE au clic reste à tester, distinct du fragment de lasso mesuré.
[hypothèse] Si P1 ne concerne que les objets déjà gommés, un ancien trait intact déplacé dans une bande immobile peut encore être mangé. Il faut couvrir aussi ce cas, ou choisir une remontée pour tous les déplacements.
[hypothèse] Désaccord restant : la remontée change l’empilement et le ressenti. C’est une décision de Reda ; je ne présente pas la « parité Procreate » comme un fait vérifié.

**Variante moins chère et nettoyage**

[code] Un plancher borne un intervalle d’ordres, pas une identité : src/order.ts:274 ; les morceaux partagent l’ordre du parent : src/order.ts:129.
[hypothèse] Exemple : A=10, bande=12, plancher=10 sans remontée. L’autre encre=11 reste admissible et peut être mangée ; l’encre=9 est protégée. Cette variante ne ferme pas la classe.
[code] compacterOrdres inclut les supprimés et renumérote les valeurs/planchers, sans purge des portées actives : src/order.ts:198, src/order.ts:230.
[code] Le registre est cumulatif pour l’undo ; refairePlanchers inclut les bandes deleted : src/layers.ts:1073, src/layers.ts:1112.
[mesuré] Deux déplacements simulés : registre [7,9], encore [7,9] après undo du second ; export/réimport : [9] seulement. Le premier undo conserve déjà le plancher 7 devenu inactif.
[hypothèse] Nettoyage possible : distinguer les planchers nécessaires au rendu de leurs valeurs conservées dans l’undo ; réenregistrer une portée avant toute restauration/remontage.
[code] Retirer une frontière exige de rerouter les ères et d’invalider les profondeurs/meshes/tuiles, sur tous les nœuds : src/main.ts:16652, src/main.ts:1494.
[hypothèse] Fusionner seulement des portées équivalentes, avec preuve qu’aucune encre protégée ne change de statut ; pas de simple arrondi ou rapprochement numérique des bornes.
[hypothèse] Cela borne les déchets par les portées encore utiles, pas le nombre de portées vivantes sur une scène arbitraire ; traitement progressif en arrière-plan nécessaire.
[code] Un seul plancher actif suffit encore à exclure le calque des tuiles douces : src/main.ts:1799. Nettoyer les planchers morts ne rend pas ce gain à un calque qui en a toujours besoin.
[code] La compaction actuelle ne remappe pas les snapshots de l’historique, src/main.ts:1446 ; son moment sûr prévu est le chargement, historique vide, src/main.ts:25353.

**Priorités communes pour la V1**

[code] Le plan actuel garde les outils avant le test de Reda ; avancer P1/P2 serait une évolution de cette décision, pas une autorisation déjà donnée : docs/plan-v1-testeurs.md:30.
[code] V1 prévue : PNG/.encre ; PDF/SVG et IA/MCP hors cœur testeurs : docs/plan-v1-testeurs.md:29, docs/plan-v1-testeurs.md:138.
[hypothèse] **Avant les testeurs — 1. Sûreté :** C02, banc d’import avec mutation/bascule entre les awaits puis garde document/révision ; C13, protéger toute base encore référencée. C02 reste un risque établi par lecture, sans banc de concurrence exécuté.
[code] Fenêtres d’import C02 : src/main.ts:28749, src/main.ts:28789 ; suppression de base C13 : src/galerie.ts:1294.
[hypothèse] **Avant les testeurs — 2. Gomme/sélection :** corriger C2 et le clic ensemble par P1/P2 si Reda choisit ce contrat d’empilement ; priorité au dommage sur l’encre extérieure plutôt qu’au seul cas limite C01.
[hypothèse] **Avant les testeurs — 3. Fidélité conservée :** C08 et C06 ; C07/C11 si les effets restent accessibles ; C14, nettoyage après duplication échouée et banc de panne d’écriture.
[code] Ces entrées : src/encre.ts:1107, src/layers.ts:837, src/ajust.ts:2411, src/layers.ts:1697, src/main.ts:29501, src/galerie.ts:1087.
[hypothèse] **Avant les testeurs — 4. Vérifier les portes :** C09/C10 à corriger si API/MCP utilisables ; sinon fermeture effective. Couvrir C03/C15 aux profondeurs offertes ; geler réellement les profondeurs exclues. C01 garde son banc positif/négatif, priorité inférieure au dommage C2.
[code] C09/C10 : src/api/commandes/objets.ts:236, src/api/commandes/objets.ts:340, serveur/pont.js:850, src/api/file.ts:201 ; C03/C15 : src/camera.ts:1347, src/exact.ts:166 ; C01 : src/main.ts:14080.
[mesuré] Le build du banc expose encore window.encre et window.__encre ; la fermeture prévue dans le plan n’est donc pas démontrée par ces essais.
[hypothèse] **Avant la vente :** C04/C05/C12 et export égal à l’écran ; finir l’attachement durable et le nettoyage/performance. Tout constat conditionnel ci-dessus doit être réglé avant d’offrir la fonctionnalité concernée.
[code] C04/C05 : src/vectoriel.ts:123, src/vectoriel.ts:134 ; C12 : src/main.ts:30003 ; engagements avant vente : docs/plan-v1-testeurs.md:150.
[hypothèse] Les booléens à l’export peuvent traiter les rubans durs ; doux/grain exigent aussi une représentation fidèle de couverture/alpha. « Tout en polygones » ne suffit pas.

**Première tranche et jugement de Reda**

[hypothèse] Tranche recommandée : P1 en place + P2 découvert à la demande, portée protégée dès l’aperçu, ordres partagés conservés, bandes communes laissées en place, un seul undo ; anciens documents acceptés sans migration de schéma.
[hypothèse] Banc rouge : rebouchage du clic et C2 sur HEAD. Vert : 0 pixel devenu papier hors bloc manipulé, trous A/B conservés, aperçu fidèle, undo/redo et fichier natif identiques ; ajouter ordres égaux, anciens planchers, doux/grain, nœuds locaux et répétitions.
[hypothèse] Banc de coût : grande scène et ciel d’Aérographe avant/après répétitions ; temps pointeur→pixel <10 ms, pas de gros travail au relâché, mesure mémoire/ères/recuisson. Le headless ci-dessus ne valide pas ce ressenti.
[hypothèse] Geste exact : même calque, bleu ancien ; deux traits noirs A/B ; une morsure commune partielle ; vert récent. Tap sur le reste de A, glisser de 150 px sur le bleu puis de 150 px sur le vert ; refaire avec un lasso libre de 140 px.
[hypothèse] A voyage avec son trou, B reste identique, bleu/vert visibles dans le trou, aucune disparition pendant le glissement ; ⌘Z rend le geste précédent en un pas. Essayer ensuite avec un surligneur et un Aérographe.
[hypothèse] Ce geste tranche le choix d’empilement ; le scénario personnel de Reda reste à confirmer. P3 vient ensuite, sans qualifier P1/P2 de gomme définitivement attachée.
[mesuré] Sources inchangées, aucun commit ; Chrome et serveur refermés. [Scripts, captures, fichier natif et résultats](preuves/iteration-3-gomme/resultats.json), [comptages de pixels](preuves/iteration-3-gomme/pixels.json).

[mesuré] Complément ultérieur : le symptôme confirmé de Reda existe sans gomme, après déplacement/retour/désélection. [Le document 10](10-BUG-LASSO-REEL.md) le reproduit ; sa priorité et son diagnostic remplacent ceux de cette synthèse pour ce geste précis.
