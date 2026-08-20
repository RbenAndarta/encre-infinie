BLOQUANT: non

# Garde 4 — les quatre bloquants de `fb35589`

> ## ⚠️ RÉVISION DU §1c — JE ME SUIS TROMPÉ, ET DANS LES DEUX SENS
>
> Sur relance du lead (« attaque la courbure »), j'ai remplacé mon instrument par
> deux oracles qui ne peuvent pas mentir. Résultat :
>
> · **RETRAIT.** Mon constat « la laisse 2 rabote la pointe ronde d'un morceau
>   court, 238 px² » est **FAUX comme défaut**. Je mesurais un delta PAR MORCEAU
>   contre un rendu à la laisse 1 — ce qui dit OÙ l'encre part, jamais si elle
>   était légitime. Passé à la métrique de Reda (« le morceau déplacé porte-t-il
>   l'encre que le lasso enfermait ? »), sur la géométrie EXACTE de mon constat :
>   le MANQUE **baisse** (3,0 → 1,8 px²) et le DÉBORD **s'effondre** (538 → 299).
>   L'encre que la laisse 2 retire là était du débord. Le correctif a raison.
>
> · **AJOUT, et c'est la réponse à ta question (b).** Le régime qui fait perdre
>   de l'encre existe, mais **ce n'est pas la courbure : c'est la RECOUPE.** Voir
>   le nouveau §1d. Attribué à 100 % par témoin, chiffré, comparé à la base :
>   **+0,4 à +0,5 % d'encre détruite** contre `0f9168f`. Petit, réel, non couvert
>   par un banc.
>
> Le §1a (réfutation du loquet) et le §1b (plateau) sont confirmés et ÉLARGIS.
> Le verdict ne change pas : **non bloquant**.

Base `0f9168f` + le diff, appliqués dans deux copies isolées (`scratchpad/g4`,
`scratchpad/g5`). L'arbre de Reda n'a jamais été touché. `tsc --noEmit` : vert.

**⚠️ Le patch a été RÉÉCRIT sous moi à 15:45.** J'ai audité la version de 15:23
(désormais `bloquants-v2.patch`). J'ai appliqué la nouvelle dans une seconde
copie et comparé fichier par fichier : **`src/main.ts`, `src/tessellate.ts`,
`src/transverse.ts`, `bancs/banc-plans-coupe.mjs` et `package.json` sont
IDENTIQUES**. Seul `banc-coupe-biais.mjs` a changé — l'ancien cas 8 est scindé en
8 et 9. Tout ce qui suit sur `src/` vaut donc verbatim pour le patch courant, et
les constats sur les bancs sont réévalués sur la NOUVELLE version (§5).

Rien de bloquant. Les quatre correctifs font ce qu'ils annoncent, et je l'ai
vérifié en jouant les défauts plutôt qu'en les lisant (5 sabotages, dont 3 dans
le navigateur, plus un témoin d'attribution). Ce qui suit est une liste de
RÉSIDUS mesurés. Un seul est une régression sur `0f9168f`, chiffrée à **+0,4 à
+0,5 % d'encre détruite sur une recoupe serrée** (§1d), contre un gain de débord
de 40 % sur le cas nominal — le solde est largement positif.

---

## 1. La fenêtre `arc < 2 r` — la réfutation tient, le plateau est réel, et le 2 coûte un demi-point à la recoupe

### 1a. Le loquet `h >= r` est bien faux dans les DEUX sens — vérifié

- **Il ferme au sub-point 0.** `h(0)` vaut exactement `eps` (le plan est reculé
  de `eps` depuis `subX[0]`, donc `h(0) = eps` au bit) = 0,70 ; `r(0)` = 0,51 sur
  le ruban transverse du banc, qui naît en pointe. Le loquet fermerait avant
  d'avoir rien tranché. `CP1` le joue.
- **Il ne ferme jamais sur le coude.** Relevé sur la ligne centrale rendue par
  `centerlineFor` : sur le coude du banc, `h = x + 0,7` plafonne à **5,70** pour
  `r = 20` ; sur un crochet de rayon de courbure 4, `h` culmine à **8,7** sur
  toute la longueur du morceau. Le loquet ne se déclenche jamais.

La réfutation de l'auteur est exacte. Le pivot du diff tient.

### 1b. Le plateau est RÉEL, et bien plus large qu'une géométrie

Balayé sur trois axes que le banc ne touche pas — rayon, angle de coupe,
`radiusScale` (Thickness Lock) :

| r  | pente 40 | 20 | 10 | 6 | 4 | 3 |
|----|----|----|----|----|----|----|
| 5  | 1,3 | 1,4 | 1,5 | 1,1 | 1,2 | 1,3 |
| 20 | 1,4 | 1,5 | 1,5 | 1,5 | 1,2 | 1,3 |
| 60 | 1,4 | 1,5 | 1,5 | 1,5 | 1,5 | 1,3 |

(laisse minimale pour atteindre 99 % du plateau ; le plateau reste plat jusqu'à
la laisse 100 dans les 18 cas). **Jamais plus de 1,5.** Le 2 a donc une marge
d'un demi-rayon sur le côté « plan inerte ».

**Thickness Lock / zoom profond ne casse pas ce côté-là** — je l'ai cherché,
c'était mon hypothèse la plus sérieuse (l'arc est en px de dessin, `r` porte
`radiusScale`, donc `arc/r` dérive avec le zoom). Mesuré sur le MÊME ruban :

| radiusScale | 0,125 | 0,25 | 0,5 | 1 | 2 | 4 |
|---|---|---|---|---|---|---|
| retiré à L=2 | 0 | 0 | 0,3 | 310,3 | 1977 | 6377 |
| plateau (L=100) | 0 | 0 | 6,3 | 310,3 | 1977 | 6377 |

À `rs ≤ 0,5` c'est le PLATEAU qui s'effondre, pas la fenêtre qui se ferme : la
géométrie n'a plus rien à trancher. Manque résiduel 6 px² à un rayon apparent de
10 — invisible. Rien à signaler de ce côté.

### 1c. RETRACTÉ — ce que je prenais pour un vol était du débord

Mon instrument comparait un morceau rendu à la laisse 2 au MÊME morceau rendu à
la laisse 1, et localisait les pixels partis. Il répond à « où ? », jamais à
« cette encre lui appartenait-elle ? ». Deux oracles corrects, sur la géométrie
EXACTE de mon constat (bande oblique près du bout rond, `r = 20`, morceau pris
d'arc/r ≈ 1) :

**Oracle 1 — la métrique de Reda (on découpe pour DÉPLACER).** L'encre que le
lasso enfermait, contre celle que le morceau porte :

| bande | pente | arc/r | enfermé | MANQUE L=1 | MANQUE L=2 | DÉBORD L=1 | DÉBORD L=2 |
|---|---|---|---|---|---|---|---|
| 470 | 6 | 1,82 | 1 391 | 8,5 | **7,8** | 441,3 | **261,0** |
| 480 | 6 | 1,25 | 991 | 12,5 | **12,0** | 319,5 | **211,3** |
| 488 | 6 | 1,02 | 672 | 3,0 | **1,8** | 538,0 | **298,8** |
| 488 | 3 | 1,09 | 676 | 6,0 | **5,3** | 539,3 | **383,8** |

Le MANQUE **baisse** et le DÉBORD tombe de 40 %. Les 238 px² que je pointais
étaient de l'encre HORS du lasso.

**Oracle 2 — découper ne détruit pas d'encre** (réunion des rubans contre le
parent), 54 configurations : bande de 50 % à 96 % du tracé, parents droit et
courbes `Rc/r = 10` et `2`, rayons 8 / 20 / 60, pentes 6 et 3, morceaux jusqu'à
`arc/r = 0,50`. **`MANQUE(L=1) == MANQUE(L=2)` dans les 54 lignes**, et une ligne
où la laisse longue détruit MOINS (58,3 → 57,0).

Le coude synthétique du banc et ma mesure partageaient le même défaut d'oracle :
un morceau isolé, sans voisin qui fournisse l'encre, sans lasso qui dise ce
qu'il devait porter.

### 1d. LE RÉGIME QUI PERD VRAIMENT DE L'ENCRE : la RECOUPE, pas la courbure

C'est la réponse à ta question (b), et elle n'est pas celle qu'on attendait. La
courbure ne rouvre rien — 40 configurations de parent courbe, `MANQUE(1)` et
`MANQUE(2)` identiques partout. Ce qui rouvre, c'est le seul régime où **un plan
FOURNI n'a plus de frontière vivante derrière lui** : le plan HÉRITÉ d'un bout
extrême, sur un enfant que la recoupe vient de raccourcir.

Oracle 2 (encre détruite), recoupe serrée d'un ruban déjà tranché :

| parent | r | écart | enfants | arc/r mini | MANQUE L=1 | MANQUE L=2 | encre du parent |
|---|---|---|---|---|---|---|---|
| droit | 8 | 1,5 r | 4 | 0,70 | 11,8 | **32,8** | 359 (+5,8 %) |
| droit | 20 | 1,0 r | 4 | 0,70 | 218,8 | **262,3** | 2 250 (+1,9 %) |
| droit | 20 | 1,5 r | 4 | 0,70 | 102,3 | **234,3** | 2 250 (+5,9 %) |
| droit | 20 | 2,5 r | 2 | 2,19 | 118,5 | **215,5** | 2 250 (+4,3 %) |
| droit | 60 | 1,5 r | 4 | 0,70 | 890,5 | **2 305,0** | 20 500 (+6,9 %) |

**Attribution, par témoin plutôt que par raisonnement** : les MÊMES enfants, nés
SANS plan hérité (donc à plans DEVINÉS, donc à `arc < r`), ne bougent pas d'un
pixel entre les deux laisses —

```
r=20 écart 1,5 r : HÉRITÉ 102,3 → 234,3   TÉMOIN 102,3 → 102,3
r=60 écart 1,5 r : HÉRITÉ 890,5 → 2305,0  TÉMOIN 890,5 → 890,5
```

— et l'encre perdue siège à **0,94 à 1,54 r du bout HÉRITÉ**, c'est-à-dire
exactement dans la bande que l'ancienne règle `arc < r` fermait et que la
nouvelle ouvre. La cause est donc le couple (plan hérité) × (laisse 2), et rien
d'autre. Le coût croît en r², c'est-à-dire à fraction constante du morceau.

**Est-ce une régression ?** Un peu. Contre le pipeline COMPLET de `0f9168f` (son
transverse ET son tessellateur, qui posait déjà un plan fourni avec la fenêtre
`avance`) :

| r | écart | encre du parent | BASE `0f9168f` | DIFF | écart |
|---|---|---|---|---|---|
| 20 | 1,0 r | 2 057 | 110,0 | 118,5 | **+0,4 %** |
| 20 | 1,5 r | 2 057 | 66,0 | 73,5 | **+0,4 %** |
| 20 | 2,5 r | 2 057 | 47,3 | 46,8 | inchangé |
| 60 | 1,0 r | 18 521 | 913,0 | 1 003,3 | **+0,5 %** |
| 60 | 1,5 r | 18 521 | 512,5 | 602,3 | **+0,5 %** |
| 60 | 2,5 r | 18 521 | 413,0 | 411,5 | inchangé |

Un demi-point d'encre détruite en plus, sur une recoupe serrée d'un trait épais
DROIT, contre un gain de débord de 40 % sur le cas nominal. Le solde est
largement positif — **non bloquant**. Mais c'est le seul endroit où la moitié
« B4 » du diff (propager le plan du parent) et sa moitié « fenêtre » (la laisse
2) se combinent pour DÉTRUIRE, et **aucun banc ne le voit** : `banc-plans-coupe`
cas 2 mesure un coude SYNTHÉTIQUE isolé (donc un delta par morceau, l'oracle qui
m'a trompé), et `coupe-biais` cas 7 vérifie des VALEURS de plan, jamais de
l'encre. Le filet juste tient en une phrase : *une recoupe ne détruit pas plus
d'encre que ne le ferait la règle `arc < r`*.

### 1e. « Un seuil qui ÉLIT n'est pas un seuil qui BORNE » — le critère tient, mais il s'arrête plus tôt qu'on ne le lui fait dire

J'ai lu `PLAN_COS_MIN` dans `marche2-arete-lasso.patch`. Le critère est **juste**,
pour trois raisons dont une que l'auteur ne revendique pas :

1. `PLAN_COS_MIN` **choisit un objet géométrique** (l'arête du lasso, ou la
   tangente du parent). Son erreur remplace un plan par un autre, et l'écart
   d'azimut qui en résulte n'est borné par rien — c'est l'angle entre les deux
   candidats. `PLAN_LAISSE` ne peut pas TOURNER un plan : son erreur ne déplace
   que la limite d'action d'un plan par ailleurs correct. Les pires cas ne sont
   pas de la même famille, et c'est la bonne raison de ne pas les traiter pareil.
2. `PLAN_LAISSE` a un **plateau MESURÉ** (1,5 → 100 sur 18 configurations, §1b).
   Un seuil qui élit n'a pas de plateau par construction : toute valeur fait
   basculer une branche pour un cas. C'est l'argument le plus fort du dossier, et
   il est vrai.
3. Argument non revendiqué et pourtant décisif : le pire cas de la laisse est
   **borné par l'encre du morceau** ; celui d'un seuil qui élit ne l'est pas.

Là où je ne suivrais pas : **« borner » ne veut pas dire « inoffensif »**, et deux
formulations du dossier vont trop loin.

- *« au-delà, c'est le test `h < r` déjà présent qui décide »* est vrai et
  rassurant à tort. `h < r` n'est pas un arbitre indépendant : c'est
  précisément le test dont le mode de défaillance connu — `h` sature quand le
  morceau revient longer le plan — a coûté les 443 px puis les 210 px. La fenêtre
  est la SEULE chose qui le retienne. Élargir la fenêtre, c'est rendre du terrain
  à ce test-là, et le §1d en donne le prix : 0,4 à 0,5 % d'encre détruite.
- La laisse est **elle aussi discontinue** : franchir `arc = L·r` fait basculer un
  sub-point d'un coup, donc retire un segment circulaire entier. Mesuré sur une
  géométrie fixe : 0 → 209,5 px² entre deux valeurs voisines. « Borner » n'achète
  pas la continuité.
- Enfin le plateau n'est établi que sur **une** des deux exigences opposées.
  Côté « la fenêtre doit s'ouvrir », il est large et robuste (§1b). Côté « elle
  doit se refermer », il n'y a pas de plateau : la réponse dépend du morceau, et
  le §1d montre qu'elle change entre 1 et 2.

Ironie utile au dossier : la justification de `PLAN_COS_MIN` décrit **le même
mécanisme** que le §1d (« le plan mordrait le long de l'axe… la fenêtre ne se
refermerait jamais… on borne la morsure à `2 r` »). Les deux seuils bornent la
même morsure par deux bouts. Ce n'est pas un argument pour ressusciter la
marche 2 — c'est une raison de ne pas présenter `PLAN_LAISSE` comme d'une autre
nature que le problème qu'il borne.

## 2. B1 — le filet de structure et la jacobienne

**Le filet est là et il est sûr.** Vérifié plutôt que cru :

- `snapshotGeom` (main.ts:9458) pose TOUJOURS la brosse quand des plans existent
  → le `else if` est inatteignable depuis l'undo ;
- les quatre producteurs de `StrokeGeom` qui atteignent `setStrokeGeometry`
  (`snapshotGeom`, `applyXformToStroke`, `appliquerDistort`, la simplification)
  posent tous la brosse dans ce cas. Aucun producteur légitime ne l'active.

**La jacobienne est juste, miroir compris.** Transport `J·d` comparé à la
différence finie de `appliquerH` sur quatre homographies, dont deux qui
RETOURNENT l'orientation : **pire écart 2,0 × 10⁻⁷ °**. Le signe tient sous
miroir parce que `facteurLocal` rend `√|det|`, donc toujours positif, donc
`newDrawZoom` garde son signe et le repère local reste une homothétie POSITIVE —
l'hypothèse que le commentaire de `brosseDistordue` énonce est vraie par
construction, pas par chance.

### 2a. La classe n'est pas tout à fait fermée — un second écrivain sans filet

`applyTransformOp`, branche GLISSEMENT (main.ts:9980) :

```ts
if (geom.brush !== undefined) s.brush = geom.brush
```

Pas de `else`. C'est le jumeau en place de la ligne que le diff vient de doter
d'un filet, et il écrit les mêmes champs. Sûr aujourd'hui (le seul producteur qui
y passe est `applyXformToStroke`, qui pose toujours la brosse), mais c'est
exactement la structure qui a produit B1 : *le jumeau connu corrigé, l'autre
non*. Un futur producteur qui omet la brosse y garderait des plans PÉRIMÉS —
l'amputation silencieuse — là où l'autre branche ne coûterait qu'un bout rond.
Deux lignes, ou un seul écrivain pour les deux.

### 2b. La réserve consignée vaut beaucoup plus que « cisaillement » — chiffres

Le tessellateur se sert de la direction comme d'une **normale de plan**
(`cutSnx = dx / L`, tessellate.ts:1103), qui se transporte en `J⁻ᵀ·d`. Écart
entre ce que le diff pose (`J·d`) et ce que la coupe demande :

| déformation | pire écart d'azimut |
|---|---|
| le distort DU BANC (coin nw tiré de 46,28) | **35,45°** |
| coin nw tiré de 100,60 | **90,00°** |
| perspective à deux coins | 27,50° |
| rotation pure de 30° (témoin) | 0,00° |

Et chez le jumeau, une échelle NON UNIFORME ordinaire (sx=2, sy=1, poignée de
côté) désoriente un plan à 45° de **36,9°**.

La décision de ne pas y toucher dans ce diff est défendable — la convention est
celle du jumeau, et la classe préexiste. Mais la réserve est écrite comme un
résidu numérique, et c'est l'ordre de grandeur du défaut que le diff corrige
(−14,5 % d'aire pour un plan désorienté). Elle devrait porter ces chiffres.

---

## 3. B4 — le bout extrême : la condition est juste, sur toute la liste

Passée au crible sur les six cas demandés :

- **morceau unique / aucune coupure** : `clipBakedByPoly` et `cutBakedByLine` ne
  remettent jamais `dirStart` à `undefined` s'il n'y a pas de transition, et le
  push final porte toujours `dirEnd` → le morceau reçoit les DEUX plans du
  parent. `intervallesVersRuns` : un seul push, `debut = 0` et `dernier = true` →
  les deux. ✓
- **déjà coupé aux DEUX bouts** : lire `dernier` et non `capEnd` est exactement
  juste, et le navigateur le prouve — parent id 3, `dS=[1,0] dE=[1,0]`,
  `capS=capE=false` → l'enfant 5 reçoit `dS`, l'enfant 6 `dE`, aucun autre. ✓
- **un tronçon tardif ne peut pas se faire passer pour le premier** :
  `intervallesVersRuns` filtre les coupes par `t > eps && t < total − eps`
  (main.ts:7214), donc après la première coupe `debut > eps` toujours. Le test
  `debut <= eps` est EXACT, pas approché. ✓
- **tronçon trop court jeté** : `capStart` et `dirStart` sont remis à zéro
  inconditionnellement après chaque transition, donc un premier tronçon jeté ne
  lègue pas le plan du parent au second. ✓
- **Ciseaux** : deux morceaux, `dirStart` au premier, `dirEnd` au second. ✓
- **lame** : `cutBakedByLine`, même schéma. ✓
- **gomme** : aucun producteur de `SplitPiece` propre — elle repasse par le même
  chemin lasso/clip, donc par `s.brush`. ✓
- `splitStroke` (main.ts:3903) EFFACE bien les plans du parent quand le morceau
  n'en porte pas : le garde `plans` force la branche explicite. ✓

**Un seul écart, hors production** : la sonde `__encre.split` (main.ts:18091)
hérite des caps du parent mais PAS de ses plans. Depuis ce diff elle ne fait plus
ce que font les quatre découpeurs ; un banc qui passe par elle certifierait des
bouts ronds là où la production garde un plan. Elle n'est pas inerte (elle pousse
un pas d'historique et persiste). Deux lignes, ou une phrase qui le dit.

---

## 4. État périmé et chemin chaud — propre, et strictement moins cher qu'avant

- Aucune occurrence résiduelle de `avanceS` / `avanceE` / `avanceETotal` /
  `needAvance` dans `src/` ni `bancs/` (seulement de la prose). `tsc` vert.
- Le trait EN COURS paie **moins** que sur la base : le bloc `needAvance` a
  disparu, les deux comparaisons restent court-circuitées sur `cutSOn`/`cutEOn`,
  et `PLAN_LAISSE` est une constante de module.
- Vérifié au bit plutôt qu'affirmé — 25 tracés pseudo-aléatoires × 7 régimes,
  base `0f9168f` contre le diff, positions ET indices :

```
trait ORDINAIRE (les deux bouts ronds)         : IDENTIQUE AU BIT
trait ordinaire, épaisseur verrouillée         : IDENTIQUE AU BIT
trait ordinaire, encre TRANSLUCIDE             : IDENTIQUE AU BIT
embout PLAT (surligneur)                       : IDENTIQUE AU BIT
morceau à plans DEVINÉS (coupe longitudinale)  : IDENTIQUE AU BIT
morceau à plan deviné d'un seul côté           : IDENTIQUE AU BIT
```

La promesse « un plan DEVINÉ garde `arc < r` AU BIT » est donc mesurée.

Rien du reste de ma charte n'est touché : aucun hachage, aucun clonage, aucune
reconstruction de scène, aucun React/DOM, aucun `await` dans un handler, aucune
persistance synchrone, aucun écouteur modifié. `__encre.poignees` est une lambda
de debug évaluée à l'appel.

---

## 5. Les bancs — ce qu'ils prouvent, et les trois endroits où le titre dépasse

**`banc-plans-coupe.mjs` : vert, et il mord.** Sabotage joué : supprimer la
lecture de `planTrait0`/`planTraitN` (le défaut B3) → cas 3 **ROUGE à 68,9°**,
exactement la signature annoncée. Les ensembles vides sont gardés (`herites.length
=== 0` → prémisse fausse), les cas 1 et 2 assertent en px² absolus, pas en ratio.

**`banc-coupe-biais` cas 7 : réécrit correctement, et il rougit des DEUX côtés.**
Les deux sabotages joués dans le navigateur :

- plans extrêmes JETÉS (`clipBakedByPoly`) → `0 morceau(x) portent un dS,
  attendu 1` — ROUGE ;
- plans du parent RECOPIÉS sur tout le monde (`splitStroke`) → `2 morceau(x)
  portent un dS, attendu 1` — ROUGE.

### Les trois résidus de banc (n°109)

1. **`banc-plans-coupe` cas 2 mesure la bonne grandeur sur le mauvais objet.**
   Son coude est SYNTHÉTIQUE et ISOLÉ : pas de voisin qui fournisse l'encre, pas
   de lasso qui dise ce que le morceau devait porter. Il compte donc ce qu'un
   morceau PERD, jamais ce que le document perd — c'est exactement l'oracle qui
   m'a fait publier un faux constat au §1c, et je le signale d'autant plus
   volontiers que je suis tombé dedans. Sur cette grandeur-là son titre est
   d'ailleurs trop large : « sur un morceau qui part LONGER son plan, la fenêtre
   se referme » n'est vrai que pour un morceau plus long que `2 r` (mesuré : la
   même géométrie tronquée à `arc/r ≤ 1,75` rend 209,5 px² au lieu de 15,8, et le
   cas reste vert). Le cas qui manque vraiment est celui du §1d, et il porte sur
   de l'encre DÉTRUITE, pas sur un delta par morceau.

2. **Aucun banc n'asserte la VALEUR du plan transporté par le Distort.** Sabotage
   joué sur la nouvelle version (cases 8 et 9) : une jacobienne UNIQUE pour les
   deux bouts — c'est-à-dire le « mur n°8 remis sur un azimut » contre lequel le
   commentaire de `brosseDistordue` argumente sur dix lignes. Résultat :

   ```
   correct  : plans [0,0] → [-12,-7]   → 9 OK · 1 KO (le cas 1, comme à la livraison)
   saboté   : plans [0,0] → [-12,-12]  → 9 OK · 1 KO — VERDICTS IDENTIQUES
   ```

   Seule la ligne de trace change. Le cas 8 demande « l'azimut a changé d'au
   moins 1° » ; deux bouts figés au même angle passent. Le fond du correctif B1
   n'est protégé par rien.

   (Au passage : la scission 8/9 de 15:45 a corrigé un vrai défaut de la version
   de 15:23 — j'ai mesuré que l'ancien cas 8 rougissait sur le défaut B1 par sa
   PRÉMISSE « le distort n'a TOURNÉ aucun plan » et non par son assertion, qui
   était VRAIE sous le défaut. Le nouveau cas 8 l'attrape par l'assertion.)

3. **Deux bornes plus fines, moins graves :**
   - `CP1` code en dur `h0 = 0.7` au lieu de le dériver. Algèbre exacte
     aujourd'hui ; le jour où le `0,7` de `tessellate.ts` bouge, `CP1` continuera
     d'annoncer 0,7 sans tomber. Et `CP1` ne joue que la MOITIÉ de la réfutation
     du loquet — l'autre moitié (il ne ferme jamais sur le coude) est celle qui
     justifie de garder un ARC, et rien ne la joue : `max h < r` sur le coude est
     une ligne.
   - `etatDoc` empreinte `s.points` mais pas `originX`/`originY`/`drawZoom` : un
     redo qui rendrait les bons points au mauvais ENDROIT passerait pour « points
     identiques ». Le Distort réécrit précisément ces trois champs.
   - le cas 7 promet « sur des morceaux distincts » et « aux bouts du parent »,
     et n'asserte que le COMPTE et la VALEUR : rien ne vérifie QUEL morceau porte
     quel plan. Le test de coïncidence de POINT que `banc-plans-coupe` cas 3
     utilise est disponible et inutilisé ici.

---

## 6. La consigne fausse — la reformulation est juste, et ce n'est pas un adoucissement

Vérifié factuellement sur la recoupe du ruban transverse d'un trait HORIZONTAL :

```
parent (ruban transverse) : dS 0,0°  dE 0,0°
  enfant 0 (reste) : dS 0,0°   dE 0,0°
  enfant 1 (pris ) : dS 0,0°   dE 63,4°   ← frontière NEUVE du second lasso
  enfant 2 (reste) : dS 0,0°   dE 0,0°
```

« sur un trait horizontal tout plan vaut 0° » serait donc **rouge sur du code
correct** : un ruban transverse est slanté par construction, et le plan d'une
frontière neuve vaut légitimement 63,4°. L'auteur a raison de l'avoir refusée.

L'identification par coïncidence de POINT est exacte (les rubans enfants
recopient verbatim le point du parent, l'égalité flottante stricte tient), et le
refus de conclure sur ensemble vide est présent.

Sa limite, énoncée honnêtement par le banc lui-même : il finit par asserter sur
**UN** bout hérité (« 1 bout(s) hérité(s) »), et les plans des frontières NEUVES
ne sont assertés nulle part. C'est une borne, pas un adoucissement.

---

## Ce que je ferais avant de commiter (aucun n'est bloquant)

1. Un cas « une RECOUPE ne détruit pas plus d'encre que la règle `arc < r` » —
   c'est le seul régime mesuré où le diff perd de l'encre, et rien ne le voit
   (§1d). Et corriger l'oracle du cas 2 de `banc-plans-coupe` : son coude
   synthétique isolé mesure un delta PAR MORCEAU, l'oracle qui m'a trompé.
2. Une assertion sur la VALEUR des deux azimuts transportés par le Distort — sans
   elle, `brosseDistordue` peut être « simplifiée » en une jacobienne unique sans
   qu'un seul cas bouge (§5.2).
3. Le `else` manquant dans la branche glissement d'`applyTransformOp` (§2a).
4. Les chiffres de la réserve `J·d` vs `J⁻ᵀ·d` dans le commentaire (§2b), et
   l'alignement de `__encre.split` sur les quatre découpeurs (§3).
