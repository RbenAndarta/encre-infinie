BLOQUANT: oui

# Garde n°3 — le plan de coupe = l'ARÊTE DU LASSO

Cible auditée : `marche2-arete-lasso.patch`, appliqué sur `HEAD = 7b0007a` dans
une copie de travail (`scratchpad/g3/`). **Aucun fichier de `src/` modifié.**

Trois griefs bloquants (B2, B3, B5), un grief de dimensionnement (B1), deux
points confirmés propres (coût, `tessellate.ts`).

---

## PRÉAMBULE — LE DIFF N'EST PAS DANS L'ARBRE, ET L'ARBRE A BOUGÉ SOUS MOI

À l'ouverture : `git diff -- src/` VIDE, `git status` propre, `HEAD = 7b0007a`.
Les symboles `PLAN_COS_MIN`, `indexerAretes`, `distSegSeg2`, `planVu`
n'existaient nulle part dans le dépôt ni dans aucun des 6 worktrees. Le travail
existe uniquement comme PATCH NON APPLIQUÉ : `scratchpad/marche2-arete-lasso.patch`
(`git apply --check` passe).

Pendant l'audit, `src/` a été modifié par un autre agent :
- 15:02 — `src/tessellate.ts` : la fenêtre `avance < r` REMPLACÉE par
  `arc < PLAN_LAISSE·r` (`PLAN_LAISSE = 2`). C'est exactement la fenêtre que tu
  m'annonces comme « bloquant connu, il vient ensuite » — elle est refaite
  maintenant, non commitée, non revue, et sa valeur interagit directement avec
  `PLAN_COS_MIN` (voir B1).
- 15:07 — `src/main.ts` (+168), `src/tessellate.ts`, `src/transverse.ts`.
  Ce diff-là n'est PAS celui-ci : il introduit `planTrait0`/`planTraitN`, des
  plans LUS SUR LA BROSSE du parent, et ne contient aucun des symboles de la
  marche 2. C'est un autre chantier.

**Conséquence à traiter avant tout le reste :** les chiffres que tu m'annonces
(15,04 % → 10,00 %, `banc:t3` 11/11, empreinte `.encre` identique, 70,3/62,1 ms)
ne sont reproductibles depuis AUCUN état du dépôt. Ils viennent d'un arbre qui
n'existe plus. Exiger que le patch soit appliqué sur un arbre propre et les
chiffres rejoués avant de lire ce verdict comme un feu vert conditionnel.

---

## B1 — `PLAN_COS_MIN = 1/√5` : la justification ne borne pas la bonne grandeur

**Je n'ai pas trouvé de contre-exemple où une arête CORRECTEMENT élue, passant
le seuil, ampute dans une mesure de RENDU. Ce n'est pas « il ne peut pas y en
avoir » (leçon n°108).** Ce que j'ai, ce sont trois faits mesurés qui déplacent
la question.

### 1. Sur un bord DROIT, le seuil n'est pas trop lâche — c'est exact.

Trait r=20, bord du lasso rectiligne, écart entre le plan élu et le vrai bord,
mesuré sur toute la fenêtre de morsure `r·tan θ` :

| θ | 0° | 20° | 40° | 55° | 60° | 63,4° (= le seuil) |
|---|---|---|---|---|---|---|
| écart | 0,06 px | 0,04 | 0,04 | 0,04 | 0,03 | **0,03 px** |

Rien à redire : sur un lasso à bords droits (QuickShape, rectangle), le seuil
peut aller jusqu'à 63,4° sans un pixel d'erreur.

### 2. Sur un bord COURBE — un lasso à main levée — le seuil multiplie l'erreur par ~5.

Le plan est une DROITE (la normale d'une arête de 3 px) extrapolée sur toute la
fenêtre, longue de `r·tan θ`. Même trait r=20 (largeur 40), bord = arc de rayon
de courbure `Rc`, sommets tous les 3 px :

| θ | Rc = 80 px | Rc = 150 px | Rc = 300 px |
|---|---|---|---|
| 0° | 4,76 px | 4,59 | 2,69 |
| 40° | 18,53 | 8,12 | 4,03 |
| 60° | 22,53 | 13,69 | — |
| **63,4° (seuil)** | **26,87 px** | **14,97** | — |

26,9 px d'écart sur un trait large de 40 px. Un poignet qui courbe à Rc = 80 px
autour d'un trait de 40 px de large, ce n'est pas un cas limite, c'est le geste
de Reda quand il détoure un trait épais.

L'argument du commentaire — « on borne la morsure à `2 r` » — borne l'ÉTENDUE de
la coupe, pas son ERREUR. Ce sont deux grandeurs différentes et c'est la seconde
qui fait le défaut.

### 3. Le même constant borne EN SILENCE le défaut des quads, qui n'est pas corrigé.

C'est le point que je te demande de regarder en premier. `7b0007a` (ton propre
commit d'hier) établit : les quads ne sont JAMAIS rabattus, la dent vaut au pire
`r·sin θ`, et « les quads ne sont jamais rabattus » était une DÉCISION dont la
prémisse était θ = 0.

Ce diff est ce qui fait de θ une grandeur libre, jusqu'au seuil. Donc
`PLAN_COS_MIN` fixe AUSSI la dent maximale :

    sin(63,43°) = 0,894  ⇒  dent ≤ 0,894 · r

À r = 20 : **17,9 px de dentelure**, presque un rayon entier. Rapportées aux
aires que tu as mesurées dans `7b0007a` (45° → 208 px², 64° → 420, 81° → 1 273),
le seuil autorise le régime des 420 px².

Rien dans le commentaire de `PLAN_COS_MIN` ne mentionne ce couplage. C'est
pourtant la contrainte la plus SERRÉE des deux, et elle porte sur un défaut
ouvert. Tant que la marche 3 n'est pas faite, le seuil devrait être dimensionné
par la dent tolérée, pas par la morsure.

### 4. Aucun banc ne touche le seuil.

- `banc:coupe-biais`, cas « le plus raide » : `PENTE_BIAIS = 6`, trait
  horizontal, bord de la bande = (33,3 ; 200). Dans la convention de
  `PLAN_COS_MIN` (angle NORMALE↔tangente) cela fait **9,5°, cos = 0,986**. Le
  « 81° » du banc est l'angle du bord avec le trait, pas θ.
- `banc:t3` cas 2 : lasso qui LONGE, donc cos ≈ 0 — l'autre extrémité.

Le seuil vit entre les deux, et **les deux bancs le laissent intact**. Ton
diagnostic était juste : rien ne montre qu'il n'est pas trop lâche, et je n'ai
pas pu le montrer non plus — mais j'ai montré que la raison écrite pour le fixer
à 1/√5 n'est pas la raison qui compte.

---

## B2 — BLOQUANT — le défaut du SOMMET est bien borné, mais sa CONSÉQUENCE est pire que celle qui est nommée, et c'est une RÉGRESSION

### La borne annoncée est exacte, je l'ai localisée au pixel près.

Trait horizontal r = 60 (largeur 120), bande oblique de largeur `W`, bords à
+50°/−50°. Les deux bords se croisent à `y = W/2,384`. Plan reçu par le RESTE de
droite (le juste est +50°) :

| W | 60 | 100 | 140 | **144** | 150 | 160 | 200 | 300 |
|---|---|---|---|---|---|---|---|---|
| apex y | 25,2 | 41,9 | 58,7 | **60,4** | 62,9 | 67,1 | 83,9 | 125,8 |
| plan reçu | −50° | −50° | −50° | **+50°** | +50° | +50° | +50° | +50° |

La bascule tombe EXACTEMENT là où l'apex sort de la largeur du trait (60,4 vs
r = 60). **Le défaut est donc bien borné au cas nommé** — un coin du lasso dans
la largeur — et il ne dégénère pas ailleurs. Je te le confirme.

### Mais ce qui arrive dans ce cas n'est pas ce qui est écrit.

Le commentaire dit : « la coupe suit une seule des deux arêtes et le quartier
situé au-delà de l'autre SURVIT ». C'est le récit de l'encre EN TROP. Mesuré,
c'est l'autre face : le morceau qui RESTE reçoit un plan à **−50° au lieu de
+50°, soit 100° d'erreur** — un plan qui ne laisse pas passer, qui MORD.

Et la comparaison qui compte :

| plan reçu par le reste droit | erreur |
|---|---|
| juste (arête de sortie) | 0° |
| `fb35589` / HEAD (tangente du parent) | **50°** |
| ce diff (mauvaise arête) | **100°** |

**Dans cette configuration, ce diff est deux fois plus faux que l'état commité.**
Prélever une tranche oblique étroite dans un gros trait — lasso de 60 px sur une
brosse de rayon 60 — est un geste ordinaire, pas une pathologie construite. Le
commentaire doit dire « et le RESTE est amputé de 100° de plan », pas « le
quartier survit », et la mesure de rendu doit être faite dans ce régime avant
commit : `banc:coupe-biais` ne joue que des bandes larges (60 px sur un trait
mince), donc il est **structurellement aveugle à ce cas**.

### Les dégénérescences que tu me demandes de vérifier : rien de neuf.

| entrée | résultat |
|---|---|
| sommet DUPLIQUÉ (arête de longueur nulle) | plans inchangés (−40°/+40°). Le garde `eL > 1e-9` retombe sur la tangente au lieu d'essayer l'arête voisine — dégradation silencieuse et non signalée, mais je n'ai pas su la déclencher sur une arête élue |
| polygone à 2 sommets | `indexerAretes` rend `null`, repli, rien de pris. OK |
| `NaN` dans le polygone | `!(x1 >= x0)` l'attrape, repli correct. ⚠️ **Mais** `sectionsTransverses`/`pointInPoly` classent alors TOUT le trait « inside » — défaut PRÉ-EXISTANT, hors de ce diff, à consigner |
| trait à FUSEAU (rayon nul aux deux bouts) | plans corrects, pas de NaN, pas d'exception |
| lasso AUTO-INTERSECTANT (nœud papillon), règle non nulle | fragmente en 7 rubans dont trois de 5-9 points ; les plans élus restent des normales d'arêtes réelles, aucun NaN. Fragmentation pré-existante (règle non nulle), pas aggravée |

---

## B3 — BLOQUANT — l'invariant « les deux côtés d'une même coupure sont tranchés par le MÊME plan » est FAUX, et il est faux PAR CONSTRUCTION

C'est le grief le plus grave, parce que c'est l'invariant que le bloc `netCut`
appelle lui-même « sa raison d'être », et parce que le diff l'écrit deux fois
dans des commentaires destinés au commit.

### Le test d'identité d'objet rend `false`. Toujours.

    gauche.dirEnd === pris.dirStart   →  false
    pris.dirEnd   === droite.dirStart →  false

**0 fois vrai sur 14 configurations obliques.** La raison n'est pas un bug de
mémoïsation : c'est que la prémisse est fausse. Sur une coupe OBLIQUE, le
morceau pris APPARAÎT et le reste DISPARAÎT à des abscisses différentes — c'est
la définition même d'une coupe oblique. Mesuré sur une bande à 40°, trait r=20 :
le reste finit à x = 216,8 et le pris commence à x = 183,2. **Deux points `i`
différents, donc deux fermetures `planSegment` différentes, donc deux tableaux
différents et deux élections d'arête indépendantes.**

`planVu` mémoïse PAR POINT. Il ne garantit l'égalité que là où les deux
événements coïncident — c'est-à-dire la coupe PERPENDICULAIRE, le seul cas où
l'ancienne tangente donnait déjà la même valeur des deux côtés. **La
mémoïsation n'ajoute rien à l'invariant ; elle le documente à l'endroit où il
n'était pas menacé.**

### Et les deux plans DIVERGENT réellement.

Bord d'entrée coudé à (300, yCoude), branches à ∓40°, trait r=60 (largeur ±60) :

| yCoude | +200 | +60 | 0 | **−20** | **−40** | −60 | −200 |
|---|---|---|---|---|---|---|---|
| plan du reste | −40° | −40° | −40° | **−40°** | **−40°** | +40° | +40° |
| plan du pris | −40° | −40° | −40° | **+40°** | **+40°** | +40° | +40° |
| | = | = | = | **80° d'écart** | **80° d'écart** | = | = |

Les deux morceaux d'UNE MÊME coupure sont tranchés par deux plans à 80° l'un de
l'autre. Ils ne pavent plus le parent. `order` partagé + `LESS` avalent un
RECOUVREMENT ; ils n'avalent pas un TROU, et un trou c'est du papier visible.
La leçon n°61 chiffrait ce défaut à « un jour d'épaisseur sub-pixel, invisible à
×1 et bien visible au zoom profond » ; ici ce n'est pas sub-pixel.

### En revanche, deux affirmations tiennent.

- **Rien ne mute le tableau partagé.** Vérifié : `xformDirection` ALLOUE
  (`return [rx / L, ry / L]`), `applyXformToStroke` reconstruit
  `{ ...s.brush, cutStartDir: ns ?? undefined, … }`, et aucune écriture indexée
  sur un tuple de plan n'existe dans `src/` (seul `quickshape.ts:104` écrit
  `garde[0] = 1`, sans rapport).
- **La mémo ne peut pas rendre un plan PÉRIMÉ d'un point à l'autre.**
  `planVu`/`plan` sont RE-DÉCLARÉS à chaque tour de boucle, et `pcx/pcy/pr` ne
  sont mis à jour qu'APRÈS tous les appels à `planSegment()`.
  ⚠️ **Réserve** : cette sûreté est POSITIONNELLE, pas structurelle. Remonter
  `pcx = cx` de trois lignes corromprait le plan en silence, sans typecheck ni
  banc pour l'attraper. Elle mérite d'être dite au-dessus des mises à jour.

---

## B4 — COÛT ET CHEMIN CHAUD : RAS

**Hors chemin pointeur→pixel, confirmé.** `indexerAretes` ne s'exécute que dans
`rubansDepuisSections`, appelée au RELÂCHÉ du lasso (`main.ts:5706`,
`main.ts:17858`), jamais dans un handler `pointer*` ni dans le ticker. Aucune
allocation ajoutée à la boucle de dessin. La paresse
(`undefined` = pas tenté / `null` = dégénéré) fonctionne : un trait candidat
sans frontière interne ne construit jamais d'index.

**Surcoût mesuré HEAD vs patch, `sectionsTransverses` court-circuité pour ne
mesurer QUE le patch** (trait de 2 000 points, ~100 frontières) :

| lasso | 301 som. | 1 201 | 4 001 | 8 001 |
|---|---|---|---|---|
| rond (main levée) | +0,07 ms | +0,11 | −0,16 | +0,05 |
| ÉTOILE (chaque arête traverse la bbox) | +0,47 | +3,58 | +26,5 | +55,4 (×1,1) |

Cohérent avec ton +0,038 ms. **Pas de cas quadratique trouvé** : même sur une
bbox dégénérée (toutes les arêtes dans une seule cellule, 4 001 sommets) le
rapport reste ×1,0 — le pré-existant `bissectionFrontiere` domine. La raison
structurelle est que `areteLaPlusProche` n'est appelée qu'aux FRONTIÈRES (une
fois par point grâce à `planVu`), pas par point de trait.

⚠️ **Réserve sur la MÉMOIRE, pas sur le temps.** L'index coûte
`Σ (cellules de la bbox de chaque arête)`, borné par `m × 4 096`
(`PLAN_GRILLE_MAX = 64`). À m = 8 001 c'est un `Int32Array` transitoire de
**131 Mo**, sur une machine plancher de 8 Go. Je n'ai su l'atteindre qu'avec un
polygone-étoile synthétique : sur un lasso réel, `maille = étendue/√m` fait que
les arêtes courtes couvrent 1 à 2 cellules, et le dimensionnement s'auto-
équilibre. Mais rien dans le code ne plafonne `debut[nc]`, et rien ne le dit.

---

## B5 — `src/tessellate.ts` : commentaires SEULEMENT — **CONFIRMÉ**

`HEAD:src/tessellate.ts` contre `HEAD + patch`, commentaires de ligne et de bloc
retirés mécaniquement : **fichiers strictement identiques. 0 ligne exécutable
changée.** Ton affirmation est vraie.

(La confusion possible : `src/tessellate.ts` DANS L'ARBRE contient aujourd'hui,
non commité et venu d'ailleurs, le remplacement de la fenêtre `avance` par
`PLAN_LAISSE = 2` — 8 insertions, 20 suppressions. Ce n'est pas ce patch-ci.)

Par ailleurs `scratchpad/g3/transverse.ts` passe `tsc --noEmit --strict
--noUncheckedIndexedAccess` sans une erreur.

---

## B6 — EFFET SUR LES QUATRE BLOQUANTS CONNUS : **il les AGGRAVE tous les quatre**, et en réveille un cinquième

Je ne les recompte pas. Je réponds à la question posée.

1. **`appliquerDistort`** — AGGRAVE. Avant, le plan était la TANGENTE DU PARENT :
   une grandeur redérivable des points déformés, donc un plan périmé restait
   approximativement juste. Maintenant c'est l'ARÊTE DU LASSO : une direction
   INDÉPENDANTE de la géométrie du morceau, que rien ne peut récupérer. Un plan
   non transformé passe de « approximativement juste » à « arbitraire ».
2. **Fenêtre `avance < r`** — AGGRAVE, et c'est la plus mécanique. `avance`
   croît comme `cos θ · arc` : à θ = 63,4° la fenêtre s'ouvre jusqu'à
   `arc = r/cos θ = 2,24 r` au lieu de `r`. Elle est sollicitée sur **2,24 fois
   plus de sub-points**, dans un régime où elle n'a jamais été mesurée. (Et elle
   est en train d'être réécrite en `arc < 2·r` dans l'arbre, non commitée : les
   deux valeurs, `2,24 r` et `2 r`, sont voisines sans être égales, et personne
   ne les a rapprochées.)
3. **Plan re-deviné à la recoupe** — AGGRAVE. La devinette (premier segment du
   morceau) devait reproduire une tangente ; elle doit maintenant reproduire une
   arête de lasso à jusqu'à 63°. L'erreur de la devinette croît du même facteur.
4. **Plan effacé sur les morceaux extrêmes** — AGGRAVE, même raison : ce qui est
   perdu vaut plus qu'avant.
5. **RÉVEILLE le défaut des quads** (`7b0007a`, hors de ta liste de quatre). La
   décision « les quads ne sont jamais rabattus » était TAUTOLOGIQUE tant que la
   normale du plan dérivait du premier segment. `fb35589` a découplé ; **ce
   diff-ci est ce qui rend θ grand par conception**, jusqu'à 63,4°. La dent
   `r·sin θ` passe de 0 à 0,894 · r. C'est ce diff, pas `fb35589`, qui fait de la
   marche 3 un préalable au lieu d'une suite.

**Il n'atténue rien d'autre que la cible** (débord 15,04 % → 10,00 %, que je
n'ai pas pu rejouer, cf. préambule).

---

## CE QUE JE N'AI PAS FAIT

Aucune mesure de RENDU. Tout ce qui précède est mesuré sur la GÉOMÉTRIE
(`transverse.ts`, plans et rubans), un cran sous la doctrine du projet — « le
rendu prime sur le texte ». Les deux endroits où ça manque et où ça compte :
la conséquence visible des 80° de divergence (B3) et celle des 100° d'erreur de
plan (B2). Ce sont deux cas que `banc:coupe-biais` ne joue pas : il faut lui
ajouter un cas « bande étroite sur trait épais » et un cas « coude du lasso dans
la largeur » avant de savoir ce que Reda verrait.

## CE QUE JE DEMANDE AVANT COMMIT

1. Appliquer le patch sur un arbre propre et rejouer les chiffres (préambule).
2. Corriger les deux commentaires qui affirment l'invariant « même case, même
   référence » : mesuré faux sur toute coupe oblique (B3). Un commentaire faux
   dans le bloc `netCut` coûtera plus cher que le défaut qu'il décrit.
3. Ajouter au banc les deux cas ci-dessus, et NOMMER la régression de B2 (100°
   contre 50° pour HEAD) plutôt que de la décrire comme « un quartier survit ».
4. Redimensionner `PLAN_COS_MIN` sur la dent des quads (`r·sin θ`), pas sur la
   morsure (`r·tan θ`) — ou dire explicitement qu'on accepte 0,894 · r de dent
   jusqu'à la marche 3.
