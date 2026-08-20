# DÉCOUPE T6 — LA VISÉE : un demi-ruban ne se désigne plus dans le vide

Worktree `wt-t6` sur `146b1a3`. `t6.patch` (432 l.), `git apply --check` vert sur
un worktree neuf de `146b1a3`, `tsc` vert sur l'arbre reconstruit depuis le
patch. `npm run build` ✓ 2,18 s. **`src/transverse.ts` et `src/tessellate.ts` ne
sont pas touchés** — le diff tient dans `src/main.ts` + un banc neuf + une ligne
de `package.json`. Charge machine relevée avant chaque mesure : **entre 2,9 et
6,0**, jamais au-dessus.

## 1. LE DÉFAUT, MESURÉ AVANT D'ÊTRE CORRIGÉ

`strokeHitAt` ajoutait à la tolérance du pointeur la demi-épaisseur **NOMINALE**
de la brosse (`brush.size / 2`). Sur un morceau de découpe transverse, ses points
portent leur rayon RÉEL (il est baké), qui peut valoir moins de la moitié du
nominal, pendant que `brush.size` reste celui du **PARENT** — `bakedBrush` est un
spread, il ne touche pas `size`.

**A/B au geste réel** (clic au canvas, sélection lue sur le DOCUMENT ; jamais un
appel direct à `strokeHitAt`, qui prouverait la fonction et pas le geste). On
balaie la PROFONDEUR de morsure du lasso, ce qui fait varier le rayon du morceau
produit, et on relève la **frontière de désignation** — le plus grand écart, en
px écran depuis sa ligne centrale, auquel un clic le sélectionne encore :

| morsure | rayon RÉEL | nominal | indulgence | frontière AVANT | frontière APRÈS | attendue (`8 + r`) |
|---|---|---|---|---|---|---|
| y = 481 | 12,62 | 16,00 | 3,38 px | **24 px** | **20 px** | 20,6 |
| y = 484 | 11,12 | 16,00 | 4,88 px | **24 px** | **18 px** | 19,1 |
| y = 487 | 9,62 | 16,00 | 6,38 px | **24 px** | **17 px** | 17,6 |
| y = 490 | 8,12 | 16,00 | 7,88 px | **24 px** | **16 px** | 16,1 |
| y = 492 | 7,12 | 16,00 | 8,88 px | **24 px** | **15 px** | 15,1 |

**AVANT : 24 px partout, quelle que soit la finesse du morceau.** C'est la
signature du défaut — la frontière ne dépendait pas de ce qu'on visait. APRÈS,
elle suit le rayon réel **à moins d'un pixel** de la prédiction.

**Le pire cas mesuré** : un morceau dont l'encre s'arrête à 7,12 px de sa ligne
centrale se désignait jusqu'à 24 px — donc **on le prenait en cliquant à près de
17 px DANS LE PAPIER**. Le rapport `16 / 7,12 = ×2,25` confirme le « ×2 » du
cahier de tranche ; je le remplace par le chiffre mesuré.

## 2. LE DIFF — 12 lignes exécutables, dans LA vérité partagée

`src/main.ts` **+56 −5**, dont 44 de commentaire. Tout est dans `strokeHitAt`,
et c'est délibéré : **aucune cinquième lecture de « qui est dessus » n'est
créée.** `strokeHitAt` a trois appelants et pas un de plus — `pileSousPointe`
(clic, Ciseaux, Automatic) et les DEUX branches d'`eraseAt` — et c'est là que le
correctif vit, donc les trois gestes bougent ensemble. Le doc-comment le dit en
tête, avec le renvoi à `116c19e` : quatre lectures ont dû être réalignées en une
nuit parce qu'elles répondaient différemment à la même question.

```
-  const r = rWorld * s.drawZoom + s.brush.size * 0.5
+  const bake = s.brush.bakedRadius === true
+  const rq = rWorld * s.drawZoom          // la tolérance du GESTE seule
+  const r  = rq + s.brush.size * 0.5      // le régime NORMAL, hissé hors boucle
...
+    const rs = bake ? rq + (ar + (br - ar) * t) : r
```

Le rayon est **INTERPOLÉ au point le plus proche**, pas lu au sommet : sur un
morceau en fuseau les deux diffèrent, et c'est le point le plus proche qu'on
vise. C'est aussi l'interpolation que fait tout le reste du chemin baké
(leçon n°59 — c'est elle qui fait que couper ne déforme pas).

**Coût** : une soustraction et une multiplication par segment, sur le SEUL régime
baké. Le régime normal garde son rayon constant hissé hors de la boucle. Ce
n'est pas gratuit par principe : `eraseAt` passe ici depuis `pointermove`.

## 3. LE BANC — `banc:visee` NEUF, 10 OK · 0 KO · 2 CP tombées

Deux polarités, séparées (n°117) :
- **ce qui doit rater** : viser à 22 px du morceau fin ne le désigne plus (c'est
  LE cas de la tranche), et la frontière vaut `8 + rayon réel` à 2 px près ;
- **ce qui doit tenir** : viser dedans le désigne toujours ; une morsure LÉGÈRE
  donne un morceau plus épais **et une frontière plus large** (20 contre 15) —
  sans ce cas, un build qui aurait remplacé une constante par une AUTRE constante
  passerait le premier ;
- **et la NEUTRALITÉ** : un trait ORDINAIRE (non baké) garde sa visée nominale,
  frontière 23 px pour 24 attendus. C'est la moitié qui compte autant que
  l'autre — un correctif qui resserrerait aussi les traits ordinaires changerait
  le ressenti de tous les clics du document, et ce n'est pas la tranche.

**SABOTAGE JOUÉ — le build d'avant T6 (`146b1a3` nu, serveur dédié)** :
**6 OK · 4 KO · 2 contre-preuves qui s'annoncent complaisantes**. Les quatre cas
qui rougissent sont exactement les quatre qui portent la thèse ; **le cas de
neutralité reste VERT sur les deux builds**, ce qui prouve que le diff n'a pas
touché au régime normal.

## 4. NON-RÉGRESSION

| banc | résultat |
|---|---|
| `banc:visee` **NEUF** | **10 OK · 0 KO · 2 CP** |
| `banc:verrou-gomme` (les deux moitiés) | **10 OK · 0 KO · 2 CP** |
| `banc:visee-calques` (les 4 lectures de « qui est dessus ») | **7 OK · 0 KO · 2 CP** |
| `banc:gomme-ordre` | 5 OK · 0 KO · 1 CP |
| `banc:t3` | 11 OK · 0 KO · 3 CP |

## 5. LA BBOX D'`addStroke` — MESURÉE, PAS TOUCHÉE, ET VOICI POURQUOI

Le cahier de tranche nomme aussi « bbox `addStroke` ». **Je ne la touche pas dans
ce diff, et c'est un choix argumenté, pas un oubli.**

Ce qu'elle est : `m = brush.size` de marge (une taille PLEINE de chaque côté,
donc déjà 2× la demi-épaisseur nominale), à **TROIS sites** — `addStroke`
(`main.ts:13442`), `recomputeBounds` (`:10717`) et `pendingInsideBox`
(`:9687`). Sur un morceau baké de rayon 7,12 px, la marge vaut 32 px : **4,5×**.

Pourquoi je ne la resserre pas ici :
1. **Le risque est ASYMÉTRIQUE.** Une bbox trop large coûte des candidats et
   jamais une mauvaise réponse — c'est `strokeHitAt` qui tranche, et il est
   désormais exact. Une bbox trop étroite fait DISPARAÎTRE des traits des
   requêtes ET du culling, en silence. Ce n'est pas le même genre de bug.
2. **C'est un autre sujet, avec un autre banc** (comptes de candidats, culling,
   tuiles) — protocole §1 : un correctif, un diff.
3. **Les trois sites devraient bouger ensemble** (n°105), et le troisième
   (`pendingInsideBox`) n'est pas une entrée d'index mais la boîte d'un aperçu.

Ce que ça coûte, chiffré : la sur-inclusion se paie en **un `strokeHitAt` de plus
par candidat écarté**. Sur la vue dense mesurée pour T5 (`?seed=8000`, 8 000
traits), un lasso large rend **104 candidats pour 23 payants** — et ce ratio est
celui du lasso, pas de la bbox d'un morceau. Aucun coût mesurable n'est
attribuable à la marge des morceaux dans ce régime.

**Ma recommandation** : si tu veux la resserrer, c'est une tranche à part, dont
le banc doit prouver qu'AUCUN trait ne sort des requêtes — et ce banc-là est plus
gros que le correctif.

## 6. AUTO-CHECKLIST §2

1. **Unités (n°50)** — tout est en px de DESSIN locaux au trait, des deux côtés.
   `rWorld * s.drawZoom` passe la tolérance MONDE en local ; `s.brush.size * 0.5`
   et `pts[i*3+2]` y sont déjà. La comparaison est `d² < r²`, deux carrés de
   longueurs locales. **Rien ne croise le monde et l'écran**, et le banc mesure
   en px ÉCRAN en convertissant explicitement par `camera.tzoom`.
   ⚠️ Le piège évité : `pts[i*3+2]` est une PRESSION en régime normal et un
   RAYON en régime baké — deux grandeurs sans rapport dans le même canal. C'est
   exactement pourquoi le test `bake` garde la lecture, et pourquoi il est écrit.
2. **État transitoire (n°49)** — sans objet : aucun drapeau ajouté. `bake`, `rq`,
   `ar`, `br`, `rs` sont des locales de `strokeHitAt`, qui est une fonction pure
   de ses quatre arguments et du trait qu'on lui passe. Rien ne survit à l'appel.
3. **TDZ (n°11)** — sans objet : rien d'ajouté à `clearSelection` ni à un
   callback de `tools.install`. `strokeHitAt` est une `function` de module,
   hoistée, déjà déclarée avant ses trois appelants.
4. **Boucle de fond (n°33/50)** — sans objet : le diff ne lit ni n'écrit de file
   de cuisson, ne déclenche aucun `append`/`remove`, et ne change pas le nombre
   d'objets du document. Il RESSERRE un prédicat de visée ; le cycle « après
   convergence + 1 trait » est celui de `146b1a3`.
5. **Fondu et geste (n°47/41)** — sans objet : rien n'apparaît, rien ne se
   déplace, rien ne revient d'un undo par ce diff. Un morceau qui n'est plus
   désigné n'est pas démonté : il reste à l'écran, inchangé.
6. **Vérité document vs rendu (n°48/43)** — « le morceau est désigné » se prouve
   sur le DOCUMENT (`state().selection`), jamais sur un mesh ni un pixel ; et le
   rayon comparé vient des `points` du document, jamais d'une géométrie de rendu.
   Les seuils sont atteignables : la frontière mesurée tombe à 1 px près de la
   prédiction sur les cinq profondeurs, et la tolérance du banc est de 2 px.

## 7. RISQUES & QUESTIONS OUVERTES

- **La gomme aussi se resserre**, et c'est voulu mais ça se sentira : `eraseAt`
  partage cette vérité, avec une tolérance bien plus grande
  (`tools.eraserSize`). Effacer un morceau fin demande maintenant de passer
  jusqu'à 8,9 px plus près. `banc:verrou-gomme` est vert, mais **c'est un point
  de RESSENTI pour Reda** — s'il trouve la gomme devenue avare sur des morceaux
  découpés, c'est ce diff.
- **La bbox reste sur-inclusive** (§5) — non touchée, argumenté, chiffré.
- **Le cas n°1 du banc dépend d'une constante d'AILLEURS** : `CLICK_TOL_PX = 8`
  est lu dans les frontières attendues. S'il change, les deux colonnes bougent
  ensemble et le banc reste juste — mais le chiffre `22 px` du cas « à côté » est
  choisi pour tomber dans le trou `[15,1 ; 24]`, et il faudrait le relire.
- **Non mesuré** : la visée sur un morceau produit par la LAME (T5) plutôt que
  par le lasso. Les deux passent par `bakedBrush`, donc le mécanisme est le même
  par construction — mais je ne l'ai pas joué.
- **Non mesuré** : l'effet en vue dense sur le coût de `pileSousPointe`. Le
  surcoût est d'une lerp par segment sur le seul régime baké ; un document dense
  fait de morceaux découpés le paierait le plus, et ce document-là n'existe pas
  dans mes scènes.
