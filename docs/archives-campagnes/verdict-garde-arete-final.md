BLOQUANT: oui

# Garde FINALE — tranche « le plan de coupe est l'ARÊTE DU LASSO », patch `ca436d55`

Worktree `.../scratchpad/wt-gf` = `d926bcf` + `arete-v2.patch`, appliqué proprement.
**Blobs vérifiés, les trois** : `src/transverse.ts` `ee6b579a` · `src/tessellate.ts`
`b15b6f23` · `bancs/banc-plans-coupe.mjs` `0bc8465b`. Patch = 1 568 l., blob `ca436d55`.

Témoin : `d926bcf` NU (worktree `wt-gf-head`, serveur 5197) — pas un sabotage. Contrôle
posé : le témoin « `planFrontiere` neutralisé » de l'auteur et le source de `d926bcf`
rendent **0,0 px² d'écart sur les 4 × 160 lassos** — les deux témoins sont le même.
Serveur du patch : **5196**. Scripts : `.../scratchpad/gf/`.

**Le blocage tient à DEUX PHRASES, rien d'autre.** Tout le reste — la condition, le
balayage, la neutralité, et les trois points de mon verdict précédent — est fermé, et
je le dis avant de dire ce qui bloque.

---

## LE BLOQUANT — deux phrases que ce diff AJOUTE et que ce diff RÉTRACTE ailleurs

`src/transverse.ts:405-420` énumère TROIS constructions de l'invariant « les deux côtés
d'une même coupure sont tranchés par la même droite » et les déclare toutes fausses,
dont la n°3 :

> 3. « les deux frontières sont faites par la MÊME ARÊTE, donc l'identité d'arête
>    suffit » — **faux** dès qu'UN côté ne trouve AUCUNE arête […] 28,3° contre 0,95°

C'est juste, c'est ma mesure, et c'est bien reprise. Mais la construction n°3 est encore
AFFIRMÉE, telle quelle, à deux autres endroits — deux lignes que ce patch AJOUTE (`+`
dans le diff, l. 843 et 981-982) :

1. **`src/transverse.ts:441-446`**, doc de `sectionSegmentAu` :
   > « l'arête est une identité, pas une proximité, **et c'est ce qui fait que les deux
   > côtés d'une même coupure élisent LA MÊME** (cf. `RubanTransverse.dirStart`) »

   Le renvoi pointe précisément vers le paragraphe qui dit le contraire.

2. **`src/tessellate.ts:1277-1281`** :
   > « elle garantit le même invariant, et par une **identité** plutôt que par une
   > formule — **les deux côtés d'une même coupure sont bornés par la MÊME arête et la
   > transportent chacun avec sa borne d'intervalle** (`transverse.ts`, `planFrontiere`) »

   C'est le SEUL endroit où le tessellateur explique d'où vient l'invariant dont le bloc
   `netCut` fait sa raison d'être — et il envoie le lecteur à `planFrontiere`, qui ne le
   tient pas. Le mécanisme est `apparier`, à 300 lignes de là.

**Ce que ça coûte à corriger : deux phrases, zéro ligne exécutable, zéro re-mesure.**
Je le classe bloquant parce que la règle est « une phrase fausse dans le code », et
parce que c'est exactement le mode d'erreur de cette tranche : le commentaire d'une
itération survit au mécanisme qu'il décrivait. Trois revues successives ont démoli cet
invariant à cet endroit ; le quatrième texte doit être vrai partout où il est écrit.

---

## CE QUI EST FERMÉ — mes trois points de la passe précédente, rejoués

### B3 (désappariement) — FERMÉ, et mieux que la base

- **Le cas que j'avais nommé** (arc `Rc = 1500` sur 300 px, r = 20, bande à 63°) :
  ce diff **sin 0,0000 / 0,0000** · `d926bcf` **0,0166 / 0,0166** (0,95°). La tranche est
  désormais MEILLEURE que la base là où elle était pire de 28,3°.
- **Mon balayage de 338 configurations** rejoué : **4 violations restantes contre 20**, et
  les quatre sont la famille `Rc = 200 / pente 1 / r = 60` où **le témoin viole autant**
  (71,3° des deux côtés, régime « le trait s'échappe par le flanc », antérieur à la
  tranche). Sur la sortie de cette famille l'arête est même strictement meilleure
  (91,5°/91,5° contre 91,5°/34,5° au témoin). Aucune régression.
- **Mon instrument t9**, garde stricte 3 rubans / 2 coupures : **0,00° contre 0,00°** au
  témoin, aux deux rayons (132 cas à r = 20, 41 à r = 60).
- **La couverture au-delà de 3 rubans**, que ni le cas 17 ni mon instrument ne mesurent :
  j'ai posé une sonde sur `apparier` et tracé **1 226 appariements RÉELS** sur 4
  configurations (graines 7 et 31 × r = 20 et 60), dont **91 et 103 lassos à PLUS de 3
  rubans**. Écart entre les deux côtés : **0,000° partout**, histogramme `{"0°": 1226}`.
  L'invariant tient structurellement, pas seulement sur la tranche de prémisse du banc.

⚠️ Correction de ma part, pour ne pas laisser traîner un faux : un premier passage avec
mon appariement PAR L'ORDRE relevait 11,7-13,8° sur les découpages à plus de 3 rubans.
C'était **mon artefact** — au-delà de 3 rubans, « rubans[k].dirEnd / rubans[k+1].dirStart »
n'apparie plus les deux côtés d'une même coupure. La sonde sur `apparier` le tranche : 0°.

### B3bis (encre détruite) — FERMÉ

t9 rejoué sur le patch final, contre `d926bcf`, graine 7 (celle de l'auteur) :

| | Δ encre détruite, 160 lassos | pires | meilleurs | débord hors lasso |
|---|---|---|---|---|
| r = 20 | **−3,2 px²** | 23 | 30 | **−8,2 %** |
| r = 60 | **+1,3 px²** | 0 | 0 | −0,0 % |

Le commentaire de `RECOUVREMENT_MARGE` annonce `−3` et `1` : **exact à l'unité**.
Pour mémoire, sans condition : **+3 482 px² à r = 60**. La destruction est fermée à 99,96 %.

### B1 (le bord qui LONGE la largeur) — FERMÉ

Ma géométrie T2 rejouée sur le patch final :

| a° | plan élu | MANQUE arête | MANQUE témoin | 1re passe |
|---|---|---|---|---|
| 0,5 | **0,0°** (repli) | **9,2** | 9,2 | 900,1 contre 9,2 |
| 2 | 0,0° | 8,9 | 8,9 | 592,3 contre 8,9 |
| 10 | 0,0° | 47,4 | 47,4 | 556,9 contre 47,4 |
| 20 | 0,0° | 102,0 | 102,0 | 485,6 contre 102,0 |

Identique au témoin au px² à tous les angles. La condition subsume bien `PLAN_COS_MIN`,
et le cas 18 la garde (7,0 contre 7,0).

### Mes deux phrases fausses précédentes — CORRIGÉES, et la correction se nomme
- cas 15, « CE CAS EST LE SEUL QUI TOMBE » → réécrit, et le texte cite l'erreur et le
  `15 OK · 2 KO` de la revue.
- cas 16, « ~7,6° » → devenu « 7,9° à l'entrée et 12,7° à la sortie », mes chiffres.

---

## 1. LA CONDITION — les deux longueurs sont LUES. Le trou est dans le BANC, pas dans le code.

`rayon` = `baked[i*3+2]`, `pas` = `Math.hypot(cx − pcx, cy − pcy)`, tous deux capturés au
point courant et passés à `apparier` (`transverse.ts:1209` et `:1242`). Aucune constante
déguisée : la lecture est directe.

Sabotages joués sur MON arbre, `banc:plans-coupe` à chaque fois :

| sabotage | résultat |
|---|---|
| **Q** — rayon figé à **20** | **cas 17 tombe** (18 OK · 1 KO) |
| **Q60** — rayon figé à **60** | **cas 15 tombe** (18 OK · 1 KO) |
| **R** — pas figé à **8,3** | **rien ne tombe** (19 OK) |
| **R2** — pas figé à **20** | **cas 17 tombe** (18 OK · 1 KO) |

**Le pas EST gardé** — R2 le prouve. R ne tombe pas pour une raison qui n'a rien de
« voulu » : **toutes les géométries du banc ont un pas de 8,3 px** (`PAS = 8.3` du banc,
et le trait de mon générateur repris par le cas 17). Substituer 8,3 à `f.pas` est un
NO-OP sur chaque cas. Le §5 de la partie VI classe R en « rien — ET C'EST VOULU : le
facteur multiplie le pas lu, il ne le remplace pas » : le garde-fou invoqué est vrai
(le facteur MULTIPLIE, code vérifié) mais il n'explique pas la non-chute, et il fait
passer un **trou de banc** pour une propriété. C'est du rapport, pas du code. **[PARQUÉ]**
— un cas à pas variable (un tracé dense, ou un trait à deux régimes de pas) le fermerait ;
la réserve §6.1 de la partie V le dit d'ailleurs correctement pour Q.

## 2. LE BALAYAGE DE `f` — la prose du commentaire est VRAIE sur ce build

**Géométrie pure**, mon instrument, graine 7, 160 lassos, les deux rayons :

| f | Δ r = 20 (mesuré / annoncé) | Δ r = 60 (mesuré / annoncé) |
|---|---|---|
| **1,0** | **−3,2** / −3 | **+1,3** / 1 |
| **1,9** | **−5,8** / −6 | **+22,1** / 22 |
| **2,2** | **+10,0** / 10 | **+157,6** / 158 |

**Au navigateur** (`reda-geo.mjs`, `DY=-150`, sur 5196, témoin d'instrument vérifié
d'abord : la géométrie du banc rend 4,50 %, = `coupe-biais` cas 1) :

| f | débord de la capture de Reda | annoncé |
|---|---|---|
| **1,0** | **9,87 %** (821 px sur 8 321) — plans à −42,0° = la tangente | refusée (9,87 %) |
| **1,9** | **5,42 %** (451 px) | partielle — 5,42 % |
| **2,2** | **3,08 %** (256 px) | acceptée — 3,08 % |

**Exact au centième, aux six points.** Les deux bords (haut 1,9, bas 2,2) sont donc
mesurés là où ils sont annoncés, et **la bande est bien vide**.

« Refusée au navigateur, acceptée en géométrie pure » (cas 15 et partie VI §2), rejoué :
en géométrie pure la reconstruction bascule **partiellement à f = 1,4** (deux plans sur
quatre à −21,0°) et **entièrement à f = 1,5** (les quatre) ; au navigateur elle reste
refusée jusqu'à 2,2. **Vrai, et c'est la meilleure ligne du rapport.**

La prédiction écrite dans `faisable` (« à angles constants, la destruction suit le
RAYON ») : condition retirée, seul `r` variant — **+34,1 / +627,1 / +3 481,8 px²** pour
r = 20 / 30 / 60, contre « +34 / +627 / +3 482 » annoncés. **Exact à l'unité.**

## 3. `t9` sur le patch final — voir B3bis ci-dessus. **[PARQUÉ]** sur la borne annoncée

« Δ ≤ ±3 px² aux deux rayons » est vrai **à la graine 7**. À la graine 31, même
générateur, même instrument : **−16,2 px² (r = 20) et +19,6 px² (r = 60)**, un seul cas
pire à **+24,1 px²**. La conclusion (« rien n'est détruit ») tient largement — 24 px² sur
un parent de 83 181 px², contre 3 482 px² sans condition — mais **la borne « ±3 » est
une propriété de la graine, pas de la tranche**, et le commentaire ne le dit pas.

## 4. NEUTRALITÉ — RAS

- `src/tessellate.ts` privé de ses commentaires est **IDENTIQUE à `d926bcf`** (vérifié
  mécaniquement ici) · `src/main.ts` non touché.
- **Chemin LONGITUDINAL** : `coupe-biais` cas 3 = **0 px en trop · 0 px manquant**.
- `banc:cout-lasso` : `selectByLasso` **62,9 ms** (borne 100) · plus longue tâche
  **72 ms** (borne 120) — mieux que les 67,5 / 74 annoncés, machine au repos.
- `banc:cout-lame` **11 OK · 0 KO** · `banc:t3` **11/0** · `banc:gomme-ordre` **5/0** ·
  `banc:plans-coupe` **19 OK · 0 KO · 2 CP** · `banc:coupe-biais` **11 OK · 1 KO**
  (cas 1 **4,50 %**, cas 6 −1,34 pt) · `npm run build` **VERT**.
- Toute la table du §4 de la partie VI se reproduit.

## 5. LA SOMME DES QUATRE ITÉRATIONS — un seul point rouvert, et c'est le bloquant

Aucun point de comportement de mes verdicts n'est resté ouvert ni rouvert : B3, B3bis et
B1 sont fermés et **mesurés meilleurs que la base**, et les deux phrases fausses que
j'avais nommées sont corrigées nommément.

**Ce que les quatre itérations ont laissé derrière elles est exactement du TEXTE** :
`sectionSegmentAu` et `tessellate.ts` décrivent encore le mécanisme de l'itération 1
(l'identité d'arête), remplacé à l'itération 2 par `apparier`. C'est la régression
croisée que vous cherchiez, et elle est entièrement documentaire.

---

## [PARQUÉ] — une ligne, avec chiffre

1. Sabotage **R** : ne tombe pas parce que **toutes** les géométries du banc ont `PAS = 8,3` ;
   **R2 (pas = 20) fait tomber le cas 17**. Trou de banc, pas propriété — le rapport le
   classe « voulu ».
2. « ±3 px² aux deux rayons » : **−16,2 / +19,6** à la graine 31, pire cas **+24,1 px²**.
3. Quatre violations résiduelles de mon balayage B3 (`Rc = 200 / pente 1 / r = 60`),
   **71,3° des deux côtés** — à égalité avec le témoin, antérieures à la tranche.
4. Le cas 17 n'asserte que les découpages à **3 rubans** : **41 lassos sur 156** à r = 60,
   soit **26 % du balayage**. La sonde dit 0,000° sur les 74 % restants ; le banc, lui, ne
   les regarde pas.
5. Les deux chiffres de sabotage cités dans `apparier` (**59,1°** pour « sens opposé »,
   **17,9°** pour la portée) ne se reproduisent pas sur mes 640 lassos : je mesure
   **16,9° contre 11,7°** et **aucun écart**. Ce sont des mesures sur une géométrie que le
   commentaire ne nomme pas — donc invérifiables, pas fausses.
6. Sabotages **E** (`segJs`/`segTs`), **O** (bissectrice inconditionnelle) et **K**
   (fusion, à `f = 1`) : non attrapés par le banc — l'auteur les déclare tous les trois.
7. Le repli de la bissection touche **15,3 %** des frontières — antérieur au diff, et
   c'est lui que `apparier` rebouche.
8. `bancs/banc-coupe-biais.mjs` cas 6 cite toujours « HEAD `1a979f4` », un commit qui
   n'est pas la base de la tranche. Antérieur, hors patch.
9. **La coupe franche de la capture de Reda ne gagne rien** : 9,87 %, la valeur d'avant
   la tranche. Ce n'est pas un défaut, c'est l'arbitrage que l'auteur remonte, et il est
   chiffré (il manque un facteur 2,2, et la bande est vide).

---

## POUR LEVER LE BLOCAGE

Réécrire deux phrases pour qu'elles disent ce que le code fait :
- `src/transverse.ts:441-446` — `ivJ` porte l'arête de chaque borne ; ce qui rend LA MÊME
  droite aux deux côtés est `apparier`, pas l'identité d'arête (renvoyer là).
- `src/tessellate.ts:1277-1281` — la direction fournie est la normale de l'arête **quand
  la condition de faisabilité l'accorde**, sinon la tangente ; l'invariant vient de
  `apparier` dans `transverse.ts`, pas de `planFrontiere`.

Aucune re-mesure n'est nécessaire après : zéro ligne exécutable touchée. Une fois ces
deux phrases justes, **je n'ai rien d'autre contre ce patch**.
