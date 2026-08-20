BLOQUANT: non

> ## ⚠️ RÉTRACTATION DU BLOQUANT N°2 — je me suis trompé, mesuré contre moi
>
> **02:1x — les deux bloquants sont levés, mais le second l'est parce que MON constat
> était faux dans sa conséquence.** Je l'écris en tête plutôt qu'en note de bas de page.
>
> `impl-t3clip` a corrigé à la porte et écrit un cas de dézoom. J'ai fait ce qu'un cas
> vert exige — **le saboter** : son arbre, son compteur `loupeVides++` gardé, la seule
> ligne `a.videZoom = camera.zoom` retirée (3 datations → 2, une seule variable).
> **Le cas reste VERT : pente 0/0/0/0/0/0.**
>
> J'ai alors construit l'état que le cas n'atteint pas — un trait en **V**, dont la bbox
> croise la vue pendant que l'encre n'entre pas dans la fenêtre — et je l'ai atteint :
> **`actifs 1 · triangles 0 · vides 8`**, la loupe existe et son clip ne rend rien.
> Puis j'ai comparé les deux arbres dans CET état :
>
> | | arbre SABOTÉ | arbre FIXE |
> |---|---|---|
> | vides cumulés sur la plongée (11 décades) | **8** | **8** |
> | pente à pose figée (4 × 30 frames) | **0/0/0/0** | **0/0/0/0** |
>
> **Identique.** La boucle « une tessellation par frame » que j'annonçais **ne se produit
> pas**, et la ligne ajoutée ne change rien de mesurable. Le mécanisme que j'avais lu au
> code est réel (quatrième site, retour nu, `videZoom` périmé) ; **la conséquence que j'en
> tirais ne l'est pas** — `refreshVisible` ne remet pas ce trait en file à chaque frame.
> **Je retire le bloquant.** La ligne peut rester (elle ne coûte rien, rend l'invariant
> explicite et ajoute un témoin) — mais **elle ne doit pas être présentée comme réparant
> un défaut mesuré**, et le message de commit ne doit pas le dire.
>
> **Ce qui reste, et qui est un vrai constat, est retourné : le cas de dézoom est
> DÉCORATIF.** Il passe à l'identique avec et sans le correctif — je l'ai mesuré. Un cas
> vert qui ne peut pas rougir est exactement la leçon n°95. Deux issues honnêtes : le
> **re-viser** sur l'état du V et **sous mouvement** (le protocole « à l'arrêt » ne peut
> voir aucun défaut de ce genre, puisqu'à l'arrêt rien n'est remis en file), ou le
> **retirer**. Le garder tel quel, c'est se donner une garde qui n'en est pas une.
>
> **GEL v2 — LE GEL DÉFINITIF, VÉRIFIÉ (02:4x).** `t3-clip-sur-8a74b0a-v2.patch`
> sha `f63b53e8…`, `apply --check` sans décalage sur `8a74b0a` nu, blobs conformes
> (`main.ts fcbb8b16`, `tessellate f7ad090b`, `chunkfield b4ed0d09`, banc `bec2d868`),
> `tsc` vert. **Delta v1 → v2 vérifié au code : `main.ts` est BIT-IDENTIQUE hors
> commentaires** — mes mesures valent donc telles quelles. Au banc, le cas décoratif est
> RETIRÉ (51 lignes) et remplacé par 21 lignes qui **nomment l'absence** et une assertion
> modeste et vraie (`typeof vides === 'number'`). Le commentaire de `mountStroke` est
> réécrit : « datée par cohérence, **et non parce qu'un défaut a été mesuré** », avec la
> conséquence non reproduite, ma sonde citée, et « **aucun banc ne garde cette ligne** »
> écrit plutôt qu'omis. Rien à y reprendre.
>
> **Cas `instrument farMode` déclaré instable par l'auteur (3 verts / 2 rouges)** : mes
> **trois** exécutions indépendantes le donnent **VERT 3/3** (les deux cas `instrument
> farMode`). Record combiné **6 verts / 2 rouges sur 8 exécutions** portant T3 — battement
> confirmé, **aucune de mes exécutions ne l'a vu tomber**, et rouge sur la base : ce n'est
> pas une régression de T3.
>
> **GEL v1 (dépassé, conservé pour trace)** — `t3-clip-sur-8a74b0a.patch` sha `adc214c0…`,
> `apply --check` passe sur `8a74b0a` nu, blobs conformes (`main.ts 66c9228b`,
> `tessellate f7ad090b`, `chunkfield b4ed0d09`, banc `67edd88d`), `tsc` vert. Comparé à
> l'arbre dont sortent TOUTES mes mesures : `main.ts`, `tessellate.ts`, `chunkfield.ts`
> **et le banc** sont identiques — le [P4] y est déjà, donc **le delta non mesuré est
> nul**. Re-vérifié au symbole : 3 datations `videZoom`, `vides` publié, et dans
> `etendueEcran` **zéro `camera.zoom` en ligne de code** (les 2 restants sont du
> commentaire).
>
> **Point (b) soldé au passage** : `0,0167 ms/frame` reproduit dans une **vraie fenêtre
> calme (idle 92 %)**, après l'avoir eu à idle 49 % et l'auteur à 47-54 %. La mesure de
> temps n'est plus due.

# Garde adverse — T3 « LE CLIP AU VISIBLE » — verdict complet sur la version rebasée

> **MISE À JOUR 02:0x — LE BLOQUANT N°1 EST LEVÉ, VÉRIFIÉ AU BIT.**
> `impl-t3clip` a rebasé sur `8a74b0a` et re-tissé exactement la ligne que j'exigeais :
> `t3-clip-sur-8a74b0a.patch` (sha `1ca5b23d…`), `git apply --check` **passe** sur l'arbre
> nu, blobs conformes (`main.ts 7b983ba7`, `tessellate f7ad090b`, `chunkfield b4ed0d09`,
> banc `734a144b`), `tsc --noEmit` **vert**.
> J'ai comparé la cible officielle à l'arbre sur lequel j'ai TOUT mesuré :
> `tessellate.ts`, `chunkfield.ts` et le banc sont **identiques au bit** ; `main.ts` ne
> diffère **que par des commentaires** (`diff` hors lignes de commentaire : **vide**), et
> le commentaire réécrit est précisément la reformulation que je réclamais.
> **Conséquence : les 88 OK · 8 KO, les captures que j'ai regardées et toutes les mesures
> du § 3 valent VERBATIM pour la cible officielle. Rien à re-mesurer.**
> **Il ne reste que le bloquant n°2 (§ 5), qui tient en une ligne.**

**La tranche est bonne. Je bloque sur deux points nommés, et sur eux seuls.** Le clip
répare vraiment ce que le constat n°23 décrit — je l'ai vérifié à l'œil, sur mes propres
captures, et tous les chiffres du dossier se reproduisent chez moi. Ce qui reste :
**(1)** le rebase de T3 sur `8a74b0a` porte UN conflit dont la résolution mécanique
réintroduit en silence le mélange de référentiels que `8a74b0a` vient précisément de
corriger ; **(2)** le garde-fou anti-livelock de la tranche a une quatrième porte
ouverte. Les deux se ferment en quelques lignes. Dès qu'ils le sont, je passe au vert.

- Cible jugée : `dea0a6b` + restauration + `t3-clip.patch`.
- Écrits : ce fichier seul. **Aucun fichier du dépôt modifié.**
- Jeton : pris 01:27:35 → rendu 01:56 ; repris impossible à 01:57 (`t3clip` l'avait).
- Worktrees : `wt-garde-chaine`, `wt-garde-B`, `wt-garde-A`, `wt-garde-Apur`,
  `wt-garde-nu` **retirés par moi**. `wt-garde-T3sur8a` **conservé** — il porte l'arbre
  d'atterrissage, mes captures et ma sonde ; à moi de le retirer sur ton signal.

---

## 1. LA CHAÎNE — vérifiée AU BIT, avec un piège d'outil

`A-restaure…patch` (sha `9a88090d…`) puis `t3-clip.patch` (sha `539e5ad2…`) reproduisent
`B-combine…patch` (sha `4e91a060…`) **exactement** : les quatre fichiers ont le même
sha256 que par B seul.

| fichier | chaîne A→T3 vs B |
|---|---|
| `src/main.ts` · `src/tessellate.ts` · `src/chunkfield.ts` · `bancs/banc-zoom-profond.mjs` | **IDENTIQUE** (4/4) |

⚠️ **Mais seulement en `git apply -3`, index rafraîchi.** En `git apply` simple, T3 après A
échoue au hunk `@@ -2715,6 +2970,15 @@` de `main.ts`. À dire à qui posera le commit :
`git add -A` puis `git apply -3`, sinon l'échec invite à « réparer à la main » et à
diverger sans le voir. (Piège d'outil connexe : un worktree fait par `cp -Rc` a des mtimes
neufs, `git apply -3` le refuse avec « does not match index » tant qu'on n'a pas rafraîchi.)

## 2. ✅ ANCIEN BLOQUANT N°1 (LEVÉ) — `camera.zoom` contre `zoomNoeud`

**Le commit `8a74b0a` n'est PAS le patch A.** Il vaut mieux : il touche aussi le banc
(+32 l.) et surtout il corrige `etendueEcran` —

```
8a74b0a :  function etendueEcran(s: StrokeRec, zoomNoeud: number): number  …  ) * zoomNoeud
patch A :  function etendueEcran(s: StrokeRec): number                     …  ) * camera.zoom
```

— avec l'appelant qui passe `zNd = camera.vueZoom`, le zoom **du nœud parcouru**. C'est
exactement le soupçon (c) de mon premier verdict, réglé par `zoom-t0`, et bien réglé.

**Conséquence directe sur T3.** Rebasé en 3-way sur `8a74b0a`, T3 pose **un conflit**, et
un seul : `ours` = la nouvelle signature, `theirs` = l'ancienne signature **plus** le
court-circuit de T3 :

```js
if (a !== undefined && a.etendue >= 0) return (a.etendue * camera.zoom) / s.drawZoom
```

La résolution évidente — garder la signature d'`ours`, le corps de `theirs` — donne une
fonction **incohérente avec elle-même** : la voie clippée multiplie par `camera.zoom`
(racine) pendant que la voie bbox multiplie par `zoomNoeud` (nœud). Or **la voie clippée
est celle qui est active au fond du zoom** : une loupe sous clip prend TOUJOURS le
court-circuit. C'est le mélange de référentiels de la leçon n°50, réintroduit par T3 sur
le seul chemin qui compte, dans la fonction qu'on vient d'en guérir.

**Et rien ne le dirait.** Aujourd'hui tous les traits sont au nœud racine
(`camera.vueZoom === camera._z === camera.zoom`, `camera.ts:399`) : les deux expressions
rendent le MÊME nombre. Banc vert, captures justes, typecheck vert — et une bombe à
retardement armée pour la phase 2, c'est-à-dire pour le chantier en cours.

**Ce que j'attendais :** `(a.etendue * zoomNoeud) / s.drawZoom`. J'avais posé cette
résolution dans `wt-garde-T3sur8a` et c'est SUR CET ARBRE que tout le § 3 est mesuré.
**`t3-clip-sur-8a74b0a.patch` la porte, à l'identique**, et il a en plus corrigé le
commentaire qui désignait encore le mauvais symbole. **Point clos.** Je note que
`impl-t3clip` l'a trouvé de son côté et me l'a signalé sans que j'aie eu à le lui
apprendre : la convergence indépendante sur la même ligne est, ici, le meilleur argument
qu'elle est la bonne.

## 3. CE QUE J'AI MESURÉ MOI-MÊME SUR L'ARBRE D'ATTERRISSAGE

`8a74b0a` + T3 rebasé (conflit résolu comme ci-dessus). `tsc --noEmit` **vert**,
`npm run build` **vert**. Banc joué sous jeton, idle 49 %.

**88 OK · 8 KO** (le dossier annonçait 87/8 sur la base d'avant ; le +1 est le cas-garde
de `zoom-t0`). Tous les chiffres-titres se reproduisent, sans exception :

| grandeur | dossier | **ma mesure** |
|---|---|---|
| `pireEtendue` armé / désarmé | 9,61e3 / 4,32e17 px | **9,61e3 / 4,32e17** (rapport 4,5e13) |
| triangles tenus au fond | 2 (contre 5 682) | **2 (contre 5 682)** |
| enveloppe structure (direct) | 10^15 | **10^15** (bord 10^13) |
| KO désigné (`erreur 2,73e3 px`) | → OK, 5,72e-4 px | **OK** |
| encre aux 4 paliers, SANS clip | 0/200 col · 0,0 % | **0/200 · 0,0 %** aux 4 |
| encre aux 4 paliers, AVEC clip | 200/200 · 50/50/48,5/50 % | **200/200 · 50,0/50,0/48,5/50,0 %** |
| quantum de pan (11/13/14/15) | 1,00 / 0,50 / 5,83 / 0,00 px | **1,00 / 0,50 / 5,83 / 0,00** |
| pan de 20 écrans | 13 re-tess ancre, **0 fenêtre** | **13 / 0** |
| balayage `M` | M=4 → crie, M≥8 → 0 | **M=4 → 3 · M=8/16/32 → 0** |

**LES IMAGES, REGARDÉES ET PAS SEULEMENT COMPTÉES.** J'ai ouvert les captures :

- `c23-t3-SANS-10p14.png` : **papier NU**, pas un pixel d'encre. La repro de Reda, à
  l'identique.
- `c23-t3-AVEC-10p14.png` et `-10p15.png` : **l'encre est là**, moitié basse de l'écran,
  bord franc et rectiligne **d'un bord de l'écran à l'autre**.

**Capuchon-prémisse : TENU.** Sur aucune capture je ne vois de coupe : l'encre va jusqu'aux
deux bords du viewport, aucun trait ne s'arrête net là où il devrait continuer. C'est le
point que je cherchais à mettre en défaut ; il tient.

## 4. LA RESTAURATION (point a) — PROUVÉE, pas seulement relue

- **Symboles de `9a77d30` revenus** : `etendueEcran` 2, `loupePireEtendue` 7,
  `erreurAncrePx` 2, `'etendue'` 2, `pireEtendue` 5 occurrences.
- **Re-tissage par nœud sémantiquement juste**, vérifié aux lignes :
  `let pireEtendue = 0` (**2975**) est AVANT les boucles de nœuds (2988, 3003) ;
  `const eRen = etendueEcran(s, zNd)` (**3068**) est DANS le rappel de `query`
  (3015→3086) ; `loupePireEtendue = pireEtendue` (**3156**) est APRÈS la boucle. Le pire
  est donc bien pris sur TOUS les nœuds, avec le zoom de CHAQUE nœud.
- **La preuve d'exécution** : le banc d'atterrissage joué contre `dea0a6b` **NU**
  → **68 OK · 17 KO**, avec **deux plantages durs** —
  `TypeError: Cannot read properties of undefined (reading 'toExponential')` — et le
  cas-garde de `zoom-t0` **ROUGE** : `source champ · pireEtendue undefined ·
  erreurAncrePx undefined`. Sur l'arbre restauré, le même cas est **VERT**
  (`source etendue · pireA 4,00e11 · pireEtendue 8,32e11 · erreurPx 4,96e4`).
  **Point (c) validé : le cas tombe sur le revert et tient sur la restauration.** C'est
  exactement le garde-fou qui manquait, et il vaut la campagne.

## 5. ⛔ LE POINT BLOQUANT N°2 — la quatrième porte du livelock

Constat de lecture, non démontré au banc (je le dis) mais vérifié ligne à ligne.

**`mountStroke` est le 4ᵉ site qui tessèle une loupe, et le seul qui ne DATE pas une
géométrie vide.** T3 date le verdict « la fenêtre ne contient rien » en trois endroits —
`recalerLoupe`, `poserLoupe`, `retessVisible` — et laisse `mountStroke` avec son
`if (geo.indexCount === 0) return` nu (`main.ts:2351` ; aucun hunk du patch ne tombe dans
`2342-2400`).

Le cycle, dans le régime que le commentaire de `videZoom` décrit lui-même :

1. loupe vidée par le clip au zoom `Z0` → `a.videZoom = Z0` ✔ ;
2. dézoom de plus de ×1,35 → `loupeATesseller` périme le verdict → remise en file ✔ ;
3. le drain fait `s.queued = false`, saute la branche chunks (`!s.loupe` faux), passe
   `if (s.mesh) continue`, appelle `mountStroke`, **`budget--`** ;
4. si la fenêtre élargie ne contient toujours rien, `mountStroke` **sort en silence** :
   pas de mesh, et **`videZoom` reste à `Z0`, donc toujours périmé** ;
5. → remise en file **à chaque frame**, un `tessellateStroke` du trait ENTIER par frame.

Ça ne fige pas (la file est budgétée) : ça **mange le budget de montage** au fond du
zoom, donc ça retarde les montages réels — la fluidité même que la tranche existe pour
rendre. **Et c'est invisible aux trois compteurs** : `loupeRetess` ne compte que
`recalerLoupe`/`retessVisible`, `loupeRetessFenetre` que `forcesLoupe`. **Le
`retessFenetre = 0` que j'ai mesuré resterait zéro pendant que ça tourne.**

**Aggravant** : `optionsEcran` écrit `a.fx0…fy1` **par effet de bord, avant** de savoir si
la géométrie sera retenue. Après un `mountStroke` vide, la fenêtre rangée est donc à jour
pour un mesh inexistant → `fenetreCouvre` répond « couvert » et se tait. **Les deux gardes
de la tranche échouent sur le même événement.**

*Ce que j'attends* : dater dans le drain (`if (s.loupe && !s.mesh) ancresLoupe.get(s)!.videZoom = camera.zoom`)
ou, mieux, à l'intérieur de `mountStroke` sur son `indexCount === 0` — la « porte » que
l'auteur invoque ailleurs (leçon n°66). **Plus un cas qui le dénonce** : le banc ne balaie
que le PAN ; il faut un balayage de **DÉZOOM** depuis le fond.

## 6. MA PROPRE SONDE — ce qu'elle a trouvé, et comment elle m'a menti quatre fois

J'ai écrit une sonde pour les gestes que le banc ne joue pas. **Elle a été fausse quatre
fois, et je l'écris plutôt que de l'effacer** — c'est la doctrine du dossier appliquée à
moi-même :

1. plongée par `zoomAtDirect`, plafonnée par `RATIO_MAX = 1e11` : elle croyait mesurer
   10^15 et mesurait 10^11 ;
2. pas de « socle » d'encre profonde, donc butée du document jamais levée ;
3. recentrage divisé par le zoom alors que `panDirect` prend des **pixels** : recentrage
   nul, écran au cœur du pâté ;
4. **le pire** : décodeur PNG en RGBA alors que Playwright écrit du **colorType 2 (RGB)**
   → tous les pixels lus proches de 0 → **« 99,9 % d'encre » PARTOUT, dans tous les
   régimes**. Un instrument qui certifie sans mesurer, leçon n°43 à l'état pur.

Les trois « OK » que ces versions rendaient ne valaient **rien**. La seule chose qui a
parlé juste, c'est la **garde de prémisse** que j'avais mise (« taux d'encre dans
[5 ; 95] % ») : elle a rougi à chaque fois. Décodeur validé ensuite contre une image
connue (`SANS-10p14` → 0,0 % de sombre, papier nu), puis :

| geste | résultat | verdict |
|---|---|---|
| **dézoom BRUTAL** depuis le fond, **1 frame par décade** | 53,4 % · 200/200 col à CHAQUE décade | **le clip ne mange rien** |
| **pan de 8 écrans** en un saut (hors cœur sûr), jugé à la frame +1 | 53,4 % · 200/200 col dès la frame suivante, et après | **le clip ne mange rien** |
| **trait DIAGONAL** au fond | 0 % à 10^11 | **INCONCLUANT — pas attribuable au clip** |

Sur le diagonal j'ai fait l'attribution que la méthode exige : **rejoué avec `?fenetre=0`**.
L'encre disparaît **identiquement dans les deux régimes** (désarmé : `tri 5682`,
`etendue 4,32e13`, 0 % d'encre). Une perte causée par le clip montrerait un ÉCART entre
armé et désarmé ; il n'y en a pas. C'est donc ma navigation qui perd le trait oblique, pas
le clip. **Mais le cas reste NON COUVERT** : aucun banc ne joue un trait diagonal au fond
du zoom, et je n'ai pas su en construire un valide dans ma fenêtre. → [PARQUÉ 1].

## 7. LES 8 KO — classification vérifiée

Comptés et identifiés sur ma propre sortie : **1** `T4 · borne haute` (pré-existant) ·
**2** `MUR/T3 · le bord jusqu'à 10^15` (bord tenu jusqu'à **10^13**, un seul palier
dehors — réserve 5a) · **1** `instrument · STAGE vs ÉCRAN` qui annonçait sa propre chute
(« s'il tombe, c'est que l'extract est redevenu fidèle ») et **est tombé exactement
ainsi** · **1** `prémisse · l'instrument d'écran voit le bord` · **3** MUR COMPOSITE.
Le compte et l'identité correspondent au dossier.

Sur le cas n°4 (doctrine § 5b à revoir) : **le retitrer, pas le supprimer.** Il a fait son
travail — il a annoncé sa chute et il est tombé au bon moment. Un cas qui prédit sa propre
mort et meurt est une réussite d'instrument ; l'effacer perdrait la trace. Formulation
possible : « l'extract d'écran est FIDÈLE au-delà de la butée (il ne l'était pas avant
T3) », assertion retournée.

**Réserve composite (point 6) : conforme.** Elle est au banc ET visible — table rouge à
l'identique (`composite : bord 10^-1, structure 10^-1` contre `direct : bord 10^13,
structure 10^15`), avec un `casAccord` ajouté et une garde de prémisse
(`state().composite` vrai et 3 calques, « sans quoi la table qui suit mesurerait le chemin
direct une seconde fois »). Ce n'est pas un silence : c'est un chantier nommé avec sa
preuve d'existence.

## 8. LE CODE DU CLIP — ce que j'ai cherché à casser sans y arriver

- **Tampons** : sains et exactement tendus. `SEGMENT_TIERS` plafonne à 96 ; couronne
  96 → 2 plans de coupe → 4 bords = **102 ≤ QCAP 112**. Le cas qui déborderait (`coupeS`
  vrai avec `quadCoupe` faux : 10 sommets dans un budget de 8) est **impossible** —
  `cutSOn` n'est armé que sous `clipStart = netCut && capStart===false`, qui implique
  `quadCoupe`. Chaîne vérifiée à la lettre.
- **Budgets `ensureGeometry`** : disque clippé `JOIN_SEGMENTS+6` sommets et
  `(JOIN_SEGMENTS+4)·3` indices — la borne au sommet près, jamais dépassée.
- **Identité au bit hors fenêtre** : réelle. `!fenOn` ⇒ `disqueDehors`/`disqueACheval`
  faux ⇒ la garde se réduit à `!skipDisk` ; côté quad le test redevient
  `if (!coupeS && !coupeE)`. Les quatre `min`/`max` sont bien sous `fenOn`.
- **UV** : suspicion levée — `scratchUv` est *« jamais écrit : que des zéros »*
  (`tessellate.ts:238`). Aucune voie n'écrit d'UV, la voie clippée n'en perd aucune.
- **Demi-plans de fenêtre** : orientation correcte et cohérente avec la convention
  existante (dedans = produit scalaire ≥ 0).
- **Fuite vers l'export** : aucune. `optionsEcran` est le seul producteur de `fenetre` et
  n'a que 3 appelants (`mountStroke:2348`, `recalerLoupe:2453`, `retessVisible:14855`) ;
  SVG, vignette et bakage passent par `tessOptionsFor`.
- **Prose vs code (point 8)** : les deux auto-corrections sont bien au code ET au banc.
  (1) clip de la GÉOMÉTRIE et non des points → `buildProfile` intact, clip dans
  `tessellateStroke`. (2) « le § 1.1 coût de pan était FAUX » → `loupeRetessFenetre`,
  `forcesLoupe`, `fenetreCouvre` au code, **et** un cas dédié + le balayage `M` au banc.

## 9. RECEVABILITÉ DES MESURES (point b)

Toutes mes mesures sous jeton, **idle 49 %** (load 5,4) — au-dessus des 35 % exigés pour
le déterministe, **sous les 70 % exigés pour le TEMPS**. J'ai donc reproduit
**0,0167 ms/frame** exactement, mais dans la même zone de charge que l'auteur (47-54 %) :
**deux mesures concordantes hors fenêtre calme ne valent pas une mesure en fenêtre
calme**. La fenêtre est apparue à 01:56 (idle **83 %**, load 3,1) — le jeton a été repris
par `t3clip` dans la même minute et je ne l'ai pas cassé. **La mesure de temps reste
DUE.** Elle coûte un banc de 4 minutes.

## [PARQUÉ] — points réels, non bloquants, chiffrés

- **[P1] Le trait DIAGONAL au fond du zoom n'est joué par aucun banc.** Mon essai est
  inconcluant et l'attribution disculpe le clip, mais le cas reste un trou. Coût : un cas
  qui plonge sur un oblique avec recentrage sur son bord penché.
- **[P2] `netCut` SOUS loupe.** La lecture confirme que les deux voies divergent par
  construction : à cheval, le disque prend `clipDemiPlan` et **saute entièrement le bloc
  `anyClamp`** (le glissement le long du cercle). Les gates sont les mêmes
  (`clampS = cutSOn && arc < fenS`), donc aucun plan oublié ; l'écart est la sagitta du
  polygone inscrit, `r·(1−cos(π/96)) ≈ 5,4e-4·r`, et il n'apparaît qu'à la frontière
  dedans/à-cheval. **Aucun banc ne le joue** (`plans-coupe` ne connaît pas la loupe).
- **[P3] `optionsEcran` mute `ancresLoupe`** — une fonction nommée « options » qui écrit
  l'état dont dépend `fenetreCouvre`. Correct pour les 3 appelants ; un 4ᵉ corromprait la
  fenêtre rangée en silence. Correctif : rendre la fenêtre dans le `BrushOptions` et la
  ranger dans `poserMeshDeTrait`, où l'`etendue` est déjà rangée « par la PORTE ».
- **[P4]** `banc:3244` et `:3257` lisent `p.pireEtendue.toExponential(2)` sans garde : si
  la sonde se tait, le cas **plante** au lieu de rougir. C'est ce qui s'est passé sur
  `dea0a6b` nu — utile là, fragile ailleurs. Coût : 2 gardes `?? NaN`.
- **[P5]** `table.find((l) => l.M === 4)?.retessFenetre > 0` (banc, l. 1244) : si la ligne
  `M=4` manquait, `undefined > 0` vaut `false` — échec du bon côté, mais le message
  accuserait la garde de couverture au lieu du balayage manquant.
- **[P6] Le coût `O(points)` par re-tessellation à `m` élevé** (son angle mort n°1) reste
  non chiffré ; la lecture le confirme (la boucle d'émission parcourt tous les
  sub-points, le clip n'économise que l'écriture).

---

**ÉTAT FINAL DU BLOCAGE — les deux points sont levés.** (1) ~~`zoomNoeud`~~ **FAIT**,
vérifié au bit. (2) **Dater la loupe vide dans `mountStroke`** (ou dans le drain du § 5) :
une ligne. Le cas de banc qui l'aurait dénoncée — un balayage de **DÉZOOM** depuis le
fond, quand le banc ne balaie que le PAN — peut être **parqué** si tu préfères livrer
maintenant ; la ligne, non. Le reste du dossier est **validé, reproduit et vu**.
