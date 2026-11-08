# A99 — un étage DENSE vu depuis lui-même est un écran vide : conception

Agent colordrop, 08/11, pendant la garde 2 d'A97b. Aucune ligne de `src/` n'est écrite.
Les numéros de ligne renvoient à la copie `scratchpad/colordrop/a97b2`, c'est-à-dire
d6b079b plus le patch A97b garde 2. Au NU d6b079b, `main.ts` est décalé d'environ −30
lignes autour de `refreshVisible`. `tiles.ts` n'a pas bougé.

## 0. Le constat, mesuré

Le scénario : `?seed=1`, téléportation à ×5·10⁹, ce qui donne le nœud 1 (étage 1). Pose
à zoom local 1,164, puis N aplats de 1×1 unité au pas de 1,6 dans la vue, tous posés en
un seul `evaluate`. Mesure sur l'export de la vue : pixels VERTS (g − r > 20, g − b > 15)
sur une grille de 2 px. Le patch est servi sur 4303, le NU d6b079b sur 4304. Tout est en
headless sur l'Air 8 Go.

| profondeur | N | farMode | px verts | pire frame « tiles » (perf) |
|---|---|---|---|---|
| étage 1 | 3 000 | faux | 840 | 1,9 ms |
| étage 1 | 3 600 | **vrai** | **0** | **23,4 ms** |
| étage 2 | 3 000 | faux | 840 | 1,5 ms |
| étage 2 | 3 600 | **vrai** | **0** | **73,6 ms** |

Le NU et le patch donnent le même résultat. Avec la mesure de somme < 600 (sonde du
08/11 11:0x), on obtient 1 800 px contre 0, au NU comme au patch. Le défaut a donc deux
faces : l'écran est blanc, ET la frame se dégrade (73 ms de « tiles » à l'étage 2).
La seconde face est mesurée mais pas expliquée (voir § 1.6).

## 1. La cause, au code

### 1.1 Où `farMode` se décide

Dans `refreshVisible` (main.ts:7277-7295), on fait la somme des `indexFor(nd).count(bornes
de la vue dans nd)` sur la CHAÎNE, c'est-à-dire la caméra et ses ancêtres (A97b). Le
résultat est `farMode = densite > MAX_MOUNTED` (3 500, main.ts:626). Le compte est fait
dans le bon référentiel, nœud par nœud, et 3 600 objets du nœud courant suffisent.

Dès que `farMode` est vrai, `refreshVisible` NE MONTE PLUS RIEN : la branche
`if (!farMode)`, à la ligne 7308, est sautée. Les traits du nœud jamais montés (posés en
lot, ou dans une zone froide) n'ont donc pas de chunk. Ceux qui en ont un restent
résidents.

### 1.2 Où les chunks sont cachés

Dans le ticker, main.ts:34221 :
`stack.setFarHidden(farMode && (tiles.coverageComplete || tiles.couvertureVol))`.
`setFarHidden` (layers.ts:2285) éteint TOUS les champs, ceux des nœuds compris. Les
chunks résidents du nœud disparaissent donc dès que les tuiles se déclarent
« couvrantes ».

### 1.3 Où les tuiles choisissent la racine

Il y a un seul `TileField`, construit sur l'index de la RACINE : `new TileField(app.renderer,
index, …)`, main.ts:2379. Ce `index` est celui du nœud 0 (main.ts:2104). Les index des
autres nœuds vivent dans `indexParNoeud` (main.ts:2120).

- **La pose** : `TileField.update(camera, …)` (tiles.ts:1043) lit `camera.zoom`,
  `camera.x/y` et `camera.viewWorldBounds()`. Ce sont des grandeurs COMPOSÉES vers la
  racine (camera.ts:347-358 et 1531). Le niveau vaut `L = levelFor(camera.zoom)`, avec
  zoom = z·2^(32·étage). La grille `tx = ⌊wx·2^L/512⌋` est donc tracée en unités de
  RACINE.
- **La collecte** : `this.index.queryStart(tx·w, ty·w, …)` (tiles.ts:1378) interroge
  l'index racine. Il ne contient aucun objet du nœud, puisque l'invariant d'`indexFor`
  (main.ts:2122-2136) n'y range que des `nd = 0`.
- **Le placement des sprites** : `camera.worldToScreenX(t.tx·tw, …)` et `scale =
  camera.zoom/2^L` (tiles.ts:1340-1343) sont aussi exprimés en racine.

Résultat : les tuiles cuisent un morceau de la RACINE vide à l'endroit de la vue, se
remplissent de papier, et déclarent `coverageComplete`. Les chunks sont cachés (§ 1.2) et
ce qui n'était pas monté ne le sera pas (§ 1.1). L'écran est blanc.

### 1.4 Ce qui manque pour un nœud profond

| pièce | aujourd'hui | ce qu'il faut |
|---|---|---|
| **repère** | pose composée racine (`camera.x/zoom`), f64 en racine | la vue du nœud CAMÉRA (`camera.poserVue(camera.node)` → `vueX/vueY/vueZoom`, angle et cadre inchangés), petite et exacte par construction |
| **index** | `index` racine, figé au constructeur | `indexFor(nd)` (un accesseur passé au constructeur) |
| **clé de tuile** | `` `${L}:${tx}:${ty}` `` | `` `${nd}:${L}:${tx}:${ty}` `` pour nd ≠ 0 ; la clé racine reste INCHANGÉE (bit-identité `?seed=100000`) |
| **invalidation** | `invalidate(wx0, wy0, wx1, wy1, ordre)` : 33 sites dans main.ts, tous avec la bbox du trait **dans les unités de SON nœud** | `invalidate(nd, …)` avec `nd` OBLIGATOIRE : tsc liste les 33 sites, et chaque site route `s.nd ?? 0` (n°66 : la clef et la valeur viennent du même `s`) |
| **effacement** | `clear()` : tout | `clear()` total (fond, chaînes d'écrêtage, chargement) ET `clear(0)` pour le RITE d'origine flottante, qui ne déplace que la racine. Les coordonnées locales d'un nœud sont invariantes par le rite depuis A90, qui translate `(ox, oy)` des enfants : ses tuiles restent justes |
| **gomme et ordre** | tri (calque, ordre), ères et planchers, profondeur de rang : tout intra-tuile | inchangé DANS un nœud. Une gomme du nœud N ne mord que N : c'est déjà une limite de conception (zoom-profond § 4 Q3), et la tuile n'y change rien |
| **ancêtres visibles** | comptés dans la densité, rendus par chunks | **question ouverte** (§ 2.1, R1) |
| **vol (A36)** | `tiles.viser(rect racine, zoom racine)`, main.ts:8000 | une visée dans le nœud d'ARRIVÉE |
| **capture et export** | `tiles.update(camera, …)` en capture, main.ts:34963 | suit d'elle-même si `update` lit la vue du nœud caméra (à vérifier au banc d'export) |

### 1.5 Défaut d'unités latent, déjà là (classe n°50)

Les 33 `tiles.invalidate(s.wx0, …)` passent, pour un trait de nœud, une bbox en unités
de nœud à des tuiles en unités de racine. Exemple : `poserAplat`, main.ts:43165. Le
résultat aujourd'hui est la recuisson inutile de tuiles RACINE sans rapport, ce qui ne
coûte que de la perf. Ce n'est pas faux, car les tuiles racine ne portent pas d'encre de
nœud. Avec des tuiles par nœud, ça devient une erreur de justesse : il faut donc le
paramètre obligatoire de § 1.4.

Les images savent déjà le faire : `if ((s.nd ?? 0) === 0) tiles.imageArrivee(…)`,
main.ts:3554, 24202 et 24245.

### 1.6 Les 73 ms de l'étage 2 (non expliqué)

La garde des indices (tiles.ts:1165, `|tx| < 2⁵²`) devrait couper le tuilage pour une
vue racine à ×2⁶⁴ : x ≈ 3 456 donne des indices d'environ 2⁶⁶. L'écran est pourtant blanc
et « tiles » coûte 73 ms. Je n'ai pas tracé pourquoi : rite qui rebase la racine,
précuisson, ou tuiles de calque D3′a dans le même seau. À élucider dans la tranche a2,
avec la sonde perf du banc (§ 3, cas P).

### 1.7 Autre consommateur racine seulement, hors A99

`TuilesCalque` (D3′a, `src/couverture/tuiles.ts`, construit en main.ts:2434) reçoit
`index` racine et `fieldFor(rec.id, 0)`. Les traits doux d'un nœud n'y sont pas. C'est
une dette sœur, à ne pas mêler.

## 2. Deux remèdes, chiffrés

Les chiffres de perf ci-dessous viennent d'une sonde headless sur l'Air 8 Go. Les aplats
sont posés dans la vue, puis on fait un pan de 60 frames. On prend la médiane de 3 passes
de `perf()` (pire frame).

| lieu | N | refreshVisible | chunks |
|---|---|---|---|
| racine | 1 700 | 2,7 ms | 0,3 ms |
| étage 1 | 1 700 | 1,5 ms | 0,4 ms |
| racine | 3 400 | 3,9 ms | 0,3 ms |
| étage 1 | 3 400 | 3,0 ms | 0,2 ms |

Ordre de grandeur : **~1 ms de `refreshVisible` par millier d'objets visibles**, PAR
FRAME de pan ou de zoom. `refreshVisible` tourne à chaque mouvement de caméra.

### 2.1 (a) Tuiles du champ lointain PAR NŒUD, dans le repère du nœud caméra

**Le principe** : un seul `TileField`, avec un seul LRU et le plafond `MAX_TILES` = 128
PARTAGÉ. `nd` entre dans la clé et le job. `update` lit la vue du nœud caméra et
`indexFor(camera.node)`. Le placement des sprites passe par la même vue (une `VueTuiles`
{x, y, zoom, angle, cadre} que `Camera` sait déjà remplir, comme `VueNoeud` pour les
champs).

**Mémoire** : une tuile = 512² × RGBA8 = 1 Mio. La cible de gomme profondeur-stencil est
unique et partagée.
- Le plafond reste 128 tuiles, soit 128 Mio au pire, comme aujourd'hui : **aucun octet
  de plus**, les tuiles d'un nœud prennent la place de celles d'un autre dans le même
  LRU.
- À la bascule d'étage, les deux jeux coexistent sous ce plafond, et l'ancien s'évince
  par LRU.
- Sur l'Air 8 Go : inchangé par rapport au budget validé.

**Coût par frame** :
- Quand la caméra est à la racine, il ne change pas : une comparaison
  `camera.node === 0` et le même chemin, donc bit-identique.
- En nœud dense, le coût est celui du champ lointain racine : collecte
  `COLLECT_BUDGET`, cuisson `BAKE_BUDGET` par frame, environ 1-3 ms mesurés sur la racine
  dense. On remplace les 23-73 ms mesurés par ce coût-là (à vérifier, cas P).

**Risques** :
- **R1, ancêtres visibles dans une vue de nœud dense (le vrai point de conception).** La
  tuile est OPAQUE (fond papier) et `setFarHidden` éteint tous les champs. Une encre
  d'ancêtre qui traverse la vue profonde serait perdue, par exemple un lavis posé à la
  racine puis détaillé en profondeur, cas probablement FRÉQUENT chez un peintre. Deux voies :
  - (i) n'éteindre QUE les champs du nœud caméra, et laisser les champs des ancêtres
    en chunks par-dessus la tuile. C'est simple, mais l'ORDRE est faux : un ancêtre plus
    ANCIEN (le lavis) passerait au-dessus de l'encre profonde et la couvrirait.
  - (ii) cuire aussi, dans la tuile du nœud, les traits ancêtres visibles, convertis dans
    le repère du nœud. L'ordre est juste, et ils sont peu nombreux (une poignée de
    rubans géants). Mais leurs sommets deviennent énormes en unités de nœud ((x − o)·2³²),
    et la rastérisation f32 d'un triangle géant décale ses BORDS (la classe d'A98). C'est
    juste pour un ruban qui couvre toute la tuile, faux pour un bord qui la traverse.
  - Je ne tranche pas seul. Je propose (ii) restreint en a2 : les ancêtres dont la bbox,
    convertie, COUVRE la tuile s'y écrivent comme un aplat plein à leur rang. Ceux dont
    un bord traverse la vue sont rendus par leurs chunks AU-DESSUS, en limite nommée.
    Banc dédié : un lavis racine sous un étage dense, avec le contrôle de couleur sous les
    aplats.
- **R2, A97c (pioches).** Les pioches lisent `indexFor(nd)`, pas les tuiles : elles ne
  sont pas touchées. À VÉRIFIER : ColorDrop lit-il des pixels rendus (sa détection de
  contour) ? Si oui, en vue dense de nœud, il lirait une tuile, comme à la racine
  aujourd'hui. Ce n'est pas une régression, mais à confirmer au banc ColorDrop.
- **R3, voisins (A97b).** Ils ne se montent que hors `farMode`. Une vue de nœud dense ne
  montre donc pas ses voisins : c'est la dette A97-dense étendue, cohérente et
  déterministe (les écartés sont cachés). Les cuire aussi dans la tuile du nœud caméra est
  une tranche ultérieure, qui SOLDERAIT A97-dense, mais demande la conversion
  voisin→caméra de A97a dans la collecte.
- **R4, rebasage d'origine.** Le rite RACINE fait aujourd'hui `tiles.clear()`. Il doit
  devenir `clear(0)`, sinon chaque rite pendant une visite profonde ferait retomber les
  tuiles du nœud (trou de cuisson). C'est correct dans le nœud parce que le rite
  translate `(ox, oy)` des enfants (A90) et laisse leurs coordonnées locales intactes.
- **R5, bascule d'étage dans une zone dense.** On arrive dans un nœud dont les tuiles sont
  froides, donc la couverture est incomplète et les chunks restent affichés (règle A56).
  Mais en `farMode` rien de neuf ne se monte (§ 1.1), d'où un trou possible le temps de
  la cuisson. Il faut la même règle qu'A56 dans le nœud : on GARDE ce qui est monté tant
  que les tuiles ne couvrent pas, et la précuisson du vol vise le nœud d'arrivée.
- **R6, bit-identité.** La clé racine, le chemin racine et la signature d'`update` sont
  inchangés à la racine. `?seed=100000` et `banc:etage` (NEUTRE) doivent rester au bit.

**Taille** :
- **a1, plomberie INERTE, environ 120 lignes.**
  - `invalidate(nd, …)` obligatoire, avec les 33 sites routés par `s.nd ?? 0`.
  - `nd` dans la clé et le job, `clear(nd?)`, rite → `clear(0)`.
  - `update` toujours racine.
  - Neutre au bit. Le seul effet visible est qu'un trait de nœud n'invalide plus de
    tuile racine, ce qui supprime la recuisson parasite du § 1.5 et est mesurable en
    compte d'invalidations.
- **a2, le rendu, environ 150-200 lignes, tiles.ts surtout.**
  - `update` dans la vue du nœud caméra, plus `indexFor`.
  - `setFarHidden` au périmètre décidé pour R1.
  - A56 dans le nœud.
  - Explication et correction des 73 ms.
  - Banc A99 rouge → vert.
- **a3, environ 100 lignes.**
  - Vol : visée dans le nœud d'arrivée.
  - Capture, export et vignettes en nœud.
  - Optionnel : les voisins dans la tuile, qui soldent A97-dense.

### 2.2 (b) Palliatif : plafond de montage relevé pour le nœud caméra seul

**Le principe** : en nœud ≠ 0, `farMode` se décide sur un plafond plus haut, `k ×
MAX_MOUNTED`. Tout passe par les chunks, et l'ORDRE reste exact (pas de R1).

**Coût par frame** : environ 1 ms de `refreshVisible` par millier d'objets visibles, à
CHAQUE frame de pan ou de zoom.
- k = 2 (7 000) : environ 7 ms. Ça mange presque tout le budget de 8,33 ms à 120 Hz, alors
  que le reste du tick en prend déjà 2,5 (recuisson) + 3 (tuiles) d'après le commentaire
  d'`ajustTick`.
- k = 1,4 (5 000) : environ 5 ms. Le mur ne bouge que de 40 %.

**Mémoire** :
- Chunks : environ 16 o par sommet. Pour 7 000 traits de ~300 sommets, environ 34 Mio,
  ce qui va.
- En LEGACY, des meshes individuels : le garde-fou dur `MAX_MOUNTED × 1,2`
  (main.ts:7793) coupe à 4 200. Il faudrait le relever aussi, sinon le legacy montrerait
  une encre PARTIELLE alors que le chunké montrerait tout. C'est exactement
  l'incohérence que tu viens de refuser pour A97b.

**Risques** :
- Ça ne SOLDE rien : au-delà de k × 3 500 objets, l'écran redevient blanc.
- Les 73 ms de l'étage 2 restent dès que `farMode` passe.
- La variante « en nœud, ne jamais cacher les chunks » (b′) montre ce qui est RÉSIDENT
  seulement, une encre qui dépend de l'historique (zone froide, rechargement). Je ne la
  propose pas, pour la même raison qu'en A97b.

**Taille** : environ 20 lignes, une tranche, plus le banc.

## 3. Le banc rouge proposé : `banc:a99-etage-dense`

Il se joue en trois modes (direct, composite, legacy) et à deux profondeurs (étage 1 et
2). La mesure est l'export de la vue, avec détecteur vert et détecteur de somme notés
tous les deux. Les frames sont pilotées.

- **Prémisse.** 3 400 aplats (sous le plafond) dans l'étage, vus depuis lui : farMode
  faux, encre verte E₀ > 0, avec relevé de sa bbox et de son centre. C'est la vue de
  référence « ×1 du même étage ».
- **Cas Q, densité franchie en posant.** On ajoute 200 aplats par lots de 50, une frame
  par lot : farMode devient vrai. Sur les 30 frames qui suivent le franchissement
  (frames pilotées, ms RÉELLES pour les fondus), on prend à CHAQUE frame la somme des px
  verts DANS la bbox E₀.
  - Oracle : min ≥ 0,8 × E₀, soit **aucun trou à la bascule**.
  - Oracle : la finale est conforme à E₀ à ±25 %, avec centre et bbox à ≤ 3 px.
  - Le raster du champ lointain approche la couverture, d'où la tolérance ; elle est à
    étalonner sur le contrôle racine, jamais posée à la main.
- **Cas Z, densité franchie en dézoomant.** On part de 3 400 aplats en vue partielle
  (zoomé ×4), puis on dézoome ×0,8 par cran jusqu'à voir les 3 600 : même oracle de
  continuité, avec les rayons attendus à l'échelle.
- **CONTRÔLE racine, la contre-preuve que l'oracle est atteignable.** Le même scénario
  à la RACINE doit être VERT au NU. Les tuiles racine fonctionnent : c'est l'étalon de
  la tolérance. S'il est rouge, c'est l'oracle qui est faux, pas le moteur.
- **Témoin.** Au NU d6b079b, Q et Z sont ROUGES aux deux profondeurs (0 px mesuré) et le
  contrôle racine est vert.
- **Cas P, perf déclarée.** Pire frame « tiles » et « refresh » sur un pan de 60 frames
  dans l'étage dense, médiane de 3, comparée au contrôle racine. Aujourd'hui : 23 ms à
  l'étage 1 et 73 ms à l'étage 2.
- **Pour (a), R1.** Un lavis racine (grand aplat ancien) sous l'étage dense. Couleur
  attendue entre les aplats = le lavis, pas le papier ; couleur sur les aplats = le vert.
- **Neutre.** `banc:etage` NEUTRE et `?seed=100000` au bit, contre le témoin NU.

## 4. Ma recommandation

**(a), en trois tranches, sans palliatif (b).**
- (b) déplace le mur sans l'ôter, et paie son déplacement dans le budget de frame :
  ~1 ms par millier d'objets, à chaque frame de pan.
- Pour rester cohérente, (b) doit aussi relever le garde-fou legacy.
- (b) laisse les 73 ms de l'étage 2.

(a) coûte zéro mémoire de plus (LRU partagé), garde la racine au bit, et ferme la classe :
le champ lointain d'un nœud devient celui de la racine, dans son propre repère. Il
corrige en passant le défaut d'unités latent des 33 invalidations (a1).

L'ordre proposé : **a1** (inerte, gardable vite, après la fusion d'A97b et en parallèle
d'A97c, car aucun fichier commun sauf main.ts aux sites d'invalidation), puis **a2**
après ta décision sur R1 (je recommande (ii) restreint), puis **a3**.

À trancher par toi : R1, (i) ou (ii) restreint, et faut-il solder A97-dense dans a3 ou le
laisser en dette.

## 5. Décisions du lead (08/11) et premier contrôle de faisabilité

**Décisions**
1. Remède (a), tuiles par nœud, sans palliatif. Séquence : A97b garde 3 → fusion → a1
   (plomberie inerte + `invalidate(nd, …)` obligatoire, qui ferme aussi le défaut d'unités
   latent n°50, à consigner dans la ligne A99), en parallèle d'A97c → a2 → a3.
2. R1, variante du lead :
   - la tuile du nœud a un fond TRANSPARENT (prémultiplié), avec le papier dessous ;
   - les ancêtres qui COUVRENT la tuile y sont cuits en aplat plein, à leur rang ;
   - les ancêtres dont un bord TRAVERSE la vue restent en chunks, SOUS la tuile.
   - Limite nommée : un ancêtre traversant PLUS RÉCENT que l'encre du nœud passe dessous.
   - Repli : (ii) restreint tel quel, si la variante est infaisable sans coût.
3. A97-dense reste en DETTE, hors de a3 (a3 = vol, capture, export).
4. R2 : vérifier en a1 si ColorDrop lit des pixels rendus.
5. Banc R1 :
   - lavis racine qui couvre, et lavis racine dont le bord traverse, tous deux plus anciens
     que l'étage → couleurs exactes sous et entre les aplats ;
   - le cas de la limite nommée (ancêtre traversant plus récent) est déclaré ⌛ connu.

**Contrôle de faisabilité, au code (lecture, rien d'écrit)**

- **Les tuiles ne sont PAS par calque.** Un seul `TileField` cuit le document À PLAT : tri
  (calque, ordre), opacité de calque pré-mélangée, modes de fusion approximés en Normal
  (tiles.ts:786-795, vague3-calques § 1.7).
  - Son conteneur est UN sprite-layer posé sous toute la pile : `app.stage.addChild(tiles.layer)`
    puis `app.stage.addChild(stack.host)` (main.ts:2416-2417).
  - En `farMode`, la pile passe en base transparente au-dessus.
  - L'hypothèse « chaque calque a son FBO, donc l'ordre intra-calque seul compte » vaut
    pour les CHUNKS en composite, pas pour les tuiles.
- **Le fond transparent seul est faisable sans toucher la racine.** La passe de fond de
  tuile (`job.fond`, tiles.ts:1465-1484) peut être sautée pour nd ≠ 0. La racine garde
  son fond opaque, donc elle reste au bit.
- **« Ancêtres traversants SOUS la tuile », lui, n'est pas faisable sans coût.**
  - Les chunks des ancêtres vivent DANS la pile (un champ par calque et par nœud, dans
    `stack.host`), au-dessus du conteneur des tuiles.
  - Les passer dessous exige soit de sortir les champs ancêtres de la pile (ce qui casse
    l'ordre inter-calques et le composite), soit un second rendu de la pile restreint aux
    ancêtres, sous les tuiles. Ce serait une passe composite de plus par frame en vue
    dense, MSAA par calque : le coût que le backlog V2 nomme déjà sur l'Air.
  - Mettre la tuile du nœud AU-DESSUS de `stack.host` la poserait aussi sur les meshes que
    la vue dense garde visibles (traits récents, verrouillés, glissés), qui doivent rester
    dessus.
- **Piste à chiffrer en a2, sans la trancher ici** : cuire AUSSI les ancêtres traversants
  dans la tuile, avec leur géométrie DÉCOUPÉE au rectangle de la tuile en f64 AVANT la
  conversion f32. Les sommets deviennent petits, il n'y a plus de bord décalé.
  - Mais un ancêtre vu à ×2³² est rendu par l'arête EXACTE (2b, `evaluerArete`), pas par
    sa tessellation de racine, dont les facettes deviennent visibles à cette échelle.
  - La tuile devrait donc appeler le même évaluateur exact, sinon elle montrerait un autre
    bord que les chunks à la bascule.
  - Coût et risque inconnus, à mesurer.
- **Conclusion pour a1** : rien ne change, la plomberie est la même quel que soit R1. Pour
  a2, sans autre décision, je retombe sur (ii) restreint, comme le lead l'a prévu :
  - ancêtres qui couvrent cuits à leur rang ;
  - ancêtres traversants en chunks AU-DESSUS ;
  - limite nommée : un ancêtre traversant plus ANCIEN passe dessus, donc le cas fréquent
    du bord de lavis est faux.
  - À rouvrir avec le lead : la piste de découpe f64 + arête exacte dans la tuile.

## 6. Décision R1 finale (lead, 08/11) : deux temps

- **a2 = (ii) restreint tel quel.**
  - Le fond papier de la tuile est gardé (plus simple, et la racine reste au bit).
  - Les ancêtres qui COUVRENT la tuile y sont cuits à leur rang.
  - Les ancêtres TRAVERSANTS restent en chunks au-dessus.
  - Limite nommée « bord de lavis ancien dessus », déclarée ⌛ connue au banc R1.
  - C'est strictement mieux que l'écran blanc d'aujourd'hui.
- **a2b = les traversants cuits dans la tuile.**
  - Géométrie découpée au rectangle de la tuile en f64, avant le passage en f32.
  - Bord rendu par le MÊME évaluateur que les chunks (arête exacte de 2b).
  - Au banc : un cas de bascule chunks↔tuile (écart ≤ 2/255, aucune frontière qui saute)
    et le coût mesuré. Si le coût est prohibitif sur l'Air, on garde la limite et on la
    consigne.
- **a3** (vol, capture, export) vient après a2b.
- A97-dense reste en dette.
- Séquence : A97b → fusion → a1 (rebasé par le lead sur vague10-theme 8e936d0) en
  parallèle d'A97c → a2 → a2b → a3.
