# TRANCHE « chemin chaud — locales de ChunkField.layout » — rapport d'implémentation

Auteur : agent `fix-chemin-chaud`. Base : `1f19740` (branche `vague10-theme`).
**Aucun commit fait.** Livrable = patch gelé + ce rapport. La garde
`hot-path-guard` passe ensuite, puis le test de Reda.

Fichiers du livrable :

- patch : `<SP>/fix-chemin-chaud.patch` (42 insertions, 21 suppressions, un seul fichier)
- empreintes : `<SP>/fix-chemin-chaud.SHAS.txt`
- copie du fichier patché : `<SP>/fix-chemin-chaud.chunkfield.ts`
- microbanc de coût écrit pour cette tranche : `<SP>/fix-chemin-chaud.mesure-cout-layout.mjs`
  (il n'est PAS dans le patch — à verser dans `bancs/` seulement si le lead le veut)

## 1. Résumé du diff

`src/chunkfield.ts`, fonction `layout()` seule (l. 476-556 après patch) : la pose
caméra déjà capturée en tête (`this.camX/camY/camZoom/camW/camH/camAngle/camCos/
camSin`) est **hissée en huit `const` locales** juste avant la boucle, et les deux
branches de culling (angle 0 et canevas tourné) les lisent au lieu de relire
`camera.x` ×2, `camera.y` ×2, `camera.zoom` ×4 par entrée. Pour chaque entrée
**visible**, les deux appels `camera.worldToScreenX/Y` sont remplacés par leur
arithmétique développée sur ces mêmes locales — c'est **mot pour mot l'idiome déjà
en place dans `makeEntry` (l. 256-265) et `openFresh` (l. 841-850)**, donc rien de
nouveau n'entre dans le fichier. Aucune autre fonction touchée, aucun état ajouté,
aucun comportement changé.

Pourquoi : depuis T1 (`78dfc74`), `camera.x/y/zoom` sont des **accesseurs composés**
(`composer()` remonte la chaîne de nœuds, `camera.ts:195/255`), et cette boucle
tourne par entrée × par champ × par calque × par frame depuis le ticker
(`main.ts:16681`).

## 2. Auto-checklist §2 — les six classes, une par une

### 1. Unités (n°50)

Aucune comparaison ni affectation **nouvelle** : chaque expression réécrite a les
mêmes deux membres qu'avant, dans les mêmes unités. Le détail, formule par formule :

| formule (après) | membre gauche | membre droit | unité du résultat |
|---|---|---|---|
| `(e.bx0 - camX) * camZoom + camW / 2` | `e.bx0` px MONDE (repère de racine) | `camX` px MONDE (`camera.x`, pose COMPOSÉE) | px ÉCRAN (`camZoom` = px écran / px monde ; `camW/2` = px écran) |
| idem `by0/by1/bx1` en x et y | — | — | px ÉCRAN |
| `vis = x1 > -32 && … && x0 < camW + 32` | px ÉCRAN | px ÉCRAN (marge 32 px écran) | booléen |
| `cx0 = (e.bx0 - camX) * camZoom` (branche tournée) | px MONDE | px MONDE | px ÉCRAN **non translatés** (le centre de fenêtre est ajouté APRÈS la rotation — exactement comme avant) |
| `ax = cx0 * c - cy0 * s` | px écran | cosinus/sinus SANS unité | px écran tournés |
| `x0 = Math.min(ax,…) + camW / 2` | px écran tournés | px écran | px ÉCRAN |
| `ux = (e.wx - camX) * camZoom` | `e.wx` px MONDE (ancre monde du chunk, `makeEntry`) | px MONDE | px ÉCRAN non translatés |
| `ux * camCos - uy * camSin + camW / 2` | px écran | sans unité, puis px écran | px ÉCRAN (= `worldToScreenX`, cf. ci-dessous) |
| `ux * camSin + uy * camCos + camH / 2` | idem | idem | px ÉCRAN (= `worldToScreenY`) |
| `camZoom / e.scale` | px écran / px monde | px de chunk / px monde | facteur d'échelle du mesh, SANS unité (inchangé) |
| `camAngle === 0`, `mesh.rotation = camAngle` | radians | radians | — |

**Bit-identité, démontrée et non supposée.** Deux points :

1. *Capture ≡ relecture.* `camera.x/y/zoom` sont des accesseurs **purs** : ils lisent
   `_x/_y/_z`, la table de nœuds et `node`, et n'écrivent que le mémo clé-sur-`node`
   (`camera.ts:229`). Entre la capture (l. 471-478) et la boucle, **rien n'écrit la
   caméra** : le corps de la boucle ne fait que `mesh.visible`, `mesh.position.set`,
   `mesh.scale.set`, `mesh.rotation` (Pixi ne rappelle rien ici). Deux lectures d'un
   accesseur pur sur un état inchangé rendent les mêmes octets. Les valeurs hissées
   sont donc, **par construction**, celles que les relectures supprimées rendaient.
2. *`worldToScreen*` développée.* `camera.ts:621-636` calcule
   `(wx - cx) * z * cosA - (wy - cy) * z * sinA + viewW / 2`, c'est-à-dire
   `((wx-cx)*z)*cosA − ((wy-cy)*z)*sinA + viewW/2` par associativité à gauche de JS.
   Ma réécriture pose `ux = (e.wx - camX) * camZoom`, `uy = (e.wy - camY) * camZoom`,
   puis `ux*camCos − uy*camSin + camW/2` : **mêmes opérandes, mêmes opérations, même
   ordre**, donc même résultat IEEE-754 au bit. Idem en Y (`+` au lieu de `−`, `camH`).
   La branche TOURNÉE du culling n'est pas concernée par ce remplacement — elle garde
   sa formule à quatre coins, seuls ses opérandes changent de source.
3. *Le piège A-2 est préservé.* Les champs de nœud (`chunksParNoeud`) reçoivent
   aujourd'hui la caméra RACINE ; mon diff lit **les mêmes accesseurs racine**, à la
   même profondeur de composition. Le comportement latent est reconduit à l'octet
   près, ni réparé ni aggravé — il reste pour T2b-2.

### 2. État transitoire (n°49)

**Sans objet, et c'est argumenté** : le diff n'introduit **aucun drapeau, aucun champ
d'instance, aucune durée de vie**. Les huit `const` sont des locales de bloc, écrites
une fois et lues dans la même invocation de `layout()`, sans qu'aucun appel ne
s'intercale (même discipline que `_cx/_cy` de `camera.ts:188` et que `c`/`s` déjà
présents dans la branche tournée). Aucune branche de montage/démontage/cuisson n'est
touchée : `refreshVisible` (ses deux branches), `processMountQueue`, la purge de
`mounted`, `compose`, les tuiles et les vignettes ne voient pas ce diff — il ne
change ni ce qui est monté, ni ce qui est cuit, ni ce qui est visible (`vis` est
calculé bit à bit comme avant). Les champs d'instance `camX/…/camSin` gardent
exactement le même cycle qu'avant (écrits en tête de `layout`, lus par `makeEntry` et
`openFresh` pour positionner un chunk né après le layout — leçon n°9/34) : je n'ai
touché ni leur écriture, ni leurs lecteurs.

### 3. TDZ (n°11)

**Sans objet** : rien n'est ajouté à `clearSelection` ni à un callback de
`tools.install`, et `main.ts` n'est pas touché. Les `const` vivent dans le corps
d'une méthode de classe, déclarées **avant** leur unique usage (la boucle qui suit) ;
`camAngle` est déclarée avant le `else if (camAngle === 0)` qui la lit. Aucune
variable de module n'entre au fichier.

### 4. Boucle de travail de fond (n°33/n°50) — « ce diff peut-il ré-armer une recuisson ? »

**Non, et voici le déroulé.** `layout()` ne fait AUCUN append, AUCUN remove, ne touche
ni `entries`, ni `byStroke`, ni `topCache`, ni `job`, ni `disordered`, ni
`tessDetail` : elle lit `e.bx0/by0/bx1/by1/wx/wy/scale` et écrit des propriétés de
`mesh`. Le diff ne change pas cette portée d'un caractère. Les deux déclencheurs de
travail de fond sont ailleurs et lisent d'autres entrées :
`maintain()` → `pickRebake()` choisit sur `slots.size`, `disordered`, `tessDetail`
vs `camZoom` (champ d'instance, écrit en tête de `layout` **avant** mon diff et
inchangé par lui), et `add()` route vers le chunk de tête. Comme `camZoom` reçoit la
même valeur qu'avant (§1, point 1), le critère de recuisson `tessDetail` vs détail
souhaité rend le même verdict à la même frame — le cycle « après convergence + 1
trait » est donc **identique à celui d'avant le patch** : le trait entre par `add()`,
marque éventuellement sa cellule, `pickRebake` la choisit une fois, `stepRebake`
converge, et plus rien ne se ré-arme. Aucun chemin nouveau ne peut annuler un job par
effet de bord (leçon n°33) puisque aucun chemin nouveau n'existe. Confirmation
empirique : les trois passes du banc `zoom-profond` (§3) incluent la sonde de
livelock du ré-ancrage et rendent les mêmes verdicts qu'à nu.

### 5. Fondu et geste (n°47/n°41)

**Sans objet** : aucun trait ne change de résidence (rien n'entre ni ne sort d'un
chunk), donc aucun contenu ne transite par un chemin à fondu ; `aBirth`/`uNow` ne
sont pas touchés, `layout` n'en a jamais rien su. Un trait déplacé (`dragging`, mesh
individuel via `layoutStroke`) suit un autre chemin que celui-ci, non modifié. Les
mesures que je rapporte au §3 ne sont pas des mesures post-fondu : le banc `etage`
attend l'événement de convergence de la caméra et les `dodo()` du microbanc laissent
passer des millisecondes RÉELLES (1500 + 800 + 1200 ms) avant toute lecture.

### 6. Vérité document vs rendu (n°48/n°43)

**Sans objet, mais deux points à énoncer.** Le diff ne fait affirmer un état à
personne : `vis` reste ce qu'il était (culling par la bbox d'ENCRE, leçon n°45 — je
n'ai pas touché au choix des bornes, seulement à la source des scalaires de la
caméra) ; aucune structure de rendu ne devient une preuve de vacuité. Les vignettes,
qui lisent `contentBounds()`, ne sont pas touchées. Côté banc, ma preuve de
non-régression est faite sur le **document rendu** (empreintes d'image du champ,
pixels d'encre comptés par l'export) et sur des **bits IEEE de caméra**, pas sur
« le chunk paraît là où il faut ».

## 3. Preuves

### 3.1 Typecheck / build — VERT

```
> encre-infinie@0.1.0 build
> tsc && vite build
…
✓ built in 2.13s
```

(joué dans le worktree patché, deux fois : après écriture du diff et après
ré-application finale du patch gelé.)

### 3.2 `npm run banc:etage` — non-régression AU BIT, ligne à ligne

Rejoué **avant** (arbre nu) puis **après** (patché), même serveur, port 5315,
sous jeton, `idle` 82-83 %.

| | AVANT (nu) | APRÈS (patché) |
|---|---|---|
| bilan | **36 OK · 0 KO · 2 contre-preuves, 0 ratée** | **36 OK · 0 KO · 2 contre-preuves, 0 ratée** |
| NEUTRE régime `direct` | 99 comparaisons · 0 écart | 99 comparaisons · 0 écart |
| NEUTRE régime `composite` | 99 comparaisons · 0 écart | 99 comparaisons · 0 écart |
| NEUTRE régime `legacy` | 99 comparaisons · 0 écart | 99 comparaisons · 0 écart |
| NEUTRE régime `farMode` | 30 comparaisons · 0 écart | 30 comparaisons · 0 écart |
| rendu profond vs témoin | 72541 px → 72541 px aux 3 zooms (10⁹, 5·10⁹, 5·10¹⁰) | 72541 px → 72541 px, mêmes 3 zooms |
| pan long + plongée + retour | (276, 376) → (276, 376) | (276, 376) → (276, 376) |
| pose au BIT à travers la bascule | `x 0000000000000000 → 0000000000000000` | idem |
| contre-preuves n°1 et n°2 | TOMBE (bon) ×2 | TOMBE (bon) ×2 |
| erreurs de page | 0 | 0 |

Les **327 champs** comparés au témoin `78dfc74` (empreintes d'image des quatre
régimes + six champs de caméra en hexadécimal IEEE + états de régime) rendent
**0 écart des deux côtés**. C'est la preuve de bit-identité que la lecture du code
annonçait.

### 3.3 `npm run banc:zoom-profond`, sections T1 + oracle — **verdicts de la ligne de base retrouvés**

Le banc a été coupé après le bilan de la section oracle (les sections MUR/T3 qui
suivent sont hors périmètre ; leur `KO exception` dans les logs est la conséquence de
ma coupure, pas un résultat).

**Trois passes de chaque côté**, parce que la première passe patchée avait rendu un
KO de plus et qu'un rouge ne se croit pas sans être classé :

| passe | T1 | oracle | cas `instrument farMode · STAGE vs ÉCRAN` |
|---|---|---|---|
| AVANT #1 (nu) | 5 OK · 0 KO | **56 OK · 1 KO** | OK — écart max 0,0592 px |
| AVANT #2 (nu) | 5 OK · 0 KO | **56 OK · 1 KO** | OK — écart max 0,0592 px |
| AVANT #3 (nu) | 5 OK · 0 KO | 55 OK · 2 KO | **KO** — 10^6 : stage 399,65 / écran 400,00 |
| APRÈS #1 (patché) | 5 OK · 0 KO | 55 OK · 2 KO | **KO** — 10^9 : stage 399,94 / écran 400,33 |
| APRÈS #2 (patché) | 5 OK · 0 KO | **56 OK · 1 KO** | OK — écart max 0,0592 px |
| APRÈS #3 (patché) | 5 OK · 0 KO | **56 OK · 1 KO** | OK — écart max 0,0592 px |

Le KO **structurel et connu** est le même des deux côtés, à la lettre : `T4 ·
precisionEcran() est une BORNE HAUTE du terme d'ANCRE` (`bord perdu à 10^2 · sonde >
1 px à 10^5 · pessimisme -3 décade(s)`) — c'est le rouge d'instrument que l'audit
avait déjà noté (« 5 OK T1, 56 OK/1 KO oracle »). **Les verdicts attendus sont donc
retrouvés exactement.**

Le KO supplémentaire de la passe APRÈS #1 est **classé instrument instable, avec
preuve** : il se produit aussi sur l'arbre **NU** (passe AVANT #3), à un autre palier
(10^6 au lieu de 10^9), avec un écart du même ordre (0,35 vs 0,39 px pour un seuil de
0,1 px). C'est un cas `farMode` dépendant du timing de cuisson des tuiles : sa table
de paliers bouge d'une exécution à l'autre des DEUX côtés (par exemple `y−CY` à
10^10 : −0,353 sur une passe, −0,064 sur la suivante, sur le même build). 1 occurrence
sur 3 à nu, 1 sur 3 patché : distribution identique.

### 3.4 Mesure de COÛT — fenêtre calme, six exécutions

Fenêtre : `load 1 min` entre 2,0 et 3,2 (< 6) et `idle` entre 82 % et 91 % (≥ 70 %) —
les deux critères des mesures de TEMPS du jeton sont satisfaits, jeton tenu.

`__encre.perf().chunks` **ne convient pas** ici et je ne m'en sers pas : c'est un
MAXIMUM par frame (`main.ts:16693`) qui englobe `stack.maintain`, budgétée à 2,5 ms —
la recuisson noierait un gain de quelques microsecondes. J'ai donc écrit un microbanc
qui appelle `stack.layout(camera)` en direct (elle est idempotente : elle n'écrit que
des transforms de mesh et rend le compte visible), 400 appels par lot, médiane de 11
lots, sur `?seed=8000` **promené** à l'échelle de travail (24 pans) pour que des
cellules soient réellement cuites — scène de 34 nœuds Pixi, 7 entrées visibles à la
racine, des deux côtés.

| build | RACINE (`node 0`) | ÉTAGE (`node 1`, zoom 5·10⁹) |
|---|---|---|
| NU #1 / #2 / #3 | 2,3 / 2,5 / 2,8 µs par layout | 12,2 / 12,0 / 12,2 µs |
| PATCHÉ #1 / #2 / #3 | **0,5 / 0,8 / 1,0 µs** | **3,3 / 2,5 / 2,8 µs** |

Soit **≈ ×3 à la racine** (−1,6 µs) et **≈ ×4,3 à l'étage** (−9,3 µs) par appel de
`layout` sur ce champ. Trois précisions honnêtes :

- l'échelle absolue est petite **parce que la planche l'est** (~30 chunks) ; le coût
  est linéaire en nombre d'entrées, et c'est le facteur qui se transporte, pas les µs ;
- à l'étage, aucune entrée n'est visible à ce zoom : le gain mesuré est celui du
  **culling seul**. Le gain des deux `worldToScreen*` par entrée visible s'ajoute à
  celui-là et n'est mesuré ici qu'à la racine ;
- un microbanc mesure un JIT chaud sur des données constantes : il donne un **ordre
  de grandeur et un signe**, pas un chiffre de frame réelle.

## 4. Script de banc pour Reda (navigateur — je ne peux pas le jouer)

Je ne pilote pas le navigateur en interactif : ce qui suit est à jouer à la main.
Serveur : `npm run dev` (port habituel), Chrome.

1. **Non-régression au repos** — ouvrir `?seed=100000`, laisser la vue se remplir,
   ne toucher à rien. Rien ne doit clignoter, aucun chunk ne doit sauter, l'image
   doit être celle d'avant. Puis dessiner 3 traits qui se croisent : l'empilement ne
   doit pas rebasculer (leçon n°40-41).
2. **Le geste sous la pointe** — `?seed=8000` : dessiner vite 20 traits, en pannant
   entre chaque. Le trait doit rester sous la pointe (< 10 ms ressentis) et rien ne
   doit se figer. C'est le seul juge qui compte.
3. **Le culling, aux deux branches** — vue dense, dézoomer jusqu'aux tuiles puis
   remonter : aucun trait ne doit « disparaître » en bord d'écran. Puis **tourner le
   canevas** (rotation, T22) de ~30° et refaire le même aller-retour de zoom : c'est
   la branche tournée du culling, celle dont je n'ai changé que la source des
   scalaires. Un chunk qui s'éteint en diagonale serait le symptôme à rapporter.
4. **Le positionnement des chunks en profondeur** — `?seed=8000`, zoomer au-delà de
   4,29·10⁹ (la bascule d'étage) puis panner longuement et revenir : le dessin doit
   retomber au même pixel. C'est le chemin où les accesseurs composaient le plus.
5. **Naissance de chunk après layout** — dessiner un trait dans une zone jamais
   visitée pendant que la vue bouge : le chunk neuf doit apparaître à sa place, pas
   une frame en haut à gauche à l'échelle 1 (leçon n°34 — chemin `makeEntry`, non
   modifié, mais il partage les champs `camX/…` que ce diff lit).
6. **Repli** — `?legacy=1` : rien ne doit changer (ce moteur n'a pas de `ChunkField`).

## 5. Risques et questions ouvertes

- **Le risque principal est l'associativité flottante**, et je l'ai traité par
  raisonnement (§2.1) **et** par mesure (327 champs au bit, 0 écart, quatre régimes).
  Ce que je ne peux pas prouver depuis ici : un chemin où la caméra serait **écrite
  pendant** `layout()` — j'ai vérifié le corps de la boucle (uniquement des écritures
  sur `mesh`), mais si un jour un rappel Pixi s'y intercalait, la capture en tête
  divergerait de la relecture. Elle divergerait déjà aujourd'hui pour `camX/…` : le
  diff ne crée pas ce risque, il l'étend de 8 champs à 8 champs.
- **Le cas `instrument farMode · STAGE vs ÉCRAN` du banc `zoom-profond` est
  instable** (1 occurrence sur 3, des deux côtés). Ce n'est pas mon sujet et je ne
  l'ai pas touché, mais il mérite d'être signalé au lead : tel quel, il peut faire
  accuser à tort la prochaine tranche. Je le signale, je ne le corrige pas
  (protocole §1 : un correctif = un diff).
- **La mesure de coût est un microbanc**, pas une mesure de frame réelle sous le
  doigt de Reda. Le signe et le facteur sont solides (six exécutions, aucune
  inversion), l'absolu ne se transpose pas.
- **Le constat A-2** (les champs de nœud reçoivent la caméra racine) est **reconduit
  à l'identique** — c'est demandé, et c'est vérifiable dans le patch : aucune ligne
  ne change la source de la pose, seulement le nombre de fois qu'on la lit.
- Le microbanc `mesure-cout-layout.mjs` est **hors patch**. S'il doit être gardé, il
  faut décider où (`bancs/`) et sous quel nom — je ne l'ai pas versé de moi-même.
- Ce qui n'a **pas** été joué : le reste de la suite de bancs (gestes, brosses,
  compose…). Le diff ne sort pas de `layout()` et le banc `etage` couvre les quatre
  régimes de rendu au pixel, mais je n'en fais pas une preuve d'innocuité globale.

## 6. Hygiène

- Worktree `/tmp/wt-fix-chemin-chaud` (créé depuis `1f19740`, `node_modules` en
  `cp -Rc`), serveur sur le **port 5315** uniquement, jeton pris avant tout bloc de
  mesure et relâché après, un seul Chrome headless à la fois.
- Check de non-régression par symbole : `git log 1f19740..vague10-theme -- src/` est
  **vide** — personne n'a committé sous moi, aucun risque de revert silencieux.
- Dépôt principal vérifié : `HEAD = 1f19740`, `git status` **propre**, branche
  `vague10-theme` intacte. **Aucun commit, aucun merge.**
