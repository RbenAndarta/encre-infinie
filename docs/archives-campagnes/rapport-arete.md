# Rapport — le plan de coupe d'un ruban transverse devient l'ARÊTE DU LASSO

Branche `vague10-theme`, HEAD au départ `fb35589`, arbre propre — VÉRIFIÉ avant
la première ligne. **RIEN N'EST COMMITÉ.** Serveur de mesure : port 5181 (mon
propre `npm run dev -- --port 5181`), aucun des ports réservés touché.

---

## 1. Résumé du diff

```
 src/tessellate.ts |  15 ++-      ← COMMENTAIRE SEUL (0 ligne de code)
 src/transverse.ts | 332 +++++++++++++++++++++++++++++++++++++++++++++++++--
 2 files changed, 331 insertions(+), 16 deletions(-)
```

- `src/transverse.ts`, nouveau bloc `LE PLAN DE COUPE : L'ARÊTE DU LASSO`
  (~230 lignes, inséré entre `bissectionFrontiere` et `rubansDepuisSections`) :
  `IndexAretes` + `indexerAretes` (index spatial des arêtes du polygone, en
  tri par comptage sur `Int32Array`), `distPointSeg2`, `distSegSeg2`,
  `areteLaPlusProche`, et les deux constantes `PLAN_GRILLE_MAX` / `PLAN_COS_MIN`.
- `src/transverse.ts`, dans `rubansDepuisSections` : un mémo `planSegment()` par
  point `i` qui rend la NORMALE de l'arête du lasso la plus proche de la section
  du trait, orientée dans le sens du tracé — et `dirSeg` (la tangente du parent)
  n'est plus que son REPLI. Les deux points d'usage (`dirStart` d'un ruban qui
  s'ouvre, `dirEnd` d'un ruban qui se ferme) lisent ce mémo.
- `src/tessellate.ts` : les deux commentaires qui décrivaient `cutStartDir`
  comme « la tangente du PARENT » sont recalés sur ce que le code fournit
  désormais. **Zéro ligne exécutable** (vérifié : `git diff -U0` filtré des
  commentaires = 0 ligne).

### Ce que ça fait, en trois lignes
Le lasso coupe EN BIAIS, le plan qui voyageait avec le morceau tranchait
PERPENDICULAIREMENT au trait ; le quartier au-delà de l'arête survivait. Le plan
devient celui du bord qui coupe réellement. Débord mesuré : **15,04 % → 10,00 %**
sur `banc:coupe-biais`, longitudinal inchangé, `banc:t3` toujours 11/11.

---

## 2. Les quatre points du brief

### 2.1 — L'arête, SANS balayer le polygone

`grilleAretes` (`src/main.ts:5266`) **ne peut pas répondre**, et la raison est
dans ses lignes, pas dans une préférence :

- elle écrit **une marque, jamais un indice d'arête** :
  `for (let gx = gx0; gx <= gx1; gx++) somme[base + gx + 1] = 1` ;
- sa seconde passe en fait une **image intégrale**
  (`somme[k] = somme[k] + somme[k-1] + somme[k-pas] - somme[k-pas-1]`) : après
  elle, une case ne dit plus quelles arêtes la traversent ni même combien ;
- son unique point de sortie est `touche(x0, y0, x1, y1): boolean`.

Elle répond « une arête approche-t-elle ? » ; il fallait « LAQUELLE ». Je ne
l'ai donc **pas touchée** — elle est partagée avec la lame (`performCut`,
`main.ts:6344`, via son paramètre `ferme`), et la modifier aurait fait de
`banc:cout-lame` une dépendance de la tranche. (Je l'ai quand même joué : vert
11/11, ci-dessous.)

Structure neuve, `indexerAretes` : bbox du polygone, côté `≈ √(arêtes)` plafonné
à 64, bbox de chaque arête marquée PLEINE (même arbitrage de sur-marquage que
`grilleAretes` — sur-marquer ajoute des candidats, n'en retire jamais), tri par
comptage en deux `Int32Array` (`debut` = offsets, `aretes` = indices).
**Construit au premier plan demandé et par APPEL** de `rubansDepuisSections` :
le polygone y arrive déjà en repère local du trait (`polyToStrokeLocal`), c'est
un tableau NEUF par trait qu'aucun cache par identité ne reconnaîtrait.

Le coût est mesuré, pas argumenté (voir §5.5) : **+0,038 ms par trait** sur la
géométrie du pire cas de `banc:cout-lasso` (lasso 1 201 sommets, trait 200
points, 20 frontières), soit +0,8 % de T2 — construction de l'index COMPRISE.

### 2.2 — Le cas du SOMMET

Ce qu'on interroge n'est pas un point mais **la SECTION du trait au milieu du
segment (i−1 → i)**, c'est-à-dire le segment `c ± n·r`. `distSegSeg2` rend 0
quand l'arête TRAVERSE cette section : l'arête qui coupe gagne alors sans
concurrence, ce qui fait disparaître l'ambiguïté dans le cas courant.

Quand deux arêtes restent à égalité (le coin du lasso), **on tranche par
l'indice le plus petit** — comparaison `d < d2 || (d === d2 && j < meilleure)`.
Pourquoi celui-là : c'est le seul départage qui ne dépende ni de l'ordre de
parcours des cellules, ni de la maille, ni du trait interrogé — donc le même
pour les deux morceaux d'une même coupure.

**LE DÉFAUT QUI RESTE, nommé.** Le tessellateur ne pose qu'UN plan par bout : un
coin n'y est pas exprimable. Sur un lasso **polygonal** dont un coin franc tombe
DANS la largeur d'un trait épais, la coupe suit une seule des deux arêtes et le
quartier situé au-delà de l'autre survit — jusqu'à la profondeur du coin. Sur un
lasso à main levée le défaut est nul par construction : deux arêtes consécutives
y font quelques pixels et sont quasi colinéaires. Mesure de sonde (cas C, §5.5) :
quand les deux bras du coin coupent à des points `i` DIFFÉRENTS, chacun reçoit
son propre bras (`[0.6247, −0.7809]` et `[0.6247, +0.7809]`) et il n'y a aucun
défaut ; il n'apparaît que si la coupe tombe SUR le coin.

### 2.3 — L'INVARIANT, prouvé par la structure

Le plan est **une grandeur du point `i`**, pas de la frontière :

```ts
let planVu = false
let plan: [number, number] | undefined
const planSegment = () => { if (planVu) return plan; planVu = true; … }
```

`planSegment()` est appelé aux DEUX seuls endroits qui posent un plan de coupure
interne — `dirStart: i === 0 ? dirTrait0 : planSegment()` (ruban qui s'ouvre) et
`clore(o, false, planSegment())` (ruban qui se ferme) — dans la MÊME itération de
la boucle sur `i`. Le second appel ne réévalue rien : il rend la case `plan`.
Les deux côtés ne reçoivent donc pas « la même valeur », ils reçoivent **la même
référence de tableau**. C'est plus fort que l'argument d'avant (« la seule
expression qui la calcule est partagée »), qui reposait sur le déterminisme du
calcul ; ici il n'y a pas de second calcul.

C'est aussi **pourquoi le point interrogé n'est PAS le point de frontière
bissecté** : celui-là est propre à chaque ruban (chaque bissection rend son
propre `t`), et deux points distincts peuvent élire deux arêtes distinctes près
d'un coin. Le milieu du segment est, lui, une fonction pure de `i`.

Cross-check empirique (sonde §5.5, cas A) : aux deux coupures de la bande
oblique, les trois rubans affichent la même valeur `[0.9864, −0.1644]` — et
cette valeur est exactement la normale de l'arête du lasso calculée à la main
(arête `(2·100/6, 200)`, unitaire `(0,16440 ; 0,98639)`, normale
`(0,98639 ; −0,16440)`).

### 2.4 — Le repli

Trois portes mènent au MÊME `return plan`, et `plan` a été initialisé à `dirSeg`
— c'est-à-dire au comportement exact de `fb35589`, jamais à rien :

1. `indexerAretes` rend `null` (polygone < 2 sommets, ou bornes non finies) ;
2. `areteLaPlusProche` rend `−1` (aucune arête dans les cellules interrogées) ;
3. **l'arête est trop parallèle au tracé** — `|cos| < PLAN_COS_MIN = 1/√5`.

La porte 3 n'est pas une précaution de style, c'est la borne d'un défaut que
j'ai mesuré. Un plan dont la normale fait l'angle θ avec la tangente mord le
long de l'axe sur au plus `r·tan θ` ; à θ → 90° (arête PARALLÈLE au tracé, le
cas nominal du lasso qui LONGE un trait épais pour n'en prendre que la
demi-largeur — cas 2 de `banc:t3`) le plan devient parallèle à l'axe du ruban,
la fenêtre `avance < r` de `tessellate.ts` ne se referme jamais et **le ruban
serait rasé sur toute sa longueur au lieu d'être coupé à son bout**. On borne la
morsure à `2r`, soit `tan θ ≤ 2`, soit `cos θ ≥ 1/√5`.

**Ce repli n'est PAS du code mort** (doctrine leçon n°58) : la sonde §5.5 cas B
le montre qui FONCTIONNE — le lasso qui longe le trait rend `[1.0000, 0.0000]`,
la tangente du parent, et `banc:t3` cas 2 est inchangé (`pris 18 · reste 40`).
Les portes 1 et 2, elles, sont **défensives** : je n'ai pas trouvé d'entrée
réelle qui les atteigne (un lasso a toujours ≥ 3 sommets, et une frontière
implique une arête proche). Je le dis plutôt que de le lisser — mais elles ne
créent pas un second chemin : elles rejoignent la ligne que la porte 3 exerce.

---

## 3. Auto-checklist §2 de `docs/protocole-modif.md`

**1. Unités (n°50).** Toutes les grandeurs neuves vivent dans `polyRef`/`baked`,
c'est-à-dire **px de DESSIN, repère local du trait** — `rubansDepuisSections` est
appelée avec `polyLocal = polyToStrokeLocal(s, poly)` et `baked =
bakeRadius(s.points, s.brush)` (`main.ts:5681-5706`). Les comparaisons :
`distSegSeg2` compare des **distances² en px de dessin** entre l'arête du
polygone et la section du trait — mêmes deux tableaux, même repère ; `maille`,
`x0/y0` et les bbox de `indexerAretes` sortent tous de `polyRef` seul ; la
dilatation `slen` est une longueur de segment de `baked`, donc en px de dessin
comme la bbox de la section qu'elle élargit. Le seul nombre SANS unité est
`cos = pnx·stx + pny·sty` : produit scalaire de deux vecteurs **unitaires**
(`eL` et `slen` divisent tous deux), comparé à `PLAN_COS_MIN`, sans dimension.
Enfin la sortie remplace `dirSeg` **case pour case** : `[number, number]`
unitaire dans le sens du tracé, la convention que `tessellate.ts` documente et
que `applyXformToStroke` fait tourner. Rien ne franchit la frontière
écran/monde/dessin, rien ne touche `detail` ni `tessDetail`.

**2. État transitoire (n°49).** **Sans objet, et c'est vérifiable.** Aucun
drapeau porté par un trait ni par un calque n'est ajouté ; aucun champ neuf sur
`StrokeRec`, `Ouvert` ou `RubanTransverse` ; `MOVABLE_BRUSH_KEYS`
(`main.ts:8274`) est inchangé. Les deux seules variables d'état sont locales et
leur cycle de vie tient dans une fonction : `idxAretes` (vit le temps d'un appel
à `rubansDepuisSections`, jamais rendu, jamais stocké) et `planVu`/`plan`
(déclarés DANS le corps de la boucle, donc neufs à chaque `i` — c'est le langage
qui les remet à faux, pas une branche que j'aurais pu oublier). Aucune branche
de montage/démontage/cuisson (`refreshVisible` dense comprise,
`processMountQueue`, purge de `mounted`, `compose`, tuiles, vignettes) ne voit
quoi que ce soit de neuf : ce diff produit un `[number, number]` différent dans
un champ qui existait déjà et que ces branches traitaient déjà.

**3. TDZ (n°11).** **Sans objet.** Ce diff ne touche pas `main.ts` : ni
`clearSelection`, ni un callback de `tools.install`, ni le haut du module. Tout
ce qui est ajouté est dans `src/transverse.ts` — quatre déclarations de niveau
module (`PLAN_GRILLE_MAX`, `PLAN_COS_MIN`, l'interface, les quatre fonctions),
toutes placées AVANT leur unique appelant `rubansDepuisSections` dans l'ordre du
fichier, et de toute façon lues à l'exécution d'un appel, pas à l'évaluation du
module. Aucun `const` de module n'est lu par un autre `const` de module.

**4. Boucle de fond (n°33/50).** **Rien ne peut se ré-armer.** Le diff n'appelle
ni `append`, ni `remove`, ni `markDirty`, ni quoi que ce soit de
`chunkfield.ts` : `transverse.ts` **n'importe rien** (vérifié : `grep -n "^import"
src/transverse.ts` ne rend aucune ligne), c'est un module de fonctions pures. Le
cycle « après convergence + 1 trait » : le trait de plus déclenche la même
cuisson qu'avant, et si un lasso le traverse, `rubansDepuisSections` rend le même
NOMBRE de rubans, aux mêmes points, avec les mêmes rayons — seule la valeur de
deux champs `dirStart`/`dirEnd` diffère, et aucune décision de recuisson ne les
lit. Contre-preuve mesurée plutôt que raisonnée : la sonde §5.5 rend `21 rubans`
avant comme après sur la même entrée, et `banc:coupe-biais` rend `3 tronçons`
avant comme après. Le seul consommateur de ces champs est `tessellateStroke`,
qui les lit pour poser un plan et ne redemande rien à personne. Enfin
`banc:coupe-biais` cas 4 (aller-retour de zoom = recuisson LOD) rend 10 % → 10 %,
écart 0 : la recuisson converge.

**5. Fondu et geste (n°47/41).** **Sans objet.** Rien de ce diff ne touche un
chemin d'apparition, un `fade`, un `performance.now`, ni un montage de mesh :
`rubansDepuisSections` tourne au RELÂCHÉ du lasso et rend de la géométrie. Les
morceaux qu'elle décrit sont ensuite affichés par `beginPreviewSplit`, chemin
inchangé. Aucune mesure post-fondu n'est ajoutée nulle part.

**6. Vérité document vs rendu (n°48/43).** Les quatre bancs joués prouvent leurs
énoncés sur le DOCUMENT ou sur les PIXELS EXPORTÉS, jamais sur un chunk ou un
cache : `banc:coupe-biais` compte des pixels pleins d'une image exportée à ×1,
classés par le polygone, et lit l'empreinte de géométrie du format natif ;
`banc:t3` lit `enAttente`, `traits`, `transverses` sur l'état du document ;
`banc:cout-lasso` lit `strokes`/`candidats`/`payants`. Côté seuil atteignable :
je n'ai **pas** touché la borne de 1 % du cas 1 comme demandé — elle reste hors
d'atteinte de la géométrie du jour (10 % contre 1 %), et c'est le banc lui-même
qui explique pourquoi (approximation du RUBAN + quads jamais rabattus, leçon
n°69) ; ce n'est donc pas un seuil que ce diff prétend franchir.

---

## 4. `npm run build`

**VERT.**

```
✓ 770 modules transformed.
dist/assets/index-DQ9hH-op.js   882.18 kB │ gzip: 296.70 kB
✓ built in 2.13s
```

(`tsc` sans erreur ; l'avertissement de taille de chunk préexiste au diff.)

---

## 5. Les bancs — AVANT / APRÈS

Tous joués sur `ENCRE_URL=http://localhost:5181`, AVANT et APRÈS mesurés dans la
même session, sur la même machine.

### 5.1 `banc:coupe-biais` — le cas 1 reste ROUGE, borne INTACTE

| cas | AVANT (`fb35589`) | APRÈS |
|---|---|---|
| **1 · encre en trop** (borne 1 %) | **361 px = 15,04 %** ✗ | **240 px = 10,00 %** ✗ |
| 2 · encre manquante (borne 4 %) | 51 px = 2,13 % | 49 px = 2,04 % |
| 3 · PERPENDICULAIRE (longitudinal) | 0 en trop · 0 manquant | 0 en trop · 0 manquant |
| 4 · recuisson LOD | 15,04 → 15,04 % | 10,00 → 10,00 % |
| 5 · aller-retour `.encre` | empreinte `d0d0c23e` · 15,04 % | empreinte `d0d0c23e` · 10,00 % |
| 6 · quart de tour | 2 710 → 2 671 px (−1,44 %) | 2 591 → 2 567 px (−0,93 %) |
| 7 · recoupe, plans hérités | 0 sur 2 | 0 sur 2 |
| CP1 (doit tomber) | 15,04 vs 16,29 décalé — TOMBE | 10,00 vs 10,67 décalé — TOMBE |
| **total** | **7 OK · 1 KO** | **7 OK · 1 KO** |

**Le nouveau chiffre du cas 1 : 10,00 %.** Il tombe **exactement** sur la
prévision que l'en-tête du banc avait écrite pour « le plan du BORD DU LASSO
posé à la main » (« 10,0 % au lieu de 15,0 % ») — le lookup automatique reproduit
au dixième de point la mesure faite à la main, sur un banc écrit avant lui.
La borne n'a pas été touchée : le cas 1 reste KO, et le banc reste rouge.

### 5.2 `banc:cout-lasso` — bornes dures TENUES

Sept mesures AVANT et douze APRÈS, dont quatre paires **entrelacées**
(stash / pop entre chaque run) pour que les deux subissent la même charge de
fond — il y a une trentaine d'agents actifs sur cette machine.

| grandeur | borne | AVANT (n=8) | APRÈS (n=11, hors aberrant) |
|---|---|---|---|
| `selectByLasso` | **≤ 100 ms** | moy **74,0** · max 77,2 | moy **74,9** · max 78,6 |
| tâche la plus longue | **≤ 120 ms** | moy 87,4 · max **95** | moy 91,7 · max **111** |
| discrimination payants/candidats | ≤ 15 % | 11,4 % | **11,4 %** (identique) |
| transverses / aperçus | — | 71 / 33 | **71 / 33** (identiques) |
| **total** | | 6 OK · 0 KO | **6 OK · 0 KO** |

Paires entrelacées (`selectByLasso` | tâche) :
```
paire 1 | AVANT 74.0 | 88   ·   APRÈS 78.6 | 89
paire 2 | AVANT 70.9 | 78   ·   APRÈS 77.0 | 86
paire 3 | AVANT 72.9 | 81   ·   APRÈS 75.8 | 90
paire 4 | AVANT 77.2 | 95   ·   APRÈS 69.2 | 75
```

**Verdict : les deux bornes tiennent, la tranche n'est pas refusée.**
`selectByLasso` bouge de **+0,9 ms en moyenne (+1,2 %)**, à l'intérieur de la
dispersion des deux séries (AVANT couvre 70,9–77,2 ; APRÈS 69,2–78,6). Le maximum
observé est 78,6 ms pour une borne de 100.

⚠️ **CE QUE JE NE LISSE PAS**, deux réserves :
- la **queue** de « tâche la plus longue » s'est épaissie : max 111 ms APRÈS
  contre 95 ms AVANT, pour une borne de 120. Le mécanisme est plausible et je le
  nomme : un plan INCLINÉ fait accumuler `avance = Σ|Δ·n|` plus lentement, donc
  la fenêtre `avance < r` de `tessellate.ts` reste ouverte sur plus de
  sub-points et le rabattement travaille davantage. La marge à la borne passe
  donc de ~25 ms à ~9 ms sur le pire échantillon ;
- **un run APRÈS sur douze a donné 131,1 ms / tâche 150 ms**, hors des deux
  bornes. Je le signale au lieu de le supprimer. Je ne l'attribue pas au diff :
  `selectByLasso` y a bondi de 1,75× alors que la médiane des onze autres bouge
  de +1,5 %, et les DEUX chiffres ont enflé ensemble — signature d'un décrochage
  machine (agents concurrents), pas d'un surcoût de code. La mesure isolée du
  §5.5 le confirme : le code neuf coûte +0,8 % de T2. **Si Reda veut une marge
  franche, ce chiffre-là est à rejouer machine au repos.**

### 5.3 `banc:t3` — 11/11, inchangé

`11 OK · 0 KO · 3 contre-preuves, 0 ratée` avant comme après, **et les valeurs
sont identiques**, pas seulement les verdicts. En particulier le cas 2, celui
qui garde le lasso qui LONGE le trait : `{pris: 18, reste: 40, nominale: 40}`
avant et après — c'est là que `PLAN_COS_MIN` fait son travail.

### 5.4 `banc:cout-lame` — 11/11 (joué par acquit)

Vert, `11 OK · 0 KO`. Non exigé (je n'ai pas touché `grilleAretes`), joué quand
même parce que je fais une affirmation sur une structure qu'elle partage.

### 5.5 Sonde directe (hors navigateur) — les replis ne sont pas du code mort

`src/transverse.ts` n'importe rien : je l'ai transpilé avec esbuild et appelé
depuis node sur quatre géométries fabriquées, trait horizontal de rayon 20.

```
== A · bande oblique 81° == 3 rubans
   inside=false  dS=null                 dE=[0.9864, -0.1644]
   inside=true   dS=[0.9864, -0.1644]    dE=[0.9864, -0.1644]
   inside=false  dS=[0.9864, -0.1644]    dE=null
== B · lasso qui LONGE (garde PLAN_COS_MIN) == 2 rubans
   inside=true   dS=[1.0000, 0.0000]     dE=[1.0000, 0.0000]      ← REPLI, tangente du parent
== C · coin du lasso dans la largeur == 2 rubans
   inside=true   dS=[0.6247, -0.7809]    dE=[0.6247, 0.7809]      ← un bras du V par bout
== D · polygone dégénéré == 1 ruban, aucun plan inventé, aucune exception
```

- **A** prouve l'invariant ET la justesse : les trois rubans partagent la même
  valeur aux deux coupures, et cette valeur est la normale exacte de l'arête du
  lasso recalculée à la main.
- **B** prouve que le garde `PLAN_COS_MIN` s'exerce sur une entrée réelle.
- **C** montre le comportement au coin (chaque bout prend son bras).

Coût isolé de T2 seul, médiane de 5 séries de 500 appels, lasso 1 201 sommets :

| trait | AVANT | APRÈS | Δ |
|---|---|---|---|
| 200 pts, r = 20 (géométrie de `banc:cout-lasso`) | 4,6819 ms | 4,7198 ms | **+0,038 ms (+0,8 %)** |
| 200 pts, r = 100 | 7,3755 ms | 7,4860 ms | +0,111 ms (+1,5 %) |
| 200 pts, r = 200 (pire cas de fenêtre) | 5,3013 ms | 5,4801 ms | +0,179 ms (+3,4 %) |

Construction de l'index COMPRISE. Le lookup ne franchit aucune borne.

---

## 6. Le banc à jouer par Reda (au navigateur, ce que je ne peux pas juger)

Je n'ai pas piloté ce banc-là : c'est le RESSENTI, et il ne se mesure pas au %.

1. `http://localhost:5173/?seed=1`, Surligneur, **taille 40, opacité 1**
   (l'opacité compte : `netCut` est réservé à l'encre opaque).
2. Tracer un trait horizontal franc, ~500 px de long.
3. Lasso, mode normal. Entourer une bande **très oblique** en travers du trait
   (la traversée doit être franchement penchée, ~80° — c'est le régime du
   constat). Relâcher.
4. Saisir le morceau et le glisser de ~200 px **vers le bas**.
   👉 **Regarder les DEUX bouts du morceau déplacé** : les coupes doivent suivre
   l'angle du lasso, pas être perpendiculaires au trait. Le croissant d'encre en
   arrière de la coupe doit avoir nettement maigri — c'est le −5 points.
   ⚠️ Il n'a **pas** disparu (10 % de débord restent, mesurés) : ce qui reste
   n'est plus un plan mal orienté, c'est l'approximation du ruban et les quads.
5. **⌘Z**, puis rejouer le même lasso à **45°** : même vérification.
6. **LE CAS QUI ME PRÉOCCUPE LE PLUS** — lasso qui **LONGE** le trait pour n'en
   prendre que la demi-largeur (une bande fine parallèle au trait, sur la moitié
   basse). Relâcher, glisser vers le bas.
   👉 Le morceau doit être une **demi-largeur entière et intacte** sur toute la
   longueur du lasso. **S'il apparaît rogné, effilé ou raccourci, c'est mon
   garde `PLAN_COS_MIN` qui est mal réglé** — dites-le, la constante est à un
   seul endroit (`src/transverse.ts`, `const PLAN_COS_MIN = 1 / Math.sqrt(5)`).
7. Lasso **polygonal** (si accessible) avec un **coin franc tombant DANS la
   largeur** d'un trait épais : c'est le défaut nommé au §2.2 — la coupe suivra
   une seule arête. Dire si ça se voit.
8. Refaire le 3-4 sur un document **dense** : `?seed=8000`, dézoomer, grand lasso
   à main levée sur une zone chargée. 👉 Le relâché doit rester **franc** ; c'est
   la contre-épreuve ressentie du +0,9 ms et de la queue à 111 ms du §5.2.
9. `?legacy=1` : vérifier que le lasso s'y comporte comme avant (la passe
   transverse y tourne aussi ; seule la gomme y est inerte).

---

## 7. Risques & questions ouvertes

1. **La queue de « tâche la plus longue » (111 ms pour une borne de 120).** Le
   pire échantillon APRÈS laisse 9 ms de marge, contre 25 ms AVANT. La borne
   tient sur les onze runs retenus, mais je ne la déclare pas confortable, et je
   n'ai pas pu mesurer machine au repos. À rejouer.
2. **Un run sur douze hors bornes (131 ms / 150 ms).** Décrit et argumenté au
   §5.2 comme un décrochage machine ; je ne peux pas le prouver, seulement le
   corroborer par la mesure isolée (+0,8 %). Ne pas l'oublier au gate.
3. **`PLAN_COS_MIN = 1/√5` est un arbitrage, pas une mesure.** Je l'ai dérivé
   d'une borne que je me suis donnée (« la morsure le long de l'axe ne dépasse
   pas `2r` »). Aucun banc ne l'encadre : `banc:t3` cas 2 montre qu'il n'est pas
   trop serré (le lasso longeant passe), rien ne montre qu'il n'est pas trop
   lâche. Un lasso à ~60° d'un trait pourrait produire une morsure axiale
   jusqu'à `1,7 r` sans que rien ne se plaigne. **C'est le point que je
   soumettrais en premier à la garde adverse.**
4. **Les portes de repli 1 et 2 ne sont pas exercées** (index nul, arête
   introuvable) — défensives. Elles ne créent pas de chemin distinct (même ligne
   de retour que la porte 3, qui l'est), mais je ne prétends pas qu'elles sont
   testées.
5. **Le défaut du coin (§2.2) reste**, par construction du tessellateur (un plan
   par bout). Je ne l'ai pas mesuré en pixels : il faudrait un cas de banc dédié
   avec un lasso polygonal, hors périmètre de cette tranche.
6. **Je n'ai pas joué le banc VISUEL.** Rien de ce rapport ne dit que le ressenti
   est bon — seulement que le débord passe de 15,04 % à 10,00 %, que le chemin
   longitudinal est inchangé et que les trois autres bancs sont verts.
7. **Second bug aperçu, NON corrigé** (règle du diff mono-sujet) : le banc
   `coupe-biais` rapporte au cas 2 un « manquant » de ~2 % qui ne bouge quasiment
   pas (2,13 → 2,04 %) alors que le débord tombe de 5 points. Ce résidu-là n'a
   donc rien à voir avec le plan de coupe. Signalé, pas touché.

---

## 8. Ce que je n'ai PAS fait

- Pas de `git commit`, pas de `git merge`. L'arbre est modifié, non indexé.
- Pas touché `grilleAretes` ni `performCut`.
- Pas touché la borne de 1 % de `banc:coupe-biais`.
- Pas touché aux ports 5173, 5174, 5176-5179. Mon serveur tourne sur **5181**
  (à arrêter si personne n'en a l'usage).
- Fichiers modifiés, à relire par la garde : `src/transverse.ts` (code) et
  `src/tessellate.ts` (commentaires seuls).

---
---

# PARTIE II — LES QUATRE BLOQUANTS (priorité changée par le lead)

Marche 2 (arête du lasso) MISE DE CÔTÉ, sauvegardée en patch réapplicable :
`.../scratchpad/marche2-arete-lasso.patch` — `git apply --check` VERT sur `7b0007a`,
arbre remis propre. (Il n'y avait pas de stash : mon travail était dans l'arbre.)

⚠️ CHEVAUCHEMENT ANNONCÉ : le bloquant 3 vit à `transverse.ts:597-598`
(`dirTrait0 = tangenteBout(0,1)`), c'est-à-dire dans la fonction que la marche 2
réécrit. Je note ci-dessous, au moment de le corriger, ce que ça fait au patch.

## Journal de travail (au fil de l'eau)
- Docs lues : verdict-garde-1, verdict-garde-2, jumeaux-points, protocole-modif.
- Sites lus : `appliquerDistort` (main.ts:10358-10380), `setStrokeGeometry`
  (main.ts:9825-9850), `splitStroke` (main.ts:3874-3935), `clipBakedByPoly`
  (main.ts:4790-4830), `cutBakedByLine` (main.ts:5085-5100), Ciseaux
  (main.ts:6137-6147), booléens (main.ts:7180), `homography.ts` en entier,
  `xformDirection` (main.ts:9743), le bloc de clip de `tessellate.ts:1140-1250`.

### ⚠️ BLOQUANT 2 — le LOQUET proposé par la garde est MESURÉ FAUX, dans les DEUX sens

Le lead m'a dit « vérifie l'argument avant de l'appliquer, ne le prends pas sur
parole ». Je l'ai vérifié, et il ne tient pas. Profil des trois grandeurs
candidates, relevé par `centerlineFor` sur la géométrie EXACTE du banc :

**A · le ruban transverse PRIS (10 sub-points, r nominal 20)**
```
   i     arc      avance      h        r    | arc<r av<r h<r
    0     0.00      0.00      0.70     0.51 |  O     O    .     ← r ≈ 0 : la POINTE du ruban
    1    20.89      7.52      8.22    20.00 |  .     O    O
    2    29.19     15.82     16.52    20.00 |  .     O    O
    3    37.49     24.12     24.82    20.00 |  .     .    .
   FERME à : arc 1 · avance 3 · LOQUET(h>=r) 0   (sur 10)
```
**Le loquet `h >= r` FERME AU SUB-POINT 0** : `h(0) = 0,70` (le recul `eps` du plan)
contre `r(0) = 0,51` (le ruban transverse NAÎT en pointe, largeur nulle). Le plan
deviendrait INERTE et on reviendrait au croissant de 22,7 % — le loquet DÉTRUIT
le gain de `fb35589`.

**B · le coude à 90° de la garde (206 sub-points, r = 20)**
```
    5     5.00      5.00      5.70    20.00 |  O     O    O
   40    40.00      5.00      5.70    20.00 |  .     O    O
  200   200.00      5.00      5.70    20.00 |  .     O    O
   FERME à : arc 20 · avance JAMAIS · LOQUET(h>=r) JAMAIS   (sur 206)
```
`h` PLAFONNE à 5,70, très en dessous de `r = 20` : **le loquet ne ferme jamais
non plus** — il ne corrige donc PAS le cas que la garde a mesuré.

Verdict : le loquet ferme là où il ne faut pas (A) et n'ouvre… pardon, ne ferme
pas là où il faudrait (B). Je ne l'applique pas. Je cherche une fenêtre qui
satisfasse les DEUX contraintes et je la mesure.

### La fenêtre RETENUE : une LAISSE D'ARC, `arc < 2 r`, sur les seuls plans FOURNIS

L'arc est la SEULE des trois grandeurs qui croît toujours (`h` sature, `Σ|Δ·n|`
plafonne exactement là où `h` sature). On garde donc l'arc, et on l'allonge juste
assez pour que le ruban transverse ait fini de traverser la largeur du parent.
Le chiffre 2 n'est pas choisi, il est pris au MILIEU D'UN PLATEAU mesuré :

```
 laisse | ruban transverse retiré | coude sec perdu
   1    |     2 px² (plan INERTE) |    0 px²      ← `arc < r`, l'état d'avant fb35589
  1,5   |   310 px² (gain ENTIER) |   16 px²
   2    |   310 px²               |   16 px²      ← retenu
   3    |   310 px²               |   16 px²
   4    |   310 px²               |   16 px²
```
Le plateau est plat parce qu'au-delà de la traversée c'est le test géométrique
`h < r` qui décide, pas la fenêtre. Bénéfice de structure : `avanceS`/`avanceE`/
`avanceETotal`/`needAvance` DISPARAISSENT — deux produits scalaires par sub-point
en moins, et la classe des 443 px redevient BORNÉE (elle ne l'était plus du tout).

### NOUVEAU BANC `npm run banc:plans-coupe` — bloquants 2 et 3, sans navigateur

Les deux grandeurs sont des ANGLES et des AIRES DE TRIANGLES, pas des pixels
d'écran : un rendu n'ajouterait qu'un anticrénelage et un LOD entre la question
et la réponse. Le code exécuté est celui de PRODUCTION (`src/` transpilé par
esbuild à chaque exécution, jamais recopié — leçon n°66).

```
  · prémisse · 3 rubans dont 1 pris · rayon 20 · pas 8.3 px | OK
  · 1 · fenêtre s'OUVRE sur un ruban transverse | RETIRÉ 310.25 px² | OK
  · 2 · fenêtre se FERME sur un morceau qui longe son plan | RETIRÉ 15.75 px² (≤ 50) | OK
  · 3 · le plan hérité est LU | début 0.0° vs parent 0.0° · écart 0.0° | OK
  ⊘ CP1 · le loquet « h >= r » | h(0) = 0.7 · r(0) = 0.51 | TOMBE (bon)
  ⊘ CP2 · sans plan fourni, `arc<r` trancherait | RETIRÉ 0 px² | TOMBE (bon)
  ── 4 OK · 0 KO · 2 contre-preuves, 0 ratée   ✓ vert
```

**LES TROIS SABOTAGES JOUÉS** (leçon n°96 — un cas qui survit à son sabotage ne
protège pas de ce sabotage). Chacun est une mutation d'UNE ligne de `src/` :
```
 1 · laisse ramenée à 1 (= la fenêtre d'avant)  → cas 1 : 310 → 2,25 px²   KO
 2 · laisse rendue infinie (≈ `avance`)          → cas 2 : 15,75 → 209,5 px² KO
 3 · le plan hérité redeviné (état fb35589)      → cas 3 : 0,0° → 68,9°      KO
```
Le sabotage 2 rend **209,5 px²** — le chiffre de la garde (210 px²) reproduit à
0,5 près par un instrument écrit indépendamment. Le sabotage 3 rend **68,9°**,
la signature que les deux gardes et le lead ont relevée séparément (−64,1 / −64,3 /
69,9 / 57,6 selon la géométrie).

⚠️ **UN PIÈGE QUE CE CAS A FAILLI POSER**, consigné parce qu'il m'a coûté une
passe : ma première version du cas 3 assertait « sur un trait HORIZONTAL, tout
plan vaut 0° » — la formulation que le lead m'avait donnée. Elle est ROUGE à
63,4° sur du code CORRECT : un ruban transverse est SLANTÉ par construction (il
traverse la largeur), donc les plans de frontière de sa PROPRE recoupe valent
légitimement 63,4°. La borne « tout plan vaut 0° » est vraie du trait ORIGINAL,
pas d'un morceau de lui. Le cas n'asserte donc que sur les bouts HÉRITÉS,
identifiés par coïncidence de POINT avec le parent — et il refuse de conclure
(prémisse fausse) si cet ensemble est vide (leçon n°101).

---

## RAPPORT DES 4 BLOQUANTS — livré, non commité

### `git diff --stat`
```
 bancs/banc-coupe-biais.mjs | 255 +++++++++++++++++++++++++++++++++++++++++----
 package.json               |   3 +-
 src/main.ts                | 180 +++++++++++++++++++++++++++++---
 src/tessellate.ts          |  91 ++++++++++------
 src/transverse.ts          |  44 ++++++--
 5 files changed, 494 insertions(+), 79 deletions(-)
 + bancs/banc-plans-coupe.mjs  (NOUVEAU, non suivi)
```
UN diff, UN sujet : *la plomberie transporte-t-elle son colis sans le perdre ni
le corrompre ?* — les quatre bloquants sont quatre fuites de la même conduite.

### `npm run build` — **VERT** (`tsc` sans erreur, `✓ built in 8.35s`)

---

### BLOQUANT 1 — `appliquerDistort` laissait les plans PÉRIMÉS · **FERMÉ**

**Le filet (la structure), `setStrokeGeometry` (main.ts) — 2 lignes :**
```ts
if (geom.brush !== undefined) s.brush = geom.brush
else if (s.brush.cutStartDir !== undefined || s.brush.cutEndDir !== undefined)
  s.brush = { ...s.brush, cutStartDir: undefined, cutEndDir: undefined }
```
Tout futur producteur de `StrokeGeom` qui oublie sa brosse dégrade désormais vers
le défaut CONNU (embout redevenu rond, visible et borné) au lieu d'une amputation
silencieuse (−14,5 % d'aire). Vérifié non intrusif : les quatre producteurs
légitimes posent tous la brosse quand des plans existent, et `moveStrokes`
(translation pure) ne passe pas par là.

**Le fond, `brosseDistordue(s, H)` :** chaque plan est transporté par la
JACOBIENNE PRISE À SON ANCRE — `jacobienneEn(H, …)` au PREMIER point pour
`cutStartDir`, au DERNIER pour `cutEndDir`, parce que c'est exactement là que
`tessellate.ts` pose ses deux plans. Une homographie n'a pas de partie linéaire
unique : en prendre une seule au centre (comme `echelle` le fait pour le rayon)
remettrait le mur n°8 sur un azimut. **Mesuré, et c'est la preuve que l'ancre par
plan sert** : le même Distort tourne les deux plans du morceau de **−12°** et
**−7°** — deux angles différents pour un seul geste.

Convention : transportés comme des TANGENTES (`J·d`), la même que
`xformDirection` chez le jumeau `applyXformToStroke`. Réserve consignée dans le
code, valable pour les DEUX : le tessellateur s'en sert comme d'une NORMALE de
plan (`J⁻ᵀ·d`) ; les deux coïncident pour toute similitude et divergent en
cisaillement. **Non traité** — ce serait changer la convention du jumeau dans un
diff qui corrige autre chose.

### BLOQUANT 2 — la fenêtre `avance < r` · **FERMÉ, mais PAS par le loquet proposé**

⚠️ **Le loquet `h >= r` de la garde est mesuré FAUX dans les deux sens** (profils
au §« BLOQUANT 2 » ci-dessus) : il ferme AU SUB-POINT 0 d'un ruban transverse
(`h(0) = 0,70` contre `r(0) = 0,51`, le ruban NAÎT EN POINTE) — le plan
redeviendrait inerte et le croissant de 22,7 % reviendrait ; et il ne ferme
JAMAIS sur le coude que la garde a mesuré (`h` plafonne à 5,70 pour `r = 20`).

Retenu à la place : **`arc < 2 r` pour les plans FOURNIS** (`PLAN_LAISSE`), les
plans DEVINÉS gardant `arc < r` AU BIT. L'arc est la seule des trois grandeurs
qui croît toujours. Le 2 est pris au MILIEU D'UN PLATEAU mesuré (1,5 → 4 donnent
le même résultat), pas ajusté à un cas. Bénéfice de structure :
`avanceS`/`avanceE`/`avanceETotal`/`needAvance` DISPARAISSENT — deux produits
scalaires par sub-point en moins.

### BLOQUANT 3 — le plan RE-DEVINÉ à la recoupe · **FERMÉ**

`rubansDepuisSections` reçoit deux paramètres de plus, **non optionnels** :
`planTrait0` / `planTraitN`, lus par l'appelant sur `s.brush.cutStartDir/EndDir`
comme il lisait déjà les deux caps. Les rendre optionnels aurait laissé un
appelant les omettre en silence — le défaut même qu'ils ferment. Les TROIS
appelants passent donc `undefined` explicitement quand il n'y a rien à
transmettre. `tangenteBout` reste, en REPLI documenté, pour les morceaux
longitudinaux d'avant cette plomberie (et les `.encre` anciens), où sa devinette
est exacte.

### BLOQUANT 4 — le plan EFFACÉ sur les morceaux EXTRÊMES · **FERMÉ aux 4 découpeurs**

La règle, énoncée une fois : **tout découpeur qui donne à un morceau le CAP du
parent lui donne aussi son PLAN — ils décrivent le même bout.** Appliquée à
`clipBakedByPoly`, `cutBakedByLine`, les Ciseaux et les booléens, chaque fois à
la ligne qui lisait déjà `brush.capStart !== false`. **`splitStroke` n'a PAS
changé** : sa règle (« écrire explicitement ce que le producteur dit ») devient
correcte d'elle-même une fois les producteurs corrects — et l'aperçu
(`beginPreviewSplit`) applique la même règle, donc les deux ne divergent pas.

⚠️ **UN PIÈGE ATTRAPÉ EN ÉCRIVANT** : chez les booléens, `pousser` est appelé de
deux endroits et j'avais d'abord lu `capEnd` pour décider du bout de fin. Ça
paraît marcher et se trompe sur EXACTEMENT le cas qui compte — quand le parent
est lui-même un morceau déjà tranché, son `capEnd` vaut faux, donc le dernier
tronçon reçoit `capEnd: false` et on jetait son plan en croyant le garder. Le cap
dit « ce bout est-il rond ? », `dernier` dit « ce bout est-il celui du parent ? ».
Un paramètre explicite `dernier` a été ajouté.

---

## LES CAS DE BANC — un par bloquant, chacun ROUGE sans son correctif

### NOUVEAU `npm run banc:plans-coupe` (node, code de PRODUCTION transpilé) — 4 OK, 2 CP
| cas | mesure | sabotage → verdict |
|---|---|---|
| 1 · la fenêtre s'OUVRE sur un ruban transverse | RETIRÉ **310,25 px²** | laisse ramenée à 1 → **2,25 px²**, KO |
| 2 · la fenêtre se FERME sur un morceau qui longe son plan | RETIRÉ **15,75 px²** (borne 50) | laisse infinie → **209,5 px²**, KO |
| 3 · le plan hérité est LU, pas redeviné | début **0,0°** vs parent 0,0° | redevinette (état fb35589) → **68,9°**, KO |
| ⊘ CP1 · le loquet « h >= r » | `h(0)=0,70 · r(0)=0,51` | TOMBE (bon) |
| ⊘ CP2 · sans plan fourni, `arc<r` trancherait | RETIRÉ 0 px² | TOMBE (bon) |

Le sabotage 2 rend **209,5 px²** — le 210 px² de la garde reproduit à 0,5 près
par un instrument écrit indépendamment. Le sabotage 3 rend **68,9°**, la
signature relevée séparément par les deux gardes et par le lead.

### `banc:coupe-biais` — 9 OK · 1 KO (le cas 1, borne INTACTE à 1 %)
```
 ✗ 1 · 361 px en trop / 2400 = 15,04 %   (borne 1 %, NON touchée — c'est la marche 2 qui la déplace à 10 %)
 · 2 · manquant 51 px = 2,13 %
 · 3 · PERPENDICULAIRE (longitudinal) : 0 en trop · 0 manquant   ← TÉMOIN INCHANGÉ
 · 4 · recuisson LOD : 15,04 → 15,04 %
 · 5 · .encre A/R : empreinte d0d0c23e → d0d0c23e (INCHANGÉE), 15,04 → 15,04 %
 · 6 · rotation 90° : 2710 → 2671 px (−1,44 %)
 · 7 · le plan est JETÉ aux bouts neufs et GARDÉ aux bouts du parent   ← RÉÉCRIT
 · 8 · aucun plan ne survit INCHANGÉ à un Distort                       ← NOUVEAU
 · 9 · après un Distort, ⌘Z puis ⌘⇧Z rendent le document du geste       ← NOUVEAU
 ⊘ CP1 tombe (bon)
```
Trace du Distort : `plans avant [0,0] → après [−12,−7] · ⌘Z [0,0] · ⌘⇧Z [−12,−7]`.

**Sabotages joués sur les cas neufs** — chacun une mutation d'UNE ligne de `src/` :
```
 A · le plan extrême JETÉ (défaut fb35589)          → cas 7 : « 0 morceau porte un dS, attendu 1 »   KO
 B · le plan du parent RECOPIÉ sur tout le monde    → cas 7 : « 2 morceaux portent un dS, attendu 1 » KO
 C · fond ET filet retirés (= fb35589 exact)        → cas 8 : « id 3 dS figé à 0° · dE figé à 0° »    KO
 E · l'historique rejoue la géométrie sans brosse   → cas 9 : « ⌘Z ne rend pas le document d'avant »  KO
```

⚠️ **CE QUE JE NE LISSE PAS, sur le cas 9.** Le sabotage D (fond retiré, FILET
gardé) le laisse VERT, et c'est correct : le filet retire les plans des deux
côtés, donc le document reste cohérent — l'asymétrie que le cas 9 surveille
n'existe plus. Autrement dit **le filet de structure a supprimé la classe que le
cas 9 devait attraper**, et il ne reste au cas 9 qu'un sabotage plus profond
(l'historique lui-même, E) pour le faire tomber. C'est un bon résultat, pas une
faiblesse — mais il fallait le dire plutôt que de laisser croire que le cas 9
protège du bloquant 1. **C'est le cas 8 qui protège du bloquant 1.**

⚠️ **DEUX PIÈGES DE BANC ATTRAPÉS EN ÉCRIVANT**, tous deux des cas ROUGES sur du
code CORRECT :
1. cas 3 du banc node — « sur un trait horizontal, tout plan vaut 0° » (la
   formulation que le lead m'avait donnée) rougit à **63,4°** : un ruban
   transverse est SLANTÉ par construction, donc les plans de frontière de sa
   propre recoupe valent légitimement 63,4°. La borne vaut du trait ORIGINAL,
   pas d'un morceau de lui. Le cas n'asserte plus que sur les bouts HÉRITÉS,
   identifiés par coïncidence de POINT avec le parent ;
2. cas 8 — sa première écriture incluait les morceaux LAISSÉS SUR PLACE, dont
   les plans sont légitimement inchangés (leur repère n'a pas bougé). Il ne
   regarde plus que les traits dont l'empreinte de POINTS a changé.

### `banc:cout-lasso` — 6 OK · 0 KO, bornes tenues
| grandeur | borne | fb35589 (n=8) | après (n=3) |
|---|---|---|---|
| `selectByLasso` | ≤ 100 ms | moy 74,0 · max 77,2 | **76,7 · 68,5 · 50,4** |
| tâche la plus longue | ≤ 120 ms | max 95 | **88 · 78 · 55** |
| discrimination / transverses / aperçus | — | 11,4 % / 71 / 33 | **11,4 % / 71 / 33** (identiques) |

Aucune des deux bornes n'est approchée. Le déplacement vers le bas est plausible
(la suppression des deux produits scalaires par sub-point du bloc `avance`) mais
je ne le REVENDIQUE pas : trois échantillons dans une machine qui porte une
trentaine d'agents ne suffisent pas à distinguer −10 ms d'un creux de charge.

### `banc:t3` — **11 OK · 0 KO** · `banc:cout-lame` — **11 OK · 0 KO** · `banc:lame-morceaux` — vert
Les deux derniers ne sont pas exigés mais je les ai joués : j'ai touché
`clipBakedByPoly` et `cutBakedByLine`, dont la lame se sert.

### Le témoin LONGITUDINAL, exact au pixel
`banc:coupe-biais` cas 3 : **0 px en trop, 0 px manquant**, inchangé. Et c'est
STRUCTUREL, pas seulement mesuré : un trait FRAIS a `brush.cutStartDir ===
undefined`, donc les quatre découpeurs posent `dirStart: undefined` exactement
comme avant, `cutSFourni` reste faux, et la fenêtre reste `arc < r` AU BIT. Seul
un parent qui portait DÉJÀ un plan change de comportement — et c'est le bloquant.

---

## AUTO-CHECKLIST §2 de `docs/protocole-modif.md` — les 4 bloquants

**1. Unités (n°50).** Toutes les grandeurs neuves sont soit SANS DIMENSION, soit
en px de DESSIN dans le repère local du trait.
- `PLAN_LAISSE = 2` est un MULTIPLE (sans dimension). Son produit `r * PLAN_LAISSE`
  est en px de dessin comme `arc`, et `r` est `subR[i]` qui porte déjà
  `radiusScale` — exactement le facteur qui a décalé les sommets. Les deux
  membres de `arc < r * PLAN_LAISSE` sont donc dans la même unité ET le même
  référentiel, comme l'était `arc < r` avant. **Rien ne compare plus un `Σ|Δ·n|`
  à un rayon.**
- `planTrait0`/`planTraitN` sont des directions UNITAIRES dans le repère de
  `baked`, c'est-à-dire le même que `dirSeg`/`tangenteBout` qu'elles remplacent.
  Elles viennent de `s.brush`, où elles ont été écrites dans ce même repère.
- `brosseDistordue` : l'ancre est convertie du LOCAL au MONDE
  (`originX + points[i]/drawZoom`) parce que `H` opère en MONDE ; la DIRECTION,
  elle, n'a pas à l'être — le repère local ne diffère du monde que par une
  translation et une homothétie POSITIVE, sous lesquelles une direction est
  invariante. C'est écrit dans le code, pas supposé. La sortie est renormalisée,
  donc unitaire comme l'entrée.
- Les quatre découpeurs ne font que RECOPIER `brush.cutStartDir` dans un champ de
  même type et même repère : aucune conversion, aucune comparaison neuve.

**2. État transitoire (n°49).** Un seul drapeau ajouté, `dernier` chez les
booléens, et il est LOCAL à un appel de `pousser` — passé par l'appelant, jamais
stocké, donc rien à remettre à faux. `dirStart` (dans `clipBakedByPoly` et
`cutBakedByLine`) est une variable de boucle qui suit EXACTEMENT le cycle de vie
de `capStart`, ligne à ligne : posée avant la boucle, remise à `undefined` au
même endroit. Aucun drapeau n'est ajouté à un trait ni à un calque ;
`MOVABLE_BRUSH_KEYS` est inchangé ; aucune branche de montage/démontage/cuisson
(`refreshVisible` dense comprise, `processMountQueue`, purge de `mounted`,
`compose`, tuiles, vignettes) ne voit quoi que ce soit de neuf. Le seul état
DURABLE touché est `s.brush.cutStartDir/EndDir`, un champ qui existait déjà et
que ces branches traitaient déjà.
⚠️ Une NOUVELLE écriture de `s.brush` apparaît pourtant, le filet de
`setStrokeGeometry`. Ses chemins de sortie sont ceux de `setStrokeGeometry`
lui-même — et j'ai vérifié les cinq producteurs un par un (`applyXformToStroke`,
`appliquerDistort`, la simplification, `snapshotGeom`, le rejeu d'historique) :
aucun n'omet la brosse sur un trait à plans, donc le filet ne s'exerce
aujourd'hui sur AUCUN chemin de production. Je le dis plutôt que de le lisser :
c'est un filet, pas un correctif, et il est délibérément non exercé.

**3. TDZ (n°11).** `brosseDistordue` est une déclaration `function` de niveau
module, donc HISSÉE : elle est appelable avant sa ligne quoi qu'il arrive. Elle
n'est appelée que depuis `appliquerDistort`, à l'exécution d'un geste. La sonde
`__encre.poignees` est ajoutée à un littéral d'objet évalué à `main.ts:17309`,
très après toutes les déclarations qu'elle capture (`selectionBBoxWorld` :9388,
`handlePositions` :10003), et elle ne les LIT qu'à l'appel. Rien n'est ajouté à
`clearSelection` ni à un callback de `tools.install`. Aucun `const` de module
neuf n'est lu par un autre `const` de module.

**4. Boucle de fond (n°33/50).** **Rien ne peut se ré-armer, et le diff en RETIRE
plutôt qu'il n'en ajoute.** Aucun appel neuf à `append`, `remove`, `markDirty`
ni à quoi que ce soit de `chunkfield.ts`. Le cycle « après convergence + 1
trait » : le trait de plus déclenche la même cuisson, et si un lasso le traverse,
les découpeurs rendent le même NOMBRE de morceaux, aux mêmes points, avec les
mêmes rayons — seules les valeurs de deux champs de brosse diffèrent, et aucune
décision de recuisson ne les lit. Contre-preuves mesurées plutôt que raisonnées :
`banc:coupe-biais` rend « 3 tronçons » et « 2 morceaux neufs » avant comme après ;
`banc:cout-lasso` rend « transverses 71 · aperçus 33 » identiques ; le cas 4 du
banc (aller-retour de zoom = recuisson LOD) rend 15,04 % → 15,04 %, écart 0.
Côté tessellateur, la boucle de queue a PERDU deux produits scalaires par
sub-point et n'en a gagné aucun.
⚠️ Le seul point qui méritait d'être déroulé : le filet de `setStrokeGeometry`
ÉCRIT `s.brush`, et `setStrokeGeometry` est appelé par le rejeu d'historique.
Peut-il se ré-armer ? Non : le filet n'écrit que si `geom.brush === undefined` ET
que le trait porte des plans ; son écriture RETIRE les plans, donc un second
passage sur le même trait ne réécrit plus rien. C'est un point fixe atteint en
un pas, pas un cycle.

**5. Fondu et geste (n°47/41).** **Sans objet, vérifié.** Rien de ce diff ne
touche un chemin d'apparition, un `fade`, un `performance.now`, ni un montage de
mesh. Les quatre découpeurs tournent au relâché du lasso ou de la lame ;
`brosseDistordue` au lâcher du Distort ; le filet de `setStrokeGeometry` sur un
chemin qui existait. Rien de ce qui se DÉPLACE ou revient d'un ⌘Z ne transite par
un chemin neuf — au contraire, le cas 9 EXIGE que ⌘Z/⌘⇧Z rendent le même
document, et il attend des frames RÉELLES (`frame(page, 5)`) entre chaque étape.

**6. Vérité document vs rendu (n°48/43).** Toutes les assertions neuves portent
sur le DOCUMENT ou sur la GÉOMÉTRIE, jamais sur une structure de rendu :
`banc:plans-coupe` mesure des angles et des aires de triangles rendus par
`tessellateStroke` (pas un chunk, pas un cache) ; les cas 7-8-9 lisent
`window.__encre.strokes[].brush` et une empreinte des `points`, c'est-à-dire le
document. Le parent d'une recoupe est identifié par sa DISPARITION du document,
pas par un ordre d'id supposé. Côté seuils atteignables : la borne de 1 % du cas 1
n'a PAS été touchée, comme demandé — elle reste hors d'atteinte de la géométrie
du jour, et ce diff ne prétend pas la franchir. Les trois bornes neuves sont
justifiées par leur sabotage : 100 px² (le défaut donne 2,25), 50 px² (le défaut
donne 209,5), 0,5° (le défaut donne 68,9).

---

## RISQUES & QUESTIONS OUVERTES

1. **`PLAN_LAISSE = 2` allonge la laisse des plans FOURNIS de `r` à `2r`.** La
   classe des 443 px redevient bornée (elle ne l'était plus du tout avec
   `avance`), mais à deux fois la portée d'avant `fb35589`. Le plateau mesuré dit
   que 1,5 suffirait ; j'ai pris 2 pour la marge et la lisibilité. **Si Reda voit
   un morceau rogné près d'une coupure en COURBE serrée, c'est ce chiffre-là.**
2. **La convention TANGENTE vs NORMALE de plan (`J·d` vs `J⁻ᵀ·d`)** est laissée
   telle quelle, chez `applyXformToStroke` comme chez `brosseDistordue`. Elles
   coïncident pour toute similitude et divergent en CISAILLEMENT. Le cas 8 ne
   discrimine pas (il n'exige qu'un changement d'azimut). **Réserve héritée de la
   garde n°2, non traitée : ce serait un second sujet.**
3. **Le filet de `setStrokeGeometry` n'est exercé par aucun chemin de
   production** (§2 ci-dessus). Aucun banc ne le couvre ; seul le sabotage D le
   fait tourner. C'est voulu, et c'est aussi sa limite.
4. **Le cas 9 ne tombe pas sous le sabotage D** — le filet a supprimé sa classe.
   Détaillé plus haut. C'est le cas 8 qui protège du bloquant 1.
5. **Une sonde a été ajoutée à `src/` : `__encre.poignees()`**, lecture seule,
   qui rend `handlePositions(selectionBBoxWorld())`. Sans elle, le banc devait
   recalculer la boîte lui-même — et il l'a fait dans ma première version, ratant
   la poignée : le cas rougissait en disant « le geste n'a rien fait » au lieu de
   « la sonde vise mal ». C'est une ligne de surface `src/` dans un diff de
   correctifs ; je la signale plutôt que de la glisser.
6. **`banc:cout-lasso` a été joué 3 fois seulement** après (contre 8 avant), sur
   une machine chargée. Les bornes sont tenues très largement (max 76,7 / 88 pour
   100 / 120), mais je ne revendique pas le gain apparent.
7. **Ce que ces bancs NE couvrent pas** : le parent COURBE (la garde n°2 l'a
   signalé — la normale y tourne et la fenêtre peut se fermer tôt), la pente
   faible (1,5-2), et l'export vectoriel (`TraitVectoriel` ne porte ni caps ni
   plans : un PDF/SVG d'un morceau coupé a des bouts RONDS — **pré-existant**,
   signalé par la garde n°2, non traité ici).
8. **Constats non bloquants NON traités, délibérément** (règle du diff
   mono-sujet) : la garde de finitude de `tessellate.ts:1055`
   (`cutStartDir: [1e308, 1e308]` d'un `.encre` importé donne un plan à normale
   NULLE) ; `dirSeg` alloué PAR POINT dans `transverse.ts` ; le cas 6 du banc
   sans garde de prémisse ; la CP1 du banc qui déplace le geste avec sa
   référence ; `SAISIE = (520, 400)` exactement sur le bord de la bande.
   **Tous relevés par les gardes, tous à dater.**

---

## LA MARCHE 2 (arête du lasso) — ce qu'elle devient

Patch réapplicable : `.../scratchpad/marche2-arete-lasso.patch`
(`git apply --check` VERT sur `7b0007a` avant que je commence ; **À REVÉRIFIER
après ce diff**, voir ci-dessous).

⚠️ **CHEVAUCHEMENT RÉEL, et il est plus simple que craint.** Le bloquant 3 vit
aux lignes `dirTrait0`/`dirTraitN` de `rubansDepuisSections` ; la marche 2 touche
`dirSeg` et le corps de la boucle sur `i`. **Ce sont deux endroits DISJOINTS de
la même fonction** :
- le bloquant 3 change **d'où vient le plan des bouts VRAIS** (lu sur la brosse
  du parent au lieu d'être redeviné) ;
- la marche 2 change **d'où vient le plan des frontières INTERNES** (l'arête du
  lasso au lieu de la tangente du parent).

`tangenteBout` **n'est ni supprimée ni déplacée** par le bloquant 3 : elle reste
le repli. La marche 2 ne la touche pas.

**MESURÉ plutôt qu'estimé** — `git apply --reject` du patch sur l'arbre actuel :

```
 src/tessellate.ts  : appliqué PROPREMENT (2 hunks, offset +41)
 src/transverse.ts  : 5 hunks sur 6 appliqués proprement (offsets +1 à +16)
                      1 REJET — hunk #4 @@ -596,6 +828,13 @@
```

**UN SEUL hunk sur huit conflicte**, et c'est la déclaration de `let idxAretes`
que la marche 2 insère JUSTE APRÈS les deux lignes `dirTrait0`/`dirTraitN` que le
bloquant 3 réécrit. Repositionner cette déclaration = une ligne à déplacer, aucun
arbitrage à refaire. J'ai vérifié en appliquant pour de bon dans une copie, puis
en restaurant l'arbre (`git status` propre du côté de la marche 2).

Une conséquence de FOND à noter pour la reprise : après la marche 2, les plans
des frontières internes ne valent plus 0° sur un trait horizontal (ce sera la
normale de l'arête du lasso). **L'assertion « tout plan vaut 0° » que le lead
m'avait proposée serait donc devenue fausse par CONCEPTION** — raison de plus
pour que le cas 3 du banc node compare, comme il le fait maintenant, chaque bout
hérité AU PLAN DU PARENT plutôt qu'à une constante.

---

## CE QUE JE N'AI PAS FAIT
- **Pas de `git commit`, pas de merge.** 5 fichiers modifiés + 1 nouveau, non indexés.
- **Pas touché la borne de 1 %** du cas 1 de `banc:coupe-biais`.
- Pas touché aux ports 5173, 5174, 5176-5179 ; mon serveur est sur **5181**.
- Pas appliqué le loquet de la garde — refusé sur MESURE, avec ses chiffres.

---
---

# PARTIE III — RÉPONSES AUX QUESTIONS FERMÉES

Aucune écriture dans `src/` depuis ta consigne. Aucun banc rejoué (machine à
`load 18`). Tout ce qui suit vient de mesures déjà faites, ou de la lecture.

## Q1 · L'arbre contient-il un travail sur les 4 bloquants ?

**OUI, les quatre, et ils sont FERMÉS.** Tu l'as vu toi-même dans ton 3ᵉ message,
et c'est bien le mono-sujet : `PLAN_COS_MIN` / `indexerAretes` / `distSegSeg2` /
`planVu` n'apparaissent nulle part — la marche 2 est entièrement sortie.

**Patch extrait : `.../scratchpad/bloquants.patch`** — 1 172 lignes, **6 fichiers**,
y compris le fichier NEUF `bancs/banc-plans-coupe.mjs` (ajouté par `git add -N`
puis désindexé, sinon `git diff` l'aurait laissé de côté et le patch aurait été
muet sur le banc qui prouve deux des quatre bloquants).

⚠️ **JE N'AI PAS VIDÉ L'ARBRE, et je te dis pourquoi plutôt que de le faire ou de
me taire.** Ton 2ᵉ message demande « laisse l'arbre PROPRE » ; ton 3ᵉ, plus
récent, décrit le contenu de cet arbre et le valide (« c'est exactement le
mono-sujet que je voulais »). Les deux consignes se croisent, et l'une des deux
est destructrice. J'ai pris la réversible : le patch existe, l'arbre reste.
**Un mot de toi et je fais `git checkout -- .` : trente secondes, zéro perte.**

### Les 4 bloquants, un mot chacun

| # | bloquant | état | où |
|---|---|---|---|
| **B1** | `appliquerDistort` laissait les plans périmés | **FERMÉ** — le FOND (`brosseDistordue`, jacobienne à l'ancre de CHAQUE plan) **et** le FILET (2 lignes dans `setStrokeGeometry` : pas de brosse fournie ⇒ plans RETIRÉS) | `main.ts` |
| **B2** | la fenêtre `avance < r` mangeait l'encre | **FERMÉ** — `avance` supprimée, remplacée par une laisse d'ARC (voir Q2) | `tessellate.ts` |
| **B3** | le plan re-deviné à la recoupe | **FERMÉ** — `planTrait0`/`planTraitN`, **non optionnels**, lus sur `s.brush` par les 3 appelants ; `tangenteBout` reste en repli documenté | `transverse.ts` + 2 sites `main.ts` |
| **B4** | le plan effacé aux bouts EXTRÊMES | **FERMÉ aux 4 découpeurs** (`clipBakedByPoly`, `cutBakedByLine`, Ciseaux, booléens) ; `splitStroke` **inchangé** — sa règle devient correcte d'elle-même | `main.ts` |

## Q2 · Lesquels de mes cas ROUGISSENT sur le code d'avant ?

La question juste, et je la prends au sérieux : **4 cas sur 6 rougissent sur
`fb35589`. Deux ne rougissent PAS, et je dis lesquels et pourquoi.**

### ROUGISSENT sur `fb35589` (le code d'avant mon diff)
| cas | mesure sur fb35589 | attendu |
|---|---|---|
| `plans-coupe` **2** · la fenêtre se ferme | **209,5 px²** mangés | ≤ 50 |
| `plans-coupe` **3** · le plan hérité est LU | **68,9°** | ≤ 0,5° |
| `coupe-biais` **7** · plan jeté aux neufs / gardé aux extrêmes | **« 0 morceau porte un dS, attendu 1 »** | 1 + 1 |
| `coupe-biais` **8** · aucun plan ne survit inchangé à un Distort | **« id 3 dS figé à 0° · dE figé à 0° »** | changé |

Le cas 7 rougit AUSSI dans l'autre sens : si le `...` de la brosse recopie les
plans sur tout le monde, il rend « 2 morceaux portent un dS, attendu 1 ». **Les
deux moitiés sont exercées**, comme demandé.

### NE rougissent PAS sur `fb35589` — et pourquoi je les garde quand même
- **`plans-coupe` 1** (la fenêtre s'OUVRE sur un ruban transverse) : `fb35589`
  le passe, puisque sa fenêtre `avance` s'ouvre bien. Il rougit sur l'état
  d'AVANT `fb35589` (`arc < r` : 310 → **2,25 px²**) et sur le loquet proposé.
  C'est un **garde de NON-RÉGRESSION**, pas une preuve de bloquant : il existe
  pour que personne ne « resserre » la fenêtre en croyant corriger B2. Sans lui,
  le loquet de la garde serait passé.
- **`coupe-biais` 9** (⌘Z/⌘⇧Z rendent le même document) : `fb35589` le passe,
  parce que ses plans sont périmés des DEUX côtés — donc symétriques, donc le
  round-trip est cohérent. **L'asymétrie que la garde décrit n'est observable
  qu'une fois le transport en place.** Le cas 9 garde donc mon correctif, il ne
  démontre pas le bloquant. **C'est le cas 8 qui démontre B1.**
  Il n'est pas vide pour autant : sabotage de l'historique (rejeu sans brosse)
  → il tombe.

**Sept sabotages joués au total, chacun une mutation d'UNE ligne de `src/`**,
tous restaurés (`tsc` vert après chaque restauration).

## Q3 · `PLAN_LAISSE` — encore là, et d'où il vient

**Oui, encore là : `src/tessellate.ts:921`, `const PLAN_LAISSE = 2`.**

### Ce n'est pas de la famille de `PLAN_COS_MIN`, et voici le critère qui les sépare

`PLAN_COS_MIN` était une borne **dérivée analytiquement puis jamais mesurée** :
j'écrivais « la morsure vaut au plus `r·tan θ`, donc on la borne à `2r` ». La
garde a montré que cette borne portait sur l'ÉTENDUE et pas sur l'ERREUR — deux
grandeurs différentes, et c'est la seconde qui fait le défaut (4,8 px à θ=0,
**26,9 px au seuil** sur bord courbe). Elle a raison, et je ne défends pas ce
seuil-là.

`PLAN_LAISSE` est l'inverse : **aucune dérivation analytique ne le fixe.** Il est
LU sur un balayage des deux exigences opposées, avec le produit final en px²
(pas une grandeur intermédiaire) :

```
 laisse | ruban transverse retiré | coude sec perdu
   1    |     2 px² (plan INERTE) |    0 px²
  1,5   |   310 px² (gain ENTIER) |   16 px²
   2    |   310 px²               |   16 px²   ← retenu
   3    |   310 px²               |   16 px²
   4    |   310 px²               |   16 px²
```

**Le point qui fait la différence, c'est le PLATEAU.** De 1,5 à 4, la mesure ne
bouge pas — d'un seul px². La raison est structurelle et vérifiable : au-delà de
la traversée, ce n'est plus la fenêtre qui décide mais le test géométrique
`h < r` déjà présent (`tessellate.ts:1201`). La fenêtre n'est qu'une LAISSE, elle
ne choisit rien ; `PLAN_COS_MIN`, lui, ÉLISAIT une arête, donc son erreur allait
directement dans la géométrie. **Un seuil qui élit n'est pas un seuil qui borne.**

### CE QUE JE NE PEUX PAS SOURCER, et je le dis
Le plateau est mesuré sur **DEUX géométries** : le ruban transverse du banc
(trait horizontal droit) et le coude de la garde. **Il n'est pas mesuré sur un
parent COURBE** — la réserve exacte que la garde n°2 avait posée sur la fenêtre.
Si tu veux le sourcer complètement, c'est ce balayage-là qu'il faut ajouter, et
`banc:plans-coupe` est fait pour l'accueillir (il est en node, deux géométries de
plus coûtent vingt lignes).

### ⚠️ ET LE LOQUET MONOTONE N'EST PAS UN REPLI DISPONIBLE
Tu écris « si tu ne peux pas le sourcer, on prendra le loquet monotone, qui n'a
pas de constante ». **Je l'ai mesuré, il est faux dans les deux sens** (nos
messages se sont croisés) :
- sur le ruban transverse, **il ferme AU SUB-POINT 0** — `h(0) = 0,70` contre
  `r(0) = 0,51`, parce que le ruban NAÎT EN POINTE au point de frontière. Le plan
  redevient inerte : retour au croissant de 22,7 % ;
- sur le coude qu'elle a elle-même mesuré, `h` PLAFONNE à 5,70 pour `r = 20` :
  **il ne ferme jamais non plus**, donc il ne corrige pas le cas qui l'a motivé.

Il est joué en contre-preuve permanente dans `banc:plans-coupe` (CP1), pour que
ce refus reste vérifiable et ne repose pas sur ma parole. **Le choix réel est
donc entre la laisse d'arc et un retour à `avance < r`, pas entre la laisse et
le loquet.**

## Ce que je CONCÈDE à la garde n°3, sans réserve

**Mon invariant n°3 était faux, et ma preuve était fausse de la bonne façon** :
j'ai prouvé « les deux branches lisent la même case mémoire » (c'est vrai) et
j'en ai conclu « les deux côtés d'une coupure reçoivent le même plan » (c'est
faux). La mémoïsation est PAR POINT `i` ; sur une coupe OBLIQUE les deux côtés
naissent à des `i` DIFFÉRENTS — c'est la définition d'une coupe oblique. Ma
sonde le montrait déjà et je ne l'ai pas vu : je l'avais jouée à 81°, régime où
les deux événements coïncident. **J'ai généralisé depuis une seule géométrie**,
exactement la classe d'erreur que ce projet passe son temps à payer.

**Un corollaire que je te signale et que je NE corrige pas** (consigne : plus de
`src/`) : le commentaire d'invariant de `fb35589` lui-même, `transverse.ts:375-380`
(« naissent au même point de frontière, sur le MÊME segment »), est **faux pour
la même raison** — la garde l'a mesuré à x = 216,8 contre x = 183,2. Il est
inoffensif aujourd'hui parce que deux segments voisins du PARENT sont quasi
colinéaires, donc les deux valeurs diffèrent d'un cheveu ; il devient nocif dès
qu'on y met une normale d'arête, qui peut sauter de 80°. **C'est une prose fausse
dans du code commité, à dater.**

---
---

# PARTIE IV — LES TROIS TÂCHES

**L'arbre n'a PAS bougé.** Empreinte du `git diff` avant et après tout ce travail :
`1e26030e2894d45f` dans les deux cas, et `831ad06cefb637a8` pour le banc non
suivi. Les trois patches ont été appliqués UNE fois pour être mesurés ensemble,
puis retirés par `git apply -R`, et l'identité est vérifiée par empreinte, pas
par confiance.

## Tâche 1 · Le plateau sur parent COURBE — et ce que la mesure a trouvé EN PLUS

### La réserve est LEVÉE : le plateau tient sur un parent courbe
Trois courbures, trait large de 40, bande oblique posée sur la TANGENTE LOCALE
(sinon elle raterait un arc serré) :

| `Rc` | fenêtre d'avant (`arc < r`) | laisse ≥ 1,3 |
|---|---|---|
| droit | 2,3 px² (plan inerte) | 298 px² |
| 300 | 20,3 | **109,3** |
| 150 | 20,0 | **97,8** |
| 80 | 21,8 | **105,0** |

`Rc = 80` sur un trait de 40 px de large, c'est le poignet qui détoure un trait
épais. Le gain y est intact. **La courbure n'était pas le problème.**

### ⚠️ MAIS LA MESURE A TROUVÉ AUTRE CHOSE, ET ÇA CONDAMNE `PLAN_LAISSE = 2`

J'avais écrit « le chiffre est pris au milieu d'un PLATEAU ». **Le plateau était
réel et l'inférence était fausse** : je l'avais mesuré sur des géométries qui ne
REBOUCLENT JAMAIS (le coude de la garde file tout droit sur 200 px). Dès qu'un
morceau fait DEMI-TOUR et revient frôler son propre plan — la classe des 443 px,
exactement — la laisse cesse d'être plate et devient la borne du défaut :

| demi-tour bouclé à | L=1 | L=1,2 | L=1,3 | **L=1,4** | L=1,5 | L=2 |
|---|---|---|---|---|---|---|
| 1,25 r d'arc | 0,0 | **351,5** | 351,5 | 351,5 | 351,5 | 351,5 |
| **1,5 r** | 0,0 | 2,5 | 2,5 | **2,5** | **420,8** | **420,8** |
| 1,75 r | 0,0 | 6,5 | 8,0 | 8,3 | 8,3 | **437,8** |
| 2 r | 0,0 | 13,0 | 14,3 | 14,5 | 15,5 | **518,8** |

La lecture est nette, et elle est EXACTE plutôt qu'approchée : la fenêtre est
ouverte tant que `arc < laisse · r`, donc **la laisse EST le crochet le plus
serré qu'on protège**. `PLAN_LAISSE = 2` mange 420 px² là où 1,4 en laisse 2,5.

### La bande, sur les CINQ cas du banc
```
  laisse | c1 droit | c4 Rc300 | Rc150 | Rc80 | c2 coude | c5 demi-tour 1,5r
         |  (≥ 100) |   (≥ 60) | (≥60) | (≥60)|   (≤ 50) |     (≤ 50)
    1    |    2,3 ✗ |   20,3 ✗ | 20,0✗ | 21,8✗|    0,0   |      0,0
    1,2  |  298,3   |   94,3   | 97,8  | 103,8|   15,8   |      2,5
    1,3  |  298,3   |  109,3   | 97,8  | 105,0|   15,8   |      2,5
  → 1,4  |  298,3   |  109,3   | 97,8  | 105,0|   15,8   |      2,5
    1,5  |  310,3   |  109,3   | 97,8  | 105,0|   15,8   |    420,8 ✗
    2    |  310,3   |  109,3   | 97,8  | 105,0|   15,8   |    420,8 ✗
```
**Tout satisfaire exige `laisse ∈ [1,3 ; 1,5[`.** Les deux bornes ont une cause,
pas un réglage :
- **en dessous de 1,3**, la fenêtre se referme avant que le ruban transverse ait
  traversé la largeur du parent (le gain courbe tombe de 109 à 94 px²) — c'est
  une contrainte DURE, elle porte sur ce que Reda voit ;
- **à 1,5**, la fenêtre atteint le demi-tour du cas 5 et la perte saute de 2,5 à
  420,8 px² **d'un coup**. La bascule est franche parce que la fenêtre est
  ouverte ou fermée, jamais entre les deux. Cette borne-là est un ARBITRAGE
  assumé — c'est `RETOUR_R` du banc, le crochet le plus serré qu'on décide de
  protéger.

**1,4 est pris à 8 % au-dessus de la borne dure**, et monter n'achèterait rien :
le gain est plat dès 1,3, parce qu'au-delà de la traversée c'est le test
géométrique `h < r` qui décide, pas la fenêtre.

### Ce que ça fait à mon propre critère
Tu as retenu « un seuil qui ÉLIT n'est pas un seuil qui BORNE ». Il tient, et il
ne suffisait pas : `PLAN_LAISSE` borne bien, mais **je bornais la mauvaise
géométrie** — j'avais mesuré la borne sur des cas qui ne l'atteignaient pas.
La règle à en tirer, et je la formule contre moi : **un plateau observé sur un
axe n'est pas un plateau.** Elle est écrite dans le commentaire du patch.

### Les deux patches, et ils vont ENSEMBLE
- **`.../scratchpad/plateau-courbe.patch`** (109 lignes, `bancs/` seul) — cas 4
  (parent courbe) et cas 5 (demi-tour), avec leurs géométries et leurs bornes.
- **`.../scratchpad/laisse-1.4.patch`** (`src/tessellate.ts` seul) — la constante
  2 → **1,4** et son commentaire refait, tableau des cinq cas compris, avec la
  correction explicite de ce que j'avais affirmé.

⚠️ **Appliqué SEUL, `plateau-courbe.patch` rend `banc:plans-coupe` ROUGE** (cas 5
à 420,75 px² pour une borne de 50) : c'est exactement le défaut qu'il révèle.
**Mesuré avec les trois patches appliqués : `6 OK · 0 KO · 2 contre-preuves`,
`tsc` vert** — puis retirés, empreinte de l'arbre vérifiée identique.

## Tâche 2 · Le commentaire faux de `fb35589`

**`.../scratchpad/commentaire-invariant.patch`** (40 lignes, `src/transverse.ts`,
commentaire SEUL — zéro ligne exécutable). Il remplace l'affirmation par ce qui
est vrai, en trois temps :
1. l'invariant **n'est pas tenu**, et il est faux par CONSTRUCTION — sur une
   coupe oblique le pris apparaît et le reste disparaît à des abscisses
   différentes (x = 183,2 contre x = 216,8), donc deux `i`, donc deux
   évaluations ; test d'identité **faux 14 fois sur 14** ;
2. **ce qui EST vrai**, et c'est plus étroit : l'égalité ne tient qu'au point où
   les deux événements coïncident, c'est-à-dire la coupe PERPENDICULAIRE — le
   seul cas où la tangente du parent donnait déjà la même valeur des deux côtés ;
3. **pourquoi c'est inoffensif aujourd'hui et ce qui le rendrait nocif** : deux
   segments voisins d'un tracé lissé sont quasi colinéaires, donc l'écart est un
   cheveu. La marge tient à la CONTINUITÉ de la grandeur qu'on y met. Une normale
   d'arête de lasso SAUTE — 80° mesurés — et casse l'invariant pour de bon.
   « Toute reprise de ce plan doit d'abord régler ça » : c'est la note que la
   marche 2 devra lire avant d'être rouverte.

## Tâche 3 · `__encre.poignees()` — LECTURE SEULE, vérifié ligne à ligne

```ts
poignees: () => {
  const b = selectionBBoxWorld()
  return b === null ? null : handlePositions(b)
},
```
- **`selectionBBoxWorld`** : ne lit que `selected`, `pendingInsideBox` et
  `strokes` ; n'écrit que quatre `let` locaux ; rend `null` ou un tuple neuf.
- **`handlePositions`** : **zéro affectation non locale** (grep des affectations
  hors `const` : vide). N'appelle que `pointBoite` et `camera.worldToScreen*`.
- **`pointBoite`** : lit `selBoxAngle`, rend un tuple ; aucune écriture.
- **`camera.worldToScreenX/Y`** : une expression arithmétique sur `this.x`,
  `this.zoom`, `this.cosA`, `this.sinA`, `this.viewW` — lecture pure.

**Elle ne monte rien** : aucun mesh, aucun conteneur, aucun `camera.dirty`,
aucun `schedulePending`, aucune entrée d'historique. Coût : deux petits tableaux
par appel, et elle n'est appelée que depuis un banc.

## L'inventaire des artefacts au scratchpad
```
 bloquants.patch            1 172 l · 6 fichiers · LE DIFF DES 4 BLOQUANTS (= l'arbre)
 plateau-courbe.patch         109 l · bancs/     · cas 4 et 5           ┐ vont
 laisse-1.4.patch                    · src/tess  · 2 → 1,4              ┘ ensemble
 commentaire-invariant.patch   40 l · src/transv · commentaire SEUL
 marche2-arete-lasso.patch    418 l              · PARQUÉ (garde n°3 : bloquant)
 plateau.mjs                                     · le balayage, rejouable
```

---
---

# PARTIE V — LES TROIS LIGNES AVANT COMMIT (garde 4 : BLOQUANT non)

⚠️ **L'ARBRE AVAIT DÉJÀ BOUGÉ** quand j'ai repris : mes trois patches
(`plateau-courbe`, `laisse-1.4`, `commentaire-invariant`) y étaient **déjà
appliqués** — vérifié par `git apply --check -R`, les trois rendent « DÉJÀ
APPLIQUÉ ». Donc `PLAN_LAISSE` vaut **1,4** dans l'arbre, pas 2. Ton message
disait « la garde demande de ne pas changer le 2 » ; nos messages se sont
croisés et c'est 1,4 qui est en place. **J'ai gardé 1,4 et j'ai TOUT remesuré à
cette valeur** plutôt que de recopier des chiffres relevés à 2.

## 1 · Le `else` manquant — corrigé par UN SEUL ÉCRIVAIN

Pas deux lignes jumelles : une fonction, `poserBrosse(s, geom)`, et exactement
**deux appelants** — `setStrokeGeometry` et la branche GLISSEMENT de
`applyTransformOp`, celle qui écrit à la main ce que la première délègue.

C'est ta seconde option, et c'est la bonne pour une raison qui est le sujet même
du diff : mettre la règle dans deux lignes jumelles, c'est reproduire la leçon
n°105 d'un cran plus loin — et la preuve, c'est que tu viens de trouver que le
second des deux n'avait pas reçu le filet. **La règle ne peut plus être vraie
d'un côté et fausse de l'autre.**

## 2 · L'assertion sur la VALEUR — `banc:coupe-biais` cas **8bis**

Le trou que tu décris est réel, je l'ai rejoué : ta mutation (jacobienne UNIQUE
pour les deux bouts) laissait mes cas 8 et 9 VERTS, seule la trace changeait.

Cas 8bis assère la grandeur qui distingue les deux formules : **l'écart entre
les deux ROTATIONS d'un même morceau** (et non entre les azimuts — deux plans
peuvent partir d'azimuts différents et tourner pareil, et c'est « tourner
pareil » qui trahit la jacobienne unique).

```
  · 8bis · les deux plans tournent CHACUN selon son ancre
           | id 3 : début −12° · fin −7° · écart 5°  | OK
```
**Sabotage F, ta mutation exacte, jouée :**
```
  ✗ 8bis  | id 3 : début −12° · fin −12° · écart 0°  | KO
   · 8    | …                                        | OK  ← le cas 8 seul ne voit toujours rien
```
Borne à 2° : la moitié de l'écart réel, et le défaut donne **0° exactement**.
Elle ne sépare pas deux régimes voisins, elle sépare « il y a un écart » de « il
n'y en a pas ». `banc:coupe-biais` passe de 9 à **10 OK · 1 KO** (le cas 1, borne
de 1 % intacte).

## 3 · `__encre.split` — ALIGNÉE

Deux lignes : `dirStart`/`dirEnd` sur les deux morceaux extrêmes, aux endroits
mêmes où elle lisait déjà `capStart`/`capEnd` du parent. Tu as raison qu'elle
n'est pas inerte (pas d'historique + persistance) : une sonde qui diverge de la
production est une sonde qui ment, et celle-ci mentait moins cher que les autres
à réparer.

## Les deux RÉSERVES — écrites, et l'une d'elles MESURÉE

### La MARCHE (`PLAN_LAISSE`) — reproduite indépendamment, ET la piste mesurée
J'ai reproduit ton chiffre sans le recopier : morceau en coude, `r = 20`,

| arc total | 1,25 r | 3 r |
|---|---|---|
| encre retirée | **209,5 px²** | 15,8 px² |

209,5 — le chiffre exact du B2 que cette laisse ferme par ailleurs. Confirmé :
ce n'est **pas** une régression, et c'est une MARCHE, pas un plateau.

**Et j'ai mesuré ta piste**, puisqu'elle demandait à l'être avant d'être crue.
`arc < min(PLAN_LAISSE·r, arcTotal − r)`, balayée sur sept géométries :

```
  fenêtre | ruban | Rc300 | Rc80 | coude | demi-tour | COURT  | ruban ÉTROIT
   1,4    | 298,3 | 109,3 | 105,0|  15,8 |    2,5    | 209,5  |   237,5
   min    | 298,3 | 109,3 | 105,0|  15,8 |  **0,0**  | **0,0**|   237,5
```
**Elle ferme les DEUX défauts** — ta marche (209,5 → 0,0) ET mon demi-tour
(420,8 → 0,0 à laisse 2) — **et ne coûte RIEN** sur les quatre géométries de
gain, y compris un ruban transverse ÉTROIT (arc 43,9 pour `r = 20`), le seul
régime où `arcTotal − r` mord vraiment sur la laisse et où l'on pouvait craindre
qu'elle referme trop tôt. C'était le risque évident et il ne se réalise pas.

**Elle n'est PAS appliquée**, et j'écris pourquoi dans le commentaire : le
balayage porte sur le plan de DÉBUT, le symétrique de fin partage la formule mais
pas les géométries, rien n'a été joué au navigateur, et elle change une règle du
chemin de rendu pour fermer une réserve qui n'est pas une régression. C'est un
diff à part, pas un « tant qu'on y est ».

### `J·d` vs `J⁻ᵀ·d` — la réserve porte désormais ses chiffres
```
  rotation pure (témoin)                    |  0°
  le Distort du banc (coin tiré de 46, 28)  | 35°
  un tirage fort                            | 90°
```
Et la raison de ne pas la corriger ICI est écrite : les deux jumeaux doivent
changer ENSEMBLE (leçon n°66 qu'on vient de refermer), avec un banc qui distingue
les deux formules — celui d'aujourd'hui n'exerce que le quart de tour, où
`J⁻ᵀ = J`. Plus gros que ça n'en a l'air.

## Bancs, après les trois lignes
```
 banc:plans-coupe    6 OK · 0 KO · 2 CP    ✓
 banc:coupe-biais   10 OK · 1 KO           (cas 1, borne de 1 % INTACTE)
 banc:t3            11 OK · 0 KO           ✓
 banc:cout-lame     11 OK · 0 KO           ✓   (j'ai touché les 4 découpeurs)
 banc:gomme-ordre    5 OK · 0 KO           ✓
 banc:cout-lasso     6 OK · 0 KO — selectByLasso 64,3 ms (borne 100) · tâche 73 ms (borne 120)
 npm run build       VERT
```
`git diff --stat` : 5 fichiers, **681 insertions / 94 suppressions**, + le banc
neuf non suivi.

---
---

# PARTIE VI — LA FENÊTRE BORNÉE PAR LE MORCEAU (tranche commandée après `92a4cb7`)

## 1 · Appliquée, sur les DEUX plans

`src/tessellate.ts`, une ligne de calcul et deux d'usage :
```ts
const laisse = cutSOn || cutEOn ? Math.min(r * PLAN_LAISSE, arcTotal - r) : 0
const clampS = cutSOn && arc < (cutSFourni ? laisse : r)
const clampE = cutEOn && arcTotal - arc < (cutEFourni ? laisse : r)
```
Calculée UNE fois par sub-point, sous le même court-circuit qu'avant : un trait
ordinaire ne l'évalue jamais. Les plans DEVINÉS gardent `arc < r` AU BIT.

## 4 · « Le seuil devient-il inutile ? » — NON, et c'est mesuré

C'est la question la plus utile que tu m'aies posée, parce que j'ai bien failli
répondre oui : `arcTotal − r` SEUL passe **toutes** les géométries que j'avais.
Il a fallu en fabriquer une de plus pour voir qu'il ne borne rien.

```
  fenêtre                    | ruban | coude | 1/2-tour | COURT | RETOUR LOIN
  `arc < laisse·r`   (avant) | 298,3 |  15,8 |    2,5   | 209,5 |     7,5
  `arc < arcTotal−r` (seul)  | 310,3 |  15,8 |    0,0   |   0,0 |  **297,3**
  `min` des deux    (retenu) | 298,3 |  15,8 |    0,0   |   0,0 |     7,5
```
**Les deux termes bornent des choses différentes et aucun n'est redondant.**
`arcTotal − r` borne la distance à l'AUTRE BOUT ; `PLAN_LAISSE·r` borne la
distance à la COUPURE. Sur un morceau qui s'éloigne de 300 px puis revient longer
son plan, `arcTotal − r` vaut presque `arcTotal` et ne ferme rien : **297,3 px²**
— la classe des 443 px dans sa forme longue.

Conséquence secondaire, et bonne : **la VALEUR de `PLAN_LAISSE` n'est plus
critique.** 1,4 et 2 passent les dix géométries à l'identique, à 12 px² de gain
près sur le seul cas nominal. Le seuil reste nécessaire, son réglage ne l'est
plus. Je l'ai laissé à 1,4 (pas de churn sur une valeur committée).

## 3 · Le cas de banc de la RECOUPE — `banc:plans-coupe` cas 6

Ton oracle, et il est bien le bon : **réunion des enfants contre le parent.**
Les cas 1/2/4/5 comparent deux RENDUS du même morceau — ça dit où l'encre part,
jamais si elle lui appartenait.

**L'assertion est un TÉMOIN, pas un seuil** : on découpe DEUX FOIS les mêmes
enfants aux mêmes endroits, une fois avec les plans hérités, une fois sans (donc
à plans devinés, donc sous la règle d'avant). Le filet s'énonce alors sans aucun
chiffre à choisir, et il suit la géométrie au lieu d'être re-choisi par rayon.
**Remesuré à 1,4 comme tu l'as demandé, pas recopié :**

| r | écart | `arc<laisse·r` | `min` | TÉMOIN |
|---|---|---|---|---|
| 20 | 1,5 r (4 enfants) | 25,8 | **5,8** | 5,8 |
| 60 | 1,5 r (5 enfants) | **523,3** | **19,0** | 19,0 |

Le `min` ramène l'enfant à plan HÉRITÉ **exactement sur son témoin**. Ta piste
ferme donc bien la recoupe — c'était le meilleur argument possible pour elle, et
il tient.

**Et j'ai ajouté le cas 7, qui n'existait pas et qu'il fallait** : sans lui, on
pouvait retirer `PLAN_LAISSE` sans qu'AUCUN cas ne rougisse. Un seuil que rien ne
défend finit par être « nettoyé ».
```
 sabotage G · on retire `arcTotal − r`  → cas 6 : HÉRITÉ 523,3 vs TÉMOIN 19,0   KO
 sabotage H · on retire la LAISSE       → cas 7 : 7,5 → 297,3 px²                KO
```

## 2 · Joué au NAVIGATEUR — et le geste réel dit autre chose que le synthétique

`banc:coupe-biais` en entier : **11 OK · 1 KO** (le cas 1, borne de 1 % intacte).
Le nominal passe de 15,04 % à **15,13 %** (+2 px) — le prix du second terme sur
cette géométrie.

**LE GESTE RÉEL, nouvelle passe `BOUT ROND`** — lasso oblique à un rayon du bout
du trait, morceau plus court que la fenêtre. Il m'a fallu trois positions pour
l'atteindre (trop large ⇒ morceau long ; trop près du bout ⇒ la coupe retombe en
LONGITUDINAL et il n'y a plus de plan fourni du tout). A/B contre la fenêtre de
`92a4cb7` :

| | MANQUANT | DÉBORD |
|---|---|---|
| sans le terme (`92a4cb7`) | 18 px · 1,05 % | 181 px · **10,52 %** |
| avec le terme (livré) | 18 px · 1,05 % | 270 px · **15,70 %** |

⚠️ **CE N'EST PAS CE QUE J'ATTENDAIS, ET JE NE LE LISSE PAS.** Sur ce geste, la
seconde borne **ne sauve aucune encre** (le manque est identique) et **coûte 5,2
points de débord**. Le mécanisme est clair une fois mesuré : le morceau fait
26 px d'arc pour un rayon de 20, donc `arcTotal − r` vaut 6 — la fenêtre se
referme si tôt que le plan ne tranche plus le CROISSANT DU DÉBUT non plus. Sur un
morceau court et DROIT, le test `h < r` protégeait déjà le bout opposé tout seul ;
la seconde borne n'y ajoute rien et retire le trim de la coupure.

**L'échange, énoncé net** : la seconde borne échange **du débord sur un morceau
court pris au lasso** contre **de l'encre non détruite à la RECOUPE** (523,3 →
19,0 px² à r = 60). Je la garde parce que tu me l'as commandée et parce que
l'échange me paraît bon selon l'ordre de priorité du projet — le manque est de
l'encre DÉTRUITE (« un trait posé ne bouge jamais »), le débord est un défaut
d'un autre ordre, déjà à 15× sa borne et suivi par un autre chantier. **Mais
c'est un arbitrage, pas une amélioration nette, et il t'appartient.** Le retirer
est une ligne.

Le cas 10 assère donc le MANQUE (1,05 %, borne 4 %) et REPORTE le débord dans sa
mesure, avec l'échange écrit dans son commentaire.

## Bancs
```
 banc:plans-coupe    8 OK · 0 KO · 2 CP   ✓   (cas 6 recoupe + cas 7 retour loin, NEUFS)
 banc:coupe-biais   11 OK · 1 KO             (cas 1, borne de 1 % INTACTE ; cas 10 NEUF)
 banc:t3            11 OK · 0 KO   ✓
 banc:cout-lame     11 OK · 0 KO   ✓
 banc:gomme-ordre    5 OK · 0 KO   ✓
 banc:cout-lasso     6 OK · 0 KO — selectByLasso 68,2 ms (borne 100)
 npm run build       VERT
```

---

## PARTIE VI bis — L'HYPOTHÈSE DU BOUT D'EN FACE : elle prend les deux gains

**Issue 1 de tes trois.** L'arbitrage disparaît au lieu d'être tranché.

Mais elle se scinde en DEUX lectures, et une seule marche — la distinction n'est
pas cosmétique, c'est elle qui décide.

### Les trois colonnes demandées, plus une

`banc:plans-coupe` en synthétique (9 géométries) et le geste réel au navigateur :

| | recoupe r=60 (encre DÉTRUITE) | BOUT ROND réel (débord) | RETOUR LOIN |
|---|---|---|---|
| **sans** la seconde borne | **523,3** | 10,52 % | 7,5 |
| **avec**, inconditionnelle | 19,0 | **15,70 %** | 7,5 |
| **avec**, conditionnée au plan **FOURNI** d'en face | **523,3** | — | 7,5 |
| **avec**, conditionnée à un **PLAN** d'en face (retenu) | **19,0** | **10,52 %** | 7,5 |
| témoin de la recoupe | 19,0 | | |

### ⚠️ LA LECTURE « PLAN FOURNI » EST MESURÉE FAUSSE — et c'est instructif

Ton hypothèse disait « fourni ». Elle rend **523,3 px²**, c'est-à-dire aucune
protection : **à la recoupe, le bout d'en face est une coupure NEUVE, donc à plan
DEVINÉ.** Conditionner au fourni désarme la borne exactement là où elle sert.

Ton garde-fou disait la bonne chose (« lis « porte un PLAN », pas « n'est pas
rond » ») et ton hypothèse disait un cran de trop. C'est `cutEOn` / `cutSOn` —
« ce bout est une coupure » — et non `cutEFourni` / `cutSFourni`.

### Le mécanisme, une fois mesuré

Quand l'autre bout est un embout ROND, **`h < r` le protège déjà tout seul** : un
disque entier est devant le plan bien avant que l'arc ne l'atteigne. Il n'y a
rien à protéger, et raccourcir la fenêtre ne fait que perdre le trim de la
coupure — sur le morceau du geste réel, `arcTotal − r` valait **6 px**, donc le
plan ne tranchait plus le croissant du début non plus. D'où les 5,2 points.

Le garde-fou du bout PLAT est respecté par construction : `clipEnd` vient de
`capEnd === false`, donc le bout plat d'un surligneur porte un plan et reste
protégé. Et la symétrie est écrite : `clampS` se conditionne à `cutEOn`,
`clampE` à `cutSOn`.

### La fenêtre finale, et ses TROIS parties, chacune défendue par un cas

```ts
const bout = arcTotal - r
const clampS = cutSOn && arc < (cutSFourni ? (cutEOn ? Math.min(r * PLAN_LAISSE, bout) : r * PLAN_LAISSE) : r)
const clampE = cutEOn && arcTotal - arc < (cutEFourni ? (cutSOn ? Math.min(r * PLAN_LAISSE, bout) : r * PLAN_LAISSE) : r)
```
```
 sabotage I · on retire la SECONDE BORNE   → cas 6 : recoupe 523,3 vs témoin 19,0   KO
 sabotage J · on retire la CONDITION       → cas 8 : morceau court retire 0 px²      KO
 sabotage K · on retire la LAISSE          → cas 7 : retour loin 297,3 px²           KO
                                          (+ cas 8 KO : la borne seule est inconditionnelle)
```
Trois leviers, trois cas, aucun redondant. **Le cas 8 est neuf et il défend la
CONDITION** — sans lui, « simplifier » le `cutEOn ? … : …` passerait au vert.

### Ce qui reste au débit, et je ne le lisse pas
Le cas 1 nominal reste à **15,13 %** (contre 15,04 avant la tranche, +2 px) : le
ruban transverse a ses DEUX bouts coupés, donc la borne s'y applique
légitimement. C'est le seul reliquat du prix, et il vaut 0,09 point.

## Bancs, état final
```
 banc:plans-coupe    9 OK · 0 KO · 2 CP   ✓   (cas 6, 7, 8 NEUFS)
 banc:coupe-biais   11 OK · 1 KO             (cas 1, borne de 1 % INTACTE ; cas 10 NEUF)
 banc:t3 11/0 ✓ · banc:cout-lame 11/0 ✓ · banc:gomme-ordre 5/0 ✓
 banc:cout-lasso     6 OK · 0 KO — selectByLasso 68,3 ms (borne 100)
 npm run build       VERT
 git diff --stat     3 fichiers · +369 / −38
```

---
---

# PARTIE VII — LA PROSE RECALÉE SUR LE CODE EXPÉDIÉ (garde 5)

La garde a raison, et sa mesure est reproduite : mon en-tête donnait pour
« retenue » la ligne C (borne INCONDITIONNELLE), celle que mon propre diff
rejette trois paragraphes plus bas. Leçon n°104, prise sur moi.

## 1 · La table, refaite sur le code EXPÉDIÉ

```
  cas de `banc:plans-coupe`    | A = EXPÉDIÉ    | B = laisse | C = min
                               | (conditionnel) |   seule    | inconditionnel
  c1 ruban transverse   (gain) |    298,3       |   298,3    |   298,3
  c2 coude             (perte) |     15,8       |    15,8    |    15,8
  c5 demi-tour 1,5 r   (perte) |      2,5       |     2,5    |     0,0
  c6 recoupe r=60   (DÉTRUITE) |     19,0       | **523,3 ✗**|    19,0
  c7 retour loin       (perte) |      7,5       |     7,5    |     7,5
  c8 trim d'un court    (gain) |     15,8       |    15,8    | **0,0 ✗**
```
Chaque ligne porte sa POLARITÉ, parce que c'est son absence qui a produit la
faute suivante. **A et B sont identiques partout SAUF au cas 6** : la seconde
borne ne se justifie QUE par la recoupe, et le cas 8 la borne dans l'autre sens.

## 2 · ⚠️ ET UN SECOND DÉFAUT, PLUS GRAVE, TROUVÉ EN VÉRIFIANT LE PREMIER

En voulant écrire honnêtement « la marche reste ouverte à 209,5 px² », j'ai
ventilé ces 209,5 par bout (`effetParBout`, neuf). Résultat :

```
  près de la COUPURE (le croissant, VOULU)     |  15,8 px²  (8 %)
  près du BOUT ROND (l'embout, NON voulu)      | 193,8 px²  (92 %)
```

**Mon cas 8 assertait « le plan retire ≥ 100 px² » — il exigeait donc 92 % de
DÉFAUT pour passer au vert.** C'est la leçon n°109 d'un cran plus haut :
l'assertion ne portait pas sur une grandeur homogène, elle additionnait deux
effets de SIGNE OPPOSÉ et lisait la somme comme un gain. Un banc qui certifie le
défaut qu'il croit surveiller.

**Cas 8 réécrit** : il asserte la seule moitié qui soit un gain (le trim de la
coupure, ≥ 10 px², nul sous la borne inconditionnelle) et REPORTE l'autre sans
la borner — la borner reviendrait à figer un arbitrage dans un banc.

## 3 · La MARCHE, écrite comme OUVERTE, avec de quoi rouvrir la décision

Elle vaut **193,8 px²** (pas 209,5 : ce chiffre-là mélangeait les deux bouts) et
elle n'existe **que sur un morceau court ET COUDÉ**. La fermer coûtait 5,2 points
de débord et ne sauvait aucune encre sur le geste réel.

**Et j'ai trouvé POURQUOI les deux mesures divergent** — c'est ce qui manquait
pour qu'un lecteur puisse rouvrir la décision sans refaire la mesure : le morceau
du geste réel est presque DROIT, donc `h` croît comme l'arc et `h < r` protège
son embout tout seul ; le morceau synthétique est COUDÉ, donc `h` plafonne et
l'embout reste exposé. **Ce qu'il faudrait pour fermer la marche sans payer les
5,2 points, c'est une borne qui distingue ces deux régimes — ni l'arc ni `h`
seuls ne le font**, et rien de mesuré ne dit aujourd'hui laquelle. C'est écrit
dans le code.

## 4 · La passe d'audit, faite moi-même — 5 endroits, pas 1

| # | endroit | ce qui était faux |
|---|---|---|
| 1 | `PLAN_LAISSE`, table « LES DEUX TERMES » | ligne « (retenu) » = variante C, non expédiée |
| 2 | `PLAN_LAISSE`, « D'où la fenêtre effective `min(…)` » | formule INCONDITIONNELLE, non expédiée |
| 3 | `banc-plans-coupe` cas 7 | « le cas 5 … que `arcTotal − r` ferme » — faux : son bout opposé est ROND, donc la condition l'exclut ; c'est la LAISSE qui le ferme |
| 4 | `banc-coupe-biais` passe BOUT ROND | « rabote son embout rond, 209,5 px² » — vrai du synthétique COUDÉ, faux du geste réel presque DROIT |
| 5 | `banc-coupe-biais` cas 10 | « la seconde borne échange du débord ici » — plus vrai depuis la condition : le débord y est revenu à 10,52 % |

Plus le **cas 9** que tu signalais : son commentaire laissait croire qu'il prend
le défaut d'origine. Il ne le prend pas — l'état fautif était FAUX ET SYMÉTRIQUE,
donc un aller-retour ⌘Z/⌘⇧Z le rendait à l'identique et le cas passait au vert.
C'est écrit noir sur blanc maintenant, avec « **c'est le cas 8 qui prend le
défaut d'origine** » et ce que le 9 garde réellement (le rejeu d'historique).

## 5 · Chaque chiffre de la prose revérifié contre une exécution FRAÎCHE
```
 c1 298,25 · c2 15,75 · c5 2,5 · c6 5,8/5,8 et 19,0/19,0 · c7 7,5
 c8 près 15,75 / loin 193,75 · BOUT ROND débord 10,52 % · manque 1,05 %
 banc:plans-coupe 9 OK · 0 KO · 2 CP    banc:coupe-biais 11 OK · 1 KO
 npm run build VERT
```
Aucun code n'a changé dans cette passe **sauf le cas 8 du banc**, qui assertait
un défaut. `src/tessellate.ts` n'a reçu que du commentaire.

---
---

# PARTIE VIII — LA TRANCHE FUSIONNÉE, TERMINÉE (implémenteur n°2)

Reprise après l'arrêt en vol du précédent. **L'arbre n'a pas été écrasé** : j'ai
lu son état, mesuré ce qu'il valait, et continué dessus. Serveur : port **5185**
(le 5186 n'a servi qu'à un worktree HEAD jetable, retiré depuis).

**Point de départ, empreinte** : `src/tessellate.ts` = `77b4e85c`, banc
plans-coupe `54b8b36f`, banc coupe-biais `80a4f071`. La fenêtre à trois termes et
le rabattement des quads y étaient DÉJÀ écrits ; ce qui manquait est ci-dessous.

## 1 · Ce que j'ai changé (et rien d'autre)

| fichier | nature |
|---|---|
| `src/tessellate.ts` | 1 correctif de CHEMIN CHAUD + prose recalée |
| `bancs/banc-plans-coupe.mjs` | cas 12 et 13 NEUFS + prose |
| `bancs/banc-coupe-biais.mjs` | prose du cas 10 seule |

### (a) CHEMIN CHAUD — une allocation par quad, retirée
`derriere` était une **closure créée à chaque sub-point de chaque trait**, donc
~900 allocations par frame sur le TRAIT EN COURS (le bloc de quad est traversé
par tous les traits, pas seulement les morceaux coupés). Le prédicat est
désormais écrit en toutes lettres aux deux endroits, sous `cutSOn`/`cutEOn` :
zéro allocation, court-circuit avant la première multiplication.
Coût mesuré, tessellation complète d'un trait de 900 points, séries
ENTRELACÉES : **0,0877 ms (arbre) contre 0,0864 ms (`92a4cb7`)** — plages qui se
chevauchent ([0,0858…0,0878] vs [0,0862…0,0865]), donc sous le bruit, pour un
budget de frame de 8,33 ms.

### (b) La PHRASE du chemin chaud (constat §7 de la garde n°5)
`const bout` a disparu, mais le défaut s'était **redéposé sur `fenS`/`fenE`** :
deux affectations hissées au-dessus des clamps, sous un commentaire qui disait
« évaluées SOUS le court-circuit ». Corrigé — le commentaire dit maintenant
exactement ce qui est hissé (deux affectations), ce qui est court-circuité (leur
CONTENU), et porte son chiffre avec **la version dont il parle**.

### (c) PROSE : quatre variantes MORTES retirées
`src/tessellate.ts` décrivait encore, en formules et en tables, la règle
CONDITIONNÉE que ce diff ne contient plus (« ═══ LA SECONDE BORNE ═══ » avec son
`cutEOn ? …`, la section « LE DISCRIMINANT », la table « ← retenu » de la
recoupe, et le paragraphe « DÉGRADATION ASSUMÉE ET BORNÉE » qui décrivait une
fenêtre qui ne s'ouvre jamais — le plancher l'a précisément supprimée).
Idem `banc-plans-coupe` cas 7 (« elle est CONDITIONNÉE ») et `banc-coupe-biais`
cas 10 (table à trois lignes dont la ligne « expédié » est morte).
Le § SURLIGNEUR est réécrit sur MESURE (ci-dessous) et non sur déduction.

### (d) Deux cas de banc NEUFS, chacun tombé sous sabotage

**cas 12 — la brosse ÉPAISSE coupée par une bande ÉTROITE** (le point parqué §4
de la garde). Témoin des DEUX côtés : le trim doit valoir celui de la règle B
(« la laisse seule ») à 2 % près, en plus comme en moins — aucun nombre rond.
Le pas est PROPORTIONNEL au rayon (`0,415 r`), sans quoi le cas sort du régime
(`arc/r` 2,4 au lieu de 1,9) et ne discrimine plus rien.
```
  arbre     r 90/b30 (arc/r 1,91) 15 972 = témoin  ·  r 90/b35 15 411 = témoin
            r 60/b30 (arc/r 2,00)  5 954 = témoin  ·  r 60/b35  5 572 = témoin   OK
  sabotage « règle CONDITIONNÉE »   6 (−100 %) · 9 (−99,9 %) · 3 548 (−40,4 %) · 3 166 (−43,2 %)   KO
  sabotage « laisse retirée »       5 · 4 · 0 · 0 (−100 %)                                          KO
```

**cas 13 — l'encre TRANSLUCIDE ignore les plans**, au sommet près, et l'OPAQUE
non. Écrit SANS référence de version (donc il ne périme pas) et sur les SOMMETS.
Sabotage `clipStart = cutStart` (netCut retiré) → **KO**.

## 2 · LE LISERÉ DU SURLIGNEUR — mesuré, pas supposé

Deux instruments, tous deux sur le code de production transpilé, arbre contre
`92a4cb7` :

**(i) au bit** (`p8-neutralite.mjs`) — sommets et indices comparés octet par
octet :
```
 trait ORDINAIRE  900 pts serpent · 900 sans netCut · 200 pts r=60 · 3 pts · 1 pt   IDENTIQUE
 SURLIGNEUR translucide (r 20 ET r 90) — libre, coupé début, coupé fin,
   coupé aux DEUX bouts, coupé + plans FOURNIS obliques                            IDENTIQUE (10/10)
 embout PLAT opaque — vraie extrémité, coupé plan DEVINÉ                           IDENTIQUE
 embout PLAT opaque — coupé plan FOURNI                                            DIFFÈRE (attendu)
```

**(ii) au PIXEL** (`p8-lisere.mjs`, grille ×2, oracle = réunion des morceaux
contre le PARENT, coupe transverse à 81°) :
```
  r   encre            parent      MANQUE (le liseré)   SURPLUS    pixels changés
  90  TRANSLUCIDE   114 923 px²    19,0 → 19,0          0 → 0      0,0 / 157 040
  90  OPAQUE        114 923 px²    20,0 → 18,8          0 → 0      7 902 / 138 514
  60  TRANSLUCIDE    70 941 px²    22,8 → 22,8          0 → 0      0,0 /  89 126
  60  OPAQUE         70 941 px²    22,0 → 21,3          0 → 0      3 312 /  81 412
  20  TRANSLUCIDE    21 119 px²    14,8 → 14,8          0 → 0      0,0 /  22 870
  20  OPAQUE         21 119 px²    10,0 →  8,3          0 → 0        407 /  22 066
```
**Zéro pixel changé sur le translucide, aux trois rayons.** Et sur l'opaque le
liseré ne s'ouvre pas : il DIMINUE (20,0 → 18,8 ; 22,0 → 21,3 ; 10,0 → 8,3).
Le cas 13 garde ce résultat dans le temps.

## 3 · LES DEUX POINTS PARQUÉS QUE LES QUADS RÉVEILLENT

### §4 — ruban transverse ÉTROIT sur brosse ÉPAISSE : **FERMÉ**
Rejoué avec **l'instrument de la garde elle-même** (`g5/bancs/probe10.mjs`, S=4,
pas `0,415 r`), pas avec le mien — donc reproductible contre son rapport :
```
  géométrie          | garde (règle CONDITIONNÉE, | HEAD 92a4cb7  | règle CONDITIONNÉE | L'ARBRE
                     |  quads NON rabattus)       | (laisse seule)| + quads rabattus   | (3 termes + quads)
  r 90 / bande 35    |            7,5 px²         |   7 610,6     |        7,6         |  15 339,8
  r 90 / bande 30    |            5,8 px²         |   7 797,1     |        5,9         |  15 929,1
  r 60 / bande 35    |        1 802 (−38 %)       |   2 928,8     |    3 164,3         |   5 543,4
  r 60 / bande 30    |        2 028 (−36 %)       |   3 162,6     |    3 547,7         |   5 926,9
```
Trois choses que cette table dit et qu'il faut lire séparément :
1. **la garde est reproduite exactement** (7,6 et 5,9 contre ses 7,5 et 5,8) — la
   règle conditionnée rend le plan INERTE, quads rabattus ou non ;
2. **le résiduel « r=60 / bande 30-40, 36-42 % encore perdus » n'existe plus** :
   l'arbre est à 5 543 / 5 927 contre 2 929 / 3 163 pour la laisse seule ;
3. **l'arbre dépasse du double la référence d'avant** — la moitié vient du
   plancher + rayon d'en face, l'autre du rabattement des quads.

### Le bout PLAT OPAQUE : **RAS**
Remplissage (`main.ts:11328`) et brosse « Rectangulaire » (`brushstudio.ts:1583`),
r 20 et 60, coupe transverse, oracle réunion-vs-parent au pixel :
```
  r 20 · 3 morceaux · parent  9 560 px² · MANQUE 25,0 → 24,3 · SURPLUS 0 → 0 · 368 px² changés
  r 60 · 3 morceaux · parent 38 280 px² · MANQUE 15,5 → 15,5 · SURPLUS 0 → 0 · 3 656 px² changés
```
Et au bit : une VRAIE extrémité plate est **identique** (elle n'a pas de plan,
donc rien ne la clippe) ; seule une extrémité COUPÉE à plan FOURNI change, ce qui
est l'objet même de la tranche.

## 4 · LA TABLE A/B/C, REFAITE SUR LE BUILD FINAL

Quatre modules, tous transpilés du source, les trois derniers ne différant QUE
par les deux lignes `fenS`/`fenE` (donc quads rabattus dans les trois) :
```
                                     polarité      HEAD 92a4cb7        A = arbre     B = laisse       C = min
                                                (laisse, sans quads)                     seule    SANS plancher
 c1  ruban transverse · RETIRÉ        ↑ GAIN            298,3            465,0          465,0          465,0
 c2  équerre · MANQUE réunion         ↓ PERTE            19,5              8,5            8,5            8,5
 c5  demi-tour 1,5 r · RETIRÉ         ↓ PERTE             2,5              0,0            4,0            0,0
 c6  recoupe r=60 · MANQUE (témoin)   ↓ DÉTRUITE  523,3 (19,0)     18,0 (25,5)  1 116,8 (25,5)   21,0 (25,5)
 c6  recoupe r=60 · SURPLUS (témoin)  ↓ EN TROP   2 156 (4 724)   5 285 (6 257)  2 717 (6 257)  6 257 (6 257)
 c7  retour loin · RETIRÉ             ↓ PERTE             7,5              7,5            7,5            7,5
 c8  court aux 2 bouts · AU-DELÀ      ↓ EN TROP           0,0              0,0            0,0       11 061,0
 c11 crochet r=20 · % embout perdu    ↓ PERTE           1,0 %            1,7 %          1,7 %       −20,1 %
 c11 crochet r=60 · % embout perdu    ↓ PERTE           0,3 %            0,6 %          0,6 %       −22,9 %
```
⚠️ **LA STRUCTURE ANNONCÉE EST FAUSSE D'UNE LIGNE, ET JE NE LA LISSE PAS.** On
attendait « A et B identiques partout sauf au cas 6 » : sur le build final, **A
et B diffèrent aussi au cas 5** (0,0 contre 4,0) — le demi-tour bouclé à 1,5 r a
son bout d'en face à un rayon, donc la borne l'atteint aussi. La lecture juste
est : *A domine B et C sur les neuf lignes, strictement sur c5, c6 et c8*.
⚠️ Le −20 % de la colonne C au cas 11 **n'est pas un gain** : la fenêtre y est si
courte que le plan FOURNI retire MOINS que le plan DEVINÉ de référence. C'est la
signature d'un plan inerte, pas d'un embout mieux gardé.

## 5 · LES CHIFFRES DE SORTIE

### Le cas 1 de `banc:coupe-biais` — LE chiffre que Reda attend
```
  92a4cb7 (HEAD, mesuré aujourd'hui sur un worktree propre) : 363 px = 15,13 %
  L'ARBRE                                                   : 257 px = 10,71 %
```
La borne de 1 % n'a **pas** été touchée : le cas reste KO, le banc reste rouge.
Témoin longitudinal (cas 3) : **0 px en trop, 0 px manquant**, inchangé.
Manque (cas 2) : **2,13 %**, identique à HEAD.

### ⚠️ CE QUI SE PAIE, ET QUI EST UN ARBITRAGE POUR REDA
`banc:coupe-biais` **cas 10** (morceau COURT pris au BOUT ROND) : le manque
asserté ne bouge pas (**1,05 %**, borne 4 %), mais le DÉBORD reporté monte de
**10,52 % (laisse seule) à 16,1 %**. Mécanisme exact : sur ce morceau de 26 px
d'arc pour un rayon de 20, le bout d'en face est un DISQUE, donc
`arcTotal − r = 6`, la borne mord et le PLANCHER la remonte à `r` — fenêtre 20 au
lieu de 28, le plan tranche moins près de la coupure. C'est l'échange que la
garde n°5 a demandé en connaissance de cause (sans le plancher, le crochet
terminal perd 22,6 % de son embout). **Il se retire en une ligne.**

### Neutralité AU BIT d'un trait ordinaire
Sommets ET indices identiques à `92a4cb7` sur 5 géométries (900 points serpent
avec et sans `netCut`, 200 points r=60, 3 points, 1 point). Je n'ai **pas** joué
les trois modes de rendu : ce diff ne touche pas `layers.ts` ni `chunkfield.ts`,
et l'identité porte sur la géométrie ELLE-MÊME, en amont du compositeur.

### Tous les bancs
```
 npm run build        VERT (tsc sans erreur, ✓ built in 2,24 s)
 banc:plans-coupe     14 OK · 0 KO · 2 CP jouées      ✓   (cas 12 et 13 NEUFS)
 banc:coupe-biais     11 OK · 1 KO                        (cas 1, borne 1 % INTACTE)
 banc:t3              11 OK · 0 KO · 3 CP              ✓
 banc:cout-lame       11 OK · 0 KO · 2 CP              ✓
 banc:gomme-ordre      5 OK · 0 KO · 1 CP              ✓
 banc:cout-lasso       6 OK · 0 KO · 2 CP              ✓
```
`banc:cout-lasso`, trois passes arbre et deux passes HEAD sur un worktree propre,
même machine, même heure :
```
  selectByLasso (borne 100 ms)  HEAD 99,0 · 99,7   |  ARBRE 91,4 · 91,3 · 93,2
  plus longue tâche (borne 120) HEAD 112 · 108     |  ARBRE 100 · 98 · 101
```
La tranche est **plus rapide de ~7 ms**, pas plus lente. La marge à la borne
reste mince (7-9 ms) mais elle l'était déjà avant.

## 6 · AUTO-CHECKLIST §2 — pour MES lignes

1. **Unités (n°50).** Mes lignes exécutables sont le prédicat `derriere` inliné :
   quatre produits scalaires entre des points de quad (`l1x…r2y`, px de DESSIN,
   repère local du morceau) et un plan (`cutSpx/cutSnx`, écrits dans ce même
   repère par le bloc `clipStart`). Aucune conversion, aucune comparaison neuve :
   c'est mot pour mot l'expression qui vivait dans la closure. Le seuil `< 0`
   compare une distance signée à zéro — sans dimension.
2. **État transitoire (n°49).** Aucun drapeau ajouté. Les seuls états sont
   `cutSOn`/`cutEOn`/`cutSFourni`/`cutEFourni`, module-level, remis à `false` au
   début de CHAQUE `tessellateStroke` (lignes 1251-1254) — donc jamais portés
   d'un trait à l'autre. Rien dans `refreshVisible` (deux branches),
   `processMountQueue`, la purge de `mounted`, `compose`, les tuiles ou les
   vignettes ne voit quoi que ce soit de neuf.
3. **TDZ (n°11).** Sans objet : `main.ts` n'est pas touché — ni `clearSelection`,
   ni un callback de `tools.install`. Rien n'est ajouté au niveau module.
4. **Boucle de fond (n°33/50).** Sans objet : aucun appel neuf à `append`,
   `remove`, `markDirty` ni à `chunkfield.ts`. Mon diff ne change AUCUNE
   géométrie (il produit les mêmes sommets par un chemin sans allocation) : le
   cas 4 de `banc:coupe-biais` (aller-retour de zoom = recuisson LOD) rend
   10,71 → 10,71 %, écart 0.
5. **Fondu et geste (n°47/41).** Sans objet : rien de ce diff ne touche un
   `fade`, un `performance.now`, ni un montage de mesh.
6. **Vérité document vs rendu (n°48/43).** Les deux cas neufs prouvent sur la
   GÉOMÉTRIE rendue par `tessellateStroke` (cas 13) ou sur des pixels rastérisés
   d'elle (cas 12), jamais sur un chunk ou un cache ; le cas 12 asserte contre un
   TÉMOIN qui suit la géométrie, pas contre un nombre rond ; le cas 13 n'a même
   pas de seuil (égalité exacte). La borne de 1 % du cas 1 n'a pas été touchée.

## 7 · CE QUE JE PARQUE, AVEC SON CHIFFRE

1. **Le débord du cas 10 : 10,52 % → 16,1 %** (§5). Arbitrage de Reda, pas un
   bug ; il s'annule en retirant `Math.max(r, …)`, au prix du crochet terminal.
2. **Le cas 1 reste à 10,71 % pour une borne de 1 %.** Ce qui reste n'est plus le
   plan ni les quads : c'est l'approximation du RUBAN lui-même
   (`rubansDepuisSections` échantillonne la frontière) — non traité ici.
3. **La borne du cas 6 de `banc:coupe-biais` a été ÉLARGIE de 2 à 4 %** par mon
   prédécesseur, avec trois mesures à l'appui (géométrie congruente à 0,00 %,
   défaut visé à −14,5 %) mais un résidu navigateur qui monte de −1,44 % à
   −2,30 % sans mécanisme établi. **Je ne l'ai pas touchée** et je la signale à la
   garde : élargir une borne reste le geste à relire deux fois.
4. **`QUAD_LAISSE = 1,4` n'a ni seconde borne ni plancher**, contrairement à
   `PLAN_LAISSE`. Aucun cas ne défend sa VALEUR (le cas 9 défend son existence).
   Non traité : ce serait un second sujet.
5. **`TEMOIN_MARGE = 20 px²` du cas 6** contre un témoin qui vaut 25,5 : un
   hérité qui détruirait près du double du témoin passerait encore. Constat de la
   garde, toujours ouvert.
6. **Le défaut du COIN de lasso polygonal** (un seul plan par bout) : intact,
   jamais mesuré en pixels.
7. **Je n'ai joué AUCUN banc visuel.** Rien ici ne dit que le ressenti est bon.

## 8 · CE QUE JE N'AI PAS FAIT
- **Aucun `git commit`, aucun merge.** 4 fichiers modifiés, rien d'indexé.
- Patches figés : `tranche-fusionnee.patch` (blob `7a45fb77`) et
  `tranche-fusionnee-bancs.patch` (blob `50bb01bc`), tous deux vérifiés
  `git apply --check --reverse` sur l'arbre.
- Blobs des fichiers touchés : `src/tessellate.ts` **62057a94** ·
  `bancs/banc-plans-coupe.mjs` **175d3d8b** · `bancs/banc-coupe-biais.mjs`
  **d5b24dfe** · `docs/gate-manuel-constats.md` **4b8cb4cf** (non touché par moi).
- Worktrees jetables `p8wt` / `p8head` retirés ; serveur 5185 encore debout.

---
---

# PARTIE IX — LES BLOQUANTS DES CINQ GARDES, FERMÉS (implémenteur n°3)

Reprise sur l'arbre réel, branche `vague10-theme`, `HEAD = 1a979f4`. Serveur de
mesure : **5185** (celui laissé debout ; 5187 et 5188 ouverts pour les témoins,
refermés depuis). **Aucun commit, aucun merge, rien d'indexé.**

Point de départ (blobs) : `src/tessellate.ts` `62057a94` · `banc-plans-coupe.mjs`
`175d3d8b` · `banc-coupe-biais.mjs` `d5b24dfe` · `gate-manuel-constats.md`
`4b8cb4cf`.

## 0 · Ce que ce diff est — et n'est pas

`src/tessellate.ts` **ne reçoit QUE du commentaire** : le code non-commentaire est
IDENTIQUE ligne à ligne à celui d'avant ma passe (vérifié en filtrant les lignes
de commentaire des deux versions : `diff` vide). Les seuls changements
exécutables sont dans les deux bancs : la borne de rotation revenue à 2, son
assertion re-fondée sur le témoin, l'assertion du cas 11 passée en valeur
absolue, et un cas 14 neuf.

## 1 · Les treize bloquants, un par un, chacun VÉRIFIÉ avant d'être corrigé

**(1) `tessellate.ts:1605` — « FENÊTRE DU QUAD, plus SERRÉE que celle du
disque »** (4 gardes : fenetre, quads, prose, chemin-chaud). **CONFIRMÉ FAUX** au
code : la fenêtre du quad est `arc < r · QUAD_LAISSE` avec `QUAD_LAISSE = 1.4`
(l. 890), sans plancher ni borne du bout d'en face, quand celle du disque vaut
`max(r, min(1,4 r, arcTotal − r_opposé))` en plan fourni et exactement `r` en plan
DEVINÉ (l. 1391-1392). Jamais plus serrée ; 40 % plus large en plan deviné.
Et ce n'est pas que de la rédaction — MESURÉ ici, balayage 3 rayons × 6
courbures, arc de 2 r, plan DEVINÉ, `T` contre `TQ` (`QUAD_LAISSE = 0`),
rastérisation ×4 :
```
  r    Rc/r   arrière px²   avant px²        r    Rc/r   arrière   avant
  20   0,25      9,56         0,00           60   0,25    41,38     0,00
  20   0,30      3,38         0,00           60   0,30     9,38     0,00
  20   0,35      2,94         0,00           60   0,35     5,31     0,00
  20   ≥0,50     0,00         0,00           90   0,25    79,94     0,00
                                             90   0,30    11,31     0,00
                                             90   0,35     6,94     0,00
                                             90   ≥0,50    0,00     0,00
```
Le rabattement du quad mord donc là où le disque ne mord plus, **tout derrière le
plan, 0,00 px² en avant (aucun liseré)**. Commentaire réécrit : fenêtre à part,
laisse SEULE, plus large en plan deviné, avec ces chiffres et la version dont ils
parlent, plus la mention que l'aligner sur `fenS`/`fenE` reste possible et n'a pas
été fait (second sujet). **Cas de banc neuf : `banc:plans-coupe` cas 14.**

**(2) `tessellate.ts:960-962` — « la BORNE … défendue par les cas 2 et 6 », puis
« retirer l'un fait rougir son cas, et aucun autre ».** **CONFIRMÉ FAUX**, trois
sabotages joués moi-même (un terme retiré à la fois, le banc étant patché en même
temps puisqu'il asserte les lignes exactes de la règle A) :
```
  plancher retiré → cas 8 SEUL      11 061 px² au-delà des plans (borne 500)
  laisse retirée  → cas 2 ET cas 7  MANQUE 156 px² (borne 50) · RETIRÉ 297,25 px² (borne 50)
  borne retirée   → cas 6 SEUL      MANQUE 77,5 contre TÉMOIN 6,0 à r = 20
                                    (cas 2 reste VERT à 8,5 px² · cas 5 à 4,0 px²)
```
Corrigé en « laisse : cas 2 et 7 · borne : cas 6 seul · plancher : cas 8 seul »,
avec la mention explicite que ce n'est PAS « un cas chacun ».

**(3) `tessellate.ts:1342` — « `PLAN_LAISSE`, où le chiffre 2 est mesuré ».**
CONFIRMÉ (`const PLAN_LAISSE = 1.4`, l. 1060). Corrigé en 1,4, et **la phrase du
plateau a été re-logée** au bloc de `PLAN_LAISSE` (§ « POURQUOI 1,4, ET PAS UN
CHIFFRE ROND »), y compris l'aveu « j'avais d'abord posé 2, au milieu d'un
plateau… un plateau observé sur un axe n'est pas un plateau » — sans recopier la
table de valeurs (leçon n°116).

**(4) `tessellate.ts:1345-1346` — renvoi vers « LES QUADS NE SONT JAMAIS
RABATTUS ».** CONFIRMÉ : le même diff a remplacé ce titre (l. 1552). Le renvoi
pointe désormais le titre courant et dit qu'il a remplacé l'invariant inverse.

**(5) `banc-coupe-biais.mjs:192` — `ROT_MAX` élargi 2 → 4** (gardes quads et
bancs). CONFIRMÉ et REPRODUIT chez moi, MÊME fichier de banc contre TROIS
serveurs :
```
  1a979f4 (HEAD, port 5187)                2 712 → 2 673 px = −1,44 %
  l'arbre avec QUAD_LAISSE = 0 (port 5188) 2 712 → 2 673 px = −1,44 %  (au pixel)
  l'arbre (port 5185)                      2 606 → 2 546 px = −2,30 %
```
Perte absolue 39 → 60 px (+54 %). L'isolation désigne le rabattement des quads,
et rien d'autre. **La borne est revenue à 2 et le cas 6 est ROUGE** : c'est
l'information, pas un accident. Le même isolement montre l'autre face : le cas 1
vaut 15,13 % à HEAD, 15,13 % **au pixel** avec `QUAD_LAISSE = 0`, et 10,71 % avec
l'arbre — le rabattement des quads paie et coûte au même endroit.

**(6) `banc-coupe-biais.mjs:740-748` — le témoin n'était que dans un `j.note`.**
CONFIRMÉ. L'assertion est désormais `|rotPct − rotTemPct| ≤ ROT_MAX`, avec une
garde de prémisse (témoin d'aire non nulle ET `transverse === false`, sinon sa
géométrie dépendrait d'un plan fourni). La ligne imprimée porte les deux valeurs,
l'écart, et les deux références (HEAD `1a979f4`, variante `QUAD_LAISSE = 0`).

**(7) `banc-plans-coupe.mjs` cas 8 — trois chiffres faux dont un IMPRIMÉ.**
CONFIRMÉ : valeur saine **0 px²** (le cas l'imprime), sans plancher aux deux bouts
**11 061 px²**. Le « 180 → 10 702, ×59 » et le « 2,7× à la valeur saine » sont
retirés ; la ligne imprimée dit maintenant « 11 061 px² sans le plancher, sabotage
joué sur cette version ». Et la faiblesse de la borne est écrite au lieu d'être
maquillée : 500 px² = 22× de marge au défaut mais **~9 % d'un seul bulbe**
(5 530 px² par bout) — point OUVERT, non resserré ici (le resserrer sans balayer
d'autres régimes serait un réglage sur le résidu du jour).

**(8) `banc-plans-coupe.mjs` cas 11 — inerte, et commentaire faux.** CONFIRMÉ :
`arcTotal = 0,785 r < r`, donc le PLANCHER ouvre déjà la fenêtre en entier et
toutes les variantes rendent la même chose. Sabotages joués : laisse retirée
1,7 % / 0,6 % · borne retirée 1,7 % / 0,6 % · **règle CONDITIONNÉE à rayon
LOCAL** (celle à qui l'on attribuait les 22,6 %) 1,7 % / 0,6 % — les valeurs
saines. Seul le retrait du PLANCHER le bouge, et dans la polarité OPPOSÉE
(−20,1 % à r = 20, −22,9 % à r = 60 : le plan devient inerte et l'embout GAGNE de
l'encre), ce que `perte < 5` laissait passer. **Assertion passée en valeur absolue
dans les deux sens** ; le cas rougit désormais sous le sabotage « plancher
retiré » (mesuré : 1 230/1 024 = −20,1 % et 11 254/9 160 = −22,9 %). Prose
refaite : le sain est 1,7 %/0,6 % (et non « 0,3-0,8 % »), et 22,6 % de 9 160 font
2 070 px², pas 2 538 — chiffre hérité, non retrouvé, dit comme tel.

**(9) `banc-plans-coupe.mjs:705-706` — « la borne … défendue par les cas 5 et
6 ».** CONFIRMÉ FAUX (le cas 5 passe de 0 à 4,0 px² pour une borne de 50 : vert).
Corrigé, avec la liste mesurée et la mention que deux commentaires du même
chantier se contredisaient.

**(10) `banc-plans-coupe.mjs:858-861` — « la devinette clippe les quads elle
aussi ».** CONFIRMÉ FAUX sur la géométrie du cas 10, empreintes sommets+indices
mesurées ici : **plan DEVINÉ `T` 2900/7800 = `TQ` 2900/7800, identiques au bit**
(la devinette dérive sa normale du premier segment, θ = 0, aucun quad ne bascule)
· **plan FOURNI `T` 2926/7875 contre `TQ` 2925/7872**. La conclusion (référence =
`TQ`) tient, la raison est corrigée : comparer « deviné » à « fourni »
mélangerait deux causes en un seul delta. Renvoi ajouté au cas 14, qui montre où
la devinette CLIPPE vraiment des quads.

**(11) `banc-coupe-biais.mjs:38` — « les QUADS, que le tessellateur ne rabat
jamais » + « de 22,7 % à 15,0 % ».** CONFIRMÉ périmé. Réécrit : l'invariant est
tombé dans CETTE tranche, le titre courant est cité, et les deux chiffres du jour
sont donnés avec leur version (15,13 % à `1a979f4`, 10,71 % avec la tranche, et
15,13 % au pixel avec `QUAD_LAISSE = 0`).

**(12-13)** Les deux constats de la garde chemin-chaud et de la garde fenetre sur
`:1605` sont le même défaut que (1), fermés par la même réécriture. Le fichier
qu'ils citent (`g-chemin/src/tessellate.ts`) est la COPIE de travail de la garde ;
la correction est portée dans l'arbre réel.

**Hors liste, mais même mensonge, dans un texte que CETTE tranche ajoute** :
`docs/gate-manuel-constats.md` § RÉSERVES PARQUÉES portait « 22,6 %, 2 538 px² »
et « 180 → 10 702 px², ×59 ». Les deux points sont annotés avec la mesure et le
statut « hérité, non reproduit ». Je n'ai pas touché aux lignes 1706-1720 du même
fichier : elles sont COMMITTÉES et sont le procès-verbal d'une garde antérieure.

## 2 · Les cas de banc qui rougissent sans le correctif

| bloquant fermé | cas | rougit sous |
|---|---|---|
| fenêtre du quad (1) | **cas 14 NEUF** | fenêtre du quad alignée sur `fenS`/`fenE` → « PRÉMISSE FAUSSE — aucun quad rabattu sur tout le balayage » (mesuré) ; et tout liseré (assertion `avant === 0`) |
| cas 11 inerte (8) | cas 11 | plancher retiré → −20,1 % / −22,9 % (avant : VERT sous ce sabotage) |
| ROT_MAX (5) (6) | cas 6 | l'écart au témoin vaut 2,30 pt pour une borne de 2 : **KO** aujourd'hui |
| attribution (2) (9) | cas 2/6/7/8 | les trois sabotages de terme ci-dessus |

Les autres bloquants sont des phrases : ils n'ont pas de cas qui rougisse, ils ont
une MESURE qui les contredit — elle est donnée ci-dessus avec son chiffre.

## 3 · BANCS, état final

```
 npm run build         VERT (tsc sans erreur, ✓ built in 2,13 s)
 banc:plans-coupe      15 OK · 0 KO · 2 CP jouées      ✓   (cas 14 NEUF)
 banc:coupe-biais      10 OK · 2 KO · 1 CP jouée           (cas 1 = 10,71 % pour
                       une borne de 1 % ; cas 6 = écart 2,30 pt pour une borne de 2)
 banc:t3               11 OK · 0 KO · 3 CP              ✓
 banc:cout-lame        11 OK · 0 KO · 2 CP              ✓
 banc:gomme-ordre       5 OK · 0 KO · 1 CP              ✓
 banc:cout-lasso        6 OK · 0 KO · 2 CP              ✓
```
`banc:coupe-biais` passe donc de 1 KO à **2 KO** : le second est le rouge que
l'élargissement de borne cachait. Rien d'autre n'a bougé (cas 1 10,71 %, cas 2
2,13 %, cas 3 0/0, cas 4 et 5 écart 0, cas 10 manque 1,05 %).

## 4 · AUTO-CHECKLIST §2 — pour MES lignes

1. **Unités (n°50).** Mes seules lignes numériques sont dans les bancs.
   `Math.abs(rotPct − rotTemPct)` compare deux POURCENTAGES d'aire relevés par le
   même instrument, sur le même compteur de pixels pleins, à la même échelle
   d'export (×1, caméra au repos, vérifié en prémisse) — même unité, même
   référentiel. `Math.abs(c.perte)` : un pourcentage contre un pourcentage. Cas 14 :
   des px² de dessin contre 0, et la ventilation devant/derrière se fait sur le plan
   DEVINÉ répliqué depuis le code (normale = premier segment BRUT normalisé, point
   reculé de `eps` = 0,7 px de dessin puisque `detail` = `radiusScale` = 1) — pas
   sur une droite supposée verticale, qui aurait été fausse dès que la courbure
   incline le premier segment.
2. **État transitoire (n°49).** Aucun drapeau ajouté, dans `src/` comme dans les
   bancs. `src/tessellate.ts` ne reçoit aucune ligne exécutable : rien à monter,
   démonter ni cuire, donc `refreshVisible` (deux branches), `processMountQueue`,
   la purge de `mounted`, `compose`, les tuiles et les vignettes ne voient rien.
3. **TDZ (n°11).** Sans objet : `main.ts` n'est pas touché. Dans les bancs, `gRot`
   et `gDev` sont déclarés au-dessus de leur `j.cas`, et `rotTemPct` /
   `rotTemoin` sont définis 30 lignes plus haut (fichier exécuté de haut en bas).
4. **Boucle de fond (n°33/50).** Sans objet : aucun `append`, `remove`,
   `markDirty`, aucun appel à `chunkfield.ts` ; et la géométrie produite est
   inchangée au caractère près (code non-commentaire identique). Le cas 4 du banc
   biais (aller-retour de zoom = recuisson LOD) rend 10,71 → 10,71 %, écart 0.
5. **Fondu et geste (n°47/41).** Sans objet : rien ici ne touche un `fade`, un
   `performance.now` ni un montage de mesh.
6. **Vérité document vs rendu (n°48/43).** Le cas 14 prouve sur la GÉOMÉTRIE
   rendue par `tessellateStroke` rastérisée, jamais sur un chunk ou un cache ; son
   assertion a un ZÉRO naturel (aucune encre en avant d'un plan) et sa prémisse
   est gardée. Le cas 11 asserte contre le MÊME morceau à plan deviné, pas contre
   un nombre choisi. Le cas 6 asserte contre un TÉMOIN mesuré au même geste.

## 5 · CE QUE JE PARQUE, AVEC SON CHIFFRE

1. **Le cas 6 est ROUGE à 2,30 pt pour une borne de 2** — 60 px détruits sur
   2 606 par un quart de tour, contre 39 à HEAD. Mécanisme non établi (le chemin
   de re-pose `applyXformToStroke`) ; la géométrie hors navigateur est congruente
   à 0,00 %. **Arbitrage de Reda** : ou l'on accepte (invisible au geste,
   probablement), ou le rabattement des quads se retire d'une ligne — et l'on
   rend alors les 10,71 % du cas 1 aux 15,13 % de HEAD.
2. **`QUAD_LAISSE = 1,4` n'a toujours ni plancher ni borne.** Ma correction DIT
   la fenêtre au lieu de la changer. L'aligner sur `fenS`/`fenE` est mesuré
   faisable (le cas 14 tombe alors en prémisse fausse, et le cas 10 passe de
   6,25 à 0 px² retirés en arrière) : c'est un second sujet, pas ce diff.
3. **La borne de 500 px² du cas 8 vaut ~9 % d'un seul bulbe** (5 530 px² par
   bout) : un défaut qui ne rendrait qu'un dixième de bulbe passerait.
4. **Le « 22,6 %, 2 538 px² » n'a pas de géométrie connue.** Il est écrit partout
   comme hérité désormais, mais personne n'a su le rejouer aujourd'hui.
5. **`docs/tests-vague6.md:1880` et `docs/gate-manuel-constats.md:1530/1596/1720`
   parlent encore des quads « jamais rabattus »** — lignes COMMITTÉES, hors de ce
   diff. À traiter dans le commit qui écrira la leçon.
6. **Aucun banc VISUEL joué.** Rien ici ne dit que le ressenti est bon.

## 6 · CE QUE JE N'AI PAS FAIT
- **Aucun `git commit`, aucun `git add`, aucun merge.** 4 fichiers modifiés.
- Patchs refigés et vérifiés `git apply --check --reverse` :
  `tranche-fusionnee.patch` (src, blob `1ca0d364`) ·
  `tranche-fusionnee-bancs.patch` (blob `f12a2c5f`) ·
  `tranche-fusionnee-docs.patch` (NEUF, blob `2b92080e`).
- Blobs des fichiers : `src/tessellate.ts` **fcafd9d4** ·
  `bancs/banc-plans-coupe.mjs` **2cb61600** · `bancs/banc-coupe-biais.mjs`
  **849ced44** · `docs/gate-manuel-constats.md` **02443551**.
- Worktree jetable `wf9head` retiré, serveurs 5187/5188 refermés, 5185 laissé
  debout. Instruments au scratchpad : `wf9-devine.mjs` (balayage du plan deviné),
  `wf9-probe10.mjs` (empreintes du cas 10), `sab9.sh` + `sab9.mjs` (sabotage d'UN
  terme de la fenêtre, source ET banc patchés ensemble), sorties
  `wf9-biais-{avant,apres,HEAD,q0}.txt`.
