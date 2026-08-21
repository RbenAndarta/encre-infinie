# RÉPARATION DE `bancs/banc-etage.mjs` — RAPPORT DELTA v2

Réponse au BLOQUANT ×2 de la garde adverse. Base : **e3c55d2** (le HEAD avait
avancé de deux commits ; `bancs/banc-etage.mjs` n'y a pas bougé —
`git log 1f19740..e3c55d2 -- bancs/banc-etage.mjs` est vide, sha256 identique).
Worktree jetable `/tmp/wt-fix-etage-3` (retiré), serveur 5312, un seul bloc de
jeton pour les six rejeux. Toujours **aucune ligne de `src/`** au patch, aucun
commit.

Chiffres exacts du diff (C4, corrigés) : **+575 / −26**, fichier livré de
**1 748 lignes**, patch de 678 lignes. (Le rapport v1 annonçait +443/−26 : c'était
le compte AVANT les correctifs de la v2.)

## B2 — le membre infalsifiable est devenu le discriminant

Le fond du reproche était juste, et j'ajoute ce que la garde n'a pas eu à dire :
mon commentaire portait **deux chiffres que rien n'avait mesurés** (« ~10⁻³ px
écran, mesuré » alors que la sortie imprimait `0.0e+0` ; « ~10³ px de saut »
impossible sous `panBy`). C'est le motif n°116, dans un commentaire que je
venais d'écrire — donc n°118 aussi.

Correctif (option (b) tranchée par le lead) : `panBy` → **`panDirect`**, qui
écrit la cible PUIS la valeur rendue (`_x = _tx`), sans traverser `racine()` —
`node` reste donc à l'étage et le cas peut rougir. L'offset qu'un rebasage
retrancherait est alors réel. A/B mesuré, sur le banc livré :

| build | `rebase` | `ecartPx` |
|---|---|---|
| livré | `null` | **0,0 px écran** (l'aller-retour est exact) |
| garde `node !== 0` retiré | `{dx: 7158278826666.667, dy: 0}` | **1,0·10¹³ px écran** |

Le seuil de 0,05 px est désormais posé entre ces deux colonnes (n°107), et le
commentaire ne porte plus que ces chiffres-là. Le cas rougit sur **les deux**
membres au lieu d'un seul.

## B1 — traçabilité : six sorties, un seul banc, un manifeste

Les six runs (ligne de base + cinq sabotages) ont été rejoués **dans le même
bloc, sur le banc final**, et `scratchpad/v2/manifeste.txt` rattache chaque
sortie à quatre empreintes : sha256 de la sortie, sha256 du **banc** joué (le
même partout : `debbb6e…`), sha256 du **src** joué (il change avec le sabotage,
donc il prouve que le sabotage était bien en place), et l'idle CPU du run.
`fix-etage.SHAS.txt` porte le tout et **marque explicitement les sorties de la
v1 comme périmées** (banc antérieur : `panBy`, `BORD_TAUX` 30-70 %, résidu 1e-6).

| run | bilan | rouge |
|---|---|---|
| sain | **44 OK · 0 KO · 2 CP** | — |
| garde | 43 OK · 1 KO | « hors racine le REBASAGE SE REFUSE » |
| produit | 42 OK · 2 KO | « le produit surveillé … » + son voisin (§ 7c), déjà rouge avant |
| parent | 43 OK · 1 KO | « …et il ne fait pas perdre les BONS » |
| ndappel | 43 OK · 1 KO | « la règle … est APPLIQUÉE au chargement » |
| clip | 43 OK · 1 KO | « le BORD de l'encre reste franc … » (l'oracle SEUL) |

Idle CPU : **cinq runs entre 94,3 et 96,5 %, le run clip à 48,8 %** — mon
« entre 94,8 et 96,5 % sur les six » était démenti par mon propre manifeste
(F1 de la garde delta, vérifiée ligne à ligne : sain 95,33 · garde 95,71 ·
produit 96,49 · parent 94,76 · ndappel 94,28 · **clip 48,76**). Ce run reste
recevable — il est au-dessus du plancher de 35 % que le jeton fixe aux bancs
déterministes — et surtout ses chiffres sont ceux du run clip v1 joué au calme,
**au pixel près** : `18064/72541` et dérive `0,253` des deux côtés. Le verdict
ne doit rien à la charge.

## Les petites, une à une

- **C1** — la prémisse du § 11ter **relit le store** après `tx.oncomplete`
  (transaction `readonly` séparée) et asserte les `nd` **relus** :
  `surDisque === ["1", "\"1\"", "7"]`, types compris. Elle ne recopie plus le
  tableau qu'elle vient d'écrire.
- **C2** — `butee` est **imprimé palier par palier** à côté du taux (`[butée]`),
  et la phrase « `butee` restant faux à ce palier-là » a disparu : le commentaire
  dit maintenant que la boucle s'arrête sur le zoom qui ne monte plus (le seul
  critère qui ne dépend d'aucune sonde) et que le drapeau est imprimé pour que
  la sortie dise elle-même s'ils s'accordent.
- **C3** — « un ordre de grandeur des deux côtés » remplacé par la marge vraie :
  **×5,1 côté défaut** (0,253 pour un seuil de 0,05) et **zéro exactement** côté
  livré.
- **C5** — `panMesure` rend le **résidu** et le cas l'imprime :
  `résidus racine 0.0e+0 / étage 1.6e-13 px écran`. Il est aussi **asserté**,
  mais avec un seuil lâche (10⁻²) et pour une raison écrite au commentaire : sur
  le premier rejeu, ce membre à 10⁻⁶ faisait tomber la PRÉMISSE en même temps
  que son oracle sous le sabotage du produit (résidu lu ×2³² = 6,8·10⁻⁴ — le
  même résidu physique, à travers une sonde fausse). Trois colonnes au
  commentaire : 1,6·10⁻¹³ livré, 6,8·10⁻⁴ sonde sabotée, ≈1,2·10³ rangement
  réellement raté.
- **C7** — la prémisse du § 9bis passe en non-saturation **large**
  (`BORD_PLACE = [0,05 ; 0,95]`), la bande fine restant à l'oracle
  (`BORD_TAUX = [0,4 ; 0,6]`). Vérifié sur la sortie : sous le clip désarmé, la
  **prémisse reste verte** (0,249 est dans la bande large) et **seul l'oracle
  rougit** — « le produit a changé », et non « le banc n'a pas pu mesurer ».
- **C6** — aucune action, comme convenu.

## Ce qui n'a pas changé depuis la v1

Les cinq réparations de fond, les huit cas ajoutés (36 → 44), et les trois
réserves du rapport v1 : couverture du clip limitée à un palier (butée du
document à 10¹¹), liste des 14 entrées écrite en deux endroits, § 9bis qui ne
suit qu'un bord horizontal sur une seule planche. `npm run build` **vert** sur
l'arbre final (`tsc && vite build`, `✓ built in 2.37s`).

## Ce que je n'ai pas vérifié

Le banc visuel/ressenti : hors de ma portée, et le diff ne touche aucune ligne
de `src/`, donc il ne peut rien changer au ressenti.
