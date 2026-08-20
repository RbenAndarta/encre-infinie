BLOQUANT: oui  (passe 2 : voir « DEUXIÈME PASSE » en fin de fichier — la prémisse « 0 exécutable changé » est fausse et la table corrigée est DÉJÀ périmée)

# Garde 5 — la fenêtre bornée (`fenetre-bornee.patch` + `fenetre-bornee-bancs.patch`)

Audit sur copie isolée : worktree `scratchpad/g5` détaché sur `cff9a56`, les deux
patches appliqués (`git apply --check` OK, aucun rejet). Aucun fichier du dépôt
de travail touché. Blob de `src/tessellate.ts` après application :
`ac6407d3b1d1e46e171fcf36cf0f14080b731407` — conforme à l'en-tête du patch
(`index 19fc236..ac6407d`).

⚠️ **Je n'ai retrouvé l'empreinte annoncée `7b7ddea7b997` sur rien** : ni le blob
des deux patches (`c695eebf…`, `b767a13e…`), ni leur concaténation
(`ca4261fd…`), ni l'arbre après application (`82e37689…`). À faire confirmer par
l'auteur avant tout commit — je ne peux pas certifier avoir audité l'objet qu'il
désigne, seulement celui que les deux fichiers produisent.

Toutes les mesures ci-dessous sont faites en ne changeant QUE les deux lignes
`clampS`/`clampE` (1299-1301) et en rejouant le code de PRODUCTION transpilé par
esbuild, comme le fait `banc:plans-coupe`. Nomenclature des variantes :

- **A = EXPÉDIÉ** — `min(laisse·r, arcTotal−r)` conditionné à `cutEOn`/`cutSOn` ;
- **B = laisse seule** — l'état d'AVANT ce patch ;
- **C = min inconditionnel** ;
- **D = `arc < r`** — la règle d'origine, d'avant `PLAN_LAISSE`.

---

## 1. BLOQUANT — la table de nécessité décrit une variante NON EXPÉDIÉE

`banc:plans-coupe` rejoué sous les quatre fenêtres :

| cas                       | A (EXPÉDIÉ) | B (avant)  | C (inconditionnel) |
|---------------------------|-------------|------------|--------------------|
| 1 ruban transverse        | 298,25      | 298,25     | 298,25 |
| 2 longe son plan          | 15,75       | 15,75      | 15,75  |
| 5 demi-tour               | **2,5**     | 2,5        | **0**  |
| 6 recoupe                 | vert        | **KO**     | vert   |
| 7 retour loin             | 7,5         | 7,5        | 7,5    |
| 8 COURT à bout rond       | **209,5**   | 209,5      | **KO (0)** |

**A et B sont identiques partout sauf au cas 6.** Or l'en-tête (lignes 49-52 du
patch) annonce pour la ligne « `min` des deux (retenu) » : demi-tour **0,0** et
COURT **0,0**, et écrit « Retirer `arcTotal − r` rouvre le morceau COURT
(209,5 px²) ».

Ces deux cellules et cette phrase sont **fausses pour le code expédié** : elles
décrivent la variante C, INCONDITIONNELLE — celle que le diff rejette trois
paragraphes plus bas. La « MARCHE » de 209,5 px² que toute la première moitié du
commentaire présente comme fermée **reste ouverte**. Le seul travail que la
seconde borne fait réellement, sous sa forme expédiée, c'est le cas 6.

Même défaut, plus loin : « sa VALEUR n'est plus critique — 1,4 et 2 passent les
dix géométries à l'identique ». **Faux** : avec la règle expédiée,
`PLAN_LAISSE = 2` fait ROUGIR le cas 5 du banc de ce patch même, à **420,75 px²**
(mesuré). Là encore la phrase a été relevée sous C et laissée à côté de A.

## 2. BLOQUANT — la condition n'est sûre QUE si le morceau est DROIT

L'argument de fond du discriminant : « quand l'autre bout est un embout ROND,
`h < r` le protège DÉJÀ tout seul — un disque entier est devant le plan bien
avant que l'arc ne l'atteigne. »

**C'est vrai d'un morceau qui s'éloigne tout droit du plan, et faux dès qu'il
TOURNE** — c'est-à-dire exactement la famille de géométries pour laquelle la
laisse existe.

Régime : un trait épais qui se termine par un petit CROCHET (la queue d'un « J »,
un accent, une flèche), pris par un lasso en DEMI-PLAN qui ne le coupe qu'une
fois. Le morceau a donc un bout COUPÉ (plan fourni) et un bout ROND, et il tourne
à moins d'un rayon du plan. Découpe jouée par la vraie plomberie
(`rubansDepuisSections`). Oracle : l'aire du disque d'embout (rayon `r` autour du
dernier point) peinte par le morceau, contre le même morceau sans tranchage.

| arc/r = 1,22, bout d'en face ROND | perte du disque d'embout |
|---|---|
| **A = EXPÉDIÉ** | **250,1 px² (20,4 %) à r=20 · 2 538,0 px² (22,6 %) à r=60** |
| B = avant le patch | 250,1 / 2 538,0 — identique |
| C = min inconditionnel | 10,6 (0,9 %) / 27,2 (0,2 %) |
| D = `arc < r` d'origine | 10,6 / 27,2 |

Un embout rond perd **22,6 % de sa surface**, soit **2 538 px²** — cinq fois le
défaut de recoupe (523,3 px²) que la seconde borne a été ajoutée pour fermer. La
borne INCONDITIONNELLE le ferme entièrement ; **c'est la condition, et elle
seule, qui le laisse ouvert.**

Pourquoi le geste mesuré au navigateur ne l'a pas vu : sur un trait horizontal, le
morceau pris près du bout est DROIT, donc `h ≈ arc` et l'argument tient. Le geste
qui le casse n'a jamais été joué.

## 3. BLOQUANT — le cas 8 ne prouve pas ce que son titre promet (n°109)

Cartographie des pixels que le cas 8 compte comme « retirés » (coupure en (0,0),
normale (1,0) ; bout ROND en (5,20)) :

```
barycentre (−6,3 ; 25,4) · x ∈ [−14,9 ; −0,9] · y ∈ [−3,4 ; 38,4]
  y −5..0  :  15,1 px²   ← au voisinage de la coupure
  y 20..40 : 189,8 px²   ← SUR LE DISQUE D'EMBOUT ROND DE L'AUTRE BOUT
```

**93 % de ce que le cas 8 exige** (« le plan retire ≥ 100 px² ») **est
l'amputation du bout d'en face**, 20 à 38 px plus loin, pas le trim de la
coupure. Son titre — « est encore tranché **à sa coupure** » — nomme les 15,1 px²
et l'assertion porte sur les 209,5.

Et c'est le pire cas de figure : **le cas 8 fait de l'amputation un critère de
PASSAGE**. Vérifié — sous la borne inconditionnelle il rougit à `RETIRÉ 0`. Le
correctif juste de la §2 est donc désormais gardé comme une régression.

## 4. BLOQUANT — quatrième régime, et c'est une RÉGRESSION vs l'état d'avant

Un ruban transverse a TOUJOURS ses deux bouts coupés : **la condition ne le
protège jamais**, la seconde borne y est toujours active. Sur une brosse épaisse
avec une bande de lasso étroite, `arcTotal − r` passe SOUS la laisse et rend le
croissant. Mesuré (encre que le plan FOURNI tranche ; 0 = plan inerte) :

| r  | bande | arc/r | A (EXPÉDIÉ) | B (avant) | trim PERDU |
|----|-------|-------|-------------|-----------|------------|
| 60 | 40 px | 2,06  | 1 521,8     | 2 626,0   | −1 104 px² (**42 %**) |
| 60 | 35 px | 2,08  | 1 802,2     | 2 928,8   | −1 127 px² (38 %) |
| 60 | 30 px | 2,00  | 2 027,5     | 3 162,6   | −1 135 px² (36 %) |
| 90 | 40 px | 1,99  | 4 282,9     | 7 443,3   | −3 160 px² (42 %) |
| 90 | 35 px | 1,89  | **7,5**     | 7 610,6   | −7 603 px² (**100 %**) |
| 90 | 30 px | 1,91  | **5,8**     | 7 797,1   | −7 791 px² (**100 %**) |

À r=90 avec une bande de 30-35 px, **le plan redevient totalement inerte** : le
croissant de Reda, entier, revenu. Rien dans les deux bancs ne regarde là — le
cas 1 est à r=20/bande 60, où `arcTotal = 4,63 r` et la borne ne mord pas.

L'en-tête affirme pourtant : « elle ne coûte RIEN sur les quatre géométries de
gain — y compris un ruban transverse ÉTROIT (arc 43,9 pour **r = 20**) ». Un seul
rayon. C'est mot pour mot le piège que ce même commentaire énonce trois lignes
plus haut : « un plateau observé sur un axe n'est pas un plateau ».

## 5. BLOQUANT — la « dégradation assumée et bornée » n'est pas bornée

Morceau coupé aux DEUX bouts et plus court que son rayon : `arcTotal − r < 0`, la
fenêtre ne s'ouvre jamais. Encre peinte AU-DELÀ des deux plans (ce que le morceau
emporte en trop quand on le déplace) :

| r  | morceau | A (EXPÉDIÉ)   | B (avant) | facteur |
|----|---------|---------------|-----------|---------|
| 20 | 0,4 r   | 1 146,5 px²   | 60,0 px²  | ×19 |
| 60 | 0,4 r   | **10 702,0 px²** | 180,0 px² | **×59** |
| 60 | 1,0 r   | 9 987,5 px²   | 179,3 px² | ×56 |

Les deux bouts redeviennent RONDS : c'est l'arrondi de coupure que `netCut`/T20
et la leçon n°65 existent pour supprimer. Ce n'est pas « rendre un bord rond à un
disque » — c'est **recouper une brosse épaisse en tranches et voir chaque tranche
bourgeonner deux bulbes**. Et l'argumentaire se contredit : 5,2 points de débord
disqualifient la borne inconditionnelle (§ discriminant), mais ×59 de débord ici
sont « le bon sens d'erreur ».

Le cas 6 de ce patch **produit déjà un enfant de ce régime** (`arc/r mini 0,04` à
r=60) et ne le voit pas : son oracle ne compte que l'encre DÉTRUITE, jamais
l'encre EN TROP. C'est le trou structurel — aucun cas des deux bancs n'a d'oracle
de SURPLUS sur une recoupe.

## 6. MAJEUR — le bout PLAT du surligneur : l'implication est fausse au code

« le bout PLAT d'un surligneur … porte bien un plan (`clipEnd` vient de
`capEnd === false`) — il est donc protégé ».

Au code (`src/tessellate.ts`) :

```
1119  const flat = opts.tip === 'flat'
1134  const cutEnd = opts.capEnd === false
1136  const flatEnd = flat && !cutEnd
1151  const clipEnd = netCut && cutEnd
```

`capEnd === false` veut dire **COUPÉ**, pas plat. Un embout marqueur est
`opts.tip === 'flat'`, un drapeau ORTHOGONAL ; à une vraie extrémité de tracé
`capEnd !== false`, donc `flatEnd` est vrai et **`clipEnd` est FAUX**. Un morceau
coupé d'un côté et à embout PLAT de l'autre a donc `cutEOn === false` : **la
seconde borne ne s'y applique pas**. L'implication écrite est fausse.

La conclusion (« protégé ») tient aujourd'hui, mais pour deux autres raisons, et
il faut que le commentaire le dise : (a) `netCut: s.alpha >= 1`
(`src/main.ts:1044` et `1290`) — le surligneur est translucide, donc il n'a
AUCUN plan ; (b) les quads ne sont jamais rabattus, et un embout plat est porté
par un quad prolongé, pas par un disque. Je n'ai mesuré aucune perte imputable à
la fenêtre sur un embout plat.

Mais un trait OPAQUE à embout plat existe déjà : le remplissage
(`src/main.ts:11328`, `tip: 'flat'`, alpha 1) et n'importe quelle brosse passée
en « Rectangulaire » au Brush Studio (`src/brushstudio.ts:1583`). L'invariant tel
qu'écrit sera cru le jour où l'un des deux garde-fous réels tombera.

## 7. Chemin pointeur→pixel — RAS sur le fond, une phrase à corriger

Rien de la liste noire : aucun hash, `structuredClone`, spread, `map/filter` par
frame, reconstruction de scène, React/DOM, `await`, persistance, ni écouteur
ajouté. Le diff n'ajoute qu'une expression dans la boucle de sub-points.

Un point factuel : `const bout = arcTotal - r` (ligne 1299) est **hissé au-dessus
du court-circuit** — le trait EN COURS l'évalue une fois par sub-point, alors que
le commentaire juste au-dessus dit qu'un trait ordinaire « n'évalue rien de tout
ceci ». Coût mesuré : 0,26 ms/trait sur 900 points, avant et après
indiscernables (le bruit inter-exécutions, ±0,05 ms, dépasse l'écart). **Sans
conséquence — mais la phrase est à corriger, pas le code.**

## 8. Les bancs

- **cas 6** — l'oracle réunion-vs-parent est le bon, et le témoin (mêmes enfants
  sans plan hérité) vaut mieux qu'un seuil. Deux réserves : `TEMOIN_MARGE = 20`
  px² contre un témoin de **19,0** px² à r=60 laisse passer un hérité qui
  détruirait **plus du double** du témoin ; et l'oracle est aveugle au SURPLUS
  (§5). Pas de ratio sur ensemble vide (n°101) : `.find(x => x.refus)?.refus ??`
  court-circuite avant les `.some(x => x.herite…)`, et `prise === 0` est gardé.
- **cas 7** — honnête et discriminant : la laisse retirée, il rougit à
  **297,25 px²**, exactement le chiffre annoncé. C'est le seul des trois leviers
  dont la preuve par sabotage tient telle qu'elle est écrite.
- **cas 8** — voir §3.
- **cas 10 (coupe-biais)** — ses gardes de prémisse sont correctes (erreurs JS,
  `transverse === true`, `prise > 0` avant le ratio). Mais **il ne peut pas
  discriminer ce diff** : d'après la table de l'auteur lui-même, le MANQUE est
  identique (18 px, 1,05 %) sous les trois fenêtres, et le cas n'asserte que le
  manque. Le rapporter honnêtement ne le rend pas informatif : il passerait
  inchangé si la seconde borne était retirée.

## 9. Le reliquat du cas 1 nominal (+2 px) — l'explication n'est pas la bonne

« le ruban transverse a ses DEUX bouts coupés, donc la borne s'y applique
légitimement ». Mesuré sur la géométrie nominale exacte (`PENTE 6`,
`LARGEUR_BANDE 60`, r=20), ruban pris :

```
capStart=false capEnd=false · arcTotal = 92,6 px = 4,63 r · rayons max 20
la 2e borne mord ssi ∃ un sub-point où r > arcTotal/2,4 = 38,6  ⇒  INERTE
```

**La borne ne mord pas sur ce ruban, d'un facteur 2.** Les deux morceaux restants
n'ont qu'UN bout coupé chacun (`capStart=true` / `capEnd=true`), donc
`cutSOn`/`cutEOn` faux : pas de borne non plus. Le mécanisme invoqué ne peut pas
être la cause. ±2 px est très probablement de la gigue inter-exécutions du banc
navigateur — mais alors il faut l'établir (deux passes du même build), pas
l'expliquer.

---

## Réponses directes

1. **La condition est-elle sûre ?** Non — elle n'est vraie que sur un morceau
   DROIT. Régime qui la casse, mesuré : morceau qui tourne à moins d'un rayon du
   plan, bout d'en face rond, `arc/r < laisse` → **22,6 % de l'embout détruit,
   2 538 px² à r=60** (§2). Rayon variable et `radiusScale` : rien trouvé de plus
   grave, mais noter que `bout = arcTotal − r` emploie le rayon LOCAL du
   sub-point, pas celui du bout d'en face — c'est la grandeur du MAUVAIS bout, et
   c'est ce qui rend le §4 et le §5 possibles.
2. **Les trois leviers se recouvrent-ils sans trou ?** Non. Deux régimes passent
   entre les mailles (§4 ruban transverse étroit à grosse brosse, jusqu'à 100 %
   du trim perdu ; §5 morceau court coupé aux deux bouts, ×59 de débord), et un
   troisième est laissé ouvert DÉLIBÉRÉMENT par la condition (§2). Le cas 7
   défend correctement la laisse ; le cas 6 défend la borne ; le cas 8 « défend »
   la condition en gardant un défaut.
3. **Le bout PLAT** — l'implication est fausse au code (§6). Il n'est pas protégé
   par ce qu'écrit le commentaire ; il l'est par `netCut` et par les quads.
4. **Chemin chaud** — RAS. Une lecture de plus par sub-point, sous le bruit (§7).
5. **Les bancs** — cas 6 et 7 tiennent, cas 8 regarde ailleurs et garde le
   défaut, cas 10 est inerte vis-à-vis du changement (§8).
6. **Le +2 px** — l'explication donnée est réfutée par la mesure (§9).

## Piste mesurée, pour ne pas rendre qu'un refus

`max(r, min(laisse·r, arcTotal − r))`, **INCONDITIONNELLE** (le plancher à `r`
est la règle d'origine, celle qui protégeait déjà l'embout rond) :

- `banc:plans-coupe` cas 1-7 **tous verts** (5 → 0 ; 6 vert ; 7 → 7,5) ;
- perte du disque d'embout du crochet : **0,2-0,9 %** au lieu de 20-23 % (§2 fermé) ;
- morceau court coupé aux deux bouts : **retour à 178-180 px²** (§5 fermé) ;
- ruban transverse : r=90/bande 30-35 **restauré à 7 610 / 7 797 px²** (le 100 %
  du §4 fermé) — **résiduel : à r=60/bande 30-40 le trim reste à 1 522-2 028 vs
  2 626-3 163, soit 36-42 % encore perdus.** Un plancher fondé sur le rayon du
  bout D'EN FACE plutôt que sur le rayon local est la piste suivante à mesurer ;
- le cas 8 rougit — c'est attendu et souhaitable : il asserte le défaut.

Je n'ai modifié aucun fichier du dépôt de travail ; tout ce qui précède vit dans
`scratchpad/g5` (worktree jetable) et dans `scratchpad/g5/bancs/probe*.mjs`.

---
---

# DEUXIÈME PASSE — les deux questions fermées

Objet audité : instantané figé de l'arbre de travail, recopié dans le worktree
jetable `scratchpad/g6` (détaché sur `cff9a56`). Empreintes :

```
src/tessellate.ts           96ad5f16b83d047002fe756c10c44062e9889e99
bancs/banc-plans-coupe.mjs  8173b7f29ab367d11e5316daba1b58e7ec666fb4
bancs/banc-coupe-biais.mjs  16447d29d384ced6ccb282e0feea1093925ac1c6
```

(Pour mémoire : `cff9a56:src/tessellate.ts` = `19fc236…`, ce qui confirme que le
patch figé de la passe 1 était bien coupé sur HEAD.)

## Q1 — LE CONSTAT 1 N'EST PAS FERMÉ. Deux choses, dans l'ordre d'importance.

### (a) La prémisse est fausse : `src/tessellate.ts` a reçu ~100 lignes EXÉCUTABLES

Tu m'écris : « la seule ligne exécutable changée par rapport à ce que tu as
audité est nulle — `src/tessellate.ts` n'a reçu que du commentaire (+122 lignes,
0 exécutable) ».

Tu as raison sur le point étroit, et je le certifie : **les lignes 1369-1371
(`bout`, `clampS`, `clampE`) sont identiques au bit** à ce que j'ai audité.

Mais le fichier, lui, ne l'est pas. Diff commentaires-et-blancs retirés, entre ma
version auditée et l'arbre : **+100 lignes exécutables, −10**. Ce ne sont pas des
détails :

```
+ const QUAD_LAISSE = 1.4
+ const qAx/qAy/qBx/qBy = new Float64Array(8)          ← 4 tampons au niveau module
+ function clipDemiPlan(n, px, py, nx, ny): number      ← Sutherland-Hodgman
+ const quadCoupe = netCut && (capStart === false || capEnd === false)
- ensureGeometry((m*(J+1) + quads*4)*2,  m*J*3 + quads*6)
+ ensureGeometry((m*(J+1) + quads*(quadCoupe?6:4))*2, m*J*3 + quads*(quadCoupe?12:6))
- skipDisk : ((i===0 && (flatStart || clipStart)) || (i===m-1 && (flat || clipEnd)))
+ skipDisk : ((i===0 && (flatStart || (clipStart && !cutSFourni))) || …)
+ const fenQ = r * QUAD_LAISSE
+ const coupeS = cutSOn && arc < fenQ && derriere(…)    ← LES QUADS SONT MAINTENANT RABATTUS
```

Ce code est POSTÉRIEUR au patch figé : aucun des instantanés du scratchpad
antérieurs à 17:01 (`te2..te6.orig`, `main.sain2.ts`) ne contient `clipDemiPlan`,
et le patch figé n'en contient pas une ligne.

**Je n'ai pas audité ce chantier** et je ne me prononce pas sur lui. Je constate
seulement qu'il existe, qu'il **inverse l'invariant « LES QUADS NE SONT JAMAIS
RABATTUS »** — celui que le commentaire voisin dit tenir « la distinction qui
règle le LISERÉ vu par Reda (leçon n°69) » — et que sa fenêtre à lui
(`arc < r · QUAD_LAISSE`) n'a **ni seconde borne ni condition**. Committer en
croyant « 0 exécutable » est le vrai risque de ce tour.

### (b) La table corrigée est DÉJÀ périmée — la leçon n°104 s'est rejouée sur elle

La FORME est juste, et je l'accepte sans réserve : colonnes A/B/C explicites,
avertissement sur la version antérieure, la marche déclarée OUVERTE avec son
chiffre, la divergence droit/coudé expliquée. C'est exactement ce qu'il fallait
écrire.

Mais les NOMBRES ont été relevés sur le build d'avant le clipping des quads. Banc
rejoué sur l'instantané ci-dessus :

| cellule du commentaire     | annoncé | mesuré sur l'ARBRE | écart |
|----------------------------|---------|--------------------|-------|
| c1 ruban transverse (A)    | 298,3   | **465**            | ×1,56 |
| c2 (A)                     | 15,8    | l'oracle du cas 2 a changé — il imprime « MANQUE 8,5 » | sans objet |
| c5 demi-tour (A)           | 2,5     | **4**              | ×1,6  |
| c6 recoupe r=60 (A)        | 19,0    | **21,0**           | (témoin 25,5, pas 19,0) |
| c6 recoupe r=60 (B)        | 523,3   | **1 116,8**        | ×2,1  |
| c7 retour loin (A)         | 7,5     | 7,5                | ✅ la seule juste |
| c8 trim d'un court (A)     | 15,8    | **158,5**          | ×10   |
| la MARCHE                  | 193,8   | **301,5**          | ×1,56 |

**Sept cellules, une seule exacte.** Le commentaire qui s'ouvre par « ⚠️ LA TABLE
CI-DESSOUS DÉCRIT LE CODE EXPÉDIÉ, ET C'EST UNE CORRECTION… C'est la leçon n°104 :
une mesure survit au code qu'elle décrivait » **ne décrit pas le code expédié**, et
pour la raison exacte qu'il énonce.

Ce qui SURVIT à la correction, en revanche, et qui est la vraie prise : le fait
qualitatif « A et B sont identiques partout sauf au cas 6 » reste vrai sur
l'arbre (vérifié : sous B, seul le cas 6 rougit). La structure de l'argument
tient ; ce sont ses chiffres qui ne tiennent pas.

## Q2 — LE NOUVEAU CAS 8 : la COUPURE est la bonne, la CALIBRATION ne l'est pas

Ce qui est réglé, et c'est réel : il n'additionne plus deux effets de signe
opposé, il asserte le seul gain, il nomme le défaut et l'imprime. Et sa
contre-preuve tient — vérifié sur l'arbre :

```
A = EXPÉDIÉ           près de la coupure 158,5 · près du bout rond 301,5   OK
C = inconditionnel    près de la coupure   0   · près du bout rond   0     KO
D = `arc < r`         près de la coupure   0   · près du bout rond   0     KO
```

Non : un cas qui reporte une grandeur qu'il sait mauvaise n'est pas complaisant
*par principe*. Il le devient à deux conditions, et **les deux sont réunies ici**.

**1. La moitié REPORTÉE n'a pas de plafond, et elle a DÉJÀ grandi sans que rien
ne bouge.** Le commentaire dit 193,8 px² ; l'arbre imprime **301,5 px² — +56 %** —
et le cas est resté vert. Une grandeur reportée sans borne n'est pas un rapport,
c'est une amnistie : elle documente le défaut le jour où on l'écrit et l'autorise
tous les jours suivants. C'est même la version *silencieuse* du défaut d'origine —
avant, le défaut était certifié à l'endroit ; maintenant il est certifié par
omission.

**2. La moitié ASSERTÉE est calibrée 16 fois trop bas.** Elle exige ≥ 10 px² et
en mesure 158,5. Un plancher 16× sous la valeur ne peut pas voir un effondrement
de 90 % du trim qu'il certifie — et ma passe 1 a mesuré des géométries où ce trim
tombe littéralement à zéro (r=90, bande 30-35 px : 7,5 px² contre 7 610). Le cas
resterait vert.

**Le correctif est le même pour les deux moitiés, et c'est un instrument que ce
projet a déjà accepté (cas 6) : un TÉMOIN, pas un nombre rond.** Le trim asserté
« ≥ celui de la règle B (laisse seule), à marge près » ; la marche reportée
« ≤ celle de la règle B, à marge près ». Les deux suivent alors la géométrie, ne
se re-choisissent à aucun rayon, et **la marche cesse de pouvoir grandir en
silence** — ce qui est précisément ce qui vient de se passer entre l'écriture du
commentaire et l'arbre.

Tant que ces deux témoins ne sont pas posés, le cas 8 ne doit pas être compté
comme « le cas qui défend la condition ».

---

## PARKING — constats de la passe 1 non refermés, une ligne chacun, sans nouvelle mesure

1. **§2 la marche, mesurée plus grande ailleurs** — sur un trait à crochet
   terminal pris par un lasso en DEMI-PLAN (donc un vrai geste), l'embout rond
   perd **22,6 %, soit 2 538 px² à r=60** ; c'est la même marche que l'auteur
   déclare ouverte, avec une seconde géométrie et un ordre de grandeur.
2. **§4 ruban transverse étroit sur brosse épaisse** — jusqu'à **100 % du trim
   perdu** vs l'état d'avant (r=90/bande 30-35 : 7,5 contre 7 610) ; non
   mentionné nulle part, et à re-mesurer maintenant que les quads sont rabattus.
3. **§5 morceau court coupé aux deux bouts** — débord ×59 (180 → **10 702 px² à
   r=60**) ; le paragraphe « DÉGRADATION ASSUMÉE ET BORNÉE » est inchangé et ne
   porte aucun de ces deux chiffres.
4. **§6 le bout PLAT** — le paragraphe est inchangé et son implication reste
   fausse au code (`clipEnd = netCut && capEnd === false`, l'embout marqueur est
   `tip === 'flat'`) ; et l'un des deux garde-fous réels que je citais — « les
   quads ne sont jamais rabattus » — vient de tomber dans le même arbre.
5. **§7 chemin chaud** — `const bout = arcTotal - r` reste hissé au-dessus du
   court-circuit, contre ce que dit le commentaire ; coût sous le bruit.
6. **§8 `TEMOIN_MARGE = 20`** — contre un témoin qui vaut maintenant 25,5 px², le
   cas 6 passerait encore si l'hérité détruisait près du double.
7. **§8 cas 10 (`banc-coupe-biais`)** — n'asserte que le manque, identique sous
   les trois fenêtres : inerte vis-à-vis de ce changement.
8. **§9 le +2 px du cas 1 nominal** — l'explication donnée est réfutée (la borne
   est inerte sur ce ruban, `arcTotal = 4,63 r`) ; à établir comme gigue.
9. **L'empreinte `7b7ddea7b997`** — toujours introuvable sur quoi que ce soit.

Aucun fichier du dépôt de travail modifié. Tout vit dans `scratchpad/g5` et
`scratchpad/g6` (worktrees jetables).
