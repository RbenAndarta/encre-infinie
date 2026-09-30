# Pot de peinture — T0 : vérifications au code

> 30/09/2026, tranche T0 de `docs/remplissage/spec.md` § 4. Base : `vague10-theme` à d2956ca (rédigée sur 49d184a, lignes recalées). Lecture seule du
> code, plus un script de LECTURE des deux documents de l'atelier (`.atelier/atelier-seance-1.encre`,
> `.atelier/seance-1/atelier-seance-1-final.encre`, hors dépôt) — aucun banc joué, aucun navigateur. Les
> numéros de ligne valent pour d2956ca ; les noms de fonction font foi ensuite. Les corrections de FAIT sont
> reportées dans la spec (§ 7 ci-dessous) ; les décisions restent aux tranches et à Reda.

## 1. Ordre de dessin et partage du depth entre les champs de nœuds d'un même calque

**Ce que dit le code.**

- La racine d'un calque est `[champ du nœud 0, meshes]` (`layers.ts` ~2444-2448) ; la gomme vive et les
  bandes de gomme en glissement sont insérées à l'index 0 (`:1311`, `:1395`), le ruban vif à la fin.
- Un champ de nœud `nd ≠ 0` est créé à la demande et inséré **juste après le champ racine**
  (`fieldFor`, `layers.ts:1343`) : les champs de nœuds se dessinent donc dans l'ordre INVERSE de leur création
  (le plus récent juste après la racine), puis les meshes (loupes, verrou d'épaisseur, glissement ; `zIndex = order`).
- Dans un champ, `layer.sortableChildren` (`chunkfield.ts:186`) : la bande de gomme (`ERASE_Z = −2³⁰`), puis
  les cellules opaques, puis le flux translucide (`STREAM_Z = 2³⁰`).
- Tout le calque est rendu dans UNE cible (`msaaRT`, `clear: true`, `layers.ts:1713`) : les champs de tous les
  nœuds d'un calque PARTAGENT son tampon de profondeur, remis à neuf à chaque calque. La profondeur d'un trait
  est `Chunk.depthFor(order) = 1 − (order + 1)·8e-7` (`chunks.ts:392`), `order` étant GLOBAL au document.

**Ce que ça veut dire pour un aplat du cas 2 (§ 3.2, même calque).**

1. **Encre opaque d'un autre nœud du même calque** : la profondeur tranche par `order` quel que soit le champ.
   L'aplat PEUT passer sous l'encre d'un autre nœud — la condition de la spec (« l'encre du bord est dans le MÊME
   champ de chunks ») est trop stricte : c'est le même CALQUE qui compte. Le refus « profondeurs mêlées »
   (§ 1.9) n'est pas exigé par le rendu ; il ne l'est pas non plus par le masque (chaque objet y est projeté
   par l'affine de SON nœud). À garder seulement si T9 le justifie autrement.
2. **Gomme pixel** : une bande n'agit que sur ce qui est dessiné APRÈS elle. Les bandes du champ racine mordent
   tous les champs de nœuds ; celles d'un champ de nœud ne mordent ni la racine ni les nœuds dessinés avant —
   d'où les « bandes sœurs posées dans chaque nœud ancêtre mordu » (leçon n°162, `poserBandeSoeur`). Pour que
   ce mécanisme couvre les aplats, `planifierGomme` doit savoir qu'une bande MORD un aplat (lecteur de
   `.points`, § 3 ci-dessous) — T2/T3.
3. **Encre TRANSLUCIDE en bordure** : deux rendus différents selon le champ.
   - encre dans le même champ que l'aplat, ou un champ dessiné APRÈS : le flux passe après les cellules
     opaques, l'encre GLACE par-dessus l'aplat — la ligne bicolore de R5 ;
   - encre dans un champ dessiné AVANT (ex. la racine, l'aplat étant né dans un nœud) : le translucide a écrit
     sa profondeur, l'aplat (plus ancien) est REJETÉ dessous — la ligne se voit sur le papier et l'aplat semble
     s'arrêter au bord de l'encre.
   Les deux sont stables au zoom (la profondeur ne dépend pas de l'échelle), mais la même situation rend deux
   images. À trancher avec Q9, à mesurer en T3.
4. **Chemin DIRECT** (un seul calque neutre, sans gomme ni Alpha Lock) : la leçon n°52 a mesuré que la gomme,
   qui ne vit QUE de la profondeur, n'y fait rien (« le backbuffer n'offre pas ce tampon »). Si c'est vrai de
   toute profondeur, l'ordre opaque y est l'ordre de dessin des cellules (`zIndex` = le plus grand `order` de
   l'entrée, `chunkfield.ts:390-391`), et un aplat plus ancien rangé dans une cellule dessinée après son encre la
   RECOUVRIRAIT. Non vérifié ici (lecture seule). T3 doit soit déclarer l'exigence de l'aplat comme la gomme la
   déclare (`notifyEraseContent` → composite, `layers.ts:980`), soit mesurer l'ordre en direct. Jamais supposé.

## 2. Les créneaux d'ordre réels

**Au code.** Aucune écriture d'`order` ne crée de fraction aujourd'hui :

- DÉCOUPE : `allocateSplitOrders` rend l'`order` du PARENT, N fois (`order.ts:129`, appel `main.ts:7632`) — les
  morceaux partagent l'ordre (leçon n°61), aucun ε n'est consommé ;
- ARRANGE : permutation des VALEURS existantes du calque (`unitesDuCalque`/`appliquerOrdres`, `main.ts:13498`
  et `:13572`), rien de neuf ;
- création : compteur de document entier (`addStroke`, `main.ts:19169`) ; `orderOverride` ne sert qu'à la
  restauration ; `compacterOrdres` renumérote les valeurs distinctes en ENTIERS au chargement.

**Mesuré sur l'atelier** (script de lecture, `scratchpad/impl-colordrop/creneaux.mjs`) :

| document | traits | calques | `order` fractionnaires | écarts consécutifs d'un calque = 1 | > 4 | < 1 | traits à `order` partagé | gommes |
|---|---|---|---|---|---|---|---|---|
| séance 1 (premier jet) | 1 995 | 12 | 0 | 1 978 / 1 983 | 5 | 0 | 0 | 7 |
| séance 1 (final) | 24 596 | 25 | 0 | 24 528 / 24 547 | 19 | 0 | 33 (≤ 8 par valeur) | 37 |

**Conséquences.**

- **La forme écrite de R1 tombe** : il n'y a pas de « découpes à ε » qui raréfieraient les créneaux ; entre deux
  traits consécutifs d'un calque, l'écart est UN entier.
- **Mais R1 reste OUVERT sur le créneau vide, et ce document ne le mesure pas.** Le créneau est vide quand une
  gomme qui RECOUVRE la zone est PLUS RÉCENTE qu'une encre du bord (encre, puis gomme) — le flux le plus banal
  qui soit : encrer, nettoyer un débord dans la zone, remplir. Ce qui est mesuré ici se réduit à « 37 gommes
  sur 24 596 traits », sur un document peint par AUTOMATE (l'atelier), donc peu représentatif du geste de Reda ;
  une première version de cette page comptait l'événement CONTRAIRE (une gomme suivie d'une encre) et en
  concluait à tort que la parade des deux morceaux resterait l'exception (garde du 30/09). La vraie mesure est
  GÉOMÉTRIQUE et appartient à T4 : pour une zone posée, la gomme ∩ zone et son `order` face aux encres du bord.
- **Le « ≥ 0,15 d'écart » de § 3.2 est trop court.** 0,15 unité = 0,15 × 8e-7 / 2 = 6e-8 après la
  transformation de viewport, soit **1,0 quantum D24** — la leçon n°42 exige ≥ 4 quanta (la collision
  aléatoire y était à 0,84 quantum). Un écart d'une unité en vaut 6,7 ; le MILIEU d'un intervalle unité (x,5)
  en laisse **3,35 de chaque côté** — le mieux possible sans renumérotation, sous la cible de 4 : à mesurer en T3
  avec le protocole de la leçon n°42 (24 croix d'`order` voisins).
- **Un second risque : l'EMPILEMENT d'aplats sous une même encre** : deux aplats qui se RECOUVRENT (§ 1.8
  « un nouvel aplat remplit la sous-zone » d'un ancien) doivent être ordonnés entre eux ET sous l'encre ; dans
  un seul intervalle unité, le second tomberait à x,75 (1,7 quantum). Deux aplats de zones VOISINES, eux, se
  touchent à la médiane sans se recouvrir et peuvent partager un créneau. Politique à écrire en T4 (choisir un
  autre intervalle du créneau `]max gommes ; min encres[` quand il en contient plusieurs — combien, en usage
  réel, n'est pas mesuré —, ou renuméroter localement comme Arrange).

## 3. Les lecteurs de `.points` — inventaire exact

`grep '\.points\b'` sur `src/` (hors `src/remplissage/`, ajouté par ce diff) : **155 occurrences** (main.ts 110, transverse.ts 9, ajust.ts 9, api/commandes/
dessin.ts 7, api/commandes/document.ts 5, encre.ts 4, debug.ts 3, tessellate.ts 3, tiles.ts 1, predict.ts 1,
pressure.ts 1, texte.ts 1, tilt.ts 1). **Toutes ne lisent pas un trait** — la spec en comptait « ~145 »,
« 9 dans ajust.ts » : ces 9-là sont les PRÉRÉGLAGES DU DÉGRADÉ (`normaliserDegrade(…).points`), pas des traits.

**Ne lisent PAS `StrokeRec.points` (rien à faire en T2)** : ajust.ts (9, préréglages de la Gradient Map) ;
debug.ts:218-245 (3, compteur de points/s) ; transverse.ts:2421 `largeurHorsEmbouts` (un `RubanTransverse`) et
2624-2679 `transverse2SelfTest` (8, rubans) ; main.ts:7637 `splitStroke` (`piece.points`), 8962 (survivants de
la gomme), 9927 `decoupeUtile`, 10406 `morceauxUtiles`, 12680 `runsVersIntervalles`, 14293-14296
`beginPreviewSplit`, 14381 aperçu de découpe (des `ClipRun`/`SplitPiece`), 16796 et 16929-16952 (sortie de
`simplifyBaked`), 20550 (semis), 22567-22635 `rechargerZone` (QuickShape), 25021 texte, 25354 (`plan.points`, un
nombre), 26679 `poserTrait` (entrée de la façade), 28454 `transverseOracle` ; api/commandes/dessin.ts:432, 666,
668, 679, 1094, 1342, 1344 (entrées de l'API) ; 8 commentaires (main.ts:1584, 1599, 1719, 24964 ; predict.ts:50 ;
pressure.ts:35 ; texte.ts:27 ; tessellate.ts:983, 1394, 1410 ; tilt.ts:42).

**Lisent `StrokeRec.points` — et ce que chacun devra faire d'un aplat** (T2 les rend visibles au compilateur ;
« → » = décision proposée) :

| Famille | Sites (fichier:ligne, fonction) | Un aplat… |
|---|---|---|
| Rendu | main.ts:1230 (rappel de recuisson du `LayerStack`), 1734 `geoEcran`, 1774 `geoArete`, 3357 `mountStroke`, 23242 `rejeuMonter` ; tiles.ts:1182 `appendStroke` | → triangulation EN CACHE par `id` (§ 3.3), clip au visible sous loupe, triangles à l'échelle de la tuile ; `geoArete` : clip du polygone au demi-plan ou refus nommé |
| Glissement | main.ts:14989, 15012 `beginSelectionDrag`, 15048 `endSelectionDrag`, 14445 `restorePreviewParent` | → mesh individuel de sa triangulation (discipline `dragging`, sans fondu, n°47) ; `restorePreviewParent` inatteignable (aplat jamais découpé en V1) mais doit brancher |
| Pioche | main.ts:9026 `strokeHitAt` ; 9080 `projeterSurTrait` | → point dans le polygone (pair-impair) ; accrochage à la ligne centrale : ignoré |
| Gomme | main.ts:8648, 8679 `planifierGomme` | → test bande ∩ polygone (pour poser les bandes sœurs, § 1.2) ; gomme destructive : bande gardée (§ 3.4) |
| Sélection | main.ts:10851, 10940-10941, 11093 `selectByLasso` ; 12842 `composerEtats` ; 12891 `composeSelfTest` | → pris ENTIER si le centroïde est dans le lasso ; jamais d'intervalles (`runs`), toujours « plein » |
| Coupe, jointure | main.ts:11552 `couperAuxCiseaux` ; 11905, 11926-11927, 12015 `performCut` ; 12204 `bakedCroiseLame` ; 12260 `boutMonde` ; 12319 `paireAJoindre` ; 12371-12387 `joindreSelection` | → exclu, refus nommé (n°124) |
| Transformation | main.ts:15270 `snapshotGeom` ; 15562-15565 `recomputeBounds` ; 15856-15864 `applyXformToStroke` ; 15972, 15992, 15997 `setStrokeGeometry` ; 16032 `applyTransformOp` ; 16521-16529 `brosseDistordue` ; 16591-16602 `appliquerDistort` ; 16730 `selectionModifiee` ; 16746 `resetSelection` | → la même affine / homographie sur les ANNEAUX, `StrokeGeom` apprend les anneaux (§ 3.4) ; `brosseDistordue` sans objet (pas de brosse) |
| Simplifier | main.ts:16790 `bilanSimplification` ; 16924 `simplifierSelection` | → ignoré (un polygone n'a pas de rayon baké) |
| Copier, fusionner | main.ts:17365 `copySelectionToNewLayer` ; 21111 `onDuplicate` ; 21346 `onMergeDown` | → copie de l'aplat (anneaux + peinture) par un `addAplat` jumeau d'`addStroke` |
| Persistance | main.ts:20442 (enregistrement IndexedDB) ; 23398 `documentPourEncre` ; 20773 `appliquerBase` et 23576 `remplacerDocument` (relecture) ; encre.ts:344-346 `ecrireEncre`, 423 (empreinte FNV) | → anneaux dans le même tampon Float32, `forme`/`debutsAnneaux` dans les métadonnées, relecture branchée sur `forme` (§ 3.5) |
| Export vectoriel | main.ts:25127 `sourceVectorielle` ; 25218 `inventaireVectoriel` | → chemin à anneaux `evenodd` (T8) ; le devis compte ses sommets |
| API / MCP | api/commandes/document.ts:139-142 `pointEnCadre`, 330 (`nbPoints`), 372 `document.trait` | → exposé comme objet de genre « aplat » (sommets d'anneaux), jamais comme un tracé |
| Sondes de banc | main.ts:28307 `transportTest`, 28395 `decoupeEnAttente`, 28509 `tessGeo`, 28526 `centerline`, 28538 `split`, 28574-28576 `bake`, 28780-28781 `galerieDoc` | → filtrer les aplats (sondes de TRAITS) ; `galerieDoc` : empreinte des anneaux |

Soit **50 fonctions** (73 lignes) qui lisent un trait, dont 5 hors de main.ts (tiles.ts, encre.ts ×2, api ×3
lignes). Ce qui n'apparaît PAS au grep et devra suivre la même garde au type : les lecteurs de `.brush` (un
aplat n'en a pas), et `centerlineFor`/`tessOptionsFor` appelés sur un `StrokeRec`.

## 4. Le glisser de rangée des palettes (`rowdrag`) contre SwatchDrop

- Le glisser de RANGÉE vit sur `.pal-rangée` dans `palRows` (`palette.ts:2724-2755`, `installRowDrag(pop,
  palRows)` à `:2530`). Les aperçus de couleurs DANS la rangée sont des `<span>` : un glisser qui en part est un
  glisser de rangée, c'est voulu.
- Les PASTILLES de la palette vivent ailleurs, dans `grille` : `.cc-swatch` (`:2839-2853`, vue Compact) et le
  bouton de `.cc-card` (`:2765-2777`, vue Cards). Leur `pointerdown` fait `stopPropagation()` +
  `preventDefault()` et **adopte la couleur À L'APPUI** (`adopter(s.hex)`).
- **Donc le rowdrag ne peut pas capter un glisser de pastille** (autre conteneur, propagation arrêtée) —
  confirmé. **Mais SwatchDrop (T6) change un contrat d'entrée** : pour qu'un appui-glisser ne change pas la
  couleur active (Q5), `adopter` doit passer au RELÂCHÉ d'un tap (< 8 px), exactement comme la pastille
  `#btn-couleur` (R6). Bancs concernés : `banc-uni-sous-loupe.mjs:181-183` et `parcours/jour.mjs:273-275`
  (`.cc-swatch` par `locator.click()`, donc appui + relâché : compatibles) ; `.pastilles button` par
  `page.mouse.click` (compatibles).

## 5. Les bancs qui cliquent `#btn-couleur` (leçon n°155)

- La pastille s'ouvre à l'APPUI par le helper `press` (`tools.ts:1357-1363`, appel `:1470`) — **helper partagé
  par TOUS les boutons de la barre haute** : T4 doit sortir `#btn-couleur` de `press`, jamais changer `press`.
- 24 occurrences dans 11 fichiers, **toutes par `page.click`** (appui + relâché) — donc compatibles avec une
  ouverture au relâché : `banc-alpha-lock-glisse.mjs:191, 208` ; `banc-popover-geste.mjs:179-221`
  (`ouvrirPopover`/`fermerPopover`, `:74-88`) ; `banc-uni-sous-loupe.mjs:177` ; `atelier/poste.mjs:262, 270` ;
  `atelier/visite-ui.mjs:30` (clic `:52`) ; `parcours/constats.mjs:184, 198, 825` ; `parcours/reserves.mjs:830,
  863` ; `parcours/durcissement.mjs:115, 127` ; `parcours/corpus-calques.mjs:320, 336` ; `parcours/jour.mjs:269` ;
  `parcours/vagues.mjs:253, 265`.
- Les helpers qui cliquent par un `pointerdown` SEUL existent (`parcours/reserves.mjs:90-93` et
  `parcours/outils.mjs:392-395`, bouton trouvé par son LIBELLÉ ; `banc-habillage.mjs:64-67, 242-245` ;
  `pilote.mjs:495`) mais ne peuvent pas viser `#btn-couleur`, qui n'a pas de texte. Aucun cas trouvé ; la règle
  de la leçon n°155 s'applique quand même en T4 : rejouer le corpus qui ouvre la palette.
- Piège à signaler : plusieurs bancs attendent 150 ms puis lisent `#palette.ouvert` — une ouverture au relâché
  arrive DANS `page.click`, donc avant la lecture ; à confirmer au premier passage.

## 6. Trouvé en écrivant T1

- **`?pression=v1` n'atteindra pas un Worker.** `tessellate.ts:499` lit `location.search` au chargement du
  module ; dans un Worker, `location` est l'URL du SCRIPT du Worker. Sous `?pression=v1`, `centerlineFor` du
  Worker divergerait de l'écran (leçon n°66). T4 : transmettre la query à l'URL du Worker, et le banc de T4 doit
  l'exercer.
- **`tessOptionsFor(s, echelle = camera.zoom)`** (`main.ts:1547`) : pour un trait d'un AUTRE nœud que celui de la
  caméra, `camera.zoom` n'est pas dans ses unités. Le lot de T4 doit passer le zoom de SON nœud
  (`camera.poserVue(nd)` → `vueZoom`), comme la leçon n°162 le demande pour la pioche.
- **`optionsEcran`** ajoute l'ancre et la fenêtre de la loupe : jamais pour le lot (le masque veut le trait
  entier, placé par l'affine dessin → vue).
- **Le masque voit les bouts comme l'export SVG** (`emettreContour`) : RONDS là où l'écran a un embout plat ou un
  tranchage `netCut` (R3). T1 le mesure sur le Marqueur (embout plat) en cercle fermé : vert — les bouts sont
  sous le recouvrement. Un trait plat ISOLÉ qui borde une zone reste à mesurer en T4.
- **La fermeture des trous est une LARGEUR** (§ 1.1), donc son rayon est `fermeture / 2` — et, mesuré, un centre
  de pixel d'encre est en moyenne à ½ px à l'intérieur du vrai bord : le rayon en distance de centres est
  `fermeture × échelle / 2 + ½`. Sans le ½, un trou de 2 px bord à bord passait pour ouvert à `fermeture` 3.
  Tolérance ±1 px de masque sur la largeur réellement fermée pour un trou HORIZONTAL (banc, cas C2, quatre phases
  sous-pixel ; un trou de `fermeture` + 2 y fuit toujours — le cas négatif sans lequel un rayon doublé passerait
  tout vert). **En diagonale, la sur-fermeture va jusqu'à `fermeture` + 1,5 à + 2** (garde du 30/09, 24
  orientations : `fermeture` 3 ferme 4 px 19/24, `fermeture` 8 ferme 10 px 3/24) — C2 doit tourner le trou (T5),
  piste : cœur 8-connexe quand G ≥ 1.
- **Alpha Lock demande un second plan** (garde du 30/09) : la première règle (« une encre sous verrou n'ajoute
  jamais de barrière ») rendait une FUITE sur un contour noir fermé, repassé sous verrou sur une esquisse claire.
  Le masque porte désormais, quand le lot contient de l'encre sous verrou, un plan « encre présente » ; le verrou
  écrit la barrière sur son emprise ∩ ce plan (spec § 2.5, étape 1).

## 7. Ce que ce diff amende dans la spec (corrections de fait)

- § 3.1 : l'inventaire des lecteurs de `.points` (renvoi à ce document) ;
- § 3.2 : l'écart d'`order` (≥ 0,5, milieu d'un intervalle unité, et pourquoi), la condition « même calque » au
  lieu de « même champ », le chemin direct ;
- § 4 T1 : la bande de l'assertion de frontière, dite en fraction de LARGEUR ;
- § 5 R1 : les découpes ne consomment pas de créneau ; le créneau VIDE reste non mesuré (R1 ouvert, mesure
  géométrique en T4), et l'empilement d'aplats sous une même encre devient un second risque ;
- § 5 R7 : le domaine garanti est une encre d'au moins ~2,56 px CSS de large au plafond mesuré (échelle 1,17) ;
- et, décisions de T1 (pas des corrections de fait, notées pour qu'on les retrouve) : § 2.5 l'ordre du peintre
  (Q12, « opaque » = a ≥ 1 strictement), le plan de présence de l'Alpha Lock, la tolérance ±1 px de la
  fermeture ; § 3.6 les budgets mesurés ; § 4 T4 les consignes de la garde.
