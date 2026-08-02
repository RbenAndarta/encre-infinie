# Vague 6 — Sélections & transform pro : plan de tranches

> **Régime marathon (décision Reda, 2026-07-29)** : la vague s'enchaîne en loop
> AUTONOME, comme les vagues 4 et 5. Pas d'arrêt pour test manuel entre les
> tranches — tous les tests ressentis de Reda sont regroupés dans un gate GLOBAL
> de fin de marathon, qui absorbe ceux des vagues 4 et 5 (liste tenue dans
> `docs/tests-vague6.md`, à dérouler après `docs/tests-vague5.md`). Le filet
> technique par tranche reste ENTIER : `docs/protocole-modif.md` (auto-checklist
> §2), `hot-path-guard` BLOQUANT (relancer pour obtenir le verdict), banc mesuré
> A/B au stash, UN commit par tranche sur `vague6-selections` (branche chaînée
> sur `vague5-couleurs`). **Rien ne touche `main` avant le feu vert ressenti.**

Périmètre-source : `docs/comparatif-procreate.md` (§2 rangée vague 6, §1.7
Sélections en entier, §1.10 Gestes/snapping, §3 arbitrages), `docs/plan-vagues.md`
§ vague 6 (la dette chiffrée du trio cutter + lasso + sélection),
`docs/moteur-ordre.md` points 5-7 (découpe, règle non nulle, découpe DIFFÉRÉE) et
§ OUTIL CUTTER, `docs/vague4-tranches.md` ligne 12b (la proposition de rotation du
canevas, versée ici telle quelle), la branche `outil-cutter` (6 commits, non
mergée) et le code existant (`src/main.ts` § lasso / `selectedIds` / transform,
`src/order.ts`, `src/select.ts`). Ce fichier est l'état d'avancement VIVANT de la
vague : mettre à jour la colonne Statut à chaque tranche committée.

## Pourquoi c'est LA vague lourde

Trois choses la distinguent des précédentes, et elles commandent le découpage :

1. **Elle rouvre du code déjà validé par Reda.** Le lasso et la boîte de
   transform ont eu leur feu vert (3E, 2026-07-22) ; la découpe au lasso a eu le
   sien (moteur-ordre Temps 2, 2026-07-25). Chaque tranche doit donc prouver la
   non-régression de gestes qu'il connaît par cœur, pas seulement l'absence de
   plantage.
2. **Elle porte une dette CHIFFRÉE, pas une intuition.** Cinq points mesurés
   attendent dans `plan-vagues.md` § vague 6, plus deux arbitrages qui ne sont
   pas des bugs mais des choix de ressenti. On ne les redécouvre pas : on les
   traite dans l'ordre où ils bloquent le reste.
3. **Elle finit sur le chemin chaud.** La rotation du canevas n'est pas une
   fonctionnalité d'UI, c'est un chantier moteur (aucun angle dans `Camera`, 7
   sites de layout en translation+échelle pure, un culling axe-aligné qui
   deviendrait une AABB de quad tourné — jusqu'à ×2 de surface requêtée à 45°).
   Elle passe en DERNIER pour ne pas fragiliser tout ce qui la précède.

## Ce qui EXISTE déjà (le point de départ réel, lu dans le code)

Chaque tranche part de là, pas d'une page blanche. Cette vague est celle où le
capital accumulé se dépense — beaucoup de rangées « ⬜ » du comparatif sont en
réalité **une commande d'UI posée sur une primitive déjà écrite et déjà gatée**.

- **La sélection est un `Set` d'objets** (`selected: Set<StrokeRec>`
  `main.ts:311`), doublé de `pendingSplits: Map<number, ClipRun[]>`
  (`main.ts:407`) pour les traits à cheval. `hasSelection()` (`main.ts:856`)
  interroge les deux ; `syncSelectionBar()` (`main.ts:859`) en dérive l'UI. Un
  ensemble d'objets, c'est exactement ce que réclament les booléens de sélection.
- **⚠️ LA DÉCOUPE DIFFÉRÉE EST DÉJÀ LIVRÉE ET GATÉE** — feu vert Reda du
  **2026-07-27** (`ce34c22`, mergée sur `main`). Un geste de sélection ne mute
  plus rien : on mémorise le clip (`pendingSplits`) et on affiche un aperçu
  fidèle (`main.ts:400-407`) ; `materializeSelection` (`main.ts:2228`) ne
  découpe qu'au premier geste qui l'exige (`main.ts:2205`, `:2358`). **Ce n'est
  donc PAS une tranche à écrire** : c'est un acquis à VÉRIFIER, et ce qui reste
  ouvert est la mesure de son bénéfice de bord (la fuite du garde
  anti-redécoupe, leçon n°62) — voir tranche 2.
- **La règle NON NULLE d'appartenance** (`pointInPoly` `main.ts:1630`) et son
  auto-test `__encre.polyRule()` (`main.ts:1711-1736`) : gatés le 2026-07-26.
  Toute géométrie de sélection neuve (rectangle, ellipse, polygonal) se ramène à
  un polygone et hérite de cette règle gratuitement.
- **`splitStroke`** (`main.ts:1307`) + **`allocateSplitOrders`** (`order.ts:129`)
  découpent en préservant l'ORDRE, avec rayon baké par point (`bakedRadius`,
  leçon n°59) et embouts de coupure. **Les Ciseaux sont le cas dégénéré à un
  seul point de cette primitive** — c'est le meilleur rapport valeur/coût des
  trois audits.
- **`order` flottant, découplé de l'`id`** (`types.ts:16`, `src/order.ts` en
  entier : `ORDER_UNIT = 1024`, `nextOrderAbove`, `sortIdsByLayerThenOrder` en
  radix). **La fondation d'Arrange est déjà payée et n'a jamais été exposée.**
  Contrepartie inscrite dans le code : « les `order` ne se recompactent JAMAIS
  tout seuls » (`main.ts:147-151`), avec le seuil déjà instrumenté
  (`plancherOrdre` `main.ts:4004-4005`).
- **La boîte de transform de la 3E**, validée le 2026-07-22 : `handlePositions`
  (`main.ts:2778`), `hitTestHandle` (`main.ts:2793`), `applyTransformOp`
  (`main.ts:2743`), undo bit-exact par re-swap de `Float32Array`.
- **La frontière de sélection en MONDE** (`selLassoWorld` `main.ts:471`) et les
  trois `Graphics` d'outillage (`selGfx`, `lassoGfx`, `eraserGfx`
  `main.ts:835-837`), hors chemin chaud.
- **La teinte de sélection** est une seule ligne : `s.mesh.alpha = 0.55`
  (`main.ts:542`). C'est elle qui rend 251/255 sur de l'opaque — le défaut de la
  tranche 1.
- **L'index spatial** (`src/spatial.ts`) rend la requête de voisinage triviale :
  il ne manque que l'accrochage pour le Ruler Snap (comparatif §1.10).
- **Sur la branche `outil-cutter` (non mergée, 6 commits)** : l'outil complet
  (coupe nette de l'opaque par clip du disque le long du cercle ∩ plan, leçon
  n°69) **et le clic-sélection** (`edac9ea`, `outil-cutter:src/main.ts:1980`),
  que Reda a testé et validé. Deux choses à démerger, à deux moments différents.

## Tableau des tranches

### Bloc A — Fondations : ce sans quoi rien ne se juge (1-3)

| # | Tranche | Contenu | Statut |
|---|---|---|---|
| 1 | **Teinte de sélection VISIBLE** (LE prérequis) | Le défaut mesuré de la leçon n°67 : `s.mesh.alpha = 0.55` (`main.ts:542`) rend **251/255 sur de l'encre opaque** dans le chemin chunké — une sélection invisible est indistinguable d'une sélection ratée, et c'est la condition pour que Reda puisse juger les 20 tranches suivantes. Remplacer l'atténuation par une **teinte additive/soustractive qui se voit sur n'importe quelle encre** (l'atténuation d'alpha ne peut rien faire d'un pixel déjà opaque sur fond clair — c'est structurel, pas un dosage). Deux instruments à ne pas oublier : le chemin mesh doit EXIGER sa cible (compteur `depthMeshes`, leçon n°63 — un mono-calque sans gomme reste en chemin direct sans depth buffer), et la preuve se prend **après un aller-retour de zoom** (leçon n°66, recuisson LOD). Deux valeurs à exposer pour l'arbitrage de Reda (discret / franc) | **livrée (banc vert, à gater)** — la teinte est désormais une COULEUR (mélange vers l'accent bleu le plus loin en luminance), portée par un champ `selTint` que la cuisson ET la recuisson lisent. Écart mesuré sur la zone : 0,9-2,1/255 → **125 à 159/255** en direct, 8-121 → 125-159 en composite, **identique après aller-retour de zoom** (il retombait à 0 avant) ; retour au repos à 0,0/255. Plancher prouvé sur 1 808 cas du cube RVB (`__encre.teinteSel()`, pire cas opaque 41/255 en discret, 66 en franc) avec contre-preuve à 0,0. Deux intensités par `__encre.teinte()` / `?teinte=discret` |
| 2 | **Assainir le chemin PARTAGÉ lasso + cutter** | Trois dettes mesurées qui touchent le code que le lasso et la lame se partagent, donc à payer AVANT de rouvrir l'un ou l'autre : (a) la **frontière reconstruite à chaque frame** — 0,15 à 0,5 ms/frame tant qu'une sélection vit, sans mémo de repère écran ; (b) **`segLineCrossings` alloue et trie par segment** ; (c) **VÉRIFIER la fermeture de la fuite du garde anti-redécoupe** (leçon n°62 : à 100 000 traits, caméra épinglée, rejouer le même lasso créait 62 puis 36 morceaux) — la découpe différée est censée l'avoir fermée STRUCTURELLEMENT depuis le 2026-07-27, mais **ça n'a jamais été remesuré**. Si le compte n'est pas 0, c'est ici que ça se corrige, pas dans une tranche d'UI plus loin | **(a) et (b) livrées (banc vert, à gater) ; (c) MESURÉE et OUVERTE** — (a) frontière mémoïsée par repère écran, tout passe par `clearLassoGfx()` : surcoût par frame d'une sélection vivante **0,243 → 0,071 ms** caméra immobile, et **inchangé en pan** (0,237 → 0,244), ce qui est la contre-preuve du mémo ; (b) `segPolyCrossings` n'alloue plus (tampon `segTs` + insertion triée) — découpe **bit-identique**, relâché 3,3-7 ms → 2,9-9 ms à 100 000 traits, soit dans le bruit du rasterizer logiciel du banc ; (c) **la fuite n'est PAS fermée : 39 puis 20 puis 11 morceaux**, identiques avant/après le diff. Mécanisme et remède proposé dans `docs/tests-vague6.md` § tranche 2 — c'est une tranche à part, à insérer avant la 10 |
| 2bis | **Le garde anti-redécoupe, en unité d'ENCRE** | Le remède de la tranche 2 : `runs.length < 2` demandait « le clip a-t-il trouvé un croisement ? » (question posée dans l'unité du FLOTTANT) ; `decoupeUtile` demande « ce qui part est-il plus long qu'un rayon de brosse ? » (question posée dans l'unité de l'ENCRE). Le seuil n'est pas un réglage : le tessellateur pose un disque à CHAQUE sub-point, donc celui du point de coupure recouvre déjà un rayon vers l'extérieur — leçon n°65 lue à l'endroit. Fenêtre d'inspection `__encre.decoupeGarde()` | **livrée (banc vert, à gater) — fuite RÉDUITE, PAS fermée.** 20 → **9** et 11 → **6** ; les refus sont bien les lamelles (arc = 0). Les 3 coupes légitimes du banc passent (marges ×19,1 / ×44,9 / **×1,02** sur grosse brosse en courbe serrée). Découpe légitime bit-identique. **Résidu caractérisé** : arcs de 52 à 179 px, passe 2 bit-identique au pixel (85 259 px) = churn pur → la fermeture est une question d'IDENTITÉ de frontière, pas de seuil (voir `docs/tests-vague6.md` § 2bis) |
| 3 | **Clic = ce trait sélectionné + Select Behind** | Démerge du commit `edac9ea` de `outil-cutter` (`main.ts:1980`), déjà testé par Reda. **Prérequis de gestes de tout le reste de la vague** (comparatif §1.7) : sans lui, on ne récupère pas un morceau après une coupe, et l'ordre des branches du `pointerdown` (la branche `cut` précède celle du lasso, seule à porter le hit-test de la boîte) reste le nœud qui force à changer d'outil pour manipuler un résultat. **Select Behind (⌘clic cyclique dans la pile) livré DANS LA MÊME TRANCHE, jamais après** : sur canvas dense un clic qui ne descend pas se trompe une fois sur deux, et une pile invisible est un état sans sortie | **livrée (banc vert, à gater)** — `selectAt` reporté d'`edac9ea` et RÉADAPTÉ : la sélection au clic passe par `tintSelected`, le chemin unique du lasso (l'éclair de 600 ms du cutter est remplacé par la teinte de la T1). Empilement par `order` (l'`id` ne départage que les ex æquo), hit-test par l'index spatial + `strokeHitAt` — le MÊME que la gomme, jamais une seconde vérité de visée. **⌘clic cyclique** avec mémo du point en MONDE (une pane entre deux clics repart du dessus) et toast « n/N » à chaque cran. **Mur n°11 payé** : le hit-test de la boîte vit désormais dans une branche `estOutilSelection`, donc il répondra sous la lame de la T20 sans qu'on y touche ; brosse et gomme n'ont pas gagné une ligne. Mesuré : pile de 3 → clic prend le DESSUS, ⌘clic ×4 = 3→2→1→3→2, clic vide = 0 + toast nommé, poignée SE après clic = géométrie du seul trait sélectionné changée et ⌘Z bit-exact, **contre-preuve au stash : le même banc rend 0 sélectionné partout avant le diff**. Seuil chiffré : clic jusqu'à 4,4 px de chemin, tracé à 8,8 px (`DRAG_EPS_PX` = 6) |

### Bloc B — Les modes et les ensembles (4-9)

| # | Tranche | Contenu | Statut |
|---|---|---|---|
| 4 | **Modes Rectangle + Ellipse** (marquee) | Les deux géométries les moins chères : elles se ramènent à un polygone et héritent gratuitement de la règle non nulle (`pointInPoly`) et de tout le chemin de découpe différée. Sélecteur de mode explicite dans la barre (`index.html:780`, `tools.ts:11` ne connaît que `lasso`) — Procreate le pose en 4 onglets ; Maj = carré/cercle parfait, Alt = depuis le centre | **livrée (banc vert, à gater)** — `SEL_MODES` (donnée, pas `switch`) + `tools.selMode` persisté défensivement (5 cas mesurés : deux valeurs valides, un mode INCONNU d'une version future, un déchet, l'absence — les trois derniers retombent sur le lasso en le NOMMANT). Les onglets vivent dans la barre du bas, qui apparaît désormais avec l'OUTIL et non plus avec la sélection (on choisit son mode avant de tracer) ; les actions, elles, restent réservées à une sélection vivante. `marqueePoly` rend un POLYGONE en px écran dans un tampon réutilisé, et repart dans `selectByLasso` TEL QUEL : règle non nulle, découpe différée, garde d'arc et teinte hérités sans une ligne. Ellipse = 24 à 128 côtés, erreur de corde < 0,5 px écran (plafond jamais atteint dans le domaine réel). Mesuré AU PIXEL sur le liseré vif : même glissement 350×200 → 351×201 sans ⇧, **351×351 avec** ; (400,400)→(500,470) → 101×71 sans ⌥, **201×141 centré avec**. Rectangle ≡ lasso tracé sur le même contour (mêmes ids, même découpe en attente) ; l'ellipse exclut le coin que le rectangle prend ; marquee à cheval = 5 traits → aperçu → 6 après matérialisation → 5 après ⌘Z. **⌥ ne peut PAS être tenu au posé (alt+clic = pipette) : divergence écrite, arbitrage de Reda** |
| 5 | **Freehand : lever/reposer + Polygonal par taps** | Aujourd'hui un lasso = un geste continu. Reprise du tracé sans casser le chemin, point de fermeture par tap (handbook Procreate) — c'est le mode Polygonal en même temps, puisque « une suite de taps » et « un tracé repris » sont le même chemin de points. **Mur d'UX** : un chemin ouvert en attente est un état ; il lui faut son indicateur et ses deux sorties (valider = tap sur le point de départ, annuler = Échap) | **livrée (banc vert, à gater)** — un `chemin` en px MONDE (il survit au relâché, donc à un pan : mémorisé à l'écran il glisserait sur le dessin), qui ne mute RIEN et vit par la porte de `clearSelection`. Reprise = reposer la pointe sur le DERNIER nœud (`NODE_TOL_PX` = rayon dessiné + tolérance de visée, l'affordance et le seuil sont le même nombre) ; fermeture = tap sur le premier nœud (l'anneau se remplit quand on est assez près) ou **⏎** ; **Échap annule aussi un tracé EN COURS** — le défaut pré-existant de la T4 est fermé (A/B : 1 trait sélectionné avant, 0 après). Indicateur = deux nœuds, dessinés dans le `lassoGfx` mémoïsé : **0 tracé sur 60 frames immobiles, 2/frame en pan** (contre-preuve). Le POLYGONAL est un **onglet explicite** et non un régime deviné : la première version faisait porter l'arbitrage du tap par un drapeau du chemin, et le banc de la T3 a montré que le clic-sélection mourait après chaque clic dans le vide. Mesuré : contour tracé en DEUX fois ≡ tracé continu (mêmes ids), 4 taps ≡ le même quadrilatère, découpe différée intacte à travers une reprise (5 → aperçu → 8 → ⌘Z → 5) |
| 6 | **Automatic (baguette + seuil) et sélection par ATTRIBUT** | Procreate donne « Automatic » avec un seuil réglé au glissement ; Illustrator donne « Select > Same » (même couleur, même brosse). Chez nous, en vectoriel, les deux se ramènent à **un balayage de `strokes[]`** — pas de flood-fill raster. Très rentable pour recolorer. Divergence à écrire : notre « Automatic » sélectionne des TRAITS, pas des régions de pixels ; le seuil porte sur la distance de couleur, pas sur la contiguïté | **livrée (banc vert, à gater)** — `auto` est un mode de plus dans `SEL_MODES` et rien d'autre : le warning de relecture défensive que la T4 mesurait sur la valeur `auto` a disparu, le déchet retombe toujours sur le lasso en le NOMMANT. Geste : poser DÉSIGNE (le viseur `pileSousPointe` est EXTRAIT de `selectAt` — un seul hit-test pour le clic et la baguette), glisser à l'horizontale règle le seuil, la bulle de lecture de la 3E dit « Seuil 40 % — 9 traits ». UNE métrique partagée avec l'attribut : euclidienne RGB pondérée **2/4/3** en % (HSV écarté — teinte qui boucle ; Rec. 709 écarté — il lit un bleu plein 26,9 % au lieu de 57,7 %), domaine fermé AU BIT (noir↔blanc = 100,000), et le rangement par SEAUX d'entier est une ÉGALITÉ prouvée (`ceil(d) ≤ seuil ⟺ d ≤ seuil`, 0 échec sur 3 000 ; contre-preuve par `round` : 1 511 échecs). Coût à 100 000 traits : posé **8,4 ms** (tri comparatif naïf : 18 ms rien qu'à trier), réglage **0 ms de médiane / 5,1 ms au pire cran**. Attributs : ids EXACTS sur document préparé (3 couleurs × 2 brosses × 2 calques + gomme), signature de brosse DÉRIVÉE de la structure avec 6 exclusions nommées — contre-preuves : taille poussée = deux signatures, **deux morceaux d'un même trait découpé = une seule** |
| 7 | **Booléens Add / Remove / Intersect / Invert + ⌘A / ⇧⌘A** | `selectByLasso` (`main.ts:1866`) commence par `clearSelection()` (`:1867`) : chaque geste repart de zéro. Ce sont des **opérations d'ENSEMBLE sur `selected`** plus le clip de polyligne déjà écrit. ⚠️ **Aucune bibliothèque nécessaire — ne PAS payer un portage Clipper2 pour ça** (comparatif §1.7 et §3 arbitrage B : Clipper2 ne se justifie que pour des RÉGIONS, ce qui n'est pas notre modèle). Modificateurs Procreate + boutons visibles (un modificateur seul est un état sans indicateur). Le cas qui casse : Remove sur un trait à cheval déjà en `pendingSplits` — il faut composer des clips, pas des ensembles | **livrée (banc vert, à gater)** — composition par **INTERVALLES DE LONGUEUR D'ARC** sur la polyligne bakée, zéro bibliothèque : `runsVersIntervalles` / `ivOp` / `intervallesVersRuns`, avec un chemin RAPIDE (trois booléens, aucun `bakeRadius`) tant que les deux côtés sont des ensembles — le coût reste donc proportionnel aux traits À CHEVAL, pas au document. LE CAS DUR mesuré : `[0 ; 51,83] %` moins son premier quart → `[25,92 ; 51,83] %` en 3 tronçons, **150,0 px de dessin réellement retirés contre 0 pour la composition d'ensembles naïve**, ⌘Z rend le document intact. Trois toggles ARMABLES (indicateur prouvé au rendu, désarmés après le geste et par Échap) + Inverser en action immédiate + ⌘A/⇧⌘A sur le calque actif. **Un booléen armé DÉSARME la boîte de transform** — sans quoi « retirer » était injoignable (viser dans la sélection = viser dans sa boîte, dont l'intérieur déplace : mesuré, il ne retirait rien en silence). ⇧/⌥ lus au RELÂCHÉ (⌥ au posé = pipette, contre-preuve mesurée sur du vide), et NEUTRES en Rectangle/Ellipse où la T4 les a déjà. Écart assumé avec le cadrage : **Intersecter est un toggle**, une intersection ayant besoin de deux opérandes. Coût : ⌘A 25-31 ms et **Inverser 86,4 ms** à 100 000 traits (linéaire : 2,8 et 7,2 ms à 8 000) |
| 8 | **Feather + Selection Mask Visibility + Color Fill** | Feather : en vectoriel il n'y a pas de masque à flouter — l'adoucissement porte sur le RENDU du bord, pas sur l'appartenance. Divergence à écrire et à chiffrer avant de coder. Slider de translucidité du masque + toggle Color Fill de la sélection (Procreate) | **livrée (banc vert, à gater)** — popover ⚙ « Signalétique de la sélection » (4ᵉ entrée de `POPOVERS`, donc exclusion mutuelle et Échap hérités). **Feather** = halo de 3 passes concentriques sur le contour PLEIN, 0-24 px écran, **0 = court-circuit bit-identique** (les dix bancs le prouvent, geste 3E compris — il capture les pixels de la frontière) ; il SE VOIT (encre de zone 20 613 → 61 656 px) et **ne touche PAS l'appartenance** (mêmes ids à 0 et à 24 px) — LA divergence de la rangée, chiffrée. **Selection Mask Visibility** : les deux façons de voiler le non-sélectionné sont écartées SUR MESURE — teinter tout le reste coûterait 25-31 ms par geste (proxy ⌘A mesuré), et percer un trou exige de trianguler un contour auto-intersectant (`Graphics.cut()` → **leçon n°1**, earcut interdit sur un tracé à main levée) ; le curseur porte donc sur la TEINTE de ce qui EST sélectionné (grandeur inverse, coût nul), continu 20-80 % dont `discret`/`franc` deviennent les crans nommés — monotone mesuré (bleu moyen 88,4 → 116,5 → 151,4 → 172,6), borné aux deux bouts. **Color Fill** : A/B au pixel (bleu moyen 151,4 → 60,4, retour à l'empreinte EXACTE), et le message quand la sélection n'a pas de frontière. Coût : **0,2 ms par reconstruction sur 600 sommets, à 0 comme à 24 px**. Persistance défensive prouvée aux **7 cas**, champ par champ (leçon n°80) |
| 9 | **Hachures animées + signalétique complète** | Aujourd'hui : frontière en pointillés persistante (`main.ts:2403-2412`). Manquent les **hachures sur le NON sélectionné**, la distinction visuelle avant/après validation, et la lisibilité au zoom. Dépend de la tranche 1 (c'est le même sous-système visuel) et se mesure avec les mêmes sondes | **livrée (banc vert, à gater)** — marching ants par une phase QUANTIFIÉE au demi-pixel qui entre dans la clef du mémo (`lassoDrawn`), fonction PURE du temps donc aucun compteur à éteindre sur les huit sorties d'une sélection. Mesuré caméra immobile sur 60 frames : **éteintes = 0 reconstruction** (le mémo tient entièrement), **allumées = 27 en 1 069 ms** = 25/s, soit une toutes les ~2,5 frames et **~0,08 ms/frame amortis** au pire (0,2 ms par reconstruction sur 600 sommets) ; le motif se DÉPLACE (empreinte différente, encre identique à 6 px près — les tirets ne s'ajoutent pas). L'objection « rien par frame » est réglée par construction : une sélection vivante implique l'outil de sélection, donc les fourmis ne partagent jamais le budget d'un tracé. **Livrées ÉTEINTES = arbitrage n° 11**, et l'extinction est un court-circuit (phase 0 constante) donc bit-identique. Style **provisoire** (chemin ouvert : 3/7 px, 1 px, 65 % d'opacité) distinct du validé — empreintes différentes, ids identiques. Épaisseur en px ÉCRAN vérifiée dans le code (`lassoGfx` ne subit aucun transform) |

### Bloc C — Couper, recoller, empiler (10-16)

| # | Tranche | Contenu | Statut |
|---|---|---|---|
| 10 | **Ciseaux : un clic = une coupure** | Le **cas dégénéré à un seul point** de `splitStroke` (`main.ts:815`, `:1307`), qui n'est aujourd'hui appelé que par la découpe au lasso. Illustrator sépare « trancher en travers » (Knife) de « scinder ICI » (Scissors) ; nous n'avons que le premier. Coupe IMMÉDIATE au clic (un pas d'undo explicite), ordre hérité par `allocateSplitOrders`, embouts existants. **Meilleur rapport valeur/coût de la vague** | **livrée (banc vert, à gater)** — `scissors` est un ToolKind à part et non un mode de sélection : un mode de la barre MUTERAIT le document au posé, ce que la découpe différée interdit depuis le 2026-07-27. Il entre dans `estOutilSelection`, donc il hérite de la boîte de transform, de la survie de la sélection au changement d'outil et des sorties de geste ; l'INTÉRIEUR de la boîte n'y déplace pas (même exception que l'Automatic — sans quoi l'outil ne pourrait plus recouper son propre résultat). Le point de coupure est un point NEUF sur la polyligne bakée (projection + rayon interpolé), pas le sommet le plus proche. Mesuré : ordre PARTAGÉ dans les 3 modes (normal, `?legacy=1`, `?seed=8000`), **14 px différents sur 55 200 en opaque — le CHIFFRE EXACT de la primitive pré-existante** (`__encre.split`), 147 contre 462 en translucide (donc 3,1× MOINS que l'existant) ; refus près du bout annoncé et muet côté document ; raté = sélection préservée ; recoupe qui garde ses embouts (là où le lasso, lui, les restaure à tort — défaut pré-existant relevé). Contre-preuve au stash : `bouton absent : btn-ciseaux` |
| 11 | **Join : recoller deux morceaux** (⌘J) | `splitStroke` et `allocateSplitOrders` existent, **aucune primitive de fusion**. Aujourd'hui une découpe ne se défait que par ⌘Z : un outil qui coupe sans outil qui recolle est une asymétrie que l'utilisateur paie. Le cas facile est le seul à livrer d'abord (deux morceaux issus du MÊME parent, ordres partagés — leçon n°61 : des ordres distincts les séparent en profondeur et doublent le blend aux jonctions). Recoller deux traits étrangers = géométries et rayons bakés incompatibles, à écarter et argumenter | **livrée (banc vert, à gater)** — op d'historique `join` (miroir exact de `split`), l'ordre PARTAGÉ redevient un (parent 1 → morceaux 1,1 → recollé 1). L'aller-retour est mesuré en TROIS grandeurs séparées, parce qu'elles ne disent pas la même chose : l'ordre est **exact**, l'undo est **bit-exact** (écart 0 sur tous les points, re-swap), les points sont à **7,63e-6 px de dessin** près — pas bit-exact, et c'est structurel (le rebasage f32 de `splitStroke` n'est pas involutif), soit 13 000× sous la tolérance d'adjacence de 0,1 px. Pixels de l'aller-retour complet : **5 sur 55 200** en opaque, 433 en translucide (couture n°62). L'indicateur est la vraie livraison d'UX : le bouton n'apparaît QUE si la sélection est joignable, prouvé AU RENDU (leçon n°83) — invisible / visible après coupe / invisible après recollage. Refus étrangers nommé, 0 mutation |
| 12 | **`Compress ZIndexes`** (recompaction des ordres) | Prévu, jamais écrit ; la sonde existe (`plancherOrdre` `main.ts:4004-4005`), pas la routine. Plancher ~**1,2 M d'unités d'`order`** = dette latente. **Doit précéder Arrange** : un « Avancer » répété consomme des créneaux, et la découpe en consomme aussi. Confirmé empiriquement par l'app native EP, qui expose `Compress ZIndexes` ET `Fix Broken ZIndexes` | **livrée (banc vert, à gater)** — recompaction du DOCUMENT au CHARGEMENT (le seul instant gratuit : rien n'est monté ni cuit), au-dessus de **50 % du plancher**, plus `?compact=1` pour l'exercer au banc et `__encre.compressOrders(simuler)` pour la sonde et pour Arrange. On numérote les **valeurs distinctes**, jamais les traits : deux morceaux d'une découpe PARTAGENT leur ordre (leçon n°61) et une recompaction naïve les séparerait en profondeur sur tout le document, en silence. Prouvé end-to-end sur le vrai chemin (200 traits, 100 effacés, 3 rechargements) : ordres `[0,2,…,198]`/199 → `[0,…,99]`/100, **99 unités rendues en 0,10 ms**, et **ça survit au rechargement suivant** (le disque v:3 est réécrit). Invariant prouvé sur `__encre.ordreEmpreinte()` (les ids rangés comme la cuisson les range), pas sur les `order` qui changent tous : **identique**, 100 001 positions à `?seed=100000`, **0 pixel différent sur 350 000**. Décision = 13,3 ms sur 100 002 traits ; la sonde REFUSE sous geste ou sélection |
| 13 | **Arrange : Premier plan / Avancer / Reculer / Arrière-plan** | La fondation est **déjà payée et jamais exposée** (`order` découplé de l'`id`). Portée = la sélection courante, scopée au calque actif. Le piège : « Avancer » d'un cran sur un ensemble non contigu n'a pas de définition évidente — décider et écrire la sémantique (Illustrator déplace chaque objet d'un rang en préservant leur ordre relatif) | **livrée (banc vert, à gater)** — le réordonnancement est une **PERMUTATION des valeurs d'`order` déjà occupées**, jamais une allocation : « Avancer » cent fois ne consomme AUCUN créneau, le mur n°7 n'est pas rouvert, et `compressOrders` n'a pas à être appelée ici (ce qui tombe bien : elle refuse sous une sélection vivante, l'état même où Arrange travaille). Sémantique Illustrator sur ensemble NON CONTIGU, mesurée : pile `[0,1,2,3,4,5]`, « Avancer » sur le 2ᵉ et le 4ᵉ → **`[0,2,1,4,3,5]`** (chacun monte d'UN rang, ordre relatif préservé, les deux pris ne se doublent pas). Les morceaux COPLANAIRES bougent ENSEMBLE et gardent leur ordre partagé (`…,4,4` → `…,5,5`). Preuve au pixel par « Premier plan » sur le trait du FOND — celle d'« Avancer » était aveugle par construction (elle ne touche pas le sommet, 0 px des deux côtés) : **1 182 px changés sur 25 600** et le croisement passe à `rgba(28,28,30)`, la couleur exacte du trait remonté ; **⌘Z rend 0 px de différence**. UI : 4 boutons + ⌘]/⌘[/⇧⌘]/⇧⌘[, qui étaient des touches MORTES sous une sélection (`sizeStep`/`opacityStep` y rendent `null`) — pas une collision arbitrée, une case vide remplie |
| 14 | **Grouper des TRAITS** (⌘G) et isolation d'objet | ≠ groupes de CALQUES, livrés en 3D. Le Solo de calque existe (3B.1) ; rien au niveau objet | **livrée (banc vert, à gater)** — champ `groupId` optionnel, persisté sans changer `v`. Viser un membre les prend tous, sur les DEUX sélections géométriques (clic et lasso) ; la sélection par ATTRIBUT et l'Automatic sont écartés et argumentés (ils balaient déjà le document, et l'Automatic tient une comptabilité par seaux qu'un ajout hors seau fausserait). Un trait groupé pris à cheval est ramené ENTIER — un groupe est une unité, une unité à moitié découpée n'en est plus une. Le `groupId` se transmet aux morceaux d'une coupure et au trait recollé. Mesuré : « Dégrouper » invisible → **visible après ⌘G** → invisible après ⇧⌘G (c'est LUI l'indicateur, un groupe n'ayant aucun signe propre), clic sur UN membre → **2 sélectionnés** + toast nommé, undo restaure l'appartenance, aller-retour disque exact, et **un document écrit par le build PRÉCÉDENT se recharge sans un avertissement**. IMBRICATION et ISOLATION D'OBJET écartées et argumentées |
| 15 | **Verrou de CALQUE + verrouiller/recentrer une sélection** | `locked` existe sur le trait (`types.ts:47`) mais désigne le verrou d'**ÉPAISSEUR** — collision de vocabulaire à trancher AVANT d'écrire une ligne, sinon on livre deux sens pour un mot. Verrou de calque (Procreate) + les 2 boutons de la barre de sélection (`index.html:828-839`, rangée EP « verrouiller / recentrer ») | **livrée (banc vert, à gater)** — la collision est tranchée EN DEUX TEMPS, et c'est le seul ordre qui la prouve : `locked` → `thicknessLocked` d'abord, `tsc` vert avec AUCUN champ nommé `locked` dans le type (**19 sites listés par le compilateur, tous migrés**), et le verrou d'OBJET ajouté seulement APRÈS — en un seul pas, un site oublié aurait compilé en lisant le mauvais champ. La clef DISQUE reste `locked` (les documents d'hier garderaient sinon un verrou d'épaisseur perdu). Verrou de CALQUE : cadenas de rangée + entrée de menu, refus en UN point du `pointerdown` (donc les quatre gestes de canvas d'un coup) et sur les quatre commandes qui réécrivent un contenu ; **contre-preuve mesurée** — déverrouillé, brosse/gomme/sélection agissent (+1 trait, +1 trait, +1 sélectionné) ; verrouillé, les trois rendent 0 et le MÊME message nommé. Verrou d'OBJET : le trait sort du viseur (contre-preuve : le MÊME clic au MÊME endroit ne prend plus rien), la sélection est vidée, et la SORTIE est un bouton COMPTÉ « Tout déverrouiller (2) » qui vit avec les modes — il doit exister sans sélection, puisqu'un trait verrouillé ne s'en fait plus une |
| 16 | **Gomme multi-calques + Simplify** | (a) La gomme reste scopée au calque actif ; la sélection, elle, peut être multi-calques depuis la 3E — asymétrie à fermer (leçon n°53 : une bande de gomme est invisible mais sculpte l'encre, et elle doit APPARTENIR à la sélection qui la transporte). (b) **Simplify** : réduire le nombre de points d'un tracé sélectionné. ⚠️ Un tracé a son rayon **baké par point** (`bakedRadius`) : simplifier, c'est rééchantillonner une largeur, pas seulement une polyligne (leçon n°59 — figer la grandeur FINALE). À chiffrer avant de promettre | **livrée (build vert, bancs Playwright + Node VERTS)** — (a) rangée « Portée » jumelle de la rangée « Mode », **OFF par défaut** et OFF = court-circuit (`eraseScope === null` : la branche de `eraseAt` est le code d'avant, mot pour mot, et le pas d'historique est le même objet). Portée LATCHÉE au posé, jamais relue par point ; multi = **N bandes sœurs**, une par calque visible et non verrouillé, dans UN pas `batch` — parce qu'une bande n'efface que là où elle est CUITE (test de profondeur par calque, 3B.1). Sur ce chemin « le dessus » cesse d'être le plus grand `id` : rang de calque, puis `order`, puis `id`. Indicateur = **second anneau** au curseur. (b) Douglas-Peucker qui ne FABRIQUE aucun point, donc chaque sommet gardé garde son rayon baké — le mur est payé par construction, pas par un réglage. **Mesuré au banc Node** (3 tracés × 6 tolérances, départ lent + pas de temps constant + un tracé r/R = 0,89) : `tol = 0` (bakage seul) = **0 px différent** sur 6 198 / 35 239 / 31 858 = la contre-preuve ; **0,25 px = 0 / 0 / 13 px francs** pour **−35 à −50 % de points** ; 0,50 px = 194 francs. Curseur **borné à 1,0 px** (zone mesurée), défaut 0,25. Undo bit-exact par re-swap, l'op porte AUSSI la brosse. Mesuré au NAVIGATEUR : OFF **bit-identique en A/B au stash** (sondes, empreintes et document strictement égaux avant/après le diff) ; ON → 3 bandes, encre 312→228 sur les trois sondes, ⌘Z en UN pas ; verrouillé et masqué **épargnés** (2 bandes) ; mode trait ON → c'est le calque du DESSUS qui part, prouvé dans un document où le plus grand `id` est en BAS ; relecture défensive verte aux 5 cas dont 2 NOMMÉS. Simplify : 209 → 165 points à 0,25 px, **−27 px d'encre sur 4 564 hors sélection**, **empreinte STABLE après aller-retour de zoom ×4** (leçon n°66), ⌘Z bit-exact. **Réserve chiffrée** : le coût est concentré À LA POINTE — boîte fixe de 68×68 sur la queue, **152 → 126 px à 0,25** et **152 → 49 à 0,5**, quand les Ciseaux (qui bakent sans simplifier) rendent **152 → 152**. Sondes `__encre.porteeGomme()` et `__encre.simplify(tol)` |

### Bloc D — Transform pro et accrochage (17-19)

| # | Tranche | Contenu | Statut |
|---|---|---|---|
| 17 | **Transform : modes explicites + nœud jaune + angle numérique** | La 3E a livré échelle, rotation, flip, reset, crans 15°, undo bit-exact. Manquent : **sélecteur de mode explicite** (Freeform / Uniform / Distort), le **nœud JAUNE** (rotation de boîte, backlog 3E), la saisie numérique d'angle, Rotate 45°. Reprendre la signalétique décidée par Reda (bleu = échelle, vert = rotation) sans la changer | **livrée (build vert, bancs Playwright + Node VERTS)** — sélecteur = une DONNÉE (`XFORM_MODES`), Distort n'y ajoutera qu'une ligne ; son onglet est **absent** et non grisé. La table des 4 cas est un ou-exclusif d'une ligne (`(mode === 'uniform') !== shift` sur les COINS seuls), et `uniform` par défaut ⇒ **le neutre est le geste 3E**. Nœud JAUNE : l'échelle s'applique dans les axes de la BOÎTE, `p ↦ pivot + R(θ)·R(φ)·diag(sx,sy)·R(−φ)·(p−pivot) + t` ; à φ = 0 **ou** à sx = sy la conjugaison disparaît et le code reprend littéralement la 3E (court-circuit, pas décomposition — `Matrix.decompose` retrouve l'échelle par `√(a²+b²)`, ce qui aurait bougé le geste validé au dernier bit). Il ne mute RIEN et sort avant `beginSelectionDrag` ; Échap rend l'angle de départ ; `clearSelection` le remet à 0. **Mesuré au banc Node** : le cisaillement survit à la décomposition de Pixi — 8 cas dont 3 en voie `skew`, recomposition ≤ **3,1e-14**, et **matrice ↔ réécriture des points ≤ 2,0e-12 px** (contre-preuve armée : 10 px sur les 8). Angle numérique = la lecture 3E rendue saisissable (refus annoncé, champ remis à la vérité) + ↻ 45° par le même chemin. Mesuré au NAVIGATEUR : la table des 4 cas rend **4,0000 / 4,5394 / 4,5394 / 4,0000** sur un coin tiré en diagonale ASYMÉTRIQUE (une diagonale pure n'aurait rien séparé) ; nœud jaune → angle 0 → 65° avec **empreinte de points INTACTE** ; arête sous boîte à 65° → 400×100 devient 409,7×120,7 (incompatible avec un étirement dans l'axe écran) ; saisie « 45 » exacte (ratio 4 → 0,60, la valeur théorique), refus « abc » **annoncé et sans effet**, champ remis à la vérité. **Réserve confirmée par la mesure : « 8 × 45° = retour au bit » est FAUX** (la forme revient exactement, les octets non) — huit ops, huit arrondis f32, pivot re-dérivé ; **⌘Z × 8 EST bit-exact**, et c'est ce que la doctrine 3E couvre |
| 18 | **Distort (perspective 4 coins) + Shear** | Une **homographie**, pas une similitude : au lâcher, la réécriture des points ne peut plus dériver un facteur d'échelle unique — et le rayon baké par point n'est plus multipliable par un scalaire (le mur nommé ci-dessous). Warp mesh explicitement HORS vague | **livrée (build vert, bancs Playwright + Node VERTS)** — module FEUILLE `src/homography.ts` (forme close de Heckbert, pas un système 8×8 : un parallélogramme reste AFFINE **au bit**, donc un Shear ne fabrique pas de perspective numérique). Shear n'est pas un second mécanisme : une ARÊTE déplace ses deux coins, un COIN le sien. **L'aperçu est le CADRE seul, l'encre suit au lâcher** — décision MESURÉE : l'affine tangente (le seul aperçu qu'un mesh Pixi sache porter, la leçon n°7 interdisant de muter le buffer d'un mesh monté) dérive de 3,98-8,57 px pour un trait au tiers de la boîte mais de **40,9 à 308,6 px** pour un trait qui la remplit. Mesuré au navigateur : coin SE tiré de (140, −90) → l'encre du coin opposé bouge de **1,24 px**, celle du coin tiré de **164,9** pour 166,4 attendus (**écart 1,54**, l'encart de boîte valant 2 px) ; Shear par l'arête haute → haut **118,82**, bas **1,18** ; pendant le geste **le cadre bouge, l'empreinte des points est INCHANGÉE** ; ⌘Z **bit-exact**. Hors navigateur : coins exacts à **0**, `facteurLocal` vérifié par différences finies (≤ 1,1e-6), contre-preuve armée à 3 px. **MUR n°8 payé et ÉCRIT** : le rayon n'est PAS corrigé, la largeur suit donc l'échelle globale et pas la locale — étalement mesuré **×1,71 (douce), ×1,93 (coin libre), ×31,6 (forte)** ; l'alternative (rayon × `facteurLocal`) exige de BAKER, ce qui déplace le dernier point de 3,255 px (T16b) : **arbitrage de Reda**. Warp mesh hors vague |
| 19 | **Snapping / Magnetics + Ruler Snap** (reporté de la 4.15) | UN seul sous-système d'accrochage, comme décidé le 2026-07-29 : snapping bleu (aux calques) / jaune (au canvas) de la boîte de transform, magnétisme 15°, **et le Ruler Snap d'EP** (les traits s'accrochent aux traits existants, toggle dans les réglages) — l'index spatial (`spatial.ts`) rend la requête de voisinage triviale. **Arbitrage de RESSENTI, pas tranche de balayage** : accrocher le premier point au posé DÉPLACE l'encre sous la pointe, la seule chose que la règle n°1 refuse. Défaut = éteint, et Reda tranche | **livrée (build vert, bancs Playwright VERTS)** — **DEUX** interrupteurs et non un, parce qu'ils gouvernent deux gestes sans rapport : « Magnétisme » (la boîte) vit avec les onglets de transformation, « Accrocher les traits » (le Ruler Snap) vit dans la barre des réglages de trait, à côté du verrou d'épaisseur. Les deux ÉTEINTS, et éteint est un COURT-CIRCUIT : les trois modes du banc neutre sont bit-identiques aux références et le geste 3E est **strictement égal** à la référence de la T9. **Snap de boîte** : les candidats se construisent en **UNE requête d'index par GLISSEMENT** (bornée au viewport et à `SNAP_SCAN_MAX` = 4 096 items, top-K par distance avec `SNAP_LIGNES_MAX` = 48 lignes bleues par axe, les 2 jaunes inévinçables), jamais par frame — la caméra est gelée pendant un geste, les candidats ne peuvent donc pas changer. Mesuré dans les 3 modes : la pose lâchée tombe à **0 exactement** sur la ligne qui a mordu, le guide vaut **200 px** de sa couleur pendant et **0 avant comme après** (c'est un événement, pas un état), l'axe du canvas rend un bord à **0,000**. Coût par frame de glissement à 100 000 traits : **−0,0013 ms** en vue d'ensemble et **+0,0015 ms** au zoom ×20, c'est-à-dire sous le bruit de l'instrument, pour une ouverture à 0,7 ms. **⌥ pendant le glissement** suspend (3 px d'écart, guide nul) — il ne peut PAS être tenu au posé, alt+clic étant la pipette : divergence écrite. **Aimant 15°** : collé de 14° à 17,5°, libre à 13,5° et à 18° (entrée ±1,5°, sortie ±3°, hystérésis nommée), ⇧ garde ses crans et prime. **Ruler Snap** : éteint = **0 requête** et premier point à **0,000000 px** du posé ; allumé, il saute de **5 px** pour finir à **0,0000** de la ligne centrale du voisin, premier ET dernier point. Borne prouvée au compteur — **2 requêtes** sur un tracé de 200 mouvements, **202** avec le sabotage armé. Gomme, QuickShape et autres calques exclus et argumentés. Persistance défensive aux **5 cas**, 2 refus NOMMÉS |

### Bloc E — Les deux chantiers risqués, en dernier (20-24)

| # | Tranche | Contenu | Statut |
|---|---|---|---|
| 20 | **CUTTER : démerge et remise à niveau** | Démerge des 6 commits de `outil-cutter` sur la base assainie des tranches 1-3 (le clic-sélection en est déjà sorti en tranche 3). ~~⚠️ L'historique de la branche contient encore 97 Mo / 236 fichiers d'analyse de l'app native : ne pas merger la branche telle quelle.~~ **CADUC depuis le 2026-08-02** — l'historique a été réécrit avant la première poussée sur GitHub, les artefacts sont sortis de TOUS les commits, la branche est mergeable normalement. Portée = calque actif avec un échec qui la NOMME, lecture persistante par la signalétique de sélection | **livrée (build vert, bancs Playwright JOUÉS et VERTS — chiffres dans docs/tests-vague6.md § T20)** — démerge PAR REPORT MANUEL des diffs de `src/`, jamais un merge ni un cherry-pick : le mur n°10 tient, l'historique de la branche n'a pas été touché. La lame entre dans `estOutilSelection` **sans une ligne au hit-test de la boîte** — le mur n°11 était payé d'avance par la T3, et la place que le commentaire d'ordre du `pointerdown` lui réservait était la bonne. Ce qui est REPRIS : la géométrie de la leçon n°69 (le sommet de couronne GLISSE le long du cercle jusqu'à l'intersection cercle ∩ plan, jamais projeté ; les quads ne sont JAMAIS rabattus, c'est la distinction qui a fermé le liseré), `netCut` posé dans les **DEUX** constructeurs d'options (leçon n°66 — le second, la recuisson LOD, est celui qui défaisait tout silencieusement au premier changement de zoom), les six sites de `cutActive` (gestes, molette, `camera.update` en vol, vignettes, overlay debug, propriété multi-touch). Ce qui est ADAPTÉ à la base d'aujourd'hui : le succès passe par `tintSelected`, chemin UNIQUE de la sélection (l'éclair de 600 ms est mort — décision Reda du 2026-07-28) ; le garde d'arc de la 2bis s'applique aux coupes de la lame par le même `gardeTrace` (quantificateur différent et argumenté : la lame ne JETTE rien, donc CHAQUE morceau doit valoir un trait de plus, comme les Ciseaux le demandent à leurs deux côtés) ; les verrous de la T15 épargnent et se comptent ; la portée refuse en NOMMANT sa cause, du plus spécifique au plus général. Ce qui est DIVERGÉ, et écrit : la frontière de coupe persistante n'est pas reprise (elle exigeait une polyligne OUVERTE dans `selLassoWorld`, que la T5, la T7 et le feather de la T8 traitent tous comme un polygone FERMÉ — le signal est la TEINTE seule, doctrine T10), et le signal au REDO reste absent comme il l'est déjà pour le lasso et les Ciseaux (défaut PRÉ-EXISTANT commun aux trois, à traiter d'un bloc). Un correctif écrit en route : `performCut` est en DEUX PASSES — décider, puis vider la sélection, puis muter — sans quoi une lame qui rate détruirait la sélection précédente, ce que la branche du `pointerdown` refuse justement de faire. Lecture chiffrée `__encre.lame()` (leçons n°64 et n°81). **MESURÉ** : coupe d'un trait DROIT opaque **invisible au pixel — 0 px sur 49 400, 0 colonne sur 380**, sélection éteinte, reprise après aller-retour de zoom avec son TÉMOIN de recuisson (26 px que ⌘Z rend aussi, donc imputables à la recuisson et pas à la lame) ; deux traits tranchés d'un coup = **UN pas d'undo** qui les rend entiers ; `order` partagé `[0,1,1,2,2]` ; teinte durable à 500 ms réelles ; portée prouvée AVEC contre-preuve (calque B actif → B seul coupé, `autresCalques = 2` ; calque A actif → même geste, 2 traits tranchés) ; translucide **épargné à 0 px** et nommé ; verrou nommé ; clic sous seuil = `lame()` tout à zéro ; Échap en plein tracé = rien de tranché ; identique en dense (8 000 traits) et en `?legacy=1` ; **7,8 ms au relâché**, 1,2 ms au pire cas du chemin de message, **0,0097 ms par `pointermove`**. Neutre 3 modes bit-identique aux références, contre-preuve au stash (« bouton absent : btn-cutter ») |
| 21 | **Cutter : la dette chiffrée** | (a) **Résidu de 4 px** du liseré sur le cas extrême (brosse de rayon 80 sur un arc de rayon 90, r/R = 0,89) : le fermer demande de clipper les QUADS par appartenance, pas par plan (leçon n°69) ; (b) **encre TRANSLUCIDE** — le tranchage y ouvre une couture claire (**1 264 px contre 155**), donc `netCut` est réservé à l'opaque : **arbitrage de Reda** (leçon n°68) ; (c) **Knife + Alt = coupe en LIGNE DROITE** (la polyligne devient 2 points) — quelques lignes, et ça rachète beaucoup d'imprécision du geste à main levée. Rappel de banc : tout banc de découpe doit contenir un trait plus épais que son rayon de courbure, et la preuve se reprend après un aller-retour de zoom | **(c) LIVRÉ, (b) refusé et nommé, (a) ESTIMÉ et NON entrepris** — **(c)** ⌥ tenu PENDANT le tracé rabat la polyligne sur ses deux bouts (ancre du posé → pointe) ; lu sur l'événement de mouvement comme ⇧/⌥ du marquee (T4) et ⌥ du snap (T19), jamais au posé où ⌥ est la pipette. Relâcher ⌥ garde le segment droit et reprend à main levée : le modificateur décrit ce que la main fait MAINTENANT, il ne réécrit pas le passé. **(b)** la lame n'entame même pas un trait translucide et le DIT — livrer une coupe molle sous un outil qui promet une coupe nette aurait été deux qualités sous un même geste ; l'arbitrage n° 1 du dossier est celui qui débloque. **(a)** l'estimation conclut NON, et la rangée l'autorise (« coût réel à estimer avant de s'y engager »). Raison de fond : le résidu de 4 px est le cas où l'encre débordante appartient aux DEUX morceaux à la fois (le ruban revient sur lui-même par-dessus le plan), donc décider quoi en faire suppose de savoir ce que le morceau VOISIN fournit au même pixel — une information que `tessellateStroke` n'a pas et ne peut pas avoir : il tessellise UN tracé, sur le chemin chaud, depuis des tampons de module. Les deux seules façons de la lui donner sont un vrai booléen de polygones (Clipper2 = changement d'architecture) ou un COUPLAGE entre deux traits dans le tessellateur, qui rouvre la leçon n°47 et le chemin de recuisson. Plus un obstacle de PREUVE indépendant du coût : le résultat ne se juge qu'au cas extrême r/R = 0,89, à ×6 et ×40, après aller-retour de zoom — trois versions et deux régressions à 443 px ont déjà été payées sur ce terrain. Le mur n°5 reste debout, mais la MESURE l'a réécrit : à la géométrie exacte du mur (r = 80 px écran, R = 90, r/R = 0,889, obtenue par un zoom ×5 puisque la brosse plafonne à 32 de taille), l'A/B au stash par les CISEAUX — seuls à exister des deux côtés — rend **5 px pour un bout arrondi contre 23 px pour un bout tranché**. Mais le SENS renverse le diagnostic : sur ces 23 px, **17 gagnent de l'alpha contre 6 qui en perdent**, la pire baisse vaut 64 des DEUX côtés, et la plus longue bande contiguë de perte fait 2 colonnes. Ce n'est donc pas un liseré qui se rouvre (encre → papier sur une bande continue) mais l'arête droite qui couvre un peu plus que le fondu du demi-disque. Le résidu n'est plus une perte à colmater, c'est un gain de couverture à assumer — et sur un trait peu courbé la coupe reste **strictement invisible (0 px)**. Détail dans docs/tests-vague6.md § T21 |
| 22 | **Rotation du canevas — le moteur** | Chantier moteur, pas tranche d'UI. `Camera` n'a **aucun angle** et **7 sites de layout** posent en translation+échelle pure (`chunkfield.ts:204/390/693`, `tiles.ts:344`, `main.ts:251/641/2402`). Introduire l'angle dans le modèle de caméra et le router aux 7 sites, **à angle 0 bit-identique prouvé** (empreintes de points ET de pixels, dans les trois modes) — la tranche ne livre AUCUN geste utilisateur | **livrée (build vert, bancs Playwright + Node VERTS)** — `angle` (radians) + `cosA`/`sinA` derrière une porte d'écriture unique, doctrine posée en tête de `Camera` : `monde → écran = translation(centre) ∘ rotation ∘ échelle ∘ translation(−caméra)`, et l'angle tourne la PROJECTION, pas le monde. Trois questions fermées par là : le REBASAGE ne le voit pas (rotation et translation commune commutent — `rebaseIfNeeded` inchangé), les grandeurs MONDE ne bougent pas d'un bit, et une longueur reste une longueur (seuls les VECTEURS traversent R⁻¹). Routé aux 7 sites de layout — qui gagnent chacun `mesh.rotation` — et à TOUS les consommateurs de projection : hit-tests, repère local des traits (lasso, lame), frontière et hachures, boîte de transform, guides d'accrochage, vignettes, deltas de glissement et de flèches. **Un seul endroit où le dessin rencontre la rotation** : la finalisation d'un trait DÉ-ROTE ses points, `livePoints` étant en px écran et les points stockés dans un repère aligné sur le monde — sans quoi le trait serait tourné deux fois. **LA PREUVE** : les trois modes bit-identiques aux références (`fd9235d8`/`f752cbb1`/7 231 ; `add7494`/`4283bb5f`/10 589 ; `fd9235d8`/`3fe1a57a`/7 230), geste 3E STRICTEMENT égal sur ses 7 mesures, banc de clic T3 à 0 écart sur 17. Le court-circuit de la leçon n°76 est traité par la MESURE : 16 formes × 400 000 tirages (zoom 1e−9 → 1e15) = **0 écart**, contre-preuve armée à 1e−9 rad où les 16 bougent ; le seul résidu est le signe d'un zéro sur un tirage tout en −0, et le seul site qui STOCKE ces octets court-circuite explicitement. À angle ≠ 0 : inverse exact à **1,137e−13 px** sur une grille à 5 angles, l'écran tourne (`e20f7824`/5 670) et **revient au bit** à 0, le monde ne bouge pas (points ET origines identiques), et un trait tracé à 45° a son origine EXACTEMENT à `screenToWorld(A)`, son dernier point à **0** de `screenToWorld(B)`, avec sondes à 255 au point monde et **0 à l'ancienne position écran** (déplacements 108,6 et 123,2 px) — dans les trois modes. Sonde `__encre.setAngle(rad)`, hors production |
| 23 | **Rotation — le culling** | Le culling dérive un rectangle monde **AXE-ALIGNÉ** (`main.ts:511-521`, `:3004-3005`) qui deviendrait l'AABB d'un quad tourné : **jusqu'à ×2 de surface requêtée à 45°**, donc un changement de COÛT sur le chemin chaud. C'est le vrai mur de la rotation. Mesurer le surcoût réel à 100 000 traits AVANT de choisir entre AABB élargie assumée et requête par quad | **livrée (build vert, bancs Playwright VERTS)** — la mesure a répondu autre chose que la question posée, et c'est elle qui a tranché. Le mur est confirmé au chiffre (100 000 traits, zoom 0,4 : surface ×1,000 / ×1,516 / **×2,029** à 0/15/45°, items **2 443 → 3 604 → 4 806**), mais le surcoût CPU n'est PAS le problème : il vaut **+0,7 ms de médiane**, entièrement dans `refresh` (les 2,5 ms de `chunks` sont le budget de recuisson saturé, identique à 0° avant comme après), et les chunks visibles ne montent que de ×1,05. **Le problème est la DÉCISION de densité** : `MAX_MOUNTED` (3 500) se prenait sur le compte de l'AABB, franchi par les seuls COINS — `farMode` basculait VRAI de 15° à 60° au même zoom où il reste faux à 0° et 90°, c'est-à-dire que le moteur montrait des TUILES à l'échelle de travail pour un canevas simplement penché (leçon n°31). Le compte par QUAD, lui, est invariant par rotation (2 443 → 2 576, ±5 % de densité), ce que la géométrie impose puisque tourner une fenêtre ne change pas son aire. D'où la requête PAR QUAD, écrite comme la rangée l'annonçait — **deux axes de séparation de plus**, appliqués au NŒUD (là où ils retirent les sous-arbres des coins) et à l'item, `null` à angle 0 donc chemin d'avant intact. Contre-preuve : la sonde voyait le défaut AVANT (`farMode` vrai à 15/30/45/60°), elle rend faux partout APRÈS. Portée étroite et argumentée : `refreshVisible` seul — les candidats d'accrochage restent sur l'AABB (déjà plafonnés) et la couverture de tuiles aussi (**8 → 16 tuiles**, garde à 120). **Limite de l'instrument DITE** : le banc tourne sur SwiftShader, donc rien n'est affirmé sur les 8,33 ms à partir du mur d'horloge — seulement sur le CPU, le seul terme que ce diff change |
| 24 | **Rotation — le geste et sa sortie** | Proposition 12b conservée telle quelle : **`R` + glisser** (miroir exact d'`Espace` + glisser, `r` est libre), centre de rotation = **le curseur au posé**, **Maj = crans de 15°** (convention 3E), **snap automatique** aux multiples de 90° dans ±3° avec hystérésis de sortie à ±5°, lecture d'angle en temps réel puis **pastille persistante cliquable = retour à 0°** tant que l'angle ≠ 0 (sans elle, un canevas de travers est un état sans indicateur ni sortie) + `⇧R`. Pinch-twist câblé au passage (un `atan2` de plus, `nav` a déjà les deux contacts) mais **injouable sur la machine du juge** → `docs/tests-tablette.md`. Écartés et argumentés : alt+molette (alt+clic = pipette, geste caché) et un bouton seul (pas de contrôle continu). **EP ne supporte pas la rotation** (comparatif §1.2) : la pression de parité est Procreate seule | **livrée (build vert, bancs Playwright VERTS)** — la 12b telle quelle. `R` + glisser est le miroir d'`Espace` + glisser jusqu'à ses quatre filets de sortie, et `R` devient le QUATRIÈME exemplaire du latch de `blur` (une touche tenue quand l'onglet part ne rend jamais son `keyup` — le clic suivant tournerait au lieu de dessiner) ; Espace PRIME si les deux sont tenus. Centre = le curseur AU POSÉ, ce qui n'est pas gratuit : le modèle tourne autour du CENTRE DE VUE, donc `Camera.setAngleAround` RÉSOUT `c = W − R(−a)·(P − C)/z` à chaque mouvement au lieu d'accumuler. Deux détails que seul l'écrire révèle : le bras exige 12 px avant d'avoir une direction (`atan2(0,0)` au posé, et à 2 px un pixel de tremblement vaut 30°), et les deltas se ramènent dans (−π, π] (sinon la traversée de ±π bascule d'un tour entier). ⇧ = crans de 15° et PRIME sur le snap ; snap 90° entrée ±3° / sortie ±5°, **accroché à un représentant CANONIQUE** — `k·π/2` pour k=4 vaut 2π dont le cosinus ne fait pas 1 au bit, c'est l'héritage n°3 qui se paie exactement ici. Pastille en bas à droite (visible ssi angle ≠ 0, testée sur l'angle EXACT et non les degrés arrondis) + `⇧R`, tous deux par un `setAngle(0)` LITTÉRAL. **MESURÉ** : arc de 100° → 100,0000° et **écart d'ancre 0 px** sur 25 pas ; touche seule et bras de 6 px → **0** ; crans vus 0/15/30/45/60/75 ; snap **colle à 2,9°, décolle à 5,1°** (échantillon 0,1°) ; pastille invisible+texte vide à 0, « 37° ⟲ » à 37°, et le clic rend l'empreinte **`f752cbb1`/7 231 = la référence** ; `⇧R` idem avec `Object.is(angle, 0)` vrai ; dessiner après une rotation PAR LE GESTE à 60° → alpha 0 → 128 et origine à **0** de `screenToWorld`. Neutre 3 modes aux références, geste 3E strictement égal, banc T3 à 0 écart sur 17. **Budget** : rotation continue à 100 000 traits contre un pan continu — **+0,6 ms de CPU médian** (l'AABB élargie de la T23, la phase `chunks` ne bouge pas), 0 décrochage, `farMode` faux des deux côtés ; mur d'horloge MAJORÉ par SwiftShader, donc rien n'est conclu sur les 8,33 ms. **Les 7 héritages de la T22 traités** : n°1 était SURÉVALUÉ (`updateXform` travaille déjà en monde via `screenToWorld`) et le vrai résidu — les deux nœuds de rotation décalés en px écran le long d'une normale du MONDE — est corrigé en une ligne ; n°3 payé deux fois ; **n°7 tranché par la voie de la DOCTRINE** (une rotation abandonne `fitMemo`, comme `recentrerSelection`), mesuré vrai→faux et second `F` qui recadre au lieu de revenir. Pinch-twist CÂBLÉ (zone morte 8°, ancre au centroïde) mais **injouable sur la machine du juge donc NON MESURÉ** → `docs/tests-tablette.md` §7. Écartés et argumentés : alt+molette (geste caché) et bouton seul (pas de contrôle continu). Réserve : l'écart aperçu vif ↔ trait finalisé sous rotation reste **non mesuré** |

> **Sélections sauvegardées** (Save & Load + Reload Previous par tap-hold,
> Procreate) et **Select Layer Contents** : rangées du comparatif §1.7 non
> tranchées ci-dessus. À verser en fin de bloc B si le temps le permet — ce sont
> les seules rangées de la vague dont l'absence ne bloque aucune autre.

## Murs documentés

Chacun est un obstacle NOMMÉ avec son chiffre, pas une inquiétude. Un mur ne
s'enjambe pas en cours de tranche : ou il se paie explicitement, ou la tranche
rétrécit et la divergence s'écrit.

1. **PAYÉ en tranche 1 — l'alpha ne peut pas teinter un pixel opaque**
   (leçon n°67). 0,45 → **251/255**. Le diagnostic était juste, la cause l'était
   à moitié : mesurée sur la base, l'atténuation échoue pour DEUX raisons
   distinctes, dans deux modes différents. En chemin DIRECT le backbuffer n'a pas
   de depth buffer, donc rien ne rejette les auto-recouvrements du ruban (quads
   + un disque à chaque point, ~9 primitives par pixel) : l'alpha atténué se
   RE-SATURE, 1 − 0,55⁹ ≈ 0,995 — mesuré 0,9 à 2,1/255 sur les trois encres
   opaques. En COMPOSITE l'atténuation agit (121/255 sur du noir) mais ne peut
   rien sur une encre CLAIRE posée sur du papier clair, parce qu'atténuer c'est
   aller vers le fond : 8/255 sur du blanc. Remède livré : changer d'OPÉRATION —
   une couleur, pas une opacité.
2. **PAYÉ en tranche 1, autrement que prévu — le chemin mesh n'a pas toujours de
   depth buffer** (leçon n°63). Un document mono-calque SANS gomme reste en
   chemin direct, dont le backbuffer n'a pas de depth : toute signalétique montée
   sur `aDepth` y est ignorée en SILENCE. La tranche 1 n'a donc PAS ajouté de
   compteur `depthMeshes` : sa teinte est une couleur par sommet (chunks) ou par
   texture (mesh), qui n'exige aucune ressource du render target. Ce qui remplace
   le compteur, c'est la MESURE dans le mode le plus pauvre — le chemin direct
   mono-calque est celui où la teinte a été prouvée d'abord (125 à 159/255), et
   forcer le composite y aurait coûté ~210 Mo pour rien.
3. **PAYÉ en tranche 1 — une preuve n'est valide qu'après un aller-retour de
   zoom** (leçon n°66). Le mur était plus large que la géométrie : il vaut aussi
   pour la COULEUR. Il existe DEUX sites qui cuisent une couleur
   (`ChunkField.add` et le pas de recuisson), et l'ancienne teinte n'était posée
   par aucun des deux — elle repeignait le slot déjà cuit. Mesuré : elle
   s'effaçait TOUTE SEULE au premier changement de zoom, écart ramené à **0/255**
   sur les quatre encres du banc. Défaut pré-existant, jamais signalé, invisible
   à tout banc qui ne rezoome pas. Remède : la couleur de rendu vit sur le trait
   (`selTint`), les deux sites la lisent.
4. **Trancher du translucide ouvre une couture** (leçon n°68, tranche 21).
   **1 264 px contre 155.** Trois variantes écrites et mesurées, aucune ne
   referme : projeter (1 265), omettre les disques traversants (2 701), projeter
   + triangles d'aire nulle + chevauchement 0,7 px (1 264). Le gain reste
   restreint à son domaine prouvé (l'opaque) tant que Reda n'a pas tranché.
5. **Le résidu de 4 px du liseré** (leçon n°69, tranche 21). Cas extrême
   r/R = 0,89. Le bord extérieur d'un ruban qui se recouvre lui-même n'est pas
   entièrement porté par les disques : le fermer exige de clipper les quads par
   APPARTENANCE, pas par plan. **ESTIMÉ en tranche 21 (2026-07-30), et le mur
   RESTE DEBOUT.** L'estimation a déplacé la nature du problème : ce n'est pas
   un critère à trouver, c'est une INFORMATION QUI MANQUE. L'encre qui déborde
   dans ce régime appartient aux DEUX morceaux à la fois (le ruban revient sur
   lui-même par-dessus le plan de coupe), donc savoir s'il faut la rabattre
   suppose de savoir ce que le morceau VOISIN fournit au même pixel — et
   `tessellateStroke` tessellise UN tracé, sur le chemin chaud, depuis des
   tampons de module. Les deux seules façons de la lui donner : un vrai booléen
   de polygones (Clipper2 — changement d'architecture) ou un couplage
   inter-traits dans le tessellateur, qui rouvre la leçon n°47 et la recuisson
   LOD. Plus un obstacle de PREUVE indépendant du coût : le résultat ne se juge
   qu'au cas extrême, à ×6 et ×40, après aller-retour de zoom. À rouvrir si Reda
   le VOIT à l'usage, comme un chantier à part.
   **CHIFFRE RÉÉCRIT par la mesure (2026-07-30)** : à la géométrie exacte du mur,
   la coupe nette rend **23 px** contre **5** pour un bout arrondi — et non 4. Mais
   17 de ces 23 GAGNENT de l'alpha contre 6 qui en perdent, la pire baisse est
   identique des deux côtés (64) et la bande contiguë de perte fait 2 colonnes :
   le résidu n'est pas une perte d'encre, c'est un gain de couverture. Le mur
   change donc de nature autant que de chiffre.
6. **Le culling axe-aligné contre la rotation** (tranche 23). **Jusqu'à ×2 de
   surface requêtée à 45°** : c'est le seul endroit de la vague où une
   fonctionnalité change le COÛT du chemin chaud, et le seul où le budget de
   8,33 ms/frame peut être mis en défaut.
   **PAYÉ en tranche 23 (2026-07-30), et la mesure a déplacé le mur.** Le chiffre
   est juste — ×2,029 de surface et 2 443 → 4 806 items à 45°, à 100 000 traits —
   mais le COÛT n'était pas la difficulté : +0,7 ms de médiane sur `refresh`,
   ×1,05 de chunks visibles, rien du tout dans la boucle de layout. Ce que
   l'AABB cassait vraiment, c'est la **décision de densité** : le seuil
   `MAX_MOUNTED` était franchi par les items des COINS, et `farMode` basculait
   VRAI de 15° à 60° au même zoom où il reste faux à 0° et 90° — le moteur
   affichait des tuiles à l'échelle de travail (leçon n°31) parce que la fenêtre
   était penchée. Remède : la requête PAR QUAD que la rangée annonçait (deux axes
   de séparation de plus, au nœud et à l'item, `null` à angle 0). Le compte
   visible redevient invariant par rotation, comme l'aire de la fenêtre l'impose.
   **Ce qui reste ouvert** : le budget de 8,33 ms lui-même n'est pas mesurable au
   banc (rasterizer logiciel) — c'est le gate de Reda, sous la T24, qui le dira.
7. **PAYÉ en tranche 12 — les `order` ne se recompactaient jamais tout seuls.**
   Plancher ~**1,2 M d'unités**. Le diagnostic était juste ; ce que la mesure a
   ajouté, c'est QUI creuse les trous : pas la découpe (les morceaux PARTAGENT le
   créneau du parent, et le parent reste dans `strokes[]`), mais la **purge d'un
   rechargement**, qui fait disparaître l'ordre des effacés pendant que les ids,
   eux, se compactent. Aucun geste de session ne rend donc les ordres épars —
   d'où une routine qui vit au CHARGEMENT et nulle part ailleurs. Mesuré :
   200 traits dessinés, 100 effacés, rechargés → 99 créneaux perdus sur 199,
   rendus en 0,10 ms. Arrange (13) appellera `__encre.compressOrders` à son seuil.
8. **Distort n'est pas une similitude** (tranche 18). Au lâcher, la 3E réécrit
   les POINTS avec un facteur d'échelle unique (`drawZoom/s`, ou `drawZoom/√(sx·sy)`
   en non uniforme). Une homographie n'en a pas — et le rayon baké par point
   (`bakedRadius`) ne se multiplie plus par un scalaire. Ou on livre Distort sans
   fidélité de largeur (et on l'écrit), ou on paie un rayon par point recalculé.
9. **Le Ruler Snap déplace l'encre sous la pointe** (tranche 19). Accrocher le
   premier point au posé contredit la règle n°1 du projet. Défaut éteint,
   arbitrage de ressenti. **CHIFFRÉ en tranche 19, et le mur reste debout** : le
   premier point saute de **5 px** dans le banc, plafonné par le seuil
   (`ACCROCHE_TRAIT_PX` = 10 px écran), pour se poser à **0,0000 px** de la ligne
   centrale du voisin. Ce n'est pas un défaut à corriger, c'est la fonction
   elle-même — d'où l'extinction par défaut et la question posée à Reda plutôt
   qu'un dosage choisi à sa place. Ce que la tranche a pu fermer, en revanche,
   c'est le COÛT : l'index n'est interrogé qu'au posé et au relâché (**2 requêtes
   pour 200 mouvements**, contre-preuve à 202), donc allumer le réglage ne met
   rien de plus dans le chemin pointeur→pixel.
10. ~~**L'historique de `outil-cutter` porte 97 Mo de contexte**~~ (tranche 20).
    **MUR LEVÉ le 2026-08-02** : l'historique a été réécrit (`git filter-repo`)
    avant la première poussée sur GitHub — les 234 fichiers sont sortis de TOUS
    les commits, `.git` est passé de 428 Mo à 2,9 Mo, et seuls les 2 commits de
    cette branche ont changé de SHA. **`outil-cutter` est désormais mergeable
    comme n'importe quelle branche.** Ce qui suit reste vrai pour l'histoire de
    la tranche 20, mais ne contraint plus rien. Les artefacts sont conservés
    hors dépôt (Bureau, `encre-sauvegarde-2026-08-02/`).
    Un merge naïf les réintroduirait sur `main`. **CONTOURNÉ en tranche 20, pas
    payé** : les six diffs de `src/` ont été REPORTÉS À LA MAIN (`git show <sha>
    -- src/`), aucun merge, aucun cherry-pick, aucun octet de l'historique de la
    branche n'a bougé. `outil-cutter` reste où elle est ; le mur tient toujours
    pour quiconque serait tenté plus tard.
11. **La branche `cut` du `pointerdown` précède celle du lasso** et elle seule
    porte le hit-test de la boîte : manipuler un résultat de coupe exige
    aujourd'hui de changer d'outil. C'est l'ordre des branches qu'il faut
    reprendre en tranche 3, pas ajouter un cas de plus. **PAYÉ en tranche 3, et
    la tranche 20 l'a VÉRIFIÉ par l'usage** : la lame est entrée dans
    `estOutilSelection` sans une ligne au hit-test de la boîte, et l'exception
    `poseDesigne` que les Ciseaux avaient ouverte l'a accueillie en un terme.
    C'est la forme la plus utile de preuve pour un mur de ce genre — le second
    outil qui s'ajoute sans rien rouvrir.
12. **Le garde anti-redécoupe FUIT sur document dense** (leçon n°62) : à
    100 000 traits, rejouer le même lasso créait 62 puis 36 morceaux. La découpe
    différée était censée l'avoir fermé structurellement. **REMESURÉ en tranche 2
    (2026-07-30) : elle ne l'a pas fermé.** 39 morceaux à la passe 1 (légitime),
    puis **20, puis 11**, dès lors que chaque passe est MATÉRIALISÉE par un vrai
    geste — c'est-à-dire le cas réel. Ce qu'elle a supprimé, c'est
    l'accumulation du lasso SEUL, qui ne mute plus rien : la moitié qui ne
    coûtait rien. Le mur reste debout, avec son chiffre à jour, et il précède
    désormais les Ciseaux (tranche 10), qui appelleront la même primitive.
    **TRANCHE 2bis (2026-07-30) : abaissé à 9 puis 6, pas abattu — et sa NATURE
    a changé.** Le garde d'arc tue la classe des lamelles sous-pixel (refus à
    arc = 0, majoritaires à la passe 2). Ce qui reste a des arcs de 52 à 179 px
    de dessin et ne déplace **pas un pixel** (passe 2 bit-identique, 85 259 px
    d'encre) : c'est du churn de document pur. L'analyse à corriger est celle-ci
    — une découpe ne RETIRE jamais rien (le tronçon extérieur devient un
    morceau, les deux se touchent), donc l'invisibilité ne dit rien de la
    longueur d'arc, et la question qui ferme n'est pas géométrique mais
    d'IDENTITÉ : « cette frontière sépare-t-elle quelque chose que la découpe
    précédente n'avait pas déjà séparé ? ». Piste : marquer les frontières déjà
    coupées (les morceaux portent déjà `capStart`/`capEnd`), pas régler un seuil.

## Ordre : pourquoi celui-là

**Le bloc A d'abord, parce qu'il conditionne le JUGEMENT.** La tranche 1 n'est
pas la plus intéressante, c'est la plus urgente : tant qu'une sélection rend
251/255 sur de l'opaque, Reda ne peut pas dire si les vingt tranches suivantes
fonctionnent — une sélection réussie et une sélection ratée sont le même écran.
C'est la leçon du cutter, en toutes lettres : « une coupe réussie est invisible
ET muette, donc indistinguable d'un échec ». On ne recommence pas.

**La tranche 2 avant tout le reste, parce que le chemin est PARTAGÉ.** La
frontière reconstruite chaque frame et `segLineCrossings` servent au lasso comme
à la lame ; les corriger après avoir empilé six modes de sélection dessus, c'est
payer le même travail six fois. Et c'est le moment de remesurer la fuite du garde
anti-redécoupe : la découpe différée est censée l'avoir fermée, personne ne l'a
vérifié, et toutes les tranches de découpe qui suivent en dépendent.

**La tranche 3 avant les modes, parce que le comparatif le dit :** le
clic-sélection est « prérequis de gestes de tout le reste de la vague 6 ». Il
sort d'une branche déjà testée par Reda, donc c'est du démerge, pas de
l'invention — le meilleur usage possible de la troisième place.

**Le bloc B ensuite, du moins cher au plus subtil.** Rectangle et ellipse se
ramènent à un polygone et héritent de tout ; le freehand repris et le polygonal
sont le même chemin de points ; l'automatique et l'attribut sont un balayage de
tableau. Les **booléens arrivent après les modes** et pas avant : composer des
ensembles n'a de sens qu'une fois qu'il existe plusieurs façons d'en produire, et
c'est là qu'on découvre le vrai cas dur (Remove sur un trait déjà à cheval).
Feather et hachures ferment le bloc parce qu'ils portent sur le RENDU de ce que
les six tranches précédentes ont défini.

**Le bloc C est ordonné par les dépendances de données, pas par l'UI.**
`Compress ZIndexes` (12) précède `Arrange` (13) parce que la commande consomme
les créneaux que la routine libère — les livrer dans l'autre sens, c'est livrer
une commande qui épuise une réserve dont personne ne s'occupe. Les Ciseaux (10)
ouvrent le bloc parce qu'ils ne coûtent presque rien (cas dégénéré d'une
primitive gatée) et que Join (11) est leur contrepartie obligée : un outil qui
coupe sans outil qui recolle est une asymétrie que l'utilisateur paie.

**Le bloc D regroupe ce qui touche la boîte de transform et l'accrochage**, deux
sujets qui partagent leur signalétique. Distort (18) suit les modes explicites
(17) parce qu'il est un mode de plus dans le sélecteur que 17 installe.

**Le bloc E en dernier, et dans cet ordre-là.** Le cutter (20-21) revient sur une
base assainie : le rouvrir en tranche 4 aurait signifié refaire sa dette sur du
code qui bouge encore. La rotation (22-24) ferme la vague parce que c'est le seul
chantier qui touche le CHEMIN CHAUD — même discipline qu'en vague 4, où
tilt/azimut et prédiction d'entrée étaient volontairement en 13-14 « pour ne pas
fragiliser le reste de la vague ». Ses trois tranches sont découpées par NATURE
de risque et non par fonctionnalité : le modèle (22, bit-identique à angle 0,
zéro geste livré), le coût (23, la mesure qui décide), puis seulement le geste
(24). Si le budget manque, on s'arrête après 23 sans rien laisser de cassé — la
rotation n'existe simplement pas encore pour l'utilisateur.

## La règle UX de Reda, appliquée à cette vague

« Tout doit s'ouvrir, se fermer et se naviguer simplement ; jamais d'état sans
indicateur ni sortie. » Cette vague est celle qui en crée le plus, parce qu'une
sélection EST un état. Les vérifications à faire à chaque tranche :

- **Un mode de sélection actif se voit** (le sélecteur montre lequel), et
  Échap ramène toujours au repos.
- **Un chemin de sélection en cours** (freehand repris, polygonal) affiche où il
  en est et comment le fermer — un chemin ouvert oublié est un état muet.
- **Un booléen armé par modificateur a AUSSI son bouton** : un modificateur seul
  est un état qu'on ne voit pas.
- **Une sélection vide se dit.** Après un clic dans le vide, un Remove qui vide
  l'ensemble, ou une coupe qui ne croise rien : un toast NOMMÉ (leçon n°64), pas
  un écran qui n'a pas changé.
- **Un calque verrouillé refuse en le disant** — sinon un trait qui n'apparaît
  pas est indiscernable d'un bug de rendu.
- **Un canevas tourné a sa pastille de retour à 0°** (tranche 24) : sans elle,
  c'est l'exemple type de l'état sans sortie.
- **Un échec de portée se nomme** : « rien à couper sur le calque actif » plutôt
  que rien du tout, comme le cutter le fait déjà.

## En fin de vague

1. Rédiger l'« ordre de passage conseillé » de `docs/tests-vague6.md`, sur le
   modèle du § DOSSIER DE GATE de `docs/tests-vague4.md` : le NEUTRE d'abord —
   dessiner deux minutes, puis faire **un lasso simple et déplacer**, le geste
   de la 3E qu'il a validé le 2026-07-22 et qui doit être intact.
2. Lui soumettre les arbitrages listés en tête de `docs/tests-vague6.md` (les
   deux hérités du cutter, les quatre ouverts par le cadrage).
3. Merge de `vague6-selections` **seulement** après son « c'est bon » — et pour
   le cutter, décider à ce moment-là du sort de l'historique de la branche
   `outil-cutter` (mur n°10).
