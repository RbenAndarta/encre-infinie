BLOQUANT: oui

# Garde adverse — DÉCOUPE T4, le garde d'arc en grandeur transverse (`93418a7`)

Worktree jetable `scratchpad/wt-t4`, `tsc` + `npm run build` VERTS, serveur Vite
**5221** (fermé en partant). `git apply --check` vert.

## Ce que je confirme — tous les bancs et toutes les mesures du rapport

| mesure | annoncée | rejouée |
|---|---|---|
| `banc:garde-transverse` | 11 OK · 0 KO · 3 CP | **identique** |
| sabotage = garde d'avant T4 | 2 OK · **9 KO** · 3 CP complaisantes | **identique**, à une condition (ci-dessous) |
| `banc:t3` cas 8 (FILET) et 9 (embout) | intacts | **intacts** (11 OK · 0 KO · 3 CP) |
| `banc:cout-lasso` | 6 OK · 2 CP, ≤ 100 / ≤ 120 ms | 6 OK — **70,6 ms** et **77 ms** |
| `banc:cout-lame` | 11 OK · 2 CP | **identique** |
| marges du seuil | **0,60** et **1,48** px | **identiques**, rayon 13,1 des deux côtés |
| arc refusé / arc passant | 12,50 / 14,583 | **identiques** |

**Le « 2 OK · 9 KO » n'est reproductible que sur un VRAI build d'avant T4** — avec
la sonde `decoupeGardeTransverse` RETIRÉE. Si l'on ne retire que le critère d'arc
en gardant la sonde, c'est **3 OK · 8 KO · 2 CP complaisantes** (mesuré). Le
chiffre du rapport est juste ; il mérite de nommer son sabotage, parce que le
mécanisme `sondeAbsente` est précisément ce qui fait la différence.

**Unités (question 4) — RAS, vérifié ligne à ligne.** `visible(i)` compare
`2 × p[i*3+2] × sc` (diamètre, px écran) à `MORSURE_MIN_PX` (px écran) ;
`l * sc > MORSURE_MIN_PX` avec `largeurHorsEmbouts` qui rend bien `rmax × 2` en
px de dessin (`transverse.ts:1292`) ; `arc > rayonCouvrant` compare deux
longueurs en px de dessin. **Aucune comparaison ne croise** les deux mondes.
Les bornes `i0`/`i1` et l'exclusion `capStart`/`capEnd` sont identiques à celles
de `largeurHorsEmbouts` — la cicatrice de `f9b7305` est bien reprise des deux
côtés.

**Le compteur `rabattusInvisibles` (question 3) — RAS.** Il est déclaré `let`
DANS `selectByLasso` (`main.ts:5938`), donc remis à zéro par construction à
chaque geste, comme `rabattusParents` et `rabattusTroncons` : il n'y a pas de
sortie n°49 à chercher, il n'a pas de cycle de vie propre.

**Le silence du lasso raté — RAS, rejoué.** Fente de 8 px : anneau vide, aucune
découpe, aucun toast, aucune ligne de console. J'ai ajouté 10 px : même silence.
La séparation des deux refus longitudinaux (non-événement muet / refus de
visibilité parlant) est correctement écrite.

---

## BLOQUANT n°1 — LE SEUIL TOMBE AU MILIEU D'UN PLATEAU OÙ RIEN NE CHANGE

C'est la découpe VOULUE que tu demandais de chercher. Elle existe, et elle se
mesure **au pixel rendu**, sur la scène du banc lui-même (surligneur 40, médiane
y = 480, fente verticale mordant par le bas depuis y = 481).

Protocole : sur un build où le critère d'arc est retiré (donc où toutes les
fentes coupent), je joue la fente, je matérialise et supprime le morceau par le
bouton `#btn-sel-suppr`, et je compte l'encre RENDUE dans une fenêtre de
140 × 120 px (16 800 px) avant et après.

| fente | encre RETIRÉE (px rendus) | arc | verdict T4 |
|---|---|---|---|
| 8 px | — (refusé avant par `mordLaLargeur`) | — | refusé, muet |
| 10 px | — (idem) | — | refusé, muet |
| **11 px** | **228** | 11,98 | **REFUSÉ** |
| **12 px** | **228** | 12,50 | **REFUSÉ** |
| **13 px** | **228** | 13,54 | **passe** |
| **14 px** | **228** | 14,58 | **passe** |
| 16 px | 228 | 16,67 | passe |
| 20 px | 228 | 20,83 | passe |
| 26 px | 228 | 27,08 | passe |

Et les images d'arrivée ne sont pas « comparables » : elles sont **identiques au
bit**. Diff pixel à pixel de `11-apres` contre `12`, `13`, `14`, `16`, `20`,
`26` : **0 pixel différent sur 16 800**, à chaque fois.

L'instrument n'est pas saturé — au-delà du plateau la mesure repart :
**40 px → 490**, **60 px → 917**, **90 px → 1 817** px d'encre retirés.

**Conclusion mesurée : T4 coupe en deux un intervalle (11 → 26 px) dans lequel le
résultat visible du geste est le même dessin, exactement.** Il refuse à 11 et
12 px une découpe dont l'effet à l'écran est celui, au bit, de la découpe qu'il
accepte à 13 px. Sur ce trait-là, `arc > rayonCouvrant` ne sépare donc pas le
visible de l'invisible — il sépare deux gestes qui rendent la même image.

Et le message le dit à l'envers : **« la lamelle découpée aurait été
invisible »**, sur un morceau dont la suppression retire 228 pixels d'encre.
C'est la définition du travail détruit d'avance, et c'est une phrase fausse.

**Ce que je ne prétends pas** : que le critère soit mauvais partout. Sa forme
(`arc > rayon du disque de coupure`) est la bonne intuition, et elle est juste
sur les deux cas extrêmes du tableau du rapport. Ce qui est mesuré ici est que
**le seuil est mal placé** : sur la scène de référence du banc, il tombe au
milieu d'un palier, pas à sa frontière. La frontière visible réelle, sur cette
scène, est entre **10 et 11 px** — et elle est déjà tenue par `mordLaLargeur`.

**Piste de correction** : recaler le seuil sur ce que la mesure de rendu donne
(ici, `arc > rayonCouvrant` mordrait au bon endroit avec un rayon divisé par
~2 — `2·rayon` étant la longueur au-delà de laquelle les disques voisins cessent
de recouvrir), ou bien renoncer au second critère sur le ruban PRIS et ne le
garder que là où `decoupeUtile` le porte déjà. Dans les deux cas, le banc doit
encadrer le seuil **par une mesure de rendu**, pas seulement par l'arc : ses
deux cas décisifs (12 / 14) rendent aujourd'hui la même image, donc ils ne
prouvent pas ce que leur titre annonce.

## BLOQUANT n°2 — LE TOAST ANNONCE UNE ACTION QUI N'A PAS EU LIEU

Sur le chemin même que T4 ouvre (refus transverse + médiane entièrement dehors),
mesuré à chaque fente refusée (11 et 12 px) :

```
enAttente 0 · SÉLECTION 0 · #btn-sel-suppr : présent mais NON VISIBLE
toast : « 1 trait pris entier — la lamelle découpée aurait été invisible »
```

**Rien n'a été pris.** Ni entier, ni en partie : la sélection est vide, la barre
d'actions de sélection n'est même pas affichée. Le code le dit lui-même — ce
chemin fait `continue` sans `tintSelected(s)` (`main.ts:6270-6273`), contrairement au
refus longitudinal quinze lignes plus bas, qui lui appelle bien `tintSelected(s)`
et pour lequel « pris entier » est exact.

Le message est donc faux **deux fois** sur ce chemin : sur ce qui a été pris, et
sur ce que la lamelle aurait valu. Un utilisateur qui lit « 1 trait pris entier »
cherche sa sélection ; il n'y en a pas.

**Correction** : deux messages pour deux chemins. Le repli longitudinal garde le
sien ; le repli transverse à médiane dehors doit dire ce qui s'est passé — « rien
retiré : la coupe serait passée sous le seuil de visibilité » — sans affirmer une
prise. Les deux compteurs sont déjà séparés dans l'esprit du diff (leçon n°117
invoquée pour les refus) ; il manque de séparer aussi la PHRASE.

---

## [PARQUÉ]

1. **La propriété « zoom-INDÉPENDANT » est sur-annoncée** (rapport §« Une
   propriété à connaître », et le même paragraphe dans `main.ts`). Les UNITÉS
   sont homogènes et jamais croisées — c'est vrai et je l'ai vérifié. Mais la
   DÉCISION ne l'est pas : `arc` n'additionne que les segments qui passent
   `2·r·sc > MORSURE_MIN_PX`, un filtre en px ÉCRAN. Sur un ruban dont la
   largeur traverse le pixel (coupe oblique, trait en fuseau), l'arc — donc le
   verdict — change avec le zoom. Raisonné, **pas exhibé** : sur la scène du
   banc le ruban est de largeur constante (26,2 px écran), donc il bascule d'un
   bloc et le cas ne se distingue pas. À écrire tel quel plutôt qu'à corriger.
2. **« Transposition EXACTE de `decoupeUtile` » vaut pour la comparaison, pas
   pour le quantificateur.** `decoupeUtile` ne teste QUE les tronçons extérieurs
   (`if (r.inside) continue`, `main.ts:5223`) et documente explicitement que le
   cas symétrique est **assumé non couvert**. `decoupeTransverseUtile` exige
   `prisVisible && resteVisible` — il applique donc le critère d'arc au ruban
   PRIS aussi. L'exigence des deux côtés préexiste à T4 (elle était déjà sur la
   largeur), mais l'étendre à l'arc est un durcissement qui n'est pas celui du
   garde source.
3. **Le sabotage du rapport mérite d'être nommé** : « 2 OK · 9 KO · 3 CP » exige
   de retirer AUSSI la sonde exposée. Guard reverti + sonde gardée : 3 OK · 8 KO
   · 2 CP (mesuré). Sans cette précision le chiffre n'est pas reproductible.
4. **Non mesuré, et je le dis** : la demi-largeur en VIRAGE SERRÉ. Les deux
   autres pièges que tu nommais sont mesurés et SAINS — le ruban de surligneur
   épais (c'est la scène du banc : demi-largeur, arc 340,4, rayon 0, passe) et le
   morceau à pression en fuseau (ses deux bouts sont des embouts ronds, donc
   `rayonCouvrant = 0` et le critère ne peut pas mordre). Le virage relève de la
   même famille que le plateau mesuré ci-dessus : un copeau pris au milieu du
   trait, dont les deux bouts sont de vraies coupures.
