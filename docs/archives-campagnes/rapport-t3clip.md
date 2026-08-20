# TRANCHE T3 — LE CLIP AU VISIBLE — **GELÉ**

Patch figé : `scratchpad/t3-clip.patch`
sha256 `539e5ad2a7587a4ebfdd5ca109a5a01300bc944373ba37ff961023e1b2a83c1d`
Base : **`d3f1064`** — `git apply --check` passe sur l'arbre NU, **zéro décalage, zéro fuzz**
(vérifié en aller-retour sur `wt-t3clip-temoin` remis propre).

Blobs (`git hash-object`) :

| fichier | blob |
|---|---|
| `src/tessellate.ts` | `f7ad090bc0b5e23e175bf18a27d917ee2f949b62` |
| `src/main.ts` | `580464a3e1c0016c4786b789fcac9686d3b40ea8` |
| `src/chunkfield.ts` | `b4ed0d09c507aa415d3a6ec43c929878cc263d08` |
| `bancs/banc-zoom-profond.mjs` | `66b930619d44a6c6d0d11f9b22d2ad73713911e1` |

Worktree `scratchpad/wt-t3clip` (+ `wt-t3clip-temoin`, arbre nu de comparaison).
**Rien n'est commité.** Typecheck vert. `node_modules` en clone APFS (`cp -Rc`).

---

## 0. EN UNE LIGNE

**L'encre revient.** Sans le clip, l'écran est du papier NU à 10^11, 10^13, 10^14
et 10^15 — 0 % d'encre, captures à l'appui. Avec, il est à 200/200 colonnes et
50 % d'encre à tous ces paliers, jusqu'à la butée du document. Le constat n°23
(« l'encre est ABSENTE ») est réparé. Ce qui reste est nommé au § 5 : **l'encre
est là mais la MAIN ne la déplace plus au pixel au-delà de 10^13**, et ce résidu
n'est pas dans le clip.

---

## 1. CE QUE LA CONCEPTION DISAIT, ET LES DEUX POINTS OÙ ELLE ÉTAIT FAUSSE

Ma conception (§ ÉTAPE 1 de `rapport-constat23.md`) prévoyait de **clipper les
POINTS D'ENTRÉE** dans `buildProfile`, avec rayon baké et points de garde. **Ce
plan ne pouvait pas marcher**, et la raison est arithmétique, pas une question
de soin :

> À ces zooms la fenêtre est **à l'INTÉRIEUR du ruban**. Le rayon de la brosse
> (≈ 10 px de dessin) vaut ≈ 1e16 px écran à ×1e15, soit **douze ordres de
> grandeur de plus que la fenêtre**. Ne garder que les points proches laisse
> donc des DISQUES d'étendue 1e16 — au-delà du mur de 1e15. Le clip par
> sélection de points achetait au mieux 1,7 décade sur les 5 demandées.

Deuxième erreur du même plan : couper la POLYLIGNE au bord de la fenêtre
perturbe la spline **dans la région visible**, parce qu'au fond du zoom un seul
segment traverse tout l'écran et que le remplacer par sa corde déplace le ruban.

**Ce qui est implémenté à la place** : le clip porte sur la GÉOMÉTRIE ÉMISE —
chaque couronne de disque et chaque quad est intersecté, **en f64**, avec le
rectangle de la fenêtre, avant qu'une seule coordonnée n'entre dans un
`Float32Array`. C'est exact (intersection de convexes), ça réutilise le
`clipDemiPlan` déjà audité de la découpe, et ça n'ajoute aucun chemin jumeau.

Troisième correction, à porter au dossier : **le § 1.1 de ma conception
(« le coût de pan nul ne survit pas au clip ») est FAUX sur ce code**, et c'est
mesuré. T4 y a déjà mis la grille dyadique : `|cam − P| ≤ g/2 < 1 écran`, donc
la caméra ne quitte jamais le cœur d'une fenêtre de 16 écrans, et **le
ré-ancrage d'ancre arrive toujours le premier**. Le clip n'ajoute AUCUNE
re-tessellation. `retessFenetre` mesure `0` sur 20 écrans de pan (§ 4).

---

## 2. LE DIFF, SITE PAR SITE

### `src/tessellate.ts`
- `BrushOptions.fenetre?: [x0, y0, x1, y1]` — px de DESSIN, repère du trait, la
  même unité qu'`originShift`. Convertie **une fois** dans le repère décalé, en
  f64, en tête de `tessellateStroke`.
- `StrokeGeometry.etendue` — l'étendue RÉELLEMENT émise, relevée sur les sommets
  écrits. **`-1` = non mesurée** (pas de fenêtre) : les deux zéros « rien émis »
  et « rien regardé » ne se confondent pas (leçon n°43). Relevée **sous `fenOn`
  uniquement** — le chemin pointeur→pixel ne paie pas un `max` par sommet.
- Disque : trois cas — **dehors** (rien émis, cas majoritaire au fond du zoom),
  **dedans** (chemin d'avant AU BIT), **à cheval** (couronne clippée par les 2
  plans de coupe puis les 4 bords, éventail depuis le sommet 0).
- Quad : le prédicat `quadACheval` rejoint `coupeS`/`coupeE` dans la chaîne de
  clip **existante** — 4 demi-plans de plus, pas une seconde implémentation.
- `echangerClip()` : le ping-pong `qB → qA`, écrit une fois au lieu de six.
- `qA`/`qB` : 8 → **112 places** (couronne de 96 + 6 plans).
- Budget `ensureGeometry` élargi sous fenêtre (borne haute, jamais atteinte).

### `src/main.ts`
- `LOUPE_FENETRE_M = 16` (`?fenetreM=`), `clipFenetreActif` (`?fenetre=0`).
- `optionsEcran()` **borne en plus de décaler** : carré de `M` écrans centré sur
  l'**ANCRE** (pas la caméra — centré caméra, il re-tessellerait par frame).
  Carré et non rectangle : sous rotation l'AABB grandit de ×1,41.
- `ancresLoupe` porte la fenêtre RANGÉE + l'étendue mesurée + `videZoom`.
- `fenetreCouvre()` + `retessFenetre` : le second prédicat, **écrit pour être
  falsifiable**, pas pour travailler (§ 4).
- `etendueEcran()` lit l'étendue MESURÉE pour une loupe (sinon la sonde serait
  restée aveugle au correctif — 5e17 annoncés sur un mesh qui porte 1e4).
- **Trois trous ouverts par le clip, refermés** (ils n'existaient pas avant, une
  géométrie vide étant impossible) :
  1. `recalerLoupe` gardait un mesh **périmé** quand le clip ne rendait rien : il
     est détruit, et un trait SANS mesh peut désormais être re-tessellé (sans
     quoi une loupe vidée ne revenait jamais quand le pan la ramène) ;
  2. `refreshVisible` remettait une loupe vide en file **à chaque frame** (la
     file lit `!!s.mesh`) — un trait entier tessellé par frame, le livelock de
     la leçon n°33. D'où `loupeATesseller()` + `videZoom`, qui DATE le verdict
     (au dézoom la fenêtre grandit : la question doit se reposer) ;
  3. une loupe vide n'est pas dans `mounted`, donc la boucle « loupe hors
     écran » ne la rendait jamais : elle tenait sa place sous le plafond de 24
     pour un trait qu'on ne regarde plus.
- `retessVisible` : même règle sur la géométrie vide.

### `src/chunkfield.ts`
- Un champ (`etendue: -1`) sur la conversion vers le repère de cellule.

---

## 3. LE ROUGE → LE VERT (banc `zoom-profond`, même fichier de banc des deux côtés)

Régime de mesure : **sous jeton**, `t3clip 00:27:03 → 01:5x`, load 1 min 2,4→5,2,
**idle 80-83 %** (au-dessus des 70 % exigés même pour les mesures de TEMPS).
Serveur dédié 5250/5251, un seul headless. Le 5173 de Reda jamais approché.
Deux exécutions indépendantes du régime armé rendent les **mêmes chiffres**.

| | ligne de base (`d3f1064`) | avec T3 |
|---|---|---|
| **total** | **70 OK · 17 KO** | **87 OK · 8 KO** |
| enveloppe STRUCTURE (l'encre existe) | 10^10 | **10^15** ✅ |
| enveloppe BORD (l'encre est à sa place) | 10^10 | **10^13** |
| `pireEtendue` publiée | 4,32e17 px | **9,61e3 px** (×4,5e13) |
| triangles tenus par les loupes au fond | 5 682 | **2** |
| le KO que le brief visait (`erreur 2,73e3 px · source etendue`) | KO | **OK — `erreur 5,72e-4 px`** |

**Les images** (**régénérées par le banc committé** — cf. § CAPTURES en fin de rapport) :

| palier | SANS clip | AVEC clip |
|---|---|---|
| 10^11 | **0/200 col · 0,0 % d'encre** | 200/200 · 50,0 % |
| 10^13 | **0/200 · 0,0 %** | 200/200 · 50,0 % |
| 10^14 | **0/200 · 0,0 %** | 200/200 · 48,5 % |
| 10^15 | **0/200 · 0,0 %** | 200/200 · 50,0 % |

Regardées, pas seulement comptées : à 10^14 le régime désarmé montre du **papier
nu** (exactement la repro de Reda) ; le régime armé montre l'encre avec un bord
droit net en travers de l'écran.

**L'attribution est faite sur le même arbre** : le régime désarmé (`?fenetre=0`)
garde la loupe ARMÉE et ne change qu'une variable. Il retombe à 10^10, comme la
ligne de base. Le gain vient donc du clip, et pas d'autre chose.

---

## 4. `M = 16`, SOURCÉE — et le plancher que la mesure a TROUVÉ

Balayage des quatre candidates, plongée à 10^13 puis pan de 20 écrans :

| M | triangles | sommets | étendue | encre | re-tess ancre | **re-tess FENÊTRE** |
|---|---|---|---|---|---|---|
| 4 | 2 | 4 | 2,4e3 px | 200/200 | 13 | **3** ← la garde travaille |
| 8 | 2 | 4 | 4,8e3 px | 200/200 | 10 | 0 |
| **16** | 2 | 4 | 9,6e3 px | 200/200 | 10 | **0** |
| 32 | 2 | 4 | 1,9e4 px | 200/200 | 10 | 0 |

**Le cas a été réécrit par sa propre mesure.** Il affirmait « aucune candidate ne
fait travailler la garde » ; le balayage a répondu **M=4 → 3 déclenchements**. La
borne est donc mesurée, et elle tombe juste sur l'arithmétique : la caméra est à
`g/2 < 1` écran de l'ancre, la vue en occupe un demi de plus, le cœur sûr retire
1 écran de chaque côté → il faut `M/2 > 2,5`, soit **M > 5**. Premier dyadique
au-dessus : 8. **16 garde un facteur 2 sur un plancher mesuré, et ne coûte
rien** (même géométrie, même nombre de re-tessellations que M=8 et M=32).

Bénéfice de bord : la garde de couverture n'est **pas du code mort** — elle crie
quand la fenêtre est trop petite. Sans ça, son zéro à M=16 ne prouverait rien.

**Le coût du pan**, en fenêtre calme : **0,0167 ms/frame** sur 60 frames de pan
au fond du zoom (budget 120 Hz = 8,33 ms), 13 re-tessellations dans la fenêtre de
mesure, **0,65 re-tess par écran**, `retessFenetre` = **0**. Aller-retour de
20 écrans : l'encre est toujours là (200/200 col, bord à −0,50 px).

---

## 5. LES DEUX RÉSERVES — NOMMÉES, MESURÉES, PAS ENFOUIES

### 5a. Le QUANTUM DE PAN décroche au-delà de 10^13 (résidu de T3)

C'est la sonde B de `docs/zoom-profond.md` : « 1 px commandé, combien de px
bougés ». Mesurée, clip armé :

| palier | quantum de pan | encre |
|---|---|---|
| 10^11 | **1,00 px** | 200/200 |
| 10^13 | **0,50 px** | 200/200 |
| 10^14 | **5,83 px** | 200/200 |
| 10^15 | **0,00 px** (figée) | 200/200 |

C'est **le même phénomène** que le KO restant du MUR (bord à +5,33 px au seul
palier 10^14) — même nombre, même cause. Reproductible au chiffre près sur deux
exécutions indépendantes.

**Ce n'est PAS l'étendue**, et c'est le point : la sonde mesure 9,61e3 px
d'étendue clippée au même instant, dont le quantum f32 vaut 5,7e-4 px — **quatre
ordres de grandeur trop petit** pour expliquer 5,8 px. Le résidu est donc **en
amont du clip**, dans la chaîne qui produit les points (S1/S2 du plan,
`docs/zoom-profond.md` § 1.3) : c'est le domaine de la **phase 2** (la hiérarchie
de référentiels, chantier de `zoom-t0`). Je n'ai pas identifié le site exact et
je ne le prétends pas : j'ai éliminé le mien.

Au banc : un cas VERT dit ce que T3 achète (la main reprend le pan jusqu'à
10^13, là où sans clip **aucun quantum n'est même mesurable** — il n'y a plus
d'encre à déplacer), et un cas **`RÉSERVE ·` à assertion inversée** enregistre le
décrochage. Le jour où la phase 2 le répare, **ce cas TOMBE et le dit**.

### 5b. Le chemin COMPOSITE n'est PAS réparé par T3

Position écrite AVANT de coder, tenue : la table composite est **rouge avant,
rouge après**, à l'identique (bord 10^-1, structure 10^-1 — le composite perd
toute l'encre dès le premier palier profond, contre 10^15 en direct). **T3 est
livrée quand même**, et « le compositeur au zoom profond » devient un chantier
nommé, avec sa table rouge au dossier comme preuve d'existence.

Ce qui est interdit et n'est pas fait : annoncer « le zoom profond est réparé »
avec une table composite rouge sous le tapis. **Le document de Reda a des
calques** : tant que 5b n'est pas traité, ce qu'il verra dépendra de son nombre
de calques.

---

## 6. LES 8 KO RESTANTS, CLASSÉS (aucun n'est une régression)

| # | cas | statut |
|---|---|---|
| 1 | `T4 · precisionEcran() est une BORNE HAUTE` (`pessimisme -3`) | **PRÉ-EXISTANT** sur `d3f1064`, chaîne identique |
| 2-3 | `MUR · le bord ... jusqu'à 10^15` (×2) | **10^10 → 10^13** ; un seul palier dehors (10^14) — réserve 5a |
| 4 | `instrument · le STAGE et l'ÉCRAN divergent` | **BONNE NOUVELLE en rouge** : le cas annonçait sa propre chute (« À RELIRE APRÈS T3 : s'il tombe, c'est que l'extract est redevenu fidèle — PAS une régression »). T3 a rendu l'extract fidèle. **Décision au lead** : c'est la doctrine du § 5b du constat n°23 qui est à revoir, pas mon code |
| 5 | `prémisse · l'instrument d'ÉCRAN VOIT le bord avant qu'on le sabote` | **PRÉ-EXISTANT**, chaîne identique |
| 6-8 | les trois du **MUR COMPOSITE** | **PRÉ-EXISTANTS**, chaînes identiques — réserve 5b |

Vérification : les chaînes de sortie des KO pré-existants sont **identiques mot
pour mot** entre `banc-base.txt` et `banc-t3-final.txt`.

**Aucun KO n'a été « réparé » en desserrant un seuil.** Les deux seuils que j'ai
touchés le sont dans l'autre sens : le compte de sites de sabotage de la
contre-preuve T1 (16 → **18**, parce que le clip ajoute un neuvième site
d'écriture de sommets et que la contre-preuve doit le saboter aussi), et le cas
de `M`, réécrit pour asserter **plus** qu'avant (la garde doit crier sous le
plancher).

---

## 7. NON-RÉGRESSION HORS ZOOM

Bancs partageant le tessellateur, joués sur les DEUX arbres :

| banc | base | T3 |
|---|---|---|
| `plans-coupe` | — | **19 OK · 0 KO** |
| `coupe-biais` | 11 OK · 1 KO | **11 OK · 1 KO** — *le même* (`108 px en trop sur 2400 = 4,5 %`, au bit) |
| `boucle-ronde` | — | **vert** |
| `brosses` | 7 OK · 1 KO | **7 OK · 1 KO** — *le même* (`ENCRE_TEMOIN absent`) |
| `clamp-zoom` | — | **12 OK · 0 KO** |

Le chemin sans fenêtre est le chemin d'avant : hors `fenOn`, chaque site
d'émission garde ses sommets, son ordre et ses triangles, et le surcoût se réduit
à des ternaires sur un booléen faux (les quatre `min`/`max` du quad ont été mis
sous `fenOn` **après** les avoir écrits inconditionnellement — c'eût été le
premier coût réel du diff sur le chemin pointeur→pixel).

---

## 8. CE QUI ME DONNERAIT TORT (et ce que j'ai laissé pour la garde adverse)

- **Le HULL, pas les plages.** Le clip ne sélectionne rien : il intersecte
  chaque primitive. Il n'y a donc pas de problème de « plages multiples »… mais
  il n'y a pas non plus de pré-filtre : la boucle d'émission parcourt les `m`
  sub-points comme avant, et n'économise que l'ÉMISSION. Le coût par
  re-tessellation reste `O(points)` — c'est ce que la conception annonçait
  (« la sortie est O(visible), le balayage reste O(trait) »), mais aucun banc
  ici ne le chiffre à `m` élevé.
- **Un trait sous loupe portant `netCut`** (morceau découpé) emprunte le clip
  polygonal au lieu du glissement le long du cercle. Les deux coïncident au
  sommet près et le clip est le plus conservateur, mais **ce cas n'est pas joué
  au banc** : `plans-coupe` est vert, il ne teste pas un morceau coupé SOUS
  loupe.
- **`videZoom` et la péremption à 0,3** : recopiée de `retessVisible`. Elle est
  raisonnée, pas mesurée — je n'ai pas de cas qui prouve qu'une loupe vidée
  revient au bon moment au dézoom.
- **La garde de couverture forcerait à `ancreX(s)`** (l'ancre courante) : si elle
  se déclenchait alors que la fenêtre est correcte, elle re-tessellerait sans
  rien changer. Mesurée à 0 pour M ≥ 8, donc jamais exercée en régime nominal ;
  sa seule exécution observée est le M=4 du balayage.

---

## 9. FICHIERS

- Patch : `scratchpad/t3-clip.patch` (sha256 ci-dessus)
- Sorties de banc : `scratchpad/banc-base.txt` (ligne de base),
  `scratchpad/banc-t3-final.txt` (final), `banc-t3.txt` / `banc-t3-b.txt` /
  `banc-t3-c.txt` / `banc-t3-d.txt` (intermédiaires, déterminisme),
  `scratchpad/banc-regress-{base,t3}.txt`
- Captures : **régénérées par le banc committé** — cf. § CAPTURES en fin de rapport
- Worktrees : `scratchpad/wt-t3clip`, `scratchpad/wt-t3clip-temoin` (à moi, à
  supprimer par moi seul)
- Jeton : pris à 00:27:03, **libéré**.

---

# ADDENDUM — REBASE SUR `dea0a6b`, ET CE QUE LE REBASE A DÉTERRÉ (2026-08-20, ~01h)

## A. LE FAIT : `dea0a6b` (T2b-1) A REVERTÉ `9a77d30`

`dea0a6b` a `d3f1064` pour parent, et son diff **supprime intégralement la moitié
`src/main.ts` du commit `9a77d30`** (les instruments du constat n°23). Compté,
pas déduit (`git show <c>:src/main.ts | grep -c`) :

| symbole | `d3f1064` | `dea0a6b` |
|---|---|---|
| `etendueEcran` | 2 | **0** |
| `loupePireEtendue` | 7 | **0** |
| `pireEtendue` | 5 | **0** |
| `erreurAncrePx` | 2 | **0** |
| `'etendue'` | 2 | **0** |

**Périmètre exact** : seul `9a77d30` est perdu. `559904d` (T2a, `fieldFor` : 19
occurrences des deux côtés) survit intact. Cause probable : les worktrees
`wt-zoom-t0-t2*` sont à **`78dfc74`**, soit AVANT `9a77d30` ; `refreshVisible` et
`precisionEcran` y ont été réécrites depuis cette base puis reposées sur
`d3f1064`.

## B. POURQUOI C'EST PIRE QU'UN COMMIT PERDU

`9a77d30` avait deux moitiés. **Celle de `src/debug.ts` survit** (T2b-1 n'y a pas
touché) : `debug.ts:63` branche toujours sur `source === 2 ? 'étendue'`. Mais sur
`dea0a6b`, `loupePireSource` ne vaut plus que 0 ou 1 (`main.ts:2743`). **La
branche « étendue » du HUD est devenue inatteignable**, et `precisionEcran()` ne
publie plus que `pireA` : le HUD de Reda est revenu à annoncer « 4,1e-5 px
(loupe) » sur un écran sans encre — le mensonge exact que `9a77d30` supprimait,
la leçon n°43 rentrée par la porte d'un rebase.

**Ça typecheck** (la branche morte est légale) et **aucun banc ne le couvrait** :
le patch de sonde n'avait jamais été JOUÉ. Rien, dans toute la chaîne, ne pouvait
l'attraper — sauf ce que le banc de T3 fait maintenant : **sur `dea0a6b` nu, il
CRASHE**, `TypeError: Cannot read properties of undefined (reading
'toExponential')` sur `p.pireEtendue`. C'est la preuve d'exécution, pas un grep.

## C. LE REBASE, EN DEUX TEMPS SÉPARÉS ET ATTRIBUÉS

| patch | base | sha256 (16) | lignes |
|---|---|---|---|
| **A** `A-restaure-9a77d30-sur-dea0a6b.patch` | `dea0a6b` | `9a88090dbd1ad204…` | 141 |
| **B** `B-combine-restaure+t3-sur-dea0a6b.patch` (A + T3) | `dea0a6b` | `4e91a0601ca7bb6e…` | 2 274 |

- **A restaure sans un conflit** (`git apply --3way`), et l'instrument retombe au
  bon endroit dans la structure PAR NŒUD de T2b-1 : `pireEtendue` déclaré avant
  les boucles `for (const nd of noeuds)`, `eRen = etendueEcran(s)` DANS le
  callback de requête, `loupePireEtendue = pireEtendue` après. La sonde mesure
  donc désormais le pire sur TOUS les nœuds — la sémantique juste d'un monde
  composé.
- **T3 s'applique ensuite proprement**, sans un conflit.
- **Chaîne déterministe vérifiée** : `A` puis `t3-clip.patch` reproduit `B` **au
  bit**. Typecheck vert à chaque étape.
- Blobs de l'arbre rebasé : `tessellate.ts` `f7ad090b` · `chunkfield.ts`
  `b4ed0d09` · `bancs/banc-zoom-profond.mjs` `66b93061` — **identiques à ceux de
  `d3f1064`** (T2b-1 n'a touché aucun de ces trois) ; `main.ts` `4e8d7652`.

## D. LES MESURES TIENNENT, À LA DÉCIMALE

Banc rejoué sur `dea0a6b + A + T3`, sous jeton (`01:13:47`), **idle 47-54 %** —
au-dessus des 35 % exigés du déterministe, **sous les 70 % du chrono** (voir la
réserve ci-dessous) :

| | `dea0a6b` nu | `dea0a6b + A + T3` |
|---|---|---|
| total | **68 OK · 16 KO** (dont un CRASH de la sonde) | **87 OK · 8 KO** |
| structure | 10^10 | **10^15** |
| bord | 10^10 | **10^13** |
| `pireEtendue` armé/désarmé | — (n'existe plus) | **9,61e3 / 4,32e17** |
| triangles au fond | 5 682 | **2** |
| quantum de pan 10^11/13/14/15 | — | **1,00 / 0,50 / 5,83 / 0,00** |
| re-tess ancre / fenêtre sur 20 écrans | — | **13 / 0** |

**Chiffre pour chiffre le même résultat que sur `d3f1064`.** Le rendu par nœud de
T2b-1 ne perturbe pas le clip.

⚠️ **Réserve de recevabilité sur le seul chiffre de TEMPS** : `0,0167 ms/frame` a
été relevé à idle 47-54 %, sous le seuil de 70 % qu'exige une mesure de temps.
Il n'est retenu que parce qu'il **coïncide exactement** avec la valeur de la
fenêtre calme (idle 80 %, run précédent) : deux fenêtres de charge très
différentes, la même valeur. Un chiffre isolé pris là n'aurait pas été recevable.

## E. CE QUI RESTE À TRANCHER PAR LE LEAD

1. **Qui restaure `9a77d30`** — moi (patch A, prêt) ou zoom-t0 dans un correctif
   à son propre commit. Je penche pour zoom-t0 : c'est sa régression, et une
   restauration cachée dans un patch T3 rend l'histoire illisible.
2. **Le même mécanisme menace les autres fronts** : tout worktree plus vieux que
   `d3f1064` reposera de même sur du travail commité entre-temps
   (`wt-boucle`/`wt-brosses` à `2506a9a`, `wt-garde-t2b4`/`wt-zoom-t0-split`/
   `wt-zoom-t0-t2base` à `559904d`). Un `--check` par SYMBOLE avant chaque commit
   coûte trois lignes et aurait attrapé celui-ci.
3. **Un banc doit garder l'instrument** indépendamment de T3 : aujourd'hui, seule
   ma section le joue.

---

# ADDENDUM 2 — REBASE SUR `8a74b0a`, ET LA SEULE LIGNE JAMAIS MESURÉE

**`t3-clip-sur-8a74b0a.patch`** — sha256
`1ca5b23d7bb064953566e9ddc91ab43a345d1aedcd0bf3430118456eb5c1cb2d`, base
`8a74b0a`, 2 158 lignes, `git apply --check` sur l'arbre nu sans décalage,
typecheck vert. Blobs : `tessellate.ts` `f7ad090b` · `chunkfield.ts` `b4ed0d09`
(**inchangés depuis `d3f1064`**) · `main.ts` `7b983ba7` · banc `734a144b`.

## La restauration a changé la signature — et c'était juste

`8a74b0a` restaure `etendueEcran(s, zoomNoeud)` au lieu de `etendueEcran(s)` :
`zoomNoeud` remplace `camera.zoom` dans le produit final. Mon hunk T3 insérait un
préambule dans cette fonction ; il est tombé, et je l'ai re-tissé :

```ts
- if (a !== undefined && a.etendue >= 0) return (a.etendue * camera.zoom) / s.drawZoom
+ if (a !== undefined && a.etendue >= 0) return (a.etendue * zoomNoeud) / s.drawZoom
```

**C'est la seule ligne du diff qui n'a jamais été mesurée sous cette forme** — les
87/8 l'ont été sur la version `camera.zoom`. Elle est néanmoins REQUISE, et la
preuve est dans `layoutStroke` sur `8a74b0a` :

```ts
if (!camera.poserVue(s.nd ?? 0)) return
const sc = camera.vueZoom / s.drawZoom
```

L'échelle écran du mesh est en zoom du NŒUD DU TRAIT. Une sonde qui multiplierait
par `camera.zoom` (= `_z × facteurRacine` dès que `camera.node !== 0`,
`camera.ts:266`) comparerait une grandeur de la RACINE à un mesh mis à l'échelle
par son NŒUD — la leçon n°50, invisible à la racine et fausse à la première
descente de caméra, que `basculer()` rend possible aujourd'hui.

## ⚠️ L'INVARIANT DONT MA LIGNE HÉRITE — nommé, pas caché

`refreshVisible` fait `for (const nd of noeuds)` → `poserVue(nd)` →
`zNd = camera.vueZoom` → `indexFor(nd).query(…)`. `layoutStroke`, lui, fait
`poserVue(s.nd ?? 0)`. **Les deux ne coïncident que si tout trait rendu par
`indexFor(nd)` porte `s.nd === nd`.** C'est l'invariant d'indexation de T2a
(« tout site qui touche un champ ou un index DIT de quel nœud il parle »), il
tient par construction, et la branche bbox de `etendueEcran` en dépend déjà
exactement de la même façon. Ma ligne n'ajoute donc pas d'hypothèse — **elle
hérite de celle-là**, et c'est le point à vérifier si l'on fait un jour naître
des traits hors racine.

---

# ADDENDUM 3 — LE PLI DU VERDICT, ET UN CAS QUE J'AI CRU BON

**Gel final : `t3-clip-sur-8a74b0a-v2.patch`** · sha256
`f63b53e862a24e9ecce8f87a6b8ea5851a57b345f739bed692895eb7a18df617` · 2 262
lignes · base `8a74b0a` · `git apply --check` sur l'arbre nu sans décalage ·
typecheck vert · check par symbole contre `8a74b0a` : 2/7/5/2/2 + HUD à 1.
Blobs : `tessellate.ts` `f7ad090b` · `chunkfield.ts` `b4ed0d09` (**inchangés**,
validés au bit par la garde) · `main.ts` `fcbb8b16` · banc `bec2d868`.
L'ancien gel (`…-8a74b0a.patch`, `adc214c0…`) est laissé avec un README PÉRIMÉ.

**Banc final : 88 OK · 8 KO + 1 instable** (`instrument farMode`, rouge sur la
ligne de base `d3f1064`, vert sur trois runs, rouge sur deux — le régime que le
constat n°23 documente comme non reproductible au palier 0 ; il bat, je ne le
compte pas comme régression et je ne le maquille pas).

## Ce que la garde adverse a démonté — de mon travail, pas du code

Elle avait posé un bloquant : `mountStroke`, 4ᵉ site qui tessèle une loupe, ne
DATE pas une géométrie vide → boucle de remise en file, une tessellation du trait
entier par frame. J'ai corrigé, ajouté le compteur `vides`, **et écrit un cas de
banc pour le prouver** — en refusant explicitement son offre de le parquer.

**Elle a saboté mon cas** (mon arbre, compteur gardé, la seule ligne `videZoom`
retirée) : **il est resté VERT, 0/0/0/0/0/0.** Il ne dénonçait rien.

La raison est dans mon propre relevé, que je n'avais pas lu comme il fallait :
`+0 vide` partout signifiait que `mountStroke` n'était **jamais** sorti sur une
géométrie vide — un trait droit traverse toujours la fenêtre, **mon scénario
n'atteignait pas l'état qu'il prétendait garder**. Elle a construit l'état
manquant (trait en **V** : bbox qui croise la vue, encre qui n'entre pas dans la
fenêtre — `actifs 1 · triangles 0 · vides 8`) et comparé les deux arbres dedans :

| | SABOTÉ | FIXE |
|---|---|---|
| vides cumulés sur la plongée (11 décades) | **8** | **8** |
| pente à pose figée (4 × 30 frames) | **0/0/0/0** | **0/0/0/0** |

**Identiques.** Le mécanisme lu est réel ; **la conséquence ne l'est pas.**

## Ce que j'en ai fait

1. **La ligne est GARDÉE** — à la porte (`mountStroke`), forme n°66, choisie
   plutôt que le drain parce que c'est le seul endroit qui voit les quatre
   appelants. Mais **son commentaire est réécrit** : il affirmait un cycle par
   frame que personne n'a mesuré. Il dit désormais l'inverse — mécanisme réel,
   conséquence non reproduite, ligne gardée par COHÉRENCE (trois sites sur
   quatre la respectaient), sonde citée. **À ne pas annoncer au commit comme un
   correctif.**
2. **Le cas est RETIRÉ**, et remplacé dans le banc par un bloc qui dit pourquoi
   il n'y est pas. Le re-viser ne l'aurait pas sauvé : sans défaut à
   discriminer, aucun cas ne peut le faire. Reste une assertion modeste et
   vraie : le compteur `vides` existe et est un nombre.
3. **La dette est nommée** : la ligne de `mountStroke` est un invariant explicite
   **sans couverture de banc**.

## LA LEÇON, et elle vaut plus que la ligne

Ce qui a démasqué mon cas n'est pas une relecture : c'est **le sabotage**. La
seule question qui distingue une garde d'une décoration est « **si je casse ce
qu'elle garde, rougit-elle ?** », et je ne l'ai pas posée à mon propre cas — je
l'ai au contraire défendu contre l'offre de le parquer, en écrivant qu'il
« prouvait au lieu d'argumenter ». Il ne prouvait rien. Un cas vert n'est une
preuve que si l'on a vu son rouge.

Corollaire mesuré : **« à l'arrêt » ne peut rien voir de cette famille** —
caméra immobile ⇒ rien n'est remis en file ⇒ pente nulle par construction. Un
protocole peut être vert par sa forme, indépendamment du code.

## Deux réserves de méthode reçues de la garde, portées ici

- **`git apply` simple échoue là où `-3` passe** (mes deux rebases n'ont passé
  qu'en `--3way`) ; un worktree fait par `cp -Rc` refuse `-3` tant qu'on n'a pas
  `git update-index --refresh`. Pour la pose : `git add -A` puis `git apply -3`.
- **Un décodeur PNG en RGBA sur du colorType 2** (ce que Playwright écrit) rend
  « 99,9 % d'encre » partout, dans tous les régimes. Mes captures passent par le
  `decoderPng` du banc, pas par une sonde maison — mais le piège est noté pour
  le prochain qui écrira un instrument de pixel.

## La réserve de recevabilité du coût TOMBE

`0,0167 ms/frame` a été rejoué par la garde **à idle 92 %** — même valeur qu'à
49 % et qu'à mes 47-54 %. Mon propre run du 02:05 était par ailleurs en fenêtre
calme (load 2,85 · idle 82,9 → 72,3 %) et donnait `0,0200 ms/frame`. **La mesure
de temps est bonne**, plus aucune réserve dessus.

## `netCut` sous loupe — toujours PARQUÉ, non joué

La garde chiffre l'écart : le disque à cheval saute le bloc `anyClamp`, donc le
glissement le long du cercle, et la divergence est la sagitta du polygone
inscrit, `r·(1−cos(π/96)) ≈ 5,4e-4·r`, seulement à la frontière dedans/à-cheval.
**Chiffré n'est pas mesuré** : `plans-coupe` ne connaît toujours pas la loupe, et
le cas reste non joué.

## Parking (demande du lead)

> **Si un site futur consomme `videZoom`, le témoin `vides` est déjà en place.**

## Vérification du delta depuis le gel validé par la garde (`adc214c0`)

| fichier | blob | nature du delta |
|---|---|---|
| `src/tessellate.ts` | `f7ad090b` | **intact** (validé au bit par la garde) |
| `src/chunkfield.ts` | `b4ed0d09` | **intact** (idem) |
| `src/main.ts` | `66c9228b` → **`fcbb8b16`** | **COMMENTAIRE SEUL** — diff hors lignes de commentaire : **vide**, 9 903 lignes de code identiques des deux côtés |
| `bancs/banc-zoom-profond.mjs` | `67edd88d` → **`bec2d868`** | cas décoratif retiré (86 → 85 `j.cas`) + bloc explicatif |

`main.ts` devait bouger : son commentaire affirmait la conséquence non mesurée.
Corriger le message de commit en laissant la phrase dans le code aurait déplacé
le problème au lieu de le retirer.

**Gel final : `t3-clip-sur-8a74b0a-v2.patch` · sha256
`f63b53e862a24e9ecce8f87a6b8ea5851a57b345f739bed692895eb7a18df617` · 2 262
lignes · base `8a74b0a`.** Banc rejoué : **88 OK · 8 KO** + l'instable `farMode`.

## `instrument farMode` — le cas instable, CHIFFRÉ (et non plus « il bat »)

Relevé combiné sur **8 exécutions portant T3** (5 miennes, 3 de la garde adverse :
arbre rebasé, arbre d'atterrissage, arbre saboté) :

| | vert | rouge |
|---|---|---|
| mes exécutions | 3 | 2 |
| exécutions de la garde | **3** | **0** |
| **total** | **6** | **2** |

**Aucune exécution de la garde ne l'a vu tomber.** Il est rouge sur la ligne de
base `d3f1064` **avant** T3, ce qui exclut la régression ; le battement est celui
que le constat n°23 documente au § 0.4 (« le régime `farMode` n'est pas
reproductible au palier 0 — 15,4 % / 19,0 % / 18,8 % d'encre sur trois
exécutions du MÊME code »). Il est donc porté comme **instable connu, avec son
dénominateur**, et non comme un KO de la tranche.

## Clôture

**Verdict de la garde adverse : `BLOQUANT: non`, définitif**, rendu sur le gel v2
(`f63b53e8…`) : sha confirmé, `apply --check` sans décalage sur `8a74b0a` nu,
blobs conformes, `tsc` vert, **`main.ts` bit-identique hors commentaires** entre
v1 et v2 — donc toutes ses mesures valent pour v2 sans rejeu. Delta au banc :
51 lignes retirées, 21 ajoutées. Six points parqués et chiffrés de son côté,
dont `netCut` sous loupe et le trait diagonal, **tous deux non joués**.
Verdict complet : `scratchpad/verdict-garde-t3clip.md`.

**T3 est livrable.**


---

# CAPTURES — où elles sont, et pourquoi c'est mieux ainsi

Les PNG produits pendant la tranche vivaient dans `bancs/sorties/` de mes
worktrees, **retirés avec eux à la clôture**. Les chemins cités plus haut sont
donc morts, et c'est corrigé ici plutôt que laissé à trouver.

**Elles ne sont pas perdues : elles sont REPRODUCTIBLES depuis le commit.** Le
banc `banc:zoom-profond` (committé en `e0fec4b`) les régénère à chaque
exécution, dans les DEUX régimes, sans rien à configurer :

```sh
npx vite --port 5250 --strictPort &            # jamais 5173 (celui de Reda)
ENCRE_URL=http://localhost:5250 npm run banc:zoom-profond
# → bancs/sorties/c23-t3-SANS-10p{11,13,14,15}.png   (section « CONTRE-PREUVE », ?fenetre=0)
# → bancs/sorties/c23-t3-AVEC-10p{11,13,14,15}.png   (section « CLIP ARMÉ »)
```

Ce que ces huit images montrent, et qui est le cœur du constat n°23 :

| palier | SANS clip | AVEC clip |
|---|---|---|
| 10^11 | papier NU · **0/200 col · 0,0 %** | 200/200 · 50,0 % |
| 10^13 | papier NU · **0,0 %** | 200/200 · 50,0 % |
| 10^14 | papier NU · **0,0 %** | 200/200 · 48,5 % |
| 10^15 | papier NU · **0,0 %** | 200/200 · 50,0 % |

Regardées à l'œil des deux côtés, par moi puis par la garde adverse. Un artefact
qu'on régénère depuis le dépôt vaut mieux qu'un fichier qu'on archive : il ne
peut pas mentir sur la version qu'il illustre.
