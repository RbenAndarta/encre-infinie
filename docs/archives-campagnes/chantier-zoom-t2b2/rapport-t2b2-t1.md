# T2b-2 / TRANCHE 1 — « le jalon monte sur HEAD »

Agent `t2b2-t1`, 2026-08-21, 14:40 → 15:35. Aucun commit. Dépôt principal jamais
modifié (vérifié propre à l'entrée et à la sortie). Serveur de Reda (5173) jamais
touché.

> **VERDICT — le jalon est NEUTRE SUR HEAD, mesuré.** Trois bancs rendent une
> sortie **bit-identique** entre HEAD nu et HEAD+patch (`banc:etage` 44/0,
> `banc:rotation` 13/0, `banc:gestes` 23/0 — sha256 de sortie égaux) ; le banc
> du zoom profond rend **7 rouges des deux côtés, aux mêmes titres**, sur quatre
> runs ; et le trou de couverture nommé par le rejeu est **comblé** : rotation
> et gestes traversent bien les sites T convertis. Aucune ligne supprimée par le
> patch n'appartient à un commit arrivé sous sa base.

> ## ⚠️ DELTA v2 (16:0x) — LIRE AVANT DE COMMITTER
>
> La garde a rendu **BLOQUANT** et elle avait raison : `endStroke` passait
> encore `camera.zoom` (racine) à `planifierGomme` alors que `wx/wy` venaient
> d'être convertis dans le nœud de naissance et que `zoomNaissance` était capturé
> trois lignes plus haut. **Neutre au bit aujourd'hui** — donc invisible à mes
> quatre bancs et à `tsc` — mais il rendait fausse la promesse de
> `ndNaissance()` (« lever l'épingle est cette ligne-ci, et elle seule ») : à la
> levée, la gomme destructive serait partie à 2³² de la bonne échelle.
>
> **Le patch à committer est `<scratchpad>/t2b2-t1-v2.patch`**
> (sha256 `6d4406bc…`, base `22325b1`). La v1 est renommée
> `t2b2-t1-v1-PERIME.patch` pour écarter toute confusion mécanique.
>
> **Le delta v1 → v2 est d'UNE ligne de code**, mesuré par diff des deux patchs :
> `camera.zoom` → `zoomNaissance`. Tout le reste est du commentaire — deux
> rectifications de prose (la réserve d'allocation de `ecranVersNoeud` /
> `vecteurVersNoeud` ; l'invariant de `indexFor` écrit à sa source et le filtre
> d'`accrocherAuVoisin` requalifié en ceinture redondante) et cinq marquages
> `⚠️ DETTE-T4`. `tsc` et `npm run build` verts. **Aucun banc rejoué** —
> dérogation argumentée par la garde, qui a démontré la bit-identité des deux
> expressions aux deux régimes ; les mesures du § 5 restent valides puisque
> l'arbre v2 ne diffère de l'arbre mesuré que par cette ligne.
>
> **Un fait de la garde corrigé avant de l'écrire dans le code** : elle annonçait
> « 9 sites d'insertion » et « aucune affectation de `.nd` dans `src/` ». Il y en
> a **cinq**, et il existe **une** affectation `.nd =` (`reperes.ts:222`) — mais
> sur un `Repere`, pas un `StrokeRec`, donc l'invariant tient. Le commentaire
> écrit dit cinq. Recopier « neuf » aurait été la leçon n°116.
>
> Les trois questions que je posais au § 7 sont tranchées en **dettes** par la
> garde ; elles sont désormais marquées dans le code, `endStroke` en tête (son
> `return` est le plus dangereux : il sort après `drawing = false` et avant
> `livePoints = []` / les deux `visible = false`, donc il laisserait le ruban vif
> affiché et contaminerait le trait suivant).

---

## 1. Résumé du diff

`git apply -3` du patch archivé `docs/archives-campagnes/t2b2.patch`
(sha256 `2dfa0cff…`, **vérifié avant application**) sur un worktree détaché sur
HEAD `930163b`.

| | |
|---|---|
| fichiers | `src/camera.ts` (+48 / −0), `src/main.ts` (+191 / −42) |
| effet total | **23 hunks · 239 ajouts · 42 retraits** |
| dérive du 3-way | **aucune** : les lignes `+` et `−` de l'effet sur HEAD sont identiques **une à une** à celles du patch archivé (diff à 0 ligne, des deux côtés) ; `git apply --check` **sans** 3-way passe aussi (exit 0) |
| patch gelé | `<scratchpad>/t2b2-t1.patch`, sha256 `b7afd421…` |

**Ce que ça fait, en trois lignes.** La caméra gagne deux conversions
écran→nœud (`ecranVersNoeud`, `vecteurVersNoeud`), sans allocation, écrivant
dans `ptX/ptY`. `main.ts` gagne deux portes uniques — `ndNaissance()` (où naît
l'encre, **épinglé à 0**) et `ndCommun(traits)` (le nœud partagé, ou `−1`).
Six sites « pioche » et cinq sites « transforme » passent de la pose de racine à
la pose par nœud ; les trois naissances (trait vif, remplissage, texte) prennent
leur nœud à `ndNaissance()`. Aucun comportement ne change tant que cette
fonction rend 0.

### Une correction au compte annoncé par le rejeu

Le rejeu annonçait « 42 suppressions / **235** ajouts ». Le vrai compte est
**239**. L'écart n'est pas une dérive : son `grep -c '^+[^+]'` ne compte pas les
**4 lignes ajoutées vides** (`+` seul). Re-mesuré ici par `git diff --numstat`
(48 + 191) et par `awk` sur le patch archivée : les deux donnent 239/42, et ils
coïncident. Le patch archivé et son effet sur HEAD sont **le même texte**.

---

## 2. Auto-checklist §2 — les six classes, sur le diff effectif

### 1. Unités (n°50) — la classe centrale de cette tranche

Le patch fait passer onze sites de « champ de racine » à « champ du nœud `n` ».
Les deux membres de chaque expression touchée :

| site | expression | membre gauche | membre droit | verdict |
|---|---|---|---|---|
| `ecranVersNoeud` | `vueX + (ax·cosA + ay·sinA)/vueZoom` | `vueX` = unités de `nd` (posé par `poserVue(nd)`) | px écran ÷ (px écran / unité de `nd`) = unités de `nd` | homogène |
| `vecteurVersNoeud` | `(dxPx·cosA + dyPx·sinA)/vueZoom` | — | idem, **sans origine** — correct pour un vecteur | homogène |
| `accrocherAuVoisin` | `r = ACCROCHE_TRAIT_PX / vueZoom` | `r` comparé à `wx±r`, unités de `ndAcc` | px écran ÷ (px écran/unité) | homogène |
| idem | `d2 < best` | `projeterSurTrait` rend un carré **en unités du trait** | `r·r`, unités de `ndAcc` | homogène **parce que** le patch ajoute le filtre `(s.nd ?? 0) !== ndAcc` |
| `eraseAt` ×2 branches | `rw = eraserSize / vueZoom` | rayon en unités de `nd` | px écran ÷ (px écran/unité) | homogène |
| `pileSousPointe` | `rw = rPx / vueZoom` | tolérance en unités de `nd` | `CLICK_TOL_PX` est en **px écran** aux trois appelants | homogène — et c'est ce qui justifie le changement de signature |
| `couperAuxCiseaux` | `lx = (ptX − s.originX)·s.drawZoom` | `ptX` posé dans `s.nd`, `originX` **du même trait** | `drawZoom` = px dessin / unité de nœud | homogène ; c'est un **fix** d'unité, l'ancien code mélangeait racine et trait profond |
| `nudgeSelection` | `dx = ptX` (via `vecteurVersNoeud(…, ndPousse)`) | delta en unités du nœud poussé | `moveStrokes` déplace des traits **de ce nœud** | homogène |
| `startXform` / `updateXform` ×2 | `atan2(wy−pvy, wx−pvx)` et `src[i] + (wx−dwx)` | `wx/wy` dans `ndXf` | `pvx/pvy` et `src[]` viennent de la **boîte de sélection**, donc du même nœud | homogène ; et la différence `wx−dwx` est prise dans **un seul** repère (les deux points sont posés avec le même `ndXf`) |
| `endStroke` | `zoomNaissance = camera.vueZoom` | échelle du trait | lu **immédiatement après** `ecranVersNoeud(fx, fy, ndNe)`, donc du **même** nœud que `wx/wy` | homogène — c'est exactement l'exigence « pose et échelle du même nœud » |

**Le point d'unité qui porte toute la tranche, démontré au code** (pas seulement
mesuré) : `ecranVersNoeud(px, py, 0)` doit rendre le même bit que
`screenToWorld(px, py)`.

- Caméra à la racine (`node === 0`) : `poserVue(0)` prend la branche
  `nd === this.node` et **recopie** `_x/_y/_z` ; les accesseurs `x/y/zoom`
  rendent `_x/_y/_z`. Même expression, opérande pour opérande. Identique au bit.
- Caméra **descendue** (`node !== 0`) : `screenToWorld` lit la pose composée
  (`composer` + `facteurRacine`), `poserVue(0)` parcourt
  `table.chaine(node, 0)`. J'ai comparé les deux parcours :
  `composer` boucle « tant que `n.parent !== RACINE` », `chaine(nd, 0)` s'arrête
  sur `cur.id === 0` — **les mêmes nœuds, dans le même ordre**, avec la formule
  littéralement identique `x = n.ox + x·2^−ETAGE_E`. Et
  `facteurRacine = 2^(ETAGE_E·d)` avec le `d` de `majMemo`, compté sur la
  **même** condition que `composer`, donc `d === ch.length`, donc
  `vueZoom === zoom`. Identique au bit **aussi hors racine**.

Rien d'autre n'est comparé : `strokeHitAt` rend un **booléen** calculé dans le
repère du trait, et le départage de `pileSousPointe` se fait sur
`(rang de calque, order, id)` — trois clefs du **document**, sans unité.

### 2. État transitoire (n°49)

**Aucun drapeau n'est ajouté** — ni sur `StrokeRec`, ni sur un calque, ni au
module. Donc aucune branche de montage/démontage/cuisson n'a de nouvelle
obligation : `refreshVisible` (les deux branches, dense comprise),
`processMountQueue`, la purge de `mounted`, `compose`, les tuiles et les
vignettes sont **inchangées** — le patch ne touche aucune de ces fonctions
(vérifié : le diff ne contient que `camera.ts` et les onze sites listés).

Trois états transitoires *de fait* méritent d'être nommés :

**(a) `camera.ptX/ptY`, tampon de retour.** Sa durée de vie est « jusqu'au
prochain appel ». J'ai vérifié **chaque** site : la valeur est copiée dans des
locales **immédiatement** après l'appel, avant tout autre appel à la caméra.
Le cas le plus tendu est `updateXform`, qui appelle `ecranVersNoeud` **deux
fois** (point courant, puis point du posé) : les deux copies sont faites avant
le second appel. Même discipline que `vueX/vueY/vueZoom` et `_cx/_cy`, que le
fichier documente déjà.

**(b) `noeudsActifs()` rend un tampon de module partagé** (`tamponNoeuds`).
Les trois boucles ajoutées itèrent dessus ; un appel imbriqué à `noeudsActifs()`
pendant l'itération corromprait la boucle. Vérifié : les quatre appels du dépôt
sont `refreshVisible` (l:3102) et les trois nouvelles boucles, et rien de ce qui
s'exécute **dans** ces boucles (`ecranVersNoeud`, `indexFor`, `strokeHitAt`,
`projeterSurTrait`, les prédicats `dansPortee`) ne le rappelle. **À porter à la
garde** : c'est une invariante non écrite dans le code.

**(c) Les sorties anticipées nouvelles** (`ndCommun() === -1` → `return`).
Elles sont **inatteignables aujourd'hui** (`ndCommun` rend 0 sur toute sélection,
y compris vide, tant que tout le document est à la racine), et j'ai vérifié que
le banc des gestes interrompus rend une sortie bit-identique. Mais le jour où la
naissance profonde s'ouvrira, deux d'entre elles laissent un état à moitié posé,
et je le signale plutôt que de le taire :
- `pointermove` : le `return` sur `ndGlisse === -1` saute
  `moveLastX = e.clientX` / `moveLastY = e.clientY` → le delta se **cumulerait**
  au move suivant ;
- `startXform` : `xHandle` et `xStartBox` sont posés **avant** le `return`,
  `xStartAngle`/`xDownX`/`xDownY` **après** → geste à moitié armé.

Ce n'est pas un défaut de cette tranche (le code est mort), c'est une dette
nommée pour la tranche qui lèvera l'épingle.

### 3. TDZ (n°11)

**Sans objet, et argumenté.** Le patch n'ajoute **aucune** `let`/`const` au
niveau module, aucune variable à `clearSelection`, aucune à un callback de
`tools.install`. `ndNaissance` et `ndCommun` sont des **déclarations de
fonction** (`function`), donc hoistées à l'initialisation du module — pas de
TDZ possible, quel que soit l'ordre. `ptX`/`ptY` sont des champs d'instance
initialisés à `0` au constructeur. Tous les appels des deux nouvelles fonctions
sont à l'intérieur d'autres fonctions, aucun au niveau module.

### 4. Boucle de travail de fond (n°33/50)

**Le patch ne touche ni la cuisson, ni la recuisson, ni `chunkfield.ts`, ni
aucun `append`/`remove`.** Les appels ajoutés sont des lectures.

Un seul effet de bord existe : `indexFor(nd)` **crée** un `SpatialIndex` vide et
l'insère dans `indexParNoeud` si le nœud n'en a pas. Conséquence : `tousLesIndex()`
passerait de `[index]` à `[index, …]`. Aujourd'hui inatteignable — `noeudsActifs()`
rend `[0]` tant que la caméra est à la racine, et `indexFor(0)` court-circuite
**avant** la Map. Et même caméra descendue, c'est une croissance **bornée** (un
index par nœud visité, jamais réarmée), pas une boucle.

Cycle « après convergence + un trait de plus » : `endStroke` appelle
`addStroke` avec exactement les mêmes valeurs qu'avant (`wx`, `wy`,
`zoomNaissance === camera.zoom`, `ndNe === 0`), puis les mêmes `mountStroke` /
invalidations. Le système se stabilise comme avant. **Vérification empirique** :
le banc du zoom profond assert « 0 re-tessellation » et « ≤ 1 re-tessellation
par frame de pan » (leçon n°33 citée dans son propre libellé) — **vert des deux
côtés**, sur quatre runs.

### 5. Fondu et geste (n°47/41)

**Sans objet, argumenté.** Aucun chemin de fondu n'est touché : le patch ne
contient ni `fade`, ni `epoch` (hors les deux `rec.epoch = epoch` **inchangés**
de `fillLayer` et `installTexte`), ni aucune remise à zéro d'apparition. Rien de
ce qui se **déplace** ne change de chemin : `moveStrokes` reçoit les mêmes
`dx/dy`, et l'undo/redo n'est pas touché. Aucune mesure post-fondu n'est
ajoutée. La vérification empirique est `banc:gestes` (21 gestes **interrompus** :
Échap, Suppr, undo pendant geste, pointercancel) — sortie **bit-identique**.

### 6. Vérité document vs état de rendu (n°48/43)

`ndCommun` lit `s.nd` sur des `StrokeRec` **du document** (`selected` est un
`Set<StrokeRec>` ; `nudgeIds` est résolu par `strokes[id]`). `pileSousPointe`
empile des `StrokeRec` du document et décide sur `s.deleted`, `s.erase`,
`s.layerId`, `s.order` — jamais sur un chunk, un mesh ou un cache. Le seul objet
approché qui ressemble à du rendu est le `SpatialIndex`, qui est un index **du
document** (`SpatialIndex<StrokeRec>(strokes)`), et le patch ne lui fait
affirmer aucun « vide / présent ».

Le seuil `−1` de `ndCommun` est **atteignable dans le domaine réel des entrées**
dès qu'une sélection croisera deux nœuds ; il est aujourd'hui inatteignable par
construction, et le code le dit lui-même dans son commentaire.

---

## 3. Check de non-régression par symbole — et la preuve exhaustive

Quatre commits touchent `src/` entre la base du patch (`8a74b0a`) et HEAD :
`e0fec4b` (T3), `e72686d` (chemin chaud), `fb9c1a4` (prose), `63449dd`
(brosses). *(Aucun commit n'a touché `src/` depuis `90102b7`, le HEAD du rejeu
d'hier : les blobs sont les mêmes.)*

| commit | ce qu'on vérifie | avant | après |
|---|---|---|---|
| `e0fec4b` | `clipFenetreActif` · `LOUPE_FENETRE_M` · `fenetreArmee` · `orphelinsLoupe` · `forcesLoupe` · `retessFenetre` · `vides` | 4·5·1·3·3·4·7 | **identiques** |
| `e0fec4b` | `quadACheval`/`disqueACheval` (`tessellate.ts`) | 6 | `tessellate.ts` **non touché** par le patch |
| `e72686d` | commentaire d'ANCRAGE des trois jumeaux, `camera.ts` | 1 | **1** |
| `e72686d` | locales de `ChunkField.layout` | — | `chunkfield.ts` **non touché** par le patch |
| `fb9c1a4` | prose « plancher THÉORIQUE » / « aucune mesure ne DÉPARTAGE » | 2 | **2** |
| `63449dd` | `taperSale` (8) et `setGrain` (4) dans `tools.ts` | — | `tools.ts` **non touché** par le patch |

**Et la preuve qui va plus loin que l'échantillon** — le rejeu avait choisi sept
symboles ; il recommandait lui-même de faire mieux. J'ai `git blame`é les **42
lignes supprimées** par le patch et regardé à quel commit chacune appartient :

```
b6ec3fc 3 · bf6f2a5 2 · 600baea 4 · e6586b5 7 · c69a758 2 · 0d98254 5
b895872 2 · 14297b1 2 · 26b4a0a 1 · dea0a6b 12 · 3b89488 1 · 795c22d 1
```

**Aucune ligne** n'appartient à `e0fec4b`, `e72686d`, `fb9c1a4` ni `63449dd`.
Le patch ne peut structurellement pas reverser ce qui a été committé sous lui —
ce n'est plus un sondage, c'est un recouvrement complet.

---

## 4. Construction

```
npx tsc --noEmit  → exit 0
npm run build     → exit 0   (dist/assets/index-B5GvwBoY.js  922,13 kB, built in 5,39 s)
```

---

## 5. Mesures — A/B nu contre patché, tout sous le jeton

Jeton pris à **14:54:11** (idle 70,7 %, load 3,51), libéré à **15:24:42** par le
trap vérifiant le propriétaire. Deux worktrees, deux `node_modules` clonés APFS
(`cp -Rc`), deux serveurs Vite **5322** (patché) et **5323** (nu) — chauffés par
`curl` en boucle (chauds au tour 3), jamais 5173. Bancs joués **séquentiellement**
(un seul navigateur headless vivant à la fois). Idle relevé avant chaque banc :
**71 % à 85 %** — au-dessus du seuil déterministe (35 %) **et** du seuil de
mesure de temps (70 %) partout.

### 5.a `banc:etage` — la promesse de neutralité, **tenue**

| | NU (930163b) | PATCHÉ |
|---|---|---|
| bilan | **44 OK · 0 KO · 2 CP** | **44 OK · 0 KO · 2 CP** |
| neutralité vs témoin `78dfc74` | 99 + 99 + 99 + 30 = **327 comparaisons · 0 écart** | **idem** |
| diff des deux sorties | — | **0 ligne** (sha256 de sortie **égaux**) |

44/0, exactement l'attendu. La section § 2 a bien été **jouée** (la prémisse du
témoin est verte : « build 78dfc74 · arbre propre » — le correctif
`fileURLToPath` de `9bd8b00`, leçon n°128, tient), dans les quatre régimes
direct / composite / legacy / farMode.

### 5.b `banc:zoom-profond` — **aucun rouge nouveau**, sur quatre runs

Deux runs par arbre, pour séparer la tranche du bruit.

| | nu run 1 | nu run 2 | patché run 1 | patché run 2 |
|---|---|---|---|---|
| KO | **7** | **7** | **7** | **7** |
| sha des **titres** des rouges | `3f97e6ba…` | `3f97e6ba…` | `3f97e6ba…` | `3f97e6ba…` |

Les six bilans de section sont identiques (`6/0 · 55/2 · 12/3 · 3/0 · 12/2 ·
5/0`) et la **séquence des verdicts OK/KO ligne à ligne** est identique nu/patché.
Les 7 rouges sont ceux que le rejeu classait préexistants à HEAD (`T4
precisionEcran`, `coût zoom ordinaire`, `MUR bord`, `instrument butée`,
`MUR composite`, `T3 bord`, `T3 pan dans le budget`).

**Classement des 25 lignes qui diffèrent nu/patché** (aucune n'est un verdict) :

1. **16 lignes sont du bruit pur** — elles diffèrent **aussi entre les deux runs
   du même arbre nu**. Ce sont le tableau des paliers de zoom et trois mesures
   de temps.
2. **8 lignes sont des chemins de fichiers** (`/tmp/wt-t2b2-t1-nu/…` contre
   `/tmp/wt-t2b2-t1/…`) : le nom du worktree.
3. **1 ligne restait à classer** — L152, coût à 24 loupes : `≤ 0,900 ms
   (×1,13)` sur les deux runs nus contre `≤ 0,700 ms (×1,40)` au premier run
   patché. J'ai rejoué le patché : il rend **`≤ 0,700 ms (×1,17)`**. Le ratio
   varie donc **à l'intérieur** de l'arbre patché : c'est du bruit de temps, pas
   un effet de la tranche. Verdict OK partout, avec une marge de 5,7× sur le
   seuil (≤ 4 ms, ≤ ×4).

Le contrôle le plus parlant : le **multiset** des états de bord du tableau de
paliers est **identique** entre nu-run1, patché-run1 et patché-run2
(`7 / 2 / 2 / 1 / 1`), et c'est **nu-run2** — le même arbre que nu-run1 — qui en
diffère (`9 / 1 / 1 / 1 / 1`). La variabilité entre deux runs d'un même arbre est
**plus grande** que celle entre les deux arbres.

### 5.c Le trou de couverture du rejeu — **comblé**

Le rejeu écrivait : « aucun banc joué ne couvre les cinq sites T ». Les deux
bancs qui les traversent (`nudgeSelection`, `estMarquee`, `startXform`,
`updateXform`) sont joués ici, en A/B contre HEAD nu :

| banc | NU | PATCHÉ | diff sortie |
|---|---|---|---|
| `banc:rotation` (`banc-rotation-selection.mjs`) | 13 OK · 0 KO · 2 CP | 13 OK · 0 KO · 2 CP | **0 ligne** |
| `banc:gestes` (`banc-gestes-interrompus.mjs`) | 23 OK · 0 KO · 3 CP | 23 OK · 0 KO · 3 CP | **0 ligne** |

Les deux ont leurs contre-preuves jouées et **tombées** (2 et 3). Leur verdict
de référence sur HEAD nu n'était pas connu : je l'ai relevé **dans le même bloc**,
sur un worktree nu, avec le même instrument (mêmes sha256 de banc). Sorties
**bit-identiques** — sha256 égaux, pas seulement « mêmes verdicts ».

---

## 6. Gel

| pièce | chemin |
|---|---|
| patch effectif | `<scratchpad>/t2b2-t1.patch` — sha256 `b7afd421c257092b90aa00f10ac25ddf63dd26df634d97994455958da4541f90` |
| manifeste à quatre empreintes | `<scratchpad>/t2b2-t1.SHAS.txt` (patch, blobs avant/après, **src joué**, **banc joué**, **sortie**, **idle**) |
| sorties de banc (10) | `<scratchpad>/t2b2-t1/*.txt` |
| diffs de classement | `<scratchpad>/t2b2-t1/diff-zoom.txt`, `diff-zoom-nu-nu.txt` |

Le patch gelé se ré-applique sur un arbre HEAD vierge **sans 3-way**
(`git apply --check` exit 0) : la garde peut le reproduire à l'identique.

---

## 7. Risques et questions ouvertes — sans lissage

1. **`eraseAt` et `pileSousPointe` ne filtrent pas `s.nd === nd`**, alors que
   `accrocherAuVoisin` le fait (et son commentaire explique pourquoi). Ils se
   reposent sur l'invariante « `indexFor(nd)` ne contient que des traits du nœud
   `nd` ». C'est vrai aujourd'hui et probablement voulu, mais l'asymétrie n'est
   pas écrite. Si un trait était un jour rangé dans le mauvais index,
   `strokeHitAt(s, wx, wy, rw)` le testerait avec des unités qui ne sont pas les
   siennes — silencieusement. **Question pour la garde**, pas un correctif que
   je fais ici (mono-sujet).
2. **`selectAt` garde un `wx/wy/rw` de racine** pour son test `memePoint`
   (mémoire du clic précédent), non converti par ce patch. C'est cohérent — ce
   site fait partie des 6 P restants, hors périmètre du jalon — mais cela veut
   dire que `selectAt` mélange, dans une même fonction, une pioche convertie et
   une mémoire de racine. Inoffensif tant que tout est à la racine.
3. **Les sorties anticipées `ndCommun() === −1` laissent un état à moitié posé**
   (§ 2.2 c ci-dessus : `moveLast*` non mis à jour dans `pointermove`,
   `xHandle`/`xStartBox` posés avant le `return` de `startXform`). Code mort
   aujourd'hui ; dette à traiter quand l'épingle se lèvera.
4. **`ndCommun(selected)` est appelé dans `pointermove`** et itère la sélection
   entière **par événement**. Coût O(|sélection|) et un objet itérateur alloué
   par move — sur une sélection de plusieurs milliers de traits, c'est du travail
   par pointermove qui n'y était pas. Je ne l'ai **pas mesuré** (aucun banc joué
   ne glisse une grosse sélection) : **c'est la question que je pose en premier
   à la garde du chemin chaud.** Même remarque, moins critique, pour
   `nudgeIds.map(…)` dans `nudgeSelection`, qui alloue un tableau — mais c'est
   une frappe clavier, pas un move.
5. **`noeudsActifs()` rend un tampon partagé** : invariante « pas d'appel
   imbriqué » vérifiée sur les quatre sites d'aujourd'hui, mais non écrite dans
   le code.
6. **La neutralité est prouvée là où le jalon promet d'être neutre.**
   `ndNaissance()` rend 0 : aucun trait ne peut naître hors racine, donc une
   partie de cette neutralité est une propriété de l'**épingle**, pas du plan
   d'interaction. Le jour où elle se lève, ces bancs ne suffiront pas — il
   faudra le test « dessiner profond, recharger, l'encre est là AU BIT » et son
   jumeau hostile.
7. **Aucun de ces bancs n'atteint le ressenti.** Rien ici ne dit que c'est
   agréable sous la pointe, seulement que c'est neutre et que rien de mesurable
   ne bouge. Le gate reste celui de Reda.
8. **Le banc du zoom profond est MIXTE** : ses assertions de temps (lignes 163
   et 294, rouges des deux côtés) restent des mesures de temps sur une machine
   partagée. Je les classe « préexistantes » par identité de verdict sur quatre
   runs, pas par mesure propre isolée.

---

## 8. Banc pour Reda — ce qu'aucun agent ne peut jouer

À jouer dans Chrome sur `npm run dev`, arbre = HEAD + `t2b2-t1.patch`.
La prédiction du jalon est **« rien ne change »** : tout écart visible est un bug.

1. **`?seed=100000`** — le contrôle de non-régression bit-identique. Dessiner
   trois traits, zoomer/dézoomer : l'image doit être celle d'avant le patch.
2. **La gomme, au passage** (`?seed=8000`, vue dense) — c'est la fonction la plus
   remaniée du patch (ses **deux** branches, mono-calque et multi-calques,
   passent par une boucle de nœuds). Gommer un trait sous une pile : c'est le
   trait **du dessus** qui doit partir, un par un, comme avant.
3. **Le lasso puis le glissement de la sélection** — c'est le site converti qui
   vit dans `pointermove` (`estMarquee`). Glisser 8 étapes, Échap en cours,
   Suppr en cours, ⌘Z, ⌘⇧Z. Puis recommencer avec une **grosse** sélection
   (tout sélectionner sur `?seed=8000`) : chercher un accroc au glissement —
   c'est le risque n°4 ci-dessus, et c'est le seul que la machine ne mesure pas.
4. **Les poignées de transformation** — rotation par la poignée, mise à
   l'échelle par un coin, et le **nœud jaune** (`boxrot`) : le coin ne doit pas
   sauter sous le curseur au premier pixel.
5. **Les ciseaux** (⌥ + clic) sur un trait — la coupe doit tomber exactement où
   la lame passe.
6. **L'accroche** : commencer un trait tout près de l'extrémité d'un autre, il
   doit s'y accrocher comme avant.
7. **`?legacy=1`** sur les points 2 et 3.
8. **Le texte et le remplissage** — les deux autres naissances : poser un texte,
   remplir un calque, recharger la page, tout doit être là.

---

## 9. Nettoyage

Serveurs 5322 et 5323 tués (vérifié : plus rien n'écoute) ; **5173 intact**
(le serveur de Reda, jamais approché). Jeton libéré par le trap vérifiant le
propriétaire. Worktrees `/tmp/wt-t2b2-t1` et `/tmp/wt-t2b2-t1-nu` retirés (les
miens seulement — `/private/tmp/wt fix-etage 4` **jamais touché**, aucun
`git worktree prune`). Dépôt principal : `git status` vide, HEAD `930163b`,
branche `vague10-theme`.
