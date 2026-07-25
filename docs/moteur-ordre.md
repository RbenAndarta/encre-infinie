# Moteur-ordre — découpler l'ordre d'empilement de l'`id`

> Chantier ouvert 2026-07-22 (reco Opus 4.8, feu vert Reda « je suis ta reco »).
> Pierre angulaire pour REFAIRE la découpe partielle proprement (revert de 3F.1,
> leçon 56) et débloquer une sélection « diverse » (multi-morceaux, booléens,
> plus tard plages de points). Branche `moteur-ordre` (depuis `main` 3E + gomme
> 4.1). NON mergé sur `main` tant que le résultat VISIBLE (sélection) n'est pas
> validé par Reda.

## Le problème

`id` est TRIPLEMENT couplé : numéro de création = **zIndex/profondeur**
(`depthFor`, portée gomme) = **index de `strokes[]`** (identité). Donc découper
un trait (créer des morceaux à ids neufs, en haut) casse l'empilement, la gomme
(dé-gommage, leçon 56) et l'ordre des recouvrements. On ne peut pas insérer un
id « entre » deux existants (c'est un index de tableau).

## La solution : un champ `order` flottant, séparé de `id`

- `id` = **IDENTITÉ** pure : index `strokes[]`, clefs persistance / index spatial
  / slots de chunk / byStroke / history. Immuable, unique.
- `order` = **ORDRE D'EMPILEMENT** : pilote profondeur, zIndex, portée de gomme,
  contiguïté de recuisson, tri de tuile. Flottant. `order = id` à la création ;
  à la DÉCOUPE, les morceaux héritent `order = parent.order + ε·i` → ils se
  glissent dans le créneau du parent (empilement + gomme préservés).

## Confirmation empirique (analyse native EP 2.0.7, 2026-07-24)

Une analyse du bundle Endless Paper 2.0.7 (par Codex, dossier SÉPARÉ hors dépôt
`~/Bureau - MacBook Air de Reda/endless paper ` — **avec espace final**) a été
menée **sans rien déchiffrer** : ressources non chiffrées du bundle, table
d'imports `__LINKEDIT`, `default.metallib`, NIB/storyboards, syslog de l'iPad,
viewer WebXP public. FairPlay chiffre `0x4000`→`0xC6C000` ; ce n'a pas été
touché, et ça n'a rien coûté au résultat.

**Leur panneau de diagnostic contient `Compress ZIndexes` et `Fix Broken
ZIndexes`.** Ces deux boutons prouvent la conception ci-dessous :

- « Compress » n'aurait rien à compresser si le z-index dérivait de l'ordre de
  création (déjà dense) → leur ordre est **creux, avec des trous** ;
- « Fix Broken » n'aurait aucun sens sur un ordre calculé → c'est un **état de
  document autoritaire, découplé de l'identité** ;
- c'est une **maintenance différée** dans des réglages, pas un coût par
  insertion → insérer entre deux objets est gratuit, la recompaction est rare.

Conséquences pour le Temps 2 : garder `order` **creux** (pas dense), ne JAMAIS
recompacter au chargement (ce serait muter le document — récidive de la leçon
36, qui autorise la compaction des `id` mais pas des `order`), et prévoir une
recompaction **explicite et différée** plutôt qu'une renumérotation à chaud.

Autres points utiles : ordre à deux étages chez eux (4 calques FIXES `1 Bottom`
→ `4 Top` + z-index fin par objet — on est déjà au-delà côté calques) ; picking
GPU hors écran (`computeDoesPickVertex/Fragment`) ; persistance par **journal
d'événements** (`Record Events`, `lastSavedLogOffset`, révisions) ; tuiles
confirmées à l'exécution (`tile count: 10414`, 297 avec contenu, tuile GPU max
512 pt) + `Move Origin`/`Prune Tiles` = même forme que notre moteur chunké.

**Clipper2** (booléens/offsets de polygones, open source) est dans leurs
dépendances, avec libtess2, Cu2qu, VTracer, xxHash. C'est la brique qui manque
au point 5 ci-dessous (clip robuste de la polyligne) et à la « sélection
diverse » (lasso booléen Add/Remove/Invert). À évaluer en portage WASM/JS.
⚠️ Clipper2 fait la GÉOMÉTRIE seule : il ne règle ni la pression (point 3) ni
l'ordre (point 4) — les trois pièces ensemble font la découpe correcte.

## Temps 1 — plomberie BIT-IDENTIQUE ✅ (commit de368f0)

Champ `order` (= id) routé partout où l'ordre se calcule : `depthFor(order)`,
`zTarget = bande + order`, contiguïté (`firstOrder`/`lastOrder`, routage tête,
`maxOrder`), portée gomme (ERASE_Z + `depthFor(order)`), zIndex des meshes
(`meshFromGeo(…, order)`), tri de montage + 3 tris de calque. Identité gardée
sur `id`. Comme `order === id`, rendu **bit-identique** — vérifié au banc
(opaque récent-dessus, translucide stable après ajout = leçon 40, gomme,
?seed=100000 dense + perf) ; hot-path-guard RAS.

**2 sites d'ordre laissés sur `id` en Temps 1** (bit-identiques, `id`=`order`),
car l'`id` y sert À LA FOIS de clé de tri ET de lookup (`strokes[id]`) :
`chunkfield.ts` tri de recuisson (`ids.sort`) et `tiles.ts` cuisson de tuile
(clé composite `layerOrder·2³² + id`). Commentés « TEMPS 2 ».

## Temps 2 — la découpe refaite (VISIBLE, à gater par Reda)

1. ✅ **Séparer tri-ordre / lookup-id** aux 2 sites couplés (chunkfield
   recuisson + tiles). FAIT — nouveau module `src/order.ts` :
   - **le contrat numérique d'`order`** : `0 ≤ order < ORDER_MAX`, multiple de
     `1/ORDER_UNIT` (1/64). C'est la version « point-fixe » des deux options
     envisagées, retenue sur MESURE : la permutation d'indices par comparateur
     coûte 13 ms à 60 000 traits (une frame perdue dans un chemin budgété),
     là où un tri par base sur clé entière coûte 1,15 ms — moins que les
     3,9 ms du tri natif qu'il remplace ;
   - `sortIdsByOrder` (comparateur, général) pour la recuisson de cellule
     (petits lots, un ChunkField = un calque, donc pas de dimension calque) ;
   - `sortIdsByLayerThenOrder` (tri par base, permutation d'indices) pour la
     cuisson de tuile, qui cuit à plat (calque puis ordre). **4 passes de
     8 bits, pas 2 de 16** : à 65 536 seaux le balayage des seaux coûte
     0,125 ms par appel QUELLE QUE SOIT la taille, or la tuile éparse est le
     cas courant (relevé par la garde du chemin chaud). À 256 seaux le tri
     est meilleur que l'ancien sur TOUT le domaine → aucun seuil, aucun
     second chemin jamais exercé ;
   - **repli explicite** si le contrat est dépassé (comparateur, correct et
     plus lent) + compteur `__encre.state().orderFallbacks` — un repli doit
     rester mesurable, pas seulement signalé (leçon n°30) ;
   - **preuve de non-régression dans le code** : `orderSortSelfTest`
     (`__encre.orderSort()`) vérifie que le tri par base ≡ le comparateur de
     référence sur des `order` FRACTIONNAIRES, ET ≡ l'ancienne clé composite
     `layerOrder·2³² + id` tant que `order === id`.

   À VERROUILLER au point 4 : `chunkfield.ts` porte des sentinelles
   `lastOrder = -1` / `prevMax = -1` (`firstAppend = entry.lastOrder === -1`)
   qui supposent `order ≥ 0` sans le vérifier — seul `tiles.ts` teste la
   borne. Le dimensionnement de ε devra la garantir.
   Banc de la sous-tranche 1 (`?seed=1` puis `?seed=100000`, caméra ÉPINGLÉE —
   sinon le lissage exponentiel la fait dériver et les points sondés sortent
   de l'écran) : empilement opaque correct, croisement translucide
   BIT-IDENTIQUE sur deux vagues de recuisson (leçon n°40), undo→blanc→redo
   identique au pixel (leçon n°41), gomme qui creuse jusqu'au papier et undo
   qui restaure, `?legacy=1` OK, zéro erreur console, `orderFallbacks = 0`.
   A/B de perf à 100 000 traits (2 runs par variante, dézoom + rezoom
   chronométrés frame par frame) : les deux variantes sont **dans le bruit
   l'une de l'autre** — pas de régression, et le gain du tri lui-même se lit
   au micro-banc, pas dans ce scénario où la cuisson domine.

2. **Profondeur des morceaux (garde)** : `depthFor` = `1 − (order+1)·8e-7` ≈ 6,7
   quanta D24 entre deux `order` ENTIERS. Deux `order` séparés de ε donnent
   Δprofondeur `ε·8e-7`, qui ne franchit un quantum que si **ε ≳ 0,15**. Les
   morceaux d'UN trait sont disjoints (sûrs) ; le risque est entre traits
   DIFFÉRENTS qui se chevauchent après plusieurs re-découpes. → **borner
   ε ≳ 0,15**, OU **renormaliser les `order` en entiers par recuisson** (déjà
   anticipé dans le commentaire de `depthFor`), OU pas plus grand / D32F.
3. ✅ **RAYON baké par point** — FAIT (2026-07-25). Le plan disait « pression
   bakée » ; c'était insuffisant, et la version pression a été écrite, mesurée
   « neutre », puis REJETÉE (leçon n°59). La largeur dépend du tracé ENTIER par
   **trois** canaux, pas un :
   - la récurrence de pression simulée (souris/trackpad) — le seul que la
     pression couvre ;
   - les **fuseaux d'extrémité**, fonction de la longueur parcourue : chaque
     morceau se re-pinçait à ses deux bouts (rayon 0,05 px = r/24, « chapelet
     de saucisses »). Ce défaut frappe AUSSI les tracés au stylet, qui n'ont
     pourtant aucune pression à baker — mesuré ×74 d'écart local de largeur ;
   - le lissage **streamline**.

   Et le rebakage de la pression n'était même pas neutre : perfect-freehand
   SAUTE les premiers points tant que la longueur parcourue n'atteint pas
   `size`, et la distance enregistrée ne permet pas de reconstituer le saut —
   sur un geste humain à départ lent, un point disparaît et la ligne centrale
   glisse de 9,8 px. (Invisible sur mes premiers tracés de test, synthétiques
   à espacement uniforme : le régime où le défaut n'existe pas.)

   Solution retenue : **baker la grandeur FINALE**. `bakeRadius()` renvoie
   `(x, y, rayon)` ; le drapeau `bakedRadius` fait prendre ces points tels
   quels par la passe 1 (`buildProfile`) — plus aucun appel à perfect-freehand,
   donc plus de lissage, de pression, de fuseau ni de longueur parcourue. Rien
   ne dépend plus du RESTE du tracé : exact PAR CONSTRUCTION, et non plus
   « exact sur les cas que le banc couvre ». Le rayon est stocké à l'échelle 1
   et sans le plancher 0,05 px, le Thickness Lock le remettant à l'échelle au
   rendu via `radiusScale`. Bénéfice de bord : les **bords francs** exigés au
   point 5 sont acquis d'avance (un morceau du milieu n'a plus de fuseau).

   **Effet de bord CORRIGÉ, à montrer à Reda (leçon n°60)** : mettre les deux
   chemins en regard a révélé que le **verrou d'épaisseur était faux**. Il
   passait par `size × mult`, or `size` sert aussi de seuil à perfect-freehand
   et de dénominateur à la pression simulée — l'épaisseur à l'écran dérivait de
   ±205 % (elle TRIPLAIT à ×2 de zoom) et la ligne centrale se dégradait
   (78 → 61 points). Le facteur passe désormais par `radiusScale`, appliqué en
   fin de calcul du rayon : épaisseur à l'écran constante à ±0,0000 %, et les
   deux chemins coïncident au demi-ulp float32. Les traits NON verrouillés sont
   inchangés (`scale = 1`), vérifié au pixel.

   Mesuré (`__encre.bake()`, 5 tracés dont un départ lent et un stylet) :
   `ecartSommets`, `ecartPosition`, `ecartRayon` = 0 partout ; découpe en 12 →
   écart LOCAL de largeur naïf ×1,4 à ×74,4 contre **×1,0000** baké, aire
   d'encre ×1,0000. La métrique elle-même a dû être refaite deux fois (leçon
   n°59) : une moyenne fausse le dénominateur (points de jonction partagés),
   une somme de pressions est aveugle aux fuseaux — seul l'écart LOCAL voit le
   défaut, qu'une aire globale masque à ×1,01.
4. ✅ **Persistance** — FAIT (2026-07-25). Schéma `v:3`, champ `order`
   OPTIONNEL ; à la lecture, `order = rec.order ?? rec.id` — l'id
   **ENREGISTRÉ**, jamais le nouveau (il vient d'être compacté).

   Le vrai piège de cette sous-tranche n'était pas la sérialisation, c'était
   sa conséquence : **au chargement les ids sont compactés (leçon n°36,
   obligatoire) mais les `order` ne le sont PAS** — ils restent creux, avec
   les trous des traits purgés. Un trait neuf ne peut donc plus prendre
   `strokes.length` comme ordre : il s'insérerait AU MILIEU de la pile. D'où
   un **compteur de document `nextOrder`** (main.ts, en tête de module —
   leçon n°11) et un `orderOverride` sur `addStroke` réservé à la
   restauration. Mesuré : document d'ordres 0..9 dont 8 traits supprimés →
   rechargement → ids `0,1` / ordres `0,9` / trait neuf à l'ordre **10**,
   par-dessus (avec l'ancien schéma il aurait pris l'ordre 2, donc SOUS un
   trait existant).

   Troisième site couplé trouvé au passage : `persist.init()` triait les
   enregistrements lus **par id**, or cet ordre d'itération FIXE les nouveaux
   ids — il trie désormais par `order`, pour que les ids compactés suivent la
   pile (bit-identique tant qu'aucun trait n'est découpé).

   Migration vérifiée : document `v:2` à ids épars `0,4,17` → ordres
   `0,4,17`, ids `0,1,2`, base réécrite en `v:3`, empilement conservé. Gomme
   vérifiée aussi (le trou reste à sa place au pixel après rechargement) —
   c'est le cas qui compte, une gomme n'entame que les `order` inférieurs.

   **Dérive à surveiller** : les `order` ne se recompactent jamais tout seuls
   (dessiner 1000, en effacer 900, recharger → 100 traits d'ordres jusqu'à
   1000). Les deux amplificateurs NETS sont la **fusion vers le bas** et
   **couper → calque** : ils consomment N `order` ET détruisent N traits, donc
   le compteur monte sans que le document grossisse — et ça persiste
   désormais entre sessions. Ordre de grandeur : ~1 200 fusions d'un calque de
   1 000 traits atteignent le plancher de profondeur (`Chunk.depthFor`,
   ~1,2 M). Aucun chemin par frame (vérifié : `addStroke` n'est atteint que
   par `endStroke` sur `pointerup`, Fill, semis, chargement, 3 copies).
   Une recompaction EXPLICITE et différée est à prévoir — jamais à chaud — et
   son déclencheur doit être `nextOrder` **en absolu**, pas son écart avec
   `strokes.length` (cet écart mélange deux unités et s'inversera dès la
   découpe : un morceau prend un `order` fractionnaire, donc `strokes.length`
   avance sans que `nextOrder` bouge). Suivi : `__encre.state().nextOrder` et
   `.plancherOrdre`. C'est exactement le couple `Compress ZIndexes` /
   `Fix Broken ZIndexes` d'Endless Paper (§ ci-dessus).

   **Contrainte dure pour le point 2 (dimensionnement de ε)** : `ORDER_UNIT`
   = 64 ne laisse que **63 créneaux** entre deux `order` entiers. Un trait
   recoupé plus de ~64 fois épuise son créneau et produit des ÉGALITÉS
   d'`order` (ordre indéterminé). ε doit être dimensionné là-dessus, ou le
   créneau renormalisé à la découpe.

   **Trouvé au passage, HORS de cette tranche (pré-existant, pas une
   régression — à trancher avec Reda)** : à la **fusion vers le bas**, le bloc
   fusionné atterrit au-dessus de l'encre préexistante du calque destination,
   donc une gomme du calque du haut reçoit un `order` supérieur à cette encre
   et se met à la mordre. Procreate ne fait pas ça (là-bas la gomme de A rend
   A transparent, elle ne touche pas B). Protocole de reproduction : calque A
   = un trait + une gomme par-dessus ; calque B = un trait passant SOUS la
   zone gommée ; fusionner A vers B ; le trait de B doit rester intact.
4bis. ✅ **`order` HÉRITÉ par les morceaux** — FAIT (2026-07-25), c'est LE fix du
   dé-gommage (leçon n°56b). `allocateSplitOrders` : le premier morceau garde
   EXACTEMENT l'ordre du parent, les suivants s'étalent au-dessus sans jamais
   atteindre le trait suivant. `splitStroke` (main.ts) est la primitive unique ;
   le point 5 lui fournira la géométrie du lasso. Op d'historique `split`
   reprise de `tranche-3f` (bit-exacte : rien n'est détruit).

   Mesuré : ligne + gomme au milieu + découpe en 5 → ordres `1, 1.125, 1.25,
   1.375, 1.5`, tous sous la gomme (2) → **le trou TIENT**, undo/redo
   identiques au pixel. CONTRE-PREUVE par actions réelles : un trait NEUF posé
   sur le trou n'est PAS effacé — c'est le comportement des morceaux de la
   3F.1, donc le test discrimine. Zigzag découpé en 13 vs témoin intact :
   visuellement indiscernables. Chaîne avec la persistance : rechargement → ids
   compactés, ordres fractionnaires préservés, la gomme se range en DERNIER
   malgré l'id le plus élevé, le trou survit.

   **DÉFAUT TROUVÉ, à traiter au point 5 — la COUTURE des translucides.**
   Découper un surligneur laisse une trace plus CLAIRE à chaque jonction
   (alpha 213 → 178 sur ~4 px). Mesuré linéaire en nombre de coupures
   (2 morceaux → 4 px, 3 → 8, 6 → 20, 12 → 44) et d'amplitude CONSTANTE quelle
   que soit la distance d'`order` : ce n'est donc pas un problème de
   profondeur. Cause : le surligneur a `tip: 'flat'`, qui **supprime les
   disques d'EXTRÉMITÉ** ; une coupure crée deux extrémités neuves au même
   point, donc le disque qui s'y trouvait disparaît. Correctif au point 5 :
   un morceau doit savoir lequel de ses bouts est une COUPURE (garder le
   disque, ne pas poser le cap carré) et lequel est une vraie extrémité —
   l'idée de « bord franc » que la 3F.1 appliquait déjà au fuseau, étendue à
   l'embout.

   Hypothèse concurrente RÉFUTÉE par la mesure, à ne pas ressortir : la garde
   du chemin chaud prévoyait l'inverse — des jonctions plus SOMBRES, le disque
   partagé étant blendé deux fois quand les morceaux sont séparés en
   profondeur (+55 % d'alpha attendus). Relevé sur profil dense aux
   espacements 0,5 / 0,125 / 0,03125 : **zéro** pixel plus sombre dans les
   trois cas, y compris à 0,5 où le doublement était prédit à 100 %. Seuls des
   pixels plus CLAIRS, à −35 constant. Corollaire de méthode : une prédiction
   analytique sur le depth buffer ne remplace pas une lecture de pixels — et
   ma première mesure ne relevait que les écarts négatifs, donc elle n'aurait
   pas su départager. Toujours relever les deux signes.

5. ✅ **Découpe au lasso** — FAIT (2026-07-25). Clip de la polyligne BAKÉE
   (x, y, RAYON) contre le lasso : le rayon s'interpole à la coupure, ce qui
   est la bonne grandeur depuis le point 3. Un trait à cheval est remplacé par
   ses morceaux ; seuls ceux de l'INTÉRIEUR entrent dans la sélection. Op
   d'historique `split` bit-exacte.

   **Preuve principale** : profil complet du trait (22 px de haut × 890 px de
   long) comparé avant/après une découpe en 3 → **0 colonne différente sur
   445**. La découpe est rigoureusement invisible.

   Trois défauts trouvés et corrigés en route :
   - **ordre PARTAGÉ, pas étalé** (leçon n°61) : des `order` distincts séparent
     les morceaux en PROFONDEUR, et leurs recouvrements de jonction se blendent
     alors deux fois — demi-disque plus sombre à chaque coupure (+55 % d'alpha
     sur un surligneur). Le partage les remet dans le régime d'un trait unique,
     où le depth buffer rejette les auto-recouvrements ;
   - **embout de coupure** : un bout tranché n'est pas une extrémité. L'embout
     plat y supprimait son disque des DEUX côtés → couture plus claire (−35).
     Règle retenue après mesure des trois variantes : embout PLAT → disque de
     fin sauté (celui du morceau suivant fournit la jonction, et une vraie
     extrémité reçoit son cap carré) ; embout ROND → rien n'est jamais sauté,
     pour qu'un morceau DÉPLACÉ garde son bout arrondi au lieu de finir tronqué
     à plat. Mesuré : 0 assombrissement, contre +35 avec deux disques ;
   - **relâché du lasso à 3,5 s** sur document dense (relevé par la garde) : la
     classification dedans/dehors ne sortait jamais en avance pour un trait
     entièrement DEHORS — le cas majoritaire sur 20 000 candidats — et copiait
     le polygone par candidat (~96 Mo transitoires). Rejet par bbox du lasso
     d'abord (implication exacte, pas une heuristique) + classification en px
     ÉCRAN, le repère local n'étant calculé que pour les traits à cheval.
     Mesuré : **10,4 ms** au relâché sur 100 000 traits, lasso de 300 sommets,
     67 morceaux créés, 50 sélectionnés.

   Et un garde : **rejouer le même lasso ne redécoupe plus**. Les bouts d'un
   morceau déjà coupé tombent EXACTEMENT sur le bord du polygone, où
   `pointInPoly` est un tirage à pile ou face flottant : le morceau se
   déclarait « à cheval », le clip ne trouvait aucun croisement, et on
   remplaçait quand même le trait par une copie de lui-même (ids neufs, op
   d'historique, écriture disque, bouts coupés repassés en extrémités donc
   changement d'apparence). Une découpe qui ne coupe rien n'est pas une
   découpe. Vérifié : 2e et 3e lasso identiques → 0 trait créé.

   **À FAIRE JUGER PAR REDA** : (a) un geste de SÉLECTION mute désormais le
   document et pousse un pas d'undo que rien à l'écran ne signale — Procreate
   ne fait pas ça ; (b) `pointInPoly` est pair-impair, donc un lasso
   AUTO-INTERSECTANT (fréquent à main levée) crée un trou dans sa propre zone
   de recouvrement, et découpe donc à des endroits non voulus — le remède est
   une règle non-nulle, hors de cette tranche ; (c) en `?legacy=1` les gommes
   restent entières pendant que l'encre autour est découpée (leçon n°53
   violée dans le repli).

## Ensuite (au-delà de Temps 2)

Sélection « diverse » sur cette base : multi-morceaux, **lasso booléen**
(Add/Remove/Invert), puis sélection de plages de points / remodelage. Chaque
cran = une petite tranche gatée. (Édition d'ancres bézier « comme Illustrator »
= autre représentation de tracé, décision à part.)
