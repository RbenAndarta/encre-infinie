# T2b-2 / TRANCHE 3 — « désarmer les cinq pièges latents »

Agent `t2b2-t3`, 2026-08-21, 16:50 → 17:55. **Aucun commit.** Dépôt principal
jamais modifié (vérifié propre à l'entrée et à la sortie : HEAD `90da12c`,
branche `vague10-theme`, `git status` vide, aucun worktree résiduel). Serveur de
Reda (5173) jamais approché — mes serveurs sont 5326 et 5327.

> ## ⚠️ DELTA v2 (18:35) — LIRE AVANT DE COMMITTER
>
> La garde a rendu **RAS sur le chemin pointeur→pixel**, patch committable après
> quatre retouches + le versement des sondes. Le patch à committer est
> **`<scratchpad>/t2b2-t3-v2.patch`** (sha256 `336373ea…`, base `90da12c`,
> `git apply --check` **sans** 3-way : exit 0). La v1 est renommée
> `t2b2-t3-v1-PERIME.patch`.
>
> **Ce qui change (G1, G3, G6, G7, versement).**
>
> - **G1** — `layers.ts`, le doc-comment de `VueNoeud` disait « jamais
>   d'allocation par frame ni par nœud ». **C'était faux** dès que `nd !==
>   camera.node` : `poserVue` alloue une chaîne (`table.chaine()`), deux fois par
>   nœud et par frame (`layout` + `maintain`). La phrase dit désormais ce que le
>   code fait, et nomme la dette **C1**. Je le portais au § 7.8 de ce rapport ;
>   la garde a raison — **le code survit au rapport, pas l'inverse.**
> - **G3** — `layers.ts`, `parts = 1 + chunksParNoeud.size` compte des parts que
>   la boucle du dessous ne consomme pas (elle saute les injoignables) : la
>   racine ne reçoit qu'une fraction du budget, la recuisson LOD ralentit et le
>   transitoire de zone froide s'allonge. **Écrit au code** (registre B9/G3) ; la
>   correction est un autre sujet.
> - **G6** — **le banc `.encre` n'avait AUCUN ORACLE sur l'ÉCRITURE du `nd`.** Il
>   prouvait que l'app sait LIRE un fichier profond, sous un titre qui promet
>   l'aller-**retour**. Deux cas ajoutés : après l'import profond, on RÉ-EXPORTE
>   et on assert sur le manifeste réécrit (100 traits à `nd = 1`, et la table).
>   **Prouvé par sabotage** : `encre.ts:372` retirée → le banc rougit sur ce cas
>   **et sur lui seul** (`0 écrits · 0 portent la clef`), src restauré au bit.
> - **G7** — l'ancienne contre-preuve ne sabotait rien (c'était la négation
>   littérale du cas voisin, d'où le « BANC COMPLAISANT » côté nu). Remplacée par
>   celle de la garde : on importe le fichier profond **privé de sa clef
>   `noeuds`** et on vérifie que le document ne fait pas apparaître de nœuds là
>   où le fichier n'en porte pas. Elle **TOMBE des deux côtés**, comme elle doit.
> - **VERSEMENT** — les deux sondes entrent dans le patch :
>   `bancs/banc-encre-noeuds.mjs`, `bancs/banc-loupe-vide.mjs`, avec leurs
>   scripts `banc:encre-noeuds` et `banc:loupe-vide` dans `package.json` (leçon
>   du `banc-vignettes` : un banc que rien ne lance n'est rejoué par personne).
>   En-têtes au format des bancs, imports relatifs, et **code de sortie 3** sur le
>   banc `.encre`, qui a un chemin d'abandon (n°124).
>
> **Les bancs `etage`/`zoom` ne sont PAS rejoués, et c'est une dérogation
> argumentée** (modèle du v2 de T2) : le delta v1 → v2 du `src` est **purement
> commentaire**, et c'est MESURÉ, pas supposé — `main.ts`, `encre.ts`,
> `reperes.ts` et `chunkfield.ts` sont **identiques au bit** aux blobs gelés, et
> le diff de `layers.ts` (25 lignes) **ne contient aucune ligne exécutable** (le
> filtre des lignes commençant par `//` ou `*` le vide entièrement). Le lien
> entre les mesures du § 4 et le code qui part est donc préservé.
>
> **Les mesures du bloc 5** (jeton 18:29→18:30, idle 89,6 % à 92,0 %) :
>
> | run | résultat |
> |---|---|
> | `banc:encre-noeuds` **patché** | **15 OK · 0 KO · 1 CP jouée — VERT** |
> | `banc:encre-noeuds` **nu** | 10 OK · **5 KO** (dont les 2 cas RETOUR de G6) |
> | `banc:encre-noeuds` **SABOTÉ** (`encre.ts:372` retirée) | 14 OK · **1 KO** — exactement le cas G6 |
> | `banc:loupe-vide` patché / nu | **4 OK · 0 KO** / 3 OK · **1 KO** (4,900e13 px) |
> | les deux bancs depuis un chemin à **ESPACES** | mêmes verdicts ; `loupe-vide` **bit-identique** (n°128 : contrôle joué, pas supposé) |
>
> La CP G7 tombe dans **les cinq** runs du banc `.encre`.

> ## VERDICT EN CINQ LIGNES
>
> 1. **Les cinq pièges sont désarmés**, et deux d'entre eux sont désormais
>    prouvés par une mesure qui SÉPARE les deux arbres : la sonde `.encre`
>    (D1+D2) rend **13 OK · 0 KO** sur le patché contre **10 OK · 3 KO + une
>    contre-preuve ratée** sur le nu ; la sonde de loupe vide (D5) rend
>    **4 OK · 0 KO** contre **3 OK · 1 KO** — le nu publiant **4,90·10¹³ px**
>    d'étendue d'écran pour un mesh qui ne porte AUCUN triangle.
> 2. **La neutralité tient au bit** : `banc:etage` rend une sortie **strictement
>    identique** (même sha256 `0299c360…`, 44 OK · 0 KO · 2 CP) des deux côtés,
>    et `banc:zoom-profond` rend les **mêmes six bilans** et le **même sha de
>    titres de rouges** (`81f97e17…`) sur quatre runs.
> 3. **Deux écarts au brief, argumentés** : (a) l'ÉCRITURE du `nd` par trait
>    manquait aussi — `stripPoints` ne l'énumérait pas —, donc D1(a) seul aurait
>    été mort-né ; (b) je **n'écris pas** `camera.nd` (D1d/D4), parce que la pose
>    exportée sort des accesseurs COMPOSÉS et vaut donc la racine : je rends la
>    LECTURE complète sur les deux voies à la place. Détail au § 7.
> 4. **Un danger que le brief ne nommait pas, trouvé en mesurant D3** : sauter le
>    `layout` d'un nœud injoignable laisse ses chunks au transform de la dernière
>    frame joignable (et un champ jamais layouté les met au coin haut-gauche à
>    l'échelle 1 — la n°34). Corrigé par `ChunkField.cacherTout()`, additif.
> 5. **Le trou que je ne comble pas** : `chunksParNoeud` reste VIDE dans tous les
>    bancs joués, donc la nouvelle branche de `layout`/`maintain` n'est pas
>    exercée dynamiquement — sa neutralité est prouvée, sa justesse est
>    raisonnée. Et le gate du ressenti reste celui de Reda.

---

## 1. Résumé du diff

| | |
|---|---|
| fichiers | `src/encre.ts` `src/main.ts` `src/layers.ts` `src/chunkfield.ts` `src/reperes.ts` |
| effet | **+333 / −48** (dont ~200 lignes de commentaire) |
| patch gelé | `<scratchpad>/t2b2-t3.patch` — sha256 `924b76da3d8e37f681ef0b3f37af965c1e77eded37fe000ac87a7a1aa93946bd` ; `git apply --check` **sans 3-way** sur un `90da12c` vierge : **exit 0** |
| base | `90da12c` — `git log 90da12c..HEAD -- src/` est **vide** : personne n'a committé sous moi, rien ne peut être reversé en silence |

**Ce que ça fait, en trois lignes.** Le format `.encre` transporte enfin les
nœuds dans les deux sens (le `nd` par trait à l'écriture ET à la lecture, la
table `noeuds`, le `nd` de la caméra), et l'import charge cette table AVANT les
traits qui l'interrogent, sans écraser le compteur de rabattus. Les champs de
chunks d'un NŒUD reçoivent la vue de LEUR nœud au lieu de la pose composée de la
racine, et sont cachés — non figés — quand leur nœud n'est pas joignable. Le
verdict « cette loupe ne pose plus rien » passe par une porte unique qui écrit
ses DEUX champs, et une pose relue qui prétend vivre dans un étage est refusée et
nommée au lieu d'être posée à 2³² de sa place.

### Par correctif

| | site | ce qui change |
|---|---|---|
| **D1** | `encre.ts` `stripPoints` | écrit `nd` quand il vaut > 0 (motif d'`objLock`) |
| | `encre.ts` `lireEncre` strokes | transporte `nd` validé par `ndValide` (motif de `groupId`) |
| | `encre.ts` `CONNUS` + manifeste rendu | `noeuds` reconnu et reporté tel quel ; `camera.nd` relu |
| | `main.ts` `documentPourEncre` | le VERDICT écrit : pas de `nd`, et pourquoi |
| **D2** | `main.ts` `remplacerDocument` | table des nœuds + `ndInconnus = 0` remontés AVANT la boucle ; le compte est DIT après, comme au jumeau IndexedDB |
| **D3** | `layers.ts` | `VueNoeud` (un objet réutilisé), `vuePourNoeud`, `layout`/`maintain` servent chaque champ de nœud avec SA vue |
| | `chunkfield.ts` | `cacherTout()` — additif, jamais appelé aujourd'hui |
| **D4** | `main.ts` ×2, `reperes.ts` | une pose relue dont le `nd` est non nul est REFUSÉE et nommée (disque + `.encre`) ; `poseDuRepere` transporte enfin le `nd` du repère |
| **D5** | `main.ts` | `daterLoupeVide(s)` — une écriture pour les quatre sites du verdict « clip vide » |

---

## 2. Auto-checklist §2 — les six classes, sur ce diff

### 1. Unités (n°50) — une ligne par expression touchée

| site | expression | membre gauche | membre droit | verdict |
|---|---|---|---|---|
| `VueNoeud.x/y` | `v.x = camera.vueX` | unités du nœud `nd` (posées par `poserVue(nd)`) | idem | homogène — et c'est **le** point du correctif : `ChunkField` compare ces `x/y` à `e.wx/e.bx0…`, qui sont les coordonnées des chunks du MÊME nœud |
| `VueNoeud.zoom` | `v.zoom = camera.vueZoom` | px écran / unité de `nd` | — | homogène ; c'est ce qui fait de `camZoom / e.scale` (le LOD) un rapport de deux échelles du même étage, là où le zoom racine y mêlait 2^(32·profondeur) |
| `VueNoeud.viewW/H` | `= camera.viewW/H` | px écran | px écran | homogène — le CADRE ne dépend d'aucun nœud, et c'est écrit au code |
| `VueNoeud.angle/cosA/sinA` | `= camera.angle/cosA/sinA` | radians, sans dimension | idem | homogène — un angle d'écran est le même à tous les étages |
| `worldToScreenX/Y` de `VueNoeud` | `(wx − x)·zoom·cosA − (wy − y)·zoom·sinA + viewW/2` | `wx/wy` en unités de `nd` | `zoom` en px écran / unité de `nd` | homogène → **px écran**. Mêmes opérandes, même ordre IEEE que `Camera.worldToScreenX` et que `Camera.noeudVersEcran` — à la racine les trois rendent le même bit |
| `maintain` | `part / parts` | ms | nombre de champs (racine + nœuds) | homogène → ms. `parts` vaut `champs(sc).length` **par construction** (`1 + size`), donc le budget se partage exactement comme avant |
| `daterLoupeVide` | `a.videZoom = camera.zoom` | px écran / unité monde | idem (le champ porte un ZOOM, son doc-comment le dit) | homogène — recopie du site qu'il remplace, sans conversion |
| `daterLoupeVide` | `a.etendue = 0` | px de **DESSIN** (`StrokeGeometry.etendue`) | 0 | homogène : `etendueEcran` multiplie ensuite par `zoomNoeud / drawZoom`, et 0 est 0 dans toute unité — **c'est justement pourquoi la valeur juste est 0 et pas `-1`** : `-1` veut dire « non mesurée » et fait retomber sur la BBOX, c'est-à-dire sur une géométrie qui n'est pas posée |
| `stripPoints` | `nd > 0` | entier de nœud | entier | homogène, et c'est le même prédicat que `ndValide` applique à la relecture |
| `remplacerDocument` | `(c.nd ?? 0) === 0` | entier de nœud | entier | homogène |
| `appliquerBase` | `ndValide(savedCam.nd) === 0` | entier de nœud | entier | homogène |

**Aucune comparaison nouvelle entre un nombre d'étage et un nombre de racine.**
Le seul produit qui mêlait deux référentiels était celui que D3 corrige.

### 2. État transitoire (n°49)

**Un seul état nouveau : `LayerStack.vueNoeud`**, l'objet `VueNoeud` réutilisé.

- **Qui l'écrit** : `vuePourNoeud`, et elle seule (deux appelants : `layout`,
  `maintain`).
- **Durée de vie** : un appel. `ChunkField.layout` recopie ses huit scalaires en
  tête (`this.camZoom = camera.zoom` …) et **ne garde aucune référence** ;
  `ChunkField.maintain` ne lit `camera.zoom` que dans `pickRebake`, dans l'appel
  même (vérifié au grep : aucun `this.camera =` dans `chunkfield.ts`).
- **Qui pourrait le trouver périmé** : personne — il est réécrit intégralement
  (8 champs) à chaque appel, avant tout usage. Aucune branche ne le lit
  autrement. C'est la discipline de `camera._cx/_cy` et de `ecrX/ecrY` (T2).
- **Aucun drapeau** n'est ajouté à un trait ni à un calque. `refreshVisible` (ses
  deux branches, dense comprise), `processMountQueue`, la purge de `mounted`,
  `compose`, les tuiles et les vignettes **ne sont pas touchés** : le diff ne
  change ni ce qui est monté, ni ce qui est cuit.
- **`mesh.visible` de `cacherTout`** n'est pas un état neuf : c'est le champ que
  `layout` écrit déjà par entrée et par frame, et le premier `layout` qui reprend
  la main le réécrit. Rien à remettre à vrai sur une sortie de geste. **Et
  surtout, ce n'est PAS `layer.visible`** — celui-là appartient à `setFarHidden`,
  qui tourne dans le même ticker juste avant `layout` : deux écrivains d'un même
  drapeau auraient fait clignoter le farMode à chaque frame.
- **`daterLoupeVide`** n'ajoute pas d'état : elle écrit deux champs qui existent
  (`videZoom`, `etendue`) sur une ancre qui existe, et rend `false` quand
  l'ancre a disparu — les quatre appelants traitent ce `false` (aucun ne compte
  alors son verdict, aucun ne pose d'état à moitié).

### 3. TDZ (n°11)

**Aucune déclaration `const`/`let` ajoutée au niveau module de `main.ts`**,
aucune variable à `clearSelection`, aucune à un callback de `tools.install`. Les
deux fonctions ajoutées (`daterLoupeVide` dans `main.ts`, `poseDuRepere` dans
`reperes.ts`) sont des **déclarations de fonction**, hoistées : appelables depuis
n'importe où dans leur module. `VueNoeud` est une **classe** (celle-là a bien une
TDZ) déclarée AVANT `LayerStack` dans `layers.ts`, et son unique instanciation
est un champ d'instance de `LayerStack`, donc évaluée à la construction, bien
après l'évaluation du module. `vueNoeud` est déclaré après la méthode qui le lit,
ce qui est sans effet (un champ d'instance n'est lu qu'après construction).

Vérifié aussi : `clearSelection` → `retirerLoupes` → `retirerLoupe` **n'appelle
pas** `daterLoupeVide` ; le couloir de la n°11 n'est pas traversé.

### 4. Boucle de travail de fond (n°33/50) — la question posée explicitement

**Ce diff peut-il faire qu'une cuisson ou une recuisson se ré-arme ?** Non, et
voici le déroulé.

- **`cacherTout` n'invalide rien** : elle écrit un booléen par entrée. Elle
  n'appelle ni `add`, ni `remove`, ni `cancelJob`, ni `tessellate` ; elle ne
  touche ni `entries`, ni `byStroke`, ni `topCache`, ni `job`.
- **`maintain`** : le budget est **le même nombre de parts** qu'avant
  (`1 + size` = `champs(sc).length`), et la racine reçoit `camera` inchangé. Un
  champ de nœud injoignable ne recuit **pas** — donc il ne peut pas rouvrir un
  job à chaque frame ; il n'en ouvre aucun.
- **Le cycle « après convergence + un trait de plus »** : le diff ne touche ni
  `endStroke`, ni `addStroke`, ni `mountStroke` (sauf le remplacement d'un bloc
  par un appel équivalent sur le chemin `indexCount === 0`), ni aucune
  invalidation. Après convergence, un trait de plus emprunte exactement le même
  chemin qu'avant.
- **`daterLoupeVide` va dans le SENS de la n°33** : `videZoom` existe précisément
  pour empêcher `loupeATesseller` de remettre une loupe vide en file à chaque
  frame, et les quatre sites le datent désormais par la même porte. **Mesuré** :
  `banc:zoom-profond` assert « 0 re-tessellation » et « ≤ 1 par frame de pan »,
  et rend le même verdict des deux côtés sur quatre runs ; la sonde D5 relève
  `vides 8` après une plongée de 11 décades, la même valeur que la garde de la T3
  avait mesurée.
- **`vuePourNoeud` alloue-t-elle ?** `poserVue(nd)` alloue un tableau via
  `table.chaine()` quand `nd !== camera.node` — donc **une allocation par nœud
  actif et par frame** dans `layout`, et autant dans `maintain`. Borné par le
  nombre de champs de nœud (aujourd'hui : **zéro**), pas par le nombre d'entrées.
  C'est le régime que la dette **C1** nomme déjà et que je ne mesure pas ici.
  À l'inverse, le diff **retire** deux allocations par scène et par frame (les
  tableaux que `champs(sc)` construisait dans `layout` et `maintain`).

### 5. Fondu et geste (n°47/41)

**Sans objet, argumenté.** Aucun chemin de fondu n'est touché : le diff ne
contient ni `fade`, ni `epoch`, ni remise à zéro d'apparition. `mountStroke`
n'est modifié que sur son chemin `indexCount === 0`, qui **sort avant** toute
pose de mesh et ne passe donc par aucun fondu. Rien de ce qui se DÉPLACE ne
change de chemin (`moveStrokes`, l'undo, `previewSplit` : intouchés). Aucune
mesure post-fondu n'est ajoutée ; les deux sondes écrites attendent des
millisecondes RÉELLES (`setTimeout(300)` après la plongée, `frame(page, n)`
entre les gestes).

### 6. Vérité document vs état de rendu (n°48/43)

- La sonde `.encre` prouve tout sur le **DOCUMENT** — `__encre.strokes[].nd`,
  `__encre.noeuds().taille/entrees/ndInconnus` — et jamais sur un chunk, un mesh
  ou un cache.
- `remplacerDocument` et `appliquerBase` décident sur le **manifeste** et sur
  `SavedCamera`, c'est-à-dire sur le fichier et sur le disque.
- **D5 est exactement un correctif de cette classe** : `precisionEcran()`
  publiait l'étendue d'une géométrie **qui n'existe pas** (l'ancienne, périmée),
  c'est-à-dire un état de rendu contredit par le rendu réel. Le commentaire
  d'`etendueEcran` dénonçait déjà ce défaut dans l'autre sens (« annoncer 5e17 px
  sur un mesh qui n'en porte plus que 1e4 ») ; trois sites sur quatre le
  rouvraient. Mesuré : **4,90·10¹³ px** publiés au nu contre **0** au patché,
  pour `triangles 0`.
- **Seuil atteignable dans le domaine réel** : le plafond de la sonde D5
  (2 000 px écran) est la diagonale de la fenêtre, et le patché rend 0 —
  l'assertion n'est pas satisfaite « de justesse ». La garde de prémisse exige
  l'état visé (`≥ 1 loupe · 0 triangle`) et le publie (`vides 8`).

---

## 3. Construction

```
npx tsc --noEmit  → exit 0
npm run build     → exit 0   (dist/assets/index-*.js  924,22 kB, built in 2,24 s)
```

---

## 4. Mesures — A/B, tout sous le jeton

Quatre blocs, jeton pris et rendu par un trap qui vérifie le propriétaire
(17:18→17:30, 17:33→17:37, 17:39→17:43, 17:45→17:51 ; **jeton libre** à la
sortie, vérifié). Deux worktrees, deux `node_modules` clonés APFS (`cp -Rc`),
deux serveurs Vite **5326** (patché) et **5327** (nu), chauffés par `curl` en
boucle (chauds aux tours 1-2), **jamais 5173**. Bancs joués **séquentiellement**
(un seul Chrome headless vivant), **depuis le dépôt principal** — donc le même
instrument des deux côtés, et depuis le chemin à ESPACES (n°128). Idle relevé
avant chaque run : **70,3 % à 84,7 %**, sauf `zoom-nu2` à **49,7 %** (voir la
réserve n°6 du § 7).

### 4.a Le tableau

| banc / sonde | PATCHÉ (src FINAL) | NU (`90da12c`) | verdict |
|---|---|---|---|
| `banc:etage` | **44 OK · 0 KO · 2 CP** | **44 OK · 0 KO · 2 CP** | **sortie BIT-IDENTIQUE** (sha256 `0299c360…` des deux côtés) |
| `banc:zoom-profond` | `6/0 · 55/2 · 12/3 · 3/0 · 12/2 · 5/0` | **identiques** | mêmes bilans, même sha de titres de rouges `81f97e17…`, § 4.c |
| sonde `.encre` (D1+D2) | **13 OK · 0 KO · 1 CP jouée — VERTE** | **10 OK · 3 KO · 1 CP RATÉE** | l'instrument SÉPARE les deux arbres |
| sonde loupe vide (D5) | **4 OK · 0 KO · 1 CP jouée — VERTE** | **3 OK · 1 KO** | idem, § 4.d |

`banc:etage` porte la preuve de neutralité la plus forte : ses quatre cas
**NEUTRE** comparent 99+99+99+30 = **327 champs au témoin `78dfc74`** dans les
régimes direct / composite / legacy / farMode — image au pixel et caméra au bit,
**0 écart**, des deux côtés. Sa prémisse est verte, donc le témoin est bien LU
depuis le chemin à espaces.

### 4.b La sonde `.encre` — ce qu'elle prouve, ligne à ligne

Elle exporte le semis `?seed=200`, le réimporte, le ré-exporte, puis **fabrique**
un `.encre` profond (manifeste patché en Node : une table `noeuds`, et un trait
sur deux à `nd: 1`) — la seule façon d'obtenir un tel fichier tant que la
naissance est épinglée à la racine.

```
PATCHÉ                                          NU
· aller-retour · manifeste IDENTIQUE            · idem
· aller-retour · région binaire AU BIT          · idem  (29 484 octets)
· profond · la TABLE du fichier est chargée     ✗ taille 1 · []
    taille 2 · [{id:1,parent:0,ox:.25,oy:-.125}]
· profond · les traits GARDENT leur nœud        ✗ {"0":200}
    {"0":100,"1":100}
· nœud inconnu · aucun trait n'est JETÉ (200)   · idem
· nœud inconnu · rabattus sur la racine         · idem
· nœud inconnu · et COMPTÉS : 100               ✗ 0
⊘ CP « le compteur ne peut pas être muet »      ⊘ PASSE — BANC COMPLAISANT
    TOMBE (bon)
```

La dernière ligne est la plus parlante : **au nu, le compteur EST muet**, et la
contre-preuve le dit. C'est l'état exact que D2 décrivait — la table chargée trop
tard, puis `ndInconnus = 0` par-dessus : cent traits rabattus sans que rien ne
puisse le dire.

L'aller-retour neutre est vert **des deux côtés** : le format ne régresse pas.
(Les deux exports diffèrent de 4 caractères base64 entre deux runs — c'est la
`date` du manifeste, qui change les octets et donc le gzip. Le manifeste
comparé exclut `date` et `build`, les deux seuls champs qui datent le RUN.)

### 4.c `banc:zoom-profond` — le bruit MESURÉ, pas supposé

Quatre runs : patché (bloc 1), nu, **second nu**, **second patché**, plus le run
final du src livré. Bilans et sha des titres de rouges **identiques partout**.
Les lignes qui diffèrent :

```
nu1  vs nu2      (MÊME arbre)  : 120 · 146 · 148 · 162,164 · 289,290
pat1 vs pat2     (MÊME arbre)  : 120,121 · 123,129 · 132 · 146 · 148 · 162 · 164 · 289,290
patFINAL vs nu1  (deux arbres) : 120 · 146 · 148 · 162,164 · 289,290
```

**L'ensemble qui bouge entre les deux ARBRES est inclus dans celui qui bouge
entre deux RUNS du même arbre.** J'ai fait ce contrôle exprès parce que la
première comparaison (bloc 1) montrait sept lignes de plus — le tableau des
paliers `farMode` — et que j'ai refusé de les classer « bruit » sans le prouver :
le second run patché les a fait bouger à leur tour, dans le même arbre. Ce sont
des mesures d'écran au sous-pixel (y−CY prend trois valeurs discrètes selon le
zoom exact atteint) et cinq mesures de temps. Les 7 rouges sont ceux que T1 et T2
classaient préexistants à HEAD.

### 4.d La sonde de loupe vide — l'oracle et sa garde

Deux traits en V dont la BBOX couvre le centre de l'écran pendant que l'encre
passe à côté, puis plongée de 12 décades au centre. État atteint et publié :
`zoom 1,0e+11 · 1 loupe · 0 triangle · vides 8`.

```
PATCHÉ  : pireEtendue 0,000e+0 px · source « champ »   → OK
NU      : pireEtendue 4,900e+13 px · source « etendue » → KO
```

4,9·10¹³ × 2⁻²⁴ ≈ **2,9·10⁶ px d'erreur annoncée** : au nu, `precisionEcran()`
déclare le rendu perdu là où rien n'est posé. Reproductible (4,92e13 au bloc 2,
4,90e13 au bloc 3).

**Ma première version de cette sonde était fausse, et je le dis** : sa garde de
prémisse lisait `precision.pireA/pireEtendue/vus` sans avoir sali la caméra — or
ces compteurs sont relevés par `refreshVisible`, qui ne tourne pas sur une caméra
propre. Elle rendait `vus 0 · pireEtendue 0` et sa contre-preuve PASSAIT (banc
complaisant) des deux côtés. Un `panDirect(2, 0)` avant la lecture l'a réparée :
la prémisse rend `712,0 px · vus 2`, et la contre-preuve TOMBE, comme elle doit.
Les deux sorties fausses sont conservées (`loupe-patche.txt`, `loupe-nu.txt`) à
côté des bonnes (`loupe2-*`, `loupeF-*`).

### 4.e Couverture PAR CORRECTIF — et les trous, nommés

| correctif | mesure jouée | ce qu'elle prouve |
|---|---|---|
| **D1** (transport `nd`, `noeuds`, `camera.nd`) | sonde `.encre`, 13 cas | A/B qui SÉPARE : 3 cas rouges au nu, verts au patché |
| **D2** (ordre d'import, compteur) | sonde `.encre`, cas « GARDENT leur nœud » + « COMPTÉS » + la CP | idem — et c'est le compteur muet du nu qui le démontre |
| **D3** (vue par nœud) | `banc:etage` bit-identique + `banc:zoom-profond` mêmes bilans | **la NEUTRALITÉ seulement** — voir le trou ci-dessous |
| **D4** (poses relues) | aucune mesure dédiée | **TROU NOMMÉ** : les trois branches ajoutées sont inatteignables (aucun écrivain ne pose `nd`), et je n'ai pas fabriqué de disque IndexedDB trafiqué. La branche `.encre` est cependant traversée à chaque import de la sonde (`(c.nd ?? 0) === 0`, 3 imports × 2 arbres) |
| **D5** (verdict clip vide) | sonde de loupe vide | A/B qui SÉPARE, avec garde de prémisse et contre-preuve |

**Le trou de D3, en clair.** `chunksParNoeud` est **vide dans tous les bancs
joués**, et il l'est par construction : un champ de nœud ne naît qu'au montage
d'un trait, et `refreshVisible` ne visite que `noeudsActifs()`, c'est-à-dire la
chaîne caméra→racine. J'ai vérifié que même mon fichier profond ne le remplit
pas : `addStroke` n'appelle pas `mountStroke` (il n'insère qu'à l'index), donc
les 100 traits importés à `nd = 1` vivent au document sans être montés — ils sont
d'ailleurs **invisibles à la racine**, ce qui est correct (leur encre est 2³²
fois plus petite qu'un pixel) mais mérite d'être su pour la levée.

Conséquence honnête : **la branche « champ de nœud » de `layout` et de
`maintain` n'est exercée par aucune mesure.** Ce qui est prouvé, c'est que le
champ de la RACINE reçoit exactement ce qu'il recevait — et ça, c'est prouvé
deux fois : **par construction** (il reçoit l'objet `camera` lui-même, pas une
copie ni une recomposition — une seule ligne à lire) et **par mesure** (327
champs au bit, sortie de banc au sha près).

---

## 5. Gel

| pièce | chemin |
|---|---|
| **patch à committer (v2)** | `<scratchpad>/t2b2-t3-v2.patch` — sha256 `336373ea31f62169a49cf76242198563976330bb52425219ac4d3ac5c2436b47` — 8 fichiers, +709/−49 (les 2 bancs versés + `package.json` compris) |
| patch v1, **PÉRIMÉ** (celui qui a été mesuré aux blocs 1-4) | `<scratchpad>/t2b2-t3-v1-PERIME.patch` — sha256 `924b76da…` |
| blobs patchés | `<scratchpad>/t2b2-t3-blobs/` — `*.ts.patche` (v1, et **identiques au bit en v2** sauf `layers.ts`), `layers.ts.v2`, les deux bancs |
| manifeste à cinq empreintes | `<scratchpad>/t2b2-t3.SHAS.txt` (blocs 1-4) et **`<scratchpad>/t2b2-t3-v2.SHAS.txt`** (bloc 5, avec le sha du src SABOTÉ et celui du src RESTAURÉ) |
| sorties de banc | `<scratchpad>/t2b2-t3/*.txt` |
| journaux des quatre blocs | `<scratchpad>/t2b2-t3/journal{,2,3,4}.txt` |
| scripts de bloc | `<scratchpad>/bloc{,2,3,4}-t2b2-t3.sh` |
| sondes | **VERSÉES dans le patch v2** : `bancs/banc-encre-noeuds.mjs`, `bancs/banc-loupe-vide.mjs` + leurs scripts npm. Les originaux de scratchpad (`sonde-*.mjs`) restent comme trace des blocs 1-4 |
| bloc 5 (v2) | script `<scratchpad>/bloc5-t2b2-t3.sh`, journal `<scratchpad>/t2b2-t3/journal5.txt`, sorties `v2-*.txt`, src sain gelé `t2b2-t3/encre.ts.sain` |

**Le src a changé APRÈS le bloc 1** (le complément `cacherTout` de D3 est né de
la relecture des mesures). Le **bloc 4 rejoue donc toute la série côté patché sur
le src FINAL**, et ce sont ses sorties (`etageF-patche`, `encreF-patche`,
`loupeF-patche`, `zoomF-patche`) qui décrivent le code qui part. Les sorties du
bloc 1 côté patché sont conservées mais **périmées** — je ne les efface pas, je
les déclare (n°116 : une sortie de banc décrit une VERSION).

Le manifeste relève le sha du src **avant et après** chaque bloc : ils sont
égaux, donc aucun HMR n'a rechargé la page sous un banc (règle E1).

---

## 6. Nettoyage

Serveurs 5326/5327 tués par le trap (vérifié : ports libres) ; **5173 intact**.
Jeton libéré par le trap vérifiant le propriétaire (vérifié : libre). Worktrees
`/tmp/wt-t2b2-t3` et `/tmp/wt-t2b2-t3-nu` — **les miens seulement** — retirés par
`git worktree remove`, JAMAIS `prune` (`git worktree list` ne montre plus que le
dépôt principal). Dépôt principal : `git status` vide, HEAD `90da12c`, branche
`vague10-theme`.

---

## 7. Risques et questions ouvertes — sans lissage

1. **ÉCART AU BRIEF n°1 — l'écrivain n'écrivait PAS `nd` par trait.** Le brief
   dit « le lecteur relit les nœuds que l'écrivain écrit déjà ». C'est faux, et
   c'est vérifiable : `documentPourEncre` fournit bien `nd: s.nd`, mais
   `stripPoints` (encre.ts) destructurait treize champs sans lui, si bien que
   `nd` tombait avant d'atteindre le manifeste. Corriger la seule lecture aurait
   donné un lecteur qui relit un champ que personne n'écrit. J'ai donc corrigé
   les deux — même sujet (« le `.encre` transporte les nœuds »), une ligne de
   plus.
2. **ÉCART AU BRIEF n°2 — je n'écris pas `camera.nd` (D1d), et c'est un
   arbitrage que je porte.** `documentPourEncre` écrit `camera.tx/ty/tzoom`,
   c'est-à-dire les accesseurs **COMPOSÉS** : une pose en unités de RACINE, quel
   que soit l'étage regardé. Le nœud de cette pose est donc 0, et le champ vaut
   son défaut. Écrire `nd: camera.node` annoncerait un référentiel que les trois
   nombres joints n'ont pas — c'est mot pour mot ce que `SavedCamera.nd` explique
   déjà pour le disque (« Aujourd'hui TOUJOURS absent, et ce n'est pas un
   oubli »). J'ai écrit le verdict au code, à l'endroit où la question se pose.
   **Si le lead veut quand même l'écriture, elle vaut `0` et n'apparaîtra jamais
   dans un fichier : c'est le commentaire qui porte l'information, pas la ligne.**
3. **En échange, j'ai ajouté du COMPORTEMENT que le brief ne demandait pas** :
   une pose relue dont le `nd` est non nul est refusée et nommée, sur les deux
   voies. Sans cela, lire `camera.nd` serait un champ lu et jamais utilisé — le
   défaut n°80 retourné. Le repli (ouvrir à l'origine) est celui qu'`appliquerBase`
   applique déjà à une bascule de document. **Inatteignable aujourd'hui** (aucun
   écrivain ne pose `nd`), donc non exercé : c'est le trou D4 du § 4.e.
4. **D4 « `Pose.nd` validé à la relecture » était déjà à moitié fait.** La
   validation existe depuis la T3 (`reperes.ts:221`, `ndValide`) ; ce qui
   manquait, c'était le **transport** : `allerAuRepere` et le lien `#r=`
   construisaient une pose SANS le `nd` du repère, si bien que le garde de
   `main.ts` qui existe pour nommer ce cas n'était jamais atteint — il n'y avait
   plus de `nd` à voir. `poseDuRepere` ferme les deux sites d'un coup (n°115).
5. **D5 change une grandeur PUBLIÉE**, et je ne le présente pas comme neutre :
   `precisionEcran().pireEtendue` (et `erreurPx`, et `source`) valent désormais 0
   là où ils valaient l'étendue d'un mesh détruit. C'est le correctif, pas un
   effet de bord. **Vérifié** : `loupePireEtendue` n'est lu que par
   `precisionEcran()` et par la ligne de HUD — **aucune décision de rendu n'en
   dépend** (le clamp de zoom ne le consulte pas, son propre commentaire le dit).
   C'est pourquoi le rendu reste bit-identique.
6. **`zoom-nu2` a été joué à idle 49,7 %**, sous le seuil de temps (70 %) mais
   au-dessus du seuil déterministe (35 %). Il ne sert qu'à la comparaison de
   VARIABILITÉ (§ 4.c), et ses lignes de temps sont de toute façon celles que je
   classe comme bruit. Le run de référence du src final (`zoomF-patche`) est à
   84,2 %.
7. **Un bug PRÉEXISTANT que je n'ai pas corrigé, et que je signale** :
   `camera.table.vider()` ne touche pas `camera.node`. Si la caméra était dans un
   étage au moment d'un import ou d'une bascule de document, elle resterait
   pointée sur un nœud qui n'existe plus. Le défaut est **identique dans les deux
   jumeaux** (`appliquerBase` le faisait déjà avant ce diff) et il est
   inatteignable tant que la caméra ne descend pas. Un correctif = un diff : je
   ne l'ai pas touché. **À verser au registre des dettes.**
8. **`vuePourNoeud` alloue par nœud et par frame** (via `table.chaine()` dans
   `poserVue`), dans le ticker. Zéro allocation aujourd'hui (map vide), et borné
   par le nombre de champs de nœud — pas par les entrées. C'est la dette **C1**,
   étendue de la pioche au rendu ; **non mesurée**, et je ne le prétends pas.
9. **`cacherTout` n'est appelée par aucun banc.** Sa justesse est raisonnée
   (deux dangers concrets : le transform périmé après une bascule, et le
   `camZoom === 0` d'un champ jamais servi — n°34), sa neutralité est totale
   (aucun appel possible). C'est un ajout dans `chunkfield.ts`, la zone minée :
   je l'ai gardé **purement additif**, 3 lignes exécutables, sans état, sans
   invalidation, sans allocation.
10. **Aucun de ces bancs n'atteint le ressenti.** Rien ici ne dit qu'un import
    est agréable ni que le zoom glisse ; seulement que rien de mesurable n'a
    bougé là où ça ne devait pas, et que ce qui devait changer change dans le
    sens annoncé. Le gate reste celui de Reda.

---

## 8. Banc pour Reda — ce qu'aucun agent ne peut jouer

Dans Chrome sur `npm run dev`, arbre = `90da12c` + `t2b2-t3.patch`. **La
prédiction de la tranche est « rien ne change »** : tout écart visible est un
bug, sauf au point 5.

1. **`?seed=100000`** — le contrôle de non-régression : dessiner trois traits,
   zoomer, dézoomer, panner. L'image doit être celle d'avant le patch.
2. **L'aller-retour du format**, sur un vrai dessin (pas un semis) : dessiner,
   poser deux calques et un repère, **Exporter (.encre)**, **Importer** le
   fichier qu'on vient d'écrire. Tout doit revenir : traits, ordre d'empilement,
   calques, fond, repères — et la vue doit se reposer où elle était.
3. **Le même import une seconde fois** (le fichier réimporté ré-exporté) : les
   deux fichiers doivent avoir la même taille à quelques octets près (la date
   change le gzip) et donner la même image.
4. **Un repère profond** : poser un repère, y aller par le panneau **et** par son
   lien `#r=` — les deux doivent atterrir au même endroit (c'est le site que
   `poseDuRepere` unifie).
5. **Le zoom profond avec un trait qui traverse l'écran** (le geste du constat
   n°23) : plonger de dix décades le long d'un long trait, puis **plonger à côté
   de lui**, dans une zone que son encre ne traverse pas. Ouvrir le HUD debug
   (`d`) : la ligne de précision doit annoncer **0** dans ce second cas, pas une
   erreur astronomique. C'est le seul point où l'affichage CHANGE — et il change
   pour dire la vérité.
6. **`?legacy=1`** sur les points 1 et 2 : le moteur par mesh individuel n'a pas
   de `ChunkField`, c'est le contrôle croisé de D3.
