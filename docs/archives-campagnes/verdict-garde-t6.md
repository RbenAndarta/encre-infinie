BLOQUANT: non

# Garde — DÉCOUPE T6, la visée suit le rayon réel (`t6.patch` sur `146b1a3`)

Worktree jetable `scratchpad/wt-g6` (le mien, pas `wt-t6`), serveur Vite **5225**
(fermé en partant). `apply --check` vert, `tsc` vert, `npm run build` ✓ 2,14 s.
**Jeton de mesure** : charge 1 min entre **2,44 et 3,76** sur toutes les mesures,
jamais au-dessus de 4.

## Ce que je confirme

| mesure du rapport | rejouée |
|---|---|
| `banc:visee` 10 OK · 0 KO · 2 CP | **identique** |
| sabotage (= code d'avant T6) 6 OK · **4 KO** · 2 CP complaisantes | **identique** |
| neutralité : frontière **23 px** pour 24 attendus | **identique**, et **verte sur les DEUX builds** |
| frontières 15 px (réel 7,12) et 20 px (réel 12,62) | **identiques** |
| `×2,25` = 16 / 7,12 | **exact** |
| « jusqu'à 8,9 px plus près » = 16 − 7,12 = 8,88 | **exact**, et mesuré au geste : 8 px |
| `banc:verrou-gomme` 10/0/2 · `banc:visee-calques` 7/0/2 · `banc:gomme-ordre` 5/0/1 · `banc:t3` 11/0/3 | **identiques** |

Les quatre KO du sabotage sont bien les quatre qui portent la thèse, et le cas de
neutralité reste vert des deux côtés — c'est la preuve, pas l'affirmation, que le
régime normal n'a pas bougé.

## 1 · L'interpolation — continue, et pas un rayon de sommet déguisé

Vérifié à la lecture, et c'est une vraie lerp le long de la polyligne :
à `t = 1` sur le segment *i*, `rs = rq + br` ; `ar = br` en fin d'itération, donc
à `t = 0` sur le segment *i+1*, `rs = rq + ar = rq + br`. **Aucune discontinuité
aux sommets**, et le rayon utilisé est bien celui du point le plus proche
(le `t` est le paramètre de projection, clampé), pas celui d'un sommet.

**Cas dégénérés, tous sains** :
- **segment de longueur nulle** : `let t = len2 > 0 ? … : 0` — le ternaire est
  explicite, il n'y a pas de division par zéro et donc pas de `NaN` qui ferait
  échouer silencieusement toutes les comparaisons ;
- **morceau d'UN point** (`n === 1`) : traité à part, `r1 = rq + ar` ;
- **morceau vide** (`n === 0`) : la boucle ne tourne pas, `false` — inchangé.

Le piège que le rapport nomme est réel et bien fermé : `pts[i*3+2]` est une
PRESSION en régime normal et un RAYON en régime baké, et `ar` n'est lu que sous
`bake`.

## 2 · La neutralité du trait ordinaire — vérifiée deux fois, et chiffrée

**Le verdict ne change pas d'un bit.** 200 000 visées aléatoires sur un trait
ordinaire de 200 points, corps AVANT contre corps APRÈS : **0 écart de verdict**.

**Le coût, lui, n'est pas nul, et le voici.** Micro-banc sur la forme la plus
défavorable (240 000 appels de 200 points, visée si lointaine que la boucle va
TOUJOURS au bout — mesurer un cas qui sort au premier segment mesurerait la
sortie) :

```
AVANT : 137,4 ms · APRÈS : 139,1 ms
écart : +1,7 ms = +1,2 %  ·  0,035 ns par segment
```

Le rayon est bien hissé, mais le régime normal paie quand même **une lecture de
`pts[i*3+2]`, une branche et une affectation `ar = br` par segment** — parce que
`br` est lu inconditionnellement. Le rapport dit « ce n'est pas gratuit par
principe » sans le chiffrer ; le voilà : **1,2 % du pire cas de `strokeHitAt`**,
sur un chemin qu'`eraseAt` emprunte depuis `pointermove`. Rien à corriger à mon
sens — le dire suffit.

## 3 · La gomme sur un morceau fin — le geste réel, et mon avis de ressenti

⚠️ **Le mode par DÉFAUT de la gomme est PIXEL, qui ne passe jamais par
`eraseAt`** : ma première mesure a rendu « n'efface jamais » avant que je pose le
mode TRAIT. Le piège est consigné dans `banc-verrou-gomme` ; il vaut d'être
rappelé pour quiconque re-mesurera.

Morceau fin (rayon réel **7,12 px**, nominal 16, gomme 14), frontière
d'effacement mesurée par passages successifs :

| | frontière d'effacement |
|---|---|
| avant T6 | **28 px** (efface encore à 28, survit à 32) |
| avec T6 | **20 px** (efface encore à 20, survit à 24) |

**8 px plus près**, ce qui confirme l'annonce (8,88 prédits). **Mon avis pour le
gate : le risque que ça devienne AVARE est faible sur ce morceau-là.** À 20 px
d'une encre qui s'arrête à 7,12, la gomme mord encore **13 px au-delà de
l'encre** — sa propre tolérance (14) domine le rayon du morceau. Le régime à
surveiller est une PETITE gomme sur un morceau encore plus fin, où c'est le rayon
qui domine. Le chiffre part au dossier de gate quoi qu'il en soit.

## 4 · Le non-mesuré, joué — et il révèle L'AUTRE MOITIÉ DE L'HISTOIRE

Le rapport dit « non mesuré : la visée sur un morceau produit par la LAME ». Joué,
sur un trait à pression variable tranché par la lame ⌥ :

```
morceaux de lame : id2 réel 20,23 · id3 réel 28,80   (nominal 16,00)
frontière du morceau id3 :  avant T6 → 22 px     avec T6 → 36 px
```

Le mécanisme s'applique bien aux morceaux de lame — mais **dans l'AUTRE SENS**.
Sur un trait à pression, le rayon baké **DÉPASSE** la demi-épaisseur nominale
(28,80 contre 16,00), et T6 **ÉLARGIT** la visée de **14 px**. Autrement dit,
avant cette tranche il existait un anneau d'environ **7 px d'encre VISIBLE qu'on
ne pouvait pas cliquer** — et T6 le répare aussi.

Ce n'est pas un défaut : c'est plus juste dans les deux sens, et c'est la même
ligne de code. **Mais le rapport ne raconte qu'une moitié.** Son §7 prévient Reda
que « la gomme aussi se resserre » ; sur un morceau baké ÉPAIS elle devient au
contraire plus GOURMANDE (frontière ≈ 14 + 28,8 au lieu de 14 + 16). C'est le
risque de ressenti symétrique, et il n'est écrit nulle part. → **[PARQUÉ 6.a]** :
une ligne au §7 et un cas au banc (« réel > nominal ⇒ frontière plus large »),
avec les deux chiffres ci-dessus. Ma sonde le mesure déjà, contre-preuve incluse.

## 5 · La bbox — je n'ai PAS trouvé de mauvaise réponse, l'arbitrage tient

Tu demandais si la bbox large peut donner une MAUVAISE RÉPONSE et pas seulement
un coût. **Non, et la raison est dans l'ordre des tests.**

Dans `pileSousPointe`, `strokeHitAt` est évalué **AVANT** `dansPortee` : un
candidat que la bbox trop large fait entrer, mais que le test de visée rejette,
sort par le `return` du hit-test et **ne lève jamais `horsPortee`**. Il ne peut
donc pas produire de faux « quelque chose est hors portée » — c'était le seul
mécanisme par lequel une sur-inclusion aurait pu se voir dans une réponse plutôt
que dans un compteur. Et dans les deux branches d'`eraseAt`, `top` n'est affecté
qu'après un `strokeHitAt` vrai.

**Une réserve à porter avec l'arbitrage** : cette innocuité repose entièrement
sur le fait que `strokeHitAt` est exact — c'est-à-dire sur T6 lui-même. Les deux
décisions sont donc couplées : resserrer la bbox plus tard reste un autre sujet,
mais **relâcher `strokeHitAt` rendrait la bbox large fausse**, pas seulement
coûteuse. À écrire dans la tranche future.

## 6 · Prose (n°116/118)

Tous les chiffres du rapport re-mesurés sur CE build : les cinq lignes du tableau
de frontières, le 23/24 de neutralité, le ×2,25, le 8,88, les cinq bancs.
**Aucun chiffre de tête retrouvé.** Les deux « non mesuré » du §7 sont honnêtes ;
l'un des deux (la lame) est mesuré ci-dessus et rapporte plus que prévu.
