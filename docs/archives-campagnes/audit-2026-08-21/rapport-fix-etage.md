# RÉPARATION DE `bancs/banc-etage.mjs` — rapport

Base : `1f19740` (branche `vague10-theme`), worktree `/tmp/wt-fix-etage`, serveur
`http://localhost:5312`. **Un seul fichier touché : `bancs/banc-etage.mjs`.**
`src/` n'a été modifié QUE pour les sabotages, et restauré après chacun
(`git status --porcelain -- src` vide, vérifié à la fin de chaque rejeu).
Aucun commit. Check de non-régression par symbole :
`git log --oneline 1f19740..HEAD -- bancs/banc-etage.mjs` → **vide** (personne
n'a committé sous moi ; rien à re-tisser).

## 1. Résumé du diff

`bancs/banc-etage.mjs`, +443 / −26 lignes. Cinq correctifs d'instrument :

1. **§ 9 + § 9bis (fenêtre saturée)** — la prose fausse (« mesuré à 0/72541 des
   DEUX côtés », « rend 0 px d'encre à 5·10⁹ ») est remplacée par ce que le
   témoin dit vraiment (72541/72541 = 100 % aux trois zooms), et le cas dit
   désormais ce qu'il ne peut PAS voir. Un § 9bis neuf mesure un **bord** en le
   SUIVANT palier par palier (×4, recentré à chaque pas) : prémisse de
   non-saturation **assertée** (40-60 % de remplissage), puis oracle sur la
   bande ET sur la **dérive** du taux à travers la bascule.
2. **§ 6 (refus de rebasage hors racine)** — le cas exerce maintenant le premier
   garde SEUL : `panBy(1e13)` fabrique `node ≠ 0` **avec** un produit au-dessus
   du seuil (prémisse assertée), le refus est lu, et le retour de pose est
   mesuré (le cas range ce qu'il a sorti).
3. **§ 11ter (la règle des `nd`, neuf)** — un document à trois `nd` (`1`, `"1"`,
   `7`) est écrit dans IndexedDB puis **rechargé par le vrai chemin** ; le cas
   lit les `nd` relus et `ndInconnus`.
4. **§ 11 (nœuds illisibles)** — l'ancien cas est retitré sur ce qu'il vérifie
   (« ne LÈVE pas »), et un cas neuf asserte l'**ensemble exact** des entrées
   acceptées (id, parent, ox, oy) + la composabilité de la chaîne.
5. **§ 7b (produit surveillé)** — la caméra est **réellement translatée** (3 pans
   de 400×250 px) des deux côtés de la bascule, avec une prémisse qui asserte
   que la version fausse dépasserait le seuil ; la prose porte le chiffre mesuré
   au lieu d'un « ≈ 1,2·10¹³ » jamais mesuré.

## 2. Auto-checklist § 2 du protocole (adaptée : le diff est un BANC)

- **Unités (n°50)** — trois comparaisons neuves. (a) `produit ≥ seuil` : les deux
  membres viennent de la même sonde `etageCam()` (`produitRebase` /
  `seuilRebase`), donc px écran contre px écran. (b) `produitFaux = produit ×
  (zoomTotal / zoomLocal)` : le facteur est SANS dimension (rapport de deux
  zooms du même instant), donc `produitFaux` reste en px écran — et il n'est pas
  une recopie de la formule de production (n°66), il se dérive de sa sonde.
  (c) `ecartPx` et le pan du suivi de bord : `panDirect` prend des **px écran**,
  `c.x` est en unités de racine, et l'écart est multiplié par `c.zoom` (le zoom
  TOTAL, l'accesseur composé) pour redescendre en px écran. Le taux de
  remplissage est un rapport de pixels d'image sur la même fenêtre.
- **État transitoire (n°49)** — aucun drapeau ajouté au produit. Côté banc, trois
  états sortis sont RANGÉS, et le rangement est mesuré, pas supposé (n°102) :
  (a) le `panBy(1e13)` du § 6 est annulé dans le MÊME `page.evaluate` (aucune
  frame ne voit cette pose) et le cas asserte la pose rendue (`0.0e+0 px écran`
  mesuré) ; (b) les 3 pans du § 7b sont annulés dans le même evaluate (produit
  résiduel mesuré à 1,6·10⁻¹³) ; (c) le § 9bis laisse la caméra à la butée et le
  § 10 rouvre par `planter()`, qui recharge la page. Le § 11ter laisse la page
  sans `?seed` : les contre-preuves qui suivent rouvrent en `?seed=1` (mesuré :
  elles tombent toujours correctement).
- **TDZ (n°11)** — sans objet : aucune ligne de `src/main.ts`, aucun callback de
  `tools.install`, aucune variable de `clearSelection`. Les constantes neuves
  (`BORD_*`, `PAN_SEUIL`, `PANS_MESURE`) sont déclarées avant usage dans un
  module ESM joué de haut en bas.
- **Boucle de fond (n°33/50)** — pas de recuisson touchée. La seule boucle
  ajoutée est celle du suivi de bord : bornée à 40 tours, avec **trois** sorties
  nommées et comptées (encre absente, bord hors fenêtre, zoom qui ne monte plus
  malgré un palier demandé — c'est celle-ci qui a parlé, à la butée 10¹¹). Elle
  ne peut pas tourner en rond : chaque tour demande un ×4 et sort si le zoom
  stagne.
- **Fondu et geste (n°47/41)** — sans objet côté fondu. Côté geste : le § 11ter
  dessine trois traits par `geste()` CDP après un contrôle `obstacle()` (le banc
  crie si l'UI intercepte), et les attentes sont des ms RÉELLES (`dodo`), dont
  2 500 ms pour laisser passer l'autosave débouncée à 800 ms — la prémisse
  vérifie ensuite que les 3 traits SONT dans la base, elle ne le suppose pas.
- **Vérité document vs rendu (n°48/43)** — le § 11ter prouve sur le DOCUMENT
  (`strokes[].nd`, `noeuds().ndInconnus`), jamais sur une structure de rendu. Le
  § 9bis mesure l'image, mais par l'EXPORT (n°121, jamais l'écran) et sur une
  fenêtre dont la non-saturation est assertée avant l'oracle (n°123) ; ses seuils
  sont posés entre les deux colonnes de l'A/B que ce banc joue (n°107 : 0,502
  livré contre 0,249 clip désarmé), pas importés d'ailleurs.

## 3. `npm run build`

**Vert** (`tsc && vite build`, `✓ built in 2.03s`, code 0) sur l'arbre final —
`src/` y est intact, le diff ne touche que `bancs/`.

## 4. Rouges vus (chaque cas réparé a montré le sien)

Sabotage appliqué à `src/` dans le worktree, banc rejoué, sabotage retiré.
Chaque ligne est la mesure imprimée par le banc.

| sabotage | cas qui rougit | mesure |
|---|---|---|
| `camera.ts` : `if (this.node !== 0) return null` supprimé | « et hors racine le REBASAGE SE REFUSE » | `rebase {"dx":0,"dy":0}` au lieu de `null` — 43 OK / 1 KO |
| `camera.ts` : `m * Math.max(this.zoom, this.tzoom)` (la version fausse annoncée) | « le produit surveillé … reste DANS son unité » | `racine 1.20e+3 → étage 1 5.15e+12` contre un seuil de 1e+12 — 42 OK / 2 KO |
| `etage.ts` : contrôle `this.get(n.parent) === undefined` retiré | « …et il ne fait pas perdre les BONS » | `acceptées 1←99@0.5,0.5 …` et `chaîne false` — 43 OK / 1 KO |
| `main.ts` : `ndRestaure(r.nd)` → `(r.nd ?? 0)` (mutant **compilable**, `tsc` vert) | « la règle … est APPLIQUÉE au chargement » | `nds [1,"1",7] (number/string/number) · ndInconnus 0` — 43 OK / 1 KO |
| `main.ts` : `clipFenetreActif = false` | § 9bis, les DEUX cas | dernier palier `18064/72541` (0,249) et dérive `0.253` — 42 OK / 2 KO |

Un rouge INATTENDU est apparu en cours de route, et c'est le banc qui avait
tort : `nds [1,null,null]`. Cause mesurée : le record ne porte le champ `nd` que
s'il est non nul (`...(nd !== 0 ? { nd } : {})`) — « rabattu sur la racine » se
lit donc « absent OU 0 ». Le cas lit maintenant `s.nd ?? 0` et relève le TYPE à
part (c'est lui qui trahirait une chaîne). Le produit n'a pas été touché.

## 5. Ligne de base finale — sur les DEUX bases

`ENCRE_URL=http://localhost:5312 npm run banc:etage` :

```
── 44 OK · 0 KO · 2 contre-preuve(s), 0 ratée(s)
✓ vert, contre-preuves jouées
```

Idle CPU 89,8 % au relevé, sous jeton, serveur 5312, `src` propre. Aucun rouge
du produit n'est apparu : les cinq défauts étaient bien dans l'INSTRUMENT, pas
dans le moteur.

**Le 36 → 44 est un décompte de cas AJOUTÉS, pas un changement de verdict.** La
ligne de base d'avant (36 OK · 0 KO · 2 contre-preuves, relevée par la campagne
de sabotage) et la mienne sont toutes deux vertes ; **aucun cas n'a été
supprimé** — les trois cas réparés sur place ont été renforcés, pas remplacés, et
celui des compteurs de nœuds a été RETITRÉ sur ce qu'il vérifie réellement. Les
huit cas neufs, un à un :

| § | cas ajouté | ce qu'il tient |
|---|---|---|
| 6 | prémisse · le refus est exercé DANS SA CONDITION PROPRE | `node ≠ 0` **et** produit ≥ seuil — sans elle, le second garde répond à la place du premier |
| 7b | prémisse · la translation donne au cas la PLACE de rougir | `|centre| ≠ 0` et la version fausse dépasserait le seuil |
| 9bis | prémisse · le suivi de bord tient …, et sa fenêtre NE SATURE PAS | 10 paliers, remplissage 40-60 % |
| 9bis | le BORD de l'encre reste franc et centré à travers les bascules | 3 paliers après bascule + dérive < 0,05 |
| 11 | …et il ne fait pas perdre les BONS | l'ENSEMBLE exact des entrées acceptées + la chaîne se compose |
| 11ter | prémisse · un document PORTANT des `nd` est bien écrit sur le disque | 3 traits en base, `nd` posés |
| 11ter | prémisse · le document est bien RELU | 3 traits, table de 2 |
| 11ter | la règle … est APPLIQUÉE au chargement — et rien n'est jeté | `nds [1,0,0]`, `ndInconnus 1`, aucun `nd` non numérique |

**Et rejoué sur le HEAD qui a avancé pendant le travail.** Le dépôt est passé de
`1f19740` à `fb9c1a4` (deux commits, dont `e72686d` qui touche `src/camera.ts` et
`src/chunkfield.ts` — le chemin chaud de la boucle de layout). `banc-etage.mjs`
y est **bit-identique** (même sha256 des deux côtés), donc le patch s'applique
tel quel ; un second worktree (`/tmp/wt-fix-etage-2`, retiré depuis) a rejoué le
banc sur `fb9c1a4` : **44 OK · 0 KO · ✓ vert**, `npm run build` vert, et les
mesures sont identiques au chiffre près (produit `1.20e+3`, bord `36421/72541`,
dérive `0.000`, `nds [1,0,0] · ndInconnus 1`). Les deux commits du lead ne
déplacent rien de ce que ce banc mesure.

## 6. Besoins `src/` à remonter au lead — AUCUN

Les cinq correctifs se sont faits entièrement côté banc. En particulier :
- le premier garde de `rebaseIfNeeded` **est** exerçable depuis le banc, contre
  ce que le cas voisin laissait croire : `panBy` écrit la cible en deltas sans
  passer par `racine()`, donc `node ≠ 0` et produit ≥ seuil coexistent
  (mesuré : `node 1 · produit 1.00e+13 / seuil 1e+12`) ;
- le contenu de la table des nœuds **est** lisible sans toucher à la sonde : le
  banc construit une `TableNoeuds` neuve depuis la page
  (`camera.table.constructor`) et lit `entrees()` / `chaine()` ;
- la voie IndexedDB **est** pilotable de bout en bout (base trouvée par
  `indexedDB.databases()` plutôt que devinée, et le banc DIT laquelle).

## 7. Risques et réserves (ne rien lisser)

1. **La couverture du clip de T3 par ce banc vaut UN palier.** Le zoom s'arrête
   à la butée du document (`RATIO_MAX × maxDrawZoom` = 10¹¹ sur une planche
   tracée à zoom 1, mesuré), et c'est exactement là que le clip commence à
   compter : désarmé, il ne change RIEN aux neuf premiers paliers. C'est la
   **dérive** (0,253 contre un seuil de 0,05) qui porte le rouge, la bande de
   remplissage ne le voyant que de 0,249 contre 0,40. Le garde du clip reste
   `bancs/banc-zoom-profond.mjs`. Écrit dans le commentaire du § 9bis.
2. **La liste des 14 entrées est écrite DEUX fois** — dans `noeudsSelfTest`
   (`src/etage.ts`) et dans le nouveau cas du § 11. C'est un jumeau qui peut
   dériver (n°66). Je l'ai assumé plutôt que d'enrichir la sonde (interdit de
   toucher `src/`) : le cas neuf exerce le vrai `charger()` avec SES entrées, ce
   qui est plus fidèle qu'une sonde qui rendrait un verdict pré-mâché — mais si
   quelqu'un change la liste de `noeudsSelfTest`, les deux cas ne parleront plus
   de la même chose. Une sonde rendant le contenu de la table du self-test
   fermerait proprement la question (**demande `src/` possible, non faite**).
3. **Le § 11ter allonge le banc** de ~15 s (trois gestes + 2,5 s d'attente
   d'autosave + un rechargement) et il écrit dans IndexedDB du contexte
   navigateur. Le contexte est neuf à chaque run (`newContext`), donc rien ne
   fuit d'un run à l'autre ; mais un futur cas qui ouvrirait un document sans
   `?seed` APRÈS lui hériterait de ces trois traits trafiqués.
4. **`BORD_TAUX` est posé sur un A/B à UNE planche** (`?seed=1`, trait de
   pinceau 24 px tracé à zoom 1). Le taux mesuré ne bouge pas d'un pixel sur dix
   paliers et six rejeux, mais je n'ai pas balayé d'autres géométries de bord
   (bord oblique, embout rond) : un bord non horizontal ne rendrait pas 0,502.
   Le § 9bis suit le bord SUPÉRIEUR d'un trait horizontal, et rien d'autre.
5. **Le cas « pan LONG à l'étage » (§ 7c) n'a pas été touché** — il reste ce
   qu'il était : un cas qui lit le `null` du SECOND garde, avec sa prémisse. Ce
   n'était pas dans mon périmètre et il n'est plus le seul à parler du refus.
6. Je n'ai **pas** re-gelé `bancs/ligne-de-base-etage.json` : aucun correctif ne
   l'exigeait, et le re-geler sur le build courant tuerait le § 2 (le témoin doit
   venir du build NU `78dfc74`).

## 8. Ce que je n'ai pas pu vérifier

Le banc visuel/ressenti (navigateur piloté à la main par Reda) : je n'y touche
pas et je n'affirme rien à son sujet. Ce diff ne modifie aucune ligne de `src/`,
donc il ne peut rien changer au ressenti ; ce qu'il change, c'est ce que le banc
est capable de VOIR.
