# Découpe T4 — le garde d'arc en grandeur transverse

Worktree jetable sur `93418a7`. `tsc` + `npm run build` **verts**.
`t4.patch` (585 l.), `git apply --check` vert sur l'arbre réel.
**`src/tessellate.ts` n'est pas touché** (ni `transverse.ts`) : le diff tient
dans `src/main.ts` + un banc neuf + une ligne de `package.json`.

| banc | corrigé | sabotage = le garde d'avant T4 |
|---|---|---|
| `banc:garde-transverse` **NEUF** | **11 OK · 0 KO · 3 CP tombées** | 2 OK · **9 KO** · **3 CP complaisantes** |
| `banc:t3` (cas 8 FILET, 9 embout) | **11 OK · 0 KO · 3 CP** | — |
| `banc:cout-lasso` (100/120 ms) | **6 OK · 0 KO · 2 CP** | — |
| `banc:cout-lame` | **11 OK · 0 KO · 2 CP** | — |

## Ce que T4 ajoute, en une phrase

Le garde de la T3 ne connaissait que la **largeur maximale** d'un ruban. T4 lui
ajoute le critère de `decoupeUtile` — le garde LONGITUDINAL — exprimé dans la
grandeur transverse : **le ruban doit être plus long, LÀ OÙ IL SE VOIT, que le
disque qui recouvre sa coupure.**

| forme du morceau | arc | largeur max | garde longitudinal | garde T3 | garde T4 | visible ? |
|---|---|---|---|---|---|---|
| lamelle longue et fine | long | 0,2 px | **passe** | refuse | refuse | non |
| copeau large et court | 0,3 px | 20 px | refuse | **passe** | refuse | non |
| fine SAUF en un point | long | 1,5 px en 1 point | passe | **passe** | refuse | non |
| vraie demi-largeur | long | r | passe | passe | passe | **oui** |

Deux mécanismes pour ça, et chacun ferme une ligne du tableau :

1. **`arcVisibleRuban`** compte l'arc du ruban UNIQUEMENT sur les segments dont
   *les deux* extrémités dépassent le seuil de largeur — c'est ce qui tue la
   ligne 3, où un maximum ponctuel suffisait. Un maximum est la statistique la
   plus permissive qui soit, et `rubansDepuisSections` fabrique justement des
   rubans dont la largeur varie tout du long.
2. **`arc > rayonCouvrant`** — la transposition exacte du `arc > seuil` de
   `decoupeUtile`, avec la même exclusion des bouts à embout rond (la cicatrice
   de `f9b7305` : ce point-là porte la matière PARTAGÉE des deux côtés).

## Le chiffre qui décide, mesuré

Trait au Surligneur 40, médiane à y = 480. Une **fente verticale** mord par le
bas depuis y = 481 — donc la médiane reste DEHORS, et le chemin longitudinal ne
peut pas reprendre la main : « rien ne s'est passé » n'a qu'une cause possible.

| fente | arc du copeau | rayon couvrant | verdict |
|---|---|---|---|
| 8 px | — | — | `mordLaLargeur` refuse AVANT (anneau vide), **en silence** |
| **12 px** | **12,50** | **13,10** | **REFUSÉ** (marge 0,60), et ANNONCÉ |
| **14 px** | **14,58** | **13,10** | **PASSE** (marge 1,48) |
| demi-largeur | 340,4 | 0 | PASSE |

Les deux cas décisifs ne diffèrent que par UNE grandeur, de part et d'autre du
même rayon couvrant. Les marges sont IMPRIMÉES par le cas à chaque exécution
plutôt que figées dans une phrase (j'avais annoncé 1,1/1,5 de tête, la mesure
dit 0,60/1,48 — leçon n°116, prise sur moi-même).

## Le refus se DIT — et le refus ordinaire reste MUET

`rabattusInvisibles`, compté aux **deux** sorties qui laissent l'utilisateur
devant un geste sans effet, et à elles seules :

- le refus longitudinal de `decoupeUtile` (jusqu'ici confondu, dans la même
  condition, avec le NON-ÉVÉNEMENT « le clip n'a trouvé aucun croisement » — le
  re-lasso idempotent, qui doit rester muet. **Les deux sont désormais séparés**,
  leçon n°117) ;
- le refus transverse SUIVI d'une médiane entièrement dehors — porté par un
  drapeau par trait, sans lequel ce repli serait indiscernable du cas ordinaire
  « le lasso a raté le trait ».

Message : « 1 trait pris entier — la lamelle découpée aurait été invisible »,
plus une ligne de console citant le seuil. La fente de 8 px, elle, ne dit RIEN
(cas dédié au banc) : un garde qui crierait à chaque lasso raté serait un garde
qu'on n'écoute plus.

## `decoupeGardeTransverse()` — parce que ce garde est déjà mort une fois

Anneau borné de 32 décisions (largeur px écran, arc, rayon, `inside`, `visible`),
jumeau de `gardeAnneau`. Il existe pour la raison écrite dans `f9b7305` : ce
garde a passé une tranche entière MORT — sa branche de repli était du code mort
sur le régime PAR DÉFAUT — et **rien ne pouvait l'interroger**.

**La contre-preuve n°3 rend ça impossible** : « le garde n'a tranché AUCUNE
décision » doit TOMBER. Si quelqu'un le désarme, elle passe, et le harnais crie
« BANC COMPLAISANT » sur le banc entier. Formulée sur « aucune décision réelle »
et non « anneau vide », elle vaut dans les DEUX mondes sans sonde : celui d'avant
T4 et un futur où on l'aurait retiré.

## Une propriété à connaître

`arc > rayonCouvrant` est **zoom-INDÉPENDANT** (arc et rayon en px de DESSIN),
là où le critère de largeur est en px ÉCRAN. Ce n'est pas une incohérence
d'unités : « ce morceau est noyé dans le disque de ses voisins » est une
propriété de la géométrie, pas de la vue — et c'est déjà le contrat de
`decoupeUtile`. Les deux comparaisons sont homogènes chacune de son côté, jamais
croisées.

## Ce que je n'ai pas fait

- **`decoupeUtile` (longitudinal) n'est pas modifié.** T4 dit « re-dérivé en
  grandeur transverse » : j'ai porté SON critère dans le garde transverse, je
  n'ai pas touché le sien. Le toucher aurait changé le chemin longitudinal, qui
  n'est pas le sujet.
- **La fenêtre où le nouveau critère décide est étroite à zoom 1** : sous 11 px
  de fente, c'est `mordLaLargeur` qui refuse d'abord (la section transverse est
  calculée PAR POINT de la médiane, et une fente étroite ne contient aucun
  point). Ce n'est pas un défaut du garde mais l'échantillonnage des sections —
  je le signale parce qu'un futur réglage du seuil devra en tenir compte.

---
---

# SUITE — LA GARDE AVAIT RAISON, ET PLUS QUE ÇA : LE CRITÈRE EST RETIRÉ

Itération 2, worktree `wt-t4b` sur `93418a7`. `t4.patch` re-figé (606 l.), la v1
réfutée gardée sous `t4-v1-refute.patch` pour que l'A/B reste rejouable.
`git apply --check` vert sur `93418a7`, **et `t5.patch` s'applique toujours
derrière** (vérifié sur worktree neuf ; `t5-avec-t4.patch` re-figé, tsc T4+T5
vert).

## 1. CE QUE J'AI MESURÉ, ET POURQUOI JE NE RECALIBRE PAS

Tu demandais de re-poser la question de la VALEUR AJOUTÉE et de caler le seuil
sur une mesure de rendu, aux lignes 2 et 3 de mon tableau. Je l'ai fait — avec
ton protocole (jouer le lasso, supprimer le morceau, compter l'encre rendue
avant/après, plus une EMPREINTE de la forme pour pouvoir dire « la même image »
sans garder l'image). **La mesure ne donne pas un seuil à recaler : elle retire
le critère.** Trois raisons, chacune chiffrée.

### 1.a — Sur trois des quatre lignes, le critère NE PEUT PAS DÉCIDER

`rayonCouvrant` ne vaut plus de zéro que si les DEUX bouts du ruban sont de
vraies coupures. Un lasso qui LONGE le trait rend un ruban à deux embouts RONDS
hérités du parent.

| ligne du tableau | géométrie jouée | arc | rayonCouvrant | verdict |
|---|---|---|---|---|
| 1 · pelure longue et fine | lasso longeant, morsure 0,02 → 8 px | **340,38** | **0,00** | passe **par construction** |
| 3 · fine SAUF en un point | lasso longeant avec un V de 0,5 → 12 px | **340,39 → 340,92** | **0,00** | passe par construction |
| 4 · vraie demi-largeur | le cas de Reda | **340,38** | **0,00** | passe par construction |

La ligne 3 est celle dont j'avais écrit qu'elle « a décidé de la forme de ce
code ». **Sur elle, le code ne peut pas décider.** J'ai aussi joué sa version
qui PEUT décider (fente large et peu profonde, donc deux vraies coupures) :
`rayonCouvrant = 3,10`, arc de 20 à 45 — **le critère passe les douze
variantes**, dont celles qui ne retirent que 39 px rendus.

### 1.b — Là où il décide, il coupe un PALIER (ta mesure, reproduite)

Trait de 24 points sur 400 px, donc un pas de médiane de ~17 px. **L'encre
retirée est un ESCALIER quantifié par cet échantillonnage ; l'arc, lui, est
continu.**

| fente | arc | encre RETIRÉE (px rendus) | empreinte de la forme |
|---|---|---|---|
| 8 · 9 · 10 px | — (anneau VIDE) | 0 | — |
| **11 → 26 px** | 11,98 → 26,56 | **230 partout** | **`b8d92e2c` partout** |
| 34 · 40 px | 34,90 · 40,63 | 489 | `3e820e0b` |
| 60 px | 60,94 | 921 | `f1571f7e` |
| 90 px | 90,63 | 1 821 | `2f097423` |

Ton chiffre était 228 sur une fenêtre de 140 × 120 ; le mien est 230 sur
200 × 140. Même palier, même bornes, même conclusion. **L'empreinte le dit plus
fort que le compte** : ce n'est pas « à peu près la même quantité », c'est la
même image.

### 1.c — Sur un trait DENSE, il refuse du VISIBLE

Même scène à 200 points (pas ~2 px). L'escalier devient une rampe continue, et
le seuil de 13,10 tombe dedans :

| fente | 2 | 4 | 6 | 8 | 11 | **13** | **14** | 20 | 30 |
|---|---|---|---|---|---|---|---|---|---|
| arc | 2,06 | 4,06 | 6,06 | 8,06 | 11,06 | **13,06** | **14,06** | 20,06 | 30,06 |
| encre retirée | 5 | 7 | 9 | 12 | 16 | **20** | **24** | 39 | 91 |
| verdict T4 | ✗ | ✗ | ✗ | ✗ | ✗ | **✗** | **✓** | ✓ | ✓ |

**Le critère refusait des découpes retirant jusqu'à 20 pixels rendus, en
annonçant qu'elles « auraient été invisibles ».** Vingt pixels dans un trait de
40 px de large, c'est une encoche qu'on voit.

Et le seuil n'était pas même stable : `rayonCouvrant` vaut **13,10** sur la
fente étroite et **3,10** sur la fente large, pour la même brosse.

### 1.d — Ce qui tient VRAIMENT la frontière : `mordLaLargeur`, et rien d'autre

Sous 11 px de fente, **aucun ruban n'est construit** : l'anneau reste vide, le
geste est muet, et la première fente qui passe retire 230 px. **Il n'y a pas
d'intervalle entre les deux à récupérer par un second critère.** C'est
exactement ta phrase, et je la confirme au chiffre.

J'ai cherché la contrepartie — un régime où le critère T3 lui-même refuserait.
**Balayage de ~60 lassos** (4 familles de géométrie × 3 densités
d'échantillonnage × 7 tailles de brosse) : `largeurHorsEmbouts` **n'est jamais
descendu sous 1,85 px écran**, contre un seuil de 1. Il a un PLANCHER d'environ
`0,36 × rayon écran`. Explication structurelle : `mordLaLargeur` vient de tester
`pris · r · sc > 1` sur les sections, et `largeurHorsEmbouts` re-mesure
approximativement la même grandeur sur le ruban qui en sort. **Ce garde ne peut
trancher que sur un trait dont le rayon à l'écran est sous ~2,8 px** — au dézoom.
Je n'ai pas su fabriquer ce cas au banc, et je le dis plutôt que de le supposer.

## 2. LE DIFF, APRÈS RETRAIT

`src/main.ts` **+158 −9** (contre +176 −2), dont l'essentiel est du commentaire.
Code exécutable restant, en entier :

- **l'anneau `gardeAnneauTransverse` + `decoupeGardeTransverse()`** — la seule
  raison pour laquelle tout ce qui précède est mesurable. C'est la cure de
  `f9b7305`, et elle reste.
- **`decoupeTransverseUtile`** : `prisMax/resteMax` → un verdict PAR RUBAN plus
  la trace. ⚠️ **Même décision** (`max > t` ⟺ `∃ l > t`) : c'est un refactor qui
  rend le garde interrogeable, pas un changement de comportement. Je le dis
  parce que la table de T4 laissait croire le contraire.
- **la séparation des deux refus LONGITUDINAUX** (leçon n°117) : `runs.length < 2`
  reste un NON-ÉVÉNEMENT muet, `!decoupeUtile(runs)` devient un refus qui PARLE.
  Celui-là appelle bien `tintSelected(s)`, donc « pris entier » y est exact.

Retirés : `arcVisibleRuban` (52 l.), le terme `arc > rayonCouvrant`, les champs
`arc`/`rayon` de l'anneau.

## 3. BLOQUANT 2 — RÉSOLU PAR SUPPRESSION, ET JE DIVERGE DE TA CONSIGNE

Tu demandais deux messages pour deux chemins. **J'en livre un seul, parce que le
second chemin n'existe plus.**

Ta mesure est ce qui le prouve : tu as vu `SÉLECTION 0 · #btn-sel-suppr présent
mais NON VISIBLE` **aux fentes de 11 et 12 px**, c'est-à-dire exactement là où le
critère d'arc refusait. Le repli « refus transverse + médiane dehors » n'était
atteignable QUE par lui. Le critère parti, `decoupeTransverseUtile` ne refuse
plus sur aucune géométrie du balayage, et ce repli redevient inatteignable.

J'ai d'abord écrit les deux messages (compteur `refusTransverse`, phrase « la
coupe en biais serait passée sous le seuil de visibilité »). **Puis je les ai
retirés** : je ne savais pas déclencher la phrase, donc je ne savais pas la
tester, et livrer une chaîne d'interface non exercée est précisément le
mécanisme de `f9b7305`. Le drapeau `transverseInvisible`, le compteur et la
phrase partent avec leur cause. La raison est écrite au site, avec ta mesure.

**Si tu préfères garder la phrase en dette plutôt que la retirer, dis-le — c'est
une ligne à remettre, et j'ai le texte.**

## 4. LES 4 PARQUÉS

| # | traitement |
|---|---|
| 1 · « zoom-INDÉPENDANT » sur-annoncé | **caduc** : la propriété décrivait le critère d'arc, qui n'existe plus. Le paragraphe est supprimé de `main.ts`, du banc et de ce rapport. |
| 2 · « transposition EXACTE de `decoupeUtile` » | **caduc**, même raison. Rien ne prétend plus transposer quoi que ce soit. |
| 3 · le sabotage doit nommer qu'il retire AUSSI la sonde | **résolu autrement** : le sabotage du banc refait est l'inverse — il RÉ-ARME le critère d'arc sur le build livré, la sonde restant en place. Il n'y a plus d'ambiguïté à lever. Chiffre ci-dessous. |
| 4 · la demi-largeur en VIRAGE SERRÉ, non mesurée | **MESURÉE**, avec la méthode de rendu : trait en « V » à 90° (deux branches de 14 points), lasso prenant la demi-largeur intérieure → **1 277 px rendus retirés**, découpe acceptée, 2 décisions à l'anneau. C'est un cas du banc. |

## 5. LE BANC, REFAIT SUR LE RENDU — 11 OK · 0 KO · 3 CP tombées

Il a changé d'INSTRUMENT, et c'est tout son propos. Ses deux cas décisifs d'hier
(12 px « refusée » / 14 px « passante ») passaient au vert et ne prouvaient rien.

Ce qu'il affirme maintenant, dans l'ordre : la frontière est tenue par
`mordLaLargeur` en amont (10 px → anneau VIDE et **silence**) · à 11 px la
découpe retire **230 px** · **de 11 à 26 px l'image d'arrivée est la MÊME**
(`b8d92e2c` des deux côtés) · à 60 px la mesure repart (**921 px**,
`f1571f7e`) · la demi-largeur passe (**5 200 px**) · **en virage serré aussi**
(**1 277 px**) · l'anneau a tourné et **6 décisions sur 6 valent `visible: true`**
— dit tel quel, parce qu'un garde qui ne refuse rien doit l'annoncer.

**SABOTAGE JOUÉ — le critère d'arc RÉ-ARMÉ** (worktree à part, `tsc` vert,
port dédié) : **8 OK · 3 KO · 3 contre-preuves qui tombent toujours**. Les trois
cas qui rougissent sont exactement les trois qui portent la thèse de la tranche :
« la fente de 11 px coupe » (elle ne coupe plus, −64 px), « LE PALIER »
(`5518fb7b` contre `b8d92e2c`), et « aucune décision n'est un refus » (5/6).
Aucun cas de prémisse ne bouge.

## 6. NON-RÉGRESSION — tout vert, T5 compris

`npm run build` ✓ (2,23 s) · `npx tsc --noEmit` vert sur T4 seul ET sur T4+T5.

| banc | base | résultat |
|---|---|---|
| `banc:garde-transverse` **REFAIT** | T4 | **11 OK · 0 KO · 3 CP** |
| `banc:garde-transverse` **SABOTÉ** (arc ré-armé) | T4 + sabotage | **8 OK · 3 KO · 3 CP qui tombent** |
| `banc:t3` | T4 | 11 OK · 0 KO · 3 CP |
| `banc:cout-lasso` | T4 | 6 OK · 0 KO · 2 CP |
| `banc:cout-lame` | T4 | 11 OK · 0 KO · 2 CP |
| `banc:plans-coupe` | T4 | 19 OK · 0 KO · 2 CP |
| `banc:plan-lame` (T5) | **T4+T5** | **13 OK · 0 KO · 2 CP** |
| `banc:garde-transverse` | **T4+T5** | 11 OK · 0 KO · 3 CP |
| `banc:t3` | **T4+T5** | 11 OK · 0 KO · 3 CP |

## 7. AUTO-CHECKLIST §2, POUR LE DIFF REFAIT

1. **Unités (n°50)** — il ne reste **qu'une seule comparaison** :
   `largeurHorsEmbouts(r) * sc > MORSURE_MIN_PX`, deux px ÉCRAN. Le couple
   arc/rayon en px de dessin, qui était l'autre monde, a disparu : il n'y a plus
   deux référentiels à ne pas croiser. L'anneau n'enregistre plus que `l * sc`,
   déjà en px écran, sous un nom qui le dit (`largeurPx`).
2. **État transitoire (n°49)** — le diff **RETIRE** le seul drapeau qu'il avait
   ajouté (`transverseInvisible`, porté par trait dans la boucle). Reste
   `rabattusInvisibles`, un `let` déclaré DANS `selectByLasso` : remis à zéro par
   construction à chaque geste, comme `rabattusParents` et `rabattusTroncons`. Ni
   montage, ni démontage, ni sortie de geste à honorer. L'anneau est un tampon
   borné à 32, jamais un état.
3. **TDZ (n°11)** — sans objet : rien d'ajouté à `clearSelection` ni à un
   callback de `tools.install`. `gardeTraceTransverse` est une `function` de
   module, hoistée, déclarée au-dessus de son unique appelant.
4. **Boucle de fond (n°33/50)** — sans objet, et **moins qu'avant** : le diff
   retire un critère de la décision de découpe, il n'en ajoute aucun. Rien n'est
   écrit dans une file de cuisson, aucun `append`/`remove` n'est déclenché. Le
   cycle « après convergence + 1 trait » est celui de `93418a7`.
5. **Fondu et geste (n°47/41)** — sans objet : aucun morceau ne naît ni ne
   disparaît par ce diff qui ne le faisait déjà. La seule chose qui change pour
   un morceau, c'est **qu'il naît là où T4 v1 l'empêchait de naître** — donc par
   le chemin ordinaire de `beginPreviewSplit`, pas par un chemin neuf.
6. **Vérité document vs rendu (n°48/43)** — inversé exprès, et c'est le sujet :
   les VERDICTS se prouvent sur le DOCUMENT (`state().decoupesEnAttente`,
   l'anneau du garde), mais la QUESTION « ce morceau se voit-il ? » n'a de
   réponse qu'au RENDU, et c'est là que le banc va la chercher. Les deux
   instruments sont nommés dans le banc et jamais l'un pour l'autre. Le seuil du
   banc (≥ 100 px retirés) est atteignable : la mesure rend 230, 921, 1 277,
   5 200.

## 8. RISQUES & QUESTIONS OUVERTES

- **Ce que je n'ai pas su fabriquer** : le régime où `decoupeTransverseUtile`
  refuse (rayon écran sous ~2,8 px, donc au dézoom). J'ai essayé par la caméra
  (`zoomAtDirect`) et par la brosse ; dans les deux cas `mordLaLargeur` refuse
  d'abord et l'anneau reste vide. **Ce garde peut donc être aussi mort que
  `f9b7305` l'avait laissé** — la différence est qu'aujourd'hui l'anneau permet
  de le DEMANDER, et que le banc l'affirme au lieu de le taire. Si tu veux la
  réponse, c'est une tranche « le garde transverse sert-il encore ? », pas
  celle-ci.
- **`decoupeTransverseUtile` est un refactor, pas un correctif.** `max > t` et
  `∃ l > t` décident pareil. Je le dis parce que la table de T4 v1 laissait
  croire à un durcissement.
- **BLOQUANT 2 est résolu par suppression, contre ta consigne littérale** (§3).
  Une ligne à remettre si tu préfères la dette à la suppression.
- **Le palier est une propriété de l'ÉCHANTILLONNAGE de la médiane**, pas du
  garde. Un jour où `rubansDepuisSections` échantillonnera plus fin, le palier
  rétrécira et le cas du banc mesurera un intervalle plus étroit — il imprime ses
  deux empreintes à chaque exécution, donc il le dira plutôt que de vieillir en
  silence (n°116). Mais **il faudra alors le relire** : c'est le seul cas du banc
  dont la borne haute (26 px) n'est pas une propriété du code testé.
- **Défaut vu, PAS corrigé** (protocole §1) : `bancs/banc-plans-coupe.mjs`
  imprime « doit tomber : doit tomber : » sur ses contre-preuves — le harnais
  préfixe déjà, et le cas re-préfixe. Cosmétique, hors sujet, hors diff. Mon
  banc refait ne le fait pas.
- **Non mesuré** : l'effet du retrait sur un document DENSE (`?seed=8000`). Le
  retrait ne fait que laisser passer des découpes que T4 v1 refusait, donc il
  peut créer plus de morceaux qu'hier sur une planche chargée. `banc:cout-lasso`
  (6 OK) et `banc:cout-lame` (11 OK) tiennent leurs bornes, mais ils ne mesurent
  pas ce régime-là.
