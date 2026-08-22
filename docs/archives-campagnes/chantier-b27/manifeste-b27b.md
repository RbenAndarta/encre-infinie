# MANIFESTE T-B27b — les arêtes ont leur propre budget (2026-08-22)

Base : `8258e46`. Remède **(A)** : budgets SÉPARÉS pour les loupes et les arêtes,
arbitré après que la mesure eut renversé l'hypothèse du mandat (§ 2).
Instrument archivé : `$SP/b27b/mesures-b27b.sh`.

## ⚠️ RETRAIT DE L'ÉVICTION (décision du lead, sur ma proposition)
Le mécanisme d'éviction est **RETIRÉ**, pas livré : la mesure ayant montré que
les slots étaient tenus par des ARÊTES saines, aucun montage connu ne sature 24
LOUPES ordinaires — c'était donc **du code sans rouge**, ce que la doctrine du
registre refuse déjà ailleurs (entrée B26). Le diff est strictement mono-sujet.
Ce qui reste : `LOUPE_MAX` qui ne compte plus que les loupes, `ARETE_MAX` neuf,
les deux comptes locaux, les deux drapeaux publiés, les deux ratios du HUD.
Ce qui part : `evincerPourLoupe` et ses quatre rangs, le garde anti-battement,
le budget d'essais, `loupeEcrasee` (plus aucun lecteur) et ses deux seuils, les
cinq compteurs ventilés, la sonde `evictions`. `noeudDeRendu`, extrait pour
l'éviction, est **RÉINLINÉ** : `aRendu` redevient identique au nu AU BIT (md5
`7306be92…` des deux côtés, vérifié par la garde src). Le mécanisme complet est
décrit en dette (B46/B47), prêt à re-coder le jour où un rouge existe.
(`LOUPE_DEG_DISTINCTS`) n'existe plus, et le cas de banc qui le gardait a été
retiré. **Aucune affirmation de ce manifeste ne repose plus sur lui.**

## ═══ LA SÉRIE PUBLIÉE : Z1 (la dernière, et elle seule) ═══

## Empreinte 2 — BANC `banc-budget-aretes.mjs` **86edfcef2c635764**
## Empreinte 3 — SRC : nu `2191552252cb5580` (= `8258e46`) · final
##   `50ab5ea64677bd55` (= le dépôt) · sab-fusion `0465c2d793c0c908`
## Empreinte 4 — IDLE : **77,44 % au début, 83,48 % à la fin**
## Empreinte 5 — CWD : le DÉPÔT (chemin à ESPACES) ; 5371/5372/5373 ; 5173 jamais touché

## Empreinte 1 — SORTIES + sha, pris APRÈS fermeture (n°130)
```
run-Z1-final.log       exit=0 · 12 OK · 0 KO · 1 CP tombée   7c20d3af9ad6843c
run-Z1-nu.log          exit=1 ·  8 OK · 4 KO  ← LE ROUGE     0773a073812b238b
run-Z1-sab-fusion.log  exit=1 · 10 OK · 2 KO  ← le sabotage  65ae77080134f678
run-Z1-loupe-noeud.log exit=0 · 10 OK · 0 KO · 1 rouge connu (B21)  db2b346486bc0f49
run-Z1-mur-f64.log     exit=0 ·  8 OK · 0 KO                       8524e5d422c6f2e7
Z1-emp-nu / Z1-emp-final                 44b2a2bf32074269  (identiques)
Z1-emp-legacy-nu / Z1-emp-legacy-final   5d6843e6767eef1b  (identiques)
```
⚠️ **LES CINQ SHA DE SORTIE SONT INCHANGÉS** par rapport à la série H2, y compris
après le correctif du biais d'une frame (ci-dessous) : `loupe-noeud` et
`mur-f64` restent BIT-IDENTIQUES à leurs références historiques, et les deux
neutres reproduisent `44b2a2bf` / `5d6843e6` (doc `51aeb380`, globales
`c9a44717` / `7823c5f4`), garde de prémisse traversée.

## LE BIAIS D'UNE FRAME — CORRIGÉ (dette B50 fermée)
Les deux comptes du HUD étaient publiés AVANT la purge de `mounted`, qui appelle
`retirerLoupe(s, false)` → `ancresLoupe.delete` : sur toute frame où la purge
libérait une ancre, la somme publiée dépassait `ancresLoupe.size` jusqu'à la
passe suivante. Le HUD surcomptait donc d'un cran — il mentait à Reda de la
façon même que ce correctif vise, en plus petit — et **le cas de banc qui assère
`loupes + arêtes === actifs` pouvait ROUGIR PAR INTERMITTENCE**, lisant ses deux
membres à quelques millisecondes d'écart (famille B19).
**RECOMPTÉS après `mounted = still`, pas seulement déplacés** : `nLoupes` et
`nAretes` sont les comptes d'AVANT la purge ; les déplacer sans les refaire
aurait publié les mêmes valeurs périmées ailleurs. Coût : au pire 280 lectures
de booléen, une fois par passe caméra-sale.
⚠️ **CE CORRECTIF NE DÉPLACE AUCUN SHA DE SORTIE** (mesuré ci-dessus), ce qui
dit exactement sa nature : sur ce montage la purge ne libérait pas d'ancre au
moment de la lecture — le cas était vert **par chance, pas par construction**.
Le correctif est donc PRÉVENTIF, et c'est le seul type de rouge intermittent
qu'on puisse tuer avant de l'avoir vu.
⚠️ Ce qui RESTE est le contrat : ces comptes vieillissent toujours à caméra
immobile (`refreshVisible` ne tourne que sous `camera.dirty`). Le
vieillissement TEMPOREL est assumé et documenté ; c'est le biais SYSTÉMATIQUE
qui disparaît.

## LE PATCH DE SÉRIE NE CONTENAIT PAS LE BANC — corrigé à la cause
`mesures-b27b.sh` faisait `git diff HEAD`, **qui ignore les fichiers non
suivis** : tant que `banc-budget-aretes.mjs` est `??`, aucune série n'était
reconstructible côté banc (la garde l'a vérifié sur `diff-H2.patch` : zéro
trace). `git add -N .` ajouté avant le diff — le patch Z1 contient désormais le
banc (vérifié). L'habitude venait de T5a et s'était perdue.

## ✅ `banc:mur-f64` — RÉFÉRENCE **PRÉSERVÉE** : `8524e5d422c6f2e7`
**ÉTAT LIVRÉ, vérifié sur le disque** (fichier `55989804ffb871fb`) : la clef
garde son nom `loupes`, la ligne dit toujours « 1 loupe(s) », **le renommage
n'est PAS appliqué**, et la réserve vit en COMMENTAIRE (`:78-97`). La sortie
est `8524e5d422c6f2e7`, 8 OK · 0 KO — la référence historique, comparable à
toutes les archives antérieures sans exception à porter.

CE QUE LA RÉSERVE DIT, et pourquoi elle était nécessaire :
`banc-mur-f64.mjs` lit `reancrage().actifs` en le nommant localement `loupes`.
Or `actifs` vaut `ancresLoupe.size`, qui compte les loupes ET les arêtes. Aux
deux paliers de ce banc (zoomₐ 4,8e16 et 5e18, soit **171×** et **17 764×**
au-dessus du seuil d'arête), le trait est ancré EN ARÊTE : la ligne annonce
donc « 1 loupe(s) » pour ZÉRO loupe. **On explique, on ne renomme pas** — le
sha de ce banc sert de témoin de non-régression à toutes les tranches du
chantier, et le coût d'une référence déplacée dépasse le gain d'une étiquette
exacte sur un banc-témoin.

⚠️ **HISTORIQUE, consigné parce que le sha a fait l'aller-retour pendant la
revue** (trois arbitrages contraires du lead, assumés par lui) : renommage
appliqué → sortie `e19561a244c13184` ; annulé au profit du commentaire seul →
retour à `8524e5d4` ; ré-appliqué ; **ANNULÉ EN FINAL**, qui est l'état livré.
**ACQUIS DE MESURE, et c'est le seul bénéfice de cet aller-retour** : avec la
réserve en commentaire SEULE, la sortie reste `8524e5d422c6f2e7` — **un
commentaire ne déplace donc PAS la sortie d'un banc-témoin**, mesuré des deux
côtés, et re-confirmé indépendamment par la garde adverse (deux fois, plus une
troisième sur `banc-budget-aretes` dont la prose n'a pas davantage déplacé la
sortie). C'est ce qui rendra le choix libre pour les quatre bancs de la dette
B48 : commenter sans déplacer.
⚠️ **CE MANIFESTE A LUI-MÊME PORTÉ L'AFFIRMATION INVERSE** (« NOUVELLE
RÉFÉRENCE `e19561a2` ») pendant que le code rendait `8524e5d4` — attrapé par la
garde adverse, qui a mesuré le fichier au lieu de croire le document. C'est la
n°127 dans sa forme la plus coûteuse : un manifeste qui décrit un état que le
code n'a pas ferait lire une régression à quiconque rejoue le banc après le
commit.
⚠️ **LA PRÉDICTION INITIALE DE LA GARDE REPOSAIT SUR UNE CONFUSION DE SONDES**,
et il faut le dire pour qu'un relecteur qui la retrouve ne croie pas à un
problème dissimulé : elle craignait que le correctif du HUD change ce sha. Il ne
l'a PAS changé — ce banc lit `reancrage().actifs` (intacte) et non
`debugInfo.loupes` (corrigée), deux champs distincts, vérifié indépendamment par
le lead et par moi. Le sha ne change qu'à cause du renommage, décidé ensuite.

## ⛔ LE HUD ALLAIT MENTIR À REDA (bloquant garde src) — corrigé, VU, et GARDÉ
`debugInfo` publiait `ancresLoupe.size` en face de `LOUPE_MAX` : deux
populations, un seul ratio (n°50 sur un INDICATEUR). Corrigé en DEUX ratios, et
**vérifié sur la ligne qu'il lira**, overlay ouvert par la touche `d` :
```
« loupe  6/24 loupes · 22/256 arêtes · pire écart 0.290 px écran (étendue) »
sonde au même instant : actifs 28 · aretes 22 · aucun plafond levé
```
**ET DÉSORMAIS GARDÉ PAR UN CAS** (`B27b · LE HUD DIT LA VÉRITÉ À REDA`), qui
lit la ligne du HUD et assère `loupes_affichées + arêtes_affichées === actifs`
avec `loupes_affichées ≤ LOUPE_MAX`. **SON ROUGE EST JOUÉ** : sur le nu il rend
`format non reconnu → « loupe 24/24 actives · pire écart 28967857360.840 px
écran (étendue) »` — c'est-à-dire la saturation permanente que Reda aurait lue.
Un correctif qui vise l'œil est invisible à toute assertion structurelle : sans
ce cas, il n'était gardé par rien.
⚠️ **CONTREPARTIE DU CHOIX D'IMPLÉMENTATION, écrite au code** : les deux comptes
sont PUBLIÉS par `refreshVisible` (jamais recomptés dans `debug.frame`, appelée
à chaque frame), donc ils **VIEILLISSENT à caméra immobile** — un chiffre figé
après un ⌘Z est le CONTRAT de cette famille de sondes, pas un bug ;
`retirerLoupes()` les remet à zéro avec les deux drapeaux.

## LES LECTEURS DES DEUX SONDES (grep exhaustif, demandé par le lead)
- `debugInfo.loupes` (le HUD) : **UN seul lecteur**, `src/debug.ts:281`.
- `reancrage().actifs` : **6 bancs** — `banc-budget-aretes` (ventilé par cette
  tranche), `banc-mur-f64` (corrigé ici), et **4 QUI PORTENT ENCORE L'ÉTIQUETTE
  IMPRÉCISE** : `banc-loupe-vide` (2 lignes), `banc-zoom-profond` (~12 lignes),
  `banc-loupe-noeud` (1, neutre : « actifs »), `banc-naissance-profonde` /
  `banc-profondeur-sans-borne` (lisent `reancrage()` sans toucher `actifs`).
  ⚠️ **NON CORRIGÉS, ET C'EST UN CHOIX** : l'étiquette « loupe(s) » sur `actifs`
  est IMPRÉCISE partout (le champ a toujours compté les deux populations), mais
  elle n'est TROMPEUSE que là où des arêtes coexistent — ce que la garde a
  mesuré pour `mur-f64` et pour lui seul. Les corriger en bloc déplacerait les
  références de plusieurs bancs pour une raison cosmétique, hors du sujet de
  cette tranche (protocole §1). Listés ici pour qu'on ne découvre pas le
  troisième dans six mois.

## 1. CE QUE LA MESURE REPRODUIT
Montage-saturation (30 paliers ×10^2, **pivot DANS l'encre**) : 24/24 plafond
dès 10^54, `poses 24 · rendus 0`. Contre-épreuve `LOUPE_MAX` 24 → 999 : le
demandeur obtient sa loupe AVEC mesh. C'est bien le plafond qui bloquait.
⚠️ **PIVOT LOAD-BEARING, désormais ASSERTÉ dans le banc** : à y=500 (200 px sous
le trait), `poses 0 · rendus 0 · loupes 0` sur trente paliers — le banc serait
vert sans rien exercer (n°101). La prémisse « le montage a produit des
titulaires » interdit qu'un futur ajustement le rende muet.

## 2. CE QUE LA MESURE A RENVERSÉ (et qui a fondé l'arbitrage)
**Les 24 slots étaient tenus par des ARÊTES EXACTES** (`aretes: 24` sur 24
actifs, toutes `exigeExact = true`, zoomₐ 10^53-10^63, chacune 4 sommets /
2 distincts) — pas par des loupes mortes.
- Le « distincts 2/4 » du constat B27-2a n'est PAS une dégénérescence f32 :
  c'est la forme SAINE d'un demi-plan. Le critère B25 les aurait sacrifiées les
  premières. D'où la **garde de forme** (`ancreArete` en tête de `loupeEcrasee`)
  et la règle générale : *un seuil qui qualifie une FORME doit NOMMER la forme
  qu'il qualifie.*
- Le doc de `LOUPE_MAX` tranchait déjà sans qu'on l'ait lu ainsi : ses deux
  justifications parlent d'une FENÊTRE de clip, qu'une arête n'a pas. Les arêtes
  étaient tombées sous ce plafond par héritage de plomberie, pas par décision.

## 3. LE BUDGET `ARETE_MAX`, ET CE QUE SA MESURE A DIT D'AUTRE
Budget desserré à 96 pour ne pas mesurer sa propre bride :
| montage | crête d'arêtes |
|---|---|
| 30 paliers ×10^2 (campagne) | **25** (60 triangles) |
| 60 paliers (le double) | **55** (120 triangles) |
| `?seed=8000` DENSE au fond du zoom | **25** |
**La crête suit le nombre de traits posés en profondeur, PAS les étages** :
doubler les paliers double la crête. Il n'existe donc pas de crête naturelle à
border — le zoom n'ayant plus de plafond, un document peut porter autant de
traits profonds qu'on en pose. `ARETE_MAX = 256` n'est donc pas « la crête plus
une marge » mais une **borne de COÛT** : ×4,6 la plus haute crête mesurée, deux
ordres de grandeur sous `MAX_MOUNTED` (3 500, inchangé). Le coût du regret a
tranché (n°125) : trop bas, ce plafond RECRÉE les parasites f32 que le chantier
répare ; trop haut, il coûte des draw calls déjà bornés ailleurs.
⚠️ Le coût GPU réel n'est pas mesuré et ne peut pas l'être ici (n°23) : ce qui
est mesuré est un COMPTE de géométrie.

## 4. TROIS DÉFAUTS TROUVÉS DANS MES PROPRES INSTRUMENTS (tous corrigés)
- **`px 0` à 10^60 était une accusation FAUSSE, et elle était de moi.** Le
  comparateur lisait son « fond » en (2,2) ; au fond du zoom l'écran est
  entièrement dans l'uni d'un trait — mesuré, les quatre sondes rendent
  `28,28,30`, coin compris (papier `247,245,240`). Il comparait l'encre à
  l'encre. Référence corrigée : le PAPIER DU DOCUMENT
  (`stack.background.color`, la source unique — n°66). Après : `px 20000`.
  **Ce n'était NI B40 NI B42** : aucune dette à leur imputer.
- **Le critère d'immunité était inadapté** : il exigeait `distincts > 2` sur le
  trait frais, or celui-ci vit dans un CHUNK (`distincts 0/0` y est normal) —
  l'assertion demandait donc que le trait ait pris une loupe, l'INVERSE de
  l'immunité. Corrigé : encre présente ET `A` sous le seuil (2,4e2 / 8,4e5).
- **La contre-preuve PASSAIT** (téléport loin de l'encre) : au fond du zoom,
  10^6 unités de RACINE ne déplacent pas l'écran d'un pixel. Déplacée sur le
  PAPIER VIERGE, où l'instrument doit rendre 0 : elle TOMBE.
- **ET LE PLUS DANGEREUX — un neutre PROUVÉ SUR DEUX ÉCHECS.** Les scripts
  d'empreinte pointaient vers un worktree supprimé : les quatre sorties étaient
  des stack traces, identiques, et `diff` rendait 0. J'ai failli annoncer
  « neutres au bit » sur deux erreurs (n°101). Le script porte désormais une
  garde de prémisse : une sortie sans `"globale"` n'est pas une empreinte et on
  ne conclut pas dessus.

## 5. RÈGLES D'INSTRUMENT DU CHANTIER (elles valent au-delà de la tranche)
1. **Les serveurs s'arrêtent AVANT le retrait des worktrees** — sinon vite
   réécrit `node_modules/.vite` derrière et les répertoires morts renaissent.
2. **Un préfixe de série par passe**, sans quoi une passe écrase la référence à
   laquelle on veut se comparer.
3. **Une garde de prémisse d'A/B** (sha des deux arbres) : elle couvre ce qu'un
   code de retour ne voit pas — un devêtement qui RÉUSSIT sans mordre.
4. **Une garde de prémisse des NEUTRES** (§ 4) : deux échecs identiques se
   comparent « au bit ».

## 6. ENQUÊTE B40 — LE CHIFFRE EST UN ARTEFACT, LA SUBSTANCE N'EST PAS TRANCHÉE

B40 dit : « un trait FRAIS posé quand l'écran est DANS l'UNI d'un trait ancien
est INVISIBLE (px 0 dès 10^6) ». Question posée : est-ce le même mirage que mon
« px 0 à 10^60 » ?

**CE QUI EST PROUVÉ — le CHIFFRE de B40 est un artefact d'instrument.** A/B des
deux références sur le même écran, dans l'uni à 10^6 : référence **PAPIER →
5 000 px** (l'écran est PLEIN d'encre), référence **COIN D'ÉCRAN → 0**. Un
comparateur qui prend son fond à l'écran rend donc « px 0 » sur une vue saturée
d'encre. Le « px 0 » de la dette ne prouve rien.

**CE QUI N'EST PAS TRANCHÉ — la substance.** Le trait frais est-il rendu ? Trois
oracles construits, aucun ne conclut, et c'est la garde qui l'a dit avant
publication :
1. `px` avec référence d'écran — ment (ci-dessus) ;
2. **DELTA de pixels avant/après le tracé — NE SÉPARE PAS** « non rendu » de
   « rendu de la même couleur ». Mesuré à zoom 1, où tout est manifestement
   affiché : l'encre est OPAQUE (`alpha 1`, `#1c1c1e`) et quatre traits
   superposés rendent `28,28,30` CONSTANT, zéro pixel changé. L'oracle rendrait
   donc « invisible » sur un moteur parfait ;
3. **RECOLORATION du trait frais** (`field.recolor` + `touch`) — **AVEUGLE** :
   sa garde de non-vacuité (n°129, « l'oracle voit-il ce qu'il prétend ? »)
   mesure **0 pixel changé À ZOOM 1**, là où le trait est affiché à coup sûr.
   Verdict de l'instrument : nul. Sans cette garde, j'aurais publié « B40 est
   RÉELLE » sur un oracle mort — la n°126 pour la troisième fois du chantier.

**INDICE STRUCTUREL, à ne pas surinterpréter** : le trait frais est
`dansChamp true` — cuit dans le champ de chunks de son nœud, avec `mesh false`
et `loupe false`. C'est compatible avec « rendu et indiscernable », et
incompatible avec « perdu ».

**LA MESURE QUI FERMERAIT B40** : tracer le trait frais dans une COULEUR
DIFFÉRENTE de l'uni — le seul oracle que ni l'opacité ni la référence de fond ne
peuvent tromper. Elle demande d'atteindre `paletteApi.setColor` (non exposé dans
`__encre`), soit par un clic réel sur `#pastille-couleur`, soit par un paramètre
d'URL de test. C'est un petit chantier d'instrument, pas une mesure de cinq
minutes — et il vaut d'être fait, parce que B40, si elle était vraie, dirait
qu'on ne peut pas dessiner dans l'uni au fond du zoom.
