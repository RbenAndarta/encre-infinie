# Revue complète du code — Endless Paper

## Métadonnées

- Date de la revue : 2 août 2026
- Dépôt : Endless Paper
- Snapshot effectivement audité : ee52a25
- HEAD au moment de l'archivage du rapport : 22007235c0306ce41214b0ef97e88da4ce88e8b4
- Écart connu : un commit postérieur à la revue, 2200723, n'est pas couvert par les conclusions ci-dessous
- Mode d'analyse : lecture seule
- Méthode : lead + trois reviewers indépendants
- Périmètre : tous les fichiers suivis au snapshot, priorité à src/, index.html, package.json, package-lock.json, tsconfig.json, vite.config.ts, CLAUDE.md et docs/
- Exclusions : node_modules/, dist/, médias et binaires locaux ignorés, documents historiques sans lien avec une affirmation du code actuel

> Les numéros de ligne de ce rapport se rapportent au snapshot ee52a25. Aucune correction décrite ici n'était considérée comme appliquée au moment de la revue.

## 1. Résumé exécutif

Verdict : **NO-GO en l'état du snapshot audité**.

La revue a couvert 116 fichiers suivis : 53 TypeScript, 49 Markdown, les fichiers HTML, JSON et de configuration, ainsi que les scripts suivis. Elle n'a exécuté aucun build, serveur, navigateur, scanner, téléchargement ou installation.

### Bilan consolidé

| Severity | Nombre |
|---|---:|
| critical | 0 |
| high | 15 |
| medium | 10 |
| low | 1 |

Les blockers principaux sont :

1. divergence possible entre le document visible, l'historique undo/redo et la persistance ;
2. sauvegardes IndexedDB acquittées avant le commit réel ;
3. mutations concurrentes pendant l'import et le changement de document ;
4. fichiers .encre et liens par hash insuffisamment bornés ;
5. chemins WebGL et gestes incompatibles avec les budgets 8,33 ms et 16,67 ms ;
6. croissance CPU/GPU non bornée sur les longues sessions ;
7. contrôles centraux inopérables au clavier ;
8. absence de tests automatisés démontrant les invariants annoncés.

## 2. Blockers critical/high

### H1 — Effacement conservé sans opération undo

- **severity :** high
- **statut :** confirmé
- **fichier:ligne :** [src/main.ts:4029](../src/main.ts#L4029), [src/main.ts:11157](../src/main.ts#L11157), [src/main.ts:11295](../src/main.ts#L11295)
- **Preuve et chemin d'exécution :** eraseAt() supprime immédiatement les traits et remplit eraseHits. Le pointerup normal pousse ensuite l'opération dans l'historique. Les sorties pointercancel, blur et relâchement extérieur passent par abortGestures(), qui désactive l'effacement sans pousser l'opération, restaurer les traits ni finaliser complètement l'état transactionnel.
- **Impact concret :** le dessin peut perdre des traits que undo ne sait plus restaurer ; document, historique et persistance divergent.
- **Correction proposée :** centraliser toutes les sorties de geste dans une transaction idempotente choisissant explicitement commit ou rollback, puis nettoyer eraseHits, owner et scope.
- **Niveau de confiance :** très élevé.

### H2 — Sauvegarde déclarée réussie avant commit IndexedDB

- **severity :** high
- **statut :** confirmé
- **fichier:ligne :** [src/persist.ts:389](../src/persist.ts#L389), [src/persist.ts:423](../src/persist.ts#L423), [src/persist.ts:463](../src/persist.ts#L463), [src/main.ts:13511](../src/main.ts#L13511)
- **Preuve et chemin d'exécution :** les ensembles dirty et les métadonnées sont nettoyés avant transaction.complete. flushNow() résout également sur error/abort. compact() ne renvoie pas de promesse observable, mais l'import annonce ensuite son succès.
- **Impact concret :** quota, fermeture, abort ou erreur IDB peuvent perdre des mutations déjà considérées comme sauvegardées, voire produire un hybride anciens traits / nouvelles métadonnées.
- **Correction proposée :** conserver un batch détaché jusqu'à complete, réinjecter le batch sur abort/error, rendre compact() atomique et awaitable et n'afficher le succès qu'après commit.
- **Niveau de confiance :** très élevé.

### H3 — Course entre import asynchrone et mutations du document

- **severity :** high
- **statut :** confirmé
- **fichier:ligne :** [src/main.ts:13380](../src/main.ts#L13380), [src/main.ts:13611](../src/main.ts#L13611), [src/main.ts:13637](../src/main.ts#L13637)
- **Preuve et chemin d'exécution :** un document est sérialisé avant un await, puis remplacé après celui-ci sans verrou global ni contrôle de révision. L'utilisateur peut dessiner, effacer ou lancer un geste pendant la compression ou la lecture ; viderDocument() ne termine pas explicitement tous les gestes.
- **Impact concret :** les mutations faites pendant l'attente peuvent disparaître et un geste commencé dans le document A peut terminer dans le document B.
- **Correction proposée :** verrou document/input couvrant toute l'opération, ou compteur de révision vérifié après chaque await, avec sortie transactionnelle des gestes avant remplacement.
- **Niveau de confiance :** très élevé.

### H4 — Le mode occupé de la galerie ne bloque pas les mutations globales

- **severity :** high
- **statut :** confirmé
- **fichier:ligne :** [src/galerie.ts:461](../src/galerie.ts#L461), [src/galerie.ts:722](../src/galerie.ts#L722), [src/main.ts:15262](../src/main.ts#L15262), [src/panneaux.ts:35](../src/panneaux.ts#L35)
- **Preuve et chemin d'exécution :** l'overlay bloque le pointeur, mais le gestionnaire clavier global continue d'exécuter undo, suppression et déplacements pendant les awaits de changement de document. closeGalerie() renvoie aussi une réussite apparente lorsqu'elle est occupée.
- **Impact concret :** mutations perdues pendant le switch, divergence mémoire/disque et empilement incohérent de panneaux.
- **Correction proposée :** verrou applicatif interrogé par tous les raccourcis et outils ; résultat de fermeture explicite absent / fermé / bloqué.
- **Niveau de confiance :** élevé.

### H5 — Décompression .encre sans budgets bornés

- **severity :** high
- **statut :** confirmé
- **fichier:ligne :** [src/main.ts:13678](../src/main.ts#L13678), [src/encre.ts:233](../src/encre.ts#L233), [src/encre.ts:368](../src/encre.ts#L368), [src/encre.ts:445](../src/encre.ts#L445)
- **Preuve et chemin d'exécution :** le fichier compressé et le flux décompressé sont matérialisés entièrement avant validation. Aucun plafond global n'est appliqué au ratio gzip, aux octets décompressés, au nombre de traits, points, calques, groupes, masques ou repères.
- **Impact concret :** un fichier local malveillant peut provoquer saturation mémoire, blocage du thread principal ou crash avant validation utile.
- **Correction proposée :** décompression streaming avec limites compressées/décompressées et ratio maximal, puis budgets structuraux stricts avant allocation.
- **Niveau de confiance :** très élevé.

### H6 — Validation sémantique incomplète du manifeste et des points

- **severity :** high
- **statut :** confirmé
- **fichier:ligne :** [src/encre.ts:349](../src/encre.ts#L349), [src/encre.ts:449](../src/encre.ts#L449), [src/main.ts:10765](../src/main.ts#L10765), [src/main.ts:13447](../src/main.ts#L13447)
- **Preuve et chemin d'exécution :** les buffers binaires de points ne sont pas totalement contrôlés pour NaN, Infinity, plages et cohérence. Plusieurs champs de brosse sont acceptés sur un simple typeof number. Ces données alimentent ensuite bbox, index spatial, tessellation et persistance.
- **Impact concret :** géométries empoisonnées, pathologies de rendu et document durablement corrompu.
- **Correction proposée :** validateur unique, total et versionné, exécuté sur un snapshot isolé avant la première mutation.
- **Niveau de confiance :** très élevé.

### H7 — Les liens par hash acceptent des caméras extrêmes

- **severity :** high
- **statut :** confirmé
- **fichier:ligne :** [src/reperes.ts:477](../src/reperes.ts#L477), [src/main.ts:14942](../src/main.ts#L14942), [src/main.ts:12519](../src/main.ts#L12519), [src/camera.ts:43](../src/camera.ts#L43)
- **Preuve et chemin d'exécution :** le hash exige seulement des nombres finis et un zoom positif. allerA() affecte directement les valeurs, contournant les bornes utilisées par d'autres chemins. Une position extrême déclenche ensuite le rebase de tous les traits.
- **Impact concret :** perte de précision, bornes infinies ou subnormales et réécriture persistante massive déclenchable par l'ouverture d'un lien.
- **Correction proposée :** validation centrale de la caméra avec domaine sûr, clamp ou rejet des hashes extrêmes et interdiction de persister un rebase dérivé d'un état invalide.
- **Niveau de confiance :** élevé.

### H8 — Les chunks historiques ne sont pas évincés

- **severity :** high
- **statut :** confirmé
- **fichier:ligne :** [src/chunkfield.ts:125](../src/chunkfield.ts#L125), [src/chunkfield.ts:249](../src/chunkfield.ts#L249), [src/chunkfield.ts:427](../src/chunkfield.ts#L427), [src/chunkfield.ts:893](../src/chunkfield.ts#L893)
- **Preuve et chemin d'exécution :** les chunks restent dans la map après avoir quitté la vue ; le layout parcourt les entrées historiques et ne fait que modifier leur visibilité. La destruction intervient essentiellement pour les chunks vides ou le calque complet.
- **Impact concret :** croissance CPU/GPU proportionnelle aux zones visitées et coût de culling par frame non borné.
- **Correction proposée :** LRU en octets, plafond GPU global, éviction des chunks invisibles propres et reconstruction différée depuis la source persistante.
- **Niveau de confiance :** très élevé.

### H9 — Rebase O(nombre de traits) exécuté dans le ticker

- **severity :** high
- **statut :** confirmé
- **fichier:ligne :** [src/main.ts:12519](../src/main.ts#L12519), [src/camera.ts:460](../src/camera.ts#L460)
- **Preuve et chemin d'exécution :** lorsque le seuil caméra est franchi, le ticker parcourt tous les traits, déplace origines, bbox et uniforms, marque chaque trait dirty, déplace les chunks et invalide les tuiles. Cette phase précède le début de certaines mesures de frame.
- **Impact concret :** gel brutal et rafale de persistance à 100 000 ou 1 000 000 de traits ; contradiction avec le rebase O(1) annoncé.
- **Correction proposée :** offset global de document appliqué à la caméra ou au shader et persisté comme métadonnée ; migration incrémentale uniquement si indispensable.
- **Niveau de confiance :** très élevé.

### H10 — Manipulation d'une grande sélection déjà mesurée hors budget

- **severity :** high
- **statut :** confirmé
- **fichier:ligne :** [src/main.ts:7918](../src/main.ts#L7918), [docs/passation-opus.md:167](../docs/passation-opus.md#L167)
- **Preuve et chemin d'exécution :** le début de déplacement tesselle les traits sélectionnés dans des meshes individuels, puis la fin retesselle. La documentation rapporte environ 52 ms au démarrage et 39 ms au relâchement pour 1 527 traits.
- **Impact concret :** latence perceptible et perte de frames au-delà des budgets 8,33 ms et 16,67 ms.
- **Correction proposée :** proxy agrégé pour le déplacement et commit final découpé en tâches bornées.
- **Niveau de confiance :** très élevé.

### H11 — Finalisation multiplicative jusqu'à environ 512 tessellations

- **severity :** high
- **statut :** risque
- **fichier:ligne :** [src/main.ts:1859](../src/main.ts#L1859), [src/main.ts:10988](../src/main.ts#L10988), [src/guides.ts:85](../src/guides.ts#L85), [src/layers.ts:285](../src/layers.ts#L285)
- **Preuve et chemin d'exécution :** une fin de trait peut produire 64 calques et huit répétitions radiales, chaque copie recréant ou transposant les points et passant par montage et tessellation.
- **Impact concret :** long stall synchrone au pointerup, surtout pour les traits longs. Le dépassement précis n'a pas été mesuré pendant cette revue.
- **Correction proposée :** tesseller une géométrie canonique partagée, appliquer les transformations par instance ou shader et différer le reste via une file bornée.
- **Niveau de confiance :** élevé sur la complexité, moyenne-élevée sur le coût matériel exact.

### H12 — Composition plein écran et budget VRAM non démontré

- **severity :** high
- **statut :** risque
- **fichier:ligne :** [src/main.ts:12782](../src/main.ts#L12782), [src/layers.ts:1312](../src/layers.ts#L1312), [src/tiles.ts:1](../src/tiles.ts#L1)
- **Preuve et chemin d'exécution :** la stack compose à chaque frame pertinente, avec render targets de calques, accumulateurs, clips, scratchs d'effets, pyramides de flou et jusqu'à 128 tuiles 512². Aucun plafond global ne réunit ces ressources et les chunks.
- **Impact concret :** sur Retina, avec de nombreux calques et effets, la consommation peut dépasser le budget documenté de 400 Mo et maintenir une charge GPU au repos.
- **Correction proposée :** cache dirty par calque et composite, skip des calques sans contenu visible, pool central de render targets et budget GPU global mesuré.
- **Niveau de confiance :** élevé sur l'architecture, moyen sur le seuil matériel exact.

### H13 — Lecture GPU synchrone dans pointerdown

- **severity :** high
- **statut :** risque
- **fichier:ligne :** [src/main.ts:2279](../src/main.ts#L2279), [src/main.ts:9945](../src/main.ts#L9945), [docs/tests-vague5.md:744](../docs/tests-vague5.md#L744)
- **Preuve et chemin d'exécution :** la pipette appelle renderer.extract.pixels, impliquant rerendu et readback synchrone depuis pointerdown. Les mesures SwiftShader historiques indiquent déjà 12 à 13 ms en médiane, avec des cas beaucoup plus longs.
- **Impact concret :** objectif pointeur vers pixel inférieur à 10 ms non garanti et stalls possibles en attente du GPU.
- **Correction proposée :** échantillonner une texture de composition déjà disponible ou utiliser une lecture asynchrone avec valeur précédente contrôlée.
- **Niveau de confiance :** élevé.

### H14 — Contrôles centraux non opérables au clavier

- **severity :** high
- **statut :** confirmé
- **fichier:ligne :** [src/tools.ts:866](../src/tools.ts#L866), [src/prefs.ts:629](../src/prefs.ts#L629), [index.html:3864](../index.html#L3864), [index.html:4056](../index.html#L4056)
- **Preuve et chemin d'exécution :** les outils principaux utilisent uniquement pointerdown. Le code des préférences indique explicitement que certains boutons ne s'activent pas au clavier ; tabs et groupes radio ARIA restent pilotés au pointeur sans Arrow, Home ou End.
- **Impact concret :** une personne utilisant clavier, switch control ou technologie d'assistance ne peut pas opérer une partie essentielle de l'application.
- **Correction proposée :** primitive d'activation partagée basée sur click, gestion clavier WAI-ARIA complète des tabs et radios, avec roving tabindex.
- **Niveau de confiance :** très élevé.

### H15 — Aucun filet automatisé démontrant les invariants

- **severity :** high
- **statut :** gap de validation
- **fichier:ligne :** [package.json:6](../package.json#L6), [docs/tests-vague10.md:264](../docs/tests-vague10.md#L264), [CLAUDE.md:347](../CLAUDE.md#L347)
- **Preuve et chemin d'exécution :** package.json ne contient que dev, build et preview. Aucun runner de tests, CI, lint, couverture ou E2E suivi n'a été trouvé. La documentation rapporte qu'une suppression de 1 737 lignes CSS a laissé le build vert.
- **Impact concret :** aucune preuve reproductible des invariants undo, persistance, import, sorties de geste, accessibilité ou budgets.
- **Correction proposée :** suite hermétique commitée et CI couvrant gestes, état, IDB, imports hostiles, accessibilité, CSS calculée et matrices de performance normal, dense et legacy.
- **Niveau de confiance :** très élevé.

## 3. Findings medium/low consolidés

### M1 — Échap ne termine pas dessin et effacement

- **severity :** medium
- **statut :** confirmé
- **fichier:ligne :** [src/main.ts:3302](../src/main.ts#L3302), [src/main.ts:7696](../src/main.ts#L7696), [src/main.ts:15538](../src/main.ts#L15538)
- **Preuve et chemin d'exécution :** le gestionnaire Échap ferme lasso, coupe et sélection, mais clearSelection() ne traite ni dessin ni effacement.
- **Impact concret :** contradiction avec la sortie universelle annoncée ; geste ou ownership pouvant rester actif si la release est perdue.
- **Correction proposée :** faire passer Échap par la primitive transactionnelle commune à tous les gestes.
- **Niveau de confiance :** très élevé.

### M2 — Les budgets différés ne couvrent pas toutes les unités de travail

- **severity :** medium
- **statut :** confirmé
- **fichier:ligne :** [src/chunkfield.ts:504](../src/chunkfield.ts#L504), [src/tiles.ts:1](../src/tiles.ts#L1), [src/main.ts:12451](../src/main.ts#L12451)
- **Preuve et chemin d'exécution :** pickRebake() peut scanner et trier toutes les entrées avant de consulter la deadline. Une tâche tile indivisible peut précéder le contrôle temporel. La métrique autres n'est jamais alimentée et le rebase échappe à certaines mesures.
- **Impact concret :** un budget nominal de 2,5 ou 3 ms peut être dépassé sans apparaître dans la télémétrie.
- **Correction proposée :** cursors incrémentaux jusque dans la préparation des jobs, deadline à chaque sous-étape et mesures p50, p95 et p99 couvrant toute la frame.
- **Niveau de confiance :** élevé.

### M3 — Aperçus de gestes à croissance quadratique

- **severity :** medium
- **statut :** risque
- **fichier:ligne :** [src/main.ts:10620](../src/main.ts#L10620), [src/ajust.ts:2987](../src/ajust.ts#L2987), [src/layers.ts:1051](../src/layers.ts#L1051)
- **Preuve et chemin d'exécution :** lasso et cutter redessinent la polyligne complète à chaque mouvement. Le masque vivant clone les traits et tableaux de points à chaque point accepté.
- **Impact concret :** allocations et travail cumulés O(n²) sur les gestes longs.
- **Correction proposée :** ingestion incrémentale, dirty flag et rendu une fois par ticker ; buffers append-only pour les masques.
- **Niveau de confiance :** élevé sur la complexité.

### M4 — L'index spatial ne compacte pas ses branches vides

- **severity :** medium
- **statut :** confirmé
- **fichier:ligne :** [src/spatial.ts:105](../src/spatial.ts#L105), [src/spatial.ts:158](../src/spatial.ts#L158)
- **Preuve et chemin d'exécution :** remove() retire l'identifiant, mais aucun pruning des parents ni réduction de racine n'apparaît.
- **Impact concret :** mémoire et parcours conservent l'historique spatial des longues sessions d'ajout et suppression.
- **Correction proposée :** compte d'occupation, prune ascendant et rebuild lorsque le ratio nœuds vides sur actifs dépasse un seuil.
- **Niveau de confiance :** élevé.

### M5 — Données locales appliquées avec une confiance excessive

- **severity :** medium
- **statut :** confirmé
- **fichier:ligne :** [src/persist.ts:228](../src/persist.ts#L228), [src/main.ts:13730](../src/main.ts#L13730), [src/galerie.ts:189](../src/galerie.ts#L189), [src/galerie.ts:347](../src/galerie.ts#L347)
- **Preuve et chemin d'exécution :** les valeurs IDB sont principalement castées puis appliquées. Le nom de base référencé par l'index de galerie accepte toute chaîne non vide, y compris pour ouverture, copie et suppression.
- **Impact concret :** base ancienne ou corrompue pouvant casser un switch à mi-chemin ; index local altéré pouvant cibler une autre base IndexedDB après confirmation.
- **Correction proposée :** réutiliser le validateur .encre, préparer un snapshot hors état actif et restreindre strictement les identifiants de bases gérées.
- **Niveau de confiance :** élevé.

### M6 — Images et fontes décodées avant plafonds suffisants

- **severity :** medium
- **statut :** confirmé
- **fichier:ligne :** [src/reference.ts:185](../src/reference.ts#L185), [src/texte.ts:351](../src/texte.ts#L351), [src/police.ts:1](../src/police.ts#L1)
- **Preuve et chemin d'exécution :** createImageBitmap() intervient avant le redimensionnement et sans limite fichier ou pixels fiable. Les fontes sont chargées entièrement ; les budgets internes ne bornent pas complètement points, contours et total de session.
- **Impact concret :** pics mémoire, parsing excessif et exceptions tardives sur entrées locales hostiles.
- **Correction proposée :** limites d'octets et dimensions avant décodage, formats autorisés, resize au décodage, budgets globaux fontes, glyphes et contours.
- **Niveau de confiance :** élevé.

### M7 — Surfaces de test exposées sans garde de production

- **severity :** medium
- **statut :** confirmé
- **fichier:ligne :** [src/main.ts:11501](../src/main.ts#L11501), [src/main.ts:15680](../src/main.ts#L15680)
- **Preuve et chemin d'exécution :** window.__encre expose des références et opérations mutables, export base64, galerie et sabotage. Le paramètre seed peut générer massivement des données synchrones et désactive la persistance.
- **Impact concret :** code same-origin injecté ou console pouvant exfiltrer ou corrompre les données locales ; URL de benchmark pouvant provoquer un déni de service local.
- **Correction proposée :** compiler ces surfaces uniquement sous import.meta.env.DEV ou dans une entrée de diagnostic séparée.
- **Niveau de confiance :** élevé.

### M8 — Focus modal et zoom utilisateur incomplets

- **severity :** medium
- **statut :** confirmé
- **fichier:ligne :** [index.html:4](../index.html#L4), [index.html:4851](../index.html#L4851), [src/aide.ts:23](../src/aide.ts#L23), [src/brushstudio.ts:295](../src/brushstudio.ts#L295)
- **Preuve et chemin d'exécution :** les dialogues ARIA ne placent, piègent ni restaurent le focus et ne rendent pas le fond inert. La viewport interdit le zoom navigateur et la racine force une taille calculée autour de 16 px.
- **Impact concret :** navigation clavier et lecteur d'écran désorientée, agrandissement insuffisant pour basse vision.
- **Correction proposée :** cycle modal complet — focus initial, trap, inert et restauration — et suppression des restrictions maximum-scale et user-scalable.
- **Niveau de confiance :** très élevé.

### M9 — Échec de boot susceptible de laisser une page vide

- **severity :** medium
- **statut :** risque
- **fichier:ligne :** [src/main.ts:418](../src/main.ts#L418)
- **Preuve et chemin d'exécution :** l'initialisation WebGL est un await top-level sans écran d'erreur ou fallback explicite ; aucun traitement global de perte de contexte n'a été trouvé.
- **Impact concret :** navigateur ou GPU incompatible pouvant produire une application blanche sans diagnostic utilisateur.
- **Correction proposée :** boundary de boot avec écran d'erreur actionnable, diagnostic de capacité et politique de récupération du contexte.
- **Niveau de confiance :** moyenne-élevée ; déclenchement non testé.

### M10 — Validation d'hôte insuffisante dans le collecteur Python

- **severity :** medium
- **statut :** risque
- **fichier:ligne :** [scripts/collect_procreate_handbook_images.py:21](../scripts/collect_procreate_handbook_images.py#L21), [scripts/collect_procreate_handbook_images.py:32](../scripts/collect_procreate_handbook_images.py#L32)
- **Preuve et chemin d'exécution :** contrôle d'hôte par sous-chaîne et téléchargement sans plafond strict. Le chemin exige l'exécution manuelle du script et une source distante compromise.
- **Impact concret :** téléchargement inattendu ou épuisement disque ou mémoire dans l'environnement développeur ; pas d'exposition directe du runtime.
- **Correction proposée :** parser l'URL, vérifier hostname et schéma exacts, refuser les redirections hors allowlist et limiter taille et temps.
- **Niveau de confiance :** moyenne-élevée.

### L1 — Politique CSP non démontrée dans le dépôt

- **severity :** low
- **statut :** gap de validation
- **fichier:ligne :** [index.html:3613](../index.html#L3613), [vite.config.ts:1](../vite.config.ts#L1)
- **Preuve et chemin d'exécution :** scripts inline présents et aucun header de déploiement CSP suivi dans le dépôt.
- **Impact concret :** la protection finale dépend d'une configuration externe non auditable ici.
- **Correction proposée :** CSP de production avec nonce ou hash et headers versionnés dans la configuration de déploiement.
- **Niveau de confiance :** élevé sur l'absence locale, faible sur la configuration réelle d'hébergement.

## 4. Couverture réellement démontrée

L'inventaire a couvert tous les fichiers suivis au snapshot. L'analyse sémantique détaillée a porté sur :

- src/ et ses chemins d'initialisation, gestes, état, rendu, import/export et persistance ;
- index.html, package.json, package-lock.json, tsconfig.json et vite.config.ts ;
- CLAUDE.md, le protocole de modification, les leçons d'erreurs et le parcours gate ;
- les scripts suivis ayant une incidence sur la sécurité ou la production ;
- les documents historiques uniquement lorsqu'ils soutenaient ou contredisaient une affirmation actuelle.

### Constats positifs

- aucun TDZ confirmé dans la séquence tools.install() vers clearSelection() ;
- les pointeurs étrangers sont généralement filtrés par ownership ;
- les chemins nominaux transform, split, join, arrange, group et effects utilisent des snapshots ou batches cohérents ;
- le pinceau nominal utilise les événements coalescés, limite le trait vivant à une tessellation par ticker et partage la géométrie vivante pour la symétrie ;
- aucun innerHTML, eval, new Function, script tiers, analytics ou endpoint d'export distant trouvé ;
- sorties SVG/PDF échappées et aucun secret manifeste repéré ;
- lockfile v3 avec URLs HTTPS et intégrités ; aucun lifecycle script racine ;
- l'application est effectivement majoritairement locale dans le code audité.

### Concordance documentation/code

| Affirmation | Code observé | Verdict |
|---|---|---|
| Chunks limités au visible et à la marge, mémoire bornée | Chunks historiques conservés et parcourus | Contredit |
| Rebase O(1) | Parcours et modification de tous les traits | Contredit |
| Échap comme sortie universelle | Dessin et effacement non terminés | Contredit |
| Gate d'accessibilité | Contrôles pointer-only et focus modal absent | Non démontré |
| Gate globale reproductible | Parcours principalement manuel, pas de runner suivi | Non démontré |
| Application locale sans télémétrie | Aucun flux sortant applicatif trouvé | Confirmé |

Le parcours documente également sept états sans sortie ou reset complet, notamment la suppression de palette, QuickShape, la fonte importée et le masque d'effet validé. Ils restent une dette produit documentée et n'ont pas tous été reclassés comme défauts techniques distincts.

## 5. Angles non vérifiables en lecture seule

Cette revue n'a pas démontré :

- le pointeur vers pixel réel sur Safari, Chrome et matériel Apple ;
- les temps GPU, la VRAM réelle et les pertes de contexte WebGL ;
- les comportements tactiles, Pencil, Wacom, pointercancel matériel et multitouch ;
- les transactions IndexedDB sous quota, crash, suspension ou fermeture d'onglet ;
- le comportement de fichiers hostiles par fuzzing ;
- le focus réel VoiceOver ou NVDA et les annonces lecteur d'écran ;
- les headers CSP réellement servis en production ;
- les vulnérabilités courantes des dépendances, aucun réseau ou scanner n'ayant été utilisé ;
- la réussite du typecheck et du build au snapshot.

## 6. Recommandation

**NO-GO** pour une diffusion considérée fiable du snapshot audité.

Conditions minimales avant réévaluation :

1. corriger H1 à H4 afin que chaque geste, sauvegarde et changement de document soit transactionnel ;
2. traiter H5 à H7 avant d'accepter fichiers et liens partagés comme entrées non fiables ;
3. résoudre H8 à H10 et borner H11 à H13 avec des mesures p95 et p99 sur matériel cible ;
4. rendre les contrôles centraux utilisables au clavier ;
5. ajouter une suite automatisée couvrant état, persistance, sorties anormales, imports, accessibilité et budgets ;
6. relancer une revue du HEAD courant et un audit dynamique contrôlé.

## 7. Annexe des rapports individuels

### T1 — Architecture, correction et invariants d'état

Verdict individuel : **NO-GO** — 4 high, 1 medium.

- T1-01 vers H1 : effacement perdu par l'historique sur sortie anormale.
- T1-02 vers H2 : transaction IndexedDB acquittée avant commit.
- T1-03 vers H3 : import sans verrou ou révision.
- T1-04 vers H4 : galerie occupée sans verrou applicatif.
- T1-05 vers M1 : Échap incomplet.

### T2 — Performance, WebGL et chemin chaud

Verdict individuel : **NO-GO** — 7 high, 5 medium avant consolidation.

- T2-01 vers H8 : chunks sans éviction.
- T2-02 vers H9 : rebase global dans le ticker.
- T2-03 vers H11 : explosion multiplicative à la finalisation.
- T2-04 vers H10 : grandes sélections hors budget.
- T2-05 et T2-06 vers H12 : composition et mémoire GPU.
- T2-07 vers H13 : readback pipette synchrone.
- T2-08, T2-09 et T2-10 vers M2 : budgets différés et instrumentation.
- T2-11 vers M4 : quadtree non compacté.
- T2-12 vers M3 : lasso et cutter quadratiques.

Conformité partielle au hot-path guard : bonne ingestion du pinceau nominal, mais non-conformité sur finalisation, pipette/readback, previews longues et scans globaux.

### T3 — Sécurité, données et robustesse

Verdict individuel : **NO-GO** — 4 high, 6 medium, 1 low avant déduplication.

- T3-01 vers H2 : persistance non atomique, dédupliquée avec T1.
- T3-02 vers H5 : absence de budgets .encre.
- T3-03 vers H6 : validation sémantique insuffisante.
- T3-04 vers H7 : caméra extrême par hash.
- T3-05 et T3-06 vers M5 : données IDB et noms de bases.
- T3-07 et T3-08 vers M6 : images et fontes.
- T3-09 vers M7 : hooks de test en production.
- T3-10 vers M10 : collecteur Python.
- T3-11 vers L1 : CSP non démontrée.

### Lead — testabilité, accessibilité et UX

- H14 : commandes centrales non opérables au clavier.
- H15 : absence de tests et CI reproductibles.
- M8 : focus modal et zoom.
- M9 : résilience du boot.
- Recoupement des affirmations documentaires et déduplication des trois rapports.

## 8. Prochaine passe de revue recommandée

### Choix prioritaire : variant-analysis:variant-analysis

La revue initiale a déjà établi plusieurs patterns racines confirmés. Le meilleur gain marginal vient donc d'une recherche systématique de variantes, plutôt que d'une seconde revue généraliste.

Seeds recommandés :

1. mutations immédiates dont le commit historique dépend uniquement du pointerup ;
2. état dirty nettoyé avant confirmation d'une transaction asynchrone ;
3. mutation du document avant ou après await sans verrou de révision ;
4. parseurs validant la forme sans borner tailles, cardinalités et valeurs numériques ;
5. chemins annoncés comme budgétés mais exécutant une préparation indivisible avant la deadline ;
6. instrumentation commençant après une phase coûteuse.

Contraintes à conserver pour cette passe :

- lecture seule ;
- ripgrep, lecture et glob uniquement ;
- aucun Semgrep, CodeQL ou scanner tant que la création d'artefacts reste interdite ;
- chaque variante doit être reliée à un seed, triée vrai positif ou faux positif et accompagnée d'un chemin d'exécution.

### Passes complémentaires

- sharp-edges:sharp-edges pour les APIs de geste, persistance, import et panneaux dont l'usage normal permet des états incohérents ;
- insecure-defaults:insecure-defaults pour window.__encre, seed, fallback WebGL et paramètres de production ;
- audit-context-building:audit-context-building uniquement si une cartographie ligne par ligne d'un sous-système précis est souhaitée ; ce skill construit le contexte mais ne produit pas de findings ;
- static-analysis:semgrep ou static-analysis:codeql seulement dans une phase distincte autorisant leurs bases, caches ou artefacts.

## 9. Commande/prompt conseillé pour la prochaine revue

> Utilise le skill variant-analysis:variant-analysis strictement en lecture seule sur tout le dépôt. Pars des findings H1, H2, H3, H5, H6, H9 et M2 du fichier codex-review/rapport-review-code-complet.md. Pour chaque seed, établis le pattern racine, commence par une recherche exacte, généralise un élément à la fois avec rg, examine toutes les correspondances et classe chaque résultat en vrai positif, faux positif ou non vérifiable. N'utilise aucun scanner, build, serveur, navigateur, réseau ni fichier temporaire. Ne modifie et ne crée aucun fichier. Retourne uniquement les nouvelles variantes dédupliquées avec severity, statut, fichier:ligne, preuve, chemin d'exécution, impact, correction proposée et confiance.
