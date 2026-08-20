BLOQUANT: non

# Garde ciblée — P2-T2a « la plomberie par nœud »

Base 9a77d30 · worktrees `wt-garde-t2a` (patché) et `wt-garde-t2a-nu` (témoin), retirés.
Je n'ai pas pu refuser cette tranche. Elle est neutre au bit, et je l'ai mesuré moi-même
sur le HEAD réel, pas sur la base de l'auteur.

## 1. GEL

- `t2a.patch` · sha256 `429369f72fd44237…` **conforme** · 927 l. · `git apply --check` puis
  `git apply` **sans un rejet** sur 9a77d30.
- Blobs : 6/7 **identiques au bit**. `main.ts` diverge de **83 lignes exactement** — soit
  `git diff --stat 78dfc74 9a77d30 -- src/main.ts` = 78 insertions + 5 suppressions, à la
  ligne près. Le blob est daté de la base 78dfc74 ; rien n'est perdu, rien n'est en trop.
- `tsc --noEmit` **exit 0** · `npm run build` **✓ built in 4.00s**.

## 2. LE SITE MANQUÉ — j'en ai trouvé cinq, aucun ne mord aujourd'hui

**19/19 confirmés** : j'ai compté les appels `fieldFor(` de `main.ts` moi-même — 19, dont 18
routent `s.nd ?? 0`. Le 19ᵉ (`main.ts:17555`, le lot de recoloration) passe `0` **en dur**, et
c'est **juste** : le lot n'est constitué que des traits qui passent
`s.layerId === layerId && (s.nd ?? 0) === 0`, tout autre nœud tombant dans l'échappatoire
unitaire `fieldFor(s.layerId, s.nd ?? 0)` trois lignes plus haut. Garde et littéral disent la
même chose. `fieldFor` n'est appelé depuis aucun autre fichier.

**Index** : la coupure est propre. Les **10 mutations** (`insert`/`remove`) passent toutes par
`indexFor(s.nd ?? 0)` ; les **9 requêtes de vue** (`query`/`queryStart`/`queryStep`) lisent
l'index de racine nu, ce que l'en-tête de `const index` (main.ts:1029) **nomme** comme sa
portée. Aucun `insert`/`remove` résiduel sur l'index nu.

**Ce qui manque — [PARQUÉ n°1], le point le plus consistant de ma passe.** Cinq lecteurs du
champ **racine** ne disent pas leur nœud, et aucun ne porte de commentaire de portée :

| site | ce qu'il décide |
|---|---|
| `layers.ts:1939` `sceneDrawable` | **si le calque est dessiné du tout** cette frame |
| `layers.ts:1706` / `:1714` | vignette de calque : « champ en mouvement » + `contentBounds()` |
| `layers.ts:1843` / `:1861` | vignette de groupe : idem, sur les membres |

`sceneDrawable` est celui qui compte : un calque dont l'encre ne vivrait QUE dans un champ de
nœud rendrait `false` et ne serait **jamais composé** — encre invisible, silencieusement.

Pourquoi ils ont échappé à la doctrine, et c'est instructif : l'énumération de
`layers.ts:337` couvre « chaque **boucle** qui **parcourt** les champs » (`layout`, `shift`,
`maintain`, `destroy`, le rejeu). Ces cinq-là ne **parcourent** rien — ils **lisent
`sc.chunks` directement**. La classe n°49 a été prise à l'envers sur les itérateurs, pas sur
les lecteurs.

**Non bloquant, et prouvé tel** : `s.nd` **n'est écrit nulle part** dans `src/` (grep exhaustif
des affectations) — il est optionnel, jamais assigné, donc toujours `undefined ⇒ 0`. La
machinerie de nœud est dormante **par construction**, pas par convention.

## 3. LES DEUX REFUS — présents, écrits, et corrects

- **`index.shift` = racine seulement** (main.ts:16043) : site **unique**, précédé d'un
  commentaire qui donne la raison en toutes lettres — « les déplacerait de 2³² fois le bon
  vecteur », « ce qui doit bouger pour un nœud, c'est son `(ox, oy)` dans la table », et la
  phrase qui ferme le piège : « **Boucler ici sur tous les index aurait l'air juste et serait
  faux.** » Aucun appel de `shift` pour un nœud ≠ 0 n'existe.
- **`index.clear` = tout + table** (main.ts:16956-16957) :
  `for (const ix of tousLesIndex()) ix.clear()` **puis** `indexParNoeud.clear()`. Les deux
  lignes sont là, dans cet ordre, avec leur raison (« un index de nœud survivant rangerait les
  traits du fichier importé dans le repère de l'ancien document »).

## 4. LE REJEU — symétrique, y compris sur sortie anormale

`rejeuDebut` (layers.ts:1329) capture `noeudsVisibles` **avant** d'éteindre, `rejeuFin`
(:1362-1366) ne rallume **que ce qu'il a éteint** et se garde d'un champ né pendant le rejeu
(`get(nd)` + test `undefined`). La sortie anormale est couverte : `rejeu.ts` appelle
`rejeuDebut` **hors** du `try`, et le `catch` (:415) va à `terminer(true)` (:418), chemin de
restauration **unique** que partagent la fin normale (:488) et `interrompre` (:520).

## 5. chunkfield SANS Camera — et sans « lecteur resté local »

`import type { Camera }` **retiré** ; il ne reste que le nom dans la prose et `VueCamera` en
annotation. Et la vue reçue est bien **composée** : `layers.ts` passe l'objet `Camera` réel, dont
les accesseurs `x`/`y`/`zoom` (camera.ts:255-267) composent jusqu'à la racine dès que
`node !== 0` — `_x/_y/_z` restent privés. Les deux lectures de `chunkfield` (l'arithmétique
brute des bbox lignes 487-516 **et** `worldToScreenX/Y` ligne 521) traversent donc les **mêmes**
accesseurs composés : elles ne peuvent pas diverger. **0 occurrence** du motif de T1.

## 6. MESURE — sous jeton `garde-t2a`, ports 5240/5241, serveurs fermés

Le premier tour a échoué sur le **piège du port 5173** (le harnais lit `ENCRE_URL`, défaut
5173 — j'aurais mesuré l'arbre d'autrui). Repris sur serveur propre, chauffé au `curl`.

| banc | arbre | idle | résultat |
|---|---|---|---|
| **étage** | 9a77d30 + T2a | 82,2 % | **33 OK · 0 KO · 2 CP** — direct/composite/legacy 99 champs, farMode 30, **0 écart** |
| zoom-profond | 9a77d30 + T2a | 81,6 % | 49 OK · **2 KO** · 5 CP |
| zoom-profond | **9a77d30 NU** | 55,6 % | 49 OK · **2 KO** · 5 CP |

**L'A/B sur HEAD est décisif** : les deux KO sont les **mêmes cas aux chiffres identiques** des
deux côtés (`erreur 2.73e+3 px · y−CY -0.108 px · 200/200 col` ; `source etendue · vus 1`).
Ils appartiennent à **9a77d30** — la sonde qui vient d'apprendre l'ÉTENDUE rend maintenant
2,73e3 px contre un seuil de 0,02 px, et `precisionEcran` a changé de source (`champ` →
`etendue`) depuis l'A/B de l'auteur, qui mesurait 50/1 sur la base 78dfc74. Le chiffre a bougé,
la conclusion non. **T2a n'introduit aucun rouge**, et le banc étage le prouve au bit sur le
HEAD réel — ce qui vaut aussi certificat de neutralité pour 9a77d30 sur ces sondes.

L'A/B de l'auteur (`t2a-ab.txt`) est authentique : deux blocs en-têtés `NU 78dfc74` et
`PATCHÉ T2a`, 50/1 des deux côtés, même KO. Et le témoin du banc étage est honnête — le diff
de `ligne-de-base-etage.json` ne touche que `build` (2), `quand` (2) et `node` (52) : **zéro
motif de bits modifié**, et la garde de prémisse `BASE_ATTENDUE` (banc-etage.mjs:65) suit de
`2506a9a` à `78dfc74`, exactement pour interdire une base relevée sur l'arbre patché.

## 7. POINTS RÉELS, NON BLOQUANTS

- **[PARQUÉ n°1]** — les 5 lecteurs du champ racine du §2. `sceneDrawable` en tête.
- **[PARQUÉ n°2] — une allocation par frame là où il n'y en avait aucune.** `champs()`
  (layers.ts:1257) rend **un tableau neuf à chaque appel** (`return [sc.chunks]`, même sur le
  chemin neutre). Ses appelants `layout` (:1395), `maintain` (:1412) et `setFarHidden` (:1425)
  tournent **par scène et par frame** depuis le ticker (main.ts:16117, 16118, 16127) : jusqu'à
  **3 × nCalques tableaux d'un élément par frame**, là où le code d'avant lisait `sc.chunks`
  sans rien allouer. C'est **exactement la classe** que le rapport invoque pour justifier de ne
  PAS convertir `layoutStroke` (« une allocation dans le chemin pointeur→pixel — le 5ᵉ défaut
  de T1 »). Aucun banc ne l'a vue (elle est sous le bruit : ~100 Ko/s en jeune génération), et
  elle se ferme en une ligne — un court-circuit `if (sc.chunksParNoeud.size === 0)` **chez
  l'appelant** plutôt que dans `champs()`.
- **[PARQUÉ n°3] — deux commentaires qui se contredisent.** `tousLesIndex()` (:1060) se
  justifie « pour que `clear` et `shift` ne puissent pas diverger l'un de l'autre (n°66) ». Or
  `shift` **refuse délibérément** ce parcours, et son propre commentaire appelle cette boucle
  « l'air juste et faux ». Le helper a **un seul appelant**. Tel quel, la prose **invite** le
  correctif que l'autre prose interdit.
- **[PARQUÉ n°4]** — `camera.vue(nd)` (camera.ts:365) n'a **aucun appelant** dans `src/` ; seul
  son cœur `etage.ts:vue()` est exercé, par le §6.10 du banc. Défendable (doctrine des branches
  écrites d'avance), mais le tableau du rapport la présente comme plomberie livrée sans le dire.
- **[PARQUÉ n°5]** — `LayerStack.layout`/`maintain` prennent encore `Camera` (nominal) et
  passent la vue de la **RACINE** aux champs de nœud, sans le nommer. Ce sont pourtant les
  sites où `vue(nd)` **serait** abordable selon sa propre doc (« UNE FOIS PAR FRAME ET PAR NŒUD
  ACTIF ») — l'argument d'allocation qui couvre `layoutStroke` ne les couvre pas.
- **[PARQUÉ n°6] — prose (motif n°116), trois écarts chiffrés.**
  `types.ts:114` : « tout le moteur **DIT** désormais de quel nœud il parle » — **faux** pour les
  5 lecteurs du §2. · `layers.ts:1255` : « les **cinq** boucles » — il y en a **six**
  (`this.champs(` : 617, 1171, 1389, 1395, 1412, 1425). · `layers.ts:337` : l'énumération
  « `layout`, `shift`, `maintain`, `destroy`, l'échange du rejeu » **omet `setFarHidden`**, qui
  est pourtant converti. Les trois surestiment l'exhaustivité — la seule direction d'erreur qui
  compte, puisque c'est cette prose qui sera relue en T2b pour savoir où chercher.

## 8. INCIDENT DE VERROU (signalé par le lead) — aucune mesure à rejouer

Le lead a lancé un banc pendant ma fenêtre et détruit mon verrou vers 22:31:30. Chronologie
relevée aux horodatages de fichiers, pas de mémoire :

| heure | ce qui se passait chez moi |
|---|---|
| 22:29:50 | jeton pris |
| 22:30:13 | 1ʳᵉ tentative morte sur le piège du port 5173 — **rien de ce tour n'est rapporté** |
| **22:31:27-28** | création du script `mesure2` + **démarrage du serveur Vite** |
| ~22:31:40 | serveur chaud (`curl`, tour 2), `top -l 2`, **puis** début du banc étage |
| 22:35:46 | fin (étage 33/0 · zoom-profond 49/2) |
| 22:36:39 → 22:39:15 | arbre NU : serveur, puis zoom-profond 49/2 |

Ce qui a chevauché la fenêtre 22:31:00-22:31:30, c'est donc le **démarrage d'un serveur**, pas
une mesure — et le harnais le chauffe par une vraie requête avant de mesurer, si bien qu'une
lenteur de démarrage ne peut que **retarder**, jamais fausser. Trois raisons indépendantes de
ne rien rejouer :

1. **Toutes mes mesures sont déterministes** (comparaisons de bits, comptes de champs, 0 écart,
   verdicts OK/KO). Aucun ms, aucun fps, aucun budget — niveau 1 du jeton, pas niveau 2.
2. **L'idle relevé en tête de chaque banc** était de 82,15 % puis 81,57 %, très au-dessus du
   plancher de 35 %. Un banc concurrent en train de brûler du CPU s'y serait vu.
3. **Le meilleur contrôle est dans les données elles-mêmes** : le zoom-profond patché tournait
   à **81,6 % d'idle** et le nu à **55,6 %** — 26 points d'écart de charge — et les deux rendent
   `49 OK · 2 KO` avec des chiffres **identiques à la décimale** (`erreur 2.73e+3 px`,
   `y−CY -0.108 px`, `200/200 col`). Ces verdicts sont insensibles à la charge sur cette plage.

Le verrou est resté détruit de ~22:31:30 à la fin de ma passe ; je ne peux pas prouver
qu'aucun tiers n'a mesuré dans cet intervalle, mais les idle élevés et l'identité des deux
côtés de l'A/B ne laissent pas de place à une contamination. **Rien à rejouer, verdict
inchangé.**
