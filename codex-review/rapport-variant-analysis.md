# Rapport de variant analysis — Endless Paper

## Métadonnées

- Date : 2 août 2026
- Dépôt : `/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper`
- Snapshot audité : `22007235c0306ce41214b0ef97e88da4ce88e8b4`
- Référence : `codex-review/rapport-review-code-complet.md`
- Skill : `variant-analysis:variant-analysis`
- Mode : revue statique strictement en lecture seule du code ; seule la rédaction de ce rapport a écrit dans le dépôt
- Exclusions : `node_modules/`, `dist/`, médias et binaires locaux ignorés, documents historiques sans lien avec le code actuel, contenu de `codex-review/` comme source de nouveaux matches
- Non exécuté : installation, build, serveur, navigateur, Playwright, scanner, réseau, benchmark ou test dynamique

## 1. Résumé exécutif

La passe a pris comme seeds les défauts déjà établis sur les sorties de gestes, la persistance asynchrone, les entrées non fiables et les budgets de frame. Elle a recherché leur cause racine, puis généralisé les motifs un élément à la fois. Les seeds du rapport initial ne sont pas recomptés.

**Résultat : 21 variantes nouvelles**, dont **7 high**, **12 medium** et **2 low**. Aucun finding critical n'est démontré en lecture seule.

Les trois familles dominantes sont :

1. des transactions UI ou gestes qui n'ont pas une sortie unique et idempotente ;
2. des opérations IndexedDB ou asynchrones réparties sur plusieurs commits sans journal, compensation ou identité de document ;
3. des budgets annoncés qui ne couvrent pas la préparation ou l'unité de travail indivisible.

Les blockers les plus sérieux sont la suppression IndexedDB pouvant se produire après un message d'échec, la destruction de la base avant la mise à jour du catalogue, l'abandon de transactions d'édition lors d'un remplacement de document, la transaction d'opacité incomplète, le tri hors budget de la file de montage et les coordonnées extrêmes admises par les repères/guides.

**Recommandation : no-go** pour une diffusion générale tant que VA-01 à VA-07 ne sont pas corrigés et couverts par des validations ciblées.

## 2. Causes racines et blockers high

### VA-01 — Une suppression annoncée impossible peut s'exécuter plus tard

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/galerie.ts:418`, `src/galerie.ts:426`, `src/galerie.ts:429`, `src/galerie.ts:437`, `src/galerie.ts:889`
- **Cause racine :** un état `blocked` ou un timeout est traité comme le résultat final d'une requête IndexedDB qui n'est pas annulée.
- **Preuve et chemin d'exécution :** une autre fenêtre conserve la base ouverte → `deleteDatabase()` émet `blocked` → `supprimerBase()` résout `{ok:false}` et l'UI annonce l'échec → la requête reste vivante → la fenêtre adverse ferme la base → la suppression aboutit, mais `onsuccess` est ignoré parce que `fini` vaut déjà `true`.
- **Impact concret :** destruction différée et silencieuse du document, puis entrée de catalogue pendante vers une base supprimée.
- **Correction proposée :** représenter `blocked` comme un état pending, attendre `success/error`, journaliser « suppression en attente » dans l'index et réconcilier à la complétion. Ne pas présenter un timeout comme une annulation.
- **Niveau de confiance :** très élevé.

### VA-02 — La base est détruite avant que son entrée de galerie soit retirée

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/galerie.ts:865`, `src/galerie.ts:889`, `src/galerie.ts:895`, `src/galerie.ts:898`
- **Cause racine :** la base du document et l'index de galerie sont deux bases distinctes sans protocole transactionnel inter-bases.
- **Preuve et chemin d'exécution :** `supprimerBase(e.base)` réussit irréversiblement → `ecrireIndex(...delete...)` échoue ou abort → le `catch` affiche « Suppression impossible » → la base est déjà perdue tandis que l'entrée reste visible.
- **Impact concret :** perte définitive du dessin avec catalogue mensonger ; une ouverture ultérieure peut recréer une base vide sous le même nom.
- **Correction proposée :** employer un protocole journalisé `ready → deleting → deleted`, supprimer la base après marquage, finaliser l'index puis réconcilier les opérations incomplètes au démarrage.
- **Niveau de confiance :** très élevé.

### VA-03 — Le remplacement de document accepte des transactions d'édition non finalisées

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/galerie.ts:682`, `src/main.ts:13394`, `src/main.ts:13443`, `src/main.ts:13611`, `src/main.ts:13795`, `src/texte.ts:551`, `src/texte.ts:1329`
- **Cause racine :** le prédicat partagé `gestureActive()` ne représente pas toutes les transactions de document, notamment une composition texte ou un ajustement ouvert.
- **Preuve et chemin d'exécution :** une composition ou un ajustement est ouvert → la galerie ou l'import `.encre` ne voit aucun geste actif → le remplacement est accepté → `viderDocument()` appelle `oublierTexte()` et ferme l'ajustement sans commit ni confirmation. Le gestionnaire texte en capture peut aussi consommer Échap pendant une bascule.
- **Impact concret :** perte silencieuse de texte saisi ou d'un ajustement non appliqué ; une mutation tardive peut viser un document en cours de fermeture.
- **Correction proposée :** introduire un verrou transactionnel document couvrant gestes, texte, ajustements et opérations asynchrones ; exiger commit, rollback ou confirmation explicite avant remplacement.
- **Niveau de confiance :** très élevé.

### VA-04 — L'opacité est modifiée en direct mais historisée sur une seule sortie

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/layerpanel.ts:235`, `src/layerpanel.ts:305`, `src/main.ts:2952`, `src/main.ts:11800`
- **Cause racine :** la mutation live et son commit historique/persistant sont séparés, sans objet transaction ni inclusion dans `gestureActive()`.
- **Preuve et chemin d'exécution :** `pointerdown` mémorise `opFrom` → `input` applique l'opacité immédiatement → Cmd-Z reste autorisé ou Échap masque le panneau → `change` ne se produit pas, ou commit ensuite avec un `opFrom` périmé.
- **Impact concret :** historique incohérent, undo restaurant la mauvaise valeur, ou état runtime non reflété dans la persistance et les tuiles.
- **Correction proposée :** transaction explicite `{owner, layerId, from, last}` incluse dans le verrou global, finalisée de manière idempotente sur `change`, `pointerup`, `pointercancel`, `lostpointercapture`, `blur`, Échap et fermeture du panneau.
- **Niveau de confiance :** élevé.

### VA-05 — La file de montage est retriée entièrement hors budget

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/main.ts:1902`, `src/main.ts:1940`, `src/main.ts:1950`, `src/main.ts:2010`
- **Cause racine :** le budget ne couvre que le drain ; la préparation et le tri global `O(Q log Q)` ont lieu avant la deadline.
- **Preuve et chemin d'exécution :** pan/zoom rapide entre zones disjointes → des milliers d'entrées sont ajoutées → le drain partiel laisse des epochs périmés → la frame suivante trie de nouveau l'union complète avant `processMountQueue()`.
- **Impact concret :** longues frames et blocages croissants sur grands documents, précisément dans le chemin censé étaler le montage.
- **Correction proposée :** purger les epochs périmés et rétablir `queued=false` avant ordonnancement ; utiliser une file à priorité ou fusionner uniquement le nouveau lot ; inclure préparation et tri dans la deadline et les métriques.
- **Niveau de confiance :** très élevé.

### VA-06 — Une pose de repère extrême peut déclencher un rebasage global

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/reperes.ts:142`, `src/reperes.ts:154`, `src/reperes.ts:183`, `src/reperes.ts:197`, `src/reperes.ts:356`, `src/main.ts:12519`, `src/main.ts:14944`
- **Cause racine :** les poses de caméra importées/persistées ne demandent que des nombres finis ; les invariants de domaine ne sont pas contrôlés au sink.
- **Preuve et chemin d'exécution :** un repère contient `x`, `y` ou `zoom` proche de `1e308` → `chargerReperes()` l'accepte → clic sur le repère → `allerA()` interpole cette pose → `camera.rebaseIfNeeded()` réécrit tous les traits.
- **Impact concret :** opération globale `O(nombre de traits)`, débordements numériques possibles et gel d'un document dense sur une interaction ordinaire.
- **Correction proposée :** centraliser `validerPoseCamera()` au chargement et dans `allerA()` avec domaine sûr pour `x/y`, zoom borné, angle normalisé et rejet explicite.
- **Niveau de confiance :** élevé.

### VA-07 — Un guide extrême peut produire une géométrie infinie

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/guides.ts:315`, `src/guides.ts:556`, `src/main.ts:10882`, `src/main.ts:10896`, `src/main.ts:10900`, `src/spatial.ts:105`
- **Cause racine :** une coordonnée finie est assimilée à une coordonnée valide ; les résultats affines et bboxes ne sont pas revalidés avant insertion spatiale.
- **Preuve et chemin d'exécution :** guide importé avec une ancre proche de `1e308` → `chargerGuides()` accepte → `isometriesMonde()` réfléchit le prochain trait → le calcul déborde vers `Infinity` → `addStroke()` produit une bbox non finie → `SpatialIndex` tente d'étendre sa racine.
- **Impact concret :** trait non fini persisté, racine spatiale `Infinity/NaN`, culling et requêtes ultérieures incohérents.
- **Correction proposée :** borner les ancres monde, vérifier chaque résultat affine et bbox avant `addStroke()`, refuser toute réplique non finie et durcir `SpatialIndex.insert()`.
- **Niveau de confiance :** élevé.

## 3. Findings medium

### VA-08 — Le passage à deux doigts n'annule que le dessin

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/nav.ts:621`, `src/main.ts:3268`, `src/main.ts:3339`, `src/main.ts:9963`, `src/main.ts:10464`
- **Preuve et chemin d'exécution :** premier doigt en gomme → second doigt active la navigation et appelle seulement `cancelStroke()` → `eraseScope` est remis à `null` mais `erasing` reste actif → le geste destructif survit avec une portée perdue ou recalculée.
- **Impact concret :** effacement, lasso, cutter ou déplacement poursuivi après un changement de modalité ; portée d'effacement silencieusement modifiée.
- **Correction proposée :** annuler transactionnellement le propriétaire de geste courant pour toutes les familles de `gestureActive()` ; ne jamais effacer `eraseScope` sans terminer `erasing`.
- **Niveau de confiance :** élevé.

### VA-09 — Le registre tactile survit au `blur`

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/nav.ts:214`, `src/nav.ts:621`, `src/nav.ts:792`, `src/nav.ts:874`, `src/nav.ts:908`
- **Preuve et chemin d'exécution :** touches enregistrées → perte de focus sans `pointerup/cancel` → le handler `blur` remet pan, glide, touches clavier, twist et scrub à zéro mais laisse la `Map` intacte → `capturesPointer()` lit encore `touches.size`.
- **Impact concret :** contacts fantômes, dessin bloqué ou faux geste à deux/trois doigts calculé depuis d'anciennes coordonnées.
- **Correction proposée :** vider `touches` sur `blur`, `pagehide` et perte de visibilité, avec remise à zéro des états tap/twist/scrub associés.
- **Niveau de confiance :** élevé.

### VA-10 — Le drag de ligne partagé n'a pas de sortie globale

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/rowdrag.ts:119`, `src/rowdrag.ts:150`, consommateurs `src/layerpanel.ts:420`, `src/reperes.ts:625`, `src/palette.ts:2529`
- **Preuve et chemin d'exécution :** drag commencé → Échap masque le panneau ou la fenêtre perd le focus → aucun `pointerup/cancel` local n'arrive → ghost et listeners restent actifs → un relâchement ultérieur peut déclencher `onDrop`.
- **Impact concret :** réorganisation inattendue d'un panneau caché et listeners/artefacts persistants.
- **Correction proposée :** exposer un `cancel()` idempotent, l'appeler sur fermeture, Échap, `blur`, `pagehide`, visibilité et `lostpointercapture`; une sortie anormale ne doit pas appeler `onDrop`.
- **Niveau de confiance :** élevé.

### VA-11 — `sidePointers` peut conserver un propriétaire périmé

- **Severity :** medium
- **Statut :** risque
- **Fichier:ligne :** `src/tools.ts:950`, `src/tools.ts:996`, `src/main.ts:11372`
- **Preuve et chemin d'exécution :** pointeur sidebar enregistré → `blur` sans événement terminal → identifiant conservé → réutilisation ultérieure du même `pointerId` → `stopPropagation()` peut intercepter un relâchement destiné au filet global.
- **Impact concret :** le mécanisme global peut ne pas terminer un geste canvas, aggravant les défauts de sortie anormale.
- **Correction proposée :** vider le registre sur `blur`, `pagehide` et perte de visibilité ; associer idéalement identité, provenance et génération plutôt que le seul `pointerId`.
- **Niveau de confiance :** moyen-élevé.

### VA-12 — Création et duplication peuvent laisser des états orphelins

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/galerie.ts:801`, `src/galerie.ts:807`, `src/galerie.ts:816`, `src/galerie.ts:842`, `src/galerie.ts:843`, `src/galerie.ts:846`
- **Preuve et chemin d'exécution :** duplication : copie de base réussie puis écriture d'index refusée → copie inaccessible ; création : entrée écrite puis bascule refusée puis compensation d'index refusée → entrée fantôme.
- **Impact concret :** bases complètes orphelines, entrées fantômes et quota durablement consommé.
- **Correction proposée :** états journalisés `creating/ready`, compensations attendues et observables, réconciliation au démarrage.
- **Niveau de confiance :** élevé.

### VA-13 — L'échec d'enregistrement du document courant est présenté comme un succès

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/galerie.ts:744`, `src/galerie.ts:751`, `src/galerie.ts:755`, `src/galerie.ts:760`
- **Preuve et chemin d'exécution :** ouverture de la nouvelle base réussie → écriture de `meta['courant']` échoue → seul `console.warn` est émis → toast « ouvert » et retour `true`.
- **Impact concret :** après rechargement, l'application rouvre l'ancien document malgré le succès affiché.
- **Correction proposée :** retourner un succès partiel explicite, avertir l'utilisateur et conserver une écriture pending/retry jusqu'au commit.
- **Niveau de confiance :** élevé.

### VA-14 — Une référence asynchrone périmée peut viser un autre document

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/reference.ts:205`, `src/reference.ts:219`, `src/reference.ts:225`, `src/reference.ts:360`, `src/main.ts:13431`
- **Preuve et chemin d'exécution :** import lancé dans A → `createImageBitmap` attend → bascule vers B et teardown → reprise de l'import → la référence de A est installée avec l'hôte et la caméra courants de B. Deux imports peuvent aussi se terminer dans l'ordre inverse.
- **Impact concret :** référence attachée au mauvais document ou choix récent écrasé par une requête ancienne.
- **Correction proposée :** capturer une révision de document et un numéro de requête ; à la reprise, ignorer et détruire la texture si l'un est périmé.
- **Niveau de confiance :** élevé.

### VA-15 — Un import de police tardif persiste dans le document courant à la complétion

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/texte.ts:351`, `src/texte.ts:355`, `src/texte.ts:387`, `src/texte.ts:388`, `src/main.ts:14573`
- **Preuve et chemin d'exécution :** import lancé dans A → attente des fontes embarquées et du fichier → bascule vers B → reprise → écriture dans le singleton `etat.policeCle` puis `persist.markTexte()` pour B. Les imports concurrents suivent l'ordre de complétion.
- **Impact concret :** préférence de police modifiée et sauvegardée dans le mauvais document.
- **Correction proposée :** séparer l'enregistrement global de la police de sa sélection par document ; persister uniquement si révision et requête restent courantes.
- **Niveau de confiance :** élevé.

### VA-16 — La passe d'ajustement peut parcourir tout un calque avant sa deadline

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/ajust.ts:2021`, `src/ajust.ts:2030`, `src/ajust.ts:2041`, `src/ajust.ts:2066`
- **Preuve et chemin d'exécution :** la boucle est bornée par `k < LOT`, mais `k` ne progresse que pour les traits visibles → un calque dense hors écran peut être parcouru intégralement sans relire le temps.
- **Impact concret :** une tranche présentée comme budgétée devient `O(nombre de traits du calque)` dans une frame.
- **Correction proposée :** borner aussi le nombre d'identifiants examinés, relire périodiquement la deadline et conserver le curseur exact pour la reprise.
- **Niveau de confiance :** très élevé.

### VA-17 — La Galerie matérialise des stores IndexedDB sans plafond

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/galerie.ts:189`, `src/galerie.ts:241`, `src/galerie.ts:273`, `src/galerie.ts:372`, `src/galerie.ts:657`, `src/persist.ts:225`
- **Preuve et chemin d'exécution :** démarrage → `docs.getAll()` → validation, tri et une carte DOM par entrée ; duplication → `strokes.getAll()` et collecte de toutes les métadonnées ; chargement → tous les traits sont accumulés puis triés.
- **Impact concret :** pic mémoire, tri synchrone et construction DOM massive sur index corrompu ou document légitimement très grand.
- **Correction proposée :** curseurs paginés, cardinalités maximales annoncées, galerie virtualisée et copie par lots avec refus/quarantaine au-delà du plafond.
- **Niveau de confiance :** élevé.

### VA-18 — Les vignettes IDB sont décodées sur la seule foi de `data:image/`

- **Severity :** medium
- **Statut :** risque
- **Fichier:ligne :** `src/galerie.ts:216`, `src/galerie.ts:220`, `src/galerie.ts:531`, `src/galerie.ts:533`
- **Preuve et chemin d'exécution :** valeur locale commençant par `data:image/` → validation acceptée sans plafond d'octets, sous-type ou dimensions → affectation directe à plusieurs `img.src` lors du rendu des cartes.
- **Impact concret :** une image énorme ou compressée pathologiquement peut multiplier les allocations et décodages à l'ouverture de la galerie ; le pic n'a pas été mesuré dynamiquement.
- **Correction proposée :** allowlist MIME, plafond de longueur encodée et de pixels, décodage séquentiel et régénération bornée des vignettes invalides.
- **Niveau de confiance :** élevé sur le chemin, moyen-élevé sur l'ampleur.

### VA-19 — Un diagnostic défensif peut lever sur une valeur IDB cyclique

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/guides.ts:410`, `src/guides.ts:412`, `src/texte.ts:518`, `src/texte.ts:520`, `src/main.ts:13770`
- **Preuve et chemin d'exécution :** IndexedDB restitue un graphe cyclique via structured clone → un champ invalide passe dans le diagnostic → `JSON.stringify(o[clef])` lève → pendant une bascule, l'exception peut arriver après `viderDocument()`.
- **Impact concret :** chargement interrompu avec document courant déjà démonté et message défensif jamais produit.
- **Correction proposée :** aperçu borné par type/profondeur dans un `try/catch`, longueur maximale et repli sûr ; ne jamais sérialiser directement une valeur hostile pour un diagnostic.
- **Niveau de confiance :** élevé.

## 4. Findings low

### VA-20 — Le long press « Solo » n'a pas de propriétaire

- **Severity :** low
- **Statut :** confirmé
- **Fichier:ligne :** `src/layerpanel.ts:682`, `src/layerpanel.ts:704`
- **Preuve et chemin d'exécution :** premier `pointerdown` arme un timer → second `pointerdown` écrase son handle → le premier timer n'est plus annulable → il peut se déclencher après `blur` ou fermeture du panneau.
- **Impact concret :** activation tardive et inattendue du mode Solo depuis un contact ancien.
- **Correction proposée :** stocker `soloOwner`, annuler le timer précédent avant armement et nettoyer sur toutes les sorties locales/globales.
- **Niveau de confiance :** élevé.

### VA-21 — La purge des tombstones n'a pas de promesse observable

- **Severity :** low
- **Statut :** confirmé
- **Fichier:ligne :** `src/persist.ts:245`, `src/persist.ts:248`
- **Preuve et chemin d'exécution :** `init()` termine sa transaction principale → démarre `tx2` et ses suppressions → résout immédiatement sans handler `complete`, `error` ou `abort`.
- **Impact concret :** tombstones conservés, croissance de la base et purge répétée ; aucune perte directe n'est démontrée.
- **Correction proposée :** purger dans le curseur de la transaction initiale ou attendre explicitement `tx2.complete` et rendre l'échec observable.
- **Niveau de confiance :** élevé.

## 5. Couverture et journal des patterns

Les recherches ont commencé par les signatures exactes des seeds, puis ont généralisé un élément à la fois. Une branche a été arrêtée dès que les faux positifs dépassaient 50 %, conformément au skill.

| Pattern ou famille | Matches | Vrais positifs | Faux positifs | Décision |
|---|---:|---:|---:|---|
| Hooks opacité `Live` / `Commit` | 6 | 6 | 0 | VA-04, dédupliqué en un défaut |
| `history.push(` | 35 | 2 | 33 | Arrêt, trop de faux positifs |
| Gestionnaires globaux `pointermove` | 13 | 1 | 12 | Arrêt |
| Handlers Échap | 10 | 2 | 8 | Arrêt |
| `setTimeout(` | 15 | 1 | 14 | Arrêt |
| Propriétaires explicites `*Pointer = -1` | 7 | 0 | 7 | Sept chemins correctement bornés |
| Registres ciblés `sidePointers` / `touches` | 2 | 2 | 0 | VA-09 et VA-11 |
| Transactions IndexedDB `readwrite` | 6 | 3 | 3 | Arrêt à 50 % de faux positifs |
| `await …Base(...)` | 3 | 3 | 0 | Chaînes inter-bases VA-01/02/12 |
| `indexedDB.deleteDatabase(...)` | 2 | 2 structurels | 0 | VA-01 ; un nettoyage vide non promu |
| Fonctions async portant fichier/octets | 8 | 3 | 5 | Arrêt à 62,5 % de faux positifs |
| Remplacements gardés uniquement par `gestureActive` | 2 | 2 | 0 | VA-03 |
| `.sort(` | 31 | 3 | 28 | Arrêt ; raffinement `mountQueue.sort` = 1/1 |
| Sinks image `createImageBitmap` / `img.src=` | 2 | 2 | 0 | Un seed M6, VA-18 nouveau |
| `.getAll()` IndexedDB | 2 | 2 | 0 | VA-17 |
| Appels caméra `hote…allerA()` | 5 | 4 | 1 | Trois connus, VA-06 nouveau |
| Validateurs guide `x/y → estNombre` | 2 | 2 | 0 | VA-07 |
| `URLSearchParams` | 6 | 2 | 4 | Arrêt |
| `JSON.stringify(o[clef])` | 2 | 2 | 0 | VA-19 |
| Boucle `curVisible` bornée par `k` | 1 | 1 | 0 | VA-16 |

## 6. Faux positifs, non-findings et déduplication

- Les seeds H1, H2, H3, H5, H6, H7, H9, M1, M2, M6 et M7 du rapport initial ne sont pas recomptés.
- Les transactions principales `ecrireIndex`, de copie cible et de lecture attendent bien `complete` et propagent leurs erreurs.
- Les helpers codec/compression portant des fichiers ou octets sont purs vis-à-vis du document.
- Les gestes de déplacement de sélection, transformation, picker palette, guides, régions, références, ajustements et Brush Studio possèdent globalement des chemins cohérents de commit/rollback ; les opérations de split sont historisées avant mutation.
- Les 28 tris écartés portent majoritairement sur des structures petites/bornées ou des commandes globales explicites.
- Les boucles de préchauffage du grain et de rejeu relisent correctement leur deadline.
- `?compact=1` est déjà couvert par M7 sur les hooks de benchmark exposés.
- Le `deleteDatabase` non observé de `src/galerie.ts:359` vise une base prouvée neuve et vide ; l'impact ne justifie pas un finding indépendant.
- L'état optimiste de vignette/date après refus d'index ne démontre pas une perte de contenu.

## 7. Limites de la preuve en lecture seule

- Les séquences exactes de livraison de `change`, `pointercancel`, `lostpointercapture`, `blur` et `visibilitychange` restent à confirmer par navigateur réel.
- Les pics mémoire des vignettes et stores non bornés n'ont pas été mesurés.
- Les durées p95/p99 du tri de `mountQueue`, de la passe d'ajustement et des rebasages n'ont pas été chronométrées sur matériel cible.
- Les échecs quota, `blocked`, abort et concurrence multi-onglets IndexedDB n'ont pas été injectés dynamiquement.
- Les corruptions locales cycliques et coordonnées extrêmes n'ont pas été chargées dans l'application.

Ces limites changent le niveau de preuve dynamique, pas l'existence des chemins statiques décrits.

## 8. Validation recommandée après correction

1. Tests déterministes de chaque transaction sur `pointerup`, `pointercancel`, `lostpointercapture`, `blur`, Échap, fermeture de panneau et second contact.
2. Banc IndexedDB multi-onglets avec `blocked`, quota, abort entre chaque phase, crash/reload et réconciliation du journal.
3. Tests de concurrence « import A → bascule B → résolution A » et deux imports résolus dans l'ordre inverse.
4. Fixtures locales avec nombres extrêmes, graphes cycliques, index massif, vignette surdimensionnée et document à très forte cardinalité.
5. Instrumentation p95/p99 couvrant préparation, tri et unité indivisible, avec budgets de 8,33 ms, 16,67 ms et pointeur→pixel inférieur à 10 ms.

## 9. Annexe — rapports individuels consolidés

### Piste gestes et sorties anormales

- 1 high, 4 medium, 1 low.
- Variantes retenues : VA-04, VA-08 à VA-11 et VA-20.
- Cause commune : mutation live et finalisation dissociées ; propriétaires et sorties répartis entre modules.

### Piste persistance et concurrence asynchrone

- 3 high, 4 medium, 1 low.
- Variantes retenues : VA-01 à VA-03, VA-12 à VA-15 et VA-21.
- Cause commune : opérations multi-commits sans journal/compensation et continuation async sans révision du document.

### Piste entrées, budgets et chemins chauds

- 3 high, 4 medium.
- Variantes retenues : VA-05 à VA-07 et VA-16 à VA-19.
- Cause commune : validité réduite à `Number.isFinite`, matérialisation globale et budgets qui omettent une partie du travail.
