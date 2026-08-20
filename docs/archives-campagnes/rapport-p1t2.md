# ZOOM PROFOND — phase 1, tranche T2 : LA LOUPE

Base `22b69d1`, arbre principal (propre et à `22b69d1` au départ ; un worktree
`wt-head` sert de TÉMOIN sur le port 5192). **Rien n'est committé.**
Patch figé : `scratchpad/p1t2.patch` (1 278 l., blob `6af7d170`).
Blobs : `src/main.ts` `b517eb0b` · `src/types.ts` `1151ceea` ·
`bancs/banc-zoom-profond.mjs` `30d4e499`.
⚠️ `docs/dossier-de-gate-global.md` est un fichier NON SUIVI d'un AUTRE agent —
il n'est pas dans mon patch.

## 1. LE RÉSULTAT — l'oracle a reculé de CINQ à HUIT décades

`banc:zoom-profond`, mêmes paliers, même instrument, deux arbres :

| régime | E_bord `22b69d1` | E_bord T2 | E_pan1 `22b69d1` | E_pan1 T2 |
|---|---|---|---|---|
| direct | 10^5 | **10^10** | 10^4 | **10^12** |
| composite (multiply) | 10^5 | **10^10** | 10^4 | **10^10** |
| legacy | 10^6 | **10^10** | 10^5 | **10^12** |
| farMode | 10^7 | **10^10** | 10^5 | **10^11** |

Et la table du régime direct, qui est ce que Reda ressent : **`y − CY` vaut
−0,064 px à TOUS les paliers de 10^0 à 10^10**, σ = 0,000, `pan40` = 40,00 px et
`pan1` = 1,00 px jusqu'à 10^12. Avant la tranche, un ordre de 40 px n'en
déplaçait que 25 à 10^6 et **rien du tout** à 10^7.

**`banc:zoom-profond` : 45 OK · 0 KO · 5 contre-preuves, 0 ratée** (T1 :
40 OK · 0 KO · 5 CP). Plus une seconde section : l'auto-test T1, 5 OK · 1 CP.

## 2. LE DIFF

| fichier | quoi |
|---|---|
| `src/types.ts` | `StrokeRec.loupe: boolean` (+ sa doc) |
| `src/main.ts` | l'état de module, `ancreGrille`/`poserLoupe`/`recalerLoupe`/`retirerLoupe(s)`, `aChamp`/`aRendu`, `ancreX/Y`, `optionsEcran`, le déclencheur dans `refreshVisible`, les sorties, `?reancrage=0`, `__encre.reancrage()` |
| `bancs/banc-zoom-profond.mjs` | `KMAX` 10→12, planchers relevés, 5 cas réécrits, 4 cas neufs, 2 contre-preuves ré-adossées |

Points de conception qui méritent d'être lus avant le code :

- **L'ANCRE N'EST PAS SUR `StrokeRec`** mais dans une `Map` de module : une
  poignée de traits la portent à la fois, le booléen pèse déjà sur les cent
  mille.
- **UNE seule dérivation de l'ancre** (`ancreX`/`ancreY`), **quatre**
  consommateurs : la géométrie, la position du mesh, le repère du GRAIN, le
  déclencheur. Les laisser lire `s.originX` chacun de son côté est exactement la
  forme que la leçon n°66 punit — et ici le prix serait visible à l'œil.
- **`optionsEcran` et pas `tessOptionsFor`** : les douze appelants de la seconde
  ne vont pas tous à l'écran (export SVG, vignette, bake). Un décalage d'ancre y
  entrerait comme un DÉPLACEMENT de plusieurs millions de px.

## 3. ⚠️ DEUX ÉCARTS AU CADRAGE, tous deux imposés par la mesure

### (a) LA GRILLE DYADIQUE EST DANS T2, pas dans T4

Le cadrage disait : « les seuils A_HAUT/A_BAS et la grille dyadique sont la
tranche T4 — un seuil provisoire CONSTANT suffit ». J'ai d'abord écrit
exactement ça : **une ancre posée UNE FOIS à l'entrée**. Mesurée par la sonde,
elle VIEILLIT dans la plongée même — `pireA` passait de 9·10² à **10⁷** entre
×10⁵ et ×10⁹, l'erreur d'écran remontait à **0,6 px**, et la tranche ne reculait
plus rien.

`P = round(cam/g) × g` avec `g = 2^ceil(log2(fenêtre monde))` est le MÉCANISME,
pas le réglage : c'est lui qui fait que `pireA` reste à **1,0·10²** (erreur
**6·10⁻⁶ px**) de ×10⁴ à ×10⁹. Ce que T4 garde : les deux SEUILS, l'hystérésis
chiffrée et `precisionEcran()`.

### (b) LE DÉCLENCHEUR N'EST PAS GATÉ SUR `useChunks`

Le point 3 du cadrage demandait de PROUVER que la loupe sert `?legacy=1`. Ma
première version gatait le déclencheur sur `useChunks` : legacy restait à son mur
d'origine (**10^6 contre 10^10**), et c'est le cas « legacy » du banc qui l'a dit
en une ligne. Le gate est tombé.

## 4. LA LEÇON n°49 — LA LISTE COCHÉE, PAS CITÉE

**Qui POSE le drapeau** : `poserLoupe`, appelé du seul déclencheur de
`refreshVisible`. **Qui le RETIRE** : `retirerLoupe`, appelé de six sites. Aucune
autre ligne du dépôt n'écrit `s.loupe` — c'est ce qui rend cette liste
vérifiable.

| ce que la conception exige | état | où |
|---|---|---|
| `refreshVisible`, branche NORMALE | ✅ câblé | la présence se lit sur `s.mesh` et non sur le champ |
| `refreshVisible`, branche DENSE (`farMode`) | ✅ vérifié | elle ne fait que rafraîchir `epoch` des `mounted` : une loupe y survit, son mesh la rend, rien ne se disloque |
| purge de `mounted` | ✅ câblé | une loupe hors écran REND sa loupe (elle reviendra en fondu, là elle apparaît vraiment) |
| `processMountQueue` | ✅ câblé | `&& !s.loupe` sur le routage vers le champ |
| `mountStroke` | ✅ câblé | idem, plus `optionsEcran` |
| `unmountStroke` | ✅ sans objet | ne touche que le mesh ; `retirerLoupe` l'appelle |
| `add`/`remove` du champ | ✅ câblé | `poserLoupe` retire ; `mountStroke` n'ajoute plus |
| `compose`/`sceneDrawable` | ✅ sans objet | le mesh vit dans `meshHostFor(layerId)`, exactement comme un `dragging` — **et le banc le mesure** : le régime composite/multiply rend le même bord |
| vignettes de CALQUE | ✅ lu au code | l’extrait est `sc.root` sur un rectangle d’ÉCRAN, caméra inchangée, et le mesh de loupe est un enfant de `meshHostFor(layerId)` : il EST dans l’extrait, à sa place. Le CADRAGE vient de `contentBounds()` (le champ) et ignore le trait sous loupe — rattrapé par la garde n°43 DÉJÀ en place : `isEmpty` juge sur le compteur d’encre du DOCUMENT, que ni `poserLoupe` ni `retirerLoupe` ne touchent ⇒ bornes absentes + encre au document = « on retentera », dernière bonne vignette gardée, jamais un blanc affirmé |
| vignette de DOCUMENT / export | ✅ lu au code + **cas E ÉCRIT, NON ENCORE JOUÉ** | cadrage = `bboxEncreVisible()`, qui parcourt `strokes[]` (leçon n°48) ; rendu = `drainerPourCapture` → `refreshVisible()` à la caméra D’EXPORT ⇒ `A` s’effondre sous le seuil bas, la loupe se rend, `viderFileMontage` du même tour cuit ; ce que le drain n’a pas fini fait REFUSER l’export. La vignette de galerie n’est pas un second chemin : c’est `capturer({cadre:'tout'})` en 256 px |
| tuiles | ✅ sans objet | `farMode` n'ouvre pas le déclencheur (la requête ne tourne pas) |
| export | ✅ par construction | l'export passe par `tessOptionsFor`, jamais par `optionsEcran` |
| rejeu / rechargement | ✅ câblé | `retirerLoupes()` au remplacement de document — **chaque `recharger()` du banc le traverse** |

**Remises à faux, une par une :**

| sortie | état | où |
|---|---|---|
| suppression du trait | ✅ câblé + **testé** | `removeStroke`, à la ligne qui suit `s.dragging = false` — le point d'appui que la conception désigne |
| ⌘Z / ⌘⇧Z | ✅ **testé** | par `removeStroke` : le banc suit un trait NOMMÉ (`reancrage().ids`) et le voit perdre sa loupe |
| DÉZOOM (remontée §2.6) | ✅ **testé** | seuil bas ; 0 loupe après retour à ×1 |
| trait DÉPLACÉ / transformé | ✅ câblé | `poserBrosse` (l'écrivain PARTAGÉ des deux branches de réécriture) + la boucle de `move`. **Sans ça le trait resterait cloué à l'écran** : l'ancre ne suit pas `originX` |
| début d'un GLISSEMENT | ✅ câblé | `beginSelectionDrag`, avant que `dragging` ne soit posé |
| hors écran | ✅ câblé, ⚠️ **non testé** | la purge ; le pan est BORNÉ par la caméra au fond de la plongée (mille emprises demandées, huit unités monde obtenues) — aucun script ne l'atteint aux paliers où la loupe existe |
| rebasage de l'origine flottante | ✅ câblé | les ancres sont en MONDE : elles sont décalées dans la même boucle que les origines |
| Échap · changement d'outil · fin de geste | ✅ **sans objet, et c'est structurel** | la loupe n'est pas un état de GESTE : elle est re-dérivée de la caméra à chaque passe. Une loupe « oubliée » se défait seule à la frame suivante, ce qu'aucun `dragging` ne fait |

## 5. LES TROIS PIÈGES NOMMÉS — mesurés, pas supposés

- **A · LE GRAIN** (parqué de la garde P1T1). `grainMeshRepereEchelle` lit
  maintenant l'ANCRE et non `s.originX`, aux DEUX sites (création du mesh,
  rebasage). Banc : à ×10⁴, l'image d'un trait GRAINÉ (intensité 1) avec loupe et
  la même sans (`?reancrage=0`) — palier choisi pour être au-delà du déclencheur
  ET en deçà du mur d'avant, le seul intervalle où le rendu sans loupe est encore
  la vérité. **0 / 10 000 points diffèrent.**
- **B · LA GOMME PIXEL** (mur n°4, « le piège le plus probable de la phase 1 »).
  Le mesh de loupe écrit `Chunk.depthFor(s.order)` comme le mesh de glissement.
  Banc : un trait gommé en son milieu, puis plongée — **0 px sous la gomme, 120
  px hors d'elle**, et la loupe se pose bien ensuite.
- **C · LE PLAFOND DUR** (24). Banc : trente traits en FAISCEAU (des parallèles
  ne sont pas visibles ensemble au fond de la plongée) — **24 loupes, plafond
  atteint, et `plafondAtteint` le DIT**.

## 6. LE BANC — ce que j'ai dû réécrire, et pourquoi

Cinq cas de l'oracle T0 encodaient le MUR D'AVANT comme valeur attendue. Un banc
qui exige le mur d'avant refuse le progrès qu'il est censé mesurer. Chacun a été
retourné, et la référence reste imprimée juste au-dessus — c'est elle qu'on bat :

1. `table §1.5 A` → « le mur du bord a RECULÉ au-delà de la publication » ;
2. `table §1.5 B` → idem pour le quantum de pan ;
3. `table §1.5 B au chiffre` → **inversé** : « la main COMMANDE de nouveau aux
   paliers qui l'avaient perdue » (40,00 px à 10^6 ET 10^7) ;
4. `dérive` → le rapport `max/min` est TOMBÉ de l'assertion : il montait à 13 **par
   le bas** (le minimum s'améliore, 3,50 → 0,50 px). Un seuil sur un rapport dont
   le dénominateur s'améliore mesure l'inverse de ce qu'il croit. La borne de
   MAGNITUDE (≤ 8 px) reste — c'est elle le garde-fou contre la signature f32 ;
5. `loi §1.3` → la prédiction reste IMPRIMÉE (elle documente le régime d'avant) et
   l'assertion porte sur ce que la sonde publie : `erreurPx ≤ 0,1 px` ;
6. `compositeur` → **deux domaines, deux bornes** : 0,1 px jusqu'à 10^5 (le
   domaine d'avant, où il tenait à 0,064) et 0,5 px au-delà (les trois paliers
   neufs, où l'écart est celui de deux GRILLES DE RENDU et reste sous le pixel).
   Élargir d'un coup aurait rendu le cas complaisant là où il tenait ;
7. `legacy` → « la loupe ÉGALISE le mesh individuel et le chunké » ;
8. `4 régimes` → l'inégalité stricte est devenue un PLANCHER commun (10^8), le pan
   ayant dépassé le bord.

**`KMAX` 10 → 12** : à 10, les quatre régimes saturaient au plafond du BALAYAGE —
le banc annonçait sa propre borne, pas le mur. **Planchers relevés** (4/5/6/7 → 9
partout), avec la table avant/après en commentaire.

**Deux contre-preuves ré-adossées** (leçon n°104, une contre-preuve adossée à un
défaut OUVERT meurt quand le défaut se ferme — le harnais a crié « BANC
COMPLAISANT », exactement comme la n°1 l'avait annoncé) :

- **n°1** passe de « le palier au-delà tombe encore » à **`?reancrage=0`** — un
  drapeau de query neuf, dont c'est la seule raison d'être. Elle est désormais
  adossée au CODE et ne peut plus mourir de succès. Elle rend **0/200 colonnes**
  à 10^9 sans ré-ancrage, contre un bord parfait avec ;
- **n°4** lit la table de RÉFÉRENCE (gelée) au lieu de la table du jour : la
  démonstration qu'un taux d'encre MENT ne dépend pas de l'état du moteur.

**Cas neufs** : les trois pièges + les sorties n°49 + la sonde (qui était une
NOTE « ABSENTE — phase 1 non livrée » et devient un CAS : la sonde existe ET ne
travaille pas au zoom ordinaire, `retess = 0`).

## 7. NEUTRALITÉ

- **Bit-identité AU PIXEL**, deux arbres, deux serveurs, image exportée comparée
  octet par octet : `?seed=100000` (100 000 traits) `98023c80…` des deux côtés,
  `?seed=8000` `c0c05f60…`, `?seed=100000&legacy=1` `cd7714ea…` — **BIT-IDENTIQUE
  aux trois**. La loupe ne se pose pas dans la plage ordinaire, et le banc
  l'asserte aussi (`retess = 0`, `actifs = 0` après le balayage de coût).
- **Coût du zoom ordinaire** : le cas dédié du banc reste vert.
- Autres bancs : `plans-coupe` **19/0** · `t3` **11/0** · `gomme-ordre` **5/0** ·
  `cout-lame` **11/0** · `cout-lasso` **6/0** · `coupe-biais` **11 OK / 1 KO** (le
  rouge à dessein, inchangé). `npm run build` **VERT**.

## 8. AUTO-CHECKLIST §2

**1. Unités (n°50).** Trois grandeurs, trois unités, aucune comparaison croisée :
`A` et les deux seuils en **px ÉCRAN** ; `originShift` en **px de DESSIN**
(converti une seule fois, dans `optionsEcran`) ; l'ancre et le pas de grille en
**unités MONDE**. Le piège nommé par la conception est évité par construction :
ni `detail` ni `tessDetail` n'entrent dans le déclencheur.

**2. État transitoire (n°49).** La liste est au §4, cochée ligne par ligne, avec
deux cases honnêtes en ⚠️.

**3. TDZ (n°11).** Les cinq liaisons de module (`ancresLoupe`, les deux seuils,
le plafond, les deux compteurs) sont déclarées **au-dessus de `tools.install`**,
dans le couloir même de la leçon — parce que `retirerLoupes` est appelable depuis
une sortie de geste. Trois récidives sur ce couloir ; la quatrième serait de la
négligence.

**4. Boucle de fond (n°33).** `P` est une fonction EN ESCALIER de la caméra : un
demi-pas ne change rien, donc ne re-tessèle rien. Le cycle « convergence + 1
cran » : `A` monte de 30 %, reste six ordres sous le seuil ; `g` ne change pas ;
`P` ne change pas ; la dérive LOD (0,26) reste sous 0,3 → **aucune
re-tessellation**. Un append entre dans le champ par `add()` et ne touche ni `P`
ni le compteur. **ET CE N'EST PAS QU'UN RAISONNEMENT** : une première version
lisait l'ancre de la LOUPE dans le déclencheur de SORTIE — `A` valait alors 0,
donc « rends ta loupe », donc `A` redevenait énorme, donc « reprends-la ». Un
ré-ancrage PAR FRAME. C'est **la sonde** qui l'a dénoncé (`actifs` alternant 1/0
palier après palier), exactement le rôle que la conception lui donne.

**5. Fondu et geste (n°47/41).** Aucun chemin de la loupe ne passe par
`fade = true` : `poserLoupe` et le retour à l'écran appellent
`mountStroke(s, false)`. Un trait ré-ancré ne naît pas, il change de chemin. Seul
le retour d'un trait parti HORS ÉCRAN prend le fondu — et là il apparaît
vraiment. Toutes les mesures du banc attendent des ms RÉELLES.

**6. Vérité document vs rendu (n°48/43).** Le banc prouve « l'encre est là » sur
un BORD relevé au pixel de l'image exportée, jamais sur un compte de meshes —
`visibleStrokes` du HUD n'est utilisé nulle part comme preuve de présence. Le
seuil retenu est atteignable : il l'est déjà, mesuré à 6·10⁻⁶ px d'erreur.

## 8bis. LE PIÈGE E ET SES SABOTAGES — JOUÉS, et ce qu’ils ont corrigé de moi

**Le cas E passe du premier coup** (302×1024 dans les deux poses, 37 points
d’encre contre 37, **0/1600 points différents**, loupes 1 → 1 après la capture
→ 0 au dézoom). Mais un cas qui passe ne prouve rien tant qu’on ne l’a pas vu
rougir (n°96), et c’est là que ma prévision s’est fait démentir.

**Ce que j’avais écrit, et qui était faux à moitié** : « sans le
`refreshVisible()` du drain, le mesh de loupe garde la position écran de la vue
de travail, donc l’image diffère ». **Joué : le cas reste VERT.** La raison est
au code, pas au hasard — `drainerPourCapture` appelle `layoutMounted()` juste
après sa boucle, et `layoutMounted` replace TOUS les meshes montés à la caméra
courante, donc à la caméra d’export. **La propriété est tenue DEUX FOIS, par
deux mécanismes indépendants**, et chacun suffit :

  1. la loupe se REND au drain (`A` s’effondre à la caméra d’export) ;
  2. le mesh est REPLACÉ à cette caméra même si elle ne se rend pas.

| sabotage | posé où | verdict |
|---|---|---|
| A1 — `refreshVisible()` retiré du drain | `drainerPourCapture` | cas E **VERT** (47 OK · 0 KO) — la propriété tient par (2) |
| A2 — `layoutMounted` saute les traits sous loupe | `layoutMounted` | cas E **VERT**, 21 autres cas rouges — la propriété tient par (1) |
| **A1+A2 ensemble** | les deux | cas E **ROUGE** : encre 1600 vs 36, **1564/1600 points différents** |
| B — `__encre.exportSabotage(true)` (drain entier sauté) | sonde du produit | cas E **ROUGE**, et **SEUL rouge** : 46 OK · 1 KO |

Deux enseignements que je n’aurais pas eus sans jouer les sabotages :
**(a)** le cas E EST sensible, mais seulement à la conjonction — ce qui est une
propriété de ROBUSTESSE de la loupe, mesurée et non supposée ; **(b)** le
sabotage B isole le cas parfaitement (un seul rouge sur 47), ce qui en fait la
contre-preuve à garder au dossier : elle passe par une sonde du PRODUIT, pas par
une édition de source.

### Le sabotage du piège F — et la leçon n°33 prise sur le fait

Le plafond porté à 200 n’aurait rien dit (31 traits au document ⇒ 31 loupes au
plus). Le sabotage qui MORD est celui du mécanisme que le cas protège :
`ancreGrille()` rendant la caméra brute au lieu du point de grille — l’ancre
suit alors la caméra et re-tessèle à chaque frame.

| | sain | saboté (grille retirée) |
|---|---|---|
| re-tessellations sur 30 frames de pan | **0** | **720** (= 24 loupes × 30 frames) |
| CPU moteur | 0,0233 ms/frame | 0,3033 ms/frame (**×11,4**) |
| verdict du cas | OK | **KO** |

⚠️ **Et voilà la leçon n°33 en une ligne de chiffres** : même saboté, le livelock
coûte **0,30 ms/frame — 3,6 % du budget de 8,33 ms**. Aucun plafond de temps ne
l’aurait vu. **C’est le COMPTEUR qui le dénonce**, exactement comme la leçon le
dit, et c’est pourquoi l’assertion `retess ≤ 1 par frame de pan` valait la peine
d’être écrite.

### Le chiffre qui décide de T3

Mesuré dans l’application, au plafond de 24 loupes (31 traits en faisceau) :
**37 584 triangles tenus, 1 566 par loupe**, CPU moteur **0,0233 ms/frame contre
0,0267 sans loupe (×0,87 — la loupe COÛTE MOINS que le champ pour ces traits)**,
**0 re-tessellation** sur 30 frames de pan.

⚠️ **1 566 triangles par loupe ici, contre ~68 000 pour le témoin node** (§10.1).
Les deux comptes sont justes : ils ne portent pas sur le même trait. Les traits
du banc font 17 points et quelques centaines de px ; celui du témoin est une
boucle de 160 points. **La géométrie d’une loupe est fonction de la FORME du
trait, pas du zoom** (elle sature dès `detail` ≈ 10³). Donc : sur les traits du
banc, T3 ne gagnerait rien de sensible ; sur un long trait de Reda, le compte
monte de deux ordres de grandeur. **La décision honnête n’est pas « T3 est
inutile » mais « son gain dépend du trait, et le pire cas se mesure chez
Reda »** — le GPU headless ne peut pas trancher (`bancs/harnais.mjs:42`).
## 8ter. LA PASSE DE JETON DU 2026-08-19 — tous les chiffres

| banc | verdict |
|---|---|
| `banc:zoom-profond` (arbre courant, port 5190) | **47 OK · 0 KO · 5 contre-preuves, 0 ratée** |
| `banc:cout-lasso` | 6 OK · 0 KO · 2 CP |
| `banc:gestes` (gestes interrompus) | 23 OK · 0 KO · 3 CP |
| `banc:paume` | 16 OK · 0 KO · 3 CP |
| bit-identité `?seed=100000`, `?seed=8000`, `?seed=100000&legacy=1` | **BIT-IDENTIQUE** contre le témoin `22b69d1`, octet par octet (1200×800) |
| `npm run build` | vert |

Enveloppes des quatre régimes, inchangées depuis la livraison : `E_bord` 10^10
partout ; `E_pan1` 10^12 en direct et en legacy, 10^11 en farMode, 10^10 en
composite ; `y − CY = −0,064 px` à tous les paliers de 10^0 à 10^10.

⚠️ **Un détail d’outillage corrigé au passage** : `scratchpad/bit-seed.mjs`
écrivait `process.env.ENCRE_URL` À CHAQUE appel, alors que `harnais.mjs` fige
son `BASE` À L’IMPORT. Le script partait donc sur 5173 (mort), et son erreur
disait « connexion refusée » et non « mauvais port ». Corrigé par une instance
de harnais par serveur (chaîne de requête cassant le cache de modules). Le
script est un outil de scratchpad, pas du produit — mais un instrument faux
aurait rendu un verdict faux.
## 9. RISQUES & QUESTIONS OUVERTES

1. **Les VIGNETTES : ⚠️ LEVÉ — lu au code ET mesuré.** Les quatre chemins sont
   à la table du §4 ; le **piège E** les met à l’épreuve et il est **joué, vert,
   et vu ROUGE sous deux sabotages** (§8bis). Ce qui RESTE ouvert, et c'est plus
   étroit : les vignettes de CALQUE (`updateThumbs`) ne sont couvertes que par
   la lecture — leur cadrage vient du champ, et la garde n°43 fait le reste. Un
   cas de banc les prendrait au pixel du panneau ; il n’existe pas.
2. **La sortie HORS ÉCRAN est câblée mais non testée** — le pan est borné au
   fond de la plongée (§4). Vérifiée par lecture seule.
3. **`E_bord` sature à 10^10 dans les quatre régimes** et ce n'est PAS le mur du
   moteur : la **butée de zoom du produit vaut 10^11** (`camera.buteeEffective`).
   La phase 1 promet 10^15 ; ce que ce banc peut en VOIR s'arrête à la butée.
   **C'est la dépendance que §2.7 demandait de signaler AVANT** — elle est ici,
   et elle n'est pas de mon ressort.
4. **Le plafond est un garde-fou, pas un budget** : à 24 loupes la 25ᵉ n'est pas
   ré-ancrée et garde son rendu dégradé. Le banc prouve que le plafond tient et
   qu'il le dit ; il ne prouve pas que 24 soit le bon nombre.
5. **La LISIÈRE reste le mur nommé de la conception** (§2.3) : la loupe ne répare
   pas les chunks VOISINS restés au champ. Hors du régime visé, non mesuré.
6. **`?reancrage=0` est du code de produit qui n'existe que pour le banc.** Assumé
   et écrit comme tel (même idiome que `?legacy=1`), mais c'est une ligne de plus
   dans `main.ts`.
7. **Le worktree `wt-head` (port 5192) est laissé en vie** pour que la garde
   rejoue l'A/B. À supprimer ensuite (`git worktree remove`).

## 10. PLAN DE LA TRANCHE T3 — LE CLIP O(VISIBLE), écrit AVANT de coder

*(Rédigé sans jeton de mesure : aucun banc navigateur, aucun serveur. Les seuls
chiffres ci-dessous viennent d'un témoin NODE PUR — `scratchpad/t3-cout-geo.mjs`,
qui transpile le VRAI `src/tessellate.ts` par esbuild et appelle
`tessellateStroke` ; il compte des SOMMETS, jamais des millisecondes.)*

### 10.1 Ce que T3 achète vraiment — et ce qu'il n'achète pas sur cette machine

`docs/zoom-profond.md` §2.5 dit « une CORRECTION, pas une optimisation » et
l'appuie sur un chiffre : à ratio 10^13 les extrémités sortent du domaine f32.
**Ce palier est hors d'atteinte du produit aujourd'hui** — la butée de zoom vaut
10^11 (`camera.buteeEffective`, déjà signalée au §9 risque 3), et le domaine f32
(3,4·10³⁸) n'est menacé qu'à R ≈ 10^35. La contre-preuve que le §4.2 n°3 exige
(« sans clip, les paliers ≥ 10^12 doivent rougir ») **n'est donc pas jouable**
tant que la butée n'a pas bougé. Je le dis avant de coder, pas après.

Ce que le clip achète, lui, se mesure — et j'ai commencé par me tromper. J'ai
prédit un mur mémoire (« 80 sous-points par segment brut × 97 sommets par
disque ⇒ des dizaines de Mo par trait »). **Faux, réfuté par mon propre
témoin** : `smoothCenterline` subdivise selon la COURBURE avec une ancre bornée,
pas selon un pas fixe, et le compte sature. Mesuré (trait en boucle, pression
0,85, options d'un trait sous loupe) :

| points du trait | sommets à `detail`=1 | à `detail`=10³ | à `detail`=10⁶ | indices à 10⁶ |
|---|---|---|---|---|
| 10 | 523 | 49 082 | 49 082 | 142 878 |
| 40 | 761 | 61 202 | 61 202 | 178 158 |
| 160 | 2 665 | 70 292 | 70 292 | 204 618 |

Trois faits, tous portants :
1. **la géométrie SATURE dès `detail` ≈ 10³** — 10³ et 10⁶ rendent le même
   compte AU SOMMET PRÈS (`quality = min(20, √detail)` est déjà écrêté). Plonger
   plus profond ne coûte plus un triangle de plus ;
2. **le coût est dominé par une constante de forme**, pas par le nombre de
   points : +67 sommets par point au-delà de 160 points ;
3. **pas de mur** : ~70 k sommets et ~68 k triangles par trait sous loupe, soit
   ~1,1 Mo de tampons ; au plafond de 24 loupes, **~27 Mo et ~1,6 M triangles
   par frame**.

   ⚠️ **CE CHIFFRE EST LE PIRE CAS, PAS LE CAS COURANT — mesuré depuis** : le
   piège F, joué dans l’application, relève **1 566 triangles par loupe**
   (37 584 au plafond), deux ordres de grandeur sous le témoin. Les deux
   comptes sont justes et ne portent pas sur le même trait (17 points contre
   160 en boucle) : **la géométrie d’une loupe suit la FORME du trait**. Le
   gain de T3 dépend donc du trait, et son pire cas se mesure chez Reda.

Donc **T3 est un gain de COÛT et un prérequis de la phase 2, pas une correction
observable ici**. 1,6 M triangles par frame sur le MacBook Air plancher n'est pas
rien — c'est exactement le genre de charge que le clip ramène à quelques
centaines de triangles — mais aucun pixel n'est faux aujourd'hui sans lui. **Ce
constat peut réordonner la file** (T4 — seuils, hystérésis, `precisionEcran()` —
livre du ressenti tout de suite) ; l'arbitrage n'est pas à moi.

⚠️ **Trou de T2 que ce calcul met au jour, et qu'aucun cas ne couvre** : mon banc
de coût (§8, `COUT_PLAFOND_MS`) mesure le zoom ORDINAIRE (×1 → ×10), là où
aucune loupe n'existe. **Le coût par frame AVEC 24 loupes n'est mesuré nulle
part.** C'est un cas à ajouter, que le clip soit fait ou non.

### 10.2 La forme retenue — clip PAR ÉLÉMENT, pas extraction de plages

Le §2.5 décrit trois étapes : fenêtre élargie → PLAGES de points avec point de
garde → tessellation de chaque plage avec bouts coupés + rayon baké. **Je propose
une forme différente, plus petite et plus exacte**, et je dis pourquoi.

La boucle d'émission de `tessellateStroke` (`src/tessellate.ts`, `for (i < m)`)
émet **un disque par sous-point et un quad par sous-segment**, dans le repère
DÉJÀ ancré (`subX`/`subY` sortent de `buildProfile`, donc de `originShift`). Le
clip s'y écrit donc par élément :

- `BrushOptions.clipRect?: [x0, y0, x1, y1]` — **même unité et même référentiel
  que `subX`/`subY`** : px de DESSIN, repère de l'ancre (leçon n°50 réglée par
  construction, pas par une conversion à tenir juste) ;
- disque émis si `|x − rect| ≤ r` (le rayon LOCAL du sous-point, déjà mis à
  l'échelle par `radiusScale` dans `buildProfile`) ;
- quad émis si son segment, élargi de `max(rᵢ, rᵢ₊₁)`, coupe le rect ; **trimé**
  (Liang-Barsky sur la ligne centrale, rayon interpolé) quand une extrémité est
  dehors — 4 sommets, pas de clip polygonal, donc **le budget de
  `ensureGeometry` ne bouge pas** ;
- neutre = `clipRect === undefined` ⇒ court-circuit (leçon n°76), et le trait EN
  COURS ne le voit jamais.

Ce que cette forme donne gratuitement, et que les plages ne donnent pas :
1. **un trait qui traverse la fenêtre PLUSIEURS fois** (spirale, zigzag) sort
   juste, en UN appel et UN mesh — les plages exigeaient K appels, K géométries
   concaténées ou K meshes, donc un `s.mesh` qui n'est plus un mesh ;
2. **aucune re-simulation de morceau** : `buildProfile` tourne sur le trait
   ENTIER, on n'émet que moins. **La leçon n°56 est satisfaite par construction,
   plus fortement que par le bakage** — le rayon de chaque sous-point EST celui
   du trait entier, il n'y a pas de « morceau » à re-simuler ;
3. **aucun contact avec `netCut`/`cutStartDir`** : les vrais bouts du trait
   gardent leurs plans, les bords artificiels tombent hors fenêtre d'au moins un
   rayon, donc leur forme (plate) est invisible. Zéro contact avec la zone que la
   tranche « arête du lasso » vient de refermer.

**Écart déclaré au cadrage** (comme la grille dyadique de T2) : le §2.5 point 4
demande le RAYON BAKÉ obligatoire. Je ne l'emprunte pas, parce qu'il n'y a pas de
re-simulation à empêcher — et parce qu'il **coûterait la précision que T1 et T2
viennent d'acheter** : `bakeRadius` rend un `Float32Array` dans le repère NON
décalé (`originShift: undefined` y est FORCÉ, à raison — un bake décalé ne doit
jamais se persister), donc une quantification f32 à grande magnitude, exactement
le site S3 que la phase combat. Baker d'abord et décaler ensuite annulerait T1.

Ce que le prix du bakage devient : **la contre-preuve §4.2 n°4 change de forme**
(elle ne peut plus saboter un chemin qu'on n'emprunte pas). Je propose de la
remplacer par sa **démonstration positive** : un témoin qui re-tessèle la plage
visible en RE-SIMULANT la pression (le chemin que la 3F.1 a pris et qui l'a fait
reverter) doit montrer une silhouette écartée de > 1 px du trait entier — la
leçon n°56 rendue observable, mais du bon côté du miroir.

### 10.3 Les pièges vus d'avance

1. **Unité/référentiel (n°50)** — `clipRect` doit être en px de dessin ANCRÉS.
   Dérivation unique, côté main.ts : `rect = (fenêtre monde − ancre) × drawZoom`
   (l'ancre est déjà `ancreX(s)`/`ancreY(s)`, dérivation unique de T2 : cinquième
   consommateur, pas un sixième calcul). Un trait à `drawZoom` différent du zoom
   caméra doit être testé — c'est justement le cas normal en plongée.
2. **Le rayon dans le test** — `subR` porte DÉJÀ `radiusScale` ; utiliser
   `profileMaxR` (global) élargirait trop, utiliser `size` serait faux sous
   Thickness Lock. On lit le rayon local. (Les traits `thicknessLocked` n'ont pas
   de loupe — mais l'option, elle, doit rester juste pour tout appelant.)
3. **La marge de fenêtre** — le rect doit couvrir la vue PLUS un rayon apparent,
   sinon un disque centré juste dehors, qui débordait dans la vue, disparaît :
   un liseré au bord de l'écran. C'est le défaut le plus probable de la tranche,
   et c'est exactement le sabotage à câbler (marge = 0 ⇒ le cas doit rougir).
4. **Le grain (piège A de T2, rejoué)** — le repère du grain est dérivé de
   l'ANCRE, pas de la boîte de la géométrie. Le clip ne doit donc rien y changer ;
   si le repère venait de la bbox des sommets, clipper ferait GLISSER le papier
   sous l'encre à chaque pan. À re-prouver, pas à supposer : le cas grain de T2
   se rejoue tel quel avec le clip armé.
5. **La gomme pixel (mur n°4)** — inchangée en théorie (même mesh, même
   `depthFor`), mais une bande de gomme est un trait comme un autre : **elle sera
   clipée aussi**. Si la bande est clipée plus court que le trait qu'elle creuse,
   le trou se rouvre au bord de la fenêtre. Le cas gomme de T2 se rejoue, ET un
   cas neuf : gomme au bord de l'écran, pan d'un demi-écran, le trou suit.
6. **Bit-identité (n°76)** — `clipRect` absent ⇒ pas une comparaison de plus par
   sous-point si le prédicat est hissé hors boucle (même idiome que
   `cutSFourni`). Preuve : `?seed=100000`, `?seed=8000`, `?legacy=1` au pixel,
   plus le trait EN COURS chronométré comme en T1.
7. **`ensureGeometry` et le compte serré** — le budget alloué reste celui du pire
   cas (m × 97) ; seul le mesh POSÉ rétrécit. Si l'on veut aussi le pic, une
   pré-passe O(m) sans allocation compte les éléments gardés avant d'allouer.
   À faire seulement si la mesure le demande (et à dire si on ne le fait pas).
8. **`refreshVisible` et la fenêtre qui bouge** — le clip dépend de la VUE, donc
   un pan re-clipe. Avec l'ancre dyadique de T2, le ré-ancrage n'arrive qu'au
   changement de pas ; le CLIP, lui, devrait suivre le pan de plus près, sinon
   l'encre manque au bord après un demi-écran de pan. **C'est le vrai risque de
   boucle de fond de la tranche (classe n°4)** : re-clipper à chaque pan, c'est
   re-tesseller à chaque frame de pan. Réponse proposée : le rect est élargi d'un
   ÉCRAN entier (fenêtre × 3), et on ne re-clipe que quand la vue sort de ce
   rect élargi — une hystérésis en escalier, exactement l'idiome de la grille
   dyadique. Le compteur `loupeRetess` de la sonde doit le DÉNONCER s'il repart
   (leçon n°33).

### 10.4 Les cas de banc de T3 (et leurs sabotages, déclarés d'avance)

| # | ce que le cas dit | sabotage qui doit le faire rougir |
|---|---|---|
| 1 | à un palier profond, l'image clipée et l'image non clipée (`?clip=0`) coïncident DANS la fenêtre | marge de fenêtre à 0 ⇒ liseré au bord |
| 2 | un trait qui traverse la vue N fois montre ses N passages (spirale) | ne garder que la première plage ⇒ rougit |
| 3 | le COÛT tombe : sommets/indices par loupe, avant/après, à `?seed=8000` | — (mesure, pas assertion binaire) |
| 4 | le coût par FRAME avec 24 loupes reste sous plafond (**le trou de T2**, §10.1) | plafond de loupes porté à 200 |
| 5 | n°56 : la silhouette clipée = la portion correspondante du trait entier, à ≤ 1 px | le témoin qui RE-SIMULE la plage (§10.2) doit s'écarter de > 1 px |
| 6 | grain, gomme pixel, plafond, sorties n°49, piège E — **tous rejoués clip armé** | ceux de T2, inchangés |
| 7 | bit-identité ×3 seeds + coût du trait en cours | — |

### 10.4bis Le cas 4 est ÉCRIT (piège F) — arbitrage du lead du 2026-08-19

Le lead a tranché : **T4 passe devant T3**, et **le cas « coût par frame au
plafond de loupes » décide du sort de T3** — s'il tient le budget, T3 se parque
derrière la phase 2 avec ce plan ; sinon T3 suit T4. Le cas est donc écrit tout
de suite, et il est le 47ᵉ de la passe à jouer.

Ce qu'il fait : même document (30 traits en faisceau, gestes SCRIPTÉS donc
identiques par construction — aucune sonde de sérialisation inventée), même
plongée, même pan d'un pixel écran par frame, joué DEUX fois — loupe armée puis
`?reancrage=0`. Il lit deux grandeurs de natures différentes, et il dit
laquelle conclut quoi :

- **CPU moteur** (`perf()`, six seaux) — en RAPPORT A/B. Un rapport survit à
  une machine chargée ; une valeur absolue non ;
- **géométrie tenue** (`reancrage().sommets` / `.triangles`, ajoutés à la sonde
  dans ce même diff) — un COMPTE, insensible à la charge, au pilote et à
  l'heure. **C'est lui qui décide de T3**, et il s'imprime en note.

⚠️ **Ce que ce cas ne peut PAS conclure, et c'est écrit dans son en-tête** : le
harnais ouvre Chrome en `headless`. Le GPU d'une fenêtre sans écran ne dit rien
de celui de Reda — les ~1,6 M triangles/frame extrapolés au §10.1 restent donc
un COMPTE à porter au dossier, pas une durée mesurée. Si le verdict de T3 doit
s'appuyer sur du temps GPU, il faudra le prendre chez Reda, pas ici.

⚠️ **Les deux seuils du cas sont des BUDGETS, pas des calibrations** (leçon
n°107, dit dans le code) : 4 ms = la moitié du budget d'une frame à 120 Hz
laissée au CPU du moteur, ×4 = ce que la loupe a le droit de multiplier. La
mesure s'imprime à côté ; le jour où elle existe, ces seuils se réécrivent AVEC
elle.

**Une troisième assertion, qui ne coûte rien et couvre le piège n°8 du §10.3** :
`retess ≤ 1 par frame de pan`. Si le ré-ancrage se ré-armait à chaque frame de
pan (le livelock que la grille dyadique tue), le budget de temps le MASQUERAIT —
seul le compteur le dénonce (leçon n°33).

**Diff de `src/` que ce cas exige** : `__encre.reancrage()` rend deux champs de
plus, `sommets` et `triangles`, sommés sur les meshes de loupe POSÉS (lus sur
`mesh.geometry`, jamais re-dérivés — une seconde dérivation mesurerait autre
chose que ce qui est à l'écran, leçon n°66). `npm run build` vert.
### 10.5 Ce qu'il me faut avant de coder

1. **Un arbitrage sur l'ordre** : au vu du §10.1 (T3 = coût + prérequis phase 2,
   aucun pixel faux aujourd'hui), T4 passe-t-il devant ? Je code ce qu'on me dit,
   mais la question doit être posée AVANT et non après le diff.
2. **`src/tessellate.ts` est-il toujours à moi seul ?** (`zoom-t0` travaille sur
   `transverse.ts`, qui appelle le tessellateur mais ne l'écrit pas — à
   confirmer, le clip touche la boucle d'émission que `netCut` habite.)
3. **La contre-preuve §4.2 n°3 est non jouable sous la butée 10^11** : je propose
   de la remplacer par le couple cas 1 + cas 5 ci-dessus et de l'écrire au
   dossier comme dette, plutôt que de la déclarer passée.

## 11. PLAN DE LA TRANCHE T4 — SEUILS, HYSTÉRÉSIS, `precisionEcran()`, HUD

*(Écrit à sec, comme les plans T3 et le cas F. Les seuls chiffres cités sont ceux
que la passe de jeton du 2026-08-19 a produits — §8ter — ou ceux du dossier
`docs/zoom-profond.md` §2.4, et chacun est nommé avec sa source.)*

### 11.1 Ce que T2 a laissé à T4, et dans quel état

`LOUPE_A_HAUT = 8,4·10⁵` et `LOUPE_A_BAS = 1,0·10⁵` sont dans `src/main.ts` avec
la mention « **PROVISOIRES, ET LA TRANCHE T4 LES REMPLACE** ». Leur seule source
aujourd'hui est la PROSE du §2.4 du dossier (0,05 px d'erreur à l'entrée,
0,006 px à la sortie, rapport 8,4) — **aucune mesure ne les a choisis**. T4 doit
les SOURCER ou les changer, et écrire l'A/B des deux côtés (leçon n°107).

Ce que la passe a déjà établi, et qui contraint le choix :
- la loi `erreur_px = A × 2⁻²⁴` est vérifiée au banc (`sondeLoi.erreurPx ≤ 0,1`) ;
- après ré-ancrage, `pireA` reste à **1,0·10²** de ×10⁴ à ×10⁹, soit **6·10⁻⁶ px** ;
- **0 re-tessellation** sur 30 frames de pan au plafond de 24 loupes ;
- la garde a mesuré le battement de la plongée : **23 re-tess pour 36 changements
  de zoom** — donc l'entrée/sortie se déclenche bien par PALIERS, jamais par frame ;
- une loupe coûte **moins** que le champ pour ces traits (×0,87 de CPU moteur).

Cette dernière ligne est celle qui oriente T4 : **relâcher tard ne coûte rien**.
La question n'est donc pas « quand rendre la loupe » mais « quand la PRENDRE ».

### 11.2 Les quatre livrables de la tranche

**(a) `A_HAUT` sourcé par un balayage, pas par une phrase.** Balayage sur quatre
décades (8,4·10³ / 10⁴ / 10⁵ / 10⁶), et pour chacune trois colonnes :
1. l'erreur d'écran PIRE mesurée au bord (l'instrument sous-pixel du banc) ;
2. `actifs` après le balayage de zoom ORDINAIRE ×1 → ×10 — **doit rester 0** :
   une loupe posée en usage courant serait une régression de coût invisible ;
3. `retess` sur une plongée complète — le prix du seuil.

**Règle de décision écrite AVANT** : on prend le `A_HAUT` le plus GRAND dont
l'erreur pire reste sous **0,02 px** (deux fois la résolution de l'instrument,
qui est ~10⁻² px — un seuil sous sa propre résolution serait un seuil qu'on ne
sait pas vérifier, leçon n°119) ET dont la colonne 2 vaut 0. Si aucune décade ne
satisfait les deux, on rend les deux colonnes et c'est un arbitrage, pas un
choix d'agent.

**(b) `A_BAS` : l'hystérésis chiffrée par le BATTEMENT, pas par un rapport.**
Le rapport 8,4 est arbitraire. Ce qui compte est mesurable : combien de
prises/rendus une plongée-remontée provoque-t-elle ? On balaie `A_BAS` sur
`A_HAUT/8,4`, `A_HAUT/100`, `A_HAUT/10⁴`, et on compte `retess` sur un
aller-retour de zoom de 20 crans. Comme relâcher tard est GRATUIT (§11.1), on
prend le plus petit `A_BAS` qui ne retarde pas la remontée au-delà d'un cran de
molette visible. Sabotage obligatoire : `A_BAS = A_HAUT` (bande nulle) ⇒ le
battement doit exploser, sinon le cas ne mesure rien.

**(c) `precisionEcran()` exposé — et prouvé CONTRE le pixel.** Signature
proposée : `precisionEcran(): { pireA, erreurPx, source }` où `source` dit
`'champ'` ou `'loupe'` (leçon n°50 : la grandeur ne vaut rien sans son
référentiel). Deux clients : le clamp de la lame 1 (qui pourra raffiner sa butée
au lieu de la coder), et le HUD. **Le cas de banc qui compte** : à un palier
donné, `erreurPx` doit s'accorder avec l'erreur RÉELLEMENT mesurée au bord par
l'instrument sous-pixel, à un facteur 3 près. Une sonde qui annonce une précision
que le pixel dément est pire qu'aucune sonde (n°78).

**(d) La ligne de HUD sous `d` — la règle UX de Reda appliquée à un état
invisible.** Aujourd'hui, rien à l'écran ne dit qu'un trait est sous loupe. La
ligne dira trois choses : **combien** (`n/24`), **quelle précision**
(`erreurPx`), et **si le mécanisme est armé**. Forme, calquée sur l'idiome du
fichier (`src/debug.ts` : on passe des NOMBRES, on ne formate que si l'overlay
est visible) :
- `DebugFrameInfo.loupes: number` — `ancresLoupe.size`, ou **`-1` = désarmée**
  (`?reancrage=0`), exactement le sentinel `porteur === -1` du même fichier ;
- `DebugFrameInfo.loupeErreurPx: number`.

⚠️ **Le piège de coût est ici et il est nommé** : `pireA` exige un balayage des
loupes. Il ne doit PAS se faire dans le ticker. Il se met à jour dans
`refreshVisible`, qui calcule DÉJÀ `A` pour chaque trait visible (un `let
loupePireA` mis à jour dans la boucle existante) ; le ticker n'y lit qu'un
nombre. Coût par frame : deux lectures.

### 11.3 Les pièges vus d'avance

1. **n°107 — un seuil encadre son propre A/B.** Les deux balayages ci-dessus SONT
   cet encadrement ; sans eux, T4 ne fait que déplacer des constantes.
2. **n°33 — toute baisse de `A_HAUT` rapproche le seuil de l'usage courant.** Le
   cas « la sonde ne TRAVAILLE PAS au zoom ordinaire » (`retess === 0 &&
   actifs === 0` après ×1 → ×10) est le filet, et il existe déjà : il doit rester
   vert à chaque valeur essayée. S'il rougit, la valeur est écartée, pas le cas.
3. **n°76 — `?reancrage=0` doit rester un court-circuit.** La ligne de HUD doit
   dire « désarmée » et non « 0 loupe / 0,000 px » : un état éteint qui s'affiche
   comme un état sain est exactement l'indicateur menteur de la n°43.
4. **n°50 — l'unité dans le HUD.** `erreurPx` est en px ÉCRAN. La ligne doit
   l'écrire ; « 0,006 » sans unité se lira en px de dessin un jour.
5. **n°11 — TDZ.** `loupePireA` est un `let` de module : il rejoint le bloc déjà
   déclaré AU-DESSUS de `tools.install` (le couloir), avec `ancresLoupe`.
6. **Bit-identité.** Changer des seuils ne peut rien changer sous le seuil : les
   trois semis doivent rester bit-identiques. C'est le contrôle qui dit qu'on n'a
   pas déplacé autre chose que des constantes.
7. **La butée produit à 10^11** borne toujours ce qu'on peut voir (§9 risque 3) :
   un `A_HAUT` choisi sur des paliers inatteignables serait un choix non
   vérifiable.
8. **Le clamp de la lame 1 est un CLIENT, pas une dépendance.** T4 EXPOSE
   `precisionEcran()` ; il ne rebranche pas le clamp dessus. Ce serait un second
   sujet dans le même diff — signalé, pas fait (protocole §1).

### 11.4 Les cas de banc de T4

| # | ce que le cas dit | sabotage qui doit le faire rougir |
|---|---|---|
| 1 | table de balayage de `A_HAUT` (erreur pire · actifs au zoom ordinaire · retess) | — (c'est la table qui SOURCE, elle ne s'asserte pas) |
| 2 | à la valeur retenue, l'erreur pire reste sous le seuil ET `actifs = 0` au zoom ordinaire | `A_HAUT` d'une décade au-dessus |
| 3 | battement : un aller-retour de 20 crans coûte ≤ N prises/rendus | bande nulle (`A_BAS = A_HAUT`) |
| 4 | `precisionEcran().erreurPx` s'accorde au bord MESURÉ (facteur 3) | sonde qui rend `pireA` de la loupe au lieu du champ |
| 5 | HUD : la ligne existe, dit `n/24` et l'erreur en px écran | `?reancrage=0` ⇒ elle doit dire « désarmée », pas « 0 » |
| 6 | bit-identité ×3 semis + les 47 cas de la passe rejoués | — |

### 11.5 Ce que T4 ne fera PAS

- rebrancher le clamp de la lame 1 sur `precisionEcran()` (piège 8) ;
- toucher à la grille dyadique, qui est livrée et mesurée (T2, écart (a)) ;
- toucher à `chunkfield.ts` — la zone minée reste fermée, comme en T2.
