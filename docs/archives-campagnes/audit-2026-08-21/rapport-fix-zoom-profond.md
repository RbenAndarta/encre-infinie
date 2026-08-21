# Réparation de `bancs/banc-zoom-profond.mjs` — rapport

Auteur : agent `fix-zoom-profond`. Worktree jetable `/tmp/wt-fix-zoom-profond`,
serveur `npx vite --port 5311` (jamais 5173). **Aucune ligne de `src/` modifiée**
(`git status --porcelain -- src/` = 0 ligne au gel). **Aucun commit.**

**Deux campagnes de mesure, deux bases.** La première (jeton 11:45:28 → 12:00) a
porté les correctifs 1 à 4 sur `1f19740`. La seconde (jeton 12:25:39 → fin) a
porté le **correctif 5** que tu as ajouté, les deux retouches que tu as demandées
sur les correctifs 3 et 4, et **la ligne de base entière rejouée sur `fb9c1a4`**
— la tête actuelle de `vague10-theme`. J'ai déplacé la base exprès : `e72686d`
touche la boucle de layout que mes deux chiffres de coût mesurent, et une mesure
se rejoue sur le build qui la porte (leçons n°116/118/119). Tous les chiffres de
ce rapport datés « final » sont donc de `fb9c1a4`.

- Patch gelé : `scratchpad/fix-zoom-profond.patch` (un seul fichier ; v2 après garde adverse).
- Empreintes : `scratchpad/fix-zoom-profond.SHAS.txt`.
- Ligne de base finale brute : `scratchpad/ligne-de-base-finale.txt`.
- Les 6 passes de stabilité du correctif 5 : `scratchpad/farmode-final-{1..6}.txt`
  (+ les 3 de caractérisation : `scratchpad/farmode-passe-{1..3}.txt` et les
  tables extraites `scratchpad/farmode-table-{1..3}.txt`).

## 0bis. DELTA v2 — ce que la garde adverse a trouvé, et ce que j'en ai fait

**Le point BLOQUANT était juste, et il était dans mon angle mort.** Il existait un
**troisième** site du défaut `somme ÷ frames` que le correctif 2 réparait ailleurs
(`:2390` → `:2398`, cas `coût · une frame au PLAFOND de loupes`), et mon
commentaire neuf annonçait « ce que ce fichier faisait à DEUX endroits » — une
phrase à chiffre fausse sur le fichier même que je patchais, exactement la
leçon n°116 que je citais deux lignes plus haut.

**Ce cas était le plus aveugle des trois.** Le chiffre qui le prouve est celui du
saboteur, cité tel qu'il m'a été rapporté : sous « clip inerte », l'ancienne
lecture rendait **0,0267 ms/frame et un cas VERT avec 35 232 triangles tenus**,
contre **0,0233 pour 192 triangles** sur l'arbre sain — **183 fois la géométrie
pour 15 % de grandeur**. Le diviseur avalait tout.

Ce que ma propre mesure ajoute, régime « clip inerte » rejoué chez moi :

| | arbre sain | sous mon R1 |
|---|---|---|
| triangles tenus | 192 | **35 232** |
| ANCIENNE lecture (`total / n`) | 0,0233 ms/frame | 0,0267 ms/frame |
| NOUVELLE lecture (majorant) | **1,000 ms** | **3,500 ms** |
| rapport avec/sans loupes | ×2,00 | **×4,37** (max ×4) |
| re-tessellations | 0 | **720** (max 30) |
| verdict du cas | OK | **KO** |

⚠️ **ET VOICI L'ATTRIBUTION QU'IL NE FAUT PAS FAIRE — la garde delta m'a repris,
elle a raison, et je le vérifie ici plutôt que de l'accepter sur parole.** Sous
mon R1 le cas tombe par `rapport ×4,37` et `retess 720`, **pas** par la grandeur
que j'ai réparée : `3,500 ≤ 4`, donc le conjoint du majorant **PASSE**. Or ces
deux conjonctions-là sont **invariantes à la lecture** — le `n` se simplifie dans
le rapport (`majorant = somme`, donc `majorantAvec/majorantSans =
totalAvec/totalSans`), et `retess` était déjà au prédicat avant mon diff.
L'ancienne lecture aurait donc rendu KO elle aussi sur ces seaux.

**Ce sabotage prouve que le cas SAIT tomber, pas que le correctif l'a rendu
discriminant.** Ce que le correctif achète est l'unité, la garde de prémisse, et
une grandeur comparable au budget de frame. La preuve d'aveuglement, elle, reste
le couple 0,0233/0,0267 du saboteur cité plus haut.

Deuxième nuance de la même famille : **mon R1 n'est pas démontré identique à
celui du saboteur.** Le sien laissait le cas VERT, le mien produit 720
re-tessellations et le fait tomber — deux régimes différents sous le même nom.
Je n'ai pas ses bruts (ils n'étaient plus au dépôt), donc je cite son chiffre
sans pouvoir le rejouer.

Sur l'arbre sain le cas reste **VERT** (0,900 ms de majorant pour un plafond de
4, quatre fois la marge) : ce correctif n'ajoute aucun rouge.

Les quatre points mineurs, faits :

- **N5** — `pireFrame` porte une garde de prémisse (`garde`) et les **trois** cas
  de coût la traversent. Sabotage : `pireFrame({})` rend
  « PRÉMISSE FAUSSE — `perf()` n'a rendu AUCUN compteur numérique ({}) : « 0,000
  ms » serait un vert sur un instrument muet », et le cas passe **KO** au lieu de
  verdir à zéro.
- **N8** — le cas composite est retitré sur son prédicat, **et la comparaison
  qu'il promettait est désormais assertée** (`envBordC >= envBordE &&
  envStructC >= envStructE`). Ce n'est pas cosmétique : c'est le falsifiable de la
  fausse accusation, et il sait tomber — sous le sabotage de pose, « composite :
  bord 10^-1 … — direct : bord 10^13 » fait échouer le conjoint ; sur l'arbre
  sain, 13 ≥ 13 et 15 ≥ 15 le satisfont. Le cas reste KO par la seule borne
  absolue, comme avant.
- **N3** — la réserve du `farMode` vit maintenant **dans le fichier**, au
  commentaire de `bracketEcran` : le mécanisme est nommé comme HYPOTHÈSE, les
  trois choses réellement prouvées sont listées, les chiffres du battement
  rapporté sont consignés, et le calcul (2/3)⁶ = 8,8 % y est écrit.
- **N4** — la phrase du bracket est resserrée sur le code : l'ordre
  `stage₁ · écran₁ · stage₂ · écran₂` est explicite, et il est dit que chaque
  bracket couvre le relevé de l'autre, aucun toute la fenêtre.
- **N2** — les deux occurrences de `+5,310 px` (la colonne STAGE) sont corrigées
  en **+5,332 px**, la colonne ÉCRAN — celle sur laquelle le verdict porte, et
  celle que le § 0 et le fichier donnaient déjà. Les chiffres périmés du § 1 et
  des trois coûts sont réalignés sur la ligne de base v2.

**Ligne de base v2** : rejouée entière, **mêmes six rouges qu'en v1** — le
correctif B1 n'en ajoute pas. Les trois chiffres de coût passent désormais tous
par `pireFrame` ; le fichier ne contient **plus aucun** site `somme ÷ frames`
(vérifié par grep, 0 occurrence).

### Acquittement des deux nits de la garde delta

- **D5 — la base.** Trois SHA différents cohabitent dans ce rapport et il faut
  les distinguer : les mesures de la v2 sont prises sur un worktree à
  **`fb9c1a4`** ; la vérification d'applicabilité du patch a été faite contre la
  tête de branche du moment, qui était **`63449dd`** (elle avait bougé deux fois
  pendant ma v2 : `e3c55d2` puis `63449dd`) ; et le commit final est
  **`a3a1ebd`**. Rien de ce qui suit `fb9c1a4` ne touche
  `bancs/banc-zoom-profond.mjs`, mais **les chiffres de coût, eux, sont de
  `fb9c1a4` et de nulle part ailleurs** — cf. le risque n°1.
- **D7 — l'`EXITCODE`.** Je l'affirmais à 1 alors que
  `scratchpad/ligne-de-base-finale.txt` **ne le porte pas** : je l'avais lu sur
  la sortie du shell (`echo "EXITCODE=$?"`) sans le rediriger dans le fichier. Le
  brut ne prouve donc que les six `✗` et les compteurs de section ; le code de
  sortie est une affirmation de ma part, pas une trace. Il est déductible des six
  rouges (`jouer()` sort à 1 dès qu'un cas échoue), mais ce n'est pas la même
  chose qu'une preuve, et un banc qui ne grave pas son propre code de sortie est
  une lacune d'instrument à retenir pour la prochaine fois.

## 0. LE RÉSULTAT À VERSER AU DOSSIER — l'accusation contre le compositeur est FAUSSE

**La campagne a publié que le chemin composite s'effondrait au fond du zoom
(« bord 10^-1, structure 10^-1 »). C'est un artefact de l'instrument, pas un
défaut du produit.** Le bloc composite de la section MUR restaurait la pose
d'ouverture sans ré-appliquer `PAN_AVANT` : la fenêtre de mesure tombait à 777 px
en x et 333 px en y du trait, donc sur du papier. L'étalon n'y trouvait aucune
encre, rendait `max 0` donc `seuil 0`, et `dist >= 0` étant vrai partout, toute
la table se lisait « 100 % d'encre, 0 colonne, aucun bord ».

Les deux colonnes, **mesurées**. Le « AVANT » n'est pas un souvenir : il est
reproductible en retirant les deux lignes de pan de `reposer()`, et il rend au
chiffre près la ligne de base publiée par la campagne.

| grandeur | AVANT (pose fausse) | APRÈS (`fb9c1a4`) |
|---|---|---|
| étalon composite | `max 0 · seuil 0 · plateau 100 %` | `max 219 · seuil 109,5 · plateau 13 %` |
| fenêtre à cheval au départ | encre 100,0 % · **0/200** col · plage NaN | encre 13,3 % · **200/200** col · plage 53 px |
| colonnes, 10^0 → 10^15 | **0/200 à tous les paliers** | **200/200 à tous les paliers** |
| enveloppe COMPOSITE | bord 10^-1 · structure 10^-1 | **bord 10^13 · structure 10^15** |
| enveloppe DIRECTE (témoin) | bord 10^13 · structure 10^15 | bord 10^13 · structure 10^15 |
| accord stage/écran, composite | non mesurable | 12 paliers jugés · **écart max 0,0000 px** |
| bilan de la section MUR | 7 OK / **6 KO** | 12 OK / **3 KO** |

**Le chemin composite est exactement le chemin direct, à toutes les décades et au
centième de pixel. Il ne perd rien.**

Une précision indispensable pour ne pas ré-accuser : le cas de verdict
`MUR · le chemin COMPOSITE tient l'encre …` **reste KO**, parce que son prédicat
exige `bord ≥ 10^15` alors que NI le composite NI le direct ne tiennent le bord
au-delà de 10^13 (résidu +5,332 px à 10^14). C'est le rouge de
`MUR · le bord revient à sa place` compté une seconde fois — un défaut du zoom
profond, déjà attribué à la phase 2, et pas un défaut du compositeur.

Ces deux colonnes sont aussi consignées **dans le fichier**, en tête du bloc 6 de
la section MUR, pour que le prochain lecteur de ce code tombe dessus avant de
citer le § 6 du constat n°23.

## 1. Résumé du diff

Un seul fichier : `bancs/banc-zoom-profond.mjs`, **+458 / −75**.

⚠️ **Le patch a été mesuré dans son état FINAL.** Contrairement à la v1 — où les
35 dernières lignes (la consignation du § 0) avaient été ajoutées après le gel et
où j'avais dû prouver mécaniquement qu'elles étaient du commentaire pur —, la v2
porte du code exécutable (le troisième site de `pireFrame`, la garde `garde`, le
conjoint composite) et **la ligne de base du § 6 a été rejouée entière dessus**,
comme les sabotages. Aucune ligne du patch v2 n'échappe à une mesure.

1. **La section MUR mesurait à 777/333 px de son trait.** `avant` est la pose
   d'OUVERTURE, pas la pose de mesure ; les blocs 5 (contre-preuve) et 6
   (composite) la restauraient sans ré-appliquer `PAN_AVANT`. Un helper unique
   `reposer()` rend la pose de mesure, les deux blocs l'appellent, et le
   commentaire qui affirmait le contraire du code est réécrit sur le code réel.
   Deux gardes de prémisse ajoutées : l'étalon (direct et composite) doit
   TROUVER de l'encre, sinon `SEUIL = 0` et tout pixel devient « encre ».
2. **`__encre.perf()` rend six MAXIMA, pas six cumuls.** Un helper `pireFrame()`
   remplace la somme divisée par le nombre de frames ; il publie l'encadrement
   `max(maxima) ≤ pire frame ≤ somme(maxima)` et assert le MAJORANT. Appliqué
   aux deux cas jumeaux (le pan du fond, le zoom ordinaire). Aucun seuil touché.
3. **Le cas `M` était décoratif** : sa colonne `triangles` vaut 2 pour toutes les
   candidates et ne peut pas varier. Une garde de prémisse exige désormais que la
   géométrie EXISTE et que le clip MORDE (`étendue ∝ M` à 5 % près) — la seule
   grandeur qui sépare les quatre candidates. La prose fausse (« la géométrie
   croît avec `M` ») est remplacée par la mesure et sa démonstration.
4. **Le témoin du neutre était `HEAD`, donc le sujet lui-même.** Il devient le SHA
   figé `TEMOIN_NEUTRE = '93418a7'` (le parent de `22b69d1`, la tranche qui a fait
   entrer `originShift`), accompagné d'une prémisse qui crie si le témoin est
   identique au fichier de travail.
5. **Le cas `instrument farMode` avait un compteur pour deux causes.** `bouge`
   encadrait la capture par deux lectures de STAGE, donc il ne voyait « la scène
   a bougé » que du côté stage. Un `bougeE` symétrique encadre les lectures de
   stage par deux CAPTURES séparées de 3 frames réelles, `casAccord` exclut un
   palier si l'un OU l'autre bout bouge, et le message dit désormais PAR QUEL
   BOUT. Armé sur le seul régime `farMode` (`bracketEcran`), qui est le seul à
   cuire pendant qu'on mesure.

## 2. Correctif 1 — la pose de mesure du MUR (bloquant)

### Le rouge, vu

Sabotage minimal : `reposer()` privé de ses deux lignes de pan — c'est-à-dire
exactement le code d'origine. Section MUR seule, même serveur, même scène :

| | banc réparé | sous sabotage |
|---|---|---|
| étalon direct | max 219 · seuil 109,5 | max 219 · seuil 109,5 |
| étalon composite | **max 219 · seuil 109,5** | **max 0 · seuil 0 · plateau 100 %** |
| prémisse « l'écran VOIT le bord » | −0,005 px · 200/200 col · plage 53 px · OK | **— px · 0/200 col · plage NaN · KO** |
| prémisse composite « à cheval » | 13,3 % · 200/200 col · OK | **100,0 % · 0/200 col · KO** |
| enveloppes composite | bord 10^13 · structure 10^15 | **bord 10^-1 · structure 10^-1** |
| bilan de section | 12 OK / 3 KO | 8 OK / 7 KO |

La colonne « sous sabotage » reproduit au chiffre près la ligne de base publiée
par la campagne. Les deux gardes d'étalon que j'ai ajoutées CRIENT dans cette
colonne : elles auraient nommé le défaut au lieu de laisser publier une
accusation.

### Ce que la mesure DIT maintenant

Les trois faux rouges tombent, et le troisième tombe en révélant l'inverse de ce
qui avait été publié :

- « prémisse · l'instrument d'ÉCRAN VOIT le bord » : 0/200 → **200/200 colonnes,
  y−CY −0,005 px**. La contre-preuve du pan de 2 px, qui « TOMBAIT (bon) » sur un
  instrument mort (leçon n°104), tombe désormais pour sa vraie raison :
  **y−CY −2,005 px sur 200/200 colonnes**.
- « prémisse · au départ du MUR composite, la fenêtre est À CHEVAL » : encre
  100 % / 0 colonne → **13,3 % / 200 colonnes / plage 53 px**.
- « MUR · le chemin COMPOSITE tient l'encre » : la section publiait
  « composite : bord 10^-1, structure 10^-1 » et déclarait le chemin composite
  effondré. **C'est faux.** Le composite mesure `bord 10^13 · structure 10^15`,
  c'est-à-dire **exactement le chemin direct**, et l'écart stage/écran de la table
  composite vaut **0,0000 px à tous les paliers** (0,059 px au direct).
  **L'accusation portée contre le compositeur est réfutée par la mesure.**

Le cas reste néanmoins KO, mais pour une raison honnête et NOUVELLE : son prédicat
exige `bord ≥ 10^15`, or ni le composite ni le direct ne tiennent le bord au-delà
de 10^13. C'est le même rouge que « MUR · le bord revient à sa place » — un seul
défaut, compté deux fois, et non un défaut du composite.

### Les trois KO restants du MUR — vrais ou faux ?

1. **« MUR · le bord revient à sa place … jusqu'à 10^15 » — VRAI ROUGE.** Bord
   tenu jusqu'à 10^13 ; la table montre le résidu : y−CY = +5,332 px à 10^14. Il
   est déjà nommé ailleurs dans le banc (cas `RÉSERVE`, quantum de pan 5,83 px à
   10^14) et attribué à la phase 2, en amont du clip.
2. **« instrument · le STAGE et l'ÉCRAN divergent » — ROUGE ATTENDU, et le cas le
   dit lui-même** dans son titre (« À RELIRE APRÈS T3 : s'il tombe, c'est que
   l'extract est redevenu fidèle — PAS une régression »). Mesure : écart max
   0,059 px au direct, 0,0000 px au composite, 0 palier muet. Les deux
   instruments sont d'accord. C'est la doctrine du § 5b du constat n°23 qui est
   périmée, pas le moteur. **Ce KO demande une décision d'écriture, pas un
   correctif.**
3. **« MUR · le chemin COMPOSITE tient l'encre … jusqu'à la butée » — VRAI ROUGE,
   mais redondant avec le n°1** (cf. ci-dessus).

## 3. Correctif 2 — la lecture de `__encre.perf()`

### Le défaut d'unité, DÉMONTRÉ par une mesure et non par un raisonnement

Même scène, même code produit, seule la LONGUEUR de la fenêtre de mesure change :

| | `ECRANS = 20` | `ECRANS = 40` |
|---|---|---|
| travail réellement fait | 13 re-tessellations | **26 re-tessellations** |
| six maxima publiés | `refresh 0,9 · chunks 0,2 · tiles 0,1 · compose 0,1` | `refresh 0,8 · chunks 0,2 · tiles 0,1 · compose 0,1` |
| ANCIENNE formule (somme ÷ frames) | 1,300 / 60 = **0,0217** | 1,200 / 120 = **0,0100** |
| NOUVELLE lecture (majorant) | **1,300 ms** | **1,200 ms** |

Deux fois plus de travail, et l'ancienne grandeur est **divisée par 2,17**. Le cas
devenait littéralement d'autant plus facile qu'on l'éprouvait plus longtemps. La
nouvelle lecture est stable, comme doit l'être un maximum borné.

### Ce que la mesure DIT maintenant — deux rouges honnêtes

Chiffres de la ligne de base finale, **sur `fb9c1a4`** (les runs de la première
campagne, sur `1f19740`, sont donnés entre parenthèses) :

- `T3 · le pan qui re-tessèle tient DANS le budget de frame` :
  **pire frame ∈ [0,800 ; 1,200] ms** (runs antérieurs : [0,600 ; 1,000],
  [0,900 ; 1,300], [0,700 ; 1,100]) contre un plafond de 0,5 → **KO**.
- `coût · le zoom ORDINAIRE reste sous le plafond de référence` : `chunks
  2,7 ms`, **pire frame ∈ [2,700 ; 3,500] ms** sur `?seed=8000`
  (1f19740 : [2,500 ; 2,900]) → **KO**.

**Aucun seuil n'a été touché**, et je souligne le point qui ferme le débat :
**les DEUX bornes honnêtes dépassent le plafond**, pas seulement le majorant. La
lecture « max des maxima » que le brief suggérait rendrait 0,700 et 2,800 —
rouge elle aussi, dans les quatre runs. Il n'existe donc pas de lecture non
complaisante qui verdisse ces cas ; le choix entre minorant et majorant ne change
pas le verdict.

### Réserve chiffrée, à arbitrer par toi (je ne l'ai pas tranchée)

Le plafond `COUT_PLAFOND_MS = 0,5` n'a **jamais** été posé par un A/B de ce banc :
il vient du § 4.5 du dossier et il a été calibré contre la grandeur FAUSSE
(0,0133 ms « par frame »). Contre la grandeur vraie, il est hors domaine : le
budget réel d'une frame à 120 Hz est **8,33 ms**, et le pire frame mesuré vaut
1,0 ms au fond du zoom et 2,9 ms au zoom ordinaire dense — soit **8× et 2,9× sous
le budget**. Le rouge dit « le seuil de référence a été posé sur une grandeur
fausse », pas « le moteur dépasse son budget ».

Je n'ai PAS re-posé le seuil, pour deux raisons conformes à la leçon n°107 :
(a) l'A/B « clip désarmé vs armé » que tu proposais ne compare pas deux colonnes
du même phénomène — en `?fenetre=0` la scène n'a plus d'encre du tout (0/200
colonnes) et le pan y re-tessèle 20 fois au lieu de 13 : ce serait un A/B entre
deux scènes ; (b) re-poser un seuil est une décision de dossier, pas une
réparation d'instrument.

### Ce qui exigerait une modification de `src/` — je te le RAPPORTE, je ne l'ai pas faite

Le pire frame n'est pas lisible EXACTEMENT avec les compteurs actuels : les six
maxima peuvent venir de six frames différentes, d'où l'encadrement. Un compteur
de **somme par frame** dans `src/main.ts` (un maximum glissant sur `t7 − t1`)
le rendrait exact et supprimerait la marge d'ignorance. C'est du code de
production : hors de mon périmètre.

## 4. Correctif 3 — le cas `M`

### Le rouge, vu — deux fois

| régime | triangles | étendue ÷ M | verdict du cas |
|---|---|---|---|
| ligne de base | 2 · 2 · 2 · 2 | **600,0 · 600,0 · 600,0 · 600,0** | OK |
| R1 — clip INERTE | 5 682 partout | **1,08e15 · 5,40e14 · 2,70e14 · 1,35e14** | **KO** — « l'étendue ne suit PAS M, le clip ne mord pas » |
| R7 — clip DESTRUCTEUR | 0 partout | 0 | **KO** — « géométrie VIDE » |

Les deux régimes sous lesquels le cas restait vert le font désormais rougir,
chacun avec sa raison NOMMÉE dans la colonne de mesure. Le quotient `étendue ÷ M`
vaut 600,0 aux quatre candidates, à la décimale : la tolérance de 5 % a un facteur
8 de marge contre la colonne sabotée.

### Ce que je n'ai PAS pu faire, et pourquoi (à ton arbitrage)

Ta consigne disait « construis une scène où M mord : trait courbe sous loupe ».
**Ce n'est pas atteignable, et ce n'est pas une paresse.** Deux démonstrations
indépendantes :

- À 10^13, la demi-fenêtre vaut `M × 600 / 10^13` px de DESSIN (~10⁻¹¹·M), alors
  que deux sommets consécutifs sont espacés d'au moins `segment brut / 20` — la
  subdivision de `smoothCenterline` est PLAFONNÉE à 20. La fenêtre tombe dans une
  primitive unique quelle que soit la courbure ; il faudrait `M ≈ 10^10` écrans.
  La table le confirme colonne pour colonne : 2 triangles, **4 sommets**, étendue
  exactement ∝ M — la géométrie émise EST le rectangle de fenêtre découpé dans
  une seule primitive.
- Le rapport (fenêtre ÷ espacement) vaut `M × 600 / (10^k × 13)`, donc `M` ne mord
  que si `10^k ≲ 46 × M`, soit `k ≤ 2,9` à M=16. Or la loupe ne s'arme que si
  `a > LOUPE_A_HAUT = 8,4e5`, ce qui exige le zoom profond. **« Loupe armée » et
  « M mord sur la géométrie » sont mutuellement exclusifs sur ce type de scène.**

J'ai donc appliqué la leçon n°114 autrement : asserter la grandeur qui SÉPARE
réellement (l'étendue), en garde de prémisse du verdict de platitude. La
démonstration ci-dessus est écrite dans le fichier, à la place de la prose fausse.

## 5. Correctif 4 — le témoin du neutre

### Choix du SHA — mesuré, et le brief était inexact sur deux points

Ton brief nommait `2506a9a` et disait que `banc-etage.mjs` l'utilise. Vérifié :
`banc-etage.mjs:65` porte `BASE_ATTENDUE = '78dfc74'`, et `2506a9a` n'est **pas**
un ancêtre de la tranche `originShift` — il lui est POSTÉRIEUR. La tranche que le
cas défend est `22b69d1` (« l'ancre vit dans `buildProfile` ») ; son parent est
`93418a7`.

J'ai sondé quatre candidats en transpilant chacun contre le fichier de travail :

| témoin | source ≠ travail ? | 7 régimes neutres | `centerlineFor` |
|---|---|---|---|
| `1f19740` (HEAD) | **NON — témoin VIDE** | 0 bit | 0 point |
| `8a74b0a` (avant T3) | oui | 0 bit | 0 point |
| `d3f1064` | oui | 0 bit | 0 point |
| **`93418a7`** (avant `originShift`) | oui (83 003 vs 116 943 octets) | **0 bit** | **0 point** |

`93418a7` est donc retenu : c'est le témoin le plus fort, il est mesuré vert, et
il ne fabrique **aucun hybride** — `src/tessellate.ts` n'importe rien de `src/`
(son unique import est `perfect-freehand`, épinglé par le lock). La crainte que
`d3f1064` (« la boucle ronde », nouvelle normalisation de la pression simulée)
fasse rougir un témoin aussi ancien est levée **par la mesure** : le déplacement
ne traverse pas ces sept régimes.

### Les rouges, vus

- **Sabotage T1-a** — `TEMOIN_NEUTRE = '1f19740'` (retour à HEAD) : la prémisse
  neuve rend **KO** (« IDENTIQUE au fichier de travail (116 943 octets) — le
  témoin EST le sujet »), pendant que le cas 2 reste **OK**. C'est le défaut
  d'origine reproduit à l'identique, et rendu visible.
- **Sabotage T1-b** — mutation réelle du neutre dans `src/tessellate.ts`
  (`r *= scale` → `r *= scale * 1.000001`) : le cas 2 rend **KO**, « ordinaire
  (pression simulée, fuseaux) **130 bits** », la prémisse restant OK. La
  comparaison est donc vivante.

### Un constat annexe, remonté et écrit dans le fichier

Le sabotage T1-b n'a bougé **qu'un régime sur sept**. Cause : six des sept portent
`bakedRadius: true` et court-circuitent le calcul de rayon de `buildProfile`. La
couverture réelle du chemin « rayon non baké » repose donc sur le seul régime
« ordinaire ». Je l'ai noté dans le commentaire de `TEMOIN_NEUTRE` (leçon n°122 :
nommer ce que l'instrument ne voit pas). Je ne l'ai pas corrigé : ce serait un
second sujet.

### Les deux retouches que tu as demandées, appliquées

- **Le titre dit la portée** (leçon n°109) : « T1 · sans `originShift`, **NI T1 NI
  T3** n'ont bougé le neutre (bit-identique à l'avant-tranche 93418a7) », et le
  texte de l'attendu nomme le témoin comme « le parent de `22b69d1`, donc l'état
  d'avant les DEUX tranches ». Avec `8a74b0a` la portée aurait été « T3 » seul ;
  c'est écrit dans le commentaire, avec la raison de l'écart.
- **La règle de ré-épinglage est écrite en tête du commentaire**, en une phrase :
  le témoin s'épingle au parent de la tranche jugée et ne se ré-épingle que pour
  suivre une évolution VOULUE du neutre, **jamais pour verdir un rouge** — avec
  les deux lectures d'un rouge (défaut à corriger / décision à écrire) et le
  rappel qu'avancer le témoin pour faire taire un rouge inexpliqué reconstruit le
  défaut d'origine avec une décoration.

## 5bis. Correctif 5 — le cas `instrument farMode` qui bat

### Ce que j'ai trouvé en le caractérisant (3 passes, tables extraites)

Les tables des trois passes de caractérisation sont dans le scratchpad. Le
diagnostic est net et il **n'est pas** celui qu'on supposait :

- `y−CY` ne prend que quatre valeurs, aux deux instruments et à tous les paliers :
  **stage −0,005 / −0,064 / +0,310 / −0,353**, **écran −0,005 / +0,332 / −0,332**.
  Ce sont des RÉSIDUS DE RECENTRAGE quantifiés, pas une dérive.
- L'écart stage/écran ne prend donc que quatre valeurs : **0,000 / 0,021 / 0,022 /
  0,059 px** — toutes sous la tolérance de 0,1.
- Ce qui bouge d'une passe à l'autre, c'est **quel palier tire quel résidu** : le
  +0,310 est à 10^6 en passe 1 et à 10^3 en passe 2. La table bouge, l'ensemble
  des valeurs non. C'est exactement le « la table de paliers bouge d'une exécution
  à l'autre » que tu rapportes.
- Les couples sont APPARIÉS : −0,353 (stage) va toujours avec −0,332 (écran),
  +0,310 avec +0,332. **Les chiffres de fix-chemin-chaud ne sont pas appariés** :
  stage 399,65 avec écran 400,00, c'est −0,35 contre 0,00 — deux résidus
  DIFFÉRENTS. Autrement dit les deux instruments n'ont pas lu le même instant, et
  `bouge` ne pouvait pas le voir parce que ses deux lectures sont du même côté.

D'où le correctif : **un compteur par cause** (leçon n°124). `bouge` répond à « la
scène est-elle immobile ? », `bougeE` à « les deux instruments regardent-ils le
même instant ? ». Elles étaient confondues.

### Le rouge, vu — et la garde ne peut pas blanchir

Sabotage : la scène bouge de 0,4 px pendant la fenêtre du bracket.

> `✗ instrument farMode · … | 0 palier(s) jugé(s), 0 muet(s), 12 instable(s)
> (10^0 stage ±0.00 · écran ±0.32 px, 10^1 stage ±0.00 · écran ±0.33 px, … ) |
> écart max — px | KO`

Trois choses en une ligne : la garde **crie**, elle **nomme le bout** (`stage
±0,00 · écran ±0,33` — le mouvement est du côté écran, pas du côté stage), et le
plancher `MIN_JUGES = 8` **fait tomber le cas** au lieu de le laisser verdir sur
un ensemble vidé par ses propres exclusions.

J'ai aussi dû corriger ma première version : deux captures demandées dos à dos
rendent la même frame présentée, donc leur écart vaut 0 **par construction** —
un bracket qui ne peut pas bouger ne garde rien (leçons n°123 et n°95). Le
bracket laisse maintenant passer 3 frames réelles, et ce qu'il mesure est bien
« l'écran est-il AU REPOS ».

### Ce que je n'ai PAS prouvé, et je ne le maquille pas

**Je n'ai pas reproduit l'instabilité.** Six passes consécutives sur la version
finale, sur `fb9c1a4`, idle 97 % : **6 verts sur 6**, `écart max 0,0592 px`
identique aux six, et surtout **`0 instable(s)` aux six** — c'est-à-dire que mon
bracket **n'a exclu aucun palier**. La stabilité observée n'est donc PAS due à
mon correctif : elle est due au fait que le défaut ne s'est pas manifesté.
« Mon banc est vert » ne vaut que « mon banc n'a pas traversé ce défaut »
(leçon n°108).

Puissance du test, chiffrée plutôt que sous-entendue : si le rouge tombe bien 1
fois sur 3, six verts d'affilée arrivent avec probabilité (2/3)⁶ = **8,8 %**. Ce
n'est pas négligeable. Deux hypothèses restent ouvertes : le défaut est absent
sur `fb9c1a4` (qui contient `e72686d`) ou sur ma machine à cet instant, ou j'ai
tiré le cas favorable.

### Ce que je te propose, et l'alternative que tu peux prendre en une ligne

Je n'ai **pas** marqué le cas NON DÉTERMINISTE, et je te dis pourquoi plutôt que
de l'appliquer mécaniquement : neutraliser un cas vert 6/6 détruirait une garde
qui marche, alors que ce qui manquait n'était pas le verdict mais
**l'information pour le lire**. Avec le bracket, un rouge futur imprime
`bracket stage ±x · écran ±y` pour chaque palier fautif, ce qui tranche
immédiatement entre les deux causes : `écran ±0,3` = décalage de cadence, à
exclure ; `stage ±0,00 · écran ±0,00` avec un écart de 0,35 = divergence
STRUCTURELLE des deux instruments, et là c'est un vrai sujet. C'est exactement
l'information qui manquait à fix-chemin-chaud pour conclure.

Si tu préfères quand même le NON JOUÉ explicite, c'est une ligne dans
`casAccord` et je la pose. Dis-le.

## 6. Ligne de base finale — le banc ENTIER, tel quel

`ENCRE_URL=http://localhost:5311 node bancs/banc-zoom-profond.mjs`, **sur
`fb9c1a4`**, worktree propre hors mon diff. Run **v2** (celui du patch livré) :
13:30:03 → 13:33:41, 3 min 38 s, **idle 94,9 % · load 1 min 1,47**. Run v1, pour
mémoire : 12:52:47 → 12:56:28, idle 97,0 % · load 3,12. Les deux sont au-dessus
des deux critères du protocole, y compris celui des mesures de temps.

**`EXITCODE = 1`** — lu sur la sortie du shell, **pas gravé dans le brut** (cf.
l'acquittement D7 du § 0bis). Ce que `ligne-de-base-finale.txt` prouve, ce sont
les six `✗` et les compteurs de section ci-dessous ; le code de sortie s'en
déduit, il ne s'y lit pas.

| section | avant (ligne de base du saboteur) | après |
|---|---|---|
| T1 plomberie | 5 OK · 0 KO · vert | **6 OK · 0 KO · 1 CP · vert** |
| Oracle | 56 OK · 1 KO · 5 CP | **55 OK · 2 KO · 5 CP** |
| MUR | 7 OK · **6 KO** · 1 CP | **12 OK · 3 KO · 1 CP** |
| T3 clip désarmé | 3 OK · 0 KO · vert | **3 OK · 0 KO · 1 CP · vert** |
| T3 clip armé | 13 OK · 1 KO · ⚠ aucune CP | **12 OK · 2 KO · ⚠ aucune CP** |
| `M` sourcée | 5 OK · 0 KO · ⚠ aucune CP | **5 OK · 0 KO · ⚠ aucune CP** |

### Les six rouges honnêtes, et ce qu'ils disent

1. **`T4 · precisionEcran()` est une BORNE HAUTE** (préexistant, non touché) —
   « bord perdu à 10^2 · sonde > 1 px à 10^5 · pessimisme −3 décades ».
2. **`coût · le zoom ORDINAIRE`** (RÉVÉLÉ par le correctif 2) — pire frame
   ∈ [2,700 ; 3,500] ms contre un plafond de 0,5 posé sur une grandeur fausse.
   Le budget réel est 8,33 ms : le moteur est à 2,4× sous son budget de 8,33 ms.
3. **`MUR · le bord revient à sa place jusqu'à 10^15`** — bord tenu 10^13,
   résidu +5,332 px à 10^14. Vrai rouge, déjà attribué à la phase 2.
4. **`instrument · le STAGE et l'ÉCRAN divergent`** — rouge ANNONCÉ par le titre
   du cas comme n'étant pas une régression. Décision d'écriture attendue.
5. **`MUR · le chemin COMPOSITE tient l'encre jusqu'à la butée`** — le composite
   ÉGALE le direct ; le rouge est le n°3 compté une seconde fois. L'accusation
   contre le compositeur est réfutée.
6. **`T3 · le pan qui re-tessèle tient DANS le budget de frame`** (RÉVÉLÉ par le
   correctif 2) — pire frame ∈ [0,800 ; 1,200] ms, soit 6,9× sous le budget de
   frame et au-dessus du plafond de référence.

Le cas `instrument farMode` du correctif 5 est **vert**, comme aux six passes de
stabilité. Aucun des six rouges n'est celui-là.

Deux sections portent toujours « ⚠ AUCUNE CONTRE-PREUVE » (T3 clip armé, `M`).
Je ne les ai pas comblées : écrire une contre-preuve neuve est un sujet en soi, et
le brief ne me le demandait pas. **C'est la dette la plus visible qui reste.**

## 7. Auto-checklist § 2 du protocole, adaptée au banc

1. **Unités (n°50)** — c'est LE sujet du correctif 2. Les six compteurs de
   `perf()` sont des **ms** (maxima par phase) ; l'ancienne formule les divisait
   par des **frames** et publiait le résultat en « ms/frame ». La nouvelle lecture
   compare des ms à des ms (`COUT_PLAFOND_MS`), et l'unité est nommée dans le
   texte du cas. Correctif 3 : `étendue` est en **px écran** et `M` en **écrans** ;
   le quotient est donc en px écran par écran de fenêtre (600,0), homogène aux
   quatre candidates — le cas ne compare jamais une étendue à un compte de
   triangles. Correctif 1 : `PAN_AVANT` est en **px écran** et `panDirect` le
   convertit en monde par `dx / zoom` ; la restauration écrit le même `zoom` que
   celui du relevé, donc le pan rendu est exactement celui d'origine. Correctif 4 :
   comparaison bit à bit de `Float32Array`, aucune unité en jeu.
   Correctif 5 : `bouge` et `bougeE` sont tous deux des **px écran de bord**,
   comparés au même `ACCORD_TOL` en px écran ; `frame(page, 3)` compte des frames
   RÉELLES et n'est comparé à rien.
2. **État transitoire (n°49)** — aucun drapeau ajouté. `reposer()` est une
   fonction, pas un état : elle n'a pas de branche « montée/démontée » et elle
   n'est pas mémoïsée. Les seuls états globaux touchés sont **la pose caméra** —
   et c'est précisément le sujet du correctif : la pose était laissée en désordre
   par un bloc et lue par le suivant (leçon n°102). Chacun des deux appelants
   RÉTABLIT désormais la pose de mesure avant de mesurer, donc l'ordre des blocs
   ne fixe plus silencieusement la prémisse du suivant. Le troisième site
   (`capturerPaliers`) faisait déjà exactement cela ; il n'a pas bougé.
   Correctif 5 : `bracketEcran` est un PARAMÈTRE d'appel, pas un état global, et
   il est faux par défaut — les régimes direct, composite, legacy et les deux
   tables du MUR passent par le même code sans rien payer ni rien changer.
   Vérifié à la mesure : leurs verdicts et leurs tables sont inchangés.
   `bougeE` est lu par `casAccord` en `?? 0`, donc les tables qui ne le portent
   pas ne changent pas de verdict par ce diff.
3. **TDZ (n°11)** — sans objet côté `src/` (aucune ligne touchée). Côté banc :
   `pireFrame` et `TEMOIN_NEUTRE` sont déclarés au niveau module AVANT le premier
   `await jouer(...)` qui les lit ; `reposer`, `parM`, `suitM`, `gardeM` sont
   locaux et déclarés avant leur unique usage. Vérifié à l'exécution : le banc
   entier tourne sans `ReferenceError` (0 pageerror partout).
4. **Boucle de fond (n°33/50)** — aucune re-cuisson ne peut se ré-armer par ce
   diff : le banc ne fait qu'OBSERVER. La seule action neuve est un `panDirect` de
   plus par restauration, suivi de `frame(page, 6)` — le même geste borné que
   `capturerPaliers` joue déjà. Contrôle mesuré et non supposé : `retessFenetre`
   reste à **0** et `retessAncre` à 13 sur 20 écrans, exactement comme avant le
   diff ; le compteur `vides` reste à 0.
5. **Fondu et geste (n°47/41)** — sans objet, aucun fondu dans le chemin touché.
   La règle « toute mesure attend des ms RÉELLES » est respectée : `reposer()`
   attend 8 puis 6 frames réelles après avoir écrit la pose, et j'écris la VALEUR
   rendue (`c.zoom = c.tzoom`, `panDirect`) et non une cible lissée (leçon n°100).
6. **Vérité document vs rendu (n°48/43)** — les deux gardes d'étalon prouvent que
   l'échantillon EXISTE avant de le comparer à un seuil (leçon n°101), ce qui est
   exactement le reproche « la structure de rendu ne prouve pas la présence ». Le
   correctif 3 va dans le même sens : la prémisse exige une géométrie non vide
   AVANT de conclure sur son coût. Le seuil de 5 % du correctif 3 est atteignable
   dans le domaine réel des entrées — mesuré 0,0 % d'écart à la ligne de base,
   contre un facteur 8 sous sabotage. Correctif 5 : « le palier est comparable »
   se prouve désormais sur les DEUX instruments et non sur un seul, et le
   plancher `MIN_JUGES = 8` garde le domaine — une scène qui bougerait partout
   fait tomber le cas au lieu de le vider en silence (démontré : 12 exclus →
   0 jugé → KO).

## 8. `npm run build`

**VERT** dans le worktree (`tsc` + `vite build`, 772 modules, « ✓ built in
2.11s », aucune erreur). Le diff ne touche qu'un `.mjs` de `bancs/`, hors du
périmètre de `tsc`, mais le build a été joué pour vérifier qu'aucun fichier de
`src/` n'avait été laissé modifié par les sabotages.

## 9. Script de banc pour Reda (navigateur, ce que je ne peux pas jouer)

Ce diff ne touche **que l'instrument**, jamais le produit : il n'y a rien de
nouveau à ressentir sous la pointe. Ce qu'il faut vérifier À L'ŒIL, c'est que la
mesure réhabilitée du composite dit vrai, parce qu'elle contredit une accusation
publiée.

1. `npm run dev`, ouvrir `http://localhost:5173/?seed=1`.
2. Pinceau, taille au maximum. Tracer un trait droit horizontal en travers de
   l'écran, à mi-hauteur.
3. Ajouter **deux calques** (le rendu bascule alors en composite — le panneau doit
   afficher 3 calques).
4. Zoomer vers le CENTRE du trait, cran par cran, jusqu'au fond de la butée.
   **Regarder si l'encre disparaît à un moment.** Le banc dit qu'elle ne
   disparaît pas et que le composite se comporte exactement comme le mono-calque
   jusqu'à 10^15 ; l'ancienne mesure prétendait le contraire.
5. Refaire la même plongée avec **un seul calque** et comparer les deux images au
   même palier : elles doivent être indiscernables.
6. Au fond (autour de ×10^14), **pousser la vue d'un pixel** avec la main. Le banc
   mesure un saut de 5,83 px pour 1 px commandé : c'est le résidu connu de la
   phase 2. Dis-nous si ça se SENT (est-ce que la vue « colle » puis saute ?), ce
   chiffre est le seul de la campagne qui vive dans ta main.
7. `?seed=8000`, zoomer/dézoomer une trentaine de crans à la molette. Le banc
   mesure un pire frame majoré à 3,5 ms pour un budget de 8,33 ms : **ça ne doit
   pas accrocher**. Si ça accroche chez toi, le rouge n°2 du rapport change de
   nature.

## 10. Risques et questions ouvertes — rien de lissé

1. **RÉSOLU en seconde campagne.** La première campagne mesurait sur `1f19740` ;
   `vague10-theme` est passée à `fb9c1a4` entre-temps, avec `e72686d` qui touche
   exactement la boucle de layout que mes chiffres de coût mesurent. J'ai donc
   recréé le worktree sur `fb9c1a4` et **rejoué la ligne de base entière** (deux
   fois : une par campagne). Les chiffres ont bougé à chaque run, dans le sens
   qu'il faut savoir — pan : [0,600 ; 1,000] sur `1f19740`, puis [0,700 ; 1,100]
   et enfin **[0,800 ; 1,200]** sur `fb9c1a4` ; zoom ordinaire : [2,500 ; 2,900],
   puis [2,800 ; 3,400] et enfin **[2,700 ; 3,500]**. Les six verdicts, eux, sont
   inchangés dans tous les runs. **Ce point n'est plus une réserve, mais il le
   redevient au prochain commit sur `src/` — et la branche a d'ailleurs déjà
   avancé à `63449dd` pendant ma v2 : aucun de ces chiffres ne se cite sans son
   build ni son run.**
2. **Le rouge du coût est un rouge de SEUIL, pas de moteur** — et je ne l'ai pas
   tranché. Décision à prendre par toi ou par Reda : ou bien re-poser
   `COUT_PLAFOND_MS` contre le vrai budget de frame (8,33 ms) en le disant, ou
   bien laisser les deux cas rouges comme constat que le § 4.5 du dossier a été
   écrit contre une grandeur fausse. **Je n'ai touché aucun seuil.**
3. **Le KO « le STAGE et l'ÉCRAN divergent » attend une décision d'écriture.** Le
   cas demande explicitement d'être relu après T3 ; il est tombé, la doctrine du
   § 5b du constat n°23 est donc à réviser. Ce n'est pas un défaut à corriger.
4. **Deux sections restent sans contre-preuve** (T3 clip armé, `M` sourcée) et le
   harnais l'annonce à chaque exécution. Non traité — hors brief.
5. **Le cas `M` reste, par construction, un cas de PLATITUDE.** Sa prémisse le
   rend falsifiable (deux rouges vus), mais il ne mesure toujours pas un coût
   géométrique qui varierait avec `M` : ce coût n'existe pas à ce palier. Si tu
   veux réellement l'exercer, il faut un banc à un palier où la loupe est armée
   ET où la fenêtre couvre plusieurs primitives — je n'ai pas trouvé de scène qui
   satisfasse les deux, et j'ai écrit pourquoi dans le fichier.
6. **Le pire frame reste ENCADRÉ, pas mesuré.** Voir § 3 : la mesure exacte
   demande un compteur de somme par frame dans `src/main.ts`. Je te le rapporte
   au lieu de le faire.
7. **Le coût du pan disperse d'un run à l'autre** : [0,900 ; 1,300], [0,600 ;
   1,000], [0,700 ; 1,100] puis [0,800 ; 1,200] sur quatre runs de la même scène.
   C'est réel et attendu (`performance.now()` est grossi à 0,1 ms par Chrome, et
   le pire frame est un extrême, pas une moyenne). Le verdict, lui, ne bouge dans
   aucun des quatre : les deux bornes dépassent 0,5 à chaque fois. Même remarque
   pour le cas B1, qui a rendu 1,000 puis 0,900 ms de majorant — vert dans les
   deux, avec quatre fois la marge. **Aucun chiffre de coût de ce rapport ne doit
   être cité sans son run ni son build.**
8. **Je n'ai pas rejoué le banc `banc-etage`** ni aucun autre banc du dépôt : mon
   diff ne touche qu'un fichier, mais je n'ai pas de preuve mesurée qu'aucun autre
   banc n'importe `banc-zoom-profond.mjs`. (Contrôle textuel fait : aucun autre
   fichier de `bancs/` ne l'importe ; seul `package.json:31` le lance.)
9. **LA RÉSERVE LA PLUS IMPORTANTE DU CORRECTIF 5 : je n'ai pas reproduit le
   défaut, donc je ne peux pas affirmer l'avoir corrigé.** Six passes vertes avec
   `0 instable(s)` veut dire que mon bracket n'a jamais eu à travailler. Il est
   prouvé capable de crier (sabotage), il ne peut pas blanchir (plancher
   `MIN_JUGES`), et il rendra un rouge futur LISIBLE — c'est tout ce que
   j'affirme. Si le cas rebat chez fix-chemin-chaud avec `écran ±0,00`, alors la
   cause n'est PAS un décalage de cadence et il faudra chercher du côté d'une
   différence structurelle entre `extract.pixels` et `page.screenshot()` en
   présence de tuiles raster. Ma piste, non vérifiée : `extract` force un rendu
   synchrone du stage et peut donc voir un état PLUS AVANCÉ que la dernière frame
   présentée à l'écran.
10. **Le bracket coûte une capture et 3 frames par palier**, sur 13 paliers du
    seul régime `farMode`. Mesuré : la ligne de base passe de 3 min 38 s à
    3 min 41 s, soit +3 s. Négligeable, mais dit plutôt que supposé.
11. **`ACCORD_TOL = 0,1 px` sert maintenant à deux choses** : le seuil d'accord
    entre instruments ET le seuil d'exclusion du bracket. Ce n'est pas la même
    question, et je l'ai réutilisé faute d'un A/B qui poserait le second (leçon
    n°107). En pratique le sabotage montre une marge confortable (0,32-0,66 px
    mesurés contre 0,1), et la colonne saine rend 0,00 — mais un seuil partagé
    entre deux rôles est une dette, et je la nomme.
