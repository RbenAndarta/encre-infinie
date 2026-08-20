BLOQUANT: oui

# Garde — ZOOM PROFOND phase 1, T1 : `originShift` dans le tessellateur

Worktree `.../scratchpad/wt-p1` = `93418a7` + `p1t1.patch`, appliqué proprement.
**Blobs vérifiés** : patch `0c798b84` · `src/tessellate.ts` `f92aab55` ·
`bancs/banc-zoom-profond.mjs` `021b6005`. Scripts : `.../scratchpad/p1/`.

Reproduction de l'annonce : `--ancre` rend **5 OK · 0 KO · 1 CP**, la contre-preuve
tombe à `128.0000 / 128.0000 · rapport 1.00`. `plans-coupe` 19/0 · `t3` 11/0 ·
`gomme-ordre` 5/0 · `cout-lame` 11/0 · `npm run build` **VERT**.

**LA DÉVIATION AU BRIEF EST JUSTE. SA DÉMONSTRATION NE L'EST PAS.** C'est tout mon
verdict, et je le dis dans cet ordre parce que la décision de l'auteur doit être
gardée — c'est la justification écrite qu'il faut refaire, plus le banc qui croit
garder un contrat qu'il ne voit pas.

---

## BLOQUANT 1 — le cas 5 n'exerce PAS le garde-fou qu'il dit prouver, et le sabotage déplace le DOCUMENT de 1 048 576 px

`bakeRadius` sort **AVANT** `buildProfile` quand `opts.bakedRadius` est vrai
(`src/tessellate.ts:495-499`, « Déjà baké : copie »). Le cas 5 appelle
`bakeRadius(P0, { ...BROSSE })` — et `BROSSE` porte `bakedRadius: true`. Il mesure
donc le **passe-plat**, jamais la ligne `originShift: undefined` qu'il annonce garder.

Sabotage joué (retirer `originShift: undefined` de `bakeRadius`) :

| ce que le cas 5 passe | version SAINE | version SABOTÉE |
|---|---|---|
| brosse **BAKÉE** (le cas 5) | 0 valeur différente | **0 valeur différente** — le banc reste **5 OK** |
| brosse **À BAKER** (le chemin réel de la découpe) | 0 valeur différente | **44 valeurs · pire écart 1 048 576,027 px** |

Le rapport §5.2 écrit : « Le seul risque de persistance est fermé au code :
`bakeRadius` le force à `undefined` … **et le cas 5 le vérifie**. » **Il ne le
vérifie pas.** C'est le seul garde-fou qui empêche une décision de FRAME d'entrer
dans le DOCUMENT, et il est aujourd'hui nu.

**Correctif d'une ligne, joué et vérifié dans les deux sens** — passer une brosse à
baker :
```js
const BRUT5 = [[300, 400, 0.5], [340, 420, 0.7], [380, 400, 0.6], [420, 440, 0.8]]
const O5 = { size: 40, thinning: 0.5, streamline: 0.35, detail: 1 }
const bakeSans = T.bakeRadius(BRUT5, { ...O5 })
const bakeAvec = T.bakeRadius(BRUT5, { ...O5, originShift: DEC })
```
→ source saine : **5 OK** · garde-fou saboté : **4 OK · 1 KO**, le cas 5 crie.

## BLOQUANT 2 — une phrase fausse dans le code : `rawX` n'est PAS le premier f32 de la chaîne

`src/tessellate.ts`, doc de `buildProfile` :

> « C'est ICI qu'elle mord, et nulle part ailleurs : `rawX`/`rawY` sont **le PREMIER
> `Float32Array` de la chaîne**, donc la dernière occasion de soustraire en f64. »

C'est vrai de la branche NON BAKÉE (`livePoints: number[][]`, `main.ts:3194` — du
f64). **C'est faux de la branche BAKÉE**, celle que les trois lignes suivantes
implémentent : `Stroke.points` est un **`Float32Array`** (`src/types.ts:145`), donc
la quantification a déjà eu lieu chez l'appelant et `rawX` est le SECOND f32.

Mesuré — trait à coordonnées NON entières (celui du banc est en entiers < 2²⁴, où
l'écriture f32 est SANS PERTE : c'est pourquoi la différence ne s'y voit pas) ;
écart pire au trait de référence, en px :

| magnitude | sans ancre | ancre dans `buildProfile` (ce diff) | ancre **au site du brief** |
|---|---|---|---|
| **branche BAKÉE** | | | |
| 2¹⁶ | 0,028091 | **0,007632** | **0,007632** |
| 2²⁰ | topologie ≠ | **0,122354** | **0,122354** |
| 2²² | topologie ≠ | **0,267715** | **0,267715** |
| **branche NON BAKÉE (le trait VIF)** | | | |
| 2¹⁶ | 0,035843 | **0,000000** | 0,008106 |
| 2²⁰ | topologie ≠ | **0,000000** | 0,109467 |
| 2²² | topologie ≠ | **0,000000** | 0,510387 |

Deux conclusions, et elles ne vont pas dans le même sens :
- **la décision de l'auteur est BONNE** — sur le trait VIF, `buildProfile` rend
  **0,000000 px à toutes les magnitudes**, là où le site du brief laisse jusqu'à
  0,51 px et fait diverger la topologie. Le site est le bon, et je le certifie ;
- **mais sur un trait STOCKÉ les deux sites sont STRICTEMENT ÉQUIVALENTS** (mêmes
  chiffres à la 6ᵉ décimale, mêmes effectifs de sommets), parce que l'ancre y arrive
  après la quantification de l'appelant. La phrase « nulle part ailleurs » n'y tient
  pas, et le gain annoncé n'y est que partiel.

## BLOQUANT 3 — « le banc le démontre » : la contre-preuve ne porte pas sur le site du brief

Rapport §2 : « Le brief demandait le décalage dans `tessellate.ts:1140` et `:1201`.
**Ces deux-là sont les mauvais endroits, et le banc le démontre au lieu de
l'affirmer.** »

La contre-preuve décale aux **16 écritures de sommets** (`pos[v*2…]`, après `rawX`
ET `subX`). Le brief nommait `:1140`/`:1201`, qui sont — vérifié dans `93418a7` —
les lignes `const detail = Math.min(…, 1e6)` de `centerlineFor` et de
`tessellateStroke`, c'est-à-dire **juste après `buildProfile` et AVANT `subX`** :
UN arrondi f32, pas deux. Le raisonnement du §2 (« a donc traversé DEUX arrondis
f32 ») décrit le site de la contre-preuve, pas celui du brief.

J'ai joué le site du brief (tableau ci-dessus). Verdict : il n'est pas « mort », il
est **strictement égal** au site retenu sur les traits stockés et **strictement
moins bon** sur le trait vif. La déviation reste justifiée — mais par cette
mesure-là, pas par les 128 px.

---

## Réponses aux six points

### 1. La démonstration du site — le site est UNIQUE, c'est vérifié ; la démonstration, non
« `originShift` ≡ entrée translatée », AU BIT, sur **19 régimes** (baké nu, fuseau,
translucide, embout plat, plans fournis, `exactCenterline`, `detail` 4096 et 0,01,
`radiusScale` 7,5, 2 points, 1 point, rayon nul aux bouts, brut × 7) :
**19/19 exacts, positions ET indices ET uv** — et **19/19** aussi pour
`centerlineFor`. Un troisième chemin vers `pos[]` se verrait comme un sommet qui
ne bouge pas : il n'y en a pas. Les 16 écritures de `pos[]` sont bien 8 + 8 (compté),
et la contre-preuve asserte ses 16 lignes (sabotage S5 joué : elle jette).

⚠️ **Le troisième chemin existe, mais il part de `pos[]` au lieu d'y arriver** :
`src/grain.ts:408` calcule `vMonde = (uVersMonde * vec3(aPosition,1)).xy` — la
coordonnée monde du GRAIN est dérivée de la position du sommet. Dès que T2 posera
l'ancre, `aPosition` sera décalé et ni `grainMatrice` (`grain.ts:625`, écran→monde)
ni `uGrainMonde` ne portent de terme d'ancre : **le grain glisserait sous l'encre**.
Ce n'est pas un défaut de T1 (aucun appelant), c'est un couplage à nommer pour T2.
**[PARQUÉ]**

### 2. Le court-circuit — RAS
- `opts.originShift` est lu **une fois par appel**, hors de toute boucle ; le
  `=== undefined` est fait deux fois par tessellation, jamais par point ni par sommet.
- `x − 0` est l'identité au bit vérifiée sur ±0, NaN, ±∞, les dénormaux et
  `Number.MAX_VALUE` : `Object.is(x − 0, x)` vrai partout, et `-0` est **conservé**.
  La phrase « ±0 compris » est vraie.
- **Coût du trait EN COURS**, mesuré chez moi, 2 000 tessellations × 5 alternances,
  200 points bruts → 3 821 sommets, chemin non baké :

| | médiane | plage |
|---|---|---|
| `93418a7` | 55,2 µs | 54,7 – 55,5 |
| ce diff | **55,0 µs** | 54,8 – 55,5 |

  **−0,19 µs (−0,3 %), plages recouvrantes.** Chemin baké : **−0,20 µs**, recouvrant.
  Budget d'une frame à 120 Hz : 8 333 µs. Aucun coût mesurable, sur les deux chemins.

### 3. Bit-identité — RAS, et plus large que l'annonce
**20 régimes** (les 7 du banc + 13 de plus, dont deux à magnitude 2²³), contre
`git show 93418a7:src/tessellate.ts` : **0 bit différent** en positions, uv ET
indices. `bakeRadius` : **0 divergence** sur tous les régimes bakés.

### 4. La réserve n°2 — l'argument tient, et voici la borne qui lui manquait
« Poser le décalage ≡ translater l'entrée » sur la branche NON BAKÉE, par magnitude :

| L | ulp f64 à L (`L·2⁻⁵³`) | bits de position différents | pire écart |
|---|---|---|---|
| 2¹⁰ … 2²⁶ | 1,1e-13 … 7,5e-9 | **0** | **0** |
| 2³⁰ | 1,19e-7 | 19 | 3,8e-6 px |
| 2³⁴ | 1,91e-6 | 274 | 3,1e-5 px |
| 2⁴⁰ | 1,22e-4 | 912 | 2,4e-4 px |

L'équivalence est **EXACTE jusqu'à 2²⁶**, et à 2⁴⁰ le résidu vaut 2,4e-4 px contre
un quantum f32 non ancré de 65 536 px au même endroit : **un facteur 2,7·10⁸**.
« Sans commune mesure avec le f32 qu'on protège » est vrai, et c'est maintenant chiffré.

Le **refus de la copie par frame** tient aussi : `livePoints` est un `number[][]`
(`main.ts:3194`) et `toInput` le rend **tel quel** — décaler l'entrée y forcerait
bien une copie neuve à chaque frame du geste. **[PARQUÉ]** en revanche : sur le
chemin STOCKÉ, `toInput` alloue DÉJÀ `count` tableaux par appel (`:451-459`), donc
le décalage y serait gratuit et fermerait le résidu — il ne rachète rien aujourd'hui
(résidu nul sous 2²⁶).

### 5. Le banc — deux cas ne prouvent pas leur titre
Sabotages joués, un par un, `--ancre` à chaque fois :

| sabotage | ce qui tombe |
|---|---|
| S1 · `centerlineFor` perd l'ancre | **cas 3** (4 OK · 1 KO) — le cas 3 n'est donc PAS muet, il garde l'appel partagé |
| S2 · la branche BAKÉE perd l'ancre | cas **1, 3, 4** (2 OK · 3 KO) |
| **S3 · la branche NON BAKÉE perd l'ancre (le TRAIT VIF)** | **RIEN — 5 OK** |
| **S4 · `bakeRadius` ne force plus `undefined`** | **RIEN — 5 OK** (bloquant 1) |
| S5 · la lecture unique retirée | la contre-preuve JETTE (leçon n°104 respectée) |

**S3 est le second trou** : tous les cas passent `BROSSE` (`bakedRadius: true`), donc
la branche du trait vif — celle où le gain est EXACT (0,000000 px) — n'est gardée par
aucun cas. **[PARQUÉ]**, un cas de plus en `number[][]` le fermerait.

⚠️ **Le cas 4 ne mesure pas la grandeur qu'il nomme.** `ecartAuVrai` parcourt
`vrai.pos.length` en indexant `g.pos` — or à 2²³ la géométrie non ancrée a **1 786
sommets contre 1 305** pour la référence : les « 128,0000 px » comparent le sommet
*k* d'un maillage au sommet *k* d'un AUTRE. L'écart honnête, aux magnitudes où les
effectifs coïncident : **0,0026 px à 2¹⁶ · 0,0545 à 2²⁰ · 1,2524 à 2²²**. Le TITRE
reste vrai — la géométrie ancrée est bit-identique à la référence, **même nombre de
sommets** — mais l'amplitude du défaut est surévaluée d'un facteur ~100. **[PARQUÉ]**

### 6. La prose du doc — la phrase juste, à votre demande
`docs/zoom-profond.md:679` dit aujourd'hui : « soustrait AVANT l'écriture f32, dans
les deux constructeurs de géométrie (`tessellate.ts:1140` et `:1201` — ils sont
jumeaux depuis la 7.6, la leçon n°66 s'applique) ». Je confirme qu'il faut la
changer, et voici ce que la mesure autorise à écrire :

> **T1 — l'ancre dans le tessellateur** | `BrushOptions.originShift?: [number, number]`
> (px de dessin, f64) soustrait dans **`buildProfile`** — le point d'entrée PARTAGÉ
> par les deux constructeurs de géométrie (`centerlineFor` et `tessellateStroke`),
> donc **un seul site et non deux à tenir synchrones** : la leçon n°66 est réglée par
> construction, pas par discipline. Sur le trait EN COURS (`livePoints`, du f64)
> `buildProfile` est le premier f32 de la chaîne et le décalage est **exact**
> (0,000000 px jusqu'à 2²³ mesuré) ; sur un trait STOCKÉ (`Stroke.points` est déjà un
> `Float32Array`) il arrive APRÈS la quantification de l'appelant et ne rend qu'une
> partie de la précision (0,0076 à 0,27 px de résidu) — c'est S1/S2, que T2 traite.
> Neutre = **court-circuit** (leçon n°76), 0 bit d'écart sur 20 régimes. | **3 – 5** |

⚠️ Ne pas garder « `:1140` et `:1201` » : ces deux lignes ne sont pas des sites
d'écriture, ce sont les écrêtages jumeaux de `detail` dans les deux constructeurs, et
la conception de la phase 1 les cite déjà à ce titre (`zoom-profond.md:149`). Les
laisser dans la case T1 fait croire à deux endroits à modifier.

---

## [PARQUÉ] — une ligne, avec chiffre
1. `grain.ts:408` dérive `vMonde` de `aPosition` : ni `grainMatrice` ni `uGrainMonde`
   ne portent l'ancre → à T2, le grain glisserait de `ancre / zoom`.
2. Sabotage **S3** (branche non bakée) : **5 OK**, le chemin du trait vif n'est gardé
   par aucun cas — c'est pourtant le seul où le gain vaut **0,000000 px**.
3. Cas 4 : « 128,0000 px » compare **1 786 sommets contre 1 305**. Écart honnête
   0,0026 → 1,2524 px selon la magnitude.
4. Sur le chemin STOCKÉ, `toInput` alloue déjà `count` tableaux par appel : le
   décalage de l'ENTRÉE y serait gratuit et fermerait le résidu de la réserve n°2
   (nul sous 2²⁶, 2,4e-4 px à 2⁴⁰).
5. `if (!ANCRE_SEULE)` sans accolades garde bien tout le banc principal (une seule
   instruction `await jouer(…)`) — vérifié, aucune instruction de queue n'échappe.
6. Réserve n°3 confirmée : l'oracle T0 est inchangé, **40 OK**, et c'est la preuve
   attendue d'une tranche sans appelant.

## POUR LEVER LE BLOCAGE
Trois corrections, **zéro ligne exécutable de `src/` à toucher** :
1. cas 5 du banc → brosse à baker (le patch de 4 lignes ci-dessus, joué dans les
   deux sens) ;
2. doc de `buildProfile` → « premier f32 de la chaîne » n'est vrai que du chemin
   NON BAKÉ ; sur un trait stocké l'entrée est déjà un `Float32Array` ;
3. rapport §2 → la contre-preuve porte sur les écritures de sommets, pas sur
   `:1140`/`:1201` ; la justification du site est la mesure du trait VIF
   (0,000000 contre 0,51 px), pas les 128 px.

Une fois ces trois-là faites, je n'ai rien d'autre contre ce patch : la plomberie est
juste, neutre au bit sur 20 régimes, et sans coût mesurable.
