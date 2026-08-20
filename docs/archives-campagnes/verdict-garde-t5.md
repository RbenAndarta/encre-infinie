BLOQUANT: oui

# Garde — DÉCOUPE T5 : le plan de coupe porté à la LAME

Worktree `.../scratchpad/wt-t5` = `22b69d1` + `t5-avec-t4.patch`, appliqué proprement
(`package.json`, `src/main.ts`, `bancs/banc-plan-lame.mjs`). **Mon verdict porte sur les
hunks de `t5.patch` seuls** : `segLineIs`, `planDeLame`, `cutBakedByLine`.

Témoin : le MÊME arbre avec `planDeLame` neutralisé à `return undefined` — c'est
exactement l'état d'avant T5 (les deux champs redeviennent `undefined`). Mesures au
PIXEL sur l'image exportée (`__encre.exporter({cadre:'vue'})` + `exportPixel`, pixels
pleins à 40/canal de la couleur relevée sur le DOCUMENT), avant/après le coup de lame,
même caméra, même fenêtre. Scripts : `.../scratchpad/t5/`.

Reproduction de l'annonce : `banc:plan-lame` **13 OK · 0 KO · 2 CP**, et sous sabotage
`planDeLame` → `undefined` : **8 OK · 5 KO · 2 CP ratées**, conforme au §4 du rapport.

---

## LE BLOQUANT — T5 fait DÉTRUIRE de l'encre à la lame, là où elle n'en détruisait aucune

`cutBakedByLine` pose un plan sur CHAQUE croisement, **sans la condition de faisabilité**
que le côté lasso a dû ajouter pour exactement ce défaut (`transverse.ts`, `faisable` :
`2·r·sinθ ≤ pas·cosθ`, avec repli sur la tangente quand elle ne tient pas).

Trait horizontal opaque au pinceau, lame droite au travers, θ = angle de la lame par
rapport à la perpendiculaire du trait. **Encre détruite, en pixels de l'image exportée :**

| taille (r) | θ=0° | 15° | 30° | 45° | 60° | 75° |
|---|---|---|---|---|---|---|
| **32 (r=16)** | 0 | 10 | 42 | 158 | 371 | **427** |
| 16 (r=8) | 0 | 2 | 7 | 21 | 59 | 76 |
| 8 (r=4) | 0 | 0 | 0 | 3 | 10 | 37 |
| **témoin (avant T5), taille 32** | **0** | **0** | **0** | **0** | **0** | **0** |

Saturation mesurée à **430 px** (θ = 89°, r = 16), sur un trait de **28 064 px** d'encre
— **1,5 %**, sous la forme d'une encoche sur la silhouette, à la coupure. Le témoin rend
**0 px à tous les angles et toutes les tailles** : la destruction est **entièrement
créée par ce diff**.

### Et la loi du lasso prédit l'apparition, case par case
Avec `pas ≈ 8,3 px`, `2·r·sinθ ≤ pas·cosθ` :

- **tout ce qu'elle ACCEPTE détruit ≤ 3 px** (11 cases) ;
- **tout ce qu'elle REFUSE détruit de 7 à 427 px** (7 cases).

La frontière tombe à `sinθ ≤ pas/(2r)` : θ ≤ 44° à r = 4, ≤ 27° à r = 8, ≤ 15° à r = 16 —
et c'est exactement là que la mesure décroche. Ce n'est pas une analogie : c'est la même
grandeur, sur le même mécanisme (un plan oblique mord `2·r·tanθ` le long de l'axe, et le
morceau d'en face ne le recouvre plus).

### La phrase du code qui porte le défaut
`planDeLame`, doc :

> « C'est `planFrontiere` de `transverse.ts` **réduit à son cas simple** : là-bas la
> bissection doit choisir entre DEUX arêtes candidates ; ici le croisement en désigne
> UNE, sans ambiguïté. **Même convention de signe** […] donc les deux fichiers décrivent
> une coupure de la même façon. »

La différence qui compte n'est pas le nombre de candidates. C'est que dans
`transverse.ts` **aucun plan élu n'est posé sans passer par `faisable`**, et que la
coupure ENTIÈRE retombe sur la tangente quand il ne passe pas. La « réduction au cas
simple » laisse tomber la garde, pas l'ambiguïté — et c'est le mode d'erreur n°66/94
que le rapport invoque lui-même : **les jumeaux qui recopient au lieu de partager**.
C'est aussi pourquoi « un morceau de lame se recoupe au lasso sans changer de langue »
n'est vrai que de la convention, pas du contrat.

**Ce qu'il faut pour lever** : soumettre `plan` à la même condition avant de l'écrire,
avec les deux longueurs LUES sur la géométrie au croisement — `r = cr` (le rayon
interpolé, déjà calculé deux lignes plus haut) et `pas = hypot(bx−ax, by−ay)` (le
segment porteur, déjà en main) — et retomber sur `undefined` des DEUX côtés sinon. Le
repli partagé est déjà l'invariant de T5 (« le même vecteur des deux côtés ») : il suffit
que `undefined` en fasse partie.

---

## Ce qui TIENT — et qui tient bien

### 1. La convention de signe — pas de divergence, vérifiée dans les deux sens
Même arête géométrique, lame tracée a→b puis b→a, sur trait horizontal :

| lame | a→b | b→a |
|---|---|---|
| 45° | −45,000° | **−45,000°** |
| 135° | +45,000° | **+45,000°** |
| 90° | 0,000° | **0,000°** |

Le signe est fixé par la tangente du TRAIT, pas par le sens du geste : `planDeLame`
réplique bien `planFrontiere` là-dessus.

⚠️ Une divergence de forme, sans portée mesurée : `planFrontiere` exige `|cos| > 0`
STRICTEMENT (à zéro il rend `undefined`, donc la tangente) ; `planDeLame` rend un plan
quel que soit le produit scalaire, zéro compris. Une arête de lame exactement parallèle
à la tangente n'est pas atteignable par une lame droite (à θ → 90° elle cesse de
croiser : mesuré, la destruction sature à 430 px et le plan reste défini). **[PARQUÉ]**

### 2. L'appariement intersection ↔ arête sur une RATURE — correct
Lame à trois sommets traversant deux fois le même trait :

| rature | plans du document |
|---|---|
| V (deux pentes opposées) | `[— , −24,4°] [−24,4° , +24,4°] [+24,4° , —]` |
| V aplati | `[— , −24,0°] [−24,0° , +24,0°] [+24,0° , —]` |
| N (↓ puis oblique) | `[— , 0,0°] [0,0° , +45,0°] [+45,0° , —]` |

Deux coupures voisines, **deux arêtes différentes**, et chaque paire est identique des
deux côtés. `segLineIs` apparie juste.

### 3. Recouper un morceau déjà tranché — joué (le §7 « non couvert »)
Deux coups de lame croisés sur le même trait :
```
avant          : [— , —] [— , —]
après lame 45° : 3 traits · [— , —] [— , −45,0°] [−45,0° , —]
+ lame ~11°    : 4 traits · [— , —] [— , −45,0°] [−45,0° , +11,3°] [+11,3° , —]
```
Le morceau du milieu porte **deux plans différents**, un par lame, et chacun est égal à
celui de son voisin. Aucun plan hérité ne survit à un bout qui change, aucun bout neuf ne
reste nu. **Conforme à la règle des quatre découpeurs. RAS.**

### 4. Le banc au pinceau — les prémisses sont là et le sabotage crie
Prémisses jouées : trait opaque, verrou éteint, **aucun plan avant la coupe**, et « la
lame a bien TRANCHÉ » (`traits 1 · translucides 0 · document 2 → 3`). Le piège du
surligneur est donc bien gardé. Sabotage rejoué : **8 OK · 5 KO**, les cinq cas neufs
crient, les deux contre-preuves s'annoncent complaisantes, aucune prémisse ne bouge.

⚠️ Une prémisse dit plus que ce qu'elle vérifie : « la taille demandée est obtenue »,
valeur affichée `taille 32 (demandé 40)`, assertion réelle `tailleReglee >= 20`. Le
curseur plafonne à 32. La garde est bonne, la phrase non. **[PARQUÉ]**

### 5. Les booléens et `reprendreEntier` (main.ts:8064) — mesuré, et sans trou
Le cas du banc rend `enAttente 1 · transverses 1 → 0 · traits 2 → 2` : le parent est
repris entier, aucune découpe n'est écrite. J'ai cherché le trou que vous nommiez — un
tableau de runs COPIÉ perdrait la marque `runsTransverses` (une `WeakSet<ClipRun[]>`,
donc par identité d'objet) : **aucune copie dans `src/main.ts`** (`grep` de `.runs.slice|
map|filter|concat`, `[...runs]`, `runs: [` : zéro). `reprendreEntier` est appliqué à
`anc` ET à `frais` avant toute composition, donc aucun chemin booléen ne voit un run
transverse. **RAS** — et c'est du T4/antérieur, pas du T5.

### 6. Dépendance à T4 — faible, sauf sur un point
T5 ne lit rien de T4 : ses trois hunks vivent autour de `segLineCrossings` et
`cutBakedByLine`, que T4 ne modifie pas. La seule dépendance est de VOISINAGE (le
rapport le dit : un rebase serait à faire si T4 bougeait ces deux fonctions).

⚠️ **Défaut de LIVRAISON de T4, signalé sans le juger** : `package.json` déclare
`"banc:garde-transverse": "node bancs/banc-garde-transverse.mjs"` et **le fichier n'est
dans aucun des deux patchs** (`grep` : une seule occurrence, la ligne de `package.json`).
`npm run banc:garde-transverse` rend **MODULE_NOT_FOUND** sur tout arbre construit depuis
ce patch — donc la ligne du §5 du rapport de T5 (« garde-transverse 11 OK · 0 KO · 3 CP »)
**n'est pas reproductible ici**. À faire remonter à la garde de T4.

---

## Non-régression, source saine
`npm run build` **VERT** · `banc:plan-lame` **13/0** · `banc:cout-lame` **11 OK · 0 KO ·
2 CP** · `banc:lame-droite` **6/0** · `banc:t3` **11/0** · `banc:cout-lasso` **6/0**.

⚠️ Honnêteté de mesure : une première passe de `cout-lame` a rendu **1 OK · 10 KO** — une
relance à froid, source restaurée et HMR reposé, rend **11 OK · 0 KO**. C'était mon
enchaînement sabotage→restauration, pas le patch. Je le dis plutôt que de ne montrer
que la bonne passe.

## [PARQUÉ] — une ligne, avec chiffre
1. `planDeLame` ne refuse pas le produit scalaire NUL là où `planFrontiere` le refuse
   (`>` strict) — non atteignable par une lame droite : saturation à 430 px à θ = 89°.
2. Prémisse du banc : « la taille demandée est obtenue » pour `32 (demandé 40)`,
   assertion réelle `>= 20`.
3. `banc:garde-transverse` : script déclaré, fichier absent des deux patchs →
   MODULE_NOT_FOUND. T4.
4. La destruction est **par coupure** : une rature à 10 croisements sur un trait épais la
   multiplie d'autant (2 × 427 px déjà mesurés sur le V à deux coupures).
5. Le banc mesure le MODÈLE, pas le PIXEL (l'auteur le dit) — ce verdict fournit la
   mesure pixel qui manquait, et c'est elle qui rend le bloquant.
6. `reprendreEntier` : divergence doc/code réelle (`docs/decoupe-transverse.md` dit
   « MATÉRIALISER AVANT », le code reprend entier), constatée, pas arbitrée — l'auteur a
   raison de vous la remonter.
